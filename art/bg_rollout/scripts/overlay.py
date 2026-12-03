"""叠加检查：把 zones 半透明叠在背景上。python overlay.py <bg> <zones> <out> [缩放]"""
import sys
from PIL import Image
bg, z, out = sys.argv[1:4]
s = float(sys.argv[4]) if len(sys.argv) > 4 else 0.5
a = Image.open(bg).convert("RGB"); b = Image.open(z).convert("RGB").resize(a.size)
Image.blend(a, b, 0.45).resize((int(a.width * s), int(a.height * s))).save(out)
