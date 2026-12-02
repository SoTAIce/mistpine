"""对比预览：左 = C1 / C2（缩到 853×480），右 = 主街背景同样大小的一段 + 5 个孩子（原生 36×54）站在路上。

输出 art/pilot_c/preview.png（现实层）、preview_dark.png（暗面层，多一只叠影）。
python make_preview.py
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
SPR = ROOT / "public/assets/sprites"
KIDS = ["theo", "joan", "felix", "ezra", "wren"]


def frame(key, idx, fw, fh):
    im = Image.open(SPR / f"{key}.png")
    c = im.width // fw
    return im.crop(((idx % c) * fw, (idx // c) * fh, (idx % c) * fw + fw, (idx // c) * fh + fh))


def build(layer, ref, x0=120):
    left = Image.open(ROOT / f"art/concepts/style/{ref}").convert("RGBA").resize((853, 480), Image.LANCZOS)
    bg = Image.open(ROOT / f"public/assets/backgrounds/map_main_street_{layer}.png").convert("RGBA")
    right = bg.crop((x0, 0, x0 + 853, 480))
    suf = "_c" if layer == "real" else "_c_dark"
    # 站位：人行道到路面，朝下站立 / 行走帧混着摆
    spots = [(230, 205, 0), (300, 236, 6), (370, 214, 0), (440, 246, 11), (510, 222, 0)]
    for n, (x, y, f) in zip(KIDS, spots):
        right.alpha_composite(frame(f"spr_{n}{suf}", f, 36, 54), (x - 18, y - 54))
    if layer == "dark":
        right.alpha_composite(frame("spr_afterimage_c", 6, 48, 72), (575 - 24, 240 - 72))
    out = Image.new("RGBA", (853 * 2 + 8, 480), (20, 20, 24, 255))
    out.alpha_composite(left, (0, 0))
    out.alpha_composite(right, (861, 0))
    name = "preview.png" if layer == "real" else "preview_dark.png"
    out.convert("RGB").save(ROOT / "art/pilot_c" / name)
    # 再出一张 2 倍、只截游戏一屏（480×270）的，方便看像素
    scr = bg.crop((x0 + 150, 60, x0 + 630, 330))
    for n, (x, y, f) in zip(KIDS, spots):
        scr.alpha_composite(frame(f"spr_{n}{suf}", f, 36, 54), (x - 18 - 150, y - 54 - 60))
    if layer == "dark":
        scr.alpha_composite(frame("spr_afterimage_c", 6, 48, 72), (575 - 24 - 150, 240 - 72 - 60))
    scr.resize((960, 540), Image.NEAREST).convert("RGB").save(ROOT / "art/pilot_c" / name.replace(".png", "_screen2x.png"))


if __name__ == "__main__":
    build("real", "style_c1_blend_real.png")
    build("dark", "style_c2_blend_dark.png")
