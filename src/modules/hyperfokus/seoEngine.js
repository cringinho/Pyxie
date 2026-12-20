const articleStore = require('./articleStore');
const { resolveLocalCoverUrl } = require('./imageCards');

const SITE_URL = 'https://pyxie.com.br';

// Overrides de snippet (Pulso Diário SEO): artigo em página 1 com CTR 0 ganha título/meta
// com a intenção da busca, sem reescrever o artigo no banco. Só PT: o EN sem tradução
// aponta canonical para o PT e não deve herdar título em português.
const ARTICLE_SEO_OVERRIDES = {
  'amizades-discord-vs-solidao-escola-comunidade-segura': {
    title: 'Solidão Escolar e Amizades no Discord (TEA/TDAH) | Pyxie',
    description: 'Como comunidades seguras no Discord ajudam jovens autistas e com TDAH a vencer a solidão escolar, fazer amigos reais e encontrar acolhimento no Hyperfokus.',
  },
};

/**
 * Resolve a URL pública da imagem hero 16:9 (1200x675) de um artigo para Google Discover, RSS e cards.
 * Prioriza capas permanentes em /assets/hyperfokus/covers/, ignora URLs expiráveis do Discord CDN
 * e cai no gerador abstrato sem texto (/api/hyperfokus/discover/:id) quando ainda não houver capa.
 */
function resolveArticleDiscoverUrl(article) {
  if (!article) return `${SITE_URL}/hyperfokus`;
  const localRel = resolveLocalCoverUrl(article);
  if (localRel) return `${SITE_URL}${localRel}`;
  const rawCover = typeof article.coverImage === 'string' ? article.coverImage.trim() : '';
  const isDiscordCdn = /cdn\.discordapp\.com|media\.discordapp\.net/i.test(rawCover);
  if (rawCover && !isDiscordCdn) {
    return /^https?:\/\//i.test(rawCover) ? rawCover : `${SITE_URL}${rawCover.startsWith('/') ? '' : '/'}${rawCover}`;
  }
  return `${SITE_URL}/api/hyperfokus/discover/${article.id}`;
}

function inferImageMimeType(url) {
  const clean = String(url || '').split('?')[0].toLowerCase();
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg';
  if (clean.endsWith('.webp')) return 'image/webp';
  return 'image/png';
}

function escapeXml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Extrai perguntas e respostas para o esquema Schema.org FAQPage.
 * Procura por <h2> ou <h3> que terminam com '?' e pega o parágrafo subsequente.
 */
function extractFaqFromHtml(html) {
  if (!html) return [];
  const faqList = [];
  const regex = /<h[23][^>]*>(.*?\?)<\/h[23]>\s*<p[^>]*>(.*?)<\/p>/gis;
  let match;
  while ((match = regex.exec(html)) !== null && faqList.length < 5) {
    const question = match[1].replace(/<[^>]+>/g, '').trim();
    const answer = match[2].replace(/<[^>]+>/g, '').trim();
    if (question && answer) {
      faqList.push({ question, answer });
    }
  }
  return faqList;
}

/** URL em inglês do Hyperfokus: o mesmo caminho sob /en (nada de `?lang=en`). */
function enUrlFor(ptUrl) {
  return String(ptUrl).replace(/^(https?:\/\/[^/]+)?\/hyperfokus/, (m, origin = '') => `${origin || ''}/en/hyperfokus`);
}

/** Trio hreflang recíproco: pt-BR, en e x-default (este sempre no PT). */
function languageAlternates(ptUrl) {
  return [
    { lang: 'pt-BR', href: ptUrl },
    { lang: 'en', href: enUrlFor(ptUrl) },
    { lang: 'x-default', href: ptUrl },
  ];
}

/**
 * Gera Metadados e JSON-LD para Artigo do Blog.
 */
function buildArticleSeo({ article, lang = 'pt' }) {
  const isEn = lang === 'en';
  const hasEnTranslation = Boolean(article.metadata?.hasEnglishTranslation);
  const slug = article.slug || article.id;
  const ptUrl = `${SITE_URL}/hyperfokus/${slug}`;
  const hreflangPt = ptUrl;
  const hreflangEn = enUrlFor(ptUrl);
  // Canonical estrito: o EN só é canônico de si mesmo quando o artigo tem tradução; sem ela,
  // a URL /en/... aponta para o original em PT (sem duplicata no índice).
  const canonical = isEn && hasEnTranslation ? hreflangEn : ptUrl;

  const override = !isEn ? ARTICLE_SEO_OVERRIDES[slug] : null;
  const title = override?.title || article.seoTitle || `${article.title} • Pyxie Hyperfokus`;
  const description = override?.description || article.metaDescription || (article.contentMarkdown || '').slice(0, 155).replace(/[#*`\n]/g, ' ').trim();
  const coverImage = `${SITE_URL}/api/hyperfokus/og/${article.id}`;
  const discoverImage = resolveArticleDiscoverUrl(article);
  const publishedIso = article.publishedAt ? new Date(article.publishedAt).toISOString() : new Date().toISOString();
  const updatedIso = article.updatedAt ? new Date(article.updatedAt).toISOString() : publishedIso;

  const authors = Array.isArray(article.authors) && article.authors.length > 0
    ? article.authors
    : [{ username: 'Comunidade Pyxie', userId: 'community' }];

  const authorSchema = authors.map((a) => ({
    '@type': 'Person',
    name: a.username,
    url: `${SITE_URL}/hyperfokus/autor/${a.userId}`,
    image: a.cachedAvatarWebp || `${SITE_URL}/assets/pyxie/sticker/sticker_smile.png`,
  }));

  // JSON-LD Schemas: BlogPosting (otimizado para Google Discover >= 1200px 16:9) + BreadcrumbList
  const jsonLdGraph = [
    {
      '@type': 'BlogPosting',
      '@id': `${canonical}#article`,
      isPartOf: {
        '@type': 'Blog',
        '@id': `${SITE_URL}/hyperfokus#blog`,
        name: 'Pyxie Hyperfokus',
        url: `${SITE_URL}/hyperfokus`,
      },
      headline: article.title,
      description,
      isAccessibleForFree: true,
      image: [
        {
          '@type': 'ImageObject',
          url: discoverImage,
          width: 1200,
          height: 675,
        },
        {
          '@type': 'ImageObject',
          url: coverImage,
          width: 1200,
          height: 630,
        },
      ],
      datePublished: publishedIso,
      dateModified: updatedIso,
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': canonical,
      },
      author: authorSchema.length === 1 ? authorSchema[0] : authorSchema,
      publisher: {
        '@type': 'Organization',
        name: 'Pyxie & Cringelândia',
        url: SITE_URL,
        logo: {
          '@type': 'ImageObject',
          url: `${SITE_URL}/assets/pyxie/sticker/sticker_smile.png`,
        },
      },
      inLanguage: hasEnTranslation && isEn ? 'en-US' : 'pt-BR',
      keywords: (article.categoryTags || []).join(', '),
      articleSection: (article.categoryTags && article.categoryTags[0]) || 'Hyperfokus',
      wordCount: String(article.contentMarkdown || '').trim().split(/\s+/).filter(Boolean).length || undefined,
      timeRequired: `PT${Math.max(1, Number(article.readingTimeMinutes) || 1)}M`,
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: isEn ? 'Home' : 'Início',
          item: SITE_URL,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Hyperfokus',
          item: `${SITE_URL}/hyperfokus`,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: article.title,
          item: canonical,
        },
      ],
    },
  ];

  // Schema FAQPage se houver perguntas com '?' no texto
  const faqItems = extractFaqFromHtml(article.contentHtml);
  if (faqItems.length > 0) {
    jsonLdGraph.push({
      '@type': 'FAQPage',
      mainEntity: faqItems.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    });
  }

  return {
    title,
    description,
    canonical,
    hreflangs: hasEnTranslation
      ? [
          { lang: 'pt-BR', href: hreflangPt },
          { lang: 'en', href: hreflangEn },
          { lang: 'x-default', href: hreflangPt },
        ]
      : [
          { lang: 'pt-BR', href: hreflangPt },
          { lang: 'x-default', href: hreflangPt },
        ],
    coverImage,
    discoverImage,
    publishedIso,
    updatedIso,
    authors,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': jsonLdGraph,
    },
  };
}

/**
 * Gera Metadados e JSON-LD para a Home do Blog (/hyperfokus).
 */
function buildHomeSeo({ lang = 'pt', tag = null } = {}) {
  const isEn = lang === 'en';
  const ptUrl = tag ? `${SITE_URL}/hyperfokus/categoria/${encodeURIComponent(tag)}` : `${SITE_URL}/hyperfokus`;
  const canonical = isEn ? enUrlFor(ptUrl) : ptUrl;
  const title = tag
    ? (isEn ? `Hyperfokus: #${tag} • Pyxie Portal` : `Hiperfocos sobre #${tag} • Blog da Pyxie`)
    : (isEn ? 'Hyperfokus: ADHD, Autism & Neurodivergent Guides | Pyxie' : 'Pyxie Hyperfokus • Portal Editorial da Comunidade & Hiperfocos Autênticos');

  const description = isEn
    ? 'Explore Hyperfokus by Pyxie: practical guides, sensory tools, and glossary entries on ADHD, autism, masking, and flexible neurodivergent routines.'
    : 'Portal editorial de hiperfocos, dossiês culturais e artigos aprofundados da comunidade da Cringelândia e Pyxie.';

  const publisherOrg = {
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: 'Pyxie & Cringelândia',
    url: SITE_URL,
    logo: {
      '@type': 'ImageObject',
      url: `${SITE_URL}/assets/pyxie/sticker/sticker_smile.png`,
    },
    sameAs: [
      `${SITE_URL}/cringelandia`,
      `${SITE_URL}/discord`,
    ],
  };

  return {
    title,
    description,
    canonical,
    hreflangs: languageAlternates(ptUrl),
    coverImage: `${SITE_URL}/assets/pyxie/sticker/sticker_smile.png`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          '@id': `${SITE_URL}/hyperfokus#website`,
          url: `${SITE_URL}/hyperfokus`,
          name: 'Pyxie Hyperfokus',
          description,
          inLanguage: isEn ? 'en-US' : 'pt-BR',
          publisher: { '@id': `${SITE_URL}/#organization` },
          potentialAction: {
            '@type': 'SearchAction',
            target: {
              '@type': 'EntryPoint',
              urlTemplate: `${SITE_URL}/hyperfokus?q={search_term_string}`,
            },
            'query-input': 'required name=search_term_string',
          },
        },
        {
          '@type': 'CollectionPage',
          '@id': `${canonical}#collection`,
          name: title,
          description,
          url: canonical,
          isPartOf: { '@id': `${SITE_URL}/hyperfokus#website` },
          publisher: { '@id': `${SITE_URL}/#organization` },
        },
        publisherOrg,
      ],
    },
  };
}

/**
 * Auto-Internal Linker na hora da renderização (não altera o Markdown original do autor).
 * - Máximo 1 link por artigo-alvo.
 * - Máximo 5 links no total por artigo.
 * - Ignora blocos de código (<code>, <pre>), links já existentes (<a>), títulos (<h1>-<h6>) e blockquotes.
 * - Não vincula o artigo a ele mesmo.
 */
function buildAuthorSeo({ author, articleCount = 0, lang = 'pt' } = {}) {
  const isEn = lang === 'en';
  const ptUrl = `${SITE_URL}/hyperfokus/autor/${author.userId}`;
  const canonical = isEn ? enUrlFor(ptUrl) : ptUrl;
  const name = author.globalName || author.username;
  const title = isEn ? `${name} • Hyperfokus author` : `${name} • Autor(a) no Hyperfokus`;
  const description = isEn
    ? `${articleCount} article(s) written by ${name} for Pyxie Hyperfokus, the Cringelândia community blog.`
    : `${articleCount} artigo(s) escritos por ${name} no Pyxie Hyperfokus, o blog da comunidade Cringelândia.`;
  const image = author.cachedAvatarWebp
    ? `${SITE_URL}${author.cachedAvatarWebp.startsWith('/') ? '' : '/'}${author.cachedAvatarWebp}`
    : `${SITE_URL}/assets/pyxie/sticker/sticker_smile.png`;
  return {
    title,
    description,
    canonical,
    hreflangs: languageAlternates(ptUrl),
    coverImage: image,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'ProfilePage',
      url: canonical,
      name: title,
      mainEntity: { '@type': 'Person', name, alternateName: author.username, identifier: author.userId, image, url: canonical },
    },
  };
}

const INTERNAL_LINK_STOPWORDS = new Set([
  // PT-BR
  'semana', 'semanas', 'estudo', 'estudos', 'revela', 'revelam', 'sobre', 'quando',
  'porque', 'depois', 'antes', 'sempre', 'pessoas', 'pessoa', 'muito', 'muita',
  'muitos', 'muitas', 'melhor', 'melhores', 'grande', 'grandes', 'outro', 'outra',
  'outros', 'outras', 'forma', 'formas', 'tempo', 'tempos', 'parte', 'partes',
  'mundo', 'coisa', 'coisas', 'apenas', 'ainda', 'assim', 'agora', 'hoje',
  'ontem', 'amanha', 'mesmo', 'mesma', 'tudo', 'todos', 'todas', 'entre',
  'contra', 'dentro', 'atraves', 'nesse', 'nessa', 'desse', 'dessa', 'neste',
  'nesta', 'deste', 'desta', 'guia', 'artigo', 'artigos', 'dicas', 'como',
  'para', 'pelo', 'pela', 'pelos', 'pelas', 'fazer', 'pode', 'podem', 'estar',
  'sendo', 'foram', 'quais', 'nossa', 'nosso', 'voce', 'voces', 'tambem',
  'enquanto', 'durante', 'chineses', 'brasileiros', 'relato', 'relatos',
  'lista', 'listas',
  // EN
  'this', 'that', 'with', 'from', 'about', 'their', 'there', 'which', 'where',
  'these', 'those', 'study', 'studies', 'week', 'weeks', 'people', 'things',
  'guide', 'article', 'reveal', 'reveals', 'better', 'always', 'never',
  'really', 'should', 'would', 'could',
]);

function normalizeForStopword(word) {
  return String(word || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function applyInternalLinks(contentHtml, currentArticleId, lang = 'pt') {
  if (!contentHtml || typeof contentHtml !== 'string') return contentHtml;

  try {
    const { items: published } = articleStore.listArticles({ status: 'PUBLISHED', limit: 40 });
    const targets = (published || []).filter((a) => a.id !== currentArticleId && a.slug && a.title);

    if (targets.length === 0) return contentHtml;

    // Preserva elementos sensíveis e quaisquer tags/atributos HTML usando tokens seguros
    const protectedBlocks = [];
    const protect = (fragment) => {
      const token = `@@@PROTECTED_BLOCK_${protectedBlocks.length}@@@`;
      protectedBlocks.push(fragment);
      return token;
    };

    let processed = contentHtml.replace(
      /<(pre|code|a|h[1-6]|blockquote|script|style|figcaption)\b[^>]*>[\s\S]*?<\/\1>/gi,
      protect,
    );
    processed = processed.replace(/<!--[\s\S]*?-->|<[^>]+>/g, protect);

    let linksAdded = 0;
    const maxLinks = 5;
    const titlePrefix = lang === 'en' ? 'Hyperfokus' : 'Hiperfoco';

    for (const target of targets) {
      if (linksAdded >= maxLinks) break;
      const targetSlug = target.slug;
      const targetTitle = target.title.trim();

      // Palavras-chave relevantes do título (>= 6 letras, filtrando stopwords genéricas), mais específicas primeiro
      const keywords = [...new Set(
        targetTitle
          .split(/\s+/)
          .map((k) => k.replace(/[^\p{L}\p{N}-]/gu, ''))
          .filter((k) => k.length >= 6 && !INTERNAL_LINK_STOPWORDS.has(normalizeForStopword(k))),
      )].sort((a, b) => b.length - a.length);

      const phraseCandidates = targetTitle.length >= 6 ? [targetTitle, ...keywords] : keywords;

      for (const phrase of phraseCandidates) {
        if (linksAdded >= maxLinks) break;
        const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const wordRegex = new RegExp(`(?<![\\p{L}\\p{N}_])(${escaped})(?![\\p{L}\\p{N}_])`, 'iu');

        if (wordRegex.test(processed)) {
          processed = processed.replace(wordRegex, (match) => {
            linksAdded++;
            const anchor = `<a href="/hyperfokus/${encodeURIComponent(targetSlug)}" class="internal-seo-link" title="${titlePrefix}: ${escapeHtml(targetTitle)}">${match}</a>`;
            return protect(anchor);
          });
          break; // Máximo 1 link para este artigo-alvo
        }
      }
    }

    // Restaura blocos protegidos em ordem reversa com callback segura ($& / $1 literais preservados)
    for (let i = protectedBlocks.length - 1; i >= 0; i--) {
      processed = processed.replace(`@@@PROTECTED_BLOCK_${i}@@@`, () => protectedBlocks[i]);
    }

    return processed;
  } catch (err) {
    console.warn('[Hyperfokus:SeoEngine] Erro no auto-internal linker:', err.message);
    return contentHtml;
  }
}

/**
 * Gera sitemap XML dedicado (/sitemap-hyperfokus.xml).
 */
function generateSitemapXml() {
  const { items: articles } = articleStore.listArticles({ status: 'PUBLISHED', limit: 500 });
  const nowIso = new Date().toISOString().slice(0, 10);

  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${SITE_URL}/hyperfokus</loc>
    <xhtml:link rel="alternate" hreflang="pt-BR" href="${SITE_URL}/hyperfokus" />
    <xhtml:link rel="alternate" hreflang="en" href="${SITE_URL}/en/hyperfokus" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE_URL}/hyperfokus" />
    <changefreq>daily</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${SITE_URL}/en/hyperfokus</loc>
    <xhtml:link rel="alternate" hreflang="pt-BR" href="${SITE_URL}/hyperfokus" />
    <xhtml:link rel="alternate" hreflang="en" href="${SITE_URL}/en/hyperfokus" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE_URL}/hyperfokus" />
    <changefreq>daily</changefreq>
    <priority>0.6</priority>
  </url>
  <url>
    <loc>${SITE_URL}/hyperfokus/como-participar</loc>
    <changefreq>monthly</changefreq>
    <priority>0.6</priority>
  </url>
  <url>
    <loc>${SITE_URL}/hyperfokus/termos-e-regras</loc>
    <changefreq>monthly</changefreq>
    <priority>0.5</priority>
  </url>
`;

  for (const art of articles || []) {
    const loc = `${SITE_URL}/hyperfokus/${art.slug}`;
    const lastmod = art.updatedAt ? new Date(art.updatedAt).toISOString().slice(0, 10) : nowIso;
    const cover = resolveArticleDiscoverUrl(art);

    const hasEn = Boolean(art.metadata?.hasEnglishTranslation);
    xml += `  <url>
    <loc>${escapeXml(loc)}</loc>
    <xhtml:link rel="alternate" hreflang="pt-BR" href="${escapeXml(loc)}" />
${hasEn ? `    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(enUrlFor(loc))}" />\n` : ''}    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(loc)}" />
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
    <image:image>
      <image:loc>${escapeXml(cover)}</image:loc>
      <image:title>${escapeXml(art.title)}</image:title>
    </image:image>
  </url>
`;
  }

  const { TOOLS_CATALOG } = require('./toolsPages');
  const { GLOSSARY_TERMS } = require('./glossaryPages');
  const { ANCHOR_GUIDE_PATH } = require('./anchorGuides');

  xml += `  <url>
    <loc>${SITE_URL}${ANCHOR_GUIDE_PATH}</loc>
    <lastmod>${nowIso}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${SITE_URL}/hyperfokus/ferramentas</loc>
    <lastmod>${nowIso}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.85</priority>
  </url>
`;
  for (const tool of TOOLS_CATALOG) {
    xml += `  <url>
    <loc>${SITE_URL}/hyperfokus/ferramentas/${escapeXml(tool.slug)}</loc>
    <lastmod>${nowIso}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.85</priority>
  </url>
`;
  }

  xml += `  <url>
    <loc>${SITE_URL}/hyperfokus/glossario</loc>
    <lastmod>${nowIso}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.85</priority>
  </url>
`;
  for (const item of GLOSSARY_TERMS) {
    xml += `  <url>
    <loc>${SITE_URL}/hyperfokus/glossario/${escapeXml(item.slug)}</loc>
    <lastmod>${nowIso}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.75</priority>
  </url>
`;
  }

  xml += `</urlset>`;
  return xml;
}

/**
 * Gera RSS / Atom 2.0 com WebSub (/hyperfokus/rss.xml).
 */
function generateBlogRssXml(lang = 'pt') {
  const isEn = lang === 'en';
  const { items: articles } = articleStore.listArticles({ status: 'PUBLISHED', limit: 50 });
  const feedTitle = isEn ? 'Pyxie Hyperfokus • Community Blog' : 'Pyxie Hyperfokus • Portal de Hiperfocos';
  const feedDesc = isEn
    ? 'In-depth community dossiers, neurodivergent perspectives, and sharp cultural or technical explorations.'
    : 'Dossiês editoriais, ensaios culturais e artigos aprofundados do portal Pyxie Hyperfokus na Cringelândia.';
  const feedUrl = isEn ? `${SITE_URL}/en/hyperfokus/rss.xml` : `${SITE_URL}/hyperfokus/rss.xml`;
  const siteUrl = isEn ? `${SITE_URL}/en/hyperfokus` : `${SITE_URL}/hyperfokus`;

  let itemsXml = '';
  for (const art of articles || []) {
    const link = isEn ? `${SITE_URL}/en/hyperfokus/${art.slug}` : `${SITE_URL}/hyperfokus/${art.slug}`;
    const pubDate = new Date(art.publishedAt || art.createdAt || Date.now()).toUTCString();
    const authorName = art.authors && art.authors[0] ? art.authors[0].username : 'Comunidade Pyxie';
    const desc = art.metaDescription || (art.contentMarkdown || '').slice(0, 200).replace(/[#*`\n]/g, ' ').trim();
    const cover = resolveArticleDiscoverUrl(art);
    const mimeType = inferImageMimeType(cover);

    itemsXml += `
    <item>
      <title>${escapeXml(art.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${pubDate}</pubDate>
      <dc:creator>${escapeXml(authorName)}</dc:creator>
      <description><![CDATA[${desc}]]></description>
      <content:encoded><![CDATA[
        <p><img src="${escapeXml(cover)}" alt="${escapeXml(art.title)}" /></p>
        <div>${art.contentHtml || desc}</div>
        <p><a href="${escapeXml(link)}">${isEn ? 'Read full article' : 'Ler artigo completo'}</a></p>
      ]]></content:encoded>
      <enclosure url="${escapeXml(cover)}" type="${mimeType}" length="95000" />
    </item>`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"
     xmlns:content="http://purl.org/rss/1.0/modules/content/"
     xmlns:dc="http://purl.org/dc/elements/1.1/"
     xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(feedTitle)}</title>
    <link>${escapeXml(siteUrl)}</link>
    <description>${escapeXml(feedDesc)}</description>
    <language>${isEn ? 'en-US' : 'pt-BR'}</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />
    <atom:link href="https://pubsubhubbub.appspot.com/" rel="hub" />
    ${itemsXml}
  </channel>
</rss>`;
}

/**
 * Gera RSS dedicado para Pinterest (/hyperfokus/rss-pinterest.xml) com Pins verticais 1000x1500 PNG.
 */
function generateHyperfokusPinterestRssXml() {
  try {
    require('./pinScheduler').getReleasedPins(Date.now(), { markPublished: true });
  } catch (_) {}
  const { items: articles } = articleStore.listArticles({ status: 'PUBLISHED', limit: 25 });
  const feedUrl = `${SITE_URL}/hyperfokus/rss-pinterest.xml`;

  let itemsXml = '';
  for (const art of articles || []) {
    const link = `${SITE_URL}/hyperfokus/${art.slug}?utm_source=pinterest_rss&utm_medium=social&utm_campaign=hyperfokus`;
    const pubDate = new Date(art.publishedAt || art.createdAt || Date.now()).toUTCString();
    const pinImg = `${SITE_URL}/api/hyperfokus/pin/${art.id}`;
    const desc = art.metaDescription || (art.contentMarkdown || '').slice(0, 220).replace(/[#*`\n]/g, ' ').trim();
    const rawTags = Array.isArray(art.categoryTags) && art.categoryTags.length > 0 ? art.categoryTags : ['Neurodivergencia', 'TDAH', 'Autismo'];
    const tagList = [...new Set([...rawTags.map((t) => String(t).replace(/^#/, '').trim()).filter(Boolean), 'TDAH', 'Autismo', 'Neurodivergencia', 'SaudeMental'])].slice(0, 6);
    const categoriesXml = tagList.map((t) => `<category>${escapeXml(t)}</category>`).join('\n      ');
    const hashtagsText = tagList.map((t) => `#${t.replace(/\s+/g, '')}`).join(' ');
    const fullTitle = String(art.seoTitle || art.title || '').slice(0, 95);

    itemsXml += `
    <item>
      <title>${escapeXml(fullTitle)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="false">hyperfokus-pin-${escapeXml(art.id)}</guid>
      <pubDate>${pubDate}</pubDate>
      <dc:creator>Pyxie Hyperfokus</dc:creator>
      ${categoriesXml}
      <description><![CDATA[${desc} — Salve este guia para consultar depois. ${hashtagsText}]]></description>
      <enclosure url="${escapeXml(pinImg)}" type="image/png" length="120000" />
      <media:content url="${escapeXml(pinImg)}" type="image/png" medium="image" width="1000" height="1500">
        <media:title>${escapeXml(fullTitle)}</media:title>
        <media:keywords>${escapeXml(tagList.join(', '))}</media:keywords>
      </media:content>
    </item>`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"
     xmlns:dc="http://purl.org/dc/elements/1.1/"
     xmlns:atom="http://www.w3.org/2005/Atom"
     xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>Pyxie Hyperfokus • Guias de Neurodivergência, TEA e TDAH (Pinterest)</title>
    <link>${SITE_URL}/hyperfokus</link>
    <description>Feed oficial do Pinterest com Pins verticais 2:3 de guias práticos sobre autismo, TDAH, hiperfoco e cultura digital.</description>
    <language>pt-BR</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />
    ${itemsXml}
  </channel>
</rss>`;
}

/**
 * Notifica instantaneamente o Google WebSub / PubSubHubbub sobre atualização no RSS do Hyperfokus,
 * acelerando rastreamento para Google Discover (desativado em ambiente de teste/CI).
 */
async function pingWebSubHub(feedUrls = [`${SITE_URL}/hyperfokus/rss.xml`, `${SITE_URL}/en/hyperfokus/rss.xml`]) {
  if (process.env.PYXIE_CI_FIXTURES === '1' || process.env.NODE_ENV === 'test') {
    return { skipped: true, reason: 'ci_or_test' };
  }
  const results = [];
  for (const url of feedUrls) {
    try {
      const body = new URLSearchParams({ 'hub.mode': 'publish', 'hub.url': url });
      const res = await fetch('https://pubsubhubbub.appspot.com/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
        signal: AbortSignal.timeout(5000),
      });
      results.push({ url, ok: res.ok || res.status === 204, status: res.status });
    } catch (err) {
      results.push({ url, ok: false, error: err?.message || 'websub_error' });
    }
  }
  return { skipped: false, results };
}

module.exports = {
  resolveArticleDiscoverUrl,
  buildAuthorSeo,
  buildArticleSeo,
  buildHomeSeo,
  enUrlFor,
  languageAlternates,
  extractFaqFromHtml,
  applyInternalLinks,
  generateSitemapXml,
  generateBlogRssXml,
  generateHyperfokusPinterestRssXml,
  pingWebSubHub,
};

