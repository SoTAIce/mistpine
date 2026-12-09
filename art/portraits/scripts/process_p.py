"""头像后处理：抠品红、按行列切表情、统一缩放、底边对齐，拼成横向 spritesheet（帧 128×128），改 manifest。"""
import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage
ROOT = Path(__file__).resolve().parents[3]; W = ROOT / "art/portraits/work"; PUB = ROOT / "public/assets"
F = 128
def key(path):
    a = np.asarray(Image.open(path).convert("RGB")).astype(np.int32)
    d = np.sqrt((255 - a[..., 0]) ** 2 + a[..., 1] ** 2 + (255 - a[..., 2]) ** 2)
    fg = ndimage.binary_opening(d > 70, iterations=1)
    lab, n = ndimage.label(fg); sz = ndimage.sum(fg, lab, range(1, n + 1)); fg = np.isin(lab, [i + 1 for i, z in enumerate(sz) if z > 1500])
    fg = ndimage.binary_erosion(fg, iterations=1)
    return np.dstack([a.clip(0, 255), fg * 255]).astype(np.uint8)
def comps(rgba, n):
    al = rgba[..., 3] > 0; lab, k = ndimage.label(ndimage.binary_dilation(al, iterations=6)); items = []
    for i, sl in enumerate(ndimage.find_objects(lab)):
        m = (lab[sl] == i + 1)
        if m.sum() < 8000: continue
        c = rgba[sl].copy(); c[..., 3] = np.where(m, c[..., 3], 0); ys, xs = np.where(c[..., 3] > 0)
        items.append(((sl[0].start + sl[0].stop) / 2, (sl[1].start + sl[1].stop) / 2, Image.fromarray(c[ys.min():ys.max() + 1, xs.min():xs.max() + 1], "RGBA")))
    assert len(items) == n, (len(items), n)
    if n == 4:
        items.sort(key=lambda t: t[0]); items = sorted(items[:2], key=lambda t: t[1]) + sorted(items[2:], key=lambda t: t[1])
    else: items.sort(key=lambda t: t[1])
    return [t[2] for t in items]
man = json.loads((PUB / "manifest.json").read_text(encoding="utf-8")); ents = {e["key"]: e for e in man["assets"]}
for e in man["assets"]:
    if not e["key"].startswith("portrait_"): continue
    nm = e["key"][len("portrait_"):]; n = e["frame_count"]
    fr = comps(key(W / f"{nm}_raw.png"), n)
    sc = (F - 4) / max(max(f.width, f.height) for f in fr)
    sheet = Image.new("RGBA", (F * n, F), (0, 0, 0, 0))
    for i, f in enumerate(fr):
        f2 = f.resize((max(1, round(f.width * sc)), max(1, round(f.height * sc))), Image.LANCZOS)
        a = np.asarray(f2).copy(); a[..., 3] = np.where(a[..., 3] > 110, 255, 0); f2 = Image.fromarray(a, "RGBA")
        sheet.alpha_composite(f2, (i * F + (F - f2.width) // 2, F - f2.height))   # 底边对齐，居中
    sheet.save(PUB / e["file"], optimize=True)
    e["frame_width"] = e["frame_height"] = F; e["width"] = F * n; e["height"] = F
    print(nm, n, sheet.size)
(PUB / "manifest.json").write_text(json.dumps(man, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
