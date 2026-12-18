// Vantagens Nitro: operações no Discord (cargo, convites, boost, avisos).
const crypto = require('node:crypto');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const store = require('./store');
const { CRINGELANDIA_GUILD_ID } = require('../../config/scopes');

const EPHEMERAL = 64;
const PERMS = {
  EmbedLinks: true,
  AttachFiles: true,
  SendVoiceMessages: true,
};

let client = null;
function init(c) {
  client = c || null;
}

function guild() {
  return client?.guilds?.cache?.get(CRINGELANDIA_GUILD_ID) || null;
}

function boosterRole(g) {
  return g.roles.cache.find((r) => r.managed && r.tags?.premiumSubscriberRole) || null;
}

function staffRoleNames(g) {
  return g.roles.cache
    .filter((r) => !r.managed && (r.permissions.has(PermissionFlagsBits.ManageMessages) || r.permissions.has(PermissionFlagsBits.Administrator) || r.permissions.has(PermissionFlagsBits.ManageRoles)))
    .map((r) => r.name);
}

// Posição: acima das cores, logo abaixo do cargo de booster.
async function placeRole(g, role) {
  const booster = boosterRole(g);
  if (!booster) return false;
  const target = Math.max(1, booster.position - 1);
  if (role.position === target) return true;
  await role.setPosition(target, 'Pyxie: cargo Nitro acima das cores').catch(() => null);
  return role.position >= target - 1;
}

async function applyOverwrites(g, role, channelIds) {
  const done = [];
  for (const channelId of channelIds) {
    const ch = g.channels.cache.get(channelId);
    if (!ch || !ch.permissionOverwrites) continue;
    const ok = await ch.permissionOverwrites
      .edit(role, PERMS, { reason: 'Pyxie: vantagens Nitro (GIF, imagem e áudio)' })
      .then(() => true)
      .catch(() => false);
    if (ok) done.push(channelId);
  }
  return done;
}

async function removeOverwrites(g, roleId, channelIds) {
  for (const channelId of channelIds) {
    const ch = g.channels.cache.get(channelId);
    if (!ch?.permissionOverwrites) continue;
    await ch.permissionOverwrites.delete(roleId, 'Pyxie: cargo Nitro removido').catch(() => null);
  }
}

// Ícone de cargo exige servidor nível 2; no nível 1 guardamos e avisamos sem quebrar.
async function applyIcon(g, role, icon) {
  if (!icon) return { applied: false, reason: 'none' };
  if ((g.premiumTier || 0) < 2) return { applied: false, reason: 'tier' };
  try {
    if (/^https?:\/\//.test(icon)) await role.setIcon(icon, 'Pyxie: ícone do cargo Nitro');
    else await role.setUnicodeEmoji(icon, 'Pyxie: ícone do cargo Nitro');
    return { applied: true };
  } catch (_) {
    return { applied: false, reason: 'error' };
  }
}

async function createOrEditRole(member, { name, color, icon }) {
  const g = member.guild;
  const state = store.load();
  if (!state.config.enabled) return { ok: false, reason: 'disabled' };
  if (!member.premiumSince) return { ok: false, reason: 'not_booster' };
  const current = store.roleOfUser(state, member.id);
  if (current && !current.own) return { ok: false, reason: 'using_friend_role' };

  const existing = current?.role || null;
  const finalName = name || existing?.name;
  const finalColor = color || existing?.color;
  if (!finalName || !finalColor) return { ok: false, reason: 'missing' };
  const nameCheck = store.validateRoleName(finalName, staffRoleNames(g));
  if (!nameCheck.ok) return { ok: false, reason: `name_${nameCheck.reason}` };
  const hex = store.parseHex(finalColor);
  if (!hex) return { ok: false, reason: 'hex' };

  let role = existing ? g.roles.cache.get(existing.roleId) : null;
  if (role) {
    await role.edit({ name: nameCheck.name, color: hex, mentionable: false, hoist: false }, 'Pyxie: cargo Nitro editado');
  } else {
    role = await g.roles.create({
      name: nameCheck.name,
      color: hex,
      mentionable: false,
      hoist: false,
      permissions: [],
      reason: 'Pyxie: cargo personalizado de booster',
    });
  }
  await placeRole(g, role);
  const channels = await applyOverwrites(g, role, state.config.channelIds);
  const iconResult = await applyIcon(g, role, icon || existing?.icon || null);
  if (!member.roles.cache.has(role.id)) await member.roles.add(role.id, 'Pyxie: cargo Nitro do booster').catch(() => null);

  state.roles[member.id] = {
    roleId: role.id,
    name: nameCheck.name,
    color: hex,
    icon: icon || existing?.icon || null,
    ownerName: member.displayName || member.user.username,
    friends: existing?.friends || [],
    createdAt: existing?.createdAt || Date.now(),
    updatedAt: Date.now(),
  };
  state.boosts[member.id] = { since: member.premiumSinceTimestamp || Date.now(), warnedCycle: state.boosts[member.id]?.warnedCycle || null };
  store.addLog(state, existing ? 'edit' : 'create', `${member.id} ${role.id} ${nameCheck.name}`);
  store.save(state);
  return { ok: true, role, created: !existing, channels, iconResult };
}

// Remove o próprio cargo (dono) ou sai do cargo compartilhado (amigo).
async function removeOrLeave(member) {
  const g = member.guild;
  const state = store.load();
  const current = store.roleOfUser(state, member.id);
  if (!current) return { ok: false, reason: 'none' };
  if (!current.own) {
    await member.roles.remove(current.role.roleId, 'Pyxie: saiu do cargo Nitro compartilhado').catch(() => null);
    state.roles[current.ownerId].friends = state.roles[current.ownerId].friends.filter((id) => id !== member.id);
    store.addLog(state, 'leave', `${member.id} saiu de ${current.role.roleId}`);
    store.save(state);
    return { ok: true, left: true, ownerId: current.ownerId };
  }
  await deleteRoleEverywhere(g, state, member.id, 'dono removeu');
  store.save(state);
  return { ok: true, deleted: true };
}

async function deleteRoleEverywhere(g, state, ownerId, why) {
  const entry = state.roles[ownerId];
  if (!entry) return false;
  await removeOverwrites(g, entry.roleId, state.config.channelIds);
  const role = g.roles.cache.get(entry.roleId);
  if (role) await role.delete(`Pyxie: cargo Nitro apagado (${why})`).catch(() => null);
  for (const [id, inv] of Object.entries(state.invites)) {
    if (inv.ownerId === ownerId) delete state.invites[id];
  }
  delete state.roles[ownerId];
  store.addLog(state, 'delete', `${ownerId} ${entry.roleId} ${why}`);
  return true;
}

async function inviteFriend(member, guest, channelId) {
  const state = store.load();
  if (!state.config.enabled) return { ok: false, reason: 'disabled' };
  if (channelId !== state.config.commandsChannelId) return { ok: false, reason: 'wrong_channel', commandsChannelId: state.config.commandsChannelId };
  if (!member.premiumSince) return { ok: false, reason: 'not_booster' };
  if (guest.user.bot) return { ok: false, reason: 'bot' };
  const check = store.canInvite(state, member.id, guest.id);
  if (!check.ok) return check;
  const id = crypto.randomBytes(6).toString('hex');
  state.invites[id] = { ownerId: member.id, guestId: guest.id, expiresAt: Date.now() + store.INVITE_TTL_MS, channelId, messageId: null };
  store.addLog(state, 'invite', `${member.id} -> ${guest.id}`);
  store.save(state);
  return { ok: true, inviteId: id, role: state.roles[member.id] };
}

function inviteComponents(inviteId) {
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`nitro:accept:${inviteId}`).setLabel('Aceitar').setEmoji('💜').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(`nitro:decline:${inviteId}`).setLabel('Recusar').setStyle(ButtonStyle.Secondary)
    ),
  ];
}

async function handleButton(interaction) {
  const parts = String(interaction.customId || '').split(':');
  if (parts[0] !== 'nitro' || !['accept', 'decline'].includes(parts[1])) return false;
  const inviteId = parts[2];
  const state = store.load();
  const invite = state.invites[inviteId];
  if (parts[1] === 'decline') {
    if (invite && invite.guestId === interaction.user.id) {
      delete state.invites[inviteId];
      store.addLog(state, 'decline', `${interaction.user.id}`);
      store.save(state);
      await interaction.update({ content: 'convite recusado, sem mágoa. 💜', components: [] }).catch(() => null);
    } else {
      await interaction.reply({ content: 'esse convite não é pra ti, criatura.', flags: EPHEMERAL }).catch(() => null);
    }
    return true;
  }
  const check = store.canAccept(state, invite, interaction.user.id);
  if (!check.ok) {
    const msgs = {
      not_found: 'esse convite não existe mais.',
      not_guest: 'esse convite não é pra ti, criatura.',
      expired: 'esse convite venceu (valia 24h). pede outro.',
      no_role: 'o cargo desse convite não existe mais.',
      full: 'esse cargo já está com 3 amigos, lotou.',
      guest_has_role: 'tu já usa um cargo Nitro (o teu ou o de outro amigo). um por vez, lembra? sai do atual com `/py-nitro cargo` → remover e tenta de novo.',
    };
    await interaction.reply({ content: msgs[check.reason] || 'não deu, tenta de novo.', flags: EPHEMERAL }).catch(() => null);
    return true;
  }
  const entry = state.roles[invite.ownerId];
  const role = interaction.guild.roles.cache.get(entry.roleId);
  if (!role) {
    await interaction.reply({ content: 'o cargo sumiu do servidor, fala com a staff.', flags: EPHEMERAL }).catch(() => null);
    return true;
  }
  await interaction.member.roles.add(role.id, 'Pyxie: amigo aceitou cargo Nitro compartilhado').catch(() => null);
  entry.friends = [...entry.friends, interaction.user.id].slice(0, store.MAX_FRIENDS);
  delete state.invites[inviteId];
  store.addLog(state, 'accept', `${interaction.user.id} entrou em ${entry.roleId}`);
  store.save(state);
  await interaction
    .update({ content: `pronto! <@${interaction.user.id}> agora usa o cargo **${entry.name}** junto. GIF, imagem e áudio liberados nos canais públicos. 💜`, components: [] })
    .catch(() => null);
  return true;
}

async function revokeFriend(member, guestId) {
  const state = store.load();
  const entry = state.roles[member.id];
  if (!entry) return { ok: false, reason: 'no_role' };
  if (!entry.friends.includes(guestId)) return { ok: false, reason: 'not_friend' };
  const guest = await member.guild.members.fetch(guestId).catch(() => null);
  if (guest) await guest.roles.remove(entry.roleId, 'Pyxie: dono tirou do cargo Nitro').catch(() => null);
  entry.friends = entry.friends.filter((id) => id !== guestId);
  store.addLog(state, 'revoke', `${member.id} tirou ${guestId}`);
  store.save(state);
  return { ok: true };
}

// Boost novo: DM de tutorial. Boost caiu: apaga o cargo (sai do dono e dos amigos).
async function onMemberUpdate(before, after) {
  if (after.guild.id !== CRINGELANDIA_GUILD_ID) return null;
  const state = store.load();
  if (!before.premiumSince && after.premiumSince) {
    state.boosts[after.id] = { since: after.premiumSinceTimestamp || Date.now(), warnedCycle: null };
    store.addLog(state, 'boost_start', after.id);
    store.save(state);
    if (state.config.enabled) {
      await after.send({ content: state.config.dmText }).catch(() => null);
    }
    return 'boost_start';
  }
  if (before.premiumSince && !after.premiumSince) {
    delete state.boosts[after.id];
    const had = await deleteRoleEverywhere(after.guild, state, after.id, 'boost caiu');
    store.addLog(state, 'boost_end', after.id);
    store.save(state);
    return had ? 'boost_end_role_deleted' : 'boost_end';
  }
  return null;
}

// Aviso 3 dias antes do aniversário mensal, uma vez por ciclo.
async function warningTick(now = Date.now()) {
  const g = guild();
  if (!g) return { sent: 0 };
  const state = store.load();
  if (!state.config.enabled) return { sent: 0 };
  let sent = 0;
  let changed = false;
  for (const [userId, boost] of Object.entries(state.boosts)) {
    const member = g.members.cache.get(userId) || (await g.members.fetch(userId).catch(() => null));
    if (!member?.premiumSince) continue;
    const since = member.premiumSinceTimestamp || boost.since;
    const due = store.warningDue(since, boost.warnedCycle, now);
    if (!due.due) continue;
    const ok = await member.send({ content: state.config.warningText }).then(() => true).catch(() => false);
    state.boosts[userId] = { since, warnedCycle: due.cycle };
    changed = true;
    if (ok) sent += 1;
    store.addLog(state, 'warning', `${userId} ciclo ${due.cycle} dm=${ok}`);
  }
  if (changed) store.save(state);
  return { sent };
}

// Limpeza: convites vencidos, cargos órfãos (sumiram ou dono sem boost).
async function cleanupTick() {
  const g = guild();
  if (!g) return { invites: 0, roles: 0 };
  const state = store.load();
  const invites = store.pruneExpiredInvites(state);
  let roles = 0;
  for (const [ownerId, entry] of Object.entries({ ...state.roles })) {
    const role = g.roles.cache.get(entry.roleId);
    const owner = g.members.cache.get(ownerId) || (await g.members.fetch(ownerId).catch(() => null));
    if (!role || !owner || !owner.premiumSince) {
      await deleteRoleEverywhere(g, state, ownerId, !role ? 'cargo sumiu' : 'dono sem boost');
      roles += 1;
    }
  }
  if (invites || roles) store.save(state);
  return { invites, roles };
}

module.exports = {
  init,
  createOrEditRole,
  removeOrLeave,
  inviteFriend,
  inviteComponents,
  handleButton,
  revokeFriend,
  onMemberUpdate,
  warningTick,
  cleanupTick,
  _internals: { boosterRole, staffRoleNames, placeRole, applyOverwrites },
};
