/* The simple equipment shop: quick buy, equip, trade-in, sell, undo, teacher gold, seasonal stock, closed setting, old saves.
   node t11.js [--plant]   (--plant gives the item for free on purpose: the test must then fail) */
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const { spawn } = require('child_process');
const assert = require('assert');
const DIR = process.env.TOWN_DIR || '/mnt/project-files/h9-rpg-town/', plant = process.argv.includes('--plant'), SHOTS = process.env.SHOTS || '';
const srv = spawn('python3', ['-m', 'http.server', '8773', '--bind', '127.0.0.1', '--directory', DIR], { stdio: 'ignore' });
process.on('exit', () => srv.kill());
(async () => {
  await new Promise(r => setTimeout(r, 1200));
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); await require('./nowx')(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8773/index.html'); await p.click('[data-act=demo]');
  const H = (i = 0) => p.evaluate(i => { const h = window.__game.cur().heroes[i]; return { gold: h.gold, items: JSON.parse(JSON.stringify(h.items)), score: h.score, spent: h.spent, peak: h.peak }; }, i);
  await p.evaluate(() => { const c = window.__game.cur(); c.heroes.forEach(h => { h.items = {}; h.gold = 0; }); c.heroes[0].gold = 1000; window.Game.save(); window.Game.render(); });
  if (plant) await p.evaluate(() => { const g = window.__game, c = g.cur(); c.heroes[0].gold = 100000; });   // planted fault: price check below must notice the wrong gold
  // open from the Town menu: two clicks from the class screen
  await p.click('[data-act=place][data-k=town]'); await p.click('#townMap [data-act=shop]');
  await p.waitForSelector('.modal .shoprow');
  // Stage 3: the shop now shows one group at a time with a job filter, and carries the whole basic range (every base, Simple and Polished).
  const tab = async k => { await p.click('.modal [data-act=shopJob][data-v=all]'); await p.click(`.modal [data-act=shopCat][data-v=${k}]`); };
  let buys = 0, deals = 0; for (const k of ['weapon', 'armor', 'charm']) { await tab(k); buys += await p.locator('.modal [data-act=buy]').count(); deals += await p.locator('.modal .shoprow.deal').count(); }
  assert.strictEqual(buys, 34, '32 basic items (16 bases, Simple and Polished) and two seasonal offers'); assert.strictEqual(deals, 2, 'two seasonal offers are marked');
  await tab('weapon');
  const stock = await p.evaluate(() => { const g = window.__game, c = g.cur(); return g.shopStock(c).map(it => ({ ...it, price: g.priceOf(it, c), sell: g.sellValue(it, c) })); });
  assert.ok(stock.every(it => it.r <= 1), 'the shop sells Common and Uncommon only (rare and better come from monsters)');
  assert.ok(stock.every(it => it.price > 0 && it.price % 5 === 0 && it.sell > 0 && it.sell <= it.price * 0.65), 'prices are set automatically, selling always gives clearly less than buying costs');
  if (SHOTS) { await p.waitForTimeout(600); await p.screenshot({ path: SHOTS + 'shop.png' }); }
  // buy: one click, gold goes down by the shown price, the item is worn at once; score and spending points are untouched
  const before = await H(); const k0 = stock.findIndex(it => it.slot === 'weapon' && it.r === 0);
  const label = await p.locator(`.modal [data-act=buy][data-k="${k0}"]`).textContent(); assert.ok(label.includes(String(stock[k0].price)), 'the button shows the price: ' + label);
  await p.click(`.modal [data-act=buy][data-k="${k0}"]`); let h = await H();
  assert.strictEqual(h.gold, 1000 - stock[k0].price, 'gold paid'); assert.strictEqual(h.items.weapon.name, stock[k0].name, 'item equipped at once');
  assert.deepStrictEqual([h.score, h.spent, h.peak], [before.score, before.spent, before.peak], 'buying never touches score or spending points');
  assert.ok(await p.locator('.modal .shoprow').first().isVisible(), 'the shop stays open for the next purchase');
  assert.ok(await p.locator(`.modal [data-act=buy][data-k="${k0}"]`).isDisabled(), 'cannot buy the same item twice');
  // upgrade: old item is traded in at its sell value
  const k1 = stock.findIndex(it => it.slot === 'weapon' && it.r === 1 && !it.deal), g1 = h.gold;
  await p.click(`.modal [data-act=buy][data-k="${k1}"]`); h = await H();
  assert.strictEqual(h.gold, g1 - (stock[k1].price - stock[k0].sell), 'upgrade costs the price minus the trade-in'); assert.strictEqual(h.items.weapon.r, 1, 'better item worn');
  assert.ok(await p.locator(`.modal [data-act=buy][data-k="${k0}"]`).isDisabled(), 'cannot swap down to a worse item by accident');
  // undo takes back the last purchase
  const g2 = h.gold; await p.evaluate(() => window.__game.undoLast()); h = await H();
  assert.strictEqual(h.items.weapon.r, 0, 'undo gives the old item back'); assert.strictEqual(h.gold, g1, 'undo gives the gold back');
  // sell
  await p.evaluate(() => window.Game.closeModal()); await p.click('[data-act=place][data-k=town]'); await p.click('#townMap [data-act=shop]');
  await p.click('.modal [data-act=sell][data-slot=weapon]'); h = await H();
  assert.strictEqual(h.gold, g1 + stock[k0].sell, 'selling pays the sell value'); assert.ok(!h.items.weapon, 'sold item is gone');
  // not enough gold: button is off and says what is needed
  await p.click('.modal .shopwho >> nth=1'); const poor = p.locator('.modal [data-act=buy]').first();
  assert.ok(await poor.isDisabled(), 'no gold, no purchase'); assert.ok((await poor.textContent()).startsWith('Needs'), 'the button says how much is needed');
  assert.strictEqual(await p.evaluate(() => { const g = window.__game; return g.buyItem(g.cur().heroes[1], 0); }), false, 'the rule also holds without the button');
  // teacher control: +50 / -50 gold
  await p.click('.modal [data-act=shopGold][data-v="50"]'); assert.strictEqual((await H(1)).gold, 50, 'teacher gives 50 gold');
  await p.click('.modal [data-act=shopGold][data-v="-50"]'); assert.strictEqual((await H(1)).gold, 0, 'teacher takes 50 gold');
  // a rare item from a monster is never downgraded by the shop
  await p.evaluate(() => { const c = window.__game.cur(); c.heroes[0].items.armor = { slot: 'armor', r: 3, name: 'Dragon Mail' }; window.Game.save(); });
  await p.click('.modal .shopwho >> nth=0'); await tab('armor');
  const armorBtns = stock.map((it, k) => it.slot === 'armor' ? k : -1).filter(k => k >= 0);
  for (const k of armorBtns) assert.ok(await p.locator(`.modal [data-act=buy][data-k="${k}"]`).isDisabled(), 'shop armour is off while wearing a rare one');
  // seasonal offers rotate with the lesson, basic stock stays
  const names = () => p.evaluate(() => { const g = window.__game; return g.shopStock(g.cur()).map(it => (it.deal ? 'D:' : 'B:') + it.name); });
  const n1 = await names(); await p.evaluate(() => { window.__game.cur().session += 1; }); const n2 = await names();
  assert.deepStrictEqual(n1.filter(x => x[0] === 'B'), n2.filter(x => x[0] === 'B'), 'basic stock is the same next lesson');
  assert.notDeepStrictEqual(n1.filter(x => x[0] === 'D'), n2.filter(x => x[0] === 'D'), 'seasonal offers change next lesson');
  await p.evaluate(() => { window.__game.cur().session -= 1; });
  // closed in Settings: no buying, and the shop says so
  await p.evaluate(() => { window.Game.closeModal(); const c = window.__game.cur(); c.settings.shop = false; window.Game.save(); });
  assert.strictEqual(await p.evaluate(() => { const g = window.__game; g.cur().heroes[0].gold = 5000; return g.buyItem(g.cur().heroes[0], 2); }), false, 'closed shop sells nothing');
  await p.click('[data-act=place][data-k=town]'); await p.click('#townMap [data-act=shop]'); assert.ok((await p.locator('.modal').textContent()).includes('closed'), 'closed shop says it is closed');
  await p.evaluate(() => window.Game.closeModal());
  await p.click('[data-act=settings]'); await p.click('.modal [data-act=setOpt][data-f=shop][data-v="1"]');
  assert.strictEqual(await p.evaluate(() => window.__game.cur().settings.shop), true, 'Settings opens the shop again');
  // an older save without the shop setting: loads, shop open, items kept
  await p.evaluate(() => { const raw = JSON.parse(JSON.stringify(window.__game.cur())); delete raw.settings.shop; raw.code = 'OLD1'; const n = window.__game.normalizeClass(raw); window.__old = { shop: n.settings.shop, armor: n.heroes[0].items.armor && n.heroes[0].items.armor.name, n: n.heroes.length }; });
  assert.deepStrictEqual(await p.evaluate(() => window.__old), { shop: true, armor: 'Dragon Mail', n: 8 }, 'older save: shop open by default, equipment kept');
  assert.deepStrictEqual(errs, [], 'no page errors');
  console.log('prices this season:', stock.map(it => `${it.name} ${it.price}/${it.sell}`).join(', '));
  console.log('ALL SHOP CHECKS PASSED');
  await b.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
