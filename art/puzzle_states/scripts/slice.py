"""谜题状态图：从 work/<name>_sheet.png（品红底，左→右各状态）切出，抠品红（连带粉色光晕一起去掉，光晕自己叠），写 public/assets/states/ 和 manifest。
python slice.py"""
import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[3]; W = ROOT / "art/puzzle_states/work"; OUT = ROOT / "public/assets/states"


def key(rgb):
    a = rgb.astype(np.int32)
    pink = np.minimum(a[..., 0] - a[..., 1], a[..., 2] - a[..., 1])
    fg = pink < 14
    fg = ndimage.binary_opening(fg, iterations=1)
    lab, n = ndimage.label(fg)
    sizes = ndimage.sum(fg, lab, range(1, n + 1))
    fg = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s > 400])
    fg = ndimage.binary_fill_holes(fg)
    er = ndimage.binary_erosion(fg, iterations=1)           # 吃掉 1 px 粉边
    a2 = a.copy(); m = np.clip(pink, 0, None)
    a2[..., 0] -= m; a2[..., 2] -= m                          # 去品红污染
    return np.dstack([a2.clip(0, 255), er * 255]).astype(np.uint8)


def cells(name, n):
    s = key(np.asarray(Image.open(W / f"{name}_sheet.png").convert("RGB")))
    cols = s[..., 3].any(axis=0); segs = []; i = 0
    while i < len(cols):
        if cols[i]:
            j = i
            while j < len(cols) and (cols[j] or any(cols[j:j + 40])): j += 1
            segs.append((i, j)); i = j
        i += 1
    segs = [g for g in segs if g[1] - g[0] > 40]
    assert len(segs) == n, (name, segs)
    out = []
    for x0, x1 in segs:
        c = s[:, x0:x1]; ys, xs = np.where(c[..., 3] > 0)
        out.append(Image.fromarray(c[ys.min():ys.max() + 1, xs.min():xs.max() + 1], "RGBA"))
    return out


def glow(size, cx, cy, rx, ry, color, strength):
    yy, xx = np.mgrid[0:size[1], 0:size[0]]
    d = np.sqrt(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2)
    k = np.clip(1 - d, 0, 1) ** 1.8 * strength
    g = np.zeros((size[1], size[0], 4), np.uint8); g[..., :3] = color; g[..., 3] = (k * 255).astype(np.uint8)
    return Image.fromarray(g, "RGBA")


def fit(im, w=None, h=None):
    s = (w / im.width) if w else (h / im.height)
    return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)


MAN = []

def add(key_, im, kind, layer="real", origin=None, note=""):
    im.save(OUT / f"{key_}.png", optimize=True)
    e = {"key": key_, "type": "image", "file": f"states/{key_}.png", "width": im.width, "height": im.height, "layer": layer,
         "display": {"w": im.width // 4, "h": im.height // 4}, "note": note}
    if origin: e["origin"] = origin
    MAN.append(e)


def main():
    # 安全灯：192×192，灯罩中心在画布中心，origin 0.5/0.5
    for (on, off) in [cells("safelight", 2)]:
        for st, im in (("on", on), ("off", off)):
            im = fit(im, w=84); cv = Image.new("RGBA", (192, 192), (0, 0, 0, 0))
            gc = (96, 96)
            if st == "on":
                cv.alpha_composite(glow((192, 192), 96, 100, 92, 88, (255, 40, 30), 0.55))
                cv.alpha_composite(glow((192, 192), 96, 100, 40, 30, (255, 120, 90), 0.7))
            cv.alpha_composite(im, (96 - im.width // 2, 96 - round(im.height * 0.62)))
            add(f"st_lamp_gray_safelight_{st}", cv, "lamp", origin=[0.5, 0.5], note="谜题状态图（GDD §11 #58），车库墙上的红色安全灯，灯罩在画布中心，origin [0.5,0.5]，光晕画在图里；on = 红灯罩+红光晕，off = 灰白灯罩")
    # 车库顶灯：256×256 和其他吊灯一致
    on, off = cells("garage_lamp", 2)
    on = off   # 出图的 on 灯带粉色实心光晕，抠不干净：用 off 灯体，灯泡处自己叠暖光（screen）
    for st, im in (("on", on), ("off", off)):
        im = fit(im, w=84); cv = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
        bulb = round(im.height * .88)
        if st == "on":
            cv.alpha_composite(glow((256, 256), 128, 142, 126, 112, (255, 196, 120), 0.62))
            cv.alpha_composite(glow((256, 256), 128, 128, 50, 30, (255, 225, 160), 0.8))
        im_ = im.copy()
        if st == "on":
            arr = np.asarray(im_).astype(np.float32); gl = np.asarray(glow(im_.size, im_.width / 2, im_.height * .86, 22, 16, (255, 214, 120), 1.0)).astype(np.float32)
            k = gl[..., 3:4] / 255; arr[..., :3] = 255 - (255 - arr[..., :3]) * (1 - k * gl[..., :3] / 255)
            im_ = Image.fromarray(arr.clip(0, 255).astype(np.uint8), "RGBA")
        cv.alpha_composite(im_, ((256 - im.width) // 2, 128 - bulb))
        add(f"st_lamp_gray_garage_{st}", cv, "lamp", origin=[0.5, 0.5], note="谜题状态图（GDD §11 #58），车库顶灯，灯泡在画布中心，origin [0.5,0.5]，光晕铺到灯下地面")
    # 车库开关：64×64，底边对齐开关格下沿
    on, off = cells("garage_switch", 2)
    for st, im in (("on", on), ("off", off)):
        im = fit(im, w=40); cv = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
        cv.alpha_composite(im, ((64 - im.width) // 2, 64 - 10 - im.height))
        add(f"st_switch_gray_garage_{st}", cv, "switch", note="谜题状态图（GDD §11 #58），车库墙上的墙壁开关，底边中点对齐开关格下沿；on = 扳手向上，off = 向下")
    # 电闸：64×64，on / off / broken
    ims = cells("breaker", 3)
    for st, im in zip(("on", "off", "broken"), ims):
        im = fit(im, w=52); cv = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
        cv.alpha_composite(im, ((64 - im.width) // 2, 62 - im.height))
        add(f"st_switch_forest_cabin_breaker_{st}", cv, "switch", note="谜题状态图（GDD §11 #58），松林小屋旧电闸，底边中点对齐电闸格下沿；on = 拉杆向上+绿灯，off = 拉杆向下，broken = 锈死、电线脱落")
    # 探照灯杆：64×192，灯头在顶，on 叠自己的白光
    on, off = cells("floodlight", 2)
    for st, im in (("on", on), ("off", off)):
        im = fit(im, h=170)
        if im.width > 60: im = fit(im, w=60)
        cv = Image.new("RGBA", (64, 192), (0, 0, 0, 0))
        x = (64 - im.width) // 2; y = 190 - im.height
        if st == "on":
            cv.alpha_composite(glow((64, 192), 32, y + 14, 31, 60, (255, 255, 235), 0.85))
        cv.alpha_composite(im, (x, y))
        if st == "on":
            cv.alpha_composite(glow((64, 192), 32, y + 10, 22, 18, (255, 255, 255), 0.9))
        add(f"st_lamp_forest_floodlight_{st}", cv, "lamp", note="谜题状态图（GDD §11 #58），松林铁丝网北侧的探照灯杆，64×192（display 16×48），底边中点对齐 (33,7) 格下沿；on = 灯头亮+白光晕，off = 灯头暗")
    # 体育馆的铃：64×64，底边对齐；idle / ring（两帧同一缩放，ring 带声波弧线）
    idle, ring = cells("gym_bell", 2)
    k = 58 / idle.height
    for st, im in (("idle", idle), ("ring", ring)):
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        if im.width > 64: im = fit(im, w=64)
        cv = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
        cv.alpha_composite(im, ((64 - im.width) // 2, 62 - im.height))
        add(f"st_noise_school_gym_bell_{st}", cv, "noise", note="体育馆的铃 noise_school_gym_bell 的状态图（GDD §11 #58 约定的命名），64×64，底边中点对齐铃所在格下沿；idle = 静止，ring = 摇晃+声波弧线（程序在响铃那一刻切 ring，约 1 s 后回 idle；程序需要把 obj_noise_target 加进 OWN_STATE，见 art_handover）")
    p = ROOT / "public/assets/manifest.json"
    m = json.loads(p.read_text(encoding="utf-8")); keys = {e["key"] for e in MAN}
    m["assets"] = [a for a in m["assets"] if a["key"] not in keys] + MAN
    p.write_text(json.dumps(m, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(len(MAN), "entries")


main()
