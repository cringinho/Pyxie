const path = require('node:path');
const { readJson, writeJsonAtomic } = require('../utils/atomicJson');

const MAX_ENTRIES_PER_GUILD = 100;

function getLogFilePath() {
  const dir = process.env.PYXIE_DATA_DIR || path.join(__dirname, '../../data');
  return path.join(dir, 'dashboardAuditLogs.json');
}

function summarizeBody(body) {
  if (!body || typeof body !== 'object') return '';
  const keys = Object.keys(body).filter((k) => !/token|secret|password|key/i.test(k));
  if (!keys.length) return '';
  const parts = [];
  for (const k of keys.slice(0, 6)) {
    const v = body[k];
    if (typeof v === 'boolean' || typeof v === 'number') {
      parts.push(`${k}=${v}`);
    } else if (typeof v === 'string') {
      parts.push(`${k}="${v.slice(0, 32)}${v.length > 32 ? '…' : ''}"`);
    } else if (Array.isArray(v)) {
      parts.push(`${k}=[${v.length}]`);
    } else if (v && typeof v === 'object') {
      parts.push(`${k}={…}`);
    }
  }
  if (keys.length > 6) parts.push(`+${keys.length - 6}`);
  return parts.join(', ');
}

function extractSection(afterGuildPath) {
  const clean = String(afterGuildPath || '').replace(/^\/+/, '');
  const first = clean.split('/')[0] || 'general';
  return first;
}

/**
 * Registra uma alteração feita no dashboard para um servidor específico.
 * Mantém um buffer circular atômico das últimas 100 alterações por servidor.
 */
function recordChange({ guildId, userId, username, method, path: routePath, section, summary, statusCode = 200 }) {
  if (!guildId) return null;
  const file = getLogFilePath();
  const db = readJson(file, {});
  const list = Array.isArray(db[guildId]) ? db[guildId] : [];
  const entry = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    at: new Date().toISOString(),
    guildId: String(guildId),
    userId: String(userId || ''),
    username: String(username || 'unknown').slice(0, 64),
    method: String(method || 'PUT').toUpperCase(),
    path: String(routePath || '').slice(0, 160),
    section: String(section || extractSection(routePath)).slice(0, 48),
    summary: String(summary || '').slice(0, 260),
    statusCode: Number(statusCode) || 200,
  };
  list.unshift(entry);
  if (list.length > MAX_ENTRIES_PER_GUILD) list.length = MAX_ENTRIES_PER_GUILD;
  db[guildId] = list;
  writeJsonAtomic(file, db);
  return entry;
}

function getGuildLogs(guildId, { limit = 50 } = {}) {
  if (!guildId) return [];
  const file = getLogFilePath();
  const db = readJson(file, {});
  const list = Array.isArray(db[guildId]) ? db[guildId] : [];
  const capped = Math.max(1, Math.min(MAX_ENTRIES_PER_GUILD, Number(limit) || 50));
  return list.slice(0, capped);
}

module.exports = {
  recordChange,
  getGuildLogs,
  summarizeBody,
  extractSection,
  MAX_ENTRIES_PER_GUILD,
};
