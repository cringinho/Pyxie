const {
  TAROT_CATALOG,
  SUIT_CONFIG,
  getCardBySlug,
  getCardByEnglishSlug,
  localizeCard,
} = require('../data/tarotCardsCatalog');
const { buildCardGuide } = require('./tarotCardGuides');
const { renderAchadinhosContextuais } = require('../achadinhos/contextual');
const { contextualInviteHref } = require('../utils/contextualInvite');

/**
 * Páginas públicas de significado das 78 cartas (SEO de cauda longa: "significado carta o louco",
 * "the fool tarot meaning"). O HTML sai pronto do servidor: crawlers e pré-visualizações de link
 * (WhatsApp, Discord, Pinterest) leem tudo sem executar JavaScript.
 *
 * URLs (AGENTS.md §8): /tarot/carta/<slug-pt> é a canônica em PT e /en/tarot/carta/<slug-pt>
 * a versão em inglês, cada uma com canonical autorreferencial e hreflang bidirecional.
 * /tarot/carta/<slug-en> redireciona (301) para /en/tarot/carta/<slug-pt>.
 */

const SITE = 'https://pyxie.com.br';
const HUB_PATH = '/tarot/cartas';
const CARD_PATH = '/tarot/carta';
const CARD_IMAGE_WIDTH = 600;
const CARD_IMAGE_HEIGHT = 1024;

// Overrides de alto CTR baseados no Pulso Diário SEO (GSC posição 4–20)
const SEO_OVERRIDES = {
  'en:a-forca': {
    title: 'Strength Tarot: Upright, Reversed (Rx) & Yes or No',
    description: "Strength Tarot card meaning (Arcana VIII): upright, reversed (Rx), Yes or No verdict, love, inner courage, and career advice in Pyxie's practical guide.",
  },
  'en:o-julgamento': {
    title: 'Judgement Tarot Card: Reversed (Rx), Love & Yes/No | Pyxie',
    description: "Explore the Judgement tarot card meaning upright and reversed (rx): awakening in love, second chances, career calling, and Yes or No on Pyxie.",
  },
  'en:pajem-de-ouros': {
    title: 'Page of Pentacles: Love, Reversed (Rx) & Yes or No',
    description: "Is the Page of Pentacles Yes or No? Quick answers for love, reversed (Rx) meaning, commitment signs, and career advice in Pyxie's Tarot guide.",
  },
  'pt:o-sol': {
    title: 'O Sol no Tarot: Amor, Invertida e Sim ou Não',
    description: 'O Sol no Tarot (Arcano XIX): o que significa no amor, o que muda quando sai invertida e se é sim ou não. Respostas rápidas e guia completo da Pyxie.',
  },
  'pt:o-julgamento': {
    title: 'O Julgamento no Tarot: Significado, Amor e Sim/Não | Pyxie',
    description: 'Descubra o significado da carta O Julgamento no Tarot: interpretações no amor, trabalho, posição invertida e leitura de Sim ou Não no guia da Pyxie.',
  },
  'en:o-sol': {
    title: 'The Sun Tarot: Love, Reversed (Rx) & Yes or No',
    description: "What does The Sun Tarot card (Arcana XIX) mean in love, reversed (Rx), and as a Yes or No answer? Quick answers plus joy and career insights from Pyxie.",
  },
  'en:dez-de-ouros': {
    title: 'Ten of Pentacles Tarot Meaning: Wealth, Family & Love',
    description: "Discover the Ten of Pentacles (X of Pentacles) Tarot meaning: legacy, financial stability, love, and reversed advice in Pyxie's practical Tarot guide.",
  },
  'en:oito-de-paus': {
    title: 'Eight of Wands: Upright, Reversed (Rx) & Yes or No',
    description: "Eight of Wands Tarot meaning upright, reversed (Rx), and Yes or No: fast movement, love messages, delays, and career clarity in Pyxie's Tarot guide.",
  },
  'pt:o-hierofante': {
    title: 'O Hierofante no Tarot: Significado no Amor e Trabalho',
    description: 'Entenda a carta O Hierofante (Arcano V) no Tarot: significado no amor, tradição, conselho prático e carta invertida no guia completo da Pyxie.',
  },
  'en:rei-de-ouros': {
    title: 'King of Pentacles: Love, Reversed (Rx) & Yes or No',
    description: "King of Pentacles Tarot meaning in love, reversed (Rx), and as a Yes or No card: stability, loyal love, and leadership. Quick answers in Pyxie's guide.",
  },
  'en:o-mago': {
    title: 'The Magician Tarot: Reversed (Rx), Love & Yes/No | Pyxie',
    description: "Discover The Magician tarot meaning upright and reversed (rx): love feelings, manifestation, manipulation warnings, and Yes or No answers on Pyxie.",
  },
  'en:rainha-de-espadas': {
    title: 'Queen of Swords: Upright, Reversed (Rx) & Yes/No',
    description: "Queen of Swords upright, reversed (Rx), and Yes or No Tarot meaning: clear boundaries, honest love, independence, and career clarity in Pyxie's guide.",
  },
  'en:a-estrela': {
    title: 'The Star Tarot: Meaning, Love, Reversed & Yes/No',
    description: "Discover The Star tarot card meaning upright and reversed: love, healing, hope, career guidance, and Yes or No answers in Pyxie's interactive guide.",
  },
  'en:rei-de-paus': {
    title: 'King of Wands Reversed & Upright Tarot Card Meaning',
    description: "Uncover the King of Wands reversed and upright Tarot meaning: impulsiveness, bold leadership, love dynamics, and practical advice on Pyxie's guide.",
  },
  'pt:os-namorados': {
    title: 'Os Namorados no Tarot: Amor, Invertida e Sim/Não | Pyxie',
    description: 'Veja o significado da carta Os Namorados no Tarot no amor, escolhas difíceis, posição invertida e leitura de Sim ou Não no guia interativo da Pyxie.',
  },
  'en:dois-de-copas': {
    title: 'Two of Cups Tarot: Love, Reversed & Yes or No | Pyxie',
    description: 'Discover the Two of Cups tarot meaning upright and reversed: love, soulmate connection, reconciliation, career partnerships, and Yes or No on Pyxie.',
  },
  'en:cavaleiro-de-espadas': {
    title: 'Knight of Swords Tarot: Love, Reversed & Yes/No | Pyxie',
    description: 'Explore the Knight of Swords tarot meaning upright and reversed: love feelings, fast action, impulsiveness, career ambition, and Yes or No on Pyxie.',
  },
};

const COPY = {
  pt: {
    htmlLang: 'pt-BR',
    ogLocale: 'pt_BR',
    home: 'Início',
    tarot: 'Tarot',
    hub: 'As 78 cartas',
    cardTitle: '{name} no Tarot: Significado, Amor e Conselho',
    cardH1: '{name}: significado da carta no Tarot',
    cardIntro: '{name} é {position}. Palavras-chave: {keywords}.',
    positionNumbered: 'a carta {num} {group}',
    positionCourt: 'uma carta {group}',
    groupMajor: 'dos Arcanos Maiores',
    groupMinor: 'do {suit}',
    imageAlt: 'Ilustração da carta {name} do Tarot da Pyxie',
    upright: 'Significado em pé',
    reversed: 'Significado invertido (Rx)',
    keywords: 'Palavras-chave',
    quickFacts: 'Resumo rápido da carta',
    factArcana: 'Arcano / Naipe',
    factElement: 'Elemento',
    factYesNo: 'Sim ou Não',
    factArchetype: 'Arquétipo',
    loveTitle: '❤️ {name} no Amor e Relacionamentos',
    careerTitle: '💼 {name} no Trabalho, Estudos e Dinheiro',
    yesNoTitle: '⚖️ {name} no Tarot é Sim ou Não?',
    adviceTitle: '🧭 Conselho Prático e Reflexão',
    faqTitle: '❓ Perguntas Frequentes sobre {name}',
    relatedTitle: '🃏 Outras cartas de {suit}',
    pinButton: '📌 Salvar no Pinterest',
    hyperfokusCta: '📖 Blog Hyperfokus',
    editorialNote: 'Guia editorial original do Oráculo da Pyxie. O Tarot é uma ferramenta simbólica de autoconhecimento e reflexão — não substitui orientação médica, jurídica ou financeira.',
    ctaTitle: 'Tire sua carta do dia gratuitamente',
    ctaBody: 'Use o oráculo interativo online da Pyxie ou tire cartas diárias com álbum colecionável dos 78 arcanos na comunidade do Discord.',
    ctaInvite: 'Conhecer a Pyxie no Discord',
    ctaOnline: 'Tirar uma carta online',
    prev: 'Carta anterior',
    next: 'Próxima carta',
    allCards: 'Ver as 78 cartas',
    switchLang: 'English',
    quickTitle: '⚡ Respostas rápidas',
    qLove: '{name} no amor: o que significa?',
    qReversed: 'O que significa a carta {name} invertida?',
    qYesNo: '{name} é sim ou não?',
    loveCore: 'Mensagem central: {upright}',
    reversedNote: 'Invertida (Rx) não é azar: pede pausa e ajuste antes de agir.',
    hubTitle: 'Significado das 78 cartas do Tarot: Guia Completo • Pyxie',
    hubDescription: 'Guia completo das 78 cartas do Tarot: significado em pé e invertido (Rx), amor, trabalho, Sim ou Não, elementos e conselhos nos Arcanos Maiores e Menores.',
    hubH1: 'Significado das 78 cartas do Tarot',
    hubIntro: 'Explore o guia completo das 78 cartas do Tarot em português: significado em pé e invertido (Rx), leitura no amor, trabalho, resposta de Sim ou Não, elementos e perguntas frequentes.',
    hubGuideTitle: 'Como usar este guia de Tarot',
    hubGuideP1: 'O baralho tradicional de Tarot possui 78 cartas divididas em dois grandes grupos: os 22 Arcanos Maiores, que simbolizam grandes viradas de ciclo e lições profundas da vida, e os 56 Arcanos Menores, organizados nos quatro naipes ligados aos elementos — Paus (Fogo: ação e criatividade), Copas (Água: emoções e vínculos), Espadas (Ar: mente, decisões e verdade) e Ouros (Terra: trabalho, rotina e finanças).',
    hubGuideP2: 'Ao consultar uma carta, observe primeiro a pergunta que você fez e o contexto da tiragem. Cartas em pé mostram a energia fluindo de forma direta; cartas invertidas (Rx) não significam azar automático — geralmente indicam bloqueios internos, excessos ou um convite para pausar e ajustar a rota antes de agir.',
    footer: 'Pyxie • Comunidade, Tarot e Blog Hyperfokus',
    hyperfokus: 'Blog Hyperfokus',
    terms: 'Termos',
    privacy: 'Privacidade',
    wiki: 'Wiki',
  },
  en: {
    htmlLang: 'en',
    ogLocale: 'en_US',
    home: 'Home',
    tarot: 'Tarot',
    hub: 'All 78 cards',
    cardTitle: '{name} Tarot: Upright, Reversed (Rx) & Yes/No',
    cardH1: '{name} tarot card meaning',
    cardIntro: '{name} is {position}. Keywords: {keywords}.',
    positionNumbered: 'card {num} {group}',
    positionCourt: 'a card {group}',
    groupMajor: 'of the Major Arcana',
    groupMinor: 'of the {suit}',
    imageAlt: 'Illustration of the {name} card from the Pyxie Tarot',
    upright: 'Upright meaning',
    reversed: 'Reversed meaning (Rx)',
    keywords: 'Keywords',
    quickFacts: 'Quick card overview',
    factArcana: 'Arcana / Suit',
    factElement: 'Element',
    factYesNo: 'Yes or No',
    factArchetype: 'Archetype',
    loveTitle: '❤️ {name} in Love & Relationships',
    careerTitle: '💼 {name} in Career, Study & Finances',
    yesNoTitle: '⚖️ Is {name} a Yes or No Card?',
    adviceTitle: '🧭 Practical Advice & Reflection',
    faqTitle: '❓ Frequently Asked Questions about {name}',
    relatedTitle: '🃏 More cards from {suit}',
    pinButton: '📌 Save to Pinterest',
    hyperfokusCta: '📖 Hyperfokus Blog',
    editorialNote: 'Original editorial guide by Pyxie Oracle. Tarot is a symbolic tool for self-reflection and creative insight — it does not replace medical, legal, or financial advice.',
    ctaTitle: 'Draw your daily card for free',
    ctaBody: 'Try Pyxie’s interactive online Tarot reading or collect all 78 illustrated arcana in our Discord community.',
    ctaInvite: 'Explore Pyxie on Discord',
    ctaOnline: 'Draw a card online',
    prev: 'Previous card',
    next: 'Next card',
    allCards: 'See all 78 cards',
    switchLang: 'Português',
    quickTitle: '⚡ Quick answers',
    qLove: 'What does {name} mean in love?',
    qReversed: 'What does {name} reversed mean?',
    qYesNo: 'Is {name} a yes or no card?',
    loveCore: 'Core message: {upright}',
    reversedNote: 'Reversed (Rx) is not bad luck: it asks you to pause and adjust before acting.',
    hubTitle: 'All 78 Tarot Card Meanings: Love, Career & Yes/No • Pyxie',
    hubDescription: 'Complete guide to all 78 Tarot cards: upright and reversed (Rx) meanings, love, career, Yes or No answers, elements, and advice for Major and Minor Arcana.',
    hubH1: 'All 78 Tarot card meanings',
    hubIntro: 'Browse the complete guide to all 78 Tarot cards in English: upright and reversed (Rx) meanings, love and career interpretations, Yes or No verdicts, elements, and FAQs.',
    hubGuideTitle: 'How to read this Tarot guide',
    hubGuideP1: 'A traditional Tarot deck holds 78 cards split into two main groups: the 22 Major Arcana, representing major life turning points and universal archetypes, and the 56 Minor Arcana, arranged across four elemental suits — Wands (Fire: creativity and drive), Cups (Water: emotions and bonds), Swords (Air: thought, truth, and choices), and Pentacles (Earth: career, routines, and finances).',
    hubGuideP2: 'When looking up a card, start from the question you asked and the context around it. Upright cards show energy flowing openly; reversed cards (Rx) are not bad luck — they usually highlight an inward block, an imbalance, or a gentle prompt to pause and course-correct before acting.',
    footer: 'Pyxie • Community, Tarot & Hyperfokus Blog',
    hyperfokus: 'Hyperfokus Blog',
    terms: 'Terms',
    privacy: 'Privacy',
    wiki: 'Wiki',
  },
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(value) {
  return String(value).replace(/&/g, '&amp;');
}

/** JSON-LD dentro de <script>: impede que "</script>" no conteúdo feche a tag. */
function jsonLd(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function fill(template, values) {
  return Object.entries(values).reduce((text, [key, value]) => text.replaceAll(`{${key}}`, value), template);
}

/** "O LOUCO" → "O Louco"; preposições ficam em minúsculas ("Ás de Paus"). */
function titleCase(name, lang) {
  const small = lang === 'en' ? new Set(['of', 'the']) : new Set(['de', 'da', 'do', 'das', 'dos']);
  return String(name)
    .toLowerCase()
    .split(' ')
    .map((word, index) => (index > 0 && small.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');
}

function truncate(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

// Prefixo de idioma: PT na raiz, EN em /en (uma URL por idioma, sem ?lang=).
function langPrefix(lang) {
  return lang === 'en' ? '/en' : '';
}

function cardUrl(card, lang = 'pt') {
  return `${SITE}${langPrefix(lang)}${CARD_PATH}/${card.slug}`;
}

function hubUrl(lang = 'pt') {
  return `${SITE}${langPrefix(lang)}${HUB_PATH}`;
}

/** PT usa a arte estática; EN usa a mesma arte renderizada com os textos em inglês. */
function cardImageUrl(card, lang = 'pt') {
  if (lang === 'en') return `${SITE}/api/tarot/card-image?id=${card.id}&lang=en`;
  return `${SITE}/assets/tarot/cards/${card.fileName.replace(/\.webp$/, '.jpg')}`;
}

function suitName(suit, lang) {
  const info = SUIT_CONFIG[suit];
  return lang === 'en' ? info.nameEn : info.namePt;
}

const STYLES = `
  :root { --bg: #07040d; --card: rgba(24, 14, 40, 0.92); --line: rgba(168, 85, 247, 0.28); --violet: #8b5cf6;
    --pink: #ec4899; --gold: #facc15; --text: #f8fafc; --muted: #cbd5e1; --dim: #94a3b8; }
  * { box-sizing: border-box; }
  body { margin: 0; background: radial-gradient(circle at 20% 0%, #1d0f33 0%, var(--bg) 55%); background-color: var(--bg);
    color: var(--text); font-family: 'Outfit', system-ui, sans-serif; line-height: 1.65; }
  a { color: #f0abfc; }
  .wrap { max-width: 980px; margin: 0 auto; padding: 24px 16px 48px; }
  nav.crumbs { font-size: 0.9rem; color: var(--dim); display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  nav.crumbs a { color: var(--muted); text-decoration: none; }
  .top { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 18px; }
  .lang { border: 1px solid var(--line); border-radius: 999px; padding: 6px 14px; text-decoration: none; color: var(--text); font-size: 0.9rem; }
  h1 { font-family: 'Cinzel', serif; font-size: clamp(1.6rem, 5vw, 2.4rem); line-height: 1.2; margin: 8px 0 12px; }
  h2 { font-family: 'Cinzel', serif; font-size: 1.25rem; margin: 0 0 8px; color: #e9d5ff; }
  .card-layout { display: grid; grid-template-columns: minmax(0, 300px) minmax(0, 1fr); gap: 28px; align-items: start; }
  .card-layout img { width: 100%; height: auto; border-radius: 18px; border: 1px solid var(--line); box-shadow: 0 18px 50px rgba(139, 92, 246, 0.25); }
  .panel { background: var(--card); border: 1px solid var(--line); border-radius: 18px; padding: 18px 20px; margin-bottom: 16px; }
  .intro { color: var(--muted); font-size: 1.05rem; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; padding: 0; margin: 0; list-style: none; }
  .chips li { background: rgba(139, 92, 246, 0.18); border: 1px solid var(--line); border-radius: 999px; padding: 4px 12px; font-size: 0.92rem; }
  .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }
  .btn { display: inline-block; padding: 10px 18px; border-radius: 12px; font-weight: 700; text-decoration: none; color: #fff; }
  .btn-primary { background: linear-gradient(135deg, var(--violet), var(--pink)); }
  .btn-pin { background: #be123c; }
  .btn-ghost { border: 1px solid var(--line); }
  .facts-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 10px; }
  .fact-item { background: rgba(139, 92, 246, 0.1); border: 1px solid var(--line); border-radius: 12px; padding: 10px 12px; }
  .fact-label { display: block; font-size: 0.78rem; color: var(--dim); text-transform: uppercase; letter-spacing: 0.04em; }
  .fact-val { font-weight: 700; color: var(--text); font-size: 0.96rem; }
  .badge-yes { color: #86efac; }
  .badge-no { color: #fda4af; }
  .badge-maybe { color: #fde68a; }
  .reflect-list { margin: 12px 0 0; padding-left: 20px; color: var(--muted); }
  .reflect-list li { margin-bottom: 6px; }
  .quick-answers { border-color: rgba(250, 204, 21, 0.45); }
  .quick-answers .qa { border-top: 1px solid var(--line); padding-top: 10px; margin-top: 10px; }
  .quick-answers .qa:first-of-type { border-top: none; margin-top: 4px; padding-top: 0; }
  .quick-answers h3 { margin: 0 0 4px; font-size: 1rem; color: var(--gold); font-family: 'Outfit', system-ui, sans-serif; }
  .quick-answers p { margin: 0; color: var(--muted); }
  .faq-list details { border-top: 1px solid var(--line); padding: 10px 0; }
  .faq-list details:first-of-type { border-top: none; padding-top: 4px; }
  .faq-list summary { cursor: pointer; font-weight: 700; color: var(--text); }
  .faq-list p { margin: 8px 0 2px; color: var(--muted); }
  .related-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 12px; margin-top: 12px; }
  .related-grid a { text-decoration: none; color: var(--text); font-size: 0.84rem; text-align: center; display: block; }
  .related-grid img { width: 100%; height: auto; border-radius: 10px; border: 1px solid var(--line); display: block; margin-bottom: 5px; }
  .editorial-note { font-size: 0.85rem; color: var(--dim); border-top: 1px solid var(--line); padding-top: 14px; margin-top: 18px; }
  .pager { display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-top: 18px; }
  .pager a { text-decoration: none; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 14px; margin-bottom: 26px; }
  .grid a { text-decoration: none; color: var(--text); font-size: 0.88rem; text-align: center; display: block; }
  .grid img { width: 100%; height: auto; border-radius: 10px; border: 1px solid var(--line); display: block; margin-bottom: 6px; }
  footer { margin-top: 36px; color: var(--dim); font-size: 0.88rem; display: flex; flex-wrap: wrap; gap: 14px; }
  footer a { color: var(--muted); }
  @media (max-width: 680px) { .card-layout { grid-template-columns: 1fr; } .card-layout img { max-width: 280px; margin: 0 auto; display: block; } .facts-grid { grid-template-columns: 1fr; } }
`;

function renderHead({ lang, title, description, canonical, ptUrl, enUrl, image, imageAlt, imageWidth, imageHeight, schemas }) {
  const copy = COPY[lang];
  return `<!doctype html>
<html lang="${copy.htmlLang}">
<head>
  <script src="/js/consent.js"></script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-T4CBHKWHH6"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-T4CBHKWHH6');</script>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <meta name="pinterest-rich-pin" content="true" />
  <link rel="canonical" href="${canonical}" />
  <link rel="alternate" hreflang="pt-BR" href="${ptUrl}" />
  <link rel="alternate" hreflang="en" href="${enUrl}" />
  <link rel="alternate" hreflang="x-default" href="${ptUrl}" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="Pyxie" />
  <meta property="og:locale" content="${copy.ogLocale}" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:image" content="${escapeHtml(image)}" />
  <meta property="og:image:width" content="${imageWidth}" />
  <meta property="og:image:height" content="${imageHeight}" />
  <meta property="og:image:alt" content="${escapeHtml(imageAlt)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <meta name="twitter:image" content="${escapeHtml(image)}" />
  <link rel="icon" href="/favicon.ico" />
  <link rel="preconnect" href="https://cdn.discordapp.com" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@700&family=Outfit:wght@400;600;700&display=swap" rel="stylesheet" />
  ${schemas.map((schema) => `<script type="application/ld+json">${jsonLd(schema)}</script>`).join('\n  ')}
  <style>${STYLES}</style>
</head>`;
}

function renderFooter(lang) {
  const copy = COPY[lang];
  const q = langPrefix(lang);
  return `<footer>
      <span>${escapeHtml(copy.footer)}</span>
      <a href="${q}/">${escapeHtml(copy.home)}</a>
      <a href="/hyperfokus">${escapeHtml(copy.hyperfokus)}</a>
      <a href="${q}/wiki">${escapeHtml(copy.wiki)}</a>
      <a href="${q}/termos">${escapeHtml(copy.terms)}</a>
      <a href="${q}/privacidade">${escapeHtml(copy.privacy)}</a>
    </footer>`;
}

function firstSentence(text) {
  const clean = String(text || '').trim();
  const match = clean.match(/^.*?[.!?](?=\s|$)/);
  return match ? match[0] : clean;
}

// Perguntas de amor, invertida e sim/não já respondidas no quadro do topo.
const QUICK_TOPIC_RE = /amor|love|sim ou n[ãa]o|yes or no|invertid|reversed/i;

/**
 * Quadro fixo do topo (plano de SEO, Fase 1): Amor, Invertida e Sim ou Não.
 * O mesmo texto vai para o quadro visível e para o JSON-LD FAQPage.
 */
function buildQuickAnswers({ copy, name, card, guide }) {
  return [
    { id: 'love', q: fill(copy.qLove, { name }), a: `${firstSentence(guide.love)} ${fill(copy.loveCore, { upright: card.upright })}` },
    { id: 'reversed', q: fill(copy.qReversed, { name }), a: `${card.reversed} ${copy.reversedNote}` },
    { id: 'yesno', q: fill(copy.qYesNo, { name }), a: `${guide.yesNo.badge}. ${guide.yesNo.summary}` },
  ];
}

function breadcrumbSchema(lang, items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

function renderCardPage(baseCard, lang = 'pt') {
  const copy = COPY[lang];
  const card = localizeCard(baseCard, lang);
  const name = titleCase(card.name, lang);
  const keywords = card.keywords.join(', ');
  const group = baseCard.suit === 'major'
    ? copy.groupMajor
    : fill(copy.groupMinor, { suit: suitName(baseCard.suit, lang) });
  const isNumbered = /^(0|[IVXL]+)$/.test(String(baseCard.num));
  const position = fill(isNumbered ? copy.positionNumbered : copy.positionCourt, { num: card.num, group });
  const intro = fill(copy.cardIntro, { name, position, keywords });
  const override = SEO_OVERRIDES[`${lang}:${baseCard.slug}`];
  const title = override ? override.title : truncate(fill(copy.cardTitle, { name }), 60);
  const rawDesc = lang === 'en'
    ? `${name} Tarot card meaning: ${card.upright} Explore love, career, reversed (Rx), Yes or No, and practical advice.`
    : `Significado de ${name} no Tarot: ${card.upright} Veja amor, trabalho, invertida (Rx), Sim ou Não e conselho prático.`;
  const description = override ? override.description : truncate(rawDesc, 155);
  const canonical = cardUrl(baseCard, lang);
  const image = cardImageUrl(baseCard, lang);
  const imageAlt = fill(copy.imageAlt, { name });
  const index = TAROT_CATALOG.indexOf(baseCard);
  const prev = TAROT_CATALOG[(index + TAROT_CATALOG.length - 1) % TAROT_CATALOG.length];
  const next = TAROT_CATALOG[(index + 1) % TAROT_CATALOG.length];
  const q = langPrefix(lang);
  const otherLang = lang === 'en' ? 'pt' : 'en';
  const guide = buildCardGuide(baseCard, card, name, lang);
  const quickAnswers = buildQuickAnswers({ copy, name, card, guide });
  const otherFaqs = guide.faqs.filter((f) => !QUICK_TOPIC_RE.test(f.q));
  const inviteHref = escapeHtml(contextualInviteHref('tarot_cta'));
  const currentSuitLabel = suitName(baseCard.suit, lang);

  // 6 cartas relacionadas do mesmo naipe/arcano para malha interna de SEO
  const suitCards = TAROT_CATALOG.filter((c) => c.suit === baseCard.suit && c.id !== baseCard.id);
  const relatedCards = suitCards.slice(0, 6);
  const pinUrl = `https://pinterest.com/pin/create/button/?url=${encodeURIComponent(canonical)}&media=${encodeURIComponent(image)}&description=${encodeURIComponent(`${title} — ${card.upright}`)}`;

  const crumbs = [
    { name: copy.home, url: `${SITE}${q}/` },
    { name: copy.tarot, url: `${SITE}${q}/tarot` },
    { name: copy.hub, url: hubUrl(lang) },
    { name, url: canonical },
  ];

  const schemas = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      name: title,
      headline: fill(copy.cardH1, { name }),
      description,
      inLanguage: copy.htmlLang,
      url: canonical,
      mainEntityOfPage: canonical,
      image: { '@type': 'ImageObject', url: image, width: CARD_IMAGE_WIDTH, height: CARD_IMAGE_HEIGHT },
      keywords,
      about: { '@type': 'Thing', name: `${name} (${card.arcana})` },
      author: { '@type': 'Organization', name: 'Pyxie Oracle', url: SITE },
      isPartOf: { '@type': 'WebSite', name: 'Pyxie', url: SITE },
      publisher: { '@type': 'Organization', name: 'Pyxie', url: SITE },
    },
    breadcrumbSchema(lang, crumbs),
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [...quickAnswers, ...otherFaqs].map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a,
        },
      })),
    },
  ];

  return `${renderHead({
    lang,
    title,
    description,
    canonical,
    ptUrl: cardUrl(baseCard, 'pt'),
    enUrl: cardUrl(baseCard, 'en'),
    image,
    imageAlt,
    imageWidth: CARD_IMAGE_WIDTH,
    imageHeight: CARD_IMAGE_HEIGHT,
    schemas,
  })}
<body>
  <main class="wrap">
    <div class="top">
      <nav class="crumbs" aria-label="breadcrumb">
        <a href="${q}/">${escapeHtml(copy.home)}</a> › <a href="${q}/tarot">${escapeHtml(copy.tarot)}</a> ›
        <a href="${q}${HUB_PATH}">${escapeHtml(copy.hub)}</a> › <span>${escapeHtml(name)}</span>
      </nav>
      <a class="lang" href="${langPrefix(otherLang)}${CARD_PATH}/${baseCard.slug}" hreflang="${COPY[otherLang].htmlLang}">${escapeHtml(copy.switchLang)}</a>
    </div>
    <div class="card-layout">
      <img src="${escapeHtml(image)}" alt="${escapeHtml(imageAlt)}" width="${CARD_IMAGE_WIDTH}" height="${CARD_IMAGE_HEIGHT}" />
      <article>
        <h1>${escapeHtml(fill(copy.cardH1, { name }))}</h1>
        <section id="${lang === 'en' ? 'summary' : 'resumo'}" class="panel quick-answers" aria-label="${escapeHtml(copy.quickTitle)}">
          <h2>${escapeHtml(copy.quickTitle)}</h2>
          ${quickAnswers.map((qa) => `<div class="qa qa-${qa.id}">
            <h3>${escapeHtml(qa.q)}</h3>
            <p>${qa.id === 'yesno' ? `<strong class="badge-${escapeHtml(guide.yesNo.code)}">${escapeHtml(guide.yesNo.badge)}.</strong> ${escapeHtml(guide.yesNo.summary)}` : escapeHtml(qa.a)}</p>
          </div>`).join('\n          ')}
          <div class="actions" style="margin-top:12px;">
            <a class="btn btn-primary" href="${q}/tarot">${escapeHtml(copy.ctaOnline)}</a>
            <a class="btn btn-ghost" href="${inviteHref}" rel="nofollow">${lang === 'en' ? '💜 Join Discord' : '💜 Comunidade Discord'}</a>
          </div>
        </section>
        <nav aria-label="${lang === 'en' ? 'Quick sections' : 'Salto rápido'}" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 14px;padding:10px 14px;border-radius:12px;background:rgba(139,92,246,0.12);border:1px solid var(--line);font-size:0.86rem;">
          <strong style="color:#fde68a;">${lang === 'en' ? 'In this guide:' : 'Neste guia:'}</strong>
          <a href="#${lang === 'en' ? 'love' : 'amor'}" style="text-decoration:none;font-weight:700;">${lang === 'en' ? 'Love Outcome' : 'Amor'}</a> ·
          <a href="#${lang === 'en' ? 'career' : 'trabalho'}" style="text-decoration:none;font-weight:700;">${lang === 'en' ? 'Career' : 'Trabalho'}</a> ·
          <a href="#${lang === 'en' ? 'reversed' : 'invertida'}" style="text-decoration:none;font-weight:700;">${lang === 'en' ? 'Reversed (Rx)' : 'Invertida'}</a> ·
          <a href="#${lang === 'en' ? 'advice' : 'conselho'}" style="text-decoration:none;font-weight:700;">${lang === 'en' ? 'Advice' : 'Conselho'}</a>
        </nav>
        <p class="intro">${escapeHtml(intro)}</p>

        <section class="panel">
          <h2>${escapeHtml(copy.quickFacts)}</h2>
          <div class="facts-grid">
            <div class="fact-item">
              <span class="fact-label">${escapeHtml(copy.factArcana)}</span>
              <span class="fact-val">${escapeHtml(card.arcana)}</span>
            </div>
            <div class="fact-item">
              <span class="fact-label">${escapeHtml(copy.factElement)}</span>
              <span class="fact-val">${escapeHtml(guide.elementEmoji)} ${escapeHtml(guide.element)}</span>
            </div>
            <div class="fact-item">
              <span class="fact-label">${escapeHtml(copy.factYesNo)}</span>
              <span class="fact-val badge-${escapeHtml(guide.yesNo.code)}">${escapeHtml(guide.yesNo.badge)}</span>
            </div>
            <div class="fact-item">
              <span class="fact-label">${escapeHtml(copy.factArchetype)}</span>
              <span class="fact-val">${escapeHtml(guide.archetype)}</span>
            </div>
          </div>
        </section>

        <section class="panel">
          <h2>${escapeHtml(copy.upright)}</h2>
          <p>${escapeHtml(card.upright)}</p>
        </section>

        <section id="${lang === 'en' ? 'reversed' : 'invertida'}" class="panel">
          <h2>${escapeHtml(copy.reversed)}</h2>
          <p>${escapeHtml(card.reversed)}</p>
        </section>

        <section class="panel">
          <h2>${escapeHtml(copy.keywords)}</h2>
          <ul class="chips">${card.keywords.map((kw) => `<li>${escapeHtml(kw)}</li>`).join('')}</ul>
        </section>

        <section id="${lang === 'en' ? 'love' : 'amor'}" class="panel">
          <h2>${escapeHtml(lang === 'en' ? `❤️ ${name} Love Outcome & Reversed Feelings` : fill(copy.loveTitle, { name }))}</h2>
          <p>${escapeHtml(guide.love)}</p>
          <p style="margin-top:10px;padding:10px 12px;border-radius:10px;background:rgba(236,72,153,0.1);border-left:3px solid var(--pink);color:var(--muted);">
            <strong>${lang === 'en' ? 'Reversed in Love (Rx):' : 'No Amor Invertida (Rx):'}</strong> ${escapeHtml(card.reversed)}
          </p>
          <div style="margin-top:12px;padding:12px 14px;border-radius:12px;background:rgba(139,92,246,0.14);border:1px solid var(--line);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
            <span style="font-size:0.9rem;color:var(--muted);">${lang === 'en' ? 'Want to pull a free follow-up card or discuss this reading?' : 'Quer tirar uma carta de clarificação ou conversar sobre essa leitura?'}</span>
            <a class="btn btn-primary" style="padding:7px 14px;font-size:0.86rem;" href="${inviteHref}" rel="nofollow">${lang === 'en' ? '💜 Draw on Discord' : '💜 Tirar no Discord'}</a>
          </div>
        </section>

        <section id="${lang === 'en' ? 'career' : 'trabalho'}" class="panel">
          <h2>${escapeHtml(fill(copy.careerTitle, { name }))}</h2>
          <p>${escapeHtml(guide.career)}</p>
        </section>

        <section class="panel">
          <h2>${escapeHtml(fill(copy.yesNoTitle, { name }))}</h2>
          <p><strong class="badge-${escapeHtml(guide.yesNo.code)}">${escapeHtml(guide.yesNo.badge)}</strong> — ${escapeHtml(guide.yesNo.summary)}</p>
        </section>

        <section id="${lang === 'en' ? 'advice' : 'conselho'}" class="panel">
          <h2>${escapeHtml(copy.adviceTitle)}</h2>
          <p>${escapeHtml(guide.advice)}</p>
          <ul class="reflect-list">${guide.reflections.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}</ul>
        </section>

        ${renderAchadinhosContextuais({ page: 'tarot/carta', lang, path: `${q}${CARD_PATH}/${card.slug}` })}

        <section class="panel faq-list">
          <h2>${escapeHtml(fill(copy.faqTitle, { name }))}</h2>
          ${otherFaqs.map((f) => `<details><summary>${escapeHtml(f.q)}</summary><p>${escapeHtml(f.a)}</p></details>`).join('\n          ')}
        </section>

        <section class="panel">
          <h2>${escapeHtml(copy.ctaTitle)}</h2>
          <p>${escapeHtml(copy.ctaBody)}</p>
          <div class="actions">
            <a class="btn btn-primary" href="${inviteHref}" rel="nofollow">${escapeHtml(copy.ctaInvite)}</a>
            <a class="btn btn-ghost" href="${q}/tarot">${escapeHtml(copy.ctaOnline)}</a>
            <a class="btn btn-pin" href="${escapeHtml(pinUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(copy.pinButton)}</a>
            <a class="btn btn-ghost" href="/hyperfokus">${escapeHtml(copy.hyperfokusCta)}</a>
          </div>
        </section>

        ${lang === 'pt' ? `<section class="panel">
          <h2>🧠 Hiperfoco &amp; Autoconhecimento</h2>
          <p style="color:var(--muted);margin-top:0;">Curte usar o Tarot para refletir sobre foco, emoções e rotina? Explore os guias e ferramentas gratuitas do portal Hyperfokus e da Cringelândia:</p>
          <div class="actions">
            <a class="btn btn-ghost" href="/hyperfokus/brain-rot-ou-tdah-adolescentes-videos-curtos">📱 Brain Rot ou TDAH?</a>
            <a class="btn btn-ghost" href="/hyperfokus/adaptacao-camuflagem-autismo-adulto-diagnostico-tardio">🧩 Adaptação ou Camuflagem</a>
            <a class="btn btn-ghost" href="/hyperfokus/ferramentas">🛠️ Ferramentas ND Grátis</a>
            <a class="btn btn-ghost" href="/cringelandia">💜 Hub Cringelândia</a>
          </div>
        </section>` : ''}

        <section class="panel">
          <h2>${escapeHtml(fill(copy.relatedTitle, { suit: currentSuitLabel }))}</h2>
          <div class="related-grid">
            ${relatedCards.map((relCard) => {
              const relName = titleCase(localizeCard(relCard, lang).name, lang);
              return `<a href="${q}${CARD_PATH}/${relCard.slug}"><img src="${escapeHtml(cardImageUrl(relCard))}" alt="${escapeHtml(fill(copy.imageAlt, { name: relName }))}" width="${CARD_IMAGE_WIDTH}" height="${CARD_IMAGE_HEIGHT}" loading="lazy" />${escapeHtml(relName)}</a>`;
            }).join('\n            ')}
          </div>
        </section>

        <p class="editorial-note">${escapeHtml(copy.editorialNote)}</p>

        <div class="pager">
          <a href="${q}${CARD_PATH}/${prev.slug}">← ${escapeHtml(copy.prev)}: ${escapeHtml(titleCase(localizeCard(prev, lang).name, lang))}</a>
          <a href="${q}${HUB_PATH}">${escapeHtml(copy.allCards)}</a>
          <a href="${q}${CARD_PATH}/${next.slug}">${escapeHtml(copy.next)}: ${escapeHtml(titleCase(localizeCard(next, lang).name, lang))} →</a>
        </div>
      </article>
    </div>
    ${renderFooter(lang)}
  </main>
</body>
</html>`;
}

function renderHubPage(lang = 'pt') {
  const copy = COPY[lang];
  const q = langPrefix(lang);
  const otherLang = lang === 'en' ? 'pt' : 'en';
  const canonical = hubUrl(lang);
  const cover = cardImageUrl(TAROT_CATALOG[0]);

  const sections = Object.keys(SUIT_CONFIG).map((suit) => {
    const cards = TAROT_CATALOG.filter((card) => card.suit === suit);
    const items = cards.map((baseCard) => {
      const name = titleCase(localizeCard(baseCard, lang).name, lang);
      return `<a href="${q}${CARD_PATH}/${baseCard.slug}"><img src="${cardImageUrl(baseCard)}" alt="${escapeHtml(fill(copy.imageAlt, { name }))}" width="${CARD_IMAGE_WIDTH}" height="${CARD_IMAGE_HEIGHT}" loading="lazy" />${escapeHtml(name)}</a>`;
    }).join('\n        ');
    return `<section>
      <h2>${escapeHtml(suitName(suit, lang))}</h2>
      <div class="grid">
        ${items}
      </div>
    </section>`;
  }).join('\n    ');

  const schemas = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: copy.hubTitle,
      description: copy.hubDescription,
      inLanguage: copy.htmlLang,
      url: canonical,
      isPartOf: { '@type': 'WebSite', name: 'Pyxie', url: SITE },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: TAROT_CATALOG.length,
        itemListElement: TAROT_CATALOG.map((card, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: titleCase(localizeCard(card, lang).name, lang),
          url: cardUrl(card, lang),
        })),
      },
    },
    breadcrumbSchema(lang, [
      { name: copy.home, url: `${SITE}${q}/` },
      { name: copy.tarot, url: `${SITE}${q}/tarot` },
      { name: copy.hub, url: canonical },
    ]),
  ];

  return `${renderHead({
    lang,
    title: copy.hubTitle,
    description: copy.hubDescription,
    canonical,
    ptUrl: hubUrl('pt'),
    enUrl: hubUrl('en'),
    image: cover,
    imageAlt: fill(copy.imageAlt, { name: titleCase(localizeCard(TAROT_CATALOG[0], lang).name, lang) }),
    imageWidth: CARD_IMAGE_WIDTH,
    imageHeight: CARD_IMAGE_HEIGHT,
    schemas,
  })}
<body>
  <main class="wrap">
    <div class="top">
      <nav class="crumbs" aria-label="breadcrumb">
        <a href="${q}/">${escapeHtml(copy.home)}</a> › <a href="${q}/tarot">${escapeHtml(copy.tarot)}</a> › <span>${escapeHtml(copy.hub)}</span>
      </nav>
      <a class="lang" href="${langPrefix(otherLang)}${HUB_PATH}" hreflang="${COPY[otherLang].htmlLang}">${escapeHtml(copy.switchLang)}</a>
    </div>
    <h1>${escapeHtml(copy.hubH1)}</h1>
    <p class="intro">${escapeHtml(copy.hubIntro)}</p>
    <div class="actions" style="margin-bottom: 20px;">
      <a class="btn btn-primary" href="${escapeHtml(contextualInviteHref('tarot_cta'))}" rel="nofollow">${escapeHtml(copy.ctaInvite)}</a>
      <a class="btn btn-ghost" href="${q}/tarot">${escapeHtml(copy.ctaOnline)}</a>
      <a class="btn btn-ghost" href="/hyperfokus">${escapeHtml(copy.hyperfokusCta)}</a>
    </div>
    <section class="panel" style="margin-bottom: 24px;">
      <h2>${escapeHtml(copy.hubGuideTitle)}</h2>
      <p>${escapeHtml(copy.hubGuideP1)}</p>
      <p>${escapeHtml(copy.hubGuideP2)}</p>
    </section>
    ${sections}
    ${renderFooter(lang)}
  </main>
</body>
</html>`;
}

/** Todas as URLs públicas das páginas de cartas (índice + 78), nas duas línguas. */
function getAllTarotPageUrls() {
  const urls = [hubUrl('pt'), hubUrl('en')];
  for (const card of TAROT_CATALOG) {
    urls.push(cardUrl(card, 'pt'), cardUrl(card, 'en'));
  }
  return urls;
}

/** Bloco <url> do sitemap para o índice e as 78 cartas, com hreflang bidirecional. */
function buildSitemapEntries(lastmod) {
  const entry = (loc, page, lang) => `  <url>
    <loc>${loc}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${page.priority}</priority>
    <xhtml:link rel="alternate" hreflang="pt-BR" href="${page.pt}" />
    <xhtml:link rel="alternate" hreflang="en" href="${page.en}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${page.pt}" />
    <image:image>
      <image:loc>${escapeXml(cardImageUrl(page.card, lang))}</image:loc>
    </image:image>
  </url>`;
  const pages = [
    { pt: hubUrl('pt'), en: hubUrl('en'), priority: '0.85', card: TAROT_CATALOG[0] },
    ...TAROT_CATALOG.map((card) => ({ pt: cardUrl(card, 'pt'), en: cardUrl(card, 'en'), priority: '0.7', card })),
  ];
  return pages.flatMap((page) => [entry(page.pt, page, 'pt'), entry(page.en, page, 'en')]).join('\n');
}

/** Resolve a URL pedida: carta em PT, redirecionamento do slug em inglês ou nada. */
function resolveCardRequest(slug) {
  const card = getCardBySlug(slug);
  if (card) return { card };
  const english = getCardByEnglishSlug(slug);
  if (english) return { redirect: `${langPrefix('en')}${CARD_PATH}/${english.slug}` };
  return {};
}

module.exports = {
  HUB_PATH,
  CARD_PATH,
  cardUrl,
  hubUrl,
  renderCardPage,
  renderHubPage,
  resolveCardRequest,
  getAllTarotPageUrls,
  buildSitemapEntries,
  titleCase,
};
