/**
 * Coleções temáticas dos Achadinhos (plano de SEO, Fase 4 ampliada).
 *
 * Fonte única: os posts reais do portal (SQLite em data/achadinhos, alimentado pelo webhook do Muse).
 * Nada de produto inventado: uma coleção mostra só posts ativos que
 *   1. estão na curadoria abaixo (CURATED, com micro-review escrita em PT e EN), ou
 *   2. casam com as palavras-chave da coleção (produto novo que chegou pelo webhook). Nesse caso a
 *      micro-review sai dos campos do próprio post (para quem, veredito, primeiro contra), só em PT.
 * Coleção sem item fica fora do sitemap e com noindex (página fina não vai para o índice).
 */
const db = require('./database');

function norm(str = '') {
  return String(str || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

/** Coleções e sub-temas (o sub-tema é o que o bloco contextual puxa). */
const COLLECTIONS = [
  {
    key: 'alivio-sensorial',
    slug: { pt: 'alivio-sensorial', en: 'sensory-relief' },
    categoria: 'sensorial',
    emoji: '🎧',
    name: { pt: 'Alívio Sensorial', en: 'Sensory Relief' },
    title: {
      pt: 'Alívio Sensorial: abafadores, luz quente e conforto para sobrecarga',
      en: 'Sensory Relief: ear defenders, warm light and comfort for overload',
    },
    description: {
      pt: 'Curadoria de itens da Shopee para quem sente barulho e luz demais: abafadores, protetores, fones com ANC e luz quente, com prós e pontos de atenção.',
      en: 'Shopee picks for people who feel too much noise and light: ear defenders, earplugs, ANC headphones and warm light, with honest caveats.',
    },
    intro: {
      pt: 'Para quem vive com o volume do mundo alto demais. Cada item entrou porque ajuda a baixar o estímulo (som ou luz) no dia a dia, e cada um traz o ponto de atenção que a gente achou nas avaliações reais.',
      en: 'For people living with the world turned up too loud. Each item made the list because it helps lower everyday input (sound or light), and each one shows the caveat we found in real reviews.',
    },
    subs: {
      auditivo: ['abafador', 'protetor auricular', 'protetor de ouvido', 'tampao de ouvido', 'plug de ouvido', 'cancelamento de ruido', 'fone com cancelamento', 'earplug', 'earmuff'],
      // Luz entra só pela curadoria: "branco quente" casaria com pisca-pisca de Natal.
      luz: [],
    },
    glossary: ['hipersensibilidade-auditiva', 'sobrecarga-sensorial'],
  },
  {
    key: 'foco-rotina-stimming',
    slug: { pt: 'foco-rotina-stimming', en: 'focus-routine-stimming' },
    categoria: 'foco_tdah',
    emoji: '⏱️',
    name: { pt: 'Foco, Rotina e Stimming', en: 'Focus, Routine and Stimming' },
    title: {
      pt: 'Foco, Rotina e Stimming: timers visuais, fidgets silenciosos e quadros',
      en: 'Focus, Routine and Stimming: visual timers, quiet fidgets and routine boards',
    },
    description: {
      pt: 'Timers visuais, fidgets silenciosos e quadros de rotina da Shopee para TDAH e autismo, com para quem ajuda e ponto de atenção em cada item.',
      en: 'Visual timers, quiet fidgets and routine boards from Shopee for ADHD and autism, with who it helps and a caveat for each item.',
    },
    intro: {
      pt: 'Ferramentas físicas para o cérebro que se perde no tempo ou precisa mexer as mãos para regular. Entram só itens que ajudam de verdade a começar, manter o foco ou fazer stim sem incomodar ninguém.',
      en: 'Physical tools for brains that lose track of time or need busy hands to regulate. Only items that really help to start, keep focus or stim quietly make the list.',
    },
    subs: {
      foco: ['timer visual', 'temporizador', 'cronometro', 'relogio visual', 'pomodoro', 'quadro de rotina', 'quadro de tarefas', 'planner'],
      fidgets: ['fidget', 'pop it', 'anti estresse', 'antiestresse', 'anti-stress', 'squishy', 'spinner', 'cubo anti', 'brinquedo sensorial'],
    },
    glossary: ['stimming', 'meltdown'],
  },
  {
    key: 'tarot-bem-estar',
    slug: { pt: 'tarot-bem-estar', en: 'tarot-wellbeing' },
    categoria: 'tarot',
    emoji: '🔮',
    name: { pt: 'Tarot e Bem-estar', en: 'Tarot and Wellbeing' },
    title: {
      pt: 'Tarot e Bem-estar: baralhos para iniciantes, panos e diários',
      en: 'Tarot and Wellbeing: beginner decks, reading cloths and journals',
    },
    description: {
      pt: 'Baralhos de tarot para iniciantes, panos de leitura e diários da Shopee, escolhidos para quem usa o tarot como reflexão, com ponto de atenção em cada item.',
      en: 'Beginner tarot decks, reading cloths and journals from Shopee, picked for people who use tarot for reflection, each with a caveat.',
    },
    intro: {
      pt: 'Para quem usa o tarot como pausa e conversa consigo. Entram baralhos legíveis para começar, panos para a tiragem e diários para anotar o que a carta despertou.',
      en: 'For people who use tarot as a pause and a talk with themselves. Readable starter decks, cloths for the spread and journals to write down what the card stirred up.',
    },
    subs: {
      baralhos: ['tarot', 'taro ', 'baralho cigano', 'oraculo', 'pano de tarot', 'toalha de tarot', 'diario de tarot', 'caderno de tarot'],
    },
    glossary: [],
  },
];

const BY_KEY = new Map(COLLECTIONS.map((c) => [c.key, c]));

/**
 * Curadoria manual (slug do post → coleção, sub-tema e micro-review PT/EN).
 * O texto parte do que o próprio post e as avaliações reais dizem; nada de promessa terapêutica.
 */
const CURATED = {
  'abajur-led-recarregavel-retratil-vale-a-pena': {
    collection: 'alivio-sensorial',
    sub: 'luz',
    review: {
      pt: {
        forWho: 'Quem se incomoda com a luz branca forte do teto e quer uma luz de mesa no tom quente para desacelerar à noite ou ler.',
        why: 'Tem três tons (quente, neutro e frio) com toque, funciona sem fio e custa menos de R$ 30.',
        watch: 'Há relatos de unidade com defeito e a bateria não tem autonomia informada: teste assim que chegar.',
      },
      en: {
        forWho: 'People bothered by harsh white ceiling light who want a warm desk lamp to wind down at night or read.',
        why: 'Three touch-controlled tones (warm, neutral and cool), cordless, and under R$ 30.',
        watch: 'Some buyers got faulty units and battery life is not stated: test it as soon as it arrives.',
      },
    },
  },
  'fio-de-fada-led-2m-branco-quente-vale-a-pena': {
    collection: 'alivio-sensorial',
    sub: 'luz',
    review: {
      pt: {
        forWho: 'Quem quer uma luz baixa e quente num canto de descanso do quarto, sem depender de tomada.',
        why: 'Luz branco quente a pilha, R$ 5 por fio e nota 5,0 em milhares de avaliações.',
        watch: 'A pilha acaba rápido com uso contínuo e o fio é frágil; há relato de cor errada no envio.',
      },
      en: {
        forWho: 'People who want a low, warm light in a rest corner of the bedroom, no outlet needed.',
        why: 'Battery-powered warm white light, about R$ 5 per string, rated 5.0 across thousands of reviews.',
        watch: 'Batteries drain fast with constant use and the wire is fragile; one buyer got the wrong color.',
      },
    },
  },
  'vela-led-eletronica-efeito-chama-vale-a-pena': {
    collection: 'alivio-sensorial',
    sub: 'luz',
    review: {
      pt: {
        forWho: 'Quem se acalma com luz de vela, mas quer zero fogo, fumaça e cheiro por perto.',
        why: 'Efeito de chama sem risco, seguro perto de criança e pet, com nota 4,9.',
        watch: 'A chama pisca de propósito: se luz tremulando te incomoda, prefira o abajur. Confira o acabamento na chegada.',
      },
      en: {
        forWho: 'People who find candlelight calming but want no fire, smoke or scent around.',
        why: 'Flame effect with no risk, safe around kids and pets, rated 4.9.',
        watch: 'The flame flickers on purpose: if flickering light bothers you, pick the lamp instead. Check the finish on arrival.',
      },
    },
  },
  'garrafa-termica-watersy-500ml-vale-a-pena': {
    collection: 'foco-rotina-stimming',
    sub: 'foco',
    review: {
      pt: {
        forWho: 'Quem estuda ou trabalha em sessões longas e esquece de beber água: a garrafa fica na mesa de foco e dispensa levantar toda hora.',
        why: 'Inox 304 de 500 ml por R$ 29,89, nota 5,0 e 80 mil+ vendidos; 104 avaliações com foto elogiam material e conservação.',
        watch: 'As 24 horas gelada são promessa da loja, sem teste independente. Algumas cores estavam esgotadas e houve relato de cor errada no envio.',
      },
      en: {
        forWho: 'People who study or work in long sessions and forget to drink water: the bottle stays on the focus desk so you do not keep getting up.',
        why: '500 ml 304 stainless steel for R$ 29.89, rated 5.0 with 80k+ sold; 104 photo reviews praise the material and temperature retention.',
        watch: 'The 24-hour cold claim comes from the store listing, with no independent test. Some colors were sold out and one buyer got the wrong color.',
      },
    },
  },
  'fone-bluetooth-inova-fon-12967-vale-a-pena': {
    collection: 'foco-rotina-stimming',
    sub: 'foco',
    review: {
      pt: {
        forWho: 'Quem usa música ou som de fundo para entrar no foco e faz body doubling por chamada, sem pagar preço de fone premium.',
        why: 'Nota 4,9 e 10 mil+ vendidos por R$ 56,98, com graves e bateria elogiados no uso diário.',
        watch: 'Latência relatada nas avaliações: não é fone gamer nem de treino, a fixação é fraca em movimento e há relatos pontuais de um lado parar cedo.',
      },
      en: {
        forWho: 'People who use music or background sound to get into focus and do body doubling calls, without paying premium earbud prices.',
        why: 'Rated 4.9 with 10k+ sold for R$ 56.98, with bass and battery praised in daily use.',
        watch: 'Reviews report latency: not a gaming or workout earbud, the fit is loose when moving, and a few buyers had one side stop working early.',
      },
    },
  },
};

const CACHE_MS = 120000;
let cache = { at: 0, posts: null };
let postsProvider = null;

/** Para testes: troca a origem dos posts (função que devolve a lista hidratada). */
function setPostsProvider(fn) {
  postsProvider = typeof fn === 'function' ? fn : null;
  cache = { at: 0, posts: null };
}

function loadActivePosts() {
  const now = Date.now();
  if (cache.posts && now - cache.at < CACHE_MS) return cache.posts;
  let posts = [];
  try {
    posts = postsProvider ? postsProvider() : db.listPosts({ status: 'active', sort: 'recent', limit: 300 }).posts;
  } catch (_) {
    posts = [];
  }
  posts = (posts || []).filter((p) => p && p.status !== 'broken' && p.linkStatus !== 'broken' && p.affiliateUrl);
  cache = { at: now, posts };
  return posts;
}

function haystack(post) {
  return norm(` ${post.name || ''} ${(post.tags || []).join(' ')} ${post.primaryKeyword || ''} `);
}

function matchSub(collection, post) {
  const text = haystack(post);
  for (const [sub, words] of Object.entries(collection.subs)) {
    if (words.some((w) => text.includes(norm(w)))) return sub;
  }
  return null;
}

function firstSentence(text = '') {
  const s = String(text || '').trim();
  const m = s.match(/^.+?[.!?](\s|$)/);
  return (m ? m[0] : s).trim();
}

function autoReview(post) {
  return {
    forWho: firstSentence(post.whoShouldBuy),
    why: firstSentence(post.verdict),
    watch: String((post.cons || [])[0] || '').trim(),
  };
}

/** Itens de uma coleção: [{ post, sub, review, reviewLang }]. Mais clicados primeiro. */
function getCollectionItems(key, { lang = 'pt', sub = null, limit = 0 } = {}) {
  const collection = BY_KEY.get(key);
  if (!collection) return [];
  const items = [];
  for (const post of loadActivePosts()) {
    const curated = CURATED[post.slug];
    let entry = null;
    if (curated) {
      if (curated.collection !== key) continue;
      entry = { post, sub: curated.sub, review: curated.review[lang] || curated.review.pt, reviewLang: curated.review[lang] ? lang : 'pt' };
    } else {
      const matched = matchSub(collection, post);
      if (!matched) continue;
      const review = autoReview(post);
      if (!review.forWho || !review.why || !review.watch) continue;
      entry = { post, sub: matched, review, reviewLang: 'pt' };
    }
    if (sub && entry.sub !== sub) continue;
    items.push(entry);
  }
  items.sort((a, b) => (b.post.clicksCount || 0) - (a.post.clicksCount || 0) || a.post.id - b.post.id);
  return limit > 0 ? items.slice(0, limit) : items;
}

function getCollection(key) {
  return BY_KEY.get(key) || null;
}

function findCollectionBySlug(slug, lang = 'pt') {
  return COLLECTIONS.find((c) => c.slug[lang] === slug) || null;
}

function collectionPath(collection, lang = 'pt') {
  return lang === 'en'
    ? `/en/achadinhos/collections/${collection.slug.en}`
    : `/achadinhos/colecao/${collection.slug.pt}`;
}

/** Categoria do evento GA4 de um post: a da coleção em que ele está, senão a categoria do portal. */
function categoriaForPost(post) {
  const curated = post && CURATED[post.slug];
  if (curated) return BY_KEY.get(curated.collection).categoria;
  for (const c of COLLECTIONS) {
    if (post && matchSub(c, post)) return c.categoria;
  }
  return String(post?.categorySlug || 'geral').replace(/-/g, '_');
}

module.exports = {
  COLLECTIONS,
  CURATED,
  getCollection,
  getCollectionItems,
  findCollectionBySlug,
  collectionPath,
  categoriaForPost,
  setPostsProvider,
};
