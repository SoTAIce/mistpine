"""把 img-gen 出的 4×5 精灵表切成游戏帧，写 public/assets/sprites/spr_<name>_c(.png/_dark.png)。

- 抠品红底；按水平投影切 4 行，每行按竖直投影切 5 个人。
- 每个角色统一一个缩放：正面站立帧的身高 = 52px（叠影 70px）。缩放后 alpha 阈值化，边缘保持硬边。
- 每帧放进 36×54（叠影 48×72），脚底贴帧底（留 1px），水平按上半身中心对齐（走路时腿会摆，不能按整个包围盒居中）。
- 帧号 = 行 × 5 + 列；行 = down, left, right, up；列 0 站立，1–4 行走。
- 侧面两行如果模型画反了，用 SIDE_FIX 修：把一行镜像成另一行。
- 暗面版：孩子保持原色，整体 ×0.78 压暗；叠影只有暗面层，不另做。

python slice_chars.py [name ...] [v3]
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
SRC = ROOT / "art/pilot_c/work/chars"
DST = ROOT / "public/assets/sprites"
NAMES = ["theo", "joan", "felix", "ezra", "wren", "afterimage"]
DIRS = ["down", "left", "right", "up"]
# 哪一行实际朝哪边，由 check 预览确认后填写：{"theo": "mirror_left"} 表示用左行镜像出右行
SIDE_FIX = {"theo": "mirror_left", "felix": "mirror_left", "wren": "mirror_left", "afterimage": "mirror_left"}  # 琼、以斯拉两行朝向本来就对


def key_alpha(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    bg = (r > 170) & (g < 100) & (b > 170)
    fringe = (r - g > 80) & (b - g > 80)
    return ~(bg | fringe)


def runs(mask1d, min_len, min_gap=6):
    out, i, n = [], 0, len(mask1d)
    while i < n:
        if mask1d[i]:
            j = i
            gap = 0
            while j < n and gap < min_gap:
                gap = 0 if mask1d[j] else gap + 1
                j += 1
            end = j - gap
            if end - i >= min_len:
                out.append((i, end))
            i = j
        else:
            i += 1
    return out


def figures(path):
    a = np.asarray(Image.open(path).convert("RGB")).astype(np.int32)
    al = key_alpha(a)
    # 去品红污染：边缘像素混了背景的品红（R、B 同时高于 G），减掉这部分。角色设计里没有紫色，不会误伤。
    m = np.clip(np.minimum(a[..., 0] - a[..., 1], a[..., 2] - a[..., 1]), 0, None)
    a = a.copy()
    a[..., 0] -= m
    a[..., 2] -= m
    rows = runs(al.sum(axis=1) > 2, 40)
    grid = []
    for y0, y1 in rows:
        cols = runs(al[y0:y1].sum(axis=0) > 0, 15, 10)
        row = []
        for x0, x1 in cols:
            sub = al[y0:y1, x0:x1]
            ys = np.where(sub.any(axis=1))[0]
            yy0, yy1 = y0 + ys[0], y0 + ys[-1] + 1
            rgba = np.dstack([a[yy0:yy1, x0:x1], al[yy0:yy1, x0:x1] * 255]).astype(np.uint8)
            row.append(Image.fromarray(rgba, "RGBA"))
        grid.append(row)
    return grid


def shrink(im, k, hard=False):
    w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
    a = np.asarray(im).astype(np.float32)
    a[..., :3] *= a[..., 3:4] / 255  # 预乘，避免品红边渗色
    s = np.asarray(Image.fromarray(a.astype(np.uint8), "RGBA").resize((w, h), Image.LANCZOS)).astype(np.float32)
    al = s[..., 3:4]
    rgb = np.where(al > 0, s[..., :3] * 255 / np.maximum(al, 1), 0)
    a_out = np.where(al[..., 0] >= 110, 255, 0) if hard else np.where(al[..., 0] < 8, 0, al[..., 0])
    out = np.dstack([rgb, a_out]).clip(0, 255).astype(np.uint8)
    # 残留的品红混色像素改成描边深色
    r, g, b = (out[..., i].astype(int) for i in range(3))
    bad = (out[..., 3] > 0) & (r - g > 40) & (b - g > 30) & (r > 110)
    out[bad, :3] = (34, 26, 34)
    return Image.fromarray(out, "RGBA")


def build(name, v3=False):
    big = name == "afterimage"
    # GDD #55：孩子 96×144、叠影 128×192，平滑 alpha；v3 = 旧 36×54 / 48×72 硬边，留作中间产物
    if v3:
        FW, FH = (48, 72) if big else (36, 54)
        target = 70 if big else 52
    else:
        FW, FH = (128, 192) if big else (96, 144)
        target = 186 if big else 138
    grid = figures(SRC / f"{name}_sheet.png")
    assert len(grid) == 4 and all(len(r) == 5 for r in grid), (name, [len(r) for r in grid])
    fix = SIDE_FIX.get(name)
    if fix == "mirror_left":
        grid[2] = [im.transpose(Image.FLIP_LEFT_RIGHT) for im in grid[1]]
    elif fix == "mirror_right":
        grid[1] = [im.transpose(Image.FLIP_LEFT_RIGHT) for im in grid[2]]
    elif fix == "swap":
        grid[1], grid[2] = grid[2], grid[1]
    k = target / grid[0][0].height
    sheet = Image.new("RGBA", (FW * 5, FH * 4), (0, 0, 0, 0))
    for r, row in enumerate(grid):
        for c, im in enumerate(row):
            s = shrink(im, k, v3)
            if s.height > FH - 1 or s.width > FW:
                kk = min((FH - 1) / s.height, FW / s.width)
                s = shrink(im, k * kk, v3)
            a = np.asarray(s)[..., 3]
            top = a[: max(1, int(s.height * 0.4))]
            xs = np.where(top.any(axis=0))[0]
            cx = (xs[0] + xs[-1] + 1) / 2 if len(xs) else s.width / 2
            x = int(round(FW / 2 - cx))
            x = min(max(x, 0), FW - s.width)
            sheet.alpha_composite(s, (c * FW + x, r * FH + FH - (1 if v3 else 2) - s.height))
    dst = (ROOT / "art/pilot_c/work/v3") if v3 else DST
    dst.mkdir(parents=True, exist_ok=True)
    sheet.save(dst / f"spr_{name}_c.png")
    if not big:
        d = np.asarray(sheet).astype(np.float32)
        d[..., :3] *= 0.78
        Image.fromarray(d.astype(np.uint8), "RGBA").save(dst / f"spr_{name}_c_dark.png")
    print(name, "k=%.3f" % k)


if __name__ == "__main__":
    v3 = "v3" in sys.argv[1:]
    for n in [a for a in sys.argv[1:] if a != "v3"] or NAMES:
        build(n, v3)
