from PIL import Image, ImageFilter
import numpy as np
P='/mnt/project-files/h9-rpg-town-preview/'; OUT='/mnt/project-files/h9-rpg-town/art/'
def key(im):
    a=np.asarray(im.convert('RGB')).astype(np.float32); r,g,b=a[...,0],a[...,1],a[...,2]
    d=g-np.maximum(r,b)                      # how much greener than anything else
    al=np.clip(1-(d-18)/42,0,1)
    g2=np.where(d>0,np.minimum(g,np.maximum(r,b)+ (g-np.maximum(r,b))*0.0),g)   # despill
    out=np.dstack([r,g2,b,al*255]).astype('uint8'); im=Image.fromarray(out,'RGBA')
    al2=im.getchannel('A').filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8)); im.putalpha(al2); return im
def cut(src,x0,x1,name):
    v=Image.open(src); im=key(v.crop((x0,0,x1,v.height)))
    # keep the biggest blob column range: drop stray specks
    a=np.asarray(im.getchannel('A'))>40; cols=np.where(a.sum(0)>6)[0]; rows=np.where(a.sum(1)>6)[0]
    im=im.crop((cols[0],rows[0],cols[-1]+1,rows[-1]+1)); h=440; im=im.resize((round(im.width*h/im.height),h),Image.LANCZOS)
    im.save(OUT+'npc-'+name+'.webp',quality=88,method=6); print(name,im.size,os.path.getsize(OUT+'npc-'+name+'.webp'))
import os
A=P+'concept-art-v1/villagers.png'; Bf=P+'proofs-hnk-2/villagers-2.png'
cut(A,100,760,'baker'); cut(A,770,1370,'scholar'); cut(A,1380,1960,'flower'); cut(A,2030,2660,'guard')
cut(Bf,40,700,'merchant'); cut(Bf,720,1370,'bard'); cut(Bf,1380,1990,'innkeeper'); cut(Bf,2000,2700,'gatekeeper')
ims=[Image.open(OUT+'npc-%s.webp'%n) for n in ['guard','baker','scholar','flower','merchant','bard','innkeeper','gatekeeper']]
o=Image.new('RGB',(sum(i.width for i in ims)+90,460),'#20254C'); x=10
for i in ims: o.paste(i,(x,10),i); x+=i.width+10
o.save('/tmp/q/npcs.jpg',quality=85)
