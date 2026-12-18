// Ping de bump da Cringelândia: cargo opt-in marcado na mensagem de recompensa
// e no lembrete de bump, com botões pra entrar/sair. Só na Cringelândia.
// Estado em data/cringelandia/bumpPing.json (ID do cargo, pra não duplicar).
const fs = require('node:fs');
const path = require('node:path');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { CRINGELANDIA_GUILD_ID } = require('../config/scopes');
const { dataPath } = require('../utils/dataDir');

const EPHEMERAL = 64;
// Nome enfeitado no padrão dos vizinhos (ADM/booster/Aliado), cor neutra
// (color 0 = padrão, não rouba a cor de ninguém), sem permissões e
// mentionable=false: quem pinga é a Pyxie, com allowedMentions só neste cargo.
const ROLE_NAME = '🔔 ⋆˚࿔ bump 𝜗𝜚˚⋆';
// Âncoras na seção ---- PINGS (conferidas na API em 18/12/2026):
// ❤️ Acolhedor (pos 39) e 🔔 Amigo da galera (pos 37). O cargo novo entra
// logo abaixo do Amigo da galera.
const ANCHOR_ROLE_ID = '1458557807321415934'; // 🔔 Amigo da galera
const ANCHOR_ROLE_NAME = '🔔 Amigo da galera';
const FALLBACK_ANCHOR_ROLE_ID = '1461925047378645154'; // ❤️ Acolhedor
const JOIN_ID = 'bump-ping:join';
const LEAVE_ID = 'bump-ping:leave';

function stateFile() {
  return process.env.BUMP_PING_PATH || dataPath('cringelandia', 'bumpPing.json');
}

function normalize(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    roleId: /^\d{17,20}$/.test(String(src.roleId || '')) ? String(src.roleId) : '',
    roleName: String(src.roleName || '').slice(0, 100),
    createdAt: Number(src.createdAt) || 0,
    updatedAt: Number(src.updatedAt) || 0,
  };
}

function load() {
  try {
    return normalize(JSON.parse(fs.readFileSync(stateFile(), 'utf8')));
  } catch (_) {
    return normalize({});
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

function components() {
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(JOIN_ID).setLabel('Quero receber ping de bump').setEmoji('🔔').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(LEAVE_ID).setLabel('Não quero mais').setStyle(ButtonStyle.Secondary)
    ),
  ];
}

// Acrescenta os botões a um payload já montado (lembrete), sem mexer no resto.
function withButtons(payload = {}) {
  return { ...payload, components: [...(payload.components || []), ...components()] };
}

function cacheValues(cache) {
  if (!cache) return [];
  if (typeof cache.values === 'function') {
    try {
      return [...cache.values()];
    } catch (_) {
      return [];
    }
  }
  return [];
}

function findRole(guild, predicate) {
  const cache = guild?.roles?.cache;
  if (!cache) return null;
  if (typeof cache.find === 'function') {
    try {
      return cache.find(predicate) || null;
    } catch (_) {
      /* cai pra lista */
    }
  }
  return cacheValues(cache).find(predicate) || null;
}

function anchorRole(guild) {
  return (
    guild?.roles?.cache?.get?.(ANCHOR_ROLE_ID) ||
    findRole(guild, (r) => r.name === ANCHOR_ROLE_NAME) ||
    guild?.roles?.cache?.get?.(FALLBACK_ANCHOR_ROLE_ID) ||
    null
  );
}

// Serializa: recompensa e lembrete ao mesmo tempo não criam dois cargos.
let queue = Promise.resolve();
function withLock(fn) {
  const run = queue.then(fn, fn);
  queue = run.catch(() => null);
  return run;
}

async function ensureRoleLocked(guild) {
  if (!guild || String(guild.id) !== String(CRINGELANDIA_GUILD_ID)) return null;
  if (!guild.roles?.cache?.get || typeof guild.roles.create !== 'function') return null;
  const state = load();

  let role = state.roleId ? guild.roles.cache.get(state.roleId) : null;
  if (!role && state.roleId && typeof guild.roles.fetch === 'function') {
    // Cache frio não é cargo apagado: confirma na API antes de criar outro.
    try {
      role = await guild.roles.fetch(state.roleId);
    } catch (err) {
      if (err?.code !== 10011 && err?.code !== 'discord_10011') return null; // erro transitório: não duplica
      role = null;
    }
  }
  if (!role) role = findRole(guild, (r) => r.name === ROLE_NAME && !r.managed);

  if (!role) {
    role = await guild.roles.create({
      name: ROLE_NAME,
      color: 0,
      hoist: false,
      mentionable: false,
      permissions: [],
      reason: 'Pyxie: cargo de ping de bump (opt-in pelos botões)',
    });
    // Perto dos vizinhos da seção PINGS: logo abaixo do 🔔 Amigo da galera.
    const anchor = anchorRole(guild);
    if (anchor && typeof role.setPosition === 'function' && Number.isFinite(anchor.position)) {
      await role.setPosition(anchor.position, 'Pyxie: ping de bump junto dos cargos de ping').catch(() => null);
    }
    save({ roleId: role.id, roleName: role.name, createdAt: Date.now(), updatedAt: Date.now() });
    return role;
  }

  if (state.roleId !== role.id) {
    save({ roleId: role.id, roleName: role.name, createdAt: state.createdAt || Date.now(), updatedAt: Date.now() });
  }
  return role;
}

function ensureRole(guild) {
  return withLock(() => ensureRoleLocked(guild)).catch((err) => {
    console.error('[BumpPing] garantir cargo:', err);
    return null;
  });
}

async function handleButton(interaction) {
  const customId = String(interaction?.customId || '');
  if (customId !== JOIN_ID && customId !== LEAVE_ID) return false;
  const reply = (content) =>
    interaction.reply({ content, flags: EPHEMERAL, allowedMentions: { parse: [] } }).catch(() => null);
  if (!interaction.guild || String(interaction.guild.id) !== String(CRINGELANDIA_GUILD_ID)) {
    await reply('esse ping é só da Cringelândia, criatura.');
    return true;
  }
  const role = await ensureRole(interaction.guild);
  if (!role) {
    await reply('não consegui achar o cargo de ping agora, tenta de novo em instantes.');
    return true;
  }
  const member = interaction.member;
  const roleIds = Array.isArray(member?.roles) ? member.roles.map(String) : null;
  if (!member || (!roleIds && !member.roles?.cache?.has)) {
    await reply('não consegui confirmar teu cargo agora, tenta de novo em instantes.');
    return true;
  }
  const has = roleIds ? roleIds.includes(role.id) : member.roles.cache.has(role.id);
  const addRole = () =>
    roleIds
      ? interaction.guild.members.addRole({ user: interaction.user.id, role: role.id, reason: 'Pyxie: entrou no ping de bump' })
      : member.roles.add(role.id, 'Pyxie: entrou no ping de bump');
  const removeRole = () =>
    roleIds
      ? interaction.guild.members.removeRole({ user: interaction.user.id, role: role.id, reason: 'Pyxie: saiu do ping de bump' })
      : member.roles.remove(role.id, 'Pyxie: saiu do ping de bump');
  if (customId === JOIN_ID) {
    if (has) {
      await reply('tu já recebe ping de bump. quando liberar, eu te chamo. 🔔');
      return true;
    }
    const ok = await addRole().then(() => true).catch(() => false);
    await reply(ok ? 'pronto! quando o bump liberar, tu recebe o ping. pra sair, é só clicar em “Não quero mais”. 🔔' : 'não consegui te colocar o cargo agora, tenta de novo em instantes.');
    return true;
  }
  if (!has) {
    await reply('tu nem recebe ping de bump, tá tranquilo. se mudar de ideia, clica em “Quero receber ping de bump”.');
    return true;
  }
  const ok = await removeRole().then(() => true).catch(() => false);
  await reply(ok ? 'pronto, sem ping de bump pra ti. se mudar de ideia, é só clicar em “Quero receber ping de bump”. 💜' : 'não consegui tirar o cargo agora, tenta de novo em instantes.');
  return true;
}

module.exports = {
  ROLE_NAME,
  ANCHOR_ROLE_ID,
  ANCHOR_ROLE_NAME,
  JOIN_ID,
  LEAVE_ID,
  stateFile,
  normalize,
  load,
  save,
  components,
  withButtons,
  ensureRole,
  handleButton,
};
