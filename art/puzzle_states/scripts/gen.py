"""谜题状态图出图（img-gen）：每个物件一张表，品红底，左→右依次是各状态。python gen.py [name...]"""
import subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
ROOT = Path(__file__).resolve().parents[3]; W = ROOT / "art/puzzle_states/work"
STY = str(ROOT / "art/concepts/style/style_c1_blend_real.png")
BASE = ("Game sprite sheet in exactly the painted style of the reference (style C: hand-painted pixel-art look, clean dark outlines, warm 1984 autumn palette). "
        "Perfectly flat solid magenta (#FF00FF) background, no shadows on the background, no text. Items evenly spaced in one horizontal row, far apart, not touching, same scale and same camera angle (front view, slightly from above). ")
S = {
 "safelight": ("%s Three-quarters front view of a small darkroom safelight lamp bolted to a wall (a small metal housing with a red glass cover). Two variants side by side. LEFT: ON, the red glass glowing deep red with a soft round red glow halo around it fading out. RIGHT: OFF, the glass cover is dull grey-white, no glow, no halo." % BASE, "ref_garage.png"),
 "garage_lamp": ("%s A garage ceiling light: a bare bulb in a simple white enamel shade hanging on a short cord, seen from the front. Two variants. LEFT: ON, bright warm yellow-white glow with a big soft round halo of light fading outward. RIGHT: OFF, dull glass bulb, no glow." % BASE, "ref_garage.png"),
 "garage_switch": ("%s A wall-mounted light switch plate (old-fashioned toggle switch in a beige plastic plate with two screws), front view, big and clear. Two variants. LEFT: ON, toggle pushed up. RIGHT: OFF, toggle pushed down." % BASE, "ref_garage.png"),
 "breaker": ("%s A rusty old electrical breaker box (grey metal box mounted on a wooden wall, a big lever switch on its front, hinged door open a bit), front view. Three variants side by side. LEFT: ON, lever up and a small green indicator light on. MIDDLE: OFF, lever down, indicator dark. RIGHT: BROKEN, rusted shut, lever stuck half-way, a loose frayed wire hanging out, a few sparks of rust." % BASE, "ref_cabin.png"),
 "gym_bell": ("%s A school gym brass alarm bell: a round brass bell mounted on a short wall bracket with a hammer arm and a pull cord hanging down, side view, big and clear. Two variants. LEFT: IDLE, hanging still. RIGHT: RINGING, the bell tilted, hammer striking, a few curved sound-wave arcs and small motion lines around it (arcs drawn in cream white)." % BASE, "ref_garage.png"),
 "floodlight": ("%s A tall wooden utility pole with a floodlight lamp head at the very top angled slightly forward, a wire running down; the pole is about three times taller than wide, full pole visible from ground to head, standing on grass. Two variants. LEFT: ON, the lamp head blazing white with a bright cone of white light beam shining forward and up from it. RIGHT: OFF, dark dull lamp head, no beam." % BASE, "ref_flood.png"),
}

def one(n):
    p, r = S[n]; out = W / f"{n}_sheet.png"
    for t in range(3):
        subprocess.run(["img-gen.cmd", "-p", p, "-i", STY, "-i", str(W / r), "-o", str(out), "-s", "1536x1024", "--json"], capture_output=True, text=True, encoding="utf-8", errors="replace")
        if out.exists(): print("ok", n, flush=True); return

if __name__ == "__main__":
    ns = sys.argv[1:] or list(S)
    with ThreadPoolExecutor(3) as ex: list(ex.map(one, ns))
