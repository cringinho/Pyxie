const path = require('node:path');
const fs = require('node:fs');
const sharp = require('sharp');
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');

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

  const title = String(article?.seoTitle || article?.title || 'Pyxie Hyperfokus').trim();
  const subtitle = String(article?.metaDescription || '').trim();
  const authorName = article?.authors?.[0]?.globalName || article?.authors?.[0]?.username || 'Pyxie';
  const tag = String(article?.categoryTags?.[0] || 'HIPERFOCO').toUpperCase().slice(0, 22);
  const readingTime = `${Math.max(1, Number(article?.readingTimeMinutes) || 3)} min de leitura`;

  // Fundo escuro profundo + glows radiais
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#0a0414');
  bg.addColorStop(0.52, '#16092b');
  bg.addColorStop(1, '#07020e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const glow1 = ctx.createRadialGradient(width * 0.85, height * 0.18, 20, width * 0.85, height * 0.18, 420);
  glow1.addColorStop(0, 'rgba(230, 0, 103, 0.34)');
  glow1.addColorStop(1, 'rgba(230, 0, 103, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, width, height);

  const glow2 = ctx.createRadialGradient(width * 0.15, height * 0.85, 20, width * 0.15, height * 0.85, 380);
  glow2.addColorStop(0, 'rgba(139, 92, 246, 0.28)');
  glow2.addColorStop(1, 'rgba(139, 92, 246, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, width, height);

  // Moldura externa neon
  drawRoundedRect(ctx, 24, 24, width - 48, height - 48, 26);
  ctx.strokeStyle = 'rgba(230, 0, 103, 0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Tag pill
  ctx.font = '700 20px PyxieSans, PyxieFallback, sans-serif';
  const tagWidth = Math.max(150, Math.ceil(ctx.measureText(tag).width) + 48);
  drawRoundedRect(ctx, 76, 68, tagWidth, 44, 22);
  ctx.fillStyle = '#E60067';
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(tag, 76 + tagWidth / 2, 90);

  // Tempo de leitura
  ctx.textAlign = 'right';
  ctx.font = '700 22px PyxieSans, PyxieFallback, sans-serif';
  ctx.fillStyle = '#c4b5fd';
  ctx.fillText(readingTime, width - 76, 90);

  // Título principal
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = '700 54px PyxieSans, PyxieFallback, sans-serif';
  ctx.fillStyle = '#ffffff';
  const titleLines = wrapCanvasLines(ctx, title, width - 152, 3);
  let cursorY = 154;
  for (const line of titleLines) {
    ctx.fillText(line, 76, cursorY);
    cursorY += 68;
  }

  // Subtítulo / resumo se houver espaço
  if (subtitle && cursorY < 415) {
    ctx.font = '700 24px PyxieFallback, PyxieSans, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    const subLines = wrapCanvasLines(ctx, subtitle, width - 152, 2);
    cursorY += 12;
    for (const line of subLines) {
      ctx.fillText(line, 76, cursorY);
      cursorY += 34;
    }
  }

  // Linha divisória do rodapé
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(76, height - 108);
  ctx.lineTo(width - 76, height - 108);
  ctx.stroke();

  // Autor + marca
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = '700 26px PyxieSans, PyxieFallback, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(`Por ${authorName}`, 76, height - 64);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ff5ca8';
  ctx.fillText('pyxie.com.br/hyperfokus', width - 76, height - 64);

  return canvas.toBuffer('image/png');
}

/**
 * Gera Pin vertical para o Pinterest (1000 x 1500 px PNG, proporção 2:3) com tipografia nítida.
 */
async function generatePinterestPin(article) {
  ensureFonts();
  const width = 1000;
  const height = 1500;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  const title = String(article?.seoTitle || article?.title || 'Pyxie Hyperfokus').trim();
  const excerpt = String(article?.metaDescription || 'Guia completo e leitura acessível na comunidade Pyxie & Cringelândia.').trim();
  const authorName = article?.authors?.[0]?.globalName || article?.authors?.[0]?.username || 'Pyxie';
  const tag = String(article?.categoryTags?.[0] || 'HIPERFOCO').toUpperCase().slice(0, 22);

  // Fundo vertical profundo + glows
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#090314');
  bg.addColorStop(0.42, '#1a0836');
  bg.addColorStop(1, '#07020e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const glowTop = ctx.createRadialGradient(width * 0.5, 280, 30, width * 0.5, 280, 520);
  glowTop.addColorStop(0, 'rgba(230, 0, 103, 0.36)');
  glowTop.addColorStop(1, 'rgba(230, 0, 103, 0)');
  ctx.fillStyle = glowTop;
  ctx.fillRect(0, 0, width, height);

  const glowBot = ctx.createRadialGradient(width * 0.5, 1180, 30, width * 0.5, 1180, 480);
  glowBot.addColorStop(0, 'rgba(139, 92, 246, 0.30)');
  glowBot.addColorStop(1, 'rgba(139, 92, 246, 0)');
  ctx.fillStyle = glowBot;
  ctx.fillRect(0, 0, width, height);

  // Moldura
  drawRoundedRect(ctx, 32, 32, width - 64, height - 64, 38);
  ctx.strokeStyle = 'rgba(230, 0, 103, 0.55)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Tag badge
  ctx.font = '700 24px PyxieSans, PyxieFallback, sans-serif';
  const tagWidth = Math.max(180, Math.ceil(ctx.measureText(tag).width) + 56);
  drawRoundedRect(ctx, 80, 96, tagWidth, 54, 27);
  ctx.fillStyle = '#E60067';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tag, 80 + tagWidth / 2, 123);

  ctx.textAlign = 'right';
  ctx.font = '700 24px PyxieSans, PyxieFallback, sans-serif';
  ctx.fillStyle = '#c4b5fd';
  ctx.fillText('Pyxie Hyperfokus', width - 80, 123);

  // Título grande de alto CTR
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = '700 68px PyxieSans, PyxieFallback, sans-serif';
  ctx.fillStyle = '#ffffff';
  const lines = wrapCanvasLines(ctx, title, width - 160, 5);
  let y = 230;
  for (const line of lines) {
    ctx.fillText(line, 80, y);
    y += 86;
  }

  // Card de resumo editorial
  const boxY = Math.max(y + 56, 790);
  const boxH = 380;
  drawRoundedRect(ctx, 80, boxY, width - 160, boxH, 28);
  ctx.fillStyle = 'rgba(15, 7, 30, 0.85)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(168, 85, 247, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.font = '700 24px PyxieSans, PyxieFallback, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText('DOSSIÊ EDITORIAL • PYXIE HYPERFOKUS', 120, boxY + 42);

  ctx.font = '700 30px PyxieFallback, PyxieSans, sans-serif';
  ctx.fillStyle = '#f1f5f9';
  const excerptLines = wrapCanvasLines(ctx, excerpt, width - 240, 4);
  let ey = boxY + 100;
  for (const line of excerptLines) {
    ctx.fillText(line, 120, ey);
    ey += 44;
  }

  ctx.font = '700 24px PyxieSans, PyxieFallback, sans-serif';
  ctx.fillStyle = '#fda4af';
  ctx.fillText(`Por ${authorName} • Cringelândia`, 120, boxY + boxH - 58);

  // Botão CTA no rodapé
  const ctaY = height - 168;
  const ctaGrad = ctx.createLinearGradient(80, ctaY, width - 80, ctaY);
  ctaGrad.addColorStop(0, '#E60067');
  ctaGrad.addColorStop(1, '#8B5CF6');
  drawRoundedRect(ctx, 80, ctaY, width - 160, 82, 41);
  ctx.fillStyle = ctaGrad;
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 26px PyxieSans, PyxieFallback, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('LEIA O GUIA COMPLETO EM PYXIE.COM.BR', width / 2, ctaY + 41);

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
  generateOgCard,
  generatePinterestPin,
  generateWatermarkedShareImage,
};
