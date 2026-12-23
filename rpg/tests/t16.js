// t16: shop job filter, groups and the ten locked curios.   node t16.js [--plant]  (--plant makes a curio buyable: the test must fail)
const { chromium } = require('playwright'); const assert = require('assert'); const { spawn } = require('child_process');
const DIR = process.env.TOWN_DIR || '/mnt/project-files/h9-rpg-town/', SHOTS = process.env.SHOTS || '', plant = process.argv.includes('--plant');
const srv = spawn('python3', ['-m', 'http.server', '8793', '--bind', '127.0.0.1', '--directory', DIR], { stdio: 'ignore' }); process.on('exit', () => srv.kill());
const CURIOS = [["His Majesty’s Spare Eyebrow", '25,000'], ["The Knight’s Self-Polishing Boots", '40,000'], ["The Bard’s Last Encore", '60,000'], ["The Wizard’s Weather Vane", '90,000'], ['A Key to the Tenth Gate', '125,000'], ["The First Crusader’s Cape", '200,000'], ["The Dragon’s Written Apology", '350,000'], ['The Crown of Nine Bells', '500,000'], ['A Deed to the Sky Tower', '750,000'], ["Emperor James’s Gift", '999,999']];
(async () => { await new Promise(r => setTimeout(r, 1200)); const errs = [];
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); await require('./nowx')(p); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8793/index.html'); await p.click('[data-act=demo]');
  await p.evaluate(() => { const c = window.__game.cur(); c.heroes.forEach(h => { h.items = {}; h.gold = 0; }); c.heroes[0].cls = 'knight'; c.heroes[0].gold = 2000000; window.Game.save(); window.Game.render(); });
  await p.click('[data-act=place][data-k=town]'); await p.click('#townMap [data-act=shop]'); await p.waitForSelector('.modal .shopcats');
  assert.deepStrictEqual(await p.locator('.modal .shopcats .btn').allTextContents(), ['Clothes', 'Weapons', 'Armor', 'Accessories', 'Potions & Items', 'Misc'], 'groups');
  const jobBtns = await p.locator('.modal .shopjobs .btn').allTextContents(); assert.ok(jobBtns[0] === 'All jobs' && ['White Mage', 'Dark Mage', 'Red Mage', 'Priest', 'Knight'].every(j => jobBtns.includes(j)) && !jobBtns.includes('Mage'), 'job filter: ' + jobBtns.join(', '));
  assert.ok(await p.evaluate(() => { const j = document.querySelector('.modal .shopjobs'), c = document.querySelector('.modal .shopcats'); return j.getBoundingClientRect().top < c.getBoundingClientRect().top; }), 'job filter comes before the groups');
  assert.strictEqual((await p.textContent('.modal .shopjobs .btn.on')).trim(), 'Knight', "starts on the student’s own job");
  // filter: a knight sees blades and spears but no bow; All jobs shows the bow; every job finds a weapon and armour
  const names = () => p.locator('.modal #shopList .sname').allTextContents();
  await p.click('.modal [data-act=shopCat][data-v=weapon]'); let n = (await names()).join('|'); assert.ok(/Blade/.test(n) && /Spear/.test(n) && !/Bow|Wand|Tome|Gauntlets/.test(n), 'knight weapons: ' + n);
  for (const j of ['knight', 'wmage', 'dmage', 'rmage', 'priest', 'crusader', 'ranger', 'rogue', 'monk', 'bard']) for (const cat of ['weapon', 'armor', 'charm']) { await p.click(`.modal [data-act=shopJob][data-v=${j}]`); await p.click(`.modal [data-act=shopCat][data-v=${cat}]`); assert.ok(await p.locator('.modal #shopList [data-act=buy]').count() >= 2, `${j} finds ${cat} gear`); }
  await p.click('.modal [data-act=shopJob][data-v=rmage]'); await p.click('.modal [data-act=shopCat][data-v=weapon]'); n = (await names()).join('|'); assert.ok(/Blade/.test(n) && /Wand/.test(n), 'Red Mage is shown blade and wand: ' + n);
  // no hard restriction: the knight buys a bow under All jobs and wears it
  await p.click('.modal [data-act=shopJob][data-v=all]'); n = (await names()).join('|'); assert.ok(/Bow/.test(n), 'All jobs shows the bow');
  const g0 = await p.evaluate(() => window.__game.cur().heroes[0].gold);
  await p.locator('.modal #shopList .shoprow', { hasText: 'Simple Bow' }).locator('[data-act=buy]').click();
  assert.strictEqual(await p.evaluate(() => window.__game.cur().heroes[0].items.weapon.name), 'Simple Bow', 'a knight can buy and wear a bow'); assert.ok(await p.evaluate(() => window.__game.cur().heroes[0].gold) < g0, 'and pays for it');
  // Misc: ten curios, exact names and prices, nothing to click, nothing changes even with two million gold
  await p.click('.modal [data-act=shopCat][data-v=misc]');
  if (plant) await p.evaluate(() => document.querySelectorAll('.modal .shoprow.curio').forEach(r => { const bt = document.createElement('button'); bt.className = 'btn sm'; bt.dataset.act = 'buy'; bt.dataset.k = '0'; bt.dataset.id = window.__game.cur().heroes[0].id; bt.textContent = 'Buy'; r.appendChild(bt); }));
  const rows = await p.evaluate(() => [...document.querySelectorAll('.modal .shoprow.curio')].map(r => [r.querySelector('b').textContent, r.querySelector('.cprice').textContent.replace(' gold', ''), r.querySelector('.locked') ? 1 : 0]));
  assert.deepStrictEqual(rows, CURIOS.map(c => [c[0], c[1], 1]), 'the ten curios with their prices, all locked');
  const snap = () => p.evaluate(() => JSON.stringify(window.__game.cur().heroes.map(h => [h.gold, h.items, h.score, h.spent])));
  const s0 = await snap(); assert.strictEqual(await p.locator('.modal #shopList button, .modal #shopList [data-act]').count(), 0, 'no button or action inside the curio list');
  for (let i = 0; i < 10; i++) await p.locator('.modal .shoprow.curio').nth(i).click(); assert.strictEqual(await snap(), s0, 'clicking curios changes nothing'); assert.strictEqual(await p.locator('.modal .shoprow.curio').count(), 10, 'shop still open on Misc');
  if (SHOTS) await p.screenshot({ path: SHOTS + 'misc.png' });
  for (const [k, word] of [['clothes', 'not on sale yet'], ['items', 'air dust days']]) { await p.click(`.modal [data-act=shopCat][data-v=${k}]`); assert.ok((await p.textContent('.modal #shopList')).includes(word), k + ' says why nothing is on sale (2026-12-23: Potions & Items now sells masks, on air dust days only)'); assert.strictEqual(await p.locator('.modal #shopList [data-act=buy]').count(), 0); }
  await p.click('.modal [data-act=shopJob][data-v=knight]'); await p.click('.modal [data-act=shopCat][data-v=weapon]'); if (SHOTS) await p.screenshot({ path: SHOTS + 'weapons.png' });
  assert.deepStrictEqual(errs, [], 'no page errors'); console.log('ALL SHOP FILTER CHECKS PASSED'); await b.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
