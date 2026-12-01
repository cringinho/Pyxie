# -*- coding: utf-8 -*-
"""Gerador Forge (pixelart) da Insignia Natal 2026 da Cringelandia.

Usa E:\\BRAIN\\forja\\motor\\pixelart (Tela, base, portoes P1-P10 e conferencia P8).
Escala apenas por vizinho mais proximo (1x=33px, 4x=132px, 8x=264px).
"""
from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

FORJA_MOTOR = Path(r"E:\BRAIN\forja\motor")
if str(FORJA_MOTOR) not in sys.path:
    sys.path.insert(0, str(FORJA_MOTOR))

from pixelart import conferencia as conf  # noqa: E402
from pixelart import portoes as P  # noqa: E402
from pixelart.nucleo.base import (  # noqa: E402
    anel_mascara,
    circulo_pontos,
    contorno_mascara,
    disco_mascara,
    espelhar_h,
)
from pixelart.nucleo.tela import C, Tela  # noqa: E402

N = 33
CX = 16
CY = 16

REPO_ROOT = Path(__file__).resolve().parents[2]
PUBLIC_BADGES = REPO_ROOT / "public" / "assets" / "badges"
REVIEW_OUT = REPO_ROOT / "scripts" / "brand" / "out" / "natal-2026"
ARTIFACT_DIR = Path(r"C:\Users\leand\.gemini\antigravity\brain\0f9f9962-e4de-47dc-8d44-38fea8c8c994")


def build_medallion_base() -> tuple[Tela, np.ndarray]:
    """Constroi o medalhao circular 33x33 com contorno 4-conectado 100% fechado.
    disco_mascara(14) = aro ouro; chanfro ink r=12; miolo esmalte r<=11; contorno exterior ink fora=True (1 px livre na borda).
    """
    t = Tela(N, N)

    # 1. Aro dourado cheio r<=14 (depois vazado por r<=12)
    disc_14 = disco_mascara(N, 14, CX, CY)
    for x, y in zip(*np.nonzero(disc_14)[::-1]):
        dy = y - CY
        if dy <= -11:
            col = "ouro4"
        elif dy <= -4:
            col = "ouro3"
        elif dy <= 5:
            col = "ouro2"
        else:
            col = "ouro1"
        t.px(x, y, col)

    # Contorno 4-conectado fechado 100% em torno de disco r=14 (garante 1 px livre na borda 33x33 e zero vazamento no claro)
    t.contorno("ink", diag=False, fora=True)

    # 2. Chanfro interno (r = 12) em ink
    inner_bevel = disco_mascara(N, 12, CX, CY)
    t.pintar(inner_bevel, "ink")

    # 3. Fundo de esmalte (miolo r <= 11) com aura radial centrada (sem linha horizontal dura)
    miolo = disco_mascara(N, 11, CX, CY)
    for x, y in zip(*np.nonzero(miolo)[::-1]):
        dist2 = (x - CX) ** 2 + (y - CY) ** 2
        t.px(x, y, "plum" if dist2 <= 56 else "night")

    # Detalhes rubi-rosa nos 4 cardeais do aro interno (r = 13)
    for (x, y) in ((CX, CY - 13), (CX, CY + 13), (CX - 13, CY), (CX + 13, CY)):
        t.px(x, y, "wineNeon")

    espelhar_h(t)
    return t, miolo


def draw_christmas_tree_hero(base: Tela) -> Tela:
    """Desenha arvore de Natal 3 camadas + estrela brilhante + enfeites + neve (metade esquerda + espelho).
    Span vertical y=6..26 (21 px impares, centrado em 16.5) mantem silhueta conica leve com media_dy <= 1.0 px.
    """
    t = base.copia()

    # y=6..9: Estrela natalina radiante de 4 pontas no topo
    t.px(16, 6, "ouro4")
    t.px(14, 7, "ouro3")
    t.px(15, 7, "ouro4")
    t.px(16, 7, "ouro4")
    t.px(13, 8, "ouro2")
    t.px(14, 8, "ouro3")
    t.px(15, 8, "ouro4")
    t.px(16, 8, "ouro4")
    t.px(15, 9, "ouro3")
    t.px(16, 9, "ouro4")

    # y=10..12: Copa superior conica (3 -> 5 -> 7 px)
    rows_top = {
        10: [15, 16],
        11: [14, 15, 16],
        12: [13, 14, 15, 16],
    }
    for y, xs in rows_top.items():
        for x in xs:
            if x == xs[0]:
                col = "verde3"
            elif y == 12 and x >= 15:
                col = "verde1"
            else:
                col = "verde2"
            t.px(x, y, col)

    # y=13..16: Camada media com recorte claro (5 -> 9 -> 11 -> 13 px)
    rows_mid = {
        13: [14, 15, 16],
        14: [12, 13, 14, 15, 16],
        15: [11, 12, 13, 14, 15, 16],
        16: [10, 11, 12, 13, 14, 15, 16],
    }
    for y, xs in rows_mid.items():
        for x in xs:
            if x == xs[0] and y <= 15:
                col = "verde3"
            elif y == 16 and x >= 12:
                col = "verde1"
            else:
                col = "verde2"
            t.px(x, y, col)

    # y=17..21: Saia inferior mais larga com base arredondada pro tronco (9 -> 13 -> 15 -> 15 -> 11 px)
    rows_bot = {
        17: [12, 13, 14, 15, 16],
        18: [10, 11, 12, 13, 14, 15, 16],
        19: [9, 10, 11, 12, 13, 14, 15, 16],
        20: [9, 10, 11, 12, 13, 14, 15, 16],
        21: [12, 13, 14, 15, 16],
    }
    for y, xs in rows_bot.items():
        for x in xs:
            if x == xs[0] and y <= 20:
                col = "verde3"
            elif y == 21 or (y == 20 and x >= 12):
                col = "verde1"
            else:
                col = "verde2"
            t.px(x, y, col)

    # Enfeites simetricos (bolinhas Pyxie rosa/ouro dentro da copa conica)
    t.px(15, 11, "wineNeon")
    t.px(13, 14, "ouro4")
    t.px(12, 15, "wineNeon")
    t.px(12, 16, "wineLight")
    t.px(15, 16, "ouro3")
    t.px(11, 18, "wineNeon")
    t.px(14, 19, "ouro4")
    t.px(10, 20, "wineLight")

    # y=22..23: Tronco marrom central
    for y in (22, 23):
        t.px(15, y, "mad2")
        t.px(16, y, "mad2")

    # y=24..26: Montinho arredondado de neve na base (dentro de erodir(miolo, 1))
    for x in (13, 14, 15, 16):
        t.px(x, 24, "prata4")
    for x in (14, 15, 16):
        t.px(x, 25, "prata4")
    t.px(15, 26, "prata4")
    t.px(16, 26, "prata4")

    espelhar_h(t)
    return t


def count_orphan_components(alpha_mask: np.ndarray) -> dict:
    """Conta componentes 4-conectados de 1 ou 2 px no sprite final (P11 orfaos)."""
    h, w = alpha_mask.shape
    seen = np.zeros_like(alpha_mask)
    sizes = []
    for y0 in range(h):
        for x0 in range(w):
            if not alpha_mask[y0, x0] or seen[y0, x0]:
                continue
            stack = [(x0, y0)]
            seen[y0, x0] = True
            sz = 0
            while stack:
                x, y = stack.pop()
                sz += 1
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < w and 0 <= yy < h and alpha_mask[yy, xx] and not seen[yy, xx]:
                        seen[yy, xx] = True
                        stack.append((xx, yy))
            sizes.append(sz)
    orphans = [s for s in sizes if s <= 2]
    return {"componentes": len(sizes), "tamanhos": sizes, "orfaos_le2px": len(orphans), "ok": len(orphans) == 0}


def check_bbox_fill_and_outline(rgba: np.ndarray) -> dict:
    """Regra Sanctum 2D: bbox_fill em [0.30, 0.85] e contorno fechado >= 95%."""
    m = rgba[:, :, 3] > 0
    ys, xs = np.nonzero(m)
    bw = int(xs.max() - xs.min() + 1)
    bh = int(ys.max() - ys.min() + 1)
    bbox_fill = float(m.sum()) / float(bw * bh)

    # Pixels da borda da silhueta (opacos vizinhos de transparente em 4-vizinhanca)
    pad = np.pad(m, 1, constant_values=False)
    border = m & (~pad[:-2, 1:-1] | ~pad[2:, 1:-1] | ~pad[1:-1, :-2] | ~pad[1:-1, 2:])
    ink_rgb = np.array(C["ink"][:3], dtype=np.uint8)
    is_ink = (rgba[:, :, :3] == ink_rgb).all(axis=-1)
    closed_ratio = float((border & is_ink).sum()) / float(max(1, border.sum()))
    return {
        "bbox_wh": [bw, bh],
        "bbox_fill": round(bbox_fill, 4),
        "outline_closed_ratio": round(closed_ratio, 4),
        "ok": 0.30 <= bbox_fill <= 0.85 and closed_ratio >= 0.95,
    }


def make_preview_sheet(badge_arr: np.ndarray, palette_colors: list[tuple[int, int, int]]) -> Image.Image:
    """Folha limpa multi-escala em fundos reais do Discord/Pyxie + amostras de paleta."""
    native = Image.fromarray(badge_arr, "RGBA")
    scales = [(24, "24px"), (33, "33px (1x)"), (66, "66px (2x)"), (132, "132px (4x)"), (264, "264px (8x)")]
    bgs = [
        ("Card Escuro (#14051C)", (20, 5, 28), (245, 215, 122)),
        ("Chat Discord (#313338)", (49, 51, 56), (226, 234, 247)),
        ("Tema Claro Sakura (#FFF1F5)", (255, 241, 245), (122, 20, 50)),
    ]

    w, h = 1040, 860
    sheet = Image.new("RGB", (w, h), (11, 7, 16))
    draw = ImageDraw.Draw(sheet)
    draw.text((24, 18), "PYXIE / CRINGELANDIA - INSIGNIA NATAL 2026 (FORJA PIXEL ART)", fill=(245, 215, 122))
    draw.text((24, 38), "Grade nativa 33x33 (centro exato 16,16) | Escala inteira NEAREST | 0 px semitransparentes", fill=(180, 170, 200))

    y_cur = 72
    row_h = 225
    for title, bg_rgb, fg_rgb in bgs:
        draw.rounded_rectangle([20, y_cur, w - 20, y_cur + row_h - 14], radius=14, fill=bg_rgb, outline=(74, 68, 87))
        draw.text((38, y_cur + 12), title, fill=fg_rgb)
        x_cur = 42
        base_y = y_cur + 115
        for px_sz, label in scales:
            if px_sz == 264:
                # cabe perfeitamente se encurtarmos os anteriores ou colocarmos 264 na direita do card? cabe!
                pass
        # Renderiza 24, 33, 66, 132 dentro da faixa e 264 em um quadro destaque separado? Calculando largura:
        # 24 + 33 + 66 + 132 + 264 = 519 + 4*44 = 695 px -> cabe com folga em 1000 px!
        for px_sz, label in scales:
            up = native.resize((px_sz, px_sz), Image.Resampling.NEAREST)
            # Para row_h=225, 264px passa da altura: escalar ate 165 dentro da linha? Nao, usar 132 dentro e 264 numa coluna dedicada ou row maior!
            # Vamos ajustar 24, 33, 66, 132 nas 3 faixas de fundo (132px cabe fácil) e um bloco lateral para 264px + paleta!
            if px_sz == 264:
                continue
            paste_y = y_cur + 36 + (132 - px_sz) // 2
            sheet.paste(up, (x_cur, paste_y), up)
            draw.text((x_cur, y_cur + 178), label, fill=fg_rgb)
            x_cur += max(px_sz, 70) + 34
        y_cur += row_h

    # Painel lateral direito: destaque 264px (8x) + swatches de paleta
    rx = 650
    draw.rounded_rectangle([rx, 72, w - 20, 480], radius=14, fill=(20, 5, 28), outline=(212, 168, 42))
    draw.text((rx + 20, 86), "DESTAQUE 264x264 (8x NEAREST)", fill=(245, 215, 122))
    up264 = native.resize((264, 264), Image.Resampling.NEAREST)
    sheet.paste(up264, (rx + (w - 20 - rx - 264) // 2, 132), up264)

    draw.rounded_rectangle([rx, 496, w - 20, 733], radius=14, fill=(21, 13, 32), outline=(74, 68, 87))
    draw.text((rx + 20, 510), f"PALETA ({len(palette_colors)} CORES <= 14)", fill=(245, 215, 122))
    sx, sy = rx + 20, 542
    for idx, rgb in enumerate(sorted(palette_colors)):
        col = idx % 7
        row = idx // 7
        px0 = sx + col * 48
        py0 = sy + row * 48
        draw.rectangle([px0, py0, px0 + 38, py0 + 38], fill=rgb, outline=(230, 225, 238))

    return sheet


def main() -> int:
    base, miolo = build_medallion_base()
    final = draw_christmas_tree_hero(base)

    rel = P.Relatorio("insignia_natal_2026")

    # P10 paleta (<= 14 cores e 0 semitransparentes)
    rel.add("P10 paleta", "insignia", P.paleta(final.a, maximo=14))

    # P3 simetria Esq-Dir exata
    rel.add("P3 simetria", "insignia_h", P.simetria(final.a, "h"))

    # P2 dentro do quadro (margem 1 px em toda borda)
    rel.add("P2 dentro_quadro", "insignia", P.dentro_do_quadro(final.a, margem=1))

    # P4 circulos de ponto medio (disco ouro r=14, chanfro ink r=12, miolo cheio r=11)
    ink_rgb = np.array(C["ink"][:3])
    is_ink = (final.a[:, :, :3] == ink_rgb).all(axis=-1)
    ring_14_mask = (final.a[:, :, 3] > 0) & ~disco_mascara(N, 13, CX, CY) & disco_mascara(N, 14, CX, CY)
    rel.add("P4 circulo", "aro_ouro_r14", P.circulo(ring_14_mask & contorno_mascara(N, 14, CX, CY), CX, CY, 14, cheio=False))
    ring_12 = is_ink & contorno_mascara(N, 12, CX, CY)
    rel.add("P4 circulo", "chanfro_r12", P.circulo(ring_12, CX, CY, 12, cheio=False))
    rel.add("P4 circulo", "miolo_r11", P.circulo(miolo, CX, CY, 11, cheio=True))

    # Hero (filho dentro do miolo): pixels que mudaram sobre a base do medalhao
    pix_hero = P.acesos(final.a, base.a)
    rel.add("P1 centro", "arvore_estrela", P.centro(pix_hero, miolo=miolo))
    rel.add("P2 dentro", "arvore_estrela", P.dentro(pix_hero, miolo=miolo, margem=1))
    mw, mh = P.caixa_de(miolo)
    hw, hh = P.caixa_de(pix_hero)
    rel.add("P6 paridade", "arvore_estrela", P.paridade((mw, mh), (hw, hh)))

    # Extras pixel art (Sanctum Q + P11 orfaos)
    rel.add("P11 orfaos", "silhueta", count_orphan_components(final.a[:, :, 3] > 0))
    rel.add("Q_pixel", "bbox_fill_e_outline", check_bbox_fill_and_outline(final.a))

    # Salva assets finais e folhas de revisao
    PUBLIC_BADGES.mkdir(parents=True, exist_ok=True)
    REVIEW_OUT.mkdir(parents=True, exist_ok=True)

    native_img = Image.fromarray(final.a, "RGBA")
    p33 = PUBLIC_BADGES / "natal-2026-33px.png"
    p132 = PUBLIC_BADGES / "natal-2026-132px.png"
    p264 = PUBLIC_BADGES / "natal-2026-264px.png"

    native_img.save(p33)
    native_img.resize((132, 132), Image.Resampling.NEAREST).save(p132)
    native_img.resize((264, 264), Image.Resampling.NEAREST).save(p264)

    # P8 conferencia 8x
    cx_m, cy_m = P.centro_do_miolo(miolo)
    conf_img = conf.folha(
        [
            {"rotulo": "Medalhao Base (33x33)", "a": base.a, "miolo": miolo, "centro": (cx_m, cy_m), "ok": True},
            {"rotulo": "Insignia Natal 2026 + Hero (8x)", "a": final.a, "miolo": miolo, "centro": (cx_m, cy_m), "acesos": pix_hero, "ok": rel.ok},
        ],
        titulo="FORJA P8 CONFERENCIA - INSIGNIA NATAL 2026 (33x33)",
        colunas=2,
    )
    conf_path = REVIEW_OUT / "natal-2026-conferencia-8x.png"
    conf_img.save(conf_path)

    # Preview multi-escala + paleta
    m_alpha = final.a[:, :, 3] > 0
    palette_colors = list({tuple(int(v) for v in c) for c in final.a[m_alpha][:, :3].tolist()})
    prev_img = make_preview_sheet(final.a, palette_colors)
    prev_path = REVIEW_OUT / "natal-2026-preview-sheet.png"
    prev_img.save(prev_path)

    audit = rel.json()
    audit_path = REVIEW_OUT / "natal-2026-audit.json"
    audit_path.write_text(json.dumps(audit, indent=2, ensure_ascii=False), encoding="utf-8")

    # Copia folhas de revisao + preview 264px para pasta de artefatos da conversa
    if ARTIFACT_DIR.exists():
        for src, name in (
            (conf_path, "natal-2026-conferencia-8x.png"),
            (prev_path, "natal-2026-preview-sheet.png"),
            (p264, "natal-2026-264px.png"),
            (audit_path, "natal-2026-audit.json"),
        ):
            shutil.copy2(src, ARTIFACT_DIR / name)

    print(json.dumps(audit, indent=2, ensure_ascii=False))
    if not rel.ok:
        print("FALHA NOS PORTOES:", rel.falhas(), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
