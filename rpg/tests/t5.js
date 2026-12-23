const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('assert');
const URL = 'file:///mnt/project-files/h9-rpg-town/index.html';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); await require('./nowx')(p);
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  const shot = n => p.screenshot({ path: '/tmp/h9test/c' + n + '.png' });
  await p.goto(URL); await p.click('[data-act=demo]');
  // top bar still fits
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.querySelector('#top').scrollWidth <= document.querySelector('#top').clientWidth + 1), 'top bar fits at 1366');
  // one team: asks for teams
  await p.click('#top [data-k=arena]'); await p.click('.place[data-act=board]');
  assert.ok((await p.textContent('.modal')).includes('Make 2 to 4 teams'), 'needs teams');
  await p.click('.modal [data-act=teams]'); await p.click('[data-act=teamCount][data-n="3"]'); await p.waitForTimeout(100);
  await p.click('.modal [data-act=close]');
  await p.click('#top [data-k=arena]'); await p.click('.place[data-act=board]');
  assert.strictEqual(await p.locator('button.bc').count(), 289, '289 empty squares (17 x 17 since 2026-12-23, James: the meadow board; was 13 x 13)');
  assert.strictEqual(await p.locator('.bteam').count(), 3, '3 team panels');
  await shot('1_empty');
  // cannot place without a team or a castle
  await p.click('button.bc[data-i="84"]');
  assert.strictEqual(await p.locator('.bc.full').count(), 0, 'no castle without a team');
  // give red 2 castles, place them
  await p.click('.bteam[data-t="0"] [data-act=bdGive][data-n="1"]'); await p.click('.bteam[data-t="0"] [data-act=bdGive][data-n="1"]');
  assert.strictEqual(await p.evaluate(() => window.__board.board().pieces[0]), 2, 'red has 2');
  assert.strictEqual(await p.evaluate(() => window.__board.sel()), 0, 'red selected after earning');
  await p.click('button.bc[data-i="84"]'); await p.click('button.bc[data-i="85"]');
  let st = await p.evaluate(() => { const b = window.__board.board(); return [b.cells[84], b.cells[85], b.pieces[0], b.moves.length]; });
  assert.deepStrictEqual(st, [0, 0, 0, 2], 'two red castles placed, hand empty');
  await p.click('button.bc[data-i="86"]');
  assert.strictEqual(await p.evaluate(() => window.__board.board().cells[86]), -1, 'no castle left, nothing placed');
  // undo gives the castle back
  await p.click('[data-act=bdUndo]');
  st = await p.evaluate(() => { const b = window.__board.board(); return [b.cells[85], b.pieces[0]]; });
  assert.deepStrictEqual(st, [-1, 1], 'undo returns the castle');
  // blue places, occupied square cannot be taken
  await p.click('.bteam[data-t="1"] [data-act=bdGive][data-n="1"]');
  assert.strictEqual(await p.locator('.bc[data-i="84"]').count(), 0, 'occupied square is not clickable');
  await p.click('button.bc[data-i="85"]');
  await shot('2_mid');
  // reload keeps the board
  await p.goto(URL); await p.click('.opening [data-act=switchClass][data-code=DEMO], .tile[data-code=DEMO]'); await p.click('#top [data-k=arena]'); await p.click('.place[data-act=board]');
  st = await p.evaluate(() => { const b = window.__board.board(); return [b.cells[84], b.cells[85], b.pieces[0], b.pieces[1]]; });
  assert.deepStrictEqual(st, [0, 1, 1, 0], 'board saved across reload');
  // four in a row is not a win; five is (diagonal for green)
  const xpBefore = await p.evaluate(() => { const c = window.__game.cur(); return c.heroes.filter(h => h.team === 2).map(h => [h.gold, h.level]); });
  for (let k = 0; k < 5; k++) await p.click('.bteam[data-t="2"] [data-act=bdGive][data-n="1"]');
  for (const i of [0, 18, 36, 54]) await p.click('button.bc[data-i="' + i + '"]');
  assert.strictEqual(await p.evaluate(() => window.__board.board().winner), -1, 'four in a row does not win');
  await p.click('button.bc[data-i="72"]');
  st = await p.evaluate(() => { const b = window.__board.board(); return { w: b.winner, line: b.line, wins: b.wins[2] }; });
  assert.deepStrictEqual(st, { w: 2, line: [0, 18, 36, 54, 72], wins: 1 }, 'five on the diagonal wins for green');
  assert.strictEqual(await p.locator('.bc.win').count(), 5, 'winning line highlighted');
  assert.ok((await p.textContent('.bwin')).includes('Green team wins'), 'winner banner');
  const xpAfter = await p.evaluate(() => { const c = window.__game.cur(); return c.heroes.filter(h => h.team === 2).map(h => [h.gold, h.level]); });
  // 2026-12-22 teacher's rule: levels only from Special Training, so a board win pays gold (5 old XP = 50 gold) and never a level
  assert.ok(xpAfter.every((v, i) => v[0] === xpBefore[i][0] + 50 && v[1] === xpBefore[i][1]), 'winning team gained 50 gold each and no level: ' + JSON.stringify([xpBefore, xpAfter]));
  assert.strictEqual(await p.locator('button.bc:not([disabled])').count(), 0, 'board locked after the win');
  await p.waitForTimeout(300); await shot('3_win');
  // win check: all directions, edges, no wrap-around
  const fw = await p.evaluate(() => {
    const f = window.__board.findWin, mk = (...ix) => { const c = new Array(289).fill(-1); ix.forEach(i => { c[i] = 1; }); return c; };
    return { row: !!f(mk(3, 4, 5, 6, 7)), col: !!f(mk(5, 22, 39, 56, 73)), anti: !!f(mk(16, 32, 48, 64, 80)), wrap: !!f(mk(15, 16, 17, 18, 19)), four: !!f(mk(0, 1, 2, 3)), mixed: (() => { const c = mk(0, 1, 2, 3); c[4] = 2; return !!f(c); })(), six: !!f(mk(0, 1, 2, 3, 4, 5)) };
  });
  assert.deepStrictEqual(fw, { row: true, col: true, anti: true, wrap: false, four: false, mixed: false, six: true }, 'win rules ' + JSON.stringify(fw));
  // new board keeps wins and unused castles
  await p.click('[data-act=bdNew]');
  st = await p.evaluate(() => { const b = window.__board.board(); return [b.cells.every(v => v === -1), b.winner, b.wins[2], b.pieces[0]]; });
  assert.deepStrictEqual(st, [true, -1, 1, 1], 'new board is empty, keeps wins and castles in hand');
  // new board on a game in progress needs two clicks
  await p.click('.bteam[data-t="0"]'); await p.click('button.bc[data-i="10"]'); await p.click('[data-act=bdNew]');
  assert.strictEqual(await p.evaluate(() => window.__board.board().cells[10]), 0, 'first click does not clear');
  await p.click('[data-act=bdNew]');
  assert.strictEqual(await p.evaluate(() => window.__board.board().cells[10]), -1, 'second click clears');
  await p.click('.modal [data-act=close]');
  // Battle the Dragon: a right answer gives a castle
  const before = await p.evaluate(() => window.__board.board().pieces.slice());
  await p.click('#top [data-k=map]'); await p.click('.mpin[data-act=raid]'); await p.click('[data-act=raidSpin]');
  await p.waitForFunction(() => window.__battle.state() && window.__battle.state().phase === 'ask', null, { timeout: 30000 });
  await p.click('[data-act=raidJudgeNow]');
  await p.click('[data-tp="0"] [data-act=raidMark][data-v="1"]'); await p.click('[data-tp="1"] [data-act=raidMark][data-v="0"]'); await p.click('[data-tp="2"] [data-act=raidMark][data-v="0"]');
  await p.click('[data-act=raidResolve]'); await p.waitForTimeout(400);
  const after = await p.evaluate(() => window.__board.board().pieces.slice());
  assert.deepStrictEqual(after, [before[0] + 1, before[1], before[2], before[3]], 'right team earned one castle, others none');
  // a broken saved board does not crash
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('h9rpg.v1')); s.classes.DEMO.board = { cells: new Array(289).fill('x'), pieces: 'no', moves: [999, -4], wins: null }; localStorage.setItem('h9rpg.v1', JSON.stringify(s)); });
  await p.goto(URL); await p.click('.opening [data-act=switchClass][data-code=DEMO], .tile[data-code=DEMO]'); await p.click('#top [data-k=arena]'); await p.click('.place[data-act=board]');
  assert.strictEqual(await p.locator('button.bc').count(), 289, 'bad board data becomes an empty board');
  // 4 teams at 1600x900 for a picture
  await p.click('.modal [data-act=close]'); await p.setViewportSize({ width: 1600, height: 900 });
  await p.click('#top [data-act=teams]'); await p.click('[data-act=teamCount][data-n="4"]'); await p.waitForTimeout(100); await p.click('.modal [data-act=close]');
  await p.click('#top [data-k=arena]'); await p.click('.place[data-act=board]');
  for (const [t, cells] of [[0, [70, 71, 72]], [1, [83, 96, 58]], [2, [84, 98]], [3, [45, 59, 73, 87]]]) { for (const i of cells) { await p.click('.bteam[data-t="' + t + '"] [data-act=bdGive][data-n="1"]'); await p.click('button.bc[data-i="' + i + '"]'); } }
  await p.click('.bteam[data-t="0"] [data-act=bdGive][data-n="1"]');
  await shot('4_four_teams_1600');
  await p.click('.modal [data-act=close]'); await shot('5_topbar_1600');
  await p.setViewportSize({ width: 1366, height: 768 }); await p.waitForTimeout(200); await shot('6_topbar_1366');
  assert.deepStrictEqual(errs, [], 'no page errors');
  console.log('ALL CASTLE BOARD CHECKS PASSED');
  await b.close();
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
