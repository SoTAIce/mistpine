"""第三章第二批后处理：抠品红 / 切片 / 缩到游戏尺寸 / 写 manifest。
python art/ch3/scripts/process2.py [组名 ...]   组：lamps barrels doors tech kid cu（默认全做）
原图在 art/ch3/work/<name>.png（gen2.py 出，不入库）。重复跑会覆盖同 key。
背景另见 backgrounds2.py。改过特写后跑一次 python src/tools/closeups_webp.py。"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[3]; W = ROOT / "art/ch3/work"; P = ROOT / "public/assets"
sys.path.insert(0, str(Path(__file__).resolve().parent))
from process import T, C, mf, save, state, load  # noqa: E402

NOTE = "第三章第二批。"


def cell(name, box, keep_small=False):
    """从出图里按格子框裁一块、抠品红、收紧到不透明范围。"""
    a = C.key(np.asarray(load(name).crop(box)), minsize=60 if keep_small else 1500)
    im = Image.fromarray(a, "RGBA")
    return im.crop(im.getbbox())


def fit(im, k):
    r = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    a = np.asarray(r).copy(); a[..., 3] = np.where(a[..., 3] > 110, 255, 0)
    return Image.fromarray(a, "RGBA")


def glow(size, cx, cy, rx, ry, rgb, peak):
    """程序叠的径向红光晕（和车库安全灯同一做法）。"""
    yy, xx = np.mgrid[0:size[1], 0:size[0]]
    d = np.hypot((xx - cx) / rx, (yy - cy) / ry)
    al = (np.clip(1 - d, 0, 1) ** 1.6 * peak).astype(np.uint8)
    a = np.zeros((size[1], size[0], 4), np.uint8); a[..., :3] = rgb; a[..., 3] = al
    return Image.fromarray(a, "RGBA")


def at_tile(tx, ty):
    return ((tx + 0.5) * T, (ty + 0.5) * T)


# ───────── 红灯 ─────────
def lamps():
    out = []
    S3 = 483
    wall = [cell("b2_lamps", (0, 0, S3, 543)), cell("b2_lamps", (S3, 0, 2 * S3, 543))]
    post = [cell("b2_lamps", (0, 543, S3, 1086)), cell("b2_lamps", (S3, 543, 2 * S3, 1086))]
    # 壁灯：192×192，灯泡在画布中心（origin 0.5,0.5 = 物件格中心）
    k = 90 / wall[0].height
    for st, src in zip(("off", "on"), wall):
        s = fit(src, k)
        f = Image.new("RGBA", (192, 192), (0, 0, 0, 0))
        if st == "on":
            f.alpha_composite(glow(f.size, 96, 96, 94, 94, (255, 40, 40), 150))
        f.alpha_composite(s, (96 - s.width // 2, 96 - round(s.height * 0.75)))
        for i, tx in enumerate((38, 24, 16), 1):
            out.append(state(f"st_lamp_red_gate_{i}_{st}", f, at_tile(tx, 5),
                             NOTE + f"隧道红灯门 lamp_red_gate_{i}（壁灯，格 ({tx},5)），origin = 灯泡 = 物件格中心；光晕半径约 24 世界像素。现实 / 暗面共用。",
                             origin=(0.5, 0.5), file=f"states/st_lamp_red_gate_wall_{st}.png"))
    # 池厅立灯：192×192，立柱底边在 y=160（物件格下沿），origin = 格中心
    k = 150 / post[0].height
    for st, src in zip(("off", "on"), post):
        s = fit(src, k)
        f = Image.new("RGBA", (192, 192), (0, 0, 0, 0))
        if st == "on":
            f.alpha_composite(glow(f.size, 96, 156, 94, 34, (255, 40, 40), 140))
            f.alpha_composite(glow(f.size, 96, 160 - s.height + 34, 62, 62, (255, 40, 40), 140))
        f.alpha_composite(s, (96 - s.width // 2, 160 - s.height))
        out.append(state(f"st_lamp_red_gate_pool_{st}", f, at_tile(12, 22),
                         NOTE + "池厅红灯门 lamp_red_gate_pool（立灯，格 (12,22)），origin = 物件格中心，柱脚在格下沿。现实 / 暗面共用。",
                         origin=(0.5, round(128 / 192, 4))))
    mf.add(out)


# ───────── 铁桶 ─────────
def barrels():
    out = []
    idle = cell("b2_lamps", (966, 0, 1448, 543))
    ring = cell("b2_lamps", (1080, 600, 1310, 1086))   # 只取桶身；声波线缩小后太细，下面程序画
    k = 60 / idle.height
    for i, at in enumerate(((38, 12), (28, 12), (12, 12)), 1):
        for st, src in (("idle", idle), ("ring", ring)):
            s = fit(src, k)
            f = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
            f.alpha_composite(s, ((64 - s.width) // 2, 63 - s.height))
            if st == "ring":
                d = ImageDraw.Draw(f)
                for box, a0 in (((1, 8, 17, 36), 130), ((7, 14, 19, 30), 130), ((47, 8, 63, 36), -50), ((45, 14, 57, 30), -50)):
                    d.arc(box, a0, a0 + 100, fill=(240, 240, 232, 255), width=2)
            out.append(state(f"st_noise_tunnel_barrel_{i}_{st}", f, at_tile(*at),
                             NOTE + f"走廊铁桶噪音目标 noise_tunnel_barrel_{i}（格 {at}），origin = 格中心，桶脚贴格下沿。ring = 被打中。",
                             origin=(0.5, 0.5), file=f"states/st_noise_tunnel_barrel_{st}.png"))
    mf.add(out)


# ───────── 门 ─────────
def doors():
    cuts = [0, 290, 560, 870, 1170, 1448]
    pc, po, sh, ac, ao = [cell("b2_doors", (cuts[i], 0, cuts[i + 1], 1086)) for i in range(5)]
    k = 252 / pc.height  # 门高约 4 格：盖住 3 格走廊宽，顶上高出一格
    out = []

    def add(key, im, foot_px, note, file):
        s = fit(im, k)
        f = Image.new("RGBA", ((s.width + 5) // 4 * 4, (s.height + 3) // 4 * 4), (0, 0, 0, 0))
        f.alpha_composite(s, ((f.width - s.width) // 2, f.height - s.height))
        # 程序按"物件点（门中间那格的中心）+ origin"摆图（world.ts），origin 要落在底边往上 1.5 格处
        e = state(key, f, (foot_px[0], foot_px[1] - 1.5 * T), NOTE + note + "竖向门（挡东西走向的走廊，占 1×3 格），"
                  "origin = 中间一格的中心（和物件坐标一致），图底边 = 门格最下一格的下沿。开门图的两根立柱中间是空的：画在角色下面。",
                  file=f"states/{file}.png")
        e["origin"] = [0.5, round(1 - 1.5 * T / f.height, 4)]
        out.append(e)

    def foot(tx, ty0):  # 门占 (tx, ty0..ty0+2)
        return ((tx + 0.5) * T, (ty0 + 3) * T)

    for st, im in (("closed", pc), ("open", po)):
        add(f"st_door_pump_key_{st}", im, foot(45, 8), "泵房钥匙符号铁门 door_pump_key (45,8–10)。", f"st_door_pump_key_{st}")
    for n, tx in (("s1", 33), ("s2", 19)):
        add(f"st_door_shutter_{n}_closed", sh, foot(tx, 8), f"电子铁闸 door_shutter_{n} ({tx},8–10)，只在现实层；暗面不画。", "st_door_shutter_closed")
    for st, im in (("closed", ac), ("open", ao)):
        add(f"st_door_archive_reader_{st}", im, foot(3, 7), "隧道大厅的档案室读卡门 door_archive_reader (3,7–9)。", f"st_door_archive_reader_{st}")
        add(f"st_door_archive_to_pool_{st}", im, foot(22, 6), "档案室去池厅的门 door_archive_to_pool (22,6–8)，和读卡门同图。", f"st_door_archive_reader_{st}")
    for key, tx in (("st_door_pool_west_closed", 3), ("st_door_pool_service_closed", 44)):
        add(key, ac, foot(tx, 15), f"池厅侧门 ({tx},15–17) 的关门图（背景已画门框），和读卡门同图。", "st_door_archive_reader_closed")
    mf.add(out)


# ───────── 技术员 ─────────
def tech():
    m = cell("b2_tech", (0, 0, 627, 1254))
    w = cell("b2_tech", (627, 0, 1254, 1254))
    k = 164 / m.height
    out = []
    for key, src, desc in (("spr_npc_technician_a", m, "男，灰蓝衬衫"), ("spr_npc_technician_b", w, "女，芥黄高领")):
        s = fit(src, k)
        f = Image.new("RGBA", (96, 176), (0, 0, 0, 0))
        f.alpha_composite(s, ((96 - s.width) // 2, 174 - s.height))
        save(f, f"sprites/{key}.png")
        out.append(mf.sheet(key, f"sprites/{key}.png", 96, 176, 1, 1, "real", [("idle_down", [0], 2, -1)], (24, 44),
                            note=NOTE + f"实验室技术员（{desc}，白大褂 + 写字板），只有朝下站立 1 帧。给 npc_fenn_tech_a / b。脚底在 (48,174)。",
                            body={"x": 28, "y": 150, "w": 40, "h": 24}))
    # 关卡对象的 npc 是 npc_fenn_tech：按现有候选规则会自动取到这个 key
    out.append(dict(out[0], key="spr_npc_fenn_tech", animations=[dict(a, key="spr_npc_fenn_tech_idle_down") for a in out[0]["animations"]],
                    note=NOTE + "npc_fenn_tech_a / b 的默认贴图（同 spr_npc_technician_a，程序按 npc 名自动取）。"))
    mf.add(out)


# ───────── 提桶小孩 ─────────
def recolor(a, hue_to, sat_mul=1.0, val_mul=1.0):
    """只改绿色外套：色相在 60°～175° 且够饱和的像素整体挪到 hue_to（度）。"""
    hsv = np.asarray(Image.fromarray(a[..., :3]).convert("HSV")).astype(np.float32)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    m = (h > 42) & (h < 125) & (s > 70) & (a[..., 3] > 0)
    h[m] = hue_to / 360 * 255
    s[m] = np.clip(s[m] * sat_mul, 0, 255)
    v[m] = np.clip(v[m] * val_mul, 0, 255)
    rgb = np.asarray(Image.fromarray(hsv.astype(np.uint8), "HSV").convert("RGB"))
    out = a.copy(); out[..., :3] = rgb
    return out


def kid():
    from slice_chars import figures, shrink
    FW, FH = 96, 128
    grid = figures(W / "b2_kid.png")
    assert len(grid) == 4 and all(len(r) == 5 for r in grid), [len(r) for r in grid]
    grid[2] = [im.transpose(Image.FLIP_LEFT_RIGHT) for im in grid[1]]  # 右行 = 左行镜像，身形一致
    k = 122 / grid[0][0].height
    sheet = Image.new("RGBA", (FW * 5, FH * 4), (0, 0, 0, 0))
    for r, row in enumerate(grid):
        for c, im in enumerate(row):
            s = shrink(im, k)
            if s.height > FH - 2 or s.width > FW:
                s = shrink(im, k * min((FH - 2) / s.height, FW / s.width))
            al = np.asarray(s)[..., 3]
            xs = np.where(al[: max(1, int(s.height * 0.4))].any(axis=0))[0]  # 按头对齐，提桶不带偏身体
            cx = (xs[0] + xs[-1] + 1) / 2 if len(xs) else s.width / 2
            x = min(max(int(round(FW / 2 - cx)), 0), FW - s.width)
            sheet.alpha_composite(s, (c * FW + x, r * FH + FH - 2 - s.height))
    base = np.asarray(sheet).copy()
    out = []
    for key, desc, arr in (("spr_ch3_kid_c", "绿外套", base),
                           ("spr_ch3_kid2_c", "红外套", recolor(base, 2, 1.0, 1.05)),
                           ("spr_ch3_kid3_c", "紫外套", recolor(base, 268, 0.75, 1.0))):
        save(Image.fromarray(arr, "RGBA"), f"sprites/{key}.png")
        anims = []
        for r, d in enumerate(["down", "left", "right", "up"]):
            anims += [(f"idle_{d}", [r * 5], 2, -1), (f"walk_{d}", [r * 5 + i for i in (1, 2, 3, 4)], 6, -1)]
        out.append(mf.sheet(key, f"sprites/{key}.png", FW, FH, 5, 20, "real", anims, (24, 32),
                            note=NOTE + f"主街过节的普通小孩（{desc}，提橙色糖桶，不变装）。帧号 = 方向行 × 5 + 列，行 down/left/right/up；"
                            "第 0 列站立，1–4 行走。脚底在帧内 y=126。替换程序占位 spr_ch3_kid（同尺寸 24×32、底边中点锚点）。",
                            body={"x": 28, "y": 102, "w": 40, "h": 24}))
    mf.add(out)


# ───────── 特写 ─────────
CUS = {"cu_tunnel_whiteboard": "走廊白板日程，两枚红色圆点贴纸", "cu_trial_record": "1982 试验记录：上半栏七行打勾，下半结束点名栏全空",
       "cu_fade_index": "褪色指数表：第一行红色满格，下面新增三行、最后一行约三分之一并画圈", "cu_transfer_forms": "七张调动单扇开，最上一张有页脚签名",
       "cu_tape_rack": "磁带架上七盘开盘带，标签空白", "cu_red_phone": "红色总控电话和插线板"}


def cu():
    out = []
    for n, desc in CUS.items():
        im = load(n)
        k = max(1536 / im.width, 1024 / im.height)
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        x, y = (im.width - 1536) // 2, (im.height - 1024) // 2
        im = im.crop((x, y, x + 1536, y + 1024)).quantize(256, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG)
        save(im, f"closeups/{n}.png")
        out.append(mf.image(n, f"closeups/{n}.webp", 1536, 1024, "ui", note=NOTE + desc + "。图里没有可读文字。"))
    mf.add(out)


if __name__ == "__main__":
    G = {"lamps": lamps, "barrels": barrels, "doors": doors, "tech": tech, "kid": kid, "cu": cu}
    for n in sys.argv[1:] or list(G):
        print("==", n); G[n]()
