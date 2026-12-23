"""拼第二批总览图 docs/art/ch3_b2_overview.png：背景（叠状态图和比例参照角色）+ 小图 + 特写。"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
ROOT = Path(__file__).resolve().parents[3]; sys.path.insert(0, str(ROOT / "art/ch3/scripts"))
from overlay2 import M, P, compose  # noqa
F = ImageFont.truetype("C:/Windows/Fonts/msyh.ttc", 24)
W, BG = 1600, (74, 72, 86)


def title(t):
    s = Image.new("RGB", (W, 44), (24, 22, 28)); ImageDraw.Draw(s).text((16, 8), t, font=F, fill=(240, 232, 210)); return s


def fit(im, w):
    return im.convert("RGB").resize((w, round(im.height * w / im.width)), Image.LANCZOS)


def img(k):
    e = M[k]; im = Image.open(P / e["file"]).convert("RGBA")
    return im.crop((0, 0, e["frame_width"], e["frame_height"])) if "frame_width" in e else im


def row(keys, h, gap=14):
    ims = []
    for k in keys:
        im = img(k)
        if im.height > h:
            im = im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
        ims.append(im)
    s = Image.new("RGB", (W, h + 2 * gap), BG); x = (W - sum(i.width for i in ims) - gap * (len(ims) - 1)) // 2
    assert x >= 0, (keys[0], x)
    for im in ims:
        s.paste(im, (x, gap + h - im.height), im); x += im.width + gap
    return s


def main():
    blocks = [title("第 5 段 红灯隧道：现实层 / 暗面（叠状态图；角色仅作比例参照）"),
              fit(compose("map_station_tunnel", "real"), W), fit(compose("map_station_tunnel", "dark"), W),
              title("第 6 段 档案室（现实层；暗面不可玩，沿用现实层）"), fit(compose("map_station_archive", "real"), W),
              title("第 7 段 水塔池厅：现实层"), fit(compose("map_tower_pool", "real"), W),
              title("水塔池厅：暗面（倒挂的显影池；胶片带、薄膜等本体归第三批状态图）"), fit(compose("map_tower_pool", "dark"), W),
              title("红灯开 / 关、铁桶静止 / 敲响"),
              row(["st_lamp_red_gate_1_on", "st_lamp_red_gate_1_off", "st_lamp_red_gate_pool_on", "st_lamp_red_gate_pool_off",
                   "st_noise_tunnel_barrel_1_idle", "st_noise_tunnel_barrel_1_ring"], 192, 24),
              title("泵房铁门、电子铁闸、读卡门"),
              row(["st_door_pump_key_closed", "st_door_pump_key_open", "st_door_shutter_s1_closed",
                   "st_door_archive_reader_closed", "st_door_archive_reader_open"], 252, 40),
              title("技术员两色、提桶小孩三色（正面第一帧）"),
              row(["spr_npc_technician_a", "spr_npc_technician_b", "spr_ch3_kid_c", "spr_ch3_kid2_c", "spr_ch3_kid3_c"], 176, 80),
              title("六张特写")]
    names = ["tunnel_whiteboard", "trial_record", "fade_index", "transfer_forms", "tape_rack", "red_phone"]
    ims = [fit(img(f"cu_{n}"), 523) for n in names]
    h = ims[0].height
    s = Image.new("RGB", (W, 2 * h + 30), BG)
    for i, im in enumerate(ims):
        s.paste(im, (8 + (i % 3) * 531, 10 + (i // 3) * (h + 10)))
    blocks.append(s)
    out = Image.new("RGB", (W, sum(b.height for b in blocks)), BG); y = 0
    for b in blocks:
        out.paste(b, ((W - b.width) // 2, y)); y += b.height
    out.quantize(256, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG).save(ROOT / "docs/art/ch3_b2_overview.png", optimize=True)
    out.resize((out.width // 2, out.height // 2), Image.LANCZOS).save(ROOT / "art/ch3/work/_ov2.png")
    print(out.size)


main()
