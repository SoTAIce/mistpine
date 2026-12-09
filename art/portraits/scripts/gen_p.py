"""对白头像重画（img-gen）。python gen_p.py [name ...] [--force] → ../work/<name>_raw.png
参考图 = 新精灵正面帧（../work/ref/）；提示词英文、1984 American small town、写具体长相。"""
import subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
ROOT = Path(__file__).resolve().parents[3]; W = ROOT / "art/portraits/work"; R = W / "ref"
STY = str(ROOT / "art/concepts/style/style_c1_blend_real.png")
C = ("Painted 2D game dialogue portrait in the style of the style reference (rich hand-painted pixel-art look, clean dark outlines, warm melancholic 1984 American small-town palette). "
     "The person looks exactly like the character in the other reference image (same face, hair, clothes, colors), redrawn as a large head-and-shoulders bust portrait facing slightly toward the viewer. "
     "No readable text or numbers; no logos. Everything outside the figures is perfectly flat solid magenta (#FF00FF), no shadow, no frame. ")
# name: (sprite key, description, expressions)
K = {
 "theo": ("spr_theo_c", "A 12-year-old boy in a faded red baseball cap, short brown hair under it, light blue jacket over a collared shirt, worried serious eyes, thin eyebrows, no glasses, no mustache.", ["neutral (calm, slightly serious)", "worried (eyebrows raised and pinched, lips pressed)", "scared (wide eyes, mouth slightly open)", "happy (a small genuine smile)"]),
 "june": ("spr_june_c", "A 12-year-old girl with dark brown skin, two long braids, round glasses, an orange sweater with a blue denim overall strap, a small walkie-talkie antenna at her shoulder, sharp clever eyes.", ["neutral (alert, composed)", "angry (frowning, narrowed eyes)", "scared (wide eyes behind the glasses)", "happy (bright grin)"]),
 "felix": ("spr_felix_c", "A 12-year-old boy with messy spiky black hair, tan skin, a blue denim jacket over a white tee, a cheeky easy-going look.", ["neutral (relaxed half smile)", "happy (big laugh)", "worried (brows up, uneasy)", "scared (wide eyes, mouth open)"]),
 "ezra": ("spr_ezra_c", "A 13-year-old boy with fluffy curly brown hair, round friendly face, a grey knitted cardigan, a red camera strap around his neck, gentle thoughtful eyes.", ["neutral (gentle, thoughtful)", "scared (wide frightened eyes, pale)"]),
 "wren": ("spr_wren_c", "A small pale girl, long grey hair, a bright yellow raincoat hood up, large dark-ringed solemn eyes, very pale skin, quiet and unreadable.", ["neutral (still, solemn)"]),
 "ruth": ("spr_npc_ruth_gray_c", "A tired middle-aged woman in her forties, brown hair in a bun, tan knitted cardigan over a navy collar, worry lines, kind but strained eyes.", ["neutral (tired, worried)"]),
 "sheriff_caldwell": ("spr_sheriff_caldwell_c", "An older woman county sheriff, grey hair under a wide brown campaign hat with a gold star badge, brown uniform shirt with a shoulder radio, stern weathered face.", ["neutral (stern, guarded)"]),
 "dr_fenn": ("spr_npc_dr_fenn_c", "An elderly man, thin white hair, round wire glasses, grey cardigan over a white shirt and dark tie, gentle but evasive eyes.", ["neutral (polite, calm)"]),
 "harvey_pike": ("spr_npc_harvey_pike_c", "An old photographer-shop owner, brown felt hat, full white beard, round glasses, tan shirt and a stained brown leather apron, warm crinkled eyes.", ["neutral (mild, observant)"]),
 "gus": ("spr_npc_gus_albright_c", "A burly bearded man in his thirties, wavy brown hair, thick brown beard, a wooden bead necklace, a green work jacket over a black tee with a small rocket print, tired kind eyes.", ["neutral (tired, friendly)"]),
 "otis": ("spr_npc_otis_miller_c", "A stocky bald elderly school janitor with grey fringe, bushy eyebrows, a pencil behind his ear, grey work coveralls, grumpy deep-set eyes.", ["neutral (grumpy, wary)"]),
 "lydia": ("spr_npc_lydia_chen_c", "A young woman in her thirties, black hair in a ponytail with side bangs, white lab coat over a pale blue shirt with an ID badge on a lanyard, focused intelligent eyes.", ["neutral (focused, calm)"]),
 "marlene": ("spr_marlene_c", "A 17-year-old girl with short dark hair, black jacket over a teal shop apron, a crowbar at her side out of frame, defiant tired eyes.", ["neutral (defiant, guarded)"]),
}
def prompt(n):
    ref, d, ex = K[n]
    if len(ex) == 1: lay = f"One single portrait, centered, expression: {ex[0]}."
    elif len(ex) == 2: lay = f"Two portraits of the same person in one horizontal row with a wide gap, same size: LEFT {ex[0]}; RIGHT {ex[1]}."
    else: lay = f"Four portraits of the same person in a 2 by 2 grid with wide gaps, same size, reading left to right then top to bottom: 1) {ex[0]}; 2) {ex[1]}; 3) {ex[2]}; 4) {ex[3]}."
    return C + d + " " + lay, [STY, str(R / f"{ref}.png")]
def one(n):
    p, refs = prompt(n); out = W / f"{n}_raw.png"
    cmd = ["img-gen.cmd", "-p", p, "-o", str(out), "-s", "1024x1024" if len(K[n][2]) < 2 else "1536x1024", "--json"]
    for r in refs: cmd += ["-i", r]
    for t in range(2):
        subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
        if out.exists(): print("ok", n, flush=True); return
    print("FAIL", n, flush=True)
if __name__ == "__main__":
    ns = [a for a in sys.argv[1:] if not a.startswith("--")] or list(K)
    if "--force" not in sys.argv: ns = [n for n in ns if not (W / f"{n}_raw.png").exists()]
    with ThreadPoolExecutor(4) as ex: list(ex.map(one, ns))
