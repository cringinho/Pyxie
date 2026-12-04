const shopeeManager = require('../../services/shopeeManager');

const TAG_KEYWORD_MAP = {
  autismo: ['sensorial', 'fidget', 'abafador', 'fone', 'headphone', 'luminaria', 'abajur', 'pelucia', 'almofada', 'difusor'],
  neurodivergencia: ['abafador', 'fone', 'fidget', 'luminaria', 'planner', 'timer', 'almofada', 'oculos luz azul', 'difusor', 'organizador'],
  tdah: ['planner', 'timer', 'caderno', 'caneta', 'fidget', 'organizador', 'fone', 'garrafa', 'suporte'],
  sensorial: ['abafador', 'fidget', 'luminaria', 'fone', 'almofada', 'difusor', 'pelucia'],
  'saude mental': ['difusor', 'luminaria', 'almofada', 'garrafa', 'livro', 'abajur', 'fone'],
  educacao: ['planner', 'caderno', 'caneta', 'timer', 'suporte', 'livro', 'garrafa', 'oculos luz azul'],
  produtividade: ['planner', 'timer', 'organizador', 'teclado', 'mouse', 'suporte', 'luminaria', 'garrafa'],
  'cultura pop': ['pelucia', 'anime', 'headset', 'luminaria', 'fone', 'livro', 'caneca'],
  'cultura digital': ['teclado', 'mouse', 'headset', 'oculos luz azul', 'suporte', 'luminaria', 'fone'],
  comunidade: ['headset', 'fone', 'microfone', 'luminaria', 'caneca', 'almofada'],
  arte: ['mesa digitalizadora', 'caderno', 'caneta', 'luminaria', 'organizador', 'papelaria'],
  ciencia: ['livro', 'planner', 'luminaria', 'oculos luz azul', 'garrafa', 'suporte'],
  relacionamentos: ['livro', 'difusor', 'luminaria', 'almofada', 'caneca'],
  identidade: ['livro', 'luminaria', 'pelucia', 'caderno', 'fone'],
  saude: ['cha', 'garrafa', 'almofada', 'postura', 'difusor'],
  tecnologia: ['teclado', 'mouse', 'fone', 'suporte', 'cabo', 'hub', 'led'],
  programacao: ['teclado', 'mecanico', 'mouse', 'monitor', 'suporte', 'cafe'],
  setup: ['deskpad', 'led', 'suporte', 'teclado', 'mouse', 'organizador', 'tapete'],
  games: ['headset', 'controle', 'mousepad', 'suporte', 'jogo', 'figura', 'teclado'],
  livros: ['marcador', 'luminaria', 'estante', 'aparador', 'livro'],
  papelaria: ['caderno', 'caneta', 'planner', 'adesivo', 'post-it'],
  botanica: ['vaso', 'planta', 'regador', 'semente', 'jardim'],
  musica: ['fone', 'headphone', 'palheta', 'suporte', 'microfone'],
  neurociencia: ['livro', 'luminaria', 'fone', 'headphone', 'planner', 'oculos luz azul', 'suporte'],
  cerebro: ['livro', 'luminaria', 'oculos luz azul', 'fone', 'planner', 'cha', 'garrafa'],
  sono: ['almofada', 'manta', 'difusor', 'luminaria', 'abajur', 'cha', 'pelucia'],
  'dor cronica': ['almofada', 'manta', 'suporte', 'postura', 'difusor', 'cha'],
  foco: ['timer', 'planner', 'fone', 'headphone', 'abafador', 'oculos luz azul', 'organizador'],
  estudo: ['caderno', 'caneta', 'planner', 'luminaria', 'suporte', 'marcador', 'garrafa'],
  animais: ['pelucia', 'capivara', 'gato', 'caneca', 'almofada'],
  acessibilidade: ['fone', 'abafador', 'suporte', 'luminaria', 'almofada', 'teclado'],
  conquistas: ['planner', 'caderno', 'caneta', 'livro', 'suporte'],
  rotina: ['planner', 'timer', 'organizador', 'garrafa', 'caneca', 'luminaria'],
};

function norm(str = '') {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Preserva 100% do rastreamento de afiliado da Shopee:
 * - NUNCA sobrescreve `utm_source` ou `utm_medium` (isso quebraria links afiliados longos!).
 * - Em `shope.ee/an_redir`, anexa `affiliate_id` (se configurado) e `sub_id` da campanha.
 */
function buildTrackedLink(url, campaign = 'blog') {
  const raw = String(url || '').trim();
  if (!raw || !/^https?:\/\//i.test(raw)) return 'https://s.shopee.com.br/BU6Bod6Sw';
  try {
    const cfg = shopeeManager.getFeedConfig ? shopeeManager.getFeedConfig() : {};
    const subId = `pyxie_${norm(campaign).replace(/[^a-z0-9]+/g, '_').slice(0, 32) || 'blog'}`;
    return shopeeManager.buildAffiliateUrl
      ? shopeeManager.buildAffiliateUrl(raw, cfg.affiliateId || '', subId)
      : raw;
  } catch (_) {
    return raw;
  }
}

/**
 * Retorna produtos Shopee contextualizados para o conteúdo da página (tags + título + texto),
 * com `rel="sponsored nofollow"` e suporte a `excludeIds` para não repetir itens entre lateral e inline.
 * Retrocompatível com `getContextualProducts(tags, limit)`.
 */
function getContextualProducts(tagsOrOpts = [], limitArg = 3) {
  try {
    const opts = Array.isArray(tagsOrOpts)
      ? { tags: tagsOrOpts, limit: limitArg }
      : (tagsOrOpts && typeof tagsOrOpts === 'object' ? tagsOrOpts : { tags: [], limit: limitArg });

    const tags = Array.isArray(opts.tags) ? opts.tags : [];
    const limit = Math.max(1, Number(opts.limit) || 3);
    const excludeSet = new Set((opts.excludeIds || []).map((x) => String(x)));
    const contextBlob = norm(`${opts.title || ''} ${String(opts.content || '').slice(0, 1200)}`);

    const allActive = shopeeManager.getActiveItems({ shuffle: true, limit: 250 })
      .filter((item) => !excludeSet.has(String(item.id)));
    if (!allActive || allActive.length === 0) return [];

    const lowerTags = tags.map((t) => norm(t)).filter(Boolean);
    const expandedKeywords = new Set(lowerTags);

    for (const tag of lowerTags) {
      if (TAG_KEYWORD_MAP[tag]) {
        for (const kw of TAG_KEYWORD_MAP[tag]) expandedKeywords.add(norm(kw));
      }
    }

    // Extrai sinais semânticos do próprio título e texto do artigo
    for (const [topic, kws] of Object.entries(TAG_KEYWORD_MAP)) {
      if (contextBlob.includes(topic)) {
        expandedKeywords.add(topic);
        for (const kw of kws) expandedKeywords.add(norm(kw));
      }
    }

    const scored = allActive.map((item) => {
      const itemText = norm(`${item.titulo || ''} ${item.tag || ''} ${item.categoria || ''} ${item.descricao || ''}`);
      let score = 0;
      for (const kw of expandedKeywords) {
        if (kw.length >= 3 && itemText.includes(kw)) score += 3;
      }
      // Bônus leve para itens bem avaliados, com desconto e maior comissão afiliada (desempate para renda passiva)
      if (item.desconto) score += 0.5;
      if (parseFloat(item.avaliacao) >= 4.8) score += 0.5;
      const commPct = parseFloat(String(item.taxa_comissao || '').replace('%', '').replace(',', '.')) || 0;
      if (commPct >= 25) score += 0.8;
      else if (commPct >= 15) score += 0.4;
      return { item, score };
    });

    scored.sort((a, b) => b.score - a.score);

    const selected = scored.slice(0, limit).map((s) => s.item);
    return selected.map((item) => ({
      id: item.id,
      titulo: item.titulo,
      preco: item.preco || 'Confira na loja',
      desconto: item.desconto || '',
      avaliacao: item.avaliacao || '',
      loja: item.loja || 'Shopee',
      tag: item.tag || '',
      imagem: item.imagem || '/assets/pyxie/sticker/sticker_star.png',
      link: buildTrackedLink(item.link || item.productLink || 'https://s.shopee.com.br/BU6Bod6Sw', lowerTags[0] || 'blog'),
      rel: 'sponsored nofollow',
    }));
  } catch (err) {
    console.warn('[Hyperfokus:ShopeeContext] Erro ao carregar itens contextuais:', err.message);
    return [];
  }
}

module.exports = {
  getContextualProducts,
  buildTrackedLink,
  TAG_KEYWORD_MAP,
};
