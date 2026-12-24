"""第三章第三批后处理（用 gen3.py 出的图）：抠品红 / 切片 / 缩到游戏尺寸 / 写 manifest。
python art/ch3/scripts/process3_img.py [组名 ...]   组：ezra carry sit membrane ribbons valve cg（默认全做）
不用出图的组见 process3.py。重复跑会覆盖同 key。"""
import math, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[3]; W = ROOT / "art/ch3/work"; P = ROOT / "public/assets"
sys.path.insert(0, str(Path(__file__).resolve().parent))
from process import T, C, mf, save, state, load  # noqa: E402
from process2 import cell, fit  # noqa: E402

NOTE = "第三章第三批。"
DIRS = ["down", "left", "right", "up"]


def bbox_of(im):
    return im.getbbox()


def head_cx(im, frac=0.4):
    al = np.asarray(im)[..., 3]
    xs = np.where(al[: max(1, int(im.height * frac))].any(axis=0))[0]
    return (xs[0] + xs[-1] + 1) / 2 if len(xs) else im.width / 2


def head_w(im, frac=0.35):
    al = np.asarray(im)[..., 3]
    xs = np.where(al[: max(1, int(im.height * frac))].any(axis=0))[0]
    return xs[-1] - xs[0] + 1


def walk_sheet(path, fw, fh, src_key):
    """4×5 出图 → 游戏帧表；缩放和脚底线跟原精灵的朝下站立帧一致。"""
    from slice_chars import figures, shrink
    grid = figures(path)
    assert len(grid) == 4 and all(len(r) == 5 for r in grid), [len(r) for r in grid]
    ref = Image.open(P / f"sprites/{src_key}.png").convert("RGBA").crop((0, 0, fw, fh))
    l, t, r, b = ref.getbbox()
    k = (b - t) / grid[0][0].height
    sheet = Image.new("RGBA", (fw * 5, fh * 4), (0, 0, 0, 0))
    for ri, row in enumerate(grid):
        for c, im in enumerate(row):
            s = shrink(im, k)
            if s.height > b or s.width > fw:
                s = shrink(im, k * min(b / s.height, fw / s.width))
            x = min(max(int(round(fw / 2 - head_cx(s))), 0), fw - s.width)
            sheet.alpha_composite(s, (c * fw + x, ri * fh + b - s.height))
    return sheet, b


def anims():
    out = []
    for r, d in enumerate(DIRS):
        out += [(f"idle_{d}", [r * 5], 2, -1), (f"walk_{d}", [r * 5 + i for i in (1, 2, 3, 4)], 6, -1)]
    return out


def pale_tips(a):
    """指尖半透明：身体下半部偏蓝的浅色像素降 alpha。"""
    r, g, b, al = (a[..., i].astype(int) for i in range(4))
    yy = np.arange(a.shape[0]) % 144
    low = (yy > 72)[:, None]
    m = low & (al > 0) & (b - r > 14) & (g > 150) & (b > 185)
    a[..., 3] = np.where(m, 165, a[..., 3])
    return a


def ezra():
    sheet, foot = walk_sheet(W / "b3_ezra.png", 96, 144, "spr_ezra_c")
    sheet = Image.fromarray(pale_tips(np.asarray(sheet).copy()), "RGBA")
    out = []
    for key, im, desc in (("spr_ezra_c_rescued", sheet, ""), ("spr_ezra_c_rescued_dark", C.darken(sheet), "暗面版（×0.78）。")):
        save(im, f"sprites/{key}.png")
        out.append(mf.sheet(key, f"sprites/{key}.png", 96, 144, 5, 20, "dark" if key.endswith("dark") else "real", anims(), (24, 36),
                            note=NOTE + desc + "以斯拉获救版（一缕白发、指尖半透明、眯眼）。帧号 = 方向行 × 5 + 列，行 down/left/right/up；第 0 列站立，1–4 行走。"
                            f"脚底在帧内 y={foot}，和 spr_ezra_c 同约定。",
                            body={"x": 28, "y": 118, "w": 40, "h": 24}))
    mf.add(out)


def carry():
    sheet, foot = walk_sheet(W / "b3_carry.png", 96, 176, "spr_marlene_c")
    save(sheet, "sprites/spr_marlene_c_carry.png")
    mf.add([mf.sheet("spr_marlene_c_carry", "sprites/spr_marlene_c_carry.png", 96, 176, 5, 20, "real", anims(), (24, 44),
                     note=NOTE + "玛琳背着以斯拉（第 8 段休会后、第 9 段）。替换 spr_marlene_c 即可，以斯拉不再单独画。帧号同 spr_marlene_c，"
                     f"脚底在帧内 y={foot}。",
                     body={"x": 28, "y": 150, "w": 40, "h": 24})])


def sit():
    from slice_chars import shrink
    front = cell("b3_sit", (0, 0, 724, 1086))
    chair = cell("b3_sit", (724, 0, 1448, 1086))
    stand = Image.open(P / "sprites/spr_ezra_c_rescued.png").convert("RGBA").crop((0, 0, 96, 144))
    stand = stand.crop(stand.getbbox())
    out = []
    k = head_w(stand) / head_w(front)
    s = shrink(front, k)
    f = Image.new("RGBA", (96, 144), (0, 0, 0, 0))
    f.alpha_composite(s, ((96 - s.width) // 2, 142 - s.height))
    f = Image.fromarray(pale_tips(np.asarray(f).copy()), "RGBA")
    for key, im, desc in (("spr_ezra_c_rescued_sit", f, ""), ("spr_ezra_c_rescued_sit_dark", C.darken(f), "暗面版。")):
        save(im, f"sprites/{key}.png")
        out.append(mf.sheet(key, f"sprites/{key}.png", 96, 144, 1, 1, "dark" if key.endswith("dark") else "real", [("idle_down", [0], 2, -1)], (24, 36),
                            note=NOTE + desc + "以斯拉获救版坐在地上（朝下 1 帧），池底 / 门廊用。脚底在帧内 y=142。",
                            body={"x": 28, "y": 118, "w": 40, "h": 24}))
    # 主持人椅（坐人）：椅子宽度对齐现有空椅子，头从椅背上露出来
    empty = Image.open(P / "states/st_chair_backroom_host_empty.png").convert("RGBA")
    l, t, r, b = empty.getbbox()
    s = fit(chair, (r - l) / chair.width)
    h = max(112, (s.height + (112 - b) + 3) // 4 * 4)
    f = Image.new("RGBA", (96, h), (0, 0, 0, 0))
    f.alpha_composite(s, (l, h - (112 - b) - s.height))
    out.append(state("st_chair_backroom_host_occupied", f, (608, 512),
                     NOTE + "后屋主持人椅（以斯拉坐着，看到椅背和后脑勺的白发），尾声用。和 st_chair_backroom_host_empty 同锚点。"))
    mf.add(out)


# ───────── 薄膜 ─────────
def membrane():
    raw = load("b3_membrane")
    out, feet = [], []
    for i, st in enumerate(("thick", "thin", "open")):
        a = np.asarray(raw.crop((i * 482, 0, (i + 1) * 482 + (2 if i == 2 else 0), 1086))).astype(np.int32)
        pink = np.minimum(a[..., 0] - a[..., 1], a[..., 2] - a[..., 1])
        bg = (pink >= 110) & (np.abs(a[..., 0] - a[..., 2]) < 80)
        fg = ~bg
        fg = ndimage.binary_opening(fg, iterations=1)
        film = fg & (pink > 6)
        g_b = a[..., 1] - a[..., 2]
        lum0 = a @ np.array([30, 59, 11]) // 100
        if st != "thin":  # 厚膜和卷起的膜是偏粉的米色，和黄铜（G 远大于 B）分开，一起换成灰琥珀
            film |= fg & (g_b < 24) & (g_b > -30) & (lum0 > 85) & (lum0 < 215)
        rgb = a.astype(np.float32)
        lum = rgb @ np.array([0.3, 0.59, 0.11], np.float32)
        ys, xs = np.where(film)
        med = np.median(lum[film])
        # 膜片去掉染上的品红，换成底片的灰调；人影对比按状态拉开
        tone, alpha, contrast = {"thick": ((1.06, 1.03, 0.90), 236, 0.9), "thin": ((0.96, 1.04, 1.10), 178, 1.7), "open": ((1.03, 1.03, 0.94), 244, 1.1)}[st]
        v = np.clip(med + (lum - med) * contrast + (14 if st == "thin" else 0), 20, 235)
        for c in range(3):
            rgb[..., c] = np.where(film, np.clip(v * tone[c], 0, 255), rgb[..., c])
        al = np.where(film, alpha, 255) * fg
        al = np.where(fg & ndimage.binary_erosion(fg, iterations=1), al, 0)
        im = Image.fromarray(np.dstack([rgb.clip(0, 255), al]).astype(np.uint8), "RGBA")
        out.append((st, im.crop(im.getbbox())))
    k = 188 / out[0][1].width
    entries = []
    for st, im in out:
        w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
        s = np.asarray(im.resize((w, h), Image.LANCZOS)).copy()
        s[..., 3] = np.where(s[..., 3] < 60, 0, s[..., 3])
        s = Image.fromarray(s, "RGBA")
        cw, ch = 192, 288
        f = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
        f.alpha_composite(s, ((cw - w) // 2, ch - h))
        extra = {"thick": "停池前。", "thin": "停池后：膜片变薄，人影清楚。", "open": "休会：胶片从下面松开、卷到顶杠上，架子空了（程序在前面放 spr_ezra_c_rescued_dark）。"}[st]
        e = state(f"st_membrane_pool_{st}", f, (20.5 * T, 14 * T - 2),
                  NOTE + "薄膜：黄铜晾片架上绷着一大张半透明照相胶片。占格 x19–21,y12–13，origin 底边中点。" + extra
                  + "膜片里已经画了人影，不要再叠 spr_ezra_trapped。symbol_px = 三个粉笔符号的中心（图内像素；符号缩到 32×32 图内像素画）。",
                  layer="dark")
        if st != "open":
            e["symbol_px"] = [[58, ch - h + 44], [96, ch - h + 40], [134, ch - h + 44]]
        entries.append(e)
    mf.add(entries)


# ───────── 胶片带 ─────────
RIBBONS = [("nora", 17, 12), ("mark", 23, 12), ("roy", 16, 15), ("bella", 16, 18), ("toby", 19, 19), ("ada", 23, 19), ("karl", 24, 16)]
CW, CH, FOOT = 112, 256, 246


def strips():
    a = C.key(np.asarray(load("b3_ribbons")), minsize=1500)
    cols = a[..., 3].any(axis=0)
    lab, n = ndimage.label(cols)
    segs = [sl[0] for sl in ndimage.find_objects(lab) if sl[0].stop - sl[0].start > 60]
    assert len(segs) == 7, [(s.start, s.stop) for s in segs]
    out = []
    for s in segs:
        im = Image.fromarray(a[:, s], "RGBA")
        im = im.crop(im.getbbox())
        im = im.crop((0, im.height - 490, im.width, im.height))  # 只留底下三格 + 铜坠，免得挡住北边的人
        r = fit(im, 54 / im.width).filter(ImageFilter.GaussianBlur(0.5))
        out.append(r)
    return out


def cold(a, mix=0.45):
    g = (a[..., :3] @ np.array([0.3, 0.59, 0.11], np.float32))[..., None]
    a[..., :3] = a[..., :3] * (1 - mix) + g * np.array([0.92, 1.02, 1.2], np.float32) * mix
    return a


def fade_top(a, n=56):
    ramp = np.clip((np.arange(a.shape[0]) - (np.argmax(a[..., 3].any(axis=1)))) / n, 0, 1)
    a[..., 3] *= ramp[:, None]
    return a


def place(s, lift=0):
    f = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    f.alpha_composite(s, ((CW - s.width) // 2, FOOT - s.height - lift))
    return f


def rib_tied(s):
    f = place(s)
    d = ImageDraw.Draw(f)
    # 腰上缠两道麻线，把带子绷在原地
    y = FOOT - 74
    for dy in (0, 9):
        d.line((26, y + dy + 4, 86, y + dy - 4), fill=(20, 18, 20, 255), width=6)
        d.line((27, y + dy + 4, 85, y + dy - 4), fill=(150, 130, 98, 255), width=2)
    d.line((CW / 2, y + 8, CW / 2 - 4, FOOT), fill=(150, 130, 98, 255), width=2)
    a = np.asarray(f).astype(np.float32)
    return Image.fromarray(fade_top(cold(a)).clip(0, 255).astype(np.uint8), "RGBA")


def rib_lifting(s, phase):
    body = s.crop((0, 0, s.width, s.height - 34))  # 去掉铜坠
    a = np.asarray(place(body, lift=34 + 22)).astype(np.float32)
    o = np.zeros_like(a)
    top = CH - a.shape[0]
    ys = np.where(a[..., 3].any(axis=1))[0]
    for y in ys:
        t = (y - ys[0]) / (ys[-1] - ys[0] + 1)
        dx = int(round(math.sin(t * 7.5 + phase) * 17 * t ** 1.3))
        o[y] = np.roll(a[y], dx, axis=0)
    o = cold(o)
    o[..., :3] = np.clip(o[..., :3] * 1.15 + 14, 0, 255)
    o = fade_top(o)
    f = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    halo = Image.fromarray(o.astype(np.uint8), "RGBA")
    h = np.zeros((CH, CW, 4), np.float32)
    h[..., :3] = (170, 205, 255)
    h[..., 3] = np.asarray(halo.getchannel("A").filter(ImageFilter.GaussianBlur(7))).astype(np.float32) * 0.45
    f.alpha_composite(Image.fromarray(h.astype(np.uint8), "RGBA"))
    f.alpha_composite(halo)
    d = ImageDraw.Draw(f)  # 解开的麻线落在地上
    d.arc((34, FOOT - 14, 66, FOOT), 10, 250, fill=(150, 130, 98, 255), width=2)
    d.arc((52, FOOT - 11, 82, FOOT - 1), 160, 420, fill=(150, 130, 98, 255), width=2)
    return f


def rib_released(s, phase):
    a = np.asarray(rib_lifting(s, phase + 1.6)).astype(np.float32)
    a = np.roll(a, -10, axis=0); a[-10:] = 0
    a[FOOT - 30:] = 0
    lum = (a[..., :3] @ np.array([0.3, 0.59, 0.11], np.float32))[..., None]
    a[..., :3] = np.clip(np.array([196, 222, 255], np.float32) + (lum - 128) * 0.45, 0, 255)
    a[..., 3] *= 0.6
    yy = np.arange(CH)
    a[..., 3] *= np.clip((FOOT - 30 - yy) / 90, 0, 1)[:, None]
    f = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    g = np.zeros((CH, CW, 4), np.float32); g[..., :3] = (190, 220, 255)
    g[..., 3] = np.asarray(Image.fromarray(a[..., 3].astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(11))).astype(np.float32) * 0.8
    f.alpha_composite(Image.fromarray(g.astype(np.uint8), "RGBA"))
    f.alpha_composite(Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA"))
    return f


def ribbons():
    out = []
    for i, ((name, tx, ty), s) in enumerate(zip(RIBBONS, strips())):
        for st, im in (("tied", rib_tied(s)), ("lifting", rib_lifting(s, i * 0.9)), ("released", rib_released(s, i * 0.9))):
            save(im, f"states/st_ribbon_{name}_{st}.png")
            out.append(mf.image(f"st_ribbon_{name}_{st}", f"states/st_ribbon_{name}_{st}.png", CW, CH, "dark", (CW // 4, CH // 4),
                                NOTE + f"胶片带 ribbon_{name}（格 ({tx},{ty})），origin = 铜坠底 = 背景里的铁篦子中心。tied 绷着 / lifting 解开飘起 / released 半透明光带。建议固定画在角色下面：按 y 排序会把点名站位的人盖住。",
                                origin=[0.5, round(FOOT / CH, 4)], bg_px=[(tx * T) + 32, (ty * T) + 48]))
    mf.add(out)


# ───────── 阀门一套 + 汽水 ─────────
def part(box, w=None, h=None):
    im = cell("b3_props", box, keep_small=True)
    return fit(im, w / im.width if w else h / im.height), im


def valve():
    out = []

    def frame(s, cw, ch, x=None, y=None):
        f = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
        f.alpha_composite(s, ((cw - s.width) // 2 if x is None else x, ch - s.height if y is None else y))
        return f

    # 阀轮（门撬对象：closed = 卡死，open = 撬动了）
    s0, src = part((0, 0, 372, 543), w=96)
    k = 96 / src.width
    s1 = fit(cell("b3_props", (372, 0, 700, 543), keep_small=True), k)

    def unpink(s):
        a = np.asarray(s).copy().astype(int)
        m = (a[..., 0] - a[..., 1] > 25) & (a[..., 2] - a[..., 1] > 15)
        a[..., 3][m] = 0
        return Image.fromarray(a.astype(np.uint8), "RGBA")

    s0, s1 = unpink(s0), unpink(s1)
    for st, s, desc in (("closed", s0, "卡死（圈上有粉笔手印）"), ("open", s1, "撬松、转下去了")):
        out.append(state(f"st_valve_wheel_{st}", frame(s, 112, 160), (20.5 * T, 16 * T - 2),
                         NOTE + f"阀轮 valve_wheel (20,15)，{desc}。origin 底边中点。玛琳站 (20,16)。", layer="dark"))
    # 电机
    on = cell("b3_props", (700, 0, 1100, 543), keep_small=True)
    off = cell("b3_props", (1100, 0, 1448, 543), keep_small=True)
    k = 100 / off.width
    for st, im, desc in (("on", on, "在转（红灯、震动线）"), ("off", off, "停了")):
        out.append(state(f"st_valve_motor_{st}", frame(fit(im, k), 144, 112), (22.5 * T, 19 * T - 4),
                         NOTE + f"水泵电机 valve_motor (22,18)，{desc}。origin 底边中点。", layer="dark"))
    # 铁钩：立柱在 (22,14)，钩头伸到阀轮圈上
    hooked = cell("b3_props", (0, 543, 470, 1086), keep_small=True)
    fallen = cell("b3_props", (470, 543, 1000, 1086), keep_small=True)
    k = 0.37
    a = fit(hooked, k)
    post_cx = a.width - round(44 * k)  # 立柱中心在图右侧
    cw = 2 * post_cx + (post_cx % 2); ch = (a.height + 7) // 4 * 4
    out.append(state("st_valve_hook_idle", frame(a, cw, ch, x=cw // 2 - post_cx), (22.5 * T, 15 * T + 34),
                     NOTE + "铁钩 valve_hook (22,14)，钩住阀轮。origin = 立柱脚（底边中点），钩头向左伸到阀轮上：画在阀轮上面。", layer="dark"))
    b = fit(fallen, k)
    lab, n = ndimage.label(np.asarray(b)[..., 3] > 0)
    sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
    two = [i + 1 for i in np.argsort(sizes)[::-1][:2]]

    def piece(i):
        a = np.asarray(b).copy(); a[..., 3] *= (lab == i)
        im = Image.fromarray(a, "RGBA")
        return im.crop(im.getbbox())

    post, rod = sorted((piece(i) for i in two), key=lambda im: -im.height)
    done = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    done.alpha_composite(post, (cw // 2 - post.width // 2, ch - 8 - post.height))
    done.alpha_composite(rod, (max(0, min(cw - rod.width, cw // 2 - rod.width // 2 + 14)), ch - rod.height))
    for st in ("done", "ring"):
        out.append(state(f"st_valve_hook_{st}", done, (22.5 * T, 15 * T + 34),
                         NOTE + "铁钩被打掉、躺在地上（done = 打掉以后一直用这张；ring 同图，给打中那一下）。同 _idle 锚点。", layer="dark",
                         file="states/st_valve_hook_done.png"))
    # 隧道汽水
    s, _ = part((1100, 543, 1448, 1086), h=44)
    out.append(state("st_pickup_soda_tunnel", frame(s, 64, 64, y=64 - 10 - s.height), (32, 32),
                     NOTE + "隧道里捡的汽水（pickup_soda_tunnel_a/b/c 共用）。放在物件格中心，origin 中心。", origin=(0.5, 0.5)))
    out[-1].pop("bg_px")
    mf.add(out)


# ───────── 终局照片 ─────────
def fix_hands(a):
    """模型把以斯拉两只手整个画白了（像戴手套）：手掌改回肤色，只有指尖留半透明的蓝白。坐标是 1448×1086 原图里的。"""
    a = a.astype(np.float32)
    for (x0, y0, x1, y1), tip in (((1040, 678, 1122, 732), 1070), ((1102, 708, 1214, 762), 1132)):
        sub = a[y0:y1, x0:x1]
        r, g, b = sub[..., 0], sub[..., 1], sub[..., 2]
        lum = sub @ np.array([0.3, 0.59, 0.11], np.float32)
        hand = (lum > 105) & (r >= g - 8)  # 绿台呢 G > R，袖口更暗
        xx = np.arange(x0, x1)[None, :].repeat(y1 - y0, 0)
        palm = hand & (xx >= tip)
        skin = np.array([236, 184, 148], np.float32) * np.clip(lum / 200, 0.66, 1.06)[..., None]
        sub[palm] = skin[palm]
        mix = np.clip((tip + 14 - xx) / 14, 0, 1)[..., None]  # 指根往指尖过渡
        pale = sub * 0.55 + np.array([188, 214, 226], np.float32) * 0.30 + np.array([70, 92, 52], np.float32) * 0.15
        m = hand & (xx < tip + 14)
        sub[m] = (sub * (1 - mix) + pale * mix)[m]
    return a.clip(0, 255).astype(np.uint8)


def cg():
    raw = load("cg_final")
    photo = Image.fromarray(fix_hands(np.asarray(raw).copy()), "RGB")
    # 出图是带白边的 4:3 照片：整张缩进 16:9 画面，两侧用压暗虚化的同图垫底
    bgd = photo.resize((1536, 1152), Image.LANCZOS).crop((0, 144, 1536, 1008)).filter(ImageFilter.GaussianBlur(18))
    bgd = Image.fromarray((np.asarray(bgd) * 0.28).astype(np.uint8), "RGB")
    h = 832
    ph = photo.resize((round(photo.width * h / photo.height), h), Image.LANCZOS)
    x, y = (1536 - ph.width) // 2, (864 - h) // 2
    sh = Image.new("L", (1536, 864), 0)
    ImageDraw.Draw(sh).rectangle((x + 8, y + 10, x + ph.width + 8, y + h + 10), fill=170)
    bgd.paste((0, 0, 0), (0, 0), sh.filter(ImageFilter.GaussianBlur(10)))
    bgd.paste(ph, (x, y))
    save(bgd.quantize(256, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG), "closeups/cg_ch3_final_photo.png")
    mf.add([mf.image("cg_ch3_final_photo", "closeups/cg_ch3_final_photo.webp", 1536, 864, "ui",
                     note=NOTE + "尾声照片：西奥、琼、菲利克斯、雷恩、玛琳、以斯拉（坐着）围着台球桌，没有灰斑和重影。"
                     "照片本体在画面中间（带白边），两侧是暗底。「不定影」那条路由程序做慢慢变淡。", photo=[x, y, ph.width, h])])


# ───────── P2 特写 ─────────
CUS = {"cu_hess_ledger": "赫斯账本：第一行红铅笔圈着，旁边画了个灯泡（clues.json 引用）",
       "cu_ezra_close_rule": "以斯拉笔记最后一页的收尾规则，末条框起来画双线（clues.json 引用）",
       "cu_theo_hand_root": "西奥的右手：五指灰到指根（第 1 段）", "cu_theo_hand_scar": "西奥的右手：只剩指尖一点灰（尾声留疤）",
       "cu_hess_badge": "马克·赫斯的 1982 年工作证", "cu_ezra_vol2_map": "以斯拉《第二卷》手绘小镇地图",
       "cu_iron_box_false_bottom": "铁盒夹层里的胶卷罐"}


def cu():
    out = []
    for n, desc in CUS.items():
        if not (W / f"{n}.png").exists():
            print("缺", n); continue
        im = load(n)
        k = max(1536 / im.width, 1024 / im.height)
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        x, y = (im.width - 1536) // 2, (im.height - 1024) // 2
        im = im.crop((x, y, x + 1536, y + 1024)).quantize(256, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG)
        save(im, f"closeups/{n}.png")
        out.append(mf.image(n, f"closeups/{n}.webp", 1536, 1024, "ui", note=NOTE + desc + "。图里没有可读文字。"))
    mf.add(out)


# ───────── 线索图 ─────────
CLUES = {"cu_dark_phone_receiver": ((1536, 1024), "暗面电话亭里垂着的听筒"), "card_halloween_calendar": ((1024, 1024), "挂历上被红笔圈起的 10 月 31 日"),
         "card_wednesday_window": ((1024, 1024), "周三 21:00 的十分钟：门、货车和表盘的速写"), "card_daniel_plates": ((1024, 1024), "丹尼尔的玻璃底板：地下通道草图")}


def fix_clock(im):
    """出图把十分钟的扇面画在 12 点之前了：改成 21:00 起的十分钟（分针指 12，扇面 12→2）。坐标是 1254×1254 原图里的。"""
    a = np.asarray(im).astype(np.float32)
    cx, cy, rx, ry = 550, 842, 147, 133  # 表盘内圈
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]].astype(np.float32)
    inside = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 < 1
    old = inside & (yy < cy - 8) & (xx < cx + 14)  # 旧扇面
    paper = np.median(a[int(cy) + 40:int(cy) + 90, cx - 40:cx + 40].reshape(-1, 3), axis=0)
    noise = np.random.default_rng(3).normal(0, 5, a.shape[:2])[..., None]
    a[old] = (paper + noise)[old]
    im = Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGB")
    ink = (52, 44, 40)
    hatch = Image.new("L", im.size, 0)
    h = ImageDraw.Draw(hatch)
    for k in range(-30, 30):
        h.line((cx + k * 12 - 160, cy + 160, cx + k * 12 + 160, cy - 160), fill=255, width=3)
    wedge = Image.new("L", im.size, 0)
    ImageDraw.Draw(wedge).pieslice((cx - rx + 6, cy - ry + 6, cx + rx - 6, cy + ry - 6), -90, -30, fill=255)
    im.paste(ink, (0, 0), Image.fromarray((np.minimum(np.asarray(hatch), np.asarray(wedge)) * 0.75).astype(np.uint8)))
    d = ImageDraw.Draw(im)
    for deg in (-90, -30):
        d.line((cx, cy, cx + (rx - 4) * math.cos(math.radians(deg)), cy + (ry - 4) * math.sin(math.radians(deg))), fill=ink, width=4)
    d.line((cx, cy, cx, cy - ry + 14), fill=ink, width=10)
    d.ellipse((cx - 13, cy - 13, cx + 13, cy + 13), fill=ink)
    return im


def clues():
    out = []
    for n, ((w, h), desc) in CLUES.items():
        im = load(n)
        if n == "card_wednesday_window":
            im = fix_clock(im)
        k = max(w / im.width, h / im.height)
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        x, y = (im.width - w) // 2, (im.height - h) // 2
        save(im.crop((x, y, x + w, y + h)).quantize(256, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG), f"closeups/{n}.png")
        out.append(mf.image(n, f"closeups/{n}.webp", w, h, "ui", note=NOTE + "线索图（clues.json 引用）：" + desc + "。图里没有可读文字。"))
    mf.add(out)


# ───────── P2 装饰 ─────────
def decor():
    out = []
    note = NOTE + "第 4 段北场地 / 第 3 段主街的装饰（P2，可不放），关卡没给坐标，程序按需摆。origin 底边中点。"
    for key, box, width in (("prop_ch3_forklift", (0, 0, 760, 600), 160), ("prop_ch3_oil_drums", (760, 0, 1448, 600), 128),
                            ("prop_ch3_banner", (0, 600, 1448, 1086), 320)):
        s = cell("b3_decor", box, keep_small=True)
        s = fit(s, width / s.width)
        f = Image.new("RGBA", ((s.width + 3) // 4 * 4, (s.height + 3) // 4 * 4), (0, 0, 0, 0))
        f.alpha_composite(s, ((f.width - s.width) // 2, f.height - s.height))
        save(f, f"states/{key}.png")
        out.append(mf.image(key, f"states/{key}.png", f.width, f.height, "real", (f.width // 4, f.height // 4), note, origin=[0.5, 1.0]))
    # 车灯：两束朝西的暖光（程序画的，不用出图）
    w, h = 320, 160
    a = np.zeros((h, w, 4), np.float32)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    for cy in (58, 102):
        t = (w - 1 - xx) / (w - 1)  # 0 = 灯口（右缘），1 = 光束尽头
        half = 8 + 44 * t
        m = np.clip(1 - np.abs(yy - cy) / half, 0, 1) ** 0.7 * np.clip(1 - t, 0, 1) ** 1.1
        a[..., 3] = np.maximum(a[..., 3], m * 140)
    a[..., :3] = (255, 228, 160)
    a[..., 3] = a[..., 3] // 8 * 8
    save(Image.fromarray(a.astype(np.uint8), "RGBA"), "fx/fx_ch3_van_headlights.png")
    out.append(mf.image("fx_ch3_van_headlights", "fx/fx_ch3_van_headlights.png", w, h, "real", (w // 4, h // 4),
                        NOTE + "白色货车的两束车灯（朝西；朝东用 flipX）。origin = 右缘中点（贴车头）。P2。", origin=[1.0, 0.5]))
    mf.add(out)


if __name__ == "__main__":
    G = {"ezra": ezra, "carry": carry, "sit": sit, "membrane": membrane, "ribbons": ribbons, "valve": valve, "cg": cg, "cu": cu, "clues": clues, "decor": decor}
    for n in sys.argv[1:] or [k for k in G if k != "cg" or (W / "cg_final.png").exists()]:
        print("==", n); G[n]()
