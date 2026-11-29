"""第一章打磨（2026-11-29 云端美术会话）。

全部是新增资源，只往清单末尾追加，不动已有图集的帧号：
1. tiles_ground_trans      地面转角过渡（草地 / 土路 / 人行道 / 柏油两两之间），16×16，带 _dark
2. spr_door_interior       室内门 16×32（木门、学校门，关 / 半开 / 开 / 锁），带 _dark
3. spr_locker_hide         躲进储物柜的过场 16×32，带 _dark
4. fx_closeup_finger_theo  西奥指尖发灰特写（现实层，可恢复）
   fx_closeup_finger_ezra  以斯拉手指褪色特写（暗面，裹在胶片薄膜里）
5. ui_title_logo           标题字"雾松镇"：原创像素字形（不用任何字体文件），带底片倒影
   （ui_title_card 在 gen_ui.py 里改为调用这里的字形，帧尺寸不变）
"""
from __future__ import annotations

import math
import random
import zlib

from PIL import Image

from pixlib import (REAL as R, DARK as D, ENV_DARK_MAP, SHADE, Fig, SheetBuilder, hex2rgb,
                    remap_image, grain, char_dark)
from gen_tiles import grass, dirt, sidewalk, asphalt
from gen_tiles_ch1 import lift_dark

T = 16


def rgba(h, a=255):
    return (*hex2rgb(h), a)


# ================================================================ 1. 地面转角过渡
# 优先级高的材质压在低的上面：草地 > 土路 > 人行道 > 柏油。
# 过渡瓦片画在"低"材质的格子里，高材质从邻格伸进来 5 像素。
MATS = ("grass", "dirt", "sidewalk", "asphalt")
PAIRS = [("grass", "dirt"), ("grass", "sidewalk"), ("grass", "asphalt"),
         ("dirt", "sidewalk"), ("dirt", "asphalt"), ("sidewalk", "asphalt")]
DEPTH = 5
# 沿边的起伏（16 个值，两端固定为 0，保证相邻瓦片接缝对齐）
JAG = {
    "soft": [0, 0, 1, 1, 0, -1, 0, 1, 2, 1, 0, 0, -1, 0, 0, 0],
    "hard": [0] * 16,
}


def base_img(mat, seed):
    return {"grass": lambda: grass(seed), "dirt": lambda: dirt(seed + 3),
            "sidewalk": lambda: sidewalk(seed + 5), "asphalt": lambda: asphalt(seed + 7)}[mat]()


def edge_style(a, b):
    if a == "sidewalk":
        return "curb"        # 人行道高出柏油：有路缘石的立面
    if b == "sidewalk":
        return "soft_hard"   # 草 / 土压在人行道上：起伏边 + 石板边线
    return "soft"


def trans_mask(sides, corner, jag):
    """返回 16×16 的布尔表：True = 高材质 A。

    sides  : 'n' 's' 'w' 'e' 的组合（这几边的邻格是 A）
    corner : None 或 'nw' 'ne' 'sw' 'se'（只有这个斜角邻格是 A）
    """
    m = [[False] * T for _ in range(T)]
    for y in range(T):
        for x in range(T):
            d = {"n": y - jag[x], "s": (T - 1 - y) - jag[x], "w": x - jag[y], "e": (T - 1 - x) - jag[y]}
            if any(d[s] < DEPTH for s in sides):
                m[y][x] = True
    if len(sides) == 2:  # 外角：L 形内侧的直角磨圆
        sy = "n" if "n" in sides else "s"
        sx = "w" if "w" in sides else "e"
        for y in range(T):
            for x in range(T):
                ly = y if sy == "n" else T - 1 - y
                lx = x if sx == "w" else T - 1 - x
                if DEPTH <= ly < DEPTH + 3 and DEPTH <= lx < DEPTH + 3:
                    if math.hypot(lx - (DEPTH + 2.5), ly - (DEPTH + 2.5)) > 2.9:
                        m[y][x] = True
    if corner:
        cy = 0 if corner[0] == "n" else T - 1
        cx = 0 if corner[1] == "w" else T - 1
        for y in range(T):
            for x in range(T):
                if math.hypot(x - cx, y - cy) < DEPTH - 0.3 + (0.6 if (x + y) % 3 == 0 else 0):
                    m[y][x] = True
    return m


def trans_tile(a, b, sides, corner, seed):
    style = edge_style(a, b)
    jag = JAG["hard" if style == "curb" else "soft"]
    A, B = base_img(a, seed), base_img(b, seed + 11)
    m = trans_mask(sides, corner, jag)
    out = B.copy()
    op, ap = out.load(), A.load()
    for y in range(T):
        for x in range(T):
            if m[y][x]:
                op[x, y] = ap[x, y]

    def isA(x, y):
        return 0 <= x < T and 0 <= y < T and m[y][x]

    line = {"dirt": R["brown_dk"], "asphalt": R["umber"], "sidewalk": R["slate"]}[b]
    for y in range(T):
        for x in range(T):
            if m[y][x]:
                continue
            up = isA(x, y - 1) or (y == 0 and "n" in sides)
            near4 = isA(x - 1, y) or isA(x + 1, y) or isA(x, y - 1) or isA(x, y + 1)
            if style == "curb":
                # 人行道在上方：立面 3 像素（亮边、石面、阴影）；左右 / 下方只有一条暗线
                k = next((k for k in range(1, 4) if isA(x, y - k)), 0)
                if k == 1:
                    op[x, y] = rgba(R["cream"])
                elif k == 2:
                    op[x, y] = rgba(R["slate"])
                elif k == 3:
                    op[x, y] = rgba(R["umber"])
                elif near4:
                    op[x, y] = rgba(R["slate"])
            elif near4:
                # 软边：A 下方投影更深一些
                op[x, y] = rgba(line if not up else SHADE.get(line, line))
    if style != "curb" and a == "grass":
        # 草地边缘伸出几根草尖
        rnd = random.Random(seed * 7 + len(sides))
        for _ in range(5):
            x, y = rnd.randrange(T), rnd.randrange(T)
            if not m[y][x] and (isA(x, y - 1) or isA(x - 1, y) or isA(x + 1, y) or isA(x, y + 1)):
                op[x, y] = rgba(R["moss"])
    return out


TRANS_SHAPES = ([(f"edge_{s}", s, None) for s in "nswe"] +
                [(f"out_{c}", c, None) for c in ("nw", "ne", "sw", "se")] +
                [(f"in_{c}", "", c) for c in ("nw", "ne", "sw", "se")])


def build_ground_trans():
    real = SheetBuilder("tiles_ground_trans", T, T, "real", cols=12)
    dark = SheetBuilder("tiles_ground_trans_dark", T, T, "dark", cols=12)
    for pi, (a, b) in enumerate(PAIRS):
        for si, (shape, sides, corner) in enumerate(TRANS_SHAPES):
            name = f"{a}_{b}_{shape}"
            img = trans_tile(a, b, sides, corner, 40 + pi * 3)
            real.add(img, name)
            d = remap_image(img, ENV_DARK_MAP)
            dark.add(grain(d, zlib.crc32(name.encode()) % 997, amount=0.05), name)
    ts = {"tile_width": T, "tile_height": T, "margin": 0, "spacing": 0, "columns": 12}
    note = ("地面过渡：<高>_<低>_<形状>，画在'低'材质的格子里。优先级 grass > dirt > sidewalk > asphalt。"
            "edge_n = 北邻是高材质；out_nw = 北、西邻都是高材质（低材质的外角）；"
            "in_nw = 北、西邻都是低材质、只有西北斜角是高材质（低材质的内角）。自动铺规则见 style_guide 7.2")
    return [real.write("tiles", tileset=ts, note=note),
            dark.write("tiles", tileset=ts, dark_of="tiles_ground_trans", note=note)]


PRIORITY = {m: i for i, m in enumerate(reversed(MATS))}  # asphalt 0 … grass 3


def pick_trans(get, x, y):
    """自动铺规则的参考实现（给关卡会话照着写 JS）。

    get(x, y) 返回该格的地面材质（MATS 之一，或 None = 不参与过渡）。
    返回帧名，或 None（用普通瓦片）。
    """
    b = get(x, y)
    if b not in PRIORITY:
        return None
    orth = {"n": (0, -1), "s": (0, 1), "w": (-1, 0), "e": (1, 0)}
    diag = {"nw": (-1, -1), "ne": (1, -1), "sw": (-1, 1), "se": (1, 1)}
    nb = lambda d: get(x + d[0], y + d[1])
    higher = lambda m: m in PRIORITY and PRIORITY[m] > PRIORITY[b]
    # 1. 先看上下左右：取优先级最高的那种高材质
    cand = [nb(d) for d in orth.values() if higher(nb(d))]
    if cand:
        a = max(cand, key=PRIORITY.get)
        sides = "".join(k for k, d in orth.items() if nb(d) == a)
        if len(sides) == 1:
            return f"{a}_{b}_edge_{sides}"
        if sides in ("nw", "ne", "sw", "se"):
            return f"{a}_{b}_out_{sides}"
        # 对边 / 三边 / 四边：单格太窄，退化成第一条边（关卡最好避免这种一格宽的低材质）
        return f"{a}_{b}_edge_{sides[0]}"
    # 2. 再看四个斜角
    cand = [nb(d) for d in diag.values() if higher(nb(d))]
    if cand:
        a = max(cand, key=PRIORITY.get)
        c = next(k for k, d in diag.items() if nb(d) == a)
        return f"{a}_{b}_in_{c}"
    return None


DEMO = [
    "....................",
    "..::::::::..........",
    "..::::::::....___...",
    "..::....::....___...",
    "..::....::....___...",
    "..::::::::..........",
    "......:::...........",
    "____________________",
    "____________________",
    "====================",
    "====================",
    "===:::==============",
]


def autotile_demo(dark=False):
    """用 pick_trans 铺一张示例图，检查接缝。"""
    M = {".": "grass", ":": "dirt", "_": "sidewalk", "=": "asphalt"}
    H, W = len(DEMO), len(DEMO[0])
    get = lambda x, y: M[DEMO[y][x]] if 0 <= x < W and 0 <= y < H else None
    plain = {"grass": grass(1), "dirt": dirt(7), "sidewalk": sidewalk(13), "asphalt": asphalt(15)}
    img = Image.new("RGBA", (W * T, H * T))
    for y in range(H):
        for x in range(W):
            n = pick_trans(get, x, y)
            if n:
                a, b = n.split("_")[:2]
                shape = n[len(a) + len(b) + 2:]
                kind, d = shape.split("_")
                sides, corner = (d, None) if kind != "in" else ("", d)
                t = trans_tile(a, b, sides, corner, 40 + PAIRS.index((a, b)) * 3)
            else:
                t = plain[get(x, y)]
            if dark:
                t = remap_image(t, ENV_DARK_MAP)
            img.paste(t, (x * T, y * T))
    return img


# ================================================================ 2. 室内门 16×32
# 和 tiles_common_interior 的 doorframe_* 对齐：门框 x1..14、从 y2 开始；框外透明，露出墙。
def door_img(kind, state, dark=False):
    """kind: wood / school；state: closed / ajar / open / locked。"""
    f = Fig(16, 32)
    frame_c = R["brown_dk"]
    f.rect(1, 2, 14, 31, frame_c)
    f.rect(1, 2, 14, 3, R["tan"])  # 门楣亮边
    inner = (3, 4, 12, 31)
    panel = R["brown"] if kind == "wood" else R["denim"]
    panel_hl = R["tan"] if kind == "wood" else R["sky"]
    panel_dk = R["brown_dk"] if kind == "wood" else R["navy"]
    x0, y0, x1, y1 = inner
    # 门洞里：暗色的另一间屋子，下面露出地板
    f.rect(x0, y0, x1, y1, R["umber"], shade=False)
    f.rect(x0, 22, x1, y1, R["brown"], shade=False)
    f.rect(x0, 22, x1, 22, R["brown_dk"], shade=False)
    if state in ("closed", "locked"):
        f.rect(x0, y0, x1, y1, panel)
        f.rect(x0, y0, x1, y0, panel_hl, shade=False)
        if kind == "wood":
            f.rect(5, 6, 10, 13, panel_dk, shade=False); f.rect(6, 7, 9, 12, panel_hl, shade=False)
            f.rect(5, 17, 10, 27, panel_dk, shade=False); f.rect(6, 18, 9, 26, panel_hl, shade=False)
        else:
            # 学校门：夹丝玻璃小窗 + 踢脚铁皮
            f.rect(5, 6, 10, 13, R["ink"], shade=False); f.rect(6, 7, 9, 12, R["sky"], shade=False)
            for yy in (8, 10, 12):
                f.p(6 + yy % 4, yy, R["fog"], shade=False)
            f.p(6, 7, R["white"], shade=False)
            f.rect(x0, 27, x1, 30, R["fog"], shade=False); f.rect(x0, 27, x1, 27, R["white"], shade=False)
        f.rect(11, 17, 11, 18, R["amber"], shade=False)  # 门把手
        f.p(11, 19, R["mustard"], shade=False)
        if state == "locked":  # 门把下方挂锁 + 一截链子
            f.rect(9, 19, 12, 22, R["mustard"], shade=False); f.rect(10, 20, 11, 20, R["ink"], shade=False)
            f.p(10, 17, R["fog"], shade=False); f.p(12, 17, R["fog"], shade=False); f.p(13, 18, R["fog"], shade=False)
    elif state == "ajar":
        # 门往里开了一半：门板变窄、透视成梯形，门缝里是黑的
        f.rect(x0, y0, x0 + 4, y1, panel)
        f.rect(x0, y0, x0 + 4, y0, panel_hl, shade=False)
        f.rect(x0 + 1, 7, x0 + 3, 13, panel_dk, shade=False)
        f.rect(x0 + 1, 17, x0 + 3, 27, panel_dk, shade=False)
        f.rect(x0 + 4, 17, x0 + 4, 18, R["amber"], shade=False)
        f.rect(x0 + 5, y0, x0 + 5, y1, R["ink"], shade=False)
    else:  # open：门板贴在左侧，只看得到一条边
        f.rect(x0, y0, x0 + 1, y1, panel)
        f.rect(x0 + 1, y0 + 1, x0 + 1, y1 - 1, panel_dk, shade=False)
    img = f.render()
    if dark:
        if state == "open":
            # 暗面：开着的门洞是虚空（和 doorframe_open_* 暗面版一致）
            px = img.load()
            for y in range(y0, y1 + 1):
                for x in range(x0 + 2, x1 + 1):
                    px[x, y] = rgba(D["void"])
            img = remap_image(img, ENV_DARK_MAP, default=lambda h: h)
            # 远处一点冷光
            px = img.load()
            px[8, 12] = rgba(D["slate_dk"]); px[8, 13] = rgba(D["slate_dk"])
            return lift_dark(grain(img, 77, 0.04))
        img = remap_image(img, ENV_DARK_MAP)
        img = grain(img, zlib.crc32(f"{kind}{state}".encode()) % 997, 0.05)
        img = lift_dark(img)  # 和暗面家具一样提亮一级（见 gen_tiles_ch1.LIFT_DARK）
    return img


def build_doors():
    out = []
    for dark in (False, True):
        key = "spr_door_interior" + ("_dark" if dark else "")
        sb = SheetBuilder(key, 16, 32, "dark" if dark else "real", cols=4)
        ids = {}
        for kind in ("wood", "school"):
            for state in ("closed", "ajar", "open", "locked"):
                ids[f"{kind}_{state}"] = sb.add(door_img(kind, state, dark), f"{kind}_{state}")
        for kind in ("wood", "school"):
            sb.anim(f"{kind}_opening", [ids[f"{kind}_closed"], ids[f"{kind}_ajar"], ids[f"{kind}_open"]], 12, 0)
            sb.anim(f"{kind}_closing", [ids[f"{kind}_open"], ids[f"{kind}_ajar"], ids[f"{kind}_closed"]], 12, 0)
        extra = {"origin": [0.5, 0.75],
                 "note": "门对象精灵，16×32。放在门对象所在格（U）的格中心，origin [0.5, 0.75]，"
                         "上半盖住上面那格的 doorframe_*_top。框外透明，露出墙。学校地图用 school_*，其余用 wood_*；"
                         "door_locked 未开时用 *_locked"}
        if dark:
            extra["dark_of"] = "spr_door_interior"
        out.append(sb.write("sprites", **extra))
    return out


# ================================================================ 3. 躲进储物柜 16×32
# 帧尺寸和 tiles_school 的 locker_top + locker_bottom 拼起来一样，直接盖在柜子上播放。
def kid_back(f, x0, y0, col, h=14):
    """柜子里的孩子剪影（背影，头 + 肩），x0,y0 为头顶左上。"""
    f.rect(x0 + 2, y0, x0 + 6, y0 + 4, col)
    f.rect(x0 + 1, y0 + 1, x0 + 7, y0 + 3, col)
    f.rect(x0, y0 + 5, x0 + 8, y0 + h, col)


def locker_frame(state, kid=None, eyes=False):
    """state: closed / ajar / open；kid: None / 'step' / 'in'。"""
    f = Fig(16, 32)
    f.rect(1, 1, 14, 30, R["denim"])
    f.rect(1, 1, 14, 1, R["sky"])
    f.rect(1, 29, 14, 30, R["navy"])
    # 柜内
    f.rect(3, 3, 12, 28, R["umber"], shade=False)
    f.rect(3, 3, 12, 4, R["brown_dk"], shade=False)
    f.rect(4, 12, 11, 12, R["fog"], shade=False)
    silhouette = []
    if kid == "in":
        silhouette = [(4, 13)]
    elif kid == "step":
        silhouette = [(5, 15)]
    if state == "open":
        f.rect(5, 6, 7, 11, R["red"], shade=False)  # 挂着的外套
        f.rect(0, 2, 1, 29, R["sky"])                # 门板侧面
    elif state == "ajar":
        f.rect(5, 6, 7, 11, R["red"], shade=False)
        f.rect(3, 2, 7, 29, R["denim"])              # 门板转到一半，盖住左半边
        f.rect(3, 2, 7, 2, R["sky"], shade=False)
        for y in (5, 7, 9):
            f.rect(4, y, 6, y, R["navy"], shade=False)
        f.rect(8, 3, 8, 28, R["ink"], shade=False)
    else:
        f.rect(3, 3, 12, 28, R["denim"], shade=False)
        for y in (4, 6, 8):
            f.rect(4, y, 11, y, R["navy"] if not kid else R["ink"], shade=False)
        f.rect(11, 15, 12, 17, R["fog"], shade=False)
        f.rect(6, 22, 9, 23, R["cream"], shade=False)
        if eyes:  # 通风缝里一对反光的眼睛
            f.p(6, 6, R["white"], shade=False); f.p(9, 6, R["white"], shade=False)
    img = f.render()
    return img, silhouette, state


def paint_kid(img, silhouette, state, col):
    if not silhouette or state == "closed":  # 关着门看不见里面，只靠通风缝变暗 / 眼睛提示有人
        return img
    f = Fig(16, 32)
    for (x0, y0) in silhouette:
        kid_back(f, x0, y0, col)
    k = f.render(outline=None, shade=False)
    if state == "ajar":  # 半开时左半边被门板挡住
        kp = k.load()
        for y in range(32):
            for x in range(0, 9):
                kp[x, y] = (0, 0, 0, 0)
    out = img.copy()
    out.alpha_composite(k)
    return out


LOCKER_SEQ = [  # (帧名, 柜门, 孩子, 眼睛)
    ("closed", "closed", None, False),
    ("ajar", "ajar", None, False),
    ("open", "open", None, False),
    ("open_step", "open", "step", False),
    ("open_in", "open", "in", False),
    ("ajar_in", "ajar", "in", False),
    ("closed_in", "closed", "in", False),
    ("closed_in_eyes", "closed", "in", True),
]


def dark_like_tile(img, tile):
    """暗面版：上下两半分别用 tiles_school 同名瓦片的颗粒种子，保证和柜子瓦片逐像素一致。"""
    out = Image.new("RGBA", img.size)
    for half, y in (("top", 0), ("bottom", 16)):
        part = remap_image(img.crop((0, y, 16, y + 16)), ENV_DARK_MAP)
        part = grain(part, zlib.crc32(("tiles_school" + f"{tile}_{half}").encode()) % 997, amount=0.05)
        out.paste(lift_dark(part), (0, y))
    return out


def build_locker_hide():
    out = []
    for dark in (False, True):
        key = "spr_locker_hide" + ("_dark" if dark else "")
        sb = SheetBuilder(key, 16, 32, "dark" if dark else "real", cols=8)
        ids = {}
        for name, st, kid, eyes in LOCKER_SEQ:
            img, sil, state = locker_frame(st, kid, eyes)
            if dark:
                img = dark_like_tile(img, "locker_open" if st == "open" else "locker")
                if eyes:  # 暗面里眼睛也不是纯白（纯白只给光源）
                    px = img.load(); px[6, 6] = rgba(D["ghost"]); px[9, 6] = rgba(D["ghost"])
                img = paint_kid(img, sil, state, D["deep"])
            else:
                img = paint_kid(img, sil, state, R["ink"])
            ids[name] = sb.add(img, name)
        i = ids
        sb.anim("enter", [i["closed"], i["ajar"], i["open"], i["open_step"], i["open_in"], i["ajar_in"],
                          i["closed_in"]], 10, 0)
        sb.anim("exit", [i["closed_in"], i["ajar_in"], i["open_in"], i["open_step"], i["open"], i["ajar"],
                         i["closed"]], 10, 0)
        sb.anim("hidden_idle", [i["closed_in"]] * 5 + [i["closed_in_eyes"]] * 2, 4, -1)
        extra = {"origin": [0.5, 0.75],
                 "note": "躲柜过场，16×32，盖在 locker_top+locker_bottom 上播放（原点同门：格中心 + origin [0.5, 0.75]）。"
                         "enter 7 帧 10fps：第 3 帧（open_step）开始时把角色精灵淡出 / 隐藏；exit 第 4 帧（open_step）时让角色出现在柜前。"
                         "躲着时循环 hidden_idle（通风缝里偶尔一闪眼睛）。剪影是通用孩子背影，不分角色"}
        if dark:
            extra["dark_of"] = "spr_locker_hide"
        out.append(sb.write("sprites", **extra))
    return out


# ================================================================ 4. 手指发灰特写
CW, CH = 128, 72


def closeup_bg(dark):
    img = Image.new("RGBA", (CW, CH), rgba(D["ink"] if dark else R["umber"]))
    px = img.load()
    rnd = random.Random(5 if dark else 6)
    for _ in range(140):
        x, y = rnd.randrange(CW), rnd.randrange(CH)
        px[x, y] = rgba((D["slate_dk"] if dark else R["brown_dk"]))
    # 边框：1 像素 ink + 1 像素亮边
    for x in range(CW):
        for y in (0, CH - 1):
            px[x, y] = rgba(D["deep"] if dark else R["ink"])
        px[x, 1] = rgba(D["slate"] if dark else R["brown"])
    for y in range(CH):
        for x in (0, CW - 1):
            px[x, y] = rgba(D["deep"] if dark else R["ink"])
    return img


def hand_fig(skin, sleeve, gray_stage, gray_col, gray_mid, spread=0):
    """手背朝上、手指朝右的右手特写（逻辑网格 = 输出像素）。

    gray_stage: 0 不发灰；1..3 从指尖往回褪色的长度
    返回 (Fig, owner)：owner[(x, y)] = (手指序号, 离指尖的距离)，手掌和袖子不在表里
    """
    f = Fig(CW, CH)
    sk_dk = SHADE.get(skin, skin)
    sl_dk = SHADE.get(sleeve, sleeve)
    # 袖子（左侧进画面），袖口略收
    for y in range(22, 58):
        f.rect(0, y, 24 if 24 <= y <= 55 else 22, y, sleeve)
    for y in range(26, 56, 6):
        f.rect(1, y, 19, y, sl_dk, shade=False)
    f.rect(21, 23, 23, 56, sl_dk, shade=False)
    # 手掌（手背）：圆角，指根处略宽
    for y in range(25, 56):
        half = 15 - max(0, abs(y - 40) - 11)
        x_end = 50 + (3 if 28 <= y <= 52 else 0)
        f.rect(25, y, x_end, y, skin)
    # 手背上的筋（两条淡线）
    for (y0, y1) in ((33, 31), (45, 47)):
        for x in range(30, 48):
            f.p(x, round(y0 + (y1 - y0) * (x - 30) / 18), sk_dk, shade=False) if x % 3 else None
    # 四指：从指根到指尖渐细，食指略上翘、小指略下垂
    fingers = [  # 指根中心, 指尖中心, 根宽, 尖宽
        ((52, 29), (90, 25 - spread * 2), 6.4, 5.0),
        ((53, 36), (98, 35 - spread), 6.6, 5.2),
        ((53, 43), (95, 45 + spread), 6.4, 5.0),
        ((52, 50), (85, 55 + spread * 2), 5.6, 4.4),
    ]
    owner = {}
    for k, ((bx, by), (tx, ty), w0, w1) in enumerate(fingers):
        L = math.hypot(tx - bx, ty - by)
        steps = int(L * 3)
        for i in range(steps + 1):
            t = i / steps
            cx, cy = bx + (tx - bx) * t, by + (ty - by) * t
            r = (w0 + (w1 - w0) * t) / 2
            for y in range(int(cy - r) - 1, int(cy + r) + 2):
                for x in range(int(cx - r) - 1, int(cx + r) + 2):
                    if math.hypot(x - cx, y - cy) <= r:
                        d = L * (1 - t)
                        if (x, y) not in owner or owner[(x, y)][1] > d:
                            owner[(x, y)] = (k, d)
                            f.p(x, y, skin)
    # 拇指：从手掌下缘往右下伸出
    bx, by, tx, ty = 36, 53, 60, 62
    L = math.hypot(tx - bx, ty - by)
    for i in range(int(L * 3) + 1):
        t = i / int(L * 3)
        cx, cy = bx + (tx - bx) * t, by + (ty - by) * t - math.sin(t * math.pi) * 2
        r = 3.6 - 1.0 * t
        for y in range(int(cy - r) - 1, int(cy + r) + 2):
            for x in range(int(cx - r) - 1, int(cx + r) + 2):
                if math.hypot(x - cx, y - cy) <= r:
                    d = L * (1 - t)
                    if (x, y) not in owner or owner[(x, y)][1] > d:
                        owner[(x, y)] = (4, d)
                        f.p(x, y, skin)
    # 手指之间：靠近指尖的一段挖空（描边会补成黑线），靠近指根的一段画阴影线
    for (x, y), (k, d) in list(owner.items()):
        for (nx, ny) in ((x, y + 1), (x + 1, y)):
            o = owner.get((nx, ny))
            if o and o[0] != k and k < 4 and o[0] < 4:
                if d < 26 and o[1] < 26:
                    f.erase(x, y); owner.pop((x, y), None)
                else:
                    f.p(x, y, sk_dk, shade=False)
                break
    # 指关节褶 + 指甲
    for (x, y), (k, d) in owner.items():
        if k < 4 and (abs(d - 13) < 0.6 or abs(d - 24) < 0.6) and (x + y) % 2 == 0:
            f.p(x, y, sk_dk, shade=False)
        if d < 4.2 and k < 5:
            (tx, ty) = fingers[k][1] if k < 4 else (tx, ty)
            if abs(y - ty) <= 1 and d > 0.8:
                f.p(x, y, R["cream"], shade=False)
    # 发灰：从指尖往回，分界处一像素过渡色
    if gray_stage:
        reach = {1: 5, 2: 11, 3: 20}[gray_stage]
        for (x, y), (k, d) in owner.items():
            if (x, y) not in f.px:
                continue
            if d < reach - 1.2:
                f.p(x, y, gray_col if f.px[(x, y)] in (skin, R["cream"]) else SHADE.get(gray_col, gray_col),
                    shade=f.px[(x, y)] == skin)
            elif d < reach:
                f.p(x, y, gray_mid)
    return f


def finger_theo(stage):
    img = closeup_bg(False)
    f = hand_fig(R["skin_lt"], R["sky"], stage, R["fog"], R["skin_md"])
    img.alpha_composite(f.render())
    return img


def finger_ezra(k):
    """暗面：以斯拉的手裹在胶片薄膜里，手指已经褪成灰色。k = 薄膜波动帧。"""
    img = closeup_bg(True)
    f = hand_fig(R["skin_lt"], R["fog"], 3, R["fog"], R["skin_md"], spread=1)
    h = remap_image(f.render(), {}, default=char_dark)
    # 褪色的部分半透明（和 spr_ezra_dark 的手一致）
    px = h.load()
    gray = {hex2rgb(char_dark(R["fog"])), hex2rgb(char_dark(SHADE.get(R["fog"], R["fog"])))}
    for y in range(CH):
        for x in range(60, CW):
            r, g, b, a = px[x, y]
            if a and (r, g, b) in gray:
                px[x, y] = rgba(D["pale"], 150)
    img.alpha_composite(h)
    # 胶片薄膜：斜向的反光条 + 上下两排齿孔，两帧错开
    film = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    fp = film.load()
    for y in range(2, CH - 1):
        for x in range(1, CW - 1):
            w = math.sin((x * 0.09 + y * 0.05) + k * 1.3) * 0.5 + 0.5
            if w > 0.85:
                fp[x, y] = rgba(D["ghost"], 60)
            elif w > 0.74:
                fp[x, y] = rgba(D["ash"], 32)
    for x in range(4 + k * 3, CW - 4, 9):
        for yy in (4, CH - 8):
            for dy in range(3):
                for dx in range(4):
                    fp[x + dx, yy + dy] = rgba(D["cbrown"], 200)
    img.alpha_composite(film)
    return img


def build_closeups():
    out = []
    sb = SheetBuilder("fx_closeup_finger_theo", CW, CH, "real", cols=4)
    ids = [sb.add(finger_theo(s), n) for s, n in ((0, "normal"), (1, "gray_1"), (2, "gray_2"), (3, "gray_3"))]
    sb.anim("fade", ids, 3, 0)
    sb.anim("recover", ids[::-1], 2, 0)
    out.append(sb.write("fx", note="第 4.3 节结尾（seg4_school n2 旁白）：西奥的指尖发灰几秒后恢复。"
                                     "建议放在屏幕上方居中（对话框之上），先播 fade，停 2 秒，再播 recover"))
    sb = SheetBuilder("fx_closeup_finger_ezra", CW, CH, "dark", cols=2)
    ids = [sb.add(finger_ezra(k), f"film_{k}") for k in range(2)]
    sb.anim("film", ids, 3, -1)
    out.append(sb.write("fx", note="第 6 段倒挂显影池（seg6_outskirts）：以斯拉的手指已经褪成灰色，裹在胶片薄膜里。循环 film"))
    return out


# ================================================================ 5. 标题字：雾松镇（原创像素字形）
# 每个字在 30×30 的格子里用笔画拼出来（不使用任何字体文件）。
# 风格：方头方尾的粗笔画、撇捺做成阶梯，路灯照亮的奶油→琥珀渐变，下三分之一被雾漫过。
# 刻意避开原著 Logo 的要素：没有衬线、没有红色霓虹描边、没有贯穿首尾的横条、没有放大的首尾字母。
GW = 36


def _stroke(m, pts, w):
    """折线笔画：pts 为点列，w 为笔画宽度（方笔头）。"""
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = max(abs(x1 - x0), abs(y1 - y0), 1)
        for i in range(n + 1):
            x = round(x0 + (x1 - x0) * i / n)
            y = round(y0 + (y1 - y0) * i / n)
            for dy in range(w):
                for dx in range(w):
                    if 0 <= x + dx < GW and 0 <= y + dy < GW:
                        m[y + dy][x + dx] = True


GLYPHS = {
    # 雾 = 雨字头 + 夂 + 力：笔画太密，直接手画 36×36 点阵
    "雾": """
.....##########################.....
.....##########################.....
................###.................
................###.................
.#################################..
.#################################..
.###............###............###..
.###..###.......###...###......###..
.###...###......###....###.....###..
.###............###............###..
.###..###.......###...###......###..
.###...###......###....###...#####..
....................................
............###.....................
...........################.........
..........#################.........
.........###...........###..........
........###..........###............
.......###.........###..............
................#####...............
..................#######...........
......................#######.......
..........................#######...
....................................
................###.................
....############################....
....############################....
....############################....
...............###...........###....
...............###...........###....
.............###.............###....
.............###.............###....
..........####...............###....
........####..............######....
......####................#####.....
.....###............................
""",
    # 松 = 木 + 公
    "松": [
        ([(0, 10), (14, 10)], 3),                      # 木：横
        ([(6, 0), (6, 33)], 3),                        # 木：竖
        ([(6, 14), (0, 26)], 3),                       # 木：撇
        ([(9, 14), (13, 19)], 3),                      # 木：点
        ([(23, 1), (17, 13)], 3),                      # 公：撇
        ([(26, 1), (33, 13)], 3),                      # 公：捺
        ([(25, 16), (18, 30)], 3),                     # 厶：撇折
        ([(18, 30), (33, 27)], 3),                     # 厶：提
        ([(28, 22), (33, 29)], 3),                     # 厶：点
    ],
    # 镇 = 钅 + 真
    "镇": [
        ([(5, 0), (0, 8)], 3),                         # 钅：撇
        ([(3, 7), (11, 7)], 2),                        # 钅：横
        ([(1, 14), (10, 14)], 2),                      # 钅：横
        ([(5, 7), (5, 30)], 3),                        # 钅：竖
        ([(1, 33), (11, 27)], 2),                      # 钅：提
        ([(14, 1), (34, 1)], 2),                       # 真：十字横
        ([(23, 0), (23, 5)], 3),                       # 真：十字竖
        ([(16, 6), (16, 24)], 2), ([(31, 6), (31, 24)], 2),  # 目：两竖
        ([(16, 6), (32, 6)], 2), ([(16, 12), (32, 12)], 2),
        ([(16, 18), (32, 18)], 2), ([(16, 24), (32, 24)], 2),  # 目：四横
        ([(13, 27), (34, 27)], 3),                     # 底横
        ([(20, 31), (16, 34)], 2),                     # 八：左点
        ([(27, 31), (32, 34)], 2),                     # 八：右点
    ],
}


def glyph_mask(ch):
    g = GLYPHS[ch]
    if isinstance(g, str):  # 手画点阵
        rows = g.strip().split("\n")
        assert len(rows) == GW and all(len(r) == GW for r in rows), ch
        return [[c == "#" for c in r] for r in rows]
    m = [[False] * GW for _ in range(GW)]
    for pts, w in g:
        _stroke(m, pts, w)
    return m


def title_logo(dark=False, reflection=True):
    """标题字：三个字 + 底片倒影。字高 36，含描边、投影、倒影。"""
    gap, pad = 10, 4
    W = pad * 2 + GW * 3 + gap * 2 + 2
    H = 80
    top = 4
    mask = [[False] * W for _ in range(H)]
    for i, ch in enumerate("雾松镇"):
        gm = glyph_mask(ch)
        ox = pad + i * (GW + gap)
        for y in range(GW):
            for x in range(GW):
                if gm[y][x]:
                    mask[top + y][ox + x] = True
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    px = img.load()
    on = lambda x, y: 0 <= x < W and 0 <= y < H and mask[y][x]
    pal = D if dark else R
    ink = D["deep"] if dark else R["ink"]
    drop = D["teal_dk"] if dark else R["maroon"]
    # 投影（右下 2 像素）+ 描边
    for y in range(H):
        for x in range(W):
            if mask[y][x]:
                continue
            if on(x - 2, y - 2) or on(x - 1, y - 2) or on(x - 2, y - 1):
                px[x, y] = rgba(drop)
    for y in range(H):
        for x in range(W):
            if mask[y][x]:
                continue
            if any(on(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1))):
                px[x, y] = rgba(ink)
    # 字面：上亮下暗（路灯从上面照），下三分之一被雾漫过
    if dark:
        bands = [(12, D["ash_lt"]), (22, D["ash"]), (99, D["pale"])]
        fog_c = D["teal_lt"]
    else:
        bands = [(12, R["cream"]), (22, R["yellow"]), (99, R["amber"])]
        fog_c = R["fog"]
    # 雾带：波浪分界，分界线上一排隔点过渡
    fog_line = [27 + round(1.5 * math.sin(x * 0.19) + math.sin(x * 0.06 + 1)) for x in range(W)]
    for y in range(H):
        for x in range(W):
            if not mask[y][x]:
                continue
            ly = y - top
            c = next(c for lim, c in bands if ly < lim)
            if ly > fog_line[x] or (ly == fog_line[x] and x % 2 == 0):
                c = fog_c
            px[x, y] = rgba(c)
    # 高光：每个字左上角一个亮点
    for i in range(3):
        ox = pad + i * (GW + gap)
        for y in range(GW):
            hit = next((x for x in range(GW) if mask[top + y][ox + x]), None)
            if hit is not None:
                px[ox + hit, top + y] = rgba(D["hole"] if dark else R["white"])
                break
    if reflection:
        # 底片倒影：上下翻转、颜色走负片、隔行扫描，越往下越淡
        y0 = top + GW + 4
        for y in range(y0, H):
            sy = top + GW - 1 - (y - y0)
            if sy < top:
                break
            k = (y - y0) / (H - y0)
            dim = 0.45 if (y - y0) % 2 else 1.0
            for x in range(W):
                xs = x + round(math.sin(y * 0.8) * 1)  # 水波一样轻微错位
                if 0 <= xs < W and mask[sy][xs]:
                    col = D["slate"] if not dark else R["brown"]
                    if (y - y0) < 6:
                        col = D["gray_dk"] if not dark else R["tan"]
                    px[x, y] = rgba(col, int(210 * (1 - k) * dim))
    return img


def build_title_logo():
    sb = SheetBuilder("ui_title_logo", *title_logo().size, "ui", cols=1)
    a = sb.add(title_logo(False), "real")
    b = sb.add(title_logo(True), "dark")
    sb.anim("glitch", [a, a, a, a, a, a, a, b, a, b], 10, -1)
    return [sb.write("ui", note="标题字\"雾松镇\"，原创像素字形（art/scripts/gen_polish.py 的 GLYPHS，用笔画拼成，不依赖字体文件）。"
                                 "real 为正常版，dark 为底片版；glitch 动画偶尔闪一下底片版。倒影已画在图里。"
                                 "建议在标题菜单用 2 倍整数缩放显示")]


# ================================================================ 汇总
def build():
    E = []
    E += build_ground_trans()
    E += build_doors()
    E += build_locker_hide()
    E += build_closeups()
    E += build_title_logo()
    return E
