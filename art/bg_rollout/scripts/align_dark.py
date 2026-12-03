"""暗面段对齐到现实段（互相关估计平移），并把暗面整体略提亮。
python align_dark.py <real_raw> <dark_raw> <canvas_w> <canvas_h> <pad_top> <seg_h> <out_seg>"""
import sys
import numpy as np
from PIL import Image, ImageFilter
rr, dr, cw, ch, pad, sh, out = sys.argv[1:8]
cw, ch, pad, sh = int(cw), int(ch), int(pad), int(sh)
def load(p): return Image.open(p).convert("RGB").resize((cw, ch), Image.LANCZOS)
R, D = load(rr), load(dr)
def edge(im):
    g = np.asarray(im.convert("L").resize((cw // 4, ch // 4)), float)
    gx = np.abs(np.diff(g, axis=1))[:-1]; gy = np.abs(np.diff(g, axis=0))[:, :-1]
    e = gx + gy; return (e - e.mean()) / (e.std() + 1e-6)
er, ed = edge(R), edge(D)
best = None
m = 12
for dy in range(-m, m + 1):
    for dx in range(-m, m + 1):
        a = er[m:-m, m:-m]; b = ed[m + dy:er.shape[0] - m + dy, m + dx:er.shape[1] - m + dx]
        s = (a * b).mean()
        if best is None or s > best[0]: best = (s, dx, dy)
_, dx, dy = best
print("shift (px, full)", dx * 4, dy * 4, "score", round(best[0], 3))
# D[y+dy, x+dx] 对应 R[y, x]：把 D 平移 (-dx,-dy)*4
S = Image.new("RGB", (cw, ch), (0, 0, 0)); S.paste(D, (-dx * 4, -dy * 4))
a = np.asarray(S, float) / 255
a = np.clip(a ** 0.82 * 1.08, 0, 1)   # 提亮一点，让家具有隐约轮廓
Image.fromarray((a * 255).astype("uint8")).crop((0, pad, cw, pad + sh)).save(out)
