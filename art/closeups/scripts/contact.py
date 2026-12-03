import sys
from PIL import Image
S='C:/Users/48174/AppData/Local/Temp/claude/s/906788742652/scratchpad/'
names=sys.argv[2:]; out=sys.argv[1]
cols=4; w,h=360,260
c=Image.new('RGB',(cols*w,((len(names)+cols-1)//cols)*h))
for i,n in enumerate(names):
    im=Image.open(f'{n}_raw.png').convert('RGB'); im.thumbnail((w-4,h-4))
    c.paste(im,((i%cols)*w,(i//cols)*h))
c.save(S+out); print(names)
