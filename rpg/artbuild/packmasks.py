"""One file per painted hero (the preview may hold 512 files at most, and fewer files load faster).
<name>.webp is three times the width of the figure: left third = the picture, middle = hair mask, right = skin mask
(masks are white with the shape in the alpha channel).
usage: packmasks.py pack <folder with name.webp + name.hair.webp + name.skin.webp> <art folder>   (writes the packed name.webp)
       packmasks.py unpack <art folder> <out folder> [name-prefix]   (writes the three files again, for the mask repair scripts)"""
import sys, os, glob
from PIL import Image
mode, D, O = sys.argv[1], sys.argv[2].rstrip('/') + '/', sys.argv[3].rstrip('/') + '/'
os.makedirs(O, exist_ok=True)
if mode == 'pack':
    n = 0
    for hp in sorted(glob.glob(D + '*.hair.webp')):
        name = os.path.basename(hp)[:-len('.hair.webp')]
        b = Image.open(D + name + '.webp').convert('RGBA'); w, h = b.size
        out = Image.new('RGBA', (3 * w, h), (255, 255, 255, 0)); out.paste(b, (0, 0))
        for i, tag in ((1, 'hair'), (2, 'skin')):
            a = Image.open(D + name + '.' + tag + '.webp').convert('RGBA').split()[3]; assert a.size == (w, h), name
            out.paste(Image.merge('RGBA', [Image.new('L', (w, h), 255)] * 3 + [a]), (i * w, 0))
        out.save(O + name + '.webp', quality=90, method=5, exact=True); n += 1
    print('packed', n)
else:
    pre = sys.argv[4] if len(sys.argv) > 4 else ''; n = 0
    for p in sorted(glob.glob(D + pre + '*.webp')):
        name = os.path.basename(p)[:-len('.webp')]
        if name.startswith(('npc-', 'town-')) or '.' in name: continue
        im = Image.open(p).convert('RGBA'); w = im.width // 3
        im.crop((0, 0, w, im.height)).save(O + name + '.webp', quality=92, method=5)
        for i, tag in ((1, 'hair'), (2, 'skin')): im.crop((i * w, 0, (i + 1) * w, im.height)).save(O + name + '.' + tag + '.webp', quality=90, method=5)
        n += 1
    print('unpacked', n)
