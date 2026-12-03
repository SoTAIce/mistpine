"""NPC 新精灵：从 img-gen 出的 4×2 正面站姿表（work/npc_lineup.png）切出 8 个 NPC，
抠品红 + 去污染，整表统一缩放（最高的人 = 172 px，保留相对身高），脚底中心对齐 96×176 帧的 (48, 174)；8 个都算大人（玛琳 17 岁，按 characters.md 按成人处理）。
贴图名按程序取 NPC 贴图的规则（world.ts：spr_<npc id> → characters.sprite → spr_<去前缀>，再 pickTex 加 _c）。
python slice_npcs.py
"""
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
W = ROOT / "art/state_sprites/work"
OUT = ROOT / "public/assets/sprites"
KEYS = ["spr_npc_gus_albright_c", "spr_npc_harvey_pike_c", "spr_npc_lydia_chen_c", "spr_npc_otis_miller_c",
        "spr_npc_ruth_gray_c", "spr_sheriff_caldwell_c", "spr_npc_dr_fenn_c", "spr_marlene_c"]
FW, FH, FOOT, TALL = 96, 176, 174, 172   # 大人帧加高（GDD #58 补充裁决）：display 24×44，比孩子（24×36）高一截


def key(a):
    a = a.astype(np.int32)
    bg = (a[..., 0] > 150) & (a[..., 1] < 110) & (a[..., 2] > 150)
    fringe = (a[..., 0] - a[..., 1] > 90) & (a[..., 2] - a[..., 1] > 90)
    m = np.clip(np.minimum(a[..., 0] - a[..., 1], a[..., 2] - a[..., 1]), 0, None)
    a = a.copy(); a[..., 0] -= m; a[..., 2] -= m
    return np.dstack([a.clip(0, 255), (~(bg | fringe)) * 255]).astype(np.uint8)


def spans(v, min_len=40):
    out, i = [], 0
    while i < len(v):
        if v[i]:
            j = i
            while j < len(v) and v[j]: j += 1
            if j - i > min_len: out.append((i, j))
            i = j
        i += 1
    return out


sheet = key(np.asarray(Image.open(W / "npc_lineup.png").convert("RGB")))
al = sheet[..., 3] > 0
figs = []
for y0, y1 in spans(al.any(axis=1)):
    for x0, x1 in spans(al[y0:y1].any(axis=0)):
        c = sheet[y0:y1, x0:x1]
        ys, xs = np.where(c[..., 3] > 0)
        figs.append(c[ys.min():ys.max() + 1, xs.min():xs.max() + 1])
assert len(figs) == 8, len(figs)
s = TALL / max(f.shape[0] for f in figs)
for k, f in zip(KEYS, figs):
    im = Image.fromarray(f, "RGBA")
    sc = min(s, (FW - 2) / im.width)          # 太宽的（拿拖把的校工）略缩，别被帧裁掉
    im = im.resize((round(im.width * sc), round(im.height * sc)), Image.LANCZOS)
    a = np.asarray(im).copy(); a[..., 3] = np.where(a[..., 3] > 100, 255, 0); im = Image.fromarray(a, "RGBA")
    fr = Image.new("RGBA", (FW, FH), (0, 0, 0, 0))
    fr.alpha_composite(im, ((FW - im.width) // 2, FOOT - im.height))
    fr.save(OUT / f"{k}.png")
    print(k, im.size)
