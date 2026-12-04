"""互动素材后处理：抠品红、切片、像素化、写 manifest。python process.py"""
import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage
ROOT = Path(__file__).resolve().parents[3]; W = ROOT / "art/interactions/work"; PUB = ROOT / "public/assets"
MAN = []


def key(path, dist=False):
    a = np.asarray(Image.open(path).convert("RGB")).astype(np.int32)
    pink = np.minimum(a[..., 0] - a[..., 1], a[..., 2] - a[..., 1])
    fg = (np.sqrt((255 - a[..., 0]) ** 2 + a[..., 1] ** 2 + (255 - a[..., 2]) ** 2) > 95) if dist else pink < 40
    fg = ndimage.binary_opening(fg, iterations=1)
    lab, n = ndimage.label(fg); sz = ndimage.sum(fg, lab, range(1, n + 1))
    fg = np.isin(lab, [i + 1 for i, s in enumerate(sz) if s > 300])
    fg = ndimage.binary_fill_holes(fg) if False else fg
    er = ndimage.binary_erosion(fg, iterations=1)
    m = np.zeros_like(pink) if dist else np.clip(pink, 0, None); a2 = a.copy(); a2[..., 0] -= m; a2[..., 2] -= m
    return np.dstack([a2.clip(0, 255), er * 255]).astype(np.uint8)


def blobs(rgba, n, gap=25):
    cols = rgba[..., 3].any(axis=0); segs = []; i = 0
    while i < len(cols):
        if cols[i]:
            j = i
            while j < len(cols) and (cols[j] or cols[j:j + gap].any()): j += 1
            segs.append((i, j)); i = j
        i += 1
    segs = [g for g in segs if g[1] - g[0] > 12]
    assert len(segs) == n, segs
    out = []
    for x0, x1 in segs:
        c = rgba[:, x0:x1]; ys, xs = np.where(c[..., 3] > 0)
        out.append(Image.fromarray(c[ys.min():ys.max() + 1, xs.min():xs.max() + 1], "RGBA"))
    return out


def add(key_, rel, w, h, note, **extra):
    e = {"key": key_, "type": "image", "file": rel, "width": w, "height": h, "layer": "ui", "note": note}; e.update(extra); MAN.append(e)


def save(im, rel, **kw):
    p = PUB / rel; p.parent.mkdir(parents=True, exist_ok=True); im.save(p, optimize=True); return im.size


def pixelate(path, cw, ch, scale, colors):
    im = Image.open(path).convert("RGB")
    k = max(cw / im.width, ch / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.BOX)
    x, y = (im.width - cw) // 2, (im.height - ch) // 2
    im = im.crop((x, y, x + cw, y + ch)).quantize(colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
    return im.resize((cw * scale, ch * scale), Image.NEAREST)


def main():
    # 1 街机机箱（屏幕区域抠成透明，记录屏幕矩形）
    k = key(W / "arcade_cabinet_raw.png"); al = k[..., 3] > 0
    lab, n = ndimage.label(~al)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
    holes = [i for i in range(1, n + 1) if i not in border and (lab == i).sum() > 2000]
    scr = np.isin(lab, holes); ys, xs = np.where(scr)
    sx0, sy0, sx1, sy1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    ys2, xs2 = np.where(al | scr); bx0, by0, bx1, by1 = xs2.min(), ys2.min(), xs2.max() + 1, ys2.max() + 1
    im = Image.fromarray(k[by0:by1, bx0:bx1], "RGBA")
    rect = {"x": int(sx0 - bx0), "y": int(sy0 - by0), "w": int(sx1 - sx0), "h": int(sy1 - sy0)}
    w, h = save(im, "ui/ui_arcade_cabinet.png")
    add("ui_arcade_cabinet", "ui/ui_arcade_cabinet.png", w, h, "D1 街机机箱 + CRT 屏幕框（透明 PNG，屏幕区域是透明孔洞，把游戏 canvas 放在下面）。screen = 屏幕孔洞在本图里的像素矩形", screen=rect)
    # 2 精灵表：6 格 64×64
    sp = blobs(key(W / "rocket_sprites_raw.png", True), 6, 6)
    sheet = Image.new("RGBA", (64 * 6, 64), (0, 0, 0, 0))
    for i, s in enumerate(sp):
        t = 56 / max(s.size); s = s.resize((max(1, round(s.width * t)), max(1, round(s.height * t))), Image.NEAREST if t >= 1 else Image.BOX)
        a = np.asarray(s).copy(); a[..., 3] = (a[..., 3] > 100) * 255; s = Image.fromarray(a, "RGBA")
        sheet.alpha_composite(s, (i * 64 + (64 - s.width) // 2, (64 - s.height) // 2))
    w, h = save(sheet, "sprites/spr_arcade_rocket.png")
    add("spr_arcade_rocket", "sprites/spr_arcade_rocket.png", w, h, "D1 街机小游戏精灵表（8-bit 粗像素，故意和主画风不同）：6 格 64×64，顺序 火箭 / 零件 / 陨石 / 爆炸 1 / 爆炸 2 / 爆炸 3，透明底，居中", frame={"w": 64, "h": 64}, type_hint="spritesheet")
    MAN[-1]["type"] = "spritesheet"; MAN[-1].pop("type_hint"); MAN[-1]["layer"] = "ui"
    # 3 开机 / 结束画面：120×160 像素格 ×4 = 480×640
    for n_, key_ in (("arcade_attract", "ui_arcade_attract"), ("arcade_gameover", "ui_arcade_gameover")):
        im = pixelate(W / f"{n_}_raw.png", 120, 160, 4, 20)
        w, h = save(im, f"ui/{key_}.png")
        add(key_, f"ui/{key_}.png", w, h, "D1 街机" + ("开机" if "attract" in n_ else "结束") + "画面，480×640（120×160 像素格放大 4 倍），粗像素风，3:4 竖屏，图里没有字（程序叠标题 / 分数）")
    # 4 奖章
    ms = blobs(key(W / "arcade_medals_raw.png"), 3)
    for m_, nm in zip(ms, ("dust", "full", "empty")):
        t = 160 / max(m_.size); m_ = m_.resize((round(m_.width * t), round(m_.height * t)), Image.LANCZOS)
        cv = Image.new("RGBA", (160, 160), (0, 0, 0, 0)); cv.alpha_composite(m_, ((160 - m_.width) // 2, (160 - m_.height) // 2))
        w, h = save(cv, f"icons/icon_arcade_medal_{nm}.png")
        add(f"icon_arcade_medal_{nm}", f"icons/icon_arcade_medal_{nm}.png", w, h, "D1 街机纪念章 " + {"dust": "吃灰奖", "full": "满载奖", "empty": "空手奖"}[nm] + "，160×160 透明底")
    # 5 拨号盘面板 + 按键中心
    k = key(W / "payphone_dialpad_raw.png"); ys, xs = np.where(k[..., 3] > 0)
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    im = Image.fromarray(k[y0:y1, x0:x1], "RGBA")
    # 按键：面板上最亮的 12 个方块（均值亮度高于面板）——用连通域找
    g = np.asarray(im.convert("L")).astype(float); a = np.asarray(im)[..., 3] > 0
    from scipy.ndimage import uniform_filter
    local = uniform_filter(g, 9)
    # 简单办法：行列投影找 4 行 3 列的按键中心
    keys = detect_keys(im)
    w, h = save(im, "ui/ui_payphone_dialpad.png")
    add("ui_payphone_dialpad", "ui/ui_payphone_dialpad.png", w, h, "D2 1984 年公用电话金属拨号面板，透明底；12 个按键面是空白（数字由程序叠）。keys = 12 个按键的像素矩形，顺序 1 2 3 / 4 5 6 / 7 8 9 / * 0 #", keys=keys)
    # 6 电话亭响铃：3 帧
    bs = blobs(key(W / "phone_booth_ring_raw.png"), 3)
    t = 150 / bs[0].height          # 背景里的电话亭高约 150 px（64 px/格）
    names = ("idle", "ring_a", "ring_b"); cw, ch = 128, 192
    for b, nm in zip(bs, names):
        b = b.resize((round(b.width * t), round(b.height * t)), Image.LANCZOS)
        cv = Image.new("RGBA", (cw, ch), (0, 0, 0, 0)); cv.alpha_composite(b, ((cw - b.width) // 2, ch - b.height))
        w, h = save(cv, f"states/st_inspect_main_street_phone_booth_{nm}.png")
        add(f"st_inspect_main_street_phone_booth_{nm}", f"states/st_inspect_main_street_phone_booth_{nm}.png", w, h,
            "D8 主街电话亭（物件 inspect_main_street_phone_booth，格 (13,5)）状态图：idle 静止 / ring_a 左倾 + 窗亮 + 抖动线 / ring_b 右倾；128×192，底边中点 = 电话亭底，程序交替 ring_a / ring_b 做抖动。背景里电话亭底边比 (13,5) 格下沿低约 16 px、中心偏左约 15 px，用 origin 校正", layer="real", display={"w": cw // 4, "h": ch // 4})
    # 7 触屏图标
    ic = blobs(key(W / "touch_icons_raw.png"), 2)
    for i_, nm in zip(ic, ("hand", "lens")):
        t = 112 / max(i_.size); i_ = i_.resize((round(i_.width * t), round(i_.height * t)), Image.LANCZOS)
        cv = Image.new("RGBA", (128, 128), (0, 0, 0, 0)); cv.alpha_composite(i_, ((128 - i_.width) // 2, (128 - i_.height) // 2))
        w, h = save(cv, f"icons/icon_touch_interact_{nm}.png")
        add(f"icon_touch_interact_{nm}", f"icons/icon_touch_interact_{nm}.png", w, h, "触屏互动键亮态图标（" + ("手形：可互动 / 对话" if nm == "hand" else "放大镜：可调查") + "），128×128 透明底，深褐描边（#34302c）+ 奶白填色 + 琥珀高光，配现有 .tc-btn 的奶白圆键")
    p = PUB / "manifest.json"; m = json.loads(p.read_text(encoding="utf-8")); keys_ = {e["key"] for e in MAN}
    m["assets"] = [a for a in m["assets"] if a["key"] not in keys_] + MAN
    p.write_text(json.dumps(m, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"); print(len(MAN), "entries")


def detect_keys(im):
    a = np.asarray(im).astype(float); alpha = a[..., 3] > 0
    g = a[..., :3].mean(axis=2)
    # 按键的黑色描边把每个键框成一个封闭区域：取"被深色线分隔的亮块"
    dark = g < 55
    lab, n = ndimage.label(~dark & alpha)
    out = []
    for i in range(1, n + 1):
        ys, xs = np.where(lab == i)
        w, h = xs.max() - xs.min(), ys.max() - ys.min()
        if 100 < w < im.width * 0.3 and 100 < h < im.height * 0.2 and 0.7 < w / h < 1.4 and len(xs) > 0.5 * w * h:
            out.append((int(xs.min()), int(ys.min()), int(w), int(h)))
    out.sort(key=lambda r: (round((r[1] + r[3] / 2) / (im.height * 0.1)), r[0]))
    return [{"x": r[0], "y": r[1], "w": r[2], "h": r[3]} for r in out]


main()
