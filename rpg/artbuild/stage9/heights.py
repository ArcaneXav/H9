"""Source-pixel height of each cut-out figure (same key and padding as proc2.py), per job: /tmp/h9/crop_<job>.json"""
import sys, json, numpy as np
from PIL import Image
from scipy import ndimage as ndi
TOP = 'buzz,messy,sweep,spikeup,curly'.split(','); BOT = 'slick,wild,shaggy,tail,bowl'.split(',')
for job in sys.argv[1:]:
    out = {}
    for half, styles in (('top', TOP), ('bot', BOT)):
        src = f'/tmp/h8/{half}.png' if job == 'knight' else f'/tmp/h9/{job}_{half}.png'
        im = np.asarray(Image.open(src).convert('RGB')).astype(np.int16); r, g, b = im[..., 0], im[..., 1], im[..., 2]
        c = im[:40, :40].reshape(-1, 3).mean(0)
        if c[2] > c[1]: g, b = b, g
        m = (g - np.maximum(r, b)) < 47.5
        lab, n = ndi.label(m); sz = ndi.sum(m, lab, range(1, n + 1)); order = np.argsort(sz)[::-1][:5]; objs = ndi.find_objects(lab)
        blobs = sorted((objs[i][1].start, objs[i][0].stop - objs[i][0].start, objs[i][0].stop) for i in order)
        assert len(blobs) == 5 and sz[order[-1]] > 0.25 * sz[order[0]], (job, half, sz[order])
        for (x, h, bottom), st in zip(blobs, styles): out[f'{job}_m_{st}'] = {'ch': min(im.shape[0], bottom + 10) - max(0, bottom - h - 10)}
    json.dump(out, open(f'/tmp/h9/crop_{job}.json', 'w')); print(job, [v['ch'] for v in out.values()])
