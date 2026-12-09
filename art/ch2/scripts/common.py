import numpy as np
from PIL import Image
from scipy import ndimage
def key(rgb, thr=14, minsize=400, soft=False):
    """抠品红底。返回 RGBA。"""
    a=rgb.astype(np.int32)
    pink=np.minimum(a[...,0]-a[...,1],a[...,2]-a[...,1])
    fg=pink<thr
    fg=ndimage.binary_opening(fg,iterations=1)
    lab,n=ndimage.label(fg)
    if n:
        sizes=ndimage.sum(fg,lab,range(1,n+1))
        fg=np.isin(lab,[i+1 for i,s in enumerate(sizes) if s>minsize])
    fg=ndimage.binary_fill_holes(fg)
    er=ndimage.binary_erosion(fg,iterations=1)
    a2=a.copy(); m=np.clip(pink,0,None)
    a2[...,0]-=m; a2[...,2]-=m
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
    s=key(np.asarray(Image.open(path).convert('RGB')),**kw)
    g=segs(s[...,3])
    if n: assert len(g)==n,(path,g)
    out=[]
    for x0,x1 in g:
        c=s[:,x0:x1]; ys,xs=np.where(c[...,3]>0)
        out.append(Image.fromarray(c[ys.min():ys.max()+1,xs.min():xs.max()+1],'RGBA'))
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
