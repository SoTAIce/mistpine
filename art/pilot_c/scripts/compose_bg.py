"""把道具（松树、长椅、邮筒）按碰撞格贴到拼好的背景上，输出最终背景。

道具来自 work/props_real.png（img-gen 在纯品红底上生成），抠图后按格子底部中心对齐。
位置直接读 map_main_street.json 的 real_deco 层：南侧草地上的 pine_trunk / bench / mailbox。
暗面层用同一批道具做"暗面化"：去饱和、压暗、偏青灰，和 C2 的底片色调一致。

python compose_bg.py real|dark
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[3]
WORK = ROOT / "art/pilot_c/work"
G = 24
LAYER = sys.argv[1]


def cut_props():
    a = np.asarray(Image.open(WORK / "props_real.png").convert("RGB")).astype(np.int32)
    key = (a[..., 0] > 180) & (a[..., 1] < 90) & (a[..., 2] > 180)
    # 品红边缘的混色像素：品红分量明显偏高的也算背景
    fringe = (a[..., 0] - a[..., 1] > 90) & (a[..., 2] - a[..., 1] > 90)
    alpha = ~(key | fringe)
    cols = alpha.any(axis=0)
    items, x = [], 0
    while x < len(cols):
        if cols[x]:
            x0 = x
            while x < len(cols) and cols[x]:
                x += 1
            if x - x0 > 20:
                items.append((x0, x))
        x += 1
    out = []
    for x0, x1 in items:
        sub = alpha[:, x0:x1]
        rows = np.where(sub.any(axis=1))[0]
        y0, y1 = rows[0], rows[-1] + 1
        rgba = np.dstack([a[y0:y1, x0:x1], alpha[y0:y1, x0:x1] * 255]).astype(np.uint8)
        out.append(Image.fromarray(rgba, "RGBA"))
    return out  # pine1, pine2, pine3, bench, mailbox


def scale_h(im, h):
    w = round(im.width * h / im.height)
    return im.resize((w, h), Image.LANCZOS)


def darkify(im):
    a = np.asarray(im).astype(np.float32)
    rgb = a[..., :3]
    lum = rgb @ np.array([0.3, 0.59, 0.11])
    grey = np.repeat(lum[..., None], 3, axis=2)
    rgb = grey * 0.8 + rgb * 0.2  # 去饱和
    rgb = rgb * np.array([0.42, 0.55, 0.56])  # 压暗并偏青灰
    a[..., :3] = rgb
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA")


def tint_real(im):
    """松树比背景里的松树亮、偏黄绿，压一点。"""
    a = np.asarray(im).astype(np.float32)
    a[..., :3] *= np.array([0.78, 0.82, 0.8])
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA")


def shadow(w, h, strength):
    s = Image.new("L", (w * 4, h * 4), 0)
    from PIL import ImageDraw
    ImageDraw.Draw(s).ellipse([0, 0, w * 4 - 1, h * 4 - 1], fill=int(255 * strength))
    s = s.resize((w, h), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.5))
    black = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    black.putalpha(s)
    return black


def main():
    m = json.loads((ROOT / "src/data/maps/ch1/map_main_street.json").read_text(encoding="utf-8"))
    man = json.loads((ROOT / "public/assets/manifest.json").read_text(encoding="utf-8"))
    fn = {a["key"]: {v: k for k, v in a.get("frame_names", {}).items()} for a in man["assets"]}
    ts = sorted((t["firstgid"], t["name"]) for t in m["tilesets"])
    W = m["width"]
    deco = next(l for l in m["layers"] if l["name"] == "real_deco")["data"]

    def name(g):
        for fg, n in reversed(ts):
            if g and g >= fg:
                return fn.get(n, {}).get(g - fg, "")
        return ""

    pines, bench, mailbox = cut_props()[:3], cut_props()[3], cut_props()[4]
    fx = darkify if LAYER == "dark" else (lambda im: im)
    pines = [fx(tint_real(scale_h(p, 66))) for p in pines]
    bench = fx(bench.resize((52, round(52 * bench.height / bench.width)), Image.LANCZOS))
    mailbox = fx(scale_h(mailbox, 34))

    bg = Image.open(WORK / f"map_main_street_{LAYER}_stitched.png").convert("RGBA")
    if LAYER == "dark":
        # C2 的地面几乎全黑，只有立面还看得出：整体 ×0.8，楼底以下渐变到 ×0.55
        a = np.asarray(bg).astype(np.float32)
        k = np.interp(np.arange(480), [0, 140, 200, 480], [0.8, 0.8, 0.55, 0.55])[:, None, None]
        a[..., :3] *= k
        bg = Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA")
    placed = []
    for i, g in enumerate(deco):
        x, y = i % W, i // W
        if y < 13:
            continue
        n = name(g)
        if n == "pine_trunk" and y < 19:
            placed.append((y, "pine", x, y))
        elif n == "bench_0_0":
            placed.append((y, "bench", x, y))
        elif n == "mailbox":
            placed.append((y, "mailbox", x, y))
    placed.sort()  # 从上往下贴，下面的盖住上面的
    for k, (_, kind, x, y) in enumerate(placed):
        if kind == "pine":
            im = pines[(x * 7 + y) % 3]
            cx, base = x * G + G // 2, (y + 1) * G - 2
            sh = shadow(34, 9, 0.45 if LAYER == "real" else 0.6)
        elif kind == "bench":
            im = bench
            cx, base = (x + 1) * G, (y + 1) * G - 2
            sh = shadow(56, 8, 0.4)
        else:
            im = mailbox
            cx, base = x * G + G // 2, (y + 1) * G - 2
            sh = shadow(22, 6, 0.4)
        bg.alpha_composite(sh, (cx - sh.width // 2, base - sh.height // 2 - 1))
        bg.alpha_composite(im, (cx - im.width // 2, base - im.height))
    out = ROOT / f"public/assets/backgrounds/map_main_street_{LAYER}.png"
    out.parent.mkdir(parents=True, exist_ok=True)
    bg.convert("RGB").save(out)
    print(out, bg.size, len(placed), "props")


if __name__ == "__main__":
    main()
