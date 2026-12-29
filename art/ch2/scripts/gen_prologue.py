"""第二章序章补图（只用全局 img-gen；端点和 key 由 img-gen 自己读，脚本里没有）。
python art/ch2/scripts/gen_prologue.py [name ...] → art/ch2/work/pro_<name>.png（不入库）
描述全英文、写具体物件；图里不画可读文字。"""
import subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]; W = ROOT / "art/ch2/work"; P = ROOT / "public/assets"
W.mkdir(parents=True, exist_ok=True)
STY = ROOT / "art/concepts/style/style_c1_blend_real.png"


def refs():
    bg = Image.open(P / "backgrounds/map_northridge_outskirts_dark.png").convert("RGB")
    bg.crop((22 * 64, 1 * 64, 38 * 64, 11 * 64)).save(W / "ref_pro_dark.png")
    ez = Image.open(P / "sprites/spr_ezra_c_dark.png").convert("RGBA").crop((0, 0, 96, 144)).resize((672, 1008), 0)
    c = Image.new("RGBA", (1024, 1024), (255, 0, 255, 255)); c.alpha_composite(ez, (176, 8)); c.convert("RGB").save(W / "ref_pro_ezra.png")


S = ("Detailed 2D pixel art game asset in the same style as the reference images: clean dark outlines, crisp hard pixels. "
     "No readable text, letters or numbers, no logos. Original design. ")
MAG = "The background is perfectly flat solid magenta #FF00FF with wide empty magenta gaps between objects, no ground, no cast shadow on the magenta. "
COLD = "Colours are a cold desaturated blue-green grey night palette exactly like the first reference image, no warm colours except where stated. "

J = {
    "cg": ("Edit this pixel art illustration. Keep the composition, camera, the girl in the yellow raincoat, the red caged lamp, the pipes, the frame, the lighting, "
           "the palette and the pixel art style exactly as they are. Only change the boy behind the translucent sheet: he wears NO glasses, he carries NO camera and there is NO strap around "
           "his neck or on his shoulders; his hair is short thick curly dark brown hair; he wears a plain thick grey knitted cardigan with a shawl collar over a cream t-shirt. "
           "His pose, his open palm pressed on the sheet, his worried face with his mouth slightly open, and how pale and faded he looks stay the same. "
           "Also remove the thin branching strands and web-like threads on the sheet and at the right edge, leaving a clean cloudy translucent sheet of photographic film and plain dark wall.",
           [P / "closeups/cg_prologue_wren_ezra_film.png", W / "ref_pro_ezra.png"], "1536x864"),
    "ezra": (S + MAG + "Two versions of the same game sprite side by side with a wide gap, same size, front view. A tall upright rectangular sheet of translucent grey-green photographic film, "
             "like one frame of a giant negative, with one row of small square sprocket holes down its left edge and one down its right edge, held at the top by a slim dark metal bar with two clips. "
             "Behind the film, seen through it, stands the boy of the second reference image, full body from head to shoes, same face, same curly hair, same chibi proportions, grey cardigan, "
             "brown trousers, but with NO camera and NO straps, NO glasses; everything on him is washed out to pale desaturated blue-grey as if half faded, eyes open. "
             "LEFT version: both arms hanging at his sides, mouth closed. RIGHT version: one palm raised and pressed flat against the film, mouth slightly open as if speaking. "
             "The sheet is a flat piece of film, not a tank, not a cocoon, no liquid, no slime, no threads.",
             [W / "ref_pro_dark.png", W / "ref_pro_ezra.png"], "1536x1024"),
    "wall": (S + MAG + COLD + "Top-down RPG map view seen from the south and slightly above. One single long low concrete security wall running perfectly horizontally from the left edge "
             "of the image to the right edge: six identical precast concrete panels of equal width separated by seven identical slim square concrete posts, a flat lighter coping along the top "
             "whose upper surface is visible, below it the front face with stains, small chips and a dark base line. The wall is about one quarter as tall as the image is wide. "
             "Perfectly straight and level, no perspective, no roots, no plants, no barbed wire, no lamps.",
             [W / "ref_pro_dark.png"], "1536x1024"),
    "door": (S + MAG + COLD + "Top-down RPG map view seen from the south and slightly above, front faces perfectly frontal. Four separate objects in one row with wide gaps, bottoms on the same baseline. "
             "(1) a narrow heavy grey steel security gate door, closed, set between two concrete posts, riveted panel, and an electronic card reader box on its right post with a small lit RED lamp. "
             "(2) exactly the same door frame, posts and card reader, but the steel door leaf has slid away and the doorway is open and pitch black inside, and the reader lamp is dark. "
             "(3) a short dark iron post lamp standing on a square bolted foot, about waist high, with a red glass bulb inside a round wire cage on top, switched OFF, the glass dull dark red. "
             "(4) exactly the same post lamp switched ON, the red glass glowing bright red with a pale hot centre, no light rays and no halo.",
             [W / "ref_pro_dark.png"], "1536x1024"),
}


def run(n):
    p, r, s = J[n]; out = W / f"pro_{n}.png"
    a = ["img-gen", "-p", p, "-o", str(out), "-s", s]
    for x in r: a += ["-i", str(x)]
    q = subprocess.run(a, capture_output=True, text=True, encoding="utf-8", errors="replace", shell=sys.platform == "win32")
    print(n, q.returncode, out.exists(), (q.stderr or "")[-300:] if q.returncode else "")


if __name__ == "__main__":
    refs()
    with ThreadPoolExecutor(4) as ex: list(ex.map(run, sys.argv[1:] or J))
