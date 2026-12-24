"""第三批总览图：python art/ch3/scripts/overview_b3.py → docs/art/ch3_b3_overview.png
先跑 overlay3.py（用它的池厅合成图）。"""
import json
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[3]; W = ROOT / "art/ch3/work"; P = ROOT / "public/assets"
M = {a["key"]: a for a in json.loads((P / "manifest.json").read_text(encoding="utf-8"))["assets"]}
WIDTH = 1600
RIB = ["nora", "mark", "roy", "bella", "toby", "ada", "karl"]
ROWS = [
    ("sprites", ["spr_ezra_c_rescued", "spr_marlene_c_carry", "spr_ezra_c_rescued_sit", "st_chair_backroom_host_occupied"]),
    ("membrane", ["st_membrane_pool_thick", "st_membrane_pool_thin", "st_membrane_pool_open", "st_exposure_lamp_pool_covered",
                  "st_exposure_lamp_pool_fired"]),
    ("ribbons", [f"st_ribbon_{n}_{s}" for s in ("tied", "lifting", "released") for n in RIB]),
    ("valve", ["st_valve_wheel_closed", "st_valve_wheel_open", "st_valve_hook_idle", "st_valve_hook_done", "st_valve_motor_on",
               "st_valve_motor_off", "st_valve_echo_point_idle", "st_valve_echo_point_found", "st_exposure_lamp_pool_covered_dark",
               "st_exposure_lamp_pool_fired_dark"]),
    ("misc", ["st_door_pool_service_open", "st_gate_main_street_soda_closed", "st_gate_forest_cabin_dead", "fx_school_darkroom_door_red_off",
              "fx_school_darkroom_door_red_on", "st_pickup_soda_tunnel", "fx_ch3_gray_liquid_front", "fx_ch3_gray_liquid",
              "prop_ch3_forklift", "prop_ch3_oil_drums", "prop_ch3_banner", "fx_ch3_van_headlights"]),
    ("closeups", ["cg_ch3_final_photo", "cu_theo_hand_root", "cu_theo_hand_scar", "cu_hess_ledger", "cu_ezra_close_rule", "cu_hess_badge",
                  "cu_ezra_vol2_map", "cu_iron_box_false_bottom",
                  "card_wednesday_window", "card_daniel_plates", "card_halloween_calendar", "cu_dark_phone_receiver"]),
]


def load(k):
    e = M[k]
    f = e["file"].replace(".webp", ".png")
    im = Image.open(P / f).convert("RGBA")
    if e["layer"] == "ui":
        im.thumbnail((388, 260))
    elif k.startswith("fx_ch3_gray"):
        im = im.crop((0, 0, e["frame_width"], e["frame_height"]))
    return im


def main():
    blocks = []
    for _, keys in ROWS:
        x, y, h, placed = 8, 8, 0, []
        for k in keys:
            im = load(k)
            if x + im.width > WIDTH - 8:
                x, y, h = 8, y + h + 24, 0
            placed.append((k, im, x, y))
            x, h = x + max(im.width, 6 * len(k)) + 14, max(h, im.height)
        c = Image.new("RGBA", (WIDTH, y + h + 24), (74, 78, 88, 255))
        d = ImageDraw.Draw(c)
        for k, im, px, py in placed:
            c.alpha_composite(im, (px, py))
            if len(keys) < 15 or k.endswith("tied"):
                d.text((px, py + im.height + 4), k, fill=(240, 240, 232, 255))
        blocks.append(c)
    chk = [Image.open(W / f"chk3_dark_{s}.png").convert("RGBA").resize((528, 429), Image.LANCZOS) for s in "abc"]
    c = Image.new("RGBA", (WIDTH, 445), (30, 30, 36, 255))
    for i, im in enumerate(chk):
        c.alpha_composite(im, (4 + i * 532, 8))
    blocks.append(c)
    o = Image.new("RGBA", (WIDTH, sum(b.height + 6 for b in blocks)), (20, 20, 24, 255))
    y = 0
    for b in blocks:
        o.alpha_composite(b, (0, y)); y += b.height + 6
    o.convert("RGB").quantize(256, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG).save(ROOT / "docs/art/ch3_b3_overview.png", optimize=True)
    print(o.size)


if __name__ == "__main__":
    main()
