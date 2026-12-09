"""接缝统一：裁 seam 窗口 → img-gen 图生图（统一桁架/枕木/河水风格）→ 羽化贴回。
用法：python patch_seam.py real|dark gen|paste [x0格 x1格 y0格 y1格]"""
import sys, subprocess, numpy as np
from PIL import Image
k,mode=sys.argv[1],sys.argv[2]
x0,x1,y0,y1=(int(v) for v in sys.argv[3:7]) if len(sys.argv)>6 else (29,45,7,21)
T=64
base=f'art/ch2/work/bridge_{k}_full.png'
crop=f'art/ch2/work/seam_{k}_in.png'; outp=f'art/ch2/work/seam_{k}_out.png'
if mode=='prep':
    Image.open(base).crop((x0*T,y0*T,x1*T,y1*T)).save(crop)
    extra={'real':"Rusty steel railway truss bridge over a brown river at dusk. Make the bridge truss girders, rails, gravel and wooden ties and the river water look like ONE consistent style across the whole picture: use the left half's thin truss style and tie style everywhere, remove the visible vertical seam in the middle, keep the same river color on both sides.",
           'dark':"Cold dark parallel-world version of a steel railway truss bridge. Make the bridge truss girders, rails, ties and the film-negative river look like ONE consistent style across the whole picture, remove the visible vertical seam in the middle, keep colors cold blue-gray teal."}[k]
    p="Detailed 2D pixel art, top-down 3/4 view game art, clean dark outlines, crisp hard pixels, no text. Edit the reference image: keep the composition, the positions of the bridge deck, rails and river banks EXACTLY the same. "+extra
    open(f'art/ch2/work/seam_{k}_prompt.txt','w',encoding='utf8').write(p)
    print('下一步：bash art/ch2/scripts/ig.sh',outp,f'art/ch2/work/seam_{k}_prompt.txt',crop)
else:
    base_im=np.asarray(Image.open(base).convert('RGB')).astype(np.float32)
    w,h=(x1-x0)*T,(y1-y0)*T
    patch=np.asarray(Image.open(outp).convert('RGB').resize((w,h),Image.LANCZOS)).astype(np.float32)
    # 水平羽化：左 6 格内渐入，右侧到 x1 前 3 格渐出
    m=np.ones((h,w),np.float32)
    f1=int(5*T); f2=int(3*T)
    m[:,:f1]*=np.linspace(0,1,f1)[None]; m[:,w-f2:]*=np.linspace(1,0,f2)[None]
    f3=40
    m[:f3]*=np.linspace(0,1,f3)[:,None]; m[h-f3:]*=np.linspace(1,0,f3)[:,None]
    reg=base_im[y0*T:y1*T,x0*T:x1*T]
    base_im[y0*T:y1*T,x0*T:x1*T]=reg*(1-m[...,None])+patch*m[...,None]
    Image.fromarray(base_im.clip(0,255).astype(np.uint8)).save(f'art/ch2/work/bridge_{k}_full2.png')
