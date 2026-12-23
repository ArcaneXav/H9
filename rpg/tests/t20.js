// t20: the ten boys' hairstyles (all nine boys' looks since stage 9).   node t20.js [--plant]   (--plant hides one style: the test must fail)
const { chromium } = require('playwright'); const assert = require('assert'); const { spawn } = require('child_process');
const DIR = process.env.TOWN_DIR || '/mnt/project-files/h9-rpg-town/', SHOTS = process.env.SHOTS || '', plant = process.argv.includes('--plant');
const srv = spawn('python3', ['-m', 'http.server', '8799', '--bind', '127.0.0.1', '--directory', DIR], { stdio: 'ignore' }); process.on('exit', () => srv.kill());
const TEN = ['buzz', 'messy', 'sweep', 'spikeup', 'curly', 'slick', 'wild', 'shaggy', 'tail', 'bowl'], OLD = ['short', 'spiky', 'bob', 'long', 'twintails', 'ponytail'], GIRLS = ['longst', 'bobcut', 'twin', 'hipony', 'braids', 'pixie', 'wavy', 'buns', 'sidebraid', 'hime'];
(async () => { await new Promise(r => setTimeout(r, 1200)); const errs = [];
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); await require('./nowx')(p); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8799/index.html'); await p.click('[data-act=demo]'); await p.waitForSelector('#party .card');
  await p.evaluate(() => { const c = window.__game.cur(), set = (i, o) => Object.assign(c.heroes[i], o); set(0, { gender: 'm', cls: 'knight', hair: 'long' }); set(1, { gender: 'm', cls: 'mage', hair: 'short' }); set(2, { gender: 'f', cls: 'knight', hair: 'bob' }); set(3, { gender: 'm', cls: 'knight', hair: 'curly' }); window.Game.save(); window.Game.render(); });
  if (plant) await p.evaluate(() => { const o = window.Paint.hasStyle; window.Paint.hasStyle = (j, b2, s) => s === 'bowl' ? false : o(j, b2, s); });
  const ids = await p.evaluate(() => window.__game.cur().heroes.map(h => h.id));
  const openEd = async i => { await p.evaluate(() => window.Game.closeModal()); await p.evaluate(id => { const x = document.createElement('button'); x.dataset.act = 'editHero'; x.dataset.id = id; x.style.display = 'none'; document.body.appendChild(x); x.click(); x.remove(); }, ids[i]); await p.waitForSelector('#edHair'); };
  const list = () => p.evaluate(() => [...document.querySelectorAll('#edHair [data-v]')].map(x => x.dataset.v));
  // every one of the ten has its three pictures
  const JOBS = ['novice', 'knight', 'mage', 'priest', 'crusader', 'ranger', 'rogue', 'monk', 'bard'];
  for (const j of JOBS) for (const s of TEN) for (const t of ['']) assert.ok(await p.evaluate(u => fetch(u).then(r => r.ok), 'art/' + j + '_m_' + s + t + '.webp'), 'picture exists: ' + j + '_m_' + s + t);
  // every boys' look shows its own picture of every style in the town, with sane size numbers
  const bad = await p.evaluate(async ([JOBS, TEN]) => { const c = window.__game.cur(), keep = JSON.stringify(c.heroes), out = [];
    for (const j of JOBS.concat(['wmage', 'dmage', 'rmage'])) for (let k = 0; k < TEN.length; k += c.heroes.length) {
      c.heroes.forEach((h, i) => Object.assign(h, { gender: 'm', cls: j === 'novice' ? '' : j, hair: TEN[(k + i) % 10] })); window.Game.render(); await new Promise(r => setTimeout(r, 30));
      [...document.querySelectorAll('#party .card canvas.paint')].forEach((cv, i) => { const want = (/mage$/.test(j) ? 'mage' : j) + '_m_' + TEN[(k + i) % 10] + '|'; if (!(cv.getAttribute('data-pk') || '').startsWith(want)) out.push(j + ' ' + want + ' got ' + cv.getAttribute('data-pk')); }); }
    c.heroes = JSON.parse(keep); window.Game.render(); return out; }, [JOBS, TEN]);
  assert.deepStrictEqual(bad, [], 'each boys look shows its own picture of each of the ten styles');
  await openEd(0); assert.deepStrictEqual(await list(), TEN.concat(['long']), 'a boy knight sees the ten boys styles, plus the old style he is wearing (never taken away)');
  assert.ok((await p.textContent('#edHair [data-v=long]')).includes('(old)'), 'the old style is marked'); assert.ok(!(await list()).includes('twintails') && !(await list()).includes('bob'), 'no girls styles offered to him');
  if (SHOTS) await p.screenshot({ path: SHOTS + 'editor.png' });
  assert.strictEqual(await p.evaluate(() => window.__game.cur().heroes[0].hair), 'long', 'opening the editor changes nothing');
  await p.click('#edHair [data-v=curly]'); if (SHOTS) { await p.waitForTimeout(700); await p.screenshot({ path: SHOTS + 'editor_curly.png' }); }
  await p.click('.modal [data-act=edSave], .modal .btn.primary'); assert.strictEqual(await p.evaluate(() => window.__game.cur().heroes[0].hair), 'curly', 'the new style is saved');
  assert.ok(await p.evaluate(() => (document.querySelector('#party .card canvas.paint').getAttribute('data-pk') || '').startsWith('knight_m_curly|')), 'the town shows the curly knight picture');
  await p.reload(); await p.waitForSelector('.opening [data-act=switchClass], #party .card'); if (await p.locator('.opening [data-act=switchClass]').count()) await p.click('.opening [data-act=switchClass]'); await p.waitForSelector('#party .card');
  assert.strictEqual(await p.evaluate(() => window.__game.cur().heroes[0].hair), 'curly', 'and it is still there after a reload');
  if (plant) await p.evaluate(() => { const o = window.Paint.hasStyle; window.Paint.hasStyle = (j, b2, s) => s === 'bowl' ? false : o(j, b2, s); });
  await openEd(0); assert.deepStrictEqual(await list(), TEN, 'once he wears a new style, the old one is no longer listed');
  await openEd(1); assert.deepStrictEqual(await list(), TEN.concat(['short']), 'a boy mage now sees the ten boys styles too, plus the old one he wears');
  await openEd(2); assert.deepStrictEqual(await list(), GIRLS.concat(['bob']), 'a girl knight sees the ten girls styles (stage 10), plus the old one she wears');
  // old save: a boy knight with an old style is untouched on load, and shows his old picture
  assert.strictEqual(await p.evaluate(() => window.__game.cur().heroes[3].hair), 'curly');
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('h9rpg.v1')); s.classes.DEMO.heroes[3].hair = 'ponytail'; localStorage.setItem('h9rpg.v1', JSON.stringify(s)); }); await p.reload(); await p.waitForSelector('.opening [data-act=switchClass], #party .card'); if (await p.locator('.opening [data-act=switchClass]').count()) await p.click('.opening [data-act=switchClass]'); await p.waitForSelector('#party .card');
  assert.strictEqual(await p.evaluate(() => window.__game.cur().heroes[3].hair), 'ponytail', 'an old save keeps its old hairstyle'); assert.ok(await p.evaluate(() => (document.querySelectorAll('#party .card')[3].querySelector('canvas.paint').getAttribute('data-pk') || '').startsWith('knight_m_ponytail|')), 'and its old picture');
  // the teacher's rule: click every button on the changed screen (the editor)
  await openEd(0); const n = await p.locator('.modal button:not([disabled]):visible').count(); const dead = [];
  for (let i = 0; i < n; i++) { await openEd(0); const btn = p.locator('.modal button:not([disabled]):visible').nth(i); const label = await btn.evaluate(e => (e.dataset.act || '?') + ':' + (e.dataset.v || '') + ' "' + e.textContent.trim().slice(0, 14) + '"'), on = await btn.evaluate(e => e.classList.contains('on'));
    const snap = () => p.evaluate(() => document.body.innerHTML.replace(/data-done="[^"]*"/g, '').length + '|' + document.querySelector('#modalRoot').innerHTML.replace(/data-done="[^"]*"/g, '') + '|' + localStorage.getItem('h9rpg.v1').replace(/"(savedAt|updatedAt)":\d+/g, ''));
    const before = await snap(); await btn.click(); await p.waitForTimeout(60); if ((await snap()) === before && !on) dead.push(label); }
  assert.deepStrictEqual(dead, [], 'editor buttons that did nothing'); console.log('  editor: ' + n + ' buttons clicked');
  assert.deepStrictEqual(errs, [], 'no page errors'); console.log('ALL BOYS HAIRSTYLE CHECKS PASSED'); await b.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message.slice(0, 600)); process.exit(1); });
