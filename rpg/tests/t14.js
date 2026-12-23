// t14: Habit Nine Kingdoms stage 1. Opening screen, old saves, height presets, feet line, centred portraits, hairstyles by body.
// node t14.js [--plant-height | --plant-face | --plant-save]   (each plant must make this test fail)
const { chromium } = require('playwright'); const assert = require('assert'); const { spawn } = require('child_process');
const DIR = process.env.TOWN_DIR || '/mnt/project-files/h9-rpg-town/', SHOTS = process.env.SHOTS || '';
const plant = process.argv.find(a => a.startsWith('--plant')) || '';
const srv = spawn('python3', ['-m', 'http.server', '8791', '--bind', '127.0.0.1', '--directory', DIR], { stdio: 'ignore' }); process.on('exit', () => srv.kill());
const URL = 'http://127.0.0.1:8791/index.html';
const NAMES = ['Mina', 'Jun-ho', 'Bartholomew', 'Seo-yeon', 'Li', 'Maximilian', 'Ha-eun', 'Jo', 'Dong-hyun', 'Yuna', 'Alexander', 'Soo', 'Guest A', 'Guest B'];
const JOBS = ['mage', 'knight', 'ranger', 'priest', 'monk', 'rogue', 'bard', 'crusader', null, 'priest', 'mage', 'knight', 'bard', 'mage'];
const HT = [105, 95, 100, 105, 95, 100, 105, 95, 100, 105, 95, 105, 95, 105];
(async () => { await new Promise(r => setTimeout(r, 1200)); const errs = [];
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); await require('./nowx')(p); p.on('pageerror', e => errs.push(e.message));
  const drawn = async () => { await p.waitForFunction(() => [...document.querySelectorAll('canvas.paint')].every(x => x.getAttribute('data-done')), null, { timeout: 30000 }); await p.waitForTimeout(150); };
  // 1. first open, then the opening screen with Continue and Classes
  await p.goto(URL); assert.strictEqual(await p.title(), 'Habit Nine Kingdoms', 'page title');
  assert.ok((await p.textContent('.welcome')).includes('Habit Nine Kingdoms'), 'title on first open'); assert.strictEqual((await p.textContent('.brand')).trim(), 'Habit Nine Kingdoms', 'title in the top bar');
  await p.click('[data-act=demo]'); await drawn();
  assert.ok(/Day 1 · (Spring|Summer|Fall|Winter) · \w+ · \w+/.test(await p.textContent('#daypill')), 'day, season, time and weather name: ' + await p.textContent('#daypill')); assert.strictEqual(await p.locator('#daypill svg.wx').count(), 1, 'a weather picture in the day badge');
  const before = await p.evaluate(() => JSON.stringify(window.__game.cur().heroes.map(h => [h.id, h.name, h.cls, h.gender, h.hair, h.hairColor, h.skin, h.level, h.score])));
  // 2. an old save has no height: it must open at 100 with nothing else changed. A broken value also becomes 100.
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('h9rpg.v1')); const c = s.classes.DEMO; c.heroes.forEach(h => { delete h.height; }); c.heroes[1].height = 300; localStorage.setItem('h9rpg.v1', JSON.stringify(s)); });
  await p.reload();
  assert.strictEqual(await p.locator('.welcome.opening').count(), 1, 'opening screen after reload'); assert.strictEqual((await p.textContent('.welcome.opening h1')).trim(), 'Habit Nine Kingdoms');
  assert.strictEqual(await p.locator('.welcome.opening .crest svg').count(), 1, 'crest'); assert.strictEqual(await p.locator('.modal').count(), 0, 'no forced intro');
  await p.click('.welcome.opening [data-act=showClasses]'); assert.strictEqual(await p.locator('.tile[data-code=DEMO]').count(), 1, 'Classes shows the class list');
  await p.click('.brand'); await p.click('.welcome.opening [data-act=switchClass]'); await drawn();
  assert.strictEqual(await p.evaluate(() => JSON.stringify(window.__game.cur().heroes.map(h => [h.id, h.name, h.cls, h.gender, h.hair, h.hairColor, h.skin, h.level, h.score]))), before, 'old save: students unchanged');
  assert.deepStrictEqual(await p.evaluate(() => window.__game.cur().heroes.map(h => h.height)), Array(8).fill(plant === '--plant-save' ? 105 : 100), 'old save: everyone is at 100');
  // 3. mixed heights at 1, 8, 12 and 14 with guests
  const setN = n => p.evaluate(({ NAMES, JOBS, HT, n }) => { const c = window.__game.cur(), base = JSON.stringify(c.heroes[0]); c.heroes = NAMES.slice(0, n).map((nm, i) => Object.assign(JSON.parse(base), { id: 'h' + i, name: nm, cls: JOBS[i], gender: i % 2 ? 'm' : 'f', hair: 'long', height: HT[i], score: i, hurt: false, guest: i >= 12 })); c.teams = 1; window.Game.save(); window.Game.render(); }, { NAMES, JOBS, HT, n });
  const measure = () => p.evaluate(() => { const st = document.querySelector('#stage').getBoundingClientRect(); return { top: st.top, cards: [...document.querySelectorAll('#party .card')].map(card => { const cv = card.querySelector('canvas.paint'), r = cv.getBoundingClientRect(), m = window.Paint.meta(cv.getAttribute('data-pk').split('|')[0]), pl = card.querySelector('.plate').getBoundingClientRect(), sc = card.querySelector('.sc').getBoundingClientRect();
    return { name: card.querySelector('.nm').textContent, t: r.top, ar: r.width / r.height, nat: cv.width / cv.height, feet: r.top + m.ft * r.height, body: (m.ft - m.fy) * r.height, face: r.left + m.fx * r.width, plate: (pl.left + pl.right) / 2, pt: pl.top, st: sc.top, id: card.dataset.id }; }) }; });
  for (const n of [1, 8, 12, 14]) { await setN(n); await drawn(); await p.mouse.move(700, 4); await p.evaluate(() => document.body.classList.add('lowfx')); await p.waitForTimeout(250);
    if (plant === '--plant-height') await p.addStyleTag({ content: '.card .figure canvas.paint { height: calc(var(--fh) * var(--hk, 1)) !important; }' });
    const m = await measure(); if (process.env.DBG) console.log(JSON.stringify(m.cards.map(c => [c.name, +c.feet.toFixed(1), +c.t.toFixed(1), +c.body.toFixed(1)]))); assert.strictEqual(m.cards.length, n, n + ' on screen'); const std = m.cards.find((c, i) => HT[i] === 100) || null;
    m.cards.forEach((c, i) => { const c0 = m.cards[0];
      assert.ok(Math.abs(c.feet - c0.feet) < 1.5, `feet on one line at ${n}: ${c.name}`);
      assert.ok(Math.abs(c.pt - c0.pt) < 1 && Math.abs(c.st - c0.st) < 1, `name plates and scores on one line at ${n}: ${c.name}`);
      assert.ok(Math.abs(c.ar - c.nat) < 0.01, `no stretching at ${n}: ${c.name} ${c.ar.toFixed(3)} vs ${c.nat.toFixed(3)}`);
      assert.ok(c.t >= m.top - 0.5, `hat or weapon of ${c.name} is cut at the top at ${n}: ${c.t.toFixed(1)} < ${m.top.toFixed(1)}`);
      const want = c0.body / HT[0] * HT[i]; assert.ok(Math.abs(c.body - want) < 1.5, `height choice ${HT[i]} shows at ${n}: ${c.name} ${c.body.toFixed(1)} vs ${want.toFixed(1)}`); });
    if (SHOTS) { await p.evaluate(() => document.body.classList.remove('lowfx')); await p.screenshot({ path: SHOTS + 'h' + n + '.png' }); }
    console.log(n, 'students: feet line', m.cards[0].feet.toFixed(1), 'feet-to-face px', m.cards.map(c => Math.round(c.body)).join(' ')); }
  // 4. the choice stays through a job change, a level-up and a reload
  await setN(8); await p.evaluate(() => { const h = window.__game.cur().heroes[0]; h.cls = 'knight'; h.level = 6; window.Game.save(); window.Game.render(); });
  await p.reload(); await p.click('.welcome.opening [data-act=switchClass]'); await drawn();
  assert.deepStrictEqual(await p.evaluate(() => window.__game.cur().heroes.map(h => h.height)), HT.slice(0, 8), 'heights kept after job change, level-up and reload');
  assert.strictEqual(await p.evaluate(() => document.querySelector('#party .card').style.getPropertyValue('--hp')), '1.05', 'first student still drawn taller');
  // 5. editor: Height buttons, hairstyles of the chosen body only, saving keeps the rest
  await p.click('#party .card >> nth=1'); await p.click('#dock [data-act=heroMore]'); await p.click('.modal [data-act=editHero]'); await drawn();
  assert.deepStrictEqual(await p.locator('#edHeight .btn').allTextContents(), ['Shorter', 'Standard', 'Taller']); assert.strictEqual((await p.textContent('#edHeight .btn.on')).trim(), 'Shorter', 'editor shows the saved height (95)');
  const hairs = await p.locator('#edHair .btn').count(); assert.ok(hairs >= 6, 'hairstyles offered: ' + hairs);
  await p.click('#edHeight .btn >> nth=2'); await p.click('.modal [data-act=saveEditor], .modal .btn.primary');
  const h1 = await p.evaluate(() => { const h = window.__game.cur().heroes[1]; return [h.height, h.cls, h.hair, h.name]; }); assert.deepStrictEqual(h1, [105, 'knight', 'long', 'Jun-ho'], 'editor saved Taller and kept job, hair and name');
  // 6. portraits: the face sits in the middle of the round picture, with hairline and chin inside, for every job, both bodies, long hair
  await p.evaluate(() => window.Game.closeModal()); const ALLJ = ['knight', 'mage', 'ranger', 'priest', 'monk', 'rogue', 'bard', 'crusader', null];
  if (plant === '--plant-face') await p.addStyleTag({ content: '.d-face canvas.paint { left: 0 !important; }' });
  for (const g of ['f', 'm']) { await p.evaluate(({ ALLJ, g }) => { const c = window.__game.cur(), base = JSON.stringify(c.heroes[0]); c.heroes = ALLJ.map((j, i) => Object.assign(JSON.parse(base), { id: 'p' + i, name: (j || 'novice') + ' ' + g, cls: j, gender: g, hair: 'long', height: 100 })); window.Game.save(); window.Game.render(); }, { ALLJ, g }); await drawn();
    for (let i = 0; i < ALLJ.length; i++) { await p.click('#party .card >> nth=' + i); await drawn();
      const f = await p.evaluate(() => { const d = document.querySelector('#dock .d-face'), cv = d.querySelector('canvas.paint'), r = cv.getBoundingClientRect(), q = d.getBoundingClientRect(), m = window.Paint.meta(cv.getAttribute('data-pk').split('|')[0]);
        return { dx: (r.left + m.fx * r.width - (q.left + q.width / 2)) / q.width, dy: (r.top + m.fy * r.height - (q.top + q.height / 2)) / q.height, top: (r.top + m.f0 * r.height - q.top) / q.height, chin: (r.top + m.f1 * r.height - q.top) / q.height, ar: r.width / r.height, nat: cv.width / cv.height }; });
      const who = (ALLJ[i] || 'novice') + '_' + g;
      assert.ok(Math.abs(f.dx) < 0.03, `portrait of ${who}: face is off centre sideways by ${(f.dx * 100).toFixed(1)}%`); assert.ok(Math.abs(f.dy) < 0.12, `portrait of ${who}: face is off centre up or down by ${(f.dy * 100).toFixed(1)}%`);
      assert.ok(f.top > 0.02 && f.chin < 0.98, `portrait of ${who}: hairline ${f.top.toFixed(2)} and chin ${f.chin.toFixed(2)} must be inside`); assert.ok(Math.abs(f.ar - f.nat) < 0.01, `portrait of ${who} is stretched`); }
    if (SHOTS) await p.screenshot({ path: SHOTS + 'faces_' + g + '.png' }); }
  // 7. the shop's student selector uses the same centred faces
  await p.evaluate(() => window.Game.closeModal && window.Game.closeModal()); await p.click('#top [data-k=town]'); await p.click('#townMap [data-act=shop]'); await drawn();
  const minis = await p.evaluate(() => [...document.querySelectorAll('.shopwho .mini')].map(d => { const cv = d.querySelector('canvas.paint'), r = cv.getBoundingClientRect(), q = d.getBoundingClientRect(), m = window.Paint.meta(cv.getAttribute('data-pk').split('|')[0]); return [(r.left + m.fx * r.width - (q.left + q.width / 2)) / q.width, (r.top + m.f1 * r.height - q.top) / q.height, (r.top + m.f0 * r.height - q.top) / q.height]; }));
  assert.strictEqual(minis.length, 9); minis.forEach((v, i) => assert.ok(Math.abs(v[0]) < 0.04 && v[1] < 0.98 && v[2] > 0.02, 'shop selector face ' + i + ': ' + v.map(x => x.toFixed(2))));
  if (SHOTS) await p.screenshot({ path: SHOTS + 'shop.png' });
  assert.deepStrictEqual(errs, [], 'no page errors'); console.log('ALL STAGE 1 CHECKS PASSED'); await b.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
