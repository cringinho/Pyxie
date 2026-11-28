const { ChannelType, PermissionFlagsBits } = require('discord.js');
const { readJson, writeJsonAtomic } = require('../../utils/atomicJson');
const { dataPath } = require('../../utils/dataDir');

const CONFIG_FILE = () => dataPath('dynamicVoiceConfig.json');
const createdChannels = new Map(); // channelId -> { guildId, ownerId }

function loadAllConfigs() {
  return readJson(CONFIG_FILE(), {});
}

function getGuildDynamicVoiceConfig(guildId) {
  const all = loadAllConfigs();
  const cfg = all[String(guildId)] || {};
  return {
    enabled: Boolean(cfg.enabled),
    hubChannelId: cfg.hubChannelId || '',
    categoryId: cfg.categoryId || '',
    nameTemplate: cfg.nameTemplate || '🔊 {user}',
    userLimit: Number.isFinite(Number(cfg.userLimit)) ? Math.max(0, Math.min(99, Number(cfg.userLimit))) : 0,
  };
}

function setGuildDynamicVoiceConfig(guildId, patch = {}) {
  const all = loadAllConfigs();
  const current = getGuildDynamicVoiceConfig(guildId);
  const next = {
    enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : current.enabled,
    hubChannelId: patch.hubChannelId !== undefined ? String(patch.hubChannelId || '').trim() : current.hubChannelId,
    categoryId: patch.categoryId !== undefined ? String(patch.categoryId || '').trim() : current.categoryId,
    nameTemplate: patch.nameTemplate !== undefined ? String(patch.nameTemplate || '🔊 {user}').slice(0, 60) : current.nameTemplate,
    userLimit: patch.userLimit !== undefined ? Math.max(0, Math.min(99, Number(patch.userLimit) || 0)) : current.userLimit,
  };
  all[String(guildId)] = next;
  writeJsonAtomic(CONFIG_FILE(), all);
  return next;
}

function formatChannelName(template, member) {
  const rawName = member?.displayName || member?.user?.globalName || member?.user?.username || 'Voice';
  const safeName = String(rawName).replace(/[^\p{L}\p{N}\s._-]/gu, '').trim().slice(0, 24) || 'Voice';
  return String(template || '🔊 {user}').replaceAll('{user}', safeName).slice(0, 96);
}

async function handleVoiceStateUpdate(oldState, newState) {
  const guild = newState?.guild || oldState?.guild;
  if (!guild) return;

  // 1. Limpa canal temporário que ficou vazio
  const leftChannel = oldState?.channel;
  if (leftChannel && createdChannels.has(leftChannel.id)) {
    const humans = leftChannel.members ? leftChannel.members.filter((m) => !m.user?.bot).size : 0;
    if (humans === 0) {
      createdChannels.delete(leftChannel.id);
      await leftChannel.delete('Dynamic voice channel empty').catch(() => {});
    }
  }

  // 2. Cria canal temporário quando alguém entra no canal hub ("➕ Create Voice")
  const joinedChannel = newState?.channel;
  const member = newState?.member;
  if (!joinedChannel || !member || member.user?.bot) return;
  if (oldState?.channelId === newState?.channelId) return;

  const cfg = getGuildDynamicVoiceConfig(guild.id);
  if (!cfg.enabled || !cfg.hubChannelId || joinedChannel.id !== cfg.hubChannelId) return;

  const parentId = cfg.categoryId || joinedChannel.parentId || null;
  const name = formatChannelName(cfg.nameTemplate, member);

  const tempChannel = await guild.channels.create({
    name,
    type: ChannelType.GuildVoice,
    parent: parentId || undefined,
    userLimit: cfg.userLimit || 0,
    permissionOverwrites: [
      {
        id: member.id,
        allow: [
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.MoveMembers,
          PermissionFlagsBits.MuteMembers,
          PermissionFlagsBits.Connect,
          PermissionFlagsBits.Speak,
        ],
      },
    ],
  }).catch(() => null);

  if (!tempChannel) return;
  createdChannels.set(tempChannel.id, { guildId: guild.id, ownerId: member.id });

  await member.voice?.setChannel(tempChannel).catch(async () => {
    createdChannels.delete(tempChannel.id);
    await tempChannel.delete('Failed to move creator').catch(() => {});
  });
}

module.exports = {
  id: 'dynamic-voice',
  name: { 'pt-BR': 'Calls Dinâmicas', en: 'Dynamic Voice Calls' },
  description: {
    'pt-BR': 'Cria salas de voz temporárias automaticamente quando alguém entra no canal hub e remove quando esvaziam.',
    en: 'Automatically creates temporary voice rooms when someone joins the hub channel and deletes them when empty.',
  },
  category: 'social',
  icon: '🔊',
  version: '1.0.0',
  author: 'Pyxie Team',
  defaultEnabled: true,
  guildScope: null,

  getGuildDynamicVoiceConfig,
  setGuildDynamicVoiceConfig,
  handleVoiceStateUpdate,
  _createdChannels: createdChannels,

  async onLoad(ctx) {
    if (ctx && typeof ctx.registerListener === 'function') {
      ctx.registerListener('voiceStateUpdate', (oldState, newState) => {
        handleVoiceStateUpdate(oldState, newState).catch(() => {});
      });
    }
  },

  async onUnload() {
    createdChannels.clear();
  },
};
