"""第三章第三批后处理。python art/ch3/scripts/process3.py [组名 ...]（默认全做）
不用出图、直接从已入库素材画的组：lamp darkroom echo door gates liquid
用 art/ch3/work/<name>.png（gen3.py 出，不入库）的组见 process3_img.py。
重复跑会覆盖同 key。位置约定同前两批：manifest 的 origin + bg_px（背景像素，每格 64）。"""
import math, random, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[3]; P = ROOT / "public/assets"
sys.path.insert(0, str(Path(__file__).resolve().parent))
from process import T, mf, save, state  # noqa: E402

NOTE = "第三章第三批。"


def E(d, cx, cy, rx, ry, **kw):
    d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), **kw)


def radial(size, cx, cy, rx, ry, rgb, peak, pow_=1.5):
    yy, xx = np.mgrid[0:size[1], 0:size[0]]
    d = np.hypot((xx - cx) / rx, (yy - cy) / ry)
    a = np.zeros((size[1], size[0], 4), np.uint8)
    a[..., :3] = rgb
    a[..., 3] = (np.clip(1 - d, 0, 1) ** pow_ * peak).astype(np.uint8)
    return Image.fromarray(a, "RGBA")


def with_origin(e, ox, oy):
    e["origin"] = [round(ox, 4), round(oy, 4)]
    return e


# ───────── 曝光灯 ─────────
# 现实层背景里画好的灯：镜片圆盘中心 (1568,1047)，半径 45×11；吊链从 y=788 起。
LENS = (1568, 1047)


def cap(d, cx, cy):
    """扣在镜片上的黑色快门罩：浅圆盒 + 搭扣 + 拉绳。"""
    edge = (14, 13, 16, 255)
    E(d, cx, cy + 13, 49, 13, fill=(26, 25, 30, 255), outline=edge, width=3)
    d.rectangle((cx - 49, cy, cx + 49, cy + 13), fill=(34, 33, 38, 255))
    d.line((cx - 49, cy, cx - 49, cy + 13), fill=edge, width=3)
    d.line((cx + 49, cy, cx + 49, cy + 13), fill=edge, width=3)
    E(d, cx, cy, 49, 13, fill=(52, 50, 58, 255), outline=edge, width=3)
    d.arc((cx - 40, cy - 9, cx + 40, cy + 9), 190, 320, fill=(112, 110, 122, 255), width=2)
    for x in (cx - 45, cx + 39):
        d.rectangle((x, cy + 2, x + 6, cy + 16), fill=(150, 128, 72, 255), outline=edge)
    d.line((cx + 46, cy + 14, cx + 58, cy + 40), fill=edge, width=3)
    E(d, cx + 58, cy + 45, 5, 6, fill=(150, 128, 72, 255), outline=edge, width=2)


def lamp_cutout():
    """从现实层背景里按轮廓抠出灯头（给暗面倒挂版用）。"""
    bg = Image.open(P / "backgrounds/map_tower_pool_real.png").convert("RGBA")
    box = (1500, 958, 1637, 1062)
    c = bg.crop(box)
    m = Image.new("L", c.size, 0)
    d = ImageDraw.Draw(m)
    ox, oy = box[0], box[1]
    d.rectangle((1551 - ox, 963 - oy, 1586 - ox, 1000 - oy), fill=255)
    d.pieslice((1508 - ox, 986 - oy, 1628 - ox, 1076 - oy), 180, 360, fill=255)
    E(d, 1568 - ox, 1038 - oy, 60, 16, fill=255)
    E(d, 1568 - ox, 1046 - oy, 47, 13, fill=255)
    c.putalpha(m)
    return c.crop(c.getbbox())


def lamp():
    out = []
    # 现实层：只画"多出来的东西"，灯本体用背景里的
    W, H = 384, 320
    x0, y0 = LENS[0] - W // 2, LENS[1] - 96
    at = (LENS[0], LENS[1])
    origin = (0.5, 96 / H)
    cov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    cap(ImageDraw.Draw(cov), W // 2, 96)
    out.append(with_origin(state("st_exposure_lamp_pool_covered", cov, at,
                                 NOTE + "曝光灯盖着快门罩（叠在现实层背景的灯上，只画罩子）。origin = 镜片中心。", layer="real"), *origin))
    fired = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    cone = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(cone).polygon([(W / 2 - 44, 98), (W / 2 + 44, 98), (W / 2 + 160, 214), (W / 2 - 160, 214)], fill=(255, 253, 232, 110))
    fired.alpha_composite(cone.filter(ImageFilter.GaussianBlur(8)))
    fired.alpha_composite(radial((W, H), W / 2, 214, 186, 96, (255, 255, 244), 235, 0.9))
    fired.alpha_composite(radial((W, H), W / 2, 92, 130, 96, (255, 252, 224), 230, 1.3))
    d = ImageDraw.Draw(fired)
    E(d, W / 2, 96, 45, 11, fill=(255, 255, 255, 255), outline=(255, 236, 170, 255), width=3)
    E(d, W / 2, 96, 26, 5, fill=(255, 255, 255, 255))
    # 翻开的快门罩挂在灯沿旁边
    d.line((W / 2 + 46, 96, W / 2 + 58, 122), fill=(14, 13, 16, 255), width=3)
    E(d, W / 2 + 68, 130, 20, 9, fill=(40, 38, 44, 255), outline=(14, 13, 16, 255), width=3)
    out.append(with_origin(state("st_exposure_lamp_pool_fired", fired, at,
                                 NOTE + "曝光灯打开（24:00）：白光照在空池上。叠在现实层背景的灯上。origin = 镜片中心。", layer="real"), *origin))

    # 暗面：倒挂（灯口朝上，吊链垂向"下面"的地上）
    head = lamp_cutout()
    a = np.asarray(head).astype(np.float32)
    g = a[..., :3] @ np.array([0.3, 0.59, 0.11], np.float32)
    cold = a.copy()
    cold[..., 0], cold[..., 1], cold[..., 2] = g * 0.86, g * 0.96, np.clip(g * 1.1, 0, 255)
    head = Image.fromarray(cold.astype(np.uint8), "RGBA")
    head = head.resize((round(head.width * 0.8), round(head.height * 0.8)), Image.LANCZOS).transpose(Image.FLIP_TOP_BOTTOM)
    for st in ("covered", "fired"):
        W, H = 192, 384
        f = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        top = 56  # 灯头吊得高，才不被卡尔那条胶片带挡住
        if st == "fired":
            f.alpha_composite(radial((W, H), W / 2, top + 6, 96, 56, (235, 244, 255), 235, 1.1))
        d = ImageDraw.Draw(f)
        E(d, W / 2, H - 10, 26, 8, fill=(8, 10, 16, 120))
        for y in range(top + head.height - 6, H - 20, 12):
            E(d, W / 2, y + 7, 4, 7, outline=(104, 116, 134, 255), width=3)
        f.alpha_composite(head, ((W - head.width) // 2, top))
        d = ImageDraw.Draw(f)
        if st == "covered":
            E(d, W / 2, top + 9, 39, 11, fill=(34, 36, 46, 255), outline=(10, 12, 18, 255), width=3)
            d.arc((W / 2 - 30, top + 2, W / 2 + 30, top + 16), 200, 320, fill=(120, 132, 152, 255), width=2)
        else:
            E(d, W / 2, top + 9, 37, 10, fill=(255, 255, 255, 255), outline=(200, 220, 255, 255), width=3)
        e = state(f"st_exposure_lamp_pool_{st}_dark", f, ((24 + 0.5) * T, 16 * T),
                  NOTE + "暗面倒挂的白灯（灯口朝上，吊链垂到地上），格 (24,15)；origin = 链脚，贴格下沿。不挡路，画在角色下面。", layer="dark",
                  origin=(0.5, 1.0))
        out.append(e)
    mf.add(out)


# ───────── 暗房门缝红光 ─────────
def darkroom():
    out = []
    W, H = 96, 64
    for st in ("off", "on"):
        f = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(f)
        if st == "on":
            f.alpha_composite(radial((W, H), 48, 16, 46, 30, (255, 30, 30), 175, 1.2))
            d = ImageDraw.Draw(f)
            d.rectangle((20, 14, 75, 17), fill=(255, 62, 52, 255))
            d.rectangle((30, 15, 64, 16), fill=(255, 170, 150, 255))
        else:
            d.rectangle((20, 14, 75, 17), fill=(12, 8, 8, 150))
        out.append(with_origin(state(f"fx_school_darkroom_door_red_{st}", f, (23.5 * T, 20 * T - 4),
                                     NOTE + "学校暗房门缝（门格 (23,19) 下沿）。on = 尾声最后一个镜头透出一线红光。盖在 st_door_school_darkroom_closed 上面。",
                                     folder="fx", layer="real"), 0.5, 16 / H))
    mf.add(out)


# ───────── 阀杆回声点 ─────────
def echo():
    out = []
    W, H = 96, 64
    for st in ("idle", "found"):
        f = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        if st == "found":
            f.alpha_composite(radial((W, H), 48, 36, 46, 27, (150, 215, 255), 120, 1.0))
        d = ImageDraw.Draw(f)
        rings = ((14, 7, 170), (27, 14, 110)) if st == "idle" else ((14, 7, 255), (27, 15, 220), (41, 24, 150))
        col = (150, 166, 188) if st == "idle" else (196, 236, 255)
        for i, (rx, ry, al) in enumerate(rings):
            for k in range(4):
                d.arc((48 - rx, 36 - ry, 48 + rx, 36 + ry), k * 90 + 14 + i * 20, k * 90 + 76 + i * 20, fill=col + (al,), width=2 + (st == "found"))
        # 水下露出的阀杆头
        E(d, 48, 37, 7, 4, fill=(34, 40, 52, 255), outline=(14, 16, 24, 255), width=2)
        d.rectangle((45, 31, 50, 37), fill=(70, 80, 98, 255))
        E(d, 48, 31, 3, 2, fill=(150, 164, 186, 255))
        out.append(state(f"st_valve_echo_point_{st}", f, ((18 + 0.5) * T, (16 + 0.5) * T),
                         NOTE + "阀杆水下回声点 valve_echo_point (18,16)，只在暗面。idle = 水面微纹，found = 琼调频确认后。origin = 水面圈心。画在角色下面。",
                         origin=(0.5, 36 / H), layer="dark"))
    mf.add(out)


# ───────── 检修门开 ─────────
def door():
    closed = Image.open(P / "states/st_door_pool_service_closed.png") if (P / "states/st_door_pool_service_closed.png").exists() \
        else Image.open(P / "states/st_door_archive_reader_closed.png")
    closed = closed.convert("RGBA")
    opened = Image.open(P / "states/st_door_archive_reader_open.png").convert("RGBA")
    w, h = max(closed.width, opened.width), max(closed.height, opened.height)
    f = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    # 关门的轮廓填成黑门洞（盖住背景里画着的那扇关门），再叠开门图
    cm = np.zeros((h, w), np.uint8)
    cx0 = (w - closed.width) // 2
    cm[h - closed.height:, cx0:cx0 + closed.width] = np.asarray(closed)[..., 3]
    yy = np.linspace(0, 1, h)[:, None] * np.ones((h, w))
    hole = np.zeros((h, w, 4), np.uint8)
    hole[..., 0] = 14 + 16 * yy; hole[..., 1] = 13 + 15 * yy; hole[..., 2] = 16 + 15 * yy
    hole[..., 3] = cm
    f.alpha_composite(Image.fromarray(hole, "RGBA"))
    f.alpha_composite(opened, ((w - opened.width) // 2, h - opened.height))
    e = state("st_door_pool_service_open", f, ((44 + 0.5) * T, (16 + 0.5) * T),
              NOTE + "池厅东侧检修门 (44,15–17) 开着：黑门洞 + 开门图，不透明盖住背景里的关门。画在角色下面。"
              "origin = 中间一格的中心（和 st_door_pool_service_closed 同约定）。")
    mf.add([with_origin(e, 0.5, 1 - 1.5 * T / h)])


# ───────── 红光点失效 ─────────
def gates():
    out = []
    bg = Image.open(P / "backgrounds/map_main_street_real.png").convert("RGBA").crop((1664, 40, 1920, 232))
    a = np.asarray(bg).astype(np.float32)
    # 招牌牌面（裁片内 x36–219, y55–135）：整体压暗、去色，灯管烧断
    sl = a[58:132, 40:216]
    g = (sl[..., :3] @ np.array([0.3, 0.59, 0.11], np.float32))[..., None]
    sl[..., :3] = (sl[..., :3] * 0.35 + g * 0.65) * 0.58
    im = Image.fromarray(a.astype(np.uint8), "RGBA")
    d = ImageDraw.Draw(im)
    dead = (24, 20, 22, 255)
    d.line([(52, 66), (66, 80), (60, 94), (72, 104)], fill=dead, width=3)
    d.line([(204, 122), (188, 110), (192, 100)], fill=dead, width=3)
    d.line([(196, 56), (186, 72)], fill=dead, width=2)
    d.line([(148, 133), (152, 150), (146, 160)], fill=dead, width=2)  # 垂下来的断线
    out.append(with_origin(state("st_gate_main_street_soda_closed", im, (1664, 40),
                                 NOTE + "汽水招牌红光点失效（flag_ch3_gates_dead）：灯管全灭、有裂口。不透明方块贴图，和 _open 同位置同锚点。"
                                 "两层共用现实版也行（暗面另有程序压色）。"), 0, 0))
    dead_lamp = Image.open(P / "states/st_lamp_red_gate_pool_off.png").convert("RGBA")
    e = state("st_gate_forest_cabin_dead", dead_lamp, ((18 + 0.5) * T, (14 + 0.5) * T),
              NOTE + "松林小屋自制红光门 gate_forest_cabin (18,14) 失效：灭掉的立灯（复用 st_lamp_red_gate_pool_off 的图）。origin = 格中心。",
              file="states/st_lamp_red_gate_pool_off.png")
    out.append(with_origin(e, 0.5, 128 / 192))
    mf.add(out)


# ───────── 第 9 段灰色药液 ─────────
def liquid():
    W, H, N = 256, 192, 2

    def wave(x, y, ph):
        # 周期都是 W 的整数分之一，左右可无缝平铺
        return (np.sin(2 * math.pi * (2 * x / W + y / 61 + ph)) + np.sin(2 * math.pi * (3 * x / W - y / 37 - ph * 1.0))
                + 0.6 * np.sin(2 * math.pi * (5 * x / W + y / 23)))

    def body(ph):
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        v = wave(xx, yy, ph)
        a = np.zeros((H, W, 4), np.float32)
        a[..., :3] = (132, 138, 144)
        a[..., :3] += np.clip(v, -2, 2)[..., None] * 9
        a[..., 3] = 188
        hi = np.abs(v - 1.55) < 0.13
        a[hi] = (206, 212, 218, 225)
        lo = np.abs(v + 1.6) < 0.1
        a[lo] = (94, 100, 110, 205)
        # 贴墙两条边：暗一线水痕
        for rows, al in ((slice(0, 4), 120), (slice(H - 4, H), 120)):
            a[rows, :, :3] = (70, 74, 82); a[rows, :, 3] = al
        return (a // 4 * 4).astype(np.uint8)

    fill = Image.new("RGBA", (W * N, H), (0, 0, 0, 0))
    for i in range(N):
        fill.paste(Image.fromarray(body(i / N), "RGBA"), (i * W, 0))
    save(fill, "fx/fx_ch3_gray_liquid.png")
    FW = 128
    front = Image.new("RGBA", (FW * N, H), (0, 0, 0, 0))
    for i in range(N):
        a = body(i / N)[:, :FW].copy()
        yy, xx = np.mgrid[0:H, 0:FW]
        edge = 34 + 16 * np.sin(2 * math.pi * (yy / 96 + i / N * 0.5)) + 9 * np.sin(2 * math.pi * (yy / 41 - i / N * 0.5))
        a[xx < edge] = 0
        foam = (xx >= edge) & (xx < edge + 6)
        a[foam] = (226, 230, 234, 240)
        a[(xx >= edge + 14) & (xx < edge + 17) & ((yy // 9) % 2 == 0)] = (200, 206, 212, 200)
        front.paste(Image.fromarray(a, "RGBA"), (i * FW, 0))
    save(front, "fx/fx_ch3_gray_liquid_front.png")
    note = NOTE + "第 9 段灰色药液铺在走廊地面（高 192 = 3 格走廊宽）。"
    mf.add([mf.sheet("fx_ch3_gray_liquid", "fx/fx_ch3_gray_liquid.png", W, H, N, N, "real", [("flow", [0, 1], 2, -1)], (64, 48),
                     note=note + "液面本体，横向可无缝平铺（tileSprite）。origin 左上。"),
            mf.sheet("fx_ch3_gray_liquid_front", "fx/fx_ch3_gray_liquid_front.png", FW, H, N, N, "real", [("flow", [0, 1], 3, -1)], (32, 48),
                     note=note + "前沿，朝西（左）推进，朝东用 flipX；右边缘接本体。origin 左上。")])


if __name__ == "__main__":
    G = {"lamp": lamp, "darkroom": darkroom, "echo": echo, "door": door, "gates": gates, "liquid": liquid}
    for n in sys.argv[1:] or list(G):
        print("==", n); G[n]()
