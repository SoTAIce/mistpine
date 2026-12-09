"""把左（x0–39）右（x24–63）两半拼成 4096×1664。用桁架带做对位（小范围平移），接缝在 x≈36 附近羽化。
用法：python stitch_bridge.py real|dark"""
import sys, numpy as np
from PIL import Image
k=sys.argv[1]
W,H,T=4096,1664,64
def load(n,a,b):
    im=Image.open(f'art/ch2/work/br_{k}_{n}.png').convert('RGB')
    return im.resize(((b-a)*T,H),Image.LANCZOS)
L=np.asarray(load('L',0,40)).astype(np.float32); R=np.asarray(load('R',24,64)).astype(np.float32)
# 对位：L 的 x[34*64:38*64] 对 R 的 (x-24*64) 同区间；搜索 R 的 dx,dy
x0,x1=34*T,38*T
best=(1e18,0,0)
A=L[6*T:18*T,x0:x1].mean(2)
for dy in range(-48,49,4):
  for dx in range(-40,41,8):
    xs=x0-24*T+dx
    if xs<0: continue
    y0=6*T-dy
    seg=R[y0:y0+12*T,xs:xs+(x1-x0)].mean(2)
    if seg.shape!=A.shape: continue
    e=float(np.mean((A-seg)**2))
    if e<best[0]: best=(e,dx,dy)
print('align',best)
_,dx,dy=best
# 平移（边缘复制，不回卷）
def shift(a,dy,dx):
    h,w=a.shape[:2]
    p=np.pad(a,((abs(dy),abs(dy)),(abs(dx),abs(dx)),(0,0)),mode='edge')
    return p[abs(dy)-dy:abs(dy)-dy+h, abs(dx)+dx:abs(dx)+dx+w]
Rs=shift(R,dy,-dx)
out=np.zeros((H,W,3),np.float32)
CUT=37*T; F=24
ofs=24*T
for x in range(W):
    if x<CUT-F: out[:,x]=L[:,x]
    elif x>=CUT+F: out[:,x]=Rs[:,x-ofs]
    else:
        t=(x-(CUT-F))/(2*F)
        out[:,x]=(1-t)*L[:,x]+t*Rs[:,x-ofs]
Image.fromarray(out.clip(0,255).astype(np.uint8)).save(f'art/ch2/work/bridge_{k}_full.png')
