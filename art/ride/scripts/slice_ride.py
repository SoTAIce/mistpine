"""切骑车表：work/<name>_ride_sheet.png（2 行 × 4 列：列 = down/left/right/up，行 = 蹬车两帧）
→ public/assets/sprites/spr_<name>_c_ride.png（帧 FW×FH，4 行 × 2 列：行 = down/left/right/up，列 = 两帧）和 _c_dark_ride（×0.78）。
统一缩放：侧面整车（含人）宽 = 122 px，和 obj_bike_c 侧面车宽一致；底边中点对齐（车轮触地在帧底 y=FH-1）。"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "art/pilot_c/scripts"))
from slice_chars import figures, shrink  # noqa: E402
FW, FH = 128, 176
name = sys.argv[1]; tag = sys.argv[2] if len(sys.argv) > 2 else ""
grid = figures(ROOT / f"art/ride/work/{name}_ride_sheet{tag}.png")
assert len(grid) == 2 and all(len(r) == 4 for r in grid), [len(r) for r in grid]
FIX = {"felix": "mirror_right"}   # 费利克斯朝左一列脸朝右，用朝右一列翻转
if FIX.get(name) == "mirror_right":
    for r in (0, 1): grid[r][1] = grid[r][2].transpose(Image.FLIP_LEFT_RIGHT)
side_w = np.mean([grid[r][c].width for r in (0, 1) for c in (1, 2)])
k = 122 / side_w
sheet = Image.new("RGBA", (FW * 2, FH * 4), (0, 0, 0, 0))
mx = 0
for col in range(2):          # 蹬车帧
    for d in range(4):        # 方向
        s = shrink(grid[col][d], k)
        mx = max(mx, s.height)
        if s.height > FH - 1 or s.width > FW:
            kk = min((FH - 1) / s.height, FW / s.width); s = shrink(grid[col][d], k * kk)
        sheet.alpha_composite(s, (col * FW + (FW - s.width) // 2, d * FH + FH - 1 - s.height))
out = ROOT / "public/assets/sprites"
sheet.save(out / f"spr_{name}_c_ride.png")
a = np.asarray(sheet).astype(np.float32); a[..., :3] *= 0.78
Image.fromarray(a.astype(np.uint8), "RGBA").save(out / f"spr_{name}_c_dark_ride.png")
# 自查图：每向两帧 + 与 obj_bike_c 叠放（底边中点对齐）+ 站立的孩子作比例
bike = Image.open(out / "obj_bike_c.png"); kid = Image.open(out / f"spr_{name}_c.png")
chk = Image.new("RGBA", (FW * 4 * 2 + 96, FH * 2), (90, 90, 96, 255))
for d in range(4):
    for col in range(2):
        chk.alpha_composite(sheet.crop((col * FW, d * FH, col * FW + FW, d * FH + FH)), ((d * 2 + col) * FW, 0))
    ov = Image.new("RGBA", (FW, FH), (0, 0, 0, 0))
    ov.alpha_composite(bike.crop((d * 128, 0, d * 128 + 128, 96)), (0, FH - 96))
    ov.alpha_composite(sheet.crop((0, d * FH, FW, d * FH + FH)))
    chk.alpha_composite(ov, (d * 2 * FW, FH))
chk.alpha_composite(kid.crop((0, 0, 96, 144)), (FW * 8, FH * 2 - 144))
chk.resize((chk.width * 3 // 2, chk.height * 3 // 2), Image.NEAREST).convert("RGB").save(ROOT / f"art/ride/work/{name}_ride_check.png")
print(name, "k=%.3f" % k, "max h", mx)
