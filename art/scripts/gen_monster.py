"""叠影（monster_afterimage）：32×48，只存在于暗面。

主体 = 细长灰白人形 + 纯白头部；身后 2 个错位的半透明重影，用"慢半拍"的姿势画，所以走路像拖着残像。
对焦（警觉）时重影收拢成一个轮廓；受光时被照到的重影发黑卷边。
"""
from __future__ import annotations

import random

from PIL import Image

from pixlib import DARK as D, Fig, SheetBuilder, hex2rgb

FW, FH = 32, 48
FEET = 46
DIRS = ("down", "left", "right", "up")

BODY = D["pale"]
BODY_SH = D["gray_lt"]
HEAD = D["hole"]
OUT = D["deep"]
SHADE_MAP = {BODY: BODY_SH, HEAD: D["ghost"], D["ash"]: D["pale"]}


def body(d, stride=0, swing=0, head_dx=0, bob=0, lean=0):
    """32×48 的细长人形。头 8×9 曝光过度的白块，肩宽 10，腰宽 6，腿 2 像素宽，手臂垂过膝。"""
    f = Fig(FW, FH)
    hy = 2 + bob
    hip = 27 + bob
    side = d in ("left", "right")
    if not side:
        for i, x in enumerate((13, 17)):
            lift = stride if i == 0 else -stride
            foot = FEET - max(0, lift)
            f.rect(x, hip, x + 1, foot, BODY)
            f.p(x + (2 if i else -1), foot, BODY)
        f.rect(11, 12 + bob, 20, 18 + bob, BODY)                 # 胸
        f.rect(12, 19 + bob, 19, 22 + bob, BODY)
        f.rect(13, 23 + bob, 18, hip - 1, BODY)                  # 细腰
        f.rect(15, 15 + bob, 16, 25 + bob, BODY_SH, shade=False)  # 一道竖的暗缝，像底片划痕
        for x, sw in ((9, swing), (22, -swing)):
            f.rect(x, 13 + bob, x, 33 + bob + sw, BODY)
            f.p(x + (1 if x < 16 else -1), 12 + bob, BODY)
            f.p(x + (-1 if x < 16 else 1), 33 + bob + sw, BODY)  # 过长的手指
        f.rect(12 + head_dx, hy, 19 + head_dx, hy + 8, HEAD)
        f.rect(13 + head_dx, hy - 1, 18 + head_dx, hy - 1, HEAD)
        f.rect(15, hy + 9, 16, hy + 9, BODY)
        if d == "up":
            f.rect(12 + head_dx, hy + 5, 19 + head_dx, hy + 8, D["ash"])
    else:
        for leg, sgn, col in (("far", -1, BODY_SH), ("near", 1, BODY)):
            off = stride * sgn
            hx = 15
            n = FEET - hip
            for i in range(n + 1):
                x = round(hx + off * i / n)
                f.rect(x, hip + i, x + 1, hip + i, col, shade=False)
            f.rect(hx + off - 1, FEET, hx + off + 1, FEET, col, shade=False)
        f.rect(13 + lean, 12 + bob, 19 + lean, 20 + bob, BODY)
        f.rect(14 + lean, 21 + bob, 18, hip - 1, BODY)
        f.line(16 + lean, 13 + bob, 16 + lean - swing, 33 + bob, BODY)
        f.rect(12 + lean + head_dx, hy, 19 + lean + head_dx, hy + 8, HEAD)
        f.rect(11 + lean + head_dx, hy + 3, 11 + lean + head_dx, hy + 5, HEAD)  # 前倾的"脸"
        f.rect(15 + lean, hy + 9, 16 + lean, hy + 9, BODY)
    if d == "right":
        f = f.mirror()
    return f


def fluff(img, seed, n=4):
    """身体边缘掉落的灰絮。"""
    rnd = random.Random(seed)
    px = img.load()
    for _ in range(n):
        x, y = rnd.randrange(5, 27), rnd.randrange(10, 47)
        if px[x, y][3] == 0:
            px[x, y] = (*hex2rgb(D["ash"]), 150)
    return img


def ghost(fig, alpha, tint=D["ghost"]):
    """重影：同一姿势，只画轮廓内的淡色，不描边。"""
    g = Fig(FW, FH)
    g.px = {k: tint for k in fig.px}
    img = g.render(outline=OUT, shade=False, alpha=alpha)
    # 重影的描边更淡一些
    px = img.load()
    oc = hex2rgb(OUT)
    for y in range(FH):
        for x in range(FW):
            r, gg, b, a = px[x, y]
            if a and (r, gg, b) == oc:
                px[x, y] = (r, gg, b, int(a * 0.55))
    return img


def compose(main, ghosts, seed=0, main_alpha=255, burn=None):
    img = Image.new("RGBA", (FW, FH), (0, 0, 0, 0))
    for gfig, dx, dy, a, tint in ghosts:
        img.alpha_composite(ghost(gfig.shift(dx, dy), a, tint))
    m = main.render(outline=OUT, shade_map=SHADE_MAP, alpha=main_alpha)
    if burn:
        m = burn(m)
    img.alpha_composite(m)
    return fluff(img, seed)


WALK = [dict(stride=3, swing=2), dict(stride=0, bob=-1), dict(stride=-3, swing=-2), dict(stride=0, bob=-1)]
CHASE = [dict(stride=5, swing=3, lean=-1), dict(stride=1, bob=-1, lean=-1),
         dict(stride=-5, swing=-3, lean=-1), dict(stride=-1, bob=-1, lean=-1)]


def trail(d):
    """重影错位方向：跟在移动方向的后面。"""
    return {"down": (1, -1), "up": (-1, 1), "left": (1, 0), "right": (-1, 0)}[d]


def build():
    sb = SheetBuilder("spr_afterimage", FW, FH, layer="dark")
    seed = 0
    for label, table, rate, spread in (("wander", WALK, 5, 1), ("chase", CHASE, 10, 2)):
        for d in DIRS:
            tx, ty = trail(d)
            poses = [body(d, **p) for p in table]
            ids = []
            for i in range(4):
                g1 = poses[(i - 1) % 4]
                g2 = poses[(i - 2) % 4]
                ghosts = [(g2, tx * 3 * spread, ty * spread, 90, D["ghost"]),
                          (g1, tx * 2 * spread - (1 if d in ("down", "up") else 0), 0, 150, D["ghost"])]
                seed += 1
                ids.append(sb.add(compose(poses[i], ghosts, seed)))
            sb.anim(f"{label}_{d}", ids, rate)
    for d in DIRS:
        tx, ty = trail(d)
        # 倾听：头部左右转动
        ids = []
        for hd in (-1, 1):
            p = body(d, head_dx=hd)
            ids.append(sb.add(compose(p, [(body(d), tx * 2, 0, 130, D["ghost"])], seed)))
        sb.anim(f"listen_{d}", ids, 2)
        # 对焦 / 警觉：重影从 3 → 1 → 0 收拢，最后一帧描边加白
        ids = []
        base = body(d)
        for k, s in enumerate((3, 1, 0)):
            gh = [(base, s * tx + s, 0, 130, D["ghost"]), (base, -s, s * ty, 130, D["ghost"])]
            img = compose(base, gh, seed)
            if s == 0:
                img = sharpen_outline(img)
            ids.append(sb.add(img))
        sb.anim(f"focus_{d}", ids, 8, 0)
        # 受光退避：被照的重影发黑、卷边，3 帧
        ids = []
        for k in range(3):
            gh = [(base, tx * 2, 0, 140, D["ink"]), (base, tx, 1, 120, D["cbrown"])]
            img = compose(base, gh, seed + k, burn=lambda m, k=k: burn(m, k))
            ids.append(sb.add(img))
        sb.anim(f"recoil_{d}", ids, 8, 0)
        # 僵直：1 帧 + 抖动帧（整体右移 1 像素）
        a = sb.add(compose(base, [], seed, burn=lambda m: burn(m, 2)))
        stun_b = Image.new("RGBA", (FW, FH), (0, 0, 0, 0))
        stun_b.alpha_composite(sb.frames[a], (1, 0))
        b = sb.add(stun_b)
        sb.anim(f"stun_{d}", [a, b], 12)
    return [sb.write("sprites", origin=[0.5, 1.0], body={"x": 9, "y": 39, "w": 14, "h": 8},
                     note="暗面专属，没有现实版")]


def sharpen_outline(img):
    """对焦帧：描边换成冷白，一眼能看出"它对准你了"。"""
    out = img.copy()
    px = out.load()
    oc = hex2rgb(OUT)
    for y in range(FH):
        for x in range(FW):
            r, g, b, a = px[x, y]
            if (r, g, b) == oc and a == 255:
                px[x, y] = (*hex2rgb(D["ghost"]), 255)
    # 再在外面补一圈深色，保证在浅地面上也看得见
    src = out.copy().load()
    for y in range(FH):
        for x in range(FW):
            if src[x, y][3] == 0:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    q = (x + dx, y + dy)
                    if 0 <= q[0] < FW and 0 <= q[1] < FH and src[q][:3] == hex2rgb(D["ghost"]) and src[q][3] == 255:
                        px[x, y] = (*oc, 255)
                        break
    return out


def burn(img, k):
    """受光：边缘一圈从外往里变黑 / 冷褐，k 越大烧得越深。"""
    out = img.copy()
    px = out.load()
    rnd = random.Random(k * 7 + 3)
    char = [hex2rgb(D["cbrown_dk"]), hex2rgb(D["void"]), hex2rgb(D["cbrown"])]
    for y in range(FH):
        for x in range(FW):
            r, g, b, a = px[x, y]
            if a < 255:
                continue
            edge = sum(1 for dx, dy in ((2, 0), (-2, 0), (0, 2), (0, -2))
                       if not (0 <= x + dx < FW and 0 <= y + dy < FH) or px[x + dx, y + dy][3] == 0)
            if edge and rnd.random() < 0.35 + 0.25 * k:
                px[x, y] = (*rnd.choice(char), 255)
    return out
