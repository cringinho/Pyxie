/**
 * Processamento de imagens local exclusivo com `sharp` + SVG (2 vCPUs friendly).
 * Zero @napi-rs/canvas, zero Puppeteer/Playwright/Chromium.
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const sharp = require('sharp');
const { fetchImageSafely } = require('../utils/safeImageFetch');

async function defaultExtractShopeeMeta(affiliateUrl) {
  try {
    const { extractShopeeMetadata } = require('../services/shopeeManager');
    return await extractShopeeMetadata(affiliateUrl);
  } catch (_) {
    return null;
  }
}

function getMediaDir() {
  if (process.env.ACHADINHOS_MEDIA_DIR) {
    return path.resolve(process.env.ACHADINHOS_MEDIA_DIR);
  }
  return path.join(__dirname, '..', '..', 'public', 'media', 'achadinhos');
}

function ensureMediaDir() {
  const dir = getMediaDir();
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function writeBufferAtomic(filePath, buffer) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, buffer);
  fs.renameSync(tmp, filePath);
}

function escapeXml(str = '') {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatPriceBr(val) {
  const n = Number(val || 0);
  return `R$ ${n.toFixed(2).replace('.', ',')}`;
}

function wrapTextLines(text = '', maxCharsPerLine = 26, maxLines = 2) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const w of words) {
    if ((current ? `${current} ${w}` : w).length <= maxCharsPerLine) {
      current = current ? `${current} ${w}` : w;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length + 2) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, Math.max(4, maxCharsPerLine - 1))}…`;
  }
  return lines;
}

async function createFallbackSourceBuffer(title = 'Achado da Pyxie', category = 'Curadoria Shopee') {
  const svg = `
  <svg width="900" height="900" viewBox="0 0 900 900" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#141416"/>
        <stop offset="55%" stop-color="#1D122C"/>
        <stop offset="100%" stop-color="#280D24"/>
      </linearGradient>
    </defs>
    <rect width="900" height="900" fill="url(#bg)"/>
    <circle cx="220" cy="220" r="190" fill="#8B5CF6" fill-opacity="0.18"/>
    <circle cx="710" cy="680" r="220" fill="#E60067" fill-opacity="0.20"/>
    <rect x="90" y="90" width="720" height="720" rx="48" fill="#1A1A22" fill-opacity="0.72" stroke="#8B5CF6" stroke-opacity="0.45" stroke-width="4"/>
    <text x="450" y="390" text-anchor="middle" fill="#E60067" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="34">${escapeXml(category.toUpperCase().slice(0, 28))}</text>
    <text x="450" y="470" text-anchor="middle" fill="#F8FAFC" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="44">${escapeXml(title.slice(0, 24))}</text>
    <text x="450" y="545" text-anchor="middle" fill="#A78BFA" font-family="DejaVu Sans, Arial, sans-serif" font-size="28">Achadinhos da Pyxie</text>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

function expandImageCandidates(rawUrl) {
  const url = String(rawUrl || '').trim();
  if (!/^https?:\/\//i.test(url)) return [];
  const list = [url];
  const cfMatch = url.match(/^https?:\/\/cf\.shopee\.com\.br\/file\/(.+)$/i);
  if (cfMatch && cfMatch[1]) {
    list.push(`https://down-br.img.susercontent.com/file/${cfMatch[1]}`);
  }
  return list;
}

async function tryFetchRasterBuffer(url, { fetchBufferImpl = null } = {}) {
  if (!url) return null;
  if (typeof fetchBufferImpl === 'function') {
    try {
      const buf = await fetchBufferImpl(url);
      if (Buffer.isBuffer(buf) && buf.length > 0) {
        const meta = await sharp(buf).metadata();
        if (meta && meta.width && meta.height) return buf;
      }
    } catch (_) {}
    return null;
  }
  if (/^https?:\/\//i.test(String(url).trim())) {
    try {
      const res = await fetchImageSafely(url, {
        timeoutMs: 8000,
        maxBytes: 8 * 1024 * 1024,
      });
      if (res && Buffer.isBuffer(res.buffer) && res.buffer.length > 0) {
        const meta = await sharp(res.buffer).metadata();
        if (meta && meta.width && meta.height) return res.buffer;
      }
    } catch (_) {}
  }
  return null;
}

async function resolveRealProductImages({
  imageUrl = '',
  affiliateUrl = '',
  galleryUrls = [],
  fetchBufferImpl = null,
  extractShopeeMetaImpl = null,
} = {}) {
  const tried = new Set();
  let primaryBuffer = null;
  let resolvedImageUrl = '';

  const primaryCandidates = expandImageCandidates(imageUrl);
  for (const cand of primaryCandidates) {
    if (tried.has(cand)) continue;
    tried.add(cand);
    const buf = await tryFetchRasterBuffer(cand, { fetchBufferImpl });
    if (buf) {
      primaryBuffer = buf;
      resolvedImageUrl = cand;
      break;
    }
  }

  if (!primaryBuffer && affiliateUrl) {
    const extractor = typeof extractShopeeMetaImpl === 'function' ? extractShopeeMetaImpl : defaultExtractShopeeMeta;
    try {
      const meta = await extractor(affiliateUrl);
      if (meta && meta.image) {
        for (const cand of expandImageCandidates(meta.image)) {
          if (tried.has(cand)) continue;
          tried.add(cand);
          const buf = await tryFetchRasterBuffer(cand, { fetchBufferImpl });
          if (buf) {
            primaryBuffer = buf;
            resolvedImageUrl = cand;
            break;
          }
        }
      }
    } catch (_) {}
  }

  const extraBuffers = [];
  for (const rawGal of Array.isArray(galleryUrls) ? galleryUrls.slice(0, 6) : []) {
    if (extraBuffers.length >= 4) break;
    for (const cand of expandImageCandidates(rawGal)) {
      if (tried.has(cand)) continue;
      tried.add(cand);
      const buf = await tryFetchRasterBuffer(cand, { fetchBufferImpl });
      if (buf) {
        if (!primaryBuffer) {
          primaryBuffer = buf;
          resolvedImageUrl = cand;
        } else {
          extraBuffers.push(buf);
        }
        break;
      }
    }
  }

  return { primaryBuffer, resolvedImageUrl, extraBuffers };
}

async function fetchImageBuffer(imageUrl, { fetchBufferImpl = null, title = '', category = '' } = {}) {
  for (const cand of expandImageCandidates(imageUrl)) {
    const buf = await tryFetchRasterBuffer(cand, { fetchBufferImpl });
    if (buf) return buf;
  }
  return createFallbackSourceBuffer(title, category);
}

/**
 * Compõe capa 1200x675 limpa (Google Discover >= 1200px) sem textos/selos promocionais
 * queimados na imagem e sem esticar fotos quadradas/pequenas.
 */
async function buildDiscoverCoverBuffer(sourceBuffer) {
  const meta = await sharp(sourceBuffer).metadata();
  const srcW = meta.width || 0;
  const srcH = meta.height || 0;

  let baseBuffer;
  if (srcW >= 1200 && srcH >= 675 && srcW >= srcH) {
    baseBuffer = await sharp(sourceBuffer)
      .resize(1200, 675, { fit: 'cover', position: 'attention' })
      .toBuffer();
  } else {
    const blurredBg = await sharp(sourceBuffer)
      .resize(1200, 675, { fit: 'cover', position: 'center' })
      .blur(32)
      .modulate({ brightness: 0.48, saturation: 1.12 })
      .toBuffer();

    const foreground = await sharp(sourceBuffer)
      .resize(780, 585, {
        fit: 'contain',
        background: { r: 20, g: 20, b: 22, alpha: 0 },
      })
      .png()
      .toBuffer();

    const frameSvg = `
    <svg width="1200" height="675" viewBox="0 0 1200 675" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="g1" cx="0.2" cy="0.2" r="0.6">
          <stop offset="0%" stop-color="#8B5CF6" stop-opacity="0.22"/>
          <stop offset="100%" stop-color="#141416" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="g2" cx="0.85" cy="0.85" r="0.6">
          <stop offset="0%" stop-color="#E60067" stop-opacity="0.20"/>
          <stop offset="100%" stop-color="#141416" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="1200" height="675" fill="#141416" fill-opacity="0.38"/>
      <rect width="1200" height="675" fill="url(#g1)"/>
      <rect width="1200" height="675" fill="url(#g2)"/>
      <rect x="200" y="36" width="800" height="603" rx="28" fill="#141416" fill-opacity="0.65" stroke="#8B5CF6" stroke-opacity="0.35" stroke-width="2"/>
    </svg>`;

    baseBuffer = await sharp(blurredBg)
      .composite([
        { input: Buffer.from(frameSvg), top: 0, left: 0 },
        { input: foreground, gravity: 'center' },
      ])
      .toBuffer();
  }

  return sharp(baseBuffer).webp({ quality: 88 }).toBuffer();
}

async function buildOgCardBuffer(coverBuffer, meta = {}) {
  const titleLines = wrapTextLines(meta.seoTitle || meta.name || 'Achadinho selecionado', 26, 3);
  const priceText = formatPriceBr(meta.currentPrice || 0);
  const discount = Number(meta.discountPercent || 0);
  const categoryText = String(meta.category || 'Achadinhos da Pyxie').toUpperCase().slice(0, 26);

  const productThumb = await sharp(coverBuffer)
    .resize(520, 460, { fit: 'cover', position: 'center' })
    .png()
    .toBuffer();

  const overlaySvg = `
  <svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="ogBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#141416"/>
        <stop offset="60%" stop-color="#1C122B"/>
        <stop offset="100%" stop-color="#2B0E25"/>
      </linearGradient>
    </defs>
    <rect width="1200" height="630" fill="url(#ogBg)"/>
    <rect x="28" y="28" width="1144" height="574" rx="30" fill="none" stroke="#8B5CF6" stroke-opacity="0.45" stroke-width="3"/>
    <rect x="64" y="64" width="320" height="42" rx="21" fill="#8B5CF6" fill-opacity="0.22" stroke="#8B5CF6" stroke-width="1.5"/>
    <text x="224" y="92" text-anchor="middle" fill="#DDD6FE" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="18">${escapeXml(categoryText)}</text>
    ${titleLines
      .map(
        (line, i) =>
          `<text x="64" y="${175 + i * 56}" fill="#F8FAFC" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="42">${escapeXml(line)}</text>`
      )
      .join('')}
    <rect x="64" y="410" width="240" height="66" rx="18" fill="#E60067"/>
    <text x="184" y="453" text-anchor="middle" fill="#FFFFFF" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="30">${escapeXml(priceText)}</text>
    ${discount >= 10 ? `
    <rect x="322" y="410" width="170" height="66" rx="18" fill="#1F1F29" stroke="#E60067" stroke-width="2"/>
    <text x="407" y="453" text-anchor="middle" fill="#FDA4AF" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="26">-${Math.round(discount)}% OFF</text>
    ` : ''}
    <text x="64" y="555" fill="#94A3B8" font-family="DejaVu Sans, Arial, sans-serif" font-size="22">pyxie.com.br/achadinhos • Análise prática e verificação ativa</text>
  </svg>`;

  return sharp(Buffer.from(overlaySvg))
    .composite([{ input: productThumb, top: 85, left: 620 }])
    .webp({ quality: 86 })
    .toBuffer();
}

async function processProductImages(slug, imageUrl, meta = {}, opts = {}) {
  const mediaDir = opts.mediaDir ? path.resolve(opts.mediaDir) : ensureMediaDir();
  fs.mkdirSync(mediaDir, { recursive: true });

  const { primaryBuffer, resolvedImageUrl, extraBuffers } = await resolveRealProductImages({
    imageUrl,
    affiliateUrl: opts.affiliateUrl || meta.affiliateUrl || '',
    galleryUrls: opts.galleryUrls || meta.galleryUrls || [],
    fetchBufferImpl: opts.fetchBufferImpl,
    extractShopeeMetaImpl: opts.extractShopeeMetaImpl,
  });

  if (!primaryBuffer) {
    if (opts.allowFallback) {
      const fb = await createFallbackSourceBuffer(meta.name || meta.seoTitle || slug, meta.category || 'Achadinhos');
      return persistBuffers(slug, fb, [], resolvedImageUrl || imageUrl, meta, mediaDir);
    }
    const err = new Error('Não foi possível obter imagem real do produto (imagem original indisponível ou bloqueada).');
    err.code = 'IMAGE_UNAVAILABLE';
    throw err;
  }

  return persistBuffers(slug, primaryBuffer, extraBuffers, resolvedImageUrl || imageUrl, meta, mediaDir);
}

async function persistBuffers(slug, sourceBuffer, extraBuffers, resolvedImageUrl, meta, mediaDir) {
  const coverBuf = await buildDiscoverCoverBuffer(sourceBuffer);
  const thumbBuf = await sharp(coverBuf)
    .resize(480, 270, { fit: 'cover', position: 'center' })
    .webp({ quality: 84 })
    .toBuffer();
  const ogBuf = await buildOgCardBuffer(coverBuf, meta);

  const coverName = `${slug}-cover.webp`;
  const thumbName = `${slug}-thumb.webp`;
  const ogName = `${slug}-og.webp`;

  writeBufferAtomic(path.join(mediaDir, coverName), coverBuf);
  writeBufferAtomic(path.join(mediaDir, thumbName), thumbBuf);
  writeBufferAtomic(path.join(mediaDir, ogName), ogBuf);

  const galleryPaths = [];
  for (let i = 0; i < extraBuffers.length; i += 1) {
    const galBuf = await sharp(extraBuffers[i])
      .resize(1000, 750, { fit: 'contain', background: { r: 20, g: 20, b: 22, alpha: 1 } })
      .webp({ quality: 84 })
      .toBuffer();
    const galName = `${slug}-gal-${i + 1}.webp`;
    writeBufferAtomic(path.join(mediaDir, galName), galBuf);
    galleryPaths.push(`/media/achadinhos/${galName}`);
  }

  return {
    coverPath: `/media/achadinhos/${coverName}`,
    thumbPath: `/media/achadinhos/${thumbName}`,
    ogPath: `/media/achadinhos/${ogName}`,
    galleryPaths,
    resolvedImageUrl,
  };
}

function buildShortPinHeadline(post) {
  const raw = String(post.editorialTitleH1 || post.name || 'Achado Shopee')
    .replace(/[:|–—]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return raw.slice(0, 6).join(' ');
}

/**
 * Gera imagem vertical 2:3 (1000x1500) única por UUID para Pinterest RSS Anti-Shadowban.
 */
async function generatePinterestPinImage(post, pinUuid, opts = {}) {
  const mediaDir = opts.mediaDir ? path.resolve(opts.mediaDir) : ensureMediaDir();
  fs.mkdirSync(mediaDir, { recursive: true });

  const uuid8 = String(pinUuid || crypto.randomUUID()).replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'pin00001';
  const hashByte = crypto.createHash('sha1').update(String(pinUuid)).digest()[0];
  const accentShift = hashByte % 2 === 0 ? '#8B5CF6' : '#A855F7';
  const secondaryShift = hashByte % 3 === 0 ? '#F43F5E' : '#E60067';

  let productBuffer = null;
  if (post.coverPath) {
    const localCandidate = path.join(mediaDir, path.basename(post.coverPath));
    if (fs.existsSync(localCandidate)) {
      productBuffer = fs.readFileSync(localCandidate);
    }
  }
  if (!productBuffer) {
    productBuffer = await fetchImageBuffer(post.sourceImageUrl || '', {
      fetchBufferImpl: opts.fetchBufferImpl,
      title: post.name,
      category: post.category,
    });
  }

  const resizedPhoto = await sharp(productBuffer)
    .resize(840, 740, { fit: 'cover', position: 'center' })
    .png()
    .toBuffer();

  const headline = buildShortPinHeadline(post);
  const headLines = wrapTextLines(headline, 20, 2);
  const priceText = formatPriceBr(post.currentPrice || 0);
  const discount = Number(post.discountPercent || 0);
  const badgeLabel =
    discount >= 15
      ? `-${Math.round(discount)}% OFF • ${priceText}`
      : Number(post.currentPrice) <= 20
        ? `ACHADO ATÉ R$ 20 • ${priceText}`
        : `OFERTA CURADA • ${priceText}`;

  const pinSvg = `
  <svg width="1000" height="1500" viewBox="0 0 1000 1500" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="pinBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#141416"/>
        <stop offset="55%" stop-color="#1F1230"/>
        <stop offset="100%" stop-color="#290D23"/>
      </linearGradient>
    </defs>
    <rect width="1000" height="1500" fill="url(#pinBg)"/>
    <circle cx="${140 + (hashByte % 90)}" cy="180" r="240" fill="${accentShift}" fill-opacity="0.22"/>
    <circle cx="${860 - (hashByte % 80)}" cy="1320" r="260" fill="${secondaryShift}" fill-opacity="0.22"/>
    <rect x="40" y="40" width="920" height="1420" rx="40" fill="none" stroke="${accentShift}" stroke-opacity="0.45" stroke-width="4"/>

    <rect x="190" y="88" width="620" height="60" rx="30" fill="${secondaryShift}"/>
    <text x="500" y="127" text-anchor="middle" fill="#FFFFFF" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="27">${escapeXml(badgeLabel)}</text>

    ${headLines
      .map(
        (line, idx) =>
          `<text x="500" y="${238 + idx * 66}" text-anchor="middle" fill="#F8FAFC" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="52">${escapeXml(line)}</text>`
      )
      .join('')}

    <rect x="74" y="370" width="852" height="752" rx="32" fill="#18181F" stroke="${accentShift}" stroke-opacity="0.5" stroke-width="3"/>

    <text x="500" y="1195" text-anchor="middle" fill="#CBD5E1" font-family="DejaVu Sans, Arial, sans-serif" font-size="28">${escapeXml(String(post.category || 'Achadinhos da Pyxie').slice(0, 32))}</text>

    <rect x="180" y="1250" width="640" height="96" rx="48" fill="${secondaryShift}"/>
    <text x="500" y="1310" text-anchor="middle" fill="#FFFFFF" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="36">Ver oferta -&gt;</text>

    <text x="500" y="1415" text-anchor="middle" fill="#94A3B8" font-family="DejaVu Sans, Arial, sans-serif" font-size="21">pyxie.com.br/achadinhos • #afiliado • ${escapeXml(uuid8)}</text>
    <rect x="998" y="1498" width="2" height="2" fill="#${hashByte.toString(16).padStart(2, '0')}1416"/>
  </svg>`;

  const fileName = `${post.slug}-pin-${uuid8}.jpg`;
  const filePath = path.join(mediaDir, fileName);
  const outBuf = await sharp(Buffer.from(pinSvg))
    .composite([{ input: resizedPhoto, top: 376, left: 80 }])
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer();

  writeBufferAtomic(filePath, outBuf);
  return `/media/achadinhos/${fileName}`;
}

const PORTAL_PIN_FILENAME = 'achadinhos-portal-pin.jpg';

/**
 * Garante o Pin vertical 2:3 (1000x1500 JPEG) oficial do portal para quando ainda
 * não houver produtos publicados no catálogo (destrava cadastro no Pinterest Business).
 */
async function ensurePortalPinImage(opts = {}) {
  const mediaDir = opts.mediaDir ? path.resolve(opts.mediaDir) : ensureMediaDir();
  fs.mkdirSync(mediaDir, { recursive: true });
  const filePath = path.join(mediaDir, PORTAL_PIN_FILENAME);
  if (fs.existsSync(filePath) && fs.statSync(filePath).size > 5000) {
    return `/media/achadinhos/${PORTAL_PIN_FILENAME}`;
  }

  const portalSvg = `
  <svg width="1000" height="1500" viewBox="0 0 1000 1500" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="portalPinBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#141416"/>
        <stop offset="55%" stop-color="#1F1230"/>
        <stop offset="100%" stop-color="#290D23"/>
      </linearGradient>
    </defs>
    <rect width="1000" height="1500" fill="url(#portalPinBg)"/>
    <circle cx="190" cy="210" r="260" fill="#8B5CF6" fill-opacity="0.24"/>
    <circle cx="830" cy="1280" r="280" fill="#E60067" fill-opacity="0.24"/>
    <rect x="44" y="44" width="912" height="1412" rx="42" fill="none" stroke="#8B5CF6" stroke-opacity="0.5" stroke-width="4"/>

    <rect x="190" y="110" width="620" height="64" rx="32" fill="#E60067"/>
    <text x="500" y="151" text-anchor="middle" fill="#FFFFFF" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="28">CURADORIA SHOPEE VERIFICADA</text>

    <text x="500" y="290" text-anchor="middle" fill="#F8FAFC" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="64">Achadinhos da Pyxie</text>
    <text x="500" y="365" text-anchor="middle" fill="#C4B5FD" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="36">Reviews Práticos &amp; Ofertas Reais</text>

    <rect x="90" y="450" width="820" height="680" rx="36" fill="#1B1B23" stroke="#8B5CF6" stroke-opacity="0.45" stroke-width="3"/>
    <rect x="140" y="515" width="720" height="126" rx="24" fill="#23232F" stroke="#E60067" stroke-opacity="0.45" stroke-width="2"/>
    <text x="500" y="572" text-anchor="middle" fill="#F472B6" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="32">Prós, Contras &amp; Comparativos</text>
    <text x="500" y="615" text-anchor="middle" fill="#CBD5E1" font-family="DejaVu Sans, Arial, sans-serif" font-size="24">Análise objetiva antes de você comprar</text>

    <rect x="140" y="685" width="720" height="126" rx="24" fill="#23232F" stroke="#8B5CF6" stroke-opacity="0.45" stroke-width="2"/>
    <text x="500" y="742" text-anchor="middle" fill="#DDD6FE" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="32">Achados Abaixo de R$ 20</text>
    <text x="500" y="785" text-anchor="middle" fill="#CBD5E1" font-family="DejaVu Sans, Arial, sans-serif" font-size="24">Seleção diária de utilidades com desconto real</text>

    <rect x="140" y="855" width="720" height="126" rx="24" fill="#23232F" stroke="#10B981" stroke-opacity="0.45" stroke-width="2"/>
    <text x="500" y="912" text-anchor="middle" fill="#6EE7B7" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="32">Links Monitorados 24/7</text>
    <text x="500" y="955" text-anchor="middle" fill="#CBD5E1" font-family="DejaVu Sans, Arial, sans-serif" font-size="24">Sem páginas quebradas ou ofertas expiradas</text>

    <rect x="180" y="1220" width="640" height="100" rx="50" fill="#E60067"/>
    <text x="500" y="1282" text-anchor="middle" fill="#FFFFFF" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="36">Ver ofertas -&gt;</text>

    <text x="500" y="1395" text-anchor="middle" fill="#94A3B8" font-family="DejaVu Sans, Arial, sans-serif" font-size="22">pyxie.com.br/achadinhos • #afiliado</text>
  </svg>`;

  const buf = await sharp(Buffer.from(portalSvg))
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer();
  writeBufferAtomic(filePath, buf);
  return `/media/achadinhos/${PORTAL_PIN_FILENAME}`;
}

module.exports = {
  PORTAL_PIN_FILENAME,
  getMediaDir,
  ensureMediaDir,
  processProductImages,
  generatePinterestPinImage,
  ensurePortalPinImage,
  buildShortPinHeadline,
  resolveRealProductImages,
};
