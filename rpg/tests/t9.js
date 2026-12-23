// Painted heroes: every job and body has a picture, look choices change it, the switch back to drawn art works.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('assert');
const { spawn } = require('child_process');
const PORT = 8765, URL = 'http://127.0.0.1:' + PORT + '/index.html';
const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', '/mnt/project-files/h9-rpg-town/'], { stdio: 'ignore' });
process.on('exit', () => srv.kill());
const PLANT = process.argv.includes('--plant');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); await require('./nowx')(p);
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push('CONSOLE ' + m.text()); });
  p.on('response', r => { if (r.status() >= 400 && !/favicon\.ico$/.test(r.url())) errs.push('HTTP ' + r.status() + ' ' + r.url()); });
  await new Promise(r => setTimeout(r, 1200));
  await p.goto(URL); await p.click('[data-act=demo]'); await p.evaluate(() => { window.__game.store.lowFx = true; window.Game.render(); });
  const drawn = () => p.waitForFunction(() => { const c = [...document.querySelectorAll('.card canvas.paint')]; return c.length && c.every(x => x.getAttribute('data-done')); }, null, { timeout: 30000 });
  const jobs = ['knight', 'mage', 'ranger', 'priest', 'monk', 'rogue', 'bard', 'crusader', null];
  for (const g of ['m', 'f']) for (const j of jobs) assert.ok(await p.evaluate(([j, g]) => window.Paint.has(j, g), [j, g]), `picture exists for ${j || 'no job'} ${g}`);
  // all 18 load and draw
  for (const g of ['m', 'f']) {
    await p.evaluate(g => { const c = window.__game.cur(); const jobs = ['knight', 'mage', 'ranger', 'priest', 'monk', 'rogue', 'bard', 'crusader']; c.heroes.forEach((h, i) => { h.cls = jobs[i]; h.gender = g; }); c.heroes[7].cls = g === 'm' ? 'crusader' : null; window.Game.render(); }, g);
    await drawn();
    assert.strictEqual(await p.locator('.card canvas.paint').count(), 8, 'eight painted figures, body ' + g);
    assert.strictEqual(await p.locator('.card svg.hero-svg').count(), 0, 'no drawn figure left in the row');
  }
  await p.evaluate(() => { const c = window.__game.cur(); c.heroes[6].cls = null; c.heroes[6].gender = 'm'; c.heroes[7].cls = 'crusader'; c.heroes[7].gender = 'f'; window.Game.render(); }); await drawn();
  // hair colour and skin tone change the picture
  const shot = () => p.evaluate(() => document.querySelector('.card canvas.paint').toDataURL());   // exact pixels of the first figure
  const set = (k, v) => p.evaluate(([k, v]) => { const c = window.__game.cur(); c.heroes[0][k] = v; window.Game.render(); }, [k, v]);
  await set('hairColor', 'black'); await set('skin', 'light'); await drawn(); const a = await shot(); await set('hairColor', 'black'); await drawn(); assert.strictEqual(await shot(), a, 'same look gives the same picture');
  await set('hairColor', PLANT ? 'black' : 'blonde'); await drawn(); const b2 = await shot();
  assert.ok(a !== b2, 'hair colour choice changes the painted figure');
  await set('skin', 'deep'); await drawn(); const c3 = await shot();
  assert.ok(b2 !== c3, 'skin tone choice changes the painted figure');
  await set('gender', 'm'); await drawn(); const d4 = await shot();
  assert.ok(c3 !== d4, 'body choice changes the painted figure');
  // hairstyle: all six styles give different pictures for every job and body; an unknown or missing style (old save) still shows a figure
  for (const g of ['m', 'f']) for (const j of jobs) { const seen = new Set();
    for (const st of ['short', 'spiky', 'bob', 'long', 'twintails', 'ponytail']) { await p.evaluate(([j, g, st]) => { const h = window.__game.cur().heroes[0]; h.cls = j; h.gender = g; h.hair = st; window.Game.render(); }, [j, g, process.argv.includes('--plant-hair') && st === 'bob' ? 'short' : st]); await drawn(); seen.add(await shot()); }
    assert.strictEqual(seen.size, 6, `six different hairstyle pictures for ${j || 'no job'} ${g}`); }
  for (const bad of ['mohawk', undefined, null, '']) { await p.evaluate(v => { const h = window.__game.cur().heroes[0]; h.hair = v; window.Game.render(); }, bad); await drawn(); assert.strictEqual(await p.locator('.card canvas.paint').count(), 8, 'a figure still shows when the saved hairstyle is ' + bad); }
  await p.evaluate(() => { const h = window.__game.cur().heroes[0]; h.cls = 'knight'; h.gender = 'f'; h.hair = 'short'; window.Game.render(); }); await drawn();
  // the look editor: Hairstyle is offered with painted art, and choosing one changes the preview
  await p.click('[data-act=settings]'); await p.click('.modal [data-act=roster]');
  await p.click('.modal [data-act=editHero] >> nth=0').catch(async () => { await p.click('.modal .lrow >> nth=0 >> button >> nth=0'); });
  await p.waitForSelector('#edName'); await drawn();
  const prev = () => p.evaluate(() => document.querySelector('.edprev canvas.paint').toDataURL()); const e1 = await prev();
  const hb = p.locator('.modal .fl:has(> span:text-is("Hairstyle")) button'); { const n = await hb.count(), old = await p.locator('.modal #edHair button:has-text("(old)")').count(); assert.strictEqual(n - old, 10, 'ten hairstyle buttons in the editor (six before stage 10), plus at most the old style being worn'); assert.ok(old <= 1); } assert.ok(await hb.first().isVisible(), 'Hairstyle is visible with painted art');
  await hb.nth(4).click(); await drawn(); assert.ok((await prev()) !== e1, 'picking a hairstyle changes the editor preview');
  await p.fill('#edName', 'Renamed'); await p.click('[data-act=edSave]');
  assert.strictEqual(await p.evaluate(() => window.__game.cur().heroes[0].hair), 'braids', 'the hairstyle is saved (the fifth button is Two braids since stage 10)');
  assert.strictEqual(await p.evaluate(() => window.__game.cur().heroes[0].name), 'Renamed', 'look editor saves');
  await p.evaluate(() => window.Game.closeModal());
  // portrait in the strip is painted too
  await p.click('.card >> nth=0'); assert.strictEqual(await p.locator('#dock .d-face canvas.paint').count(), 1, 'strip portrait is painted');
  // switch back to the drawn art
  await p.click('[data-act=settings]'); await p.click('.modal [data-act=setPaint][data-v="0"]'); await p.evaluate(() => window.Game.closeModal());
  assert.strictEqual(await p.locator('.card canvas.paint').count(), 0, 'switch off: no painted figures');
  assert.strictEqual(await p.locator('.card svg').count() >= 8, true, 'switch off: drawn figures are back');
  assert.deepStrictEqual(errs, [], 'no page errors');
  console.log('ALL PAINTED ART CHECKS PASSED');
  await b.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
