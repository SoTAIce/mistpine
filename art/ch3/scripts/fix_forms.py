"""调动单特写：模型只扇出了 6 张，剧情是 7 个人。把最左那张的可见条往左下复制一份垫在底下。
python art/ch3/scripts/fix_forms.py  → 就地改 art/ch3/work/cu_transfer_forms.png（原图留 _orig）"""
from pathlib import Path
from PIL import Image, ImageDraw

W = Path(__file__).resolve().parents[1] / "work"
src = W / "cu_transfer_forms_orig.png"
if not src.exists():
    Image.open(W / "cu_transfer_forms.png").save(src)
im = Image.open(src).convert("RGB")
strip = [(192, 356), (301, 327), (453, 916), (428, 949)]   # 最左一张露出来的部分（含描边）
mask = Image.new("L", im.size, 0); ImageDraw.Draw(mask).polygon(strip, fill=255)
dx, dy = -60, 22
moved = Image.new("RGB", im.size); moved.paste(im, (dx, dy))
mm = Image.new("L", im.size, 0); mm.paste(mask, (dx, dy))
out = im.copy()
# 新的一张比上面那张略暗，叠放关系更清楚
out.paste(Image.eval(moved, lambda v: int(v * 0.93)), (0, 0), mm)
out.paste(im, (0, 0), mask)
out.save(W / "cu_transfer_forms.png")
