"""高清段叠加检查：python ov_hd.py <i> [layer]，输出 work/hd/ov<i>.png（缩到一半，左原图右叠加）。"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw
import bg_hd as B
i = int(sys.argv[1]); layer = sys.argv[2] if len(sys.argv) > 2 else "real"
p = B.HDW / f"seg{i}_{layer}_fixed.png"
p = p if p.exists() else B.HDW / f"seg{i}_{layer}.png"
seg = Image.open(p).convert("RGB").resize((B.SEG, B.H), Image.LANCZOS)
z = Image.open(B.WORK / "map_main_street_layout_zones_hd.png").convert("RGB").crop((B.STARTS[i], 0, B.STARTS[i] + B.SEG, B.H))
ov = Image.blend(seg, z, 0.35)
d = ImageDraw.Draw(ov)
for y in range(0, B.H + 1, 64):
    d.line([(0, y), (B.SEG, y)], fill=(255, 255, 255) if y in (384, 512, 768, 896) else (80, 80, 80))
for x in range(0, B.SEG, 64):
    gx = B.STARTS[i] + x
    if gx % 64 == 0:
        d.line([(x - (B.STARTS[i] % 64), 0), (x - (B.STARTS[i] % 64), 12)], fill=(255, 255, 0))
c = Image.new("RGB", (B.SEG * 2, B.H)); c.paste(seg, (0, 0)); c.paste(ov, (B.SEG, 0))
c.resize((B.SEG, B.H // 2)).save(B.HDW / f"ov{i}.png")
