"""把 mock 贴到 4:3 画布（W 宽，上下补暗边）。python mock43.py <name> <pad_top>"""
import sys
from PIL import Image
n, pad = sys.argv[1], int(sys.argv[2])
im = Image.open(f"work/{n}_mock.png"); W, H = im.size
c = Image.new("RGB", (W, W * 3 // 4), (38, 32, 36)); c.paste(im, (0, pad)); c.save(f"work/{n}_mock43.png")
