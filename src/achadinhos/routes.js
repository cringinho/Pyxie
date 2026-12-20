/**
 * Roteador completo do portal autônomo "Achadinhos da Pyxie":
 * - Webhook de publicação usado pelo Muse, protegido por segredo (/api/achadinhos/status, /api/achadinhos/webhook);
 *   sem ACHADINHOS_WEBHOOK_SECRET no .env ele recusa tudo
 * - Redirect anti-adblock (/go/achado/:id)
 * - RSS 2.0 público (/achadinhos/rss.xml), Pinterest Anti-Shadowban (/rss/achadinhos-pins.xml), Sitemap (/sitemap-achadinhos.xml)
 * - Web Push VAPID (/api/achadinhos/push-*, /achadinhos-sw.js)
 * - Widget Embedável (/api/achadinhos/widget, /embed/achadinhos.js)
 * - Páginas SSR (/achadinhos, /achadinhos/categoria/:catSlug, /achadinhos/:slug)
 */
const express = require('express');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const db = require('./database');
const seasonalCalendar = require('./seasonalCalendar');
const validator = require('./validator');
const mediaProcessor = require('./mediaProcessor');
const pushService = require('./pushService');
const maintenance = require('./maintenance');
const ssrRenderer = require('./ssrRenderer');
const collections = require('./collections');
const { renderCollectionPage, getIndexableCollectionUrls } = require('./collectionPages');
const indexNowService = require('../services/indexNowService');
const { pingWebSubHub } = require('../modules/hyperfokus/seoEngine');

function getBaseUrl() {
  return String(process.env.PUBLIC_BASE_URL || 'https://pyxie.com.br').replace(/\/+$/, '');
}

function escapeXml(str = '') {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function checkWebhookSecret(req, res) {
  const expected = String(process.env.ACHADINHOS_WEBHOOK_SECRET || '').trim();
  if (!expected) {
    res.status(401).json({ success: false, error: 'webhook_secret_not_configured' });
    return false;
  }
  const provided = String(req.headers['x-achadinhos-secret'] || '').trim();
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (!provided || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(401).json({ success: false, error: 'unauthorized' });
    return false;
  }
  return true;
}

function createTelemetryLimiter() {
  const hits = new Map();
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [ip, rec] of hits.entries()) {
      if (now - rec.start > 60000) hits.delete(ip);
    }
  }, 300000);
  if (cleanup.unref) cleanup.unref();

  return (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || '127.0.0.1';
    const now = Date.now();
    const rec = hits.get(ip);
    if (!rec || now - rec.start > 60000) {
      hits.set(ip, { start: now, count: 1 });
      return next();
    }
    rec.count += 1;
    if (rec.count > 90) {
      return res.status(429).json({ success: false, error: 'rate_limit' });
    }
    return next();
  };
}

async function notifyDiscordLogSilently(post, mode, publicUrl) {
  const hookUrl = String(process.env.DISCORD_ACHADINHOS_LOG_WEBHOOK_URL || '').trim();
  if (!hookUrl || typeof global.fetch !== 'function') return;
  try {
    await global.fetch(hookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'Achadinhos da Pyxie',
        content: `[${mode.toUpperCase()}] **${post.name}** — R$ ${Number(post.currentPrice).toFixed(2).replace('.', ',')}\n${publicUrl}`,
        allowed_mentions: { parse: [] },
      }),
    });
  } catch (_) {}
}

function versionedMediaUrl(baseUrl, relPath, updatedAt) {
  if (!relPath) return `${baseUrl}/assets/logo.png`;
  const raw = String(relPath);
  if (!raw.startsWith('/media/achadinhos/')) return `${baseUrl}${raw}`;
  const ts = updatedAt ? Math.floor(Date.parse(updatedAt) / 1000) : 0;
  return ts > 0 ? `${baseUrl}${raw}?v=${ts}` : `${baseUrl}${raw}`;
}

function createAchadinhosRouter({ publicDir, oembedFetch = global.fetch, imageFetch = null, extractShopeeMeta = null, pushSender = null } = {}) {
  const router = express.Router();
  const telemetryLimiter = createTelemetryLimiter();
  db.initDatabase();

  // Servir mídias locais de achadinhos com cache seguro + revalidação (sem travar cache antigo por 30 dias)
  router.use('/media/achadinhos', (req, res, next) => {
    const cleanRel = String(req.path || '').replace(/^\/+/, '');
    if (!cleanRel || cleanRel.includes('..') || cleanRel.includes('\\')) return next();
    const file = path.join(mediaProcessor.getMediaDir(), cleanRel);
    if (fs.existsSync(file) && fs.statSync(file).isFile()) {
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
      return res.sendFile(file);
    }
    return next();
  });

  // 1. Webhook de publicação do Muse (fechado quando não há segredo no .env)
  router.get('/api/achadinhos/status', (req, res) => {
    if (!checkWebhookSecret(req, res)) return;
    const today = seasonalCalendar.getBrazilTodayIso();
    const currentSeasonalEvent = seasonalCalendar.getCurrentSeasonalEvent();
    const summary = db.getStatusSummary();
    return res.json({
      today,
      currentSeasonalEvent,
      ...summary,
    });
  });

  router.post('/api/achadinhos/webhook', express.json({ limit: '1mb' }), async (req, res) => {
    if (!checkWebhookSecret(req, res)) return;

    const validation = validator.validateWebhookPayload(req.body);
    if (!validation.valid) {
      return res.status(422).json({
        success: false,
        error: 'validation_failed',
        errors: validation.errors,
      });
    }

    const { sanitized } = validation;
    const baseUrl = getBaseUrl();

    if (sanitized.action !== 'optimize' && !sanitized.replacesBrokenSlug) {
      const dup = db.findDuplicateActivePost({
        slug: sanitized.seo.slug,
        affiliateUrl: sanitized.product.affiliateUrl,
        productName: sanitized.product.name,
      });
      if (dup) {
        return res.status(409).json({
          success: false,
          error: 'duplicate_product',
          reason: dup.reason,
          message: `Produto equivalente já publicado (${dup.match.slug}). Use action="optimize" no mesmo slug ou escolha outro produto.`,
          duplicateOf: {
            slug: dup.match.slug,
            name: dup.match.name,
            currentPrice: Number(dup.match.currentPrice || 0),
          },
        });
      }
    }

    try {
      const videoCheck = await validator.validateRelatedVideo(sanitized.relatedVideo, sanitized.product, {
        fetchImpl: oembedFetch,
      });

      const media = await mediaProcessor.processProductImages(
        sanitized.seo.slug,
        sanitized.product.imageUrl,
        {
          name: sanitized.product.name,
          category: sanitized.product.category,
          seoTitle: sanitized.seo.seoTitle,
          currentPrice: sanitized.product.currentPrice,
          discountPercent: sanitized.product.discountPercent,
          affiliateUrl: sanitized.product.affiliateUrl,
          galleryUrls: sanitized.product.galleryUrls,
        },
        { fetchBufferImpl: imageFetch, extractShopeeMetaImpl: extractShopeeMeta }
      );

      const result = db.upsertPost({
        ...sanitized,
        media,
        videoData: videoCheck.videoData,
      });

      // Se for o 1º post e ainda não houver Pin no feed, gera o 1º Pin imediatamente
      if (db.listPins(1).length === 0) {
        await maintenance.runPinterestPinDripJob({ force: true, fetchBufferImpl: imageFetch }).catch(() => {});
      }

      const publicUrl = `${baseUrl}/achadinhos/${result.post.slug}`;

      // Pós-publicação assíncrona e não-bloqueante
      setImmediate(() => {
        if (process.env.INDEXNOW_KEY) {
          indexNowService.submitIndexNowUrls([
            publicUrl,
            `${baseUrl}/achadinhos`,
            `${baseUrl}/achadinhos/categoria/${result.post.categorySlug}`,
            `${baseUrl}/sitemap-achadinhos.xml`,
          ]).catch(() => {});
        }
        try {
          pingWebSubHub(`${baseUrl}/achadinhos/rss.xml`);
        } catch (_) {}
        notifyDiscordLogSilently(result.post, result.mode, publicUrl);
      });

      // Web Push (max 1/dia, desconto >= 25% ou isPromo)
      await pushService.dispatchPromoPushIfEligible(result.post, { sendNotificationImpl: pushSender });

      return res.status(200).json({
        status: result.mode,
        publicUrl,
        videoAccepted: videoCheck.videoAccepted,
        activeCount: result.activeCount,
        microImpulseCount: result.microImpulseCount,
      });
    } catch (err) {
      if (err && err.code === 'IMAGE_UNAVAILABLE') {
        return res.status(422).json({
          success: false,
          error: 'validation_failed',
          errors: [err.message || 'Não foi possível obter imagem real válida do produto.'],
        });
      }
      console.error('[Achadinhos:Webhook]', err);
      return res.status(500).json({ success: false, error: 'internal_error' });
    }
  });

  // 2. APIs Públicas para Frontend React & Widget
  function buildSeasonalHighlights(seasonalEvent) {
    const seasonal = seasonalEvent?.name
      ? db.listPosts({ seasonalEvent: seasonalEvent.name, sort: 'hot', limit: 8 }).posts
      : [];
    if (seasonal.length >= 6) return seasonal;
    const seen = new Set(seasonal.map((p) => p.id));
    const extras = db.listPosts({ promo: true, sort: 'hot', limit: 8 }).posts;
    for (const p of extras) {
      if (!seen.has(p.id)) {
        seasonal.push(p);
        seen.add(p.id);
      }
      if (seasonal.length >= 8) break;
    }
    return seasonal;
  }

  function serializePost(p) {
    if (!p) return p;
    const ver = (rel) => {
      if (!rel) return rel;
      const s = String(rel);
      if (!s.startsWith('/media/achadinhos/') || s.includes('?v=')) return s;
      const ts = p.updatedAt ? Math.floor(Date.parse(p.updatedAt) / 1000) : 0;
      return ts > 0 ? `${s}?v=${ts}` : s;
    };
    return {
      ...p,
      coverPath: ver(p.coverPath),
      thumbPath: ver(p.thumbPath),
      ogPath: ver(p.ogPath),
      galleryPaths: Array.isArray(p.galleryPaths) ? p.galleryPaths.map(ver) : [],
    };
  }

  router.get('/api/achadinhos/posts', (req, res) => {
    const promo = req.query.promo === '1' || req.query.promo === 'true';
    const tier = String(req.query.tier || 'all');
    const categorySlug = String(req.query.category || '');
    const sort = String(req.query.sort || 'recent');
    const q = String(req.query.q || '');
    const month = String(req.query.month || '');
    const limit = Number(req.query.limit || 24);
    const offset = Number(req.query.offset || 0);

    const seasonalEvent = seasonalCalendar.getCurrentSeasonalEvent();
    const data = db.listPosts({ promo, tier, categorySlug, sort, q, month, limit, offset });
    res.setHeader('Cache-Control', 'public, max-age=60');
    return res.json({
      success: true,
      total: data.total,
      posts: data.posts.map(serializePost),
      seasonalHighlights: buildSeasonalHighlights(seasonalEvent).map(serializePost),
      portalMetrics: db.getPortalMetrics(),
      categories: db.getCategories(),
      archiveMonths: db.getArchiveMonths(),
      seasonalEvent,
    });
  });

  // 2b. Interação da comunidade (estilo Pelando) + contagem de compartilhamento
  router.post('/api/achadinhos/vote', telemetryLimiter, express.json({ limit: '8kb' }), (req, res) => {
    const postId = Number(req.body?.postId);
    const vote = String(req.body?.vote || '').trim();
    if (!Number.isInteger(postId) || postId <= 0 || !['hot', 'cold', 'report_broken'].includes(vote)) {
      return res.status(400).json({ success: false, error: 'invalid_vote' });
    }
    const ip = req.ip || req.socket?.remoteAddress || '127.0.0.1';
    const ua = String(req.get('user-agent') || '').slice(0, 60);
    const voterHash = crypto.createHash('sha256').update(`${ip}|${ua}`).digest('hex').slice(0, 24);
    const result = db.recordVote({ postId, voterHash, vote });
    if (!result) return res.status(404).json({ success: false, error: 'post_not_found' });
    return res.json({ success: true, ...result });
  });

  router.post('/api/achadinhos/share', telemetryLimiter, express.json({ limit: '8kb' }), (req, res) => {
    const postId = Number(req.body?.postId);
    const channel = String(req.body?.channel || 'copy').trim();
    if (!Number.isInteger(postId) || postId <= 0) {
      return res.status(400).json({ success: false, error: 'invalid_post' });
    }
    const result = db.recordShare(postId, channel);
    if (!result) return res.status(404).json({ success: false, error: 'post_not_found' });
    return res.json({ success: true, ...result });
  });

  router.get('/api/achadinhos/posts/:slug', (req, res) => {
    const slug = String(req.params.slug || '').trim();
    const post = db.getPostBySlug(slug);
    if (!post) {
      const targetSlug = db.resolveRedirect(slug);
      if (targetSlug) {
        return res.json({ success: false, redirectTo: `/achadinhos/${targetSlug}` });
      }
      return res.status(404).json({ success: false, error: 'not_found' });
    }
    return res.json({
      success: true,
      post: serializePost(post),
      comparisons: post.comparisons || [],
      relatedPosts: db.getRelatedPosts(post, 3).map(serializePost),
      microImpulsePosts: db.getMicroImpulsePosts(post.id, 4).map(serializePost),
    });
  });

  // 3. Telemetria própria no SQLite
  router.post('/api/achadinhos/telemetry', telemetryLimiter, express.json({ limit: '16kb' }), (req, res) => {
    const { postSlug = '', eventType = 'pageview', comparisonId = null, referrer = '' } = req.body || {};
    const allowedEvents = new Set(['pageview', 'scroll_depth_25', 'scroll_depth_50', 'scroll_depth_75', 'scroll_depth_100']);
    const cleanEvent = allowedEvents.has(String(eventType)) ? String(eventType) : 'pageview';
    db.recordTelemetryEvent({
      postSlug: String(postSlug).trim(),
      eventType: cleanEvent,
      comparisonId: comparisonId ? Number(comparisonId) : null,
      referrer: String(referrer || req.get('referer') || '').trim(),
    });
    return res.status(204).end();
  });

  // 4. Web Push Nativo VAPID + Service Worker
  router.get('/api/achadinhos/push-public-key', (req, res) => {
    return res.json({ publicKey: pushService.getPublicVapidKey() });
  });

  router.post('/api/achadinhos/push-subscribe', express.json({ limit: '16kb' }), (req, res) => {
    const sub = req.body?.subscription || req.body;
    if (!sub || !sub.endpoint || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) {
      return res.status(400).json({ success: false, error: 'invalid_subscription' });
    }
    const saved = db.savePushSubscription({
      endpoint: String(sub.endpoint),
      keys: { p256dh: String(sub.keys.p256dh), auth: String(sub.keys.auth) },
      preference: req.body?.preference === 'under20' ? 'under20' : 'all',
    });
    return res.status(201).json({ success: true, ...saved });
  });

  router.post('/api/achadinhos/push-unsubscribe', express.json({ limit: '8kb' }), (req, res) => {
    const endpoint = String(req.body?.endpoint || '').trim();
    if (!endpoint) return res.status(400).json({ success: false, error: 'missing_endpoint' });
    const removed = db.deletePushSubscription(endpoint);
    return res.json({ success: true, removed });
  });

  router.get('/achadinhos-sw.js', (req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=UTF-8');
    res.setHeader('Cache-Control', 'no-cache');
    return res.send(`
self.addEventListener('push', function(event) {
  var data = {};
  try { data = event.data ? event.data.json() : {}; } catch (_) {}
  var title = data.title || 'Achadinhos da Pyxie';
  var options = {
    body: data.body || 'Nova promoção verificada na Shopee.',
    icon: data.icon || '/assets/logo.png',
    badge: '/assets/logo.png',
    tag: data.tag || 'achadinhos-promo',
    data: { url: data.url || '/achadinhos' }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});
self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  var targetUrl = (event.notification.data && event.notification.data.url) || '/achadinhos';
  event.waitUntil(clients.openWindow(targetUrl));
});
`);
  });

  // 5. Widget Embedável Anti-AdBlock
  router.get('/api/achadinhos/widget', (req, res) => {
    const limit = Math.max(1, Math.min(12, Number(req.query.limit || 4)));
    const tier = String(req.query.tier || 'all');
    const baseUrl = getBaseUrl();
    const { posts } = db.listPosts({ tier, sort: 'recent', limit });

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.json({
      items: posts.map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.editorialTitleH1,
        name: p.name,
        category: p.category,
        currentPrice: p.currentPrice,
        originalPrice: p.originalPrice,
        discountPercent: p.discountPercent,
        tier: p.tier,
        thumbUrl: versionedMediaUrl(baseUrl, p.thumbPath, p.updatedAt),
        reviewUrl: `${baseUrl}/achadinhos/${p.slug}`,
        goUrl: `${baseUrl}/go/achado/${p.id}?post=${encodeURIComponent(p.slug)}`,
      })),
    });
  });

  router.get('/embed/achadinhos.js', (req, res) => {
    const baseUrl = getBaseUrl();
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', 'application/javascript; charset=UTF-8');
    res.setHeader('Cache-Control', 'public, max-age=600');
    return res.send(`(function(){
  var ORIGIN = ${JSON.stringify(baseUrl)};
  var targets = document.querySelectorAll('[data-pyxie-achadinhos]');
  if (!targets.length) return;
  if (!document.getElementById('pxa-embed-style')) {
    var st = document.createElement('style');
    st.id = 'pxa-embed-style';
    st.textContent = [
      '.pxa-embed-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;font-family:system-ui,-apple-system,sans-serif;box-sizing:border-box;}',
      '.pxa-embed-grid *{box-sizing:border-box;min-width:0;}',
      '.pxa-embed-card{background:#18181C;border:1px solid rgba(139,92,246,0.32);border-radius:16px;overflow:hidden;color:#F8FAFC;display:flex;flex-direction:column;transition:transform .22s ease,border-color .22s ease;}',
      '.pxa-embed-card:hover{transform:translateY(-3px);border-color:#E60067;}',
      '.pxa-embed-media{position:relative;display:block;width:100%;aspect-ratio:16/9;overflow:hidden;background:#0D0D10;flex-shrink:0;}',
      '.pxa-embed-media img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .38s ease;}',
      '.pxa-embed-card:hover .pxa-embed-media img{transform:scale(1.06);}',
      '.pxa-embed-badge{position:absolute;top:8px;left:8px;background:#E60067;color:#fff;font-size:11px;font-weight:800;padding:3px 8px;border-radius:999px;line-height:1.2;z-index:2;pointer-events:none;}',
      '.pxa-embed-body{padding:12px;display:flex;flex-direction:column;gap:8px;flex:1 1 auto;}',
      '.pxa-embed-title{color:#F8FAFC;font-weight:700;font-size:13.5px;line-height:1.35;text-decoration:none;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin:0;word-break:break-word;}',
      '.pxa-embed-title:hover{color:#F472B6;}',
      '.pxa-embed-price-row{display:flex;align-items:baseline;gap:8px;margin-top:auto;padding-top:4px;flex-wrap:wrap;}',
      '.pxa-embed-price{color:#F472B6;font-weight:800;font-size:17px;line-height:1.2;}',
      '.pxa-embed-old{color:#94A3B8;font-size:12px;text-decoration:line-through;line-height:1.2;}',
      '.pxa-embed-cta{display:block;text-align:center;background:#E60067;color:#fff !important;font-weight:800;font-size:12.5px;line-height:1.2;padding:9px 12px;border-radius:10px;text-decoration:none;flex-shrink:0;}',
      '.pxa-embed-cta:hover{filter:brightness(1.08);}'
    ].join('');
    document.head.appendChild(st);
  }
  function esc(s){return String(s||'').replace(/[&<>"']/g,function(c){return({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c];});}
  function brl(v){return 'R$ ' + Number(v||0).toFixed(2).replace('.', ',');}
  targets.forEach(function(el){
    var limit = el.getAttribute('data-limit') || '4';
    var tier = el.getAttribute('data-tier') || 'all';
    fetch(ORIGIN + '/api/achadinhos/widget?limit=' + encodeURIComponent(limit) + '&tier=' + encodeURIComponent(tier))
      .then(function(r){ return r.json(); })
      .then(function(data){
        var items = (data && data.items) || [];
        if (!items.length) return;
        var html = '<div class="pxa-embed-grid">' +
          items.map(function(item){
            var badge = item.discountPercent >= 15 ? '<span class="pxa-embed-badge">-' + Math.round(item.discountPercent) + '% OFF</span>' : '';
            var oldP = item.originalPrice > item.currentPrice ? '<span class="pxa-embed-old">' + esc(brl(item.originalPrice)) + '</span>' : '';
            return '<article class="pxa-embed-card">' +
              '<a href="'+esc(item.reviewUrl)+'" class="pxa-embed-media">' +
                '<img src="'+esc(item.thumbUrl)+'" alt="'+esc(item.name)+'" loading="lazy"/>' + badge +
              '</a>' +
              '<div class="pxa-embed-body">' +
                '<a href="'+esc(item.reviewUrl)+'" class="pxa-embed-title">'+esc(item.title)+'</a>' +
                '<div class="pxa-embed-price-row"><span class="pxa-embed-price">'+esc(brl(item.currentPrice))+'</span>'+oldP+'</div>' +
                '<a href="'+esc(item.goUrl)+'" target="_blank" rel="sponsored noopener noreferrer" class="pxa-embed-cta">Ver oferta na Shopee</a>' +
              '</div></article>';
          }).join('') + '</div>';
        el.innerHTML = html;
      }).catch(function(){});
  });
})();`);
  });

  // 6. Redirect Anti-AdBlock (/go/achado/:id)
  router.get('/go/achado/:id', (req, res) => {
    const rawId = String(req.params.id || '').trim();
    const postQuerySlug = String(req.query.post || '').trim();
    const referrer = String(req.get('referer') || '').trim();

    if (rawId.startsWith('cmp-')) {
      const cmpId = Number(rawId.slice(4));
      const cmp = Number.isInteger(cmpId) ? db.getComparisonById(cmpId) : null;
      if (!cmp || !cmp.affiliateUrl) return res.status(404).send('Oferta não encontrada');
      db.recordClick({ comparisonId: cmp.id, postId: cmp.postId, postSlug: postQuerySlug, referrer });
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      return res.redirect(302, cmp.affiliateUrl);
    }

    let post = /^\d+$/.test(rawId) ? db.getPostById(Number(rawId)) : db.getPostBySlug(rawId);
    if (!post && postQuerySlug) {
      post = db.getPostBySlug(postQuerySlug);
    }
    if (!post || !post.affiliateUrl) {
      return res.status(404).send('Oferta não encontrada');
    }

    db.recordClick({ postId: post.id, postSlug: post.slug, referrer });
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    return res.redirect(302, post.affiliateUrl);
  });

  // 7. RSS Público (/achadinhos/rss.xml), Pinterest Anti-Shadowban (/rss/achadinhos-pins.xml) & Sitemap
  router.get('/achadinhos/rss.xml', (req, res) => {
    const baseUrl = getBaseUrl();
    const { posts } = db.listPosts({ sort: 'recent', limit: 30 });
    const lastBuild = posts[0]?.updatedAt ? new Date(posts[0].updatedAt).toUTCString() : new Date().toUTCString();

    const itemsXml = posts
      .map((p) => {
        const link = `${baseUrl}/achadinhos/${p.slug}`;
        const pubDate = new Date(p.publishedAt || Date.now()).toUTCString();
        const imgUrl = p.coverPath ? `${baseUrl}${p.coverPath}` : `${baseUrl}/assets/logo.png`;
        return `
    <item>
      <title>${escapeXml(p.editorialTitleH1)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${pubDate}</pubDate>
      <category>${escapeXml(p.category)}</category>
      <description><![CDATA[${p.metaDescription}]]></description>
      <enclosure url="${escapeXml(imgUrl)}" type="image/webp" length="0" />
    </item>`;
      })
      .join('');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Achadinhos da Pyxie</title>
    <link>${escapeXml(baseUrl)}/achadinhos</link>
    <description>Curadoria de ofertas Shopee com análise prática, comparativos e links verificados.</description>
    <language>pt-BR</language>
    <lastBuildDate>${lastBuild}</lastBuildDate>
    <atom:link href="${escapeXml(baseUrl)}/achadinhos/rss.xml" rel="self" type="application/rss+xml" />
    <atom:link href="https://pubsubhubbub.appspot.com/" rel="hub" />${itemsXml}
  </channel>
</rss>`;

    res.setHeader('Content-Type', 'application/rss+xml; charset=UTF-8');
    res.setHeader('Cache-Control', 'public, max-age=900');
    return res.send(xml);
  });

  router.get(['/rss/achadinhos-pins.xml', '/achadinhos/rss-pinterest.xml'], async (req, res) => {
    const baseUrl = getBaseUrl();
    const pins = db.listPins(50);

    const resolvePinMediaInfo = (imagePath) => {
      const ext = path.extname(imagePath || '').toLowerCase();
      const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      let byteLen = 120000;
      try {
        const full = path.join(mediaProcessor.getMediaDir(), path.basename(imagePath || ''));
        if (fs.existsSync(full)) byteLen = fs.statSync(full).size || 120000;
      } catch (_) {}
      return { mimeType, byteLen };
    };

    let feedEntries = pins;
    const lastBuild = new Date().toUTCString();

    if (feedEntries.length === 0) {
      const portalPinPath = await mediaProcessor.ensurePortalPinImage();
      const nowIso = new Date().toISOString();
      feedEntries = [
        {
          pinUuid: 'achadinhos-portal-pin-v1',
          postSlug: '',
          reviewLink: `${baseUrl}/achadinhos`,
          imagePath: portalPinPath,
          title: 'Achadinhos da Pyxie • Curadoria Shopee Verificada',
          description: 'Reviews práticos, prós e contras reais e ofertas abaixo de R$ 20 com links verificados na Shopee. #afiliado',
          createdAt: nowIso,
        },
      ];
    }

    const itemsXml = feedEntries
      .map((pin) => {
        const reviewLink = pin.reviewLink || `${baseUrl}/achadinhos/${pin.postSlug}`;
        const mediaUrl = `${baseUrl}${pin.imagePath}`;
        const pubDate = new Date(pin.createdAt || Date.now()).toUTCString();
        const desc = pin.description.includes('#afiliado') ? pin.description : `${pin.description} #afiliado`;
        const { mimeType, byteLen } = resolvePinMediaInfo(pin.imagePath);
        return `
    <item>
      <title>${escapeXml(pin.title)}</title>
      <link>${escapeXml(reviewLink)}</link>
      <guid isPermaLink="false">${escapeXml(pin.pinUuid)}</guid>
      <pubDate>${pubDate}</pubDate>
      <dc:creator>Achadinhos da Pyxie</dc:creator>
      <category>Achadinhos</category>
      <category>Shopee</category>
      <category>Ofertas</category>
      <description><![CDATA[${desc}]]></description>
      <content:encoded><![CDATA[<p><img src="${escapeXml(mediaUrl)}" alt="${escapeXml(pin.title)}" width="1000" height="1500" /></p><p>${escapeXml(desc)}</p><p><a href="${escapeXml(reviewLink)}">Ver análise prática na Pyxie</a></p>]]></content:encoded>
      <enclosure url="${escapeXml(mediaUrl)}" type="${mimeType}" length="${byteLen}" />
      <media:content url="${escapeXml(mediaUrl)}" medium="image" type="${mimeType}" width="1000" height="1500">
        <media:title>${escapeXml(pin.title)}</media:title>
        <media:description>${escapeXml(desc)}</media:description>
        <media:keywords>Achadinhos, Shopee, Ofertas, Pyxie</media:keywords>
      </media:content>
    </item>`;
      })
      .join('');

    const selfFeedUrl = `${baseUrl}${req.path === '/achadinhos/rss-pinterest.xml' ? '/achadinhos/rss-pinterest.xml' : '/rss/achadinhos-pins.xml'}`;
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"
     xmlns:content="http://purl.org/rss/1.0/modules/content/"
     xmlns:dc="http://purl.org/dc/elements/1.1/"
     xmlns:atom="http://www.w3.org/2005/Atom"
     xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>Achadinhos da Pyxie • Pins</title>
    <link>${escapeXml(baseUrl)}/achadinhos</link>
    <description>Pins verticais de ofertas curadas da Shopee. #afiliado</description>
    <language>pt-BR</language>
    <lastBuildDate>${lastBuild}</lastBuildDate>
    <atom:link href="${escapeXml(selfFeedUrl)}" rel="self" type="application/rss+xml" />
    <image>
      <url>${escapeXml(baseUrl)}/assets/pyxie/pyxie_mascot.png</url>
      <title>Achadinhos da Pyxie • Pins</title>
      <link>${escapeXml(baseUrl)}/achadinhos</link>
    </image>${itemsXml}
  </channel>
</rss>`;

    res.setHeader('Content-Type', 'application/rss+xml; charset=UTF-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.send(xml);
  });

  router.get('/sitemap-achadinhos.xml', (req, res) => {
    const baseUrl = getBaseUrl();
    const { posts } = db.listPosts({ sort: 'recent', limit: 100 });
    const categories = db.getCategories();
    const hubLastMod = posts[0]?.updatedAt || new Date().toISOString();

    let urls = `
  <url>
    <loc>${escapeXml(baseUrl)}/achadinhos</loc>
    <lastmod>${escapeXml(hubLastMod)}</lastmod>
    <changefreq>daily</changefreq>
    <priority>0.9</priority>
  </url>`;

    for (const c of categories) {
      urls += `
  <url>
    <loc>${escapeXml(baseUrl)}/achadinhos/categoria/${escapeXml(c.slug)}</loc>
    <lastmod>${escapeXml(c.lastUpdated || hubLastMod)}</lastmod>
    <changefreq>daily</changefreq>
    <priority>0.8</priority>
  </url>`;
    }

    // Coleções temáticas: só as que têm item real, com o par PT/EN em hreflang.
    for (const c of getIndexableCollectionUrls()) {
      for (const loc of [c.pt, c.en]) {
        urls += `
  <url>
    <loc>${escapeXml(loc)}</loc>
    <xhtml:link rel="alternate" hreflang="pt-BR" href="${escapeXml(c.pt)}" />
    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(c.en)}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(c.pt)}" />
    <lastmod>${escapeXml(hubLastMod)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.85</priority>
  </url>`;
      }
    }

    for (const p of posts) {
      urls += `
  <url>
    <loc>${escapeXml(baseUrl)}/achadinhos/${escapeXml(p.slug)}</loc>
    <lastmod>${escapeXml(p.updatedAt || p.publishedAt)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.85</priority>
  </url>`;
    }

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls}
</urlset>`;

    res.setHeader('Content-Type', 'application/xml; charset=UTF-8');
    res.setHeader('Cache-Control', 'public, max-age=900');
    return res.send(xml);
  });

  // 8. Rotas Públicas SSR (/achadinhos, /achadinhos/categoria/:catSlug, /achadinhos/:slug)
  router.get('/achadinhos', (req, res) => {
    const promo = req.query.promo === '1' || req.query.promo === 'true';
    const tier = String(req.query.tier || '');
    const sort = String(req.query.sort || '');
    const q = String(req.query.q || '');
    const month = String(req.query.month || '');

    const seasonalEvent = seasonalCalendar.getCurrentSeasonalEvent();
    const { total, posts } = db.listPosts({ promo, tier, sort, q, month, limit: 36 });
    const html = ssrRenderer.renderVitrinePage({
      posts,
      seasonalHighlights: buildSeasonalHighlights(seasonalEvent),
      portalMetrics: db.getPortalMetrics(),
      categories: db.getCategories(),
      archiveMonths: db.getArchiveMonths(),
      filters: { promo, tier, sort, q, month },
      seasonalEvent,
      totalCount: total,
    });
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.setHeader('Cache-Control', 'public, max-age=120');
    return res.send(html);
  });

  router.get('/achadinhos/categoria/:catSlug', (req, res) => {
    const catSlug = String(req.params.catSlug || '').trim();
    const categories = db.getCategories();
    const category = categories.find((c) => c.slug === catSlug);
    const { posts } = db.listPosts({ categorySlug: catSlug, limit: 48 });
    if (!category && !posts.length) {
      if (publicDir && fs.existsSync(path.join(publicDir, '404.html'))) {
        return res.status(404).sendFile(path.join(publicDir, '404.html'));
      }
      return res.status(404).send('Categoria não encontrada');
    }
    const html = ssrRenderer.renderCategoryPage({
      category: category || { name: catSlug, slug: catSlug, count: posts.length },
      posts,
      categories,
      seasonalEvent: seasonalCalendar.getCurrentSeasonalEvent(),
    });
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.send(html);
  });

  // Coleções temáticas (PT em /achadinhos/colecao, EN em /en/achadinhos/collections).
  const sendCollection = (req, res, lang) => {
    const collection = collections.findCollectionBySlug(String(req.params.colSlug || '').trim(), lang);
    if (!collection) {
      if (publicDir && fs.existsSync(path.join(publicDir, '404.html'))) {
        return res.status(404).sendFile(path.join(publicDir, '404.html'));
      }
      return res.status(404).send('Coleção não encontrada');
    }
    if (req.query.lang) {
      const target = req.query.lang === 'en' ? 'en' : 'pt';
      return res.redirect(301, collections.collectionPath(collection, target));
    }
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.send(renderCollectionPage(collection, { lang }));
  };
  router.get('/achadinhos/colecao/:colSlug', (req, res) => sendCollection(req, res, 'pt'));
  router.get('/en/achadinhos/collections/:colSlug', (req, res) => sendCollection(req, res, 'en'));

  router.get('/achadinhos/:slug', (req, res) => {
    const slug = String(req.params.slug || '').trim();
    const post = db.getPostBySlug(slug);
    if (!post) {
      const targetSlug = db.resolveRedirect(slug);
      if (targetSlug) {
        return res.redirect(301, `/achadinhos/${targetSlug}`);
      }
      if (publicDir && fs.existsSync(path.join(publicDir, '404.html'))) {
        return res.status(404).sendFile(path.join(publicDir, '404.html'));
      }
      return res.status(404).send('Achadinho não encontrado');
    }

    const html = ssrRenderer.renderReviewPage({
      post,
      comparisons: post.comparisons || [],
      relatedPosts: db.getRelatedPosts(post, 3),
      microImpulsePosts: db.getMicroImpulsePosts(post.id, 4),
      leaderPosts: ssrRenderer.LEADER_REVIEW_SLUGS.includes(post.slug)
        ? ssrRenderer.LEADER_REVIEW_SLUGS.filter((s) => s !== post.slug).map((s) => db.getPostBySlug(s)).filter(Boolean)
        : [],
    });
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.send(html);
  });

  return router;
}

module.exports = {
  createAchadinhosRouter,
};
