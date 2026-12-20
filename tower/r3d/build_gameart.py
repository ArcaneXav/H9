import re
src=open('/home/user/r3d/tower3d.html').read().split('\n')
i=next(k for k,l in enumerate(src) if l.strip()=='try{')
head='\n'.join(src[:i])
def rep(a,b,n=1):
    global head
    assert head.count(a)==n,(a,head.count(a))
    head=head.replace(a,b)
rep("get('p')||'3d'","get('p')||'q2'")
rep("let CUR='street',JAMES=false;","let CUR='street',JAMES=false,FORCE=null;")
rep("if(role==='james')sex='Male';","if(FORCE)role=FORCE.role;if(role==='james')sex='Male';")
rep("const pn=sit?'Sitting':pick(poses,2);","const pn=sit?'Sitting':FORCE?FORCE.pose:pick(poses,2);")
rep("const ring=new THREE.Mesh","if(!window.__NOFX){const ring=new THREE.Mesh")
rep("star.position.set(hx,hy+.75,hz);g.add(star);}","star.position.set(hx,hy+.75,hz);g.add(star);}}")
rep("if(!sit&&pn!=='Standing_Hips'){const side","if(!sit&&(pn!=='Standing_Hips'||FORCE)){const side")
tail=open('/home/user/r3d/gameart_tail.js').read()
tail=tail.replace("person(col*CW+CW/2,(2-frame)*CH2+.12,0,P/2,0)","person(col*CW+CW/2,3*CH2/2+(((2-frame)*CH2+.12)-3*CH2/2)/CS,0,P/2,0)")
open('/home/user/r3d/gameart.html','w').write(head+'\n'+tail+'</script>\n')
