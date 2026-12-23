const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('assert');
const fs = require('fs');
const URL = 'file:///mnt/project-files/h9-rpg-town/index.html';
// A board shaped like the JeopardyLabs print page: 5 categories, 5 rows; each square = points, clue, response.
const CATS = ['Water Cycle', 'Clouds', 'Weather Vocabulary', 'Stormy Weather', 'Tornado Safety and Trivia'];
const cell = (r, c) => ({ v: (r + 1) * 100, q: `Clue r${r + 1} c${c + 1}: ${['Nature\'s way of recycling water.', 'Gray clouds; rain or snow falls from them', 'The year 1945 & <b>bold</b> "quotes"', 'Most common type of storm', 'Where you should go'][c]}`, a: r === 2 && c === 1 ? '1945' : r === 1 && c === 3 ? '42' : `What is answer ${r + 1}-${c + 1}?` });
function copied(withAnswers, sep) {            // sep: how the browser separates squares in a row
  let s = 'Weather\nShow:\nQuestions\nResponses\nPrint\n' + CATS.join(sep) + '\n';
  for (let r = 0; r < 5; r++) { const row = []; for (let c = 0; c < 5; c++) { const k = cell(r, c); row.push(k.v + '\n' + k.q + (withAnswers ? '\n' + k.a : '')); } s += row.join(sep) + '\n'; }
  return s;
}
function asHtml() {
  const e = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  let h = '<!DOCTYPE html><html><head><title>Weather Jeopardy</title><style>td{color:red}</style><script>var x = "100\\n200";</script></head><body><h1>Weather</h1><div>Show: <a>Questions</a> <a>Responses</a></div><table><tr>' + CATS.map(c => '<th>' + c + '</th>').join('') + '</tr>';
  for (let r = 0; r < 5; r++) { h += '<tr>'; for (let c = 0; c < 5; c++) { const k = cell(r, c); h += `<td><div class="points">${k.v}</div><div class="clue"><p>${e(k.q)}</p></div><div class="response"><p>${e(k.a)}</p></div></td>`; } h += '</tr>'; }
  return h + '</table></body></html>';
}
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); await require('./nowx')(p);
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  const shot = n => p.screenshot({ path: '/tmp/h9test/q/' + n + '.png' });
  await p.goto(URL); await p.click('[data-act=demo]');
  assert.ok(await p.evaluate(() => document.querySelector('#top').scrollWidth <= document.querySelector('#top').clientWidth + 1), 'top bar fits at 1366');
  assert.ok((await p.textContent('#daypill')).includes('Day 1'), 'day badge shows the day (it replaced the old session text)');
  const parse = t => p.evaluate(x => window.__quiz.parse(x), t);
  const check = (res, label, withA) => {
    assert.deepStrictEqual(res.cats.map(c => c.name), CATS, label + ': category names');
    assert.deepStrictEqual(res.cats.map(c => c.clues.length), [5, 5, 5, 5, 5], label + ': 5 questions each');
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) { const k = cell(r, c), g = res.cats[c].clues[r]; assert.deepStrictEqual([g.v, g.q, g.a], [k.v, k.q, withA ? k.a : ''], label + `: square r${r} c${c}`); }
  };
  // ---- the reader, on text shaped like the JeopardyLabs print page
  check(await parse(copied(true, '\t')), 'tabs with answers', true);
  check(await parse(copied(true, '\n')), 'lines with answers', true);
  check(await parse(copied(false, '\t')), 'questions only', false);
  check(await parse(copied(true, '\t').replace(/\n/g, '\r\n')), 'windows line ends', true);
  const h = await parse(asHtml()); check(h, 'html file', true); assert.strictEqual(h.title, 'Weather', 'title found');
  // own format, bars and spreadsheet tabs
  let r = await parse('Capitals | 100 | Capital of France? | Paris\nCapitals | 200 | Capital of Japan? | Tokyo\nMaths | 100 | 6 x 7? | 42\nMaths|200|Square root of 81?\n');
  assert.deepStrictEqual(r.cats, [{ name: 'Capitals', clues: [{ v: 100, q: 'Capital of France?', a: 'Paris' }, { v: 200, q: 'Capital of Japan?', a: 'Tokyo' }] }, { name: 'Maths', clues: [{ v: 100, q: '6 x 7?', a: '42' }, { v: 200, q: 'Square root of 81?', a: '' }] }], 'own format with bars');
  r = await parse('Capitals\t100\tCapital of France?\tParis\nMaths\t200\t6 x 7?\t42');
  assert.deepStrictEqual(r.cats.map(c => c.clues[0].a), ['Paris', '42'], 'own format with tabs');
  r = await parse('hello world\nno numbers here'); assert.strictEqual(r.cats.length, 0, 'rubbish gives no questions'); assert.ok(r.warn.length, 'and a warning');
  r = await parse(''); assert.strictEqual(r.cats.length, 0, 'empty gives nothing');
  // ---- import through the screen
  await p.click('#top [data-k=arena]'); await p.click('.place[data-act=quiz]');
  assert.ok((await p.textContent('.modal')).includes('No question sets yet'), 'empty list');
  await p.click('[data-act=qzImport]'); await shot('1_import');
  await p.click('[data-act=qzRead]'); assert.strictEqual(await p.locator('.qptable').count(), 0, 'nothing read from an empty box');
  await p.fill('#qzPaste', copied(true, '\t')); await p.click('[data-act=qzRead]');
  assert.ok((await p.textContent('#qzSum')).includes('5 categories · 25 questions · 25 with answers'), 'summary line');
  assert.strictEqual(await p.inputValue('#qzName'), 'Weather', 'name suggested');
  assert.strictEqual(await p.locator('.qptable b').count(), 0, 'imported text is shown as text, not as markup');
  await shot('2_preview');
  await p.click('[data-act=qzSave]');
  assert.strictEqual(await p.locator('.qcell').count(), 25, 'board has 25 squares'); assert.strictEqual(await p.locator('.qcat').count(), 5, '5 category headers');
  await shot('3_board_1team');
  // ask a question with one team
  await p.click('.qcell[data-c="2"][data-q="2"]');
  assert.ok((await p.textContent('.qbig')).includes('The year 1945 & <b>bold</b> "quotes"'), 'clue text shown exactly');
  assert.strictEqual(await p.locator('.qclue .qans').count(), 0, 'answer hidden first');
  await p.click('[data-act=qzShowA]'); assert.ok((await p.textContent('.qclue .qans')).includes('What is answer 3-3?'), 'answer shown');
  await p.click('[data-act=qzDone]');
  assert.strictEqual(await p.locator('.qcell.used').count(), 1, 'one square marked as asked');
  await p.click('.modal [data-act=close]');
  // teams: right teams get points and a castle
  await p.click('#top [data-act=teams]'); await p.click('[data-act=teamCount][data-n="3"]'); await p.waitForTimeout(100); await p.click('.modal [data-act=close]');
  await p.click('#top [data-k=arena]'); await p.click('.place[data-act=quiz]');
  assert.strictEqual(await p.locator('.qcell').count(), 25, 'one set opens straight to its board');
  await p.click('.qcell[data-c="0"][data-q="3"]'); await p.click('[data-act=qzRight][data-t="0"]'); await p.click('[data-act=qzRight][data-t="2"]'); await shot('4_clue_teams');
  await p.click('[data-act=qzDone]');
  let st = await p.evaluate(() => ({ score: window.__quiz.sets()[0].score, pieces: window.__board.board().pieces }));
  assert.deepStrictEqual(st, { score: [400, 0, 400, 0], pieces: [1, 0, 1, 0] }, 'right teams got 400 points and one castle each');
  await shot('5_board_teams');
  // reload keeps the set, the asked marks and the scores
  await p.goto(URL); await p.click('.opening [data-act=switchClass][data-code=DEMO], .tile[data-code=DEMO]');
  st = await p.evaluate(() => { const s = window.__quiz.sets()[0]; return [s.name, s.cats.length, s.cats[0].clues[3].used, s.cats[2].clues[2].used, s.cats[1].clues[0].used, s.score[2]]; });
  assert.deepStrictEqual(st, ['Weather', 5, true, true, false, 400], 'set saved across reload');
  // Battle the Dragon takes a question from the board
  await p.click('#top [data-k=map]'); await p.click('.place[data-act=raid]'); await p.click('[data-act=raidSpin]');
  await p.waitForFunction(() => window.__battle.state() && window.__battle.state().phase === 'ask', null, { timeout: 30000 });
  await p.click('[data-act=raidPick]'); await p.waitForTimeout(150); await shot('6_dragon_pick');
  await p.click('.qcell[data-c="4"][data-q="0"]');
  st = await p.evaluate(() => { const B = window.__battle.state(); return [B.q, B.a, B.masked, document.querySelector('#rq').value]; });
  assert.deepStrictEqual(st, [cell(0, 4).q, cell(0, 4).a, true, cell(0, 4).q], 'question and answer filled in, typing hidden');
  await p.click('[data-act=raidJudgeNow]');
  assert.ok((await p.textContent('#qtext')).includes('Where you should go'), 'question shown in the fight');
  const tis = await p.evaluate(() => window.__battle.state().teams.map(t => t.i));
  for (const ti of tis) await p.click(`[data-act=raidMark][data-t="${ti}"][data-v="1"]`);
  await p.click('[data-act=raidResolve]'); await p.waitForTimeout(300);
  assert.strictEqual(await p.evaluate(() => window.__quiz.sets()[0].cats[4].clues[0].used), true, 'the picked question is marked as asked');
  await p.goto(URL); await p.click('.opening [data-act=switchClass][data-code=DEMO], .tile[data-code=DEMO]');
  // second set from a file, start again, delete
  fs.writeFileSync('/tmp/h9test/q/sample.html', asHtml());
  await p.click('#top [data-k=arena]'); await p.click('.place[data-act=quiz]'); await p.click('[data-act=qzHome]'); await p.click('[data-act=qzImport]');
  await p.setInputFiles('#qzFile', '/tmp/h9test/q/sample.html'); await p.waitForSelector('#qzSum');
  assert.ok((await p.textContent('#qzSum')).includes('5 categories · 25 questions'), 'file import read');
  await p.fill('#qzName', 'Second set'); await p.click('[data-act=qzSave]'); await p.click('[data-act=qzHome]');
  assert.strictEqual(await p.locator('.lrow').count(), 2, 'two sets listed'); await shot('7_sets');
  await p.click('[data-act=qzFresh][data-s="0"]');
  st = await p.evaluate(() => { const s = window.__quiz.sets()[0]; return [s.cats.every(c => c.clues.every(q => !q.used)), s.score]; });
  assert.deepStrictEqual(st, [true, [0, 0, 0, 0]], 'start again clears asked marks and scores');
  await p.click('[data-act=qzDel][data-s="1"]'); assert.strictEqual(await p.evaluate(() => window.__quiz.sets().length), 2, 'first click does not delete');
  await p.click('[data-act=qzDel][data-s="1"]'); assert.strictEqual(await p.evaluate(() => window.__quiz.sets().length), 1, 'second click deletes');
  // broken saved data does not crash
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('h9rpg.v1')); s.classes.DEMO.qsets = [null, 5, { name: 7, cats: 'x' }, { name: '<img src=x onerror=alert(1)>', cats: [{ name: null, clues: [{ q: '<i>ok</i>', v: 'abc' }, null] }] }]; localStorage.setItem('h9rpg.v1', JSON.stringify(s)); });
  await p.goto(URL); await p.click('.opening [data-act=switchClass][data-code=DEMO], .tile[data-code=DEMO]'); await p.click('#top [data-k=arena]'); await p.click('.place[data-act=quiz]');
  assert.strictEqual(await p.evaluate(() => window.__quiz.sets().length), 1, 'bad sets dropped, good one kept');
  assert.strictEqual(await p.locator('.modal img, .modal i').count(), 0, 'no markup from saved data');
  await p.click('.modal [data-act=close]'); await p.setViewportSize({ width: 1600, height: 900 }); await p.waitForTimeout(150); await shot('8_topbar_1600');
  await p.setViewportSize({ width: 1366, height: 768 }); await p.waitForTimeout(150); await shot('9_topbar_1366');
  assert.deepStrictEqual(errs, [], 'no page errors');
  console.log('ALL QUESTION IMPORT CHECKS PASSED');
  await b.close();
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
