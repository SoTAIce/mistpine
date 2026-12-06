"""合成预告片。python compose.py main|vertical [preview]"""
import os, subprocess, sys, math, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps
import imageio_ffmpeg

REC = os.path.dirname(os.path.abspath(__file__))
REPO = 'D:/tries/strange_things-trailer'
CU = f'{REPO}/public/assets/closeups'
AS = f'{REPO}/docs/marketing/assets'
AU = f'{REPO}/art/marketing/audio'
OUT = f'{REPO}/art/marketing/video'
FPS = 30
FONT_SERIF = 'C:/Windows/Fonts/NotoSerifSC-VF.ttf'
FONT_TITLE = 'C:/Windows/Fonts/STXINGKA.TTF'

_cache = {}
def img(path, size=(1920, 1080)):
    k = (path, size)
    if k not in _cache:
        im = Image.open(path).convert('RGB')
        # 等比铺满后居中裁切
        r = max(size[0] / im.width, size[1] / im.height)
        im = im.resize((math.ceil(im.width * r), math.ceil(im.height * r)), Image.LANCZOS)
        x, y = (im.width - size[0]) // 2, (im.height - size[1]) // 2
        _cache[k] = im.crop((x, y, x + size[0], y + size[1]))
    return _cache[k]

def frame_of(clip, i):
    fs = sorted(f for f in os.listdir(f'{REC}/out/{clip}') if f.endswith('.jpg'))
    i = max(0, min(len(fs) - 1, i))
    return Image.open(f'{REC}/out/{clip}/{fs[i]}').convert('RGB')

def zoom(im, z, cx=0.5, cy=0.5, size=None):
    """以 (cx,cy) 为中心放大 z 倍并裁回原尺寸"""
    W, H = size or im.size
    w, h = im.width / z, im.height / z
    x = min(max(cx * im.width - w / 2, 0), im.width - w)
    y = min(max(cy * im.height - h / 2, 0), im.height - h)
    return im.crop((int(x), int(y), int(x + w), int(y + h))).resize((W, H), Image.LANCZOS)

def crop_box(im, box, size=(1920, 1080)):
    return im.crop(box).resize(size, Image.LANCZOS)

def invert(im, a=1.0):
    if a <= 0: return im
    inv = ImageOps.invert(im)
    # 负片带一点冷青色
    inv = Image.merge('RGB', [c.point(lambda v, m=m: min(255, int(v * m))) for c, m in zip(inv.split(), (0.85, 1.0, 1.05))])
    return Image.blend(im, inv, a) if a < 1 else inv

def bright(im, k):
    return Image.eval(im, lambda v: max(0, min(255, int(v * k))))

def blend(a, b, t):
    return Image.blend(a, b, max(0, min(1, t)))

# ── 文字 ──
def font(path, size):
    k = (path, size)
    if k not in _cache: _cache[k] = ImageFont.truetype(path, size)
    return _cache[k]

def caption(im, text, t_in, t_local, dur, y=None, size=58, fade=0.35):
    """下三分之一白字细黑边，淡入淡出"""
    a = min(1, t_local / fade, (dur - t_local) / fade) if dur > 0 else 1
    if a <= 0: return im
    W, H = im.size
    f = font(FONT_SERIF, size)
    layer = Image.new('RGBA', im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    tw = d.textlength(text, font=f)
    y = y if y is not None else int(H * 0.80)
    x = (W - tw) / 2
    al = int(255 * a)
    d.text((x, y), text, font=f, fill=(245, 238, 225, al), stroke_width=3, stroke_fill=(0, 0, 0, int(200 * a)))
    out = im.convert('RGBA'); out.alpha_composite(layer)
    return out.convert('RGB')

def text_center(im, text, fpath, size, y, color=(245, 236, 220), alpha=1.0, stroke=0, spacing=0):
    layer = Image.new('RGBA', im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    f = font(fpath, size)
    if spacing:
        chars = list(text); ws = [d.textlength(c, font=f) for c in chars]
        total = sum(ws) + spacing * (len(chars) - 1); x = (im.width - total) / 2
        for c, w in zip(chars, ws):
            d.text((x, y), c, font=f, fill=color + (int(255 * alpha),), stroke_width=stroke, stroke_fill=(30, 15, 5, int(160 * alpha))); x += w + spacing
    else:
        tw = d.textlength(text, font=f)
        d.text(((im.width - tw) / 2, y), text, font=f, fill=color + (int(255 * alpha),), stroke_width=stroke, stroke_fill=(30, 15, 5, int(160 * alpha)))
    out = im.convert('RGBA'); out.alpha_composite(layer)
    return out.convert('RGB')

def vignette(im, k=0.55):
    W, H = im.size
    if ('vig', W, H) not in _cache:
        y, x = np.ogrid[:H, :W]
        r = np.sqrt(((x - W / 2) / (W / 2)) ** 2 + ((y - H / 2) / (H / 2)) ** 2)
        _cache[('vig', W, H)] = np.clip(1 - k * np.clip(r - 0.55, 0, 1) ** 1.5, 0, 1)[..., None]
    return Image.fromarray((np.asarray(im).astype(np.float32) * _cache[('vig', W, H)]).astype(np.uint8))

def grain(im, f, amt=6):
    rng = np.random.default_rng(f)
    n = rng.integers(-amt, amt + 1, size=(im.height // 4, im.width // 4, 1), dtype=np.int16)
    n = np.repeat(np.repeat(n, 4, 0), 4, 1)
    return Image.fromarray(np.clip(np.asarray(im).astype(np.int16) + n, 0, 255).astype(np.uint8))

BLACK = Image.new('RGB', (1920, 1080))

def keyed_frame(game):
    """把 M2 底片框的绿幕换成游戏画面"""
    fr = img(f'{AS}/trailer_film_frame.png')
    a = np.asarray(fr).astype(np.int16)
    mask = (a[..., 1] > 150) & (a[..., 0] < 140) & (a[..., 2] < 140)
    m = Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
    return Image.composite(game, fr, m)

# ═════════════ A 版 60 秒 ═════════════
def shots_main():
    S = []  # (start, dur, fn(t_local, f) -> Image, captions[(text, start_offset, dur)])
    def add(start, dur, fn, cap=None): S.append((start, dur, fn, cap))
    # 1 底片框里显影出主街
    def s1(t, f):
        g = frame_of('r1', 20)
        dev = min(1, max(0, (t - 0.6) / 1.4))
        g = invert(g, 1 - dev)
        im = keyed_frame(zoom(g, 1.0))
        im = zoom(im, 1.0 + 0.04 * t / 2.5)
        return bright(im, min(1, t / 0.6))
    add(0, 2.5, s1)
    add(2.5, 2.5, lambda t, f: frame_of('r1', 35 + int(t * FPS)), ('1984 年秋 · 雾松镇', 0.2, 2.2))
    add(5.0, 3.0, lambda t, f: frame_of('r2', 12 + int(t * FPS)))
    def s4(t, f):
        if t < 2.0: return zoom(frame_of('r3', 30 + int(t * FPS)), 1.15, 0.5, 0.42)
        return blend(zoom(frame_of('r3', 90), 1.15, 0.5, 0.42), zoom(img(f'{CU}/cu_backroom_campaign_map.png'), 1.0 + 0.03 * (t - 2)), (t - 2.0) / 0.4)
    add(8.0, 3.0, s4, ('每个周六，我们都在这里跑团。', 0.2, 2.7))
    def s5(t, f):
        if t < 1.5: return zoom(img(f'{CU}/cu_ezra_character_sheet.png'), 1.0 + 0.06 * t / 1.5)
        return zoom(frame_of('r4a', int((t - 1.5) * FPS)), 1.25, 0.47, 0.42)
    add(11.0, 3.0, s5, ('直到主持人没有来。', 0.3, 2.6))
    # 失踪
    add(14.0, 2.5, lambda t, f: vignette(zoom(img(f'{CU}/cg_prologue_enlarger.png'), 1.0 + 0.04 * t / 2.5)))
    def s7(t, f):
        if t < 2.5: return vignette(zoom(img(f'{CU}/cg_prologue_print_figure.png'), 1.02 + 0.03 * t / 2.5))
        return vignette(zoom(img(f'{CU}/cg_prologue_print_closer.png'), 1.05))
    add(16.5, 3.0, s7)
    def s8(t, f):  # 红灯狂闪 → 白光 → 黑
        base = zoom(frame_of('r4a', 40), 1.25, 0.47, 0.42)
        if t < 0.5:
            on = (int(t * 14) % 2 == 0)
            return bright(base, 1.25) if on else bright(base, 0.25)
        if t < 0.8: return blend(base, Image.new('RGB', base.size, (255, 250, 245)), (t - 0.5) / 0.15)
        return blend(Image.new('RGB', base.size, (255, 250, 245)), BLACK, (t - 0.8) / 0.2)
    add(19.5, 1.0, s8)
    add(20.5, 3.5, lambda t, f: zoom(img(f'{CU}/cu_missing_poster.png'), 1.0 + 0.05 * t / 3.5, 0.5, 0.45), ('以斯拉·格雷，12 岁，失踪。', 0.3, 3.1))
    # 调查蒙太奇
    add(24.0, 2.0, lambda t, f: zoom(img(f'{CU}/cu_backroom_clue_board.png'), 1.03 + 0.04 * t / 2), ('没有主持人，就自己掷骰。', 0.1, 3.4))
    add(26.0, 1.5, lambda t, f: zoom(frame_of('r6', int(t * FPS * 0.6)), 1.5, 0.5, 0.45))
    add(27.5, 2.0, lambda t, f: crop_box(frame_of('r7', 40 + int(t * FPS)), (650, 120, 1270, 469)))
    add(29.5, 2.0, lambda t, f: zoom(frame_of('r8', 10 + int(t * FPS)), 1.35, 0.5, 0.42))
    add(31.5, 3.0, lambda t, f: zoom(frame_of('r11', 20 + int(t * FPS)), 1.4, 0.3, 0.5), ('这台相机，拍得到"那一边"。', 0.0, 3.0))
    add(34.5, 1.5, lambda t, f: invert(zoom(img(f'{CU}/cu_darkroom_trays.png'), 1.03 + 0.03 * t), 0.0))
    def s16(t, f):
        im = zoom(img(f'{CU}/cu_darkroom_sink.png'), 1.03 + 0.05 * t / 2)
        return invert(im, max(0, (t - 1.2) / 0.5))
    add(36.0, 2.0, s16)
    # 暗面
    add(38.0, 2.5, lambda t, f: zoom(frame_of('r14', int(t * FPS)), 1.2, 0.35, 0.3), ('底片的另一面', 0.2, 2.2))
    add(40.5, 2.5, lambda t, f: zoom(frame_of('r16', 95 + int(t * FPS)), 1.15, 0.35, 0.35), ('它看不见你。它听得见。', 0.2, 2.3))
    add(43.0, 2.0, lambda t, f: invert(zoom(img(f'{CU}/cu_dark_hanging_film.png'), 1.03 + 0.04 * t / 2), 0.0))
    add(45.0, 3.0, lambda t, f: zoom(frame_of('r14', 30 + int(t * FPS * 0.9)), 1.3, 0.3, 0.3))
    add(48.0, 2.0, lambda t, f: vignette(zoom(img(f'{AS}/trailer_guardian_silhouette.png'), 1.0 + 0.08 * t / 2, 0.45, 0.4)))
    # 悬念
    def s22(t, f):
        if t < 0.5: return BLACK
        return bright(zoom(frame_of('r3', 89), 1.15 + 0.03 * (t - 0.5) / 1.5, 0.5, 0.42), min(1, (t - 0.5) / 0.5) * 0.85)
    add(50.0, 2.0, s22)
    def s23(t, f):
        k = 1.0 + 0.04 * max(0, 1 - ((t % 0.5) / 0.12))  # 每下敲门一个微推
        return zoom(img(f'{AS}/trailer_back_door_knob.png'), 1.08 * k, 0.55, 0.55)
    add(52.0, 1.5, s23)
    add(53.5, 2.5, lambda t, f: zoom(img(f'{AS}/trailer_wren_doorway.png'), 1.4 + 0.05 * t / 2.5, 0.52, 0.40), ('"你们是在找以斯拉·格雷吗？"', 0.4, 2.1))
    def s25(t, f):
        bg = img(f'{AS}/trailer_title_bg.png')
        im = zoom(bg, 1.02 + 0.02 * t / 2)
        dev = min(1, t / 0.8)
        im = text_center(im, '雾松镇', FONT_TITLE, 190, 380, color=(250, 240, 220), alpha=dev, stroke=2, spacing=40)
        im = text_center(im, 'MISTPINE · 1984', FONT_SERIF, 34, 610, color=(250, 230, 200), alpha=max(0, dev - 0.3), spacing=8)
        im = text_center(im, '第一章：没有主持人的周六', FONT_SERIF, 44, 680, alpha=max(0, (t - 0.5) / 0.6))
        return im
    add(56.0, 2.0, s25)
    def s26(t, f):
        im = bright(img(f'{AS}/trailer_title_bg.png'), 0.55)
        im = text_center(im, '雾松镇', FONT_TITLE, 110, 330, color=(250, 240, 220), stroke=2, spacing=24)
        im = text_center(im, '第一章 · 网页免费试玩', FONT_SERIF, 64, 520)
        im = text_center(im, '键盘 / 手柄 / 手机触屏', FONT_SERIF, 38, 630, color=(225, 210, 190))
        return bright(im, min(1, (2.0 - t) / 0.5))
    add(58.0, 2.0, s26)
    return S, 60.0

# ═════════════ B 版竖版 25 秒 ═════════════
def vert_wrap(game, cap_top=None, sub=None, t=0, dur=1):
    """竖版：上方大字，中间 16:9 画面，下方小字"""
    W, H = 1080, 1920
    bg = game.resize((W * 3 // 2 + 1, H // 1)).filter(ImageFilter.GaussianBlur(40)) if False else None
    can = Image.fromarray((np.asarray(game.resize((108, 192))).astype(np.float32) * 0.25).astype(np.uint8)).resize((W, H), Image.BILINEAR).filter(ImageFilter.GaussianBlur(30))
    g = game.resize((W, W * 9 // 16), Image.LANCZOS)
    can.paste(g, (0, (H - g.height) // 2))
    if cap_top:
        a = min(1, t / 0.25, (dur - t) / 0.25)
        can = text_center(can, cap_top, FONT_SERIF, 72, 470, alpha=max(0, a), stroke=3)
    if sub:
        can = text_center(can, sub, FONT_SERIF, 44, 1400, color=(220, 205, 185))
    return can

def shots_vertical():
    S = []
    def add(start, dur, fn): S.append((start, dur, fn, None))
    V = (1080, 1920)
    add(0, 2.0, lambda t, f: text_center(vignette(zoom(img(f'{CU}/cg_prologue_print_figure.png', V), 1.0 + 0.08 * t / 2, 0.55, 0.5)), '照片里，他身后多了一个人。', FONT_SERIF, 66, 300, alpha=min(1, t / 0.3), stroke=3))
    def v2(t, f):
        if t < 0.3: return Image.new('RGB', V, (255, 250, 245))
        return vert_wrap(zoom(img(f'{CU}/cu_missing_poster.png'), 1.03), '第二天，他失踪了。', None, t - 0.3, 2.7)
    add(2.0, 3.0, v2)
    def v3(t, f):
        g = frame_of('r2', 12 + int(t * FPS)) if t < 2.2 else zoom(frame_of('r3', 89), 1.15, 0.5, 0.42)
        return vert_wrap(g, '1984 年，三个孩子决定自己找。', None, t, 4)
    add(5.0, 4.0, v3)
    def v4(t, f):
        k = int(t)
        g = [lambda: zoom(frame_of('r11', 50 + int((t % 1) * FPS)), 1.4, 0.3, 0.5),
             lambda: zoom(frame_of('r6', int((t % 1) * 18)), 1.5, 0.5, 0.45),
             lambda: crop_box(frame_of('r7', 60 + int((t % 1) * FPS)), (650, 120, 1270, 469)),
             lambda: zoom(frame_of('r8', 40 + int((t % 1) * FPS)), 1.35, 0.5, 0.42)][min(k, 3)]()
        return vert_wrap(g, '拍照、掷骰、解谜', None, t, 4)
    add(9.0, 4.0, v4)
    def v5(t, f):
        if t < 1.0: g = invert(zoom(img(f'{CU}/cu_darkroom_sink.png'), 1.05), min(1, t / 0.5))
        elif t < 3.5: g = zoom(frame_of('r14', int((t - 1) * FPS)), 1.2, 0.35, 0.3)
        else: g = zoom(frame_of('r14', 40 + int((t - 3.5) * FPS)), 1.3, 0.3, 0.3)
        return vert_wrap(g, '相机拍得到"那一边"。', None, t, 6)
    add(13.0, 6.0, v5)
    def v6(t, f):
        if t < 0.4: return Image.new('RGB', V)
        if t < 1.5: return zoom(img(f'{AS}/trailer_back_door_knob.png', V), 1.05, 0.6, 0.55)
        return text_center(zoom(img(f'{AS}/trailer_wren_doorway.png', V), 1.0 + 0.04 * (t - 1.5) / 1.5, 0.5, 0.5), '"你们是在找以斯拉吗？"', FONT_SERIF, 60, 1560, alpha=min(1, (t - 1.6) / 0.3), stroke=3)
    add(19.0, 3.0, v6)
    def v7(t, f):
        im = zoom(img(f'{AS}/trailer_title_bg_vertical.png', V), 1.02)
        dev = min(1, t / 0.6)
        im = text_center(im, '雾松镇', FONT_TITLE, 180, 720, color=(250, 240, 220), alpha=dev, stroke=2, spacing=30)
        im = text_center(im, '第一章 · 网页免费玩', FONT_SERIF, 60, 1000, alpha=max(0, (t - 0.4) / 0.5))
        im = text_center(im, 'MISTPINE · 1984', FONT_SERIF, 34, 1090, color=(250, 230, 200), alpha=max(0, (t - 0.4) / 0.5), spacing=8)
        return bright(im, min(1, (3.0 - t) / 0.4))
    add(22.0, 3.0, v7)
    return S, 25.0

# ═════════════ 音频 ═════════════
SR = 48000
def read_wav(p):
    with wave.open(p) as w:
        n, ch, sw = w.getnframes(), w.getnchannels(), w.getsampwidth()
        assert w.getframerate() == SR, (p, w.getframerate())
        a = np.frombuffer(w.readframes(n), dtype=np.int16 if sw == 2 else np.int32).astype(np.float32) / (32768 if sw == 2 else 2 ** 31)
        a = a.reshape(-1, ch)
        return a if ch == 2 else np.repeat(a, 2, 1)

def knock():
    t = np.arange(int(SR * 0.25)) / SR
    body = np.sin(2 * np.pi * 95 * t) * np.exp(-t * 28) + 0.5 * np.sin(2 * np.pi * 180 * t) * np.exp(-t * 40)
    click = np.random.default_rng(1).normal(0, 1, t.size) * np.exp(-t * 300) * 0.4
    return np.repeat(((body + click) * 0.8)[:, None], 2, 1)

def shutter():
    t = np.arange(int(SR * 0.12)) / SR
    n = np.random.default_rng(2).normal(0, 1, t.size)
    s = n * (np.exp(-t * 90) + 0.6 * np.exp(-np.maximum(0, t - 0.05) * 120) * (t > 0.05))
    return np.repeat((s * 0.35)[:, None], 2, 1)

def tick():
    t = np.arange(int(SR * 0.04)) / SR
    s = np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 200) * 0.12
    return np.repeat(s[:, None], 2, 1)

def mix(kind, total):
    out = np.zeros((int(SR * total), 2), np.float32)
    def put(sig, at, g=1.0):
        i = int(at * SR); j = min(out.shape[0], i + sig.shape[0])
        if i < out.shape[0]: out[i:j] += sig[: j - i] * g
    if kind == 'main':
        put(read_wav(f'{AU}/mus_trailer_60s.wav'), 0)
        put(read_wav(f'{AU}/sfx_projector_loop.wav')[: int(SR * 2.6)], 0, 0.5)
        for at in (27.5, 29.5): put(shutter(), at, 0.5)
        put(shutter(), 33.5, 1.0)
        for k in range(4): put(tick(), 50.2 + k * 0.5)
        for k in range(3): put(knock(), 52.0 + k * 0.5)
        put(read_wav(f'{AU}/sfx_rain_door.wav'), 53.5, 0.8)
    else:
        put(read_wav(f'{AU}/mus_trailer_25s_vertical.wav'), 0)
        for k in range(3): put(knock(), 19.4 + k * 0.4)
        put(read_wav(f'{AU}/sfx_rain_door.wav')[: int(SR * 2.4)], 20.6, 0.7)
    out = np.clip(out, -1, 1)
    p = f'{REC}/audio_{kind}.wav'
    with wave.open(p, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((out * 32767).astype(np.int16).tobytes())
    return p

def render(kind, preview=False):
    shots, total = shots_main() if kind == 'main' else shots_vertical()
    size = (1920, 1080) if kind == 'main' else (1080, 1920)
    os.makedirs(OUT, exist_ok=True)
    wav = mix(kind, total)
    name = 'mistpine_trailer_60s.mp4' if kind == 'main' else 'mistpine_trailer_25s_vertical.mp4'
    out = f'{OUT}/{name}'
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [ff, '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{size[0]}x{size[1]}', '-r', str(FPS), '-i', '-',
           '-i', wav, '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', out]
    proc = None if preview else subprocess.Popen(cmd, stdin=subprocess.PIPE)
    n = int(total * FPS)
    for f in range(n):
        t = f / FPS
        sh = [s for s in shots if s[0] <= t + 1e-6 < s[0] + s[1]]
        start, dur, fn, cap = sh[-1]
        tl = t - start
        im = fn(tl, f)
        if im.size != size: im = im.resize(size, Image.LANCZOS)
        # 跨镜头字幕：按全局时间找
        for (s0, d0, _, c0) in shots:
            if c0 and s0 + c0[1] <= t < s0 + c0[1] + c0[2]:
                im = caption(im, c0[0], 0, t - s0 - c0[1], c0[2])
        im = grain(im, f, 4)
        if preview:
            if f % int(FPS) == 0: im.resize((size[0] // 3, size[1] // 3)).save(f'{REC}/prev/{kind}_{f // FPS:02d}.jpg', quality=80)
        else:
            proc.stdin.write(im.tobytes())
    if proc:
        proc.stdin.close(); proc.wait()
        print('wrote', out, proc.returncode)

if __name__ == '__main__':
    os.makedirs(f'{REC}/prev', exist_ok=True)
    render(sys.argv[1], len(sys.argv) > 2 and sys.argv[2] == 'preview')
