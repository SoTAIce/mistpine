"""对比预览（GDD #55 规格）。

preview.png / preview_dark.png：左 = C1 / C2，右 = 主街同样大小的一段 + 5 个孩子（暗面多一只叠影），两边都缩到 853×480 并排。
preview_screen.png / preview_dark_screen.png：游戏一屏的视野（20×11.25 格），按素材原生的每格 64 像素截 1280×720，不缩放。
python make_preview.py
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
SPR = ROOT / "public/assets/sprites"
KIDS = ["theo", "joan", "felix", "ezra", "wren"]
S = 64 / 24  # 站位按旧的 24/格 坐标写，乘 S


def frame(key, idx, fw, fh):
    im = Image.open(SPR / f"{key}.png")
    c = im.width // fw
    return im.crop(((idx % c) * fw, (idx // c) * fh, (idx % c) * fw + fw, (idx // c) * fh + fh))


def scene(layer):
    bg = Image.open(ROOT / f"public/assets/backgrounds/map_main_street_{layer}.png").convert("RGBA")
    suf = "_c" if layer == "real" else "_c_dark"
    spots = [(350, 205, 0), (420, 236, 6), (490, 214, 0), (560, 246, 11), (630, 222, 0)]  # 24/格 坐标，脚底
    for n, (x, y, f) in zip(KIDS, spots):
        bg.alpha_composite(frame(f"spr_{n}{suf}", f, 96, 144), (round(x * S) - 48, round(y * S) - 144 + 2))
    if layer == "dark":
        bg.alpha_composite(frame("spr_afterimage_c", 6, 128, 192), (round(700 * S) - 64, round(240 * S) - 192 + 2))
    return bg


def build(layer, ref):
    bg = scene(layer)
    x0 = 120
    left = Image.open(ROOT / f"art/concepts/style/{ref}").convert("RGBA").resize((853, 480), Image.LANCZOS)
    right = bg.crop((round(x0 * S), 0, round((x0 + 853) * S), 1280)).resize((853, 480), Image.LANCZOS)
    out = Image.new("RGBA", (853 * 2 + 8, 480), (20, 20, 24, 255))
    out.alpha_composite(left, (0, 0))
    out.alpha_composite(right, (861, 0))
    name = "preview" if layer == "real" else "preview_dark"
    out.convert("RGB").save(ROOT / f"art/pilot_c/{name}.png")
    cx, cy = round(490 * S), round(200 * S)
    bg.crop((cx - 640, cy - 360, cx + 640, cy + 360)).convert("RGB").save(ROOT / f"art/pilot_c/{name}_screen.png")


if __name__ == "__main__":
    build("real", "style_c1_blend_real.png")
    build("dark", "style_c2_blend_dark.png")
