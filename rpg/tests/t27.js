// t27: health numbers and air dust masks (James, 2026-12-23).   node t27.js   (TOWN_DIR=<planted fault> must fail)
const { chromium } = require('playwright'); const assert = require('assert'); const { spawn } = require('child_process');
const DIR = process.env.TOWN_DIR || '/mnt/project-files/h9-rpg-town/';
const srv = spawn('python3', ['-m', 'http.server', '8802', '--bind', '127.0.0.1', '--directory', DIR], { stdio: 'ignore' }); process.on('exit', () => srv.kill());
(async () => { await new Promise(r => setTimeout(r, 1200)); const errs = [];
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); await require('./nowx')(p); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8802/index.html'); await p.click('[data-act=demo]'); await p.waitForSelector('#party .card'); await p.waitForTimeout(500);
  const wx = async w => { await p.evaluate(w => { const c = window.Game.cur(); c.settings.sky = { mode: 'manual', season: 'Spring', wx: w }; window.Game.save(); window.Game.render(); }, w); await p.waitForTimeout(250); };
  const H = (i = 0) => p.evaluate(i => { const g = window.__game, h = g.cur().heroes[i]; return { gold: h.gold, mask: h.mask || '', health: g.health(h), maxHp: g.maxHp(h), score: h.score, level: h.level }; }, i);
  const bar = async () => { if (!(await p.locator('#dock .s-hp').count())) await p.click('#party .card >> nth=0 >> .figure', { force: true }); await p.waitForSelector('#dock .s-hp'); return (await p.textContent('#dock .s-hp .hpnum')).replace(/[^\d/ ]/g, '').trim(); };
  const pk = (i = 0) => p.evaluate(i => document.querySelectorAll('#party .card canvas.paint')[i].getAttribute('data-pk'), i);
  const openItems = async () => { await p.evaluate(() => { window.__town.closeMap(); window.__town.closeWorld(); window.Game.closeModal(); }); await p.click('#top [data-k=town]'); await p.click('#townMap [data-act=shop]'); await p.waitForSelector('#shopList'); await p.click('.modal [data-act=shopCat][data-v=items]'); await p.waitForTimeout(150); };
  const leave = async () => { await p.evaluate(() => { window.Game.closeModal(); window.__town.closeMap(); window.__town.closeWorld(); }); await p.waitForTimeout(150); };

  // clean air: the number is on the bar, 100 out of 100
  await wx('normal'); assert.strictEqual(await bar(), '100 / 100', 'a healthy student shows 100 / 100'); const clean = await H();
  const fits = await p.evaluate(() => { const b = document.querySelector('#dock .s-hp').getBoundingClientRect(), n = document.querySelector('#dock .s-hp .hpnum'), r = document.createRange(); r.selectNodeContents(n); const t = r.getBoundingClientRect(); return [t.left >= b.left - 1 && t.right <= b.right + 1 && t.top >= b.top - 1 && t.bottom <= b.bottom + 1, parseFloat(getComputedStyle(n).fontSize)]; });
  assert.ok(fits[0], 'the number fits inside the bar'); assert.ok(fits[1] >= 14, 'and is large enough to read: ' + fits[1]);
  await p.evaluate(() => { window.Game.cur().heroes[0].hurt = true; window.Game.render(); }); assert.strictEqual(await bar(), '60 / 100', 'an injured student shows 60 / 100');
  await p.evaluate(() => { const h = window.Game.cur().heroes[0]; h.hurt = false; h.score = -1; window.Game.render(); }); assert.strictEqual(await bar(), '85 / 100', 'a tired student shows 85 / 100');
  await p.evaluate(() => { window.Game.cur().heroes[0].score = 0; window.Game.save(); window.Game.render(); });
  await openItems(); assert.strictEqual(await p.locator('.modal [data-act=buyMask]').count(), 0, 'no masks on sale in clean air'); assert.ok(/air dust days/i.test(await p.textContent('#shopList')), 'the shop says when masks are sold'); await leave();

  // air dust, no mask: 85, and fights start lower
  await wx('dust'); assert.strictEqual(await bar(), '85 / 100', 'air dust without a mask: 85 / 100'); let h = await H();
  assert.ok(Math.abs(h.maxHp - clean.maxHp * 0.85) <= 1, 'fight health starts at 85%: ' + h.maxHp + ' of ' + clean.maxHp); assert.ok(!/\|(reg|kf)$/.test(await pk()), 'no mask on the face yet');
  await p.waitForTimeout(1500); assert.strictEqual(await bar(), '85 / 100', 'it is a level, not a drain: still 85 later');
  // the shop on a dusty day: two masks, 50 and 75 gold
  await openItems(); assert.deepStrictEqual(await p.locator('.modal [data-act=buyMask]').allTextContents(), ['Needs 50 gold', 'Needs 75 gold'], 'two masks, 50 and 75 gold, and no gold yet');
  assert.ok(/Regular mask/.test(await p.textContent('#shopList')) && /KF94 mask/.test(await p.textContent('#shopList')), 'named Regular mask and KF94 mask');
  assert.strictEqual(await p.evaluate(() => window.__game.buyMask(window.__game.cur().heroes[0], 'reg')), false, 'cannot buy without gold');
  await p.evaluate(() => { window.Game.cur().heroes[0].gold = 200; window.Game.save(); window.Game.render(); }); await openItems();
  await p.click('.modal [data-act=buyMask][data-v=reg]'); await p.waitForTimeout(300); h = await H(); assert.strictEqual(h.gold, 150, 'the regular mask costs 50'); assert.strictEqual(h.mask, 'reg'); assert.strictEqual(h.health, 90, 'regular mask: 90');
  assert.ok(Math.abs(h.maxHp - clean.maxHp * 0.9) <= 1, 'fight health starts at 90%'); assert.ok(await p.locator('.modal [data-act=buyMask][data-v=reg]').isDisabled(), 'cannot buy the same mask twice');
  await leave(); assert.strictEqual(await bar(), '90 / 100'); assert.ok(!/\|(reg|kf)$/.test(await pk()), '2026-12-23 James: the mask is NOT drawn on the face: ' + await pk());
  // it shows in Equipment instead, in a fourth section, with its picture
  const equip = async () => { await bar(); await p.click('#dock [data-act=equip]'); await p.waitForSelector('.modal .eslots'); const r = await p.evaluate(() => ({ n: document.querySelectorAll('.modal .eslots .slot').length, misc: document.querySelector('.modal .eslots .slot.misc').textContent, img: (document.querySelector('.modal .eslots .slot.misc img') || {}).src || '' })); await p.evaluate(() => window.Game.closeModal()); return r; };
  let eq = await equip(); assert.strictEqual(eq.n, 4, 'Equipment has four sections: weapon, armor, charm, misc'); assert.ok(/Regular mask/.test(eq.misc) && /90 \/ 100/.test(eq.misc), 'Misc shows the regular mask: ' + eq.misc); assert.ok(/art\/icons\/mask_reg\.webp$/.test(eq.img), 'with its picture');
  // KF94: 100, and the better mask is never swapped away
  await p.evaluate(() => { window.Game.cur().heroes[1].mask = ''; }); await p.locator('#party .card').nth(1).locator('.figure').click({ force: true }); await p.waitForTimeout(200); if (!(await p.locator('#dock [data-act=equip]').count())) await p.locator('#party .card').nth(1).locator('.figure').click({ force: true }); await p.click('#dock [data-act=equip]'); assert.ok(/no misc item/.test(await p.textContent('.modal .eslots .slot.misc')), 'a student without a mask: empty Misc section'); await p.evaluate(() => window.Game.closeModal()); await p.locator('#party .card').first().locator('.figure').click({ force: true }); await p.waitForTimeout(200);
  await openItems(); await p.click('.modal [data-act=buyMask][data-v=kf]'); await p.waitForTimeout(300); h = await H(); assert.strictEqual(h.gold, 75, 'the KF94 mask costs 75'); assert.strictEqual(h.health, 100, 'KF94 mask: 100'); assert.strictEqual(h.maxHp, clean.maxHp, 'fight health is full');
  assert.strictEqual(await p.locator('.modal [data-act=buyMask][data-v=reg]').textContent(), 'Has better'); assert.strictEqual(await p.evaluate(() => window.__game.buyMask(window.__game.cur().heroes[0], 'reg')), false, 'the regular mask cannot replace the KF94');
  await leave(); assert.strictEqual(await bar(), '100 / 100'); assert.ok(!/\|(reg|kf)$/.test(await pk()), 'no mask on the face'); eq = await equip(); assert.ok(/KF94 mask/.test(eq.misc) && /mask_kf\.webp$/.test(eq.img), 'Misc shows the KF94 mask with its picture');
  // undo takes the purchase back
  await p.click('[data-act=undoLast]'); await p.waitForTimeout(250); h = await H(); assert.strictEqual(h.gold, 150, 'undo gives the gold back'); assert.strictEqual(h.mask, 'reg', 'and the earlier mask');
  // other students are untouched, and nothing but gold and the mask changed
  const o = await H(1); assert.strictEqual(o.health, 85); assert.strictEqual(o.mask, ''); assert.strictEqual(h.score, clean.score); assert.strictEqual(h.level, clean.level);
  // kept after closing and opening the game; worn only while the air is dusty
  await p.reload(); await p.waitForSelector('.opening [data-act=switchClass], #party .card'); if (await p.locator('.opening [data-act=switchClass]').count()) await p.click('.opening [data-act=switchClass]'); await p.waitForSelector('#party .card'); await p.waitForTimeout(400);
  assert.strictEqual((await H()).mask, 'reg', 'the mask is kept in the save');
  await wx('normal'); h = await H(); assert.strictEqual(h.health, 100, 'clean air: everyone is at 100'); assert.strictEqual((await H(1)).health, 100); assert.strictEqual(h.maxHp, clean.maxHp); eq = await equip(); assert.ok(/Regular mask/.test(eq.misc) && !/in use today/.test(eq.misc), 'still owned in clean air, not in use');
  // a save without masks opens as before
  const old = await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('h9rpg.v1')); Object.values(s.classes).forEach(c => c.heroes.forEach(h => { delete h.mask; })); localStorage.setItem('h9rpg.v1', JSON.stringify(s)); return true; });
  await p.reload(); await p.waitForSelector('.opening [data-act=switchClass], #party .card'); if (await p.locator('.opening [data-act=switchClass]').count()) await p.click('.opening [data-act=switchClass]'); await p.waitForSelector('#party .card');
  assert.strictEqual(await p.evaluate(() => window.Game.cur().heroes.filter(h => 'mask' in h).length), 0, 'an older save gets no mask field');
  assert.deepStrictEqual(errs, [], 'no page errors: ' + errs.join(' | '));
  console.log('ALL HEALTH AND MASK CHECKS PASSED'); await b.close(); process.exit(0);
})().catch(e => { console.error('t27 FAILED:', e.message); process.exit(1); });
