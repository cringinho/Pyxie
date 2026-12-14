/**
 * AchadinhosContextuais: bloco compacto (2 a 3 itens) puxado pela coleção certa da página.
 *
 * - glossario/hipersensibilidade-auditiva → Alívio Sensorial
 * - glossario/stimming e glossario/meltdown → Regulação e Fidgets
 * - ferramentas (hub) e ferramentas/foco-tdah → Foco e Rotina
 * - tarot/carta (só PT, abaixo da interpretação) → Baralhos e Acessórios
 *
 * Blacklist fixa: nunca em /devs*, privacidade, termos e outras páginas institucionais, nem em artigo
 * sensível (mascaramento, crise, luto, abuso...). Menos de 2 itens reais na coleção = sem bloco.
 */
const { getCollection, getCollectionItems, collectionPath } = require('./collections');

const MIN_ITEMS = 2;
const MAX_ITEMS = 3;

const PAGE_SLOTS = {
  'glossario/hipersensibilidade-auditiva': {
    collection: 'alivio-sensorial', sub: null, origem: 'glossario',
    title: { pt: '🎧 Achadinhos de Alívio Sensorial', en: '🎧 Sensory relief picks' },
  },
  'glossario/stimming': {
    collection: 'foco-rotina-stimming', sub: 'fidgets', origem: 'glossario',
    title: { pt: '🌀 Achadinhos de Regulação e Fidgets', en: '🌀 Regulation and fidget picks' },
  },
  'glossario/meltdown': {
    collection: 'foco-rotina-stimming', sub: 'fidgets', origem: 'glossario',
    title: { pt: '🌀 Achadinhos de Regulação e Fidgets', en: '🌀 Regulation and fidget picks' },
  },
  'glossario/mutismo-situacional': {
    collection: 'alivio-sensorial', sub: null, origem: 'glossario',
    title: { pt: '🎧 Achadinhos de Alívio Sensorial', en: '🎧 Sensory relief picks' },
  },
  'glossario/body-doubling': {
    collection: 'foco-rotina-stimming', sub: 'foco', origem: 'glossario',
    title: { pt: '⏱️ Achadinhos de Foco e Rotina', en: '⏱️ Focus and routine picks' },
  },
  ferramentas: {
    collection: 'foco-rotina-stimming', sub: 'foco', origem: 'ferramentas',
    title: { pt: '⏱️ Achadinhos de Foco e Rotina', en: '⏱️ Focus and routine picks' },
  },
  'glossario/rotina-flexivel': {
    collection: 'foco-rotina-stimming', sub: 'foco', origem: 'glossario',
    title: { pt: '⏱️ Achadinhos de Foco e Rotina', en: '⏱️ Focus and routine picks' },
  },
  'ferramentas/foco-tdah': {
    collection: 'foco-rotina-stimming', sub: 'foco', origem: 'ferramentas',
    title: { pt: '⏱️ Achadinhos de Foco e Rotina', en: '⏱️ Focus and routine picks' },
  },
  'tarot/carta': {
    collection: 'tarot-bem-estar', sub: 'baralhos', origem: 'carta', langs: ['pt'],
    title: { pt: '🔮 Baralhos e Acessórios', en: '🔮 Decks and accessories' },
  },
};

/** Prefixos onde afiliado nunca aparece (institucional e Pyxie Devs). */
const BLOCKED_PREFIXES = [
  '/devs', '/en/devs',
  '/privacidade', '/privacy', '/en/privacy',
  '/termos', '/terms', '/en/terms',
  '/transparencia', '/en/transparency',
  '/parcerias', '/en/partnerships',
  '/pais-e-profissionais', '/contato', '/sobre', '/about', '/en/about',
];

/** Artigos sensíveis: nenhuma venda perto de identidade, crise, luto ou violência. */
const SENSITIVE_PATTERNS = [
  /mascaramento-adolescencia-genero-identidade/,
  /suicid/, /autolesao|automutilacao/, /luto/, /abuso|violencia/, /crise-de-ansiedade|ideacao/,
];

function isBlockedPath(pathname = '') {
  const p = String(pathname || '').toLowerCase().split('?')[0];
  if (!p) return false;
  if (BLOCKED_PREFIXES.some((pre) => p === pre || p.startsWith(`${pre}/`) || p.startsWith(`${pre}?`))) return true;
  return SENSITIVE_PATTERNS.some((re) => re.test(p));
}

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatPrice(v) {
  return `R$ ${Number(v || 0).toFixed(2).replace('.', ',')}`;
}

const LABELS = {
  pt: {
    forWho: 'Para quem ajuda', why: 'Por que entrou na curadoria', watch: 'Ponto de atenção',
    cta: 'Ver na Shopee', more: 'Ver a coleção completa',
    disclosure: 'Publi: links de afiliado da Shopee. A Pyxie pode ganhar uma comissão, sem custo extra para você.',
  },
  en: {
    forWho: 'Who it helps', why: 'Why it made the list', watch: 'Heads-up',
    cta: 'See on Shopee', more: 'See the full collection',
    disclosure: 'Ad: Shopee affiliate links. Pyxie may earn a commission at no extra cost to you.',
    ptNote: 'Review in Portuguese',
  },
};

/** Link de saída para a Shopee com os atributos que o rastreio GA4 lê. */
function outboundLink(post, { categoria, origem, label, className = '' }) {
  return `<a href="/go/achado/${Number(post.id)}?post=${encodeURIComponent(post.slug)}" target="_blank" rel="sponsored nofollow noopener" class="${esc(className)}" data-achadinho="1" data-item-name="${esc(post.name)}" data-categoria="${esc(categoria)}" data-origem="${esc(origem)}">${label}</a>`;
}

function renderMicroReview(review, lang, reviewLang) {
  const L = LABELS[lang] || LABELS.pt;
  const langAttr = reviewLang !== lang ? ` lang="${reviewLang === 'pt' ? 'pt-BR' : reviewLang}"` : '';
  const note = reviewLang !== lang && L.ptNote ? `<small class="achc-note">${esc(L.ptNote)}</small>` : '';
  return `<ul class="achc-review"${langAttr}>
        <li><strong>${esc(L.forWho)}:</strong> ${esc(review.forWho)}</li>
        <li><strong>${esc(L.why)}:</strong> ${esc(review.why)}</li>
        <li><strong>${esc(L.watch)}:</strong> ${esc(review.watch)}</li>
      </ul>${note}`;
}

const STYLE = `<style>
.achc{margin:28px 0;padding:18px;border-radius:16px;border:1px solid rgba(167,139,250,.28);background:rgba(76,29,149,.14)}
.achc h2{margin:0 0 4px;font-size:1.12rem}
.achc-disc{margin:0 0 12px;font-size:.78rem;opacity:.75}
.achc-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
.achc-item{display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:12px;background:rgba(15,10,30,.45);border:1px solid rgba(167,139,250,.18)}
.achc-item img{width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;border-radius:8px}
.achc-name{font-weight:700;font-size:.92rem;line-height:1.3}
.achc-price{font-weight:800;color:#f9a8d4}
.achc-review{margin:0;padding-left:1.05rem;font-size:.82rem;line-height:1.45}
.achc-review li{margin:2px 0}
.achc-note{font-size:.72rem;opacity:.7}
.achc-cta{display:inline-block;margin-top:auto;padding:8px 12px;border-radius:10px;background:#ee4d2d;color:#fff;font-weight:700;text-decoration:none;text-align:center;font-size:.85rem}
.achc-more{display:inline-block;margin-top:12px;font-size:.86rem}
</style>`;

/**
 * Bloco contextual. `page` é a chave do espaço (ver PAGE_SLOTS); `path` é a URL da página, conferida
 * contra a blacklist. Devolve '' quando a página não leva afiliado ou a coleção não tem itens reais.
 */
function renderAchadinhosContextuais({ page, lang = 'pt', path = '' } = {}) {
  const slot = PAGE_SLOTS[String(page || '')];
  if (!slot) return '';
  if (slot.langs && !slot.langs.includes(lang)) return '';
  if (isBlockedPath(path)) return '';
  const collection = getCollection(slot.collection);
  if (!collection) return '';
  const items = getCollectionItems(slot.collection, { lang, sub: slot.sub, limit: MAX_ITEMS });
  if (items.length < MIN_ITEMS) return '';
  const L = LABELS[lang] || LABELS.pt;
  const cards = items.map(({ post, review, reviewLang }) => {
    const img = post.thumbPath || post.coverPath || '/assets/logo.png';
    return `<article class="achc-item">
      <img src="${esc(img)}" alt="${esc(post.name)}" width="480" height="270" loading="lazy" decoding="async" />
      <span class="achc-name">${esc(post.name)}</span>
      <span class="achc-price">${esc(formatPrice(post.currentPrice))}</span>
      ${renderMicroReview(review, lang, reviewLang)}
      ${outboundLink(post, { categoria: collection.categoria, origem: slot.origem, label: esc(L.cta), className: 'achc-cta' })}
    </article>`;
  }).join('\n    ');
  return `${STYLE}
  <section class="achc" data-achadinhos-contextuais="${esc(slot.collection)}" aria-label="${esc(slot.title[lang] || slot.title.pt)}">
    <h2>${esc(slot.title[lang] || slot.title.pt)}</h2>
    <p class="achc-disc">${esc(L.disclosure)}</p>
    <div class="achc-grid">
    ${cards}
    </div>
    <a class="achc-more" href="${esc(collectionPath(collection, lang))}">${esc(L.more)} →</a>
  </section>
  <script src="/js/achadinhos-track.js" defer></script>`;
}

module.exports = {
  PAGE_SLOTS,
  BLOCKED_PREFIXES,
  MIN_ITEMS,
  isBlockedPath,
  outboundLink,
  renderMicroReview,
  renderAchadinhosContextuais,
  LABELS,
};
