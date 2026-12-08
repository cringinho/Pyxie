const { dataDir: pyxieDataDir, dataPath: pyxieDataPath } = require('../utils/dataDir');
const fs = require('node:fs');
const path = require('node:path');
const { getIntrospectedCommands, getIntrospectedCommandMap } = require('./commandIntrospector');

const TELEMETRY_FILE = pyxieDataPath( 'commandTelemetry.json');
const FLUSH_INTERVAL_MS = 60 * 1000; // 60 segundos
// A média esconde o pior caso: um comando com média de 500 ms pode ter levado 8 s uma vez.
const SLOW_COMMAND_MS = 3000;
// O Discord invalida um clique que fica 3 s sem a primeira resposta; a partir de 2 s já é zona de risco.
const SLOW_ACK_MS = 2000;
const MAX_COMPONENT_KEYS = 200;
const LATE_DELIVERY_MS = 1500;
const RETENTION_MS = 45 * 24 * 60 * 60 * 1000;
const ACK_METHODS = ['reply', 'deferReply', 'update', 'deferUpdate', 'showModal'];

let telemetryState = {
  version: 2,
  lastFlush: Date.now(),
  commands: {},
  hourlyBuckets: {}, // 'YYYY-MM-DD-HH': { total, slash, prefix, errors, byCommand: { [name]: count } }
  components: {}, // 'album:next': { key, kind, total, errors, totalAckMs, maxAckMs, slowCount, lastUsed }
};

let isDirty = false;
let flushTimer = null;
// Quem grava é o processo do bot; o do site só lê. Guardar a data do arquivo deixa o leitor
// perceber que há dados novos em disco (antes ele ficava com a foto de quando o site subiu).
let loadedMtimeMs = 0;

function fileMtimeMs() {
  try {
    return fs.statSync(TELEMETRY_FILE).mtimeMs;
  } catch (_) {
    return 0;
  }
}

/** Nome real do comando: quem digita `py!trampo` conta para `py-work`, não para uma linha "trampo". */
function canonicalize(rawName) {
  const key = String(rawName || '').toLowerCase().trim();
  try {
    const known = getIntrospectedCommandMap().get(key);
    if (known?.name) return known.name;
  } catch (_) {}
  return key;
}

function addCounts(into, from) {
  for (const [key, value] of Object.entries(from || {})) {
    into[key] = (into[key] || 0) + (Number(value) || 0);
  }
}

/**
 * Junta no comando real o que foi contado sob um apelido (dados antigos do prefixo).
 * Só em memória: quem persiste é o processo que grava, na próxima vez que registrar algo.
 */
function mergeAliasEntries() {
  let merged = 0;
  for (const key of Object.keys(telemetryState.commands)) {
    const canonical = canonicalize(key);
    if (canonical === key) continue;
    const from = telemetryState.commands[key];
    const into = telemetryState.commands[canonical];
    if (!from || !into) continue;
    if (from.total > 0) {
      into.firstUsed = into.total > 0 ? Math.min(into.firstUsed || from.firstUsed, from.firstUsed || into.firstUsed) : from.firstUsed || into.firstUsed;
      into.lastUsed = Math.max(into.lastUsed || 0, from.lastUsed || 0);
      for (const field of ['total', 'slash', 'prefix', 'errors', 'totalDurationMs', 'slowCount']) {
        into[field] = (into[field] || 0) + (from[field] || 0);
      }
      into.maxDurationMs = Math.max(into.maxDurationMs || 0, from.maxDurationMs || 0);
      for (const field of ['languages', 'guilds', 'users']) {
        if (!into[field]) into[field] = {};
        addCounts(into[field], from[field]);
      }
      if (!into.hourly) into.hourly = {};
      for (const [hourKey, bucket] of Object.entries(from.hourly || {})) {
        if (!into.hourly[hourKey]) into.hourly[hourKey] = { total: 0, slash: 0, prefix: 0, errors: 0 };
        const target = into.hourly[hourKey];
        for (const field of ['total', 'slash', 'prefix', 'errors', 'durMs', 'slow']) {
          if (bucket[field]) target[field] = (target[field] || 0) + bucket[field];
        }
        if (bucket.maxMs) target.maxMs = Math.max(target.maxMs || 0, bucket.maxMs);
      }
    }
    delete telemetryState.commands[key];
    merged += 1;
  }
  if (!merged) return 0;
  for (const bucket of Object.values(telemetryState.hourlyBuckets)) {
    for (const key of Object.keys(bucket.byCommand || {})) {
      const canonical = canonicalize(key);
      if (canonical === key) continue;
      bucket.byCommand[canonical] = (bucket.byCommand[canonical] || 0) + bucket.byCommand[key];
      delete bucket.byCommand[key];
    }
  }
  return merged;
}

function safeAtomicWrite(filePath, data) {
  let tmp = null;
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    tmp = `${filePath}.tmp.${Date.now()}.${Math.random().toString(36).slice(2, 6)}`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmp, filePath);
  } catch (err) {
    console.error('[commandTelemetry] Erro ao gravar telemetria atomicamente:', err.message);
    if (tmp && fs.existsSync(tmp)) {
      try { fs.unlinkSync(tmp); } catch (_) {}
    }
  }
}

/**
 * Garante que todos os comandos descobertos no código existam na telemetria viva
 */
function hydrateFromIntrospector() {
  try {
    const introspected = getIntrospectedCommands();
    for (const cmd of introspected) {
      const canonicalName = cmd.name;
      if (!telemetryState.commands[canonicalName]) {
        telemetryState.commands[canonicalName] = {
          name: canonicalName,
          category: cmd.category || 'utilidades',
          moduleId: cmd.moduleId || 'core',
          discordScope: cmd.discordScope || 'global',
          accessLevel: cmd.accessLevel || 'public',
          total: 0,
          slash: 0,
          prefix: 0,
          errors: 0,
          totalDurationMs: 0,
          firstUsed: Date.now(),
          lastUsed: 0,
          languages: { 'pt-BR': 0, en: 0 },
          guilds: {},
          users: {},
          hourly: {},
        };
      } else {
        // Atualiza categoria e módulo caso tenha mudado no código
        const existing = telemetryState.commands[canonicalName];
        if (cmd.category && (!existing.category || existing.category === 'general')) {
          existing.category = cmd.category;
        }
        if (cmd.moduleId && !existing.moduleId) {
          existing.moduleId = cmd.moduleId;
        }
        if (cmd.discordScope && !existing.discordScope) {
          existing.discordScope = cmd.discordScope;
        }
      }
    }
  } catch (err) {
    console.warn('[commandTelemetry] Aviso ao sincronizar com commandIntrospector:', err.message);
  }
}

function loadTelemetry() {
  loadedMtimeMs = fileMtimeMs();
  try {
    if (fs.existsSync(TELEMETRY_FILE)) {
      const raw = fs.readFileSync(TELEMETRY_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.commands === 'object') {
        telemetryState = {
          version: parsed.version || 2,
          lastFlush: parsed.lastFlush || Date.now(),
          commands: parsed.commands || {},
          hourlyBuckets: parsed.hourlyBuckets || {},
          components: parsed.components && typeof parsed.components === 'object' ? parsed.components : {},
        };
      }
    }
  } catch (err) {
    console.warn('[commandTelemetry] Não foi possível ler telemetria anterior, iniciando limpo:', err.message);
  }
  hydrateFromIntrospector();
  mergeAliasEntries();
}

/** Recarrega do disco se outro processo gravou. Quem tem dados ainda não gravados não recarrega. */
function refreshFromDisk() {
  if (isDirty) return;
  const current = fileMtimeMs();
  if (current && current !== loadedMtimeMs) loadTelemetry();
}

function syncState() {
  refreshFromDisk();
  hydrateFromIntrospector();
}

function initTelemetry() {
  loadTelemetry();
  if (!flushTimer) {
    flushTimer = setInterval(() => {
      if (isDirty) {
        flushSync();
      }
    }, FLUSH_INTERVAL_MS);
    if (flushTimer.unref) flushTimer.unref();
  }
}

initTelemetry();

function getHourKey(timestamp = Date.now()) {
  const d = new Date(timestamp);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}-${hh}`;
}

/**
 * Registra a execução de um comando no bot (Coletor Universal em Runtime)
 * @param {Object} params
 * @param {string} [params.name]
 * @param {string} [params.commandName]
 * @param {'slash'|'prefix'} [params.type='slash']
 * @param {'slash'|'prefix'} [params.executionType]
 * @param {string|null} [params.guildId]
 * @param {string|null} [params.userId]
 * @param {string} [params.lang='pt-BR']
 * @param {boolean} [params.success=true]
 * @param {boolean} [params.isError]
 * @param {number} [params.durationMs=0]
 * @param {number} [params.latencyMs]
 * @param {string|null} [params.error=null]
 * @param {string|null} [params.category]
 * @param {string|null} [params.moduleId]
 */
function recordCommand(params) {
  if (!params) return;
  const rawName = params.commandName || params.name;
  if (!rawName || typeof rawName !== 'string') return;

  const canonicalName = canonicalize(rawName);
  if (!canonicalName) return;
  const type = params.executionType || params.type || 'slash';
  const isErr = params.isError !== undefined ? Boolean(params.isError) : params.success === false;
  const duration = Math.max(0, params.latencyMs || params.durationMs || 0);
  const guildId = params.guildId || null;
  const userId = params.userId || null;
  const lang = params.lang || 'pt-BR';
  const category = params.category || null;
  const moduleId = params.moduleId || 'core';

  const now = Date.now();
  const hourKey = getHourKey(now);

  if (!telemetryState.commands[canonicalName]) {
    telemetryState.commands[canonicalName] = {
      name: canonicalName,
      category: category || 'utilidades',
      moduleId: moduleId || 'core',
      total: 0,
      slash: 0,
      prefix: 0,
      errors: 0,
      totalDurationMs: 0,
      firstUsed: now,
      lastUsed: now,
      languages: { 'pt-BR': 0, en: 0 },
      guilds: {},
      users: {},
      hourly: {},
    };
  }

  const cmd = telemetryState.commands[canonicalName];
  if (category && (!cmd.category || cmd.category === 'general' || cmd.category === 'utilidades')) {
    cmd.category = category;
  }
  if (moduleId && cmd.moduleId === 'core') {
    cmd.moduleId = moduleId;
  }

  cmd.total += 1;
  if (type === 'prefix') {
    cmd.prefix += 1;
  } else {
    cmd.slash += 1;
  }

  if (isErr) {
    cmd.errors += 1;
  }
  cmd.totalDurationMs += duration;
  cmd.maxDurationMs = Math.max(cmd.maxDurationMs || 0, duration);
  const isSlow = duration >= SLOW_COMMAND_MS;
  if (isSlow) cmd.slowCount = (cmd.slowCount || 0) + 1;
  cmd.lastUsed = now;

  const resolvedLang = lang?.toLowerCase().startsWith('en') ? 'en' : 'pt-BR';
  cmd.languages[resolvedLang] = (cmd.languages[resolvedLang] || 0) + 1;

  if (guildId) {
    cmd.guilds[guildId] = (cmd.guilds[guildId] || 0) + 1;
  }
  if (userId) {
    cmd.users[userId] = (cmd.users[userId] || 0) + 1;
  }

  if (!cmd.hourly[hourKey]) {
    cmd.hourly[hourKey] = { total: 0, slash: 0, prefix: 0, errors: 0 };
  }
  cmd.hourly[hourKey].total += 1;
  if (type === 'prefix') cmd.hourly[hourKey].prefix += 1;
  else cmd.hourly[hourKey].slash += 1;
  if (isErr) cmd.hourly[hourKey].errors += 1;
  cmd.hourly[hourKey].durMs = (cmd.hourly[hourKey].durMs || 0) + duration;
  cmd.hourly[hourKey].maxMs = Math.max(cmd.hourly[hourKey].maxMs || 0, duration);
  if (isSlow) cmd.hourly[hourKey].slow = (cmd.hourly[hourKey].slow || 0) + 1;

  // Bucket Global
  if (!telemetryState.hourlyBuckets[hourKey]) {
    telemetryState.hourlyBuckets[hourKey] = { total: 0, slash: 0, prefix: 0, errors: 0, byCommand: {} };
  }
  const globalBucket = telemetryState.hourlyBuckets[hourKey];
  globalBucket.total += 1;
  if (type === 'prefix') globalBucket.prefix += 1;
  else globalBucket.slash += 1;
  if (isErr) globalBucket.errors += 1;
  globalBucket.byCommand[canonicalName] = (globalBucket.byCommand[canonicalName] || 0) + 1;

  isDirty = true;
}

/** Grupo do clique: `album:next:123456789:3` vira `album:next`; ids longos viram `#`. */
function componentKey(customId) {
  const parts = String(customId || '').split(':');
  let key = parts[0] || '';
  if (parts[1] && /^[a-z][a-z_-]{0,23}$/i.test(parts[1])) key += `:${parts[1]}`;
  return key.replace(/\d{5,}/g, '#').slice(0, 60).toLowerCase() || 'unknown';
}

/**
 * Registra um clique (botão, menu ou formulário) e quanto tempo levou a primeira resposta.
 * Fica num mapa à parte para não misturar com a lista de comandos.
 */
function recordComponent({ customId, kind = 'component', ackMs = 0, lagMs = 0, success = true } = {}) {
  if (!customId || typeof customId !== 'string') return;
  const key = componentKey(customId);
  const now = Date.now();
  const elapsed = Math.max(0, Number(ackMs) || 0);
  if (!telemetryState.components) telemetryState.components = {};
  const map = telemetryState.components;
  if (!map[key]) {
    const keys = Object.keys(map);
    if (keys.length >= MAX_COMPONENT_KEYS) {
      // Teto de grupos: sai o que está há mais tempo sem uso.
      keys.sort((a, b) => (map[a].lastUsed || 0) - (map[b].lastUsed || 0));
      delete map[keys[0]];
    }
    map[key] = { key, kind, total: 0, errors: 0, totalAckMs: 0, maxAckMs: 0, slowCount: 0, firstUsed: now, lastUsed: now };
  }
  const entry = map[key];
  entry.total += 1;
  if (!success) entry.errors += 1;
  entry.totalAckMs += elapsed;
  entry.maxAckMs = Math.max(entry.maxAckMs || 0, elapsed);
  if (elapsed >= SLOW_ACK_MS) entry.slowCount += 1;
  // Atraso de entrega: quanto o clique demorou para chegar ao bot. Se ele já chega velho, o problema
  // é rede ou o Discord, não o código que responde.
  const lag = Math.max(0, Number(lagMs) || 0);
  entry.maxLagMs = Math.max(entry.maxLagMs || 0, lag);
  if (lag >= LATE_DELIVERY_MS) entry.lateCount = (entry.lateCount || 0) + 1;
  entry.lastUsed = now;
  isDirty = true;
}

/**
 * Mede o tempo até a primeira resposta a um clique, seja quem for que responda (o despachante,
 * um módulo ou um coletor): embrulha os métodos de resposta da própria interação.
 * Resposta recusada pelo Discord (por exemplo, clique expirado) conta como falha.
 */
function trackAck(interaction, { now = Date.now } = {}) {
  if (!interaction || typeof interaction.customId !== 'string') return false;
  const startedAt = now();
  const createdAt = Number(interaction.createdTimestamp);
  const lagMs = Number.isFinite(createdAt) && createdAt > 0 ? Math.max(0, startedAt - createdAt) : 0;
  const kind = typeof interaction.isModalSubmit === 'function' && interaction.isModalSubmit() ? 'modal' : 'component';
  let settled = false;
  const settle = (success) => {
    if (settled) return;
    settled = true;
    recordComponent({ customId: interaction.customId, kind, ackMs: now() - startedAt, lagMs, success });
  };
  for (const method of ACK_METHODS) {
    const original = interaction[method];
    if (typeof original !== 'function') continue;
    interaction[method] = function trackedAck(...args) {
      const result = original.apply(this, args);
      if (!settled) Promise.resolve(result).then(() => settle(true), () => settle(false));
      return result;
    };
  }
  return true;
}

function flushSync() {
  const cutoffTime = Date.now() - RETENTION_MS;
  const isExpired = (hourKey) => {
    const [y, m, d, h] = hourKey.split('-').map(Number);
    return Date.UTC(y, m - 1, d, h) < cutoffTime;
  };
  for (const hourKey of Object.keys(telemetryState.hourlyBuckets)) {
    if (isExpired(hourKey)) delete telemetryState.hourlyBuckets[hourKey];
  }
  // O histórico por hora de cada comando crescia para sempre; vale a mesma janela do global.
  for (const cmd of Object.values(telemetryState.commands)) {
    for (const hourKey of Object.keys(cmd.hourly || {})) {
      if (isExpired(hourKey)) delete cmd.hourly[hourKey];
    }
  }

  telemetryState.lastFlush = Date.now();
  safeAtomicWrite(TELEMETRY_FILE, telemetryState);
  loadedMtimeMs = fileMtimeMs();
  isDirty = false;
}

/**
 * Retorna o comando mais chamado (Top 1 Global)
 * NUNCA retorna /none; se todos tiverem 0 chamadas, elege o principal comando de trabalho (/py-work)
 */
function getTopCommand() {
  syncState();

  let top = null;
  let maxCalls = 0;

  for (const cmd of Object.values(telemetryState.commands)) {
    if (cmd.total > maxCalls) {
      maxCalls = cmd.total;
      top = cmd;
    }
  }

  if (!top || maxCalls === 0) {
    // Busca comando prioritário canônico (ex: py-work ou trabalho)
    top =
      telemetryState.commands['work'] ||
      telemetryState.commands['py-work'] ||
      telemetryState.commands['trabalho'] ||
      telemetryState.commands['daily'] ||
      Object.values(telemetryState.commands)[0] || {
        name: 'py-work',
        category: 'economia',
        total: 0,
        slash: 0,
        prefix: 0,
        errors: 0,
        errorRate: 0,
        lastUsed: 0,
      };
  }

  const errorRate = top.total > 0 ? Number(((top.errors / top.total) * 100).toFixed(2)) : 0;
  return {
    name: top.name,
    category: top.category || 'economia',
    total: top.total || 0,
    slash: top.slash || 0,
    prefix: top.prefix || 0,
    errors: top.errors || 0,
    errorRate,
    lastUsed: top.lastUsed || 0,
  };
}

/**
 * Retorna ranking completo pesquisável e filtrável de comandos
 * Garante que 100% dos comandos do código constem na lista mesmo com 0 execuções
 */
function getRanking({
  timeWindow = 'all',
  category = null,
  lang = null,
  guildId = null,
  search = '',
} = {}) {
  syncState();

  const now = Date.now();
  let windowMs = 0;
  if (timeWindow === '24h') windowMs = 24 * 60 * 60 * 1000;
  else if (timeWindow === '7d') windowMs = 7 * 24 * 60 * 60 * 1000;
  else if (timeWindow === '30d') windowMs = 30 * 24 * 60 * 60 * 1000;

  const results = [];

  for (const cmd of Object.values(telemetryState.commands)) {
    if (category && cmd.category !== category) continue;
    if (search && !cmd.name.toLowerCase().includes(search.toLowerCase())) continue;

    let total = 0;
    let slash = 0;
    let prefix = 0;
    let errors = 0;
    let slowCount = 0;
    let maxDuration = 0;

    if (windowMs > 0) {
      const cutoff = now - windowMs;
      for (const [hourKey, bucket] of Object.entries(cmd.hourly || {})) {
        const [y, m, d, h] = hourKey.split('-').map(Number);
        const time = Date.UTC(y, m - 1, d, h);
        if (time >= cutoff) {
          total += bucket.total;
          slash += bucket.slash;
          prefix += bucket.prefix;
          errors += bucket.errors;
          slowCount += bucket.slow || 0;
          maxDuration = Math.max(maxDuration, bucket.maxMs || 0);
        }
      }
    } else {
      total = cmd.total;
      slash = cmd.slash;
      prefix = cmd.prefix;
      errors = cmd.errors;
      slowCount = cmd.slowCount || 0;
      maxDuration = cmd.maxDurationMs || 0;
    }

    if (guildId && cmd.guilds) {
      if (windowMs === 0) {
        total = cmd.guilds[guildId] || 0;
      }
    }

    if (lang && cmd.languages) {
      const key = lang.toLowerCase().startsWith('en') ? 'en' : 'pt-BR';
      if (windowMs === 0) {
        total = cmd.languages[key] || 0;
      }
    }

    const errorRate = total > 0 ? Number(((errors / total) * 100).toFixed(2)) : 0;
    const avgDuration = total > 0 && cmd.totalDurationMs ? Math.round(cmd.totalDurationMs / cmd.total) : 0;

    // Cálculo de média diária
    const daysSinceFirst = Math.max(1, Math.ceil((now - (cmd.firstUsed || now)) / (24 * 60 * 60 * 1000)));
    const dailyAverage = Number((cmd.total / daysSinceFirst).toFixed(1));

    // Chamadas nas últimas 24h
    let last24hCalls = 0;
    const cutoff24h = now - 24 * 60 * 60 * 1000;
    for (const [hourKey, bucket] of Object.entries(cmd.hourly || {})) {
      const [y, m, d, h] = hourKey.split('-').map(Number);
      const time = Date.UTC(y, m - 1, d, h);
      if (time >= cutoff24h) {
        last24hCalls += bucket.total;
      }
    }

    results.push({
      name: cmd.name,
      category: cmd.category || 'utilidades',
      moduleId: cmd.moduleId || 'core',
      total,
      slash,
      prefix,
      errors,
      errorRate,
      dailyAverage,
      last24hCalls,
      avgDuration,
      // Pior caso e quantas vezes passou de 3 s (medidos a partir desta versão; antes só havia a média).
      maxDuration,
      slowCount,
      lastUsed: cmd.lastUsed || 0,
    });
  }

  // Ordena por maior volume de chamadas; desempate por ordem alfabética
  results.sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    return a.name.localeCompare(b.name);
  });

  return results;
}

/**
 * Retorna série temporal filtrável para gráficos interativos (Chart.js)
 * @param {Object} options
 * @param {'24h'|'7d'|'30d'} [options.timeWindow='24h']
 * @param {string|null} [options.commandName]
 * @param {string|null} [options.category]
 */
function getTimeseries({ timeWindow = '24h', commandName = null, category = null } = {}) {
  syncState();

  const now = Date.now();
  let hoursCount = 24;
  if (timeWindow === '7d') hoursCount = 7 * 24;
  if (timeWindow === '30d') hoursCount = 30 * 24;

  const points = [];
  const cmd = commandName ? telemetryState.commands[canonicalize(commandName)] : null;

  for (let i = hoursCount - 1; i >= 0; i--) {
    const time = now - i * 60 * 60 * 1000;
    const hourKey = getHourKey(time);

    let total = 0;
    let slash = 0;
    let prefix = 0;
    let errors = 0;

    if (cmd) {
      const b = cmd.hourly?.[hourKey];
      if (b) {
        total = b.total;
        slash = b.slash;
        prefix = b.prefix;
        errors = b.errors;
      }
    } else if (category) {
      for (const c of Object.values(telemetryState.commands)) {
        if (c.category === category && c.hourly?.[hourKey]) {
          total += c.hourly[hourKey].total;
          slash += c.hourly[hourKey].slash;
          prefix += c.hourly[hourKey].prefix;
          errors += c.hourly[hourKey].errors;
        }
      }
    } else {
      const b = telemetryState.hourlyBuckets[hourKey];
      if (b) {
        total = b.total;
        slash = b.slash;
        prefix = b.prefix;
        errors = b.errors;
      }
    }

    points.push({
      hourKey,
      timestamp: time,
      total,
      slash,
      prefix,
      errors,
    });
  }

  return points;
}

/**
 * Retorna divisão de volume e contagem de comandos por categoria
 */
function getCategoryBreakdown() {
  syncState();
  const categories = {};

  for (const cmd of Object.values(telemetryState.commands)) {
    const cat = cmd.category || 'utilidades';
    if (!categories[cat]) {
      categories[cat] = { category: cat, totalCalls: 0, commandsCount: 0, slashCalls: 0, prefixCalls: 0 };
    }
    categories[cat].totalCalls += cmd.total || 0;
    categories[cat].slashCalls += cmd.slash || 0;
    categories[cat].prefixCalls += cmd.prefix || 0;
    categories[cat].commandsCount += 1;
  }

  return Object.values(categories);
}

/**
 * Retorna resumo geral de telemetria
 */
/**
 * Cliques medidos, do mais usado para o menos usado, com média e pior tempo da primeira resposta.
 */
function getComponentRanking() {
  syncState();
  return Object.values(telemetryState.components || {})
    .map((entry) => ({
      key: entry.key,
      kind: entry.kind || 'component',
      total: entry.total || 0,
      errors: entry.errors || 0,
      avgAckMs: entry.total > 0 ? Math.round((entry.totalAckMs || 0) / entry.total) : 0,
      maxAckMs: entry.maxAckMs || 0,
      slowCount: entry.slowCount || 0,
      maxLagMs: entry.maxLagMs || 0,
      lateCount: entry.lateCount || 0,
      lastUsed: entry.lastUsed || 0,
    }))
    .sort((a, b) => (b.total !== a.total ? b.total - a.total : a.key.localeCompare(b.key)));
}

function getSummary() {
  syncState();
  const top = getTopCommand();
  const all = Object.values(telemetryState.commands);

  let totalCalls = 0;
  let totalSlash = 0;
  let totalPrefix = 0;
  let totalErrors = 0;
  let slowCalls = 0;

  for (const cmd of all) {
    totalCalls += cmd.total || 0;
    totalSlash += cmd.slash || 0;
    totalPrefix += cmd.prefix || 0;
    totalErrors += cmd.errors || 0;
    slowCalls += cmd.slowCount || 0;
  }

  const clicks = Object.values(telemetryState.components || {});

  const slashRatio = totalCalls > 0 ? Number(((totalSlash / totalCalls) * 100).toFixed(1)) : 100;
  const globalErrorRate = totalCalls > 0 ? Number(((totalErrors / totalCalls) * 100).toFixed(2)) : 0;

  return {
    trackedCommandsCount: all.length,
    totalCalls,
    totalSlash,
    totalPrefix,
    totalErrors,
    slashRatio,
    globalErrorRate,
    slowCalls,
    components: {
      tracked: clicks.length,
      totalClicks: clicks.reduce((sum, c) => sum + (c.total || 0), 0),
      slowClicks: clicks.reduce((sum, c) => sum + (c.slowCount || 0), 0),
      failedClicks: clicks.reduce((sum, c) => sum + (c.errors || 0), 0),
    },
    topCommand: top,
    categories: getCategoryBreakdown(),
  };
}

module.exports = {
  recordCommand,
  recordComponent,
  trackAck,
  componentKey,
  getComponentRanking,
  SLOW_COMMAND_MS,
  SLOW_ACK_MS,
  getTopCommand,
  getRanking,
  getTimeseries,
  getCategoryBreakdown,
  getSummary,
  flushSync,
};
