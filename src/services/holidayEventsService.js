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
const path = require('node:path');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');
const { readJson, writeJsonAtomic } = require('../utils/atomicJson');
const { CRINGELANDIA_GUILD_ID, OWNER_SNOWFLAKE, HOMOLOGATION_CHANNEL_ID } = require('../config/scopes');

const MAX_ADMIN_LOG = 100;
const CHAT_MIN_CHARS = 8; // reduzido de 15 -> 8 para não punir respostas curtas naturais (mantém anti-spam de 20s)
const CHAT_COOLDOWN_MS = 20 * 1000;
const CHAT_MESSAGES_PER_QUEST = 5;
const NOTICE_AUTO_DELETE_MS = 5 * 60 * 1000; // 5 minutos exatos
const DISBOARD_BOT_ID = '302050872383242240';
const PYXIE_STATUS_CHANNEL_ID = process.env.STARTUP_CHANNEL_ID || HOMOLOGATION_CHANNEL_ID || '1461937203214024891';
const NY_VOTE_PREFIX = 'holiday_ny_vote:';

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
      recurringNoticeEnabled: true,
      recurringIntervalMinutes: 180,
      lastRecurringNoticeAt: 0,
      minCoupons: 10,
      dailyCap: 3,
      maxTickets: 5,
      extraTicketEvery: 5,
      startDate: '2026-12-01',
      endDate: '2026-12-23',
      participants: {}, // { [userId]: { coupons, disqualified, badgeGranted, updatedAt, note, daily: { day, chatCount, lastChatAt, earnedToday, quests: { chat, ritual, support } } } }
      draws: [],
    },
    newYear: {
      enabled: false,
      theme: 'Como você vê a Cringelândia?',
      prizeTitle: '1x Gift Card de R$ 25,00',
      uniqueRoleId: '',
      announceChannelId: '',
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
function recordQuestAction(guildId, userId, questKey, { now = new Date() } = {}) {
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
    note: '',
    updatedAt: null,
  };
  if (p.disqualified) return { credited: false, reason: 'disqualified' };

  const today = getTodayKey(now);
  const daily = ensureDailyRecord(p, today);
  if (daily.quests[questKey]) return { credited: false, reason: 'already_done_today' };
  if (daily.earnedToday >= state.christmas.dailyCap) return { credited: false, reason: 'daily_cap' };

  daily.quests[questKey] = true;
  daily.earnedToday += 1;
  p.coupons = Math.max(0, Math.floor(Number(p.coupons) || 0)) + 1;
  if (p.coupons >= state.christmas.minCoupons) p.badgeGranted = true;
  p.updatedAt = now.toISOString();

  state.christmas.participants[cleanUser] = p;
  saveGuildState(guildId, state);
  return { credited: true, questKey, coupons: p.coupons, earnedToday: daily.earnedToday, tickets: computeTickets(p.coupons, state.christmas) };
}

/**
 * Contabiliza mensagem no chat da Cringelândia para:
 * 1) Histograma real de horários de movimento (0..23 BRT)
 * 2) Quest diária de chat (5 mensagens >= 15 chars com >= 20s entre si -> +1 cupom)
 */
function recordChatMessage(guildId, userId, content, { now = new Date() } = {}) {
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
          daily.quests.chat = true;
          daily.earnedToday += 1;
          p.coupons = Math.max(0, Math.floor(Number(p.coupons) || 0)) + 1;
          if (p.coupons >= state.christmas.minCoupons) p.badgeGranted = true;
          questResult = { credited: true, questKey: 'chat', coupons: p.coupons, earnedToday: daily.earnedToday };
        } else {
          questResult = { credited: false, chatCount: daily.chatCount, needed: CHAT_MESSAGES_PER_QUEST };
        }
        p.updatedAt = now.toISOString();
        state.christmas.participants[userId] = p;
      }
    }
  }

  saveGuildState(guildId, state);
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
  const sent = await channel.send({ embeds: [embed], allowedMentions: { parse: [] } }).catch(() => null);
  if (sent && typeof sent.delete === 'function') {
    setTimeout(() => {
      sent.delete().catch(() => null);
    }, NOTICE_AUTO_DELETE_MS).unref();
  }
  return { send: true, sent: Boolean(sent), messageId: sent?.id || null, autoDeleteMs: NOTICE_AUTO_DELETE_MS };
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
      recordQuestAction(message.guildId, bumperId, 'support');
    }
    return;
  }

  if (message.author?.bot) return;

  // 1) Histograma real + quest de chat (reage com 🎟️ ao completar a quest de 5 msgs)
  const chatRes = recordChatMessage(message.guildId, message.author.id, message.content);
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

  return {
    christmas: { ...state.christmas, participantsList: participants },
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
    if (typeof c.recurringNoticeEnabled === 'boolean') dst.recurringNoticeEnabled = c.recurringNoticeEnabled;
    if (Number.isFinite(Number(c.recurringIntervalMinutes))) dst.recurringIntervalMinutes = Math.max(30, Math.min(720, Math.floor(Number(c.recurringIntervalMinutes))));
    if (Number.isFinite(Number(c.minCoupons))) dst.minCoupons = Math.max(1, Math.min(100, Math.floor(Number(c.minCoupons))));
    if (Number.isFinite(Number(c.dailyCap))) dst.dailyCap = Math.max(1, Math.min(20, Math.floor(Number(c.dailyCap))));
    if (Number.isFinite(Number(c.maxTickets))) dst.maxTickets = Math.max(1, Math.min(25, Math.floor(Number(c.maxTickets))));
    if (Number.isFinite(Number(c.extraTicketEvery))) dst.extraTicketEvery = Math.max(1, Math.min(50, Math.floor(Number(c.extraTicketEvery))));
    if (typeof c.startDate === 'string') dst.startDate = c.startDate.trim().slice(0, 20);
    if (typeof c.endDate === 'string') dst.endDate = c.endDate.trim().slice(0, 20);
  }
  if (patch.newYear && typeof patch.newYear === 'object') {
    const n = patch.newYear;
    const dst = state.newYear;
    if (typeof n.enabled === 'boolean') dst.enabled = n.enabled;
    if (typeof n.theme === 'string') dst.theme = n.theme.trim().slice(0, 140) || dst.theme;
    if (typeof n.prizeTitle === 'string') dst.prizeTitle = n.prizeTitle.trim().slice(0, 160);
    if (typeof n.uniqueRoleId === 'string') dst.uniqueRoleId = n.uniqueRoleId.trim().replace(/[^\d]/g, '').slice(0, 20);
    if (typeof n.announceChannelId === 'string') dst.announceChannelId = n.announceChannelId.trim().replace(/[^\d]/g, '').slice(0, 20);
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
        `> Completou \`${cfg.minCoupons}\` cupons? Já está dentro! A cada \`${cfg.extraTicketEvery}\` cupons extras você ganha \`+1\` bilhete (máx. \`${cfg.maxTickets}\`).  ${E.snowman}`,
        '',
        `-# ${E.gingerbread}  Período: \`${cfg.startDate}\` até \`${cfg.endDate}\` · Consulte seu saldo com \`/py-natal\``,
      ].join('\n')
    )
    .setFooter({ text: 'Pyxie • Especial de Natal da Cringelândia 2026' });
}

function buildDailyQuestsNoticeEmbed(cfg = defaultGuildState().christmas) {
  const E = HOLIDAY_EMOJIS;
  return new EmbedBuilder()
    .setColor(0xe60067)
    .setTitle(`${E.pinkTree}  Quests Diárias de Natal (+1 Cupom!)`)
    .setDescription(
      [
        `Ei, aproveita que o chat tá animado e garante seus cupons de hoje pro sorteio de **1x Gift Card de R$ 25,00** + cargo único!  ${E.sleigh}`,
        '',
        `- \`5\` mensagens reais no chat → \`+1 cupom\``,
        `- \`/py-daily\` ou \`/py-tarot\` → \`+1 cupom\``,
        `- \`/bump\` ou \`/py-votar\` → \`+1 cupom\`  ${E.gifts}`,
        '',
        `> Completou \`${cfg.minCoupons}\` cupons? Ganha a insígnia **${cfg.badgeLabel || '🎄 Natal 2026'}** e entra no sorteio! Use \`/py-natal\`.  ${E.pinkRibbon}`,
        '',
        `-# ${E.snowman}  Este aviso some sozinho em 5 minutos para manter o chat limpo.`,
      ].join('\n')
    )
    .setFooter({ text: 'Pyxie • Quests de Natal • Cringelândia' });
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
  const channelId = cfg.announceChannelId;
  if (!channelId) throw Object.assign(new Error('announce_channel_missing'), { code: 'announce_channel_missing' });
  if (!client || !client.channels) throw Object.assign(new Error('bot_unavailable'), { code: 'bot_unavailable' });

  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel || typeof channel.send !== 'function') throw Object.assign(new Error('channel_not_found'), { code: 'channel_not_found' });

  const embed = kind === 'newYear' ? buildNewYearContestEmbed(cfg) : buildChristmasAnnouncementEmbed(cfg);
  const sent = await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
  pushAdminLog(state, { ...actor, action: `publish_${kind}`, detail: `Anúncio publicado em ${channelId} (msg ${sent.id})` });
  saveGuildState(guildId, state);
  return { ok: true, messageId: sent.id, channelId };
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
  return Boolean(interaction?.isButton?.() && String(interaction.customId || '').startsWith(NY_VOTE_PREFIX));
}

async function handleHolidayButton(interaction) {
  if (!isHolidayButton(interaction)) return false;
  const subId = String(interaction.customId).slice(NY_VOTE_PREFIX.length);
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
    checkDec25Reminder(client).catch((err) => console.warn('[HolidayEvents] Erro no lembrete 25/12:', err.message));
  };
  setTimeout(tick, 60 * 1000).unref();
  holidaySchedulerTimer = setInterval(tick, 60 * 60 * 1000);
  holidaySchedulerTimer.unref();
}

module.exports = {
  HOLIDAY_EMOJIS,
  NOTICE_AUTO_DELETE_MS,
  PYXIE_STATUS_CHANNEL_ID,
  getGuildState,
  serializeGuildState,
  updateConfig,
  adjustChristmasParticipant,
  drawChristmasWinner,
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
  buildChristmasPassportPreviewEmbed,
  buildNewYearContestEmbed,
  buildNewYearNoticeEmbed,
};
