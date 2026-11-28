const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  PermissionFlagsBits,
  SlashCommandBuilder,
} = require('discord.js');
const { getLanguage, setGuildLanguage, getUserLanguage, setUserLanguage } = require('../utils/i18n');
const { LANGUAGE } = require('./commandNames');
const { PYXIE_COLORS, pyxieFooter } = require('../utils/pyxieVoice');

const LANG_LABELS = {
  en: '🇺🇸 English',
  es: '🇪🇸 Español',
  pt: '🇧🇷 Português (Brasil)',
};

function buildLanguageView(guildId, userId = null) {
  const serverLang = getLanguage(guildId);
  const userLang = userId ? getUserLanguage(userId) : null;
  const activeLang = userLang || serverLang;

  const titles = {
    pt: '🌐 Configuração de Idioma',
    es: '🌐 Configuración de Idioma',
    en: '🌐 Language Configuration',
  };

  const serverLabel = LANG_LABELS[serverLang] || LANG_LABELS.en;
  const personalLabel = userLang
    ? LANG_LABELS[userLang]
    : activeLang === 'pt'
      ? 'Seguir servidor'
      : activeLang === 'es'
        ? 'Seguir servidor'
        : 'Follow server';

  const desc =
    activeLang === 'pt'
      ? [
          '### 🌐 Idioma pessoal e do servidor',
          '',
          `> **Seu idioma pessoal:** ${personalLabel}`,
          `> **Idioma do servidor:** ${serverLabel}`,
          '',
          '-# Qualquer pessoa pode escolher o próprio idioma nos botões de cima (`EN`, `ES`, `PT-BR`). A linha de baixo altera o padrão do servidor (exige **Gerenciar Servidor**).',
        ].join('\n')
      : activeLang === 'es'
        ? [
            '### 🌐 Idioma personal y del servidor',
            '',
            `> **Tu idioma personal:** ${personalLabel}`,
            `> **Idioma del servidor:** ${serverLabel}`,
            '',
            '-# Cualquier persona puede elegir su propio idioma arriba (`EN`, `ES`, `PT-BR`). La fila de abajo cambia el idioma del servidor (requiere **Administrar Servidor**).',
          ].join('\n')
        : [
            '### 🌐 Personal & Server Language',
            '',
            `> **Your personal language:** ${personalLabel}`,
            `> **Server language:** ${serverLabel}`,
            '',
            '-# Anyone can set their own language on the top row (`EN`, `ES`, `PT-BR`). The bottom row changes the server default (requires **Manage Server**).',
          ].join('\n');

  const embed = new EmbedBuilder()
    .setColor(PYXIE_COLORS.lilac || '#a855f7')
    .setTitle(titles[activeLang] || titles.en)
    .setDescription(desc)
    .setFooter({ text: pyxieFooter(activeLang === 'pt' ? 'Idioma salvo por usuário e servidor' : activeLang === 'es' ? 'Idioma guardado por usuario y servidor' : 'Saved per user and per server') })
    .setTimestamp();

  const personalRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`lang_user:en:${guildId}`)
      .setLabel('My lang: EN 🇺🇸')
      .setStyle(userLang === 'en' ? ButtonStyle.Primary : ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`lang_user:es:${guildId}`)
      .setLabel('Mi idioma: ES 🇪🇸')
      .setStyle(userLang === 'es' ? ButtonStyle.Primary : ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`lang_user:pt:${guildId}`)
      .setLabel('Meu idioma: PT 🇧🇷')
      .setStyle(userLang === 'pt' ? ButtonStyle.Primary : ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`lang_user:auto:${guildId}`)
      .setLabel(activeLang === 'pt' ? 'Padrão' : activeLang === 'es' ? 'Auto' : 'Default')
      .setStyle(!userLang ? ButtonStyle.Success : ButtonStyle.Secondary)
  );

  const serverRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`lang_set:en:${guildId}`)
      .setLabel('Server: EN 🇺🇸')
      .setStyle(serverLang === 'en' ? ButtonStyle.Primary : ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`lang_set:es:${guildId}`)
      .setLabel('Server: ES 🇪🇸')
      .setStyle(serverLang === 'es' ? ButtonStyle.Primary : ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`lang_set:pt:${guildId}`)
      .setLabel('Server: PT 🇧🇷')
      .setStyle(serverLang === 'pt' ? ButtonStyle.Primary : ButtonStyle.Secondary)
  );

  return { embeds: [embed], components: [personalRow, serverRow] };
}

function isLanguageInteraction(interaction) {
  return (
    typeof interaction.customId === 'string' &&
    (interaction.customId.startsWith('lang_set:') || interaction.customId.startsWith('lang_user:'))
  );
}

async function handleLanguageInteraction(interaction) {
  const parts = interaction.customId.split(':');
  const mode = parts[0];
  const targetLang = parts[1];
  const guildId = parts[2] || interaction.guildId;
  const userId = interaction.user?.id || null;

  if (mode === 'lang_user') {
    if (userId) setUserLanguage(userId, targetLang);
    const view = buildLanguageView(guildId, userId);
    return interaction.update(view);
  }

  if (interaction.guild && !interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
    const lang = getLanguage(interaction);
    return interaction.reply({
      content:
        lang === 'pt'
          ? '❌ Você precisa da permissão **Gerenciar Servidor** para mudar o idioma do servidor. Use a linha de cima para o seu idioma pessoal!'
          : lang === 'es'
            ? '❌ Necesitas permiso **Administrar Servidor** para cambiar el idioma del servidor. ¡Usa la fila de arriba para tu idioma personal!'
            : '❌ You need **Manage Server** permissions to change the server language. Use the top row for your personal language!',
      flags: 64,
    });
  }

  if (guildId) {
    setGuildLanguage(guildId, targetLang);
  }

  const view = buildLanguageView(guildId, userId);
  await interaction.update(view);
}

const commandName = LANGUAGE || 'py-language';

module.exports = {
  name: commandName,
  aliases: ['language', 'idioma', 'py-idioma', 'lang', 'py-language', 'py-lang'],
  buildLanguageView,
  isLanguageInteraction,
  handleLanguageInteraction,
  data: new SlashCommandBuilder()
    .setName(commandName)
    .setDescription('Configure your personal or server language (EN, ES, PT-BR).')
    .setDescriptionLocalizations({
      'pt-BR': 'Configura seu idioma pessoal ou o do servidor (EN, ES, PT-BR).',
    })
    .addStringOption((option) =>
      option
        .setName('language')
        .setNameLocalizations({
          'en-US': 'language',
          'en-GB': 'language',
          'pt-BR': 'idioma',
        })
        .setDescription('Choose the language.')
        .setDescriptionLocalizations({
          'en-US': 'Choose the language.',
          'en-GB': 'Choose the language.',
          'pt-BR': 'Escolha o idioma.',
        })
        .setRequired(false)
        .addChoices(
          { name: 'English 🇺🇸', name_localizations: { 'pt-BR': 'Inglês 🇺🇸' }, value: 'en' },
          { name: 'Español 🇪🇸', name_localizations: { 'pt-BR': 'Espanhol 🇪🇸' }, value: 'es' },
          { name: 'Português 🇧🇷', name_localizations: { 'pt-BR': 'Português 🇧🇷' }, value: 'pt' },
          { name: 'Server Default (Reset personal)', name_localizations: { 'pt-BR': 'Padrão do servidor (resetar pessoal)' }, value: 'auto' }
        )
    )
    .addStringOption((option) =>
      option
        .setName('scope')
        .setNameLocalizations({
          'pt-BR': 'escopo',
        })
        .setDescription('Apply to just you (personal) or the whole server (admins).')
        .setDescriptionLocalizations({
          'pt-BR': 'Aplicar só para você (pessoal) ou para todo o servidor (admins).',
        })
        .setRequired(false)
        .addChoices(
          { name: 'Personal (only me)', name_localizations: { 'pt-BR': 'Pessoal (só para mim)' }, value: 'personal' },
          { name: 'Server (admins)', name_localizations: { 'pt-BR': 'Servidor (admins)' }, value: 'server' }
        )
    ),
  async executePrefix({ message, args }) {
    if (!message.guild) {
      return message.reply('Este comando deve ser usado dentro de um servidor.');
    }
    const chosen = args[0]?.toLowerCase();
    const scopeArg = args[1]?.toLowerCase();
    const isServerScope = scopeArg === 'server' || scopeArg === 'servidor';

    if (chosen && ['en', 'english', 'es', 'espanol', 'español', 'spanish', 'pt', 'portugues', 'português', 'auto'].includes(chosen)) {
      const normalized = chosen.startsWith('es') ? 'es' : chosen.startsWith('pt') || chosen.startsWith('port') ? 'pt' : chosen === 'auto' ? 'auto' : 'en';
      if (isServerScope) {
        if (!message.member?.permissions?.has(PermissionFlagsBits.ManageGuild)) {
          return message.reply('❌ You need **Manage Server** permissions to change the server language.');
        }
        setGuildLanguage(message.guild.id, normalized === 'auto' ? 'en' : normalized);
        return message.reply(`✅ Server language set to **${LANG_LABELS[normalized === 'auto' ? 'en' : normalized]}**!`);
      }
      const saved = setUserLanguage(message.author.id, normalized);
      return message.reply(
        saved
          ? `✅ Personal language set to **${LANG_LABELS[saved]}**!`
          : '✅ Personal language reset to server default!'
      );
    }

    const view = buildLanguageView(message.guild.id, message.author?.id);
    await message.reply(view);
  },
  async executeSlash({ interaction }) {
    if (!interaction.guild) {
      return interaction.editReply({ content: 'This command must be run inside a server.' });
    }
    const chosen = interaction.options.getString('language') || interaction.options.getString('idioma');
    const scope = interaction.options.getString('scope') || interaction.options.getString('escopo') || 'personal';

    if (chosen) {
      if (scope === 'server') {
        if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
          return interaction.editReply({
            content: '❌ You need **Manage Server** permissions to change the server language.',
          });
        }
        const saved = setGuildLanguage(interaction.guild.id, chosen === 'auto' ? 'en' : chosen);
        return interaction.editReply({
          content: `✅ Server language updated to **${LANG_LABELS[saved]}**!`,
        });
      }

      const saved = setUserLanguage(interaction.user.id, chosen);
      return interaction.editReply({
        content: saved
          ? `✅ Personal language updated to **${LANG_LABELS[saved]}**!`
          : '✅ Personal language reset to follow the server default!',
      });
    }

    const view = buildLanguageView(interaction.guild.id, interaction.user?.id);
    await interaction.editReply(view);
  },
};
