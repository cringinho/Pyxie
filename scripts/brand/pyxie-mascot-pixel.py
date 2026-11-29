# -*- coding: utf-8 -*-
"""
Pyxie Mascote Corpo Inteiro em Pixel Art v3 (Forja) — Mascote Chibi Organico (128x160 nativo -> 256x320).
Refeita seguindo pesquisa web (Slynyrd cabelo/curvas chibi, Cure/Lospec sel-out & cluster shading,
Saint11 respiracao organica/assimetria) e auditoria automatizada (auditor_pyxie_pixel.py):
- Silhueta unificada com 1 contorno externo limpo (#160E24): zero "montes de recorte" e zero contornos internos nos bracos.
- Cabeca estilo mochi arredondada (superelipse suave, nem quadrada nem bola rigida).
- Franja ondulada e cabelo com fluxo curvo acima da camada do rosto (nunca corta nas reacoes).
- Touca unica continua com aba canelada acompanhando a curvatura, lacinho roxo inclinado legivel e brasao morcego com asinhas curvas.
- Agasalho curvo fluido com golas reais dobradas (sem triangulos cinzas soltos na camisa).
- Varinha perfeitamente reta (#AC35E3 oficial de pyxie-hero.png) acenando suavemente.
- Pernas naturalmente assimetricas em pose relaxada com botas firmes no chao.
- Mantem as asas feericas organicas aprovadas pelo dono.
"""
from __future__ import annotations

import argparse
import math
import os
import shutil
import sys
import numpy as np
from PIL import Image

FORJA_ROOT = r'E:\BRAIN\forja'
if os.path.isdir(FORJA_ROOT) and FORJA_ROOT not in sys.path:
    sys.path.insert(0, FORJA_ROOT)

from motor.pixelart.nucleo.tela import Tela, cor, texto_grande  # noqa: E402
from motor.pixelart import saida as forja_saida  # noqa: E402

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from auditor_pyxie_pixel import run_pyxie_audit  # noqa: E402

CW, CH = 128, 160
SCALE = 2

PAL = {
    'OUT': '#160E24',       # contorno externo obsidiana-violeta
    'LINE': '#2A1E3D',      # traco interno suave (pregas, costura, dobras)
    'SKIN': '#FFFFFF',      # pele / blusa branco puro
    'SKIN_SH': '#EFE7FA',   # sombra fria suave sob franja/queixo/saia
    'HAT_DK': '#201C29',    # touca / jaqueta sombra
    'HAT': '#2E2A38',       # touca / jaqueta base
    'HAT_HI': '#433D52',    # touca / jaqueta luz suave
    'CUFF_DK': '#524D5E',   # aba touca / gola dobrada / brinco sombra
    'CUFF': '#6E697A',      # aba / gola base
    'CUFF_HI': '#8F899E',   # aba / gola / bico bota luz
    'HAIR_DK': '#171320',   # cabelo sombra
    'HAIR': '#241E2F',      # cabelo base
    'HAIR_HI': '#3A324D',   # brilho curvado no cabelo
    'PUR_DK': '#651F85',    # sombra oficial (#651F85 extraido de pyxie-hero)
    'PUR': '#AC35E3',       # roxo vibrante oficial (#AC35E3 de pyxie-hero)
    'PUR_HI': '#D080F8',    # lilas claro oficial (#D080F8 de pyxie-hero)
    'PUR_LT': '#F0D4FF',    # perola lilas (no do laco / brilho)
    'PINK_DK': '#DB2777',   # rosa intenso boca/corar
    'PINK': '#F472B6',      # nariz e blush suave
    'PINK_HI': '#FBCFE8',   # blush claro
    'RED_ANG': '#E11D48',   # rubor raiva (sticker angry.webp)
    'RED_LT': '#FDA4AF',
    # Asas feericas aprovadas pelo dono (Bezier curva + ciano na ponta)
    'W_OUT': '#4C1D95',
    'W_SH': '#9333EA',
    'W_MD': '#C084FC',
    'W_HI': '#F3E8FF',
    'W_CY': '#9EF0FF',
    # Brilhos magicos declarados
    'SPK_Y': '#FFE892',
    'SPK_C': '#9EF0FF',
    'SPK_P': '#FF88CC',
}

YY, XX = np.mgrid[0:CH, 0:CW]
PX = XX.astype(np.float64) + 0.5
PY = YY.astype(np.float64) + 0.5


def cubic_bezier(p0, p1, p2, p3, steps=28):
    pts = []
    for i in range(steps + 1):
        u = i / float(steps)
        m = 1.0 - u
        x = m**3 * p0[0] + 3 * m**2 * u * p1[0] + 3 * m * u**2 * p2[0] + u**3 * p3[0]
        y = m**3 * p0[1] + 3 * m**2 * u * p1[1] + 3 * m * u**2 * p2[1] + u**3 * p3[1]
        pts.append((x, y))
    return pts


def superellipse_mask(cx, cy, rx, ry, power=2.4, angle_deg=0.0):
    th = math.radians(angle_deg)
    ct, st = math.cos(th), math.sin(th)
    dx = PX - cx
    dy = PY - cy
    ux = dx * ct + dy * st
    uy = -dx * st + dy * ct
    return (np.abs(ux / rx) ** power + np.abs(uy / ry) ** power) <= 1.0


def capsule_mask(x0, y0, x1, y1, radius):
    vx, vy = x1 - x0, y1 - y0
    l2 = max(1e-6, vx * vx + vy * vy)
    t = np.clip(((PX - x0) * vx + (PY - y0) * vy) / l2, 0.0, 1.0)
    proj_x = x0 + t * vx
    proj_y = y0 + t * vy
    return ((PX - proj_x) ** 2 + (PY - proj_y) ** 2) <= radius * radius


def poly_mask(t: Tela, pts):
    return t.mascara_poli(pts)


def curve_stroke(t: Tela, pts, radius, col):
    m = np.zeros((CH, CW), dtype=bool)
    for (x0, y0), (x1, y1) in zip(pts[:-1], pts[1:]):
        m |= capsule_mask(x0, y0, x1, y1, radius)
    t.pintar(m, col)
    return m


def _paint(t: Tela, mask: np.ndarray, col):
    t.pintar(mask, col)


def _dilate4(mask: np.ndarray):
    viz = np.zeros_like(mask)
    viz[1:, :] |= mask[:-1, :]
    viz[:-1, :] |= mask[1:, :]
    viz[:, 1:] |= mask[:, :-1]
    viz[:, :-1] |= mask[:, 1:]
    return viz


def draw_approved_fairy_wings(flap, shimmer):
    """Mantem exatamente as asas feericas organicas aprovadas pelo dono, escaladas para 128x160."""
    t = Tela(CW, CH)
    cx = 63.0
    sy = 90.0
    up_dy = -6.2 * flap
    lo_dy = 3.4 * flap
    spread = 0.96 - 0.14 * max(0.0, flap) + 0.05 * min(0.0, flap)

    for side in (-1, 1):
        top_edge = cubic_bezier(
            (cx + side * 16, sy + 1),
            (cx + side * (32 * spread), sy - 18 + up_dy * 0.45),
            (cx + side * (51 * spread), sy - 25 + up_dy * 0.95),
            (cx + side * (54 * spread), sy - 17 + up_dy),
            26,
        )
        outer_arc = cubic_bezier(
            (cx + side * (54 * spread), sy - 17 + up_dy),
            (cx + side * (56 * spread), sy - 5 + up_dy * 0.7),
            (cx + side * (46 * spread), sy + 6 + up_dy * 0.35),
            (cx + side * (34 * spread), sy + 8 + up_dy * 0.15),
            22,
        )
        ret_arc = cubic_bezier(
            (cx + side * (34 * spread), sy + 8 + up_dy * 0.15),
            (cx + side * (25 * spread), sy + 9),
            (cx + side * 19, sy + 7),
            (cx + side * 16, sy + 1),
            12,
        )
        m_upper = poly_mask(t, top_edge + outer_arc[1:] + ret_arc[1:])
        _paint(t, m_upper, PAL['W_MD'])

        rx_dist = np.hypot((PX - (cx + side * 17.0)) / (38.0 * spread), (PY - (sy + 3.0)) / 28.0)
        _paint(t, m_upper & (rx_dist < 0.36), PAL['W_SH'])
        _paint(t, m_upper & (rx_dist > 0.56), PAL['W_HI'])
        if shimmer > -0.25:
            tip_dist = np.hypot((PX - (cx + side * 52.0 * spread)) / 9.2, (PY - (sy - 16.0 + up_dy * 0.85)) / 8.5)
            _paint(t, m_upper & (tip_dist < 0.88), PAL['W_CY'])

        for idx in (6, 12, 18):
            vx, vy = top_edge[idx]
            vx2, vy2 = cx + side * 19, sy + 3
            t.linha(vx * 0.65 + vx2 * 0.35, vy * 0.65 + vy2 * 0.35 + 2, vx2, vy2 + 1, PAL['W_SH'])

        lo_cx = cx + side * (34.0 * spread)
        lo_cy = sy + 15.0 + lo_dy * 0.65
        m_lower = superellipse_mask(lo_cx, lo_cy, 12.8 * spread, 8.2, power=2.1, angle_deg=side * -12)
        _paint(t, m_lower, PAL['W_MD'])
        _paint(t, superellipse_mask(lo_cx - side * 2.0, lo_cy - 1.2, 7.6 * spread, 4.8, power=2.0), PAL['W_HI'])
        if shimmer > 0.15:
            _paint(t, capsule_mask(lo_cx + side * 5.0, lo_cy + 1.0, lo_cx + side * 7.0, lo_cy + 2.0, 1.3), PAL['W_CY'])

    t.contorno(PAL['W_OUT'], diag=False, fora=True)
    return t


def build_character_pose(
    *,
    reaction='wink',
    torso_dy=0.0,
    torso_dx=0.0,
    head_dy=0.0,
    head_dx=0.0,
    hair_dy=0.0,
    bow_dy=0.0,
    pendant_dy=0.0,
    skirt_sway=0.0,
    arm_l_dx=0.0,
    arm_l_dy=0.0,
    arm_r_dx=0.0,
    arm_r_dy=0.0,
    wand_angle=-14.0,
    flap=0.0,
    shimmer=0.5,
    spark_phase=0,
    include_sparkles=True,
):
    """Constroi silhueta unificada de corpo inteiro sem contornos internos artificiais."""
    wings = draw_approved_fairy_wings(flap=flap, shimmer=shimmer)

    body = Tela(CW, CH)
    masks = {}

    cx = 62.0 + torso_dx
    hx = 62.0 + head_dx
    hy = 63.0 + head_dy

    # === 1. PERNAS ASSIMETRICAS & BOTAS FOFAS PLANTADAS NO CHAO (proporcao chibi curta de pyxie-hero) ===
    leg_l_path = cubic_bezier((cx - 10.5, 123 + torso_dy), (cx - 11.0, 128 + torso_dy * 0.5), (cx - 10.5, 132), (cx - 10.0, 136), 14)
    leg_r_path = cubic_bezier((cx + 9.5, 123 + torso_dy), (cx + 11.8, 128 + torso_dy * 0.5), (cx + 13.8, 132), (cx + 14.5, 136), 14)

    m_leg_l = np.zeros((CH, CW), dtype=bool)
    for (x0, y0), (x1, y1) in zip(leg_l_path[:-1], leg_l_path[1:]):
        m_leg_l |= capsule_mask(x0, y0, x1, y1, 6.8)
    m_leg_r = np.zeros((CH, CW), dtype=bool)
    for (x0, y0), (x1, y1) in zip(leg_r_path[:-1], leg_r_path[1:]):
        m_leg_r |= capsule_mask(x0, y0, x1, y1, 7.0)

    for m_leg, x_off in ((m_leg_l, 0), (m_leg_r, 2)):
        _paint(body, m_leg, PAL['SKIN'])
        _paint(body, m_leg & (PY < 128 + torso_dy), PAL['SKIN_SH'])
        fish = m_leg & ((((XX + YY + x_off) % 5) == 0) | (((XX - YY + x_off) % 5) == 0))
        _paint(body, fish, PAL['LINE'])

    # Botinhas fofas arredondadas curtas (apoiadas firmemente em y=144)
    m_boot_l = superellipse_mask(cx - 10.8, 139.8, 9.2, 4.9, power=2.3, angle_deg=1.5) & (PY <= 144.0)
    m_boot_r = superellipse_mask(cx + 14.8, 139.5, 9.6, 4.9, power=2.3, angle_deg=-5.5) & (PY <= 144.0)
    for m_b, bx, ang in ((m_boot_l, cx - 10.8, 1.5), (m_boot_r, cx + 14.8, -5.5)):
        _paint(body, m_b, PAL['HAT'])
        _paint(body, m_b & (PY > 141.6), PAL['HAT_DK'])
        _paint(body, superellipse_mask(bx - 0.5, 139.0, 4.8, 1.8, power=2.2, angle_deg=ang) & m_b, PAL['CUFF'])
        _paint(body, superellipse_mask(bx - 1.2, 138.4, 2.3, 0.9, power=2.0, angle_deg=ang) & m_b, PAL['CUFF_HI'])

    masks['leg_l'] = m_leg_l | m_boot_l
    masks['leg_r'] = m_leg_r | m_boot_r

    # === 2. SAIA PLISSADA CURVA & FOFINHA ===
    ty = 110.0 + torso_dy
    by = 125.0 + torso_dy
    skirt_l = cubic_bezier((cx - 19, ty), (cx - 24, (ty + by) * 0.5), (cx - 28 + skirt_sway, by - 3), (cx - 26 + skirt_sway, by), 14)
    skirt_bot = cubic_bezier((cx - 26 + skirt_sway, by), (cx - 9 + skirt_sway * 0.5, by + 3.8), (cx + 11 + skirt_sway * 0.5, by + 3.8), (cx + 27 + skirt_sway, by), 18)
    skirt_r = cubic_bezier((cx + 27 + skirt_sway, by), (cx + 27 + skirt_sway, by - 3), (cx + 24, (ty + by) * 0.5), (cx + 19, ty), 14)
    m_skirt = poly_mask(body, skirt_l + skirt_bot[1:] + skirt_r[1:])
    _paint(body, m_skirt, PAL['PUR'])
    _paint(body, m_skirt & (PX < cx + 3) & (PY < by - 2), PAL['PUR_HI'])
    for px0, px1 in ((-15, -18), (-5, -6), (5, 6), (15, 18)):
        p_pts = cubic_bezier((cx + px0, ty + 2), (cx + (px0 + px1) * 0.5, (ty + by) * 0.5), (cx + px1 + skirt_sway * 0.5, by - 2), (cx + px1 + skirt_sway, by + 1), 10)
        curve_stroke(body, p_pts, 0.65, PAL['PUR_DK'])

    # === 3. CORPO & AGASALHO CURVO UNIFICADO (SEM CONTORNOS INTERNOS NOS BRACOS!) ===
    jy = 96.0 + torso_dy
    m_shirt = superellipse_mask(cx, jy + 3, 13.0, 14.5, power=2.2)
    _paint(body, m_shirt, PAL['SKIN'])
    _paint(body, m_shirt & (PX > cx + 4), PAL['SKIN_SH'])

    j_left_curve = cubic_bezier((cx - 8, jy - 11), (cx - 21, jy - 8), (cx - 26, jy + 4), (cx - 25, jy + 17), 16)
    j_left_bot = cubic_bezier((cx - 25, jy + 17), (cx - 20, jy + 20), (cx - 11, jy + 19), (cx - 7, jy + 14), 10)
    j_left_in = cubic_bezier((cx - 7, jy + 14), (cx - 8.5, jy + 4), (cx - 9.5, jy - 6), (cx - 8, jy - 11), 12)
    m_jack_l = poly_mask(body, j_left_curve + j_left_bot[1:] + j_left_in[1:])

    j_right_curve = cubic_bezier((cx + 8, jy - 11), (cx + 21, jy - 8), (cx + 26, jy + 4), (cx + 25, jy + 17), 16)
    j_right_bot = cubic_bezier((cx + 25, jy + 17), (cx + 20, jy + 20), (cx + 11, jy + 19), (cx + 7, jy + 14), 10)
    j_right_in = cubic_bezier((cx + 7, jy + 14), (cx + 8.5, jy + 4), (cx + 9.5, jy - 6), (cx + 8, jy - 11), 12)
    m_jack_r = poly_mask(body, j_right_curve + j_right_bot[1:] + j_right_in[1:])

    arm_l_pts = cubic_bezier((cx - 18, jy - 5), (cx - 26 + arm_l_dx * 0.4, jy + 2 + arm_l_dy * 0.4), (cx - 31 + arm_l_dx * 0.8, jy + 8 + arm_l_dy * 0.8), (cx - 33 + arm_l_dx, jy + 12 + arm_l_dy), 12)
    m_sleeve_l = np.zeros((CH, CW), dtype=bool)
    for idx_p, ((x0, y0), (x1, y1)) in enumerate(zip(arm_l_pts[:-1], arm_l_pts[1:])):
        m_sleeve_l |= capsule_mask(x0, y0, x1, y1, 5.2 + idx_p * 0.16)

    grip_x, grip_y = cx + 33.0 + arm_r_dx, jy + 8.0 + arm_r_dy
    arm_r_pts = cubic_bezier((cx + 18, jy - 5), (cx + 24 + arm_r_dx * 0.4, jy - 1 + arm_r_dy * 0.4), (cx + 29 + arm_r_dx * 0.8, jy + 4 + arm_r_dy * 0.8), (grip_x, grip_y), 12)
    m_sleeve_r = np.zeros((CH, CW), dtype=bool)
    for idx_p, ((x0, y0), (x1, y1)) in enumerate(zip(arm_r_pts[:-1], arm_r_pts[1:])):
        m_sleeve_r |= capsule_mask(x0, y0, x1, y1, 5.2 + idx_p * 0.16)

    m_jacket_all = m_jack_l | m_jack_r | m_sleeve_l | m_sleeve_r
    _paint(body, m_jacket_all, PAL['HAT'])
    _paint(body, m_jacket_all & (PY < jy + 2) & (PX < cx + 10), PAL['HAT_HI'])
    _paint(body, m_jacket_all & ((PY > jy + 13) | (PX > cx + 23)), PAL['HAT_DK'])

    # Dobra real de lapela diagonal aberta do agasalho (como em pyxie-hero.png — forma de gola V larga)
    lap_l_pts = cubic_bezier((cx - 8, jy - 11), (cx - 17, jy - 9), (cx - 19, jy - 3), (cx - 13, jy + 3), 12) + \
                cubic_bezier((cx - 13, jy + 3), (cx - 10, jy - 2), (cx - 8, jy - 6), (cx - 8, jy - 11), 10)
    lap_r_pts = cubic_bezier((cx + 8, jy - 11), (cx + 17, jy - 9), (cx + 19, jy - 3), (cx + 13, jy + 3), 12) + \
                cubic_bezier((cx + 13, jy + 3), (cx + 10, jy - 2), (cx + 8, jy - 6), (cx + 8, jy - 11), 10)
    m_lap_l = poly_mask(body, lap_l_pts)
    m_lap_r = poly_mask(body, lap_r_pts)
    m_jacket_all |= m_lap_l | m_lap_r
    _paint(body, m_lap_l | m_lap_r, PAL['CUFF'])
    _paint(body, (m_lap_l | m_lap_r) & (PY < jy - 3), PAL['CUFF_HI'])
    curve_stroke(body, cubic_bezier((cx - 8, jy - 11), (cx - 16, jy - 8), (cx - 18, jy - 2), (cx - 13, jy + 3), 12), 0.55, PAL['LINE'])
    curve_stroke(body, cubic_bezier((cx + 8, jy - 11), (cx + 16, jy - 8), (cx + 18, jy - 2), (cx + 13, jy + 3), 12), 0.55, PAL['LINE'])
    curve_stroke(body, j_left_in, 0.55, PAL['LINE'])
    curve_stroke(body, j_right_in, 0.55, PAL['LINE'])

    # Maozinhas brancas arredondadas
    hand_l_cx, hand_l_cy = cx - 35.0 + arm_l_dx, jy + 13.5 + arm_l_dy
    m_hand_l = superellipse_mask(hand_l_cx, hand_l_cy, 4.8, 4.4, power=2.1)
    _paint(body, m_hand_l, PAL['SKIN'])
    _paint(body, capsule_mask(hand_l_cx - 1.6, hand_l_cy + 1.0, hand_l_cx - 1.0, hand_l_cy + 2.5, 0.45), PAL['LINE'])

    hand_r_cx, hand_r_cy = grip_x + 2.2, grip_y + 1.0
    m_hand_r = superellipse_mask(hand_r_cx, hand_r_cy, 4.6, 4.2, power=2.1)
    _paint(body, m_hand_r, PAL['SKIN'])

    # Choker com 2 tachinhas brancas BEM visivel logo abaixo do queixo + colar V com coracao
    choker_pts = cubic_bezier((cx - 10, jy - 10.5), (cx - 3, jy - 9.0), (cx + 3, jy - 9.0), (cx + 10, jy - 10.5), 10)
    curve_stroke(body, choker_pts, 1.5, PAL['OUT'])
    _paint(body, capsule_mask(cx - 3.8, jy - 9.5, cx - 3.2, jy - 9.5, 1.15), PAL['SKIN'])
    _paint(body, capsule_mask(cx + 3.2, jy - 9.5, cx + 3.8, jy - 9.5, 1.15), PAL['SKIN'])

    neck_v_l = cubic_bezier((cx - 6.8, jy - 8.5), (cx - 4.0, jy - 3.5), (cx - 1.5, jy + 0.5 + pendant_dy), (cx, jy + 3.0 + pendant_dy), 8)
    neck_v_r = cubic_bezier((cx + 6.8, jy - 8.5), (cx + 4.0, jy - 3.5), (cx + 1.5, jy + 0.5 + pendant_dy), (cx, jy + 3.0 + pendant_dy), 8)
    curve_stroke(body, neck_v_l, 0.55, PAL['LINE'])
    curve_stroke(body, neck_v_r, 0.55, PAL['LINE'])
    p_x, p_y = cx, jy + 4.5 + pendant_dy
    m_pend = (superellipse_mask(p_x - 1.5, p_y - 0.8, 1.8, 1.5, 2.0) |
              superellipse_mask(p_x + 1.5, p_y - 0.8, 1.8, 1.5, 2.0) |
              poly_mask(body, [(p_x - 3.0, p_y - 0.1), (p_x + 3.0, p_y - 0.1), (p_x, p_y + 3.4)]))
    _paint(body, m_pend, PAL['PUR_HI'])

    # Patches X (esq) e CORACAO BEM LEGIVEL (dir)
    px_cx, px_cy = cx - 17.0, jy + 11.5
    _paint(body, capsule_mask(px_cx - 2.6, px_cy - 2.6, px_cx + 2.6, px_cy + 2.6, 1.1), PAL['PUR'])
    _paint(body, capsule_mask(px_cx - 2.6, px_cy + 2.6, px_cx + 2.6, px_cy - 2.6, 1.1), PAL['PUR'])
    hp_cx, hp_cy = cx + 17.0, jy + 11.2
    m_hp = (superellipse_mask(hp_cx - 1.8, hp_cy - 1.1, 2.2, 1.9, 2.0) |
            superellipse_mask(hp_cx + 1.8, hp_cy - 1.1, 2.2, 1.9, 2.0) |
            poly_mask(body, [(hp_cx - 3.7, hp_cy - 0.2), (hp_cx + 3.7, hp_cy - 0.2), (hp_cx, hp_cy + 3.8)]))
    _paint(body, m_hp, PAL['PUR_HI'])

    masks['torso_jacket'] = m_jacket_all | m_shirt

    # === 4. VARINHA RIGIDAMENTE RETA APONTANDO PARA CIMA E FORA (+15 deg, fora das asas!) ===
    th_w = math.radians(wand_angle)
    dir_x, dir_y = math.sin(th_w), -math.cos(th_w)
    w_bot_x, w_bot_y = hand_r_cx - dir_x * 12.0, hand_r_cy - dir_y * 12.0
    w_top_x, w_top_y = hand_r_cx + dir_x * 32.0, hand_r_cy + dir_y * 32.0

    m_wand_shaft = capsule_mask(w_bot_x, w_bot_y, w_top_x, w_top_y, 1.85)
    _paint(body, m_wand_shaft, PAL['PUR'])
    _paint(body, capsule_mask(w_bot_x - 0.7, w_bot_y, w_top_x - 0.7, w_top_y, 0.8) & m_wand_shaft, PAL['PUR_HI'])
    _paint(body, m_hand_r, PAL['SKIN'])

    # Asinhas brancas curvas na ponta da varinha + separacao nitida
    for ws in (-1, 1):
        w_wing = cubic_bezier(
            (w_top_x + ws * 3, w_top_y + 1),
            (w_top_x + ws * 9, w_top_y - 3),
            (w_top_x + ws * 13, w_top_y + 1),
            (w_top_x + ws * 4, w_top_y + 4.5),
            12,
        )
        m_ww = poly_mask(body, w_wing)
        _paint(body, _dilate4(m_ww) & ~m_ww, PAL['OUT'])
        _paint(body, m_ww, PAL['SKIN'])

    # Brasao morcego na ponta da varinha em formato largo fiel a pyxie-hero.png
    m_wand_bat = (superellipse_mask(w_top_x, w_top_y + 0.5, 6.4, 3.8, 2.0) |
                  poly_mask(body, [(w_top_x - 6.0, w_top_y - 0.5), (w_top_x - 6.2, w_top_y - 4.8), (w_top_x - 1.2, w_top_y - 1.6)]) |
                  poly_mask(body, [(w_top_x + 6.0, w_top_y - 0.5), (w_top_x + 6.2, w_top_y - 4.8), (w_top_x + 1.2, w_top_y - 1.6)]))
    _paint(body, _dilate4(m_wand_bat) & ~m_wand_bat, PAL['OUT'])
    _paint(body, m_wand_bat, PAL['PUR'])
    _paint(body, m_wand_bat & (PY < w_top_y), PAL['PUR_HI'])
    _paint(body, capsule_mask(w_top_x - 2.2, w_top_y + 0.3, w_top_x - 2.2, w_top_y + 0.7, 0.85), PAL['OUT'])
    _paint(body, capsule_mask(w_top_x + 2.2, w_top_y + 0.3, w_top_x + 2.2, w_top_y + 0.7, 0.85), PAL['OUT'])

    masks['wand_shaft'] = m_wand_shaft & ~m_hand_r

    # === 5. CABELO TRASEIRO CURVO & CABECA MOCHI ARREDONDADA ===
    m_hair_back = (
        superellipse_mask(hx, hy - 2.5, 33.0, 23.5, power=2.3, angle_deg=-2.0) |
        superellipse_mask(hx - 24.5, hy + 11.0 + hair_dy, 10.5, 11.0, power=2.0, angle_deg=20.0) |
        superellipse_mask(hx + 24.5, hy + 10.0 + hair_dy, 10.5, 11.0, power=2.0, angle_deg=-20.0)
    )
    _paint(body, m_hair_back, PAL['HAIR_DK'])

    # Cabeca mochi redondinha larga nas bochechas e macia no queixo
    m_head = superellipse_mask(hx, hy + 1.5, 27.8, 19.6, power=2.4, angle_deg=-2.0)
    _paint(body, m_head, PAL['SKIN'])
    _paint(body, m_head & ((PY < hy - 7.5) | ((PX > hx + 15.0) & (PY > hy + 7.5))), PAL['SKIN_SH'])
    masks['head'] = m_head

    # === 6. ROSTO & 6 REACOES (DESENHADAS ANTES DA FRANJA ONDULADA!) ===
    ny = hy + 6.5
    nose_m = superellipse_mask(hx, ny, 2.2, 1.3, power=2.0)
    _paint(body, nose_m, PAL['PINK'])

    def draw_blush(wide=False, angry=False):
        if angry:
            # Rubor suave em elipse curvada na testa/bochechas (ZERO retangulo!)
            m_ang_lt = m_head & superellipse_mask(hx, hy - 2.0, 19.5, 9.0, 2.2)
            m_ang_dk = m_head & superellipse_mask(hx, hy - 4.0, 14.5, 5.5, 2.2)
            _paint(body, m_ang_lt, PAL['RED_LT'])
            _paint(body, m_ang_dk, PAL['RED_ANG'])
            return
        for s_b in (-1, 1):
            bx = hx + s_b * 15.0
            if wide:
                _paint(body, superellipse_mask(bx, ny + 4.5, 5.2, 2.6, 2.0), PAL['PINK_HI'])
                _paint(body, superellipse_mask(bx, ny + 5.0, 3.4, 1.6, 2.0), PAL['PINK'])
            else:
                _paint(body, superellipse_mask(bx, ny + 4.5, 3.6, 1.6, 2.0), PAL['PINK_HI'])
                for off in (-1.5, 1.5):
                    curve_stroke(body, [(bx + off - 0.8, ny + 5.6), (bx + off + 0.8, ny + 3.8)], 0.55, PAL['PINK'])

    def draw_big_eye(ex, ey, half=False, angry=False, tilt=0.0):
        ry_e = 4.2 if half else 5.2
        m_e = superellipse_mask(ex, ey + (1.0 if half else 0.0), 4.4, ry_e, power=2.1, angle_deg=tilt)
        if half:
            m_e &= (PY >= ey - 1.2)
        _paint(body, m_e, PAL['OUT'])
        # Brilho especular fofo + pontinho lilas sutil
        _paint(body, superellipse_mask(ex - 1.2, ey - (0.2 if half else 1.5), 1.4, 1.4, 2.0), PAL['SKIN'])
        if not half:
            _paint(body, capsule_mask(ex + 1.0, ey + 2.2, ex + 1.3, ey + 2.2, 0.7), PAL['PUR_HI'])
        # Cilinhos delicados no canto externo
        side_e = -1 if ex < hx else 1
        curve_stroke(body, [(ex + side_e * 3.8, ey + 3.0), (ex + side_e * 5.8, ey + 4.2)], 0.65, PAL['OUT'])
        if angry:
            curve_stroke(body, [(ex - side_e * 5.0, ey - 5.2), (ex + side_e * 5.0, ey - 2.2)], 1.0, PAL['OUT'])

    def draw_wink_eye(ex, ey, mirror=False):
        sd = -1 if not mirror else 1
        p_top = [(ex + sd * 5.2, ey - 3.6), (ex - sd * 3.8, ey + 0.2)]
        p_bot = [(ex - sd * 3.8, ey + 0.2), (ex + sd * 5.0, ey + 3.6)]
        curve_stroke(body, p_top, 0.95, PAL['OUT'])
        curve_stroke(body, p_bot, 0.95, PAL['OUT'])
        curve_stroke(body, [(ex + sd * 4.5, ey + 3.5), (ex + sd * 6.5, ey + 4.8)], 0.65, PAL['OUT'])

    if reaction == 'wink':
        draw_wink_eye(hx - 13.0, hy + 2.0, mirror=False)
        draw_big_eye(hx + 13.0, hy + 2.0, half=False, tilt=-4.0)
        draw_blush()
        smile = cubic_bezier((hx - 5.5, ny + 5.0), (hx - 2.0, ny + 7.4), (hx + 2.0, ny + 7.4), (hx + 5.5, ny + 5.0), 12)
        curve_stroke(body, smile, 0.85, PAL['OUT'])

    elif reaction == 'smug':
        draw_big_eye(hx - 13.0, hy + 2.0, half=True)
        draw_big_eye(hx + 13.0, hy + 2.0, half=True)
        draw_blush()
        s1 = cubic_bezier((hx - 5.5, ny + 5.2), (hx - 3.0, ny + 7.6), (hx - 1.0, ny + 7.2), (hx, ny + 5.2), 10)
        s2 = cubic_bezier((hx, ny + 5.2), (hx + 1.0, ny + 7.2), (hx + 3.0, ny + 7.6), (hx + 5.5, ny + 5.2), 10)
        curve_stroke(body, s1, 0.85, PAL['OUT'])
        curve_stroke(body, s2, 0.85, PAL['OUT'])

    elif reaction == 'happy':
        # Olhos > < alegres e boca rindo com presinha fofa estilo sticker happy.webp!
        draw_wink_eye(hx - 13.0, hy + 1.8, mirror=False)
        draw_wink_eye(hx + 13.0, hy + 1.8, mirror=True)
        draw_blush(wide=True)
        mouth_open = superellipse_mask(hx, ny + 7.2, 5.8, 3.8, power=2.2) & (PY >= ny + 5.0)
        _paint(body, mouth_open, PAL['PINK_DK'])
        _paint(body, superellipse_mask(hx, ny + 8.6, 3.6, 2.0, power=2.0) & mouth_open, PAL['PINK'])
        # Dente/presinha branca fofa
        _paint(body, capsule_mask(hx + 2.6, ny + 5.8, hx + 3.0, ny + 6.4, 0.85), PAL['SKIN'])
        curve_stroke(body, [(hx - 5.8, ny + 5.0), (hx + 5.8, ny + 5.0)], 0.75, PAL['OUT'])

    elif reaction == 'blush':
        draw_wink_eye(hx - 13.0, hy + 2.0, mirror=False)
        draw_wink_eye(hx + 13.0, hy + 2.0, mirror=True)
        draw_blush(wide=True)
        wavy = cubic_bezier((hx - 5.5, ny + 6.2), (hx - 2.5, ny + 4.2), (hx + 2.5, ny + 8.0), (hx + 5.5, ny + 5.8), 14)
        curve_stroke(body, wavy, 0.85, PAL['OUT'])

    elif reaction == 'grumpy':
        draw_blush(angry=True)
        draw_big_eye(hx - 12.5, hy + 2.5, half=False, angry=True)
        draw_big_eye(hx + 12.5, hy + 2.5, half=False, angry=True)
        frown = cubic_bezier((hx - 5.5, ny + 7.2), (hx - 2.0, ny + 4.8), (hx + 2.0, ny + 4.8), (hx + 5.5, ny + 7.2), 12)
        curve_stroke(body, frown, 0.9, PAL['OUT'])

    elif reaction == 'surprised':
        for ex in (hx - 13.0, hx + 13.0):
            _paint(body, superellipse_mask(ex, hy + 1.5, 5.2, 6.2, power=2.0), PAL['OUT'])
            _paint(body, superellipse_mask(ex - 1.5, hy - 0.5, 1.8, 1.8, 2.0), PAL['SKIN'])
            _paint(body, superellipse_mask(ex + 1.4, hy + 3.5, 1.0, 1.0, 2.0), PAL['PUR_HI'])
        draw_blush()
        _paint(body, superellipse_mask(hx, ny + 6.5, 3.2, 3.5, 2.0), PAL['OUT'])
        _paint(body, superellipse_mask(hx, ny + 6.5, 1.8, 2.1, 2.0), PAL['PINK'])

    # === 7. CABELO FRONTAL, MECHAS ROXAS & FRANJA ONDULADA SUAVE (CAMADA SUPERIOR!) ===
    m_hair_front = np.zeros((CH, CW), dtype=bool)
    m_purple_streaks = np.zeros((CH, CW), dtype=bool)

    # Mechas laterais arredondadas e fofinhas abrindo em ponta curva leve (NUNCA retas!)
    side_l_outer = cubic_bezier((hx - 28, hy - 14), (hx - 35, hy - 1), (hx - 34, hy + 11), (hx - 36, hy + 16 + hair_dy), 16)
    side_l_inner = cubic_bezier((hx - 36, hy + 16 + hair_dy), (hx - 26, hy + 18 + hair_dy), (hx - 24, hy + 6), (hx - 22, hy - 14), 16)
    m_hair_front |= poly_mask(body, side_l_outer + side_l_inner[1:])

    side_r_outer = cubic_bezier((hx + 28, hy - 14), (hx + 35, hy - 1), (hx + 34, hy + 10), (hx + 36, hy + 15 + hair_dy), 16)
    side_r_inner = cubic_bezier((hx + 36, hy + 15 + hair_dy), (hx + 26, hy + 17 + hair_dy), (hx + 24, hy + 6), (hx + 22, hy - 14), 16)
    m_hair_front |= poly_mask(body, side_r_outer + side_r_inner[1:])

    # Mechas roxas vibrantes curvas nas laterais internas
    streak_l = cubic_bezier((hx - 24.5, hy - 12), (hx - 27.0, hy), (hx - 26.5, hy + 9), (hx - 24.0, hy + 16 + hair_dy), 14)
    streak_r = cubic_bezier((hx + 24.5, hy - 12), (hx + 27.0, hy), (hx + 26.5, hy + 9), (hx + 23.5, hy + 15 + hair_dy), 14)
    for (x0, y0), (x1, y1) in zip(streak_l[:-1], streak_l[1:]):
        m_purple_streaks |= capsule_mask(x0, y0, x1, y1, 1.55)
    for (x0, y0), (x1, y1) in zip(streak_r[:-1], streak_r[1:]):
        m_purple_streaks |= capsule_mask(x0, y0, x1, y1, 1.55)

    # Franja ondulada suave com duas grandes ondas curvas inclinadas (fiel a pyxie-hero.png!)
    m_bang_top = superellipse_mask(hx, hy - 15.0, 27.0, 8.0, power=2.2, angle_deg=-5.0) & (PY >= hy - 24.0)
    m_lock_l = poly_mask(body,
        cubic_bezier((hx - 24, hy - 16), (hx - 20, hy - 10), (hx - 21, hy - 5), (hx - 25, hy - 2), 12) +
        list(reversed(cubic_bezier((hx - 15, hy - 18), (hx - 15, hy - 10), (hx - 18, hy - 4), (hx - 25, hy - 2), 12)))
    )
    m_lock_mid = poly_mask(body,
        cubic_bezier((hx - 1, hy - 19), (hx - 5, hy - 11), (hx - 8, hy - 5), (hx - 11, hy - 0.5), 14) +
        list(reversed(cubic_bezier((hx + 6, hy - 19), (hx + 3, hy - 10), (hx - 3, hy - 3), (hx - 11, hy - 0.5), 14)))
    )
    m_lock_mid2 = poly_mask(body,
        cubic_bezier((hx + 3, hy - 19), (hx + 4, hy - 11), (hx + 8, hy - 6), (hx + 12, hy - 4.5), 12) +
        list(reversed(cubic_bezier((hx + 12, hy - 18), (hx + 10, hy - 11), (hx + 9, hy - 7), (hx + 12, hy - 4.5), 12)))
    )
    m_lock_r = poly_mask(body,
        cubic_bezier((hx + 9, hy - 19), (hx + 12, hy - 12), (hx + 18, hy - 7), (hx + 25, hy - 8), 14) +
        list(reversed(cubic_bezier((hx + 26, hy - 17), (hx + 26, hy - 12), (hx + 24, hy - 9), (hx + 25, hy - 8), 10)))
    )
    m_bangs = (m_bang_top | m_lock_l | m_lock_mid | m_lock_mid2 | m_lock_r) & (PY <= hy + 0.5)
    m_hair_front |= m_bangs

    # Mecha roxa ondulada acompanhando a curva da franja central
    bang_streak = cubic_bezier((hx + 0.5, hy - 17.5), (hx - 3.0, hy - 10.5), (hx - 6.0, hy - 5.0), (hx - 8.5, hy - 1.5), 12)
    for (x0, y0), (x1, y1) in zip(bang_streak[:-1], bang_streak[1:]):
        m_purple_streaks |= capsule_mask(x0, y0, x1, y1, 1.25)

    m_hair_total = m_hair_front | m_purple_streaks
    _paint(body, m_hair_front, PAL['HAIR'])
    _paint(body, m_hair_front & (PY > hy + 8) & (PX > hx + 18), PAL['HAIR_DK'])
    # Reflexo curvo sutil nos fios superiores
    _paint(body, m_hair_front & (PY < hy - 12) & (PY > hy - 16) & (np.abs(PX - hx + 4) < 16), PAL['HAIR_HI'])
    _paint(body, m_purple_streaks, PAL['PUR'])
    _paint(body, m_purple_streaks & (PY < hy + 2), PAL['PUR_HI'])
    # Linha sutil separando franja da pele branca (apenas onde cabelo toca pele, zero linhas aleatorias)
    fringe_edge = _dilate4(m_hair_total) & ~m_hair_total & m_head
    _paint(body, fringe_edge, PAL['OUT'])

    masks['hair_top'] = m_hair_total

    # Brincos cinzas compridos nas pontas laterais do cabelo
    for ex, ey in ((hx - 25.0, hy + 18.0 + hair_dy), (hx + 25.0, hy + 17.0 + hair_dy)):
        _paint(body, capsule_mask(ex, ey, ex, ey + 5.0, 1.4), PAL['CUFF_HI'])

    # === 8. TOUCA COESA E MACIA (UM UNICO VOLUME SEM RECORTES NEM ESFERAS CONFUSAS) ===
    bh_x, bh_y = hx - 1.5, hy - 29.0
    m_beanie_ear_l = superellipse_mask(bh_x - 24.5, bh_y - 6.0, 11.0, 9.2, power=2.15, angle_deg=-26.0)
    m_beanie_ear_r = superellipse_mask(bh_x + 19.5, bh_y - 16.5, 9.4, 13.0, power=2.15, angle_deg=14.0)
    m_beanie_dome = superellipse_mask(bh_x + 1.0, bh_y + 1.5, 31.5, 18.5, power=2.3, angle_deg=-7.0)
    m_beanie_all = m_beanie_ear_l | m_beanie_ear_r | m_beanie_dome

    _paint(body, m_beanie_all, PAL['HAT'])
    # Sombreamento macio de malha seguindo o volume da touca
    _paint(body, m_beanie_all & ((PX - (bh_x - 10)) ** 2 / 480 + (PY - (bh_y - 7)) ** 2 / 140 < 1.0), PAL['HAT_HI'])
    _paint(body, m_beanie_all & (PY > bh_y + 6) & (PX > bh_x + 10), PAL['HAT_DK'])
    # Miolos cinzas dentro das orelhinhas
    _paint(body, superellipse_mask(bh_x - 24.5, bh_y - 5.5, 5.2, 3.6, power=2.0, angle_deg=-26.0), PAL['CUFF_DK'])
    _paint(body, superellipse_mask(bh_x + 19.5, bh_y - 16.0, 4.2, 6.8, power=2.0, angle_deg=14.0), PAL['CUFF_DK'])

    # Aba canelada curva unica acompanhando o caimento levemente inclinado da touca (-7 deg)
    cuff_top = cubic_bezier((bh_x - 31, bh_y + 15), (bh_x - 12, bh_y + 5), (bh_x + 12, bh_y + 2), (bh_x + 31, bh_y + 7), 18)
    cuff_bot = cubic_bezier((bh_x + 31, bh_y + 14), (bh_x + 12, bh_y + 9), (bh_x - 12, bh_y + 12), (bh_x - 31, bh_y + 22), 18)
    m_cuff = poly_mask(body, cuff_top + cuff_bot)
    _paint(body, m_cuff, PAL['CUFF'])
    _paint(body, m_cuff & (PY < bh_y + 11), PAL['CUFF_HI'])
    curve_stroke(body, cuff_top, 0.55, PAL['OUT'])
    for rx in range(-22, 26, 7):
        by_r = bh_y + 6.0 + (rx + 2) * (rx + 2) * 0.008 - rx * 0.12
        curve_stroke(body, [(bh_x + rx, by_r), (bh_x + rx - 1.8, by_r + 5.2)], 0.55, PAL['HAT_DK'])

    # Brasao de morcego largo + asinhas brancas curvas na testa da touca
    bc_x, bc_y = bh_x + 2.5, bh_y - 4.0
    for bs in (-1, 1):
        b_wing = cubic_bezier(
            (bc_x + bs * 5, bc_y + 1),
            (bc_x + bs * 11, bc_y - 2.5),
            (bc_x + bs * 16, bc_y + 1),
            (bc_x + bs * 6, bc_y + 4.5),
            12,
        )
        m_bw = poly_mask(body, b_wing)
        _paint(body, m_bw, PAL['SKIN'])
        _paint(body, _dilate4(m_bw) & ~m_bw, PAL['OUT'])
    m_bcrest = (superellipse_mask(bc_x, bc_y + 0.5, 6.8, 3.9, 2.0) |
                poly_mask(body, [(bc_x - 6.2, bc_y - 0.5), (bc_x - 6.6, bc_y - 5.0), (bc_x - 1.5, bc_y - 1.8)]) |
                poly_mask(body, [(bc_x + 6.2, bc_y - 0.5), (bc_x + 6.6, bc_y - 5.0), (bc_x + 1.5, bc_y - 1.8)]))
    _paint(body, m_bcrest, PAL['PUR'])
    _paint(body, m_bcrest & (PY < bc_y), PAL['PUR_HI'])
    _paint(body, capsule_mask(bc_x - 2.3, bc_y + 0.2, bc_x - 2.3, bc_y + 0.7, 0.85), PAL['OUT'])
    _paint(body, capsule_mask(bc_x + 2.3, bc_y + 0.2, bc_x + 2.3, bc_y + 0.7, 0.85), PAL['OUT'])

    # Lacinho lilas esculpido e inclinado na base da orelha esquerda (claramente legivel como laco!)
    bw_x, bw_y = bh_x - 19.5, bh_y + 1.0 + bow_dy
    ang_b = math.radians(-32.0)
    ca, sa = math.cos(ang_b), math.sin(ang_b)

    def rot_pt(px_l, py_l):
        return (bw_x + px_l * ca - py_l * sa, bw_y + px_l * sa + py_l * ca)

    bow_l_pts = [rot_pt(0, 0), rot_pt(-6.8, -4.2), rot_pt(-8.2, 0.0), rot_pt(-6.4, 4.2)]
    bow_r_pts = [rot_pt(0, 0), rot_pt(6.8, -4.2), rot_pt(8.2, 0.0), rot_pt(6.4, 4.2)]
    tail_1 = [rot_pt(-1, 1), rot_pt(-4.5, 7.5 + bow_dy), rot_pt(-1.5, 7.5 + bow_dy)]
    tail_2 = [rot_pt(1, 1), rot_pt(2.0, 7.2 + bow_dy), rot_pt(5.0, 6.2 + bow_dy)]
    m_bow = (poly_mask(body, bow_l_pts) | poly_mask(body, bow_r_pts) |
             poly_mask(body, tail_1) | poly_mask(body, tail_2) |
             superellipse_mask(bw_x, bw_y, 2.3, 2.2, 2.0))
    _paint(body, _dilate4(m_bow) & ~m_bow, PAL['OUT'])
    _paint(body, m_bow, PAL['PUR_HI'])
    _paint(body, m_bow & (PY > bw_y + 2.5), PAL['PUR'])
    _paint(body, superellipse_mask(bw_x, bw_y, 1.8, 1.7, 2.0), PAL['PUR_LT'])
    # Vincos sutis do laço
    curve_stroke(body, [rot_pt(-2.0, 0.0), rot_pt(-5.0, -0.5)], 0.55, PAL['PUR_DK'])
    curve_stroke(body, [rot_pt(2.0, 0.0), rot_pt(5.0, -0.5)], 0.55, PAL['PUR_DK'])

    # === 9. CONTORNO EXTERNO UNICO DE TODA A PERSONAGEM ===
    body.contorno(PAL['OUT'], diag=False, fora=True)

    # Junta asas feericas ATRAS do corpo unificado
    final = Tela(CW, CH)
    final.colar(wings, 0, 0)
    final.colar(body, 0, 0)

    # Particulas magicas opcionais (fora do teste de componente unico!)
    if include_sparkles:
        sparks = [
            (w_top_x + 9, w_top_y - 6, PAL['SPK_Y'], 0),
            (w_top_x - 9, w_top_y - 7, PAL['SPK_C'], 6),
            (w_top_x + 12, w_top_y + 7, PAL['SPK_P'], 12),
            (13, 72, PAL['SPK_C'], 16),
            (18, 102, PAL['SPK_Y'], 9),
        ]
        for sx, sy_s, col, off in sparks:
            ph = (spark_phase + off) % 24
            ix, iy = int(round(sx)), int(round(sy_s))
            if ph < 5:
                final.px(ix, iy, col)
            elif ph < 11:
                final.px(ix, iy, PAL['SKIN'])
                for ddx, ddy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    final.px(ix + ddx, iy + ddy, col)
            elif ph < 16:
                final.px(ix, iy, col)

    masks['wand_tip'] = (float(w_top_x), float(w_top_y))
    return final, masks


def save_transparent_gif(rgba_frames, out_path, duration_ms=83):
    """GIF transparente com paleta global unica (sem flicker entre quadros)."""
    samples = []
    for i in (0, 6, 12, 18):
        arr = np.array(rgba_frames[i])
        rgb = arr[:, :, :3].copy()
        rgb[arr[:, :, 3] == 0] = (0, 0, 0)
        samples.append(Image.fromarray(rgb, 'RGB'))
    sheet = Image.new('RGB', (rgba_frames[0].width * len(samples), rgba_frames[0].height))
    for idx, im in enumerate(samples):
        sheet.paste(im, (idx * im.width, 0))
    pal_im = sheet.quantize(colors=63, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    raw_pal = pal_im.getpalette()[: 63 * 3]
    full_pal = [0, 255, 0] + raw_pal + [0] * (256 * 3 - 3 - len(raw_pal))

    gif_frames = []
    for f in rgba_frames:
        arr = np.array(f)
        alpha = arr[:, :, 3]
        rgb_im = Image.fromarray(arr[:, :, :3], 'RGB')
        q = rgb_im.quantize(palette=pal_im, dither=Image.Dither.NONE)
        q_arr = np.array(q, dtype=np.uint8)
        out_arr = np.where(alpha == 0, 0, np.minimum(q_arr + 1, 255)).astype(np.uint8)
        pf = Image.fromarray(out_arr, mode='P')
        pf.putpalette(full_pal)
        gif_frames.append(pf)

    gif_frames[0].save(
        out_path,
        save_all=True,
        append_images=gif_frames[1:],
        duration=duration_ms,
        loop=0,
        transparency=0,
        disposal=2,
        optimize=False,
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--preview-dir', default='')
    args = parser.parse_args()

    out_dir = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'assets', 'brand')
    os.makedirs(out_dir, exist_ok=True)
    hero_path = os.path.join(out_dir, 'pyxie-hero.png')

    reactions = ['wink', 'smug', 'happy', 'blush', 'grumpy', 'surprised']
    reaction_arrays = {}
    base_masks = None
    outputs = []

    for rname in reactions:
        t, msk = build_character_pose(reaction=rname, wand_angle=16.0, include_sparkles=True, spark_phase=7)
        reaction_arrays[rname] = t.a
        if rname == 'wink':
            base_masks = msk
        out_p = os.path.join(out_dir, f'pyxie-mascot-{rname}.png')
        forja_saida.png(t, out_p, k=SCALE)
        outputs.append(out_p)

    # Folha das 6 reacoes
    sheet = Tela(CW * SCALE * 3, CH * SCALE * 2 + 44, fundo='#0E071A')
    for idx, rname in enumerate(reactions):
        col_i = idx % 3
        row_i = idx // 3
        x0 = col_i * CW * SCALE
        y0 = row_i * (CH * SCALE + 22)
        im2 = Image.fromarray(reaction_arrays[rname], 'RGBA').resize((CW * SCALE, CH * SCALE), Image.Resampling.NEAREST)
        tmp = Tela(CW * SCALE, CH * SCALE)
        tmp.a = np.array(im2)
        sheet.colar(tmp, x0, y0)
        texto_grande(sheet, x0 + 16, y0 + CH * SCALE + 4, rname.upper(), '#E9D5FF', k=2)
    sheet_path = os.path.join(out_dir, 'pyxie-mascot-reactions.png')
    forja_saida.png(sheet, sheet_path, k=1)
    outputs.append(sheet_path)

    # Animacao organica viva (24 quadros = 2.0s @ 83ms) sem balao de fala
    total = 24
    native_frames = []
    sparkless_frames = []
    gif_frames = []
    wand_tips = []

    for i in range(total):
        ph = 2.0 * math.pi * (i / float(total))
        # Movimento organico Saint11 (respiracao -> cabeca -> ondas de cabelo/laco/saia + aceno da varinha)
        torso_dy = math.sin(ph) * 1.15
        torso_dx = math.sin(ph * 0.5 * 2.0 + 0.3) * 0.4
        head_dy = math.sin(ph - 0.5) * 1.35
        head_dx = math.sin(ph - 0.8) * 0.55
        hair_dy = math.sin(ph - 1.15) * 1.65
        bow_dy = math.sin(ph - 1.45) * 1.05
        pendant_dy = math.sin(ph - 0.9) * 1.15
        skirt_sway = math.sin(ph - 0.75) * 1.55
        arm_l_dx = math.sin(ph - 0.3) * 2.2
        arm_l_dy = math.cos(ph) * 1.6
        arm_r_dx = math.sin(ph) * 2.4
        arm_r_dy = -math.cos(ph) * 2.8
        wand_angle = 16.0 + math.sin(ph - 0.35) * 9.5
        flap = math.sin(2.0 * ph)
        shimmer = math.sin(2.0 * ph + 0.6)
        react = 'happy' if i in (11, 12, 13, 14) else 'wink'

        kw = dict(
            reaction=react,
            torso_dy=torso_dy,
            torso_dx=torso_dx,
            head_dy=head_dy,
            head_dx=head_dx,
            hair_dy=hair_dy,
            bow_dy=bow_dy,
            pendant_dy=pendant_dy,
            skirt_sway=skirt_sway,
            arm_l_dx=arm_l_dx,
            arm_l_dy=arm_l_dy,
            arm_r_dx=arm_r_dx,
            arm_r_dy=arm_r_dy,
            wand_angle=wand_angle,
            flap=flap,
            shimmer=shimmer,
            spark_phase=i,
        )
        t_anim, m_anim = build_character_pose(include_sparkles=True, **kw)
        t_clean, _ = build_character_pose(include_sparkles=False, **kw)

        native_frames.append(t_anim.a)
        sparkless_frames.append(t_clean.a)
        gif_frames.append(t_anim.img(SCALE))
        wand_tips.append(m_anim['wand_tip'])

    gif_path = os.path.join(out_dir, 'pyxie-mascot-animated.gif')
    save_transparent_gif(gif_frames, gif_path, duration_ms=83)
    outputs.append(gif_path)

    sprite_path = os.path.join(out_dir, 'pyxie-mascot-spritesheet.png')
    tira_arr = forja_saida.tira(native_frames, folga=0)
    forja_saida.png(tira_arr, sprite_path, k=1)
    outputs.append(sprite_path)

    # Tira dos 6 quadros-chave da animacao
    key_indices = [0, 4, 8, 12, 16, 20]
    rev = Tela(CW * SCALE * len(key_indices), CH * SCALE + 26, fundo='#0E071A')
    for k_i, f_idx in enumerate(key_indices):
        tmp_k = Tela(CW * SCALE, CH * SCALE)
        tmp_k.a = np.array(gif_frames[f_idx])
        rev.colar(tmp_k, k_i * CW * SCALE, 0)
        texto_grande(rev, k_i * CW * SCALE + 10, CH * SCALE + 5, f'F{f_idx:02d}', '#9EF0FF', k=2)
    rev_path = os.path.join(out_dir, 'pyxie-mascot-frames-review.png')
    forja_saida.png(rev, rev_path, k=1)
    outputs.append(rev_path)

    # Comparativo lado a lado: original pyxie-hero.png vs Pixel Art Pyxie v3
    comp_w, comp_h = 620, 380
    comp_im = Image.new('RGBA', (comp_w, comp_h), (14, 7, 26, 255))
    if os.path.isfile(hero_path):
        hero = Image.open(hero_path).convert('RGBA')
        target_h = 310
        target_w = int(round(hero.width * (target_h / float(hero.height))))
        hero_rs = hero.resize((target_w, target_h), Image.Resampling.LANCZOS)
        comp_im.alpha_composite(hero_rs, (55, 22))
    v3_im = Image.fromarray(reaction_arrays['wink'], 'RGBA').resize((CW * SCALE, CH * SCALE), Image.Resampling.NEAREST)
    comp_im.alpha_composite(v3_im, (330, 14))
    comp_tela = Tela(comp_w, comp_h)
    comp_tela.a = np.array(comp_im)
    texto_grande(comp_tela, 68, 344, 'ORIGINAL HERO', '#E9D5FF', k=2)
    texto_grande(comp_tela, 355, 344, 'PIXEL ART V3', '#9EF0FF', k=2)
    comp_path = os.path.join(out_dir, 'pyxie-mascot-comparison.png')
    forja_saida.png(comp_tela, comp_path, k=1)
    outputs.append(comp_path)

    # Auditoria automatizada obrigatoria
    base_masks['anim_wand_tips'] = wand_tips
    audit_path = os.path.join(out_dir, 'pyxie-mascot-audit.json')
    audit_json, score = run_pyxie_audit(
        reaction_arrays=reaction_arrays,
        anim_frames=native_frames,
        palette_hex=list(PAL.values()),
        meta_masks=base_masks,
        sparkless_frames=sparkless_frames,
        report_path=audit_path,
    )
    outputs.append(audit_path)

    if args.preview_dir:
        os.makedirs(args.preview_dir, exist_ok=True)
        for p in outputs:
            shutil.copy2(p, os.path.join(args.preview_dir, os.path.basename(p)))

    print(f'NATIVE={CW}x{CH} EXPORT={CW*SCALE}x{CH*SCALE} FRAMES={total} AUDIT_SCORE={score}/10 FAILS={len([i for i in audit_json["itens"] if not i["ok"]])}')
    for item in audit_json['itens']:
        status = 'PASS' if item['ok'] else 'FAIL'
        print(f'  [{status}] {item["portao"]} ({item["nome"]}): {item}')
    if not audit_json['ok']:
        sys.exit(2)


if __name__ == '__main__':
    main()
