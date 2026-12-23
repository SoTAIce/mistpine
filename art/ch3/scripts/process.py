"""第三章第一批后处理：抠品红 / 切片 / 缩到游戏尺寸 / 局部补丁 / 写 manifest。
python art/ch3/scripts/process.py [组名 ...]   组：cg ui props patch chars（默认全做）
原图在 art/ch3/work/<name>.png（gen.py 出，不入库）。重复跑会覆盖同 key。
"""
import random, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[3]; W = ROOT / "art/ch3/work"; P = ROOT / "public/assets"
for d in ("art/ch2/scripts", "art/ch3/scripts", "art/pilot_c/scripts"):
    sys.path.insert(0, str(ROOT / d))
import common as C, mf, refs
mf.P = str(P / "manifest.json")

T = 64  # 背景每格像素

def load(n):
    return Image.open(W / f"{n}.png").convert("RGB")

def parts(name, n, minsize=1500):
    """抠品红后按连通块取 n 个最大物件，按 行→列 排序。"""
    a = C.key(np.asarray(load(name)), minsize=200)
    fg = a[..., 3] > 0
    lab, k = ndimage.label(ndimage.binary_dilation(fg, iterations=6))
    sizes = ndimage.sum(fg, lab, range(1, k + 1))
    ids = [i + 1 for i in np.argsort(sizes)[::-1][:n]]
    assert len(ids) == n and sizes[ids[-1] - 1] > minsize, (name, sorted(sizes)[::-1][:n + 3])
    boxes = []
    for i in ids:
        ys, xs = np.where((lab == i) & fg)
        c = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy()
        c[..., 3] *= (lab[ys.min():ys.max() + 1, xs.min():xs.max() + 1] == i)
        boxes.append(((ys.min() + ys.max()) / 2, (xs.min() + xs.max()) / 2, Image.fromarray(c, "RGBA")))
    boxes.sort(key=lambda b: b[0])
    rows, cur = [], [boxes[0]]
    for b in boxes[1:]:
        if b[0] - cur[-1][0] > a.shape[0] * 0.2:
            rows.append(cur); cur = [b]
        else:
            cur.append(b)
    rows.append(cur)
    return [b[2] for r in rows for b in sorted(r, key=lambda b: b[1])]

def scale(im, k):
    r = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    a = np.asarray(r).copy(); a[..., 3] = np.where(a[..., 3] > 110, 255, 0)
    return Image.fromarray(a, "RGBA")

def wide(im, w):
    return scale(im, w / im.width)

def tall(im, h):
    return scale(im, h / im.height)

def save(im, rel):
    p = P / rel; p.parent.mkdir(parents=True, exist_ok=True); im.save(p, optimize=True)

def state(key, im, bg_px, note, origin=(0.5, 1.0), folder="states", file=None, layer="real"):
    """场景叠加图。bg_px = 贴图 origin 点在背景图里的像素坐标（每格 64 px；世界像素 = 该值 / 4）。"""
    rel = file or f"{folder}/{key}.png"
    save(im, rel)
    return mf.image(key, rel, im.width, im.height, layer, (im.width // 4, im.height // 4), note,
                    origin=list(origin), bg_px=[round(bg_px[0]), round(bg_px[1])])

def bottom(tx, ty, w=1):
    """从格 (tx,ty) 起 w 格宽、底边对齐该行下沿的底边中点。"""
    return ((tx + w / 2) * T, (ty + 1) * T)

# ───────── 过场插图 ─────────
def cg():
    im = load("cg_membrane").resize((1536, 1152), Image.LANCZOS).crop((0, 110, 1536, 974))
    # 十八道记数线（模型数不准，程序画）：4 组五划 + … = 18
    rnd = random.Random(18)
    ov = Image.new("RGBA", im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    def stroke(x0, y0, x1, y1):
        for i in range(90):
            t = i / 89
            x = x0 + (x1 - x0) * t + rnd.uniform(-2.5, 2.5); y = y0 + (y1 - y0) * t + rnd.uniform(-2.5, 2.5)
            if rnd.random() < 0.9:
                s = rnd.choice((3, 4, 5))
                d.rectangle([x, y, x + s, y + s], fill=(232, 232, 224, rnd.randint(150, 230)))
    ox, oy, n = 470, 90, 0
    for g in range(4):
        gx = ox + (g % 2) * 190; gy = oy + (g // 2) * 110
        k = 5 if g < 3 else 3
        for i in range(min(k, 4)):
            stroke(gx + i * 30, gy + rnd.randint(-4, 4), gx + i * 30 + rnd.randint(-6, 6), gy + 72 + rnd.randint(-4, 4)); n += 1
        if k == 5:
            stroke(gx - 18, gy + 56, gx + 110, gy + 16); n += 1
    assert n == 18, n
    im = Image.alpha_composite(im.convert("RGBA"), ov).convert("RGB")
    im = im.quantize(256, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG)
    save(im, "closeups/cg_ch3_prologue_membrane.png")
    mf.add([mf.image("cg_ch3_prologue_membrane", "closeups/cg_ch3_prologue_membrane.webp", 1536, 864, "ui",
                     note="第三章序章：以斯拉在薄膜里往外看；薄膜上 18 道记数线；七条胶片带上有站立人影，第八条空着。左下以斯拉拿粉笔。")])

# ───────── 界面 ─────────
def ui():
    out = []
    for name, c in zip(["key", "lamp", "hand", "tower", "eye", "bear"], parts("sym_cards", 6)):
        f = C.fit_into(c, 128, 160, anchor="center", margin=2)
        k = f"ui_symbol_card_{name}"
        save(f, f"closeups/{k}.png")
        out.append(mf.image(k, f"closeups/{k}.webp", 128, 160, "ui", note="第三章序章符号牌（SymbolPickModal），透明底牛皮纸卡。"))
    im = load("ui_trays").resize((1536, 1152), Image.LANCZOS).crop((0, 96, 1536, 1120))
    save(im.quantize(256, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG), "closeups/ui_darkroom_trays.png")
    out.append(mf.image("ui_darkroom_trays", "closeups/ui_darkroom_trays.webp", 1536, 1024, "ui",
                        note="小冲洗界面底图（DarkroomModal）。trays = 三个盘子液面矩形，左到右：显影 / 停显 / 定影。", trays=TRAYS))
    pr = load("ui_print").resize((768, 576), Image.LANCZOS).crop((0, 0, 768, 576)).convert("L").convert("RGB")
    save(pr.quantize(128, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG), "closeups/ui_darkroom_print.png")
    out.append(mf.image("ui_darkroom_print", "closeups/ui_darkroom_print.webp", 768, 576, "ui",
                        note="丹尼尔最后一卷的联系印样（七张肖像，黑白）。小冲洗里从 0 透明度渐显到 1；停显前放着不管 = 叠一层泛黄。"))
    lk = C.key(np.asarray(load("ui_lock")), minsize=2000)
    ys, xs = np.where(lk[..., 3] > 0)
    lk = Image.fromarray(lk[ys.min():ys.max() + 1, xs.min():xs.max() + 1], "RGBA")
    k = 1024 / lk.height
    lk = scale(lk, k)
    save(lk, "closeups/ui_lock_toolbox.png")
    digits, keys = lock_rects(lk)
    out.append(mf.image("ui_lock_toolbox", "closeups/ui_lock_toolbox.webp", lk.width, lk.height, "ui",
                        note="工具箱密码锁面板（LockModal），透明底。digits = 4 个数字窗，keys = 12 个按键，顺序 1 2 3 / 4 5 6 / 7 8 9 / * 0 #；键面空白，数字由程序叠。",
                        digits=digits, keys=keys))
    mf.add(out)

def lock_rects(im):
    """面板里不偏红的亮块就是 4 个数字窗 + 12 个按键（红色铁皮上好分）。"""
    a = np.asarray(im.convert("RGBA")).astype(int)
    m = (a[..., 3] > 0) & (a[..., 0] - a[..., 1] < 50) & (a[..., :3].sum(-1) / 3 > 90)
    m = ndimage.binary_fill_holes(ndimage.binary_opening(m, iterations=4))
    lab, _ = ndimage.label(m)
    r = [[sl[1].start, sl[0].start, sl[1].stop - sl[1].start, sl[0].stop - sl[0].start] for sl in ndimage.find_objects(lab)]
    r = sorted([v for v in r if v[2] > 60 and v[3] > 60], key=lambda v: v[1])
    assert len(r) == 16, len(r)
    digits = sorted(r[:4], key=lambda v: v[0])
    keys = [v for i in range(4) for v in sorted(r[4 + i * 3:7 + i * 3], key=lambda v: v[0])]
    return digits, keys

# 三个盘子液面矩形（看图量的，1536×1024 图内 x,y,w,h）
TRAYS = [[42, 375, 484, 322], [550, 375, 438, 322], [1010, 375, 486, 322]]

# ───────── 场景物件 ─────────
def props():
    out = []
    note = "第三章外围现实层叠加（flag_ch3_start 期间显示）。"
    rust, blue, grey = parts("containers", 3)
    a = wide(rust, 192); b = wide(blue, 192)
    g = wide(grey, 192)
    c = Image.new("RGBA", (128, g.height), (0, 0, 0, 0))  # 2 格宽：抽掉中段
    c.paste(g.crop((0, 0, 64, g.height)), (0, 0)); c.paste(g.crop((g.width - 64, 0, g.width, g.height)), (64, 0))
    out.append(state("prop_ch3_container_a", a, bottom(20, 14, 3), note + "集装箱 x20–22,y13–14（3×2 格）。"))
    out.append(state("prop_ch3_container_b", b, bottom(26, 14, 3), note + "集装箱 x26–28,y13–14（3×2 格）。"))
    out.append(state("prop_ch3_container_c", c, bottom(32, 14, 2), note + "集装箱 x32–33,y13–14（2×2 格）。"))
    # 1 格进深：上面一条箱顶 + 下面侧墙
    def shallow(m, w):
        mh = m.height
        roof, wall = m.crop((0, 0, m.width, int(mh * 0.28))), m.crop((0, int(mh * 0.48), m.width, mh))
        s = Image.new("RGBA", (m.width, roof.height + wall.height), (0, 0, 0, 0))
        s.paste(roof, (0, 0)); s.alpha_composite(wall, (0, roof.height))
        return s.resize((w, s.height), Image.NEAREST)
    back = Image.new("RGBA", (14 * T, shallow(a, 179).height), (0, 0, 0, 0))
    x = 0
    for m, w in zip((a, b, wide(grey, 192), a, b), (180, 179, 179, 179, 179)):
        back.paste(shallow(m, w), (x, 0)); x += w
    assert x == 896
    out.append(state("prop_ch3_container_row_back", back, (27 * T, 13 * T), note + "集装箱长排 x20–33,y12（1 格进深）。底边在 y13 线：壁龛（y13–14）里的人要画在它前面。"))
    # 西块 x1–14,y12–14：两层叠放
    g3 = wide(grey, 192)
    west = Image.new("RGBA", (14 * T, 3 * T + 40), (0, 0, 0, 0))
    for row, (lift, order) in enumerate(((84, (g3, a, b, g3, a)), (0, (a, b, g3, a, b)))):
        x = 0
        for m, w in zip(order, (180, 179, 179, 179, 179)):
            r = m.resize((w, m.height), Image.NEAREST)
            west.alpha_composite(r, (x, west.height - lift - r.height)); x += w
    west = west.crop(west.getbbox())
    out.append(state("prop_ch3_container_west", west, (8 * T, 15 * T), note + "集装箱西块 x1–14,y12–14。"))
    # 货车厢、木箱、铁桶（同一张表，统一比例）
    big = parts("yard_props", 7, minsize=800)
    _, p1, p2, c1, c2, bk, bkr = big[0], big[1], big[2], big[3], big[4], big[5], big[6]
    tk = C.key(np.asarray(load("truck")), minsize=3000)
    ys, xs = np.where(tk[..., 3] > 0)
    out.append(state("prop_ch3_truck_box", wide(Image.fromarray(tk[ys.min():ys.max() + 1, xs.min():xs.max() + 1], "RGBA"), 256), bottom(30, 10, 3),
                     note + "停着的厢式货车（后门开、搭板）x30–32,y9–10，左右各宽出碰撞 0.5 格。"))
    pal = Image.new("RGBA", (p1.width + p2.width + 16, max(p1.height, p2.height)), (0, 0, 0, 0))
    pal.paste(p1, (0, pal.height - p1.height)); pal.paste(p2, (p1.width + 16, pal.height - p2.height))
    out.append(state("prop_ch3_pallets", wide(pal, 112), bottom(33, 10, 2), note + "装饰托盘（P2，可不放）。"))
    ca = wide(c1, 128); cb = wide(c2, 128)
    out.append(state("prop_ch3_crates_a", ca, bottom(14, 9, 2), note + "木箱堆 2×1 格；三处共用：(14,9)、(24,3)、(29,11) 起，bg_px 给的是第一处。"))
    out.append(state("prop_ch3_crates_b", cb, bottom(27, 11, 2), note + "高一点的 2×2 木箱堆（备用）。"))
    k = 52 / bk.height
    for key, at in (("st_noise_ch3_bucket_lane", (35, 16)), ("st_noise_ch3_bucket_field", (20, 6))):
        for st, im in (("idle", bk), ("ring", bkr)):
            f = C.fit_into(scale(im, k), 64, 64, scale=1)
            out.append(state(f"{key}_{st}", f, bottom(*at), note + "铁桶噪音目标，ring = 被打中晃动。两处同图。",
                             file=f"states/st_noise_ch3_bucket_{st}.png"))
    # 探照灯：origin 取灯头中心
    on, off = parts("searchlight", 2)
    k = 92 / on.height
    on, off = scale(on, k), scale(off, k)
    hw, hh = max(on.width, off.width) + 4, max(on.height, off.height) + 4
    for st, im in (("on", on), ("off", off)):
        f = Image.new("RGBA", (hw + hw % 4 if hw % 4 else hw, 96), (0, 0, 0, 0))
        f.paste(im, ((f.width - im.width) // 2, 96 - im.height - 2), im)
        cy = (96 - im.height - 2 + im.height * 0.27) / 96
        out.append(state(f"st_searchlight_ch3_yard_{st}", f, (30.5 * T, 4.5 * T),
                         note + "水泵房屋顶探照灯，origin = 灯头中心 = pivot (30,4) 格中心；光束程序画。", origin=(0.5, round(cy, 3))))
    mf.add(out)

def pumpkin_orange(im):
    """果身的红橙调成南瓜橙：只挪色相 0～32° 的高饱和像素，灯芯黄、瓜柄绿不动。"""
    hsv = np.asarray(im.convert("RGB").convert("HSV")).astype(np.float32)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    body = ((h < 23) | (h > 242)) & (s > 110)
    h[body] = (h[body] + 7) % 256
    v[body] = np.minimum(v[body] * 1.15, 255)
    out = Image.fromarray(hsv.astype(np.uint8), "HSV").convert("RGB").convert("RGBA")
    out.putalpha(im.getchannel("A"))
    return out

def street():
    out = []
    empty, loaded = parts("pickup", 2, minsize=8000)
    k = 336 / empty.width
    for key, im, n in (("prop_ch3_pickup", empty, "空车"), ("prop_ch3_pickup_loaded", loaded, "玛琳开车、斗里坐四人")):
        out.append(state(key, scale(im, k), bottom(12, 13), f"第三章主街玛琳的旧皮卡（车头朝右）：{n}。"))
    ps = parts("street_props", 5, minsize=1500)
    pk, board, chair = ps[:3], ps[3], ps[4]
    k = 50 / max(p.height for p in pk)
    for n, p, at in zip("abc", pk, ((10, 6), (16, 6), (31, 6))):
        on = C.fit_into(scale(p, k), 64, 64, scale=1)
        a = np.asarray(on).astype(np.float32).copy()
        lit = (a[..., 0] > 200) & (a[..., 1] > 165) & (a[..., 2] < 200) & (a[..., 3] > 0)
        a[lit, :3] *= np.array([0.28, 0.2, 0.2])
        off = Image.fromarray(a.astype(np.uint8), "RGBA")
        for st, im in (("on", pumpkin_orange(on)), ("off", pumpkin_orange(off))):
            out.append(state(f"prop_ch3_pumpkin_{n}_{st}", im, (at[0] * T + 32, at[1] * T + 36),
                             "第三章主街南瓜灯（三种脸），贴着建筑一侧的人行道摆，无碰撞；bg_px 只是示例位置。"))
    out.append(state("st_inspect_ch3_gus_board_idle", C.fit_into(tall(board, 108), 96, 112, scale=1), bottom(4, 8),
                     "古斯的人行道黑板（五行粉笔涂写，无可读文字）。主街 (4,8)。"))
    cb = C.key(np.asarray(load("chair_back")), minsize=2000)
    ys, xs = np.where(cb[..., 3] > 0)
    chair = tall(Image.fromarray(cb[ys.min():ys.max() + 1, xs.min():xs.max() + 1], "RGBA"), 108)
    out.append(state("st_chair_backroom_host_empty", C.fit_into(chair, 96, 112, scale=1), bottom(9, 7),
                     "后屋主持人椅子（空），在台球桌南侧 (9,7)、面朝球桌，看到椅背。坐人版归第三批。"))
    ic, io, led, box = parts("indoor_props", 4)
    k = 76 / ic.width
    out.append(state("st_inspect_hess_toolbox_closed", C.fit_into(scale(ic, k), 96, 96, scale=1), bottom(3, 8), "赫斯工具箱（密码锁，关）。五金店 (3,8)。"))
    out.append(state("st_inspect_hess_toolbox_open", C.fit_into(scale(io, k), 96, 96, scale=1), bottom(3, 8), "赫斯工具箱打开：工作证 + 小撬棍。"))
    out.append(state("st_inspect_hardware_ledger", C.fit_into(wide(led, 80), 96, 64, scale=1), (14.5 * T, 3 * T + 48), "柜台上摊开的绿布账本。五金店 (14,3)。"))
    out.append(state("st_inspect_photo_cabinet_disassembled", C.fit_into(wide(box, 72), 80, 80, scale=1), (10.5 * T, 3 * T), "铁盒底板掀开，露出胶卷罐。暗房 (10,2)。"))
    mf.add(out)

# ───────── 局部补丁（和背景逐像素对齐） ─────────
def align(orig, gen):
    """模型出图是 4:3，和裁片比例不一定一致：同时搜纵向高度和平移，按边缘相关对齐后返回和 orig 同尺寸的图。"""
    w, h = orig.size
    def edge(im):
        v = np.asarray(im.convert("L"), float)
        e = np.abs(np.diff(v, axis=1))[:-1] + np.abs(np.diff(v, axis=0))[:, :-1]
        return (e - e.mean()) / (e.std() + 1e-6)
    eo = edge(orig); m = 8; best = None
    top = max(h, round(w * gen.height / gen.width))
    for gh in range(h - 2, top + 5):
        g = gen.resize((w, gh), Image.LANCZOS)
        cv = Image.new("RGB", (w + 2 * m, max(h, gh) + 4 * m)); cv.paste(g, (m, 2 * m))
        eg = edge(cv)
        for dy in range(-2 * m, 2 * m + 1):
            for dx in range(-4, 5):
                sub = eg[2 * m + dy:2 * m + dy + h - 1, m + dx:m + dx + w - 1]
                sc = (eo[m:-m, m:-m] * sub[m:-m, m:-m]).mean()
                if best is None or sc > best[0]:
                    best = (sc, dx, dy, gh)
    sc, dx, dy, gh = best
    out = orig.copy(); out.paste(gen.resize((w, gh), Image.LANCZOS), (-dx, -dy))
    print("  align h", gh, "shift", dx, dy, round(sc, 3))
    return out

def patch(crop_name, gen_name, rect, feather, sides="ltrb"):
    """rect = 裁片内 (x0,y0,x1,y1)（裁片原始像素，每格 64）；返回羽化 RGBA 和它在背景里的左上角。"""
    x, y, w, h, _ = refs.CROPS[crop_name]
    bg = Image.open(P / "backgrounds/map_northridge_outskirts_real.webp").convert("RGB")
    orig = bg.crop((int(x * T), int(y * T), int((x + w) * T), int((y + h) * T)))
    g = align(orig, load(gen_name))
    x0, y0, x1, y1 = rect
    o = np.asarray(orig.crop(rect), float); n = np.asarray(g.crop(rect), float)
    hh, ww = o.shape[:2]
    ring = np.zeros((hh, ww), bool); r = feather
    if "l" in sides: ring[:, :r] = True
    if "r" in sides: ring[:, -r:] = True
    if "t" in sides: ring[:r] = True
    if "b" in sides: ring[-r:] = True
    n = np.clip(n + (o[ring].mean(0) - n[ring].mean(0)), 0, 255)
    al = np.ones((hh, ww))
    ramp = np.linspace(0, 1, r)
    if "l" in sides: al[:, :r] *= ramp
    if "r" in sides: al[:, -r:] *= ramp[::-1]
    if "t" in sides: al[:r] *= ramp[:, None]
    if "b" in sides: al[-r:] *= ramp[::-1][:, None]
    im = Image.fromarray(np.dstack([n, al * 255]).astype(np.uint8), "RGBA")
    return im, (int(x * T) + x0, int(y * T) + y0)

def patches():
    out = []
    note = "第三章外围局部补丁（左上锚定，和背景逐像素对齐，边缘羽化）。"
    for st in ("closed", "open"):
        im, at = patch("gate", f"gate_{st}", GATE, 20, "lb")
        out.append(state(f"st_gate_ch3_east_{st}", im, at, note + "东门 x39,y15–17 + 门岗亭、栏杆。", origin=(0, 0)))
    for st in ("closed", "open"):
        im, at = patch("pump", f"pump_{st}", PUMP, 8)
        out.append(state(f"st_device_pry_pump_house_{st}", im, at, note + "水泵房外门 (32,5)：关 = 焊了锁扣；开 = 撬开见向下台阶。", origin=(0, 0)))
    im, at = patch("drain", "drain_open", DRAIN, 12)
    out.append(state("prop_ch3_drain_open", im, at, note + "铁丝网 (13,18) 的排水口栅板掀开。", origin=(0, 0)))
    mf.add(out)

# 裁片内矩形（看图量的）
GATE = (262, 0, 384, 352)
PUMP = (128, 64, 212, 180)
DRAIN = (152, 118, 236, 212)

# ───────── 人物 ─────────
def chars():
    from slice_chars import figures, shrink
    FW, FH = 96, 176
    out = []
    for key, src, note in (("spr_npc_guard_grey", "guard_grey", "灰西装看守"), ("spr_npc_guard_security", "guard_security", "深蓝制服保安")):
        grid = figures(W / f"{src}.png")
        assert len(grid) == 4 and all(len(r) == 5 for r in grid), [len(r) for r in grid]
        k = 168 / grid[0][0].height
        sheet = Image.new("RGBA", (FW * 5, FH * 4), (0, 0, 0, 0))
        for r, row in enumerate(grid):
            for c, im in enumerate(row):
                s = shrink(im, k)
                if s.height > FH - 2 or s.width > FW:
                    s = shrink(im, k * min((FH - 2) / s.height, FW / s.width))
                a = np.asarray(s)[..., 3]
                xs = np.where(a[: max(1, int(s.height * 0.4))].any(axis=0))[0]
                cx = (xs[0] + xs[-1] + 1) / 2 if len(xs) else s.width / 2
                x = min(max(int(round(FW / 2 - cx)), 0), FW - s.width)
                sheet.alpha_composite(s, (c * FW + x, r * FH + FH - 2 - s.height))
        save(sheet, f"sprites/{key}.png")
        anims = []
        for r, d in enumerate(["down", "left", "right", "up"]):
            anims += [(f"idle_{d}", [r * 5], 2, -1), (f"walk_{d}", [r * 5 + i for i in (1, 2, 3, 4)], 8, -1)]
        out.append(mf.sheet(key, f"sprites/{key}.png", FW, FH, 5, 20, "real", anims, (24, 44),
                            note=f"第三章{note}（拿手电）。帧号 = 方向行 × 5 + 列，行 down/left/right/up；第 0 列站立，1–4 行走。脚底在 (48,174)。",
                            body={"x": 28, "y": 150, "w": 40, "h": 24}))
    a = C.key(np.asarray(load("driver")), minsize=2000)
    ys, xs = np.where(a[..., 3] > 0)
    d = tall(Image.fromarray(a[ys.min():ys.max() + 1, xs.min():xs.max() + 1], "RGBA"), 164)
    f = C.fit_into(d, FW, FH, margin=2, scale=1)
    save(f, "sprites/spr_npc_van_driver.png")
    out.append(mf.sheet("spr_npc_van_driver", "sprites/spr_npc_van_driver.png", FW, FH, 1, 1, "real",
                        [("idle_down", [0], 2, -1)], (24, 44), note="第三章东门货车司机，只有朝下站立 1 帧。",
                        body={"x": 28, "y": 150, "w": 40, "h": 24}))
    mf.add(out)

if __name__ == "__main__":
    G = {"cg": cg, "ui": ui, "props": props, "street": street, "patch": patches, "chars": chars}
    for n in sys.argv[1:] or list(G):
        print("==", n); G[n]()
