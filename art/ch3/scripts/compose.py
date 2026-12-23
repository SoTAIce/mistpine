"""按 manifest 的 origin / bg_px 把第一批场景物件贴到背景上（自查和总览图用）。
python compose.py outskirts|street  <输出.png> [缩放]"""
import json, sys
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parents[3]; P = ROOT / "public/assets"; T = 64
M = {e["key"]: e for e in json.loads((P / "manifest.json").read_text(encoding="utf-8"))["assets"]}
def img(k):
    return Image.open(P / M[k]["file"].replace(".webp", ".png")).convert("RGBA")
def put(c, k, px=None):
    e = M[k]; im = img(k); ox, oy = e.get("origin", [0.5, 1]); x, y = px or e["bg_px"]
    c.alpha_composite(im, (round(x - ox * im.width), round(y - oy * im.height)))
def actor(c, k, tx, ty, frame=0):
    w, h = M[k]["frame_width"], M[k]["frame_height"]
    im = img(k).crop((frame % 5 * w, frame // 5 * h, frame % 5 * w + w, frame // 5 * h + h))
    c.alpha_composite(im, (int((tx + 0.5) * T - w / 2), int((ty + 1) * T - h)))
def outskirts(gate="open", pump="closed"):
    c = Image.open(P / "backgrounds/map_northridge_outskirts_real.webp").convert("RGBA")
    for k in (f"st_gate_ch3_east_{gate}", f"st_device_pry_pump_house_{pump}", "prop_ch3_drain_open"):
        put(c, k)
    # 按底边从北到南画
    items = [("p", "st_searchlight_ch3_yard_on", 5.0 * T), ("p", "prop_ch3_container_row_back", 13 * T),
             ("p", "prop_ch3_container_west", 15 * T), ("p", "prop_ch3_container_a", 15 * T), ("p", "prop_ch3_container_b", 15 * T),
             ("p", "prop_ch3_container_c", 15 * T), ("p", "prop_ch3_truck_box", 11 * T), ("p", "prop_ch3_crates_a", 10 * T),
             ("p", "st_noise_ch3_bucket_field_idle", 7 * T), ("p", "st_noise_ch3_bucket_lane_idle", 17 * T)]
    for at, y in (((24, 3), 4), ((29, 11), 12)):
        items.append(("p@", ("prop_ch3_crates_a", ((at[0] + 1) * T, y * T)), y * T))
    for k, tx, ty, f in (("spr_npc_guard_grey", 23, 16, 5), ("spr_npc_guard_security", 26, 7, 0), ("spr_npc_lydia_chen_c", 38, 15, 5),
                         ("spr_npc_van_driver", 38, 17, 0), ("spr_marlene_c", 32, 6, 15), ("spr_theo_c", 24, 14, 0)):
        if k in M: items.append(("a", (k, tx, ty, f), (ty + 1) * T))
    for kind, v, y in sorted(items, key=lambda i: i[2]):
        if kind == "p": put(c, v)
        elif kind == "p@": put(c, v[0], v[1])
        else: actor(c, *v)
    return c
def street():
    c = Image.open(P / "backgrounds/map_main_street_real.webp").convert("RGBA").crop((0, 0, 24 * T, 20 * T))
    for i, n in enumerate("abc"):
        put(c, f"prop_ch3_pumpkin_{n}_on", ((7 + i * 7) * T, 6 * T + 36))
    put(c, "st_inspect_ch3_gus_board_idle")
    put(c, "prop_ch3_pickup_loaded")
    for k, tx, ty, f in (("spr_npc_gus_albright_c", 7, 8, 0), ("spr_theo_c", 11, 12, 10)):
        if k in M: actor(c, k, tx, ty, f)
    return c
def indoor():
    """四个室内：五金店、暗房、后屋，各裁一块拼起来。"""
    def bg(n): return Image.open(P / f"backgrounds/map_{n}_real.webp").convert("RGBA")
    hw = bg("hardware_store"); put(hw, "st_inspect_hess_toolbox_closed"); put(hw, "st_inspect_hardware_ledger")
    put(hw, "st_inspect_hess_toolbox_open", (6 * T + 32, 9 * T))
    dr = bg("photo_darkroom"); put(dr, "st_inspect_photo_cabinet_disassembled")
    br = bg("backroom"); put(br, "st_chair_backroom_host_empty")
    for c, k, tx, ty in ((hw, "spr_theo_c", 4, 8), (br, "spr_theo_c", 10, 8), (dr, "spr_theo_c", 9, 4)):
        actor(c, k, tx, ty, 0)
    out = Image.new("RGBA", (1280 + 768, 768 + 40), (0, 0, 0, 255))
    out.paste(hw, (0, 0)); out.paste(br.crop((384, 256, 896, 640)), (1280, 420)); out.paste(dr.crop((0, 0, 768, 420)), (1280, 0))
    return out

if __name__ == "__main__":
    c = {"outskirts": outskirts, "street": street, "indoor": indoor}[sys.argv[1]]()
    k = float(sys.argv[3]) if len(sys.argv) > 3 else 1
    c.resize((int(c.width * k), int(c.height * k)), Image.LANCZOS).convert("RGB").save(sys.argv[2])
