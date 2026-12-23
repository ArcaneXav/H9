const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('assert');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); await require('./nowx')(p);
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  await p.goto('file:///mnt/project-files/h9-rpg-town/index.html');
  await p.click('[data-act=demo]');
  await p.evaluate(() => { const g = window.__game; const ks = window.Art.CLASS_KEYS; g.cur().heroes.forEach((h, i) => { h.cls = ks[(i + 2) % ks.length]; }); g.changeScore(g.cur().heroes[0], 1); g.changeScore(g.cur().heroes[0], 1); });
  // ---- stage 2: teams
  await p.click('[data-act=teams]'); await p.click('[data-act=teamCount][data-n="3"]'); await p.waitForTimeout(150);
  let st = await p.evaluate(() => { const c = window.__game.cur(); return { n: c.teams, sizes: [0, 1, 2].map(i => c.heroes.filter(h => h.team === i).length) }; });
  assert.deepStrictEqual(st, { n: 3, sizes: [3, 3, 2] }, 'auto spread into 3 teams');
  // move first hero of team 0 to team 2 by click, click
  const firstId = await p.evaluate(() => window.__game.cur().heroes[0].id);
  await p.click(`.tchip[data-id="${firstId}"]`); await p.click('.tcol[data-t="2"] h3'); await p.waitForTimeout(100);
  assert.strictEqual(await p.evaluate(() => window.__game.cur().heroes[0].team), 2, 'hero moved to team 2');
  await p.screenshot({ path: 'r1_teams.png' });
  await p.click('[data-act=teamBalance]'); await p.waitForTimeout(100);
  st = await p.evaluate(() => { const c = window.__game.cur(); return [0, 1, 2].map(i => c.heroes.filter(h => h.team === i).length).sort().join(); });
  assert.strictEqual(st, '2,3,3', 'balance keeps even sizes');
  await p.click('.modal [data-act=close]'); await p.waitForTimeout(150); await p.screenshot({ path: 'r2_main_with_teams.png' });
  // ---- roulette odds check (statistical)
  const freq = await p.evaluate(() => { const f = {}; for (let i = 0; i < 200000; i++) { const k = window.__battle.spinDragon(); f[k] = (f[k] || 0) + 1; } return f; });
  const pct = k => freq[k] / 2000;
  assert.ok(Math.abs(pct('dragon') - 68) < 1 && Math.abs(pct('super') - 9) < 0.6 && Math.abs(pct('ultima') - 3) < 0.4 && Math.abs(pct('earth') + pct('fire') + pct('water') + pct('wind') - 15) < 0.7 && Math.abs(pct('ultimate') + pct('death') - 5) < 0.5, 'roulette odds ' + JSON.stringify(freq));
  // ---- stage 3: battle
  await p.click('#top [data-k=map]'); await p.click('.place[data-act=raid]'); await p.waitForTimeout(200); await p.screenshot({ path: 'r3_battle_setup.png' });
  await p.click('[data-act=raidSpin]'); await p.waitForSelector('.raid', { timeout: 30000 }); await p.waitForTimeout(200);
  // force the earth dragon for a known trick
  await p.evaluate(() => { const B = window.__battle.state(); B.key = 'earth'; B.cfg = window.__battle.RAID.earth; B.name = 'Earth Dragon'; });
  await p.fill('#rq', 'Which planet in our solar system has the most moons, and roughly how many does it have?'); await p.fill('#ra', 'Saturn');
  await p.screenshot({ path: 'r4_battle_ask_masked.png' });
  await p.fill('#rs', '8'); await p.click('[data-act=raidGo]'); await p.waitForTimeout(700); await p.screenshot({ path: 'r5_battle_quake.png' });
  assert.ok((await p.getAttribute('#qtext', 'class')).includes('quake'), 'quake trick on at reveal');
  await p.waitForTimeout(3000); await p.screenshot({ path: 'r6_battle_countdown.png' });
  assert.ok(!(await p.getAttribute('#qtext', 'class')).includes('quake'), 'quake ends');
  const t0 = await p.evaluate(() => window.__battle.state().clock.remain);
  await p.click('[data-act=raidUse][data-k=time]'); 
  const t1 = await p.evaluate(() => window.__battle.state().clock.remain);
  assert.ok(t1 - t0 > 9000, '+10s item adds time');
  await p.click('[data-act=raidStop]'); await p.waitForTimeout(150);
  const tis = await p.evaluate(() => window.__battle.state().teams.map(t => t.i));
  await p.click(`[data-act=raidMark][data-t="${tis[0]}"][data-v="1"]`); await p.click(`[data-act=raidMark][data-t="${tis[1]}"][data-v="1"]`);
  assert.strictEqual(await p.locator('[data-act=raidResolve]').isDisabled(), true, 'resolve disabled until all marked');
  await p.click(`[data-act=raidUse][data-k=shield][data-t="${tis[2]}"]`);
  await p.click(`[data-act=raidMark][data-t="${tis[2]}"][data-v="0"]`);
  await p.click('[data-act=raidShowA]'); await p.waitForTimeout(100); await p.screenshot({ path: 'r7_battle_judge.png' });
  const before = await p.evaluate(() => { const B = window.__battle.state(); return { hp: B.hp, t: B.teams.map(t => t.hp) }; });
  await p.click('[data-act=raidResolve]'); await p.waitForTimeout(1200); await p.screenshot({ path: 'r8_battle_round_result.png' });
  await p.waitForSelector('#rq', { timeout: 15000 });
  const after = await p.evaluate(() => { const B = window.__battle.state(); return { hp: B.hp, t: B.teams.map(t => t.hp), round: B.round, dmg: B.teams.map(t => t.dmg) }; });
  assert.ok(after.hp < before.hp, 'dragon lost health'); assert.ok(after.t[0] === before.t[0] && after.t[1] === before.t[1] && after.t[2] < before.t[2], 'only the wrong team was hit');
  assert.ok(after.dmg[0] > 0 && after.dmg[2] === 0 && after.round === 2, 'damage credited, round advanced');
  await p.screenshot({ path: 'r9_battle_next_question.png' });
  // all right until victory (no timer path)
  for (let r = 0; r < 30; r++) {
    if (await p.$('.qres.over')) break;
    await p.click('[data-act=raidJudgeNow]');
    for (const ti of tis) { const sel = `[data-act=raidMark][data-t="${ti}"][data-v="1"]`; if (await p.$(sel)) await p.click(sel); }
    await p.click('[data-act=raidResolve]');
    await p.waitForFunction(() => document.querySelector('#rq') || document.querySelector('.qres.over'), null, { timeout: 20000 });
  }
  assert.ok((await p.textContent('.qres.over')).includes('VICTORY'), 'victory reached');
  await p.screenshot({ path: 'r10_battle_victory.png' });
  assert.strictEqual(await p.evaluate(() => window.__game.cur().trophies.earth), 1, 'trophy saved');
  await p.click('[data-act=raidLeave]');
  // ---- stage 4: dungeon
  await p.click('#top [data-k=map]'); await p.click('.place[data-act=dungeon]'); await p.waitForTimeout(150); await p.screenshot({ path: 'r11_dungeon_intro.png' });
  await p.click('[data-act=dunStart]'); await p.waitForTimeout(300); await p.screenshot({ path: 'r12_dungeon_turn.png' });
  await p.click('[data-act=dunCmd][data-k=magic]'); await p.waitForTimeout(400); await p.screenshot({ path: 'r13_dungeon_hit.png' });
  assert.strictEqual(await p.evaluate(() => window.__battle.dungeon().mana), 2, 'magic used a charge');
  let sawLoot = false;
  for (let i = 0; i < 80; i++) {
    const ph = await p.evaluate(() => window.__battle.dungeon().phase);
    if (ph === 'over') break;
    if (ph === 'loot') { if (!sawLoot) await p.screenshot({ path: 'r14_dungeon_loot.png' }); sawLoot = true; await p.click('.loot [data-act=dunEquip]'); }
    else if (ph === 'cmd') await p.click('[data-act=dunCmd][data-k=' + (i % 5 === 3 ? 'guard' : i % 7 === 5 ? 'potion' : 'attack') + ']:not([disabled])').catch(() => p.click('[data-act=dunCmd][data-k=attack]'));
    await p.waitForTimeout(350);
  }
  st = await p.evaluate(() => ({ ph: window.__battle.dungeon().phase, kills: window.__battle.dungeon().kills, turn: window.__battle.dungeon().turn, floor: window.__game.cur().dungeon }));
  console.log('dungeon result', JSON.stringify(st), 'sawLoot', sawLoot);
  assert.strictEqual(st.ph, 'over', 'dungeon ended'); assert.ok(st.kills >= 1, 'killed something');
  await p.screenshot({ path: 'r15_dungeon_end.png' });
  await p.click('[data-act=dunLeave]');
  // auto-attack when nobody chooses
  await p.click('#top [data-k=map]'); await p.click('.place[data-act=dungeon]'); await p.click('[data-act=dunStart]'); await p.waitForTimeout(7600);
  assert.ok(await p.evaluate(() => window.__battle.dungeon().turn) >= 1, 'party attacks by itself after 6 seconds');
  await p.click('[data-act=dunLeave]'); await p.click('[data-act=dunLeave]');
  assert.strictEqual(await p.locator('.modal').count(), 0, 'left the dungeon');
  // reload keeps teams
  await p.goto('file:///mnt/project-files/h9-rpg-town/index.html'); await p.click('.opening [data-act=switchClass][data-code=DEMO], .tile[data-code=DEMO]');
  assert.strictEqual(await p.evaluate(() => window.__game.cur().teams), 3, 'teams saved');
  assert.deepStrictEqual(errs, [], 'no page errors');
  console.log('ALL STAGE 2-4 CHECKS PASSED');
  await b.close();
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
