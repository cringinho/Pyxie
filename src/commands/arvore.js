const { SlashCommandBuilder } = require('discord.js');
const { CRINGELANDIA_GUILD_ID } = require('../config/scopes');
const { getLanguage } = require('../utils/i18n');
const holidayEvents = require('../services/holidayEventsService');

const slashData = new SlashCommandBuilder()
  .setName('py-arvore')
  .setDescription('View your Christmas Tree, leave sealed letters/images and open them on Dec 24 (Cringelândia)')
  .setDescriptionLocalizations({
    'pt-BR': 'Veja sua Árvore de Natal, deixe cartinhas/imagens lacradas e abra em 24/12 (Cringelândia)',
  })
  .addSubcommand((sub) =>
    sub
      .setName('ver')
      .setDescription('View your Christmas Tree or another member tree')
      .setDescriptionLocalizations({
        'pt-BR': 'Ver a sua Árvore de Natal ou a árvore de outra pessoa',
      })
      .addUserOption((opt) =>
        opt
          .setName('usuario')
          .setDescription('Member whose Christmas Tree you want to see')
          .setDescriptionLocalizations({ 'pt-BR': 'Membro dono da árvore que você quer ver' })
          .setRequired(false)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName('escrever')
      .setDescription('Leave a sealed Christmas letter (and optional image) on someone else tree')
      .setDescriptionLocalizations({
        'pt-BR': 'Deixar uma cartinha lacrada (com imagem opcional) na árvore de alguém',
      })
      .addUserOption((opt) =>
        opt
          .setName('usuario')
          .setDescription('Member who will receive the letter on their tree')
          .setDescriptionLocalizations({ 'pt-BR': 'Membro que vai receber a cartinha na árvore' })
          .setRequired(true)
      )
      .addStringOption((opt) =>
        opt
          .setName('mensagem')
          .setDescription('Message to hang sealed until Christmas Eve (Dec 24)')
          .setDescriptionLocalizations({ 'pt-BR': 'Mensagem que ficará lacrada até 24/12 (Véspera de Natal)' })
          .setRequired(true)
          .setMaxLength(800)
      )
      .addAttachmentOption((opt) =>
        opt
          .setName('imagem')
          .setDescription('Optional image or art to hang with your letter')
          .setDescriptionLocalizations({ 'pt-BR': 'Imagem ou arte opcional para pendurar com a cartinha' })
          .setRequired(false)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName('abrir')
      .setDescription('Open your sealed Christmas Tree letters (available starting Dec 24)')
      .setDescriptionLocalizations({
        'pt-BR': 'Abrir as cartinhas da sua Árvore de Natal (liberado em 24/12)',
      })
  );

function buildTreeViewPayload(guildId, targetUser, lang = 'pt') {
  const targetId = targetUser.id;
  const info = holidayEvents.getUserTree(guildId, targetId);
  const embed = holidayEvents.buildTreeEmbed({
    guildId,
    ownerUserId: targetId,
    ownerLabel: targetUser.username || targetId,
    lang,
  });
  const components = holidayEvents.buildTreeActionRows({
    ownerUserId: targetId,
    unlocked: info.unlocked,
    count: info.count,
    lang,
  });
  return { embeds: [embed], components, allowedMentions: { parse: [] } };
}

async function replySmart(interaction, payload) {
  if (interaction.deferred || interaction.replied) {
    return interaction.editReply(payload);
  }
  return interaction.reply(payload);
}

module.exports = {
  name: 'py-arvore',
  aliases: ['arvore', 'tree', 'cartinhas'],
  category: 'social',
  guildScope: [CRINGELANDIA_GUILD_ID],
  description: 'View Christmas Trees, leave sealed letters/images and open them on Dec 24',
  data: slashData,

  async executeSlash({ interaction }) {
    const guildId = interaction.guildId;
    const lang = getLanguage(guildId, interaction.user.id) === 'en' ? 'en' : 'pt';
    const sub = interaction.options.getSubcommand(false) || 'ver';

    if (guildId !== CRINGELANDIA_GUILD_ID) {
      return replySmart(interaction, {
        content: lang === 'en' ? '🎄 Christmas Trees are exclusive to Cringelândia!' : '🎄 As Árvores de Natal são exclusivas da Cringelândia!',
        ephemeral: true,
      });
    }

    if (sub === 'abrir') {
      const payload = holidayEvents.buildTreeLetterReaderPayload({
        guildId,
        ownerUserId: interaction.user.id,
        page: 0,
        lang,
      });
      return replySmart(interaction, payload);
    }

    if (sub === 'escrever') {
      const target = interaction.options.getUser('usuario', true);
      const text = interaction.options.getString('mensagem', true);
      const attachment = interaction.options.getAttachment('imagem');
      let imageUrl = '';
      if (attachment) {
        const isImg = String(attachment.contentType || '').startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(attachment.name || '');
        if (!isImg) {
          return replySmart(interaction, {
            content: lang === 'en' ? '⚠️ Please attach an image file (PNG, JPG, GIF or WebP).' : '⚠️ Anexe um arquivo de imagem válido (PNG, JPG, GIF ou WebP).',
            ephemeral: true,
          });
        }
        imageUrl = attachment.url || '';
      }

      const res = holidayEvents.addTreeLetter(guildId, target.id, {
        fromUserId: interaction.user.id,
        fromName: interaction.user.username,
        text,
        imageUrl,
      });
      if (!res.ok) {
        const errs = {
          self_letter_forbidden: lang === 'en' ? '🙅 You cannot leave a letter on your own tree!' : '🙅 Ei! Não vale deixar cartinha na sua própria árvore — escolha a de outra pessoa!',
          sender_limit_reached: lang === 'en' ? '💌 You already left 2 letters on this tree!' : '💌 Você já deixou 2 cartinhas nessa árvore!',
          trees_disabled: lang === 'en' ? '⏸️ Christmas Trees are paused right now.' : '⏸️ As Árvores de Natal estão pausadas no momento.',
          empty_letter: lang === 'en' ? '⚠️ Write a message or attach an image.' : '⚠️ Escreva uma mensagem ou anexe uma imagem.',
        };
        return replySmart(interaction, { content: errs[res.reason] || '❌ Error.', ephemeral: true });
      }

      const E = holidayEvents.HOLIDAY_EMOJIS;
      const unlockBr = holidayEvents.getUserTree(guildId, target.id).unlockDateBr;
      return replySmart(interaction, {
        content:
          lang === 'en'
            ? `${E.pinkGift} Sealed letter hung on <@${target.id}>'s tree! It will unlock on **${unlockBr}**.`
            : `${E.pinkGift} Cartinha lacrada e pendurada na árvore de <@${target.id}>! Ela só poderá ser aberta em **${unlockBr}** (Véspera de Natal).`,
        ephemeral: true,
        allowedMentions: { parse: [] },
      });
    }

    const target = interaction.options.getUser('usuario') || interaction.user;
    return replySmart(interaction, buildTreeViewPayload(guildId, target, lang));
  },

  async executePrefix({ message }) {
    const guildId = message.guildId;
    const lang = getLanguage(guildId, message.author.id) === 'en' ? 'en' : 'pt';
    if (guildId !== CRINGELANDIA_GUILD_ID) return;
    const target = message.mentions?.users?.first() || message.author;
    await message.reply(buildTreeViewPayload(guildId, target, lang));
  },
};
