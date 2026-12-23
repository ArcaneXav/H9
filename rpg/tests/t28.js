// t28: an X on every window, item pictures, the shop shows the shop, weather on the World Map (James, 2026-12-23).
// node t28.js      (TOWN_DIR=<a build with a planted fault> must make it fail)
const { chromium } = require('playwright'); const assert = require('assert'); const { spawn } = require('child_process');
const DIR = process.env.TOWN_DIR || '/mnt/project-files/h9-rpg-town/';
const srv = spawn('python3', ['-m', 'http.server', '8805', '--bind', '127.0.0.1', '--directory', DIR], { stdio: 'ignore' }); process.on('exit', () => srv.kill());
(async () => { await new Promise(r => setTimeout(r, 1200)); const errs = []; let xs = 0;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); await require('./nowx')(p); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8805/index.html'); await p.click('[data-act=demo]'); await p.waitForSelector('#party .card'); await p.waitForTimeout(500);
  const home = async () => { await p.evaluate(() => { window.Game.closeModal(); window.__town.closeMap(); window.__town.closeWorld(); }); await p.waitForTimeout(120); };
  const sel0 = async () => { if (!(await p.locator('#dock [data-act=equip]').count())) await p.locator('#party .card').first().locator('.figure').click({ force: true }); await p.waitForSelector('#dock [data-act=equip]'); };
  await p.evaluate(() => { const c = window.Game.cur(); c.teams = 2; c.heroes.forEach((h, i) => { h.team = i % 2; }); c.heroes[0].gold = 500; c.heroes[0].mask = 'reg'; c.heroes[0].items = { weapon: { slot: 'weapon', r: 1, name: 'Polished Blade' }, armor: { slot: 'armor', r: 0, name: 'Simple Cloak' }, charm: { slot: 'charm', r: 0, name: 'Simple Ring' } }; window.Game.save(); window.Game.render(); });

  // 1. every window has an X in its top right corner, and the X closes it
  const WINDOWS = [
    ['Standings', async () => p.click('#top [data-act=standings]')], ['Teams', async () => p.click('#top [data-act=teams]')], ['Settings', async () => p.click('[data-act=settings]')],
    ['Equipment', async () => { await sel0(); await p.click('#dock [data-act=equip]'); }],
    ['Shop', async () => { await p.click('#top [data-k=town]'); await p.click('#townMap [data-act=shop]'); }], ['Guild', async () => { await p.click('#top [data-k=town]'); await p.click('#townMap [data-act=roster]'); }],
    ['Arena', async () => p.click('#top [data-k=arena]')], ['Castle Board', async () => { await p.click('#top [data-k=arena]'); await p.click('.modal [data-act=board]'); }], ['Question Board', async () => { await p.click('#top [data-k=arena]'); await p.click('.modal [data-act=quiz]'); }],
    ['Wheel of Destiny', async () => { await p.click('#top [data-k=map]'); await p.click('#worldMap [data-act=wheel]'); }],
    ['Dragon setup', async () => { await p.click('#top [data-k=map]'); await p.click('#worldMap [data-act=raid]'); }], ['Dungeon', async () => { await p.click('#top [data-k=map]'); await p.click('#worldMap [data-act=dungeon]'); }]];
  for (const [name, open] of WINDOWS) { await home(); await open(); await p.waitForSelector('#modalRoot .modal'); await p.waitForTimeout(200);
    const g = await p.evaluate(() => { const m = document.querySelector('#modalRoot .modal'), x = m.querySelector(':scope > .mx'); if (!x) return null; const a = m.getBoundingClientRect(), r = x.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { in: r.left >= a.left && r.right <= a.right + 1 && r.top >= a.top - 1 && r.bottom <= a.bottom, right: a.right - r.right, down: r.top - a.top, size: r.width, onTop: top === x }; });
    assert.ok(g, name + ': has an X'); assert.ok(g.in && g.right < 40 && g.down < 40, name + ': the X is in the top right corner ' + JSON.stringify(g)); assert.ok(g.size >= 36, name + ': the X is big enough to click'); assert.ok(g.onTop, name + ': nothing covers the X');
    await p.click('#modalRoot .modal > .mx'); await p.waitForTimeout(200); if (await p.locator('#modalRoot .modal').count()) { await p.click('#modalRoot .modal > .mx'); await p.waitForTimeout(200); }
    assert.strictEqual(await p.locator('#modalRoot .modal').count(), 0, name + ': the X closes the window'); xs++; }
  // in the middle of a dungeon run the X asks first, like the Leave button, and the run is not lost by one slip
  await home(); await p.click('#top [data-k=map]'); await p.click('#worldMap [data-act=dungeon]'); await p.click('[data-act=dunStart]'); await p.waitForTimeout(400);
  await p.click('#modalRoot .modal > .mx'); await p.waitForTimeout(150); assert.strictEqual(await p.locator('#modalRoot .modal').count(), 1, 'one X click in a running dungeon does not throw the run away'); assert.ok(/again/i.test(await p.textContent('[data-act=dunLeave]')), 'it asks to click again');
  await p.click('#modalRoot .modal > .mx'); await p.waitForTimeout(200); assert.strictEqual(await p.locator('#modalRoot .modal').count(), 0, 'the second click leaves'); xs += 2;

  // 2. item pictures: 18 files, each loads, has a clear background and is not empty
  const KEYS = ['blade', 'wand', 'bow', 'gauntlets', 'spear', 'tome', 'jacket', 'cloak', 'mail', 'robe', 'vest', 'ring', 'pendant', 'charm', 'badge', 'ribbon', 'mask_reg', 'mask_kf'];
  const icons = await p.evaluate(keys => Promise.all(keys.map(k => new Promise(res => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let solid = 0, green = 0; for (let q = 0; q < d.length; q += 4) { if (d[q + 3] > 200) { solid++; if (d[q + 1] > 150 && d[q] < 130 && d[q + 2] < 110 && d[q + 1] > d[q] + 70) green++; } }
      const corner = [0, (c.width - 1) * 4, (c.height - 1) * c.width * 4, (c.height * c.width - 1) * 4].map(o => d[o + 3]); res([k, i.naturalWidth, solid / (c.width * c.height), Math.max(...corner), green / Math.max(1, solid)]); }; i.onerror = () => res([k, 0, 0, 255, 0]); i.src = 'art/icons/' + k + '.webp'; }))), KEYS);
  icons.forEach(([k, w, fill, corner, green]) => { assert.ok(w >= 100, k + ': the picture loads'); assert.ok(fill > 0.04 && fill < 0.9, k + ': not empty and not a full square: ' + fill.toFixed(2)); assert.ok(corner < 30, k + ': clear corners: ' + corner); if (!['spear', 'vest', 'charm'].includes(k)) assert.ok(green < 0.02, k + ': no green background left: ' + green.toFixed(3)); });
  // every base name of every gear kind has a picture, so no shop row is without one
  await home(); await p.click('#top [data-k=town]'); await p.click('#townMap [data-act=shop]'); await p.waitForSelector('#shopList'); await p.click('.modal [data-act=shopJob][data-v=all]');
  for (const cat of ['weapon', 'armor', 'charm']) { await p.click(`.modal [data-act=shopCat][data-v=${cat}]`); await p.waitForTimeout(250);
    const rows = await p.evaluate(async () => Promise.all([...document.querySelectorAll('#shopList .shoprow')].map(async r => { const i = r.querySelector('img.iicon'); if (!i) return [r.textContent.slice(0, 30), false]; try { await i.decode(); } catch (e) { return [i.src, false]; } return [i.src, i.naturalWidth > 50 && i.getBoundingClientRect().width >= 32]; })));
    assert.ok(rows.length >= 4, cat + ': rows on sale'); assert.deepStrictEqual(rows.filter(r => !r[1]), [], cat + ': every row has a picture that loaded'); }
  const worn = await p.evaluate(() => [...document.querySelectorAll('.modal .shopmine .shoprow img.iicon')].map(i => i.src.split('/').pop()));
  assert.deepStrictEqual(worn, ['blade.webp', 'cloak.webp', 'ring.webp', 'mask_reg.webp'], 'the worn list shows the right picture for each item and the mask: ' + worn);

  // 3. the shop shows the shop: the big shop picture fills the window (2026-12-23 second round: no strip, the whole picture), cards and panel on it
  const shop = await p.evaluate(() => { const m = document.querySelector('#modalRoot .modal'), r = m.getBoundingClientRect(), box = q => { const e = m.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
    return { cls: m.classList.contains('shop') && m.classList.contains('scene'), bg: getComputedStyle(m).backgroundImage, w: r.width, h: r.height, vw: innerWidth, m: { l: r.left, t: r.top, r: r.right, b: r.bottom }, panel: box('.shoppanel'), shelf: box('.shopshelf'), say: box('.msay'), title: box('.shoptitle'), done: box('.shopdone'), card: box('#shopList .scard'), cards: m.querySelectorAll('#shopList .scard').length }; });
  assert.ok(shop.cls && /art\/shop\.jpg/.test(shop.bg), 'the shop window is the shop picture: ' + shop.bg); assert.ok(shop.w > shop.vw * .9 && shop.h > 600, 'it is big: ' + shop.w + ' x ' + shop.h);
  for (const k of ['panel', 'shelf', 'say', 'title', 'done']) { const b = shop[k]; assert.ok(b && b.l >= shop.m.l - 1 && b.r <= shop.m.r + 1 && b.t >= shop.m.t - 1 && b.b <= shop.m.b + 1, k + ' is inside the picture ' + JSON.stringify(b)); }
  assert.ok(shop.shelf.h < shop.h * .62, 'the cards leave the upper part of the picture free: ' + shop.shelf.h + ' of ' + shop.h); assert.ok(shop.panel.b <= shop.shelf.t + 40, 'the panel does not sit on the cards');
  assert.ok(shop.cards >= 4 && shop.card.w >= 130 && shop.card.h >= 100, 'items are large cards: ' + JSON.stringify(shop.card));
  const picOK = n => p.evaluate(n => new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth >= 1000); i.onerror = () => r(false); i.src = n; }), n); assert.ok(await picOK('art/shop.jpg'), 'the shop picture loads');
  // the selected group and job are readable (dark on light or light on dark, never white on white)
  await p.click('.modal [data-act=shopJob][data-v=all]'); await p.click('.modal [data-act=shopCat][data-v=armor]'); await p.waitForTimeout(250);      // the longest list; the mouse stays on the button just clicked
  const many = await p.evaluate(() => { const m = document.querySelector('#modalRoot .modal').getBoundingClientRect(), sh = document.querySelector('.shopshelf').getBoundingClientRect(), pn = document.querySelector('.shoppanel').getBoundingClientRect(); return { n: document.querySelectorAll('#shopList .scard').length, part: sh.height / m.height, clear: sh.top - pn.bottom }; });
  assert.ok(many.n >= 9 && many.part < .62 && many.clear > -40, 'with the longest list the cards still leave the picture free: ' + JSON.stringify(many));
  const tab = await p.evaluate(() => { const b = document.querySelector('.modal .shopcats .btn.on'), cs = getComputedStyle(b); return [cs.color, cs.backgroundColor]; }); assert.notStrictEqual(tab[0], tab[1]); assert.ok(/90, 64, 152/.test(tab[1]) && /255, 255, 255/.test(tab[0]), 'selected group button: white on violet ' + tab);
  // every button in the shop still works: student, gold, group, job, buy, sell, done
  const g0 = await p.evaluate(() => window.Game.cur().heroes[0].gold); await p.click('.modal [data-act=shopGold][data-v="50"]'); assert.strictEqual(await p.evaluate(() => window.Game.cur().heroes[0].gold), g0 + 50, '+50 gold');
  await p.click('.modal [data-act=shopCat][data-v=charm]'); await p.click('.modal [data-act=shopJob][data-v=all]'); const before = await p.evaluate(() => JSON.stringify(window.Game.cur().heroes[0].items)); await p.locator('#shopList .scard [data-act=buy]:not([disabled])').first().click(); await p.waitForTimeout(200); assert.notStrictEqual(await p.evaluate(() => JSON.stringify(window.Game.cur().heroes[0].items)), before, 'Buy on a card buys');
  await p.locator('.modal .shopmine [data-act=sell]').first().click(); await p.waitForTimeout(200); await p.locator('.modal .shopwho').nth(1).click(); await p.waitForTimeout(200); assert.ok(/is wearing/.test(await p.textContent('.shoppanel')), 'another student can be picked');
  for (const cat of ['clothes', 'items', 'misc']) { await p.click(`.modal [data-act=shopCat][data-v=${cat}]`); await p.waitForTimeout(150); const o = await p.evaluate(() => { const l = document.querySelector('#shopList'), m = document.querySelector('#modalRoot .modal').getBoundingClientRect(), b = l.getBoundingClientRect(); return b.bottom <= m.bottom + 1 && l.textContent.trim().length > 10; }); assert.ok(o, cat + ': shown inside the window'); }
  await p.click('.modal .shopdone'); await p.waitForTimeout(150); assert.strictEqual(await p.locator('#modalRoot .modal').count(), 0, 'Done closes the shop');

  // 4. the World Map shows the weather
  const wx = async w => { await p.evaluate(w => { const c = window.Game.cur(); c.settings.sky = { mode: 'manual', season: 'Winter', wx: w }; window.Game.save(); window.Game.render(); }, w); await p.waitForTimeout(700); };
  await home(); await wx('hsnow'); await p.click('#top [data-k=map]'); await p.waitForTimeout(900);
  const layer = () => p.evaluate(() => { const cv = document.querySelector('#worldMap > #wxfx'); if (!cv) return null; const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let white = 0; for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 120 && d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235) white++; return { wx: cv.dataset.wx, host: cv.dataset.host, n: +cv.dataset.n, white, shown: cv.style.display !== 'none', w: cv.width }; });
  const snow = await layer(); assert.ok(snow && snow.shown && snow.host === 'world' && snow.w > 1000, 'the weather layer is on the World Map: ' + JSON.stringify(snow)); assert.ok(snow.wx === 'hsnow' && snow.n > 60 && snow.white > 300, 'heavy snow is drawn on it: ' + JSON.stringify(snow));
  const under = await p.evaluate(() => { const b = document.querySelector('#worldMap .mpin').getBoundingClientRect(); return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2).closest('.mpin') !== null; }); assert.ok(under, 'the weather is behind the name plates, they can still be clicked');
  await wx('sunny'); await p.waitForTimeout(600); const clear = await layer(); assert.ok(clear.wx === 'sunny' && clear.n < snow.n / 3 && clear.white < snow.white / 3, 'sunny weather: no snow left: ' + JSON.stringify(clear) + ' vs ' + JSON.stringify(snow));
  await wx('hrain'); await p.waitForTimeout(600); const rain = await layer(); assert.ok(rain.wx === 'hrain' && rain.n > 60, 'heavy rain is drawn: ' + JSON.stringify(rain));
  // painted pictures: rain and heavy snow have their own World Map picture, other weather keeps the usual one
  const bg = () => p.evaluate(() => getComputedStyle(document.querySelector('#worldMap')).backgroundImage.split('/').pop().replace(/["')]/g, ''));
  assert.strictEqual(await bg(), 'world-map-rain.jpg', 'heavy rain: the rainy map'); await wx('lrain'); assert.strictEqual(await bg(), 'world-map-rain.jpg', 'light rain: the rainy map');
  await wx('hsnow'); assert.strictEqual(await bg(), 'world-map-snow.jpg', 'heavy snow: the snowy map'); const fl = await layer(); assert.ok(fl.n > 60, 'flakes still fall over it');
  const veil = await p.evaluate(() => { const cv = document.querySelector('#worldMap > #wxfx'), d = cv.getContext('2d').getImageData(Math.round(cv.width / 2) - 40, cv.height - 30, 80, 20).data; let a = 0; for (let i = 3; i < d.length; i += 4) a += d[i]; return a / (d.length / 4); }); assert.ok(veil < 60, 'no white sheet over the painted snow map: ' + veil);
  for (const w of ['sunny', 'normal', 'cloudy', 'dust', 'lsnow']) { await wx(w); assert.strictEqual(await bg(), 'world-map.jpg', w + ': the usual map'); }
  for (const n of ['art/world-map-rain.jpg', 'art/world-map-snow.jpg']) assert.ok(await picOK(n), n + ' loads');


  assert.deepStrictEqual(errs, [], 'no page errors: ' + errs.join(' | '));
  console.log('  X button: ' + xs + ' clicks on ' + WINDOWS.length + ' windows; 18 item pictures\nALL X, ICON, SHOP AND WORLD WEATHER CHECKS PASSED'); await b.close(); process.exit(0);
})().catch(e => { console.error('t28 FAILED:', e.message); process.exit(1); });
