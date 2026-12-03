"""切自行车：work/bike_sheet.png（一行 4 辆：正面、朝右侧面、背面、朝左侧面）
→ public/assets/sprites/obj_bike_c.png（4 帧 128×96：down/left/right/up）和 _dark（×0.78 压暗，同孩子 _dark）。
统一缩放：侧面车宽 = 122 px；底边中点对齐（车轮触地在帧底 y=95）。"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "art/pilot_c/scripts"))
from slice_chars import figures, shrink  # noqa: E402
FW, FH = 128, 96
grid = figures(ROOT / "art/bike/work/bike_sheet.png")
row = grid[0]
assert len(grid) == 1 and len(row) == 4, [len(r) for r in grid]
front, side_r, rear, side_l = row
order = [front, side_l, side_r, rear]  # down, left, right, up
k = 122 / side_r.width
sheet = Image.new("RGBA", (FW * 4, FH), (0, 0, 0, 0))
for i, im in enumerate(order):
    s = shrink(im, k)
    x = (FW - s.width) // 2
    sheet.alpha_composite(s, (i * FW + x, FH - 1 - s.height))
out = ROOT / "public/assets/sprites"
sheet.save(out / "obj_bike_c.png")
d = np.asarray(sheet).astype(np.float32); d[..., :3] *= 0.78
Image.fromarray(d.astype(np.uint8), "RGBA").save(out / "obj_bike_c_dark.png")
big = sheet.resize((sheet.width * 3, sheet.height * 3), Image.NEAREST)
bg = Image.new("RGBA", big.size, (90, 90, 96, 255)); bg.alpha_composite(big)
for i in range(1, 4):
    for y in range(0, big.height, 6): bg.putpixel((i * FW * 3, y), (255, 255, 0, 255))
bg.convert("RGB").save(ROOT / "art/bike/work/bike_check.png")
print("k=%.3f" % k, [im.size for im in order])
