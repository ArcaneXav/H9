// t25: points to train follow the score until they are used (James, 2026-12-23).   node t25.js   (TOWN_DIR=<planted fault> must fail)
const { chromium } = require('playwright'); const assert = require('assert'); const { spawn } = require('child_process');
const DIR = process.env.TOWN_DIR || '/mnt/project-files/h9-rpg-town/';
const srv = spawn('python3', ['-m', 'http.server', '8797', '--bind', '127.0.0.1', '--directory', DIR], { stdio: 'ignore' }); process.on('exit', () => srv.kill());
(async () => { await new Promise(r => setTimeout(r, 1200)); const errs = [];
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); await require('./nowx')(p); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8797/index.html'); await p.click('[data-act=demo]'); await p.waitForSelector('#party .card'); await p.waitForTimeout(500);
  const H = () => p.evaluate(() => { const h = window.__game.cur().heroes[0]; return { score: h.score, spent: h.spent, ts: window.__game.toSpend(h), stats: h.str + h.arc + h.def + h.agi + h.vit, level: h.level }; });
  const plus = p.locator('#party .card [data-act=plus]').first(), minus = p.locator('#party .card [data-act=minus]').first();
  const click = async (b, n) => { for (let i = 0; i < n; i++) { await b.click(); await p.waitForTimeout(60); } };
  const trainOnce = async () => { if (!(await p.locator('#dock [data-act=trainOpen]').count())) await p.click('#party .card >> nth=0 >> .figure', { force: true }); await p.waitForSelector('#dock [data-act=trainOpen]');
    const open = p.locator('[data-act=trainOpen]:not([data-k=special])'); if (await open.isDisabled()) return false; await open.click(); await p.click('[data-act=trainGo] >> nth=0'); await p.waitForTimeout(120); return true; };
  const h0 = await H();

  await click(plus, 4); assert.strictEqual((await H()).ts, 4, 'four points: four to spend');
  await click(minus, 2); let h = await H(); assert.strictEqual(h.score, 2); assert.strictEqual(h.ts, 2, 'two taken back before use: only two to spend, not four');
  assert.ok(await trainOnce(), 'first training'); assert.ok(await trainOnce(), 'second training'); h = await H(); assert.strictEqual(h.spent, 2); assert.strictEqual(h.ts, 0); assert.strictEqual(h.stats, h0.stats + 4, 'two trainings were given');
  assert.strictEqual(await trainOnce(), false, 'a third training is refused'); assert.strictEqual((await H()).stats, h0.stats + 4, 'and gives nothing');
  assert.strictEqual(await p.evaluate(() => window.__game.train(window.__game.cur().heroes[0], 'str', false)), false, 'refused inside the game too');

  // used points are settled: taking points away afterwards never takes the training back
  await click(minus, 2); h = await H(); assert.strictEqual(h.score, 0); assert.strictEqual(h.spent, 2, 'used points stay used'); assert.strictEqual(h.stats, h0.stats + 4, 'the training stays'); assert.strictEqual(h.ts, 0);
  // giving the same points back does not pay twice
  await click(plus, 2); assert.strictEqual((await H()).ts, 0, 'back at two points, both already used: nothing to spend');
  await click(plus, 1); assert.strictEqual((await H()).ts, 1, 'a third point is a new one');

  // ten given and taken back on the spot: nothing to spend, then flexible again
  const p2 = p.locator('#party .card').nth(1), plus2 = p2.locator('[data-act=plus]'), minus2 = p2.locator('[data-act=minus]');
  const T2 = () => p.evaluate(() => window.__game.toSpend(window.__game.cur().heroes[1]));
  await click(plus2, 10); assert.strictEqual(await T2(), 10); await click(minus2, 10); assert.strictEqual(await T2(), 0, 'ten given and taken back: nothing to spend');
  await click(plus2, 3); assert.strictEqual(await T2(), 3, 'still flexible until used'); await click(minus2, 5); assert.strictEqual(await T2(), 0, 'below zero: nothing to spend');
  assert.deepStrictEqual(errs, [], 'no page errors: ' + errs.join(' | '));
  console.log('ALL TRAINING POINT CHECKS PASSED'); await b.close(); process.exit(0);
})().catch(e => { console.error('t25 FAILED:', e.message); process.exit(1); });
