import sys; sys.path.insert(0,'art/ch2/scripts')
import numpy as np, common as C, mf
from PIL import Image
S='public/assets/sprites/'; ST='public/assets/states/'
ent=[]
# ---- 信号灯 ----
def sig(path,n):
    cs=C.cells(path,n); h=190/max(c.height for c in cs)
    out=[]
    for c in cs:
        s=min(h,60/c.width)
        r=c.resize((round(c.width*s),round(c.height*s)),Image.LANCZOS)
        f=Image.new('RGBA',(64,192),(0,0,0,0)); f.paste(r,((64-r.width)//2,190-r.height),r); out.append(f)
    return out
real=sig('art/ch2/work/sig_real_sheet.png',2); dark=sig('art/ch2/work/sig_dark_sheet.png',4)
note="河湾桥信号灯 gate_river_signal，64×192（display 16×48），origin 底边中点，放在格 (12,9) 的下沿中点；背景里没有信号灯，平时也盖着本图。状态 broken→open(lit)→spent(复用 broken)。"
for name,im,layer in [('st_gate_river_signal_broken',real[0],'real'),('st_gate_river_signal_lit',real[1],'real'),
                      ('st_gate_river_signal_broken_dark',dark[0],'dark'),('st_gate_river_signal_lit_dark',dark[1],'dark')]:
    im.save(ST+name+'.png')
    e=mf.image(name,f'states/{name}.png',64,192,layer,(16,48),note); e['origin']=[0.5,1.0]
    if layer=='dark': e['dark_of']=name.replace('_dark','').replace('st_gate_river_signal','st_gate_river_signal')
    ent.append(e)
fl=Image.new('RGBA',(128,192),(0,0,0,0)); fl.paste(dark[2],(0,0)); fl.paste(dark[3],(64,0)); fl.save(ST+'st_gate_river_signal_flicker_dark.png')
ent.append(mf.sheet('st_gate_river_signal_flicker_dark','states/st_gate_river_signal_flicker_dark.png',64,192,2,2,'dark',[('flicker',[0,1],8,-1)],(16,48),origin=(0.5,1.0),note="信号灯闪烁（雷恩干扰进行中），只有暗面版，2 帧循环。"+note))
# ---- 叠影 ----
def cool(im,lo=None,hi=None,aboost=1.0):
    a=np.asarray(im.convert('RGBA')).astype(np.float32); L=a[...,:3]@np.array([.3,.59,.11],np.float32)
    if lo is not None:
        m=a[...,3]>0; l0,l1=np.percentile(L[m],5),np.percentile(L[m],95); L=lo+(L-l0)/max(1,l1-l0)*(hi-lo)
    a[...,0]=L*0.88; a[...,1]=L*0.99; a[...,2]=L*1.08
    a[...,3]=np.clip(a[...,3]*aboost,0,255)
    return Image.fromarray(a.clip(0,255).astype(np.uint8),'RGBA')
def grid_sheet(path,key,height,soft,note,anims_extra=()):
    g=C.grid_cells(path,4,5,soft=soft)
    base=float(np.median([g[0][i].height for i in range(1,5)]+[g[3][i].height for i in range(1,5)]+[g[0][0].height]))
    s=height/base
    sheet=Image.new('RGBA',(96*5,144*4),(0,0,0,0))
    for r in range(4):
        for c in range(5):
            im=g[r][c]; rr=im.resize((max(1,round(im.width*s)),max(1,round(im.height*s))),Image.LANCZOS)
            sheet.paste(rr,(c*96+(96-rr.width)//2,r*144+142-rr.height),rr)
    sheet=cool(sheet) if key=='spr_afterimage_follower' else cool(sheet,110,190,1.9)
    sheet.save(S+key+'.png')
    d=['down','left','right','up']; an=[]
    for i,dn in enumerate(d):
        b=i*5
        an+= [(f'idle_{dn}',[b],2,-1),(f'walk_{dn}',[b+1,b+2,b+3,b+4],6,-1),(f'wander_{dn}',[b+1,b+2,b+3,b+4],5,-1),(f'chase_{dn}',[b+1,b+2,b+3,b+4],10,-1),(f'listen_{dn}',[b],2,-1)]
    e=mf.sheet(key,f'sprites/{key}.png',96,144,5,20,'dark',an,(24,36),origin=(0.5,1.0),note=note)
    e['body']={"x":28,"y":118,"w":40,"h":24}
    return e
ent.append(grid_sheet('art/ch2/work/follower_sheet.png','spr_afterimage_follower',118,False,"追踪叠影（第 1/7/8 段，仅暗面/窥视，不出 _dark）：矮、瘦、无脸灰影。96×144×20（5×4，行 down/left/right/up，第 0 列站立、1–4 列走路），display 24×36。动画含 idle/walk 以及与 spr_afterimage_c 同名的 wander/chase/listen。"))
ent.append(grid_sheet('art/ch2/work/small_sheet.png','spr_afterimage_small',96,True,"过桥的小叠影（第 5 段，'桥'背上走的人）：比 spr_afterimage_c 和追踪叠影更矮、更模糊、无脸。96×144×20（5×4），display 24×36（人影约 24 px 高），仅暗面。",))
mf.add(ent)
