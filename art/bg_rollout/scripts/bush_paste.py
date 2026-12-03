"""北岭外围灌木：先把生成图整块贴回（抹掉四个方块），再把灌木本体椭圆羽化后下移 dy 贴到碰撞 2×2 上。
python bush_paste.py <full_in> <full_out> <orig_sq> <gen> <sq_x0> <sq_y0> <bush_cx> <bush_cy> <rx> <ry> <dy> [scale]"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
fi, fo, oq, gq = sys.argv[1:5]
x0, y0, cx, cy, rx, ry, dy = map(int, sys.argv[5:12])
sc = float(sys.argv[12]) if len(sys.argv) > 12 else 1.0
O = Image.open(oq).convert("RGB"); G = Image.open(gq).convert("RGB").resize(O.size, Image.LANCZOS)
o, g = np.asarray(O, float), np.asarray(G, float)
# 1) 整块：覆盖四个方块和灌木区域
m = Image.new("L", O.size, 0); ImageDraw.Draw(m).rectangle([150, 90, 360, 345], fill=255)
m = np.asarray(m.filter(ImageFilter.GaussianBlur(18)), float)[..., None] / 255
base = o * (1 - m) + g * m
# 2) 灌木本体：椭圆羽化，缩放后下移
bush = G.crop((cx - rx - 20, cy - ry - 20, cx + rx + 20, cy + ry + 20))
bm = Image.new("L", bush.size, 0); ImageDraw.Draw(bm).ellipse([20, 20, 20 + 2 * rx, 20 + 2 * ry], fill=255)
bm = bm.filter(ImageFilter.GaussianBlur(8))
if sc != 1.0:
    s = (round(bush.width * sc), round(bush.height * sc))
    bush, bm = bush.resize(s, Image.LANCZOS), bm.resize(s, Image.LANCZOS)
B = Image.fromarray(base.clip(0, 255).astype("uint8"))
B.paste(bush, (cx - bush.width // 2, cy + dy - bush.height // 2), bm)
F = Image.open(fi).convert("RGB"); F.paste(B, (x0, y0)); F.save(fo); print("saved", fo)
