"""2x2 拼接。python stitch4.py <map> <layer:real|dark> <W> <H> <segw> <seg_h> <pad> <canvas_w> <canvas_h>
读 work/<map>_{TL,TR,BL,BR}_<raw|dark_raw>.png；暗面先用 align_dark 对齐到现实段。"""
import sys, subprocess
import numpy as np
from PIL import Image
n, layer = sys.argv[1], sys.argv[2]
W, H, sw, sh, pad, cw, ch = map(int, sys.argv[3:10])
segs = {}
for s in ("TL", "TR", "BL", "BR"):
    if layer == "real":
        im = Image.open(f"work/{n}_{s}_raw.png").convert("RGB").resize((cw, ch), Image.LANCZOS).crop((0, pad, cw, pad + sh))
        im.save(f"work/{n}_{s}_seg.png")
    else:
        subprocess.run(["python3", "scripts/align_dark.py", f"work/{n}_{s}_raw.png", f"work/{n}_{s}_dark_raw.png", str(cw), str(ch), str(pad), str(sh), f"work/{n}_{s}_dseg.png"], check=True)
        im = Image.open(f"work/{n}_{s}_dseg.png")
    segs[s] = np.asarray(im, float)
ox, oy = W - sw, H - sh   # 右段、下段起点
def ramp(length, a, b):
    x = np.arange(length); return np.clip((x - a) / (b - a), 0, 1)
canvas = np.zeros((H, W, 3))
def band(top, bot, y0):   # 横向拼：左右两段
    L, R = np.zeros((bot.shape[0], W, 3)), np.zeros((bot.shape[0], W, 3))
    return None
rows = {}
for r, (l, rr) in {"T": ("TL", "TR"), "B": ("BL", "BR")}.items():
    a = np.zeros((sh, W, 3)); b = np.zeros((sh, W, 3))
    a[:, :sw] = segs[l]; b[:, ox:] = segs[rr]
    w = ramp(W, ox + 24, sw - 24)[None, :, None]
    rows[r] = a * (1 - w) + b * w
top = np.zeros((H, W, 3)); bot = np.zeros((H, W, 3))
top[:sh] = rows["T"]; bot[oy:] = rows["B"]
w = ramp(H, oy + 24, sh - 24)[:, None, None]
res = top * (1 - w) + bot * w
Image.fromarray(res.astype("uint8")).save(f"work/{n}_{layer}.png")
print("saved", n, layer)
