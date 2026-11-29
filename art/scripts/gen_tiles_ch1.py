"""第一章场景瓦片（关卡会话 src/data/maps/ch1/missing_tiles.md 列的缺口）。

全部是新增图集，不动 tiles_common_* 的帧号。每个图集都有现实版和 _dark 版，帧号、帧名一致。
大物件（台球桌、岗亭、轿车、显影池……）先整张画，再切成 16×16，帧名 = <物件>_<行>_<列>；
1 格的物件帧名就是物件名。动画瓦片（坏霓虹、接触不良的路灯）是相邻两帧，清单里写了动画。
"""
from __future__ import annotations

import math
import random
import zlib

from PIL import Image

from pixlib import (REAL as R, DARK as D, ENV_DARK_MAP, Fig, SheetBuilder, hex2rgb, remap_image,
                    grain)
from gen_tiles import Tile, floor as wood_floor, grass, dirt, sidewalk, symbol_mask

T = 16


# ---------------------------------------------------------------- 工具
def fig(w, h):
    return Fig(w, h)


def outlined(f: Fig):
    return f.render()


def flat(f: Fig):
    return f.render(outline=None, shade=False)


def under(base: Image.Image, top: Image.Image):
    out = base.copy()
    out.alpha_composite(top)
    return out


# 暗面可读性（2026-11-29，GDD #26 范围内的微调）：家具和可交互物的木色在负片里和地板映射到同一组灰，
# 只靠描边区分。这些瓦片的暗面版整体沿下表提亮一级（只用暗面调色板里已有的颜色，专用色不动），
# 让它们比地板（平均明度约 0.53）亮出一截。帧尺寸、帧号、帧名都不变。
_LIFT = {
    "deep": "ink", "ink": "slate_dk", "slate_dk": "slate", "slate": "gray_dk", "gray_dk": "gray",
    "gray": "gray_lt", "gray_lt": "pale", "pale": "ash", "ash": "ash_lt",
    "cbrown_dk": "cbrown", "cbrown": "cbrown_lt", "cbrown_lt": "sand", "sand": "pale",
    "teal_dk": "teal", "teal": "teal_lt",
}
LIFT_DARK = {D[k]: D[v] for k, v in _LIFT.items()}
LIFT_NAMES = {
    "tiles_furniture": None,  # 整个图集
    "tiles_school": {"locker_top", "locker_bottom", "locker_open_top", "locker_open_bottom", "school_desk",
                     "darkroom_sink", "darkroom_enlarger", "darkroom_tray_dev", "darkroom_tray_stop",
                     "darkroom_tray_fix"},
    "tiles_backroom": {"crate"} | {f"pool_table_{r}_{c}" for r in range(2) for c in range(4)}
                      | {"arcade_rocket_0_0", "arcade_rocket_1_0", "arcade_mole_0_0", "arcade_mole_1_0"},
}


def lift_dark(img):
    return remap_image(img, LIFT_DARK, default=lambda h: h)


class Set:
    """一个图集：按顺序加瓦片；每个瓦片可以带一个暗面重画版。"""

    def __init__(self, key):
        self.key = key
        self.real = SheetBuilder(key, T, T, "real")
        self.dark = SheetBuilder(key + "_dark", T, T, "dark")

    def add(self, name, img, dark=None, dark_map=None):
        assert img.size == (T, T), (name, img.size)
        self.real.add(img, name)
        if dark is None:
            dark = remap_image(img, dark_map or ENV_DARK_MAP)
            dark = grain(dark, zlib.crc32((self.key + name).encode()) % 997, amount=0.05)
        if self.key in LIFT_NAMES and (LIFT_NAMES[self.key] is None or name in LIFT_NAMES[self.key]):
            dark = lift_dark(dark)
        self.dark.add(dark, name)

    def add_obj(self, name, img, dark=None, dark_map=None):
        """多格物件：切成 16×16。返回帧名列表（按行）。"""
        rows, cols = img.height // T, img.width // T
        names = []
        for r in range(rows):
            for c in range(cols):
                n = name if rows == cols == 1 else f"{name}_{r}_{c}"
                box = (c * T, r * T, (c + 1) * T, (r + 1) * T)
                self.add(n, img.crop(box), dark.crop(box) if dark is not None else None, dark_map)
                names.append(n)
        return names

    def anim(self, name, frames, rate):
        ids = [self.real.names[f] for f in frames]
        self.real.anim(name, ids, rate)
        self.dark.anim(name, ids, rate)

    def write(self, note=None):
        ts = {"tile_width": T, "tile_height": T, "margin": 0, "spacing": 0,
              "columns": min(8, len(self.real.frames))}  # 和 PNG 实际列数一致
        extra = {"note": note} if note else {}
        return [self.real.write("tiles", tileset=ts, **extra),
                self.dark.write("tiles", tileset=ts, dark_of=self.key, **extra)]


def dmap(**over):
    """在负片表基础上改几种颜色的暗面映射。参数：现实色名 = 暗面色名。"""
    m = dict(ENV_DARK_MAP)
    for k, v in over.items():
        m[R[k]] = D[v]
    return m


# ---------------------------------------------------------------- 1. 墙
def wall_top(edges=""):
    """墙顶（从上往下看到的墙体厚度）：深色填充 + 朝地板一侧的亮边和黑线。"""
    rnd = random.Random(len(edges) * 7 + sum(map(ord, edges)))
    t = Tile(fill=R["umber"])
    for _ in range(10):
        t.p(rnd.randrange(16), rnd.randrange(16), R["brown_dk"])
    if "n" in edges:
        t.rect(0, 0, 15, 0, R["ink"]); t.rect(0, 1, 15, 1, R["brown"])
    if "s" in edges:
        t.rect(0, 14, 15, 14, R["brown"]); t.rect(0, 15, 15, 15, R["ink"])
    if "w" in edges:
        t.rect(0, 0, 0, 15, R["ink"]); t.rect(1, 0, 1, 15, R["brown"])
    if "e" in edges:
        t.rect(14, 0, 14, 15, R["brown"]); t.rect(15, 0, 15, 15, R["ink"])
    return t.img


def wall_face(kind):
    t = Tile(fill=R["cream"])
    rnd = random.Random(3)
    for _ in range(6):
        t.p(rnd.randrange(16), rnd.randrange(12), R["skin_lt"])
    t.rect(0, 0, 15, 0, R["skin_lt"])  # 墙顶投下的一条阴影
    if kind == "base":
        t.rect(0, 12, 15, 12, R["tan"]); t.rect(0, 13, 15, 14, R["brown"]); t.rect(0, 15, 15, 15, R["brown_dk"])
    if kind == "school":  # 上半奶油色，下半绿色瓷砖墙裙
        t.rect(0, 7, 15, 7, R["pine"])
        t.rect(0, 8, 15, 15, R["olive"])
        for x in (3, 7, 11, 15):
            t.rect(x, 8, x, 15, R["pine"])
        t.rect(0, 11, 15, 11, R["pine"]); t.rect(0, 15, 15, 15, R["pine"])
        for x in (0, 4, 8, 12):
            t.p(x, 9, R["moss"])
    return t.img


def build_wall():
    s = Set("tiles_common_wall")
    s.add("wall_top", wall_top())
    for e in ("n", "s", "w", "e", "nw", "ne", "sw", "se", "ns", "we"):
        s.add(f"wall_top_{e}", wall_top(e))
    s.add("wall_face", wall_face("plain"))
    s.add("wall_face_base", wall_face("base"))
    s.add("wall_face_school", wall_face("school"))
    # 暗面：墙顶映射成浅灰白、墙面映射成深色，地板是中灰 → 三者明显分层
    return s.write("墙顶 wall_top_* 放在墙体格；wall_face* 放在墙体最下面一行（朝向玩家的墙面）")


# ---------------------------------------------------------------- 2. 树
def pine_img():
    f = fig(16, 32)
    for i, (y0, y1, half) in enumerate(((1, 9, 4), (7, 16, 6), (14, 24, 7))):
        for y in range(y0, y1 + 1):
            w = max(1, round(half * (y - y0 + 1) / (y1 - y0 + 1)))
            f.rect(8 - w, y, 7 + w, y, R["pine"] if i % 2 else R["olive"])
        f.rect(8 - half, y1, 7 + half, y1, R["pine"])
    for x, y in ((6, 6), (9, 12), (5, 13), (10, 20), (4, 21), (7, 18)):
        f.p(x, y, R["moss"], shade=False)
    f.rect(7, 25, 8, 30, R["brown_dk"])
    f.rect(6, 30, 9, 30, R["brown_dk"])
    return outlined(f)


def pine_dark_img():
    """暗面的松树倒着长：树冠朝下贴地，树根朝天伸开。"""
    f = fig(16, 32)
    # 根：从中线向上分叉
    for (x0, y0, x1, y1) in ((8, 14, 8, 6), (8, 10, 4, 3), (8, 10, 12, 2), (8, 7, 6, 1), (8, 8, 11, 5),
                             (4, 3, 2, 1), (12, 2, 14, 0)):
        f.line(x0, y0, x1, y1, D["cbrown_lt"])
    f.rect(7, 12, 8, 16, D["cbrown"])
    # 倒挂的树冠：尖朝下
    for i, (y0, y1, half) in enumerate(((17, 24, 7), (22, 28, 5), (26, 31, 3))):
        for y in range(y0, y1 + 1):
            w = max(1, round(half * (y1 - y + 1) / (y1 - y0 + 1)))
            f.rect(8 - w, y, 7 + w, y, D["slate"] if i % 2 else D["gray_dk"])
    for x, y in ((5, 19), (10, 21), (7, 25)):
        f.p(x, y, D["ash"], shade=False)
    return f.render(outline=D["deep"], shade=False)


def bush_img(dark=False):
    f = fig(16, 16)
    for y in range(3, 15):
        for x in range(1, 15):
            if (x - 7.5) ** 2 / 49 + (y - 9) ** 2 / 36 <= 1:
                f.p(x, y, R["olive"])
    for x, y in ((4, 7), (9, 5), (11, 9), (6, 11), (8, 8)):
        f.p(x, y, R["moss"], shade=False)
    for x, y in ((5, 9), (10, 11), (7, 13)):
        f.p(x, y, R["pine"], shade=False)
    return outlined(f)


def stump_img():
    f = fig(16, 16)
    f.rect(4, 8, 11, 14, R["brown"])
    f.rect(4, 6, 11, 8, R["tan"])
    f.rect(6, 7, 9, 7, R["brown"])
    f.p(3, 14, R["brown"]); f.p(12, 14, R["brown"])
    return outlined(f)


def build_forest():
    s = Set("tiles_forest")
    tree = pine_img()
    s.add("pine_top", tree.crop((0, 0, 16, 16)), pine_dark_img().crop((0, 0, 16, 16)))
    s.add("pine_trunk", tree.crop((0, 16, 16, 32)), pine_dark_img().crop((0, 16, 16, 32)))
    s.add("bush", bush_img())
    s.add("stump", stump_img())
    # 密林填充（地图边界用，整格都是树冠）
    rnd = random.Random(5)
    t = Tile(fill=R["pine"])
    for _ in range(40):
        x, y = rnd.randrange(16), rnd.randrange(16)
        t.p(x, y, rnd.choice((R["olive"], R["olive"], R["moss"], R["ink"])))
    td = Tile(fill=D["slate_dk"])
    for _ in range(30):
        x, y = rnd.randrange(16), rnd.randrange(16)
        td.p(x, y, rnd.choice((D["slate"], D["cbrown"], D["deep"])))
    s.add("forest_fill", t.img, td.img)
    return s.write("透明底，叠在地面层上。pine_top 在上、pine_trunk 在下拼成 16×32；暗面版是倒长的松树")


# ---------------------------------------------------------------- 3. 学校
def locker(open_):
    f = fig(16, 32)
    f.rect(1, 1, 14, 30, R["denim"])
    f.rect(1, 1, 14, 1, R["sky"])
    f.rect(1, 29, 14, 30, R["navy"])
    if not open_:
        for y in (4, 6, 8):
            f.rect(4, y, 11, y, R["navy"], shade=False)
        f.rect(11, 15, 12, 17, R["fog"], shade=False)
        f.rect(6, 22, 9, 23, R["cream"], shade=False)  # 编号牌
    else:
        f.rect(3, 3, 12, 28, R["umber"])
        f.rect(3, 3, 12, 4, R["brown_dk"])
        f.rect(4, 12, 11, 12, R["fog"])  # 隔板
        f.rect(5, 6, 7, 11, R["red"])    # 里面挂的外套
        f.rect(0, 2, 1, 29, R["sky"])    # 门板侧面
    return outlined(f)


def blackboard():
    w = 48
    f = fig(w, 16)
    f.rect(0, 1, w - 1, 13, R["brown"])
    f.rect(2, 3, w - 3, 11, R["pine"])
    rnd = random.Random(9)
    for _ in range(14):  # 擦过的粉笔痕
        x, y = rnd.randrange(3, w - 4), rnd.randrange(4, 11)
        f.p(x, y, R["olive"], shade=False); f.p(x + 1, y, R["olive"], shade=False)
    f.rect(1, 13, w - 2, 14, R["tan"])
    for x in (8, 20, 33):
        f.p(x, 13, R["white"], shade=False)
    return outlined(f)


def blackboard_dark():
    img = remap_image(blackboard(), ENV_DARK_MAP)
    # 暗面里黑板上粉笔画的"塔"
    px = img.load()
    for x, y in symbol_mask("tower"):
        if 2 <= y <= 12:
            px[16 + x, y] = (*hex2rgb(D["ash_lt"]), 255)
    return img


def school_desk():
    f = fig(16, 16)
    f.rect(2, 3, 13, 8, R["tan"]); f.rect(2, 3, 13, 3, R["skin_lt"])
    f.rect(2, 9, 13, 9, R["brown"])
    f.rect(3, 10, 3, 13, R["slate"]); f.rect(12, 10, 12, 13, R["slate"])
    f.rect(5, 11, 10, 12, R["denim"])  # 椅面
    f.p(5, 4, R["cream"], shade=False); f.p(6, 4, R["cream"], shade=False)
    return outlined(f)


def sink():
    f = fig(16, 16)
    f.rect(1, 4, 14, 14, R["fog"]); f.rect(1, 4, 14, 4, R["white"])
    f.rect(3, 6, 12, 12, R["slate"]); f.rect(4, 7, 11, 11, R["asphalt"])
    f.p(7, 9, R["ink"], shade=False)
    f.rect(7, 1, 8, 5, R["fog"]); f.rect(6, 1, 9, 1, R["fog"])
    return outlined(f)


def enlarger():
    f = fig(16, 16)
    f.rect(2, 11, 13, 14, R["asphalt"])           # 底板
    f.rect(4, 11, 11, 12, R["white"])             # 相纸
    f.rect(11, 1, 12, 11, R["slate"])             # 立柱
    f.rect(4, 2, 11, 6, R["ink"]); f.rect(5, 3, 10, 5, R["asphalt"])  # 机头
    f.rect(7, 7, 8, 8, R["slate"])                # 镜头
    return outlined(f)


def tray(fluid):
    f = fig(16, 16)
    f.rect(1, 3, 14, 13, R["cream"])
    f.rect(3, 5, 12, 11, fluid)
    f.p(4, 6, R["white"], shade=False); f.p(5, 6, R["white"], shade=False)
    return outlined(f)


def safelight(on):
    f = fig(16, 16)
    f.rect(5, 2, 10, 3, R["asphalt"])
    f.rect(4, 4, 11, 9, R["maroon"] if not on else R["red"])
    if on:
        f.rect(5, 5, 7, 6, R["orange"], shade=False)
    t = outlined(f)
    if on:
        px = t.load()
        for y in range(10, 16):
            for x in range(16):
                if px[x, y][3] == 0 and abs(x - 7.5) < (y - 7) * 0.9:
                    px[x, y] = (*hex2rgb(R["red"]), 60)
    return t


def safelight_dark():
    """暗面：红光是暗红色的雾。"""
    t = Tile()
    for y in range(16):
        for x in range(16):
            r = math.hypot(x - 7.5, y - 6.5)
            if r < 3:
                t.p(x, y, D["redmist_lt"], 220)
            elif r < 5:
                t.p(x, y, D["redmist"], 170)
            elif r < 7.5:
                t.p(x, y, D["blood"], 90)
    return t.img


def caution_tape():
    t = Tile()
    for x in range(16):
        for y in range(6, 10):
            t.p(x, y, R["yellow"] if ((x + y) // 2) % 2 == 0 else R["ink"])
    t.rect(0, 5, 15, 5, R["mustard"]); t.rect(0, 10, 15, 10, R["mustard"])
    return t.img


def build_school():
    s = Set("tiles_school")
    for open_ in (False, True):
        img = locker(open_)
        n = "locker_open" if open_ else "locker"
        s.add(f"{n}_top", img.crop((0, 0, 16, 16)))
        s.add(f"{n}_bottom", img.crop((0, 16, 16, 32)))
    bb = blackboard(); bbd = blackboard_dark()
    for i, part in enumerate(("left", "mid", "right")):
        box = (i * 16, 0, i * 16 + 16, 16)
        s.add(f"blackboard_{part}", bb.crop(box), grain(bbd.crop(box), 40 + i, 0.04))
    s.add("school_desk", school_desk())
    s.add("darkroom_sink", sink())
    s.add("darkroom_enlarger", enlarger())
    s.add("darkroom_tray_dev", tray(R["amber"]))
    s.add("darkroom_tray_stop", tray(R["moss"]))
    s.add("darkroom_tray_fix", tray(R["sky"]))
    s.add("darkroom_safelight", safelight(True), safelight_dark())
    s.add("darkroom_safelight_off", safelight(False))
    s.add("caution_tape", caution_tape())
    return s.write("储物柜 16×32 = _top + _bottom；黑板三格横拼，暗面中间那格有粉笔塔；安全灯暗面是暗红雾")


# ---------------------------------------------------------------- 4. 吵地面
def build_noise():
    s = Set("tiles_noise_floor")
    rnd = random.Random(12)
    shards = [(3, 4), (4, 4), (4, 5), (9, 3), (10, 4), (12, 9), (12, 10), (13, 10), (6, 11), (7, 12),
              (2, 13), (10, 13), (11, 13), (5, 8)]
    for name, base in (("floor_glass", wood_floor(1)), ("floor_glass_tile", sidewalk(3))):
        t = Tile(); t.img = base.copy(); t.px = t.img.load()
        dk = base.copy(); dpx = dk.load()
        dk = remap_image(dk, ENV_DARK_MAP); dpx = dk.load()
        for x, y in shards:
            t.p(x, y, R["white"] if (x + y) % 3 else R["sky"])
            t.p(x + 1, y + 1, R["slate"])
            dpx[x, y] = (*hex2rgb(D["hole"] if (x + y) % 3 == 0 else D["ash_lt"]), 255)
            dpx[x + 1, y + 1] = (*hex2rgb(D["deep"]), 255)
        s.add(name, t.img, dk)
    for name, base in (("ground_twigs", grass(21)), ("ground_twigs_dirt", dirt(22))):
        t = Tile(); t.img = base.copy(); t.px = t.img.load()
        dk = remap_image(base, ENV_DARK_MAP); dpx = dk.load()
        for (x0, y0, dx, dy, n) in ((1, 3, 1, 0, 7), (8, 2, 1, 1, 5), (3, 10, 1, -1, 6), (9, 11, 1, 0, 6),
                                    (11, 6, 0, 1, 4), (6, 6, 1, 1, 3)):
            for i in range(n):
                x, y = x0 + dx * i, y0 + dy * i
                if 0 <= x < 16 and 0 <= y < 16:
                    t.p(x, y, R["brown_dk"]); t.p(x, min(15, y + 1), R["umber"])
                    dpx[x, y] = (*hex2rgb(D["deep"]), 255)
        s.add(name, t.img, dk)
    return s.write("吵地面：碎玻璃（木地板 / 瓷砖底）、枯枝（草地 / 土路底）。暗面版对比加强，一眼能看出")


# ---------------------------------------------------------------- 5. 家具
def table_img(w):
    f = fig(w, 16)
    f.rect(1, 2, w - 2, 9, R["tan"]); f.rect(1, 2, w - 2, 2, R["skin_lt"])
    f.rect(1, 10, w - 2, 11, R["brown"])
    f.rect(2, 12, 3, 14, R["brown_dk"]); f.rect(w - 4, 12, w - 3, 14, R["brown_dk"])
    for x in range(4, w - 4, 6):
        f.p(x, 5, R["skin_md"], shade=False)
    return outlined(f)


def counter_img():
    f = fig(48, 16)
    f.rect(0, 1, 47, 5, R["cream"]); f.rect(0, 1, 47, 1, R["white"])
    f.rect(0, 6, 47, 14, R["brown"])
    for x in (15, 31):
        f.rect(x, 7, x, 14, R["brown_dk"], shade=False)
    for x in (4, 20, 36):
        f.rect(x, 9, x + 7, 9, R["brown_dk"], shade=False)
    return outlined(f)


def shelf_img():
    f = fig(16, 32)
    f.rect(1, 1, 14, 30, R["brown_dk"])
    rnd = random.Random(4)
    for y in (2, 9, 16, 23):
        f.rect(2, y + 5, 13, y + 6, R["tan"])
        x = 2
        while x < 13:
            w = rnd.choice((1, 2, 2, 3))
            c = rnd.choice((R["red"], R["sky"], R["mustard"], R["olive"], R["cream"], R["orange"]))
            h = rnd.choice((3, 4, 4))
            f.rect(x, y + 5 - h, min(13, x + w - 1), y + 4, c, shade=False)
            x += w + 1
    return outlined(f)


def bed_img():
    f = fig(16, 32)
    f.rect(1, 1, 14, 30, R["brown"])
    f.rect(2, 3, 13, 9, R["white"]); f.rect(2, 9, 13, 9, R["cream"])  # 枕头
    f.rect(2, 11, 13, 29, R["denim"]); f.rect(2, 11, 13, 12, R["sky"])  # 被子
    for y in range(15, 29, 4):
        f.rect(2, y, 13, y, R["navy"], shade=False)
    return outlined(f)


def sofa_img():
    f = fig(32, 16)
    f.rect(1, 2, 30, 7, R["mustard"])           # 靠背
    f.rect(1, 8, 30, 13, R["yellow"]); f.rect(15, 8, 16, 13, R["mustard"], shade=False)
    f.rect(0, 4, 2, 14, R["mustard"]); f.rect(29, 4, 31, 14, R["mustard"])  # 扶手
    f.rect(2, 14, 3, 15, R["brown_dk"]); f.rect(28, 14, 29, 15, R["brown_dk"])
    return outlined(f)


def chair_img():
    f = fig(16, 16)
    f.rect(4, 2, 11, 6, R["brown"]); f.rect(4, 7, 11, 10, R["tan"])
    f.rect(4, 11, 4, 14, R["brown_dk"]); f.rect(11, 11, 11, 14, R["brown_dk"])
    return outlined(f)


def crate_img():
    f = fig(16, 16)
    f.rect(1, 4, 14, 14, R["tan"]); f.rect(1, 4, 14, 6, R["skin_lt"])
    f.rect(7, 4, 8, 6, R["skin_md"], shade=False)
    f.rect(3, 9, 7, 10, R["brown"], shade=False)
    return outlined(f)


def build_furniture():
    s = Set("tiles_furniture")
    s.add_obj("table", table_img(32))
    s.add_obj("counter", counter_img())
    s.add_obj("shelf", shelf_img())
    s.add_obj("bed", bed_img())
    s.add_obj("sofa", sofa_img())
    s.add("school_desk", school_desk())
    s.add("chair", chair_img())
    s.add("crate", crate_img())
    return s.write("透明底叠在地板上。table 2×1、counter 3×1、shelf 1×2、bed 1×2、sofa 2×1，帧名 <物件>_<行>_<列>")


# ---------------------------------------------------------------- 6. 围栏 / 院子
def chain_fence(post, sign=False):
    t = Tile()
    for y in range(3, 15):
        for x in range(16):
            if (x + y) % 4 == 0 or (x - y) % 4 == 0:
                t.p(x, y, R["fog"])
    t.rect(0, 2, 15, 2, R["slate"]); t.rect(0, 14, 15, 14, R["slate"])
    for x in range(0, 16, 3):  # 顶上的刺网
        t.p(x, 0, R["slate"]); t.p(x + 1, 1, R["slate"])
    t.rect(0, 1, 15, 1, R["asphalt"])
    if post:
        t.rect(7, 0, 8, 15, R["slate"]); t.rect(7, 0, 7, 15, R["fog"])
    if sign:  # 红白警告牌（不写字，用斜杠图形）
        t.rect(3, 5, 12, 11, R["ink"]); t.rect(4, 6, 11, 10, R["white"])
        t.rect(4, 6, 11, 6, R["red"]); t.rect(4, 10, 11, 10, R["red"])
        for i in range(4):
            t.p(6 + i, 9 - i, R["red"]); t.p(7 + i, 9 - i, R["red"])
    return t.img


def faint(img, alpha=55):
    """暗面里铁丝网不存在：只剩一点淡淡的残影。"""
    out = remap_image(img, ENV_DARK_MAP)
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a:
                px[x, y] = (r, g, b, min(a, alpha))
    return out


def picket():
    f = fig(16, 16)
    for x in (1, 6, 11):
        f.rect(x, 3, x + 2, 14, R["white"]); f.p(x + 1, 2, R["white"])
    f.rect(0, 6, 15, 6, R["cream"]); f.rect(0, 11, 15, 11, R["cream"])
    return outlined(f)


def clothesline(kind):
    t = Tile()
    t.rect(0, 3, 15, 3, R["slate"])
    if kind == "shirt":
        t.rect(4, 4, 11, 11, R["sky"]); t.rect(2, 4, 13, 6, R["sky"]); t.rect(6, 4, 9, 4, R["cream"])
        t.rect(4, 11, 11, 11, R["denim"])
    elif kind == "sheet":
        t.rect(1, 4, 14, 13, R["cream"]); t.rect(1, 13, 14, 13, R["skin_lt"])
        for y in (6, 9):
            t.rect(1, y, 14, y, R["orange"])
    elif kind == "post":
        t.rect(7, 1, 8, 15, R["brown"]); t.rect(4, 2, 11, 3, R["brown"])
    for x in (4, 11):
        if kind in ("shirt", "sheet"):
            t.p(x, 3, R["amber"])
    return t.img


def garage_door(part):
    t = Tile(fill=R["fog"])
    for y in range(1, 16, 3):
        t.rect(0, y, 15, y, R["slate"])
    if part == "bottom":
        t.rect(6, 11, 9, 11, R["asphalt"]); t.rect(0, 15, 15, 15, R["asphalt"])
    if part == "top":
        t.rect(0, 0, 15, 0, R["asphalt"])
    return t.img


def build_fence():
    s = Set("tiles_fence")
    s.add("chain_fence", chain_fence(False), faint(chain_fence(False)))
    s.add("chain_fence_post", chain_fence(True), faint(chain_fence(True)))
    s.add("chain_fence_sign", chain_fence(True, True), faint(chain_fence(True, True), 70))
    s.add("picket_fence", picket())
    s.add("clothesline_post", clothesline("post"))
    s.add("clothesline_shirt", clothesline("shirt"))
    s.add("clothesline_sheet", clothesline("sheet"))
    s.add("garage_door_top", garage_door("top"))
    s.add("garage_door_bottom", garage_door("bottom"))
    return s.write("铁丝网横向可平铺；暗面版只剩淡淡残影（暗面里铁丝网不存在）。警告牌用图形，不写字")


# ---------------------------------------------------------------- 7. 后屋
def pool_table():
    f = fig(64, 32)
    f.rect(1, 2, 62, 28, R["brown_dk"])
    f.rect(4, 5, 59, 25, R["olive"])
    f.rect(4, 5, 59, 5, R["pine"], shade=False)
    for x, y in ((3, 4), (31, 3), (60, 4), (3, 26), (31, 27), (60, 26)):
        f.rect(x, y, x + 1, y + 1, R["ink"], shade=False)
    # 跑团地图、骰子、角色卡
    f.rect(16, 9, 37, 21, R["cream"]); f.rect(16, 9, 37, 9, R["white"])
    for x, y in ((19, 12), (24, 15), (30, 11), (33, 18), (21, 18)):
        f.p(x, y, R["brown"], shade=False)
    f.line(19, 12, 24, 15, R["skin_md"], shade=False); f.line(24, 15, 30, 11, R["skin_md"], shade=False)
    f.rect(28, 14, 30, 16, R["sky"], shade=False)  # 灰塔标记
    f.rect(42, 10, 43, 11, R["white"], shade=False); f.rect(46, 14, 47, 15, R["red"], shade=False)
    f.rect(41, 18, 47, 22, R["white"], shade=False); f.rect(50, 8, 56, 12, R["white"], shade=False)
    f.rect(8, 16, 12, 20, R["yellow"], shade=False)
    f.rect(1, 29, 62, 29, R["umber"])
    return outlined(f)


def arcade(game):
    f = fig(16, 32)
    body = R["maroon"] if game == "rocket" else R["navy"]
    f.rect(1, 1, 14, 30, body)
    f.rect(2, 2, 13, 5, R["amber"] if game == "rocket" else R["moss"])   # 跑马灯牌
    f.rect(2, 7, 13, 16, R["ink"])                                      # 屏幕
    f.rect(2, 18, 13, 21, R["asphalt"])                                 # 控制台
    f.p(5, 19, R["red"], shade=False); f.p(9, 19, R["yellow"], shade=False); f.p(10, 20, R["sky"], shade=False)
    f.rect(6, 24, 9, 25, R["ink"], shade=False)                         # 投币口
    f.p(7, 24, R["amber"], shade=False)
    img = outlined(f)
    return under(img, arcade_screen(game, 0, embed=True))


def arcade_screen(game, k, embed=False):
    """原创街机画面：《火箭邮差》小火箭在星星间送信；《地鼠大夫》给地鼠看病。"""
    img = Image.new("RGBA", (16, 32) if embed else (12, 10))
    ox, oy = (2, 7) if embed else (0, 0)
    px = img.load()

    def p(x, y, c):
        if 0 <= x < 12 and 0 <= y < 10:
            px[ox + x, oy + y] = (*hex2rgb(c), 255)
    for y in range(10):
        for x in range(12):
            p(x, y, R["ink"] if game == "rocket" else R["pine"])
    if game == "rocket":
        for x, y in ((1, 1), (9, 2), (4, 7), (10, 8), (6, 3)):
            p((x + k * 2) % 12, y, R["yellow"])
        rx = 3 + k
        p(rx, 5, R["white"]); p(rx + 1, 5, R["white"]); p(rx + 2, 5, R["red"]); p(rx - 1, 5, R["orange"])
        p(rx + 1, 4, R["sky"]); p(9, 6 - k, R["cream"]); p(10, 6 - k, R["cream"])  # 信封
    else:
        for hx in (2, 6, 9):
            p(hx, 7, R["brown_dk"]); p(hx + 1, 7, R["brown_dk"])
        mx = (2, 6, 9)[k % 3]
        p(mx, 6, R["brown"]); p(mx + 1, 6, R["brown"]); p(mx, 5, R["tan"]); p(mx + 1, 5, R["tan"])
        p(mx + 1, 4, R["red"])  # 小红十字帽
        p(5, 1, R["white"]); p(6, 1, R["white"]); p(6, 2, R["white"])  # 听诊器的手
    return img


def clue_wall():
    f = fig(32, 16)
    f.rect(0, 1, 31, 14, R["brown_dk"])
    f.rect(2, 3, 29, 12, R["tan"])
    for (x, y, c) in ((4, 4, R["white"]), (12, 7, R["white"]), (21, 4, R["cream"]), (24, 9, R["white"])):
        f.rect(x, y, x + 4, y + 2, c, shade=False)
        f.p(x + 2, y, R["red"], shade=False)
    f.line(6, 5, 14, 8, R["red"], shade=False); f.line(14, 8, 23, 5, R["red"], shade=False)
    f.line(23, 5, 26, 10, R["red"], shade=False)
    return outlined(f)


def build_backroom():
    s = Set("tiles_backroom")
    s.add_obj("pool_table", pool_table())
    s.add_obj("arcade_rocket", arcade("rocket"))
    s.add_obj("arcade_mole", arcade("mole"))
    s.add_obj("clue_board_wall", clue_wall())
    s.add("crate", crate_img())
    s.add("hanging_lamp", lamp_head())
    return s.write("台球桌 4×2、街机 1×2、墙上线索板 2×1。街机屏幕动画另见 fx_arcade_screens")


def lamp_head():
    f = fig(16, 16)
    f.rect(7, 0, 8, 5, R["ink"])
    f.rect(3, 6, 12, 9, R["olive"]); f.rect(5, 10, 10, 10, R["yellow"])
    return outlined(f)


# ---------------------------------------------------------------- 8. 主街
def neon(kind, on):
    """店招（霓虹 / 招牌），不写字，用图形认店。"""
    w = {"rocket": 32, "photo": 32, "hardware": 48, "soda": 32, "police": 32}[kind]
    f = fig(w, 16)
    board = {"rocket": R["navy"], "photo": R["brown_dk"], "hardware": R["olive"], "soda": R["ink"],
             "police": R["navy"]}[kind]
    f.rect(0, 1, w - 1, 14, board)
    img = outlined(f)
    px = img.load()

    def p(x, y, c):
        if 0 <= x < w and 0 <= y < 16:
            px[x, y] = (*hex2rgb(c), 255)
    if kind == "rocket":  # 火箭霓虹
        c = R["amber"] if on else R["brown"]
        for x in range(8, 22):
            p(x, 7, c); p(x, 8, c)
        for x, y in ((22, 7), (22, 8), (23, 7), (24, 8)):
            p(x, y, R["red"] if on else R["maroon"])
        for x, y in ((9, 5), (10, 6), (9, 10), (10, 9), (14, 6), (14, 9)):
            p(x, y, c)
        for x, y in ((5, 7), (4, 8), (6, 8), (3, 7)):
            p(x, y, R["orange"] if on else R["maroon"])
        for x, y in ((27, 3), (28, 11), (2, 3)):
            p(x, y, R["yellow"] if on else R["slate"])
    elif kind == "photo":  # 相机图形 + 小相框
        for y in range(5, 11):
            for x in range(10, 21):
                p(x, y, R["cream"])
        for x, y in ((14, 7), (15, 7), (14, 8), (15, 8), (16, 7), (16, 8)):
            p(x, y, R["ink"])
        p(18, 6, R["amber"]); p(11, 4, R["cream"]); p(12, 4, R["cream"])
        for x in range(23, 29):
            p(x, 4, R["amber"]); p(x, 11, R["amber"])
        for y in range(4, 12):
            p(23, y, R["amber"]); p(28, y, R["amber"])
    elif kind == "hardware":  # 锤子 + 扳手
        for x in range(10, 22):
            p(x, 8, R["tan"])
        for y in range(5, 11):
            p(21, y, R["fog"]); p(22, y, R["fog"])
        for x in range(26, 38):
            p(x, 8, R["fog"])
        for x, y in ((25, 6), (25, 10), (26, 7), (26, 9), (38, 7), (38, 9)):
            p(x, y, R["fog"])
    elif kind == "soda":  # 红霓虹汽水杯 + 气泡；坏了一半
        c_on = R["red"] if on else R["maroon"]
        for y in range(4, 12):
            p(12 + (y - 4) // 4, y, c_on); p(19 - (y - 4) // 4, y, R["maroon"])
        for x in range(12, 20):
            p(x, 4, c_on if x < 16 else R["maroon"]); p(x, 12, R["maroon"])
        p(17, 2, c_on); p(17, 3, c_on)
        for x, y in ((23, 5), (25, 8), (24, 11)):
            p(x, y, R["orange"] if on else R["maroon"])
    elif kind == "police":  # 星形徽章
        for x, y in ((15, 3), (16, 3), (14, 5), (15, 5), (16, 5), (17, 5), (12, 6), (13, 6), (14, 6), (15, 6),
                     (16, 6), (17, 6), (18, 6), (19, 6), (14, 7), (15, 7), (16, 7), (17, 7), (14, 9), (13, 10),
                     (17, 9), (18, 10), (15, 8), (16, 8)):
            p(x, y, R["yellow"])
    return img


def shop_window(kind):
    f = fig(32, 16)
    f.rect(0, 0, 31, 15, R["brown_dk"])
    f.rect(2, 2, 29, 12, R["denim"])
    for i in range(4):
        f.p(4 + i, 9 - i, R["sky"], shade=False)
    if kind == "photo":  # 橱窗里的旧相框
        for x0, c in ((7, R["cream"]), (15, R["amber"]), (22, R["cream"])):
            f.rect(x0, 4, x0 + 4, 9, R["tan"], shade=False)
            f.rect(x0 + 1, 5, x0 + 3, 8, c, shade=False)
    f.rect(0, 13, 31, 15, R["fog"])
    return outlined(f)


def phone_booth():
    f = fig(16, 32)
    f.rect(1, 2, 14, 30, R["fog"]); f.rect(1, 2, 14, 4, R["red"])
    f.rect(3, 6, 12, 26, R["sky"]); f.rect(3, 6, 12, 6, R["white"])
    f.rect(6, 12, 9, 17, R["asphalt"], shade=False); f.p(7, 18, R["ink"], shade=False)
    f.rect(7, 7, 7, 25, R["fog"], shade=False)
    return outlined(f)


def bench():
    f = fig(32, 16)
    f.rect(1, 3, 30, 5, R["brown"]); f.rect(1, 7, 30, 10, R["tan"])
    f.rect(1, 7, 30, 7, R["skin_lt"])
    for x in (3, 27):
        f.rect(x, 11, x + 1, 14, R["asphalt"])
    return outlined(f)


def mailbox():
    f = fig(16, 16)
    f.rect(4, 2, 11, 10, R["navy"]); f.rect(4, 2, 11, 3, R["denim"])
    f.rect(5, 5, 10, 5, R["ink"], shade=False)
    f.rect(6, 11, 9, 14, R["navy"])
    return outlined(f)


def street_lamp(on):
    f = fig(16, 32)
    f.rect(7, 6, 8, 30, R["asphalt"]); f.rect(6, 29, 9, 30, R["asphalt"])
    f.rect(4, 2, 11, 5, R["asphalt"])
    f.rect(5, 5, 10, 6, R["yellow"] if on else R["slate"])
    img = outlined(f)
    if on:
        px = img.load()
        for y in range(7, 14):
            for x in range(16):
                if px[x, y][3] == 0 and abs(x - 7.5) < (y - 5) * 0.8:
                    px[x, y] = (*hex2rgb(R["amber"]), 50)
    return img


def lamp_dark(on):
    """暗面：亮着的灯是白洞，灭了的灯什么都不是。"""
    img = remap_image(street_lamp(False), ENV_DARK_MAP)
    if on:
        px = img.load()
        for y in range(0, 14):
            for x in range(16):
                r = math.hypot(x - 7.5, y - 5.5)
                if r < 2.5:
                    px[x, y] = (*hex2rgb(D["hole"]), 255)
                elif r < 5 and px[x, y][3] < 255:
                    px[x, y] = (*hex2rgb(D["ghost"]), 150)
                elif r < 7.5 and px[x, y][3] == 0:
                    px[x, y] = (*hex2rgb(D["ghost"]), 50)
    return img


def police_steps():
    t = Tile(fill=R["fog"])
    for y in (4, 9, 14):
        t.rect(0, y, 15, y, R["slate"]); t.rect(0, y - 1, 15, y - 1, R["white"])
    return t.img


def flagpole():
    f = fig(16, 32)
    f.rect(7, 1, 7, 30, R["fog"])
    f.p(7, 0, R["yellow"])
    f.rect(8, 2, 14, 7, R["red"])
    for y in (3, 5, 7):
        f.rect(8, y, 14, y, R["white"], shade=False)
    f.rect(8, 2, 10, 4, R["navy"], shade=False)
    f.rect(5, 30, 9, 30, R["slate"])
    return outlined(f)


def build_main_street():
    s = Set("tiles_main_street")
    s.add_obj("sign_rocket", neon("rocket", True))
    s.add_obj("sign_rocket_off", neon("rocket", False))
    s.add_obj("sign_photo", neon("photo", True))
    s.add_obj("sign_hardware", neon("hardware", True))
    s.add_obj("sign_police", neon("police", True))
    s.add_obj("sign_soda", neon("soda", True), dark=soda_dark(0))
    s.add_obj("sign_soda_flicker", neon("soda", False), dark=soda_dark(1))
    s.anim("sign_soda_0_0_flicker", ["sign_soda_0_0", "sign_soda_flicker_0_0"], 3)
    s.anim("sign_soda_0_1_flicker", ["sign_soda_0_1", "sign_soda_flicker_0_1"], 3)
    s.add_obj("window_photo", shop_window("photo"))
    s.add_obj("window_shop", shop_window("plain"))
    s.add_obj("phone_booth", phone_booth())
    s.add_obj("bench", bench())
    s.add("mailbox", mailbox())
    s.add_obj("street_lamp", street_lamp(True), dark=lamp_dark(True))
    s.add("police_steps", police_steps())
    s.add_obj("flagpole", flagpole())
    return s.write("店招用图形不写字。汽水霓虹坏了一半：sign_soda 和 sign_soda_flicker 两帧交替（暗面是不稳定的暗红雾）；路灯暗面是白洞")


def soda_dark(k):
    """汽水招牌在暗面里是不稳定的暗红雾。"""
    img = Image.new("RGBA", (32, 16))
    px = img.load()
    rnd = random.Random(30 + k)
    for y in range(16):
        for x in range(32):
            r = math.hypot((x - 15.5) / 1.8, y - 7.5)
            v = 1 - r / 8 + rnd.uniform(-0.15, 0.15) - 0.25 * k
            if v > 0.55:
                px[x, y] = (*hex2rgb(D["redmist_lt"]), 200)
            elif v > 0.3:
                px[x, y] = (*hex2rgb(D["redmist"]), 150)
            elif v > 0.05:
                px[x, y] = (*hex2rgb(D["blood"]), 80)
    return img


# ---------------------------------------------------------------- 9. 松林边缘
def guard_booth():
    f = fig(48, 32)
    f.rect(2, 4, 45, 30, R["cream"])
    f.rect(0, 1, 47, 4, R["slate"])
    f.rect(6, 9, 21, 18, R["denim"]); f.rect(6, 9, 21, 9, R["sky"])
    f.rect(13, 9, 14, 18, R["fog"], shade=False)
    f.rect(28, 12, 37, 30, R["olive"]); f.p(35, 21, R["amber"], shade=False)
    f.rect(2, 26, 45, 26, R["skin_lt"], shade=False)
    f.rect(40, 7, 43, 10, R["red"])  # 门禁灯
    return outlined(f)


def guard_booth_dark():
    """暗面：岗亭倒塌，只剩一面倒在地上的墙（烧印点）。"""
    f = Fig(48, 32)
    f.rect(1, 14, 46, 28, D["slate"])
    f.rect(1, 14, 46, 15, D["gray"])
    for x0 in (6, 22, 36):
        f.rect(x0, 18, x0 + 6, 24, D["slate_dk"])
    for x, y in ((3, 30), (10, 29), (40, 30), (20, 31), (30, 30)):
        f.p(x, y, D["gray_dk"])
    f.rect(8, 8, 12, 12, D["slate_dk"]); f.rect(34, 10, 37, 12, D["slate_dk"])  # 碎块
    return f.render(outline=D["deep"], shade=False)


def cabin(part):
    t = Tile(fill=R["brown"])
    for y in range(0, 16, 4):
        t.rect(0, y + 3, 15, y + 3, R["brown_dk"]); t.rect(0, y, 15, y, R["tan"])
        t.p(0, y + 1, R["skin_md"]); t.p(15, y + 2, R["brown_dk"])
    if part == "window":
        t.rect(2, 2, 13, 12, R["brown_dk"]); t.rect(3, 3, 12, 11, R["ink"])
        for x, y in ((3, 3), (4, 3), (5, 3), (3, 4), (3, 5), (12, 11), (11, 11), (12, 10), (10, 4), (11, 3)):
            t.p(x, y, R["sky"])  # 残留的碎玻璃
    if part == "hook":
        t.rect(7, 2, 8, 3, R["slate"]); t.p(9, 4, R["slate"]); t.p(9, 5, R["slate"]); t.p(8, 6, R["slate"])
    return t.img


def sedan():
    f = fig(48, 16)
    f.rect(1, 7, 46, 12, R["ink"]); f.rect(10, 2, 34, 7, R["ink"])
    f.rect(12, 3, 21, 6, R["slate"]); f.rect(23, 3, 32, 6, R["slate"])
    f.rect(1, 7, 46, 7, R["asphalt"], shade=False)
    for x in (7, 37):
        f.rect(x, 11, x + 5, 14, R["asphalt"]); f.rect(x + 2, 12, x + 3, 13, R["fog"], shade=False)
    f.p(46, 9, R["amber"], shade=False); f.p(1, 9, R["red"], shade=False)
    return f.render(outline=R["umber"])


def build_forest_edge():
    s = Set("tiles_forest_edge")
    s.add_obj("guard_booth", guard_booth(), dark=guard_booth_dark())
    s.add("cabin_wall", cabin("wall"))
    s.add("cabin_window_broken", cabin("window"))
    s.add("cabin_hook", cabin("hook"))
    s.add_obj("black_sedan", sedan())
    return s.write("岗亭 3×2（暗面是倒下的墙，烧印点）；黑色轿车 3×1")


# ---------------------------------------------------------------- 10. 北岭外围
def tower_leg():
    f = fig(16, 32)
    f.rect(2, 0, 3, 31, R["slate"]); f.rect(12, 0, 13, 31, R["slate"])
    for y in range(2, 30, 8):
        f.line(3, y, 12, y + 7, R["asphalt"]); f.line(12, y, 3, y + 7, R["asphalt"])
    f.rect(1, 29, 14, 31, R["fog"])
    return outlined(f)


def inverted_pool():
    """暗面：水塔里的显影池倒挂在空中。112×80。以斯拉被困版精灵另外叠上去。"""
    W, H = 112, 80
    img = Image.new("RGBA", (W, H))
    px = img.load()
    rnd = random.Random(77)
    cx = W / 2
    for y in range(H):
        for x in range(W):
            # 倒置的水塔：上宽（池底朝天）下窄，顶上是支腿伸向天空
            top, bottom = 18, 66
            if top <= y <= bottom:
                half = 46 - (y - top) * 0.35
                if abs(x - cx) <= half:
                    edge = abs(x - cx) > half - 2 or y in (top, top + 1, bottom)
                    if edge:
                        px[x, y] = (*hex2rgb(D["ink"]), 255)
                    else:
                        # 里面的显影液：冷白微光，越往下越亮
                        v = (y - top) / (bottom - top) + rnd.uniform(-0.08, 0.08)
                        c = D["teal_dk"] if v < 0.35 else D["teal"] if v < 0.6 else D["teal_lt"] if v < 0.85 else D["ghost"]
                        px[x, y] = (*hex2rgb(c), 235)
            if 0 <= y < top:
                for lx in (cx - 34, cx - 12, cx + 12, cx + 34):
                    if abs(x - (lx + (lx - cx) * (top - y) / top * 0.3)) < 1.5:
                        px[x, y] = (*hex2rgb(D["slate"]), 255)
            if y > bottom and abs(x - cx) < 4 and y < bottom + 10:  # 向下滴落的液柱
                px[x, y] = (*hex2rgb(D["ghost"]), max(0, 200 - (y - bottom) * 20))
    for _ in range(40):  # 液面里的灰絮
        x, y = rnd.randrange(14, W - 14), rnd.randrange(24, 64)
        if px[x, y][3] > 200:
            px[x, y] = (*hex2rgb(D["ash_lt"]), 255)
    return img


def broken_lamp(on):
    img = street_lamp(on)
    if not on:
        px = img.load()
        px[6, 6] = (*hex2rgb(R["amber"]), 255)  # 灯丝残光
    return img


def dock(part):
    t = Tile(fill=R["slate"])
    if part == "edge":
        t.rect(0, 0, 15, 9, R["fog"]); t.rect(0, 10, 15, 11, R["mustard"]); t.rect(0, 12, 15, 15, R["asphalt"])
        for x in range(0, 16, 4):
            t.rect(x, 10, x + 1, 11, R["ink"])
    else:  # 卷帘门
        for y in range(0, 16, 2):
            t.rect(0, y, 15, y, R["fog"])
    return t.img


def pump_house():
    f = fig(32, 32)
    f.rect(1, 6, 30, 30, R["brick"] if False else R["red"])
    for y in range(8, 30, 4):
        f.rect(1, y, 30, y, R["maroon"], shade=False)
    f.rect(0, 3, 31, 6, R["asphalt"])
    f.rect(11, 16, 20, 30, R["slate"]); f.p(19, 23, R["fog"], shade=False)
    f.rect(24, 10, 26, 30, R["fog"]); f.rect(22, 10, 26, 11, R["fog"])  # 管道
    f.rect(4, 10, 8, 14, R["ink"])
    return outlined(f)


def white_van():
    f = fig(48, 32)
    f.rect(1, 6, 36, 26, R["white"]); f.rect(36, 12, 46, 26, R["white"])
    f.rect(38, 13, 44, 18, R["sky"])
    f.rect(1, 6, 36, 7, R["cream"], shade=False)
    f.rect(4, 15, 32, 16, R["fog"], shade=False)  # 车身腰线（没有标志）
    for x in (6, 34):
        f.rect(x, 24, x + 6, 30, R["ink"]); f.rect(x + 2, 26, x + 4, 28, R["fog"], shade=False)
    f.p(46, 22, R["amber"], shade=False)
    return outlined(f)


def build_northridge():
    s = Set("tiles_northridge")
    s.add_obj("water_tower_leg", tower_leg())
    pool = inverted_pool()
    blank = Image.new("RGBA", pool.size)
    s.add_obj("inverted_pool", blank, dark=pool)
    s.add_obj("broken_lamp", broken_lamp(True), dark=lamp_dark(True))
    s.add_obj("broken_lamp_off", broken_lamp(False), dark=lamp_dark(False))
    s.anim("broken_lamp_0_0_flicker", ["broken_lamp_0_0", "broken_lamp_off_0_0", "broken_lamp_0_0", "broken_lamp_0_0",
                                       "broken_lamp_off_0_0"], 6)
    s.add("dock_edge", dock("edge"))
    s.add("dock_door", dock("door"))
    s.add_obj("pump_house", pump_house())
    s.add_obj("white_van", white_van())
    return s.write("inverted_pool 7×5 只有暗面有图（现实版透明）；坏路灯 broken_lamp / broken_lamp_off 交替闪")


def build():
    E = []
    for fn in (build_wall, build_forest, build_school, build_noise, build_furniture, build_fence,
               build_backroom, build_main_street, build_forest_edge, build_northridge):
        E += fn()
    E += build_arcade_screens()
    return E


def build_arcade_screens():
    sb = SheetBuilder("fx_arcade_screens", 12, 10, "real")
    for game in ("rocket", "mole"):
        ids = [sb.add(arcade_screen(game, k), f"{game}_{k}") for k in range(3)]
        sb.anim(game, ids, 4)
    return [sb.write("fx", note="叠在街机屏幕位置（街机瓦片左上 +2,+7）。火箭邮差 / 地鼠大夫，都是原创小游戏")]
