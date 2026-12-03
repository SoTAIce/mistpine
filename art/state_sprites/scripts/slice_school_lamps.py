"""学校暗面的两盏灯（只在暗面层，所以不需要 _dark 变体）：work/school_lamps_sheet.png（2×2，上排开、下排关）。
放映机：立在地上的推车，高约 1.5 格，底边 = 灯格下沿；开灯时镜头处加一圈冷白光。
走廊日光灯：吊在天花板，宽约 2 格，画布 256×256、灯管在中心附近，origin [0.5,0.5]，光往四周铺；会闪的灯由程序在 on / off 之间切。
python slice_school_lamps.py
"""
from pathlib import Path
import numpy as np
from PIL import Image
import slice_lamps as L   # 复用抠图、分块、光晕

ROOT = Path(__file__).resolve().parents[3]
W = ROOT / "art/state_sprites/work"
OUT = ROOT / "public/assets/states"

sheet = L.key(np.asarray(Image.open(W / "school_lamps_sheet.png").convert("RGB")))
al = sheet[..., 3] > 0
rows = L.spans(al, 1)
for r, state in enumerate(["on", "off"]):
    y0, y1 = rows[r]
    cols = L.spans(al[y0:y1], 0)
    assert len(cols) == 2, cols
    for c, (oid, cw, ch, bottom, size_h, size_w) in enumerate([
            ("lamp_school_dark_projector", 160, 128, 126, 96, None),
            ("lamp_school_dark_hall_faulty", 256, 256, 150, None, 128)]):
        x0, x1 = cols[c]
        cell = sheet[y0:y1, x0:x1]
        ys, xs = np.where(cell[..., 3] > 0)
        im = Image.fromarray(cell[ys.min():ys.max() + 1, xs.min():xs.max() + 1], "RGBA")
        s = size_h / im.height if size_h else size_w / im.width
        im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
        canvas = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
        px, py = (cw - im.width) // 2, bottom - im.height
        if state == "on":
            if c == 0:   # 镜头在推车右上
                gx, gy = px + im.width * 0.62, py + im.height * 0.33
                canvas.alpha_composite(L.glow((cw, ch), gx, gy, 46, 34, (215, 235, 240), 0.7))
            else:
                gx, gy = cw / 2, py + im.height * 0.6
                canvas.alpha_composite(L.glow((cw, ch), gx, gy + 16, 126, 100, (190, 225, 235), 0.5))   # 铺到地面
                canvas.alpha_composite(L.glow((cw, ch), gx, gy, 90, 26, (200, 235, 240), 0.6))
        canvas.alpha_composite(im, (px, py))
        canvas.save(OUT / f"st_{oid}_{state}.png")
        print(oid, state, im.size)
