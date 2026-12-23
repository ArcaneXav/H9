"""Merge the new girls' figures into the working copy: paint-data.js entries, and the loose files (picture, hair mask, skin mask)
into /tmp/h10/loose; packmasks.py then packs them into the art folder as one file per figure."""
import json, shutil, sys
D = '/mnt/project-files/h9-rpg-town/'
js = open(D + 'paint-data.js').read(); head, body = js.split('Paint.setSprites(', 1); M = json.loads(body.rsplit(')', 1)[0])
print('entries before', len(M))
for job in sys.argv[1:]:
    E = json.load(open(f'/tmp/h10/out_{job}/entries.json'))
    for n, e in E.items():
        M[n] = e
        for t in ('', '.hair', '.skin'): shutil.copy(f'/tmp/h10/out_{job}/art/{n}{t}.webp', f'/tmp/h10/loose/{n}{t}.webp')
    hk = [e['hk'] for e in E.values()]; bw = [e['bw'] for e in E.values()]; old = M[f'{job}_f_short']
    print(job, 'hk', min(hk), max(hk), 'bw', min(bw), max(bw), '| old short: hk', old['hk'], 'bw', old['bw'], 'w', old['w'], '| new w', min(e['w'] for e in E.values()), max(e['w'] for e in E.values()))
open(D + 'paint-data.js', 'w').write(head + 'Paint.setSprites(' + json.dumps(M, separators=(',', ':'), sort_keys=True) + ');\n'); print('entries after', len(M))
