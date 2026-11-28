/**
 * Conteúdo editorial estruturado (PT-BR e EN) para todas as 78 cartas do Tarot.
 * Fornece: elemento, arquétipo/numerologia, veredito Sim/Não, leituras de Amor,
 * Trabalho/Finanças, Conselho Prático, perguntas de reflexão e FAQ (FAQPage JSON-LD)
 * para páginas de cauda longa com profundidade editorial real (SEO + Pinterest + AdSense).
 */

const SUIT_META = {
  major: {
    pt: {
      element: 'Espírito e Arquétipo',
      elementEmoji: '✨',
      domain: 'grandes viradas de ciclo, lições de vida e amadurecimento pessoal',
      loveContext: 'vínculos marcantes, decisões de longo prazo e alinhamento emocional profundo',
      workContext: 'vocação, propósito, mudanças estruturais de carreira e escolhas determinantes',
      adviceContext: 'olhar o cenário amplo em vez de reagir apenas ao impulso do dia',
    },
    en: {
      element: 'Spirit & Archetype',
      elementEmoji: '✨',
      domain: 'major turning points, life lessons, and deep personal growth',
      loveContext: 'defining bonds, long-term relationship choices, and deep emotional alignment',
      workContext: 'calling, purpose, structural career shifts, and milestone decisions',
      adviceContext: 'stepping back to see the bigger arc instead of reacting to short-term noise',
    },
  },
  wands: {
    pt: {
      element: 'Fogo',
      elementEmoji: '🔥',
      domain: 'energia criativa, iniciativa, coragem, paixão e movimento',
      loveContext: 'atração intensa, química, entusiasmo e iniciativa afetiva',
      workContext: 'projetos autorais, empreendedorismo, liderança e ritmo de execução',
      adviceContext: 'direcionar seu impulso criativo para ações concretas antes que a chama se disperse',
    },
    en: {
      element: 'Fire',
      elementEmoji: '🔥',
      domain: 'creative drive, initiative, courage, passion, and momentum',
      loveContext: 'magnetic attraction, spark, enthusiasm, and bold romantic initiative',
      workContext: 'creative projects, entrepreneurship, leadership, and execution speed',
      adviceContext: 'channeling your creative spark into concrete action before the momentum scatters',
    },
  },
  cups: {
    pt: {
      element: 'Água',
      elementEmoji: '💧',
      domain: 'sentimentos, intuição, vínculos, empatia e mundo interior',
      loveContext: 'afetividade, reciprocidade, vulnerabilidade e cura emocional',
      workContext: 'clima da equipe, trabalhos criativos ou de cuidado e satisfação pessoal com o que você faz',
      adviceContext: 'escutar o que você realmente sente sem idealizar demais nem fugir da conversa honesta',
    },
    en: {
      element: 'Water',
      elementEmoji: '💧',
      domain: 'emotions, intuition, relationships, empathy, and inner life',
      loveContext: 'affection, reciprocity, emotional safety, and heartfelt connection',
      workContext: 'team chemistry, creative or helping vocations, and emotional fulfillment at work',
      adviceContext: 'listening honestly to your feelings without falling into wishful thinking or avoidance',
    },
  },
  swords: {
    pt: {
      element: 'Ar',
      elementEmoji: '🌬️',
      domain: 'pensamento, clareza mental, comunicação, decisões e verdade',
      loveContext: 'diálogo franco, limites claros, honestidade e superação de mal-entendidos',
      workContext: 'estratégia, negociação, análise lógica, contratos e resolução de conflitos',
      adviceContext: 'separar fatos de ansiedade para tomar decisões lúcidas e comunicá-las com firmeza',
    },
    en: {
      element: 'Air',
      elementEmoji: '🌬️',
      domain: 'thought, mental clarity, communication, decisions, and truth',
      loveContext: 'honest conversation, clear boundaries, clarity, and cutting through misunderstandings',
      workContext: 'strategy, negotiation, analytical problem-solving, contracts, and conflict resolution',
      adviceContext: 'separating facts from overthinking so you can decide clearly and speak with precision',
    },
  },
  pentacles: {
    pt: {
      element: 'Terra',
      elementEmoji: '🌿',
      domain: 'vida prática, finanças, rotina, saúde, trabalho e construção duradoura',
      loveContext: 'constância, cuidado concreto, estabilidade no dia a dia e compromisso real',
      workContext: 'renda, disciplina técnica, crescimento sustentável, investimentos e reputação profissional',
      adviceContext: 'valorizar consistência, planejamento realista e passos pequenos que se acumulam no tempo',
    },
    en: {
      element: 'Earth',
      elementEmoji: '🌿',
      domain: 'practical life, finances, routines, health, craftsmanship, and lasting foundations',
      loveContext: 'reliability, everyday care, loyalty, and grounded long-term commitment',
      workContext: 'income, technical mastery, sustainable growth, budgeting, and solid career reputation',
      adviceContext: 'favoring steady consistency, realistic planning, and small steps that compound over time',
    },
  },
};

const YES_IDS = new Set([
  'major_00', 'major_01', 'major_03', 'major_04', 'major_06', 'major_07', 'major_08', 'major_10', 'major_11', 'major_14', 'major_17', 'major_19', 'major_20', 'major_21',
  'wands_01', 'wands_03', 'wands_04', 'wands_06', 'wands_08', 'wands_page', 'wands_knight', 'wands_queen', 'wands_king',
  'cups_01', 'cups_02', 'cups_03', 'cups_06', 'cups_09', 'cups_10', 'cups_page', 'cups_knight', 'cups_queen', 'cups_king',
  'swords_01', 'swords_06', 'swords_king',
  'pentacles_01', 'pentacles_03', 'pentacles_06', 'pentacles_08', 'pentacles_09', 'pentacles_10', 'pentacles_page', 'pentacles_knight', 'pentacles_queen', 'pentacles_king',
]);

const NO_IDS = new Set([
  'major_13', 'major_15', 'major_16',
  'wands_05', 'wands_10',
  'cups_05', 'cups_08',
  'swords_03', 'swords_05', 'swords_07', 'swords_08', 'swords_09', 'swords_10',
  'pentacles_05',
]);

function getYesNoVerdict(cardId, lang = 'pt') {
  const isEn = lang === 'en';
  if (YES_IDS.has(cardId)) {
    return {
      code: 'yes',
      badge: isEn ? 'Yes (Upright)' : 'Sim (em pé)',
      summary: isEn
        ? 'Generally leans Yes when upright, signaling green lights, alignment, and supportive momentum. When reversed (Rx), it shifts toward Wait or Not Yet, asking you to fix an imbalance before committing.'
        : 'Em geral aponta para Sim quando sai em pé, indicando abertura, alinhamento e impulso favorável. Na posição invertida (Rx), tende a Ainda não / Reavalie, pedindo ajustes antes de fechar a decisão.',
    };
  }
  if (NO_IDS.has(cardId)) {
    return {
      code: 'no',
      badge: isEn ? 'No / Caution' : 'Não / Atenção',
      summary: isEn
        ? 'Usually leans No or Stop and Rethink, warning against forcing a path that carries friction, burnout, or hidden costs. Reversed (Rx), it can signal the end of a blockage or a chance to release what drained you.'
        : 'Costuma indicar Não ou Pare e reavalie, alertando contra insistir em algo que traz desgaste, conflito ou custo oculto. Invertida (Rx), pode sinalizar alívio gradual ou a chance de soltar um peso antigo.',
    };
  }
  return {
    code: 'maybe',
    badge: isEn ? 'Maybe / Depends on Action' : 'Talvez / Depende da sua ação',
    summary: isEn
      ? 'Leans Maybe (Conditional) — the outcome is not fixed yet and depends directly on clarity, timing, and the concrete choice you make next. Gather facts before saying a final yes or no.'
      : 'Indica Talvez (Condicional) — o desfecho ainda está em aberto e depende diretamente da sua clareza, do momento certo e da escolha prática que você fizer agora. Observe os fatos antes de bater o martelo.',
  };
}

function getRankArchetype(baseCard, lang = 'pt') {
  const isEn = lang === 'en';
  const id = baseCard.id || '';
  if (baseCard.suit === 'major') {
    return isEn
      ? `Major Arcana card #${baseCard.num} — represents a core life archetype rather than a passing daily mood.`
      : `Arcano Maior nº ${baseCard.num} — representa um arquétipo central da jornada, indo além de um evento passageiro.`;
  }
  if (id.endsWith('_01')) return isEn ? 'Ace (1) — pure seed, fresh start, and raw potential in this element.' : 'Ás (1) — semente pura, começo novo e potencial concentrado neste elemento.';
  if (id.endsWith('_02')) return isEn ? 'Two (2) — duality, choice, partnership, and balancing two forces.' : 'Dois (2) — dualidade, escolha, parceria e equilíbrio entre dois lados.';
  if (id.endsWith('_03')) return isEn ? 'Three (3) — first tangible growth, collaboration, and creative expansion.' : 'Três (3) — primeiro fruto visível, colaboração e expansão criativa.';
  if (id.endsWith('_04')) return isEn ? 'Four (4) — structure, stability, pause, and protecting foundations.' : 'Quatro (4) — estrutura, estabilidade, pausa estratégica e proteção de bases.';
  if (id.endsWith('_05')) return isEn ? 'Five (5) — tension, test, or turning point that pushes adaptation.' : 'Cinco (5) — tensão, teste prático ou ponto de virada que exige adaptação.';
  if (id.endsWith('_06')) return isEn ? 'Six (6) — harmony, reciprocity, movement toward balance, and support.' : 'Seis (6) — harmonia, troca justa, alívio e retorno ao equilíbrio.';
  if (id.endsWith('_07')) return isEn ? 'Seven (7) — assessment, strategy, discernment, and inner testing.' : 'Sete (7) — avaliação, estratégia, discernimento e teste interior.';
  if (id.endsWith('_08')) return isEn ? 'Eight (8) — momentum, mastery, discipline, or breaking a pattern.' : 'Oito (8) — ritmo, dedicação, movimento rápido ou quebra de padrão.';
  if (id.endsWith('_09')) return isEn ? 'Nine (9) — near completion, personal harvest, or intense inner reflection.' : 'Nove (9) — quase conclusão, colheita pessoal ou reflexão intensa.';
  if (id.endsWith('_10')) return isEn ? 'Ten (10) — culmination of the suit cycle, full weight, or legacy.' : 'Dez (10) — ápice e fechamento do ciclo do naipe, resultado pleno ou legado.';
  if (id.endsWith('_page')) return isEn ? 'Page (Court) — messenger, curiosity, study, and early learning energy.' : 'Pajem (Corte) — mensageiro, curiosidade, aprendizado inicial e notícias.';
  if (id.endsWith('_knight')) return isEn ? 'Knight (Court) — active pursuit, movement, boldness, and quest energy.' : 'Cavaleiro (Corte) — movimento, busca ativa, coragem e energia de ação.';
  if (id.endsWith('_queen')) return isEn ? 'Queen (Court) — inner mastery, emotional maturity, and magnetic care.' : 'Rainha (Corte) — domínio interno, maturidade receptiva e cuidado consciente.';
  return isEn ? 'King (Court) — outer mastery, leadership, structure, and steady command.' : 'Rei (Corte) — domínio externo, liderança, estrutura e comando maduro.';
}

function buildCardGuide(baseCard, localizedCard, name, lang = 'pt') {
  const isEn = lang === 'en';
  const suitMeta = SUIT_META[baseCard.suit]?.[lang] || SUIT_META.major[lang];
  const yesNo = getYesNoVerdict(baseCard.id, lang);
  const archetype = getRankArchetype(baseCard, lang);
  const kws = localizedCard.keywords || [];
  const kwList = kws.join(', ');
  const kwFirst = kws[0] || name;
  const kwSecond = kws[1] || kwFirst;

  const love = isEn
    ? `In love and relationships, ${name} highlights ${suitMeta.loveContext}. Driven by themes of ${kwList.toLowerCase()}, it invites you to notice how "${localizedCard.upright}" plays out in your emotional life. If you are partnered, use this card to check whether both sides share clear expectations and mutual care; if you are single, focus on attracting bonds aligned with ${kwFirst.toLowerCase()} and ${kwSecond.toLowerCase()} rather than repeating old patterns. Reversed (Rx), watch out for the warning sign: ${localizedCard.reversed}`
    : `No amor e nos relacionamentos, ${name} coloca luz sobre ${suitMeta.loveContext}. Movida pelos temas de ${kwList.toLowerCase()}, a carta convida a observar como a mensagem central ("${localizedCard.upright}") aparece na sua vida afetiva. Em relacionamentos, vale alinhar expectativas e praticar escuta sincera; para quem está solteiro(a), o foco é cultivar conexões guiadas por ${kwFirst.toLowerCase()} e ${kwSecond.toLowerCase()}, evitando repetir ciclos antigos. Quando surge invertida (Rx), o alerta fica claro: ${localizedCard.reversed}`;

  const career = isEn
    ? `For career, studies, and finances, ${name} speaks directly to ${suitMeta.workContext}. Its core guidance points toward practical action anchored in ${kwFirst.toLowerCase()} and ${kwSecond.toLowerCase()}: ${localizedCard.upright} Before making big commitments or spending decisions, cross-check your timeline, resources, and energy limits. If pulled reversed (Rx), review bottlenecks honestly: ${localizedCard.reversed}`
    : `No trabalho, nos estudos e nas finanças, ${name} conversa diretamente com ${suitMeta.workContext}. A orientação principal aponta para atitudes práticas apoiadas em ${kwFirst.toLowerCase()} e ${kwSecond.toLowerCase()}: ${localizedCard.upright} Antes de assumir grandes compromissos ou decisões financeiras, revise prazos, recursos e seu limite de energia. Na posição invertida (Rx), vale ajustar o rumo com honestidade: ${localizedCard.reversed}`;

  const advice = isEn
    ? `Because ${name} belongs to the element of ${suitMeta.element} (${suitMeta.domain}), its practical advice is centered on ${suitMeta.adviceContext}. Ask yourself how you can embody ${kwFirst.toLowerCase()} today in one concrete, realistic gesture without overcomplicating the next step.`
    : `Como ${name} carrega o elemento ${suitMeta.element} (${suitMeta.domain}), o conselho prático da carta gira em torno de ${suitMeta.adviceContext}. Pense em uma única atitude realista que você pode colocar em prática hoje para viver ${kwFirst.toLowerCase()} sem complicar demais o próximo passo.`;

  const reflections = isEn
    ? [
        `Where in my life is the energy of ${kwFirst.toLowerCase()} asking for more honest attention right now?`,
        `Am I acting from clarity and ${kwSecond.toLowerCase()}, or reacting out of habit and fear?`,
        `What single small step would honor the lesson of ${name} this week?`,
      ]
    : [
        `Em qual área da minha vida o tema de ${kwFirst.toLowerCase()} está pedindo mais atenção sincera agora?`,
        `Estou agindo com clareza e ${kwSecond.toLowerCase()}, ou apenas reagindo no piloto automático?`,
        `Qual pequeno passo concreto honra o recado de ${name} ainda nesta semana?`,
      ];

  const faqs = isEn
    ? [
        {
          q: `What does ${name} mean in love?`,
          a: `In love readings, ${name} emphasizes ${suitMeta.loveContext} through ${kwList.toLowerCase()}. Upright: ${localizedCard.upright} Reversed: ${localizedCard.reversed}`,
        },
        {
          q: `Is ${name} a Yes or No card in Tarot?`,
          a: `${yesNo.badge}. ${yesNo.summary}`,
        },
        {
          q: `What does ${name} reversed (Rx) mean?`,
          a: `When ${name} appears reversed (Rx), it highlights an inward block or imbalance to correct: ${localizedCard.reversed}`,
        },
        {
          q: `What is the element and archetype of ${name}?`,
          a: `${name} is linked to the element of ${suitMeta.element} (${suitMeta.domain}). ${archetype}`,
        },
      ]
    : [
        {
          q: `O que significa ${name} no amor?`,
          a: `Em tiragens de amor, ${name} destaca ${suitMeta.loveContext} por meio de ${kwList.toLowerCase()}. Em pé: ${localizedCard.upright} Invertida: ${localizedCard.reversed}`,
        },
        {
          q: `${name} no Tarot é Sim ou Não?`,
          a: `${yesNo.badge}. ${yesNo.summary}`,
        },
        {
          q: `O que significa ${name} invertida (Rx)?`,
          a: `Na posição invertida (Rx), ${name} aponta um bloqueio interno, excesso ou ajuste necessário: ${localizedCard.reversed}`,
        },
        {
          q: `Qual é o elemento e o arquétipo de ${name}?`,
          a: `${name} se liga ao elemento ${suitMeta.element} (${suitMeta.domain}). ${archetype}`,
        },
      ];

  return {
    element: suitMeta.element,
    elementEmoji: suitMeta.elementEmoji,
    domain: suitMeta.domain,
    archetype,
    yesNo,
    love,
    career,
    advice,
    reflections,
    faqs,
  };
}

module.exports = {
  SUIT_META,
  getYesNoVerdict,
  getRankArchetype,
  buildCardGuide,
};
