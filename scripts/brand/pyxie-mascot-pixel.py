# -*- coding: utf-8 -*-
"""
Pyxie Mascote Corpo Inteiro em Pixel Art v5 (Forja) — Mascote Chibi Organico (128x160 -> 256x320).
Correcoes estruturais v5:
- Coleira preta com 2 pinos brancos nitida entre queixo e gola (desenhada apos cabeca/cabelo)
- Bob curvo anime abracando as bochechas + 4 mechas roxas fieis a pyxie-hero.png
- Touca com aba em capsula continua sem sobra da copa nas laterais
- Varinha inteira (cabo, mini-asas e morcego) desenhada NA FRENTE da cabeca/cabelo + brilhos seguros fora do cabelo
Auditada automaticamente por 15 portoes em auditor_pyxie_pixel.py.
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

from motor.pixelart.nucleo.tela import Tela, texto_grande  # noqa: E402
from motor.pixelart import saida as forja_saida  # noqa: E402

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from auditor_pyxie_pixel import run_pyxie_audit  # noqa: E402

CW, CH = 128, 160
SCALE = 2
FRAME_DURATION_MS = 80
TOTAL_FRAMES = 36

PAL = {
    'OUT': '#160E24',       # contorno externo obsidiana-violeta
    'LINE': '#2A1E3D',      # traco interno suave (pregas, costura, dobras)
    'SKIN': '#FFFFFF',      # pele / blusa branco puro
    'SKIN_SH': '#EFE7FA',   # sombra fria suave sob franja/queixo/saia
    'HAT_DK': '#201C29',    # touca / jaqueta sombra
    'HAT': '#2E2A38',       # touca / jaqueta base
    'HAT_HI': '#433D52',    # touca / jaqueta luz curva
    'CUFF_DK': '#524D5E',   # aba touca / gola dobrada / brinco sombra
    'CUFF': '#6E697A',      # aba / gola base
    'CUFF_HI': '#8F899E',   # aba / gola / brinco / bico bota luz
    'HAIR_DK': '#171320',   # cabelo sombra
    'HAIR': '#241E2F',      # cabelo base
    'HAIR_HI': '#3A324D',   # brilho curvado no cabelo
    'PUR_DK': '#651F85',    # sombra oficial (#651F85 de pyxie-hero)
    'PUR': '#AC35E3',       # roxo vibrante oficial (#AC35E3 de pyxie-hero)
    'PUR_HI': '#D080F8',    # lilas claro oficial (#D080F8 de pyxie-hero)
    'PUR_LT': '#F0D4FF',    # perola lilas (no do laco / brilho)
    'PINK_DK': '#DB2777',   # rosa intenso boca/corar
    'PINK': '#F472B6',      # nariz e blush suave
    'PINK_HI': '#FBCFE8',   # blush claro
    'RED_ANG': '#E11D48',   # rubor raiva (sticker angry.webp)
    'RED_LT': '#FDA4AF',
    # Asas feericas de inseto (Bezier curva + ciano na ponta + motion-smear sutil)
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


def _erode4(mask: np.ndarray, steps: int = 1):
    m = mask.copy()
    for _ in range(steps):
        e = np.zeros_like(m)
        e[1:-1, 1:-1] = m[1:-1, 1:-1] & m[:-2, 1:-1] & m[2:, 1:-1] & m[1:-1, :-2] & m[1:-1, 2:]
        m = e
    return m


def draw_insect_fairy_wings(flap, shimmer, fast_motion=False):
    """Asas feericas de inseto batendo rapido (4 quadros por batida com leve rastro de velocidade no meio)."""
    t = Tela(CW, CH)
    cx = 62.0
    sy = 89.0
    up_dy = -8.4 * flap
    lo_dy = 4.6 * flap
    spread = 0.96 - 0.17 * max(0.0, flap) + 0.06 * min(0.0, flap)

    for side in (-1, 1):
        top_edge = cubic_bezier(
            (cx + side * 15, sy + 1),
            (cx + side * (31 * spread), sy - 19 + up_dy * 0.45),
            (cx + side * (51 * spread), sy - 25 + up_dy * 0.95),
            (cx + side * (54 * spread), sy - 16 + up_dy),
            26,
        )
        outer_arc = cubic_bezier(
            (cx + side * (54 * spread), sy - 16 + up_dy),
            (cx + side * (56 * spread), sy - 4 + up_dy * 0.7),
            (cx + side * (46 * spread), sy + 6 + up_dy * 0.35),
            (cx + side * (34 * spread), sy + 8 + up_dy * 0.15),
            22,
        )
        ret_arc = cubic_bezier(
            (cx + side * (34 * spread), sy + 8 + up_dy * 0.15),
            (cx + side * (25 * spread), sy + 9),
            (cx + side * 19, sy + 7),
            (cx + side * 15, sy + 1),
            12,
        )
        m_upper = poly_mask(t, top_edge + outer_arc[1:] + ret_arc[1:])
        _paint(t, m_upper, PAL['W_MD'])

        rx_dist = np.hypot((PX - (cx + side * 17.0)) / (38.0 * spread), (PY - (sy + 3.0)) / 28.0)
        _paint(t, m_upper & (rx_dist < 0.36), PAL['W_SH'])
        _paint(t, m_upper & (rx_dist > 0.56), PAL['W_HI'])
        if shimmer > -0.35:
            tip_dist = np.hypot((PX - (cx + side * 52.0 * spread)) / 9.4, (PY - (sy - 15.0 + up_dy * 0.85)) / 8.5)
            _paint(t, m_upper & (tip_dist < 0.88), PAL['W_CY'])

        # Leve rastro curvo limpo na borda externa durante a batida rapida (zero ruido orfao!)
        if fast_motion:
            smear_arc = cubic_bezier(
                (cx + side * (40 * spread), sy - 19 + up_dy * 0.45),
                (cx + side * (53 * spread), sy - 22 + up_dy * 0.6),
                (cx + side * (55 * spread), sy - 10 + up_dy * 0.3),
                (cx + side * (48 * spread), sy - 1 + up_dy * 0.15),
                14,
            )
            curve_stroke(t, smear_arc, 0.85, PAL['W_HI'])

        for idx in (6, 12, 18):
            vx, vy = top_edge[idx]
            vx2, vy2 = cx + side * 18, sy + 3
            t.linha(vx * 0.65 + vx2 * 0.35, vy * 0.65 + vy2 * 0.35 + 2, vx2, vy2 + 1, PAL['W_SH'])

        lo_cx = cx + side * (34.0 * spread)
        lo_cy = sy + 15.5 + lo_dy * 0.65
        m_lower = superellipse_mask(lo_cx, lo_cy, 12.8 * spread, 8.2, power=2.1, angle_deg=side * -12)
        _paint(t, m_lower, PAL['W_MD'])
        _paint(t, superellipse_mask(lo_cx - side * 2.0, lo_cy - 1.2, 7.6 * spread, 4.8, power=2.0), PAL['W_HI'])
        if shimmer > 0.1:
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
    pendant_dy=0.0,
    skirt_sway=0.0,
    arm_l_dx=0.0,
    arm_l_dy=0.0,
    arm_r_dx=0.0,
    arm_r_dy=0.0,
    wand_angle=16.0,
    wand_flap=0.0,
    flap=0.0,
    shimmer=0.5,
    fast_motion=False,
    spark_phase=0,
    include_sparkles=True,
):
    """Silhueta organica v5 fiel a pyxie-hero.png: colar visivel, bob com 4 mechas roxas, touca continua e varinha na frente."""
    wings = draw_insect_fairy_wings(flap=flap, shimmer=shimmer, fast_motion=fast_motion)

    body = Tela(CW, CH)
    masks = {}

    cx = 62.0 + torso_dx
    hx = 62.0 + head_dx
    hy = 60.0 + head_dy

    # === 1. PERNAS ASSIMETRICAS & BOTAS PLANTADAS NO CHAO (y_base ~ 144) ===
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
        # Sombra suave curvada abaixo da barra da saia
        _paint(body, m_leg & superellipse_mask(cx, 123 + torso_dy, 25.0, 6.5, 2.0), PAL['SKIN_SH'])
        fish = m_leg & ((((XX + YY + x_off) % 5) == 0) | (((XX - YY + x_off) % 5) == 0))
        _paint(body, fish, PAL['LINE'])

    m_boot_l = superellipse_mask(cx - 10.8, 139.8, 9.2, 4.9, power=2.3, angle_deg=1.5) & (PY <= 144.0)
    m_boot_r = superellipse_mask(cx + 14.8, 139.5, 9.6, 4.9, power=2.3, angle_deg=-5.5) & (PY <= 144.0)
    for m_b, bx, ang in ((m_boot_l, cx - 10.8, 1.5), (m_boot_r, cx + 14.8, -5.5)):
        _paint(body, m_b, PAL['HAT'])
        _paint(body, m_b & superellipse_mask(bx + 1.5, 143.5, 9.0, 3.0, 2.0, ang), PAL['HAT_DK'])
        _paint(body, superellipse_mask(bx - 0.5, 139.0, 4.8, 1.8, power=2.2, angle_deg=ang) & m_b, PAL['CUFF'])
        _paint(body, superellipse_mask(bx - 1.2, 138.4, 2.3, 0.9, power=2.0, angle_deg=ang) & m_b, PAL['CUFF_HI'])

    masks['leg_l'] = m_leg_l | m_boot_l
    masks['leg_r'] = m_leg_r | m_boot_r

    # === 2. SAIA PLISSADA CURVA (SOMBREAMENTO RADIAL SEM CORTES RETOS!) ===
    ty = 111.0 + torso_dy
    by = 125.5 + torso_dy
    skirt_l = cubic_bezier((cx - 19, ty), (cx - 24, (ty + by) * 0.5), (cx - 28 + skirt_sway, by - 3), (cx - 26 + skirt_sway, by), 14)
    skirt_bot = cubic_bezier((cx - 26 + skirt_sway, by), (cx - 9 + skirt_sway * 0.5, by + 3.8), (cx + 11 + skirt_sway * 0.5, by + 3.8), (cx + 27 + skirt_sway, by), 18)
    skirt_r = cubic_bezier((cx + 27 + skirt_sway, by), (cx + 27 + skirt_sway, by - 3), (cx + 24, (ty + by) * 0.5), (cx + 19, ty), 14)
    m_skirt = poly_mask(body, skirt_l + skirt_bot[1:] + skirt_r[1:])
    _paint(body, m_skirt, PAL['PUR'])
    _paint(body, m_skirt & superellipse_mask(cx - 12, ty + 4, 22.0, 10.5, 2.1, -6.0), PAL['PUR_HI'])
    for px0, px1 in ((-15, -18), (-5, -6), (5, 6), (15, 18)):
        p_pts = cubic_bezier((cx + px0, ty + 2), (cx + (px0 + px1) * 0.5, (ty + by) * 0.5), (cx + px1 + skirt_sway * 0.5, by - 2), (cx + px1 + skirt_sway, by + 1), 10)
        curve_stroke(body, p_pts, 0.65, PAL['PUR_DK'])

    # === 3. CORPO & AGASALHO CURVO UNIFICADO (COLAR DESENHADO APOS CABECA PARA NUNCA SUMIR) ===
    jy = 97.5 + torso_dy
    m_shirt = superellipse_mask(cx, jy + 1.0, 12.8, 16.5, power=2.2)
    _paint(body, m_shirt, PAL['SKIN'])
    _paint(body, m_shirt & superellipse_mask(cx + 11, jy + 7, 9.0, 11.0, 2.0), PAL['SKIN_SH'])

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

    grip_x, grip_y = cx + 34.5 + arm_r_dx, jy + 8.5 + arm_r_dy
    arm_r_pts = cubic_bezier((cx + 18, jy - 5), (cx + 25 + arm_r_dx * 0.4, jy - 1 + arm_r_dy * 0.4), (cx + 30.5 + arm_r_dx * 0.8, jy + 4.0 + arm_r_dy * 0.8), (grip_x, grip_y), 12)
    m_sleeve_r = np.zeros((CH, CW), dtype=bool)
    for idx_p, ((x0, y0), (x1, y1)) in enumerate(zip(arm_r_pts[:-1], arm_r_pts[1:])):
        m_sleeve_r |= capsule_mask(x0, y0, x1, y1, 5.2 + idx_p * 0.16)

    m_jacket_all = m_jack_l | m_jack_r | m_sleeve_l | m_sleeve_r
    _paint(body, m_jacket_all, PAL['HAT'])
    m_j_hi = m_jacket_all & superellipse_mask(cx - 21, jy - 7, 25.0, 15.0, 2.0, -38.0)
    m_j_dk = m_jacket_all & (
        superellipse_mask(cx + 35, jy + 24, 18.0, 24.0, 2.0, -45.0) |
        superellipse_mask(cx - 19, jy + 20, 11.0, 7.0, 2.0, 38.0)
    )
    _paint(body, m_j_hi, PAL['HAT_HI'])
    _paint(body, m_j_dk, PAL['HAT_DK'])

    lap_l_pts = cubic_bezier((cx - 8, jy - 11), (cx - 17, jy - 9), (cx - 19, jy - 3), (cx - 13, jy + 3), 12) + \
                cubic_bezier((cx - 13, jy + 3), (cx - 10, jy - 2), (cx - 8, jy - 6), (cx - 8, jy - 11), 10)
    lap_r_pts = cubic_bezier((cx + 8, jy - 11), (cx + 17, jy - 9), (cx + 19, jy - 3), (cx + 13, jy + 3), 12) + \
                cubic_bezier((cx + 13, jy + 3), (cx + 10, jy - 2), (cx + 8, jy - 6), (cx + 8, jy - 11), 10)
    m_lap_l = poly_mask(body, lap_l_pts)
    m_lap_r = poly_mask(body, lap_r_pts)
    m_jacket_all |= m_lap_l | m_lap_r
    _paint(body, m_lap_l | m_lap_r, PAL['CUFF'])
    _paint(body, (m_lap_l | m_lap_r) & superellipse_mask(cx - 4, jy - 9, 20.0, 6.5, 2.0), PAL['CUFF_HI'])
    curve_stroke(body, cubic_bezier((cx - 8, jy - 11), (cx - 16, jy - 8), (cx - 18, jy - 2), (cx - 13, jy + 3), 12), 0.55, PAL['LINE'])
    curve_stroke(body, cubic_bezier((cx + 8, jy - 11), (cx + 16, jy - 8), (cx + 18, jy - 2), (cx + 13, jy + 3), 12), 0.55, PAL['LINE'])
    curve_stroke(body, j_left_in, 0.55, PAL['LINE'])
    curve_stroke(body, j_right_in, 0.55, PAL['LINE'])

    hand_l_cx, hand_l_cy = cx - 35.0 + arm_l_dx, jy + 13.5 + arm_l_dy
    m_hand_l = superellipse_mask(hand_l_cx, hand_l_cy, 4.8, 4.4, power=2.1)
    _paint(body, m_hand_l, PAL['SKIN'])
    _paint(body, capsule_mask(hand_l_cx - 1.6, hand_l_cy + 1.0, hand_l_cx - 1.0, hand_l_cy + 2.5, 0.45), PAL['LINE'])

    hand_r_cx, hand_r_cy = grip_x + 2.0, grip_y + 1.0
    m_hand_r = superellipse_mask(hand_r_cx, hand_r_cy, 4.5, 4.1, power=2.1)

    neck_v_l = cubic_bezier((cx - 7.0, jy - 11.2), (cx - 4.2, jy - 4.8), (cx - 1.5, jy + 0.0 + pendant_dy), (cx, jy + 2.8 + pendant_dy), 8)
    neck_v_r = cubic_bezier((cx + 7.0, jy - 11.2), (cx + 4.2, jy - 4.8), (cx + 1.5, jy + 0.0 + pendant_dy), (cx, jy + 2.8 + pendant_dy), 8)
    curve_stroke(body, neck_v_l, 0.55, PAL['LINE'])
    curve_stroke(body, neck_v_r, 0.55, PAL['LINE'])
    p_x, p_y = cx, jy + 4.2 + pendant_dy
    m_pend = (superellipse_mask(p_x - 1.5, p_y - 0.8, 1.8, 1.5, 2.0) |
              superellipse_mask(p_x + 1.5, p_y - 0.8, 1.8, 1.5, 2.0) |
              poly_mask(body, [(p_x - 3.0, p_y - 0.1), (p_x + 3.0, p_y - 0.1), (p_x, p_y + 3.4)]))
    _paint(body, m_pend, PAL['PUR_HI'])

    px_cx, px_cy = cx - 17.0, jy + 11.5
    m_patch_x = capsule_mask(px_cx - 2.6, px_cy - 2.6, px_cx + 2.6, px_cy + 2.6, 1.1) | \
                capsule_mask(px_cx - 2.6, px_cy + 2.6, px_cx + 2.6, px_cy - 2.6, 1.1)
    _paint(body, m_patch_x, PAL['PUR'])
    hp_cx, hp_cy = cx + 17.0, jy + 11.2
    m_hp = (superellipse_mask(hp_cx - 1.8, hp_cy - 1.1, 2.2, 1.9, 2.0) |
            superellipse_mask(hp_cx + 1.8, hp_cy - 1.1, 2.2, 1.9, 2.0) |
            poly_mask(body, [(hp_cx - 3.7, hp_cy - 0.2), (hp_cx + 3.7, hp_cy - 0.2), (hp_cx, hp_cy + 3.8)]))
    _paint(body, m_hp, PAL['PUR_HI'])

    masks['torso_jacket'] = m_jacket_all | m_shirt

    # === 4. CABELO TRASEIRO CURVO & CABECA MOCHI ARREDONDADA ===
    m_hair_back = (
        superellipse_mask(hx, hy - 3.0, 29.5, 19.0, power=2.2, angle_deg=-2.0) |
        superellipse_mask(hx - 23.0, hy + 4.5 + hair_dy, 9.5, 8.5, power=2.0, angle_deg=22.0) |
        superellipse_mask(hx + 23.0, hy + 4.5 + hair_dy, 9.5, 8.5, power=2.0, angle_deg=-22.0)
    )
    _paint(body, m_hair_back, PAL['HAIR_DK'])

    m_head = superellipse_mask(hx, hy + 1.5, 26.2, 17.5, power=2.15, angle_deg=-2.0)
    _paint(body, m_head, PAL['SKIN'])
    _paint(body, m_head & superellipse_mask(hx + 22, hy + 11, 11.0, 9.0, 2.0), PAL['SKIN_SH'])
    masks['head'] = m_head

    # === 6. ROSTO & 6 REACOES (DESENHADAS ANTES DA FRANJA ONDULADA!) ===
    ny = hy + 6.5
    nose_m = superellipse_mask(hx, ny, 2.2, 1.3, power=2.0)
    _paint(body, nose_m, PAL['PINK'])

    def draw_blush(wide=False, angry=False):
        if angry:
            m_ang_lt = m_head & (
                superellipse_mask(hx - 10, hy + 1.0, 12.0, 7.5, 2.0, -12.0) |
                superellipse_mask(hx + 10, hy + 1.0, 12.0, 7.5, 2.0, 12.0) |
                superellipse_mask(hx, hy - 3.5, 14.0, 6.0, 2.0)
            )
            m_ang_dk = m_head & superellipse_mask(hx, hy - 4.0, 12.5, 4.8, 2.0)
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

    def draw_big_eye(ex, ey, half=False, angry=False, tilt=0.0, hooded=False):
        ry_e = 4.2 if half else 5.2
        m_e = superellipse_mask(ex, ey + (1.0 if half else 0.0), 4.4, ry_e, power=2.1, angle_deg=tilt)
        if half:
            m_e &= (PY >= ey - 1.2)
        elif hooded:
            m_e &= (PY >= ey - 3.0 + (PX - ex) * 0.14)
        _paint(body, m_e, PAL['OUT'])
        _paint(body, superellipse_mask(ex - 1.2, ey - (0.2 if half else (0.7 if hooded else 1.5)), 1.4, 1.4, 2.0), PAL['SKIN'])
        if not half:
            _paint(body, capsule_mask(ex + 1.0, ey + 2.2, ex + 1.3, ey + 2.2, 0.7), PAL['PUR_HI'])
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
        draw_big_eye(hx + 13.0, hy + 2.0, half=False, tilt=-4.0, hooded=True)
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
        draw_wink_eye(hx - 13.0, hy + 1.8, mirror=False)
        draw_wink_eye(hx + 13.0, hy + 1.8, mirror=True)
        draw_blush(wide=True)
        mouth_open = superellipse_mask(hx, ny + 7.2, 5.8, 3.8, power=2.2) & (PY >= ny + 5.0)
        _paint(body, mouth_open, PAL['PINK_DK'])
        _paint(body, superellipse_mask(hx, ny + 8.6, 3.6, 2.0, power=2.0) & mouth_open, PAL['PINK'])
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

    # === 7. BOB ANIME ABRACANDO AS BOCHECHAS + 4 MECHAS ROXAS FIEIS A PYXIE-HERO ===
    m_hair_front = np.zeros((CH, CW), dtype=bool)
    m_purple_streaks = np.zeros((CH, CW), dtype=bool)

    # Pontas laterais fofinhas com tufos apontando para fora e cachos abracando o queixo por dentro
    side_l_pts = (
        cubic_bezier((hx - 24, hy - 16), (hx - 32, hy - 8), (hx - 38.5, hy + 1.0), (hx - 36.5, hy + 3.5), 14) +
        cubic_bezier((hx - 36.5, hy + 3.5), (hx - 32.5, hy + 4.8), (hx - 31.0, hy + 7.5), (hx - 34.0, hy + 12.2 + hair_dy), 12)[1:] +
        cubic_bezier((hx - 34.0, hy + 12.2 + hair_dy), (hx - 29.0, hy + 14.8 + hair_dy), (hx - 25.5, hy + 16.5 + hair_dy), (hx - 21.5, hy + 16.2 + hair_dy), 12)[1:] +
        cubic_bezier((hx - 21.5, hy + 16.2 + hair_dy), (hx - 23.0, hy + 10.0), (hx - 23.0, hy + 1.0), (hx - 20.5, hy - 14.0), 14)[1:]
    )
    side_r_pts = (
        cubic_bezier((hx + 24, hy - 16), (hx + 33, hy - 8), (hx + 39.5, hy - 2.0), (hx + 38.0, hy + 1.2), 14) +
        cubic_bezier((hx + 38.0, hy + 1.2), (hx + 34.0, hy + 3.2), (hx + 32.5, hy + 6.8), (hx + 34.5, hy + 11.2 + hair_dy), 12)[1:] +
        cubic_bezier((hx + 34.5, hy + 11.2 + hair_dy), (hx + 29.5, hy + 14.8 + hair_dy), (hx + 25.5, hy + 16.5 + hair_dy), (hx + 21.5, hy + 16.2 + hair_dy), 12)[1:] +
        cubic_bezier((hx + 21.5, hy + 16.2 + hair_dy), (hx + 22.8, hy + 10.0), (hx + 22.8, hy + 1.0), (hx + 20.5, hy - 14.0), 14)[1:]
    )
    m_hair_front |= poly_mask(body, side_l_pts) | poly_mask(body, side_r_pts)

    # Franja diagonal limpa seguindo pyxie-hero.png (muda p/ esquerda no meio + mecha direita curva)
    m_bang_crown = superellipse_mask(hx, hy - 16.0, 27.5, 6.8, power=2.2, angle_deg=-7.0) & (PY >= hy - 25.0)
    m_lock_l = poly_mask(body,
        cubic_bezier((hx - 25, hy - 18), (hx - 26, hy - 11), (hx - 25, hy - 7), (hx - 23.5, hy - 4.5), 10) +
        list(reversed(cubic_bezier((hx - 12, hy - 19), (hx - 15, hy - 13), (hx - 19, hy - 8), (hx - 23.5, hy - 4.5), 12)))
    )
    m_lock_mid = poly_mask(body,
        cubic_bezier((hx + 2.5, hy - 20.5), (hx - 2.5, hy - 13.0), (hx - 6.0, hy - 6.5), (hx - 8.0, hy + 1.2), 16) +
        list(reversed(cubic_bezier((hx + 6.5, hy - 19.5), (hx + 3.0, hy - 11.0), (hx - 2.5, hy - 4.0), (hx - 8.0, hy + 1.2), 16)))
    )
    m_lock_r = poly_mask(body,
        cubic_bezier((hx + 3.5, hy - 20.0), (hx + 7.5, hy - 13.0), (hx + 14.0, hy - 8.0), (hx + 23.0, hy - 6.5), 14) +
        list(reversed(cubic_bezier((hx + 25.5, hy - 17.5), (hx + 25.5, hy - 12.0), (hx + 24.5, hy - 8.5), (hx + 23.0, hy - 6.5), 10)))
    )
    m_bangs = (m_bang_crown | m_lock_l | m_lock_mid | m_lock_r) & (PY <= hy + 1.4)
    m_hair_front |= m_bangs

    # 4 Mechas roxas vibrantes exatas de pyxie-hero.png:
    # 1) Extrema esquerda em arco C continuo abrindo sob a aba e abracando a bochecha redonda
    streak_far_l = cubic_bezier((hx - 14.5, hy - 16.5), (hx - 23.8, hy - 10.5), (hx - 25.8, hy + 1.5), (hx - 20.5, hy + 14.2 + hair_dy), 18)
    for (x0, y0), (x1, y1) in zip(streak_far_l[:-1], streak_far_l[1:]):
        m_purple_streaks |= capsule_mask(x0, y0, x1, y1, 1.45)

    # 2) Centro-esquerda franja (/)
    streak_mid_l = cubic_bezier((hx - 0.5, hy - 19.0), (hx - 3.2, hy - 14.0), (hx - 5.8, hy - 8.5), (hx - 7.8, hy - 3.5), 12)
    for idx_b, ((x0, y0), (x1, y1)) in enumerate(zip(streak_mid_l[:-1], streak_mid_l[1:])):
        m_purple_streaks |= capsule_mask(x0, y0, x1, y1, max(0.85, 1.45 - 0.045 * idx_b))

    # 3) Centro-direita franja (\)
    streak_mid_r = cubic_bezier((hx + 4.0, hy - 18.5), (hx + 5.8, hy - 14.5), (hx + 8.0, hy - 11.0), (hx + 10.8, hy - 8.5), 12)
    for idx_b, ((x0, y0), (x1, y1)) in enumerate(zip(streak_mid_r[:-1], streak_mid_r[1:])):
        m_purple_streaks |= capsule_mask(x0, y0, x1, y1, max(0.85, 1.3 - 0.04 * idx_b))

    # 4) Extrema direita em arco C continuo abracando a bochecha direita sem cortar o rosto
    streak_far_r = cubic_bezier((hx + 18.5, hy - 15.5), (hx + 24.5, hy - 7.0), (hx + 25.0, hy + 4.0), (hx + 19.5, hy + 13.8 + hair_dy), 16)
    for (x0, y0), (x1, y1) in zip(streak_far_r[:-1], streak_far_r[1:]):
        m_purple_streaks |= capsule_mask(x0, y0, x1, y1, 1.55)

    m_hair_total = m_hair_front | m_purple_streaks
    _paint(body, m_hair_front, PAL['HAIR'])
    _paint(body, m_hair_front & superellipse_mask(hx + 29, hy + 7, 10.0, 9.5, 2.0), PAL['HAIR_DK'])
    _paint(body, m_hair_front & superellipse_mask(hx - 6, hy - 14.5, 14.0, 2.8, 2.0, -10.0), PAL['HAIR_HI'])
    _paint(body, m_purple_streaks, PAL['PUR'])
    _paint(body, m_purple_streaks & superellipse_mask(hx - 2, hy - 10, 25.0, 9.0, 2.0, -6.0), PAL['PUR_HI'])

    cast_shadow = _dilate4(_dilate4(m_hair_total)) & ~m_hair_total & m_head & (PY < hy)
    _paint(body, cast_shadow, PAL['SKIN_SH'])
    fringe_edge = _dilate4(m_hair_total) & ~m_hair_total & m_head
    _paint(body, fringe_edge, PAL['OUT'])

    masks['hair_top'] = m_hair_total

    # Brincos delicados posicionados anatomicamente nos lobulos (lado externo do cacho)
    m_ears = np.zeros((CH, CW), dtype=bool)
    for side_ear in (-1, 1):
        ex = hx + side_ear * 28.5
        ey = hy + 13.5 + hair_dy * 0.35
        m_ear = capsule_mask(ex, ey, ex + side_ear * 0.5, ey + 4.2, 0.95)
        m_ears |= _dilate4(m_ear)
        _paint(body, _dilate4(m_ear) & ~m_ear, PAL['OUT'])
        _paint(body, m_ear, PAL['CUFF_HI'])

    # Contorno inferior nitido do queixo + COLEIRA PRETA COM 2 PINOS BRANCOS (APOS CABECA E CABELO!)
    chin_outline = _dilate4(m_head) & ~m_head & (PY >= hy + 12.0)
    _paint(body, chin_outline, PAL['OUT'])

    choker_pts = cubic_bezier((cx - 11.5, jy - 14.5), (cx - 4.0, jy - 13.0), (cx + 4.0, jy - 13.0), (cx + 11.5, jy - 14.5), 14)
    m_choker_band = np.zeros((CH, CW), dtype=bool)
    for (x0, y0), (x1, y1) in zip(choker_pts[:-1], choker_pts[1:]):
        m_choker_band |= capsule_mask(x0, y0, x1, y1, 2.5)
    _paint(body, m_choker_band, PAL['OUT'])
    m_choker_core = _erode4(m_choker_band, steps=1)
    stud_l = superellipse_mask(cx - 4.2, jy - 13.5, 1.05, 1.05, 2.2) & m_choker_core
    stud_r = superellipse_mask(cx + 4.2, jy - 13.5, 1.05, 1.05, 2.2) & m_choker_core
    _paint(body, stud_l | stud_r, PAL['SKIN'])
    masks['choker_band'] = m_choker_band

    # === 8. TOUCA COESA E ABA EM CAPSULA CONTINUA + LACO ESTATICO ===
    bh_x, bh_y = hx - 1.5, hy - 26.5
    cuff_mid_pts = cubic_bezier(
        (bh_x - 30.0, bh_y + 17.5),
        (bh_x - 10.0, bh_y + 7.5),
        (bh_x + 11.0, bh_y + 4.5),
        (bh_x + 29.5, bh_y + 8.5),
        24,
    )
    pts_x = np.array([p[0] for p in cuff_mid_pts])
    pts_y = np.array([p[1] for p in cuff_mid_pts])
    cuff_y_col = np.interp(PX[0], pts_x, pts_y)
    cuff_mid_y_grid = np.broadcast_to(cuff_y_col[None, :], (CH, CW))

    m_beanie_ear_l = superellipse_mask(bh_x - 25.0, bh_y - 3.0, 9.8, 8.2, power=2.15, angle_deg=-26.0)
    m_beanie_ear_r = superellipse_mask(bh_x + 17.5, bh_y - 16.0, 8.4, 12.2, power=2.15, angle_deg=11.0)
    m_beanie_dome = superellipse_mask(bh_x + 0.5, bh_y + 2.0, 29.5, 16.8, power=2.25, angle_deg=-10.5)
    m_beanie_all = (m_beanie_ear_l | m_beanie_ear_r | m_beanie_dome) & (PY <= cuff_mid_y_grid)

    _paint(body, m_beanie_all, PAL['HAT'])
    _paint(body, m_beanie_all & superellipse_mask(bh_x - 10, bh_y - 6, 21.0, 11.2, 2.0, -9.0), PAL['HAT_HI'])
    _paint(body, m_beanie_all & superellipse_mask(bh_x + 20, bh_y + 6, 12.5, 8.5, 2.0, -9.0), PAL['HAT_DK'])
    _paint(body, superellipse_mask(bh_x - 25.0, bh_y - 2.5, 4.8, 3.3, power=2.0, angle_deg=-26.0) & m_beanie_all, PAL['CUFF_DK'])
    _paint(body, superellipse_mask(bh_x + 17.5, bh_y - 15.5, 3.8, 6.2, power=2.0, angle_deg=11.0) & m_beanie_all, PAL['CUFF_DK'])

    m_cuff = np.zeros((CH, CW), dtype=bool)
    for (x0, y0), (x1, y1) in zip(cuff_mid_pts[:-1], cuff_mid_pts[1:]):
        m_cuff |= capsule_mask(x0, y0, x1, y1, 3.7)
    _paint(body, _dilate4(m_cuff) & ~m_cuff, PAL['OUT'])
    _paint(body, m_cuff, PAL['CUFF'])
    _paint(body, m_cuff & (PY <= cuff_mid_y_grid - 0.6), PAL['CUFF_HI'])
    m_cuff_inner = _erode4(m_cuff, steps=1)
    for idx_r in range(3, len(cuff_mid_pts) - 2, 4):
        rx0, ry0 = cuff_mid_pts[idx_r - 1]
        rx1, ry1 = cuff_mid_pts[idx_r + 1]
        tx, ty_r = rx1 - rx0, ry1 - ry0
        nrm = max(1e-6, math.hypot(tx, ty_r))
        nx, ny_r = -ty_r / nrm, tx / nrm
        mx_r, my_r = cuff_mid_pts[idx_r]
        rib_m = capsule_mask(mx_r - nx * 2.8, my_r - ny_r * 2.8, mx_r + nx * 2.8, my_r + ny_r * 2.8, 0.52) & m_cuff_inner
        _paint(body, rib_m, PAL['HAT_DK'])

    masks['beanie_dome'] = m_beanie_all
    masks['beanie_cuff'] = m_cuff

    # Brasao de morcego + asinhas brancas curvas na testa da touca
    bc_x, bc_y = bh_x + 2.5, bh_y - 3.5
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
    _paint(body, m_bcrest & superellipse_mask(bc_x - 1.0, bc_y - 2.0, 6.5, 2.5, 2.0), PAL['PUR_HI'])
    _paint(body, capsule_mask(bc_x - 2.3, bc_y + 0.2, bc_x - 2.3, bc_y + 0.7, 0.85), PAL['OUT'])
    _paint(body, capsule_mask(bc_x + 2.3, bc_y + 0.2, bc_x + 2.3, bc_y + 0.7, 0.85), PAL['OUT'])

    # Lacinho roxo 100% ESTATICO preso a touca (ZERO balanco proprio!)
    bw_x, bw_y = bh_x - 19.5, bh_y + 1.5
    ang_b = math.radians(-34.0)
    ca, sa = math.cos(ang_b), math.sin(ang_b)

    def rot_pt(px_l, py_l):
        return (bw_x + px_l * ca - py_l * sa, bw_y + px_l * sa + py_l * ca)

    bow_l_pts = [rot_pt(0, 0), rot_pt(-6.8, -4.2), rot_pt(-8.2, 0.0), rot_pt(-6.4, 4.2)]
    bow_r_pts = [rot_pt(0, 0), rot_pt(6.8, -4.2), rot_pt(8.2, 0.0), rot_pt(6.4, 4.2)]
    tail_1 = [rot_pt(-1, 1), rot_pt(-4.5, 7.5), rot_pt(-1.5, 7.5)]
    tail_2 = [rot_pt(1, 1), rot_pt(2.0, 7.2), rot_pt(5.0, 6.2)]
    m_bow = (poly_mask(body, bow_l_pts) | poly_mask(body, bow_r_pts) |
             poly_mask(body, tail_1) | poly_mask(body, tail_2) |
             superellipse_mask(bw_x, bw_y, 2.3, 2.2, 2.0))
    _paint(body, _dilate4(m_bow) & ~m_bow, PAL['OUT'])
    _paint(body, m_bow, PAL['PUR_HI'])
    _paint(body, m_bow & superellipse_mask(bw_x + 1.5, bw_y + 4.5, 7.0, 3.0, 2.0), PAL['PUR'])
    _paint(body, superellipse_mask(bw_x, bw_y, 1.8, 1.7, 2.0), PAL['PUR_LT'])
    curve_stroke(body, [rot_pt(-2.0, 0.0), rot_pt(-5.0, -0.5)], 0.55, PAL['PUR_DK'])
    curve_stroke(body, [rot_pt(2.0, 0.0), rot_pt(5.0, -0.5)], 0.55, PAL['PUR_DK'])

    ys_b, xs_b = np.nonzero(m_bow)
    masks['bow_rel_offset'] = (float(xs_b.mean() + 0.5 - bh_x), float(ys_b.mean() + 0.5 - bh_y))

    # === 8.5 VARINHA INTEIRA NA FRENTE DA CABECA/CABELO (REFERENCIAL LOCAL RIGIDO) ===
    th_w = math.radians(wand_angle)
    ux, uy = math.sin(th_w), -math.cos(th_w)
    vx, vy = math.cos(th_w), math.sin(th_w)
    w_bot_x, w_bot_y = hand_r_cx - ux * 11.0, hand_r_cy - uy * 11.0
    w_top_x, w_top_y = hand_r_cx + ux * 27.5, hand_r_cy + uy * 27.5

    def wand_pt(lx, ly):
        return (w_top_x + lx * vx + ly * ux, w_top_y + lx * vy + ly * uy)

    def wand_local_ellipse(lcx, lcy, rlx, rly, pwr=2.0):
        px_c, py_c = wand_pt(lcx, lcy)
        dlx = (PX - px_c) * vx + (PY - py_c) * vy
        dly = (PX - px_c) * ux + (PY - py_c) * uy
        return (np.abs(dlx / rlx) ** pwr + np.abs(dly / rly) ** pwr) <= 1.0

    # 1) Cabo reto com contorno limpo sobre manga/asa
    m_wand_shaft = capsule_mask(w_bot_x, w_bot_y, w_top_x, w_top_y, 1.85)
    _paint(body, _dilate4(m_wand_shaft) & ~m_wand_shaft, PAL['OUT'])
    _paint(body, m_wand_shaft, PAL['PUR'])
    _paint(body, capsule_mask(w_bot_x - 0.8 * vx, w_bot_y - 0.8 * vy, w_top_x - 0.8 * vx, w_top_y - 0.8 * vy, 0.75) & m_wand_shaft, PAL['PUR_HI'])

    # 2) Mao direita segurando o cabo por cima
    _paint(body, _dilate4(m_hand_r) & ~m_hand_r, PAL['OUT'])
    _paint(body, m_hand_r, PAL['SKIN'])

    # 3) Mini-asas brancas inteiras que batem na frente do cabelo/asas
    mw_tip_ly = 2.5 * wand_flap
    mw_span = 1.0 - 0.16 * max(0.0, wand_flap)
    m_wand_wings = np.zeros((CH, CW), dtype=bool)
    for ws in (-1, 1):
        w_wing = cubic_bezier(
            wand_pt(ws * 5.2, -1.0),
            wand_pt(ws * (10.5 * mw_span), 2.5 + mw_tip_ly * 0.7),
            wand_pt(ws * (15.2 * mw_span), -0.5 + mw_tip_ly),
            wand_pt(ws * 5.4, -3.8),
            12,
        )
        m_ww = poly_mask(body, w_wing)
        m_wand_wings |= m_ww
        _paint(body, _dilate4(m_ww) & ~m_ww, PAL['OUT'])
        _paint(body, m_ww, PAL['SKIN'])

    # 4) Ponta de morcego na frente de tudo
    m_wand_bat = (
        wand_local_ellipse(0.0, 0.0, 6.6, 3.8, 2.0) |
        poly_mask(body, [wand_pt(-6.2, 0.2), wand_pt(-6.4, 5.0), wand_pt(-1.4, 1.8)]) |
        poly_mask(body, [wand_pt(6.2, 0.2), wand_pt(6.4, 5.0), wand_pt(1.4, 1.8)])
    )
    _paint(body, _dilate4(m_wand_bat) & ~m_wand_bat, PAL['OUT'])
    _paint(body, m_wand_bat, PAL['PUR'])
    _paint(body, m_wand_bat & wand_local_ellipse(-1.2, 1.8, 6.2, 2.4, 2.0), PAL['PUR_HI'])
    _paint(body, wand_local_ellipse(-2.3, -0.2, 0.9, 1.1, 2.0), PAL['OUT'])
    _paint(body, wand_local_ellipse(2.3, -0.2, 0.9, 1.1, 2.0), PAL['OUT'])

    m_wand_excl = _dilate4(m_wand_shaft | m_hand_r | m_wand_bat | m_wand_wings | m_hair_back | m_hair_total | m_choker_band | m_head | m_ears)
    masks['jacket_interior'] = (
        _erode4(m_jack_l | m_jack_r | m_sleeve_l | m_sleeve_r, steps=2)
        & ~m_lap_l & ~m_lap_r & ~m_patch_x & ~m_hp & ~m_shirt & ~m_hand_l & ~m_wand_excl
    )
    masks['wand_shaft'] = m_wand_shaft & ~m_hand_r
    masks['wand_topper'] = m_wand_bat
    masks['wand_wings'] = m_wand_wings & ~_dilate4(m_wand_bat)
    masks['wand_tip'] = (float(w_top_x), float(w_top_y))
    m_head_hair_beanie = m_head | m_hair_back | m_hair_total | m_beanie_all | m_cuff
    masks['head_hair_beanie'] = m_head_hair_beanie

    # === 9. CONTORNO EXTERNO UNICO DA PERSONAGEM ===
    body.contorno(PAL['OUT'], diag=False, fora=True)

    final = Tela(CW, CH)
    final.colar(wings, 0, 0)
    final.colar(body, 0, 0)

    spark_coords = []
    if include_sparkles:
        safe_zone = _dilate4(m_head_hair_beanie)
        sparks = [
            (w_top_x + 10, w_top_y - 7, PAL['SPK_Y'], 0),
            (w_top_x + 1, w_top_y - 11, PAL['SPK_C'], 9),
            (w_top_x + 13, w_top_y + 5, PAL['SPK_P'], 18),
            (13, 72, PAL['SPK_C'], 24),
            (18, 102, PAL['SPK_Y'], 13),
        ]
        for sx, sy_s, col, off in sparks:
            ph = (spark_phase + off) % TOTAL_FRAMES
            ix, iy = int(round(sx)), int(round(sy_s))
            if not (1 <= ix < CW - 1 and 1 <= iy < CH - 1):
                continue
            if safe_zone[iy, ix]:
                continue
            if ph < 7:
                final.px(ix, iy, col)
                spark_coords.append((ix, iy))
            elif ph < 16:
                pts_s = [(ix, iy), (ix - 1, iy), (ix + 1, iy), (ix, iy - 1), (ix, iy + 1)]
                if all(not m_head_hair_beanie[py_s, px_s] for px_s, py_s in pts_s):
                    final.px(ix, iy, PAL['SKIN'])
                    for ddx, ddy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        final.px(ix + ddx, iy + ddy, col)
                    spark_coords.extend(pts_s)
            elif ph < 24:
                final.px(ix, iy, col)
                spark_coords.append((ix, iy))

    masks['spark_coords'] = spark_coords
    return final, masks


def save_transparent_gif(rgba_frames, out_path, duration_ms=FRAME_DURATION_MS):
    """GIF transparente com paleta global unica (sem flicker entre quadros)."""
    samples = []
    for i in (0, 9, 20, 30):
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
        t, msk = build_character_pose(reaction=rname, wand_angle=17.5, include_sparkles=True, spark_phase=9)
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

    # Animacao v4: 36 quadros @ 80ms = 2.88s
    # Corpo respira 1x devagar; asas feericas & mini-asas batem 9x rapido (inseto!); happy dura 1.28s!
    native_frames = []
    sparkless_frames = []
    gif_frames = []
    wand_tips = []
    wand_angles = []
    wand_topper_masks = []
    wand_wing_masks = []
    wing_flaps = []
    bow_offsets = []
    bow_dy_params = []
    reactions_seq = []

    for i in range(TOTAL_FRAMES):
        ph = 2.0 * math.pi * (i / float(TOTAL_FRAMES))
        wing_ph = 2.0 * math.pi * (9.0 * i / float(TOTAL_FRAMES))  # 9 batidas rapidas (4 quadros/batida!)
        flap = math.sin(wing_ph)
        fast_motion = abs(math.cos(wing_ph)) > 0.65
        wand_flap = math.sin(wing_ph)
        shimmer = math.sin(wing_ph + 0.5)

        torso_dy = math.sin(ph) * 1.1
        torso_dx = math.sin(ph) * 0.45
        head_dy = math.sin(ph - 0.45) * 1.3
        head_dx = math.sin(ph - 0.75) * 0.5
        hair_dy = math.sin(ph - 1.1) * 1.6
        pendant_dy = math.sin(ph - 0.85) * 1.1
        skirt_sway = math.sin(ph - 0.7) * 1.45
        arm_l_dx = math.sin(ph - 0.3) * 2.1
        arm_l_dy = math.cos(ph) * 1.5
        arm_r_dx = math.sin(ph) * 2.2
        arm_r_dy = -math.cos(ph) * 2.4
        wand_angle = 17.5 + math.sin(ph - 0.3) * 7.5

        # Expressao segurada por 1.28s (quadros 18..33) para leitura humana clara!
        react = 'happy' if 18 <= i <= 33 else 'wink'
        reactions_seq.append(react)

        kw = dict(
            reaction=react,
            torso_dy=torso_dy,
            torso_dx=torso_dx,
            head_dy=head_dy,
            head_dx=head_dx,
            hair_dy=hair_dy,
            pendant_dy=pendant_dy,
            skirt_sway=skirt_sway,
            arm_l_dx=arm_l_dx,
            arm_l_dy=arm_l_dy,
            arm_r_dx=arm_r_dx,
            arm_r_dy=arm_r_dy,
            wand_angle=wand_angle,
            wand_flap=wand_flap,
            flap=flap,
            shimmer=shimmer,
            fast_motion=fast_motion,
            spark_phase=i,
        )
        t_anim, m_anim = build_character_pose(include_sparkles=True, **kw)
        t_clean, _ = build_character_pose(include_sparkles=False, **kw)

        native_frames.append(t_anim.a)
        sparkless_frames.append(t_clean.a)
        gif_frames.append(t_anim.img(SCALE))

        wand_tips.append(m_anim['wand_tip'])
        wand_angles.append(wand_angle)
        wand_topper_masks.append(m_anim['wand_topper'])
        wand_wing_masks.append(m_anim['wand_wings'])
        wing_flaps.append(flap)
        bow_offsets.append(m_anim['bow_rel_offset'])
        bow_dy_params.append(0.0)

    gif_path = os.path.join(out_dir, 'pyxie-mascot-animated.gif')
    save_transparent_gif(gif_frames, gif_path, duration_ms=FRAME_DURATION_MS)
    outputs.append(gif_path)

    sprite_path = os.path.join(out_dir, 'pyxie-mascot-spritesheet.png')
    tira_arr = forja_saida.tira(native_frames, folga=0)
    forja_saida.png(tira_arr, sprite_path, k=1)
    outputs.append(sprite_path)

    # Tira de 6 quadros mostrando fases de asa (F00, F01), movimento do corpo (F09, F18) e sorriso (F24, F30)
    key_indices = [0, 1, 9, 18, 24, 30]
    rev = Tela(CW * SCALE * len(key_indices), CH * SCALE + 26, fundo='#0E071A')
    for k_i, f_idx in enumerate(key_indices):
        tmp_k = Tela(CW * SCALE, CH * SCALE)
        tmp_k.a = np.array(gif_frames[f_idx])
        rev.colar(tmp_k, k_i * CW * SCALE, 0)
        texto_grande(rev, k_i * CW * SCALE + 10, CH * SCALE + 5, f'F{f_idx:02d}', '#9EF0FF', k=2)
    rev_path = os.path.join(out_dir, 'pyxie-mascot-frames-review.png')
    forja_saida.png(rev, rev_path, k=1)
    outputs.append(rev_path)

    # Close-up 3x cobrindo aba esquerda da touca, cabelo/4 mechas roxas, coleira com 2 pinos e varinha na frente
    zoom_crop = Image.fromarray(reaction_arrays['wink'], 'RGBA').crop((14, 16, 122, 128))
    zoom_bg = Image.new('RGBA', zoom_crop.size, (14, 7, 26, 255))
    zoom_bg.alpha_composite(zoom_crop)
    zoom_path = os.path.join(out_dir, 'pyxie-mascot-zoom-check.png')
    zoom_bg.resize((zoom_crop.width * 3, zoom_crop.height * 3), Image.Resampling.NEAREST).save(zoom_path)
    outputs.append(zoom_path)

    # Comparativo lado a lado: original pyxie-hero.png vs Pixel Art Pyxie v5
    comp_w, comp_h = 620, 380
    comp_im = Image.new('RGBA', (comp_w, comp_h), (14, 7, 26, 255))
    if os.path.isfile(hero_path):
        hero = Image.open(hero_path).convert('RGBA')
        target_h = 310
        target_w = int(round(hero.width * (target_h / float(hero.height))))
        hero_rs = hero.resize((target_w, target_h), Image.Resampling.LANCZOS)
        comp_im.alpha_composite(hero_rs, (55, 22))
    v5_im = Image.fromarray(reaction_arrays['wink'], 'RGBA').resize((CW * SCALE, CH * SCALE), Image.Resampling.NEAREST)
    comp_im.alpha_composite(v5_im, (330, 14))
    comp_tela = Tela(comp_w, comp_h)
    comp_tela.a = np.array(comp_im)
    texto_grande(comp_tela, 68, 344, 'ORIGINAL HERO', '#E9D5FF', k=2)
    texto_grande(comp_tela, 355, 344, 'PIXEL ART V5', '#9EF0FF', k=2)
    comp_path = os.path.join(out_dir, 'pyxie-mascot-comparison.png')
    forja_saida.png(comp_tela, comp_path, k=1)
    outputs.append(comp_path)

    # Auditoria automatizada com os 12 portoes
    base_masks['anim_wand_tips'] = wand_tips
    base_masks['anim_wand_angles'] = wand_angles
    base_masks['anim_wand_topper_masks'] = wand_topper_masks
    base_masks['anim_wand_wing_masks'] = wand_wing_masks
    base_masks['anim_wing_flaps'] = wing_flaps
    base_masks['anim_bow_offsets'] = bow_offsets
    base_masks['anim_bow_dy'] = bow_dy_params
    base_masks['anim_reactions'] = reactions_seq

    audit_path = os.path.join(out_dir, 'pyxie-mascot-audit.json')
    audit_json, score = run_pyxie_audit(
        reaction_arrays=reaction_arrays,
        anim_frames=native_frames,
        palette_hex=list(PAL.values()),
        meta_masks=base_masks,
        sparkless_frames=sparkless_frames,
        report_path=audit_path,
        frame_duration_ms=FRAME_DURATION_MS,
    )
    outputs.append(audit_path)

    if args.preview_dir:
        os.makedirs(args.preview_dir, exist_ok=True)
        for p in outputs:
            shutil.copy2(p, os.path.join(args.preview_dir, os.path.basename(p)))

    print(f'NATIVE={CW}x{CH} EXPORT={CW*SCALE}x{CH*SCALE} FRAMES={TOTAL_FRAMES}@{FRAME_DURATION_MS}ms AUDIT_SCORE={score}/10 FAILS={len([i for i in audit_json["itens"] if not i["ok"]])}')
    for item in audit_json['itens']:
        status = 'PASS' if item['ok'] else 'FAIL'
        print(f'  [{status}] {item["portao"]} ({item["nome"]}): {item}')
    if not audit_json['ok']:
        sys.exit(2)


if __name__ == '__main__':
    main()
