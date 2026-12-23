// t17: Wheel of Destiny.   node t17.js [--plant]   (--plant lets Shuffle bring removed copies back: the test must fail)
const { chromium } = require('playwright'); const assert = require('assert'); const { spawn } = require('child_process');
const DIR = process.env.TOWN_DIR || '/mnt/project-files/h9-rpg-town/', SHOTS = process.env.SHOTS || '', plant = process.argv.includes('--plant');
const srv = spawn('python3', ['-m', 'http.server', '8794', '--bind', '127.0.0.1', '--directory', DIR], { stdio: 'ignore' }); process.on('exit', () => srv.kill());
(async () => { await new Promise(r => setTimeout(r, 1200)); const errs = [];
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); await require('./nowx')(p); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8794/index.html'); await p.click('[data-act=demo]');
  // two students share a name on purpose: the wheel must tell them apart by roster id
  await p.evaluate(() => { const c = window.__game.cur(); c.heroes[1].name = c.heroes[0].name; c.teams = 2; c.heroes.forEach((h, i) => { h.team = i % 2; h.score = i; }); window.Game.save(); window.Game.render(); });
  const saved = () => p.evaluate(() => localStorage.getItem('h9rpg.v1'));
  const before = await saved();
  assert.strictEqual(await p.locator('#top [data-act=wheel]').count(), 0, 'no new top button');
  await p.click('#top [data-k=map]'); assert.ok((await p.textContent('#worldMap')).includes('Wheel of Destiny'), 'the World Map shows the Wheel of Destiny'); await p.click('#worldMap [data-act=wheel]');
  await p.waitForSelector('.modal.wheelm #wheelCv');
  const st = () => p.evaluate(() => { const w = window.__wheel.state(); return { n: w.entries.length, entries: w.entries.slice(), win: w.win, angle: w.angle, spin: !!w.spin }; });
  const countText = async () => Number((await p.textContent('#wheelCount b')).trim());
  assert.strictEqual((await st()).n, 0); assert.ok(await p.locator('.modal [data-act=wheelSpin]').isDisabled(), 'Spin is off while the wheel is empty');
  // select all, then none
  await p.click('.modal [data-act=wheelAll]'); assert.strictEqual(await countText(), 8, 'select all: 8 names'); await p.click('.modal [data-act=wheelNone]'); assert.strictEqual(await countText(), 0, 'select none');
  // five students at x10 = 50
  const ids = await p.evaluate(() => window.__game.cur().heroes.slice(0, 5).map(h => h.id));
  for (const id of ids) { await p.click(`.modal [data-act=wheelToggle][data-id="${id}"]`); for (let i = 0; i < 9; i++) await p.click(`.modal [data-act=wheelMult][data-id="${id}"][data-v="1"]`); }
  assert.ok(await p.locator(`.modal [data-act=wheelMult][data-id="${ids[0]}"][data-v="1"]`).isDisabled(), 'the multiplier stops at 10');
  assert.strictEqual(await countText(), 50, '5 x 10 = 50 on screen'); let s = await st(); assert.strictEqual(s.n, 50); ids.forEach(id => assert.strictEqual(s.entries.filter(x => x === id).length, 10));
  if (SHOTS) { await p.waitForTimeout(300); await p.screenshot({ path: SHOTS + 'wheel50.png' }); }
  // a spin ends on exactly one winner, and the wedge under the pointer is that winner
  const spinTo = async () => { await p.evaluate(() => window.__wheel.spin(true)); await p.waitForSelector('#wheelWinner'); const s2 = await st(); const under = await p.evaluate(() => window.__wheel.indexAt(window.__wheel.state().angle));
    assert.strictEqual(under, s2.win, 'the wedge under the pointer is the winner'); const name = await p.evaluate(i => { const w = window.__wheel.state(), c = window.__game.cur(); return c.heroes.find(h => h.id === w.entries[i]).name; }, s2.win);
    assert.strictEqual((await p.textContent('#wheelWinner')).trim(), name, 'the name shown is the winner'); assert.strictEqual(await p.locator('#wheelWinner').count(), 1, 'one winner'); assert.deepStrictEqual(await p.evaluate(() => [...document.querySelectorAll('.wrow.won')].map(r => r.dataset.wid)), [s2.entries[s2.win]], 'exactly the winning roster row is marked, by id'); return s2.entries[s2.win]; };
  const first = await spinTo(); if (SHOTS) await p.screenshot({ path: SHOTS + 'winner.png' });
  assert.deepStrictEqual(await p.locator('#wheelTop .btn').allTextContents().then(a => a.map(x => x.replace(/ of .*/, ''))), ['Keep on the wheel', 'Remove this copy', 'Remove all copies'], 'three choices');
  await p.click('.modal [data-act=wheelKeep]'); assert.strictEqual(await countText(), 50, 'Keep leaves 50');
  await spinTo(); const s3 = await st(); const X = s3.entries[s3.win]; await p.click('.modal [data-act=wheelRemoveOne]');
  assert.strictEqual(await countText(), 49, 'remove one copy = 49'); assert.strictEqual((await st()).entries.filter(x => x === X).length, 9, 'that student has 9 left');
  // spin (keeping) until the same student wins again, then remove all of that student's copies
  let who = null; for (let i = 0; i < 400 && who !== X; i++) { who = await spinTo(); if (who !== X) await p.click('.modal [data-act=wheelKeep]'); }
  assert.strictEqual(who, X, 'the same student came up again'); await p.click('.modal [data-act=wheelRemoveAll]');
  assert.strictEqual(await countText(), 40, "remove that student's remaining copies = 40"); s = await st(); assert.strictEqual(s.entries.filter(x => x === X).length, 0);
  // the student with the same name but another roster id still has all ten copies (when one of the pair was removed)
  const twin = ids[0] === X ? ids[1] : ids[1] === X ? ids[0] : null; if (twin) assert.strictEqual(s.entries.filter(x => x === twin).length, 10, 'the same-named student keeps ten copies');
  // shuffle: new order, same counts, removed copies stay removed
  if (plant) await p.evaluate(() => { window.__wheel.state().gone = {}; });
  const o1 = s.entries.join(','); await p.click('.modal [data-act=wheelShuffle]'); s = await st();
  assert.strictEqual(s.n, 40, 'shuffle keeps 40, removed copies are not rebuilt (got ' + s.n + ')'); assert.notStrictEqual(s.entries.join(','), o1, 'order changed'); ids.forEach(id => assert.strictEqual(s.entries.filter(x => x === id).length, id === X ? 0 : 10, 'counts kept'));
  // a real spin in low-effects mode: buttons are off while it turns, then one winner
  await p.evaluate(() => document.body.classList.add('lowfx')); await p.click('.modal [data-act=wheelSpin]'); assert.ok(await p.locator('.modal [data-act=wheelSpin]').isDisabled(), 'Spin is off while spinning'); assert.ok(await p.locator('.modal [data-act=wheelAll]').isDisabled(), 'roster is locked while spinning');
  const a1 = (await st()).angle; await p.waitForTimeout(400); const a2 = (await st()).angle; assert.ok(a2 > a1, 'the wheel is really turning'); await p.waitForSelector('#wheelWinner', { timeout: 6000 });
  assert.strictEqual(await p.evaluate(() => window.__wheel.indexAt(window.__wheel.state().angle)), (await st()).win, 'real spin: pointer and winner agree'); await p.click('.modal [data-act=wheelKeep]');
  // too many names: said plainly, nothing cut off, no spin
  await p.evaluate(ids => { const w = window.__wheel.state(); ids.forEach(id => { w.mult[id] = 60; }); document.querySelector('.modal [data-act=wheelShuffle]').click(); }, ids);
  assert.ok((await p.textContent('#wheelTop')).includes('Too many names'), 'over 200 is said on screen'); assert.strictEqual((await st()).n, 40, 'nothing is silently cut or added'); assert.strictEqual(await p.evaluate(() => window.__wheel.spin(true)), false, 'no spin over the limit');
  await p.evaluate(ids => { const w = window.__wheel.state(); ids.forEach(id => { w.mult[id] = 10; }); }, ids); await p.click('.modal [data-act=wheelAll]');
  // Put all back is the only way removed copies return
  await p.click('.modal [data-act=wheelReset]'); assert.strictEqual(await countText(), 53, 'Put removed names back: 5 x 10 + 3 others');
  // nothing about the class changed: scores, teams, gold, everything saved is identical
  await p.click('.modal [data-act=close]'); assert.strictEqual(await saved(), before, 'points, teams and everything saved are untouched');
  assert.deepStrictEqual(errs, [], 'no page errors'); console.log('ALL WHEEL CHECKS PASSED'); await b.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
