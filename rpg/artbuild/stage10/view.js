// every new girls' figure (9 jobs x 10 styles) in the real town row: mixed colours, then dark skin with black / silver hair
const { chromium } = require('playwright'); const { spawn } = require('child_process');
const srv = spawn('python3', ['-m', 'http.server', '8796', '--bind', '127.0.0.1', '--directory', process.env.TOWN_DIR || '/mnt/project-files/h9-rpg-town/'], { stdio: 'ignore' }); process.on('exit', () => srv.kill());
const TEN = (process.env.TEN || 'longst,bobcut,twin,hipony,braids,pixie,wavy,buns,sidebraid,hime').split(','), G = process.env.G || 'f';
const JOBS = (process.env.JOBS || 'novice,knight,mage,priest,crusader,ranger,rogue,monk,bard').split(',');
(async () => { await new Promise(r => setTimeout(r, 1200));
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://127.0.0.1:8796/index.html'); await p.click('[data-act=demo]'); await p.waitForSelector('#party .card');
  const cols = await p.evaluate(() => [window.Art.HAIR_COLORS.map(x => x[0]), window.Art.SKINS.map(x => x[0])]); console.log(JSON.stringify(cols));
  for (const job of JOBS) for (const mode of ['mix', 'deep']) {
    await p.evaluate(([job, TEN, cols, mode, G]) => { const c = window.__game.cur(); while (c.heroes.length > 10) c.heroes.pop(); while (c.heroes.length < 10) c.heroes.push(Object.assign(JSON.parse(JSON.stringify(c.heroes[0])), { id: 'x' + c.heroes.length }));
      c.heroes.forEach((h, i) => Object.assign(h, { gender: G, cls: job === 'novice' ? '' : job, hair: TEN[i % 10], name: ({ longst: 'Long straight', bobcut: 'Bob cut', twin: 'Twin tails', hipony: 'High ponytail', braids: 'Two braids', pixie: 'Pixie cut', wavy: 'Long wavy', buns: 'Twin buns', sidebraid: 'Side braid', hime: 'Princess cut' })[TEN[i % 10]] || TEN[i % 10], hairColor: mode === 'mix' ? cols[0][(i * 3) % cols[0].length] : (i % 2 ? 'silver' : 'black'), skin: mode === 'mix' ? cols[1][i % cols[1].length] : 'deep' }));
      window.Game.save(); window.Game.render(); }, [job, TEN, cols, mode, G]);
    await p.waitForTimeout(1300); await p.mouse.move(700, 5);
    const pk = await p.evaluate(() => [...document.querySelectorAll('#party .card canvas.paint')].map(c => (c.getAttribute('data-pk') || '').split('|')[0]));
    if (mode === 'mix') console.log(job, pk.join(' '));
    await p.screenshot({ path: `/tmp/h10/view/${mode}_${job}.png`, clip: { x: 0, y: 330, width: 1366, height: 438 } });
  }
  await b.close(); process.exit(0); })().catch(e => { console.error('FAILED', e.message.slice(0, 400)); process.exit(1); });
