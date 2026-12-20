import json,os,sys,urllib.request,subprocess
root='/home/user/assets3d/ph'
ids=sys.argv[1:]
for a in ids:
    d=os.path.join(root,a)
    if os.path.exists(os.path.join(d,'done')): continue
    os.makedirs(d,exist_ok=True)
    out=subprocess.run(['curl','-sS','-A','asset-fetch/1.0','--max-time','40','https://api.polyhaven.com/files/'+a],capture_output=True,text=True).stdout
    try: g=json.loads(out)['gltf']['1k']['gltf']
    except Exception as e: print('FAIL',a,out[:80]); continue
    todo=[(os.path.basename(g['url']),g['url'])]+[(p,v['url']) for p,v in g.get('include',{}).items()]
    ok=True
    for p,u in todo:
        if '..' in p or p.startswith('/') or not u.startswith('https://dl.polyhaven.org/'): print('skip odd path',a,p); ok=False; continue
        dst=os.path.join(d,p); os.makedirs(os.path.dirname(dst),exist_ok=True)
        r=subprocess.run(['curl','-sS','-f','-A','asset-fetch/1.0','--max-time','120','-o',dst,u])
        if r.returncode: ok=False; print('dl fail',a,p)
    if ok: open(os.path.join(d,'done'),'w').write(os.path.basename(g['url']))
    print(a,'ok' if ok else 'PARTIAL',len(todo))
