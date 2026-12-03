"""NPC 四向走路表（img-gen 替代：用户私有画图接口，密钥读 IMG_KEY）。
python npc.py ref <key>      现有正面帧放大到品红底参考图
python npc.py gen <key> [tag]  生成 work/<key>_sheet[tag].png（4 行 × 5 列，品红底）
python npc.py slice <key> [mirror_left|mirror_right|swap]  切成 96×176 × 20 帧，写 public/assets/sprites/<key>.png
python npc.py manifest <key>  manifest 条目改成 spritesheet + idle/walk 动画
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "art/pilot_c/scripts"))
sys.path.insert(0, str(ROOT / "art/bg_rollout/scripts"))
from slice_chars import figures, shrink  # noqa: E402
from gen import gen as api_gen  # noqa: E402

WORK = ROOT / "art/npc_walk/work"
SPR = ROOT / "public/assets/sprites"
C1 = ROOT / "art/concepts/style/style_c1_blend_real.png"
FW, FH = 96, 176
DIRS = ["down", "left", "right", "up"]
FLIP = {"spr_npc_otis_miller_c": [(3, 0)]}  # 背面站立帧拖把画在另一侧
MIX = {"spr_npc_otis_miller_c": ("", [3])}  # v2 背面行有双拖把杂讯，背面用 v1
TARGET = {"spr_npc_otis_miller_c": 164}  # 旧帧被拖把宽度压矮到 146，按其他大人（157–172）取 164

DESC = {
    "spr_npc_otis_miller_c": "a stocky bald older school janitor with white side hair, a pencil behind his ear, a blue-grey work coverall with a brown belt and a big ring of keys on the belt, black work boots, holding a wooden string mop with a SMALL NARROW mop head, the mop handle held tight and straight against his body so the mop never sticks out sideways beyond his shoulders",
    "spr_sheriff_caldwell_c": "a grey-haired middle-aged woman sheriff with a brown campaign hat with a gold star, a dark brown uniform shirt with a gold star badge and name plate, khaki trousers, a black duty belt with a holstered pistol and handcuffs, black boots",
    "spr_npc_gus_albright_c": "a heavyset bearded man in his thirties with shaggy brown hair, an olive-green army jacket over a black T-shirt with a small rocket print, a wooden bead necklace, blue jeans, worn sneakers, holding a white cleaning rag in his right hand",
    "spr_npc_harvey_pike_c": "an old man with a bushy white beard and round glasses, a brown felt fedora hat, a beige shirt with rolled sleeves, a stained brown leather work apron, grey trousers, brown shoes",
    "spr_npc_lydia_chen_c": "a young East Asian woman scientist with black hair in a low ponytail, a white lab coat with a clipped ID badge and a few mud stains at the hem, a light blue shirt, dark trousers, white sneakers",
    "spr_npc_ruth_gray_c": "a tired middle-aged mother with brown hair in a bun, a beige knit cardigan over a navy blue dress, white sneakers, holding a stack of paper flyers against her chest with both arms",
    "spr_npc_dr_fenn_c": "an elderly man with neat white hair and wire glasses, a grey cardigan over a white shirt and dark tie, dark brown trousers, brown shoes, holding a manila folder in his left hand",
    "spr_marlene_c": "a 17-year-old girl with short black hair, a black leather jacket over a green work apron, blue jeans rolled at the cuffs, black lace-up boots, holding a red crowbar in her right hand",
}
LAYOUT = (
    "Layout: a sprite sheet of exactly 4 rows by 5 columns on a flat pure magenta (#FF00FF) background. "
    "Row 1: facing down toward the viewer (front view). Row 2: facing left (side profile, walking toward the left edge of the image). "
    "Row 3: facing right (strict side profile, walking toward the right edge). Row 4: facing up, away from the viewer (back view). "
    "In every row, column 1 is a neutral standing pose and columns 2-5 are a 4-frame walk cycle (contact, passing, opposite contact, passing). "
    "Exactly the same person, same proportions, same size, same clothes, same props and same colors in all 20 frames; full body visible; "
    "all figures evenly spaced, not touching, feet on the same baseline within a row. No shadows, no ground, no text, no labels."
)


def ref(key):
    im = Image.open(SPR / f"{key}.png").convert("RGBA")
    if im.width > FW:  # 已是表：取第 0 帧
        im = im.crop((0, 0, FW, FH))
    big = im.resize((im.width * 4, im.height * 4), Image.NEAREST)
    bg = Image.new("RGBA", (big.width + 160, big.height + 80), (255, 0, 255, 255))
    bg.alpha_composite(big, (80, 40))
    bg.convert("RGB").save(WORK / f"{key}_ref.png")


def gen(key, tag=""):
    style = ("Pixel art game character sprites in exactly the art style of the reference: crisp pixels, clean dark outlines, muted autumn palette, "
             "stylized adult proportions with head-to-body ratio about 1:5, simple readable shapes. ")
    p = (style + "The character is " + DESC[key] + ", an adult in a small American town in 1984. Keep the exact face, outfit, colors, hair and props "
         "of the character design reference (the first image) in every frame and every direction. " + LAYOUT + " The second image is the style reference.")
    ok = api_gen(str(WORK / f"{key}_sheet{tag}.png"), p, [str(WORK / f"{key}_ref.png"), str(C1)], "1536x1024")
    sys.exit(0 if ok else 1)


def slice_(key, fix=None, tag=""):
    grid = figures(WORK / f"{key}_sheet{tag}.png")
    assert len(grid) == 4 and all(len(r) == 5 for r in grid), [len(r) for r in grid]
    kmul = [1.0] * 4
    if key in MIX:   # 某些行改用另一张表（按两张表正面站立帧的身高换算缩放）
        src, rows = MIX[key]
        g2 = figures(WORK / f"{key}_sheet{src}.png")
        for r in rows:
            grid[r] = g2[r]; kmul[r] = grid[0][0].height / g2[0][0].height
    if fix == "mirror_left":
        grid[2] = [im.transpose(Image.FLIP_LEFT_RIGHT) for im in grid[1]]
    elif fix == "mirror_right":
        grid[1] = [im.transpose(Image.FLIP_LEFT_RIGHT) for im in grid[2]]
    elif fix == "swap":
        grid[1], grid[2] = grid[2], grid[1]
    for rc in FLIP.get(key, []):   # 个别帧左右画反（如背面站立帧拖把在另一侧），镜像修正
        r, c = rc
        grid[r][c] = grid[r][c].transpose(Image.FLIP_LEFT_RIGHT)
    # 目标身高 = 现有正面帧的身高
    cur = np.asarray(Image.open(WORK / f"{key}_front_orig.png").convert("RGBA").crop((0, 0, FW, FH)))[..., 3]
    ys = np.where(cur.any(axis=1))[0]
    target = TARGET.get(key, ys[-1] - ys[0] + 1)
    k = target / grid[0][0].height
    sheet = Image.new("RGBA", (FW * 5, FH * 4), (0, 0, 0, 0))
    for r, row in enumerate(grid):
        for c, im in enumerate(row):
            s = shrink(im, k * kmul[r])
            if s.height > FH - 2 or s.width > FW:
                kk = min((FH - 2) / s.height, FW / s.width)
                s = shrink(im, k * kmul[r] * kk)
            a = np.asarray(s)[..., 3]
            top = a[: max(1, int(s.height * 0.4))]
            xs = np.where(top.any(axis=0))[0]
            cx = (xs[0] + xs[-1] + 1) / 2 if len(xs) else s.width / 2
            x = min(max(int(round(FW / 2 - cx)), 0), FW - s.width)
            sheet.alpha_composite(s, (c * FW + x, r * FH + FH - 2 - s.height))  # 脚底在帧内 y=174
    sheet.save(SPR / f"{key}.png")
    # 对比图：放大 2 倍、灰底
    big = sheet.resize((sheet.width * 2, sheet.height * 2), Image.NEAREST)
    bg = Image.new("RGBA", big.size, (90, 90, 96, 255)); bg.alpha_composite(big)
    bg.convert("RGB").save(WORK / f"{key}_check.png")
    print(key, "target", target, "k=%.3f" % k)


def manifest(key):
    p = ROOT / "public/assets/manifest.json"
    m = json.loads(p.read_text(encoding="utf-8"))
    for i, a in enumerate(m["assets"]):
        if a["key"] == key:
            break
    else:
        raise SystemExit("no key " + key)
    anims = []
    for r, d in enumerate(DIRS):
        anims.append({"key": f"{key}_idle_{d}", "name": f"idle_{d}", "frames": [r * 5], "frame_rate": 2, "repeat": -1})
        anims.append({"key": f"{key}_walk_{d}", "name": f"walk_{d}", "frames": [r * 5 + 1, r * 5 + 2, r * 5 + 3, r * 5 + 4], "frame_rate": 8, "repeat": -1})
    e = {"key": key, "type": "spritesheet", "file": a["file"], "frame_width": FW, "frame_height": FH, "frame_count": 20, "columns": 5,
         "layer": a.get("layer", "real"), "animations": anims, "origin": [0.5, 1.0], "body": {"x": 28, "y": 150, "w": 40, "h": 24},
         "display": {"w": 24, "h": 44},
         "note": "NPC 新精灵（C 图画风，用户画图接口出图）。大人帧 96×176（display 24×44），脚底在帧内 (48,174)。帧号 = 方向行 × 5 + 列，行顺序 down/left/right/up；第 0 列站立，1–4 列行走。"}
    m["assets"][i] = e
    p.write_text(json.dumps(m, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print("manifest updated", key)


if __name__ == "__main__":
    cmd, key = sys.argv[1], sys.argv[2]
    {"ref": lambda: ref(key), "gen": lambda: gen(key, sys.argv[3] if len(sys.argv) > 3 else ""),
     "slice": lambda: slice_(key, sys.argv[3] if len(sys.argv) > 3 and sys.argv[3] != "-" else None, sys.argv[4] if len(sys.argv) > 4 else ""),
     "manifest": lambda: manifest(key)}[cmd]()
