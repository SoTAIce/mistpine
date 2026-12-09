import numpy as np
from PIL import Image
from scipy import ndimage
def key(rgb, thr=14, minsize=400, soft=False):
    """抠品红底。返回 RGBA。"""
    a=rgb.astype(np.int32)
    pink=np.minimum(a[...,0]-a[...,1],a[...,2]-a[...,1])
    bgm=(pink>=70)&(np.abs(a[...,0]-a[...,2])<70)
    fg=~bgm
    fg=ndimage.binary_opening(fg,iterations=1)
    # 在膨胀后的掩码上找连通块：主体附近的小碎片（静电点、火花）一并保留
    lab,n=ndimage.label(ndimage.binary_dilation(fg,iterations=14))
    if n:
        sizes=ndimage.sum(fg,lab,range(1,n+1))
        fg=np.isin(lab,[i+1 for i,s in enumerate(sizes) if s>minsize])&fg
    holes=ndimage.binary_fill_holes(fg)&~fg
    hl,hn=ndimage.label(holes)
    if hn:
        hs=ndimage.sum(holes,hl,range(1,hn+1)); fg=fg|np.isin(hl,[i+1 for i,v in enumerate(hs) if v<120])
    er=ndimage.binary_erosion(fg,iterations=1)
    a2=a.copy(); m=np.clip(pink,0,None)
    sp=(np.abs(a[...,0]-a[...,2])<70)
    a2[...,0]-=m*sp; a2[...,2]-=m*sp
    return np.dstack([a2.clip(0,255),er*255]).astype(np.uint8)
def segs(alpha, mingap=40, minw=40):
    cols=alpha.any(axis=0); out=[]; i=0
    while i<len(cols):
        if cols[i]:
            j=i
            while j<len(cols) and (cols[j] or cols[j:j+mingap].any()): j+=1
            out.append((i,j)); i=j
        i+=1
    return [g for g in out if g[1]-g[0]>minw]
def cells(path, n=None, **kw):
    """按 alpha 列剖面的最深谷切成 n 份（帧间粘连也能切），再各自裁到内容框。"""
    s=key(np.asarray(Image.open(path).convert('RGB')),**kw)
    prof=ndimage.uniform_filter1d((s[...,3]>0).sum(0).astype(float),15)
    xs=np.where(prof>0.5)[0]; x0,x1=xs.min(),xs.max()
    if not n: n=len(segs(s[...,3]))
    cuts=[]; p=prof.copy()
    for _ in range(n-1):
        # 在 [x0,x1] 内、离已有切点 ≥ (x1-x0)/(n*2.2) 的位置取最小值
        sep=(x1-x0)/(n*2.2); best=None
        for x in range(int(x0+sep),int(x1-sep)):
            if all(abs(x-c)>=sep for c in cuts) and (best is None or p[x]<p[best]): best=x
        cuts.append(best)
    cuts=[x0-1]+sorted(cuts)+[x1+2]
    out=[]
    for i in range(n):
        c=s[:,cuts[i]+1:cuts[i+1]].copy()
        lab,k=ndimage.label(ndimage.binary_dilation(c[...,3]>0,iterations=10))
        if k>1:
            sz=ndimage.sum(c[...,3]>0,lab,range(1,k+1)); keep=1+int(np.argmax(sz)); c[...,3]*=(lab==keep)
        ys,xx=np.where(c[...,3]>0)
        out.append(Image.fromarray(c[ys.min():ys.max()+1,xx.min():xx.max()+1],'RGBA'))
    return out
def fit_into(im, fw, fh, anchor='bottom', margin=0, scale=None):
    """等比缩放放进 fw×fh 帧；anchor bottom=底边中点对齐。scale 指定则用固定缩放。"""
    s=scale if scale else min((fw-2*margin)/im.width,(fh-2*margin)/im.height)
    r=im.resize((max(1,round(im.width*s)),max(1,round(im.height*s))),Image.LANCZOS)
    f=Image.new('RGBA',(fw,fh),(0,0,0,0))
    x=(fw-r.width)//2
    y=fh-r.height-margin if anchor=='bottom' else (fh-r.height)//2
    f.paste(r,(x,y),r); return f
def darken(im,k=0.78):
    a=np.asarray(im.convert('RGBA')).astype(np.float32); a[...,:3]*=k
    return Image.fromarray(a.clip(0,255).astype(np.uint8),'RGBA')
