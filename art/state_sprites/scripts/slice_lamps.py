"""（2026-12-03 改：光晕向四周铺开，画布 256×256、灯泡在中心，manifest 写 origin [0.5,0.5]，锚点 = 灯格中心）
吊灯状态图：从 img-gen 出的 3×2 表（work/lamps_sheet.png，上排开、下排关）切出 6 盏灯，
抠品红、去品红污染，等比缩到灯罩宽约 84 px（约 1.3 格），放进 192×192 画布，灯罩下沿在 y≈150；
开灯版在灯泡处叠一圈暖色光晕（光晕在画布内淡出，因为程序按图的底边对齐灯格下沿，光晕不能伸到格子下面）。
python slice_lamps.py
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[3]
W = ROOT / "art/state_sprites/work"
OUT = ROOT / "public/assets/states"
IDS = ["lamp_backroom_ceiling", "lamp_photo_shop", "lamp_hardware"]
CW, CH, SHADE_W = 256, 256, 84   # 灯泡在画布中心，manifest origin [0.5,0.5]（GDD #58 补充）


def key(a):
    a = a.astype(np.int32)
    bg = (a[..., 0] > 150) & (a[..., 1] < 110) & (a[..., 2] > 150)
    m = np.clip(np.minimum(a[..., 0] - a[..., 1], a[..., 2] - a[..., 1]), 0, None)
    al = ~bg
    a = a.copy(); a[..., 0] -= m; a[..., 2] -= m
    return np.dstack([a.clip(0, 255), al * 255]).astype(np.uint8)


def spans(mask, axis, min_len=30):
    v = mask.any(axis=axis); out = []; i = 0
    while i < len(v):
        if v[i]:
            j = i
            while j < len(v) and v[j]: j += 1
            if j - i > min_len: out.append((i, j))
            i = j
        i += 1
    return out


def glow(size, cx, cy, rx, ry, color, strength):
    yy, xx = np.mgrid[0:size[1], 0:size[0]]
    d = np.sqrt(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2)
    k = np.clip(1 - d, 0, 1) ** 1.8 * strength
    g = np.zeros((size[1], size[0], 4), np.uint8)
    g[..., :3] = color; g[..., 3] = (k * 255).astype(np.uint8)
    return Image.fromarray(g, "RGBA")


def main():
    sheet = key(np.asarray(Image.open(W / "lamps_sheet.png").convert("RGB")))
    al = sheet[..., 3] > 0
    rows = spans(al, 1); cols = spans(al, 0)
    assert len(rows) == 2 and len(cols) == 3, (rows, cols)
    for r, state in enumerate(["on", "off"]):
        for c, oid in enumerate(IDS):
            y0, y1 = rows[r]; x0, x1 = cols[c]
            cell = sheet[y0:y1, x0:x1]
            ys, xs = np.where(cell[..., 3] > 0)
            im = Image.fromarray(cell[ys.min():ys.max() + 1, xs.min():xs.max() + 1], "RGBA")
            s = SHADE_W / im.width
            im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
            canvas = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
            bulb = round(im.height * 0.88)                     # 灯泡在灯罩下沿稍上
            px, py = (CW - im.width) // 2, CH // 2 - bulb
            if state == "on":
                canvas.alpha_composite(glow((CW, CH), CW / 2, CH / 2 + 14, 126, 112, (255, 196, 120), 0.62))  # 铺到桌面和地面
                canvas.alpha_composite(glow((CW, CH), CW / 2, CH / 2, 50, 30, (255, 225, 160), 0.8))       # 灯口
            canvas.alpha_composite(im, (px, py))
            canvas.save(OUT / f"st_{oid}_{state}.png")
            print(oid, state, im.size)


if __name__ == "__main__":
    main()
