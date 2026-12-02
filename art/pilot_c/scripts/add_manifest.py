"""把试点 C 的资源追加到 public/assets/manifest.json 末尾（已存在同 key 就替换该条，不动其他条目）。

注意：art/scripts/build_all.py 会整个重写 manifest，重跑它之后要再运行一次本脚本。
python add_manifest.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
MAN = ROOT / "public/assets/manifest.json"
DIRS = ["down", "left", "right", "up"]
KIDS = ["theo", "joan", "felix", "ezra", "wren"]
NOTE_KID = ("风格 C 试点（img-gen 出图）。每方向只有站立 1 帧 + 行走 4 帧：帧号 = 方向行 × 5 + 列，行顺序 down/left/right/up。"
            "run / sneak 复用行走帧（只改帧率），interact / mark / photo 暂用站立帧。")


def bg(layer):
    return {"key": f"bg_map_main_street_{layer}", "type": "image",
            "file": f"backgrounds/map_main_street_{layer}.png", "width": 1536, "height": 480, "layer": layer,
            **({"dark_of": "bg_map_main_street_real"} if layer == "dark" else {}),
            "note": "主街整图背景（GDD §11 #54），尺寸 = 64×20 格 × 24。左上角对齐地图原点。门板、灯光、红光点、可拾取物不在图里，另用精灵叠加。"}


def kid_anims(key):
    a = []
    for r, d in enumerate(DIRS):
        st, walk = r * 5, [r * 5 + i for i in range(1, 5)]
        a += [
            {"name": f"idle_{d}", "frames": [st], "frame_rate": 2, "repeat": -1},
            {"name": f"walk_{d}", "frames": walk, "frame_rate": 8, "repeat": -1},
            {"name": f"run_{d}", "frames": walk, "frame_rate": 12, "repeat": -1},
            {"name": f"sneak_{d}", "frames": walk, "frame_rate": 5, "repeat": -1},
            {"name": f"interact_{d}", "frames": [st], "frame_rate": 8, "repeat": 0},
        ]
    a += [{"name": "mark_down", "frames": [0], "frame_rate": 6, "repeat": 0},
          {"name": "photo_down", "frames": [0], "frame_rate": 6, "repeat": 0}]
    return [{"key": f"{key}_{x['name']}", **x} for x in a]


def ai_anims(key):
    a = []
    for r, d in enumerate(DIRS):
        st, walk = r * 5, [r * 5 + i for i in range(1, 5)]
        a += [
            {"name": f"wander_{d}", "frames": walk, "frame_rate": 5, "repeat": -1},
            {"name": f"chase_{d}", "frames": walk, "frame_rate": 10, "repeat": -1},
            {"name": f"listen_{d}", "frames": [st], "frame_rate": 2, "repeat": -1},
            {"name": f"focus_{d}", "frames": [st], "frame_rate": 8, "repeat": 0},
            {"name": f"recoil_{d}", "frames": [st], "frame_rate": 8, "repeat": 0},
            {"name": f"stun_{d}", "frames": [st], "frame_rate": 12, "repeat": -1},
        ]
    return [{"key": f"{key}_{x['name']}", **x} for x in a]


def sheet(key, file, fw, fh, layer, anims, body, note, dark_of=None):
    e = {"key": key, "type": "spritesheet", "file": file, "frame_width": fw, "frame_height": fh,
         "frame_count": 20, "columns": 5, "layer": layer, "animations": anims, "source": "concept",
         "origin": [0.5, 1.0], "body": body, "note": note}
    if dark_of:
        e["dark_of"] = dark_of
    return e


def entries():
    out = [bg("real"), bg("dark")]
    for n in KIDS:
        k = f"spr_{n}_c"
        body = {"x": 10, "y": 45, "w": 16, "h": 8}
        out.append(sheet(k, f"sprites/{k}.png", 36, 54, "real", kid_anims(k), body, NOTE_KID))
        out.append(sheet(k + "_dark", f"sprites/{k}_dark.png", 36, 54, "dark", kid_anims(k + "_dark"), body,
                         NOTE_KID + "暗面版：保持原色，整体压暗。", dark_of=k))
    k = "spr_afterimage_c"
    out.append(sheet(k, f"sprites/{k}.png", 48, 72, "dark", ai_anims(k), {"x": 13, "y": 58, "w": 22, "h": 12},
                     "叠影，风格 C 试点，只有暗面层。帧布局同孩子（4 行 × 5 列）；listen/focus/recoil/stun 暂用站立帧。"))
    return out


if __name__ == "__main__":
    m = json.loads(MAN.read_text(encoding="utf-8"))
    new = entries()
    keys = {e["key"] for e in new}
    m["assets"] = [a for a in m["assets"] if a["key"] not in keys] + new
    MAN.write_text(json.dumps(m, ensure_ascii=False, indent=1), encoding="utf-8")
    print(len(new), "entries")
