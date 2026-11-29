# -*- coding: utf-8 -*-
"""
Pyxie Mascote Corpo Inteiro em Pixel Art (Forja) — decalcada diretamente de pyxie-hero.png!
Segue o protocolo 2D do E:\\BRAIN (pyxie_catacumbas_pixel_art_tentativa_abandonada + brain.py entrega):
- Preserva 100% do design oficial da Pyxie (touquinha com orelhas redondas, lacinho, brasão de morcego,
  cabelo preto com mechas roxas, rosto branco, choker, jaqueta com X e coração, saia roxa, meia arrastão e varinha).
- Substitui as asas simples por asas feéricas aprimoradas (4 lóbulos translúcidos lilás/ciano com nervuras e contorno).
- 6 reações (expressões) sobre o MESMO modelo mestre: wink, smug, happy, blush, grumpy, surprised.
- Gera GIF animado transparente somente do corpo (sem balão de fala) para as páginas do site.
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

try:
    from motor.pixelart import saida as forja_saida
    USING_FORJA = True
except Exception:
    forja_saida = None
    USING_FORJA = False

# Dimensão nativa pixel-art (96x128: detalhe suficiente para rosto, meia arrastão, brasão e asas sem virar mancha!)
CW, CH = 112, 136  # canvas com folga lateral para asas feéricas aprimoradas

# Paleta canônica controlada da Pyxie (zero ruído, zero anti-alias borrado)
PALETTE = np.array([
    [16, 10, 26],     # 0: contorno preto-obsidiana
    [42, 38, 48],     # 1: gorro / jaqueta cinza-carvão
    [110, 106, 120],  # 2: borda do gorro / lapela cinza médio
    [252, 250, 255],  # 3: rosto / blusa branco nítido
    [154, 44, 245],   # 4: roxo vibrante (mechas, saia, varinha)
    [204, 132, 255],  # 5: lilás claro (lacinho, patches, brasão)
    [255, 118, 174],  # 6: rosa bochecha / nariz
], dtype=np.int32)

C = {
    'T': (0, 0, 0, 0),
    'OUT': (16, 10, 26, 255),
    'WHT': (252, 250, 255, 255),
    'BLUSH': (255, 118, 174, 255),
    'BLUSH_HI': (255, 168, 206, 255),
    'NOSE': (255, 118, 174, 255),
    'EYE_HI': (255, 255, 255, 255),
    'EYE_P': (184, 72, 255, 255),
    # Asas feéricas aprimoradas (mesma harmonia da logo Pyxie Devs!)
    'W_OUT': (64, 28, 118, 255),
    'W_SH': (158, 102, 242, 255),
    'W_MD': (210, 172, 255, 255),
    'W_HI': (244, 234, 255, 255),
    'W_CY': (162, 242, 255, 255),
    'SPK1': (255, 232, 146, 255),
    'SPK2': (162, 242, 255, 255),
    'SPK3': (255, 128, 204, 255),
}


def put(px, x, y, col):
    ix, iy = int(round(x)), int(round(y))
    if 0 <= ix < CW and 0 <= iy < CH:
        px[ix, iy] = col


def fill_poly(px, pts, col):
    min_y = max(0, int(min(p[1] for p in pts)) - 1)
    max_y = min(CH - 1, int(max(p[1] for p in pts)) + 1)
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
            for x in range(max(0, int(math.ceil(xs[i]))), min(CW, int(math.floor(xs[i + 1])) + 1)):
                px[x, y] = col


def add_outline(img, outline_col):
    src = img.load()
    out = img.copy()
    dst = out.load()
    for y in range(CH):
        for x in range(CW):
            if src[x, y][3] == 0:
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < CW and 0 <= ny < CH and src[nx, ny][3] > 0:
                        dst[x, y] = outline_col
                        break
    return out


def build_traced_body_master(hero_path):
    """
    Decalca pyxie-hero.png diretamente para pixel art nítido (90x128) centralizado em 112x136,
    removendo apenas as asas antigas nas laterais externas para substituí-las pelas asas feéricas
    aprimoradas e preservando 100% do design oficial da Pyxie.
    """
    hero = Image.open(hero_path).convert('RGBA')
    bw, bh = 90, 128
    # Usa BOX downscale para média limpa + limiar alfa rígido + mapeamento para paleta canônica de 7 cores
    small = hero.resize((bw, bh), Image.Resampling.BOX)
    arr = np.array(small)
    alpha = arr[:, :, 3] >= 120
    rgb = arr[:, :, :3].astype(np.int32)

    # Mapeia cada pixel opaco para a cor mais próxima da paleta canônica da Pyxie
    dists = np.sum((rgb[:, :, None, :] - PALETTE[None, None, :, :]) ** 2, axis=3)
    nearest_idx = np.argmin(dists, axis=2)

    out_arr = np.zeros((bh, bw, 4), dtype=np.uint8)
    for idx, col in enumerate(PALETTE):
        mask = alpha & (nearest_idx == idx)
        out_arr[mask, :3] = col
        out_arr[mask, 3] = 255

    # Remove APENAS as asas antigas (pixels lilás/contorno na faixa y=55..88 nas pontas externas esquerda/direita)
    # Sem tocar na varinha (direita x>=68) nem no cabelo/jaqueta!
    for y in range(54, 88):
        for x in range(0, 21):
            # Asa esquerda antiga: fica fora do contorno da jaqueta/cabelo
            if x < 17 and (y < 76 or (y < 84 and x < 13)):
                out_arr[y, x] = (0, 0, 0, 0)
        for x in range(74, bw):
            # Ponta da asa direita antiga acima da varinha (y=54..68)
            if y < 68 and x >= 76:
                out_arr[y, x] = (0, 0, 0, 0)

    canvas = Image.new('RGBA', (CW, CH), C['T'])
    ox = (CW - bw) // 2
    oy = 4
    canvas.alpha_composite(Image.fromarray(out_arr, 'RGBA'), (ox, oy))
    return canvas, ox, oy


def draw_improved_fairy_wings(flap, shimmer):
    """
    Asas feéricas aprimoradas (4 lóbulos translúcidos lilás/branco/ciano com nervuras brilhantes),
    posicionadas atrás das costas da Pyxie na altura dos ombros (y ~ 66..106).
    """
    layer = Image.new('RGBA', (CW, CH), C['T'])
    px = layer.load()
    cx = CW / 2.0 - 1.0
    sy = 78.0

    up_dy = -5.5 * flap
    lo_dy = 3.2 * flap
    spread = 1.0 - 0.08 * abs(flap)

    for side in (-1, 1):
        # Asa superior feérica longa e elegante
        u_pts = [
            (cx + side * 16, sy),
            (cx + side * (32 * spread), sy - 16 + up_dy * 0.7),
            (cx + side * (50 * spread), sy - 22 + up_dy),
            (cx + side * (53 * spread), sy - 10 + up_dy * 0.8),
            (cx + side * (42 * spread), sy + 2 + up_dy * 0.3),
            (cx + side * 20, sy + 6),
        ]
        fill_poly(px, u_pts, C['W_MD'])

        # Brilho interno branco-lilás
        u_hi = [
            (cx + side * 21, sy - 1),
            (cx + side * (34 * spread), sy - 13 + up_dy * 0.7),
            (cx + side * (47 * spread), sy - 18 + up_dy * 0.95),
            (cx + side * (47 * spread), sy - 9 + up_dy * 0.65),
            (cx + side * (37 * spread), sy + 0 + up_dy * 0.3),
        ]
        fill_poly(px, u_hi, C['W_HI'])

        # Reflexo iridescente ciano na ponta da asa superior
        u_cy = [
            (cx + side * (39 * spread), sy - 14 + up_dy * 0.85),
            (cx + side * (48 * spread), sy - 19 + up_dy),
            (cx + side * (50 * spread), sy - 11 + up_dy * 0.8),
            (cx + side * (42 * spread), sy - 8 + up_dy * 0.6),
        ]
        fill_poly(px, u_cy, C['W_CY'] if shimmer > 0 else C['W_HI'])

        # Nervuras delicadas
        for t in range(1, 14):
            f = t / 14.0
            vx = cx + side * (19 + f * 26 * spread)
            vy = (sy + 1) - f * (17 - up_dy * 0.85)
            put(px, vx, vy, C['W_SH'])
            if t % 3 == 0:
                put(px, vx, vy + 3, C['W_SH'])

        # Asa inferior feérica arredondada
        l_pts = [
            (cx + side * 18, sy + 7),
            (cx + side * (39 * spread), sy + 7 + lo_dy * 0.5),
            (cx + side * (43 * spread), sy + 18 + lo_dy),
            (cx + side * (32 * spread), sy + 26 + lo_dy * 0.8),
            (cx + side * 19, sy + 18 + lo_dy * 0.3),
        ]
        fill_poly(px, l_pts, C['W_SH'])

        l_hi = [
            (cx + side * 22, sy + 10),
            (cx + side * (35 * spread), sy + 11 + lo_dy * 0.5),
            (cx + side * (37 * spread), sy + 18 + lo_dy * 0.85),
            (cx + side * (29 * spread), sy + 21 + lo_dy * 0.7),
        ]
        fill_poly(px, l_hi, C['W_MD'])
        put(px, cx + side * (32 * spread), sy + 15 + lo_dy * 0.6, C['W_CY'])

    return add_outline(layer, C['W_OUT'])


def apply_reaction(img, reaction, ox, oy):
    """
    Aplica uma das 6 reações sobre o rosto branco da Pyxie decalcada (mesmo modelo mestre!):
    'wink' mantém o rosto original fiel de pyxie-hero.png; as outras substituem olhos/boca/blush
    preservando cabelo, franja e contorno!
    """
    if reaction == 'wink':
        return img

    out = img.copy()
    px = out.load()

    # Coordenadas do rosto branco no canvas (ox=11, oy=4 -> rosto ocupa x=36..76, y=54..75)
    # Limpa apenas os pixels dos olhos/nariz/boca dentro da área branca segura sem apagar a franja!
    # Olho esquerdo: x=38..50, y=56..66 | Olho direito: x=61..74, y=54..66 | Boca/nariz: x=50..62, y=60..73
    def clear_face_region(x1, y1, x2, y2):
        for y in range(y1, y2 + 1):
            for x in range(x1, x2 + 1):
                # Só limpa se não for cabelo roxo (154,44,245) nem fora da máscara do rosto
                if px[x, y][3] > 0 and px[x, y][:3] != (154, 44, 245):
                    px[x, y] = C['WHT']

    clear_face_region(38, 56, 51, 66)   # olho esquerdo
    clear_face_region(61, 55, 74, 66)   # olho direito
    clear_face_region(50, 62, 62, 73)   # boca (mantém narizinho em y=60..61!)

    # Redesenha narizinho fofo central (x=55..57, y=61)
    for nx in (55, 56, 57):
        put(px, nx, 61, C['NOSE'])
    put(px, 56, 62, C['OUT'])

    # Bochechas rosadas base
    for bx in (40, 41, 43, 44, 67, 68, 70, 71):
        put(px, bx, 66, C['BLUSH'])
        put(px, bx, 67, C['BLUSH'])

    def draw_open_eye(ex, ey, smug=False, wide=False):
        r_y = 4 if wide else 3
        for dy in range(-r_y, r_y + 1):
            for dx in range(-3, 4):
                if abs(dx) == 3 and abs(dy) == r_y:
                    continue
                if smug and dy < -1:
                    continue
                put(px, ex + dx, ey + dy, C['OUT'])
        # Brilho especular branco + toque roxo sutil
        put(px, ex - 1, ey - (0 if smug else 1), C['EYE_HI'])
        put(px, ex - 1, ey + (1 if smug else 0), C['EYE_HI'])
        put(px, ex + 1, ey + 2, C['EYE_P'])
        if smug:
            # Pálpebra superior reta debochada
            for dx in range(-4, 5):
                put(px, ex + dx, ey - 1, C['OUT'])

    if reaction == 'smug':
        draw_open_eye(45, 61, smug=True)
        draw_open_eye(67, 61, smug=True)
        # Sorrisinho convencido de lado (:3 maroto)
        for mx, my in ((51, 68), (52, 69), (53, 69), (54, 69), (55, 68), (56, 68), (57, 69), (58, 69), (59, 68), (60, 67)):
            put(px, mx, my, C['OUT'])

    elif reaction == 'happy':
        # Olhos ^ ^ felizes
        for ex in (45, 67):
            for dx, dy in ((-4, 2), (-3, 1), (-2, 0), (-1, -1), (0, -1), (1, -1), (2, 0), (3, 1), (4, 2)):
                put(px, ex + dx, 61 + dy, C['OUT'])
                put(px, ex + dx, 62 + dy, C['OUT'])
        # Boca aberta feliz :D
        for mx in range(52, 61):
            put(px, mx, 67, C['OUT'])
        for my in (68, 69, 70):
            for mx in range(53, 60):
                put(px, mx, my, C['BLUSH'] if my < 70 else C['OUT'])
            put(px, 52, my, C['OUT'])
            put(px, 60, my, C['OUT'])

    elif reaction == 'blush':
        # Olhos > < de pânico tsundere + bochechão super corado!
        for dx, dy in ((-3, -2), (-2, -1), (-1, 0), (0, 0), (-1, 1), (-2, 2), (-3, 3)):
            put(px, 46 + dx, 60 + dy, C['OUT'])
            put(px, 47 + dx, 60 + dy, C['OUT'])
        for dx, dy in ((3, -2), (2, -1), (1, 0), (0, 0), (1, 1), (2, 2), (3, 3)):
            put(px, 66 + dx, 60 + dy, C['OUT'])
            put(px, 65 + dx, 60 + dy, C['OUT'])
        # Bochechas super coradas
        for bx in range(38, 48):
            put(px, bx, 65, C['BLUSH_HI'])
            put(px, bx, 66, C['BLUSH'])
            put(px, bx, 67, C['BLUSH'])
        for bx in range(64, 74):
            put(px, bx, 65, C['BLUSH_HI'])
            put(px, bx, 66, C['BLUSH'])
            put(px, bx, 67, C['BLUSH'])
        # Boquinha ondulada envergonhada
        for mx, my in ((51, 68), (52, 67), (53, 68), (54, 69), (55, 68), (56, 67), (57, 68), (58, 69), (59, 68), (60, 67)):
            put(px, mx, my, C['OUT'])

    elif reaction == 'grumpy':
        draw_open_eye(45, 61, smug=True)
        draw_open_eye(67, 61, smug=True)
        # Sobrancelhas franzidas em V
        for i in range(5):
            put(px, 42 + i, 56 + (i // 2), C['OUT'])
            put(px, 70 - i, 56 + (i // 2), C['OUT'])
        # Biquinho bravo invertido
        for mx, my in ((52, 69), (53, 68), (54, 67), (55, 67), (56, 67), (57, 67), (58, 68), (59, 69)):
            put(px, mx, my, C['OUT'])

    elif reaction == 'surprised':
        draw_open_eye(45, 60, wide=True)
        draw_open_eye(67, 60, wide=True)
        # Boquinha 'o' surpresa
        for dy in (-2, -1, 0, 1, 2):
            for dx in (-2, -1, 0, 1, 2):
                if abs(dx) == 2 and abs(dy) == 2:
                    continue
                is_edge = abs(dx) == 2 or abs(dy) == 2
                put(px, 56 + dx, 69 + dy, C['OUT'] if is_edge else C['BLUSH'])

    return out


def draw_wand_sparkles(px, frame, total_frames):
    """Brilhos sutis na ponta da varinha e ao redor das asas."""
    stars = [
        (96, 62, 'SPK1', 0),
        (104, 72, 'SPK2', 7),
        (10, 68, 'SPK3', 13),
        (16, 102, 'SPK2', 19),
        (98, 104, 'SPK1', 4),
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


def save_transparent_gif(rgba_frames, out_path, duration_ms=83):
    """Salva GIF transparente com paleta global única (índice 0 = transparente) e disposal=2."""
    samples = []
    for i in (0, 6, 12, 16):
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
    hero_path = os.path.join(out_dir, 'pyxie-hero.png')
    body_master, ox, oy = build_traced_body_master(hero_path)

    reactions = ['wink', 'smug', 'happy', 'blush', 'grumpy', 'surprised']
    static_wings = draw_improved_fairy_wings(0.0, 1.0)
    reaction_imgs = {}

    for rname in reactions:
        canvas = Image.new('RGBA', (CW, CH), C['T'])
        canvas.alpha_composite(static_wings, (0, 0))
        body_r = apply_reaction(body_master, rname, ox, oy)
        canvas.alpha_composite(body_r, (0, 0))
        reaction_imgs[rname] = canvas
        out_p = os.path.join(out_dir, f'pyxie-mascot-{rname}.png')
        if USING_FORJA:
            forja_saida.png(np.array(canvas), out_p, k=3)
        else:
            canvas.resize((CW * 3, CH * 3), Image.Resampling.NEAREST).save(out_p)

    # Folha de revisão com as 6 reações sobre fundo escuro do site (#090512)
    sheet = Image.new('RGBA', (CW * 3 * 3, CH * 3 * 2), (14, 7, 26, 255))
    for idx, rname in enumerate(reactions):
        col_i = idx % 3
        row_i = idx // 3
        im3 = reaction_imgs[rname].resize((CW * 3, CH * 3), Image.Resampling.NEAREST)
        sheet.alpha_composite(im3, (col_i * CW * 3, row_i * CH * 3))
    sheet_path = os.path.join(out_dir, 'pyxie-mascot-reactions.png')
    sheet.save(sheet_path)

    # GIF animado transparente do corpo inteiro (sem balão de fala! 24 quadros, 2.0s, 336x408)
    total_frames = 24
    gif_frames = []
    for i in range(total_frames):
        t = i / float(total_frames)
        bob_y = round(math.sin(2.0 * math.pi * t) * 1.4)
        flap = math.sin(2.0 * math.pi * t * 2.0)
        shimmer = math.sin(2.0 * math.pi * t * 2.0 + 0.5)
        # Alterna suavemente entre piscadinha clássica e feliz breve nos quadros 14-16
        react = 'happy' if i in (14, 15, 16) else 'wink'

        frame = Image.new('RGBA', (CW, CH), C['T'])
        wings = draw_improved_fairy_wings(flap, shimmer)
        frame.alpha_composite(wings, (0, int(bob_y)))
        body_f = apply_reaction(body_master, react, ox, oy)
        frame.alpha_composite(body_f, (0, int(bob_y)))
        draw_wand_sparkles(frame.load(), i, total_frames)
        gif_frames.append(frame.resize((CW * 3, CH * 3), Image.Resampling.NEAREST))

    gif_path = os.path.join(out_dir, 'pyxie-mascot-animated.gif')
    save_transparent_gif(gif_frames, gif_path, duration_ms=83)

    # Spritesheet horizontal nativa dos 24 quadros via Forja
    sprite_path = os.path.join(out_dir, 'pyxie-mascot-spritesheet.png')
    native_frames = [f.resize((CW, CH), Image.Resampling.NEAREST) for f in gif_frames]
    if USING_FORJA:
        tira_arr = forja_saida.tira([np.array(nf) for nf in native_frames], folga=0)
        forja_saida.png(tira_arr, sprite_path, k=1)

    outputs = [sheet_path, gif_path, sprite_path] + [os.path.join(out_dir, f'pyxie-mascot-{r}.png') for r in reactions]
    if args.preview_dir:
        os.makedirs(args.preview_dir, exist_ok=True)
        for p in outputs:
            shutil.copy2(p, os.path.join(args.preview_dir, os.path.basename(p)))

    print(f'USING_FORJA={USING_FORJA}')
    for p in outputs:
        print(f'OK: {os.path.basename(p)} ({os.path.getsize(p)} bytes)')


if __name__ == '__main__':
    main()
