"""GDD #64 第二批互动素材出图（img-gen）。python gen2.py [name ...] [--force]  → ../work/<name>_raw.png
提示词全英文、写具体物件、1984 美国小镇；不写作品名 / 不写"像某某"；图里无可读字。"""
import subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
ROOT = Path(__file__).resolve().parents[3]; W = ROOT / "art/interactions2/work"
STY = str(ROOT / "art/concepts/style/style_c1_blend_real.png")
CU = str(ROOT / "public/assets/closeups/")
C = ("Painted 2D game asset in the style of the style reference (rich hand-painted pixel-art look, clean dark outlines, warm melancholic 1984 American small-town palette). "
     "No readable text, letters or numbers anywhere; no real brands or logos. ")
MAG = "Everything outside the object is perfectly flat solid magenta (#FF00FF), no shadow or gradient on the magenta. "
MASCOT = ("The mascot 'Little Mist' is an ORIGINAL character, not based on any existing mascot: a single soft round puff of pale blue-grey fog, "
          "plump and slightly squashed like a cotton ball, with a fluffy cloud-like outline, two small round black bead eyes with tiny white highlights set low and wide apart, "
          "NO mouth, NO nose, NO arms or legs, a tiny wisp of mist curling up on top and a little wisp tail at the bottom. Expressions come only from the eyes, eyebrows and body shape. ")
S = {
 "pickup_slip": (C + "Close-up of a 1984 American small-town photo lab pick-up slip lying on a worn wooden shop counter under a warm brass lamp: a rectangular cream carbon-copy receipt with a perforated tear-off stub on the left, a printed border, a few empty fill-in lines drawn as plain ruled lines, and in the lower right a large empty white rectangular box (completely blank, no digits, no writing) with a thin printed frame. A stack of film canisters, a pencil and an envelope at the edges. The slip faces the camera, flat and large, filling about half the frame. Cinematic 3:2 composition.", [CU + "/cu_photo_shop_pickup.png"], "1536x1024"),
 "arcade_sticker": (C + "Close-up of the back of a 1984 American small-town arcade cabinet pulled away from the wall: bare scuffed plywood back panel with a ventilation grille, a black power cord with a plug, dust and a cobweb, and in the middle a rectangular white repair-service sticker with a thin colored border, a small blank barcode-like strip and a large completely empty white box in its lower part (no digits, no writing), the sticker slightly peeling at one corner. Dim warm light from the side. Cinematic 3:2 composition.", [CU + "/cu_backroom_arcade.png"], "1536x1024"),
 "mascot_sheet": (C + MAG + MASCOT + "Keep the exact mascot design of the reference image (sticker sheet, first sticker), but without the white sticker border and without the glossy shine, just the flat painted mascot, with a thin wispy curl on top (not a thick swirl). A character expression sheet on magenta: six poses of the same mascot in two rows of three with wide gaps, all the same size, front view: 1) neutral calm, 2) happy with eyes curved into upward arcs, 3) sleepy with eyes as half-closed lines and a tiny floating zzz-like bubble made of small round puffs (no letters), 4) surprised with wide round eyes and the body puffed bigger, 5) sad with droopy eyebrows and a small tear drop, 6) winking with one eye closed and a small sparkle star.", [str(W / "mascot_stickers_raw.png")], "1536x1024"),
 "mascot_stickers": (C + MAG + MASCOT + "Six die-cut glossy vinyl collectible stickers in two rows of three with wide gaps, each with a thick white border, a subtle shine, front view, same size: 1) the mascot smiling with happy arc eyes, 2) the mascot wearing a tiny knitted nightcap, sleeping, 3) the mascot riding on a small red-and-white rocket, 4) the mascot holding a little vintage camera, 5) the mascot with a small flashlight beam, 6) a RARE one: the mascot all in shiny gold holographic foil with sparkles, on a star-shaped sticker.", [STY], "1536x1024"),
 "mascot_stickers2": (C + MAG + MASCOT + "Keep the exact mascot and sticker style of the reference image (die-cut glossy vinyl collectible sticker, thick white border, subtle shine). Two stickers in one horizontal row with a wide gap, same size, front view, 1984 American small-town arcade collectible: LEFT: the mascot yawning, a wide open round mouth (empty inside, only a hint of mist), eyes squeezed shut, a tiny hand-less stretch; RIGHT: the mascot sitting calmly in a 1984 photo darkroom under a small round red safelight bulb, the whole mascot tinted soft red, eyes relaxed half-closed, a glowing red bulb with a short hanging cord above it.", [str(W / "mascot_stickers_raw.png")], "1536x1024"),
 "sticker_machine": (C + MAG + "Two poses of the same small countertop sticker vending machine from a 1984 American arcade, standing side by side on magenta with a wide gap, same scale, front view: a squat boxy red enamel metal machine with a round glass dome on top full of colorful blank sticker sheets, a chrome coin slot with a round turn knob, a small blank rounded label plate, and a dispensing slot at the bottom. LEFT: idle, slot empty. RIGHT: dispensing, a single colorful sticker sheet sticking out of the bottom slot, the dome lit warm yellow, small lines of motion around the knob.", [STY], "1536x1024"),
 "radio_states": (C + MAG + "Two poses of the same 1984 American tabletop AM/FM radio, side by side on magenta with a wide gap, same scale, front view: a boxy cream-and-brown plastic receiver with a woodgrain end panel, a wide horizontal tuning dial window with blank tick marks (no numbers), a big round tuning knob on the right, a smaller volume knob on the left, a speaker grille with horizontal slots, and a telescopic chrome antenna angled up. LEFT: switched off, dial window dark grey glass. RIGHT: switched on, dial window glowing warm amber with a red needle, a soft glow, and a few small curved sound-wave arcs around the speaker.", [STY], "1536x1024"),
}
PH = ("A 1984 instant-camera snapshot photograph, square, slightly faded, with a thin white border, shot at dusk in a 1984 American small town with painted pixel-art look matching the style reference; muted warm palette with a hint of cool grey fog. No readable text. ")
PHOTOS = {
 "photo_secret_glow_scrawl": "A brick alley wall behind a hardware store, and on it a scrawl of strange glowing symbols painted in fluorescent green-yellow paint, circles and triangles and zig-zag lines (abstract, not letters), glowing brightly as if lit by a camera flash in the dark, dumpster and drainpipe beside.",
 "photo_secret_stain_figure": "A peeling plaster wall in an empty corridor with a large dark water stain on it that forms the silhouette of a tall thin standing figure with long arms, damp streaks running down, a bare bulb hanging at the side.",
 "photo_secret_window_reflection": "A small-town shop window at dusk showing the empty street reflected in the glass, and in the reflection, standing in the middle of the street behind the photographer, a dark still silhouette of a person with no face; but the real street in front is completely empty.",
 "photo_secret_puddle_sky": "A rain puddle on cracked asphalt beside a curb, and the reflection in the puddle shows a pale grey-teal sky with a tall water tower and a bare tree that do not exist in the real sky above, which is plain evening orange.",
 "photo_secret_fog_handprint": "The inside of a parked 1984 sedan's foggy rear window at night, with a single child-sized handprint wiped clear in the condensation and a faint pale eye shape visible behind it, street light glow outside.",
 "photo_secret_empty_swing": "An empty school playground at dusk with a swing set; one swing is swinging mid-air by itself as if just pushed, motion blurred, and a faint small pale shape sits on the seat; the rest of the yard is still, fog creeping over the ground.",
}
for k, v in PHOTOS.items():
    S[k] = (C + PH + v, [CU + "/photo_darkroom.png"], "1024x1024")

def one(n):
    p, refs, sz = S[n]; out = W / f"{n}_raw.png"
    cmd = ["img-gen.cmd", "-p", p, "-o", str(out), "-s", sz, "--json"]
    for r in refs: cmd += ["-i", r]
    for t in range(2):
        subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
        if out.exists(): print("ok", n, flush=True); return
    print("FAIL", n, flush=True)

if __name__ == "__main__":
    ns = [a for a in sys.argv[1:] if not a.startswith("--")] or list(S)
    if "--force" not in sys.argv: ns = [n for n in ns if not (W / f"{n}_raw.png").exists()]
    with ThreadPoolExecutor(4) as ex: list(ex.map(one, ns))
