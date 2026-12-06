"""切预告片补帧并写 manifest。python slice.py   （work/*_sheet.png → public/assets/sprites|states）
孩子帧 96×144（display 24×36，origin [0.5,1]，body 同 _c）；暗面 ×0.78。储物柜 64×128（display 16×32，origin [0.5,0.75]，同 spr_locker_hide）。"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "art/pilot_c/scripts"))
from slice_chars import figures, shrink  # noqa: E402
W = ROOT / "art/trailer_frames/work"; SP = ROOT / "public/assets/sprites"; ST = ROOT / "public/assets/states"
FW, FH, TARGET = 96, 144, 138
DIRS = ["down", "left", "right", "up"]

def place(sheet, im, k, c, r):
    s = shrink(im, k)
    if s.height > FH - 1 or s.width > FW:
        s = shrink(im, k * min((FH - 1) / s.height, FW / s.width))
    a = np.asarray(s)[..., 3]; top = a[: max(1, int(s.height * 0.4))]
    xs = np.where(top.any(axis=0))[0]; cx = (xs[0] + xs[-1] + 1) / 2 if len(xs) else s.width / 2
    x = min(max(int(round(FW / 2 - cx)), 0), FW - s.width)
    sheet.alpha_composite(s, (c * FW + x, r * FH + FH - 2 - s.height))

def dark(img):
    d = np.asarray(img).astype(np.float32); d[..., :3] *= 0.78
    return Image.fromarray(d.astype(np.uint8), "RGBA")

def char(name, kind, rows):
    who = name
    g = figures(W / f"{who}_{kind}_sheet.png")
    assert len(g) == rows and all(len(r) == 2 for r in g), [len(r) for r in g]
    k = TARGET / np.mean([g[r][0].height for r in range(rows)])
    sheet = Image.new("RGBA", (FW * 2, FH * rows), (0, 0, 0, 0))
    for r in range(rows):
        for c in range(2): place(sheet, g[r][c], k, c, r)
    sheet.save(SP / f"spr_{who}_c_{kind}.png"); dark(sheet).save(SP / f"spr_{who}_c_dark_{kind}.png")
    chk = Image.new("RGBA", (FW * 2 * 2, FH * rows), (90, 90, 96, 255))
    chk.alpha_composite(sheet, (0, 0)); chk.alpha_composite(dark(sheet), (FW * 2, 0))
    chk.resize((chk.width * 2, chk.height * 2), Image.NEAREST).convert("RGB").save(W / f"{who}_{kind}_check.png")
    print(who, kind, "k=%.3f" % k)

def locker():
    out = {}
    for layer in ("real", "dark"):
        g = figures(W / f"locker_{layer}_sheet.png"); assert len(g) == 1 and len(g[0]) == 2, [len(r) for r in g]
        closed, op = g[0]
        k = 124 / closed.height
        sc, so = shrink(closed, k), shrink(op, k)
        x0 = (64 - sc.width) // 2
        for nm, s in (("closed", sc), ("open", so)):
            x = min(x0, 64 - s.width)
            im = Image.new("RGBA", (64, 128), (0, 0, 0, 0)); im.alpha_composite(s, (max(x, 0), 128 - 2 - s.height))
            suf = "" if layer == "real" else "_dark"
            im.save(ST / f"st_hide_school_locker_{nm}{suf}.png"); out[(nm, layer)] = im
        print("locker", layer, sc.size, so.size)
    chk = Image.new("RGBA", (64 * 4, 128), (90, 90, 96, 255))
    for i, key in enumerate([("closed", "real"), ("open", "real"), ("closed", "dark"), ("open", "dark")]): chk.alpha_composite(out[key], (i * 64, 0))
    chk.resize((chk.width * 3, chk.height * 3), Image.NEAREST).convert("RGB").save(W / "locker_check.png")

def manifest():
    p = ROOT / "public/assets/manifest.json"; m = json.loads(p.read_text(encoding="utf-8"))
    def put(e): m["assets"] = [a for a in m["assets"] if a["key"] != e["key"]] + [e]
    body = {"x": 28, "y": 118, "w": 40, "h": 24}
    def sheet(who, kind, anims, cols_rows, note):
        for dk in (False, True):
            base = f"spr_{who}_c_dark" if dk else f"spr_{who}_c"; key = f"{base}_{kind}"
            e = {"key": key, "type": "spritesheet", "file": f"sprites/{key}.png", "frame_width": FW, "frame_height": FH,
                 "frame_count": cols_rows[1] * 2, "columns": 2, "layer": "dark" if dk else "real",
                 "animations": [{"key": f"{base}_{kind}_{d}", "name": f"{kind}_{d}", "frames": [r * 2, r * 2 + 1], "frame_rate": 6, "repeat": 0} for d, r in anims],
                 "frame_names": {f"{d}_{i}": r * 2 + i for d, r in anims for i in (0, 1)},
                 "origin": [0.5, 1.0], "body": body, "display": {"w": 24, "h": 36}, "note": note + (" 暗面版 ×0.78 压暗。" if dk else "")}
            if dk: e["dark_of"] = f"spr_{who}_c_{kind}"
            put(e)
    sheet("theo", "photo", [("left", 1), ("right", 2), ("up", 3)], (2, 4), "举相机拍照：每向 2 帧（0 举起、1 按下快门）。行 = down/left/right/up；down 行（第 0 行）只在贴图里，没注册动画（朝下用 spr_theo_c 里原有的 photo_down，key 不能重名），需要时可用帧名 down_0 / down_1。动画 repeat 0，播完停在按下帧。")
    sheet("felix", "aim", [(d, i) for i, d in enumerate(DIRS)], (2, 4), "拉弹弓瞄准：每向 2 帧（0 半拉、1 拉满贴脸眯眼）。行 = down/left/right/up。repeat 0，播完停在拉满帧。")
    for who in ("theo", "june", "felix"):
        sheet(who, "startle", [("left", 0), ("right", 1)], (2, 2), "回头 / 吓一跳：朝左、朝右各 2 帧（0 猛回头睁大眼、1 吓得后跳双手上抬）。行 = left/right。repeat 0。")
    for nm, layer in (("closed", "real"), ("open", "real"), ("closed", "dark"), ("open", "dark")):
        suf = "" if layer == "real" else "_dark"; key = f"st_hide_school_locker_{nm}{suf}"
        e = {"key": key, "type": "image", "file": f"states/{key}.png", "width": 64, "height": 128, "layer": layer,
             "display": {"w": 16, "h": 32}, "origin": [0.5, 0.75],
             "note": "学校储物柜状态图（预告片用），一格宽两格高；origin 同 spr_locker_hide：对准 hide_school_locker_N 的物件点（格中心）。" + ("柜门开着，里面空，能藏人。" if nm == "open" else "柜门关着。") + ("暗面：冷青灰，爬灰藤。" if layer == "dark" else "")}
        if layer == "dark": e["dark_of"] = f"st_hide_school_locker_{nm}"
        put(e)
    p.write_text(json.dumps(m, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

if __name__ == "__main__":
    for w, kd, r in (("theo", "photo", 4), ("felix", "aim", 4), ("theo", "startle", 2), ("june", "startle", 2), ("felix", "startle", 2)): char(w, kd, r)
    locker(); manifest(); print("ok")
