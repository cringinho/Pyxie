const { EmbedBuilder } = require('discord.js');
const { t } = require('../../utils/i18n');

const AUTO_DELETE_MS = 3 * 60 * 1000; // 3 minutos
const CHANNEL_COOLDOWN_MS = 30 * 1000; // 30 s por canal para evitar spam

// Casa mensagens terminadas em "parceria?" ou "partnership?" (ignora espaços finais)
const PARTNERSHIP_QUESTION_RE = /\b(?:parceria|partnership)\s*\?\s*$/i;

const channelCooldowns = new Map();

function matchesPartnershipQuestion(content) {
  if (!content || typeof content !== 'string') return false;
  const trimmed = content.trim();
  if (!trimmed || trimmed.startsWith('/') || /^py!/i.test(trimmed)) return false;
  return PARTNERSHIP_QUESTION_RE.test(trimmed);
}

function buildPartnershipGuideEmbed(message, config = {}) {
  const requestChannelId = config?.channels?.requestChannelId || config?.channels?.publishedChannelId || '';
  const channelLine = requestChannelId
    ? t('partnerships.autoReplyChannelLine', message, { channel: `<#${requestChannelId}>` })
    : '';

  return new EmbedBuilder()
    .setColor(0xec4899)
    .setTitle(t('partnerships.autoReplyTitle', message))
    .setDescription(t('partnerships.autoReplyBody', message, { channelLine }))
    .setFooter({ text: t('partnerships.autoReplyFooter', message) });
}

async function handlePartnershipQuestion(message, { getConfig, now = Date.now(), ttlMs = AUTO_DELETE_MS, cooldownMs = CHANNEL_COOLDOWN_MS } = {}) {
  if (!message || !message.guild || message.author?.bot) return null;
  if (!matchesPartnershipQuestion(message.content)) return null;

  const channelId = message.channelId || message.channel?.id;
  if (channelId) {
    const lastSent = channelCooldowns.get(channelId) || 0;
    if (now - lastSent < cooldownMs) return null;
    channelCooldowns.set(channelId, now);
  }

  const config = typeof getConfig === 'function' ? getConfig() : {};
  const embed = buildPartnershipGuideEmbed(message, config);

  const sent = await message.reply({
    embeds: [embed],
    allowedMentions: { repliedUser: true, parse: [] },
  });

  if (sent && typeof sent.delete === 'function' && ttlMs > 0) {
    const timer = setTimeout(() => {
      sent.delete().catch(() => {});
    }, ttlMs);
    if (typeof timer.unref === 'function') timer.unref();
  }

  return sent;
}

function clearCooldowns() {
  channelCooldowns.clear();
}

module.exports = {
  AUTO_DELETE_MS,
  CHANNEL_COOLDOWN_MS,
  matchesPartnershipQuestion,
  buildPartnershipGuideEmbed,
  handlePartnershipQuestion,
  clearCooldowns,
};
