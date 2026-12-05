"""第二批互动素材后处理：抠品红、切片、缩放、写 manifest。python process2.py（只做格式转换 / 抠图，不画图）"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage
ROOT = Path(__file__).resolve().parents[3]; W = ROOT / "art/interactions2/work"; PUB = ROOT / "public/assets"
MAN = []

def key(path):
    a = np.asarray(Image.open(path).convert("RGB")).astype(np.int32)
    pink = np.minimum(a[..., 0] - a[..., 1], a[..., 2] - a[..., 1])
    fg = pink < 40
    fg = ndimage.binary_opening(fg, iterations=1)
    lab, n = ndimage.label(fg); sz = ndimage.sum(fg, lab, range(1, n + 1))
    fg = np.isin(lab, [i + 1 for i, s in enumerate(sz) if s > 300])
    er = ndimage.binary_erosion(fg, iterations=1)
    m = np.clip(pink, 0, None); a2 = a.copy(); a2[..., 0] -= m; a2[..., 2] -= m
    return np.dstack([a2.clip(0, 255), er * 255]).astype(np.uint8)

def segs1d(mask, gap):
    out = []; i = 0
    while i < len(mask):
        if mask[i]:
            j = i
            while j < len(mask) and (mask[j] or mask[j:j + gap].any()): j += 1
            out.append((i, j)); i = j
        i += 1
    return [s for s in out if s[1] - s[0] > 12]

def grid(rgba, rows, cols, gap=25):
    """先按行再按列切，返回 rows*cols 个裁到最小外框的 RGBA"""
    rs = segs1d(rgba[..., 3].any(axis=1), gap); assert len(rs) == rows, rs
    out = []
    for y0, y1 in rs:
        band = rgba[y0:y1]; cs = segs1d(band[..., 3].any(axis=0), gap); assert len(cs) == cols, cs
        for x0, x1 in cs:
            c = band[:, x0:x1]; ys, xs = np.where(c[..., 3] > 0)
            out.append(Image.fromarray(c[ys.min():ys.max() + 1, xs.min():xs.max() + 1], "RGBA"))
    return out

def comps(rgba, rows, cols):
    """连通域切（贴纸互相有交错时用）：按行 / 列顺序返回"""
    al = rgba[..., 3] > 0; lab, n = ndimage.label(ndimage.binary_dilation(al, iterations=4))
    objs = ndimage.find_objects(lab); items = []
    for i, sl in enumerate(objs):
        if (lab[sl] == i + 1).sum() < 3000: continue
        c = rgba[sl].copy(); c[..., 3] = np.where(lab[sl] == i + 1, c[..., 3], 0)
        ys, xs = np.where(c[..., 3] > 0)
        items.append(((sl[0].start + sl[0].stop) / 2, (sl[1].start + sl[1].stop) / 2, Image.fromarray(c[ys.min():ys.max() + 1, xs.min():xs.max() + 1], "RGBA")))
    assert len(items) == rows * cols, len(items)
    items.sort(key=lambda t: t[0]); H = max(t[0] for t in items) - min(t[0] for t in items)
    top = sorted(items[:cols], key=lambda t: t[1]); bot = sorted(items[cols:], key=lambda t: t[1])
    return [t[2] for t in top + bot]

def add(key_, rel, w, h, note, layer="ui", type_="image", **extra):
    e = {"key": key_, "type": type_, "file": rel, "width": w, "height": h, "layer": layer, "note": note}; e.update(extra); MAN.append(e)

def save(im, rel, **kw):
    p = PUB / rel; p.parent.mkdir(parents=True, exist_ok=True); im.save(p, **kw); return im.size

def fit(im, cw, ch, scale, anchor="center"):
    im = im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.LANCZOS)
    a = np.asarray(im).copy(); a[..., 3] = np.where(a[..., 3] > 110, 255, 0); im = Image.fromarray(a, "RGBA")
    cv = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    x = (cw - im.width) // 2; y = (ch - im.height) // 2 if anchor == "center" else ch - im.height - 2
    cv.alpha_composite(im, (x, y)); return cv

def closeup(name, out, w=1536, h=1024):
    im = Image.open(W / f"{name}_raw.png").convert("RGB")
    ch = round(im.width * h / w); y0 = (im.height - ch) // 2   # 原图是 4:3，居中裁成目标比例（上下各裁 60 px），不拉伸
    im = im.crop((0, max(0, y0), im.width, max(0, y0) + min(ch, im.height))).resize((w, h), Image.LANCZOS)
    im = im.quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).convert("RGB")
    im.save(PUB / f"closeups/{out}.png", optimize=True); return im.size

def main():
    CUN = "GDD #64 第二批特写 / 照片（img-gen）。在 DOM 里显示，没有 display。"
    # 1 两张补号码的特写（号码区留空白，程序叠字）
    for raw, out, note, area in (
        ("pickup_slip", "cu_photo_shop_pickup_slip", "照相馆取件单：奶黄色三联单放在柜台上，右下角有一个空白方框，程序往里叠 555-0142（D2）。text_area = 空白方框在 1536×1024 图里的像素矩形", (850, 648, 474, 119)),
        ("arcade_sticker", "cu_backroom_arcade_back", "街机机箱背面维修贴纸：胶合板背板、通风格栅、电源线，中间白色维修贴纸（条码条 + 空白框），程序往空白框里叠 555-0117（D2）。text_area = 空白框的像素矩形", (672, 504, 296, 114))):
        w, h = closeup(raw, out)
        add(out, f"closeups/{out}.png", w, h, CUN + note, text_area=dict(zip("xywh", area)))
    # 2 隐藏拍摄点照片 1024×1024
    captions = {"glow_scrawl": "杂货铺后巷砖墙上的荧光涂鸦（只有取景框里才看得见）", "stain_figure": "走廊墙上人形的水渍", "window_reflection": "橱窗倒影里站在街心的人影", "puddle_sky": "水洼倒影里不存在的水塔和天空", "fog_handprint": "雾蒙蒙的车后窗上的手印", "empty_swing": "空操场上自己晃的秋千"}
    for k, d in captions.items():
        n = f"photo_secret_{k}"; w, h = closeup(n, n, 1024, 1024)
        add(n, f"closeups/{n}.png", w, h, f"D4 隐藏拍摄点照片：{d}。1024×1024，图里没有可读文字")
    # 3 小雾团 6 表情 spritesheet（共用一个缩放，身体大小一致）
    ms = grid(key(W / "mascot_sheet_raw.png"), 2, 3)
    body = [m.size for m in ms]; sc = 120 / max(max(b) for b in body)
    sheet = Image.new("RGBA", (128 * 6, 128), (0, 0, 0, 0))
    for i, m in enumerate(ms): sheet.alpha_composite(fit(m, 128, 128, sc), (i * 128, 0))
    w, h = save(sheet, "sprites/spr_mascot_mist.png", optimize=True)
    add("spr_mascot_mist", "sprites/spr_mascot_mist.png", w, h, "吉祥物『小雾团』（E17，原创）6 个表情，每格 128×128、透明底、统一缩放：0 平静 / 1 开心 / 2 犯困（带小泡泡）/ 3 惊讶（带三道短线）/ 4 难过（泪滴）/ 5 眨眼（带星光）", type_="spritesheet", frame={"w": 128, "h": 128},
        frame_names=["neutral", "happy", "sleepy", "surprised", "sad", "wink"])
    # 4 街机角标：平静表情缩成 32 格粗像素，放大 3 倍
    m0 = ms[0].resize((30, round(30 * ms[0].height / ms[0].width)), Image.BOX)
    rgb = m0.convert("RGB").quantize(12, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
    a = (np.asarray(m0)[..., 3] > 110) * 255
    b = Image.fromarray(np.dstack([np.asarray(rgb), a]).astype(np.uint8), "RGBA")
    cv = Image.new("RGBA", (32, 32), (0, 0, 0, 0)); cv.alpha_composite(b, ((32 - b.width) // 2, (32 - b.height) // 2))
    cv = cv.resize((96, 96), Image.NEAREST)
    w, h = save(cv, "ui/ui_arcade_mascot_badge.png", optimize=True)
    add("ui_arcade_mascot_badge", "ui/ui_arcade_mascot_badge.png", w, h, "街机开机画面 / 屏幕角标用的小雾团：32×32 像素格放大 3 倍 = 96×96，12 色粗像素，和街机画面同一粗像素风，透明底")
    # 5 贴纸 6 张图标 128×128
    st = comps(key(W / "mascot_stickers_raw.png"), 2, 3)
    names = ["smile", "sleep", "rocket", "camera", "flashlight", "gold"]
    sc = 124 / max(max(s.size) for s in st)
    for s, nm in zip(st, names):
        w, h = save(fit(s, 128, 128, sc), f"icons/icon_sticker_{nm}.png", optimize=True)
        add(f"icon_sticker_{nm}", f"icons/icon_sticker_{nm}.png", w, h, "小雾团贴纸图标（贴纸机收集用），128×128 透明底，白边不干胶质感。顺序 1 smile 开心 / 2 sleep 睡帽 / 3 rocket 骑火箭 / 4 camera 拿相机 / 5 flashlight 拿手电 / 6 gold 稀有金箔星形")
    # 6 贴纸机状态图
    sm = grid(key(W / "sticker_machine_raw.png"), 1, 2)
    sc = 150 / sm[0].height; CW, CH = 128, 168
    for s, nm in zip(sm, ("idle", "dispense")):
        s2 = s.resize((round(s.width * sc), round(s.height * sc)), Image.LANCZOS)
        a = np.asarray(s2).copy(); a[..., 3] = np.where(a[..., 3] > 110, 255, 0)
        cv = Image.new("RGBA", (CW, CH), (0, 0, 0, 0)); cv.alpha_composite(Image.fromarray(a, "RGBA"), ((CW - s2.width) // 2, 4))
        w, h = save(cv, f"states/st_sticker_machine_{nm}.png", optimize=True)
        add(f"st_sticker_machine_{nm}", f"states/st_sticker_machine_{nm}.png", w, h, "街机厅贴纸机（E14，固定顺序）状态图：" + ("idle 静置" if nm == "idle" else "dispense 吐贴纸（出口露出一张贴纸，罩子亮黄，旋钮有动线）") + "。128×168，机身占 150 px 高、顶边 y=4，机座触地在 y≈154；origin 对齐机座底边", layer="real", display={"w": 32, "h": 42}, origin=[0.5, 0.92])
    # 7 收音机状态图
    ra = grid(key(W / "radio_states_raw.png"), 1, 2)
    sc = 122 / max(r.width for r in ra); CW, CH = 128, 112
    for r, nm in zip(ra, ("off", "on")):
        w, h = save(fit(r, CW, CH, sc, "bottom"), f"states/st_radio_{nm}.png", optimize=True)
        add(f"st_radio_{nm}", f"states/st_radio_{nm}.png", w, h, "收音机（D3）状态图：" + ("off 关，刻度窗灰黑" if nm == "off" else "on 开，刻度窗琥珀色亮 + 红指针 + 喇叭声波弧") + "。128×112，底边贴图底，用 st_<物件id>_off/on 约定（物件 id 由关卡定，程序改名即可）", layer="real", display={"w": 32, "h": 28})
    p = PUB / "manifest.json"; m = json.loads(p.read_text(encoding="utf-8")); ks = {e["key"] for e in MAN}
    m["assets"] = [a for a in m["assets"] if a["key"] not in ks] + MAN
    p.write_text(json.dumps(m, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"); print(len(MAN), "entries")

main()
