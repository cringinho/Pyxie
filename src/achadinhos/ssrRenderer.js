/**
 * Renderizador SSR / Prerender completo do portal "Achadinhos da Pyxie" (/achadinhos).
 * Estética dark-kawaii (#141416, #8B5CF6, #E60067) inspirada no Hyperfokus,
 * 100% desacoplada de articleStore e otimizada para Google Discover + Anti-AdBlock.
 */
const { renderFooter } = require('../utils/siteChrome');
const { markdownToHtml } = require('../modules/hyperfokus/markdown');

const BASE_URL_DEFAULT = 'https://pyxie.com.br';

function getBaseUrl() {
  return String(process.env.PUBLIC_BASE_URL || BASE_URL_DEFAULT).replace(/\/+$/, '');
}

function escapeHtml(str = '') {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function safeJsonLd(obj) {
  return JSON.stringify(obj).replace(/<\//g, '<\\/');
}

function formatPriceBr(val) {
  const n = Number(val || 0);
  return `R$ ${n.toFixed(2).replace('.', ',')}`;
}

function formatDateBr(iso) {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      dateStyle: 'medium',
    }).format(new Date(iso));
  } catch (_) {
    return String(iso).slice(0, 10);
  }
}

function getSharedStyles() {
  return `
    :root {
      --ach-bg: #141416;
      --ach-surface: #1C1C21;
      --ach-surface-2: #24242C;
      --ach-border: rgba(139, 92, 246, 0.24);
      --ach-purple: #8B5CF6;
      --ach-pink: #E60067;
      --ach-text: #F8FAFC;
      --ach-muted: #94A3B8;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      background: radial-gradient(circle at 12% 0%, rgba(139,92,246,0.14), transparent 36%),
                  radial-gradient(circle at 90% 12%, rgba(230,0,103,0.12), transparent 32%),
                  var(--ach-bg);
      color: var(--ach-text);
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      line-height: 1.65;
      overflow-x: clip;
    }
    a { color: #F472B6; text-decoration: none; transition: color 0.18s ease, transform 0.18s ease; }
    a:hover { color: #FFFFFF; }
    .ach-header {
      position: sticky; top: 0; z-index: 90;
      background: rgba(20, 20, 22, 0.9);
      backdrop-filter: blur(18px);
      border-bottom: 1px solid var(--ach-border);
      padding: 0.85rem 1.25rem;
    }
    .ach-header-inner {
      max-width: 1180px; margin: 0 auto;
      display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap;
    }
    .ach-brand { display: flex; align-items: center; gap: 0.65rem; font-weight: 800; font-size: 1.05rem; color: #FFF; }
    .ach-brand-pill {
      background: linear-gradient(135deg, var(--ach-pink), var(--ach-purple));
      color: #FFF; font-size: 0.72rem; font-weight: 800; padding: 0.18rem 0.55rem; border-radius: 999px;
      letter-spacing: 0.04em; text-transform: uppercase;
    }
    .ach-nav { display: flex; align-items: center; gap: 0.85rem; flex-wrap: wrap; font-size: 0.88rem; font-weight: 600; }
    .ach-nav a { color: var(--ach-muted); padding: 0.32rem 0.65rem; border-radius: 999px; }
    .ach-nav a:hover { color: #FFF; background: rgba(139,92,246,0.16); }
    .ach-wrap { max-width: 1180px; margin: 0 auto; padding: 1.75rem 1.25rem 3.5rem; }
    .ach-hero {
      background: linear-gradient(145deg, rgba(139,92,246,0.14), rgba(230,0,103,0.10));
      border: 1px solid var(--ach-border);
      border-radius: 24px; padding: 1.8rem; margin-bottom: 1.75rem;
      display: flex; flex-direction: column; gap: 0.95rem;
    }
    .ach-eyebrow {
      display: inline-flex; align-items: center; gap: 0.45rem; align-self: flex-start;
      font-size: 0.78rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em;
      color: #DDD6FE; background: rgba(139,92,246,0.18); border: 1px solid rgba(139,92,246,0.45);
      padding: 0.3rem 0.75rem; border-radius: 999px;
    }
    .ach-h1 { font-size: clamp(1.6rem, 3.2vw, 2.35rem); font-weight: 800; line-height: 1.2; color: #FFF; }
    .ach-sub { color: #CBD5E1; max-width: 78ch; font-size: 0.98rem; }
    .ach-actions-row { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center; margin-top: 0.25rem; }
    .ach-btn-primary {
      display: inline-flex; align-items: center; justify-content: center; gap: 0.45rem;
      background: linear-gradient(135deg, var(--ach-pink), #BE185D);
      color: #FFF !important; font-weight: 800; font-size: 0.92rem;
      padding: 0.72rem 1.25rem; border-radius: 14px; border: none; cursor: pointer;
      box-shadow: 0 8px 24px rgba(230, 0, 103, 0.28);
    }
    .ach-btn-primary:hover { transform: translateY(-1px); filter: brightness(1.06); }
    .ach-btn-secondary {
      display: inline-flex; align-items: center; justify-content: center; gap: 0.45rem;
      background: rgba(139, 92, 246, 0.16); color: #EDE9FE !important;
      border: 1px solid rgba(139, 92, 246, 0.45); font-weight: 700; font-size: 0.88rem;
      padding: 0.65rem 1.05rem; border-radius: 12px; cursor: pointer;
    }
    .ach-btn-secondary:hover { background: rgba(139, 92, 246, 0.28); }
    .ach-filters {
      display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: center; justify-content: space-between;
      margin-bottom: 1.4rem; background: var(--ach-surface); padding: 0.95rem 1.1rem;
      border-radius: 18px; border: 1px solid var(--ach-border);
    }
    .ach-chip-list { display: flex; flex-wrap: wrap; gap: 0.45rem; }
    .ach-chip {
      padding: 0.4rem 0.82rem; border-radius: 999px; font-size: 0.83rem; font-weight: 700;
      background: var(--ach-surface-2); color: #CBD5E1; border: 1px solid rgba(255,255,255,0.08);
    }
    .ach-chip.is-active, .ach-chip:hover {
      background: rgba(230, 0, 103, 0.18); color: #FFF; border-color: var(--ach-pink);
    }
    .ach-search-form { display: flex; gap: 0.45rem; flex: 1 1 240px; max-width: 340px; }
    .ach-search-input {
      width: 100%; background: #141416; border: 1px solid rgba(139,92,246,0.35); color: #FFF;
      border-radius: 10px; padding: 0.5rem 0.8rem; font-size: 0.88rem;
    }
    .ach-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(275px, 1fr)); gap: 1.2rem; }
    .ach-card {
      background: var(--ach-surface); border: 1px solid var(--ach-border); border-radius: 20px;
      overflow: hidden; display: flex; flex-direction: column; transition: transform 0.2s, border-color 0.2s;
    }
    .ach-card:hover { transform: translateY(-3px); border-color: var(--ach-pink); }
    .ach-card-img-wrap { position: relative; aspect-ratio: 16 / 9; background: #0E0E11; overflow: hidden; }
    .ach-card-img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .ach-badge-stack { position: absolute; top: 10px; left: 10px; display: flex; flex-wrap: wrap; gap: 6px; }
    .ach-badge {
      font-size: 0.72rem; font-weight: 800; padding: 0.22rem 0.55rem; border-radius: 999px; color: #FFF;
      background: var(--ach-pink);
    }
    .ach-badge.is-purple { background: var(--ach-purple); }
    .ach-badge.is-drop { background: #10B981; color: #052E16; }
    .ach-card-body { padding: 1.05rem; display: flex; flex-direction: column; gap: 0.65rem; flex: 1; }
    .ach-card-cat { font-size: 0.74rem; text-transform: uppercase; letter-spacing: 0.05em; color: #C4B5FD; font-weight: 800; }
    .ach-card-title { font-size: 1.04rem; font-weight: 800; line-height: 1.35; color: #FFF; }
    .ach-card-price-row { display: flex; align-items: baseline; gap: 0.55rem; margin-top: auto; padding-top: 0.35rem; }
    .ach-price-now { font-size: 1.25rem; font-weight: 900; color: #F472B6; }
    .ach-price-old { font-size: 0.82rem; color: var(--ach-muted); text-decoration: line-through; }
    .ach-card-actions { display: grid; grid-template-columns: 1fr auto; gap: 0.5rem; margin-top: 0.35rem; }
    .ach-article-wrap { max-width: 880px; margin: 0 auto; }
    .ach-breadcrumb { font-size: 0.83rem; color: var(--ach-muted); margin-bottom: 1rem; display: flex; flex-wrap: wrap; gap: 0.4rem; }
    .ach-cover-figure {
      margin: 1.25rem 0; border-radius: 22px; overflow: hidden; border: 1px solid var(--ach-border);
      background: #0F0F13;
    }
    .ach-cover-figure img { width: 100%; height: auto; display: block; aspect-ratio: 16/9; object-fit: cover; }
    .ach-offer-box {
      background: linear-gradient(135deg, rgba(230,0,103,0.14), rgba(139,92,246,0.14));
      border: 1px solid rgba(230,0,103,0.45); border-radius: 20px; padding: 1.25rem;
      margin: 1.25rem 0; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem;
    }
    .ach-prose {
      background: var(--ach-surface); border: 1px solid var(--ach-border); border-radius: 20px;
      padding: 1.5rem; margin-bottom: 1.4rem;
    }
    .ach-prose h2, .article-h2 { font-size: 1.35rem; font-weight: 800; color: #F5D0FE; margin: 1.3rem 0 0.6rem; }
    .ach-prose h3, .article-h3 { font-size: 1.1rem; font-weight: 700; color: #DDD6FE; margin: 1rem 0 0.45rem; }
    .ach-prose p, .article-p { color: #E2E8F0; margin-bottom: 0.9rem; }
    .ach-prose ul, .article-ul { padding-left: 1.25rem; margin-bottom: 0.9rem; color: #E2E8F0; }
    .ach-prose li, .article-li { margin-bottom: 0.35rem; }
    .ach-pros-cons { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1rem; margin: 1.25rem 0; }
    .ach-box-pro, .ach-box-con {
      background: var(--ach-surface); border-radius: 18px; padding: 1.15rem; border: 1px solid var(--ach-border);
    }
    .ach-box-pro { border-color: rgba(16, 185, 129, 0.45); }
    .ach-box-con { border-color: rgba(244, 63, 94, 0.45); }
    .ach-box-pro h2, .ach-box-con h2 { font-size: 1.05rem; margin-bottom: 0.65rem; }
    .ach-cmp-table-wrap { overflow-x: auto; margin: 1.35rem 0; border-radius: 18px; border: 1px solid var(--ach-border); background: var(--ach-surface); }
    .ach-cmp-table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
    .ach-cmp-table th, .ach-cmp-table td { padding: 0.8rem 0.95rem; text-align: left; border-bottom: 1px solid rgba(255,255,255,0.08); }
    .ach-cmp-table th { color: #DDD6FE; font-weight: 800; background: rgba(139,92,246,0.12); }
    .ach-faq-item { background: var(--ach-surface); border: 1px solid var(--ach-border); border-radius: 14px; padding: 1rem 1.15rem; margin-bottom: 0.75rem; }
    .ach-faq-q { font-weight: 800; color: #FFF; margin-bottom: 0.35rem; }
    .ach-video-box { background: var(--ach-surface); border: 1px solid var(--ach-border); border-radius: 18px; padding: 1.15rem; margin: 1.35rem 0; }
    .ach-video-frame { width: 100%; aspect-ratio: 16 / 9; border: 0; border-radius: 12px; margin-top: 0.65rem; background: #000; }
    .ach-floating-cta {
      position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%) translateY(120%);
      z-index: 95; background: rgba(28, 28, 33, 0.96); backdrop-filter: blur(14px);
      border: 1px solid var(--ach-pink); border-radius: 16px; padding: 0.65rem 1rem;
      display: flex; align-items: center; gap: 0.9rem; box-shadow: 0 14px 36px rgba(0,0,0,0.6);
      transition: transform 0.25s ease; max-width: calc(100vw - 24px);
    }
    .ach-floating-cta.is-visible { transform: translateX(-50%) translateY(0); }
    .ach-disclosure {
      margin-top: 2rem; padding: 1rem 1.2rem; border-radius: 14px;
      background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08);
      font-size: 0.84rem; color: var(--ach-muted);
    }
    .ach-push-box {
      display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0.5rem;
      background: rgba(139,92,246,0.12); border: 1px solid rgba(139,92,246,0.35);
      padding: 0.5rem 0.75rem; border-radius: 14px;
    }
    .ach-push-select {
      background: #141416; color: #F8FAFC; border: 1px solid rgba(139,92,246,0.45);
      border-radius: 8px; padding: 0.35rem 0.55rem; font-size: 0.82rem;
    }
    .ach-push-status { font-size: 0.8rem; color: #C4B5FD; }
  `;
}

function renderPushAndRssControls(baseUrl) {
  return `
    <div class="ach-push-box" id="ach-push-widget">
      <select class="ach-push-select" id="ach-push-pref" aria-label="Preferência de alertas">
        <option value="all">Todas as promoções</option>
        <option value="under20">Só abaixo de R$ 20</option>
      </select>
      <button type="button" class="ach-btn-secondary" id="ach-push-btn">Receber alertas de promoções</button>
      <a class="ach-btn-secondary" href="${escapeHtml(baseUrl)}/achadinhos/rss.xml" rel="alternate" type="application/rss+xml">Seguir via RSS</a>
      <span class="ach-push-status" id="ach-push-status" aria-live="polite"></span>
    </div>
  `;
}

function renderClientScript(postSlug = '') {
  return `<script>
  (function() {
    var postSlug = ${JSON.stringify(postSlug || '')};
    if (postSlug) {
      try {
        fetch('/api/achadinhos/telemetry', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ postSlug: postSlug, eventType: 'pageview', referrer: document.referrer || '' }),
          keepalive: true
        }).catch(function(){});
      } catch(_) {}

      var sentDepths = {};
      var floating = document.getElementById('ach-floating-cta');
      window.addEventListener('scroll', function() {
        var docH = document.documentElement.scrollHeight - window.innerHeight;
        if (docH <= 0) return;
        var pct = (window.scrollY / docH) * 100;
        if (floating) {
          if (pct >= 60) floating.classList.add('is-visible');
          else floating.classList.remove('is-visible');
        }
        [25, 50, 75, 100].forEach(function(mark) {
          if (pct >= mark && !sentDepths[mark]) {
            sentDepths[mark] = true;
            fetch('/api/achadinhos/telemetry', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ postSlug: postSlug, eventType: 'scroll_depth_' + mark, referrer: document.referrer || '' }),
              keepalive: true
            }).catch(function(){});
          }
        });
      }, { passive: true });
    }

    var pushBtn = document.getElementById('ach-push-btn');
    var pushStatus = document.getElementById('ach-push-status');
    var pushPref = document.getElementById('ach-push-pref');
    function urlBase64ToUint8Array(base64String) {
      var padding = '='.repeat((4 - base64String.length % 4) % 4);
      var base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
      var rawData = atob(base64);
      var outputArray = new Uint8Array(rawData.length);
      for (var i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
      return outputArray;
    }
    if (pushBtn && 'serviceWorker' in navigator && 'PushManager' in window) {
      pushBtn.addEventListener('click', async function() {
        try {
          pushStatus.textContent = 'Ativando alertas...';
          var perm = await Notification.requestPermission();
          if (perm !== 'granted') {
            pushStatus.textContent = 'Permissão negada no navegador (use RSS).';
            return;
          }
          var reg = await navigator.serviceWorker.register('/achadinhos-sw.js', { scope: '/' });
          await navigator.serviceWorker.ready;
          var keyRes = await fetch('/api/achadinhos/push-public-key');
          var keyJson = await keyRes.json();
          var sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(keyJson.publicKey)
          });
          var pref = pushPref ? pushPref.value : 'all';
          await fetch('/api/achadinhos/push-subscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ subscription: sub, preference: pref })
          });
          pushStatus.textContent = 'Alertas ativados!';
        } catch (err) {
          pushStatus.textContent = 'Não foi possível ativar neste navegador.';
        }
      });
    } else if (pushBtn) {
      pushBtn.style.display = 'none';
    }
  })();
  </script>`;
}

function renderShell({ title, description, canonicalUrl, ogImage, jsonLdList = [], bodyHtml, postSlug = '' }) {
  const baseUrl = getBaseUrl();
  const safeOgImage = ogImage || `${baseUrl}/assets/logo.png`;
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <link rel="alternate" type="application/rss+xml" title="Achadinhos da Pyxie" href="${escapeHtml(baseUrl)}/achadinhos/rss.xml" />
  <meta property="og:type" content="${postSlug ? 'article' : 'website'}" />
  <meta property="og:site_name" content="Achadinhos da Pyxie" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:image" content="${escapeHtml(safeOgImage)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <meta name="twitter:image" content="${escapeHtml(safeOgImage)}" />
  <link rel="stylesheet" href="/css/fonts.css" />
  <link rel="stylesheet" href="/css/site-chrome.css?v=2" />
  <script src="/js/site-chrome.js?v=2" defer></script>
  <style>${getSharedStyles()}</style>
  ${jsonLdList.map((obj) => `<script type="application/ld+json">${safeJsonLd(obj)}</script>`).join('\n  ')}
</head>
<body>
  <header class="ach-header">
    <div class="ach-header-inner">
      <a href="/achadinhos" class="ach-brand">
        <span>Achadinhos da Pyxie</span>
        <span class="ach-brand-pill">Shopee Verificado</span>
      </a>
      <nav class="ach-nav" aria-label="Navegação Achadinhos">
        <a href="/achadinhos">Vitrine</a>
        <a href="/achadinhos?tier=under20">Abaixo de R$ 20</a>
        <a href="/achadinhos?promo=1">Em Promoção</a>
        <a href="/achadinhos?sort=clicks">Mais Clicados</a>
        <a href="/">Pyxie</a>
      </nav>
    </div>
  </header>
  <main class="ach-wrap">
    ${bodyHtml}
    <aside class="ach-disclosure">
      <strong>Transparência Editorial &amp; Afiliados:</strong> Este portal utiliza curadoria automatizada com verificação periódica de links e participa do Programa de Afiliados da Shopee. Ao clicar nos links desta página, podemos receber uma comissão sem custo adicional no preço final do produto.
    </aside>
  </main>
  ${renderFooter({ lang: 'pt' })}
  ${renderClientScript(postSlug)}
</body>
</html>`;
}

function renderProductCard(post) {
  const imgSrc = post.thumbPath || post.coverPath || '/assets/logo.png';
  const showOld = post.originalPrice > post.currentPrice;
  return `
  <article class="ach-card">
    <a href="/achadinhos/${escapeHtml(post.slug)}" class="ach-card-img-wrap">
      <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(post.name)}" class="ach-card-img" loading="lazy" width="480" height="270" />
      <div class="ach-badge-stack">
        ${post.priceDropBadge ? '<span class="ach-badge is-drop">QUEDA DE PREÇO</span>' : ''}
        ${post.discountPercent >= 15 ? `<span class="ach-badge">-${Math.round(post.discountPercent)}% OFF</span>` : ''}
        ${post.tier === 'micro_impulse' ? '<span class="ach-badge is-purple">Até R$ 20</span>' : ''}
      </div>
    </a>
    <div class="ach-card-body">
      <a href="/achadinhos/categoria/${escapeHtml(post.categorySlug)}" class="ach-card-cat">${escapeHtml(post.category)}</a>
      <a href="/achadinhos/${escapeHtml(post.slug)}" class="ach-card-title">${escapeHtml(post.editorialTitleH1)}</a>
      <div class="ach-card-price-row">
        <span class="ach-price-now">${escapeHtml(formatPriceBr(post.currentPrice))}</span>
        ${showOld ? `<span class="ach-price-old">${escapeHtml(formatPriceBr(post.originalPrice))}</span>` : ''}
      </div>
      <div class="ach-card-actions">
        <a href="/go/achado/${post.id}?post=${encodeURIComponent(post.slug)}" target="_blank" rel="sponsored noopener noreferrer" class="ach-btn-primary">Ver oferta na Shopee</a>
        <a href="/achadinhos/${escapeHtml(post.slug)}" class="ach-btn-secondary">Análise</a>
      </div>
    </div>
  </article>`;
}

function renderVitrinePage({
  posts = [],
  categories = [],
  archiveMonths = [],
  filters = {},
  seasonalEvent = null,
  totalCount = 0,
}) {
  const baseUrl = getBaseUrl();
  const canonicalUrl = `${baseUrl}/achadinhos`;
  const title = 'Achadinhos da Pyxie | Curadoria Shopee com Prós, Contras e Links Verificados';
  const description = 'Achadinhos da Shopee com análise prática, comparativos reais, histórico de preço e ofertas abaixo de R$ 20 verificadas automaticamente.';

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Pyxie', item: `${baseUrl}/` },
      { '@type': 'ListItem', position: 2, name: 'Achadinhos da Pyxie', item: canonicalUrl },
    ],
  };

  const itemListLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Achadinhos da Pyxie',
    numberOfItems: posts.length,
    itemListElement: posts.slice(0, 12).map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: `${baseUrl}/achadinhos/${p.slug}`,
      name: p.editorialTitleH1,
    })),
  };

  const evBanner = seasonalEvent?.name ? escapeHtml(seasonalEvent.name) : 'Ofertas do Dia & Micro-Impulso';

  const bodyHtml = `
    <section class="ach-hero">
      <span class="ach-eyebrow">Radar Sazonal: ${evBanner}</span>
      <h1 class="ach-h1">Achadinhos da Pyxie: Reviews Práticos &amp; Ofertas Verificadas na Shopee</h1>
      <p class="ach-sub">Análises diretas com prós, limitações reais, comparativos e achados abaixo de R$ 20. Links checados contra páginas quebradas para você não perder tempo.</p>
      <div class="ach-actions-row">
        ${renderPushAndRssControls(baseUrl)}
      </div>
    </section>

    <section class="ach-filters" aria-label="Filtros da vitrine">
      <div class="ach-chip-list">
        <a href="/achadinhos" class="ach-chip ${!filters.promo && !filters.tier && !filters.sort ? 'is-active' : ''}">Mais Recentes (${totalCount})</a>
        <a href="/achadinhos?promo=1" class="ach-chip ${filters.promo ? 'is-active' : ''}">Em Promoção</a>
        <a href="/achadinhos?tier=under20" class="ach-chip ${filters.tier === 'under20' ? 'is-active' : ''}">Abaixo de R$ 20</a>
        <a href="/achadinhos?sort=clicks" class="ach-chip ${filters.sort === 'clicks' ? 'is-active' : ''}">Mais Clicados</a>
        ${categories
          .slice(0, 8)
          .map(
            (c) =>
              `<a href="/achadinhos/categoria/${escapeHtml(c.slug)}" class="ach-chip ${filters.categorySlug === c.slug ? 'is-active' : ''}">${escapeHtml(c.name)} (${c.count})</a>`
          )
          .join('')}
      </div>
      <form class="ach-search-form" method="get" action="/achadinhos">
        <input class="ach-search-input" type="search" name="q" value="${escapeHtml(filters.q || '')}" placeholder="Buscar produto, marca ou categoria..." aria-label="Buscar achadinhos" />
        <button type="submit" class="ach-btn-secondary">Buscar</button>
      </form>
    </section>

    <section class="ach-grid" aria-label="Lista de achadinhos">
      ${
        posts.length > 0
          ? posts.map(renderProductCard).join('')
          : '<div class="ach-prose"><p>Nenhum achadinho publicado ainda para este filtro. Novos produtos verificados entram automaticamente aqui.</p></div>'
      }
    </section>

    ${
      archiveMonths.length > 0
        ? `<section class="ach-prose" style="margin-top:1.75rem;">
            <h2>Arquivo por Mês/Ano</h2>
            <div class="ach-chip-list" style="margin-top:0.65rem;">
              ${archiveMonths
                .map((m) => `<a href="/achadinhos?month=${escapeHtml(m.month)}" class="ach-chip">${escapeHtml(m.month)} (${m.count})</a>`)
                .join('')}
            </div>
          </section>`
        : ''
    }
  `;

  return renderShell({
    title,
    description,
    canonicalUrl,
    ogImage: posts[0]?.ogPath ? `${baseUrl}${posts[0].ogPath}` : `${baseUrl}/assets/logo.png`,
    jsonLdList: [breadcrumbLd, itemListLd],
    bodyHtml,
  });
}

function renderCategoryPage({ category, posts = [], categories = [], seasonalEvent = null }) {
  const baseUrl = getBaseUrl();
  const canonicalUrl = `${baseUrl}/achadinhos/categoria/${category.slug}`;
  const title = `${category.name}: Melhores Achadinhos Verificados | Achadinhos da Pyxie`;
  const description = `Seleção curada de ${category.name} na Shopee com análise de custo-benefício, prós, contras e links ativos verificados.`;

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Pyxie', item: `${baseUrl}/` },
      { '@type': 'ListItem', position: 2, name: 'Achadinhos da Pyxie', item: `${baseUrl}/achadinhos` },
      { '@type': 'ListItem', position: 3, name: category.name, item: canonicalUrl },
    ],
  };

  const bodyHtml = `
    <nav class="ach-breadcrumb" aria-label="Breadcrumb">
      <a href="/">Pyxie</a> / <a href="/achadinhos">Achadinhos</a> / <span>${escapeHtml(category.name)}</span>
    </nav>
    <section class="ach-hero">
      <span class="ach-eyebrow">${escapeHtml(seasonalEvent?.name || 'Pilar de Categoria')}</span>
      <h1 class="ach-h1">Melhores Achadinhos de ${escapeHtml(category.name)} na Shopee</h1>
      <p class="ach-sub">Comparativos e reviews práticos da categoria ${escapeHtml(category.name)} com foco em durabilidade, entrega e preço real.</p>
      <div class="ach-actions-row">${renderPushAndRssControls(baseUrl)}</div>
    </section>
    <div class="ach-chip-list" style="margin-bottom:1.25rem;">
      <a href="/achadinhos" class="ach-chip">Todos</a>
      ${categories
        .map(
          (c) =>
            `<a href="/achadinhos/categoria/${escapeHtml(c.slug)}" class="ach-chip ${c.slug === category.slug ? 'is-active' : ''}">${escapeHtml(c.name)} (${c.count})</a>`
        )
        .join('')}
    </div>
    <section class="ach-grid">
      ${posts.map(renderProductCard).join('')}
    </section>
  `;

  return renderShell({
    title,
    description,
    canonicalUrl,
    ogImage: posts[0]?.ogPath ? `${baseUrl}${posts[0].ogPath}` : `${baseUrl}/assets/logo.png`,
    jsonLdList: [breadcrumbLd],
    bodyHtml,
  });
}

function renderReviewPage({ post, comparisons = [], relatedPosts = [], microImpulsePosts = [] }) {
  const baseUrl = getBaseUrl();
  const canonicalUrl = `${baseUrl}/achadinhos/${post.slug}`;
  const title = `${post.seoTitle} | Achadinhos da Pyxie`;
  const goUrl = `/go/achado/${post.id}?post=${encodeURIComponent(post.slug)}`;
  const ogImg = post.ogPath ? `${baseUrl}${post.ogPath}` : `${baseUrl}${post.coverPath || '/assets/logo.png'}`;
  const coverSrc = post.coverPath || '/assets/logo.png';

  const productLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: post.name,
    image: [post.coverPath ? `${baseUrl}${post.coverPath}` : ogImg],
    description: post.metaDescription,
    brand: post.brand ? { '@type': 'Brand', name: post.brand } : undefined,
    offers: {
      '@type': 'Offer',
      url: `${baseUrl}${goUrl}`,
      priceCurrency: 'BRL',
      price: Number(post.currentPrice).toFixed(2),
      availability: 'https://schema.org/InStock',
    },
  };

  const reviewLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.editorialTitleH1,
    description: post.metaDescription,
    image: [post.coverPath ? `${baseUrl}${post.coverPath}` : ogImg],
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    author: { '@type': 'Organization', name: 'Curadoria Achadinhos da Pyxie' },
    publisher: { '@type': 'Organization', name: 'Pyxie', url: baseUrl },
  };

  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: (post.faq || []).map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer },
    })),
  };

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Pyxie', item: `${baseUrl}/` },
      { '@type': 'ListItem', position: 2, name: 'Achadinhos da Pyxie', item: `${baseUrl}/achadinhos` },
      { '@type': 'ListItem', position: 3, name: post.category, item: `${baseUrl}/achadinhos/categoria/${post.categorySlug}` },
      { '@type': 'ListItem', position: 4, name: post.editorialTitleH1, item: canonicalUrl },
    ],
  };

  const analysisHtml = markdownToHtml(post.technicalAnalysisMarkdown || '');

  const videoBlock = post.video && post.video.url
    ? post.video.embedUrl
      ? `<section class="ach-video-box" aria-label="Vídeo relacionado">
          <h2>Vídeo demonstrando o produto na prática</h2>
          <p class="ach-sub">Créditos ao criador: <strong>${escapeHtml(post.video.creatorName || 'Criador original')}</strong> • <a href="${escapeHtml(post.video.url)}" target="_blank" rel="noopener noreferrer">Abrir vídeo original</a></p>
          <iframe class="ach-video-frame" src="${escapeHtml(post.video.embedUrl)}" title="${escapeHtml(post.video.title || post.name)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
        </section>`
      : `<section class="ach-video-box" aria-label="Vídeo relacionado">
          <h2>Demonstração em vídeo</h2>
          <p class="ach-sub">Criador: <strong>${escapeHtml(post.video.creatorName || 'Criador original')}</strong> — <a href="${escapeHtml(post.video.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(post.video.title || 'Assistir no TikTok')}</a></p>
        </section>`
    : '';

  const comparisonBlock =
    comparisons.length > 0
      ? `<section class="ach-cmp-table-wrap" aria-label="Tabela comparativa">
          <table class="ach-cmp-table">
            <thead>
              <tr>
                <th>Alternativa comparada</th>
                <th>Preço</th>
                <th>Ponto forte</th>
                <th>Ponto de atenção</th>
                <th>Link</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>${escapeHtml(post.name)}</strong> (Principal)</td>
                <td>${escapeHtml(formatPriceBr(post.currentPrice))}</td>
                <td>${escapeHtml(post.pros?.[0] || 'Melhor equilíbrio geral')}</td>
                <td>${escapeHtml(post.cons?.[0] || 'Conferir variação na loja')}</td>
                <td><a href="${escapeHtml(goUrl)}" target="_blank" rel="sponsored noopener noreferrer" class="ach-btn-secondary">Ver oferta</a></td>
              </tr>
              ${comparisons
                .map(
                  (c) => `
              <tr>
                <td>${escapeHtml(c.name)}</td>
                <td>${escapeHtml(formatPriceBr(c.price))}</td>
                <td>${escapeHtml(c.highlight)}</td>
                <td>${escapeHtml(c.drawback)}</td>
                <td><a href="/go/achado/cmp-${c.id}?post=${encodeURIComponent(post.slug)}" target="_blank" rel="sponsored noopener noreferrer" class="ach-btn-secondary">Ver opção</a></td>
              </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </section>`
      : '';

  const bodyHtml = `
    <div class="ach-article-wrap">
      <nav class="ach-breadcrumb" aria-label="Breadcrumb">
        <a href="/">Pyxie</a> / <a href="/achadinhos">Achadinhos</a> / <a href="/achadinhos/categoria/${escapeHtml(post.categorySlug)}">${escapeHtml(post.category)}</a> / <span>${escapeHtml(post.name)}</span>
      </nav>

      <header class="ach-hero">
        <div class="ach-badge-stack" style="position:static;">
          <a href="/achadinhos/categoria/${escapeHtml(post.categorySlug)}" class="ach-eyebrow">${escapeHtml(post.category)}</a>
          ${post.priceDropBadge ? '<span class="ach-badge is-drop">QUEDA DE PREÇO</span>' : ''}
          ${post.discountPercent >= 15 ? `<span class="ach-badge">-${Math.round(post.discountPercent)}% OFF</span>` : ''}
          ${post.tier === 'micro_impulse' ? '<span class="ach-badge is-purple">Micro-Impulso ≤ R$ 20</span>' : ''}
        </div>
        <h1 class="ach-h1">${escapeHtml(post.editorialTitleH1)}</h1>
        <p class="ach-sub">${escapeHtml(post.hookIntro)}</p>
        <p style="font-size:0.82rem; color:var(--ach-muted);">Atualizado em ${escapeHtml(formatDateBr(post.updatedAt))} • ${post.seasonalEvent ? `Foco: ${escapeHtml(post.seasonalEvent)}` : 'Curadoria Verificada Shopee'}</p>
      </header>

      <figure class="ach-cover-figure">
        <img src="${escapeHtml(coverSrc)}" alt="${escapeHtml(post.editorialTitleH1)}" width="1200" height="675" />
      </figure>

      <section class="ach-offer-box" aria-label="Oferta verificada">
        <div>
          <div style="font-size:0.8rem; color:#DDD6FE; font-weight:700;">${escapeHtml(post.name)}</div>
          <div class="ach-card-price-row">
            <span class="ach-price-now" style="font-size:1.65rem;">${escapeHtml(formatPriceBr(post.currentPrice))}</span>
            ${post.originalPrice > post.currentPrice ? `<span class="ach-price-old">${escapeHtml(formatPriceBr(post.originalPrice))}</span>` : ''}
          </div>
        </div>
        <a href="${escapeHtml(goUrl)}" target="_blank" rel="sponsored noopener noreferrer" class="ach-btn-primary">Conferir preço atual na Shopee</a>
      </section>

      <section class="ach-pros-cons">
        <div class="ach-box-pro">
          <h2>Pontos Positivos Reais</h2>
          <ul class="article-ul">${(post.pros || []).map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
        </div>
        <div class="ach-box-con">
          <h2>Pontos Negativos &amp; Limitações</h2>
          <ul class="article-ul">${(post.cons || []).map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
        </div>
      </section>

      <article class="ach-prose">
        ${analysisHtml}
        ${post.whoShouldBuy ? `<h2>Para quem vale a pena comprar</h2><p>${escapeHtml(post.whoShouldBuy)}</p>` : ''}
        ${post.whoShouldSkip ? `<h2>Quando NÃO vale a pena</h2><p>${escapeHtml(post.whoShouldSkip)}</p>` : ''}
        ${post.verdict ? `<h2>Veredito Final</h2><p>${escapeHtml(post.verdict)}</p>` : ''}
      </article>

      ${comparisonBlock}
      ${videoBlock}

      <section style="margin:1.5rem 0;">
        <h2 class="article-h2">Perguntas Frequentes (FAQ)</h2>
        ${(post.faq || [])
          .map(
            (f) => `
          <div class="ach-faq-item">
            <div class="ach-faq-q">${escapeHtml(f.question)}</div>
            <p style="color:#CBD5E1;">${escapeHtml(f.answer)}</p>
          </div>`
          )
          .join('')}
      </section>

      <section class="ach-hero" style="margin:1.5rem 0;">
        <h2 style="font-size:1.2rem; color:#FFF;">Quer receber alertas quando surgir promoção nova?</h2>
        ${renderPushAndRssControls(baseUrl)}
      </section>

      ${
        relatedPosts.length > 0
          ? `<section style="margin-top:2rem;">
              <h2 class="article-h2">Reviews relacionados em ${escapeHtml(post.category)}</h2>
              <div class="ach-grid">${relatedPosts.slice(0, 3).map(renderProductCard).join('')}</div>
            </section>`
          : ''
      }

      ${
        microImpulsePosts.length > 0
          ? `<section style="margin-top:2rem;">
              <h2 class="article-h2">Achadinhos abaixo de R$ 20</h2>
              <div class="ach-grid">${microImpulsePosts.map(renderProductCard).join('')}</div>
            </section>`
          : ''
      }
    </div>

    <div class="ach-floating-cta" id="ach-floating-cta">
      <div style="font-size:0.86rem; font-weight:800; color:#FFF;">${escapeHtml(post.name.slice(0, 38))} • <span style="color:#F472B6;">${escapeHtml(formatPriceBr(post.currentPrice))}</span></div>
      <a href="${escapeHtml(goUrl)}" target="_blank" rel="sponsored noopener noreferrer" class="ach-btn-primary" style="padding:0.5rem 0.95rem; font-size:0.84rem;">Ver na Shopee</a>
    </div>
  `;

  return renderShell({
    title,
    description: post.metaDescription,
    canonicalUrl,
    ogImage: ogImg,
    jsonLdList: [productLd, reviewLd, faqLd, breadcrumbLd],
    bodyHtml,
    postSlug: post.slug,
  });
}

module.exports = {
  renderVitrinePage,
  renderCategoryPage,
  renderReviewPage,
  getBaseUrl,
};
