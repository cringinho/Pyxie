/**
 * Validação determinística do webhook de publicação dos Achadinhos:
 * - Links Shopee + padrão de afiliado opcional
 * - Gate Anti-AI Slop & Qualidade mínima
 * - Verificação oEmbed gratuita de vídeo relacionado (YouTube / TikTok)
 */

const ALLOWED_SHOPEE_HOSTS = ['s.shopee.com.br', 'shope.ee', 'shopee.com.br', 'www.shopee.com.br'];

const AI_CLICHES = [
  /no\s+cen[aá]rio\s+atual[,:]?\s*/gi,
  /vale\s+ressaltar(?:\s+que)?[,:]?\s*/gi,
  /[eé]\s+fundamental\s+destacar(?:\s+que)?[,:]?\s*/gi,
  /mergulhe\s+no\s+universo(?:\s+d[eao]s?)?\s*/gi,
  /em\s+suma[,:]?\s*/gi,
  /em\s+conclus[aã]o[,:]?\s*/gi,
];

const STOPWORDS = new Set([
  'para', 'com', 'sem', 'por', 'uma', 'uns', 'umas', 'dos', 'das', 'nos', 'nas',
  'que', 'como', 'mais', 'menos', 'muito', 'muita', 'sobre', 'entre', 'isso', 'este',
  'esta', 'esse', 'essa', 'aqui', 'voce', 'review', 'unboxing', 'shopee', 'teste',
  'testando', 'vale', 'pena', 'comprar', 'barato', 'melhor', 'video', 'shorts', 'the',
  'and', 'for', 'with', 'from', 'your', 'this', 'that',
]);

function normalizeText(value = '') {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function slugify(input = '', maxLen = 80) {
  const clean = normalizeText(input)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen)
    .replace(/-+$/g, '');
  return clean || 'achado-shopee';
}

function stripAiCliches(text = '') {
  let out = String(text || '');
  for (const rx of AI_CLICHES) {
    out = out.replace(rx, '');
  }
  return out
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function validateShopeeUrl(rawUrl, { pattern = process.env.SHOPEE_AFFILIATE_TAG_PATTERN } = {}) {
  const value = String(rawUrl || '').trim();
  if (!value) return { ok: false, reason: 'URL de afiliado ausente.' };
  let parsed;
  try {
    parsed = new URL(value);
  } catch (_) {
    return { ok: false, reason: 'URL de afiliado malformada.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, reason: 'URL de afiliado deve usar HTTPS.' };
  }
  const host = parsed.hostname.toLowerCase();
  const hostValid = ALLOWED_SHOPEE_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
  if (!hostValid) {
    return { ok: false, reason: `Domínio não permitido (${host}); use s.shopee.com.br, shope.ee ou shopee.com.br.` };
  }
  if (pattern && String(pattern).trim()) {
    try {
      const rx = new RegExp(String(pattern).trim(), 'i');
      if (!rx.test(value)) {
        return { ok: false, reason: 'URL de afiliado não corresponde a SHOPEE_AFFILIATE_TAG_PATTERN.' };
      }
    } catch (_) {
      // Regex inválida no ambiente não deve quebrar domínio validado
    }
  }
  return { ok: true, url: value };
}

function validateWebhookPayload(payload) {
  const errors = [];
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { valid: false, errors: ['Payload JSON inválido.'], sanitized: null };
  }

  const action = payload.action === 'optimize' ? 'optimize' : 'publish';
  const replacesBrokenSlug = payload.replacesBrokenSlug ? slugify(payload.replacesBrokenSlug) : null;

  const product = payload.product || {};
  const seo = payload.seo || {};
  const content = payload.content || {};
  const comparison = Array.isArray(payload.comparison) ? payload.comparison : [];

  const productName = String(product.name || '').trim();
  if (productName.length < 3) errors.push('product.name obrigatório.');

  const category = String(product.category || 'Casa & Organização').trim();
  const categorySlug = slugify(category, 48);

  const currentPrice = Number(product.currentPrice);
  if (!Number.isFinite(currentPrice) || currentPrice <= 0) {
    errors.push('product.currentPrice deve ser um número positivo.');
  }

  const mainUrlCheck = validateShopeeUrl(product.affiliateUrl);
  if (!mainUrlCheck.ok) {
    errors.push(`product.affiliateUrl inválida: ${mainUrlCheck.reason}`);
  }

  const cleanComparisons = [];
  comparison.forEach((item, idx) => {
    if (!item || typeof item !== 'object') {
      errors.push(`comparison[${idx}] inválido.`);
      return;
    }
    const cmpUrlCheck = validateShopeeUrl(item.affiliateUrl);
    if (!cmpUrlCheck.ok) {
      errors.push(`comparison[${idx}].affiliateUrl inválida: ${cmpUrlCheck.reason}`);
      return;
    }
    if (!String(item.name || '').trim()) {
      errors.push(`comparison[${idx}].name obrigatório.`);
      return;
    }
    cleanComparisons.push({
      name: String(item.name).trim().slice(0, 140),
      price: Number.isFinite(Number(item.price)) ? Number(item.price) : 0,
      highlight: String(item.highlight || '').trim().slice(0, 200),
      drawback: String(item.drawback || '').trim().slice(0, 200),
      affiliateUrl: cmpUrlCheck.url,
    });
  });

  const editorialTitleH1 = String(seo.editorialTitleH1 || '').trim();
  if (editorialTitleH1.length < 8) errors.push('seo.editorialTitleH1 obrigatório (>= 8 caracteres).');

  const seoTitle = String(seo.seoTitle || '').trim();
  if (!seoTitle) errors.push('seo.seoTitle obrigatório.');
  else if (seoTitle.length > 65) errors.push(`seo.seoTitle excede 65 caracteres (${seoTitle.length}).`);

  const metaDescription = String(seo.metaDescription || '').trim();
  if (!metaDescription) errors.push('seo.metaDescription obrigatório.');
  else if (metaDescription.length > 160) errors.push(`seo.metaDescription excede 160 caracteres (${metaDescription.length}).`);

  const slug = slugify(seo.slug || editorialTitleH1 || productName, 90);
  if (!slug || slug.length < 3) errors.push('seo.slug inválido.');

  const hookIntro = stripAiCliches(content.hookIntro || '');
  if (!hookIntro || hookIntro.length < 30) {
    errors.push('content.hookIntro obrigatório (>= 30 caracteres úteis).');
  }

  const technicalAnalysisMarkdown = stripAiCliches(content.technicalAnalysisMarkdown || '');
  if (technicalAnalysisMarkdown.length < 600) {
    errors.push(`content.technicalAnalysisMarkdown deve ter >= 600 caracteres após remoção de clichês (atual: ${technicalAnalysisMarkdown.length}).`);
  }

  const pros = Array.isArray(content.pros)
    ? content.pros.map((x) => stripAiCliches(String(x || ''))).filter(Boolean)
    : [];
  if (pros.length < 2) errors.push('content.pros exige pelo menos 2 pontos positivos reais.');

  const cons = Array.isArray(content.cons)
    ? content.cons.map((x) => stripAiCliches(String(x || ''))).filter(Boolean)
    : [];
  if (cons.length < 2) errors.push('content.cons exige pelo menos 2 pontos negativos/limitações reais.');

  const faq = Array.isArray(content.faq)
    ? content.faq
        .filter((f) => f && typeof f === 'object')
        .map((f) => ({
          question: stripAiCliches(String(f.question || '')),
          answer: stripAiCliches(String(f.answer || '')),
        }))
        .filter((f) => f.question && f.answer)
    : [];
  if (faq.length < 2) {
    errors.push('content.faq exige pelo menos 2 perguntas e respostas.');
  } else if (faq.some((f) => !f.question.endsWith('?'))) {
    errors.push('Todas as perguntas em content.faq devem terminar com "?".');
  }

  const verdict = stripAiCliches(content.verdict || '');
  const whoShouldBuy = stripAiCliches(content.whoShouldBuy || '');
  const whoShouldSkip = stripAiCliches(content.whoShouldSkip || '');

  if (errors.length > 0) {
    return { valid: false, errors, sanitized: null };
  }

  const originalPrice = Number(product.originalPrice);
  const discountPercent = Number(product.discountPercent);
  const resolvedOriginal = Number.isFinite(originalPrice) && originalPrice >= currentPrice ? originalPrice : currentPrice;
  const computedDiscount =
    Number.isFinite(discountPercent) && discountPercent >= 0
      ? Math.min(99, Math.round(discountPercent))
      : resolvedOriginal > currentPrice
        ? Math.round(((resolvedOriginal - currentPrice) / resolvedOriginal) * 100)
        : 0;

  const galleryUrls = Array.isArray(product.galleryUrls)
    ? product.galleryUrls
        .map((u) => String(u || '').trim())
        .filter((u) => /^https:\/\//i.test(u))
        .slice(0, 6)
    : [];

  return {
    valid: true,
    errors: [],
    sanitized: {
      action,
      replacesBrokenSlug,
      product: {
        name: productName,
        brand: String(product.brand || '').trim(),
        category,
        categorySlug,
        tags: Array.isArray(product.tags) ? product.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 12) : [],
        currentPrice,
        originalPrice: resolvedOriginal,
        discountPercent: computedDiscount,
        isPromo: Boolean(product.isPromo || computedDiscount >= 20),
        affiliateUrl: mainUrlCheck.url,
        imageUrl: String(product.imageUrl || '').trim(),
        galleryUrls,
        seasonalEvent: String(product.seasonalEvent || '').trim(),
      },
      comparison: cleanComparisons,
      seo: {
        editorialTitleH1,
        seoTitle,
        slug,
        metaDescription,
        primaryKeyword: String(seo.primaryKeyword || '').trim(),
        lsiKeywords: Array.isArray(seo.lsiKeywords) ? seo.lsiKeywords.map((k) => String(k).trim()).filter(Boolean).slice(0, 15) : [],
      },
      content: {
        hookIntro,
        technicalAnalysisMarkdown,
        pros,
        cons,
        whoShouldBuy,
        whoShouldSkip,
        faq,
        verdict,
      },
      relatedVideo: payload.relatedVideo && typeof payload.relatedVideo === 'object' ? payload.relatedVideo : null,
    },
  };
}

function extractYouTubeVideoId(rawUrl = '') {
  try {
    const u = new URL(String(rawUrl).trim());
    const host = u.hostname.toLowerCase();
    if (host === 'youtu.be' || host.endsWith('.youtu.be')) {
      const id = u.pathname.replace(/^\/+/, '').split('/')[0];
      return /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : null;
    }
    if (host.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'shorts' || parts[0] === 'embed') && /^[a-zA-Z0-9_-]{6,20}$/.test(parts[1] || '')) {
        return parts[1];
      }
    }
  } catch (_) {}
  return null;
}

function significantTokens(text = '') {
  return new Set(
    normalizeText(text)
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !STOPWORDS.has(t))
  );
}

async function validateRelatedVideo(relatedVideo, product, { fetchImpl = global.fetch, timeoutMs = 6000 } = {}) {
  if (!relatedVideo || !relatedVideo.url || typeof fetchImpl !== 'function') {
    return { videoAccepted: false, videoData: null };
  }

  let parsed;
  try {
    parsed = new URL(String(relatedVideo.url).trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { videoAccepted: false, videoData: null };
    }
  } catch (_) {
    return { videoAccepted: false, videoData: null };
  }

  const host = parsed.hostname.toLowerCase();
  const isYoutube = host.includes('youtube.com') || host.includes('youtu.be');
  const isTiktok = host.includes('tiktok.com');
  if (!isYoutube && !isTiktok) {
    return { videoAccepted: false, videoData: null };
  }

  const youtubeId = isYoutube ? extractYouTubeVideoId(parsed.toString()) : null;
  if (isYoutube && !youtubeId) {
    return { videoAccepted: false, videoData: null };
  }

  const oembedUrl = isYoutube
    ? `https://www.youtube.com/oembed?url=${encodeURIComponent(parsed.toString())}&format=json`
    : `https://www.tiktok.com/oembed?url=${encodeURIComponent(parsed.toString())}`;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const res = await fetchImpl(oembedUrl, {
      method: 'GET',
      headers: { Accept: 'application/json', 'User-Agent': 'Pyxie-Achadinhos/1.0' },
      signal: controller ? controller.signal : undefined,
    });
    if (!res || !res.ok) {
      return { videoAccepted: false, videoData: null };
    }
    const meta = await res.json();
    const videoTitle = String(meta?.title || '').trim();
    if (!videoTitle) {
      return { videoAccepted: false, videoData: null };
    }

    const productTokens = significantTokens(`${product?.name || ''} ${product?.brand || ''}`);
    const titleTokens = significantTokens(videoTitle);
    let matches = 0;
    for (const tk of productTokens) {
      if (titleTokens.has(tk)) matches += 1;
    }

    if (matches < 1) {
      return { videoAccepted: false, videoData: null };
    }

    return {
      videoAccepted: true,
      videoData: {
        platform: isYoutube ? 'youtube' : 'tiktok',
        url: parsed.toString(),
        embedUrl: isYoutube ? `https://www.youtube-nocookie.com/embed/${youtubeId}` : null,
        videoId: youtubeId,
        title: videoTitle,
        creatorName: String(meta?.author_name || relatedVideo.creatorName || 'Criador original').trim(),
        reasonMatchesProduct: String(relatedVideo.reasonMatchesProduct || '').trim(),
      },
    };
  } catch (_) {
    return { videoAccepted: false, videoData: null };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

module.exports = {
  normalizeText,
  slugify,
  stripAiCliches,
  validateShopeeUrl,
  validateWebhookPayload,
  extractYouTubeVideoId,
  validateRelatedVideo,
};
