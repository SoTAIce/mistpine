"""室内出口门补画：裁底部门窗口 → img-gen 图生图 → 羽化贴回（底边不羽化）。
用法：python patch_door.py prep|paste police|library|darkroom"""
import sys, numpy as np
from PIL import Image
mode,k=sys.argv[1],sys.argv[2]
W={'police':('map_police_station_real',(640,772,1088,1024),"warm yellow-lit police station waiting hall floor. The exit door: a wooden single door with a small window glass set into the dark bottom wall, one tile wide, clearly a doorway with a worn door mat just inside it"),
   'library':('map_library_real',(400,516,848,768),"warm brown carpeted public library floor. The exit door: a wooden single door with a small glass pane set into the dark bottom wall, one tile wide, clearly a doorway with a small door mat just inside it"),
   'darkroom':('map_photo_darkroom_real',(192,296,576,512),"photo darkroom lit by red safe light. The exit door: a plain wooden door set into the dark bottom wall, one tile wide, red-tinted, clearly a doorway with a small mat just inside it")}[k]
name,box,desc=W
src=f'public/assets/backgrounds/{name}.png'
crop=f'art/ch2/work/door_{k}_in.png'; out=f'art/ch2/work/door_{k}_out.png'
if mode=='prep':
    Image.open(src).convert('RGB').crop(box).save(crop)
    p=("Detailed 2D pixel art, top-down 3/4 view game art, clean dark outlines, crisp hard pixels, no text. Edit the reference image: keep everything exactly the same (floor, furniture, walls, lighting) except the exit door in the bottom wall, which is currently cut off and unclear. Redraw it as a complete, readable door: "+desc+". The door frame and door leaf must be fully visible within the picture, with the wall continuing below it to the bottom edge.")
    open(f'art/ch2/work/door_{k}_prompt.txt','w',encoding='utf8').write(p)
else:
    im=np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
    x0,y0,x1,y1=box; w,h=x1-x0,y1-y0
    pt=np.asarray(Image.open(out).convert('RGB').resize((w,h),Image.LANCZOS)).astype(np.float32)
    m=np.ones((h,w),np.float32); f=48
    m[:,:f]*=np.linspace(0,1,f)[None]; m[:,w-f:]*=np.linspace(1,0,f)[None]; m[:f]*=np.linspace(0,1,f)[:,None]
    im[y0:y1,x0:x1]=im[y0:y1,x0:x1]*(1-m[...,None])+pt*m[...,None]
    Image.fromarray(im.clip(0,255).astype(np.uint8)).save(f'art/ch2/work/door_{k}_new.png')
