"""孩子角色精灵（24×32）：西奥、琼、菲利克斯、以斯拉、雷恩。

三种来源，按优先级：
1. 手工像素：art/manual/<sheet_key>.png（整张替换）或 art/manual/<sheet_key>/<帧号>.png（单帧替换）。
2. 概念图（审核过的）：art/manual/<name>_front.png 存在时，朝下 / 朝上的站立、行走、跑步、
   潜行帧从这张正面站立帧推导；侧面仍用下面的参数化骨架，但发色、肤色、裤子、鞋改用
   art/manual/<name>_colors.json 里的颜色。
   concept_to_pixel.py 只输出到 art/concepts/out/，看过对比图、在 Aseprite 里修好之后，
   再把 <name>_front.png 和 <name>_colors.json 复制进 art/manual/ 才会生效。
3. 参数化骨架（本文件的 body_* + acc_*）：没有概念图时的全部帧，以及侧面帧和特殊动作。

朝右 = 朝左镜像后再上阴影，保证光源始终在左上。
"""
from __future__ import annotations

import json

from PIL import Image

from pixlib import (ART, REAL as R, DARK as D, Fig, SheetBuilder, CHAR_DARK_MAP, char_dark,
                    remap_image, SHADE, hex2rgb)

FW, FH = 24, 32
FEET = 30          # 鞋底所在行，描边落在 31 行
DIRS = ("down", "left", "right", "up")
NAMES = ("theo", "june", "felix", "ezra", "wren")
MANUAL = ART / "manual"
CONCEPT_OUT = MANUAL  # 只用审核过的概念帧

# ---------------------------------------------------------------- 角色规格
# head_y：头顶行（头高 10）；torso_h：躯干行数；腿从躯干下一行一直到鞋。
SPECS = {
    "theo": dict(head_y=3, torso_h=9, skin=R["skin_lt"], hair=R["brown"], top=R["sky"],
                 arm=R["sky"], pants=R["tan"], shoes=R["cream"], sole=R["slate"]),
    "june": dict(head_y=3, torso_h=9, skin=R["brown"], hair=R["umber"], top=R["orange"],
                 arm=R["orange"], pants=R["denim"], shoes=R["brown_dk"], sole=R["umber"]),
    "felix": dict(head_y=1, torso_h=10, skin=R["skin_md"], hair=R["umber"], top=R["denim"],
                  arm=R["denim"], pants=R["slate"], shoes=R["red"], sole=R["cream"]),
    "ezra": dict(head_y=5, torso_h=8, skin=R["skin_lt"], hair=R["brown_dk"], top=R["fog"],
                 arm=R["fog"], pants=R["brown"], shoes=R["brown_dk"], sole=R["umber"]),
    "wren": dict(head_y=3, torso_h=9, skin=R["cream"], hair=R["fog"], top=R["yellow"],
                 arm=R["yellow"], pants=R["cream"], shoes=R["white"], sole=R["fog"]),
}
CONCEPT_KEYS = ("hair", "skin", "pants", "shoes")  # 概念图可以覆盖的颜色


def dk(c, n=1):
    """压暗 n 档；碰到描边色就停在上一档，避免和描边糊在一起。"""
    for _ in range(n):
        nxt = SHADE.get(c, c)
        if nxt == R["ink"]:
            break
        c = nxt
    return c


def geo(spec, pose):
    bob = pose.get("bob", 0)
    cr = pose.get("crouch", 0)
    hy = spec["head_y"] + bob + cr * 4
    ty = hy + 10
    ly = ty + spec["torso_h"] - cr
    return dict(hy=hy, ty=ty, ly=ly)


# ---------------------------------------------------------------- 正面 / 背面
def face(f, s, hy, mood="neutral"):
    """脸：眼睛 1×2、鼻影、嘴。"""
    for x in (9, 14):
        f.p(x, hy + 5, R["ink"], shade=False)
        f.p(x, hy + 6, R["ink"], shade=False)
    f.p(12, hy + 7, dk(s["skin"]), shade=False)                      # 鼻影（光在左上）
    if mood == "grin":
        f.rect(10, hy + 8, 13, hy + 8, R["white"], shade=False)
        f.p(10, hy + 8, R["ink"], shade=False); f.p(13, hy + 8, R["ink"], shade=False)
        f.rect(11, hy + 9, 12, hy + 9, R["maroon"], shade=False)
    elif mood == "worried":
        f.rect(11, hy + 9, 12, hy + 9, dk(s["skin"], 2), shade=False)
        f.p(8, hy + 4, dk(s["hair"]), shade=False); f.p(15, hy + 4, dk(s["hair"]), shade=False)
    elif mood == "stare":
        # 平静、睁得很大的浅灰眼睛：2×2，外侧一列浅灰虹膜，内侧瞳孔；没有眉毛
        for x, ix in ((9, 8), (14, 15)):
            f.p(ix, hy + 5, R["fog"], shade=False); f.p(ix, hy + 6, R["fog"], shade=False)
        f.p(11, hy + 9, dk(s["skin"]), shade=False); f.p(12, hy + 9, dk(s["skin"]), shade=False)
    else:
        f.rect(11, hy + 9, 12, hy + 9, dk(s["skin"], 2), shade=False)


def body_front(f, s, g, pose, back=False):
    hy, ty, ly = g["hy"], g["ty"], g["ly"]
    cr = pose.get("crouch", 0)
    # 腿 + 鞋（3 像素宽，中间空 2 像素给描边）
    for side, lift in (("l", pose.get("lift_l", 0)), ("r", pose.get("lift_r", 0))):
        x0 = 8 if side == "l" else 13
        if cr:
            x0 += -1 if side == "l" else 1
        foot = FEET - lift
        for y in range(ly, foot - 1):
            f.rect(x0, y, x0 + 2, y, s["pants"])
        sx0 = x0 - 1 if side == "l" else x0
        f.rect(sx0, foot - 1, sx0 + 3, foot - 1, s["shoes"])
        f.rect(sx0, foot, sx0 + 3, foot, s["sole"])
    # 躯干：肩宽 12，身体宽 10
    f.rect(6, ty, 17, ty + 1, s["top"])
    f.rect(7, ty + 2, 16, ly - 1, s["top"])
    f.rect(8, ly - 1, 15, ly - 1, dk(s["top"]))                         # 下摆褶
    # 手臂（1 像素宽，肩下与躯干之间有描边缝）
    reach = pose.get("reach", 0)
    sleeve = s["arm"]
    for side in ("l", "r"):
        x = 5 if side == "l" else 18
        if side in pose.get("hide_arm", ()):
            continue
        if reach:
            hx = 8 if side == "l" else 15
            f.rect(x, ty + 1, x, ty + 3, sleeve)
            f.p(x + (1 if side == "l" else -1), ty + 4, sleeve)
            f.p(hx, ty + 4 + reach, s["skin"], shade=False)
            f.p(hx, ty + 5 + reach, s["skin"], shade=False)
            continue
        end = ty + 6 + pose.get("arm_" + side, 0) - cr
        f.rect(x, ty + 1, x, end, sleeve)
        f.p(x, end + 1, s["skin"]); f.p(x, end + 2, s["skin"])
    # 头：10 宽 10 高
    f.rect(7, hy, 16, hy + 9, s["skin"])
    f.rect(10, hy + 9, 13, hy + 9, dk(s["skin"]))                      # 下巴下的脖子阴影
    if back:
        f.rect(7, hy, 16, hy + 8, s["hair"])
        f.rect(9, hy + 2, 9, hy + 6, dk(s["hair"]), shade=False)       # 发丝
        f.rect(13, hy + 3, 13, hy + 7, dk(s["hair"]), shade=False)
    else:
        f.rect(7, hy, 16, hy + 3, s["hair"])
        f.rect(7, hy + 4, 7, hy + 5, s["hair"]); f.rect(16, hy + 4, 16, hy + 5, s["hair"])
        f.p(6, hy + 6, s["skin"]); f.p(17, hy + 6, s["skin"])          # 耳朵
        if not pose.get("no_face"):
            face(f, s, hy, s.get("mood", "neutral"))


# ---------------------------------------------------------------- 侧面
def side_leg(f, hipx, top, off, lift, col, shoe, sole):
    """侧视腿：3 像素宽，从髋部斜到脚；lift>0 时脚抬起。"""
    foot_y = FEET - lift
    footx = hipx + off
    n = foot_y - 1 - top
    for i in range(n):
        t = i / max(n - 1, 1)
        x = round(hipx + (footx - hipx) * t)
        f.rect(x, top + i, x + 2, top + i, col, shade=False)
    # 鞋：4 像素，脚尖朝前（朝左）
    f.rect(footx - 1, foot_y - 1, footx + 2, foot_y - 1, shoe, shade=False)
    f.rect(footx - 1, foot_y, footx + 2, foot_y, sole, shade=False)


def side_arm(f, sx, top, ax, cr, sleeve, skin, width=2):
    """侧视手臂：肩 (sx, top) 到手 (sx+ax, top+7)。ax<0 = 向前摆。"""
    bottom = top + 7 - cr
    n = bottom - top
    pts = [(round(sx + ax * (i / n) ** 2), top + i) for i in range(n + 1)]
    for x, y in pts[:-2]:
        f.rect(x, y, x + width - 1, y, sleeve, shade=False)
    for x, y in pts[-2:]:
        f.rect(x, y, x + width - 1, y, skin, shade=False)


def body_side(f, s, g, pose):
    """朝左的侧视图。近侧腿 / 手臂正常色，远侧压暗 1 档。"""
    hy, ty, ly = g["hy"], g["ty"], g["ly"]
    cr = pose.get("crouch", 0)
    near_off, near_lift, far_off, far_lift = pose.get("legs", (0, 0, 0, 0))
    ax = pose.get("arm", 0)
    hide = pose.get("hide_arm", ())
    reach = pose.get("reach", 0)
    sleeve = s["arm"] if s["arm"] != s["top"] else dk(s["top"])
    side_leg(f, 10, ly, far_off, far_lift, dk(s["pants"]), dk(s["shoes"]), dk(s["sole"]))
    if not reach and "near" not in hide:
        side_arm(f, 12, ty + 1, -ax, cr, dk(sleeve), dk(s["skin"]))
    side_leg(f, 10, ly, near_off, near_lift, s["pants"], s["shoes"], s["sole"])
    # 躯干
    f.rect(8, ty, 15, ly - 1, s["top"])
    f.rect(9, ly - 1, 14, ly - 1, dk(s["top"]))
    # 头：脸朝左
    f.rect(7, hy, 16, hy + 9, s["skin"])
    f.rect(7, hy, 16, hy + 3, s["hair"])
    f.rect(12, hy + 4, 16, hy + 7, s["hair"])
    f.rect(13, hy + 5, 13, hy + 6, s["skin"])                           # 耳朵
    f.p(6, hy + 6, s["skin"])                                           # 鼻子
    if not pose.get("no_face"):
        f.p(9, hy + 5, R["ink"], shade=False); f.p(9, hy + 6, R["ink"], shade=False)
        f.p(8, hy + 9, dk(s["skin"], 2), shade=False)
    # 近侧手臂
    if reach:
        f.rect(11, ty + 1, 12, ty + 3, sleeve)
        f.rect(11 - reach * 3, ty + 4, 12, ty + 4, sleeve)
        f.p(10 - reach * 3, ty + 4, s["skin"], shade=False)
    elif "near" not in hide:
        side_arm(f, 11, ty + 1, ax, cr, sleeve, s["skin"])


# ---------------------------------------------------------------- 配件：西奥
def acc_theo(f, d, g, pose):
    hy, ty, ly = g["hy"], g["ty"], g["ly"]
    cap, cap_sh = R["red"], R["maroon"]
    act = pose.get("action")
    if d in ("down", "up"):
        f.rect(7, hy - 1, 16, hy + 2, cap); f.rect(8, hy - 2, 15, hy - 2, cap)
        f.p(11, hy - 2, R["orange"], shade=False)                       # 顶扣
        if d == "down":
            f.rect(6, hy + 3, 17, hy + 3, cap_sh)                        # 压低的帽檐
            f.rect(8, hy + 4, 15, hy + 4, dk(R["skin_lt"]), shade=False)  # 帽檐投影
            f.p(7, hy + 4, R["brown"]); f.p(16, hy + 4, R["brown"])
            f.rect(11, ty, 12, ty + 1, R["fog"])                          # 夹克领口
            f.rect(12, ty + 2, 12, ly - 2, R["denim"], shade=False)       # 拉链
            f.line(16, ty, 9, ty + 7, R["brown"])                         # 斜挎包带
            f.rect(17, ty + 6, 19, ty + 9, R["olive"]); f.rect(17, ty + 6, 19, ty + 6, R["moss"])
            if not act and not pose.get("reach"):
                # 抱在胸前的写字板 + 左手横托
                f.rect(8, ty + 2, 13, ty + 8, R["tan"])
                f.rect(9, ty + 3, 12, ty + 8, R["cream"])
                f.rect(10, ty + 2, 11, ty + 2, R["fog"])
                for y in (ty + 4, ty + 6):
                    f.rect(9, y, 11, y, R["skin_lt"], shade=False)
                f.p(6, ty + 6, R["sky"]); f.p(7, ty + 6, R["skin_lt"])
        else:
            f.p(11, hy + 2, R["brown"]); f.p(12, hy + 2, R["brown"])         # 帽后扣带
            f.rect(8, ty + 1, 15, ty + 7, R["olive"])                         # 帆布书包
            f.rect(8, ty + 1, 15, ty + 3, R["moss"]); f.rect(11, ty + 3, 12, ty + 4, R["brown"])
            f.line(6, ty, 15, ty + 1, R["brown"])
    else:
        f.rect(8, hy - 1, 16, hy + 2, cap); f.rect(9, hy - 2, 15, hy - 2, cap)
        f.rect(3, hy + 3, 9, hy + 3, cap_sh)                                  # 帽檐伸向前
        f.rect(15, ty + 1, 17, ty + 8, R["olive"])                            # 背后书包
        f.rect(15, ty + 1, 17, ty + 2, R["moss"])
        if not act and not pose.get("reach"):
            f.rect(6, ty + 2, 7, ty + 8, R["tan"]); f.rect(6, ty + 3, 6, ty + 7, R["cream"])
    if act == "mark" and d == "down":
        f.rect(6, ty + 1, 10, ty + 7, R["tan"]); f.rect(7, ty + 2, 9, ty + 7, R["cream"])
        f.p(5, ty + 5, R["skin_lt"])
        if pose["af"] == 0:
            f.rect(18, ty + 1, 18, ty + 5, R["sky"]); f.p(18, ty + 6, R["skin_lt"])
        else:  # 手臂伸出，铅笔指向前方
            f.rect(18, ty + 1, 21, ty + 1, R["sky"]); f.p(22, ty + 1, R["skin_lt"])
            f.p(23, ty, R["yellow"], post=True); f.p(22, ty - 1, R["yellow"], post=True)
    if act == "photo" and d == "down":
        f.rect(8, hy + 4, 15, hy + 8, R["ink"])                           # 相机挡住脸
        f.rect(10, hy + 5, 13, hy + 7, R["asphalt"]); f.rect(11, hy + 6, 12, hy + 6, R["sky"])
        f.p(7, hy + 7, R["skin_lt"]); f.p(16, hy + 7, R["skin_lt"])
        f.rect(7, hy + 8, 7, ty + 2, R["red"]); f.rect(16, hy + 8, 16, ty + 2, R["red"])
        if pose["af"] == 2:  # 闪光
            for x, y in ((11, hy), (12, hy), (11, hy - 1), (5, hy + 5), (18, hy + 5), (4, hy + 6),
                         (19, hy + 6), (7, hy + 2), (16, hy + 2), (12, hy + 4)):
                f.p(x, y, R["white"], post=True)


# ---------------------------------------------------------------- 配件：琼
def braid(f, x, y0, y1, hair, tie):
    for y in range(y0, y1 + 1):
        f.rect(x, y, x + 1, y, hair)
        if (y - y0) % 2 == 1:
            f.p(x + 1, y, R["brown_dk"], shade=False)
    f.rect(x, y1 + 1, x + 1, y1 + 1, tie)


def acc_june(f, d, g, pose):
    hy, ty, ly = g["hy"], g["ty"], g["ly"]
    hair = R["umber"]
    ant = pose.get("ant", 0)
    act = pose.get("action")
    if d == "down":
        braid(f, 5, hy + 3, ty + 4, hair, R["orange"])
        braid(f, 17, hy + 3, ty + 4, hair, R["orange"])
        f.p(11, hy + 1, R["brown_dk"], shade=False); f.p(12, hy + 1, R["brown_dk"], shade=False)
        # 大圆眼镜：3×3 镜框 + 白色反光
        for cx in (9, 14):
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, -1), (-1, 1), (1, 1)):
                f.p(cx + dx, hy + 6 + dy, R["ink"], shade=False)
            f.p(cx, hy + 6, R["white"], shade=False)
        f.rect(11, hy + 6, 12, hy + 6, R["ink"], shade=False)
        f.rect(11, hy + 9, 12, hy + 9, R["maroon"], shade=False)
        f.rect(9, ty, 14, ty + 1, R["orange"]); f.rect(9, ty + 1, 14, ty + 1, R["red"])  # 高领
        # 背带裤
        f.rect(9, ty + 3, 14, ly - 1, R["denim"])
        f.rect(8, ty + 1, 8, ty + 3, R["denim"]); f.rect(15, ty + 1, 15, ty + 3, R["denim"])
        f.p(9, ty + 3, R["amber"], shade=False); f.p(14, ty + 3, R["amber"], shade=False)
        f.rect(10, ty + 5, 13, ty + 5, R["navy"], shade=False)              # 胸袋
        f.rect(16, ly - 3, 18, ly, R["olive"]); f.rect(16, ly - 3, 18, ly - 3, R["moss"])  # 工具包
        if not act:
            f.rect(6, ly - 2, 7, ly + 1, R["asphalt"]); f.p(6, ly - 1, R["red"], shade=False)
            f.line(6, ly - 3, 5 + ant, hy, R["ink"], post=True)
            f.p(5 + ant, hy - 1, R["red"], post=True)
    elif d == "up":
        braid(f, 9, hy + 6, ty + 5, hair, R["orange"])
        braid(f, 13, hy + 6, ty + 5, hair, R["orange"])
        f.rect(8, ty + 1, 8, ly - 1, R["denim"]); f.rect(15, ty + 1, 15, ly - 1, R["denim"])
        f.rect(9, ly - 3, 14, ly - 1, R["denim"])
        f.rect(5, ly - 3, 7, ly, R["olive"])
        f.rect(16, ly - 2, 17, ly + 1, R["asphalt"])
        f.line(17, ly - 3, 18 - ant, hy, R["ink"], post=True)
        f.p(18 - ant, hy - 1, R["red"], post=True)
    else:
        braid(f, 14, hy + 4, ty + 5, hair, R["orange"])
        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, -1), (-1, 1), (1, 1)):
            f.p(9 + dx, hy + 6 + dy, R["ink"], shade=False)
        f.p(9, hy + 6, R["white"], shade=False)
        f.rect(11, hy + 5, 12, hy + 5, R["ink"], shade=False)              # 镜腿
        f.rect(8, ty, 11, ty + 1, R["orange"])
        f.rect(8, ty + 3, 11, ly - 1, R["denim"])
        f.rect(14, ly - 3, 16, ly, R["olive"])
        if not act:
            f.line(14, ly - 2, 15 + ant, hy - 2, R["ink"], post=True)
            f.p(15 + ant, hy - 3, R["red"], post=True)
    if act == "tune" and d == "down":
        f.rect(16, hy + 4, 18, hy + 8, R["asphalt"]); f.p(17, hy + 6, R["red"], shade=False)
        f.p(18, ty + 1, R["orange"]); f.p(18, ty + 2, R["brown"])
        tip = (-1, 0, 1)[pose["af"]]
        f.line(18, hy + 3, 19 + tip, hy - 3, R["ink"], post=True)
        f.p(19 + tip, hy - 4, R["red"], post=True)
        if pose["af"] == 1:
            for x, y in ((21, hy + 1), (22, hy + 2), (22, hy + 3), (21, hy + 4)):
                f.p(x, y, R["yellow"], post=True)
    if act == "repair" and d == "down":
        x = 9 + pose["af"]
        f.p(x, ly + 2, R["fog"], post=True); f.p(x, ly + 3, R["fog"], post=True)
        f.p(x - 1, ly + 4, R["yellow"], post=True); f.p(x + 3, ly + 4, R["amber"], post=True)


# ---------------------------------------------------------------- 配件：菲利克斯
def acc_felix(f, d, g, pose):
    hy, ty, ly = g["hy"], g["ty"], g["ly"]
    hair, hl = R["umber"], R["brown_dk"]
    act = pose.get("action")
    if d in ("down", "up"):
        for x, y in ((7, hy - 1), (9, hy - 2), (10, hy - 1), (13, hy - 2), (15, hy - 1), (16, hy - 1),
                     (6, hy + 1), (17, hy + 2), (6, hy + 3)):
            f.p(x, y, hair)
        f.p(10, hy, hl, shade=False); f.p(14, hy + 1, hl, shade=False)
        # 过大的牛仔外套：更宽，下摆盖过腰
        f.rect(6, ty, 17, ly, R["denim"])
        f.rect(6, ty, 17, ty, R["sky"])                                    # 领子
        f.rect(7, ly, 16, ly, R["navy"])
        if d == "down":
            f.rect(10, ty + 1, 13, ly - 1, R["cream"])                     # 敞开，露出白 T 恤
            f.rect(9, ty + 1, 9, ly, R["navy"], shade=False); f.rect(14, ty + 1, 14, ly, R["navy"], shade=False)
            f.p(8, ty + 4, R["sky"], shade=False); f.p(15, ty + 4, R["sky"], shade=False)  # 胸袋扣
        else:
            f.rect(11, ty + 2, 12, ly - 1, R["navy"], shade=False)          # 后背缝线
            # 后脑勺乱发：更多朝各个方向翘起的发梢 + 后颈的碎发
            for x, y in ((8, hy - 2), (12, hy - 2), (14, hy - 3), (17, hy), (5, hy + 3), (18, hy + 4),
                         (6, hy + 6), (17, hy + 7), (8, hy + 9), (11, hy + 9), (14, hy + 9), (16, hy + 9)):
                f.p(x, y, hair)
            for x, y in ((9, hy + 2), (12, hy + 4), (15, hy + 2), (10, hy + 6), (14, hy + 7), (8, hy + 5)):
                f.p(x, y, hl, shade=False)
            for x, y in ((11, hy + 1), (13, hy + 5), (9, hy + 7)):
                f.p(x, y, R["ink"], shade=False)
            f.rect(14, ly + 1, 14, ly + 3, R["brown"])                      # 屁股兜里的弹弓
            for x, y in ((13, ly), (15, ly), (13, ly - 1), (15, ly - 1)):
                f.p(x, y, R["brown"], post=True)
    else:
        for x, y in ((8, hy - 1), (10, hy - 2), (12, hy - 1), (14, hy - 2), (16, hy - 1), (17, hy + 1), (17, hy + 3)):
            f.p(x, y, hair)
        f.p(11, hy, hl, shade=False)
        f.rect(8, ty, 16, ly, R["denim"]); f.rect(8, ty, 12, ty, R["sky"])
        f.rect(9, ly, 15, ly, R["navy"])
        f.rect(15, ly + 1, 15, ly + 2, R["brown"]); f.p(16, ly - 1, R["brown"], post=True); f.p(16, ly, R["brown"], post=True)
        f.p(7, hy + 9, R["white"], shade=False)                             # 侧面露齿笑
    if act in ("aim", "shoot"):
        pull = act == "aim" and pose["af"] == 1
        B = R["brown"]
        if d == "down":
            f.rect(10, ty + 3, 13, ty + 4, R["skin_md"])
            for x, y in ((9, ty + 6), (14, ty + 6), (10, ty + 7), (13, ty + 7), (11, ty + 8), (12, ty + 8), (11, ty + 9), (12, ty + 9)):
                f.p(x, y, B, post=True)
            if pull:
                f.rect(10, ty + 5, 13, ty + 5, R["cream"], post=True)
            if act == "shoot":
                f.p(11, ty + 12, R["fog"], post=True); f.p(12, ty + 12, R["fog"], post=True)
        elif d == "up":
            f.rect(5, ty - 2, 5, ty + 1, R["denim"]); f.rect(18, ty - 2, 18, ty + 1, R["denim"])
            for x, y in ((9, hy - 3), (14, hy - 3), (10, hy - 2), (13, hy - 2), (11, hy - 1), (12, hy - 1)):
                f.p(x, y, B, post=True)
            if act == "shoot":
                f.p(11, 0, R["fog"], post=True)
        else:
            f.rect(5, ty + 3, 11, ty + 4, R["denim"])
            f.rect(3, ty + 3, 4, ty + 4, R["skin_md"])
            for x, y in ((2, ty + 2), (2, ty + 5), (1, ty + 1), (1, ty + 6), (2, ty + 3), (2, ty + 4)):
                f.p(x, y, B, post=True)
            if pull:
                f.rect(12, ty + 3, 13, ty + 3, R["cream"], post=True)
            if act == "shoot":
                f.p(0, ty + 3, R["fog"], post=True)


# ---------------------------------------------------------------- 配件：以斯拉
def acc_ezra(f, d, g, pose):
    hy, ty, ly = g["hy"], g["ty"], g["ly"]
    curl, hl = R["brown_dk"], R["brown"]
    act = pose.get("action")
    # 卷发：顶部和两侧凹凸 + 棋盘高光
    for x in range(6, 18, 2):
        f.p(x, hy - 1, curl)
    f.p(6, hy + 1, curl); f.p(17, hy + 1, curl); f.p(6, hy + 3, curl); f.p(17, hy + 3, curl)
    top_rows = 8 if d == "up" else 3
    for y in range(hy, hy + top_rows):
        for x in range(8, 16):
            if (x + y) % 3 == 0:
                f.p(x, y, hl, shade=False)
    # 厚毛线开衫：竖向罗纹
    x0, x1 = (8, 15) if d in ("left", "right") else (7, 16)
    for x in range(x0 + 1, x1, 2):
        f.rect(x, ty + 2, x, ly - 2, dk(R["fog"]), shade=False)
    if d == "down":
        f.rect(11, ty, 12, ly - 1, R["slate"], shade=False)                 # 门襟
        f.p(12, ty + 4, R["umber"], shade=False); f.p(12, ty + 7, R["umber"], shade=False)
        # 红色相机带 + 黑色单反
        f.line(9, ty, 9, ty + 3, R["red"]); f.line(14, ty, 14, ty + 3, R["red"])
        if act != "chalk":
            f.rect(9, ty + 3, 14, ty + 6, R["ink"])
            f.rect(10, ty + 2, 11, ty + 2, R["ink"])                        # 取景器凸起
            f.rect(11, ty + 4, 12, ty + 5, R["asphalt"], shade=False); f.p(11, ty + 4, R["sky"], shade=False)
            f.p(13, ty + 3, R["fog"], shade=False)
    elif d == "up":
        f.rect(9, ty, 14, ty, R["red"])
    else:
        # 侧面的单反：机身 + 向前伸的镜头筒 + 顶上的五棱镜，带高光，不再是一团黑
        f.rect(6, ty + 3, 8, ty + 6, R["ink"])
        f.rect(7, ty + 2, 8, ty + 2, R["ink"])                                   # 五棱镜
        f.rect(6, ty + 3, 8, ty + 3, R["asphalt"], shade=False)                  # 机身顶面高光
        f.rect(3, ty + 4, 5, ty + 5, R["asphalt"])                               # 镜头筒
        f.p(3, ty + 4, R["sky"], shade=False); f.p(3, ty + 5, R["slate"], shade=False)  # 镜片反光
        f.p(5, ty + 4, R["fog"], shade=False)                                     # 对焦环
        f.line(8, ty + 3, 11, ty, R["red"])
    if act == "chalk":
        x = 5 + pose["af"] * 3
        for dx in range(3):
            f.p(x + dx, FEET, R["white"], post=True)
        f.p(x + 2 - pose["af"] * 2, FEET - 1, R["white"], post=True)


# ---------------------------------------------------------------- 配件：雷恩
def acc_wren(f, d, g, pose):
    hy, ty, ly = g["hy"], g["ty"], g["ly"]
    Y, Ysh = R["yellow"], R["mustard"]
    hair = R["fog"]
    coat_end = min(ly + 4, FEET - 3)
    if d in ("down", "up"):
        # 雨衣：A 字，下摆盖住膝盖
        for y in range(ty, coat_end + 1):
            spread = (y - ty) // 4
            f.rect(7 - spread, y, 16 + spread, y, Y)
        f.rect(6, coat_end, 17, coat_end, Ysh)
        # 兜帽
        f.rect(6, hy - 1, 17, hy + 9, Y)
        f.rect(7, hy - 2, 16, hy - 2, Y)
        if d == "down":
            f.rect(8, hy + 1, 15, hy + 9, R["cream"])                        # 帽口里的脸
            f.rect(8, hy + 1, 15, hy + 2, hair)                              # 刘海
            f.rect(8, hy + 3, 8, ty + 3, hair); f.rect(15, hy + 3, 15, ty + 3, hair)  # 长发垂到胸前
            f.p(9, ty + 4, hair); f.p(14, ty + 4, hair)
            f.rect(6, hy + 10, 17, hy + 10, Ysh)
            face(f, {"skin": R["cream"], "hair": hair}, hy, "stare")
            f.rect(11, ty + 1, 12, coat_end - 1, Ysh, shade=False)            # 门襟
            f.p(11, ty + 3, R["white"], shade=False); f.p(11, ty + 6, R["white"], shade=False)
            # 鼓鼓的口袋，一个露出瓶盖
            f.rect(7, ly, 9, ly + 2, Ysh); f.p(8, ly, R["amber"], shade=False)
            f.rect(14, ly, 16, ly + 2, Ysh); f.p(15, ly + 1, R["fog"], shade=False)
            drip = pose.get("drip")
            if drip is not None:
                for x, y in ((6, coat_end + 1 + drip), (17, coat_end + 2 - drip), (11, coat_end + 1 + drip)):
                    f.p(x, y, R["sky"], post=True)
        else:
            # 兜帽下沿垂出的几缕长发（参差不齐，不再是一整块灰）
            for x, n in ((8, 3), (9, 5), (10, 4), (12, 6), (13, 4), (14, 5), (15, 2)):
                f.rect(x, ty, x, ty + n, hair if x % 2 else R["fog"], shade=False)
                f.p(x, ty + n, dk(hair), shade=False)
            f.rect(7, ty, 16, ty, R["mustard"], shade=False)                 # 兜帽下沿的阴影
            f.rect(11, hy + 1, 12, hy + 8, Ysh, shade=False)                  # 兜帽缝线
    else:
        for y in range(ty, coat_end + 1):
            spread = (y - ty) // 5
            f.rect(8 - spread, y, 15 + spread, y, Y)
        f.rect(7, coat_end, 16, coat_end, Ysh)
        f.rect(8, hy - 1, 17, hy + 9, Y); f.rect(9, hy - 2, 16, hy - 2, Y)
        f.rect(6, hy + 1, 10, hy + 9, R["cream"])                            # 侧脸
        f.rect(6, hy + 1, 10, hy + 2, hair)
        f.rect(10, hy + 3, 10, ty + 4, hair)
        f.p(5, hy + 6, R["cream"])
        f.p(8, hy + 5, R["ink"], shade=False); f.p(8, hy + 6, R["ink"], shade=False)
        f.rect(7, ly, 9, ly + 2, Ysh)


ACC = {"theo": acc_theo, "june": acc_june, "felix": acc_felix, "ezra": acc_ezra, "wren": acc_wren}
MOOD = {"theo": "worried", "felix": "grin", "wren": "stare"}


# ---------------------------------------------------------------- 渲染单帧（骨架）
def spec_for(name):
    s = dict(SPECS[name])
    s["mood"] = MOOD.get(name, "neutral")
    cj = CONCEPT_OUT / f"{name}_colors.json"
    if cj.exists():
        data = json.loads(cj.read_text(encoding="utf-8"))
        for k in CONCEPT_KEYS:
            if data.get(k):
                s[k] = data[k]
    return s


def frame(name, d, **pose):
    s = spec_for(name)
    side = d in ("left", "right")
    f = Fig(FW, FH)
    g = geo(s, pose)
    if side:
        body_side(f, s, g, pose)
        ACC[name](f, "left", g, pose)
        if d == "right":
            f = f.mirror()
    else:
        body_front(f, s, g, pose, back=(d == "up"))
        ACC[name](f, d, g, pose)
    return f.render()


# legs = (近腿脚偏移, 近腿抬起, 远腿脚偏移, 远腿抬起)，负数 = 向前；arm = 近侧手偏移
WALK = {
    "front": [dict(lift_l=1, arm_l=-1, arm_r=1, ant=1), dict(bob=-1, ant=0),
              dict(lift_r=1, arm_l=1, arm_r=-1, ant=-1), dict(bob=-1, ant=0)],
    "side": [dict(legs=(-4, 0, 4, 0), arm=3, ant=1),
             dict(legs=(0, 0, 2, 3), arm=0, bob=-1, ant=0),
             dict(legs=(4, 0, -4, 0), arm=-3, ant=-1),
             dict(legs=(2, 3, 0, 0), arm=0, bob=-1, ant=0)],
}
RUN = {
    "front": [dict(lift_l=2, arm_l=-2, arm_r=2, ant=2), dict(bob=-1, ant=0),
              dict(lift_r=2, arm_l=2, arm_r=-2, ant=-2), dict(bob=-1, ant=0)],
    "side": [dict(legs=(-5, 0, 5, 1), arm=4, ant=2),
             dict(legs=(0, 0, 3, 4), arm=0, bob=-1, ant=0),
             dict(legs=(5, 1, -5, 0), arm=-4, ant=-2),
             dict(legs=(3, 4, 0, 0), arm=0, bob=-1, ant=0)],
}
SNEAK_SIDE = [dict(legs=(-3, 0, 3, 0), arm=2), dict(legs=(0, 0, 1, 2), arm=0, bob=-1),
              dict(legs=(3, 0, -3, 0), arm=-2), dict(legs=(1, 2, 0, 0), arm=0, bob=-1)]


# ---------------------------------------------------------------- 从正面站立帧推导（概念图流程）
def silhouette_rows(img):
    a = img.split()[3].load()
    rows = []
    for y in range(img.height):
        runs, inside = 0, False
        for x in range(img.width):
            on = a[x, y] > 0
            if on and not inside:
                runs += 1
            inside = on
        rows.append(runs)
    return rows


def find_hip(img):
    """髋部行：从脚往上，轮廓一直是两段（两条腿）的最上面一行；找不到就取高度的 68%。"""
    rows = silhouette_rows(img)
    bottom = max(y for y, r in enumerate(rows) if r)
    y = bottom
    while y > 0 and rows[y - 1] >= 2:
        y -= 1
    return y if bottom - y >= 3 else int(img.height * 0.68)


def lift_leg(img, hip, side, k):
    """把一条腿抬起 k 像素：从膝盖往下整体上移 k 行（删掉膝盖处 k 行）。"""
    out = img.copy()
    src, dst = img.load(), out.load()
    cx = img.width // 2
    xs = range(0, cx) if side == "l" else range(cx, img.width)
    knee = hip + (img.height - hip) // 2
    for x in xs:
        for y in range(knee, img.height):
            sy = y + k
            dst[x, y] = src[x, sy] if sy < img.height else (0, 0, 0, 0)
    return out


def shift_upper(img, hip, dy):
    """髋部以上整体移动 dy（-1 = 上移），腿不动 → 起伏感 / 呼吸 / 蹲低。"""
    out = Image.new("RGBA", img.size)
    out.alpha_composite(img.crop((0, hip, img.width, img.height)), (0, hip))
    tmp = Image.new("RGBA", img.size)
    tmp.alpha_composite(img.crop((0, 0, img.width, hip + 1)), (0, dy))
    out.alpha_composite(tmp)
    return out


def front_to_back(img, s):
    """背面草稿：头部里的肤色和五官换成发色，最下一行留作后颈。胸前道具要手工清掉。"""
    out = img.copy()
    px = out.load()
    bbox = img.split()[3].getbbox()
    head_bottom = bbox[1] + (bbox[3] - bbox[1]) * 10 // 31
    skins = {hex2rgb(s["skin"]), hex2rgb(dk(s["skin"])), hex2rgb(dk(s["skin"], 2))}
    ink = hex2rgb(R["ink"])
    hair = hex2rgb(s["hair"])
    src = img.load()

    def interior(x, y):
        return all(0 <= x + dx < img.width and 0 <= y + dy < img.height and src[x + dx, y + dy][3]
                   for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))

    head_h = head_bottom - bbox[1]
    # 脸框：头部中间那一段宽度的 70%，从头高 30% 处到下巴，不管什么颜色都换成头发
    probe = bbox[1] + head_h * 6 // 10
    xs = [x for x in range(img.width) if src[x, probe][3]]
    cx, half = (xs[0] + xs[-1]) / 2, (xs[-1] - xs[0]) * 0.35
    for y in range(bbox[1], head_bottom):
        for x in range(img.width):
            r, g, b, a = src[x, y]
            if not a or not interior(x, y):
                continue
            in_face = y >= bbox[1] + head_h * 3 // 10 and abs(x - cx) <= half
            if in_face or (r, g, b) in skins or (r, g, b) == ink:
                px[x, y] = (*hair, 255)
    return out


def concept_front(name, view="front"):
    p = CONCEPT_OUT / f"{name}_{view}.png"
    if p.exists():
        img = Image.open(p).convert("RGBA")
        if img.size == (FW, FH):
            return img
    return None


def derived_frames(base, s, label, d):
    """站立和行走类动画，从一张静止帧推导（手臂不动，需要时手工补摆臂）。"""
    hip = find_hip(base)
    if label == "idle":
        return [base, shift_upper(base, hip, 1)]
    if label == "interact":  # 低头弯腰一下
        return [shift_upper(base, hip, 1), shift_upper(base, hip, 2), shift_upper(base, hip, 1)]
    k = {"walk": 1, "run": 2, "sneak": 1}[label]
    frames = [lift_leg(base, hip, "l", k), shift_upper(base, hip, -1),
              lift_leg(base, hip, "r", k), shift_upper(base, hip, -1)]
    if label == "sneak":
        frames = [shift_upper(f, hip, 2) for f in frames]
    return frames


# ---------------------------------------------------------------- 整张表
def build_kid(name):
    sb = SheetBuilder(f"spr_{name}", FW, FH)
    s = spec_for(name)
    # 朝下用审核过的正面帧；朝上只有手画了 <name>_back.png 才用，否则用骨架背面
    views = {"down": concept_front(name, "front"), "up": concept_front(name, "back")}
    sb.source = "concept" if views["down"] is not None else "rig"
    use_concept = lambda d: views.get(d) is not None  # noqa: E731

    for d in DIRS:
        if use_concept(d):
            ids = [sb.add(f) for f in derived_frames(views[d], s, "idle", d)]
        else:
            a = frame(name, d)
            ids = [sb.add(a), sb.add(breathe(a))]
        sb.anim(f"idle_{d}", ids, 2)
    for label, table, rate, extra in (("walk", WALK, 8, {}), ("run", RUN, 12, {}),
                                      ("sneak", WALK, 6, {"crouch": 1})):
        for d in DIRS:
            if use_concept(d):
                frames = derived_frames(views[d], s, label, d)
            else:
                key = "side" if d in ("left", "right") else "front"
                poses = SNEAK_SIDE if (extra and key == "side") else table[key]
                frames = [frame(name, d, **dict(p, **extra)) for p in poses]
            sb.anim(f"{label}_{d}", [sb.add(f) for f in frames], rate)
    for d in DIRS:
        if use_concept(d):
            ids = [sb.add(f) for f in derived_frames(views[d], s, "interact", d)]
            sb.anim(f"interact_{d}", ids, 8, 0)
            continue
        ids = [sb.add(frame(name, d, reach=1)), sb.add(frame(name, d, reach=2, bob=1)),
               sb.add(frame(name, d, reach=1))]
        sb.anim(f"interact_{d}", ids, 8, 0)
    extras(name, sb)
    apply_manual(sb)
    return sb


def breathe(img):
    """呼吸帧：第 20 行以上整体下移 1 像素。"""
    out = img.copy()
    top = img.crop((0, 0, FW, 20))
    out.paste((0, 0, 0, 0), (0, 0, FW, 21))
    out.alpha_composite(top, (0, 1))
    return out


def extras(name, sb):
    if name == "theo":
        ids = [sb.add(frame("theo", "down", action="mark", af=i, hide_arm=("l", "r"))) for i in range(2)]
        sb.anim("mark_down", ids, 6, 0)
        ids = [sb.add(frame("theo", "down", action="photo", af=i, hide_arm=("l", "r"))) for i in range(3)]
        sb.anim("photo_down", ids, 6, 0)
    if name == "june":
        ids = [sb.add(frame("june", "down", action="tune", af=i, hide_arm=("r",))) for i in range(3)]
        sb.anim("tune_down", ids, 6, -1)
        ids = [sb.add(frame("june", "down", action="repair", af=i, crouch=1, reach=2)) for i in range(3)]
        sb.anim("repair_down", ids, 6, -1)
    if name == "felix":
        for d in DIRS:
            ids = [sb.add(frame("felix", d, action="aim", af=i, hide_arm=("l", "r", "near"))) for i in range(2)]
            sb.anim(f"aim_{d}", ids, 4, 0)
            i = sb.add(frame("felix", d, action="shoot", af=0, hide_arm=("l", "r", "near")))
            sb.anim(f"shoot_{d}", [i], 1, 0)
    if name == "ezra":
        ids = [sb.add(frame("ezra", "down", action="chalk", af=i, crouch=1, reach=2)) for i in range(2)]
        sb.anim("chalk_down", ids, 3, -1)
    if name == "wren":
        ids = [sb.add(frame("wren", "down", drip=k)) for k in range(2)]
        sb.anim("drip_down", ids, 2, -1)


def apply_manual(sb):
    """手工修过的像素优先：整张表或单帧。帧顺序必须和清单一致。"""
    whole = MANUAL / f"{sb.key}.png"
    if whole.exists():
        img = Image.open(whole).convert("RGBA")
        for i in range(len(sb.frames)):
            x, y = (i % sb.cols) * FW, (i // sb.cols) * FH
            if y + FH <= img.height:
                sb.frames[i] = img.crop((x, y, x + FW, y + FH))
        sb.source = "manual"
    folder = MANUAL / sb.key
    if folder.is_dir():
        for p in sorted(folder.glob("*.png")):
            if p.stem.isdigit() and int(p.stem) < len(sb.frames):
                sb.frames[int(p.stem)] = Image.open(p).convert("RGBA")


# ---------------------------------------------------------------- 暗面版
def dark_char(img):
    return remap_image(img, CHAR_DARK_MAP, default=char_dark)


def ezra_dark(img):
    """以斯拉暗面版：褪色调色 + 手、开衫下摆和鞋半透明。"""
    out = dark_char(img)
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a and (y >= 26 or (y >= 20 and (x <= 5 or x >= 18))):
                px[x, y] = (r, g, b, 120)
    return out


def ezra_trapped():
    """被困版：悬浮在胶片薄膜里。32×40，2 帧（薄膜轻微波动）。"""
    base = ezra_dark(frame("ezra", "down", arm_l=1, arm_r=1))
    sb = SheetBuilder("spr_ezra_trapped", 32, 40, layer="dark")
    film, edge, hole = hex2rgb(D["ghost"]), hex2rgb(D["teal_lt"]), hex2rgb(D["deep"])
    ids = []
    for k in range(2):
        img = Image.new("RGBA", (32, 40))
        img.alpha_composite(base, (4, 3 + k))
        px = img.load()
        for y in range(1, 39):
            wob = 1 if (y // 5 + k) % 2 else 0
            x0, x1 = 2 + wob, 29 - wob
            for x in range(x0, x1 + 1):
                r, g, b, a = px[x, y]
                if x in (x0, x1) or y in (1, 38):
                    px[x, y] = (*edge, 200)
                elif a == 0:
                    px[x, y] = (*film, 46)
                else:
                    px[x, y] = (int(r * .8 + film[0] * .2), int(g * .8 + film[1] * .2),
                                int(b * .8 + film[2] * .2), a)
            if y % 4 == 2:
                px[x0 + 1, y] = (*hole, 160); px[x1 - 1, y] = (*hole, 160)
        ids.append(sb.add(img))
    sb.anim("float", ids, 2)
    return sb


# 碰撞盒与机制文档 systems.md §0.1 对齐：孩子脚底 10×6
ANCHOR = {"origin": [0.5, 1.0], "body": {"x": 7, "y": 25, "w": 10, "h": 6}}


def build():
    entries = []
    for name in NAMES:
        sb = build_kid(name)
        entries.append(sb.write("sprites", source=sb.source, **ANCHOR))
        dkb = sb.remapped(f"spr_{name}_dark", ezra_dark if name == "ezra" else dark_char)
        entries.append(dkb.write("sprites", dark_of=f"spr_{name}", source=sb.source, **ANCHOR))
    entries.append(ezra_trapped().write("sprites", origin=[0.5, 0.5]))
    return entries
