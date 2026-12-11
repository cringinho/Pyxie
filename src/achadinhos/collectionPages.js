/**
 * Páginas das coleções temáticas dos Achadinhos, em PT (/achadinhos/colecao/:slug) e EN
 * (/en/achadinhos/collections/:slug). Indexáveis quando têm item real; vazias ficam com noindex e fora
 * do sitemap até o primeiro produto de verdade entrar.
 */
const { renderHeader, renderFooter } = require('../utils/siteChrome');
const { COLLECTIONS, getCollectionItems, collectionPath } = require('./collections');
const { outboundLink, renderMicroReview } = require('./contextual');

const BASE_URL = (process.env.PUBLIC_BASE_URL || 'https://pyxie.com.br').replace(/\/+$/, '');

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function jsonLd(obj) {
  return `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
}

function formatPrice(v) {
  return `R$ ${Number(v || 0).toFixed(2).replace('.', ',')}`;
}

const COPY = {
  pt: {
    crumbs: 'Achadinhos', collections: 'Outras coleções', criteriaTitle: 'Como a curadoria funciona',
    criteria: [
      'Só entra produto que já está nos Achadinhos, com link verificado pela sentinela e avaliações reais lidas.',
      'Cada item diz para quem ajuda, por que entrou e qual é o ponto de atenção. Se tem defeito relatado, a gente conta.',
      'Nada aqui substitui acompanhamento profissional: são apoios do dia a dia.',
    ],
    emptyTitle: 'Coleção em curadoria',
    empty: 'Ainda não há produto real que passe no nosso critério para esta coleção. Em vez de encher a página com qualquer coisa, ela fica vazia até chegar um item que valha a pena.',
    review: 'Ler a análise completa',
    disclosure: 'Transparência: os botões levam à Shopee por links de afiliado. A Pyxie pode receber uma comissão pelas compras, sem custo extra para você, e isso não muda a curadoria.',
    learn: 'Para entender melhor', glossary: 'Glossário ND', tools: 'Ferramentas grátis',
    vitrine: 'Ver a vitrine completa',
  },
  en: {
    crumbs: 'Finds', collections: 'Other collections', criteriaTitle: 'How we pick',
    criteria: [
      'Only products already listed in Pyxie Finds, with a link checked by our sentinel and real reviews read.',
      'Each item says who it helps, why it made the list and what to watch out for. If buyers report defects, we say so.',
      'Nothing here replaces professional care: these are everyday supports.',
    ],
    emptyTitle: 'Collection being curated',
    empty: 'No real product meets our bar for this collection yet. Instead of filling the page with anything, it stays empty until an item worth it arrives.',
    review: 'Read the full review (Portuguese)',
    disclosure: 'Disclosure: the buttons go to Shopee through affiliate links. Pyxie may earn a commission on purchases at no extra cost to you, and it does not change the picks.',
    learn: 'Learn more', glossary: 'ND Glossary (PT-BR)', tools: 'Free tools (PT-BR)',
    vitrine: 'See all finds (Portuguese)',
  },
};

const STYLE = `
:root{--bg:#0b0716;--card:#160f2b;--line:rgba(167,139,250,.25);--text:#f4f0ff;--muted:#c4b5fd;--pink:#f9a8d4}
body{margin:0;background:var(--bg);color:var(--text);font-family:Inter,system-ui,sans-serif;line-height:1.6}
.col-wrap{max-width:1080px;margin:0 auto;padding:24px 18px 48px}
.col-crumbs{font-size:.85rem;color:var(--muted)} .col-crumbs a{color:var(--muted)}
.col-h1{font-size:clamp(1.6rem,4vw,2.3rem);line-height:1.2;margin:10px 0}
.col-intro{color:var(--muted);max-width:760px}
.col-disc{font-size:.82rem;padding:10px 12px;border-radius:10px;border:1px dashed var(--line);color:var(--muted);margin:14px 0 22px}
.col-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}
.col-item{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:10px}
.col-item img{width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;border-radius:10px}
.col-item h2{font-size:1.02rem;margin:0;line-height:1.3}
.col-price{font-weight:800;color:var(--pink)}
.achc-review{margin:0;padding-left:1.05rem;font-size:.88rem}
.achc-note{font-size:.74rem;color:var(--muted)}
.col-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:auto}
.achc-cta{padding:9px 14px;border-radius:10px;background:#ee4d2d;color:#fff;font-weight:700;text-decoration:none}
.col-review-link{padding:9px 14px;border-radius:10px;border:1px solid var(--line);color:var(--text);text-decoration:none}
.col-panel{margin-top:28px;padding:16px;border-radius:14px;border:1px solid var(--line);background:rgba(76,29,149,.12)}
.col-panel h2{margin-top:0;font-size:1.1rem}
.col-chips{display:flex;flex-wrap:wrap;gap:8px} .col-chips a{padding:6px 12px;border-radius:999px;border:1px solid var(--line);color:var(--text);text-decoration:none}
`;

function renderCollectionPage(collection, { lang = 'pt' } = {}) {
  const C = COPY[lang] || COPY.pt;
  const items = getCollectionItems(collection.key, { lang });
  const ptUrl = `${BASE_URL}${collectionPath(collection, 'pt')}`;
  const enUrl = `${BASE_URL}${collectionPath(collection, 'en')}`;
  const canonical = lang === 'en' ? enUrl : ptUrl;
  const title = `${collection.title[lang]} | Achadinhos da Pyxie`;
  const robots = items.length ? 'index, follow, max-image-preview:large' : 'noindex, follow';
  const altHref = lang === 'en' ? collectionPath(collection, 'pt') : collectionPath(collection, 'en');
  const hubHref = '/achadinhos';

  const itemsHtml = items.length
    ? `<section class="col-grid" aria-label="${esc(collection.name[lang])}">
      ${items.map(({ post, review, reviewLang }, i) => `<article class="col-item" id="item-${esc(post.slug)}">
        <img src="${esc(post.thumbPath || post.coverPath || '/assets/logo.png')}" alt="${esc(post.name)}" width="480" height="270" loading="${i < 3 ? 'eager' : 'lazy'}" decoding="async" />
        <h2>${esc(post.name)}</h2>
        <span class="col-price">${esc(formatPrice(post.currentPrice))}</span>
        ${renderMicroReview(review, lang, reviewLang)}
        <div class="col-actions">
          ${outboundLink(post, { categoria: collection.categoria, origem: 'vitrine', label: esc(lang === 'en' ? 'See on Shopee' : 'Ver na Shopee'), className: 'achc-cta' })}
          <a class="col-review-link" href="/achadinhos/${esc(post.slug)}">${esc(C.review)}</a>
        </div>
      </article>`).join('\n      ')}
    </section>`
    : `<section class="col-panel"><h2>${esc(C.emptyTitle)}</h2><p>${esc(C.empty)}</p></section>`;

  const others = COLLECTIONS.filter((c) => c.key !== collection.key)
    .map((c) => `<a href="${esc(collectionPath(c, lang))}">${c.emoji} ${esc(c.name[lang])}</a>`).join('');
  const glossaryLinks = (collection.glossary || [])
    .map((slug) => `<a href="/hyperfokus/glossario/${esc(slug)}">${esc(slug.replace(/-/g, ' '))}</a>`).join('');

  const ld = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: collection.title[lang],
      description: collection.description[lang],
      url: canonical,
      inLanguage: lang === 'en' ? 'en' : 'pt-BR',
      isPartOf: { '@type': 'WebSite', name: 'Pyxie', url: `${BASE_URL}/` },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: items.length,
        itemListElement: items.map(({ post }, i) => ({
          '@type': 'ListItem', position: i + 1, name: post.name, url: `${BASE_URL}/achadinhos/${post.slug}`,
        })),
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Pyxie', item: `${BASE_URL}${lang === 'en' ? '/en/' : '/'}` },
        { '@type': 'ListItem', position: 2, name: 'Achadinhos da Pyxie', item: `${BASE_URL}/achadinhos` },
        { '@type': 'ListItem', position: 3, name: collection.name[lang], item: canonical },
      ],
    },
  ];

  return `<!DOCTYPE html>
<html lang="${lang === 'en' ? 'en' : 'pt-BR'}">
<head>
  <script src="/js/consent.js"></script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-T4CBHKWHH6"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-T4CBHKWHH6');</script>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="${robots}" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(collection.description[lang])}" />
  <link rel="canonical" href="${esc(canonical)}" />
  <link rel="alternate" hreflang="pt-BR" href="${esc(ptUrl)}" />
  <link rel="alternate" hreflang="en" href="${esc(enUrl)}" />
  <link rel="alternate" hreflang="x-default" href="${esc(ptUrl)}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Achadinhos da Pyxie" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(collection.description[lang])}" />
  <meta property="og:url" content="${esc(canonical)}" />
  <meta property="og:image" content="${esc(BASE_URL)}/assets/logo.png" />
  <meta property="og:locale" content="${lang === 'en' ? 'en_US' : 'pt_BR'}" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="stylesheet" href="/css/fonts.css" />
  <link rel="stylesheet" href="/css/site-chrome.css?v=2" />
  <script src="/js/site-chrome.js?v=2" defer></script>
  <script src="/js/achadinhos-track.js" defer></script>
  <style>${STYLE}</style>
  ${ld.map(jsonLd).join('\n  ')}
</head>
<body>
  ${renderHeader({ lang, altHref })}
  <main class="col-wrap">
    <nav class="col-crumbs" aria-label="Breadcrumb"><a href="${lang === 'en' ? '/en/' : '/'}">Pyxie</a> / <a href="${hubHref}">${esc(C.crumbs)}</a> / <span>${esc(collection.name[lang])}</span></nav>
    <h1 class="col-h1">${collection.emoji} ${esc(collection.title[lang])}</h1>
    <p class="col-intro">${esc(collection.intro[lang])}</p>
    <p class="col-disc">${esc(C.disclosure)}</p>
    ${itemsHtml}
    <section class="col-panel">
      <h2>${esc(C.criteriaTitle)}</h2>
      <ul>${C.criteria.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
    </section>
    <section class="col-panel">
      <h2>${esc(C.learn)}</h2>
      <div class="col-chips">${glossaryLinks}<a href="/hyperfokus/glossario">${esc(C.glossary)}</a><a href="/hyperfokus/ferramentas">${esc(C.tools)}</a><a href="${hubHref}">${esc(C.vitrine)}</a></div>
    </section>
    <section class="col-panel">
      <h2>${esc(C.collections)}</h2>
      <div class="col-chips">${others}</div>
    </section>
  </main>
  ${renderFooter({ lang })}
</body>
</html>`;
}

/** URLs indexáveis (só coleções com item real), para o sitemap dos Achadinhos. */
function getIndexableCollectionUrls() {
  const urls = [];
  for (const c of COLLECTIONS) {
    if (!getCollectionItems(c.key, { lang: 'pt' }).length) continue;
    urls.push({ pt: `${BASE_URL}${collectionPath(c, 'pt')}`, en: `${BASE_URL}${collectionPath(c, 'en')}` });
  }
  return urls;
}

module.exports = {
  renderCollectionPage,
  getIndexableCollectionUrls,
};
