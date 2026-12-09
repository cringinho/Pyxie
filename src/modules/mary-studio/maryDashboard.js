// Regras das telas da lojinha no /dashboard (Lojinha, Ferramentas Robux, Aparência da Pyxie).
// As rotas ficam em src/routes/dashboardRoutes.js e só aceitam servidores com o extra `lojinha`.
const manager = require('./maryStudioManager');
const robloxHelper = require('./utils/robloxHelper');
const templatesCatalog = require('./utils/templatesCatalog');
const convert = require('./studioConvert');
const studioStore = require('../../services/messageStudioStore');
const { getLanguage } = require('../../utils/i18n');
const { tl, fmtNum, fmtBRL } = require('./utils/storeText');

const SNOWFLAKE_RE = /^\d{17,20}$/;
const STATUS = ['online', 'fila', 'offline'];
const FLAGS = ['ticketModule', 'antiLinkModule'];
const MAX_MACROS = 25;
// Suba a versão quando o texto dos termos mudar: quem aceitou a antiga precisa reaceitar.
const STORE_TERMS_VERSION = '2026-10';

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const money = (v, min, max) => Math.min(max, Math.max(min, Math.round((Number(v) || 0) * 100) / 100));

// ---------- Lojinha ----------

function getStore(guildId = null) {
  const cfg = manager.loadConfig(guildId);
  const store = manager.loadStoreData(guildId);
  const termsAcceptedAt = Number(cfg.termsAcceptedAt) || 0;
  const termsVersion = cfg.termsVersion === STORE_TERMS_VERSION ? STORE_TERMS_VERSION : '';
  // Servidor de cliente (fora da zona Mary) só salva depois de aceitar os termos.
  const requiresTerms = !manager.isMary(guildId) && (!termsAcceptedAt || !termsVersion);
  const reviews = Array.isArray(store.reviews) ? store.reviews : [];
  const tickets = Object.values(store.tickets || {});
  return {
    statusLoja: STATUS.includes(cfg.statusLoja) ? cfg.statusLoja : 'online',
    // Nome da loja: cada servidor batiza a sua (antes era "Mary Store" fixo no recibo).
    storeName: String(cfg.storeName || '').slice(0, 60),
    estoqueRobux: Number(cfg.estoqueRobux) || 0,
    preco1k: Number(cfg.preco1k) || 37,
    pixKey: cfg.pixKey || '',
    pixName: cfg.pixName || '',
    pixCity: cfg.pixCity || '',
    channelTickets: cfg.channelTickets || '',
    channelReviews: cfg.channelReviews || '',
    roleClient: cfg.roleClient || '',
    featureFlags: Object.fromEntries(FLAGS.map((k) => [k, Boolean(cfg.featureFlags?.[k])])),
    macros: Array.isArray(cfg.macros) ? cfg.macros : [],
    stats: {
      reviews: reviews.length,
      average: reviews.length ? Number((reviews.reduce((a, r) => a + (Number(r.stars) || 5), 0) / reviews.length).toFixed(1)) : null,
      openTickets: tickets.filter((x) => x && x.status !== 'closed').length,
      giveaways: Object.values(store.giveaways || {}).filter((g) => g && !g.ended).length,
    },
    requiresTerms,
    termsAcceptedAt,
    termsVersion,
    variables: manager.getVariables(cfg, guildId),
  };
}

// channels/roles: listas do servidor (bridge) para recusar IDs de fora.
function saveStore(guildId, body = {}, { channels = [], roles = [], meta = {} } = {}) {
  const cfg = manager.loadConfig(guildId);
  const next = { ...cfg, featureFlags: { ...(cfg.featureFlags || {}) } };

  // Aceite de termos (só para servidores de cliente; a Mary não passa por isso).
  const requiresTerms = !manager.isMary(guildId) && (!Number(cfg.termsAcceptedAt) || cfg.termsVersion !== STORE_TERMS_VERSION);
  if (requiresTerms) {
    if (meta.acceptTerms !== true) return { ok: false, error: 'terms_required' };
    next.termsAcceptedAt = Date.now();
    next.termsAcceptedIp = String(meta.ip || '').slice(0, 60);
    next.termsVersion = STORE_TERMS_VERSION;
  }
  if (body.statusLoja !== undefined) {
    if (!STATUS.includes(body.statusLoja)) return { ok: false, error: 'invalid_status' };
    next.statusLoja = body.statusLoja;
  }
  if (body.estoqueRobux !== undefined) next.estoqueRobux = Math.round(money(body.estoqueRobux, 0, 100000000));
  if (body.storeName !== undefined) next.storeName = str(body.storeName, 60);
  if (body.preco1k !== undefined) next.preco1k = money(body.preco1k, 0, 100000);
  if (body.pixKey !== undefined) next.pixKey = str(body.pixKey, 77);
  if (body.pixName !== undefined) next.pixName = str(body.pixName, 25);
  if (body.pixCity !== undefined) next.pixCity = str(body.pixCity, 15);
  const pick = (key, list, types) => {
    if (body[key] === undefined) return true;
    const id = String(body[key] || '');
    if (id && (!SNOWFLAKE_RE.test(id) || !list.some((x) => x.id === id && (!types || types.includes(x.type))))) return false;
    next[key] = id || null;
    return true;
  };
  if (!pick('channelTickets', channels, [4])) return { ok: false, error: 'invalid_channel' };
  if (!pick('channelReviews', channels, [0, 5])) return { ok: false, error: 'invalid_channel' };
  if (!pick('roleClient', roles)) return { ok: false, error: 'invalid_role' };
  if (body.featureFlags && typeof body.featureFlags === 'object') {
    for (const k of FLAGS) if (body.featureFlags[k] !== undefined) next.featureFlags[k] = Boolean(body.featureFlags[k]);
  }
  if (body.macros !== undefined) {
    if (!Array.isArray(body.macros)) return { ok: false, error: 'invalid_macros' };
    next.macros = body.macros.slice(0, MAX_MACROS).map((m, i) => ({
      id: str(m?.id, 20) || `m${i + 1}`,
      label: str(m?.label, 80),
      text: str(m?.text, 2000),
    })).filter((m) => m.label && m.text);
  }
  manager.saveConfig(next, guildId);
  return { ok: true, store: getStore(guildId) };
}

// ---------- Ferramentas Robux ----------

function calc({ robux, brl } = {}, guildId = null) {
  const rate = Number(manager.loadConfig(guildId).preco1k) || 37;
  if (robux !== undefined && robux !== '') {
    const n = Math.max(0, Math.min(10000000, Math.floor(Number(robux) || 0)));
    return { ok: true, mode: 'robux', robux: n, gamepass: robloxHelper.calcRobuxGamepass(n), price: robloxHelper.calcPriceBRL(n, rate), rate };
  }
  if (brl !== undefined && brl !== '') {
    const v = money(brl, 0, 1000000);
    const n = robloxHelper.calcReverseRobux(v, rate);
    return { ok: true, mode: 'brl', robux: n, gamepass: robloxHelper.calcRobuxGamepass(n), price: v, rate };
  }
  return { ok: false, error: 'missing_amount' };
}

async function inspectGamepass(input) {
  const value = str(input, 300);
  if (!value) return { ok: false, error: 'missing_input' };
  const result = await robloxHelper.fetchRobloxGamepass(value);
  return result.success ? { ok: true, gamepass: result } : { ok: false, error: 'roblox_not_found' };
}

async function inspectUser(username) {
  const value = str(username, 40);
  if (!/^[A-Za-z0-9_]{3,20}$/.test(value)) return { ok: false, error: 'invalid_username' };
  const result = await robloxHelper.fetchRobloxUser(value);
  return result.success ? { ok: true, user: result } : { ok: false, error: 'roblox_not_found' };
}

// Recibo de entrega (vouch) com o botão de avaliação da lojinha.
function buildReceipt({ guildId = null, clientNick, clientRobux, clientPrice, proofImageUrl, notes } = {}) {
  const nick = str(clientNick, 40).replace(/[`@]/g, '');
  const robux = Math.floor(Number(clientRobux) || 0);
  if (!nick || robux <= 0) return { ok: false, error: 'missing_fields' };
  const cfg = manager.loadConfig(guildId);
  // BUG corrigido: loadConfig() sem guildId usava o preço de 1k da Mary em TODOS os servidores.
  const price = Number(clientPrice) > 0 ? money(clientPrice, 0, 1000000) : robloxHelper.calcPriceBRL(robux, Number(cfg.preco1k) || 37);
  const g = guildId ? String(guildId) : 'pt';
  const storeName = String(cfg.storeName || '').trim().slice(0, 60) || tl('defaultName', g);
  const image = str(proofImageUrl, 500);
  const note = str(notes, 300);
  const embed = {
    color: 0x10b981,
    title: tl('receipt.title', g),
    description: [
      tl('receipt.intro', g, { loja: storeName }),
      '',
      `- ${tl('receipt.client', g, { nick })}`,
      `- ${tl('receipt.amount', g, { robux: fmtNum(robux, g) })}`,
      `- ${tl('receipt.price', g, { price: fmtBRL(price) })}`,
      `- ${tl('receipt.status', g)}`,
      ...(note ? ['', `> ${note}`] : []),
      '',
      `-# ${tl('receipt.thanks', g)}`,
    ].join('\n'),
    footer: { text: tl('receipt.footer', g, { loja: storeName }) },
  };
  if (/^https:\/\//.test(image)) embed.image = { url: image };
  return {
    ok: true,
    payload: {
      content: tl('receipt.congrats', g, { nick }),
      embeds: [embed],
      components: [{ type: 1, components: [{ type: 2, style: 3, label: tl('receipt.review', g), emoji: { name: '⭐' }, custom_id: 'mary_btn:review:vouch' }] }],
      allowed_mentions: { parse: [] },
    },
  };
}

async function sendReceipt(guildId, body = {}, { fetchImpl } = {}) {
  const channelId = String(body.channelId || '');
  if (!SNOWFLAKE_RE.test(channelId)) return { ok: false, error: 'invalid_channel' };
  const built = buildReceipt({ ...body, guildId });
  if (!built.ok) return built;
  const channel = await studioStore.discord('GET', `/channels/${channelId}`, null, fetchImpl);
  if (String(channel.guild_id) !== String(guildId)) return { ok: false, error: 'channel_not_in_guild' };
  const sent = await studioStore.discord('POST', `/channels/${channelId}/messages`, built.payload, fetchImpl);
  return { ok: true, messageId: sent.id };
}

async function createGiveaway(guildId, body = {}, { fetchImpl } = {}) {
  const channelId = String(body.channelId || '');
  const prize = str(body.prize, 200);
  if (!SNOWFLAKE_RE.test(channelId)) return { ok: false, error: 'invalid_channel' };
  if (!prize) return { ok: false, error: 'missing_fields' };
  const channel = await studioStore.discord('GET', `/channels/${channelId}`, null, fetchImpl);
  if (String(channel.guild_id) !== String(guildId)) return { ok: false, error: 'channel_not_in_guild' };
  const giveawayHandler = require('./handlers/giveawayHandler');
  if (!giveawayHandler.manager) giveawayHandler.manager = manager;
  const result = await giveawayHandler.createGiveaway(
    {
      guildId,
      channelId,
      prize,
      durationMinutes: Math.min(10080, Math.max(5, Math.floor(Number(body.durationMinutes) || 60))),
      winnersCount: Math.min(10, Math.max(1, Math.floor(Number(body.winnersCount) || 1))),
    },
    { post: (id, payload) => studioStore.discord('POST', `/channels/${id}/messages`, payload, fetchImpl) }
  );
  return { ok: true, giveawayId: result.giveawayId, messageId: result.messageId };
}

// ---------- Aparência da Pyxie no servidor ----------

function getProfile(guildId = null) {
  const cfg = manager.loadConfig(guildId);
  return { nick: cfg.localNick || '', bio: cfg.localBio || '', avatarUrl: cfg.localAvatarUrl || '', bannerUrl: cfg.localBannerUrl || '' };
}

const imageOk = (v) => v === '' || /^https:\/\/\S+$/.test(v);

async function saveProfile(guildId, body = {}) {
  const patch = {};
  if (body.nick !== undefined) patch.nick = str(body.nick, 32);
  if (body.bio !== undefined) patch.bio = str(body.bio, 190);
  for (const [key, field] of [['avatar', 'avatarUrl'], ['banner', 'bannerUrl']]) {
    if (body[field] === undefined) continue;
    const url = str(body[field], 500);
    if (!imageOk(url)) return { ok: false, error: 'invalid_image' };
    patch[key] = url;
  }
  await manager.updateLocalProfile(guildId, patch);
  return { ok: true, profile: getProfile(guildId) };
}

// ---------- Mensagens: modelos, mensagens antigas e "✏️ Editar na Pyxie" ----------

// Os modelos saem no idioma do servidor, que é o idioma das mensagens que vão nascer deles.
function listTemplates(guildId = null) {
  return templatesCatalog.getAllTemplates(getLanguage(guildId ? String(guildId) : 'pt')).map((tpl) => ({ id: tpl.id, name: tpl.name, description: tpl.description, category: tpl.category }));
}

function createFromTemplate(guildId, templateId, { by = null } = {}) {
  const tpl = templatesCatalog.getTemplateById(String(templateId || ''), getLanguage(String(guildId)));
  if (!tpl) return { ok: false, error: 'template_not_found' };
  const base = `mary-${tpl.id.replace(/_/g, '-')}`.slice(0, 34);
  let id = base;
  for (let n = 2; studioStore.getMessage(guildId, id); n += 1) id = `${base}-${n}`;
  const result = studioStore.saveMessage(guildId, convert.fromTemplate(tpl, id), { by });
  return result.ok ? { ok: true, id } : { ok: false, error: 'validation_failed', errors: result.errors };
}

// Leva as mensagens do estúdio antigo (data/marySavedMessages.json) para o estúdio do painel, ligadas às
// mensagens já postadas. O arquivo antigo não é apagado e cada registro só é levado uma vez.
function migrateLegacyMessages(guildId) {
  const legacy = manager.loadMessages();
  const cfg = manager.loadConfig();
  const done = new Set(Array.isArray(cfg.migratedToDashboard) ? cfg.migratedToDashboard : []);
  let migrated = 0;
  for (const record of Object.values(legacy.messages || {})) {
    if (!record?.recordId || done.has(record.recordId)) continue;
    if (record.guildId && String(record.guildId) !== String(guildId)) continue;
    const { doc, sent } = convert.fromLegacyRecord(record);
    if (!studioStore.getMessage(guildId, doc.id)) {
      const result = studioStore.saveMessage(guildId, doc);
      if (!result.ok) {
        console.warn(`[MaryStudio] Mensagem antiga ${record.recordId} não passou na validação do estúdio:`, result.errors);
        continue;
      }
      for (const s of sent) studioStore.recordSent(guildId, doc.id, s);
    }
    done.add(record.recordId);
    migrated += 1;
  }
  if (migrated) manager.saveConfig({ ...manager.loadConfig(), migratedToDashboard: [...done] });
  return migrated;
}

// Mensagem postada pela Pyxie → documento do estúdio (cria uma vez; depois só abre).
function importDiscordMessage(guildId, message) {
  const { doc, lostButtons } = convert.fromDiscordMessage(message);
  if (studioStore.getMessage(guildId, doc.id)) return { ok: true, id: doc.id };
  const existing = studioStore.listMessages(guildId).map((m) => studioStore.getMessage(guildId, m.id)).find((m) => (m?.sent || []).some((s) => s.messageId === message.id));
  if (existing) return { ok: true, id: existing.id };
  if (lostButtons) return { ok: false, error: 'unsupported_buttons' };
  const result = studioStore.saveMessage(guildId, doc);
  if (!result.ok) return { ok: false, error: 'validation_failed' };
  studioStore.recordSent(guildId, doc.id, { channelId: message.channelId, messageId: message.id, webhookId: null, threadId: null, mode: 'classic', sentAt: message.createdTimestamp || Date.now(), by: null });
  return { ok: true, id: doc.id };
}

function dashboardUrl(guildId, section, item = null) {
  const base = (process.env.PANEL_PUBLIC_URL || process.env.PUBLIC_BASE_URL || 'https://pyxie.com.br').replace(/\/+$/, '');
  return `${base}/dashboard#/guild/${guildId}/${section}${item ? `/${item}` : ''}`;
}

module.exports = {
  FLAGS,
  getStore,
  saveStore,
  calc,
  inspectGamepass,
  inspectUser,
  buildReceipt,
  sendReceipt,
  createGiveaway,
  getProfile,
  saveProfile,
  listTemplates,
  createFromTemplate,
  migrateLegacyMessages,
  importDiscordMessage,
  dashboardUrl,
};
