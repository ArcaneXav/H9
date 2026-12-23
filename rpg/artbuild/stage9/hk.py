"""hk for the new boys' figures. All ten figures of a sheet are the same character at one scale, so the feet-to-face length in
source pixels is one number per outfit (median of the five styles with an ordinary fringe); hk follows from each figure's own crop height.
Writes hk into /tmp/h9/out_<job>/entries.json (knight: prints only)."""
import sys, json, numpy as np
from PIL import Image
NORMAL = ['messy', 'sweep', 'curly', 'shaggy', 'bowl']
D = '/mnt/project-files/h9-rpg-town/'
js = open(D + 'paint-data.js').read(); M = json.loads(js.split('Paint.setSprites(', 1)[1].rsplit(')', 1)[0])
k = M['knight_m_short']; ref = k['hk'] * (k['ft'] - k['fy'])
res = {}
for job in sys.argv[1:]:
    C = json.load(open(f'/tmp/h9/crop_{job}.json'))
    E = {n: M[n] for n in C} if job == 'knight' else json.load(open(f'/tmp/h9/out_{job}/entries.json'))
    if job == 'monk':   # wide stance and raised fists: feet = lowest solid row anywhere; face = skin from its top down to the neck
        for n, e in E.items():
            a = np.array(Image.open(f'/tmp/h9/out_monk/art/{n}.webp').convert('RGBA'))[..., 3] > 128
            s = np.array(Image.open(f'/tmp/h9/out_monk/art/{n}.skin.webp').convert('RGBA'))[..., 3] > 128
            H = a.shape[0]; rows = np.where(a.sum(1) > 4)[0]; e['ft'] = round((rows.max() + 1) / H, 3)
            wd = s.sum(1); y0 = int(e['f0'] * H); seg = wd[y0:y0 + int(0.3 * H)]; ym = y0 + int(np.argmax(seg)); y = ym
            while y < H - 1 and wd[y] > 0.45 * wd[ym]: y += 1
            ys = np.arange(y0, y); e['fy'] = round(float((ys * wd[y0:y]).sum() / max(1, wd[y0:y].sum()) / H), 3); e['f1'] = round(y / H, 3)
    L = {n: (e['ft'] - e['fy']) * C[n]['ch'] for n, e in E.items()}
    norm = [L[f'{job}_m_{s}'] for s in NORMAL]; Lj = float(np.median(norm))
    for n, e in E.items(): e['hk'] = round(ref * C[n]['ch'] / Lj, 3)
    print(job, 'L normal', [round(v) for v in norm], 'median', round(Lj), '| all', [round(v) for v in L.values()], '| hk', [e['hk'] for e in E.values()])
    if job != 'knight': json.dump(E, open(f'/tmp/h9/out_{job}/entries.json', 'w'))
    else: json.dump({n: e['hk'] for n, e in E.items()}, open('/tmp/h9/knight_hk.json', 'w'))
