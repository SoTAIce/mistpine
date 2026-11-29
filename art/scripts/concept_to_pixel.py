"""概念图 → 24×32 正面站立像素帧。

用法（在项目根目录）：
    python art/scripts/concept_to_pixel.py                 # 处理 art/concepts/ 里的全部 png/jpg
    python art/scripts/concept_to_pixel.py lineup.png      # 只处理某个文件（相对 art/concepts/）
    python art/scripts/concept_to_pixel.py --tol 50        # 背景抠图容差（默认 40，背景有渐变时调大）
    python art/scripts/concept_to_pixel.py --in DIR --out DIR

输入：
    lineup.png                五人合影，从左到右 = 西奥、琼、菲利克斯、以斯拉、雷恩，自动切成 5 个人
    theo.png / june.png / …   单人图；theo_2.png 这类备选也会处理，输出带同样后缀

输出（art/concepts/out/）：
    <name>_front.png     24×32 正面站立帧（已吸附现实层调色板、加描边、脚底对齐第 30 行）
    <name>_colors.json   从概念图取的发色 / 肤色 / 裤子 / 鞋颜色，可以手改
    <name>_compare.png   放大对比图：概念图 | 像素结果
    lineup_compare.png   合影时五人对比总览

之后运行 python art/scripts/build_all.py：gen_characters 发现 <name>_front.png（名字必须正好是
theo / june / felix / ezra / wren）就会用它推导朝下 / 朝上的帧，侧面用骨架 + colors.json 的颜色。
备选图（theo_2_front.png）想用的话，把它改名成 theo_front.png。
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from pixlib import ART, REAL, hex2rgb, rgb2hex  # noqa: E402

FW, FH = 24, 32
FEET = 30
ORDER = ["theo", "june", "felix", "ezra", "wren"]
# 骨架里每个人的像素高度（含头发 / 帽子，不含描边），单人图按这个缩放
HEIGHT = {"theo": 29, "june": 28, "felix": 30, "ezra": 26, "wren": 29}
MAX_H, MAX_W = 30, 22
PAL = np.array([hex2rgb(h) for h in REAL.values()], dtype=np.float32)
PAL_HEX = list(REAL.values())
INK = hex2rgb(REAL["ink"])
SKINS = {REAL[k] for k in ("skin_lt", "skin_md", "brown", "brown_dk", "cream", "tan")}


# ---------------------------------------------------------------- 抠图
def remove_background(img: Image.Image, tol: float) -> np.ndarray:
    """从四条边向内扩散，和边缘背景色接近的连通区域算背景。返回前景布尔数组。"""
    a = np.asarray(img.convert("RGB"), dtype=np.float32)
    border = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    bg = np.median(border, axis=0)
    cand = np.sqrt(((a - bg) ** 2).sum(axis=2)) < tol
    region = np.zeros_like(cand)
    region[0], region[-1], region[:, 0], region[:, -1] = cand[0], cand[-1], cand[:, 0], cand[:, -1]
    while True:
        grow = region.copy()
        grow[1:] |= region[:-1]; grow[:-1] |= region[1:]
        grow[:, 1:] |= region[:, :-1]; grow[:, :-1] |= region[:, 1:]
        grow &= cand
        if (grow == region).all():
            break
        region = grow
    fg = ~region
    # 去掉 1 像素宽的毛刺（开运算）
    er = fg.copy()
    er[1:] &= fg[:-1]; er[:-1] &= fg[1:]; er[:, 1:] &= fg[:, :-1]; er[:, :-1] &= fg[:, 1:]
    di = er.copy()
    di[1:] |= er[:-1]; di[:-1] |= er[1:]; di[:, 1:] |= er[:, :-1]; di[:, :-1] |= er[:, 1:]
    return di


def split_people(fg: np.ndarray, n: int):
    """按列投影切人：先找有前景的列段，再合并 / 拆分到正好 n 段。返回 [(x0, x1)]。"""
    col = fg.sum(axis=0)
    thresh = max(2, fg.shape[0] * 0.01)
    on = col > thresh
    runs, x = [], 0
    while x < len(on):
        if on[x]:
            s = x
            while x < len(on) and on[x]:
                x += 1
            runs.append([s, x])
        x += 1
    runs = [r for r in runs if r[1] - r[0] > fg.shape[1] * 0.01]  # 丢掉碎屑
    while len(runs) > n:  # 合并间隙最小的两段
        gaps = [runs[i + 1][0] - runs[i][1] for i in range(len(runs) - 1)]
        i = int(np.argmin(gaps))
        runs[i] = [runs[i][0], runs[i + 1][1]]
        del runs[i + 1]
    while len(runs) < n and runs:  # 最宽的一段在中间投影最小处切开
        i = max(range(len(runs)), key=lambda k: runs[k][1] - runs[k][0])
        s, e = runs[i]
        mid = col[s + (e - s) // 4: e - (e - s) // 4]
        cut = s + (e - s) // 4 + int(np.argmin(mid))
        runs[i:i + 1] = [[s, cut], [cut, e]]
    return [tuple(r) for r in runs]


# ---------------------------------------------------------------- 像素化
def oklab(rgb: np.ndarray) -> np.ndarray:
    c = rgb / 255.0
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    M1 = np.array([[0.4122214708, 0.5363325363, 0.0514459929],
                   [0.2119034982, 0.6806995451, 0.1073969566],
                   [0.0883024619, 0.2817188376, 0.6299787005]], dtype=np.float32)
    M2 = np.array([[0.2104542553, 0.7936177850, -0.0040720468],
                   [1.9779984951, -2.4285922050, 0.4505937099],
                   [0.0259040371, 0.7827717662, -0.8086757660]], dtype=np.float32)
    lms = np.cbrt(c @ M1.T)
    return lms @ M2.T


PAL_LAB = oklab(PAL)
DARK_IDX = {PAL_HEX.index(REAL["ink"]), PAL_HEX.index(REAL["umber"])}


def snap(arr: np.ndarray) -> np.ndarray:
    """RGB 数组 → 调色板下标（OKLab 距离，色相比 RGB 距离保得住）。"""
    lab = oklab(arr.astype(np.float32))
    d = ((lab[..., None, :] - PAL_LAB[None, None]) ** 2).sum(axis=-1)
    return d.argmin(axis=-1)


def pixelate(rgb: Image.Image, mask: np.ndarray, tw: int, th: int, k: int = 6,
             dark_share: float = 0.34) -> Image.Image:
    """先缩到目标的 k 倍，吸附调色板，再按 k×k 格子取众数；覆盖率过半才算不透明。"""
    rgba = rgb.convert("RGBA")
    rgba.putalpha(Image.fromarray((mask * 255).astype(np.uint8)))
    big = rgba.convert("RGBa").resize((tw * k, th * k), Image.LANCZOS).convert("RGBA")
    a = np.asarray(big, dtype=np.float32)
    idx = snap(a[..., :3])
    alpha = a[..., 3] > 128
    out = Image.new("RGBA", (tw, th))
    px = out.load()
    for y in range(th):
        for x in range(tw):
            cell_a = alpha[y * k:(y + 1) * k, x * k:(x + 1) * k]
            if cell_a.mean() < 0.5:
                continue
            cell = idx[y * k:(y + 1) * k, x * k:(x + 1) * k][cell_a]
            counts = np.bincount(cell, minlength=len(PAL_HEX))
            dark = sum(counts[i] for i in DARK_IDX)
            if dark >= cell.size * dark_share:   # 眼睛、轮廓线这类细小深色细节优先保住
                best = max(DARK_IDX, key=lambda i: counts[i])
            else:
                for i in DARK_IDX:
                    counts[i] = 0
                best = counts.argmax() if counts.sum() else max(DARK_IDX, key=lambda i: counts[i])
            px[x, y] = (*hex2rgb(PAL_HEX[best]), 255)
    return out


def add_outline(img: Image.Image) -> Image.Image:
    out = img.copy()
    src, dst = img.load(), out.load()
    for y in range(img.height):
        for x in range(img.width):
            if src[x, y][3]:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                q = (x + dx, y + dy)
                if 0 <= q[0] < img.width and 0 <= q[1] < img.height and src[q][3]:
                    dst[x, y] = (*INK, 255)
                    break
    return out


def strip_edge_ink(img: Image.Image) -> Image.Image:
    """概念图自带的深色轮廓线会和我们的描边叠成 2 像素：先把贴着透明区的深色像素剥掉一圈。"""
    out = img.copy()
    src, dst = img.load(), out.load()
    dark = {INK, hex2rgb(REAL["umber"])}
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = src[x, y]
            if a and (r, g, b) in dark and any(
                    not (0 <= x + dx < img.width and 0 <= y + dy < img.height) or not src[x + dx, y + dy][3]
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                dst[x, y] = (0, 0, 0, 0)
    return out


def remove_orphans(img: Image.Image) -> Image.Image:
    """孤立的单个像素（四邻都透明）删掉。"""
    out = img.copy()
    src, dst = img.load(), out.load()
    for y in range(img.height):
        for x in range(img.width):
            if src[x, y][3] and not any(
                    0 <= x + dx < img.width and 0 <= y + dy < img.height and src[x + dx, y + dy][3]
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                dst[x, y] = (0, 0, 0, 0)
    return out


def find_neck(mask: np.ndarray) -> int:
    """脖子 = 身高 10% 到 30% 之间轮廓最窄的一行。"""
    h = mask.shape[0]
    widths = []
    for y in range(h):
        xs = np.where(mask[y])[0]
        widths.append(xs.max() - xs.min() + 1 if xs.size else 0)
    lo, hi = int(h * 0.10), int(h * 0.30)
    return lo + int(np.argmin(widths[lo:hi])) if hi > lo else int(h * 0.18)


def fit(person, mask, tw, th, dark_share):
    ys, xs = np.where(mask)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    return pixelate(person.crop((x0, y0, x1, y1)), mask[y0:y1, x0:x1], tw, th, dark_share=dark_share)


def leg_gap(body: Image.Image, mask: np.ndarray, start=0.55) -> Image.Image:
    """身体下半段：概念图里两腿之间有缝的行，在像素图对应位置挖出至少 1 像素的缝，
    之后描边会把缝填成深色线，两条腿就分开了。只看离中线最近的那条缝（避开手臂和挎包）。"""
    ys, xs = np.where(mask)
    m = mask[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    H0, W0 = m.shape
    out = body.copy()
    px = out.load()
    sx = body.width / W0
    for y in range(int(body.height * start), body.height - 1):
        row = m[min(H0 - 1, int((y + 0.5) * H0 / body.height))]
        on = np.concatenate([[False], row, [False]]).astype(int)
        d = np.diff(on)
        starts, ends = np.where(d == 1)[0], np.where(d == -1)[0]
        gaps = [(ends[i], starts[i + 1]) for i in range(len(starts) - 1)]
        if not gaps:
            continue
        g0, g1 = min(gaps, key=lambda g: abs((g[0] + g[1]) / 2 - W0 / 2))
        if abs((g0 + g1) / 2 - W0 / 2) > W0 * 0.2:
            continue
        a, b = int(g0 * sx), int(np.ceil(g1 * sx))
        if b - a < 1:
            b = a + 1
        for x in range(a, min(b, body.width)):
            px[x, y] = (0, 0, 0, 0)
    return out


def to_frame(person: Image.Image, mask: np.ndarray, height: int) -> Image.Image:
    """概念图是写实比例（头约 1/6），直接缩到 30 像素脸会消失。
    所以头和身体分开缩放：头固定 11 行（和骨架一致），身体填满剩下的高度，宽度适当加粗。"""
    th = min(height, MAX_H)
    neck = find_neck(mask)
    head_m, body_m = mask[:neck], mask[neck:]
    hh = 11 if th >= 28 else 10
    bh = th - hh
    hx = np.where(head_m.any(axis=0))[0]
    bx = np.where(body_m.any(axis=0))[0]
    head_w0, body_w0 = hx.max() - hx.min() + 1, bx.max() - bx.min() + 1
    hw = int(np.clip(round(head_w0 * hh / neck), 9, 16))
    bw = int(np.clip(round(body_w0 * bh / (mask.shape[0] - neck) * 1.6), 10, MAX_W))
    w = person.width
    head = fit(person.crop((0, 0, w, neck)), head_m, hw, hh, 0.30)
    body = fit(person.crop((0, neck, w, person.height)), body_m, bw, bh, 0.40)
    body = leg_gap(body, body_m)
    fig = Image.new("RGBA", (FW, FH))
    top = FEET + 1 - th
    fig.alpha_composite(body, ((FW - bw) // 2, top + hh))
    fig.alpha_composite(head, ((FW - hw) // 2, top))
    fig = remove_orphans(strip_edge_ink(fig))
    return add_outline(fig)


# ---------------------------------------------------------------- 取色
def mode_color(img, y0, y1, x0=0, x1=FW, pool=None):
    px = img.load()
    counts = {}
    for y in range(max(0, y0), min(FH, y1)):
        for x in range(x0, x1):
            r, g, b, a = px[x, y]
            if not a or (r, g, b) == INK:
                continue
            h = rgb2hex((r, g, b))
            if pool and h not in pool:
                continue
            counts[h] = counts.get(h, 0) + 1
    return max(counts, key=counts.get) if counts else None


def extract_colors(frame: Image.Image, src: str):
    top, bottom = frame.getbbox()[1], FEET
    H = bottom - top
    return {
        "hair": mode_color(frame, top + 1, top + int(H * 0.12)),
        "skin": mode_color(frame, top + int(H * 0.2), top + int(H * 0.32), 8, 16, SKINS),
        "pants": mode_color(frame, top + int(H * 0.75), top + int(H * 0.9), 7, 17),
        "shoes": mode_color(frame, bottom - 1, bottom + 1),
        "source": src,
        "note": "自动取色，可以手改成 art/style_guide.md 现实层调色板里的任意 hex；填 null 表示沿用骨架默认色",
    }


# ---------------------------------------------------------------- 对比图
def compare(concept: Image.Image, frame: Image.Image, scale=8) -> Image.Image:
    H = FH * scale
    c = concept.copy()
    c = c.resize((max(1, round(c.width * H / c.height)), H), Image.LANCZOS)
    f = frame.resize((FW * scale, H), Image.NEAREST)
    out = Image.new("RGBA", (c.width + f.width + 24, H + 16), (52, 48, 52, 255))
    out.alpha_composite(c.convert("RGBA"), (8, 8))
    bg = Image.new("RGBA", f.size, (120, 108, 96, 255))
    bg.alpha_composite(f)
    out.paste(bg, (c.width + 16, 8))
    return out


def board(images):
    W = sum(i.width for i in images); H = max(i.height for i in images)
    out = Image.new("RGBA", (W, H), (30, 28, 32, 255))
    x = 0
    for i in images:
        out.paste(i, (x, 0)); x += i.width
    return out


# ---------------------------------------------------------------- 主流程
def process(path: Path, out: Path, tol: float):
    img = Image.open(path).convert("RGB")
    if img.height > 900:  # 先降到合理尺寸，抠图快很多
        img = img.resize((round(img.width * 900 / img.height), 900), Image.LANCZOS)
    fg = remove_background(img, tol)
    stem = path.stem.lower()
    results = []
    if stem.startswith("lineup"):
        suffix = stem[len("lineup"):]
        spans = split_people(fg, len(ORDER))
        crops = []
        for (x0, x1) in spans:
            ys = np.where(fg[:, x0:x1].any(axis=1))[0]
            crops.append((x0, x1, ys.min(), ys.max() + 1))
        ref = float(np.median([c[3] - c[2] for c in crops]))
        scale = 29 / ref  # 中位身高 → 29 像素，保留五人之间的高矮差
        for name, (x0, x1, y0, y1) in zip(ORDER, crops):
            results.append((name + suffix, img.crop((x0, y0, x1, y1)), fg[y0:y1, x0:x1],
                            round((y1 - y0) * scale)))
    else:
        base = stem.split("_")[0]
        ys, xs = np.where(fg)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        results.append((stem, img.crop((x0, y0, x1, y1)), fg[y0:y1, x0:x1], HEIGHT.get(base, 29)))
    out.mkdir(parents=True, exist_ok=True)
    comps = []
    for name, person, mask, h in results:
        frame = to_frame(person, mask, h)
        frame.save(out / f"{name}_front.png")
        (out / f"{name}_colors.json").write_text(
            json.dumps(extract_colors(frame, path.name), ensure_ascii=False, indent=1), encoding="utf-8")
        cut = person.convert("RGBA")
        cut.putalpha(Image.fromarray((mask * 255).astype(np.uint8)))
        c = compare(cut, frame)
        c.save(out / f"{name}_compare.png")
        comps.append(c)
        print(f"  {name}: {h}px 高 → {out / (name + '_front.png')}")
    if len(comps) > 1:
        board(comps).save(out / f"{stem}_compare.png")


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("files", nargs="*", help="要处理的文件，默认全部")
    ap.add_argument("--in", dest="src", default=str(ART / "concepts"))
    ap.add_argument("--out", default=None, help="默认 <in>/out")
    ap.add_argument("--tol", type=float, default=40)
    a = ap.parse_args()
    src = Path(a.src)
    out = Path(a.out) if a.out else src / "out"
    files = [src / f for f in a.files] if a.files else sorted(
        p for p in src.iterdir() if p.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp"))
    if not files:
        print(f"{src} 里没有概念图。")
        return
    for p in files:
        print(p.name)
        process(p, out, a.tol)
    print("完成。接着运行 python art/scripts/build_all.py 把概念图接进精灵表。")


if __name__ == "__main__":
    main()
