/* Measured speed of the preview in headless Chrome on this cloud machine, with the CPU slowed 1x, 4x and 6x.
   This is NOT the classroom PC: it has no graphics card here (software drawing) and a different processor. */
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const { spawn } = require('child_process');
const DIR = process.env.TOWN_DIR || '/mnt/project-files/h9-rpg-town/', SHOTS = process.env.SHOTS || '';
const srv = spawn('python3', ['-m', 'http.server', '8774', '--bind', '127.0.0.1', '--directory', DIR], { stdio: 'ignore' });
process.on('exit', () => srv.kill());
const NAMES = ['Mina', 'Jun-ho', 'Bartholomew', 'Seo-yeon', 'Li', 'Maximilian', 'Ha-eun', 'Jo', 'Dong-hyun', 'Yuna', 'Alexander', 'Soo', 'Guest A', 'Guest B'];
const JOBS = ['knight', 'mage', 'ranger', 'priest', 'monk', 'rogue', 'bard', 'crusader', null, 'priest', 'mage', 'knight', 'bard', 'monk'];
const HAIR = ['twintails', 'ponytail', 'long', 'twintails', 'short', 'spiky', 'bob', 'long', 'ponytail', 'ponytail', 'twintails', 'bob', 'long', 'twintails'];
const frames = (p, ms) => p.evaluate(ms => new Promise(res => { const t = []; const t0 = performance.now(); const f = now => { t.push(now); if (now - t0 < ms) requestAnimationFrame(f); else { const d = t.slice(1).map((x, i) => x - t[i]).sort((a, b) => a - b); res({ fps: +((d.length) / ((t[t.length - 1] - t[0]) / 1000)).toFixed(1), worst_ms: Math.round(d[d.length - 1]), p95_ms: Math.round(d[Math.floor(d.length * 0.95)]), slow_frames_pct: +(100 * d.filter(x => x > 50).length / d.length).toFixed(1) }); } }; requestAnimationFrame(f); }), ms);
(async () => {
  await new Promise(r => setTimeout(r, 1200));
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const all = {};
  for (const rate of [1, 4, 6]) {
    const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    const t0 = Date.now(); await p.goto('http://127.0.0.1:8774/index.html'); await p.click('[data-act=demo]');
    await p.evaluate(({ NAMES, JOBS, HAIR }) => { const c = window.__game.cur(), base = JSON.parse(JSON.stringify(c.heroes[0]));
      c.heroes = NAMES.map((nm, i) => Object.assign(JSON.parse(JSON.stringify(base)), { id: 'h' + i, name: nm, cls: JOBS[i], gender: i % 2 ? 'm' : 'f', hair: HAIR[i], hairColor: window.Art.HAIR_COLORS[(i * 3) % window.Art.HAIR_COLORS.length][0], skin: window.Art.SKINS[i % window.Art.SKINS.length][0], score: 0, peak: 0, spent: 0, hurt: false, guest: i >= 12, team: i % 3, gold: 300 }));
      c.teams = 3; window.Game.save(); window.Game.render(); }, { NAMES, JOBS, HAIR });
    await p.waitForFunction(() => { const c = [...document.querySelectorAll('#party canvas.paint')]; return c.length === 14 && c.every(x => x.getAttribute('data-done')); }, null, { timeout: 60000 });
    const cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate });
    const R = { }; await p.mouse.move(700, 5);
    R.town_full = await frames(p, 5000);
    // scoring while the town is moving: time from the click to the next drawn frame
    R.score_click = await p.evaluate(() => new Promise(async res => { const ts = []; for (let i = 0; i < 20; i++) { const btn = document.querySelectorAll('#party .pmb.add1')[i % 14]; const sc = btn.parentElement.querySelector('.sc'), before = sc.textContent; const t0 = performance.now(); btn.click();
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); const nb = document.querySelectorAll('#party .pmb.add1')[i % 14].parentElement.querySelector('.sc').textContent; if (nb === before) return res({ error: 'score did not change' }); ts.push(performance.now() - t0); await new Promise(r => setTimeout(r, 120)); }
      ts.sort((a, b) => a - b); res({ median_ms: Math.round(ts[10]), worst_ms: Math.round(ts[19]) }); }));
    // 30 fast clicks on one student: every click must count
    R.fast_clicks = await p.evaluate(async () => { const g = window.__game, id = g.cur().heroes[3].id, s0 = g.cur().heroes[3].score; const t0 = performance.now(); for (let i = 0; i < 30; i++) { document.querySelector(`#party .pmb.add1[data-id="${id}"]`).click(); await new Promise(r => setTimeout(r, 15)); } return { counted: g.cur().heroes[3].score - s0, of: 30, total_ms: Math.round(performance.now() - t0) }; });
    await p.evaluate(() => { const c = window.__game.cur(); c.heroes.forEach(h => { h.score = 0; h.peak = 0; }); window.Game.save(); window.Game.render(); });
    // open the shop: click to drawn
    R.shop_open_ms = await p.evaluate(() => new Promise(async res => { const t0 = performance.now(); window.Game.closeModal(); document.querySelector('[data-act=place][data-k=town]').click(); document.querySelector('.modal [data-act=shop]').click(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); res(Math.round(performance.now() - t0)); }));
    await p.evaluate(() => window.Game.closeModal());
    // Simple effects
    await p.click('[data-act=settings]'); const low = p.locator('.modal [data-act=setFx][data-v="1"], .modal [data-act=lowFx][data-v="1"]'); 
    R.simple_switch = await p.evaluate(() => { const b = [...document.querySelectorAll('.modal button')].find(x => /^Simple/.test(x.textContent.trim())); if (!b) return false; b.click(); return document.body.classList.contains('lowfx'); });
    await p.evaluate(() => window.Game.closeModal()); await p.mouse.move(700, 5);
    R.town_simple = await frames(p, 5000);
    if (SHOTS && rate === 1) await p.screenshot({ path: SHOTS + 'town_simple.png' });
    R.town_simple_moving_things = await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length);
    await p.evaluate(() => { const b0 = document.querySelector('[data-act=settings]'); b0.click(); const b = [...document.querySelectorAll('.modal button')].find(x => /^Full/.test(x.textContent.trim())); if (b) b.click(); window.Game.closeModal(); });
    R.town_full_moving_things = await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length);
    for (const mode of ['full', 'simple']) {
      await p.goto('http://127.0.0.1:8774/index.html'); await p.click('.tile[data-code=DEMO]'); await cdp.send('Emulation.setCPUThrottlingRate', { rate });
      await p.waitForFunction(() => { const c = [...document.querySelectorAll('#party canvas.paint')]; return c.length === 14 && c.every(x => x.getAttribute('data-done')); }, null, { timeout: 60000 });
      await p.evaluate(mode => { document.querySelector('[data-act=settings]').click(); const b = [...document.querySelectorAll('.modal button')].find(x => new RegExp('^' + (mode === 'simple' ? 'Simple' : 'Full')).test(x.textContent.trim())); b.click(); window.Game.closeModal(); if (document.body.classList.contains('lowfx') !== (mode === 'simple')) throw new Error('effects switch failed'); }, mode);
      const S2 = SHOTS && rate === 1 ? SHOTS + mode + '_' : '';
      await p.click('#top [data-k=map]'); await p.click('.place[data-act=raid]'); await p.click('[data-act=raidSpin]'); await p.waitForSelector('.raid', { timeout: 90000 });
      await p.evaluate(() => { const B = window.__battle.state(); B.key = 'earth'; B.cfg = window.__battle.RAID.earth; B.name = 'Earth Dragon'; });
      await p.fill('#rq', 'What is the past tense of "go"?'); await p.fill('#rs', '20'); await p.click('[data-act=raidGo]');
      R['battle_question_' + mode] = await frames(p, 5000);
      if (S2) { for (let i = 0; i < 3; i++) { await p.screenshot({ path: S2 + 'battle' + i + '.png' }); await p.waitForTimeout(500); } }
      await p.click('[data-act=raidStop]'); const tis = await p.evaluate(() => window.__battle.state().teams.map(t => t.i));
      for (const ti of tis) await p.click(`[data-act=raidMark][data-t="${ti}"][data-v="1"]`);
      const fr = frames(p, 4000); await p.click('[data-act=raidResolve]'); if (S2) { await p.waitForTimeout(350); await p.screenshot({ path: S2 + 'battle3.png' }); } R['battle_attack_' + mode] = await fr;
      await p.goto('http://127.0.0.1:8774/index.html'); await p.click('.tile[data-code=DEMO]'); await cdp.send('Emulation.setCPUThrottlingRate', { rate });
      await p.waitForFunction(() => { const c = [...document.querySelectorAll('#party canvas.paint')]; return c.length === 14 && c.every(x => x.getAttribute('data-done')); }, null, { timeout: 60000 });
      await p.click('#top [data-k=map]'); await p.click('.place[data-act=dungeon]'); await p.click('[data-act=dunStart]'); await p.waitForTimeout(500);
      const fr2 = frames(p, 6000);
      for (let i = 0; i < 7; i++) { await p.evaluate(() => { const ph = window.__battle.dungeon().phase; const q = ph === 'loot' ? document.querySelector('.loot [data-act=dunEquip]') : document.querySelector('[data-act=dunCmd][data-k=attack]:not([disabled])'); if (q) q.click(); }); if (S2 && i < 4) { await p.waitForTimeout(250); await p.screenshot({ path: S2 + 'dungeon' + i + '.png' }); } await p.waitForTimeout(700); }
      R['dungeon_fight_' + mode] = await fr2; R['dungeon_turns_' + mode] = await p.evaluate(() => window.__battle.dungeon().turn);
    }
    R.page_errors = errs;
    all['cpu_' + rate + 'x'] = R; await p.close();
  }
  console.log(JSON.stringify(all, null, 1));
  await b.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
