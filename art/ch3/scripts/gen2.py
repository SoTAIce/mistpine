"""第三章第二批出图（只用全局 img-gen；端点和 key 由 img-gen 自己从环境读，脚本里没有）。
python art/ch3/scripts/gen2.py name [name ...] [--force]  → art/ch3/work/<name>.png（不入库）
描述全英文、写具体物件、1984 年美国小镇；不写作品名；图里不画可读文字。
背景（bg_*）的布局参考图由 refs2.py 先生成。"""
import subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]; W = ROOT / "art/ch3/work"; P = ROOT / "public/assets"
sys.path.insert(0, str(Path(__file__).resolve().parent))
from gen import S, MAG, PROP, SHEET, STY  # noqa: E402

CU = ("Painterly 2D game illustration in exactly the art style of the reference images (rich hand-painted pixel-art look, clean dark outlines, "
      "1984 small American town research facility, muted green-grey, ochre and faded red palette, night, one warm desk lamp). "
      "A full-screen close-up cinematic illustration, landscape, not a sprite. ABSOLUTELY NO readable text, letters or numbers anywhere: "
      "every label, form, heading or note is blank or drawn as short illegible ink strokes. No logos, no people's faces. ")


def ref_kid():
    """提桶小孩的画风参考：现有西奥精灵正面帧放大到品红底。"""
    im = Image.open(P / "sprites/spr_theo_c.png").convert("RGBA").crop((0, 0, 96, 144))
    im = im.resize((384, 576), Image.NEAREST)
    o = Image.new("RGBA", (464, 656), (255, 0, 255, 255)); o.alpha_composite(im, (40, 40))
    o.convert("RGB").save(W / "ref_kid.png")


CUREF = [STY, P / "closeups/cu_police_evidence_door.webp"]

# name: (prompt, [refs], size)
J = {
    "b2_lamps": (S + MAG + "Six separate objects in a grid of 2 rows of 3 with very wide magenta gaps. Top row: (1) an industrial wall lamp seen from the front: one red glass light bulb inside a black wire safety cage, mounted on a round cast-iron wall plate with a short grey conduit pipe going up, the bulb DEAD and dark dull maroon; (2) exactly the same wall lamp with the bulb LIT, glowing bright red with a hot pink-white core; (3) a dented grey-green steel oil barrel standing upright, seen from slightly above, rust spots, two raised ribs. Bottom row: (4) a freestanding signal lamp: a slim dark steel post with a square bolted base plate on the floor, topped by one red bulb in a black wire cage, bulb DEAD and dark; (5) exactly the same freestanding lamp with the bulb LIT glowing bright red; (6) the same steel barrel as (3) struck and ringing: tipped very slightly with small curved white motion lines on both sides. No light halos, no beams, no floor.", [STY], "1536x1024"),
    "b2_doors": (S + MAG + "Five separate sliding or hinged security doors for a top-down three-quarter RPG map. Each one blocks an EAST-WEST corridor, so each is drawn as a NARROW TALL upright barrier running from north (top of picture) to south (bottom): about three times taller than wide, a sturdy frame post at its top end and at its bottom end, the flat top edge of the barrier visible, and its side face turned slightly toward the viewer so the surface details read. Arrange in one horizontal row with very wide gaps, all the same height. From left to right: (1) a heavy riveted dark iron door, CLOSED, with a large raised brass emblem shaped like an old skeleton key in the middle of its face, a small grey card reader box with a red light on the lower post; (2) the same iron door OPEN: the two frame posts stay with an EMPTY gap between them, and the door leaf swung aside lying along the top post, the key emblem still visible, the card reader light green; (3) a grey galvanized steel roll-down shutter pulled fully CLOSED, horizontal slats, a yellow and black hazard stripe band across its middle, a thick roller drum housing at the top end, steel guide rails; (4) a pale grey-green steel office security door with a narrow wire-glass window, CLOSED, a card reader box with a red light on the lower post; (5) the same office security door OPEN: empty gap between the two posts, the leaf swung aside along the top post, reader light green.", [STY], "1536x1024"),
    "b2_tech": (S + MAG + "Two single full-body game characters standing side by side with a wide gap, both facing the viewer, in exactly the pixel art style and adult proportions of the reference image, head to body about 1 to 5. LEFT: an adult laboratory technician man, short black hair, thick-rimmed glasses, long white lab coat over a grey-blue shirt and dark tie, charcoal trousers, black shoes, holding a wooden clipboard against his chest. RIGHT: an adult laboratory technician woman, auburn hair tied back in a low bun, long white lab coat over a mustard yellow turtleneck, brown trousers, brown flat shoes, holding a wooden clipboard at her side. Neutral serious faces, no badges with writing.", [W / "ref_adult.png"], "1024x1024"),
    "b2_kid": (S + "Game character sprites in exactly the pixel art style and chibi child proportions of the first reference image (big head, head to body about 1 to 2.5). The character is an ordinary small American child of about eight out on an autumn evening in 1984: short light brown hair, a plain bright GREEN zip-up jacket, blue jeans, white sneakers, carrying a small plain ORANGE plastic candy bucket with a thin black handle in one hand (the bucket is smooth plain plastic with NO face and no drawing on it). Ordinary everyday clothes only: absolutely no costume, no mask, no hat, no face paint, no cape. The reference image only shows style and proportions, not the person. " + SHEET.replace("20 frames", "20 frames, the candy bucket in every frame"), [W / "ref_kid.png", STY], "1536x1024"),
    "cu_tunnel_whiteboard": (CU + "Straight-on close view of a large office whiteboard with an aluminium frame on a dull green painted concrete wall in an underground corridor lit by a red caged bulb at the upper right: a ruled weekly schedule grid drawn in black marker, several small coloured round magnets, two prominent bright RED round dot stickers in one column near the right side, smeared illegible marker strokes in some cells, a marker tray with two markers and an eraser.", CUREF, "1536x1024"),
    "cu_trial_record": (CU + "Looking down at an old yellowed laboratory logbook form from 1982 lying open on a wooden desk under a green banker lamp: the upper half is a ruled table with exactly SEVEN filled rows, each row with a short illegible handwritten entry and a neat ink tick mark; an illegible signature at the top; the lower half has a second ruled box that is COMPLETELY BLANK and empty, never filled in, with an empty signature line under it. A fountain pen lies beside it, a coffee ring stain.", CUREF, "1536x1024"),
    "cu_fade_index": (CU + "Straight-on close view of a large wall chart on a brown pegboard: horizontal bar gauges stacked in rows, each with a small blank paper name tag at its left. The top row's bar is filled completely to the far right end in solid dark RED. Below it five rows with grey bars of different shorter lengths. Then a gap and a strip of masking tape, and three newly added rows at the bottom on fresh white paper: the first two with medium bars and the very last row with a bar filled only about one third, outlined with a hand-drawn pencil circle. Pushpins, scale tick marks without numbers.", CUREF, "1536x1024"),
    "cu_transfer_forms": (CU + "Looking down at a stack of seven typed personnel transfer forms fanned out on a grey steel desk so that each form's top edge shows, the front form fully visible: typewriter lines drawn as illegible grey dashes, a small empty square photo box with a paperclip, a purple rubber stamp blob, and near the bottom footer a clear cursive signature scribble in blue ink. A manila folder underneath, an old typewriter corner at the upper edge.", CUREF, "1536x1024"),
    "cu_tape_rack": (CU + "Straight-on close view of a metal wall rack of reel-to-reel audio tapes: one eye-level shelf holds exactly SEVEN identical silver tape reels standing upright in a row, evenly spaced, each with a blank cream paper label strip on the shelf edge below it, some labels yellowed; other shelves above and below partly visible with cardboard tape boxes; dust, a single desk lamp glow from the left, part of a reel-to-reel tape deck at the bottom corner.", CUREF, "1536x1024"),
    "cu_red_phone": (CU + "Close view of a single bright RED 1970s rotary dial telephone with a coiled cord on a dark wooden desk, behind it a wall panel of old switchboard jacks with patch cables and small round indicator lamps, one lamp glowing dim red; the dial's finger holes are plain with no numbers, the centre disc of the dial is blank; a green banker lamp glow from the side, deep shadows.", CUREF, "1536x1024"),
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
    if not (W / "ref_kid.png").exists():
        ref_kid()
    if not (W / "ref_adult.png").exists():
        import refs  # noqa: F401
        im = Image.open(P / "sprites/spr_npc_dr_fenn_c.png").convert("RGBA").crop((0, 0, 96, 176)).resize((384, 704), Image.NEAREST)
        o = Image.new("RGBA", (464, 784), (255, 0, 255, 255)); o.alpha_composite(im, (40, 40))
        o.convert("RGB").save(W / "ref_adult.png")
    with ThreadPoolExecutor(5) as ex:
        list(ex.map(one, [a for a in sys.argv[1:] if not a.startswith("--")]))
