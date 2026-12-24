import numpy as np, sys
from PIL import Image
from scipy import ndimage as ndi
src='/mnt/project-files/h9-rpg-town-preview/proofs-hnk-10/dragons-proof-green-fire.png'
im=np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
H,W,_=im.shape
border=np.concatenate([im[:40].reshape(-1,3),im[-40:].reshape(-1,3),im[:,:40].reshape(-1,3),im[:,-40:].reshape(-1,3)])
BG=np.median(border,0); print('bg',BG, 'spread',border.std(0))
R,G,B=im[...,0],im[...,1],im[...,2]
m=np.minimum(R,B)-G                     # magenta-ness: high on the background, low on green/red/cream/dark
mbg=min(BG[0],BG[2])-BG[1]
t=np.clip(m/mbg,0,1)                    # share of background in the pixel
lo,hi=float(sys.argv[1]) if len(sys.argv)>1 else .12, float(sys.argv[2]) if len(sys.argv)>2 else .86
a=1-np.clip((t-lo)/(hi-lo),0,1)
# keep only the two big bodies (drops specks), fill pin holes inside solid parts
solid=a>.5
lab,n=ndi.label(solid); sizes=ndi.sum(solid,lab,range(1,n+1)); keep=np.argsort(sizes)[-2:]+1
big=np.isin(lab,keep); near=ndi.binary_dilation(big,iterations=6)
a=np.where(near,a,0)
# colour without the background mixed in
aa=np.clip(a,1e-3,1)[...,None]
C=np.clip((im-(1-aa)*BG)/aa,0,255)
# any magenta cast left on kept pixels: pull red and blue down to green + their non-magenta part
Cr,Cg,Cb=C[...,0],C[...,1],C[...,2]
cast=np.clip(np.minimum(Cr,Cb)-Cg,0,None)*(a<.98)
C[...,0]=Cr-cast*.0; C[...,2]=Cb-cast      # remove the blue part of the cast, keep red (dragons are warm)
rgba=np.dstack([C,a*255]).astype(np.uint8)
names=['dragon','fire']; boxes=[]
for k in sorted(keep,key=lambda k: ndi.center_of_mass(lab==k)[1]):
    ys,xs=np.where(ndi.binary_dilation(lab==k,iterations=8)&(a>.03)); boxes.append((xs.min(),ys.min(),xs.max()+1,ys.max()+1))
out=[]
for nm,(x0,y0,x1,y1),k in zip(names,boxes,sorted(keep,key=lambda k: ndi.center_of_mass(lab==k)[1])):
    part=rgba[y0:y1,x0:x1].copy()
    own=ndi.binary_dilation(lab[y0:y1,x0:x1]==k,iterations=8); part[...,3]=np.where(own,part[...,3],0)
    p=Image.fromarray(part,'RGBA'); print(nm,p.size); p.save(f'/tmp/dr/{nm}-full.png'); out.append(p)
# contact sheet: each on dark, on light and on mid grey, plus 3x zooms of hard spots
def on(p,c,s=1.0):
    q=p.resize((int(p.width*s),int(p.height*s)),Image.LANCZOS); b=Image.new('RGB',q.size,c); b.paste(q,(0,0),q); return b
S=Image.new('RGB',(2400,1500),(60,60,60)); x=0
for p in out:
    for c in [(27,23,64),(246,243,255)]:
        t=on(p,c,.42); S.paste(t,(x,0)); x+=t.width+8
f=out[1]; g=out[0]
crops=[(f,(0,60,330,430)),(f,(250,760,750,1010)),(f,(60,0,420,260)),(g,(0,60,300,420)),(g,(520,430,880,800)),(g,(60,620,560,820))]
x=0
for p,box in crops:
    c=p.crop(box)
    for col in [(27,23,64),(246,243,255)]:
        t=on(c,col,1.0 if c.width>400 else 1.3); 
        if x+t.width>2400: break
        S.paste(t,(x,700)); x+=t.width+6
S.save('/tmp/dr/check.jpg',quality=88)
