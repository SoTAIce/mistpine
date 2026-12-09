"""把 img-gen 重画的新门抠出来，缩放到出口格，贴到底边；旧门缺口用左邻墙面镜像补平。
输入 art/ch2/work/door_<k>_out.png（patch_door.py 的产物）。"""
import numpy as np
from PIL import Image
# k: (背景名, 窗口尺寸, 新门在窗口里的 bbox, 出口格 x 起点, 旧缺口 x 范围, 墙面起始 y, 门高)
C={'police':('map_police_station_real',(448,252),(184,133,264,223),832,(818,912),986,64),
   'library':('map_library_real',(448,252),(184,147,260,224),576,(572,662),736,64),
   'darkroom':('map_photo_darkroom_real',(384,216),(161,162,214,209),384,(328,392),470,60)}
for k,(name,sz,bb,cx,(xa,xb),wy,dh) in C.items():
    p=f'public/assets/backgrounds/{name}.png'
    src=f'art/ch2/work/orig_{name}.png'
    import os,shutil
    if not os.path.exists(src): shutil.copy(p,src)     # 备份原图，重复运行幂等
    im=Image.open(src).convert('RGB'); H=im.height
    a=np.asarray(im).copy()
    w=xb-xa
    strip=a[wy:H,xa-w:xa][:,::-1]; a[wy:H,xa:xb]=strip       # 镜像补墙
    im=Image.fromarray(a)
    o=Image.open(f'art/ch2/work/door_{k}_out.png').convert('RGB').resize(sz,Image.LANCZOS).crop(bb).resize((64,dh),Image.LANCZOS)
    im.paste(o,(cx,H-dh)); im.save(p)
    im.crop((cx-192,H-128,cx+256,H)).resize((896,256),Image.NEAREST).save(f'art/ch2/work/chk_door_{k}.png')
