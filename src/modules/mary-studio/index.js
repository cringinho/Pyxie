const maryStudioManager = require('./maryStudioManager');
const buttonActionHandler = require('./handlers/buttonActionHandler');
const ticketHandler = require('./handlers/ticketHandler');
const reviewHandler = require('./handlers/reviewHandler');
const stickyAndFaqHandler = require('./handlers/stickyAndFaqHandler');
const giveawayHandler = require('./handlers/giveawayHandler');
const storefront = require('./storefront');
const storeAlerts = require('./storeAlerts');
const { canUseStore } = require('./storeAccess');
const { getLanguage, t } = require('../../utils/i18n');

// Vitrine pública da lojinha: o cliente escolhe o pacote no menu, confirma na ficha e recebe
// o código na hora. Vale em qualquer servidor com o extra `lojinha` ativo.
const REASON_KEY = {
  repeat: 'storeOps.alreadyBought',
  sold_out: 'storeOps.soldOut',
  not_found: 'storeOps.unavailable',
  inactive: 'storeOps.unavailable',
};

async function handleStorefrontInteraction(interaction) {
  const guildId = interaction.guildId;
  if (!guildId || !canUseStore(guildId)) return undefined;
  const lang = getLanguage(guildId);

  if (interaction.isStringSelectMenu() && interaction.customId === storefront.PANEL_ID) {
    const productId = (interaction.values && interaction.values[0]) || '';
    const view = storefront.buildProduct(guildId, productId, { lang });
    if (!view) return interaction.reply({ content: t('storeOps.unavailable', lang), ephemeral: true });
    return interaction.reply({ ...view, ephemeral: true });
  }

  if (interaction.isButton() && interaction.customId === storefront.BACK_ID) {
    const panel = storefront.buildPanel(guildId, { lang, guildName: interaction.guild?.name || '' });
    return interaction.reply({ ...panel, ephemeral: true });
  }

  if (!(interaction.isButton() && storefront.isBuy(interaction.customId))) return undefined;

  const productId = storefront.productIdOf(interaction.customId);
  const result = storefront.purchase(guildId, productId, { buyerId: interaction.user.id });
  if (!result.ok) {
    const key = REASON_KEY[result.reason] || 'storeOps.error';
    return interaction.reply({ content: t(key, lang), ephemeral: true });
  }

  const order = result.order;
  const embed = storefront.receipt(order, { lang });

  // O código vai por DM (fica guardado); se a DM estiver fechada, o efêmero ainda mostra tudo.
  if (order.delivery !== 'manual') {
    await interaction.user.send({ embeds: [embed] }).catch(() => null);
  } else {
    // Entrega manual: o dono recebe o pedido na hora e confirma no painel.
    const owner = await interaction.guild?.fetchOwner?.().catch(() => null);
    if (owner?.send) {
      await owner
        .send({
          embeds: [
            storefront.ownerNotice(order, {
              lang,
              guildId,
              buyer: interaction.user.tag || interaction.user.username || order.buyerId,
            }),
          ],
          allowedMentions: { parse: [], users: [], roles: [] },
        })
        .catch(() => null);
    }
  }

  return interaction.reply({ embeds: [embed], ephemeral: true });
}

module.exports = {
  id: 'mary-studio',
  name: {
    'pt-BR': 'Estúdio de Loja',
    en: 'Store Studio',
  },
  description: {
    'pt-BR': 'Lojinha do servidor (extra `lojinha`): vitrine, tickets, avaliações, calculadora, sorteios e telas no painel (/dashboard).',
    en: 'Server store (`lojinha` add-on): storefront, tickets, reviews, calculator, giveaways and screens in the dashboard (/dashboard).',
  },
  category: 'utilidades',
  icon: '🎀',
  version: '1.0.0',
  author: 'Pyxie Team',
  defaultEnabled: true,

  // /py-mary, /py-gamepass e "Editar na Pyxie" eram registrados só no servidor da Mary, que foi
  // excluído. A lojinha segue pelo painel e pela vitrine nos servidores com o extra `lojinha`.
  commands: [],

  // Peças exportadas para teste (a vitrine não depende de um cliente do Discord).
  storefront,
  storeAlerts,
  storefrontInteraction: handleStorefrontInteraction,

  async onLoad(ctx) {
    maryStudioManager.buttonActionHandler = buttonActionHandler;
    maryStudioManager.ticketHandler = ticketHandler;
    maryStudioManager.reviewHandler = reviewHandler;
    maryStudioManager.stickyAndFaqHandler = stickyAndFaqHandler;
    maryStudioManager.giveawayHandler = giveawayHandler;

    maryStudioManager.init(ctx.client || null, ctx);

    if (typeof ctx.registerListener === 'function') {
      // Vitrine da lojinha (menu + compra).
      ctx.registerListener('interactionCreate', async (interaction) => {
        try {
          await handleStorefrontInteraction(interaction);
        } catch (e) {
          console.error('[MaryStudio] Erro na vitrine:', e);
        }
      });
    }

    // Estoque baixo: DM ao dono, uma vez por dia por produto (o dado já existia, faltava o aviso).
    if (ctx.isBotProcess) {
      const alertCycle = () =>
        storeAlerts.scan(ctx.client || null, {}).catch((err) => console.error('[MaryStudio] Alerta de estoque:', err));
      if (typeof ctx.registerInterval === 'function') ctx.registerInterval(alertCycle, 6 * 60 * 60 * 1000);
      if (typeof ctx.registerTimeout === 'function') ctx.registerTimeout(alertCycle, 3 * 60 * 1000);
    }
  },

  async onUnload() {
    maryStudioManager.stop();
  },

  // Só a pasta de imagens (/api/mary/media): as telas estão no /dashboard.
  setupWebRoutes(app) {
    maryStudioManager.setupWebRoutes(app);
  },
};

