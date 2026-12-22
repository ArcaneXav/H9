"""Merge the new boys' figures into the working copy: art files + paint-data.js entries (hk from the existing reference)."""
import json, shutil, sys
D = '/mnt/project-files/h9-rpg-town/'
js = open(D + 'paint-data.js').read(); head, body = js.split('Paint.setSprites(', 1); M = json.loads(body.rsplit(')', 1)[0])
k = M['knight_m_short']; ref = k['hk'] * (k['ft'] - k['fy']); print('ref', round(ref, 4), 'entries before', len(M))
for job in sys.argv[1:]:
    E = json.load(open(f'/tmp/h9/out_{job}/entries.json'))
    for n, e in E.items():
        M[n] = e
        for t in ('', '.hair', '.skin'): shutil.copy(f'/tmp/h9/out_{job}/art/{n}{t}.webp', f'{D}art/{n}{t}.webp')
    hk = [e['hk'] for e in E.values()]; bw = [e['bw'] for e in E.values()]; old = M[f'{job}_m_short']
    print(job, 'hk', min(hk), max(hk), 'bw', min(bw), max(bw), '| old short: hk', old['hk'], 'bw', old['bw'], 'w', old['w'], '| new w', min(e['w'] for e in E.values()), max(e['w'] for e in E.values()))
for n, v in json.load(open('/tmp/h9/knight_hk.json')).items(): M[n]['hk'] = v
open(D + 'paint-data.js', 'w').write(head + 'Paint.setSprites(' + json.dumps(M, separators=(',', ':'), sort_keys=True) + ');\n'); print('entries after', len(M))
