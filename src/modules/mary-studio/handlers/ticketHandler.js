const {
  ChannelType,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} = require('discord.js');

const securityGuard = require('../utils/securityGuard');
const robloxHelper = require('../utils/robloxHelper');
const { tl, storeName } = require('../utils/storeText');

class TicketHandler {
  constructor() {
    this.manager = null;
  }

  init(manager) {
    this.manager = manager;

    if (this.manager.ctx?.registerListener) {
      this.manager.ctx.registerListener('interactionCreate', (interaction) => {
        if (interaction.isButton() && interaction.customId.startsWith('mary_ticket:')) {
          this.handleTicketButton(interaction);
        }
      });
    }
  }

  async openTicket(interaction) {
    const guild = interaction.guild;
    if (!guild) {
      return interaction.reply({ content: tl('ticket.guildOnly', interaction), ephemeral: true });
    }

    const config = this.manager.loadConfig(interaction.guildId);
    if (!config.featureFlags?.ticketModule) {
      return interaction.reply({
        content: tl('ticket.disabled', interaction),
        ephemeral: true,
      });
    }

    await interaction.deferReply({ ephemeral: true });

    const sanitizedName = interaction.user.username.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 15) || 'cliente';
    const channelName = `🛒・compra-${sanitizedName}`;

    // Checa se já tem ticket aberto
    const existingChannel = guild.channels.cache.find(
      (c) => c.name === channelName && c.type === ChannelType.GuildText
    );
    if (existingChannel) {
      return interaction.editReply({
        content: tl('ticket.alreadyOpen', interaction, { channel: `<#${existingChannel.id}>` }),
      });
    }

    // Configura permissões
    const permissionOverwrites = [
      {
        id: guild.id,
        deny: [PermissionFlagsBits.ViewChannel],
      },
      {
        id: interaction.user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.ReadMessageHistory,
        ],
      },
    ];

    if (guild.members.me) {
      permissionOverwrites.push({
        id: guild.members.me.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.EmbedLinks,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.ManageChannels,
        ],
      });
    }

    try {
      const parentCategory = config.channelTickets || null;
      const ticketChannel = await guild.channels.create({
        name: channelName,
        type: ChannelType.GuildText,
        parent: parentCategory,
        permissionOverwrites,
        topic: tl('ticket.topic', interaction.guildId, { tag: interaction.user.tag, id: interaction.user.id }),
      });

      // Salva no banco de tickets
      const storeData = this.manager.loadStoreData(interaction.guildId);
      const ticketId = `ticket_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      storeData.tickets[ticketId] = {
        id: ticketId,
        channelId: ticketChannel.id,
        customerId: interaction.user.id,
        customerTag: interaction.user.tag,
        status: 'open',
        createdAt: Date.now(),
      };
      this.manager.saveStoreData(storeData, interaction.guildId);

      // Monta embed inicial do ticket (no idioma do servidor: o canal é compartilhado com a equipe)
      const g = interaction.guildId;
      const loja = storeName(this.manager, g);
      const initialEmbed = new EmbedBuilder()
        .setColor('#ec4899')
        .setTitle(tl('ticket.title', g, { loja }))
        .setDescription(tl('ticket.welcome', g, { user: `<@${interaction.user.id}>` }))
        .setFooter({ text: tl('ticket.footer', g, { loja }) })
        .setTimestamp();

      // Painel PIX se configurado
      if (config.pixKey) {
        const pixPayload = robloxHelper.generatePixPayload({
          key: config.pixKey,
          name: config.pixName || loja.toUpperCase().slice(0, 25),
          city: config.pixCity || 'SAO PAULO',
        });
        if (pixPayload) {
          initialEmbed.addFields({
            name: tl('ticket.pixField', g),
            value: tl('ticket.pixValue', g, { key: config.pixKey, payload: pixPayload }),
            inline: false,
          });
        }
      }

      // Linhas de Ações do Ticket (macros para a equipe e ações para o cliente)
      const maryMacroRow1 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`mary_ticket:macro:saudacao:${ticketId}`)
          .setLabel(tl('ticket.btnChecking', g))
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId(`mary_ticket:macro:pendente:${ticketId}`)
          .setLabel(tl('ticket.btnBought', g))
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId(`mary_ticket:macro:regional:${ticketId}`)
          .setLabel(tl('ticket.btnRegional', g))
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId(`mary_ticket:confirm_pay:${ticketId}`)
          .setLabel(tl('ticket.btnPaid', g))
          .setStyle(ButtonStyle.Success)
      );

      const maryMacroRow2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`mary_ticket:deliver:${ticketId}`)
          .setLabel(tl('ticket.btnDeliver', g))
          .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
          .setCustomId(`mary_ticket:request_review:${ticketId}`)
          .setLabel(tl('ticket.btnAskReview', g))
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId(`mary_ticket:close:${ticketId}`)
          .setLabel(tl('ticket.btnClose', g))
          .setStyle(ButtonStyle.Danger)
      );

      await ticketChannel.send({
        content: `<@${interaction.user.id}>`,
        embeds: [initialEmbed],
        components: [maryMacroRow1, maryMacroRow2],
      });

      return interaction.editReply({
        content: tl('ticket.opened', interaction, { channel: `<#${ticketChannel.id}>` }),
      });
    } catch (err) {
      console.error('[TicketHandler] Erro ao criar ticket:', err);
      return interaction.editReply({
        content: tl('ticket.createFailed', interaction),
      });
    }
  }

  async handleTicketButton(interaction) {
    const parts = interaction.customId.split(':');
    const action = parts[1];
    const subAction = parts[2];
    const ticketId = parts[3] || parts[2];

    const isStaff = securityGuard.isStoreStaff(interaction.user.id, interaction.member);
    const g = interaction.guildId;
    const loja = storeName(this.manager, g);

    // 1. Macros exclusivas da equipe
    if (action === 'macro') {
      if (!isStaff) {
        return interaction.reply({
          content: tl('ticket.staffOnlyMacros', interaction),
          ephemeral: true,
        });
      }

      if (subAction === 'saudacao') {
        return interaction.reply({
          content: tl('ticket.macroChecking', g, { loja }),
        });
      }
      if (subAction === 'pendente') {
        return interaction.reply({
          content: tl('ticket.macroBought', g),
        });
      }
      if (subAction === 'regional') {
        return interaction.reply({
          content: tl('ticket.macroRegional', g),
        });
      }
    }

    // 2. Confirmação de Pagamento
    if (action === 'confirm_pay') {
      if (!isStaff) {
        return interaction.reply({ content: tl('ticket.staffOnlyPay', interaction), ephemeral: true });
      }
      const embed = new EmbedBuilder()
        .setColor('#10b981')
        .setTitle(tl('ticket.paidTitle', g))
        .setDescription(tl('ticket.paidDesc', g))
        .setTimestamp();
      return interaction.reply({ embeds: [embed] });
    }

    // 3. Robux Entregues
    if (action === 'deliver') {
      if (!isStaff) {
        return interaction.reply({ content: tl('ticket.staffOnlyDeliver', interaction), ephemeral: true });
      }

      const config = this.manager.loadConfig(interaction.guildId);
      const storeData = this.manager.loadStoreData(interaction.guildId);
      const ticket = storeData.tickets[ticketId];

      // Entrega cargo @Cliente se configurado
      if (ticket?.customerId && config.roleClient && interaction.guild) {
        const member = await interaction.guild.members.fetch(ticket.customerId).catch(() => null);
        if (member && member.roles) {
          await member.roles.add(config.roleClient).catch(() => {});
        }
      }

      const embed = new EmbedBuilder()
        .setColor('#8b5cf6')
        .setTitle(tl('ticket.deliveredTitle', g))
        .setDescription(tl('ticket.deliveredDesc', g, { loja }))
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }

    // 4. Pedir Avaliação
    if (action === 'request_review') {
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('mary_review:open_modal')
          .setLabel(tl('ticket.btnLeaveReview', g))
          .setStyle(ButtonStyle.Success)
      );

      return interaction.reply({
        content: tl('ticket.reviewPrompt', g),
        components: [row],
      });
    }

    // 5. Fechar Ticket
    if (action === 'close') {
      await interaction.reply({ content: tl('ticket.closing', g) });
      const storeData = this.manager.loadStoreData(interaction.guildId);
      if (storeData.tickets[ticketId]) {
        storeData.tickets[ticketId].status = 'closed';
        storeData.tickets[ticketId].closedAt = Date.now();
        this.manager.saveStoreData(storeData, g);
      }

      setTimeout(() => {
        interaction.channel?.delete(tl('ticket.closeReason', g, { loja })).catch(() => {});
      }, 5000);
    }
  }
}

const instance = new TicketHandler();
module.exports = instance;

