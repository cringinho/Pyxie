/**
 * Convites contextuais para a Cringelândia no Discord (plano de SEO, Fase 4).
 *
 * Sempre um link dentro do conteúdo, nunca pop-up. O `/discord` registra a origem no funil
 * (growthFunnel, por `ref`) e redireciona para o convite vivo; as UTMs ficam no clique de saída
 * para o GA4 separar as origens.
 */
const INVITE_ORIGINS = ['cringelandia_hub', 'ferramentas_nd', 'tarot_cta'];

function contextualInviteHref(origin) {
  const source = INVITE_ORIGINS.includes(origin) ? origin : 'site';
  const params = new URLSearchParams({
    ref: source,
    utm_source: source,
    utm_medium: 'convite_contextual',
    utm_campaign: 'discord_cringelandia',
  });
  return `/discord?${params.toString()}`;
}

module.exports = { INVITE_ORIGINS, contextualInviteHref };
