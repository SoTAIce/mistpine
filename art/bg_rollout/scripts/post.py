"""把 4:3 画布上的生成图裁回地图尺寸。
python post.py <raw> <out> <W> <H> <pad_top> [ref_raw]
画布宽 = W，高 = W*3/4；地图贴在画布 pad_top 处。给 ref_raw（现实层原图）时，
先按"非黑区域包围盒"把本图对齐到 ref（平移+缩放），消除暗面层相对现实层的漂移。"""
import sys
import numpy as np
from PIL import Image


def bbox(im, thr=22):
    a = np.asarray(im.convert("L")) > thr
    ys, xs = np.where(a)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


raw, out, W, H, pad = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])
im = Image.open(raw).convert("RGB")
if len(sys.argv) > 6:
    ref = Image.open(sys.argv[6]).convert("RGB").resize(im.size)
    a, b = bbox(im), bbox(ref)
    sx, sy = (b[2] - b[0]) / (a[2] - a[0]), (b[3] - b[1]) / (a[3] - a[1])
    print("align", a, b, round(sx, 4), round(sy, 4))
    # 输出像素(x,y) <- 输入 (x - tx)/sx
    tx, ty = b[0] - a[0] * sx, b[1] - a[1] * sy
    im = im.transform(im.size, Image.AFFINE, (1 / sx, 0, -tx / sx, 0, 1 / sy, -ty / sy), Image.BICUBIC)
k = W / im.width
im = im.resize((W, round(im.height * k)), Image.LANCZOS)
im.crop((0, pad, W, pad + H)).save(out)
print(out, im.size)
