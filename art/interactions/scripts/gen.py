"""GDD #64 第一批互动素材出图（img-gen）。python gen.py [name ...]  → work/<name>_raw.png
描述全英文、写具体物件、注明 1984 年美国小镇；不写作品名 / 不写"像某某"；图里不画可读文字。"""
import subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
ROOT = Path(__file__).resolve().parents[3]; W = ROOT / "art/interactions/work"
STY = str(ROOT / "art/concepts/style/style_c1_blend_real.png")
C = ("Painted 2D game asset in the style of the style reference (rich hand-painted pixel-art look, clean dark outlines, warm melancholic 1984 American small-town palette). "
     "No readable text, letters or numbers anywhere; no real brands or logos. ")
MAG = "Everything outside the object is perfectly flat solid magenta (#FF00FF), no shadow or gradient on the magenta. "
PIX = ("Chunky 8-bit video-game pixel art, very large square pixels, flat colors, limited palette of 8 colors, hard edges, no anti-aliasing, no gradients, no outlines glow. ")
S = {
 "arcade_cabinet": (C + MAG + "Front view of a whole upright arcade cabinet from a 1984 American small-town arcade, standing straight, symmetrical: wooden side panels with worn peeling star-shaped stickers, a bulky CRT monitor bezel in dark plastic with a TALL NARROW portrait-orientation screen opening (clearly taller than wide, height about 1.35 times its width, like a monitor rotated on its side), with the cabinet body narrow and tall around it, a slanted control panel below with one joystick and two big round buttons, a coin door with two coin slots and red lit coin buttons, a blank marquee box on top (no lettering). The screen glass area inside the bezel is filled with perfectly flat solid magenta (#FF00FF) too.", [STY], "1024x1536"),
 "rocket_sprites": (PIX + "A sprite sheet on a flat solid magenta (#FF00FF) background, six sprites in one horizontal row with wide gaps, all the same scale, top-down view: 1) a small white and red rocket pointing up with a tiny flame, 2) a collectible machine part (a yellow gear with a bolt), 3) a grey cratered asteroid, 4) explosion frame one (small yellow-white burst), 5) explosion frame two (large orange burst with debris), 6) explosion frame three (fading grey-red smoke puffs). Every sprite is crisp pixel art and sits fully inside its own cell.", [], "1536x1024"),
 "arcade_attract": (PIX + "A full-screen portrait title screen for an original 8-bit arcade game about a small rocket that collects spare machine parts: dark navy starfield with scrolling star dots, a big pixel rocket in the middle flying upward carrying a small envelope, a few yellow gears floating around it, a few grey asteroids at the edges, and an empty rectangular banner shape at the top (blank, no lettering) and a blinking blank bar at the bottom (no lettering). Portrait 3:4. No text at all.", [], "1024x1536"),
 "arcade_gameover": (PIX + "A full-screen portrait game-over screen for an original 8-bit arcade game: dark navy starfield, in the middle the small pixel rocket broken apart in an explosion with scattered gears and rocket fragments drifting, a few grey asteroids, and an empty rectangular score panel with a thick pixel border in the lower third (blank inside, no lettering). Portrait 3:4. No text at all.", [], "1024x1536"),
 "arcade_medals": (C + MAG + "Three small commemorative arcade medals in one horizontal row with wide gaps, each a round enamel badge on a short ribbon, front view, same scale: LEFT: a dull dusty grey medal covered in a layer of dust and cobweb with a small sleeping rocket emblem; MIDDLE: a shiny gold medal with a rocket heavily loaded with many tiny gears and parts emblem; RIGHT: a plain bronze medal with an empty open hand emblem (empty palm). No text.", [STY], "1536x1024"),
 "payphone_dialpad": (C + MAG + "Front view, straight on, of the metal faceplate of a 1984 American public payphone dial pad: a brushed steel rectangular plate with four screws, a twelve-button keypad arranged in 4 rows by 3 columns of large square chrome buttons, each button's top face completely blank and smooth (no digits, no symbols, no letters), small scratches and grime, a slim coin slot and a small blank rectangular cutout above the keypad. Portrait orientation.", [STY], "1024x1536"),
 "phone_booth_ring": (C + MAG + "Three poses of the same red 1980s American street telephone booth, copied exactly from the reference image (red frame, glass panes, white blank sign box at the top), standing on magenta in one horizontal row with wide gaps, same scale, front view: LEFT: standing still and upright; MIDDLE: ringing, the whole booth tilted slightly to the left, with a few small curved motion lines on both sides and a warm yellow glow in its window panes; RIGHT: ringing, the whole booth tilted slightly to the right, with motion lines on both sides and a warm yellow glow in its window panes.", [str(W / "ref_booth.png")], "1536x1024"),
 "touch_icons": (C + MAG + "Two flat game UI icons on magenta, one beside the other, same size, thick dark brown outlines (#34302c), simple and bold, lit state: LEFT: a hand with the index finger pointing (an interact hand) filled cream with warm amber glow highlights; RIGHT: a magnifying glass (a lens with a short handle) filled cream with the glass lit warm amber. Each icon fits within a square, centered, with generous gap.", [STY], "1536x1024"),
 "gray_phone_blank": (C + "Close-up of a beige wall-mounted rotary telephone in a 1984 American suburban house hallway, a yellow sticky note stuck on the wall beside it that is completely blank, flat and clean, large, facing the camera with a wide empty paper area (no writing, no marks at all on the note, just faint pencil-grid texture of paper). Warm dim light, wood paneling, a coat hanging at the edge. Cinematic 3:2 composition.", [str(ROOT / "public/assets/closeups/cu_gray_phone_numbers.png")], "1536x1024"),
}

def one(n):
    p, refs, sz = S[n]; out = W / f"{n}_raw.png"
    cmd = ["img-gen.cmd", "-p", p, "-o", str(out), "-s", sz, "--json"]
    for r in refs: cmd += ["-i", r]
    for t in range(3):
        subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
        if out.exists(): print("ok", n, flush=True); return
    print("FAIL", n, flush=True)

if __name__ == "__main__":
    ns = [a for a in sys.argv[1:] if not a.startswith("--")] or list(S)
    if "--force" not in sys.argv: ns = [n for n in ns if not (W / f"{n}_raw.png").exists()]
    with ThreadPoolExecutor(4) as ex: list(ex.map(one, ns))
