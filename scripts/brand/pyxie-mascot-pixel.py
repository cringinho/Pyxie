# -*- coding: utf-8 -*-
"""
Pyxie Mascote Corpo Inteiro em Pixel Art (Forja v2 — desenhada pixel a pixel em camadas articuladas).
Segue PESQUISA_PIXEL_ART.md + forja_protocolo_de_entrega_de_modelo:
- ZERO downscale de pyxie-hero.png: nada de pixels cinza aleatorios ou sombreado quebrado.
- Cabeca genuinamente redonda com curva monotonica limpa.
- Asas feericas organicas curvadas por Bezier cubica (sem pontas quadradas).
- Camada de franja/cabelo POR CIMA do rosto: trocar expressao ou piscar NUNCA corta o cabelo.
- Animacao viva articulada em 24 quadros (respiracao do tronco, braco esquerdo, braco+varinha acenando,
  bater real de asas, brilho ciano iridescente, follow-through em cabelo/lacinho/brincos/saia, botas plantadas no chao).
"""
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

from motor.pixelart.nucleo.tela import Tela, cor  # noqa: E402
from motor.pixelart import saida as forja_saida  # noqa: E402

CW, CH = 84, 96
SCALE = 3

# Paleta controlada em rampas por matiz (zero cinza sujo!)
PAL = {
    'OUT': '#120B1C',       # contorno escuro profundo roxo-obsidiana
    'SKIN': '#FFFFFF',      # rosto e blusa branco puro
    'SKIN_SH': '#E7DDF7',   # sombra fria lilas sutil sob franja/queixo
    'HAT_DK': '#1F1B28',    # gorro / jaqueta sombra
    'HAT': '#2E293A',       # gorro / jaqueta base
    'HAT_HI': '#413B52',    # gorro / jaqueta realce
    'CUFF_DK': '#554F63',   # borda do gorro / lapela sombra
    'CUFF': '#726C82',      # borda do gorro / lapela base
    'CUFF_HI': '#928BA3',   # borda do gorro / lapela realce
    'HAIR_DK': '#171320',   # cabelo preto sombra
    'HAIR': '#241E30',      # cabelo preto base
    'HAIR_P1': '#7E22CE',   # mecha roxa sombra
    'HAIR_P2': '#A855F7',   # mecha roxa vibrante
    'HAIR_P3': '#C084FC',   # mecha roxa brilho
    'PUR_DK': '#6B21A8',    # saia / varinha / brasao sombra
    'PUR': '#9333EA',       # saia / varinha / brasao base
    'PUR_HI': '#C084FC',    # lacinho / patches / realce
    'PUR_LT': '#E9D5FF',    # brilho perolado roxo
    'PINK_DK': '#DB2777',   # rosa sombra
    'PINK': '#F472B6',      # nariz e blush
    'PINK_HI': '#FBCFE8',   # brilho bochecha / coracao
    # Asas feericas organicas (lilas -> perola -> ponta ciano)
    'W_OUT': '#4C1D95',
    'W_SH': '#9333EA',
    'W_MD': '#C084FC',
    'W_HI': '#F3E8FF',
    'W_CY': '#9EF0FF',
    # Brilhos da varinha
    'SPK_Y': '#FFE892',
    'SPK_C': '#9EF0FF',
    'SPK_P': '#FF88CC',
}


def cubic_bezier(p0, p1, p2, p3, steps=28):
    pts = []
    for i in range(steps + 1):
        u = i / float(steps)
        m = 1.0 - u
        x = m**3 * p0[0] + 3 * m**2 * u * p1[0] + 3 * m * u**2 * p2[0] + u**3 * p3[0]
        y = m**3 * p0[1] + 3 * m**2 * u * p1[1] + 3 * m * u**2 * p2[1] + u**3 * p3[1]
        pts.append((x, y))
    return pts


def outline_part(part: Tela, out_hex=PAL['OUT']):
    """Contorno 1px externo (vizinhanca-4) preservando detalhes ja desenhados."""
    out = part.copia()
    out.contorno(out_hex, diag=False, fora=True)
    return out


def elipse_in(t: Tela, cx, cy, rx, ry, c):
    t.elipse(cx, cy, rx, ry, c)


def line_thick(t: Tela, x0, y0, x1, y1, c, larg=1):
    t.linha(x0, y0, x1, y1, c, larg=larg)


def draw_wings(flap, shimmer):
    """Asas feericas curvas organicas atras dos ombros (zero pontas quadradas)."""
    t = Tela(CW, CH)
    cx = 41.0
    sy = 57.0
    up_dy = -4.2 * flap
    lo_dy = 2.2 * flap
    spread = 0.94 - 0.14 * max(0.0, flap) + 0.06 * min(0.0, flap)

    for side in (-1, 1):
        # Lobe superior em gota curva via 3 curvas de Bezier suaves
        top_edge = cubic_bezier(
            (cx + side * 12, sy + 1),
            (cx + side * (22 * spread), sy - 11 + up_dy * 0.45),
            (cx + side * (34 * spread), sy - 16 + up_dy * 0.95),
            (cx + side * (36 * spread), sy - 11 + up_dy),
            24,
        )
        outer_arc = cubic_bezier(
            (cx + side * (36 * spread), sy - 11 + up_dy),
            (cx + side * (37 * spread), sy - 4 + up_dy * 0.7),
            (cx + side * (31 * spread), sy + 4 + up_dy * 0.35),
            (cx + side * (23 * spread), sy + 5 + up_dy * 0.15),
            20,
        )
        ret_arc = cubic_bezier(
            (cx + side * (23 * spread), sy + 5 + up_dy * 0.15),
            (cx + side * (18 * spread), sy + 6),
            (cx + side * 14, sy + 5),
            (cx + side * 12, sy + 1),
            12,
        )
        upper_poly = top_edge + outer_arc[1:] + ret_arc[1:]
        m_upper = t.mascara_poli(upper_poly)
        t.pintar(m_upper, PAL['W_MD'])

        # Gradiente radial suave da raiz ate a ponta iridescente (sem faixa horizontal dura!)
        yy, xx = np.mgrid[0:CH, 0:CW]
        rx_dist = np.hypot((xx - (cx + side * 12.5)) / (24.0 * spread), (yy - (sy + 2.0)) / 18.0)
        t.pintar(m_upper & (rx_dist < 0.38), PAL['W_SH'])
        t.pintar(m_upper & (rx_dist > 0.58), PAL['W_HI'])
        if shimmer > -0.25:
            # Crescente ciano suave apenas na pontinha externa superior
            tip_dist = np.hypot((xx - (cx + side * 34.5 * spread)) / 6.2, (yy - (sy - 10.5 + up_dy * 0.85)) / 5.5)
            t.pintar(m_upper & (tip_dist < 0.85), PAL['W_CY'])

        # Nervura delicada acompanhando a curva
        for idx in (5, 10, 15):
            vx, vy = top_edge[idx]
            vx2, vy2 = cx + side * 14, sy + 2
            t.linha((vx * 0.65 + vx2 * 0.35), (vy * 0.65 + vy2 * 0.35) + 2, vx2, vy2 + 1, PAL['W_SH'])

        # Lobe inferior arredondado organico
        lo_cx = cx + side * (23 * spread)
        lo_cy = sy + 9.5 + lo_dy * 0.65
        m_lower = t.mascara_elipse(lo_cx, lo_cy, 8.2 * spread, 5.2)
        t.pintar(m_lower, PAL['W_MD'])
        t.pintar(t.mascara_elipse(lo_cx - side * 1.5, lo_cy - 0.8, 4.8 * spread, 3.0), PAL['W_HI'])
        if shimmer > 0.15:
            t.px(int(round(lo_cx + side * 4)), int(round(lo_cy + 1)), PAL['W_CY'])
        # Contorno seletivo roxo nas asas para nao brigar com a jaqueta escura
        t = outline_part(t, PAL['W_OUT'])
    return t


def draw_back_hair(head_dy, hair_dy):
    t = Tela(CW, CH)
    cx, cy = 41, 40 + head_dy
    # Massa posterior do cabelo preto emoldurando os dois lados de forma arredondada
    t.elipse(cx, cy - 2, 22.0, 15.5, PAL['HAIR_DK'])
    # Pontinhas inferiores viradinhas para fora como em pyxie-hero.png (follow-through)
    pts_l = [
        (cx - 20, cy + 4),
        (cx - 25, cy + 11 + hair_dy),
        (cx - 18, cy + 12 + hair_dy),
        (cx - 14, cy + 7),
    ]
    pts_r = [
        (cx + 20, cy + 4),
        (cx + 25, cy + 10 + hair_dy),
        (cx + 18, cy + 11 + hair_dy),
        (cx + 14, cy + 7),
    ]
    t.poli(pts_l, PAL['HAIR_DK'])
    t.poli(pts_r, PAL['HAIR_DK'])
    return outline_part(t, PAL['OUT'])


def draw_legs_and_boots(torso_dy):
    """Botas firmemente plantadas no chao (y=93); joelhos flexionam sutilmente sem deslizar."""
    t = Tela(CW, CH)
    hip_y = 77 + torso_dy
    for side in (-1, 1):
        lx = 41 + side * 6.5
        # Perna branca com meia arrastao nitida
        leg_mask = np.zeros((CH, CW), dtype=bool)
        for y in range(hip_y, 89):
            for x in range(int(lx - 4), int(lx + 5)):
                leg_mask[y, x] = True
                t.px(x, y, PAL['SKIN'])
                # Criss-cross limpo 4px de meia arrastao
                if ((x + y) % 4 == 0) or ((x - y) % 4 == 0):
                    t.px(x, y, PAL['OUT'])
        # Bota preta encostada no chao (y=88..93 fixo!)
        t.elipse(lx, 90.5, 5.2, 2.8, PAL['HAT'])
        t.ret(lx - 4, 91, lx + 4, 93, PAL['HAT_DK'])
        # Realce cinza no bico da bota
        t.elipse(lx, 90.2, 2.5, 1.1, PAL['CUFF'])
    return outline_part(t, PAL['OUT'])


def draw_skirt(torso_dy, skirt_sway):
    t = Tela(CW, CH)
    top_y = 70 + torso_dy
    bot_y = 79 + torso_dy
    pts = [
        (30, top_y),
        (52, top_y),
        (55 + skirt_sway, bot_y),
        (41 + skirt_sway // 2, bot_y + 1),
        (27 + skirt_sway, bot_y),
    ]
    t.poli(pts, PAL['PUR'])
    # Pregas verticais da saia + brilho no lado esquerdo-superior (luz)
    t.poli([(30, top_y), (40, top_y), (39 + skirt_sway // 2, bot_y), (28 + skirt_sway, bot_y)], PAL['PUR_HI'])
    for px_x in (34, 41, 48):
        t.linha(px_x, top_y + 1, px_x + (px_x - 41) // 4 + skirt_sway // 2, bot_y, PAL['PUR_DK'])
    return outline_part(t, PAL['OUT'])


def draw_torso(torso_dy, pendant_dy):
    t = Tela(CW, CH)
    cy = 63 + torso_dy

    # Camisa branca central em V
    t.poli([(34, cy - 10), (48, cy - 10), (49, cy + 8), (33, cy + 8)], PAL['SKIN'])

    # Choker preto com 2 tachinhas brancas
    t.ret(33, cy - 10, 49, cy - 8, PAL['OUT'])
    t.px(37, cy - 9, PAL['SKIN'])
    t.px(38, cy - 9, PAL['SKIN'])
    t.px(44, cy - 9, PAL['SKIN'])
    t.px(45, cy - 9, PAL['SKIN'])

    # Colar preto em V + pingente de coracao roxo (balanca com follow-through)
    t.linha(36, cy - 8, 41, cy - 2 + pendant_dy, PAL['OUT'])
    t.linha(46, cy - 8, 41, cy - 2 + pendant_dy, PAL['OUT'])
    hy = cy - 1 + pendant_dy
    for dx, dy in ((-1, -1), (1, -1), (-2, 0), (-1, 0), (0, 0), (1, 0), (2, 0), (-1, 1), (0, 1), (1, 1), (0, 2)):
        t.px(41 + dx, hy + dy, PAL['PUR_HI'])
    # Contorno fino no pingente
    t.px(41, hy - 1, PAL['OUT'])
    t.px(41, hy + 3, PAL['OUT'])

    # Jaqueta escura aberta (esq e dir) + sombra na borda inferior
    left_j = [(27, cy - 8), (35, cy - 8), (35, cy + 9), (26, cy + 9)]
    right_j = [(47, cy - 8), (55, cy - 8), (56, cy + 9), (47, cy + 9)]
    t.poli(left_j, PAL['HAT'])
    t.poli(right_j, PAL['HAT'])
    # Lapelas cinzas dobradas
    t.poli([(34, cy - 8), (38, cy - 3), (35, cy + 2), (33, cy - 2)], PAL['CUFF'])
    t.poli([(48, cy - 8), (44, cy - 3), (47, cy + 2), (49, cy - 2)], PAL['CUFF'])
    # Patch "X" roxo na barra esquerda
    for d in (-2, -1, 0, 1, 2):
        t.px(30 + d, cy + 5 + d, PAL['PUR_HI'])
        t.px(30 + d, cy + 5 - d, PAL['PUR_HI'])
    # Patch coracao lilas na barra direita
    for dx, dy in ((-1, -1), (1, -1), (-2, 0), (-1, 0), (0, 0), (1, 0), (2, 0), (-1, 1), (0, 1), (1, 1), (0, 2)):
        t.px(52 + dx, cy + 5 + dy, PAL['PUR_HI'])

    return outline_part(t, PAL['OUT'])


def draw_left_arm(arm_dx, arm_dy):
    t = Tela(CW, CH)
    # Manga escura inclinada + maozinha branca saindo da manga
    sx, sy = 27, 56 + arm_dy
    ex, ey = 20 + arm_dx, 66 + arm_dy
    t.poli([(sx, sy), (sx + 3, sy + 6), (ex + 5, ey + 2), (ex, ey - 3)], PAL['HAT'])
    t.elipse(ex - 1, ey + 2, 3.2, 3.0, PAL['SKIN'])
    # Marquinha dos dedos como na pyxie-hero.png
    t.px(int(round(ex - 2)), int(round(ey + 2)), PAL['OUT'])
    t.px(int(round(ex - 1)), int(round(ey + 3)), PAL['OUT'])
    return outline_part(t, PAL['OUT'])


def draw_right_arm_and_wand(wand_dx, wand_dy, spark_phase):
    t = Tela(CW, CH)
    # Manga direita + maozinha segurando a varinha que acena em arco
    sx, sy = 54, 56 + wand_dy // 2
    hx, hy = 61 + wand_dx, 66 + wand_dy
    t.poli([(sx, sy), (sx - 2, sy + 6), (hx - 4, hy + 2), (hx, hy - 3)], PAL['HAT'])
    t.elipse(hx + 1, hy + 1, 3.0, 2.8, PAL['SKIN'])

    # Varinha roxa inclinada para cima/fora
    bot_x, bot_y = hx - 2, hy + 9
    top_x, top_y = hx + 5 + wand_dx, hy - 14 + wand_dy
    t.linha(bot_x, bot_y, top_x, top_y, PAL['PUR_DK'], larg=2)
    t.linha(bot_x, bot_y - 1, top_x, top_y, PAL['PUR'], larg=1)

    # Mini-asinhas brancas curvas nas laterais da ponta da varinha
    t.poli([(top_x - 3, top_y), (top_x - 8, top_y - 1), (top_x - 9, top_y + 2), (top_x - 4, top_y + 2)], PAL['SKIN'])
    t.poli([(top_x + 3, top_y), (top_x + 8, top_y - 1), (top_x + 9, top_y + 2), (top_x + 4, top_y + 2)], PAL['SKIN'])

    # Cabecinha de morcego roxa no topo da varinha
    t.poli([
        (top_x - 4, top_y - 4),
        (top_x - 1, top_y - 2),
        (top_x + 1, top_y - 2),
        (top_x + 4, top_y - 4),
        (top_x + 3, top_y + 2),
        (top_x - 3, top_y + 2),
    ], PAL['PUR_HI'])
    t.px(int(round(top_x - 1)), int(round(top_y)), PAL['OUT'])
    t.px(int(round(top_x + 1)), int(round(top_y)), PAL['OUT'])

    outlined = outline_part(t, PAL['OUT'])

    # Particulas magicas brilhando perto da ponta da varinha (sem contorno preto!)
    sparks = [
        (top_x + 6, top_y - 6, PAL['SPK_Y'], 0),
        (top_x - 7, top_y - 5, PAL['SPK_C'], 6),
        (top_x + 9, top_y + 4, PAL['SPK_P'], 12),
        (10, 49, PAL['SPK_C'], 16),
        (13, 68, PAL['SPK_Y'], 9),
    ]
    for px_x, px_y, col, off in sparks:
        ph = (spark_phase + off) % 24
        ix, iy = int(round(px_x)), int(round(px_y))
        if ph < 5:
            outlined.px(ix, iy, col)
        elif ph < 11:
            outlined.px(ix, iy, PAL['SKIN'])
            for ddx, ddy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                outlined.px(ix + ddx, iy + ddy, col)
        elif ph < 16:
            outlined.px(ix, iy, col)

    return outlined


def draw_head_and_face(head_dy, reaction='wink'):
    """Cabeca redonda pura (#FFFFFF) + expressao. Franja sera desenhada DEPOIS (camada superior!)."""
    t = Tela(CW, CH)
    cx, cy = 41, 39 + head_dy
    t.elipse(cx, cy, 18.0, 13.5, PAL['SKIN'])
    # Sombra fria sutil sob o topo/franja (lilas muito leve)
    m_head = t.mascara_elipse(cx, cy, 18.0, 13.5)
    t.pintar(m_head & (np.mgrid[0:CH, 0:CW][0] < (cy - 7)), PAL['SKIN_SH'])
    t = outline_part(t, PAL['OUT'])

    # --- Desenho das expressoes DENTRO da area limpa do rosto ---
    ny = cy + 3  # narizinho central
    for nx in (cx - 1, cx, cx + 1):
        t.px(nx, ny, PAL['PINK'])
    t.px(cx, ny + 1, PAL['OUT'])

    def draw_blush(wide=False):
        span = ((-12, -11, -9, -8), (8, 9, 11, 12)) if not wide else (range(-14, -6), range(7, 15))
        for group in span:
            for bx in group:
                t.px(cx + bx, ny + 3, PAL['PINK_HI'])
                if wide or (abs(bx) % 3 != 0):
                    t.px(cx + bx, ny + 4, PAL['PINK'])

    def draw_smug_eye(ex, ey, half=False):
        # Olhao escuro estilo pyxie-hero com palpebra inclinada marota e cilinho
        for dy in range(-2 if half else -3, 4):
            for dx in range(-3, 4):
                if abs(dx) == 3 and dy in (-3, 3):
                    continue
                if half and dy < -1:
                    continue
                t.px(ex + dx, ey + dy, PAL['OUT'])
        side = -1 if ex < cx else 1
        # Aba inclinada caracteristica no topo da palpebra
        t.px(ex - 4, ey - 2 if not half else ey - 1, PAL['OUT'])
        t.px(ex + 4, ey - 2 if not half else ey - 1, PAL['OUT'])
        t.px(ex + side * 3, ey + 3, PAL['OUT'])
        t.px(ex + side * 4, ey + 3, PAL['OUT'])
        if half:
            t.px(ex - 1, ey, PAL['SKIN'])

    def draw_smile():
        for mx, my in ((-4, 0), (-3, 1), (-2, 1), (-1, 1), (0, 1), (1, 1), (2, 1), (3, 1), (4, 0)):
            t.px(cx + mx, ny + 4 + my, PAL['OUT'])

    if reaction == 'wink':
        # Olho esq '>' piscando com cilios + olho dir grande estilo Kuromi/Pyxie
        for ddx, ddy in ((-3, -2), (-2, -1), (-1, -1), (0, 0), (-1, 1), (-2, 1), (-3, 2)):
            t.px(cx - 8 + ddx, cy + ddy, PAL['OUT'])
        t.px(cx - 11, cy + 3, PAL['OUT'])
        draw_smug_eye(cx + 9, cy + 1, half=False)
        draw_blush()
        draw_smile()

    elif reaction == 'smug':
        draw_smug_eye(cx - 9, cy + 1, half=True)
        draw_smug_eye(cx + 9, cy + 1, half=True)
        draw_blush()
        # Sorrisinho ':3' confiante
        for mx, my in ((-4, 0), (-3, 1), (-2, 1), (-1, 0), (0, 0), (1, 0), (2, 1), (3, 1), (4, 0)):
            t.px(cx + mx, ny + 4 + my, PAL['OUT'])

    elif reaction == 'happy':
        for ex in (cx - 9, cx + 9):
            for ddx, ddy in ((-4, 1), (-3, 0), (-2, -1), (-1, -1), (0, -1), (1, -1), (2, 0), (3, 1)):
                t.px(ex + ddx, cy + 1 + ddy, PAL['OUT'])
                t.px(ex + ddx, cy + 2 + ddy, PAL['OUT'])
        draw_blush()
        # Boquinha aberta feliz :D
        for mx in range(-3, 4):
            t.px(cx + mx, ny + 3, PAL['OUT'])
            t.px(cx + mx, ny + 4, PAL['PINK'])
            t.px(cx + mx, ny + 5, PAL['PINK'] if abs(mx) < 3 else PAL['OUT'])
        t.px(cx - 4, ny + 4, PAL['OUT'])
        t.px(cx + 4, ny + 4, PAL['OUT'])
        for mx in range(-2, 3):
            t.px(cx + mx, ny + 6, PAL['OUT'])

    elif reaction == 'blush':
        # Olhos '> <' tsundere corada
        for ddx, ddy in ((-3, -2), (-2, -1), (-1, -1), (0, 0), (-1, 1), (-2, 1), (-3, 2)):
            t.px(cx - 8 + ddx, cy + ddy, PAL['OUT'])
        for ddx, ddy in ((3, -2), (2, -1), (1, -1), (0, 0), (1, 1), (2, 1), (3, 2)):
            t.px(cx + 8 + ddx, cy + ddy, PAL['OUT'])
        draw_blush(wide=True)
        for mx, my in ((-4, 1), (-3, 0), (-2, 1), (-1, 1), (0, 0), (1, 1), (2, 1), (3, 0), (4, 1)):
            t.px(cx + mx, ny + 4 + my, PAL['OUT'])

    elif reaction == 'grumpy':
        draw_smug_eye(cx - 9, cy + 1, half=True)
        draw_smug_eye(cx + 9, cy + 1, half=True)
        # Sobrancelhas em V bravo abaixo da franja
        for i in range(5):
            t.px(cx - 12 + i, cy - 3 + i // 2, PAL['OUT'])
            t.px(cx + 12 - i, cy - 3 + i // 2, PAL['OUT'])
        draw_blush()
        for mx, my in ((-3, 2), (-2, 1), (-1, 0), (0, 0), (1, 0), (2, 1), (3, 2)):
            t.px(cx + mx, ny + 4 + my, PAL['OUT'])

    elif reaction == 'surprised':
        for ex in (cx - 9, cx + 9):
            t.elipse(ex, cy + 1, 3.6, 4.0, PAL['OUT'])
            t.elipse(ex - 1, cy - 1, 1.2, 1.2, PAL['SKIN'])
            t.px(ex + 1, cy + 2, PAL['PUR_HI'])
        draw_blush()
        t.elipse(cx, ny + 4.5, 2.2, 2.2, PAL['OUT'])
        t.px(cx, ny + 4, PAL['PINK'])

    return t


def draw_hair_bangs_top(head_dy, hair_dy):
    """Franja preta + mechas roxas vibrantes + brincos — desenhado POR CIMA do rosto (NUNCA corta ao trocar expressao!)."""
    t = Tela(CW, CH)
    cx, cy = 41, 39 + head_dy

    # Mechas laterais emoldurando o rosto em curva suave
    t.poli([(cx - 19, cy - 11), (cx - 15, cy - 11), (cx - 15, cy + 10 + hair_dy), (cx - 21, cy + 8 + hair_dy)], PAL['HAIR'])
    t.poli([(cx + 15, cy - 11), (cx + 19, cy - 11), (cx + 21, cy + 8 + hair_dy), (cx + 15, cy + 10 + hair_dy)], PAL['HAIR'])

    # Franja central assimetrica em V (como em pyxie-hero.png) acima dos olhos, deixando expressao sempre nitida
    t.poli([(cx - 16, cy - 12), (cx + 16, cy - 12), (cx + 15, cy - 5), (cx - 15, cy - 5)], PAL['HAIR'])
    t.poli([(cx - 5, cy - 11), (cx + 3, cy - 11), (cx - 4, cy - 1), (cx - 8, cy - 4)], PAL['HAIR'])
    t.poli([(cx + 2, cy - 11), (cx + 9, cy - 11), (cx + 7, cy - 2), (cx + 3, cy - 5)], PAL['HAIR'])

    # Mechas roxas vibrantes internas (assinatura da Pyxie!)
    t.linha(cx - 15, cy - 8, cx - 15, cy + 7 + hair_dy, PAL['HAIR_P2'], larg=2)
    t.linha(cx + 15, cy - 8, cx + 15, cy + 7 + hair_dy, PAL['HAIR_P2'], larg=2)
    t.linha(cx - 2, cy - 10, cx - 6, cy - 3, PAL['HAIR_P2'])
    t.linha(cx + 5, cy - 10, cx + 7, cy - 4, PAL['HAIR_P3'])

    # Brincos cinzas retangulares pendurados nas laterais
    for ex, ey in ((cx - 16, cy + 10 + hair_dy), (cx + 16, cy + 9 + hair_dy)):
        t.ret(ex - 1, ey, ex, ey + 3, PAL['CUFF_HI'])

    return outline_part(t, PAL['OUT'])


def draw_beanie_top(head_dy, bow_dy):
    """Gorro iconico com 2 orelhinhas redondas, lacinho pastel no esquerdo, aba cinza e brasao de morcego."""
    t = Tela(CW, CH)
    cx, cy = 41, 21 + head_dy

    # Orelha esquerda (inclinada fofa) e orelha direita (mais alta)
    t.elipse(cx - 19, cy - 5, 6.2, 5.2, PAL['HAT'])
    t.elipse(cx - 19, cy - 5, 3.0, 2.0, PAL['CUFF_DK'])

    t.elipse(cx + 12, cy - 12, 5.4, 7.0, PAL['HAT'])
    t.elipse(cx + 12, cy - 12, 2.3, 3.8, PAL['CUFF_DK'])

    # Corpo redondo do gorro cobrindo o topo da cabeca
    t.elipse(cx - 1, cy - 1, 20.5, 11.5, PAL['HAT'])
    t.elipse(cx - 3, cy - 4, 15.0, 6.0, PAL['HAT_HI'])

    # Borda / aba cinza canelada do gorro curvando pela testa
    brim_pts = [
        (cx - 21, cy + 4),
        (cx - 12, cy + 1),
        (cx, cy),
        (cx + 12, cy + 1),
        (cx + 19, cy + 4),
        (cx + 18, cy + 9),
        (cx + 11, cy + 6),
        (cx, cy + 5),
        (cx - 11, cy + 6),
        (cx - 20, cy + 9),
    ]
    t.poli(brim_pts, PAL['CUFF'])
    for rx in (-15, -9, -3, 3, 9, 14):
        by = cy + 2 + abs(rx) // 7
        t.linha(cx + rx, by, cx + rx - 1, by + 3, PAL['HAT_DK'])

    # Asinhas brancas curvadas para cima ao lado do brasao de morcego
    t.poli([(cx - 4, cy - 2), (cx - 10, cy - 4), (cx - 11, cy - 1), (cx - 5, cy)], PAL['SKIN'])
    t.poli([(cx + 3, cy - 2), (cx + 9, cy - 4), (cx + 10, cy - 1), (cx + 4, cy)], PAL['SKIN'])
    # Brasao de morcego roxo na testa do gorro
    t.poli([
        (cx - 5, cy - 7),
        (cx - 2, cy - 5),
        (cx + 1, cy - 5),
        (cx + 4, cy - 7),
        (cx + 3, cy - 1),
        (cx - 4, cy - 1),
    ], PAL['PUR_HI'])
    t.px(cx - 2, cy - 4, PAL['OUT'])
    t.px(cx + 1, cy - 4, PAL['OUT'])

    # Lacinho lilas fofo na base da orelha esquerda (cheinho, com no central e fitinhas)
    bx, by = cx - 15, cy - 2 + bow_dy
    t.elipse(bx - 3.2, by, 2.5, 2.0, PAL['PUR_HI'])
    t.elipse(bx + 3.2, by, 2.5, 2.0, PAL['PUR_HI'])
    t.ret(bx - 1, by - 1, bx + 1, by + 1, PAL['PUR_LT'])
    t.linha(bx - 1, by + 1, bx - 3, by + 4 + bow_dy, PAL['PUR'])
    t.linha(bx + 1, by + 1, bx + 2, by + 4 + bow_dy, PAL['PUR'])

    return outline_part(t, PAL['OUT'])


def render_pose(
    reaction='wink',
    torso_dy=0,
    head_dy=0,
    hair_dy=0,
    bow_dy=0,
    pendant_dy=0,
    skirt_sway=0,
    arm_dx=0,
    arm_dy=0,
    wand_dx=0,
    wand_dy=0,
    flap=0.0,
    shimmer=0.5,
    spark_phase=0,
):
    canvas = Tela(CW, CH)
    layers = [
        draw_wings(flap=flap, shimmer=shimmer),
        draw_back_hair(head_dy=head_dy, hair_dy=hair_dy),
        draw_legs_and_boots(torso_dy=torso_dy),
        draw_skirt(torso_dy=torso_dy, skirt_sway=skirt_sway),
        draw_torso(torso_dy=torso_dy, pendant_dy=pendant_dy),
        draw_left_arm(arm_dx=arm_dx, arm_dy=arm_dy),
        draw_right_arm_and_wand(wand_dx=wand_dx, wand_dy=wand_dy, spark_phase=spark_phase),
        draw_head_and_face(head_dy=head_dy, reaction=reaction),
        draw_hair_bangs_top(head_dy=head_dy, hair_dy=hair_dy),
        draw_beanie_top(head_dy=head_dy, bow_dy=bow_dy),
    ]
    for ly in layers:
        canvas.colar(ly, 0, 0)
    return canvas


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

    reactions = ['wink', 'smug', 'happy', 'blush', 'grumpy', 'surprised']
    reaction_telas = {}
    outputs = []

    for rname in reactions:
        t = render_pose(reaction=rname, flap=0.0, shimmer=0.8, spark_phase=6)
        reaction_telas[rname] = t
        out_p = os.path.join(out_dir, f'pyxie-mascot-{rname}.png')
        forja_saida.png(t, out_p, k=SCALE)
        outputs.append(out_p)

    # Folha de revisao 3x2 com rotulos legiveis via Forja
    sheet = Tela(CW * SCALE * 3, CH * SCALE * 2 + 40, fundo='#0E071A')
    for idx, rname in enumerate(reactions):
        col_i = idx % 3
        row_i = idx // 3
        x0 = col_i * CW * SCALE
        y0 = row_i * (CH * SCALE + 20)
        sheet.colar(Tela(CW * SCALE, CH * SCALE), x0, y0)
        im3 = reaction_telas[rname].img(SCALE)
        arr3 = np.array(im3)
        tmp = Tela(CW * SCALE, CH * SCALE)
        tmp.a = arr3
        sheet.colar(tmp, x0, y0)
        from motor.pixelart.nucleo.tela import texto_grande
        texto_grande(sheet, x0 + 12, y0 + CH * SCALE + 4, rname.upper(), '#E9D5FF', k=2)
    sheet_path = os.path.join(out_dir, 'pyxie-mascot-reactions.png')
    forja_saida.png(sheet, sheet_path, k=1)
    outputs.append(sheet_path)

    # Animacao viva articulada: 24 quadros (2.0s @ 83ms) — sem balao de fala!
    total = 24
    native_frames = []
    gif_frames = []
    for i in range(total):
        ph = 2.0 * math.pi * (i / float(total))
        # Ciclo harmonico com defasagem realista (respiracao -> cabeca -> cabelo/saia/lacinho)
        torso_dy = round(math.sin(ph) * 0.9)                    # 0, -1, 0, +1
        head_dy = round(math.sin(ph - 0.5) * 1.1)               # segue tronco 2 quadros depois
        hair_dy = round(math.sin(ph - 1.1) * 1.2)               # follow-through no cabelo e brincos
        bow_dy = round(math.sin(ph - 1.4) * 0.8)                # fitinha do lacinho
        pendant_dy = round(math.sin(ph - 0.9) * 0.9)            # pingente
        skirt_sway = round(math.sin(ph - 0.7) * 1.1)            # movimento da saia
        arm_dx = round(math.sin(ph - 0.3) * 1.8)                # braco esquerdo balanca
        arm_dy = round(math.cos(ph) * 1.1)
        wand_dx = round(math.sin(ph) * 2.0)                     # varinha acena em arco magico
        wand_dy = round(-math.cos(ph) * 2.4)
        flap = math.sin(2.0 * ph)                               # asas batem 2x por ciclo com empuxo
        shimmer = math.sin(2.0 * ph + 0.6)
        react = 'happy' if i in (11, 12, 13, 14) else 'wink'    # sorriso feliz mantendo franja intacta!

        pose = render_pose(
            reaction=react,
            torso_dy=torso_dy,
            head_dy=head_dy,
            hair_dy=hair_dy,
            bow_dy=bow_dy,
            pendant_dy=pendant_dy,
            skirt_sway=skirt_sway,
            arm_dx=arm_dx,
            arm_dy=arm_dy,
            wand_dx=wand_dx,
            wand_dy=wand_dy,
            flap=flap,
            shimmer=shimmer,
            spark_phase=i,
        )
        native_frames.append(pose.a)
        gif_frames.append(pose.img(SCALE))

    gif_path = os.path.join(out_dir, 'pyxie-mascot-animated.gif')
    save_transparent_gif(gif_frames, gif_path, duration_ms=83)
    outputs.append(gif_path)

    sprite_path = os.path.join(out_dir, 'pyxie-mascot-spritesheet.png')
    tira_arr = forja_saida.tira(native_frames, folga=0)
    forja_saida.png(tira_arr, sprite_path, k=1)
    outputs.append(sprite_path)

    # Tira de conferencia de 6 quadros-chave da animacao para inspecao visual lado a lado
    key_indices = [0, 4, 8, 12, 16, 20]
    rev = Tela(CW * SCALE * len(key_indices), CH * SCALE + 24, fundo='#0E071A')
    from motor.pixelart.nucleo.tela import texto_grande
    for k_i, f_idx in enumerate(key_indices):
        im_k = gif_frames[f_idx]
        tmp_k = Tela(CW * SCALE, CH * SCALE)
        tmp_k.a = np.array(im_k)
        rev.colar(tmp_k, k_i * CW * SCALE, 0)
        texto_grande(rev, k_i * CW * SCALE + 8, CH * SCALE + 4, f'F{f_idx:02d}', '#9EF0FF', k=2)
    rev_path = os.path.join(out_dir, 'pyxie-mascot-frames-review.png')
    forja_saida.png(rev, rev_path, k=1)
    outputs.append(rev_path)

    if args.preview_dir:
        os.makedirs(args.preview_dir, exist_ok=True)
        for p in outputs:
            shutil.copy2(p, os.path.join(args.preview_dir, os.path.basename(p)))

    print(f'NATIVE={CW}x{CH} EXPORT={CW*SCALE}x{CH*SCALE} FRAMES={total}')
    for p in outputs:
        print(f'OK: {os.path.basename(p)} ({os.path.getsize(p)} bytes)')


if __name__ == '__main__':
    main()
