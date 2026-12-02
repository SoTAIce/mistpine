"""高清段的水平 / 竖直分段线性变形，让建筑、门、空隙落到碰撞层要求的位置。

锚点用地图全局坐标（每格 64 像素），在 ov_hd.py 的叠加图上量。src = 生成图里的位置，dst = 碰撞层要求的位置。
输出 work/hd/seg<i>_real_fixed.png（960×1280）。暗面层用 fixed 现实层当底生成，所以不用再变形。
python fix_hd.py            变形 + 打印各段地面分界高度
"""
import numpy as np
from PIL import Image

import bg_hd as B

WARP_X = {
    1: ([832, 1176, 1522, 1588, 1792], [832, 1184, 1472, 1536, 1740]),   # 照相馆门、照相馆右沿、餐馆左沿
    2: ([1440, 1570, 1650, 2080, 2170, 2400], [1380, 1472, 1536, 2048, 2112, 2342]),  # 餐馆、松树空隙、五金店左沿
    4: ([2656, 2826, 2866, 3181, 3506, 3616], [2520, 2688, 2752, 3104, 3520, 3630]),  # 空隙、警察局左沿、门、右沿
}
# 竖直方向：楼底 / 路面上沿 / 路面下沿 / 草地上沿 的目标高度（每格 64：楼底 384，路面 512–768，草地 896）
WARP_Y = {}  # 量完再填：{i: [src...]}，对应 Y_DST
Y_DST = [0, 384, 500, 780, 880, 1280]


def remap_x(a, x0, src, dst):
    w = a.shape[1]
    xs = np.arange(w, dtype=np.float32) + x0
    sx = np.interp(xs, dst, src) - x0
    i0 = np.clip(np.floor(sx).astype(int), 0, w - 1)
    i1 = np.clip(i0 + 1, 0, w - 1)
    f = (sx - np.floor(sx))[None, :, None]
    return a[:, i0] * (1 - f) + a[:, i1] * f


def remap_y(a, src, dst):
    h = a.shape[0]
    ys = np.arange(h, dtype=np.float32)
    sy = np.interp(ys, dst, src)
    i0 = np.clip(np.floor(sy).astype(int), 0, h - 1)
    i1 = np.clip(i0 + 1, 0, h - 1)
    f = (sy - np.floor(sy))[:, None, None]
    return a[i0] * (1 - f) + a[i1] * f


def bands(a):
    """地面横向分界：整行亮度的突变位置（y > 330）。"""
    g = a.mean(axis=(1, 2))
    d = np.abs(np.diff(g))
    return [(y, round(float(d[y]), 1)) for y in range(330, 1270) if d[y] == d[max(330, y - 10):y + 11].max() and d[y] > 4]


if __name__ == "__main__":
    for i, x0 in enumerate(B.STARTS):
        a = np.asarray(Image.open(B.HDW / f"seg{i}_real.png").convert("RGB").resize((B.SEG, B.H), Image.LANCZOS), np.float32)
        if i in WARP_X:
            a = remap_x(a, x0, *WARP_X[i])
        if i in WARP_Y:
            a = remap_y(a, WARP_Y[i], Y_DST)
        Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(B.HDW / f"seg{i}_real_fixed.png")
        print(i, bands(a))
