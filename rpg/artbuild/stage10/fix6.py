"""Girls' colour masks, free repairs after proc2 + fixmasks. usage: fix6.py job [job ...]
(works on /tmp/h10/out_<job>/art, always starting again from the copy in art_before6)
 1. Face: the skin mask missed the blush and the soft shading round the eyes, so dark skin came out patchy. Grow it over
    skin-coloured pixels (warm and light: r > g > b) that touch the face, from the top of the head down to the chin only
    (the chin is where the face narrows to the neck), never into the hair mask. The old and new parts are closed into one
    shape so no seam shows.
 2. Bits of the skin mask that sit apart from the face at forehead height or higher are hair highlights: they go to the hair mask.
 3. Rogue and ranger: bare hands and arms the skin mask missed (clearly pinker than the cream sleeves or the wood) join it;
    the rogue's cream sleeves leave it.
 4. Hair still in the painter's magenta outside the hair mask joins it. 5. Mage: the widened hair mask gives back skin-coloured face
    and (6) the purple hat and robe."""
import sys, os, json, shutil, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
def save(p, a): Image.merge('RGBA', [Image.new('L', a.shape[::-1], 255)] * 3 + [Image.fromarray(a.astype(np.uint8))]).save(p, lossless=True)
def soft(m): return np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6)))
for job in sys.argv[1:]:
    D = f'/tmp/h10/out_{job}/art/'; B = f'/tmp/h10/out_{job}/art_before6/'
    if not os.path.isdir(B): shutil.copytree(D, B)
    E = json.load(open(f'/tmp/h10/out_{job}/entries.json')); rep = []
    for n, e in E.items():
        im = np.asarray(Image.open(B + n + '.webp').convert('RGBA')).astype(np.int16); r, g, b, a = (im[..., i] for i in range(4))
        sk = np.asarray(Image.open(B + n + '.skin.webp').convert('RGBA'))[..., 3].copy(); hr = np.asarray(Image.open(B + n + '.hair.webp').convert('RGBA'))[..., 3].copy()
        H, W = sk.shape; lum = (r * 3 + g * 6 + b) // 10; s = sk > 128
        # the face blob and the chin row
        y0 = int(e['f0'] * H); wd = s.sum(1); seg = wd[y0:y0 + int(0.25 * H)]; ym = y0 + int(np.argmax(seg)); chin = ym
        while chin < H - 1 and wd[chin] > 0.45 * wd[ym]: chin += 1
        head = s.copy(); head[chin:] = False; lab, k = ndi.label(head)
        if not k: rep.append('no face'); continue
        sz = ndi.sum(head, lab, range(1, k + 1)); face = lab == (1 + int(np.argmax(sz))); fr = np.where(face.any(1))[0]; top = fr.min(); moved = 0
        for i in range(1, k + 1):                                    # 2. islands at forehead height or higher -> hair
            if i == 1 + int(np.argmax(sz)): continue
            m = lab == i; cy = np.where(m.any(1))[0].mean()
            if cy < top + 0.25 * (chin - top) and sz[i - 1] >= 6:
                mm = ndi.binary_dilation(m, iterations=2) & (np.asarray(sk) > 0); hr = np.maximum(hr, np.where(mm, sk, 0)); sk[mm] = 0; moved += int(m.sum())
        # 1. grow the face
        cand = (a > 200) & (r > g + 8) & (g > b + 3) & (r - b > 20) & (r - b < 115) & (lum > 150) & (hr < 60); cap = int(min(e['f1'] * H + 0.01 * H, chin + 0.035 * H)); cand[cap:] = False   # a little below the chin: the neck, not the collar
        lab2, k2 = ndi.label(cand | face); ids = np.unique(lab2[face]); grown = np.isin(lab2, ids[ids > 0])
        whole = ndi.binary_closing(grown, iterations=3) & (hr < 60) & (a > 128); whole[cap:] = False
        sk = np.maximum(sk, np.where(hr > 60, 0, soft(whole))); added = int((whole & ~s).sum()); hands = 0
        if job in ('rogue', 'ranger'):                               # 3. bare hands and arms
            c2 = (a > 200) & (((r - g > 30) & (g - b > 8) & (g - b < 32) & (lum > 160) & (r - b < 115)) | ((r - g > 14) & (g - b > 1) & (g - b < 17) & (lum > 185) & (r - b < 80))) & (hr < 60) & (sk < 128); c2[:cap] = False   # tanned arms, or pale pink hands (the cream sleeves are yellower)
            c2 = ndi.binary_opening(c2, iterations=1); lab3, k3 = ndi.label(c2); s3 = ndi.sum(c2, lab3, range(1, k3 + 1))
            keep = np.isin(lab3, 1 + np.where(s3 >= 40)[0]); keep = ndi.binary_dilation(keep, iterations=1) & (a > 128) & (hr < 60)
            sk = np.maximum(sk, soft(keep)); hands = int(keep.sum())
        if job == 'ranger':                                          # pale highlights on the bare arms that touch the skin already found
            c3 = (a > 200) & (lum > 170) & (r > g + 5) & (g > b) & (g - b < 35) & (r - b < 110) & (hr < 60); c3[:cap] = False; base = (sk > 128); base[:cap] = False
            lab4, k4 = ndi.label(c3 | base); ids4 = np.unique(lab4[base]); arm = np.isin(lab4, ids4[ids4 > 0]) & ~base
            sk = np.maximum(sk, soft(ndi.binary_closing(arm | base, iterations=2) & (a > 128) & (hr < 60) & ~np.pad(np.zeros((H - cap, W), bool), ((cap, 0), (0, 0)), constant_values=True))); hands += int(arm.sum())
        if job == 'rogue':                                           # the cream sleeves are not skin (skin is clearly pinker)
            off = (r - g < 28); off[:cap] = False; off = ndi.binary_dilation(off & (sk > 0), iterations=1) & off | (off & (sk > 0)); hands -= int((off & (sk > 128)).sum()); sk[off] = 0
            s5 = sk > 128; s5[:cap] = False; lab5, k5 = ndi.label(s5); z5 = ndi.sum(s5, lab5, range(1, k5 + 1)); small = np.isin(lab5, 1 + np.where(z5 < 30)[0]); sk[ndi.binary_dilation(small, iterations=1) & ~np.isin(lab5, 1 + np.where(z5 >= 30)[0])] = 0
        # 4. hair left in the painter's magenta outside the hair mask (braid ends and the like) joins the hair mask
        mg = (a > 200) & (r > 150) & (b > g + 25) & (r > b + 20) & (hr < 60) & (sk < 60); lab6, k6 = ndi.label(mg); z6 = ndi.sum(mg, lab6, range(1, k6 + 1))
        near = ndi.binary_dilation(hr > 128, iterations=4); ids6 = [i + 1 for i in range(k6) if z6[i] >= 12 and (near[lab6 == i + 1].any() or z6[i] >= 60)]
        if ids6: m6 = ndi.binary_dilation(np.isin(lab6, ids6), iterations=1) & (a > 128) & (sk < 60); hr = np.maximum(hr, soft(m6)); moved += int(m6.sum())
        if job == 'mage':                                            # 6. the widened mage hair mask must not cover the purple hat or robe (magenta hair is much redder than blue; the cloth is not)
            pur = (hr > 0) & (r - b < 28) & (a > 100); pur = ndi.binary_dilation(ndi.binary_opening(pur, iterations=1), iterations=1) & (r - b < 36); moved -= int((pur & (hr > 128)).sum()); hr[pur] = 0
        if job == 'mage':                                            # 5. the widened mage hair mask must not cover skin-coloured face
            back = (hr >= 60) & (r > g + 8) & (g > b + 3) & (r - b > 20) & (r - b < 115) & (lum > 150) & (a > 200); back[:top] = False; back[cap:] = False
            f2 = sk > 128; f2[cap:] = False; lab7, k7 = ndi.label(back | f2); ids7 = np.unique(lab7[f2]); back &= np.isin(lab7, ids7[ids7 > 0])
            back = ndi.binary_opening(back, iterations=1)
            if back.any(): bb = ndi.binary_dilation(back, iterations=1); hr[bb] = 0; sk = np.maximum(sk, soft(ndi.binary_closing(bb | f2, iterations=2) & (hr < 60))); added += int(back.sum())
        rep.append((added, moved, hands)); save(D + n + '.skin.webp', sk); save(D + n + '.hair.webp', hr)
    print(job, '(face added, moved to hair, hands):', rep)
