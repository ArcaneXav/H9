// t23: season and weather (sky.js).   node t23.js      (TOWN_DIR=<a build with a planted fault> must make it fail)
const { chromium } = require('playwright'); const assert = require('assert'); const { spawn } = require('child_process');
const DIR = process.env.TOWN_DIR || '/mnt/project-files/h9-rpg-town/';
const srv = spawn('python3', ['-m', 'http.server', '8795', '--bind', '127.0.0.1', '--directory', DIR], { stdio: 'ignore' }); process.on('exit', () => srv.kill());
(async () => { await new Promise(r => setTimeout(r, 1200)); const errs = [];
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
  // the test sets the computer's clock: 23 December 2026, 16:00 in Seoul
  await ctx.addInitScript(() => { const real = Date.now.bind(Date); const base = Date.UTC(2026, 11, 23, 7, 0, 0) - real(); window.__off = Number(sessionStorage.getItem('__off') || 0); Date.now = () => real() + base + window.__off; });
  // the weather service is imitated: the test decides what it answers, or that there is no internet
  let net = { mode: 'down', code: 0, pm10: 10, pm25: 5 }, calls = [];
  await ctx.route(/open-meteo\.com/, r => { const u = r.request().url(); calls.push(u); if (net.mode === 'down') return r.abort();
    const body = /air-quality/.test(u) ? { current: { pm10: net.pm10, pm2_5: net.pm25 } } : { current: { weather_code: net.code } };
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) }); });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8795/index.html');
  await p.click('[data-act=demo]'); await p.waitForSelector('#party .card'); await p.waitForTimeout(700);
  const sky = () => p.evaluate(() => { const c = window.Sky.cur; return c ? [c.mode, c.season, c.wx, c.src] : null; });
  const fx = () => p.evaluate(() => { const c = document.querySelector('#wxfx'); return c ? { host: c.dataset.host, wx: c.dataset.wx, n: Number(c.dataset.n), clouds: Number(c.dataset.clouds), shown: c.style.display !== 'none' && c.getBoundingClientRect().width > 100 } : null; });
  const saveNow = () => p.evaluate(() => (localStorage.getItem('h9rpg.v1') || '').replace(/"(savedAt|updatedAt)":\d+/g, ''));
  const game = () => p.evaluate(() => { const g = window.__game, c = g.cur(); return JSON.stringify([c.heroes.map(h => [h.score, h.gold, h.xp, h.level, h.spent]), c.session, g.lessonInfo(c).season, g.shopStock ? g.shopStock(c).map(i => [i.name, g.priceOf(i, c)]) : 0]); });
  const set = async (act, v) => { await p.click(`.veil [data-act=${act}][data-v=${v}]`); await p.waitForTimeout(120); };

  // 1. automatic is the default: winter in December; no internet, so the likely weather for the date
  const save0 = await saveNow(); assert.ok(!/"sky"/.test(save0), 'an untouched class has no sky setting in its save');
  let s = await sky(); assert.deepStrictEqual(s.slice(0, 2), ['auto', 'Winter'], 'automatic by default, winter on 23 December: ' + s);
  assert.strictEqual(s[3], 'likely', 'no internet: likely weather'); const lk = await p.evaluate(() => window.__sky.likely()); assert.strictEqual(s[2], lk);
  assert.ok(['sunny', 'normal', 'cloudy', 'dust', 'lsnow', 'hsnow'].includes(lk), 'a winter kind of weather: ' + lk);
  assert.strictEqual(await p.evaluate(() => document.querySelector('#stage').dataset.season), 'Winter', 'the town shows winter');
  assert.ok(/town-winter/.test(await p.evaluate(() => getComputedStyle(document.querySelector('#scene'), '::after').backgroundImage)), 'the winter town picture');
  assert.ok(/Winter/.test(await p.textContent('#daypill')), 'the day badge says Winter');
  assert.ok(calls.some(u => /latitude=37\.5665&longitude=126\.978/.test(u)), 'it asked for Seoul'); assert.ok(calls.every(u => !/DEMO|Aiko|class|name/i.test(u)), 'nothing about the class is sent');
  // seasons by month, in Seoul time (the Seoul date, not the computer's)
  const months = await p.evaluate(() => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => window.__sky.seasonOfMonth(m)[0] + window.__sky.seasonOfMonth(m)[1])); assert.strictEqual(months.join(' '), 'Wi Wi Sp Sp Sp Su Su Su Au Au Au Wi');
  assert.deepStrictEqual(await p.evaluate(() => { const s = window.__sky.seoul(Date.UTC(2026, 1, 28, 15, 30)); return [s.m, s.d]; }), [3, 1], '28 Feb 15:30 UTC is already 1 March in Seoul');
  const spread = await p.evaluate(() => { const o = {}; for (let d = 0; d < 365; d++) { const t = Date.UTC(2026, 0, 1, 3) + d * 864e5, w = window.__sky.likely(t), se = window.__sky.seasonOfMonth(window.__sky.seoul(t).m); o[se + ':' + w] = (o[se + ':' + w] || 0) + 1; } return o; });
  assert.ok(!Object.keys(spread).some(k => /^(Spring|Summer|Autumn):.*snow/.test(k)), 'likely weather: snow only in winter'); assert.ok(!spread['Winter:lrain'] && !spread['Winter:hrain'], 'likely weather: no rain guess in winter'); assert.ok(Object.keys(spread).length >= 14, 'likely weather varies over a year');
  assert.strictEqual(await p.evaluate(() => window.__sky.likely(Date.UTC(2026, 6, 4, 1)) === window.__sky.likely(Date.UTC(2026, 6, 4, 13))), true, 'the likely weather is the same all day');

  // 2. the live Seoul report
  const codes = [[0, 5, 5, 'sunny'], [2, 5, 5, 'normal'], [3, 5, 5, 'cloudy'], [1, 120, 20, 'dust'], [0, 20, 40, 'dust'], [61, 200, 90, 'lrain'], [65, 5, 5, 'hrain'], [95, 5, 5, 'hrain'], [71, 5, 5, 'lsnow'], [75, 5, 5, 'hsnow'], [86, 5, 5, 'hsnow']];
  for (const [code, a, b2, want] of codes) assert.strictEqual(await p.evaluate(([c, a, b]) => window.__sky.fromCode(c, a, b), [code, a, b2]), want, 'weather code ' + code + ' pm ' + a + '/' + b2);
  assert.strictEqual(await p.evaluate(() => window.__sky.fromCode(undefined)), null, 'a broken answer is not a weather');
  net = { mode: 'up', code: 73, pm10: 10, pm25: 5 }; await p.evaluate(() => window.__sky.retry()); await p.waitForTimeout(700);
  s = await sky(); assert.deepStrictEqual(s, ['auto', 'Winter', 'hsnow', 'real'], 'a live report of heavy snow is shown: ' + s);
  assert.ok(/Heavy snow/.test(await p.textContent('#daypill')), 'the badge names the live weather');
  let f = await fx(); assert.ok(f && f.shown && f.host === 'town' && f.wx === 'hsnow' && f.n >= 200, 'heavy snow falls over the town: ' + JSON.stringify(f));
  const fr0 = await p.evaluate(() => window.__sky.frames); await p.waitForTimeout(600); const fr1 = await p.evaluate(() => window.__sky.frames); assert.ok(fr1 - fr0 >= 8 && fr1 - fr0 <= 30, 'the weather moves, at most about 30 pictures a second: ' + (fr1 - fr0));
  net = { mode: 'up', code: 0, pm10: 150, pm25: 80 }; await p.evaluate(() => window.__sky.retry()); await p.waitForTimeout(700); assert.strictEqual((await sky())[2], 'dust', 'bad air on a clear day is air dust');
  net = { mode: 'broken' }; await ctx.unroute(/open-meteo\.com/); await ctx.route(/open-meteo\.com/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"oops":1}' }));
  await p.evaluate(() => window.__sky.retry()); await p.waitForTimeout(700); s = await sky(); assert.deepStrictEqual(s.slice(2), [lk, 'likely'], 'a useless answer falls back to the likely weather: ' + s);
  await p.evaluate(() => window.__sky.setLive('lrain', 4 * 3600000)); assert.strictEqual((await sky())[3], 'likely', 'a report four hours old is not shown as live');

  // 3. my choice: every season and every weather, from Settings; saved per class
  const g0 = await game();
  await p.click('#top [data-act=settings]'); await p.waitForSelector('.veil #skyModes');
  assert.deepStrictEqual(await p.locator('#skyModes button').allTextContents(), ['Automatic', 'My choice', 'Game calendar']); assert.strictEqual(await p.locator('#skySeasons').count(), 0, 'season buttons only under My choice');
  await set('skyMode', 'manual');
  assert.deepStrictEqual(await p.locator('#skySeasons button').allTextContents(), ['Spring', 'Summer', 'Fall', 'Winter']);
  assert.deepStrictEqual(await p.locator('#skyWxs button').allTextContents(), ['Sunny', 'Normal', 'Cloudy', 'Air dust', 'Light rain', 'Heavy rain', 'Light snow', 'Heavy snow']);
  let clicked = 3; const seen = {};
  for (const se of ['Spring', 'Summer', 'Autumn', 'Winter']) { await set('skySeason', se); clicked++;
    assert.strictEqual(await p.evaluate(() => document.querySelector('#stage').dataset.season), se); assert.ok(new RegExp('town-' + se.toLowerCase()).test(await p.evaluate(() => getComputedStyle(document.querySelector('#scene'), '::after').backgroundImage)), se + ' town picture');
    assert.strictEqual(await p.locator('#skySeasons button.on').count(), 1); }
  for (const w of ['sunny', 'normal', 'cloudy', 'dust', 'lrain', 'hrain', 'lsnow', 'hsnow']) { await set('skyWx', w); clicked++; s = await sky(); assert.deepStrictEqual(s, ['manual', 'Winter', w, 'manual']);
    await p.click('.veil [data-act=close]'); await p.waitForTimeout(250); f = await fx(); assert.ok(f && f.shown && f.wx === w && f.host === 'town', w + ' is drawn over the town: ' + JSON.stringify(f)); seen[w] = f;
    const px = await p.evaluate(() => { const c = document.querySelector('#wxfx'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4 * 97) if (d[i] > 0) n++; return n; }); assert.ok(px > 50, w + ' really paints something: ' + px);
    await p.click('#top [data-act=settings]'); await p.waitForSelector('.veil #skyWxs'); }
  const sharp = await p.evaluate(() => { const out = []; document.querySelectorAll('#party .card, #daypill, #undoBtn').forEach(el => { const r = el.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!e || e.id === 'wxfx') out.push(el.id || el.className); }); const c = document.querySelector('#wxfx'), pill = document.querySelector('#daypill'); return [out, !!(c.compareDocumentPosition(pill) & Node.DOCUMENT_POSITION_FOLLOWING), !!(c.compareDocumentPosition(document.querySelector('#party')) & Node.DOCUMENT_POSITION_FOLLOWING)]; });
  assert.deepStrictEqual(sharp, [[], true, true], 'in town the weather is behind the day badge, the students and the score cards: ' + JSON.stringify(sharp));
  // heavy snow puts snow in the picture too: the winter town picture, whitened, in any season, and a white ground
  { await set('skySeason', 'Summer'); await set('skyWx', 'hsnow'); await p.click('.veil [data-act=close]'); await p.waitForTimeout(250); const h = await p.evaluate(() => { const cs = getComputedStyle(document.querySelector('#scene'), '::after'), c = document.querySelector('#wxfx'), x = c.getContext('2d'); const px = (fx, fy) => x.getImageData(Math.round(c.width * fx), Math.round(c.height * fy), 1, 1).data; const lo = px(.5, .97), hi = px(.5, .25); return [/town-winter/.test(cs.backgroundImage), /saturate|brightness/.test(cs.filter), lo[3], hi[3], Math.min(lo[0], lo[1], lo[2])]; });
    assert.ok(h[0] && h[1], 'heavy snow in summer shows the whitened winter picture: ' + h); assert.ok(h[2] > 200 && h[4] > 235 && h[2] > h[3] + 60, 'deep white snow lies along the bottom: ' + h);
    await p.click('#top [data-act=settings]'); await p.waitForSelector('.veil #skyWxs'); await set('skyWx', 'lsnow'); await p.click('.veil [data-act=close]'); await p.waitForTimeout(250); const l = await p.evaluate(() => [/town-summer/.test(getComputedStyle(document.querySelector('#scene'), '::after').backgroundImage), getComputedStyle(document.querySelector('#scene'), '::after').filter]); assert.deepStrictEqual(l, [true, 'none'], 'light snow leaves the season picture alone: ' + l);
    await p.click('#top [data-act=settings]'); await p.waitForSelector('.veil #skyWxs'); await set('skySeason', 'Winter'); await set('skyWx', 'hsnow'); clicked += 4; }
  assert.ok(seen.hrain.n > seen.lrain.n * 2 && seen.hsnow.n > seen.lsnow.n * 2, 'heavy is clearly more than light'); assert.ok(seen.cloudy.clouds > seen.normal.clouds && seen.normal.clouds > 0 && seen.sunny.clouds === 0 && seen.sunny.n === 0, 'sunny is clear, normal has open clouds, cloudy has more');
  assert.ok(seen.dust.n > 0 && seen.lrain.n <= 200 && seen.hsnow.n <= 500, 'particle counts stay small for a slow PC');
  await set('skySeason', 'Autumn'); await set('skyWx', 'lrain'); await p.click('.veil [data-act=close]');
  assert.ok(/Fall/.test(await p.textContent('#daypill')) && /Light rain/.test(await p.textContent('#daypill')), 'the badge shows my choice, with Fall for autumn');
  assert.deepStrictEqual(await p.evaluate(() => window.__game.cur().settings.sky), { mode: 'manual', season: 'Autumn', wx: 'lrain' }, 'the choice is saved in the class');
  assert.strictEqual(await game(), g0, 'scores, gold, levels, the game calendar and shop prices are untouched by the choice');
  await p.reload(); await p.waitForSelector('.opening [data-act=switchClass], #party .card'); if (await p.locator('.opening [data-act=switchClass]').count()) await p.click('.opening [data-act=switchClass]'); await p.waitForSelector('#party .card'); await p.waitForTimeout(500);
  assert.deepStrictEqual(await sky(), ['manual', 'Autumn', 'lrain', 'manual'], 'the choice is still there after a reload');

  // 4. the timer, arena, dungeon and castle board follow it; indoor windows do not
  await p.click('#timerBtn'); await p.waitForTimeout(250); f = await fx(); assert.ok(f.shown && f.host === 'timer' && f.wx === 'lrain', 'rain in the timer view: ' + JSON.stringify(f));
  assert.ok(/timer-autumn\.jpg/.test(await p.evaluate(() => getComputedStyle(document.querySelector('#timerView')).backgroundImage)), 'the fall timer scene');
  const over = await p.evaluate(() => { const r = document.querySelector('#tmP1').getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e && e.closest('#tmP1') ? 1 : 0; }); assert.strictEqual(over, 1, 'the weather does not cover the timer digits');
  for (const k of ['bg', 'summer', 'autumn', 'winter']) assert.ok(await p.evaluate(k => fetch('art/timer-' + k + '.jpg').then(r => r.ok && Number(r.headers.get('content-length')) > 50000), k), 'timer scene picture exists: ' + k);
  await p.click('#timerView [data-act=timerClose]'); await p.waitForTimeout(200);
  await p.click('#top [data-act=settings]'); await p.waitForTimeout(250); f = await fx(); assert.ok(!f || !f.shown || f.host === 'town', 'settings is indoors: no weather on top of it');
  assert.strictEqual(await p.evaluate(() => { const c = document.querySelector('#wxfx'); return c && document.querySelector('.veil').contains(c) ? 1 : 0; }), 0); await p.click('.veil [data-act=close]');
  const hosts = await p.evaluate(async () => { const out = {}, G = window.Game, wait = ms => new Promise(r => setTimeout(r, ms));
    for (const k of ['raid', 'dun', 'cboard']) { G.modal('<div class="' + k + '" style="min-width:600px;min-height:400px">x</div>', 'wide'); await wait(200); const c = document.querySelector('#wxfx'); out[k] = [c.dataset.host, c.parentNode.className.split(' ')[0], c.style.opacity, getComputedStyle(c).pointerEvents]; G.closeModal(); await wait(120); } return out; });
  assert.deepStrictEqual(hosts, { raid: ['raid', 'raid', '0.7', 'none'], dun: ['dun', 'dun', '0.45', 'none'], cboard: ['cboard', 'cboard', '0.7', 'none'] }, 'arena, dungeon and board get the weather, softer, and clicks pass through: ' + JSON.stringify(hosts));
  const srcs = await p.evaluate(async () => (await (await fetch('battle.js')).text()) + (await (await fetch('board.js')).text())); for (const k of ['raid', 'dun', 'cboard']) assert.ok(srcs.includes('<div class="' + k + '"'), 'the real ' + k + ' screen uses this class name');
  f = await fx(); assert.strictEqual(f.host, 'town', 'back over the town afterwards');

  // 5. town remarks follow the weather and the season
  await p.evaluate(() => window.__town.openMap()); const said = await p.evaluate(async () => { const out = []; for (let i = 0; i < 40; i++) { document.querySelector('[data-act=walk]') ? document.querySelector('[data-act=walk]').click() : window.TownExt.act('walk'); const r = document.querySelector('#remark'); if (r) out.push(r.dataset.line); } const r = document.querySelector('#remark'); if (r) r.remove(); window.__town.closeMap(); return out; });
  assert.ok(said.includes('sky-lrain') && said.includes('sky-Autumn'), 'someone in town talks about the light rain and about fall: ' + said.filter(x => /sky/.test(x))); assert.ok(!said.some(x => /^sky-/.test(x) && x !== 'sky-lrain' && x !== 'sky-Autumn'), 'and about no other weather');

  // 6. the chooser on the day badge; game calendar; back to automatic
  await p.click('#daypill'); await p.waitForSelector('.veil #skyModes'); clicked++; assert.ok(/Season and weather/.test(await p.textContent('.veil h2')));
  await set('skyMode', 'game'); clicked++; assert.ok(/Season and weather/.test(await p.textContent('.veil h2')), 'the chooser stays open after a click');
  s = await sky(); const gs = await p.evaluate(() => window.__game.lessonInfo(window.__game.cur()).season); assert.deepStrictEqual(s.slice(0, 2), ['game', gs], 'game calendar shows the game season: ' + s); assert.strictEqual(s[3], 'game');
  await set('skyMode', 'auto'); clicked++; s = await sky(); assert.deepStrictEqual([s[0], s[1]], ['auto', 'Winter']); assert.ok(/likely weather for the date|live Seoul report/.test(await p.textContent('#skyNote')), 'the note says where the weather comes from');
  await set('skyMode', 'manual'); assert.deepStrictEqual((await sky()).slice(0, 3), ['manual', 'Autumn', 'lrain'], 'My choice remembers the last picked season and weather');
  await set('skyMode', 'auto'); await p.click('.veil [data-act=close]'); clicked++;
  assert.strictEqual(await game(), g0, 'still nothing changed in the game itself'); console.log('  sky: ' + clicked + ' button clicks, every season and weather button used');

  // 7. slow-PC mode: a still picture, no animation
  await p.click('#top [data-act=settings]'); await p.click('.veil [data-act=setFx][data-v="1"]'); await p.click('.veil [data-act=skyMode][data-v=manual]'); await p.click('.veil [data-act=skyWx][data-v=hsnow]'); await p.click('.veil [data-act=close]'); await p.waitForTimeout(300);
  const a0 = await p.evaluate(() => window.__sky.frames); await p.waitForTimeout(500); const a1 = await p.evaluate(() => window.__sky.frames); f = await fx(); assert.ok(a1 - a0 <= 1 && f.shown && f.n > 0 && f.n < 150, 'slow-PC mode: a still snow picture with fewer flakes: ' + (a1 - a0) + ' ' + JSON.stringify(f));
  // other class: its own setting
  const other = await p.evaluate(() => { const g = window.__game, st = g.store(); const c2 = g.normalizeClass(Object.assign(JSON.parse(JSON.stringify(g.cur())), { code: 'ZZ9Z' })); delete c2.settings.sky; return [JSON.stringify(g.normalizeClass(c2).settings.sky), JSON.stringify(g.normalizeClass(Object.assign(c2, { settings: Object.assign({}, c2.settings, { sky: { mode: 'manual', season: 'Mud', wx: 'frogs' } }) })).settings.sky), JSON.stringify(g.cur().settings.sky)]; });
  assert.deepStrictEqual(other, [undefined, '{"mode":"manual","season":"Spring","wx":"normal"}', '{"mode":"manual","season":"Autumn","wx":"hsnow"}'], 'a class without a choice stays automatic; a damaged choice is repaired; this class keeps its own: ' + other);
  for (const [w, h] of [[1920, 1080], [1024, 768]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(300); const r = await p.evaluate(() => { const c = document.querySelector('#wxfx'), s = document.querySelector('#stage').getBoundingClientRect(); return [c.width, Math.round(s.width), c.height, Math.round(s.height)]; }); assert.ok(r[0] === r[1] && r[2] === r[3], 'the weather fills the town at ' + w + ': ' + r); }
  assert.deepStrictEqual(errs, [], 'no page errors'); console.log('ALL SEASON AND WEATHER CHECKS PASSED'); await b.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message.slice(0, 700)); process.exit(1); });
