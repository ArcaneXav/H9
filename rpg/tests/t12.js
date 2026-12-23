/* Seasons, day and night, the quick score update, Simple effects and save compatibility of the five-task round.
   node t12.js [--plant]  (--plant breaks the quick update on purpose: the test must then fail) */
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const { spawn } = require('child_process');
const assert = require('assert');
const DIR = process.env.TOWN_DIR || '/mnt/project-files/h9-rpg-town/', OLD = process.env.BASE_DIR || '', plant = process.argv.includes('--plant'), SHOTS = process.env.SHOTS || '';
const srv = [spawn('python3', ['-m', 'http.server', '8777', '--bind', '127.0.0.1', '--directory', DIR], { stdio: 'ignore' })];
if (OLD) srv.push(spawn('python3', ['-m', 'http.server', '8778', '--bind', '127.0.0.1', '--directory', OLD], { stdio: 'ignore' }));
process.on('exit', () => srv.forEach(s => s.kill()));
(async () => {
  await new Promise(r => setTimeout(r, 1200));
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } }); const p = await ctx.newPage(); await require('./nowx')(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message)); const reqs = []; p.on('request', r => { if (/town-/.test(r.url())) reqs.push(r.url().split('/').pop()); });
  await p.goto('http://127.0.0.1:8777/index.html'); await p.click('[data-act=demo]'); await p.waitForTimeout(500);
  // seasons: each season has its own picture of the same square; only the current one is fetched
  const shownNow = await p.evaluate(() => window.Sky.cur.season.toLowerCase()); assert.deepStrictEqual([...new Set(reqs)], ['town-' + shownNow + '.jpg'], 'only the picture of the season on screen is loaded');
  // the rest of this part is about the game's own calendar, so the class is put on "Game calendar"
  await p.evaluate(() => { window.__game.cur().settings.sky = { mode: 'game' }; window.Game.save(); window.Game.render(); });
  const bg = () => p.evaluate(() => getComputedStyle(document.querySelector('#scene'), '::after').backgroundImage.split('/').pop().replace(/[")]/g, ''));
  const seen = {};
  for (const [s, day] of [['Spring', 1], ['Summer', 2], ['Autumn', 3], ['Winter', 4]]) {
    await p.evaluate(([s, day]) => { const g = window.__game, c = g.cur(); c.session = day < 3 ? 1 : 2; c.lessonStart = day % 2 ? 0 : Date.now() - g.LESSON_MS * 0.6; window.Game.render(); }, [s, day]);
    assert.strictEqual(await p.evaluate(() => document.querySelector('#stage').dataset.season), s, 'the town shows ' + s);
    seen[s] = await bg(); assert.strictEqual(seen[s], 'town-' + s.toLowerCase() + '.jpg', s + ' uses its own picture');
    assert.ok(await p.evaluate(u => { const i = new Image(); i.src = 'art/' + u; return i.decode().then(() => i.naturalWidth === 1920 && i.naturalHeight >= 1080, () => false); }, seen[s]), s + ' picture loads at 1920 wide');
    if (SHOTS) { await p.waitForTimeout(700); await p.screenshot({ path: SHOTS + 'season_' + s + '.png' }); }
  }
  assert.strictEqual(new Set(Object.values(seen)).size, 4, 'four different pictures');
  // day and night still tint the town on top of the season picture
  const tints = new Set();
  for (const k of ['dawn', 'morning', 'midday', 'afternoon', 'evening', 'night']) { tints.add(await p.evaluate(k => { const st = document.querySelector('#stage'); st.dataset.time = k; const t = document.querySelector('#tint'); t.style.transition = 'none'; return getComputedStyle(t).backgroundColor; }, k)); }
  assert.ok(tints.size >= 5, 'the day and night light still changes over the lesson (' + tints.size + ' different lights)');
  assert.ok(await p.evaluate(() => { const g = window.__game, c = g.cur(); c.lessonStart = Date.now() - g.LESSON_MS * 0.97; window.Game.render(); return document.querySelector('#stage').dataset.time; }) !== 'dawn', 'late in the lesson it is no longer dawn');
  await p.evaluate(() => { const c = window.__game.cur(); c.session = 1; c.lessonStart = 0; window.Game.save(); window.Game.render(); });
  // quick score update: the same card elements stay, only the clicked card changes, and everything shown is right
  await p.evaluate(() => { [...document.querySelectorAll('#party .card')].forEach((c, i) => { c.__mark = i; }); });
  if (plant) await p.evaluate(() => { const o = Element.prototype.replaceChild; Element.prototype.replaceChild = function (n, old) { if (this.id === 'party') return old; return o.call(this, n, old); }; });
  const id2 = await p.evaluate(() => window.__game.cur().heroes[2].id);
  await p.click(`#party .pmb.add1[data-id="${id2}"]`); await p.click(`#party .pmb.add1[data-id="${id2}"]`);
  let st = await p.evaluate(id => ({ kept: [...document.querySelectorAll('#party .card')].filter(c => c.__mark !== undefined).length, sc: document.querySelector(`#party .card[data-id="${id}"] .sc`).textContent, sel: document.querySelectorAll('#party .card.sel').length, selId: document.querySelector('#party .card.sel').dataset.id, model: window.__game.cur().heroes[2].score }), id2);
  assert.strictEqual(st.model, 2, 'two clicks, two points'); assert.strictEqual(st.sc, '2', 'the card shows the new score');
  assert.ok(st.kept >= 6, 'the other cards were left alone (quick path), kept ' + st.kept); assert.strictEqual(st.sel, 1, 'one student is picked'); assert.strictEqual(st.selId, id2, 'the clicked student is picked');
  const id5 = await p.evaluate(() => window.__game.cur().heroes[5].id);
  for (let i = 0; i < 6; i++) await p.click(`#party .pmb.sub1[data-id="${id5}"]`);
  st = await p.evaluate(id => { const card = document.querySelector(`#party .card[data-id="${id}"]`); return { sc: card.querySelector('.sc').textContent, neg: card.querySelector('.sc').classList.contains('neg'), cond: card.querySelector('.cond') && card.querySelector('.cond').dataset.cond, hurt: window.__game.cur().heroes[5].hurt, nmFont: card.querySelector('.nm').style.height }; }, id5);
  assert.ok(/6/.test(st.sc) && st.neg, 'minus six is shown as a signed score: ' + st.sc); assert.strictEqual(st.cond, 'injured', 'the gentle injured cue appears'); assert.ok(st.nmFont, 'the name plate keeps its fitted size');
  await p.click('#undoBtn'); assert.strictEqual(await p.evaluate(() => window.__game.cur().heroes[5].score), -5, 'undo takes one click back');
  assert.strictEqual(await p.evaluate(id => document.querySelector(`#party .card[data-id="${id}"] .sc`).textContent.replace('−', '-'), id5), '-5', 'the card follows the undo');
  // a look change (other picture) rebuilds the row properly
  await p.evaluate(() => { const h = window.__game.cur().heroes[0]; h.hair = 'twintails'; h.cls = 'priest'; h.gender = 'f'; window.Game.render(); });
  assert.ok(await p.evaluate(() => document.querySelector('#party .card canvas.paint').getAttribute('data-pk').startsWith('priest_f_twintails')), 'a new look shows the new picture');
  // warnings and strikes never on the public screen
  assert.ok(!/warning|strike/i.test(await p.evaluate(() => document.querySelector('#stage').textContent + document.querySelector('#dock').textContent)), 'no warning or strike words on the class screen');
  // Simple effects: nothing moves in the town
  await p.evaluate(() => { document.querySelector('[data-act=settings]').click(); [...document.querySelectorAll('.modal button')].find(x => /^Simple/.test(x.textContent.trim())).click(); window.Game.closeModal(); });
  await p.waitForTimeout(3500);   // score pop-ups and the slow light change finish
  const run = await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').map(a => (a.effect.target.id || a.effect.target.className) + ':' + (a.animationName || a.transitionProperty)));
  assert.deepStrictEqual(run, [], 'Simple effects: nothing keeps moving in the town');
  assert.strictEqual(await p.evaluate(() => getComputedStyle(document.querySelector('.card .figure')).filter), 'none', 'Simple effects: no soft shadow filter');
  await p.click(`#party .pmb.add1[data-id="${id2}"]`); assert.strictEqual(await p.evaluate(() => window.__game.cur().heroes[2].score), 3, 'scoring works in Simple effects');
  // save compatibility: the save written by this build opens in the build before it, and its save opens here
  const saved = await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))));
  if (OLD) {
    const ctx2 = await b.newContext({ viewport: { width: 1366, height: 768 } }); const o = await ctx2.newPage(); await require('./nowx')(o); const e2 = []; o.on('pageerror', e => e2.push(e.message));
    await o.goto('http://127.0.0.1:8778/index.html'); await o.evaluate(s => { const d = JSON.parse(s); Object.keys(d).forEach(k => localStorage.setItem(k, d[k])); }, saved); await o.reload();
    await o.click('.opening [data-act=switchClass][data-code=DEMO], .tile[data-code=DEMO]'); await o.waitForTimeout(400);
    const os = await o.evaluate(() => { const c = window.__game.cur(); return { n: c.heroes.length, s2: c.heroes[2].score, s5: c.heroes[5].score, cards: document.querySelectorAll('#party .card').length }; });
    assert.deepStrictEqual(os, { n: 8, s2: 3, s5: -5, cards: 8 }, 'the previous build opens a save from this build'); assert.deepStrictEqual(e2, [], 'previous build: no errors');
    await o.click('#party .pmb.add1 >> nth=0'); const back = await o.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))));
    const ctx3 = await b.newContext({ viewport: { width: 1366, height: 768 } }); const n = await ctx3.newPage(); await require('./nowx')(n); const e3 = []; n.on('pageerror', e => e3.push(e.message));
    await n.goto('http://127.0.0.1:8777/index.html'); await n.evaluate(s => { const d = JSON.parse(s); Object.keys(d).forEach(k => localStorage.setItem(k, d[k])); }, back); await n.reload(); await n.click('.opening [data-act=switchClass][data-code=DEMO], .tile[data-code=DEMO]'); await n.waitForTimeout(400);
    const ns = await n.evaluate(() => { const c = window.__game.cur(); return { n: c.heroes.length, s2: c.heroes[2].score, shop: c.settings.shop, hair: c.heroes[0].hair, cards: document.querySelectorAll('#party .card canvas.paint').length }; });
    assert.deepStrictEqual(ns, { n: 8, s2: 3, shop: true, hair: 'twintails', cards: 8 }, 'this build opens the save after the previous build touched it'); assert.deepStrictEqual(e3, [], 'no errors after the round trip');
  }
  assert.deepStrictEqual(errs, [], 'no page errors');
  console.log('ALL SEASON, QUICK UPDATE AND SAVE CHECKS PASSED' + (OLD ? '' : ' (previous build not given: round trip skipped)'));
  await b.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
