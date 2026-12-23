const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const { spawn } = require('child_process');
const srv = spawn('python3', ['-m', 'http.server', '8776', '--bind', '127.0.0.1', '--directory', process.env.TOWN_DIR || '/mnt/project-files/h9-rpg-town/'], { stdio: 'ignore' }); process.on('exit', () => srv.kill());
const NAMES = ['Mina', 'Jun-ho', 'Bartholomew', 'Seo-yeon', 'Li', 'Maximilian', 'Ha-eun', 'Jo', 'Dong-hyun', 'Yuna', 'Alexander', 'Soo', 'Guest A', 'Guest B'];
const JOBS = ['knight', 'mage', 'ranger', 'priest', 'monk', 'rogue', 'bard', 'crusader', null, 'priest', 'mage', 'knight', 'bard', 'monk'];
const HAIR = ['twintails', 'ponytail', 'long', 'twintails', 'short', 'spiky', 'bob', 'long', 'ponytail', 'ponytail', 'twintails', 'bob', 'long', 'twintails'];
(async () => { await new Promise(r => setTimeout(r, 1200));
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const n of [14, 8, 3]) { const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); await require('./nowx')(p);
    await p.goto('http://127.0.0.1:8776/index.html'); await p.click('[data-act=demo]');
    await p.evaluate(({ n, NAMES, JOBS, HAIR }) => { const c = window.__game.cur(), base = JSON.stringify(c.heroes[0]); c.heroes = NAMES.slice(0, n).map((nm, i) => Object.assign(JSON.parse(base), { id: 'h' + i, name: nm, cls: JOBS[i], gender: i % 2 ? 'm' : 'f', hair: HAIR[i], hairColor: window.Art.HAIR_COLORS[(i * 3) % window.Art.HAIR_COLORS.length][0], skin: window.Art.SKINS[i % window.Art.SKINS.length][0], team: i % 3 })); c.teams = n > 3 ? 3 : 1; window.Game.save(); window.Game.render(); }, { n, NAMES, JOBS, HAIR });
    await p.click('#top [data-k=map]'); await p.click('.place[data-act=dungeon]'); await p.click('[data-act=dunStart]');
    await p.waitForFunction(() => { const c = [...document.querySelectorAll('.dun canvas.paint')]; return c.length && c.every(x => x.getAttribute('data-done')); }); await p.waitForTimeout(300);
    const ok = await p.evaluate(() => { const m = document.querySelector('.modal').getBoundingClientRect(); const bad = [...document.querySelectorAll('.dun .bh, .dun .cmds button')].filter(e => { const r = e.getBoundingClientRect(); return r.bottom > m.bottom + 1 || r.top < m.top - 1 || r.right > m.right + 1 || r.left < m.left - 1; }).length; return { bad, cmds: document.querySelectorAll('.dun .cmds button').length }; });
    if (ok.bad || ok.cmds !== 4) { console.error('FAILED: dungeon with ' + n + ' students: ' + ok.bad + ' things are cut off'); process.exit(1); } await p.screenshot({ path: (process.env.SHOTS || '/tmp/town/shots5/') + 'dun' + n + '.png' });
    if (n === 14) { await p.evaluate(() => window.Game.closeModal && 0); }
    await p.close(); }
  console.log('ALL DUNGEON FIT CHECKS PASSED'); await b.close(); process.exit(0); })();
