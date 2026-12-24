"""第三批图生图参考（从已入库的精灵 / 头像拼出来，写到 art/ch3/work/ref3_*.png，不入库）。
python art/ch3/scripts/refs3.py"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]; W = ROOT / "art/ch3/work"; P = ROOT / "public/assets"
PINK = (255, 0, 255, 255)


def spr(k):
    return Image.open(P / "sprites" / f"{k}.png").convert("RGBA")


def sheet_ref(key, fw, fh, name):
    """角色表按 1536×1024 的 5 列 × 4 行摆到品红底上，让图生图照着改。"""
    im = spr(key)
    o = Image.new("RGBA", (1536, 1024), PINK)
    cw, ch = 1536 / 5, 1024 / 4
    k = (ch - 8) / fh
    for r in range(4):
        for c in range(5):
            f = im.crop((c * fw, r * fh, (c + 1) * fw, (r + 1) * fh))
            f = f.resize((round(fw * k), round(fh * k)), Image.LANCZOS)
            o.alpha_composite(f, (round(c * cw + (cw - f.width) / 2), round(r * ch + 4)))
    o.convert("RGB").save(W / name)


def lineup(items, name, k=4, gap=40):
    ims = [i.resize((i.width * k, i.height * k), Image.NEAREST) for i in items]
    o = Image.new("RGBA", (sum(i.width for i in ims) + gap * (len(ims) + 1), max(i.height for i in ims) + 2 * gap), PINK)
    x = gap
    for i in ims:
        o.alpha_composite(i, (x, o.height - gap - i.height)); x += i.width + gap
    o.convert("RGB").save(W / name)


def six():
    """西奥、琼、菲利克斯、雷恩、玛琳、以斯拉：上排头像、下排站姿，左到右同序。以斯拉有新图就用新图。"""
    o = Image.new("RGB", (384 * 6, 1100), (120, 120, 130))
    for i, n in enumerate(["theo", "june", "felix", "wren", "marlene", "ezra"]):
        p = Image.open(P / f"portraits/portrait_{n}.png").convert("RGBA").crop((0, 0, 128, 128)).resize((384, 384), Image.LANCZOS)
        o.paste(p, (i * 384, 0), p)
        key = f"spr_{n}_c"
        if n == "ezra" and (P / "sprites/spr_ezra_c_rescued.png").exists():
            key = "spr_ezra_c_rescued"
        fh = 176 if n == "marlene" else 144
        f = spr(key).crop((0, 0, 96, fh)).resize((384, fh * 4), Image.LANCZOS)
        o.paste(f, (i * 384, 1100 - fh * 4), f)
    o.save(W / "ref3_six.png")


if __name__ == "__main__":
    W.mkdir(exist_ok=True)
    sheet_ref("spr_ezra_c", 96, 144, "ref3_ezra_sheet.png")
    sheet_ref("spr_marlene_c", 96, 176, "ref3_marlene_sheet.png")
    lineup([spr("spr_ezra_c").crop((0, 0, 96, 144)), spr("spr_ezra_c").crop((0, 432, 96, 576))], "ref3_ezra_fb.png")
    lineup([Image.open(P / "states/st_chair_backroom_host_empty.png").convert("RGBA")], "ref3_chair.png", k=6)
    six()
