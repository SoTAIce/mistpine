"""第二章序章补图：切图、缩到游戏尺寸（64 px / 格），拼一张效果图。先跑 gen_prologue.py。
python art/ch2/scripts/export_prologue.py → art/ch2/work/out_pro/*.png 和 art/ch2/preview_prologue_*.png（不动 public/assets）"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import key, segs  # noqa: E402

ROOT = Path(__file__).resolve().parents[3]; W = ROOT / "art/ch2/work"; O = W / "out_pro"; P = ROOT / "public/assets"
O.mkdir(parents=True, exist_ok=True)
rgb = lambda n: np.array(Image.open(W / f"pro_{n}.png").convert("RGB"))


def cut(n, count):
    """抠底、按列切成 count 个，各自裁紧"""
    k = key(rgb(n)); g = segs(k[..., 3] > 0, 40, 40)
    assert len(g) == count, (n, g)
    out = []
    for a, b in g:
        c = k[:, a:b]; r = np.where((c[..., 3] > 0).any(1))[0]; out.append(c[r[0]:r[-1] + 1])
    return out


def small(a, w, h, colors=256):
    """预乘 alpha 缩小，再量化颜色，边缘保持硬"""
    f = a.astype(np.float32); al = f[..., 3:] / 255
    pm = np.dstack([f[..., :3] * al, f[..., 3:]]).clip(0, 255)
    ch = [np.array(Image.fromarray(pm[..., i]).resize((w, h), Image.BOX)) for i in range(4)]
    A = ch[3]; c = np.dstack(ch[:3]) / np.maximum(A[..., None] / 255, 1e-3)
    im = Image.fromarray(c.clip(0, 255).astype(np.uint8)).quantize(colors, dither=0).convert("RGB")
    return Image.merge("RGBA", (*im.split(), Image.fromarray(np.where(A > 127, 255, 0).astype(np.uint8))))


# ── 池子里的以斯拉：2 帧，帧 96×176（显示 24×44）
def ezra():
    sheet = Image.new("RGBA", (192, 176))
    for i, c in enumerate(cut("ezra", 2)):
        a = c.copy(); h, w = a.shape[:2]
        if i == 0:  # 第一帧原图带笑，嘴改成平的
            m = a[375:412, 205:290].copy(); skin = np.median(a[340:350, 190:300, :3].reshape(-1, 3), 0)
            dark = m[..., :3].sum(2) < skin.sum() - 40; m[dark, :3] = skin; a[375:412, 205:290] = m
            a[388:395, 222:272, :3] = (74, 96, 104)
        im = small(a, 92, round(92 * h / w)); d = np.array(im)
        # 齿孔镂空：按原图里偏粉的方块定位
        p = c[..., :3].astype(int); pink = (np.minimum(p[..., 0], p[..., 2]) - p[..., 1] > 6).astype(np.uint8) * 255
        cols = np.zeros((h, w), bool); cols[:, 8:46] = True; cols[:, w - 50:w - 8] = True
        pk = np.array(Image.fromarray(pink * cols).resize((im.width, im.height), Image.BOX)) > 110
        d[pk, 3] = 0
        # 胶片半透明，边框和夹子不透明
        body = np.zeros(d.shape[:2], bool); body[12:-2, 9:-9] = True
        d[body & (d[..., 3] > 0), 3] = 225
        im = Image.fromarray(d); sheet.alpha_composite(im, (i * 96 + 2, 176 - im.height))
    return sheet


def wall():
    """6 块板，每块正好 2 格宽，可左右循环拼接：768×91"""
    k = key(rgb("wall")); r = np.where((k[..., 3] > 0).mean(1) > .1)[0]; k = k[r[0]:r[-1] + 1]
    c = np.where((k[-20:, :, 3] > 0).any(0))[0]; x0 = c[0]
    post = np.where(k[4, :, 3] > 0)[0]; last = post[np.where(np.diff(post) > 40)[0][-1] + 1] + 2
    return small(k[:, x0:last], 768, 91)


def props():
    d1, d2, l1, l2 = cut("door", 4)
    return {"st_door_ecard_prologue_closed": small(d1, 104, round(104 * d1.shape[0] / d1.shape[1])),
            "st_door_ecard_prologue_open": small(d2, 104, round(104 * d2.shape[0] / d2.shape[1])),
            "st_lamp_prologue_alarm_off": small(l1, 26, 80), "st_lamp_prologue_alarm_on": small(l2, 26, 80)}


def scene(out, x0, y0, wx, wy, door, lit):
    """按游戏里的位置拼 20×11.25 格；wx, wy = 雷恩脚下的格坐标。光照只是近似，不是游戏截图"""
    T = 64; X = lambda x: round((x - x0) * T); Y = lambda y: round((y - y0) * T); size = (1280, 720)
    bg = Image.open(P / "backgrounds/map_northridge_outskirts_dark.png").convert("RGBA").crop((round(x0 * T), round(y0 * T), round(x0 * T) + 1280, round(y0 * T) + 720))
    # 门前那盏从 (22,12) 往东挪 2 格，不挡路
    lamps = [(22, 3), (26, 6), (18, 12), (24, 12), (18, 16), (26, 16)]; items = []
    w = out["wall_prologue"]
    for x in range(-2, 40, 12):
        for a, b in ((1, 21.75), (23.25, 39)):  # 墙在门柱处断开，免得开门后压住门柱
            l, r = max(x, a), min(x + 12, b)
            if l < r: items.append((14.95, w.crop((round((l - x) * T), 0, round((r - x) * T), 91)), X(l), Y(15) - 91))
    d = out[f"st_door_ecard_prologue_{door}"]; items.append((13.9 if door == "open" else 14.96, d, X(22.5) - 52, Y(15) - 116))
    for i, (x, y) in enumerate(lamps): items.append((y + 1, out["st_lamp_prologue_alarm_" + ("on" if i in lit else "off")], X(x + .5) - 13, Y(y + 1) - 80))
    items.append((99, out["spr_ezra_c_trapped"].crop((96, 0, 192, 176)), X(20.5) - 48, Y(8.65) - 88))
    n = Image.open(P / "sprites/spr_wren_c_dark.png").convert("RGBA").crop((0, 0, 96, 144)); items.append((wy, n, X(wx) - 48, Y(wy) - 142))
    for _, im, x, y in sorted(items, key=lambda t: t[0]): bg.alpha_composite(im, (max(x, 0), max(y, 0)), (max(-x, 0), max(-y, 0))) if x < 1280 and y < 720 and x > -im.width and y > -im.height else None
    m = Image.new("L", size, 70); red = Image.new("L", size, 0)
    def spot(img, x, y, r, v):
        l = Image.new("L", size, 0); ImageDraw.Draw(l).ellipse((X(x) - r, Y(y) - r, X(x) + r, Y(y) + r), fill=v)
        img.paste(Image.fromarray(np.maximum(np.array(img), np.array(l.filter(ImageFilter.GaussianBlur(r / 4))))))
    spot(m, wx, wy - 1, 150, 235); spot(m, 20.5, 8.65, 130, 200); spot(m, 22.5, 14.4, 90, 190)
    for i in lit: x, y = lamps[i]; spot(m, x + .5, y + .2, 170, 200); spot(red, x + .5, y + .2, 170, 90)
    a = np.array(bg.convert("RGB")).astype(float) * np.array(m)[..., None] / 255; r = np.array(red)[..., None] / 255
    a = a * (1 - r * .5) + np.array([200, 30, 30]) * r * .5
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))


if __name__ == "__main__":
    out = props(); out["spr_ezra_c_trapped"] = ezra(); out["wall_prologue"] = wall()
    out["cg_prologue_wren_ezra_film"] = Image.open(W / "pro_cg.png").convert("RGB").resize((1536, 864), Image.LANCZOS).quantize(256, dither=0).convert("RGB")
    for k, v in out.items(): v.save(O / f"{k}.png"); print(k, v.size)
    scene(out, 12.5, 5.6, 22.2, 12.9, "closed", {2, 5}).save(ROOT / "art/ch2/preview_prologue_closed.png")
    scene(out, 12.5, 8, 22.5, 16.2, "open", {2, 3, 4, 5}).save(ROOT / "art/ch2/preview_prologue_open.png")
