"""补两张贴纸图标（打哈欠 / 红灯），缩放比例与原 6 张一致。python process2b.py"""
import sys, json
sys.argv = ["x"]
src = open(__file__.replace("process2b.py", "process2.py"), encoding="utf-8").read().rsplit("\nmain()", 1)[0]
exec(src)
old = comps(key(W / "mascot_stickers_raw.png"), 2, 3); sc = 124 / max(max(s.size) for s in old)
def key2(path):
    a = np.asarray(Image.open(path).convert("RGB")).astype(np.int32)
    d = np.sqrt((255 - a[..., 0]) ** 2 + a[..., 1] ** 2 + (255 - a[..., 2]) ** 2)
    fg = d > 70; fg = ndimage.binary_opening(fg, iterations=1); fg = ndimage.binary_fill_holes(fg)
    lab, n = ndimage.label(fg); sz = ndimage.sum(fg, lab, range(1, n + 1)); fg = np.isin(lab, [i + 1 for i, z in enumerate(sz) if z > 300])
    fg = ndimage.binary_erosion(fg, iterations=1)
    return np.dstack([a.clip(0, 255), fg * 255]).astype(np.uint8)
new = comps(key2(W / "mascot_stickers2_raw.png"), 1, 2)
for s, nm, d in zip(new, ("yawn", "redlight"), ("打哈欠（张大嘴、眼睛挤成 > <，嘴里只有一团雾）", "红灯（暗房红色安全灯下，通体泛红，眼睛放松半闭）")):
    w, h = save(fit(s, 128, 128, sc), f"icons/icon_sticker_{nm}.png", optimize=True)
    add(f"icon_sticker_{nm}", f"icons/icon_sticker_{nm}.png", w, h, f"小雾团贴纸图标补图，{d}，128×128 透明底，风格尺寸同 icon_sticker_smile 等；对应剧情第 {2 if nm=='yawn' else 6} 张")
p = PUB / "manifest.json"; m = json.loads(p.read_text(encoding="utf-8")); ks = {e["key"] for e in MAN}
m["assets"] = [a for a in m["assets"] if a["key"] not in ks] + MAN
p.write_text(json.dumps(m, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"); print(len(MAN), "entries")
