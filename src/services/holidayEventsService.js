/**
 * Eventos temporários de Fim de Ano da Cringelândia (Natal 2026 & Ano Novo 2027).
 * - Prêmio principal em AMBOS os eventos: 1x Gift Card de R$ 25,00 (+ cargo único exclusivo).
 * - Insígnia 🎄 Natal 2026 garantida para todos que completarem 10 cupons.
 * - Motor automático de quests diárias (+1 cupom cada, teto 3/dia, anti-spam >=15 chars e >=20s).
 * - Histograma horário real (America/Sao_Paulo) para detectar horários de movimento no chat.
 * - Aviso recorrente de quests SOMENTE na Cringelândia, disparado em horário de movimento e apagado em 5 minutos.
 * - Controle administrativo totalitário via /dashboard (adicionar/remover/definir saldo, desclassificar, sortear).
 */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');
const { readJson, writeJsonAtomic } = require('../utils/atomicJson');
const { CRINGELANDIA_GUILD_ID, OWNER_SNOWFLAKE, HOMOLOGATION_CHANNEL_ID } = require('../config/scopes');

const MAX_ADMIN_LOG = 100;
const CHAT_MIN_CHARS = 8; // reduzido de 15 -> 8 para não punir respostas curtas naturais (mantém anti-spam de 20s)
const CHAT_COOLDOWN_MS = 20 * 1000;
const CHAT_MESSAGES_PER_QUEST = 5;
const NOTICE_AUTO_DELETE_MS = 5 * 60 * 1000; // 5 minutos exatos
const DISBOARD_BOT_ID = '302050872383242240';
const PYXIE_STATUS_CHANNEL_ID = process.env.STARTUP_CHANNEL_ID || HOMOLOGATION_CHANNEL_ID || '1461937203214024891';
const CRINGELANDIA_AVISOS_CHANNEL_ID = '1472269616431628408';
const NY_VOTE_PREFIX = 'holiday_ny_vote:';
const TREE_WRITE_PREFIX = 'holiday_tree_write:';
const TREE_OPEN_PREFIX = 'holiday_tree_open:';
const TREE_PAGE_PREFIX = 'holiday_tree_page:';
const TREE_MINE_ID = 'holiday_tree_mine';
const TREE_MODAL_PREFIX = 'holiday_tree_modal:';
const MAX_LETTERS_PER_SENDER_PER_TREE = 2;
const MAX_LETTER_TEXT_LENGTH = 800;
const BADGE_GACHA_GIF_PATH = path.join(__dirname, '..', '..', 'public', 'assets', 'badges', 'natal-2026-gacha.gif');
const BADGE_PISCA_GIF_PATH = path.join(__dirname, '..', '..', 'public', 'assets', 'badges', 'natal-2026-pisca-132px.gif');

let holidaySchedulerTimer = null;

// Janela em memória de mensagens recentes (15 min) para detectar movimento real agora
const recentActivityTimestamps = new Map(); // guildId -> number[]

// Emojis animados de Natal & Ano Novo registrados no Discord Developer Portal da Pyxie
const HOLIDAY_EMOJIS = {
  pinkTree: '<a:Pink_christmas_tree:1548443758155145256>',
  tree: '<a:86035christmastree:1552115027513704549>',
  festiveSnowman: '<a:snowman:1548444246389035098>',
  sleigh: '<a:santasleigh:1548444224524124170>',
  snowglobe: '<a:snowglobe18:1548444243888963594>',
  snowman: '<a:807237snowingsnowman:1552115241440116838>',
  gingerbread: '<a:17375gingerbreadhouse:1552114838438813737>',
  gifts: '<a:qbgifts48:1548444204202459136>',
  purpleGift: '<a:625725purplepresent:1552115193012817940>',
  pinkGift: '<a:864409hotpinkpresent:1552115258368327721>',
  candyCane: '<a:6495purplecandycane:1551355896460742706>',
  pinkSparkles: '<a:3679pinksparkles:1551355526271729766>',
  purpleSparkles: '<a:purplesparkles:1548444202621214840>',
  firework: '<a:47509rainbowfirework:1551356459818684507>',
  shootingStars: '<a:8881shootingstars:1551356176346783925>',
  pinkStars: '<a:620166pinkhangingstars:1551356656057847859>',
  purpleStars: '<a:962876purplehangingstars:1551356678346375208>',
  purpleRibbon: '<a:384825purpleribbon:1552115141653561385>',
  pinkRibbon: '<a:776796hotpinkribbon:1552115229234569347>',
};

function getStateFile() {
  const dir = process.env.PYXIE_DATA_DIR || path.join(__dirname, '../../data');
  return path.join(dir, 'holidayEventsState.json');
}

function getTodayKey(date = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch (_) {
    return date.toISOString().slice(0, 10);
  }
}

function getBrtHour(date = new Date()) {
  try {
    const h = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo',
      hour: '2-digit',
      hour12: false,
    }).format(date);
    return Math.max(0, Math.min(23, parseInt(h, 10) % 24));
  } catch (_) {
    return date.getUTCHours();
  }
}

function defaultGuildState() {
  return {
    christmas: {
      enabled: false,
      title: 'Passaporte de Natal da Cringelândia',
      prizeTitle: '1x Gift Card de R$ 25,00 + Cargo Único ✦ Estrela de Natal 2026',
      uniqueRoleId: '',
      badgeLabel: '🎄 Natal 2026',
      announceChannelId: '',
      officialAnnounceChannelId: CRINGELANDIA_AVISOS_CHANNEL_ID,
      mentionEveryone: true,
      recurringNoticeEnabled: true,
      recurringIntervalMinutes: 180,
      lastRecurringNoticeAt: 0,
      minCoupons: 10,
      dailyCap: 3,
      maxTickets: 5,
      extraTicketEvery: 5,
      startDate: '2026-12-01',
      endDate: '2026-12-23',
      treesEnabled: true,
      treesUnlockDate: '2026-12-24',
      treesForceUnlocked: false,
      treesUnlockNotified2026: false,
      trees: {}, // { [ownerUserId]: [{ id, fromUserId, fromName, text, imageUrl, at }] }
      participants: {}, // { [userId]: { coupons, disqualified, badgeGranted, updatedAt, note, daily: { day, chatCount, lastChatAt, earnedToday, quests: { chat, ritual, support } } } }
      draws: [],
    },
    newYear: {
      enabled: false,
      theme: 'Como você vê a Cringelândia?',
      prizeTitle: '1x Gift Card de R$ 25,00',
      uniqueRoleId: '',
      announceChannelId: '',
      officialAnnounceChannelId: CRINGELANDIA_AVISOS_CHANNEL_ID,
      mentionEveryone: true,
      submissionChannelId: '',
      votingChannelId: '',
      votingOpen: false,
      maxVotesPerUser: 3,
      recurringNoticeEnabled: false,
      recurringIntervalMinutes: 180,
      lastRecurringNoticeAt: 0,
      reminderSent2026: false,
      startDate: '2026-12-26',
      endDate: '2027-01-10',
      submissions: [],
      votes: {}, // { [submissionId]: string[] }
      draws: [],
    },
    hourlyActivity: Array(24).fill(0), // contagem real de mensagens por hora (0..23 BRT)
    adminLog: [],
  };
}

function loadAll() {
  const raw = readJson(getStateFile(), {});
  return raw && typeof raw === 'object' ? raw : {};
}

function getGuildState(guildId) {
  const all = loadAll();
  const base = defaultGuildState();
  const saved = all[guildId];
  if (!saved || typeof saved !== 'object') return base;
  const hourly = Array.isArray(saved.hourlyActivity) && saved.hourlyActivity.length === 24
    ? saved.hourlyActivity.map((n) => Math.max(0, Number(n) || 0))
    : Array(24).fill(0);
  return {
    christmas: {
      ...base.christmas,
      ...(saved.christmas || {}),
      trees: saved.christmas?.trees && typeof saved.christmas.trees === 'object' ? { ...saved.christmas.trees } : {},
      participants: { ...(saved.christmas?.participants || {}) },
      draws: Array.isArray(saved.christmas?.draws) ? saved.christmas.draws : [],
    },
    newYear: {
      ...base.newYear,
      ...(saved.newYear || {}),
      submissions: Array.isArray(saved.newYear?.submissions) ? saved.newYear.submissions : [],
      votes: saved.newYear?.votes && typeof saved.newYear.votes === 'object' ? saved.newYear.votes : {},
      draws: Array.isArray(saved.newYear?.draws) ? saved.newYear.draws : [],
    },
    hourlyActivity: hourly,
    adminLog: Array.isArray(saved.adminLog) ? saved.adminLog : [],
  };
}

function saveGuildState(guildId, state) {
  const all = loadAll();
  all[guildId] = state;
  writeJsonAtomic(getStateFile(), all);
  return state;
}

function pushAdminLog(state, { actorId, actorName, action, targetId = '', detail = '' }) {
  state.adminLog.unshift({
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    at: new Date().toISOString(),
    actorId: String(actorId || ''),
    actorName: String(actorName || 'admin').slice(0, 64),
    action: String(action || 'update').slice(0, 48),
    targetId: String(targetId || '').slice(0, 32),
    detail: String(detail || '').slice(0, 220),
  });
  if (state.adminLog.length > MAX_ADMIN_LOG) state.adminLog.length = MAX_ADMIN_LOG;
}

function computeTickets(coupons, cfg) {
  const min = Math.max(1, Number(cfg.minCoupons) || 10);
  const step = Math.max(1, Number(cfg.extraTicketEvery) || 5);
  const max = Math.max(1, Number(cfg.maxTickets) || 5);
  const c = Math.max(0, Math.floor(Number(coupons) || 0));
  if (c < min) return 0;
  return Math.min(max, 1 + Math.floor((c - min) / step));
}

/**
 * Calcula os horários de movimento reais a partir do histograma de mensagens (0..23 BRT).
 * Enquanto houver pouca amostra (< 30 mensagens), usa fallback seguro [18, 19, 20, 21, 22, 23].
 */
function getPeakHours(hourlyActivity = []) {
  const arr = Array.isArray(hourlyActivity) && hourlyActivity.length === 24 ? hourlyActivity : Array(24).fill(0);
  const total = arr.reduce((a, b) => a + b, 0);
  if (total < 30) {
    return { hours: [18, 19, 20, 21, 22, 23], source: 'default_fallback', totalMessages: total };
  }
  const avg = total / 24;
  const ranked = arr
    .map((count, hour) => ({ hour, count }))
    .filter((item) => item.count >= avg && item.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 8)
    .map((item) => item.hour)
    .sort((a, b) => a - b);
  return {
    hours: ranked.length ? ranked : [18, 19, 20, 21, 22, 23],
    source: 'measured',
    totalMessages: total,
  };
}

function ensureDailyRecord(participant, todayKey) {
  if (!participant.daily || participant.daily.day !== todayKey) {
    participant.daily = {
      day: todayKey,
      chatCount: 0,
      lastChatAt: 0,
      earnedToday: 0,
      quests: { chat: false, ritual: false, support: false },
    };
  }
  return participant.daily;
}

function getUserProgress(guildId, userId, now = new Date()) {
  const state = getGuildState(guildId);
  const today = getTodayKey(now);
  const p = state.christmas.participants[userId] || { coupons: 0, disqualified: false, badgeGranted: false };
  const daily = p.daily && p.daily.day === today
    ? p.daily
    : { day: today, chatCount: 0, earnedToday: 0, quests: { chat: false, ritual: false, support: false } };
  const coupons = Math.max(0, Math.floor(Number(p.coupons) || 0));
  const tickets = p.disqualified ? 0 : computeTickets(coupons, state.christmas);
  return {
    coupons,
    tickets,
    disqualified: Boolean(p.disqualified),
    badgeGranted: Boolean(p.badgeGranted) || (!p.disqualified && coupons >= state.christmas.minCoupons),
    daily,
    cfg: state.christmas,
  };
}

/**
 * Credita +1 cupom por uma quest diária ('chat' | 'ritual' | 'support') respeitando:
 * - Somente Cringelândia (CRINGELANDIA_GUILD_ID)
 * - Evento ativo (christmas.enabled)
 * - Não desclassificado
 * - Máximo 1x por quest por dia e teto diário (dailyCap, padrão 3)
 */
function recordQuestAction(guildId, userId, questKey, { now = new Date(), client = null } = {}) {
  if (guildId !== CRINGELANDIA_GUILD_ID) return { credited: false, reason: 'wrong_guild' };
  if (!['chat', 'ritual', 'support'].includes(questKey)) return { credited: false, reason: 'invalid_quest' };
  const state = getGuildState(guildId);
  if (!state.christmas.enabled) return { credited: false, reason: 'disabled' };

  const cleanUser = String(userId || '').trim();
  if (!/^\d{17,20}$/.test(cleanUser)) return { credited: false, reason: 'invalid_user' };

  const p = state.christmas.participants[cleanUser] || {
    coupons: 0,
    disqualified: false,
    badgeGranted: false,
    badgeAnnounced: false,
    note: '',
    updatedAt: null,
  };
  if (p.disqualified) return { credited: false, reason: 'disqualified' };

  const today = getTodayKey(now);
  const daily = ensureDailyRecord(p, today);
  if (daily.quests[questKey]) return { credited: false, reason: 'already_done_today' };
  if (daily.earnedToday >= state.christmas.dailyCap) return { credited: false, reason: 'daily_cap' };

  const wasGranted = Boolean(p.badgeGranted);
  daily.quests[questKey] = true;
  daily.earnedToday += 1;
  p.coupons = Math.max(0, Math.floor(Number(p.coupons) || 0)) + 1;
  if (p.coupons >= state.christmas.minCoupons) p.badgeGranted = true;
  const badgeJustUnlocked = !wasGranted && Boolean(p.badgeGranted) && !p.badgeAnnounced;
  p.updatedAt = now.toISOString();

  state.christmas.participants[cleanUser] = p;
  saveGuildState(guildId, state);

  const tickets = computeTickets(p.coupons, state.christmas);
  if (badgeJustUnlocked && client) {
    announceChristmasBadgeUnlock(client, guildId, cleanUser, { coupons: p.coupons, tickets }).catch(() => null);
  }
  return {
    credited: true,
    questKey,
    coupons: p.coupons,
    earnedToday: daily.earnedToday,
    tickets,
    badgeGranted: Boolean(p.badgeGranted),
    badgeJustUnlocked,
  };
}

/**
 * Contabiliza mensagem no chat da Cringelândia para:
 * 1) Histograma real de horários de movimento (0..23 BRT)
 * 2) Quest diária de chat (5 mensagens >= 8 chars com >= 20s entre si -> +1 cupom)
 */
function recordChatMessage(guildId, userId, content, { now = new Date(), client = null } = {}) {
  if (guildId !== CRINGELANDIA_GUILD_ID) return { counted: false, reason: 'wrong_guild' };
  const state = getGuildState(guildId);
  const hour = getBrtHour(now);
  state.hourlyActivity[hour] = (state.hourlyActivity[hour] || 0) + 1;

  // Janela em memória de 15 min para detectar movimento em tempo real
  const ts = now.getTime();
  const list = (recentActivityTimestamps.get(guildId) || []).filter((t) => ts - t <= 15 * 60 * 1000);
  list.push(ts);
  recentActivityTimestamps.set(guildId, list);

  let questResult = { credited: false, reason: 'not_eligible' };

  if (state.christmas.enabled && /^\d{17,20}$/.test(String(userId || ''))) {
    const cleanText = String(content || '').trim();
    const p = state.christmas.participants[userId] || {
      coupons: 0,
      disqualified: false,
      badgeGranted: false,
      badgeAnnounced: false,
      note: '',
      updatedAt: null,
    };
    const today = getTodayKey(now);
    const daily = ensureDailyRecord(p, today);

    if (!p.disqualified && !daily.quests.chat && daily.earnedToday < state.christmas.dailyCap) {
      if (cleanText.length >= CHAT_MIN_CHARS && ts - (daily.lastChatAt || 0) >= CHAT_COOLDOWN_MS) {
        daily.chatCount = (daily.chatCount || 0) + 1;
        daily.lastChatAt = ts;
        if (daily.chatCount >= CHAT_MESSAGES_PER_QUEST) {
          const wasGranted = Boolean(p.badgeGranted);
          daily.quests.chat = true;
          daily.earnedToday += 1;
          p.coupons = Math.max(0, Math.floor(Number(p.coupons) || 0)) + 1;
          if (p.coupons >= state.christmas.minCoupons) p.badgeGranted = true;
          const badgeJustUnlocked = !wasGranted && Boolean(p.badgeGranted) && !p.badgeAnnounced;
          const tickets = computeTickets(p.coupons, state.christmas);
          questResult = {
            credited: true,
            questKey: 'chat',
            coupons: p.coupons,
            earnedToday: daily.earnedToday,
            tickets,
            badgeGranted: Boolean(p.badgeGranted),
            badgeJustUnlocked,
          };
        } else {
          questResult = { credited: false, chatCount: daily.chatCount, needed: CHAT_MESSAGES_PER_QUEST };
        }
        p.updatedAt = now.toISOString();
        state.christmas.participants[userId] = p;
      }
    }
  }

  saveGuildState(guildId, state);
  if (questResult?.badgeJustUnlocked && client) {
    announceChristmasBadgeUnlock(client, guildId, userId, {
      coupons: questResult.coupons,
      tickets: questResult.tickets,
    }).catch(() => null);
  }
  return { counted: true, hour, recentCount15m: list.length, questResult };
}

function shouldSendRecurringNotice(guildId, { now = new Date() } = {}) {
  if (guildId !== CRINGELANDIA_GUILD_ID) return { send: false, reason: 'wrong_guild' };
  const state = getGuildState(guildId);
  const c = state.christmas;
  if (!c.enabled || !c.recurringNoticeEnabled || !c.announceChannelId) {
    return { send: false, reason: 'disabled_or_no_channel' };
  }
  const intervalMs = Math.max(30, Number(c.recurringIntervalMinutes) || 180) * 60 * 1000;
  const nowMs = now.getTime();
  if (nowMs - (Number(c.lastRecurringNoticeAt) || 0) < intervalMs) {
    return { send: false, reason: 'cooldown' };
  }
  const hour = getBrtHour(now);
  const peaks = getPeakHours(state.hourlyActivity);
  const recentList = (recentActivityTimestamps.get(guildId) || []).filter((t) => nowMs - t <= 15 * 60 * 1000);
  const isPeakHour = peaks.hours.includes(hour);
  const isActiveNow = recentList.length >= 4;
  if (!isPeakHour && !isActiveNow) {
    return { send: false, reason: 'off_peak_quiet', hour, peakHours: peaks.hours };
  }
  return { send: true, channelId: c.announceChannelId, hour, isPeakHour, isActiveNow };
}

async function maybeSendRecurringQuestNotice(client, guildId, { now = new Date() } = {}) {
  const check = shouldSendRecurringNotice(guildId, { now });
  if (!check.send) return check;
  if (!client || !client.channels) return { send: false, reason: 'no_client' };

  const state = getGuildState(guildId);
  const channel = await client.channels.fetch(check.channelId).catch(() => null);
  if (!channel || typeof channel.send !== 'function') return { send: false, reason: 'channel_not_found' };

  // Marca timestamp antes de enviar para evitar disparo duplo concorrente
  state.christmas.lastRecurringNoticeAt = now.getTime();
  saveGuildState(guildId, state);

  const embed = buildDailyQuestsNoticeEmbed(state.christmas);
  const row = buildTreeDiscoveryRow('pt');
  const sent = await channel.send({ embeds: [embed], components: [row], allowedMentions: { parse: [] } }).catch(() => null);
  if (sent && typeof sent.delete === 'function') {
    setTimeout(() => {
      sent.delete().catch(() => null);
    }, NOTICE_AUTO_DELETE_MS).unref();
  }
  return { send: true, sent: Boolean(sent), messageId: sent?.id || null, autoDeleteMs: NOTICE_AUTO_DELETE_MS };
}

/**
 * Monta o payload de comemoração automática quando alguém desbloqueia a Insígnia Natal 2026:
 * menciona a pessoa no mesmo canal do aviso recorrente e anexa os GIFs de Lootbox Gacha + Pisca-Pisca.
 */
function buildChristmasBadgeUnlockPayload(userId, { coupons = 0, tickets = 1, cfg = {} } = {}) {
  const cleanUser = String(userId || '').trim();
  const safeCoupons = Math.max(0, Math.floor(Number(coupons) || 0));
  const safeTickets = Math.max(0, Math.floor(Number(tickets) || 0));
  const prizeLabel = cfg.prizeLabel || '1x Gift Card de R$ 25,00 + Cargo Único';

  const embed = new EmbedBuilder()
    .setColor(0xFF4D94)
    .setTitle('🎄 Insígnia Natal 2026 Desbloqueada!')
    .setDescription(
      `Tsc... não é como se eu estivesse contando seus cupons nem nada, <@${cleanUser}>, mas você completou os passos e abriu o presente dourado!\n\n` +
      `### ${HOLIDAY_EMOJIS.purpleGift} Recompensa Garantida\n` +
      `• **Insígnia Exclusiva:** \`🎄 Natal 2026\` *(equipe e ostente no seu perfil!)*\n` +
      `• **Progresso no Sorteio:** \`${safeCoupons}\` cupons • \`${safeTickets}\` ${safeTickets === 1 ? 'bilhete' : 'bilhetes'} para **${prizeLabel}**\n\n` +
      `-# Continue fazendo as missões diárias até \`25/12\` para somar mais bilhetes — e não deixa isso subir à cabeça, tá?!`
    )
    .setFooter({ text: 'Evento Natal Cringelândia 2026 • Insígnia Exclusiva' })
    .setTimestamp();

  const files = [];
  if (fs.existsSync(BADGE_GACHA_GIF_PATH)) {
    files.push(new AttachmentBuilder(BADGE_GACHA_GIF_PATH, { name: 'natal-2026-gacha.gif' }));
    embed.setImage('attachment://natal-2026-gacha.gif');
  }
  if (fs.existsSync(BADGE_PISCA_GIF_PATH)) {
    files.push(new AttachmentBuilder(BADGE_PISCA_GIF_PATH, { name: 'natal-2026-pisca.gif' }));
    embed.setThumbnail('attachment://natal-2026-pisca.gif');
  }

  return {
    content: `<@${cleanUser}>`,
    embeds: [embed],
    files,
    allowedMentions: { users: [cleanUser] },
  };
}

/**
 * Envia menção automática no canal configurado do aviso recorrente (`state.christmas.announceChannelId`)
 * quando o participante atinge `minCoupons` pela primeira vez (idempotente por `badgeAnnounced`).
 */
async function announceChristmasBadgeUnlock(client, guildId, userId, { coupons, tickets } = {}) {
  if (guildId !== CRINGELANDIA_GUILD_ID) return { announced: false, reason: 'wrong_guild' };
  if (!client || !client.channels) return { announced: false, reason: 'no_client' };

  const cleanUser = String(userId || '').trim();
  if (!/^\d{17,20}$/.test(cleanUser)) return { announced: false, reason: 'invalid_user' };

  const state = getGuildState(guildId);
  const c = state.christmas;
  if (!c.enabled) return { announced: false, reason: 'disabled' };
  if (!c.announceChannelId) return { announced: false, reason: 'no_announce_channel' };

  const p = c.participants?.[cleanUser];
  if (!p || p.disqualified || !p.badgeGranted) return { announced: false, reason: 'not_eligible' };
  if (p.badgeAnnounced) return { announced: false, reason: 'already_announced' };

  const channel = await client.channels.fetch(c.announceChannelId).catch(() => null);
  if (!channel || typeof channel.send !== 'function') return { announced: false, reason: 'channel_not_found' };

  // Marca antes do envio para evitar duplicidade concorrente; desfaz se o envio falhar
  p.badgeAnnounced = true;
  p.badgeAnnouncedAt = new Date().toISOString();
  saveGuildState(guildId, state);

  const finalCoupons = Number.isFinite(Number(coupons)) ? Number(coupons) : Math.max(0, Math.floor(Number(p.coupons) || 0));
  const finalTickets = Number.isFinite(Number(tickets)) ? Number(tickets) : computeTickets(finalCoupons, c);
  const payload = buildChristmasBadgeUnlockPayload(cleanUser, {
    coupons: finalCoupons,
    tickets: finalTickets,
    cfg: c,
  });

  try {
    const sent = await channel.send(payload);
    return { announced: true, channelId: c.announceChannelId, messageId: sent?.id || null };
  } catch (err) {
    p.badgeAnnounced = false;
    delete p.badgeAnnouncedAt;
    saveGuildState(guildId, state);
    return { announced: false, reason: 'send_failed', error: err?.message || 'unknown_error' };
  }
}

/**
 * Handler unificado de `messageCreate` para a Cringelândia:
 * - Contabiliza bumps do DISBOARD para a quest `support`
 * - Registra histograma horário + quest de chat
 * - Captura automaticamente desenhos postados no canal do Concurso de Ano Novo
 * - Dispara aviso recorrente em horários de movimento (some em 5 minutos)
 */
async function onMessageCreate(message) {
  if (!message || message.guildId !== CRINGELANDIA_GUILD_ID) return;

  // Detecta /bump do DISBOARD (bot oficial) confirmando sucesso para creditar quest de apoio
  if (message.author?.id === DISBOARD_BOT_ID) {
    const bumperId = message.interaction?.user?.id || message.interactionMetadata?.user?.id;
    const embedText = (message.embeds || []).map((e) => `${e.title || ''} ${e.description || ''}`).join(' ');
    const isSuccess = /bump done|bump feito|thumbsup|bem-sucedido|sucesso|check it out/i.test(embedText);
    if (bumperId && isSuccess) {
      recordQuestAction(message.guildId, bumperId, 'support', { client: message.client });
    }
    return;
  }

  if (message.author?.bot) return;

  // 1) Histograma real + quest de chat (reage com 🎟️ ao completar a quest de 5 msgs)
  const chatRes = recordChatMessage(message.guildId, message.author.id, message.content, { client: message.client });
  if (chatRes?.questResult?.credited) {
    await message.react('🎟️').catch(() => null);
  }

  // 2) Captura automática de artes no canal do Concurso de Ano Novo
  const state = getGuildState(message.guildId);
  if (state.newYear.enabled && state.newYear.submissionChannelId && message.channelId === state.newYear.submissionChannelId) {
    const imgAttachment = message.attachments?.find((a) =>
      String(a.contentType || '').startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(a.name || '')
    );
    if (imgAttachment) {
      const already = state.newYear.submissions.some((s) => s.userId === message.author.id && s.imageUrl === imgAttachment.url);
      if (!already) {
        addNewYearSubmission(
          message.guildId,
          {
            userId: message.author.id,
            username: message.author.username,
            title: (message.content || '').trim().slice(0, 120) || `Arte de ${message.author.username}`,
            imageUrl: imgAttachment.url,
          },
          { actorId: 'system', actorName: 'auto-capture' }
        );
        await message.react('🎨').catch(() => null);
      }
    }
  }

  // 3) Aviso recorrente de quests/concurso em horário de movimento (apaga em 5 min)
  await maybeSendRecurringQuestNotice(message.client, message.guildId).catch(() => null);
  await maybeSendNewYearRecurringNotice(message.client, message.guildId).catch(() => null);
}

function serializeGuildState(guildId) {
  const state = getGuildState(guildId);
  const participants = Object.entries(state.christmas.participants)
    .map(([userId, p]) => {
      const coupons = Math.max(0, Math.floor(Number(p.coupons) || 0));
      const disqualified = Boolean(p.disqualified);
      const tickets = disqualified ? 0 : computeTickets(coupons, state.christmas);
      return {
        userId,
        coupons,
        tickets,
        disqualified,
        badgeGranted: Boolean(p.badgeGranted) || (!disqualified && coupons >= state.christmas.minCoupons),
        note: p.note || '',
        updatedAt: p.updatedAt || null,
      };
    })
    .sort((a, b) => b.coupons - a.coupons);

  const votesMap = state.newYear.votes || {};
  const submissionsWithVotes = (state.newYear.submissions || []).map((s) => ({
    ...s,
    voteCount: Array.isArray(votesMap[s.id]) ? votesMap[s.id].length : 0,
  }));

  const treesObj = state.christmas.trees && typeof state.christmas.trees === 'object' ? state.christmas.trees : {};
  const treesList = Object.entries(treesObj)
    .map(([ownerUserId, arr]) => {
      const letters = Array.isArray(arr) ? arr : [];
      return { ownerUserId, count: letters.length, letters };
    })
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count);
  const totalTreeLetters = treesList.reduce((acc, entry) => acc + entry.count, 0);

  return {
    christmas: {
      ...state.christmas,
      participantsList: participants,
      treesList,
      totalTreeLetters,
      treesUnlockedNow: isTreeUnlocked(guildId),
    },
    newYear: { ...state.newYear, submissions: submissionsWithVotes },
    hourlyActivity: state.hourlyActivity,
    peakHours: getPeakHours(state.hourlyActivity),
    adminLog: state.adminLog,
    emojis: HOLIDAY_EMOJIS,
  };
}

function updateConfig(guildId, patch = {}, actor = {}) {
  const state = getGuildState(guildId);
  if (patch.christmas && typeof patch.christmas === 'object') {
    const c = patch.christmas;
    const dst = state.christmas;
    if (typeof c.enabled === 'boolean') dst.enabled = c.enabled;
    if (typeof c.title === 'string') dst.title = c.title.trim().slice(0, 120) || dst.title;
    if (typeof c.prizeTitle === 'string') dst.prizeTitle = c.prizeTitle.trim().slice(0, 160);
    if (typeof c.uniqueRoleId === 'string') dst.uniqueRoleId = c.uniqueRoleId.trim().replace(/[^\d]/g, '').slice(0, 20);
    if (typeof c.badgeLabel === 'string') dst.badgeLabel = c.badgeLabel.trim().slice(0, 64);
    if (typeof c.announceChannelId === 'string') dst.announceChannelId = c.announceChannelId.trim().replace(/[^\d]/g, '').slice(0, 20);
    if (typeof c.officialAnnounceChannelId === 'string') dst.officialAnnounceChannelId = c.officialAnnounceChannelId.trim().replace(/[^\d]/g, '').slice(0, 20);
    if (typeof c.mentionEveryone === 'boolean') dst.mentionEveryone = c.mentionEveryone;
    if (typeof c.recurringNoticeEnabled === 'boolean') dst.recurringNoticeEnabled = c.recurringNoticeEnabled;
    if (Number.isFinite(Number(c.recurringIntervalMinutes))) dst.recurringIntervalMinutes = Math.max(30, Math.min(720, Math.floor(Number(c.recurringIntervalMinutes))));
    if (Number.isFinite(Number(c.minCoupons))) dst.minCoupons = Math.max(1, Math.min(100, Math.floor(Number(c.minCoupons))));
    if (Number.isFinite(Number(c.dailyCap))) dst.dailyCap = Math.max(1, Math.min(20, Math.floor(Number(c.dailyCap))));
    if (Number.isFinite(Number(c.maxTickets))) dst.maxTickets = Math.max(1, Math.min(25, Math.floor(Number(c.maxTickets))));
    if (Number.isFinite(Number(c.extraTicketEvery))) dst.extraTicketEvery = Math.max(1, Math.min(50, Math.floor(Number(c.extraTicketEvery))));
    if (typeof c.startDate === 'string') dst.startDate = c.startDate.trim().slice(0, 20);
    if (typeof c.endDate === 'string') dst.endDate = c.endDate.trim().slice(0, 20);
    if (typeof c.treesEnabled === 'boolean') dst.treesEnabled = c.treesEnabled;
    if (typeof c.treesUnlockDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.treesUnlockDate.trim())) {
      dst.treesUnlockDate = c.treesUnlockDate.trim().slice(0, 20);
    }
    if (typeof c.treesForceUnlocked === 'boolean') dst.treesForceUnlocked = c.treesForceUnlocked;
  }
  if (patch.newYear && typeof patch.newYear === 'object') {
    const n = patch.newYear;
    const dst = state.newYear;
    if (typeof n.enabled === 'boolean') dst.enabled = n.enabled;
    if (typeof n.theme === 'string') dst.theme = n.theme.trim().slice(0, 140) || dst.theme;
    if (typeof n.prizeTitle === 'string') dst.prizeTitle = n.prizeTitle.trim().slice(0, 160);
    if (typeof n.uniqueRoleId === 'string') dst.uniqueRoleId = n.uniqueRoleId.trim().replace(/[^\d]/g, '').slice(0, 20);
    if (typeof n.announceChannelId === 'string') dst.announceChannelId = n.announceChannelId.trim().replace(/[^\d]/g, '').slice(0, 20);
    if (typeof n.officialAnnounceChannelId === 'string') dst.officialAnnounceChannelId = n.officialAnnounceChannelId.trim().replace(/[^\d]/g, '').slice(0, 20);
    if (typeof n.mentionEveryone === 'boolean') dst.mentionEveryone = n.mentionEveryone;
    if (typeof n.submissionChannelId === 'string') dst.submissionChannelId = n.submissionChannelId.trim().replace(/[^\d]/g, '').slice(0, 20);
    if (typeof n.votingChannelId === 'string') dst.votingChannelId = n.votingChannelId.trim().replace(/[^\d]/g, '').slice(0, 20);
    if (typeof n.votingOpen === 'boolean') dst.votingOpen = n.votingOpen;
    if (Number.isFinite(Number(n.maxVotesPerUser))) dst.maxVotesPerUser = Math.max(1, Math.min(10, Math.floor(Number(n.maxVotesPerUser))));
    if (typeof n.recurringNoticeEnabled === 'boolean') dst.recurringNoticeEnabled = n.recurringNoticeEnabled;
    if (Number.isFinite(Number(n.recurringIntervalMinutes))) dst.recurringIntervalMinutes = Math.max(30, Math.min(720, Math.floor(Number(n.recurringIntervalMinutes))));
    if (typeof n.startDate === 'string') dst.startDate = n.startDate.trim().slice(0, 20);
    if (typeof n.endDate === 'string') dst.endDate = n.endDate.trim().slice(0, 20);
  }
  pushAdminLog(state, { ...actor, action: 'config_update', detail: 'Configuração de Natal/Ano Novo atualizada' });
  saveGuildState(guildId, state);
  return serializeGuildState(guildId);
}

function adjustChristmasParticipant(guildId, userId, { mode = 'add', amount = 0, reason = '' } = {}, actor = {}) {
  const cleanUser = String(userId || '').trim();
  if (!/^\d{17,20}$/.test(cleanUser)) {
    throw Object.assign(new Error('invalid_user'), { code: 'invalid_user' });
  }
  const state = getGuildState(guildId);
  const existing = state.christmas.participants[cleanUser] || {
    coupons: 0,
    disqualified: false,
    badgeGranted: false,
    note: '',
    updatedAt: null,
  };
  const prev = Math.max(0, Math.floor(Number(existing.coupons) || 0));
  const qty = Math.max(0, Math.min(10000, Math.floor(Math.abs(Number(amount) || 0))));

  if (mode === 'delete') {
    delete state.christmas.participants[cleanUser];
    pushAdminLog(state, { ...actor, action: 'participant_removed', targetId: cleanUser, detail: `Removido (tinha ${prev} cupons) ${reason}`.trim() });
  } else {
    if (mode === 'add') existing.coupons = prev + qty;
    else if (mode === 'remove') existing.coupons = Math.max(0, prev - qty);
    else if (mode === 'set') existing.coupons = qty;
    else if (mode === 'disqualify') existing.disqualified = true;
    else if (mode === 'reinstate') existing.disqualified = false;
    else throw Object.assign(new Error('invalid_mode'), { code: 'invalid_mode' });

    if (existing.coupons >= state.christmas.minCoupons && !existing.disqualified) {
      existing.badgeGranted = true;
    }
    if (reason) existing.note = String(reason).trim().slice(0, 140);
    existing.updatedAt = new Date().toISOString();
    state.christmas.participants[cleanUser] = existing;
    pushAdminLog(state, {
      ...actor,
      action: `balance_${mode}`,
      targetId: cleanUser,
      detail: `${prev} -> ${existing.coupons} cupons${existing.disqualified ? ' [desclassificado]' : ''}${reason ? ` · ${reason}` : ''}`,
    });
  }

  saveGuildState(guildId, state);
  return serializeGuildState(guildId);
}

function drawChristmasWinner(guildId, actor = {}) {
  const state = getGuildState(guildId);
  const pool = [];
  let eligibleCount = 0;
  for (const [userId, p] of Object.entries(state.christmas.participants)) {
    if (p.disqualified) continue;
    const tickets = computeTickets(p.coupons, state.christmas);
    if (tickets > 0) {
      eligibleCount++;
      for (let i = 0; i < tickets; i++) pool.push({ userId, tickets, coupons: p.coupons });
    }
  }
  if (!pool.length) {
    throw Object.assign(new Error('no_eligible_participants'), { code: 'no_eligible_participants' });
  }
  const picked = pool[crypto.randomInt(0, pool.length)];
  const record = {
    id: `xmas-${Date.now().toString(36)}`,
    at: new Date().toISOString(),
    winnerId: picked.userId,
    coupons: picked.coupons,
    tickets: picked.tickets,
    totalTickets: pool.length,
    eligibleCount,
    by: actor.actorName || actor.actorId || 'admin',
  };
  state.christmas.draws.unshift(record);
  state.christmas.draws = state.christmas.draws.slice(0, 20);
  pushAdminLog(state, {
    ...actor,
    action: 'christmas_draw',
    targetId: picked.userId,
    detail: `Sorteado com ${picked.tickets} bilhete(s) num pool de ${pool.length} (${eligibleCount} participantes)`,
  });
  saveGuildState(guildId, state);
  return { draw: record, state: serializeGuildState(guildId) };
}

function addNewYearSubmission(guildId, { userId, username = '', title = '', imageUrl = '', category = 'livre' } = {}, actor = {}) {
  const cleanUser = String(userId || '').trim();
  if (!/^\d{17,20}$/.test(cleanUser)) {
    throw Object.assign(new Error('invalid_user'), { code: 'invalid_user' });
  }
  const state = getGuildState(guildId);
  const sub = {
    id: `ny-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    userId: cleanUser,
    username: String(username || '').trim().slice(0, 64),
    title: String(title || 'Sem título').trim().slice(0, 120),
    imageUrl: /^https:\/\//i.test(String(imageUrl || '').trim()) ? String(imageUrl).trim().slice(0, 400) : '',
    category: String(category || 'livre').trim().slice(0, 32),
    status: 'approved',
    staffPick: false,
    at: new Date().toISOString(),
  };
  state.newYear.submissions.unshift(sub);
  pushAdminLog(state, { ...actor, action: 'ny_add_submission', targetId: cleanUser, detail: `Arte "${sub.title}" adicionada` });
  saveGuildState(guildId, state);
  return serializeGuildState(guildId);
}

function updateNewYearSubmission(guildId, subId, patch = {}, actor = {}) {
  const state = getGuildState(guildId);
  const sub = state.newYear.submissions.find((s) => s.id === subId);
  if (!sub) throw Object.assign(new Error('submission_not_found'), { code: 'submission_not_found' });
  if (['approved', 'pending', 'rejected', 'disqualified'].includes(patch.status)) {
    sub.status = patch.status;
  }
  if (typeof patch.staffPick === 'boolean') {
    if (patch.staffPick) state.newYear.submissions.forEach((s) => { s.staffPick = false; });
    sub.staffPick = patch.staffPick;
  }
  if (patch.remove === true) {
    state.newYear.submissions = state.newYear.submissions.filter((s) => s.id !== subId);
    pushAdminLog(state, { ...actor, action: 'ny_remove_submission', targetId: sub.userId, detail: `Arte "${sub.title}" removida` });
  } else {
    pushAdminLog(state, { ...actor, action: 'ny_update_submission', targetId: sub.userId, detail: `Status=${sub.status}${sub.staffPick ? ' ★ Staff Pick' : ''}` });
  }
  saveGuildState(guildId, state);
  return serializeGuildState(guildId);
}

function drawNewYearParticipant(guildId, actor = {}) {
  const state = getGuildState(guildId);
  const eligible = state.newYear.submissions.filter((s) => s.status === 'approved');
  if (!eligible.length) {
    throw Object.assign(new Error('no_eligible_submissions'), { code: 'no_eligible_submissions' });
  }
  const picked = eligible[crypto.randomInt(0, eligible.length)];
  const record = {
    id: `nydraw-${Date.now().toString(36)}`,
    at: new Date().toISOString(),
    winnerId: picked.userId,
    submissionId: picked.id,
    title: picked.title,
    eligibleCount: eligible.length,
    by: actor.actorName || actor.actorId || 'admin',
  };
  state.newYear.draws.unshift(record);
  state.newYear.draws = state.newYear.draws.slice(0, 20);
  pushAdminLog(state, { ...actor, action: 'ny_draw', targetId: picked.userId, detail: `Sorteio entre ${eligible.length} artes aprovadas: "${picked.title}"` });
  saveGuildState(guildId, state);
  return { draw: record, state: serializeGuildState(guildId) };
}

/**
 * Embeds decorados com os emojis animados de Natal & Ano Novo aprovados pelo dono.
 * Emojis espaçados entre blocos (nunca empilhados linha a linha colados verticalmente).
 */
function buildChristmasAnnouncementEmbed(cfg = defaultGuildState().christmas) {
  const E = HOLIDAY_EMOJIS;
  const roleText = cfg.uniqueRoleId ? `<@&${cfg.uniqueRoleId}>` : '**✦ Estrela de Natal 2026** *(cargo único exclusivo)*';
  return new EmbedBuilder()
    .setColor(0xe60067)
    .setTitle(`${E.pinkTree}  ${cfg.title || 'Passaporte de Natal da Cringelândia'}`)
    .setDescription(
      [
        `Tsc... achou mesmo que eu ia deixar dezembro passar em branco? Até parece. ${E.sleigh}`,
        `Preparei o **Passaporte de Natal** pra quem realmente vive a Cringelândia — sem spam chato e no seu ritmo!`,
        '',
        `### ${E.gifts}  Quests Diárias (+1 Cupom cada · teto \`${cfg.dailyCap}/dia\`)`,
        `- **Conversar no chat** — \`5\` mensagens reais no dia (\`+1\` cupom)`,
        `- **Ritual diário** — usar \`/py-daily\` ou \`/py-tarot\` (\`+1\` cupom)`,
        `- **Apoiar a Cringelândia** — usar \`/bump\` ou \`/py-votar\` (\`+1\` cupom)  ${E.candyCane}`,
        '',
        `### ${E.purpleGift}  Premiação Exclusiva`,
        `- **1º Lugar (Sorteio Principal):** **1x Gift Card de R$ 25,00** + ${roleText}`,
        `- **Meta de \`${cfg.minCoupons}\` cupons:** Insígnia **${cfg.badgeLabel || '🎄 Natal 2026'}** garantida para todos que completarem  ${E.pinkRibbon}`,
        '',
        `### ${E.tree}  Árvore de Natal & Cartinhas Secretas`,
        `- Todo membro tem sua própria árvore! Use \`/py-arvore\` (ou o botão abaixo) para **deixar cartinhas e imagens** na árvore de alguém.`,
        `- As cartinhas ficam **lacradas até 24/12 (Véspera de Natal)** — quem receber será avisado quando puder abrir!  ${E.candyCane}`,
        '',
        `> Completou \`${cfg.minCoupons}\` cupons? Já está dentro! A cada \`${cfg.extraTicketEvery}\` cupons extras você ganha \`+1\` bilhete (máx. \`${cfg.maxTickets}\`).  ${E.snowman}`,
        '',
        `-# ${E.gingerbread}  Período: \`${cfg.startDate}\` até \`${cfg.endDate}\` · Passaporte: \`/py-natal\` · Árvore: \`/py-arvore\``,
      ].join('\n')
    )
    .setFooter({ text: 'Pyxie • Especial de Natal da Cringelândia 2026' });
}

function buildDailyQuestsNoticeEmbed(cfg = defaultGuildState().christmas) {
  const E = HOLIDAY_EMOJIS;
  return new EmbedBuilder()
    .setColor(0xe60067)
    .setTitle(`${E.pinkTree}  Natal da Cringelândia · Quests & Árvores!`)
    .setDescription(
      [
        `Ei, aproveita que o chat tá animado e garante seus cupons de hoje pro sorteio de **1x Gift Card de R$ 25,00** + cargo único!  ${E.sleigh}`,
        '',
        `- \`5\` mensagens reais no chat → \`+1 cupom\``,
        `- \`/py-daily\` ou \`/py-tarot\` → \`+1 cupom\``,
        `- \`/bump\` ou \`/py-votar\` → \`+1 cupom\`  ${E.gifts}`,
        `- ${E.tree} **Cartinhas de Natal:** deixe mensagens lacradas (até com imagem!) na árvore dos amigos com \`/py-arvore\` ou pelo botão abaixo — só abrem em **24/12**!`,
        '',
        `> Completou \`${cfg.minCoupons}\` cupons? Ganha a insígnia **${cfg.badgeLabel || '🎄 Natal 2026'}** e entra no sorteio! Use \`/py-natal\`.  ${E.pinkRibbon}`,
        '',
        `-# ${E.snowman}  Este aviso some sozinho em 5 minutos para manter o chat limpo.`,
      ].join('\n')
    )
    .setFooter({ text: 'Pyxie • Quests & Árvores de Natal • Cringelândia' });
}

function buildChristmasPassportPreviewEmbed({ coupons = 15, daily = null, cfg = defaultGuildState().christmas, lang = 'pt' } = {}) {
  const E = HOLIDAY_EMOJIS;
  const tickets = computeTickets(coupons, cfg);
  const progress = Math.min(coupons, cfg.minCoupons);
  const filled = Math.round((progress / cfg.minCoupons) * 10);
  const bar = '█'.repeat(filled) + '░'.repeat(10 - filled);
  const q = daily?.quests || { chat: false, ritual: false, support: false };
  const chatDone = q.chat ? '✅' : `\`${daily?.chatCount || 0}/${CHAT_MESSAGES_PER_QUEST}\``;
  const activeTagPt = cfg.enabled ? '🟢 Evento ativo' : '⏸️ Evento pausado (aguardando início)';
  const activeTagEn = cfg.enabled ? '🟢 Event active' : '⏸️ Event paused (not started yet)';

  if (lang === 'en') {
    return new EmbedBuilder()
      .setColor(0xa855f7)
      .setTitle(`${E.snowglobe}  Your Christmas Passport`)
      .setDescription(
        [
          `Look who actually showed up! Here's your progress — don't let it go to your head!  ${E.purpleSparkles}`,
          '',
          `### ${E.pinkGift}  Current Progress`,
          `- **Coupons:** \`${coupons}\` · **Giveaway tickets:** \`${tickets}/${cfg.maxTickets}\``,
          `- **Badge Goal (\`${cfg.minCoupons}\`):** \`[${bar}]\` \`${progress}/${cfg.minCoupons}\``,
          `- **Badge:** ${coupons >= cfg.minCoupons ? `Unlocked (**${cfg.badgeLabel || '🎄 Natal 2026'}**)` : `\`${cfg.minCoupons - coupons}\` coupons left`}  ${E.purpleRibbon}`,
          '',
          `### ${E.gifts}  Today's Quests (\`${daily?.earnedToday || 0}/${cfg.dailyCap}\`)`,
          `- Chat (\`5\` messages): ${chatDone}`,
          `- Daily ritual (\`/py-daily\` or \`/py-tarot\`): ${q.ritual ? '✅' : '⬜'}`,
          `- Support server (\`/bump\` or \`/py-votar\`): ${q.support ? '✅' : '⬜'}  ${E.candyCane}`,
          '',
          `-# ${E.festiveSnowman}  ${activeTagEn} · Prize: R$ 25 Gift Card + exclusive unique role`,
        ].join('\n')
      )
      .setFooter({ text: 'Pyxie • Christmas Passport • Cringelândia' });
  }

  return new EmbedBuilder()
    .setColor(0xa855f7)
    .setTitle(`${E.snowglobe}  Seu Passaporte de Natal`)
    .setDescription(
      [
        `Olha só, não é que você apareceu mesmo? Toma aí o seu progresso — e não vai se achando!  ${E.purpleSparkles}`,
        '',
        `### ${E.pinkGift}  Progresso Atual`,
        `- **Cupons acumulados:** \`${coupons}\` · **Bilhetes no sorteio:** \`${tickets}/${cfg.maxTickets}\``,
        `- **Meta da Insígnia (\`${cfg.minCoupons}\`):** \`[${bar}]\` \`${progress}/${cfg.minCoupons}\``,
        `- **Insígnia:** ${coupons >= cfg.minCoupons ? `Desbloqueada (**${cfg.badgeLabel || '🎄 Natal 2026'}**)` : `Faltam \`${cfg.minCoupons - coupons}\` cupons`}  ${E.purpleRibbon}`,
        '',
        `### ${E.gifts}  Quests de Hoje (\`${daily?.earnedToday || 0}/${cfg.dailyCap}\`)`,
        `- Conversar no chat (\`5\` msgs): ${chatDone}`,
        `- Ritual diário (\`/py-daily\` ou \`/py-tarot\`): ${q.ritual ? '✅' : '⬜'}`,
        `- Apoiar o servidor (\`/bump\` ou \`/py-votar\`): ${q.support ? '✅' : '⬜'}  ${E.candyCane}`,
        '',
        `-# ${E.festiveSnowman}  ${activeTagPt} · 1º lugar: 1x Gift Card de R$ 25,00 + cargo único`,
      ].join('\n')
    )
    .setFooter({ text: 'Pyxie • Passaporte Natalino • Cringelândia' });
}

function buildNewYearContestEmbed(cfg = defaultGuildState().newYear) {
  const E = HOLIDAY_EMOJIS;
  return new EmbedBuilder()
    .setColor(0xec4899)
    .setTitle(`${E.firework}  Concurso de Desenho de Ano Novo`)
    .setDescription(
      [
        `Virada de ano chegando e eu quero ver a Cringelândia pelos olhos de vocês! Digital, papel/caderno, pixel art, colagem ou tirinha — **todo traço é bem-vindo**.  ${E.shootingStars}`,
        '',
        `### ${E.pinkSparkles}  Tema Oficial`,
        `> **"${cfg.theme || 'Como você vê a Cringelândia?'}"**`,
        '',
        `### ${E.gifts}  Prêmio Principal & Categorias`,
        `- **Prêmio Principal:** **1x Gift Card de R$ 25,00**`,
        `- **Escolha da Comunidade** — arte mais votada na galeria`,
        `- **Destaque Criatividade (Staff)** — valoriza ideia, carinho e história`,
        `- **Sorteio entre Participantes** — toda arte humana válida concorre automaticamente  ${E.purpleRibbon}`,
        '',
        `-# ${E.snowman}  Apenas arte autoral humana (sem IA) · \`${cfg.startDate}\` até \`${cfg.endDate}\` · Exposição no Museu da Pyxie`,
      ].join('\n')
    )
    .setFooter({ text: 'Pyxie • Festival de Arte de Ano Novo • Cringelândia' });
}

function buildNewYearNoticeEmbed(cfg = defaultGuildState().newYear) {
  const E = HOLIDAY_EMOJIS;
  return new EmbedBuilder()
    .setColor(0xec4899)
    .setTitle(`${E.firework}  Concurso de Desenho de Ano Novo!`)
    .setDescription(
      [
        `Ainda dá tempo de mandar sua arte com o tema **"${cfg.theme || 'Como você vê a Cringelândia?'}"** concorrendo a **1x Gift Card de R$ 25,00**!  ${E.shootingStars}`,
        '',
        `- Vale digital, caderno/papel, pixel art, colagem ou tirinha (apenas arte humana, sem IA)`,
        `- Toda arte aprovada concorre também no sorteio entre participantes  ${E.purpleRibbon}`,
        '',
        `-# ${E.snowman}  Envios até \`${cfg.endDate}\` · Este aviso some sozinho em 5 minutos.`,
      ].join('\n')
    )
    .setFooter({ text: 'Pyxie • Concurso de Ano Novo • Cringelândia' });
}

function toggleNewYearVote(guildId, submissionId, voterId) {
  const state = getGuildState(guildId);
  const ny = state.newYear;
  if (!ny.votingOpen) return { ok: false, reason: 'voting_closed' };
  const sub = (ny.submissions || []).find((s) => s.id === submissionId && s.status === 'approved');
  if (!sub) return { ok: false, reason: 'submission_not_found' };
  if (String(sub.userId) === String(voterId)) return { ok: false, reason: 'self_vote_forbidden' };

  const votesMap = ny.votes || {};
  const list = Array.isArray(votesMap[submissionId]) ? [...votesMap[submissionId]] : [];
  const maxVotes = Math.max(1, Number(ny.maxVotesPerUser) || 3);

  let action = 'added';
  if (list.includes(voterId)) {
    votesMap[submissionId] = list.filter((id) => id !== voterId);
    action = 'removed';
  } else {
    const usedByVoter = Object.values(votesMap).reduce((acc, arr) => acc + (Array.isArray(arr) && arr.includes(voterId) ? 1 : 0), 0);
    if (usedByVoter >= maxVotes) {
      return { ok: false, reason: 'max_votes_reached', maxVotes, userVotesUsed: usedByVoter };
    }
    list.push(voterId);
    votesMap[submissionId] = list;
  }

  ny.votes = votesMap;
  saveGuildState(guildId, state);

  const userVotesUsed = Object.values(votesMap).reduce((acc, arr) => acc + (Array.isArray(arr) && arr.includes(voterId) ? 1 : 0), 0);
  return {
    ok: true,
    action,
    submissionId,
    title: sub.title,
    voteCount: votesMap[submissionId].length,
    userVotesUsed,
    maxVotes,
  };
}

function clearSubmissionVotes(guildId, submissionId, actor = {}) {
  const state = getGuildState(guildId);
  if (!state.newYear.votes) state.newYear.votes = {};
  const prev = Array.isArray(state.newYear.votes[submissionId]) ? state.newYear.votes[submissionId].length : 0;
  state.newYear.votes[submissionId] = [];
  pushAdminLog(state, { ...actor, action: 'ny_clear_votes', targetId: submissionId, detail: `Anulados ${prev} voto(s)` });
  saveGuildState(guildId, state);
  return serializeGuildState(guildId);
}

function buildVotingCardPayload(sub, voteCount = 0, votingOpen = true) {
  const E = HOLIDAY_EMOJIS;
  const embed = new EmbedBuilder()
    .setColor(0xec4899)
    .setTitle(`${E.firework}  ${sub.title || 'Arte Participante'}`)
    .setDescription(`Artista: **${sub.username || `<@${sub.userId}>`}**\n-# Vote nas suas artes favoritas (até 3 votos por pessoa; não vale votar na própria arte).`)
    .setFooter({ text: `Pyxie • Votação de Ano Novo • ID ${sub.id}` });
  if (sub.imageUrl && /^https:\/\//i.test(sub.imageUrl)) embed.setImage(sub.imageUrl);

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`${NY_VOTE_PREFIX}${sub.id}`)
      .setLabel(`❤️ Votar (${voteCount})`)
      .setStyle(ButtonStyle.Primary)
      .setDisabled(!votingOpen)
  );
  return { embeds: [embed], components: [row], allowedMentions: { parse: [] } };
}

async function openNewYearVoting(client, guildId, actor = {}) {
  const state = getGuildState(guildId);
  const ny = state.newYear;
  if (!ny.votingChannelId) throw Object.assign(new Error('voting_channel_missing'), { code: 'voting_channel_missing' });
  const approved = (ny.submissions || []).filter((s) => s.status === 'approved');
  if (!approved.length) throw Object.assign(new Error('no_eligible_submissions'), { code: 'no_eligible_submissions' });
  if (!client || !client.channels) throw Object.assign(new Error('bot_unavailable'), { code: 'bot_unavailable' });

  const channel = await client.channels.fetch(ny.votingChannelId).catch(() => null);
  if (!channel || typeof channel.send !== 'function') throw Object.assign(new Error('channel_not_found'), { code: 'channel_not_found' });

  ny.votingOpen = true;
  let posted = 0;
  for (const sub of approved) {
    const count = Array.isArray(ny.votes?.[sub.id]) ? ny.votes[sub.id].length : 0;
    const sent = await channel.send(buildVotingCardPayload(sub, count, true)).catch(() => null);
    if (sent) {
      sub.voteMessageId = sent.id;
      posted++;
    }
  }
  pushAdminLog(state, { ...actor, action: 'ny_open_voting', detail: `Votação aberta no canal ${ny.votingChannelId} (${posted} artes postadas)` });
  saveGuildState(guildId, state);
  return { ok: true, posted, state: serializeGuildState(guildId) };
}

function closeNewYearVoting(guildId, actor = {}) {
  const state = getGuildState(guildId);
  state.newYear.votingOpen = false;
  pushAdminLog(state, { ...actor, action: 'ny_close_voting', detail: 'Votação de Ano Novo encerrada' });
  saveGuildState(guildId, state);
  return serializeGuildState(guildId);
}

async function publishAnnouncement(client, guildId, kind = 'christmas', actor = {}) {
  const state = getGuildState(guildId);
  const cfg = kind === 'newYear' ? state.newYear : state.christmas;
  const channelId = cfg.officialAnnounceChannelId || cfg.announceChannelId;
  if (!channelId) throw Object.assign(new Error('announce_channel_missing'), { code: 'announce_channel_missing' });
  if (!client || !client.channels) throw Object.assign(new Error('bot_unavailable'), { code: 'bot_unavailable' });

  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel || typeof channel.send !== 'function') throw Object.assign(new Error('channel_not_found'), { code: 'channel_not_found' });

  const embed = kind === 'newYear' ? buildNewYearContestEmbed(cfg) : buildChristmasAnnouncementEmbed(cfg);
  const components = kind === 'newYear' ? [] : [buildTreeDiscoveryRow('pt')];
  const mentionEveryone = cfg.mentionEveryone !== false;
  const payload = {
    embeds: [embed],
    components,
    allowedMentions: mentionEveryone ? { parse: ['everyone'] } : { parse: [] },
  };
  if (mentionEveryone) payload.content = '@everyone';
  const sent = await channel.send(payload);
  pushAdminLog(state, {
    ...actor,
    action: `publish_${kind}`,
    detail: `Anúncio publicado em ${channelId}${mentionEveryone ? ' (@everyone)' : ''} (msg ${sent.id})`,
  });
  saveGuildState(guildId, state);
  return { ok: true, messageId: sent.id, channelId, mentionEveryone };
}

function isTreeUnlocked(guildId, now = new Date()) {
  const state = getGuildState(guildId);
  const c = state.christmas;
  if (c.treesForceUnlocked) return true;
  const unlockDate = c.treesUnlockDate || '2026-12-24';
  return getTodayKey(now) >= unlockDate;
}

function formatDateBr(isoDate = '2026-12-24') {
  const parts = String(isoDate || '2026-12-24').split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return isoDate;
}

function addTreeLetter(guildId, ownerUserId, { fromUserId, fromName = '', text = '', imageUrl = '' } = {}, { now = new Date() } = {}) {
  if (guildId !== CRINGELANDIA_GUILD_ID) return { ok: false, reason: 'wrong_guild' };
  const ownerId = String(ownerUserId || '').trim();
  const senderId = String(fromUserId || '').trim();
  if (!/^\d{17,20}$/.test(ownerId) || !/^\d{17,20}$/.test(senderId)) {
    return { ok: false, reason: 'invalid_user' };
  }
  if (ownerId === senderId) {
    return { ok: false, reason: 'self_letter_forbidden' };
  }

  const state = getGuildState(guildId);
  if (!state.christmas.treesEnabled) {
    return { ok: false, reason: 'trees_disabled' };
  }

  const cleanText = String(text || '').trim().slice(0, MAX_LETTER_TEXT_LENGTH);
  const rawImg = String(imageUrl || '').trim();
  const cleanImageUrl = /^https:\/\//i.test(rawImg) ? rawImg.slice(0, 500) : '';
  if (!cleanText && !cleanImageUrl) {
    return { ok: false, reason: 'empty_letter' };
  }

  if (!state.christmas.trees || typeof state.christmas.trees !== 'object') {
    state.christmas.trees = {};
  }
  const list = Array.isArray(state.christmas.trees[ownerId]) ? [...state.christmas.trees[ownerId]] : [];
  const sentCount = list.filter((item) => item.fromUserId === senderId).length;
  if (sentCount >= MAX_LETTERS_PER_SENDER_PER_TREE) {
    return { ok: false, reason: 'sender_limit_reached', maxPerSender: MAX_LETTERS_PER_SENDER_PER_TREE };
  }

  const letter = {
    id: `ltr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    fromUserId: senderId,
    fromName: String(fromName || '').trim().slice(0, 64),
    text: cleanText,
    imageUrl: cleanImageUrl,
    at: now.toISOString(),
  };
  list.push(letter);
  state.christmas.trees[ownerId] = list;
  saveGuildState(guildId, state);

  return {
    ok: true,
    letter,
    totalLetters: list.length,
    unlockDate: state.christmas.treesUnlockDate || '2026-12-24',
  };
}

function getUserTree(guildId, ownerUserId, { now = new Date(), includeContent = false } = {}) {
  const ownerId = String(ownerUserId || '').trim();
  const state = getGuildState(guildId);
  const c = state.christmas;
  const unlocked = isTreeUnlocked(guildId, now);
  const unlockDate = c.treesUnlockDate || '2026-12-24';
  const list = Array.isArray(c.trees?.[ownerId]) ? c.trees[ownerId] : [];
  return {
    ownerUserId: ownerId,
    treesEnabled: Boolean(c.treesEnabled),
    count: list.length,
    unlocked,
    unlockDate,
    unlockDateBr: formatDateBr(unlockDate),
    letters: unlocked || includeContent ? list : [],
  };
}

function deleteTreeLetter(guildId, ownerUserId, letterId, actor = {}) {
  const ownerId = String(ownerUserId || '').trim();
  const state = getGuildState(guildId);
  const list = Array.isArray(state.christmas.trees?.[ownerId]) ? state.christmas.trees[ownerId] : [];
  const target = list.find((l) => l.id === letterId);
  if (!target) throw Object.assign(new Error('letter_not_found'), { code: 'letter_not_found' });

  const filtered = list.filter((l) => l.id !== letterId);
  if (filtered.length > 0) state.christmas.trees[ownerId] = filtered;
  else delete state.christmas.trees[ownerId];

  pushAdminLog(state, {
    ...actor,
    action: 'tree_letter_delete',
    targetId: ownerId,
    detail: `Cartinha ${letterId} removida (de ${target.fromUserId})`,
  });
  saveGuildState(guildId, state);
  return serializeGuildState(guildId);
}

function buildTreeDiscoveryRow(lang = 'pt') {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(TREE_MINE_ID)
      .setLabel(lang === 'en' ? '🎄 My Christmas Tree & Letters' : '🎄 Minha Árvore & Cartinhas')
      .setStyle(ButtonStyle.Success)
  );
}

function buildTreeActionRows({ ownerUserId, unlocked = false, count = 0, lang = 'pt' } = {}) {
  const openLabel = unlocked
    ? lang === 'en'
      ? `📬 Open Letters (${count})`
      : `📬 Abrir Cartinhas (${count})`
    : lang === 'en'
      ? `🔒 Open Letters (${count})`
      : `🔒 Abrir Cartinhas (${count})`;

  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`${TREE_WRITE_PREFIX}${ownerUserId}`)
        .setLabel(lang === 'en' ? '💌 Leave a Letter' : '💌 Deixar Cartinha')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId(`${TREE_OPEN_PREFIX}${ownerUserId}`)
        .setLabel(openLabel)
        .setStyle(unlocked ? ButtonStyle.Success : ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(TREE_MINE_ID)
        .setLabel(lang === 'en' ? '🎄 My Tree' : '🎄 Minha Árvore')
        .setStyle(ButtonStyle.Secondary)
    ),
  ];
}

function buildTreeEmbed({ guildId, ownerUserId, ownerLabel = '', lang = 'pt', now = new Date() } = {}) {
  const E = HOLIDAY_EMOJIS;
  const info = getUserTree(guildId, ownerUserId, { now });
  const nameText = ownerLabel ? `**${ownerLabel}**` : `\`${ownerUserId}\``;
  const ornaments = Math.min(info.count, 8);
  const treeVisual = ornaments > 0 ? `${E.pinkTree} `.repeat(Math.min(3, Math.ceil(ornaments / 3))).trim() : E.tree;

  if (lang === 'en') {
    const statusLine = info.unlocked
      ? `🔓 **Unlocked!** Christmas Eve has arrived — open your sealed letters with the button below!`
      : `🔒 **Sealed until \`${info.unlockDateBr}\`** — nobody can peek before Christmas Eve!`;
    return new EmbedBuilder()
      .setColor(info.unlocked ? 0x22c55e : 0xe60067)
      .setTitle(`${E.pinkTree}  Christmas Tree`)
      .setDescription(
        [
          `${treeVisual}  Tree of ${nameText}`,
          '',
          `### ${E.gifts}  Sealed Letters Hanging`,
          `- **Letters received:** \`${info.count}\` ${info.count === 0 ? '*(still waiting for the first ornament!)*' : ''}`,
          `- ${statusLine}  ${E.candyCane}`,
          '',
          `> Want to surprise someone? Click **💌 Leave a Letter** or run \`/py-arvore escrever\` (you can attach an image too!).  ${E.pinkRibbon}`,
          '',
          `-# ${E.snowman}  Cringelândia Exclusive · Automatic unlock on ${info.unlockDateBr}`,
        ].join('\n')
      )
      .setFooter({ text: 'Pyxie • Christmas Trees • Cringelândia' });
  }

  const statusLinePt = info.unlocked
    ? `🔓 **Liberada!** Chegou a véspera de Natal — o dono da árvore já pode abrir tudo no botão abaixo!`
    : `🔒 **Lacradas até \`${info.unlockDateBr}\` (Véspera de Natal)** — ninguém consegue ler antes da hora!`;

  return new EmbedBuilder()
    .setColor(info.unlocked ? 0x22c55e : 0xe60067)
    .setTitle(`${E.pinkTree}  Árvore de Natal`)
    .setDescription(
      [
        `${treeVisual}  Árvore de ${nameText}`,
        '',
        `### ${E.gifts}  Cartinhas Penduradas`,
        `- **Cartinhas lacradas:** \`${info.count}\` ${info.count === 0 ? '*(nenhuma ainda — seja a primeira pessoa!)*' : ''}`,
        `- ${statusLinePt}  ${E.candyCane}`,
        '',
        `> Quer mandar um recado ou imagem pra alguém? Clique em **💌 Deixar Cartinha** ou use \`/py-arvore escrever\` (aceita anexo de imagem!).  ${E.pinkRibbon}`,
        '',
        `-# ${E.snowman}  Exclusivo da Cringelândia · Abertura liberada em ${info.unlockDateBr}`,
      ].join('\n')
    )
    .setFooter({ text: 'Pyxie • Árvores de Natal • Cringelândia' });
}

function buildTreeLetterReaderPayload({ guildId, ownerUserId, page = 0, lang = 'pt', now = new Date() } = {}) {
  const E = HOLIDAY_EMOJIS;
  const info = getUserTree(guildId, ownerUserId, { now });
  if (!info.unlocked) {
    const lockedMsg =
      lang === 'en'
        ? `🔒 Hold on! Your Christmas Tree letters only unlock on Christmas Eve (**${info.unlockDateBr}**). Right now you have **${info.count}** sealed letter(s) waiting!`
        : `🔒 Calma aí! Suas cartinhas só são liberadas na **Véspera de Natal (${info.unlockDateBr})**! Por enquanto você tem **${info.count}** cartinha(s) lacrada(s) na árvore.`;
    return { content: lockedMsg, ephemeral: true };
  }
  if (!info.letters.length) {
    const emptyMsg =
      lang === 'en'
        ? `🎄 Your Christmas Tree has no letters yet — hang a letter on a friend's tree using \`/py-arvore\`!`
        : `🎄 Sua árvore ainda não recebeu cartinhas — aproveita e deixa uma surpresa na árvore de alguém com \`/py-arvore\`!`;
    return { content: emptyMsg, ephemeral: true };
  }

  const total = info.letters.length;
  const idx = Math.max(0, Math.min(total - 1, Number(page) || 0));
  const letter = info.letters[idx];
  const senderLabel = letter.fromName ? `**${letter.fromName}** (<@${letter.fromUserId}>)` : `<@${letter.fromUserId}>`;

  const embed = new EmbedBuilder()
    .setColor(0xa855f7)
    .setTitle(`${E.pinkGift}  ${lang === 'en' ? `Letter ${idx + 1} of ${total}` : `Cartinha ${idx + 1} de ${total}`}`)
    .setDescription(
      [
        `**${lang === 'en' ? 'From' : 'De'}:** ${senderLabel}`,
        '',
        letter.text ? `> ${letter.text.replace(/\n/g, '\n> ')}` : `*(${lang === 'en' ? 'Image attachment only' : 'Somente imagem anexada'})*`,
        '',
        `-# ${E.candyCane}  ${new Date(letter.at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}`,
      ].join('\n')
    )
    .setFooter({ text: 'Pyxie • Cartinhas de Natal • Cringelândia' });

  if (letter.imageUrl && /^https:\/\//i.test(letter.imageUrl)) {
    embed.setImage(letter.imageUrl);
  }

  const components = [];
  if (total > 1) {
    components.push(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`${TREE_PAGE_PREFIX}${ownerUserId}:${idx - 1}`)
          .setLabel(lang === 'en' ? '◀️ Previous' : '◀️ Anterior')
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(idx === 0),
        new ButtonBuilder()
          .setCustomId(`${TREE_PAGE_PREFIX}${ownerUserId}:${idx + 1}`)
          .setLabel(lang === 'en' ? 'Next ▶️' : 'Próxima ▶️')
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(idx >= total - 1)
      )
    );
  }

  return { embeds: [embed], components, ephemeral: true, allowedMentions: { parse: [] } };
}

async function maybeSendNewYearRecurringNotice(client, guildId, { now = new Date() } = {}) {
  if (guildId !== CRINGELANDIA_GUILD_ID) return { send: false, reason: 'wrong_guild' };
  const state = getGuildState(guildId);
  const ny = state.newYear;
  if (!ny.enabled || !ny.recurringNoticeEnabled || !ny.announceChannelId) return { send: false, reason: 'disabled_or_no_channel' };
  const intervalMs = Math.max(30, Number(ny.recurringIntervalMinutes) || 180) * 60 * 1000;
  const nowMs = now.getTime();
  if (nowMs - (Number(ny.lastRecurringNoticeAt) || 0) < intervalMs) return { send: false, reason: 'cooldown' };
  const hour = getBrtHour(now);
  const peaks = getPeakHours(state.hourlyActivity);
  const recentList = (recentActivityTimestamps.get(guildId) || []).filter((t) => nowMs - t <= 15 * 60 * 1000);
  if (!peaks.hours.includes(hour) && recentList.length < 4) return { send: false, reason: 'off_peak_quiet' };
  if (!client || !client.channels) return { send: false, reason: 'no_client' };

  const channel = await client.channels.fetch(ny.announceChannelId).catch(() => null);
  if (!channel || typeof channel.send !== 'function') return { send: false, reason: 'channel_not_found' };

  ny.lastRecurringNoticeAt = nowMs;
  saveGuildState(guildId, state);
  const sent = await channel.send({ embeds: [buildNewYearNoticeEmbed(ny)], allowedMentions: { parse: [] } }).catch(() => null);
  if (sent && typeof sent.delete === 'function') {
    setTimeout(() => sent.delete().catch(() => null), NOTICE_AUTO_DELETE_MS).unref();
  }
  return { send: true, sent: Boolean(sent), messageId: sent?.id || null };
}

function isHolidayButton(interaction) {
  if (!interaction?.isButton?.()) return false;
  const cid = String(interaction.customId || '');
  return (
    cid.startsWith(NY_VOTE_PREFIX) ||
    cid.startsWith(TREE_WRITE_PREFIX) ||
    cid.startsWith(TREE_OPEN_PREFIX) ||
    cid.startsWith(TREE_PAGE_PREFIX) ||
    cid === TREE_MINE_ID
  );
}

function isHolidayModal(interaction) {
  return Boolean(interaction?.isModalSubmit?.() && String(interaction.customId || '').startsWith(TREE_MODAL_PREFIX));
}

async function handleHolidayButton(interaction) {
  if (!isHolidayButton(interaction)) return false;
  const cid = String(interaction.customId || '');

  if (cid === TREE_MINE_ID) {
    if (interaction.guildId !== CRINGELANDIA_GUILD_ID) {
      await interaction.reply({ content: '🎄 As árvores de Natal são exclusivas da Cringelândia.', ephemeral: true }).catch(() => null);
      return true;
    }
    const info = getUserTree(interaction.guildId, interaction.user.id);
    const embed = buildTreeEmbed({
      guildId: interaction.guildId,
      ownerUserId: interaction.user.id,
      ownerLabel: interaction.user.username,
      lang: 'pt',
    });
    const components = buildTreeActionRows({
      ownerUserId: interaction.user.id,
      unlocked: info.unlocked,
      count: info.count,
      lang: 'pt',
    });
    await interaction.reply({ embeds: [embed], components, ephemeral: true, allowedMentions: { parse: [] } }).catch(() => null);
    return true;
  }

  if (cid.startsWith(TREE_WRITE_PREFIX)) {
    const ownerUserId = cid.slice(TREE_WRITE_PREFIX.length);
    if (interaction.guildId !== CRINGELANDIA_GUILD_ID) {
      await interaction.reply({ content: '🎄 As árvores de Natal são exclusivas da Cringelândia.', ephemeral: true }).catch(() => null);
      return true;
    }
    if (ownerUserId === interaction.user.id) {
      await interaction.reply({
        content: '🙅 Ei! Não vale escrever cartinha pra própria árvore — escolha a árvore de outra pessoa com `/py-arvore ver @pessoa`!',
        ephemeral: true,
      }).catch(() => null);
      return true;
    }
    const modal = new ModalBuilder()
      .setCustomId(`${TREE_MODAL_PREFIX}${ownerUserId}`)
      .setTitle('💌 Cartinha de Natal');
    const textInput = new TextInputBuilder()
      .setCustomId('tree_letter_text')
      .setLabel('Sua cartinha (lacre até 24/12)')
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true)
      .setMaxLength(MAX_LETTER_TEXT_LENGTH)
      .setPlaceholder('Escreva uma mensagem especial, desenho ou recado secreto...');
    const imgInput = new TextInputBuilder()
      .setCustomId('tree_letter_image')
      .setLabel('Link de imagem opcional (https://...)')
      .setStyle(TextInputStyle.Short)
      .setRequired(false)
      .setMaxLength(400)
      .setPlaceholder('Ou use /py-arvore escrever para anexar direto do celular/PC');
    modal.addComponents(
      new ActionRowBuilder().addComponents(textInput),
      new ActionRowBuilder().addComponents(imgInput)
    );
    await interaction.showModal(modal).catch(() => null);
    return true;
  }

  if (cid.startsWith(TREE_OPEN_PREFIX)) {
    const ownerUserId = cid.slice(TREE_OPEN_PREFIX.length);
    if (ownerUserId !== interaction.user.id) {
      await interaction.reply({
        content: '🤫 Tsc! Curioso(a)! Só o dono dessa árvore pode abrir as cartinhas dela.',
        ephemeral: true,
      }).catch(() => null);
      return true;
    }
    const payload = buildTreeLetterReaderPayload({ guildId: interaction.guildId, ownerUserId, page: 0, lang: 'pt' });
    await interaction.reply(payload).catch(() => null);
    return true;
  }

  if (cid.startsWith(TREE_PAGE_PREFIX)) {
    const rest = cid.slice(TREE_PAGE_PREFIX.length).split(':');
    const ownerUserId = rest[0];
    const pageIdx = Math.max(0, parseInt(rest[1] || '0', 10) || 0);
    if (ownerUserId !== interaction.user.id) {
      await interaction.reply({ content: '🤫 Só o dono dessa árvore pode folhear as cartinhas.', ephemeral: true }).catch(() => null);
      return true;
    }
    const payload = buildTreeLetterReaderPayload({ guildId: interaction.guildId, ownerUserId, page: pageIdx, lang: 'pt' });
    await interaction.update(payload).catch(() => null);
    return true;
  }

  const subId = cid.slice(NY_VOTE_PREFIX.length);
  const res = toggleNewYearVote(interaction.guildId, subId, interaction.user.id);
  if (!res.ok) {
    const msgs = {
      voting_closed: '🔒 A votação do Concurso de Ano Novo está encerrada no momento.',
      submission_not_found: '❌ Esta arte não está mais disponível para votação.',
      self_vote_forbidden: '🙅 Ei! Você não pode votar na sua própria arte — escolhe a de outros artistas da Cringelândia!',
      max_votes_reached: `⚠️ Você já usou todos os seus **${res.maxVotes}** votos! Clique novamente em uma arte que já votou se quiser trocar.`,
    };
    await interaction.reply({ content: msgs[res.reason] || '❌ Não foi possível registrar seu voto.', ephemeral: true }).catch(() => null);
    return true;
  }

  // Atualiza contador no botão da mensagem original
  try {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`${NY_VOTE_PREFIX}${subId}`)
        .setLabel(`❤️ Votar (${res.voteCount})`)
        .setStyle(ButtonStyle.Primary)
    );
    await interaction.message.edit({ components: [row] }).catch(() => null);
  } catch (_) {}

  const replyText =
    res.action === 'added'
      ? `❤️ Voto registrado em **${res.title}**! (\`${res.userVotesUsed}/${res.maxVotes}\` votos usados)`
      : `↩️ Voto removido de **${res.title}**. (\`${res.userVotesUsed}/${res.maxVotes}\` votos usados)`;
  await interaction.reply({ content: replyText, ephemeral: true }).catch(() => null);
  return true;
}

async function handleHolidayModal(interaction) {
  if (!isHolidayModal(interaction)) return false;
  const ownerUserId = String(interaction.customId).slice(TREE_MODAL_PREFIX.length);
  const text = interaction.fields.getTextInputValue('tree_letter_text') || '';
  const imageUrl = interaction.fields.getTextInputValue('tree_letter_image') || '';
  const res = addTreeLetter(interaction.guildId, ownerUserId, {
    fromUserId: interaction.user.id,
    fromName: interaction.user.username,
    text,
    imageUrl,
  });
  if (!res.ok) {
    const errs = {
      wrong_guild: '🎄 As árvores de Natal são exclusivas da Cringelândia.',
      trees_disabled: '⏸️ O envio de cartinhas está pausado no momento.',
      self_letter_forbidden: '🙅 Não dá pra deixar cartinha pra você mesmo(a)!',
      sender_limit_reached: `💌 Você já deixou ${MAX_LETTERS_PER_SENDER_PER_TREE} cartinhas nessa árvore!`,
      empty_letter: '⚠️ Escreva uma mensagem ou informe um link `https://` de imagem.',
    };
    await interaction.reply({ content: errs[res.reason] || '❌ Não foi possível salvar sua cartinha.', ephemeral: true }).catch(() => null);
    return true;
  }
  const E = HOLIDAY_EMOJIS;
  await interaction.reply({
    content: `${E.pinkGift} Cartinha lacrada e pendurada na árvore de <@${ownerUserId}>! Ela só poderá ser aberta em **${formatDateBr(res.unlockDate)}** (Véspera de Natal).`,
    ephemeral: true,
    allowedMentions: { parse: [] },
  }).catch(() => null);
  return true;
}

/**
 * Em 24/12 (Véspera de Natal), avisa automaticamente quem recebeu cartinhas na árvore que a abertura foi liberada!
 */
async function checkChristmasEveTreeUnlock(client, { now = new Date() } = {}) {
  const state = getGuildState(CRINGELANDIA_GUILD_ID);
  const c = state.christmas;
  if (!c.treesEnabled || c.treesUnlockNotified2026) {
    return { sent: false, reason: 'disabled_or_already_notified' };
  }
  if (!isTreeUnlocked(CRINGELANDIA_GUILD_ID, now)) {
    return { sent: false, reason: 'locked_until_christmas_eve', unlockDate: c.treesUnlockDate };
  }
  const recipients = Object.entries(c.trees || {}).filter(([, arr]) => Array.isArray(arr) && arr.length > 0);
  if (!recipients.length) {
    return { sent: false, reason: 'no_letters' };
  }
  if (!client || (!client.users && !client.channels)) {
    return { sent: false, reason: 'no_client' };
  }

  c.treesUnlockNotified2026 = true;
  saveGuildState(CRINGELANDIA_GUILD_ID, state);

  const E = HOLIDAY_EMOJIS;
  let dmsSent = 0;
  for (const [uid, arr] of recipients) {
    try {
      const user = await client.users?.fetch?.(uid).catch(() => null);
      if (user && typeof user.send === 'function') {
        await user.send(
          `${E.pinkTree} Ei! Chegou a **Véspera de Natal** e você tem **${arr.length}** cartinha(s) esperando na sua árvore da Cringelândia! Corre lá e usa \`/py-arvore abrir\` pra ler tudo!`
        ).catch(() => null);
        dmsSent++;
      }
    } catch (_) {}
  }

  let channelNotified = false;
  if (c.announceChannelId && client.channels) {
    const channel = await client.channels.fetch(c.announceChannelId).catch(() => null);
    if (channel && typeof channel.send === 'function') {
      const totalLetters = recipients.reduce((acc, [, arr]) => acc + arr.length, 0);
      const embed = new EmbedBuilder()
        .setColor(0x22c55e)
        .setTitle(`${E.pinkTree}  Cartinhas de Natal Liberadas!`)
        .setDescription(
          [
            `Chegou a **Véspera de Natal (24/12)**! Tsc... não vai me dizer que você esqueceu da sua árvore?  ${E.sleigh}`,
            '',
            `Tem **\`${totalLetters}\` cartinha(s)** esperando por **\`${recipients.length}\` pessoa(s)** na Cringelândia!`,
            `Clique no botão abaixo ou use \`/py-arvore abrir\` para ler todas as mensagens e imagens que penduraram pra você!  ${E.gifts}`,
          ].join('\n')
        )
        .setFooter({ text: 'Pyxie • Véspera de Natal • Cringelândia' });
      await channel.send({ embeds: [embed], components: [buildTreeDiscoveryRow('pt')], allowedMentions: { parse: [] } }).catch(() => null);
      channelNotified = true;
    }
  }

  return { sent: true, recipientsCount: recipients.length, dmsSent, channelNotified };
}

/**
 * Lembrete automático em 25/12/2026 (1 dia antes do dia 26) no canal #pyxie (STARTUP_CHANNEL_ID)
 * marcando o dono para ligar manualmente o Concurso de Desenho de Ano Novo.
 */
async function checkDec25Reminder(client, { now = new Date() } = {}) {
  const today = getTodayKey(now);
  if (today !== '2026-12-25') return { sent: false, reason: 'not_dec_25', today };
  if (getBrtHour(now) < 10) return { sent: false, reason: 'too_early' };

  const state = getGuildState(CRINGELANDIA_GUILD_ID);
  if (state.newYear.reminderSent2026) return { sent: false, reason: 'already_sent' };
  if (!client || !client.channels) return { sent: false, reason: 'no_client' };

  const channel = await client.channels.fetch(PYXIE_STATUS_CHANNEL_ID).catch(() => null);
  if (!channel || typeof channel.send !== 'function') return { sent: false, reason: 'channel_not_found' };

  state.newYear.reminderSent2026 = true;
  saveGuildState(CRINGELANDIA_GUILD_ID, state);

  const E = HOLIDAY_EMOJIS;
  await channel.send({
    content: `<@${OWNER_SNOWFLAKE}> ${E.firework} **Lembrete de véspera (25/12):** amanhã (**26/12**) começa o **Concurso de Desenho de Ano Novo ("Como você vê a Cringelândia?")**! Ele está pronto e desligado — quando quiser ativar, basta abrir \`/dashboard\` → **Cringelândia** → **Natal & Ano Novo** → aba **Concurso Ano Novo** e ligar!`,
    allowedMentions: { users: [OWNER_SNOWFLAKE] },
  });
  return { sent: true, channelId: PYXIE_STATUS_CHANNEL_ID };
}

function startHolidayScheduler(client) {
  if (holidaySchedulerTimer) clearInterval(holidaySchedulerTimer);
  const tick = () => {
    checkChristmasEveTreeUnlock(client).catch((err) => console.warn('[HolidayEvents] Erro na liberação das árvores 24/12:', err.message));
    checkDec25Reminder(client).catch((err) => console.warn('[HolidayEvents] Erro no lembrete 25/12:', err.message));
  };
  setTimeout(tick, 60 * 1000).unref();
  holidaySchedulerTimer = setInterval(tick, 60 * 60 * 1000);
  holidaySchedulerTimer.unref();
}

module.exports = {
  HOLIDAY_EMOJIS,
  BADGE_GACHA_GIF_PATH,
  BADGE_PISCA_GIF_PATH,
  NOTICE_AUTO_DELETE_MS,
  PYXIE_STATUS_CHANNEL_ID,
  MAX_LETTERS_PER_SENDER_PER_TREE,
  getGuildState,
  serializeGuildState,
  updateConfig,
  adjustChristmasParticipant,
  drawChristmasWinner,
  isTreeUnlocked,
  addTreeLetter,
  getUserTree,
  deleteTreeLetter,
  buildTreeDiscoveryRow,
  buildTreeActionRows,
  buildTreeEmbed,
  buildTreeLetterReaderPayload,
  checkChristmasEveTreeUnlock,
  addNewYearSubmission,
  updateNewYearSubmission,
  drawNewYearParticipant,
  toggleNewYearVote,
  clearSubmissionVotes,
  openNewYearVoting,
  closeNewYearVoting,
  publishAnnouncement,
  isHolidayButton,
  handleHolidayButton,
  isHolidayModal,
  handleHolidayModal,
  checkDec25Reminder,
  startHolidayScheduler,
  computeTickets,
  getPeakHours,
  getUserProgress,
  recordQuestAction,
  recordChatMessage,
  shouldSendRecurringNotice,
  maybeSendRecurringQuestNotice,
  maybeSendNewYearRecurringNotice,
  onMessageCreate,
  buildChristmasAnnouncementEmbed,
  buildDailyQuestsNoticeEmbed,
  buildChristmasBadgeUnlockPayload,
  announceChristmasBadgeUnlock,
  buildChristmasPassportPreviewEmbed,
  buildNewYearContestEmbed,
  buildNewYearNoticeEmbed,
};
