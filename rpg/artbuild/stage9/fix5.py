"""Stage 9 free fix 5 (after the checker's report): skin mask that spilled onto cream cloth (novice tunic, rogue shirt sleeves).
Colour cannot tell shaded cream cloth from skin, so this uses the pose, which is the same in all ten figures of a sheet:
 novice: below the collar no skin on the torso (only the bare arms and hands at the sides);
 rogue: below the neck skin only in the band of rows where the hands are.
Positions are measured in body units (feet-to-face length) so they hold for every hairstyle.
Works on unpacked masks: fix5.py <folder with name.skin.webp> ; rewrites name.skin.webp"""
import sys, json, numpy as np
from PIL import Image, ImageFilter
A = sys.argv[1].rstrip('/') + '/'; D = '/mnt/project-files/h9-rpg-town/'
M = json.loads(open(D + 'paint-data.js').read().split('Paint.setSprites(', 1)[1].rsplit(')', 1)[0])
TEN = ['buzz', 'messy', 'sweep', 'spikeup', 'curly', 'slick', 'wild', 'shaggy', 'tail', 'bowl']
def t_of(e, y): return (y - e['fy']) / (e['ft'] - e['fy'])       # body units from a fraction of the height
rb = M['rogue_m_bowl']; R0, R1 = t_of(rb, 0.655), t_of(rb, 0.76)   # rogue hands band, read off rogue_m_bowl
nb = M['novice_m_bowl']; NW = 0.128 / (nb['ft'] - nb['fy']); NC = t_of(nb, nb['f1'] + 0.075)   # novice torso half width, collar line
for job in ['novice', 'rogue']:
    for st in TEN:
        n = f'{job}_m_{st}'; e = M[n]; u = e['ft'] - e['fy']
        sa = np.array(Image.open(A + n + '.skin.webp').convert('RGBA'))[..., 3]; H, W = sa.shape
        t = ((np.arange(H)[:, None] + 0.5) / H - e['fy']) / u; xs = (np.arange(W)[None, :] + 0.5)
        if job == 'rogue': drop = (t > t_of(e, e['f1'] + 0.03)) & ((t < R0) | (t > R1)) & np.ones((1, W), bool)
        else: drop = (t > NC) & (np.abs(xs - e['bc'] * W) < NW * u * H) & np.ones((H, 1), bool)
        before = int((sa > 128).sum()); a = Image.fromarray(np.where(drop, 0, sa).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))
        Image.merge('RGBA', [Image.new('L', a.size, 255)] * 3 + [a]).save(A + n + '.skin.webp', quality=84, method=5)
        print(n, 'skin px', before, '->', int((np.asarray(a) > 128).sum()))
