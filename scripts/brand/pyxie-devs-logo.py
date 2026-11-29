# -*- coding: utf-8 -*-
"""
Pyxie Devs — Mascote Gato-Morcego com Asas Feéricas (Forja Pixel Art)
Usa o núcleo de saída da Forja (E:\\BRAIN\\forja\\motor\\pixelart\\saida.py) quando disponível.

Regras visuais garantidas matematicamente:
- Simetria 100% exata (espelhamento x -> W-1-x) no corpo principal, orelhas, olhos,
  nariz simétrico, boca em formato de 3 (:3 / ω), bochechas coradas estáticas, lacinho
  esculpido na cabeça e 4 asas feéricas.
- Partículas/brilhos desenhados APÓS o espelhamento em posições orgânicas assimétricas.
- Gera 4 saídas em public/assets/brand/:
  1) pyxie-devs-icon-static.png             (estática com fundo, 512x512)
  2) pyxie-devs-icon.png                    (estática SEM fundo, 512x512)
     pyxie-devs-icon-transparent.png        (alias explícito sem fundo, 512x512)
  3) pyxie-devs-icon-spritesheet.png        (spritesheet horizontal 24 quadros, SEM fundo, 1x nativo 64px via Forja)
     pyxie-devs-icon-spritesheet-grid.png   (grade 6x4 ampliada 2x para inspeção)
  4) pyxie-devs-icon-animated.gif           (GIF animado 2.0s com fundo, 400x400)
     pyxie-devs-icon-animated-transparent.gif (GIF animado 2.0s SEM fundo, 400x400)
"""
import argparse
import math
import os
import random
import shutil
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

FORJA_ROOT = r'E:\BRAIN\forja'
if os.path.isdir(FORJA_ROOT) and FORJA_ROOT not in sys.path:
    sys.path.insert(0, FORJA_ROOT)

try:
    from motor.pixelart import saida as forja_saida
    USING_FORJA = True
except Exception:
    forja_saida = None
    USING_FORJA = False

W, H = 64, 64

C = {
    'T': (0, 0, 0, 0),
    'BG': (14, 7, 26, 255),
    'OUT': (18, 9, 32, 255),
    # Pelagem gato-morcego (1 tom mais vivo para leitura nítida em 48x48)
    'FUR_D': (48, 22, 84, 255),
    'FUR_M': (84, 42, 146, 255),
    'FUR_L': (128, 72, 202, 255),
    'FUR_H': (176, 126, 238, 255),
    # Orelha interna (membrana de morcego rosa-magenta)
    'EAR_D': (138, 22, 82, 255),
    'EAR_M': (222, 44, 128, 255),
    'EAR_L': (255, 126, 186, 255),
    # Asas feéricas (translúcidas brilhantes lilás/ciano)
    'W_OUT': (72, 34, 128, 255),
    'W_SH': (168, 118, 245, 255),
    'W_MD': (216, 184, 255, 255),
    'W_HI': (244, 234, 255, 255),
    'W_CY': (162, 242, 255, 255),
    # Olhos, nariz, boca :3, bochechas estáticas
    'EYE_D': (20, 8, 34, 255),
    'EYE_M': (242, 36, 128, 255),
    'EYE_G': (255, 178, 218, 255),
    'WHT': (255, 252, 255, 255),
    'BLUSH': (255, 92, 158, 255),
    'BLUSH_S': (226, 62, 130, 255),
    'NOSE': (255, 114, 176, 255),
    'NOSE_D': (214, 52, 122, 255),
    'MOUTH': (22, 8, 36, 255),
    # Lacinho gótico-kawaii melhorado
    'BOW_OUT': (24, 10, 42, 255),
    'BOW_D': (122, 44, 172, 255),
    'BOW_M': (184, 106, 238, 255),
    'BOW_H': (240, 212, 255, 255),
    'GEM': (255, 42, 133, 255),
    'GEM_H': (255, 204, 232, 255),
    # Partículas assimétricas
    'SPK1': (255, 232, 146, 255),
    'SPK2': (158, 240, 255, 255),
    'SPK3': (255, 120, 200, 255),
}


def put_half(px, x, y, col):
    """Desenha apenas no lado esquerdo (x <= 31) para espelhamento 100% simétrico."""
    ix, iy = int(round(x)), int(round(y))
    if 0 <= ix <= 31 and 0 <= iy < H:
        px[ix, iy] = col


def put(px, x, y, col):
    ix, iy = int(round(x)), int(round(y))
    if 0 <= ix < W and 0 <= iy < H:
        px[ix, iy] = col


def mirror_left_to_right(img):
    """Espelha pixel por pixel x (0..31) -> 63-x (63..32), garantindo simetria perfeita."""
    px = img.load()
    for y in range(H):
        for x in range(32):
            px[W - 1 - x, y] = px[x, y]
    return img


def fill_ellipse_half(px, cx, cy, rx, ry, col):
    for y in range(max(0, int(cy - ry - 1)), min(H, int(cy + ry + 2))):
        for x in range(max(0, int(cx - rx - 1)), 32):
            if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0:
                px[x, y] = col


def fill_poly_half(px, pts, col):
    min_y = max(0, int(min(p[1] for p in pts)) - 1)
    max_y = min(H - 1, int(max(p[1] for p in pts)) + 1)
    n = len(pts)
    for y in range(min_y, max_y + 1):
        xs = []
        for i in range(n):
            x1, y1 = pts[i]
            x2, y2 = pts[(i + 1) % n]
            if (y1 <= y < y2) or (y2 <= y < y1):
                xs.append(x1 + (y - y1) * (x2 - x1) / (y2 - y1))
        xs.sort()
        for i in range(0, len(xs) - 1, 2):
            for x in range(max(0, int(math.ceil(xs[i]))), min(32, int(math.floor(xs[i + 1])) + 1)):
                px[x, y] = col


def add_outline(img, outline_col):
    src = img.load()
    out = img.copy()
    dst = out.load()
    for y in range(H):
        for x in range(W):
            if src[x, y][3] == 0:
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < W and 0 <= ny < H and src[nx, ny][3] > 0:
                        dst[x, y] = outline_col
                        break
    return out


def draw_wings_symmetric(flap, shimmer_phase):
    """Desenha as 4 asas feéricas no lado esquerdo e espelha com simetria perfeita."""
    layer = Image.new('RGBA', (W, H), C['T'])
    px = layer.load()
    cx = 31.5

    up_dy = -3.4 * flap
    lo_dy = 2.0 * flap
    spread = 1.0 - 0.07 * abs(flap)

    # Asa superior esquerda
    u_pts = [
        (cx - 9, 31),
        (cx - (16 * spread), 20 + up_dy * 0.7),
        (cx - (26 * spread), 14 + up_dy),
        (cx - (28 * spread), 21 + up_dy * 0.8),
        (cx - (23 * spread), 30 + up_dy * 0.3),
        (cx - 12, 35),
    ]
    fill_poly_half(px, u_pts, C['W_MD'])

    u_hi = [
        (cx - 12, 30),
        (cx - (17 * spread), 22 + up_dy * 0.7),
        (cx - (24 * spread), 17 + up_dy * 0.95),
        (cx - (24 * spread), 23 + up_dy * 0.65),
        (cx - (19 * spread), 29 + up_dy * 0.3),
    ]
    fill_poly_half(px, u_hi, C['W_HI'])

    u_cy = [
        (cx - (20 * spread), 19 + up_dy * 0.85),
        (cx - (25 * spread), 16 + up_dy),
        (cx - (26 * spread), 21 + up_dy * 0.8),
        (cx - (22 * spread), 23 + up_dy * 0.6),
    ]
    fill_poly_half(px, u_cy, C['W_CY'] if shimmer_phase > 0 else C['W_HI'])

    for t in range(1, 12):
        f = t / 12.0
        vx = cx - (11 + f * 13 * spread)
        vy = 32 - f * (14 - up_dy * 0.85)
        put_half(px, vx, vy, C['W_SH'])
        if t % 3 == 0:
            put_half(px, vx, vy + 2, C['W_SH'])

    # Asa inferior esquerda
    l_pts = [
        (cx - 10, 36),
        (cx - (22 * spread), 36 + lo_dy * 0.5),
        (cx - (24 * spread), 44 + lo_dy),
        (cx - (18 * spread), 49 + lo_dy * 0.8),
        (cx - 11, 44 + lo_dy * 0.3),
    ]
    fill_poly_half(px, l_pts, C['W_SH'])

    l_hi = [
        (cx - 12, 38),
        (cx - (19 * spread), 39 + lo_dy * 0.5),
        (cx - (20 * spread), 44 + lo_dy * 0.85),
        (cx - (16 * spread), 46 + lo_dy * 0.7),
    ]
    fill_poly_half(px, l_hi, C['W_MD'])
    put_half(px, cx - (17 * spread), 42 + lo_dy * 0.6, C['W_CY'])

    mirror_left_to_right(layer)
    return add_outline(layer, C['W_OUT'])


def draw_catbat_head_symmetric(blink_state=0, bob_y=0):
    """
    Cabeça de gato-morcego 100% simétrica (desenhada no lado esquerdo x<=31 e espelhada):
    - Orelhas de gato-morcego com membrana interna
    - Lacinho esculpido no topo com dobras, caudinhas e gema magenta central
    - Olhos grandes e brilhantes (espelhados)
    - Bochechas coradas ESTÁTICAS (posição fixa, sem piscar)
    - Nariz triângulo invertido SIMÉTRICO no centro exato (x=31,32)
    - Boca em formato de 3 (:3 / ω) SIMÉTRICA com presinhas sutis simétricas
    """
    layer = Image.new('RGBA', (W, H), C['T'])
    px = layer.load()
    cx = 31.5
    cy = 34 + bob_y

    # 1. Orelha esquerda de gato-morcego
    outer_ear = [
        (cx - 6, cy - 11),
        (cx - 16, cy - 23),
        (cx - 17, cy - 14),
        (cx - 14, cy - 4),
    ]
    fill_poly_half(px, outer_ear, C['FUR_M'])

    edge_sh = [
        (cx - 14, cy - 20),
        (cx - 17, cy - 14),
        (cx - 14, cy - 4),
        (cx - 12, cy - 8),
    ]
    fill_poly_half(px, edge_sh, C['FUR_D'])

    inner_ear = [
        (cx - 8, cy - 10),
        (cx - 14.5, cy - 19),
        (cx - 14.5, cy - 11),
        (cx - 12, cy - 6),
    ]
    fill_poly_half(px, inner_ear, C['EAR_M'])
    inner_hi = [
        (cx - 10, cy - 10),
        (cx - 13.5, cy - 16),
        (cx - 13, cy - 11),
    ]
    fill_poly_half(px, inner_hi, C['EAR_L'])
    put_half(px, cx - 16, cy - 16, C['EAR_D'])

    # 2. Cabeça arredondada + tufos laterais nas bochechas
    fill_ellipse_half(px, cx, cy, 13.5, 11.5, C['FUR_M'])
    for y in range(max(0, int(cy + 4)), min(H, int(cy + 13))):
        for x in range(max(0, int(cx - 14)), 32):
            if ((x - cx) / 13.5) ** 2 + ((y - cy) / 11.5) ** 2 <= 1.0:
                if y >= cy + 7 or abs(x - cx) > 10.5:
                    px[x, y] = C['FUR_D']

    # Luz suave na testa
    fill_ellipse_half(px, cx, cy - 4.5, 8.8, 4.6, C['FUR_L'])
    fill_ellipse_half(px, cx - 4.0, cy - 7.0, 2.5, 1.3, C['FUR_H'])

    # Tufinhos felinos nas bochechas
    fill_poly_half(px, [(cx - 12, cy + 1), (cx - 16.5, cy + 2.5), (cx - 12.5, cy + 5.5)], C['FUR_M'])
    fill_poly_half(px, [(cx - 11, cy + 5), (cx - 15, cy + 6.5), (cx - 10, cy + 8.5)], C['FUR_D'])

    # 3. Lacinho gótico-kawaii MELHORADO no topo da cabeça (com laço volumoso, dobra, cauda e gema)
    by = cy - 13
    # Contorno da alça esquerda do laço
    for dy, xs in (
        (-4, (26, 27, 28)),
        (-3, (25, 26, 27, 28, 29)),
        (-2, (25, 26, 27, 28, 29, 30)),
        (-1, (25, 26, 27, 28, 29, 30)),
        (0,  (25, 26, 27, 28, 29, 30)),
        (1,  (26, 27, 28, 29, 30)),
        (2,  (27, 28, 29)),
    ):
        for bx in xs:
            put_half(px, bx, by + dy, C['BOW_OUT'])
    # Preenchimento principal da alça
    for dy, xs in (
        (-3, (26, 27, 28)),
        (-2, (26, 27, 28, 29)),
        (-1, (26, 27, 28, 29)),
        (0,  (26, 27, 28, 29)),
        (1,  (27, 28, 29)),
    ):
        for bx in xs:
            put_half(px, bx, by + dy, C['BOW_M'])
    # Brilho superior e dobra interna do laço
    for bx in (26, 27, 28):
        put_half(px, bx, by - 3, C['BOW_H'])
    put_half(px, 26, by - 2, C['BOW_H'])
    put_half(px, 28, by - 1, C['BOW_D'])
    put_half(px, 29, by - 1, C['BOW_D'])
    put_half(px, 27, by + 1, C['BOW_D'])
    put_half(px, 28, by + 1, C['BOW_D'])
    # Caudinha fofa do laço descendo levemente na testa
    put_half(px, 28, by + 2, C['BOW_D'])
    put_half(px, 27, by + 3, C['BOW_M'])
    put_half(px, 28, by + 3, C['BOW_OUT'])
    # Nó central + gema magenta brilhante (x=30,31 espelhado com 32,33)
    for dy in (-2, -1, 0, 1):
        put_half(px, 30, by + dy, C['BOW_OUT'])
        put_half(px, 31, by + dy, C['BOW_OUT'])
    put_half(px, 31, by - 1, C['GEM_H'])
    put_half(px, 31, by, C['GEM'])

    # 4. Olho esquerdo (espelhado com exatidão para o olho direito)
    ex = 25
    ey = cy + 0
    if blink_state == 2:
        # Piscada fechada feliz (^ ^)
        for dx, dy in ((-2, 1), (-1, 0), (0, 0), (1, 0), (2, 1)):
            put_half(px, ex + dx, ey + dy, C['EYE_D'])
            put_half(px, ex + dx, ey + dy - 1, C['EYE_D'])
    elif blink_state == 1:
        for dx in (-2, -1, 0, 1, 2):
            put_half(px, ex + dx, ey, C['EYE_D'])
            put_half(px, ex + dx, ey + 1, C['EYE_M'])
        put_half(px, ex - 1, ey + 1, C['WHT'])
    else:
        # Olho grande arredondado 5x5
        for dy in (-2, -1, 0, 1, 2):
            for dx in (-2, -1, 0, 1, 2):
                if not (abs(dx) == 2 and abs(dy) == 2):
                    put_half(px, ex + dx, ey + dy, C['EYE_D'])
        # Íris magenta luminosa
        for dy in (0, 1):
            for dx in (-1, 0, 1):
                put_half(px, ex + dx, ey + dy, C['EYE_M'])
        put_half(px, ex, ey + 2, C['EYE_G'])
        put_half(px, ex + 1, ey + 1, C['EYE_G'])
        # Cílio puxadinho de gatinho no canto externo
        put_half(px, ex - 3, ey - 2, C['EYE_D'])
        # Brilho especular branco
        put_half(px, ex - 1, ey - 1, C['WHT'])
        put_half(px, ex - 1, ey, C['WHT'])
        put_half(px, ex + 1, ey - 1, C['EYE_G'])

    # 5. Bochechas coradas ESTÁTICAS (sempre fixas e simétricas, sem piscar)
    blush_y = cy + 4
    put_half(px, 21, blush_y, C['BLUSH_S'])
    put_half(px, 22, blush_y, C['BLUSH'])
    put_half(px, 23, blush_y, C['BLUSH'])

    # 6. Nariz SIMÉTRICO (triângulo invertido centralizado em x=31|32)
    ny = cy + 3
    put_half(px, 30, ny, C['NOSE_D'])
    put_half(px, 31, ny, C['NOSE'])
    put_half(px, 31, ny + 1, C['NOSE_D'])

    # 7. Boca em formato de 3 (:3 / ω) SIMÉTRICA + presinhas sutis simétricas
    my = cy + 5
    # Curva esquerda do ω (espelhada forma perfeitamente o :3 deitado!)
    put_half(px, 28, my, C['MOUTH'])
    put_half(px, 29, my + 1, C['MOUTH'])
    put_half(px, 30, my + 1, C['MOUTH'])
    put_half(px, 31, my, C['MOUTH'])
    # Presinha fofa simétrica em cada lado (1 px discreto sob a curva)
    put_half(px, 29, my + 2, C['WHT'])

    mirror_left_to_right(layer)
    return add_outline(layer, C['OUT'])


def draw_asymmetric_sparkles(px, frame, total_frames):
    """Partículas mágicas em posições ORGÂNICAS ASSIMÉTRICAS (desenhadas após o espelhamento)."""
    stars = [
        (7, 11, 'SPK1', 0),
        (56, 15, 'SPK2', 5),
        (11, 52, 'SPK3', 10),
        (53, 47, 'SPK1', 16),
        (25, 6, 'SPK2', 8),
        (44, 8, 'SPK3', 19),
        (58, 31, 'SPK2', 13),
        (5, 36, 'SPK1', 21),
    ]
    for sx, sy, cname, offset in stars:
        phase = (frame + offset) % total_frames
        col = C[cname]
        if phase < 6:
            put(px, sx, sy, col)
        elif phase < 12:
            put(px, sx, sy, C['WHT'])
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                put(px, sx + dx, sy + dy, col)
        elif phase < 18:
            put(px, sx, sy, col)


def render_frame(frame_idx, total_frames=24, with_bg=True):
    t = frame_idx / float(total_frames)
    bob_y = round(math.sin(2.0 * math.pi * t) * 1.6)
    flap = math.sin(2.0 * math.pi * t * 2.0)
    shimmer = math.sin(2.0 * math.pi * t * 2.0 + 0.6)

    blink = 0
    if frame_idx in (14, 17):
        blink = 1
    elif frame_idx in (15, 16):
        blink = 2

    canvas = Image.new('RGBA', (W, H), C['BG'] if with_bg else C['T'])

    if with_bg:
        # Fundo luminoso lavanda-rosa de alto contraste para a silhueta escura saltar em 48x48 px!
        px = canvas.load()
        for y in range(H):
            for x in range(W):
                d = math.hypot(x - 31.5, y - (33 + bob_y * 0.3))
                if d < 18:
                    px[x, y] = (252, 236, 255, 255)   # miolo lilás-branco luminoso
                elif d < 25:
                    px[x, y] = (234, 188, 255, 255)   # lavanda vibrante
                elif d < 32:
                    px[x, y] = (206, 126, 248, 255)   # violeta-rosa
                else:
                    px[x, y] = (164, 72, 226, 255)    # borda roxo-magenta vibrante

    wings = draw_wings_symmetric(flap, shimmer)
    canvas.alpha_composite(wings, (0, int(bob_y)))

    head = draw_catbat_head_symmetric(blink_state=blink, bob_y=bob_y)
    canvas.alpha_composite(head, (0, 0))

    draw_asymmetric_sparkles(canvas.load(), frame_idx, total_frames)
    return canvas


def crop_tight_icon(img64, pad=5):
    """Aproxima o enquadramento (+22% zoom) para o rosto + orelhas + lacinho preencherem ~85% do ícone 48x48."""
    return img64.crop((pad, pad, W - pad, H - pad))


def save_transparent_gif(rgba_frames, out_path, duration_ms=83):
    """Salva GIF animado SEM fundo com paleta global única (índice 0 = transparente) e disposal=2."""
    # Constrói paleta de 63 cores sólidas a partir dos pixels opacos
    opaque_samples = []
    for i in (0, 6, 12, 16):
        arr = np.array(rgba_frames[i])
        rgb = arr[:, :, :3].copy()
        rgb[arr[:, :, 3] == 0] = (0, 0, 0)
        opaque_samples.append(Image.fromarray(rgb, 'RGB'))
    sheet = Image.new('RGB', (rgba_frames[0].width * len(opaque_samples), rgba_frames[0].height))
    for idx, im in enumerate(opaque_samples):
        sheet.paste(im, (idx * im.width, 0))
    pal_im = sheet.quantize(colors=63, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    raw_pal = pal_im.getpalette()[: 63 * 3]
    # Reserva índice 0 para transparência (magenta-chave não usado) e desloca paleta +1
    full_pal = [255, 0, 255] + raw_pal + [0] * (256 * 3 - 3 - len(raw_pal))

    gif_frames = []
    for f in rgba_frames:
        arr = np.array(f)
        alpha = arr[:, :, 3]
        rgb_im = Image.fromarray(arr[:, :, :3], 'RGB')
        q = rgb_im.quantize(palette=pal_im, dither=Image.Dither.NONE)
        q_arr = np.array(q, dtype=np.uint8)
        # Desloca todos os índices +1 e marca pixels transparentes como 0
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


def img_to_crisp_svg(img, scale=4, title='Pyxie Devs'):
    """Converte uma imagem pixel-art RGBA em SVG ultra-nítido agrupando runs horizontais por cor."""
    w, h = img.size
    px = img.load()
    by_color = {}
    for y in range(h):
        x = 0
        while x < w:
            r, g, b, a = px[x, y]
            if a == 0:
                x += 1
                continue
            x0 = x
            while x < w and px[x, y] == (r, g, b, a):
                x += 1
            hexc = f'#{r:02X}{g:02X}{b:02X}'
            by_color.setdefault(hexc, []).append(f'M{x0} {y}h{x - x0}v1h-{x - x0}z')
    paths = ''.join(f'<path fill="{col}" d="{"".join(ds)}"/>' for col, ds in by_color.items())
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" '
        f'width="{w * scale}" height="{h * scale}" shape-rendering="crispEdges" role="img" aria-labelledby="t">'
        f'<title id="t">{title}</title>{paths}</svg>'
    )


# Fonte pixel-art 5x7 limpa para o lockup "PYXIE" / "DEVS" (ampliada 3x em pixels nativos = 15x21 por letra)
PIXEL_FONT_5X7 = {
    'P': ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
    'Y': ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
    'X': ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
    'I': ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
    'E': ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
    'D': ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
    'V': ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
    'S': ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
}


def draw_pixel_word(canvas, word, x0, y0, scale, top_col, mid_col, shadow_col, outline_col=None):
    """Desenha uma palavra pixel-art com gradiente superior, sombra 3D e contorno opcional."""
    px = canvas.load()
    cw, ch = canvas.size
    step_x = 6 * scale  # 5 cols + 1 col de respiro

    # 1. Sombra 3D deslocada (+2, +2)
    for idx, ch_letter in enumerate(word):
        glyph = PIXEL_FONT_5X7[ch_letter]
        lx = x0 + idx * step_x
        for gy, row in enumerate(glyph):
            for gx, bit in enumerate(row):
                if bit != '1':
                    continue
                for dy in range(scale):
                    for dx in range(scale):
                        sx = lx + gx * scale + dx + 2
                        sy = y0 + gy * scale + dy + 2
                        if 0 <= sx < cw and 0 <= sy < ch:
                            px[sx, sy] = shadow_col

    # 2. Corpo da letra com brilho superior (top_col nas 2 primeiras linhas do glifo) e mid_col no resto
    for idx, ch_letter in enumerate(word):
        glyph = PIXEL_FONT_5X7[ch_letter]
        lx = x0 + idx * step_x
        for gy, row in enumerate(glyph):
            for gx, bit in enumerate(row):
                if bit != '1':
                    continue
                col = top_col if gy <= 1 else mid_col
                for dy in range(scale):
                    for dx in range(scale):
                        sx = lx + gx * scale + dx
                        sy = y0 + gy * scale + dy
                        if 0 <= sx < cw and 0 <= sy < ch:
                            px[sx, sy] = col

    # 3. Contorno fino opcional para contraste extremo
    if outline_col:
        src = canvas.copy().load()
        for y in range(max(0, y0 - 2), min(ch, y0 + 7 * scale + 4)):
            for x in range(max(0, x0 - 2), min(cw, x0 + len(word) * step_x + 4)):
                if src[x, y][3] == 0:
                    for ox, oy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        nx, ny = x + ox, y + oy
                        if 0 <= nx < cw and 0 <= ny < ch and src[nx, ny][3] > 0:
                            px[x, y] = outline_col
                            break


def build_wordmark_lockup(icon_64, light_mode=False):
    """
    Gera o lockup horizontal oficial (171x58 nativo -> 684x232 em 4x) com o novo mascote da Forja
    e cores de fonte baseadas em psicologia das cores:
    - PYXIE: Branco pérola/rosa luminoso + sombra magenta (criatividade, magia, identidade, carisma).
    - DEVS:  Ciano elétrico feérico + sombra violeta real (tecnologia, engenharia de jogos, confiança).
    """
    lw, lh = 171, 58
    lockup = Image.new('RGBA', (lw, lh), (0, 0, 0, 0))
    # Encaixa o novo ícone 64x64 recortado (sem margem vazia superior/inferior) no lado esquerdo
    icon_crop = icon_64.crop((1, 4, 63, 60))  # 62x56
    lockup.alpha_composite(icon_crop, (2, 1))

    if not light_mode:
        # Dark mode (site oficial): máximo contraste + harmonia com olhos magenta e pontas ciano das asas
        draw_pixel_word(
            lockup,
            'PYXIE',
            x0=70,
            y0=4,
            scale=3,
            top_col=(255, 245, 252, 255),   # Branco pérola luminoso (clareza e magia)
            mid_col=(249, 168, 212, 255),   # Rosa-quartzo criativo (carisma e energia lúdica)
            shadow_col=(230, 0, 103, 255),  # Magenta assinatura da Pyxie (paixão e destaque)
        )
        draw_pixel_word(
            lockup,
            'DEVS',
            x0=70,
            y0=31,
            scale=3,
            top_col=(162, 242, 255, 255),   # Ciano feérico brilhante (inovação e código)
            mid_col=(56, 189, 248, 255),    # Azul-ciano tecnológico (confiança e precisão)
            shadow_col=(109, 40, 217, 255), # Violeta real (estúdio indie e fantasia)
        )
    else:
        # Light mode (fundos claros): contraste WCAG alto mantendo a mesma psicologia das cores
        draw_pixel_word(
            lockup,
            'PYXIE',
            x0=70,
            y0=4,
            scale=3,
            top_col=(190, 24, 93, 255),     # Magenta profundo
            mid_col=(134, 25, 143, 255),    # Roxo-ameixa criativo
            shadow_col=(244, 114, 182, 255),# Rosa suave de profundidade
        )
        draw_pixel_word(
            lockup,
            'DEVS',
            x0=70,
            y0=31,
            scale=3,
            top_col=(2, 132, 199, 255),     # Azul-ciano técnico
            mid_col=(91, 33, 182, 255),     # Violeta real
            shadow_col=(165, 243, 252, 255),# Ciano luminoso de apoio
        )
    return lockup


def load_ui_font(size, bold=False):
    candidates = (
        ['C:/Windows/Fonts/segoeuib.ttf', 'C:/Windows/Fonts/arialbd.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf']
        if bold
        else ['C:/Windows/Fonts/segoeui.ttf', 'C:/Windows/Fonts/arial.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']
    )
    for fp in candidates:
        if os.path.exists(fp):
            try:
                return ImageFont.truetype(fp, size)
            except Exception:
                pass
    return ImageFont.load_default()


def build_og_devs(logo_dark_img, hero_path):
    """Gera public/assets/brand/og-devs.png (1200x630) com a nova logo Pyxie Devs + mascote Pyxie."""
    ow, oh = 1200, 630
    bg = Image.new('RGBA', (ow, oh), (13, 6, 26, 255))
    draw = ImageDraw.Draw(bg)

    # Brilho radial violeta-magenta suave atrás do mascote à direita
    px = bg.load()
    for y in range(oh):
        for x in range(ow):
            d = math.hypot((x - 930) / 1.15, y - 320)
            if d < 390:
                f = (1.0 - d / 390.0) ** 2
                r = min(255, int(13 + 72 * f))
                g = min(255, int(6 + 22 * f))
                b = min(255, int(26 + 108 * f))
                px[x, y] = (r, g, b, 255)

    # Grade retro-dev violeta sutil
    grid_col = (56, 28, 110, 120)
    for gx in range(0, ow, 32):
        draw.line([(gx, 0), (gx, oh)], fill=grid_col, width=1)
    for gy in range(0, oh, 32):
        draw.line([(0, gy), (ow, gy)], fill=grid_col, width=1)

    # Nova logo horizontal Pyxie Devs (nítida nearest-neighbor)
    logo_scaled = logo_dark_img.resize((logo_dark_img.width * 4, logo_dark_img.height * 4), Image.Resampling.NEAREST)
    bg.alpha_composite(logo_scaled, (48, 118))

    # Subtítulo e idiomas
    f_sub = load_ui_font(38, bold=True)
    f_lang = load_ui_font(24, bold=False)
    draw.text((64, 386), 'Roblox game studio', fill=(255, 248, 255, 255), font=f_sub)
    draw.text((64, 444), '> EN  ·  ES  ·  PT', fill=(162, 242, 255, 255), font=f_lang)

    # Mascote Pyxie oficial à direita
    if os.path.exists(hero_path):
        hero = Image.open(hero_path).convert('RGBA')
        target_h = 590
        target_w = int(hero.width * (target_h / hero.height))
        hero_r = hero.resize((target_w, target_h), Image.Resampling.LANCZOS)
        bg.alpha_composite(hero_r, (ow - target_w - 28, oh - target_h))

    return bg.convert('RGB')


def build_og_home(logo_dark_img, hero_path):
    """Gera public/assets/brand/og-home.png (1200x630) com a nova logo Pyxie Devs, Cringelândia, Hyperfokus e Pyxie."""
    ow, oh = 1200, 630
    bg = Image.new('RGBA', (ow, oh), (17, 9, 34, 255))
    px = bg.load()
    for y in range(oh):
        for x in range(ow):
            d1 = math.hypot((x - 950) / 1.1, y - 300)
            d2 = math.hypot((x - 210) / 1.2, y - 520)
            f1 = max(0.0, 1.0 - d1 / 420.0) ** 2
            f2 = max(0.0, 1.0 - d2 / 360.0) ** 2
            r = min(255, int(17 + 88 * f1 + 44 * f2))
            g = min(255, int(9 + 18 * f1 + 22 * f2))
            b = min(255, int(34 + 78 * f1 + 92 * f2))
            px[x, y] = (r, g, b, 255)

    draw = ImageDraw.Draw(bg)
    rng = random.Random(42)
    for _ in range(95):
        sx = rng.randint(10, ow - 10)
        sy = rng.randint(10, oh - 10)
        sz = rng.choice((1, 1, 2, 2, 3))
        col = rng.choice([(255, 255, 255, 210), (249, 168, 212, 190), (162, 242, 255, 190)])
        draw.ellipse([sx, sy, sx + sz, sy + sz], fill=col)

    f_h1 = load_ui_font(58, bold=True)
    f_lead = load_ui_font(26, bold=False)
    f_sec = load_ui_font(34, bold=True)
    f_desc = load_ui_font(24, bold=False)

    draw.text((70, 56), 'Pyxie', fill=(255, 255, 255, 255), font=f_h1)
    draw.text((70, 130), 'A casa da Pyxie na internet', fill=(214, 198, 238, 255), font=f_lead)

    # Nova logo horizontal Pyxie Devs (escala 2.5x -> ~428x145)
    lw_s, lh_s = logo_dark_img.width * 3, logo_dark_img.height * 3
    logo_s = logo_dark_img.resize((lw_s, lh_s), Image.Resampling.NEAREST)
    # Redimensiona suavemente para encaixar perfeito (428x145) mantendo nitidez
    logo_home = logo_dark_img.resize((logo_dark_img.width * 2, logo_dark_img.height * 2), Image.Resampling.NEAREST)
    bg.alpha_composite(logo_home, (68, 194))

    draw.text((70, 344), 'Cringelândia', fill=(249, 136, 178, 255), font=f_sec)
    draw.text((70, 388), 'comunidade de autoajuda no Discord', fill=(224, 214, 242, 255), font=f_desc)

    draw.text((70, 446), 'Hyperfokus', fill=(251, 176, 36, 255), font=f_sec)
    draw.text((70, 490), 'o blog de quem mergulha fundo', fill=(224, 214, 242, 255), font=f_desc)

    draw.text((70, 558), 'pyxie.com.br', fill=(182, 166, 216, 255), font=f_desc)

    if os.path.exists(hero_path):
        hero = Image.open(hero_path).convert('RGBA')
        target_h = 590
        target_w = int(hero.width * (target_h / hero.height))
        hero_r = hero.resize((target_w, target_h), Image.Resampling.LANCZOS)
        bg.alpha_composite(hero_r, (ow - target_w - 28, oh - target_h))

    return bg.convert('RGB')


def build_cover_photo(logo_dark_img, w=1440, h=456):
    """Gera Cover Photo oficial (1440x456 ou 720x228) para grupo/página do Roblox usando a nova logo + fonte."""
    bg = Image.new('RGBA', (w, h), (13, 6, 26, 255))
    px = bg.load()
    cx, cy = w * 0.5, h * 0.5
    max_r = math.hypot(w * 0.48, h * 0.8)
    for y in range(h):
        for x in range(w):
            d = math.hypot((x - cx) * 0.55, y - cy)
            f = max(0.0, 1.0 - d / max_r) ** 1.8
            r = min(255, int(13 + 64 * f))
            g = min(255, int(6 + 22 * f))
            b = min(255, int(26 + 98 * f))
            px[x, y] = (r, g, b, 255)

    draw = ImageDraw.Draw(bg)
    step = 32 if w >= 1000 else 16
    grid_col = (56, 28, 110, 110)
    for gx in range(0, w, step):
        draw.line([(gx, 0), (gx, h)], fill=grid_col, width=1)
    for gy in range(0, h, step):
        draw.line([(0, gy), (w, gy)], fill=grid_col, width=1)

    # Estrelinhas sutis nas laterais (sem cobrir a logo central)
    rng = random.Random(77)
    for _ in range(42):
        sx = rng.randint(16, w - 16)
        sy = rng.randint(16, h - 16)
        if abs(sx - cx) < w * 0.34 and abs(sy - cy) < h * 0.38:
            continue
        sz = (3 if w >= 1000 else 2) if rng.random() > 0.5 else (2 if w >= 1000 else 1)
        col = rng.choice([(255, 245, 252, 220), (249, 168, 212, 210), (162, 242, 255, 210)])
        draw.rectangle([sx, sy, sx + sz, sy + sz], fill=col)

    scale = 6 if w >= 1000 else 3
    logo_s = logo_dark_img.resize((logo_dark_img.width * scale, logo_dark_img.height * scale), Image.Resampling.NEAREST)
    lx = (w - logo_s.width) // 2
    ly = (h - logo_s.height) // 2
    bg.alpha_composite(logo_s, (lx, ly))
    return bg.convert('RGB')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--preview-dir', default='', help='Copia todas as entregas para esta pasta')
    args = parser.parse_args()

    out_dir = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'assets', 'brand')
    os.makedirs(out_dir, exist_ok=True)

    total_frames = 24
    native_trans_frames = [render_frame(i, total_frames, with_bg=False) for i in range(total_frames)]
    native_bg_frames = [render_frame(i, total_frames, with_bg=True) for i in range(total_frames)]

    # 1. Estática SEM fundo (512x512 transparente)
    static_trans_path = os.path.join(out_dir, 'pyxie-devs-icon.png')
    static_trans_alias = os.path.join(out_dir, 'pyxie-devs-icon-transparent.png')
    if USING_FORJA:
        forja_saida.png(np.array(native_trans_frames[0]), static_trans_path, k=8)
    else:
        native_trans_frames[0].resize((512, 512), Image.Resampling.NEAREST).save(static_trans_path)
    shutil.copy2(static_trans_path, static_trans_alias)

    # 2. Estática COM fundo luminoso + zoom fechado (512x512 otimizada para 48x48 Discord/Roblox)
    static_bg_path = os.path.join(out_dir, 'pyxie-devs-icon-static.png')
    tight_static_bg = crop_tight_icon(native_bg_frames[0], pad=5).resize((512, 512), Image.Resampling.NEAREST)
    tight_static_bg.save(static_bg_path)

    # 3. Spritesheet horizontal (SEM fundo, 24 quadros 64x64 = 1536x64 via Forja) + grade 6x4
    sheet_path = os.path.join(out_dir, 'pyxie-devs-icon-spritesheet.png')
    np_frames = [np.array(f) for f in native_trans_frames]
    if USING_FORJA:
        tira_arr = forja_saida.tira(np_frames, folga=0)
        forja_saida.png(tira_arr, sheet_path, k=1)
    else:
        tira_im = Image.new('RGBA', (W * total_frames, H), C['T'])
        for i, f in enumerate(native_trans_frames):
            tira_im.paste(f, (i * W, 0))
        tira_im.save(sheet_path)

    grid_path = os.path.join(out_dir, 'pyxie-devs-icon-spritesheet-grid.png')
    grid = Image.new('RGBA', (W * 6 * 2, H * 4 * 2), C['T'])
    for i, f in enumerate(native_trans_frames):
        col_i = i % 6
        row_i = i // 6
        grid.paste(f.resize((W * 2, H * 2), Image.Resampling.NEAREST), (col_i * W * 2, row_i * H * 2))
    grid.save(grid_path)

    # 4a. GIF animado COM fundo luminoso + zoom fechado (400x400, 24 frames, 2.0s, paleta global única)
    bg_400 = [crop_tight_icon(f, pad=5).resize((400, 400), Image.Resampling.NEAREST) for f in native_bg_frames]
    sheet_pal = Image.new('RGB', (400 * 4, 400))
    for idx, sample_i in enumerate((0, 6, 12, 16)):
        sheet_pal.paste(bg_400[sample_i].convert('RGB'), (idx * 400, 0))
    master_pal = sheet_pal.quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    pal_frames = [f.convert('RGB').quantize(palette=master_pal, dither=Image.Dither.NONE) for f in bg_400]
    gif_bg_path = os.path.join(out_dir, 'pyxie-devs-icon-animated.gif')
    pal_frames[0].save(
        gif_bg_path,
        save_all=True,
        append_images=pal_frames[1:],
        duration=83,
        loop=0,
        optimize=False,
        disposal=2,
    )

    # 4b. GIF animado SEM fundo (400x400, 24 frames, 2.0s)
    trans_400 = [f.resize((400, 400), Image.Resampling.NEAREST) for f in native_trans_frames]
    gif_trans_path = os.path.join(out_dir, 'pyxie-devs-icon-animated-transparent.gif')
    save_transparent_gif(trans_400, gif_trans_path, duration_ms=83)

    # Tira de revisão rápida (4 quadros) + prova real de barra lateral Discord (48x48, 96x96, 160x160)
    strip = Image.new('RGBA', (400 * 4, 400), (30, 31, 34, 255))
    for idx, f_i in enumerate((0, 6, 15, 19)):
        strip.paste(bg_400[f_i], (idx * 400, 0))
    strip_path = os.path.join(out_dir, 'pyxie-devs-icon-frames-review.png')
    strip.save(strip_path)

    # Prova de visibilidade em tamanho real de barra lateral Discord (#1E1F22)
    vis = Image.new('RGBA', (360, 200), (30, 31, 34, 255))
    for sz, x_pos in ((48, 24), (96, 96), (144, 204)):
        icon_sz = tight_static_bg.resize((sz, sz), Image.Resampling.NEAREST)
        mask = Image.new('L', (sz, sz), 0)
        mp = mask.load()
        r = sz / 2.0
        for yy in range(sz):
            for xx in range(sz):
                if (xx + 0.5 - r) ** 2 + (yy + 0.5 - r) ** 2 <= r * r:
                    mp[xx, yy] = 255
        vis.paste(icon_sz, (x_pos, (200 - sz) // 2), mask)
    vis_path = os.path.join(out_dir, 'pyxie-devs-icon-visibility-48px.png')
    vis.save(vis_path)

    # 5. Lockup horizontal oficial do site (novo mascote + fontes com psicologia das cores)
    logo_dark = build_wordmark_lockup(native_trans_frames[0], light_mode=False)
    logo_light = build_wordmark_lockup(native_trans_frames[0], light_mode=True)

    logo_png_path = os.path.join(out_dir, 'pyxie-devs-logo.png')
    logo_svg_path = os.path.join(out_dir, 'pyxie-devs-logo.svg')
    logo_light_png_path = os.path.join(out_dir, 'pyxie-devs-logo-light.png')
    logo_light_svg_path = os.path.join(out_dir, 'pyxie-devs-logo-light.svg')

    logo_dark.resize((logo_dark.width * 4, logo_dark.height * 4), Image.Resampling.NEAREST).save(logo_png_path)
    logo_light.resize((logo_light.width * 4, logo_light.height * 4), Image.Resampling.NEAREST).save(logo_light_png_path)
    with open(logo_svg_path, 'w', encoding='utf-8') as f:
        f.write(img_to_crisp_svg(logo_dark, scale=4, title='Pyxie Devs'))
    with open(logo_light_svg_path, 'w', encoding='utf-8') as f:
        f.write(img_to_crisp_svg(logo_light, scale=4, title='Pyxie Devs'))

    # Prova visual do lockup sobre o fundo escuro real do site (#090512)
    logo_preview = Image.new('RGBA', (logo_dark.width * 4 + 48, logo_dark.height * 4 + 48), (9, 5, 18, 255))
    logo_preview.alpha_composite(logo_dark.resize((logo_dark.width * 4, logo_dark.height * 4), Image.Resampling.NEAREST), (24, 24))
    logo_preview_path = os.path.join(out_dir, 'pyxie-devs-logo-dark-preview.png')
    logo_preview.save(logo_preview_path)

    # 6. Cards OpenGraph oficiais (og-devs.png e og-home.png, 1200x630) com a logo nova
    hero_path = os.path.join(out_dir, 'pyxie-hero.png')
    og_devs_path = os.path.join(out_dir, 'og-devs.png')
    og_home_path = os.path.join(out_dir, 'og-home.png')
    build_og_devs(logo_dark, hero_path).save(og_devs_path, optimize=True)
    build_og_home(logo_dark, hero_path).save(og_home_path, optimize=True)

    # 7. Cover Photos para grupo/página do Roblox (1440x456 e 720x228)
    cover_hi_path = os.path.join(out_dir, 'pyxie-devs-cover-1440x456.png')
    cover_lo_path = os.path.join(out_dir, 'pyxie-devs-cover-720x228.png')
    build_cover_photo(logo_dark, 1440, 456).save(cover_hi_path, optimize=True)
    build_cover_photo(logo_dark, 720, 228).save(cover_lo_path, optimize=True)

    outputs = [
        static_trans_path,
        static_trans_alias,
        static_bg_path,
        sheet_path,
        grid_path,
        gif_bg_path,
        gif_trans_path,
        strip_path,
        vis_path,
        logo_png_path,
        logo_svg_path,
        logo_light_png_path,
        logo_light_svg_path,
        logo_preview_path,
        og_devs_path,
        og_home_path,
        cover_hi_path,
        cover_lo_path,
    ]
    if args.preview_dir:
        os.makedirs(args.preview_dir, exist_ok=True)
        for p in outputs:
            shutil.copy2(p, os.path.join(args.preview_dir, os.path.basename(p)))

    print(f'USING_FORJA={USING_FORJA}')
    for p in outputs:
        print(f'OK: {os.path.basename(p)} ({os.path.getsize(p)} bytes)')


if __name__ == '__main__':
    main()
