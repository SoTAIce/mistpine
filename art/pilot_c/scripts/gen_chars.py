"""角色精灵表：从 lineup.png 裁出每个孩子当身份参考，用 img-gen 按 C1 画风出 4 方向 × (站立 + 行走 4 帧) 的表。

python gen_chars.py ref              裁参考图
python gen_chars.py gen <name> [tag]  生成 work/chars/<name>_sheet<tag>.png
"""
import subprocess
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "art/pilot_c/work/chars"
LINEUP = ROOT / "art/concepts/lineup.png"
C1 = ROOT / "art/concepts/style/style_c1_blend_real.png"

# lineup.png 从左到右：西奥、琼、菲利克斯、以斯拉、雷恩（style_guide 4.2）
CROPS = {"theo": (20, 120, 260, 740), "joan": (300, 120, 530, 740), "felix": (580, 50, 850, 740),
         "ezra": (850, 140, 1095, 740), "wren": (1115, 120, 1360, 740)}

DESC = {
    "theo": "a small, skinny, worried-looking boy with a faded red baseball cap, light blue zip-up windbreaker jacket, khaki trousers, "
            "white sneakers, hugging a clipboard to his chest, a canvas messenger bag slung across his body. "
            "His face is clean and young: NO glasses, NO mustache, NO beard, no dark marks on the face; thin light-brown eyebrows, "
            "small dark eyes, light skin, a small worried frown. Keep the face simple and clearly readable",
    "joan": "a Black girl with two long braids, round glasses, orange turtleneck, blue denim overalls with rolled cuffs, "
            "green pouch on a belt, a walkie-talkie with a long antenna, brown shoes",
    "felix": "a tall skinny boy with spiky messy black hair, open light-blue denim jacket over a cream t-shirt, dark jeans, red sneakers, "
             "a slingshot in his back pocket",
    "ezra": "a boy with curly dark brown hair, chunky grey knit cardigan, a camera on a red strap around his neck, dark brown trousers, brown shoes",
    "wren": "a pale girl with long grey hair under a yellow raincoat hood, long yellow raincoat with big pockets, white rubber boots",
    "afterimage": "an ORIGINAL eerie creature: a very tall, thin, pale grey-white humanoid figure with overly long thin limbs, "
                  "slightly hunched, no face at all, its head is a soft glowing ball of white light, ragged pale skin texture, "
                  "no clothes, no mouth, no claws, not resembling any existing movie monster",
}

LAYOUT = (
    "Sprite sheet laid out as a strict grid of 4 rows and 5 columns on a perfectly flat solid magenta (#FF00FF) background. "
    "Row 1: facing down toward the viewer (front view). Row 2: facing left (side view). Row 3: facing right (side view). "
    "Row 4: facing up, away from the viewer (back view). In every row, column 1 is a neutral standing pose and columns 2-5 are "
    "a 4-frame walk cycle (contact, passing, opposite contact, passing). "
    "Exactly the same character, same proportions, same size and same colors in all 20 frames; full body visible; "
    "all figures evenly spaced, not touching, feet on the same baseline within a row. No shadows on the background, no ground, no text."
)


def ref():
    OUT.mkdir(parents=True, exist_ok=True)
    im = Image.open(LINEUP).convert("RGB")
    for n, box in CROPS.items():
        im.crop(box).save(OUT / f"ref_{n}.png")


def gen(name, tag=""):
    out = OUT / f"{name}_sheet{tag}.png"
    style = ("Pixel art game character sprites in exactly the art style of the street reference painting: crisp pixels, clean dark outlines, "
             "muted autumn palette, stylized proportions with head-to-body ratio about 1:4, simple readable shapes. ")
    if name == "afterimage":
        p = style + "The character is " + DESC[name] + ". " + LAYOUT + " The first image is the style reference."
        refs = [C1]
    else:
        p = (style + "The character is " + DESC[name] + ", a kid of about 12 in 1984. Keep the exact outfit, colors and hairstyle "
             "of the character design reference (the first image). " + LAYOUT + " The second image is the style reference.")
        refs = [OUT / f"ref_{name}.png", C1]
    cmd = ["img-gen", "-p", p, "-o", str(out), "-s", "1376x768", "--json"]
    for r in refs:
        cmd += ["-i", str(r)]
    r = subprocess.run(" ".join(f'"{c}"' for c in cmd), shell=True, capture_output=True, text=True, encoding="utf-8")
    print(name, r.stdout[-300:], r.stderr[-300:])


if __name__ == "__main__":
    if sys.argv[1] == "ref":
        ref()
    else:
        gen(sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else "")
