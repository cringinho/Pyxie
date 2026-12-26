/**
 * Renderizador SSR / Prerender completo do portal "Achadinhos da Pyxie" (/achadinhos).
 * Design editorial + comunidade (Pelando/Slickdeals/Wirecutter), zero menção a IA/automação,
 * JSON-LD E-E-A-T completo (Review + positiveNotes/negativeNotes), carrossel sazonal,
 * compartilhamento visível e tabela 100% responsiva no mobile.
 */
const { renderFooter } = require('../utils/siteChrome');
const { markdownToHtml } = require('../modules/hyperfokus/markdown');
const { COLLECTIONS, collectionPath, categoriaForPost } = require('./collections');

/** Atributos do link de saída lidos pelo evento GA4 click_achadinho_shopee (public/js/achadinhos-track.js). */
function trackAttrs(post, origem) {
  return `data-achadinho="1" data-item-name="${escapeHtml(post.name)}" data-categoria="${escapeHtml(categoriaForPost(post))}" data-origem="${escapeHtml(origem)}"`;
}

const BASE_URL_DEFAULT = 'https://pyxie.com.br';

// Overrides de snippet (Pulso Diário SEO): título/meta para reviews em página 1 com CTR baixo,
// casando a pergunta que o GSC mostra ("é boa?") em vez do genérico "vale a pena?".
const REVIEW_SEO_OVERRIDES = {
  'garrafa-termica-watersy-500ml-vale-a-pena': {
    title: 'Garrafa Watersy 500ml É Boa? Teste Real na Shopee | Pyxie',
    description: 'A garrafa térmica Watersy 500ml é boa e segura o gelo mesmo? Confira nossa avaliação sincera de vedação, prós, contras e link verificado na Shopee.',
  },
  'fone-bluetooth-inova-fon-12967-vale-a-pena': {
    title: 'Fones Inova São Bons? Review FON-12967 na Shopee | Pyxie',
    description: 'Quer saber se os fones de ouvido Inova são bons? Testamos o Bluetooth FON-12967 da Shopee: som, bateria, conforto, prós, contras e oferta verificada.',
  },
  'choker-gotica-argola-corrente-vale-a-pena': {
    title: 'Choker Gótica Argola e Corrente Vale a Pena? Review | Pyxie',
    description: 'A choker gótica com argola e corrente da Shopee vale a pena? Veja acabamento, conforto, prós, contras e oferta verificada nos Achadinhos da Pyxie.',
  },
  'vela-led-eletronica-efeito-chama-vale-a-pena': {
    title: 'Vela LED Efeito Chama da Shopee Vale a Pena? Review | Pyxie',
    description: 'A vela LED eletrônica com efeito chama da Shopee parece real? Veja duração da bateria, segurança, prós, contras e oferta verificada na Pyxie.',
  },
  // Pulso SEO 23/12/2026: Tech estreou no Top 5 (smartwatch pos. 5,0; controle pos. 4,25).
  'smartwatch-x9-pro-45mm-vale-a-pena': {
    title: 'Smartwatch X9 Pro 45mm É Bom? Review na Shopee | Pyxie',
    description: 'O smartwatch X9 Pro 45mm é bom mesmo? Nota 4,8 e 50 mil+ vendidos na Shopee: veja bateria, queixas reais e o GPS e NFC que faltam na descrição.',
  },
  'controle-bluetooth-ipega-pg-9021-vale-a-pena': {
    title: 'Controle Ipega PG-9021 É Bom? Review Bluetooth | Pyxie',
    description: 'O controle Bluetooth Ipega PG-9021 é bom para celular e PC? Nota 4,8 em loja oficial na Shopee: ficha, queixas, comparativo e oferta verificada.',
  },
};

// Malha cruzada dos reviews líderes de impressões (Pulso SEO 20/12/2026, ampliada
// em 23/12/2026 com os Tech que estrearam no Top 5): cada um linka os demais no
// card "Veja também nos Achadinhos" — smartwatch e controle interligados com
// fone Inova e caixa de som Inova Go 4.
const LEADER_REVIEW_SLUGS = [
  'fone-bluetooth-inova-fon-12967-vale-a-pena',
  'garrafa-termica-watersy-500ml-vale-a-pena',
  'caixa-de-som-inova-go-4-vale-a-pena',
  'smartwatch-x9-pro-45mm-vale-a-pena',
  'controle-bluetooth-ipega-pg-9021-vale-a-pena',
];


/**
 * Nota editorial da Pyxie (0-5), derivada de forma transparente do balanco
 * pros x contras publicado na propria pagina. NAO e a nota da Shopee:
 * agregar avaliacao de outro site no schema viola a diretriz do Google
 * ("Don't aggregate reviews or ratings from other websites"). A nota e
 * exibida visivelmente no veredito e espelhada em reviewRating - sem ela,
 * o Review nao e elegivel a estrela no resultado (reviewRating e obrigatorio).
 */
function editorialScore(post) {
  const pros = (post.pros || []).length;
  const cons = (post.cons || []).length;
  if (!pros && !cons) return null;
  // Balanço ponderado: proporção de prós no total publicado (não só a
  // diferença) + custo-benefício pelo desconto real, com teto de 60% para
  // desconto inflado de vitrine não virar nota. Sinais só do que a própria
  // página publica; nota de compradores nunca entra na nossa nota.
  const ratio = pros / (pros + cons);
  const discount = Math.min(60, Math.max(0, Number(post.discountPercent || 0)));
  const raw = 3.5 + 0.6 * ratio + 0.3 * (discount / 60);
  return Math.round(Math.min(4.9, Math.max(3.0, raw)) * 10) / 10;
}

/**
 * Gancho de preco na meta description quando ela ainda nao tem numero:
 * paginas lideres em posicao 4-8 com meta generica tiveram CTR 0 no pulso
 * de 17-23/12, enquanto a unica com preco+nota na meta foi a que clicou.
 * Preco vem do cadastro do portal e so entra no snippet do proprio site.
 */
function enrichDescription(post, description) {
  const desc = String(description || '').trim();
  const price = Number(post.currentPrice || 0);
  if (!desc || price <= 0 || /R\$\s?\d/.test(desc)) return desc;
  const discount = Math.round(Number(post.discountPercent || 0));
  // Desconto acima de 60% vem do preço "de" da vitrine e pode parecer
  // inflado: omite o % (nunca exibe % limitado/falso), mantém só o preço.
  const showDiscount = discount >= 20 && discount <= 60;
  const hook = ` Por ${formatPriceBr(price)} na Shopee${showDiscount ? ` (-${discount}%)` : ''}: prós, contras e veredito.`;
  if (desc.length + hook.length <= 165) return desc.replace(/[.\s]+$/, '.') + hook;
  const room = 165 - hook.length;
  // Corta na última frase completa que couber; sem frase completa, corta
  // em palavra inteira sem deixar conector pendurado ("queixas reais e.").
  const sentences = desc.slice(0, room).match(/[^.!?]+[.!?]+/g) || [];
  const whole = sentences.join('').trim();
  if (whole.length >= 60) return whole.replace(/[.\s]+$/, '.') + hook;
  const cut = desc.slice(0, room)
    .replace(/\s+\S*$/, '')
    .replace(/\s+(e|ou|de|da|do|com|para|que|em|no|na)$/i, '')
    .replace(/[.,;:\s]+$/, '');
  return `${cut}.${hook}`;
}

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

function withMediaVersion(relOrUrl, updatedAt) {
  const s = String(relOrUrl || '').trim();
  if (!s) return '/assets/logo.png';
  if (!s.includes('/media/achadinhos/') || s.includes('?v=')) return s;
  const ts = updatedAt ? Math.floor(Date.parse(updatedAt) / 1000) : 0;
  return ts > 0 ? `${s}?v=${ts}` : s;
}

function getSharedStyles() {
  return `
    :root {
      --ach-bg: #141416;
      --ach-surface: #1B1B20;
      --ach-surface-2: #24242C;
      --ach-border: rgba(139, 92, 246, 0.24);
      --ach-purple: #8B5CF6;
      --ach-pink: #E60067;
      --ach-text: #F8FAFC;
      --ach-muted: #94A3B8;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; min-width: 0; }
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

    /* Header compacto em 1 única linha responsiva */
    .ach-header {
      position: sticky; top: 0; z-index: 90;
      background: rgba(20, 20, 22, 0.92);
      backdrop-filter: blur(18px);
      border-bottom: 1px solid var(--ach-border);
      padding: 0.65rem 1rem;
    }
    .ach-header-inner {
      max-width: 1180px; margin: 0 auto;
      display: flex; align-items: center; justify-content: space-between; gap: 0.85rem; flex-wrap: nowrap;
    }
    .ach-brand {
      display: flex; align-items: center; gap: 0.5rem; font-weight: 800; font-size: 0.98rem;
      color: #FFF; white-space: nowrap; flex-shrink: 0;
    }
    .ach-brand-pill {
      background: linear-gradient(135deg, var(--ach-pink), var(--ach-purple));
      color: #FFF; font-size: 0.66rem; font-weight: 800; padding: 0.16rem 0.5rem; border-radius: 999px;
      letter-spacing: 0.04em; text-transform: uppercase;
    }
    .ach-nav {
      display: flex; align-items: center; gap: 0.35rem; flex-wrap: nowrap;
      overflow-x: auto; scrollbar-width: none; -ms-overflow-style: none; font-size: 0.84rem; font-weight: 600;
    }
    .ach-nav::-webkit-scrollbar { display: none; }
    .ach-nav a { color: var(--ach-muted); padding: 0.3rem 0.62rem; border-radius: 999px; white-space: nowrap; flex-shrink: 0; }
    .ach-nav a:hover { color: #FFF; background: rgba(139,92,246,0.16); }

    .ach-wrap { max-width: 1180px; margin: 0 auto; padding: 1.4rem 1rem 4.2rem; }
    .ach-hero {
      background: linear-gradient(145deg, rgba(139,92,246,0.14), rgba(230,0,103,0.10));
      border: 1px solid var(--ach-border);
      border-radius: 24px; padding: 1.55rem; margin-bottom: 1.35rem;
      display: flex; flex-direction: column; gap: 0.85rem;
    }
    .ach-eyebrow {
      display: inline-flex; align-items: center; gap: 0.45rem; align-self: flex-start;
      font-size: 0.76rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em;
      color: #DDD6FE; background: rgba(139,92,246,0.18); border: 1px solid rgba(139,92,246,0.45);
      padding: 0.28rem 0.72rem; border-radius: 999px;
    }
    .ach-h1 { font-size: clamp(1.48rem, 3.2vw, 2.25rem); font-weight: 800; line-height: 1.2; color: #FFF; }
    .ach-sub { color: #CBD5E1; max-width: 78ch; font-size: 0.96rem; }
    .ach-trust-strip {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 0.65rem;
      margin-top: 0.25rem;
    }
    .ach-trust-stat {
      background: rgba(20, 20, 22, 0.72); border: 1px solid rgba(139, 92, 246, 0.22);
      border-radius: 14px; padding: 0.65rem 0.85rem;
    }
    .ach-trust-val { font-size: 1.15rem; font-weight: 900; color: #F8FAFC; }
    .ach-trust-lbl { font-size: 0.74rem; color: var(--ach-muted); font-weight: 600; }

    .ach-actions-row { display: flex; flex-wrap: wrap; gap: 0.65rem; align-items: center; margin-top: 0.2rem; }
    .ach-btn-primary {
      display: inline-flex; align-items: center; justify-content: center; gap: 0.45rem;
      background: linear-gradient(135deg, var(--ach-pink), #BE185D);
      color: #FFF !important; font-weight: 800; font-size: 0.9rem;
      padding: 0.68rem 1.15rem; border-radius: 13px; border: none; cursor: pointer;
      box-shadow: 0 8px 22px rgba(230, 0, 103, 0.26); white-space: nowrap;
    }
    .ach-btn-primary:hover { transform: translateY(-1px); filter: brightness(1.07); }
    .ach-btn-secondary {
      display: inline-flex; align-items: center; justify-content: center; gap: 0.4rem;
      background: rgba(139, 92, 246, 0.16); color: #EDE9FE !important;
      border: 1px solid rgba(139, 92, 246, 0.42); font-weight: 700; font-size: 0.84rem;
      padding: 0.56rem 0.92rem; border-radius: 12px; cursor: pointer; white-space: nowrap;
    }
    .ach-btn-secondary:hover { background: rgba(139, 92, 246, 0.28); }

    /* Carrossel Sazonal Horizontal */
    .ach-seasonal-sec { margin-bottom: 1.55rem; }
    .ach-sec-head { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; margin-bottom: 0.75rem; }
    .ach-sec-title { font-size: 1.15rem; font-weight: 800; color: #FFF; display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
    .ach-carousel-nav { display: flex; gap: 0.4rem; }
    .ach-carousel-btn {
      width: 34px; height: 34px; border-radius: 50%; border: 1px solid var(--ach-border);
      background: var(--ach-surface); color: #FFF; font-weight: 800; cursor: pointer; font-size: 1.05rem;
    }
    .ach-carousel-btn:hover { border-color: var(--ach-pink); background: rgba(230,0,103,0.18); }
    .ach-carousel {
      display: flex; gap: 1rem; overflow-x: auto; scroll-snap-type: x mandatory;
      scroll-behavior: smooth; padding-bottom: 0.4rem; scrollbar-width: thin;
    }
    .ach-carousel .ach-card { flex: 0 0 min(305px, 82vw); scroll-snap-align: start; }

    .ach-filters {
      display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: center; justify-content: space-between;
      margin-bottom: 1.35rem; background: var(--ach-surface); padding: 0.9rem 1rem;
      border-radius: 18px; border: 1px solid var(--ach-border);
    }
    .ach-chip-list { display: flex; flex-wrap: wrap; gap: 0.45rem; }
    .ach-chip {
      padding: 0.38rem 0.78rem; border-radius: 999px; font-size: 0.82rem; font-weight: 700;
      background: var(--ach-surface-2); color: #CBD5E1; border: 1px solid rgba(255,255,255,0.08); cursor: pointer;
    }
    .ach-chip.is-active, .ach-chip:hover {
      background: rgba(230, 0, 103, 0.18); color: #FFF; border-color: var(--ach-pink);
    }
    .ach-search-form { display: flex; gap: 0.45rem; flex: 1 1 240px; max-width: 340px; }
    .ach-search-input {
      width: 100%; background: #141416; border: 1px solid rgba(139,92,246,0.35); color: #FFF;
      border-radius: 10px; padding: 0.48rem 0.78rem; font-size: 0.86rem;
    }

    /* Cards com zoom suave + brilho sheen + termômetro estilo Pelando */
    .ach-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(275px, 1fr)); gap: 1.15rem; }
    .ach-card {
      background: var(--ach-surface); border: 1px solid var(--ach-border); border-radius: 20px;
      overflow: hidden; display: flex; flex-direction: column; transition: transform 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease;
    }
    .ach-card:hover { transform: translateY(-4px); border-color: var(--ach-pink); box-shadow: 0 14px 32px rgba(0,0,0,0.42); }
    .ach-card-img-wrap { position: relative; aspect-ratio: 16 / 9; background: #0E0E11; overflow: hidden; display: block; flex-shrink: 0; }
    .ach-card-img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform 0.42s cubic-bezier(.22,.61,.36,1); }
    .ach-card:hover .ach-card-img { transform: scale(1.06); }
    .ach-card-img-wrap::after {
      content: ""; position: absolute; inset: 0; pointer-events: none;
      background: linear-gradient(120deg, transparent 30%, rgba(255,255,255,0.12) 50%, transparent 70%);
      transform: translateX(-120%); transition: transform 0.65s ease;
    }
    .ach-card:hover .ach-card-img-wrap::after { transform: translateX(120%); }
    .ach-badge-stack { position: absolute; top: 10px; left: 10px; display: flex; flex-wrap: wrap; gap: 6px; z-index: 2; }
    .ach-badge {
      font-size: 0.7rem; font-weight: 800; padding: 0.2rem 0.55rem; border-radius: 999px; color: #FFF;
      background: var(--ach-pink);
    }
    .ach-badge.is-purple { background: var(--ach-purple); }
    .ach-badge.is-drop { background: #10B981; color: #052E16; }

    .ach-card-body { padding: 1rem; display: flex; flex-direction: column; gap: 0.55rem; flex: 1; min-width: 0; }
    .ach-card-top-meta { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
    .ach-card-cat { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.05em; color: #C4B5FD; font-weight: 800; }
    .ach-card-title {
      font-size: 1rem; font-weight: 800; line-height: 1.35; color: #FFF;
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    }
    .ach-card-price-row { display: flex; align-items: baseline; gap: 0.55rem; margin-top: auto; padding-top: 0.25rem; }
    .ach-price-now { font-size: 1.24rem; font-weight: 900; color: #F472B6; }
    .ach-price-old { font-size: 0.8rem; color: var(--ach-muted); text-decoration: line-through; }

    /* Barra Pelando + Compartilhar */
    .ach-social-bar {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.4rem;
      padding-top: 0.45rem; border-top: 1px solid rgba(255,255,255,0.06); min-width: 0;
    }
    .ach-thermo {
      display: inline-flex; align-items: center; gap: 0.25rem; flex-shrink: 0; white-space: nowrap;
      background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.1);
      border-radius: 999px; padding: 0.16rem 0.4rem; font-size: 0.78rem; font-weight: 800;
    }
    .ach-vote-btn {
      background: transparent; border: none; color: #CBD5E1; cursor: pointer; font-weight: 800;
      font-size: 0.85rem; padding: 0.1rem 0.32rem; border-radius: 999px;
    }
    .ach-vote-btn:hover, .ach-vote-btn.is-voted { color: #FFF; background: rgba(230,0,103,0.28); }
    .ach-temp-val { color: #FDBA74; padding: 0 0.2rem; }
    .ach-mini-actions { display: inline-flex; align-items: center; gap: 0.3rem; flex-shrink: 0; margin-left: auto; max-width: 100%; }
    .ach-icon-btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 0.28rem;
      background: rgba(139,92,246,0.14); border: 1px solid rgba(139,92,246,0.3); color: #E2E8F0;
      border-radius: 9px; padding: 0.3rem 0.52rem; font-size: 0.72rem; font-weight: 700;
      line-height: 1.1; cursor: pointer; white-space: nowrap; flex-shrink: 0;
      transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;
    }
    .ach-icon-btn svg { width: 13px; height: 13px; flex-shrink: 0; display: block; }
    .ach-icon-btn.is-icon-only { padding: 0.34rem 0.46rem; }
    .ach-icon-btn.is-copied { background: rgba(16,185,129,0.22); border-color: #10B981; color: #A7F3D0; }
    .ach-icon-btn.is-saved { background: rgba(230,0,103,0.24); border-color: var(--ach-pink); color: #F9A8D4; }
    .ach-icon-btn.is-saved svg { fill: currentColor; }
    .ach-icon-btn:hover { background: rgba(230,0,103,0.22); border-color: var(--ach-pink); color: #FFF; }
    .ach-card-actions { display: grid; grid-template-columns: 1fr auto; gap: 0.45rem; margin-top: 0.2rem; min-width: 0; }
    .ach-card-actions > * { min-width: 0; }

    /* Página de Review */
    .ach-article-wrap { max-width: 880px; margin: 0 auto; }
    .ach-breadcrumb { font-size: 0.8rem; color: var(--ach-muted); margin-bottom: 0.85rem; display: flex; flex-wrap: wrap; gap: 0.35rem; }
    .ach-byline { display: flex; flex-wrap: wrap; gap: 0.65rem; font-size: 0.8rem; color: var(--ach-muted); align-items: center; }
    .ach-share-toolbar {
      display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem;
      background: var(--ach-surface); border: 1px solid var(--ach-border); border-radius: 16px;
      padding: 0.72rem 0.9rem; margin: 0.95rem 0;
    }
    .ach-cover-figure {
      margin: 1rem 0; border-radius: 22px; overflow: hidden; border: 1px solid var(--ach-border);
      background: #0F0F13; position: relative;
    }
    .ach-cover-figure img {
      width: 100%; height: auto; display: block; aspect-ratio: 16/9; object-fit: cover;
      transition: transform 0.4s ease;
    }
    .ach-cover-figure:hover img { transform: scale(1.03); }
    .ach-gallery-thumbs { display: flex; gap: 0.55rem; margin-top: 0.6rem; overflow-x: auto; padding: 0.25rem; }
    .ach-gallery-thumb {
      width: 88px; height: 62px; border-radius: 10px; overflow: hidden; border: 2px solid transparent;
      cursor: pointer; flex-shrink: 0; background: #141416; padding: 0;
    }
    .ach-gallery-thumb.is-active { border-color: var(--ach-pink); }
    .ach-gallery-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }

    .ach-offer-box {
      background: linear-gradient(135deg, rgba(230,0,103,0.14), rgba(139,92,246,0.14));
      border: 1px solid rgba(230,0,103,0.45); border-radius: 20px; padding: 1.15rem;
      margin: 1.15rem 0; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.9rem;
    }
    .ach-verdict-box {
      background: linear-gradient(145deg, rgba(16,185,129,0.10), rgba(139,92,246,0.10));
      border: 1px solid rgba(16,185,129,0.38); border-radius: 18px; padding: 1.1rem 1.25rem; margin: 1.1rem 0;
    }
    .ach-prose {
      background: var(--ach-surface); border: 1px solid var(--ach-border); border-radius: 20px;
      padding: 1.4rem; margin-bottom: 1.35rem;
    }
    .ach-prose h2, .article-h2 { font-size: 1.3rem; font-weight: 800; color: #F5D0FE; margin: 1.2rem 0 0.55rem; }
    .ach-prose h3, .article-h3 { font-size: 1.08rem; font-weight: 700; color: #DDD6FE; margin: 0.95rem 0 0.4rem; }
    .ach-prose p, .article-p { color: #E2E8F0; margin-bottom: 0.85rem; }
    .ach-prose ul, .article-ul { padding-left: 1.25rem; margin-bottom: 0.85rem; color: #E2E8F0; }
    .ach-prose li, .article-li { margin-bottom: 0.35rem; }
    .ach-pros-cons { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 0.95rem; margin: 1.15rem 0; }
    .ach-box-pro, .ach-box-con {
      background: var(--ach-surface); border-radius: 18px; padding: 1.1rem; border: 1px solid var(--ach-border);
    }
    .ach-box-pro { border-color: rgba(16, 185, 129, 0.45); }
    .ach-box-con { border-color: rgba(244, 63, 94, 0.45); }
    .ach-box-pro h2, .ach-box-con h2 { font-size: 1.05rem; margin-bottom: 0.6rem; }

    /* Tabela comparativa: tabela no computador, um cartão por produto no celular */
    .ach-cmp-table-wrap { margin: 1.3rem 0; border-radius: 18px; border: 1px solid var(--ach-border); background: var(--ach-surface); overflow: hidden; }
    .ach-cmp-table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
    .ach-cmp-table th, .ach-cmp-table td { padding: 0.85rem 0.95rem; text-align: left; vertical-align: top; border-bottom: 1px solid rgba(255,255,255,0.08); line-height: 1.45; }
    .ach-cmp-table th { color: #DDD6FE; font-weight: 800; background: rgba(139,92,246,0.12); white-space: nowrap; }
    .ach-cmp-table tbody tr:last-child td { border-bottom: none; }
    .ach-cmp-table tr.is-main td { background: rgba(139,92,246,0.07); }
    .ach-cmp-name { min-width: 12rem; }
    .ach-cmp-price { white-space: nowrap; font-weight: 800; color: #F9A8D4; }
    .ach-cmp-cta { white-space: nowrap; }
    .ach-cmp-tag {
      display: inline-block; margin-left: 0.25rem; padding: 0.12rem 0.5rem; border-radius: 999px;
      font-size: 0.7rem; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; vertical-align: middle;
      color: #FCE7F3; background: rgba(230,0,103,0.25); border: 1px solid rgba(230,0,103,0.5);
    }
    @media (max-width: 720px) {
      .ach-cmp-table thead { display: none; }
      .ach-cmp-table, .ach-cmp-table tbody, .ach-cmp-table tr, .ach-cmp-table td { display: block; width: 100%; }
      .ach-cmp-table tr { padding: 1rem; border-bottom: 1px solid rgba(139,92,246,0.22); }
      .ach-cmp-table tbody tr:last-child { border-bottom: none; }
      .ach-cmp-table td { padding: 0; border-bottom: none; background: none !important; font-size: 0.9rem; min-width: 0; white-space: normal; }
      .ach-cmp-table td + td { margin-top: 0.7rem; }
      .ach-cmp-table td::before {
        content: attr(data-label); display: block; margin-bottom: 0.2rem;
        font-size: 0.7rem; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; color: #C4B5FD;
      }
      /* Nome: título do cartão, sem rótulo; o selo "Principal" desce para baixo do nome */
      .ach-cmp-table .ach-cmp-name::before { display: none; }
      .ach-cmp-name .ach-cmp-val { font-size: 1rem; font-weight: 700; line-height: 1.35; color: #F8FAFC; }
      .ach-cmp-name strong { display: block; }
      .ach-cmp-name .ach-cmp-tag { margin: 0.45rem 0 0; }
      /* Preço: rótulo e valor na mesma linha */
      .ach-cmp-table .ach-cmp-price { display: flex; align-items: baseline; justify-content: space-between; gap: 0.75rem; }
      .ach-cmp-table .ach-cmp-price::before { margin: 0; }
      .ach-cmp-price .ach-cmp-val { font-size: 1.15rem; }
      .ach-cmp-table .ach-cmp-pro::before { color: #6EE7B7; }
      .ach-cmp-table .ach-cmp-con::before { color: #FCD34D; }
      .ach-cmp-pro .ach-cmp-val, .ach-cmp-con .ach-cmp-val { display: block; color: #E2E8F0; }
      .ach-cmp-table .ach-cmp-cta { margin-top: 0.9rem; }
      .ach-cmp-table .ach-cmp-cta::before { display: none; }
      .ach-cmp-cta .ach-btn-secondary { display: flex; width: 100%; min-height: 44px; }
    }

    .ach-share-hook {
      background: linear-gradient(135deg, rgba(139,92,246,0.16), rgba(230,0,103,0.12));
      border: 1px solid rgba(139,92,246,0.42); border-radius: 18px; padding: 1.15rem; margin: 1.3rem 0;
      display: flex; flex-direction: column; gap: 0.65rem;
    }
    .ach-faq-item { background: var(--ach-surface); border: 1px solid var(--ach-border); border-radius: 14px; padding: 0.95rem 1.1rem; margin-bottom: 0.7rem; }
    .ach-faq-q { font-weight: 800; color: #FFF; margin-bottom: 0.3rem; }
    .ach-video-box { background: var(--ach-surface); border: 1px solid var(--ach-border); border-radius: 18px; padding: 1.1rem; margin: 1.25rem 0; }
    .ach-video-frame { width: 100%; aspect-ratio: 16 / 9; border: 0; border-radius: 12px; margin-top: 0.6rem; background: #000; }

    /* Barra Flutuante Compacta de 1 Linha (nunca cobre o FAQ) */
    .ach-floating-cta {
      position: fixed; bottom: 12px; left: 50%; transform: translateX(-50%) translateY(140%);
      z-index: 95; background: rgba(24, 24, 29, 0.96); backdrop-filter: blur(14px);
      border: 1px solid var(--ach-pink); border-radius: 999px; padding: 0.45rem 0.65rem 0.45rem 1rem;
      display: flex; align-items: center; gap: 0.65rem; flex-wrap: nowrap;
      box-shadow: 0 12px 30px rgba(0,0,0,0.65); transition: transform 0.25s ease;
      width: min(560px, calc(100vw - 24px));
    }
    .ach-floating-cta.is-visible { transform: translateX(-50%) translateY(0); }
    .ach-float-title {
      flex: 1 1 auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      font-size: 0.82rem; font-weight: 700; color: #FFF;
    }
    .ach-float-close {
      background: transparent; border: none; color: #94A3B8; font-size: 1rem; font-weight: 800; cursor: pointer; padding: 0 0.25rem;
    }

    .ach-disclosure {
      margin-top: 1.8rem; padding: 0.95rem 1.15rem; border-radius: 14px;
      background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08);
      font-size: 0.82rem; color: var(--ach-muted);
    }
    .ach-alert-bar {
      display: flex; flex-wrap: wrap; align-items: center; gap: 0.55rem;
      background: rgba(18, 18, 24, 0.88); border: 1px solid rgba(139, 92, 246, 0.34);
      padding: 0.5rem 0.65rem; border-radius: 16px; width: fit-content; max-width: 100%;
    }
    .ach-segmented {
      display: inline-flex; align-items: center; gap: 0.25rem;
      background: #111115; border: 1px solid rgba(255,255,255,0.08);
      padding: 0.22rem; border-radius: 999px;
    }
    .ach-seg-opt {
      appearance: none; -webkit-appearance: none; background: transparent; border: none;
      color: #CBD5E1; font-size: 0.78rem; font-weight: 700; padding: 0.34rem 0.72rem;
      border-radius: 999px; cursor: pointer; white-space: nowrap; transition: all 0.18s ease;
    }
    .ach-seg-opt:hover { color: #FFF; }
    .ach-seg-opt.is-selected {
      background: linear-gradient(135deg, var(--ach-purple), var(--ach-pink));
      color: #FFF; box-shadow: 0 3px 12px rgba(230, 0, 103, 0.28);
    }
    .ach-alert-btn {
      display: inline-flex; align-items: center; gap: 0.4rem;
      background: rgba(139, 92, 246, 0.18); border: 1px solid rgba(139, 92, 246, 0.45);
      color: #F3E8FF; font-size: 0.8rem; font-weight: 800; padding: 0.46rem 0.85rem;
      border-radius: 999px; cursor: pointer; white-space: nowrap; transition: all 0.18s ease;
    }
    .ach-alert-btn:hover { background: rgba(139, 92, 246, 0.32); border-color: var(--ach-pink); color: #FFF; }
    .ach-rss-pill {
      display: inline-flex; align-items: center; gap: 0.38rem;
      background: rgba(230, 0, 103, 0.14); border: 1px solid rgba(230, 0, 103, 0.4);
      color: #FBCFE8 !important; font-size: 0.8rem; font-weight: 800; padding: 0.46rem 0.85rem;
      border-radius: 999px; white-space: nowrap; transition: all 0.18s ease;
    }
    .ach-rss-pill:hover { background: rgba(230, 0, 103, 0.26); color: #FFF !important; }
    .ach-push-status { font-size: 0.78rem; color: #C4B5FD; padding: 0 0.25rem; }
    .is-hidden { display: none !important; }
  `;
}

function renderPushAndRssControls(baseUrl) {
  const bellSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>';
  const rssSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/></svg>';
  return `
    <div class="ach-alert-bar" id="ach-push-widget">
      <div class="ach-segmented" role="radiogroup" aria-label="Filtro de alertas">
        <button type="button" class="ach-seg-opt is-selected" data-push-pref="all" role="radio" aria-checked="true">Todas as promos</button>
        <button type="button" class="ach-seg-opt" data-push-pref="under20" role="radio" aria-checked="false">Até R$ 20</button>
      </div>
      <button type="button" class="ach-alert-btn" id="ach-push-btn">${bellSvg}<span>Ativar alertas</span></button>
      <a class="ach-rss-pill" href="${escapeHtml(baseUrl)}/achadinhos/rss.xml" rel="alternate" type="application/rss+xml">${rssSvg}<span>Feed RSS</span></a>
      <span class="ach-push-status" id="ach-push-status" aria-live="polite"></span>
    </div>
  `;
}

function renderClientScript(postSlug = '') {
  return `<script>
  (function() {
    var postSlug = ${JSON.stringify(postSlug || '')};
    function getSavedIds() {
      try { return JSON.parse(localStorage.getItem('achadinhos_saved') || '[]'); } catch(_) { return []; }
    }
    function setSavedIds(arr) {
      try { localStorage.setItem('achadinhos_saved', JSON.stringify(arr)); } catch(_) {}
    }
    function syncSavedButtons() {
      var saved = getSavedIds();
      document.querySelectorAll('[data-save-post]').forEach(function(btn) {
        var id = String(btn.getAttribute('data-save-post'));
        var isSaved = saved.indexOf(id) >= 0;
        if (btn.classList.contains('is-icon-only')) {
          btn.classList.toggle('is-saved', isSaved);
          btn.setAttribute('aria-pressed', isSaved ? 'true' : 'false');
          btn.setAttribute('title', isSaved ? 'Salvo nos favoritos' : 'Salvar nos favoritos');
        } else {
          btn.textContent = isSaved ? 'Salvo!' : 'Salvar';
        }
      });
    }
    syncSavedButtons();
    function copyText(text, btn, labelDone) {
      var lbl = btn ? btn.querySelector('.ach-btn-lbl') : null;
      var orig = lbl ? lbl.textContent : (btn ? btn.textContent : '');
      var ok = function() {
        if (!btn) return;
        btn.classList.add('is-copied');
        if (lbl) {
          lbl.textContent = labelDone === 'Link copiado!' ? 'Copiado!' : (labelDone || 'Copiado!');
          setTimeout(function(){ lbl.textContent = orig; btn.classList.remove('is-copied'); }, 1800);
        } else if (!btn.classList.contains('is-icon-only')) {
          btn.textContent = labelDone || 'Copiado!';
          setTimeout(function(){ btn.textContent = orig; btn.classList.remove('is-copied'); }, 1800);
        } else {
          setTimeout(function(){ btn.classList.remove('is-copied'); }, 1800);
        }
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(ok).catch(function() { ok(); });
      } else {
        ok();
      }
    }

    document.addEventListener('click', function(e) {
      var voteBtn = e.target.closest('[data-vote-post]');
      if (voteBtn) {
        var pid = Number(voteBtn.getAttribute('data-vote-post'));
        var vtype = voteBtn.getAttribute('data-vote-type');
        fetch('/api/achadinhos/vote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ postId: pid, vote: vtype })
        }).then(function(r){ return r.json(); }).then(function(res){
          if (!res || !res.success) return;
          document.querySelectorAll('[data-temp-post="' + pid + '"]').forEach(function(el){
            el.textContent = res.temperature + '°';
          });
          if (vtype === 'report_broken') {
            voteBtn.textContent = 'Aviso enviado!';
          }
        }).catch(function(){});
        return;
      }

      var copyBtn = e.target.closest('[data-copy-url]');
      if (copyBtn) {
        var url = copyBtn.getAttribute('data-copy-url');
        var pid = Number(copyBtn.getAttribute('data-post-id') || 0);
        copyText(url, copyBtn, 'Link copiado!');
        if (pid) fetch('/api/achadinhos/share', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ postId: pid, channel: 'copy' }) }).catch(function(){});
        return;
      }

      var copyPitchBtn = e.target.closest('[data-copy-pitch]');
      if (copyPitchBtn) {
        var pitch = copyPitchBtn.getAttribute('data-copy-pitch');
        var pid2 = Number(copyPitchBtn.getAttribute('data-post-id') || 0);
        copyText(pitch, copyPitchBtn, 'Resumo copiado!');
        if (pid2) fetch('/api/achadinhos/share', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ postId: pid2, channel: 'pitch' }) }).catch(function(){});
        return;
      }

      var shareBtn = e.target.closest('[data-share-url]');
      if (shareBtn) {
        var sUrl = shareBtn.getAttribute('data-share-url');
        var sTitle = shareBtn.getAttribute('data-share-title') || 'Achadinho da Pyxie';
        var pid3 = Number(shareBtn.getAttribute('data-post-id') || 0);
        if (navigator.share) {
          navigator.share({ title: sTitle, url: sUrl }).catch(function(){});
        } else {
          copyText(sUrl, shareBtn, 'Link copiado!');
        }
        if (pid3) fetch('/api/achadinhos/share', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ postId: pid3, channel: 'webshare' }) }).catch(function(){});
        return;
      }

      var saveBtn = e.target.closest('[data-save-post]');
      if (saveBtn) {
        var spid = String(saveBtn.getAttribute('data-save-post'));
        var cur = getSavedIds();
        var idx = cur.indexOf(spid);
        if (idx >= 0) {
          cur.splice(idx, 1);
        } else {
          cur.push(spid);
        }
        setSavedIds(cur);
        syncSavedButtons();
        return;
      }

      var thumbBtn = e.target.closest('[data-gallery-src]');
      if (thumbBtn) {
        var mainImg = document.getElementById('ach-main-cover');
        if (mainImg) mainImg.src = thumbBtn.getAttribute('data-gallery-src');
        document.querySelectorAll('.ach-gallery-thumb').forEach(function(b){ b.classList.remove('is-active'); });
        thumbBtn.classList.add('is-active');
        return;
      }

      var navCarousel = e.target.closest('[data-carousel-dir]');
      if (navCarousel) {
        var track = document.getElementById('ach-seasonal-carousel');
        if (track) {
          var dir = Number(navCarousel.getAttribute('data-carousel-dir') || 1);
          track.scrollBy({ left: dir * 320, behavior: 'smooth' });
        }
      }
    });

    var savedFilterBtn = document.getElementById('ach-filter-saved');
    if (savedFilterBtn) {
      savedFilterBtn.addEventListener('click', function() {
        var active = savedFilterBtn.classList.toggle('is-active');
        var saved = getSavedIds();
        document.querySelectorAll('#ach-main-grid .ach-card').forEach(function(card){
          if (!active) { card.classList.remove('is-hidden'); return; }
          var cid = String(card.getAttribute('data-post-id') || '');
          card.classList.toggle('is-hidden', saved.indexOf(cid) === -1);
        });
      });
    }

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
      var floatClosed = false;
      var closeFloat = document.getElementById('ach-float-close');
      if (closeFloat && floating) {
        closeFloat.addEventListener('click', function() {
          floatClosed = true;
          floating.classList.remove('is-visible');
        });
      }
      window.addEventListener('scroll', function() {
        var docH = document.documentElement.scrollHeight - window.innerHeight;
        if (docH <= 0) return;
        var pct = (window.scrollY / docH) * 100;
        if (floating && !floatClosed) {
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
    var selectedPushPref = 'all';
    document.querySelectorAll('[data-push-pref]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        selectedPushPref = btn.getAttribute('data-push-pref') || 'all';
        document.querySelectorAll('[data-push-pref]').forEach(function(b) {
          var active = b === btn;
          b.classList.toggle('is-selected', active);
          b.setAttribute('aria-checked', active ? 'true' : 'false');
        });
      });
    });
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
            pushStatus.textContent = 'Permissão negada no navegador (use Feed RSS).';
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
          await fetch('/api/achadinhos/push-subscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ subscription: sub, preference: selectedPushPref })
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

function renderShell({ title, description, canonicalUrl, ogImage, ogAlt = '', articleMeta = null, jsonLdList = [], bodyHtml, postSlug = '' }) {
  const baseUrl = getBaseUrl();
  const safeOgImage = ogImage || `${baseUrl}/assets/logo.png`;
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <script src="/js/consent.js"></script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-T4CBHKWHH6"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-T4CBHKWHH6');</script>
  <script src="/js/achadinhos-track.js" defer></script>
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
  ${ogAlt ? `<meta property="og:image:alt" content="${escapeHtml(ogAlt)}" />` : ''}
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  ${
    articleMeta
      ? `<meta property="article:published_time" content="${escapeHtml(articleMeta.publishedAt)}" />
  <meta property="article:modified_time" content="${escapeHtml(articleMeta.updatedAt)}" />
  <meta property="article:section" content="${escapeHtml(articleMeta.category)}" />`
      : ''
  }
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
        <span class="ach-brand-pill">Shopee</span>
      </a>
      <nav class="ach-nav" aria-label="Navegação Achadinhos">
        <a href="/achadinhos">Vitrine</a>
        <a href="/achadinhos?sort=hot">Mais Quentes</a>
        <a href="/achadinhos?tier=under20">Até R$ 20</a>
        <a href="/achadinhos?promo=1">Promoções</a>
        <a href="/">Pyxie</a>
      </nav>
    </div>
  </header>
  <main class="ach-wrap">
    ${bodyHtml}
    <aside class="ach-disclosure">
      <strong>Transparência Editorial &amp; Afiliados:</strong> Curadoria editorial independente focada em custo-benefício real, prós, limitações e comparação de alternativas. Participamos do Programa de Afiliados da Shopee e podemos receber uma comissão pelas compras feitas através dos links deste portal, sem qualquer custo adicional no valor pago por você.
    </aside>
  </main>
  ${renderFooter({ lang: 'pt' })}
  ${renderClientScript(postSlug)}
</body>
</html>`;
}

function renderProductCard(post, idx = 4) {
  const baseUrl = getBaseUrl();
  const imgSrc = withMediaVersion(post.thumbPath || post.coverPath || '/assets/logo.png', post.updatedAt);
  const loadingAttr = idx < 4 ? 'eager' : 'lazy';
  const showOld = post.originalPrice > post.currentPrice;
  const reviewUrl = `${baseUrl}/achadinhos/${post.slug}`;
  const singleBadge = post.priceDropBadge
    ? '<span class="ach-badge is-drop">QUEDA DE PREÇO</span>'
    : post.discountPercent >= 15
      ? `<span class="ach-badge">-${Math.round(post.discountPercent)}% OFF</span>`
      : post.tier === 'micro_impulse'
        ? '<span class="ach-badge is-purple">Até R$ 20</span>'
        : '';

  const copySvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
  const shareSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>';
  const bookmarkSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>';

  return `
  <article class="ach-card" data-post-id="${post.id}">
    <a href="/achadinhos/${escapeHtml(post.slug)}" class="ach-card-img-wrap">
      <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(post.name)}" class="ach-card-img" loading="${loadingAttr}" decoding="async" width="480" height="270" />
      ${singleBadge ? `<div class="ach-badge-stack">${singleBadge}</div>` : ''}
    </a>
    <div class="ach-card-body">
      <div class="ach-card-top-meta">
        <a href="/achadinhos/categoria/${escapeHtml(post.categorySlug)}" class="ach-card-cat">${escapeHtml(post.category)}</a>
        ${post.tier === 'micro_impulse' && post.discountPercent >= 15 ? '<span style="font-size:0.7rem;color:#C4B5FD;font-weight:700;">Até R$ 20</span>' : ''}
      </div>
      <a href="/achadinhos/${escapeHtml(post.slug)}" class="ach-card-title">${escapeHtml(post.editorialTitleH1)}</a>
      <div class="ach-card-price-row">
        <span class="ach-price-now">${escapeHtml(formatPriceBr(post.currentPrice))}</span>
        ${showOld ? `<span class="ach-price-old">${escapeHtml(formatPriceBr(post.originalPrice))}</span>` : ''}
      </div>
      <div class="ach-social-bar">
        <div class="ach-thermo" aria-label="Termômetro da promoção">
          <button type="button" class="ach-vote-btn" data-vote-post="${post.id}" data-vote-type="hot" title="Boa oferta">+1</button>
          <span class="ach-temp-val" data-temp-post="${post.id}">${Number(post.temperature || 0)}°</span>
          <button type="button" class="ach-vote-btn" data-vote-post="${post.id}" data-vote-type="cold" title="Caro ou fraco">-1</button>
        </div>
        <div class="ach-mini-actions">
          <button type="button" class="ach-icon-btn" data-copy-url="${escapeHtml(reviewUrl)}" data-post-id="${post.id}" title="Copiar link" aria-label="Copiar link">${copySvg}<span class="ach-btn-lbl">Copiar</span></button>
          <button type="button" class="ach-icon-btn is-icon-only" data-share-url="${escapeHtml(reviewUrl)}" data-share-title="${escapeHtml(post.editorialTitleH1)}" data-post-id="${post.id}" title="Compartilhar" aria-label="Compartilhar">${shareSvg}</button>
          <button type="button" class="ach-icon-btn is-icon-only" data-save-post="${post.id}" title="Salvar nos favoritos" aria-label="Salvar nos favoritos" aria-pressed="false">${bookmarkSvg}</button>
        </div>
      </div>
      <div class="ach-card-actions">
        <a href="/go/achado/${post.id}?post=${encodeURIComponent(post.slug)}" target="_blank" rel="sponsored nofollow noopener" ${trackAttrs(post, 'vitrine')} class="ach-btn-primary">Ver oferta na Shopee</a>
        <a href="/achadinhos/${escapeHtml(post.slug)}" class="ach-btn-secondary">Análise</a>
      </div>
    </div>
  </article>`;
}

function renderVitrinePage({
  posts = [],
  seasonalHighlights = [],
  portalMetrics = {},
  categories = [],
  archiveMonths = [],
  filters = {},
  seasonalEvent = null,
  totalCount = 0,
}) {
  const baseUrl = getBaseUrl();
  const canonicalUrl = `${baseUrl}/achadinhos`;
  const title = 'Achadinhos da Pyxie | Curadoria Shopee com Prós, Contras e Ofertas Verificadas';
  const description = 'Análises práticas de achadinhos da Shopee com pontos positivos e negativos, comparativos reais, termômetro da comunidade e ofertas abaixo de R$ 20.';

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

  const evName = seasonalEvent?.name || 'Ofertas do Dia & Micro-Impulso';
  const daysRem = Number(seasonalEvent?.daysRemaining || 0);
  const seasonalLabel = daysRem > 0 ? `${evName} • Faltam ${daysRem} dias` : evName;

  const activeCount = Number(portalMetrics.activeCount ?? totalCount);
  const microCount = Number(portalMetrics.microImpulseCount ?? 0);
  const avgDiscount = Number(portalMetrics.avgDiscount ?? 0);

  const carouselItems = seasonalHighlights.length > 0 ? seasonalHighlights : posts.slice(0, 6);

  const bodyHtml = `
    <section class="ach-hero">
      <span class="ach-eyebrow">${escapeHtml(seasonalLabel)}</span>
      <h1 class="ach-h1">Achadinhos da Pyxie: Reviews Práticos &amp; Ofertas Verificadas na Shopee</h1>
      <p class="ach-sub">Cada produto passa por análise de especificações, leitura de avaliações de compradores reais, prós e ressalvas antes de entrar na vitrine. Vote nas promoções e salve seus favoritos.</p>
      <div class="ach-trust-strip" aria-label="Resumo do acervo">
        <div class="ach-trust-stat">
          <div class="ach-trust-val">${activeCount}</div>
          <div class="ach-trust-lbl">Análises ativas</div>
        </div>
        <div class="ach-trust-stat">
          <div class="ach-trust-val">${microCount}</div>
          <div class="ach-trust-lbl">Achados até R$ 20</div>
        </div>
        <div class="ach-trust-stat">
          <div class="ach-trust-val">${avgDiscount > 0 ? `-${avgDiscount}%` : 'Reais'}</div>
          <div class="ach-trust-lbl">Desconto médio verificado</div>
        </div>
        <div class="ach-trust-stat">
          <div class="ach-trust-val">${escapeHtml(daysRem > 0 ? `${daysRem} dias` : 'Ativo')}</div>
          <div class="ach-trust-lbl">${escapeHtml(evName)}</div>
        </div>
      </div>
      <div class="ach-actions-row">
        ${renderPushAndRssControls(baseUrl)}
      </div>
    </section>

    ${
      carouselItems.length > 0
        ? `<section class="ach-seasonal-sec" aria-label="Destaques Sazonais">
            <div class="ach-sec-head">
              <h2 class="ach-sec-title">Destaques de ${escapeHtml(evName)} <span class="ach-eyebrow" style="font-size:0.68rem;">${escapeHtml(daysRem > 0 ? `Faltam ${daysRem}d` : 'Em alta')}</span></h2>
              <div class="ach-carousel-nav">
                <button type="button" class="ach-carousel-btn" data-carousel-dir="-1" aria-label="Anterior">&lsaquo;</button>
                <button type="button" class="ach-carousel-btn" data-carousel-dir="1" aria-label="Próximo">&rsaquo;</button>
              </div>
            </div>
            <div class="ach-carousel" id="ach-seasonal-carousel">
              ${carouselItems.map((p, i) => renderProductCard(p, i)).join('')}
            </div>
          </section>`
        : ''
    }

    <nav class="ach-filters" aria-label="Coleções temáticas">
      <div class="ach-chip-list">
        ${COLLECTIONS.map((c) => `<a href="${collectionPath(c, 'pt')}" class="ach-chip" data-collection="${escapeHtml(c.key)}">${c.emoji} ${escapeHtml(c.name.pt)}</a>`).join('')}
      </div>
    </nav>

    <section class="ach-filters" aria-label="Filtros da vitrine">
      <div class="ach-chip-list">
        <a href="/achadinhos" class="ach-chip ${!filters.promo && !filters.tier && !filters.sort ? 'is-active' : ''}">Mais Recentes (${totalCount})</a>
        <a href="/achadinhos?sort=hot" class="ach-chip ${filters.sort === 'hot' ? 'is-active' : ''}">Mais Quentes</a>
        <a href="/achadinhos?promo=1" class="ach-chip ${filters.promo ? 'is-active' : ''}">Em Promoção</a>
        <a href="/achadinhos?tier=under20" class="ach-chip ${filters.tier === 'under20' ? 'is-active' : ''}">Abaixo de R$ 20</a>
        <a href="/achadinhos?sort=clicks" class="ach-chip ${filters.sort === 'clicks' ? 'is-active' : ''}">Mais Clicados</a>
        <button type="button" class="ach-chip" id="ach-filter-saved">Salvos</button>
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

    <section class="ach-grid" id="ach-main-grid" aria-label="Lista de achadinhos">
      ${
        posts.length > 0
          ? posts.map((p, i) => renderProductCard(p, i)).join('')
          : '<div class="ach-prose"><p>Nenhum achadinho encontrado para este filtro no momento.</p></div>'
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
    ogAlt: 'Achadinhos da Pyxie — Reviews e Ofertas Verificadas na Shopee',
    jsonLdList: [breadcrumbLd, itemListLd],
    bodyHtml,
  });
}

function renderCategoryPage({ category, posts = [], categories = [], seasonalEvent = null }) {
  const baseUrl = getBaseUrl();
  const canonicalUrl = `${baseUrl}/achadinhos/categoria/${category.slug}`;
  const title = `${category.name}: Melhores Achadinhos Verificados | Achadinhos da Pyxie`;
  const description = `Seleção curada de ${category.name} na Shopee com análise de custo-benefício, prós, contras e links verificados.`;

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
      <span class="ach-eyebrow">${escapeHtml(seasonalEvent?.name || 'Categoria')}</span>
      <h1 class="ach-h1">Melhores Achadinhos de ${escapeHtml(category.name)} na Shopee</h1>
      <p class="ach-sub">Comparativos e reviews práticos da categoria ${escapeHtml(category.name)} com foco em durabilidade, entrega e custo-benefício real.</p>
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
      ${posts.map((p, i) => renderProductCard(p, i)).join('')}
    </section>
  `;

  return renderShell({
    title,
    description,
    canonicalUrl,
    ogImage: posts[0]?.ogPath ? `${baseUrl}${withMediaVersion(posts[0].ogPath, posts[0].updatedAt)}` : `${baseUrl}/assets/logo.png`,
    ogAlt: `${category.name} — Achadinhos da Pyxie`,
    jsonLdList: [breadcrumbLd],
    bodyHtml,
  });
}

function renderReviewPage({ post, comparisons = [], relatedPosts = [], microImpulsePosts = [], leaderPosts = [] }) {
  const baseUrl = getBaseUrl();
  const canonicalUrl = `${baseUrl}/achadinhos/${post.slug}`;
  const seoOverride = REVIEW_SEO_OVERRIDES[post.slug];
  const title = seoOverride?.title || `${post.seoTitle} | Achadinhos da Pyxie`;
  const description = enrichDescription(post, seoOverride?.description || post.metaDescription);
  const score = editorialScore(post);
  const goUrl = `/go/achado/${post.id}?post=${encodeURIComponent(post.slug)}`;
  const ogImg = post.ogPath
    ? `${baseUrl}${withMediaVersion(post.ogPath, post.updatedAt)}`
    : `${baseUrl}${withMediaVersion(post.coverPath || '/assets/logo.png', post.updatedAt)}`;
  const coverSrc = withMediaVersion(post.coverPath || '/assets/logo.png', post.updatedAt);
  const galleryAll = [
    coverSrc,
    ...(Array.isArray(post.galleryPaths) ? post.galleryPaths.map((g) => withMediaVersion(g, post.updatedAt)) : []),
  ].filter(Boolean);
  const sharePitch = `Olha esse achado que eu vi por ${formatPriceBr(post.currentPrice)}: ${post.editorialTitleH1} — ${canonicalUrl}`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(sharePitch)}`;

  const productLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: post.name,
    image: [post.coverPath ? `${baseUrl}${post.coverPath}` : ogImg],
    description: description,
    brand: post.brand ? { '@type': 'Brand', name: post.brand } : undefined,
    // Sem `offers`: a Pyxie é afiliada, não lojista — não declara frete, devolução,
    // estoque nem validade de preço que quem controla é a Shopee/vendedor.
    review: {
      '@type': 'Review',
      name: post.editorialTitleH1,
      author: { '@type': 'Person', name: 'Redação Achadinhos da Pyxie', url: `${baseUrl}/achadinhos` },
      datePublished: post.publishedAt,
      ...(score
        ? {
            reviewRating: {
              '@type': 'Rating',
              ratingValue: score,
              bestRating: 5,
              worstRating: 1,
            },
          }
        : {}),
      reviewBody: post.verdict || post.hookIntro,
      positiveNotes: {
        '@type': 'ItemList',
        itemListElement: (post.pros || []).map((note, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: note,
        })),
      },
      negativeNotes: {
        '@type': 'ItemList',
        itemListElement: (post.cons || []).map((note, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: note,
        })),
      },
    },
  };

  const reviewLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.editorialTitleH1,
    description: description,
    image: [post.coverPath ? `${baseUrl}${post.coverPath}` : ogImg],
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    author: { '@type': 'Person', name: 'Redação Achadinhos da Pyxie', url: `${baseUrl}/achadinhos` },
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
              <tr class="is-main">
                <td class="ach-cmp-name" data-label="Produto"><span class="ach-cmp-val"><strong>${escapeHtml(post.name)}</strong> <span class="ach-cmp-tag">Principal</span></span></td>
                <td class="ach-cmp-price" data-label="Preço"><span class="ach-cmp-val">${escapeHtml(formatPriceBr(post.currentPrice))}</span></td>
                <td class="ach-cmp-pro" data-label="Ponto forte"><span class="ach-cmp-val">${escapeHtml(post.pros?.[0] || 'Melhor equilíbrio geral')}</span></td>
                <td class="ach-cmp-con" data-label="Ponto de atenção"><span class="ach-cmp-val">${escapeHtml(post.cons?.[0] || 'Conferir variação na loja')}</span></td>
                <td class="ach-cmp-cta"><a href="${escapeHtml(goUrl)}" target="_blank" rel="sponsored nofollow noopener" ${trackAttrs(post, 'review')} class="ach-btn-secondary">Ver oferta</a></td>
              </tr>
              ${comparisons
                .map(
                  (c) => `
              <tr>
                <td class="ach-cmp-name" data-label="Produto"><span class="ach-cmp-val">${escapeHtml(c.name)}</span></td>
                <td class="ach-cmp-price" data-label="Preço"><span class="ach-cmp-val">${escapeHtml(formatPriceBr(c.price))}</span></td>
                <td class="ach-cmp-pro" data-label="Ponto forte"><span class="ach-cmp-val">${escapeHtml(c.highlight)}</span></td>
                <td class="ach-cmp-con" data-label="Ponto de atenção"><span class="ach-cmp-val">${escapeHtml(c.drawback)}</span></td>
                <td class="ach-cmp-cta"><a href="/go/achado/cmp-${c.id}?post=${encodeURIComponent(post.slug)}" target="_blank" rel="sponsored nofollow noopener" data-achadinho="1" data-item-name="${escapeHtml(c.name)}" data-categoria="${escapeHtml(categoriaForPost(post))}" data-origem="review" class="ach-btn-secondary">Ver opção</a></td>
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
          ${post.tier === 'micro_impulse' ? '<span class="ach-badge is-purple">Até R$ 20</span>' : ''}
        </div>
        <h1 class="ach-h1">${escapeHtml(post.editorialTitleH1)}</h1>
        <p class="ach-sub">${escapeHtml(post.hookIntro)}</p>
        <div class="ach-byline">
          <span>Por <strong>Redação Achadinhos da Pyxie</strong></span>
          <span>•</span>
          <span>Atualizado em ${escapeHtml(formatDateBr(post.updatedAt))}</span>
          <span>•</span>
          <span>Critério: ficha técnica, histórico de preço e avaliações reais</span>
        </div>
      </header>

      ${
        post.verdict
          ? `<section class="ach-verdict-box" aria-label="Veredito em 10 segundos">
              <strong style="color:#6EE7B7;display:block;margin-bottom:0.3rem;">Veredito em 10 segundos${score ? ` — Nota da Pyxie: ${String(score.toFixed(1)).replace('.', ',')}/5` : ''}</strong>
              <p style="color:#E2E8F0;font-size:0.94rem;">${escapeHtml(post.verdict)}</p>
              <p style="color:#94A3B8;font-size:0.85rem;margin-top:0.35rem;">${escapeHtml(formatPriceBr(post.currentPrice))} na Shopee${post.pros?.[0] ? ` • Ponto forte: ${escapeHtml(post.pros[0])}` : ''}${post.cons?.[0] ? ` • Atenção: ${escapeHtml(post.cons[0])}` : ''}</p>
              ${score ? '<p style="color:#94A3B8;font-size:0.8rem;margin-top:0.35rem;">Nota editorial da Pyxie a partir do balanço de prós e contras e do custo-benefício desta análise — não é a nota dos compradores na Shopee.</p>' : ''}
            </section>`
          : ''
      }

      <div class="ach-share-toolbar" aria-label="Ações da comunidade e compartilhamento">
        <div class="ach-thermo" aria-label="Votar na promoção">
          <button type="button" class="ach-vote-btn" data-vote-post="${post.id}" data-vote-type="hot">Esquentar +1</button>
          <span class="ach-temp-val" data-temp-post="${post.id}">${Number(post.temperature || 0)}°</span>
          <button type="button" class="ach-vote-btn" data-vote-post="${post.id}" data-vote-type="cold">Esfriar -1</button>
        </div>
        <button type="button" class="ach-btn-secondary" data-share-url="${escapeHtml(canonicalUrl)}" data-share-title="${escapeHtml(post.editorialTitleH1)}" data-post-id="${post.id}">Compartilhar</button>
        <button type="button" class="ach-btn-secondary" data-copy-url="${escapeHtml(canonicalUrl)}" data-post-id="${post.id}">Copiar link</button>
        <a href="${escapeHtml(waHref)}" target="_blank" rel="noopener noreferrer" class="ach-btn-secondary">WhatsApp</a>
        <button type="button" class="ach-btn-secondary" data-save-post="${post.id}">Salvar</button>
      </div>

      <figure class="ach-cover-figure">
        <img id="ach-main-cover" src="${escapeHtml(coverSrc)}" alt="${escapeHtml(post.editorialTitleH1)}" width="1200" height="675" fetchpriority="high" />
      </figure>
      ${
        galleryAll.length > 1
          ? `<div class="ach-gallery-thumbs" aria-label="Galeria de fotos do produto">
              ${galleryAll
                .map(
                  (src, i) =>
                    `<button type="button" class="ach-gallery-thumb ${i === 0 ? 'is-active' : ''}" data-gallery-src="${escapeHtml(src)}" aria-label="Foto ${i + 1}">
                      <img src="${escapeHtml(src)}" alt="${escapeHtml(post.name)} foto ${i + 1}" loading="lazy" />
                    </button>`
                )
                .join('')}
            </div>`
          : ''
      }

      <section class="ach-offer-box" aria-label="Oferta verificada">
        <div>
          <div style="font-size:0.82rem; color:#DDD6FE; font-weight:700;">${escapeHtml(post.name)}</div>
          <div class="ach-card-price-row">
            <span class="ach-price-now" style="font-size:1.65rem;">${escapeHtml(formatPriceBr(post.currentPrice))}</span>
            ${post.originalPrice > post.currentPrice ? `<span class="ach-price-old">${escapeHtml(formatPriceBr(post.originalPrice))}</span>` : ''}
          </div>
          <button type="button" class="ach-icon-btn" style="margin-top:0.4rem;" data-vote-post="${post.id}" data-vote-type="report_broken">Avisar mudança de preço ou link</button>
        </div>
        <a href="${escapeHtml(goUrl)}" target="_blank" rel="sponsored nofollow noopener" ${trackAttrs(post, 'review')} class="ach-btn-primary">Conferir preço atual na Shopee</a>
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

      <section class="ach-share-hook" aria-label="Compartilhar achado">
        <strong style="color:#FFF;font-size:1rem;">Conhece alguém procurando por ${escapeHtml(post.name)}?</strong>
        <p class="ach-sub" style="font-size:0.88rem;">Mande esta análise completa no grupo ou copie o resumo pronto com o preço atualizado.</p>
        <div class="ach-actions-row">
          <a href="${escapeHtml(waHref)}" target="_blank" rel="noopener noreferrer" class="ach-btn-primary">Mandar no WhatsApp</a>
          <button type="button" class="ach-btn-secondary" data-copy-pitch="${escapeHtml(sharePitch)}" data-post-id="${post.id}">Copiar resumo pronto</button>
          <button type="button" class="ach-btn-secondary" data-copy-url="${escapeHtml(canonicalUrl)}" data-post-id="${post.id}">Copiar link da página</button>
        </div>
      </section>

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
        <h2 style="font-size:1.18rem; color:#FFF;">Quer receber alertas quando surgir promoção nova?</h2>
        ${renderPushAndRssControls(baseUrl)}
      </section>

      ${
        LEADER_REVIEW_SLUGS.includes(post.slug) && leaderPosts.filter((p) => p.slug !== post.slug).length > 0
          ? `<section style="margin-top:2rem;">
              <h2 class="article-h2">Veja também nos Achadinhos</h2>
              <div class="ach-grid">${leaderPosts.filter((p) => p.slug !== post.slug).map(renderProductCard).join('')}</div>
            </section>`
          : ''
      }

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
      <div class="ach-float-title">${escapeHtml(post.name)} • <span style="color:#F472B6;">${escapeHtml(formatPriceBr(post.currentPrice))}</span></div>
      <a href="${escapeHtml(goUrl)}" target="_blank" rel="sponsored nofollow noopener" ${trackAttrs(post, 'review')} class="ach-btn-primary" style="padding:0.45rem 0.9rem; font-size:0.82rem;">Ver na Shopee</a>
      <button type="button" class="ach-float-close" id="ach-float-close" aria-label="Fechar barra">&times;</button>
    </div>
  `;

  return renderShell({
    title,
    description: description,
    canonicalUrl,
    ogImage: ogImg,
    ogAlt: post.editorialTitleH1,
    articleMeta: {
      publishedAt: post.publishedAt,
      updatedAt: post.updatedAt,
      category: post.category,
    },
    jsonLdList: [productLd, reviewLd, faqLd, breadcrumbLd],
    bodyHtml,
    postSlug: post.slug,
  });
}

module.exports = {
  LEADER_REVIEW_SLUGS,
  editorialScore,
  enrichDescription,
  renderVitrinePage,
  renderCategoryPage,
  renderReviewPage,
  getBaseUrl,
};
