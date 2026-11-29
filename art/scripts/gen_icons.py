"""道具图标（16×16）和能力图标。ASCII 画填色，描边和阴影自动加。"""
from __future__ import annotations

from PIL import Image

from pixlib import REAL as R, Fig, SheetBuilder, from_ascii, hex2rgb
from gen_tiles import symbol_mask

C = {  # 字符 → 颜色
    "k": R["ink"], "u": R["umber"], "B": R["brown_dk"], "b": R["brown"], "t": R["tan"],
    "s": R["skin_lt"], "c": R["cream"], "w": R["white"], "m": R["maroon"], "r": R["red"],
    "o": R["orange"], "a": R["amber"], "y": R["mustard"], "Y": R["yellow"], "p": R["pine"],
    "g": R["olive"], "G": R["moss"], "n": R["navy"], "d": R["denim"], "l": R["sky"],
    "S": R["slate"], "f": R["fog"], "A": R["asphalt"],
}

ICONS = {
    "icon_item_flashlight": [
        "..............",
        "..............",
        ".........ffff.",
        "........fYYYYf",
        "AAAAAAAAfYwYYf",
        "AfAAAAAAfYYYYf",
        "AAAArAAAfYYYYf",
        "AAAAAAAAfYYYYf",
        ".........ffff.",
        "..............",
    ],
    "icon_item_battery": [
        "....SS....",
        "...ffff...",
        "..AAAAAA..",
        "..AyyyyA..",
        "..AyyyyA..",
        "..AAAAAA..",
        "..ArrrrA..",
        "..ArwrrA..",
        "..ArrrrA..",
        "..ArrrrA..",
        "..AAAAAA..",
        "..SSSSSS..",
    ],
    "icon_item_walkie_talkie": [
        "......A.",
        "......A.",
        "......A.",
        "......A.",
        "......A.",
        "....r.A.",
        "..AAAAAAA",
        "..AfffffA",
        "..AflllfA",
        "..AfffffA",
        "..AAAAAAA",
        "..AkAkAkA",
        "..AAkAkAA",
        "..AyyyyAA",
        "..AAAAAAA",
    ],
    "icon_item_slingshot": [
        "..b......b..",
        "..b......b..",
        "..bt....tb..",
        "...b....b...",
        "...bt..tb...",
        "....bbbb....",
        ".....bb.....",
        ".....bb.....",
        ".....rr.....",
        ".....rr.....",
        ".....bb.....",
        ".....bb.....",
    ],
    "icon_item_dad_camera": [
        "...AAA........",
        "..AAAAA.......",
        "rAAAAAAAAAAAAr",
        "rAfAAAAAAAAAAr",
        ".AAAAAkkkAAAA.",
        ".AAAAkSlSkAAA.",
        ".AAAAkllSkAAA.",
        ".AAAAkSSSkAAA.",
        ".AAAAAkkkAAAA.",
        ".AAAAAAAAAAAA.",
    ],
    "icon_item_film_roll": [
        "...AAAA...",
        "..YYYYYY..",
        "..YyyyyY..",
        "..YrrrrY..",
        "..YrwrrY..",
        "..YrrrrY..",
        "..YyyyyYbbb",
        "..YYYYYYbcb",
        "...AAAA.bbb",
    ],
    "icon_item_gm_notebook": [
        "nnnnnnnnnnnn",
        "nddddddddddw",
        "nddddSddddw.",
        "ndddSSSdddw.",
        "ndddSfSdddw.",
        "ndddSSSdddw.",
        "ndddSfSdddw.",
        "nddSSSSSddw.",
        "nddSSSSSddw.",
        "nddddddddddw",
        "nddddddddddw",
        "nnnnnnnnnnnn",
    ],
    "icon_item_spell_cards": [
        ".....ccccccc",
        "....cwwwwwwc",
        "...cwwwwwwc.",
        "..ccccccccc.",
        "..cwwwwwwwc.",
        "..cwwkkkwwc.",
        "..cwwkwkwwc.",
        "..cwwkkkwwc.",
        "..cwwwkwwwc.",
        "..cwwwkkwwc.",
        "..cwwwwwwwc.",
        "..ccccccccc.",
    ],
    "icon_item_red_cellophane": [
        "...rrrrrrrr..",
        "..roooooooor.",
        ".rooYoooooor.",
        ".rooooooooor.",
        ".rooooooYoor.",
        ".roooooooorr.",
        ".rooYooooor..",
        ".rroooooor...",
        "..rrrrrrr....",
    ],
    "icon_item_clipboard": [
        "....SSSS....",
        "..ttSffSttt.",
        "..tcccccctt.",
        "..tckkkcctt.",
        "..tcccccctt.",
        "..tckkkkctt.",
        "..tcccccctt.",
        "..tckkcccttY",
        "..tcccccctYy",
        "..tttttttYyt",
        "..........k.",
    ],
    "icon_item_chalk": [
        "..........",
        "......ww..",
        ".....wwww.",
        "....wwwcw.",
        "...wwwcw..",
        "..cwwcw...",
        "..ccww....",
        "...cc.....",
    ],
    "icon_item_pebble": [
        "..........",
        "...ffff...",
        "..fwfffS..",
        ".ffffffSS.",
        ".fffffSSS.",
        "..fSSSSS..",
        "...SSSS...",
    ],
}

# 法术卡的 8×8 镂空符号
CUT = {
    "key": ["........", ".##.....", "#..#####", ".##..#.#", "........", "........", "........", "........"],
    "eye": ["........", "..####..", ".#.##.#.", "#.####.#", ".#.##.#.", "..####..", "........", "........"],
    "tower": ["..#.#.#.", "..#####.", "...###..", "...#.#..", "...#.#..", "..##.##.", "..#####.", "........"],
    "lamp": ["...##...", "..####..", ".##..##.", ".#.##.#.", ".##..##.", "..####..", "...##...", "........"],
    "hand": ["..#.#...", ".##.#.#.", ".######.", ".######.", ".######.", "..####..", "..####..", "........"],
}


def icon(rows):
    w = max(len(r) for r in rows)
    ox = (16 - w) // 2
    oy = (16 - len(rows)) // 2
    f = from_ascii(rows, C, ox=ox, oy=oy, fig=Fig(16, 16))
    return f.render()


def card(sym):
    f = Fig(16, 16)
    f.rect(3, 1, 12, 14, R["cream"])
    f.rect(4, 2, 11, 2, R["mustard"]); f.rect(4, 13, 11, 13, R["mustard"])
    img = f.render()
    px = img.load()
    # 镂空：真正透明的洞（挡在手电前时光从这里透出去）
    for y, row in enumerate(CUT[sym]):
        for x, ch in enumerate(row):
            if ch == "#":
                px[4 + x, 4 + y] = (0, 0, 0, 0)
    return img


ABIL = {
    "mark": None, "tune": None, "slingshot": None, "photo": None, "burn": None,
}


def ability(kind):
    f = Fig(16, 16)
    if kind == "mark":  # 铅笔圈
        pts = [(5, 3), (6, 3), (7, 3), (8, 3), (9, 3), (10, 4), (11, 5), (12, 6), (12, 7), (12, 8),
               (11, 9), (10, 10), (9, 11), (8, 11), (7, 11), (6, 11), (5, 10), (4, 9), (3, 8),
               (3, 7), (3, 6), (4, 5), (4, 4)]
        for x, y in pts:
            f.p(x, y, R["amber"])
        f.line(9, 13, 13, 9, R["yellow"]); f.p(8, 14, R["ink"]); f.p(14, 8, R["red"])
    elif kind == "tune":  # 天线 + 波纹
        f.rect(6, 7, 9, 13, R["asphalt"]); f.rect(7, 9, 8, 10, R["sky"])
        f.line(8, 6, 8, 2, R["ink"], post=True)
        for x, y in ((11, 3), (12, 4), (12, 5), (11, 6), (13, 2), (14, 3), (14, 5), (13, 7)):
            f.p(x, y, R["yellow"], post=True)
        for x, y in ((5, 3), (4, 4), (4, 5), (5, 6), (3, 2), (2, 3), (2, 5), (3, 7)):
            f.p(x, y, R["yellow"], post=True)
    elif kind == "slingshot":  # 石子 + 运动线
        f.rect(8, 6, 11, 9, R["fog"]); f.p(8, 6, R["white"])
        for i, x in enumerate((2, 4, 6)):
            f.p(x, 7, R["fog"], post=True)
        f.p(3, 9, R["fog"], post=True); f.p(5, 5, R["fog"], post=True)
    elif kind == "photo":  # 快门光圈
        for y in range(3, 13):
            for x in range(3, 13):
                if (x - 7.5) ** 2 + (y - 7.5) ** 2 <= 24:
                    f.p(x, y, R["asphalt"])
        for x, y in ((7, 6), (8, 6), (6, 7), (9, 7), (6, 8), (9, 8), (7, 9), (8, 9)):
            f.p(x, y, R["sky"])
        f.line(7, 3, 9, 7, R["slate"]); f.line(12, 7, 8, 9, R["slate"])
        f.line(8, 12, 6, 8, R["slate"]); f.line(3, 8, 7, 6, R["slate"])
        f.p(5, 5, R["white"], post=True)
    elif kind == "burn":  # 卡片 + 光
        f.rect(2, 4, 8, 12, R["cream"])
        f.p(5, 7, None)
        for x, y in ((10, 6), (11, 5), (12, 4), (10, 8), (12, 8), (13, 8), (10, 10), (11, 11), (12, 12)):
            f.p(x, y, R["yellow"], post=True)
        img = f.render()
        px = img.load()
        for x, y in ((4, 7), (5, 7), (6, 7), (5, 8), (5, 9)):
            px[x, y] = (*hex2rgb(R["amber"]), 255)
        return img
    return f.render()


ALIASES = {  # 机制会话 data_schema.md 里用的短 ID → 美术定稿 ID
    "icon_battery": "icon_item_battery", "icon_pebble": "icon_item_pebble",
    "icon_camera": "icon_item_dad_camera", "icon_film": "icon_item_film_roll",
    "icon_notebook": "icon_item_gm_notebook", "icon_spell_cards": "icon_item_spell_cards",
    "icon_cellophane": "icon_item_red_cellophane", "icon_walkie": "icon_item_walkie_talkie",
    "icon_clipboard": "icon_item_clipboard", "icon_flashlight": "icon_item_flashlight",
    "icon_slingshot": "icon_item_slingshot", "icon_chalk": "icon_item_chalk",
}


def build():
    sb = SheetBuilder("icons_items", 16, 16)
    for k, rows in ICONS.items():
        sb.add(icon(rows), k)
    for s in ("key", "eye", "tower", "lamp", "hand"):
        sb.add(card(s), f"icon_card_{s}")
    ab = SheetBuilder("ui_ability_icons", 16, 16)
    for k in ("mark", "tune", "slingshot", "photo", "burn"):
        ab.add(ability(k), f"ability_{k}")
    return [sb.write("icons"), ab.write("ui")], ALIASES
