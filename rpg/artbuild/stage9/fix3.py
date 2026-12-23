"""Stage 9 free fix 3: hands, toes and other small bare-skin islands join the skin mask (they stayed light under dark skin tones).
An island counts when its colour is the face colour, it is small, and it is not part of a bigger cream-coloured cloth area.
Also: priest buzz cut stubble on the temple."""
import sys, json, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
D = '/mnt/project-files/h9-rpg-town/'; A = D + 'art/'
js = open(D + 'paint-data.js').read(); M = json.loads(js.split('Paint.setSprites(', 1)[1].rsplit(')', 1)[0])
TEN = ['buzz', 'messy', 'sweep', 'spikeup', 'curly', 'slick', 'wild', 'shaggy', 'tail', 'bowl']
JOBS = sys.argv[1:] or ['novice', 'knight', 'mage', 'priest', 'crusader', 'ranger', 'rogue', 'monk', 'bard']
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
        hm = ha > 128; sm = sa > 128; H, W = a.shape; rows = np.arange(H)[:, None]; out = []
        sh, ss, sv = [float(np.median(x[sm])) for x in (h, s, v)]
        core = a & ~hm & (np.abs(h - sh) < 8) & (np.abs(s - ss) < 0.13) & (v > sv - 0.12) & (rows > e['f1'] * H)
        core = ndi.binary_opening(core)
        loose = a & ~hm & (h > 12) & (h < 48) & (s > 0.07) & (s < 0.62) & (v > 0.68)
        ll, lk = ndi.label(loose); lsz = ndi.sum(loose, ll, range(1, lk + 1)) if lk else []
        lab, k = ndi.label(core & ~sm); add = np.zeros_like(sm)
        for i in range(1, k + 1):
            m = lab == i; sz = int(m.sum())
            if sz < 90 or sz > 1600: continue
            ids = np.unique(ll[m]); ids = ids[ids > 0]; big = max(lsz[j - 1] for j in ids) if len(ids) else sz
            ys, xs = np.where(m)
            ok = big <= 2.6 * sz + 250
            out.append(f"{'+' if ok else 'x'}{sz}@{xs.mean() / W:.2f},{ys.mean() / H:.2f}(cloth {int(big)})")
            if ok: add |= ndi.binary_dilation(m, iterations=2) & loose
        if add.sum() > 0: save(add | sm, sa, A + n + '.skin.webp')
        if n == 'priest_m_buzz':
            pk = a & ~hm & ~sm & ((h >= 325) | (h <= 8)) & (s > 0.2) & (v > 0.5) & (rows < 0.32 * H)
            pk = pk & ndi.binary_dilation(hm, iterations=40); l2, k2 = ndi.label(pk); addh = np.zeros_like(hm)
            for i in range(1, k2 + 1):
                m = l2 == i
                if m.sum() > 60: addh |= m; ys, xs = np.where(m); out.append(f'hair+{int(m.sum())}@{xs.mean() / W:.2f},{ys.mean() / H:.2f}')
            save(ndi.binary_closing(addh | hm, iterations=2) & a & ~sm, ha, A + n + '.hair.webp')
        if out: print(n, ' '.join(out))
