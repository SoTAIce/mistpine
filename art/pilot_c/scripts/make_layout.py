"""从 Tiled 地图导出布局参考图（V3 网格 24）。

输出到 art/pilot_c/work/：
  <map>_layout_mock.png   色块草图，配色接近 C1，给 img-gen 当构图参考
  <map>_layout_zones.png  纯分区图：红=碰撞，绿=可走，黄=门/出口，用来叠加检查
用法：python art/pilot_c/scripts/make_layout.py [map_id]
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[3]
import os
G = 24
HD = os.environ.get("HD") == "1"  # 高清版（GDD #55）：不画路灯（后贴道具）、不画中线（后画），按 24/格 画完再最近邻放大到 64/格

MAP = sys.argv[1] if len(sys.argv) > 1 else "map_main_street"
m = json.loads((ROOT / f"src/data/maps/ch1/{MAP}.json").read_text(encoding="utf-8"))
man = json.loads((ROOT / "public/assets/manifest.json").read_text(encoding="utf-8"))
fn = {a["key"]: {v: k for k, v in a.get("frame_names", {}).items()} for a in man["assets"]}
ts = sorted((t["firstgid"], t["name"]) for t in m["tilesets"])
W, H = m["width"], m["height"]
L = {l["name"]: l for l in m["layers"]}
SRC = m["tilewidth"]


def name(g):
    if not g:
        return ""
    for fg, n in reversed(ts):
        if g >= fg:
            return fn.get(n, {}).get(g - fg, str(g - fg))
    return ""


def cell(layer, x, y):
    return name(L[layer]["data"][y * W + x])


GROUND = {
    "grass_a": (92, 96, 62), "grass_leaves_a": (110, 92, 55), "dirt_a": (120, 96, 66),
    "asphalt_a": (58, 56, 58), "asphalt_line_h": (58, 56, 58),
    "sidewalk_a": (168, 160, 150), "curb_top": (120, 114, 108),
    "siding_cream": (196, 178, 140), "siding_teal": (70, 118, 116), "siding_red": (150, 62, 56),
    "brick": (140, 74, 54), "roof": (66, 60, 62), "roof_eave": (96, 86, 82),
    "window": (40, 50, 64), "window_lit": (40, 50, 64), "door_top": (96, 64, 44), "door_bottom": (96, 64, 44),
}

mock = Image.new("RGB", (W * G, H * G), (0, 0, 0))
zones = Image.new("RGB", (W * G, H * G), (0, 0, 0))
dm, dz = ImageDraw.Draw(mock), ImageDraw.Draw(zones)

for y in range(H):
    for x in range(W):
        g = cell("real_ground", x, y)
        d = cell("real_deco", x, y)
        col = bool(L["real_collision"]["data"][y * W + x])
        box = [x * G, y * G, x * G + G - 1, y * G + G - 1]
        c = GROUND.get(g, (90, 90, 90))
        if d.startswith(("forest", "pine")):
            c = (34, 52, 40)
        dm.rectangle(box, fill=c)
        if g == "asphalt_line_h" and x % 2 == 0 and not HD:
            dm.rectangle([x * G + 2, y * G + G // 2 - 2, x * G + G - 3, y * G + G // 2 + 1], fill=(200, 180, 90))
        if g.startswith("window"):
            dm.rectangle([x * G + 3, y * G + 3, x * G + G - 4, y * G + G - 4], fill=(30, 40, 56), outline=(220, 210, 190))
        dz.rectangle(box, fill=(200, 40, 40) if col else (40, 160, 60))

# 门 / 出口（不画门板，只画门框位置）
for o in next(l for l in m["layers"] if l["name"] == "triggers")["objects"]:
    if o["type"] == "exit":
        x0, y0 = o["x"] / SRC * G, o["y"] / SRC * G
        x1, y1 = x0 + o["width"] / SRC * G - 1, y0 + o["height"] / SRC * G - 1
        dz.rectangle([x0, y0, x1, y1], fill=(230, 200, 40))
for y in range(H):
    for x in range(W):
        if cell("real_ground", x, y) in ("door_top", "door_bottom"):
            dm.rectangle([x * G, y * G, x * G + G - 1, y * G + G - 1], fill=(24, 20, 20), outline=(150, 110, 70), width=3)
            dz.rectangle([x * G, y * G, x * G + G - 1, y * G + G - 1], fill=(230, 200, 40))

# 装饰物：路灯、电话亭、旗杆、长椅、邮筒、招牌
for y in range(H):
    for x in range(W):
        d = cell("real_deco", x, y)
        px, py = x * G, y * G
        if d.startswith("street_lamp") and HD:
            continue
        if d.startswith("street_lamp"):
            dm.rectangle([px + 10, py, px + 13, py + G], fill=(30, 30, 34))
            if d == "street_lamp_0_0":
                dm.rectangle([px + 6, py, px + 17, py + 8], fill=(230, 200, 120))
        elif d.startswith("phone_booth"):
            dm.rectangle([px + 2, py, px + G - 3, py + G - 1], fill=(170, 60, 50), outline=(30, 30, 30))
        elif d.startswith("flagpole"):
            dm.rectangle([px + 11, py, px + 12, py + G], fill=(200, 200, 200))
        elif y >= 13 and not d.startswith(("forest", "pine")) or (y >= 13 and y < H - 1):
            continue  # 南侧草地上的树、长椅、邮筒不画进构图参考，之后按碰撞格单独贴道具
        elif d.startswith("bench"):
            dm.rectangle([px, py + 8, px + G - 1, py + 18], fill=(110, 72, 44))
        elif d == "mailbox":
            dm.rectangle([px + 5, py + 4, px + 18, py + 22], fill=(50, 70, 130))
        elif d.startswith(("sign_", "window_")):
            dm.rectangle([px + 1, py + 2, px + G - 2, py + G - 3], fill=(60, 50, 44), outline=(210, 200, 170))
        elif d.startswith(("forest", "pine")) and cell("real_ground", x, y) in ("grass_a", "grass_leaves_a"):
            dm.ellipse([px - 4, py - 10, px + G + 3, py + G], fill=(40, 62, 46))

out = ROOT / "art/pilot_c/work"
out.mkdir(parents=True, exist_ok=True)
if HD:
    big = (W * 64, H * 64)
    mock.resize(big, Image.NEAREST).save(out / f"{MAP}_layout_mock_hd.png")
    zones.resize(big, Image.NEAREST).save(out / f"{MAP}_layout_zones_hd.png")
else:
    mock.save(out / f"{MAP}_layout_mock.png")
    zones.save(out / f"{MAP}_layout_zones.png")
print(mock.size, out)
