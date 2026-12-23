"""拼第一批总览图 docs/art/ch3_b1_overview.png（给用户看效果）。"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
ROOT = Path(__file__).resolve().parents[3]; sys.path.insert(0, str(ROOT / "art/ch3/scripts"))
from compose import M, P, outskirts, street, indoor  # noqa
F = ImageFont.truetype("C:/Windows/Fonts/msyh.ttc", 24)
W = 1600
def img(k):
    return Image.open(P / M[k]["file"].replace(".webp", ".png")).convert("RGBA")
def title(t):
    s = Image.new("RGB", (W, 44), (24, 22, 28)); ImageDraw.Draw(s).text((16, 8), t, font=F, fill=(240, 232, 210)); return s
def fit(im, w):
    return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
def row(keys, h, gap=14, bg=(74, 72, 86), scale=None):
    ims = []
    for k in keys:
        im = img(k)
        if im.height > h: im = im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
        ims.append(im)
    s = Image.new("RGB", (W, h + 2 * gap), bg); x = gap
    for im in ims:
        s.paste(im, (x, gap + h - im.height), im); x += im.width + gap
    assert x <= W + 4, (keys[0], x)
    return s
def main():
    blocks = [title("序章过场 + 符号牌")]
    a = Image.new("RGB", (W, 470), (74, 72, 86))
    a.paste(fit(img("cg_ch3_prologue_membrane").convert("RGB"), 800), (10, 10))
    for i, n in enumerate(["key", "lamp", "hand", "tower", "eye", "bear"]):
        c = img(f"ui_symbol_card_{n}").resize((192, 240), Image.LANCZOS)
        a.paste(c, (850 + (i % 3) * 240, 0 + (i // 3) * 232 - 2), c)
    blocks.append(a)
    blocks += [title("第 4 段 东门外围（现实层叠加，门开 / 泵房门关；角色仅作比例参照）"), fit(outskirts().convert("RGB"), W)]
    z = Image.new("RGB", (W, 420), (74, 72, 86))
    def crop(gate, pump, box):
        c = Image.open(P / "backgrounds/map_northridge_outskirts_real.webp").convert("RGBA")
        c.alpha_composite(img(f"st_gate_ch3_east_{gate}"), tuple(M[f"st_gate_ch3_east_{gate}"]["bg_px"]))
        return c.crop(tuple(v * 64 for v in box)).convert("RGB")
    for i, (g, p, b) in enumerate((("closed", "closed", (36, 13, 40, 19)), ("open", "open", (36, 13, 40, 19)))):
        z.paste(crop(g, p, b).resize((268, 402), Image.LANCZOS), (10 + i * 280, 9))
    for i, (g, p) in enumerate((("open", "closed"), ("open", "open"))):
        c = Image.open(P / "backgrounds/map_northridge_outskirts_real.webp").convert("RGBA"); im = img(f"st_device_pry_pump_house_{p}")
        c.alpha_composite(im, tuple(M[f"st_device_pry_pump_house_{p}"]["bg_px"]))
        z.paste(c.crop((31 * 64, 4 * 64 + 32, 34 * 64, 6 * 64 + 32)).convert("RGB").resize((330, 220)), (590 + i * 345, 9))
    blocks += [title("开 / 关两态：东门、水泵房门"), z]
    blocks += [title("看守（四向站走）和司机"), row(["spr_npc_van_driver"], 176)]
    s = Image.new("RGB", (W, 750), (74, 72, 86))
    s.paste(img("spr_npc_guard_grey"), (10, 20), img("spr_npc_guard_grey"))
    s.paste(img("spr_npc_guard_security"), (520, 20), img("spr_npc_guard_security"))
    d = img("spr_npc_van_driver"); s.paste(d, (1060, 20), d)
    x = 1180
    for k in ("st_searchlight_ch3_yard_on", "st_searchlight_ch3_yard_off"):
        im = img(k); s.paste(im, (x, 40), im); x += 100
    for i, k in enumerate(("st_noise_ch3_bucket_lane_idle", "st_noise_ch3_bucket_lane_ring")):
        im = img(k); s.paste(im, (1180 + i * 100, 180), im)
    blocks[-1] = s
    blocks += [title("第 3 段 主街万圣夜：南瓜灯、古斯黑板、玛琳的皮卡"), fit(street().convert("RGB"), 1200)]
    blocks += [title("皮卡 / 南瓜灯单图"), row(["prop_ch3_pickup", "prop_ch3_pickup_loaded", "prop_ch3_pumpkin_a_on", "prop_ch3_pumpkin_b_on", "prop_ch3_pumpkin_c_on", "prop_ch3_pumpkin_a_off"], 150)]
    blocks += [title("第 1～2 段 室内：五金店工具箱和账本、暗房铁盒、后屋主持人椅子"), fit(indoor().convert("RGB"), W)]
    blocks += [row(["st_inspect_hess_toolbox_closed", "st_inspect_hess_toolbox_open", "st_inspect_hardware_ledger", "st_inspect_photo_cabinet_disassembled", "st_chair_backroom_host_empty", "st_inspect_ch3_gus_board_idle"], 150)]
    u = Image.new("RGB", (W, 540), (74, 72, 86))
    u.paste(fit(img("ui_darkroom_trays").convert("RGB"), 690), (10, 10))
    u.paste(fit(img("ui_darkroom_print").convert("RGB"), 560), (715, 10))
    lk = img("ui_lock_toolbox"); lk = lk.resize((round(lk.width * 520 / lk.height), 520), Image.LANCZOS); u.paste(lk, (1280, 10), lk)
    blocks += [title("小冲洗界面（三盘 + 浮出的印样）和工具箱密码锁"), u]
    out = Image.new("RGB", (W, sum(b.height for b in blocks)), (74, 72, 86)); y = 0
    for b in blocks:
        out.paste(b, ((W - b.width) // 2, y)); y += b.height
    out.quantize(256, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG).save(ROOT / "docs/art/ch3_b1_overview.png", optimize=True)
    out.resize((out.width // 3, out.height // 3), Image.LANCZOS).save(ROOT / "art/ch3/work/_ov.png")
    print(out.size)
main()
