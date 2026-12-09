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
    prof=ndimage.gaussian_filter1d((s[...,3]>0).sum(0).astype(float),20)
    xs=np.where(prof>0.5)[0]; x0,x1=xs.min(),xs.max()
    if not n: n=len(segs(s[...,3]))
    cuts=_valleys(prof,n,x0,x1)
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

def _valleys(prof,n,lo,hi):
    """取 n-1 个切点：优先取最宽的空白带的中点；空白带不够（粘连）时退回平滑剖面最低点。"""
    raw=prof>0.5
    runs=[]; i=int(lo)
    while i<=hi:
        if not raw[i]:
            j=i
            while j<=hi and not raw[j]: j+=1
            if i>lo and j<=hi: runs.append((j-i,(i+j)//2))
            i=j
        else: i+=1
    runs.sort(reverse=True)
    cuts=[c for _,c in runs[:n-1]]
    sep=(hi-lo)/(n*2.2)
    while len(cuts)<n-1:
        best=None
        for x in range(int(lo+sep),int(hi-sep)):
            if all(abs(x-c)>=sep for c in cuts) and (best is None or prof[x]<prof[best]): best=x
        cuts.append(best)
    return [int(lo)-1]+sorted(cuts)+[int(hi)+2]
def soft_key(rgb):
    """柔边抠图：糊边按与品红的距离给半透明；返回 RGBA。"""
    a=rgb.astype(np.float32)
    pink=np.minimum(a[...,0]-a[...,1],a[...,2]-a[...,1])
    near=(np.abs(a[...,0]-a[...,2])<70)
    al=np.clip(1-(pink-8)/(110-8),0,1)*near+(~near)*1.0
    al=np.where(pink<8,1.0,al)
    out=a.copy(); sp=np.clip(pink,0,None)*near
    out[...,0]-=sp*(1-al)*0+sp; out[...,2]-=sp
    # 去品红后，半透明像素按 alpha 回补亮度避免发黑
    return np.dstack([out.clip(0,255),al*255]).astype(np.uint8)
def grid_cells(path,rows,cols,soft=False):
    rgb=np.asarray(Image.open(path).convert('RGB'))
    s=soft_key(rgb) if soft else key(rgb)
    m=s[...,3]>(40 if soft else 0)
    py=ndimage.gaussian_filter1d(m.sum(1).astype(float),12); ys=np.where(py>0.5)[0]
    yc=_valleys(py,rows,ys.min(),ys.max())
    out=[]
    for r in range(rows):
        band=s[yc[r]+1:yc[r+1]]; mb=m[yc[r]+1:yc[r+1]]
        px=ndimage.gaussian_filter1d(mb.sum(0).astype(float),12); xs=np.where(px>0.5)[0]
        xc=_valleys(px,cols,xs.min(),xs.max())
        row=[]
        for c in range(cols):
            cell=band[:,xc[c]+1:xc[c+1]].copy(); mm=cell[...,3]>(40 if soft else 0)
            lab,k=ndimage.label(ndimage.binary_dilation(mm,iterations=8))
            if k>1:
                sz=ndimage.sum(mm,lab,range(1,k+1)); cell[...,3]*=(lab==1+int(np.argmax(sz)))
            yy,xx=np.where(cell[...,3]>(40 if soft else 0))
            row.append(Image.fromarray(cell[yy.min():yy.max()+1,xx.min():xx.max()+1],'RGBA'))
        out.append(row)
    return out
