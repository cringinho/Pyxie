const {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  EmbedBuilder,
} = require('discord.js');
const { tl, storeName } = require('../utils/storeText');

class ReviewHandler {
  constructor() {
    this.manager = null;
  }

  init(manager) {
    this.manager = manager;

    if (this.manager.ctx?.registerListener) {
      this.manager.ctx.registerListener('interactionCreate', (interaction) => {
        if (
          interaction.isButton() &&
          (interaction.customId === 'mary_review:open_modal' || interaction.customId.startsWith('mary_btn:open_review'))
        ) {
          this.openReviewModal(interaction);
        } else if (interaction.isModalSubmit() && interaction.customId === 'mary_modal:review') {
          this.handleReviewSubmit(interaction);
        }
      });
    }
  }

  async openReviewModal(interaction) {
    const modal = new ModalBuilder()
      .setCustomId('mary_modal:review')
      .setTitle(tl('review.modalTitle', interaction));

    const starsInput = new TextInputBuilder()
      .setCustomId('review_stars')
      .setLabel(tl('review.starsLabel', interaction))
      .setPlaceholder(tl('review.starsPlaceholder', interaction))
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
      .setMinLength(1)
      .setMaxLength(1);

    const commentInput = new TextInputBuilder()
      .setCustomId('review_comment')
      .setLabel(tl('review.commentLabel', interaction))
      .setPlaceholder(tl('review.commentPlaceholder', interaction))
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true)
      .setMaxLength(500);

    const proofInput = new TextInputBuilder()
      .setCustomId('review_proof')
      .setLabel(tl('review.proofLabel', interaction))
      .setPlaceholder(tl('review.proofPlaceholder', interaction))
      .setStyle(TextInputStyle.Short)
      .setRequired(false);

    modal.addComponents(
      new ActionRowBuilder().addComponents(starsInput),
      new ActionRowBuilder().addComponents(commentInput),
      new ActionRowBuilder().addComponents(proofInput)
    );

    return interaction.showModal(modal);
  }

  async handleReviewSubmit(interaction) {
    const rawStars = interaction.fields.getTextInputValue('review_stars');
    const comment = interaction.fields.getTextInputValue('review_comment');
    const proofUrl = interaction.fields.getTextInputValue('review_proof')?.trim() || '';

    const starsNum = Math.max(1, Math.min(5, parseInt(rawStars, 10) || 5));
    const starString = '⭐'.repeat(starsNum);

    const storeData = this.manager.loadStoreData(interaction.guildId);
    storeData.reviews = storeData.reviews || [];

    const reviewIndex = storeData.reviews.length + 1;
    const reviewRecord = {
      id: `rev_${Date.now()}`,
      index: reviewIndex,
      customerId: interaction.user.id,
      customerTag: interaction.user.tag,
      stars: starsNum,
      comment,
      proofUrl,
      createdAt: Date.now(),
    };

    storeData.reviews.push(reviewRecord);
    this.manager.saveStoreData(storeData, interaction.guildId);

    const config = this.manager.loadConfig(interaction.guildId);

    // Se houver canal de avaliações configurado (ou auto-descoberto), posta o card oficial
    if (interaction.guild) {
      let targetChannelId = config.channelReviews;
      if (!targetChannelId && interaction.guild.channels?.cache) {
        const channelsList = typeof interaction.guild.channels.cache.values === 'function'
          ? Array.from(interaction.guild.channels.cache.values())
          : (Array.isArray(interaction.guild.channels.cache) ? interaction.guild.channels.cache : []);

        const autoFound = channelsList.find(
          (c) => (typeof c.isTextBased === 'function' ? c.isTextBased() : true) &&
            (c.name?.includes('avaliac') || c.name?.includes('avaliaç') || c.name?.includes('review') || c.name?.includes('feedback'))
        );
        if (autoFound) targetChannelId = autoFound.id;
      }

      if (targetChannelId) {
        const channel = await interaction.guild.channels.fetch(targetChannelId).catch(() => null);
        if (channel && typeof channel.send === 'function') {
          const sum = storeData.reviews.reduce((acc, r) => acc + (Number(r.stars) || 5), 0);
          const avg = (sum / storeData.reviews.length).toFixed(1);

          const g = interaction.guildId;
          const loja = storeName(this.manager, g);
          const embed = new EmbedBuilder()
            .setColor('#f59e0b')
            .setTitle(tl('review.cardTitle', g, { n: String(reviewIndex), loja }))
            .setDescription(tl('review.cardDesc', g, {
              user: `<@${interaction.user.id}>`,
              tag: interaction.user.tag,
              stars: starString,
              score: starsNum,
              // Depoimento em citação: cada linha ganha o seu ">".
              comment: String(comment).split('\n').join('\n> '),
            }))
            .setFooter({ text: tl('review.cardFooter', g, { loja, total: storeData.reviews.length, avg }) })
            .setTimestamp();

          if (proofUrl && proofUrl.startsWith('http')) {
            embed.setImage(proofUrl);
          }

          await channel.send({ embeds: [embed] }).catch(() => {});
        }
      }
    }

    return interaction.reply({
      content: tl('review.thanks', interaction, { stars: starString }),
      ephemeral: true,
    });
  }
}

const instance = new ReviewHandler();
module.exports = instance;

