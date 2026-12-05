/**
 * Sentinela leve de links Shopee (cron a cada 6h).
 * Proteção estrita contra falso positivo em HTTP 403 / 429 / 5xx / timeout de datacenter.
 */
const db = require('./database');

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const REMOVED_SIGNALS = [
  'produto não existe',
  'produto nao existe',
  'este produto não está mais disponível',
  'este produto nao esta mais disponivel',
  "item doesn't exist",
  'product not found',
  'página não encontrada',
  'pagina nao encontrada',
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function checkSingleProduct(post, { fetchImpl = global.fetch, timeoutMs = 8000 } = {}) {
  if (!post || !post.affiliateUrl || typeof fetchImpl !== 'function') {
    return { postId: post?.id, slug: post?.slug, outcome: 'inconclusive' };
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const res = await fetchImpl(post.affiliateUrl, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent': BROWSER_UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
      },
      signal: controller ? controller.signal : undefined,
    });

    const status = Number(res?.status || 0);
    if (status === 403 || status === 429 || status === 0 || status >= 500) {
      const updated = db.updateSentinelCheck(post.id, 'inconclusive');
      return { postId: post.id, slug: post.slug, httpStatus: status, outcome: 'inconclusive', ...(updated || {}) };
    }

    if (status === 404 || status === 410) {
      const updated = db.updateSentinelCheck(post.id, 'broken_signal');
      return { postId: post.id, slug: post.slug, httpStatus: status, outcome: 'broken_signal', ...(updated || {}) };
    }

    let bodySnippet = '';
    try {
      const txt = await res.text();
      bodySnippet = String(txt || '').slice(0, 6000).toLowerCase();
    } catch (_) {}

    const hasRemovedSignal = REMOVED_SIGNALS.some((sig) => bodySnippet.includes(sig));
    if (hasRemovedSignal) {
      const updated = db.updateSentinelCheck(post.id, 'broken_signal');
      return { postId: post.id, slug: post.slug, httpStatus: status, outcome: 'broken_signal', ...(updated || {}) };
    }

    const updated = db.updateSentinelCheck(post.id, 'ok');
    return { postId: post.id, slug: post.slug, httpStatus: status, outcome: 'ok', ...(updated || {}) };
  } catch (_) {
    const updated = db.updateSentinelCheck(post.id, 'inconclusive');
    return { postId: post.id, slug: post.slug, httpStatus: 0, outcome: 'inconclusive', ...(updated || {}) };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function runSentinelSweep({ fetchImpl = global.fetch, delayMs = 1500, limit = 100 } = {}) {
  const posts = db.listActivePostsForSentinel(limit);
  const results = [];
  for (let i = 0; i < posts.length; i += 1) {
    const r = await checkSingleProduct(posts[i], { fetchImpl });
    results.push(r);
    if (delayMs > 0 && i < posts.length - 1) {
      await sleep(delayMs);
    }
  }
  return {
    checked: results.length,
    broken: results.filter((r) => r.status === 'broken').length,
    inconclusive: results.filter((r) => r.outcome === 'inconclusive').length,
    results,
  };
}

module.exports = {
  checkSingleProduct,
  runSentinelSweep,
};
