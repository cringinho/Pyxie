#!/usr/bin/env node
/**
 * Pyxie Hyperfokus — Cover Studio (Ilustrações Editoriais Figurativas 1200x675 Zero-Texto).
 *
 * Usado quando o artigo precisa de ilustração científica/editorial dedicada 100% fiel ao tema
 * (proibindo terminantemente fotos genéricas de paisagem, pôr do sol ou nebulosas desconexas).
 *
 * Arquétipos figurativos suportados:
 *   - gut-brain-prefrontal : silhueta humana translúcida com bioluminescência intestinal subindo pelo nervo vago até o córtex pré-frontal iluminado.
 *   - pain-breath-sleep    : perfil humano sereno de olhos fechados onde ondas agudas vermelhas nos ombros se dissolvem em ondas lentas turquesa/lavanda de respiração e sono.
 *   - prefrontal-synapse   : cérebro em perfil com córtex pré-frontal destacado em filamentos dourados e violetas.
 *   - focus-adhd-orbit     : perfil pensativo cercado por órbitas luminosas convergindo em um feixe nítido de atenção.
 *   - sensory-shield       : figura com fones circum-aurais envolta em halo âmbar calmo filtrando ondas externas intensas.
 *
 * Uso:
 *   node scripts/hyperfokus_cover_studio.js --archetype=gut-brain-prefrontal --slug=<slug>
 */
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const { createCanvas } = require('@napi-rs/canvas');

const ROOT_DIR = path.join(__dirname, '..');
const COVERS_DIR = path.join(ROOT_DIR, 'public', 'assets', 'hyperfokus', 'covers');
const WIDTH = 1200;
const HEIGHT = 675;

const VALID_ARCHETYPES = new Set([
  'gut-brain-prefrontal',
  'pain-breath-sleep',
  'prefrontal-synapse',
  'focus-adhd-orbit',
  'sensory-shield',
  'editorial-illustration',
]);

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function addFineEditorialGrain(ctx, rand, opacity = 0.032) {
  ctx.save();
  for (let i = 0; i < 4200; i++) {
    const x = rand() * WIDTH;
    const y = rand() * HEIGHT;
    const bright = rand() > 0.5;
    ctx.fillStyle = bright ? `rgba(255,248,240,${opacity})` : `rgba(8,4,18,${opacity * 1.15})`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  ctx.restore();
}

function drawGlow(ctx, x, y, r, colorInner, colorMid = null) {
  const g = ctx.createRadialGradient(x, y, 2, x, y, r);
  g.addColorStop(0, colorInner);
  if (colorMid) g.addColorStop(0.42, colorMid);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Desenha silhueta anatômica humana estilizada em perfil (cabeça, pescoço, ombros e tronco)
 * centrada em (cx, topY) olhando para a esquerda.
 */
function traceHumanProfileTorso(ctx, cx, topY, scale = 1) {
  const s = (v) => v * scale;
  ctx.beginPath();
  // Topo do crânio -> testa -> nariz -> lábios -> queixo -> pescoço -> peito -> abdômen
  ctx.moveTo(cx + s(18), topY);
  ctx.bezierCurveTo(cx - s(55), topY, cx - s(92), topY + s(38), cx - s(95), topY + s(86)); // testa
  ctx.bezierCurveTo(cx - s(96), topY + s(104), cx - s(118), topY + s(122), cx - s(116), topY + s(134)); // nariz
  ctx.bezierCurveTo(cx - s(114), topY + s(142), cx - s(100), topY + s(144), cx - s(102), topY + s(154)); // filtro/lábio sup
  ctx.bezierCurveTo(cx - s(105), topY + s(165), cx - s(96), topY + s(172), cx - s(99), topY + s(184)); // lábio inf
  ctx.bezierCurveTo(cx - s(101), topY + s(198), cx - s(84), topY + s(208), cx - s(62), topY + s(210)); // queixo
  ctx.bezierCurveTo(cx - s(46), topY + s(212), cx - s(42), topY + s(242), cx - s(52), topY + s(266)); // pescoço ant
  ctx.bezierCurveTo(cx - s(108), topY + s(292), cx - s(142), topY + s(350), cx - s(138), topY + s(540)); // peito e abdômen ant
  ctx.lineTo(cx + s(146), topY + s(540)); // base do tronco
  ctx.bezierCurveTo(cx + s(152), topY + s(360), cx + s(122), topY + s(285), cx + s(64), topY + s(255)); // costas/ombro post
  ctx.bezierCurveTo(cx + s(48), topY + s(232), cx + s(52), topY + s(198), cx + s(76), topY + s(166)); // nuca
  ctx.bezierCurveTo(cx + s(116), topY + s(115), cx + s(96), topY + s(4), cx + s(18), topY); // occipital -> topo
  ctx.closePath();
}

/**
 * Desenha contorno anatômico estilizado do cérebro dentro do crânio.
 */
function traceBrainInHead(ctx, cx, topY, scale = 1) {
  const s = (v) => v * scale;
  ctx.beginPath();
  ctx.moveTo(cx - s(76), topY + s(86)); // polo pré-frontal
  ctx.bezierCurveTo(cx - s(82), topY + s(42), cx - s(35), topY + s(16), cx + s(18), topY + s(18)); // frontal -> parietal
  ctx.bezierCurveTo(cx + s(72), topY + s(20), cx + s(92), topY + s(68), cx + s(74), topY + s(114)); // occipital
  ctx.bezierCurveTo(cx + s(62), topY + s(136), cx + s(32), topY + s(142), cx + s(16), topY + s(128)); // cerebelo/base
  ctx.bezierCurveTo(cx - s(8), topY + s(138), cx - s(44), topY + s(126), cx - s(52), topY + s(108)); // lobo temporal
  ctx.bezierCurveTo(cx - s(68), topY + s(108), cx - s(76), topY + s(98), cx - s(76), topY + s(86));
  ctx.closePath();
}

function renderGutBrainPrefrontal(ctx, rand) {
  // Fundo editorial Quanta Magazine: azul-noite profundo com atmosfera violeta e esmeralda sutil
  const bg = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  bg.addColorStop(0, '#070B1E');
  bg.addColorStop(0.52, '#101738');
  bg.addColorStop(1, '#091E26');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  drawGlow(ctx, 360, 195, 360, 'rgba(245, 158, 11, 0.28)', 'rgba(139, 92, 246, 0.14)');
  drawGlow(ctx, 600, 545, 380, 'rgba(16, 185, 129, 0.30)', 'rgba(6, 182, 212, 0.14)');
  drawGlow(ctx, 930, 280, 320, 'rgba(99, 102, 241, 0.18)');

  // Redes sinápticas sutis no fundo (lado esquerdo — conexões corticais; lado direito — microbioma celular)
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.lineWidth = 1.2;
  const nodes = [];
  for (let i = 0; i < 38; i++) {
    nodes.push({ x: 60 + rand() * 1080, y: 50 + rand() * 575, r: 2 + rand() * 4.5 });
  }
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const dx = nodes[i].x - nodes[j].x;
      const dy = nodes[i].y - nodes[j].y;
      const dist = Math.hypot(dx, dy);
      if (dist < 165) {
        ctx.strokeStyle = `rgba(125, 211, 252, ${(1 - dist / 165) * 0.16})`;
        ctx.beginPath();
        ctx.moveTo(nodes[i].x, nodes[i].y);
        ctx.lineTo(nodes[j].x, nodes[j].y);
        ctx.stroke();
      }
    }
  }
  for (const n of nodes) {
    drawGlow(ctx, n.x, n.y, n.r * 5, n.y > 380 ? 'rgba(52, 211, 153, 0.45)' : 'rgba(251, 191, 36, 0.42)');
  }
  ctx.restore();

  const cx = 600;
  const topY = 58;
  const scale = 1.16;

  // Silhueta translúcida de vidro anatômico
  ctx.save();
  traceHumanProfileTorso(ctx, cx, topY, scale);
  const bodyGrad = ctx.createLinearGradient(cx - 140, topY, cx + 150, HEIGHT);
  bodyGrad.addColorStop(0, 'rgba(30, 41, 82, 0.78)');
  bodyGrad.addColorStop(0.55, 'rgba(19, 34, 68, 0.72)');
  bodyGrad.addColorStop(1, 'rgba(13, 52, 62, 0.82)');
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = 'rgba(165, 243, 252, 0.48)';
  ctx.stroke();
  ctx.clip();

  // Ecossistema intestinal bioluminescente na base do tronco (alças orgânicas estilizadas + microbiota dourada/esmeralda)
  drawGlow(ctx, cx + 4, 548, 175, 'rgba(16, 185, 129, 0.65)', 'rgba(245, 158, 11, 0.28)');
  ctx.lineCap = 'round';
  for (let loop = 0; loop < 5; loop++) {
    const ly = 472 + loop * 28;
    ctx.beginPath();
    ctx.moveTo(cx - 82 + (loop % 2) * 14, ly);
    ctx.bezierCurveTo(cx - 25, ly - 22, cx + 35, ly + 24, cx + 84 - (loop % 2) * 14, ly - 4);
    ctx.lineWidth = 15 - loop * 1.2;
    ctx.strokeStyle = loop % 2 === 0 ? 'rgba(16, 185, 129, 0.46)' : 'rgba(245, 158, 11, 0.38)';
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(167, 243, 208, 0.78)';
    ctx.stroke();
  }

  // Partículas da microbiota subindo
  for (let p = 0; p < 46; p++) {
    const px = cx - 88 + rand() * 176;
    const py = 445 + rand() * 175;
    const pr = 2 + rand() * 5;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fillStyle = p % 3 === 0 ? '#FDE68A' : (p % 2 === 0 ? '#6EE7B7' : '#38BDF8');
    ctx.fill();
  }

  // Feixe do Eixo Intestino-Cérebro (Nervo Vago luminoso subindo do abdômen até o tronco encefálico e córtex pré-frontal!)
  const pfX = cx - 64;
  const pfY = topY + 88;
  for (let f = 0; f < 7; f++) {
    const spread = (f - 3) * 9;
    const fiberGrad = ctx.createLinearGradient(cx, 520, pfX, pfY);
    fiberGrad.addColorStop(0, 'rgba(52, 211, 153, 0.88)');
    fiberGrad.addColorStop(0.48, 'rgba(56, 189, 248, 0.85)');
    fiberGrad.addColorStop(0.82, 'rgba(192, 132, 252, 0.92)');
    fiberGrad.addColorStop(1, 'rgba(251, 191, 36, 1)');
    ctx.strokeStyle = fiberGrad;
    ctx.lineWidth = f === 3 ? 4.2 : 1.9;
    ctx.beginPath();
    ctx.moveTo(cx + spread * 1.4, 515);
    ctx.bezierCurveTo(
      cx + spread * 2.1, 390,
      cx + 18 + spread * 0.7, 265,
      cx + 6, topY + 158
    );
    ctx.bezierCurveTo(
      cx - 10, topY + 124,
      cx - 38, topY + 102,
      pfX + (f - 3) * 4, pfY + (f - 3) * 5
    );
    ctx.stroke();
  }

  // Cérebro translúcido + Córtex Pré-Frontal intensamente iluminado em âmbar/dourado/magenta
  traceBrainInHead(ctx, cx, topY, scale);
  ctx.fillStyle = 'rgba(99, 102, 241, 0.34)';
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = 'rgba(196, 181, 253, 0.82)';
  ctx.stroke();

  // Sulcos corticais estilizados
  ctx.strokeStyle = 'rgba(224, 231, 255, 0.42)';
  ctx.lineWidth = 1.6;
  for (let g = 0; g < 6; g++) {
    ctx.beginPath();
    ctx.arc(cx - 24 + g * 18, topY + 64 + (g % 2) * 22, 18, 0.2, Math.PI * 1.35);
    ctx.stroke();
  }

  // Destaque focal no Córtex Pré-Frontal (frente esquerda do cérebro)
  drawGlow(ctx, pfX - 6, pfY, 82, 'rgba(253, 224, 71, 0.95)', 'rgba(236, 72, 153, 0.48)');
  ctx.beginPath();
  ctx.arc(pfX - 4, pfY, 22, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(254, 240, 138, 0.88)';
  ctx.fill();

  ctx.restore();

  // Anéis sutis de ressonância funcional ao redor do córtex pré-frontal (fora do clip para expandir luz)
  for (let ring = 1; ring <= 3; ring++) {
    ctx.beginPath();
    ctx.arc(pfX - 6, pfY, 34 + ring * 26, -Math.PI * 0.88, Math.PI * 0.55);
    ctx.strokeStyle = `rgba(251, 191, 36, ${0.46 - ring * 0.11})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Células/metabólitos estilizados nos cantos laterais dando equilíbrio editorial 16:9
  const sideOrbs = [
    { x: 215, y: 185, r: 46, c1: 'rgba(251, 191, 36, 0.32)', c2: 'rgba(236, 72, 153, 0.22)' },
    { x: 165, y: 455, r: 62, c1: 'rgba(16, 185, 129, 0.30)', c2: 'rgba(56, 189, 248, 0.18)' },
    { x: 985, y: 215, r: 54, c1: 'rgba(139, 92, 246, 0.32)', c2: 'rgba(56, 189, 248, 0.20)' },
    { x: 1015, y: 485, r: 68, c1: 'rgba(16, 185, 129, 0.34)', c2: 'rgba(251, 191, 36, 0.18)' },
  ];
  for (const o of sideOrbs) {
    drawGlow(ctx, o.x, o.y, o.r * 2.1, o.c1, o.c2);
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.22)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  addFineEditorialGrain(ctx, rand, 0.028);
}

function renderPainBreathSleep(ctx, rand) {
  // Fundo editorial noturno sereno: índigo crepuscular -> violeta suave -> azul-petróleo calmo
  const bg = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  bg.addColorStop(0, '#1A0B24');
  bg.addColorStop(0.45, '#12163A');
  bg.addColorStop(1, '#082635');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Contraste dramático esquerda (tensão/dor crônica quente coral-carmim) vs direita (respiração lenta e sono turquesa-lavanda)
  drawGlow(ctx, 250, 390, 420, 'rgba(244, 63, 94, 0.34)', 'rgba(251, 146, 60, 0.16)');
  drawGlow(ctx, 880, 270, 490, 'rgba(45, 212, 191, 0.32)', 'rgba(167, 139, 250, 0.20)');

  // Janela noturna minimalista ao fundo direito com lua crescente (símbolo imediato de sono reparador)
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 52, 0.55)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(875, 68, 235, 310, 20);
  ctx.fill();
  ctx.stroke();

  // Lua crescente limpa sem texto
  ctx.beginPath();
  ctx.arc(995, 162, 36, 0, Math.PI * 2);
  ctx.fillStyle = '#FEF3C7';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1011, 152, 32, 0, Math.PI * 2);
  ctx.fillStyle = '#111A3D';
  ctx.fill();
  drawGlow(ctx, 990, 162, 110, 'rgba(254, 243, 199, 0.24)');
  ctx.restore();

  // Lado esquerdo: ondas agudas serrilhadas de dor crônica/hipervigilância chegando nos ombros/costas
  ctx.save();
  for (let w = 0; w < 6; w++) {
    const startY = 235 + w * 58;
    ctx.beginPath();
    ctx.moveTo(40, startY);
    let curX = 40;
    let spike = 0;
    while (curX < 495) {
      curX += 26;
      const amp = (1 - (curX - 40) / 500) * (34 - w * 2.5);
      const dir = spike % 2 === 0 ? -1 : 1;
      ctx.lineTo(curX, startY + dir * amp);
      spike++;
    }
    const painGrad = ctx.createLinearGradient(40, startY, 500, startY);
    painGrad.addColorStop(0, 'rgba(251, 113, 133, 0.85)');
    painGrad.addColorStop(0.7, 'rgba(249, 115, 22, 0.65)');
    painGrad.addColorStop(1, 'rgba(192, 132, 252, 0.08)');
    ctx.strokeStyle = painGrad;
    ctx.lineWidth = w === 2 ? 3.4 : 2.1;
    ctx.stroke();
  }
  ctx.restore();

  // Figura humana serena no centro-esquerdo (olhando para a direita, em direção à calma/respiração)
  ctx.save();
  ctx.translate(WIDTH, 0);
  ctx.scale(-1, 1);
  const mirroredCx = WIDTH - 545;
  const topY = 92;
  const scale = 1.12;

  traceHumanProfileTorso(ctx, mirroredCx, topY, scale);
  const figGrad = ctx.createLinearGradient(mirroredCx - 120, topY, mirroredCx + 140, HEIGHT);
  figGrad.addColorStop(0, 'rgba(49, 46, 108, 0.90)');
  figGrad.addColorStop(0.55, 'rgba(30, 41, 88, 0.88)');
  figGrad.addColorStop(1, 'rgba(15, 52, 74, 0.92)');
  ctx.fillStyle = figGrad;
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = 'rgba(153, 246, 228, 0.55)';
  ctx.stroke();

  // Olho serenamente fechado (arco suave de descanso)
  ctx.beginPath();
  ctx.arc(mirroredCx - 82, topY + 104, 11, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Cérebro em estado de repouso (arquétipo neural suave em lavanda e turquesa)
  traceBrainInHead(ctx, mirroredCx, topY, scale);
  ctx.fillStyle = 'rgba(139, 92, 246, 0.36)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(196, 181, 253, 0.72)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  drawGlow(ctx, mirroredCx - 16, topY + 78, 85, 'rgba(167, 139, 250, 0.72)', 'rgba(45, 212, 191, 0.38)');

  // Ponto de alívio nos ombros/cervical (transição coral -> turquesa)
  drawGlow(ctx, mirroredCx + 52, topY + 265, 95, 'rgba(251, 113, 133, 0.52)', 'rgba(251, 146, 60, 0.18)');
  // Pulmão / peito com luz calma de respiração lenta
  drawGlow(ctx, mirroredCx - 42, topY + 355, 115, 'rgba(45, 212, 191, 0.65)', 'rgba(129, 140, 248, 0.25)');
  ctx.restore();

  // Lado direito: ondas senoidais amplas, lentas e fluidas saindo da respiração/peito e mente em direção à noite calma
  ctx.save();
  for (let b = 0; b < 7; b++) {
    const baseY = 245 + b * 44;
    const breathGrad = ctx.createLinearGradient(615, baseY, 1165, baseY);
    breathGrad.addColorStop(0, 'rgba(94, 234, 212, 0.90)');
    breathGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.68)');
    breathGrad.addColorStop(1, 'rgba(167, 139, 250, 0.12)');
    ctx.strokeStyle = breathGrad;
    ctx.lineWidth = b === 3 ? 4.0 : 2.2;
    ctx.beginPath();
    const y0 = baseY + Math.sin(b * 0.45) * (28 + b * 3);
    ctx.moveTo(615, y0);
    for (let x = 627; x <= 1165; x += 12) {
      const t = (x - 615) / 550;
      const y = baseY + Math.sin(t * Math.PI * 2.4 + b * 0.45) * (28 + b * 3);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Esferas flutuantes suaves de ritmo respiratório/sono profundo
  for (let k = 0; k < 22; k++) {
    const bx = 635 + rand() * 510;
    const by = 140 + rand() * 430;
    const br = 3 + rand() * 9;
    drawGlow(ctx, bx, by, br * 4, k % 2 === 0 ? 'rgba(94, 234, 212, 0.48)' : 'rgba(196, 181, 253, 0.44)');
  }
  ctx.restore();

  addFineEditorialGrain(ctx, rand, 0.028);
}

function renderFocusAdhdOrbit(ctx, rand) {
  const bg = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  bg.addColorStop(0, '#0D0822');
  bg.addColorStop(1, '#1A103D');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  drawGlow(ctx, 600, 320, 440, 'rgba(236, 72, 153, 0.26)', 'rgba(99, 102, 241, 0.18)');

  const cx = 600;
  const topY = 82;
  traceHumanProfileTorso(ctx, cx, topY, 1.12);
  ctx.fillStyle = 'rgba(24, 20, 58, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 114, 182, 0.55)';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  traceBrainInHead(ctx, cx, topY, 1.12);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.35)';
  ctx.fill();
  drawGlow(ctx, cx - 58, topY + 88, 95, 'rgba(253, 224, 71, 0.88)', 'rgba(236, 72, 153, 0.4)');

  for (let o = 0; o < 5; o++) {
    ctx.save();
    ctx.translate(cx - 10, topY + 105);
    ctx.rotate((-0.42 + o * 0.22));
    ctx.beginPath();
    ctx.ellipse(0, 0, 260 + o * 45, 68 + o * 12, 0, 0, Math.PI * 2);
    ctx.strokeStyle = o % 2 === 0 ? 'rgba(56, 189, 248, 0.45)' : 'rgba(244, 114, 182, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  addFineEditorialGrain(ctx, rand, 0.028);
}

function renderSensoryShield(ctx, rand) {
  const bg = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  bg.addColorStop(0, '#091526');
  bg.addColorStop(1, '#170E2E');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Ondas externas intensas nas bordas bloqueadas por um domo âmbar sereno no centro
  for (let r = 330; r <= 560; r += 38) {
    ctx.beginPath();
    ctx.arc(600, 340, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.20)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  drawGlow(ctx, 600, 340, 290, 'rgba(245, 158, 11, 0.34)', 'rgba(139, 92, 246, 0.22)');
  ctx.beginPath();
  ctx.arc(600, 340, 265, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.68)';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  traceHumanProfileTorso(ctx, 600, 96, 1.05);
  ctx.fillStyle = 'rgba(22, 27, 58, 0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  addFineEditorialGrain(ctx, rand, 0.028);
}

async function generateThematicCover({ archetype = 'gut-brain-prefrontal', slug, outPath = null } = {}) {
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
    throw new Error(`Slug inválido para geração de capa: ${slug}`);
  }
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(hashSeed(`${archetype}:${slug}`));

  switch (archetype) {
    case 'gut-brain-prefrontal':
      renderGutBrainPrefrontal(ctx, rand);
      break;
    case 'pain-breath-sleep':
      renderPainBreathSleep(ctx, rand);
      break;
    case 'sensory-shield':
      renderSensoryShield(ctx, rand);
      break;
    case 'prefrontal-synapse':
    case 'focus-adhd-orbit':
    default:
      renderFocusAdhdOrbit(ctx, rand);
      break;
  }

  const pngBuf = canvas.toBuffer('image/png');
  fs.mkdirSync(COVERS_DIR, { recursive: true });
  const target = outPath || path.join(COVERS_DIR, `${slug}.jpg`);
  const info = await sharp(pngBuf)
    .resize(WIDTH, HEIGHT, { fit: 'cover' })
    .jpeg({ quality: 88, mozjpeg: true, progressive: true })
    .toFile(target);

  return { path: target, width: info.width, height: info.height, size: info.size, archetype };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const getArg = (k) => {
    const hit = args.find((a) => a.startsWith(`--${k}=`));
    return hit ? hit.slice(k.length + 3) : null;
  };
  const archetype = getArg('archetype') || 'gut-brain-prefrontal';
  const slug = getArg('slug');
  if (!slug) {
    console.error('Uso: node scripts/hyperfokus_cover_studio.js --archetype=<tipo> --slug=<slug>');
    process.exit(1);
  }
  generateThematicCover({ archetype, slug })
    .then((res) => console.log(JSON.stringify(res)))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

module.exports = {
  VALID_ARCHETYPES,
  generateThematicCover,
};
