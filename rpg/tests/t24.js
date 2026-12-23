// t24: sound effects.   node t24.js      (TOWN_DIR=<a build with a planted fault> must make it fail)
// Nobody hears anything in this test. It checks that the right sound is ASKED for, that every sound file loads,
// is not silent and is short, that the switch really stops sounds, and that sound never changes a score or a save.
const { chromium } = require('playwright'); const assert = require('assert'); const { spawn } = require('child_process');
const DIR = process.env.TOWN_DIR || '/mnt/project-files/h9-rpg-town/';
const srv = spawn('python3', ['-m', 'http.server', '8796', '--bind', '127.0.0.1', '--directory', DIR], { stdio: 'ignore' }); process.on('exit', () => srv.kill());
(async () => { await new Promise(r => setTimeout(r, 1200)); const errs = [];
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
  const p = await ctx.newPage(); await require('./nowx')(p); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8796/index.html');
  await p.click('[data-act=demo]'); await p.waitForSelector('#party .card'); await p.waitForTimeout(600);
  const log = () => p.evaluate(() => window.__sfx.log.slice()), clear = () => p.evaluate(() => { window.__sfx.log.length = 0; });
  const since = async f => { await p.waitForTimeout(80); await clear(); await f(); await p.waitForTimeout(250); return log(); };
  const scores = () => p.evaluate(() => window.Game.cur().heroes.map(h => h.score));
  const saveNow = () => p.evaluate(() => { const sort = v => Array.isArray(v) ? v.map(sort) : v && typeof v === 'object' ? Object.keys(v).sort().reduce((o, k) => { if (k !== 'savedAt' && k !== 'updatedAt') o[k] = sort(v[k]); return o; }, {}) : v; return JSON.stringify(sort(JSON.parse(localStorage.getItem('h9rpg.v1') || '{}'))); });   // same content in any key order (opening the game again re-orders the keys)

  // the switch in the top bar
  assert.ok(await p.locator('#top #sfxBtn').isVisible(), 'a sound button is in the top bar');
  assert.ok(await p.locator('#top').evaluate(e => e.scrollWidth <= e.clientWidth + 1), 'the top bar still fits at 1366');
  assert.deepStrictEqual(await p.evaluate(() => window.__sfx.state().on), true, 'sound starts on');

  // every sound file loads, is not silent, and is short
  await p.click('#party .card'); await p.waitForFunction(() => Object.keys(window.__sfx.SOUNDS).every(n => n in window.__sfx.buf), null, { timeout: 15000 });
  const files = await p.evaluate(() => Object.keys(window.__sfx.SOUNDS).map(n => { const b = window.__sfx.buf[n]; if (!b) return [n, 0, 0]; const d = b.getChannelData(0); let pk = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > pk) pk = v; } return [n, b.duration, pk]; }));
  assert.strictEqual(files.length, 19, 'nineteen sounds');
  files.forEach(([n, dur, pk]) => { assert.ok(dur > 0.1, n + ' loads and has length: ' + dur); assert.ok(dur <= 3.6, n + ' is short: ' + dur); assert.ok(pk > 0.3 && pk <= 1, n + ' is not silent and not clipped: ' + pk); });
  const short = { tap: 0.3, tick: 0.6, talk: 0.4, point: 0.7, minus: 0.5, place: 0.5 }; files.forEach(([n, dur]) => { if (short[n]) assert.ok(dur <= short[n], 'the often-heard ' + n + ' is very short: ' + dur); });
  const loud = await p.evaluate(() => window.__sfx.SOUNDS); ['tap', 'tick', 'talk'].forEach(n => assert.ok(loud[n][0] <= 0.4, n + ' is quiet')); assert.ok(loud.fanfare[0] > loud.point[0] && loud.point[0] > loud.tap[0], 'big moments are louder than small ones');

  // points
  const s0 = await scores();
  let l = await since(() => p.locator('#party .card [data-act=plus]').first().click()); assert.deepStrictEqual(l, ['point'], '+ asks for the point sound: ' + l);
  const s1 = await scores(); assert.strictEqual(s1[0], s0[0] + 1, '+ still gives exactly one point'); assert.deepStrictEqual(s1.slice(1), s0.slice(1), 'and nobody else changes');
  l = await since(() => p.locator('#party .card [data-act=minus]').first().click()); assert.deepStrictEqual(l, ['minus'], '− asks for the minus sound: ' + l);
  assert.deepStrictEqual(await scores(), s0, '− still takes exactly one point');
  l = await since(() => p.click('#top [data-act=standings]')); assert.deepStrictEqual(l, ['tap'], 'a menu button gives a soft tap: ' + l); await p.click('[data-act=close]');

  // the switch really stops sounds, is kept on this PC, and is not in the class save
  const save0 = await saveNow();
  l = await since(() => p.click('#sfxBtn')); assert.deepStrictEqual(l, [], 'turning sound off is silent'); assert.strictEqual(await p.evaluate(() => window.__sfx.state().on), false);
  assert.ok(/🔇/.test(await p.textContent('#sfxBtn')), 'the button shows sound is off');
  l = await since(async () => { await p.locator('#party .card [data-act=plus]').first().click(); await p.locator('#party .card [data-act=minus]').first().click(); }); assert.deepStrictEqual(l, [], 'no sound at all while off: ' + l);
  assert.deepStrictEqual(await scores(), s0, 'points work the same with sound off');
  assert.strictEqual(JSON.parse(await p.evaluate(() => localStorage.getItem('h9rpg.sfx'))).on, false, 'the choice is kept on this PC');
  await p.reload(); await p.waitForSelector('.opening [data-act=switchClass], #party .card'); if (await p.locator('.opening [data-act=switchClass]').count()) await p.click('.opening [data-act=switchClass]'); await p.waitForSelector('#party .card');
  assert.strictEqual(await p.evaluate(() => window.__sfx.state().on), false, 'still off after closing and opening the game');
  l = await since(() => p.click('#sfxBtn')); assert.deepStrictEqual(l, ['point'], 'turning sound on plays one sound'); assert.ok(/🔊/.test(await p.textContent('#sfxBtn')));
  assert.ok(!/sfx/i.test(await p.evaluate(() => localStorage.getItem('h9rpg.v1'))), 'nothing about sound is in the class save');

  // Settings: every button of the sound row is clicked
  await p.click('[data-act=settings]'); await p.waitForSelector('#sfxRow'); assert.deepStrictEqual(await p.locator('#sfxRow button').allTextContents(), ['Off', 'Quiet', 'Normal', 'Loud', '▶ Test'], 'the sound row');
  l = await since(() => p.click('#sfxRow [data-v=off]')); assert.deepStrictEqual(l, []); assert.ok(await p.locator('#sfxRow [data-v=off].on').count(), 'Off is marked'); assert.ok(/🔇/.test(await p.textContent('#sfxBtn')), 'the top button follows');
  l = await since(() => p.click('#sfxRow [data-act=sfxTest]')); assert.deepStrictEqual(l, [], 'Test is silent while off');
  for (const v of ['quiet', 'loud', 'normal']) { l = await since(() => p.click('#sfxRow [data-v=' + v + ']')); assert.deepStrictEqual(l, ['point'], v + ' plays a sample'); assert.ok(await p.locator('#sfxRow [data-v=' + v + '].on').count(), v + ' is marked'); assert.strictEqual(await p.evaluate(() => window.__sfx.state().vol), v); }
  l = await since(() => p.click('#sfxRow [data-act=sfxTest]')); assert.deepStrictEqual(l, ['levelup'], 'Test plays one sound');
  await p.click('[data-act=close]');
  assert.strictEqual(await saveNow(), save0, 'none of the sound buttons changed the class save');

  // the guard
  await p.click('#top [data-act=place][data-k=town]'); await p.waitForSelector('#mapGuard');
  l = await since(() => p.click('#mapGuard')); assert.ok(l.includes('talk'), 'the guard speaks with a sound: ' + l);
  l = await since(() => p.click('[data-act=walk]')); assert.ok(l.includes('talk'), 'Next gives the sound again: ' + l);
  await p.click('[data-act=townmapClose]');

  // the Wheel of Destiny: ticks while it turns, a chime when it stops
  await p.click('#top [data-act=place][data-k=map]'); await p.click('[data-act=wheel]'); await p.waitForSelector('#wheelCv'); for (let i = 0; i < 6; i++) await p.locator('[data-act=wheelToggle]').nth(i).click(); await p.waitForTimeout(200); await clear();
  await p.click('[data-act=wheelSpin]'); await p.waitForSelector('#wheelWinner', { timeout: 12000 }); await p.waitForTimeout(250); l = await log();
  const ticks = l.filter(x => x === 'tick').length; assert.ok(ticks >= 8, 'the wheel ticks while turning: ' + ticks); assert.ok(ticks <= 130, 'but not a machine gun: ' + ticks);
  assert.strictEqual(l.filter(x => x === 'wheelwin').length, 1, 'one chime when the wheel stops: ' + l.filter(x => x !== 'tick'));
  assert.strictEqual(await saveNow(), save0, 'the wheel and its sounds saved nothing');
  await p.click('[data-act=close]');

  await p.evaluate(() => { window.__town.closeMap(); window.__town.closeWorld(); });
  // ten points, then End class: the compliment plays the fanfare, once
  const first = p.locator('#party .card [data-act=plus]').first(); await clear();
  for (let i = 0; i < 10; i++) { await first.click(); await p.waitForTimeout(140); }
  l = await log(); assert.strictEqual(l.filter(x => x === 'point').length, 10, 'ten clicks, ten point sounds: ' + l); assert.strictEqual((await scores())[0], s0[0] + 10, 'ten clicks are still exactly ten points');
  // training and Special Training
  if (!(await p.locator('#dock [data-act=trainOpen]').count())) await p.click('#party .card >> nth=0 >> .figure', { force: true }); await p.waitForSelector('#dock [data-act=trainOpen]');
  await p.click('[data-act=trainOpen]:not([data-k=special])'); l = await since(() => p.click('[data-act=trainGo] >> nth=0')); assert.ok(l.includes('train') && !l.includes('levelup'), 'training gives the training sound: ' + l);
  await p.click('[data-act=trainOpen][data-k=special]'); l = await since(() => p.click('[data-act=trainGo] >> nth=0')); assert.ok(l.includes('levelup'), 'a new level gives the level-up sound: ' + l);
  // the dungeon: a blow lands
  await p.click('#top [data-k=map]'); await p.click('.mpin[data-act=dungeon]'); await p.click('[data-act=dunStart]'); await p.waitForTimeout(400);
  l = await since(async () => { await p.click('[data-act=dunCmd][data-k=attack]'); await p.waitForTimeout(900); }); assert.ok(l.includes('hit'), 'a blow in the dungeon gives the hit sound: ' + l);
  await p.click('[data-act=dunLeave]'); if (await p.locator('[data-act=dunLeave]').count()) await p.click('[data-act=dunLeave]'); await p.waitForTimeout(300);
  await p.evaluate(() => window.Game.closeModal()); await p.waitForTimeout(200);
  // the dragon roulette: a roar when it lands
  await p.click('#top [data-k=map]'); await p.click('.mpin[data-act=raid]'); await p.waitForTimeout(200); await clear();
  await p.click('[data-act=raidSpin]'); await p.waitForSelector('#wheel.landed, .raid', { timeout: 30000 }); await p.waitForTimeout(300); l = await log(); assert.strictEqual(l.filter(x => x === 'roar').length, 1, 'the dragon roars once when it is chosen: ' + l);
  await p.waitForSelector('.raid', { timeout: 30000 }); await p.evaluate(() => window.Game.closeModal()); await p.waitForTimeout(300);

  await p.evaluate(() => { window.__town.closeMap(); window.__town.closeWorld(); });
  await clear(); await p.click('#top [data-act=endSession]');
  for (let i = 0; i < 4 && !(await p.locator('.compl').count()); i++) { const go = p.locator('.modal [data-act=confirmOk], .modal [data-act=endGo], .modal .btn.primary').first(); if (await go.count()) await go.click(); await p.waitForTimeout(700); }
  await p.waitForSelector('.compl', { timeout: 8000 }); await p.waitForTimeout(300); l = await log();
  assert.strictEqual(l.filter(x => x === 'fanfare').length, 1, 'a compliment plays the fanfare once: ' + l);

  assert.deepStrictEqual(errs, [], 'no page errors: ' + errs.join(' | '));
  console.log('t24 OK: 19 sounds load, right sound per action, switch and volume work, ' + ticks + ' wheel ticks, save untouched'); await b.close(); process.exit(0);
})().catch(e => { console.error('t24 FAILED:', e.message); process.exit(1); });
