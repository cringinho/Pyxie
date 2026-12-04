const path = require('node:path');
const fs = require('node:fs');
const sharp = require('sharp');
const { createCanvas, GlobalFonts, loadImage } = require('@napi-rs/canvas');

const PUBLIC_DIR = path.join(__dirname, '..', '..', '..', 'public');
const COVERS_REL_PREFIX = '/assets/hyperfokus/covers/';
const COVERS_DIR = path.join(PUBLIC_DIR, 'assets', 'hyperfokus', 'covers');
const COVER_EXTENSIONS = ['.jpg', '.jpeg', '.webp', '.png'];

/**
 * Resolve o caminho absoluto em disco da capa visual local do artigo, se existir.
 * Garante path seguro dentro de public/assets/hyperfokus/covers/.
 */
function resolveLocalCoverPath(article) {
  if (!article) return null;
  const cover = typeof article.coverImage === 'string' ? article.coverImage.trim() : '';
  if (cover.startsWith(COVERS_REL_PREFIX) && !cover.includes('..') && !cover.includes('\\')) {
    const candidate = path.join(PUBLIC_DIR, cover.replace(/^\/+/, ''));
    if (candidate.startsWith(COVERS_DIR) && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  const rawSlug = typeof article.slug === 'string' ? article.slug.trim() : '';
  const safeSlug = rawSlug.replace(/[^a-zA-Z0-9_-]/g, '');
  if (safeSlug && safeSlug === rawSlug) {
    for (const ext of COVER_EXTENSIONS) {
      const candidate = path.join(COVERS_DIR, `${safeSlug}${ext}`);
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return null;
}

/**
 * Retorna a URL relativa pública (ex: /assets/hyperfokus/covers/<slug>.jpg) quando existe capa local.
 */
function resolveLocalCoverUrl(article) {
  const fullPath = resolveLocalCoverPath(article);
  if (!fullPath) return null;
  const rel = path.relative(PUBLIC_DIR, fullPath).replace(/\\/g, '/');
  return `/${rel.replace(/^\/+/, '')}`;
}

async function loadResizedCoverImage(localPath, width, height) {
  const pngBuffer = await sharp(localPath)
    .resize(width, height, { fit: 'cover', position: 'attention' })
    .png({ compressionLevel: 6 })
    .toBuffer();
  return loadImage(pngBuffer);
}

const FONTS_DIR = path.join(__dirname, '..', '..', '..', 'assets', 'fonts');
let fontsReady = false;

function ensureFonts() {
  if (fontsReady) return;
  fontsReady = true;
  const candidates = [
    { file: 'Quicksand-Bold.ttf', family: 'PyxieSans' },
    { file: 'DejaVuSans-Bold.ttf', family: 'PyxieFallback' },
    { file: 'Cinzel-700.ttf', family: 'PyxieSerif' },
  ];
  for (const c of candidates) {
    const full = path.join(FONTS_DIR, c.file);
    if (fs.existsSync(full)) {
      try {
        GlobalFonts.registerFromPath(full, c.family);
      } catch (_) {}
    }
  }
}

const EDITORIAL_PALETTES = [
  {
    name: 'cream',
    bg0: '#FAF4EB',
    bg1: '#F1E5D6',
    glowA: 'rgba(230, 0, 103, 0.14)',
    glowB: 'rgba(139, 92, 246, 0.12)',
    border: '#E60067',
    pillBg: '#E60067',
    pillText: '#FFFFFF',
    kicker: '#7E22CE',
    title: '#1B0B2E',
    sub: '#334155',
    boxBg: '#FFFFFF',
    boxBorder: 'rgba(27, 11, 46, 0.14)',
    ctaA: '#E60067',
    ctaB: '#9333EA',
    ctaText: '#FFFFFF',
    foot: '#475569',
  },
  {
    name: 'indigo',
    bg0: '#0E0A26',
    bg1: '#191046',
    glowA: 'rgba(253, 224, 71, 0.20)',
    glowB: 'rgba(139, 92, 246, 0.24)',
    border: '#FDE047',
    pillBg: '#FDE047',
    pillText: '#0E0A26',
    kicker: '#FDE047',
    title: '#FFFFFF',
    sub: '#E2E8F0',
    boxBg: 'rgba(15, 23, 42, 0.80)',
    boxBorder: 'rgba(253, 224, 71, 0.42)',
    ctaA: '#F59E0B',
    ctaB: '#E60067',
    ctaText: '#FFFFFF',
    foot: '#CBD5E1',
  },
  {
    name: 'sage',
    bg0: '#081D1A',
    bg1: '#0F2E28',
    glowA: 'rgba(110, 231, 183, 0.22)',
    glowB: 'rgba(20, 184, 166, 0.18)',
    border: '#34D399',
    pillBg: '#10B981',
    pillText: '#052E16',
    kicker: '#6EE7B7',
    title: '#FFFFFF',
    sub: '#D1FAE5',
    boxBg: 'rgba(6, 36, 30, 0.85)',
    boxBorder: 'rgba(110, 231, 183, 0.36)',
    ctaA: '#059669',
    ctaB: '#0D9488',
    ctaText: '#FFFFFF',
    foot: '#A7F3D0',
  },
  {
    name: 'terracotta',
    bg0: '#260D1A',
    bg1: '#3B1124',
    glowA: 'rgba(253, 164, 175, 0.22)',
    glowB: 'rgba(244, 63, 94, 0.22)',
    border: '#FDA4AF',
    pillBg: '#FB7185',
    pillText: '#FFFFFF',
    kicker: '#FDE68A',
    title: '#FFFFFF',
    sub: '#FFE4E6',
    boxBg: 'rgba(30, 10, 20, 0.80)',
    boxBorder: 'rgba(253, 164, 175, 0.36)',
    ctaA: '#E11D48',
    ctaB: '#F97316',
    ctaText: '#FFFFFF',
    foot: '#FECDD3',
  },
  {
    name: 'cobalt',
    bg0: '#09152B',
    bg1: '#10254A',
    glowA: 'rgba(56, 189, 248, 0.24)',
    glowB: 'rgba(99, 102, 241, 0.22)',
    border: '#38BDF8',
    pillBg: '#0EA5E9',
    pillText: '#FFFFFF',
    kicker: '#7DD3FC',
    title: '#FFFFFF',
    sub: '#E0F2FE',
    boxBg: 'rgba(12, 26, 51, 0.84)',
    boxBorder: 'rgba(56, 189, 248, 0.38)',
    ctaA: '#0284C7',
    ctaB: '#7C3AED',
    ctaText: '#FFFFFF',
    foot: '#BAE6FD',
  },
];

function pickPalette(article) {
  const key = String(article?.slug || article?.id || article?.title || 'pyxie');
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = ((hash * 31) + key.charCodeAt(i)) >>> 0;
  }
  return EDITORIAL_PALETTES[hash % EDITORIAL_PALETTES.length];
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapCanvasLines(ctx, text, maxWidth, maxLines = 3) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);

  const usedWords = lines.join(' ').split(/\s+/).length;
  if (lines.length === maxLines && usedWords < words.length) {
    let last = lines[maxLines - 1];
    while (last.length > 4 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    lines[maxLines - 1] = `${last}…`;
  }
  return lines;
}

/**
 * Gera imagem de OpenGraph (1200 x 630 px PNG) com fontes embutidas (funciona em Linux headless).
 */
async function generateOgCard(article) {
  ensureFonts();
  const width = 1200;
  const height = 630;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const pal = pickPalette(article);

  const title = String(article?.seoTitle || article?.title || 'Pyxie Hyperfokus').trim();
  const subtitle = String(article?.metaDescription || '').trim();
  const authorName = article?.authors?.[0]?.globalName || article?.authors?.[0]?.username || 'Pyxie';
  const tag = String(article?.categoryTags?.[0] || 'HIPERFOCO').toUpperCase().slice(0, 22);
  const readingTime = `${Math.max(1, Number(article?.readingTimeMinutes) || 3)} min de leitura`;

  const localCover = resolveLocalCoverPath(article);
  if (localCover) {
    const img = await loadResizedCoverImage(localCover, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const scrim = ctx.createLinearGradient(0, height * 0.18, 0, height);
    scrim.addColorStop(0, 'rgba(8, 4, 16, 0.12)');
    scrim.addColorStop(0.52, 'rgba(8, 4, 16, 0.68)');
    scrim.addColorStop(1, 'rgba(8, 4, 16, 0.96)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);

    ctx.font = '700 20px PyxieSans, PyxieFallback, sans-serif';
    const tagWidth = Math.max(150, Math.ceil(ctx.measureText(tag).width) + 46);
    drawRoundedRect(ctx, 64, 48, tagWidth, 42, 21);
    ctx.fillStyle = '#E60067';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(tag, 64 + tagWidth / 2, 69);

    ctx.textAlign = 'right';
    ctx.font = '700 21px PyxieSans, PyxieFallback, sans-serif';
    ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
    ctx.fillText(readingTime, width - 64, 69);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = '700 50px PyxieSans, PyxieFallback, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    const coverTitleLines = wrapCanvasLines(ctx, title, width - 128, 3);
    let cy = Math.max(240, height - 120 - coverTitleLines.length * 62);
    for (const line of coverTitleLines) {
      ctx.fillText(line, 64, cy);
      cy += 62;
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(64, height - 92);
    ctx.lineTo(width - 64, height - 92);
    ctx.stroke();

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = '700 24px PyxieSans, PyxieFallback, sans-serif';
    ctx.fillStyle = '#F8FAFC';
    ctx.fillText(`Por ${authorName}`, 64, height - 52);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#FF5CA8';
    ctx.fillText('pyxie.com.br/hyperfokus', width - 64, height - 52);

    return canvas.toBuffer('image/png');
  }

  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, pal.bg0);
  bg.addColorStop(1, pal.bg1);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const glow1 = ctx.createRadialGradient(width * 0.85, height * 0.18, 20, width * 0.85, height * 0.18, 420);
  glow1.addColorStop(0, pal.glowA);
  glow1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, width, height);

  const glow2 = ctx.createRadialGradient(width * 0.15, height * 0.85, 20, width * 0.15, height * 0.85, 380);
  glow2.addColorStop(0, pal.glowB);
  glow2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, width, height);

  drawRoundedRect(ctx, 24, 24, width - 48, height - 48, 26);
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.font = '700 20px PyxieSans, PyxieFallback, sans-serif';
  const tagWidth = Math.max(150, Math.ceil(ctx.measureText(tag).width) + 48);
  drawRoundedRect(ctx, 76, 68, tagWidth, 44, 22);
  ctx.fillStyle = pal.pillBg;
  ctx.fill();

  ctx.fillStyle = pal.pillText;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(tag, 76 + tagWidth / 2, 90);

  ctx.textAlign = 'right';
  ctx.font = '700 22px PyxieSans, PyxieFallback, sans-serif';
  ctx.fillStyle = pal.kicker;
  ctx.fillText(readingTime, width - 76, 90);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = '700 54px PyxieSans, PyxieFallback, sans-serif';
  ctx.fillStyle = pal.title;
  const titleLines = wrapCanvasLines(ctx, title, width - 152, 3);
  let cursorY = 154;
  for (const line of titleLines) {
    ctx.fillText(line, 76, cursorY);
    cursorY += 68;
  }

  if (subtitle && cursorY < 415) {
    ctx.font = '700 24px PyxieFallback, PyxieSans, sans-serif';
    ctx.fillStyle = pal.sub;
    const subLines = wrapCanvasLines(ctx, subtitle, width - 152, 2);
    cursorY += 12;
    for (const line of subLines) {
      ctx.fillText(line, 76, cursorY);
      cursorY += 34;
    }
  }

  ctx.strokeStyle = pal.boxBorder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(76, height - 108);
  ctx.lineTo(width - 76, height - 108);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = '700 26px PyxieSans, PyxieFallback, sans-serif';
  ctx.fillStyle = pal.title;
  ctx.fillText(`Por ${authorName}`, 76, height - 64);

  ctx.textAlign = 'right';
  ctx.fillStyle = pal.border;
  ctx.fillText('pyxie.com.br/hyperfokus', width - 76, height - 64);

  return canvas.toBuffer('image/png');
}

/**
 * Gera capa hero 16:9 (1200 x 675 px PNG) otimizada para Google Discover.
 * Regra Discover: ZERO texto sobreposto — serve a capa visual real ou arte abstrata limpa.
 */
async function generateDiscoverHero(article) {
  const width = 1200;
  const height = 675;
  const localCover = resolveLocalCoverPath(article);
  if (localCover) {
    return sharp(localCover)
      .resize(width, height, { fit: 'cover', position: 'attention' })
      .png({ compressionLevel: 8 })
      .toBuffer();
  }

  // Fallback puro para artigos sem capa dedicada: arte editorial abstrata 100% sem texto
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const pal = pickPalette(article);
  const key = String(article?.slug || article?.id || article?.title || 'hyperfokus');
  let seed = 0;
  for (let i = 0; i < key.length; i++) {
    seed = ((seed * 33) + key.charCodeAt(i)) >>> 0;
  }

  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, pal.bg0);
  bg.addColorStop(1, pal.bg1);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const focalX = 0.25 + ((seed % 50) / 100);
  const focalY = 0.28 + (((seed >>> 4) % 44) / 100);
  const glowA = ctx.createRadialGradient(width * focalX, height * focalY, 20, width * focalX, height * focalY, 560);
  glowA.addColorStop(0, pal.glowA);
  glowA.addColorStop(0.55, pal.glowB);
  glowA.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, width, height);

  const glowB = ctx.createRadialGradient(width * (1 - focalX), height * (1 - focalY), 30, width * (1 - focalX), height * (1 - focalY), 460);
  glowB.addColorStop(0, pal.glowB);
  glowB.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 0, width, height);

  // Formas orgânicas e arcos luminosos puramente visuais
  for (let layer = 0; layer < 4; layer++) {
    const waveGrad = ctx.createLinearGradient(0, height * (0.25 + layer * 0.14), width, height);
    waveGrad.addColorStop(0, layer % 2 === 0 ? pal.glowA : pal.glowB);
    waveGrad.addColorStop(1, 'rgba(255,255,255,0.03)');
    ctx.fillStyle = waveGrad;
    ctx.beginPath();
    const baseY = 180 + layer * 105 + ((seed >> (layer * 3)) % 45);
    ctx.moveTo(0, baseY);
    ctx.bezierCurveTo(width * 0.32, baseY - 90 + (layer * 20), width * 0.68, baseY + 95 - (layer * 18), width, baseY - 20);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();
  }

  for (let i = 0; i < 6; i++) {
    const cx = 140 + (((seed + i * 197) % 920));
    const cy = 110 + (((seed + i * 313) % 455));
    const r = 36 + ((seed + i * 53) % 88);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.06)' : pal.glowA;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.stroke();
  }

  return canvas.toBuffer('image/png');
}

/**
 * Gera Pin vertical para o Pinterest (1000 x 1500 px PNG, proporção 2:3)
 * com 5 paletas editoriais rotativas, tipografia gigante e zona segura inferior (228px)
 * para a pílula "Ver mais estatísticas" do Pinterest nunca cobrir o CTA.
 */
async function generatePinterestPin(article) {
  ensureFonts();
  const width = 1000;
  const height = 1500;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const pal = pickPalette(article);

  const title = String(article?.seoTitle || article?.title || 'Pyxie Hyperfokus').trim();
  const excerpt = String(article?.metaDescription || 'Guia direto, visual e acessível na comunidade Pyxie & Cringelândia.').trim();
  const tag = String(article?.categoryTags?.[0] || 'HIPERFOCO').toUpperCase().slice(0, 22);

  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, pal.bg0);
  bg.addColorStop(1, pal.bg1);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const glowTop = ctx.createRadialGradient(width * 0.5, 260, 40, width * 0.5, 260, 560);
  glowTop.addColorStop(0, pal.glowA);
  glowTop.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glowTop;
  ctx.fillRect(0, 0, width, height);

  const glowBot = ctx.createRadialGradient(width * 0.5, 1120, 40, width * 0.5, 1120, 520);
  glowBot.addColorStop(0, pal.glowB);
  glowBot.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glowBot;
  ctx.fillRect(0, 0, width, height);

  // Moldura limpa
  drawRoundedRect(ctx, 32, 32, width - 64, height - 64, 38);
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Tag badge topo
  ctx.font = '700 24px PyxieSans, PyxieFallback, sans-serif';
  const tagWidth = Math.max(190, Math.ceil(ctx.measureText(tag).width) + 60);
  drawRoundedRect(ctx, 76, 86, tagWidth, 54, 27);
  ctx.fillStyle = pal.pillBg;
  ctx.fill();
  ctx.fillStyle = pal.pillText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tag, 76 + tagWidth / 2, 113);

  ctx.textAlign = 'right';
  ctx.font = '700 24px PyxieSans, PyxieFallback, sans-serif';
  ctx.fillStyle = pal.kicker;
  ctx.fillText('Pyxie Hyperfokus', width - 76, 113);

  const localCover = resolveLocalCoverPath(article);
  if (localCover) {
    // Janela hero generosa (888x560) com a ilustração editorial real do artigo + título e CTA seguro em y=1190
    const coverImg = await loadResizedCoverImage(localCover, 888, 560);
    ctx.save();
    drawRoundedRect(ctx, 56, 158, 888, 560, 30);
    ctx.clip();
    ctx.drawImage(coverImg, 56, 158, 888, 560);
    ctx.restore();

    drawRoundedRect(ctx, 56, 158, 888, 560, 30);
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = '700 52px PyxieSans, PyxieFallback, sans-serif';
    ctx.fillStyle = pal.title;
    const pinTitleLines = wrapCanvasLines(ctx, title, width - 128, 3);
    let py = 752;
    for (const line of pinTitleLines) {
      ctx.fillText(line, 64, py);
      py += 66;
    }

    if (excerpt && py < 1050) {
      ctx.font = '700 29px PyxieFallback, PyxieSans, sans-serif';
      ctx.fillStyle = pal.sub;
      const pinSubLines = wrapCanvasLines(ctx, excerpt, width - 128, 3);
      py += 16;
      for (const line of pinSubLines) {
        if (py + 40 > 1165) break;
        ctx.fillText(line, 64, py);
        py += 42;
      }
    }
  } else {
    // Título gigante legível mesmo em miniatura mobile
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = '700 74px PyxieSans, PyxieFallback, sans-serif';
    ctx.fillStyle = pal.title;
    const lines = wrapCanvasLines(ctx, title, width - 152, 4);
    let y = 198;
    for (const line of lines) {
      ctx.fillText(line, 76, y);
      y += 94;
    }

    // Barra de acento abaixo do título
    const lineY = Math.max(y + 18, 600);
    drawRoundedRect(ctx, 76, lineY, 180, 10, 5);
    ctx.fillStyle = pal.border;
    ctx.fill();

    // Cartão de gancho com texto grande e espaçado
    const boxY = Math.max(lineY + 46, 670);
    const boxH = 440;
    drawRoundedRect(ctx, 76, boxY, width - 152, boxH, 30);
    ctx.fillStyle = pal.boxBg;
    ctx.fill();
    ctx.strokeStyle = pal.boxBorder;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = '700 24px PyxieSans, PyxieFallback, sans-serif';
    ctx.fillStyle = pal.kicker;
    ctx.fillText('GUIA PRÁTICO • NEURODIVERGÊNCIA', 118, boxY + 44);

    ctx.font = '700 36px PyxieFallback, PyxieSans, sans-serif';
    ctx.fillStyle = pal.sub;
    const excerptLines = wrapCanvasLines(ctx, excerpt, width - 236, 5);
    let ey = boxY + 106;
    for (const line of excerptLines) {
      ctx.fillText(line, 118, ey);
      ey += 52;
    }
  }

  // Botão CTA elevado (y=1190) — zona segura inferior >= 228px livre do badge "Ver mais estatísticas"
  const ctaY = 1190;
  const ctaGrad = ctx.createLinearGradient(76, ctaY, width - 76, ctaY);
  ctaGrad.addColorStop(0, pal.ctaA);
  ctaGrad.addColorStop(1, pal.ctaB);
  drawRoundedRect(ctx, 76, ctaY, width - 152, 82, 41);
  ctx.fillStyle = ctaGrad;
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 27px PyxieSans, PyxieFallback, sans-serif';
  ctx.fillStyle = pal.ctaText;
  ctx.fillText('LER GUIA COMPLETO GRÁTIS →', width / 2, ctaY + 41);

  ctx.font = '700 24px PyxieSans, PyxieFallback, sans-serif';
  ctx.fillStyle = pal.foot;
  ctx.fillText('pyxie.com.br/hyperfokus', width / 2, 1320);

  return canvas.toBuffer('image/png');
}

/**
 * Adiciona a barra Pyxie Hyperfokus na base de uma imagem (para download e compartilhamento).
 */
async function generateWatermarkedShareImage(imageBufferOrPath) {
  ensureFonts();
  const image = sharp(imageBufferOrPath);
  const metadata = await image.metadata();
  const width = metadata.width || 1200;
  const barHeight = Math.max(54, Math.round((metadata.height || 630) * 0.085));

  const barCanvas = createCanvas(width, barHeight);
  const ctx = barCanvas.getContext('2d');
  ctx.fillStyle = 'rgba(8, 4, 16, 0.92)';
  ctx.fillRect(0, 0, width, barHeight);
  ctx.fillStyle = '#E60067';
  ctx.fillRect(0, 0, width, 4);

  const fontSize = Math.max(18, Math.round(barHeight * 0.38));
  ctx.font = `700 ${fontSize}px PyxieSans, PyxieFallback, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Pyxie Hyperfokus', 32, barHeight / 2 + 2);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ff5ca8';
  ctx.fillText('pyxie.com.br/hyperfokus', width - 32, barHeight / 2 + 2);

  const barPng = barCanvas.toBuffer('image/png');
  return sharp(imageBufferOrPath)
    .composite([{
      input: barPng,
      gravity: 'south',
    }])
    .png({ compressionLevel: 8 })
    .toBuffer();
}

module.exports = {
  resolveLocalCoverPath,
  resolveLocalCoverUrl,
  generateOgCard,
  generateDiscoverHero,
  generatePinterestPin,
  generateWatermarkedShareImage,
};
