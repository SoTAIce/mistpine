"""把局部重绘贴回整图。python patch.py <full> <crop_x0> <crop_y0> <orig_crop> <gen> <out> <rects: x0,y0,x1,y1;...> [feather]"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
full, cx, cy, oc, gp, out, rects = sys.argv[1:8]
F = int(sys.argv[8]) if len(sys.argv) > 8 else 24
cx, cy = int(cx), int(cy)
O = Image.open(oc).convert("RGB")
Gi = Image.open(gp).convert("RGB").resize(O.size, Image.LANCZOS)
def edge(im):
    g = np.asarray(im.convert("L"), float)
    e = np.abs(np.diff(g, axis=1))[:-1] + np.abs(np.diff(g, axis=0))[:, :-1]
    return (e - e.mean()) / (e.std() + 1e-6)
eo, eg = edge(O), edge(Gi)
m = 12; best = None
for dy in range(-m, m + 1):
    for dx in range(-m, m + 1):
        a = eo[m:-m, m:-m]; b = eg[m + dy:eo.shape[0] - m + dy, m + dx:eo.shape[1] - m + dx]
        s = (a * b).mean()
        if best is None or s > best[0]: best = (s, dx, dy)
_, dx, dy = best
print("shift", dx, dy, round(best[0], 3))
G = Image.new("RGB", O.size); G.paste(O); G.paste(Gi, (-dx, -dy))
# 颜色匹配：在掩码外环上算均值差
mask = Image.new("L", O.size, 0); d = ImageDraw.Draw(mask)
for r in rects.split(";"):
    d.rectangle([int(v) for v in r.split(",")], fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(F))
ma = np.asarray(mask, float)[..., None] / 255
o, g = np.asarray(O, float), np.asarray(G, float)
ring = (ma[..., 0] > 0.05) & (ma[..., 0] < 0.6)
g = g + (o[ring].mean(0) - g[ring].mean(0))
res = o * (1 - ma) + g * ma
Fi = Image.open(full).convert("RGB")
Fi.paste(Image.fromarray(np.clip(res, 0, 255).astype("uint8")), (cx, cy))
Fi.save(out)
print("saved", out)
