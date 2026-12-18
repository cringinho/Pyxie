const { isValidImageUrl, pickImageUrl } = require('./imageUrl');
const { dataDir: pyxieDataDir, dataPath: pyxieDataPath } = require('../../utils/dataDir');
const fs = require('node:fs');
const path = require('node:path');
const cron = require('node-cron');
const { EmbedBuilder } = require('discord.js');

const CRINGELANDIA_DIR = pyxieDataPath( 'cringelandia');
const LEGACY_DIR = pyxieDataDir();

const DEFAULT_CONFIG_PATH = path.join(CRINGELANDIA_DIR, 'seasonalConfig.json');
const DEFAULT_DATA_PATH = path.join(CRINGELANDIA_DIR, 'seasonalData.json');

const CONFIG_PATH = process.env.SEASONAL_CONFIG_PATH || DEFAULT_CONFIG_PATH;
const DATA_PATH = process.env.SEASONAL_DATA_PATH || DEFAULT_DATA_PATH;

const DEFAULT_CONFIG = {
  active: false,
  // Arte da Semana permanente (decisão do Leandro em 18/12/2026): roda fora de evento sazonal.
  artOfWeek: { enabled: true, reward: 200 },
  eventName: 'Halloween da Cringelândia',
  // Decisão do cringinho (18/12/2026): só existe Moedinha principal. Moeda sazonal
  // própria só com opt-in explícito (useSeasonalCurrency: true) num evento futuro.
  currencyName: 'Moedinhas',
  useSeasonalCurrency: false,
  channels: {
    artChannelId: '',
    dropsChannelId: '',
    announcementsChannelId: '',
  },
  dates: {
    endDate: '2026-11-02T23:59:59-03:00',
    timezone: 'America/Sao_Paulo',
  },
  prizes: {
    firstPlace: '1 Mês de Discord Nitro + Cargo de Bruxo Supremo',
    secondPlace: '5.000 Moedinhas + Cargo de Zumbi da Cringelândia',
    thirdPlace: '2.000 Moedinhas',
  },
  assets: {
    // Sem arte padrão: o dono cadastra a imagem do baú no painel (https + png/jpg/gif/webp).
    chestImageUrl: '',
    emojis: {
      currency: '1548443994902757427', // halloweenabobora
      dropDecoys: [
        { id: '82336witchscaul', label: 'Caldeirão da Bruxa' },
        { id: '1551355578066931763', label: 'Hello Kitty Aboborada' },
        { id: '1548443801515720719', label: 'Zumbicord' },
        { id: '1548444196074033242', label: 'Balinha' },
        { id: '1551356387475595375', label: 'Gatinho Trevinhas' },
        { id: '1548444308401684530', label: 'Wumpus Bruxinho' },
      ],
      artOfWeek: [
        '1548443988745261086', // halloween3gif55
        '1548443994902757427', // halloweenabobora
      ],
    },
  },
  templates: {
    announcementText: '🕸️ **O CIRCO DOS HORRORES COMEÇOU NA CRINGELÂNDIA!** 🕸️\n\nAcharam que iam passar o mês sem serem humilhados? O evento **{eventName}** tá liberado!\n\nJuntem **{currencyName}** nos drops do baú e na Arte da Semana. Quem terminar no topo ganha **{firstPrize}**. Quem perder, só passa vergonha mesmo.\n\nUse `/py-infoevento` pra entender antes de chorar no chat geral.',
    dropEmbedFooter: 'Dica: Use /py-infoevento para entender a pontuação e prazos!',
    artOfWeekWinner: '🎨 **ARTE DA SEMANA DEFINIDA!**\n\nOlha só, parece que temos alguém talentoso no meio de tantos rabiscos. Parabéns {author}, sua arte foi a mais votada e você garantiu **+{reward} {currencyName}**!\n\nConfiram a obra de arte abaixo:',
    infoEventTitle: '🕸️ {eventName} — GUIA OFICIAL 🕸️',
    infoEventDescription: 'Bem-vindo(a) ao evento temático oficial da Cringelândia! Acumule **{currencyName}** participando das atividades e dispute o topo do placar.',
    infoEventRules: '• **Baú da Pyxie (Drops):** Surgem de surpresa em {dropsChannel} (3x/dia na semana e 6x/dia nos fins de semana). Seja o primeiro a clicar na reação certa!\n• **Atividade no Canal de Drops:** Converse e interaja em {dropsChannel} nos horários especiais para ganhar moedas automáticas:\n  - ☀️ **Manhã (06:00 às 11:00 BRT):** Ganhe **+1 {currencyName}** (anúncio e entrega às 11:00 BRT)\n  - 🌙 **Madrugada (23:00 às 03:00 BRT):** Ganhe **+2 {currencyName}** (anúncio e entrega às 03:00 BRT)\n• **Arte da Semana:** Poste sua arte em {artChannel} marcando a Pyxie (@Pyxie). A arte mais votada aos domingos (10:00 BRT) ganha **+{reward} {currencyName}**!',
    infoEventExtra: '> Use **/py-rank** para conferir o placar dos membros mais dedicados!\n> Dúvidas ou choro? Procure a moderação antes de passar vergonha no chat geral.',
  },
  restrictions: {
    excludedUserIds: ['214153735281180673'], // Criador da Pyxie inelegível para ganhar moedas sazonais ou constar no placar
    excludedRoleIds: [],
  },
};

const DEFAULT_DATA = {
  balances: {},
  userProfiles: {},
  currentWeekArt: [],
  activity: {
    morningUserIds: [],
    nightUserIds: [],
  },
  history: {
    lastDropMessageId: null,
    lastWinners: null,
    lastArtTallyAt: null,
    talliedArtMessageIds: [],
  },
};

// Referências em tempo de execução
let clientRef = null;
let appRef = null;
let sendIpcRef = null;
let scheduledJobs = [];
let seasonalMessageHandler = null;

// Escrita Atômica Segura
function atomicWriteJson(filePath, data) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tempPath = `${filePath}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  try {
    fs.writeFileSync(tempPath, JSON.stringify(data), 'utf8');
    fs.renameSync(tempPath, filePath);
    return true;
  } catch (err) {
    console.error(`[Seasonal] Erro na escrita atômica em ${filePath}:`, err);
    try {
      if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    } catch (_) {}
    return false;
  }
}

function loadConfig() {
  try {
    // Migração transparente de legado em data/ para data/cringelandia/
    if (CONFIG_PATH === DEFAULT_CONFIG_PATH && !fs.existsSync(DEFAULT_CONFIG_PATH)) {
      const legacyPath = path.join(LEGACY_DIR, 'seasonalConfig.json');
      if (fs.existsSync(legacyPath)) {
        if (!fs.existsSync(CRINGELANDIA_DIR)) fs.mkdirSync(CRINGELANDIA_DIR, { recursive: true });
        try {
          fs.copyFileSync(legacyPath, DEFAULT_CONFIG_PATH);
          console.log('[Seasonal] Configuração migrada com sucesso de data/ para data/cringelandia/seasonalConfig.json');
        } catch (_) {}
      }
    }
    if (!fs.existsSync(CONFIG_PATH)) {
      atomicWriteJson(CONFIG_PATH, DEFAULT_CONFIG);
      return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    }
    const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      // Sem opt-in de moeda sazonal, o nome é sempre Moedinhas (config antiga não mente).
      ...(parsed.useSeasonalCurrency === true ? {} : { currencyName: 'Moedinhas', useSeasonalCurrency: false }),
      artOfWeek: { ...DEFAULT_CONFIG.artOfWeek, ...(parsed.artOfWeek || {}) },
      channels: { ...DEFAULT_CONFIG.channels, ...(parsed.channels || {}) },
      restrictions: {
        excludedUserIds: Array.isArray(parsed?.restrictions?.excludedUserIds)
          ? parsed.restrictions.excludedUserIds.map(String)
          : [...DEFAULT_CONFIG.restrictions.excludedUserIds],
        excludedRoleIds: Array.isArray(parsed?.restrictions?.excludedRoleIds)
          ? parsed.restrictions.excludedRoleIds.map(String)
          : [...DEFAULT_CONFIG.restrictions.excludedRoleIds],
      },
    };
  } catch (err) {
    console.error('[Seasonal] Falha ao ler seasonalConfig.json, usando padrão:', err);
    return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
  }
}

function saveConfig(updates, overwrite = false) {
  if (overwrite) {
    atomicWriteJson(CONFIG_PATH, updates);
    return updates;
  }
  const current = loadConfig();
  const merged = {
    ...current,
    ...updates,
    channels: { ...(current.channels || {}), ...(updates.channels || {}) },
    dates: { ...(current.dates || {}), ...(updates.dates || {}) },
    prizes: { ...(current.prizes || {}), ...(updates.prizes || {}) },
    assets: {
      ...(current.assets || {}),
      ...(updates.assets || {}),
      emojis: {
        ...(current.assets?.emojis || {}),
        ...(updates.assets?.emojis || {}),
        ...(Array.isArray(updates.assets?.emojis?.dropDecoys) ? { dropDecoys: updates.assets.emojis.dropDecoys } : {}),
        ...(Array.isArray(updates.assets?.emojis?.artOfWeek) ? { artOfWeek: updates.assets.emojis.artOfWeek } : {}),
      },
    },
    templates: { ...(current.templates || {}), ...(updates.templates || {}) },
    restrictions: {
      excludedUserIds: Array.isArray(updates.restrictions?.excludedUserIds)
        ? updates.restrictions.excludedUserIds.map(String)
        : (current.restrictions?.excludedUserIds || []),
      excludedRoleIds: Array.isArray(updates.restrictions?.excludedRoleIds)
        ? updates.restrictions.excludedRoleIds.map(String)
        : (current.restrictions?.excludedRoleIds || []),
    },
  };
  atomicWriteJson(CONFIG_PATH, merged);
  return merged;
}

function loadData() {
  try {
    // Migração transparente de legado em data/ para data/cringelandia/
    if (DATA_PATH === DEFAULT_DATA_PATH && !fs.existsSync(DEFAULT_DATA_PATH)) {
      const legacyPath = path.join(LEGACY_DIR, 'seasonalData.json');
      if (fs.existsSync(legacyPath)) {
        if (!fs.existsSync(CRINGELANDIA_DIR)) fs.mkdirSync(CRINGELANDIA_DIR, { recursive: true });
        try {
          fs.copyFileSync(legacyPath, DEFAULT_DATA_PATH);
          console.log('[Seasonal] Dados migrados com sucesso de data/ para data/cringelandia/seasonalData.json');
        } catch (_) {}
      }
    }
    if (!fs.existsSync(DATA_PATH)) {
      atomicWriteJson(DATA_PATH, DEFAULT_DATA);
      return JSON.parse(JSON.stringify(DEFAULT_DATA));
    }
    const raw = fs.readFileSync(DATA_PATH, 'utf8');
    return { ...DEFAULT_DATA, ...JSON.parse(raw) };
  } catch (err) {
    console.error('[Seasonal] Falha ao ler seasonalData.json, usando padrão:', err);
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  }
}

function saveData(updates) {
  const current = loadData();
  const merged = { ...current, ...updates };
  atomicWriteJson(DATA_PATH, merged);
  return merged;
}

function isSeasonalActive() {
  const cfg = loadConfig();
  return Boolean(cfg.active);
}

// Arte da Semana é permanente: vale com o evento sazonal desligado.
function isArtOfWeekActive() {
  const cfg = loadConfig();
  return Boolean(cfg.active || cfg.artOfWeek?.enabled);
}

function startArtOnly() {
  stopJobsAndListeners();
  if (!clientRef) return;
  const artHandler = require('./artHandler');
  artHandler.start(clientRef);
  seasonalMessageHandler = (message) => {
    artHandler.handleArtSubmission(message, clientRef).catch((err) => {
      console.error('[Seasonal] Erro ao processar submissão de arte:', err);
    });
  };
  clientRef.on('messageCreate', seasonalMessageHandler);
  console.log('[Seasonal] Arte da Semana permanente ativa (evento sazonal desligado).');
}

// Catálogo em memória de Application Emojis da Pyxie (1.182 emojis)
const appEmojisMapByName = new Map();
const appEmojisMapById = new Map();
let simplifiedAppEmojisCache = null;

function getSimplifiedAppEmojis() {
  if (simplifiedAppEmojisCache) return simplifiedAppEmojisCache;
  try {
    const catalogPath = path.join(__dirname, '..', '..', 'data', 'discordAppEmojis.json');
    if (fs.existsSync(catalogPath)) {
      const raw = fs.readFileSync(catalogPath, 'utf8');
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : (parsed.items || []);
      simplifiedAppEmojisCache = list.map((e) => ({
        id: String(e.id),
        name: e.name,
        animated: Boolean(e.animated),
        url: `https://cdn.discordapp.com/emojis/${e.id}.${e.animated ? 'gif' : 'png'}`,
      }));
      for (const e of simplifiedAppEmojisCache) {
        appEmojisMapByName.set(e.name.toLowerCase(), e);
        appEmojisMapById.set(String(e.id), e);
      }
      return simplifiedAppEmojisCache;
    }
  } catch (err) {
    console.warn('[Seasonal] Falha ao carregar discordAppEmojis.json:', err.message);
  }
  simplifiedAppEmojisCache = [];
  return simplifiedAppEmojisCache;
}

// Inicializa catálogo imediatamente
getSimplifiedAppEmojis();

// Resolução de objeto completo de emoji para Drops, Embeds e Reações
function resolveSeasonalEmojiObject(client, emojiKeyOrId, fallback = '🎃') {
  getSimplifiedAppEmojis();

  if (!emojiKeyOrId) {
    return {
      id: null,
      name: 'padrao',
      animated: false,
      formatted: fallback,
      reactable: fallback,
      url: null,
      isUnicode: true,
    };
  }

  const str = String(emojiKeyOrId).trim();

  // 1. Emoji Unicode direto
  if (/\p{Extended_Pictographic}/u.test(str)) {
    return {
      id: null,
      name: str,
      animated: false,
      formatted: str,
      reactable: str,
      url: null,
      isUnicode: true,
    };
  }

  // 2. Busca por Snowflake ID no catálogo de Application Emojis da Pyxie
  if (appEmojisMapById.has(str)) {
    const item = appEmojisMapById.get(str);
    return {
      id: item.id,
      name: item.name,
      animated: item.animated,
      formatted: item.animated ? `<a:${item.name}:${item.id}>` : `<:${item.name}:${item.id}>`,
      reactable: item.id,
      url: item.url,
      isUnicode: false,
    };
  }

  // 3. Busca por Nome ou Alias no catálogo de Application Emojis da Pyxie
  const lower = str.toLowerCase();
  const aliasNameMap = {
    '4124hellokit': '4124hellokittypumpkin',
    'ardiscordzomb': 'ardiscordzombie',
    '5479_kindergarten': '5479_kindergarten2_pumpkin',
    '82336witchscaul': '82336witchscauldron',
  };
  const targetName = aliasNameMap[lower] || lower;
  if (appEmojisMapByName.has(targetName)) {
    const item = appEmojisMapByName.get(targetName);
    return {
      id: item.id,
      name: item.name,
      animated: item.animated,
      formatted: item.animated ? `<a:${item.name}:${item.id}>` : `<:${item.name}:${item.id}>`,
      reactable: item.id,
      url: item.url,
      isUnicode: false,
    };
  }

  // 4. Busca no cache da Guild ou do Bot
  if (client) {
    const found =
      client.emojis?.cache?.find((e) => e.name === str || e.id === str || e.name?.toLowerCase() === lower) ||
      client.application?.emojis?.cache?.find((e) => e.name === str || e.id === str || e.name?.toLowerCase() === lower);

    if (found) {
      return {
        id: String(found.id),
        name: found.name,
        animated: Boolean(found.animated),
        formatted: found.toString(),
        reactable: String(found.id),
        url: found.url || `https://cdn.discordapp.com/emojis/${found.id}.${found.animated ? 'gif' : 'png'}`,
        isUnicode: false,
      };
    }
  }

  // 5. Fallbacks temáticos canônicos caso emoji não esteja no catálogo
  const knownFallbacks = {
    '5479_kindergarten': '🎃',
    'ardiscordzomb': '🧟',
    'ardiscordzombie': '🧟',
    'purplecandy': '🍬',
    'halloweenabobora': '🎃',
    'kuromiwitch': '🧙',
    'witchwumpus': '🧙',
    '82336witchscaul': '🍲',
    '4124hellokit': '🐱',
    '31772purpleween': '🎃',
    '8320_hallowee': '🎨',
    '36577halloween': '🖼️',
    'halloweenpokemon': '🦇',
    'halloweentot8': '👻',
    'halloweentot83': '👻',
    'halloween3gif55': '🕸️',
    'cafehalloweenbat': '🦇',
    'halloween47': '🕯️',
  };

  const fb = knownFallbacks[lower] || fallback;
  return {
    id: null,
    name: str,
    animated: false,
    formatted: fb,
    reactable: fb,
    url: null,
    isUnicode: true,
  };
}

// Resolução inteligente de emojis para Discord e Web (retorna string formatada para embeds)
function resolveSeasonalEmoji(client, emojiKeyOrId, fallback = '🎃') {
  const obj = resolveSeasonalEmojiObject(client, emojiKeyOrId, fallback);
  return obj.formatted;
}

// Validador de inelegibilidade/exclusão (Usuários ou Cargos incapazes de ganhar moedas ou constar no placar)
function isUserExcluded(userId, member = null, config = null) {
  if (!userId) return false;
  const uid = String(userId).trim();
  const cfg = config || loadConfig();
  const restrictions = cfg.restrictions || {};

  const excludedUserIds = Array.isArray(restrictions.excludedUserIds)
    ? restrictions.excludedUserIds.map((id) => String(id).trim())
    : [];
  if (excludedUserIds.includes(uid)) {
    return true;
  }

  const excludedRoleIds = Array.isArray(restrictions.excludedRoleIds)
    ? restrictions.excludedRoleIds.map((id) => String(id).trim())
    : [];
  if (excludedRoleIds.length === 0) {
    return false;
  }

  // 1. Verifica no objeto member (GuildMember / InteractionMember) se fornecido
  if (member) {
    if (member.roles && member.roles.cache) {
      if (member.roles.cache.some((r) => excludedRoleIds.includes(String(r.id)))) {
        return true;
      }
    } else if (Array.isArray(member._roles)) {
      if (member._roles.some((rId) => excludedRoleIds.includes(String(rId)))) {
        return true;
      }
    } else if (Array.isArray(member.roles)) {
      if (member.roles.some((rId) => excludedRoleIds.includes(String(rId)))) {
        return true;
      }
    }
  }

  // 2. Tenta verificar no cache da guilda se clientRef estiver disponível
  if (clientRef && clientRef.guilds) {
    try {
      const targetGuildId = '1453890868980482090';
      const guild = clientRef.guilds.cache.get(targetGuildId);
      if (guild) {
        const m = guild.members.cache.get(uid);
        if (m && m.roles && m.roles.cache) {
          if (m.roles.cache.some((r) => excludedRoleIds.includes(String(r.id)))) {
            return true;
          }
        }
      }
    } catch (_) {}
  }

  return false;
}

function usesSeasonalCurrency(cfg = loadConfig()) {
  return cfg?.useSeasonalCurrency === true;
}
function currencyNameFor(cfg = loadConfig()) {
  return usesSeasonalCurrency(cfg) ? (cfg.currencyName || 'Moedinhas') : 'Moedinhas';
}

// Crédito de recompensa do módulo. Padrão (decisão 18/12/2026): Moedinha principal,
// mesma economia do daily/bump. Prêmio de concurso (Arte da Semana) ignora o teto
// diário de ganhos para nunca sumir; drops/atividade respeitam o teto. Saldo sazonal
// separado só existe com useSeasonalCurrency: true explícito na config.
function addSeasonalBalance(userId, amount, reasonInfo = null, member = null) {
  if (!userId || typeof amount !== 'number') return 0;
  if (amount > 0 && isUserExcluded(userId, member)) {
    console.log(`[Seasonal] Usuário ${userId} está na lista de exclusão/inelegibilidade do evento. Ganho de ${amount} moedas bloqueado.`);
    return getSeasonalBalance(userId);
  }
  if (!usesSeasonalCurrency()) {
    const economy = require('../../services/economy');
    if (amount >= 0) {
      return economy.addCoins(userId, amount, { bypassCap: reasonInfo?.source === 'art_weekly' });
    }
    return economy.updateUserAccount(userId, (acc) => { acc.coins = Math.max(0, (acc.coins || 0) + amount); }).coins;
  }

  const data = loadData();
  const current = Number(data.balances[userId] || 0);
  const updated = Math.max(0, current + amount);
  data.balances[userId] = updated;

  // Auditoria e Registro de Transações (Ledger, só no modo opt-in)
  data.history = data.history || {};
  data.history.pumpkinGains = data.history.pumpkinGains || [];
  const profile = data.userProfiles?.[String(userId)] || {};
  const gainEntry = {
    id: `gain_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    userId: String(userId),
    username: profile.username || 'usuário',
    displayName: profile.displayName || profile.username || `Aventureiro (${String(userId).slice(-4)})`,
    avatarUrl: profile.avatarUrl || null,
    amount,
    currentBalance: updated,
    source: reasonInfo?.source || 'sistema',
    description: reasonInfo?.description || (amount > 0 ? `Ganhou +${amount} ${currencyNameFor()}` : `${amount} ${currencyNameFor()}`),
    timestamp: Date.now(),
  };
  data.history.pumpkinGains.unshift(gainEntry);
  if (data.history.pumpkinGains.length > 50) {
    data.history.pumpkinGains = data.history.pumpkinGains.slice(0, 50);
  }

  saveData(data);
  return updated;
}

function getSeasonalBalance(userId) {
  if (!userId) return 0;
  if (isUserExcluded(userId)) return 0;
  if (!usesSeasonalCurrency()) return require('../../services/economy').getBalance(userId);
  const data = loadData();
  return Number(data.balances[userId] || 0);
}

function getTopSeasonalBalances(limit = 10) {
  const data = loadData();
  return Object.entries(data.balances || {})
    .filter(([userId]) => !isUserExcluded(userId))
    .map(([userId, balance]) => ({ userId, balance: Number(balance) }))
    .sort((a, b) => b.balance - a.balance)
    .slice(0, limit);
}

function updateUserProfile(userId, profile) {
  if (!userId || !profile) return;
  const data = loadData();
  data.userProfiles = data.userProfiles || {};
  data.userProfiles[String(userId)] = {
    ...(data.userProfiles[String(userId)] || {}),
    ...profile,
    updatedAt: Date.now(),
  };
  saveData(data);
}

function getSeasonalLeaderboard(limit = 50) {
  const data = loadData();
  const balances = data.balances || {};
  const profiles = data.userProfiles || {};
  const entries = Object.entries(balances)
    .filter(([userId]) => !isUserExcluded(userId))
    .map(([userId, balance]) => {
      const prof = profiles[userId] || {};
      const shortId = String(userId).slice(-4);
      return {
        userId,
        balance: Number(balance) || 0,
        username: prof.username || prof.tag || `Aventureiro#${shortId}`,
        displayName: prof.displayName || prof.username || prof.tag || `Aventureiro (${shortId})`,
        avatarUrl: prof.avatarUrl || prof.avatar || `https://cdn.discordapp.com/embed/avatars/${(Number(shortId) || 0) % 5}.png`,
      };
    })
    .filter((e) => e.balance > 0)
    .sort((a, b) => b.balance - a.balance);

  return entries.slice(0, limit).map((e, idx) => ({
    rank: idx + 1,
    ...e,
  }));
}

// Gestão de Exclusões e Zeramento de Saldos Sazonais
function resetUserSeasonalBalance(userId) {
  if (!userId) return false;
  const uid = String(userId).trim();
  const data = loadData();
  let changed = false;
  if (data.balances && Object.prototype.hasOwnProperty.call(data.balances, uid)) {
    delete data.balances[uid];
    changed = true;
  }
  if (data.userProfiles && data.userProfiles[uid]) {
    delete data.userProfiles[uid];
    changed = true;
  }
  if (changed) {
    saveData(data);
  }
  // `changed` diz se havia saldo de verdade: o painel avisa quando o ID não tinha nada (Q142).
  return changed;
}

function excludeUser(userId) {
  if (!userId) return false;
  const uid = String(userId).trim();
  const cfg = loadConfig();
  cfg.restrictions = cfg.restrictions || { excludedUserIds: [], excludedRoleIds: [] };
  const list = Array.isArray(cfg.restrictions.excludedUserIds)
    ? cfg.restrictions.excludedUserIds.map(String)
    : [];
  if (!list.includes(uid)) {
    list.push(uid);
    cfg.restrictions.excludedUserIds = list;
    saveConfig(cfg);
  }
  resetUserSeasonalBalance(uid);
  return true;
}

function unexcludeUser(userId) {
  if (!userId) return false;
  const uid = String(userId).trim();
  const cfg = loadConfig();
  cfg.restrictions = cfg.restrictions || { excludedUserIds: [], excludedRoleIds: [] };
  const list = Array.isArray(cfg.restrictions.excludedUserIds)
    ? cfg.restrictions.excludedUserIds.map(String)
    : [];
  cfg.restrictions.excludedUserIds = list.filter((id) => id !== uid);
  saveConfig(cfg);
  return true;
}

function excludeRole(roleId) {
  if (!roleId) return false;
  const rid = String(roleId).trim();
  const cfg = loadConfig();
  cfg.restrictions = cfg.restrictions || { excludedUserIds: [], excludedRoleIds: [] };
  const list = Array.isArray(cfg.restrictions.excludedRoleIds)
    ? cfg.restrictions.excludedRoleIds.map(String)
    : [];
  if (!list.includes(rid)) {
    list.push(rid);
    cfg.restrictions.excludedRoleIds = list;
    saveConfig(cfg);
  }
  return true;
}

function unexcludeRole(roleId) {
  if (!roleId) return false;
  const rid = String(roleId).trim();
  const cfg = loadConfig();
  cfg.restrictions = cfg.restrictions || { excludedUserIds: [], excludedRoleIds: [] };
  const list = Array.isArray(cfg.restrictions.excludedRoleIds)
    ? cfg.restrictions.excludedRoleIds.map(String)
    : [];
  cfg.restrictions.excludedRoleIds = list.filter((id) => id !== rid);
  saveConfig(cfg);
  return true;
}

function getRestrictions() {
  const cfg = loadConfig();
  return {
    excludedUserIds: cfg.restrictions?.excludedUserIds || [],
    excludedRoleIds: cfg.restrictions?.excludedRoleIds || [],
  };
}

async function syncTopUserProfiles(client = clientRef) {
  try {
    const data = loadData();
    data.userProfiles = data.userProfiles || {};
    let changed = false;
    const userIds = Object.keys(data.balances || {});
    if (!userIds.length) return;

    let cringelandiaGuild = null;
    if (client && client.guilds) {
      try {
        cringelandiaGuild = client.guilds.cache.get('1453890868980482090') || await client.guilds.fetch('1453890868980482090').catch(() => null);
      } catch (_) {}
    }

    const token = process.env.DISCORD_TOKEN;

    for (const id of userIds) {
      const existing = data.userProfiles[id];
      const isGeneric = !existing || !existing.displayName || existing.displayName.startsWith('Aventureiro');
      if (isGeneric || !existing.avatarUrl) {
        let fetchedUser = null;
        let memberNick = null;
        let memberAvatar = null;

        if (client && client.users) {
          try {
            fetchedUser = await client.users.fetch(id).catch(() => null);
            if (cringelandiaGuild) {
              const m = cringelandiaGuild.members.cache.get(id) || await cringelandiaGuild.members.fetch(id).catch(() => null);
              if (m) {
                memberNick = m.displayName;
                memberAvatar = typeof m.displayAvatarURL === 'function' ? m.displayAvatarURL({ extension: 'png', size: 128 }) : null;
              }
            }
          } catch (_) {}
        } else if (token && typeof fetch === 'function') {
          try {
            const memRes = await fetch(`https://discord.com/api/v10/guilds/1453890868980482090/members/${id}`, {
              headers: { Authorization: `Bot ${token}` },
            });
            if (memRes.ok) {
              const memData = await memRes.json();
              if (memData && memData.user) {
                fetchedUser = memData.user;
                memberNick = memData.nick || memData.user.global_name || memData.user.username;
                if (memData.avatar) {
                  memberAvatar = `https://cdn.discordapp.com/guilds/1453890868980482090/users/${id}/avatars/${memData.avatar}.png?size=128`;
                }
              }
            }
            if (!fetchedUser) {
              const uRes = await fetch(`https://discord.com/api/v10/users/${id}`, {
                headers: { Authorization: `Bot ${token}` },
              });
              if (uRes.ok) {
                fetchedUser = await uRes.json();
              }
            }
          } catch (_) {}
        }

        if (fetchedUser) {
          const username = fetchedUser.username || fetchedUser.tag || `User#${String(id).slice(-4)}`;
          const displayName = memberNick || fetchedUser.displayName || fetchedUser.global_name || fetchedUser.globalName || username;
          let avatarUrl = memberAvatar;
          if (!avatarUrl) {
            if (typeof fetchedUser.displayAvatarURL === 'function') {
              avatarUrl = fetchedUser.displayAvatarURL({ extension: 'png', size: 128 });
            } else if (fetchedUser.avatar) {
              avatarUrl = `https://cdn.discordapp.com/avatars/${id}/${fetchedUser.avatar}.png?size=128`;
            } else {
              avatarUrl = `https://cdn.discordapp.com/embed/avatars/${Number(String(id).slice(-4)) % 5}.png`;
            }
          }

          data.userProfiles[id] = {
            username,
            displayName,
            avatarUrl,
            updatedAt: Date.now(),
          };
          changed = true;
        }
      }
    }

    if (changed) {
      saveData(data);
    }
  } catch (err) {
    console.warn('[Seasonal] Falha ao sincronizar perfis de usuários:', err.message);
  }
}

// Verificação de Encerramento e Premiação
async function checkEndEvent(client = clientRef) {
  const config = loadConfig();
  if (!config.active) return false;

  const endTimestamp = Date.parse(config.dates.endDate);
  if (isNaN(endTimestamp)) return false;

  const now = Date.now();
  if (now >= endTimestamp) {
    // Este prazo já foi encerrado e anunciado: só garante que o evento fique desligado, sem repetir o anúncio.
    if (loadData().history?.lastWinners?.endDate === config.dates.endDate) {
      saveConfig({ active: false });
      stop();
      return false;
    }
    console.log('[Seasonal] Data limite atingida! Encerrando evento sazonal automaticamente...');
    await finalizeAndRewardEvent(client, 'Data limite de evento atingida.');
    return true;
  }
  return false;
}

async function finalizeAndRewardEvent(client = clientRef, reason = 'Fim do período do evento') {
  const config = loadConfig();
  const data = loadData();

  // 1. Desliga o evento
  config.active = false;
  saveConfig({ active: false });

  // 2. Apura os 3 primeiros colocados
  const topWinners = getTopSeasonalBalances(3);
  data.history.lastWinners = {
    date: new Date().toISOString(),
    endDate: config.dates.endDate,
    reason,
    winners: topWinners,
  };
  saveData(data);

  // 3. Publica embed de encerramento se canal de anúncios configurado
  if (client && config.channels.announcementsChannelId) {
    try {
      const channel = await client.channels.fetch(config.channels.announcementsChannelId).catch(() => null);
      if (channel && channel.isTextBased()) {
        const currencyEmoji = resolveSeasonalEmoji(client, config.assets?.emojis?.currency, '🎃');
        const winnerLines = topWinners.length
          ? topWinners.map((w, idx) => {
              const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉';
              const prize = idx === 0 ? config.prizes.firstPlace : idx === 1 ? config.prizes.secondPlace : config.prizes.thirdPlace;
              return `${medal} <@${w.userId}> — **${w.balance}** ${currencyEmoji} ${config.currencyName}\n> 🎁 *Prêmio:* ${prize || 'Honra e Glória'}`;
            }).join('\n\n')
          : 'Ninguém teve coragem de juntar moedas suficientes. Que vexame.';

        const endEmbed = new EmbedBuilder()
          .setColor('#7c3aed')
          .setTitle(`🕸️ ${config.eventName.toUpperCase()} — EVENTO ENCERRADO! 🕸️`)
          .setDescription(
            `Chegou ao fim o circo dos horrores! A Pyxie agradece (ou não) a todos que tentaram não passar vergonha.\n\n` +
            `🏆 **VENCEDORES OFICIAIS:**\n\n${winnerLines}\n\n` +
            `*Os prêmios serão entregues pela moderação. Quem perdeu, chore na fila do pão!*`
          )
          .setFooter({ text: config.templates.dropEmbedFooter || 'Dica: Use /py-infoevento para entender a pontuação e prazos!' })
          .setTimestamp();

        await channel.send({ embeds: [endEmbed] }).catch(() => null);
      }
    } catch (err) {
      console.error('[Seasonal] Erro ao enviar anúncio de encerramento:', err);
    }
  }

  // 4. Libera 100% da memória
  stop();
}

// Inicialização e Ciclo de Vida do Plugin
function init(client, app, sendIpc = null) {
  if (sendIpc) {
    sendIpcRef = sendIpc;
  }

  if (app) {
    appRef = app;
    setupWebRoutes(app);
  }

  if (client) {
    clientRef = client;
    syncTopUserProfiles(client).catch(() => null);
    const config = loadConfig();
    if (config.active) {
      start();
    } else if (config.artOfWeek?.enabled) {
      startArtOnly();
    } else {
      stopJobsAndListeners();
    }
  }
}

function reload() {
  const config = loadConfig();
  if (config.active) {
    stopJobsAndListeners();
    if (clientRef) {
      const artHandler = require('./artHandler');
      const dropHandler = require('./dropHandler');
      const activityHandler = require('./activityHandler');
      artHandler.start(clientRef);
      dropHandler.start(clientRef);
      activityHandler.start(clientRef);

      seasonalMessageHandler = (message) => {
        artHandler.handleArtSubmission(message, clientRef).catch((err) => {
          console.error('[Seasonal] Erro ao processar submissão de arte:', err);
        });
        try {
          activityHandler.trackMessage(message);
        } catch (err) {
          console.error('[Seasonal] Erro ao processar atividade sazonal:', err);
        }
      };
      clientRef.on('messageCreate', seasonalMessageHandler);
    }
  } else if (config.artOfWeek?.enabled) {
    startArtOnly();
  } else {
    stopJobsAndListeners();
  }
}

function start(broadcastAnnouncement = false) {
  const config = loadConfig();
  saveConfig({ active: true });

  // Limpa agendamentos anteriores para evitar duplicações
  stopJobsAndListeners();

  const artHandler = require('./artHandler');
  const dropHandler = require('./dropHandler');
  const activityHandler = require('./activityHandler');

  // Inicia crons dos submódulos
  artHandler.start(clientRef);
  dropHandler.start(clientRef);
  activityHandler.start(clientRef);

  // Listener para submissão de artes da semana e atividade de mensagens
  if (clientRef) {
    seasonalMessageHandler = (message) => {
      artHandler.handleArtSubmission(message, clientRef).catch((err) => {
        console.error('[Seasonal] Erro ao processar submissão de arte:', err);
      });
      try {
        activityHandler.trackMessage(message);
      } catch (err) {
        console.error('[Seasonal] Erro ao processar atividade sazonal:', err);
      }
    };
    clientRef.on('messageCreate', seasonalMessageHandler);
  }

  // Cron diário às 23:59 BRT para verificação pontual do término (zero memory leak)
  const endCheckJob = cron.schedule(
    '59 23 * * *',
    () => {
      checkEndEvent(clientRef).catch((err) => console.error('[Seasonal] Erro na checagem diária de encerramento:', err));
    },
    { timezone: config.dates.timezone || 'America/Sao_Paulo' }
  );
  scheduledJobs.push(endCheckJob);

  // Checagem imediata ao iniciar
  checkEndEvent(clientRef).catch(() => null);

  // Anúncio público oficial se solicitado
  if (broadcastAnnouncement && clientRef && config.channels.announcementsChannelId) {
    sendStartAnnouncement(clientRef, config).catch((err) => console.error('[Seasonal] Falha ao enviar anúncio de início:', err));
  }

  console.log('[Seasonal] Módulo sazonal ativado e agendado com sucesso!');
}

function stop(full = false) {
  saveConfig({ active: false });
  // Desligar o evento sazonal não desliga a Arte da Semana permanente.
  if (!full && loadConfig().artOfWeek?.enabled && clientRef) {
    startArtOnly();
    console.log('[Seasonal] Evento sazonal desativado; Arte da Semana permanente segue ativa.');
    return;
  }
  stopJobsAndListeners();
  console.log('[Seasonal] Módulo sazonal desativado e memória limpa.');
}

function stopJobsAndListeners() {
  // Para submódulos
  try {
    const artHandler = require('./artHandler');
    artHandler.stop();
  } catch (_) {}

  try {
    const dropHandler = require('./dropHandler');
    dropHandler.stop();
  } catch (_) {}

  try {
    const activityHandler = require('./activityHandler');
    activityHandler.stop();
  } catch (_) {}

  // Cancela crons do orquestrador
  for (const job of scheduledJobs) {
    try {
      job.stop();
    } catch (_) {}
  }
  scheduledJobs = [];

  // Remove listener do bot se estiver ativo
  if (clientRef && seasonalMessageHandler) {
    clientRef.removeListener('messageCreate', seasonalMessageHandler);
    seasonalMessageHandler = null;
  }
}

async function sendStartAnnouncement(client, config) {
  if (!config.channels.announcementsChannelId) return;
  const channel = await client.channels.fetch(config.channels.announcementsChannelId).catch(() => null);
  if (!channel || !channel.isTextBased()) return;

  const rawText = config.templates.announcementText || DEFAULT_CONFIG.templates.announcementText;
  const replaced = rawText
    .replace(/{eventName}/g, config.eventName)
    .replace(/{currencyName}/g, config.currencyName)
    .replace(/{firstPrize}/g, config.prizes.firstPlace || 'prêmio misterioso');

  const startEmbed = new EmbedBuilder()
    .setColor('#a855f7')
    .setTitle(`🕸️ ${config.eventName.toUpperCase()} 🕸️`)
    .setDescription(replaced)
    .setFooter({ text: config.templates.dropEmbedFooter || DEFAULT_CONFIG.templates.dropEmbedFooter })
    .setTimestamp();
  const startImage = pickImageUrl(config.assets?.chestImageUrl);
  if (startImage) startEmbed.setImage(startImage);

  await channel.send({ embeds: [startEmbed] }).catch(() => null);
}

// Configuração das rotas web administrativas desacopladas
function setupWebRoutes(app) {
  // Evita re-registrar rotas caso init seja chamado múltiplas vezes
  if (app._seasonalRoutesRegistered) return;
  app._seasonalRoutesRegistered = true;

  const { requireAdminAuth } = require('../../services/adminAuth');
  const cardRenderer = require('./cardRenderer');

  // 0. Rotas públicas do Ranking ao Vivo (com isolamento estrito por módulo)
  app.get(['/evento', '/ranking', '/evento/ranking', '/ranking-sazonal'], async (req, res) => {
    if (!isSeasonalActive()) {
      // Arte da Semana é permanente: sem evento, o link cai no destaque dela
      return res.redirect('/cringelandia#arte-da-semana');
    }

    await syncTopUserProfiles(clientRef);

    const config = loadConfig();
    const data = loadData();
    const leaderboard = getSeasonalLeaderboard(50);
    const lang = req.query.lang === 'en' ? 'en' : 'pt';
    const currencyEmojiObj = resolveSeasonalEmojiObject(clientRef, config.assets?.emojis?.currency, '🎃');

    res.render(path.join(__dirname, 'views', 'rankingSazonal.ejs'), {
      config,
      data,
      leaderboard,
      lang,
      currencyEmojiUrl: currencyEmojiObj.url || 'https://cdn.discordapp.com/emojis/1551355734577381447.png',
      currencyEmojiFormatted: currencyEmojiObj.formatted,
      active: true,
    });
  });

  app.get(['/api/sazonal/ranking', '/api/seasonal/ranking'], async (req, res) => {
    if (!isSeasonalActive()) {
      return res.json({
        success: false,
        active: false,
        leaderboard: [],
        message: 'Nenhum evento sazonal ativo no momento.',
      });
    }

    await syncTopUserProfiles(clientRef);

    const config = loadConfig();
    const data = loadData();
    const leaderboard = getSeasonalLeaderboard(50);
    const currencyEmojiObj = resolveSeasonalEmojiObject(clientRef, config.assets?.emojis?.currency, '🎃');

    let totalPumpkins = 0;
    for (const b of Object.values(data.balances || {})) {
      totalPumpkins += Number(b) || 0;
    }

    return res.json({
      success: true,
      active: true,
      eventName: config.eventName,
      currencyName: config.currencyName,
      currencyEmojiUrl: currencyEmojiObj.url || 'https://cdn.discordapp.com/emojis/1551355734577381447.png',
      currencyEmojiFormatted: currencyEmojiObj.formatted,
      endDate: config.dates?.endDate,
      timezone: config.dates?.timezone || 'America/Sao_Paulo',
      prizes: config.prizes,
      assets: config.assets,
      stats: {
        totalPumpkins,
        totalParticipants: Object.keys(data.balances || {}).length,
        totalArtSubmissions: (data.currentWeekArt || []).length,
      },
      leaderboard,
      currentWeekArt: (data.currentWeekArt || []).map((a) => {
        let displayImgUrl = a.imageUrl;
        if (!displayImgUrl || displayImgUrl.includes('cdn.discordapp.com/attachments/')) {
          displayImgUrl = `/api/sazonal/art-image/${a.messageId}`;
        }
        return {
          messageId: a.messageId,
          authorId: a.authorId,
          authorName: data.userProfiles?.[a.authorId]?.displayName || data.userProfiles?.[a.authorId]?.username || a.authorName || 'Artista da Cringelândia',
          authorAvatar: data.userProfiles?.[a.authorId]?.avatarUrl || data.userProfiles?.[a.authorId]?.avatar || a.authorAvatar || `https://cdn.discordapp.com/embed/avatars/${Number(String(a.authorId).slice(-2)) % 5}.png`,
          imageUrl: displayImgUrl,
          submittedAt: a.submittedAt,
        };
      }),
      lastArtWinner: (() => {
        const lastWinner = data.history?.lastArtWinner;
        if (!lastWinner) return null;
        const authorId = lastWinner.authorId;
        return {
          messageId: lastWinner.messageId,
          authorId,
          authorName: data.userProfiles?.[authorId]?.displayName || data.userProfiles?.[authorId]?.username || lastWinner.authorName || 'Artista Vencedor(a)',
          authorAvatar: data.userProfiles?.[authorId]?.avatarUrl || lastWinner.authorAvatar || `https://cdn.discordapp.com/embed/avatars/${Number(String(authorId).slice(-2)) % 5}.png`,
          imageUrl: `/api/sazonal/art-image/${lastWinner.messageId}`,
          votes: lastWinner.votes || 0,
          talliedAt: lastWinner.talliedAt,
        };
      })(),
      updatedAt: Date.now(),
    });
  });

  // Card de Imagem Viral para Redes Sociais & OpenGraph / Twitter Cards
  app.get(['/api/sazonal/card.png', '/api/sazonal/ranking-card.png', '/evento/card.png'], async (req, res) => {
    if (!isSeasonalActive()) {
      return res.status(404).send('Evento sazonal inativo');
    }
    try {
      await syncTopUserProfiles(clientRef);
      const config = loadConfig();
      const leaderboard = getSeasonalLeaderboard(5);
      const lang = req.query.lang === 'en' ? 'en' : 'pt';
      const force = req.query.force === 'true';

      const pngBuffer = await cardRenderer.renderLeaderboardCard(leaderboard, config, { lang, force });

      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=30');
      if (req.query.download === 'true') {
        res.setHeader('Content-Disposition', 'attachment; filename="ranking-cringelandia.png"');
      }
      return res.send(pngBuffer);
    } catch (err) {
      console.error('[Seasonal:Card] Erro ao gerar imagem do ranking:', err);
      return res.status(500).send('Erro ao renderizar imagem do ranking');
    }
  });

  // Proxy seguro de avatar com CORS habilitado
  app.get('/api/sazonal/avatar-proxy', async (req, res) => {
    const avatarUrl = req.query.url;
    if (!avatarUrl || typeof avatarUrl !== 'string' || !avatarUrl.startsWith('http')) {
      return res.status(400).send('URL de avatar inválida');
    }
    try {
      const fetchRes = await fetch(avatarUrl);
      if (!fetchRes.ok) return res.status(fetchRes.status).send('Erro ao buscar avatar');
      const buffer = Buffer.from(await fetchRes.arrayBuffer());
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Content-Type', fetchRes.headers.get('content-type') || 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.send(buffer);
    } catch (err) {
      return res.status(500).send(err.message);
    }
  });

  // Proxy permanente de imagens de arte com cache local em disco (Zero Links Quebrados)
  app.get(['/api/sazonal/art-image/:messageId', '/api/seasonal/art/:messageId'], async (req, res) => {
    const messageId = req.params.messageId;
    const imageHelper = require('./imageHelper');
    const cachedPath = imageHelper.getCachedImagePath(messageId);
    if (cachedPath) {
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.sendFile(cachedPath);
    }

    if (clientRef) {
      try {
        const config = loadConfig();
        const channelId = config.channels?.artChannelId;
        if (channelId) {
          const channel = await clientRef.channels.fetch(channelId).catch(() => null);
          if (channel) {
            const msg = await channel.messages.fetch(messageId).catch(() => null);
            if (msg) {
              const artHandler = require('./artHandler');
              const imgs = artHandler.extractImagesFromMessage(msg);
              if (imgs.length > 0 && imgs[0].url) {
                await imageHelper.cacheArtImage(imgs[0].url, messageId);
                const freshPath = imageHelper.getCachedImagePath(messageId);
                if (freshPath) {
                  res.setHeader('Cache-Control', 'public, max-age=86400');
                  return res.sendFile(freshPath);
                }
              }
            }
          }
        }
      } catch (err) {
        console.warn(`[Seasonal:ArtProxy] Erro ao recuperar imagem ${messageId}:`, err.message);
      }
    }

    return res.status(404).send('Arte não encontrada');
  });

  // Rota de visualização da página administrativa (/admin/sazonal)
  // A tela do evento mudou para o painel novo (/dashboard → Cringelândia → Evento sazonal).
  app.get('/admin/sazonal', (req, res) => res.redirect('/dashboard#/guild/1453890868980482090/seasonal'));

  // APIs do Painel Sazonal: Controle de Drops e Auditoria
  app.get('/api/admin/sazonal/drops-info', requireAdminAuth, (req, res) => {
    const dropHandler = require('./dropHandler');
    const data = loadData();
    const nextDrops = dropHandler.getNextScheduledDrops(5);
    const recentDrops = (data.history?.drops || []).slice(0, 20);
    const pumpkinGains = (data.history?.pumpkinGains || []).slice(0, 30);
    res.json({
      success: true,
      nextDrops,
      recentDrops,
      pumpkinGains,
    });
  });

  // APIs do Painel Sazonal
  app.get('/api/admin/sazonal/emojis', requireAdminAuth, (req, res) => {
    res.json({
      success: true,
      emojis: getSimplifiedAppEmojis(),
    });
  });

  app.get('/api/admin/sazonal/config', requireAdminAuth, (req, res) => {
    res.json({
      success: true,
      config: loadConfig(),
      data: loadData(),
    });
  });

  app.post('/api/admin/sazonal/config', requireAdminAuth, (req, res) => {
    try {
      const updates = req.body || {};
      // Imagens do evento: só https apontando para png/jpg/gif/webp (ou vazio).
      for (const key of ['chestImageUrl', 'infoEventImageUrl']) {
        const value = updates.assets?.[key];
        if (value === undefined || value === null) continue;
        const clean = String(value).trim();
        if (clean && !isValidImageUrl(clean)) {
          return res.status(400).json({ success: false, error: 'invalid_image_url', field: key });
        }
        updates.assets[key] = clean;
      }
      const saved = saveConfig(updates);
      if (clientRef) {
        reload();
      }
      if (sendIpcRef) {
        sendIpcRef({ type: 'SEASONAL_RELOAD' });
      }
      res.json({ success: true, config: saved });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/admin/sazonal/toggle', requireAdminAuth, (req, res) => {
    try {
      const { active, broadcast } = req.body || {};
      const shouldActive = Boolean(active);
      const saved = saveConfig({ active: shouldActive });

      if (clientRef) {
        if (shouldActive) {
          start(Boolean(broadcast));
        } else {
          stop();
        }
      }

      if (sendIpcRef) {
        sendIpcRef({
          type: shouldActive ? 'SEASONAL_START' : 'SEASONAL_STOP',
          broadcast: Boolean(broadcast),
        });
      }

      res.json({ success: true, active: isSeasonalActive() });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/admin/sazonal/trigger-drop', requireAdminAuth, async (req, res) => {
    try {
      const config = loadConfig();
      if (!config.channels?.dropsChannelId) {
        return res.status(400).json({
          success: false,
          error: 'Canal de drops não configurado! Preencha o ID do canal em "Canais da Cringelândia" e salve as alterações antes de testar.',
        });
      }

      if (clientRef) {
        const dropHandler = require('./dropHandler');
        const result = await dropHandler.triggerDrop(clientRef, true);
        return res.json({ success: Boolean(result), message: result ? 'Drop disparado com sucesso no Discord!' : 'Falha ao disparar drop no canal.' });
      }

      if (sendIpcRef) {
        const sent = sendIpcRef({ type: 'SEASONAL_TRIGGER_DROP', force: true });
        if (sent) {
          return res.json({ success: true, message: 'Baú de teste disparado com sucesso no canal do Discord!' });
        }
      }

      return res.status(400).json({ success: false, error: 'Bot Discord não está online para disparar o drop.' });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/admin/sazonal/trigger-art', requireAdminAuth, async (req, res) => {
    try {
      const config = loadConfig();
      if (!config.channels?.artChannelId) {
        return res.status(400).json({
          success: false,
          error: 'Canal de artes não configurado! Preencha o ID do canal em "Canais da Cringelândia" e salve as alterações antes de testar.',
        });
      }

      if (clientRef) {
        const artHandler = require('./artHandler');
        const result = await artHandler.tallyWeeklyArt(clientRef);
        return res.json({ success: Boolean(result), message: result?.message || 'Apuração realizada com sucesso!' });
      }

      if (sendIpcRef) {
        const sent = sendIpcRef({ type: 'SEASONAL_TRIGGER_ART' });
        if (sent) {
          return res.json({ success: true, message: 'Comando de apuração enviado ao bot Discord!' });
        }
      }

      return res.status(400).json({ success: false, error: 'Bot Discord não está online para apurar arte.' });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/admin/sazonal/trigger-activity', requireAdminAuth, async (req, res) => {
    try {
      const config = loadConfig();
      if (!config.channels?.dropsChannelId) {
        return res.status(400).json({
          success: false,
          error: 'Canal de drops não configurado!',
        });
      }

      const { windowType } = req.body || {};
      const type = windowType === 'night' ? 'night' : 'morning';

      if (clientRef) {
        const activityHandler = require('./activityHandler');
        const result = type === 'night'
          ? await activityHandler.tallyNight(clientRef)
          : await activityHandler.tallyMorning(clientRef);
        return res.json({
          success: true,
          message: `Apuração de atividade (${type}) executada! ${result.count || 0} usuários premiados.`,
          data: result,
        });
      }

      return res.status(400).json({ success: false, error: 'Bot Discord não está online para apurar atividade.' });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // APIs do Painel Sazonal: Restrições & Exclusões (Usuários e Cargos inelegíveis)
  app.get('/api/admin/sazonal/restrictions', requireAdminAuth, (req, res) => {
    res.json({
      success: true,
      restrictions: getRestrictions(),
    });
  });

  app.post('/api/admin/sazonal/restrictions/exclude-user', requireAdminAuth, (req, res) => {
    try {
      const { userId } = req.body || {};
      if (!/^\d{17,20}$/.test(String(userId || '').trim())) return res.status(400).json({ success: false, error: 'invalid_user' });
      excludeUser(userId);
      res.json({ success: true, restrictions: getRestrictions() });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/admin/sazonal/restrictions/unexclude-user', requireAdminAuth, (req, res) => {
    try {
      const { userId } = req.body || {};
      if (!/^\d{17,20}$/.test(String(userId || '').trim())) return res.status(400).json({ success: false, error: 'invalid_user' });
      unexcludeUser(userId);
      res.json({ success: true, restrictions: getRestrictions() });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/admin/sazonal/restrictions/exclude-role', requireAdminAuth, (req, res) => {
    try {
      const { roleId } = req.body || {};
      if (!/^\d{17,20}$/.test(String(roleId || '').trim())) return res.status(400).json({ success: false, error: 'invalid_role' });
      excludeRole(roleId);
      res.json({ success: true, restrictions: getRestrictions() });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/admin/sazonal/restrictions/unexclude-role', requireAdminAuth, (req, res) => {
    try {
      const { roleId } = req.body || {};
      if (!/^\d{17,20}$/.test(String(roleId || '').trim())) return res.status(400).json({ success: false, error: 'invalid_role' });
      unexcludeRole(roleId);
      res.json({ success: true, restrictions: getRestrictions() });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/admin/sazonal/reset-user', requireAdminAuth, (req, res) => {
    try {
      const { userId } = req.body || {};
      if (!/^\d{17,20}$/.test(String(userId || '').trim())) return res.status(400).json({ success: false, error: 'invalid_user' });
      // Sem saldo nem perfil sazonal: recusa em vez de dizer "zerado com sucesso" (Q142).
      if (!resetUserSeasonalBalance(String(userId).trim())) return res.status(404).json({ success: false, error: 'no_seasonal_balance' });
      res.json({ success: true, reset: true });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });
}

module.exports = {
  init,
  start,
  stop,
  reload,
  setupWebRoutes,
  isSeasonalActive,
  isArtOfWeekActive,
  startArtOnly,
  loadConfig,
  saveConfig,
  loadData,
  saveData,
  addSeasonalBalance,
  getSeasonalBalance,
  usesSeasonalCurrency,
  currencyNameFor,
  getTopSeasonalBalances,
  getSeasonalLeaderboard,
  updateUserProfile,
  syncTopUserProfiles,
  resolveSeasonalEmoji,
  resolveSeasonalEmojiObject,
  getSimplifiedAppEmojis,
  checkEndEvent,
  finalizeAndRewardEvent,
  isUserExcluded,
  resetUserSeasonalBalance,
  excludeUser,
  unexcludeUser,
  excludeRole,
  unexcludeRole,
  getRestrictions,
  DEFAULT_CONFIG,
  DEFAULT_DATA,
};
