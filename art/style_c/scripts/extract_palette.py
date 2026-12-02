"""从 C1 / C2 风格样张提取调色板（Pillow 中位切分 + 按出现频率排序）。
用法：python art/style_c/scripts/extract_palette.py
输出：art/style_c/palette_extracted.json 和 palette_swatches.png（只作参考）"""
import json, os
from PIL import Image, ImageDraw
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
SRC = os.path.join(ROOT, 'art', 'concepts', 'style')
OUT = os.path.join(ROOT, 'art', 'style_c')

def extract(name, n):
    im = Image.open(os.path.join(SRC, name)).convert('RGB')
    im = im.resize((im.width // 4, im.height // 4), Image.NEAREST)
    q = im.quantize(colors=n, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    pal = q.getpalette()[:n * 3]
    counts = sorted(q.getcolors(), reverse=True)
    res = []
    total = im.width * im.height
    for c, i in counts:
        r, g, b = pal[i * 3:i * 3 + 3]
        res.append({'hex': '#%02x%02x%02x' % (r, g, b), 'share': round(c / total, 4)})
    res.sort(key=lambda e: sum(int(e['hex'][k:k + 2], 16) for k in (1, 3, 5)))
    return res

if __name__ == '__main__':
    data = {'c1_real': extract('style_c1_blend_real.png', 32), 'c2_dark': extract('style_c2_blend_dark.png', 28)}
    json.dump(data, open(os.path.join(OUT, 'palette_extracted.json'), 'w'), indent=1)
    sw = Image.new('RGB', (32 * 16, 2 * 16), (0, 0, 0))
    d = ImageDraw.Draw(sw)
    for row, k in enumerate(data):
        for i, e in enumerate(data[k]):
            d.rectangle([i * 16, row * 16, i * 16 + 15, row * 16 + 15], fill=e['hex'])
    sw.resize((sw.width * 2, sw.height * 2), Image.NEAREST).save(os.path.join(OUT, 'palette_swatches.png'))
    for k in data:
        print(k, ' '.join(f"{e['hex']}({e['share']*100:.1f})" for e in data[k]))
