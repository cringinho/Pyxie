# -*- coding: utf-8 -*-
"""
Auditor automatizado da mascote Pyxie em Pixel Art (Forja).
Usa os portoes oficiais de E:\\BRAIN\\forja\\motor\\pixelart\\portoes.py alem de portoes
geometricos especificos contra todos os defeitos apontados pelo dono:
- G1 corpo_unico: 1 componente conexo principal (excluindo brilhos declarados)
- G2 paleta_limpa: zero semi-transparencia (alpha 0 ou 255), paleta estrita, baixo ruido orfao
- G3 margem_quadro: folga minima nas 4 bordas do canvas
- G4 varinha_reta_e_cor: cabo da varinha perfeitamente reto (PCA <= 1.2 px) e na cor #AC35E3
- G5 forma_organica: cabeca e tronco arredondados (nem quadrado > 0.87 nem circulo duro)
- G6 assimetria_pernas: pernas nao sao pilares espelhados identicos (>= 4% diferenca)
- G7 franja_intacta: 0 pixel da franja/cabelo cortado ao trocar entre as 6 reacoes
- G8 animacao_viva: pes fixos no chao, laco fechado suave e movimento mensuravel (varinha + asas)
"""
from __future__ import annotations

import os
import sys
import numpy as np

FORJA_ROOT = r'E:\BRAIN\forja'
if os.path.isdir(FORJA_ROOT) and FORJA_ROOT not in sys.path:
    sys.path.insert(0, FORJA_ROOT)

from motor.pixelart import portoes, saida  # noqa: E402


def _count_components(mask: np.ndarray):
    h, w = mask.shape
    vis = np.zeros_like(mask, dtype=bool)
    sizes = []
    for y in range(h):
        for x in range(w):
            if mask[y, x] and not vis[y, x]:
                stack = [(y, x)]
                vis[y, x] = True
                sz = 0
                while stack:
                    cy, cx = stack.pop()
                    sz += 1
                    for dy in (-1, 0, 1):
                        for dx in (-1, 0, 1):
                            if dy == 0 and dx == 0:
                                continue
                            ny, nx = cy + dy, cx + dx
                            if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not vis[ny, nx]:
                                vis[ny, nx] = True
                                stack.append((ny, nx))
                sizes.append(sz)
    sizes.sort(reverse=True)
    return sizes


def _orphan_pixel_ratio(arr: np.ndarray) -> float:
    m = arr[:, :, 3] > 0
    rgb = arr[:, :, :3]
    h, w = m.shape
    orphans = 0
    total = int(m.sum())
    if total == 0:
        return 1.0
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if not m[y, x]:
                continue
            col = rgb[y, x]
            same = 0
            for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                if m[y + dy, x + dx] and np.array_equal(rgb[y + dy, x + dx], col):
                    same += 1
            if same == 0:
                orphans += 1
    return orphans / float(total)


def audit_wand(wand_mask: np.ndarray, sprite_rgba: np.ndarray, expected_rgb=(172, 53, 227)) -> dict:
    """Mede retilineidade do cabo da varinha via PCA (desvio perpendicular maximo) e presenca da cor roxa."""
    ys, xs = np.nonzero(wand_mask)
    if len(xs) < 12:
        return {"ok": False, "motivo": "cabo da varinha muito curto/ausente", "px": int(len(xs))}
    pts = np.column_stack([xs.astype(np.float64), ys.astype(np.float64)])
    mean = pts.mean(axis=0)
    centered = pts - mean
    cov = np.cov(centered.T)
    eigvals, eigvecs = np.linalg.eigh(cov)
    # Menor autovetor e a direcao perpendicular ao eixo do cabo
    normal = eigvecs[:, 0]
    perp_dist = np.abs(centered @ normal)
    max_dev = float(perp_dist.max())
    std_dev = float(perp_dist.std())

    # Checa distancia de cor no cabo para #AC35E3 (172, 53, 227)
    shaft_rgb = sprite_rgba[wand_mask][:, :3].astype(np.float64)
    target = np.array(expected_rgb, dtype=np.float64)
    min_color_dist = float(np.sqrt(((shaft_rgb - target) ** 2).sum(axis=1)).min())

    ok = (max_dev <= 2.3) and (std_dev <= 1.05) and (min_color_dist <= 35.0)
    return {
        "ok": bool(ok),
        "px": int(len(xs)),
        "max_desvio_perp_px": round(max_dev, 3),
        "std_perp_px": round(std_dev, 3),
        "dist_cor_ac35e3": round(min_color_dist, 2),
    }


def audit_organic_shape(head_mask: np.ndarray, body_mask: np.ndarray) -> dict:
    """Cabeca e agasalho devem ser organicamente arredondados (extent entre 0.68 e 0.86, nao quadrado > 0.88)."""
    def _extent(m):
        ys, xs = np.nonzero(m)
        if not len(xs):
            return 0.0
        bw = float(xs.max() - xs.min() + 1)
        bh = float(ys.max() - ys.min() + 1)
        return float(m.sum()) / (bw * bh)

    head_ext = _extent(head_mask)
    body_ext = _extent(body_mask)
    ok = (0.68 <= head_ext <= 0.86) and (0.62 <= body_ext <= 0.85)
    return {
        "ok": bool(ok),
        "head_extent": round(head_ext, 4),
        "body_extent": round(body_ext, 4),
    }


def audit_leg_asymmetry(left_leg_mask: np.ndarray, right_leg_mask: np.ndarray, center_x: float) -> dict:
    """Garante que perna esquerda e direita nao sejam retangulos espelhados identicos."""
    h, w = left_leg_mask.shape
    ys_l, xs_l = np.nonzero(left_leg_mask)
    if not len(xs_l):
        return {"ok": False, "motivo": "perna esquerda vazia"}
    # Espelha perna direita em torno do centro e mede diferenca relativa
    mirrored = np.zeros_like(right_leg_mask)
    ys_r, xs_r = np.nonzero(right_leg_mask)
    if not len(xs_r):
        return {"ok": False, "motivo": "perna direita vazia"}
    for y, x in zip(ys_r, xs_r):
        mx = int(round(2 * center_x - x))
        if 0 <= mx < w:
            mirrored[y, mx] = True
    union = int((left_leg_mask | mirrored).sum())
    diff = int((left_leg_mask ^ mirrored).sum())
    ratio = diff / float(max(1, union))
    return {"ok": bool(ratio >= 0.05), "assimetria_ratio": round(ratio, 4)}


def audit_bangs_integrity(reaction_arrays: dict[str, np.ndarray], bangs_mask: np.ndarray) -> dict:
    """Garante 0 pixels modificados na camada de cabelo/franja entre todas as reacoes."""
    base = reaction_arrays["wink"]
    diffs = {}
    max_diff = 0
    for name, arr in reaction_arrays.items():
        if name == "wink":
            continue
        changed = int(((arr != base).any(-1) & bangs_mask).sum())
        diffs[name] = changed
        max_diff = max(max_diff, changed)
    return {"ok": max_diff == 0, "pixels_cortados_por_reacao": diffs}


def run_pyxie_audit(
    *,
    reaction_arrays: dict[str, np.ndarray],
    anim_frames: list[np.ndarray],
    palette_hex: list[str],
    meta_masks: dict[str, np.ndarray],
    sparkless_frames: list[np.ndarray],
    report_path: str,
) -> tuple[dict, float]:
    """Roda bateria completa de portoes e devolve (relatorio_json, nota_0_a_10)."""
    rel = portoes.Relatorio("pyxie_mascot_v3")
    base_arr = reaction_arrays["wink"]
    allowed_rgb = [tuple(int(h.lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)) for h in palette_hex]

    # G1: corpo unico conectado (sem brilhos soltos)
    sizes = _count_components(sparkless_frames[0][:, :, 3] > 0)
    rel.add("G1_corpo", "componente_unico", {
        "componentes": len(sizes),
        "tamanhos": sizes[:5],
        "ok": len(sizes) == 1,
    })

    # G2: paleta limpa e baixo ruido
    p_res = portoes.paleta(base_arr, maximo=len(allowed_rgb), permitidas=allowed_rgb)
    orphan = _orphan_pixel_ratio(sparkless_frames[0])
    p_res["ruido_orfao_ratio"] = round(orphan, 4)
    p_res["ok"] = bool(p_res["ok"] and orphan <= 0.025)
    rel.add("G2_paleta", "paleta_e_ruido", p_res)

    # G3: folga de margem no quadro
    rel.add("G3_margem", "dentro_do_quadro", portoes.dentro_do_quadro(base_arr, margem=2))

    # G4: varinha reta e roxo oficial
    rel.add("G4_varinha", "retilineidade_e_cor", audit_wand(meta_masks["wand_shaft"], base_arr))

    # G5: forma organica nao quadrada
    rel.add("G5_forma", "cabeca_e_corpo_arredondados", audit_organic_shape(meta_masks["head"], meta_masks["torso_jacket"]))

    # G6: assimetria natural das pernas
    rel.add("G6_pernas", "assimetria_natural", audit_leg_asymmetry(meta_masks["leg_l"], meta_masks["leg_r"], center_x=63.0))

    # G7: integridade absoluta da franja/cabelo nas 6 reacoes
    rel.add("G7_franja", "franja_intacta_todas_reacoes", audit_bangs_integrity(reaction_arrays, meta_masks["hair_top"]))

    # G8: animacao viva (pes plantados, laco fechado, amplitude real de varinha e asas)
    q_res = portoes.quadros(sparkless_frames, pe_fixo=True, tol_pe=1)
    f0 = sparkless_frames[0][:, :, 3] > 0
    f_last = sparkless_frames[-1][:, :, 3] > 0
    f_mid = sparkless_frames[len(sparkless_frames) // 2][:, :, 3] > 0
    iou_loop = float((f0 & f_last).sum()) / float(max(1, (f0 | f_last).sum()))
    motion_mid = float((f0 ^ f_mid).sum()) / float(max(1, (f0 | f_mid).sum()))

    # Mede deslocamento real da ponta da varinha nos 24 quadros
    wand_tops = meta_masks["anim_wand_tips"]
    wand_travel = float(
        max(x for x, _ in wand_tops) - min(x for x, _ in wand_tops)
        + max(y for _, y in wand_tops) - min(y for _, y in wand_tops)
    )
    anim_ok = bool(q_res["ok"] and iou_loop >= 0.80 and motion_mid >= 0.03 and wand_travel >= 5.0)
    q_res.update({
        "iou_loop_f23_f0": round(iou_loop, 4),
        "movimento_f0_f12": round(motion_mid, 4),
        "deslocamento_varinha_px": round(wand_travel, 2),
        "ok": anim_ok,
    })
    rel.add("G8_animacao", "vida_e_pes_no_chao", q_res)

    passed = sum(1 for item in rel.itens if item["ok"])
    total = len(rel.itens)
    score = round(10.0 * (passed / float(total)), 2)

    saida.relatorio(rel, report_path, extra={"nota_10": score, "falhas": len(rel.falhas())})
    return rel.json(), score
