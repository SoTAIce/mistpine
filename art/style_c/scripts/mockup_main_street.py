"""风格 C 分辨率样张：主街同一画面，三个规格 × 现实 / 暗面。

用法：python art/style_c/scripts/mockup_main_street.py
输出：art/style_c/mockups/v{1,2,3}_{real,dark}.png（原尺寸）和 *_x4.png（4 倍），
      art/style_c/compare.png（三行：V1 / V2 / V3，左现实右暗面，统一显示到 960×540）

做法：场景按"世界单位"(wu) 摆放，孩子高 = 32 wu。每个版本用 u = 孩子像素高 / 32 把
世界换算成像素，再按版本的原生分辨率裁取镜头。所有颜色都来自 C1 / C2 调色板
（palette.py），光照算完后吸附回调色板，结果是确定的（固定随机种子）。
"""
import math
import os
import random

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(HERE)
MOCK = os.path.join(OUT, 'mockups')

# ---------------------------------------------------------------- 调色板
C1 = {  # 现实层 32 色
    'ink': '#1c1418', 'shadow': '#2e2529', 'red': '#a8443a', 'asphalt': '#4d4240',
    'fog_dk': '#504a54', 'fog': '#77727a', 'fog_lt': '#a8a2a6', 'pavement': '#8a766b',
    'pavement_lt': '#a8948a', 'brick_dk': '#54302a', 'brick': '#7a3a2b', 'wood_dk': '#4a3428',
    'wood': '#74503a', 'wood_lt': '#b58a60', 'pine_dk': '#262a20', 'pine': '#3c4530',
    'mustard_dk': '#7c551a', 'mustard': '#b08030', 'leaf': '#c4622e', 'lamp_glow': '#e8c27a',
    'lamp': '#fff4c8', 'neon_cyan': '#58e0e4', 'cyan_dk': '#2f5e66', 'neon_red': '#e8463c',
    'red_dk': '#6a2224', 'denim_dk': '#2a3a52', 'denim': '#4a6a92', 'teal': '#8cbab4',
    'skin_lt': '#edb086', 'skin_md': '#c17d48', 'skin_dk': '#6e4430', 'white': '#f2ece0',
}
C2 = {  # 暗面层 28 色
    'void': '#05080a', 'deep': '#0a1214', 'ink': '#112023', 'slate_dk': '#172c30',
    'slate': '#1e373b', 'teal_dk': '#2d4a52', 'teal': '#446b6b', 'teal_lt': '#5e7a7c',
    'fog': '#2e4244', 'ash': '#889488', 'ash_lt': '#abbabf', 'hole': '#e8f4f0',
    'vine_dk': '#3a4a4c', 'vine': '#7e8a8c', 'vine_lt': '#b4bcbc', 'red_deep': '#3e1416',
    'red': '#760e0e', 'red_glow': '#b0242a', 'red_neon': '#ff4a44', 'k_denim': '#3e5a72',
    'k_teal': '#5a8a8e', 'k_orange': '#a8602a', 'k_red': '#8a2e2a', 'k_skin_lt': '#b88a6c',
    'k_skin_md': '#8a5e44', 'k_skin_dk': '#5a3a2e', 'k_white': '#c8ccc8', 'film': '#3a302c',
}
# 环境：C1 名 → C2 名（暗面不是简单反相，而是"压暗 + 去暖色 + 青灰"）
ENV_DARK = {
    'ink': 'void', 'shadow': 'deep', 'red': 'slate_dk', 'asphalt': 'deep', 'fog_dk': 'ink',
    'fog': 'slate', 'fog_lt': 'teal_dk', 'pavement': 'slate', 'pavement_lt': 'teal_dk',
    'brick_dk': 'ink', 'brick': 'slate_dk', 'wood_dk': 'ink', 'wood': 'slate_dk', 'wood_lt': 'slate',
    'pine_dk': 'deep', 'pine': 'ink', 'mustard_dk': 'slate_dk', 'mustard': 'slate',
    'leaf': 'vine_dk', 'lamp_glow': 'slate', 'lamp': 'teal_dk', 'neon_cyan': 'teal_dk',
    'cyan_dk': 'ink', 'neon_red': 'red_neon', 'red_dk': 'red', 'denim_dk': 'ink',
    'denim': 'slate_dk', 'teal': 'teal_dk', 'skin_lt': 'teal_dk', 'skin_md': 'slate',
    'skin_dk': 'slate_dk', 'white': 'teal_lt',
}
# 孩子：暗面保持原色（压暗、略去饱和）
KID_DARK = {
    'ink': 'deep', 'shadow': 'ink', 'red': 'k_red', 'red_dk': 'red_deep', 'neon_red': 'k_red',
    'denim': 'k_denim', 'denim_dk': 'slate_dk', 'teal': 'k_teal', 'cyan_dk': 'teal_dk',
    'leaf': 'k_orange', 'mustard': 'k_orange', 'skin_lt': 'k_skin_lt', 'skin_md': 'k_skin_md',
    'skin_dk': 'k_skin_dk', 'white': 'k_white', 'fog_lt': 'ash', 'fog': 'teal_lt',
    'fog_dk': 'slate', 'wood': 'film', 'wood_dk': 'ink', 'wood_lt': 'k_skin_md',
    'lamp': 'hole', 'lamp_glow': 'ash_lt', 'pavement_lt': 'ash', 'asphalt': 'ink',
    'brick': 'k_red', 'brick_dk': 'red_deep', 'pine': 'ink', 'pine_dk': 'deep', 'mustard_dk': 'film',
    'pavement': 'teal', 'neon_cyan': 'ash_lt',
}


def hx(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def nearest(rgb, pal):
    best, bd = None, 1e18
    for c in pal:
        d = (c[0] - rgb[0]) ** 2 * 3 + (c[1] - rgb[1]) ** 2 * 4 + (c[2] - rgb[2]) ** 2 * 2
        if d < bd:
            best, bd = c, d
    return best


# ---------------------------------------------------------------- 版本
VERSIONS = {
    #       画面 W×H, 瓦片, 孩子 W×H
    'v1': dict(sw=320, sh=180, tile=16, kw=24, kh=32),
    'v2': dict(sw=320, sh=180, tile=16, kw=32, kh=48),
    'v3': dict(sw=480, sh=270, tile=24, kw=36, kh=54),
}
WORLD_W, WORLD_H = 340, 180  # 世界宽高（wu），V1 的镜头正好 320×180
FOCUS = (172, 118)            # 镜头对准的世界点（孩子群中间偏上）


class Cam:
    """世界单位 → 屏幕像素。"""

    def __init__(self, v):
        self.v = v
        self.u = v['kh'] / 32.0
        vw, vh = v['sw'] / self.u, v['sh'] / self.u
        self.x0 = min(max(FOCUS[0] - vw / 2, 0), WORLD_W - vw)
        self.y0 = min(max(FOCUS[1] - vh / 2 + 10, 0), WORLD_H - vh)
        if v['kh'] == 32:
            self.x0, self.y0 = 10, 0

    def X(self, x):
        return int(round((x - self.x0) * self.u))

    def Y(self, y):
        return int(round((y - self.y0) * self.u))

    def L(self, n):  # 长度
        return max(1, int(round(n * self.u)))


# ---------------------------------------------------------------- 绘图（语义色名，环境）
class Painter:
    def __init__(self, cam, pal_names):
        self.c = cam
        self.img = Image.new('RGB', (cam.v['sw'], cam.v['sh']), hx(C1['fog_dk']))
        self.d = ImageDraw.Draw(self.img)
        self.pal = pal_names  # name -> hex

    def col(self, n):
        return hx(self.pal[n] if n in self.pal else C2[n])

    def rect(self, x, y, w, h, fill, outline=None):
        c = self.c
        x0, y0, x1, y1 = c.X(x), c.Y(y), c.X(x + w) - 1, c.Y(y + h) - 1
        if x1 < x0 or y1 < y0:
            return
        self.d.rectangle([x0, y0, x1, y1], fill=self.col(fill), outline=self.col(outline) if outline else None)

    def prect(self, x0, y0, x1, y1, fill):  # 像素坐标
        if x1 >= x0 and y1 >= y0:
            self.d.rectangle([x0, y0, x1, y1], fill=self.col(fill))

    def line(self, pts, fill, w=1):
        self.d.line([(self.c.X(x), self.c.Y(y)) for x, y in pts], fill=self.col(fill), width=w)

    def px(self, x, y, fill):
        if 0 <= x < self.img.width and 0 <= y < self.img.height:
            self.img.putpixel((x, y), self.col(fill))


def draw_env(p, dark, rng):
    c = p.c
    u = c.u
    T = c.v['tile']
    W, H = p.img.size
    # 天空 / 雾
    p.d.rectangle([0, 0, W, H], fill=p.col('fog_dk'))
    for i in range(0, c.Y(30)):
        if i % 3 == 0:
            p.d.line([(0, i), (W, i)], fill=p.col('fog_dk'))
    # 松树（远景）
    for tx in range(-10, WORLD_W + 20, 22):
        h = 46 + (tx * 7919) % 18
        base = 60
        top = base - h
        for k in range(0, h, 2):
            ww = (k / h) * 13 + 1
            y = top + k
            tone = 'pine_dk' if (k // 6) % 2 else 'pine'
            p.rect(tx - ww / 2, y, ww, 2.2, tone)
    # ---- 店面 ----
    shops = [
        dict(x=2, w=78, top=20, kind='arcade'),
        dict(x=80, w=76, top=8, kind='tv'),
        dict(x=156, w=74, top=10, kind='hardware'),
        dict(x=236, w=104, top=30, kind='diner'),
    ]
    FB = 90  # 立面底边
    bh = max(2, int(round(2.4 * u)))  # 砖高（像素）
    for s in shops:
        x, w, top, k = s['x'], s['w'], s['top'], s['kind']
        if k == 'diner':
            p.rect(x, top, w, FB - top, 'fog', 'ink')
            p.rect(x + 2, top + 2, w - 4, 6, 'fog_lt')
            p.rect(x, top + 20, w, 3, 'neon_red' if not dark else 'red_dk')
            p.rect(x, FB - 12, w, 2.5, 'red_dk')
            p.rect(x, FB - 8, w, 2.5, 'red')
            p.rect(x, FB - 4, w, 4, 'fog_lt', 'ink')
            continue
        wall = 'brick' if k != 'hardware' else 'wood'
        p.rect(x, top, w, FB - top, wall, 'ink')
        # 砖纹
        x0, x1 = c.X(x) + 1, c.X(x + w) - 2
        y0, y1 = c.Y(top) + 1, c.Y(FB) - 2
        mortar = 'brick_dk' if wall == 'brick' else 'wood_dk'
        bw = bh * 2 + 1
        for row, yy in enumerate(range(y0, y1, bh + 1)):
            p.d.line([(x0, yy + bh), (x1, yy + bh)], fill=p.col(mortar))
            off = (row % 2) * (bw // 2)
            if wall == 'brick':
                for xx in range(x0 + off, x1, bw):
                    p.d.line([(xx, yy), (xx, yy + bh)], fill=p.col(mortar))
        # 屋檐
        p.rect(x - 1, top - 3, w + 2, 4, 'shadow', 'ink')
        p.rect(x, FB - 46, w, 3, mortar)
    # 拱廊店：霓虹摇杆招牌、门、橱窗里的街机
    s = shops[0]
    p.rect(14, 38, 30, 16, 'shadow', 'cyan_dk')
    if not dark:
        p.rect(15, 39, 28, 14, 'shadow', 'neon_cyan')
    p.rect(23, 47, 12, 3, 'neon_cyan' if not dark else 'fog')
    p.rect(28.5, 41, 1.4, 6, 'neon_cyan' if not dark else 'fog')
    p.rect(27, 40, 4, 3, 'neon_red' if not dark else 'fog')
    p.rect(8, 58, 15, 32, 'wood', 'ink')
    p.rect(10, 61, 11, 10, 'shadow')
    p.rect(19, 75, 1.5, 2, 'mustard')
    p.rect(28, 58, 44, 32, 'shadow', 'ink')
    for i, cx in enumerate([32, 44, 56]):
        p.rect(cx, 64, 9, 26, 'denim_dk' if i != 1 else 'red_dk', 'ink')
        p.rect(cx + 1.5, 66, 6, 6, 'neon_cyan' if not dark else 'void')
        p.rect(cx + 1, 75, 7, 2, 'fog')
    # 电视维修：木招牌、橱窗电视墙
    p.rect(94, 22, 48, 18, 'wood_lt', 'ink')
    p.rect(110, 26, 16, 11, 'wood_dk', 'ink')
    p.rect(112, 28, 10, 7, 'fog')
    p.line([(114, 26), (111, 22)], 'ink')
    p.line([(120, 26), (123, 22)], 'ink')
    p.rect(84, 52, 16, 38, 'wood_dk', 'ink')
    p.rect(86, 55, 12, 16, 'fog_lt' if not dark else 'void')
    p.rect(104, 52, 48, 34, 'shadow', 'wood_dk')
    tvs = [(108, 68, 12, 10), (122, 68, 12, 10), (136, 70, 11, 9), (112, 58, 11, 10), (126, 59, 12, 9)]
    for (x, y, w, h) in tvs:
        p.rect(x, y, w, h, 'fog', 'ink')
        p.rect(x + 1.5, y + 1.5, w - 3, h - 3.5, 'teal' if not dark else 'void')
        if not dark:
            p.rect(x + 2, y + 2, 2, 1.5, 'white')
    p.rect(104, 86, 48, 4, 'brick_dk', 'ink')
    # 五金店：芥末色遮阳篷、扳手招牌
    p.rect(168, 16, 48, 22, 'fog_lt', 'ink')
    p.rect(176, 25, 32, 4, 'fog_dk')
    p.rect(173, 23, 6, 8, 'fog_dk')
    p.rect(205, 23, 6, 8, 'fog_dk')
    p.rect(156, 46, 74, 10, 'mustard', 'ink')
    for i in range(0, 74, 8):
        p.rect(156 + i, 46, 4, 10, 'mustard_dk')
    sx0, sx1 = c.X(156), c.X(230)
    sy = c.Y(56)
    for xx in range(sx0, sx1, max(3, T // 4)):
        p.d.pieslice([xx, sy - 2, xx + max(3, T // 4) - 1, sy + 1], 0, 180, fill=p.col('mustard_dk'))
    p.rect(160, 58, 16, 32, 'wood_dk', 'ink')
    p.rect(162, 61, 12, 12, 'shadow' if not dark else 'void')
    p.rect(180, 60, 46, 28, 'shadow', 'wood_dk')
    if not dark:
        for i in range(7):
            p.rect(183 + i * 6, 63, 1.5, 9, 'fog_lt')
            p.rect(182 + i * 6, 63, 3.5, 2, 'red' if i % 2 else 'fog')
        p.rect(184, 77, 18, 2, 'denim')
        p.rect(206, 76, 16, 2, 'red')
    # 小餐馆：门、破窗、霓虹奶昔杯
    p.rect(244, 54, 30, 22, 'shadow', 'ink')
    p.rect(302, 54, 30, 22, 'shadow', 'ink')
    p.rect(280, 52, 18, 38, 'red_dk', 'ink')
    p.rect(284, 56, 10, 10, 'shadow')
    if not dark:
        p.rect(246, 56, 6, 2, 'fog')
        p.rect(304, 56, 6, 2, 'fog')
    p.line([(250, 60), (256, 66), (262, 58), (266, 70)], 'fog' if not dark else 'teal_dk')
    # 霓虹杯
    p.rect(296, 4, 34, 22, 'shadow', 'ink')
    cup = [(306, 9), (320, 9), (318, 23), (308, 23), (306, 9)]
    p.line(cup, 'neon_red', max(1, int(u)))
    p.line([(315, 9), (319, 4)], 'neon_red', max(1, int(u)))
    p.line([(307, 13), (319, 13)], 'neon_red')
    # ---- 人行道、路缘、马路 ----
    p.rect(0, FB, WORLD_W, 26, 'pavement')
    y0, y1 = c.Y(FB), c.Y(FB + 26)
    ox = c.X(0)
    for xx in range(ox % T, W, T):
        p.d.line([(xx, y0), (xx, y1)], fill=p.col('fog'))
    p.d.line([(0, y0 + (y1 - y0) // 2), (W, y0 + (y1 - y0) // 2)], fill=p.col('fog'))
    p.d.line([(0, y0), (W, y0)], fill=p.col('fog_dk'))
    # 裂缝
    for k in range(5):
        cx, cy = rng.randint(0, W), rng.randint(y0 + 2, y1 - 3)
        pts = [(cx, cy)]
        for _ in range(3):
            cx += rng.choice((-1, 1)) * rng.randint(1, 3)
            cy += rng.randint(0, 2)
            pts.append((cx, min(cy, y1 - 1)))
        p.d.line(pts, fill=p.col('fog'))
    p.rect(0, FB + 26, WORLD_W, 3.5, 'pavement_lt')
    p.rect(0, FB + 29.5, WORLD_W, 2, 'fog_dk')
    p.rect(0, FB + 31.5, WORLD_W, WORLD_H, 'asphalt')
    # 柏油颗粒
    ry0 = c.Y(FB + 32)
    for _ in range(int(W * (H - ry0) / 120)):
        p.px(rng.randint(0, W - 1), rng.randint(ry0, H - 1), 'shadow' if rng.random() < .6 else 'fog_dk')
    # 路边排水格栅
    p.rect(140, FB + 29, 10, 2.5, 'shadow', 'ink')


def draw_lamp_post(p, dark, lx=74):
    FB = 90
    p.rect(lx - 1.6, 40, 3.2, FB + 14 - 40, 'shadow', 'ink')
    p.rect(lx - 3, FB + 10, 6, 4, 'shadow', 'ink')
    p.rect(lx - 5, 33, 10, 3, 'shadow', 'ink')
    p.rect(lx - 4, 36, 8, 7, 'lamp' if not dark else 'fog_dk', 'ink')
    p.rect(lx - 3, 30, 6, 3, 'shadow', 'ink')


def draw_pole(p, dark, x=6):
    p.rect(x - 2, 4, 4, 110, 'wood_dk', 'ink')
    p.rect(x - 14, 14, 30, 3, 'wood_dk', 'ink')
    p.line([(x - 12, 14), (x - 40, 20)], 'ink')
    p.line([(x + 14, 14), (x + 120, 2)], 'ink')
    p.line([(x + 10, 14), (x + 130, 10)], 'ink')


def draw_wagon(p, dark, x=18, y=104):
    """旅行车：长 76 wu，高 26 wu（车身底边 y+22）。"""
    u = p.c.u
    p.rect(x + 2, y + 24, 72, 3, 'shadow')  # 影子
    p.rect(x, y + 9, 76, 14, 'wood_lt', 'ink')          # 车身
    p.rect(x + 14, y, 50, 11, 'wood_lt', 'ink')         # 车厢顶
    p.rect(x + 16, y + 2, 13, 7, 'shadow')              # 车窗
    p.rect(x + 31, y + 2, 14, 7, 'shadow')
    p.rect(x + 47, y + 2, 15, 7, 'shadow')
    if not dark:
        p.rect(x + 17, y + 3, 3, 1.2, 'fog_lt')
        p.rect(x + 48, y + 3, 3, 1.2, 'fog_lt')
    p.rect(x + 17, y - 2.5, 44, 1.5, 'fog', 'ink')      # 行李架
    for k in range(5):
        p.rect(x + 18 + k * 10, y - 2, 1.2, 2.5, 'fog')
    p.rect(x + 3, y + 13, 70, 7, 'wood', 'ink')         # 木纹侧板
    for k in range(0, 70, 9):
        p.rect(x + 3 + k, y + 16, 6, 0.8, 'wood_dk')
    p.rect(x - 1, y + 19, 4, 3, 'fog_lt', 'ink')        # 保险杠
    p.rect(x + 73, y + 19, 4, 3, 'fog_lt', 'ink')
    p.rect(x, y + 11, 3, 2, 'lamp' if not dark else 'fog_dk')
    for wx in (x + 14, x + 60):                         # 轮子
        r = 6
        p.d.ellipse([p.c.X(wx - r), p.c.Y(y + 22 - r), p.c.X(wx + r), p.c.Y(y + 22 + r)],
                    fill=p.col('ink'))
        rr = 2.6
        p.d.ellipse([p.c.X(wx - rr), p.c.Y(y + 22 - rr), p.c.X(wx + rr), p.c.Y(y + 22 + rr)],
                    fill=p.col('fog'))


# ---------------------------------------------------------------- 孩子 & 自行车（像素空间）
def outline_and_shade(img, ink, shade_fn):
    """四邻域外描边 + 右 / 下边一级阴影（和现有 pixlib 规则一致）。"""
    W, H = img.size
    src = img.load()
    out = img.copy()
    o = out.load()
    for y in range(H):
        for x in range(W):
            a = src[x, y][3]
            if a:
                r = x + 1 < W and src[x + 1, y][3]
                b = y + 1 < H and src[x, y + 1][3]
                if not r or not b:
                    o[x, y] = shade_fn(src[x, y][:3]) + (255,)
            else:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < W and 0 <= ny < H and src[nx, ny][3]:
                        o[x, y] = ink + (255,)
                        break
    return out


KIDS = {
    'theo': dict(skin='skin_lt', hair='wood', top='teal', top_dk='cyan_dk', legs='denim',
                 shoe='white', hat='red', prop='clipboard', tall=0.0),
    'june': dict(skin='skin_dk', hair='ink', top='leaf', top_dk='red_dk', legs='denim',
                 shoe='wood', bib='denim', prop='walkie', glasses=True, braids=True, tall=0.0),
    'felix': dict(skin='skin_md', hair='ink', top='denim', top_dk='denim_dk', legs='shadow',
                  shoe='neon_red', tee='white', prop=None, messy=True, tall=0.06),
}


def draw_kid(name, W, H, pal, dark=False):
    """在 W×H 帧里画正面站立的孩子。比例：头约 1/3.6 身高（C1 约 1:4，游戏里略放大头）。"""
    k = KIDS[name]
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    def C(n):
        return hx(pal[n]) + (255,)

    def R(x0, y0, x1, y1, n):
        if x1 >= x0 and y1 >= y0:
            d.rectangle([x0, y0, x1, y1], fill=C(n))

    def P(f):
        return int(round(f * H))

    cx = W // 2
    big = H >= 40
    foot = H - 2                         # 鞋底行，下面一行留给描边
    top = 2 - P(k['tall'])
    hh = P(0.26)                         # 头高
    hw = hh + (1 if big else 1)          # 头宽
    hy0 = top + 1
    hy1 = hy0 + hh - 1
    hx0 = cx - hw // 2
    hx1 = hx0 + hw - 1
    ty0 = hy1 + 1
    ty1 = ty0 + P(0.28) - 1              # 躯干
    tw = max(hw - 2, P(0.26))
    tx0 = cx - tw // 2
    tx1 = tx0 + tw - 1
    ly0 = ty1 + 1
    sh = max(2, P(0.06))                 # 鞋高
    ly1 = foot - sh
    lw = max(3, (tw - 1) // 2)
    gap = 0 if not big else 1
    aw = max(2, P(0.07))                 # 手臂宽
    # 腿 / 鞋
    lx0, lx1, rx0, rx1 = cx - lw, cx - 1, cx + gap, cx + gap + lw - 1
    R(lx0, ly0, lx1, ly1, k['legs'])
    R(rx0, ly0, rx1, ly1, k['legs'])
    R(lx0 - 1 + gap, ly0, rx1 + 1 - gap, ly0 + (1 if big else 0), k['legs'])   # 胯部连起来
    if not gap:
        d.line([(cx, ly0 + 2), (cx, ly1)], fill=C(k['top_dk'] if k['legs'] == 'shadow' else 'denim_dk'))
    R(lx0 - 1, ly1 + 1, lx1, foot, k['shoe'])
    R(rx0, ly1 + 1, rx1 + 1, foot, k['shoe'])
    if big:
        sole = 'ink' if k['shoe'] != 'white' else 'fog_lt'
        R(lx0 - 1, foot, lx1, foot, sole)
        R(rx0, foot, rx1 + 1, foot, sole)
    # 躯干
    R(tx0, ty0, tx1, ty1, k['top'])
    R(tx0, ty1 - (1 if not big else 2), tx1, ty1, k['top_dk'])   # 下摆
    if k.get('bib'):                     # 琼的背带裤
        R(tx0 + 2, ty0 + P(0.10), tx1 - 2, ty1, k['bib'])
        R(tx0, ty0 + P(0.18), tx1, ty1, k['bib'])
        d.line([(tx0 + 2, ty0), (tx0 + 2, ty0 + P(0.10))], fill=C(k['bib']))
        d.line([(tx1 - 2, ty0), (tx1 - 2, ty0 + P(0.10))], fill=C(k['bib']))
        R(cx - 1, ty0 + P(0.12), cx, ty0 + P(0.12) + (1 if big else 0), 'mustard')
    if k.get('tee'):                     # 菲利克斯：敞怀夹克 + 白 T
        R(cx - max(1, tw // 6), ty0, cx + max(1, tw // 6) - 1 + (tw % 2), ty1, k['tee'])
        d.line([(cx - max(1, tw // 6) - 1, ty0), (cx - max(1, tw // 6) - 1, ty1)], fill=C(k['top_dk']))
        if big:
            R(tx0 + 1, ty0 + P(0.08), tx0 + 3, ty0 + P(0.08) + 1, k['top_dk'])
    elif not k.get('bib'):
        d.line([(cx, ty0 + 1), (cx, ty1 - 1)], fill=C(k['top_dk']))   # 拉链
    # 手臂
    ay0, ay1 = ty0 + 1, ty1 + P(0.04)
    R(tx0 - aw, ay0, tx0 - 1, ay1 - 1, k['top'])
    R(tx1 + 1, ay0, tx1 + aw, ay1 - 1, k['top'])
    if aw >= 2:
        d.line([(tx0 - 1, ay0 + 1), (tx0 - 1, ay1 - 2)], fill=C(k['top_dk']))
        d.line([(tx1 + 1, ay0 + 1), (tx1 + 1, ay1 - 2)], fill=C(k['top_dk']))
    R(tx0 - aw, ay1, tx0 - 1, ay1 + max(1, P(0.04)), k['skin'])
    R(tx1 + 1, ay1, tx1 + aw, ay1 + max(1, P(0.04)), k['skin'])
    # 头
    d.rounded_rectangle([hx0, hy0, hx1, hy1], radius=max(1, hh // 4), fill=C(k['skin']))
    # 头发 / 帽子
    hair = k['hair']
    if k.get('hat'):
        R(hx0 - 1 + 1, hy0 - 1, hx1, hy0 + hh // 3, k['hat'])
        R(hx0 - 1, hy0 + hh // 3, hx1 + 1, hy0 + hh // 3 + (1 if big else 0), 'red_dk')  # 帽檐
        R(cx - 1, hy0 + 1, cx, hy0 + 2 + (1 if big else 0), 'white')                       # 帽标
        R(hx0, hy0 + hh // 3 + 1, hx0, hy0 + hh // 2 + 1, hair)
        R(hx1, hy0 + hh // 3 + 1, hx1, hy0 + hh // 2 + 1, hair)
    elif k.get('messy'):
        d.rounded_rectangle([hx0 - 1, hy0 - 2, hx1 + 1, hy0 + hh // 3], radius=max(1, hh // 4), fill=C(hair))
        for i, xx in enumerate(range(hx0 - 1, hx1 + 2, 2 if not big else 3)):
            d.line([(xx, hy0 - 3 - (i % 2)), (xx, hy0 - 1)], fill=C(hair))
        R(hx0 - 1, hy0, hx0, hy0 + hh // 2 + 1, hair)
        R(hx1, hy0, hx1 + 1, hy0 + hh // 2, hair)
        R(hx0 + 2, hy0 + hh // 3, hx0 + 2 + max(1, hh // 4), hy0 + hh // 3 + 1, hair)  # 刘海
    else:
        d.rounded_rectangle([hx0 - 1, hy0 - 1, hx1 + 1, hy0 + hh // 3], radius=max(1, hh // 4), fill=C(hair))
        R(hx0 - 1, hy0 + 2, hx1 + 1, hy0 + hh // 4, hair)
        R(hx0 - 1, hy0, hx0, hy0 + hh // 2, hair)
        R(hx1, hy0, hx1 + 1, hy0 + hh // 2, hair)
    if k.get('braids'):
        for bx in (hx0 - 1, hx1):
            for yy in range(hy0 + hh // 2, ty0 + P(0.12), 2):
                R(bx, yy, bx + 1, yy, hair)
                R(bx, yy + 1, bx + 1, yy + 1, 'shadow')
    # 脸
    ey = hy0 + int(hh * 0.55)
    es = 2 if big else 1
    ex0 = cx - 2 - es - (1 if big else 0)
    ex1 = cx + 1 + (1 if big else 0)
    for ex in (ex0, ex1):
        R(ex, ey, ex + es - 1, ey + 1, 'ink')
        if big:
            R(ex + es - 1, ey, ex + es - 1, ey, 'white')
            R(ex - (0 if name != 'theo' else 0), ey - 2, ex + es - 1, ey - 2,
              'ink' if name != 'june' else 'ink')  # 眉
    if k.get('glasses'):
        gc = 'fog_lt'
        for ex in (ex0, ex1):
            d.rectangle([ex - 1, ey - 1, ex + es, ey + 2], outline=C(gc))
        d.line([(ex0 + es + 1, ey), (ex1 - 2, ey)], fill=C(gc))
    my = ey + (3 if big else 2) + (1 if big and H > 50 else 0)
    mw = 2 if not big else 3
    mc = 'skin_dk' if k['skin'] != 'skin_dk' else 'ink'
    if name == 'theo':                   # 西奥：皱眉、抿嘴
        R(cx - mw // 2, my, cx - mw // 2 + mw - 1, my, mc)
    elif name == 'felix':
        R(cx - mw // 2, my, cx - mw // 2 + mw - 1, my, mc)
        if big:
            R(cx - mw // 2 + 1, my, cx - mw // 2 + mw - 1, my, 'white')
    else:
        R(cx - mw // 2, my, cx - mw // 2 + mw - 1, my, mc)
    if big:
        R(hx1 - 1, ey + 1, hx1 - 1, ey + 2, 'skin_md' if k['skin'] == 'skin_lt' else 'skin_dk')
    # 道具
    if k['prop'] == 'clipboard':
        bw, bh2 = max(4, P(0.17)), max(5, P(0.2))
        bx0, by0 = tx1 - bw + 2, ty0 + P(0.08)
        R(bx0, by0, bx0 + bw - 1, by0 + bh2 - 1, 'wood')
        R(bx0 + 1, by0 + 1, bx0 + bw - 2, by0 + bh2 - 2, 'white')
        R(bx0 + bw // 2 - 1, by0 - 1, bx0 + bw // 2, by0, 'fog')
        for yy in range(by0 + 2, by0 + bh2 - 2, 2):
            R(bx0 + 1, yy, bx0 + bw - 3, yy, 'fog')
        R(bx0 - 1, by0 + bh2 // 2, bx0, by0 + bh2 // 2 + 1, k['skin'])
    elif k['prop'] == 'walkie':
        wx0 = tx1 + 1
        wy0 = ty0 - P(0.04)
        R(tx1 + 1, wy0, tx1 + aw, ay0, k['top'])          # 抬起的手臂
        R(wx0, wy0 - P(0.10), wx0 + max(2, P(0.06)), wy0 + 1, 'shadow')
        if big:
            R(wx0 + 1, wy0 - P(0.08), wx0 + 1, wy0 - P(0.08) + 1, 'neon_red')
        R(wx0, wy0 + 1, wx0 + aw - 1, wy0 + 1 + max(1, P(0.03)), k['skin'])
    elif k['prop'] == 'flashlight':
        fx0 = tx1 + aw
        fy = ty0 + P(0.10)
        R(tx1 + 1, fy - 1, tx1 + aw + 1, fy + max(1, P(0.03)), k['top'])
        R(fx0, fy - 1, fx0 + max(3, P(0.10)), fy + 1, 'fog')
        R(fx0 + max(3, P(0.10)), fy - 1, fx0 + max(3, P(0.10)), fy + 1, 'lamp')
    shade_pal = [hx(v) for v in pal.values()]

    def shade(rgb):
        t = tuple(int(v * 0.74) for v in rgb)
        n = nearest(t, shade_pal)
        return n if n != rgb else t

    return outline_and_shade(img, hx(pal['ink']), shade)


def draw_bike(W, H, pal, frame_col):
    """自行车侧视图，高约孩子身高的 0.6。"""
    bw = int(H * 1.15)
    bh = int(H * 0.62)
    img = Image.new('RGBA', (bw + 2, bh + 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    C = lambda n: hx(pal[n]) + (255,)
    r = int(bh * 0.40)
    lw = 1 if H < 40 else 2
    cyb = bh - r
    w1, w2 = (r + 1, cyb), (bw - r - 1, cyb)
    for wx, wy in (w1, w2):
        d.ellipse([wx - r, wy - r, wx + r, wy + r], outline=C('ink'), width=lw + (1 if H >= 40 else 0))
        d.ellipse([wx - r + lw + 1, wy - r + lw + 1, wx + r - lw - 1, wy + r - lw - 1],
                  outline=C('fog'), width=1)
        d.point((wx, wy), fill=C('fog_lt'))
    seat = (int(bw * 0.38), int(bh * 0.18))
    bar = (int(bw * 0.72), int(bh * 0.10))
    crank = (int(bw * 0.47), cyb)
    for a, b in ((w1, seat), (seat, crank), (crank, w1), (crank, bar), (seat, (bar[0] - 2, bar[1] + 3)),
                 (bar, w2)):
        d.line([a, b], fill=C(frame_col), width=lw)
    d.line([(seat[0] - 3, seat[1] - 1), (seat[0] + 2, seat[1] - 1)], fill=C('ink'), width=lw + 1)
    d.line([(bar[0] - 2, bar[1] - 2), (bar[0] + 3, bar[1] - 3)], fill=C('fog_lt'), width=1)
    d.ellipse([crank[0] - 2, crank[1] - 2, crank[0] + 2, crank[1] + 2], outline=C('fog'))
    return img


# ---------------------------------------------------------------- 光照 & 吸附
def bayer(x, y):
    m = ((0, 8, 2, 10), (12, 4, 14, 6), (3, 11, 1, 9), (15, 7, 13, 5))
    return m[y % 4][x % 4] / 16.0 - 0.5


def apply_light(img, pal_hex, lights, ambient, tint=(1, 1, 1), dither=18):
    """lights: [(sx, sy, radius_px, strength, (r,g,b) add-color, squash)]"""
    pal = [hx(v) for v in pal_hex.values()]
    W, H = img.size
    src = img.load()
    out = Image.new('RGB', (W, H))
    o = out.load()
    cache = {}
    for y in range(H):
        for x in range(W):
            r, g, b = src[x, y]
            r, g, b = r * ambient * tint[0], g * ambient * tint[1], b * ambient * tint[2]
            lit = 0.0
            for (lx, ly, rad, st, add, sq) in lights:
                dx, dy = (x - lx), (y - ly) / sq
                dd = math.sqrt(dx * dx + dy * dy) / rad
                if dd < 1:
                    f = (1 - dd) ** 1.6 * st / 100.0
                    lit = max(lit, f)
                    r += add[0] * f
                    g += add[1] * f
                    b += add[2] * f
            j = bayer(x, y) * dither * min(1.0, lit * 3)
            key = (int(r + j) >> 2, int(g + j) >> 2, int(b + j) >> 2)
            if key not in cache:
                cache[key] = nearest((key[0] * 4, key[1] * 4, key[2] * 4), pal)
            o[x, y] = cache[key]
    return out


def cone_light(img, origin, direction, length, spread, pal_hex):
    """暗面手电光锥：沿方向加亮，再吸附暗面调色板。"""
    pal = [hx(v) for v in pal_hex.values()]
    W, H = img.size
    src = img.load()
    ox, oy = origin
    ang0 = math.atan2(direction[1], direction[0])
    for y in range(H):
        for x in range(W):
            dx, dy = x - ox, y - oy
            dist = math.hypot(dx, dy)
            if dist == 0 or dist > length:
                continue
            da = abs((math.atan2(dy, dx) - ang0 + math.pi) % (2 * math.pi) - math.pi)
            if da > spread:
                continue
            f = (1 - dist / length) ** 0.9 * (1 - da / spread) ** 0.5
            r, g, b = src[x, y]
            k = 150 * f + bayer(x, y) * 30
            src[x, y] = nearest((r + k * 0.85, g + k, b + k * 0.95), pal)


# ---------------------------------------------------------------- 组合场景
def render(vname, dark):
    v = VERSIONS[vname]
    cam = Cam(v)
    rng = random.Random(7)
    env_pal = {kk: (C2[ENV_DARK[kk]] if dark else vv) for kk, vv in C1.items()}
    p = Painter(cam, env_pal)
    draw_env(p, dark, rng)
    draw_pole(p, dark)
    draw_lamp_post(p, dark)
    draw_wagon(p, dark)
    u = cam.u
    W, H = p.img.size
    # ---- 光照 ----
    if not dark:
        lights = [
            (cam.X(74), cam.Y(44), 46 * u, 90, (70, 50, 10), 0.9),     # 路灯暖光
            (cam.X(74), cam.Y(108), 48 * u, 85, (85, 60, 15), 0.4),   # 路灯在地上的光池
            (cam.X(29), cam.Y(46), 22 * u, 60, (0, 60, 70), 0.8),      # 青色霓虹
            (cam.X(313), cam.Y(16), 34 * u, 70, (90, 0, 0), 0.9),      # 红色霓虹
            (cam.X(300), cam.Y(108), 34 * u, 60, (70, 0, 0), 0.4),     # 红光落在人行道
            (cam.X(128), cam.Y(72), 26 * u, 40, (10, 50, 55), 0.8),    # 电视墙
        ]
        img = apply_light(p.img, C1, lights, ambient=0.92, tint=(1.0, 0.97, 0.98))
    else:
        lights = [
            (cam.X(313), cam.Y(16), 40 * u, 140, (150, 10, 10), 0.9),
            (cam.X(300), cam.Y(108), 46 * u, 110, (120, 10, 10), 0.4),
        ]
        img = apply_light(p.img, C2, lights, ambient=0.8, dither=10)
        # 顶部雾气稍亮、底部几乎全黑
        pal = [hx(x) for x in C2.values()]
        px = img.load()
        for y in range(H):
            fall = y / H
            for x in range(W):
                if fall > 0.62:
                    r, g, b = px[x, y]
                    f = max(0.15, 1 - (fall - 0.62) * 2.2)
                    if (x + y) % 2 and f < 0.5:
                        f *= 0.7
                    px[x, y] = nearest((r * f, g * f, b * f), pal)
    q = Painter(cam, C1 if not dark else C2)
    q.img = img
    q.d = ImageDraw.Draw(img)
    # 暗面：灰色藤蔓
    if dark:
        vr = random.Random(11)
        for base_x in (52, 132, 196, 258):
            for _ in range(2):
                x, y = base_x + vr.uniform(-4, 4), 91
                ang = -math.pi / 2 + vr.uniform(-0.4, 0.4)
                stack = [(x, y, ang, 26 + vr.uniform(0, 22), 0)]
                while stack:
                    x, y, ang, ln, dep = stack.pop()
                    steps = int(ln)
                    pts = [(x, y)]
                    for s_ in range(steps):
                        ang += vr.uniform(-0.35, 0.35)
                        x += math.cos(ang)
                        y += math.sin(ang)
                        if y > 93:
                            break
                        pts.append((x, y))
                        if dep < 3 and vr.random() < 0.06:
                            stack.append((x, y, ang + vr.choice((-1, 1)) * vr.uniform(0.6, 1.2), ln * 0.45, dep + 1))
                    colr = 'vine' if dep == 0 else ('vine_dk' if dep > 1 else 'vine')
                    q.d.line([(cam.X(a), cam.Y(b)) for a, b in pts], fill=hx(C2[colr]),
                             width=max(1, int(u * (1.2 if dep == 0 else 0.7))))
                    if dep == 0:
                        q.d.line([(cam.X(a) - 1, cam.Y(b)) for a, b in pts[: len(pts) // 2]],
                                 fill=hx(C2['vine_lt']), width=1)
    # 落叶 / 灰絮
    lr = random.Random(3)
    for _ in range(70):
        wx, wy = lr.uniform(0, WORLD_W), lr.uniform(92, 132) if lr.random() < .75 else lr.uniform(132, 178)
        sx, sy = cam.X(wx), cam.Y(wy)
        if dark and wy > 140:
            continue
        colr = (('leaf' if lr.random() < .6 else 'lamp_glow') if not dark else
                ('vine_dk' if lr.random() < .6 else 'teal_dk'))
        pal = C1 if not dark else C2
        q.d.rectangle([sx, sy, sx + max(0, int(u) - 1) + (1 if lr.random() < .4 else 0), sy], fill=hx(pal[colr]))
    # ---- 自行车 + 孩子（深度排序：车在后）----
    kpal = C1 if not dark else {kk: C2[KID_DARK.get(kk, 'ink')] for kk in C1}
    kpal = dict(kpal)
    if dark:
        kpal['ink'] = C2['deep']
    kw, kh = v['kw'], v['kh']
    feet_y = 154
    kids = [('theo', 118, 'mustard', 104), ('june', 170, 'pine', 157), ('felix', 222, 'red', 210)]
    for nm, kx, bcol, bx in kids:
        bike = draw_bike(kw, kh, kpal, bcol)
        by = cam.Y(feet_y) - bike.height + 1
        img.paste(bike, (cam.X(bx) - bike.width // 2, by - int(u)), bike)
    for nm, kx, bcol, bx in kids:
        if dark and nm == 'june':
            KIDS['june']['prop'] = 'flashlight'
        spr = draw_kid(nm, kw, kh, kpal, dark)
        KIDS['june']['prop'] = 'walkie'
        sx, sy = cam.X(kx) - kw // 2, cam.Y(feet_y) - kh
        # 脚下影子
        sh_col = hx((C1 if not dark else C2)['shadow' if not dark else 'void'])
        q.d.ellipse([sx + kw // 2 - kw // 3, sy + kh - 3, sx + kw // 2 + kw // 3, sy + kh], fill=sh_col)
        img.paste(spr, (sx, sy), spr)
        if dark and nm == 'june':
            june_hand = (sx + kw // 2 + kw // 4 + max(3, int(kh * 0.1)) + 2, sy + int(kh * 0.37) + 2)
    if dark:
        cone_light(img, june_hand, (1, -0.08), 58 * u, 0.28, C2)
        sr = random.Random(5)
        for _ in range(int(70 * u)):
            sx, sy = sr.randint(0, W - 1), sr.randint(0, H - 1)
            img.putpixel((sx, sy), hx(C2['ash' if sr.random() < .7 else 'vine_dk']))
        for _ in range(int(26 * u)):    # 光锥里的孢子更亮
            ang = sr.uniform(-0.25, 0.25)
            dist = sr.uniform(4, 52 * u)
            sx = int(june_hand[0] + math.cos(ang) * dist)
            sy = int(june_hand[1] + math.sin(ang - 0.08) * dist)
            if 0 <= sx < W and 0 <= sy < H:
                img.putpixel((sx, sy), hx(C2['hole' if sr.random() < .5 else 'ash_lt']))
    else:
        # 前景雾（左下、右下）
        fr = random.Random(9)
        fog_c = hx(C1['fog'])
        fog_c2 = hx(C1['fog_lt'])
        for (fx, fy) in ((0, 178), (40, 182), (300, 180), (340, 176)):
            for _ in range(5):
                rx = fr.uniform(14, 26) * u
                cxp, cyp = cam.X(fx + fr.uniform(-16, 16)), cam.Y(fy + fr.uniform(-4, 8))
                for yy in range(int(cyp - rx * 0.6), int(cyp + rx * 0.6)):
                    for xx in range(int(cxp - rx), int(cxp + rx)):
                        if 0 <= xx < W and 0 <= yy < H:
                            dd = ((xx - cxp) / rx) ** 2 + ((yy - cyp) / (rx * 0.6)) ** 2
                            if dd < 1 and ((xx + yy) % 2 == 0 or dd < 0.5):
                                img.putpixel((xx, yy), fog_c if dd > 0.3 else fog_c2)
    return img


def label_font(size):
    for f in ('C:/Windows/Fonts/msyh.ttc', 'C:/Windows/Fonts/simhei.ttf'):
        if os.path.exists(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


def main():
    os.makedirs(MOCK, exist_ok=True)
    rows = []
    for vn in ('v1', 'v2', 'v3'):
        pair = []
        for dark in (False, True):
            im = render(vn, dark)
            tag = 'dark' if dark else 'real'
            im.save(os.path.join(MOCK, f'{vn}_{tag}.png'))
            im.resize((im.width * 4, im.height * 4), Image.NEAREST).save(os.path.join(MOCK, f'{vn}_{tag}_x4.png'))
            pair.append(im)
        rows.append((vn, pair))
        print('done', vn)
    # 总对比图：每格统一显示成 960×540（V1/V2 ×3，V3 ×2，和玩家在 960×540 窗口里看到的一样）
    cw, ch, pad, head = 960, 540, 16, 44
    sheet = Image.new('RGB', (pad + 2 * (cw + pad), head + 3 * (ch + head) + pad), (24, 22, 26))
    dd = ImageDraw.Draw(sheet)
    f = label_font(22)
    desc = {
        'v1': 'V1  320×180 · 瓦片 16 · 孩子 24×32（现规格）  显示 ×3',
        'v2': 'V2  320×180 · 瓦片 16 · 孩子 32×48（镜头拉近）  显示 ×3',
        'v3': 'V3  480×270 · 瓦片 24 · 孩子 36×54（提高分辨率）  显示 ×2',
    }
    for r, (vn, pair) in enumerate(rows):
        y = head + r * (ch + head)
        dd.text((pad, y - 34), desc[vn] + '      左：现实层    右：暗面层', fill=(230, 220, 200), font=f)
        for c_, im in enumerate(pair):
            s = cw // im.width
            sheet.paste(im.resize((im.width * s, im.height * s), Image.NEAREST), (pad + c_ * (cw + pad), y))
    sheet.save(os.path.join(OUT, 'compare.png'))
    print('compare.png', sheet.size)


if __name__ == '__main__':
    main()
