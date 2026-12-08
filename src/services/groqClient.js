const path = require('path');
const { readJson, writeJsonAtomic } = require('../utils/atomicJson');

try {
  require('dotenv').config();
} catch (_) {}

/**
 * Cliente Groq compartilhado por todos os serviços de IA (geradores, voz, Oráculo, moderação, radar).
 * Todas as chamadas passam por uma fila única (uma requisição por vez, com espaçamento mínimo),
 * porque os três serviços dividem a mesma GROQ_API_KEY e o mesmo limite de tokens por minuto.
 */

const CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MODELS_URL = 'https://api.groq.com/openai/v1/models';

// Modelos por papel, em ordem de preferência. A Groq aposenta modelos sem aviso (os llama-3.x
// sumiram e toda chamada passou a voltar 404), então nenhum serviço fixa nome de modelo: quem
// chama omite `model` e o cliente escolhe o primeiro da lista que a conta ainda enxerga.
const SEEDER_MODELS = ['qwen/qwen3.8-27b', 'openai/gpt-oss-120b', 'openai/gpt-oss-20b'];
const FAST_MODELS = ['qwen/qwen3.8-27b', 'openai/gpt-oss-20b', 'openai/gpt-oss-120b'];
// Respostas longas ou de conta (lote de matemática, conferência de gabarito): o qwen tem teto de
// 1000 tokens de saída por minuto na conta gratuita e recusa na hora qualquer pedido maior.
const LONG_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'];
const MODEL_CACHE_MS = 6 * 60 * 60 * 1000;
const MODEL_RETRY_MS = 5 * 60 * 1000;
// Os gpt-oss pensam antes de responder e o raciocínio gasta `max_tokens`: sem essa folga a
// resposta volta vazia (finish_reason "length").
const REASONING_MARGIN_TOKENS = 700;
const QUEUE_TIMEOUT_MS = 90000;
const NOW_TIMEOUT_MS = 45000;

const MIN_INTERVAL_MS = Number(process.env.GROQ_MIN_INTERVAL_MS) || 20000;
const DEFAULT_MAX_RETRIES = 4;
const FALLBACK_BACKOFF_MS = 20000;
const POST_429_COOLDOWN_MS = 5000;
// Esperas maiores que isso indicam cota diária esgotada: pausa a fila em vez de bloquear o processo.
const MAX_INLINE_WAIT_MS = 5 * 60 * 1000;

// Sempre pelo PYXIE_DATA_DIR: fixo em data/, o bot de teste e a suíte gravavam no estado de produção.
function stateFile() {
  return path.join(process.env.PYXIE_DATA_DIR || path.join(__dirname, '../../data'), 'groqSchedulerState.json');
}
const MAX_GROQ_LOGS = 50;

function getGroqLogsFile() {
  const dir = process.env.PYXIE_DATA_DIR || path.join(__dirname, '../../data');
  return path.join(dir, 'groqMessageLogs.json');
}

function recordGroqLog({ label, model, ok, status, error, rateLimited, preview, force = false }) {
  try {
    // Nunca polui o log real de produção durante testes automatizados ou CI
    if (!force && (process.env.PYXIE_CI_FIXTURES === '1' || process.env.NODE_ENV === 'test' || process.env.GROQ_API_KEY === 'test-key')) {
      return;
    }
    const file = getGroqLogsFile();
    const list = readJson(file, []);
    const arr = Array.isArray(list) ? list : [];
    arr.unshift({
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      at: new Date().toISOString(),
      label: String(label || 'Groq').slice(0, 64),
      model: String(model || '').slice(0, 80),
      ok: Boolean(ok),
      status: status || null,
      rateLimited: Boolean(rateLimited),
      error: error ? String(error).slice(0, 120) : null,
      preview: preview ? String(preview).replace(/\s+/g, ' ').trim().slice(0, 320) : '',
    });
    if (arr.length > MAX_GROQ_LOGS) arr.length = MAX_GROQ_LOGS;
    writeJsonAtomic(file, arr);
  } catch (_) {}
}

function getGroqMessageLogs({ limit = 50 } = {}) {
  const file = getGroqLogsFile();
  const list = readJson(file, []);
  const arr = Array.isArray(list) ? list : [];
  const capped = Math.max(1, Math.min(MAX_GROQ_LOGS, Number(limit) || 50));
  return arr.slice(0, capped);
}

let queueTail = Promise.resolve();
let lastRequestAt = 0;
let pausedUntil = 0;
const modelCache = new Map();
const outputCaps = new Map();

function isReasoningModel(model) {
  return /^openai\/gpt-oss/i.test(String(model || ''));
}

/** Ajusta o corpo ao modelo: nos modelos que raciocinam, esforço baixo, raciocínio oculto e folga de tokens. */
function adaptBody(body) {
  if (!isReasoningModel(body?.model)) return body;
  return {
    ...body,
    reasoning_effort: body.reasoning_effort || 'low',
    include_reasoning: false,
    max_tokens: (Number(body.max_tokens) || 256) + REASONING_MARGIN_TOKENS,
  };
}

/**
 * Texto da resposta, sem o raciocínio que alguns modelos deixam vazar (<think>…</think>).
 * `truncated` avisa que a resposta bateu no limite de tokens e parou no meio.
 */
function readText(res) {
  const choice = (res?.data || res)?.choices?.[0];
  const raw = typeof choice?.message?.content === 'string' ? choice.message.content : '';
  const text = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^[\s\S]*<\/think>/i, '')
    .replace(/<think>[\s\S]*$/i, '')
    .trim();
  return { text, truncated: choice?.finish_reason === 'length' };
}

/** Objeto JSON da resposta (aceita cerca de markdown em volta); null se veio cortado ou inválido. */
function readJsonReply(res) {
  const { text, truncated } = readText(res);
  if (!text || truncated) return null;
  const body = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    const parsed = JSON.parse(body);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (_) {
    const start = body.indexOf('{');
    const end = body.lastIndexOf('}');
    if (start === -1 || end <= start) return null;
    try {
      const parsed = JSON.parse(body.slice(start, end + 1));
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (__) {
      return null;
    }
  }
}

function isModelGone(status, errText) {
  return status === 404 || /model_not_found|model_decommissioned|does not exist|decommissioned/i.test(String(errText || ''));
}

/**
 * 429 "Request too large": o pedido sozinho passa do teto do modelo. Esperar não resolve (a Groq
 * manda `x-should-retry: false`); o que resolve é outro modelo. Guarda o teto de saída aprendido
 * para os próximos pedidos grandes irem direto ao modelo que aguenta.
 */
function isRequestTooLarge(message) {
  return /request too large/i.test(String(message || ''));
}

function learnOutputCap(model, message) {
  const limit = Number(String(message || '').match(/output tokens per minute[^:]*:\s*Limit (\d+)/i)?.[1]);
  if (model && limit > 0) outputCaps.set(model, { limit, until: Date.now() + MODEL_CACHE_MS });
}

function exceedsOutputCap(model, body) {
  const cap = outputCaps.get(model);
  if (!cap || Date.now() > cap.until) return false;
  return Number(adaptBody({ ...body, model }).max_tokens) > cap.limit;
}

/** Modelo para este pedido: o primeiro da lista que existe, não foi descartado e aguenta o tamanho da resposta. */
async function pickModel(models, body, skip = []) {
  const blocked = models.filter((m) => skip.includes(m) || exceedsOutputCap(m, body));
  if (blocked.length >= models.length) return skip.length ? null : resolveModel(models);
  return resolveModel(models.filter((m) => !blocked.includes(m)));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Converte o tempo pedido pela Groq em milissegundos.
 * Aceita o header `retry-after` (segundos) e mensagens como
 * "try again in 7.5s", "try again in 2m30.5s", "try again in 1h2m3s" ou "try again in 450ms".
 */
function parseRetryDelayMs(retryAfterHeader, message = '') {
  const headerSec = parseFloat(retryAfterHeader);
  let headerMs = Number.isFinite(headerSec) && headerSec >= 0 ? headerSec * 1000 : null;

  let messageMs = null;
  const match = String(message).match(/try again in ((?:\d+(?:\.\d+)?(?:ms|h|m|s))+)/i);
  if (match) {
    messageMs = 0;
    for (const [, value, unit] of match[1].matchAll(/(\d+(?:\.\d+)?)(ms|h|m|s)/gi)) {
      const n = parseFloat(value);
      const u = unit.toLowerCase();
      messageMs += u === 'h' ? n * 3600000 : u === 'm' ? n * 60000 : u === 's' ? n * 1000 : n;
    }
  }

  if (headerMs === null && messageMs === null) return null;
  return Math.ceil(Math.max(headerMs || 0, messageMs || 0));
}

function enqueue(task) {
  const run = queueTail.then(task, task);
  queueTail = run.catch(() => {});
  return run;
}

async function waitForSlot() {
  const wait = lastRequestAt + MIN_INTERVAL_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastRequestAt = Date.now();
}

/**
 * Envia um chat completion pela fila única.
 * @returns {Promise<{ ok: boolean, status?: number, data?: object, rateLimited?: boolean, error?: string }>}
 */
function chatCompletion(body, { label = 'Groq', maxRetries = DEFAULT_MAX_RETRIES, models = SEEDER_MODELS } = {}) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return Promise.resolve({ ok: false, error: 'missing_api_key' });

  return enqueue(async () => {
    const autoModel = !body?.model;
    let model = autoModel ? await pickModel(models, body) : body.model;
    let swappedModel = false;
    const tooLargeFor = [];
    for (let attempt = 0; ; attempt++) {
      if (Date.now() < pausedUntil) {
        return { ok: false, rateLimited: true, error: 'paused' };
      }

      await waitForSlot();

      let response;
      try {
        response = await fetch(CHAT_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify(adaptBody({ ...body, model })),
          // Sem prazo, uma conexão pendurada travava a fila única e todos os geradores com ela.
          signal: AbortSignal.timeout(QUEUE_TIMEOUT_MS),
        });
      } catch (err) {
        if (attempt < 2) {
          await sleep(3000 * (attempt + 1));
          continue;
        }
        recordGroqLog({ label, model, ok: false, error: err.message });
        return { ok: false, error: err.message };
      }

      if (response.status === 429) {
        const errJson = await response.json().catch(() => ({}));
        if (isRequestTooLarge(errJson.error?.message)) {
          learnOutputCap(model, errJson.error?.message);
          tooLargeFor.push(model);
          const next = autoModel ? await pickModel(models, body, tooLargeFor) : null;
          if (next && !tooLargeFor.includes(next)) {
            console.log(`[Groq] ${label}: pedido grande demais para ${model}, tentando ${next}.`);
            model = next;
            attempt--;
            continue;
          }
          console.warn(`[Groq] ${label}: pedido grande demais para todos os modelos da lista.`);
          recordGroqLog({ label, model, ok: false, status: 429, error: 'request_too_large' });
          return { ok: false, status: 429, error: 'request_too_large' };
        }
        const requested = parseRetryDelayMs(response.headers.get('retry-after'), errJson.error?.message);
        const waitMs = (requested ?? FALLBACK_BACKOFF_MS * 2 ** attempt) + 1000;

        if (waitMs > MAX_INLINE_WAIT_MS) {
          pausedUntil = Date.now() + waitMs;
          console.log(
            `[Groq] ${label}: cota esgotada, fila pausada por ${Math.ceil(waitMs / 60000)} min (até ${new Date(pausedUntil).toISOString()}).`
          );
          recordGroqLog({ label, model, ok: false, status: 429, rateLimited: true, error: 'quota_exhausted' });
          return { ok: false, rateLimited: true, error: 'quota_exhausted' };
        }
        if (attempt >= maxRetries) {
          console.log(`[Groq] ${label}: limite por minuto ainda ativo após ${attempt + 1} tentativa(s). Lote adiado.`);
          recordGroqLog({ label, model, ok: false, status: 429, rateLimited: true, error: 'rate_limit' });
          return { ok: false, rateLimited: true, error: 'rate_limit' };
        }

        console.log(`[Groq] ${label}: limite por minuto (429). Aguardando ${Math.ceil(waitMs / 1000)}s (tentativa ${attempt + 1}/${maxRetries}).`);
        await sleep(waitMs + POST_429_COOLDOWN_MS);
        lastRequestAt = Date.now();
        continue;
      }

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        console.warn(`[Groq] ${label}: erro HTTP ${response.status}: ${errText.slice(0, 120)}`);
        recordGroqLog({ label, model, ok: false, status: response.status, error: `http_${response.status}` });
        // Modelo aposentado: esquece a escolha e tenta uma vez com o próximo da lista.
        if (isModelGone(response.status, errText)) {
          forgetModels();
          if (autoModel && !swappedModel) {
            const next = await resolveModel(models);
            if (next && next !== model) {
              swappedModel = true;
              model = next;
              continue;
            }
          }
        }
        return { ok: false, status: response.status, error: 'http_error' };
      }

      try {
        const data = await response.json();
        const preview = data?.choices?.[0]?.message?.content || '';
        recordGroqLog({ label, model: model || data?.model, ok: true, status: response.status, preview });
        return { ok: true, status: response.status, data, model };
      } catch (err) {
        recordGroqLog({ label, model, ok: false, status: response.status, error: 'invalid_json' });
        return { ok: false, status: response.status, error: 'invalid_json' };
      }
    }
  });
}

/**
 * Uma chamada só, fora da fila dos geradores: para quem está esperando resposta (falas da
 * Pyxie e moderação). Não espera nem tenta de novo; num 429 devolve quanto tempo aguardar.
 * @returns {Promise<{ ok: boolean, data?: object, rateLimited?: boolean, retryAfterMs?: number, error?: string }>}
 */
async function chatCompletionNow(body, { label = 'Groq', timeoutMs = NOW_TIMEOUT_MS, models = FAST_MODELS } = {}) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return { ok: false, error: 'missing_api_key' };
  const autoModel = !body?.model;
  const deadline = Date.now() + timeoutMs;
  let model = body?.model;
  try {
    if (autoModel) model = await pickModel(models, body);
    const tooLargeFor = [];
    for (let swapped = false; ; swapped = true) {
      const response = await fetch(CHAT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify(adaptBody({ ...body, model })),
        signal: AbortSignal.timeout(Math.max(250, deadline - Date.now())),
      });
      if (response.status === 429) {
        const errJson = await response.json().catch(() => ({}));
        if (isRequestTooLarge(errJson.error?.message)) {
          learnOutputCap(model, errJson.error?.message);
          tooLargeFor.push(model);
          const next = autoModel ? await pickModel(models, body, tooLargeFor) : null;
          if (next && !tooLargeFor.includes(next)) {
            model = next;
            continue;
          }
          recordGroqLog({ label, model, ok: false, status: 429, error: 'request_too_large' });
          return { ok: false, status: 429, error: 'request_too_large' };
        }
        const retryAfterMs = parseRetryDelayMs(response.headers.get('retry-after'), errJson.error?.message) ?? FALLBACK_BACKOFF_MS;
        console.log(`[Groq] ${label}: limite (429), tentar de novo em ${Math.ceil(retryAfterMs / 1000)}s.`);
        recordGroqLog({ label, model, ok: false, status: 429, rateLimited: true, error: 'rate_limit' });
        return { ok: false, rateLimited: true, retryAfterMs };
      }
      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        console.warn(`[Groq] ${label}: erro HTTP ${response.status}: ${errText.slice(0, 120)}`);
        recordGroqLog({ label, model, ok: false, status: response.status, error: `http_${response.status}` });
        // Modelo aposentado: esquece a escolha e tenta uma vez com o próximo da lista.
        if (isModelGone(response.status, errText)) {
          forgetModels();
          if (autoModel && !swapped) {
            const next = await resolveModel(models);
            if (next && next !== model) {
              model = next;
              continue;
            }
          }
        }
        return { ok: false, status: response.status, error: 'http_error' };
      }
      const data = await response.json();
      const preview = data?.choices?.[0]?.message?.content || '';
      recordGroqLog({ label, model: model || data?.model, ok: true, status: response.status, preview });
      return { ok: true, data, model };
    }
  } catch (err) {
    const error = err?.name === 'TimeoutError' ? 'timeout' : err.message;
    recordGroqLog({ label, model, ok: false, error });
    return { ok: false, error };
  }
}

/**
 * Escolhe o primeiro modelo da lista que a conta enxerga em /models. A escolha vale 6 h (a lista
 * da Groq muda); se a consulta falhar, usa o primeiro da lista e confere de novo em 5 min.
 */
async function resolveModel(candidates = SEEDER_MODELS, fallback = candidates[0]) {
  const key = candidates.join('|');
  const hit = modelCache.get(key);
  if (hit && Date.now() < hit.until) return hit.model;

  const apiKey = process.env.GROQ_API_KEY;
  let chosen = fallback;
  let verified = false;
  if (apiKey) {
    try {
      const res = await fetch(MODELS_URL, { headers: { Authorization: `Bearer ${apiKey}` }, signal: AbortSignal.timeout(8000) });
      if (res.ok) {
        const data = await res.json();
        const available = new Set((data.data || []).filter((m) => m.active !== false).map((m) => m.id));
        const found = candidates.find((m) => available.has(m));
        if (found) {
          chosen = found;
          verified = true;
        } else if (available.size) {
          console.warn(`[Groq] Nenhum modelo da lista está disponível (${candidates.join(', ')}). Atualize a lista em groqClient.js.`);
        }
      }
    } catch (_) {}
  }
  modelCache.set(key, { model: chosen, until: Date.now() + (verified ? MODEL_CACHE_MS : MODEL_RETRY_MS) });
  return chosen;
}

/** Modelo que a última consulta escolheu para a lista (sem ir à rede); null se ainda não consultou. */
function currentModel(candidates = SEEDER_MODELS) {
  return modelCache.get(candidates.join('|'))?.model || null;
}

function forgetModels() {
  modelCache.clear();
  outputCaps.clear();
}

/** Último início de lote de um agendador, persistido para sobreviver a reinícios do PM2. */
function getLastRun(schedulerKey) {
  const state = readJson(stateFile(), {});
  return Number(state[schedulerKey]) || 0;
}

function markRun(schedulerKey, at = Date.now()) {
  const state = readJson(stateFile(), {});
  state[schedulerKey] = at;
  writeJsonAtomic(stateFile(), state);
}

/** Atraso até o próximo lote: nunca no boot; respeita o intervalo desde o último lote real. */
function computeFirstRunDelay(lastRunAt, intervalMs, now = Date.now(), minDelayMs = 10 * 60 * 1000) {
  const dueIn = lastRunAt ? lastRunAt + intervalMs - now : intervalMs;
  return Math.max(minDelayMs, dueIn);
}

function getQueueStatus() {
  return { minIntervalMs: MIN_INTERVAL_MS, pausedUntil: pausedUntil > Date.now() ? pausedUntil : null };
}

module.exports = {
  SEEDER_MODELS,
  FAST_MODELS,
  LONG_MODELS,
  chatCompletion,
  chatCompletionNow,
  resolveModel,
  currentModel,
  forgetModels,
  adaptBody,
  readText,
  readJsonReply,
  parseRetryDelayMs,
  computeFirstRunDelay,
  getLastRun,
  markRun,
  getQueueStatus,
  getGroqMessageLogs,
  recordGroqLog,
};
