const express = require('express');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const articleStore = require('../modules/hyperfokus/articleStore');
const { markdownToHtml } = require('../modules/hyperfokus/markdown');
const radarBridge = require('../modules/hyperfokus/radarBridge');
const analyticsEngine = require('../modules/hyperfokus/analyticsEngine');
const accountStore = require('../modules/accounts/accountStore');
const webDraftStore = require('../modules/hyperfokus/webDraftStore');
const accountSessions = require('../services/accountSessions');
const {
  renderHomePage,
  renderArticlePage,
  renderStaticInfoPage,
  renderLoginPage,
  renderRegisterPage,
  renderProfilePage,
  renderWebEditorPage,
  renderWriterGatePage,
  renderAuthorPage,
  renderWelcomePage,
  renderPartnerFormPage,
} = require('../modules/hyperfokus/renderer');
const { checkWriter } = require('../services/cringelandiaMembership');
const { generateBlogRssXml, generateSitemapXml, generateHyperfokusPinterestRssXml, resolveArticleDiscoverUrl, pingWebSubHub } = require('../modules/hyperfokus/seoEngine');
const { generateOgCard, generateDiscoverHero, generatePinterestPin, generateWatermarkedShareImage } = require('../modules/hyperfokus/imageCards');
const { renderToolsHubPage, renderToolBySlug } = require('../modules/hyperfokus/toolsPages');
const { renderGlossaryHubPage, renderGlossaryTermPage } = require('../modules/hyperfokus/glossaryPages');
const { ANCHOR_GUIDE_PATH, renderCipteaLaudoAnchorGuide } = require('../modules/hyperfokus/anchorGuides');
const { readJson, writeJsonAtomic } = require('../utils/atomicJson');
const { hyperfokusLangMiddleware } = require('../modules/hyperfokus/langPaths');

const OWNER_ID = '214153735281180673';

// Só caminhos do próprio site (evita redirecionamento aberto para fora: "//evil.com", "https://...").
function safeRedirect(value, fallback = '/meu-perfil') {
  const v = typeof value === 'string' ? value.trim() : '';
  if (!v.startsWith('/') || v.startsWith('//') || v.startsWith('/\\') || /[\r\n]/.test(v)) return fallback;
  return v;
}

// Quem está logado (preenchido pelo middleware do accountRoutes) com o nome público para comentários.
function publicIdentity(account) {
  if (!account) return null;
  return {
    userId: account.discordUserId || account.id,
    username: account.displayName || `Leitor(a) #${String(account.id).slice(-4)}`,
    cachedAvatarWebp: account.avatarUrl || null,
  };
}

// Página com cabeçalho de quem está logado não pode ir para cache compartilhado.
function cacheFor(req, seconds) {
  return req.account ? 'private, no-cache' : `public, max-age=${seconds}`;
}

function createHyperfokusRouter({ publicDir, bridge = null } = {}) {
  const router = express.Router();
  const fallback404 = publicDir ? path.join(publicDir, '404.html') : null;

  // Idioma pela URL: /en/hyperfokus/... servido aqui; `?lang=` antigo vira 301 (AGENTS.md §8).
  router.use(hyperfokusLangMiddleware);

  // 1. RSS / Atom Feed do Blog
  router.get('/hyperfokus/rss.xml', (req, res) => {
    const lang = req.query.lang === 'en' ? 'en' : 'pt';
    res.setHeader('Content-Type', 'application/rss+xml; charset=UTF-8');
    res.setHeader('Cache-Control', cacheFor(req, 1800));
    return res.send(generateBlogRssXml(lang));
  });

  // 1b. RSS dedicado do Hyperfokus para Pinterest (Pins verticais 1000x1500 PNG)
  router.get('/hyperfokus/rss-pinterest.xml', (req, res) => {
    res.setHeader('Content-Type', 'application/rss+xml; charset=UTF-8');
    res.setHeader('Cache-Control', cacheFor(req, 1800));
    return res.send(generateHyperfokusPinterestRssXml());
  });

  // 1c. Ferramentas Gratuitas Interativas (Cartão de Crise, Bateria Social, Timer Foco TDAH)
  router.get('/hyperfokus/ferramentas', (req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.setHeader('Cache-Control', cacheFor(req, 1800));
    return res.send(renderToolsHubPage());
  });

  router.get('/hyperfokus/ferramentas/:slug', (req, res) => {
    const html = renderToolBySlug(req.params.slug);
    if (!html) return res.status(404).send('Ferramenta não encontrada');
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.setHeader('Cache-Control', cacheFor(req, 1800));
    return res.send(html);
  });

  // 1d. Glossário SEO de Neurodivergência (32 termos)
  router.get('/hyperfokus/glossario', (req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.setHeader('Cache-Control', cacheFor(req, 3600));
    return res.send(renderGlossaryHubPage());
  });

  router.get('/hyperfokus/glossario/:slug', (req, res) => {
    const html = renderGlossaryTermPage(req.params.slug);
    if (!html) return res.status(404).send('Termo não encontrado');
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.setHeader('Cache-Control', cacheFor(req, 3600));
    return res.send(html);
  });

  // 1d-bis. Guia-Âncora Completo: CIPTEA & Laudo Válido (TEA/TDAH)
  router.get(ANCHOR_GUIDE_PATH, (req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.setHeader('Cache-Control', cacheFor(req, 3600));
    return res.send(renderCipteaLaudoAnchorGuide());
  });

  function pulseTokenFile() {
    const baseDir = process.env.PYXIE_DATA_DIR || path.join(__dirname, '..', '..', 'data');
    return path.join(baseDir, 'hyperfokus', 'pulse_token.txt');
  }
  function currentAgentToken() {
    try {
      const fromFile = fs.readFileSync(pulseTokenFile(), 'utf8').trim();
      if (fromFile) return fromFile;
    } catch (_) {}
    return String(process.env.HYPERFOKUS_AGENT_TOKEN || process.env.ADMIN_API_TOKEN || '').trim();
  }
  function checkAgentAuth(req, res) {
    const expectedToken = currentAgentToken();
    if (!expectedToken) {
      res.status(503).json({ success: false, error: 'agent_token_not_configured' });
      return false;
    }
    const authHeader = String(req.headers.authorization || '').trim();
    const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
    const provided = String(req.headers['x-agent-token'] || bearer || '').trim();
    const a = Buffer.from(provided);
    const b = Buffer.from(expectedToken);
    if (!provided || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(401).json({ success: false, error: 'unauthorized' });
      return false;
    }
    return true;
  }

  // 1e. Webhook opcional para salvar o Pulso Diário SEO (Apps Script GSC + GA4) na VPS
  router.post('/api/seo/pulse', express.json({ limit: '256kb' }), (req, res) => {
    if (!checkAgentAuth(req, res)) return;
    const baseDir = process.env.PYXIE_DATA_DIR || path.join(__dirname, '..', '..', 'data');
    const pulseFile = path.join(baseDir, 'hyperfokus', 'seo_pulses.json');
    const store = readJson(pulseFile, { pulses: [] });
    if (!Array.isArray(store.pulses)) store.pulses = [];
    const entry = {
      receivedAt: new Date().toISOString(),
      period: req.body?.period || null,
      summary: req.body?.summary || null,
      opportunities: Array.isArray(req.body?.opportunities) ? req.body.opportunities.slice(0, 30) : [],
      topPages: Array.isArray(req.body?.topPages) ? req.body.topPages.slice(0, 30) : [],
      tasks: Array.isArray(req.body?.tasks) ? req.body.tasks.slice(0, 10) : [],
    };
    store.pulses.unshift(entry);
    store.pulses = store.pulses.slice(0, 90);
    writeJsonAtomic(pulseFile, store);
    return res.status(201).json({ success: true, stored: store.pulses.length, receivedAt: entry.receivedAt });
  });

  // Rotação do token do Pulso: autenticado com o token atual, gera um novo e
  // devolve uma única vez (HTTPS) para o Apps Script guardar em Propriedades.
  router.post('/api/seo/pulse/rotate', express.json({ limit: '16kb' }), (req, res) => {
    if (!checkAgentAuth(req, res)) return;
    const next = crypto.randomBytes(32).toString('hex');
    const file = pulseTokenFile();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, next + '\n', { mode: 0o600 });
    fs.renameSync(tmp, file);
    try { fs.chmodSync(file, 0o600); } catch (_) {}
    return res.json({ success: true, token: next });
  });

  // 2. Sitemap dedicado do Hyperfokus
  router.get(['/sitemap-hyperfokus.xml', '/hyperfokus/sitemap.xml'], (req, res) => {
    res.setHeader('Content-Type', 'application/xml; charset=UTF-8');
    res.setHeader('Cache-Control', cacheFor(req, 3600));
    return res.send(generateSitemapXml());
  });

  // 3. Páginas Institucionais
  router.get('/hyperfokus/como-participar', (req, res) => {
    const lang = req.query.lang === 'en' ? 'en' : 'pt';
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.setHeader('Cache-Control', cacheFor(req, 3600));
    return res.send(renderStaticInfoPage({ pageKey: 'como-participar', lang, user: req.account || null }));
  });

  router.get('/hyperfokus/termos-e-regras', (req, res) => {
    const lang = req.query.lang === 'en' ? 'en' : 'pt';
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.setHeader('Cache-Control', cacheFor(req, 3600));
    return res.send(renderStaticInfoPage({ pageKey: 'termos-e-regras', lang, user: req.account || null }));
  });

  // 4. Imagens Dinâmicas (OG 1200x630 PNG, Discover Hero 1200x675 PNG, Pinterest Pin 1000x1500 PNG e Share Watermark)
  router.get('/api/hyperfokus/og/:id', async (req, res) => {
    try {
      const art = articleStore.getArticleById(req.params.id) || articleStore.getArticleBySlug(req.params.id);
      if (!art) return res.status(404).send('Not found');
      const buffer = await generateOgCard(art);
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.send(buffer);
    } catch (err) {
      console.error('[API Hyperfokus OG] Erro:', err.message);
      return res.status(500).send('Erro ao renderizar imagem');
    }
  });

  router.get('/api/hyperfokus/discover/:id', async (req, res) => {
    try {
      const art = articleStore.getArticleById(req.params.id) || articleStore.getArticleBySlug(req.params.id);
      if (!art) return res.status(404).send('Not found');
      const buffer = await generateDiscoverHero(art);
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.send(buffer);
    } catch (err) {
      console.error('[API Hyperfokus Discover] Erro:', err.message);
      return res.status(500).send('Erro ao renderizar capa Discover');
    }
  });

  router.get('/api/hyperfokus/pin/:id', async (req, res) => {
    try {
      const art = articleStore.getArticleById(req.params.id) || articleStore.getArticleBySlug(req.params.id);
      if (!art) return res.status(404).send('Not found');
      const buffer = await generatePinterestPin(art);
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.send(buffer);
    } catch (err) {
      console.error('[API Hyperfokus Pin] Erro:', err.message);
      return res.status(500).send('Erro ao renderizar pin');
    }
  });

  router.get('/api/hyperfokus/share-image/:id', async (req, res) => {
    try {
      const art = articleStore.getArticleById(req.params.id) || articleStore.getArticleBySlug(req.params.id);
      if (!art) return res.status(404).send('Not found');
      const ogBuffer = await generateOgCard(art);
      const watermarked = await generateWatermarkedShareImage(ogBuffer);
      res.setHeader('Content-Type', 'image/webp');
      res.setHeader('Cache-Control', cacheFor(req, 86400));
      return res.send(watermarked);
    } catch (err) {
      console.error('[API Hyperfokus Share Image] Erro:', err.message);
      return res.status(500).send('Erro ao gerar card compartilhado');
    }
  });

  // 5. Interações (Like e Comentários)
  router.post('/api/hyperfokus/articles/:id/like', (req, res) => {
    const who = publicIdentity(req.account);
    if (!who) return res.status(401).json({ success: false, error: 'not_authenticated' });
    const result = articleStore.toggleLike(req.params.id, who.userId);
    return res.json({ success: true, ...result });
  });

  // Beacon de Analytics (scroll, tempo ativo, cliques em afiliados e convite)
  router.post('/api/hyperfokus/beacon', express.json(), express.text({ type: '*/*' }), (req, res) => {
    let payload = req.body;
    if (typeof payload === 'string') {
      try { payload = JSON.parse(payload); } catch (_) { payload = {}; }
    }
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    analyticsEngine.recordBeacon({
      articleId: payload.articleId,
      ip,
      event: payload.event,
      depth: payload.depth,
      seconds: payload.seconds,
      target: payload.target,
    });
    return res.status(204).end();
  });

  router.get('/api/hyperfokus/articles/:id/comments', (req, res) => {
    const comments = articleStore.listComments(req.params.id);
    return res.json({ success: true, comments });
  });

  router.post('/api/hyperfokus/articles/:id/comments', (req, res) => {
    const who = publicIdentity(req.account);
    if (!who) return res.status(401).json({ success: false, error: 'not_authenticated' });
    const { content } = req.body || {};
    if (!content || !String(content).trim()) {
      return res.status(400).json({ success: false, error: 'empty_content' });
    }

    const comment = articleStore.addComment(req.params.id, {
      userId: who.userId,
      username: who.username,
      cachedAvatarWebp: who.cachedAvatarWebp,
      content: String(content).trim(),
    });
    if (!comment) return res.status(404).json({ success: false, error: 'article_not_found' });

    return res.json({ success: true, comment });
  });

  // 6. Home do Blog (/hyperfokus)
  router.get('/hyperfokus', (req, res) => {
    const lang = req.query.lang === 'en' ? 'en' : 'pt';
    const tag = req.query.tag || null;
    const searchQuery = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
    const sort = req.query.sort || 'recent';
    const page = Math.max(1, Number(req.query.page) || 1);

    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    analyticsEngine.recordPageView({
      articleId: 'global',
      ip: clientIp,
      userAgent: req.headers['user-agent'],
      referer: req.headers['referer'],
      utmSource: req.query.utm_source,
      searchTerm: searchQuery || tag || undefined,
    });

    const { items: articles, total, totalPages } = articleStore.listArticles({
      status: 'PUBLISHED',
      tag,
      query: searchQuery || null,
      sort,
      page,
      limit: 12,
    });

    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.setHeader('Cache-Control', searchQuery ? 'private, no-cache' : cacheFor(req, 300));
    return res.send(renderHomePage({
      articles,
      total,
      page,
      totalPages,
      activeTab: sort,
      activeTag: tag,
      searchQuery,
      lang,
      user: req.account || null,
      tags: articleStore.listPublishedTags(),
    }));
  });

  // 7. Página de Categoria (/hyperfokus/categoria/:slug)
  router.get('/hyperfokus/categoria/:slug', (req, res) => {
    const lang = req.query.lang === 'en' ? 'en' : 'pt';
    const tag = req.params.slug;
    const { items: articles, total, totalPages } = articleStore.listArticles({
      status: 'PUBLISHED',
      tag,
      page: 1,
      limit: 20,
    });

    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.setHeader('Cache-Control', cacheFor(req, 600));
    return res.send(renderHomePage({
      articles,
      total,
      page: 1,
      totalPages,
      activeTag: tag,
      lang,
      user: req.account || null,
      tags: articleStore.listPublishedTags(),
    }));
  });

  // 8. Página de Autor (/hyperfokus/autor/:userId)
  router.get('/hyperfokus/autor/:userId', (req, res) => {
    const lang = req.query.lang === 'en' ? 'en' : 'pt';
    const userId = req.params.userId;
    const author = articleStore.getPublicAuthor(userId);
    if (!author) {
      if (fallback404) return res.status(404).sendFile(fallback404);
      return res.status(404).send('Not found');
    }
    const { items: articles } = articleStore.listArticles({
      status: 'PUBLISHED',
      authorId: userId,
      page: 1,
      limit: 50,
    });

    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.setHeader('Cache-Control', req.account ? 'private, no-cache' : 'public, max-age=600');
    return res.send(renderAuthorPage({ author, articles, lang, user: req.account || null }));
  });

  // 9. Vitrine de Projetos & Criadores (Fase 8 - antes de /hyperfokus/:slug)
  router.get('/hyperfokus/projetos', (req, res) => {
    // Uma vitrine só: o mural de Parcerias (evita duas páginas com o mesmo catálogo competindo no Google).
    return res.redirect(301, req.query.lang === 'en' ? '/parcerias?lang=en' : '/parcerias');
  });

  // 9b. Formulário de divulgação (conta Pyxie). Mesmos campos e mesma fila do /py-parceria.
  router.get('/meu-perfil/divulgar', (req, res) => {
    const lang = req.query.lang === 'en' ? 'en' : 'pt';
    if (!req.account) {
      const back = `/meu-perfil/divulgar${lang === 'en' ? '?lang=en' : ''}`;
      return res.redirect(`/login?redirect=${encodeURIComponent(back)}${lang === 'en' ? '&lang=en' : ''}`);
    }
    const { CATEGORY_SCHEMAS } = require('../modules/partnerships/formSchemas');
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.setHeader('Cache-Control', 'private, no-cache');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    return res.send(renderPartnerFormPage({ account: req.account, schemas: CATEGORY_SCHEMAS, lang }));
  });

  // 9c. Últimos artigos em JSON (seção "Do blog" na home da Pyxie).
  router.get('/api/hyperfokus/latest', (req, res) => {
    const limit = Math.min(6, Math.max(1, Number(req.query.limit) || 3));
    const { items } = articleStore.listArticles({ status: 'PUBLISHED', sort: 'recent', page: 1, limit });
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.json({
      success: true,
      articles: items.map((a) => ({
        slug: a.slug,
        title: a.title,
        excerpt: String(a.metaDescription || a.contentMarkdown || '').replace(/[#*_>`~\[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, 140),
        cover: resolveArticleDiscoverUrl(a).replace(/^https:\/\/pyxie\.com\.br/i, ''),
        tags: (a.categoryTags || []).slice(0, 2),
        author: a.authors?.[0]?.globalName || a.authors?.[0]?.username || null,
        publishedAt: a.publishedAt || a.createdAt,
        readingTimeMinutes: a.readingTimeMinutes || 2,
      })),
    });
  });

  // 9d-0. Estado editorial consolidado da VPS para o Administrador-Geral autônomo
  router.get('/api/hyperfokus/agent/state', (req, res) => {
    if (!checkAgentAuth(req, res)) return;
    const baseDir = process.env.PYXIE_DATA_DIR || path.join(__dirname, '..', '..', 'data');
    const queueStore = readJson(path.join(baseDir, 'hyperfokus', 'scheduled_articles.json'), { articles: [] });
    const pulseStore = readJson(path.join(baseDir, 'hyperfokus', 'seo_pulses.json'), { pulses: [] });
    const pinStore = readJson(path.join(baseDir, 'hyperfokus', 'pin_queue.json'), { pins: [] });

    const { items: published } = articleStore.listArticles({ status: 'PUBLISHED', sort: 'recent', page: 1, limit: 100 });
    const { items: pendingReview } = articleStore.listArticles({ status: 'PENDING_REVIEW', sort: 'recent', page: 1, limit: 50 });
    const queue = Array.isArray(queueStore.articles) ? queueStore.articles : [];
    const pendingQueue = queue.filter((a) => a && a.status === 'PENDING');
    const latestPulse = Array.isArray(pulseStore.pulses) && pulseStore.pulses.length > 0 ? pulseStore.pulses[0] : null;
    const hyperfokusCtrOpportunities = (latestPulse?.opportunities || []).filter((op) => {
      const u = String(op?.url || op?.page || '');
      return u.includes('/hyperfokus');
    });

    return res.json({
      success: true,
      publishedCount: published.length,
      phase: published.length >= 15 ? 'FASE_2_MANUTENCAO' : 'FASE_1_SPRINT_DISCOVER',
      publishedArticles: published.map((a) => ({
        id: a.id,
        slug: a.slug,
        title: a.title,
        seoTitle: a.seoTitle || null,
        metaDescription: a.metaDescription || null,
        coverImage: a.coverImage || null,
        viewsCount: a.viewsCount || 0,
        publishedAt: a.publishedAt || a.createdAt,
        updatedAt: a.updatedAt,
      })),
      pendingHumanReviewCount: pendingReview.length,
      pendingHumanReview: pendingReview.map((a) => ({
        id: a.id,
        slug: a.slug,
        title: a.title,
        author: a.authors?.[0]?.globalName || a.authors?.[0]?.username || null,
        createdAt: a.createdAt,
      })),
      scheduledPendingCount: pendingQueue.length,
      scheduledQueue: pendingQueue.map((q) => ({
        slug: q.slug,
        title: q.title,
        publishAt: q.publishAt,
        coverImage: q.coverImage || null,
      })),
      pinQueueCount: Array.isArray(pinStore.pins) ? pinStore.pins.length : 0,
      latestPulse: latestPulse
        ? {
            receivedAt: latestPulse.receivedAt,
            period: latestPulse.period,
            summary: latestPulse.summary,
            opportunitiesCount: (latestPulse.opportunities || []).length,
            hyperfokusCtrOpportunities,
          }
        : null,
    });
  });

  // 9d-1. Enfileiramento remoto validado diretamente na VPS (POST /api/hyperfokus/agent/schedule)
  router.post('/api/hyperfokus/agent/schedule', express.json({ limit: '512kb' }), (req, res) => {
    if (!checkAgentAuth(req, res)) return;
    try {
      const editorialCli = require('../../scripts/hyperfokus_editorial_cli');
      const baseDir = process.env.PYXIE_DATA_DIR || path.join(__dirname, '..', '..', 'data');
      const queueFile = path.join(baseDir, 'hyperfokus', 'scheduled_articles.json');
      const result = editorialCli.enqueueValidatedArticle(req.body || {}, {
        queueFile,
        strictCoverConcept: Boolean(req.body?.coverConcept),
      });
      if (!result.success) {
        return res.status(400).json({ success: false, errors: result.errors });
      }
      return res.status(201).json(result);
    } catch (err) {
      console.error('[API Hyperfokus Agent Schedule] Erro:', err.message);
      return res.status(500).json({ success: false, error: 'schedule_failed' });
    }
  });

  // 9d. Rota rápida autenticada para publicação direta via Agent (POST /api/hyperfokus/agent/publish)
  router.post('/api/hyperfokus/agent/publish', express.json({ limit: '512kb' }), async (req, res) => {
    if (!checkAgentAuth(req, res)) return;

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const title = String(body.title || '').trim();
    const contentMarkdown = String(body.contentMarkdown || body.markdown || '').trim();
    if (!title || title.length < 5) {
      return res.status(400).json({ success: false, error: 'invalid_title' });
    }
    if (!contentMarkdown || contentMarkdown.length < 100) {
      return res.status(400).json({ success: false, error: 'invalid_content' });
    }

    const slugify = (str) => String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 96);

    const slug = slugify(body.slug || title) || `artigo-${Date.now()}`;
    const existing = articleStore.getArticleBySlug(slug);
    const status = body.status === 'PENDING_REVIEW' ? 'PENDING_REVIEW' : 'PUBLISHED';
    const seoTitle = body.seoTitle ? String(body.seoTitle).trim().slice(0, 65) : null;
    const metaDescription = body.metaDescription ? String(body.metaDescription).trim().slice(0, 160) : null;
    const categoryTags = Array.isArray(body.categoryTags) && body.categoryTags.length > 0
      ? body.categoryTags.map((t) => String(t || '').trim()).filter(Boolean).slice(0, 5)
      : ['Ciência'];

    const words = contentMarkdown.split(/\s+/).filter(Boolean).length;
    const readingTimeMinutes = Math.max(1, Number(body.readingTimeMinutes) || Math.ceil(words / 200));
    const contentHtml = markdownToHtml(contentMarkdown);

    const rawAuthor = body.author && typeof body.author === 'object' ? body.author : {};
    const authorEntry = {
      userId: String(rawAuthor.userId || '1543650200718155897'),
      username: String(rawAuthor.username || 'Pyxie'),
      globalName: rawAuthor.globalName || 'Pyxie',
      cachedAvatarWebp: rawAuthor.cachedAvatarWebp || '/assets/pyxie/sticker/sticker_smile.png',
      role: 'AUTHOR',
    };

    const rawCoverImage = typeof body.coverImage === 'string' ? body.coverImage.trim() : '';
    const safeCoverImage = rawCoverImage.startsWith('/assets/hyperfokus/covers/') && !rawCoverImage.includes('..') && !rawCoverImage.includes('\\')
      ? rawCoverImage
      : (existing?.coverImage || null);

    let resolvedPublishedAt = null;
    if (status === 'PUBLISHED') {
      if (existing?.publishedAt) {
        resolvedPublishedAt = existing.publishedAt;
      } else if (body.publishedAt) {
        const parsedMs = Date.parse(body.publishedAt);
        resolvedPublishedAt = (Number.isFinite(parsedMs) && parsedMs <= Date.now()) ? new Date(parsedMs) : new Date();
      } else {
        resolvedPublishedAt = new Date();
      }
    }

    const cleanBodyMetadata = body.metadata && typeof body.metadata === 'object'
      ? { ...body.metadata }
      : {};
    delete cleanBodyMetadata.publishedVia;
    delete cleanBodyMetadata.scheduledPublishAt;

    const cleanExistingMetadata = existing?.metadata && typeof existing.metadata === 'object'
      ? { ...existing.metadata }
      : {};
    delete cleanExistingMetadata.publishedVia;
    delete cleanExistingMetadata.scheduledPublishAt;

    try {
      const saved = await articleStore.saveArticle(
        {
          id: existing ? existing.id : undefined,
          slug,
          title,
          seoTitle,
          metaDescription,
          contentMarkdown,
          contentHtml,
          coverImage: safeCoverImage,
          categoryTags,
          status,
          readingTimeMinutes,
          featured: body.featured ? 1 : 0,
          publishedAt: resolvedPublishedAt,
          editedBy: authorEntry.userId,
          metadata: {
            ...cleanExistingMetadata,
            ...cleanBodyMetadata,
          },
        },
        [authorEntry]
      );

      const baseUrl = (process.env.PUBLIC_BASE_URL || 'https://pyxie.com.br').replace(/\/+$/, '');
      const articleUrl = `${baseUrl}/hyperfokus/${saved.slug}`;
      let indexNowResult = { skipped: true };
      let radarResult = { skipped: true };

      if (status === 'PUBLISHED') {
        try {
          const pinScheduler = require('../modules/hyperfokus/pinScheduler');
          pinScheduler.enqueuePin({
            source: 'hyperfokus',
            sourceId: saved.id,
            title: saved.seoTitle || saved.title,
            description: saved.metaDescription || saved.title,
            imageUrl: `${baseUrl}/api/hyperfokus/pin/${saved.id}`,
            targetUrl: articleUrl,
            altText: `Pin do artigo: ${saved.title}`,
          });
        } catch (_) {}

        try {
          const linkSentinel = require('../services/linkSentinel');
          const matches = (saved.contentHtml || '').match(/href="(https?:\/\/[^"#]+)"/g) || [];
          for (const m of matches) {
            const extUrl = m.replace(/^href="|"/g, '');
            if (!extUrl.includes('pyxie.com.br') && !extUrl.includes('discord.com')) {
              linkSentinel.upsertLink({ url: extUrl, label: saved.title, source: `hyperfokus:${saved.id}` });
            }
          }
        } catch (_) {}

        try {
          const indexNow = require('../services/indexNowService');
          indexNowResult = await indexNow.submitIndexNowUrls([articleUrl]);
        } catch (err) {
          indexNowResult = { ok: false, error: err?.message || 'indexnow_error' };
        }

        pingWebSubHub().catch(() => {});

        // Só artigo novo (ou que acabou de sair da revisão) vai para o #radar. Reenvio de um artigo
        // que já estava publicado é atualização: não anuncia de novo, a menos que peçam forceRadar.
        const wasPublished = Boolean(existing && existing.status === 'PUBLISHED');
        if (wasPublished && !body.forceRadar) {
          radarResult = { sent: false, reason: 'already_published' };
        } else if (body.announceRadar !== false) {
          radarResult = await radarBridge.announceToRadar(saved, {
            bridge,
            baseUrl,
            summary: body.radarSummary || '',
            force: Boolean(body.forceRadar),
          });
        }
      }

      return res.status(existing ? 200 : 201).json({
        success: true,
        updated: Boolean(existing),
        article: {
          id: saved.id,
          slug: saved.slug,
          title: saved.title,
          status: saved.status,
          readingTimeMinutes: saved.readingTimeMinutes,
          words,
          url: articleUrl,
        },
        indexNow: indexNowResult,
        radar: radarResult,
      });
    } catch (err) {
      console.error('[API Hyperfokus Agent Publish] Erro:', err.message);
      return res.status(500).json({ success: false, error: 'publish_failed' });
    }
  });

  // 10. Artigo Completo (/hyperfokus/:slug)
  router.get('/hyperfokus/:slug', (req, res) => {
    const lang = req.query.lang === 'en' ? 'en' : 'pt';
    const slug = req.params.slug;
    const article = articleStore.getArticleBySlug(slug) || articleStore.getArticleById(slug);

    if (!article) {
      if (fallback404) return res.status(404).sendFile(fallback404);
      return res.status(404).send('Artigo não encontrado');
    }

    // Apenas artigos publicados são públicos (a menos que seja o dono em modo preview)
    const isOwner = req.account?.discordUserId === OWNER_ID;
    if (article.status !== 'PUBLISHED' && !isOwner) {
      if (fallback404) return res.status(404).sendFile(fallback404);
      return res.status(404).send('Artigo não disponível');
    }

    // Incrementa contagem de visualizações sem alterar updatedAt/dateModified (evita freshness-spam no Google Discover)
    articleStore.incrementViews(article.id);

    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    analyticsEngine.recordPageView({
      articleId: article.id,
      ip: clientIp,
      userAgent: req.headers['user-agent'],
      referer: req.headers['referer'],
      utmSource: req.query.utm_source,
    });

    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.setHeader('Cache-Control', cacheFor(req, 600));
    return res.send(renderArticlePage({
      article,
      lang,
      user: req.account || null,
    }));
  });

  // 10. Páginas de Autenticação e Perfil de Autor (Fase 7)
  router.get('/login', (req, res) => {
    const lang = req.query.lang === 'en' ? 'en' : 'pt';
    const redirect = safeRedirect(req.query.redirect);
    const cookie = accountSessions.getCookie(req);
    const session = accountSessions.readSession(cookie);
    if (session && session.accountId) {
      return res.redirect(redirect);
    }
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    return res.send(renderLoginPage({ lang, redirect }));
  });

  router.get('/cadastro', (req, res) => {
    const lang = req.query.lang === 'en' ? 'en' : 'pt';
    const redirect = safeRedirect(req.query.redirect);
    const cookie = accountSessions.getCookie(req);
    const session = accountSessions.readSession(cookie);
    if (session && session.accountId) {
      return res.redirect(redirect);
    }
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    return res.send(renderRegisterPage({ lang, redirect }));
  });

  router.get('/meu-perfil', (req, res) => {
    const lang = req.query.lang === 'en' ? 'en' : 'pt';
    const cookie = accountSessions.getCookie(req);
    const session = accountSessions.readSession(cookie);
    if (!session || !session.accountId) {
      return res.redirect(`/login?redirect=${encodeURIComponent('/meu-perfil')}${lang === 'en' ? '&lang=en' : ''}`);
    }

    const account = accountStore.getAccountById(session.accountId);
    if (!account) {
      accountSessions.clearCookie(res);
      return res.redirect('/login');
    }

    const stats = accountStore.getAccountStats(account.id);
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.setHeader('Cache-Control', 'private, no-cache');
    return res.send(renderProfilePage({ account, stats, lang }));
  });

  router.get('/meu-perfil/escrever', async (req, res) => {
    const lang = req.query.lang === 'en' ? 'en' : 'pt';
    const cookie = accountSessions.getCookie(req);
    const session = accountSessions.readSession(cookie);
    if (!session || !session.accountId) {
      return res.redirect(`/login?redirect=${encodeURIComponent('/meu-perfil/escrever')}${lang === 'en' ? '&lang=en' : ''}`);
    }

    const account = accountStore.getAccountById(session.accountId);
    if (!account) {
      accountSessions.clearCookie(res);
      return res.redirect('/login');
    }

    // O blog é da Cringelândia: quem não é membro vê o portão em vez do editor.
    const writer = await checkWriter(account, bridge);
    if (!writer.ok) {
      res.setHeader('Content-Type', 'text/html; charset=UTF-8');
      res.setHeader('Cache-Control', 'private, no-cache');
      return res.status(403).send(renderWriterGatePage({ reason: writer.reason, lang }));
    }

    let draft = null;
    if (req.query.draftId) {
      draft = webDraftStore.getWebDraft(req.query.draftId, account.id);
    }

    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.setHeader('Cache-Control', 'private, no-cache');
    return res.send(renderWebEditorPage({ account, draft, lang }));
  });

  // 11b. Boas-vindas depois do primeiro login com Discord: oferta de adicionar a Pyxie (opcional).
  router.get('/boas-vindas', (req, res) => {
    const next = safeRedirect(req.query.next, '/meu-perfil');
    if (!req.account) return res.redirect(`/login?redirect=${encodeURIComponent(next)}`);
    const lang = req.query.lang === 'en' || /[?&]lang=en(&|$)/.test(next) ? 'en' : 'pt';
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.setHeader('Cache-Control', 'private, no-cache');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    return res.send(renderWelcomePage({ account: req.account, next, lang }));
  });

  // 12. Rota de Indicação com Cookie Antifraude (/divulgar?ref={snowflake})
  router.get(['/divulgar', '/invite-ref'], (req, res) => {
    const ref = req.query.ref;
    if (ref && typeof ref === 'string' && /^\d{17,20}$/.test(ref.trim())) {
      res.setHeader('Set-Cookie', `pyxie_referrer=${encodeURIComponent(ref.trim())}; Path=/; Max-Age=2592000; SameSite=Lax`);
    }
    const redirectUrl = safeRedirect(req.query.redirect, '/parcerias');
    return res.redirect(redirectUrl);
  });

  return router;
}

module.exports = {
  createHyperfokusRouter,
};

