"""雾松镇 · 像素工具库：调色板、绘制网格、描边、阴影、调色板重映射、精灵表拼合、清单条目。

所有生成脚本都 import 这个模块。只依赖 Pillow。
"""
from __future__ import annotations

import math
import random
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "public" / "assets"
ART = ROOT / "art"

# ---------------------------------------------------------------- 调色板
# 现实层 24 色：80 年代秋天，暖橙、褐、褪色红、芥末黄，加青灰雾色。
REAL = {
    "ink": "#1a1421",       # 描边 / 最暗
    "umber": "#3a2833",
    "brown_dk": "#5c3b30",
    "brown": "#8a5a3b",
    "tan": "#b8804f",
    "skin_lt": "#e3b98a",
    "cream": "#f3e2c0",
    "white": "#fffaf0",
    "maroon": "#6b2730",
    "red": "#a83f33",
    "orange": "#d9683a",
    "amber": "#f2a54a",
    "mustard": "#c7a12d",
    "yellow": "#ebd373",
    "pine": "#33402a",
    "olive": "#5b6b32",
    "moss": "#8f9c4c",
    "navy": "#263348",
    "denim": "#44617f",
    "sky": "#86aac0",
    "slate": "#5f6a73",
    "fog": "#a4b0b0",
    "asphalt": "#3f4249",
    "skin_md": "#c48a64",
}

# 暗面层 22 色：负片、偏冷，青灰 + 冷褐；纯白只给光源白洞，暗红只给红光门。
DARK = {
    "void": "#07080c",
    "deep": "#141821",      # 暗面描边
    "ink": "#222936",
    "slate_dk": "#323b4a",
    "slate": "#46505e",
    "gray_dk": "#5d6873",
    "gray": "#77828a",
    "gray_lt": "#929ca2",
    "pale": "#aeb6b9",
    "ash": "#c9cfcf",
    "ash_lt": "#e1e5e3",
    "hole": "#ffffff",      # 只用于光源白洞 / 叠影头部
    "cbrown_dk": "#3a302c",
    "cbrown": "#574a42",
    "cbrown_lt": "#7a6c60",
    "sand": "#9c9184",      # 冷沙色（草地的负片）
    "teal_dk": "#2d4a52",
    "teal": "#4f7a80",
    "teal_lt": "#8fb8b8",
    "blood": "#4a1418",     # 只用于红光门
    "redmist": "#7a2228",
    "redmist_lt": "#b0444a",
    "ghost": "#d8e8ea",     # 叠影的冷白
}

# 现实层阴影映射：光从左上来，右侧和下侧边缘用这里的暗一级颜色。
SHADE = {
    REAL["skin_lt"]: REAL["skin_md"], REAL["skin_md"]: REAL["brown"],
    REAL["brown"]: REAL["brown_dk"], REAL["brown_dk"]: REAL["umber"],
    REAL["umber"]: REAL["ink"], REAL["tan"]: REAL["brown"],
    REAL["cream"]: REAL["skin_lt"], REAL["white"]: REAL["cream"],
    REAL["maroon"]: REAL["umber"], REAL["red"]: REAL["maroon"],
    REAL["orange"]: REAL["red"], REAL["amber"]: REAL["orange"],
    REAL["mustard"]: REAL["brown"], REAL["yellow"]: REAL["mustard"],
    REAL["pine"]: REAL["ink"], REAL["olive"]: REAL["pine"],
    REAL["moss"]: REAL["olive"], REAL["navy"]: REAL["ink"],
    REAL["denim"]: REAL["navy"], REAL["sky"]: REAL["denim"],
    REAL["slate"]: REAL["asphalt"], REAL["fog"]: REAL["slate"],
    REAL["asphalt"]: REAL["umber"], REAL["ink"]: REAL["ink"],
}


def hex2rgb(h: str):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def rgb2hex(c):
    return "#%02x%02x%02x" % tuple(int(max(0, min(255, v))) for v in c[:3])


def lum(c):
    r, g, b = (v / 255 for v in (hex2rgb(c) if isinstance(c, str) else c[:3]))
    return 0.299 * r + 0.587 * g + 0.114 * b


def nearest(rgb, pool):
    best, bd = None, 1e9
    for h in pool:
        r, g, b = hex2rgb(h)
        # 加权欧氏距离（近似人眼）
        d = 2 * (r - rgb[0]) ** 2 + 4 * (g - rgb[1]) ** 2 + 3 * (b - rgb[2]) ** 2
        if d < bd:
            best, bd = h, d
    return best


DARK_SPECIAL = {DARK[k] for k in ("hole", "blood", "redmist", "redmist_lt", "ghost")}
DARK_ENV_POOL = [h for h in DARK.values() if h not in DARK_SPECIAL]
DARK_BY_LUM = sorted(DARK_ENV_POOL, key=lum)


def env_dark(h: str) -> str:
    """环境用负片映射：反相 → 亮度压到中段 → 吸附到暗面调色板。"""
    r, g, b = hex2rgb(h)
    inv = (255 - r, 255 - g, 255 - b)
    gray = sum(inv) / 3
    inv = tuple(v * 0.45 + gray * 0.55 for v in inv)  # 负片也要褪色，避免满屏青色
    L = lum(inv)
    target = 0.12 + 0.72 * L
    k = target / max(L, 1e-3)
    adj = tuple(v * k for v in inv)
    # 偏冷：压红、抬蓝
    adj = (adj[0] * 0.9, adj[1] * 0.98, adj[2] * 1.08)
    return nearest(adj, DARK_ENV_POOL)


def char_dark(h: str) -> str:
    """角色用"褪色"映射：保留明暗关系（人不是底片），去饱和、偏冷、压暗。"""
    r, g, b = hex2rgb(h)
    L = lum(h) * 255
    c = [v * 0.3 + L * 0.7 for v in (r, g, b)]
    c = (c[0] * 0.86, c[1] * 0.95, c[2] * 1.06)
    c = tuple(v * 0.92 for v in c)
    return nearest(c, DARK_ENV_POOL)


# 环境负片表（手工定）：亮暗反转，暖色 → 青，绿 → 冷沙褐，蓝 → 冷褐。
_ENV = {
    "ink": "ash_lt", "umber": "ash", "brown_dk": "pale", "brown": "gray_lt", "tan": "gray",
    "skin_lt": "gray_dk", "cream": "slate_dk", "white": "ink", "maroon": "teal_lt",
    "red": "teal", "orange": "teal", "amber": "teal_dk", "mustard": "teal", "yellow": "teal_dk",
    "pine": "pale", "olive": "sand", "moss": "cbrown_lt", "navy": "ash", "denim": "cbrown_lt",
    "sky": "cbrown", "slate": "gray", "fog": "slate", "asphalt": "pale", "skin_md": "gray_dk",
}
ENV_DARK_MAP = {REAL[k]: DARK[v] for k, v in _ENV.items()}
CHAR_DARK_MAP = {h: char_dark(h) for h in REAL.values()}
CHAR_DARK_MAP[REAL["ink"]] = DARK["deep"]


def remap_image(img: Image.Image, mapping: dict, default=None) -> Image.Image:
    """按 hex → hex 映射替换颜色，保留 alpha。不在表里的颜色就近吸附到暗面池。"""
    out = img.copy()
    px = out.load()
    cache = {}
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            h = rgb2hex((r, g, b))
            if h not in cache:
                if h in mapping:
                    cache[h] = mapping[h]
                elif default:
                    cache[h] = default(h)
                else:
                    cache[h] = h
            nr, ng, nb = hex2rgb(cache[h])
            px[x, y] = (nr, ng, nb, a)
    return out


def grain(img: Image.Image, seed: int, amount=0.07) -> Image.Image:
    """暗面颗粒：随机少量像素沿暗面亮度序列 ±1 级。只动不透明像素，不动特殊色。"""
    rnd = random.Random(seed)
    out = img.copy()
    px = out.load()
    idx = {h: i for i, h in enumerate(DARK_BY_LUM)}
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a < 255:
                continue
            h = rgb2hex((r, g, b))
            if h not in idx or rnd.random() > amount:
                continue
            j = idx[h] + rnd.choice((-1, 1))
            j = max(0, min(len(DARK_BY_LUM) - 1, j))
            px[x, y] = (*hex2rgb(DARK_BY_LUM[j]), a)
    return out


# ---------------------------------------------------------------- 绘制网格
class Fig:
    """在逻辑网格上画色块，最后统一加描边和阴影。

    px  : 主体像素，参与描边和阴影
    post: 后绘像素（细天线、高光、特效），不参与描边
    """

    def __init__(self, w, h):
        self.w, self.h = w, h
        self.px: dict = {}
        self.post: dict = {}
        self.noshade: set = set()

    def p(self, x, y, c, post=False, shade=True):
        if c is None:
            return
        if 0 <= x < self.w and 0 <= y < self.h:
            (self.post if post else self.px)[(x, y)] = c
            if not shade:
                self.noshade.add((x, y))

    def rect(self, x0, y0, x1, y1, c, **kw):
        for y in range(min(y0, y1), max(y0, y1) + 1):
            for x in range(min(x0, x1), max(x0, x1) + 1):
                self.p(x, y, c, **kw)

    def erase(self, x, y):
        self.px.pop((x, y), None)

    def line(self, x0, y0, x1, y1, c, **kw):
        n = max(abs(x1 - x0), abs(y1 - y0), 1)
        for i in range(n + 1):
            self.p(round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n), c, **kw)

    def mirror(self):
        f = Fig(self.w, self.h)
        f.px = {(self.w - 1 - x, y): c for (x, y), c in self.px.items()}
        f.post = {(self.w - 1 - x, y): c for (x, y), c in self.post.items()}
        f.noshade = {(self.w - 1 - x, y) for (x, y) in self.noshade}
        return f

    def shift(self, dx, dy):
        f = Fig(self.w, self.h)
        for (x, y), c in self.px.items():
            f.p(x + dx, y + dy, c)
        for (x, y), c in self.post.items():
            f.p(x + dx, y + dy, c, post=True)
        f.noshade = {(x + dx, y + dy) for (x, y) in self.noshade}
        return f

    def render(self, outline=REAL["ink"], shade_map=SHADE, shade=True, alpha=255) -> Image.Image:
        img = Image.new("RGBA", (self.w, self.h), (0, 0, 0, 0))
        pix = img.load()
        filled = set(self.px)
        # 阴影：右边或下边贴着空白的像素，压暗一级
        for (x, y), c in self.px.items():
            col = c
            if shade and shade_map and (x, y) not in self.noshade:
                if (x + 1, y) not in filled or (x, y + 1) not in filled:
                    col = shade_map.get(c, c)
            pix[x, y] = (*hex2rgb(col), alpha)
        # 描边：4 邻域外扩 1 像素
        if outline:
            oc = hex2rgb(outline)
            for (x, y) in filled:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    q = (x + dx, y + dy)
                    if q not in filled and 0 <= q[0] < self.w and 0 <= q[1] < self.h:
                        pix[q] = (*oc, alpha)
        for (x, y), c in self.post.items():
            if isinstance(c, tuple):
                pix[x, y] = c
            else:
                pix[x, y] = (*hex2rgb(c), alpha)
        return img


def from_ascii(rows, cmap, w=None, h=None, ox=0, oy=0, fig=None, **kw):
    """把 ASCII 图案画进 Fig。'.' 和空格是透明。"""
    h = h or len(rows)
    w = w or max(len(r) for r in rows)
    f = fig or Fig(w, h)
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in ". ":
                continue
            f.p(x + ox, y + oy, cmap[ch], **kw)
    return f


# ---------------------------------------------------------------- 拼表与清单
def make_sheet(frames, cols=8):
    fw, fh = frames[0].size
    cols = min(cols, len(frames))
    rows = math.ceil(len(frames) / cols)
    sheet = Image.new("RGBA", (fw * cols, fh * rows), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        sheet.paste(f, ((i % cols) * fw, (i // cols) * fh))
    return sheet


def save(img: Image.Image, rel: str):
    path = ASSETS / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path)
    return rel.replace("\\", "/")


class SheetBuilder:
    """按顺序收集帧和动画，保证 PNG 和清单里的帧号永远一致。"""

    def __init__(self, key, fw, fh, layer="real", cols=8):
        self.key, self.fw, self.fh, self.layer, self.cols = key, fw, fh, layer, cols
        self.frames: list = []
        self.anims: list = []
        self.names: dict = {}

    def add(self, img, name=None):
        assert img.size == (self.fw, self.fh), (self.key, img.size)
        self.frames.append(img)
        i = len(self.frames) - 1
        if name:
            self.names[name] = i
        return i

    def anim(self, name, frames, rate, repeat=-1):
        self.anims.append({
            "key": f"{self.key}_{name}", "name": name,
            "frames": list(frames), "frame_rate": rate, "repeat": repeat,
        })

    def remapped(self, key, fn, layer="dark"):
        sb = SheetBuilder(key, self.fw, self.fh, layer, self.cols)
        sb.frames = [fn(f) for f in self.frames]
        sb.names = dict(self.names)
        sb.anims = [dict(a, key=f"{key}_{a['name']}") for a in self.anims]
        return sb

    def write(self, folder, **extra):
        rel = save(make_sheet(self.frames, self.cols), f"{folder}/{self.key}.png")
        e = {
            "key": self.key, "type": "spritesheet", "file": rel,
            "frame_width": self.fw, "frame_height": self.fh,
            "frame_count": len(self.frames), "columns": min(self.cols, len(self.frames)),
            "layer": self.layer, "animations": self.anims,
        }
        if self.names:
            e["frame_names"] = self.names
        e.update(extra)
        return e


def image_entry(key, img, rel, layer="real", **extra):
    rel = save(img, rel)
    e = {"key": key, "type": "image", "file": rel, "width": img.width,
         "height": img.height, "layer": layer}
    e.update(extra)
    return e


def upscale(img, k):
    return img.resize((img.width * k, img.height * k), Image.NEAREST)
