"""主街背景：分段准备参考图 / 调用 img-gen / 拼接。

地图 64×20 格，网格 24 → 1536×480。img-gen 只出几种固定比例（-s 给 16:9 时出 1376×768），
所以分 2 段，每段 853×480（16:9）：A = x 0–853，B = x 683–1536。
接缝放在两段重叠区里的松树空隙（第 32 格，x 768–792），左右各 16px 羽化，被树挡住看不出。
每段都直接按布局图生成（不用 mask 外扩：试过，模型会重画保留区、整体下移约 70px）；
B 段额外把 A 段成品当参考，保持同一条街的色调和细节。

用法（在本目录运行）：
  python bg_segments.py prep             生成各段布局参考
  python bg_segments.py gen <i> [tag]    生成第 i 段现实层
  python bg_segments.py dark <i> [tag]   生成第 i 段暗面层（以现实层成品为底）
  python bg_segments.py stitch <layer> [v3]  拼成整图 work/map_main_street_<layer>_stitched.png（默认每格 64 像素；v3 = 旧 24/格）
"""
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
WORK = ROOT / "art/pilot_c/work"
STYLE = ROOT / "art/concepts/style"
SEG_PX = 853
STARTS = [0, 683]
SEAM = 780
GEN = (1376, 768)

PROMPT_BASE = (
    "Pixel art 2D game background, one continuous horizontal strip of a 1980s small-town American main street at dusk in late autumn. "
    "Use EXACTLY the art style, palette, outline weight, pixel density and front-facing camera angle of the style reference painting "
    "(muted melancholy autumn colors, soft grey fog, medium detail, clean dark outlines, crisp pixels, orange fallen leaves). "
    "Follow the color-block LAYOUT image exactly for composition: every building facade, door frame, window, sign board, sidewalk band, "
    "curb, asphalt road with dashed yellow center line, grass lawn and forest edge must stay at the same position and size as its color block. "
    "The top band is the roofline seen from the front, buildings are flat facades facing the viewer, the road runs horizontally across the image, "
    "orthographic, no vanishing point, no perspective tilt. "
    "Doors are drawn as closed dark doorways inside a frame. Signs show simple pictograms only. "
    "Absolutely NO people, NO cars, NO bicycles, NO text, NO letters, NO numbers, NO neon glow, NO lit windows. "
    "Do not add fog banks over the road; keep the whole ground readable."
)

SEG_DESC = {
    0: "From left to right: pine trees at the far left edge; a teal wood-siding video arcade with a joystick pictogram sign and one door; "
       "a narrow gap with pine trees and a red public phone booth; a cream wood-siding photo shop with a camera pictogram sign, "
       "a display window and one door; then a ONE-TILE-WIDE gap between the photo shop and the diner with a black iron street lamp post standing in that gap "
       "(the lamp must NOT stand in front of the photo shop); a red diner / soda fountain with chrome trim, "
       "an unlit drink-cup pictogram sign board and a long window, no door; a single pine tree in a narrow gap; "
       "then the left part of a cream hardware store with a wrench pictogram sign (cut off by the right image edge). "
       "Below the road: an open grass lawn with scattered fallen leaves and a small bare dirt patch, NO trees or objects on the lawn, "
       "dense pine forest along the bottom edge.",
    1: "From left to right: the right part of a red diner (cut off by the left image edge); a single pine tree in a narrow gap; "
       "a cream hardware store with a wrench pictogram sign, its single door EXACTLY in the horizontal center of the facade with a small tool "
       "display window on each side of the door; a black iron street lamp in the narrow gap after it; a brick small-town police station with a star badge pictogram sign, two stone steps and one door, a white flagpole on the sidewalk at its right; "
       "then pine forest with a narrow dirt path going up between the trees at the top; more pine trees at the right edge. "
       "Below the road: an open grass lawn with scattered leaves, NO trees or objects on it, dense pine forest along the bottom edge.",
}


def prep():
    mock = Image.open(WORK / "map_main_street_layout_mock.png")
    for i, x0 in enumerate(STARTS):
        mock.crop((x0, 0, x0 + SEG_PX, 480)).resize(GEN, Image.NEAREST).save(WORK / f"seg{i}_layout.png")


def run(prompt, refs, out):
    cmd = ["img-gen", "-p", prompt, "-o", str(out), "-s", f"{GEN[0]}x{GEN[1]}", "--json"]
    for r in refs:
        cmd += ["-i", str(r)]
    print("img-gen ->", out)
    r = subprocess.run(" ".join(f'"{c}"' for c in cmd), shell=True, capture_output=True, text=True, encoding="utf-8")
    print(r.stdout[-1000:], r.stderr[-1000:])
    print("size", Image.open(out).size)


def gen(i, tag=""):
    out = WORK / f"seg{i}_real{tag}.png"
    prompt = PROMPT_BASE + " Contents of this section: " + SEG_DESC[i]
    refs = [WORK / f"seg{i}_layout.png", STYLE / "style_c1_blend_real.png"]
    if i > 0:
        refs.append(WORK / "seg0_real.png")
        prompt += (" The third image is the finished neighbouring section of the SAME street to the left: match its exact colors, "
                   "lighting, sky, building materials, sidewalk, road and lawn texture so the two sections join seamlessly; "
                   "the diner and the pine gap on its right side must look identical.")
    run(prompt, refs, out)


DARK_PROMPT = (
    "Repaint the FIRST image as its dark 'other side' version, keeping every building, door frame, window, sidewalk, curb, road, "
    "lamp post and tree at exactly the same position, size and shape (pixel-aligned, same composition, same framing, nothing moved). "
    "Use exactly the look of the second image (style reference): negative-film teal-grey tones, almost black, desaturated, "
    "LARGE prominent pale grey dead vine and root clusters (like in the style reference) climbing up every facade between the shops, spreading over walls and "
    "cracking across the sidewalk, several big clusters per building; black mirror-like windows, drifting pale ash specks, faint cracks on the road, "
    "only faint cold light. Same pixel art style, same outlines. "
    "No people, no cars, no text, no letters, no neon, no lit windows, no lamp light, no red light."
)


def gen_dark(i, tag=""):
    out = WORK / f"seg{i}_dark{tag}.png"
    refs = [WORK / f"seg{i}_real_fixed.png", STYLE / "style_c2_blend_dark.png"]  # 用变形对齐后的现实层当底
    p = DARK_PROMPT
    if i > 0:
        refs.append(WORK / "seg0_dark.png")
        p += (" The third image is the finished dark version of the neighbouring section to the left: match its tones, "
              "vine style and darkness exactly so they join seamlessly.")
    run(p, refs, out)


# 输出比例：S = 每格像素 / 24。GDD #55 起最终交付按每格 64 像素（S = 8/3，主街 4096×1280）；
# S = 1 是旧的 V3 规格（1536×480），留作中间产物。锚点、接缝等常量都按 24/格 写，乘 S 换算。
HD_S = 64 / 24


def load_seg(i, layer, S=1.0):
    p = WORK / f"seg{i}_{layer}_fixed.png"
    p = p if p.exists() else WORK / f"seg{i}_{layer}.png"
    im = Image.open(p).convert("RGB").resize((round(SEG_PX * S), round(480 * S)), Image.LANCZOS)
    if S > 1.5:
        # 生成图 1672 宽，放到 2275 宽约 1.36 倍，补一点锐化
        from PIL import ImageFilter
        im = im.filter(ImageFilter.UnsharpMask(radius=1.6, percent=55, threshold=2))
    return np.asarray(im, np.float32)


def stitch(layer, S=1.0):
    W, H, sp = round(1536 * S), round(480 * S), round(SEG_PX * S)
    x1 = round(STARTS[1] * S)
    F = 16 * S
    xs = np.arange(W, dtype=np.float32)
    seam = SEAM * S
    wB = np.clip((xs - (seam - F)) / (2 * F), 0, 1)[None, :, None]
    a = np.zeros((H, W, 3), np.float32)
    a[:, :sp] = load_seg(0, layer, S)
    b = np.zeros_like(a)
    sb = load_seg(1, layer, S)
    b[:, x1:] = sb[:, : W - x1]
    # 地面带（楼底以下）做逐行色差匹配：两段的人行道 / 草地色调略有差别。
    # 在重叠区 x 700–853（24/格坐标）取逐行均值差，竖直方向平滑，加到 B 段上，从接缝往右 300（×S）内渐变到 0。
    o0 = round(700 * S)
    diff = a[:, o0:sp].mean(axis=1) - b[:, o0:sp].mean(axis=1)
    n = max(3, int(9 * S) | 1)
    k = np.ones(n) / n
    diff = np.stack([np.convolve(diff[:, c], k, mode="same") for c in range(3)], axis=1)
    rowmask = np.clip((np.arange(H) - 140 * S) / (10 * S), 0, 1)[:, None]
    fade = np.clip(1 - (xs - (seam + F)) / (300 * S), 0, 1)[None, :, None]
    b = b + (diff * rowmask)[:, None, :] * fade
    img = Image.fromarray(np.clip(a * (1 - wB) + b * wB, 0, 255).astype("uint8"))
    tag = "" if S > 1.5 else "_v3"
    img.save(WORK / f"map_main_street_{layer}_stitched{tag}.png")
    print(WORK / f"map_main_street_{layer}_stitched{tag}.png", img.size)


if __name__ == "__main__":
    cmd = sys.argv[1]
    tag = sys.argv[3] if len(sys.argv) > 3 else ""
    if cmd == "prep":
        prep()
    elif cmd == "gen":
        gen(int(sys.argv[2]), tag)
    elif cmd == "dark":
        gen_dark(int(sys.argv[2]), tag)
    elif cmd == "stitch":  # stitch <layer> [v3]
        stitch(sys.argv[2], 1.0 if len(sys.argv) > 3 and sys.argv[3] == "v3" else HD_S)
