// Vantagens Nitro: operações no Discord (cargo, convites, boost, avisos).
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const store = require('./store');
const { CRINGELANDIA_GUILD_ID } = require('../../config/scopes');
const { dataPath } = require('../../utils/dataDir');

const EPHEMERAL = 64;
const PERMS = {
  EmbedLinks: true,
  AttachFiles: true,
  SendVoiceMessages: true,
};
const PERM_FLAGS = [PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.SendVoiceMessages];

let client = null;
function init(c) {
  client = c || null;
}

// Todas as mutações passam por uma fila: estado é load -> await Discord -> save,
// e sem serializar duas operações concorrentes (dois aceites, criar 2x) uma
// sobrescreve a outra e perde amigo/cargo do registro.
let queue = Promise.resolve();
function withLock(fn) {
  const run = queue.then(fn, fn);
  queue = run.catch(() => null);
  return run;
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

// Posição: acima das cores, logo abaixo do cargo de booster. `slack` é quantos
// outros cargos Nitro podem estar entre este e o booster (pilha de boosters),
// pra limpeza horária não ficar trocando a ordem deles à toa.
async function placeRole(g, role, slack = 0) {
  const booster = boosterRole(g);
  if (!booster) return false;
  const target = Math.max(1, booster.position - 1);
  if (role.position <= target && role.position >= target - slack) return true;
  await role.setPosition(target, 'Pyxie: cargo Nitro acima das cores').catch(() => null);
  return role.position <= target && role.position >= target - Math.max(slack, 1);
}

function overwriteOk(ch, roleId) {
  const ow = ch.permissionOverwrites.cache?.get?.(roleId);
  if (!ow) return false;
  const has = (bits, flag) => {
    if (!bits) return false;
    if (typeof bits.has === 'function') return bits.has(flag);
    return (BigInt(bits) & flag) === flag;
  };
  return PERM_FLAGS.every((f) => has(ow.allow, f) && !has(ow.deny, f));
}

async function applyOverwrites(g, role, channelIds) {
  const done = [];
  for (const channelId of channelIds) {
    const ch = g.channels.cache.get(channelId);
    if (!ch || !ch.permissionOverwrites) continue;
    if (overwriteOk(ch, role.id)) {
      done.push(channelId);
      continue;
    }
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

// Overwrite de cargo Nitro em canal que saiu da configuração: limpa.
async function removeStaleOverwrites(g, roleId, channelIds) {
  const keep = new Set(channelIds);
  const channels = [];
  g.channels.cache.forEach?.((ch) => channels.push(ch));
  for (const ch of channels) {
    if (!ch?.permissionOverwrites?.cache?.has?.(roleId) || keep.has(ch.id)) continue;
    await ch.permissionOverwrites.delete(roleId, 'Pyxie: canal saiu das vantagens Nitro').catch(() => null);
  }
}

// Ícone de imagem: a URL do anexo do Discord expira (assinada) e não serve pra
// "guardar até o nível 2". Baixa os bytes pra data/ e guarda o arquivo.
function iconDir() {
  return dataPath('cringelandia', 'nitro-icons');
}

async function persistIcon(ownerId, icon) {
  if (!icon || !/^https?:\/\//.test(icon)) return icon;
  let url;
  try {
    url = new URL(icon);
  } catch (_) {
    return icon;
  }
  if (!['cdn.discordapp.com', 'media.discordcdn.net'].includes(url.hostname)) return icon;
  try {
    const res = await fetch(icon);
    if (!res.ok) return icon;
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.length || buf.length > store.MAX_ICON_BYTES) return icon;
    const ext = (path.extname(url.pathname).toLowerCase().match(/^\.(png|jpe?g|webp)$/) || [])[0] || '.png';
    const name = `${ownerId}${ext}`;
    fs.mkdirSync(iconDir(), { recursive: true });
    fs.writeFileSync(path.join(iconDir(), name), buf);
    return `file:${name}`;
  } catch (_) {
    return icon;
  }
}

function deleteIconFile(icon) {
  if (!icon || !icon.startsWith('file:')) return;
  const name = path.basename(icon.slice(5));
  fs.rmSync(path.join(iconDir(), name), { force: true });
}

// Ícone de cargo exige servidor nível 2; no nível 1 guardamos e avisamos sem quebrar.
async function applyIcon(g, role, icon) {
  if (!icon) return { applied: false, reason: 'none' };
  if ((g.premiumTier || 0) < 2) return { applied: false, reason: 'tier' };
  try {
    if (icon.startsWith('file:')) {
      const buf = fs.readFileSync(path.join(iconDir(), path.basename(icon.slice(5))));
      await role.setIcon(buf, 'Pyxie: ícone do cargo Nitro');
    } else if (/^https?:\/\//.test(icon)) await role.setIcon(icon, 'Pyxie: ícone do cargo Nitro');
    else await role.setUnicodeEmoji(icon, 'Pyxie: ícone do cargo Nitro');
    return { applied: true };
  } catch (_) {
    return { applied: false, reason: 'error' };
  }
}

// Fetch de membro distinguindo "saiu do servidor" (10007) de erro transitório:
// erro transitório NUNCA pode apagar cargo nem liberar vaga.
async function fetchMember(g, userId) {
  try {
    const member = await g.members.fetch(userId);
    return member ? { member } : { gone: true };
  } catch (err) {
    if (err?.code === 10007 || err?.code === 'discord_10007') return { gone: true };
    return { error: err };
  }
}

async function createOrEditRoleLocked(member, { name, color, icon }) {
  const g = member.guild;
  const state = store.load();
  if (!state.config.enabled) return { ok: false, reason: 'disabled' };
  const elig = store.eligibility(member, state.config);
  if (!elig.eligible) return { ok: false, reason: 'not_eligible' };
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
      reason: 'Pyxie: cargo personalizado de booster/equipe',
    });
  }
  const slack = Math.max(0, Object.keys(state.roles).length - (existing ? 1 : 0));
  const placed = await placeRole(g, role, slack);
  const channels = await applyOverwrites(g, role, state.config.channelIds);
  const finalIcon = icon ? await persistIcon(member.id, icon) : existing?.icon || null;
  if (existing?.icon && finalIcon !== existing.icon) deleteIconFile(existing.icon);
  const iconResult = await applyIcon(g, role, finalIcon);
  let assigned = member.roles.cache.has(role.id);
  if (!assigned) {
    assigned = await member.roles
      .add(role.id, 'Pyxie: cargo Nitro (booster/equipe)')
      .then(() => true)
      .catch(() => false);
  }

  state.roles[member.id] = {
    roleId: role.id,
    name: nameCheck.name,
    color: hex,
    icon: finalIcon,
    ownerName: member.displayName || member.user.username,
    friends: existing?.friends || [],
    via: elig.via,
    createdAt: existing?.createdAt || Date.now(),
    updatedAt: Date.now(),
  };
  // Só booster entra no relógio do aviso de aniversário; staff sem boost, não.
  if (elig.booster) {
    state.boosts[member.id] = { since: member.premiumSinceTimestamp || Date.now(), warnedCycle: state.boosts[member.id]?.warnedCycle || null };
  } else {
    delete state.boosts[member.id];
  }
  store.addLog(state, existing ? 'edit' : 'create', `${member.id} ${role.id} ${nameCheck.name}${assigned ? '' : ' SEM-ATRIBUIR'}`);
  store.save(state);
  if (!assigned) return { ok: false, reason: 'assign_failed', role, created: !existing, channels, channelsTotal: state.config.channelIds.length, placed, iconResult };
  return { ok: true, role, created: !existing, channels, channelsTotal: state.config.channelIds.length, placed, iconResult };
}

// Remove o próprio cargo (dono) ou sai do cargo compartilhado (amigo).
async function removeOrLeaveLocked(member) {
  const g = member.guild;
  const state = store.load();
  const current = store.roleOfUser(state, member.id);
  if (!current) return { ok: false, reason: 'none' };
  if (!current.own) {
    const removed = await member.roles
      .remove(current.role.roleId, 'Pyxie: saiu do cargo Nitro compartilhado')
      .then(() => true)
      .catch(() => false);
    if (!removed) return { ok: false, reason: 'remove_failed' };
    state.roles[current.ownerId].friends = state.roles[current.ownerId].friends.filter((id) => id !== member.id);
    store.addLog(state, 'leave', `${member.id} saiu de ${current.role.roleId}`);
    store.save(state);
    return { ok: true, left: true, ownerId: current.ownerId };
  }
  const deleted = await deleteRoleEverywhere(g, state, member.id, 'dono removeu');
  store.save(state);
  if (!deleted) return { ok: false, reason: 'delete_failed' };
  return { ok: true, deleted: true };
}

// Retorna false se o Discord recusou apagar: o registro FICA pra limpeza tentar
// de novo, em vez de virar cargo órfão sem dono no estado.
async function deleteRoleEverywhere(g, state, ownerId, why) {
  const entry = state.roles[ownerId];
  if (!entry) return false;
  const role = g.roles.cache.get(entry.roleId);
  if (role) {
    const deleted = await role
      .delete(`Pyxie: cargo Nitro apagado (${why})`)
      .then(() => true)
      .catch(() => false);
    if (!deleted) {
      store.addLog(state, 'delete_failed', `${ownerId} ${entry.roleId} ${why}`);
      return false;
    }
  }
  await removeOverwrites(g, entry.roleId, state.config.channelIds);
  deleteIconFile(entry.icon);
  for (const [id, inv] of Object.entries(state.invites)) {
    if (inv.ownerId === ownerId) delete state.invites[id];
  }
  delete state.roles[ownerId];
  store.addLog(state, 'delete', `${ownerId} ${entry.roleId} ${why}`);
  return true;
}

async function inviteFriendLocked(member, guest, channelId) {
  const state = store.load();
  if (!state.config.enabled) return { ok: false, reason: 'disabled' };
  if (channelId !== state.config.commandsChannelId) return { ok: false, reason: 'wrong_channel', commandsChannelId: state.config.commandsChannelId };
  if (!store.eligibility(member, state.config).eligible) return { ok: false, reason: 'not_eligible' };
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

async function handleButtonLocked(interaction) {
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
  const assigned = await interaction.member.roles
    .add(role.id, 'Pyxie: amigo aceitou cargo Nitro compartilhado')
    .then(() => true)
    .catch(() => false);
  if (!assigned) {
    // Convite continua valendo: nada foi consumido.
    await interaction.reply({ content: 'não consegui te colocar o cargo agora, tenta de novo em instantes.', flags: EPHEMERAL }).catch(() => null);
    return true;
  }
  entry.friends = [...entry.friends, interaction.user.id].slice(0, store.MAX_FRIENDS);
  delete state.invites[inviteId];
  store.addLog(state, 'accept', `${interaction.user.id} entrou em ${entry.roleId}`);
  store.save(state);
  await interaction
    .update({ content: `pronto! <@${interaction.user.id}> agora usa o cargo **${entry.name}** junto. GIF, imagem e áudio liberados nos canais públicos. 💜`, components: [] })
    .catch(() => null);
  return true;
}

async function revokeFriendLocked(member, guestId) {
  const state = store.load();
  const entry = state.roles[member.id];
  if (!entry) return { ok: false, reason: 'no_role' };
  if (!entry.friends.includes(guestId)) return { ok: false, reason: 'not_friend' };
  const found = await fetchMember(member.guild, guestId);
  if (found.error) return { ok: false, reason: 'fetch_failed' };
  if (found.member) {
    const removed = await found.member.roles
      .remove(entry.roleId, 'Pyxie: dono tirou do cargo Nitro')
      .then(() => true)
      .catch(() => false);
    if (!removed) return { ok: false, reason: 'remove_failed' };
  }
  entry.friends = entry.friends.filter((id) => id !== guestId);
  store.addLog(state, 'revoke', `${member.id} tirou ${guestId}`);
  store.save(state);
  return { ok: true };
}

// Transições de elegibilidade (boost OU cargo da equipe):
// - boost novo: DM de tutorial (mesmo se já era da equipe).
// - ganhou cargo da equipe sem boost: sem DM nova (a equipe já sabe do comando
//   pelo fórum; DM só no boost, pra não virar spam) — só registra no log.
// - perdeu um dos dois mas manteve o outro: cargo fica, `via` atualiza.
// - perdeu os dois: cargo apagado (sai do dono e dos amigos).
async function onMemberUpdateLocked(before, after) {
  if (after.guild.id !== CRINGELANDIA_GUILD_ID) return null;
  const state = store.load();
  const b = store.eligibility(before, state.config);
  const a = store.eligibility(after, state.config);
  const boostStart = !b.booster && a.booster;
  const boostEnd = b.booster && !a.booster;
  const staffGain = !b.staff && a.staff;
  const staffLoss = b.staff && !a.staff;
  if (!boostStart && !boostEnd && !staffGain && !staffLoss) return null;

  if (boostStart) {
    state.boosts[after.id] = { since: after.premiumSinceTimestamp || Date.now(), warnedCycle: null };
    store.addLog(state, 'boost_start', after.id);
  }
  if (boostEnd) {
    delete state.boosts[after.id];
    store.addLog(state, 'boost_end', after.id);
  }
  if (staffGain) store.addLog(state, 'staff_gain', after.id);
  if (staffLoss) store.addLog(state, 'staff_loss', after.id);

  let result;
  if (a.eligible) {
    const entry = state.roles[after.id];
    if (entry && entry.via !== a.via) entry.via = a.via;
    result = boostStart ? 'boost_start' : staffGain && !boostEnd ? 'staff_gain' : 'eligibility_kept';
  } else {
    const had = await deleteRoleEverywhere(after.guild, state, after.id, boostEnd ? 'boost caiu' : 'saiu da equipe');
    result = had ? 'eligibility_lost_role_deleted' : 'eligibility_lost';
  }
  store.save(state);
  if (boostStart && state.config.enabled) {
    await after.send({ content: state.config.dmText }).catch(() => null);
  }
  return result;
}

// Aviso 3 dias antes do aniversário mensal, uma vez por ciclo. DM que falhou
// não marca o ciclo: tenta de novo no próximo dia dentro da janela.
async function warningTickLocked(now = Date.now()) {
  const g = guild();
  if (!g) return { sent: 0 };
  const state = store.load();
  if (!state.config.enabled) return { sent: 0 };
  let sent = 0;
  let changed = false;
  for (const [userId, boost] of Object.entries(state.boosts)) {
    const member = g.members.cache.get(userId) || (await fetchMember(g, userId)).member;
    if (!member?.premiumSince) continue; // staff sem boost nunca recebe aviso de boost
    const since = member.premiumSinceTimestamp || boost.since;
    const due = store.warningDue(since, boost.warnedCycle, now);
    if (!due.due) continue;
    const ok = await member.send({ content: state.config.warningText }).then(() => true).catch(() => false);
    if (ok) {
      state.boosts[userId] = { since, warnedCycle: due.cycle };
      sent += 1;
    }
    changed = true;
    store.addLog(state, 'warning', `${userId} ciclo ${due.cycle} dm=${ok}`);
  }
  if (changed) store.save(state);
  return { sent };
}

// Limpeza: convites vencidos, cargos órfãos (sumiram ou dono sem boost e fora da equipe),
// amigos que saíram/perderam o cargo, posição e overwrites fora do lugar.
async function cleanupTickLocked() {
  const g = guild();
  if (!g) return { invites: 0, roles: 0 };
  const state = store.load();
  const invites = store.pruneExpiredInvites(state);
  let roles = 0;
  let changed = invites > 0;
  // Relógio de aviso só de quem tem boost de verdade (staff sem boost fora).
  for (const userId of Object.keys(state.boosts)) {
    let member = g.members.cache.get(userId);
    if (!member) {
      const found = await fetchMember(g, userId);
      if (found.error) continue;
      member = found.member || null;
    }
    if (!member?.premiumSince) {
      delete state.boosts[userId];
      changed = true;
    }
  }
  for (const [ownerId, entry] of Object.entries({ ...state.roles })) {
    const role = g.roles.cache.get(entry.roleId);
    if (!role) {
      if (await deleteRoleEverywhere(g, state, ownerId, 'cargo sumiu')) roles += 1;
      changed = true;
      continue;
    }
    let owner = g.members.cache.get(ownerId);
    if (!owner) {
      const found = await fetchMember(g, ownerId);
      if (found.error) continue; // erro transitório: não apaga nada, tenta na próxima hora
      owner = found.member || null;
    }
    const elig = owner ? store.eligibility(owner, state.config) : { eligible: false, via: null };
    if (!owner || !elig.eligible) {
      if (await deleteRoleEverywhere(g, state, ownerId, 'dono sem boost nem equipe')) roles += 1;
      changed = true;
      continue;
    }
    if (entry.via !== elig.via) {
      entry.via = elig.via;
      changed = true;
    }
    // Amigo que saiu do servidor ou perdeu o cargo na mão: libera a vaga.
    const kept = [];
    for (const friendId of entry.friends) {
      const found = await fetchMember(g, friendId);
      if (found.error) {
        kept.push(friendId);
      } else if (found.member && found.member.roles.cache.has(entry.roleId)) {
        kept.push(friendId);
      } else {
        store.addLog(state, 'friend_pruned', `${friendId} saiu de ${entry.roleId}`);
        changed = true;
      }
    }
    entry.friends = kept;
    // Posição/overwrites derivam se a hierarquia ou a config mudarem.
    const slack = Math.max(0, Object.keys(state.roles).length - 1);
    await placeRole(g, role, slack);
    await applyOverwrites(g, role, state.config.channelIds);
    await removeStaleOverwrites(g, entry.roleId, state.config.channelIds);
  }
  if (changed) store.save(state);
  return { invites, roles };
}

module.exports = {
  init,
  withLock,
  createOrEditRole: (member, opts) => withLock(() => createOrEditRoleLocked(member, opts)),
  removeOrLeave: (member) => withLock(() => removeOrLeaveLocked(member)),
  inviteFriend: (member, guest, channelId) => withLock(() => inviteFriendLocked(member, guest, channelId)),
  inviteComponents,
  handleButton: (interaction) => withLock(() => handleButtonLocked(interaction)),
  revokeFriend: (member, guestId) => withLock(() => revokeFriendLocked(member, guestId)),
  onMemberUpdate: (before, after) => withLock(() => onMemberUpdateLocked(before, after)),
  warningTick: (now) => withLock(() => warningTickLocked(now)),
  cleanupTick: () => withLock(() => cleanupTickLocked()),
  eligibility: (member, config) => store.eligibility(member, config || store.load().config),
  _internals: { boosterRole, staffRoleNames, placeRole, applyOverwrites, persistIcon, fetchMember },
};
