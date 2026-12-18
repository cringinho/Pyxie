// /py-nitro — cargo personalizado de booster ou da equipe (ADM/MOD), compartilhável com até 3 amigos.
const { SlashCommandBuilder } = require('discord.js');
const manager = require('../manager');
const store = require('../store');

const EPHEMERAL = 64;

const REASONS = {
  disabled: 'as vantagens Nitro estão pausadas no momento. volta depois.',
  not_eligible: 'esse cargo é de quem deu boost no servidor ou é da equipe (ADM/MOD). sem um dos dois, sem cargo — regras da casa.',
  not_booster: 'esse cargo é de quem deu boost no servidor ou é da equipe (ADM/MOD). sem um dos dois, sem cargo — regras da casa.',
  using_friend_role:
    'tu já usa o cargo de um amigo. um por vez, lembra? sai do dele primeiro com `/py-nitro cargo` → remover, aí cria o teu.',
  missing: 'pra criar teu cargo eu preciso de nome e cor. ex.: nome `estrela roxa`, cor `#E60067`.',
  hex: 'essa cor não existe no meu mundo. usa um código tipo `#E60067` (6 letras/números depois do #).',
  name_length: 'o nome precisa ter de 2 a 32 caracteres.',
  name_chars: 'nome sem @, # ou : — é um cargo, não uma menção.',
  name_forbidden: 'esse nome não pode: nada de se passar por staff nem palavrão no cargo.',
  name_staff: 'esse nome já é de um cargo da staff. escolhe outro, criatura.',
  none: 'tu não tem cargo Nitro nenhum agora — nem teu, nem de amigo.',
  wrong_channel: 'convite é no canal de comandos, pra não poluir o chat.',
  bot: 'bot não usa cargo de amigo, coitado.',
  no_role: 'tu ainda não tem cargo pra compartilhar. cria o teu primeiro com `/py-nitro cargo`.',
  self: 'convidar a si mesmo? o cargo já é teu.',
  already_friend: 'essa pessoa já usa teu cargo.',
  full: 'teu cargo já está com 3 amigos (ou convites esperando). tira alguém antes de convidar outro.',
  already_invited: 'já tem um convite esperando essa pessoa. ela tem 24h pra aceitar.',
  guest_has_role: 'essa pessoa já usa um cargo Nitro (o dela ou o de outro amigo). um por vez — ela precisa sair do atual antes.',
  not_friend: 'essa pessoa não está usando teu cargo.',
  assign_failed: 'criei o cargo, mas não consegui colocar ele no teu nome (hierarquia do bot). fala com a staff e tenta editar de novo.',
  delete_failed: 'não consegui apagar o cargo agora. tenta de novo em instantes.',
  remove_failed: 'não consegui tirar o cargo agora. tenta de novo em instantes.',
  fetch_failed: 'não consegui confirmar essa pessoa no servidor agora. tenta de novo em instantes.',
};

async function cargo(interaction) {
  const acao = interaction.options.getString('acao') || 'criar';
  if (acao === 'remover') {
    const res = await manager.removeOrLeave(interaction.member).catch((err) => {
      console.error('[NitroPerks] remover:', err);
      return { ok: false, reason: 'delete_failed' };
    });
    if (!res.ok) return interaction.reply({ content: REASONS[res.reason] || 'não deu.', flags: EPHEMERAL });
    return interaction.reply({
      content: res.left
        ? 'pronto, tu saiu do cargo compartilhado. se um dia der boost (ou entrar pra equipe), cria o teu. 💜'
        : 'cargo apagado. saiu do teu nome e do nome dos amigos junto.',
      flags: EPHEMERAL,
    });
  }
  const nome = interaction.options.getString('nome');
  const cor = interaction.options.getString('cor');
  const iconeEmoji = interaction.options.getString('icone');
  const imagem = interaction.options.getAttachment('imagem');
  let icon = iconeEmoji ? iconeEmoji.trim() : null;
  if (imagem) {
    const check = store.validateIconMeta({
      size: imagem.size,
      width: imagem.width,
      height: imagem.height,
      contentType: imagem.contentType,
    });
    if (!check.ok) {
      const msgs = {
        size: 'a imagem do ícone precisa ter no máximo 256KB.',
        type: 'ícone só em PNG, JPG ou WebP.',
        square: 'a imagem do ícone precisa ser quadrada (largura igual à altura).',
      };
      return interaction.reply({ content: msgs[check.reason], flags: EPHEMERAL });
    }
    icon = imagem.url;
  }
  if (icon && !/^https?:\/\//.test(icon) && !store.validateEmojiIcon(icon).ok) {
    return interaction.reply({ content: 'ícone é um emoji só, ou manda uma imagem quadrada no campo `imagem`.', flags: EPHEMERAL });
  }
  await interaction.deferReply({ flags: EPHEMERAL });
  let res;
  try {
    res = await manager.createOrEditRole(interaction.member, { name: nome, color: cor, icon });
  } catch (err) {
    console.error('[NitroPerks] cargo:', err);
    return interaction.editReply({ content: 'deu ruim aqui do meu lado, tenta de novo em instantes.' });
  }
  if (!res.ok) return interaction.editReply({ content: REASONS[res.reason] || 'não deu, tenta de novo.' });
  const lines = [
    res.created
      ? `pronto! teu cargo **${res.role.name}** nasceu, acima das cores. GIF, imagem e áudio liberados nos canais públicos. 💜`
      : `cargo **${res.role.name}** atualizado. ficou do teu jeito, não acostuma com elogio.`,
  ];
  if (icon && res.iconResult.reason === 'tier') {
    lines.push('o ícone eu guardei: ele só aparece quando o servidor chegar no nível 2 de boost. o resto já vale.');
  } else if (icon && !res.iconResult.applied) {
    lines.push('o ícone não entrou dessa vez, tenta outra imagem/emoji depois.');
  }
  if (res.placed === false) lines.push('só um detalhe: não consegui deixar o cargo logo abaixo do de booster (hierarquia). a staff resolve.');
  if (res.channelsTotal && res.channels.length < res.channelsTotal) {
    lines.push(`GIF/imagem/áudio liberaram em ${res.channels.length} de ${res.channelsTotal} canais; o resto a limpeza horária tenta de novo.`);
  }
  lines.push('quer compartilhar com até 3 amigos? no canal de comandos: `/py-nitro convidar`.');
  return interaction.editReply({ content: lines.join('\n') });
}

async function convidar(interaction) {
  const guest = interaction.options.getMember('amigo');
  if (!guest) return interaction.reply({ content: 'marca um amigo que esteja no servidor.', flags: EPHEMERAL });
  const res = await manager.inviteFriend(interaction.member, guest, interaction.channelId).catch((err) => {
    console.error('[NitroPerks] convidar:', err);
    return { ok: false, reason: 'fetch_failed' };
  });
  if (!res.ok) {
    const extra = res.reason === 'wrong_channel' && res.commandsChannelId ? ` vai lá no <#${res.commandsChannelId}>.` : '';
    return interaction.reply({ content: (REASONS[res.reason] || 'não deu.') + extra, flags: EPHEMERAL });
  }
  return interaction.reply({
    content: `<@${guest.id}>, <@${interaction.user.id}> quer compartilhar o cargo **${res.role.name}** contigo. aceitando, tu ganha o mesmo cargo, com GIF, imagem e áudio liberados nos canais públicos. vale por 24h.`,
    components: manager.inviteComponents(res.inviteId),
    allowedMentions: { users: [guest.id, interaction.user.id] },
  });
}

async function removerAmigo(interaction) {
  const guest = interaction.options.getUser('amigo');
  const res = await manager.revokeFriend(interaction.member, guest.id).catch((err) => {
    console.error('[NitroPerks] remover-amigo:', err);
    return { ok: false, reason: 'fetch_failed' };
  });
  if (!res.ok) return interaction.reply({ content: REASONS[res.reason] || 'não deu.', flags: EPHEMERAL });
  return interaction.reply({ content: `pronto, <@${guest.id}> saiu do teu cargo e a vaga liberou.`, flags: EPHEMERAL, allowedMentions: { parse: [] } });
}

module.exports = {
  name: 'py-nitro',
  category: 'comunidade',
  data: new SlashCommandBuilder()
    .setName('py-nitro')
    .setDescription('Booster/staff perks: your own role, shareable with up to 3 friends.')
    .setDescriptionLocalizations({ 'pt-BR': 'Vantagens Nitro: cargo só teu (booster ou equipe), compartilhável com até 3 amigos.' })
    .addSubcommand((sub) =>
      sub
        .setName('cargo')
        .setDescription('Create, edit or remove your Nitro role.')
        .setDescriptionLocalizations({ 'pt-BR': 'Criar, editar ou remover teu cargo Nitro.' })
        .addStringOption((o) =>
          o
            .setName('acao')
            .setDescription('What to do')
            .setDescriptionLocalizations({ 'pt-BR': 'O que fazer' })
            .addChoices(
              { name: 'criar ou editar meu cargo', value: 'criar' },
              { name: 'remover (o meu, ou sair do de um amigo)', value: 'remover' }
            )
        )
        .addStringOption((o) =>
          o.setName('nome').setDescription('Role name (2-32 characters)').setDescriptionLocalizations({ 'pt-BR': 'Nome do cargo (2 a 32 caracteres)' }).setMaxLength(32)
        )
        .addStringOption((o) =>
          o.setName('cor').setDescription('Color code, like #E60067').setDescriptionLocalizations({ 'pt-BR': 'Código da cor, tipo #E60067' }).setMaxLength(7)
        )
        .addStringOption((o) =>
          o.setName('icone').setDescription('One emoji for the role icon').setDescriptionLocalizations({ 'pt-BR': 'Um emoji pro ícone do cargo' }).setMaxLength(16)
        )
        .addAttachmentOption((o) =>
          o.setName('imagem').setDescription('Square image for the icon (max 256KB)').setDescriptionLocalizations({ 'pt-BR': 'Imagem quadrada pro ícone (máx. 256KB)' })
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('convidar')
        .setDescription('Invite a friend to share your role (commands channel).')
        .setDescriptionLocalizations({ 'pt-BR': 'Convidar um amigo pro teu cargo (no canal de comandos).' })
        .addUserOption((o) =>
          o.setName('amigo').setDescription('The friend').setDescriptionLocalizations({ 'pt-BR': 'O amigo' }).setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('remover-amigo')
        .setDescription('Take a friend off your role.')
        .setDescriptionLocalizations({ 'pt-BR': 'Tirar um amigo do teu cargo.' })
        .addUserOption((o) =>
          o.setName('amigo').setDescription('The friend').setDescriptionLocalizations({ 'pt-BR': 'O amigo' }).setRequired(true)
        )
    ),
  async executeSlash({ interaction }) {
    const sub = interaction.options.getSubcommand();
    if (sub === 'cargo') return cargo(interaction);
    if (sub === 'convidar') return convidar(interaction);
    if (sub === 'remover-amigo') return removerAmigo(interaction);
    return undefined;
  },
};
