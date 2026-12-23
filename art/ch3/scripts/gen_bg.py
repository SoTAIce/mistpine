"""第三章第二批背景用的素材表（全局 img-gen）。python art/ch3/scripts/gen_bg.py name [...] [--force]
背景本身由 backgrounds2.py 按关卡色块的格子坐标拼出来（保证墙、门、座位和碰撞对齐），这里只出材质和物件。"""
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from gen import S, MAG, PROP, STY, P  # noqa: E402
import gen2  # noqa: E402

GRID = ("The objects are arranged in a loose grid with very wide flat magenta gaps, none touching each other, all drawn at the same scale "
        "as objects in a top-down RPG room where a door is about twice as tall as a wooden crate. ")
REF = [STY, P / "closeups/cu_police_evidence_door.webp"]

gen2.J.update({
    "bg_tex": (S + "A sheet of EIGHT large square material texture swatches in a grid of 4 columns by 2 rows, separated by wide solid magenta #FF00FF gutters. "
               "Each swatch is a flat seamless tileable pixel art surface seen straight on, evenly lit with no vignette, no objects and no shadows. "
               "Top row, left to right: (1) scuffed grey linoleum floor with faint square tile seams; (2) dull institutional green painted concrete block wall; "
               "(3) very dark charcoal rough concrete mass with fine grain; (4) stained bare concrete floor with hairline cracks. "
               "Bottom row, left to right: (5) brown cork floor tiles; (6) pale sage green painted plaster wall; (7) dark polished concrete floor, almost black-grey with soft reflections; "
               "(8) still pale grey milky liquid surface with very faint soft ripples.", [STY], "1536x1024"),
    "bg_tunnel": (S + MAG + PROP + GRID + "Nine separate objects for an underground 1984 service corridor: (1) a stack of two weathered wooden crates; "
                  "(2) a short dented grey-green steel locker cabinet; (3) a long wooden slatted bench seen from the front; (4) a squat green industrial water pump with a red valve wheel and pipes; "
                  "(5) a small steel guard desk with a black rotary telephone and a red thermos flask; (6) a closed plain grey steel door in its frame, front view; "
                  "(7) a heavy rusty green double steel exit door with a push bar, front view; (8) a whiteboard with an aluminium frame, grid lines, small coloured magnets and two red round dot stickers, no writing; "
                  "(9) a small round red light bulb in a black wire cage on a wall plate, glowing softly.", REF, "1536x1024"),
    "bg_archive": (S + MAG + PROP + GRID + "Nine separate objects for a windowless 1984 records office: (1) a tall wall chart on a brown pegboard with rows of horizontal bar gauges, the top bar solid red; "
                   "(2) a grey steel four-drawer filing cabinet; (3) a wide wooden desk with a green banker lamp and an open ledger book; "
                   "(4) a wide metal rack of reel-to-reel tape reels with seven reels in a row and blank label strips; (5) a large reel-to-reel tape recorder with two big reels on a wheeled steel trolley; "
                   "(6) a wooden desk with a bright red rotary telephone; (7) a tall wall panel of old telephone switchboard jacks with patch cables; "
                   "(8) an open metal shelf unit filled with cardboard document boxes; (9) a round wall clock with no numerals.", REF, "1536x1024"),
    "bg_pool": (S + MAG + GRID + "Objects for a round 1984 research hall, seen from the south and above: (1) a heavy high-backed observation chair with dark wooden frame and steel legs, a padded oxblood seat, a tall padded back and a headrest, "
                "facing the viewer, empty; (2) the same chair turned three quarters to face the right; (3) the same chair turned three quarters to face the left; "
                "(4) a long steel control desk with two black gooseneck microphones and a few knobs; (5) a plain wooden chair with a brown coat hung over its back; "
                "(6) a large white enamel industrial hanging lamp shade seen from above and the side, with a round black metal shutter cap closed over its mouth, on a short chain; "
                "(7) a round brass floor drain grate seen from directly above; (8) a closed heavy grey steel door in its frame, front view; (9) a straight section of grey steel pipe safety railing, front view.", REF, "1536x1024"),
    "bg_pooldark": (S + MAG + GRID + "Objects for a strange photographic dream hall, cold desaturated blue-grey, seen from the south and above: (1) a tall pillar made of long hanging dark photographic film straps with sprocket holes, "
                    "inside them the faint blurred pale negative silhouette of a standing person with no face; (2) a second such film strap pillar, slightly different; "
                    "(3) a translucent milky skin stretched on a wooden frame like a sac, wide and low, with the dim silhouette of a boy sitting inside and three small white chalk drawings on it: a key, an open hand and a table lamp; "
                    "(4) a large brass valve wheel on a short pipe stem, a small white chalk hand print beside it; (5) a rusted squat electric pump motor housing with bolts; "
                    "(6) a single flat white chalk hand print seen from above; (7) a loose hanging strip of developed film with frames.", [STY, P / "closeups/cu_hanging_negatives_bridge.webp"], "1536x1024"),
})

if __name__ == "__main__":
    with ThreadPoolExecutor(5) as ex:
        list(ex.map(gen2.one, [a for a in sys.argv[1:] if not a.startswith("--")]))
