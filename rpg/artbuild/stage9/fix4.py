"""Stage 9 free fix 4: bits of the skin mask that sit on the hair, above the face (a pale hair highlight read as skin), leave the skin mask and join the hair mask."""
import json, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
D = '/mnt/project-files/h9-rpg-town/'; A = D + 'art/'
M = json.loads(open(D + 'paint-data.js').read().split('Paint.setSprites(', 1)[1].rsplit(')', 1)[0])
TEN = ['buzz', 'messy', 'sweep', 'spikeup', 'curly', 'slick', 'wild', 'shaggy', 'tail', 'bowl']
def put(mask, path):
    mm = Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.0))
    Image.merge('RGBA', [Image.new('L', mm.size, 255)] * 3 + [mm]).save(path, quality=82, method=5)
for job in ['novice', 'knight', 'mage', 'priest', 'crusader', 'ranger', 'rogue', 'monk', 'bard']:
    for st in TEN:
        n = f'{job}_m_{st}'; e = M[n]
        ha = np.array(Image.open(A + n + '.hair.webp').convert('RGBA'))[..., 3]; sa = np.array(Image.open(A + n + '.skin.webp').convert('RGBA'))[..., 3]
        hm = ha > 128; sm = sa > 128; H, W = sm.shape; lab, k = ndi.label(sm)
        if not k: continue
        sz = ndi.sum(sm, lab, range(1, k + 1)); face = 1 + int(np.argmax(sz)); near = ndi.binary_dilation(hm, iterations=4); bad = np.zeros_like(sm)
        for i in range(1, k + 1):
            if i == face: continue
            m = lab == i; ys, xs = np.where(m)
            if ys.max() < e['fy'] * H and (m & near).any() and ys.mean() < (e['f0'] + 0.02) * H and abs(xs.mean() / W - e['fx']) > 0.12: bad |= m; print(n, 'moved', int(m.sum()), 'at', round(xs.mean() / W, 2), round(ys.mean() / H, 2))
        if bad.any():
            bad = ndi.binary_dilation(bad, iterations=3)
            put((sa > 60) & ~bad, A + n + '.skin.webp'); put(ndi.binary_closing(hm | bad, iterations=2), A + n + '.hair.webp')
