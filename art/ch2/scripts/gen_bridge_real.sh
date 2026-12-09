#!/bin/bash
# 河湾桥现实层：左右两半各一次图生图（img-gen）。左 = x0–39，右 = x24–63；再由 stitch_bridge.py 拼接。
cd "$(dirname "$0")/../../.."
W=art/ch2/work
python - <<'P'
from PIL import Image
T=64
for k in ('real','dark'):
    im=Image.open(f'art/ch2/work/bridge_layout_{k}.png')
    for n,(a,b) in {'L':(0,40),'R':(24,64)}.items():
        im.crop((a*T,0,b*T,26*T)).resize((1672,941),Image.NEAREST).save(f'art/ch2/work/bl_{k}_{n}.png')
P
S="Detailed 2D pixel art in the same style as the reference images: top-down 3/4 view game art, clean dark outlines, medium-detail lived-in 1984 American small town look, crisp hard pixels, no text, no logos, no UI. Original design. Follow the first reference image as a LAYOUT guide (brown = river, gray strip = bridge deck, orange = steel truss rails, red = signal post, dark gray block at far right = tunnel mouth, light brown strip at top-left = dirt road). Second reference is only for the art style. Rusty steel railway truss bridge crossing a slow brown river at dusk in a small American Midwest town, autumn leaves on the banks, gravel rail bed, rails and wooden ties along the deck, pine trees and fog along the top and bottom edges. The bridge deck is complete and unbroken. No people, no vehicles."
img-gen -s 1792x1008 -o $W/br_real_L.png -i $W/bl_real_L.png -i public/assets/backgrounds/map_main_street_real.png -p "$S Left part of the scene: NO signal post and NO bell (they are added separately later), a dirt road coming down from the top-left edge, yellow caution tape strung between two stakes, the left bank is a grassy town side. No tunnel." &
img-gen -s 1792x1008 -o $W/br_real_R.png -i $W/bl_real_R.png -i public/assets/backgrounds/map_main_street_real.png -p "$S Right part of the scene: the far east bank with a railway tunnel mouth in a stone arch at the right end of the tracks, wooden fence, a gap in the guard rail, pine trees and orange maples. No signal post, no bell." &
wait
