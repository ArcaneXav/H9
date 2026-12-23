// Town update: the classroom screen, the two ledgers, fatigue, guests, end of class, old saves.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('assert');
const fs = require('fs');
const URL = 'file:///mnt/project-files/h9-rpg-town/index.html';
const OLD = 'file:///mnt/project-files/h9-rpg/index.html';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
  const p = await ctx.newPage(); await require('./nowx')(p);
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  const hero = i => p.evaluate(k => { const h = window.__game.cur().heroes[k]; return { score: h.score, peak: h.peak, spent: h.spent, ts: window.__game.toSpend(h), hurt: h.hurt, level: h.level, xp: h.xp, str: h.str, arc: h.arc, def: h.def, agi: h.agi, vit: h.vit, gold: h.gold, comp: h.compliments, name: h.name }; }, i);
  const plus = (i, n = 1) => (async () => { for (let k = 0; k < n; k++) await p.click(`.card >> nth=${i} >> [data-act=plus]`); })();
  const minus = (i, n = 1) => (async () => { for (let k = 0; k < n; k++) await p.click(`.card >> nth=${i} >> [data-act=minus]`); })();
  const fits = () => p.evaluate(() => { const r = [...document.querySelectorAll('.card .plate')].map(e => e.getBoundingClientRect()); const tops = new Set(r.map(x => Math.round(x.top)));
    const btn = [...document.querySelectorAll('.pmb')].map(e => e.getBoundingClientRect());
    return { oneRow: tops.size === 1, inside: r.every(x => x.left >= -1 && x.right <= window.innerWidth + 1), overlap: r.some((x, i) => i && x.left < r[i - 1].right - 1), minBtn: Math.round(Math.min(...btn.map(x => Math.min(x.width, x.height)))),
      names: [...document.querySelectorAll('.nm')].every(e => e.getBoundingClientRect().height >= 12 && parseFloat(getComputedStyle(e).fontSize) >= 9 && e.scrollWidth <= e.clientWidth + 1), noScroll: document.documentElement.scrollWidth <= window.innerWidth,
      top: document.querySelector('#top').scrollWidth <= document.querySelector('#top').clientWidth + 1, dock: document.querySelector('#dock').getBoundingClientRect().bottom <= window.innerHeight + 1 }; });

  await p.goto(URL); await p.click('[data-act=demo]');
  // ---- the screen
  for (const a of ['teams', 'standings', 'endSession', 'settings', 'fullscreen', 'undoLast']) assert.strictEqual(await p.locator(`[data-act=${a}]:visible`).count(), 1, 'control shown: ' + a);
  for (const k of ['town', 'map', 'arena']) assert.strictEqual(await p.locator(`#top [data-k=${k}]:visible`).count(), 1, 'place shown: ' + k);
  assert.ok(/Day 1 · (Spring|Summer|Fall|Winter) · (Dawn|Morning)/.test(await p.textContent('#daypill')), 'day badge: ' + await p.textContent('#daypill'));
  assert.ok((await p.textContent('#cloud')).length > 0, 'save status shown');
  assert.strictEqual(await p.locator('.card').count(), 8, '8 demo students'); assert.strictEqual(await p.locator('.card .pm').count(), 8, 'each has − score +');
  assert.ok(await p.evaluate(() => { const i = new Image(); i.src = 'art/town-spring.jpg'; return i.decode().then(() => i.naturalWidth === 1920, () => false); }), 'town picture loads');
  assert.strictEqual(await p.locator('.card canvas.paint').count(), 8, 'every demo student has a painted figure');
  // ---- quick plus and minus, score against spending (James's example: earn 5, spend 5, lose 3)
  await plus(0, 5);
  assert.deepStrictEqual((({ score, ts }) => ({ score, ts }))(await hero(0)), { score: 5, ts: 5 }, 'earn 5: score 5, 5 to spend');
  assert.strictEqual(await p.textContent('.card >> nth=0 >> .sc'), '5', 'score on the plate');
  assert.ok((await p.textContent('#dock .s-chip.spend')).includes('5 to spend'), 'strip says 5 to spend');
  const before = await hero(0);
  await p.click('[data-act=trainOpen][data-k=special]'); await p.click('[data-act=trainGo][data-k=str]');
  let h = await hero(0);
  assert.deepStrictEqual([h.score, h.ts, h.str - before.str], [5, 0, 6], 'special: spends 5, score stays 5, +6 STR');
  assert.strictEqual((h.arc - before.arc) + (h.def - before.def) + (h.agi - before.agi) + (h.vit - before.vit), 4, 'special: +2 to two other abilities');
  assert.strictEqual(await p.locator('[data-act=trainOpen][data-k=train]').isDisabled(), true, 'nothing to spend: Train is off');
  await minus(0, 3); h = await hero(0);
  assert.deepStrictEqual([h.score, h.ts, h.str, h.hurt], [2, 0, before.str + 6, false], 'lose 3: score 2, training stays, not tired');
  assert.strictEqual(await p.locator('.card >> nth=0 >> .cond').count(), 0, 'score above 0 is never shown as tired');
  await plus(0, 3); h = await hero(0); assert.deepStrictEqual([h.score, h.ts], [5, 0], 'next 3 points only restore the balance');
  await plus(0, 1); h = await hero(0); assert.deepStrictEqual([h.score, h.ts], [6, 1], 'only the fourth earns a new point to spend');
  // train, exchange, find an item
  await p.click('[data-act=trainOpen][data-k=train]'); await p.click('[data-act=trainGo][data-k=arc]'); const h2 = await hero(0);
  assert.deepStrictEqual([h2.arc - h.arc, h2.ts, h2.score], [2, 0, 6], 'train: +2 MAG for 1 point');
  await plus(0, 2); await p.click('[data-act=exchange]'); h = await hero(0);
  assert.ok(h.gold >= 45 && h.gold <= 55 && h.ts === 1 && h.score === 8, 'exchange: about 50 gold for 1 point: ' + JSON.stringify(h));
  await p.click('[data-act=equip]'); await p.click('[data-act=findItem]'); await p.waitForTimeout(200);
  assert.strictEqual(await p.evaluate(() => Object.keys(window.__game.cur().heroes[0].items).length), 1, 'look for an item gives one item');
  await p.evaluate(() => document.querySelectorAll('#fx .ov').forEach(o => o.remove()));
  // undo steps back through the last changes
  await plus(1, 2); await p.click('#undoBtn'); assert.strictEqual((await hero(1)).score, 1, 'undo takes back one click');
  await p.click('#undoBtn'); assert.strictEqual((await hero(1)).score, 0, 'undo again');
  await p.click('#undoBtn'); assert.strictEqual(await p.evaluate(() => Object.keys(window.__game.cur().heroes[0].items).length), 0, 'undo also takes back the item and gives the point back');
  assert.strictEqual((await hero(0)).ts, 1, 'point to spend is back');
  // ---- below zero: tired, then injured once, then recovered with a small loss
  await minus(2, 1); assert.strictEqual(await p.getAttribute('.card >> nth=2 >> .cond', 'data-cond'), 'tired', 'below 0 shows Tired');
  assert.strictEqual(await p.textContent('.card >> nth=2 >> .sc'), '−1', 'signed score');
  const pw0 = await p.evaluate(() => window.Game.power(window.__game.cur().heroes[3])), pwT = await p.evaluate(() => window.Game.power(window.__game.cur().heroes[2]));
  await minus(2, 4); h = await hero(2); assert.deepStrictEqual([h.score, h.hurt], [-5, true], 'crossing −5 injures');
  assert.strictEqual(await p.getAttribute('.card >> nth=2 >> .cond', 'data-cond'), 'injured', 'shows Injured');
  const statsAt = async () => { const x = await hero(2); return x.str + x.arc + x.def + x.agi + x.vit; };
  const s0 = await statsAt();
  await plus(2, 1); await minus(2, 1); await plus(2, 2); await minus(2, 2);
  assert.strictEqual(await statsAt(), s0, 'hovering around −5 does no more damage');
  await minus(2, 5); assert.strictEqual(await p.textContent('.card >> nth=2 >> .sc'), '−10', '−10 is readable');
  await plus(2, 10); h = await hero(2); assert.deepStrictEqual([h.score, h.hurt], [0, false], 'back to 0 clears the injury');
  assert.strictEqual(await statsAt(), s0 - 1, 'a small lasting loss after an injury');
  assert.strictEqual(await p.locator('.card >> nth=2 >> .cond').count(), 0, 'no badge at 0');
  assert.strictEqual((await hero(2)).ts, 0, 'no points to spend were earned on the way back up to 0');
  // teacher can heal freely
  await minus(3, 6); await p.click('.card >> nth=3'); if (!(await p.locator('[data-act=heroMore]').count())) await p.click('.card >> nth=3');
  await p.click('[data-act=heroMore]'); await p.click('[data-act=healHero]'); assert.strictEqual((await hero(3)).hurt, false, 'teacher heal clears the injury');
  assert.strictEqual(await p.getAttribute('.card >> nth=3 >> .cond', 'data-cond'), 'tired', 'still tired while below 0');
  // ---- roster: 12 students and 2 guests, all in one row
  await p.evaluate(() => { const g = window.__game, c = g.cur(); ['Maximilian', 'Seo-yeon', 'Li', 'Bartholomew'].forEach((n, i) => { const x = JSON.parse(JSON.stringify(c.heroes[4])); x.id = 'n' + i; x.name = n; x.score = 0; x.peak = 0; x.spent = 0; c.heroes.push(x); }); window.Game.save(); window.Game.render(); });
  await p.click('[data-act=settings]'); await p.click('.modal [data-act=roster]');
  assert.strictEqual(await p.locator('[data-act=addHero]').isDisabled(), true, '12 students: cannot add a 13th student');
  for (const n of ['Guest One', 'Guest Two']) { await p.click('[data-act=addGuest]'); await p.fill('#edName', n); await p.click('[data-act=edSave]'); }
  assert.strictEqual(await p.locator('[data-act=addGuest]').isDisabled(), true, '2 guests: cannot add a third');
  assert.ok((await p.textContent('.modal h2')).includes('12 of 12 students · 2 of 2 guests'), 'roster counts');
  await p.click('.modal [data-act=close]');
  assert.strictEqual(await p.locator('.card').count(), 14, '14 on screen');
  for (const [w, hh] of [[1366, 768], [1024, 768], [1280, 720], [1920, 1080]]) {
    await p.setViewportSize({ width: w, height: hh }); await p.waitForTimeout(250);
    const f = await fits(); assert.ok(f.oneRow && f.inside && !f.overlap && f.names && f.noScroll && f.top && f.dock && f.minBtn >= 18, `14 students fit in one row at ${w}x${hh}: ` + JSON.stringify(f));
    await p.screenshot({ path: `/tmp/town/shots/t8_14_${w}.png` });
  }
  await p.setViewportSize({ width: 1366, height: 768 });
  // ---- end of class: last chance to spend, thresholds 10 / 12 / 15, warnings kept off the big screen
  await p.evaluate(() => { const c = window.__game.cur(), set = (i, s) => { const x = c.heroes[i]; x.score = s; x.peak = Math.max(0, s); x.spent = 0; x.hurt = s <= -5; }; set(0, 15); set(1, 12); set(2, 10); set(3, 9); set(4, 11); set(5, 14); set(6, -5); set(7, -10); set(8, -4); set(12, 10); window.Game.save(); window.Game.render(); });
  const goldBefore = (await hero(0)).gold, lvl = (await hero(0)).level;
  await p.click('[data-act=endSession]');
  assert.ok((await p.textContent('.modal')).includes('Last chance to spend'), 'offers a last chance to spend');
  await p.click('.modal [data-act=close]'); assert.strictEqual((await hero(0)).score, 15, 'going back changes nothing');
  await p.click('[data-act=endSession]'); await p.click('[data-act=confirmOk]'); await p.waitForTimeout(200);
  await p.evaluate(() => document.querySelectorAll('#fx .ov').forEach(o => o.remove()));
  const sumText = await p.textContent('.modal');
  assert.ok(!/warning|strike/i.test(sumText.replace('Teacher review', '')), 'the class summary shows no warnings or strikes');
  let st = await p.evaluate(() => { const c = window.__game.cur(); return { n: c.heroes.length, guests: c.heroes.filter(x => x.guest).length, comps: c.heroes.slice(0, 8).map(x => x.compliments), scores: c.heroes.map(x => x.score + x.peak + x.spent), session: c.session, hist: c.history[c.history.length - 1].rows.map(r => [r.score, r.comp, r.flag, r.guest]) }; });
  assert.deepStrictEqual(st.comps, [3, 2, 1, 0, 1, 2, 0, 0], 'compliments from the final score: 15→3, 12→2, 10→1, 9→0, 11→1, 14→2');
  assert.ok(st.scores.every(x => x === 0), 'scores and points to spend start again at 0');
  assert.deepStrictEqual([st.n, st.guests, st.session], [12, 0, 2], 'guests left, students stayed, next lesson is day 2');
  assert.ok(st.hist.some(r => r[0] === -5 && r[2] === 'warning') && st.hist.some(r => r[0] === -10 && r[2] === 'strike') && st.hist.some(r => r[0] === -4 && r[2] === ''), 'history records warning at −5, strike at −10, nothing at −4');
  assert.ok(st.hist.some(r => r[3] === true && r[1] === 1), 'the guest with 10 is in the lesson record');
  h = await hero(0); assert.deepStrictEqual([h.gold, h.level], [goldBefore, lvl], 'gold and level are kept between lessons');
  await p.click('.modal [data-act=review]');
  const rv = await p.textContent('.modal'); assert.ok(rv.includes('Warning (−5 to −9)') && rv.includes('Strike (−10 or lower)') && rv.includes('3 compliments'), 'teacher review lists them');
  await p.click('.modal [data-act=close]');
  assert.ok(/Day 2 · (Spring|Summer|Fall|Winter)/.test(await p.textContent('#daypill')), 'day 2 badge: ' + await p.textContent('#daypill'));
  // the town clock: one day per 150 minutes, two seasons per lesson
  const clock = await p.evaluate(() => { const g = window.__game, c = JSON.parse(JSON.stringify(g.cur())); const at = (sess, f) => { c.session = sess; c.lessonStart = 1e12; const i = g.lessonInfo(c, 1e12 + f * g.LESSON_MS); return i.season + ' ' + i.time; }; return [at(1, 0.01), at(1, 0.2), at(1, 0.6), at(1, 0.95), at(2, 0.2), at(2, 0.8)]; });
  assert.deepStrictEqual(clock, ['Spring Dawn', 'Spring Morning', 'Summer Afternoon', 'Summer Night', 'Autumn Morning', 'Winter Evening'], 'clock');
  // older activities are still reachable
  for (const [k, a, sel] of [['map', 'raid', '.rsetup'], ['map', 'dungeon', '.rsetup'], ['arena', 'board', '.modal'], ['arena', 'quiz', '.modal']]) { await p.click(`#top [data-k=${k}]`); await p.click(`.place[data-act=${a}], .mpin[data-act=${a}]`); await p.waitForSelector(sel); await p.keyboard.press('Escape'); if (await p.locator('.modal').count()) await p.evaluate(() => window.Game.closeModal()); }
  // reload keeps everything
  await plus(0, 3); await p.goto(URL); await p.click('.opening [data-act=switchClass][data-code=DEMO], .tile[data-code=DEMO]');
  h = await hero(0); assert.deepStrictEqual([h.score, h.ts, h.comp], [3, 3, 3], 'reload keeps score, points to spend and compliments');
  assert.deepStrictEqual(errs, [], 'no page errors');

  // ---- save compatibility: a class made in the live (old) version opens in the new one, and the new save still opens in the old one
  const q = await ctx.newPage(); await require('./nowx')(q); const qerr = []; q.on('pageerror', e => qerr.push(e.message));
  await q.goto(OLD); await q.evaluate(() => localStorage.clear()); await q.goto(OLD); await q.click('[data-act=demo]');
  await q.evaluate(() => { const g = window.__game, c = g.cur(); c.code = 'OLD1'; g.store().classes = { OLD1: c }; g.store().current = 'OLD1'; g.award(c.heroes[0], 7); g.award(c.heroes[1], 3); g.doAction(c.heroes[0], 'train'); c.heroes[0].cls = 'mage'; c.teams = 2; c.heroes.forEach((x, i) => { x.team = i % 2; }); c.trophies = { fire: 2 }; c.dungeon = 3; window.Game.save(); });
  const oldRaw = await q.evaluate(() => localStorage.getItem('h9rpg.v1'));
  const oldHero = JSON.parse(oldRaw).classes.OLD1.heroes[0];
  fs.writeFileSync('/tmp/town/old-save.json', oldRaw);
  await q.goto(URL); await q.evaluate(raw => { localStorage.clear(); localStorage.setItem('h9rpg.v1', raw); }, oldRaw); await q.goto(URL);
  assert.strictEqual(await q.evaluate(() => localStorage.getItem('h9rpg.v1.before-town')), oldRaw, 'an untouched copy of the old save is kept');
  await q.click('.opening [data-act=switchClass][data-code=OLD1], .tile[data-code=OLD1]');
  st = await q.evaluate(() => { const g = window.__game, c = g.cur(), x = c.heroes[0]; return { n: c.heroes.length, name: x.name, cls: x.cls, level: x.level, str: x.str, arc: x.arc, items: Object.keys(x.items).length, comp: x.compliments, score: x.score, ts: g.toSpend(x), look: [x.hair, x.hairColor, x.eye, x.skin, x.gender], teams: c.teams, team1: c.heroes[1].team, trophies: c.trophies.fire, dungeon: c.dungeon, s1: c.heroes[1].score }; });
  assert.deepStrictEqual(st, { n: 8, name: oldHero.name, cls: 'mage', level: oldHero.level, str: oldHero.str, arc: oldHero.arc, items: Object.keys(oldHero.items).length, comp: oldHero.compliments, score: 7, ts: oldHero.tokens, look: [oldHero.hair, oldHero.hairColor, oldHero.eye, oldHero.skin, oldHero.gender], teams: 2, team1: 1, trophies: 2, dungeon: 3, s1: 3 }, 'old class opens with names, looks, jobs, levels, abilities, items, teams and trophies intact');
  await q.click(`.card[data-id="${await q.evaluate(() => window.__game.cur().heroes[1].id)}"] [data-act=plus]`);   // cards are grouped by team, so pick by id
  const newRaw = await q.evaluate(() => localStorage.getItem('h9rpg.v1'));
  await q.goto(OLD); await q.evaluate(raw => { localStorage.clear(); localStorage.setItem('h9rpg.v1', raw); }, newRaw); await q.goto(OLD); await q.click('.opening [data-act=switchClass][data-code=OLD1], .tile[data-code=OLD1]');
  st = await q.evaluate(() => { const c = window.__game.cur(); return [c.heroes.length, c.heroes[0].name, c.heroes[0].level, c.heroes[0].cls, c.heroes[1].day, c.teams]; });
  assert.deepStrictEqual(st, [8, oldHero.name, oldHero.level, 'mage', 4, 2], 'rolling back: the old version still opens a save written by the new one');
  // an exported old class imports into the new version
  await q.goto(URL); await q.evaluate(() => localStorage.clear()); await q.goto(URL); await q.click('[data-act=classes]'); await q.click('[data-act=importOpen]');
  await q.fill('#impTxt', JSON.stringify({ app: 'starfall-homeroom', v: 1, class: JSON.parse(oldRaw).classes.OLD1 })); await q.fill('#impCode', 'IMP1'); await q.click('[data-act=impGo]');
  assert.strictEqual(await q.locator('.card').count(), 8, 'old export imports');
  // a class of 13 from the old version keeps all 13
  const big = JSON.parse(oldRaw).classes.OLD1; while (big.heroes.length < 13) big.heroes.push(Object.assign({}, big.heroes[0], { id: 'b' + big.heroes.length, name: 'S' + big.heroes.length }));
  assert.strictEqual(await q.evaluate(c => window.__game.normalizeClass(c).heroes.length, big), 13, 'an old class of 13 keeps all 13 students');
  assert.deepStrictEqual(qerr, [], 'no page errors in the save checks');
  console.log('ALL TOWN CHECKS PASSED');
  await b.close();
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
