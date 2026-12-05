/**
 * Agendadores determinísticos, Watchdog anti-reboot, Gotejamento de Pins 2:3 (1 a cada 10h)
 * e Auto-Faxina de disco/SQLite para operação vitalícia em 2 vCPUs.
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const cron = require('node-cron');
const db = require('./database');
const mediaProcessor = require('./mediaProcessor');
const linkSentinel = require('./linkSentinel');
const { readJson, writeJsonAtomic } = require('../utils/atomicJson');

const SIX_HOURS_MS = 6 * 3600 * 1000;
const TEN_HOURS_MS = 10 * 3600 * 1000;
const EIGHT_DAYS_MS = 8 * 86400 * 1000;

const cronTasks = [];
const runningJobs = new Set();
let watchdogTimer = null;

function getStateFilePath() {
  return path.join(db.getDataDir(), 'schedulerState.json');
}

function readSchedulerState() {
  return readJson(getStateFilePath(), {});
}

function updateSchedulerState(patch = {}) {
  const cur = readSchedulerState();
  const next = { ...cur, ...patch, updatedAt: new Date().toISOString() };
  writeJsonAtomic(getStateFilePath(), next);
  return next;
}

async function runSentinelJob(opts = {}) {
  if (runningJobs.has('sentinel')) return { skipped: true, reason: 'already_running' };
  runningJobs.add('sentinel');
  try {
    const res = await linkSentinel.runSentinelSweep(opts);
    updateSchedulerState({ lastSentinelAt: new Date().toISOString() });
    return res;
  } finally {
    runningJobs.delete('sentinel');
  }
}

/**
 * Gera exatamente 1 novo Pin vertical 2:3 se já passaram >= 10h desde o último disparo.
 */
async function runPinterestPinDripJob({ force = false, now = new Date(), fetchBufferImpl = null } = {}) {
  if (runningJobs.has('pinDrip')) return { skipped: true, reason: 'already_running' };
  runningJobs.add('pinDrip');
  try {
    const state = readSchedulerState();
    const lastMs = state.lastPinDripAt ? Date.parse(state.lastPinDripAt) : 0;
    if (!force && lastMs > 0 && now.getTime() - lastMs < TEN_HOURS_MS) {
      return { skipped: true, reason: 'cooldown_10h' };
    }

    const post = db.pickNextPostForPin();
    if (!post) {
      return { skipped: true, reason: 'no_active_posts' };
    }

    const pinUuid = crypto.randomUUID();
    const imagePath = await mediaProcessor.generatePinterestPinImage(post, pinUuid, { fetchBufferImpl });
    const headline = mediaProcessor.buildShortPinHeadline(post);
    const priceStr = `R$ ${Number(post.currentPrice).toFixed(2).replace('.', ',')}`;
    const desc = `${post.editorialTitleH1} — ${priceStr}. Veja a análise prática e o link verificado na Pyxie. #afiliado`;

    const pin = db.insertPin({
      postId: post.id,
      postSlug: post.slug,
      pinUuid,
      imagePath,
      title: headline,
      description: desc,
    });

    updateSchedulerState({ lastPinDripAt: new Date().toISOString() });
    return { skipped: false, pin };
  } finally {
    runningJobs.delete('pinDrip');
  }
}

function runAutoCleanupJob({ orphanAgeDays = 30, telemetryRetentionDays = 90 } = {}) {
  if (runningJobs.has('cleanup')) return { skipped: true, reason: 'already_running' };
  runningJobs.add('cleanup');
  try {
    const mediaDir = mediaProcessor.getMediaDir();
    const { activeFiles, stalePosts } = db.listStaleMediaPosts(orphanAgeDays);
    activeFiles.add(mediaProcessor.PORTAL_PIN_FILENAME);
    let deletedFiles = 0;

    // 1. Apagar arquivos de posts broken/archived há > 30 dias
    for (const sp of stalePosts) {
      for (const rel of [sp.cover_path, sp.thumb_path, sp.og_path]) {
        if (!rel) continue;
        const base = path.basename(rel);
        if (activeFiles.has(base)) continue;
        const full = path.join(mediaDir, base);
        if (fs.existsSync(full)) {
          try {
            fs.unlinkSync(full);
            deletedFiles += 1;
          } catch (_) {}
        }
      }
    }

    // 2. Apagar arquivos órfãos não referenciados e mais antigos que 30 dias
    if (fs.existsSync(mediaDir)) {
      const cutoffMs = Date.now() - orphanAgeDays * 86400 * 1000;
      for (const entry of fs.readdirSync(mediaDir)) {
        if (activeFiles.has(entry)) continue;
        const full = path.join(mediaDir, entry);
        try {
          const stat = fs.statSync(full);
          if (stat.isFile() && stat.mtimeMs < cutoffMs) {
            fs.unlinkSync(full);
            deletedFiles += 1;
          }
        } catch (_) {}
      }
    }

    const dbRes = db.cleanupOldData({ telemetryRetentionDays });
    updateSchedulerState({ lastCleanupAt: new Date().toISOString() });
    return { skipped: false, deletedFiles, ...dbRes };
  } finally {
    runningJobs.delete('cleanup');
  }
}

async function runWatchdogRecovery({ now = new Date() } = {}) {
  const state = readSchedulerState();
  const nowMs = now.getTime();
  const summary = { sentinel: false, pinDrip: false, cleanup: false };

  const lastSentinel = state.lastSentinelAt ? Date.parse(state.lastSentinelAt) : 0;
  if (!lastSentinel || nowMs - lastSentinel >= SIX_HOURS_MS) {
    await runSentinelJob();
    summary.sentinel = true;
  }

  const lastPin = state.lastPinDripAt ? Date.parse(state.lastPinDripAt) : 0;
  if (!lastPin || nowMs - lastPin >= TEN_HOURS_MS) {
    await runPinterestPinDripJob({ now });
    summary.pinDrip = true;
  }

  const lastCleanup = state.lastCleanupAt ? Date.parse(state.lastCleanupAt) : 0;
  if (lastCleanup > 0 && nowMs - lastCleanup >= EIGHT_DAYS_MS) {
    runAutoCleanupJob();
    summary.cleanup = true;
  }

  return summary;
}

function startSchedulers() {
  stopSchedulers();
  try {
    db.initDatabase();
    mediaProcessor.ensureMediaDir();
  } catch (err) {
    console.error('[Achadinhos] Falha ao inicializar armazenamento:', err.message);
    return;
  }

  // Sentinela de links a cada 6 horas
  cronTasks.push(
    cron.schedule(
      '0 */6 * * *',
      () => {
        runSentinelJob().catch((e) => console.error('[Achadinhos:Sentinel]', e.message));
      },
      { timezone: 'America/Sao_Paulo' }
    )
  );

  // Verificação horária de gotejamento de 1 Pin a cada 10 horas
  cronTasks.push(
    cron.schedule(
      '15 * * * *',
      () => {
        runPinterestPinDripJob().catch((e) => console.error('[Achadinhos:PinDrip]', e.message));
      },
      { timezone: 'America/Sao_Paulo' }
    )
  );

  // Auto-faxina todo domingo 04:00 America/Sao_Paulo
  cronTasks.push(
    cron.schedule(
      '0 4 * * 0',
      () => {
        try {
          runAutoCleanupJob();
        } catch (e) {
          console.error('[Achadinhos:Cleanup]', e.message);
        }
      },
      { timezone: 'America/Sao_Paulo' }
    )
  );

  // Watchdog pós-reboot (15s após boot)
  watchdogTimer = setTimeout(() => {
    runWatchdogRecovery().catch((e) => console.error('[Achadinhos:Watchdog]', e.message));
  }, 15000);
  if (watchdogTimer.unref) watchdogTimer.unref();
}

function stopSchedulers() {
  if (watchdogTimer) {
    clearTimeout(watchdogTimer);
    watchdogTimer = null;
  }
  while (cronTasks.length) {
    const t = cronTasks.pop();
    try {
      t.stop();
    } catch (_) {}
  }
}

module.exports = {
  readSchedulerState,
  updateSchedulerState,
  runSentinelJob,
  runPinterestPinDripJob,
  runAutoCleanupJob,
  runWatchdogRecovery,
  startSchedulers,
  stopSchedulers,
};
