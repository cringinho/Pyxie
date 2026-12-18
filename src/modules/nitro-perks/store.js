// Vantagens Nitro: estado e regras puras (testáveis sem Discord).
// Estado em data/cringelandia/nitroPerks.json (PYXIE_DATA_DIR respeitado).
const fs = require('node:fs');
const path = require('node:path');
const { dataPath } = require('../../utils/dataDir');

const MAX_FRIENDS = 3;
const INVITE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_ICON_BYTES = 256 * 1024;

const DEFAULT_DM_TEXT = [
  'oi! tu deu boost na Cringelândia, então ganhou um cargo só teu. 💜 (a moderação também tem esse direito, mesmo sem boost.)',
  '',
  '**Como criar:** usa `/py-nitro cargo` e escolhe o nome, a cor (código tipo `#E60067`) e um ícone. Pronto, o cargo aparece no teu nome, acima das cores, e libera GIF, imagem e mensagem de voz nos canais públicos.',
  '',
  '**Compartilhar:** teu cargo vale pra até 3 amigos. No canal de comandos, usa `/py-nitro convidar` marcando a pessoa; ela clica em Aceitar e ganha o mesmo cargo.',
  '',
  '**Uma regra só:** cada pessoa usa um cargo desses por vez — ou o próprio, ou o de um amigo.',
  '',
  'Se o boost sair do servidor e tu não for da equipe, o cargo é apagado sozinho (do teu nome e do dos amigos). Quem é ADM/MOD mantém o cargo enquanto estiver na equipe. Obrigada por manter a casa de pé, não acostuma comigo agradecendo.',
].join('\n');

const DEFAULT_WARNING_TEXT = [
  'passando pra avisar, sem drama: faz quase um mês do teu boost na Cringelândia.',
  'O Discord não me conta a data exata em que ele renova, então o aviso é pelo aniversário mensal. Se o boost não continuar e tu não for da equipe, teu cargo personalizado sai sozinho — do teu nome e do nome dos amigos que tu convidou. Se tu for ADM/MOD, o cargo continua enquanto tu estiver na equipe.',
  'Se continuar, não precisa fazer nada. 💜',
].join('\n');

// Cargos da equipe com o mesmo direito de booster (ADM e MOD da Cringelândia,
// conferidos na API em 18/12/2026). Editável no dashboard.
const DEFAULT_STAFF_ROLE_IDS = ['1453891995914207363', '1460485794396377209'];

const DEFAULT_CONFIG = {
  enabled: true,
  staffRoleIds: [...DEFAULT_STAFF_ROLE_IDS],
  // chati, mídia, memes, artes
  channelIds: ['1453890870288973825', '1453890870288973826', '1455034955011854477', '1461922359349870815'],
  commandsChannelId: '1461937135421489373', // 🤖┃cmds
  dmText: DEFAULT_DM_TEXT,
  warningText: DEFAULT_WARNING_TEXT,
};

function stateFile() {
  return process.env.NITRO_PERKS_PATH || dataPath('cringelandia', 'nitroPerks.json');
}

function emptyState() {
  return { config: { ...DEFAULT_CONFIG }, roles: {}, invites: {}, boosts: {}, log: [] };
}

function normalize(raw) {
  const s = emptyState();
  if (!raw || typeof raw !== 'object') return s;
  if (raw.config && typeof raw.config === 'object') {
    s.config = {
      enabled: raw.config.enabled !== false,
      channelIds: Array.isArray(raw.config.channelIds) ? raw.config.channelIds.map(String).filter((id) => /^\d{17,20}$/.test(id)) : [...DEFAULT_CONFIG.channelIds],
      commandsChannelId: /^\d{17,20}$/.test(String(raw.config.commandsChannelId || '')) ? String(raw.config.commandsChannelId) : DEFAULT_CONFIG.commandsChannelId,
      // Ausente = padrão ADM/MOD; lista vazia explícita = ninguém da equipe (respeita o dashboard).
      staffRoleIds: Array.isArray(raw.config.staffRoleIds)
        ? [...new Set(raw.config.staffRoleIds.map(String).filter((id) => /^\d{17,20}$/.test(id)))].slice(0, 10)
        : [...DEFAULT_STAFF_ROLE_IDS],
      dmText: typeof raw.config.dmText === 'string' && raw.config.dmText.trim() ? raw.config.dmText.slice(0, 1900) : DEFAULT_DM_TEXT,
      warningText: typeof raw.config.warningText === 'string' && raw.config.warningText.trim() ? raw.config.warningText.slice(0, 1900) : DEFAULT_WARNING_TEXT,
    };
  }
  if (raw.roles && typeof raw.roles === 'object') {
    for (const [ownerId, r] of Object.entries(raw.roles)) {
      if (!r || !r.roleId) continue;
      s.roles[ownerId] = {
        roleId: String(r.roleId),
        name: String(r.name || '').slice(0, 32),
        color: parseHex(r.color) || '#E60067',
        icon: r.icon ? String(r.icon).slice(0, 512) : null,
        ownerName: String(r.ownerName || '').slice(0, 60),
        friends: Array.isArray(r.friends) ? [...new Set(r.friends.map(String))].slice(0, MAX_FRIENDS) : [],
        via: ['boost', 'staff', 'boost+staff'].includes(r.via) ? r.via : null,
        createdAt: Number(r.createdAt) || 0,
        updatedAt: Number(r.updatedAt) || 0,
      };
    }
  }
  if (raw.invites && typeof raw.invites === 'object') {
    for (const [id, inv] of Object.entries(raw.invites)) {
      if (!inv || !inv.ownerId || !inv.guestId) continue;
      s.invites[id] = {
        ownerId: String(inv.ownerId),
        guestId: String(inv.guestId),
        expiresAt: Number(inv.expiresAt) || 0,
        channelId: inv.channelId ? String(inv.channelId) : null,
        messageId: inv.messageId ? String(inv.messageId) : null,
      };
    }
  }
  if (raw.boosts && typeof raw.boosts === 'object') {
    for (const [userId, b] of Object.entries(raw.boosts)) {
      if (!b) continue;
      s.boosts[userId] = { since: Number(b.since) || 0, warnedCycle: b.warnedCycle ? String(b.warnedCycle) : null };
    }
  }
  if (Array.isArray(raw.log)) s.log = raw.log.slice(-200);
  return s;
}

function load() {
  try {
    return normalize(JSON.parse(fs.readFileSync(stateFile(), 'utf8')));
  } catch (_) {
    return emptyState();
  }
}

function save(state) {
  const file = stateFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`;
  fs.writeFileSync(tmp, JSON.stringify(normalize(state), null, 2), 'utf8');
  fs.renameSync(tmp, file);
  return normalize(state);
}

function addLog(state, action, detail) {
  state.log = [...(state.log || []), { at: Date.now(), action, detail: String(detail || '').slice(0, 200) }].slice(-200);
}

// ---------- regras puras ----------
function parseHex(input) {
  const m = String(input || '').trim().match(/^#?([0-9a-fA-F]{6})$/);
  return m ? `#${m[1].toUpperCase()}` : null;
}

const FORBIDDEN = ['admin', 'adm', 'mod', 'moderador', 'moderadora', 'staff', 'dono', 'dona', 'owner', 'pyxie', 'cringinho', 'everyone', 'here', 'suporte', 'oficial'];
const SLURS = ['puta', 'caralho', 'merda', 'foda', 'buceta', 'cuzao', 'viado', 'bicha', 'retardado', 'mongol'];

function normalizeName(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Termos longos também valem como prefixo (moderadorx, staffzinha, putaria);
// os curtos (adm, mod, dono) só como palavra inteira, pra não barrar nome inocente.
const PREFIX_TERMS = [...FORBIDDEN.filter((w) => w.length >= 5), ...SLURS];
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' };
const unleet = (w) => w.replace(/[013457]/g, (c) => LEET[c]);

// staffNames: nomes de cargos existentes que a pessoa não pode imitar.
function validateRoleName(name, staffNames = []) {
  const clean = String(name || '').trim();
  if (clean.length < 2 || clean.length > 32) return { ok: false, reason: 'length' };
  if (/[@#:]/.test(clean)) return { ok: false, reason: 'chars' };
  const norm = normalizeName(clean);
  const words = norm.split(' ').filter(Boolean).map(unleet);
  const joined = words.every((w) => w.length === 1) ? [words.join('')] : [];
  const blocked = (w) => FORBIDDEN.includes(w) || SLURS.includes(w) || PREFIX_TERMS.some((t) => w.startsWith(t));
  if ([...words, ...joined].some(blocked)) return { ok: false, reason: 'forbidden' };
  const staffNorm = staffNames.map(normalizeName).filter(Boolean);
  if (staffNorm.some((s) => norm === s || ` ${norm} `.includes(` ${s} `))) return { ok: false, reason: 'staff' };
  return { ok: true, name: clean };
}

// Ícone por emoji: um emoji só (grafema único com pictográfico), não texto solto.
function validateEmojiIcon(icon) {
  const s = String(icon || '').trim();
  if (!s || s.length > 16) return { ok: false, reason: 'emoji' };
  let graphemes;
  try {
    graphemes = [...new Intl.Segmenter('pt-BR', { granularity: 'grapheme' }).segment(s)].length;
  } catch (_) {
    graphemes = [...s].length;
  }
  if (graphemes !== 1) return { ok: false, reason: 'emoji' };
  if (!/\p{Extended_Pictographic}|\p{Regional_Indicator}|[#*0-9]\uFE0F?\u20E3/u.test(s)) return { ok: false, reason: 'emoji' };
  return { ok: true, icon: s };
}

function validateIconMeta({ size, width, height, contentType } = {}) {
  if (!size || size > MAX_ICON_BYTES) return { ok: false, reason: 'size' };
  if (contentType && !/^image\/(png|jpe?g|webp)$/.test(contentType)) return { ok: false, reason: 'type' };
  if (width && height && width !== height) return { ok: false, reason: 'square' };
  return { ok: true };
}

// Elegibilidade: boost ativo OU cargo da equipe (ADM/MOD por padrão).
// Aceita membro do discord.js (roles.cache.has), lista/Set de IDs ou o
// formato cru da API REST (roles: [ids], premium_since) usado no dashboard.
function memberRoleIds(member) {
  if (!member) return [];
  const roles = member.roles;
  if (Array.isArray(roles)) return roles.map(String);
  if (roles instanceof Set) return [...roles].map(String);
  const cache = roles?.cache;
  if (cache) {
    if (typeof cache.keys === 'function') {
      try { return [...cache.keys()].map(String); } catch (_) { /* cai pro has */ }
    }
    if (typeof cache.has === 'function') return null; // só dá pra testar ID a ID
  }
  return [];
}

function hasStaffRole(member, config = DEFAULT_CONFIG) {
  const staffIds = Array.isArray(config?.staffRoleIds) ? config.staffRoleIds.map(String) : DEFAULT_STAFF_ROLE_IDS;
  if (!staffIds.length || !member) return false;
  const ids = memberRoleIds(member);
  if (ids) return staffIds.some((id) => ids.includes(id));
  const cache = member.roles?.cache;
  return staffIds.some((id) => cache?.has?.(id));
}

function eligibility(member, config = DEFAULT_CONFIG) {
  const booster = Boolean(member?.premiumSince || member?.premium_since);
  const staff = hasStaffRole(member, config);
  return { eligible: booster || staff, booster, staff, via: booster && staff ? 'boost+staff' : booster ? 'boost' : staff ? 'staff' : null };
}

// Quem é dono ou amigo de qual cargo. Retorna { ownerId, role, own } ou null.
function roleOfUser(state, userId) {
  if (state.roles[userId]) return { ownerId: userId, role: state.roles[userId], own: true };
  for (const [ownerId, role] of Object.entries(state.roles)) {
    if (role.friends.includes(userId)) return { ownerId, role, own: false };
  }
  return null;
}

function canInvite(state, ownerId, guestId, now = Date.now()) {
  const role = state.roles[ownerId];
  if (!role) return { ok: false, reason: 'no_role' };
  if (ownerId === guestId) return { ok: false, reason: 'self' };
  if (role.friends.includes(guestId)) return { ok: false, reason: 'already_friend' };
  const pending = Object.values(state.invites).filter((i) => i.ownerId === ownerId && i.expiresAt > now);
  if (pending.some((i) => i.guestId === guestId)) return { ok: false, reason: 'already_invited' };
  if (role.friends.length + pending.length >= MAX_FRIENDS) return { ok: false, reason: 'full' };
  if (roleOfUser(state, guestId)) return { ok: false, reason: 'guest_has_role' };
  return { ok: true };
}

function canAccept(state, invite, userId, now = Date.now()) {
  if (!invite) return { ok: false, reason: 'not_found' };
  if (invite.guestId !== userId) return { ok: false, reason: 'not_guest' };
  if (invite.expiresAt <= now) return { ok: false, reason: 'expired' };
  const role = state.roles[invite.ownerId];
  if (!role) return { ok: false, reason: 'no_role' };
  if (role.friends.length >= MAX_FRIENDS) return { ok: false, reason: 'full' };
  if (roleOfUser(state, userId)) return { ok: false, reason: 'guest_has_role' };
  return { ok: true };
}

// Aniversário mensal do boost: próximo ciclo a partir de `since`.
function nextAnniversary(since, now = Date.now()) {
  const start = new Date(since);
  if (Number.isNaN(start.getTime())) return null;
  // Avança mês a mês até passar de `now` (no máximo ~10 anos de ciclos).
  // Dia 29-31 é preso ao último dia do mês alvo (31/jan -> 28/fev, não 03/mar).
  for (let i = 0; i < 120; i += 1) {
    const month = start.getMonth() + i + 1;
    const lastDay = new Date(start.getFullYear(), month + 1, 0).getDate();
    const d = new Date(start);
    d.setDate(1);
    d.setMonth(month);
    d.setDate(Math.min(start.getDate(), lastDay));
    if (d.getTime() > now) return d.getTime();
  }
  return null;
}

// Deve avisar? 3 dias antes do aniversário mensal, uma vez por ciclo.
function warningDue(since, warnedCycle, now = Date.now()) {
  const anniversary = nextAnniversary(since, now);
  if (!anniversary) return { due: false };
  const cycle = new Date(anniversary).toISOString().slice(0, 10);
  const warnAt = anniversary - 3 * 24 * 60 * 60 * 1000;
  if (now < warnAt) return { due: false, cycle, warnAt, anniversary };
  if (warnedCycle === cycle) return { due: false, cycle, warnAt, anniversary, already: true };
  return { due: true, cycle, warnAt, anniversary };
}

function pruneExpiredInvites(state, now = Date.now()) {
  let removed = 0;
  for (const [id, inv] of Object.entries(state.invites)) {
    if (inv.expiresAt <= now) {
      delete state.invites[id];
      removed += 1;
    }
  }
  return removed;
}

module.exports = {
  MAX_FRIENDS,
  INVITE_TTL_MS,
  MAX_ICON_BYTES,
  DEFAULT_CONFIG,
  DEFAULT_STAFF_ROLE_IDS,
  DEFAULT_DM_TEXT,
  DEFAULT_WARNING_TEXT,
  stateFile,
  emptyState,
  normalize,
  load,
  save,
  addLog,
  parseHex,
  validateRoleName,
  validateEmojiIcon,
  validateIconMeta,
  memberRoleIds,
  hasStaffRole,
  eligibility,
  roleOfUser,
  canInvite,
  canAccept,
  nextAnniversary,
  warningDue,
  pruneExpiredInvites,
};
