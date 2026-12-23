"""背景自查：python art/ch3/scripts/overlay2.py <地图> <real|dark> [--blocks] → art/ch3/work/chk_<地图>_<层>.png
把状态图 / 精灵按 manifest 锚点贴到背景上；--blocks 再叠 40% 的关卡色块图。缩到宽 1400。"""
import json, sys
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parents[3]; W = ROOT / "art/ch3/work"; P = ROOT / "public/assets"
M = {a["key"]: a for a in json.loads((P / "manifest.json").read_text(encoding="utf-8"))["assets"]}
STATES = {
    "map_station_tunnel": ["st_door_pump_key_closed", "st_door_shutter_s1_closed", "st_door_shutter_s2_closed", "st_door_archive_reader_closed",
                           "st_lamp_red_gate_1_off", "st_lamp_red_gate_2_off", "st_lamp_red_gate_3_off",
                           "st_noise_tunnel_barrel_1_idle", "st_noise_tunnel_barrel_2_idle", "st_noise_tunnel_barrel_3_ring"],
    "map_station_archive": ["st_door_archive_to_pool_closed"],
    "map_tower_pool": ["st_lamp_red_gate_pool_on", "st_door_pool_west_closed", "st_door_pool_service_closed"],
}
PEOPLE = {("map_tower_pool", "real"): [("spr_npc_technician_a", 19, 3), ("spr_npc_dr_fenn_c", 24, 3), ("spr_npc_technician_b", 29, 3),
                                       ("spr_theo_c", 24, 10), ("spr_wren_c", 26, 9)],
          ("map_station_tunnel", "real"): [("spr_theo_c", 39, 9), ("spr_npc_guard_security", 35, 9)]}


def compose(mid, layer):
    bg = Image.open(P / f"backgrounds/{mid}_{layer}.png").convert("RGBA")
    for k in STATES[mid]:
        if layer == "dark" and ("shutter" in k or "door_pool" in k):   # 只属于现实层的物件
            continue
        e = M[k]; im = Image.open(P / e["file"]).convert("RGBA")
        ox, oy = e["origin"]
        bg.alpha_composite(im, (round(e["bg_px"][0] - ox * im.width), round(e["bg_px"][1] - oy * im.height)))
    for k, x, y in PEOPLE.get((mid, layer), []):
        e = M[k]; im = Image.open(P / e["file"]).convert("RGBA").crop((0, 0, e["frame_width"], e["frame_height"]))
        im = im.resize((e["display"]["w"] * 4, e["display"]["h"] * 4), Image.LANCZOS)
        bg.alpha_composite(im, (int((x + 0.5) * 64 - im.width / 2), (y + 1) * 64 - im.height))
    return bg


if __name__ == "__main__":
    mid, layer = sys.argv[1], sys.argv[2]
    bg = compose(mid, layer)
    if "--blocks" in sys.argv:
        lp = W / f"layout/{mid}_{layer}.png"
        gw, gh = bg.width // 64, bg.height // 64
        b = Image.open(lp).convert("RGBA").crop((28, 28, 28 + 24 * gw, 28 + 24 * gh)).resize(bg.size, Image.NEAREST)
        bg = Image.blend(bg, b, 0.4)
    k = min(1, 1400 / bg.width)
    bg.resize((round(bg.width * k), round(bg.height * k)), Image.LANCZOS).convert("RGB").save(W / f"chk_{mid}_{layer}.png")
