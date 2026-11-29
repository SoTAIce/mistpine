"""瓦片集：通用现实瓦片 + 同序号的暗面版，以及暗面专属装饰。

规则：现实表和暗面表帧号一一对应（Tiled 里同一张地图换一张图集即可切层）。
暗面版 = 手工负片映射 + 颗粒，个别瓦片（窗户 → 黑镜子、门洞 → 虚空）单独重画。
"""
from __future__ import annotations

import math
import zlib
import random

from PIL import Image

from pixlib import (REAL as R, DARK as D, ENV_DARK_MAP, SheetBuilder, hex2rgb, remap_image,
                    grain, image_entry, Fig)

T = 16


class Tile:
    def __init__(self, w=T, h=T, fill=None):
        self.img = Image.new("RGBA", (w, h), (0, 0, 0, 0) if fill is None else (*hex2rgb(fill), 255))
        self.px = self.img.load()
        self.w, self.h = w, h

    def p(self, x, y, c, a=255):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[x, y] = (*hex2rgb(c), a)

    def rect(self, x0, y0, x1, y1, c, a=255):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.p(x, y, c, a)

    def speck(self, rnd, c, n, region=None):
        x0, y0, x1, y1 = region or (0, 0, self.w - 1, self.h - 1)
        for _ in range(n):
            self.p(rnd.randint(x0, x1), rnd.randint(y0, y1), c)


# ---------------------------------------------------------------- 地面
def grass(seed, leaves=0):
    rnd = random.Random(seed)
    t = Tile(fill=R["olive"])
    t.speck(rnd, R["pine"], 14)
    for _ in range(6):  # 草簇：一个亮点 + 下方暗点
        x, y = rnd.randrange(16), rnd.randrange(15)
        t.p(x, y, R["moss"]); t.p(x, y + 1, R["pine"])
    for _ in range(leaves):
        x, y = rnd.randrange(15), rnd.randrange(15)
        c = rnd.choice((R["orange"], R["amber"], R["red"], R["mustard"]))
        t.p(x, y, c); t.p(x + 1, y, c); t.p(x, y + 1, R["maroon"] if c == R["red"] else R["red"])
    return t.img


def leaf_pile(seed):
    rnd = random.Random(seed)
    t = Tile()
    t.img = grass(seed + 99, 2)
    t.px = t.img.load()
    for _ in range(70):
        a = rnd.random() * math.tau
        r = rnd.random() ** 0.6 * 6.5
        x, y = int(8 + math.cos(a) * r), int(9 + math.sin(a) * r * 0.75)
        t.p(x, y, rnd.choice((R["orange"], R["amber"], R["red"], R["mustard"], R["orange"])))
    for _ in range(10):
        a = rnd.random() * math.tau
        x, y = int(8 + math.cos(a) * 6), int(9 + math.sin(a) * 4.5)
        t.p(x, y + 1, R["maroon"])
    return t.img


def dirt(seed):
    rnd = random.Random(seed)
    t = Tile(fill=R["brown"])
    t.speck(rnd, R["brown_dk"], 18)
    t.speck(rnd, R["tan"], 8)
    for _ in range(2):  # 小石子
        x, y = rnd.randrange(1, 14), rnd.randrange(1, 14)
        t.p(x, y, R["fog"]); t.p(x + 1, y, R["slate"]); t.p(x, y + 1, R["brown_dk"])
    return t.img


def grass_dirt_edge(side, seed):
    """草地压在土路上的边：side 指草在哪一边。"""
    rnd = random.Random(seed)
    g, d = grass(seed), dirt(seed + 5)
    out = d.copy()
    gp, op = g.load(), out.load()
    for y in range(T):
        for x in range(T):
            depth = {"top": y, "bottom": 15 - y, "left": x, "right": 15 - x}[side]
            jag = 5 + rnd.choice((0, 0, 1, -1))
            if depth < jag:
                op[x, y] = gp[x, y]
            elif depth == jag:
                op[x, y] = (*hex2rgb(R["brown_dk"]), 255)
    return out


def sidewalk(seed, crack=False):
    rnd = random.Random(seed)
    t = Tile(fill=R["fog"])
    t.speck(rnd, R["slate"], 10)
    t.speck(rnd, R["cream"], 4)
    t.rect(0, 15, 15, 15, R["slate"]); t.rect(15, 0, 15, 15, R["slate"])
    t.rect(0, 0, 15, 0, R["white"] if False else R["cream"])
    if crack:
        x = 4
        for y in range(3, 13):
            x += rnd.choice((-1, 0, 1))
            t.p(x, y, R["slate"])
    return t.img


def asphalt(seed, line=None):
    rnd = random.Random(seed)
    t = Tile(fill=R["asphalt"])
    t.speck(rnd, R["slate"], 12)
    t.speck(rnd, R["umber"], 10)
    if line == "h":
        t.rect(2, 7, 11, 8, R["mustard"])
    if line == "v":
        t.rect(7, 2, 8, 11, R["mustard"])
    return t.img


def curb(seed):
    top = sidewalk(seed).crop((0, 0, 16, 9))
    t = Tile()
    t.img = asphalt(seed + 1)
    t.px = t.img.load()
    t.img.paste(top, (0, 0))
    t.rect(0, 9, 15, 9, R["cream"]); t.rect(0, 10, 15, 11, R["slate"]); t.rect(0, 12, 15, 12, R["umber"])
    return t.img


# ---------------------------------------------------------------- 房屋外墙
def siding(base, line, hl, seed):
    rnd = random.Random(seed)
    t = Tile(fill=base)
    for y in (3, 7, 11, 15):
        t.rect(0, y, 15, y, line)
        t.rect(0, y - 3, 15, y - 3, hl) if y - 3 >= 0 and rnd.random() < 0.0 else None
    for y in (0, 4, 8, 12):
        t.rect(0, y, 15, y, hl)
    t.speck(rnd, line, 4)
    return t.img


def brick(seed):
    rnd = random.Random(seed)
    t = Tile(fill=R["red"])
    for row in range(4):
        y = row * 4
        t.rect(0, y + 3, 15, y + 3, R["slate"])
        off = 0 if row % 2 == 0 else 4
        for x in range(off, 16, 8):
            t.rect(x, y, x, y + 2, R["slate"])
        t.rect(0, y, 15, y, R["orange"]) if rnd.random() < 0 else None
    for _ in range(6):
        x, y = rnd.randrange(16), rnd.randrange(16)
        if t.px[x, y][:3] == hex2rgb(R["red"]):
            t.p(x, y, rnd.choice((R["maroon"], R["orange"])))
    return t.img


def window(lit=False):
    t = Tile()
    t.img = siding(R["cream"], R["skin_lt"], R["white"], 3)
    t.px = t.img.load()
    t.rect(2, 1, 13, 13, R["brown_dk"])
    glass = R["amber"] if lit else R["denim"]
    glass2 = R["yellow"] if lit else R["sky"]
    t.rect(3, 2, 12, 12, glass)
    t.rect(7, 2, 8, 12, R["brown_dk"]); t.rect(3, 7, 12, 7, R["brown_dk"])
    if not lit:
        for i in range(3):
            t.p(4 + i, 5 - i, glass2); t.p(9 + i, 11 - i, glass2)
    else:
        t.rect(3, 2, 6, 6, glass2); t.p(9, 3, glass2)
    t.rect(1, 13, 14, 14, R["white"]); t.rect(1, 15, 14, 15, R["skin_lt"])
    return t.img


def door(part):
    t = Tile()
    t.img = siding(R["cream"], R["skin_lt"], R["white"], 4)
    t.px = t.img.load()
    if part == "top":
        t.rect(2, 1, 13, 15, R["brown_dk"])
        t.rect(3, 2, 12, 15, R["brown"])
        t.rect(5, 4, 10, 9, R["brown_dk"]); t.rect(6, 5, 9, 8, R["tan"])
        t.rect(5, 12, 10, 15, R["brown_dk"])
    else:
        t.rect(2, 0, 13, 15, R["brown_dk"])
        t.rect(3, 0, 12, 13, R["brown"])
        t.rect(5, 0, 10, 4, R["brown_dk"]); t.rect(6, 0, 9, 3, R["tan"])
        t.rect(5, 7, 10, 11, R["brown_dk"]); t.rect(6, 7, 9, 10, R["tan"])
        t.p(11, 4, R["amber"]); t.p(11, 5, R["mustard"])
        t.rect(1, 14, 14, 15, R["slate"])
    return t.img


def roof(kind, seed):
    rnd = random.Random(seed)
    t = Tile(fill=R["umber"])
    for row in range(4):
        y = row * 4
        t.rect(0, y + 3, 15, y + 3, R["ink"])
        off = 0 if row % 2 == 0 else 3
        for x in range(off, 16, 6):
            t.rect(x, y, x, y + 2, R["ink"])
        t.rect(0, y, 15, y, R["brown_dk"])
    t.speck(rnd, R["maroon"], 5)
    if kind == "eave":
        t.rect(0, 12, 15, 13, R["cream"]); t.rect(0, 14, 15, 15, R["ink"])
    if kind == "ridge":
        t.rect(0, 0, 15, 2, R["brown_dk"]); t.rect(0, 3, 15, 3, R["ink"])
    return t.img


def foundation(seed):
    rnd = random.Random(seed)
    t = Tile()
    t.img = siding(R["cream"], R["skin_lt"], R["white"], seed)
    t.px = t.img.load()
    t.rect(0, 10, 15, 15, R["slate"]); t.rect(0, 10, 15, 10, R["fog"])
    t.speck(rnd, R["asphalt"], 6, (0, 11, 15, 15))
    return t.img


# ---------------------------------------------------------------- 室内
def floor(seed):
    rnd = random.Random(seed)
    t = Tile(fill=R["tan"])
    for x in (0, 4, 8, 12):
        t.rect(x + 3, 0, x + 3, 15, R["brown"])
        j = rnd.randrange(16)
        t.rect(x, j, x + 2, j, R["brown"])
    t.speck(rnd, R["skin_md"], 8)
    return t.img


def rug(part, seed):
    t = Tile(fill=R["red"])
    for y in range(16):
        for x in range(16):
            if (x + y) % 6 == 0 or (x - y) % 6 == 0:
                t.p(x, y, R["maroon"])
    if part == "center":
        t.p(7, 7, R["mustard"]); t.p(8, 8, R["mustard"]); t.p(7, 8, R["amber"]); t.p(8, 7, R["amber"])
    if part == "edge":
        t.rect(0, 0, 15, 1, R["mustard"]); t.rect(0, 2, 15, 2, R["maroon"])
        for x in range(0, 16, 2):
            t.p(x, 15, R["cream"]); t.p(x, 14, R["cream"])
    return t.img


def wallpaper(kind):
    t = Tile(fill=R["cream"])
    if kind == "stripe":
        for x in (2, 3, 10, 11):
            t.rect(x, 0, x, 15, R["yellow"])
        t.rect(6, 0, 6, 15, R["skin_lt"]); t.rect(14, 0, 14, 15, R["skin_lt"])
    else:
        for (x, y) in ((3, 3), (11, 7), (3, 11), (11, 15 - 16 + 16)):
            t.p(x, y % 16, R["olive"]); t.p(x + 1, y % 16, R["moss"]); t.p(x, (y + 1) % 16, R["moss"])
            t.p(x - 1, y % 16, R["orange"])
    return t.img


def baseboard():
    t = Tile()
    t.img = wallpaper("stripe")
    t.px = t.img.load()
    t.rect(0, 11, 15, 11, R["tan"]); t.rect(0, 12, 15, 14, R["brown"]); t.rect(0, 15, 15, 15, R["brown_dk"])
    return t.img


def door_frame(part, open_=False, void=False):
    """门框：closed = 门板；open = 门洞里看见地板；void = 暗面里只剩门框的虚空。"""
    t = Tile()
    t.img = wallpaper("stripe") if part == "top" else baseboard()
    t.px = t.img.load()
    y0 = 2 if part == "top" else 0
    t.rect(1, y0, 14, 15, R["brown_dk"])
    if part == "top":
        t.rect(1, y0, 14, y0 + 1, R["tan"])
    inner = (3, y0 + (2 if part == "top" else 0), 12, 15)
    if void:
        t.rect(*inner, R["white"])  # 映射后变成暗面最暗色
    elif open_:
        t.rect(*inner, R["umber"])
        if part == "bottom":
            t.rect(3, 9, 12, 15, R["brown"]); t.rect(3, 9, 12, 9, R["brown_dk"])
    else:
        t.rect(*inner, R["brown"])
        t.rect(5, inner[1] + 2, 10, inner[1] + 6, R["tan"]) if part == "top" else t.p(11, 4, R["amber"])
    return t.img


# ---------------------------------------------------------------- 暗面重画的瓦片
def black_mirror(lit):
    """暗面的窗户：黑镜子（发亮的窗户在暗面里是白洞）。"""
    base = remap_image(window(lit), ENV_DARK_MAP)
    px = base.load()
    for y in range(2, 13):
        for x in range(3, 13):
            if 7 <= x <= 8 or y == 7:
                continue
            px[x, y] = (*hex2rgb(D["hole"] if lit else D["void"]), 255)
    if not lit:
        for i in range(4):  # 一道冷光反射
            px[4 + i, 6 - i] = (*hex2rgb(D["slate"]), 255)
        px[10, 10] = (*hex2rgb(D["slate_dk"]), 255)
    else:
        for (x, y) in ((3, 2), (12, 2), (3, 12), (12, 12)):
            px[x, y] = (*hex2rgb(D["ghost"]), 255)
    return base


# ---------------------------------------------------------------- 集合
GROUND = [
    ("grass_a", lambda: grass(1)), ("grass_b", lambda: grass(2)), ("grass_c", lambda: grass(3)),
    ("grass_leaves_a", lambda: grass(4, 5)), ("grass_leaves_b", lambda: grass(5, 9)),
    ("leaf_pile", lambda: leaf_pile(6)), ("dirt_a", lambda: dirt(7)), ("dirt_b", lambda: dirt(8)),
    ("dirt_edge_grass_top", lambda: grass_dirt_edge("top", 9)),
    ("dirt_edge_grass_bottom", lambda: grass_dirt_edge("bottom", 10)),
    ("dirt_edge_grass_left", lambda: grass_dirt_edge("left", 11)),
    ("dirt_edge_grass_right", lambda: grass_dirt_edge("right", 12)),
    ("sidewalk_a", lambda: sidewalk(13)), ("sidewalk_crack", lambda: sidewalk(14, True)),
    ("asphalt_a", lambda: asphalt(15)), ("asphalt_b", lambda: asphalt(16)),
    ("asphalt_line_h", lambda: asphalt(17, "h")), ("asphalt_line_v", lambda: asphalt(18, "v")),
    ("curb_top", lambda: curb(19)),
]
HOUSE = [
    ("siding_cream", lambda: siding(R["cream"], R["skin_lt"], R["white"], 1)),
    ("siding_red", lambda: siding(R["red"], R["maroon"], R["orange"], 2)),
    ("siding_teal", lambda: siding(R["slate"], R["asphalt"], R["fog"], 3)),
    ("brick", lambda: brick(4)), ("window", lambda: window(False)), ("window_lit", lambda: window(True)),
    ("door_top", lambda: door("top")), ("door_bottom", lambda: door("bottom")),
    ("roof", lambda: roof("fill", 5)), ("roof_eave", lambda: roof("eave", 6)),
    ("roof_ridge", lambda: roof("ridge", 7)), ("foundation", lambda: foundation(8)),
]
INTERIOR = [
    ("floor_a", lambda: floor(1)), ("floor_b", lambda: floor(2)),
    ("rug_center", lambda: rug("center", 3)), ("rug_edge", lambda: rug("edge", 4)),
    ("wallpaper_stripe", lambda: wallpaper("stripe")), ("wallpaper_floral", lambda: wallpaper("floral")),
    ("wall_baseboard", baseboard),
    ("doorframe_closed_top", lambda: door_frame("top")),
    ("doorframe_closed_bottom", lambda: door_frame("bottom")),
    ("doorframe_open_top", lambda: door_frame("top", open_=True)),
    ("doorframe_open_bottom", lambda: door_frame("bottom", open_=True)),
]
# 暗面里单独重画的格子：名字 → 函数（返回暗面版图像）
DARK_OVERRIDE = {
    "window": lambda: black_mirror(False),
    "window_lit": lambda: black_mirror(True),
    "doorframe_open_top": lambda: remap_image(door_frame("top", void=True), ENV_DARK_MAP),
    "doorframe_open_bottom": lambda: remap_image(door_frame("bottom", void=True), ENV_DARK_MAP),
}
# 落叶在暗面里变成灰絮：在负片表上覆盖
LEAF_TO_ASH = dict(ENV_DARK_MAP)
LEAF_TO_ASH.update({R["orange"]: D["ash_lt"], R["amber"]: D["ash"], R["red"]: D["ash"],
                    R["mustard"]: D["pale"], R["maroon"]: D["gray_lt"]})


def tileset(key, items, leaf_ash=False):
    real = SheetBuilder(key, T, T, "real")
    dark = SheetBuilder(key + "_dark", T, T, "dark")
    for i, (name, fn) in enumerate(items):
        img = fn()
        real.add(img, name)
        if name in DARK_OVERRIDE:
            dimg = DARK_OVERRIDE[name]()
        else:
            dimg = remap_image(img, LEAF_TO_ASH if leaf_ash else ENV_DARK_MAP)
        dark.add(grain(dimg, seed=zlib.crc32(key.encode()) % 1000 + i), name)
    ts = {"tile_width": T, "tile_height": T, "margin": 0, "spacing": 0, "columns": 8}
    return [real.write("tiles", tileset=ts), dark.write("tiles", tileset=ts, dark_of=key)]


# ---------------------------------------------------------------- 雾
def periodic_noise(size, cell, seed):
    rnd = random.Random(seed)
    n = size // cell
    grid = [[rnd.random() for _ in range(n)] for _ in range(n)]

    def at(x, y):
        gx, gy = x / cell, y / cell
        x0, y0 = int(gx) % n, int(gy) % n
        x1, y1 = (x0 + 1) % n, (y0 + 1) % n
        fx, fy = gx - int(gx), gy - int(gy)
        fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
        a = grid[y0][x0] * (1 - fx) + grid[y0][x1] * fx
        b = grid[y1][x0] * (1 - fx) + grid[y1][x1] * fx
        return a * (1 - fy) + b * fy
    return at


def fog(dark):
    S = 64
    n1, n2 = periodic_noise(S, 16, 7), periodic_noise(S, 8, 8)
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    px = img.load()
    col = hex2rgb(D["pale"] if dark else R["fog"])
    rnd = random.Random(11)
    for y in range(S):
        for x in range(S):
            v = n1(x, y) * 0.7 + n2(x, y) * 0.3
            # 量化成 3 级透明度，保持像素感
            a = 0 if v < 0.45 else 40 if v < 0.58 else 80 if v < 0.7 else 110
            px[x, y] = (*col, a)
    if dark:
        ash = hex2rgb(D["ash_lt"])
        for _ in range(26):
            x, y = rnd.randrange(S), rnd.randrange(S)
            px[x, y] = (*ash, 200)
            if rnd.random() < 0.3:
                px[(x + 1) % S, y] = (*ash, 140)
    return img


# ---------------------------------------------------------------- 暗面专属装饰
SYMBOLS = {  # 《灰塔编年史》图例符号，16×16 粉笔线稿
    "tower": [
        "................",
        "......#.#.#.....",
        "......#####.....",
        ".......###......",
        ".......#.#......",
        ".......###......",
        ".......#.#......",
        ".......#.#......",
        "......##.##.....",
        "......#...#.....",
        "......#.#.#.....",
        "......#...#.....",
        ".....##...##....",
        ".....#######....",
        "................",
        "................"],
    "drop": [
        "................",
        ".......#........",
        ".......#........",
        "......#.#.......",
        "......#.#.......",
        ".....#...#......",
        ".....#...#......",
        "....#.....#.....",
        "....#.....#.....",
        "....#..#..#.....",
        "....#...#.#.....",
        ".....#...#......",
        "......###.......",
        "................",
        "................",
        "................"],
    "arrow_down": [
        "................",
        ".......#........",
        ".......#........",
        ".......#........",
        ".......#........",
        ".......#........",
        ".......#........",
        "...#...#...#....",
        "....#..#..#.....",
        ".....#.#.#......",
        "......###.......",
        ".......#........",
        "................",
        "................",
        "................",
        "................"],
    "key": [
        "................",
        "................",
        "....###.........",
        "...#...#........",
        "...#...#########",
        "...#...#....#.#.",
        "....###.....#.#.",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................"],
    "eye": [
        "................",
        "................",
        "................",
        "................",
        ".....#####......",
        "...##.....##....",
        "..#...###...#...",
        ".#...#####...#..",
        "..#...###...#...",
        "...##.....##....",
        ".....#####......",
        "................",
        "................",
        "................",
        "................",
        "................"],
    "broken_bridge": [
        "................",
        "................",
        "................",
        "................",
        "................",
        "#####....#####..",
        "....#....#......",
        "...#......#.....",
        "..#........#....",
        ".#..........#...",
        "#............#..",
        "......#.........",
        ".....#..#.......",
        "................",
        "................",
        "................"],
    "lamp": [
        "................",
        "......###.......",
        ".......#........",
        ".....#####......",
        "....#.....#.....",
        "...#..#.#..#....",
        "...#...#...#....",
        "...#...#...#....",
        "....#.....#.....",
        ".....#####......",
        "......###.......",
        "..#.........#...",
        "................",
        "................",
        "................",
        "................"],
    "hand": [
        "................",
        "......#.#.......",
        "....#.#.#.#.....",
        "....#.#.#.#.....",
        "....#.#.#.#.....",
        "....#.#.#.#.#...",
        "....#.......#...",
        "....#......#....",
        "....#.....#.....",
        ".....#...#......",
        ".....#####......",
        "................",
        "................",
        "................",
        "................",
        "................"],
}
SYMBOL_ORDER = ["tower", "drop", "arrow_down", "key", "eye", "broken_bridge", "lamp", "hand"]


def symbol_mask(name):
    rows = SYMBOLS[name]
    pts = [(x, y) for y, r in enumerate(rows) for x, ch in enumerate(r) if ch == "#"]
    # 居中到 16×16
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    dx = (15 - max(xs) - min(xs)) // 2; dy = (15 - max(ys) - min(ys)) // 2
    return [(x + dx, y + dy) for x, y in pts]


def chalk(name, seed):
    rnd = random.Random(seed)
    t = Tile()
    for x, y in symbol_mask(name):
        t.p(x, y, D["ash_lt"] if rnd.random() > 0.2 else D["ash"], 235)
        if rnd.random() < 0.25:  # 粉笔毛边
            t.p(x + rnd.choice((-1, 1)), y + rnd.choice((0, 1)), D["pale"], 110)
    return t.img


def burn(name, glow):
    t = Tile()
    pts = set(symbol_mask(name))
    for x, y in pts:
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                if (x + dx, y + dy) not in pts:
                    t.p(x + dx, y + dy, D["cbrown_dk"], 200)
    for x, y in pts:
        t.p(x, y, D["ghost"] if glow else D["ash_lt"])
    if glow:
        for x, y in list(pts)[::3]:
            t.p(x, y, D["hole"])
    return t.img


def photomoss(stage, wall):
    """感光苔：stage 0=满，1=缩一半，2=只剩根。"""
    rnd = random.Random(42 + wall)
    t = Tile()
    tufts = [(rnd.randrange(1, 15), rnd.randrange(3 if not wall else 1, 15)) for _ in range(14)]
    for i, (x, y) in enumerate(tufts):
        keep = 1.0 if stage == 0 else (0.55 if stage == 1 else 0.0)
        h = 3 if (i % 3 == 0) else 2
        h = round(h * keep)
        t.p(x, y, D["pale"])  # 根
        for k in range(1, h + 1):
            t.p(x, y - k, D["ash"] if k < h else D["ash_lt"])
        if h >= 2:
            t.p(x + 1, y - h, D["ghost"])  # 小孢子球
        if stage == 0 and wall:
            t.p(x - 1, y, D["gray_lt"])
    return t.img


def hanging_film(sway, highlight):
    t = Tile(16, 32)
    for y in range(32):
        off = round(math.sin(y / 9 + sway * 1.3) * (y / 31) * 1.6)
        x0 = 4 + off
        for x in range(x0, x0 + 8):
            edge = x in (x0, x0 + 7)
            if edge:
                t.p(x, y, D["teal_lt"], 200)
                if y % 3 == 1:
                    t.p(x, y, D["deep"], 200)  # 齿孔
            else:
                t.p(x, y, D["cbrown"], 90)
        # 底片里的影像：一个模糊的人影 / 窗口
        if 8 <= y <= 14:
            t.p(x0 + 3, y, D["ash"], 140); t.p(x0 + 4, y, D["ash"], 140)
        if 18 <= y <= 22:
            t.rect(x0 + 2, y, x0 + 5, y, D["pale"], 110)
        if highlight and (y in (0, 31)):
            t.rect(x0 - 1, y, x0 + 8, y, D["ghost"])
    if highlight:
        for y in range(32):
            off = round(math.sin(y / 9 + sway * 1.3) * (y / 31) * 1.6)
            t.p(3 + off, y, D["ghost"], 220); t.p(12 + off, y, D["ghost"], 220)
    t.rect(3, 0, 12, 0, D["deep"])  # 夹子
    return t.img


def white_hole(k):
    S = 48
    t = Tile(S, S)
    c = (S - 1) / 2
    for y in range(S):
        for x in range(S):
            r = math.hypot(x - c, y - c) / (S / 2)
            r *= 1 + 0.04 * k
            if r < 0.28:
                t.p(x, y, D["hole"])
            elif r < 0.42:
                t.p(x, y, D["hole"], 220)
            elif r < 0.6:
                t.p(x, y, D["ghost"], 140)
            elif r < 0.8:
                t.p(x, y, D["ghost"], 70)
            elif r < 1.0:
                t.p(x, y, D["ash_lt"], 28)
    return t.img


def red_gate(k):
    S = 32
    t = Tile(S, S)
    c = (S - 1) / 2
    n = periodic_noise(32, 8, 21)
    mist = lambda x, y: n(x % 32, y % 32)  # noqa: E731
    for y in range(S):
        for x in range(S):
            dx, dy = x - c, y - c
            r = math.hypot(dx, dy) / (S / 2)
            if r >= 1:
                continue
            a = math.atan2(dy, dx)
            swirl = math.sin(a * 2 + r * 5 - k * math.pi / 2)
            v = (1 - r) * 0.85 + swirl * 0.14 + mist(x + k * 3, y) * 0.22 - 0.08
            if v > 0.62:
                t.p(x, y, D["redmist_lt"], 230)
            elif v > 0.42:
                t.p(x, y, D["redmist"], 200)
            elif v > 0.22:
                t.p(x, y, D["blood"], 150)
            elif v > 0.08:
                t.p(x, y, D["blood"], 70)
    return t.img


def ash_fluff(size, k):
    t = Tile(8, 8)
    c = D["ash_lt"]
    if size == 0:
        t.p(4, 4, c, 220)
    elif size == 1:
        t.p(4, 4, c); t.p(3 + k, 4, c, 150); t.p(4, 3 + k, c, 150)
    else:
        for (x, y) in ((3, 3), (4, 3), (3, 4), (4, 4), (5, 4), (4, 5)):
            t.p(x, y, c, 210)
        t.p(2, 3 + k, D["ash"], 120); t.p(6, 5 - k, D["ash"], 120); t.p(4, 2, D["pale"], 120)
    return t.img


def build():
    E = []
    E += tileset("tiles_common_ground", GROUND, leaf_ash=True)
    E += tileset("tiles_common_house", HOUSE)
    E += tileset("tiles_common_interior", INTERIOR)
    E.append(image_entry("tiles_common_fog", fog(False), "tiles/tiles_common_fog.png",
                         scroll=True, note="64×64 无缝循环，用 TileSprite 平铺并缓慢滚动"))
    E.append(image_entry("tiles_common_fog_dark", fog(True), "tiles/tiles_common_fog_dark.png",
                         layer="dark", dark_of="tiles_common_fog", scroll=True))

    sb = SheetBuilder("tiles_dark_photomoss", T, T, "dark")
    for wall in (0, 1):
        tag = "wall" if wall else "ground"
        ids = [sb.add(photomoss(s, wall), f"{tag}_{i}") for i, s in enumerate((0, 1, 2, 2, 1, 0))]
        sb.anim(f"{tag}_idle", [ids[0]], 1)
        sb.anim(f"{tag}_retract", ids[:3], 10, 0)
        sb.anim(f"{tag}_regrow", ids[3:], 2, 0)
    E.append(sb.write("tiles"))

    sb = SheetBuilder("tiles_dark_hanging_film", 16, 32, "dark")
    a = [sb.add(hanging_film(k, False)) for k in (0, 1)]
    b = [sb.add(hanging_film(k, True)) for k in (0, 1)]
    sb.anim("sway", a, 2); sb.anim("sway_highlight", b, 2)
    E.append(sb.write("tiles", origin=[0.5, 0.0]))

    sb = SheetBuilder("tiles_dark_white_hole", 48, 48, "dark")
    ids = [sb.add(white_hole(k)) for k in (0, 1, 2, 1)]
    sb.anim("pulse", ids, 3)
    E.append(sb.write("tiles", origin=[0.5, 0.5]))

    sb = SheetBuilder("tiles_dark_red_gate", 32, 32, "dark")
    ids = [sb.add(red_gate(k)) for k in range(4)]
    sb.anim("swirl", ids, 5)
    E.append(sb.write("tiles", origin=[0.5, 0.5]))

    sb = SheetBuilder("tiles_dark_chalk_symbols", T, T, "dark")
    for i, n in enumerate(SYMBOL_ORDER):
        sb.add(chalk(n, i), f"sym_{n}")
    E.append(sb.write("tiles", note="透明底，可叠在墙面 / 地面 / 黑板任何瓦片上"))

    sb = SheetBuilder("tiles_dark_burn_mark", T, T, "dark")
    for n in SYMBOL_ORDER:
        a = sb.add(burn(n, False), f"sym_{n}")
        b = sb.add(burn(n, True), f"sym_{n}_glow")
        sb.anim(f"{n}_glow", [b, a], 3)
    E.append(sb.write("tiles"))

    sb = SheetBuilder("fx_ash_fluff", 8, 8, "dark")
    for s in range(3):
        ids = [sb.add(ash_fluff(s, k), f"size{s}_{k}") for k in (0, 1)]
        sb.anim(f"size{s}", ids, 2)
    E.append(sb.write("fx"))
    return E
