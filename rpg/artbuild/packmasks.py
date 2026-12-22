"""One mask file per painted hero instead of two (the preview may hold 512 files at most).
<name>.mask.webp is twice the width of the picture: left half = hair mask, right half = skin mask (white, shape in the alpha channel).
usage: packmasks.py pack <art folder>     (joins <name>.hair.webp + <name>.skin.webp, then deletes the two)
       packmasks.py unpack <art folder> <out folder>   (writes the two files again, for the mask repair scripts)"""
import sys, os, glob
from PIL import Image
mode, D = sys.argv[1], sys.argv[2].rstrip('/') + '/'
if mode == 'pack':
    n = 0
    for hp in sorted(glob.glob(D + '*.hair.webp')):
        name = hp[:-len('.hair.webp')]; sp = name + '.skin.webp'
        ha = Image.open(hp).convert('RGBA').split()[3]; sa = Image.open(sp).convert('RGBA').split()[3]
        assert ha.size == sa.size, name
        a = Image.new('L', (ha.width * 2, ha.height)); a.paste(ha, (0, 0)); a.paste(sa, (ha.width, 0))
        Image.merge('RGBA', [Image.new('L', a.size, 255)] * 3 + [a]).save(name + '.mask.webp', quality=84, method=5)
        os.remove(hp); os.remove(sp); n += 1
    print('packed', n)
else:
    O = sys.argv[3].rstrip('/') + '/'; os.makedirs(O, exist_ok=True); n = 0
    for mp in sorted(glob.glob(D + '*.mask.webp')):
        name = os.path.basename(mp)[:-len('.mask.webp')]; a = Image.open(mp).convert('RGBA').split()[3]; w = a.width // 2
        for tag, box in (('hair', (0, 0, w, a.height)), ('skin', (w, 0, 2 * w, a.height))):
            m = a.crop(box); Image.merge('RGBA', [Image.new('L', m.size, 255)] * 3 + [m]).save(O + name + '.' + tag + '.webp', quality=84, method=5)
        n += 1
    print('unpacked', n)
