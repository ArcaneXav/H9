"""Repair the hair and skin masks of the painted heroes and measure landmarks.
   in: folder with <name>.webp, .hair.webp, .skin.webp and paint-data.js ; out: folder with repaired masks + new paint-data.js
   Hair: any pink / magenta pixel next to the hair mask joins it (stops the pink edge under pale hair colours).
   Skin: any skin-coloured pixel next to the skin mask joins it (stops light patches under dark skin tones)."""
import sys, os, json, re, numpy as np
from PIL import Image
from scipy import ndimage as ndi
SRC, OUT = sys.argv[1], sys.argv[2]
js = open(SRC + '/paint-data.js').read()
head, body = js.split('Paint.setSprites(', 1); M = json.loads(body.rsplit(')', 1)[0])
def hsv(rgb):
    r, g, b = [rgb[..., i].astype(np.float32) for i in range(3)]
    mx = np.maximum(np.maximum(r, g), b); mn = np.minimum(np.minimum(r, g), b); d = mx - mn + 1e-6
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return h, (mx - mn) / (mx + 1e-6), mx / 255
rep = {}
for name in sorted(M):
    job = name.split('_')[0]
    base = np.array(Image.open(f'{SRC}/art/{name}.webp').convert('RGBA')); a = base[..., 3] > 40
    hm = np.array(Image.open(f'{SRC}/art/{name}.hair.webp').convert('RGBA'))[..., 3].astype(np.float32)
    sm = np.array(Image.open(f'{SRC}/art/{name}.skin.webp').convert('RGBA'))[..., 3].astype(np.float32)
    h, s, v = hsv(base[..., :3])
    # ---- hair: pink family next to the mask
    lo = 300 if job == 'mage' else 288
    pink = a & (((h >= lo) & (h <= 352) & (s > 0.10)) | (((h > 352) | (h < 8)) & (s > 0.08) & (s < 0.45) & (v > 0.66)))
    hair0 = hm > 60
    if job == 'mage':                                  # robe purple that the old mask caught by mistake leaves the mask
        robe = (h > 240) & (h < 299) & (s > 0.2) & (v > 0.2); hair0 &= ~robe; hm = np.where(robe, 0, hm)
    near = ndi.binary_dilation(hair0, iterations=6 if job == 'mage' else 26)
    lab, n = ndi.label(pink & near | hair0)
    keep = np.zeros(n + 1, bool); keep[np.unique(lab[hair0])] = True; keep[0] = False
    grow = keep[lab] & ~hair0
    # a hard edge inside the picture, a soft one only at the picture's own outline
    hair = hair0 | grow
    hair = ndi.binary_closing(hair, iterations=2) & a
    edge = ndi.binary_dilation(hair, iterations=2) & a & pink
    hair |= edge
    hm2 = np.maximum(hm, hair * 255.0)
    # ---- skin: skin colours next to the mask, never hair
    sk = np.array(M[name]['sk'], np.float32)
    rgb = base[..., :3].astype(np.float32)
    lum = rgb.sum(-1) + 1e-6; chroma = rgb / lum[..., None]; skc = sk / sk.sum()
    cd = np.abs(chroma - skc).sum(-1)
    skinlike = a & ~hair & (cd < 0.060) & (v > 0.45) & (h > 4) & (h < 42) & (s > 0.10)
    skin0 = sm > 60
    nearS = ndi.binary_dilation(skin0, iterations=9)
    lab, n = ndi.label((skinlike & nearS) | skin0)
    keep = np.zeros(n + 1, bool); keep[np.unique(lab[skin0])] = True; keep[0] = False
    skin = keep[lab]
    # light specks left inside the face (between strands, under the fringe): fill small holes
    filled = ndi.binary_fill_holes(skin); holes = filled & ~skin & a & ~hair
    hl, hn = ndi.label(holes); sizes = ndi.sum(holes, hl, range(1, hn + 1)) if hn else []
    small = np.zeros(hn + 1, bool); small[1:] = np.array(sizes) < 60
    light = small[hl] & (v > 0.75) & (s < 0.35)       # eye whites stay: they are bigger or kept by size; only tiny light specks
    skin = skin | light & False                        # (kept off: eyes must not be tinted)
    if job == 'rogue':                                 # hands: tight colour match anywhere in the lower half
        hands = a & ~hair & (cd < 0.055) & (s > 0.21) & (v > 0.55) & (h > 6) & (h < 34)
        hands[: int(base.shape[0] * 0.5)] = False
        hl2, hn2 = ndi.label(hands); sz = ndi.sum(hands, hl2, range(1, hn2 + 1)) if hn2 else []
        ok = np.zeros(hn2 + 1, bool); ok[1:] = (np.array(sz) > 60) & (np.array(sz) < 2500); skin |= ok[hl2]
    sm2 = np.maximum(sm, ndi.gaussian_filter(skin * 255.0, 0.6) * (skin | skin0))
    hm2 = np.where(hair, np.maximum(hm2, 255.0), hm2); sm2 = np.where(hair & ~skin0, 0, sm2)
    for tag, m in (('hair', hm2), ('skin', sm2)):
        mm = Image.fromarray(np.clip(m, 0, 255).astype(np.uint8)); size = mm.size
        Image.merge('RGBA', [Image.new('L', size, 255)] * 3 + [mm]).save(f'{OUT}/art/{name}.{tag}.webp', quality=82, method=5)
    Image.open(f'{SRC}/art/{name}.webp').save(f'{OUT}/art/{name}.webp', quality=86, method=5) if False else None
    # ---- landmarks: face (largest skin blob in the upper 60%), feet (lowest solid row under the body)
    H, W = a.shape
    top = skin.copy(); top[int(H * 0.6):] = False
    fl, fn = ndi.label(top); 
    if fn:
        szs = ndi.sum(top, fl, range(1, fn + 1)); k = int(np.argmax(szs)) + 1; ys, xs = np.where(fl == k)
        fx, fy, f0, f1 = xs.mean() / W, ys.mean() / H, ys.min() / H, ys.max() / H
    else: fx, fy, f0, f1 = 0.5, 0.25, 0.15, 0.35
    bc = M[name].get('bc', 0.5); x0, x1 = int(W * (bc - 0.16)), int(W * (bc + 0.16))
    cols = a[:, max(0, x0):x1].sum(1); rows = np.where(cols > 4)[0]; ft = (rows.max() + 1) / H if len(rows) else 1.0
    M[name].update(fx=round(float(fx), 3), fy=round(float(fy), 3), f0=round(float(f0), 3), f1=round(float(f1), 3), ft=round(float(ft), 3))
    rep[name] = (int(grow.sum() + edge.sum()), int((skin & ~skin0).sum()))
L = sorted(m['ft'] - m['fy'] for m in M.values()); ref = L[len(L) // 2]
for m in M.values(): m['hk'] = round(ref / (m['ft'] - m['fy']), 3)
open(OUT + '/paint-data.js', 'w').write(head.replace('proc2.py', 'proc2.py, then fixmasks.py') + 'Paint.setSprites(' + json.dumps(M, separators=(',', ':'), sort_keys=True) + ');\n')
hk = [m['hk'] for m in M.values()]; print('ref body', round(ref, 3), 'hk', min(hk), max(hk))
for k in ['knight_f_short', 'mage_m_short', 'rogue_m_short', 'bard_m_long', 'crusader_f_short', 'ranger_f_short']: print(k, rep[k], {q: M[k][q] for q in ('fx', 'fy', 'f0', 'f1', 'ft', 'hk')})
