"""把分区图（红=碰撞、绿=可走、黄=门/出口）半透明叠到背景上检查构图。

python overlay.py seg <i> <layer>   某一段（缩到 853×480）
python overlay.py full <layer> [path] 整图（默认 public/assets/backgrounds/map_main_street_<layer>.png）
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[3]
WORK = ROOT / "art/pilot_c/work"
STARTS = [0, 683]
SEG_PX = 853
zones = Image.open(WORK / "map_main_street_layout_zones.png").convert("RGB")

if sys.argv[1] == "seg":
    i, layer = int(sys.argv[2]), sys.argv[3]
    p = WORK / f"seg{i}_{layer}_fixed.png"
    p = p if p.exists() else WORK / f"seg{i}_{layer}.png"
    bg = Image.open(p).convert("RGB").resize((SEG_PX, 480), Image.LANCZOS)
    z = zones.crop((STARTS[i], 0, STARTS[i] + SEG_PX, 480))
    out = WORK / f"seg{i}_{layer}_overlay.png"
else:
    layer = sys.argv[2]
    p = Path(sys.argv[3]) if len(sys.argv) > 3 else ROOT / f"public/assets/backgrounds/map_main_street_{layer}.png"
    bg = Image.open(p).convert("RGB")
    z = zones
    out = WORK / f"full_{layer}_overlay.png"

im = Image.blend(bg, z, 0.35)
d = ImageDraw.Draw(im)
for y in range(0, 481, 24):
    d.line([(0, y), (im.width, y)], fill=(255, 255, 255) if y in (144, 168, 192, 288, 312, 336) else (90, 90, 90))
im.save(out)
print(out)
