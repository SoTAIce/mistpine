"""主街高清背景（GDD #55：每格 64 像素，4096×1280），不放大旧图，重新分段生成。

img-gen 最大只出 1672×941（16:9）或 1086×1448（3:4 竖）。要全高 1280 又不放大，只能用竖版：
每段 960×1280（3:4），生成 1086×1448 后缩小到 0.88 倍。一共 6 段，接缝都放在楼与楼之间的空隙里：
  段起点  0, 832, 1440, 2016, 2656, 3136（每段宽 960）
  接缝    896（树+电话亭空隙）, 1504（照相馆和餐馆之间的一格空隙）, 2080（松树空隙）,
          2720（五金店和警察局之间的一格空隙）, 3560（东头松林）
路灯、电线杆、电线、马路中线都不让模型画（它放不准，跨接缝也对不上），由 compose_hd.py 后加。

python bg_hd.py prep
python bg_hd.py gen <i> [tag]      现实层
python bg_hd.py dark <i> [tag]     暗面层（以对齐后的现实层段为底）
python bg_hd.py stitch real|dark   拼接 → work/hd/main_street_<layer>_stitched.png
"""
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
WORK = ROOT / "art/pilot_c/work"
HDW = WORK / "hd"
STYLE = ROOT / "art/concepts/style"
STARTS = [0, 832, 1440, 2016, 2656, 3136]
SEG = 960
SEAMS = [896, 1504, 2080, 2720, 3560]
GEN = (1086, 1448)
W, H = 4096, 1280

PROMPT = (
    "Highly detailed 2D pixel-art game background: one vertical section of a long, continuous 1980s small-town American main street "
    "at dusk in late autumn. Paint in EXACTLY the art style of the style reference painting: same pixel density, clean dark outlines, "
    "warm but slightly melancholic palette, the sky fading from dusky violet to amber, soft fog drifting at the top edge behind the "
    "pine trees, orange fallen leaves on the sidewalk and in the gutter. Rich storefront details like the reference: weathered paint, "
    "wood siding and brick texture, cornices, awnings, display windows full of goods with a dim warm glow from inside, small signs, "
    "planters, cracks in the sidewalk. "
    "Follow the color-block LAYOUT image exactly for composition: every building facade, door, window, sign board, the sidewalk, "
    "curb, the asphalt road, the lawn and the forest edge must stay at the same position and size as its color block. "
    "Front-facing orthographic view like the reference: flat facades facing the viewer, the road runs horizontally, no vanishing point. "
    "Doors are closed. Signs show pictograms only. "
    "Do NOT draw: people, cars, bicycles, street lamps, utility poles, power lines, any road markings or center line, text, letters, "
    "numbers, neon signs. The road is plain dark asphalt with subtle cracks and patches."
)

DESC = {
    0: "Left to right: pine trees at the far left edge; a teal wood-siding video arcade with a joystick pictogram sign board, "
       "a display window showing arcade cabinets inside, and one door; then a gap with pine trees and a red public phone booth on the sidewalk; "
       "at the right edge the start of a cream wood-siding shop.",
    1: "Left to right: at the far left edge a red public phone booth in a gap with pine trees (the booth must be in the left 7 percent of the image); "
       "then a WIDE cream wood-siding photo shop that fills the image from about 13 percent to 67 percent of the width, with a camera pictogram sign; "
       "its single door is at about 33 to 40 percent of the image width (LEFT of the shop's center, exactly over the dark door block in the layout), "
       "a small window to the left of the door and a big display window with cameras and framed photos to the RIGHT of the door; "
       "then a narrow gap showing pines behind (67 to 73 percent); then the left part of a red 1950s-style diner with chrome trim "
       "starting at 73 percent and cut off at the right edge.",
    2: "Left to right: the right end of the cream photo shop; a ONE-TILE gap showing pines behind; a red 1950s-style diner with chrome "
       "trim, an UNLIT drink-cup pictogram sign board, a long window showing stools and a counter, no door; a single pine tree in a narrow gap; "
       "then the left part of a cream hardware store (cut off at the right edge).",
    3: "Left to right: a single pine tree in a narrow gap; a cream wood-siding hardware store with a striped awning, a wrench pictogram sign, "
       "its single door EXACTLY in the middle of the facade with a display window of tools on a pegboard on each side; "
       "a ONE-TILE gap showing pines behind; then the left part of a red-brick building (cut off at the right edge).",
    4: "Left to right: a ONE-TILE gap showing pines behind; a red-brick small-town police station with a star badge pictogram sign, "
       "barred windows, two stone steps up to one central door, a white flagpole on the sidewalk near its right end; "
       "then dense pine forest at the right edge.",
    5: "Left to right: the right part of the red-brick police station with a white flagpole on the sidewalk; then dense pine forest "
       "with a narrow dirt path leading up into the trees from the sidewalk; more pines to the right edge.",
}
LOWER = (" Below the road (all sections): a concrete curb and sidewalk, then an open grass lawn with scattered fallen leaves and NO trees "
         "or objects on it, and a dense row of dark pine trees along the bottom edge fading into fog.")

DARK_PROMPT = (
    "Repaint the FIRST image as its dark 'other side' version, keeping every building, door, window, sign, sidewalk, curb, road and tree "
    "at exactly the same position, size and shape (same composition, same framing, nothing moved). "
    "Use exactly the look of the second image (style reference): negative-film teal-grey tones, almost black, desaturated, "
    "LARGE prominent pale grey dead vine and root clusters climbing up every facade and cracking across the sidewalk, "
    "several big clusters per building; black mirror-like windows, drifting pale ash specks, faint cracks on the road. "
    "Same pixel art style, same outlines. No people, no cars, no text, no neon, no lit windows, no warm light, no red light."
)


def run(prompt, refs, out):
    cmd = ["img-gen", "-p", prompt, "-o", str(out), "-s", f"{GEN[0]}x{GEN[1]}", "--json"]
    for r in refs:
        cmd += ["-i", str(r)]
    r = subprocess.run(" ".join(f'"{c}"' for c in cmd), shell=True, capture_output=True, text=True, encoding="utf-8")
    print(out.name, r.stdout[-200:], r.stderr[-300:], Image.open(out).size if out.exists() else "MISSING")


def prep():
    HDW.mkdir(parents=True, exist_ok=True)
    mock = Image.open(WORK / "map_main_street_layout_mock_hd.png")
    for i, x0 in enumerate(STARTS):
        mock.crop((x0, 0, x0 + SEG, H)).resize(GEN, Image.NEAREST).save(HDW / f"seg{i}_layout.png")


def gen(i, tag=""):
    refs = [HDW / f"seg{i}_layout.png", STYLE / "style_c1_blend_real.png"]
    p = PROMPT + " Contents of this section: " + DESC[i] + LOWER
    if i > 0 and (HDW / f"seg{i-1}_real.png").exists():
        refs.append(HDW / f"seg{i-1}_real.png")
        p += (" The third image is the finished neighbouring section to the LEFT of this one on the same street: match its colors, "
              "lighting, sky, fog, sidewalk, road and lawn exactly so they join seamlessly.")
    run(p, refs, HDW / f"seg{i}_real{tag}.png")


def gen_dark(i, tag=""):
    base = HDW / f"seg{i}_real_fixed.png"
    refs = [base if base.exists() else HDW / f"seg{i}_real.png", STYLE / "style_c2_blend_dark.png"]
    p = DARK_PROMPT
    if i > 0 and (HDW / f"seg{i-1}_dark.png").exists():
        refs.append(HDW / f"seg{i-1}_dark.png")
        p += " The third image is the finished dark version of the section to the left: match its tones and vines exactly."
    run(p, refs, HDW / f"seg{i}_dark{tag}.png")


def load(i, layer):
    p = HDW / f"seg{i}_{layer}_fixed.png"
    p = p if p.exists() else HDW / f"seg{i}_{layer}.png"
    return np.asarray(Image.open(p).convert("RGB").resize((SEG, H), Image.LANCZOS), np.float32)


def stitch(layer):
    F = 24
    xs = np.arange(W, dtype=np.float32)
    acc = np.zeros((H, W, 3), np.float32)
    segs = []
    for i, x0 in enumerate(STARTS):
        s = np.zeros((H, W, 3), np.float32)
        s[:, x0:x0 + SEG] = load(i, layer)
        segs.append(s)
    # 地面带逐行色差匹配：每段按左边已拼好的部分校色（在重叠区取逐行均值差），往右 400px 渐变到 0
    out = segs[0]
    for i in range(1, len(segs)):
        seam = SEAMS[i - 1]
        o0, o1 = STARTS[i], STARTS[i - 1] + SEG
        diff = out[:, o0:o1].mean(axis=1) - segs[i][:, o0:o1].mean(axis=1)
        k = np.ones(25) / 25
        diff = np.stack([np.convolve(diff[:, c], k, mode="same") for c in range(3)], axis=1)
        rowmask = np.clip((np.arange(H) - 384) / 24, 0, 1)[:, None]
        fade = np.clip(1 - (xs - (seam + F)) / 400, 0, 1)[None, :, None]
        b = segs[i] + (diff * rowmask)[:, None, :] * fade
        w = np.clip((xs - (seam - F)) / (2 * F), 0, 1)[None, :, None]
        out = out * (1 - w) + b * w
    img = Image.fromarray(np.clip(out, 0, 255).astype("uint8"))
    img.save(HDW / f"main_street_{layer}_stitched.png")
    print("stitched", img.size)


if __name__ == "__main__":
    c = sys.argv[1]
    tag = sys.argv[3] if len(sys.argv) > 3 else ""
    if c == "prep":
        prep()
    elif c == "gen":
        gen(int(sys.argv[2]), tag)
    elif c == "dark":
        gen_dark(int(sys.argv[2]), tag)
    elif c == "stitch":
        stitch(sys.argv[2])
