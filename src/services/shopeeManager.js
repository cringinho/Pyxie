const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');

const SHOPEE_FILE_PATH = path.join(__dirname, '..', 'data', 'shopee.json');
const SHOPEE_STORES_FILE_PATH = path.join(__dirname, '..', 'data', 'shopeeStores.json');

function getFeedConfigPath() {
  const baseDir = process.env.PYXIE_DATA_DIR || path.join(__dirname, '..', '..', 'data');
  return path.join(baseDir, 'shopeeFeedConfig.json');
}

const DEFAULT_DATAFEED_URL = 'https://affiliate.shopee.com.br/api/v1/datafeed/download?id=YWJjZGVmZ2hpamtsbW5vcPNcbnfdFhhQkoz1FtnUm6DtED25ejObtofpYLqHBC0h';

const DEFAULT_FEED_KEYWORDS = [
  'fone bluetooth', 'headphone', 'abafador', 'fidget', 'cubo magico',
  'luminaria led', 'abajur', 'planner', 'caderno', 'caneta gel',
  'timer', 'teclado mecanico', 'mouse ergonomico', 'suporte notebook',
  'mesa digitalizadora', 'headset gamer', 'livro', 'garrafa termica',
  'almofada', 'pelucia', 'organizador mesa', 'difusor aromaterapia',
  'oculos luz azul', 'tapete mouse',
];

function getFeedConfig() {
  const defaults = {
    feedUrl: DEFAULT_DATAFEED_URL,
    affiliateId: process.env.SHOPEE_AFFILIATE_ID || '',
    subIdPrefix: 'pyxie_hyperfokus',
    keywords: DEFAULT_FEED_KEYWORDS,
    minRating: 4.7,
    maxPrice: 350,
    maxItems: 160,
    lastSyncAt: null,
    lastSyncStats: null,
  };
  try {
    const p = getFeedConfigPath();
    if (!fs.existsSync(p)) return defaults;
    const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
    return {
      ...defaults,
      ...(raw && typeof raw === 'object' ? raw : {}),
      keywords: Array.isArray(raw?.keywords) && raw.keywords.length > 0 ? raw.keywords : defaults.keywords,
    };
  } catch (_) {
    return defaults;
  }
}

function saveFeedConfig(patch = {}) {
  const current = getFeedConfig();
  const next = {
    ...current,
    ...(patch.feedUrl !== undefined ? { feedUrl: String(patch.feedUrl || '').trim() } : {}),
    ...(patch.affiliateId !== undefined ? { affiliateId: String(patch.affiliateId || '').replace(/[^0-9a-zA-Z_-]/g, '') } : {}),
    ...(patch.subIdPrefix !== undefined ? { subIdPrefix: String(patch.subIdPrefix || 'pyxie_hyperfokus').trim().slice(0, 40) } : {}),
    ...(Array.isArray(patch.keywords) ? { keywords: patch.keywords.map((k) => String(k || '').trim().toLowerCase()).filter(Boolean).slice(0, 60) } : {}),
    ...(patch.minRating !== undefined ? { minRating: Math.max(0, Math.min(5, Number(patch.minRating) || 4.7)) } : {}),
    ...(patch.maxPrice !== undefined ? { maxPrice: Math.max(10, Math.min(5000, Number(patch.maxPrice) || 350)) } : {}),
    ...(patch.maxItems !== undefined ? { maxItems: Math.max(10, Math.min(400, Math.floor(Number(patch.maxItems) || 160))) } : {}),
    ...(patch.lastSyncAt !== undefined ? { lastSyncAt: patch.lastSyncAt } : {}),
    ...(patch.lastSyncStats !== undefined ? { lastSyncStats: patch.lastSyncStats } : {}),
  };
  const p = getFeedConfigPath();
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const tmp = `${p}.tmp_${Date.now()}`;
  fs.writeFileSync(tmp, JSON.stringify(next), 'utf8');
  fs.renameSync(tmp, p);
  return next;
}

/**
 * Monta link de afiliado preservando parâmetros oficiais da Shopee.
 * Para links `shope.ee/an_redir` vindos do Datafeed CSV, anexa `affiliate_id` e `sub_id` quando configurados.
 */
function buildAffiliateUrl(rawUrl, affiliateId = '', subId = 'pyxie_hyperfokus') {
  const clean = String(rawUrl || '').trim();
  if (!clean || !/^https?:\/\//i.test(clean)) return clean;
  try {
    const u = new URL(clean);
    if (u.hostname.includes('shope.ee') && u.pathname.includes('an_redir')) {
      if (affiliateId && !u.searchParams.get('affiliate_id')) {
        u.searchParams.set('affiliate_id', String(affiliateId));
      }
      if (subId && !u.searchParams.get('sub_id')) {
        u.searchParams.set('sub_id', String(subId).slice(0, 50));
      }
    }
    return u.toString();
  } catch (_) {
    return clean;
  }
}

function formatBrl(num) {
  const n = Number(num);
  if (!Number.isFinite(n) || n <= 0) return 'Confira na Shopee';
  return `R$ ${n.toFixed(2).replace('.', ',')}`;
}

function normalizeSearch(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Lê todos os produtos do arquivo JSON com fallback seguro.
 */
function getAllItems() {
  try {
    if (!fs.existsSync(SHOPEE_FILE_PATH)) {
      return [];
    }
    const raw = fs.readFileSync(SHOPEE_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Erro ao ler src/data/shopee.json:', err.message);
    return [];
  }
}

/**
 * Salva a lista de produtos atomicamente no arquivo JSON.
 */
function saveItems(items) {
  try {
    const tempPath = `${SHOPEE_FILE_PATH}.tmp_${Date.now()}`;
    fs.writeFileSync(tempPath, JSON.stringify(items), 'utf8');
    fs.renameSync(tempPath, SHOPEE_FILE_PATH);
    return true;
  } catch (err) {
    console.error('Erro ao salvar src/data/shopee.json:', err.message);
    return false;
  }
}

/**
 * Embaralha um array usando algoritmo de Fisher-Yates (cópia sem mutação externa).
 */
function shuffleArray(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Retorna um item pelo seu ID.
 */
function getItemById(id) {
  const items = getAllItems();
  return items.find((i) => String(i.id) === String(id)) || null;
}

/**
 * Retorna apenas produtos ativos e em estoque, com rotação dinâmica (variação).
 */
function getActiveItems({ shuffle = true, limit = null } = {}) {
  const items = getAllItems();
  const activeItems = items.filter(
    (item) => item.active !== false && item.status !== 'out_of_stock' && item.status !== 'inactive'
  );

  let result = shuffle ? shuffleArray(activeItems) : activeItems;
  if (limit && typeof limit === 'number' && limit > 0) {
    result = result.slice(0, limit);
  }
  return result;
}

/**
 * Verifica se um link/produto da Shopee continua ativo via requisição HTTP com timeout.
 */
function checkItemStatus(itemOrId) {
  return new Promise((resolve) => {
    const items = getAllItems();
    const item = typeof itemOrId === 'object' ? itemOrId : items.find((i) => i.id === String(itemOrId));

    if (!item) {
      return resolve({ success: false, error: 'Produto não encontrado' });
    }

    const targetUrl = item.link || item.productLink;
    if (!targetUrl || !targetUrl.startsWith('http')) {
      item.status = 'inactive';
      item.lastChecked = Date.now();
      saveItems(items);
      return resolve({ id: item.id, status: 'inactive', active: item.active, lastChecked: item.lastChecked });
    }

    const parsed = new URL(targetUrl);
    const client = parsed.protocol === 'https:' ? https : http;

    const req = client.request(
      targetUrl,
      {
        method: 'HEAD',
        timeout: 4500,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
        },
      },
      (res) => {
        const statusCode = res.statusCode || 200;
        let newStatus = 'active';

        // Códigos 404, 410 indicam produto deletado ou esgotado
        if (statusCode === 404 || statusCode === 410) {
          newStatus = 'out_of_stock';
        } else if (statusCode >= 500) {
          // Erro de servidor momentâneo: mantém o status anterior
          newStatus = item.status || 'active';
        } else if (statusCode >= 200 && statusCode < 400) {
          newStatus = 'active';
        }

        item.status = newStatus;
        item.lastChecked = Date.now();
        saveItems(items);

        resolve({
          id: item.id,
          status: newStatus,
          active: item.active,
          statusCode,
          lastChecked: item.lastChecked,
        });
      }
    );

    req.on('timeout', () => {
      req.destroy();
      // Em timeout de rede, não desativa agressivamente para evitar falsos positivos
      item.lastChecked = Date.now();
      saveItems(items);
      resolve({ id: item.id, status: item.status || 'active', active: item.active, timeout: true });
    });

    req.on('error', () => {
      item.lastChecked = Date.now();
      saveItems(items);
      resolve({ id: item.id, status: item.status || 'active', active: item.active, error: true });
    });

    req.end();
  });
}

/**
 * Executa verificação em lote dos anúncios com controle de concorrência.
 */
async function checkAllItems(concurrency = 4) {
  const items = getAllItems();
  const results = [];

  for (let i = 0; i < items.length; i += concurrency) {
    const chunk = items.slice(i, i + concurrency);
    const chunkResults = await Promise.all(chunk.map((item) => checkItemStatus(item)));
    results.push(...chunkResults);
    // Pequena pausa para evitar bloqueios de taxa pela Shopee
    await new Promise((r) => setTimeout(r, 200));
  }

  return results;
}

/**
 * Ativa ou pausa um anúncio manualmente.
 */
function toggleItemActive(id, activeState) {
  const items = getAllItems();
  const item = items.find((i) => i.id === String(id));
  if (!item) return { success: false, error: 'Item não encontrado' };

  item.active = typeof activeState === 'boolean' ? activeState : !item.active;
  saveItems(items);
  return { success: true, item };
}

/**
 * Extrai imagem oficial (CDN da Shopee) e título a partir do link do produto.
 */
async function extractShopeeMetadata(url) {
  if (!url || typeof url !== 'string' || !url.startsWith('http')) return null;

  const userAgents = [
    'WhatsApp/2.21.12.21 N',
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
    'Twitterbot/1.0',
  ];

  for (const ua of userAgents) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': ua,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(6500),
      });

      if (!res.ok) continue;

      const text = await res.text();
      const ogImage =
        text.match(/<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i) ||
        text.match(/<meta[^>]*content=["']([^"']+)["'][^>]*property=["']og:image["']/i);

      const twImage =
        text.match(/<meta[^>]*name=["']twitter:image["'][^>]*content=["']([^"']+)["']/i) ||
        text.match(/<meta[^>]*content=["']([^"']+)["'][^>]*name=["']twitter:image["']/i);

      const titleMatch =
        text.match(/<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i) ||
        text.match(/<meta[^>]*content=["']([^"']+)["'][^>]*property=["']og:title["']/i) ||
        text.match(/<title[^>]*>([^<]+)<\/title>/i);

      const image = ogImage ? ogImage[1] : twImage ? twImage[1] : null;
      let title = titleMatch ? titleMatch[1].trim() : null;
      if (title) {
        title = title.replace(/\s*\|\s*Shopee.*$/i, '').trim();
      }

      if (image && (image.includes('susercontent.com') || image.includes('shopee.com') || image.startsWith('http'))) {
        return {
          image,
          title,
          url: res.url,
        };
      }
    } catch (_) {}
  }

  return null;
}

/**
 * Busca e atualiza a imagem oficial de um produto pelo seu link.
 */
async function syncItemImage(id) {
  const items = getAllItems();
  const item = items.find((i) => i.id === String(id));
  if (!item) return { success: false, error: 'Item não encontrado' };

  let meta = null;
  if (item.link) {
    meta = await extractShopeeMetadata(item.link);
  }
  if (!meta && item.productLink) {
    meta = await extractShopeeMetadata(item.productLink);
  }

  if (meta && meta.image) {
    item.imagem = meta.image;
    if (meta.title && (!item.titulo || item.titulo.includes('Achadinho'))) {
      item.titulo = meta.title;
    }
    item.lastChecked = Date.now();
    saveItems(items);
    return { success: true, item, image: meta.image, title: meta.title };
  }

  return { success: false, error: 'Não foi possível extrair a imagem do link' };
}

/**
 * Sincroniza em lote as imagens oficiais de todos os produtos cadastrados.
 */
async function syncAllItemImages({ concurrency = 3, force = false } = {}) {
  const items = getAllItems();
  const targets = force
    ? items
    : items.filter((i) => !i.imagem || i.imagem.includes('unsplash.com') || i.imagem.includes('via.placeholder'));

  let updatedCount = 0;
  const results = [];

  for (let i = 0; i < targets.length; i += concurrency) {
    const chunk = targets.slice(i, i + concurrency);
    const chunkResults = await Promise.all(
      chunk.map(async (item) => {
        let meta = null;
        if (item.link) meta = await extractShopeeMetadata(item.link);
        if (!meta && item.productLink) meta = await extractShopeeMetadata(item.productLink);

        if (meta && meta.image) {
          item.imagem = meta.image;
          if (meta.title && (!item.titulo || item.titulo.includes('Achadinho'))) {
            item.titulo = meta.title;
          }
          item.lastChecked = Date.now();
          updatedCount++;
          return { id: item.id, success: true, image: meta.image };
        }
        return { id: item.id, success: false };
      })
    );
    results.push(...chunkResults);
    await new Promise((r) => setTimeout(r, 200));
  }

  if (updatedCount > 0) {
    saveItems(items);
  }

  return {
    success: true,
    total: targets.length,
    updatedCount,
    results,
  };
}

/**
 * Adiciona um novo anúncio customizado à vitrine com auto-detecção de imagem se omitida.
 */
async function addItem(data) {
  const items = getAllItems();
  let imagem = data.imagem || '';
  let titulo = data.titulo || '';

  // Auto-detecta imagem e título a partir do link se omitidos ou se forem placeholder
  if (!imagem || imagem.includes('unsplash.com') || !titulo) {
    const targetUrl = data.link || data.offerLink || data.productLink;
    if (targetUrl) {
      const meta = await extractShopeeMetadata(targetUrl);
      if (meta) {
        if (!imagem || imagem.includes('unsplash.com')) {
          imagem = meta.image || imagem;
        }
        if (!titulo && meta.title) {
          titulo = meta.title;
        }
      }
    }
  }

  if (!imagem) {
    imagem = 'https://images.unsplash.com/photo-1558679908-541bcf1249ff?w=400';
  }

  const newItem = {
    id: data.id ? String(data.id) : String(Date.now()),
    titulo: titulo || 'Achadinho Pyxie',
    titulo_en: data.titulo_en || titulo || 'Pyxie Find',
    preco: data.preco || 'R$ 29,90',
    preco_en: data.preco_en || '$5.50',
    tag: data.tag || 'Achadinho',
    tag_en: data.tag_en || 'Featured',
    vendas: data.vendas || '0',
    loja: data.loja || 'Shopee',
    taxa_comissao: data.taxa_comissao || '10%',
    comissao: data.comissao || 'R$ 3,00',
    productLink: data.productLink || '',
    link: data.link || data.offerLink || '',
    imagem,
    active: true,
    status: 'active',
    lastChecked: Date.now(),
  };

  items.unshift(newItem);
  saveItems(items);
  return { success: true, item: newItem };
}

/**
 * Remove um anúncio da vitrine.
 */
function deleteItem(id) {
  const items = getAllItems();
  const filtered = items.filter((i) => i.id !== String(id));
  if (filtered.length === items.length) {
    return { success: false, error: 'Item não encontrado' };
  }
  saveItems(filtered);
  return { success: true };
}

/**
 * Retorna estatísticas consolidadas para o painel administrativo.
 */
function getSummaryStats() {
  const items = getAllItems();
  const total = items.length;
  const activeCount = items.filter((i) => i.active !== false && i.status === 'active').length;
  const pausedCount = items.filter((i) => i.active === false).length;
  const outOfStockCount = items.filter((i) => i.status === 'out_of_stock' || i.status === 'inactive').length;

  let maxComm = 0;
  let maxCommFormatted = 'R$ 0,00';
  let sumRates = 0;

  for (const item of items) {
    if (item.comissao) {
      const num = parseFloat(item.comissao.replace(/[^0-9,]/g, '').replace(',', '.')) || 0;
      if (num > maxComm) {
        maxComm = num;
        maxCommFormatted = item.comissao;
      }
    }
    if (item.taxa_comissao) {
      const rate = parseFloat(item.taxa_comissao.replace('%', '')) || 0;
      sumRates += rate;
    }
  }

  const avgRate = total > 0 ? (sumRates / total).toFixed(1) + '%' : '0%';

  return {
    total,
    activeCount,
    pausedCount,
    outOfStockCount,
    maxCommission: maxCommFormatted,
    avgCommissionRate: avgRate,
  };
}

/**
 * Lê todas as lojas parceiras com promoção do arquivo JSON.
 */
function getStorePromos() {
  try {
    if (!fs.existsSync(SHOPEE_STORES_FILE_PATH)) {
      return [];
    }
    const raw = fs.readFileSync(SHOPEE_STORES_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Erro ao ler src/data/shopeeStores.json:', err.message);
    return [];
  }
}

/**
 * Retorna a loja parceira da hora atual (rotaciona a cada hora determinística).
 * @param {number} [timestamp=Date.now()]
 */
function getHourlyStorePromo(timestamp = Date.now()) {
  const stores = getStorePromos();
  if (!stores || stores.length === 0) {
    return {
      id: 0,
      name: 'Shopee Brasil',
      commission: 'up to 40%',
      offerLink: 'https://shopee.com.br',
      link: 'https://s.shopee.com.br/BU6Bod6Sw',
    };
  }
  const currentHour = Math.floor(timestamp / (1000 * 60 * 60));
  const index = Math.abs(currentHour) % stores.length;
  return stores[index];
}

/**
 * Importa produtos relevantes em streaming RFC-4180 direto do Datafeed CSV da Shopee Affiliate
 * sem estourar memória nem disco da VPS (filtra linha a linha e mantém itens manuais intactos).
 */
async function syncFromDatafeed(opts = {}) {
  const cfg = saveFeedConfig(opts);
  const feedUrl = cfg.feedUrl;
  if (!feedUrl || !/^https?:\/\//i.test(feedUrl)) {
    return { success: false, error: 'URL do feed CSV inválida' };
  }

  const normalizedKeywords = (cfg.keywords || DEFAULT_FEED_KEYWORDS)
    .map((k) => normalizeSearch(k))
    .filter((k) => k.length >= 3);
  const maxItems = Math.max(10, Math.min(400, Number(cfg.maxItems) || 160));
  const perKeywordCap = Math.max(4, Math.ceil(maxItems / Math.max(1, normalizedKeywords.length)) + 3);
  const minRating = Number(cfg.minRating) || 4.7;
  const maxPrice = Number(cfg.maxPrice) || 350;

  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), 90000);
  if (timeout.unref) timeout.unref();

  let scannedRows = 0;
  const matched = [];
  const seenItemIds = new Set();
  const keywordCounts = new Map();

  try {
    const res = await fetch(feedUrl, { signal: ctrl.signal, redirect: 'follow' });
    if (!res.ok || !res.body) {
      return { success: false, error: `Falha ao baixar feed CSV (HTTP ${res.status})` };
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let header = null;
    let colIdx = {};
    let row = [];
    let field = '';
    let inQuotes = false;
    let pendingQuote = false;

    const processRow = (cols) => {
      if (!header) {
        header = cols.map((h) => String(h || '').trim().toLowerCase());
        colIdx = {
          itemid: header.indexOf('itemid'),
          title: header.indexOf('title'),
          description: header.indexOf('description'),
          sale_price: header.indexOf('sale_price'),
          price: header.indexOf('price'),
          discount: header.indexOf('discount_percentage'),
          item_rating: header.indexOf('item_rating'),
          shop_rating: header.indexOf('shop_rating'),
          cat1: header.indexOf('global_category1'),
          cat2: header.indexOf('global_category2'),
          cat3: header.indexOf('global_category3'),
          image: header.indexOf('image_link'),
          shop_name: header.indexOf('shop_name'),
          product_link: header.indexOf('product_link'),
          short_link: header.findIndex((h) => h === 'product_short link' || h === 'product_short_link' || h === 'affiliate_link'),
        };
        return;
      }
      scannedRows += 1;
      if (matched.length >= maxItems) return;

      const itemid = String(cols[colIdx.itemid] || '').trim();
      if (!itemid || seenItemIds.has(itemid)) return;

      const title = String(cols[colIdx.title] || '').trim();
      const image = String(cols[colIdx.image] || '').trim();
      const rawShort = colIdx.short_link >= 0 ? String(cols[colIdx.short_link] || '').trim() : '';
      const rawProd = colIdx.product_link >= 0 ? String(cols[colIdx.product_link] || '').trim() : '';
      const rawLink = rawShort || rawProd;
      if (!title || !image.startsWith('http') || !rawLink.startsWith('http')) return;

      const rating = parseFloat(cols[colIdx.item_rating] || '0') || 0;
      if (rating > 0 && rating < minRating) return;

      const salePrice = parseFloat(cols[colIdx.sale_price] || cols[colIdx.price] || '0') || 0;
      if (salePrice <= 0 || salePrice > maxPrice) return;

      const cat1 = String(cols[colIdx.cat1] || '').trim();
      const cat2 = String(cols[colIdx.cat2] || '').trim();
      const cat3 = String(cols[colIdx.cat3] || '').trim();
      const haystack = normalizeSearch(`${title} ${cat1} ${cat2} ${cat3}`);

      const hitKw = normalizedKeywords.find((kw) => haystack.includes(kw));
      if (!hitKw) return;

      const kwCount = keywordCounts.get(hitKw) || 0;
      if (kwCount >= perKeywordCap) return;

      seenItemIds.add(itemid);
      keywordCounts.set(hitKw, kwCount + 1);

      const discount = parseInt(cols[colIdx.discount] || '0', 10) || 0;
      const link = buildAffiliateUrl(rawLink, cfg.affiliateId, cfg.subIdPrefix || 'pyxie_hyperfokus');

      matched.push({
        id: `feed_${itemid}`,
        itemid,
        source: 'datafeed',
        titulo: title.slice(0, 120),
        titulo_en: title.slice(0, 120),
        preco: formatBrl(salePrice),
        preco_num: salePrice,
        desconto: discount > 0 ? `${discount}% OFF` : '',
        avaliacao: rating > 0 ? rating.toFixed(1) : '4.9',
        tag: cat3 || cat2 || hitKw,
        tag_en: cat3 || cat2 || hitKw,
        categoria: `${cat1} ${cat2} ${cat3} ${hitKw}`.trim(),
        vendas: discount > 0 ? `${discount}% OFF` : 'Destaque',
        loja: String(cols[colIdx.shop_name] || 'Shopee Oficial').slice(0, 60),
        taxa_comissao: 'Afiliado',
        comissao: '',
        productLink: rawProd,
        link,
        imagem: image,
        active: true,
        status: 'active',
        lastChecked: Date.now(),
      });
    };

    while (matched.length < maxItems) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      for (let i = 0; i < chunk.length; i++) {
        const ch = chunk[i];
        if (pendingQuote) {
          pendingQuote = false;
          if (ch === '"') {
            field += '"';
            continue;
          }
          inQuotes = false;
        }
        if (inQuotes) {
          if (ch === '"') {
            pendingQuote = true;
          } else {
            field += ch;
          }
        } else if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          row.push(field);
          field = '';
        } else if (ch === '\n') {
          row.push(field.endsWith('\r') ? field.slice(0, -1) : field);
          field = '';
          processRow(row);
          row = [];
          if (matched.length >= maxItems) break;
        } else {
          field += ch;
        }
      }
    }
    ctrl.abort();
  } catch (err) {
    if (err.name !== 'AbortError') {
      clearTimeout(timeout);
      return { success: false, error: err.message || 'Erro ao sincronizar feed CSV' };
    }
  } finally {
    clearTimeout(timeout);
  }

  // Preserva itens cadastrados manualmente e substitui apenas os antigos do datafeed
  const existing = getAllItems();
  const manualItems = existing.filter((i) => i.source !== 'datafeed');
  const merged = [...manualItems, ...matched];
  saveItems(merged);

  const stats = {
    scannedRows,
    importedCount: matched.length,
    manualPreserved: manualItems.length,
    totalCatalog: merged.length,
    hasAffiliateId: Boolean(cfg.affiliateId),
  };
  saveFeedConfig({ lastSyncAt: new Date().toISOString(), lastSyncStats: stats });

  return { success: true, ...stats, items: merged, stats: getSummaryStats() };
}

function clearFeedItems() {
  const existing = getAllItems();
  const manualOnly = existing.filter((i) => i.source !== 'datafeed');
  const removed = existing.length - manualOnly.length;
  saveItems(manualOnly);
  return { success: true, removed, remaining: manualOnly.length };
}

module.exports = {
  getAllItems,
  getItemById,
  getActiveItems,
  checkItemStatus,
  checkAllItems,
  extractShopeeMetadata,
  syncItemImage,
  syncAllItemImages,
  toggleItemActive,
  addItem,
  deleteItem,
  getSummaryStats,
  getStorePromos,
  getHourlyStorePromo,
  getFeedConfig,
  saveFeedConfig,
  buildAffiliateUrl,
  syncFromDatafeed,
  clearFeedItems,
};

