"""把成品装进 public/assets/backgrounds 并追加 manifest 条目。python install.py <map 如 backroom>"""
import json, shutil, sys
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parents[3]
n = sys.argv[1]
mid = f"map_{n}"
m = json.loads((ROOT / f"src/data/maps/ch1/{mid}.json").read_text(encoding="utf-8"))
W, H = m["width"] * 64, m["height"] * 64
man_p = ROOT / "public/assets/manifest.json"
man = json.loads(man_p.read_text(encoding="utf-8"))
note = (f"{mid} 整图背景（GDD §11 #54），素材每格 64 像素（{m['width']}×{m['height']} 格 → {W}×{H}），在世界里按 display 显示"
        f"（= 格数 × 16）。左上角对齐地图原点。门板、灯光、红光点、可拾取物不在图里，另用精灵叠加。")
for layer in ("real", "dark"):
    src = ROOT / f"art/bg_rollout/work/{n}_{layer}.png"
    im = Image.open(src); assert im.size == (W, H), (im.size, W, H)
    dst = ROOT / f"public/assets/backgrounds/{mid}_{layer}.png"
    im.save(dst, optimize=True)
    key = f"bg_{mid}_{layer}"
    man["assets"] = [a for a in man["assets"] if a.get("key") != key]
    e = {"key": key, "type": "image", "file": f"backgrounds/{mid}_{layer}.png", "width": W, "height": H, "layer": layer,
         "display": {"w": m["width"] * 16, "h": m["height"] * 16}}
    if layer == "dark":
        e["dark_of"] = f"bg_{mid}_real"
    e["note"] = note
    man["assets"].append(e)
man_p.write_text(json.dumps(man, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print("installed", mid, W, H)
