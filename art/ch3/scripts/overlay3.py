"""第三批合成自查：按 manifest 锚点把状态图 / 精灵贴到背景上（格坐标照 ch3_levels.md §3.4）。
python art/ch3/scripts/overlay3.py → art/ch3/work/chk3_*.png（不入库）"""
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]; W = ROOT / "art/ch3/work"; P = ROOT / "public/assets"
M = {a["key"]: a for a in json.loads((P / "manifest.json").read_text(encoding="utf-8"))["assets"]}
NAMES = ["nora", "mark", "roy", "bella", "toby", "ada", "karl"]


def put(bg, key, at=None):
    e = M[key]
    im = Image.open(P / e["file"]).convert("RGBA")
    if e["type"] == "spritesheet":
        im = im.crop((0, 0, e["frame_width"], e["frame_height"]))
        im = im.resize((e["display"]["w"] * 4, e["display"]["h"] * 4), Image.LANCZOS)
    ox, oy = e.get("origin", [0.5, 1])
    x, y = at or e["bg_px"]
    bg.alpha_composite(im, (round(x - ox * im.width), round(y - oy * im.height)))


def who(key, tx, ty):
    return (key, ((tx + 0.5) * 64, (ty + 1) * 64))


def pool(layer, items, name, box=None, width=1400):
    bg = Image.open(P / f"backgrounds/map_tower_pool_{layer}.png").convert("RGBA")
    # 按脚底 y 排序，和游戏里的遮挡一致；胶片带按清单建议画在人下面
    def foot(it):
        k, at = (it, None) if isinstance(it, str) else it
        if k.startswith("st_valve_hook"):  # 钩头要压在阀轮上面
            return M["st_valve_wheel_closed"]["bg_px"][1] + 1
        return -1 if k.startswith(("st_ribbon", "st_valve_echo", "st_exposure_lamp")) else (at or M[k]["bg_px"])[1]

    for it in sorted(items, key=foot):
        put(bg, *((it,) if isinstance(it, str) else it))
    if box:
        bg = bg.crop(tuple(v * 64 for v in box))
    k = min(1, width / bg.width)
    bg.resize((round(bg.width * k), round(bg.height * k)), Image.LANCZOS).convert("RGB").save(W / f"chk3_{name}.png")


def dark(stage):
    mem = {"a": "thick", "b": "thin", "c": "open"}[stage]
    valve = "closed" if stage == "a" else "open"
    rib = ["tied"] * 7 if stage == "a" else ["tied", "lifting", "released", "tied", "lifting", "released", "tied"] if stage == "b" else ["released"] * 7
    items = [f"st_exposure_lamp_pool_{'covered' if stage == 'a' else 'fired'}_dark", f"st_membrane_pool_{mem}",
             f"st_valve_echo_point_{'idle' if stage == 'a' else 'found'}", f"st_valve_wheel_{valve}",
             f"st_valve_hook_{'idle' if stage == 'a' else 'done'}", f"st_valve_motor_{'on' if stage == 'a' else 'off'}"]
    items += [f"st_ribbon_{n}_{s}" for n, s in zip(NAMES, rib)]
    who_ = [who("spr_wren_c_dark", 19, 17), who("spr_marlene_c", 21, 17), who("spr_june_c_dark", 17, 17), who("spr_felix_c_dark", 23, 17)]
    if stage == "c":
        who_.insert(0, who("spr_ezra_c_rescued_dark", 20, 13))
        who_.append(who("spr_ezra_c_rescued_sit_dark", 25, 17))
    return items + who_


if __name__ == "__main__":
    W.mkdir(exist_ok=True)
    for s in "abc":
        pool("dark", dark(s), f"dark_{s}", box=(14, 8, 30, 21), width=1024)
    pool("real", ["st_exposure_lamp_pool_covered", "st_door_pool_service_closed", who("spr_theo_c", 24, 10), who("spr_marlene_c_carry", 13, 22),
                  who("spr_june_c", 15, 21), who("spr_ezra_c_rescued_sit", 17, 22)], "real_a", width=1536)
    pool("real", ["st_exposure_lamp_pool_fired", "st_door_pool_service_open", who("spr_marlene_c_carry", 42, 16), who("spr_theo_c", 45, 16)], "real_b", width=1536)
