"""Cut one character out of a green picture; write sprite + hair mask + skin mask (WebP, same size).
usage: proc.py src.png out_name [x0 x1 as fractions of width] [hair hue lo hi]"""
import sys, colorsys, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
OUT='/mnt/project-files/h9-rpg-town/art/'; WORK='/tmp/art/work/'
def hsv(rgb):
    r,g,b=[rgb[...,i].astype(np.float32)/255 for i in range(3)]
    mx=np.maximum(np.maximum(r,g),b); mn=np.minimum(np.minimum(r,g),b); d=mx-mn
    h=np.zeros_like(mx); m=d>1e-6
    rc=np.where(m,(mx-r)/np.where(m,d,1),0); gc=np.where(m,(mx-g)/np.where(m,d,1),0); bc=np.where(m,(mx-b)/np.where(m,d,1),0)
    h=np.where(mx==r,bc-gc,np.where(mx==g,2+rc-bc,4+gc-rc)); h=(h/6)%1
    return h*360, np.where(mx>0,d/np.where(mx>0,mx,1),0), mx
def run(src,name,x0=0.0,x1=1.0,hlo=300,hhi=348,H=560,skin_min=0.004,hair_join=14,hair_sat=0.35,hair_rows=0.75,skin_sat=0.58,skin_rows=1.0,key='green',skin_near=0,skin_smin=0.24,skin_hmax=31,skin_grow=14):
    im=Image.open(src).convert('RGB'); W=im.width
    im=im.crop((int(W*x0),0,int(W*x1),im.height))
    a16=np.asarray(im).astype(np.int16); r,g,b=a16[...,0],a16[...,1],a16[...,2]
    if key=='blue': r,g,b=r,b,g      # treat blue as the key channel (swap back below)
    green=g-np.maximum(r,b)
    alpha=np.clip((70-green)/45.0,0,1)
    # keep only the biggest blob (drops specks and neighbours' bits)
    lab,n=ndi.label(alpha>0.5)
    if n>1:
        sizes=ndi.sum(alpha>0.5,lab,range(1,n+1)); keep=1+int(np.argmax(sizes))
        big=ndi.binary_dilation(lab==keep,iterations=6); alpha=np.where(big,alpha,0)
    a_img=Image.fromarray((alpha*255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    a=np.asarray(a_img).astype(np.float32)/255
    g2=np.where(green>0,np.maximum(r,b)+np.minimum(green,10),g)
    rgb=(np.dstack([r,b,g2]) if key=='blue' else np.dstack([r,g2,b])).clip(0,255).astype(np.uint8)
    hh,ss,vv=hsv(rgb)
    solid=a>0.6
    hair=solid&(((hh>=hlo)&(hh<=hhi)) if hlo<=hhi else ((hh>=hlo)|(hh<=hhi)))&(ss>hair_sat)&(vv>0.25)
    yy=np.where(solid.any(1))[0]; hair&=(np.arange(rgb.shape[0])[:,None]<yy[0]+(yy[-1]-yy[0])*hair_rows)
    ys=np.where(solid.any(1))[0]; top,bot=ys[0],ys[-1]
    rows=np.arange(rgb.shape[0])[:,None]
    skin=solid&(hh>=8)&(hh<=34)&(ss>0.10)&(ss<0.52)&(vv>0.72)
    skin=solid&(hh>=6)&(hh<=skin_hmax)&(ss>skin_smin)&(ss<skin_sat)&(vv>0.62)
    loose=solid&(hh>=6)&(hh<=36)&(ss>0.12)&(ss<skin_sat)&(vv>0.62)
    skin&=(np.arange(rgb.shape[0])[:,None]<yy[0]+(yy[-1]-yy[0])*skin_rows)
    skin=ndi.binary_opening(skin,iterations=2)
    for _ in range(int(skin_grow)): skin=ndi.binary_dilation(skin)&loose   # take in pale highlights next to sure skin
    skin=ndi.binary_opening(skin,iterations=2)
    lab,n=ndi.label(skin)
    if n:
        sz=ndi.sum(skin,lab,range(1,n+1)); skin=np.isin(lab,[i+1 for i,v in enumerate(sz) if v>=skin_min*solid.sum()])
    if skin_near:   # keep only skin close to the face (the biggest patch): drops feathers, sleeves, trim of a similar colour
        lab,n=ndi.label(skin)
        if n>1:
            sz=ndi.sum(skin,lab,range(1,n+1)); core=lab==(1+int(np.argmax(sz))); near=ndi.binary_dilation(core,iterations=int(skin_near))
            skin=np.isin(lab,[i for i in range(1,n+1) if (near&(lab==i)).any()])
    skin=ndi.binary_closing(skin,iterations=3)&solid
    hair=ndi.binary_opening(hair,iterations=1)
    lab,n=ndi.label(hair)
    if n>1:   # the hair is the biggest blob plus anything close to it; purple or pink bits elsewhere are clothes
        sz=ndi.sum(hair,lab,range(1,n+1)); core=lab==(1+int(np.argmax(sz)))
        near=ndi.binary_dilation(core,iterations=int(hair_join))
        hair=np.isin(lab,[i for i in range(1,n+1) if (near&(lab==i)).any()])
    hair=ndi.binary_closing(hair,iterations=2)&solid
    def soft(m): return Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
    bbox=Image.fromarray((a*255).astype(np.uint8)).point(lambda v:255 if v>12 else 0).getbbox(); pad=8
    box=(max(0,bbox[0]-pad),max(0,bbox[1]-pad),min(rgb.shape[1],bbox[2]+pad),min(rgb.shape[0],bbox[3]+pad))
    spr=Image.fromarray(np.dstack([rgb,(a*255).astype(np.uint8)]),'RGBA').crop(box)
    size=(round(spr.width*H/spr.height),H)
    spr=spr.resize(size,Image.LANCZOS); spr.save(OUT+name+'.webp',quality=88,method=6)
    for tag,m in (('hair',hair),('skin',skin)):
        mm=soft(m).crop(box).resize(size,Image.LANCZOS)
        Image.merge('RGBA',[Image.new('L',size,255)]*3+[mm]).save(OUT+name+'.'+tag+'.webp',quality=80,method=6)
        dbg=spr.convert('RGB').copy(); red=Image.new('RGB',size,(0,255,255) if tag=='hair' else (255,0,0)); dbg.paste(red,(0,0),mm.point(lambda v:int(v*0.75)))
        dbg.save(WORK+name+'_'+tag+'_dbg.jpg',quality=85)
    hm=np.asarray(soft(hair).crop(box).resize(size))>128; sm=np.asarray(soft(skin).crop(box).resize(size))>128
    s8=np.asarray(spr.convert('RGB')).astype(np.float32)
    lum=(0.2126*s8[...,0]+0.7152*s8[...,1]+0.0722*s8[...,2])/255
    import json,os
    mf='/tmp/town/artpipe/manifest.json'; M=json.load(open(mf)) if os.path.exists(mf) else {}
    M[name]={'w':size[0],'h':size[1],'hl':round(float(lum[hm].mean()),3) if hm.any() else 0,'sk':[int(v) for v in s8[sm].mean(0).round()] if sm.any() else None}
    json.dump(M,open(mf,'w'),indent=0,sort_keys=True)
    print(name,size,'hair lum %.3f'%(lum[hm].mean() if hm.any() else -1),'skin rgb',s8[sm].mean(0).round().tolist() if sm.any() else None,'hair px',int(hm.sum()),'skin px',int(sm.sum()))
if __name__=='__main__':
    a=sys.argv; kw={}
    if len(a)>4: kw.update(x0=float(a[3]),x1=float(a[4]))
    if len(a)>6: kw.update(hlo=float(a[5]),hhi=float(a[6]))
    for x in a[7:]:
        k,v=x.split('='); kw[k]=v if k=='key' else float(v)
    run(a[1],a[2],**kw)
