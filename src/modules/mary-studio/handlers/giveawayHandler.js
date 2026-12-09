const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} = require('discord.js');
const { tl, storeName } = require('../utils/storeText');

class GiveawayHandler {
  constructor() {
    this.manager = null;
  }

  init(manager) {
    this.manager = manager;

    if (this.manager.ctx?.registerListener) {
      this.manager.ctx.registerListener('interactionCreate', (interaction) => {
        if (interaction.isButton() && interaction.customId.startsWith('mary_giveaway:')) {
          this.handleGiveawayButton(interaction);
        }
      });
    }

    if (this.manager.ctx?.registerInterval) {
      this.manager.ctx.registerInterval(() => {
        this.checkExpiredGiveaways();
      }, 30 * 1000); // Checa a cada 30 segundos
    }
  }

  enterRow(giveawayId, count, guildId, disabled = false) {
    return new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`mary_giveaway:enter:${giveawayId}`)
        .setLabel(tl('giveaway.enter', guildId, { count }))
        .setStyle(ButtonStyle.Success)
        .setDisabled(Boolean(disabled))
    );
  }

  // post(channelId, body): envio pelo REST quando quem chama é o site (o painel não tem o cliente do bot).
  // O sorteio fica nos dados da loja do servidor (antes caía no arquivo legado e quebrava ao salvar).
  async createGiveaway({ guildId, channelId, prize, durationMinutes = 60, winnersCount = 1 }, { post = null } = {}) {
    if (!guildId) throw new Error('Servidor do sorteio não informado.');
    let channel = null;
    if (!post) {
      if (!this.manager.client) throw new Error('Cliente Discord offline.');
      channel = await this.manager.client.channels.fetch(channelId).catch(() => null);
      if (!channel || typeof channel.send !== 'function') {
        throw new Error('Canal de sorteio não encontrado.');
      }
    }

    const durationMs = (Number(durationMinutes) || 60) * 60 * 1000;
    const endsAt = Date.now() + durationMs;
    const giveawayId = `gw_${Date.now()}`;
    const winners = Number(winnersCount) || 1;
    const loja = storeName(this.manager, guildId);

    const embed = new EmbedBuilder()
      .setColor('#ec4899')
      .setTitle(tl('giveaway.title', guildId, { loja }))
      .setDescription(tl('giveaway.desc', guildId, { prize, winners, ends: `<t:${Math.floor(endsAt / 1000)}:R>` }))
      .setFooter({ text: tl('giveaway.footer', guildId, { loja }) })
      .setTimestamp(new Date(endsAt));

    const row = this.enterRow(giveawayId, 0, guildId);

    const message = post
      ? await post(channelId, { embeds: [embed.toJSON()], components: [row.toJSON()], allowed_mentions: { parse: [] } })
      : await channel.send({ embeds: [embed], components: [row] });

    const storeData = this.manager.loadStoreData(guildId);
    storeData.giveaways = storeData.giveaways || {};
    storeData.giveaways[giveawayId] = {
      id: giveawayId,
      guildId: String(guildId),
      channelId,
      messageId: message.id,
      prize,
      endsAt,
      winnersCount: winners,
      participants: [],
      ended: false,
      winners: [],
    };
    this.manager.saveStoreData(storeData, guildId);

    return { success: true, giveawayId, messageId: message.id };
  }

  async handleGiveawayButton(interaction) {
    const parts = interaction.customId.split(':');
    const giveawayId = parts[2];
    const guildId = interaction.guildId;

    const storeData = this.manager.loadStoreData(guildId);
    const giveaway = storeData.giveaways?.[giveawayId];

    if (!giveaway || giveaway.ended) {
      return interaction.reply({ content: tl('giveaway.ended', interaction), ephemeral: true });
    }

    giveaway.participants = giveaway.participants || [];
    const userId = interaction.user.id;
    const leaving = giveaway.participants.includes(userId);
    giveaway.participants = leaving
      ? giveaway.participants.filter((id) => id !== userId)
      : [...giveaway.participants, userId];
    this.manager.saveStoreData(storeData, guildId);
    await this.updateGiveawayMessage(giveaway, guildId);
    return interaction.reply({ content: tl(leaving ? 'giveaway.left' : 'giveaway.joined', interaction), ephemeral: true });
  }

  async updateGiveawayMessage(giveaway, guildId) {
    if (!this.manager.client) return;
    const channel = await this.manager.client.channels.fetch(giveaway.channelId).catch(() => null);
    if (!channel) return;
    const message = await channel.messages.fetch(giveaway.messageId).catch(() => null);
    if (!message) return;

    const row = this.enterRow(giveaway.id, giveaway.participants.length, guildId, giveaway.ended);
    await message.edit({ components: [row] }).catch(() => {});
  }

  // Varre a loja de cada servidor (antes só o arquivo legado: sorteio de servidor nunca encerrava).
  async checkExpiredGiveaways() {
    for (const guildId of this.manager.listStoreGuildIds()) {
      await this.closeExpired(guildId).catch((err) => console.warn(`[MaryStudio] Sorteio de ${guildId}:`, err.message));
    }
  }

  async closeExpired(guildId) {
    const storeData = this.manager.loadStoreData(guildId);
    const now = Date.now();

    for (const giveaway of Object.values(storeData.giveaways || {})) {
      if (giveaway.ended || giveaway.endsAt > now) continue;
      giveaway.ended = true;

      const participants = giveaway.participants || [];
      const count = Math.min(giveaway.winnersCount || 1, participants.length);
      const shuffled = [...participants].sort(() => 0.5 - Math.random());
      const winners = shuffled.slice(0, count);
      giveaway.winners = winners;
      this.manager.saveStoreData(storeData, guildId);

      // Notifica no canal
      if (!this.manager.client) continue;
      const channel = await this.manager.client.channels.fetch(giveaway.channelId).catch(() => null);
      if (!channel) continue;
      const mentions = winners.map((id) => `<@${id}>`).join(', ');
      const loja = storeName(this.manager, guildId);
      const resultEmbed = new EmbedBuilder()
        .setColor('#10b981')
        .setTitle(tl('giveaway.resultTitle', guildId, { loja }))
        .setDescription(tl('giveaway.resultDesc', guildId, {
          prize: giveaway.prize,
          winners: mentions || tl('giveaway.noParticipants', guildId),
        }))
        .setTimestamp();

      // Só os ganhadores são marcados.
      await channel.send({
        content: mentions || undefined,
        embeds: [resultEmbed],
        allowedMentions: { users: winners },
      }).catch(() => {});
      await this.updateGiveawayMessage(giveaway, guildId);
    }
  }
}

const instance = new GiveawayHandler();
module.exports = instance;
