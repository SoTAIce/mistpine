"""第三章第三批出图（只用全局 img-gen；端点和 key 由 img-gen 自己从环境读，脚本里没有）。
python art/ch3/scripts/refs3.py
python art/ch3/scripts/gen3.py name [name ...] [--force]  → art/ch3/work/<name>.png（不入库）
描述全英文、写具体物件、1984 年美国小镇；不写作品名；图里不画可读文字。"""
import subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]; W = ROOT / "art/ch3/work"; P = ROOT / "public/assets"
sys.path.insert(0, str(Path(__file__).resolve().parent))
from gen import S, MAG, PROP, SHEET, STY  # noqa: E402
from gen2 import CU, CUREF  # noqa: E402

RESCUED = ("one thick bright pure-white lock of hair falling across the front of his curly brown hair (visible from the front, both sides and the back), "
           "his fingers ending in pale see-through bluish-white fingertips")

# name: (prompt, [refs], size)
J = {
    "b3_ezra": ("This image is a finished sprite sheet of one boy: 4 rows by 5 columns on flat magenta #FF00FF. Redraw it keeping the exact same layout, "
                "the same 20 poses, the same boy, face shape, body proportions, clothes, camera with red straps, colors, pixel art style and magenta background. "
                "Only make these changes in every frame: add " + RESCUED + "; his skin a little paler and tired; his eyes narrowed, squinting against bright light. "
                "Do not add glasses, do not add text.", [W / "ref3_ezra_sheet.png"], "1536x1024"),
    "b3_carry": (S + "Game character sprites in exactly the pixel art style and proportions of the reference images. The first reference shows a teenage girl "
                 "(short dark hair with a purple streak, black leather jacket, green work apron, rolled blue jeans, black boots). The second reference shows a boy "
                 "(curly brown hair, grey-beige cardigan, brown trousers, brown shoes). Draw the girl CARRYING the boy piggyback on her back: his arms loosely around her shoulders, "
                 "his legs held under her arms, his tired head resting on her shoulder, his eyes half closed, " + RESCUED + ". The girl has both hands behind her holding his legs "
                 "and holds NO crowbar and no other object. Exactly the same two people in all 20 frames. " + SHEET.replace("Same person", "Same two people"),
                 [W / "ref3_marlene_sheet.png", W / "ref3_ezra_fb.png"], "1536x1024"),
    "b3_sit": (S + MAG + "Two separate game sprites side by side with a very wide gap, in exactly the pixel art style of the reference images. "
               "The boy is the one in the first reference (curly brown hair, grey-beige cardigan with red camera straps, brown trousers, brown shoes), with " + RESCUED + ". "
               "LEFT: the boy sitting down on the ground facing the viewer, legs bent in front of him, shoulders slumped, hands resting on his knees, eyes narrowed against the light, a small tired smile. "
               "RIGHT: the dark wooden armchair of the second reference seen from BEHIND exactly as drawn there, now with the boy sitting in it facing away from the viewer: "
               "the back of his curly head with the white lock and the tops of his shoulders show above the chair back, his feet show below between the chair legs.",
               [W / "ref3_ezra_fb.png", W / "ref3_chair.png"], "1536x1024"),
    "b3_membrane": (S + MAG + PROP + "Three versions of the same object side by side with wide gaps, all the same size: a tall free-standing BRASS photographic film drying rack "
                    "(two slim brass uprights on flat feet and a brass top bar with clips) with ONE large rectangular sheet of translucent photographic film stretched on it, "
                    "like a huge half-developed negative, with a small row of sprocket holes along its left and right edges. "
                    "LEFT: the film is cloudy milky grey-amber, and only a very faint soft shadow of a standing boy with curly hair can be made out in its middle. "
                    "MIDDLE: the film is thin and nearly clear, and the pale shadow image of the standing curly-haired boy is much clearer. "
                    "RIGHT: the film has been unclipped at the bottom and has rolled itself up in a loose curl under the top bar; the rack below is empty and nobody is in it. "
                    "It is a sheet of photographic film, not a cocoon, not flesh, not skin, not a web, no slime, no liquid, no water tank.",
                    [STY, W / "ref3_ezra_fb.png"], "1536x1024"),
    "b3_ribbons": (S + MAG + "Seven separate long vertical strips of ordinary 35mm photographic negative film, side by side in one row with very wide magenta gaps, all the same length "
                   "(almost the full image height) and the same narrow width. Each strip is dark brown-grey film with two columns of tiny square sprocket holes and a column of "
                   "small square frames; inside the frames a blurred pale portrait of one person, the same person repeated down that strip. Strip 1: a woman with cropped hair. "
                   "Strip 2: a man with a mustache. Strip 3: a tall thin young man. Strip 4: a woman with glasses. Strip 5: a heavy man with a flat cap. "
                   "Strip 6: a woman with her hair in a bun. Strip 7: a big broad man in a uniform shirt. Each strip hangs straight with a small brass weight clip at its bottom end. "
                   "Flat strips, no vines, no tentacles, no slime.", [STY], "1536x1024"),
    "b3_props": (S + MAG + PROP + "Seven separate objects arranged in two rows with very wide gaps. Top row, left to right: (1) a large brass spoked valve wheel on top of a short thick "
                 "iron valve stem with a bolted round flange at its base, dull and rusted, with a small white chalk handprint on the rim; (2) the same valve wheel after being turned: "
                 "brighter scraped brass, rust flakes around the flange, the wheel rotated a quarter turn and sunk lower on the stem; (3) a squat old electric water pump motor with a ribbed "
                 "dark green housing, a belt wheel and a small red indicator lamp lit, with a few short curved white vibration lines on both sides; (4) exactly the same pump motor stopped, "
                 "indicator lamp dark, no vibration lines. Bottom row, left to right: (5) a short iron post with a bolted foot holding up a long black iron hook bar that reaches out to the left, "
                 "its big hooked end pointing down; (6) the same iron post with the hook bar knocked off and lying flat on the ground beside it; "
                 "(7) a single glass soda bottle from 1984 full of orange soda with a plain blank paper label and a metal cap.", [STY], "1536x1024"),
    "cg_final": (S + "A full-screen story illustration shaped like a warm colour snapshot photograph with a thin plain white paper border, wide landscape composition. "
                 "Six friends gathered around a green felt pool table in a small cozy wood-panelled back room with a hanging lamp, all six looking at the camera, calm and happy, "
                 "all clearly visible with their whole heads, none hidden. The reference image shows exactly these six people, in this left to right order, as face portraits above and full figures below; "
                 "draw each one faithfully with the same face, hair, skin tone and clothes. In the photo, from left to right: (1) a boy in a faded red baseball cap and light blue zip jacket, standing; "
                 "(2) a Black girl with two long braids, round glasses, orange turtleneck and denim overalls, standing; (3) a boy with spiky black hair, a cheeky grin, denim jacket over a cream t-shirt, "
                 "leaning on the table; (4) a small very pale girl with long ash-grey hair in a yellow hooded raincoat, standing just behind the table; "
                 "(5) a taller teenage girl with short dark hair, black leather jacket over a green apron, arms folded; (6) a boy with curly brown hair and " + RESCUED +
                 ", grey-beige cardigan, camera on red straps, sitting on a wooden chair at the right end of the table. Exactly six people, no seventh person, no ghosts, "
                 "no grey spots, no double exposure, no costumes. Poster-free walls, no writing anywhere.", [W / "ref3_six.png", STY], "1536x1024"),
    # ───── P2：西奥的手、第一批欠的特写和装饰 ─────
    "cu_theo_hand_root": (CU + "Close view of a teenage boy's right hand resting palm up on the worn green felt of a pool table under a warm lamp, a light blue jacket cuff at the edge: "
                          "all five fingers have turned a flat ashen silver-grey, like an underdeveloped black-and-white photograph, from the fingertips down to exactly where each finger joins the palm; "
                          "the palm and wrist keep a normal warm skin colour. A few blank character sheet papers and one twenty-sided die nearby. No blood, no wounds, no veins, no black tendrils.",
                          CUREF, "1536x1024"),
    "cu_theo_hand_scar": (CU + "Close view of the same teenage boy's right hand resting palm up on a wooden porch railing in pale early morning light, a light blue jacket cuff at the edge: "
                          "normal warm skin everywhere except the very tips of the five fingers, which keep a small soft ashen silver-grey mark like a faded scar. Calm, quiet, hopeful mood. "
                          "No blood, no wounds, no veins.", CUREF, "1536x1024"),
    "cu_hess_ledger": (CU + "Looking down at a thick green cloth-bound hardware store account ledger lying open on a worn wooden counter: ruled columns, many rows of short illegible handwritten "
                       "entries in blue-black ink, the very first row at the top of the left page circled once in red pencil with a small drawing of a light bulb beside it, "
                       "a yellow pencil and a few loose screws nearby.", CUREF, "1536x1024"),
    "cu_hess_badge": (CU + "Looking down at a worn laminated work identification badge from 1982 on a canvas lanyard lying on a grey steel surface: the badge has a small photo area showing only "
                      "a blurred faceless shoulder silhouette, a few short dashes instead of writing, a coloured stripe along the top, scratched plastic, a metal clip.", CUREF, "1536x1024"),
    "cu_ezra_vol2_map": (CU + "Looking down at an open home-made fantasy game notebook drawn by a child: a two-page hand-drawn map of a small town in coloured pencil, little houses, a water tower, "
                         "a river with a bridge, pine forest, a railway, a tall grey stone tower drawn with shading at the edge, dotted paths; pencils, an eraser and two dice on the desk. "
                         "No labels, no letters.", [STY, P / "closeups/cu_ezra_desk_notebook.webp"], "1536x1024"),
    "cu_ezra_close_rule": (CU + "Looking down at the last page of a child's home-made game notebook on lined paper: a short numbered-looking list drawn as five illegible pencil lines, "
                           "each with a small round bullet, the last line boxed and underlined twice in red pencil, beside it a small doodle of a camera shutter closing and a small doodle "
                           "of a lamp switched off. A pencil stub.", [STY, P / "closeups/cu_ezra_desk_notebook.webp"], "1536x1024"),
    "cu_iron_box_false_bottom": (CU + "Close view of a small grey iron cash box open on a darkroom bench under a red safelight: its thin false bottom plate has been lifted and leans against the side, "
                                 "revealing in the hidden compartment one black 35mm film canister with a strip of blank masking tape on it.", CUREF, "1536x1024"),
    "b3_decor": (S + MAG + PROP + "Separate objects with very wide gaps, two rows. Top row: (1) a parked small yellow industrial forklift seen in side view, forks facing left; "
                 "(2) a cluster of three old steel oil drums, one blue, one rust red, one grey, standing together. Bottom row: (3) one very long, low hanging paper party banner "
                 "strung on a sagging string: a row of small orange and cream paper flags painted with simple pumpkins, leaves and stars, no letters.", [W / "ref3_ezra_fb.png", STY], "1536x1024"),
    # ───── clues.json 引用、之前缺的 4 张线索图 ─────
    "cu_dark_phone_receiver": (CU + "Close view inside a dark street telephone booth in an eerie cold blue-grey monochrome night, no warm colours: a black payphone handset hangs off the hook, "
                               "swinging on its twisted metal cord, the coin box and blank round dial behind it, faint frost on the glass, grey dust motes floating. Nobody there.",
                               [STY, P / "closeups/cu_police_evidence_door.webp"], "1536x1024"),
    "card_halloween_calendar": (CU + "A square close-up of a paper wall calendar hanging on a library wall beside bookshelves: an autumn illustration of a pumpkin field on the top half, "
                                "below it a month grid of empty boxes with tiny illegible dashes, the very last box of the last full row circled heavily in red pencil, "
                                "a small pumpkin doodle next to it.", CUREF, "1024x1024"),
    "card_wednesday_window": (CU + "A square close-up of a torn page from a pocket notebook lying on a car dashboard at night: a quick pencil sketch of a chain-link gate and a box truck, "
                              "a hand-drawn clock face without numerals with the hands pointing to nine o'clock and a short shaded ten-minute wedge, a red pencil underline, "
                              "a ballpoint pen beside it.", CUREF, "1024x1024"),
    "card_daniel_plates": (CU + "A square close-up of three old glass photographic plates lying fanned out on a light table: each plate shows a white-on-dark hand-drawn plan of underground "
                           "corridors and rooms beneath a water tower, simple lines and boxes, no lettering, one plate corner cracked.", CUREF, "1024x1024"),
}


def one(n):
    p, refs, sz = J[n]; out = W / f"{n}.png"
    if out.exists() and "--force" not in sys.argv:
        print("skip", n); return
    before = out.stat().st_mtime if out.exists() else 0
    cmd = ["img-gen.cmd", "-p", p, "-o", str(out), "-s", sz]
    for r in refs:
        cmd += ["-i", str(r)]
    for t in range(3):
        r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
        if out.exists() and out.stat().st_mtime > before:
            print("ok", n, flush=True); return
        # 失败信息里可能带端点地址，只打退出码
        print("retry", n, r.returncode, flush=True)
    print("FAIL", n, flush=True)


if __name__ == "__main__":
    W.mkdir(exist_ok=True)
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(one, [a for a in sys.argv[1:] if not a.startswith("--")]))
