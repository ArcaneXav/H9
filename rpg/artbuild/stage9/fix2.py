"""Stage 9 free mask fixes on the working copy (new boys' figures only).
 1. buzz cuts: the stubble is a paler, redder pink than the hair rule expects: pink pixels above the forehead join the hair mask.
 2. all: small skin-coloured patches that touch the skin mask join it (pale chin / mouth patches)."""
import sys, json, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
D = '/mnt/project-files/h9-rpg-town/'; A = D + 'art/'
js = open(D + 'paint-data.js').read(); M = json.loads(js.split('Paint.setSprites(', 1)[1].rsplit(')', 1)[0])
TEN = ['buzz', 'messy', 'sweep', 'spikeup', 'curly', 'slick', 'wild', 'shaggy', 'tail', 'bowl']
JOBS = ['novice', 'knight', 'mage', 'priest', 'crusader', 'ranger', 'rogue', 'monk', 'bard']
def save(mask, old, path):
    mm = Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.0)); mm = Image.fromarray(np.maximum(np.asarray(mm), old))
    Image.merge('RGBA', [Image.new('L', mm.size, 255)] * 3 + [mm]).save(path, quality=82, method=5)
for job in JOBS:
    for st in TEN:
        n = f'{job}_m_{st}'; e = M[n]
        im = np.array(Image.open(A + n + '.webp').convert('RGBA')); a = im[..., 3] > 128; rgb = im[..., :3].astype(np.float32) / 255
        mx = rgb.max(2); mn = rgb.min(2); d = mx - mn + 1e-6; r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
        h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60; s = (mx - mn) / (mx + 1e-6); v = mx
        ha = np.array(Image.open(A + n + '.hair.webp').convert('RGBA'))[..., 3]; sa = np.array(Image.open(A + n + '.skin.webp').convert('RGBA'))[..., 3]
        hm = ha > 128; sm = sa > 128; H, W = a.shape; rows = np.arange(H)[:, None]; msg = []
        if st == 'buzz':
            pk = a & ~hm & ((h >= 325) | (h <= 8)) & (s > 0.22) & (v > 0.6) & (rows < e['fy'] * H)
            near = ndi.binary_dilation(hm, iterations=10); lab, k = ndi.label(pk | hm)
            keep = np.isin(lab, np.unique(lab[hm])) & pk     # connected to real hair
            lab2, k2 = ndi.label(pk); add = keep.copy()
            for i in range(1, k2 + 1):
                m = lab2 == i
                if m.sum() > 40 and (m & near).any(): add |= m
            add = ndi.binary_closing(add | hm, iterations=2) & a & ~sm & (rows < e['fy'] * H)
            new = add & ~hm
            if new.sum() > 30: save(add | hm, ha, A + n + '.hair.webp'); msg.append(f'hair +{int(new.sum())}')
        sh, ss, sv = [float(np.median(x[sm])) for x in (h, s, v)]
        c = a & ~sm & ~hm & (np.abs(h - sh) < 9) & (np.abs(s - ss) < 0.14) & (v > sv - 0.12)
        lab, k = ndi.label(c); near = ndi.binary_dilation(sm, iterations=3); add = np.zeros_like(sm)
        for i in range(1, k + 1):
            m = lab == i; sz = int(m.sum())
            if 20 <= sz <= 700 and (m & near).sum() >= 0.25 * np.sqrt(sz) * 4 * 0.25: add |= m
        if add.sum() > 30 and job != 'rogue': save(add | sm, sa, A + n + '.skin.webp'); msg.append(f'skin +{int(add.sum())}')
        if msg: print(n, ' '.join(msg))
