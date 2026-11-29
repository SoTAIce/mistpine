"""对话头像 48×48（半身像）。

一个参数化头像骨架 + 每个角色的头发 / 帽子 / 配件钩子 + 表情（眉、眼、嘴）。
表情帧名：neutral / worried / scared / happy / angry，按 asset_list 1.5 节每人需要的那几种。
帧顺序固定按 EXPRESSIONS[角色] 的顺序，以后只加不改。
"""
from __future__ import annotations

import math

from PIL import Image

from pixlib import REAL as R, Fig, SheetBuilder, SHADE

S = 48
CX = 24


def dk(c, n=1):
    for _ in range(n):
        nxt = SHADE.get(c, c)
        if nxt == R["ink"]:
            break
        c = nxt
    return c


def ellipse(f, cx, cy, rx, ry, c, **kw):
    for y in range(int(cy - ry), int(cy + ry) + 1):
        for x in range(int(cx - rx), int(cx + rx) + 1):
            if ((x - cx + 0.5) / rx) ** 2 + ((y - cy + 0.5) / ry) ** 2 <= 1:
                f.p(x, y, c, **kw)


# ---------------------------------------------------------------- 骨架
def base(f, c):
    """肩、脖子、脸。c: 角色配置。"""
    # 肩膀和衣服
    for y in range(38, S):
        half = 13 + (y - 38) * 1.2
        f.rect(round(CX - half), y, round(CX + half) - 1, y, c["top"])
    f.rect(20, 33, 27, 39, c["skin"])
    f.rect(25, 33, 27, 38, dk(c["skin"]), shade=False)
    # 脸
    ellipse(f, CX, 21, 11.5, 13.5, c["skin"])
    f.rect(11, 20, 12, 24, c["skin"]); f.rect(35, 20, 36, 24, c["skin"])     # 耳朵
    f.p(11, 22, dk(c["skin"]), shade=False); f.p(36, 22, dk(c["skin"]), shade=False)
    # 右侧脸颊阴影（光在左上）
    for y in range(12, 34):
        for x in range(30, 36):
            if f.px.get((x, y)) == c["skin"] and ((x - CX + 0.5) / 11.5) ** 2 + ((y - 21 + 0.5) / 13.5) ** 2 > 0.55:
                f.p(x, y, dk(c["skin"]), shade=False)


def features(f, c, expr):
    ink, skin = R["ink"], c["skin"]
    brow = c.get("brow", dk(c["hair"]) if c["hair"] not in (R["white"], R["fog"]) else R["slate"])
    ey = 21 + c.get("eye_dy", 0)
    # 眉
    tilt = {"worried": 1, "scared": 1, "angry": -1}.get(expr, 0)
    lift = {"scared": -1, "happy": -1}.get(expr, 0)
    for side, x0 in (("l", 16), ("r", 28)):
        for i in range(4):
            dy = (tilt * (i - 1.5) / 1.5) if side == "l" else (-tilt * (i - 1.5) / 1.5)
            f.p(x0 + i, round(ey - 4 + lift + dy), brow, shade=False)
    # 眼睛
    for x in (18, 29):
        if expr == "happy":
            f.p(x - 1, ey + 1, ink, shade=False); f.p(x, ey, ink, shade=False); f.p(x + 1, ey, ink, shade=False)
            f.p(x + 2, ey + 1, ink, shade=False)
            continue
        if expr == "scared":
            f.rect(x - 1, ey - 1, x + 2, ey + 2, R["white"], shade=False)
            f.rect(x, ey, x + 1, ey + 1, ink, shade=False)
            continue
        f.rect(x, ey - 1, x + 1, ey + 1, c.get("eye", ink), shade=False)
        f.p(x, ey - 1, R["white"], shade=False)
        if expr == "angry":
            f.rect(x - 1, ey - 2, x + 2, ey - 2, dk(skin, 2), shade=False)
    # 鼻子
    f.p(24, 25, dk(skin), shade=False); f.p(25, 26, dk(skin), shade=False)
    # 嘴
    my = 29
    m = c.get("mouth", R["maroon"])
    if expr == "happy" or c.get("grin") and expr == "neutral":
        f.rect(21, my, 27, my, R["white"] if c.get("grin") else m, shade=False)
        f.p(20, my - 1, ink, shade=False); f.p(28, my - 1, ink, shade=False)
        f.rect(21, my + 1, 27, my + 1, ink, shade=False)
        if c.get("grin"):
            f.rect(22, my + 1, 26, my + 1, R["maroon"], shade=False)
    elif expr == "scared":
        f.rect(23, my - 1, 25, my + 1, ink, shade=False); f.p(24, my, R["maroon"], shade=False)
    elif expr == "worried":
        f.rect(22, my, 26, my, m, shade=False); f.p(21, my + 1, m, shade=False); f.p(27, my - 1, m, shade=False)
    elif expr == "angry":
        f.rect(22, my, 26, my, m, shade=False); f.p(21, my + 1, m, shade=False); f.p(27, my + 1, m, shade=False)
    else:
        f.rect(22, my, 26, my, m, shade=False)


# ---------------------------------------------------------------- 每个角色
def hair_cap(f, c):  # 西奥：压低的褪色红帽
    ellipse(f, CX, 13, 12.5, 7, R["red"])
    f.rect(11, 14, 36, 16, R["red"])
    f.rect(9, 17, 38, 18, R["maroon"])                       # 帽檐
    f.rect(13, 19, 34, 19, dk(c["skin"]), shade=False)      # 帽檐投影
    f.rect(22, 6, 25, 7, R["orange"], shade=False)
    f.rect(12, 19, 12, 23, c["hair"]); f.rect(35, 19, 35, 23, c["hair"])
    for y in range(9, 16, 3):
        f.p(18, y, R["maroon"], shade=False); f.p(30, y, R["maroon"], shade=False)


def theo_clothes(f, c):
    for y in range(40, S):
        f.p(CX, y, R["denim"], shade=False)                  # 拉链
    f.rect(20, 38, 27, 40, R["fog"])                         # 领口
    f.line(34, 38, 16, S - 1, R["brown"])                    # 包带


def hair_june(f, c):
    H = c["hair"]
    ellipse(f, CX, 13, 12.5, 7, H)
    f.rect(12, 13, 35, 15, H)
    f.p(23, 8, R["brown_dk"], shade=False); f.rect(23, 9, 24, 15, R["brown_dk"], shade=False)  # 中分
    for x0 in (8, 37):                                       # 两束粗辫子
        for y in range(16, 46):
            f.rect(x0, y, x0 + 2, y, H)
            if y % 3 == 0:
                f.rect(x0, y, x0 + 2, y, R["brown_dk"], shade=False)
        f.rect(x0, 44, x0 + 2, 45, R["orange"])


def june_glasses(f, c):
    for cx in (19, 29):
        for a in range(32):
            t = a / 32 * math.tau
            f.p(round(cx + math.cos(t) * 4), round(21 + math.sin(t) * 4), R["ink"], shade=False)
        f.rect(cx - 2, 19, cx - 1, 19, R["white"], shade=False)    # 反光
    f.rect(23, 20, 25, 20, R["ink"], shade=False)


def june_clothes(f, c):
    f.rect(17, 36, 30, 40, R["orange"]); f.rect(17, 39, 30, 39, R["red"], shade=False)  # 高领
    f.rect(17, 42, 30, S - 1, R["denim"])                    # 背带裤护胸
    f.rect(14, 40, 16, S - 1, R["denim"]); f.rect(31, 40, 33, S - 1, R["denim"])
    f.p(18, 43, R["amber"], shade=False); f.p(29, 43, R["amber"], shade=False)


def hair_spiky(f, c):
    H = c["hair"]
    ellipse(f, CX, 13, 12.5, 7, H)
    f.rect(12, 13, 35, 15, H)
    for x, h in ((12, 4), (16, 6), (20, 3), (23, 7), (27, 4), (31, 6), (35, 3)):
        for i in range(h):
            f.p(x + i // 2, 8 - i, H)
    for x, y in ((11, 17), (36, 16), (10, 14), (37, 13)):
        f.p(x, y, H)
    f.rect(14, 16, 18, 16, H); f.rect(27, 16, 32, 17, H)
    for x, y in ((19, 9), (26, 10), (30, 12)):
        f.p(x, y, R["brown_dk"], shade=False)


def felix_clothes(f, c):
    f.rect(19, 38, 28, S - 1, R["cream"])                    # 白 T 恤
    f.rect(16, 37, 18, S - 1, R["sky"]); f.rect(29, 37, 31, S - 1, R["sky"])  # 牛仔外套翻领
    f.rect(18, 39, 18, S - 1, R["navy"], shade=False); f.rect(29, 39, 29, S - 1, R["navy"], shade=False)


def hair_curly(f, c):
    H, hl = c["hair"], R["brown"]
    ellipse(f, CX, 13, 13.5, 8, H)
    f.rect(11, 13, 36, 16, H)
    for x in range(10, 38, 3):
        ellipse(f, x + 1, 7 + (x % 2), 2, 2, H)
        ellipse(f, x, 17 + (x % 3), 1.6, 1.6, H)
    for x, y in ((14, 9), (19, 7), (25, 8), (30, 10), (17, 13), (28, 14), (22, 11), (33, 13)):
        f.p(x, y, hl, shade=False)
    f.rect(10, 17, 11, 22, H); f.rect(36, 17, 37, 22, H)


def ezra_clothes(f, c):
    for x in range(10, 40, 3):                               # 粗毛线罗纹
        f.rect(x, 41, x, S - 1, dk(R["fog"]), shade=False)
    f.rect(21, 37, 26, S - 1, R["cream"])                    # 里面的 T 恤
    f.line(18, 37, 17, S - 1, R["red"]); f.line(29, 37, 30, S - 1, R["red"])  # 相机带
    f.rect(19, 43, 28, S - 1, R["ink"]); f.rect(22, 44, 25, 46, R["asphalt"], shade=False)
    f.p(23, 44, R["sky"], shade=False)


def hair_hood(f, c):  # 雷恩：黄兜帽 + 灰长发
    Y = R["yellow"]
    ellipse(f, CX, 20, 16, 18, Y)
    f.rect(8, 20, 39, 40, Y)
    ellipse(f, CX, 22, 12, 14, R["ink"])                     # 帽口阴影（随后被脸盖住）
    f.rect(10, 34, 37, 37, R["mustard"], shade=False)


def wren_hair(f, c):
    H = c["hair"]
    f.rect(13, 9, 34, 13, H)
    for x in (12, 13, 14, 33, 34, 35):
        f.rect(x, 12, x, 38 + (x % 3), H)
    f.p(16, 14, H); f.p(31, 14, H); f.rect(17, 13, 20, 14, H)


def wren_clothes(f, c):
    f.rect(23, 38, 24, S - 1, R["mustard"], shade=False)    # 雨衣门襟
    f.p(23, 41, R["white"], shade=False); f.p(23, 45, R["white"], shade=False)


def hair_bun(f, c):  # 露丝
    H = c["hair"]
    ellipse(f, CX, 5, 4, 3.5, H)
    ellipse(f, CX, 13, 12.5, 6.5, H)
    f.rect(12, 13, 35, 14, H); f.rect(11, 15, 12, 21, H); f.rect(35, 15, 36, 21, H)
    f.line(15, 15, 22, 10, dk(H), shade=False); f.line(32, 15, 26, 10, dk(H), shade=False)


def ruth_face(f, c):  # 重重的黑眼圈
    for x in (17, 18, 19, 20, 28, 29, 30, 31):
        f.p(x, 24, dk(c["skin"], 2), shade=False)


def ruth_clothes(f, c):
    f.rect(19, 38, 28, S - 1, R["navy"]); f.rect(21, 38, 26, 39, R["white"])
    f.rect(8, 40, 18, S - 1, R["cream"]); f.rect(29, 40, 40, S - 1, R["cream"])


def hat_sheriff(f, c):
    f.rect(13, 3, 34, 12, R["tan"]); f.rect(15, 2, 32, 2, R["tan"])
    f.rect(22, 3, 25, 6, R["skin_md"] if False else R["brown"], shade=False)  # 帽顶压痕
    f.rect(13, 11, 34, 12, R["brown_dk"], shade=False)
    f.rect(4, 13, 43, 14, R["brown"])
    f.rect(12, 15, 35, 15, dk(c["skin"]), shade=False)
    f.rect(11, 15, 12, 22, c["hair"]); f.rect(35, 15, 36, 22, c["hair"])


def sheriff_clothes(f, c):
    f.rect(20, 37, 27, 41, R["tan"])                         # 衬衫领
    f.line(20, 37, 23, 41, R["brown"]); f.line(27, 37, 24, 41, R["brown"])
    for x, y in ((14, 42), (13, 43), (14, 43), (15, 43), (14, 44), (13, 45), (15, 45)):
        f.p(x, y, R["yellow"], shade=False)
    f.rect(30, 42, 35, 43, R["brown"], shade=False)


def hair_thin_white(f, c):  # 费恩
    H = c["hair"]
    ellipse(f, CX, 12, 11.5, 5, H)
    f.rect(11, 12, 13, 22, H); f.rect(34, 12, 36, 22, H)
    for x in (17, 21, 25, 29):
        f.line(x, 8, x + 3, 13, R["fog"], shade=False)
    f.rect(15, 14, 32, 14, c["skin"])


def fenn_glasses(f, c):
    for cx in (19, 29):
        f.rect(cx - 3, 19, cx + 2, 19, R["fog"], shade=False); f.rect(cx - 3, 23, cx + 2, 23, R["fog"], shade=False)
        f.rect(cx - 3, 19, cx - 3, 23, R["fog"], shade=False); f.rect(cx + 2, 19, cx + 2, 23, R["fog"], shade=False)
    f.rect(22, 20, 25, 20, R["fog"], shade=False)


def fenn_clothes(f, c):
    f.rect(20, 37, 27, S - 1, R["white"])
    f.rect(23, 38, 24, S - 1, R["navy"]); f.p(22, 38, R["navy"]); f.p(25, 38, R["navy"])
    f.rect(17, 39, 19, S - 1, dk(R["slate"]), shade=False); f.rect(28, 39, 30, S - 1, dk(R["slate"]), shade=False)


def hat_bowler(f, c):  # 派克：圆顶毡帽 + 络腮胡 + 放大镜片
    ellipse(f, CX, 9, 10, 7, R["umber"])
    f.rect(14, 11, 33, 14, R["umber"])
    f.rect(14, 13, 33, 13, R["maroon"], shade=False)
    f.rect(8, 15, 39, 16, R["umber"])
    f.rect(11, 17, 12, 24, c["hair"]); f.rect(35, 17, 36, 24, c["hair"])


def harvey_beard(f, c):
    for y in range(26, 37):
        half = 11 - max(0, y - 30) * 1.2
        for x in range(round(CX - half), round(CX + half)):
            if (x, y) in f.px:
                f.p(x, y, R["fog"] if (x + y) % 4 else R["white"], shade=False)
    f.rect(21, 28, 27, 28, R["maroon"], shade=False)       # 胡子里的嘴
    for a in range(32):                                       # 右眼前的放大镜片
        t = a / 32 * math.tau
        f.p(round(29.5 + math.cos(t) * 5), round(21 + math.sin(t) * 5), R["slate"], shade=False)
    f.p(27, 18, R["white"], shade=False); f.p(28, 18, R["white"], shade=False)


def harvey_clothes(f, c):
    f.rect(19, 38, 28, 41, R["cream"])
    f.rect(12, 40, 35, S - 1, R["brown_dk"])
    f.rect(17, 42, 30, S - 1, R["brown"])                   # 皮围裙
    f.p(20, 45, R["olive"], shade=False); f.p(27, 44, R["maroon"], shade=False)


def hair_short(f, c):
    H = c["hair"]
    ellipse(f, CX, 13, 12.5, 6.5, H)
    f.rect(12, 13, 35, 15, H); f.rect(11, 15, 12, 21, H); f.rect(35, 15, 36, 21, H)


def gus_beard(f, c):
    B = c["hair"]
    for y in range(24, 37):
        half = 12 - max(0, y - 31) * 1.5
        for x in range(round(CX - half), round(CX + half)):
            if (x, y) in f.px:
                f.p(x, y, B if (x * 3 + y) % 5 else dk(B), shade=False)
    f.rect(21, 29, 27, 29, R["maroon"], shade=False)


def gus_clothes(f, c):
    f.rect(17, 38, 30, S - 1, R["asphalt"])                 # 黑 T 恤
    f.rect(22, 42, 25, 46, R["amber"], shade=False); f.rect(23, 40, 24, 41, R["red"], shade=False)  # 火箭
    for i, x in enumerate(range(17, 31, 2)):                 # 代币项链
        f.p(x, 38 + (3 - abs(i - 3)), R["mustard"], shade=False)


def bald(f, c):  # 奥蒂斯：秃顶 + 两侧灰发 + 耳后铅笔
    f.rect(10, 15, 13, 24, c["hair"]); f.rect(34, 15, 37, 24, c["hair"])
    f.p(18, 10, R["white"], shade=False); f.p(19, 10, R["white"], shade=False); f.p(18, 11, R["white"], shade=False)
    f.line(36, 14, 41, 9, R["yellow"], shade=False); f.p(41, 9, R["ink"], shade=False)


def otis_clothes(f, c):
    f.rect(23, 38, 24, S - 1, R["slate"], shade=False)
    f.rect(14, 42, 19, 44, R["slate"], shade=False)
    f.rect(17, 37, 30, 39, R["fog"])


def hair_ponytail(f, c):  # 莉迪亚
    H = c["hair"]
    ellipse(f, CX, 13, 12.5, 6.5, H)
    f.rect(12, 13, 35, 15, H); f.rect(11, 15, 12, 30, H); f.rect(35, 15, 36, 30, H)
    f.rect(36, 28, 39, 36, H); f.p(37, 27, R["red"])


def lydia_clothes(f, c):
    f.rect(19, 37, 28, S - 1, R["sky"])
    f.line(20, 37, 23, 44, R["red"]); f.line(27, 37, 24, 44, R["red"])
    f.rect(22, 44, 25, S - 1, R["cream"]); f.rect(22, 46, 25, 46, R["sky"], shade=False)
    f.rect(12, 40, 18, S - 1, R["white"]); f.rect(29, 40, 35, S - 1, R["white"])


def hair_marlene(f, c):
    H = c["hair"]
    ellipse(f, CX, 13, 12.5, 6.5, H)
    f.rect(12, 13, 35, 17, H); f.rect(11, 17, 13, 27, H); f.rect(34, 17, 36, 24, H)
    f.rect(26, 8, 29, 17, R["maroon"], shade=False); f.rect(30, 16, 31, 20, R["maroon"], shade=False)


def marlene_clothes(f, c):
    f.rect(19, 38, 28, S - 1, R["olive"]); f.rect(21, 43, 26, 45, R["pine"], shade=False)
    f.rect(16, 38, 18, S - 1, R["asphalt"], shade=False); f.rect(29, 38, 31, S - 1, R["asphalt"], shade=False)


CHARS = {
    # key: (配置, 先画的发型层, 后画的配件层, 衣服层, 表情列表)
    "portrait_theo": (dict(skin=R["skin_lt"], hair=R["brown"], top=R["sky"]), [hair_cap], [], [theo_clothes],
                      ["neutral", "worried", "scared", "happy"]),
    "portrait_june": (dict(skin=R["brown"], hair=R["umber"], top=R["orange"], brow=R["umber"]), [hair_june],
                      [june_glasses], [june_clothes], ["neutral", "angry", "scared", "happy"]),
    "portrait_felix": (dict(skin=R["skin_md"], hair=R["umber"], top=R["denim"], grin=True), [hair_spiky], [],
                       [felix_clothes], ["neutral", "happy", "worried", "scared"]),
    "portrait_ezra": (dict(skin=R["skin_lt"], hair=R["brown_dk"], top=R["fog"]), [hair_curly], [], [ezra_clothes],
                      ["neutral", "scared"]),
    "portrait_wren": (dict(skin=R["cream"], hair=R["fog"], top=R["yellow"], eye=R["slate"], brow=R["fog"]),
                      [hair_hood], [wren_hair], [wren_clothes], ["neutral"]),
    "portrait_ruth": (dict(skin=R["skin_lt"], hair=R["brown_dk"], top=R["navy"]), [hair_bun], [ruth_face],
                      [ruth_clothes], ["neutral"]),
    "portrait_sheriff_caldwell": (dict(skin=R["skin_md"], hair=R["fog"], top=R["brown_dk"], brow=R["slate"]),
                                  [hat_sheriff], [], [sheriff_clothes], ["neutral"]),
    "portrait_dr_fenn": (dict(skin=R["skin_lt"], hair=R["white"], top=R["slate"]), [hair_thin_white],
                         [fenn_glasses], [fenn_clothes], ["neutral"]),
    "portrait_harvey_pike": (dict(skin=R["skin_lt"], hair=R["fog"], top=R["brown_dk"], eye_dy=0), [hat_bowler],
                             [harvey_beard], [harvey_clothes], ["neutral"]),
    "portrait_gus": (dict(skin=R["skin_md"], hair=R["brown_dk"], top=R["olive"]), [hair_short], [gus_beard],
                     [gus_clothes], ["neutral"]),
    "portrait_otis": (dict(skin=R["skin_lt"], hair=R["fog"], top=R["fog"], brow=R["slate"]), [], [bald],
                      [otis_clothes], ["neutral"]),
    "portrait_lydia": (dict(skin=R["skin_lt"], hair=R["umber"], top=R["white"]), [hair_ponytail], [],
                       [lydia_clothes], ["neutral"]),
    "portrait_marlene": (dict(skin=R["skin_lt"], hair=R["umber"], top=R["umber"], brow=R["umber"]),
                         [hair_marlene], [], [marlene_clothes], ["neutral"]),
}
BEHIND = {"portrait_june", "portrait_wren"}  # 发型层要画在脸后面的角色


def portrait(key, expr):
    c, hair, acc, clothes, _ = CHARS[key]
    f = Fig(S, S)
    if key in BEHIND:
        for h in hair:
            h(f, c)
    base(f, c)
    for cl in clothes:
        cl(f, c)
    if key not in BEHIND:
        for h in hair:
            h(f, c)
    if key == "portrait_june":  # 刘海压在额头上
        ellipse(f, CX, 12, 12, 5.5, c["hair"])
        f.rect(23, 8, 24, 15, R["brown_dk"], shade=False)
    features(f, c, expr)
    for a in acc:
        a(f, c)
    return f.render()


def build():
    entries = []
    for key, (_, _, _, _, exprs) in CHARS.items():
        sb = SheetBuilder(key, S, S, "ui")
        for e in exprs:
            sb.add(portrait(key, e), e)
        entries.append(sb.write("portraits", note="对话头像 48×48，帧名 = 表情；放在对话框左侧"))
    return entries
