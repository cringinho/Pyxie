const { SlashCommandBuilder } = require('discord.js');
const { CRINGELANDIA_GUILD_ID } = require('../config/scopes');
const { getLanguage } = require('../utils/i18n');
const holidayEvents = require('../services/holidayEventsService');

const slashData = new SlashCommandBuilder()
  .setName('py-natal')
  .setDescription('Check your Christmas Passport coupons, daily quests and giveaway tickets (Cringelândia)')
  .setDescriptionLocalizations({
    'pt-BR': 'Veja seu Passaporte de Natal, quests diárias, cupons e bilhetes do sorteio (Cringelândia)',
  });

function buildResponse(guildId, userId) {
  const lang = getLanguage(guildId, userId) === 'en' ? 'en' : 'pt';
  const progress = holidayEvents.getUserProgress(guildId, userId);
  const tree = holidayEvents.getUserTree(guildId, userId);
  const embed = holidayEvents.buildChristmasPassportPreviewEmbed({
    coupons: progress.coupons,
    daily: progress.daily,
    cfg: progress.cfg,
    lang,
  });
  embed.addFields({
    name: lang === 'en' ? '🎄 Your Christmas Tree' : '🎄 Sua Árvore de Natal',
    value:
      lang === 'en'
        ? `\`${tree.count}\` sealed letter(s) waiting until **${tree.unlockDateBr}**! Use \`/py-arvore\` or the button below.`
        : `\`${tree.count}\` cartinha(s) lacrada(s) aguardando **${tree.unlockDateBr}**! Use \`/py-arvore\` ou o botão abaixo.`,
  });
  return {
    embeds: [embed],
    components: [holidayEvents.buildTreeDiscoveryRow(lang)],
  };
}

module.exports = {
  name: 'py-natal',
  aliases: ['natal', 'christmas', 'passaporte'],
  category: 'social',
  guildScope: [CRINGELANDIA_GUILD_ID],
  description: 'Check your Christmas Passport coupons and daily quests',
  data: slashData,
  async executeSlash({ interaction }) {
    const payload = buildResponse(interaction.guildId, interaction.user.id);
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply(payload);
    } else {
      await interaction.reply(payload);
    }
  },
  async executePrefix({ message }) {
    const payload = buildResponse(message.guildId, message.author.id);
    await message.reply(payload);
  },
};
