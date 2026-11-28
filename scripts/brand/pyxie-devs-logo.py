"""
Pyxie Devs — Redesigned Cat-Bat with Glowing Fairy Wings Pixel Art + 2.0s Animated GIF
Segue o protocolo da Forja / BRAIN:
- Modelo mestre 64x64 em pixel art nítido (nearest-neighbor), paleta única controlada (zero flicker).
- Silhueta clara de gato-morcego (orelhas pontudas com membrana interna, bochechas fofas,
  focinho/presas felinas, lacinho gótico com gema magenta) + 4 asas feéricas translúcidas com nervuras.
- Gera:
  1) public/assets/brand/pyxie-devs-icon.png (512x512 parado)
  2) public/assets/brand/pyxie-devs-icon-animated.gif (400x400, 24 frames, 2.0s loop)
  3) Copia previews para o diretório de revisão se informado via --preview-dir.
"""
import argparse
import math
import os
import shutil
from PIL import Image

W, H = 64, 64

# Paleta fixa dark-kawaii da Pyxie (obsidiana, roxo-morcego, magenta, asas feéricas lilás/ciano)
C = {
    'T': (0, 0, 0, 0),
    'BG': (14, 7, 26, 255),
    'OUT': (18, 9, 32, 255),
    # Pelagem gato-morcego (roxo escuro -> violeta -> lavanda highlight)
    'FUR_D': (38, 18, 66, 255),
    'FUR_M': (64, 30, 112, 255),
    'FUR_L': (102, 52, 168, 255),
    'FUR_H': (148, 96, 214, 255),
    # Orelha interna (membrana de morcego rosa/magenta)
    'EAR_D': (138, 22, 82, 255),
    'EAR_M': (218, 42, 126, 255),
    'EAR_L': (255, 118, 182, 255),
    # Asas feéricas (translúcidas brilhantes lilás/ciano/branco)
    'W_OUT': (72, 34, 128, 255),
    'W_SH': (168, 118, 245, 255),
    'W_MD': (216, 184, 255, 255),
    'W_HI': (244, 234, 255, 255),
    'W_CY': (162, 242, 255, 255),
    # Olhos, nariz, boca, presas
    'EYE_D': (20, 8, 34, 255),
    'EYE_M': (242, 36, 128, 255),
    'EYE_G': (255, 178, 218, 255),
    'WHT': (255, 252, 255, 255),
    'BLUSH': (255, 86, 152, 255),
    'NOSE': (255, 112, 174, 255),
    # Lacinho gótico + gema
    'BOW_D': (28, 12, 46, 255),
    'BOW_M': (58, 24, 92, 255),
    'GEM': (255, 42, 133, 255),
    'GEM_H': (255, 196, 228, 255),
    # Brilhos mágicos / partículas
    'SPK1': (255, 232, 146, 255),
    'SPK2': (158, 240, 255, 255),
    'SPK3': (255, 120, 200, 255),
}


def put(px, x, y, col):
    ix, iy = int(round(x)), int(round(y))
    if 0 <= ix < W and 0 <= iy < H:
        px[ix, iy] = col


def fill_ellipse(px, cx, cy, rx, ry, col):
    for y in range(int(cy - ry - 1), int(cy + ry + 2)):
        for x in range(int(cx - rx - 1), int(cx + rx + 2)):
            if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0:
                put(px, x, y, col)


def fill_poly(px, pts, col):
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
            for x in range(int(math.ceil(xs[i])), int(math.floor(xs[i + 1])) + 1):
                put(px, x, y, col)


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


def draw_wing_pair(flap, shimmer_phase):
    """Desenha as 4 asas feéricas simétricas em camada separada para receber contorno próprio."""
    layer = Image.new('RGBA', (W, H), C['T'])
    px = layer.load()
    cx = 31.5

    # Flap altera inclinação das asas superiores e inferiores
    up_dy = -3.8 * flap
    lo_dy = 2.2 * flap
    spread = 1.0 - 0.08 * abs(flap)

    for side in (-1, 1):
        # Asa superior feérica (estilo borboleta-fada pontuda)
        u_pts = [
            (cx + side * 9, 31),
            (cx + side * (16 * spread), 20 + up_dy * 0.7),
            (cx + side * (26 * spread), 14 + up_dy),
            (cx + side * (28 * spread), 21 + up_dy * 0.8),
            (cx + side * (23 * spread), 30 + up_dy * 0.3),
            (cx + side * 12, 35),
        ]
        fill_poly(px, u_pts, C['W_MD'])

        # Brilho interno superior
        u_hi = [
            (cx + side * 12, 30),
            (cx + side * (17 * spread), 22 + up_dy * 0.7),
            (cx + side * (24 * spread), 17 + up_dy * 0.95),
            (cx + side * (24 * spread), 23 + up_dy * 0.65),
            (cx + side * (19 * spread), 29 + up_dy * 0.3),
        ]
        fill_poly(px, u_hi, C['W_HI'])

        # Reflexo iridescente ciano na ponta
        u_cy = [
            (cx + side * (20 * spread), 19 + up_dy * 0.85),
            (cx + side * (25 * spread), 16 + up_dy),
            (cx + side * (26 * spread), 21 + up_dy * 0.8),
            (cx + side * (22 * spread), 23 + up_dy * 0.6),
        ]
        fill_poly(px, u_cy, C['W_CY'] if shimmer_phase > 0 else C['W_HI'])

        # Nervuras delicadas da asa superior
        for t in range(1, 12):
            f = t / 12.0
            vx = cx + side * (11 + f * 13 * spread)
            vy = 32 - f * (14 - up_dy * 0.85)
            put(px, vx, vy, C['W_SH'])
            if t % 3 == 0:
                put(px, vx, vy + 2, C['W_SH'])

        # Asa inferior feérica (menor, arredondada)
        l_pts = [
            (cx + side * 10, 36),
            (cx + side * (22 * spread), 36 + lo_dy * 0.5),
            (cx + side * (24 * spread), 44 + lo_dy),
            (cx + side * (18 * spread), 49 + lo_dy * 0.8),
            (cx + side * 11, 44 + lo_dy * 0.3),
        ]
        fill_poly(px, l_pts, C['W_SH'])

        l_hi = [
            (cx + side * 12, 38),
            (cx + side * (19 * spread), 39 + lo_dy * 0.5),
            (cx + side * (20 * spread), 44 + lo_dy * 0.85),
            (cx + side * (16 * spread), 46 + lo_dy * 0.7),
        ]
        fill_poly(px, l_hi, C['W_MD'])
        put(px, cx + side * (17 * spread), 42 + lo_dy * 0.6, C['W_CY'])

    return add_outline(layer, C['W_OUT'])


def draw_catbat_head(blink_state=0, ear_twitch=0, bob_y=0):
    """Desenha a cabeça de gato-morcego da Pyxie com orelhas grandes, tufos, olhos expressivos, presinhas e lacinho."""
    layer = Image.new('RGBA', (W, H), C['T'])
    px = layer.load()
    cx = 31.5
    cy = 34 + bob_y

    # 1. Orelhas grandes de gato-morcego (pontudas e largas, com leve movimento)
    for side in (-1, 1):
        tw = ear_twitch if side == 1 else 0
        outer = [
            (cx + side * 6, cy - 11),
            (cx + side * (16 + tw), cy - 23),
            (cx + side * (17 + tw), cy - 14),
            (cx + side * 14, cy - 4),
        ]
        fill_poly(px, outer, C['FUR_M'])

        # Sombra na borda externa da orelha
        edge_sh = [
            (cx + side * (14 + tw), cy - 20),
            (cx + side * (17 + tw), cy - 14),
            (cx + side * 14, cy - 4),
            (cx + side * 12, cy - 8),
        ]
        fill_poly(px, edge_sh, C['FUR_D'])

        # Membrana interna de morcego (rosa-magenta com nervura)
        inner = [
            (cx + side * 8, cy - 10),
            (cx + side * (14.5 + tw * 0.8), cy - 19),
            (cx + side * (14.5 + tw * 0.6), cy - 11),
            (cx + side * 12, cy - 6),
        ]
        fill_poly(px, inner, C['EAR_M'])
        inner_hi = [
            (cx + side * 10, cy - 10),
            (cx + side * (13.5 + tw * 0.7), cy - 16),
            (cx + side * 13, cy - 11),
        ]
        fill_poly(px, inner_hi, C['EAR_L'])
        # Entalhe característico de orelha de morcego na borda
        put(px, cx + side * (16 + tw), cy - 16, C['EAR_D'])

    # 2. Cabeça principal (formato gato fofo, mais largo nas bochechas + tufos laterais)
    fill_ellipse(px, cx, cy, 13.5, 11.5, C['FUR_M'])
    # Sombra inferior da cabeça
    for y in range(int(cy + 4), int(cy + 13)):
        for x in range(int(cx - 14), int(cx + 15)):
            if ((x - cx) / 13.5) ** 2 + ((y - cy) / 11.5) ** 2 <= 1.0:
                if y >= cy + 7 or abs(x - cx) > 10.5:
                    put(px, x, y, C['FUR_D'])
    # Luz superior na testa (brilho arredondado)
    fill_ellipse(px, cx, cy - 4.5, 9.0, 5.0, C['FUR_L'])
    fill_ellipse(px, cx - 3.5, cy - 7.5, 3.0, 1.5, C['FUR_H'])
    fill_ellipse(px, cx + 3.5, cy - 7.5, 3.0, 1.5, C['FUR_H'])

    # Tufinhos de pelo nas bochechas (diferencia de uma bola simples!)
    for side in (-1, 1):
        tuft1 = [
            (cx + side * 12, cy + 1),
            (cx + side * 16.5, cy + 2.5),
            (cx + side * 12.5, cy + 5.5),
        ]
        fill_poly(px, tuft1, C['FUR_M'])
        tuft2 = [
            (cx + side * 11, cy + 5),
            (cx + side * 15, cy + 6.5),
            (cx + side * 10, cy + 8.5),
        ]
        fill_poly(px, tuft2, C['FUR_D'])

    # Topete fofo central na testa
    fill_poly(px, [(cx - 3, cy - 10), (cx, cy - 13.5), (cx + 3, cy - 10)], C['FUR_L'])

    # 3. Lacinho gótico no topo entre as orelhas com gema magenta brilhante
    for side in (-1, 1):
        bow = [
            (cx + side * 1.5, cy - 12),
            (cx + side * 6.5, cy - 16),
            (cx + side * 6.5, cy - 10.5),
        ]
        fill_poly(px, bow, C['FUR_H'])
        bow_in = [
            (cx + side * 2.5, cy - 12.2),
            (cx + side * 5.2, cy - 14.5),
            (cx + side * 5.2, cy - 11.2),
        ]
        fill_poly(px, bow_in, C['W_HI'])
    # Nó central + gema
    for dy in (-13, -12, -11):
        for dx in (-1, 0, 1):
            put(px, cx + dx, cy + dy, C['BOW_D'])
    put(px, cx, cy - 12, C['GEM'])
    put(px, cx - 0.5, cy - 12.5, C['GEM_H'])

    # 4. Olhos grandes e brilhantes de gato-morcego (marotos e fofos, sem faixa cortando)
    for side in (-1, 1):
        ex = int(round(cx + side * 5.8))
        ey = int(round(cy + 0.5))
        if blink_state == 2:
            # Piscada fechada fofa (^ ^)
            for dx in (-2, -1, 0, 1, 2):
                put(px, ex + dx, ey + (1 if abs(dx) == 2 else 0), C['EYE_D'])
                put(px, ex + dx, ey + (0 if abs(dx) == 2 else -1), C['EYE_D'])
        elif blink_state == 1:
            # Meio fechado
            for dx in (-2, -1, 0, 1, 2):
                put(px, ex + dx, ey, C['EYE_D'])
                put(px, ex + dx, ey + 1, C['EYE_M'])
            put(px, ex - 1, ey + 1, C['WHT'])
        else:
            # Fundo escuro grande do olho (5x4 arredondado)
            for dy in (-2, -1, 0, 1, 2):
                for dx in (-2, -1, 0, 1, 2):
                    if not (abs(dx) == 2 and abs(dy) == 2):
                        put(px, ex + dx, ey + dy, C['EYE_D'])
            # Íris magenta luminosa na metade inferior
            for dy in (0, 1):
                for dx in (-1, 0, 1):
                    put(px, ex + dx, ey + dy, C['EYE_M'])
            put(px, ex, ey + 2, C['EYE_G'])
            put(px, ex + side * 1, ey + 1, C['EYE_G'])
            # Cílios puxadinhos de gatinho no canto externo superior
            put(px, ex + side * 3, ey - 2, C['EYE_D'])
            # Brilho especular branco nítido (canto superior esquerdo)
            put(px, ex - 1, ey - 1, C['WHT'])
            put(px, ex - 1, ey, C['WHT'])
            put(px, ex + 1, ey - 1, C['EYE_G'])

    # 5. Bochechas rosadas
    for side in (-1, 1):
        bx = cx + side * 9.0
        by = cy + 3.5
        put(px, bx - 1, by, C['BLUSH'])
        put(px, bx, by, C['BLUSH'])
        put(px, bx + 1, by, C['BLUSH'])

    # 6. Narizinho triangular rosa + boca :3 com duas presinhas de morcego!
    put(px, cx - 0.5, cy + 3, C['NOSE'])
    put(px, cx + 0.5, cy + 3, C['NOSE'])
    put(px, cx, cy + 3.8, C['EAR_M'])

    # Boca :3
    for mx, my in ((-3, 5), (-2, 6), (-1, 6), (0, 5), (1, 6), (2, 6), (3, 5)):
        put(px, cx + mx, cy + my, C['EYE_D'])

    # Presinhas fofas brancas (esquerda menor, direita aparecendo marota)
    put(px, cx - 2, cy + 7, C['WHT'])
    put(px, cx + 2, cy + 7, C['WHT'])
    put(px, cx + 2, cy + 8, C['WHT'])

    return add_outline(layer, C['OUT'])


def draw_sparkles(px, frame, total_frames):
    """Partículas feéricas brilhando suavemente ao redor das asas."""
    stars = [
        (8, 12, 'SPK1', 0),
        (55, 11, 'SPK2', 6),
        (7, 48, 'SPK3', 12),
        (56, 49, 'SPK1', 18),
        (31, 6, 'SPK2', 9),
        (16, 56, 'SPK3', 15),
        (48, 56, 'SPK2', 3),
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
    bob_y = round(math.sin(2.0 * math.pi * t) * 1.8)
    flap = math.sin(2.0 * math.pi * t * 2.0)  # 2 batidas suaves de asa por loop de 2s
    shimmer = math.sin(2.0 * math.pi * t * 2.0 + 0.6)

    blink = 0
    if frame_idx in (14, 17):
        blink = 1
    elif frame_idx in (15, 16):
        blink = 2

    ear_twitch = 1 if frame_idx in (5, 6) else 0

    canvas = Image.new('RGBA', (W, H), C['BG'] if with_bg else C['T'])

    # Halo suave concêntrico atrás do mascote (só quando com fundo)
    if with_bg:
        px = canvas.load()
        for y in range(H):
            for x in range(W):
                d = math.hypot(x - 31.5, y - (33 + bob_y * 0.4))
                if d < 22:
                    px[x, y] = (34, 16, 62, 255)
                elif d < 28:
                    px[x, y] = (22, 10, 42, 255)

    wings = draw_wing_pair(flap, shimmer)
    # Desloca as asas junto com o bob_y
    canvas.alpha_composite(wings, (0, int(bob_y)))

    head = draw_catbat_head(blink_state=blink, ear_twitch=ear_twitch, bob_y=bob_y)
    canvas.alpha_composite(head, (0, 0))

    draw_sparkles(canvas.load(), frame_idx, total_frames)
    return canvas


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--preview-dir', default='', help='Copia PNG e GIF de revisão (400px) para esta pasta')
    args = parser.parse_args()

    out_dir = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'assets', 'brand')
    os.makedirs(out_dir, exist_ok=True)

    # 1. PNG parado (512x512 transparente para ícone de servidor/site)
    static_64 = render_frame(0, total_frames=24, with_bg=False)
    static_512 = static_64.resize((512, 512), Image.Resampling.NEAREST)
    static_path = os.path.join(out_dir, 'pyxie-devs-icon.png')
    static_512.save(static_path)

    # 2. GIF animado 2.0s (24 frames @ 83ms = 1.992s) a 400x400 com paleta global única
    total_frames = 24
    rgba_frames = [render_frame(i, total_frames, with_bg=True).resize((400, 400), Image.Resampling.NEAREST) for i in range(total_frames)]

    # Constrói paleta única a partir de todos os quadros (evita flicker de quantização!)
    sheet = Image.new('RGB', (400 * 4, 400))
    for idx, sample_i in enumerate((0, 6, 12, 16)):
        sheet.paste(rgba_frames[sample_i].convert('RGB'), (idx * 400, 0))
    master_pal = sheet.quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)

    pal_frames = [
        f.convert('RGB').quantize(palette=master_pal, dither=Image.Dither.NONE)
        for f in rgba_frames
    ]

    gif_path = os.path.join(out_dir, 'pyxie-devs-icon-animated.gif')
    pal_frames[0].save(
        gif_path,
        save_all=True,
        append_images=pal_frames[1:],
        duration=83,
        loop=0,
        optimize=False,
        disposal=2,
    )

    # Também gera uma tira de revisão (quadros 0, 6, 15, 19) para inspeção visual rápida
    strip = Image.new('RGBA', (400 * 4, 400), C['BG'])
    for idx, f_i in enumerate((0, 6, 15, 19)):
        strip.paste(rgba_frames[f_i], (idx * 400, 0))
    strip_path = os.path.join(out_dir, 'pyxie-devs-icon-frames-review.png')
    strip.save(strip_path)

    if args.preview_dir:
        os.makedirs(args.preview_dir, exist_ok=True)
        shutil.copy2(static_path, os.path.join(args.preview_dir, 'pyxie-devs-icon.png'))
        shutil.copy2(gif_path, os.path.join(args.preview_dir, 'pyxie-devs-icon-animated.gif'))
        shutil.copy2(strip_path, os.path.join(args.preview_dir, 'pyxie-devs-icon-frames-review.png'))

    print(f'OK: {static_path} ({os.path.getsize(static_path)} bytes)')
    print(f'OK: {gif_path} ({os.path.getsize(gif_path)} bytes, {total_frames} frames, {total_frames * 83}ms)')
    print(f'OK: {strip_path}')


if __name__ == '__main__':
    main()
