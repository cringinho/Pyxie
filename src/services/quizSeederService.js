const fs = require('fs');
const path = require('path');
const groqClient = require('./groqClient');

try {
  require('dotenv').config();
} catch (_) {}

const DATA_FILE = path.join(__dirname, '../data/quiz_questions.json');

const TARGET_TOTAL = 600;
const QUESTIONS_PER_LEVEL = 150; // 4 níveis x 150 = 600 questões
const MAX_CHOICE_LENGTH = 120;

const hasApiKey = () => Boolean(process.env.GROQ_API_KEY);
const questionKey = (text) => String(text || '').toLowerCase().replace(/\s+/g, ' ').trim();
const sameText = (a, b) => questionKey(a) === questionKey(b);

const QUIZ_TOPICS = [
  'Ciência Geral & Astronomia',
  'História Mundial & Civilizações Antigas',
  'Geografia Global & Capitais',
  'Cultura Pop, Cinema & Quadrinhos',
  'Jogos, Videogames & E-Sports',
  'Tecnologia, Internet & Computação',
  'Literatura Clássica & Mitologia',
  'Música, Arte & Instrumentos',
  'Biologia, Animais & Natureza',
  'Química, Física & Elementos',
  'Culinária Mundial & Gastronomia',
  'Lógica, Charadas & Raciocínio Matemático',
];

let schedulerTimer = null;
let firstRunTimer = null;
let isJobRunning = false;
let lastRunTimestamp = null;
let nextRunTimestamp = null;

const DEFAULT_INTERVAL_MS = 3 * 60 * 60 * 1000;
const SCHEDULER_KEY = 'quizSeeder';

function loadDatabase() {
  if (fs.existsSync(DATA_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      if (Array.isArray(parsed)) return parsed;
      if (parsed && Array.isArray(parsed.questions)) return parsed.questions;
    } catch (_) {}
  }
  return [];
}

function saveDatabase(data) {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  // Escrita atômica (tmp + rename) mantendo o arquivo legível, que é versionado.
  const tmp = `${DATA_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, DATA_FILE);
}

/** Lado (pt ou en) pronto para o jogo, ou null: pergunta, resposta e exatamente 3 erradas distintas. */
function cleanSide(side) {
  if (!side || typeof side.question !== 'string' || typeof side.correct !== 'string' || !Array.isArray(side.wrongs)) return null;
  const question = side.question.trim();
  const correct = side.correct.trim();
  if (question.length < 12 || !correct || correct.length > MAX_CHOICE_LENGTH) return null;
  const wrongs = [];
  for (const raw of side.wrongs) {
    const wrong = typeof raw === 'string' ? raw.trim() : '';
    if (!wrong || wrong.length > MAX_CHOICE_LENGTH || sameText(wrong, correct) || wrongs.some((w) => sameText(w, wrong))) continue;
    wrongs.push(wrong);
  }
  if (wrongs.length < 3) return null;
  return { question, correct, wrongs: wrongs.slice(0, 3) };
}

/** Nível com menos perguntas, para o banco crescer equilibrado entre os quatro. */
function leastFilledLevel(list) {
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const q of list || []) {
    const level = Number(q?.level);
    if (counts[level] !== undefined) counts[level]++;
  }
  return Number(Object.entries(counts).sort((a, b) => a[1] - b[1] || a[0] - b[0])[0][0]);
}

/**
 * Gera 1 pergunta de quiz via Groq AI com paridade bilíngue completa.
 */
async function fetchSingleQuestion(level = 1, topic = 'Ciência Geral', attempt = 1) {
  if (!hasApiKey()) return null;

  const difficultyName = level === 1 ? 'Iniciante' : level === 2 ? 'Intermediário' : level === 3 ? 'Avançado' : 'Mestre Supremo';
  const prompt = `Você é um gerador de banco de perguntas para um minigame de Quiz cultural e nerd no Discord.
Gere estritamente um objeto JSON com exatamente 1 pergunta desafiadora de quiz sobre "${topic}" com dificuldade nível ${level} (${difficultyName}).

REGRAS OBRIGATÓRIAS:
1. Retorne APENAS o JSON puro. Não use preâmbulos, explicações ou blocos de markdown.
2. Paridade bilíngue completa com blocos "pt" e "en".
3. Crie 1 resposta "correct" e exatamente 3 alternativas "wrongs" (incorretas), todas diferentes entre si.
4. As alternativas erradas DEVEM ser plausíveis e enganosas (sem absurdos cômicos).
5. O texto de cada alternativa deve ter no máximo 70 caracteres.
6. Inclua "level": ${level} e "topic": "${topic}".
7. A resposta precisa ser um fato verificável e consensual; só existe UMA alternativa certa. Não crie pergunta de opinião, de "o maior/melhor" sem critério, nem que dependa da data de hoje.

ESTRUTURA DO JSON:
{
  "level": ${level},
  "topic": "${topic}",
  "pt": {
    "question": "Pergunta em português...",
    "correct": "Resposta correta",
    "wrongs": ["Alternativa errada 1", "Alternativa errada 2", "Alternativa errada 3"]
  },
  "en": {
    "question": "Question in English...",
    "correct": "Correct answer",
    "wrongs": ["Wrong choice 1", "Wrong choice 2", "Wrong choice 3"]
  }
}`;

  try {
    const response = await groqClient.chatCompletion(
      {
        max_tokens: 600,
        response_format: { type: 'json_object' },
        temperature: 0.7,
        messages: [
          {
            role: 'system',
            content: 'You are a professional trivia and quiz JSON generator assistant. Always output valid JSON strictly matching the user schema.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
      },
      { label: 'Quiz Seeder' }
    );

    if (response.rateLimited) return { error: 'rate_limit' };
    if (!response.ok) return null;

    const parsed = groqClient.readJsonReply(response);
    // JSON inválido ou cortado: uma nova tentativa (a fila já cuida do espaçamento)
    if (!parsed) return attempt <= 1 ? fetchSingleQuestion(level, topic, attempt + 1) : null;
    const item = Array.isArray(parsed.questions) ? parsed.questions[0] : parsed;

    const pt = cleanSide(item?.pt);
    const en = cleanSide(item?.en);
    if (!pt || !en) return null;

    return {
      id: `quiz_ai_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      // O nível é o pedido: o que o modelo devolve não muda em que rodada a pergunta aparece.
      level,
      topic,
      question: pt.question,
      correct: pt.correct,
      wrongs: pt.wrongs,
      pt,
      en,
    };
  } catch (err) {
    return null;
  }
}

/**
 * Executa lote de geração para enriquecer o banco de quiz.
 */
async function generateBatch({ count = 5 } = {}) {
  if (isJobRunning) {
    return { success: false, message: 'Um lote de geração de quiz já está em andamento.' };
  }

  isJobRunning = true;
  lastRunTimestamp = Date.now();
  groqClient.markRun(SCHEDULER_KEY, lastRunTimestamp);

  try {
    const list = loadDatabase();
    // Meta batida ou sem chave: nada a gerar (antes o "&&" deixava o lote passar da meta).
    if (list.length >= TARGET_TOTAL || !hasApiKey()) {
      return { success: true, added: 0, message: 'Meta de 600 perguntas já atingida.', total: list.length, isCompleted: list.length >= TARGET_TOTAL };
    }

    let added = 0;
    for (let i = 0; i < count && list.length < TARGET_TOTAL; i++) {
      const level = leastFilledLevel(list);
      const topic = QUIZ_TOPICS[Math.floor(Math.random() * QUIZ_TOPICS.length)];
      const question = await fetchSingleQuestion(level, topic);
      if (question && question.error === 'rate_limit') {
        console.log('[Quiz Seeder] Limite da Groq ativo. Lote encerrado até a próxima janela programada.');
        break;
      }
      // Pergunta que o banco já tem (mesmo enunciado) não entra de novo.
      if (question && !list.some((q) => sameText(q.pt?.question || q.question, question.pt.question))) {
        list.push(question);
        added++;
        saveDatabase(list);
      }
    }

    return {
      success: true,
      added,
      total: list.length,
      isCompleted: list.length >= TARGET_TOTAL,
    };
  } finally {
    isJobRunning = false;
  }
}

function getStatus() {
  const list = loadDatabase();
  const perLevel = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const q of list) {
    const lvl = Number(q.level) || 1;
    if (perLevel[lvl] !== undefined) perLevel[lvl]++;
  }

  return {
    targetTotal: TARGET_TOTAL,
    currentTotal: list.length,
    progressPercentage: Math.min(100, parseFloat(((list.length / TARGET_TOTAL) * 100).toFixed(1))),
    perLevel,
    isCompleted: list.length >= TARGET_TOTAL,
    isJobRunning,
    lastRunTimestamp,
    nextRunTimestamp,
    selectedModel: groqClient.currentModel(groqClient.SEEDER_MODELS) || groqClient.SEEDER_MODELS[0],
  };
}

function startScheduler(intervalMs = DEFAULT_INTERVAL_MS) {
  if (schedulerTimer || firstRunTimer) return;

  const list = loadDatabase();
  if (list.length >= TARGET_TOTAL || !hasApiKey()) {
    return;
  }

  const runScheduled = async () => {
    nextRunTimestamp = Date.now() + intervalMs;
    if (loadDatabase().length >= TARGET_TOTAL) {
      stopScheduler();
      return;
    }
    console.log('[Quiz Seeder] Executando lote programado de quiz (ciclo de 3 horas)...');
    await generateBatch({ count: 4 });
  };

  // Sem lote no boot: o primeiro lote respeita o intervalo desde o último lote real (persistido em disco)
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
    console.log('[Quiz Seeder] Agendador de quiz finalizado.');
  }
}

module.exports = {
  TARGET_TOTAL,
  QUESTIONS_PER_LEVEL,
  QUIZ_TOPICS,
  loadDatabase,
  saveDatabase,
  generateBatch,
  fetchSingleQuestion,
  getStatus,
  startScheduler,
  stopScheduler,
};

