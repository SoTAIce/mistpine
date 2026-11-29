"""基础 UI：对话框、名牌、选项光标、电量条、队员栏、标记、互动提示、线索板组件、d20、图例页、
对讲机通话框、被抓白屏、标题卡（占位）。"""
from __future__ import annotations

import math
import random
from pathlib import Path

from PIL import Image, ImageDraw

from pixlib import (REAL as R, DARK as D, Fig, SheetBuilder, hex2rgb, image_entry, from_ascii)
from gen_tiles import Tile, symbol_mask, SYMBOL_ORDER, periodic_noise


def rgba(h, a=255):
    return (*hex2rgb(h), a)


# ---------------------------------------------------------------- 对话框
DLG_W, DLG_H = 312, 56


def dialogue_real():
    t = Tile(DLG_W, DLG_H)
    t.rect(1, 0, DLG_W - 2, DLG_H - 1, R["ink"]); t.rect(0, 1, DLG_W - 1, DLG_H - 2, R["ink"])
    t.rect(1, 1, DLG_W - 2, DLG_H - 2, R["cream"])
    # 很淡的横线（旧笔记本纸），间距 13 像素，与建议字号 12 对齐
    for y in range(15, DLG_H - 3, 13):
        t.rect(4, y, DLG_W - 5, y, R["skin_lt"])
    t.rect(14, 2, 14, DLG_H - 3, R["orange"])  # 红色页边线
    # 底部和右侧纸张阴影
    t.rect(2, DLG_H - 3, DLG_W - 3, DLG_H - 3, R["skin_lt"])
    t.rect(DLG_W - 3, 2, DLG_W - 3, DLG_H - 3, R["skin_lt"])
    # 左侧装订孔
    for y in (10, 27, 44):
        t.rect(6, y, 8, y + 2, R["tan"]); t.p(7, y + 1, R["brown"])
    # 右下角翻页三角
    for i in range(5):
        t.rect(DLG_W - 12 + i, DLG_H - 8 + i, DLG_W - 8, DLG_H - 8 + i, None or R["tan"])
    return t.img


def dialogue_dark():
    rnd = random.Random(5)
    t = Tile(DLG_W, DLG_H)
    t.rect(0, 0, DLG_W - 1, DLG_H - 1, D["deep"])
    # 胶片齿孔带
    for y0 in (1, DLG_H - 6):
        t.rect(0, y0, DLG_W - 1, y0 + 4, D["void"])
        for x in range(4, DLG_W - 4, 9):
            t.rect(x, y0 + 1, x + 4, y0 + 3, D["slate"])
    t.rect(0, 6, DLG_W - 1, 6, D["slate_dk"]); t.rect(0, DLG_H - 7, DLG_W - 1, DLG_H - 7, D["slate_dk"])
    # 烧焦的边缘：左右两端不规则地被吃掉
    for y in range(DLG_H):
        for side in (0, 1):
            depth = rnd.choice((0, 1, 1, 2, 3)) + (2 if y % 11 < 3 else 0)
            for k in range(depth):
                x = k if side == 0 else DLG_W - 1 - k
                t.p(x, y, D["void"], 0)
            x = depth if side == 0 else DLG_W - 1 - depth
            t.p(x, y, rnd.choice((D["cbrown"], D["cbrown_dk"], D["redmist"])))
    return t.img


def name_plate(dark):
    w, h = 64, 13
    t = Tile(w, h)
    if dark:
        t.rect(0, 0, w - 1, h - 1, D["ash"]); t.rect(1, 1, w - 2, h - 2, D["slate_dk"])
        t.rect(2, h - 2, w - 3, h - 2, D["deep"])
    else:
        t.rect(1, 0, w - 2, h - 1, R["ink"]); t.rect(0, 1, w - 1, h - 2, R["ink"])
        t.rect(1, 1, w - 2, h - 2, R["mustard"]); t.rect(1, 1, w - 2, 1, R["yellow"])
        t.rect(1, h - 2, w - 2, h - 2, R["brown"])
    return t.img


def choice_cursor(k):
    rows = ["..kkkk..", ".kyyyyk.", "kyYYYYyk", "kyYkkYyk", "kyYYkYyk", "kyYkYYyk", ".kyyyyk.", "..kkkk.."]
    f = from_ascii(rows, {"k": R["ink"], "y": R["mustard"], "Y": R["yellow"]}, fig=Fig(8, 8))
    img = f.render(outline=None, shade=False)
    if k:
        out = Image.new("RGBA", (8, 8)); out.alpha_composite(img.crop((0, 0, 8, 7)), (1, 1)); return out
    return img


# ---------------------------------------------------------------- 电量条
def battery(cells, alert=False):
    w, h = 40, 12
    t = Tile(w, h)
    body = R["red"] if alert else R["ink"]
    # 手电筒形：左边灯头，右边筒身
    t.rect(0, 1, 5, 10, body); t.rect(1, 2, 4, 9, R["yellow"] if cells else R["slate"])
    t.rect(6, 3, 38, 8, body); t.rect(39, 4, 39, 7, body)
    t.rect(7, 4, 37, 7, R["asphalt"])
    for i in range(5):
        x = 8 + i * 6
        if i < cells:
            c = R["red"] if cells == 1 else (R["amber"] if cells == 2 else R["yellow"])
            t.rect(x, 4, x + 4, 7, c); t.rect(x, 4, x + 4, 4, R["white"] if cells > 2 else R["orange"])
    return t.img


# ---------------------------------------------------------------- 队员栏 / 标记 / 互动提示
def slot(active):
    t = Tile(20, 20)
    t.rect(1, 0, 18, 19, R["ink"]); t.rect(0, 1, 19, 18, R["ink"])
    t.rect(1, 1, 18, 18, R["asphalt"])
    if active:
        t.rect(0, 1, 19, 1, R["yellow"]); t.rect(1, 0, 18, 0, R["yellow"])
        t.rect(0, 18, 19, 18, R["yellow"]); t.rect(1, 19, 18, 19, R["yellow"])
        t.rect(0, 1, 0, 18, R["yellow"]); t.rect(19, 1, 19, 18, R["yellow"])
        t.rect(1, 1, 18, 1, R["amber"])
    return t.img


def head_from_sprite(sheet_frame):
    """从站立朝下帧裁出头部（上 17 行），放进 20×20 格子中央。"""
    head = sheet_frame.crop((0, 0, sheet_frame.width, 17))
    head = head.crop(head.getbbox())
    if head.height > 19:
        head = head.crop((0, head.height - 19, head.width, head.height))
    if head.width > 20:
        dx = (head.width - 20) // 2
        head = head.crop((dx, 0, dx + 20, head.height))
    out = Image.new("RGBA", (20, 20))
    out.alpha_composite(head, ((20 - head.width) // 2, 19 - head.height))
    return out


def mark_indicator(k):
    t = Tile(16, 16)
    pts = []
    for i in range(28):
        a = i / 28 * math.tau
        r = 6 + (0.6 if (i + k * 3) % 7 < 2 else 0)
        pts.append((round(7.5 + math.cos(a) * r), round(7.5 + math.sin(a) * r * 0.8)))
    for x, y in pts:
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            t.p(x + dx, y + dy, R["ink"])
    for x, y in pts:
        t.p(x, y, R["amber"])
    # 起笔的小尾巴
    t.p(12 + k, 2, R["amber"]); t.p(13 + k, 1, R["amber"])
    return t.img


KEYCAP = {"E": ["#####", "#....", "####.", "#....", "#####"],
          "A": [".###.", "#...#", "#####", "#...#", "#...#"]}


def prompt(letter, pressed, pad):
    t = Tile(16, 16)
    dy = 1 if pressed else 0
    face = R["fog"] if pad else R["cream"]
    t.rect(2, 1 + dy, 13, 12 + dy, R["ink"]); t.rect(1, 2 + dy, 14, 11 + dy, R["ink"])
    t.rect(2, 2 + dy, 13, 11 + dy, face)
    if not pressed:
        t.rect(2, 11, 13, 11, R["tan"] if not pad else R["slate"])
    t.p(7, 13 + dy, R["ink"]); t.p(8, 13 + dy, R["ink"]); t.p(7, 14 + dy, R["ink"]) if dy == 0 else None
    for y, row in enumerate(KEYCAP[letter]):
        for x, ch in enumerate(row):
            if ch == "#":
                t.p(5 + x, 4 + y + dy, R["green"] if False else R["ink"])
    return t.img


# ---------------------------------------------------------------- 线索板
def clueboard():
    W, H = 320, 180
    rnd = random.Random(3)
    n = periodic_noise(64, 8, 4)
    t = Tile(W, H)
    for y in range(H):
        for x in range(W):
            v = n(x % 64, y % 64) + rnd.random() * 0.35
            c = R["tan"] if v < 0.7 else (R["skin_md"] if v < 0.95 else R["brown"])
            t.p(x, y, c)
    for _ in range(900):
        t.p(rnd.randrange(W), rnd.randrange(H), rnd.choice((R["brown"], R["skin_lt"], R["brown_dk"])))
    # 木框
    for i, c in enumerate((R["ink"], R["brown_dk"], R["brown"], R["brown"], R["brown_dk"], R["umber"])):
        t.rect(i, i, W - 1 - i, i, c); t.rect(i, H - 1 - i, W - 1 - i, H - 1 - i, c)
        t.rect(i, i, i, H - 1 - i, c); t.rect(W - 1 - i, i, W - 1 - i, H - 1 - i, c)
    return t.img


def pin(t, x, y, c=R["red"]):
    t.rect(x - 1, y - 1, x + 1, y + 1, c); t.p(x - 1, y - 1, R["white"]); t.p(x, y + 2, R["umber"])


def clue_card():
    t = Tile(48, 32)
    t.rect(1, 2, 47, 31, R["umber"])  # 投影
    t.rect(0, 1, 46, 30, R["white"])
    for y in (10, 16, 22, 28):
        t.rect(2, y, 44, y, R["sky"])
    t.rect(0, 6, 46, 6, R["orange"])
    pin(t, 23, 2)
    return t.img


def photo_frame():
    t = Tile(56, 50)
    t.rect(1, 1, 55, 49, R["umber"])
    t.rect(0, 0, 54, 48, R["white"])
    t.rect(54, 0, 54, 48, R["cream"]); t.rect(0, 48, 54, 48, R["cream"])
    t.rect(3, 3, 51, 39, R["ink"])
    # 透明窗口 48×36 放照片
    for y in range(4, 40):
        for x in range(4, 52):
            t.px[x, y] = (0, 0, 0, 0)
    pin(t, 27, 1)
    return t.img


def deduction_card():
    t = Tile(64, 40)
    t.rect(1, 2, 63, 39, R["umber"])
    t.rect(0, 1, 62, 38, R["yellow"])
    t.rect(0, 1, 62, 7, R["mustard"])
    t.rect(0, 38, 62, 38, R["mustard"]); t.rect(62, 1, 62, 38, R["mustard"])
    for y in (15, 22, 29):
        t.rect(3, y, 59, y, R["amber"])
    pin(t, 31, 3, R["denim"])
    return t.img


def string(kind):
    t = Tile(8, 3)
    if kind == "loose":
        for x in range(8):
            if x % 4 < 3:
                t.p(x, 1, R["red"])
        t.p(1, 0, R["maroon"])
    elif kind == "solid":
        t.rect(0, 1, 7, 1, R["red"]); t.p(2, 0, R["orange"]); t.p(6, 2, R["maroon"])
    else:
        t.rect(0, 0, 7, 2, R["amber"]); t.rect(0, 1, 7, 1, R["white"])
    return t.img


# ---------------------------------------------------------------- d20
def d20(angle, rest=False):
    S = 32
    t = Tile(S, S)
    c = 15.5
    hexpts = [(c + 14 * math.cos(math.radians(a)), c + 14 * math.sin(math.radians(a)))
              for a in range(-90, 270, 60)]
    img = Image.new("RGBA", (S, S))
    dr = ImageDraw.Draw(img)
    dr.polygon(hexpts, fill=rgba(R["mustard"]), outline=rgba(R["ink"]))
    tri = [(c + 9 * math.cos(math.radians(a + angle)), c + 9 * math.sin(math.radians(a + angle)))
           for a in (-90, 30, 150)]
    dr.polygon(tri, fill=rgba(R["yellow"]), outline=rgba(R["brown"]))
    for i, p in enumerate(tri):  # 内三角顶点连到最近的外角，做出棱面
        q = min(hexpts, key=lambda h: (h[0] - p[0]) ** 2 + (h[1] - p[1]) ** 2)
        dr.line([p, q], fill=rgba(R["brown"]))
    if rest:
        dr.polygon(tri, fill=rgba(R["cream"]), outline=rgba(R["brown"]))
    # 去掉抗锯齿：Pillow 多边形本来就不抗锯齿；加一点高光
    img.putpixel((9, 6), rgba(R["white"])); img.putpixel((10, 6), rgba(R["white"]))
    return img


DIGITS = {
    "0": [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
    "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
    "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
    "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
    "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
    "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
    "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
    "7": ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
    "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
    "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
    "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
    "-": [".....", ".....", ".....", "#####", ".....", ".....", "....."],
}


def digit(ch):
    """7×9：5×7 字形 + 1 像素描边，在任何底色上都能读。"""
    f = Fig(7, 9)
    for y, row in enumerate(DIGITS[ch]):
        for x, c in enumerate(row):
            if c == "#":
                f.p(1 + x, 1 + y, R["white"])
    return f.render(outline=R["ink"], shade=False)


# ---------------------------------------------------------------- 图例页 / 对讲机 / 白屏 / 标题
def legend_page():
    from gen_tiles import burn  # noqa: F401  (保持模块依赖一致)
    W, H = 160, 120
    t = Tile(W, H)
    t.rect(1, 1, W - 1, H - 1, R["umber"])
    t.rect(0, 0, W - 2, H - 2, R["cream"])
    for y in range(12, H - 4, 10):
        t.rect(3, y, W - 6, y, R["skin_lt"])
    t.rect(10, 0, 10, H - 2, R["orange"])
    # 标题位置留空；8 个符号两列排
    for i, n in enumerate(SYMBOL_ORDER):
        col, row = i % 2, i // 2
        x0, y0 = 16 + col * 72, 16 + row * 25
        for x, y in symbol_mask(n):
            t.p(x0 + x, y0 + y, R["ink"])
        t.rect(x0 + 20, y0 + 12, x0 + 64, y0 + 12, R["tan"])  # 写字的位置
    return t.img


def walkie_overlay(k):
    rnd = random.Random(k)
    t = Tile(DLG_W, DLG_H)
    t.rect(1, 0, DLG_W - 2, DLG_H - 1, R["ink"]); t.rect(0, 1, DLG_W - 1, DLG_H - 2, R["ink"])
    t.rect(1, 1, DLG_W - 2, DLG_H - 2, R["pine"])
    t.rect(2, 2, DLG_W - 3, 2, R["olive"])
    # 左侧示波窗
    t.rect(5, 6, 52, DLG_H - 7, R["ink"])
    for x in range(6, 52):
        a = math.sin(x * 0.55 + k * 2.1) * 6 + rnd.uniform(-5, 5) * (1 if x % 3 else 0.3)
        y = int(DLG_H / 2 + a)
        t.p(x, y, R["moss"]); t.p(x, y + 1, R["olive"])
    for x in range(6, 52, 8):
        t.rect(x, 7, x, DLG_H - 8, R["pine"])
    # 杂音点
    for _ in range(40):
        t.p(rnd.randrange(58, DLG_W - 4), rnd.randrange(4, DLG_H - 4), R["olive"])
    # 右上角信号灯
    t.rect(DLG_W - 12, 5, DLG_W - 8, 9, R["red"] if k % 2 == 0 else R["maroon"])
    return t.img


def whiteout(k):
    W, H = 320, 180
    rnd = random.Random(10 + k)
    t = Tile(W, H, fill=R["white"])
    for _ in range(7):  # 竖向划痕
        x = rnd.randrange(W)
        y0 = rnd.randrange(H // 2)
        for y in range(y0, min(H, y0 + rnd.randrange(40, 180))):
            if rnd.random() < 0.9:
                t.p(x, y, R["fog"] if rnd.random() < 0.7 else R["slate"])
            if rnd.random() < 0.1:
                x += rnd.choice((-1, 1))
    for _ in range(60):  # 灰尘
        x, y = rnd.randrange(W), rnd.randrange(H)
        t.p(x, y, R["fog"])
        if rnd.random() < 0.3:
            t.p(x + 1, y, R["fog"])
    for _ in range(3):  # 毛发
        x, y = rnd.randrange(W), rnd.randrange(H)
        for i in range(rnd.randrange(8, 20)):
            x += rnd.choice((0, 1)); y += rnd.choice((-1, 0, 1))
            t.p(x, y, R["slate"])
    return t.img


def title_card():
    """标题卡：夜空、北岭剪影（观测站天线）、松林、雾带，标题字用 gen_polish 的原创像素字形。

    不再依赖系统字体。副标题（章节名、年份）由程序用字体渲染在 text_area 里。
    """
    import gen_polish
    W, H = 320, 180
    rnd = random.Random(1)
    t = Tile(W, H, fill=R["navy"])
    # 夜空：上深下浅，靠横向抖动带过渡（不做渐变）
    bayer = ((0, 8, 2, 10), (12, 4, 14, 6), (3, 11, 1, 9), (15, 7, 13, 5))
    for y in range(60, H):
        for x in range(W):
            if bayer[y % 4][x % 4] < (y - 60) / 40 * 16 * 0.55:
                t.p(x, y, R["denim"])
    for _ in range(46):  # 星星
        x, y = rnd.randrange(W), rnd.randrange(0, 90)
        t.p(x, y, R["fog"] if rnd.random() < 0.7 else R["white"])
    # 远山：北岭，右侧山顶上是观测站和细天线（红灯一颗）
    ridge = [round(118 - 18 * math.sin(x * 0.012 + 0.6) - 6 * math.sin(x * 0.05) - (14 if x > 220 else 0) * min(1, (x - 220) / 30 if x > 220 else 0)) for x in range(W)]
    for x in range(W):
        t.rect(x, ridge[x], x, H - 1, R["asphalt"])
    mx = 262
    my = ridge[mx]
    t.rect(mx - 6, my - 8, mx + 6, my, R["asphalt"])           # 观测站方楼
    t.rect(mx - 3, my - 12, mx + 3, my - 8, R["asphalt"])      # 圆顶
    t.rect(mx - 2, my - 13, mx + 2, my - 13, R["asphalt"])
    t.rect(mx + 9, my - 34, mx + 9, my, R["slate"])            # 天线
    for k in range(4):
        t.p(mx + 8 - (k % 2) * 0, my - 30 + k * 8, R["slate"]); t.p(mx + 10, my - 26 + k * 8, R["slate"])
    t.p(mx + 9, my - 35, R["red"])
    t.p(mx - 2, my - 5, R["amber"]); t.p(mx + 2, my - 5, R["amber"])  # 两扇亮窗
    # 雾带：贴着山脚的一层，隔点过渡
    for y in range(118, 150):
        for x in range(W):
            band = 132 + round(3 * math.sin(x * 0.04) + 2 * math.sin(x * 0.11 + 2))
            if abs(y - band) < 6 or (abs(y - band) < 9 and (x + y) % 2 == 0):
                t.p(x, y, R["fog"] if abs(y - band) < 3 else R["slate"])
    # 前景松林：两层剪影
    for layer, col, hmin, hmax, n in ((0, R["pine"], 34, 62, 26), (1, R["ink"], 26, 48, 18)):
        r2 = random.Random(10 + layer)
        for i in range(n):
            cx = r2.randrange(-8, W + 8)
            if layer == 1 and 70 < cx < 250:
                continue  # 中间留空，看得见雾和远山
            h = r2.randrange(hmin, hmax)
            base = H - 4 + layer * 2
            for k in range(h):
                half = int(k * 0.3) + 1 - (1 if k % 6 == 5 else 0)  # 一层一层的枝
                y = base - h + k
                t.rect(max(0, cx - half), y, min(W - 1, cx + half), y, col)
    t.rect(0, H - 4, W - 1, H - 1, R["ink"])
    img = t.img
    logo = gen_polish.title_logo(False)
    img.alpha_composite(logo, ((W - logo.width) // 2, 14))
    return img


def build(sprite_frames):
    E = []
    E.append(image_entry("ui_dialogue_box", dialogue_real(), "ui/ui_dialogue_box.png",
                         text_area={"x": 20, "y": 5, "w": 284, "h": 46}, text_color=R["ink"],
                         line_height=13))
    E.append(image_entry("ui_dialogue_box_dark", dialogue_dark(), "ui/ui_dialogue_box_dark.png",
                         layer="dark", dark_of="ui_dialogue_box",
                         text_area={"x": 12, "y": 9, "w": 288, "h": 38}, text_color=D["ash_lt"],
                         line_height=13))
    E.append(image_entry("ui_name_plate", name_plate(False), "ui/ui_name_plate.png",
                         text_area={"x": 4, "y": 1, "w": 56, "h": 11}, text_color=R["ink"]))
    E.append(image_entry("ui_name_plate_dark", name_plate(True), "ui/ui_name_plate_dark.png",
                         layer="dark", dark_of="ui_name_plate",
                         text_area={"x": 4, "y": 1, "w": 56, "h": 11}, text_color=D["ash_lt"]))

    sb = SheetBuilder("ui_choice_cursor", 8, 8, "ui")
    sb.anim("bob", [sb.add(choice_cursor(0)), sb.add(choice_cursor(1))], 3)
    E.append(sb.write("ui"))

    sb = SheetBuilder("ui_flashlight_battery", 40, 12, "ui")
    for c in range(6):
        sb.add(battery(c), f"cells_{c}")
    sb.add(battery(1, True), "cells_1_alert")
    sb.add(battery(0, True), "cells_0_alert")
    sb.anim("low_blink", [1, 6], 4)
    sb.anim("empty_blink", [0, 7], 3)
    E.append(sb.write("ui", note="帧 0-5 = 剩余格数；电量 ≤20% 播 low_blink"))

    sb = SheetBuilder("ui_party_portraits", 20, 20, "ui")
    sb.add(slot(False), "slot"); sb.add(slot(True), "slot_active")
    for name, frame in sprite_frames.items():
        sb.add(head_from_sprite(frame), f"head_{name}")
    E.append(sb.write("ui", note="先画 slot / slot_active，再叠 head_*；头像取自站立朝下帧"))

    sb = SheetBuilder("ui_mark_indicator", 16, 16, "ui")
    sb.anim("wobble", [sb.add(mark_indicator(0)), sb.add(mark_indicator(1))], 3)
    E.append(sb.write("ui", origin=[0.5, 1.0]))

    sb = SheetBuilder("ui_interact_prompt", 16, 16, "ui")
    a = [sb.add(prompt("E", False, False), "key_e"), sb.add(prompt("E", True, False), "key_e_down")]
    b = [sb.add(prompt("A", False, True), "pad_a"), sb.add(prompt("A", True, True), "pad_a_down")]
    sb.anim("key_e", a, 2); sb.anim("pad_a", b, 2)
    E.append(sb.write("ui", origin=[0.5, 1.0], note="动词文字由程序用字体画在气泡右侧"))

    E.append(image_entry("ui_clueboard_bg", clueboard(), "ui/ui_clueboard_bg.png", layer="ui"))
    E.append(image_entry("ui_clue_card", clue_card(), "ui/ui_clue_card.png", layer="ui",
                         text_area={"x": 3, "y": 8, "w": 41, "h": 21}, text_color=R["ink"]))
    E.append(image_entry("ui_clue_photo_frame", photo_frame(), "ui/ui_clue_photo_frame.png",
                         layer="ui", photo_area={"x": 4, "y": 4, "w": 48, "h": 36}))
    E.append(image_entry("ui_deduction_card", deduction_card(), "ui/ui_deduction_card.png",
                         layer="ui", text_area={"x": 3, "y": 9, "w": 57, "h": 27}, text_color=R["ink"]))
    sb = SheetBuilder("ui_clue_string", 8, 3, "ui")
    for k in ("loose", "solid", "flash"):
        sb.add(string(k), k)
    sb.anim("connect_flash", [2, 1, 2, 1], 10, 0)
    E.append(sb.write("ui", note="可平铺的毛线段：用 TileSprite 拉长并旋转"))

    sb = SheetBuilder("ui_d20_roll", 32, 32, "ui")
    ids = [sb.add(d20(a)) for a in range(0, 360, 45)]
    rest = sb.add(d20(0, True), "rest")
    sb.anim("roll", ids, 14, 1)
    sb.anim("rest", [rest], 1, 0)
    E.append(sb.write("ui", origin=[0.5, 0.5], note="rest 帧中央留空，数字用 ui_digits 叠上去"))
    sb = SheetBuilder("ui_digits", 7, 9, "ui", cols=12)
    for ch in DIGITS:
        sb.add(digit(ch), {"+": "plus", "-": "minus"}.get(ch, ch))
    E.append(sb.write("ui", note="d20 点数 / DC / 加值用的像素数字，等宽 6 像素排列"))

    E.append(image_entry("ui_legend_page", legend_page(), "ui/ui_legend_page.png", layer="ui",
                         note="8 个符号顺序同 tiles_dark_chalk_symbols；每个符号右侧横线上方写含义",
                         symbol_slots=[{"symbol": n, "x": 16 + (i % 2) * 72, "y": 16 + (i // 2) * 25,
                                        "label_x": 36 + (i % 2) * 72, "label_y": 18 + (i // 2) * 25}
                                       for i, n in enumerate(SYMBOL_ORDER)]))
    sb = SheetBuilder("ui_walkie_talkie_overlay", DLG_W, DLG_H, "ui", cols=1)
    sb.anim("static", [sb.add(walkie_overlay(k)) for k in range(3)], 8)
    E.append(sb.write("ui", text_area={"x": 58, "y": 6, "w": 246, "h": 44}, text_color=R["moss"]))
    sb = SheetBuilder("ui_caught_whiteout", 320, 180, "ui", cols=1)
    sb.anim("flicker", [sb.add(whiteout(k)) for k in range(3)], 12)
    E.append(sb.write("ui"))
    E.append(image_entry("ui_title_card", title_card(), "ui/ui_title_card.png", layer="ui",
                         text_area={"x": 60, "y": 96, "w": 200, "h": 16}, text_color=R["cream"],
                         note="标题字是原创像素字形（gen_polish.py 的 GLYPHS），不再用系统字体。"
                              "副标题（章节名、年份）由程序在 text_area 里用字体渲染；单独的标题字见 ui_title_logo"))
    return E
