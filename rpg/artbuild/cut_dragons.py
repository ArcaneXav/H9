"""Cut two figures from a flat magenta (or green) background, cleanly.
usage: cut_dragons.py <source.png> <left name> <right name> <out dir> [--green] [--depink]\n--depink: the dragon has none of the key colour, so any left on it is turned to the colour beside it in hue
Writes <out>/<name>-full.png (full size, RGBA). Background share per pixel comes from the key colour's own
excess (magenta: min(R,B) - G; green: G - max(R,B)); alpha and an un-mixed colour follow from it.
Only pixels near true background (a real patch of the key colour) can become see-through, so purple or
pink shading inside a dragon stays solid."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi
src, n1, n2, out = sys.argv[1:5]; green = '--green' in sys.argv
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
border = np.concatenate([im[:40].reshape(-1, 3), im[-40:].reshape(-1, 3), im[:, :40].reshape(-1, 3), im[:, -40:].reshape(-1, 3)])
BG = np.median(border, 0); R, G, B = im[..., 0], im[..., 1], im[..., 2]
if green: m = G - np.maximum(R, B); mbg = BG[1] - max(BG[0], BG[2])
else: m = np.minimum(R, B) - G; mbg = min(BG[0], BG[2]) - BG[1]
print('background', BG.round(), 'evenness', border.std(0).round(1), 'key strength', round(float(mbg)))
t = np.clip(m / mbg, 0, 1); lo, hi = .12, .86
a = 1 - np.clip((t - lo) / (hi - lo), 0, 1)
# true background: patches that are almost pure key colour AND close to the background colour itself
near = (np.abs(im - BG).max(-1) < 60) & (t > .8)
lab0, n0 = ndi.label(near); sz = ndi.sum(near, lab0, range(1, n0 + 1)); big = np.isin(lab0, np.where(sz >= 150)[0] + 1)
zone = ndi.binary_dilation(big, iterations=7)
# a small patch of key colour that sits right at the outline is background too (a nick in a wing edge)
edge = np.isin(lab0, np.unique(lab0[zone & near & ~big])) & near
big = big | edge; zone = ndi.binary_dilation(big, iterations=7)
a = np.where(zone, a, 1.0)
# tiny specks of background colour inside a figure (too small to be a real gap): paint them with the colour next to them
speck = ndi.binary_dilation(near & ~big, iterations=2) & ~zone
if speck.any():
    idx = ndi.distance_transform_edt(speck, return_distances=False, return_indices=True); im[speck] = im[idx[0][speck], idx[1][speck]]
print('specks painted over', int(speck.sum()), 'px')
solid = a > .5; lab, n = ndi.label(solid); sizes = ndi.sum(solid, lab, range(1, n + 1)); keep = list(np.argsort(sizes)[-2:] + 1)
keep.sort(key=lambda k: ndi.center_of_mass(lab == k)[1])
aa = np.clip(a, 1e-3, 1)[..., None]; C = np.clip((im - (1 - aa) * BG) / aa, 0, 255)
soft = a < .98
if green: cast = np.clip(C[..., 1] - np.maximum(C[..., 0], C[..., 2]), 0, None) * soft; C[..., 1] -= cast
else: cast = np.clip(np.minimum(C[..., 0], C[..., 2]) - C[..., 1], 0, None) * soft; C[..., 2] -= cast
if '--depink' in sys.argv:   # the painter sometimes leaves pink parts on a dragon that has no pink: turn them to the body's red/brown
    if green: ex = np.clip(C[..., 1] - np.maximum(C[..., 0], C[..., 2]), 0, None); w = np.clip((ex - 12) / 20, 0, 1); C[..., 1] -= ex * w
    else: ex = np.clip(np.minimum(C[..., 0], C[..., 2]) - C[..., 1], 0, None); w = np.clip((ex - 12) / 20, 0, 1); C[..., 2] -= ex * w
    print('de-pinked px', int((w > .5).sum()))
for nm, k in zip([n1, n2], keep):
    own = ndi.binary_dilation(lab == k, iterations=8); al = np.where(own, a, 0)
    ys, xs = np.where(al > .03); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    rgba = np.dstack([C, al * 255]).astype(np.uint8)[y0:y1, x0:x1]
    Image.fromarray(rgba, 'RGBA').save(f'{out}/{nm}-full.png'); print(nm, (x1 - x0, y1 - y0), 'solid share', round(float((al > .5).mean()), 3), 'touches edge', bool(x0 == 0 or y0 == 0 or x1 == im.shape[1] or y1 == im.shape[0]))
