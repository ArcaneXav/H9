"""Sheet mode: one picture holding N copies of a character in a row (different hairstyles).
Cuts each figure out, writes sprite + hair mask + skin mask (WebP) and the manifest entry.
usage: proc2.py src.png job_body style1,style2,... [opt=value ...]
Options: skin_near, skin_rows, skin_grow, hair_join, out (folder)."""
import sys, json, os, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
WORK='/tmp/art/work/'; MF='/tmp/town/artpipe/manifest2.json'
def hsv(rgb):
    r,g,b=[rgb[...,i].astype(np.float32)/255 for i in range(3)]
    mx=np.maximum(np.maximum(r,g),b); mn=np.minimum(np.minimum(r,g),b); d=mx-mn; m=d>1e-6; dd=np.where(m,d,1)
    rc,gc,bc=(mx-r)/dd,(mx-g)/dd,(mx-b)/dd
    h=np.where(mx==r,bc-gc,np.where(mx==g,2+rc-bc,4+gc-rc)); h=np.where(m,(h/6)%1,0)
    return h*360, np.where(mx>0,d/np.where(mx>0,mx,1),0), mx
def one(rgb,a,name,o,H=560):
    hh,ss,vv=hsv(rgb); solid=a>0.6
    yy=np.where(solid.any(1))[0]; rows=np.arange(rgb.shape[0])[:,None]; span=yy[-1]-yy[0]
    hair=solid&(hh>=300)&(hh<=348)&(ss>0.35)&(vv>0.25)&(rows<yy[0]+span*o['hair_rows'])
    hair=ndi.binary_opening(hair,iterations=1); lab,n=ndi.label(hair)
    if n>1:
        sz=ndi.sum(hair,lab,range(1,n+1)); core=lab==(1+int(np.argmax(sz))); near=ndi.binary_dilation(core,iterations=int(o['hair_join']))
        hair=np.isin(lab,[i for i in range(1,n+1) if (near&(lab==i)).any()])
    # shaded strands are a darker, redder pink: let the mask grow into them, but only a short way and only from real hair
    shade=solid&(hh>=296)&(hh<=354)&(ss>0.35)&(vv>0.18)
    hair=ndi.binary_dilation(hair,iterations=int(o.get('hair_grow',22)),mask=shade|hair)
    hair=ndi.binary_closing(hair,iterations=2)&solid
    loose=solid&(hh>=6)&(hh<=36)&(ss>0.12)&(ss<0.58)&(vv>0.62)
    skin=solid&(hh>=6)&(hh<=31)&(ss>0.24)&(ss<0.58)&(vv>0.62)&(rows<yy[0]+span*o['skin_rows'])
    skin=ndi.binary_opening(skin,iterations=2)
    for _ in range(int(o['skin_grow'])): skin=ndi.binary_dilation(skin)&loose
    lab,n=ndi.label(skin)
    if n:
        sz=ndi.sum(skin,lab,range(1,n+1)); skin=np.isin(lab,[i+1 for i,v in enumerate(sz) if v>=0.004*solid.sum()])
    if o['skin_near']:
        lab,n=ndi.label(skin)
        if n>1:
            sz=ndi.sum(skin,lab,range(1,n+1)); core=lab==(1+int(np.argmax(sz))); near=ndi.binary_dilation(core,iterations=int(o['skin_near']))
            skin=np.isin(lab,[i for i in range(1,n+1) if (near&(lab==i)).any()])
    skin=ndi.binary_closing(skin,iterations=3)&solid
    soft=lambda m: Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
    spr=Image.fromarray(np.dstack([rgb,(a*255).astype(np.uint8)]),'RGBA')
    size=(round(spr.width*H/spr.height),H); spr=spr.resize(size,Image.LANCZOS); spr.save(o['out']+name+'.webp',quality=86,method=5)
    dbg=[]
    for tag,m in (('hair',hair),('skin',skin)):
        mm=soft(m).resize(size,Image.LANCZOS)
        Image.merge('RGBA',[Image.new('L',size,255)]*3+[mm]).save(o['out']+name+'.'+tag+'.webp',quality=78,method=5)
        d=spr.convert('RGB').copy(); d.paste(Image.new('RGB',size,(0,255,255) if tag=='hair' else (255,0,0)),(0,0),mm.point(lambda v:int(v*0.75))); dbg.append(d)
    hm=np.asarray(soft(hair).resize(size))>128; sm=np.asarray(soft(skin).resize(size))>128
    s8=np.asarray(spr.convert('RGB')).astype(np.float32); al=np.asarray(spr)[...,3]>128
    lum=(0.2126*s8[...,0]+0.7152*s8[...,1]+0.0722*s8[...,2])/255
    # body core: columns that are filled for a good part of the height (a thin weapon is not)
    col=al.sum(0)/float(H); core=np.where(col>0.34)[0]
    bx0,bx1=(int(core[0]),int(core[-1])) if len(core) else (0,size[0]-1)
    M=json.load(open(MF)) if os.path.exists(MF) else {}
    M[name]={'w':size[0],'h':H,'hl':round(float(lum[hm].mean()),3) if hm.any() else 0,'sk':[int(v) for v in s8[sm].mean(0).round()] if sm.any() else None,'bc':round((bx0+bx1)/2/size[0],3),'bw':round((bx1-bx0)/float(H),3)}
    json.dump(M,open(MF,'w'),indent=0,sort_keys=True)
    return dbg
def run(src,base,styles,o):
    im=np.asarray(Image.open(src).convert('RGB')).astype(np.int16); r,g,b=im[...,0],im[...,1],im[...,2]
    c=im[:40,:40].reshape(-1,3).mean(0); blue=c[2]>c[1]
    if blue: g,b=b,g
    green=g-np.maximum(r,b); alpha=np.clip((70-green)/45.0,0,1)
    a=np.asarray(Image.fromarray((alpha*255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32)/255
    g2=np.where(green>0,np.maximum(r,b)+np.minimum(green,10),g)
    rgb=(np.dstack([r,b,g2]) if blue else np.dstack([r,g2,b])).clip(0,255).astype(np.uint8)
    m=alpha>0.5
    for _ in range(4):                      # two figures that touch: cut the widest blob at its thinnest column
        lab,n=ndi.label(m); sz=ndi.sum(m,lab,range(1,n+1))
        big=[i for i in range(n) if sz[i]>0.25*sz.max()]
        if len(big)>=len(styles): break
        objs=ndi.find_objects(lab); i=max(big,key=lambda i:objs[i][1].stop-objs[i][1].start); sl=objs[i]
        x0,x1=sl[1].start,sl[1].stop; w=x1-x0; cov=(lab[sl[0],x0:x1]==i+1).sum(0)
        lo,hi=int(w*0.3),int(w*0.7); cx=x0+lo+int(np.argmin(cov[lo:hi])); m=m.copy(); m[:,cx-1:cx+2]=False
        print('  split a joined pair at x',cx,'coverage',int(cov[cx-x0]))
    lab,n=ndi.label(m); sz=ndi.sum(m,lab,range(1,n+1)); order=np.argsort(sz)[::-1][:len(styles)]
    if len(order)<len(styles) or sz[order[-1]]<0.25*sz[order[0]]: print('WARNING',base,'found',int((sz>0.25*sz.max()).sum()),'figures, wanted',len(styles)); 
    objs=ndi.find_objects(lab); blobs=sorted([(objs[i][1].start,i) for i in order])
    sheet=[]
    for (x,i),st in zip(blobs,styles):
        sl=objs[i]; pad=10
        y0,y1=max(0,sl[0].start-pad),min(rgb.shape[0],sl[0].stop+pad); x0,x1=max(0,sl[1].start-pad),min(rgb.shape[1],sl[1].stop+pad)
        keep=ndi.binary_dilation(lab[y0:y1,x0:x1]==i+1,iterations=6)&~ndi.binary_dilation((lab[y0:y1,x0:x1]>0)&(lab[y0:y1,x0:x1]!=i+1)&(sz[np.maximum(lab[y0:y1,x0:x1],1)-1]>0.25*sz.max()),iterations=1)
        sheet+=one(rgb[y0:y1,x0:x1],np.where(keep,a[y0:y1,x0:x1],0),base+'_'+st,o)
    W=sum(d.width for d in sheet); s=Image.new('RGB',(W,560)); x=0
    for d in sheet: s.paste(d,(x,0)); x+=d.width
    if W>1990: s=s.resize((1990,int(560*1990/W)))
    s.save(WORK+'chk_'+base+'.jpg',quality=82); print(base,'ok',len(blobs))
if __name__=='__main__':
    o={'skin_near':0,'skin_rows':1.0,'skin_grow':10,'hair_join':260,'hair_rows':1.0,'out':'/tmp/art/sprites/'}
    for x in sys.argv[4:]:
        k,v=x.split('='); o[k]=v if k=='out' else float(v)
    os.makedirs(o['out'],exist_ok=True)
    run(sys.argv[1],sys.argv[2],sys.argv[3].split(','),o)
