const { dataDir: pyxieDataDir, dataPath: pyxieDataPath } = require('../../utils/dataDir');
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const { readJson, writeJsonAtomic } = require('../../utils/atomicJson');
const { restGet } = require('../../utils/discordRest');

const CONFIG_PATH = pyxieDataPath( 'museumConfig.json');
const DATA_PATH = pyxieDataPath( 'museumData.json');

const URL_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // tokens ?ex= do CDN duram ~24h; renovamos bem antes
const AUTHOR_CACHE_TTL_MS = 60 * 60 * 1000;
const PAGE_LIMIT_MAX = 48;

function getWatermarksDir() {
  const dir = pyxieDataPath( 'museumWatermarks');
  if (!fs.existsSync(dir)) {
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch (_) {}
  }
  return dir;
}

class MuseumManager {
  constructor() {
    this.client = null;
    this.config = { artChannelId: '', adminRoleIds: [] };
    this.data = { arts: [] };
    this.urlCache = new Map(); // artId -> { url, at }
    this.authorCache = new Map(); // userId -> { name, at }
    this.watermarkCache = new Map(); // artId -> { buffer, contentType, at }
  }

  init(client, ctx) {
    this.client = client || null;
    this.refresh();
    // Listener rastreado pelo ModuleManager: removido automaticamente no onUnload (Zero Memory Leak)
    if (client && ctx && typeof ctx.registerListener === 'function') {
      ctx.registerListener('messageCreate', (msg) => this.handleMessage(msg));
    }
    // Cron diário para raspagem histórica suave às 04:00 BRT
    if (client && ctx && typeof ctx.registerCron === 'function') {
      ctx.registerCron('0 4 * * *', () => {
        this.harvestBatch(50).catch((err) => {
          console.error('[Museum:Harvester] Erro na raspagem diária:', err);
        });
      }, { timezone: 'America/Sao_Paulo' });
      console.log('[Museum:Harvester] Cron diário de raspagem (04:00 BRT) agendado com sucesso.');
    }
  }

  stop() {
    this.urlCache.clear();
    this.authorCache.clear();
    this.watermarkCache.clear();
  }

  /** Bot e web são processos distintos: sempre relê o disco antes de operar. */
  refresh() {
    this.config = { artChannelId: '', adminRoleIds: [], ...readJson(CONFIG_PATH, {}) };
    const data = readJson(DATA_PATH, null);
    if (data && Array.isArray(data.arts)) {
      this.data = data;
      if (!this.data.harvester) {
        this.data.harvester = {
          oldestScrapedMessageId: null,
          completed: false,
          lastRunAt: null,
          totalScraped: 0,
        };
      }
    } else {
      this.data = {
        arts: [],
        harvester: {
          oldestScrapedMessageId: null,
          completed: false,
          lastRunAt: null,
          totalScraped: 0,
        },
      };
      writeJsonAtomic(DATA_PATH, this.data);
    }
  }

  saveData() {
    return writeJsonAtomic(DATA_PATH, this.data);
  }

  /**
   * Raspa um lote suave de mensagens antigas do canal de artes (Backfill Histórico)
   */
  async harvestBatch(limit = 50) {
    this.refresh();
    const artChannelId = this.config.artChannelId;
    if (!artChannelId) {
      return { success: false, error: 'Canal de artes não configurado.' };
    }

    if (!this.client) {
      return { success: false, error: 'Bot do Discord não está conectado para buscar o histórico.' };
    }

    const channel = await this.client.channels.fetch(artChannelId).catch(() => null);
    if (!channel || !channel.isTextBased()) {
      return { success: false, error: 'Canal de artes não encontrado ou não é canal de texto.' };
    }

    if (!this.data.harvester) {
      this.data.harvester = {
        oldestScrapedMessageId: null,
        completed: false,
        lastRunAt: null,
        totalScraped: 0,
      };
    }

    const harvester = this.data.harvester;
    if (harvester.completed) {
      return {
        success: true,
        message: 'Histórico do canal já foi 100% catalogado.',
        added: 0,
        completed: true,
        totalArts: this.data.arts.length,
      };
    }

    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const fetchOptions = { limit: safeLimit };
    if (harvester.oldestScrapedMessageId) {
      fetchOptions.before = harvester.oldestScrapedMessageId;
    }

    let fetchedMessages;
    try {
      fetchedMessages = await channel.messages.fetch(fetchOptions);
    } catch (err) {
      console.error('[Museum:Harvester] Falha ao buscar mensagens:', err);
      return { success: false, error: `Erro na API do Discord: ${err.message}` };
    }

    if (!fetchedMessages || fetchedMessages.size === 0) {
      harvester.completed = true;
      harvester.lastRunAt = Date.now();
      this.saveData();
      return {
        success: true,
        message: 'Início do canal alcançado! Histórico 100% catalogado.',
        added: 0,
        completed: true,
        totalArts: this.data.arts.length,
      };
    }

    // Set para deduplicação O(1) de mensagens já catalogadas
    const existingMessageIds = new Set(this.data.arts.map((a) => a.messageId));
    let addedCount = 0;
    let oldestInBatch = null;

    for (const msg of fetchedMessages.values()) {
      oldestInBatch = msg.id;

      if (msg.author?.bot) continue;
      if (existingMessageIds.has(msg.id)) continue;

      const img = msg.attachments.find((att) => att.contentType?.startsWith('image/'));
      if (!img) continue;

      this.data.arts.push({
        id: `art_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        messageId: msg.id,
        channelId: msg.channelId,
        userId: msg.author.id,
        authorUsername: msg.author?.username || null,
        cachedAuthor: msg.member?.displayName || msg.author.username,
        originalAttachmentUrl: img.url,
        description: (msg.content || '').trim().slice(0, 1000),
        createdAt: msg.createdTimestamp || Date.now(),
      });
      existingMessageIds.add(msg.id);
      addedCount++;
    }

    // Mantém a galeria ordenada do mais recente para o mais antigo
    this.data.arts.sort((a, b) => b.createdAt - a.createdAt);

    harvester.oldestScrapedMessageId = oldestInBatch;
    harvester.lastRunAt = Date.now();
    harvester.totalScraped = (harvester.totalScraped || 0) + addedCount;

    if (fetchedMessages.size < safeLimit) {
      harvester.completed = true;
    }

    this.saveData();
    console.log(`[Museum:Harvester] Lote concluído: ${addedCount} arte(s) nova(s). Mais antiga: ${oldestInBatch}`);
    return {
      success: true,
      added: addedCount,
      completed: harvester.completed,
      totalArts: this.data.arts.length,
      message: harvester.completed
        ? `Lote concluído: +${addedCount} arte(s). Início do canal alcançado!`
        : `Lote concluído: +${addedCount} arte(s) adicionada(s) do histórico!`,
    };
  }

  getHarvesterStatus() {
    this.refresh();
    const h = this.data.harvester || {};
    return {
      completed: Boolean(h.completed),
      lastRunAt: h.lastRunAt || null,
      totalScraped: h.totalScraped || 0,
      totalArts: this.data.arts.length,
      oldestScrapedMessageId: h.oldestScrapedMessageId || null,
    };
  }

  getConfig() {
    this.refresh();
    return {
      artChannelId: this.config.artChannelId || '',
      adminRoleIds: Array.isArray(this.config.adminRoleIds) ? [...this.config.adminRoleIds] : [],
    };
  }

  saveConfig(updates = {}) {
    this.refresh();
    const artChannelId = String(updates.artChannelId !== undefined ? updates.artChannelId : this.config.artChannelId || '').trim();
    let adminRoleIds = this.config.adminRoleIds || [];
    if (updates.adminRoleIds !== undefined) {
      adminRoleIds = Array.isArray(updates.adminRoleIds)
        ? updates.adminRoleIds.map((r) => String(r).trim()).filter(Boolean)
        : String(updates.adminRoleIds || '').split(',').map((r) => r.trim()).filter(Boolean);
    }
    this.config = { artChannelId, adminRoleIds };
    writeJsonAtomic(CONFIG_PATH, this.config);
    return this.config;
  }

  async handleMessage(message) {
    try {
      if (message.author?.bot) return;
      this.refresh();
      if (!this.config.artChannelId || message.channel?.id !== this.config.artChannelId) return;

      const img = message.attachments.find((att) => att.contentType?.startsWith('image/'));
      if (!img) return;
      if (this.data.arts.some((a) => a.messageId === message.id)) return;

      this.data.arts.unshift({
        id: `art_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        messageId: message.id,
        channelId: message.channel.id,
        userId: message.author.id,
        authorUsername: message.author?.username || null,
        cachedAuthor: message.member?.displayName || message.author.username,
        originalAttachmentUrl: img.url,
        description: (message.content || '').trim().slice(0, 1000),
        createdAt: Date.now(),
      });
      this.saveData();
      if (typeof global.broadcastLiveEvent === 'function') {
        global.broadcastLiveEvent('MUSEUM_UPDATE', { count: this.data.arts.length });
      }
      try {
        const { submitIndexNowUrls } = require('../../services/indexNowService');
        submitIndexNowUrls(['https://pyxie.com.br/museu', 'https://pyxie.com.br/museum?lang=en']).catch(() => null);
      } catch (_) {}
    } catch (err) {
      console.error('[Museum] Erro ao registrar arte:', err);
    }
  }

  // ---- Resolução dinâmica (bot: Client; web: REST) ----

  async resolveAuthor(userId, fallback) {
    const cached = this.authorCache.get(userId);
    if (cached && Date.now() - cached.at < AUTHOR_CACHE_TTL_MS) {
      if (cached.data && typeof cached.data === 'object') return cached.data;
      if (typeof cached.name === 'string') return { name: cached.name, username: cached.username || cached.name };
    }

    let displayName = null;
    let username = null;
    try {
      if (this.client) {
        const user = await this.client.users.fetch(userId);
        displayName = user?.displayName || user?.globalName || user?.username || null;
        username = user?.username || null;
      } else {
        const user = await restGet(`/users/${userId}`);
        displayName = user?.global_name || user?.username || null;
        username = user?.username || null;
      }
    } catch {
      displayName = null;
      username = null;
    }
    const cleanFallback = fallback || 'Artista';
    const resolved = {
      name: displayName || cleanFallback,
      username: username || displayName || cleanFallback,
    };
    if (this.authorCache.size >= 2000) {
      const firstKey = this.authorCache.keys().next().value;
      if (firstKey) this.authorCache.delete(firstKey);
    }
    this.authorCache.set(userId, { data: resolved, name: resolved.name, username: resolved.username, at: Date.now() });
    return resolved;
  }

  /** Renova o anexo via API do Discord (token temporário do CDN). Mantém a URL antiga se a mensagem sumiu. */
  async resolveImageUrl(art) {
    const cached = this.urlCache.get(art.id);
    if (cached && Date.now() - cached.at < URL_CACHE_TTL_MS) return cached.url;

    let url = art.originalAttachmentUrl;
    try {
      let attachments = null;
      if (this.client) {
        const channel = await this.client.channels.fetch(art.channelId);
        const msg = channel ? await channel.messages.fetch(art.messageId) : null;
        attachments = msg ? [...msg.attachments.values()].map((a) => ({ url: a.url, type: a.contentType })) : null;
      } else {
        const msg = await restGet(`/channels/${art.channelId}/messages/${art.messageId}`);
        attachments = msg?.attachments?.map((a) => ({ url: a.url, type: a.content_type })) || null;
      }
      const fresh = attachments?.find((a) => a.type?.startsWith('image/'));
      if (fresh) url = fresh.url;
    } catch {
      // mantém URL original
    }
    if (this.urlCache.size >= 2000) {
      const firstKey = this.urlCache.keys().next().value;
      if (firstKey) this.urlCache.delete(firstKey);
    }
    this.urlCache.set(art.id, { url, at: Date.now() });
    return url;
  }

  /**
   * Honeypot de Marca d'Água: Carimba a assinatura indelével do ecossistema
   * "✦ Pyxie • Galeria Oficial da Comunidade • https://pyxie.com.br/"
   * em tempo de execução via Sharp e persiste no disco para o Pinterest e feeds permanentes.
   */
  async getWatermarkedImage(art, format = 'jpg') {
    if (!art || !art.id) return null;
    const cleanFmt = (format || 'jpg').toLowerCase() === 'png' ? 'png' : ((format || 'jpg').toLowerCase() === 'webp' ? 'webp' : 'jpg');
    const mimeType = cleanFmt === 'png' ? 'image/png' : (cleanFmt === 'webp' ? 'image/webp' : 'image/jpeg');
    const watermarksDir = getWatermarksDir();
    const diskPath = path.join(watermarksDir, `${art.id}.${cleanFmt}`);
    const cacheKey = `${art.id}_${cleanFmt}`;

    // 1. Memória RAM (Mais rápido)
    const cached = this.watermarkCache.get(cacheKey);
    if (cached && Date.now() - cached.at < 60 * 60 * 1000) {
      return cached;
    }

    // 2. Persistência em Disco (Sobrevive a reinicializações e previne expiração de links CDN do Discord)
    if (fs.existsSync(diskPath)) {
      try {
        const diskBuffer = fs.readFileSync(diskPath);
        if (diskBuffer && diskBuffer.length > 500) {
          const result = {
            buffer: diskBuffer,
            contentType: mimeType,
            at: Date.now(),
          };
          if (this.watermarkCache.size >= 500) {
            const firstKey = this.watermarkCache.keys().next().value;
            if (firstKey) this.watermarkCache.delete(firstKey);
          }
          this.watermarkCache.set(cacheKey, result);
          return result;
        }
      } catch (readErr) {
        console.warn(`[Museum] Erro ao ler marca d'água em disco (${art.id}):`, readErr.message);
      }
    }

    try {
      const url = await this.resolveImageUrl(art);
      if (!url) return null;

      let inputBuffer = null;
      if (url.startsWith('http://') || url.startsWith('https://')) {
        const response = await fetch(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) PyxieBot/1.0',
          },
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) return { redirectUrl: url };
        const arrayBuffer = await response.arrayBuffer();
        inputBuffer = Buffer.from(arrayBuffer);
      } else if (url.startsWith('/')) {
        let localPath = path.join(process.cwd(), 'public', url.replace(/^\//, ''));
        if (!fs.existsSync(localPath)) {
          localPath = path.join(__dirname, '../../../public', url.replace(/^\//, ''));
        }
        if (fs.existsSync(localPath)) {
          inputBuffer = fs.readFileSync(localPath);
        } else {
          return null;
        }
      } else {
        return { redirectUrl: url };
      }

      if (!inputBuffer || inputBuffer.length === 0) {
        return { redirectUrl: url };
      }

      const metadata = await sharp(inputBuffer).metadata();

      // GIFs animados: preserva sem achatar frames caso não seja solicitado webp/jpg
      if (metadata.format === 'gif' && metadata.pages && metadata.pages > 1) {
        return { redirectUrl: url };
      }

      // Limita resolucao maxima a 1600px mantendo proporcao para economizar disco na VM
      const oversized = (metadata.width || 0) > 1600 || (metadata.height || 0) > 1600;
      const workingBuffer = oversized
        ? await sharp(inputBuffer).resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).toBuffer()
        : inputBuffer;
      const workingMeta = oversized ? await sharp(workingBuffer).metadata() : metadata;

      const width = workingMeta.width || 800;
      const height = workingMeta.height || 800;
      const bannerHeight = Math.max(36, Math.min(84, Math.round(height * 0.08)));
      const fontSize = Math.max(12, Math.min(22, Math.round(bannerHeight * 0.35)));
      const strokeWidth = Math.max(1, Math.round(bannerHeight * 0.04));
      const text = '✦ Pyxie • Galeria Oficial da Comunidade • https://pyxie.com.br/';

      const svgString = `
        <svg width="${width}" height="${bannerHeight}" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="bg" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#0e071a" stop-opacity="0.94" />
              <stop offset="50%" stop-color="#1f0a2d" stop-opacity="0.90" />
              <stop offset="100%" stop-color="#0e071a" stop-opacity="0.94" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="${width}" height="${bannerHeight}" fill="url(#bg)" />
          <line x1="0" y1="0" x2="${width}" y2="0" stroke="#e60067" stroke-width="${strokeWidth}" stroke-opacity="0.9" />
          <text x="${width / 2}" y="${Math.floor(bannerHeight / 2) + Math.round(fontSize * 0.35)}" font-family="DejaVu Sans, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif" font-size="${fontSize}" font-weight="bold" fill="#ffffff" text-anchor="middle" letter-spacing="0.5">
            ${text}
          </text>
        </svg>
      `;

      let sharpPipeline = sharp(workingBuffer)
        .composite([{ input: Buffer.from(svgString), top: height - bannerHeight, left: 0 }]);

      let watermarked;
      if (cleanFmt === 'png') {
        watermarked = await sharpPipeline.png({ compressionLevel: 9, palette: true }).toBuffer();
      } else if (cleanFmt === 'webp') {
        watermarked = await sharpPipeline.webp({ quality: 80, effort: 4 }).toBuffer();
      } else {
        watermarked = await sharpPipeline.jpeg({ quality: 82, mozjpeg: true }).toBuffer();
      }

      // Persistência em Disco limitada por orçamento LRU (80 MB / 200 arquivos)
      try {
        fs.writeFileSync(diskPath, watermarked);
        const { pruneDirByBudget } = require('../../services/diskHygiene');
        pruneDirByBudget(watermarksDir);
      } catch (saveErr) {
        console.warn(`[Museum] Não foi possível persistir marca d'água no disco (${art.id}.${cleanFmt}):`, saveErr.message);
      }

      if (this.watermarkCache.size >= 500) {
        const firstKey = this.watermarkCache.keys().next().value;
        if (firstKey) this.watermarkCache.delete(firstKey);
      }

      const result = {
        buffer: watermarked,
        contentType: mimeType,
        at: Date.now(),
      };
      this.watermarkCache.set(cacheKey, result);
      return result;
    } catch (err) {
      console.warn(`[Museum] Erro ao carimbar imagem da arte ${art.id}:`, err.message);
      return null;
    }
  }

  /**
   * Lista síncrona simplificada de artes para consumo em feeds e páginas públicas
   */
  listArts(page = 1, limit = 24) {
    this.refresh();
    const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 24, 1), PAGE_LIMIT_MAX);
    const totalPages = Math.max(1, Math.ceil(this.data.arts.length / safeLimit));
    const safePage = Math.min(Math.max(parseInt(page, 10) || 1, 1), totalPages);
    const slice = this.data.arts.slice((safePage - 1) * safeLimit, safePage * safeLimit);
    const arts = slice.map((art) => {
      const author = art.cachedAuthor || art.authorUsername || 'Artista';
      const cleanDesc = (art.description || '').trim();
      const title = cleanDesc ? cleanDesc.slice(0, 80) : `Obra de ${author}`;
      return {
        id: art.id,
        title,
        description: cleanDesc,
        author,
        authorName: author,
        authorUsername: art.authorUsername || author,
        userId: art.userId,
        createdAt: art.createdAt,
        submittedAt: art.createdAt,
        timestamp: art.createdAt,
        category: 'Fanart',
        url: `/api/museum/art-image/${encodeURIComponent(art.id)}.webp`,
        imageUrl: `/api/museum/art-image/${encodeURIComponent(art.id)}.webp`,
      };
    });
    return { arts, page: safePage, totalPages, total: this.data.arts.length };
  }

  /**
   * Retorna até N artes catalogadas para geração de feeds ricos (ex: Pinterest RSS)
   */
  getAllArts(limit = 100) {
    this.refresh();
    const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 100, 1), 500);
    const slice = this.data.arts.slice(0, safeLimit);
    return slice.map((art) => {
      const author = art.cachedAuthor || art.authorUsername || 'Artista';
      const cleanDesc = (art.description || '').trim();
      const title = cleanDesc ? cleanDesc.slice(0, 80) : `Obra de ${author}`;
      return {
        id: art.id,
        title,
        description: cleanDesc,
        author,
        authorName: author,
        authorUsername: art.authorUsername || author,
        userId: art.userId,
        createdAt: art.createdAt,
        submittedAt: art.createdAt,
        timestamp: art.createdAt,
        category: 'Fanart',
        url: `/api/museum/art-image/${encodeURIComponent(art.id)}.webp`,
        imageUrl: `/api/museum/art-image/${encodeURIComponent(art.id)}.webp`,
      };
    });
  }

  async getArtPage({ userId = null, page = 1, limit = 24 } = {}) {
    this.refresh();
    const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 24, 1), PAGE_LIMIT_MAX);
    const list = userId ? this.data.arts.filter((a) => a.userId === userId) : this.data.arts;
    const totalPages = Math.max(1, Math.ceil(list.length / safeLimit));
    const safePage = Math.min(Math.max(parseInt(page, 10) || 1, 1), totalPages);
    const slice = list.slice((safePage - 1) * safeLimit, safePage * safeLimit);

    const arts = await Promise.all(slice.map((art) => this.toPublicArt(art)));
    return { arts, page: safePage, totalPages, total: list.length };
  }

  /** Formato público de uma obra (lista e link direto /museu?art=ID usam o mesmo). */
  async toPublicArt(art) {
    const resolved = await this.resolveAuthor(art.userId, art.cachedAuthor);
    const authorName = (resolved && typeof resolved === 'object') ? resolved.name : (resolved || art.cachedAuthor || 'Artista');
    const authorUsername = (resolved && typeof resolved === 'object') ? resolved.username : (art.authorUsername || art.cachedAuthor || 'Artista');
    return {
      id: art.id,
      userId: art.userId,
      author: authorName,
      authorName: authorName,
      authorUsername: authorUsername,
      description: art.description,
      createdAt: art.createdAt,
      // Imagem passa pela rota persistente com extensão .webp
      imageUrl: `/api/museum/art-image/${encodeURIComponent(art.id)}.webp`,
    };
  }

  /** Uma obra pelo ID, em qualquer página do acervo (ou null). */
  async getPublicArt(artId) {
    this.refresh();
    const art = this.data.arts.find((a) => a.id === String(artId || ''));
    return art ? this.toPublicArt(art) : null;
  }

  getCount() {
    this.refresh();
    return this.data.arts.length;
  }

  editArt(artId, { description, author } = {}) {
    this.refresh();
    const art = this.data.arts.find((a) => a.id === artId);
    if (!art) return false;
    if (description !== undefined) {
      art.description = String(description || '').slice(0, 1000);
    }
    if (author !== undefined && String(author).trim().length > 0) {
      art.cachedAuthor = String(author).trim().slice(0, 50);
      art.authorUsername = String(author).trim().slice(0, 50);
    }
    this.saveData();
    return true;
  }

  editDescription(artId, newDesc) {
    return this.editArt(artId, { description: newDesc });
  }

  getAdminArtList({ page = 1, limit = 24, search = '' } = {}) {
    this.refresh();
    const q = String(search || '').trim().toLowerCase();
    let filtered = this.data.arts;
    if (q) {
      filtered = this.data.arts.filter((art) => {
        const author = (art.cachedAuthor || art.authorUsername || '').toLowerCase();
        const desc = (art.description || '').toLowerCase();
        const id = (art.id || '').toLowerCase();
        return author.includes(q) || desc.includes(q) || id.includes(q);
      });
    }

    const uniqueAuthors = new Set(this.data.arts.map((a) => a.cachedAuthor || a.authorUsername || 'Desconhecido'));
    const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 24, 1), 100);
    const totalPages = Math.max(1, Math.ceil(filtered.length / safeLimit));
    const safePage = Math.min(Math.max(parseInt(page, 10) || 1, 1), totalPages);
    const slice = filtered.slice((safePage - 1) * safeLimit, safePage * safeLimit);

    const arts = slice.map((art) => {
      const author = art.cachedAuthor || art.authorUsername || 'Artista';
      return {
        id: art.id,
        author,
        authorUsername: art.authorUsername || author,
        userId: art.userId,
        channelId: art.channelId,
        messageId: art.messageId,
        description: art.description || '',
        createdAt: art.createdAt,
        imageUrl: `/api/museum/art-image/${encodeURIComponent(art.id)}.jpg`,
        originalAttachmentUrl: art.originalAttachmentUrl || '',
      };
    });

    return {
      arts,
      total: filtered.length,
      totalUnfiltered: this.data.arts.length,
      uniqueAuthorsCount: uniqueAuthors.size,
      page: safePage,
      totalPages,
    };
  }

  deleteArt(artId) {
    this.refresh();
    const prev = this.data.arts.length;
    this.data.arts = this.data.arts.filter((a) => a.id !== artId);
    if (this.data.arts.length === prev) return false;
    this.urlCache.delete(artId);
    this.watermarkCache.delete(artId);
    try {
      const watermarksDir = getWatermarksDir();
      for (const ext of ['webp', 'jpg', 'jpeg', 'png']) {
        const diskPath = path.join(watermarksDir, `${artId}.${ext}`);
        if (fs.existsSync(diskPath)) {
          fs.unlinkSync(diskPath);
        }
      }
    } catch (_) {}
    this.saveData();
    return true;
  }

  setupWebRoutes(app, ctx) {
    if (ctx && typeof ctx.sendIpc === 'function') {
      this.sendIpc = ctx.sendIpc;
    }
    // Editar/apagar obra: login do dono no painel (cookie + X-Pyxie-Panel). A chave mestra
    // não fica mais guardada no navegador (auditoria Q267).
    const requireToken = require('../../services/adminAuth').requireAdminAuth;

    const { serveLocalizedPage } = require('../../utils/seoRenderer');
    app.get(['/museu', '/museum'], serveLocalizedPage('museum', path.join(process.cwd(), 'public')));

    app.get('/api/museum/arts', async (req, res) => {
      try {
        const { user, page, limit } = req.query;
        const result = await this.getArtPage({
          userId: /^\d{15,25}$/.test(String(user || '')) ? String(user) : null,
          page,
          limit,
        });
        res.json({ success: true, ...result });
      } catch (err) {
        console.error('[Museum] /api/museum/arts:', err);
        res.status(500).json({ success: false });
      }
    });

    // Link direto de obra (/museu?art=ID): acha a obra mesmo fora da 1ª página da lista.
    app.get('/api/museum/art/:id', async (req, res) => {
      try {
        const id = String(req.params.id || '');
        if (!id || id.length > 120) return res.status(400).json({ success: false, error: 'invalid_id' });
        const art = await this.getPublicArt(id);
        if (!art) return res.status(404).json({ success: false, error: 'not_found' });
        res.setHeader('Cache-Control', 'public, max-age=300');
        return res.json({ success: true, art });
      } catch (err) {
        console.error('[Museum] /api/museum/art/:id:', err);
        return res.status(500).json({ success: false });
      }
    });

    app.get(['/api/museum/art-image/:id', '/api/museum/art-image/:id.:ext'], async (req, res) => {
      this.refresh();
      const rawId = req.params.id || '';
      let format = 'jpg';
      let cleanId = rawId;
      const extMatch = rawId.match(/\.(webp|jpe?g|png)$/i);
      if (extMatch) {
        format = extMatch[1].toLowerCase() === 'jpeg' ? 'jpg' : extMatch[1].toLowerCase();
        cleanId = rawId.replace(/\.(webp|jpe?g|png)$/i, '');
      } else if (req.params.ext) {
        format = req.params.ext.toLowerCase() === 'jpeg' ? 'jpg' : req.params.ext.toLowerCase();
      }

      const art = this.data.arts.find((a) => a.id === cleanId);
      if (!art) return res.status(404).end();

      const result = await this.getWatermarkedImage(art, format);
      if (result && result.buffer) {
        res.set({
          'Content-Type': result.contentType || (format === 'png' ? 'image/png' : (format === 'webp' ? 'image/webp' : 'image/jpeg')),
          'Cache-Control': 'public, max-age=604800, stale-while-revalidate=86400',
          'X-Content-Source': 'Pyxie Community Gallery (https://pyxie.com.br/)',
        });
        return res.send(result.buffer);
      }

      if (result && result.redirectUrl) {
        res.set('Cache-Control', 'public, max-age=900');
        return res.redirect(302, result.redirectUrl);
      }

      const fallbackUrl = await this.resolveImageUrl(art);
      res.set('Cache-Control', 'public, max-age=900');
      res.redirect(302, fallbackUrl);
    });

    app.patch('/api/museum/art/:id', requireToken, (req, res) => {
      res.json({ success: this.editArt(req.params.id, req.body || {}) });
    });

    app.delete('/api/museum/art/:id', requireToken, (req, res) => {
      res.json({ success: this.deleteArt(req.params.id) });
    });

    const { requireAdminAuth } = require('../../services/adminAuth');

    // Curadoria Visual de Obras do Museu (Owner Only via Sessão / Admin Token)
    app.get('/api/admin/modules/museum/arts', requireAdminAuth, (req, res) => {
      try {
        const { page, limit, q } = req.query;
        const result = this.getAdminArtList({ page, limit, search: q });
        res.json({ success: true, ...result, harvester: this.getHarvesterStatus() });
      } catch (err) {
        res.status(500).json({ success: false, error: err.message });
      }
    });

    app.patch('/api/admin/modules/museum/art/:id', requireAdminAuth, (req, res) => {
      try {
        const { description, author } = req.body || {};
        const ok = this.editArt(req.params.id, { description, author });
        if (!ok) return res.status(404).json({ success: false, error: 'Obra não encontrada no acervo.' });
        res.json({ success: true, message: 'Obra atualizada com sucesso no acervo!' });
      } catch (err) {
        res.status(500).json({ success: false, error: err.message });
      }
    });

    app.delete('/api/admin/modules/museum/art/:id', requireAdminAuth, (req, res) => {
      try {
        const ok = this.deleteArt(req.params.id);
        if (!ok) return res.status(404).json({ success: false, error: 'Obra não encontrada no acervo.' });
        res.json({ success: true, message: 'Obra removida com sucesso do acervo e do disco!' });
      } catch (err) {
        res.status(500).json({ success: false, error: err.message });
      }
    });

    app.get('/api/admin/modules/museum/config', requireAdminAuth, (req, res) => {
      try {
        res.json({ success: true, config: this.getConfig(), harvester: this.getHarvesterStatus() });
      } catch (err) {
        res.status(500).json({ success: false, error: err.message });
      }
    });

    app.post('/api/admin/modules/museum/config', requireAdminAuth, (req, res) => {
      try {
        const saved = this.saveConfig(req.body || {});
        res.json({ success: true, config: saved, harvester: this.getHarvesterStatus(), message: 'Configurações do museu salvas com sucesso!' });
      } catch (err) {
        res.status(500).json({ success: false, error: err.message });
      }
    });

    app.get('/api/admin/modules/museum/harvester/status', requireAdminAuth, (req, res) => {
      try {
        res.json({ success: true, harvester: this.getHarvesterStatus() });
      } catch (err) {
        res.status(500).json({ success: false, error: err.message });
      }
    });

    app.post('/api/admin/modules/museum/harvester/trigger', requireAdminAuth, async (req, res) => {
      try {
        const count = parseInt(req.body?.limit, 10) || 50;
        if (!this.client) {
          // No processo do supervisor web, encaminha para o bot via IPC
          if (this.sendIpc) {
            this.sendIpc({ type: 'MUSEUM_HARVEST_TRIGGER', limit: count });
            return res.json({ success: true, message: `Disparo de raspagem (+${count} mensagens) enviado para o bot via IPC!` });
          }
        }
        const result = await this.harvestBatch(count);
        res.json(result);
      } catch (err) {
        res.status(500).json({ success: false, error: err.message });
      }
    });
  }
}

module.exports = new MuseumManager();

