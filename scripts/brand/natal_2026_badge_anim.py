# -*- coding: utf-8 -*-
"""Gerador Forge (pixelart) das versoes animadas da Insignia Natal 2026:
1) natal-2026-pisca: Medalhao 33x33 aprovado com pisca-pisca funcional na arvore + brilho na estrela e aro.
   Exportado em 33px (1x), 132px (4x) e 264px (8x) via NEAREST.
2) natal-2026-gacha: Animacao 96x96 -> 384x384 (4x NEAREST) estilo Gacha Lootbox brilhante flutuante
   que abre com explosao estelar dourada/rosa e revela o medalhao 2x (66x66) flutuando e piscando.

Segue o protocolo da Forja (E:\\BRAIN\\forja\\motor\\pixelart):
- Paleta global unica por GIF, zero dithering automatico do Pillow, escala inteira NEAREST
- 0 pixels semitransparentes, max <= 3 flashes/seg, verificacao por P9 quadros e P10 paleta.
"""
from __future__ import annotations

import json
import math
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

FORJA_MOTOR = Path(r"E:\BRAIN\forja\motor")
if str(FORJA_MOTOR) not in sys.path:
    sys.path.insert(0, str(FORJA_MOTOR))

BRAND_DIR = Path(__file__).resolve().parent
if str(BRAND_DIR) not in sys.path:
    sys.path.insert(0, str(BRAND_DIR))

from pixelart import portoes as P  # noqa: E402
from pixelart.nucleo.base import circulo_pontos, disco_mascara  # noqa: E402
from pixelart.nucleo.tela import BAYER4, C  # noqa: E402

from natal_2026_badge import (  # noqa: E402
    ARTIFACT_DIR,
    CX,
    CY,
    N,
    PUBLIC_BADGES,
    REVIEW_OUT,
    build_medallion_base,
    draw_christmas_tree_hero,
)


# Cores extras coesas com a paleta Forge (<= 28 cores totais nos dois GIFs)
EXTRA = {
    "spark": (255, 248, 224),   # branco-creme estelar (#FFF8E0)
    "leafHi": (95, 203, 142),   # = verde3
    "cyanHi": (194, 245, 240),  # = cia4
    "pinkHi": (255, 155, 194),  # rosa claro vivo para pisca-pisca
}


def rgb(name: str) -> tuple[int, int, int]:
    if name in EXTRA:
        return EXTRA[name]
    return tuple(int(v) for v in C[name][:3])


def build_pisca_frames() -> tuple[list[np.ndarray], list[int]]:
    """Constroi os 8 quadros 33x33 RGBA com pisca-pisca funcional alternado (180ms/frame = 1.44s loop)."""
    base_medal, _ = build_medallion_base()
    static_hero = draw_christmas_tree_hero(base_medal)
    static_arr = static_hero.a.copy()
    opaque_mask = static_arr[:, :, 3] > 0

    # Posicoes dos enfeites na metade esquerda (espelho x' = 32 - x)
    # Grupo A: acende em fases pares (0, 2, 4, 6); Grupo B: acende em fases impares (1, 3, 5, 7)
    group_a_left = [
        ((15, 11), rgb("wineLight"), rgb("wineNeon")),  # rosa claro -> vinho neon
        ((12, 15), rgb("cia4"), rgb("cia2")),           # azul-gelo -> ciano
        ((14, 19), rgb("ouro4"), rgb("ouro2")),         # dourado intenso -> ouro
        ((10, 20), rgb("verde4"), rgb("verde3")),       # esmeralda -> verde claro
    ]
    group_b_left = [
        ((13, 14), rgb("ouro4"), rgb("ouro2")),         # topo medio ouro
        ((12, 16), rgb("wineLight"), rgb("wineNeon")),  # rosa medio
        ((15, 16), rgb("cia4"), rgb("cia2")),           # miolo central ciano
        ((11, 18), rgb("pinkHi"), rgb("vinho2")),       # saia inferior rosa
    ]

    def set_sym(arr: np.ndarray, x: int, y: int, color: tuple[int, int, int]) -> None:
        for xx in (x, 32 - x):
            if 0 <= xx < N and 0 <= y < N and opaque_mask[y, xx]:
                arr[y, xx, :3] = color
                arr[y, xx, 3] = 255

    # Brilho deslizante sutil no topo do aro dourado nos frames 0..3
    rim_glint = [
        [(13, 3), (14, 3)],
        [(15, 3), (16, 3), (17, 3)],
        [(18, 3), (19, 3)],
        [],
        [],
        [],
        [],
        [],
    ]

    frames: list[np.ndarray] = []
    durations = [180] * 8  # ~2.78 trocas/segundo (seguro <= 3 flashes/s)

    for f in range(8):
        arr = static_arr.copy()
        a_lit = (f % 2 == 0)
        b_lit = not a_lit

        for (x, y), lit_c, dim_c in group_a_left:
            set_sym(arr, x, y, lit_c if a_lit else dim_c)
            # Reflexo quente sutil de 1 px na folhagem adjacente quando acesa (sem sair da arvore)
            if a_lit and y < 20 and arr[y, x + 1, :3].tolist() == list(rgb("verde2")):
                set_sym(arr, x + 1, y, rgb("verde3"))

        for (x, y), lit_c, dim_c in group_b_left:
            set_sym(arr, x, y, lit_c if b_lit else dim_c)
            if b_lit and x + 1 <= 16 and arr[y, x + 1, :3].tolist() == list(rgb("verde2")):
                set_sym(arr, x + 1, y, rgb("verde3"))

        # Estrela do topo: mantem silhueta afiada (sem chifres extras!) e pulsa o nucleo interno
        if f in (0, 1, 4, 5):
            arr[7, 16, :3] = EXTRA["spark"]
            arr[8, 16, :3] = EXTRA["spark"]
            arr[8, 15, :3] = EXTRA["spark"]
            arr[8, 17, :3] = EXTRA["spark"]
            arr[7, 15, :3] = rgb("ouro4")
            arr[7, 17, :3] = rgb("ouro4")
        elif f in (2, 6):
            arr[8, 16, :3] = rgb("ouro4")
            arr[7, 16, :3] = rgb("ouro4")
            arr[8, 15, :3] = rgb("ouro3")
            arr[8, 17, :3] = rgb("ouro3")

        # Gemas cardeais do aro alternam entre vertical e horizontal
        if a_lit:
            arr[CY - 13, CX, :3] = rgb("wineLight")
            arr[CY + 13, CX, :3] = rgb("wineLight")
            arr[CY, CX - 13, :3] = rgb("vinho2")
            arr[CY, CX + 13, :3] = rgb("vinho2")
        else:
            arr[CY - 13, CX, :3] = rgb("vinho2")
            arr[CY + 13, CX, :3] = rgb("vinho2")
            arr[CY, CX - 13, :3] = rgb("wineLight")
            arr[CY, CX + 13, :3] = rgb("wineLight")

        # Reflexo metalico discreto no aro dourado superior
        for gx, gy in rim_glint[f]:
            if opaque_mask[gy, gx] and tuple(int(v) for v in arr[gy, gx, :3]) in (rgb("ouro3"), rgb("ouro4"), rgb("ouro2")):
                arr[gy, gx, :3] = EXTRA["spark"]

        frames.append(arr)

    return frames, durations


def draw_starburst(canvas: np.ndarray, cx: int, cy: int, radius: int, color: tuple[int, int, int], diag_scale: float = 0.65) -> None:
    """Desenha estrela luminosa de 8 pontas em pixel art no canvas RGB."""
    h, w, _ = canvas.shape
    for d in range(1, radius + 1):
        for dx, dy in ((d, 0), (-d, 0), (0, d), (0, -d)):
            x, y = cx + dx, cy + dy
            if 0 <= x < w and 0 <= y < h:
                canvas[y, x] = color
    diag_r = int(round(radius * diag_scale))
    for d in range(1, diag_r + 1):
        for dx, dy in ((d, d), (-d, d), (d, -d), (-d, -d)):
            x, y = cx + dx, cy + dy
            if 0 <= x < w and 0 <= y < h:
                canvas[y, x] = color
    if 0 <= cx < w and 0 <= cy < h:
        canvas[cy, cx] = EXTRA["spark"]


def draw_pixel_sparkle(canvas: np.ndarray, cx: int, cy: int, size: int, color: tuple[int, int, int]) -> None:
    """Desenha brilhinho 4-pontas pequeno (size 1=ponto, 2=cruz 3x3, 3=cruz 5x5)."""
    h, w, _ = canvas.shape
    if size <= 1:
        if 0 <= cx < w and 0 <= cy < h:
            canvas[cy, cx] = color
        return
    for d in range(size):
        c = EXTRA["spark"] if d == 0 else color
        for dx, dy in ((d, 0), (-d, 0), (0, d), (0, -d)):
            x, y = cx + dx, cy + dy
            if 0 <= x < w and 0 <= y < h:
                canvas[y, x] = c


def draw_lootbox(
    canvas: np.ndarray,
    cx: int,
    cy: int,
    lid_lift: int = 0,
    seam_glow: int = 0,
    shake_x: int = 0,
    glow_mode: bool = False,
) -> None:
    """Desenha o presente/lootbox natalino Pyxie (32x28 nativo) com laco dourado, gema rubi e contorno ink."""
    h, w, _ = canvas.shape
    bx = cx + shake_x
    by = cy

    def px(x: int, y: int, c: tuple[int, int, int]) -> None:
        if 0 <= x < w and 0 <= y < h:
            canvas[y, x] = c

    def rect(x0: int, y0: int, x1: int, y1: int, c: tuple[int, int, int]) -> None:
        x0c, x1c = max(0, min(x0, x1)), min(w - 1, max(x0, x1))
        y0c, y1c = max(0, min(y0, y1)), min(h - 1, max(y0, y1))
        if x0c <= x1c and y0c <= y1c:
            canvas[y0c : y1c + 1, x0c : x1c + 1] = c

    ink = rgb("ink")
    box_dark = rgb("vinho1")
    box_mid = rgb("vinho2")
    box_bright = rgb("vinho3")
    box_hi = rgb("wineLight")
    gold1 = rgb("ouro1")
    gold2 = rgb("ouro2")
    gold3 = rgb("ouro3")
    gold4 = rgb("ouro4")

    # Corpo inferior da caixa: x in [bx-13, bx+13] (27 px), y in [by-3, by+12] (16 px)
    rect(bx - 14, by - 4, bx + 14, by + 13, ink)
    rect(bx - 13, by - 3, bx + 13, by + 12, box_mid)
    # Sombreamento lateral e destaque na borda superior
    rect(bx - 13, by - 3, bx - 10, by + 12, box_bright)
    rect(bx + 9, by - 3, bx + 13, by + 12, box_dark)
    rect(bx - 13, by + 9, bx + 13, by + 12, box_dark)
    # Fita dourada vertical central (largura 5 px)
    rect(bx - 2, by - 3, bx + 2, by + 12, gold2)
    rect(bx - 1, by - 3, bx + 1, by + 12, gold3)
    px(bx, by, gold4)
    # Faixa dourada horizontal sutil
    rect(bx - 13, by + 3, bx + 13, by + 5, gold2)
    rect(bx - 13, by + 4, bx + 13, by + 4, gold3)
    rect(bx - 2, by + 3, bx + 2, by + 5, gold4)

    # Fenda de luz dourada quando a caixa esta prestes a abrir
    if seam_glow > 0:
        glow_top = by - 4 - min(seam_glow, 4)
        rect(bx - 12, glow_top, bx + 12, by - 3, gold3 if seam_glow == 1 else gold4)
        if seam_glow >= 2:
            rect(bx - 8, glow_top, bx + 8, by - 3, EXTRA["spark"])
            # Raios vazando pra cima
            for rx in (-6, 0, 6):
                for ry in range(1, seam_glow * 3 + 2):
                    px(bx + rx, glow_top - ry, EXTRA["spark"] if ry <= 3 else gold4)

    # Tampa da caixa (levanta conforme lid_lift): largura 31 px (x in [bx-15, bx+15]), altura 7 px
    ly = by - 10 - lid_lift
    rect(bx - 16, ly - 1, bx + 16, ly + 6, ink)
    rect(bx - 15, ly, bx + 15, ly + 5, box_bright if glow_mode else box_mid)
    rect(bx - 15, ly, bx + 15, ly + 1, box_hi if glow_mode else box_bright)
    rect(bx + 10, ly + 1, bx + 15, ly + 5, box_dark)
    # Fita dourada da tampa
    rect(bx - 2, ly, bx + 2, ly + 5, gold3)
    rect(bx - 1, ly, bx + 1, ly + 5, gold4)
    # Filete de ouro inferior da tampa
    rect(bx - 15, ly + 5, bx + 15, ly + 5, gold1)

    # Laco ornamentado no topo da tampa (simetrico!)
    bow_y = ly - 1
    # Contorno ink do laco
    rect(bx - 9, bow_y - 5, bx - 3, bow_y, ink)
    rect(bx + 3, bow_y - 5, bx + 9, bow_y, ink)
    rect(bx - 3, bow_y - 4, bx + 3, bow_y, ink)
    # Loop esquerdo e direito preenchidos em ouro
    rect(bx - 8, bow_y - 4, bx - 3, bow_y - 1, gold3)
    rect(bx - 7, bow_y - 3, bx - 4, bow_y - 2, gold4)
    rect(bx + 3, bow_y - 4, bx + 8, bow_y - 1, gold3)
    rect(bx + 4, bow_y - 3, bx + 7, bow_y - 2, gold4)
    # No central + gema Pyxie rubi
    rect(bx - 2, bow_y - 3, bx + 2, bow_y, gold4)
    px(bx, bow_y - 2, rgb("wineNeon"))
    px(bx, bow_y - 3, rgb("wineLight"))

    # Contorno luminoso externo sutil em momentos de carga
    if glow_mode:
        for gx in range(bx - 14, bx + 15, 4):
            px(gx, by + 13, gold4)


def render_gacha_backdrop(frame_idx: int, pulse: float) -> np.ndarray:
    """Fundo 96x96 opaco noite-veludo com aura radial em dithering Bayer4x4 e estrelinhas."""
    size = 96
    yy, xx = np.mgrid[0:size, 0:size]
    dist = np.sqrt((xx - 48) ** 2 + (yy - 48) ** 2)
    bayer = BAYER4[yy % 4, xx % 4]

    canvas = np.zeros((size, size, 3), dtype=np.uint8)
    canvas[:, :] = rgb("ink")

    # Gradiente radial suave sem degrau duro
    norm = np.clip(1.0 - dist / (46.0 + 8.0 * pulse), 0.0, 1.0)
    level = norm * (2.6 + 1.4 * pulse) + bayer * 0.85

    canvas[level >= 1.1] = rgb("night")
    canvas[level >= 1.85] = rgb("plum")
    canvas[level >= 2.65] = rgb("ame0")
    canvas[level >= 3.35] = rgb("ame1")
    if pulse > 0.7:
        canvas[level >= 3.95] = rgb("ame2")

    # Estrelinhas fixas no fundo que cintilam lentamente
    stars = [
        (10, 14, rgb("prata3")),
        (84, 16, rgb("ouro3")),
        (14, 78, rgb("ame4")),
        (82, 80, rgb("cia4")),
        (22, 26, rgb("ouro2")),
        (74, 24, rgb("wineLight")),
        (18, 52, rgb("prata4")),
        (78, 56, rgb("ouro3")),
        (48, 8, rgb("ouro4")),
    ]
    for idx, (sx, sy, sc) in enumerate(stars):
        phase = (frame_idx + idx * 3) % 12
        if phase in (0, 1, 2):
            canvas[sy, sx] = EXTRA["spark"]
        elif phase in (3, 4, 5, 6, 7):
            canvas[sy, sx] = sc
        # senao fica apagada por 4 quadros (cintilar natural)

    return canvas


def blit_rgba_on_rgb(dst: np.ndarray, src_rgba: np.ndarray, dx: int, dy: int) -> None:
    """Blit pixel-perfect (alpha > 127) de src_rgba sobre dst RGB."""
    sh, sw, _ = src_rgba.shape
    dh, dw, _ = dst.shape
    x0, y0 = max(0, dx), max(0, dy)
    x1, y1 = min(dw, dx + sw), min(dh, dy + sh)
    if x0 >= x1 or y0 >= y1:
        return
    sx0, sy0 = x0 - dx, y0 - dy
    sx1, sy1 = sx0 + (x1 - x0), sy0 + (y1 - y0)
    sub = src_rgba[sy0:sy1, sx0:sx1]
    mask = sub[:, :, 3] > 127
    dst_slice = dst[y0:y1, x0:x1]
    dst_slice[mask] = sub[:, :, :3][mask]


def draw_circle_points(canvas: np.ndarray, cx: int, cy: int, r: int, color: tuple[int, int, int], step: int = 1) -> None:
    h, w, _ = canvas.shape
    pts = sorted(circulo_pontos(r), key=lambda p: math.atan2(p[1], p[0]))
    for i, (dx, dy) in enumerate(pts):
        if i % step == 0:
            x, y = cx + dx, cy + dy
            if 0 <= x < w and 0 <= y < h:
                canvas[y, x] = color


def build_gacha_frames(pisca_frames: list[np.ndarray]) -> tuple[list[np.ndarray], list[int]]:
    """Constroi os 28 quadros 96x96 RGBA da animacao Lootbox Gacha Flutuante -> Medalhao Pisca-Pisca."""
    # Prepara medalhao 2x (66x66) para cada um dos 8 quadros pisca
    pisca_2x = [
        np.array(Image.fromarray(f, "RGBA").resize((66, 66), Image.Resampling.NEAREST))
        for f in pisca_frames
    ]

    frames: list[np.ndarray] = []
    durations: list[int] = []

    # --- FASE 1 (Frames 0..7): Lootbox flutuante brilhante carregando + tremendo ---
    shakes_x = [0, 0, -1, 1, -1, 2, -2, 2]
    bobs_y = [0, -1, -2, -1, 0, -1, -2, -1]
    ring_radii = [38, 35, 32, 29, 26, 23, 20, 18]
    ring_steps = [3, 3, 2, 2, 2, 1, 1, 1]
    seam_glows = [0, 0, 0, 1, 1, 2, 3, 4]
    lid_lifts = [0, 0, 0, 1, 1, 2, 3, 5]

    for i in range(8):
        pulse = 0.25 + 0.09 * i
        bg = render_gacha_backdrop(i, pulse)

        # Sombra/aura flutuante sob a caixa (y = 74..76)
        shadow_rx = 16 - (1 if bobs_y[i] <= -2 else 0)
        for sx in range(48 - shadow_rx, 48 + shadow_rx + 1):
            bg[75, sx] = rgb("plumHi")
            if abs(sx - 48) <= shadow_rx - 4:
                bg[74, sx] = rgb("ame1")
                bg[76, sx] = rgb("ame0")

        # Anel magico contraindo em volta da lootbox
        ring_col = rgb("ouro4") if i >= 5 else (rgb("ouro3") if i >= 2 else rgb("ame3"))
        draw_circle_points(bg, 48, 52 + bobs_y[i], ring_radii[i], ring_col, step=ring_steps[i])

        # Particulas de brilho subindo ao redor
        for k in range(4):
            px_s = 24 + ((k * 17 + i * 3) % 48)
            py_s = 72 - ((i * 5 + k * 11) % 42)
            draw_pixel_sparkle(bg, px_s, py_s, 2 if (i + k) % 2 == 0 else 1, rgb("ouro4") if k % 2 == 0 else rgb("wineLight"))

        draw_lootbox(
            bg,
            cx=48,
            cy=54 + bobs_y[i],
            lid_lift=lid_lifts[i],
            seam_glow=seam_glows[i],
            shake_x=shakes_x[i],
            glow_mode=(i >= 4),
        )

        rgba = np.dstack([bg, np.full((96, 96, 1), 255, dtype=np.uint8)])
        frames.append(rgba)
        durations.append(105)

    # --- FASE 2 (Frames 8..12): Abertura + Explosao Estelar Gacha + Pop do Medalhao ---
    # Frame 8: Tampa salta + jorro dourado brilhante saindo da abertura da caixa
    bg8 = render_gacha_backdrop(8, 1.0)
    draw_starburst(bg8, 48, 46, 36, rgb("ouro3"), diag_scale=0.72)
    draw_lootbox(bg8, cx=48, cy=58, lid_lift=15, seam_glow=4, shake_x=0, glow_mode=True)
    # Jorro estelar saindo de dentro da caixa entre a base e a tampa aberta
    for dx in range(-9, 10):
        for dy in range(44, 54):
            if abs(dx) + abs(dy - 49) <= 9:
                bg8[dy, 48 + dx] = EXTRA["spark"] if abs(dx) <= 4 and abs(dy - 49) <= 2 else rgb("ouro4")
    frames.append(np.dstack([bg8, np.full((96, 96, 1), 255, dtype=np.uint8)]))
    durations.append(90)

    # Frame 9: Pico da explosao estelar festiva (dither dourado/rosa suave, sem flash branco solido)
    bg9 = render_gacha_backdrop(9, 1.15)
    yy, xx = np.mgrid[0:96, 0:96]
    dist9 = np.sqrt((xx - 48) ** 2 + (yy - 48) ** 2)
    bayer = BAYER4[yy % 4, xx % 4]
    bloom = (1.0 - np.clip(dist9 / 34.0, 0.0, 1.0)) * 2.4 + bayer * 0.8
    bg9[bloom >= 1.35] = rgb("wineLight")
    bg9[bloom >= 1.85] = rgb("ouro4")
    bg9[bloom >= 2.35] = EXTRA["spark"]
    draw_starburst(bg9, 48, 48, 42, EXTRA["spark"], diag_scale=0.8)
    draw_circle_points(bg9, 48, 48, 26, rgb("ouro4"), step=1)
    draw_circle_points(bg9, 48, 48, 36, rgb("wineLight"), step=2)
    for ang_deg in range(0, 360, 45):
        rad = math.radians(ang_deg + 15)
        sx = int(round(48 + 32 * math.cos(rad)))
        sy = int(round(48 + 32 * math.sin(rad)))
        draw_pixel_sparkle(bg9, sx, sy, 2, rgb("cia4") if ang_deg % 90 == 0 else rgb("ouro4"))
    frames.append(np.dstack([bg9, np.full((96, 96, 1), 255, dtype=np.uint8)]))
    durations.append(95)

    # Frame 10: Medalhao surge em 1x (33x33) no meio de ondas expansivas + confetes pixelados
    bg10 = render_gacha_backdrop(10, 0.95)
    draw_starburst(bg10, 48, 48, 36, rgb("ouro3"), diag_scale=0.7)
    draw_circle_points(bg10, 48, 48, 34, rgb("ouro4"), step=2)
    draw_circle_points(bg10, 48, 48, 42, rgb("wineLight"), step=3)
    blit_rgba_on_rgb(bg10, pisca_frames[0], 48 - 16, 48 - 16)
    for ang_deg, col in ((20, rgb("ouro4")), (75, rgb("cia4")), (140, rgb("wineLight")), (205, rgb("verde4")), (260, rgb("ouro4")), (320, rgb("wineLight"))):
        rad = math.radians(ang_deg)
        draw_pixel_sparkle(bg10, int(round(48 + 28 * math.cos(rad))), int(round(48 + 28 * math.sin(rad))), 3, col)
    frames.append(np.dstack([bg10, np.full((96, 96, 1), 255, dtype=np.uint8)]))
    durations.append(100)

    # Frame 11: Medalhao explode para tamanho final 2x (66x66) com leve impulso acima (-2 px)
    bg11 = render_gacha_backdrop(11, 0.85)
    draw_starburst(bg11, 48, 46, 43, rgb("ouro4"), diag_scale=0.8)
    draw_circle_points(bg11, 48, 46, 40, rgb("ouro3"), step=2)
    blit_rgba_on_rgb(bg11, pisca_2x[1], 15, 13)
    for sx, sy, sc in ((11, 14, rgb("ouro4")), (84, 15, rgb("wineLight")), (12, 79, rgb("cia4")), (83, 78, rgb("verde4"))):
        draw_pixel_sparkle(bg11, sx, sy, 3, sc)
    frames.append(np.dstack([bg11, np.full((96, 96, 1), 255, dtype=np.uint8)]))
    durations.append(110)

    # Frame 12: Assenta no centro com brilhos cardeais
    bg12 = render_gacha_backdrop(12, 0.72)
    draw_starburst(bg12, 48, 45, 39, rgb("ouro3"), diag_scale=0.72)
    blit_rgba_on_rgb(bg12, pisca_2x[2], 15, 12)
    for sx, sy, sc in ((14, 18, EXTRA["spark"]), (81, 19, rgb("ouro4")), (15, 73, rgb("wineLight")), (80, 74, rgb("cia4"))):
        draw_pixel_sparkle(bg12, sx, sy, 2, sc)
    frames.append(np.dstack([bg12, np.full((96, 96, 1), 255, dtype=np.uint8)]))
    durations.append(115)

    # --- FASE 3 (Frames 13..27): Vitrine Flutuante com Pisca-Pisca Funcional + Aura Orbital ---
    # 15 quadros a 140ms; fase do pisca alterna a cada 2 quadros (~280ms por estado -> ~1.78 Hz <= 3/s)
    showcase_bobs = [0, -1, -2, -2, -1, 0, 1, 2, 2, 1, 0, -1, -2, -1, 0]
    orbit_colors = [rgb("ouro4"), rgb("wineLight"), rgb("cia4"), rgb("verde4")]

    for j in range(15):
        f_idx = 13 + j
        bob = showcase_bobs[j]
        bg = render_gacha_backdrop(f_idx, 0.55 + 0.12 * math.sin(j * 0.7))

        # Sombra/reflexo flutuante embaixo (y=86..88) respirando conforme altitude bob
        refl_w = 18 - max(0, -bob) * 2
        for rx in range(48 - refl_w, 48 + refl_w + 1):
            bg[87, rx] = rgb("plumHi")
            if abs(rx - 48) <= refl_w - 5:
                bg[86, rx] = rgb("ame2") if j % 4 < 2 else rgb("ouro2")

        # Aura radial dourada girando discretamente atras do medalhao
        ray_r = 39 if j % 2 == 0 else 36
        draw_starburst(bg, 48, 45 + bob, ray_r, rgb("ouro2") if j % 2 == 0 else rgb("ame3"), diag_scale=0.82)

        # Halo fino pontilhado atras do aro (r=36)
        draw_circle_points(bg, 48, 45 + bob, 36, rgb("ouro3") if j % 3 == 0 else rgb("ame2"), step=4)

        # Medalhao 2x (66x66) flutuando com pisca-pisca funcional!
        pisca_idx = (j // 2) % len(pisca_2x)
        blit_rgba_on_rgb(bg, pisca_2x[pisca_idx], 15, 12 + bob)

        # 4 brilhos orbitando em volta do medalhao + neve suave caindo
        for k in range(4):
            ang = (j * 0.42) + k * (math.pi / 2.0)
            ox = int(round(48 + 38 * math.cos(ang)))
            oy = int(round(45 + bob + 38 * math.sin(ang)))
            draw_pixel_sparkle(bg, ox, oy, 2 if (j + k) % 2 == 0 else 1, orbit_colors[k])

        for snow_i, (sx0, spd) in enumerate(((10, 3), (28, 2), (69, 3), (86, 2))):
            ny = (f_idx * spd * 2 + snow_i * 19) % 94
            nx = sx0 + ((j + snow_i) % 3 - 1)
            if 0 <= nx < 96 and (nx < 14 or nx > 82 or ny < 10 or ny > 80):
                bg[ny, nx] = rgb("prata4")

        frames.append(np.dstack([bg, np.full((96, 96, 1), 255, dtype=np.uint8)]))
        durations.append(145)

    return frames, durations


def save_indexed_gif(
    frames_rgba: list[np.ndarray],
    out_path: Path,
    scale: int,
    durations_ms: list[int],
    transparent: bool,
) -> dict:
    """Salva GIF89a com paleta global unica (sem dithering/quantizacao automatica) e escala inteira NEAREST."""
    colors_set: set[tuple[int, int, int]] = set()
    for fr in frames_rgba:
        mask = fr[:, :, 3] > 127 if transparent else np.ones(fr.shape[:2], dtype=bool)
        for c in np.unique(fr[:, :, :3][mask].reshape(-1, 3), axis=0):
            colors_set.add((int(c[0]), int(c[1]), int(c[2])))

    palette_list = sorted(colors_set)
    start_idx = 1 if transparent else 0
    if len(palette_list) + start_idx > 256:
        raise ValueError(f"Paleta excede 256 cores: {len(palette_list) + start_idx}")

    # Monta tabela flat RGB de 768 bytes para Image.putpalette
    flat_palette: list[int] = [0, 0, 0] if transparent else []
    color_to_idx: dict[tuple[int, int, int], int] = {}
    for offset, c in enumerate(palette_list):
        idx = start_idx + offset
        color_to_idx[c] = idx
        flat_palette.extend(c)
    while len(flat_palette) < 768:
        flat_palette.extend((0, 0, 0))

    p_frames: list[Image.Image] = []
    for fr in frames_rgba:
        h, w, _ = fr.shape
        # Mapeamento vetorizado exato RGB -> uint8
        packed = (
            (fr[:, :, 0].astype(np.uint32) << 16)
            | (fr[:, :, 1].astype(np.uint32) << 8)
            | fr[:, :, 2].astype(np.uint32)
        )
        idx_arr = np.zeros((h, w), dtype=np.uint8)
        for (r, g, b), pidx in color_to_idx.items():
            key = (r << 16) | (g << 8) | b
            idx_arr[packed == key] = pidx
        if transparent:
            idx_arr[fr[:, :, 3] <= 127] = 0

        pil_p = Image.fromarray(idx_arr, mode="P")
        pil_p.putpalette(flat_palette)
        if scale != 1:
            pil_p = pil_p.resize((w * scale, h * scale), Image.Resampling.NEAREST)
        p_frames.append(pil_p)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    save_kwargs = {
        "save_all": True,
        "append_images": p_frames[1:],
        "duration": durations_ms,
        "loop": 0,
        "disposal": 2,
        "optimize": False,
    }
    if transparent:
        save_kwargs["transparency"] = 0

    p_frames[0].save(out_path, **save_kwargs)

    raw_bytes = out_path.read_bytes()
    return {
        "file": str(out_path),
        "header": raw_bytes[:6].decode("ascii", errors="replace"),
        "frames": len(p_frames),
        "size_px": [p_frames[0].width, p_frames[0].height],
        "palette_colors": len(palette_list),
        "bytes": len(raw_bytes),
        "kb": round(len(raw_bytes) / 1024.0, 2),
        "transparent": transparent,
    }


def make_contact_sheet(
    frames_rgba: list[np.ndarray],
    title: str,
    cols: int,
    scale: int,
    bg_rgb: tuple[int, int, int] = (49, 51, 56),
) -> Image.Image:
    """Gera prancha numerada F0..Fn para inspecao visual quadro a quadro."""
    fh, fw = frames_rgba[0].shape[:2]
    cw, ch = fw * scale, fh * scale
    pad_x, pad_y = 14, 24
    margin = 20
    header_h = 46
    rows = math.ceil(len(frames_rgba) / cols)

    w = margin * 2 + cols * cw + (cols - 1) * pad_x
    h = margin + header_h + rows * (ch + pad_y) + margin

    sheet = Image.new("RGB", (w, h), (16, 11, 24))
    draw = ImageDraw.Draw(sheet)
    draw.text((margin, 14), title, fill=(245, 215, 122))
    draw.text((margin, 32), f"{len(frames_rgba)} quadros | nativo {fw}x{fh} | preview {scale}x NEAREST", fill=(185, 178, 210))

    for idx, fr in enumerate(frames_rgba):
        r = idx // cols
        c = idx % cols
        x0 = margin + c * (cw + pad_x)
        y0 = margin + header_h + r * (ch + pad_y)
        draw.rectangle([x0 - 2, y0 - 2, x0 + cw + 1, y0 + ch + 1], fill=bg_rgb, outline=(74, 68, 87))
        up = Image.fromarray(fr, "RGBA").resize((cw, ch), Image.Resampling.NEAREST)
        sheet.paste(up, (x0, y0), up)
        draw.text((x0 + 2, y0 + ch + 4), f"F{idx}", fill=(230, 225, 238))

    return sheet


def main() -> int:
    pisca_frames, pisca_durs = build_pisca_frames()
    gacha_frames, gacha_durs = build_gacha_frames(pisca_frames)

    rel = P.Relatorio("insignia_natal_2026_animada")

    # P9 quadros
    rel.add("P9 quadros", "pisca_33x33", P.quadros(pisca_frames, pe_fixo=True, tol_pe=0))
    rel.add("P9 quadros", "gacha_96x96", P.quadros(gacha_frames, pe_fixo=True, tol_pe=0))

    # P10 paleta em todos os quadros (0 pixels semitransparentes)
    pisca_semi = sum(int(((f[:, :, 3] > 0) & (f[:, :, 3] < 255)).sum()) for f in pisca_frames)
    gacha_semi = sum(int(((f[:, :, 3] > 0) & (f[:, :, 3] < 255)).sum()) for f in gacha_frames)
    rel.add("P10 paleta", "pisca_f0", P.paleta(pisca_frames[0], maximo=32))
    rel.add("P10 paleta", "gacha_pico_f9", P.paleta(gacha_frames[9], maximo=32))
    rel.add("P10 paleta", "zero_semi_todos_quadros", {
        "pisca_semitransparentes": pisca_semi,
        "gacha_semitransparentes": gacha_semi,
        "ok": pisca_semi == 0 and gacha_semi == 0,
    })

    # Verificacao anti-strobe (<= 3 flashes/s)
    min_pisca_ms = min(pisca_durs)
    pisca_hz = 1000.0 / (min_pisca_ms * 2.0)  # alterna a cada quadro -> ciclo completo = 2 frames
    gacha_toggle_ms = min(gacha_durs[13:]) * 2
    gacha_hz = 1000.0 / (gacha_toggle_ms * 2.0)
    rel.add("P12 anti_strobe", "taxa_alternancia", {
        "pisca_toggle_hz": round(pisca_hz, 2),
        "gacha_showcase_hz": round(gacha_hz, 2),
        "ok": pisca_hz <= 3.0 and gacha_hz <= 3.0,
    })

    PUBLIC_BADGES.mkdir(parents=True, exist_ok=True)
    REVIEW_OUT.mkdir(parents=True, exist_ok=True)

    gif_exports = [
        save_indexed_gif(pisca_frames, PUBLIC_BADGES / "natal-2026-pisca-33px.gif", scale=1, durations_ms=pisca_durs, transparent=True),
        save_indexed_gif(pisca_frames, PUBLIC_BADGES / "natal-2026-pisca-132px.gif", scale=4, durations_ms=pisca_durs, transparent=True),
        save_indexed_gif(pisca_frames, PUBLIC_BADGES / "natal-2026-pisca-264px.gif", scale=8, durations_ms=pisca_durs, transparent=True),
        save_indexed_gif(gacha_frames, PUBLIC_BADGES / "natal-2026-gacha.gif", scale=4, durations_ms=gacha_durs, transparent=False),
    ]

    pisca_sheet = make_contact_sheet(
        pisca_frames,
        "FORJA PIXEL ART - NATAL 2026 PISCA-PISCA FUNCIONAL (8F @ 180ms)",
        cols=4,
        scale=4,
    )
    pisca_sheet_path = REVIEW_OUT / "natal-2026-pisca-frames.png"
    pisca_sheet.save(pisca_sheet_path)

    gacha_sheet = make_contact_sheet(
        gacha_frames,
        "FORJA PIXEL ART - LOOTBOX GACHA NATAL 2026 FLUTUANTE (28F -> 384x384)",
        cols=7,
        scale=2,
        bg_rgb=(11, 7, 16),
    )
    gacha_sheet_path = REVIEW_OUT / "natal-2026-gacha-frames.png"
    gacha_sheet.save(gacha_sheet_path)

    audit = {
        "relatorio": rel.json(),
        "gifs": gif_exports,
    }
    audit_path = REVIEW_OUT / "natal-2026-anim-audit.json"
    audit_path.write_text(json.dumps(audit, indent=2, ensure_ascii=False), encoding="utf-8")

    if ARTIFACT_DIR.exists():
        for src, name in (
            (PUBLIC_BADGES / "natal-2026-gacha.gif", "natal-2026-gacha.gif"),
            (PUBLIC_BADGES / "natal-2026-pisca-264px.gif", "natal-2026-pisca-264px.gif"),
            (PUBLIC_BADGES / "natal-2026-pisca-132px.gif", "natal-2026-pisca-132px.gif"),
            (pisca_sheet_path, "natal-2026-pisca-frames.png"),
            (gacha_sheet_path, "natal-2026-gacha-frames.png"),
            (audit_path, "natal-2026-anim-audit.json"),
        ):
            shutil.copy2(src, ARTIFACT_DIR / name)

    print(json.dumps(audit, indent=2, ensure_ascii=False))
    if not rel.ok:
        print("FALHA NOS PORTOES:", rel.falhas(), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
