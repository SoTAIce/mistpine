"""分段水平分段线性变形：把生成图里的建筑边缘 / 门 / 路灯挪到碰撞层要求的位置。

锚点是在 overlay.py 的叠加图上量的（单位：拼接后地图坐标的像素，段内坐标 = 地图坐标 - 段起点）。
路灯这种细物件两边各放一个锚点，保持刚性不被拉宽；被拉伸的只是横向木板墙面，看不出来。
输出 work/seg<i>_real_fixed.png（保持生成原尺寸），bg_segments.py stitch 会优先用 _fixed。

python fix_warp.py
"""
from pathlib import Path

import numpy as np
from PIL import Image

WORK = Path(__file__).resolve().parents[1] / "work"
SEG_PX = 853

# 段 0（x 0–853）：src = 生成图里的位置，dst = 碰撞层要求的位置
WARPS = {
    0: (
        [0, 48, 155, 268, 298, 330, 345, 478, 512, 534, 540, 722, 760, 853],
        [0, 48, 156, 288, 312, 336, 360, 470, 548, 570, 576, 762, 792, 885],
    ),
}

# 竖直方向：两段的人行道 / 马路 / 草地分界高度不一样（差 4–19px），统一拉到同一组高度，接缝才对得上。
# 目标值取两段的折中并靠近布局图（楼底 144，路面 186–286，草地从 320 起）。
Y_DST = [0, 144, 186, 226, 286, 320, 420, 480]
WARPS_Y = {
    0: [0, 145, 178, 224, 283, 308, 420, 480],  # 楼底、路面上沿、中线、路面下沿、草地上沿、松林上沿
    1: [0, 146, 188, 228, 287, 327, 420, 480],
}


def warp_y(img, src, dst):
    a = np.asarray(img.convert("RGB"), np.float32)
    h = a.shape[0]
    k = h / 480
    ys = np.arange(h, dtype=np.float32)
    sy = np.interp(ys, np.array(dst) * k, np.array(src) * k)
    y0 = np.clip(np.floor(sy).astype(int), 0, h - 1)
    y1 = np.clip(y0 + 1, 0, h - 1)
    f = (sy - y0)[:, None, None]
    out = a[y0] * (1 - f) + a[y1] * f
    return Image.fromarray(np.clip(out, 0, 255).astype("uint8"))


def warp(img, src, dst):
    a = np.asarray(img.convert("RGB"), np.float32)
    w = a.shape[1]
    k = w / SEG_PX
    xs = np.arange(w, dtype=np.float32)
    sx = np.interp(xs, np.array(dst) * k, np.array(src) * k)  # 目标列 → 源列
    x0 = np.clip(np.floor(sx).astype(int), 0, w - 1)
    x1 = np.clip(x0 + 1, 0, w - 1)
    f = (sx - x0)[None, :, None]
    out = a[:, x0] * (1 - f) + a[:, x1] * f
    return Image.fromarray(np.clip(out, 0, 255).astype("uint8"))


if __name__ == "__main__":
    for i in (0, 1):
        im = Image.open(WORK / f"seg{i}_real.png")
        if i in WARPS:
            im = warp(im, *WARPS[i])
        im = warp_y(im, WARPS_Y[i], Y_DST)
        im.save(WORK / f"seg{i}_real_fixed.png")
        print("fixed", i)
