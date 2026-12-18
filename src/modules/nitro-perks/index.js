// Vantagens Nitro (Cringelândia): cargo personalizado de booster ou da equipe, compartilhável
// com até 3 amigos, GIF/imagem/áudio nos canais públicos, DM de tutorial e
// aviso 3 dias antes do aniversário mensal do boost.
const manager = require('./manager');
const pyNitro = require('./commands/pyNitro');
const { CRINGELANDIA_GUILD_ID } = require('../../config/scopes');

module.exports = {
  id: 'nitro-perks',
  name: { 'pt-BR': 'Vantagens Nitro', en: 'Nitro Perks' },
  description: {
    'pt-BR':
      'Cargo personalizado para quem dá boost ou é da equipe ADM/MOD (nome, cor e ícone), compartilhável com até 3 amigos, com GIF, imagem e áudio liberados nos canais públicos. O cargo some sozinho quando a pessoa perde o boost e sai da equipe.',
    en: 'Custom role for boosters or ADM/MOD staff (name, color and icon), shareable with up to 3 friends, with GIF, image and voice messages unlocked in public channels. The role removes itself when the person loses both the boost and the staff role.',
  },
  category: 'comunidade',
  icon: '🌠',
  guildScope: [CRINGELANDIA_GUILD_ID],
  defaultEnabled: true,
  commands: [pyNitro],

  async onLoad(ctx) {
    if (!ctx.isBotProcess) return;
    manager.init(ctx.client);
    const safe = (label, fn) => (...args) =>
      Promise.resolve(fn(...args)).catch((err) => console.error(`[NitroPerks] ${label}:`, err));
    ctx.registerListener('guildMemberUpdate', safe('boost', manager.onMemberUpdate));
    ctx.registerListener(
      'interactionCreate',
      safe('botão', async (interaction) => {
        if (interaction.isButton?.()) await manager.handleButton(interaction);
      })
    );
    // Aviso de aniversário do boost: confere 1x por dia às 10h (Brasília).
    ctx.registerCron('0 10 * * *', safe('aviso', () => manager.warningTick()), { timezone: 'America/Sao_Paulo' });
    // Limpeza de convites vencidos e cargos órfãos: de hora em hora.
    ctx.registerInterval(safe('limpeza', () => manager.cleanupTick()), 60 * 60 * 1000);
    console.log('[NitroPerks] Vantagens Nitro ativas.');
  },
};
