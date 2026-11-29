/**
 * Integração Sanctum (Roblox) -> Pyxie Devs (#game-updates).
 * Regra inviolável: NO MÁXIMO 1 mensagem por dia calendário (America/Sao_Paulo)
 * para nunca ocorrer spam ou envio acidental repetido.
 *
 * Aceita duas fontes:
 * 1) Webhook autenticado (POST /api/integrations/sanctum/update) com header X-Sanctum-Secret.
 * 2) Poller opcional da API pública da Roblox Games (universeIds) quando SANCTUM_UNIVERSE_ID estiver configurado.
 */
const path = require('node:path');
const { EmbedBuilder } = require('discord.js');
const { readJson, writeJsonAtomic } = require('../utils/atomicJson');

const DEFAULT_PYXIE_DEVS_GUILD_ID = '1564375898851909653';
const DEFAULT_GAME_UPDATES_CHANNEL_ID = '1571906025756299334';
const DEFAULT_SANCTUM_UNIVERSE_ID = '10770601662';
const DEFAULT_UPDATES_PING_ROLE_ID = '1571905996517810236';
const ROBLOX_GAMES_API = 'https://games.roblox.com/v1/games';
const POLL_INTERVAL_MS = 30 * 60 * 1000; // checa a cada 30 min (nunca posta mais de 1x/dia)
const MAX_HISTORY = 30;

let pollTimer = null;

function getStateFilePath() {
  const dir = process.env.PYXIE_DATA_DIR || path.join(__dirname, '../../data');
  return path.join(dir, 'sanctumUpdatesState.json');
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

function defaultState() {
  return {
    enabled: true,
    guildId: process.env.PYXIE_DEVS_GUILD_ID || DEFAULT_PYXIE_DEVS_GUILD_ID,
    channelId: process.env.SANCTUM_UPDATES_CHANNEL_ID || DEFAULT_GAME_UPDATES_CHANNEL_ID,
    universeId: String(process.env.SANCTUM_UNIVERSE_ID || DEFAULT_SANCTUM_UNIVERSE_ID).trim(),
    pingRoleId: String(process.env.SANCTUM_UPDATES_PING_ROLE_ID || DEFAULT_UPDATES_PING_ROLE_ID).trim(),
    lastPostedDay: null,
    lastPostedAt: null,
    lastVersionKey: null,
    lastSeenRobloxUpdated: null,
    history: [],
  };
}

function loadState() {
  const saved = readJson(getStateFilePath(), {});
  return { ...defaultState(), ...(saved && typeof saved === 'object' ? saved : {}) };
}

function saveState(state) {
  writeJsonAtomic(getStateFilePath(), state);
  return state;
}

function updateConfig(patch = {}) {
  const state = loadState();
  if (typeof patch.enabled === 'boolean') state.enabled = patch.enabled;
  if (typeof patch.channelId === 'string' && /^\d{17,20}$/.test(patch.channelId.trim())) {
    state.channelId = patch.channelId.trim();
  }
  if (typeof patch.universeId === 'string') {
    const clean = patch.universeId.trim();
    if (!clean || /^\d{4,20}$/.test(clean)) state.universeId = clean;
  }
  if (typeof patch.pingRoleId === 'string') {
    const clean = patch.pingRoleId.trim();
    if (!clean || /^\d{17,20}$/.test(clean)) state.pingRoleId = clean;
  }
  return saveState(state);
}

function canPostToday(state, now = new Date()) {
  const today = getTodayKey(now);
  return state.lastPostedDay !== today;
}

function buildUpdateEmbed({ title, version, summary, highlights = [], gameUrl, thumbnailUrl, source = 'webhook' }) {
  const safeTitle = String(title || 'Sanctum Obscura — New Update').trim().slice(0, 200);
  const safeVersion = String(version || '').trim().slice(0, 64);
  const safeSummary = String(summary || 'A fresh update just landed in Sanctum on Roblox!').trim().slice(0, 1800);
  const lines = [];
  if (safeVersion) lines.push(`-# Version \`${safeVersion}\``);
  lines.push(safeSummary);
  if (Array.isArray(highlights) && highlights.length) {
    lines.push('');
    lines.push('### ✨ Highlights');
    for (const item of highlights.slice(0, 8)) {
      const text = String(item || '').trim().slice(0, 200);
      if (text) lines.push(`- ${text}`);
    }
  }
  if (gameUrl && /^https:\/\//i.test(gameUrl)) {
    lines.push('');
    lines.push(`🎮 [Play Sanctum on Roblox](${gameUrl})`);
  }

  const embed = new EmbedBuilder()
    .setColor(0xe60067)
    .setTitle(`🛠️ ${safeTitle}`)
    .setDescription(lines.join('\n'))
    .setFooter({ text: `Pyxie Devs • Sanctum Auto-Sync (${source}) • max 1 update/day` })
    .setTimestamp();

  if (thumbnailUrl && /^https:\/\//i.test(thumbnailUrl)) {
    embed.setThumbnail(thumbnailUrl);
  }
  return embed;
}

/**
 * Publica um update do Sanctum no canal #game-updates do Pyxie Devs,
 * aplicando a trava rígida de 1 mensagem por dia e deduplicação por versão.
 */
async function publishSanctumUpdate(payload = {}, { client, now = new Date(), source = 'webhook' } = {}) {
  const state = loadState();
  if (!state.enabled) {
    return { ok: false, reason: 'disabled' };
  }

  const today = getTodayKey(now);
  if (!canPostToday(state, now)) {
    return { ok: false, reason: 'daily_cap_reached', lastPostedDay: state.lastPostedDay, today };
  }

  const versionKey = String(payload.versionKey || payload.version || payload.updatedIso || payload.title || '').trim();
  if (versionKey && state.lastVersionKey === versionKey) {
    return { ok: false, reason: 'duplicate_version', versionKey };
  }

  if (!client || !client.channels) {
    return { ok: false, reason: 'bot_unavailable' };
  }

  const channel = await client.channels.fetch(state.channelId).catch(() => null);
  if (!channel || typeof channel.send !== 'function') {
    return { ok: false, reason: 'channel_not_found', channelId: state.channelId };
  }

  const embed = buildUpdateEmbed({ ...payload, source });
  const content = state.pingRoleId ? `<@&${state.pingRoleId}>` : undefined;
  const allowedMentions = state.pingRoleId ? { roles: [state.pingRoleId] } : { parse: [] };

  const sent = await channel.send({ content, embeds: [embed], allowedMentions });

  state.lastPostedDay = today;
  state.lastPostedAt = now.toISOString();
  if (versionKey) state.lastVersionKey = versionKey;
  if (payload.updatedIso) state.lastSeenRobloxUpdated = String(payload.updatedIso);
  state.history = [
    {
      at: now.toISOString(),
      day: today,
      source,
      version: String(payload.version || '').slice(0, 64),
      title: String(payload.title || 'Sanctum Update').slice(0, 140),
      messageId: sent?.id || null,
    },
    ...(Array.isArray(state.history) ? state.history : []),
  ].slice(0, MAX_HISTORY);

  saveState(state);
  return { ok: true, messageId: sent?.id || null, day: today, channelId: state.channelId };
}

/**
 * Consulta a API pública da Roblox Games (universeId) e dispara o update
 * apenas se o timestamp `updated` mudou E ainda não postamos hoje.
 */
async function pollRobloxUniverse({ client, fetchImpl = fetch, now = new Date() } = {}) {
  const state = loadState();
  if (!state.enabled || !state.universeId) return { ok: false, reason: 'not_configured' };
  if (!canPostToday(state, now)) return { ok: false, reason: 'daily_cap_reached' };

  try {
    const res = await fetchImpl(`${ROBLOX_GAMES_API}?universeIds=${encodeURIComponent(state.universeId)}`);
    if (!res.ok) return { ok: false, reason: `roblox_http_${res.status}` };
    const json = await res.json();
    const game = Array.isArray(json?.data) ? json.data[0] : null;
    if (!game || !game.id || !game.updated || String(game.updated).startsWith('0001-') || game.isContentRestricted) {
      return { ok: false, reason: 'experience_private_or_unavailable' };
    }

    const updatedIso = String(game.updated);
    // Primeira leitura: apenas memoriza o estado atual para não postar um update antigo no boot.
    if (!state.lastSeenRobloxUpdated) {
      state.lastSeenRobloxUpdated = updatedIso;
      saveState(state);
      return { ok: true, initialized: true, updatedIso };
    }

    if (state.lastSeenRobloxUpdated === updatedIso) {
      return { ok: false, reason: 'no_change', updatedIso };
    }

    const gameUrl = game.rootPlaceId ? `https://www.roblox.com/games/${game.rootPlaceId}` : '';
    return publishSanctumUpdate(
      {
        title: `${game.name || 'Sanctum'} — Roblox Update Live`,
        version: updatedIso.slice(0, 10),
        versionKey: `roblox:${updatedIso}`,
        updatedIso,
        summary: `A new build of **${game.name || 'Sanctum'}** was published on Roblox!\nJump in and let us know what you think in <#1571906035428401194>.`,
        gameUrl,
      },
      { client, now, source: 'roblox-poller' }
    );
  } catch (err) {
    return { ok: false, reason: 'fetch_error', error: err.message };
  }
}

function startSanctumPoller(client) {
  if (pollTimer) clearInterval(pollTimer);
  const run = () => {
    pollRobloxUniverse({ client }).catch((err) => {
      console.warn('[SanctumSync] Erro no poller:', err.message);
    });
  };
  // Espera 2 minutos após o boot antes da primeira checagem
  setTimeout(run, 2 * 60 * 1000).unref();
  pollTimer = setInterval(run, POLL_INTERVAL_MS);
  pollTimer.unref();
}

function stopSanctumPoller() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

module.exports = {
  loadState,
  updateConfig,
  canPostToday,
  getTodayKey,
  buildUpdateEmbed,
  publishSanctumUpdate,
  pollRobloxUniverse,
  startSanctumPoller,
  stopSanctumPoller,
  DEFAULT_PYXIE_DEVS_GUILD_ID,
  DEFAULT_GAME_UPDATES_CHANNEL_ID,
};
