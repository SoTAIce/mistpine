"""第三章第二批五张整图背景：按关卡的格子坐标把素材拼出来，墙 / 门 / 座位天然和碰撞对齐。
python art/ch3/scripts/backgrounds2.py [tunnel archive pool]   之后跑 python src/tools/backgrounds_webp.py
素材表（art/ch3/work/bg_*.png）由 gen_bg.py 用 img-gen 出；碰撞读 art/ch3/work/layout/<地图>.json
（从关卡分支的 src/data/maps/ch3/ 取，见 art_handover）。每格 64 px。"""
import json, math, random, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[3]; W = ROOT / "art/ch3/work"; P = ROOT / "public/assets"
sys.path.insert(0, str(ROOT / "art/ch2/scripts"))
import common as C, mf  # noqa: E402
mf.P = str(P / "manifest.json")
T = 64
rnd = random.Random(1984)


# ───────── 素材 ─────────
_sw = None


def swatches():
    """bg_tex 的 8 块材质（4×2），裁掉品红沟和边缘。"""
    global _sw
    if _sw is None:
        a = np.asarray(Image.open(W / "bg_tex.png").convert("RGB")).astype(int)
        fg = ~((a[..., 0] > 180) & (a[..., 1] < 90) & (a[..., 2] > 180))
        lab, _ = ndimage.label(ndimage.binary_opening(fg, iterations=3))
        boxes = [s for s in ndimage.find_objects(lab) if (s[0].stop - s[0].start) > 200 and (s[1].stop - s[1].start) > 200]
        assert len(boxes) == 8, len(boxes)
        boxes.sort(key=lambda s: (s[0].start > a.shape[0] * 0.4, s[1].start))
        _sw = [Image.fromarray(a[s[0].start + 8:s[0].stop - 8, s[1].start + 8:s[1].stop - 8].astype(np.uint8)) for s in boxes]
    return _sw


LINO, GREEN, ROCK, CONCRETE, CORK, SAGE, POLISH, LIQUID = range(8)


def tex(i, w, h, scale=0.55, gain=1.0, tint=(1, 1, 1)):
    """镜像平铺到 w×h（float 数组）。"""
    s = swatches()[i]
    s = s.resize((round(s.width * scale), round(s.height * scale)), Image.LANCZOS)
    a = np.asarray(s).astype(np.float32)
    a = np.concatenate([a, a[:, ::-1]], axis=1); a = np.concatenate([a, a[::-1]], axis=0)
    a = np.tile(a, (h // a.shape[0] + 1, w // a.shape[1] + 1, 1))[:h, :w]
    return a * gain * np.array(tint, np.float32)


_sheets = {}


def comps(name):
    if name not in _sheets:
        a = C.key(np.asarray(Image.open(W / f"{name}.png").convert("RGB")), minsize=200)
        fg = a[..., 3] > 0
        lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=5))
        out = []
        for i, s in enumerate(ndimage.find_objects(lab), 1):
            m = fg[s] & (lab[s] == i)
            if m.sum() < 1500:
                continue
            ys, xs = np.where(m)
            c = a[s][ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy()
            c[..., 3] *= m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
            out.append(((s[1].start + xs.min(), s[0].start + ys.min(), s[1].start + xs.max(), s[0].start + ys.max()),
                        Image.fromarray(c, "RGBA")))
        _sheets[name] = out
    return _sheets[name]


def obj(name, x, y):
    """取素材表里包住点 (x,y)（按 800×600 预览坐标给）的那个物件。"""
    px, py = x * 1448 / 800, y * 1086 / 600
    best = min(comps(name), key=lambda c: math.hypot((c[0][0] + c[0][2]) / 2 - px, (c[0][1] + c[0][3]) / 2 - py))
    return best[1]


def resize(im, w=None, h=None):
    if w and not h:
        h = round(im.height * w / im.width)
    if h and not w:
        w = round(im.width * h / im.height)
    r = im.resize((int(w), int(h)), Image.LANCZOS)
    a = np.asarray(r).copy(); a[..., 3] = np.where(a[..., 3] > 110, 255, 0)
    return Image.fromarray(a, "RGBA")


def put(cv, im, cx, bottom, shadow=True, dim=1.0):
    """底边中点贴到 (cx,bottom)，带一小块椭圆投影。cv 是 RGBA Image。"""
    if shadow:
        sh = Image.new("RGBA", (im.width + 24, 28), (0, 0, 0, 0))
        ImageDraw.Draw(sh).ellipse((4, 4, sh.width - 4, 24), fill=(0, 0, 0, 90))
        cv.alpha_composite(sh, (max(0, int(cx - sh.width / 2)), max(0, int(bottom - 17))))
    if dim != 1.0:
        a = np.asarray(im).astype(np.float32).copy(); a[..., :3] *= dim
        im = Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA")
    cv.alpha_composite(im, (int(cx - im.width / 2), int(bottom - im.height)))


def glow(cv, cx, cy, r, rgb, k):
    """加色光晕（直接改 cv）。"""
    x0, y0, x1, y1 = int(max(0, cx - r)), int(max(0, cy - r)), int(min(cv.width, cx + r)), int(min(cv.height, cy + r))
    if x1 <= x0 or y1 <= y0:
        return
    a = np.asarray(cv.crop((x0, y0, x1, y1))).astype(np.float32).copy()
    yy, xx = np.mgrid[y0:y1, x0:x1]
    f = (np.clip(1 - np.hypot(xx - cx, yy - cy) / r, 0, 1) ** 1.8 * k)[..., None]
    a[..., :3] = a[..., :3] + np.array(rgb, np.float32) * f
    cv.paste(Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA"), (x0, y0))


def load_map(mid):
    j = json.loads((W / f"layout/{mid}.json").read_text(encoding="utf-8"))
    gw, gh = j["width"], j["height"]
    col = {l["name"]: np.array(l["data"]).reshape(gh, gw) != 0 for l in j["layers"] if l["type"] == "tilelayer"}
    return gw, gh, col


def cells_mask(gw, gh, cells):
    g = np.zeros((gh, gw), bool)
    for x, y in cells:
        g[y, x] = True
    return g


def up(g):
    return np.kron(g, np.ones((T, T), bool))


def dist_below(floor):
    """非地面像素到正下方第一个地面像素的距离（地面 = 0）。"""
    d = np.full(floor.shape, 10 ** 6, np.int32)
    cur = np.full(floor.shape[1], 10 ** 6, np.int32)
    for y in range(floor.shape[0] - 1, -1, -1):
        cur = np.where(floor[y], 0, cur + 1)
        d[y] = cur
    return d


def dist_above(floor):
    """地面像素到正上方第一个非地面像素的距离。"""
    return np.where(floor, dist_below(~floor[::-1])[::-1], 0)


def walls(floor, floor_rgb, face_rgb, top_rgb, rim=(112, 108, 100), face_h=128):
    """按地面掩码画：墙顶实心块、朝南的墙面（地面上方 face_h）、描边、墙根投影。返回 (rgb, face 掩码, d)。"""
    d = dist_below(floor)
    face = (~floor) & (d <= face_h)
    img = np.where(floor[..., None], floor_rgb, top_rgb)
    img = np.where(face[..., None], face_rgb, img)
    open_ = floor | face
    edge = ndimage.binary_dilation(open_, iterations=7) & ~open_
    img[edge] = np.array(rim, np.float32)
    line = ndimage.binary_dilation(open_, iterations=10) & ~ndimage.binary_dilation(open_, iterations=7)
    img[line] = (22, 20, 20)
    img[face & (d <= 7)] *= 0.5                       # 踢脚线
    img[face & (d >= face_h - 4)] *= 0.45             # 墙顶压线
    u = dist_above(floor)
    sh = np.where(floor & (u < 34), 1 - 0.42 * (1 - u / 34), 1.0)
    for flip in (False, True):
        m = floor[:, ::-1] if flip else floor
        s = dist_below(~m.T[::-1])[::-1].T      # 到左侧墙的距离
        s = s[:, ::-1] if flip else s
        sh = np.where(floor & (s < 16), sh * (1 - 0.3 * (1 - s / 16)), sh)
    img = img * sh[..., None]
    return img, face, d


def to_im(a):
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGB").convert("RGBA")


def save_bg(mid, layer, cv, gw, gh, note):
    key = f"bg_{mid}_{layer}"
    rel = f"backgrounds/{mid}_{layer}.png"
    cv.convert("RGB").quantize(256, method=Image.MEDIANCUT, dither=Image.NONE).save(P / rel, optimize=True)
    kw = {"dark_of": f"bg_{mid}_real"} if layer == "dark" else {}
    mf.add([mf.image(key, rel, gw * T, gh * T, layer, (gw * 16, gh * 16), note, **kw)])
    print(key, cv.size)


# ───────── 隧道 ─────────
HIDES = [(36, 6), (40, 6), (22, 6), (26, 6), (30, 6), (32, 6), (14, 6), (18, 6), (36, 12), (42, 12), (26, 12), (30, 12),
         (20, 12), (24, 12), (10, 12), (14, 12)]
BULBS = [9, 13, 21, 27, 34, 41]
RECESSES = [(36, 40, 6), (22, 26, 6), (14, 18, 6), (29, 33, 6), (36, 42, 11), (26, 32, 11), (20, 24, 11), (10, 14, 11)]


def center(x):
    return (x + 0.5) * T


def bot(y):
    return (y + 1) * T


def tunnel_floor(col, dark):
    gw, gh = 56, 14
    g = ~col["dark_collision" if dark else "real_collision"]
    g = g | cells_mask(gw, gh, [(x, y) for x in (19, 33, 45) for y in (8, 9, 10)] + [(3, y) for y in (7, 8, 9)])
    g[1, :] = g[1, :] & False  # 锁门格画在北墙上
    g[13, :] = False
    for x in (49, 50, 51):
        g[3, x] = False        # 外门画在泵房北墙上
    return g


def furniture_tunnel(cv, dark):
    k = 0.62 if dark else 1.0
    crate = resize(obj("bg_tunnel", 130, 95), w=56)
    locker = resize(obj("bg_tunnel", 333, 92), w=48)
    for i, (x, y) in enumerate(sorted(HIDES, key=lambda c: (c[1], c[0]))):
        put(cv, crate if i % 2 == 0 else locker, center(x), bot(y) - 4, dim=k)
    bench = resize(obj("bg_tunnel", 605, 95), w=70, h=42)
    for x in (40, 22):
        put(cv, bench, center(x), bot(12) - 8, dim=k)
    put(cv, resize(obj("bg_tunnel", 405, 290), w=72), center(5), bot(12), dim=k)          # 值班桌
    pump = resize(obj("bg_tunnel", 135, 290), h=124)
    put(cv, pump, 46.9 * T, bot(3) + 8, dim=k)
    put(cv, pump.transpose(Image.FLIP_LEFT_RIGHT), 53.1 * T, bot(3) + 8, dim=k)
    put(cv, resize(obj("bg_tunnel", 150, 480), w=186), 50.5 * T, bot(3) + 2, shadow=False, dim=k)  # 泵房外门
    door = resize(obj("bg_tunnel", 655, 275), h=108)
    for x in (11, 43):
        put(cv, door, center(x), bot(1) - 2, shadow=False, dim=k)                          # 错路尽头锁门


def unlit(im, dark):
    """把亮着的灯泡素材压成灭的：深红玻璃、金属罩发暗；暗面用冷灰。"""
    a = np.asarray(im).astype(np.float32).copy()
    lum = a[..., :3] @ np.array([0.3, 0.59, 0.11], np.float32)
    glass = (a[..., 0] > 110) & (a[..., 0] > a[..., 2] * 1.25)
    body = np.where(glass[..., None], np.dstack([80 + lum * 0.2, 8 + lum * 0.04, 14 + lum * 0.05]), a[..., :3] * 0.72)
    if dark:
        body = (body @ np.array([0.3, 0.59, 0.11], np.float32))[..., None] * np.array([0.9, 1.05, 1.22], np.float32)
    a[..., :3] = body
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA")


def emergency_light(cv, cx, bottom):
    """小方盒应急灯：灰外壳 + 发淡白光的灯罩。"""
    dr = ImageDraw.Draw(cv, "RGBA")
    x, y = int(cx), int(bottom)
    dr.rectangle((x - 22, y - 24, x + 22, y - 2), fill=(96, 98, 94, 255), outline=(24, 24, 26, 255), width=3)
    dr.rectangle((x - 16, y - 19, x + 16, y - 8), fill=(196, 202, 192, 255))
    dr.line((x, y - 19, x, y - 8), fill=(120, 124, 118, 255), width=2)


def tunnel():
    gw, gh, col = load_map("map_station_tunnel")
    Wp, Hp = gw * T, gh * T
    for layer in ("real", "dark"):
        dark = layer == "dark"
        floor = up(tunnel_floor(col, dark))
        lino = tex(LINO, Wp, Hp, 0.56, 0.78, (1.0, 0.99, 0.95))
        pump_room = up(cells_mask(gw, gh, [(x, y) for x in range(46, 54) for y in range(4, 13)]))
        lino = np.where(pump_room[..., None], tex(CONCRETE, Wp, Hp, 0.6, 0.62), lino)
        green = tex(GREEN, Wp, Hp, 0.5, 0.95)
        rock = tex(ROCK, Wp, Hp, 0.6, 0.55)
        d0 = dist_below(floor)
        cream = tex(SAGE, Wp, Hp, 0.5, 1.0, (1.13, 1.05, 0.82))
        face_rgb = np.where(((d0 > 84) & (d0 <= 128))[..., None], cream, green)
        face_rgb = np.where(((d0 > 80) & (d0 <= 84))[..., None], 40.0, face_rgb)
        if dark:
            # 过曝底片：明暗反过来，冷青灰；墙顶仍是黑
            def neg(a, gain, lift):
                g = a @ np.array([0.3, 0.59, 0.11], np.float32)
                v = (255 - g) * gain + lift
                return np.dstack([v * 0.84, v * 0.95, v * 1.05])
            lino = neg(lino, 0.42, 6)
            face_rgb = neg(face_rgb, 0.78, 10)
            rock = rock * np.array([0.34, 0.4, 0.5], np.float32)
        img, face, d = walls(floor, lino, face_rgb, rock, rim=(74, 82, 92) if dark else (112, 108, 100))
        # 沿北墙的两根管子
        x_idx = np.arange(Wp)[None, :]
        for lo, hi, base in ((106, 117, 128), (94, 100, 104)):
            band = face & (d >= lo) & (d <= hi)
            shade = 1.35 - 0.75 * np.abs((d - (lo + hi) / 2 - 2) / ((hi - lo) / 2 + 1))
            c = np.array([0.9, 0.96, 1.05] if dark else [1.0, 0.98, 0.95], np.float32) * base * (0.85 if dark else 1)
            img[band] = c * shade[band][:, None]
            img[face & ((d == lo - 1) | (d == hi + 1))] = (24, 24, 26)
        img[face & (d >= 90) & (d <= 121) & (x_idx % 128 < 6)] *= 0.55
        if not dark:  # 黄色导向线
            stripe = np.zeros_like(floor); stripe[9 * T + 27:9 * T + 37, 4 * T:45 * T] = True
            stripe &= floor
            noise = np.random.default_rng(3).random(stripe.shape)
            m = stripe & (noise > 0.08)
            img[m] = img[m] * 0.25 + np.array([196, 160, 52], np.float32) * 0.75
        else:          # 地面边缘的齿孔
            u = dist_above(floor)
            v = np.where(floor, dist_below(~floor), 0)
            holes = floor & (((u >= 8) & (u < 22)) | ((v >= 8) & (v < 22))) & (x_idx % 30 < 14)
            img[holes] = img[holes] * 0.62 + np.array([168, 186, 200], np.float32) * 0.38
            img = img + np.random.default_rng(5).normal(0, 5, img.shape[:2])[..., None]
        cv = to_im(img)
        furniture_tunnel(cv, dark)
        # 走廊里一路吊着的红灯泡：一盏也没亮。比红灯门的灭灯（st_lamp_red_gate_wall_off）更小更暗，免得认错
        bulb = unlit(resize(obj("bg_tunnel", 670, 470), h=34), dark)
        for x in BULBS:
            # x=27 这盏和白板同在一小段墙上，往左让一点
            put(cv, bulb, 27 * T + 14 if x == 27 else center(x), 7 * T + 4, shadow=False)
        if not dark:
            put(cv, resize(obj("bg_tunnel", 430, 485), w=80), 28.3 * T, 8 * T - 20, shadow=False)    # 白板
            for x, y in ((48, 4 * T - 30), (6, 5 * T - 30), (48, 13 * T + 34), (5, 13 * T + 34)):   # 泵房和大厅的应急灯
                emergency_light(cv, center(x), y)
                glow(cv, center(x), y - 12 if y < 8 * T else y - 56, 150, (30, 33, 34), 1.0)
            for x in (5, 16.5, 26, 38.5, 49.5):
                glow(cv, x * T, 9 * T, 300, (26, 22, 14), 1.0)
                annex = resize(obj("bg_tunnel", 655, 275), w=58, h=36)
            put(cv, annex, center(7), 13 * T + 36, shadow=False, dim=0.8)                                # 资料附楼假门
            drain = resize(obj("bg_pool", 385, 438), w=40)
            put(cv, drain, center(50), 8 * T + 52, shadow=False, dim=0.85)
        else:
            dr = ImageDraw.Draw(cv, "RGBA")
            for x0, x1, y in RECESSES:
                top = (y - 1.6) * T if y < 8 else 12 * T - 30
                for x in np.linspace(x0 + 0.9, x1 + 0.1, 3):
                    h = rnd.randint(70, 104) if y < 8 else rnd.randint(46, 62)
                    xx = int(x * T)
                    dr.rectangle((xx - 11, top, xx + 11, top + h), fill=(14, 17, 22, 215))
                    for yy in range(int(top) + 4, int(top + h) - 6, 9):
                        dr.rectangle((xx - 9, yy, xx - 6, yy + 4), fill=(170, 186, 198, 190))
                        dr.rectangle((xx + 6, yy, xx + 9, yy + 4), fill=(170, 186, 198, 190))
                    for yy in range(int(top) + 6, int(top + h) - 18, 24):
                        dr.rectangle((xx - 4, yy, xx + 4, yy + 18), fill=(96, 112, 128, 200))
        save_bg("map_station_tunnel", layer, cv, gw, gh,
                "第三章观测站地下走廊（56×14）。按关卡碰撞拼图（art/ch3/scripts/backgrounds2.py）。"
                "背景里没有红灯门、钥匙铁门、铁闸、档案室门、铁桶和人物（都由状态图 / 精灵负责）。"
                + ("暗面：过曝底片色调，没有铁闸。" if dark else ""))


# ───────── 档案室 ─────────
def reel_rack():
    """素材里只有 6 盘带子，插一段成 7 盘。"""
    im = obj("bg_archive", 190, 285)
    pitch = round(51 * 1448 / 800)
    x0 = im.width // 2 - pitch // 2
    out = Image.new("RGBA", (im.width + pitch, im.height), (0, 0, 0, 0))
    out.paste(im.crop((0, 0, x0 + pitch, im.height)), (0, 0))
    out.paste(im.crop((x0, 0, im.width, im.height)), (x0 + pitch, 0))
    return out


def archive():
    gw, gh, col = load_map("map_station_archive")
    Wp, Hp = gw * T, gh * T
    g = ~col["real_collision"]
    g = g | cells_mask(gw, gh, [(x, 6) for x in (8, 9)] + [(x, 10) for x in (5, 6, 11, 12)] +
                       [(x, 3) for x in (6, 11, 17, 18, 19)] + [(22, y) for y in (6, 7, 8)] + [(3, y) for y in (6, 7, 8)])
    floor = up(g)
    cork = tex(CORK, Wp, Hp, 0.5, 0.78, (0.97, 0.98, 1.0))
    d0 = dist_below(floor)
    face = tex(SAGE, Wp, Hp, 0.55, 0.92)
    x_idx = np.arange(Wp)[None, :]
    wood = tex(CORK, Wp, Hp, 0.3, 0.62, (1.05, 0.8, 0.62))
    wood = np.where((x_idx % 20 < 3)[..., None], wood * 0.62, wood)
    face = np.where((d0 <= 50)[..., None], wood, face)
    face = np.where(((d0 > 50) & (d0 <= 57))[..., None], np.array([118, 82, 52], np.float32), face)
    img, _, _ = walls(floor, cork, face, tex(ROCK, Wp, Hp, 0.6, 0.52))
    cv = to_im(img)
    base = 3 * T + 4          # 北墙墙根
    cab = resize(obj("bg_archive", 355, 105), h=112)
    for x in (4.45, 5.25, 12.5, 13.35):
        put(cv, cab, x * T, base)
    put(cv, resize(obj("bg_archive", 385, 485), h=124), 8.3 * T, base)          # 纸箱架
    put(cv, resize(obj("bg_archive", 385, 485), h=124), 9.9 * T, base)
    put(cv, resize(obj("bg_archive", 145, 105), w=118), center(6), 4 * T - 6, shadow=False)   # 褪色指数表
    put(cv, resize(cab, h=100), center(11), bot(3) - 2)                          # 调动单柜
    rug = ImageDraw.Draw(cv, "RGBA")
    rug.rounded_rectangle((6 * T + 20, 5 * T + 8, 11 * T + 44, 8 * T + 24), 10, fill=(84, 48, 44, 170), outline=(170, 134, 82, 200), width=6)
    rug.rectangle((6 * T + 44, 5 * T + 30, 11 * T + 20, 8 * T + 2), outline=(150, 118, 76, 150), width=3)
    desk = resize(obj("bg_archive", 605, 115), w=132)
    put(cv, desk, 9 * T, bot(6) - 2)                                             # 长桌（试验记录）
    # 磁带架：两根立柱 + 三层板的铁架子，上层一排七盘带子
    dr = ImageDraw.Draw(cv, "RGBA")
    x0, x1, y1 = 5 * T - 6, 7 * T + 6, bot(10) - 2
    dr.rectangle((x0 + 4, y1 - 112, x1 - 4, y1 - 4), fill=(46, 44, 46, 255))
    for x in (x0, x1 - 8):
        dr.rectangle((x, y1 - 116, x + 7, y1), fill=(98, 100, 106, 255), outline=(24, 22, 24, 255))
    for yy in (y1 - 62, y1 - 34, y1 - 6):
        dr.rectangle((x0, yy, x1 - 1, yy + 6), fill=(118, 120, 124, 255), outline=(24, 22, 24, 255))
    for x in range(x0 + 14, x1 - 30, 34):
        for yy in (y1 - 34, y1 - 6):
            dr.rectangle((x, yy - 21, x + 28, yy - 1), fill=(150, 108, 68, 255), outline=(40, 28, 20, 255), width=2)
            dr.rectangle((x + 8, yy - 14, x + 20, yy - 8), fill=(206, 196, 170, 255))
    put(cv, resize(reel_rack(), w=132), 6 * T, y1 - 62, shadow=False)
    put(cv, resize(obj("bg_archive", 487, 285), w=104), 12 * T, bot(10) - 2)     # 开盘机
    put(cv, resize(obj("bg_archive", 130, 465), h=126), 20.1 * T, base - 6, shadow=False)    # 插线板
    put(cv, resize(obj("bg_archive", 685, 295), w=176), 18.5 * T, bot(3) - 2)    # 红色电话桌
    put(cv, resize(obj("bg_archive", 660, 480), w=56), 16.5 * T, 2 * T + 8, shadow=False)     # 挂钟
    put(cv, resize(obj("bg_archive", 385, 485), h=110), 21.1 * T, base)
    west = Image.open(P / "states/st_door_archive_reader_open.png").convert("RGBA")
    put(cv, west, center(3), bot(8), shadow=False)
    for x in (6.5, 11.5):
        glow(cv, x * T, 6.5 * T, 330, (42, 34, 20), 1.0)
    glow(cv, 18.5 * T, 7 * T, 300, (34, 24, 16), 1.0)
    glow(cv, 8.6 * T, 6 * T, 90, (20, 60, 24), 1.0)
    save_bg("map_station_archive", "real", cv, gw, gh,
            "第三章档案室 + 电话间（26×14，只画现实层；暗面用现实层加滤镜）。按关卡碰撞拼图。"
            "东门（去池厅）由状态图负责；西门画的是敞开的门。")


# ───────── 池厅 ─────────
CHAIRS = [(34, 13), (32, 10), (30, 9), (28, 8), (24, 8), (20, 8), (18, 9), (16, 10), (14, 13)]
HALL = [(10, 2), (38, 2), (44, 8), (44, 26), (38, 32), (10, 32), (4, 26), (4, 8)]
BASIN = [(17, 12), (31, 12), (33, 14), (33, 19), (31, 21), (17, 21), (15, 19), (15, 14)]


def poly_mask(w, h, pts):
    m = Image.new("L", (w, h), 0)
    ImageDraw.Draw(m).polygon([(x * T, y * T) for x, y in pts], fill=255)
    return np.asarray(m) > 0


def ring_points(n):
    pts = [np.array(p, float) * T for p in HALL]
    seg = [(pts[i], pts[(i + 1) % len(pts)]) for i in range(len(pts))]
    lens = [np.linalg.norm(b - a) for a, b in seg]
    total = sum(lens); out = []
    for i in range(n):
        s = (i / n * total + lens[0] / 2) % total    # 从北墙正中开始，左右对称
        for (a, b), ln in zip(seg, lens):
            if s <= ln:
                p = a + (b - a) * s / ln
                t = (b - a) / ln
                nrm = np.array([t[1], -t[0]])
                out.append((p[0], p[1] - 100) if nrm[1] < -0.3 else (p[0] + nrm[0] * 34, p[1] + nrm[1] * 34))
                break
            s -= ln
    return out


def pool_real():
    gw, gh = 48, 34
    Wp, Hp = gw * T, gh * T
    floor = poly_mask(Wp, Hp, HALL) | up(cells_mask(gw, gh, [(x, y) for x in (3, 44) for y in (15, 16, 17)]))
    polish = tex(ROCK, Wp, Hp, 0.6, 0.66, (0.98, 1.0, 1.04)) * 0.7 + tex(CONCRETE, Wp, Hp, 0.75, 0.36) * 0.3
    seam = (np.arange(Wp)[None, :] % 192 < 3) | (np.arange(Hp)[:, None] % 192 < 3)
    polish = np.where(seam[..., None], polish * 0.72, polish)
    d0 = dist_below(floor)
    face = tex(CONCRETE, Wp, Hp, 0.7, 0.55, (0.98, 1.0, 1.02))
    face = np.where(((d0 > 62) & (d0 <= 70))[..., None], face * 0.6, face)
    img, _, _ = walls(floor, polish, face, tex(ROCK, Wp, Hp, 0.6, 0.45), rim=(104, 102, 100))

    # 操作廊：x14–33, y2–4 的钢平台
    X0, X1 = 14 * T, 34 * T
    deck = np.zeros((2 * T, X1 - X0, 3), np.float32) + np.array([86, 92, 98], np.float32)
    deck += np.random.default_rng(7).normal(0, 3, deck.shape[:2])[..., None]
    yy, xx = np.mgrid[0:2 * T, 0:X1 - X0]
    deck[(xx % 96 < 3) | (yy % 64 < 3)] *= 0.62
    deck[((xx % 96 - 10) ** 2 + (yy % 64 - 10) ** 2 < 9) | ((xx % 96 - 86) ** 2 + (yy % 64 - 54) ** 2 < 9)] *= 1.5
    img[2 * T:4 * T, X0:X1] = deck
    front = np.zeros((T, X1 - X0, 3), np.float32) + np.array([52, 56, 62], np.float32)
    yy, xx = np.mgrid[0:T, 0:X1 - X0]
    front[(np.abs(((xx + yy) % 64) - 32) < 3) | (np.abs(((xx - yy) % 64) - 32) < 3)] *= 1.45
    front[:8] = (128, 132, 136); front[-6:] = (24, 24, 28); front[:, :6] *= 0.5; front[:, -6:] *= 0.5
    img[4 * T:5 * T, X0:X1] = front
    img[5 * T:5 * T + 26, X0:X1] *= 0.6

    # 显影液池：矮沿 + 浅灰液面
    outer = poly_mask(Wp, Hp, BASIN)
    lip = ndimage.binary_erosion(outer, iterations=8)
    inner = ndimage.binary_erosion(outer, iterations=30)
    img[outer] = (58, 58, 60)
    img[lip] = tex(CONCRETE, Wp, Hp, 0.6, 0.95)[lip]
    liq = tex(LIQUID, Wp, Hp, 0.9, 0.86, (0.98, 1.0, 1.0))
    img[inner] = liq[inner]
    u = dist_above(inner)
    img *= np.where(inner & (u < 44), 1 - 0.34 * (1 - u / 44), 1.0)[..., None]
    img[ndimage.binary_dilation(inner, iterations=4) & ~inner] = (34, 34, 38)
    img[ndimage.binary_dilation(outer, iterations=4) & ~outer] = (26, 24, 26)
    sh = np.zeros((Hp, Wp), bool); sh[21 * T:21 * T + 18] = True
    img[sh & ndimage.binary_dilation(outer, iterations=18) & ~outer & floor] *= 0.62

    cv = to_im(img)
    dr = ImageDraw.Draw(cv, "RGBA")
    # 溢流槽（橡胶唇）和排水盖
    dr.rounded_rectangle((22 * T, 21 * T - 22, 26 * T, 21 * T + 10), 12, fill=(30, 30, 34, 255), outline=(86, 84, 82, 255), width=4)
    for x in range(22 * T + 18, 26 * T - 10, 26):
        dr.line((x, 21 * T - 14, x, 21 * T + 2), fill=(96, 98, 102, 255), width=5)
    drain = resize(obj("bg_pool", 385, 438), w=52)
    for x, y in ((8, 11), (40, 11), (8, 25), (40, 25), (18, 27), (30, 27)):
        put(cv, resize(drain, w=46), center(x), bot(y) - 8, shadow=False, dim=0.85)
    # 红灯柱位置的底座由状态图画，这里不画

    # 操作廊上的桌椅、栏杆
    put(cv, resize(obj("bg_pool", 645, 160), w=150), 21.6 * T, 3 * T + 26)
    put(cv, resize(obj("bg_pool", 645, 160), w=150), 26.6 * T, 3 * T + 26)
    put(cv, resize(obj("bg_pool", 85, 420), h=92), 31.6 * T, 3 * T + 40)
    rail = resize(obj("bg_pool", 703, 445), w=132, h=58)
    for x in range(X0, X1 - 64, 128):
        put(cv, rail, x + 66, 4 * T + 10, shadow=False)

    # 曝光灯（盖着快门罩）：吊链 + 投在液面上的影子
    sh_im = Image.new("RGBA", (170, 64), (0, 0, 0, 0))
    ImageDraw.Draw(sh_im).ellipse((0, 0, 169, 63), fill=(20, 22, 28, 80))
    cv.alpha_composite(sh_im, (int(24.5 * T - 85), int(18.2 * T - 32)))
    lamp = obj("bg_pool", 240, 420)
    body = resize(lamp.crop((0, int(lamp.height * 0.26), lamp.width, lamp.height)), w=118)
    top = 16 * T + 36 - body.height
    for y in range(12 * T + 20, top + 6, 14):
        dr.ellipse((24.5 * T - 5, y, 24.5 * T + 5, y + 17), outline=(46, 46, 52, 255), width=3)
    put(cv, body, 24.5 * T, 16 * T + 36, shadow=False)

    # 观察椅
    front_c = resize(obj("bg_pool", 80, 150), h=108)
    face_r = resize(obj("bg_pool", 255, 155), h=108)
    face_l = resize(obj("bg_pool", 408, 155), h=108)
    for x, y in sorted(CHAIRS, key=lambda c: c[1]):
        im = face_r if x <= 18 else face_l if x >= 30 else front_c
        if (x, y) == (24, 8):
            im = resize(front_c, h=118)
        put(cv, im, center(x), bot(y) - 2)

    # 门：西门敞开，东侧检修门关着
    west = Image.open(P / "states/st_door_archive_reader_open.png").convert("RGBA")
    # 只留门框：这扇门之后会被关门图盖上，画出来的门扇会从上沿露出来
    wa = np.asarray(west).copy(); wa[:116, 24:69, 3] = 0; wa[:54, 69:74, 3] = 0
    put(cv, Image.fromarray(wa, "RGBA"), center(3), bot(17), shadow=False)
    east = Image.open(P / "states/st_door_archive_reader_closed.png").convert("RGBA")
    put(cv, east, center(44), bot(17), shadow=False)

    # 一圈 21 盏红灯泡
    bulb = resize(obj("bg_tunnel", 670, 470), h=54)
    for x, y in ring_points(21):
        if 13 * T < y < 19 * T:      # 两侧门的位置：灯挪到门上方
            y = 13 * T
        put(cv, bulb, x, y + 27, shadow=False)
        glow(cv, x, y, 190, (96, 10, 8), 1.0)
    glow(cv, 24 * T, 16 * T, 800, (20, 22, 24), 1.0)
    glow(cv, 24 * T, 5 * T, 420, (30, 22, 12), 1.0)
    save_bg("map_tower_pool", "real", cv, gw, gh,
            "第三章水塔根部池厅（48×34）。操作廊、浅灰药液池、半环九把高背观察椅、21 盏红灯泡、带快门罩的曝光灯。"
            "按关卡碰撞拼图；红灯门 (12,22)、费恩和技术员由状态图 / 精灵负责。没有水箱、玻璃柱或漂浮的人。")


def chalk_circle(dr, cx, cy, rx, ry, width=7):
    """手绘粉笔圈：半径慢慢晃、几处断开，线本身是一撮撮粉末，边上散着落灰。"""
    ph = [rnd.uniform(0, math.tau) for _ in range(3)]
    gaps = [(rnd.uniform(0, math.tau), rnd.uniform(0.07, 0.2)) for _ in range(4)]
    n = int((rx + ry) * 1.3)
    start = rnd.uniform(0, math.tau)
    for i in range(n + n // 12):                      # 收笔多画一小段，和起笔错开
        a = start + i / n * math.tau
        if any(abs((a - g + math.pi) % math.tau - math.pi) < w for g, w in gaps):
            continue
        wob = 3.2 * math.sin(2 * a + ph[0]) + 2.0 * math.sin(5 * a + ph[1]) + (i / n) * 4 - 2
        press = 0.65 + 0.35 * math.sin(7 * a + ph[2])      # 下笔轻重
        for _ in range(3):
            off = wob + rnd.gauss(0, width * 0.42)
            x, y = cx + math.cos(a) * (rx + off), cy + math.sin(a) * (ry + off)
            s = rnd.uniform(0.8, 1.9)
            dr.ellipse((x - s, y - s, x + s, y + s), fill=(172, 182, 184, int(rnd.randint(45, 140) * press)))
        if rnd.random() < 0.12:                        # 落灰
            off = wob + rnd.gauss(0, width * 1.1)
            x, y = cx + math.cos(a) * (rx + off), cy + math.sin(a) * (ry + off)
            dr.ellipse((x - 1, y - 1, x + 1, y + 1), fill=(172, 182, 184, 70))


def pool_dark():
    gw, gh, col = load_map("map_tower_pool")
    Wp, Hp = gw * T, gh * T
    walk = up(~col["dark_collision"] | cells_mask(gw, gh, [(17, 12), (23, 12), (16, 15), (16, 18), (19, 19), (23, 19), (24, 16),
                                                           (19, 12), (20, 12), (21, 12), (19, 13), (20, 13), (21, 13), (20, 15), (22, 18), (22, 14),
                                                           (12, 22)]))
    pool = up(cells_mask(gw, gh, [(x, y) for x in range(16, 32) for y in range(12, 20)]))
    bowl = up(cells_mask(gw, gh, [(x, y) for x in range(15, 33) for y in range(11, 21)]))
    rim = walk & ~bowl
    gen = np.random.default_rng(11)
    img = np.zeros((Hp, Wp, 3), np.float32) + np.array([6, 8, 12], np.float32)
    img += np.clip(gen.normal(0, 3, (Hp, Wp)), 0, 14)[..., None]

    def cold(a, gain):
        g = a @ np.array([0.3, 0.59, 0.11], np.float32)
        return np.dstack([g * 0.86 * gain, g * 0.96 * gain, g * 1.1 * gain])

    # 环形池沿：裂开的水泥，南缘带厚度
    d_top = dist_below(rim[::-1])[::-1]       # 到正上方池沿像素的距离
    side = (~walk) & (~bowl) & (d_top <= 46)
    img[side] = cold(tex(ROCK, Wp, Hp, 0.6, 0.9), 0.75)[side]
    img[side & (d_top > 38)] *= 0.55
    img[rim] = cold(tex(CONCRETE, Wp, Hp, 0.62, 0.72), 0.92)[rim]
    edge = rim & ~ndimage.binary_erosion(rim, iterations=6)
    img[edge] = (126, 140, 158)
    # 倒挂的碗：盆唇 + 池底
    img[bowl] = cold(tex(ROCK, Wp, Hp, 0.6, 1.0), 0.9)[bowl]
    lip_in = bowl & ~pool
    yy, xx = np.mgrid[0:Hp, 0:Wp]
    depth = ndimage.distance_transform_edt(~pool)
    shade = np.clip(1.5 - np.abs(depth - 30) / 34, 0.45, 1.5)
    img[lip_in] = (np.array([84, 94, 110], np.float32) * shade[..., None])[lip_in]
    floor_tex = cold(tex(ROCK, Wp, Hp, 0.6, 1.15) * 0.5 + tex(CONCRETE, Wp, Hp, 0.75, 0.62) * 0.5, 1.0)
    img[pool] = floor_tex[pool]
    u = dist_above(pool)
    img *= np.where(pool & (u < 40), 1 - 0.36 * (1 - u / 40), 1.0)[..., None]
    sheen = np.clip(1 - np.abs(((xx * 0.8 - yy) % 560) - 280) / 60, 0, 1)
    img[pool] += (sheen * 14)[..., None][pool]
    img[ndimage.binary_dilation(pool, iterations=4) & ~pool] = (30, 36, 48)
    # 坡道 (32,12–14)
    ramp = up(cells_mask(gw, gh, [(32, y) for y in (12, 13, 14)]))
    img[ramp] = (cold(tex(CONCRETE, Wp, Hp, 0.62, 0.8), 0.95) * (0.7 + 0.35 * ((xx - 32 * T) / T))[..., None])[ramp]
    img[ramp & (xx % 16 < 3)] *= 0.62

    cv = to_im(img)
    dr = ImageDraw.Draw(cv, "RGBA")
    # 四周虚空里垂下的底片
    for x in (3, 6.5, 9, 39, 42, 45):
        y1 = rnd.randint(9, 20) * T
        xx0 = int(x * T)
        dr.rectangle((xx0 - 14, 0, xx0 + 14, y1), fill=(22, 27, 36, 235))
        for y in range(6, y1 - 8, 16):
            dr.rectangle((xx0 - 11, y, xx0 - 7, y + 7), fill=(74, 88, 104, 255))
            dr.rectangle((xx0 + 7, y, xx0 + 11, y + 7), fill=(74, 88, 104, 255))
        for y in range(10, y1 - 34, 40):
            dr.rectangle((xx0 - 5, y, xx0 + 5, y + 32), fill=(38, 48, 62, 255))
    # 粉笔：安全区手印圈 + 三个小圈
    hand = resize(obj("bg_pooldark", 199, 461), h=44)
    a = np.asarray(hand).copy(); a[..., 3] = (a[..., 3] * 0.8).astype(np.uint8); hand = Image.fromarray(a, "RGBA")
    cx, cy, rx, ry = 21 * T, 16 * T, 4.75 * T, 3.7 * T
    for i in range(26):
        t = i / 26 * math.tau
        x = cx + math.copysign(abs(math.cos(t)) ** 0.6, math.cos(t)) * rx
        y = cy + math.copysign(abs(math.sin(t)) ** 0.6, math.sin(t)) * ry
        h = hand.rotate(-math.degrees(t) - 90, resample=Image.BICUBIC, expand=True)
        cv.alpha_composite(h, (int(x - h.width / 2), int(y - h.height / 2)))
    chalk_circle(dr, 31 * T, 13.5 * T, 62, 84)
    chalk_circle(dr, 27.5 * T, 13.5 * T, 84, 84)
    chalk_circle(dr, 27.5 * T, 17.5 * T, 84, 84)

    # 胶片带、薄膜、阀轮、电机都有状态变化（第三批状态图），背景只画它们在地上的固定底座
    for x, y in [(17, 12), (23, 12), (16, 15), (16, 18), (19, 19), (23, 19), (24, 16)]:
        cx, cy = center(x), bot(y) - 18
        dr.ellipse((cx - 24, cy - 12, cx + 24, cy + 14), fill=(20, 26, 34, 255), outline=(132, 146, 164, 255), width=3)
        dr.rectangle((cx - 15, cy - 6, cx + 15, cy + 8), fill=(38, 48, 62, 255))
        for hx in range(int(cx) - 13, int(cx) + 12, 7):
            dr.rectangle((hx, cy - 4, hx + 3, cy - 1), fill=(150, 164, 180, 255))
            dr.rectangle((hx, cy + 3, hx + 3, cy + 6), fill=(150, 164, 180, 255))
    # 薄膜架底梁 (19–21,12–13)
    dr.rectangle((19 * T + 4, bot(13) - 22, 22 * T - 4, bot(13) - 6), fill=(58, 46, 40, 255), outline=(20, 20, 24, 255), width=3)
    for fx in (19 * T + 8, 22 * T - 30):
        dr.rectangle((fx, bot(13) - 34, fx + 22, bot(13) - 4), fill=(72, 56, 46, 255), outline=(20, 20, 24, 255), width=3)
    # 阀轮管座 (20,15)、电机底板 (22,18)
    cx, cy = center(20), bot(15) - 20
    dr.ellipse((cx - 28, cy - 16, cx + 28, cy + 18), fill=(46, 52, 62, 255), outline=(20, 22, 28, 255), width=3)
    dr.ellipse((cx - 13, cy - 8, cx + 13, cy + 8), fill=(24, 28, 36, 255), outline=(136, 148, 164, 255), width=3)
    for dx, dy in ((-20, 0), (20, 0), (0, -11), (0, 13)):
        dr.ellipse((cx + dx - 3, cy + dy - 3, cx + dx + 3, cy + dy + 3), fill=(150, 160, 174, 255))
    cx, cy = center(22), bot(18) - 22
    dr.rectangle((cx - 34, cy - 18, cx + 34, cy + 18), fill=(46, 52, 62, 255), outline=(20, 22, 28, 255), width=3)
    for dx in (-25, 25):
        for dy in (-10, 10):
            dr.ellipse((cx + dx - 4, cy + dy - 4, cx + dx + 4, cy + dy + 4), fill=(150, 160, 174, 255))
    glow(cv, 21 * T, 16 * T, 520, (16, 22, 30), 1.0)
    glow(cv, center(12), bot(22) - 20, 200, (70, 8, 6), 1.0)
    save_bg("map_tower_pool", "dark", cv, gw, gh,
            "第三章池厅暗面：倒挂的显影池（48×34）。环形池沿 + 四个壁龛、倒挂池底、盆唇和东侧坡道、粉笔手印圈和三个小圈、"
            "胶片带 ×7、薄膜架、阀轮、电机的地面底座（本体有状态变化，第三批状态图另画）。红灯门 (12,22)、吊钩、壁龛躲藏点另画。")


if __name__ == "__main__":
    G = {"tunnel": tunnel, "archive": archive, "pool": lambda: (pool_real(), pool_dark())}
    for n in sys.argv[1:] or list(G):
        print("==", n); G[n]()
