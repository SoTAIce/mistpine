"""高清主街的后期合成（GDD #55，每格 64 像素）：在拼好的背景上加
  1. 马路中线：统一长度的虚线（96 长、64 间隔），程序画，保证等长；
  2. 草地道具：松树、长椅、邮筒，按 real_deco 层的格子底部中心对齐（道具来自 work/props_real.png）；
  3. 电线杆和电线：杆子放在楼与楼的空隙里（正好挡住接缝），电线是下垂的悬链线；
  4. 路灯：放在碰撞格 (23,6)、(42,6)，现实层加暖色光晕（灯头 + 人行道上的光斑），暗面层不亮；
  5. 边缘雾：顶部和底部各一条柔和的雾带。
暗面层：道具做去饱和、压暗、偏青灰；最后整体压暗（立面 ×0.8，地面 ×0.55），和 C2 一致。

python compose_hd.py real|dark   → public/assets/backgrounds/map_main_street_<layer>.png（4096×1280）
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[3]
WORK = ROOT / "art/pilot_c/work"
HDW = WORK / "hd"
G = 64
LAYER = sys.argv[1]
DARK = LAYER == "dark"

ROAD_Y = 640          # 路面中线高度（各段实测路面 488–789）
POLES = [40, 928, 2080, 3560, 4060]   # 电线杆 x（896、2080、3560 正好是接缝）
POLE_BASE = 392
LAMPS = [23, 42]      # 路灯所在格（x），底部在第 6 行


def cut_sheet(path, min_w=20):
    a = np.asarray(Image.open(path).convert("RGB")).astype(np.int32)
    bg = (a[..., 0] > 170) & (a[..., 1] < 100) & (a[..., 2] > 170)
    fringe = (a[..., 0] - a[..., 1] > 80) & (a[..., 2] - a[..., 1] > 80)
    al = ~(bg | fringe)
    m = np.clip(np.minimum(a[..., 0] - a[..., 1], a[..., 2] - a[..., 1]), 0, None)
    a = a.copy()
    a[..., 0] -= m
    a[..., 2] -= m
    cols = al.any(axis=0)
    out, x = [], 0
    while x < len(cols):
        if cols[x]:
            x0 = x
            while x < len(cols) and cols[x]:
                x += 1
            if x - x0 > min_w:
                rows = np.where(al[:, x0:x].any(axis=1))[0]
                y0, y1 = rows[0], rows[-1] + 1
                rgba = np.dstack([a[y0:y1, x0:x], al[y0:y1, x0:x] * 255]).clip(0, 255).astype(np.uint8)
                out.append(Image.fromarray(rgba, "RGBA"))
        x += 1
    return out


def scale_h(im, h):
    return im.resize((max(1, round(im.width * h / im.height)), h), Image.LANCZOS)


def darkify(im):
    a = np.asarray(im).astype(np.float32)
    lum = a[..., :3] @ np.array([0.3, 0.59, 0.11])
    a[..., :3] = (lum[..., None] * 0.8 + a[..., :3] * 0.2) * np.array([0.42, 0.55, 0.56])
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA")


def fx(im):
    return darkify(im) if DARK else im


def shadow(w, h, strength):
    s = Image.new("L", (w, h), 0)
    ImageDraw.Draw(s).ellipse([0, 0, w - 1, h - 1], fill=int(255 * strength))
    s = s.filter(ImageFilter.GaussianBlur(max(1, h // 4)))
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    im.putalpha(s)
    return im


def dashes(bg):
    d = Image.new("RGBA", bg.size, (0, 0, 0, 0))
    dd = ImageDraw.Draw(d)
    col = (120, 132, 128, 150) if DARK else (205, 168, 76, 225)
    edge = (60, 70, 70, 150) if DARK else (130, 100, 44, 225)
    for x in range(16, bg.width, 160):
        dd.rectangle([x, ROAD_Y - 5, x + 95, ROAD_Y + 5], fill=col)
        dd.line([(x, ROAD_Y + 5), (x + 95, ROAD_Y + 5)], fill=edge, width=2)
    # 磨损：随机抠掉一些像素，看起来像旧漆
    a = np.asarray(d).copy()
    rng = np.random.default_rng(7)
    wear = rng.random(a.shape[:2]) < 0.12
    a[wear, 3] = (a[wear, 3] * 0.35).astype(np.uint8)
    bg.alpha_composite(Image.fromarray(a, "RGBA"))


def lawn_props(bg):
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

    items = cut_sheet(WORK / "props_real.png")
    pines = [scale_h(p, 176) for p in items[:3]]
    pines = [fx(Image.fromarray((np.asarray(p).astype(np.float32) * np.array([0.78, 0.82, 0.8, 1])).astype(np.uint8), "RGBA"))
             for p in pines]
    bench = fx(items[3].resize((140, round(140 * items[3].height / items[3].width)), Image.LANCZOS))
    mailbox = fx(scale_h(items[4], 90))
    placed = []
    for i, g in enumerate(deco):
        x, y = i % W, i // W
        n = name(g)
        if y >= 13 and n == "pine_trunk" and y < 19:
            placed.append((y, "pine", x))
        elif y >= 13 and n in ("bench_0_0", "mailbox"):
            placed.append((y, n, x))
    for y, kind, x in sorted(placed):
        base = (y + 1) * G - 5
        if kind == "pine":
            im, cx, sh = pines[(x * 7 + y) % 3], x * G + G // 2, shadow(90, 24, 0.5)
        elif kind == "bench_0_0":
            im, cx, sh = bench, (x + 1) * G, shadow(150, 22, 0.4)
        else:
            im, cx, sh = mailbox, x * G + G // 2, shadow(60, 16, 0.4)
        bg.alpha_composite(sh, (cx - sh.width // 2, base - sh.height // 2))
        bg.alpha_composite(im, (cx - im.width // 2, base - im.height))


def poles_and_wires(bg):
    pole = cut_sheet(HDW / "props_hd.png")[1]
    pole = fx(scale_h(pole, POLE_BASE - 6))
    # 横担两端的绝缘子位置（按切出来的杆子比例）
    a = np.asarray(pole)[..., 3] > 0
    top_rows = np.where(a.any(axis=1))[0]
    bar_y = int(top_rows[0] + pole.height * 0.07)
    xs = np.where(a[bar_y])[0]
    half = (xs[-1] - xs[0]) / 2 * 0.8
    for x in POLES:
        bg.alpha_composite(pole, (x - pole.width // 2, POLE_BASE - pole.height))
    d = ImageDraw.Draw(bg)
    col = (20, 26, 28, 255) if DARK else (34, 28, 30, 255)
    y0 = POLE_BASE - pole.height + bar_y
    for x1, x2 in zip(POLES, POLES[1:]):
        for off, sag in ((-half, 46), (half, 58)):
            pts = []
            for t in np.linspace(0, 1, 60):
                px = x1 + off + (x2 - x1) * t
                pts.append((px, y0 + sag * 4 * t * (1 - t)))
            d.line(pts, fill=col, width=3)


def lamps(bg):
    lamp = cut_sheet(HDW / "props_hd.png")[0]
    lamp = scale_h(lamp, 250)
    if DARK:
        lamp = darkify(lamp)
    for tx in LAMPS:
        cx, base = tx * G + G // 2, 7 * G - 6
        bg.alpha_composite(shadow(70, 18, 0.5), (cx - 35, base - 9))
        bg.alpha_composite(lamp, (cx - lamp.width // 2, base - lamp.height))
        if not DARK:
            head_y = base - lamp.height + int(lamp.height * 0.12)
            glow(bg, cx, head_y, 190, (255, 196, 110), 0.85)          # 灯头光晕
            glow(bg, cx, base - 10, 300, (255, 180, 100), 0.45, 0.32)  # 人行道上的光斑（扁椭圆）


def glow(bg, cx, cy, r, color, strength, squash=1.0):
    a = np.asarray(bg).astype(np.float32)
    h, w = a.shape[:2]
    y0, y1 = max(0, int(cy - r)), min(h, int(cy + r))
    x0, x1 = max(0, int(cx - r)), min(w, int(cx + r))
    yy, xx = np.mgrid[y0:y1, x0:x1]
    dist = np.sqrt(((xx - cx) / r) ** 2 + ((yy - cy) / (r * squash)) ** 2)
    k = (np.clip(1 - dist, 0, 1) ** 2 * strength)[..., None]
    reg = a[y0:y1, x0:x1, :3]
    # 滤色（screen）混合：亮处不过曝
    a[y0:y1, x0:x1, :3] = 255 - (255 - reg) * (1 - k * np.array(color) / 255)
    bg.paste(Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA"))


def fog(bg):
    a = np.asarray(bg).astype(np.float32)
    h = a.shape[0]
    y = np.arange(h)
    top = np.clip(1 - y / 160, 0, 1) ** 1.5 * 0.35
    bot = np.clip((y - (h - 150)) / 150, 0, 1) ** 1.5 * 0.45
    k = (top + bot)[:, None, None]
    col = np.array([70, 78, 80]) if DARK else np.array([150, 140, 150])
    a[..., :3] = a[..., :3] * (1 - k) + col * k
    bg.paste(Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA"))


def main():
    bg = Image.open(HDW / f"main_street_{LAYER}_stitched.png").convert("RGBA")
    dashes(bg)
    lawn_props(bg)
    poles_and_wires(bg)
    lamps(bg)
    fog(bg)
    if DARK:
        a = np.asarray(bg).astype(np.float32)
        k = np.interp(np.arange(bg.height), [0, 373, 533, 1280], [0.8, 0.8, 0.55, 0.55])[:, None, None]
        a[..., :3] *= k
        bg = Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA")
    out = ROOT / f"public/assets/backgrounds/map_main_street_{LAYER}.png"
    bg.convert("RGB").save(out)
    print(out, bg.size)


if __name__ == "__main__":
    main()
