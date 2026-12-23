// t15: White, Dark and Red Mage. An older Mage keeps everything, is never changed silently, and gets a free choice.
// TOWN_DIR=<a build with a planted silent reassignment> node t15.js   must fail.
const { chromium } = require('playwright'); const assert = require('assert'); const { spawn } = require('child_process');
const DIR = process.env.TOWN_DIR || '/mnt/project-files/h9-rpg-town/', SHOTS = process.env.SHOTS || '';
const srv = spawn('python3', ['-m', 'http.server', '8792', '--bind', '127.0.0.1', '--directory', DIR], { stdio: 'ignore' }); process.on('exit', () => srv.kill());
(async () => { await new Promise(r => setTimeout(r, 1200)); const errs = [];
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); await require('./nowx')(p); p.on('pageerror', e => errs.push(e.message));
  const drawn = async () => { await p.waitForFunction(() => [...document.querySelectorAll('canvas.paint')].every(x => x.getAttribute('data-done')), null, { timeout: 30000 }); await p.waitForTimeout(150); };
  await p.goto('http://127.0.0.1:8792/index.html'); await p.click('[data-act=demo]'); await drawn();
  // an "old save": a levelled Mage with gold and gear, written the way the earlier build wrote it
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('h9rpg.v1')); const h = s.classes.DEMO.heroes[1]; h.cls = 'mage'; h.gender = 'm'; h.hair = 'short'; h.level = 4; h.arc = 9; h.str = 3; h.gold = 321; h.items = { weapon: { r: 2, base: 'Wand', name: 'Polished Wand' } }; delete h.magePath; delete h.height; localStorage.setItem('h9rpg.v1', JSON.stringify(s)); });
  await p.reload(); await p.click('.welcome.opening [data-act=switchClass]'); await drawn();
  const snap = () => p.evaluate(() => { const h = JSON.parse(JSON.stringify(window.__game.cur().heroes[1])); const cls = h.cls; delete h.cls; delete h.magePath; return [cls, JSON.stringify(h)]; });
  const [cls0, rest0] = await snap();
  assert.strictEqual(cls0, 'mage', 'the old Mage is still a Mage after loading (no silent reassignment), got ' + cls0);
  assert.ok(/"level":4/.test(rest0) && /"gold":321/.test(rest0) && /Polished Wand/.test(rest0), 'level, gold and gear loaded');
  // the free choice is offered, and "Decide later" changes nothing
  await p.click('#party .card >> nth=1'); assert.strictEqual(await p.locator('#dock [data-act=magePath]').count(), 1, 'Mage path button for the old Mage');
  await p.click('#party .card >> nth=0'); assert.strictEqual(await p.locator('#dock [data-act=magePath]').count(), 0, 'no Mage path button for a Knight');
  await p.click('#party .card >> nth=1'); await p.click('#dock [data-act=magePath]'); await drawn();
  assert.deepStrictEqual(await p.locator('.modal .jcard b').allTextContents(), ['White Mage', 'Dark Mage', 'Red Mage']);
  // count cloth-coloured pixels: red cloth (red well above green and blue), dark cloth (all channels low) and pale cloth (light and almost grey)
  const robes = await p.evaluate(() => [...document.querySelectorAll('.modal .jcard canvas.paint')].map(cv => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let red = 0, dark = 0, pale = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { const r = d[i], g = d[i + 1], bl = d[i + 2]; if (r > g + 50 && r > bl + 40 && r > 110) red++; if (r < 70 && g < 70 && bl < 90) dark++; if (r > 185 && g > 185 && bl > 185 && Math.max(r, g, bl) - Math.min(r, g, bl) < 30) pale++; } return { red, dark, pale }; }));
  // each path must have at least 5,000 more pixels of its own cloth colour than either other path (with no recolour the difference is 0)
  const more = (k, i) => [0, 1, 2].filter(o => o !== i).every(o => robes[i][k] - robes[o][k] > 5000);
  assert.ok(more('pale', 0), 'White Mage has far more pale cloth: ' + JSON.stringify(robes)); assert.ok(more('dark', 1), 'Dark Mage has far more dark cloth: ' + JSON.stringify(robes)); assert.ok(more('red', 2), 'Red Mage has far more red cloth: ' + JSON.stringify(robes));
  if (SHOTS) await p.screenshot({ path: SHOTS + 'magepath.png' });
  await p.click('.modal [data-act=close]'); assert.deepStrictEqual(await snap(), [cls0, rest0], 'Decide later changes nothing');
  // choosing a path changes the job only
  await p.click('#dock [data-act=magePath]'); await p.click('.modal [data-act=setMagePath][data-k=dmage]'); await drawn();
  const [cls1, rest1] = await snap(); assert.strictEqual(cls1, 'dmage'); assert.strictEqual(rest1, rest0, 'level, stats, gold, gear and look are untouched by the choice');
  assert.strictEqual(await p.locator('#dock [data-act=magePath]').count(), 0, 'the offer is gone after choosing'); assert.ok((await p.textContent('#dock')).includes('Dark Mage'), 'strip shows Dark Mage');
  if (SHOTS) await p.screenshot({ path: SHOTS + 'darkmage.png' });
  // undo gives the Mage back; the choice survives a reload once made again
  await p.click('#undoBtn'); assert.strictEqual((await snap())[0], 'mage', 'Undo returns the old Mage');
  await p.click('#party .card >> nth=0'); await p.click('#party .card >> nth=1'); await p.click('#dock [data-act=magePath]'); await p.click('.modal [data-act=setMagePath][data-k=wmage]');
  await p.reload(); await p.click('.welcome.opening [data-act=switchClass]'); await drawn(); const [cls2, rest2] = await snap(); assert.strictEqual(cls2, 'wmage', 'choice kept after reload'); assert.strictEqual(rest2, rest0, 'everything else kept after reload');
  // job choice lists the three paths and no plain Mage; Priest is still there
  await p.click('#party .card >> nth=0'); await p.click('#dock [data-act=heroMore]'); await p.click('.modal [data-act=pickClass]'); await drawn();
  const jobs = await p.locator('.modal .jcard b').allTextContents(); assert.ok(['White Mage', 'Dark Mage', 'Red Mage', 'Priest'].every(j => jobs.includes(j)) && !jobs.includes('Mage'), 'job list: ' + jobs.join(', '));
  if (SHOTS) await p.screenshot({ path: SHOTS + 'jobs.png' });
  // roles show in the numbers: Dark Mage hits hardest with magic, Red Mage is between, White Mage is sturdier than Dark
  const C = await p.evaluate(() => { const g = window.Game, h = JSON.parse(JSON.stringify(window.__game.cur().heroes[1])); const o = {}; ['wmage', 'dmage', 'rmage'].forEach(k => { h.cls = k; o[k] = [g.clsOf(h).mag, g.clsOf(h).phys, g.maxHp(h)]; }); return o; });
  assert.ok(C.dmage[0] > C.rmage[0] && C.rmage[1] > C.dmage[1] && C.rmage[1] > C.wmage[1] && C.wmage[2] > C.dmage[2], 'roles: ' + JSON.stringify(C));
  assert.deepStrictEqual(errs, [], 'no page errors'); console.log('ALL MAGE PATH CHECKS PASSED'); await b.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
