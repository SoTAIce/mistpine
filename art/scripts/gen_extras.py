"""asset_list 剩下的 P0 / P1：照片、守卫轮廓、取景框、躲藏提示、章节结束画面。

照片都是 48×36（线索板上的小照片；点开大图由程序按 3 倍最近邻放大）。
现实照片用现实调色板 + 暗角；暗面照片（拍到底片那边）用暗面调色板 + 颗粒 + 暗角。
"""
from __future__ import annotations

import math
import random

from PIL import Image

from pixlib import REAL as R, DARK as D, Fig, SheetBuilder, hex2rgb, image_entry, grain, SHADE
from gen_tiles import symbol_mask

PW, PH = 48, 36


class P:
    """照片画布：直接画像素，最后加暗角。"""

    def __init__(self, bg):
        self.img = Image.new("RGBA", (PW, PH), (*hex2rgb(bg), 255))
        self.px = self.img.load()

    def p(self, x, y, c, a=255):
        if 0 <= x < PW and 0 <= y < PH:
            if a == 255:
                self.px[x, y] = (*hex2rgb(c), 255)
            else:
                r, g, b, _ = self.px[x, y]
                cr, cg, cb = hex2rgb(c)
                k = a / 255
                self.px[x, y] = (round(r + (cr - r) * k), round(g + (cg - g) * k), round(b + (cb - b) * k), 255)

    def rect(self, x0, y0, x1, y1, c, a=255):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.p(x, y, c, a)

    def blob(self, cx, cy, rx, ry, c, a=255, rnd=None):
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
                if d <= 1 - (rnd.random() * 0.3 if rnd else 0):
                    self.p(x, y, c, a)

    def finish(self, dark=False, seed=0):
        """暗角：四角往里两圈各压暗一档；暗面照片再加颗粒。"""
        out = self.img
        px = out.load()
        darker = {v: k for k, v in []}
        dmap = {h: SHADE.get(h, h) for h in R.values()}
        dlum = sorted(D.values(), key=lambda h: sum(hex2rgb(h)))
        for y in range(PH):
            for x in range(PW):
                dx, dy = (x - PW / 2 + 0.5) / (PW / 2), (y - PH / 2 + 0.5) / (PH / 2)
                v = dx * dx + dy * dy
                if v > 1.25:
                    r, g, b, a = px[x, y]
                    h = "#%02x%02x%02x" % (r, g, b)
                    if not dark and h in dmap:
                        px[x, y] = (*hex2rgb(dmap[h]), 255)
                    elif dark and h in dlum:
                        px[x, y] = (*hex2rgb(dlum[max(0, dlum.index(h) - 1)]), 255)
        if dark:
            out = grain(out, seed, 0.1)
        return out


def person(p, x, y, h, body, head, hair=None, a=255):
    """照片里的小人：h 像素高，脚底在 (x, y)。"""
    hw = max(2, h // 5)
    p.rect(x - hw // 2, y - h + hw + 1, x + hw // 2, y, body, a)                     # 身体
    p.rect(x - hw // 2 + (1 if hw > 2 else 0), y - h, x + hw // 2 - (1 if hw > 2 else 0), y - h + hw, head, a)
    if hair:
        p.rect(x - hw // 2 + (1 if hw > 2 else 0), y - h, x + hw // 2 - (1 if hw > 2 else 0), y - h, hair, a)


# ---------------------------------------------------------------- 照片
def photo_gray_spot():
    p = P(R["cream"])
    # 一点透视的走廊：地板梯形、两侧储物柜
    for y in range(18, PH):
        half = 6 + (y - 18) * 1.4
        p.rect(round(24 - half), y, round(23 + half), y, R["tan"])
        if y % 4 == 0:
            p.rect(round(24 - half), y, round(23 + half), y, R["skin_md"])
    p.rect(0, 0, PW - 1, 3, R["skin_lt"])
    for x in range(0, 14):                                         # 左侧储物柜
        top = 6 - x // 4
        p.rect(x, top, x, 18 + (13 - x) // 2 + 4, R["denim"] if x % 3 else R["navy"])
    p.rect(18, 9, 29, 18, R["olive"]); p.rect(20, 11, 27, 18, R["brown_dk"])   # 尽头的门
    p.rect(35, 6, 47, 20, R["cream"]); p.rect(35, 15, 47, 22, R["olive"])
    rnd = random.Random(3)
    p.blob(41, 23, 5, 4, R["fog"], 190, rnd); p.blob(42, 24, 3, 2.5, R["slate"], 170, rnd)  # 墙角的灰斑
    return p.finish()


def photo_ezra_room():
    p = P(D["slate_dk"])
    p.rect(0, 22, PW - 1, PH - 1, D["gray_dk"])                    # 地板
    p.rect(2, 18, 16, 27, D["teal_dk"]); p.rect(2, 16, 6, 19, D["ash"])   # 床
    p.rect(32, 16, 45, 22, D["cbrown"]); p.rect(33, 22, 34, 28, D["cbrown_dk"]); p.rect(43, 22, 44, 28, D["cbrown_dk"])
    p.rect(35, 6, 41, 12, D["void"]); p.p(36, 7, D["slate"])        # 墙上的照片变成黑镜子
    for x, y in symbol_mask("drop"):                                # 粉笔水滴
        p.p(16 + x, y + 1, D["ash_lt"])
    for x in range(8, 40, 7):                                       # 晾挂的底片
        p.rect(x, 0, x + 2, 4, D["cbrown_lt"], 140)
    return p.finish(True, 11)


def photo_soda_sign():
    p = P(D["slate"])
    p.rect(0, 20, PW - 1, PH - 1, D["pale"])                        # 路面（负片：发亮）
    for x in range(0, PW, 6):
        p.rect(x, 0, x + 4, 14, D["slate_dk"])                      # 店面
        p.rect(x + 1, 3, x + 3, 8, D["void"])                        # 黑镜子橱窗
    rnd = random.Random(5)
    p.blob(24, 6, 10, 4, D["redmist"], 200, rnd); p.blob(24, 6, 6, 2.5, D["redmist_lt"], 220, rnd)  # 暗红雾招牌
    for x, y in symbol_mask("arrow_down"):                          # 地上的粉笔向下箭头
        p.p(16 + x, 19 + y, D["ink"])
    for x, y in ((6, 28), (30, 31), (41, 25)):
        p.rect(x, y, x + 2, y, D["ash"])                            # 感光苔
    return p.finish(True, 12)


def photo_darkroom():
    p = P(D["deep"])
    rnd = random.Random(7)
    p.blob(24, 30, 26, 10, D["void"], 255, rnd)                      # 巨大的空洞
    p.rect(3, 14, 15, 20, D["gray"]); p.rect(5, 15, 13, 18, D["slate"])     # 水槽
    p.rect(3, 21, 4, 30, D["gray_dk"]); p.rect(14, 21, 15, 30, D["gray_dk"])
    person(p, 19, 22, 8, R["yellow"], R["yellow"], R["mustard"])     # 黄色雨衣小人影（唯一的颜色）
    for x in range(26, 46, 5):
        p.rect(x, 0, x + 2, 10 + (x % 3) * 2, D["cbrown_lt"], 150)
    return p.finish(True, 13)


def photo_father_badge():
    p = P(R["sky"])
    p.rect(0, 26, PW - 1, PH - 1, R["olive"])                         # 草坡
    # 背景水塔
    p.rect(33, 4, 45, 11, R["fog"]); p.rect(34, 3, 44, 3, R["slate"]); p.rect(33, 11, 45, 11, R["slate"])
    for x in (34, 39, 44):
        p.rect(x, 12, x, 26, R["slate"])
    # 丹尼尔：半身，戴工作证
    p.rect(8, 20, 27, PH - 1, R["denim"])                             # 外套
    p.rect(15, 20, 20, PH - 1, R["white"])                            # 衬衫
    p.rect(13, 6, 22, 18, R["skin_lt"]); p.rect(13, 5, 22, 8, R["brown_dk"]); p.rect(13, 9, 13, 12, R["brown_dk"])
    p.rect(15, 11, 15, 12, R["ink"]); p.rect(20, 11, 20, 12, R["ink"])
    p.rect(16, 15, 19, 15, R["maroon"]); p.rect(16, 19, 19, 19, R["skin_md"])
    p.rect(22, 24, 26, 29, R["cream"]); p.rect(23, 25, 25, 26, R["sky"]); p.rect(23, 28, 25, 28, R["slate"])  # 工作证
    p.rect(21, 20, 22, 24, R["red"])                                  # 证件挂绳
    return p.finish()


def photo_crime_scene():
    p = P(R["maroon"])                                               # 安全灯下的暗房，整张偏红
    p.rect(0, 24, PW - 1, PH - 1, R["umber"])
    p.rect(2, 10, 22, 18, R["slate"]); p.rect(4, 11, 20, 16, R["asphalt"])   # 水槽
    p.rect(9, 9, 13, 11, R["ink"]); p.p(10, 10, R["slate"])           # 掉在水槽边的相机
    p.rect(26, 15, 40, 21, R["cream"]); p.rect(28, 16, 38, 20, R["ink"])   # 显影盘里全黑的相纸
    p.rect(40, 2, 44, 6, R["red"]); p.blob(42, 5, 6, 5, R["orange"], 70)     # 安全灯
    for x in range(PW):                                               # 警戒线
        p.p(x, 30 + (x // 8) % 2, R["yellow"] if (x // 2) % 2 else R["ink"])
    p.rect(1, 1, 6, 4, R["white"]); p.rect(2, 2, 5, 2, R["ink"])      # 证物编号牌
    return p.finish()


def photo_final_backroom():
    p = P(D["slate"])
    p.rect(0, 22, PW - 1, PH - 1, D["gray_dk"])
    p.rect(10, 18, 38, 24, D["teal_dk"]); p.rect(10, 24, 38, 25, D["cbrown"])   # 台球桌
    p.rect(30, 2, 44, 10, D["cbrown_lt"])                              # 墙上线索板
    for x, (b, h) in zip((14, 24, 34), ((D["gray"], D["ash"]), (D["cbrown_lt"], D["pale"]), (D["gray_lt"], D["ash"]))):
        person(p, x, 22, 10, b, h, D["ink"])                            # 三人坐着
    # 西奥（最左）身后的叠影：高、白头、半透明重影
    for dx, a in ((2, 90), (1, 140), (0, 255)):
        p.rect(8 + dx, 5, 10 + dx, 20, D["pale"], a)
        p.rect(7 + dx, 1, 11 + dx, 5, D["hole"], a)
    return p.finish(True, 14)


def photo_prologue(k):
    """序章显影盘里的相纸：以斯拉的背影，身后的重影一张比一张近。"""
    p = P(R["umber"])
    p.rect(0, 0, PW - 1, PH - 1, R["brown_dk"])
    p.rect(0, 26, PW - 1, PH - 1, R["umber"])
    # 以斯拉背影（卷发、灰开衫）
    p.rect(18, 14, 29, PH - 1, R["fog"]); p.rect(19, 15, 28, PH - 1, R["slate"], 60)
    p.blob(23.5, 10, 5, 5, R["brown"])
    for x, y in ((20, 7), (24, 6), (27, 9), (21, 11), (26, 12)):
        p.p(x, y, R["tan"])
    # 重影：越来越近、越来越大、越来越清楚
    gx, gh, ga = ((40, 12, 90), (35, 20, 140), (31, 30, 190))[k]
    for dx in (1, 0):
        p.rect(gx - gh // 6 + dx, PH - gh + gh // 4, gx + gh // 6 + dx, PH - 1, R["cream"], ga - 40 * dx)
        p.rect(gx - gh // 8 + dx, PH - gh, gx + gh // 8 + dx, PH - gh + gh // 4, R["white"], ga)
    return p.finish()


PHOTOS = [
    ("photo_gray_spot", photo_gray_spot, "real"), ("photo_ezra_room", photo_ezra_room, "dark"),
    ("photo_soda_sign", photo_soda_sign, "dark"), ("photo_darkroom", photo_darkroom, "dark"),
    ("photo_father_badge", photo_father_badge, "real"), ("photo_crime_scene", photo_crime_scene, "real"),
    ("photo_final_backroom", photo_final_backroom, "dark"),
]


# ---------------------------------------------------------------- 守卫轮廓
def guardian(k):
    """6.3 节雾中缓慢转身的巨大剪影：64×96，越模糊越好。k = 0..3 转身进度。"""
    W, H = 64, 96
    img = Image.new("RGBA", (W, H))
    px = img.load()
    rnd = random.Random(40 + k)
    turn = k / 3  # 0 = 侧身，1 = 正面
    cx = 32
    for y in range(H):
        for x in range(W):
            # 轮廓：高头 + 宽肩 + 往下收窄的长躯干 + 拖地的长臂
            if y < 22:
                half = 5 + 3 * turn - abs(y - 11) * 0.25
                inside = abs(x - (cx + (1 - turn) * 4)) < half
            elif y < 40:
                half = 10 + (y - 22) * (0.6 + 0.5 * turn)
                inside = abs(x - cx) < half
            else:
                half = 18 + 8 * turn - (y - 40) * 0.18
                inside = abs(x - cx) < half
                arm = abs(abs(x - cx) - (22 + 4 * turn)) < 2 and y < 92
                inside = inside or arm
            if not inside:
                continue
            # 有序抖动 + 随机，做出雾里糊掉的边缘
            edge_fade = 1 - (y / H) * 0.5
            a = int(150 * edge_fade + rnd.randint(-40, 30))
            if (x + y * 2) % 3 == 0:
                a -= 50
            if a > 20:
                px[x, y] = (*hex2rgb(D["void"] if a > 120 else D["deep"]), max(0, min(255, a)))
    # 头部两个微弱的白点（不是眼睛，只是"对焦"的光）
    if k >= 2:
        for x in (29, 35):
            px[x + int((1 - turn) * 4), 12] = (*hex2rgb(D["ghost"]), 120 + k * 30)
    return img


# ---------------------------------------------------------------- UI
def viewfinder(flash):
    W, H = 320, 180
    img = Image.new("RGBA", (W, H), (255, 250, 240, 230) if flash else (0, 0, 0, 0))
    if flash:
        return img
    px = img.load()
    c = (*hex2rgb(R["white"]), 255)
    sh = (*hex2rgb(R["ink"]), 160)
    for (x0, y0, sx, sy) in ((24, 16, 1, 1), (295, 16, -1, 1), (24, 163, 1, -1), (295, 163, -1, -1)):
        for i in range(18):
            for (x, y) in ((x0 + i * sx, y0), (x0, y0 + i * sy)):
                px[x + 1, y + 1] = sh
                px[x, y] = c
    for i in range(-6, 7):                                    # 中心十字
        if abs(i) > 1:
            px[160 + i, 90] = c; px[160, 90 + i] = c
    for x in range(40, 60):                                   # 左下角的胶卷剩余刻度条
        if x % 4 != 3:
            px[x, 168] = (*hex2rgb(R["amber"]), 220)
    px[300, 20] = (*hex2rgb(R["red"]), 255); px[301, 20] = (*hex2rgb(R["red"]), 255)  # 录制红点
    px[300, 21] = (*hex2rgb(R["red"]), 255); px[301, 21] = (*hex2rgb(R["red"]), 255)
    return img


def hide_hint(k):
    """躲藏点提示：储物柜轮廓 + 眯起的眼睛，2 帧轻微呼吸。"""
    f = Fig(16, 16)
    f.rect(4, 1, 11, 14, R["denim"]); f.rect(4, 1, 11, 1, R["sky"])
    for y in (3, 5):
        f.rect(6, y, 9, y, R["navy"], shade=False)
    f.rect(5, 9 - k, 10, 9 - k, R["white"], shade=False)
    f.p(7, 9 - k, R["ink"], shade=False); f.p(8, 9 - k, R["ink"], shade=False)
    return f.render()


def chapter_end():
    W, H = 320, 180
    img = Image.new("RGBA", (W, H), (*hex2rgb(R["ink"]), 255))
    px = img.load()
    rnd = random.Random(8)
    for y0 in (40, 128):                                       # 上下两条胶片
        for y in range(y0, y0 + 12):
            for x in range(W):
                px[x, y] = (*hex2rgb(R["umber"]), 255)
        for x in range(4, W, 12):
            for y in range(y0 + 3, y0 + 9):
                for xx in range(x, min(W, x + 6)):
                    px[xx, y] = (*hex2rgb(R["ink"]), 255)
    for _ in range(120):
        px[rnd.randrange(W), rnd.randrange(54, 126)] = (*hex2rgb(R["asphalt"]), 255)
    for x in range(150, 170):                                  # 中间一个很小的红光点
        for y in range(88, 92):
            if (x - 160) ** 2 / 100 + (y - 90) ** 2 / 4 <= 1:
                px[x, y] = (*hex2rgb(R["red"]), 255)
    return img


def build():
    E = []
    for key, fn, layer in PHOTOS:
        E.append(image_entry(key, fn(), f"photos/{key}.png", layer=layer,
                             note="48×36 线索板小照片；点开大图按 3 倍最近邻放大，放进 ui_clue_photo_frame 的 photo_area"))
    sb = SheetBuilder("photo_prologue_print", PW, PH, "real")
    for k in range(3):
        sb.add(photo_prologue(k), f"closer_{k}")
    E.append(sb.write("photos", note="序章显影盘里的相纸，3 张变体：重影越来越近（帧 0 → 2）"))

    sb = SheetBuilder("spr_guardian_silhouette", 64, 96, "dark")
    sb.anim("turn", [sb.add(guardian(k)) for k in range(4)], 1.5, 0)
    E.append(sb.write("sprites", origin=[0.5, 1.0], note="6.3 节雾中缓慢转身的守卫剪影，只出现一次；半透明，叠在雾层下"))

    sb = SheetBuilder("ui_camera_viewfinder", 320, 180, "ui", cols=1)
    sb.add(viewfinder(False), "frame"); sb.add(viewfinder(True), "flash")
    sb.anim("shutter", [1, 0], 12, 0)
    E.append(sb.write("ui", note="拍照取景框全屏覆盖；按快门播 shutter（闪白 1 帧）"))

    sb = SheetBuilder("ui_stealth_hide_hint", 16, 16, "ui")
    sb.anim("pulse", [sb.add(hide_hint(0)), sb.add(hide_hint(1))], 2)
    E.append(sb.write("ui", origin=[0.5, 1.0]))

    E.append(image_entry("ui_chapter_end", chapter_end(), "ui/ui_chapter_end.png", layer="ui",
                         note="章节结束画面底图：两条胶片之间写章节名和'未完待续'，文字由程序渲染",
                         text_area={"x": 40, "y": 60, "w": 240, "h": 60}, text_color=R["cream"]))
    return E
