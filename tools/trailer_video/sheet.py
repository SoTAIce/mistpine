"""python sheet.py <dir> <out.jpg> [n=6]：均匀抽 n 帧拼成 3 列缩略图"""
import os, sys
from PIL import Image
d, out = sys.argv[1], sys.argv[2]
n = int(sys.argv[3]) if len(sys.argv) > 3 else 6
fs = sorted(f for f in os.listdir(d) if f.endswith('.jpg'))
pick = [fs[round(i * (len(fs) - 1) / max(1, n - 1))] for i in range(n)]
W, H = 640, 360
cols = 3; rows = (n + cols - 1) // cols
sheet = Image.new('RGB', (W * cols, H * rows))
for i, f in enumerate(pick):
    im = Image.open(os.path.join(d, f)).resize((W, H))
    sheet.paste(im, ((i % cols) * W, (i // cols) * H))
sheet.save(out, quality=80)
print(pick)
