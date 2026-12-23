// t22: the Imperial Timer.   node t22.js      (TOWN_DIR=<a build with a planted fault> must make it fail)
const { chromium } = require('playwright'); const assert = require('assert'); const { spawn } = require('child_process');
const DIR = process.env.TOWN_DIR || '/mnt/project-files/h9-rpg-town/';
const srv = spawn('python3', ['-m', 'http.server', '8794', '--bind', '127.0.0.1', '--directory', DIR], { stdio: 'ignore' }); process.on('exit', () => srv.kill());
(async () => { await new Promise(r => setTimeout(r, 1200)); const errs = [];
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
  await ctx.addInitScript(() => { const real = Date.now.bind(Date); window.__off = Number(sessionStorage.getItem('__off') || 0); Date.now = () => real() + window.__off; });      // the test can move the computer's clock
  const p = await ctx.newPage(); await require('./nowx')(p); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8794/index.html');
  assert.ok(!(await p.locator('#timerBtn').isVisible()), 'no Timer button on the opening screen');
  await p.click('[data-act=demo]'); await p.waitForSelector('#party .card'); await p.waitForTimeout(600);
  const jump = async s => { await p.evaluate(s => { window.__off += s * 1000; sessionStorage.setItem('__off', window.__off); }, s); await p.waitForTimeout(450); };
  const shown = () => p.evaluate(() => [0, 1, 2].map(i => document.querySelector('#tmP' + i).textContent.replace(/\D/g, '')).join(':'));
  const st = () => p.evaluate(() => window.__timer.state());
  const saveNow = () => p.evaluate(() => (localStorage.getItem('h9rpg.v1') || '').replace(/"(savedAt|updatedAt)":\d+/g, ''));
  const view = () => p.evaluate(() => [document.querySelector('#party').innerHTML.replace(/ data-done="[^"]*"/g, ''), document.querySelector('#daypill').textContent, document.querySelector('#dock').innerHTML.replace(/ data-done="[^"]*"/g, ''), document.querySelector('#stage').dataset.time, document.querySelector('#stage').dataset.season].join('§'));
  // one reload first, so the game's own tidy-up of a fresh save on loading is not counted as a change
  await p.reload(); await p.waitForSelector('.opening [data-act=switchClass], #party .card'); if (await p.locator('.opening [data-act=switchClass]').count()) await p.click('.opening [data-act=switchClass]'); await p.waitForSelector('#party .card'); await p.waitForTimeout(500);
  const save0 = await saveNow(), view0 = await view();

  // the button and the view
  assert.ok(await p.locator('#top #timerBtn').isVisible(), 'a Timer button is in the top bar'); assert.ok((await p.textContent('#timerBtn')).includes('Timer'));
  const tb = await p.locator('#top').evaluate(e => e.scrollWidth <= e.clientWidth + 1); assert.ok(tb, 'the top bar still fits at 1366');
  await p.click('#timerBtn'); assert.ok(await p.locator('#timerView').isVisible(), 'the timer opens'); assert.strictEqual(await shown(), '00:05:00', 'starts at five minutes');
  assert.strictEqual(await p.textContent('.tmtitle'), 'Imperial Timer');
  const cover = await p.evaluate(() => { const v = document.querySelector('#timerView'), out = []; document.querySelectorAll('#party .card, #dock, #party canvas').forEach(c => { const r = c.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!e || !v.contains(e)) out.push(c.className || c.id); }); return [out, v.querySelectorAll('canvas:not(#wxfx), img, .fig, .card').length, getComputedStyle(v).backgroundImage]; });
  assert.deepStrictEqual(cover[0], [], 'no student figure shows through the timer view'); assert.strictEqual(cover[1], 0, 'no figures inside the timer view'); assert.ok(/timer-(bg|summer|autumn|winter)\.jpg/.test(cover[2]), 'the landscape picture is the background');
  assert.ok(await p.evaluate(() => fetch('art/timer-bg.jpg').then(r => r.ok)), 'the landscape picture exists');
  assert.strictEqual(await p.locator('#timerView input, #timerView select').count(), 0, 'no spinner inputs'); const labels = await p.locator('#timerView button').allTextContents();
  assert.ok(!labels.some(t => /^[\s−–\-▲▼◀▶+]+$/.test(t.trim()) || /^[−–\-]/.test(t.trim())), 'no minus or arrow steppers: ' + labels.join('|'));
  assert.deepStrictEqual(await p.locator('#timerView .tmq').allTextContents(), ['+10 sec', '+30 sec', '+1 min', '+5 min'], 'the four quick-add buttons');
  const fs = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.tmpair')).fontSize)); assert.ok(fs >= 120, 'large digits at laptop size: ' + fs);
  const contrast = await p.evaluate(() => { const lum = c => { const v = c.match(/\d+/g).slice(0, 3).map(Number).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }; const a = lum(getComputedStyle(document.querySelector('.tmpair')).color), b = lum('rgb(32,37,76)'); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); });
  assert.ok(contrast >= 7, 'digits have high contrast on the panel: ' + contrast.toFixed(1));

  // click a pair, type from the number row
  await p.click('#tmP1'); assert.ok(await p.locator('#tmP1.sel').count(), 'clicking a pair selects it'); assert.ok(await p.locator('#tmP1 .tmcaret').isVisible(), 'with a caret'); assert.strictEqual(await p.locator('.tmpair.sel').count(), 1);
  await p.keyboard.press('1'); assert.strictEqual(await shown(), '00:01:00', 'the first key replaces the pair'); await p.keyboard.press('2'); assert.strictEqual(await shown(), '00:12:00', 'the second key completes it');
  assert.ok(await p.locator('#tmP2.sel').count(), 'and the next pair is selected');
  await p.keyboard.press('7'); await p.keyboard.press('5'); assert.strictEqual(await shown(), '00:12:59', 'seconds cannot go over 59');
  await p.click('#tmP1'); await p.keyboard.press('9'); await p.keyboard.press('9'); assert.strictEqual(await shown(), '00:59:59', 'minutes cannot go over 59');
  // keypad, with Num Lock on and off
  await p.click('#tmP2'); await p.keyboard.press('Numpad3'); await p.keyboard.press('Numpad0'); assert.strictEqual(await shown(), '00:59:30', 'the numeric keypad types too');
  await p.click('#tmP2'); await p.evaluate(() => { for (const [k, c] of [['End', 'Numpad1'], ['Clear', 'Numpad5']]) document.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: c, bubbles: true, cancelable: true })); }); await p.waitForTimeout(50); assert.strictEqual(await shown(), '00:59:15', 'the keypad works with Num Lock off as well');
  // Tab, Shift+Tab, Backspace
  await p.click('#tmP0'); await p.keyboard.press('Tab'); assert.ok(await p.locator('#tmP1.sel').count(), 'Tab goes to minutes'); await p.keyboard.press('Tab'); assert.ok(await p.locator('#tmP2.sel').count()); await p.keyboard.press('Tab'); assert.ok(await p.locator('#tmP0.sel').count(), 'Tab wraps to hours');
  await p.keyboard.press('Shift+Tab'); assert.ok(await p.locator('#tmP2.sel').count(), 'Shift+Tab goes back');
  await p.keyboard.press('Backspace'); assert.strictEqual(await shown(), '00:59:01', 'Backspace removes the last digit'); await p.keyboard.press('Backspace'); assert.strictEqual(await shown(), '00:59:00'); await p.keyboard.press('Backspace'); assert.ok(await p.locator('#tmP1.sel').count(), 'Backspace on an empty pair steps back');
  await p.keyboard.press('a'); await p.keyboard.press('-'); assert.strictEqual(await shown(), '00:59:00', 'letters and signs are ignored');
  await p.click('#tmP0'); await p.keyboard.press('9'); await p.keyboard.press('9'); assert.strictEqual(await shown(), '99:59:00', 'hours go up to 99');
  await p.click('.tmq[data-v="300"]'); assert.strictEqual(await shown(), '99:59:59', 'the top is 99:59:59, nothing wraps round');
  // quick adds and rollover
  await p.click('#tmP0'); for (const k of ['0', '0', '5', '9', '5', '0']) await p.keyboard.press(k); assert.strictEqual(await shown(), '00:59:50');
  await p.click('.tmq[data-v="10"]'); assert.strictEqual(await shown(), '01:00:00', '+10 sec rolls seconds into minutes and minutes into hours');
  await p.click('.tmq[data-v="30"]'); assert.strictEqual(await shown(), '01:00:30'); await p.click('.tmq[data-v="60"]'); assert.strictEqual(await shown(), '01:01:30'); await p.click('.tmq[data-v="300"]'); assert.strictEqual(await shown(), '01:06:30');
  // zero cannot start; one second can
  await p.click('#tmP0'); for (const k of ['0', '0', '0', '0', '0', '0']) await p.keyboard.press(k); assert.ok(await p.locator('#tmGo').isDisabled(), 'Start is off at 00:00:00');
  await p.click('#tmP2'); await p.keyboard.press('1'); assert.strictEqual(await shown(), '00:00:01'); await p.click('#tmGo'); assert.strictEqual((await st()).st, 'run'); await jump(1.2); assert.strictEqual((await st()).st, 'done', 'a one-second timer finishes');
  assert.ok((await p.textContent('#tmHint')).includes('Time’s up'), 'it says the time is up'); assert.strictEqual(await shown(), '00:00:00'); assert.ok((await p.textContent('#timerBtn')).includes('Time’s up'));
  await p.click('#tmGo'); assert.strictEqual((await st()).st, 'idle'); assert.strictEqual(await shown(), '00:00:01', 'after the finish, Reset brings back the set time');
  // start, pause, resume, reset
  await p.click('#tmP2'); await p.keyboard.press('1'); await p.keyboard.press('0'); await p.keyboard.press('Enter'); assert.strictEqual((await st()).st, 'run', 'Enter starts'); assert.strictEqual(await p.textContent('#tmGo'), '❚❚ Pause');
  assert.ok(await p.locator('#tmP1').isDisabled(), 'digits are locked while it runs'); await p.keyboard.press('5'); assert.strictEqual((await st()).set, 10, 'typing while it runs changes nothing');
  await jump(3); assert.strictEqual(await shown(), '00:00:07', 'three seconds later it shows 7'); await p.click('#tmGo'); assert.strictEqual((await st()).st, 'pause'); assert.strictEqual(await p.textContent('#tmGo'), '▶ Resume');
  await jump(60); assert.strictEqual(await shown(), '00:00:07', 'a paused timer does not move'); await p.click('#tmGo'); await jump(2); assert.strictEqual(await shown(), '00:00:05', 'resume carries on from where it was');
  await p.click('.tmq[data-v="60"]'); assert.strictEqual(await shown(), '00:01:05', 'a quick add while running adds to the time left');
  await p.click('#tmReset'); assert.strictEqual((await st()).st, 'idle'); assert.strictEqual(await shown(), '00:00:10', 'Reset goes back to the set duration');
  // a whole 2 h 30 class, with other things in front (the clock moves, the page gets few ticks)
  await p.click('#tmP0'); for (const k of ['0', '2', '3', '0', '0', '0']) await p.keyboard.press(k); assert.strictEqual(await shown(), '02:30:00'); await p.click('#tmGo');
  await jump(3600); assert.strictEqual(await shown(), '01:30:00', 'one hour later, exactly one hour less'); await jump(5399); assert.strictEqual(await shown(), '00:00:01'); assert.strictEqual((await st()).st, 'run'); await jump(1.1); assert.strictEqual((await st()).st, 'done', '2 h 30 finishes on time');
  await p.click('#tmGo');
  // really in the background: another tab in front for four seconds
  await p.click('#tmP0'); for (const k of ['0', '0', '0', '0', '3', '0']) await p.keyboard.press(k); await p.click('#tmGo'); const p2 = await ctx.newPage(); await require('./nowx')(p2); await p2.goto('about:blank'); await p2.bringToFront(); await p2.waitForTimeout(4000); await p.bringToFront(); await p2.close(); await p.waitForTimeout(300);
  const l = (await st()).leftNow; assert.ok(l >= 24 && l <= 26, 'four real seconds behind another tab cost four seconds: ' + l);
  // closing keeps counting and gives back the same class view; the toolbar shows the time
  await p.click('[data-act=timerClose]'); assert.ok(!(await p.locator('#timerView').isVisible()), 'Close hides the timer'); assert.strictEqual(await view(), view0, 'the same class view is back, untouched');
  assert.ok(/00:2\d/.test(await p.textContent('#timerBtn')), 'the toolbar button shows the time left: ' + await p.textContent('#timerBtn')); await p.keyboard.press('9'); assert.strictEqual((await st()).set, 30, 'keys do nothing while the timer is closed');
  await jump(30); assert.strictEqual((await st()).st, 'done'); assert.ok(await p.locator('#timerView').isVisible(), 'when the time is up the timer comes back by itself'); await p.click('#tmGo');
  // sound toggle
  assert.strictEqual((await st()).sound, true, 'the bell starts switched on'); await p.click('#tmGo'); assert.strictEqual((await st()).booked, 3, 'with the bell on, the chime is booked on the sound clock at Start');
  await p.click('#tmSound'); assert.strictEqual((await st()).sound, false); assert.strictEqual((await st()).booked, 0, 'switching the bell off cancels the chime'); assert.strictEqual(await p.getAttribute('#tmSound', 'aria-pressed'), 'false');
  await p.click('#tmGo'); assert.strictEqual((await st()).st, 'pause'); assert.strictEqual((await st()).booked, 0);
  // a reload in the middle keeps the timer and the bell choice
  await p.click('#tmGo'); const before = (await st()).leftNow; await p.reload(); await p.waitForSelector('.opening [data-act=switchClass], #party .card'); if (await p.locator('.opening [data-act=switchClass]').count()) await p.click('.opening [data-act=switchClass]'); await p.waitForSelector('#party .card');
  const after = await st(); assert.strictEqual(after.st, 'run', 'a reload keeps the countdown running'); assert.ok(Math.abs(after.leftNow - before) <= 2); assert.strictEqual(after.sound, false, 'and the bell choice');
  // World Map entry beside the Wheel of Destiny
  await p.click('#top [data-act=place][data-k=map]'); const names = await p.locator('#worldMap .mpin').allTextContents(); assert.ok(names.findIndex(n => n.includes('Imperial Timer')) === names.findIndex(n => n.includes('Wheel of Destiny')) + 1, 'Imperial Timer sits next to Wheel of Destiny: ' + names.join('|'));
  await p.click('#worldMap .mpin[data-act=timer]'); assert.ok(await p.locator('#timerView').isVisible()); assert.strictEqual(await p.locator('#modalRoot .modal').count(), 0, 'the World Map closes when the timer opens');
  // another toolbar button: the timer steps aside
  await p.click('#top [data-act=standings]'); assert.ok(!(await p.locator('#timerView').isVisible()), 'Standings hides the timer'); assert.ok(await p.locator('#modalRoot .modal').count(), 'and opens'); await p.evaluate(() => window.Game.closeModal());
  // the teacher's rule: click every button on the changed screen
  await p.click('#timerBtn'); await p.evaluate(() => window.__timer.reset()); const n = await p.locator('#timerView button:visible').count(); const dead = [];
  for (let i = 0; i < n; i++) { await p.evaluate(() => { window.__timer.reset(); window.__timer.show(); }); const btn = p.locator('#timerView button:visible').nth(i); const label = await btn.evaluate(e => (e.dataset.act || '?') + ':' + (e.dataset.v || e.dataset.i || '') + ' "' + e.textContent.trim().slice(0, 12) + '"');
    if (await btn.isDisabled()) { await p.click('#tmGo'); }                                                    // Reset is only live once something has changed
    const snap = () => p.evaluate(() => JSON.stringify(window.__timer.state()).replace(/"(leftNow|endAt)":\d+,?/g, '') + document.querySelector('#timerView').hidden); const s1 = await snap(); await btn.click(); await p.waitForTimeout(60); if ((await snap()) === s1) dead.push(label); }
  assert.deepStrictEqual(dead, [], 'timer buttons that did nothing'); console.log('  timer: ' + n + ' buttons clicked');
  await p.evaluate(() => { window.__timer.reset(); window.__timer.hide(); });
  // nothing in the class changed: scores, gold, teams, game day and time of day
  { const x = await saveNow(); if (x !== save0) { let i = 0; while (x[i] === save0[i]) i++; console.log('DIFF at', i, '\n was:', save0.slice(Math.max(0, i - 80), i + 120), '\n now:', x.slice(Math.max(0, i - 80), i + 120)); } }
  assert.strictEqual(await saveNow(), save0, 'the class save is exactly as before'); assert.strictEqual(await view(), view0, 'the class view, the day and the time of day are as before');
  // projector size
  await p.setViewportSize({ width: 1920, height: 1080 }); await p.click('#timerBtn'); const big = await p.evaluate(() => { const f = document.querySelector('.tmframe').getBoundingClientRect(), v = document.querySelector('#timerView').getBoundingClientRect(), t = document.querySelector('#top').getBoundingClientRect(); return [parseFloat(getComputedStyle(document.querySelector('.tmpair')).fontSize), f.top >= t.bottom, f.bottom <= v.bottom, f.left >= 0 && f.right <= innerWidth, Math.abs(v.top - t.bottom) <= 1]; });
  assert.ok(big[0] >= 180 && big[1] && big[2] && big[3] && big[4], 'projector size: big digits, panel inside the view under the top bar: ' + big.join(','));
  for (const [w, h] of [[1366, 768], [1280, 720], [1024, 768]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(80); const ok = await p.evaluate(() => { const f = document.querySelector('.tmframe').getBoundingClientRect(), g = document.querySelector('.tmglass').getBoundingClientRect(), v = document.querySelector('#timerView').getBoundingClientRect(); return g.top >= v.top - 1 && f.bottom <= v.bottom + 1 && f.left >= 0 && f.right <= innerWidth && [...document.querySelectorAll('#timerView button')].every(b => { const r = b.getBoundingClientRect(); return r.top >= v.top && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; }); }); assert.ok(ok, 'everything fits at ' + w + 'x' + h); }
  assert.deepStrictEqual(errs, [], 'no page errors'); console.log('ALL IMPERIAL TIMER CHECKS PASSED'); await b.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message.slice(0, 700)); process.exit(1); });
