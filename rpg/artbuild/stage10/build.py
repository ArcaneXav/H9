"""Stage 10: cut the 2x5 sheets of girls' hairstyles, build masks, write /tmp/h10/out (sprites, masks, entries.json).
usage: build.py job [job ...]"""
import sys, os, json, subprocess, shutil
from PIL import Image
SHEETS = '/mnt/project-files/h9-rpg-town-preview/proofs-hnk-5/'
AB = '/home/user/h9/rpg/artbuild/'
MF = '/tmp/town/artpipe/manifest2.json'
TOP = 'longst,bobcut,twin,hipony,braids'; BOT = 'pixie,wavy,buns,sidebraid,hime'
OPT = {'mage': ['hair_join=40', 'hair_grow=5'], 'rogue': ['skin_near=40', 'skin_rows=0.62'], 'ranger': ['skin_near=40'],
       'monk': ['skin_rows=0.6'], 'novice': ['skin_grow=3']}
os.makedirs('/tmp/art/work', exist_ok=True)
for job in sys.argv[1:]:
    src = f'/tmp/h10/src_{job}'; out = f'/tmp/h10/out_{job}'
    for d in (src, out): shutil.rmtree(d, ignore_errors=True); os.makedirs(d + '/art')
    im = Image.open(f'{SHEETS}{job}_f10.png').convert('RGB'); W, H = im.size
    im.crop((0, 0, W, H // 2)).save(f'/tmp/h10/{job}_top.png'); im.crop((0, H // 2, W, H)).save(f'/tmp/h10/{job}_bot.png')
    for half, styles in (('top', TOP), ('bot', BOT)):
        r = subprocess.run(['python3', AB + 'proc2.py', f'/tmp/h10/{job}_{half}.png', f'{job}_f', styles, f'out={src}/art/'] + OPT.get(job, []),
                           capture_output=True, text=True)
        print(r.stdout.strip());
        if r.returncode: print(r.stderr); sys.exit(1)
        shutil.copy(f'/tmp/art/work/chk_{job}_f.jpg', f'/tmp/h10/chk_{job}_{half}.jpg')
    M = json.load(open(MF)); names = [f'{job}_f_{s}' for s in (TOP + ',' + BOT).split(',')]
    open(src + '/paint-data.js', 'w').write('/* made by the art build (rpg/artbuild/proc2.py) */\nPaint.setSprites(' + json.dumps({n: M[n] for n in names}) + ');\n')
    r = subprocess.run(['python3', AB + 'fixmasks.py', src, out], capture_output=True, text=True)
    print(r.stdout.strip().split('\n')[0] if r.stdout.strip() else '', '| fixmasks exit', r.returncode, '(a KeyError in its last debug line is expected)' if 'KeyError' in r.stderr else r.stderr[-300:])
    js = open(out + '/paint-data.js').read(); E = json.loads(js.split('Paint.setSprites(', 1)[1].rsplit(')', 1)[0])
    assert sorted(E) == sorted(names), E.keys()
    for n in names:
        shutil.copy(f'{src}/art/{n}.webp', f'{out}/art/{n}.webp')
        for t in ('hair', 'skin'): assert os.path.exists(f'{out}/art/{n}.{t}.webp'), (n, t)
    json.dump(E, open(out + '/entries.json', 'w'))
    print(job, 'done', len(E))
