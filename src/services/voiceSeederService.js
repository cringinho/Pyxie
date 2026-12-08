// Banco de falas da Pyxie (data/voiceBank.json), enriquecido pelo Groq em lotes pequenos.
// - O gerador roda no processo do site; o bot só lê. Cada processo tem a sua cópia em memória,
//   então a leitura confere a data do arquivo e recarrega quando o outro processo gravou.
// - As falas de daily/work/tarot aparecem para qualquer pessoa, a qualquer hora e com qualquer
//   carta: fala que cita valor, horário, carta ou um erro que não aconteceu não entra no banco.
const fs = require('node:fs');
const path = require('node:path');
const groqClient = require('./groqClient');
const { cleanLine, violation, matchesLanguage, isCrutch, normalize } = require('./pyxieVoice');
const { readJson, writeJsonAtomic } = require('../utils/atomicJson');

try {
  require('dotenv').config();
} catch (_) {}

function getApiKey() {
  return process.env.GROQ_API_KEY;
}
const SCHEDULER_KEY = 'voice_seeder_last_run';
const DEFAULT_INTERVAL_MS = 3 * 60 * 60 * 1000; // 3 horas
const TARGET_TOTAL = 500;
const MAX_BATCH_SIZE = 8;
const BANK_VERSION = 2;

const CATEGORIES = ['daily', 'work', 'tarot', 'quip', 'animator'];
// Só estas categorias são lidas pelos comandos (pyxieVoice.fallbackLine). "quip" e "animator"
// continuam no painel, mas o agendador não gasta cota com falas que nenhum comando mostra.
const USED_CATEGORIES = ['daily', 'work', 'tarot'];

const CATEGORY_PROMPTS = {
  daily: 'A pessoa acabou de pegar a recompensa diária de moedas no /py-daily e deu certo. A fala aparece logo abaixo da recompensa.',
  work: 'A pessoa acabou de concluir com sucesso um turno no /py-work e recebeu o salário. A fala aparece logo abaixo do pagamento.',
  tarot: 'A pessoa acabou de tirar a carta do dia no /py-tarot. A fala aparece para QUALQUER carta, boa ou difícil: reaja ao ato de tirar a carta, nunca a uma carta específica.',
  quip: 'Comentário curto de rodapé para minigames de sorte (dados, biscoito da sorte, afinidade), sem citar resultado, número ou jogo específico.',
  animator: 'Provocação para puxar conversa quando o chat do Discord ficou parado, sem citar horário nem pessoas.',
};

const BASELINE_LINES = [
  // daily
  {
    category: 'daily',
    pt: 'Toma logo essas moedas antes que eu me arrependa e cobre pedágio pela sua existência aqui! E nem vem me agradecer!',
    en: 'Take these coins before I change my mind and charge you rent for existing here! And don\'t you dare thank me!',
  },
  {
    category: 'daily',
    pt: 'Moedas entregues. Guarda direito, que eu contei uma por uma e vou saber se sumir alguma!',
    en: 'Coins delivered. Keep them safe, I counted every single one and I will know if any goes missing!',
  },
  {
    category: 'daily',
    pt: 'Voltou pra pegar o diário? Não que eu tenha guardado seu lugar na fila. Guardei. Esquece que eu disse isso!',
    en: 'Back for your daily? Not that I saved your spot in line. I did. Forget I said that!',
  },
  {
    category: 'daily',
    pt: 'Moedinhas caindo do céu. Gaste logo, antes que eu invente uma taxa de fofura e cobre com juros!',
    en: 'Coins raining down. Spend them fast, before I invent a cuteness tax and charge interest!',
  },
  // work
  {
    category: 'work',
    pt: 'Turno fechado sem nenhum desastre? Tô quase orgulhosa. Quase! Pega o salário e não comenta com ninguém.',
    en: 'Shift done with zero disasters? I am almost proud. Almost! Take your pay and tell no one.',
  },
  {
    category: 'work',
    pt: 'Salário na conta. Eu ia segurar uma parte como taxa de supervisão, mas hoje eu tô generosa. Aproveita!',
    en: 'Paycheck sent. I was going to keep a supervision fee, but I am feeling generous today. Enjoy it!',
  },
  {
    category: 'work',
    pt: 'Turno concluído. Pode se gabar um pouquinho, eu deixo. Só não exagera, que a chefe aqui sou eu.',
    en: 'Shift complete. You may brag a little, I allow it. Just do not overdo it, I am the boss here.',
  },
  {
    category: 'work',
    pt: 'Trabalhou direitinho. Agora não vai gastar o salário todo em besteira na primeira esquina, tá avisado!',
    en: 'Worked properly. Now don\'t blow your entire paycheck on nonsense at the first corner, you\'ve been warned!',
  },
  // tarot
  {
    category: 'tarot',
    pt: 'O baralho escolheu essa carta só pra você. Eu vi tudo e fingi que não tô curiosa pra saber no que vai dar.',
    en: 'The deck picked this card just for you. I saw everything and pretended I am not curious about how it turns out.',
  },
  {
    category: 'tarot',
    pt: 'Carta tirada! Lê com atenção, porque eu não vou repetir. Tá, eu repito, mas vou reclamar o caminho todo.',
    en: 'Card drawn! Read it carefully, because I will not repeat it. Fine, I will, but I will complain the whole way.',
  },
  {
    category: 'tarot',
    pt: 'Embaralhei com as minhas próprias mãos: se a carta for boa, o mérito é meu. Se for difícil, reclama com o destino!',
    en: 'I shuffled with my own hands: if the card is good, the credit is mine. If it is rough, take it up with fate!',
  },
  {
    category: 'tarot',
    pt: 'O baralho sussurrou seu destino. Se for uma tragédia cômica, me avisa pra eu assistir de camarote!',
    en: 'The deck whispered your fate. If it\'s a comedic tragedy, let me know so I can grab the front row seat!',
  },
  // quip
  {
    category: 'quip',
    pt: 'Isso aqui não é um ship, é uma declaração de guerra mútua! Fiquem longe um do outro pelo bem do servidor!',
    en: 'This isn\'t a ship, it\'s a mutual declaration of war! Stay far away from each other for the server\'s sake!',
  },
  {
    category: 'quip',
    pt: 'Noventa e oito por cento?! Ai que brega... que nojento... digo! Casem logo e me mandem o maior pedaço de bolo!',
    en: 'Ninety-eight percent?! Ugh, so cheesy... so gross... I mean! Just get married already and save me a slice of cake!',
  },
  {
    category: 'quip',
    pt: 'Tsc... Jogou o dado parecendo que tava com medo. Cadê a audácia de líder? Tenta de novo se tiver coragem!',
    en: 'Tsk... Rolled that die like you were terrified. Where\'s your nerve? Try again if you dare!',
  },
  {
    category: 'quip',
    pt: 'Perdeu tudo no minigame? Hahaha! Vou anotar essa derrota histórica na página principal do meu caderninho preto!',
    en: 'Lost it all in the minigame? Hahaha! Inscribing this historic defeat on page one of my little black book!',
  },
  // animator
  {
    category: 'animator',
    pt: 'Que silêncio de necrotério é esse aqui? Se ninguém puxar uma fofoca boa em 2 minutos, eu mesma invento um boato!',
    en: 'What is this graveyard silence? If nobody drops juicy gossip in 2 minutes, I\'m inventing a scandalous rumor myself!',
  },
  {
    category: 'animator',
    pt: 'Chat morreu e esqueceram de enterrar. Vão lavar uma louça ou falem algo antes que eu entre em colapso de tédio!',
    en: 'Chat died and nobody bothered burying it. Go do dishes or say something before I collapse from pure boredom!',
  },
];

// Falas base da versão 1 que ficavam fora de contexto (valor fixo, bronca de cooldown no resgate
// certo, "fica sem pagamento" no turno certo, carta específica) ou zoavam a inteligência da pessoa.
// Posição (1 = primeira) -> início do texto antigo; a migração troca pelo texto novo da mesma posição.
const RETIRED_BASELINE = {
  2: 'Olha só... Doze moedinhas',
  3: 'Mas de novo aqui?!',
  4: 'Moedinhas caindo do céu. Gaste antes que eu invente um imposto',
  5: 'Olha só, o cérebro funcionou',
  6: 'MAS O QUE FOI QUE VOCÊ FEZ',
  7: 'Turno concluído. Se gabar disso',
  9: 'EITA! Ih...',
  10: 'MENTIRA! Não acredito, Os Enamorados',
  11: 'Essa carta de novo?!',
};

function dataFile() {
  return path.join(process.env.PYXIE_DATA_DIR || path.join(__dirname, '..', '..', 'data'), 'voiceBank.json');
}

let cachedBank = null;
let cachedFile = '';
let cachedMtime = 0;
let isJobRunning = false;
let lastRunTimestamp = 0;
let nextRunTimestamp = null;
let schedulerTimer = null;
let firstRunTimer = null;

function fileMtime(file) {
  try {
    return fs.statSync(file).mtimeMs;
  } catch (_) {
    return 0;
  }
}

// ---------- Contexto: a fala serve para qualquer pessoa naquela situação? ----------

const SPECIFIC_NUMBER = /\d|\b(dois|duas|tr[eê]s|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|vinte|trinta|cem|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|hundred)\s+(moed|coins?\b|horas?\b|hours?\b|minut|dias?\b|days?\b|por cento|percent)/i;
const TIME_OF_DAY = /\b(bom dia|boa tarde|boa noite|good morning|good afternoon|good evening|good night|madrugada|caf[eé] da manh[aã]|antes do caf[eé]|chegou cedo|acordou cedo|a essa hora|uma hora dessas|this early|so early|at this hour|before breakfast)\b/i;
const CARD_NAME = /\b(o louco|o mago|a sacerdotisa|a imperatriz|o imperador|o hierofante|os enamorados|os amantes|o eremita|a roda da fortuna|o enforcado|a temperan[cç]a|o diabo|a torre|o julgamento|the fool|the magician|high priestess|the empress|the emperor|hierophant|the lovers|the chariot|the hermit|wheel of fortune|hanged man|temperance|the devil|the tower|(ás|rei|rainha|valete|cavaleiro) de (copas|espadas|ouros|paus)|(ace|king|queen|knight|page) of (cups|swords|pentacles|wands))\b/i;
const OUT_OF_CONTEXT = {
  daily: /cooldown|antes d[ao] (hora|tempo)|de novo aqui|here again|j[aá] (pegou|resgatou)|already (claimed|collected)|volt[ae] (daqui|em)\b|come back in\b/i,
  work: /sem (pagamento|sal[aá]rio)|n[aã]o vai receber|zero pay|no pay\b|demitid|\bfired\b|voc[eê] errou|you (failed|messed up)|que desastre|what a disaster/i,
  tarot: /(carta|card)[^.!?]{0,24}(de novo|again|repetid)|mesma carta|same card|duplicat/i,
};

/** Motivo pelo qual a fala só faria sentido numa situação específica; null se serve para todas. */
function contextProblem(category, text) {
  if (!USED_CATEGORIES.includes(category)) return null;
  // A fala aparece depois da ação: mandar clicar/resgatar não faz sentido. "Diary" é tradução errada de "diário".
  if (/(toc|cliqu|apert)[ae] (n[oa]|esse|o) bot[aã]o|(tap|click|press|hit) (the|that) button|\bdiary\b/i.test(text)) return 'wrong_situation';
  if (SPECIFIC_NUMBER.test(text)) return 'specific_number';
  if (TIME_OF_DAY.test(text)) return 'time_of_day';
  if (category === 'tarot' && CARD_NAME.test(text)) return 'specific_card';
  if (OUT_OF_CONTEXT[category]?.test(text)) return 'wrong_situation';
  return null;
}

/** Problema de uma fala já no banco (persona, idioma trocado ou contexto); null se está boa. */
function lineProblem(line) {
  for (const code of ['pt', 'en']) {
    const text = String(line?.[code] || '');
    if (!text.trim()) return 'empty';
    const persona = violation(text);
    if (persona) return persona;
    const context = contextProblem(line.category, text);
    if (context) return context;
  }
  return null;
}

// ---------- Banco ----------

function buildInitialBank() {
  return {
    version: BANK_VERSION,
    lastGeneratedAt: Date.now(),
    lines: BASELINE_LINES.map((item, idx) => ({
      id: `voice_baseline_${idx + 1}`,
      category: item.category,
      pt: item.pt,
      en: item.en,
      active: true,
      source: 'baseline',
      createdAt: Date.now(),
    })),
  };
}

/**
 * Banco da versão 1 -> 2: troca as falas base fora de contexto e desativa (sem apagar) as falas
 * usadas pelos comandos que ferem a persona ou só cabem numa situação específica. O dono vê o
 * motivo em `flag` e pode reativar pelo painel. Devolve true se mudou algo.
 */
function migrateBank(bank) {
  if ((Number(bank.version) || 1) >= BANK_VERSION) return false;
  let replaced = 0;
  let flagged = 0;
  for (const line of bank.lines) {
    const position = Number(String(line.id || '').replace('voice_baseline_', ''));
    const retired = RETIRED_BASELINE[position];
    if (retired && String(line.pt || '').startsWith(retired) && BASELINE_LINES[position - 1]) {
      line.pt = BASELINE_LINES[position - 1].pt;
      line.en = BASELINE_LINES[position - 1].en;
      replaced++;
      continue;
    }
    if (line.active === false || !USED_CATEGORIES.includes(line.category)) continue;
    const problem = lineProblem(line);
    if (problem) {
      line.active = false;
      line.flag = problem;
      flagged++;
    }
  }
  bank.version = BANK_VERSION;
  if (replaced || flagged) {
    console.log(`[Voice Seeder] Banco revisado: ${replaced} fala(s) base trocada(s), ${flagged} fala(s) desativada(s) por persona ou contexto.`);
  }
  return true;
}

function loadDatabase() {
  const file = dataFile();
  const mtime = fileMtime(file);
  if (cachedBank && cachedFile === file && mtime && mtime === cachedMtime) return cachedBank;

  const raw = readJson(file, null);
  if (raw && Array.isArray(raw.lines) && raw.lines.length > 0) {
    cachedBank = raw;
    cachedFile = file;
    cachedMtime = mtime;
    if (migrateBank(raw)) saveDatabase(raw);
    return cachedBank;
  }
  // Cria com o baseline
  const initial = buildInitialBank();
  saveDatabase(initial);
  return cachedBank;
}

function saveDatabase(data) {
  const file = dataFile();
  const ok = writeJsonAtomic(file, data);
  cachedBank = data;
  cachedFile = file;
  cachedMtime = fileMtime(file);
  return ok;
}

const CATEGORY_ANGLES = {
  daily: [
    'surpresa debochada porque a pessoa lembrou do diário',
    'ciúme disfarçado da pessoa juntando mais moedas que ela',
    'cuidado acidental mandando beber água e depois disfarçando',
    'ironia leve sobre moeda grátis ser o melhor tipo de moeda',
    'orgulho relutante pela constância da pessoa, sem citar número de dias',
    'ameaça cômica de cobrar imposto imaginário ou taxa de fofura',
  ],
  work: [
    'chefe exigente que finge desinteresse, mas deixa escapar que o turno foi bom',
    'zoação com o café frio e a papelada do expediente (nunca com a pessoa)',
    'orgulho relutante escapando sem querer e ela tentando disfarçar',
    'ironia sobre o salário sumir rápido em besteira',
    'drama exagerado de chefe que jura que o escritório pegaria fogo sem ela',
    'comentário seco de fim de expediente mandando a pessoa descansar',
  ],
  tarot: [
    'fofoca dramática sobre o destino que o baralho acabou de revelar',
    'empolgação que escapa com a tiragem e ela disfarça na hora',
    'sarcasmo seco sobre o baralho gostar de jogar verdades na mesa',
    'teoria conspiratória cômica sobre o baralho ter opinião própria',
    'autoelogio por ter embaralhado com as próprias mãos',
    'conselho genuinamente bom (ler com calma, respirar) entregue na base da bronca',
  ],
  quip: [
    'torcida secreta seguida de vergonha imediata',
    'comentário de narradora esportiva dramática sobre a jogada',
    'ironia seca sobre sorte de principiante',
    'provocação leve desafiando a pessoa a tentar de novo',
  ],
  animator: [
    'drama teatral porque o chat ficou silencioso parecendo sala de espera',
    'ameaça cômica de inventar uma fofoca se ninguém falar nada',
    'pergunta aleatória e divertida pra puxar assunto sem parecer robô',
    'reclamação de tédio chamando a galera pra aparecer',
  ],
};

function pickAngle(category) {
  const list = CATEGORY_ANGLES[category] || CATEGORY_ANGLES.daily;
  return list[Math.floor(Math.random() * list.length)];
}

function isRepetitiveInCategory(category, ptClean, enClean) {
  const db = loadDatabase();
  const recent = (db.lines || []).filter((l) => l.category === category).slice(-10);
  if (!recent.length) return false;

  const ptN = normalize(ptClean);
  const enN = normalize(enClean);
  const ptStart = ptN.split(' ').slice(0, 2).join(' ');
  const enStart = enN.split(' ').slice(0, 2).join(' ');

  // Bloqueia clichês saturados quando já apareceram recentemente na categoria
  const overusedRe = /\b(tsk|tsc|caderninho|caderno de vinganca|revenge book|black book|subordinad|turno foi patetico|pathetic shift)\b/i;
  if (overusedRe.test(ptN) || overusedRe.test(enN)) {
    const recentClichés = recent.slice(-8).filter((l) => overusedRe.test(normalize(l.pt)) || overusedRe.test(normalize(l.en))).length;
    if (recentClichés >= 1) return true;
  }

  for (const prev of recent) {
    const pPt = normalize(prev.pt);
    const pEn = normalize(prev.en);
    if (pPt === ptN || pEn === enN) return true;
    if (ptStart && pPt.startsWith(ptStart) && ptStart.length >= 6) return true;
    if (enStart && pEn.startsWith(enStart) && enStart.length >= 6) return true;
  }
  return false;
}

function buildSeederPrompt(category, angle, recentSamples) {
  const catDesc = CATEGORY_PROMPTS[category] || CATEGORY_PROMPTS.daily;
  return `Você escreve falas da PYXIE, mascote de um bot do Discord: fada dark-kawaii tsundere, mandona e dramática, que por baixo da marra gosta da pessoa (ajuda bufando; quando escapa um carinho, disfarça). Ela é mulher e fala de si no feminino.
Gere exatamente UMA fala bilíngue curta e original.
Situação: ${catDesc}
Forma obrigatória desta fala: ${angle}

REGRAS INEGOCIÁVEIS:
1. A fala é dita direto para a pessoa ("você") e precisa servir para QUALQUER pessoa nessa situação, a qualquer hora: não cite número, valor, horário, período do dia, nome de carta nem profissão, e não diga que a pessoa errou, repetiu ou voltou cedo demais. A ação JÁ aconteceu: não mande clicar, apertar botão nem resgatar.
2. Português brasileiro natural de chat, gramática correta, frase simples que qualquer pessoa entenda de primeira. O inglês diz a MESMA coisa (mesma pessoa falando, mesmo sentido) com naturalidade. O "diário" do bot em inglês é "daily", nunca "diary".
3. A graça vem da situação e da Pyxie se achando. Nunca zoe a pessoa (aparência, inteligência, jeito, preguiça, valor) nem dê apelido pejorativo (chato, tagarela, folgado): ela sai bem na história.
4. PROIBIDO começar com "Tsk!", "Tsc!", "Hmpf!", "Plot twist" ou "Ah," e PROIBIDO mencionar "caderninho de vinganças", "revenge book" ou "subordinado" (o banco já tem vários).
5. PROIBIDO soar como assistente virtual ("Claro!", "Aqui está", "Olá!") ou vilão arcaico ("mero mortal", "ora, ora", "mwahaha").
6. PROIBIDO: política, religião, sexualidade, saúde, morte, xingamento, menções com @, links e mais de um emoji.
7. Cada texto (pt e en) tem no máximo 140 caracteres.
8. Retorne ESTRITAMENTE um JSON com "category", "pt" e "en". Sem markdown.
${recentSamples ? `\nFALAS RECENTES (não repita abertura, estrutura nem piada parecida):\n${recentSamples}\n` : ''}
SCHEMA JSON:
{
  "category": "${category}",
  "pt": "Fala natural em PT-BR, criativa e diferente das anteriores.",
  "en": "Natural English counterpart with the same sharp playful vibe."
}`;
}

/**
 * Segunda leitura da fala pelo modelo, como revisor: o gerador solta erro de digitação, palavra em
 * outro idioma, frase sem sentido e par PT/EN divergente em cerca de 1 a cada 3 falas (medido em
 * teste real). A fala entra ativa no banco, então só passa com o "ok" explícito da revisão.
 * Devolve 'ok', 'reprovada' ou 'rate_limit'.
 */
async function reviewPair(pt, en) {
  const res = await groqClient.chatCompletion(
    {
      max_tokens: 120,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'Você é revisor de texto de um bot do Discord. Avalie o par de falas (PT e EN) de uma mascote tsundere. ' +
            'Reprove se houver: erro de gramática ou de digitação, palavra de outro idioma no meio, frase que não faz sentido ou é confusa, ' +
            'ou o inglês dizendo algo diferente do português (outro sujeito, outro sentido). ' +
            'Tom debochado e exagero NÃO são motivo para reprovar. O "diário" do bot se chama "daily" em inglês: isso está certo. ' +
            'Responda só JSON: {"ok":true} ou {"ok":false,"problem":"motivo curto"}.',
        },
        { role: 'user', content: `PT: ${pt}\nEN: ${en}` },
      ],
    },
    { label: 'Voice Seeder (revisão)' }
  );
  if (res.rateLimited) return 'rate_limit';
  if (!res.ok) return 'reprovada';
  return groqClient.readJsonReply(res)?.ok === true ? 'ok' : 'reprovada';
}

/**
 * Gera 1 fala em par bilíngue para uma categoria específica, com variedade real e filtro anti-repetição.
 * Devolve a fala, `{ error: 'rate_limit' }` quando a Groq pediu espera, ou null quando a fala foi recusada.
 */
async function generateSingleLine(category = 'daily') {
  if (!getApiKey()) return null;
  const angle = pickAngle(category);

  const db = loadDatabase();
  const recentSamples = (db.lines || [])
    .filter((l) => l.category === category)
    .slice(-8)
    .map((l) => `- "${l.pt}"`)
    .join('\n');

  try {
    const res = await groqClient.chatCompletion(
      {
        max_tokens: 300,
        // 0.95 com penalidades 0.6/0.5 fazia o modelo trocar palavras comuns por estranhas e quebrar a
        // frase (ou o par PT/EN). A variedade vem do ângulo sorteado, das falas recentes e do filtro.
        temperature: 0.8,
        frequency_penalty: 0.3,
        presence_penalty: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: 'You write varied, natural, funny Discord lines for Pyxie (a dark-kawaii tsundere fairy). Avoid repetitive openings like "Tsk!" and avoid overusing "revenge book". Always output valid JSON.',
          },
          { role: 'user', content: buildSeederPrompt(category, angle, recentSamples) },
        ],
      },
      { label: 'Voice Seeder' }
    );

    if (res.rateLimited) return { error: 'rate_limit' };
    if (!res.ok) return null;

    // Resposta cortada pelo limite de tokens vira JSON quebrado: readJsonReply devolve null.
    const parsed = groqClient.readJsonReply(res);
    if (!parsed) return null;
    const item = parsed.line || parsed.dialogue || (parsed.pt && parsed.en ? parsed : null);
    if (!item?.pt || !item?.en) return null;

    const ptClean = cleanLine(item.pt);
    const enClean = cleanLine(item.en);
    if (!ptClean || !enClean) return null;
    // Par trocado ou no idioma errado, bordões gastos, fala fora de contexto e repetições não entram no banco.
    if (!matchesLanguage(ptClean, 'pt') || !matchesLanguage(enClean, 'en')) return null;
    if (isCrutch(ptClean) || isCrutch(enClean)) return null;
    if (contextProblem(category, ptClean) || contextProblem(category, enClean)) return null;
    if (isRepetitiveInCategory(category, ptClean, enClean)) return null;

    const review = await reviewPair(ptClean, enClean);
    if (review === 'rate_limit') return { error: 'rate_limit' };
    if (review !== 'ok') return null;

    return {
      id: `voice_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      // A categoria é a pedida: a que o modelo devolve não muda onde a fala aparece.
      category,
      pt: ptClean,
      en: enClean,
      active: true,
      source: 'groq',
      createdAt: Date.now(),
    };
  } catch (_) {
    return null;
  }
}

/**
 * Gera um lote de falas para enriquecer o voiceBank.
 * Sem `category`, alterna entre as categorias que os comandos usam.
 */
async function generateBatch({ count = 4, category = null } = {}) {
  if (isJobRunning) return { running: true, added: 0, generated: 0 };
  isJobRunning = true;
  lastRunTimestamp = Date.now();
  // Marca o lote no início (como os outros geradores): um lote que falha não volta a rodar a cada reinício.
  groqClient.markRun(SCHEDULER_KEY, lastRunTimestamp);

  const chosen = CATEGORIES.includes(category) ? category : null;
  const safeCount = Math.min(MAX_BATCH_SIZE, Math.max(1, Number(count) || 1));
  let added = 0;
  let rejected = 0;
  let rateLimited = false;

  try {
    for (let i = 0; i < safeCount; i++) {
      const total = loadDatabase().lines.length;
      if (total >= TARGET_TOTAL) break;
      const cat = chosen || USED_CATEGORIES[(total + i) % USED_CATEGORIES.length];
      const entry = await generateSingleLine(cat);
      if (entry?.error === 'rate_limit') {
        // A Groq pediu espera: insistir só enfileira mais esperas. O próximo ciclo continua.
        rateLimited = true;
        break;
      }
      if (!entry) {
        rejected++;
        continue;
      }
      // Relê o banco antes de gravar: o painel pode ter editado ou apagado falas durante a espera.
      const bank = loadDatabase();
      const isDupe = bank.lines.some((l) => normalize(l.pt) === normalize(entry.pt) || normalize(l.en) === normalize(entry.en));
      if (isDupe) {
        rejected++;
        continue;
      }
      bank.lines.push(entry);
      bank.lastGeneratedAt = Date.now();
      saveDatabase(bank);
      added++;
    }

    const total = loadDatabase().lines.length;
    if (added > 0) console.log(`[Voice Seeder] Lote concluído: +${added} falas adicionadas ao VoiceBank (Total: ${total}).`);
    return { success: true, added, generated: added, rejected, rateLimited, total };
  } finally {
    isJobRunning = false;
  }
}

function getRandomLine(category, lang = 'pt', user = null) {
  const bank = loadDatabase();
  const code = lang === 'en' ? 'en' : 'pt';
  let list = bank.lines.filter((l) => l.active && (!category || l.category === category));
  if (!list.length && category) list = bank.lines.filter((l) => l.active);
  if (!list.length) return null;
  // Sorteio sem repetição recente e sem abrir duas falas seguidas do mesmo jeito (phraseDeck).
  return require('../utils/phraseDeck').pick(list.map((l) => l[code]).filter(Boolean), { key: `seeder:${category || '*'}:${code}`, user });
}

function toggleLine(id, active) {
  const bank = loadDatabase();
  const item = bank.lines.find((l) => l.id === id);
  if (!item) return false;
  item.active = typeof active === 'boolean' ? active : !item.active;
  if (item.active) delete item.flag;
  saveDatabase(bank);
  return item;
}

/**
 * Edita uma fala. Devolve a fala, null se não existe, ou `{ rejected: ['pt'|'en'] }` quando o texto
 * novo não passa no filtro (antes a edição era ignorada em silêncio e o painel mostrava sucesso).
 */
function editLine(id, { pt, en, category }) {
  const bank = loadDatabase();
  const item = bank.lines.find((l) => l.id === id);
  if (!item) return null;
  const next = {};
  const rejected = [];
  for (const [code, value] of [['pt', pt], ['en', en]]) {
    if (!value) continue;
    const clean = cleanLine(String(value));
    if (clean) next[code] = clean;
    else rejected.push(code);
  }
  if (rejected.length) return { rejected };
  Object.assign(item, next);
  if (category && CATEGORIES.includes(category)) item.category = category;
  if (next.pt || next.en) delete item.flag;
  saveDatabase(bank);
  return item;
}

function deleteLine(id) {
  const bank = loadDatabase();
  const idx = bank.lines.findIndex((l) => l.id === id);
  if (idx === -1) return false;
  bank.lines.splice(idx, 1);
  saveDatabase(bank);
  return true;
}

function getStatus() {
  const bank = loadDatabase();
  const perCategory = {};
  for (const cat of CATEGORIES) perCategory[cat] = 0;
  let activeCount = 0;
  let flaggedCount = 0;
  for (const l of bank.lines) {
    if (perCategory[l.category] !== undefined) perCategory[l.category]++;
    if (l.active) activeCount++;
    if (l.flag) flaggedCount++;
  }
  const model = groqClient.currentModel(groqClient.SEEDER_MODELS) || groqClient.SEEDER_MODELS[0];

  return {
    targetTotal: TARGET_TOTAL,
    currentTotal: bank.lines.length,
    totalLines: bank.lines.length,
    activeCount,
    flaggedCount,
    perCategory,
    isCompleted: bank.lines.length >= TARGET_TOTAL,
    isJobRunning,
    lastRunTimestamp,
    nextRunTimestamp,
    selectedModel: model,
    model,
    schedulerRunning: Boolean(schedulerTimer || firstRunTimer),
    lastGeneratedAt: bank.lastGeneratedAt || 0,
  };
}

function startScheduler(intervalMs = DEFAULT_INTERVAL_MS) {
  if (schedulerTimer || firstRunTimer) return;
  const bank = loadDatabase();
  if (bank.lines.length >= TARGET_TOTAL || !getApiKey()) return;

  const runScheduled = async () => {
    nextRunTimestamp = Date.now() + intervalMs;
    if (loadDatabase().lines.length >= TARGET_TOTAL) {
      stopScheduler();
      return;
    }
    console.log('[Voice Seeder] Executando lote programado de voz (ciclo ocioso)...');
    await generateBatch({ count: 4 });
  };

  const firstDelay = groqClient.computeFirstRunDelay(groqClient.getLastRun(SCHEDULER_KEY), intervalMs);
  nextRunTimestamp = Date.now() + firstDelay;
  firstRunTimer = setTimeout(() => {
    firstRunTimer = null;
    schedulerTimer = setInterval(runScheduled, intervalMs);
    runScheduled();
  }, firstDelay);
}

function stopScheduler() {
  if (firstRunTimer) {
    clearTimeout(firstRunTimer);
    firstRunTimer = null;
    nextRunTimestamp = null;
  }
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
    nextRunTimestamp = null;
    console.log('[Voice Seeder] Agendador de voz finalizado.');
  }
}

module.exports = {
  CATEGORIES,
  USED_CATEGORIES,
  TARGET_TOTAL,
  BANK_VERSION,
  BASELINE_LINES,
  loadDatabase,
  saveDatabase,
  migrateBank,
  contextProblem,
  lineProblem,
  buildSeederPrompt,
  generateSingleLine,
  generateBatch,
  getRandomLine,
  toggleLine,
  editLine,
  deleteLine,
  getStatus,
  cleanLine,
  startScheduler,
  stopScheduler,
};
