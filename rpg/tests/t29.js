// t29: Castle Board on the meadow, 17 x 17, painted castle pieces; older 13 x 13 boards are kept (James, 2026-12-23).
// node t29.js      (TOWN_DIR=<a build with a planted fault> must make it fail)
const { chromium } = require('playwright'); const assert = require('assert'); const { spawn } = require('child_process');
const DIR = process.env.TOWN_DIR || '/mnt/project-files/h9-rpg-town/';
const srv = spawn('python3', ['-m', 'http.server', '8807', '--bind', '127.0.0.1', '--directory', DIR], { stdio: 'ignore' }); process.on('exit', () => srv.kill());
(async () => { await new Promise(r => setTimeout(r, 1200)); const errs = [];
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); await require('./nowx')(p); p.on('pageerror', e => errs.push(e.message));
  const URL = 'http://127.0.0.1:8807/index.html';
  await p.goto(URL); await p.click('[data-act=demo]'); await p.waitForSelector('#party .card'); await p.waitForTimeout(400);
  await p.evaluate(() => { const c = window.Game.cur(); c.settings.sky = { mode: 'manual', season: 'Spring', wx: 'sunny' }; c.teams = 4; c.heroes.forEach((h, i) => { h.team = i % 4; }); window.Game.save(); window.Game.render(); });
  const openBoard = async () => { await p.click('#top [data-k=arena]'); await p.click('.modal [data-act=board]'); await p.waitForSelector('.bgrid'); await p.waitForTimeout(200); };
  await openBoard();
  // size and labels
  assert.strictEqual(await p.evaluate(() => window.__board.SIZE), 17); assert.strictEqual(await p.locator('button.bc').count(), 289, '17 x 17 squares');
  const labels = await p.evaluate(() => [...document.querySelectorAll('.bgrid > i')].map(i => i.textContent).filter(Boolean)); assert.deepStrictEqual(labels.slice(0, 17).join(''), 'ABCDEFGHIJKLMNOPQ'); assert.strictEqual(labels[labels.length - 1], '17');
  // the meadow picture, and every square lies on the grass inside the stone border, on the screen
  const g = await p.evaluate(() => { const e = document.querySelector('.bgrid'), r = e.getBoundingClientRect(), cs = [...e.querySelectorAll('.bc')].map(c => c.getBoundingClientRect()); const first = cs[0], last = cs[cs.length - 1];
    return { bg: getComputedStyle(e).backgroundImage, w: r.width, h: r.height, top: r.top, bottom: r.bottom, vh: innerHeight, l: (first.left - r.left) / r.width, t: (first.top - r.top) / r.height, r: (last.right - r.left) / r.width, b: (last.bottom - r.top) / r.height, s: first.width, sq: Math.abs(first.width - first.height) }; });
  assert.ok(/board-meadow\.jpg/.test(g.bg), 'the meadow picture is the board: ' + g.bg); assert.ok(Math.abs(g.w - g.h) < 2 && g.top >= 0 && g.bottom <= g.vh, 'square and fully on the screen ' + JSON.stringify(g));
  assert.ok(g.l > .09 && g.t > .09 && g.r < .92 && g.b < .92, 'all squares are on the grass, inside the stones: ' + JSON.stringify(g)); assert.ok(g.s >= 30 && g.sq < 1, 'squares are big enough to click at 1366 x 768: ' + g.s);
  assert.ok(await p.evaluate(() => new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth >= 1000); i.onerror = () => r(false); i.src = 'art/board-meadow.jpg'; })), 'the meadow picture loads');
  // each team places its own painted castle; corners and edges can be clicked
  const spots = [[0, 0], [1, 16], [2, 272], [3, 288], [0, 144]];
  for (const [t, i] of spots) { await p.click(`.bteam[data-t="${t}"] [data-act=bdGive][data-n="1"]`); await p.click(`button.bc[data-i="${i}"]`); await p.waitForTimeout(80); }
  const placed = await p.evaluate(() => Promise.all([...document.querySelectorAll('.bc.full')].map(async c => { const i = c.querySelector('img.cpiece'); if (!i) return null; try { await i.decode(); } catch (e) { return 'broken ' + i.src; } const r = i.getBoundingClientRect(), k = c.getBoundingClientRect(); return [i.src.split('/').pop(), i.naturalWidth > 100, r.width >= k.width, Math.abs((r.left + r.right) / 2 - (k.left + k.right) / 2) < 3]; })));
  assert.deepStrictEqual(placed.map(x => x && x[0]), ['castle-red.webp', 'castle-blue.webp', 'castle-red.webp', 'castle-green.webp', 'castle-purple.webp'], 'each team has its own castle picture: ' + JSON.stringify(placed)); assert.ok(placed.every(x => x[1] && x[2] && x[3]), 'pictures load, fill the square and are centred ' + JSON.stringify(placed));
  // the four pictures differ and have a clear background
  const pics = await p.evaluate(() => Promise.all(['red', 'blue', 'green', 'purple'].map(n => new Promise(res => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 64, 64); const d = x.getImageData(0, 0, 64, 64).data; let r = 0, g = 0, b = 0, n2 = 0; for (let q = 0; q < d.length; q += 4) if (d[q + 3] > 200) { r += d[q]; g += d[q + 1]; b += d[q + 2]; n2++; } res({ n, corner: d[3], fill: n2 / 4096, r: r / n2, g: g / n2, b: b / n2 }); }; i.onerror = () => res({ n, fail: 1 }); i.src = 'art/castle-' + n + '.webp'; }))));
  pics.forEach(x => { assert.ok(!x.fail && x.corner < 20 && x.fill > .2, x.n + ' castle: loads, clear corners ' + JSON.stringify(x)); });
  const [R, B, G, P] = pics; assert.ok(R.r > R.g + 30 && R.r > R.b + 30, 'red castle is red'); assert.ok(B.b > B.r + 15, 'blue castle is blue'); assert.ok(G.g > G.r + 10 && G.g > G.b + 30, 'green castle is green ' + JSON.stringify(G)); assert.ok(P.r > P.g + 20 && P.b > P.g && (P.r - P.b) < (R.r - R.b) - 30, 'purple castle is purple, not red (whole-picture average, with its grass base and gold moon) ' + JSON.stringify([P, R]));
  // the side panel shows the same castle
  assert.ok(/castle-green\.webp$/.test(await p.getAttribute('.bteam[data-t="2"] .bt-hand img', 'src')), 'team panel shows its castle');
  // save and reload keeps the 17 x 17 board
  await p.goto(URL); await p.click('.opening [data-act=switchClass][data-code=DEMO], .tile[data-code=DEMO]'); await openBoard();
  assert.deepStrictEqual(await p.evaluate(() => { const b = window.__board.board(); return [b.cells.length, b.cells[0], b.cells[16], b.cells[272], b.cells[288], b.cells[144]]; }), [289, 0, 1, 2, 3, 0], 'the board is kept after a reload');
  // a board saved by the older 13 x 13 game opens with every castle, in the middle, same game: a four-line stays a four-line, a won game stays won
  const old = async (cells, moves) => { await p.evaluate(([cells, moves]) => { const s = JSON.parse(localStorage.getItem('h9rpg.v1')), c = new Array(169).fill(-1); cells.forEach(([i, t]) => { c[i] = t; }); s.classes.DEMO.board = { cells: c, pieces: [1, 2, 0, 0], moves, winner: -1, line: [], wins: [3, 0, 0, 1] }; localStorage.setItem('h9rpg.v1', JSON.stringify(s)); }, [cells, moves]);
    await p.goto(URL); await p.click('.opening [data-act=switchClass][data-code=DEMO], .tile[data-code=DEMO]'); await openBoard(); return p.evaluate(() => { const b = window.__board.board(); return { n: b.cells.length, at: b.cells.map((v, i) => (v >= 0 ? i + ':' + v : '')).filter(Boolean).join(' '), moves: b.moves, pieces: b.pieces, wins: b.wins, w: b.winner, line: b.line }; }); };
  let o = await old([[0, 0], [12, 1], [84, 2], [168, 3], [1, 0]], [0, 12, 84, 168, 1]);     // corners, centre
  assert.strictEqual(o.n, 289); assert.strictEqual(o.at, '36:0 37:0 48:1 144:2 252:3', 'old corners and centre moved two squares in: ' + o.at); assert.deepStrictEqual(o.moves, [36, 48, 144, 252, 37], 'the order of moves is kept, so Undo still works'); assert.deepStrictEqual([o.pieces, o.wins, o.w], [[1, 2, 0, 0], [3, 0, 0, 1], -1], 'hands and wins are kept');
  await p.click('.modal [data-act=bdUndo]'); assert.strictEqual(await p.evaluate(() => window.__board.board().cells[37]), -1, 'Undo takes back the last old move');
  o = await old([[14, 1], [28, 1], [42, 1], [56, 1], [70, 1]], [14, 28, 42, 56, 70]); assert.strictEqual(o.w, 1, 'an old won game is still won'); assert.strictEqual(o.line.length, 5); assert.strictEqual(await p.locator('.bc.win').count(), 5, 'the winning line is shown');
  assert.strictEqual(await p.locator('.bgrid .bc').count(), 289, 'and it is drawn on the 17 x 17 meadow');
  // three screen sizes: the board stays on the screen and square
  for (const [w, h] of [[1280, 720], [1600, 900], [1920, 1080]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(250); const r = await p.evaluate(() => { const e = document.querySelector('.bgrid').getBoundingClientRect(), x = document.querySelector('.modal > .mx').getBoundingClientRect(), last = document.querySelector('.bside .bbtns').getBoundingClientRect(); return { ok: e.top >= 0 && e.bottom <= innerHeight && e.left >= 0 && Math.abs(e.width - e.height) < 2, x: x.right <= innerWidth && x.top >= 0, btn: last.bottom <= innerHeight && last.right <= innerWidth, s: e.width / 18 * .84 }; }); assert.ok(r.ok && r.x && r.btn, w + 'x' + h + ': board, X and buttons on the screen ' + JSON.stringify(r)); }
  assert.deepStrictEqual(errs, [], 'no page errors: ' + errs.join(' | '));
  console.log('ALL MEADOW CASTLE BOARD CHECKS PASSED'); await b.close(); process.exit(0);
})().catch(e => { console.error('t29 FAILED:', e.message); process.exit(1); });
