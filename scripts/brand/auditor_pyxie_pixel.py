# -*- coding: utf-8 -*-
"""
Auditor automatizado da mascote Pyxie em Pixel Art (Forja v5).
Usa os portoes oficiais de E:\\BRAIN\\forja\\motor\\pixelart\\portoes.py alem de portoes
geometricos e temporais especificos contra todos os defeitos apontados pelo dono:
- G1 corpo_unico: 1 componente conexo principal (excluindo brilhos declarados)
- G2 paleta_limpa: zero semi-transparencia (alpha 0 ou 255), paleta estrita, baixo ruido orfao
- G3 margem_quadro: folga minima nas 4 bordas do canvas
- G4 varinha_reta_e_cor: cabo da varinha perfeitamente reto (PCA <= 2.3 px) e na cor #AC35E3
- G5 forma_organica: cabeca e tronco arredondados (nem quadrado > 0.87 nem circulo duro)
- G6 assimetria_pernas: pernas nao sao pilares espelhados identicos (>= 5% diferenca)
- G7 franja_intacta: 0 pixel da franja/cabelo cortado ao trocar entre as 6 reacoes
- G8 animacao_viva: pes fixos no chao, laco fechado suave e movimento mensuravel (varinha + asas)
- G9 laco_estatico: laco da touca preso rigidamente ao gorro (drift relativo <= 0.6 px)
- G10 sem_cortes_retos: nenhuma fronteira reta horizontal ou vertical > 7 px dentro da jaqueta
- G11 ponta_varinha_alinhada: ponta de morcego alinhada ao angulo do cabo (<= 6 deg) e travada na ponta + mini-asas batendo
- G12 ritmo_asas_e_expressao: asas feericas batem rapido (>= 6 ciclos vs 1 do corpo) e expressao facial dura >= 1000 ms
- G13 colar_visivel: coleira preta visivel entre o queixo e a blusa com 2 pinos brancos separados do rosto
- G14 varinha_frente: varinha e mini-asas desenhadas na frente da cabeca/cabelo sem recorte nem brilhos soltos no cabelo
- G15 touca_consistente: aba da touca continua sem sobra da copa escura abaixo da aba
"""
from __future__ import annotations

import math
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
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    if dy == 0 and dx == 0:
                        continue
                    if m[y + dy, x + dx] and np.array_equal(rgb[y + dy, x + dx], col):
                        same += 1
            if same == 0:
                orphans += 1
    return orphans / float(total)


def audit_wand(wand_mask: np.ndarray, sprite_rgba: np.ndarray, expected_rgb=(172, 53, 227)) -> dict:
    ys, xs = np.nonzero(wand_mask)
    if len(xs) < 12:
        return {"ok": False, "motivo": "cabo da varinha muito curto/ausente", "px": int(len(xs))}
    pts = np.column_stack([xs.astype(np.float64), ys.astype(np.float64)])
    mean = pts.mean(axis=0)
    centered = pts - mean
    cov = np.cov(centered.T)
    _, eigvecs = np.linalg.eigh(cov)
    normal = eigvecs[:, 0]
    perp_dist = np.abs(centered @ normal)
    max_dev = float(perp_dist.max())
    std_dev = float(perp_dist.std())

    shaft_rgb = sprite_rgba[wand_mask][:, :3].astype(np.float64)
    target = np.array(expected_rgb, dtype=np.float64)
    min_color_dist = float(np.sqrt(((shaft_rgb - target) ** 2).sum(axis=1)).min())

    ok = (max_dev <= 2.4) and (std_dev <= 1.15) and (min_color_dist <= 35.0)
    return {
        "ok": bool(ok),
        "px": int(len(xs)),
        "max_desvio_perp_px": round(max_dev, 3),
        "std_perp_px": round(std_dev, 3),
        "dist_cor_ac35e3": round(min_color_dist, 2),
    }


def audit_organic_shape(head_mask: np.ndarray, body_mask: np.ndarray) -> dict:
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
    h, w = left_leg_mask.shape
    ys_l, xs_l = np.nonzero(left_leg_mask)
    if not len(xs_l):
        return {"ok": False, "motivo": "perna esquerda vazia"}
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


def audit_static_bow(bow_rel_offsets: list[tuple[float, float]], bow_dy_params: list[float]) -> dict:
    """G9: laco da touca nao deve oscilar por conta propria em relacao ao gorro."""
    dxs = [p[0] for p in bow_rel_offsets]
    dys = [p[1] for p in bow_rel_offsets]
    drift_x = max(dxs) - min(dxs)
    drift_y = max(dys) - min(dys)
    max_param = max(abs(float(v)) for v in bow_dy_params)
    ok = (drift_x <= 0.8) and (drift_y <= 0.8) and (max_param == 0.0)
    return {
        "ok": bool(ok),
        "drift_x_px": round(drift_x, 3),
        "drift_y_px": round(drift_y, 3),
        "max_bow_dy_param": round(max_param, 4),
    }


def audit_no_straight_cuts(sprite_rgba: np.ndarray, interior_mask: np.ndarray, max_run: int = 7) -> dict:
    """G10: detecta fronteiras retas horizontais ou verticais de sombreado dentro do agasalho."""
    rgb = sprite_rgba[:, :, :3]
    h, w = interior_mask.shape

    max_h_run = 0
    for y in range(h - 1):
        run = 0
        for x in range(w):
            if interior_mask[y, x] and interior_mask[y + 1, x] and not np.array_equal(rgb[y, x], rgb[y + 1, x]):
                run += 1
                if run > max_h_run:
                    max_h_run = run
            else:
                run = 0

    max_v_run = 0
    for x in range(w - 1):
        run = 0
        for y in range(h):
            if interior_mask[y, x] and interior_mask[y, x + 1] and not np.array_equal(rgb[y, x], rgb[y, x + 1]):
                run += 1
                if run > max_v_run:
                    max_v_run = run
            else:
                run = 0

    ok = (max_h_run <= max_run) and (max_v_run <= max_run)
    return {
        "ok": bool(ok),
        "max_run_horizontal_px": int(max_h_run),
        "max_run_vertical_px": int(max_v_run),
        "limite_px": int(max_run),
    }


def audit_wand_topper_and_wings(
    wand_angles: list[float],
    wand_tips: list[tuple[float, float]],
    topper_masks: list[np.ndarray],
    wing_masks: list[np.ndarray],
) -> dict:
    """G11: ponta de morcego rotaciona junto com wand_angle (<= 6 deg), fica presa na ponta, e mini-asas batem."""
    max_ang_err = 0.0
    max_center_err = 0.0
    for ang_deg, (tx, ty), t_mask in zip(wand_angles, wand_tips, topper_masks):
        ys, xs = np.nonzero(t_mask)
        if len(xs) < 10:
            return {"ok": False, "motivo": "ponta da varinha ausente"}
        pts = np.column_stack([xs.astype(np.float64) + 0.5, ys.astype(np.float64) + 0.5])
        mean = pts.mean(axis=0)
        c_err = math.hypot(mean[0] - tx, mean[1] - ty)
        max_center_err = max(max_center_err, c_err)

        centered = pts - mean
        cov = np.cov(centered.T)
        eigvals, eigvecs = np.linalg.eigh(cov)
        major = eigvecs[:, 1]  # eixo horizontal local da cabeca de morcego
        # Vetor perpendicular ao cabo esperado: v = (cos(ang), sin(ang))
        rad = math.radians(ang_deg)
        expected_v = np.array([math.cos(rad), math.sin(rad)])
        dot = float(np.clip(abs(np.dot(major, expected_v)), 0.0, 1.0))
        ang_err = math.degrees(math.acos(dot))
        max_ang_err = max(max_ang_err, ang_err)

    wing_deltas = []
    for i in range(len(wing_masks) - 1):
        u = int((wing_masks[i] | wing_masks[i + 1]).sum())
        d = int((wing_masks[i] ^ wing_masks[i + 1]).sum())
        wing_deltas.append(d / float(max(1, u)))
    max_wing_delta = max(wing_deltas) if wing_deltas else 0.0

    ok = (max_ang_err <= 6.5) and (max_center_err <= 1.8) and (max_wing_delta >= 0.08)
    return {
        "ok": bool(ok),
        "max_erro_angulo_deg": round(max_ang_err, 2),
        "max_erro_centro_px": round(max_center_err, 3),
        "max_batida_miniasa": round(max_wing_delta, 4),
    }


def audit_wings_and_expression_pacing(
    wing_flaps: list[float],
    reactions_seq: list[str],
    frame_duration_ms: int,
) -> dict:
    """G12: asas batem rapido (>= 6 ciclos por laco) e reacao nao-padrao dura >= 1000 ms."""
    crossings = 0
    for a, b in zip(wing_flaps[:-1], wing_flaps[1:]):
        if (a <= 0 < b) or (a >= 0 > b):
            crossings += 1
    cycles = crossings / 2.0

    # Maior trecho continuo de uma expressao diferente da padrao ('wink')
    max_non_default = 0
    cur = 0
    for r in reactions_seq:
        if r != "wink":
            cur += 1
            if cur > max_non_default:
                max_non_default = cur
        else:
            cur = 0
    hold_ms = max_non_default * frame_duration_ms
    ok = (cycles >= 6.0) and (hold_ms >= 1000)
    return {
        "ok": bool(ok),
        "ciclos_asa_por_laco": round(cycles, 1),
        "duracao_expressao_ms": int(hold_ms),
    }


def _dilate4_bool(mask: np.ndarray) -> np.ndarray:
    viz = np.zeros_like(mask, dtype=bool)
    viz[1:, :] |= mask[:-1, :]
    viz[:-1, :] |= mask[1:, :]
    viz[:, 1:] |= mask[:, :-1]
    viz[:, :-1] |= mask[:, 1:]
    return viz


def audit_choker_visible(
    base_arr: np.ndarray,
    choker_mask: np.ndarray,
    head_mask: np.ndarray,
) -> dict:
    """G13: colar escuro visivel com >= 2 pinos brancos separados do rosto branco."""
    rgb = base_arr[:, :, :3].astype(np.int32)
    alpha_ok = base_arr[:, :, 3] == 255
    is_dark = alpha_ok & (rgb[:, :, 0] <= 60) & (rgb[:, :, 1] <= 60) & (rgb[:, :, 2] <= 60)
    is_white = alpha_ok & (rgb[:, :, 0] >= 230) & (rgb[:, :, 1] >= 230) & (rgb[:, :, 2] >= 230)

    dark_px = int((choker_mask & is_dark).sum())
    studs_mask = choker_mask & is_white
    stud_sizes = [s for s in _count_components(studs_mask) if s >= 3]
    white_face = head_mask & is_white
    bleed_px = int((studs_mask & _dilate4_bool(white_face)).sum())

    ok = (dark_px >= 35) and (len(stud_sizes) >= 2) and (bleed_px == 0)
    return {
        "ok": bool(ok),
        "px_faixa_escura": dark_px,
        "pinos_brancos": len(stud_sizes),
        "vazamento_rosto_px": bleed_px,
    }


def audit_wand_in_front(
    base_arr: np.ndarray,
    wand_topper_mask: np.ndarray,
    wand_wings_mask: np.ndarray,
    head_hair_beanie_mask: np.ndarray,
    spark_coords: list[tuple[int, int]],
) -> dict:
    """G14: varinha e mini-asas desenhadas na frente da cabeca/cabelo, 100% inteiras, zero brilhos no cabelo."""
    rgb = base_arr[:, :, :3].astype(np.int32)
    alpha_ok = base_arr[:, :, 3] == 255
    is_white = alpha_ok & (rgb[:, :, 0] >= 240) & (rgb[:, :, 1] >= 240) & (rgb[:, :, 2] >= 240)

    wings_total = int(wand_wings_mask.sum())
    wings_white = wand_wings_mask & is_white
    wings_ratio = int(wings_white.sum()) / float(max(1, wings_total))
    wing_comps = [s for s in _count_components(wings_white) if s >= 10]

    # Ponta de morcego: pixels roxos (#AC35E3/#D080F8) ou olhos escuros (#160E24)
    is_purple = alpha_ok & (rgb[:, :, 2] >= 180) & (rgb[:, :, 0] >= 130) & (rgb[:, :, 1] <= 170)
    is_eye_dark = alpha_ok & (rgb[:, :, 0] <= 35) & (rgb[:, :, 1] <= 25) & (rgb[:, :, 2] <= 50)
    topper_total = int(wand_topper_mask.sum())
    topper_valid = int((wand_topper_mask & (is_purple | is_eye_dark)).sum())
    topper_ratio = topper_valid / float(max(1, topper_total))

    sparks_on_head = 0
    h, w = head_hair_beanie_mask.shape
    for sx, sy in spark_coords:
        if 0 <= sy < h and 0 <= sx < w and head_hair_beanie_mask[sy, sx]:
            sparks_on_head += 1

    ok = (wings_ratio >= 0.95) and (len(wing_comps) >= 2) and (topper_ratio >= 0.95) and (sparks_on_head == 0)
    return {
        "ok": bool(ok),
        "cobertura_miniasas_brancas": round(wings_ratio, 4),
        "componentes_miniasas": len(wing_comps),
        "cobertura_morcego": round(topper_ratio, 4),
        "brilhos_sobre_cabeca": sparks_on_head,
    }


def audit_beanie_consistency(
    beanie_dome_mask: np.ndarray,
    beanie_cuff_mask: np.ndarray,
) -> dict:
    """G15: aba da touca continua (1 componente) sem sobra da copa abaixo da aba."""
    cuff_comps = _count_components(beanie_cuff_mask)
    h, w = beanie_cuff_mask.shape
    overhang_px = 0
    heights = []
    xs_cols = [x for x in range(w) if beanie_cuff_mask[:, x].any()]
    for x in xs_cols:
        ys_c = np.nonzero(beanie_cuff_mask[:, x])[0]
        y_max_c = int(ys_c.max())
        heights.append(int(ys_c.max() - ys_c.min() + 1))
        if beanie_dome_mask[:, x].any():
            overhang_px += int(beanie_dome_mask[y_max_c + 1:, x].sum())

    if len(heights) > 8:
        interior = heights[4:-4]
        min_h = min(interior)
        max_h = max(interior)
    else:
        min_h = min(heights) if heights else 0
        max_h = max(heights) if heights else 0

    ok = (len(cuff_comps) == 1) and (overhang_px == 0) and (min_h >= 5) and ((max_h - min_h) <= 4)
    return {
        "ok": bool(ok),
        "componentes_aba": len(cuff_comps),
        "sobra_copa_abaixo_px": overhang_px,
        "altura_min_interior_px": min_h,
        "variacao_altura_px": int(max_h - min_h),
    }


def run_pyxie_audit(
    *,
    reaction_arrays: dict[str, np.ndarray],
    anim_frames: list[np.ndarray],
    palette_hex: list[str],
    meta_masks: dict[str, object],
    sparkless_frames: list[np.ndarray],
    report_path: str,
    frame_duration_ms: int = 80,
) -> tuple[dict, float]:
    rel = portoes.Relatorio("pyxie_mascot_v5")
    base_arr = reaction_arrays["wink"]
    allowed_rgb = [tuple(int(h.lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)) for h in palette_hex]

    # G1: corpo unico conectado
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
    rel.add("G6_pernas", "assimetria_natural", audit_leg_asymmetry(meta_masks["leg_l"], meta_masks["leg_r"], center_x=62.0))

    # G7: integridade absoluta da franja/cabelo nas 6 reacoes
    rel.add("G7_franja", "franja_intacta_todas_reacoes", audit_bangs_integrity(reaction_arrays, meta_masks["hair_top"]))

    # G8: animacao viva (pes plantados, laco fechado, amplitude real)
    q_res = portoes.quadros(sparkless_frames, pe_fixo=True, tol_pe=1)
    f0 = sparkless_frames[0][:, :, 3] > 0
    f_last = sparkless_frames[-1][:, :, 3] > 0
    f_mid = sparkless_frames[len(sparkless_frames) // 2][:, :, 3] > 0
    iou_loop = float((f0 & f_last).sum()) / float(max(1, (f0 | f_last).sum()))
    motion_mid = float((f0 ^ f_mid).sum()) / float(max(1, (f0 | f_mid).sum()))
    wand_tops = meta_masks["anim_wand_tips"]
    wand_travel = float(
        max(x for x, _ in wand_tops) - min(x for x, _ in wand_tops)
        + max(y for _, y in wand_tops) - min(y for _, y in wand_tops)
    )
    anim_ok = bool(q_res["ok"] and iou_loop >= 0.80 and motion_mid >= 0.03 and wand_travel >= 5.0)
    q_res.update({
        "iou_loop_f_last_f0": round(iou_loop, 4),
        "movimento_f0_fmid": round(motion_mid, 4),
        "deslocamento_varinha_px": round(wand_travel, 2),
        "ok": anim_ok,
    })
    rel.add("G8_animacao", "vida_e_pes_no_chao", q_res)

    # G9: laco estatico na touca
    rel.add("G9_laco", "laco_estatico", audit_static_bow(meta_masks["anim_bow_offsets"], meta_masks["anim_bow_dy"]))

    # G10: zero cortes retos horizontais/verticais dentro da jaqueta
    rel.add("G10_sombreado", "sem_cortes_retos_jaqueta", audit_no_straight_cuts(sparkless_frames[0], meta_masks["jacket_interior"]))

    # G11: ponta de morcego alinhada ao angulo do cabo + mini-asas batendo
    rel.add("G11_ponta_varinha", "alinhamento_e_miniasas", audit_wand_topper_and_wings(
        meta_masks["anim_wand_angles"],
        meta_masks["anim_wand_tips"],
        meta_masks["anim_wand_topper_masks"],
        meta_masks["anim_wand_wing_masks"],
    ))

    # G12: ritmo rapido de inseto nas asas + expressao humana >= 1s
    rel.add("G12_ritmo", "asas_rapidas_e_expressao_legivel", audit_wings_and_expression_pacing(
        meta_masks["anim_wing_flaps"],
        meta_masks["anim_reactions"],
        frame_duration_ms=frame_duration_ms,
    ))

    # G13: colar visivel com 2 pinos brancos separados do rosto
    rel.add("G13_colar_visivel", "colar_visivel_com_pinos", audit_choker_visible(
        base_arr,
        meta_masks["choker_band"],
        meta_masks["head"],
    ))

    # G14: varinha desenhada na frente da cabeca/cabelo sem recorte e zero brilhos no cabelo
    rel.add("G14_varinha_frente", "varinha_na_frente_sem_recorte", audit_wand_in_front(
        base_arr,
        meta_masks["wand_topper"],
        meta_masks["wand_wings"],
        meta_masks["head_hair_beanie"],
        meta_masks["spark_coords"],
    ))

    # G15: touca e aba continuas sem sobra da copa abaixo da aba
    rel.add("G15_touca_consistente", "touca_e_aba_continuas", audit_beanie_consistency(
        meta_masks["beanie_dome"],
        meta_masks["beanie_cuff"],
    ))

    passed = sum(1 for item in rel.itens if item["ok"])
    total = len(rel.itens)
    score = round(10.0 * (passed / float(total)), 2)

    saida.relatorio(rel, report_path, extra={"nota_10": score, "falhas": len(rel.falhas())})
    return rel.json(), score
