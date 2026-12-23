// t19: stage 6. Rule from the teacher (2026-12-22): "After I change a screen, a test clicks every button on that screen."
// Also: multiply all ticked names, levels only from Special Training, the guard and the RPG message window.
//   node t19.js [--plant-dead] [--plant-level]     (each plant must make the test fail)
const { chromium } = require('playwright'); const assert = require('assert'); const { spawn } = require('child_process');
const DIR = process.env.TOWN_DIR || '/mnt/project-files/h9-rpg-town/', SHOTS = process.env.SHOTS || '';
const plantDead = process.argv.includes('--plant-dead'), plantLevel = process.argv.includes('--plant-level');
const srv = spawn('python3', ['-m', 'http.server', '8798', '--bind', '127.0.0.1', '--directory', DIR], { stdio: 'ignore' }); process.on('exit', () => srv.kill());
(async () => { await new Promise(r => setTimeout(r, 1200)); const errs = [];
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); await require('./nowx')(p); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8798/index.html'); await p.click('[data-act=demo]'); await p.waitForSelector('#party .card');
  await p.evaluate(() => document.body.classList.add('lowfx'));                    // no typing or idle turning: every click is judged on a still page
  const save0 = await p.evaluate(() => localStorage.getItem('h9rpg.v1'));
  const reset = async () => { await p.evaluate(s => { localStorage.setItem('h9rpg.v1', s); }, save0); await p.reload(); await p.waitForSelector('.opening [data-act=switchClass], #party .card'); if (await p.locator('.opening [data-act=switchClass]').count()) await p.click('.opening [data-act=switchClass]'); await p.waitForSelector('#party .card'); await p.evaluate(() => document.body.classList.add('lowfx')); };
  // what a click may change: the page itself, or the saved class
  const snap = () => p.evaluate(() => { const cv = document.querySelector('#wheelCv'); return document.querySelector('#app, body').innerHTML.replace(/data-done="[^"]*"/g, '') + '|' + localStorage.getItem('h9rpg.v1').replace(/"savedAt":\d+/, '') + '|' + (window.__wheel && window.__wheel.state() ? JSON.stringify(window.__wheel.state()) : '') + '|' + (cv ? 1 : 0) + '|' + (document.fullscreenElement ? 1 : 0); });
  /* Open a screen, list every enabled button in `scope`, then for each one: fresh page, open the screen again, click it, and require that something changed. */
  async function clickAll(name, open, scope) {
    await reset(); await open(); const n = await p.locator(scope + ' button:not([disabled])').count(); assert.ok(n > 0, name + ': no buttons found'); const dead = [], seen = [];
    for (let i = 0; i < n; i++) { await reset(); await open(); const btn = p.locator(scope + ' button:not([disabled])').nth(i);
      const label = await btn.evaluate(e => (e.dataset.act || '?') + (e.dataset.v ? ':' + e.dataset.v : '') + (e.dataset.k ? ':' + e.dataset.k : '') + ' "' + e.textContent.trim().slice(0, 18) + '"');
      if (plantDead && /wheelShuffle/.test(label)) await btn.evaluate(e => { e.dataset.act = 'noSuchAction'; });
      const isOn = await btn.evaluate(e => e.classList.contains('on'));   // a tab that is already chosen may rightly do nothing; it is still clicked
      const before = await snap(); await btn.click(); await p.waitForTimeout(/wheelSpin/.test(label) ? 2300 : 60); const after = await snap(); seen.push(label); if (after === before && !isOn) dead.push(label); }
    assert.deepStrictEqual(dead, [], name + ': buttons that did nothing when clicked');
    console.log('  ' + name + ': ' + n + ' buttons clicked, all did something'); return seen;
  }
  const openWheel = async () => { await p.click('#top [data-k=map]'); await p.click('.modal [data-act=wheel], .modal [data-k=wheel]'); await p.waitForSelector('#wheelCv'); const id = await p.evaluate(() => window.__game.cur().heroes.map(h => h.id)); for (const i of [0, 1, 2]) await p.click(`.wrow[data-wid="${id[i]}"] [data-act=wheelToggle]`); await p.click('[data-act=wheelMult][data-v="1"]:not([disabled]) >> nth=0'); };
  const openRemoved = async () => { await openWon(); await p.click('[data-act=wheelRemoveOne]'); await p.waitForSelector('[data-act=wheelReset]:not([disabled])'); };
  const openWon = async () => { await openWheel(); await p.evaluate(() => window.__wheel.spin(true)); await p.waitForSelector('#wheelWinner'); };
  const openMap = async () => { await p.click('#top [data-k=town]'); await p.click('.modal [data-act=townmap]'); await p.waitForSelector('#townMap:not([hidden]) #mapGuard'); };
  const openRemark = async () => { await openMap(); await p.click('#mapGuard'); await p.waitForSelector('#remark .rpgbox'); };
  const openTown = async () => { await p.click('#top [data-k=town]'); await p.waitForSelector('.modal'); };
  const openShop = async () => { await openTown(); await p.click('.modal [data-k=shop], .modal [data-act=shop]'); await p.waitForSelector('#shopList'); await p.click('.modal [data-act=shopGold][data-v="50"]'); };
  const openDock = async () => { await p.evaluate(() => { const h = window.__game.cur().heroes[0]; h.score = 6; h.peak = 6; h.lifetime = 6; window.Game.save(); window.Game.render(); }); await p.click('#party .card >> nth=0 >> .figure', { force: true }); await p.waitForSelector('[data-act=trainOpen]'); };
  const w = await clickAll('Wheel of Destiny', openWheel, '.modal.wheelm'); assert.ok(w.some(l => /wheelMultAll:1/.test(l)) && w.some(l => /wheelAll/.test(l)) && w.some(l => /wheelNone/.test(l)) && w.some(l => /wheelSpin/.test(l)) && w.some(l => /wheelShuffle|noSuchAction/.test(l)), 'the wheel list has the expected buttons: ' + w.join(', '));
  await clickAll('Wheel after a spin', openWon, '.modal.wheelm #wheelTop');
  const w2 = await clickAll('Wheel after removing a name', openRemoved, '.modal.wheelm .wheelleft'); assert.ok(w2.some(l => /wheelReset/.test(l)), 'Put removed names back is clicked');
  await clickAll('Town Map', openMap, '#townMap');
  await clickAll('Town remark window', openRemark, '#remark');
  await clickAll('Town menu', openTown, '.modal');
  await clickAll('Shop', openShop, '.modal');
  await clickAll('Student strip (train, special, exchange)', openDock, '#dock');
  // ---- multiply all ticked names
  await reset(); const saveW = await p.evaluate(() => localStorage.getItem('h9rpg.v1')); await p.click('#top [data-k=map]'); await p.click('.modal [data-act=wheel], .modal [data-k=wheel]'); await p.waitForSelector('#wheelCv');
  const ids = await p.evaluate(() => window.__game.cur().heroes.map(h => h.id));
  for (const i of [0, 1, 2]) await p.click(`.wrow[data-wid="${ids[i]}"] [data-act=wheelToggle]`);
  for (let k = 0; k < 3; k++) await p.click('[data-act=wheelMultAll][data-v="1"]');
  let st = await p.evaluate(() => window.__wheel.state());
  assert.deepStrictEqual(ids.map(id => st.mult[id]), [4, 4, 4, 1, 1, 1, 1, 1], 'three + clicks: the three ticked names are x4, the others untouched'); assert.strictEqual(st.entries.length, 12, '3 names x 4'); assert.strictEqual((await p.textContent('#wheelAllM')).trim(), '×4');
  await p.click(`.wrow[data-wid="${ids[1]}"] [data-act=wheelMult][data-v="1"]`); assert.strictEqual((await p.textContent('#wheelAllM')).trim(), 'mixed', 'different multipliers read "mixed"');
  await p.click('[data-act=wheelMultAll][data-v="1"]'); st = await p.evaluate(() => window.__wheel.state()); assert.deepStrictEqual(ids.slice(0, 3).map(id => st.mult[id]), [5, 5, 5], 'from mixed, + brings all to the highest'); assert.strictEqual(st.entries.length, 15);
  for (let k = 0; k < 12; k++) if (await p.locator('[data-act=wheelMultAll][data-v="1"]:not([disabled])').count()) await p.click('[data-act=wheelMultAll][data-v="1"]');
  st = await p.evaluate(() => window.__wheel.state()); assert.deepStrictEqual(ids.slice(0, 3).map(id => st.mult[id]), [10, 10, 10], 'never above x10'); assert.strictEqual(st.entries.length, 30);
  await p.click('[data-act=wheelAll]'); await p.click('[data-act=wheelMultAll][data-v="-1"]'); st = await p.evaluate(() => window.__wheel.state()); assert.strictEqual(st.entries.length, 8 * 1, 'mixed then −: all drop to the lowest (x1): ' + st.entries.length);
  if (SHOTS) { for (let k = 0; k < 2; k++) await p.click('[data-act=wheelMultAll][data-v="1"]'); await p.waitForTimeout(500); await p.screenshot({ path: SHOTS + 'wheel.png' }); await p.evaluate(() => window.__wheel.spin(true)); await p.waitForSelector('#wheelWinner'); await p.waitForTimeout(500); await p.screenshot({ path: SHOTS + 'winner.png' }); }
  assert.strictEqual(await p.evaluate(() => localStorage.getItem('h9rpg.v1')), saveW, 'the wheel still saves nothing');
  // ---- levels only from Special Training
  await reset(); const lv = () => p.evaluate(() => window.__game.cur().heroes.map(h => h.level));
  const lv0 = await lv(); for (let k = 0; k < 12; k++) await p.click('#party .card >> nth=0 >> .pmb.add1');
  assert.deepStrictEqual(await lv(), lv0, '12 points alone give no level');
  await p.evaluate(plant => { const G = window.Game, c = window.__game.cur(); c.heroes.forEach(h => { G.addXp(h, 500); if (plant) h.level++; }); G.save(); G.render(); }, plantLevel);
  assert.deepStrictEqual(await lv(), lv0, 'fight rewards (old XP) give no level'); assert.ok((await p.evaluate(() => window.__game.cur().heroes[1].gold)) >= 5000, 'fight rewards pay gold instead');
  if (!(await p.locator('#dock [data-act=trainOpen]').count())) await p.click('#party .card >> nth=0 >> .figure', { force: true }); await p.waitForSelector('#dock [data-act=trainOpen]'); await p.click('[data-act=trainOpen]:not([data-k=special])'); await p.click('[data-act=trainGo] >> nth=0'); assert.deepStrictEqual(await lv(), lv0, 'ordinary training (1 point) gives no level');
  const h0 = await p.evaluate(() => { const h = window.__game.cur().heroes[0]; return { str: h.str, arc: h.arc, score: h.score, spent: h.spent }; });
  await p.click('[data-act=trainOpen][data-k=special]'); await p.click('[data-act=trainGo] >> nth=0'); const l1 = await lv(); assert.strictEqual(l1[0], lv0[0] + 1, 'one finished Special Training = exactly one level'); assert.deepStrictEqual(l1.slice(1), lv0.slice(1), 'only that student');
  const h1 = await p.evaluate(() => { const h = window.__game.cur().heroes[0]; return { score: h.score, spent: h.spent }; }); assert.strictEqual(h1.score, h0.score, 'the class score is untouched'); assert.strictEqual(h1.spent, h0.spent + 5, 'it costs five points');
  await p.click('[data-act=trainOpen][data-k=special]'); await p.click('[data-act=trainGo] >> nth=0'); assert.strictEqual((await lv())[0], lv0[0] + 2, 'a second Special Training = a second level');
  await p.click('#undoBtn'); assert.strictEqual((await lv())[0], lv0[0] + 1, 'Undo takes the level back');
  await p.click('[data-act=trainOpen][data-k=special]'); await p.click('[data-act=trainGo] >> nth=0'); assert.strictEqual((await lv())[0], lv0[0] + 2, 'and it can be earned again');
  assert.strictEqual(await p.locator('[data-act=trainOpen][data-k=special]:not([disabled])').count(), 0, 'with one point left (12 - 1 - 5 - 5), Special Training is off');
  // ---- the guard and the message window
  await reset();
  // 2026-12-23 James: the guard is removed from the town picture in every season; he still speaks in the message window
  for (const se of ['Spring', 'Summer', 'Autumn', 'Winter']) { await p.evaluate(se => { window.__game.cur().settings.sky = { mode: 'manual', season: se, wx: 'normal' }; window.Game.render(); }, se); const n = await p.evaluate(() => document.querySelectorAll('#gateGuard, #stage img[src*="npc-guard"]').length); assert.strictEqual(n, 0, 'no guard figure in the town in ' + se); }
  await p.evaluate(() => { delete window.__game.cur().settings.sky; window.Game.render(); });
  await p.evaluate(() => window.TownExt.act('guard')); assert.strictEqual(await p.locator('#remark').count(), 0, 'no message window over the normal town background');
  await openMap(); assert.strictEqual(await p.locator('#remark').count(), 0, 'the map alone shows no message window');
  if (process.argv.includes('--plant-spot')) await p.evaluate(() => { window.__town.SPOT.x = 300; window.dispatchEvent(new Event('resize')); });
  const gate = async (label) => { const g = await p.locator('#mapGuard').boundingBox(), v = await p.locator('#townMap').boundingBox(), s = Math.max(v.width / 1920, v.height / 1084), px = (g.x + g.width / 2 - v.x - (v.width - 1920 * s) / 2) / s, py = (g.y + g.height - v.y - (v.height - 1084 * s)) / s;
    assert.ok(g.y >= v.y && g.y + g.height <= v.y + v.height && g.x >= v.x && g.x + g.width <= v.x + v.width, 'the guard is fully in view ' + label); assert.ok(px > 1110 && px < 1215 && py > 800 && py < 960, 'the guard stands in the gate of the picture ' + label + ': ' + Math.round(px) + ', ' + Math.round(py)); assert.ok(g.height >= 44, 'big enough to click ' + label); };
  await gate('at 1366 x 768'); for (const [w, h] of [[1920, 1080], [1280, 720], [1024, 768]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(150); await gate('at ' + w + ' x ' + h); } await p.setViewportSize({ width: 1366, height: 768 }); await p.waitForTimeout(150);
  await p.click('#mapGuard'); assert.strictEqual(await p.getAttribute('#remark', 'data-who'), 'Guard', 'a click on the guard opens his message window');
  { const r = await p.locator('#remark .rpgbox').boundingBox(), g = await p.locator('#mapGuard').boundingBox(); assert.ok(r.y + r.height <= g.y || r.y >= g.y + g.height, 'the window does not cover the guard'); }
  assert.ok(await p.locator('#remark .rface img').evaluate(async i => { try { await i.decode(); } catch (e) { return false; } return i.complete && i.naturalWidth > 50; }), 'the speaker picture loads');   // waits for the file: it is fetched at the click
  const faces = await p.evaluate(async () => { const out = []; for (const w of [...new Set(window.__town.LINES.map(l => l.who))]) { const f = { Guard: 'guard', Bard: 'bard', Scholar: 'scholar', Gatekeeper: 'gatekeeper', Baker: 'baker', Innkeeper: 'innkeeper', 'Flower seller': 'flower' }[w]; const r = f ? await fetch('art/npc-' + f + '.webp') : { ok: false }; out.push([w, r.ok]); } return out; });
  assert.ok(faces.every(f => f[1]) && faces.length >= 7, 'every speaker has a picture: ' + JSON.stringify(faces));
  const rb = await p.locator('#remark .rpgbox').boundingBox();
  // 2026-12-23 James: close-up portraits painted for the text box. Each speaker has one, it loads, it is square and fills the frame without being cut
  if (process.argv.includes('--plant-crop')) await p.evaluate(() => { document.querySelector('#remark .rface img').style.height = '160%'; });
  const heads = await p.evaluate(async () => { const out = [], fr = document.querySelector('#remark .rface'), im = fr.querySelector('img'), F = fr.getBoundingClientRect(), src0 = im.getAttribute('src');
    for (const f of ['guard', 'bard', 'scholar', 'gatekeeper', 'baker', 'innkeeper', 'flower']) { im.src = 'art/face-' + f + '.webp'; let ok = true; try { await im.decode(); } catch (e) { ok = false; } const R = im.getBoundingClientRect();
      out.push([f, ok && im.naturalWidth === im.naturalHeight && im.naturalWidth >= 200, getComputedStyle(im).objectFit, R.top >= F.top - 1 && R.bottom <= F.bottom + 1 && R.left >= F.left - 1 && R.right <= F.right + 1, Math.round(F.width)]); }
    im.src = src0; return [src0, out]; });
  assert.ok(/art\/face-guard\.webp$/.test(heads[0]), 'the guard speaks with his close-up portrait: ' + heads[0]);
  for (const h of heads[1]) assert.ok(h[1] && h[2] === 'contain' && h[3] && h[4] >= 120, 'the portrait of the ' + h[0] + ' loads, is square and shows whole in the frame: ' + JSON.stringify(h));
  // season versions of the map: the picture follows the season, heavy snow uses the winter one, and the guard stays in the gate
  for (const [se, wx, file] of [['Spring', 'normal', 'town-map.jpg'], ['Summer', 'normal', 'town-map-summer.jpg'], ['Autumn', 'normal', 'town-map-autumn.jpg'], ['Winter', 'normal', 'town-map-winter.jpg'], ['Summer', 'hsnow', 'town-map-winter.jpg']]) {
    await p.evaluate(([se, wx]) => { window.__game.cur().settings.sky = { mode: 'manual', season: se, wx }; window.Game.render(); }, [se, wx]); if (process.argv.includes('--plant-season') && se === 'Autumn') await p.evaluate(() => { document.body.dataset.season = 'Spring'; });
    const bg = await p.evaluate(() => getComputedStyle(document.querySelector('#townMap')).backgroundImage); assert.ok(bg.includes('/' + file), 'the map in ' + se + ' / ' + wx + ' shows ' + file + ': ' + bg); assert.ok((await (await p.request.get(bg.slice(5, -2))).body()).length > 100000, file + ' loads'); await gate('in ' + se); }
  await p.evaluate(() => { delete window.__game.cur().settings.sky; window.Game.render(); });
  if (process.argv.includes('--plant-face')) await p.evaluate(() => { const f = document.querySelector('#remark .rface'); f.style.top = '-30px'; });
  const fb = await p.locator('#remark .rface').boundingBox(); assert.ok(fb.x >= rb.x && fb.y >= rb.y && fb.x + fb.width <= rb.x + rb.width && fb.y + fb.height <= rb.y + rb.height, "the speaker's picture is fully inside the window: " + JSON.stringify([fb, rb]));
  await p.setViewportSize({ width: 1920, height: 1080 }); await p.waitForTimeout(200); assert.strictEqual(await p.locator('#stage img[src*="npc-guard"]').count(), 0, 'no guard figure in the town at 1920 x 1080 either'); await p.setViewportSize({ width: 1366, height: 768 }); await p.waitForTimeout(200);
  if (SHOTS) await p.screenshot({ path: SHOTS + 'remark.png' });
  await reset(); assert.strictEqual(await p.evaluate(() => { window.Game && document.querySelector('[data-act=home]'); return 1; }), 1);
  assert.deepStrictEqual(errs, [], 'no page errors'); console.log('ALL STAGE 6 CHECKS PASSED'); await b.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message.slice(0, 700)); process.exit(1); });
