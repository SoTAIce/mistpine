"""manifest 加骑车条目：spr_<name>_c_ride、spr_<name>_c_dark_ride（spritesheet，帧 128×160，4 行 × 2 列）。
动画 key = spr_<name>_c_ride_<dir> / spr_<name>_c_dark_ride_<dir>（程序按 `${精灵key}_ride_${朝向}` 查找）。"""
import json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[3]
DIRS = ["down", "left", "right", "up"]
p = ROOT / "public/assets/manifest.json"
m = json.loads(p.read_text(encoding="utf-8"))
for name in sys.argv[1:]:
    for base, layer in ((f"spr_{name}_c", "real"), (f"spr_{name}_c_dark", "dark")):
        key = f"{base}_ride"
        e = {"key": key, "type": "spritesheet", "file": f"sprites/{key}.png", "frame_width": 128, "frame_height": 160,
             "frame_count": 8, "columns": 2, "layer": layer,
             "animations": [{"key": f"{base}_ride_{d}", "name": f"ride_{d}", "frames": [i * 2, i * 2 + 1], "frame_rate": 6, "repeat": -1}
                            for i, d in enumerate(DIRS)],
             "origin": [0.5, 1.0], "display": {"w": 32, "h": 40},
             "note": f"{base} 的骑车动作（人 + 自行车一起画，用户画图接口出图）。帧 128×160（display 32×40，和孩子同为 1/4 缩放），4 行 × 2 列：行 = down/left/right/up，列 = 蹬车两帧。侧面整车宽 122 px、车轮触地在帧底，和 obj_bike_c 底边中点对齐后完全盖住它。"
                     + (" 暗面版 ×0.78 压暗。" if layer == "dark" else "")}
        if layer == "dark":
            e["dark_of"] = f"spr_{name}_c_ride"
        m["assets"] = [a for a in m["assets"] if a["key"] != key] + [e]
p.write_text(json.dumps(m, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print("ok", sys.argv[1:])
