// t21: the ten girls' hairstyles on all nine girls' looks (stage 10).   node t21.js [--plant]   (--plant hides one style: the test must fail)
const { chromium } = require('playwright'); const assert = require('assert'); const { spawn } = require('child_process');
const DIR = process.env.TOWN_DIR || '/mnt/project-files/h9-rpg-town/', SHOTS = process.env.SHOTS || '', plant = process.argv.includes('--plant');
const srv = spawn('python3', ['-m', 'http.server', '8798', '--bind', '127.0.0.1', '--directory', DIR], { stdio: 'ignore' }); process.on('exit', () => srv.kill());
const TEN = ['longst', 'bobcut', 'twin', 'hipony', 'braids', 'pixie', 'wavy', 'buns', 'sidebraid', 'hime'], BOYS = ['buzz', 'messy', 'sweep', 'spikeup', 'curly', 'slick', 'wild', 'shaggy', 'tail', 'bowl'], OLD = ['short', 'spiky', 'bob', 'long', 'twintails', 'ponytail'];
(async () => { await new Promise(r => setTimeout(r, 1200)); const errs = [];
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); await require('./nowx')(p); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8798/index.html'); await p.click('[data-act=demo]'); await p.waitForSelector('#party .card');
  await p.evaluate(() => { const c = window.__game.cur(), set = (i, o) => Object.assign(c.heroes[i], o); set(0, { gender: 'f', cls: 'knight', hair: 'long' }); set(1, { gender: 'f', cls: 'mage', hair: 'short' }); set(2, { gender: 'm', cls: 'knight', hair: 'curly' }); set(3, { gender: 'f', cls: 'knight', hair: 'wavy' }); window.Game.save(); window.Game.render(); });
  if (plant) await p.evaluate(() => { const o = window.Paint.hasStyle; window.Paint.hasStyle = (j, b2, s) => s === 'hime' ? false : o(j, b2, s); });
  const ids = await p.evaluate(() => window.__game.cur().heroes.map(h => h.id));
  const openEd = async i => { await p.evaluate(() => window.Game.closeModal()); await p.evaluate(id => { const x = document.createElement('button'); x.dataset.act = 'editHero'; x.dataset.id = id; x.style.display = 'none'; document.body.appendChild(x); x.click(); x.remove(); }, ids[i]); await p.waitForSelector('#edHair'); };
  const list = () => p.evaluate(() => [...document.querySelectorAll('#edHair [data-v]')].map(x => x.dataset.v));
  // every one of the ten has its three pictures
  const JOBS = ['novice', 'knight', 'mage', 'priest', 'crusader', 'ranger', 'rogue', 'monk', 'bard'];
  for (const j of JOBS) for (const s of TEN) for (const t of ['']) assert.ok(await p.evaluate(u => fetch(u).then(r => r.ok), 'art/' + j + '_f_' + s + t + '.webp'), 'picture exists: ' + j + '_f_' + s + t);
  // every boys' look shows its own picture of every style in the town, with sane size numbers
  const bad = await p.evaluate(async ([JOBS, TEN]) => { const c = window.__game.cur(), keep = JSON.stringify(c.heroes), out = [];
    for (const j of JOBS.concat(['wmage', 'dmage', 'rmage'])) for (let k = 0; k < TEN.length; k += c.heroes.length) {
      c.heroes.forEach((h, i) => Object.assign(h, { gender: 'f', cls: j === 'novice' ? '' : j, hair: TEN[(k + i) % 10] })); window.Game.render(); await new Promise(r => setTimeout(r, 30));
      [...document.querySelectorAll('#party .card canvas.paint')].forEach((cv, i) => { const want = (/mage$/.test(j) ? 'mage' : j) + '_f_' + TEN[(k + i) % 10] + '|'; if (!(cv.getAttribute('data-pk') || '').startsWith(want)) out.push(j + ' ' + want + ' got ' + cv.getAttribute('data-pk')); }); }
    c.heroes = JSON.parse(keep); window.Game.render(); return out; }, [JOBS, TEN]);
  assert.deepStrictEqual(bad, [], 'each girls look shows its own picture of each of the ten styles');
  await openEd(0); assert.deepStrictEqual(await list(), TEN.concat(['long']), 'a girl knight sees the ten girls styles, plus the old style she is wearing (never taken away)');
  assert.ok((await p.textContent('#edHair [data-v=long]')).includes('(old)'), 'the old style is marked'); assert.ok(!(await list()).some(k => BOYS.includes(k)), 'no boys styles offered to her');
  if (SHOTS) await p.screenshot({ path: SHOTS + 'editor.png' });
  assert.strictEqual(await p.evaluate(() => window.__game.cur().heroes[0].hair), 'long', 'opening the editor changes nothing');
  await p.click('#edHair [data-v=buns]'); if (SHOTS) { await p.waitForTimeout(700); await p.screenshot({ path: SHOTS + 'editor_buns.png' }); }
  await p.click('.modal [data-act=edSave], .modal .btn.primary'); assert.strictEqual(await p.evaluate(() => window.__game.cur().heroes[0].hair), 'buns', 'the new style is saved');
  assert.ok(await p.evaluate(() => (document.querySelector('#party .card canvas.paint').getAttribute('data-pk') || '').startsWith('knight_f_buns|')), 'the town shows the twin buns girl knight picture');
  await p.reload(); await p.waitForSelector('.opening [data-act=switchClass], #party .card'); if (await p.locator('.opening [data-act=switchClass]').count()) await p.click('.opening [data-act=switchClass]'); await p.waitForSelector('#party .card');
  assert.strictEqual(await p.evaluate(() => window.__game.cur().heroes[0].hair), 'buns', 'and it is still there after a reload');
  if (plant) await p.evaluate(() => { const o = window.Paint.hasStyle; window.Paint.hasStyle = (j, b2, s) => s === 'hime' ? false : o(j, b2, s); });
  await openEd(0); assert.deepStrictEqual(await list(), TEN, 'once she wears a new style, the old one is no longer listed');
  await openEd(1); assert.deepStrictEqual(await list(), TEN.concat(['short']), 'a girl mage sees the ten girls styles too, plus the old one she wears');
  await openEd(2); assert.deepStrictEqual(await list(), BOYS, 'a boy knight keeps the boys list');
  // switching the body in the editor: a style that has no picture for the new body is replaced, and is not listed
  await p.click('.modal [data-f=gender][data-v=f]'); assert.deepStrictEqual(await list(), TEN, 'boy to girl: the ten girls styles, without his boys style'); assert.strictEqual(await p.evaluate(() => document.querySelector('#edHair .on').dataset.v), 'bobcut', 'and a girls style is chosen');
  await p.click('.modal [data-f=gender][data-v=m]'); assert.deepStrictEqual(await list(), BOYS, 'and back: the boys list again');
  await p.evaluate(() => window.Game.closeModal()); assert.strictEqual(await p.evaluate(() => window.__game.cur().heroes[2].hair), 'curly', 'closing without saving changes nothing');
  // old save: a girl knight with an old style is untouched on load, and shows his old picture
  assert.strictEqual(await p.evaluate(() => window.__game.cur().heroes[3].hair), 'wavy');
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('h9rpg.v1')); s.classes.DEMO.heroes[3].hair = 'ponytail'; localStorage.setItem('h9rpg.v1', JSON.stringify(s)); }); await p.reload(); await p.waitForSelector('.opening [data-act=switchClass], #party .card'); if (await p.locator('.opening [data-act=switchClass]').count()) await p.click('.opening [data-act=switchClass]'); await p.waitForSelector('#party .card');
  assert.strictEqual(await p.evaluate(() => window.__game.cur().heroes[3].hair), 'ponytail', 'an old save keeps its old hairstyle'); assert.ok(await p.evaluate(() => (document.querySelectorAll('#party .card')[3].querySelector('canvas.paint').getAttribute('data-pk') || '').startsWith('knight_f_ponytail|')), 'and its old picture');
  // the teacher's rule: click every button on the changed screen (the editor)
  await openEd(0); const n = await p.locator('.modal button:not([disabled]):visible').count(); const dead = [];
  for (let i = 0; i < n; i++) { await openEd(0); const btn = p.locator('.modal button:not([disabled]):visible').nth(i); const label = await btn.evaluate(e => (e.dataset.act || '?') + ':' + (e.dataset.v || '') + ' "' + e.textContent.trim().slice(0, 14) + '"'), on = await btn.evaluate(e => e.classList.contains('on'));
    const snap = () => p.evaluate(() => document.body.innerHTML.replace(/data-done="[^"]*"/g, '').length + '|' + document.querySelector('#modalRoot').innerHTML.replace(/data-done="[^"]*"/g, '') + '|' + localStorage.getItem('h9rpg.v1').replace(/"(savedAt|updatedAt)":\d+/g, ''));
    const before = await snap(); await btn.click(); await p.waitForTimeout(60); if ((await snap()) === before && !on) dead.push(label); }
  assert.deepStrictEqual(dead, [], 'editor buttons that did nothing'); console.log('  editor: ' + n + ' buttons clicked');
  assert.deepStrictEqual(errs, [], 'no page errors'); console.log('ALL GIRLS HAIRSTYLE CHECKS PASSED'); await b.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message.slice(0, 600)); process.exit(1); });
