// Voz da Pyxie (plano 5.8): uma fala curta e debochada para o daily, o trabalho e o tarot.
// - Groq só na Cringelândia, com teto diário próprio e espera máxima de 3 s; fora dela ou se o Groq
//   falhar, usa as falas prontas (banco do voiceSeederService e i18n pyxieVoice.<evento>.<n>).
// - Contexto enviado: apelido, período do dia, profissão, sequência, carta. NUNCA o texto das
//   mensagens da pessoa.
// - Persona (AGENTS.md §14): Kuromi tsundere. A graça vem da situação e da própria Pyxie, nunca de
//   traços da pessoa; nada de política, religião, sexualidade ou saúde; nunca em acolhimento (não é
//   chamada lá). Toda fala gerada passa por cleanLine() antes de ir para o chat ou para o banco.
const fs = require('node:fs');
const path = require('node:path');
const { t, TRANSLATIONS, ES_TRANSLATIONS } = require('../utils/i18n');
const deck = require('../utils/phraseDeck');

const DAILY_CAP = 300;
const TIMEOUT_MS = 3000;
const MAX_LEN = 180;
const MIN_LEN = 12;
const CACHE_MS = 10 * 60 * 1000;
const CACHE_MAX = 2000;
const EVENTS = ['daily', 'work', 'tarot'];
// Depois de falhas seguidas o Groq fica de lado por um tempo, sem gastar cota nem atrasar o comando.
const FAILURES_TO_PAUSE = 3;
const FAILURE_PAUSE_MS = 10 * 60 * 1000;

// Palavras que nunca podem sair numa fala (temas proibidos e ofensas comuns), em PT e EN.
const BANNED_PT = /\b(pol[ií]tic|bolsonar|lula|elei[cç]|religi|deus(es)?\b|igreja|sexo|sexual|gay|l[eé]sbica|trans\b|suic[ií]d|depress[aã]o|depressiv|deprimid|ansiedad|autis|tdah|doen[cç]a|rem[eé]dio|morte|morrer|burr|idiot|imbecil|retardad|psicopat|esquizo|bipolar|dement|aleijad|feio|feia|gord|magr)/i;
const BANNED_EN = /\b(politic|election|religio|god\b|church|sex\b|sexy|suicid|depression|depressed|depressive|anxiety|adhd|disease|illness|medication|meds\b|death|dying|kill|stupid|dumb|moron|retard|psycho\b|psychopath|psychotic|schizo|lunatic|cripple|ugly|fat\b|fatty|skinny)/i;
const BANNED = { test: (text) => BANNED_PT.test(text) || BANNED_EN.test(text) };

// Voz de assistente e de vilão arcaico (AGENTS.md §14): a Pyxie nunca fala assim.
const ASSISTANT_VOICE = /^(claro\b|com certeza|certamente|aqui est[aá]|ol[aá]\b|sure\b|of course|certainly|here (is|are)\b|here's|hello\b|hi there)|\bcomo (uma )?(ia|intelig[eê]ncia artificial|assistente|modelo de linguagem)\b|\bas an ai\b|language model|posso (te )?ajudar|em que posso|how can i help|can i help you/i;
const ARCHAIC_VILLAIN = /\b(mer[oa]s?|reles|pobres?) morta(l|is)\b|\bmorta(l|is) (aben[cç]oad|insignificante|tol[oa])|humanos? tolos?|criaturas? insolentes?|\bora,? ora\b|mwahaha|muahaha|\b(mere|blessed|puny|dear|poor|foolish|silly|little|you) mortals?\b|foolish humans?|insolent creature|well,? well,? well/i;
// Ataque à pessoa: a zoeira é com a situação, nunca com o valor de quem lê.
const HARSH = /\b(in[uú]til|in[uú]teis|fracass|lixo|pat[eé]tic|rid[ií]cul|imprest[aá]ve|perdedor|ningu[eé]m (te|gosta|liga|se importa)|voc[eê] (s[oó] serve|n[aã]o serve|n[aã]o presta)|cala a boca|useless|pathetic|nobody (likes|loves|cares)|shut up|you('re| are) (such )?an? (mess|joke|failure|disaster)|(you|you're|your|what an?) [a-z' ]{0,20}(worthless|loser|trash(?! talk)|garbage))/i;

// Aberturas viciadas que o banco antigo repetia em todo comando: o Groq e o gerador não podem
// trazê-las de volta (as poucas que ficaram no banco pronto passam pelo sorteio sem repetição).
const CRUTCH_OPENERS = /^(plot twist|to passad|i m shook|slk|hmpf|hmph|a fada|the fairy)/;
const RECENT_GENERATED = 8;

// Falas prontas que só fazem sentido de manhã ("antes do café", "chegou cedo").
const MORNING_ONLY = { daily: ['7', '21'] };

// Jeitos de construir a fala, sorteados a cada pedido para o modelo não cair sempre na mesma forma.
const ANGLES = {
  pt: [
    'uma pergunta retórica debochada',
    'uma ordem mandona de chefona',
    'uma fofoca dramática sobre o que acabou de acontecer',
    'uma ameaça teatral e boba (taxa imaginária, multa de fofura, anotar no caderninho de rancores)',
    'um elogio que escapa sem querer, seguido de disfarce apressado',
    'um cuidado na base da bronca (beber água, descansar), fingindo que não se importa',
    'uma comparação absurda sobre a situação',
    'um autoelogio exagerado da própria Pyxie',
  ],
};

const cache = new Map();
const recentGenerated = [];
let lastAngle = -1;
let failures = 0;
let pausedUntil = 0;

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Fala gerada que começa com um bordão gasto (comparação sem acento nem pontuação). */
function isCrutch(text) {
  return CRUTCH_OPENERS.test(normalize(text));
}

function rememberGenerated(text) {
  recentGenerated.push(text);
  while (recentGenerated.length > RECENT_GENERATED) recentGenerated.shift();
}

function stateFile() {
  return path.join(process.env.PYXIE_DATA_DIR || path.join(__dirname, '..', '..', 'data'), 'pyxieVoice.json');
}

function today(now = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(now));
}

function brtHour(now = Date.now()) {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23' }).format(new Date(now)));
}

/** Período do dia em Brasília. Vai no lugar da hora exata, que o modelo costuma ler errado. */
function periodOf(now = Date.now()) {
  const hour = brtHour(now);
  if (hour < 5) return 'madrugada';
  if (hour < 12) return 'manhã';
  if (hour < 18) return 'tarde';
  return 'noite';
}

function takeQuota(now = Date.now()) {
  let state = { day: '', count: 0 };
  try {
    state = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
  } catch (_) {}
  const day = today(now);
  if (state.day !== day) state = { day, count: 0 };
  if (state.count >= DAILY_CAP) return false;
  state.count++;
  fs.mkdirSync(path.dirname(stateFile()), { recursive: true });
  fs.writeFileSync(`${stateFile()}.tmp`, JSON.stringify(state));
  fs.renameSync(`${stateFile()}.tmp`, stateFile());
  return true;
}

// Falas prontas do i18n para o evento, já no idioma e sem as que não cabem no horário.
function staticLines(event, lang, vars = {}, now = Date.now()) {
  const dict = lang === 'es' ? ES_TRANSLATIONS : (TRANSLATIONS[lang]?.pyxieVoice?.[event] ? TRANSLATIONS[lang] : TRANSLATIONS.pt);
  const code = lang === 'es' ? 'es' : (TRANSLATIONS[lang]?.pyxieVoice?.[event] ? lang : 'pt');
  const isMorning = brtHour(now) >= 5 && brtHour(now) < 11;
  const all = Object.keys(dict?.pyxieVoice?.[event] || {});
  const fitting = all.filter((k) => isMorning || code === 'es' || !MORNING_ONLY[event]?.includes(k));
  const keys = fitting.length ? fitting : all;
  return { code, texts: keys.map((k) => t(`pyxieVoice.${event}.${k}`, code, vars)) };
}

// Fala pronta do banco (voiceSeederService dinâmico ou i18n), sem repetir a recente para a pessoa.
function fallbackLine(event, lang, vars = {}, user = null, now = Date.now()) {
  if (lang !== 'es') {
    try {
      const seeder = require('./voiceSeederService');
      if (Math.random() < 0.5) {
        const seederLine = seeder.getRandomLine(event, lang, user);
        if (seederLine) return seederLine.replace(/{name}/g, vars.name || '');
      }
    } catch (_) {}
  }

  const { code, texts } = staticLines(event, lang, vars, now);
  if (!texts.length) return '';
  return deck.pick(texts, { key: `voice:${event}:${code}`, user }) || '';
}

/** Motivo pelo qual a fala fere a persona ou as regras de segurança; null se está tudo certo. */
function violation(line) {
  if (/<[@#]|@everyone|@here|https?:\/\/|www\.|discord\.gg/i.test(line)) return 'mention_or_link';
  if (BANNED.test(line)) return 'banned_topic';
  if (ASSISTANT_VOICE.test(line)) return 'assistant_voice';
  if (ARCHAIC_VILLAIN.test(line)) return 'archaic_villain';
  if (HARSH.test(line)) return 'harsh';
  return null;
}

/**
 * Fecha a fala numa frase inteira. Resposta cortada pelo limite de tokens volta até a última
 * pontuação final; sem nenhuma frase completa, ou terminando em conectivo solto, é descartada.
 */
function finishSentence(text, truncated = false) {
  let line = text;
  if (truncated) {
    const whole = line.match(/^[\s\S]*[.!?…]["”'*)]?/);
    line = whole ? whole[0].trim() : '';
  }
  if (!line) return null;
  if (/[,;:\-–—(]$/.test(line)) return null;
  if (/\s(e|ou|que|de|da|do|das|dos|pra|para|com|sem|mas|se|um|uma|o|a|and|or|the|to|of|with|but|if|an)$/i.test(line)) return null;
  return line;
}

// Filtro da resposta antes de enviar: formato, tamanho, frase inteira, menções, links e persona.
function cleanLine(raw, { truncated = false } = {}) {
  if (typeof raw !== 'string') return null;
  let line = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    // Rótulos e marcações que o modelo às vezes põe em volta da fala.
    .replace(/^(-#|#{1,3}|>)\s*/, '')
    .replace(/^(pyxie|fala|resposta|frase)\s*:\s*/i, '')
    .replace(/^\*\*([\s\S]+)\*\*$/, '$1')
    .replace(/^["“'\s]+|["”'\s]+$/g, '')
    .trim();
  line = finishSentence(line, truncated);
  if (!line || line.length > MAX_LEN) return null;
  if ((line.match(/\p{Extended_Pictographic}/gu) || []).length > 3) return null;
  if (violation(line)) return null;
  return line;
}

/** A fala parece estar no idioma pedido? Barra par PT/EN trocado ou resposta no idioma errado. */
function matchesLanguage(text, lang) {
  const words = ` ${normalize(text)} `;
  const hits = (list) => list.filter((w) => words.includes(` ${w} `)).length;
  const pt = hits(['voce', 'nao', 'que', 'pra', 'uma', 'com', 'isso', 'esse', 'essa', 'agora', 'aqui', 'so', 'ja', 'meu', 'minha']) + (/[ãõç]/i.test(text) ? 2 : 0);
  const en = hits(['you', 'your', 'the', 'and', 'this', 'that', 'with', 'now', 'just', 'not', 'my', 'is', 'it', 'of']);
  if (lang === 'en') return en >= pt;
  if (lang === 'pt') return pt >= en;
  return true;
}

// Apelido só com letras, números e pontuação simples: nada que pareça instrução para o modelo.
function safeNickname(nickname) {
  return String(nickname || '')
    .replace(/[^\p{L}\p{N} ._-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
}

function pickAngle(rng = Math.random) {
  const list = ANGLES.pt;
  let index = Math.floor(rng() * list.length);
  if (index === lastAngle) index = (index + 1) % list.length;
  lastAngle = index;
  return list[index];
}

function describeEvent(event, ctx) {
  if (event === 'daily') {
    const streak = Number(ctx.streak) >= 2 ? ` Ela mantém uma sequência de ${Number(ctx.streak)} dias seguidos.` : '';
    return `A pessoa acabou de pegar a recompensa diária de moedas (deu certo).${streak}`;
  }
  if (event === 'work') {
    const job = ctx.profession ? ` como ${String(ctx.profession).slice(0, 40)}` : '';
    return ctx.success === false
      ? `A pessoa errou o desafio do turno de trabalho${job} e ficou sem o salário desta vez.`
      : `A pessoa acabou de concluir com sucesso um turno de trabalho${job} e recebeu o salário.`;
  }
  const card = String(ctx.card || '').slice(0, 40);
  // Carta com nome de tema proibido (ex.: A Morte): reage à carta sem citar o nome.
  if (!card || BANNED.test(card)) return 'A pessoa acabou de tirar a carta do dia no tarot: uma carta de virada e recomeço. Não diga o nome da carta.';
  const side = ctx.reversed === undefined ? '' : ctx.reversed ? ' (invertida)' : ' (posição normal)';
  return `A pessoa acabou de tirar a carta do dia no tarot: ${card}${side}.`;
}

function buildPrompt(event, ctx, lang, { rng = Math.random } = {}) {
  const now = ctx.now ? new Date(ctx.now).getTime() : Date.now();
  const language = lang === 'en' ? 'inglês' : lang === 'es' ? 'espanhol' : 'português do Brasil';
  const nickname = safeNickname(ctx.nickname);
  const samples = staticLines(event, lang, {}, now).texts;
  const examples = samples.length >= 2 ? [...samples].sort(() => rng() - 0.5).slice(0, 2) : [];
  const facts = [
    `evento: ${event}`,
    describeEvent(event, ctx),
    `período do dia: ${periodOf(now)}`,
    nickname ? `apelido da pessoa: ${nickname}` : null,
  ].filter(Boolean);
  return [
    {
      role: 'system',
      content: [
        // Prompt enxuto de propósito: a conta tem limite de tokens por minuto dividido com os geradores.
        'Você escreve a fala da Pyxie, mascote de um servidor do Discord: fada dark-kawaii tsundere, mandona e dramática, ' +
          'que por baixo da marra gosta da pessoa (ajuda bufando; se escapa um carinho, disfarça). Ela é mulher e fala de si no feminino.',
        `Escreva UMA fala bem curta (uma frase; duas só se forem curtinhas; até 120 caracteres) em ${language}, dita direto para a pessoa ("você"), reagindo ao que aconteceu.`,
        '- A graça vem da situação (moedas, sorte, baralho, expediente) e da Pyxie se achando; nunca zoe a pessoa ' +
          '(aparência, inteligência, apelido, jeito, sono, valor). Ela sai bem na história.',
        '- Frase simples e natural de chat, gramática correta, que qualquer pessoa entenda de primeira; sem imagem confusa. Use só os fatos recebidos: ' +
          'não invente números, horários nem acontecimentos. Só fale de dormir se for madrugada.',
        '- Proibido: política, religião, sexualidade, saúde, morte, xingamento, @, links, aspas, mais de um emoji, ' +
          'voz de assistente ("Claro!", "Aqui está") e de vilão antigo ("mero mortal", "ora, ora").',
        '- Não comece com o apelido, "Plot twist", "Tô passada", "Slk", "Hmpf", "Tsc" nem "Ah,".',
        `- Forma desta fala: ${pickAngle(rng)}.`,
        examples.length ? `Exemplos do tom (não copie): ${examples.map((l) => `"${l}"`).join(' | ')}` : null,
        recentGenerated.length ? `Não repita nem imite: ${recentGenerated.slice(-3).map((l) => `"${l}"`).join(' | ')}` : null,
        'Responda só com a fala.',
      ]
        .filter(Boolean)
        .join('\n'),
    },
    { role: 'user', content: facts.join('\n') },
  ];
}

// Hora exata ou número que não veio nos fatos: o modelo recebe só o período do dia e a sequência,
// então "3 da manhã" ou "12 moedas" são invenção e a fala é trocada por uma pronta.
const SPELLED_HOUR = /\b(uma|duas|tr[eê]s|quatro|cinco|seis|sete|oito|nove|dez|onze|doze)( horas?)? d[ae] (manh[aã]|tarde|noite|madrugada)|\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) (a\.?m\.?|p\.?m\.?|o'clock|in the (morning|afternoon|evening))/i;
function inventsFacts(text, ctx = {}) {
  if (SPELLED_HOUR.test(text)) return true;
  const allowed = Number(ctx.streak) >= 2 ? String(Number(ctx.streak)) : null;
  return (text.match(/\d+/g) || []).some((n) => n !== allowed);
}

function cacheKey(event, ctx, lang) {
  // A carta e o resultado entram na chave: outra carta minutos depois não pode herdar a fala da anterior.
  return [event, ctx.userId || '', lang, ctx.card || '', ctx.reversed ? 'r' : '', ctx.success === false ? 'fail' : ''].join(':');
}

function remember(key, text, now) {
  cache.delete(key);
  cache.set(key, { text, at: now });
  while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
}

/**
 * Devolve { text, source: 'groq'|'cache'|'fallback' }.
 * options: { inCringelandia, lang, chat (injetável), now }
 */
async function line(event, ctx = {}, { inCringelandia = false, lang = 'pt', chat = null, now = Date.now() } = {}) {
  if (!EVENTS.includes(event)) return { text: '', source: 'none' };
  const vars = { name: ctx.nickname || '' };
  const user = ctx.userId || null;
  const fallback = () => ({ text: fallbackLine(event, lang, vars, user, now), source: 'fallback' });
  if (!inCringelandia) return fallback();

  const key = cacheKey(event, ctx, lang);
  const hit = cache.get(key);
  if (hit && now - hit.at < CACHE_MS) return { text: hit.text, source: 'cache' };

  // Groq em pausa (limite ou falhas seguidas): fala pronta na hora, sem gastar cota nem esperar.
  if (now < pausedUntil) return fallback();
  if (!takeQuota(now)) return fallback();

  const groq = chat || require('./groqClient').chatCompletionNow;
  let text = null;
  try {
    const res = await Promise.race([
      groq(
        { temperature: 0.7, max_tokens: 120, messages: buildPrompt(event, { ...ctx, now: new Date(now) }, lang) },
        { label: 'Voz da Pyxie', timeoutMs: TIMEOUT_MS }
      ),
      new Promise((resolve) => setTimeout(() => resolve({ ok: false, error: 'timeout' }), TIMEOUT_MS)),
    ]);
    if (res?.ok) {
      failures = 0;
      const choice = res.data?.choices?.[0];
      text = cleanLine(choice?.message?.content, { truncated: choice?.finish_reason === 'length' });
    } else if (res?.rateLimited) {
      pausedUntil = now + Math.max(30000, Number(res.retryAfterMs) || 0);
    } else if (++failures >= FAILURES_TO_PAUSE) {
      failures = 0;
      pausedUntil = now + FAILURE_PAUSE_MS;
    }
  } catch (_) {}
  if (text && (text.length < MIN_LEN || isCrutch(text) || !matchesLanguage(text, lang) || inventsFacts(text, ctx))) text = null;
  if (text && recentGenerated.some((prev) => normalize(prev) === normalize(text))) text = null;
  if (!text) return fallback();
  rememberGenerated(text);
  remember(key, text, now);
  return { text, source: 'groq' };
}

// Atalho para os comandos: resolve servidor e idioma a partir da interação/mensagem.
async function lineFor(event, source, ctx = {}) {
  try {
    const { CRINGELANDIA_GUILD_ID } = require('../config/scopes');
    const { getLanguage } = require('../utils/i18n');
    const guildId = source?.guildId ?? source?.guild?.id ?? null;
    const nickname = source?.member?.displayName || source?.user?.globalName || source?.author?.globalName || source?.user?.username || source?.author?.username || '';
    const userId = source?.user?.id || source?.author?.id;
    const res = await line(event, { nickname, userId, ...ctx }, { inCringelandia: guildId === CRINGELANDIA_GUILD_ID, lang: getLanguage(source) });
    return res.text;
  } catch (_) {
    return '';
  }
}

function _resetCache() {
  cache.clear();
  recentGenerated.length = 0;
  failures = 0;
  pausedUntil = 0;
  lastAngle = -1;
}

module.exports = {
  line,
  lineFor,
  cleanLine,
  violation,
  matchesLanguage,
  finishSentence,
  inventsFacts,
  fallbackLine,
  buildPrompt,
  periodOf,
  isCrutch,
  normalize,
  DAILY_CAP,
  _resetCache,
};
