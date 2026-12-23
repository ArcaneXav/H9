// t18: town remarks ("Walk Around Town").   node t18.js [--plant]   (--plant lets a remark move the clock: the test must fail)
const { chromium } = require('playwright'); const assert = require('assert'); const { spawn } = require('child_process');
const DIR = process.env.TOWN_DIR || '/mnt/project-files/h9-rpg-town/', SHOTS = process.env.SHOTS || '', plant = process.argv.includes('--plant');
const srv = spawn('python3', ['-m', 'http.server', '8796', '--bind', '127.0.0.1', '--directory', DIR], { stdio: 'ignore' }); process.on('exit', () => srv.kill());
const JAMES = ['I once saw Emperor James stop a dragon with one raised eyebrow. I’ve been practising ever since.', 'The court says his personality type begins with C and U. He’s definitely a T. And an E. Wait… C-U-T-E?', 'I had I, S and E for his type. The Emperor added a W at the front. W-I-S-E. Of course he did.', 'This is only the Ninth Kingdom. They say another one stretches straight up into the clouds.', 'They say he was a knight before he became a magician. That explains how he slices the bread from across the room.'];
const WHO = ['Guard', 'Guard', 'Guard', 'Guard', 'Guard'];   // 2026-12-23 James: only the guard speaks now
(async () => { await new Promise(r => setTimeout(r, 1200)); const errs = [];
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); await require('./nowx')(p); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8796/index.html'); await p.click('[data-act=demo]');
  // real class events: a top score, an injured student, a beaten dragon, a high level, a compliment
  await p.evaluate(() => { const c = window.__game.cur(); c.heroes[0].score = 11; c.heroes[0].peak = 11; c.heroes[1].hurt = true; c.heroes[2].level = 4; c.heroes[3].compliments = 2; c.trophies = { earth: 1 }; window.Game.save(); window.Game.render(); });
  const names = await p.evaluate(() => window.__game.cur().heroes.map(h => h.name));
  const state = () => p.evaluate(() => JSON.stringify([localStorage.getItem('h9rpg.v1'), document.querySelector('#daypill').textContent, getComputedStyle(document.querySelector('#scene'), '::after').backgroundImage, window.__game.lessonInfo(window.__game.cur())]));
  const s0 = await state();
  assert.deepStrictEqual(await p.evaluate(() => window.__town.LINES.filter(l => l.james).map(l => [l.who, l.text])), JAMES.map((t, i) => [WHO[i], t]), "the teacher's five lines, word for word, with their speakers");
  // 2026-12-23 James: the message window opens only on the Town Map, after a click on the guard
  await p.evaluate(() => window.TownExt.act('walk')); await p.evaluate(() => window.TownExt.act('guard')); assert.strictEqual(await p.locator('#remark').count(), 0, 'no message window over the normal town background');
  await p.click('#top [data-k=town]'); assert.ok((await p.textContent('.modal')).includes('Town Map')); await p.click('.modal [data-act=townmap]'); await p.waitForSelector('#townMap:not([hidden]) #mapGuard'); assert.strictEqual(await p.locator('#remark').count(), 0, 'the map opens without a message window'); await p.click('#mapGuard');
  await p.waitForSelector('#remark .rpgbox'); assert.strictEqual(await p.locator('.modal').count(), 0, 'the menu closes, the map stays in view');
  assert.ok((await p.textContent('#remark .rtext')).length > 20 && (await p.textContent('#remark .rwho')).length > 2, 'a speaker and a line');
  if (SHOTS) await p.screenshot({ path: SHOTS + 'remark.png' });
  // hear every line once: no repeats before all are heard, never the same speaker twice in a row, class news is mixed in
  const total = await p.evaluate(() => window.__town.LINES.length + window.__town.eventLines(window.__game.cur()).length + window.__town.skyLines().length);
  const seen = [], who = []; for (let i = 0; i < total; i++) { if (i) await p.click('#remark [data-act=walk]'); if (plant && i === 3) await p.evaluate(() => { window.__game.cur().session += 1; window.Game.save(); window.Game.render(); });
    seen.push(await p.getAttribute('#remark', 'data-line')); who.push(await p.getAttribute('#remark', 'data-who')); assert.strictEqual(await p.locator('#remark').count(), 1, 'one remark at a time'); }
  assert.strictEqual(new Set(seen).size, total, 'all ' + total + ' lines heard once before any repeat: ' + seen.join(' '));
  const twice = who.filter((w, i) => i && w === who[i - 1]).length; void twice;
  assert.deepStrictEqual([...new Set(who)], ['Guard'], 'only the guard speaks');
  { const L = await p.evaluate(() => window.__town.LINES.map(l => [l.id, l.who])); assert.ok(L.every(l => l[1] === 'Guard') && L.filter(l => /^c/.test(l[0])).length >= 5 && L.filter(l => /^w/.test(l[0])).length >= 5, 'several compliments about the Emperor and several world remarks, all by the guard');
    const ev = await p.evaluate(() => { const c = window.__game.cur(), sc = c.heroes.map(h => h.score); c.heroes.forEach((h, i) => { h.score = [7, 6, 4, 2][i] || 0; }); const out = window.__town.eventLines(c).map(l => [l.id, l.who, l.text]); c.heroes.forEach((h, i) => { h.score = sc[i]; }); return [out, c.heroes[0].name, c.heroes[1].name, window.Game.clsOf(c.heroes[0]).name]; });
    const txt = ev[0].map(l => l[2]).join(' | '); assert.ok(ev[0].every(l => l[1] === 'Guard'), 'class news is told by the guard');
    assert.ok(txt.includes(ev[1] + ' the ' + ev[3] + ' leads today with 7 points'), 'he names the leader, the role and the score: ' + txt); assert.ok(txt.includes(ev[2] + ' is right behind ' + ev[1] + ', 6 to 7'), 'he names a close second'); assert.ok(/I counted your party from the wall: \d+ \w/.test(txt), 'he counts the roles'); assert.ok(!/-\d/.test(txt), 'no negative score is ever said'); }
  const ev = await p.evaluate(() => window.__town.eventLines(window.__game.cur()).map(l => l.text));
  assert.ok(ev.some(t => t.includes(names[0]) && t.includes('11 points')), 'praise uses the real top score: ' + ev.join(' | ')); assert.ok(ev.some(t => t.includes(names[1]) && /rest well/.test(t)), 'a get-well wish for the injured student');
  assert.ok(ev.some(t => /Earth Dragon/.test(t)), 'the dragon this class beat'); assert.ok(ev.some(t => t.includes(names[2]) && t.includes('level 4')), 'a level'); assert.ok(ev.some(t => t.includes(names[3]) && /compliment/.test(t)), 'a compliment');
  assert.ok(seen.filter(x => x.startsWith('e-')).length === ev.length && seen.slice(0, 6).some(x => x.startsWith('e-')), 'class news comes up early, not only at the end');
  // after all are heard the round starts again, and it is still a remark, not an error
  await p.click('#remark [data-act=walk]'); assert.ok(seen.includes(await p.getAttribute('#remark', 'data-line')), 'a new round begins');
  // nothing moved: clock, scene, season, day and every saved value are exactly as before
  assert.strictEqual(await state(), s0, 'remarks never move the clock, scene or season and save nothing');
  // dismissible: Close removes it; opening a menu removes it too
  await p.click('#remark [data-act=remarkClose]'); assert.strictEqual(await p.locator('#remark').count(), 0, 'Close puts the remark away');
  await p.click('#top [data-k=town]'); await p.click('.modal [data-act=townmap]'); await p.click('#mapGuard'); await p.waitForSelector('#remark'); await p.click('#top [data-k=map]'); assert.strictEqual(await p.locator('#remark').count(), 0, 'opening another menu puts the remark away'); assert.ok(await p.locator('#townMap').isHidden(), 'and leaves the map'); await p.evaluate(() => window.Game.closeModal());
  // Close on the map goes back to the class with no message window, and the one-row controls work
  await p.click('#top [data-k=town]'); await p.click('.modal [data-act=townmap]'); await p.click('#mapGuard'); await p.waitForSelector('#remark'); await p.click('[data-act=townmapClose]'); assert.strictEqual(await p.locator('#remark').count(), 0, 'no message window after leaving the map'); assert.ok(await p.locator('#townMap').isHidden()); const sc = await p.evaluate(() => window.__game.cur().heroes[4].score); await p.click('#party .card >> nth=4 >> .pmb.add1');
  assert.strictEqual(await p.evaluate(() => window.__game.cur().heroes[4].score), sc + 1, 'the + button works after the map');
  assert.deepStrictEqual(errs, [], 'no page errors'); console.log('ALL TOWN REMARK CHECKS PASSED'); await b.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
