/**
 * Persistência SQLite WAL exclusiva do portal "Achadinhos da Pyxie".
 * Isolada fora do Git em data/achadinhos/achadinhos.db (configurável por ACHADINHOS_DATA_DIR).
 */
const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');
const { dataPath } = require('../utils/dataDir');

let dbInstance = null;
let openDbPath = null;

function getDataDir() {
  const raw = process.env.ACHADINHOS_DATA_DIR;
  return raw ? path.resolve(raw) : dataPath('achadinhos');
}

function getDbFilePath() {
  return path.join(getDataDir(), 'achadinhos.db');
}

function closeDb() {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch (_) {}
    dbInstance = null;
    openDbPath = null;
  }
}

function initSchema(db) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      tier TEXT NOT NULL DEFAULT 'high_intent',
      name TEXT NOT NULL,
      brand TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL,
      category_slug TEXT NOT NULL,
      tags_json TEXT NOT NULL DEFAULT '[]',
      current_price REAL NOT NULL,
      original_price REAL NOT NULL DEFAULT 0,
      previous_price REAL,
      discount_percent REAL NOT NULL DEFAULT 0,
      is_promo INTEGER NOT NULL DEFAULT 0,
      price_drop_badge INTEGER NOT NULL DEFAULT 0,
      affiliate_url TEXT NOT NULL,
      source_image_url TEXT NOT NULL DEFAULT '',
      cover_path TEXT NOT NULL DEFAULT '',
      thumb_path TEXT NOT NULL DEFAULT '',
      og_path TEXT NOT NULL DEFAULT '',
      seasonal_event TEXT NOT NULL DEFAULT '',
      editorial_title_h1 TEXT NOT NULL,
      seo_title TEXT NOT NULL,
      meta_description TEXT NOT NULL,
      primary_keyword TEXT NOT NULL DEFAULT '',
      lsi_keywords_json TEXT NOT NULL DEFAULT '[]',
      hook_intro TEXT NOT NULL,
      technical_analysis_markdown TEXT NOT NULL,
      pros_json TEXT NOT NULL DEFAULT '[]',
      cons_json TEXT NOT NULL DEFAULT '[]',
      who_should_buy TEXT NOT NULL DEFAULT '',
      who_should_skip TEXT NOT NULL DEFAULT '',
      faq_json TEXT NOT NULL DEFAULT '[]',
      verdict TEXT NOT NULL DEFAULT '',
      video_json TEXT,
      views_count INTEGER NOT NULL DEFAULT 0,
      clicks_count INTEGER NOT NULL DEFAULT 0,
      broken_strikes INTEGER NOT NULL DEFAULT 0,
      link_status TEXT NOT NULL DEFAULT 'ok',
      last_checked_at TEXT,
      broken_at TEXT,
      published_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_achadinhos_posts_status_pub ON posts(status, published_at DESC);
    CREATE INDEX IF NOT EXISTS idx_achadinhos_posts_cat ON posts(category_slug, status);
    CREATE INDEX IF NOT EXISTS idx_achadinhos_posts_tier ON posts(tier, status);

    CREATE TABLE IF NOT EXISTS comparisons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      price REAL NOT NULL DEFAULT 0,
      highlight TEXT NOT NULL DEFAULT '',
      drawback TEXT NOT NULL DEFAULT '',
      affiliate_url TEXT NOT NULL,
      clicks_count INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_achadinhos_comp_post ON comparisons(post_id, sort_order);

    CREATE TABLE IF NOT EXISTS telemetry_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER,
      post_slug TEXT NOT NULL DEFAULT '',
      event_type TEXT NOT NULL,
      comparison_id INTEGER,
      referrer TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_achadinhos_tel_created ON telemetry_events(created_at);
    CREATE INDEX IF NOT EXISTS idx_achadinhos_tel_post ON telemetry_events(post_id);

    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      endpoint TEXT UNIQUE NOT NULL,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      preference TEXT NOT NULL DEFAULT 'all',
      created_at TEXT NOT NULL,
      last_notified_at TEXT
    );

    CREATE TABLE IF NOT EXISTS pinterest_pins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      post_slug TEXT NOT NULL,
      pin_uuid TEXT UNIQUE NOT NULL,
      image_path TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_achadinhos_pins_created ON pinterest_pins(created_at DESC);

    CREATE TABLE IF NOT EXISTS redirects (
      from_slug TEXT PRIMARY KEY,
      to_slug TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS deal_votes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      voter_hash TEXT NOT NULL,
      vote_type TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(post_id, voter_hash, vote_type),
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_achadinhos_votes_post ON deal_votes(post_id);
  `);

  const existingCols = new Set(db.prepare('PRAGMA table_info(posts)').all().map((c) => c.name));
  const migrations = [
    ['gallery_json', "TEXT NOT NULL DEFAULT '[]'"],
    ['temperature', 'INTEGER NOT NULL DEFAULT 0'],
    ['votes_hot', 'INTEGER NOT NULL DEFAULT 0'],
    ['votes_cold', 'INTEGER NOT NULL DEFAULT 0'],
    ['shares_count', 'INTEGER NOT NULL DEFAULT 0'],
    ['broken_reports', 'INTEGER NOT NULL DEFAULT 0'],
  ];
  for (const [col, def] of migrations) {
    if (!existingCols.has(col)) {
      db.exec(`ALTER TABLE posts ADD COLUMN ${col} ${def};`);
    }
  }
}

function initDatabase() {
  const targetPath = getDbFilePath();
  if (dbInstance && openDbPath === targetPath) {
    return dbInstance;
  }
  closeDb();
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  const db = new Database(targetPath);
  initSchema(db);
  dbInstance = db;
  openDbPath = targetPath;
  return db;
}

function getDb() {
  return initDatabase();
}

function parseJsonSafe(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch (_) {
    return fallback;
  }
}

function hydratePost(row) {
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    status: row.status,
    tier: row.tier,
    name: row.name,
    brand: row.brand,
    category: row.category,
    categorySlug: row.category_slug,
    tags: parseJsonSafe(row.tags_json, []),
    currentPrice: Number(row.current_price),
    originalPrice: Number(row.original_price || 0),
    previousPrice: row.previous_price !== null && row.previous_price !== undefined ? Number(row.previous_price) : null,
    discountPercent: Number(row.discount_percent || 0),
    isPromo: Boolean(row.is_promo),
    priceDropBadge: Boolean(row.price_drop_badge),
    affiliateUrl: row.affiliate_url,
    sourceImageUrl: row.source_image_url,
    coverPath: row.cover_path,
    thumbPath: row.thumb_path,
    ogPath: row.og_path,
    galleryPaths: parseJsonSafe(row.gallery_json, []),
    seasonalEvent: row.seasonal_event,
    editorialTitleH1: row.editorial_title_h1,
    seoTitle: row.seo_title,
    metaDescription: row.meta_description,
    primaryKeyword: row.primary_keyword,
    lsiKeywords: parseJsonSafe(row.lsi_keywords_json, []),
    hookIntro: row.hook_intro,
    technicalAnalysisMarkdown: row.technical_analysis_markdown,
    pros: parseJsonSafe(row.pros_json, []),
    cons: parseJsonSafe(row.cons_json, []),
    whoShouldBuy: row.who_should_buy,
    whoShouldSkip: row.who_should_skip,
    faq: parseJsonSafe(row.faq_json, []),
    verdict: row.verdict,
    video: parseJsonSafe(row.video_json, null),
    viewsCount: Number(row.views_count || 0),
    clicksCount: Number(row.clicks_count || 0),
    temperature: Number(row.temperature || 0),
    votesHot: Number(row.votes_hot || 0),
    votesCold: Number(row.votes_cold || 0),
    sharesCount: Number(row.shares_count || 0),
    brokenReports: Number(row.broken_reports || 0),
    brokenStrikes: Number(row.broken_strikes || 0),
    linkStatus: row.link_status,
    lastCheckedAt: row.last_checked_at,
    brokenAt: row.broken_at,
    publishedAt: row.published_at,
    updatedAt: row.updated_at,
  };
}

function upsertPost(data) {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const currentPrice = Number(data.product.currentPrice);
  const tier = currentPrice <= 20 ? 'micro_impulse' : 'high_intent';

  const tx = db.transaction(() => {
    const existing = db.prepare('SELECT * FROM posts WHERE slug = ?').get(data.seo.slug);
    let mode = 'published';
    let postId;

    if (existing) {
      mode = 'updated';
      const oldPrice = Number(existing.current_price);
      const priceDropped = currentPrice < oldPrice;
      const previousPrice = currentPrice !== oldPrice ? oldPrice : existing.previous_price;
      const priceDropBadge = priceDropped ? 1 : (currentPrice > oldPrice ? 0 : existing.price_drop_badge);

      db.prepare(`
        UPDATE posts SET
          status = 'active',
          tier = ?,
          name = ?,
          brand = ?,
          category = ?,
          category_slug = ?,
          tags_json = ?,
          current_price = ?,
          original_price = ?,
          previous_price = ?,
          discount_percent = ?,
          is_promo = ?,
          price_drop_badge = ?,
          affiliate_url = ?,
          source_image_url = ?,
          cover_path = COALESCE(NULLIF(?, ''), cover_path),
          thumb_path = COALESCE(NULLIF(?, ''), thumb_path),
          og_path = COALESCE(NULLIF(?, ''), og_path),
          gallery_json = CASE WHEN ? != '[]' THEN ? ELSE gallery_json END,
          seasonal_event = ?,
          editorial_title_h1 = ?,
          seo_title = ?,
          meta_description = ?,
          primary_keyword = ?,
          lsi_keywords_json = ?,
          hook_intro = ?,
          technical_analysis_markdown = ?,
          pros_json = ?,
          cons_json = ?,
          who_should_buy = ?,
          who_should_skip = ?,
          faq_json = ?,
          verdict = ?,
          video_json = ?,
          broken_strikes = 0,
          link_status = 'ok',
          broken_at = NULL,
          updated_at = ?
        WHERE id = ?
      `).run(
        tier,
        data.product.name,
        data.product.brand || '',
        data.product.category,
        data.product.categorySlug,
        JSON.stringify(data.product.tags || []),
        currentPrice,
        Number(data.product.originalPrice || currentPrice),
        previousPrice,
        Number(data.product.discountPercent || 0),
        data.product.isPromo ? 1 : 0,
        priceDropBadge,
        data.product.affiliateUrl,
        data.media?.resolvedImageUrl || data.product.imageUrl || '',
        data.media?.coverPath || '',
        data.media?.thumbPath || '',
        data.media?.ogPath || '',
        JSON.stringify(data.media?.galleryPaths || []),
        JSON.stringify(data.media?.galleryPaths || []),
        data.product.seasonalEvent || '',
        data.seo.editorialTitleH1,
        data.seo.seoTitle,
        data.seo.metaDescription,
        data.seo.primaryKeyword || '',
        JSON.stringify(data.seo.lsiKeywords || []),
        data.content.hookIntro,
        data.content.technicalAnalysisMarkdown,
        JSON.stringify(data.content.pros || []),
        JSON.stringify(data.content.cons || []),
        data.content.whoShouldBuy || '',
        data.content.whoShouldSkip || '',
        JSON.stringify(data.content.faq || []),
        data.content.verdict || '',
        data.videoData ? JSON.stringify(data.videoData) : null,
        nowIso,
        existing.id
      );
      postId = existing.id;
    } else {
      const info = db.prepare(`
        INSERT INTO posts (
          slug, status, tier, name, brand, category, category_slug, tags_json,
          current_price, original_price, previous_price, discount_percent, is_promo, price_drop_badge,
          affiliate_url, source_image_url, cover_path, thumb_path, og_path, gallery_json, seasonal_event,
          editorial_title_h1, seo_title, meta_description, primary_keyword, lsi_keywords_json,
          hook_intro, technical_analysis_markdown, pros_json, cons_json, who_should_buy, who_should_skip,
          faq_json, verdict, video_json, published_at, updated_at
        ) VALUES (
          ?, 'active', ?, ?, ?, ?, ?, ?,
          ?, ?, NULL, ?, ?, 0,
          ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?
        )
      `).run(
        data.seo.slug,
        tier,
        data.product.name,
        data.product.brand || '',
        data.product.category,
        data.product.categorySlug,
        JSON.stringify(data.product.tags || []),
        currentPrice,
        Number(data.product.originalPrice || currentPrice),
        Number(data.product.discountPercent || 0),
        data.product.isPromo ? 1 : 0,
        data.product.affiliateUrl,
        data.media?.resolvedImageUrl || data.product.imageUrl || '',
        data.media?.coverPath || '',
        data.media?.thumbPath || '',
        data.media?.ogPath || '',
        JSON.stringify(data.media?.galleryPaths || []),
        data.product.seasonalEvent || '',
        data.seo.editorialTitleH1,
        data.seo.seoTitle,
        data.seo.metaDescription,
        data.seo.primaryKeyword || '',
        JSON.stringify(data.seo.lsiKeywords || []),
        data.content.hookIntro,
        data.content.technicalAnalysisMarkdown,
        JSON.stringify(data.content.pros || []),
        JSON.stringify(data.content.cons || []),
        data.content.whoShouldBuy || '',
        data.content.whoShouldSkip || '',
        JSON.stringify(data.content.faq || []),
        data.content.verdict || '',
        data.videoData ? JSON.stringify(data.videoData) : null,
        nowIso,
        nowIso
      );
      postId = Number(info.lastInsertRowid);
    }

    db.prepare('DELETE FROM comparisons WHERE post_id = ?').run(postId);
    if (Array.isArray(data.comparison) && data.comparison.length > 0) {
      const insertCmp = db.prepare(`
        INSERT INTO comparisons (post_id, name, price, highlight, drawback, affiliate_url, sort_order)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      data.comparison.forEach((item, idx) => {
        insertCmp.run(
          postId,
          String(item.name || '').trim(),
          Number(item.price || 0),
          String(item.highlight || '').trim(),
          String(item.drawback || '').trim(),
          String(item.affiliateUrl || '').trim(),
          idx
        );
      });
    }

    if (data.replacesBrokenSlug && data.replacesBrokenSlug !== data.seo.slug) {
      db.prepare(`
        INSERT INTO redirects (from_slug, to_slug, created_at)
        VALUES (?, ?, ?)
        ON CONFLICT(from_slug) DO UPDATE SET to_slug = excluded.to_slug, created_at = excluded.created_at
      `).run(data.replacesBrokenSlug, data.seo.slug, nowIso);
      db.prepare("UPDATE posts SET status = 'archived', updated_at = ? WHERE slug = ?").run(nowIso, data.replacesBrokenSlug);
    }

    const counts = db.prepare(`
      SELECT
        COUNT(*) AS activeCount,
        SUM(CASE WHEN tier = 'micro_impulse' THEN 1 ELSE 0 END) AS microImpulseCount
      FROM posts WHERE status = 'active'
    `).get();

    return {
      mode,
      postId,
      post: hydratePost(db.prepare('SELECT * FROM posts WHERE id = ?').get(postId)),
      activeCount: Number(counts.activeCount || 0),
      microImpulseCount: Number(counts.microImpulseCount || 0),
    };
  });

  return tx();
}

function getComparisonsByPostId(postId) {
  const db = getDb();
  return db
    .prepare('SELECT * FROM comparisons WHERE post_id = ? ORDER BY sort_order ASC, id ASC')
    .all(postId)
    .map((r) => ({
      id: r.id,
      postId: r.post_id,
      name: r.name,
      price: Number(r.price),
      highlight: r.highlight,
      drawback: r.drawback,
      affiliateUrl: r.affiliate_url,
      clicksCount: Number(r.clicks_count || 0),
      sortOrder: r.sort_order,
    }));
}

function getPostBySlug(slug, { includeNonActive = false } = {}) {
  const db = getDb();
  const row = includeNonActive
    ? db.prepare('SELECT * FROM posts WHERE slug = ?').get(slug)
    : db.prepare("SELECT * FROM posts WHERE slug = ? AND status = 'active'").get(slug);
  if (!row) return null;
  const post = hydratePost(row);
  post.comparisons = getComparisonsByPostId(post.id);
  return post;
}

function getPostById(id) {
  const db = getDb();
  const row = db.prepare('SELECT * FROM posts WHERE id = ?').get(Number(id));
  return hydratePost(row);
}

function getComparisonById(id) {
  const db = getDb();
  const row = db.prepare('SELECT * FROM comparisons WHERE id = ?').get(Number(id));
  if (!row) return null;
  return {
    id: row.id,
    postId: row.post_id,
    name: row.name,
    price: Number(row.price),
    highlight: row.highlight,
    drawback: row.drawback,
    affiliateUrl: row.affiliate_url,
    clicksCount: Number(row.clicks_count || 0),
  };
}

function listPosts({
  status = 'active',
  promo = false,
  tier = 'all',
  categorySlug = '',
  seasonalEvent = '',
  sort = 'recent',
  q = '',
  month = '',
  limit = 24,
  offset = 0,
} = {}) {
  const db = getDb();
  const where = [];
  const params = [];

  if (status && status !== 'all') {
    where.push('status = ?');
    params.push(status);
  }
  if (promo) {
    where.push('(is_promo = 1 OR discount_percent >= 20 OR price_drop_badge = 1)');
  }
  if (tier === 'micro_impulse' || tier === 'under20') {
    where.push("(tier = 'micro_impulse' OR current_price <= 20)");
  } else if (tier === 'high_intent') {
    where.push("tier = 'high_intent'");
  }
  if (categorySlug) {
    where.push('category_slug = ?');
    params.push(categorySlug);
  }
  if (seasonalEvent) {
    where.push('LOWER(seasonal_event) LIKE ?');
    params.push(`%${String(seasonalEvent).trim().toLowerCase()}%`);
  }
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    where.push("strftime('%Y-%m', published_at) = ?");
    params.push(month);
  }
  if (q && q.trim()) {
    const like = `%${q.trim()}%`;
    where.push('(name LIKE ? OR editorial_title_h1 LIKE ? OR category LIKE ? OR tags_json LIKE ? OR brand LIKE ?)');
    params.push(like, like, like, like, like);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const orderSql =
    sort === 'hot'
      ? 'ORDER BY temperature DESC, votes_hot DESC, clicks_count DESC, published_at DESC'
      : sort === 'clicks'
        ? 'ORDER BY clicks_count DESC, published_at DESC'
        : sort === 'discount'
          ? 'ORDER BY discount_percent DESC, published_at DESC'
          : 'ORDER BY published_at DESC, id DESC';

  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 24));
  const safeOffset = Math.max(0, Number(offset) || 0);

  const total = db.prepare(`SELECT COUNT(*) AS c FROM posts ${whereSql}`).get(...params).c;
  const rows = db
    .prepare(`SELECT * FROM posts ${whereSql} ${orderSql} LIMIT ? OFFSET ?`)
    .all(...params, safeLimit, safeOffset);

  return {
    total: Number(total || 0),
    posts: rows.map(hydratePost),
  };
}

function getCategories() {
  const db = getDb();
  return db
    .prepare(`
      SELECT category, category_slug AS slug, COUNT(*) AS count, MAX(updated_at) AS lastUpdated
      FROM posts
      WHERE status = 'active'
      GROUP BY category_slug
      ORDER BY count DESC, category ASC
    `)
    .all()
    .map((r) => ({
      name: r.category,
      slug: r.slug,
      count: Number(r.count || 0),
      lastUpdated: r.lastUpdated,
    }));
}

function getArchiveMonths() {
  const db = getDb();
  return db
    .prepare(`
      SELECT strftime('%Y-%m', published_at) AS month, COUNT(*) AS count
      FROM posts
      WHERE status = 'active'
      GROUP BY month
      ORDER BY month DESC
      LIMIT 24
    `)
    .all()
    .filter((r) => r.month)
    .map((r) => ({ month: r.month, count: Number(r.count || 0) }));
}

function getRelatedPosts(post, limit = 3) {
  if (!post) return [];
  const db = getDb();
  const sameCat = db
    .prepare(`
      SELECT * FROM posts
      WHERE status = 'active' AND id != ? AND category_slug = ?
      ORDER BY clicks_count DESC, published_at DESC
      LIMIT ?
    `)
    .all(post.id, post.categorySlug, limit)
    .map(hydratePost);

  if (sameCat.length >= limit) return sameCat;

  const excludeIds = [post.id, ...sameCat.map((p) => p.id)];
  const placeholders = excludeIds.map(() => '?').join(',');
  const fallback = db
    .prepare(`
      SELECT * FROM posts
      WHERE status = 'active' AND id NOT IN (${placeholders})
      ORDER BY clicks_count DESC, published_at DESC
      LIMIT ?
    `)
    .all(...excludeIds, limit - sameCat.length)
    .map(hydratePost);

  return [...sameCat, ...fallback];
}

function getMicroImpulsePosts(excludeId = null, limit = 4) {
  const db = getDb();
  if (excludeId) {
    return db
      .prepare(`
        SELECT * FROM posts
        WHERE status = 'active' AND id != ? AND (tier = 'micro_impulse' OR current_price <= 20)
        ORDER BY discount_percent DESC, clicks_count DESC, published_at DESC
        LIMIT ?
      `)
      .all(excludeId, limit)
      .map(hydratePost);
  }
  return db
    .prepare(`
      SELECT * FROM posts
      WHERE status = 'active' AND (tier = 'micro_impulse' OR current_price <= 20)
      ORDER BY discount_percent DESC, clicks_count DESC, published_at DESC
      LIMIT ?
    `)
    .all(limit)
    .map(hydratePost);
}

function recordRedirect(fromSlug, toSlug) {
  const db = getDb();
  db.prepare(`
    INSERT INTO redirects (from_slug, to_slug, created_at)
    VALUES (?, ?, ?)
    ON CONFLICT(from_slug) DO UPDATE SET to_slug = excluded.to_slug, created_at = excluded.created_at
  `).run(fromSlug, toSlug, new Date().toISOString());
}

function resolveRedirect(slug) {
  const db = getDb();
  let current = slug;
  const visited = new Set([current]);
  for (let i = 0; i < 5; i += 1) {
    const row = db.prepare('SELECT to_slug FROM redirects WHERE from_slug = ?').get(current);
    if (!row || !row.to_slug || visited.has(row.to_slug)) break;
    current = row.to_slug;
    visited.add(current);
  }
  return current === slug ? null : current;
}

function recordTelemetryEvent({ postId = null, postSlug = '', eventType = 'pageview', comparisonId = null, referrer = '' } = {}) {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const tx = db.transaction(() => {
    let resolvedPostId = postId;
    if (!resolvedPostId && postSlug) {
      const p = db.prepare('SELECT id FROM posts WHERE slug = ?').get(postSlug);
      if (p) resolvedPostId = p.id;
    }
    db.prepare(`
      INSERT INTO telemetry_events (post_id, post_slug, event_type, comparison_id, referrer, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(resolvedPostId || null, String(postSlug || '').slice(0, 120), String(eventType || 'pageview').slice(0, 40), comparisonId || null, String(referrer || '').slice(0, 300), nowIso);

    if (eventType === 'pageview' && resolvedPostId) {
      db.prepare('UPDATE posts SET views_count = views_count + 1 WHERE id = ?').run(resolvedPostId);
    }
  });
  tx();
}

function recordClick({ postId = null, comparisonId = null, postSlug = '', referrer = '' } = {}) {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const tx = db.transaction(() => {
    let resolvedPostId = postId;
    let resolvedSlug = postSlug;
    if (comparisonId) {
      const cmp = db.prepare('SELECT post_id FROM comparisons WHERE id = ?').get(comparisonId);
      if (cmp) {
        resolvedPostId = cmp.post_id;
        db.prepare('UPDATE comparisons SET clicks_count = clicks_count + 1 WHERE id = ?').run(comparisonId);
      }
    }
    if (resolvedPostId) {
      const p = db.prepare('SELECT slug FROM posts WHERE id = ?').get(resolvedPostId);
      if (p && !resolvedSlug) resolvedSlug = p.slug;
      db.prepare('UPDATE posts SET clicks_count = clicks_count + 1 WHERE id = ?').run(resolvedPostId);
    }
    db.prepare(`
      INSERT INTO telemetry_events (post_id, post_slug, event_type, comparison_id, referrer, created_at)
      VALUES (?, ?, 'click', ?, ?, ?)
    `).run(resolvedPostId || null, String(resolvedSlug || '').slice(0, 120), comparisonId || null, String(referrer || '').slice(0, 300), nowIso);
  });
  tx();
}

const DUP_STOPWORDS = new Set([
  'para', 'com', 'sem', 'por', 'uma', 'uns', 'umas', 'dos', 'das', 'nos', 'nas',
  'que', 'como', 'mais', 'menos', 'shopee', 'vale', 'pena', 'analise', 'review',
  'oferta', 'preco', 'barato', 'melhor', 'funcao', 'funcoes', 'bivolt', '110v',
  '220v', 'fio', 'transparente', 'cordao', 'modelo', 'tipo', 'original', 'novo',
  'de', 'do', 'da', 'em', 'na', 'no', 'ou',
]);

function normalizeProductTokens(text = '') {
  const words = String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(/\s+/)
    .map((w) => (w.length > 3 && w.endsWith('s') && !/\d/.test(w) ? w.slice(0, -1) : w))
    .filter((w) => w.length >= 2 && !DUP_STOPWORDS.has(w));
  return new Set(words);
}

function findDuplicateActivePost({ slug = '', affiliateUrl = '', productName = '' } = {}) {
  const db = getDb();
  const actives = db
    .prepare("SELECT id, slug, name, affiliate_url AS affiliateUrl, current_price AS currentPrice FROM posts WHERE status = 'active'")
    .all();

  const cleanSlug = String(slug || '').trim();
  const cleanAff = String(affiliateUrl || '').trim();
  const incomingTokens = normalizeProductTokens(productName);

  for (const row of actives) {
    if (row.slug === cleanSlug) continue;
    if (cleanAff && row.affiliateUrl === cleanAff) {
      return { reason: 'same_affiliate_url', match: row };
    }
    if (incomingTokens.size >= 3) {
      const existingTokens = normalizeProductTokens(row.name);
      if (existingTokens.size >= 3) {
        let shared = 0;
        for (const tk of incomingTokens) {
          if (existingTokens.has(tk)) shared += 1;
        }
        const unionSize = new Set([...incomingTokens, ...existingTokens]).size;
        const minSize = Math.min(incomingTokens.size, existingTokens.size);
        const jaccard = unionSize > 0 ? shared / unionSize : 0;
        const overlapMin = minSize > 0 ? shared / minSize : 0;
        if (jaccard >= 0.5 || (shared >= 4 && overlapMin >= 0.7)) {
          return { reason: 'similar_product_name', match: row };
        }
      }
    }
  }
  return null;
}

function archiveDuplicatePost(duplicateSlug, canonicalSlug) {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const tx = db.transaction(() => {
    const dup = db.prepare('SELECT id FROM posts WHERE slug = ?').get(duplicateSlug);
    const canon = db.prepare("SELECT id FROM posts WHERE slug = ? AND status = 'active'").get(canonicalSlug);
    if (!dup || !canon || duplicateSlug === canonicalSlug) return false;
    db.prepare("UPDATE posts SET status = 'archived', updated_at = ? WHERE slug = ?").run(nowIso, duplicateSlug);
    db.prepare('DELETE FROM pinterest_pins WHERE post_slug = ?').run(duplicateSlug);
    db.prepare(`
      INSERT INTO redirects (from_slug, to_slug, created_at)
      VALUES (?, ?, ?)
      ON CONFLICT(from_slug) DO UPDATE SET to_slug = excluded.to_slug, created_at = excluded.created_at
    `).run(duplicateSlug, canonicalSlug, nowIso);
    return true;
  });
  return tx();
}

function getStatusSummary({ now = new Date() } = {}) {
  const db = getDb();
  const counts = db.prepare(`
    SELECT
      COUNT(*) AS activeCount,
      SUM(CASE WHEN tier = 'micro_impulse' OR current_price <= 20 THEN 1 ELSE 0 END) AS microImpulseCount
    FROM posts
    WHERE status = 'active'
  `).get();

  const existingSlugs = db
    .prepare("SELECT slug FROM posts WHERE status != 'archived' ORDER BY published_at DESC LIMIT 200")
    .all()
    .map((r) => r.slug);

  const existingProducts = db
    .prepare("SELECT slug, name, category, current_price AS currentPrice FROM posts WHERE status = 'active' ORDER BY published_at DESC LIMIT 100")
    .all();

  const brokenProducts = db
    .prepare("SELECT id, slug, name, affiliate_url AS affiliateUrl FROM posts WHERE status = 'broken' ORDER BY broken_at DESC LIMIT 50")
    .all();

  const cutoff72hIso = new Date(now.getTime() - 72 * 3600 * 1000).toISOString();
  const lowCtrArticles = db
    .prepare(`
      SELECT
        slug,
        editorial_title_h1 AS editorialTitleH1,
        views_count AS views,
        clicks_count AS clicks,
        ROUND((clicks_count * 100.0) / views_count, 2) AS ctrPercent,
        current_price AS currentPrice
      FROM posts
      WHERE status = 'active'
        AND published_at <= ?
        AND views_count >= 30
        AND ((clicks_count * 100.0) / views_count) < 1.5
      ORDER BY views_count DESC
      LIMIT 30
    `)
    .all(cutoff72hIso);

  return {
    activeCount: Number(counts.activeCount || 0),
    microImpulseCount: Number(counts.microImpulseCount || 0),
    existingSlugs,
    existingProducts,
    brokenProducts,
    lowCtrArticles,
  };
}

/** Quantos dos mais clicados a sentinela confere em toda varredura, antes do rodízio do resto. */
const SENTINEL_TOP_CLICKED = 20;

function listActivePostsForSentinel(limit = 200) {
  const db = getDb();
  // Os mais clicados entram sempre primeiro (link quebrado ali custa mais); o resto segue em rodízio,
  // do que está há mais tempo sem conferência para o mais recente.
  return db
    .prepare(`
      SELECT * FROM posts
      WHERE status = 'active'
      ORDER BY
        CASE WHEN id IN (
          SELECT id FROM posts WHERE status = 'active' AND clicks_count > 0
          ORDER BY clicks_count DESC, id ASC LIMIT ?
        ) THEN 0 ELSE 1 END ASC,
        COALESCE(last_checked_at, '') ASC,
        id ASC
      LIMIT ?`)
    .all(SENTINEL_TOP_CLICKED, limit)
    .map(hydratePost);
}

function updateSentinelCheck(postId, outcome) {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const row = db.prepare('SELECT broken_strikes FROM posts WHERE id = ?').get(postId);
  if (!row) return null;

  if (outcome === 'ok') {
    db.prepare("UPDATE posts SET link_status = 'ok', broken_strikes = 0, last_checked_at = ? WHERE id = ?").run(nowIso, postId);
    return { status: 'active', linkStatus: 'ok', brokenStrikes: 0 };
  }

  if (outcome === 'inconclusive') {
    // Nunca desativa nem acumula strike em 403/429/timeout de datacenter
    db.prepare("UPDATE posts SET link_status = 'inconclusive', last_checked_at = ? WHERE id = ?").run(nowIso, postId);
    return { status: 'active', linkStatus: 'inconclusive', brokenStrikes: Number(row.broken_strikes || 0) };
  }

  if (outcome === 'broken_signal') {
    const strikes = Number(row.broken_strikes || 0) + 1;
    if (strikes >= 2) {
      db.prepare("UPDATE posts SET status = 'broken', link_status = 'broken', broken_strikes = ?, broken_at = ?, last_checked_at = ? WHERE id = ?")
        .run(strikes, nowIso, nowIso, postId);
      return { status: 'broken', linkStatus: 'broken', brokenStrikes: strikes };
    }
    db.prepare("UPDATE posts SET link_status = 'inconclusive', broken_strikes = ?, last_checked_at = ? WHERE id = ?")
      .run(strikes, nowIso, postId);
    return { status: 'active', linkStatus: 'inconclusive', brokenStrikes: strikes };
  }

  return null;
}

function pickNextPostForPin() {
  const db = getDb();
  return hydratePost(
    db
      .prepare(`
        SELECT p.*
        FROM posts p
        LEFT JOIN (
          SELECT post_id, MAX(created_at) AS last_pin_at
          FROM pinterest_pins
          GROUP BY post_id
        ) pins ON pins.post_id = p.id
        WHERE p.status = 'active'
        ORDER BY CASE WHEN pins.last_pin_at IS NULL THEN 0 ELSE 1 END ASC,
                 pins.last_pin_at ASC,
                 p.clicks_count DESC,
                 p.published_at DESC
        LIMIT 1
      `)
      .get()
  );
}

function insertPin({ postId, postSlug, pinUuid, imagePath, title, description }) {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const info = db
    .prepare(`
      INSERT INTO pinterest_pins (post_id, post_slug, pin_uuid, image_path, title, description, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(postId, postSlug, pinUuid, imagePath, title, description, nowIso);
  return {
    id: Number(info.lastInsertRowid),
    postId,
    postSlug,
    pinUuid,
    imagePath,
    title,
    description,
    createdAt: nowIso,
  };
}

function listPins(limit = 50) {
  const db = getDb();
  return db
    .prepare(`
      SELECT pp.*
      FROM pinterest_pins pp
      INNER JOIN posts p ON p.id = pp.post_id
      WHERE p.status = 'active'
      ORDER BY pp.created_at DESC, pp.id DESC
      LIMIT ?
    `)
    .all(limit)
    .map((r) => ({
      id: r.id,
      postId: r.post_id,
      postSlug: r.post_slug,
      pinUuid: r.pin_uuid,
      imagePath: r.image_path,
      title: r.title,
      description: r.description,
      createdAt: r.created_at,
    }));
}

function savePushSubscription({ endpoint, keys, preference = 'all' }) {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const pref = preference === 'under20' ? 'under20' : 'all';
  db.prepare(`
    INSERT INTO push_subscriptions (endpoint, p256dh, auth, preference, created_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET
      p256dh = excluded.p256dh,
      auth = excluded.auth,
      preference = excluded.preference
  `).run(endpoint, keys.p256dh, keys.auth, pref, nowIso);
  return { endpoint, preference: pref };
}

function deletePushSubscription(endpoint) {
  const db = getDb();
  const info = db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(endpoint);
  return info.changes > 0;
}

function listPushSubscriptions({ onlyUnder20Subscribers = false } = {}) {
  const db = getDb();
  const sql = onlyUnder20Subscribers
    ? 'SELECT * FROM push_subscriptions'
    : "SELECT * FROM push_subscriptions WHERE preference = 'all'";
  return db.prepare(sql).all().map((r) => ({
    id: r.id,
    endpoint: r.endpoint,
    keys: { p256dh: r.p256dh, auth: r.auth },
    preference: r.preference,
    createdAt: r.created_at,
    lastNotifiedAt: r.last_notified_at,
  }));
}

function markPushNotified(endpoints = []) {
  if (!endpoints.length) return;
  const db = getDb();
  const nowIso = new Date().toISOString();
  const stmt = db.prepare('UPDATE push_subscriptions SET last_notified_at = ? WHERE endpoint = ?');
  const tx = db.transaction(() => {
    for (const ep of endpoints) stmt.run(nowIso, ep);
  });
  tx();
}

function listStaleMediaPosts(olderThanDays = 30) {
  const db = getDb();
  const cutoffIso = new Date(Date.now() - olderThanDays * 86400 * 1000).toISOString();
  const activeFiles = new Set();
  for (const r of db.prepare("SELECT cover_path, thumb_path, og_path, gallery_json FROM posts WHERE status = 'active'").all()) {
    if (r.cover_path) activeFiles.add(path.basename(r.cover_path));
    if (r.thumb_path) activeFiles.add(path.basename(r.thumb_path));
    if (r.og_path) activeFiles.add(path.basename(r.og_path));
    for (const g of parseJsonSafe(r.gallery_json, [])) {
      if (g) activeFiles.add(path.basename(g));
    }
  }
  for (const r of db.prepare('SELECT image_path FROM pinterest_pins ORDER BY created_at DESC LIMIT 80').all()) {
    if (r.image_path) activeFiles.add(path.basename(r.image_path));
  }
  const stalePosts = db
    .prepare(`
      SELECT id, slug, cover_path, thumb_path, og_path
      FROM posts
      WHERE status IN ('broken', 'archived')
        AND updated_at < ?
    `)
    .all(cutoffIso);
  return { activeFiles, stalePosts };
}

function recordVote({ postId, voterHash, vote }) {
  const db = getDb();
  const id = Number(postId);
  if (!Number.isInteger(id) || id <= 0 || !voterHash) return null;
  const nowIso = new Date().toISOString();

  const tx = db.transaction(() => {
    const post = db.prepare("SELECT id FROM posts WHERE id = ? AND status = 'active'").get(id);
    if (!post) return null;

    if (vote === 'report_broken') {
      const info = db
        .prepare('INSERT OR IGNORE INTO deal_votes (post_id, voter_hash, vote_type, created_at) VALUES (?, ?, ?, ?)')
        .run(id, voterHash, 'report_broken', nowIso);
      if (info.changes > 0) {
        db.prepare('UPDATE posts SET broken_reports = broken_reports + 1 WHERE id = ?').run(id);
      }
      const cur = db.prepare('SELECT temperature, votes_hot, votes_cold, broken_reports FROM posts WHERE id = ?').get(id);
      return {
        temperature: Number(cur.temperature || 0),
        votesHot: Number(cur.votes_hot || 0),
        votesCold: Number(cur.votes_cold || 0),
        brokenReports: Number(cur.broken_reports || 0),
        userVote: 'report_broken',
      };
    }

    const cleanVote = vote === 'cold' ? 'cold' : 'hot';
    const opposite = cleanVote === 'hot' ? 'cold' : 'hot';
    const hadSame = db
      .prepare('SELECT id FROM deal_votes WHERE post_id = ? AND voter_hash = ? AND vote_type = ?')
      .get(id, voterHash, cleanVote);

    if (hadSame) {
      db.prepare('DELETE FROM deal_votes WHERE id = ?').run(hadSame.id);
    } else {
      db.prepare('DELETE FROM deal_votes WHERE post_id = ? AND voter_hash = ? AND vote_type = ?').run(id, voterHash, opposite);
      db.prepare('INSERT INTO deal_votes (post_id, voter_hash, vote_type, created_at) VALUES (?, ?, ?, ?)').run(id, voterHash, cleanVote, nowIso);
    }

    const counts = db
      .prepare(`
        SELECT
          SUM(CASE WHEN vote_type = 'hot' THEN 1 ELSE 0 END) AS hotCount,
          SUM(CASE WHEN vote_type = 'cold' THEN 1 ELSE 0 END) AS coldCount
        FROM deal_votes
        WHERE post_id = ? AND vote_type IN ('hot', 'cold')
      `)
      .get(id);

    const votesHot = Number(counts?.hotCount || 0);
    const votesCold = Number(counts?.coldCount || 0);
    const temperature = votesHot * 10 - votesCold * 5;
    db.prepare('UPDATE posts SET votes_hot = ?, votes_cold = ?, temperature = ? WHERE id = ?').run(votesHot, votesCold, temperature, id);
    const repRow = db.prepare('SELECT broken_reports FROM posts WHERE id = ?').get(id);

    return {
      temperature,
      votesHot,
      votesCold,
      brokenReports: Number(repRow?.broken_reports || 0),
      userVote: hadSame ? null : cleanVote,
    };
  });

  return tx();
}

function recordShare(postId, channel = 'copy') {
  const db = getDb();
  const id = Number(postId);
  if (!Number.isInteger(id) || id <= 0) return null;
  const nowIso = new Date().toISOString();
  const tx = db.transaction(() => {
    const p = db.prepare('SELECT slug FROM posts WHERE id = ?').get(id);
    if (!p) return null;
    db.prepare('UPDATE posts SET shares_count = shares_count + 1 WHERE id = ?').run(id);
    db.prepare(`
      INSERT INTO telemetry_events (post_id, post_slug, event_type, referrer, created_at)
      VALUES (?, ?, ?, '', ?)
    `).run(id, p.slug, `share_${String(channel || 'copy').replace(/[^a-z0-9_]/gi, '').slice(0, 20)}`, nowIso);
    const row = db.prepare('SELECT shares_count FROM posts WHERE id = ?').get(id);
    return { sharesCount: Number(row?.shares_count || 0) };
  });
  return tx();
}

function getPortalMetrics() {
  const db = getDb();
  const row = db
    .prepare(`
      SELECT
        COUNT(*) AS activeCount,
        SUM(CASE WHEN tier = 'micro_impulse' OR current_price <= 20 THEN 1 ELSE 0 END) AS microImpulseCount,
        ROUND(AVG(CASE WHEN discount_percent > 0 THEN discount_percent END), 0) AS avgDiscount,
        COALESCE(SUM(votes_hot + votes_cold), 0) AS totalVotes,
        COALESCE(SUM(clicks_count), 0) AS totalClicks
      FROM posts
      WHERE status = 'active'
    `)
    .get();
  return {
    activeCount: Number(row?.activeCount || 0),
    microImpulseCount: Number(row?.microImpulseCount || 0),
    avgDiscount: Number(row?.avgDiscount || 0),
    totalVotes: Number(row?.totalVotes || 0),
    totalClicks: Number(row?.totalClicks || 0),
  };
}

function updatePostMedia(postId, { sourceImageUrl = '', coverPath = '', thumbPath = '', ogPath = '', galleryPaths = [] } = {}) {
  const db = getDb();
  const nowIso = new Date().toISOString();
  db.prepare(`
    UPDATE posts SET
      source_image_url = COALESCE(NULLIF(?, ''), source_image_url),
      cover_path = COALESCE(NULLIF(?, ''), cover_path),
      thumb_path = COALESCE(NULLIF(?, ''), thumb_path),
      og_path = COALESCE(NULLIF(?, ''), og_path),
      gallery_json = ?,
      updated_at = ?
    WHERE id = ?
  `).run(
    sourceImageUrl,
    coverPath,
    thumbPath,
    ogPath,
    JSON.stringify(Array.isArray(galleryPaths) ? galleryPaths : []),
    nowIso,
    Number(postId)
  );
  return getPostById(postId);
}

function cleanupOldData({ telemetryRetentionDays = 90 } = {}) {
  const db = getDb();
  const cutoffIso = new Date(Date.now() - telemetryRetentionDays * 86400 * 1000).toISOString();
  const deleted = db.prepare('DELETE FROM telemetry_events WHERE created_at < ?').run(cutoffIso).changes;
  db.pragma('wal_checkpoint(TRUNCATE)');
  db.exec('VACUUM;');
  return { deletedTelemetryRows: deleted };
}

module.exports = {
  getDataDir,
  getDbFilePath,
  initDatabase,
  getDb,
  closeDb,
  upsertPost,
  getPostBySlug,
  getPostById,
  getComparisonById,
  listPosts,
  getCategories,
  getArchiveMonths,
  getRelatedPosts,
  getMicroImpulsePosts,
  recordRedirect,
  resolveRedirect,
  recordTelemetryEvent,
  recordClick,
  getStatusSummary,
  listActivePostsForSentinel,
  updateSentinelCheck,
  pickNextPostForPin,
  insertPin,
  listPins,
  savePushSubscription,
  deletePushSubscription,
  listPushSubscriptions,
  markPushNotified,
  listStaleMediaPosts,
  cleanupOldData,
  recordVote,
  recordShare,
  getPortalMetrics,
  updatePostMedia,
  normalizeProductTokens,
  findDuplicateActivePost,
  archiveDuplicatePost,
};
