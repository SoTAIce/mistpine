"""暗面主街：门框 door_frame_dark、木板 door_pry_main_dark_boards（nailed/pried）。"""
import sys; sys.path.insert(0,'art/ch2/scripts')
from PIL import Image
from common import cells, fit_into
from mf import add, image
fr,nl,pr=cells('art/ch2/work/msd_props_sheet.png',n=3)
OUT='public/assets/states/'
f=fit_into(fr,64,128,'bottom'); f.save(OUT+'st_door_frame_dark.png')
s=64/max(nl.width,nl.height)           # 钉死木板按 64 格宽缩放，撬开后沿用同一比例
def put(im,name):
    r=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS)
    c=Image.new('RGBA',(96,64),(0,0,0,0)); c.paste(r,((96-r.width)//2,(64-r.height)//2),r); c.save(OUT+name)
put(nl,'st_door_pry_main_dark_boards_nailed.png'); put(pr,'st_door_pry_main_dark_boards_pried.png')
add([
 image('st_door_frame_dark','states/st_door_frame_dark.png',64,128,'dark',(16,32),
  '暗面主街门框 door_frame_dark，64×128（display 16×32），底边中点对齐格 (4,18) 底边：左上角世界像素 (256,1088)，即格 (4,17) 左上；门框上沿半褪成胶片噪点（显影不完全），只有一格宽。仅暗面。',origin=[0,0]),
 image('st_door_pry_main_dark_boards_nailed','states/st_door_pry_main_dark_boards_nailed.png',96,64,'dark',(24,16),
  '暗面主街木板 door_pry_main_dark_boards 钉死状态，96×64（display 24×16），以格 (4,19) 中心 (4.5,19.5)=世界像素 (288,1248) 为画布中心；木板本体约 64 宽，画布两侧留给 pried 的散落板。撬开前显示。仅暗面。',origin=[0.5,0.5]),
 image('st_door_pry_main_dark_boards_pried','states/st_door_pry_main_dark_boards_pried.png',96,64,'dark',(24,16),
  '暗面主街木板撬开后状态：板条散落两侧，中间留空，画布和锚点与 nailed 相同。撬棍撬开（door_pry 完成）后替换 nailed。仅暗面。',origin=[0.5,0.5])])
for n,i in (('frame',f),):pass
