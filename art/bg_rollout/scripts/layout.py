"""通用布局参考图：从 Tiled 地图导出（每格 64 px）。
输出 art/bg_rollout/work/<map>_mock.png（色块构图参考，不含文字）、<map>_zones.png（红=碰撞 绿=可走 黄=门/出口）。
用法：python layout.py <map_id 如 backroom>
"""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[3]
T = 64
name = sys.argv[1]
m = json.loads((ROOT / f"src/data/maps/ch1/map_{name}.json").read_text(encoding="utf-8"))
man = json.loads((ROOT / "public/assets/manifest.json").read_text(encoding="utf-8"))
fn = {a["key"]: {v: k for k, v in a.get("frame_names", {}).items()} for a in man["assets"]}
ts = sorted((t["firstgid"], t["name"]) for t in m["tilesets"])
W, H = m["width"], m["height"]
L = {l["name"]: l for l in m["layers"]}


def nm(g):
    if not g:
        return ""
    for fg, n in reversed(ts):
        if g >= fg:
            return fn.get(n, {}).get(g - fg, str(g - fg))
    return ""


def cell(layer, x, y):
    return nm(L[layer]["data"][y * W + x])


GROUND = [  # (前缀, 颜色)
    ("wall_top", (38, 32, 36)), ("wall_face", (122, 90, 62)), ("wall_face_school", (150, 140, 110)),
    ("wall_face_base", (196, 178, 140)),
    ("floor_a", (150, 112, 74)), ("floor_b", (128, 130, 120)), ("rug", (130, 50, 48)),
    ("doorframe", (28, 22, 20)), ("door_", (28, 22, 20)),
    ("grass", (92, 96, 62)), ("dirt", (120, 96, 66)), ("asphalt", (58, 56, 58)),
    ("sidewalk", (168, 160, 150)), ("brick", (140, 74, 54)), ("roof", (66, 60, 62)),
    ("foundation", (110, 104, 98)), ("siding_cream", (196, 178, 140)), ("siding_red", (150, 62, 56)),
    ("window", (50, 70, 90)),
]
DECO = [
    ("forest", (30, 50, 38)), ("pine", (34, 56, 40)), ("arcade", (70, 60, 130)), ("pool_table", (40, 110, 70)),
    ("clue_board", (190, 150, 100)), ("crate", (170, 130, 80)), ("chair", (120, 70, 50)),
    ("shelf", (96, 66, 44)), ("counter", (190, 160, 120)),
    ("table", (150, 110, 70)), ("bed", (110, 120, 160)), ("sofa", (120, 80, 90)),
    ("darkroom", (120, 40, 40)), ("school_desk", (170, 140, 100)), ("locker", (70, 100, 120)),
    ("blackboard", (30, 60, 50)), ("caution", (220, 190, 40)), ("chain_fence", (150, 150, 155)), ("brick_x", (0,0,0)),
    ("picket", (230, 225, 215)), ("black_sedan", (30, 30, 36)), ("white_van", (225, 225, 230)),
    ("garage", (150, 150, 150)), ("clothesline", (200, 200, 190)), ("bush", (50, 82, 52)),
    ("guard_booth", (130, 110, 70)), ("cabin", (96, 66, 44)), ("pump_house", (120, 120, 126)),
    ("water_tower", (110, 90, 70)), ("dock", (90, 90, 96)), ("broken_lamp", (60, 60, 64)),
]


def col(table, n, default):
    for p, c in table:
        if n.startswith(p):
            return c
    return default


img = Image.new("RGB", (W * T, H * T))
zn = Image.new("RGB", (W * T, H * T))
d, dz = ImageDraw.Draw(img), ImageDraw.Draw(zn)
for y in range(H):
    for x in range(W):
        g = cell("real_ground", x, y)
        b = [x * T, y * T, x * T + T - 1, y * T + T - 1]
        fc = col(GROUND, g, (90, 90, 90))
        if name == "gray_house" and g.startswith("floor_b"):
            fc = (96, 98, 104) if x >= 31 else (196, 206, 176)  # 车库：深灰混凝土；厨房：浅绿瓷砖
        d.rectangle(b, fill=fc)
        if g.startswith("window"):
            d.rectangle([b[0] + 8, b[1] + 8, b[2] - 8, b[3] - 8], fill=(40, 60, 80), outline=(220, 210, 190), width=3)
        isdoor = g.startswith("door")
        if isdoor:
            d.rectangle(b, fill=(24, 20, 20), outline=(70, 50, 40), width=4)
        coll = bool(L["real_collision"]["data"][y * W + x])
        dz.rectangle(b, fill=(230, 200, 40) if isdoor else ((200, 40, 40) if coll else (40, 160, 60)))
for y in range(H):
    for x in range(W):
        n = cell("real_deco", x, y)
        if not n:
            continue
        c = col(DECO, n, (140, 140, 140))
        b = [x * T, y * T, x * T + T - 1, y * T + T - 1]
        if n.startswith("hanging"):
            continue
        if n.startswith(("forest", "pine")):
            d.rectangle(b, fill=c)
        elif n.startswith("chain_fence"):
            for k in range(0, T, 16):
                d.line([b[0] + k, b[1], b[0] + k + 16, b[3]], fill=(190, 190, 195), width=2)
                d.line([b[0] + k + 16, b[1], b[0] + k, b[3]], fill=(190, 190, 195), width=2)
            d.line([b[0], b[1] + 6, b[2], b[1] + 6], fill=(120, 120, 125), width=4)
        elif n.startswith("bush"):
            d.ellipse([b[0] + 4, b[1] + 8, b[2] - 4, b[3] - 4], fill=(50, 84, 54), outline=(20, 40, 24), width=3)
        elif n.startswith("locker"):
            d.rectangle([b[0] + 8, b[1] + 2, b[2] - 8, b[3] - 2], fill=(70, 110, 130), outline=(20, 30, 40), width=3)
        elif n.startswith("school_desk"):
            d.rectangle([b[0] + 8, b[1] + 12, b[2] - 8, b[3] - 14], fill=(176, 142, 96), outline=(60, 40, 24), width=3)
        elif n.startswith("bed"):
            d.rectangle(b, fill=(60, 80, 140), outline=(15, 15, 15), width=2)
            if n.endswith("0_0"):
                d.rectangle([b[0] + 8, b[1] + 8, b[2] - 8, b[1] + 30], fill=(235, 235, 225))
        elif n.startswith("sofa"):
            d.rectangle(b, fill=(150, 70, 100), outline=(15, 15, 15), width=2)
            d.line([b[0] + 32, b[1] + 6, b[0] + 32, b[3] - 6], fill=(100, 40, 70), width=3)
        else:
            d.rectangle([b[0] + 2, b[1] + 2, b[2] - 2, b[3] - 2], fill=c, outline=(15, 15, 15), width=2)

if name == "gray_house":   # 厨房和车库画得更像成品，避免模型把房间用途画反
    # 厨房台面 (22-26, 10)：水槽、灶台
    d.rectangle([22*T + 4, 10 * T + 6, 27 * T - 4, 11 * T - 6], fill=(236, 236, 230), outline=(60, 60, 60), width=4)
    d.ellipse([23 * T + 12, 10 * T + 14, 24 * T - 12, 10 * T + 46], fill=(120, 150, 175), outline=(30, 30, 40), width=3)
    for cx in (25 * T + 18, 25 * T + 46):
        for cy in (10 * T + 22, 10 * T + 42):
            d.ellipse([cx - 8, cy - 8, cx + 8, cy + 8], fill=(20, 20, 20))
    # 餐桌 (27-28, 13-14) 加四把椅子
    d.rectangle([27 * T + 4, 13 * T + 4, 29 * T - 4, 15 * T - 4], fill=(150, 100, 60), outline=(40, 24, 12), width=4)
    for (cx, cy) in [(27 * T + 32, 13 * T - 14), (28 * T + 32, 13 * T - 14), (27 * T + 32, 15 * T + 14), (28 * T + 32, 15 * T + 14)]:
        d.rectangle([cx - 14, cy - 12, cx + 14, cy + 12], fill=(110, 70, 40), outline=(30, 20, 10), width=3)
    # 车库：卷帘门 (33-36, 17)
    for xx in range(33, 37):
        d.rectangle([xx * T + 2, 17 * T + 2, xx * T + T - 3, 17 * T + T - 3], fill=(200, 200, 205), outline=(40, 40, 44), width=3)
        for k in range(1, 5):
            d.line([xx * T + 4, 17 * T + k * 12, xx * T + T - 5, 17 * T + k * 12], fill=(120, 120, 128), width=3)
    # 暗房工作台 (36-37, 9-10)：放大机、托盘
    d.rectangle([36 * T + 4, 9 * T + 4, 38 * T - 4, 11 * T - 4], fill=(110, 78, 50), outline=(30, 20, 10), width=4)
    d.rectangle([36 * T + 12, 9 * T + 8, 36 * T + 44, 9 * T + 56], fill=(60, 60, 66), outline=(10, 10, 10), width=3)
    for k in range(3):
        d.rectangle([37 * T + 6 + k * 0, 10 * T + 8 + k * 16, 37 * T + 52, 10 * T + 20 + k * 16], fill=(90, 130, 140), outline=(10, 10, 10), width=2)

if name == "school":   # 体育馆：木地板、场地线、两端篮球架；松树画成树冠
    gx = [(x, y) for y in range(H) for x in range(W) if cell("real_ground", x, y).startswith("floor_b") and 30 <= x <= 45 and 17 <= y <= 27]
    x0, x1 = min(x for x, y in gx), max(x for x, y in gx) + 1
    y0, y1 = min(y for x, y in gx), max(y for x, y in gx) + 1
    d.rectangle([x0 * T, y0 * T, x1 * T - 1, y1 * T - 1], fill=(206, 160, 100))
    for k in range(0, (x1 - x0) * T, 24):
        d.line([x0 * T + k, y0 * T, x0 * T + k, y1 * T - 1], fill=(190, 142, 84), width=2)
    cx0, cx1, cy0, cy1 = x0 * T + 40, x1 * T - 40, y0 * T + 40, y1 * T - 40
    d.rectangle([cx0, cy0, cx1, cy1], outline=(245, 245, 235), width=6)
    mx = (cx0 + cx1) // 2
    d.line([mx, cy0, mx, cy1], fill=(245, 245, 235), width=6)
    d.ellipse([mx - 70, (cy0 + cy1) // 2 - 70, mx + 70, (cy0 + cy1) // 2 + 70], outline=(245, 245, 235), width=6)
    for hx in (cx0 - 26, cx1 + 8):
        d.rectangle([hx, (cy0 + cy1) // 2 - 36, hx + 18, (cy0 + cy1) // 2 + 36], fill=(235, 235, 235), outline=(40, 40, 40), width=3)
        d.ellipse([hx + (18 if hx < mx else -22), (cy0 + cy1) // 2 - 12, hx + (40 if hx < mx else 0), (cy0 + cy1) // 2 + 12], outline=(230, 90, 30), width=5)
    d.rectangle([x0 * T, (y0 - 1) * T, x1 * T - 1, y0 * T - 1], fill=(150, 100, 60))   # 北墙上折起的看台
    for k in range(1, 4):
        d.line([x0 * T, (y0 - 1) * T + k * 16, x1 * T - 1, (y0 - 1) * T + k * 16], fill=(100, 64, 36), width=3)
    for y in range(H):
        for x in range(W):
            if cell("real_deco", x, y).startswith("pine_top"):
                d.ellipse([x * T - 30, y * T - 50, x * T + T + 30, y * T + T + 40], fill=(34, 62, 40), outline=(14, 30, 18), width=4)

if name == "northridge_outskirts":   # 岗亭画成小屋：灰屋顶、窗、门
    d.rectangle([25 * T + 2, 19 * T + 2, 28 * T - 3, 21 * T - 3], fill=(176, 146, 100), outline=(30, 20, 10), width=5)
    d.rectangle([25 * T + 8, 19 * T + 8, 28 * T - 9, 20 * T + 14], fill=(110, 112, 118), outline=(30, 30, 34), width=3)
    d.rectangle([25 * T + 20, 20 * T + 28, 25 * T + 80, 21 * T - 14], fill=(70, 100, 130), outline=(20, 20, 20), width=3)
    d.rectangle([27 * T + 8, 20 * T + 22, 27 * T + 52, 21 * T - 3], fill=(40, 30, 24), outline=(20, 14, 10), width=3)
for o in L["triggers"]["objects"]:
    if o["type"] == "exit":
        x0, y0 = o["x"] / 16 * T, o["y"] / 16 * T
        dz.rectangle([x0, y0, x0 + o["width"] / 16 * T - 1, y0 + o["height"] / 16 * T - 1], fill=(230, 200, 40))
out = ROOT / "art/bg_rollout/work"
out.mkdir(parents=True, exist_ok=True)
img.save(out / f"{name}_mock.png")
zn.save(out / f"{name}_zones.png")
print(name, img.size)
