#!/usr/bin/env node
/**
 * Publicador agendado do Pyxie Hyperfokus para rodar no cron da VPS (ex: a cada 15 min).
 *
 * Lê `data/hyperfokus/scheduled_articles.json`, verifica se existe algum artigo com
 * `status === 'PENDING'` cujo `publishAt` já chegou, envia via
 * `POST /api/hyperfokus/agent/publish` (publicando como Pyxie + IndexNow + Pinterest + #radar)
 * e atualiza a fila de forma atômica.
 *
 * Anti-repetição: o item é reservado (`PUBLISHING`) e a fila é gravada ANTES de chamar a API;
 * se a fila não puder ser gravada, nada é publicado. Falha da API volta o item para `PENDING`
 * até MAX_ATTEMPTS tentativas; depois ele fica `FAILED` (sem repetir post a cada 15 min).
 *
 * Uso:
 *   node scripts/hyperfokus_auto_publisher.js            # publica 1 artigo vencido por execução
 *   node scripts/hyperfokus_auto_publisher.js --dry-run  # apenas simula sem publicar
 *   node scripts/hyperfokus_auto_publisher.js --list     # lista status da fila
 */
require('dotenv').config();
const path = require('node:path');
const { readJson, writeJsonAtomic } = require('../src/utils/atomicJson');

function getQueueFile() {
  const baseDir = process.env.PYXIE_DATA_DIR || path.join(__dirname, '..', 'data');
  return path.join(baseDir, 'hyperfokus', 'scheduled_articles.json');
}

function loadQueue(queueFile = getQueueFile()) {
  const data = readJson(queueFile, { articles: [] });
  if (!Array.isArray(data.articles)) data.articles = [];
  return data;
}

const MAX_ATTEMPTS = 3;

/** Grava a fila. writeJsonAtomic não lança: devolve false quando falha (disco cheio, permissão). */
function saveQueue(data, queueFile = getQueueFile()) {
  return writeJsonAtomic(queueFile, data);
}

/**
 * Seleciona no máximo 1 artigo vencido por rodada (em ordem cronológica de `publishAt`)
 * para evitar rajadas caso a VPS fique offline por algumas horas.
 */
function pickNextDueArticle(queue, nowMs = Date.now()) {
  const pending = (queue.articles || [])
    .filter((item) => item && item.status === 'PENDING' && item.publishAt)
    .map((item) => ({ item, dueMs: Date.parse(item.publishAt) }))
    .filter((x) => Number.isFinite(x.dueMs) && x.dueMs <= nowMs)
    .sort((a, b) => a.dueMs - b.dueMs);
  return pending.length > 0 ? pending[0].item : null;
}

async function runScheduledPublish({
  queueFile = getQueueFile(),
  nowMs = Date.now(),
  dryRun = false,
  apiBaseUrl = process.env.HYPERFOKUS_INTERNAL_URL || `http://127.0.0.1:${process.env.PORT || 3000}`,
  agentToken = process.env.HYPERFOKUS_AGENT_TOKEN || process.env.ADMIN_API_TOKEN || '',
  fetchImpl = global.fetch,
} = {}) {
  const queue = loadQueue(queueFile);
  const due = pickNextDueArticle(queue, nowMs);
  if (!due) {
    return { action: 'noop', reason: 'no_due_article', pendingCount: queue.articles.filter((a) => a.status === 'PENDING').length };
  }

  // Trava idempotente local: se o artigo já foi publicado e anunciado no #radar, apenas sincroniza a fila
  try {
    const articleStore = require('../src/modules/hyperfokus/articleStore');
    const existing = articleStore.getArticleBySlug(due.slug);
    let inLedger = false;
    try {
      const radar = require('../src/modules/hyperfokus/radarBridge');
      const announced = radar.readLedger().announced || {};
      inLedger = Boolean(existing && (announced[`slug:${existing.slug}`] || announced[`id:${existing.id}`]));
    } catch (_) {}
    if (existing && existing.status === 'PUBLISHED' && (existing.metadata?.radarAnnouncedAt || inLedger)) {
      due.status = 'PUBLISHED';
      due.publishedAt = due.publishedAt || new Date(existing.publishedAt || nowMs).toISOString();
      due.publishedArticleId = existing.id;
      due.radarMessageId = existing.metadata.radarMessageId || due.radarMessageId || null;
      delete due.lastError;
      saveQueue(queue, queueFile);
      return { action: 'synced_already_published', slug: due.slug, articleId: existing.id };
    }
  } catch (_) {}

  if (dryRun) {
    return { action: 'dry_run', slug: due.slug, title: due.title, publishAt: due.publishAt };
  }

  if (!agentToken) {
    return { action: 'error', reason: 'missing_agent_token', slug: due.slug };
  }

  // Reserva antes de publicar: sem fila gravada não há como garantir uma publicação só.
  due.status = 'PUBLISHING';
  due.attempts = (Number(due.attempts) || 0) + 1;
  due.lastAttemptAt = new Date(nowMs).toISOString();
  if (!saveQueue(queue, queueFile)) {
    return { action: 'error', reason: 'queue_unwritable', slug: due.slug };
  }

  const giveBack = (reason, status) => {
    due.status = due.attempts >= MAX_ATTEMPTS ? 'FAILED' : 'PENDING';
    due.lastError = reason;
    saveQueue(queue, queueFile);
    return { action: 'error', reason, status, slug: due.slug, attempts: due.attempts, queueStatus: due.status };
  };

  const endpoint = `${String(apiBaseUrl).replace(/\/+$/, '')}/api/hyperfokus/agent/publish`;
  let resp;
  try {
    resp = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Agent-Token': agentToken,
      },
      body: JSON.stringify({
        title: due.title,
        slug: due.slug,
        seoTitle: due.seoTitle,
        metaDescription: due.metaDescription,
        contentMarkdown: due.contentMarkdown,
        categoryTags: due.categoryTags,
        coverImage: due.coverImage || null,
        publishedAt: due.publishAt,
        featured: Boolean(due.featured),
        radarSummary: due.radarSummary || '',
        announceRadar: due.announceRadar !== false,
        metadata: {
          ...(due.metadata || {}),
          audience: due.audience || null,
        },
      }),
    });
  } catch (err) {
    return giveBack(`network_${err?.code || 'error'}`, null);
  }

  const body = await resp.json().catch(() => ({}));
  if (!resp.ok || !body.success) {
    return giveBack(body.error || `http_${resp.status}`, resp.status);
  }

  due.status = 'PUBLISHED';
  due.publishedAt = new Date(nowMs).toISOString();
  due.publishedArticleId = body.article?.id || null;
  due.publishedUrl = body.article?.url || null;
  due.radarMessageId = body.radar?.messageId || null;
  delete due.lastError;
  if (!saveQueue(queue, queueFile)) {
    // Já publicado no site; o item segue PUBLISHING na fila e não é reenviado.
    console.error('[HyperfokusAutoPublisher] Publicado, mas a fila não foi gravada como PUBLISHED.');
  }

  return {
    action: 'published',
    slug: due.slug,
    articleId: due.publishedArticleId,
    url: due.publishedUrl,
    radar: body.radar || null,
  };
}

if (require.main === module) {
  const args = new Set(process.argv.slice(2));
  if (args.has('--list')) {
    const q = loadQueue();
    console.log(JSON.stringify(q.articles.map((a) => ({
      slug: a.slug,
      audience: a.audience,
      status: a.status,
      attempts: a.attempts || 0,
      lastError: a.lastError || null,
      publishAt: a.publishAt,
      publishedUrl: a.publishedUrl || null,
    })), null, 2));
    process.exit(0);
  }

  runScheduledPublish({ dryRun: args.has('--dry-run') })
    .then((res) => {
      console.log(JSON.stringify(res));
      process.exit(res.action === 'error' ? 1 : 0);
    })
    .catch((err) => {
      console.error('[HyperfokusAutoPublisher] Erro:', err.message);
      process.exit(1);
    });
}

module.exports = {
  MAX_ATTEMPTS,
  getQueueFile,
  loadQueue,
  saveQueue,
  pickNextDueArticle,
  runScheduledPublish,
};
