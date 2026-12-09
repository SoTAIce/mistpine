"""manifest 追加/替换工具（indent=1，保持与现有文件字节级一致的格式）。"""
import json
P='public/assets/manifest.json'
def add(entries):
    m=json.load(open(P,encoding='utf8'))
    idx={e['key']:i for i,e in enumerate(m['assets'])}
    for e in entries:
        if e['key'] in idx: m['assets'][idx[e['key']]]=e
        else: m['assets'].append(e)
    open(P,'w',encoding='utf8',newline='\n').write(json.dumps(m,indent=1,ensure_ascii=False)+'\n')
def sheet(key,file,fw,fh,cols,n,layer,anims,display,origin=(0.5,1.0),note='',**kw):
    e={"key":key,"type":"spritesheet","file":file,"frame_width":fw,"frame_height":fh,"frame_count":n,"columns":cols,"layer":layer,
       "animations":[{"key":f"{key}_{a}","name":a,"frames":f,"frame_rate":r,"repeat":rep} for a,f,r,rep in anims],
       "origin":list(origin),"display":{"w":display[0],"h":display[1]},"note":note}
    e.update(kw); return e
def image(key,file,w,h,layer,display=None,note='',**kw):
    e={"key":key,"type":"image","file":file,"width":w,"height":h,"layer":layer}
    if display: e["display"]={"w":display[0],"h":display[1]}
    e["note"]=note; e.update(kw); return e
