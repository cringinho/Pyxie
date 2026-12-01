const fs = require('node:fs');
const path = require('node:path');
const { dataDir: resolveDataDir } = require('../utils/dataDir');

const DEFAULT_WATERMARK_MAX_BYTES = 80 * 1024 * 1024; // 80 MB
const DEFAULT_WATERMARK_MAX_FILES = 200;
const DEFAULT_MAX_HYPERFOKUS_BACKUPS = 7;
const DEFAULT_MAX_CORRUPT_FILES = 3;
const STALE_TMP_AGE_MS = 60 * 60 * 1000; // 1 hora

let hygieneTimer = null;
let hygieneBootTimer = null;

function walkFiles(dir, out = []) {
  if (!dir || !fs.existsSync(dir)) return out;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (_) {
    return out;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else if (entry.isFile()) {
      try {
        const st = fs.statSync(full);
        out.push({ path: full, name: entry.name, size: st.size, mtimeMs: st.mtimeMs });
      } catch (_) {}
    }
  }
  return out;
}

function unlinkSafe(fileInfo) {
  try {
    fs.unlinkSync(fileInfo.path);
    return fileInfo.size || 0;
  } catch (_) {
    return 0;
  }
}

/**
 * Remove arquivos mais antigos (LRU por mtimeMs) ate respeitar os tetos de tamanho e contagem.
 * Nunca apaga arquivos de dados canonicos; projetado para caches regeneraveis em disco.
 */
function pruneDirByBudget(dir, { maxBytes = DEFAULT_WATERMARK_MAX_BYTES, maxFiles = DEFAULT_WATERMARK_MAX_FILES } = {}) {
  const files = walkFiles(dir).sort((a, b) => a.mtimeMs - b.mtimeMs);
  let totalBytes = files.reduce((acc, f) => acc + f.size, 0);
  let remaining = files.length;
  let removedFiles = 0;
  let reclaimedBytes = 0;

  for (const f of files) {
    if (remaining <= maxFiles && totalBytes <= maxBytes) break;
    const freed = unlinkSafe(f);
    totalBytes -= f.size;
    remaining -= 1;
    removedFiles += 1;
    reclaimedBytes += freed;
  }
  return { removedFiles, reclaimedBytes };
}

/**
 * Limpeza segura da VM sem perda de dados:
 * - apaga *.tmp antigos (> 1h) dentro de data/
 * - limita *.corrupt-* aos mais recentes
 * - limita backups diarios do Hyperfokus aos ultimos 7
 * - aplica teto LRU de 80 MB / 200 arquivos em data/museumWatermarks/
 * - remove midias obsoletas de artigos em public/uploads/hyperfokus/ (portal agora eh texto puro)
 */
function runDiskHygiene({
  dataDir = resolveDataDir(),
  publicDir = path.join(__dirname, '..', '..', 'public'),
  cleanHyperfokusUploads = true,
  watermarkMaxBytes = DEFAULT_WATERMARK_MAX_BYTES,
  watermarkMaxFiles = DEFAULT_WATERMARK_MAX_FILES,
  maxHyperfokusBackups = DEFAULT_MAX_HYPERFOKUS_BACKUPS,
  maxCorruptFiles = DEFAULT_MAX_CORRUPT_FILES,
  nowMs = Date.now(),
} = {}) {
  const details = {
    staleTmp: { removedFiles: 0, reclaimedBytes: 0 },
    corruptSnapshots: { removedFiles: 0, reclaimedBytes: 0 },
    hyperfokusBackups: { removedFiles: 0, reclaimedBytes: 0 },
    museumWatermarks: { removedFiles: 0, reclaimedBytes: 0 },
    hyperfokusUploads: { removedFiles: 0, reclaimedBytes: 0 },
  };

  if (dataDir && fs.existsSync(dataDir)) {
    const allDataFiles = walkFiles(dataDir);

    for (const f of allDataFiles) {
      if ((f.name.endsWith('.tmp') || /\.tmp\.\d+/i.test(f.name)) && nowMs - f.mtimeMs >= STALE_TMP_AGE_MS) {
        const freed = unlinkSafe(f);
        if (freed >= 0) {
          details.staleTmp.removedFiles += 1;
          details.staleTmp.reclaimedBytes += freed;
        }
      }
    }

    const corruptFiles = allDataFiles
      .filter((f) => /\.corrupt-/i.test(f.name))
      .sort((a, b) => a.mtimeMs - b.mtimeMs);
    if (corruptFiles.length > maxCorruptFiles) {
      for (const f of corruptFiles.slice(0, corruptFiles.length - maxCorruptFiles)) {
        const freed = unlinkSafe(f);
        details.corruptSnapshots.removedFiles += 1;
        details.corruptSnapshots.reclaimedBytes += freed;
      }
    }

    const backupDir = path.join(dataDir, 'backups', 'hyperfokus');
    if (fs.existsSync(backupDir)) {
      const backups = walkFiles(backupDir)
        .filter((f) => f.name.startsWith('backup_') && f.name.endsWith('.json'))
        .sort((a, b) => a.name.localeCompare(b.name));
      if (backups.length > maxHyperfokusBackups) {
        for (const f of backups.slice(0, backups.length - maxHyperfokusBackups)) {
          const freed = unlinkSafe(f);
          details.hyperfokusBackups.removedFiles += 1;
          details.hyperfokusBackups.reclaimedBytes += freed;
        }
      }
    }

    const watermarksDir = path.join(dataDir, 'museumWatermarks');
    details.museumWatermarks = pruneDirByBudget(watermarksDir, {
      maxBytes: watermarkMaxBytes,
      maxFiles: watermarkMaxFiles,
    });
  }

  if (cleanHyperfokusUploads && publicDir) {
    const hfUploadsDir = path.join(publicDir, 'uploads', 'hyperfokus');
    if (fs.existsSync(hfUploadsDir)) {
      for (const f of walkFiles(hfUploadsDir)) {
        const freed = unlinkSafe(f);
        details.hyperfokusUploads.removedFiles += 1;
        details.hyperfokusUploads.reclaimedBytes += freed;
      }
    }
  }

  const removedFiles = Object.values(details).reduce((acc, s) => acc + s.removedFiles, 0);
  const reclaimedBytes = Object.values(details).reduce((acc, s) => acc + s.reclaimedBytes, 0);
  return { removedFiles, reclaimedBytes, details };
}

function scheduleDiskHygiene(opts = {}) {
  if (hygieneTimer) clearInterval(hygieneTimer);
  if (hygieneBootTimer) clearTimeout(hygieneBootTimer);
  const runOnce = () => {
    try {
      const res = runDiskHygiene(opts);
      if (res.removedFiles > 0) {
        console.log(`[DiskHygiene] Limpeza concluida: ${res.removedFiles} arquivo(s), ${(res.reclaimedBytes / (1024 * 1024)).toFixed(2)} MB liberados.`);
      }
    } catch (err) {
      console.warn('[DiskHygiene] Falha na rotina:', err.message);
    }
  };
  hygieneBootTimer = setTimeout(runOnce, 2 * 60 * 1000);
  hygieneBootTimer.unref();
  hygieneTimer = setInterval(runOnce, 24 * 60 * 60 * 1000);
  hygieneTimer.unref();
}

module.exports = {
  DEFAULT_WATERMARK_MAX_BYTES,
  DEFAULT_WATERMARK_MAX_FILES,
  DEFAULT_MAX_HYPERFOKUS_BACKUPS,
  DEFAULT_MAX_CORRUPT_FILES,
  pruneDirByBudget,
  runDiskHygiene,
  scheduleDiskHygiene,
};
