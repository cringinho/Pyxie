#!/usr/bin/env node
/**
 * CLI de Gestão Editorial do Administrador-Geral do Pyxie Hyperfokus.
 *
 * Centraliza auditoria de estoque da fila, cálculo determinístico do próximo horário
 * orgânico (nunca :00/:15/:30/:45), validação anti-fake-news/SEO/sigilo e inserção atômica
 * na fila de publicação (`data/hyperfokus/scheduled_articles.json`).
 *
 * Uso:
 *   node scripts/hyperfokus_editorial_cli.js --audit
 *   node scripts/hyperfokus_editorial_cli.js --remote-audit
 *   node scripts/hyperfokus_editorial_cli.js --next-slot
 *   node scripts/hyperfokus_editorial_cli.js --enqueue <caminho-rascunho.json>
 *   node scripts/hyperfokus_editorial_cli.js --remote-enqueue <caminho-rascunho.json>
 */
require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const { readJson, writeJsonAtomic } = require('../src/utils/atomicJson');

const ROOT_DIR = path.join(__dirname, '..');
const DEFAULT_COVERS_DIR = path.join(ROOT_DIR, 'public', 'assets', 'hyperfokus', 'covers');
const FORBIDDEN_PATTERNS = [
  /\bsem ia\b/i,
  /\bno ai\b/i,
  /\blivre de ia\b/i,
  /anti-ai-banner/i,
  /\bagent_api\b/i,
  /scheduledPublishAt/i,
  /\bcura milagrosa\b/i,
  /\b100%\s*garantid[oa]\b/i,
];

const FORBIDDEN_COVER_CONCEPT_PATTERNS = [
  /\b(paisagem|landscape|lake\s+sunrise|nascer\s+do\s+sol|sunset\s+over|nebula|nebulosa|orion|snow\s+crystal|cristal\s+de\s+neve|mountain\s+scenery|montanha|praia|stock\s+photo)\b/i,
];

function getDataDir() {
  return process.env.PYXIE_DATA_DIR || path.join(ROOT_DIR, 'data');
}

function getQueuePath() {
  return path.join(getDataDir(), 'hyperfokus', 'scheduled_articles.json');
}

function getArticlesPath() {
  return path.join(getDataDir(), 'hyperfokus', 'articles.json');
}

function getPulsePath() {
  return path.join(getDataDir(), 'hyperfokus', 'seo_pulses.json');
}

function formatBrtIso(ms) {
  const brt = new Date(ms - 3 * 3600 * 1000);
  const yyyy = brt.getUTCFullYear();
  const mm = String(brt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(brt.getUTCDate()).padStart(2, '0');
  const hh = String(brt.getUTCHours()).padStart(2, '0');
  const mi = String(brt.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}:00-03:00`;
}

function brtDateKey(ms) {
  const brt = new Date(ms - 3 * 3600 * 1000);
  return brt.toISOString().slice(0, 10);
}

/**
 * Calcula o próximo slot orgânico disponível em BRT (-03:00), respeitando 1 post/dia
 * com minutos quebrados (jamais múltiplos de 15: 00, 15, 30, 45).
 */
function computeNextOrganicSlot(existingQueue = [], nowMs = Date.now()) {
  const occupiedDays = new Set();
  for (const item of existingQueue || []) {
    if (!item || !item.publishAt) continue;
    if (item.status === 'PENDING' || item.status === 'PUBLISHED') {
      const ms = Date.parse(item.publishAt);
      if (Number.isFinite(ms)) occupiedDays.add(brtDateKey(ms));
    }
  }

  const startMs = nowMs + 2 * 3600 * 1000;
  for (let offsetDays = 0; offsetDays < 90; offsetDays++) {
    const dayProbeMs = startMs + offsetDays * 86400000;
    const key = brtDateKey(dayProbeMs);
    if (occupiedDays.has(key)) continue;

    let seed = 0;
    for (let i = 0; i < key.length; i++) seed = ((seed * 37) + key.charCodeAt(i)) >>> 0;
    const hour = 10 + (seed % 11); // 10h..20h BRT
    let minute = 7 + ((seed >>> 3) % 49);
    if (minute % 15 === 0) minute += 3;

    const candidateIso = `${key}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00-03:00`;
    const candidateMs = Date.parse(candidateIso);
    if (Number.isFinite(candidateMs) && candidateMs > nowMs + 30 * 60 * 1000) {
      return candidateIso;
    }
  }
  return formatBrtIso(nowMs + 86400000);
}

/**
 * Gate obrigatório de qualidade editorial, SEO, sigilo, anti-fake-news e pertinência literal da capa.
 */
function validateArticleDraft(draft, { coversDir = DEFAULT_COVERS_DIR, strictCoverConcept = false } = {}) {
  const errors = [];
  if (!draft || typeof draft !== 'object') {
    return { ok: false, errors: ['Rascunho inválido ou ausente.'] };
  }

  const title = String(draft.title || '').trim();
  const slug = String(draft.slug || '').trim();
  const seoTitle = String(draft.seoTitle || '').trim();
  const metaDescription = String(draft.metaDescription || '').trim();
  const markdown = String(draft.contentMarkdown || '').trim();
  const coverConcept = String(draft.coverConcept || '').trim();
  const tags = Array.isArray(draft.categoryTags) ? draft.categoryTags : [];

  if (title.length < 15) errors.push('title muito curto (< 15 caracteres).');
  if (!/^[a-z0-9-]+$/.test(slug) || slug.length < 6) errors.push('slug inválido (use apenas minúsculas, números e hífen).');
  if (!seoTitle || seoTitle.length > 65) errors.push('seoTitle obrigatório e deve ter <= 65 caracteres.');
  if (metaDescription.length < 110 || metaDescription.length > 165) errors.push('metaDescription deve ter entre 110 e 165 caracteres.');
  if (tags.length === 0) errors.push('categoryTags deve conter ao menos 1 categoria.');

  const wordCount = markdown.split(/\s+/).filter(Boolean).length;
  if (wordCount < 500) errors.push(`contentMarkdown abaixo do mínimo editorial (${wordCount}/500 palavras).`);
  if (!/##\s+/.test(markdown)) errors.push('contentMarkdown precisa de subtítulos H2 (##) para escaneabilidade.');
  if (!/\/hyperfokus\//.test(markdown)) errors.push('contentMarkdown deve incluir links internos (/hyperfokus/...).');
  if (!/https?:\/\//i.test(markdown)) errors.push('contentMarkdown deve citar ao menos 1 fonte primária com URL/DOI.');

  const expectedCover = `/assets/hyperfokus/covers/${slug}.jpg`;
  const coverImage = String(draft.coverImage || '').trim();
  if (coverImage !== expectedCover) {
    errors.push(`coverImage deve apontar para ${expectedCover}.`);
  } else {
    const coverPath = path.join(coversDir, `${slug}.jpg`);
    if (!fs.existsSync(coverPath)) {
      errors.push(`Capa não encontrada em disco: ${coverPath}`);
    } else {
      const stat = fs.statSync(coverPath);
      if (stat.size < 15000) {
        errors.push(`Capa com tamanho insuficiente (${stat.size} bytes < 15KB).`);
      }
      const head = Buffer.alloc(3);
      const fd = fs.openSync(coverPath, 'r');
      try {
        fs.readSync(fd, head, 0, 3, 0);
      } finally {
        fs.closeSync(fd);
      }
      if (head[0] !== 0xff || head[1] !== 0xd8 || head[2] !== 0xff) {
        errors.push('Capa deve ser um arquivo JPEG real (1200x675 sem metadados).');
      }
    }
  }

  if (strictCoverConcept && coverConcept.length < 25) {
    errors.push('coverConcept obrigatório (>= 25 caracteres descrevendo a ilustração literal do tema do artigo).');
  }
  if (coverConcept) {
    for (const pat of FORBIDDEN_COVER_CONCEPT_PATTERNS) {
      if (pat.test(coverConcept)) {
        errors.push(`coverConcept proibido (paisagens/nebulosas/fotos genéricas desconexas são vedadas): ${pat.source}`);
      }
    }
  }

  const blob = `${title}\n${seoTitle}\n${metaDescription}\n${markdown}`;
  for (const pat of FORBIDDEN_PATTERNS) {
    if (pat.test(blob)) errors.push(`Termo proibido detectado: ${pat.source}`);
  }

  if (draft.publishAt) {
    const mins = new Date(draft.publishAt).getUTCMinutes();
    if (Number.isFinite(mins) && mins % 15 === 0) {
      errors.push('publishAt não deve usar minuto múltiplo de 15 (:00, :15, :30, :45).');
    }
  }

  return { ok: errors.length === 0, errors, wordCount };
}

function auditEditorialState() {
  const articlesStore = readJson(getArticlesPath(), { articles: {} });
  const queueStore = readJson(getQueuePath(), { articles: [] });
  const pulseStore = readJson(getPulsePath(), { pulses: [] });
  const radarFile = path.join(getDataDir(), 'hyperfokus', 'global_radar_latest.json');
  const radar = fs.existsSync(radarFile) ? readJson(radarFile, null) : null;

  const published = Object.values(articlesStore.articles || {}).filter((a) => a && a.status === 'PUBLISHED');
  const queue = Array.isArray(queueStore.articles) ? queueStore.articles : [];
  const pending = queue.filter((a) => a && a.status === 'PENDING');

  return {
    publishedCount: published.length,
    queueTotal: queue.length,
    pendingCount: pending.length,
    phase: published.length >= 15 ? 'FASE_2_MANUTENCAO' : 'FASE_1_SPRINT_DISCOVER',
    nextOrganicSlot: computeNextOrganicSlot(queue),
    latestPulseAt: pulseStore.pulses?.[0]?.receivedAt || null,
    latestRadarAt: radar?.generatedAt || null,
    radarSameWeekCount: radar?.stats?.sameWeekCount || 0,
    pendingSlugs: pending.map((p) => ({ slug: p.slug, publishAt: p.publishAt, coverImage: p.coverImage || null })),
  };
}

async function validateCoverImageSharp(coverPath) {
  const meta = await sharp(coverPath).metadata();
  const errors = [];
  if (meta.format !== 'jpeg') errors.push(`Formato inválido (${meta.format}); esperado jpeg.`);
  if (meta.width !== 1200 || meta.height !== 675) errors.push(`Dimensão inválida (${meta.width}x${meta.height}); esperado 1200x675.`);
  if (meta.exif) errors.push('Capa contém metadados EXIF; reprocesse com sharp sem withMetadata().');
  return { ok: errors.length === 0, errors, width: meta.width, height: meta.height, format: meta.format };
}

function enqueueValidatedArticle(draft, { queueFile = getQueuePath(), coversDir = DEFAULT_COVERS_DIR, strictCoverConcept = false } = {}) {
  const queue = readJson(queueFile, { articles: [] });
  if (!Array.isArray(queue.articles)) queue.articles = [];

  const candidate = {
    ...draft,
    coverImage: draft.coverImage || `/assets/hyperfokus/covers/${draft.slug}.jpg`,
    publishAt: draft.publishAt || computeNextOrganicSlot(queue.articles),
    status: 'PENDING',
  };

  const check = validateArticleDraft(candidate, { coversDir, strictCoverConcept });
  if (!check.ok) {
    return { success: false, errors: check.errors };
  }

  const cleanCandidate = { ...candidate };
  delete cleanCandidate.coverConcept;

  const idx = queue.articles.findIndex((a) => a && a.slug === cleanCandidate.slug);
  if (idx >= 0) queue.articles[idx] = { ...queue.articles[idx], ...cleanCandidate };
  else queue.articles.unshift(cleanCandidate);

  queue.articles.sort((a, b) => (Date.parse(a.publishAt || 0) || 0) - (Date.parse(b.publishAt || 0) || 0));
  writeJsonAtomic(queueFile, queue);

  return { success: true, slug: cleanCandidate.slug, publishAt: cleanCandidate.publishAt, wordCount: check.wordCount };
}

async function fetchRemoteEditorialState({ baseUrl, token } = {}) {
  const targetBase = String(baseUrl || process.env.HYPERFOKUS_REMOTE_URL || process.env.PUBLIC_BASE_URL || 'https://pyxie.com.br').replace(/\/+$/, '');
  const agentToken = String(token || process.env.HYPERFOKUS_AGENT_TOKEN || process.env.ADMIN_API_TOKEN || '').trim();
  if (!agentToken) throw new Error('HYPERFOKUS_AGENT_TOKEN não configurado para --remote-audit.');
  const res = await fetch(`${targetBase}/api/hyperfokus/agent/state`, {
    headers: { 'x-agent-token': agentToken },
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${data.error || 'remote_audit_failed'}`);
  return data;
}

async function remoteEnqueueArticle(draft, { baseUrl, token, coversDir = DEFAULT_COVERS_DIR } = {}) {
  const targetBase = String(baseUrl || process.env.HYPERFOKUS_REMOTE_URL || process.env.PUBLIC_BASE_URL || 'https://pyxie.com.br').replace(/\/+$/, '');
  const agentToken = String(token || process.env.HYPERFOKUS_AGENT_TOKEN || process.env.ADMIN_API_TOKEN || '').trim();
  if (!agentToken) throw new Error('HYPERFOKUS_AGENT_TOKEN não configurado para --remote-enqueue.');

  const localCheck = validateArticleDraft(
    { ...draft, coverImage: draft.coverImage || `/assets/hyperfokus/covers/${draft.slug}.jpg` },
    { coversDir, strictCoverConcept: true }
  );
  if (!localCheck.ok) return { success: false, errors: localCheck.errors };

  const sharpCheck = await validateCoverImageSharp(path.join(coversDir, `${draft.slug}.jpg`));
  if (!sharpCheck.ok) return { success: false, errors: sharpCheck.errors };

  const res = await fetch(`${targetBase}/api/hyperfokus/agent/schedule`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-agent-token': agentToken,
    },
    body: JSON.stringify(draft),
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { success: false, status: res.status, errors: data.errors || [data.error || 'remote_schedule_failed'] };
  return data;
}

if (require.main === module) {
  (async () => {
    const args = process.argv.slice(2);
    if (args.includes('--audit')) {
      console.log(JSON.stringify(auditEditorialState(), null, 2));
      process.exit(0);
    }
    if (args.includes('--remote-audit')) {
      const state = await fetchRemoteEditorialState();
      console.log(JSON.stringify(state, null, 2));
      process.exit(0);
    }
    if (args.includes('--next-slot')) {
      const q = readJson(getQueuePath(), { articles: [] });
      console.log(computeNextOrganicSlot(q.articles || []));
      process.exit(0);
    }
    const enqIdx = args.indexOf('--enqueue');
    if (enqIdx >= 0 && args[enqIdx + 1]) {
      const raw = JSON.parse(fs.readFileSync(path.resolve(args[enqIdx + 1]), 'utf8'));
      const coverPath = path.join(DEFAULT_COVERS_DIR, `${raw.slug}.jpg`);
      if (fs.existsSync(coverPath)) {
        const sharpCheck = await validateCoverImageSharp(coverPath);
        if (!sharpCheck.ok) {
          console.log(JSON.stringify({ success: false, errors: sharpCheck.errors }, null, 2));
          process.exit(1);
        }
      }
      const res = enqueueValidatedArticle(raw, { strictCoverConcept: true });
      console.log(JSON.stringify(res, null, 2));
      process.exit(res.success ? 0 : 1);
    }
    const remIdx = args.indexOf('--remote-enqueue');
    if (remIdx >= 0 && args[remIdx + 1]) {
      const raw = JSON.parse(fs.readFileSync(path.resolve(args[remIdx + 1]), 'utf8'));
      const res = await remoteEnqueueArticle(raw);
      console.log(JSON.stringify(res, null, 2));
      process.exit(res.success ? 0 : 1);
    }
    console.log('Uso: node scripts/hyperfokus_editorial_cli.js --audit | --remote-audit | --next-slot | --enqueue <draft.json> | --remote-enqueue <draft.json>');
  })().catch((err) => {
    console.error('[hyperfokus_editorial_cli]', err.message);
    process.exit(1);
  });
}

module.exports = {
  FORBIDDEN_PATTERNS,
  FORBIDDEN_COVER_CONCEPT_PATTERNS,
  computeNextOrganicSlot,
  validateArticleDraft,
  validateCoverImageSharp,
  auditEditorialState,
  enqueueValidatedArticle,
  fetchRemoteEditorialState,
  remoteEnqueueArticle,
};
