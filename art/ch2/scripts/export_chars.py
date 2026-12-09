"""角色动作帧导出：抠品红 → 统一缩放（按服装色块高度对齐既有 spr_*_c 站立帧）→ 底边对齐 → spritesheet + _dark(×0.78) + manifest。"""
import sys; sys.path.insert(0,'art/ch2/scripts')
import numpy as np, common as C, mf
from PIL import Image
OUT='public/assets/sprites/'
def hem_w(im, test):
    a=np.asarray(im.convert('RGBA')).astype(int); m=test(a[...,0],a[...,1],a[...,2])&(a[...,3]>0)
    ys=np.where(m.any(1))[0]; y0,y1=ys.min(),ys.max(); lo=y1-int((y1-y0)*0.35)
    xs=np.where(m[lo:y1+1].any(0))[0]; return xs.max()-xs.min()+1
def band_h(im, test):
    a=np.asarray(im.convert('RGBA')).astype(int); m=test(a[...,0],a[...,1],a[...,2])&(a[...,3]>0)
    ys=np.where(m.any(1))[0]; return (ys.max()-ys.min()+1) if len(ys) else 1
yellow=lambda r,g,b:(r>190)&(g>130)&(b<90)
green=lambda r,g,b:(g>r+25)&(g>b+5)&(g>70)
ref_w=Image.open(OUT+'spr_wren_c.png').crop((0,0,96,144))
ref_m=Image.open(OUT+'spr_marlene_c.png').crop((0,0,96,176))
HW=hem_w(ref_w,yellow); HM=band_h(ref_m,green)
print('ref coat',HW,'apron',HM)
JOBS=[ # name, n, FW,FH, test, ref_h, ref_cell_index_for_scale(None=median), anims, note
 ('spr_wren_c_headache',4,96,144,yellow,HW,None,[('headache',[0,1,2,3],6,-1)],'雷恩头痛循环（头痛≥60%）。朝下，静电噪点每帧位置不同。'),
 ('spr_wren_c_overload',6,96,144,yellow,HW,0,[('overload_in',[0,1,2],6,0),('overload_loop',[3,4,5],6,-1)],'雷恩透支：0–2 站立→抱头→蹲下（播一次），3–5 蹲着发抖循环（透支 4 s）。'),
 ('spr_wren_c_static_hair',4,96,144,yellow,HW,None,[('static_hair',[0,1,2,3],6,-1)],'雷恩静电竖发循环（头痛≥80%）。兜帽后掀，头发竖起，发梢蓝白火花。'),
 ('spr_marlene_c_pry',6,96,176,green,HM,5,[('pry_right',[0,1,2,3,4,5],8,0)],'玛琳撬棍，朝右一行；朝左由程序 flipX。帧：起势/卡入/后仰/更用力/撬开/收势；整根撬棍在帧内。'),
 ('spr_marlene_c_shove',5,96,176,green,HM,4,[('shove_right',[0,1,2,3],8,0),('shove_down',[4],8,0)],'玛琳推开（R）：0–3 朝右（站稳/推/推到顶/后坐），4 朝下单帧；朝左由程序 flipX。'),

 ('spr_wren_c_peek',4,96,144,yellow,HW,None,[('peek',[0,1,2,3],6,-1)],'雷恩窥视循环：站定、睁大眼，头周围一圈灰色静电晕闪动。'),
 ('spr_wren_c_rest',3,96,144,None,None,None,[('rest',[0,1,2],3,0)],'雷恩休息（按住互动）：靠墙坐在红色安全灯下，静电点逐帧消退（3 帧播一次，末帧停住）。画面含一小段墙和灯。'),
]
entries=[]
for key,n,FW,FH,test,refh,si,anims,note in JOBS:
    short=key.replace('spr_','').replace('_c','',1) if False else key
    sheetp=f"art/ch2/work/{key.replace('spr_','').replace('_c_','_')}_sheet.png"
    cs=C.cells(sheetp,n)
    if refh is None:
        s=min(138/max(c.height for c in cs),94/max(c.width for c in cs)); hs=[0]
    else:
        hs=[(hem_w if key.startswith('spr_wren') else band_h)(c,test) for c in cs]
        s=refh/(hs[si] if si is not None else float(np.median(hs)))
    frames=[]
    for c in cs:
        r=c.resize((max(1,round(c.width*s)),max(1,round(c.height*s))),Image.LANCZOS)
        if r.width>FW-2 or r.height>FH-2:
            k=min((FW-2)/r.width,(FH-2)/r.height); r=r.resize((round(r.width*k),round(r.height*k)),Image.LANCZOS); print('shrunk',key,k)
        f=Image.new('RGBA',(FW,FH),(0,0,0,0)); f.paste(r,((FW-r.width)//2,FH-2-r.height),r); frames.append(f)
    for suffix,fn in (('',lambda x:x),('_dark',C.darken)):
        sh=Image.new('RGBA',(FW*n,FH),(0,0,0,0))
        for i,f in enumerate(frames): sh.paste(fn(f),(i*FW,0))
        sh.save(OUT+key+suffix+'.png')
        e=mf.sheet(key+suffix,f'sprites/{key+suffix}.png',FW,FH,n,n,'dark' if suffix else 'real',anims,(24,36) if FH==144 else (24,44),
                   origin=(0.5,1.0),note=note+(' 暗面版：整体×0.78。' if suffix else ''))
        if suffix: e['dark_of']=key
        entries.append(e)
    print(key,'scale',round(s,3),[f.getbbox() for f in frames][:2])
mf.add(entries)
