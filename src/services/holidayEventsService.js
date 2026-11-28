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
const { EmbedBuilder } = require('discord.js');
const { readJson, writeJsonAtomic } = require('../utils/atomicJson');
const { CRINGELANDIA_GUILD_ID } = require('../config/scopes');

const MAX_ADMIN_LOG = 100;
const CHAT_MIN_CHARS = 15;
const CHAT_COOLDOWN_MS = 20 * 1000;
const CHAT_MESSAGES_PER_QUEST = 5;
const NOTICE_AUTO_DELETE_MS = 5 * 60 * 1000; // 5 minutos exatos
const DISBOARD_BOT_ID = '302050872383242240';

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
      startDate: '2026-12-26',
      endDate: '2027-01-10',
      submissions: [],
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

  // Detecta /bump do DISBOARD (bot oficial) para creditar quest de apoio
  if (message.author?.id === DISBOARD_BOT_ID) {
    const bumperId = message.interaction?.user?.id || message.interactionMetadata?.user?.id;
    if (bumperId) {
      recordQuestAction(message.guildId, bumperId, 'support');
    }
    return;
  }

  if (message.author?.bot) return;

  // 1) Histograma real + quest de chat
  recordChatMessage(message.guildId, message.author.id, message.content);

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

  // 3) Aviso recorrente de quests em horário de movimento (apaga em 5 min)
  await maybeSendRecurringQuestNotice(message.client, message.guildId).catch(() => null);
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

  return {
    christmas: { ...state.christmas, participantsList: participants },
    newYear: state.newYear,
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
 */
function buildChristmasAnnouncementEmbed(cfg = defaultGuildState().christmas) {
  const E = HOLIDAY_EMOJIS;
  const roleText = cfg.uniqueRoleId ? `<@&${cfg.uniqueRoleId}>` : '**✦ Estrela de Natal 2026** *(cargo único exclusivo)*';
  return new EmbedBuilder()
    .setColor(0xe60067)
    .setTitle(`${E.pinkTree} ${cfg.title || 'Passaporte de Natal da Cringelândia'}`)
    .setDescription(
      [
        `${E.sleigh} Tsc... achou mesmo que eu ia deixar dezembro passar em branco? Até parece. Preparei o **Passaporte de Natal** pra quem realmente vive a Cringelândia — sem spam chato e no seu ritmo! ${E.festiveSnowman}`,
        '',
        `### ${E.gifts} Quests Diárias (+1 Cupom cada · teto \`${cfg.dailyCap}/dia\`)`,
        `${E.candyCane} **Conversar no chat** — \`5\` mensagens reais no dia (\`+1\` cupom)`,
        `${E.snowglobe} **Ritual diário** — usar \`/py-daily\` ou \`/py-tarot\` (\`+1\` cupom)`,
        `${E.pinkSparkles} **Apoiar a Cringelândia** — usar \`/bump\` ou \`/py-votar\` (\`+1\` cupom)`,
        '',
        `### ${E.purpleGift} Premiação Exclusiva`,
        `${E.pinkStars} **1º Lugar (Sorteio Principal):** **1x Gift Card de R$ 25,00** + ${roleText}`,
        `${E.pinkRibbon} **Meta de \`${cfg.minCoupons}\` cupons:** Insígnia comemorativa **${cfg.badgeLabel || '🎄 Natal 2026'}** garantida para todos que completarem`,
        '',
        `> ${E.snowman} Completou \`${cfg.minCoupons}\` cupons? Já está dentro! A cada \`${cfg.extraTicketEvery}\` cupons extras você ganha \`+1\` bilhete (máx. \`${cfg.maxTickets}\` bilhetes).`,
        '',
        `-# ${E.gingerbread} Período: \`${cfg.startDate}\` até \`${cfg.endDate}\` · Consulte seu saldo com \`/py-natal\``,
      ].join('\n')
    )
    .setFooter({ text: 'Pyxie • Especial de Natal da Cringelândia 2026' });
}

function buildDailyQuestsNoticeEmbed(cfg = defaultGuildState().christmas) {
  const E = HOLIDAY_EMOJIS;
  return new EmbedBuilder()
    .setColor(0xe60067)
    .setTitle(`${E.pinkTree} Quests Diárias de Natal (+1 Cupom!)`)
    .setDescription(
      [
        `${E.sleigh} Ei, aproveita que o chat tá animado e já garante seus cupons de hoje pro sorteio de **1x Gift Card de R$ 25,00** + cargo único! ${E.pinkSparkles}`,
        '',
        `${E.candyCane} \`5\` mensagens reais no chat → \`+1 cupom\``,
        `${E.snowglobe} \`/py-daily\` ou \`/py-tarot\` → \`+1 cupom\``,
        `${E.gifts} \`/bump\` ou \`/py-votar\` → \`+1 cupom\``,
        '',
        `> ${E.pinkRibbon} Completou \`${cfg.minCoupons}\` cupons? Ganha a insígnia **${cfg.badgeLabel || '🎄 Natal 2026'}** e entra no sorteio! Veja seu saldo com \`/py-natal\`.`,
        '',
        `-# ${E.snowman} Este aviso some sozinho em 5 minutos para manter o chat limpo.`,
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

  if (lang === 'en') {
    return new EmbedBuilder()
      .setColor(0xa855f7)
      .setTitle(`${E.snowglobe} Your Christmas Passport`)
      .setDescription(
        [
          `${E.purpleStars} Look who actually showed up! Here's your progress — don't let it go to your head! ${E.purpleSparkles}`,
          '',
          `### ${E.pinkGift} Current Progress`,
          `${E.candyCane} **Coupons:** \`${coupons}\` · **Giveaway tickets:** \`${tickets}/${cfg.maxTickets}\``,
          `${E.tree} **Badge Goal (\`${cfg.minCoupons}\`):** \`[${bar}]\` \`${progress}/${cfg.minCoupons}\``,
          `${E.purpleRibbon} **Badge:** ${coupons >= cfg.minCoupons ? `Unlocked (**${cfg.badgeLabel || '🎄 Natal 2026'}**)` : `\`${cfg.minCoupons - coupons}\` coupons left`}`,
          '',
          `### ${E.gifts} Today's Quests (\`${daily?.earnedToday || 0}/${cfg.dailyCap}\`)`,
          `${E.candyCane} Chat (\`5\` messages): ${chatDone}`,
          `${E.snowglobe} Daily ritual (\`/py-daily\` or \`/py-tarot\`): ${q.ritual ? '✅' : '⬜'}`,
          `${E.pinkSparkles} Support server (\`/bump\` or \`/py-votar\`): ${q.support ? '✅' : '⬜'}`,
          '',
          `-# ${E.festiveSnowman} Main prize: R$ 25 Gift Card + exclusive unique role`,
        ].join('\n')
      )
      .setFooter({ text: 'Pyxie • Christmas Passport • Cringelândia' });
  }

  return new EmbedBuilder()
    .setColor(0xa855f7)
    .setTitle(`${E.snowglobe} Seu Passaporte de Natal`)
    .setDescription(
      [
        `${E.purpleStars} Olha só, não é que você apareceu mesmo? Toma aí o seu progresso — e não vai se achando! ${E.purpleSparkles}`,
        '',
        `### ${E.pinkGift} Progresso Atual`,
        `${E.candyCane} **Cupons acumulados:** \`${coupons}\` · **Bilhetes no sorteio:** \`${tickets}/${cfg.maxTickets}\``,
        `${E.tree} **Meta da Insígnia (\`${cfg.minCoupons}\`):** \`[${bar}]\` \`${progress}/${cfg.minCoupons}\``,
        `${E.purpleRibbon} **Insígnia:** ${coupons >= cfg.minCoupons ? `Desbloqueada (**${cfg.badgeLabel || '🎄 Natal 2026'}**)` : `Faltam \`${cfg.minCoupons - coupons}\` cupons`}`,
        '',
        `### ${E.gifts} Quests de Hoje (\`${daily?.earnedToday || 0}/${cfg.dailyCap}\`)`,
        `${E.candyCane} Conversar no chat (\`5\` msgs): ${chatDone}`,
        `${E.snowglobe} Ritual diário (\`/py-daily\` ou \`/py-tarot\`): ${q.ritual ? '✅' : '⬜'}`,
        `${E.pinkSparkles} Apoiar o servidor (\`/bump\` ou \`/py-votar\`): ${q.support ? '✅' : '⬜'}`,
        '',
        `-# ${E.festiveSnowman} Prêmio 1º lugar: 1x Gift Card de R$ 25,00 + cargo único exclusivo`,
      ].join('\n')
    )
    .setFooter({ text: 'Pyxie • Passaporte Natalino • Cringelândia' });
}

function buildNewYearContestEmbed(cfg = defaultGuildState().newYear) {
  const E = HOLIDAY_EMOJIS;
  return new EmbedBuilder()
    .setColor(0xec4899)
    .setTitle(`${E.firework} Concurso de Desenho de Ano Novo`)
    .setDescription(
      [
        `${E.shootingStars} Virada de ano chegando e eu quero ver a Cringelândia pelos olhos de vocês! Digital, papel/caderno, pixel art, colagem ou tirinha — **todo traço é bem-vindo**. ${E.pinkStars}`,
        '',
        `### ${E.pinkSparkles} Tema Oficial`,
        `> **"${cfg.theme || 'Como você vê a Cringelândia?'}"**`,
        '',
        `### ${E.gifts} Prêmio Principal & Categorias`,
        `${E.purpleGift} **Prêmio Principal:** **1x Gift Card de R$ 25,00**`,
        `${E.pinkTree} **Escolha da Comunidade** — arte mais votada na galeria`,
        `${E.purpleRibbon} **Destaque Criatividade (Staff)** — valoriza ideia, carinho e história (não só técnica!)`,
        `${E.snowglobe} **Sorteio entre Participantes** — toda arte humana válida concorre automaticamente`,
        '',
        `-# ${E.snowman} Apenas arte autoral humana (sem IA) · Envio de \`${cfg.startDate}\` até \`${cfg.endDate}\` · Exposição especial no Museu da Pyxie`,
      ].join('\n')
    )
    .setFooter({ text: 'Pyxie • Festival de Arte de Ano Novo • Cringelândia' });
}

module.exports = {
  HOLIDAY_EMOJIS,
  NOTICE_AUTO_DELETE_MS,
  getGuildState,
  serializeGuildState,
  updateConfig,
  adjustChristmasParticipant,
  drawChristmasWinner,
  addNewYearSubmission,
  updateNewYearSubmission,
  drawNewYearParticipant,
  computeTickets,
  getPeakHours,
  getUserProgress,
  recordQuestAction,
  recordChatMessage,
  shouldSendRecurringNotice,
  maybeSendRecurringQuestNotice,
  onMessageCreate,
  buildChristmasAnnouncementEmbed,
  buildDailyQuestsNoticeEmbed,
  buildChristmasPassportPreviewEmbed,
  buildNewYearContestEmbed,
};
