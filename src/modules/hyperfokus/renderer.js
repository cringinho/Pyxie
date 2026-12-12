const { renderFooter } = require('../../utils/siteChrome');
// Rodapé e fontes iguais aos do resto do site.
const SITE_CHROME_ASSETS = '<link rel="stylesheet" href="/css/fonts.css" /><link rel="stylesheet" href="/css/site-chrome.css?v=2" /><script src="/js/site-chrome.js?v=2" defer></script>';
const { SUPPORT_EMAIL } = require('../../config/support');
const articleStore = require('./articleStore');
const { buildArticleSeo, buildHomeSeo, buildAuthorSeo, applyInternalLinks, resolveArticleDiscoverUrl } = require('./seoEngine');
const { markdownToHtml } = require('./markdown');

function relCoverPath(art) {
  return resolveArticleDiscoverUrl(art).replace(/^https:\/\/pyxie\.com\.br/i, '');
}

/** Ícones vetoriais limpos (estilo Lucide) para manter UI moderna e consistente entre Android/iOS/Desktop. */
const SVG_PATHS = {
  sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 3v4M21 5h-4M5 17v4M7 19H3"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  discord: '<path d="M8.5 14.5c-.8 0-1.5-.7-1.5-1.5s.7-1.5 1.5-1.5 1.5.7 1.5 1.5-.7 1.5-1.5 1.5zm7 0c-.8 0-1.5-.7-1.5-1.5s.7-1.5 1.5-1.5 1.5.7 1.5 1.5-.7 1.5-1.5 1.5z"/><path d="M19 6.5a15.4 15.4 0 0 0-3.8-1.2l-.5 1a14 14 0 0 0-5.4 0l-.5-1A15.4 15.4 0 0 0 5 6.5C2.8 9.8 2.2 13 2.5 16.2a15.5 15.5 0 0 0 4.7 2.4l1-1.6a10 10 0 0 1-1.6-.8l.4-.3a11.3 11.3 0 0 0 10 0l.4.3a10 10 0 0 1-1.6.8l1 1.6a15.5 15.5 0 0 0 4.7-2.4c.4-3.6-.6-6.8-2.5-9.7z"/>',
  palette: '<circle cx="13.5" cy="6.5" r=".8" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".8" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".8" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".8" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16c3.3 0 6-2.7 6-6 0-4.9-4.5-8.6-10-8.6z"/>',
  gamepad: '<line x1="6" y1="11" x2="10" y2="11"/><line x1="8" y1="9" x2="8" y2="13"/><line x1="15" y1="12" x2="15.01" y2="12"/><line x1="18" y1="10" x2="18.01" y2="10"/><path d="M17.3 5H6.7A4.7 4.7 0 0 0 2 9.7v4.6a4 4 0 0 0 6.8 2.8l1.2-1.1h4l1.2 1.1a4 4 0 0 0 6.8-2.8V9.7A4.7 4.7 0 0 0 17.3 5z"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.3l7.8-7.8 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
  bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  bag: '<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  arrowRight: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
  compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  message: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
  home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  megaphone: '<path d="M3 11l18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
};

function ico(name, size = 15, extraClass = '') {
  const path = SVG_PATHS[name] || SVG_PATHS.sparkles;
  return `<svg class="hf-ico${extraClass ? ` ${extraClass}` : ''}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

/** Ângulo editorial e de conversão ética para anúncios contextuais da Shopee. */
function getShopeeAngle(tags = [], isEn = false) {
  const joined = (tags || []).join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/autism|sensorial|neurodiverg/.test(joined)) {
    return isEn ? 'Sensory comfort & quiet focus • Shopee Partner' : 'Conforto sensorial & pausa de ruído • Parceria Shopee';
  }
  if (/tdah|produtiv|educac/.test(joined)) {
    return isEn ? 'Visual focus & frictionless routine • Shopee Partner' : 'Foco visual & rotina sem fricção • Parceria Shopee';
  }
  if (/arte|papelaria|livro/.test(joined)) {
    return isEn ? 'Creative desk & sketchbook picks • Shopee Partner' : 'Setup criativo & caderno de ideias • Parceria Shopee';
  }
  if (/tecno|program|setup|game/.test(joined)) {
    return isEn ? 'Ergonomic setup & study gear • Shopee Partner' : 'Setup ergonômico & conforto no PC • Parceria Shopee';
  }
  return isEn ? 'Curated for this topic • Shopee Partner' : 'Selecionado para este tema • Parceria Shopee';
}

/** Busca até 3 artigos reais publicados relacionados por afinidade de tags (Zero-Mock, retenção & linkagem interna). */
function getRelatedArticles(article, limit = 3) {
  if (!article) return [];
  try {
    const { items } = articleStore.listArticles({ status: 'PUBLISHED', sort: 'recent', page: 1, limit: 40 });
    const currentTags = new Set((article.categoryTags || []).map((t) => String(t).toLowerCase()));
    return items
      .filter((item) => item.id !== article.id && item.slug !== article.slug)
      .map((item) => {
        const overlap = (item.categoryTags || []).reduce(
          (acc, t) => acc + (currentTags.has(String(t).toLowerCase()) ? 2 : 0),
          0,
        );
        return { item, score: overlap + (item.likesCount || 0) * 0.05 };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((x) => x.item);
  } catch (_) {
    return [];
  }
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

function formatDate(date, lang = 'pt') {
  if (!date) return '';
  const d = new Date(date);
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'pt-BR', {
    timeZone: 'America/Sao_Paulo',
    dateStyle: 'medium',
  }).format(d);
}

/** Extrai resumo limpo em texto puro para cards editoriais sem artefatos Markdown. */
function extractExcerpt(art, maxLen = 180) {
  const raw = String(art?.metaDescription || art?.contentMarkdown || '')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!raw) return '';
  return raw.length > maxLen ? `${raw.slice(0, maxLen).trimEnd()}…` : raw;
}

/** Decodifica entidades HTML básicas para evitar escape duplo (&amp;quot;) ao montar sumário. */
function decodeBasicEntities(str = '') {
  return String(str || '')
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;|&#x0*27;|&apos;/gi, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/** Injeta IDs deterministicos nos <h2> e monta sumario clicavel para retencao e SEO. */
function buildArticleToc(html = '') {
  const tocItems = [];
  const htmlWithIds = String(html || '').replace(/<h2(\b[^>]*)>([\s\S]*?)<\/h2>/gi, (_, attrs, inner) => {
    const cleanText = decodeBasicEntities(inner.replace(/<[^>]+>/g, '')).trim();
    const id = `sec-${tocItems.length + 1}`;
    if (cleanText) tocItems.push({ id, title: cleanText });
    const hasId = /\bid=/.test(attrs);
    return `<h2${hasId ? attrs : `${attrs} id="${id}"`}>${inner}</h2>`;
  });
  return { htmlWithIds, tocItems };
}

/** Injeta cards editoriais contextuais da Shopee no meio do artigo (após o 2º e 4º <h2>) sem quebrar o ritmo de leitura. */
function injectInlineShopeeAds(html = '', products = [], isEn = false, tags = []) {
  if (!html || !Array.isArray(products) || products.length === 0) return html;
  const slots = [2, 4];
  let h2Count = 0;
  let adIdx = 0;
  const angleLabel = getShopeeAngle(tags, isEn);

  return String(html).replace(/<h2\b[^>]*>[\s\S]*?<\/h2>/gi, (match) => {
    h2Count += 1;
    if (adIdx < products.length && slots.includes(h2Count)) {
      const p = products[adIdx++];
      const badgeText = p.desconto || (isEn ? 'Partner Pick' : 'Achado Shopee');
      const ratingHtml = p.avaliacao ? `<span class="inline-shopee-rating">${ico('star', 12)} ${escapeHtml(p.avaliacao)}</span>` : '';
      const adHtml = `
      <aside class="inline-shopee-ad" aria-label="${isEn ? 'Contextual recommendation' : 'Recomendação contextual'}">
        <div class="inline-shopee-kicker">${ico('bag', 13)} ${escapeHtml(angleLabel)}</div>
        <a href="${escapeHtml(p.link)}" target="_blank" rel="${escapeHtml(p.rel || 'sponsored nofollow')}" onclick="trackClick('shopee:inline')" class="inline-shopee-card">
          <img src="${escapeHtml(p.imagem)}" alt="${escapeHtml(p.titulo)}" class="inline-shopee-img" loading="lazy" />
          <div class="inline-shopee-info">
            <span class="inline-shopee-title">${escapeHtml(p.titulo)}</span>
            <div class="inline-shopee-meta">
              <span class="inline-shopee-price">${escapeHtml(p.preco)}</span>
              <span class="inline-shopee-badge">${escapeHtml(badgeText)}</span>
              ${ratingHtml}
            </div>
            <span class="shopee-trust-note">${isEn ? 'Supports Cringelândia at no extra cost' : 'Apoia a Cringelândia sem custo extra'}</span>
          </div>
          <span class="inline-shopee-cta">${isEn ? 'View deal' : 'Ver oferta'} ${ico('arrowRight', 13)}</span>
        </a>
      </aside>`;
      return `${adHtml}\n${match}`;
    }
    return match;
  });
}

/**
 * Base Shell CSS compartilhado para todas as páginas do Hyperfokus.
 */
function getSharedStyles() {
  return `
    :root {
      --bg: #080410;
      --card-bg: #120924;
      --card-border: rgba(168, 85, 247, 0.18);
      --accent-pink: #E60067;
      --accent-purple: #8B5CF6;
      --text-main: #f1f5f9;
      --text-muted: #94a3b8;
      --reader-font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      --reader-font-size: 1.125rem;
      --reader-line-height: 1.75;
      --reader-max-width: 780px;
      --reader-bg: #080410;
      --reader-text: #f1f5f9;
    }

    body.theme-sepia {
      --reader-bg: #f5eedc;
      --reader-text: #2c251e;
      --card-bg: #ebe2ce;
      --card-border: #d4c8af;
      --text-main: #2c251e;
      --text-muted: #5c5145;
    }
    body.theme-sepia .article-title,
    body.theme-sepia .article-content h2,
    body.theme-sepia .article-content h3,
    body.theme-sepia .hf-related-title,
    body.theme-sepia .inline-shopee-title,
    body.theme-sepia .rail-shopee-heading,
    body.theme-sepia .rail-shopee-title { color: #1f1914 !important; }
    body.theme-sepia .reader-toolbar { background: rgba(245, 238, 220, 0.95); }
    body.theme-sepia .reader-btn { background: rgba(44, 37, 30, 0.08); color: #2c251e; border-color: #c8ba9f; }
    body.theme-sepia .btn-outline { color: #2c251e; border-color: #c8ba9f; background: rgba(44, 37, 30, 0.05); }

    body.theme-contrast {
      --reader-bg: #000000;
      --reader-text: #ffffff;
      --card-bg: #111111;
      --card-border: #ffffff;
      --text-muted: #e2e8f0;
    }

    body.font-dyslexic {
      --reader-font-family: "OpenDyslexic", "Comic Sans MS", -apple-system, sans-serif;
      letter-spacing: 0.05em;
      word-spacing: 0.1em;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      background-color: var(--reader-bg);
      color: var(--reader-text);
      font-family: var(--reader-font-family);
      line-height: 1.6;
      max-width: 100%;
      overflow-x: clip;
      -webkit-text-size-adjust: 100%;
      min-width: 0;
    }

    a { color: var(--accent-pink); text-decoration: none; transition: all 0.2s; }
    a:hover { color: #f43f5e; text-decoration: underline; }

    .site-header {
      position: sticky;
      top: 0;
      z-index: 100;
      background: rgba(8, 4, 16, 0.9);
      -webkit-backdrop-filter: blur(24px);
      backdrop-filter: blur(24px);
      border-bottom: 1px solid rgba(168, 85, 247, 0.22);
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
      height: 4.5rem;
      display: flex;
      align-items: center;
      padding: 0 1rem;
    }

    .hf-nav { display: flex; align-items: center; gap: 1.25rem; font-size: 0.875rem; font-weight: 700; }
    .hf-nav a { color: var(--text-muted); text-decoration: none; }
    .hf-nav a:hover, .hf-nav a:focus-visible { color: #fff; }
    .hf-nav a.hf-nav-btn {
      padding: 0.3rem 0.7rem;
      border-radius: 999px;
      font-size: 0.8rem;
      border: 1px solid var(--card-border);
      background: rgba(255, 255, 255, 0.04);
      color: #f1f5f9;
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
    }
    .hf-nav a.hf-nav-btn--cringelandia {
      border-color: rgba(230, 0, 103, 0.35);
      color: #fb7185;
    }
    .hf-nav a.hf-nav-btn--cringelandia:hover {
      background: rgba(230, 0, 103, 0.14);
      border-color: rgba(230, 0, 103, 0.6);
      color: #fff;
    }
    .hf-nav a.hf-nav-btn--devs {
      border-color: rgba(139, 92, 246, 0.4);
      color: #c084fc;
    }
    .hf-nav a.hf-nav-btn--devs:hover {
      background: rgba(139, 92, 246, 0.14);
      border-color: rgba(139, 92, 246, 0.65);
      color: #fff;
    }
    .hf-eco-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.625rem;
      margin-top: 1rem;
    }
    .hf-eco-btn--cringelandia {
      border-color: rgba(230, 0, 103, 0.45);
      background: rgba(230, 0, 103, 0.08);
    }
    .hf-eco-btn--cringelandia:hover {
      border-color: rgba(230, 0, 103, 0.75);
      background: rgba(230, 0, 103, 0.18);
    }
    .hf-eco-btn--devs {
      border-color: rgba(139, 92, 246, 0.45);
      background: rgba(139, 92, 246, 0.08);
    }
    .hf-eco-btn--devs:hover {
      border-color: rgba(139, 92, 246, 0.75);
      background: rgba(139, 92, 246, 0.18);
    }
    .nav-actions { display: flex; align-items: center; gap: 0.5rem; }
    .hf-auth { font-size: 0.8rem; white-space: nowrap; }
    @media (max-width: 860px) { .hf-nav { display: none; } }
    @media (max-width: 560px) {
      .hf-hide-sm { display: none; }
      .hf-auth, .hf-lang { padding: 6px 10px; font-size: 0.75rem; }
      .brand { font-size: 1rem; gap: 0.4rem; }
      /* No celular some só o "Pyxie": o nome da seção (Hyperfokus, Editor) continua visível */
      .hf-brand-prefix { display: none; }
      .header-inner { gap: 0.5rem; }
    }
    /* Telas mobile e Instagram WebView: o cadastro sai do topo (a tela de entrar leva até ele) */
    @media (max-width: 560px) {
      .nav-actions .hf-signup { display: none !important; }
      .site-header { padding: 0 0.75rem; }
      .header-inner { min-width: 0; }
      .article-toc, .article-toc li, .article-toc a, .card-editorial-featured, .card-editorial {
        overflow-wrap: anywhere;
        word-break: break-word;
      }
    }
    .header-inner {
      gap: 1rem;
      max-width: 1200px;
      width: 100%;
      margin: 0 auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      font-weight: 900;
      font-size: 1.25rem;
      color: #ffffff;
      text-decoration: none;
    }
    .brand img { width: 34px; height: 34px; object-fit: contain; }
    .brand-tag {
      font-size: 0.75rem;
      background: var(--accent-pink);
      color: #fff;
      padding: 2px 8px;
      border-radius: 999px;
      text-transform: uppercase;
      font-weight: 800;
      letter-spacing: 0.5px;
    }

    .nav-actions {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }

    .hf-ico {
      display: inline-block;
      vertical-align: -0.18em;
      flex-shrink: 0;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.45rem;
      padding: 0.52rem 1rem;
      border-radius: 0.8rem;
      font-size: 0.875rem;
      font-weight: 700;
      cursor: pointer;
      border: 1px solid transparent;
      transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.18s, border-color 0.18s, box-shadow 0.18s;
      text-decoration: none;
      touch-action: manipulation;
    }
    .btn:focus-visible, a:focus-visible, button:focus-visible, input:focus-visible {
      outline: 2px solid var(--accent-pink);
      outline-offset: 2px;
    }
    .btn-pink {
      background: linear-gradient(135deg, #E60067, #c9005b);
      color: #fff;
      box-shadow: 0 4px 16px rgba(230, 0, 103, 0.28);
    }
    .btn-pink:hover {
      background: linear-gradient(135deg, #f43f5e, #E60067);
      color: #fff;
      text-decoration: none;
      transform: translateY(-1px);
      box-shadow: 0 8px 22px rgba(230, 0, 103, 0.4);
    }
    .btn-outline { background: rgba(255, 255, 255, 0.045); color: #f8fafc; border-color: var(--card-border); }
    .btn-outline:hover { background: rgba(255, 255, 255, 0.1); border-color: rgba(168, 85, 247, 0.45); text-decoration: none; transform: translateY(-1px); }
    .btn-pill-active {
      background: rgba(230, 0, 103, 0.18) !important;
      border-color: rgba(230, 0, 103, 0.65) !important;
      color: #fff !important;
    }

    /* Faixa de Identidade da Comunidade Cringelândia no Hero */
    .hf-community-eyebrow {
      display: inline-flex;
      align-items: center;
      flex-wrap: nowrap;
      gap: 0.55rem;
      padding: 0.45rem 0.9rem;
      border-radius: 14px;
      background: linear-gradient(90deg, rgba(230, 0, 103, 0.14), rgba(139, 92, 246, 0.14));
      border: 1px solid rgba(230, 0, 103, 0.35);
      color: #f8fafc;
      font-size: 0.78rem;
      font-weight: 700;
      line-height: 1.35;
      margin-bottom: 1rem;
      text-decoration: none;
      max-width: 100%;
    }
    .hf-community-eyebrow:hover {
      border-color: rgba(230, 0, 103, 0.7);
      text-decoration: none;
      color: #fff;
    }
    .hf-community-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #22c55e;
      box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.22);
      flex-shrink: 0;
    }

    /* Busca rápida + filtros modernos */
    .hf-search-bar {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      background: rgba(18, 9, 36, 0.9);
      border: 1px solid var(--card-border);
      border-radius: 0.9rem;
      padding: 0.35rem 0.5rem 0.35rem 0.85rem;
      margin-bottom: 1.25rem;
      transition: border-color 0.2s;
    }
    .hf-search-bar:focus-within { border-color: rgba(230, 0, 103, 0.65); }
    .hf-search-bar input {
      flex: 1;
      min-width: 0;
      background: transparent;
      border: none;
      color: #fff;
      font-family: inherit;
      font-size: 0.9rem;
      padding: 0.4rem 0.25rem;
      outline: none;
    }
    .hf-search-bar input::placeholder { color: var(--text-muted); }

    /* Botão Salvar (Bookmark em localStorage) */
    .hf-bookmark-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      padding: 0.32rem 0.65rem;
      border-radius: 999px;
      border: 1px solid var(--card-border);
      background: rgba(255, 255, 255, 0.04);
      color: var(--text-muted);
      font-size: 0.75rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.18s;
      touch-action: manipulation;
    }
    .hf-bookmark-btn:hover { color: #fff; border-color: rgba(230, 0, 103, 0.55); }
    .hf-bookmark-btn.is-saved {
      background: rgba(230, 0, 103, 0.18);
      border-color: rgba(230, 0, 103, 0.7);
      color: #fda4af;
    }
    .hf-bookmark-btn.is-saved svg { fill: currentColor; }

    /* Faixa editorial da Comunidade Cringelândia (visibilidade sem poluir) */
    .hf-cringelandia-strip {
      margin: 2.25rem 0;
      padding: 1.4rem 1.5rem;
      border-radius: 1.2rem;
      background: linear-gradient(135deg, rgba(230, 0, 103, 0.11), rgba(18, 9, 36, 0.94) 55%, rgba(139, 92, 246, 0.13));
      border: 1px solid rgba(230, 0, 103, 0.32);
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 1.15rem;
    }
    .hf-cringelandia-strip-copy { flex: 1 1 320px; min-width: 0; }
    .hf-cringelandia-strip-kicker {
      display: inline-flex;
      align-items: center;
      gap: 0.38rem;
      font-size: 0.72rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #fda4af;
      margin-bottom: 0.35rem;
    }
    .hf-cringelandia-strip h3 {
      font-size: 1.18rem;
      font-weight: 900;
      color: #fff;
      margin-bottom: 0.3rem;
    }
    .hf-cringelandia-strip p {
      font-size: 0.875rem;
      color: var(--text-muted);
      line-height: 1.5;
      margin: 0;
    }
    .hf-cringelandia-strip-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.55rem;
      align-items: center;
    }

    /* Vitrine Sutil do Museu de Artes (Home) */
    .hf-museum-strip {
      margin-top: 2.25rem;
      padding: 1.35rem;
      border-radius: 1.2rem;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
    }
    .hf-museum-strip-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.75rem;
      margin-bottom: 1rem;
    }
    .hf-museum-strip-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 0.75rem;
    }
    @media (max-width: 680px) {
      .hf-museum-strip-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }

    /* Continue Lendo (Artigos Relacionados para Retenção e SEO) */
    .hf-related-section {
      margin: 2.5rem 0;
    }
    .hf-related-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      margin-bottom: 1rem;
    }
    .hf-related-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr));
      gap: 1rem;
    }
    .hf-related-card {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      padding: 1.1rem;
      border-radius: 1rem;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      text-decoration: none !important;
      transition: transform 0.2s, border-color 0.2s;
    }
    .hf-related-card:hover {
      transform: translateY(-2px);
      border-color: rgba(230, 0, 103, 0.55);
    }
    .hf-related-title {
      font-size: 0.96rem;
      font-weight: 800;
      color: #fff;
      line-height: 1.35;
    }
    .hf-related-meta {
      margin-top: auto;
      font-size: 0.75rem;
      color: var(--text-muted);
      display: flex;
      align-items: center;
      gap: 0.4rem;
    }

    /* Micro-confiança e badges de marketing Shopee */
    .shopee-trust-note {
      display: block;
      font-size: 0.68rem;
      color: var(--text-muted);
      margin-top: 0.25rem;
    }
    .reader-eta-pill {
      font-size: 0.74rem;
      font-weight: 700;
      color: #fda4af;
      background: rgba(230, 0, 103, 0.14);
      border: 1px solid rgba(230, 0, 103, 0.35);
      padding: 3px 9px;
      border-radius: 999px;
      white-space: nowrap;
    }
    .article-toc a.is-active {
      color: var(--accent-pink);
      font-weight: 800;
    }

    .main-container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 2rem 1rem 4rem;
    }

    /* Tag Pills */
    .tag-pill {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 999px;
      background: rgba(230, 0, 103, 0.12);
      color: var(--accent-pink);
      border: 1px solid rgba(230, 0, 103, 0.3);
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    /* Bento Cards */
    .bento-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr));
      gap: 1.5rem;
      margin-top: 1.5rem;
    }

    .card {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 1.25rem;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      transition: transform 0.2s, border-color 0.2s, box-shadow 0.2s;
    }
    .card:hover {
      transform: translateY(-3px);
      border-color: rgba(230, 0, 103, 0.4);
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.4);
    }

    .card-thumb {
      width: 100%;
      height: 200px;
      object-fit: cover;
      background: #1a0b36;
    }

    .card-body {
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      flex: 1;
    }

    .card-title {
      font-size: 1.25rem;
      font-weight: 800;
      margin: 0.5rem 0;
      color: #ffffff;
      line-height: 1.35;
    }
    .card-title a { color: inherit; text-decoration: none; }
    .card-title a:hover { color: var(--accent-pink); }

    .card-meta {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      font-size: 0.8125rem;
      color: var(--text-muted);
      margin-top: auto;
      padding-top: 1rem;
      border-top: 1px solid rgba(255, 255, 255, 0.06);
    }
    .author-avatar {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      object-fit: cover;
      background: #2e1065;
    }

    /* Layout com Sidebar */
    .layout-sidebar {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 340px;
      gap: 2.5rem;
      margin-top: 2rem;
    }

    @media (max-width: 900px) {
      .layout-sidebar {
        grid-template-columns: minmax(0, 1fr);
      }
      .layout-sidebar > * {
        min-width: 0;
      }
    }

    /* Sidebar Widgets */
    .widget {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 1.25rem;
      padding: 1.25rem;
      margin-bottom: 1.5rem;
    }
    .widget-title {
      font-size: 1rem;
      font-weight: 800;
      color: #fff;
      margin-bottom: 1rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .shopee-item {
      display: flex;
      gap: 0.75rem;
      padding: 0.75rem 0;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
      align-items: center;
    }
    .shopee-item:last-child { border-bottom: none; }
    .shopee-thumb {
      width: 56px;
      height: 56px;
      border-radius: 0.5rem;
      object-fit: cover;
      background: #1a0b36;
      flex-shrink: 0;
    }
    .shopee-info { flex: 1; min-width: 0; }
    .shopee-name {
      font-size: 0.8125rem;
      font-weight: 700;
      color: #f1f5f9;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      display: block;
    }
    .shopee-price {
      font-size: 0.8125rem;
      color: #fb7185;
      font-weight: 800;
    }

    /* Museum Sidebar Preview */
    .museum-preview-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.55rem;
      margin-bottom: 0.9rem;
    }
    .museum-preview-item {
      position: relative;
      display: block;
      aspect-ratio: 1 / 1;
      border-radius: 0.65rem;
      overflow: hidden;
      border: 1px solid var(--card-border);
      background: #1a0b36;
      text-decoration: none;
      transition: transform 0.2s, border-color 0.2s;
    }
    .museum-preview-item:hover {
      transform: translateY(-2px);
      border-color: rgba(230, 0, 103, 0.6);
    }
    .museum-preview-thumb {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .museum-preview-author {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      padding: 0.3rem 0.45rem;
      font-size: 0.7rem;
      font-weight: 700;
      color: #fff;
      background: linear-gradient(transparent, rgba(8, 4, 16, 0.88));
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* Leitor Acessível do Artigo */
    .reader-toolbar {
      position: sticky;
      top: 64px;
      z-index: 90;
      background: rgba(8, 4, 16, 0.94);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--card-border);
      padding: 0.5rem 1rem;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
    }
    .reader-controls {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: wrap;
    }
    .reader-btn {
      padding: 4px 10px;
      font-size: 0.75rem;
      font-weight: 700;
      border-radius: 6px;
      border: 1px solid var(--card-border);
      background: rgba(255, 255, 255, 0.05);
      color: var(--reader-text);
      cursor: pointer;
    }
    .reader-btn:hover { background: rgba(255, 255, 255, 0.15); }
    .reader-btn.active {
      background: var(--accent-pink);
      color: #fff;
      border-color: var(--accent-pink);
    }

    .article-wrap {
      max-width: var(--reader-max-width);
      margin: 0 auto;
      padding: 2rem 1rem 4rem;
    }

    .article-header { margin-bottom: 2rem; }
    .article-title {
      font-size: clamp(2rem, 5vw, 3rem);
      font-weight: 900;
      line-height: 1.2;
      color: #ffffff;
      margin: 0.75rem 0 1rem;
    }

    .article-meta-bar {
      display: flex;
      align-items: center;
      gap: 1rem;
      flex-wrap: wrap;
      color: var(--text-muted);
      font-size: 0.875rem;
      padding-bottom: 1.25rem;
      border-bottom: 1px solid var(--card-border);
    }

    /* Editorial Text-Only Cards (Retencao & SEO) */
    .card-editorial {
      position: relative;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 1.25rem;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      padding: 1.5rem;
      transition: transform 0.2s, border-color 0.2s, box-shadow 0.2s;
    }
    .card-editorial::before {
      content: "";
      position: absolute;
      top: 0; left: 0; right: 0;
      height: 3px;
      background: linear-gradient(90deg, var(--accent-pink), var(--accent-purple));
      opacity: 0.78;
    }
    .card-editorial:hover {
      transform: translateY(-3px);
      border-color: rgba(230, 0, 103, 0.45);
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.4);
    }
    .card-cover-wrap {
      display: block;
      margin: -1.5rem -1.5rem 1rem -1.5rem;
      aspect-ratio: 16 / 9;
      overflow: hidden;
      background: #140826;
      border-bottom: 1px solid var(--card-border);
    }
    .card-cover-wrap img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      transition: transform 0.35s ease;
    }
    .card-editorial:hover .card-cover-wrap img { transform: scale(1.03); }
    .featured-cover-wrap {
      display: block;
      aspect-ratio: 16 / 9;
      width: 100%;
      max-height: 360px;
      border-radius: 1rem;
      overflow: hidden;
      border: 1px solid var(--card-border);
      background: #140826;
      margin-bottom: 0.35rem;
    }
    .featured-cover-wrap img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .card-editorial-featured {
      position: relative;
      background: linear-gradient(135deg, #18092e 0%, #0d041a 100%);
      border: 1px solid rgba(230, 0, 103, 0.42);
      border-radius: 1.35rem;
      overflow: hidden;
      padding: clamp(1.5rem, 3vw, 2.5rem);
      display: flex;
      flex-direction: column;
      gap: 0.9rem;
    }
    .card-editorial-featured::before {
      content: "";
      position: absolute;
      top: 0; left: 0; right: 0;
      height: 4px;
      background: linear-gradient(90deg, var(--accent-pink), var(--accent-purple), #38bdf8);
    }
    .card-excerpt {
      color: var(--text-muted);
      font-size: 0.92rem;
      line-height: 1.55;
      margin: 0.35rem 0 1rem;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .reading-progress-wrap {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      height: 3px;
      z-index: 150;
      background: transparent;
      pointer-events: none;
    }
    .reading-progress-bar {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #E60067, #8B5CF6);
      transition: width 0.08s linear;
    }
    .article-toc {
      margin: 1.75rem 0 2rem;
      padding: 1.1rem 1.35rem;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-left: 3px solid var(--accent-purple);
      border-radius: 0.9rem;
    }
    .article-toc-title {
      font-size: 0.8rem;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      font-weight: 800;
      color: #c084fc;
      margin-bottom: 0.65rem;
    }
    .article-toc ol {
      margin: 0;
      padding-left: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      font-size: 0.92rem;
    }
    .article-toc a {
      color: var(--reader-text);
      font-weight: 600;
    }
    .article-toc a:hover {
      color: var(--accent-pink);
    }

    .article-content {
      font-size: var(--reader-font-size);
      line-height: var(--reader-line-height);
      color: var(--reader-text);
    }
    .article-content p { margin-bottom: 1.4rem; }
    .article-content h2 {
      font-size: 1.65rem;
      font-weight: 900;
      color: #fff;
      margin: 2.5rem 0 1rem;
      padding-left: 0.85rem;
      border-left: 3px solid var(--accent-pink);
    }
    .article-content h3 { font-size: 1.3rem; font-weight: 800; color: #f1f5f9; margin: 2rem 0 0.75rem; }
    .article-content ul, .article-content ol { padding-left: 1.4rem; margin-bottom: 1.4rem; }
    .article-content li { margin-bottom: 0.45rem; }
    .article-content blockquote {
      border-left: 4px solid var(--accent-pink);
      padding: 0.75rem 1.25rem;
      background: rgba(230, 0, 103, 0.06);
      border-radius: 0 0.75rem 0.75rem 0;
      margin: 1.5rem 0;
      font-style: italic;
    }
    .article-content pre {
      background: #040208;
      border: 1px solid var(--card-border);
      padding: 1rem;
      border-radius: 0.75rem;
      overflow-x: auto;
      margin: 1.5rem 0;
      font-size: 0.875rem;
    }
    .article-content code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      background: rgba(255, 255, 255, 0.08);
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 0.9em;
    }

    .internal-seo-link {
      color: #ec4899;
      font-weight: 600;
      border-bottom: 1px dashed #ec4899;
      text-decoration: none;
    }
    .internal-seo-link:hover {
      color: #f43f5e;
      border-bottom-style: solid;
    }

    /* Modal de Coautores */
    .modal-backdrop {
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.8);
      backdrop-filter: blur(8px);
      z-index: 200;
      align-items: center;
      justify-content: center;
      padding: 1rem;
    }
    .modal-backdrop.open { display: flex; }
    .modal-card {
      background: #120924;
      border: 1px solid var(--card-border);
      border-radius: 1.25rem;
      width: 100%;
      max-width: 440px;
      padding: 1.5rem;
    }

    .hf-feed { text-align: center; margin: 48px 0 -40px; font-size: 0.85rem; }
    .hf-feed a { color: var(--text-muted); }

    /* Navegação mobile horizontal (corrige ausência de menu no Instagram WebView e celulares) */
    .hf-mobile-nav {
      display: none;
    }
    @media (max-width: 860px) {
      .hf-mobile-nav {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.5rem 0.75rem;
        background: rgba(12, 6, 24, 0.94);
        border-bottom: 1px solid rgba(168, 85, 247, 0.16);
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
        scrollbar-width: none;
      }
      .hf-mobile-nav::-webkit-scrollbar { display: none; }
      .hf-mobile-nav a {
        flex: 0 0 auto;
        padding: 0.42rem 0.75rem;
        border-radius: 999px;
        font-size: 0.78rem;
        font-weight: 700;
        color: #e2e8f0;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(168, 85, 247, 0.22);
        white-space: nowrap;
        text-decoration: none;
      }
      .hf-mobile-nav a.hf-mob-pink { border-color: rgba(230, 0, 103, 0.45); color: #fda4af; }
      .hf-mobile-nav a.hf-mob-violet { border-color: rgba(139, 92, 246, 0.45); color: #d8b4fe; }
    }

    /* Shell de Artigo com Lateral de Anúncios Shopee Sticky (Desktop) + Fluxo Limpo (Mobile) */
    .article-shell {
      max-width: 1160px;
      margin: 0 auto;
      padding: 0 1rem;
      display: grid;
      grid-template-columns: minmax(0, 1fr) 300px;
      gap: 2.25rem;
      align-items: start;
    }
    .article-shell .article-wrap {
      max-width: var(--reader-max-width);
      width: 100%;
      margin: 0 auto;
      padding: 2rem 0 4rem;
      min-width: 0;
    }
    .article-ad-rail {
      position: sticky;
      top: 5.5rem;
      padding: 2rem 0 2rem;
      min-width: 0;
    }
    .rail-shopee-box {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 1.1rem;
      padding: 1rem;
    }
    .rail-shopee-heading {
      font-size: 0.85rem;
      font-weight: 800;
      color: #fff;
      margin-bottom: 0.25rem;
      display: flex;
      align-items: center;
      gap: 0.4rem;
    }
    .rail-shopee-sub {
      font-size: 0.72rem;
      color: var(--text-muted);
      margin-bottom: 0.85rem;
    }
    .rail-shopee-list {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .rail-shopee-card {
      display: flex;
      align-items: center;
      gap: 0.7rem;
      padding: 0.65rem;
      border-radius: 0.8rem;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(168, 85, 247, 0.16);
      text-decoration: none !important;
      transition: border-color 0.2s, transform 0.15s;
    }
    .rail-shopee-card:hover {
      border-color: rgba(230, 0, 103, 0.55);
      transform: translateY(-1px);
    }
    .rail-shopee-card img {
      width: 58px;
      height: 58px;
      border-radius: 0.6rem;
      object-fit: cover;
      flex-shrink: 0;
      background: #1a0b36;
    }
    .rail-shopee-title {
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      font-size: 0.78rem;
      font-weight: 700;
      color: #f1f5f9;
      line-height: 1.3;
    }
    .rail-shopee-price {
      font-size: 0.82rem;
      font-weight: 800;
      color: #fb7185;
      margin-top: 0.2rem;
      display: flex;
      align-items: center;
      gap: 0.4rem;
      flex-wrap: wrap;
    }

    /* Card Shopee Inline dentro do corpo do artigo */
    .inline-shopee-ad {
      margin: 2rem 0;
      padding: 0.9rem 1rem;
      border-radius: 1rem;
      background: linear-gradient(135deg, rgba(230, 0, 103, 0.09), rgba(139, 92, 246, 0.08));
      border: 1px solid rgba(230, 0, 103, 0.28);
    }
    .inline-shopee-kicker {
      font-size: 0.7rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #fda4af;
      margin-bottom: 0.55rem;
    }
    .inline-shopee-card {
      display: flex;
      align-items: center;
      gap: 0.9rem;
      text-decoration: none !important;
      color: inherit;
    }
    .inline-shopee-img {
      width: 68px;
      height: 68px;
      border-radius: 0.7rem;
      object-fit: cover;
      flex-shrink: 0;
      background: #1a0b36;
    }
    .inline-shopee-info { min-width: 0; flex: 1; }
    .inline-shopee-title {
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      font-size: 0.92rem;
      font-weight: 700;
      color: #fff;
      line-height: 1.3;
    }
    .inline-shopee-meta {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.45rem;
      margin-top: 0.35rem;
    }
    .inline-shopee-price { font-size: 0.95rem; font-weight: 900; color: #fb7185; }
    .inline-shopee-badge {
      font-size: 0.68rem;
      font-weight: 800;
      padding: 2px 7px;
      border-radius: 999px;
      background: rgba(230, 0, 103, 0.22);
      color: #fda4af;
    }
    .inline-shopee-rating { font-size: 0.72rem; color: #fde68a; font-weight: 700; }
    .inline-shopee-cta {
      flex-shrink: 0;
      padding: 0.5rem 0.85rem;
      border-radius: 0.7rem;
      background: var(--accent-pink);
      color: #fff;
      font-size: 0.78rem;
      font-weight: 800;
      white-space: nowrap;
    }

    /* Proteção mobile & Instagram WebView */
    .article-title, .article-content, .article-content p, .article-content a, .article-content li {
      overflow-wrap: anywhere;
      word-break: break-word;
    }
    .share-actions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .engagement-wall {
      display: none;
      position: fixed;
      bottom: max(14px, env(safe-area-inset-bottom));
      right: 14px;
      left: 14px;
      max-width: 360px;
      margin-left: auto;
      background: #120924;
      border: 2px solid #E60067;
      border-radius: 1rem;
      padding: 1.1rem;
      box-shadow: 0 12px 35px rgba(0, 0, 0, 0.75);
      z-index: 999;
    }
    .reader-toolbar-toggle { display: none; }

    /* Popover elegante de compartilhamento de citação selecionada */
    .quote-share-bar {
      position: fixed;
      z-index: 1100;
      display: none;
      align-items: center;
      gap: 0.35rem;
      padding: 0.4rem 0.5rem;
      border-radius: 999px;
      background: rgba(18, 9, 36, 0.96);
      border: 1px solid rgba(230, 0, 103, 0.65);
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.65);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
    }
    .quote-share-bar.open { display: flex; }
    .quote-share-btn {
      border: none;
      background: rgba(255, 255, 255, 0.08);
      color: #fff;
      font-size: 0.74rem;
      font-weight: 700;
      padding: 0.42rem 0.7rem;
      border-radius: 999px;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.15s;
    }
    .quote-share-btn:hover { background: rgba(230, 0, 103, 0.45); }
    .quote-share-btn--primary { background: var(--accent-pink); }
    .quote-share-btn--primary:hover { background: #f43f5e; }

    @media (max-width: 1120px) {
      .article-shell {
        grid-template-columns: minmax(0, 1fr);
        gap: 0;
      }
      .article-ad-rail {
        position: static;
        padding: 0 0 2rem;
      }
      .rail-shopee-list {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
      }
    }
    @media (max-width: 640px) {
      .article-shell { padding: 0 0.75rem; }
      .article-shell .article-wrap { padding: 1.25rem 0 3rem; }
      .article-title { font-size: 1.6rem !important; line-height: 1.22 !important; }
      .inline-shopee-card { flex-wrap: wrap; }
      .inline-shopee-cta { width: 100%; text-align: center; }
      .reader-toolbar { padding: 0.5rem 0.75rem; }
      .reader-toolbar-toggle {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        background: rgba(255, 255, 255, 0.06);
        color: #f1f5f9;
        border: 1px solid var(--card-border);
        border-radius: 0.6rem;
        padding: 0.45rem 0.8rem;
        font-size: 0.78rem;
        font-weight: 700;
        cursor: pointer;
        width: 100%;
        justify-content: center;
      }
      .reader-toolbar:not(.is-open) .reader-controls { display: none; }
      .reader-toolbar.is-open .reader-controls { margin-top: 0.5rem; }
      .quote-share-bar {
        left: 10px !important;
        right: 10px !important;
        top: auto !important;
        bottom: max(12px, env(safe-area-inset-bottom)) !important;
        transform: none !important;
        justify-content: center;
        flex-wrap: wrap;
        border-radius: 1rem;
      }
    }

    /* Footer */
    .site-footer {
      border-top: 1px solid var(--card-border);
      padding: 3rem 1rem 2rem;
      background: #05020a;
      font-size: 0.875rem;
      color: var(--text-muted);
      text-align: center;
    }
    .footer-links {
      display: flex;
      justify-content: center;
      gap: 1.5rem;
      margin-bottom: 1.5rem;
      flex-wrap: wrap;
    }
  `;
}

/**
 * Script injetado para o Leitor Acessível (Kindle-style, sem quebrar SEO e sem recarregar página).
 */
function getReaderScript() {
  return getReaderScriptBody();
}

/**
 * Tracking mínimo para páginas que não carregam o leitor (a home, por exemplo).
 * Sem isso, `trackClick` não existia na home e o clique em afiliado não era contado.
 */
function getTrackingScript(articleId = 'global') {
  return `<script>
    if (typeof window.trackClick !== 'function') {
      window.trackClick = function (target) {
        const payload = JSON.stringify({ articleId: '${articleId}', event: 'click', target: String(target || '') });
        if (navigator.sendBeacon) navigator.sendBeacon('/api/hyperfokus/beacon', payload);
        else fetch('/api/hyperfokus/beacon', { method: 'POST', body: payload, keepalive: true }).catch(() => {});
      };
    }
  </script>`;
}

/**
 * Cabeçalho único do Hyperfokus: navegação, idioma e entrada (Entrar / Criar conta ou Escrever / Meu perfil).
 * `path` é o caminho sem query; o botão de idioma e o redirect do login voltam para ele.
 */
function renderSiteHeader({ lang = 'pt', user = null, path = '/hyperfokus', brandLabel = 'Hyperfokus' } = {}) {
  const isEn = lang === 'en';
  const q = isEn ? '?lang=en' : '';
  const here = `${path}${q}`;
  const langHref = isEn ? path : `${path}?lang=en`;
  const homeHref = isEn ? '/en/' : '/';
  const cringelandiaHref = isEn ? '/en/cringelandia' : '/cringelandia';
  const museumHref = isEn ? '/en/museum' : '/museu';
  const devsHref = isEn ? '/devs' : '/devs/pt';
  const authHtml = user
    ? `<a href="/meu-perfil/escrever${q}" class="btn btn-pink hf-auth">${ico('pen', 14)} <span class="hf-hide-sm">${isEn ? 'Write' : 'Escrever'}</span></a>
        <a href="/meu-perfil${q}" class="btn btn-outline hf-auth">${isEn ? 'My profile' : 'Meu perfil'}</a>`
    : `<a href="/login?redirect=${encodeURIComponent(here)}${isEn ? '&lang=en' : ''}" class="btn btn-outline hf-auth">${isEn ? 'Sign in' : 'Entrar'}</a>
        <a href="/cadastro?redirect=${encodeURIComponent(here)}${isEn ? '&lang=en' : ''}" class="btn btn-pink hf-auth hf-signup">${isEn ? 'Create account' : 'Criar conta'}</a>`;
  return `
  <header class="site-header">
    <div class="header-inner">
      <a href="/hyperfokus${q}" class="brand">
        <img src="/assets/pyxie/sticker/sticker_smile.png" alt="${isEn ? 'Pyxie, the blog mascot' : 'Pyxie, mascote do blog'}" width="34" height="34" />
        <span><span class="hf-brand-prefix">Pyxie </span><span style="color:var(--accent-pink);">${escapeHtml(brandLabel)}</span></span>
      </a>
      <nav class="hf-nav" aria-label="${isEn ? 'Blog navigation' : 'Navegação do blog'}">
        <a href="${homeHref}">${isEn ? 'Pyxie home' : 'Início da Pyxie'}</a>
        <a href="/hyperfokus${q}">${isEn ? 'Articles' : 'Artigos'}</a>
        <a href="${museumHref}">${ico('palette', 14)} ${isEn ? 'Museum' : 'Museu'}</a>
        <a href="/hyperfokus/como-participar${q}">${isEn ? 'Publish' : 'Publicar'}</a>
        <a href="${cringelandiaHref}" class="hf-nav-btn hf-nav-btn--cringelandia">${ico('discord', 14)} Cringelândia</a>
        <a href="${devsHref}" class="hf-nav-btn hf-nav-btn--devs">${ico('gamepad', 14)} Pyxie Devs</a>
      </nav>
      <div class="nav-actions">
        <a href="${langHref}" class="btn btn-outline hf-lang" hreflang="${isEn ? 'pt-BR' : 'en'}" aria-label="${isEn ? 'Ler em português' : 'Read in English'}">${ico('globe', 14)} <span class="hf-hide-sm">${isEn ? 'Português' : 'English'}</span></a>
        ${authHtml}
      </div>
    </div>
  </header>
  <nav class="hf-mobile-nav" aria-label="${isEn ? 'Mobile quick links' : 'Atalhos mobile'}">
    <a href="/hyperfokus${q}">${ico('book', 13)} ${isEn ? 'Articles' : 'Artigos'}</a>
    <a href="${cringelandiaHref}" class="hf-mob-pink">${ico('discord', 13)} Cringelândia</a>
    <a href="${museumHref}">${ico('palette', 13)} ${isEn ? 'Museum' : 'Museu'}</a>
    <a href="${devsHref}" class="hf-mob-violet">${ico('gamepad', 13)} Pyxie Devs</a>
    <a href="/hyperfokus/como-participar${q}">${ico('pen', 13)} ${isEn ? 'Publish' : 'Publicar'}</a>
    <a href="${homeHref}">${ico('home', 13)} Pyxie</a>
  </nav>`;
}

function getReaderScriptBody() {
  return `
    <script>
      (function() {
        const PREF_KEY = 'hyperfokus_reader_pref';
        let prefs = {
          size: 2, // 0..4 (14, 16, 18, 20, 22)
          width: 'normal', // compact, normal, wide
          lineHeight: '1.75',
          font: 'sans', // sans, dyslexic
          theme: 'dark' // dark, sepia, contrast
        };

        try {
          const saved = localStorage.getItem(PREF_KEY);
          if (saved) prefs = Object.assign(prefs, JSON.parse(saved));
        } catch (_) {}

        const SIZES = ['0.875rem', '1rem', '1.125rem', '1.25rem', '1.375rem'];
        const WIDTHS = { compact: '640px', normal: '780px', wide: '960px' };

        function syncActiveButtons() {
          document.querySelectorAll('[data-reader-width]').forEach(function(b) {
            b.classList.toggle('active', b.getAttribute('data-reader-width') === prefs.width);
          });
          document.querySelectorAll('[data-reader-lh]').forEach(function(b) {
            b.classList.toggle('active', b.getAttribute('data-reader-lh') === String(prefs.lineHeight));
          });
          document.querySelectorAll('[data-reader-theme]').forEach(function(b) {
            b.classList.toggle('active', b.getAttribute('data-reader-theme') === prefs.theme);
          });
          document.querySelectorAll('[data-reader-dyslexic]').forEach(function(b) {
            b.classList.toggle('active', prefs.font === 'dyslexic');
          });
        }

        function applyPrefs() {
          const root = document.documentElement;
          const body = document.body;

          root.style.setProperty('--reader-font-size', SIZES[prefs.size] || '1.125rem');
          root.style.setProperty('--reader-max-width', WIDTHS[prefs.width] || '780px');
          root.style.setProperty('--reader-line-height', prefs.lineHeight);

          body.classList.remove('theme-sepia', 'theme-contrast');
          if (prefs.theme === 'sepia') body.classList.add('theme-sepia');
          if (prefs.theme === 'contrast') body.classList.add('theme-contrast');

          body.classList.remove('font-dyslexic');
          if (prefs.font === 'dyslexic') body.classList.add('font-dyslexic');

          syncActiveButtons();

          try {
            localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
          } catch (_) {}
        }

        window.setReaderSize = function(delta) {
          prefs.size = Math.max(0, Math.min(4, prefs.size + delta));
          applyPrefs();
        };

        window.setReaderWidth = function(w) {
          prefs.width = w;
          applyPrefs();
        };

        window.setReaderLineHeight = function(lh) {
          prefs.lineHeight = lh;
          applyPrefs();
        };

        window.setReaderTheme = function(theme) {
          prefs.theme = theme;
          applyPrefs();
        };

        window.toggleReaderDyslexic = function() {
          prefs.font = prefs.font === 'dyslexic' ? 'sans' : 'dyslexic';
          applyPrefs();
        };

        document.addEventListener('DOMContentLoaded', applyPrefs);
        applyPrefs();
      })();
    </script>
  `;
}

/**
 * Renderiza a Home do Blog (/hyperfokus).
 */
function renderHomePage({ articles = [], total = 0, page = 1, totalPages = 1, activeTab = 'recent', activeTag = null, searchQuery = '', lang = 'pt', user = null, tags = [], museumArts = null, museumTotal = null } = {}) {
  const isEn = lang === 'en';
  const seo = buildHomeSeo({ lang, tag: activeTag });
  const hasSearch = Boolean(searchQuery && String(searchQuery).trim());
  const featured = !hasSearch ? (articles[0] || null) : null;
  const list = featured ? articles.slice(1) : articles;
  const cringelandiaHref = isEn ? '/en/cringelandia' : '/cringelandia';
  const devsHref = isEn ? '/devs' : '/devs/pt';
  const museumHref = isEn ? '/en/museum' : '/museu';

  // Plano de SEO, Fase 4: afiliado só em página de dor prática (ver src/achadinhos/contextual.js); o portal não tem.
  const shopeeProducts = [];
  const shopeeAngle = getShopeeAngle(activeTag ? [activeTag] : ['neurodivergencia'], isEn);

  // Projetos da comunidade: as 3 divulgações aprovadas mais recentes do mural de Parcerias.
  let communityProjects = [];
  try {
    communityProjects = require('../partnerships/partnershipManager').getPartnershipCatalog().catalog.slice(0, 3);
  } catch (_) {}

  // Prévia do Museu de Artes: carrega até 4 obras reais sem dados inventados (Zero-Mock).
  let museumPreview = Array.isArray(museumArts) ? museumArts.slice(0, 4) : [];
  let totalMuseumCount = typeof museumTotal === 'number' ? museumTotal : museumPreview.length;
  if (!Array.isArray(museumArts)) {
    try {
      const mm = require('../museum/museumManager');
      const listed = mm.listArts(1, 4);
      museumPreview = Array.isArray(listed?.arts) ? listed.arts.slice(0, 4) : [];
      totalMuseumCount = Number(listed?.total) || museumPreview.length;
    } catch (_) {}
  }

  const tagPillsHtml = tags.map((t) => {
    const isActive = activeTag === t;
    const url = isActive ? `/hyperfokus${isEn ? '?lang=en' : ''}` : `/hyperfokus/categoria/${encodeURIComponent(t)}${isEn ? '?lang=en' : ''}`;
    return `<a href="${url}" class="tag-pill" style="${isActive ? 'background: var(--accent-pink); color: #fff;' : ''}">#${escapeHtml(t)}</a>`;
  }).join(' ');

  const cardsHtml = list.map((art) => {
    const author = art.authors && art.authors[0] ? art.authors[0] : { username: 'Comunidade Pyxie' };
    const dateStr = formatDate(art.publishedAt || art.createdAt, lang);
    const readingTime = `${art.readingTimeMinutes || 2} min`;
    const excerpt = extractExcerpt(art, 155);

    return `
      <article class="card-editorial" data-article-slug="${escapeHtml(art.slug)}">
        <a href="/hyperfokus/${encodeURIComponent(art.slug)}${isEn ? '?lang=en' : ''}" class="card-cover-wrap" tabindex="-1" aria-hidden="true">
          <img src="${escapeHtml(relCoverPath(art))}" alt="${escapeHtml(art.title)}" width="1200" height="675" loading="lazy" decoding="async" />
        </a>
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap; align-items:center; justify-content:space-between; margin-bottom:0.65rem;">
          <div style="display:flex; gap:0.4rem; flex-wrap:wrap;">
            ${(art.categoryTags || []).slice(0, 2).map((tg) => `<span class="tag-pill">#${escapeHtml(tg)}</span>`).join('')}
          </div>
          <button type="button" class="hf-bookmark-btn" data-save-slug="${escapeHtml(art.slug)}" onclick="toggleSavedArticle('${escapeHtml(art.slug)}', this)" aria-label="${isEn ? 'Save to read later' : 'Salvar para ler depois'}" title="${isEn ? 'Save to read later' : 'Salvar para ler depois'}">
            ${ico('bookmark', 13)} <span>${isEn ? 'Save' : 'Salvar'}</span>
          </button>
        </div>
        <h2 class="card-title">
          <a href="/hyperfokus/${encodeURIComponent(art.slug)}${isEn ? '?lang=en' : ''}">${escapeHtml(art.title)}</a>
        </h2>
        ${excerpt ? `<p class="card-excerpt">${escapeHtml(excerpt)}</p>` : ''}
        <div class="card-meta">
          <span style="display:inline-flex; align-items:center; gap:0.3rem;">${ico('pen', 13)} ${escapeHtml(author.username)}</span>
          <span style="margin-left:auto; display:inline-flex; align-items:center; gap:0.35rem;">${dateStr} • ${ico('clock', 13)} ${readingTime}</span>
        </div>
      </article>
    `;
  }).join('');

  return `<!DOCTYPE html>
<html lang="${isEn ? 'en' : 'pt-BR'}">
<head>
  <script src="/js/consent.js"></script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-T4CBHKWHH6"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-T4CBHKWHH6');</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="theme-color" content="#080410">
  <title>${escapeHtml(seo.title)}</title>
  <meta name="description" content="${escapeHtml(seo.description)}">
  <link rel="canonical" href="${escapeHtml(seo.canonical)}">
  ${seo.hreflangs.map((h) => `<link rel="alternate" hreflang="${h.lang}" href="${escapeHtml(h.href)}">`).join('\n  ')}
  <meta name="robots" content="${hasSearch ? 'noindex, follow' : 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1'}">
  <meta name="pinterest-rich-pin" content="true">

  <!-- OpenGraph & Twitter -->
  <meta property="og:title" content="${escapeHtml(seo.title)}">
  <meta property="og:description" content="${escapeHtml(seo.description)}">
  <meta property="og:url" content="${escapeHtml(seo.canonical)}">
  <meta property="og:image" content="${escapeHtml(seo.coverImage)}">
  <meta property="og:type" content="website">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(seo.title)}">
  <meta name="twitter:description" content="${escapeHtml(seo.description)}">
  <meta name="twitter:image" content="${escapeHtml(seo.coverImage)}">

  <!-- RSS Feed Link -->
  <link rel="alternate" type="application/rss+xml" title="Pyxie Hyperfokus RSS" href="/hyperfokus/rss.xml${isEn ? '?lang=en' : ''}">

  <!-- Schema.org JSON-LD -->
  <script type="application/ld+json">
    ${JSON.stringify(seo.jsonLd)}
  </script>

  <style>
    ${getSharedStyles()}
  </style>
  ${SITE_CHROME_ASSETS}
</head>
<body>
  ${renderSiteHeader({ lang, user, path: activeTag ? `/hyperfokus/categoria/${encodeURIComponent(activeTag)}` : '/hyperfokus' })}

  <main class="main-container">
    <!-- Header Hero Banner -->
    <div style="margin-bottom: 2rem; text-align: left;">
      <a href="${cringelandiaHref}" class="hf-community-eyebrow" onclick="trackClick('hero:cringelandia')">
        <span class="hf-community-dot" aria-hidden="true"></span>
        ${ico('discord', 14)}
        <span>${isEn ? 'Official Blog of Cringelândia Discord • Neurodivergent & Creative Community' : 'Blog oficial da Cringelândia no Discord • Comunidade neurodivergente & criativa'}</span>
        ${ico('arrowRight', 13)}
      </a>
      <h1 style="font-size: clamp(2.1rem, 5vw, 3.15rem); font-weight: 900; line-height: 1.14; color: #fff; letter-spacing: -0.02em;">
        ${isEn ? 'Deep Dossiers, Sharp Guides & Real Hyperfocus' : 'Dossiês Profundos, Guias Diretos & Hiperfocos Reais'}
      </h1>
      <p style="color: var(--text-muted); font-size: 1.08rem; margin-top: 0.75rem; max-width: 760px; line-height: 1.6;">
        ${isEn
          ? 'The editorial portal of Cringelândia on Discord — sharp cultural dossiers, neurodivergent essays, and practical guides built to read without distraction.'
          : 'O portal editorial da Cringelândia no Discord — dossiês culturais, guias práticos e hiperfocos com leitura acessível e profundidade real.'}
      </p>

      <!-- Ecosystem Quick Navigation Buttons -->
      <div class="hf-eco-actions">
        <a href="/discord" target="_blank" rel="noopener noreferrer" class="btn btn-pink" onclick="trackClick('hero:discord')">${ico('discord', 15)} ${isEn ? 'Join Cringelândia Discord' : 'Entrar na Cringelândia'}</a>
        <a href="/hyperfokus/ferramentas/foco-tdah" class="btn btn-outline" onclick="trackClick('nav:foco-tdah')">${ico('clock', 15)} ${isEn ? 'ADHD Focus Timer' : 'Timer Foco TDAH'}</a>
        <a href="/hyperfokus/glossario" class="btn btn-outline" onclick="trackClick('nav:glossario')">${ico('book', 15)} ${isEn ? 'ND Glossary' : 'Glossário ND (32 termos)'}</a>
        <a href="${cringelandiaHref}" class="btn btn-outline hf-eco-btn--cringelandia" onclick="trackClick('nav:cringelandia')">${ico('users', 15)} ${isEn ? 'Cringelândia Page' : 'Guias da Cringelândia'}</a>
        <a href="${museumHref}" class="btn btn-outline" onclick="trackClick('nav:museum')">${ico('palette', 15)} ${isEn ? 'Art Museum' : 'Museu de Artes'}</a>
        <a href="${devsHref}" class="btn btn-outline hf-eco-btn--devs" onclick="trackClick('nav:devs')">${ico('gamepad', 15)} Pyxie Devs</a>
      </div>

      <!-- Category Filter Pills -->
      <div style="display: flex; gap: 0.5rem; flex-wrap: wrap; margin-top: 1.25rem;">
        <a href="/hyperfokus${isEn ? '?lang=en' : ''}" class="tag-pill" style="${!activeTag ? 'background: var(--accent-pink); color: #fff;' : ''}">#${isEn ? 'ALL' : 'TODOS'}</a>
        ${tagPillsHtml}
      </div>
    </div>

    <!-- Featured Hero Card (Editorial Text-Only) -->
    ${featured ? `
      <section style="margin-bottom: 2.5rem;">
        <article class="card-editorial-featured" data-article-slug="${escapeHtml(featured.slug)}">
          <a href="/hyperfokus/${encodeURIComponent(featured.slug)}${isEn ? '?lang=en' : ''}" class="featured-cover-wrap" tabindex="-1" aria-hidden="true">
            <img src="${escapeHtml(relCoverPath(featured))}" alt="${escapeHtml(featured.title)}" width="1200" height="675" fetchpriority="high" decoding="async" />
          </a>
          <div style="display:flex; gap:0.5rem; flex-wrap:wrap; align-items:center;">
            <span class="brand-tag" style="display:inline-flex; align-items:center; gap:0.3rem;">${ico('sparkles', 12)} ${isEn ? 'Featured Hyperfocus' : 'Hiperfoco em Destaque'}</span>
            ${(featured.categoryTags || []).slice(0, 3).map((tg) => `<span class="tag-pill">#${escapeHtml(tg)}</span>`).join('')}
            <button type="button" class="hf-bookmark-btn" style="margin-left:auto;" data-save-slug="${escapeHtml(featured.slug)}" onclick="toggleSavedArticle('${escapeHtml(featured.slug)}', this)">
              ${ico('bookmark', 13)} <span>${isEn ? 'Save' : 'Salvar'}</span>
            </button>
          </div>
          <h2 class="card-title" style="font-size: clamp(1.55rem, 3.4vw, 2.25rem); margin: 0.25rem 0;">
            <a href="/hyperfokus/${encodeURIComponent(featured.slug)}${isEn ? '?lang=en' : ''}">${escapeHtml(featured.title)}</a>
          </h2>
          <p style="color: var(--text-muted); font-size: 1.02rem; line-height: 1.62; max-width: 780px;">
            ${escapeHtml(extractExcerpt(featured, 240))}
          </p>
          <div class="card-meta" style="margin-top:0.5rem; flex-wrap:wrap;">
            <span style="display:inline-flex; align-items:center; gap:0.35rem;">${ico('pen', 14)} ${escapeHtml((featured.authors && featured.authors[0] && featured.authors[0].username) || 'Comunidade Pyxie')}</span>
            <span style="display:inline-flex; align-items:center; gap:0.35rem;">${ico('calendar', 14)} ${formatDate(featured.publishedAt || featured.createdAt, lang)} • ${ico('clock', 14)} ${featured.readingTimeMinutes || 3} min</span>
            <a href="/hyperfokus/${encodeURIComponent(featured.slug)}${isEn ? '?lang=en' : ''}" class="btn btn-pink" style="margin-left:auto; padding:0.48rem 1rem; font-size:0.82rem;">
              ${isEn ? 'Read article' : 'Ler artigo'} ${ico('arrowRight', 14)}
            </a>
          </div>
        </article>
      </section>
    ` : ''}

    <!-- Layout Bento + Sidebar -->
    <div class="layout-sidebar">
      <div>
        <form action="/hyperfokus" method="get" class="hf-search-bar" role="search" aria-label="${isEn ? 'Search Hyperfokus articles' : 'Buscar artigos no Hyperfokus'}">
          ${ico('search', 16)}
          <input type="search" name="q" value="${escapeHtml(searchQuery)}" placeholder="${isEn ? 'Search dossiers, neurodivergence, guides...' : 'Buscar dossiês, autismo, TDAH, guias...'}" />
          ${isEn ? '<input type="hidden" name="lang" value="en" />' : ''}
          ${activeTag ? `<input type="hidden" name="tag" value="${escapeHtml(activeTag)}" />` : ''}
          <button type="submit" class="btn btn-pink" style="padding:0.4rem 0.85rem; font-size:0.78rem;">${isEn ? 'Search' : 'Buscar'}</button>
        </form>

        <div style="display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center; justify-content: space-between; margin-bottom: 1rem;">
          <h2 style="font-size: 1.45rem; font-weight: 900; color: #fff;">
            ${hasSearch
              ? `${isEn ? 'Results for' : 'Resultados para'} “${escapeHtml(searchQuery)}” (${total})`
              : (isEn ? 'Explore Articles' : 'Explorar Artigos')}
          </h2>
          <div style="display: flex; flex-wrap: wrap; gap: 0.45rem;">
            <a href="/hyperfokus?sort=recent${activeTag ? `&tag=${encodeURIComponent(activeTag)}` : ''}${isEn ? '&lang=en' : ''}" class="btn btn-outline${activeTab === 'recent' ? ' btn-pill-active' : ''}" style="padding: 5px 11px; font-size: 0.76rem;">${ico('clock', 13)} ${isEn ? 'Recent' : 'Recentes'}</a>
            <a href="/hyperfokus?sort=likes${activeTag ? `&tag=${encodeURIComponent(activeTag)}` : ''}${isEn ? '&lang=en' : ''}" class="btn btn-outline${activeTab === 'likes' ? ' btn-pill-active' : ''}" style="padding: 5px 11px; font-size: 0.76rem;">${ico('heart', 13)} ${isEn ? 'Popular' : 'Curtidos'}</a>
            <button type="button" id="hf-saved-filter-btn" class="btn btn-outline" style="padding: 5px 11px; font-size: 0.76rem;" onclick="toggleSavedFilter(this)">${ico('bookmark', 13)} ${isEn ? 'Saved' : 'Salvos'}</button>
          </div>
        </div>

        <div class="bento-grid" id="hf-articles-grid">
          ${cardsHtml.length > 0 ? cardsHtml : `<p style="color: var(--text-muted);">${isEn ? 'No articles found yet.' : 'Nenhum artigo encontrado nesta busca ainda.'}</p>`}
        </div>

        <!-- Faixa Sutil da Comunidade Cringelândia -->
        <section class="hf-cringelandia-strip" aria-label="${isEn ? 'Cringelândia Discord Community' : 'Comunidade Cringelândia no Discord'}">
          <div class="hf-cringelandia-strip-copy">
            <div class="hf-cringelandia-strip-kicker">${ico('discord', 13)} ${isEn ? 'The Discord behind the blog' : 'O Discord por trás do blog'}</div>
            <h3>${isEn ? 'Cringelândia: where hyperfocus becomes community' : 'Cringelândia: onde seu hiperfoco vira conversa e artigo'}</h3>
            <p>${isEn
              ? 'Neurodivergent & LGBTQIA+ welcoming server with hyperfocus forums, permanent human Art Museum, and zero judgement.'
              : 'Servidor acolhedor para mentes neurodivergentes e criativas: fórum colaborativo de hiperfocos, Museu permanente de artes humanas e espaço seguro.'}</p>
          </div>
          <div class="hf-cringelandia-strip-actions">
            <a href="/discord" target="_blank" rel="noopener noreferrer" class="btn btn-pink" onclick="trackClick('strip:discord')">${ico('discord', 15)} ${isEn ? 'Join Discord' : 'Entrar no Discord'}</a>
            <a href="/hyperfokus/como-participar${isEn ? '?lang=en' : ''}" class="btn btn-outline" onclick="trackClick('strip:publish')">${ico('pen', 14)} ${isEn ? 'Publish yours' : 'Publicar meu hiperfoco'}</a>
          </div>
        </section>

        <!-- Prévia Sutil do Museu (somente quando existem obras reais) -->
        ${museumPreview.length > 0 ? `
          <section class="hf-museum-strip" aria-label="${isEn ? 'Community Art Museum Highlights' : 'Destaques do Museu de Artes da Comunidade'}">
            <div class="hf-museum-strip-head">
              <div>
                <span style="display:inline-flex; align-items:center; gap:0.35rem; font-size:0.72rem; font-weight:800; text-transform:uppercase; letter-spacing:0.06em; color:#c084fc;">
                  ${ico('palette', 13)} ${isEn ? 'Cringelândia Art Museum' : 'Museu de Artes da Cringelândia'}
                </span>
                <h2 style="font-size:1.18rem; font-weight:900; color:#fff; margin-top:0.2rem;">
                  ${isEn ? 'Original art made by community members' : 'Artes originais feitas por artistas do servidor'}
                </h2>
              </div>
              <a href="${museumHref}" class="btn btn-outline" style="font-size:0.78rem; padding:0.42rem 0.85rem;" onclick="trackClick('museum:home-strip')">
                ${isEn ? `Explore gallery (${totalMuseumCount})` : `Abrir galeria (${totalMuseumCount})`} ${ico('arrowRight', 13)}
              </a>
            </div>
            <div class="hf-museum-strip-grid">
              ${museumPreview.map((art) => {
                const artImg = art.imageUrl || `/api/museum/art-image/${encodeURIComponent(art.id)}.webp`;
                const artAuthor = art.author || (isEn ? 'Artist' : 'Artista');
                const artTitle = art.title || (isEn ? 'Community artwork' : 'Arte da comunidade');
                const artAlt = isEn ? `${artTitle} — by ${artAuthor}` : `${artTitle} — por ${artAuthor}`;
                return `
                  <a href="${museumHref}?art=${encodeURIComponent(art.id)}" class="museum-preview-item" onclick="trackClick('museum:home-strip-art')">
                    <img src="${escapeHtml(artImg)}" alt="${escapeHtml(artAlt)}" class="museum-preview-thumb" loading="lazy" />
                    <span class="museum-preview-author">${escapeHtml(artAuthor)}</span>
                  </a>`;
              }).join('')}
            </div>
          </section>
        ` : ''}
      </div>

      <!-- Sidebar -->
      <aside>
        <!-- Discord Community Sanctuary -->
        <div class="widget">
          <h3 class="widget-title">${ico('discord', 16)} ${isEn ? 'Cringelândia Discord' : 'Comunidade Cringelândia'}</h3>
          <p style="font-size: 0.875rem; color: var(--text-muted); margin-bottom: 1rem;">
            ${isEn 
              ? 'Join our welcoming Discord sanctuary. Discuss special interests, unlock custom roles, and share your hyperfocus.' 
              : 'Faça parte do nosso santuário acolhedor no Discord. Converse sobre hiperfocos, ganhe cargos exclusivos e publique artigos.'}
          </p>
          <a href="/discord" target="_blank" rel="noopener noreferrer" class="btn btn-pink" style="width: 100%;" onclick="trackClick('sidebar:discord')">
            ${ico('discord', 15)} ${isEn ? 'Join Sanctuary' : 'Entrar no Servidor'}
          </a>
        </div>

        <!-- Projetos da comunidade (mural de Parcerias) -->
        <div class="widget">
          <h3 class="widget-title">${ico('megaphone', 16)} ${isEn ? 'Community projects' : 'Projetos da comunidade'}</h3>
          ${communityProjects.length ? `
          <ul style="list-style:none; display:flex; flex-direction:column; gap:0.6rem; margin-bottom:0.9rem;">
            ${communityProjects.map((p) => `
            <li>
              <a href="${escapeHtml(p.accessLink)}" target="_blank" rel="noopener noreferrer nofollow" style="display:flex; gap:0.6rem; align-items:center; text-decoration:none;">
                <img src="${escapeHtml(p.imageUrl || '/assets/pyxie/pyxie_mascot.png')}" alt="" width="40" height="40" loading="lazy" style="border-radius:0.5rem; object-fit:cover; flex:none;" />
                <span style="min-width:0;"><strong style="color:#fff; font-size:0.875rem;">${escapeHtml(p.projectName)}</strong><br>
                <span style="color:var(--text-muted); font-size:0.75rem;">${escapeHtml(p.categoryEmoji || '')} ${escapeHtml((p.categoryLabel && (p.categoryLabel[lang] || p.categoryLabel.pt)) || '')}</span></span>
              </a>
            </li>`).join('')}
          </ul>` : `<p style="font-size:0.875rem; color:var(--text-muted); margin-bottom:0.9rem;">${isEn ? 'Channels, shops, art and communities from people around here.' : 'Canais, lojas, artes e comunidades de quem anda por aqui.'}</p>`}
          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
            <a href="${isEn ? '/en/partnerships' : '/parcerias'}" class="btn btn-outline" style="font-size:0.75rem; flex:1; justify-content:center;">${isEn ? 'See the wall' : 'Ver o mural'}</a>
            <a href="/meu-perfil/divulgar${isEn ? '?lang=en' : ''}" class="btn btn-pink" style="font-size:0.75rem; flex:1; justify-content:center;">${isEn ? 'Promote yours' : 'Divulgar o seu'}</a>
          </div>
        </div>

        <!-- Shopee Contextual Affiliate Widget -->
        ${shopeeProducts.length > 0 ? `
          <div class="widget">
            <h3 class="widget-title">${ico('bag', 16)} ${isEn ? 'Curated Essentials' : 'Achados da Comunidade'}</h3>
            <p style="font-size: 0.74rem; color: #fda4af; font-weight: 700; margin: -0.5rem 0 0.7rem;">${escapeHtml(shopeeAngle)}</p>
            <div>
              ${shopeeProducts.map((p) => `
                <a href="${escapeHtml(p.link)}" target="_blank" rel="${p.rel}" class="shopee-item" onclick="trackClick('shopee:sidebar')">
                  <img src="${escapeHtml(p.imagem)}" alt="${escapeHtml(p.titulo)}" class="shopee-thumb" loading="lazy" />
                  <div class="shopee-info">
                    <span class="shopee-name">${escapeHtml(p.titulo)}</span>
                    <div style="display:flex; align-items:center; gap:0.4rem; flex-wrap:wrap; margin-top:0.2rem;">
                      <span class="shopee-price">${escapeHtml(p.preco)}</span>
                      ${p.desconto ? `<span class="inline-shopee-badge">${escapeHtml(p.desconto)}</span>` : ''}
                      ${p.avaliacao ? `<span class="inline-shopee-rating">${ico('star', 11)} ${escapeHtml(p.avaliacao)}</span>` : ''}
                    </div>
                  </div>
                </a>
              `).join('')}
            </div>
            <p class="shopee-trust-note" style="margin-top: 0.7rem;">
              ${isEn ? '* Shopee affiliate link. Keeps Pyxie and Cringelândia online at no extra cost.' : '* Link afiliado Shopee. Ajuda a manter a Pyxie e a Cringelândia online sem custo extra.'}
            </p>
          </div>
        ` : ''}

        <!-- Museum Preview Widget -->
        <div class="widget museum-preview-widget">
          <h3 class="widget-title">${ico('palette', 16)} ${isEn ? 'Art Museum' : 'Museu de Artes'}</h3>
          ${museumPreview.length > 0 ? `
            <div class="museum-preview-grid">
              ${museumPreview.map((art) => {
                const artImg = art.imageUrl || `/api/museum/art-image/${encodeURIComponent(art.id)}.webp`;
                const artAuthor = art.author || (isEn ? 'Artist' : 'Artista');
                const artTitle = art.title || (isEn ? 'Community artwork' : 'Arte da comunidade');
                const artAlt = isEn ? `${artTitle} — by ${artAuthor}` : `${artTitle} — por ${artAuthor}`;
                return `
                <a href="${museumHref}?art=${encodeURIComponent(art.id)}" class="museum-preview-item" onclick="trackClick('museum:sidebar-art')">
                  <img src="${escapeHtml(artImg)}" alt="${escapeHtml(artAlt)}" class="museum-preview-thumb" loading="lazy" />
                  <span class="museum-preview-author">${escapeHtml(artAuthor)}</span>
                </a>`;
              }).join('')}
            </div>
          ` : `
            <p style="font-size:0.875rem; color:var(--text-muted); margin-bottom:0.9rem;">
              ${isEn
                ? 'Original artworks created by our community, archived in a permanent gallery.'
                : 'Artes originais feitas pela comunidade, guardadas em exposição permanente na galeria.'}
            </p>
          `}
          <a href="${museumHref}" class="btn btn-outline" style="width:100%;" onclick="trackClick('museum:sidebar')">
            ${ico('palette', 15)} ${isEn
              ? (totalMuseumCount > 0 ? `Open Museum (${totalMuseumCount})` : 'Visit Art Museum')
              : (totalMuseumCount > 0 ? `Ver o Museu (${totalMuseumCount})` : 'Acessar Museu de Artes')}
          </a>
        </div>

        <!-- Guias e Glossário essenciais (malha interna para as páginas de guia) -->
        <div class="widget" data-widget="essential-guides">
          <h3 class="widget-title">${ico('sparkles', 16)} ${isEn ? 'Essential guides (PT-BR)' : 'Guias e Glossário essenciais'}</h3>
          <ul style="list-style: none; display: flex; flex-direction: column; gap: 0.55rem; font-size: 0.875rem;">
            <li><a href="/hyperfokus/glossario/ciptea">${isEn ? 'CIPTEA: getting the autism ID card' : 'CIPTEA: como tirar a carteira'}</a></li>
            <li><a href="/hyperfokus/glossario/hipersensibilidade-auditiva">${isEn ? 'Sound sensitivity (hyperacusis)' : 'Ouvido sensível a barulho'}</a></li>
            <li><a href="/hyperfokus/glossario/meltdown">${isEn ? 'Meltdown: what helps' : 'Meltdown: o que ajuda'}</a></li>
            <li><a href="/hyperfokus/glossario/stimming">${isEn ? 'Stimming explained' : 'Stimming: por que ajuda'}</a></li>
            <li><a href="/hyperfokus/glossario/bateria-social">${isEn ? 'Social battery' : 'Bateria social'}</a></li>
            <li><a href="/hyperfokus/ferramentas">${isEn ? 'Free ND tools' : 'Ferramentas ND grátis'}</a></li>
          </ul>
        </div>

        <!-- Institutional & Public Guides Links -->
        <div class="widget">
          <h3 class="widget-title">${ico('book', 16)} ${isEn ? 'About the Project' : 'Sobre o Projeto'}</h3>
          <ul style="list-style: none; display: flex; flex-direction: column; gap: 0.55rem; font-size: 0.875rem;">
            <li><a href="/hyperfokus/guia-ciptea-laudo-tea-tdah" style="display:inline-flex; align-items:center; gap:0.4rem;">${ico('sparkles', 14)} ${isEn ? 'CIPTEA & Valid Report Guide' : 'Guia Completo CIPTEA & Laudo'}</a></li>
            <li><a href="${cringelandiaHref}#ciptea" style="display:inline-flex; align-items:center; gap:0.4rem;">${ico('sparkles', 14)} ${isEn ? 'CIPTEA Autistic ID Guide' : 'Portais CIPTEA (27 Estados)'}</a></li>
            <li><a href="${cringelandiaHref}#laudo" style="display:inline-flex; align-items:center; gap:0.4rem;">${ico('book', 14)} ${isEn ? 'Valid Autism Report Checklist' : 'Laudo Válido (TEA)'}</a></li>
            <li><a href="${cringelandiaHref}#autoajuda" style="display:inline-flex; align-items:center; gap:0.4rem;">${ico('heart', 14)} ${isEn ? 'Free Self-Help Network' : 'Rede Gratuita de Autoajuda'}</a></li>
            <li><a href="/hyperfokus/glossario" style="display:inline-flex; align-items:center; gap:0.4rem;">${ico('book', 14)} ${isEn ? 'ND Glossary (32 terms)' : 'Glossário ND (32 termos)'}</a></li>
            <li><a href="/hyperfokus/ferramentas/foco-tdah" style="display:inline-flex; align-items:center; gap:0.4rem;">${ico('clock', 14)} ${isEn ? 'ADHD Focus Timer & Tools' : 'Timer Foco TDAH & Ferramentas'}</a></li>
            <li><a href="/hyperfokus/como-participar${isEn ? '?lang=en' : ''}" style="display:inline-flex; align-items:center; gap:0.4rem;">${ico('pen', 14)} ${isEn ? 'How to participate & publish' : 'Como participar e publicar'}</a></li>
            <li><a href="/hyperfokus/termos-e-regras${isEn ? '?lang=en' : ''}" style="display:inline-flex; align-items:center; gap:0.4rem;">${ico('book', 14)} ${isEn ? 'Community guidelines & rules' : 'Regras da comunidade e licença'}</a></li>
            <li><a href="${isEn ? '/en/wiki' : '/wiki'}" style="display:inline-flex; align-items:center; gap:0.4rem;">${ico('sparkles', 14)} ${isEn ? 'Pyxie Encyclopedia & Tarot' : 'Enciclopédia da Pyxie & Tarot'}</a></li>
          </ul>
        </div>
      </aside>
    </div>
  </main>

  <!-- Parede de Engajamento Acolhedora (mobile-safe, 1x por sessão) -->
  <aside id="engagement-wall" class="engagement-wall" aria-label="${isEn ? 'Community Notice' : 'Aviso da Comunidade'}">
    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem;">
      <strong style="color:#fff; font-size:0.95rem; display:inline-flex; align-items:center; gap:0.4rem;">${ico('sparkles', 15)} ${isEn ? 'Enjoying this read?' : 'Gostando do hiperfoco?'}</strong>
      <button onclick="closeEngagementWall()" aria-label="${isEn ? 'Close' : 'Fechar'}" style="background:none; border:none; color:var(--text-muted); font-size:1.3rem; cursor:pointer; line-height:1;">&times;</button>
    </div>
    <p style="font-size:0.8125rem; color:var(--text-muted); margin:0.5rem 0 1rem; line-height:1.4;">
      ${isEn 
        ? 'Deep-dive essays and hyperfocus dossiers from Cringelândia. Join our Discord sanctuary to meet other neurodivergent minds!' 
        : 'Dossiês aprofundados e relatos da Cringelândia. Faça parte do nosso Discord ou compartilhe o seu próprio hiperfoco!'}
    </p>
    <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
      <a href="/discord" target="_blank" rel="noopener noreferrer" onclick="trackClick('invite')" class="btn btn-pink" style="font-size:0.75rem; padding:7px 12px; flex:1; text-align:center;">
        ${ico('discord', 14)} ${isEn ? 'Join Discord' : 'Entrar no Servidor'}
      </a>
      <button onclick="closeEngagementWall()" class="btn btn-outline" style="font-size:0.75rem; padding:7px 12px;">
        ${isEn ? 'Keep reading' : 'Continuar lendo'}
      </button>
    </div>
  </aside>

  <p class="hf-feed"><a href="/hyperfokus/rss.xml${isEn ? '?lang=en' : ''}">RSS Feed</a></p>
  ${renderFooter({ lang })}
  ${getTrackingScript('global')}
  <script>
    (function() {
      const SAVED_KEY = 'hf_saved_articles';
      function getSaved() {
        try { return JSON.parse(localStorage.getItem(SAVED_KEY) || '[]'); } catch (_) { return []; }
      }
      function setSaved(arr) {
        try { localStorage.setItem(SAVED_KEY, JSON.stringify(Array.from(new Set(arr)))); } catch (_) {}
      }
      function paintSavedButtons() {
        const saved = new Set(getSaved());
        document.querySelectorAll('[data-save-slug]').forEach(function(btn) {
          const slug = btn.getAttribute('data-save-slug');
          const active = saved.has(slug);
          btn.classList.toggle('is-saved', active);
          const lbl = btn.querySelector('span');
          if (lbl) lbl.textContent = active ? '${isEn ? 'Saved' : 'Salvo'}' : '${isEn ? 'Save' : 'Salvar'}';
        });
      }
      window.toggleSavedArticle = function(slug) {
        const list = getSaved();
        const idx = list.indexOf(slug);
        if (idx >= 0) list.splice(idx, 1);
        else list.push(slug);
        setSaved(list);
        paintSavedButtons();
      };
      let savedOnly = false;
      window.toggleSavedFilter = function(btn) {
        savedOnly = !savedOnly;
        btn.classList.toggle('btn-pill-active', savedOnly);
        const saved = new Set(getSaved());
        document.querySelectorAll('#hf-articles-grid [data-article-slug]').forEach(function(card) {
          const slug = card.getAttribute('data-article-slug');
          card.style.display = (!savedOnly || saved.has(slug)) ? '' : 'none';
        });
      };
      window.closeEngagementWall = function() {
        const wall = document.getElementById('engagement-wall');
        if (wall) wall.style.display = 'none';
        try { sessionStorage.setItem('pyxie_engagement_wall', '1'); } catch (_) {}
      };
      document.addEventListener('DOMContentLoaded', paintSavedButtons);
      paintSavedButtons();
    })();
  </script>
</body>
</html>`;
}

/**
 * Renderiza a Página Completa do Artigo (/hyperfokus/:slug).
 */
function renderArticlePage({ article, lang = 'pt', user = null } = {}) {
  const isEn = lang === 'en';
  const seo = buildArticleSeo({ article, lang });
  const processedHtml = applyInternalLinks(article.contentHtml, article.id, lang);
  const { htmlWithIds, tocItems } = buildArticleToc(processedHtml);
  const primaryAuthor = (article.authors && article.authors[0]) || { username: 'Comunidade Pyxie', userId: 'community' };
  const coAuthors = (article.authors || []).slice(1);
  const publishedDate = formatDate(article.publishedAt || article.createdAt, lang);
  const readingMinutesNum = Math.max(1, Number(article.readingTimeMinutes) || 3);
  const readingTime = `${readingMinutesNum} min`;
  const museumHref = isEn ? '/en/museum' : '/museu';
  const cringelandiaHref = isEn ? '/en/cringelandia' : '/cringelandia';

  // Plano de SEO, Fase 4: artigos não levam afiliado (nem os sensíveis, como o de mascaramento).
  const allShopee = [];
  const inlineShopee = allShopee.slice(0, 2);
  const railShopee = allShopee.slice(2, 5).length > 0 ? allShopee.slice(2, 5) : allShopee.slice(0, 3);
  const shopeeProducts = allShopee.slice(0, 3);
  const shopeeAngle = getShopeeAngle(article.categoryTags || [], isEn);
  const articleBodyHtml = injectInlineShopeeAds(htmlWithIds, inlineShopee, isEn, article.categoryTags || []);
  const relatedArticles = getRelatedArticles(article, 3);

  // Prévia sutil de até 4 obras reais do Museu no rail direito (Zero-Mock)
  let railMuseumArts = [];
  try {
    const mm = require('../museum/museumManager');
    const listed = mm.listArts(1, 4);
    railMuseumArts = Array.isArray(listed?.arts) ? listed.arts.slice(0, 4) : [];
  } catch (_) {}

  const htmlLang = article.metadata?.hasEnglishTranslation && isEn ? 'en' : 'pt-BR';

  return `<!DOCTYPE html>
<html lang="${htmlLang}">
<head>
  <script src="/js/consent.js"></script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-T4CBHKWHH6"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-T4CBHKWHH6');</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="theme-color" content="#080410">
  <title>${escapeHtml(seo.title)}</title>
  <meta name="description" content="${escapeHtml(seo.description)}">
  <link rel="canonical" href="${escapeHtml(seo.canonical)}">
  ${seo.hreflangs.map((h) => `<link rel="alternate" hreflang="${h.lang}" href="${escapeHtml(h.href)}">`).join('\n  ')}
  <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">
  <meta name="pinterest-rich-pin" content="true">

  <!-- OpenGraph & Twitter -->
  <meta property="og:title" content="${escapeHtml(seo.title)}">
  <meta property="og:description" content="${escapeHtml(seo.description)}">
  <meta property="og:url" content="${escapeHtml(seo.canonical)}">
  <meta property="og:image" content="${escapeHtml(seo.discoverImage || seo.coverImage)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="675">
  <meta property="og:type" content="article">
  <meta property="article:published_time" content="${escapeHtml(seo.publishedIso)}">
  <meta property="article:modified_time" content="${escapeHtml(seo.updatedIso)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(seo.title)}">
  <meta name="twitter:description" content="${escapeHtml(seo.description)}">
  <meta name="twitter:image" content="${escapeHtml(seo.discoverImage || seo.coverImage)}">
  <link rel="alternate" type="application/rss+xml" title="Pyxie Hyperfokus RSS" href="/hyperfokus/rss.xml${isEn ? '?lang=en' : ''}">

  <!-- Schema.org JSON-LD -->
  <script type="application/ld+json">
    ${JSON.stringify(seo.jsonLd)}
  </script>

  <style>
    ${getSharedStyles()}
  </style>
  ${SITE_CHROME_ASSETS}
</head>
<body>
  <div class="reading-progress-wrap" aria-hidden="true"><div id="hf-reading-progress" class="reading-progress-bar"></div></div>
  <!-- Header do Site -->
  ${renderSiteHeader({ lang, user, path: `/hyperfokus/${encodeURIComponent(article.slug)}` })}

  <!-- Barra de Leitura Acessível (Kindle style; recolhível no mobile para não travar o Instagram WebView) -->
  <nav class="reader-toolbar" id="hf-reader-toolbar" aria-label="${isEn ? 'Reading tools' : 'Ferramentas de leitura'}">
    <button type="button" class="reader-toolbar-toggle" onclick="document.getElementById('hf-reader-toolbar').classList.toggle('is-open')">
      ${ico('sliders', 14)} ${isEn ? 'Reading preferences (font, theme)' : 'Personalizar leitura (fonte, tema)'}
    </button>
    <div class="reader-controls">
      <span style="font-size:0.75rem; color:var(--text-muted); font-weight:700;">${isEn ? 'SIZE:' : 'TAMANHO:'}</span>
      <button type="button" class="reader-btn" onclick="setReaderSize(-1)" title="${isEn ? 'Smaller text' : 'Diminuir texto'}">A−</button>
      <button type="button" class="reader-btn" onclick="setReaderSize(1)" title="${isEn ? 'Larger text' : 'Aumentar texto'}">A+</button>

      <span style="font-size:0.75rem; color:var(--text-muted); font-weight:700; margin-left:0.5rem;">${isEn ? 'WIDTH:' : 'LARGURA:'}</span>
      <button type="button" class="reader-btn" data-reader-width="compact" onclick="setReaderWidth('compact')">${isEn ? 'Narrow' : 'Estreito'}</button>
      <button type="button" class="reader-btn" data-reader-width="normal" onclick="setReaderWidth('normal')">${isEn ? 'Default' : 'Padrão'}</button>
      <button type="button" class="reader-btn" data-reader-width="wide" onclick="setReaderWidth('wide')">${isEn ? 'Wide' : 'Largo'}</button>

      <span style="font-size:0.75rem; color:var(--text-muted); font-weight:700; margin-left:0.5rem;">${isEn ? 'SPACING:' : 'ESPAÇAMENTO:'}</span>
      <button type="button" class="reader-btn" data-reader-lh="1.4" onclick="setReaderLineHeight('1.4')">1.4</button>
      <button type="button" class="reader-btn" data-reader-lh="1.75" onclick="setReaderLineHeight('1.75')">1.75</button>
      <button type="button" class="reader-btn" data-reader-lh="2.0" onclick="setReaderLineHeight('2.0')">2.0</button>
    </div>

    <div class="reader-controls">
      <button type="button" class="reader-btn" data-reader-dyslexic="1" onclick="toggleReaderDyslexic()" title="${isEn ? 'High-legibility font' : 'Fonte de alta legibilidade'}">${isEn ? 'Dyslexia' : 'Dislexia'}</button>
      <button type="button" class="reader-btn" data-reader-theme="dark" onclick="setReaderTheme('dark')">${isEn ? 'Dark' : 'Escuro'}</button>
      <button type="button" class="reader-btn" data-reader-theme="sepia" onclick="setReaderTheme('sepia')">${isEn ? 'Sepia' : 'Sépia'}</button>
      <button type="button" class="reader-btn" data-reader-theme="contrast" onclick="setReaderTheme('contrast')">${isEn ? 'Contrast' : 'Contraste'}</button>
      <span id="hf-eta-left" class="reader-eta-pill" aria-live="off">${readingMinutesNum} min ${isEn ? 'left' : 'restantes'}</span>
    </div>
  </nav>

  <!-- Container do Artigo + Lateral Contextual Shopee -->
  <div class="article-shell">
  <main class="article-wrap">
    <!-- Categoria Tags -->
    <div style="display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: center; margin-bottom: 0.75rem;">
      ${(article.categoryTags || []).map((t) => `<a href="/hyperfokus/categoria/${encodeURIComponent(t)}${isEn ? '?lang=en' : ''}" class="tag-pill">#${escapeHtml(t)}</a>`).join('')}
    </div>

    <!-- Título Único H1 Obrigatório por SEO -->
    <h1 class="article-title">${escapeHtml(article.title)}</h1>

    <!-- Barra de Metadados do Artigo -->
    <div class="article-meta-bar">
      <div style="display:flex; align-items:center; gap:0.5rem;">
        <img src="${escapeHtml(primaryAuthor.cachedAvatarWebp || '/assets/pyxie/sticker/sticker_smile.png')}" alt="Foto de perfil de ${escapeHtml(primaryAuthor.username)}" class="author-avatar" />
        <a href="/hyperfokus/autor/${encodeURIComponent(primaryAuthor.userId)}${isEn ? '?lang=en' : ''}" style="color:inherit; font-weight:700;">
          ${escapeHtml(primaryAuthor.username)}
        </a>
      </div>

      ${coAuthors.length > 0 ? `
        <button onclick="document.getElementById('coauthors-modal').classList.add('open')" class="btn btn-outline" style="padding:2px 8px; font-size:0.75rem;">
          + e outros ${coAuthors.length}
        </button>
      ` : ''}

      <span style="display:inline-flex; align-items:center; gap:0.3rem;">${ico('calendar', 14)} <time datetime="${escapeHtml(seo.publishedIso)}">${publishedDate}</time></span>
      <span style="display:inline-flex; align-items:center; gap:0.3rem;">${ico('clock', 14)} ${readingTime} ${isEn ? 'read' : 'de leitura'}</span>
      <button type="button" class="hf-bookmark-btn" style="margin-left:auto;" data-save-slug="${escapeHtml(article.slug)}" onclick="toggleSavedArticle('${escapeHtml(article.slug)}')">
        ${ico('bookmark', 13)} <span>${isEn ? 'Save' : 'Salvar'}</span>
      </button>
    </div>

    <figure class="hf-discover-hero" style="margin: 1rem 0 1.5rem;">
      <img src="${escapeHtml(seo.discoverImage || seo.coverImage)}" alt="${escapeHtml(article.title)}" width="1200" height="675" fetchpriority="high" decoding="async" style="width:100%; height:auto; border-radius:16px; border:1px solid var(--card-border); display:block;" />
    </figure>

    ${tocItems.length >= 2 ? `
      <nav class="article-toc" aria-label="${isEn ? 'Article sections' : 'Sumário do artigo'}">
        <p class="article-toc-title" style="display:flex; align-items:center; gap:0.4rem;">${ico('compass', 14)} ${isEn ? 'In this article' : 'Neste artigo'}</p>
        <ol>
          ${tocItems.map((item) => `<li><a href="#${escapeHtml(item.id)}" data-toc-target="${escapeHtml(item.id)}">${escapeHtml(item.title)}</a></li>`).join('')}
        </ol>
      </nav>
    ` : ''}

    <!-- Corpo do Artigo Sanitizado Anti-XSS (Texto Puro Formatado + Cards Contextuais Inline) -->
    <article class="article-content" id="article-body">
      ${articleBodyHtml}
    </article>

    <!-- Ações e Engajamento (Curtidas, Salvar & Compartilhamento) -->
    <section style="margin: 3rem 0; padding: 1.5rem; background: var(--card-bg); border: 1px solid var(--card-border); border-radius: 1rem; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 1rem;">
      <div style="display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap;">
        <button id="like-btn" class="btn btn-pink" onclick="toggleLike('${article.id}')">
          ${ico('heart', 15)} ${isEn ? 'Like' : 'Curtir'} (<span id="likes-count">${article.likesCount || 0}</span>)
        </button>
        <button type="button" class="hf-bookmark-btn" style="padding:0.5rem 0.9rem; font-size:0.82rem;" data-save-slug="${escapeHtml(article.slug)}" onclick="toggleSavedArticle('${escapeHtml(article.slug)}')">
          ${ico('bookmark', 14)} <span>${isEn ? 'Save' : 'Salvar'}</span>
        </button>
        <span style="font-size:0.84rem; color:var(--text-muted);">${isEn ? 'Select any sentence to create a shareable Quote Card!' : 'Selecione qualquer frase do texto para gerar um card elegante!'}</span>
      </div>

      <div class="share-actions">
        <a href="https://twitter.com/intent/tweet?text=${encodeURIComponent(article.title)}&url=${encodeURIComponent(seo.canonical)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline" style="font-size:0.75rem;">
          ${ico('share', 13)} X
        </a>
        <a href="https://api.whatsapp.com/send?text=${encodeURIComponent(`${article.title} - ${seo.canonical}`)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline" style="font-size:0.75rem;">
          WhatsApp
        </a>
        <a href="https://pinterest.com/pin/create/button/?url=${encodeURIComponent(seo.canonical)}&media=${encodeURIComponent(`https://pyxie.com.br/api/hyperfokus/pin/${article.id}`)}&description=${encodeURIComponent(article.title)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline" style="font-size:0.75rem;">
          Pinterest
        </a>
        <a href="/api/hyperfokus/share-image/${article.id}" download="hiperfoco-${article.slug}.webp" class="btn btn-outline" style="font-size:0.75rem;">
          ${ico('download', 13)} ${isEn ? 'Card' : 'Baixar Card'}
        </a>
      </div>
    </section>

    <!-- Continue Lendo (Retenção + Linkagem Interna SEO) -->
    ${relatedArticles.length > 0 ? `
      <section class="hf-related-section" aria-label="${isEn ? 'Continue reading' : 'Continue lendo'}">
        <div class="hf-related-head">
          <h3 style="font-size:1.25rem; font-weight:900; color:#fff; display:inline-flex; align-items:center; gap:0.45rem;">
            ${ico('book', 17)} ${isEn ? 'Continue reading' : 'Continue lendo'}
          </h3>
          <a href="/hyperfokus${isEn ? '?lang=en' : ''}" style="font-size:0.82rem; font-weight:700; display:inline-flex; align-items:center; gap:0.3rem;">
            ${isEn ? 'All articles' : 'Ver todos'} ${ico('arrowRight', 13)}
          </a>
        </div>
        <div class="hf-related-grid">
          ${relatedArticles.map((rel) => `
            <a href="/hyperfokus/${encodeURIComponent(rel.slug)}${isEn ? '?lang=en' : ''}" class="hf-related-card" onclick="trackClick('related:article')">
              <div style="display:flex; gap:0.35rem; flex-wrap:wrap;">
                ${(rel.categoryTags || []).slice(0, 2).map((tg) => `<span class="tag-pill" style="font-size:0.65rem; padding:2px 8px;">#${escapeHtml(tg)}</span>`).join('')}
              </div>
              <span class="hf-related-title">${escapeHtml(rel.title)}</span>
              <span class="hf-related-meta">${ico('clock', 12)} ${rel.readingTimeMinutes || 3} min • ${formatDate(rel.publishedAt || rel.createdAt, lang)}</span>
            </a>
          `).join('')}
        </div>
      </section>
    ` : ''}

    <!-- Faixa da Comunidade Cringelândia (Discord Oficial do Blog) -->
    <section class="hf-cringelandia-strip" aria-label="${isEn ? 'Cringelândia Discord Community' : 'Comunidade Cringelândia no Discord'}">
      <div class="hf-cringelandia-strip-copy">
        <div class="hf-cringelandia-strip-kicker">${ico('discord', 13)} ${isEn ? 'Published by Cringelândia' : 'Blog oficial da Cringelândia'}</div>
        <h3>${isEn ? 'Keep the conversation going on Discord' : 'Continue esse papo no Discord da Cringelândia'}</h3>
        <p>${isEn
          ? 'Neurodivergent & LGBTQIA+ friendly community with hyperfocus threads, human Art Museum, and safe chats.'
          : 'Comunidade acolhedora no Discord para neurodivergentes, artistas e curiosos — fórum de hiperfocos e Museu de Artes humanas.'}</p>
      </div>
      <div class="hf-cringelandia-strip-actions">
        <a href="/discord" target="_blank" rel="noopener noreferrer" class="btn btn-pink" onclick="trackClick('article:discord')">${ico('discord', 15)} ${isEn ? 'Join Discord' : 'Entrar no Discord'}</a>
        <a href="${cringelandiaHref}" class="btn btn-outline" onclick="trackClick('article:cringelandia')">${ico('users', 14)} Cringelândia</a>
        <a href="/hyperfokus/glossario" class="btn btn-outline" onclick="trackClick('article:glossario')">${ico('book', 14)} ${isEn ? 'ND Glossary (PT-BR)' : 'Glossário ND'}</a>
      </div>
    </section>

    <!-- Recomendações Shopee Contextual -->
    ${shopeeProducts.length > 0 ? `
      <section style="margin: 2.5rem 0; padding: 1.4rem; background: var(--card-bg); border: 1px solid var(--card-border); border-radius: 1rem;">
        <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:0.5rem; margin-bottom:0.85rem;">
          <div>
            <h3 style="font-size:1.08rem; font-weight:800; color:#fff; display:inline-flex; align-items:center; gap:0.45rem;">
              ${ico('bag', 16)} ${isEn ? 'Items matched to this topic' : 'Itens Relacionados ao Hiperfoco'}
            </h3>
            <p style="font-size:0.76rem; color:#fda4af; font-weight:700; margin-top:0.15rem;">${escapeHtml(shopeeAngle)}</p>
          </div>
          <span style="font-size:0.7rem; color:var(--text-muted);">${isEn ? 'Supports the community at no extra cost' : 'Apoia a comunidade sem custo extra'}</span>
        </div>
        <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr)); gap: 0.9rem;">
          ${shopeeProducts.map((p) => `
            <a href="${escapeHtml(p.link)}" target="_blank" rel="${p.rel}" onclick="trackClick('shopee:artigo')" class="rail-shopee-card">
              <img src="${escapeHtml(p.imagem)}" alt="${escapeHtml(p.titulo)}" loading="lazy" />
              <div style="min-width:0; flex:1;">
                <span class="rail-shopee-title">${escapeHtml(p.titulo)}</span>
                <div class="rail-shopee-price">
                  <span>${escapeHtml(p.preco)}</span>
                  ${p.desconto ? `<span class="inline-shopee-badge">${escapeHtml(p.desconto)}</span>` : ''}
                  ${p.avaliacao ? `<span class="inline-shopee-rating">${ico('star', 11)} ${escapeHtml(p.avaliacao)}</span>` : ''}
                </div>
              </div>
            </a>
          `).join('')}
        </div>
      </section>
    ` : ''}

    <!-- Ligação Editorial com o Oráculo de Tarot -->
    <section style="margin: 2rem 0; padding: 1.25rem 1.5rem; background: var(--card-bg); border: 1px solid var(--card-border); border-radius: 1rem; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem;">
      <div>
        <h3 style="font-size:1rem; font-weight:800; color:#fff; margin-bottom:0.25rem; display:inline-flex; align-items:center; gap:0.4rem;">
          ${ico('sparkles', 15)} ${isEn ? 'Explore the 78-Card Tarot Guide' : 'Explore o Guia das 78 Cartas do Tarot'}
        </h3>
        <p style="font-size:0.85rem; color:var(--text-muted); margin:0;">
          ${isEn ? 'Original meanings for love, career, reversed cards, and yes/no reflections published by Pyxie.' : 'Significados originais no amor, trabalho, cartas invertidas e perguntas de Sim/Não no portal da Pyxie.'}
        </p>
      </div>
      <a href="${isEn ? '/en/tarot/cartas' : '/tarot/cartas'}" class="btn btn-outline" style="font-size:0.8rem;">
        ${isEn ? 'Open Tarot Guide' : 'Abrir Guia de Tarot'} ${ico('arrowRight', 13)}
      </a>
    </section>

    <!-- Seção de Comentários -->
    <section style="margin-top: 3rem;">
      <h3 style="font-size: 1.45rem; font-weight: 900; color: #fff; margin-bottom: 1.5rem; display:inline-flex; align-items:center; gap:0.5rem;">
        ${ico('message', 18)} ${isEn ? 'Comments & Discussion' : 'Comentários & Conversa'}
      </h3>

      <div style="margin-bottom: 2rem;">
        ${user ? '' : `<div class="card" style="padding:1rem 1.25rem; display:flex; flex-wrap:wrap; gap:0.75rem; align-items:center; justify-content:space-between;">
          <span style="color:var(--text-muted); font-size:0.9rem;">${isEn ? 'Sign in to like and comment. Email or Discord, your choice.' : 'Entre para curtir e comentar. Com e-mail ou Discord, como preferir.'}</span>
          <span style="display:flex; gap:0.5rem;">
            <a class="btn btn-outline" href="/login?redirect=${encodeURIComponent(`/hyperfokus/${article.slug}${isEn ? '?lang=en' : ''}`)}${isEn ? '&lang=en' : ''}">${isEn ? 'Sign in' : 'Entrar'}</a>
            <a class="btn btn-pink" href="/cadastro?redirect=${encodeURIComponent(`/hyperfokus/${article.slug}${isEn ? '?lang=en' : ''}`)}${isEn ? '&lang=en' : ''}">${isEn ? 'Create account' : 'Criar conta'}</a>
          </span>
        </div>`}
        <form id="comment-form" ${user ? '' : 'hidden'} onsubmit="submitComment(event, '${article.id}')" style="display: flex; flex-direction: column; gap: 0.75rem;">
          <textarea id="comment-text" rows="3" placeholder="${isEn ? 'Write a friendly comment...' : 'Deixe um comentário amigável sobre o hiperfoco...'}" style="width: 100%; background: var(--card-bg); border: 1px solid var(--card-border); border-radius: 0.75rem; padding: 0.75rem; color: #fff; font-family: inherit; font-size: 0.875rem;" maxlength="1000" required></textarea>
          <div style="display: flex; justify-content: flex-end;">
            <button type="submit" class="btn btn-pink">
              ${isEn ? 'Post Comment' : 'Enviar Comentário'}
            </button>
          </div>
        </form>
      </div>

      <div id="comments-list" style="display: flex; flex-direction: column; gap: 1rem;">
        <!-- Injetado via client script -->
        <p style="color:var(--text-muted); font-size:0.875rem;">${isEn ? 'Loading comments...' : 'Carregando comentários...'}</p>
      </div>
    </section>
  </main>

  ${(railShopee.length > 0 || railMuseumArts.length > 0) ? `
    <aside class="article-ad-rail" aria-label="${isEn ? 'Curated picks & community gallery' : 'Achados relacionados e galeria da comunidade'}">
      ${railShopee.length > 0 ? `
        <div class="rail-shopee-box">
          <div class="rail-shopee-heading">${ico('bag', 15)} ${isEn ? 'Matched to this read' : 'Achados para este tema'}</div>
          <p class="rail-shopee-sub">${escapeHtml(shopeeAngle)}</p>
          <div class="rail-shopee-list">
            ${railShopee.map((p) => `
              <a href="${escapeHtml(p.link)}" target="_blank" rel="${escapeHtml(p.rel || 'sponsored nofollow')}" onclick="trackClick('shopee:rail')" class="rail-shopee-card">
                <img src="${escapeHtml(p.imagem)}" alt="${escapeHtml(p.titulo)}" loading="lazy" />
                <div style="min-width:0; flex:1;">
                  <span class="rail-shopee-title">${escapeHtml(p.titulo)}</span>
                  <div class="rail-shopee-price">
                    <span>${escapeHtml(p.preco)}</span>
                    ${p.desconto ? `<span class="inline-shopee-badge">${escapeHtml(p.desconto)}</span>` : ''}
                    ${p.avaliacao ? `<span class="inline-shopee-rating">${ico('star', 11)} ${escapeHtml(p.avaliacao)}</span>` : ''}
                  </div>
                </div>
              </a>
            `).join('')}
          </div>
          <p class="shopee-trust-note" style="margin-top:0.65rem;">${isEn ? 'Partner links • supports Cringelândia at no extra cost' : 'Parceria Shopee • apoia a Cringelândia sem custo extra'}</p>
        </div>
      ` : ''}

      ${railMuseumArts.length > 0 ? `
        <div class="rail-shopee-box" style="margin-top: 1.15rem;">
          <div class="rail-shopee-heading">${ico('palette', 15)} ${isEn ? 'Cringelândia Art Museum' : 'Museu da Comunidade'}</div>
          <p class="rail-shopee-sub">${isEn ? 'Original artworks by server artists' : 'Artes originais de membros da Cringelândia'}</p>
          <div class="museum-preview-grid" style="margin-bottom:0.75rem;">
            ${railMuseumArts.map((art) => {
              const artImg = art.imageUrl || `/api/museum/art-image/${encodeURIComponent(art.id)}.webp`;
              const artAuthor = art.author || (isEn ? 'Artist' : 'Artista');
              const artTitle = art.title || (isEn ? 'Community artwork' : 'Arte da comunidade');
              return `
                <a href="${museumHref}?art=${encodeURIComponent(art.id)}" class="museum-preview-item" onclick="trackClick('museum:article-rail')">
                  <img src="${escapeHtml(artImg)}" alt="${escapeHtml(`${artTitle} — ${artAuthor}`)}" class="museum-preview-thumb" loading="lazy" />
                  <span class="museum-preview-author">${escapeHtml(artAuthor)}</span>
                </a>`;
            }).join('')}
          </div>
          <a href="${museumHref}" class="btn btn-outline" style="width:100%; font-size:0.76rem; padding:0.42rem 0.7rem;" onclick="trackClick('museum:article-rail-all')">
            ${isEn ? 'Open Art Museum' : 'Ver galeria completa'} ${ico('arrowRight', 13)}
          </a>
        </div>
      ` : ''}
    </aside>
  ` : ''}
  </div>

  <!-- Popover elegante ao selecionar trecho do artigo -->
  <div id="hf-quote-share" class="quote-share-bar" role="toolbar" aria-label="${isEn ? 'Share selected quote' : 'Compartilhar citação selecionada'}">
    <button type="button" class="quote-share-btn quote-share-btn--primary" id="hf-q-card">${ico('sparkles', 13)} ${isEn ? 'Quote Card' : 'Card Elegante'}</button>
    <button type="button" class="quote-share-btn" id="hf-q-copy">${ico('copy', 13)} ${isEn ? 'Copy' : 'Copiar'}</button>
    <button type="button" class="quote-share-btn" id="hf-q-wa">WhatsApp</button>
    <button type="button" class="quote-share-btn" id="hf-q-x">X</button>
  </div>

  <!-- Modal de Coautores -->
  ${coAuthors.length > 0 ? `
    <div id="coauthors-modal" class="modal-backdrop" onclick="if(event.target === this) this.classList.remove('open')">
      <div class="modal-card">
        <h3 style="font-size:1.25rem; font-weight:800; color:#fff; margin-bottom:1rem;">Coautores do Artigo</h3>
        <div style="display:flex; flex-direction:column; gap:0.75rem;">
          ${article.authors.map((a) => `
            <div style="display:flex; align-items:center; gap:0.75rem;">
              <img src="${escapeHtml(a.cachedAvatarWebp || '/assets/pyxie/sticker/sticker_smile.png')}" alt="Foto de perfil de ${escapeHtml(a.username)}" class="author-avatar" />
              <div>
                <a href="/hyperfokus/autor/${encodeURIComponent(a.userId)}" style="font-weight:700; color:#fff;">${escapeHtml(a.username)}</a>
                <span style="font-size:0.75rem; color:var(--text-muted); display:block;">${a.role === 'AUTHOR' ? 'Autor Principal' : 'Colaborador'}</span>
              </div>
            </div>
          `).join('')}
        </div>
        <div style="display:flex; justify-content:flex-end; margin-top:1.5rem;">
          <button class="btn btn-outline" onclick="document.getElementById('coauthors-modal').classList.remove('open')">Fechar</button>
        </div>
      </div>
    </div>
  ` : ''}

  <!-- Parede de Engajamento Acolhedora (1x por sessão, adaptada para mobile/Instagram) -->
  <aside id="engagement-wall" class="engagement-wall" aria-label="${isEn ? 'Community Notice' : 'Aviso da Comunidade'}">
    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem;">
      <strong style="color:#fff; font-size:0.95rem; display:inline-flex; align-items:center; gap:0.4rem;">${ico('sparkles', 15)} ${isEn ? 'Enjoying this read?' : 'Gostando do hiperfoco?'}</strong>
      <button onclick="closeEngagementWall()" aria-label="${isEn ? 'Close' : 'Fechar'}" style="background:none; border:none; color:var(--text-muted); font-size:1.3rem; cursor:pointer; line-height:1;">&times;</button>
    </div>
    <p style="font-size:0.8125rem; color:var(--text-muted); margin:0.5rem 0 1rem; line-height:1.4;">
      ${isEn 
        ? 'Deep-dive essays and hyperfocus dossiers from Cringelândia. Join our Discord sanctuary to meet other neurodivergent minds!' 
        : 'Dossiês aprofundados e relatos da Cringelândia. Faça parte do nosso Discord ou compartilhe o seu próprio hiperfoco!'}
    </p>
    <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
      <a href="/discord" target="_blank" rel="noopener noreferrer" onclick="trackClick('invite')" class="btn btn-pink" style="font-size:0.75rem; padding:8px 12px; flex:1; text-align:center;">
        ${ico('discord', 14)} ${isEn ? 'Join Discord' : 'Entrar no Servidor'}
      </a>
      <button onclick="closeEngagementWall()" class="btn btn-outline" style="font-size:0.75rem; padding:8px 12px;">
        ${isEn ? 'Keep reading' : 'Continuar lendo'}
      </button>
    </div>
  </aside>

  ${renderFooter({ lang })}

  ${getReaderScript()}

  <!-- Client Script para Like, Salvar, TOC Ativo e Comentários -->
  <script>
    const HF_LOGIN_URL = '/login?redirect=' + encodeURIComponent(location.pathname + location.search);
    const HF_TOTAL_MINUTES = ${readingMinutesNum};
    function hfEscape(v) {
      return String(v == null ? '' : v).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[ch]));
    }
    (function() {
      const SAVED_KEY = 'hf_saved_articles';
      function getSaved() {
        try { return JSON.parse(localStorage.getItem(SAVED_KEY) || '[]'); } catch (_) { return []; }
      }
      function paintSaved() {
        const saved = new Set(getSaved());
        document.querySelectorAll('[data-save-slug]').forEach(function(btn) {
          const active = saved.has(btn.getAttribute('data-save-slug'));
          btn.classList.toggle('is-saved', active);
          const lbl = btn.querySelector('span');
          if (lbl) lbl.textContent = active ? '${isEn ? 'Saved' : 'Salvo'}' : '${isEn ? 'Save' : 'Salvar'}';
        });
      }
      window.toggleSavedArticle = function(slug) {
        const list = getSaved();
        const idx = list.indexOf(slug);
        if (idx >= 0) list.splice(idx, 1);
        else list.push(slug);
        try { localStorage.setItem(SAVED_KEY, JSON.stringify(Array.from(new Set(list)))); } catch (_) {}
        paintSaved();
      };
      document.addEventListener('DOMContentLoaded', paintSaved);
      paintSaved();
    })();
    (function() {
      if (typeof IntersectionObserver !== 'function') return;
      const tocLinks = Array.from(document.querySelectorAll('[data-toc-target]'));
      if (!tocLinks.length) return;
      const headings = tocLinks.map((a) => document.getElementById(a.getAttribute('data-toc-target'))).filter(Boolean);
      const observer = new IntersectionObserver(function(entries) {
        entries.forEach(function(entry) {
          if (entry.isIntersecting) {
            tocLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('data-toc-target') === entry.target.id));
          }
        });
      }, { rootMargin: '-20% 0px -65% 0px', threshold: 0 });
      headings.forEach((h) => observer.observe(h));
    })();
    async function toggleLike(articleId) {
      try {
        const res = await fetch('/api/hyperfokus/articles/' + articleId + '/like', { method: 'POST' });
        if (res.status === 401) { location.href = HF_LOGIN_URL; return; }
        const data = await res.json();
        if (data.success) {
          document.getElementById('likes-count').innerText = data.likesCount;
        }
      } catch (err) {
        console.error('Falha ao curtir:', err);
      }
    }

    async function loadComments(articleId) {
      try {
        const res = await fetch('/api/hyperfokus/articles/' + articleId + '/comments');
        const data = await res.json();
        const container = document.getElementById('comments-list');
        if (!data.comments || data.comments.length === 0) {
          container.innerHTML = '<p style="color:var(--text-muted); font-size:0.875rem;">${isEn ? 'No comments yet. Be the first!' : 'Seja o primeiro a comentar!'}</p>';
          return;
        }
        container.innerHTML = data.comments.map(c => \`
          <div style="background:var(--card-bg); border:1px solid var(--card-border); border-radius:0.75rem; padding:1rem;">
            <div style="display:flex; align-items:center; gap:0.5rem; margin-bottom:0.5rem;">
              <img src="\${hfEscape(c.cachedAvatarWebp || '/assets/pyxie/sticker/sticker_smile.png')}" alt="${isEn ? 'Profile picture of' : 'Foto de perfil de'} \${hfEscape(c.username)}" class="author-avatar" />
              <strong style="font-size:0.875rem; color:#fff;">\${hfEscape(c.username)}</strong>
              <span style="font-size:0.75rem; color:var(--text-muted); margin-left:auto;">\${new Date(c.createdAt).toLocaleDateString('${isEn ? 'en-US' : 'pt-BR'}')}</span>
            </div>
            <p style="font-size:0.875rem; color:var(--text-main); white-space:pre-wrap;">\${hfEscape(c.content)}</p>
          </div>
        \`).join('');
      } catch (err) {
        console.error('Falha ao carregar comentários:', err);
      }
    }

    async function submitComment(e, articleId) {
      e.preventDefault();
      const text = document.getElementById('comment-text').value;
      if (!text) return;
      try {
        const res = await fetch('/api/hyperfokus/articles/' + articleId + '/comments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: text })
        });
        if (res.status === 401) { location.href = HF_LOGIN_URL; return; }
        const data = await res.json();
        if (data.success) {
          document.getElementById('comment-text').value = '';
          loadComments(articleId);
        }
      } catch (err) {
        console.error('Falha ao enviar comentário:', err);
      }
    }

    document.addEventListener('DOMContentLoaded', () => loadComments('${article.id}'));

    // Analytics Beacon (Scroll 25/50/75/100, Tempo Ativo, Cliques)
    const trackedScroll = { 25: false, 50: false, 75: false, 100: false };
    let readingSeconds = 0;

    function sendBeacon(payload) {
      const data = JSON.stringify(Object.assign({ articleId: '${article.id}' }, payload));
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/hyperfokus/beacon', data);
      } else {
        fetch('/api/hyperfokus/beacon', { method: 'POST', body: data, keepalive: true }).catch(() => {});
      }
    }

    window.trackClick = function(target) {
      sendBeacon({ event: 'click', target });
    };

    window.closeEngagementWall = function() {
      const wall = document.getElementById('engagement-wall');
      if (wall) wall.style.display = 'none';
      try { sessionStorage.setItem('pyxie_engagement_wall', '1'); } catch (_) {}
    };

    window.addEventListener('scroll', function() {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) return;
      const scrolled = Math.max(0, Math.min(100, (window.scrollY / docHeight) * 100));
      const bar = document.getElementById('hf-reading-progress');
      if (bar) bar.style.width = scrolled.toFixed(1) + '%';
      const eta = document.getElementById('hf-eta-left');
      if (eta && typeof HF_TOTAL_MINUTES === 'number') {
        const remMin = Math.max(0, Math.ceil(HF_TOTAL_MINUTES * (1 - scrolled / 100)));
        eta.textContent = remMin > 0
          ? remMin + ' min ${isEn ? 'left' : 'restantes'}'
          : '${isEn ? 'Finished!' : 'Concluído!'}';
      }

      [25, 50, 75, 100].forEach(function(depth) {
        if (scrolled >= depth && !trackedScroll[depth]) {
          trackedScroll[depth] = true;
          sendBeacon({ event: 'scroll', depth });
        }
      });

    }, { passive: true });

    setInterval(function() {
      if (!document.hidden && document.hasFocus()) {
        readingSeconds += 5;
        if (readingSeconds % 30 === 0) {
          sendBeacon({ event: 'time', seconds: 30 });
        }
      }
    }, 5000);

    window.addEventListener('beforeunload', function() {
      const rem = readingSeconds % 30;
      if (rem > 0) sendBeacon({ event: 'time', seconds: rem });
    });

    // Compartilhamento elegante por seleção de texto (Card PNG 1080x1350 + Copiar + WhatsApp + X)
    (function() {
      const bodyEl = document.getElementById('article-body');
      const bar = document.getElementById('hf-quote-share');
      if (!bodyEl || !bar) return;

      const ARTICLE_TITLE = ${JSON.stringify(article.title || '')};
      const ARTICLE_URL = ${JSON.stringify(seo.canonical || '')};
      const AUTHOR_NAME = ${JSON.stringify(primaryAuthor.globalName || primaryAuthor.username || 'Pyxie')};
      let currentQuote = '';

      function safeCopy(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          return navigator.clipboard.writeText(text).catch(function() { return fallbackCopy(text); });
        }
        return Promise.resolve(fallbackCopy(text));
      }

      function fallbackCopy(text) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        try { document.execCommand('copy'); } catch (_) {}
        document.body.removeChild(ta);
      }

      function wrapCanvasLines(ctx, text, maxW, maxLines) {
        const words = String(text || '').split(/\s+/);
        const lines = [];
        let line = '';
        for (let i = 0; i < words.length; i++) {
          const test = line ? line + ' ' + words[i] : words[i];
          if (ctx.measureText(test).width > maxW && line) {
            lines.push(line);
            line = words[i];
            if (lines.length >= maxLines - 1) break;
          } else {
            line = test;
          }
        }
        if (line) lines.push(line);
        if (lines.length > maxLines) lines.length = maxLines;
        return lines;
      }

      function renderQuoteCardBlob(quoteText) {
        return new Promise(function(resolve) {
          const c = document.createElement('canvas');
          c.width = 1080;
          c.height = 1350;
          const ctx = c.getContext('2d');
          const bg = ctx.createLinearGradient(0, 0, 1080, 1350);
          bg.addColorStop(0, '#0B0418');
          bg.addColorStop(0.55, '#190A33');
          bg.addColorStop(1, '#2D0A28');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, 1080, 1350);

          const glow = ctx.createRadialGradient(860, 220, 30, 860, 220, 420);
          glow.addColorStop(0, 'rgba(230,0,103,0.34)');
          glow.addColorStop(1, 'rgba(230,0,103,0)');
          ctx.fillStyle = glow;
          ctx.fillRect(0, 0, 1080, 1350);

          ctx.strokeStyle = 'rgba(230,0,103,0.55)';
          ctx.lineWidth = 4;
          ctx.strokeRect(56, 56, 968, 1238);

          ctx.fillStyle = '#E60067';
          ctx.font = '800 30px sans-serif';
          ctx.fillText('PYXIE HYPERFOKUS', 108, 145);

          ctx.fillStyle = 'rgba(230,0,103,0.5)';
          ctx.font = '900 160px Georgia, serif';
          ctx.fillText('“', 96, 330);

          ctx.fillStyle = '#F8FAFC';
          const fontSize = quoteText.length > 200 ? 44 : 52;
          ctx.font = '700 ' + fontSize + 'px sans-serif';
          const lines = wrapCanvasLines(ctx, quoteText, 860, 10);
          let y = 395;
          for (let i = 0; i < lines.length; i++) {
            ctx.fillText(lines[i], 108, y);
            y += Math.round(fontSize * 1.42);
          }

          ctx.strokeStyle = 'rgba(168,85,247,0.38)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(108, 1055);
          ctx.lineTo(972, 1055);
          ctx.stroke();

          ctx.fillStyle = '#FDA4AF';
          ctx.font = '700 30px sans-serif';
          const titleLines = wrapCanvasLines(ctx, ARTICLE_TITLE, 860, 2);
          ctx.fillText(titleLines[0] || '', 108, 1120);
          if (titleLines[1]) ctx.fillText(titleLines[1], 108, 1160);

          ctx.fillStyle = '#94A3B8';
          ctx.font = '600 26px sans-serif';
          ctx.fillText('Por ' + AUTHOR_NAME + '  •  pyxie.com.br/hyperfokus', 108, 1225);

          c.toBlob(function(blob) { resolve(blob); }, 'image/png');
        });
      }

      function updatePopover() {
        const sel = window.getSelection ? window.getSelection() : null;
        if (!sel || sel.isCollapsed || !sel.rangeCount) {
          bar.classList.remove('open');
          currentQuote = '';
          return;
        }
        const range = sel.getRangeAt(0);
        if (!bodyEl.contains(range.commonAncestorContainer)) {
          bar.classList.remove('open');
          currentQuote = '';
          return;
        }
        const txt = String(sel.toString() || '').replace(/\s+/g, ' ').trim();
        if (txt.length < 12 || txt.length > 360) {
          bar.classList.remove('open');
          currentQuote = '';
          return;
        }
        currentQuote = txt;
        const rect = range.getBoundingClientRect();
        if (window.innerWidth > 640 && rect.width > 0) {
          const left = Math.max(16, Math.min(window.innerWidth - 340, rect.left + rect.width / 2 - 160));
          const top = Math.max(76, rect.top - 54);
          bar.style.left = left + 'px';
          bar.style.top = top + 'px';
        }
        bar.classList.add('open');
      }

      document.addEventListener('mouseup', function() { setTimeout(updatePopover, 20); });
      document.addEventListener('selectionchange', function() {
        clearTimeout(window.__hfSelTimer);
        window.__hfSelTimer = setTimeout(updatePopover, 120);
      });

      document.getElementById('hf-q-copy').addEventListener('click', function() {
        if (!currentQuote) return;
        const btn = this;
        const formatted = '“' + currentQuote + '”\n— ' + ARTICLE_TITLE + ' (Pyxie Hyperfokus)\n' + ARTICLE_URL;
        safeCopy(formatted).then(function() {
          const prev = btn.textContent;
          btn.textContent = '✅ Copiado!';
          setTimeout(function() { btn.textContent = prev; }, 1600);
        });
      });

      document.getElementById('hf-q-wa').addEventListener('click', function() {
        if (!currentQuote) return;
        const text = '“' + currentQuote + '” — ' + ARTICLE_TITLE + ' ' + ARTICLE_URL;
        window.open('https://api.whatsapp.com/send?text=' + encodeURIComponent(text), '_blank', 'noopener');
      });

      document.getElementById('hf-q-x').addEventListener('click', function() {
        if (!currentQuote) return;
        const text = '“' + currentQuote.slice(0, 190) + '”';
        window.open('https://twitter.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(ARTICLE_URL), '_blank', 'noopener');
      });

      document.getElementById('hf-q-card').addEventListener('click', function() {
        if (!currentQuote) return;
        const btn = this;
        const prev = btn.textContent;
        btn.textContent = '⏳ Gerando...';
        renderQuoteCardBlob(currentQuote).then(function(blob) {
          btn.textContent = prev;
          if (!blob) return;
          const file = new File([blob], 'citacao-pyxie-hyperfokus.png', { type: 'image/png' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            navigator.share({ files: [file], title: ARTICLE_TITLE, text: '“' + currentQuote + '” — ' + ARTICLE_URL }).catch(function() {});
            return;
          }
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'citacao-pyxie-hyperfokus.png';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(function() { URL.revokeObjectURL(url); }, 3000);
        });
      });
    })();
  </script>
</body>
</html>`;
}

/**
 * Renderiza Páginas Estáticas Institucionais (/como-participar e /termos-e-regras).
 */
function renderStaticInfoPage({ pageKey = 'como-participar', lang = 'pt', user = null } = {}) {
  const isEn = lang === 'en';
  const isRules = pageKey === 'termos-e-regras';

  const title = isRules
    ? (isEn ? 'Community Rules & Terms • Pyxie Hyperfokus' : 'Termos & Regras da Comunidade • Pyxie Hyperfokus')
    : (isEn ? 'How to Participate & Publish • Pyxie Hyperfokus' : 'Como Participar & Publicar • Pyxie Hyperfokus');

  const q = isEn ? '?lang=en' : '';
  const signup = user ? `/meu-perfil/escrever${q}` : `/cadastro?redirect=${encodeURIComponent(`/meu-perfil/escrever${q}`)}${isEn ? '&lang=en' : ''}`;
  const description = isRules
    ? (isEn ? 'What can be published on Pyxie Hyperfokus: editorial quality, care with sensitive topics and your copyright.' : 'O que pode ser publicado no Pyxie Hyperfokus: padrão editorial, cuidado com temas sensíveis e seus direitos autorais.')
    : (isEn ? 'Publish your hyperfocus on Pyxie Hyperfokus: write on the site with an account (email or Discord) or in the Cringelândia forum.' : 'Publique seu hiperfoco no Pyxie Hyperfokus: escreva pelo site com uma conta (e-mail ou Discord) ou pelo fórum da Cringelândia.');

  const rulesPt = `
    <h2>1. Qualidade editorial e pesquisa</h2>
    <p>O Hyperfokus existe para dossiês, relatos e guias aprofundados. Textos rasos ou copiados de outros sites são recusados na revisão.</p>
    <h2>2. Cite as fontes</h2>
    <p>Fato, número ou estudo citado precisa de link para a fonte. Experiência pessoal não precisa: ela é a fonte.</p>
    <h2>3. Cuidado com temas sensíveis</h2>
    <p>Saúde mental, autismo, luto e crises sensoriais são bem-vindos, com tom responsável. Nada de glorificar automutilação ou sofrimento. Se você estiver em crise agora, ligue para o CVV no <strong>188</strong> (24 horas, gratuito).</p>
    <h2>4. Seu texto continua seu</h2>
    <p>Você mantém a autoria. Ao publicar, autoriza a Pyxie a exibir e divulgar o texto (site, RSS e redes sociais da Pyxie), sempre com o seu nome. Quem copiar precisa dar crédito e link para o artigo original.</p>
    <h2>5. Remoção</h2>
    <p>Quer tirar um artigo do ar ou corrigir algo? Abra <a href="/meu-perfil${q}">Meu perfil</a> e use <em>Solicitar remoção</em>. A equipe responde pelo suporte.</p>`;
  const rulesEn = `
    <h2>1. Editorial quality and research</h2>
    <p>Hyperfokus is for in-depth dossiers, stories and guides. Shallow or plagiarized texts are rejected in review.</p>
    <h2>2. Cite your sources</h2>
    <p>Facts, numbers or studies need a link to the source. Personal experience doesn't: you are the source.</p>
    <h2>3. Care with sensitive topics</h2>
    <p>Mental health, autism, grief and sensory crises are welcome, written responsibly. No glorifying self-harm or suffering. If you are in crisis right now, please reach out to a local helpline (in Brazil, CVV: <strong>188</strong>).</p>
    <h2>4. Your text stays yours</h2>
    <p>You keep authorship. By publishing, you allow Pyxie to display and share the text (site, RSS and Pyxie's social media), always credited to you. Anyone reusing it must credit you and link to the original article.</p>
    <h2>5. Removal</h2>
    <p>Want an article taken down or fixed? Open <a href="/meu-perfil${q}">My profile</a> and use <em>Request removal</em>. The team answers through support.</p>`;

  const howPt = `
    <p>Dá para publicar de dois jeitos. <strong>Não precisa ter Discord.</strong></p>
    <h2>Pelo site</h2>
    <ol>
      <li><a href="${signup}">Crie sua conta</a> com e-mail e senha ou entre com o Discord.</li>
      <li>Em <strong>Meu perfil</strong>, clique em <strong>Escrever</strong>. O texto fica salvo como rascunho na sua conta enquanto você escreve.</li>
      <li>Quando terminar, clique em <strong>Enviar para análise</strong>.</li>
      <li>A equipe lê o texto. Se aprovar, o artigo vai para o blog com o seu nome e aparece na sua página de autor.</li>
    </ol>
    <p><a class="btn btn-pink" href="${signup}">${user ? 'Escrever agora' : 'Criar conta e escrever'}</a></p>
    <h2>Pelo Discord (Cringelândia)</h2>
    <ol>
      <li><a href="/discord" rel="noopener">Entre na Cringelândia</a> e abra o fórum de Hiperfocos.</li>
      <li>Crie uma postagem. Enquanto ela é um rascunho, só você e seus coautores conseguem escrever ali; outras mensagens são removidas.</li>
      <li>Quer escrever junto? Use <code>/py-add</code> ou <code>py!add @pessoa</code>.</li>
      <li>Terminou? Use <code>/py-concluir</code>, <code>py!concluir</code> ou o botão na mensagem da Pyxie. O tópico abre para comentários e o texto vai para a análise.</li>
      <li>Se aprovado, a Pyxie avisa no tópico com o link do artigo.</li>
    </ol>
    <h2>O que a revisão olha</h2>
    <ul>
      <li>Qualidade e profundidade editorial (veja as <a href="/hyperfokus/termos-e-regras${q}">regras</a>).</li>
      <li>Fontes nos fatos que você citar.</li>
      <li>Formatação: títulos, negrito, listas, links e imagens (o editor tem botões para tudo isso).</li>
    </ul>
    <p>A equipe pode ajustar a formatação e o título que aparece no Google, sem mudar o que você disse.</p>
    <h2>Dúvidas comuns</h2>
    <h3>Posso editar depois de publicado?</h3>
    <p>Peça a correção em Meu perfil, em <em>Solicitar remoção</em>, explicando o que mudar.</p>
    <h3>Quanto tempo demora a análise?</h3>
    <p>A equipe é pequena e humana; o andamento aparece em Meu perfil.</p>`;
  const howEn = `
    <p>There are two ways to publish. <strong>You don't need Discord.</strong></p>
    <h2>On the website</h2>
    <ol>
      <li><a href="${signup}">Create your account</a> with email and password, or sign in with Discord.</li>
      <li>In <strong>My profile</strong>, click <strong>Write</strong>. Your text is saved as a draft in your account while you write.</li>
      <li>When you're done, click <strong>Submit for review</strong>.</li>
      <li>The team reads it. If approved, it goes live on the blog with your name and shows up on your author page.</li>
    </ol>
    <p><a class="btn btn-pink" href="${signup}">${user ? 'Write now' : 'Create account and write'}</a></p>
    <h2>On Discord (Cringelândia)</h2>
    <ol>
      <li><a href="/discord" rel="noopener">Join Cringelândia</a> and open the Hyperfocus forum.</li>
      <li>Create a post. While it's a draft, only you and your co-authors can write there; other messages are removed.</li>
      <li>Writing with someone? Use <code>/py-add</code> or <code>py!add @person</code>.</li>
      <li>Done? Use <code>/py-concluir</code>, <code>py!conclude</code> or the button in Pyxie's message. The post opens for comments and goes to review.</li>
      <li>If approved, Pyxie posts the article link in the thread.</li>
    </ol>
    <h2>What review checks</h2>
    <ul>
      <li>Editorial depth and clarity (see the <a href="/hyperfokus/termos-e-regras${q}">rules</a>).</li>
      <li>Sources for the facts you cite.</li>
      <li>Formatting: headings, bold, lists, links and images (the editor has buttons for all of it).</li>
    </ul>
    <p>The team may adjust formatting and the title shown on Google, without changing what you said.</p>
    <h2>Common questions</h2>
    <h3>Can I edit after it's published?</h3>
    <p>Ask for a fix in My profile, under <em>Request removal</em>, explaining what to change.</p>
    <h3>How long does review take?</h3>
    <p>The team is small and human; you can follow the status in My profile.</p>`;

  const contentHtml = isRules ? (isEn ? rulesEn : rulesPt) : (isEn ? howEn : howPt);
  const ptUrl = `https://pyxie.com.br/hyperfokus/${isRules ? 'termos-e-regras' : 'como-participar'}`;
  const enUrl = ptUrl.replace('/hyperfokus/', '/en/hyperfokus/');
  const canonical = isEn ? enUrl : ptUrl;

  return `<!DOCTYPE html>
<html lang="${isEn ? 'en' : 'pt-BR'}">
<head>
  <script src="/js/consent.js"></script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-T4CBHKWHH6"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-T4CBHKWHH6');</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${canonical}">
  <link rel="alternate" hreflang="pt-BR" href="${ptUrl}">
  <link rel="alternate" hreflang="en" href="${enUrl}">
  <link rel="alternate" hreflang="x-default" href="${ptUrl}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="https://pyxie.com.br/assets/pyxie/sticker/sticker_smile.png">
  <script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebPage', name: title, description, url: canonical, inLanguage: isEn ? 'en' : 'pt-BR' })}</script>
  <style>${getSharedStyles()}</style>
  ${SITE_CHROME_ASSETS}
</head>
<body>
  ${renderSiteHeader({ lang, user, path: `/hyperfokus/${pageKey}` })}

  <main class="article-wrap">
    <h1 class="article-title">${escapeHtml(title)}</h1>
    <div class="article-content">
      ${contentHtml}
    </div>
  </main>

  <!-- Parede de Engajamento Acolhedora (Automação 10: 1x por sessão, não bloqueia leitura) -->
  <aside id="engagement-wall" style="display:none; position:fixed; bottom:20px; right:20px; max-width:360px; background:#120924; border:2px solid #E60067; border-radius:1rem; padding:1.25rem; box-shadow:0 12px 35px rgba(0,0,0,0.7); z-index:999;" aria-label="Aviso da Comunidade">
    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem;">
      <strong style="color:#fff; font-size:0.95rem;">💡 ${isEn ? 'Enjoying this read?' : 'Gostando do hiperfoco?'}</strong>
      <button onclick="closeEngagementWall()" aria-label="Fechar" style="background:none; border:none; color:var(--text-muted); font-size:1.3rem; cursor:pointer; line-height:1;">&times;</button>
    </div>
    <p style="font-size:0.8125rem; color:var(--text-muted); margin:0.5rem 0 1rem; line-height:1.4;">
      ${isEn 
        ? 'Deep-dive essays and hyperfocus dossiers from our community. Join our Discord sanctuary to meet other neurodivergent minds!' 
        : 'Dossiês aprofundados e relatos da nossa comunidade. Faça parte da Cringelândia no Discord ou compartilhe o seu próprio hiperfoco!'}
    </p>
    <div style="display:flex; gap:0.5rem;">
      <a href="/discord" target="_blank" rel="noopener noreferrer" onclick="trackClick('invite')" class="btn btn-pink" style="font-size:0.75rem; padding:6px 12px; flex:1; text-align:center;">
        👾 ${isEn ? 'Join Discord' : 'Entrar no Servidor'}
      </a>
      <button onclick="closeEngagementWall()" class="btn btn-outline" style="font-size:0.75rem; padding:6px 12px;">
        ${isEn ? 'Keep reading' : 'Continuar lendo'}
      </button>
    </div>
  </aside>

  ${renderFooter({ lang })}
</body>
</html>`;
}



/**
 * Página de Login de Contas Unificadas (/login)
 */
function renderLoginPage({ lang = 'pt', redirect = '/meu-perfil', error = null, message = null } = {}) {
  const isEn = lang === 'en';
  const sharedCss = getSharedStyles();

  return `<!DOCTYPE html>
<html lang="${isEn ? 'en' : 'pt-BR'}">
<head>
  <script src="/js/consent.js"></script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-T4CBHKWHH6"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-T4CBHKWHH6');</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${isEn ? 'Login • Pyxie Hyperfokus' : 'Entrar • Pyxie Hyperfokus'}</title>
  <meta name="robots" content="noindex, follow">
  <link rel="icon" type="image/png" href="/assets/pyxie/sticker/sticker_smile.png">
  <style>
    ${sharedCss}
    .auth-card {
      max-width: 440px;
      margin: 3rem auto;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 1.5rem;
      padding: 2.5rem 2rem;
      box-shadow: 0 10px 40px rgba(0,0,0,0.4);
      text-align: center;
    }
    .form-group { text-align: left; margin-bottom: 1.25rem; }
    .form-label { display: block; font-size: 0.8rem; font-weight: 700; color: var(--text-muted); margin-bottom: 0.4rem; }
    .form-input {
      width: 100%;
      padding: 0.75rem 1rem;
      border-radius: 0.85rem;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: #fff;
      font-size: 0.95rem;
      transition: all 0.2s;
    }
    .form-input:focus { outline: none; border-color: var(--accent-pink); box-shadow: 0 0 12px rgba(230, 0, 103, 0.3); }
    .alert-box { padding: 0.75rem 1rem; border-radius: 0.75rem; font-size: 0.85rem; margin-bottom: 1.5rem; text-align: left; }
    .alert-error { background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(239, 68, 68, 0.3); color: #fca5a5; }
    .alert-success { background: rgba(16, 185, 129, 0.15); border: 1px solid rgba(16, 185, 129, 0.3); color: #6ee7b7; }
  </style>
  ${SITE_CHROME_ASSETS}
</head>
<body>
  <header class="site-header">
    <div class="header-inner">
      <a href="/hyperfokus${isEn ? '?lang=en' : ''}" class="brand">
        <img src="/assets/pyxie/sticker/sticker_smile.png" alt="Pyxie Mascot" width="34" height="34" />
        <span><span class="hf-brand-prefix">Pyxie </span><span style="color:var(--accent-pink);">Hyperfokus</span></span>
      </a>
      <div class="nav-actions">
        <a href="${isEn ? '/login' : '/login?lang=en'}" class="btn btn-outline" style="font-size:0.75rem;">
          🌐 ${isEn ? 'Português' : 'English'}
        </a>
      </div>
    </div>
  </header>

  <main class="main-container">
    <div class="auth-card">
      <img src="/assets/pyxie/sticker/sticker_smile.png" alt="Pyxie Mascot" width="64" height="64" style="margin-bottom:1rem;" />
      <h1 style="font-size:1.6rem; font-weight:900; margin-bottom:0.5rem; color:#fff;">
        ${isEn ? 'Welcome Back!' : 'Entrar no Hyperfokus'}
      </h1>
      <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:1.5rem; font-style:italic;">
        ${isEn
          ? '“Look who showed up! Get in already before I change my mind and lock the portal!”'
          : '“Apareceu, fantasma desnutrido? Entra logo antes que eu mude de ideia e tranque o portal!”'}
      </p>

      ${error ? `<div class="alert-box alert-error">${escapeHtml(error)}</div>` : ''}
      ${message ? `<div class="alert-box alert-success">${escapeHtml(message)}</div>` : ''}
      <div id="client-error" class="alert-box alert-error" style="display:none;"></div>


      <a href="/auth/discord?next=${encodeURIComponent(redirect)}" class="btn" style="width:100%; justify-content:center; background:#5865F2; color:#fff; margin-bottom:1rem;">
        ${isEn ? 'Sign in with Discord' : 'Entrar com Discord'}
      </a>
      <div style="display:flex; align-items:center; gap:0.75rem; margin-bottom:1rem; color:var(--text-muted); font-size:0.8rem;">
        <span style="flex:1; height:1px; background:var(--card-border);"></span>
        ${isEn ? 'or with email' : 'ou com e-mail'}
        <span style="flex:1; height:1px; background:var(--card-border);"></span>
      </div>
      <form id="login-form">
        <div class="form-group">
          <label class="form-label" for="login-email">${isEn ? 'Email Address' : 'Endereço de E-mail'}</label>
          <input type="email" id="login-email" class="form-input" required autocomplete="email" placeholder="seu@email.com" />
        </div>

        <div class="form-group">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.4rem;">
            <label class="form-label" for="login-pass" style="margin-bottom:0;">${isEn ? 'Password' : 'Sua Senha'}</label>
            <a href="#login-forgot-help" style="font-size:0.75rem;">${isEn ? 'Forgot password?' : 'Esqueceu a senha?'}</a>
          </div>
          <input type="password" id="login-pass" class="form-input" required autocomplete="current-password" placeholder="••••••••" />
        </div>

        <button type="submit" id="btn-submit" class="btn btn-pink" style="width:100%; padding:0.85rem; font-size:1rem; margin-top:0.5rem;">
          ✨ ${isEn ? 'Enter Portal' : 'Acessar Conta'}
        </button>
      </form>
      <p id="login-forgot-help" style="font-size:0.8rem; color:var(--text-muted); margin-top:0.9rem; line-height:1.5;">
        ${isEn
          ? `Forgot your password? We don't send emails yet. If your account is linked to Discord, use the Discord button above. Otherwise, write to <strong>${SUPPORT_EMAIL}</strong> from the account's email address and we'll help you get back in.`
          : `Esqueceu a senha? Ainda não enviamos e-mails. Se a conta está ligada ao Discord, use o botão do Discord acima. Se não, escreva para <strong>${SUPPORT_EMAIL}</strong> a partir do e-mail da conta que a gente ajuda você a voltar.`}
      </p>

      <div style="margin-top:1.75rem; padding-top:1.25rem; border-top:1px solid rgba(255,255,255,0.08); font-size:0.85rem; color:var(--text-muted);">
        ${isEn ? "Don't have an account yet?" : 'Ainda não tem uma conta?'}
        <a href="/cadastro${isEn ? '?lang=en' : ''}" style="font-weight:700; margin-left:4px;">
          ${isEn ? 'Sign up for free' : 'Cadastre-se grátis'}
        </a>
      </div>
    </div>
  </main>

  <script>
    document.getElementById('login-form').addEventListener('submit', async function(e) {
      e.preventDefault();
      const errBox = document.getElementById('client-error');
      const btn = document.getElementById('btn-submit');
      errBox.style.display = 'none';

      const email = document.getElementById('login-email').value;
      const password = document.getElementById('login-pass').value;

      btn.disabled = true;
      btn.innerText = '${isEn ? 'Authenticating...' : 'Autenticando...'}';

      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, lang: '${lang}' })
        });
        const data = await res.json();
        if (data.success) {
          window.location.href = '${redirect}';
        } else {
          errBox.textContent = data.message || '${isEn ? 'Invalid credentials' : 'Credenciais inválidas'}';
          errBox.style.display = 'block';
        }
      } catch (err) {
        errBox.textContent = '${isEn ? 'Connection error' : 'Erro de conexão'}';
        errBox.style.display = 'block';
      } finally {
        btn.disabled = false;
        btn.innerText = '✨ ${isEn ? 'Enter Portal' : 'Acessar Conta'}';
      }
    });
  </script>
</body>
</html>`;
}

/**
 * Página de Cadastro de Contas (/cadastro)
 */
function renderRegisterPage({ lang = 'pt', redirect = '/meu-perfil', error = null } = {}) {
  const isEn = lang === 'en';
  const sharedCss = getSharedStyles();

  return `<!DOCTYPE html>
<html lang="${isEn ? 'en' : 'pt-BR'}">
<head>
  <script src="/js/consent.js"></script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-T4CBHKWHH6"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-T4CBHKWHH6');</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${isEn ? 'Create Account • Pyxie Hyperfokus' : 'Criar Conta • Pyxie Hyperfokus'}</title>
  <meta name="robots" content="noindex, follow">
  <link rel="icon" type="image/png" href="/assets/pyxie/sticker/sticker_smile.png">
  <style>
    ${sharedCss}
    .auth-card {
      max-width: 460px;
      margin: 3rem auto;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 1.5rem;
      padding: 2.5rem 2rem;
      box-shadow: 0 10px 40px rgba(0,0,0,0.4);
      text-align: center;
    }
    .form-group { text-align: left; margin-bottom: 1.25rem; }
    .form-label { display: block; font-size: 0.8rem; font-weight: 700; color: var(--text-muted); margin-bottom: 0.4rem; }
    .form-input {
      width: 100%;
      padding: 0.75rem 1rem;
      border-radius: 0.85rem;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: #fff;
      font-size: 0.95rem;
      transition: all 0.2s;
    }
    .form-input:focus { outline: none; border-color: var(--accent-pink); box-shadow: 0 0 12px rgba(230, 0, 103, 0.3); }
    .alert-box { padding: 0.75rem 1rem; border-radius: 0.75rem; font-size: 0.85rem; margin-bottom: 1.5rem; text-align: left; }
    .alert-error { background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(239, 68, 68, 0.3); color: #fca5a5; }
  </style>
  ${SITE_CHROME_ASSETS}
</head>
<body>
  <header class="site-header">
    <div class="header-inner">
      <a href="/hyperfokus${isEn ? '?lang=en' : ''}" class="brand">
        <img src="/assets/pyxie/sticker/sticker_smile.png" alt="Pyxie Mascot" width="34" height="34" />
        <span><span class="hf-brand-prefix">Pyxie </span><span style="color:var(--accent-pink);">Hyperfokus</span></span>
      </a>
      <div class="nav-actions">
        <a href="${isEn ? '/cadastro' : '/cadastro?lang=en'}" class="btn btn-outline" style="font-size:0.75rem;">
          🌐 ${isEn ? 'Português' : 'English'}
        </a>
      </div>
    </div>
  </header>

  <main class="main-container">
    <div class="auth-card">
      <img src="/assets/pyxie/sticker/sticker_smile.png" alt="Pyxie Mascot" width="64" height="64" style="margin-bottom:1rem;" />
      <h1 style="font-size:1.6rem; font-weight:900; margin-bottom:0.5rem; color:#fff;">
        ${isEn ? 'Join as an Author' : 'Criar Conta de Autor'}
      </h1>
      <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:1.5rem; font-style:italic;">
        ${isEn
          ? '“A new author? Tsc, more work for me... Fine. Pick Discord or a strong password, I won\'t say it twice!”'
          : '“Autor novo? Tsc, mais trabalho pra mim... Tá. Entra com o Discord ou escolhe uma senha forte, não vou repetir!”'}
      </p>

      ${error ? `<div class="alert-box alert-error">${escapeHtml(error)}</div>` : ''}
      <div id="client-error" class="alert-box alert-error" style="display:none;"></div>


      <a href="/auth/discord?next=${encodeURIComponent(redirect)}" class="btn" style="width:100%; justify-content:center; background:#5865F2; color:#fff; margin-bottom:1rem;">
        ${isEn ? 'Sign up with Discord' : 'Criar conta com Discord'}
      </a>
      <div style="display:flex; align-items:center; gap:0.75rem; margin-bottom:1rem; color:var(--text-muted); font-size:0.8rem;">
        <span style="flex:1; height:1px; background:var(--card-border);"></span>
        ${isEn ? 'or with email' : 'ou com e-mail'}
        <span style="flex:1; height:1px; background:var(--card-border);"></span>
      </div>
      <form id="reg-form">
        <div class="form-group">
          <label class="form-label" for="reg-email">${isEn ? 'Email Address' : 'Endereço de E-mail'}</label>
          <input type="email" id="reg-email" class="form-input" required autocomplete="email" placeholder="seu@email.com" />
        </div>

        <div class="form-group">
          <label class="form-label" for="reg-pass">${isEn ? 'Password (minimum 8 characters)' : 'Senha (mínimo 8 caracteres)'}</label>
          <input type="password" id="reg-pass" class="form-input" minlength="8" required autocomplete="new-password" placeholder="••••••••" />
        </div>

        <div class="form-group" style="margin-bottom:1.5rem;">
          <label style="display:flex; align-items:flex-start; gap:0.5rem; font-size:0.8rem; color:var(--text-muted); cursor:pointer;">
            <input type="checkbox" required style="margin-top:2px;" />
            <span>
              ${isEn
                ? 'I agree to publish original, respectful community content and accept the <a href="/hyperfokus/termos-e-regras?lang=en" target="_blank">Editorial Terms</a>.'
                : 'Concordo em publicar conteúdo autoral e respeitoso e aceito os <a href="/hyperfokus/termos-e-regras" target="_blank">Termos Editoriais</a>.'}
            </span>
          </label>
        </div>

        <button type="submit" id="btn-submit" class="btn btn-pink" style="width:100%; padding:0.85rem; font-size:1rem;">
          📝 ${isEn ? 'Create My Account' : 'Finalizar Cadastro'}
        </button>
      </form>

      <div style="margin-top:1.75rem; padding-top:1.25rem; border-top:1px solid rgba(255,255,255,0.08); font-size:0.85rem; color:var(--text-muted);">
        ${isEn ? 'Already have an account?' : 'Já possui uma conta?'}
        <a href="/login${isEn ? '?lang=en' : ''}" style="font-weight:700; margin-left:4px;">
          ${isEn ? 'Sign in' : 'Entrar aqui'}
        </a>
      </div>
    </div>
  </main>

  <script>
    document.getElementById('reg-form').addEventListener('submit', async function(e) {
      e.preventDefault();
      const errBox = document.getElementById('client-error');
      const btn = document.getElementById('btn-submit');
      errBox.style.display = 'none';

      const email = document.getElementById('reg-email').value;
      const password = document.getElementById('reg-pass').value;

      btn.disabled = true;
      btn.innerText = '${isEn ? 'Creating account...' : 'Criando conta...'}';

      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, lang: '${lang}' })
        });
        const data = await res.json();
        if (data.success) {
          window.location.href = '${redirect}';
        } else {
          errBox.textContent = data.message || (data.error === 'email_already_registered' ? '${isEn ? 'Email already registered' : 'Este e-mail já está cadastrado'}' : '${isEn ? 'Registration error' : 'Erro no cadastro'}');
          errBox.style.display = 'block';
        }
      } catch (err) {
        errBox.textContent = '${isEn ? 'Connection error' : 'Erro de conexão'}';
        errBox.style.display = 'block';
      } finally {
        btn.disabled = false;
        btn.innerText = '📝 ${isEn ? 'Create My Account' : 'Finalizar Cadastro'}';
      }
    });
  </script>
</body>
</html>`;
}

/**
 * Página de Perfil do Usuário (/meu-perfil)
 */
function renderProfilePage({ account, stats, lang = 'pt', message = null, error = null } = {}) {
  const isEn = lang === 'en';
  const sharedCss = getSharedStyles();
  const emailPrefix = account.email ? account.email.split('@')[0] : 'Autor';
  const userDiscord = account.discordUserId ? `@${account.discordUserId}` : null;
  const isVerified = account.verifiedEmail === 1;

  return `<!DOCTYPE html>
<html lang="${isEn ? 'en' : 'pt-BR'}">
<head>
  <script src="/js/consent.js"></script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-T4CBHKWHH6"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-T4CBHKWHH6');</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${isEn ? 'My Profile • Pyxie Hyperfokus' : 'Meu Perfil • Pyxie Hyperfokus'}</title>
  <meta name="robots" content="noindex, follow">
  <link rel="icon" type="image/png" href="/assets/pyxie/sticker/sticker_smile.png">
  <style>
    ${sharedCss}
    .profile-card {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 1.5rem;
      padding: 2rem;
      margin-bottom: 2rem;
    }
    .stat-pill {
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 1rem;
      padding: 1.25rem 1rem;
      text-align: center;
    }
    .article-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem 1.25rem;
      background: rgba(255, 255, 255, 0.02);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 1rem;
      margin-bottom: 0.75rem;
      transition: all 0.2s;
    }
    .article-item:hover { border-color: rgba(230, 0, 103, 0.3); }
    .status-badge {
      font-size: 0.75rem;
      font-weight: 800;
      padding: 3px 8px;
      border-radius: 999px;
      text-transform: uppercase;
    }
    .status-published { background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.3); }
    .status-pending { background: rgba(245, 158, 11, 0.15); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.3); }
    .status-draft { background: rgba(168, 85, 247, 0.15); color: #c084fc; border: 1px solid rgba(168, 85, 247, 0.3); }
  </style>
  ${SITE_CHROME_ASSETS}
</head>
<body>
  <header class="site-header">
    <div class="header-inner">
      <a href="/hyperfokus${isEn ? '?lang=en' : ''}" class="brand">
        <img src="/assets/pyxie/sticker/sticker_smile.png" alt="Pyxie Mascot" width="34" height="34" />
        <span><span class="hf-brand-prefix">Pyxie </span><span style="color:var(--accent-pink);">Hyperfokus</span></span>
      </a>
      <div class="nav-actions">
        <a href="/meu-perfil/escrever${isEn ? '?lang=en' : ''}" class="btn btn-pink">
          ✍️ ${isEn ? 'Write Article' : 'Escrever Artigo'}
        </a>
        <button id="btn-logout" class="btn btn-outline" style="font-size:0.75rem;">
          🚪 ${isEn ? 'Sign Out' : 'Sair'}
        </button>
      </div>
    </div>
  </header>

  <main class="main-container">
    <div class="profile-card">
      <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:1.5rem;">
        <div style="display:flex; align-items:center; gap:1.25rem;">
          <img src="/assets/pyxie/sticker/sticker_smile.png" alt="Avatar" width="68" height="68" style="border-radius:50%; border:2px solid var(--accent-pink);" />
          <div>
            <h1 style="font-size:1.5rem; font-weight:900; color:#fff; margin-bottom:0.25rem;">
              ${escapeHtml(account.displayName || account.email || emailPrefix)}
            </h1>
            <div style="display:flex; flex-wrap:wrap; gap:0.5rem; align-items:center; font-size:0.8rem;">
              <span class="status-badge status-published" ${isVerified ? '' : 'hidden'}>
                ${isEn ? 'Verified Author' : 'E-mail Verificado'}
              </span>
              ${userDiscord ? `<span style="color:var(--text-muted);">Discord: <b>${escapeHtml(userDiscord)}</b></span>` : ''}
            </div>
          </div>
        </div>

        <div style="display:flex; gap:0.75rem;">
          <a href="/meu-perfil/escrever${isEn ? '?lang=en' : ''}" class="btn btn-pink">
            ✨ ${isEn ? 'New Article' : 'Novo Artigo'}
          </a>
        </div>
      </div>

      <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap:1rem; margin-top:2rem;">
        <div class="stat-pill">
          <span style="font-size:0.75rem; color:var(--text-muted);">${isEn ? 'Total Articles' : 'Total Artigos'}</span>
          <p style="font-size:1.6rem; font-weight:900; color:#fff; margin-top:0.25rem;">${stats.totalArticles || 0}</p>
        </div>
        <div class="stat-pill">
          <span style="font-size:0.75rem; color:var(--text-muted);">${isEn ? 'Published' : 'Publicados'}</span>
          <p style="font-size:1.6rem; font-weight:900; color:#34d399; margin-top:0.25rem;">${stats.publishedCount || 0}</p>
        </div>
        <div class="stat-pill">
          <span style="font-size:0.75rem; color:var(--text-muted);">${isEn ? 'In Review' : 'Em Análise'}</span>
          <p style="font-size:1.6rem; font-weight:900; color:#fbbf24; margin-top:0.25rem;">${stats.pendingCount || 0}</p>
        </div>
        <div class="stat-pill">
          <span style="font-size:0.75rem; color:var(--text-muted);">${isEn ? 'Total Likes' : 'Curtidas Recebidas'}</span>
          <p style="font-size:1.6rem; font-weight:900; color:var(--accent-pink); margin-top:0.25rem;">${stats.totalLikes || 0}</p>
        </div>
        <div class="stat-pill">
          <span style="font-size:0.75rem; color:var(--text-muted);">${isEn ? 'Comments' : 'Comentários'}</span>
          <p style="font-size:1.6rem; font-weight:900; color:#c084fc; margin-top:0.25rem;">${stats.totalComments || 0}</p>
        </div>
      </div>
    </div>

    <div style="display:grid; grid-template-columns: 1fr; gap:2rem;">
      <div class="profile-card" style="margin-bottom:0;">
        <h2 style="font-size:1.25rem; font-weight:900; color:#fff; margin-bottom:1.25rem;">
          📚 ${isEn ? 'My Published & Submitted Articles' : 'Meus Artigos Publicados & Em Análise'}
        </h2>

        ${(!stats.articles || stats.articles.length === 0) ? `
          <div style="text-align:center; padding:3rem 1rem; color:var(--text-muted); font-size:0.9rem;">
            ${isEn ? 'You haven’t submitted any articles yet. Start writing today!' : 'Você ainda não possui artigos enviados. Clique em "Escrever Artigo" e compartilhe seu hiperfoco!'}
          </div>
        ` : `
          <div style="display:flex; flex-direction:column;">
            ${stats.articles.map((art) => `
              <div class="article-item">
                <div style="min-width:0; flex:1; margin-right:1rem;">
                  <div style="display:flex; align-items:center; gap:0.5rem; margin-bottom:0.25rem;">
                    <span class="status-badge ${art.status === 'PUBLISHED' ? 'status-published' : 'status-pending'}">
                      ${art.status === 'PUBLISHED' ? (isEn ? 'Published' : 'Publicado') : (isEn ? 'In Review' : 'Em Análise')}
                    </span>
                    <span style="font-size:0.75rem; color:var(--text-muted);">/${art.slug}</span>
                  </div>
                  <h3 style="font-size:1.05rem; font-weight:700; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                    ${escapeHtml(art.title)}
                  </h3>
                  <div style="font-size:0.75rem; color:var(--text-muted); margin-top:0.25rem;">
                    👁️ ${art.viewsCount || 0} views • ❤️ ${art.likesCount || 0} curtidas
                  </div>
                </div>
                <div style="display:flex; gap:0.5rem; align-items:center;">
                  ${art.status === 'PUBLISHED' ? `
                    <a href="/hyperfokus/${art.slug}" class="btn btn-outline" style="font-size:0.75rem; padding:0.4rem 0.75rem;" target="_blank">
                      🔗 ${isEn ? 'View' : 'Abrir'}
                    </a>
                  ` : ''}
                  <button onclick="requestRemoval('${art.id}', '${escapeHtml(art.title)}')" class="btn btn-outline" style="font-size:0.75rem; padding:0.4rem 0.75rem; color:#fca5a5;">
                    🗑️ ${isEn ? 'Remove' : 'Remover'}
                  </button>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </div>

      <div class="profile-card">
        <h2 style="font-size:1.25rem; font-weight:900; color:#fff; margin-bottom:1.25rem;">
          📝 ${isEn ? 'My Web Drafts' : 'Meus Rascunhos no Site'}
        </h2>

        ${(!stats.drafts || stats.drafts.length === 0) ? `
          <div style="text-align:center; padding:2rem 1rem; color:var(--text-muted); font-size:0.9rem;">
            ${isEn ? 'No drafts currently saved.' : 'Nenhum rascunho em aberto no momento.'}
          </div>
        ` : `
          <div style="display:flex; flex-direction:column;">
            ${stats.drafts.map((d) => `
              <div class="article-item">
                <div style="min-width:0; flex:1; margin-right:1rem;">
                  <span class="status-badge status-draft">${d.status}</span>
                  <h3 style="font-size:1.05rem; font-weight:700; color:#fff; margin-top:0.25rem;">
                    ${escapeHtml(d.title || (isEn ? 'Untitled Draft' : 'Rascunho Sem Título'))}
                  </h3>
                  <span style="font-size:0.75rem; color:var(--text-muted);">
                    ${isEn ? 'Last edited:' : 'Última edição:'} ${new Date(d.updatedAt).toLocaleDateString(isEn ? 'en-US' : 'pt-BR')}
                  </span>
                </div>
                <div style="display:flex; gap:0.5rem; align-items:center;">
                  <a href="/meu-perfil/escrever?draftId=${d.id}${isEn ? '&lang=en' : ''}" class="btn btn-pink" style="font-size:0.75rem; padding:0.4rem 0.75rem;">
                    ✍️ ${isEn ? 'Edit' : 'Editar'}
                  </a>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </div>

      <section class="profile-card" id="divulgacoes" aria-labelledby="pd-title">
        <div style="display:flex; flex-wrap:wrap; gap:0.75rem; align-items:center; justify-content:space-between; margin-bottom:0.75rem;">
          <h2 id="pd-title" style="font-size:1.25rem; font-weight:900; color:#fff;">📣 ${isEn ? 'My promotions' : 'Minhas divulgações'}</h2>
          <a href="/meu-perfil/divulgar${isEn ? '?lang=en' : ''}" class="btn btn-pink" style="font-size:0.8rem;">＋ ${isEn ? 'Promote a project' : 'Divulgar um projeto'}</a>
        </div>
        <div id="pd-sent" role="status" style="display:none; background:rgba(34,197,94,0.12); border:1px solid rgba(34,197,94,0.4); color:#bbf7d0; border-radius:0.75rem; padding:0.7rem 1rem; margin-bottom:0.75rem; font-size:0.9rem;">${isEn ? 'Sent! The staff will review it; the status shows up here.' : 'Enviado! A staff vai revisar; o andamento aparece aqui.'}</div>
        <div id="pd-list" style="display:flex; flex-direction:column; gap:0.75rem;">
          <p style="color:var(--text-muted); font-size:0.875rem;">${isEn ? 'Loading...' : 'Carregando...'}</p>
        </div>
      </section>

      <div class="profile-card">
        <h2 style="font-size:1.25rem; font-weight:900; color:#fff; margin-bottom:0.5rem;">
          👁️ ${isEn ? 'Saved Reader Preferences' : 'Preferências de Leitura Salvas'}
        </h2>
        <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:1.25rem;">
          ${isEn ? 'Synchronize your accessibility settings across all your devices.' : 'Sincronize sua experiência de leitura acessível em todos os seus dispositivos.'}
        </p>

        <div style="display:flex; flex-wrap:wrap; gap:1rem; align-items:center;">
          <div>
            <label style="display:block; font-size:0.8rem; color:var(--text-muted); margin-bottom:0.25rem;">${isEn ? 'Theme' : 'Tema Padrão'}</label>
            <select id="pref-theme" style="padding:0.5rem 0.75rem; border-radius:0.75rem; background:rgba(255,255,255,0.05); color:#fff; border:1px solid var(--card-border);">
              <option value="dark" ${account.readingPreferences?.theme === 'dark' ? 'selected' : ''}>🌙 Escuro</option>
              <option value="sepia" ${account.readingPreferences?.theme === 'sepia' ? 'selected' : ''}>📜 Sépia</option>
              <option value="contrast" ${account.readingPreferences?.theme === 'contrast' ? 'selected' : ''}>⚡ Alto Contraste</option>
            </select>
          </div>

          <div>
            <label style="display:block; font-size:0.8rem; color:var(--text-muted); margin-bottom:0.25rem;">${isEn ? 'Font Size' : 'Tamanho da Fonte'}</label>
            <select id="pref-size" style="padding:0.5rem 0.75rem; border-radius:0.75rem; background:rgba(255,255,255,0.05); color:#fff; border:1px solid var(--card-border);">
              <option value="small" ${account.readingPreferences?.fontSize === 'small' ? 'selected' : ''}>A- Pequeno</option>
              <option value="normal" ${account.readingPreferences?.fontSize === 'normal' || !account.readingPreferences?.fontSize ? 'selected' : ''}>A Normal</option>
              <option value="large" ${account.readingPreferences?.fontSize === 'large' ? 'selected' : ''}>A+ Grande</option>
            </select>
          </div>

          <div style="margin-top:1.25rem;">
            <label style="display:flex; align-items:center; gap:0.5rem; font-size:0.85rem; color:#fff; cursor:pointer;">
              <input type="checkbox" id="pref-dyslexic" ${account.readingPreferences?.dyslexicFont ? 'checked' : ''} />
              <span>${isEn ? 'Dyslexia-friendly Font' : 'Fonte para Dislexia (OpenDyslexic)'}</span>
            </label>
          </div>

          <div style="margin-top:1.25rem;">
            <button id="btn-save-pref" class="btn btn-outline" style="font-size:0.8rem;">
              💾 ${isEn ? 'Save Preferences' : 'Salvar Preferências'}
            </button>
          </div>
        </div>
      </div>
    </div>
  </main>

  <script>
    document.getElementById('btn-logout').addEventListener('click', async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/hyperfokus';
    });

    document.getElementById('btn-save-pref').addEventListener('click', async () => {
      const theme = document.getElementById('pref-theme').value;
      const fontSize = document.getElementById('pref-size').value;
      const dyslexicFont = document.getElementById('pref-dyslexic').checked;
      const btn = document.getElementById('btn-save-pref');

      btn.innerText = 'Salvando...';
      await fetch('/api/user/reading-preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme, fontSize, dyslexicFont })
      });
      btn.innerText = '✓ Salvo com sucesso!';
      setTimeout(() => { btn.innerText = '💾 ${isEn ? 'Save Preferences' : 'Salvar Preferências'}'; }, 2000);
    });

    // Minhas divulgações: pedidos em análise, aprovados (editar, bump 24 h, excluir) e recusados.
    const PD = {
      lang: '${isEn ? 'en' : 'pt'}',
      empty: '${isEn ? 'Nothing here yet. Promote your channel, shop, art or community and it shows up on the Partnerships wall.' : 'Nada por aqui ainda. Divulgue seu canal, loja, arte ou comunidade e ele aparece no mural de Parcerias.'}',
      status: { pending: '${isEn ? 'Under review' : 'Em análise'}', approved: '${isEn ? 'On the wall' : 'No mural'}', rejected: '${isEn ? 'Not approved' : 'Não aprovado'}' },
      edit: '${isEn ? 'Edit' : 'Editar'}', bump: '${isEn ? 'Bump' : 'Dar bump'}', remove: '${isEn ? 'Delete' : 'Excluir'}', save: '${isEn ? 'Save' : 'Salvar'}', cancel: '${isEn ? 'Cancel' : 'Cancelar'}',
      view: '${isEn ? 'See on the wall' : 'Ver no mural'}',
      nextBump: '${isEn ? 'Next bump' : 'Próximo bump'}',
      confirmDelete: '${isEn ? 'Delete this promotion from the wall? This cannot be undone.' : 'Excluir esta divulgação do mural? Não dá para desfazer.'}',
      fName: '${isEn ? 'Name' : 'Nome'}', fLink: '${isEn ? 'Link' : 'Link'}', fImage: '${isEn ? 'Image (link)' : 'Imagem (link)'}', fDesc: '${isEn ? 'Public description' : 'Descrição pública'}',
      failed: '${isEn ? 'Could not save. Check the links (https://) and try again.' : 'Não deu para salvar. Confira os links (https://) e tente de novo.'}',
    };
    function pdEsc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c])); }
    const pdColors = { pending: '#f59e0b', approved: '#22c55e', rejected: '#ef4444' };
    let pdItems = [];

    function pdCard(item) {
      const chip = '<span style="font-size:0.72rem; font-weight:800; padding:2px 8px; border-radius:999px; border:1px solid ' + pdColors[item.status] + '; color:' + pdColors[item.status] + ';">' + PD.status[item.status] + '</span>';
      let actions = '';
      if (item.status === 'approved') {
        const wait = item.nextBumpAt ? new Date(item.nextBumpAt).toLocaleString(PD.lang === 'en' ? 'en-US' : 'pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
        actions = '<div style="display:flex; flex-wrap:wrap; gap:0.4rem; margin-top:0.6rem;">' +
          '<button class="btn btn-outline" style="font-size:0.75rem;" data-act="edit" data-id="' + pdEsc(item.id) + '">✏️ ' + PD.edit + '</button>' +
          '<button class="btn btn-pink" style="font-size:0.75rem;" data-act="bump" data-id="' + pdEsc(item.id) + '"' + (wait ? ' disabled title="' + PD.nextBump + ': ' + pdEsc(wait) + '"' : '') + '>🚀 ' + PD.bump + (wait ? ' · ' + pdEsc(wait) : '') + '</button>' +
          '<a class="btn btn-outline" style="font-size:0.75rem;" href="/parcerias' + (PD.lang === 'en' ? '?lang=en' : '') + '">' + PD.view + '</a>' +
          '<button class="btn btn-outline" style="font-size:0.75rem; margin-left:auto;" data-act="delete" data-id="' + pdEsc(item.id) + '">🗑️ ' + PD.remove + '</button>' +
        '</div><div data-edit-slot="' + pdEsc(item.id) + '"></div>';
      }
      return '<article style="background:var(--card-bg); border:1px solid var(--card-border); border-radius:0.9rem; padding:0.9rem 1rem;">' +
        '<div style="display:flex; gap:0.75rem; align-items:center;">' +
          (item.imageUrl ? '<img src="' + pdEsc(item.imageUrl) + '" alt="" width="48" height="48" style="border-radius:0.6rem; object-fit:cover; flex:none;" loading="lazy" />' : '') +
          '<div style="flex:1; min-width:0;"><strong style="color:#fff;">' + pdEsc(item.projectName) + '</strong>' +
          (item.categoryLabel ? '<div style="font-size:0.78rem; color:var(--text-muted);">' + pdEsc(item.categoryEmoji || '') + ' ' + pdEsc(item.categoryLabel[PD.lang] || item.categoryLabel.pt || '') + '</div>' : '') +
          '</div>' + chip +
        '</div>' + actions + '</article>';
    }

    async function pdLoad() {
      const list = document.getElementById('pd-list');
      try {
        const res = await fetch('/api/user/partnerships');
        const data = await res.json();
        pdItems = data.items || [];
        list.innerHTML = pdItems.length ? pdItems.map(pdCard).join('') : '<p style="color:var(--text-muted); font-size:0.9rem;">' + PD.empty + '</p>';
      } catch (_) {
        list.innerHTML = '<p style="color:var(--text-muted);">' + PD.failed + '</p>';
      }
    }

    function pdEditForm(item) {
      const field = (key, label, value, long) => '<label style="display:flex; flex-direction:column; gap:0.25rem; font-size:0.8rem; color:var(--text-muted);">' + label +
        (long ? '<textarea data-k="' + key + '" maxlength="1000" rows="3" class="form-input">' + pdEsc(value) + '</textarea>'
              : '<input data-k="' + key + '" class="form-input" value="' + pdEsc(value) + '" />') + '</label>';
      return '<form data-edit-form="' + pdEsc(item.id) + '" style="display:grid; gap:0.6rem; margin-top:0.75rem;">' +
        field('projectName', PD.fName, item.projectName) + field('accessLink', PD.fLink, item.accessLink) +
        field('imageUrl', PD.fImage, item.imageUrl) + field('publicDesc', PD.fDesc, item.publicDesc, true) +
        '<div style="display:flex; gap:0.5rem;"><button class="btn btn-pink" style="font-size:0.8rem;">' + PD.save + '</button>' +
        '<button type="button" class="btn btn-outline" style="font-size:0.8rem;" data-act="cancel">' + PD.cancel + '</button></div></form>';
    }

    document.getElementById('pd-list').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const id = btn.dataset.id;
      if (btn.dataset.act === 'cancel') return pdLoad();
      if (btn.dataset.act === 'edit') {
        const item = pdItems.find((x) => x.id === id);
        document.querySelector('[data-edit-slot="' + CSS.escape(id) + '"]').innerHTML = pdEditForm(item);
        return;
      }
      if (btn.dataset.act === 'delete' && !confirm(PD.confirmDelete)) return;
      btn.disabled = true;
      const url = '/api/user/partnerships/' + encodeURIComponent(id) + (btn.dataset.act === 'bump' ? '/bump' : '') + '?lang=' + PD.lang;
      const res = await fetch(url, { method: btn.dataset.act === 'bump' ? 'POST' : 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (data.message) alert(data.message);
      pdLoad();
    });

    document.getElementById('pd-list').addEventListener('submit', async (e) => {
      const form = e.target.closest('[data-edit-form]');
      if (!form) return;
      e.preventDefault();
      const body = {};
      form.querySelectorAll('[data-k]').forEach((input) => { body[input.dataset.k] = input.value.trim(); });
      const res = await fetch('/api/user/partnerships/' + encodeURIComponent(form.dataset.editForm), {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      if (!res.ok) return alert(PD.failed);
      pdLoad();
    });

    if (new URLSearchParams(location.search).get('sent') === '1') document.getElementById('pd-sent').style.display = 'block';
    pdLoad();

    async function requestRemoval(articleId, title) {
      const reason = prompt('${isEn ? 'Please specify why you are requesting removal or revision of this article:' : 'Informe o motivo da solicitação de remoção ou revisão deste artigo:'}');
      if (!reason) return;
      try {
        const res = await fetch('/api/user/removal-ticket', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ articleId, reason })
        });
        const data = await res.json();
        alert(data.message || 'Ticket registrado com sucesso!');
      } catch (_) {
        alert('Erro ao registrar solicitação.');
      }
    }
  </script>
</body>
</html>`;
}

/**
 * Editor Autoral Web com Importador do GitHub (/meu-perfil/escrever)
 */
function renderWebEditorPage({ account, draft = null, lang = 'pt' } = {}) {
  const isEn = lang === 'en';
  const sharedCss = getSharedStyles();

  const titleVal = draft?.title || '';
  const contentVal = draft?.contentMarkdown || '';
  const coverVal = draft?.coverImage || '';
  const tagsVal = (draft?.categoryTags || []).join(', ');
  const initialHtml = contentVal ? markdownToHtml(contentVal) : '';

  return `<!DOCTYPE html>
<html lang="${isEn ? 'en' : 'pt-BR'}">
<head>
  <script src="/js/consent.js"></script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-T4CBHKWHH6"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-T4CBHKWHH6');</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${isEn ? 'Write Article • Pyxie Hyperfokus' : 'Escrever Hiperfoco • Pyxie Hyperfokus'}</title>
  <meta name="robots" content="noindex, follow">
  <link rel="icon" type="image/png" href="/assets/pyxie/sticker/sticker_smile.png">
  <style>
    ${sharedCss}
    .editor-layout {
      display: grid;
      grid-template-columns: 1fr;
      gap: 1.5rem;
    }
    @media (min-width: 1024px) {
      .editor-layout { grid-template-columns: 1fr 1fr; }
    }
    .editor-panel {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 1.5rem;
      padding: 1.5rem;
    }
    .form-group { margin-bottom: 1rem; }
    .form-label { display: block; font-size: 0.8rem; font-weight: 700; color: var(--text-muted); margin-bottom: 0.35rem; }
    .form-input {
      width: 100%;
      padding: 0.75rem 1rem;
      border-radius: 0.85rem;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: #fff;
      font-size: 0.95rem;
      transition: all 0.2s;
    }
    .form-input:focus { outline: none; border-color: var(--accent-pink); box-shadow: 0 0 12px rgba(230, 0, 103, 0.3); }
    .textarea-md {
      width: 100%;
      min-height: 480px;
      padding: 1rem;
      border-radius: 1rem;
      background: rgba(0, 0, 0, 0.3);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: #fff;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.9rem;
      line-height: 1.6;
      resize: vertical;
    }
    .textarea-md:focus { outline: none; border-color: var(--accent-pink); }
    .preview-pane {
      background: rgba(0, 0, 0, 0.2);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 1rem;
      padding: 1.5rem;
      max-height: 600px;
      overflow-y: auto;
    }
    .editorial-standard-banner {
      background: rgba(230, 0, 103, 0.1);
      border: 1px solid rgba(230, 0, 103, 0.3);
      border-radius: 1rem;
      padding: 1rem 1.25rem;
      font-size: 0.85rem;
      color: #fbcfe8;
      margin-bottom: 1.5rem;
    }
    .github-tool {
      background: rgba(255, 255, 255, 0.03);
      border: 1px dashed rgba(255, 255, 255, 0.2);
      border-radius: 1rem;
      padding: 1rem;
      margin-bottom: 1.25rem;
    }
  </style>
  ${SITE_CHROME_ASSETS}
</head>
<body>
  <header class="site-header">
    <div class="header-inner">
      <a href="/meu-perfil${isEn ? '?lang=en' : ''}" class="brand">
        <img src="/assets/pyxie/sticker/sticker_smile.png" alt="Pyxie Mascot" width="34" height="34" />
        <span><span class="hf-brand-prefix">Pyxie </span><span style="color:var(--accent-pink);">Editor</span></span>
      </a>
      <div class="nav-actions">
        <a href="/meu-perfil${isEn ? '?lang=en' : ''}" class="btn btn-outline" style="font-size:0.8rem;">
          ← ${isEn ? 'Back to Profile' : 'Voltar ao Perfil'}
        </a>
        <button id="btn-save-draft" class="btn btn-outline" style="font-size:0.8rem;">
          💾 ${isEn ? 'Save Draft' : 'Salvar Rascunho'}
        </button>
        <button id="btn-submit-review" class="btn btn-pink" style="font-size:0.8rem;">
          🚀 ${isEn ? 'Submit for Review' : 'Enviar para Moderação'}
        </button>
      </div>
    </div>
  </header>

  <main class="main-container">
    <h1 style="font-size:1.8rem; font-weight:900; margin-bottom:1rem; color:#fff;">
      ${isEn ? 'Write Your Authentic Hyperfocus' : 'Escreva seu Hiperfoco Autoral'}
    </h1>

    <div class="editorial-standard-banner">
      🛡️ <b>${isEn ? 'Editorial Quality Standard:' : 'Padrão Editorial Hyperfokus:'}</b>
      ${isEn
        ? 'Pyxie Hyperfokus celebrates deep research, real perspectives, and thoughtful community writing. Every piece goes through editorial review.'
        : 'O Pyxie Hyperfokus valoriza pesquisa aprofundada, repertório crítico e escrita cuidadosa. Todo texto passa por curadoria editorial antes da publicação.'}
    </div>

    <div class="editor-layout">
      <!-- Coluna da Esquerda: Formulário e Markdown -->
      <div class="editor-panel">
        <div class="form-group">
          <label class="form-label" for="inp-title">${isEn ? 'Article Title' : 'Título do Artigo'}</label>
          <input type="text" id="inp-title" class="form-input" value="${escapeHtml(titleVal)}" placeholder="${isEn ? 'E.g., Complete Guide to Backyard Astronomy' : 'Ex: Guia Completo de Astronomia Amadora'}" />
        </div>

        <div class="form-group">
          <label class="form-label" for="inp-tags">${isEn ? 'Tags / Categories (comma separated)' : 'Tags / Categorias (separadas por vírgula)'}</label>
          <input type="text" id="inp-tags" class="form-input" value="${escapeHtml(tagsVal)}" placeholder="ciência, espaço, hobbies" />
        </div>

        <!-- Ferramenta de Importação do GitHub -->
        <div class="github-tool">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.4rem;">
            <label class="form-label" style="margin-bottom:0; color:#c084fc;">
              🐙 ${isEn ? 'Import Snippet from GitHub' : 'Importar Trecho de Código do GitHub'}
            </label>
            <span style="font-size:0.75rem; color:var(--text-muted);">github.com/.../blob/...#L10-L30</span>
          </div>
          <div style="display:flex; gap:0.5rem;">
            <input type="text" id="inp-github-url" class="form-input" placeholder="https://github.com/owner/repo/blob/main/file.js#L1-L20" style="font-size:0.8rem;" />
            <button type="button" id="btn-import-github" class="btn btn-outline" style="font-size:0.75rem; white-space:nowrap;">
              ${isEn ? 'Import' : 'Importar'}
            </button>
          </div>
        </div>

        <div class="form-group">
          <span class="form-label" id="lbl-content">${isEn ? 'Your article' : 'Seu artigo'}</span>
          <div id="pyx-editor" aria-labelledby="lbl-content"></div>
          <noscript><textarea id="inp-markdown-ns" class="textarea-md" disabled>${escapeHtml(contentVal)}</textarea></noscript>
          <textarea id="inp-markdown" class="textarea-md" hidden aria-hidden="true">${escapeHtml(contentVal)}</textarea>
        </div>
      </div>

      <!-- Coluna da Direita: dicas de escrita -->
      <aside class="editor-panel" aria-labelledby="tips-title">
        <h2 id="tips-title" style="font-size:1.1rem; font-weight:800; color:#fff; margin-bottom:0.75rem;">💡 ${isEn ? 'Before you submit' : 'Antes de enviar'}</h2>
        <ul style="display:flex; flex-direction:column; gap:0.6rem; font-size:0.9rem; color:var(--text-muted); padding-left:1.1rem;">
          <li>${isEn ? 'Use <strong>Heading</strong> and <strong>Subheading</strong> to split the text; it helps people (and Google) read it.' : 'Use <strong>Título</strong> e <strong>Subtítulo</strong> para dividir o texto; ajuda quem lê (e o Google).'}</li>
          <li>${isEn ? 'Link the source of every fact or number you cite.' : 'Coloque link para a fonte de cada fato ou número que citar.'}</li>
          <li>${isEn ? 'Code from GitHub: use the GitHub button in the toolbar.' : 'Código do GitHub: use o botão do GitHub na barra do editor.'}</li>
          <li>${isEn ? 'Original writing, thoughtfully edited with clear sources.' : 'Texto autoral, bem revisado e com fontes claras.'} <a href="/hyperfokus/termos-e-regras${isEn ? '?lang=en' : ''}">${isEn ? 'Rules' : 'Regras'}</a></li>
          <li>${isEn ? 'Save often. Drafts stay private in your account until you submit them.' : 'Salve sempre. O rascunho fica só na sua conta até você enviar.'}</li>
        </ul>
      </aside>
    </div>
  </main>

  <script src="/js/pyxie-editor.js?v=3"></script>
  <script>
    let activeDraftId = '${draft ? draft.id : ''}';

    const inpTitle = document.getElementById('inp-title');
    const inpMarkdown = document.getElementById('inp-markdown');
    let editor = null;
    function currentMarkdown() {
      return editor ? editor.getMarkdown() : inpMarkdown.value;
    }
    window.PyxieEditor.mount(document.getElementById('pyx-editor'), {
      lang: '${isEn ? 'en' : 'pt'}',
      html: ${JSON.stringify(initialHtml).replace(/</g, '\\u003c')},
      label: '${isEn ? 'Your article' : 'Seu artigo'}',
      onGithub: () => document.getElementById('inp-github-url').focus(),
    }).then((ed) => { editor = ed; }).catch(() => {
      inpMarkdown.hidden = false;
      inpMarkdown.removeAttribute('aria-hidden');
    });

    // Importador de código do GitHub
    document.getElementById('btn-import-github').addEventListener('click', async () => {
      const url = document.getElementById('inp-github-url').value.trim();
      if (!url) return alert('${isEn ? 'Please paste a valid GitHub blob URL' : 'Cole uma URL válida do GitHub'}');

      const btn = document.getElementById('btn-import-github');
      btn.innerText = 'Importando...';

      try {
        const res = await fetch('/api/hyperfokus/github-snippet', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url })
        });
        const data = await res.json();
        if (data.success && data.snippet) {
          if (editor) {
            editor.insertCode('// ' + data.snippet.originalUrl + '\\n' + data.snippet.snippetCode, data.snippet.language);
          } else {
            inpMarkdown.value += '\\n\\n' + data.snippet.markdownSnippet + '\\n\\n';
          }
          alert('${isEn ? 'Code snippet successfully imported!' : 'Trecho de código importado com sucesso!'}');
          document.getElementById('inp-github-url').value = '';
        } else {
          alert(data.error || 'Erro ao importar código do GitHub');
        }
      } catch (err) {
        alert('Erro ao conectar ao GitHub.');
      } finally {
        btn.innerText = '${isEn ? 'Import' : 'Importar'}';
      }
    });

    // Salvar Rascunho
    async function saveDraft() {
      const title = inpTitle.value.trim();
      const contentMarkdown = currentMarkdown();
      const categoryTags = document.getElementById('inp-tags').value.split(',').map(s => s.trim()).filter(Boolean);
      const coverImage = '';

      const btn = document.getElementById('btn-save-draft');
      btn.innerText = 'Salvando...';

      try {
        let res;
        if (activeDraftId) {
          res = await fetch('/api/hyperfokus/web-drafts/' + activeDraftId, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title, contentMarkdown, categoryTags, coverImage })
          });
        } else {
          res = await fetch('/api/hyperfokus/web-drafts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title, contentMarkdown, categoryTags, coverImage })
          });
        }
        const data = await res.json();
        if (data.success && data.draft) {
          activeDraftId = data.draft.id;
          btn.innerText = '✓ Rascunho Salvo!';
          setTimeout(() => { btn.innerText = '💾 ${isEn ? 'Save Draft' : 'Salvar Rascunho'}'; }, 2000);
          return data.draft;
        } else {
          alert(data.error || 'Erro ao salvar rascunho.');
        }
      } catch (_) {
        alert('Erro ao salvar.');
      } finally {
        btn.innerText = '💾 ${isEn ? 'Save Draft' : 'Salvar Rascunho'}';
      }
    }

    document.getElementById('btn-save-draft').addEventListener('click', saveDraft);

    // Enviar para Moderação
    document.getElementById('btn-submit-review').addEventListener('click', async () => {
      const draft = await saveDraft();
      if (!draft || !activeDraftId) return;

      if (!confirm('${isEn ? 'Submit this article to the editorial moderation queue?' : 'Enviar este artigo para a fila de moderação editorial?'}')) {
        return;
      }

      const btn = document.getElementById('btn-submit-review');
      btn.innerText = 'Enviando...';

      try {
        const res = await fetch('/api/hyperfokus/web-drafts/' + activeDraftId + '/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        });
        const data = await res.json();
        if (data.success) {
          alert(data.message || 'Artigo enviado com sucesso!');
          window.location.href = '/meu-perfil';
        } else {
          alert(data.error || 'Erro ao submeter artigo.');
        }
      } catch (_) {
        alert('Erro de submissão.');
      } finally {
        btn.innerText = '🚀 ${isEn ? 'Submit for Review' : 'Enviar para Moderação'}';
      }
    });
  </script>
</body>
</html>`;
}




/**
 * Página pública de autor (/hyperfokus/autor/:userId): quem é, quantos artigos e a lista deles.
 */
function renderAuthorPage({ author, articles = [], lang = 'pt', user = null } = {}) {
  const isEn = lang === 'en';
  const q = isEn ? '?lang=en' : '';
  const seo = buildAuthorSeo({ author, articleCount: author.articleCount, lang });
  const name = author.globalName || author.username;
  const avatar = author.cachedAvatarWebp || '/assets/pyxie/sticker/sticker_smile.png';
  const isSelf = Boolean(user && user.discordUserId && user.discordUserId === author.userId);

  const cardsHtml = articles.map((art) => {
    const role = (art.authors || []).find((a) => a.userId === author.userId)?.role;
    const excerpt = extractExcerpt(art, 140);
    return `
      <article class="card-editorial">
        <a href="/hyperfokus/${encodeURIComponent(art.slug)}${q}" class="card-cover-wrap" tabindex="-1" aria-hidden="true">
          <img src="${escapeHtml(relCoverPath(art))}" alt="${escapeHtml(art.title)}" width="1200" height="675" loading="lazy" decoding="async" />
        </a>
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap; margin-bottom:0.65rem;">
          ${(art.categoryTags || []).slice(0, 2).map((tg) => `<a href="/hyperfokus/categoria/${encodeURIComponent(tg)}${q}" class="tag-pill">#${escapeHtml(tg)}</a>`).join('')}
          ${role === 'COLLABORATOR' ? `<span class="tag-pill">${isEn ? 'co-author' : 'coautoria'}</span>` : ''}
        </div>
        <h2 class="card-title"><a href="/hyperfokus/${encodeURIComponent(art.slug)}${q}">${escapeHtml(art.title)}</a></h2>
        ${excerpt ? `<p class="card-excerpt">${escapeHtml(excerpt)}</p>` : ''}
        <div class="card-meta">
          <span>${formatDate(art.publishedAt || art.createdAt, lang)} • ⏳ ${art.readingTimeMinutes || 2} min</span>
          <span style="margin-left:auto;">❤️ ${Number(art.likesCount || 0)}</span>
        </div>
      </article>`;
  }).join('');

  return `<!DOCTYPE html>
<html lang="${isEn ? 'en' : 'pt-BR'}">
<head>
  <script src="/js/consent.js"></script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-T4CBHKWHH6"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-T4CBHKWHH6');</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(seo.title)}</title>
  <meta name="description" content="${escapeHtml(seo.description)}">
  <link rel="canonical" href="${escapeHtml(seo.canonical)}">
  ${seo.hreflangs.map((h) => `<link rel="alternate" hreflang="${h.lang}" href="${escapeHtml(h.href)}">`).join('\n  ')}
  <meta name="robots" content="index, follow, max-image-preview:large">
  <meta name="pinterest-rich-pin" content="true">
  <meta property="og:title" content="${escapeHtml(seo.title)}">
  <meta property="og:description" content="${escapeHtml(seo.description)}">
  <meta property="og:url" content="${escapeHtml(seo.canonical)}">
  <meta property="og:image" content="${escapeHtml(seo.coverImage)}">
  <meta property="og:type" content="profile">
  <meta name="twitter:card" content="summary">
  <script type="application/ld+json">${JSON.stringify(seo.jsonLd).replace(/</g, '\\u003c')}</script>
  <style>${getSharedStyles()}</style>
  ${SITE_CHROME_ASSETS}
</head>
<body>
  ${renderSiteHeader({ lang, user, path: `/hyperfokus/autor/${encodeURIComponent(author.userId)}` })}
  <main class="main-container">
    <section class="card" style="padding:1.75rem; margin-bottom:2rem; display:flex; flex-wrap:wrap; align-items:center; gap:1.25rem;">
      <img src="${escapeHtml(avatar)}" alt="${isEn ? 'Profile picture of' : 'Foto de perfil de'} ${escapeHtml(name)}" width="88" height="88" style="border-radius:50%; border:3px solid var(--accent-pink); object-fit:cover;" />
      <div style="flex:1; min-width:220px;">
        <h1 style="font-size:clamp(1.6rem, 4vw, 2.2rem); font-weight:900; color:#fff;">${escapeHtml(name)}</h1>
        ${author.globalName && author.globalName !== author.username ? `<p style="color:var(--text-muted);">@${escapeHtml(author.username)}</p>` : ''}
        <p style="color:var(--text-muted); margin-top:0.5rem;">
          📝 <strong style="color:#fff;">${author.articleCount}</strong> ${isEn ? (author.articleCount === 1 ? 'article' : 'articles') : (author.articleCount === 1 ? 'artigo publicado' : 'artigos publicados')}
          &nbsp;•&nbsp; ❤️ <strong style="color:#fff;">${author.likes}</strong> ${isEn ? 'likes received' : 'curtidas recebidas'}
        </p>
      </div>
      ${isSelf ? `<a href="/meu-perfil${q}" class="btn btn-outline">${isEn ? 'Manage my articles' : 'Gerenciar meus artigos'}</a>` : ''}
    </section>
    <h2 style="font-size:1.5rem; font-weight:900; color:#fff; margin-bottom:1rem;">${isEn ? `Articles by ${escapeHtml(name)}` : `Artigos de ${escapeHtml(name)}`}</h2>
    <div class="bento-grid">${cardsHtml}</div>
  </main>
  ${renderFooter({ lang })}
</body>
</html>`;
}

/**
 * Boas-vindas depois do primeiro login com Discord (/boas-vindas): o que a Pyxie faz e a oferta de
 * adicioná-la à conta ou a um servidor. Recusar é um clique e não esconde nada do site.
 */
function renderWelcomePage({ account, next = '/meu-perfil', lang = 'pt' } = {}) {
  const isEn = lang === 'en';
  const name = escapeHtml(account?.displayName || (isEn ? 'newcomer' : 'novata(o)'));
  const icon = (file) => `/assets/pyxie/emojis/${file}`;
  // Resumo em etiquetas curtas, com as figurinhas da Pyxie e do Astaroth (não emojis do sistema).
  const features = isEn
    ? [['pyxie_potion_book.png', 'Tarot'], ['custom_coin.png', 'Economy & careers'], ['pyxie_ring.png', 'Marriage & home'], ['pyxie_golden_cat_doll.png', 'Games & quiz'], ['pyxie_defending_with_pet.png', 'Moderation']]
    : [['pyxie_potion_book.png', 'Tarot'], ['custom_coin.png', 'Economia e carreiras'], ['pyxie_ring.png', 'Casamento e casa'], ['pyxie_golden_cat_doll.png', 'Jogos e quiz'], ['pyxie_defending_with_pet.png', 'Moderação']];
  const featuresHtml = features.map(([file, label]) => `
        <li class="pyx-chip"><img src="${icon(file)}" alt="" width="26" height="26" loading="lazy" />${label}</li>`).join('');
  const nextHref = escapeHtml(next);

  return `<!DOCTYPE html>
<html lang="${isEn ? 'en' : 'pt-BR'}">
<head>
  <script src="/js/consent.js"></script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-T4CBHKWHH6"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-T4CBHKWHH6');</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${isEn ? 'Welcome • Pyxie' : 'Boas-vindas • Pyxie'}</title>
  <meta name="robots" content="noindex, nofollow">
  <style>
    ${getSharedStyles()}
    .pyx-chip { display:inline-flex; align-items:center; gap:0.4rem; padding:0.3rem 0.75rem 0.3rem 0.35rem; border-radius:999px; background:rgba(139,92,246,0.12); border:1px solid rgba(139,92,246,0.3); color:#ece8f6; font-size:0.85rem; font-weight:700; }
    .pyx-chip img { object-fit:contain; }
    .pyx-option { display:flex; gap:0.9rem; align-items:center; padding:1rem 1.1rem; border-radius:1rem; text-decoration:none; background:var(--card-bg); border:1px solid var(--card-border); transition:border-color .15s, transform .15s; }
    .pyx-option:hover, .pyx-option:focus-visible { border-color:var(--accent-pink); transform:translateY(-2px); outline:none; }
    .pyx-option img { flex:none; object-fit:contain; }
    @media (prefers-reduced-motion: reduce) { .pyx-option { transition:none; } .pyx-option:hover { transform:none; } }
  </style>
  ${SITE_CHROME_ASSETS}
</head>
<body>
  <main class="main-container" style="max-width:680px;">
    <section style="text-align:center; margin:1.5rem 0 1.25rem;">
      <img src="${icon('pyxie_smile_sticker.png')}" alt="${isEn ? 'Pyxie smiling' : 'Pyxie sorrindo'}" width="88" height="88" style="margin:0 auto 0.75rem; object-fit:contain;" />
      <h1 style="font-size:clamp(1.6rem, 4.5vw, 2.2rem); font-weight:900; color:#fff;">${isEn ? `Your account is ready, ${name}!` : `Sua conta está pronta, ${name}!`}</h1>
      <p style="color:var(--text-muted); margin-top:0.5rem; font-style:italic;">
        ${isEn
          ? '“Hmpf. Fine, since you\'re here: I also live on Discord. Want to take me along? Just this once!”'
          : '“Hmpf. Tá, já que você chegou: eu também moro no Discord. Quer me levar junto? Só dessa vez, viu?”'}
      </p>
      <ul aria-label="${isEn ? 'What Pyxie does on Discord' : 'O que a Pyxie faz no Discord'}" style="list-style:none; display:flex; flex-wrap:wrap; justify-content:center; gap:0.45rem; margin-top:1rem;">${featuresHtml}
      </ul>
    </section>

    <div style="display:grid; gap:0.65rem; margin-bottom:1rem;">
      <a href="/install?ref=signup" target="_blank" rel="noopener" class="pyx-option">
        <img src="${icon('pyxie_pose_pressing_button.png')}" alt="" width="52" height="52" />
        <span><strong style="color:#fff;">${isEn ? 'Add to my account' : 'Adicionar à minha conta'}</strong><br>
        <span style="color:var(--text-muted); font-size:0.87rem;">${isEn ? 'Her commands in any server, group or DM. No admin needed.' : 'Os comandos dela em qualquer servidor, grupo ou DM. Não precisa ser admin.'}</span></span>
      </a>
      <a href="/invite?ref=signup" target="_blank" rel="noopener" class="pyx-option">
        <img src="${icon('pyxie_victory_with_astaroth_pet.png')}" alt="" width="52" height="52" />
        <span><strong style="color:#fff;">${isEn ? 'Add to a server' : 'Adicionar a um servidor'}</strong><br>
        <span style="color:var(--text-muted); font-size:0.87rem;">${isEn ? 'For the whole community. You need permission to manage the server.' : 'Para a comunidade toda. Precisa poder gerenciar o servidor.'}</span></span>
      </a>
    </div>
    <p style="color:var(--text-muted); font-size:0.8rem; text-align:center; margin-bottom:1.25rem;">${isEn ? 'Discord opens in a new tab and asks you to confirm. You can also do it later.' : 'O Discord abre em outra aba e pede sua confirmação. Dá para fazer depois também.'}</p>

    <div style="display:flex; justify-content:center;">
      <a href="${nextHref}" class="btn btn-outline" style="min-width:220px; justify-content:center;">${isEn ? 'Not now, continue' : 'Agora não, continuar'} →</a>
    </div>
  </main>
</body>
</html>`;
}

/**
 * Formulário de divulgação no site (/meu-perfil/divulgar). Os campos vêm do mesmo esquema do /py-parceria
 * (src/modules/partnerships/formSchemas.js), e o envio cai na mesma fila da staff.
 */
function renderPartnerFormPage({ account, schemas = {}, lang = 'pt' } = {}) {
  const isEn = lang === 'en';
  const q = isEn ? '?lang=en' : '';
  const L = (pair) => escapeHtml((pair && (pair[lang] || pair.pt)) || '');
  // Só o que a tela precisa (rótulos no idioma da página e se o campo é curto ou parágrafo).
  const clientSchemas = Object.fromEntries(Object.entries(schemas).map(([key, s]) => [key, {
    label: (s.label && (s.label[lang] || s.label.pt)) || key,
    emoji: s.emoji || '🤝',
    fields: s.fields.map((f) => ({
      id: f.id,
      long: f.style === 2,
      label: ((f.label && (f.label[lang] || f.label.pt)) || f.id).replace(/:$/, ''),
      placeholder: (f.placeholder && (f.placeholder[lang] || f.placeholder.pt)) || '',
    })),
  }]));
  const options = Object.entries(clientSchemas)
    .map(([key, s]) => `<option value="${escapeHtml(key)}">${escapeHtml(s.emoji)} ${escapeHtml(s.label)}</option>`).join('');

  return `<!DOCTYPE html>
<html lang="${isEn ? 'en' : 'pt-BR'}">
<head>
  <script src="/js/consent.js"></script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-T4CBHKWHH6"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-T4CBHKWHH6');</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${isEn ? 'Promote your project • Pyxie' : 'Divulgar meu projeto • Pyxie'}</title>
  <meta name="robots" content="noindex, nofollow">
  <style>
    ${getSharedStyles()}
    .pf-wrap { max-width: 720px; margin: 0 auto; }
    .pf-field { display: flex; flex-direction: column; gap: 0.35rem; margin-bottom: 1rem; }
    .pf-field label { font-weight: 700; color: #fff; font-size: 0.9rem; }
    .pf-field small { color: var(--text-muted); font-size: 0.78rem; }
    .pf-input { width: 100%; background: #0b0614; border: 1px solid var(--card-border); border-radius: 0.75rem; padding: 0.7rem 0.85rem; color: #fff; font: inherit; font-size: 0.92rem; }
    .pf-input:focus { outline: none; border-color: var(--accent-violet, #8b5cf6); box-shadow: 0 0 0 3px rgba(139,92,246,0.25); }
    textarea.pf-input { min-height: 110px; resize: vertical; }
    .pf-error { display: none; background: rgba(239,68,68,0.12); border: 1px solid rgba(239,68,68,0.4); color: #fecaca; border-radius: 0.75rem; padding: 0.75rem 1rem; margin-bottom: 1rem; }
  </style>
  ${SITE_CHROME_ASSETS}
</head>
<body>
  ${renderSiteHeader({ lang, user: account, path: '/meu-perfil/divulgar' })}
  <main class="main-container pf-wrap">
    <h1 style="font-size:clamp(1.6rem, 4vw, 2.1rem); font-weight:900; color:#fff;">${isEn ? 'Promote your project' : 'Divulgar meu projeto'}</h1>
    <p style="color:var(--text-muted); margin:0.4rem 0 1.5rem;">
      ${isEn
        ? 'Fill it in once. The staff reviews it and, if approved, your card shows up on the <a href="/parcerias?lang=en">Partnerships wall</a> and in My profile, where you can edit it or bump it every 24 h.'
        : 'Preencha uma vez. A staff revisa e, se aprovar, seu cartão aparece no <a href="/parcerias">mural de Parcerias</a> e em Meu perfil, onde você pode editar ou dar bump a cada 24 h.'}
    </p>

    <div id="pf-error" class="pf-error" role="alert"></div>

    <form id="pf-form" class="card" style="padding:1.5rem;" novalidate>
      <div class="pf-field">
        <label for="pf-category">${isEn ? 'What do you want to promote?' : 'O que você quer divulgar?'}</label>
        <select id="pf-category" class="pf-input" required>
          <option value="" disabled selected>${isEn ? 'Choose a category' : 'Escolha uma categoria'}</option>
          ${options}
        </select>
        <small>${isEn ? 'Discord servers: you can also promote them from the panel, with Pyxie in the server.' : 'Servidores do Discord: também dá para divulgar pelo painel, com a Pyxie no servidor.'}</small>
      </div>

      <div id="pf-dynamic"></div>

      <div id="pf-common" hidden>
        <div class="pf-field">
          <label for="pf-image">${isEn ? 'Card image (link)' : 'Imagem do cartão (link)'}</label>
          <input id="pf-image" class="pf-input" type="url" inputmode="url" placeholder="https://..." required />
          <small>${isEn ? 'A banner or logo. Paste an https:// image link.' : 'Um banner ou logo. Cole um link de imagem com https://.'}</small>
        </div>
        <div class="pf-field">
          <label for="pf-desc">${isEn ? 'Public description' : 'Descrição pública'}</label>
          <textarea id="pf-desc" class="pf-input" maxlength="1000" required placeholder="${isEn ? 'What people will read on your card.' : 'O que as pessoas vão ler no seu cartão.'}"></textarea>
        </div>
        <label style="display:flex; gap:0.6rem; align-items:flex-start; color:var(--text-muted); font-size:0.88rem; margin-bottom:1.25rem;">
          <input id="pf-terms" type="checkbox" required style="margin-top:0.2rem;" />
          <span>${isEn ? 'The information is true and the project is mine or I represent it.' : 'As informações são verdadeiras e o projeto é meu ou eu o represento.'}</span>
        </label>
        <button type="submit" id="pf-submit" class="btn btn-pink" style="width:100%; justify-content:center;">${isEn ? 'Send for review' : 'Enviar para análise'}</button>
      </div>
    </form>
    <p style="text-align:center; margin-top:1rem; font-size:0.85rem;">
      <a href="/meu-perfil${q}#divulgacoes">← ${isEn ? 'Back to my profile' : 'Voltar para Meu perfil'}</a>
    </p>
  </main>

  <script>
    const SCHEMAS = ${JSON.stringify(clientSchemas).replace(/</g, '\\u003c')};
    const LANG = '${isEn ? 'en' : 'pt'}';
    const ERRORS = {
      missing_field: '${isEn ? 'Please fill in every field.' : 'Preencha todos os campos.'}',
      invalid_url: '${isEn ? 'Links must start with https://' : 'Os links precisam começar com https://'}',
      too_many_pending: '${isEn ? 'You already have 3 requests under review. Wait for an answer first.' : 'Você já tem 3 pedidos em análise. Espere a resposta antes de enviar outro.'}',
      not_authenticated: '${isEn ? 'Your session ended. Sign in again.' : 'Sua sessão acabou. Entre de novo.'}',
      generic: '${isEn ? 'Something went wrong. Try again.' : 'Algo deu errado. Tente de novo.'}',
    };
    const el = (id) => document.getElementById(id);
    function esc(v) { return String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c])); }
    function showError(code) { const box = el('pf-error'); box.textContent = ERRORS[code] || ERRORS.generic; box.style.display = 'block'; box.scrollIntoView({ block: 'center' }); }

    el('pf-category').addEventListener('change', (e) => {
      const schema = SCHEMAS[e.target.value];
      el('pf-dynamic').innerHTML = schema ? schema.fields.map((f) => (
        '<div class="pf-field"><label for="pf-' + esc(f.id) + '">' + esc(f.label) + '</label>' +
        (f.long
          ? '<textarea id="pf-' + esc(f.id) + '" data-field="' + esc(f.id) + '" class="pf-input" maxlength="1000" required placeholder="' + esc(f.placeholder) + '"></textarea>'
          : '<input id="pf-' + esc(f.id) + '" data-field="' + esc(f.id) + '" class="pf-input" maxlength="300" required ' + (f.id === 'access_link' ? 'type="url" inputmode="url" ' : '') + 'placeholder="' + esc(f.placeholder) + '" />') +
        '</div>'
      )).join('') : '';
      el('pf-common').hidden = !schema;
    });

    el('pf-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      el('pf-error').style.display = 'none';
      if (!el('pf-terms').checked) return showError('missing_field');
      const answers = {};
      document.querySelectorAll('[data-field]').forEach((input) => { answers[input.dataset.field] = input.value.trim(); });
      const btn = el('pf-submit');
      btn.disabled = true;
      try {
        const res = await fetch('/api/user/partnerships', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ categoryKey: el('pf-category').value, answers, imageUrl: el('pf-image').value.trim(), publicDesc: el('pf-desc').value.trim(), lang: LANG }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          btn.disabled = false;
          if (data.field) { const bad = el('pf-' + (data.field === 'imageUrl' ? 'image' : data.field === 'publicDesc' ? 'desc' : data.field)); if (bad) bad.focus(); }
          return showError(data.error);
        }
        location.href = '/meu-perfil?' + (LANG === 'en' ? 'lang=en&' : '') + 'sent=1#divulgacoes';
      } catch (_) {
        btn.disabled = false;
        showError('generic');
      }
    });
  </script>
</body>
</html>`;
}

/**
 * Portão do editor (/meu-perfil/escrever): o Hyperfokus é o blog da Cringelândia,
 * então só quem está no servidor escreve. Ler continua aberto a todos.
 */
function renderWriterGatePage({ reason = 'not_member', lang = 'pt' } = {}) {
  const isEn = lang === 'en';
  const q = isEn ? '?lang=en' : '';
  const next = encodeURIComponent(`/meu-perfil/escrever${q}`);
  const copy = {
    discord_not_linked: {
      sticker: 'worried',
      title: isEn ? 'Sign in with Discord to write' : 'Entre com o Discord para escrever',
      text: isEn
        ? 'Hyperfokus is the Cringelândia blog: only server members write here. Sign in with Discord so I can check, okay? It takes a second.'
        : 'O Hyperfokus é o blog da Cringelândia: aqui só escreve quem é do servidor. Entre com o Discord para eu conferir, tá? É rapidinho.',
      actions: [[`/auth/discord?next=${next}`, isEn ? 'Sign in with Discord' : 'Entrar com Discord', 'btn-pink']],
    },
    not_member: {
      sticker: 'sad',
      title: isEn ? 'Writing is for Cringelândia members' : 'Escrever é para quem está na Cringelândia',
      text: isEn
        ? 'I looked and didn\'t find you on the server. Join Cringelândia first, then come back here. I\'ll wait. Not because I care, it\'s just my job.'
        : 'Procurei e não achei você no servidor. Entra na Cringelândia primeiro e volta aqui. Eu espero. Não é carinho, é meu trabalho.',
      actions: [
        ['/discord?ref=blog', isEn ? 'Join Cringelândia' : 'Entrar na Cringelândia', 'btn-pink'],
        [`/meu-perfil/escrever${q}`, isEn ? 'I joined, check again' : 'Já entrei, conferir de novo', 'btn-outline'],
      ],
    },
    membership_unavailable: {
      sticker: 'worried',
      title: isEn ? 'I couldn\'t check right now' : 'Não consegui conferir agora',
      text: isEn
        ? 'I need to ask the server if you\'re a member, and it didn\'t answer. Try again in a few minutes. Your drafts are safe.'
        : 'Preciso perguntar ao servidor se você é membro, e ele não respondeu. Tenta de novo em alguns minutos. Seus rascunhos estão guardados.',
      actions: [[`/meu-perfil/escrever${q}`, isEn ? 'Try again' : 'Tentar de novo', 'btn-pink']],
    },
  };
  const c = copy[reason] || copy.not_member;
  const actions = c.actions
    .map(([href, label, cls]) => `<a href="${escapeHtml(href)}" class="btn ${cls}" style="justify-content:center; min-width:220px;">${escapeHtml(label)}</a>`)
    .join('\n        ');

  return `<!DOCTYPE html>
<html lang="${isEn ? 'en' : 'pt-BR'}">
<head>
  <script src="/js/consent.js"></script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-T4CBHKWHH6"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-T4CBHKWHH6');</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${isEn ? 'Write on Hyperfokus' : 'Escrever no Hyperfokus'} • Cringelândia</title>
  <meta name="robots" content="noindex, nofollow">
  <style>${getSharedStyles()}</style>
  ${SITE_CHROME_ASSETS}
</head>
<body>
  ${renderSiteHeader({ lang, path: '/meu-perfil/escrever' })}
  <main class="main-container" style="max-width:640px; text-align:center; padding-top:2.5rem;">
    <img src="/assets/brand/stickers/${c.sticker}.webp" alt="${isEn ? 'Pyxie, the Cringelândia mascot' : 'Pyxie, mascote da Cringelândia'}" width="120" height="120" style="margin:0 auto 1rem; object-fit:contain;" />
    <h1 style="font-size:clamp(1.5rem, 4.5vw, 2rem); font-weight:900; color:#fff;">${escapeHtml(c.title)}</h1>
    <p style="color:var(--text-muted); margin:0.75rem auto 1.5rem; max-width:52ch; line-height:1.6;">${escapeHtml(c.text)}</p>
    <div style="display:flex; flex-wrap:wrap; gap:0.6rem; justify-content:center;">
        ${actions}
    </div>
    <p style="margin-top:1.5rem;"><a href="/hyperfokus${q}" style="color:var(--accent-pink);">${isEn ? 'Keep reading the blog' : 'Continuar lendo o blog'}</a></p>
  </main>
</body>
</html>`;
}

module.exports = {
  renderWriterGatePage,
  renderPartnerFormPage,
  renderWelcomePage,
  renderAuthorPage,
  renderSiteHeader,
  renderHomePage,
  renderArticlePage,
  renderStaticInfoPage,
  renderLoginPage,
  renderRegisterPage,
  renderProfilePage,
  renderWebEditorPage,
  formatDate,
};


