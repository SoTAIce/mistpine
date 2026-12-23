"""从已有素材裁出图生图参考（写到 art/ch3/work/ref_*.png）。"""
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parents[3]; W = ROOT / "art/ch3/work"; P = ROOT / "public/assets"
bg = Image.open(P / "backgrounds/map_northridge_outskirts_real.webp").convert("RGB")
# 局部重绘用的裁片：名字 → (左上格 x, 左上格 y, 宽格, 高格, 放大倍数)
CROPS = {"gate": (34, 13, 6, 6, 1024 / 384), "pump": (29.5, 3.5, 6, 4, 4), "drain": (10, 16, 6, 4, 4)}
def crop(n):
    x, y, w, h, k = CROPS[n]
    c = bg.crop((int(x * 64), int(y * 64), int((x + w) * 64), int((y + h) * 64)))
    return c.resize((round(c.width * k), round(c.height * k)), Image.LANCZOS)
if __name__ == "__main__":
    for n in CROPS: crop(n).save(W / f"ref_{n}.png")
    bg.crop((27 * 64, 0, 40 * 64, 16 * 64)).save(W / "ref_yard.png")
    def on_pink(key, box, k, name):
        im = Image.open(P / "sprites" / f"{key}.png").convert("RGBA").crop(box)
        im = im.resize((im.width * k, im.height * k), Image.NEAREST)
        o = Image.new("RGBA", (im.width + 80, im.height + 80), (255, 0, 255, 255)); o.alpha_composite(im, (40, 40))
        o.convert("RGB").save(W / name)
    on_pink("spr_npc_dr_fenn_c", (0, 0, 96, 176), 4, "ref_adult.png")
    on_pink("spr_marlene_c", (0, 0, 96, 176), 4, "ref_marlene.png")
