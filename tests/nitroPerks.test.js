const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

console.log('🌠 Testes das Vantagens Nitro (regras, convites, boost e aviso)...');
process.env.PYXIE_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'pyxie-nitro-'));

const store = require('../src/modules/nitro-perks/store');
const manager = require('../src/modules/nitro-perks/manager');
const { CRINGELANDIA_GUILD_ID } = require('../src/config/scopes');

const ids = (n) => String(900000000000000000n + BigInt(n));
const OWNER = ids(1);
const F1 = ids(2);
const F2 = ids(3);
const F3 = ids(4);
const F4 = ids(5);

// ---------- regras puras ----------
assert.equal(store.parseHex('#e60067'), '#E60067');
assert.equal(store.parseHex('E60067'), '#E60067');
assert.equal(store.parseHex('#12345'), null);
assert.equal(store.parseHex('rosa'), null);

assert.equal(store.validateRoleName('estrela roxa').ok, true);
assert.equal(store.validateRoleName('a').ok, false);
assert.equal(store.validateRoleName('x'.repeat(33)).ok, false);
assert.equal(store.validateRoleName('ADM supremo').reason, 'forbidden');
assert.equal(store.validateRoleName('Pyxie oficial').reason, 'forbidden');
assert.equal(store.validateRoleName('Guardiã', ['Guardiã', 'MOD']).reason, 'staff');
assert.equal(store.validateRoleName('@everyone').ok, false);

assert.equal(store.validateIconMeta({ size: 1000, width: 128, height: 128, contentType: 'image/png' }).ok, true);
assert.equal(store.validateIconMeta({ size: 300 * 1024, width: 128, height: 128, contentType: 'image/png' }).reason, 'size');
assert.equal(store.validateIconMeta({ size: 1000, width: 128, height: 64, contentType: 'image/png' }).reason, 'square');
assert.equal(store.validateIconMeta({ size: 1000, width: 128, height: 128, contentType: 'image/gif' }).reason, 'type');

// convites: até 3, um cargo por pessoa
{
  const s = store.emptyState();
  s.roles[OWNER] = { roleId: ids(50), name: 'estrela', color: '#E60067', icon: null, ownerName: 'dona', friends: [F1, F2], createdAt: 1, updatedAt: 1 };
  assert.equal(store.canInvite(s, OWNER, F3).ok, true);
  s.invites.x = { ownerId: OWNER, guestId: F3, expiresAt: Date.now() + 1000 };
  assert.equal(store.canInvite(s, OWNER, F4).reason, 'full');
  assert.equal(store.canInvite(s, OWNER, F3).reason, 'already_invited');
  assert.equal(store.canInvite(s, OWNER, F1).reason, 'already_friend');
  assert.equal(store.canInvite(s, OWNER, OWNER).reason, 'self');
  assert.equal(store.canInvite(s, F1, F4).reason, 'no_role');
  s.roles[F4] = { roleId: ids(51), name: 'outro', color: '#000000', icon: null, ownerName: 'x', friends: [], createdAt: 1, updatedAt: 1 };
  delete s.invites.x;
  assert.equal(store.canInvite(s, OWNER, F4).reason, 'guest_has_role');
  // aceitar
  const inv = { ownerId: OWNER, guestId: F3, expiresAt: Date.now() + 1000 };
  assert.equal(store.canAccept(s, inv, F3).ok, true);
  assert.equal(store.canAccept(s, inv, F1).reason, 'not_guest');
  assert.equal(store.canAccept(s, { ...inv, expiresAt: Date.now() - 1 }, F3).reason, 'expired');
  assert.equal(store.roleOfUser(s, F1).own, false);
  assert.equal(store.roleOfUser(s, OWNER).own, true);
  assert.equal(store.pruneExpiredInvites({ invites: { a: { expiresAt: 1 }, b: { expiresAt: Date.now() + 9999 } } }), 1);
}

// aviso: 3 dias antes do aniversário mensal, uma vez por ciclo
{
  const since = new Date('2026-11-20T12:00:00-03:00').getTime();
  const before = new Date('2026-12-16T12:00:00-03:00').getTime();
  const dueDay = new Date('2026-12-18T12:00:00-03:00').getTime();
  assert.equal(store.warningDue(since, null, before).due, false);
  const due = store.warningDue(since, null, dueDay);
  assert.equal(due.due, true);
  assert.equal(store.warningDue(since, due.cycle, dueDay).due, false);
  assert.equal(store.warningDue(since, due.cycle, dueDay).already, true);
}

// ---------- manager com mocks ----------
function mockGuild() {
  const roles = new Map();
  const mkRole = (id, name, position, extra = {}) => ({
    id, name, position, managed: false, tags: {}, editable: true,
    permissions: { has: () => false },
    async edit(patch) { Object.assign(this, patch); return this; },
    async setPosition(p) { this.position = p; return this; },
    async delete() { roles.delete(this.id); },
    async setIcon() {}, async setUnicodeEmoji() {},
    ...extra,
  });
  roles.set('booster', mkRole('booster', 'booster', 157, { managed: true, tags: { premiumSubscriberRole: true } }));
  roles.set('cores', mkRole('cores', '---- TAGS DE COR', 155));
  const overwrites = new Map();
  const channels = new Map();
  for (const cid of store.DEFAULT_CONFIG.channelIds) {
    channels.set(cid, {
      id: cid,
      permissionOverwrites: {
        async edit(role, perms) { overwrites.set(`${cid}:${role.id}`, perms); },
        async delete(roleId) { overwrites.delete(`${cid}:${roleId}`); },
      },
    });
  }
  const members = new Map();
  const g = {
    id: CRINGELANDIA_GUILD_ID,
    premiumTier: 1,
    roles: {
      cache: { get: (id) => roles.get(id), find: (fn) => [...roles.values()].find(fn), filter: (fn) => ({ map: (f) => [...roles.values()].filter(fn).map(f) }) },
      async create(opts) {
        const role = mkRole(ids(100 + roles.size), opts.name, 1);
        role.color = opts.color;
        roles.set(role.id, role);
        return role;
      },
    },
    channels: { cache: { get: (id) => channels.get(id) } },
    members: { cache: { get: (id) => members.get(id) }, fetch: async (id) => members.get(id) || null },
    _roles: roles, _overwrites: overwrites, _members: members,
  };
  return g;
}

function mockMember(g, id, { booster = true } = {}) {
  const held = new Set();
  const m = {
    id, guild: g, displayName: `membro${id.slice(-2)}`, user: { id, username: `u${id.slice(-2)}`, bot: false },
    premiumSince: booster ? new Date() : null,
    premiumSinceTimestamp: booster ? Date.now() : null,
    dms: [],
    roles: {
      cache: { has: (rid) => held.has(rid) },
      async add(rid) { held.add(rid); },
      async remove(rid) { held.delete(rid); },
    },
    async send(payload) { m.dms.push(payload.content); return {}; },
    _held: held,
  };
  g._members.set(id, m);
  return m;
}

(async () => {
  const g = mockGuild();
  manager.init({ guilds: { cache: { get: () => g } } });
  const owner = mockMember(g, OWNER);
  const f1 = mockMember(g, F1, { booster: false });
  const f2 = mockMember(g, F2, { booster: false });
  const nobody = mockMember(g, F4, { booster: false });

  // sem boost não cria
  assert.equal((await manager.createOrEditRole(nobody, { name: 'estrela', color: '#E60067' })).reason, 'not_booster');
  // hex inválido
  assert.equal((await manager.createOrEditRole(owner, { name: 'estrela', color: 'rosa' })).reason, 'hex');
  // cria: acima das cores (156), abaixo do booster (157), overwrites nos 4 canais
  const created = await manager.createOrEditRole(owner, { name: 'estrela roxa', color: '#e60067', icon: '⭐' });
  assert.equal(created.ok, true);
  assert.equal(created.role.position, 156);
  assert.equal(g._overwrites.size, 4);
  assert.deepEqual([...g._overwrites.values()][0], { EmbedLinks: true, AttachFiles: true, SendVoiceMessages: true });
  assert.equal(created.iconResult.reason, 'tier'); // nível 1: ícone guardado
  assert.equal(owner._held.has(created.role.id), true);
  // edita sem duplicar
  const edited = await manager.createOrEditRole(owner, { name: 'estrela rosa', color: '#FF66AA' });
  assert.equal(edited.created, false);
  assert.equal(edited.role.id, created.role.id);
  assert.equal(store.load().roles[OWNER].name, 'estrela rosa');

  // convite fora do canal de comandos é recusado
  assert.equal((await manager.inviteFriend(owner, f1, '123')).reason, 'wrong_channel');
  const inv = await manager.inviteFriend(owner, f1, store.DEFAULT_CONFIG.commandsChannelId);
  assert.equal(inv.ok, true);
  // outra pessoa não aceita no lugar
  const btn = (userId, member, inviteId = inv.inviteId) => ({
    customId: `nitro:accept:${inviteId}`, user: { id: userId }, member, guild: g,
    replies: [], updates: [],
    async reply(p) { this.replies.push(p); }, async update(p) { this.updates.push(p); },
  });
  const wrong = btn(F2, f2);
  await manager.handleButton(wrong);
  assert.match(wrong.replies[0].content, /não é pra ti/);
  // amigo aceita: ganha o cargo, sem ter Nitro
  const right = btn(F1, f1);
  await manager.handleButton(right);
  assert.equal(f1._held.has(created.role.id), true);
  assert.deepEqual(store.load().roles[OWNER].friends, [F1]);
  // amigo usando cargo compartilhado não cria o próprio nem é convidado de novo
  f1.premiumSince = new Date(); f1.premiumSinceTimestamp = Date.now();
  assert.equal((await manager.createOrEditRole(f1, { name: 'meu', color: '#000000' })).reason, 'using_friend_role');
  // amigo sai com o mesmo comando de remover
  const left = await manager.removeOrLeave(f1);
  assert.equal(left.left, true);
  assert.equal(f1._held.has(created.role.id), false);
  assert.deepEqual(store.load().roles[OWNER].friends, []);

  // dono revoga amigo
  const inv2 = await manager.inviteFriend(owner, f2, store.DEFAULT_CONFIG.commandsChannelId);
  await manager.handleButton(btn(F2, f2, inv2.inviteId));
  assert.equal(f2._held.has(created.role.id), true);
  assert.equal((await manager.revokeFriend(owner, F2)).ok, true);
  assert.equal(f2._held.has(created.role.id), false);

  // boost novo manda DM de tutorial
  const novo = mockMember(g, ids(9), { booster: false });
  const before = { ...novo, premiumSince: null };
  novo.premiumSince = new Date(); novo.premiumSinceTimestamp = Date.now();
  assert.equal(await manager.onMemberUpdate(before, novo), 'boost_start');
  assert.match(novo.dms[0], /py-nitro cargo/);

  // boost caiu: cargo apagado, sai do dono e dos amigos, overwrites limpos
  const inv3 = await manager.inviteFriend(owner, f2, store.DEFAULT_CONFIG.commandsChannelId);
  await manager.handleButton(btn(F2, f2, inv3.inviteId));
  assert.equal(f2._held.has(created.role.id), true);
  const ownerBefore = { ...owner };
  owner.premiumSince = null; owner.premiumSinceTimestamp = null;
  assert.equal(await manager.onMemberUpdate(ownerBefore, owner), 'boost_end_role_deleted');
  assert.equal(g._roles.has(created.role.id), false);
  assert.equal(g._overwrites.size, 0);
  assert.equal(store.load().roles[OWNER], undefined);

  // aviso de aniversário: uma vez por ciclo
  const since = new Date('2026-11-20T12:00:00-03:00').getTime();
  const veteran = mockMember(g, ids(10));
  veteran.premiumSince = new Date(since); veteran.premiumSinceTimestamp = since;
  const s = store.load();
  s.boosts[veteran.id] = { since, warnedCycle: null };
  store.save(s);
  const dueDay = new Date('2026-12-18T12:00:00-03:00').getTime();
  assert.equal((await manager.warningTick(dueDay)).sent, 1);
  assert.match(veteran.dms[0], /aniversário mensal/);
  assert.equal((await manager.warningTick(dueDay)).sent, 0);

  // limpeza de órfão: dono sem boost
  const orphanOwner = mockMember(g, ids(11));
  const oc = await manager.createOrEditRole(orphanOwner, { name: 'órfão', color: '#123456' });
  assert.equal(oc.ok, true);
  orphanOwner.premiumSince = null;
  const cleaned = await manager.cleanupTick();
  assert.equal(cleaned.roles, 1);
  assert.equal(store.load().roles[orphanOwner.id], undefined);

  console.log('✅ Vantagens Nitro: regras, convites, boost e aviso OK');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
