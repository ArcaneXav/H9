/* Spacing in the one-row class screen: 1, 8, 12 and 14 students at 1366x768.
   Bodies must not overlap, nothing may be cut by the screen edge, the body stands over its name plate,
   and the +/- buttons must be at least as big as in the build before this change (served from BASE).
   node t10.js [--plant]   (--plant makes the figures too big on purpose: the test must then fail) */
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const { spawn } = require('child_process');
const assert = require('assert');
const DIR = process.env.TOWN_DIR || '/mnt/project-files/h9-rpg-town/', BASE = process.env.BASE_DIR || '';
const plant = process.argv.includes('--plant'), SHOTS = process.env.SHOTS || '';
const srv = [spawn('python3', ['-m', 'http.server', '8771', '--bind', '127.0.0.1', '--directory', DIR], { stdio: 'ignore' })];
if (BASE) srv.push(spawn('python3', ['-m', 'http.server', '8772', '--bind', '127.0.0.1', '--directory', BASE], { stdio: 'ignore' }));
process.on('exit', () => srv.forEach(s => s.kill()));
const NAMES = ['Mina', 'Jun-ho', 'Bartholomew', 'Seo-yeon', 'Li', 'Maximilian', 'Ha-eun', 'Jo', 'Dong-hyun', 'Yuna', 'Alexander', 'Soo', 'Guest A', 'Guest B'];
const JOBS = ['knight', 'mage', 'ranger', 'priest', 'monk', 'rogue', 'bard', 'crusader', null, 'priest', 'mage', 'knight', 'bard', 'monk'];
const HAIR = ['twintails', 'ponytail', 'long', 'twintails', 'short', 'spiky', 'bob', 'long', 'ponytail', 'ponytail', 'twintails', 'bob', 'long', 'twintails'];
async function open(b, port, n) {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); await require('./nowx')(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:' + port + '/index.html'); await p.click('[data-act=demo]');
  await p.evaluate(({ n, NAMES, JOBS, HAIR }) => { const c = window.__game.cur(), base = JSON.parse(JSON.stringify(c.heroes[0]));
    c.heroes = NAMES.slice(0, n).map((nm, i) => Object.assign(JSON.parse(JSON.stringify(base)), { id: 'h' + i, name: nm, cls: JOBS[i], gender: i % 2 ? 'm' : 'f', hair: HAIR[i], hairColor: window.Art.HAIR_COLORS[(i * 3) % window.Art.HAIR_COLORS.length][0], skin: window.Art.SKINS[i % window.Art.SKINS.length][0], score: [3, 7, 0, 12, -2, 5, 10, 1, 4, -6, 8, 2, 0, 6][i], peak: 12, hurt: false, guest: i >= 12 }));
    c.teams = 1; window.Game.save(); window.Game.render(); }, { n, NAMES, JOBS, HAIR });
  await p.waitForFunction(() => { const c = [...document.querySelectorAll('#party canvas.paint')]; return c.length && c.every(x => x.getAttribute('data-done')); }, null, { timeout: 30000 });
  await p.mouse.move(700, 5); await p.waitForTimeout(200);
  return { p, errs };
}
const measure = p => p.evaluate(() => { const st = document.querySelector('#stage').getBoundingClientRect();
  return { stage: [st.left, st.right, st.top], cards: [...document.querySelectorAll('#party .card')].map(card => { const cv = card.querySelector('canvas.paint'), r = cv.getBoundingClientRect(), m = window.Paint.meta ? window.Paint.meta(cv.getAttribute('data-pk').split('|')[0]) : null, pl = card.querySelector('.plate').getBoundingClientRect();
    const bs = [...card.querySelectorAll('.pmb')].map(b => { const q = b.getBoundingClientRect(); return [Math.round(q.width * 10) / 10, Math.round(q.height * 10) / 10]; });
    const bc = m && m.bc != null ? m.bc : 0.5, bw = m && m.bw ? m.bw : 0.4;
    return { l: r.left, r: r.right, t: r.top, h: r.height, mid: r.left + bc * r.width, half: bw * r.height / 2, feet: m && m.ft != null ? r.top + m.ft * r.height : null, body: m && m.ft != null ? (m.ft - m.fy) * r.height / (parseFloat(card.style.getPropertyValue('--hp')) || 1) : null, plate: (pl.left + pl.right) / 2, btn: bs, name: card.querySelector('.nm').textContent }; }) }; });
(async () => {
  await new Promise(r => setTimeout(r, 1200));
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const out = [];
  for (const n of [1, 8, 12, 14]) {
    const { p, errs } = await open(b, 8771, n);
    if (plant) { await p.evaluate(() => { const el = document.querySelector('#party'); el.style.setProperty('--fh', '330px'); }); await p.waitForTimeout(100); }
    await p.evaluate(() => document.body.classList.add('lowfx'));   // stop the idle bob so the boxes are still
    const m = await measure(p); if (SHOTS) { await p.evaluate(() => document.body.classList.remove('lowfx')); await p.screenshot({ path: SHOTS + 'row' + n + '.png' }); }
    assert.deepStrictEqual(errs, [], 'no page errors at ' + n);
    assert.strictEqual(m.cards.length, n, 'all ' + n + ' are on screen');
    if (process.env.DBG) console.log(n, JSON.stringify(m.cards.map(c => [Math.round(c.t), Math.round(c.h), Math.round(c.l), Math.round(c.r), Math.round(c.mid), Math.round(c.plate)])));
    // Stage 1 of Habit Nine Kingdoms: pictures are now sized so that the feet-to-face length is equal, so the picture boxes differ on purpose.
    // The row check is therefore on the painted feet line and the feet-to-face length (builds without landmarks keep the old box check).
    if (m.cards[0].feet == null) assert.ok(m.cards.every(c => Math.abs(c.t - m.cards[0].t) < 1.5 && Math.abs(c.h - m.cards[0].h) < 1.5), 'one row, one figure height at ' + n);
    else { const f0 = m.cards[0].feet, b0 = m.cards[0].body;
      m.cards.forEach(c => { assert.ok(Math.abs(c.feet - f0) < 1.5, `feet on one line at ${n}: ${c.name} ${c.feet.toFixed(1)} vs ${f0.toFixed(1)}`); assert.ok(Math.abs(c.body - b0) < 1.5, `same feet-to-face length at ${n}: ${c.name} ${c.body.toFixed(1)} vs ${b0.toFixed(1)}`); }); }
    let cross = 0, gapBody = Infinity;
    m.cards.forEach((c, i) => {
      assert.ok(c.l >= m.stage[0] - 0.5 && c.r <= m.stage[1] + 0.5, `figure ${i + 1} of ${n} (${c.name}) is cut by the screen edge: ${c.l.toFixed(1)}..${c.r.toFixed(1)}`);
      assert.ok(c.t >= m.stage[2] - 0.5, `figure ${i + 1} of ${n} is cut at the top`);
      assert.ok(Math.abs(c.mid - c.plate) <= 2.5, `figure ${i + 1} of ${n}: body is ${Math.abs(c.mid - c.plate).toFixed(1)} px off its name plate`);
      if (i) { const a = m.cards[i - 1]; gapBody = Math.min(gapBody, (c.mid - c.half) - (a.mid + a.half)); cross = Math.max(cross, a.r - c.l); }
    });
    if (n > 1) { assert.ok(gapBody >= 0, `bodies overlap by ${(-gapBody).toFixed(1)} px at ${n}`); const pitch = m.cards[1].plate - m.cards[0].plate; assert.ok(cross <= 0.36 * pitch, `hair or gear crosses the neighbour by ${cross.toFixed(1)} px at ${n} (pitch ${pitch.toFixed(1)})`); }
    const btn = m.cards[0].btn;
    if (process.env.DBG) console.log('btn', n, JSON.stringify(btn), 'fig', Math.round(m.cards[0].h));
    assert.ok(m.cards.every(c => c.btn.length === 2 && c.btn.every(q => q[1] >= 34 && q[0] >= 38)), 'every + and − is at least 38 x 34 px at ' + n);
    // after a point is given the row must look the same: same big buttons, same fitted names, nothing re-flowed
    const snap = () => p.evaluate(() => [...document.querySelectorAll('#party .card')].map(c => { const q = c.querySelector('.pmb').getBoundingClientRect(), nm = c.querySelector('.nm'), f = c.querySelector('canvas.paint').getBoundingClientRect(); return [Math.round(q.width), Math.round(q.height), Math.round(q.left), getComputedStyle(nm).fontSize, nm.scrollWidth > nm.clientWidth + 1, Math.round(f.left), Math.round(f.height)].join(); }));
    await p.evaluate(() => document.body.classList.add('lowfx')); const s0 = await snap(); await p.click('#party .pmb.add1 >> nth=' + (n - 1)); await p.click('#party .pmb.sub1 >> nth=0'); await p.mouse.move(700, 5); await p.waitForTimeout(150);
    assert.deepStrictEqual(await snap(), s0, 'the row keeps its layout after scoring clicks at ' + n);
    assert.ok(!(await snap()).some(x => x.split(',')[4] === 'true'), 'no name is cut at ' + n);
    let base = null;
    if (BASE) { const o = await open(b, 8772, n); base = (await measure(o.p)).cards[0].btn; await o.p.close();
      assert.ok(btn[0][0] >= base[0][0] - 0.5 && btn[0][1] >= base[0][1] - 0.5, `+/- buttons shrank at ${n}: now ${btn[0]} before ${base[0]}`); }
    out.push({ n, figure_px: Math.round(m.cards[0].h), body_gap_px: n > 1 ? +gapBody.toFixed(1) : null, max_cross_px: n > 1 ? +Math.max(0, cross).toFixed(1) : null, button_px: btn[0], button_before: base && base[0] });
    await p.close();
  }
  console.log(JSON.stringify(out, null, 1)); console.log('ALL SPACING CHECKS PASSED');
  await b.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
