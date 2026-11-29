// Lado do bot da ponte site ↔ bot (ver botBridge.js). Responde só com dados do cache do discord.js
// ou de chamadas simples à API, sempre em JSON pequeno.
const { PermissionFlagsBits, ChannelType } = require('discord.js');
const { BRIDGE_PREFIX } = require('./botBridge');

const handlers = {
  // Servidores onde a Pyxie está.
  async GUILD_LIST(client) {
    return client.guilds.cache.map((g) => ({
      id: g.id,
      name: g.name,
      icon: g.iconURL({ size: 128 }) || null,
      ownerId: g.ownerId,
      memberCount: g.memberCount || 0,
    }));
  },

  // Saúde do processo do bot e da conexão com o Discord.
  async BOT_HEALTH(client) {
    const mem = process.memoryUsage();
    return {
      ready: client.isReady(),
      wsPingMs: Math.round(client.ws.ping),
      wsStatus: client.ws.status,
      guildCount: client.guilds.cache.size,
      uptimeMs: client.uptime || 0,
      rssMb: +(mem.rss / 1024 / 1024).toFixed(1),
      heapUsedMb: +(mem.heapUsed / 1024 / 1024).toFixed(1),
      memory: require('./memoryGuard').status(),
    };
  },

  // Permissão atual de um membro: dono da guild, Administrator e cargos.
  async MEMBER_ACCESS(client, { guildId, userId }) {
    const guild = client.guilds.cache.get(String(guildId));
    if (!guild) return { inGuild: false, botInGuild: false };
    let member = guild.members.cache.get(String(userId));
    if (!member) {
      member = await guild.members.fetch(String(userId)).catch(() => null);
    }
    if (!member) return { inGuild: false, botInGuild: true };
    return {
      inGuild: true,
      botInGuild: true,
      isGuildOwner: guild.ownerId === member.id,
      isAdmin: guild.ownerId === member.id || member.permissions.has(PermissionFlagsBits.Administrator),
      roleIds: member.roles.cache.map((r) => r.id),
    };
  },

  // Lista pública dos servidores com a Pyxie (área global do dono): só o que qualquer membro vê.
  async GUILD_DIRECTORY(client) {
    const out = [];
    for (const g of client.guilds.cache.values()) {
      const owner = client.users.cache.get(g.ownerId) || (await client.users.fetch(g.ownerId).catch(() => null));
      out.push({
        id: g.id,
        name: g.name,
        icon: g.iconURL({ size: 64 }) || null,
        description: g.description || '',
        memberCount: g.memberCount || 0,
        ownerId: g.ownerId,
        ownerName: owner ? owner.globalName || owner.username : '',
        createdAt: g.createdTimestamp,
        joinedAt: g.joinedTimestamp || null,
      });
    }
    return out.sort((a, b) => b.memberCount - a.memberCount);
  },

  // Emojis do servidor (para a tela de uso dos emojis).
  async GUILD_EMOJIS(client, { guildId }) {
    const guild = client.guilds.cache.get(String(guildId));
    if (!guild) throw new Error('guild_not_found');
    return guild.emojis.cache.map((e) => ({ id: e.id, name: e.name, animated: Boolean(e.animated), url: e.imageURL({ size: 64 }), createdAt: e.createdTimestamp }));
  },

  // Alertas automáticos de uso estranho: são contados no processo do bot.
  async RED_FLAGS() {
    return require('./trustAndSafety').getActiveRedFlags();
  },

  // Permissões da Pyxie no servidor (o painel mostra o que falta para cada recurso).
  async BOT_PERMISSIONS(client, { guildId }) {
    const guild = client.guilds.cache.get(String(guildId));
    if (!guild) throw new Error('guild_not_found');
    const me = guild.members.me;
    const names = ['Administrator', 'ManageGuild', 'ManageRoles', 'ManageChannels', 'ManageMessages', 'ModerateMembers', 'ViewAuditLog', 'ManageWebhooks', 'SendMessages', 'EmbedLinks', 'BanMembers', 'SendPolls', 'ManageNicknames', 'ManageThreads', 'CreatePublicThreads', 'AddReactions', 'ReadMessageHistory', 'AttachFiles', 'MoveMembers'];
    return {
      permissions: Object.fromEntries(names.map((n) => [n, Boolean(me?.permissions.has(PermissionFlagsBits[n]))])),
      roleName: me?.roles.highest?.name || '',
    };
  },

  async GUILD_CHANNELS(client, { guildId }) {
    const guild = client.guilds.cache.get(String(guildId));
    if (!guild) throw new Error('guild_not_found');
    return guild.channels.cache
      .filter((c) => c.type !== ChannelType.DM)
      .map((c) => ({
        id: c.id,
        name: c.name,
        type: c.type,
        parentId: c.parentId || null,
        position: c.rawPosition ?? c.position ?? 0,
      }))
      .sort((a, b) => a.position - b.position);
  },

  async GUILD_ROLES(client, { guildId }) {
    const guild = client.guilds.cache.get(String(guildId));
    if (!guild) throw new Error('guild_not_found');
    const botTop = guild.members.me?.roles.highest?.position ?? 0;
    return guild.roles.cache
      .filter((r) => r.id !== guild.id)
      .map((r) => ({
        id: r.id,
        name: r.name,
        color: r.hexColor,
        position: r.position,
        managed: r.managed,
        assignable: !r.managed && r.position < botTop,
      }))
      .sort((a, b) => b.position - a.position);
  },

  // Nome e avatar de até 50 IDs (casos de moderação, lista de confiáveis, acesso ao painel):
  // o painel mostra quem é cada pessoa em vez de só o número. Só o que qualquer membro vê.
  async GUILD_MEMBERS_LOOKUP(client, { guildId, userIds = [] }) {
    const guild = client.guilds.cache.get(String(guildId));
    if (!guild) throw new Error('guild_not_found');
    const ids = [...new Set((Array.isArray(userIds) ? userIds : []).map(String).filter((id) => /^\d{17,20}$/.test(id)))].slice(0, 50);
    const out = [];
    for (const id of ids) {
      const member = guild.members.cache.get(id) || (await guild.members.fetch(id).catch(() => null));
      const user = member?.user || client.users.cache.get(id) || (await client.users.fetch(id).catch(() => null));
      out.push({
        id,
        exists: Boolean(user),
        inGuild: Boolean(member),
        name: member?.displayName || user?.globalName || user?.username || '',
        username: user?.username || '',
        avatar: (member || user)?.displayAvatarURL?.({ size: 64 }) || null,
      });
    }
    return out;
  },

  // Ativa ou desativa o Modo de Emergência Global ao vivo no servidor.
  async EMERGENCY_TOGGLE(client, { guildId, active, actorId, reason }) {
    const guild = client.guilds.cache.get(String(guildId));
    if (!guild) throw new Error('guild_not_found');
    const emergencyMode = require('./emergencyMode');
    const alerts = require('./securityAlerts');
    const safety = require('./guildSafety');
    const res = active
      ? await emergencyMode.activateEmergency(guild, { actorId, reason })
      : await emergencyMode.deactivateEmergency(guild, { actorId });

    const config = safety.getConfig(guild.id);
    const dest = await alerts.resolveDestination(guild, config);
    if (dest) {
      const payload = alerts.emergencyAlert(guild, {
        guildId: guild.id,
        serverName: guild.name,
        active: Boolean(active),
        actorId,
        reason: res.reason || reason || '',
        lockedCount: res.lockedCount || 0,
        restoredCount: res.restoredCount || 0,
      });
      await dest.target.send(payload).catch(() => null);
    }
    return res;
  },

  // Publica o painel de Verificação por Botão no canal configurado.
  async VERIFICATION_PUBLISH(client, { guildId }) {
    const guild = client.guilds.cache.get(String(guildId));
    if (!guild) throw new Error('guild_not_found');
    const safety = require('./guildSafety');
    const alerts = require('./securityAlerts');
    const cfg = safety.getConfig(guild.id, { fresh: true });
    if (!cfg.verification?.channelId || !cfg.verification?.verifiedRoleId) {
      throw new Error('verification_not_configured');
    }
    const channel = guild.channels.cache.get(cfg.verification.channelId) || (await guild.channels.fetch(cfg.verification.channelId).catch(() => null));
    if (!channel?.isTextBased?.()) throw new Error('invalid_channel');
    const payload = alerts.verificationPanelPayload(guild, {
      guildId: guild.id,
      serverName: guild.name,
      title: cfg.verification.title,
      description: cfg.verification.description,
      buttonLabel: cfg.verification.buttonLabel,
    });
    const sent = await channel.send(payload);
    return { messageId: sent.id, channelId: channel.id };
  },
  async SANCTUM_PUBLISH_UPDATE(client, { payload = {} } = {}) {
    const sanctum = require('./robloxSanctumSync');
    return sanctum.publishSanctumUpdate(payload, { client, source: 'webhook' });
  },
  async HOLIDAY_PUBLISH_ANNOUNCEMENT(client, { guildId, kind = 'christmas', actor = {} } = {}) {
    const svc = require('./holidayEventsService');
    return svc.publishAnnouncement(client, guildId, kind, actor);
  },
  async HOLIDAY_OPEN_NY_VOTING(client, { guildId, actor = {} } = {}) {
    const svc = require('./holidayEventsService');
    return svc.openNewYearVoting(client, guildId, actor);
  },
};

function registerBridgeHandler(type, fn) {
  handlers[type] = fn;
}

function reply(message) {
  process.stdout.write(`${BRIDGE_PREFIX}${JSON.stringify(message)}\n`);
}

async function handleBridgeRequest(client, data) {
  const handler = handlers[data.request];
  if (!handler) {
    reply({ id: data.id, ok: false, error: 'unknown_request' });
    return;
  }
  try {
    const result = await handler(client, data.payload || {});
    reply({ id: data.id, ok: true, data: result });
  } catch (err) {
    reply({ id: data.id, ok: false, error: err.message || 'bridge_error' });
  }
}

module.exports = { handleBridgeRequest, registerBridgeHandler, handlers };
