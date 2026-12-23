// t26: Town and World Map open their map picture straight away; places are name plates on the picture (James, 2026-12-23).
// node t26.js      (TOWN_DIR=<a build with a planted fault> must make it fail)
const { chromium } = require('playwright'); const assert = require('assert'); const { spawn } = require('child_process');
const DIR = process.env.TOWN_DIR || '/mnt/project-files/h9-rpg-town/';
const srv = spawn('python3', ['-m', 'http.server', '8799', '--bind', '127.0.0.1', '--directory', DIR], { stdio: 'ignore' }); process.on('exit', () => srv.kill());
(async () => { await new Promise(r => setTimeout(r, 1200)); const errs = []; let clicks = 0;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const [w, h] of [[1366, 768], [1920, 1080], [1280, 720]]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage(); await require('./nowx')(p); p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://127.0.0.1:8799/index.html'); await p.click('[data-act=demo]'); await p.waitForSelector('#party .card'); await p.waitForTimeout(500);
    const save0 = await p.evaluate(() => JSON.stringify(window.Game.cur().heroes.map(x => [x.score, x.level, x.gold, x.spent])));
    const vis = sel => p.locator(sel).first().isVisible();
    const layout = async id => p.evaluate(id => { const v = document.querySelector(id), V = v.getBoundingClientRect(), box = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
      const els = [...v.querySelectorAll('.mpin, .tmaptitle, .tmapclose, #mapGuard')].map(e => [e.dataset.act || e.className, box(e)]); const out = [], hit = [];
      els.forEach(([n, r]) => { if (r[0] < V.left - 1 || r[1] < V.top - 1 || r[2] > V.right + 1 || r[3] > V.bottom + 1) out.push(n); });
      for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) { const a = els[i][1], c = els[j][1]; if (a[0] < c[2] - 2 && c[0] < a[2] - 2 && a[1] < c[3] - 2 && c[1] < a[3] - 2) hit.push(els[i][0] + '/' + els[j][0]); }
      const img = getComputedStyle(v).backgroundImage; return { out, hit, img }; }, id);
    const pictureOk = async url => p.evaluate(u => new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth); i.onerror = () => r(0); i.src = u; }), url);

    // Town: the map opens at once, no menu
    await p.click('#top [data-k=town]'); assert.ok(await vis('#townMap'), 'Town opens the Town Map straight away'); assert.strictEqual(await p.locator('.modal').count(), 0, 'no menu in between');
    assert.deepStrictEqual(await p.locator('#townMap .mpin').allTextContents(), ['🛏 Inn', '🏛 Guild', '🛒 Shop', '🌍 World Map'], 'the town places');
    let L = await layout('#townMap'); assert.deepStrictEqual(L.out, [], w + ': every town name plate is inside the view'); assert.deepStrictEqual(L.hit, [], w + ': no name plate covers another, the title, Close or the guard');
    assert.ok(await vis('#mapGuard'), 'the guard is still at the gate');
    await p.click('#townMap [data-act=roster]'); clicks++; await p.waitForSelector('.modal'); assert.ok(/roster|guest/i.test(await p.textContent('.modal')), 'Guild opens the roster');
    await p.keyboard.press('Escape'); await p.waitForTimeout(150); assert.strictEqual(await p.locator('.modal').count(), 0, 'Escape closes the window'); assert.ok(await vis('#townMap'), 'and the map is still there');
    await p.click('#townMap [data-act=shop]'); clicks++; await p.waitForSelector('#shopList'); await p.evaluate(() => window.Game.closeModal());
    await p.evaluate(() => { window.Game.cur().heroes[2].hurt = true; }); await p.click('#townMap [data-act=innRest]'); clicks++; await p.waitForTimeout(200); assert.strictEqual(await p.evaluate(() => window.Game.cur().heroes[2].hurt), false, 'the Inn heals');
    await p.click('#mapGuard'); clicks++; await p.waitForSelector('#remark'); await p.click('[data-act=remarkClose]'); clicks++;
    await p.click('#townMap [data-act=place][data-k=map]'); clicks++; assert.ok(await vis('#worldMap'), 'World Map plate opens the World Map'); assert.ok(!(await vis('#townMap')), 'and the town map steps aside');

    // World Map
    await p.click('#worldMap [data-act=worldmapClose]'); clicks++; assert.ok(!(await vis('#worldMap')), 'Close closes it'); assert.ok(await vis('#party .card'), 'back at the class');
    await p.click('#top [data-k=map]'); assert.ok(await vis('#worldMap'), 'World Map opens the map straight away'); assert.strictEqual(await p.locator('.modal').count(), 0, 'no menu in between');
    assert.deepStrictEqual(await p.locator('#worldMap .mpin').allTextContents(), ['🏘 The Ninth Kingdom', '🐉 Dragon’s Lair', '🏰 Old Dungeon', '🎡 Wheel of Destiny', '⏳ Imperial Timer', '⚔ Arena'], 'the world places');
    L = await layout('#worldMap'); assert.deepStrictEqual(L.out, [], w + ': every world name plate is inside the view'); assert.deepStrictEqual(L.hit, [], w + ': no world name plate covers another, the title or Close');
    assert.ok(/world-map\.jpg/.test(L.img), 'the world picture is set'); assert.ok((await pictureOk('art/world-map.jpg')) >= 1900, 'and the picture file loads');
    for (const [a, sel] of [['raid', '.rsetup'], ['dungeon', '.rsetup'], ['wheel', '#wheelCv']]) { await p.click('#worldMap [data-act=' + a + ']'); clicks++; await p.waitForSelector(sel); await p.evaluate(() => window.Game.closeModal()); await p.waitForTimeout(120); assert.ok(await vis('#worldMap'), 'back on the map after ' + a); }
    await p.click('#worldMap [data-act=timer]'); clicks++; assert.ok(await vis('#timerView'), 'the timer opens from the map'); await p.click('[data-act=timerClose]'); await p.waitForTimeout(150);
    if (!(await vis('#worldMap'))) await p.click('#top [data-k=map]');
    await p.click('#worldMap [data-act=place][data-k=arena]'); clicks++; await p.waitForSelector('.modal .place[data-act=board]'); assert.ok(await vis('.modal .place[data-act=quiz]'), 'Arena shows its two games'); await p.evaluate(() => window.Game.closeModal());
    await p.click('#worldMap [data-act=place][data-k=town]'); clicks++; assert.ok(await vis('#townMap'), 'the town plate opens the Town Map'); assert.ok(!(await vis('#worldMap')));
    await p.keyboard.press('Escape'); await p.waitForTimeout(150); assert.ok(!(await vis('#townMap')), 'Escape leaves the map'); assert.ok(await vis('#party .card'));
    await p.click('#top [data-k=map]'); await p.click('#top [data-act=standings]'); assert.ok(!(await vis('#worldMap')), 'a top-bar button leaves the World Map'); await p.evaluate(() => window.Game.closeModal());
    assert.strictEqual(await p.evaluate(() => JSON.stringify(window.Game.cur().heroes.map(x => [x.score, x.level, x.gold, x.spent]))), save0, 'walking the maps changed no score, level, gold or spending');
    await p.close();
  }
  assert.deepStrictEqual(errs, [], 'no page errors: ' + errs.join(' | '));
  console.log('  maps: ' + clicks + ' clicks on name plates and map buttons at three screen sizes\nALL MAP CHECKS PASSED'); await b.close(); process.exit(0);
})().catch(e => { console.error('t26 FAILED:', e.message); process.exit(1); });
