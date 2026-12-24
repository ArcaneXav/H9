/* battle.js: teams, Battle the Dragon (a trivia fight the teacher drives), and the Dungeon run.
   Uses window.Game from game.js. Fights live in memory only: a page reload ends the fight, the class save is untouched.
   Values marked GUESS are first-pass numbers meant to be tuned. */
(function () {
  'use strict';
  const G = window.Game, A = window.Art;
  const { $, esc, rnd, pick, clamp, TEAMS, RARITY, SLOTS } = G;
  const diff = () => (G.cur() ? G.cur().settings.difficulty : 1);
  const mini = h => `<span class="mini">${G.figureHTML(h)}</span>`;
  /* True random from the browser's secure source, 0 <= x < 1. */
  const trueRandom = () => { try { return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296; } catch (e) { return Math.random(); } };

  /* =====================================================================
     TEAMS
     ===================================================================== */
  let pickedId = null;
  function teamPower(c, i) { return Math.round(c.heroes.filter(h => G.teamOf(c, h) === i).reduce((a, h) => a + G.power(h), 0)); }
  function openTeams() {
    const c = G.cur(); if (!c) return;
    const n = c.teams, loose = c.heroes.filter(h => G.teamOf(c, h) < 0);
    const chip = h => `<button class="tchip ${pickedId === h.id ? 'on' : ''}" data-act="teamPick" data-id="${h.id}">${mini(h)}<span>${esc(h.name)}</span></button>`;
    const col = i => {
      const hs = c.heroes.filter(h => G.teamOf(c, h) === i);
      return `<div class="tcol" data-act="teamDrop" data-t="${i}" style="--tc:${TEAMS[i].color}"><h3>${TEAMS[i].name} team <small>${hs.length} hero${hs.length === 1 ? '' : 'es'} · power ${teamPower(c, i)}</small></h3>${hs.map(chip).join('') || '<p class="dim">Empty</p>'}</div>`;
    };
    const cnt = k => `<button class="btn ${n === k ? 'on' : ''}" data-act="teamCount" data-n="${k}">${k === 1 ? 'One team' : k + ' teams'}</button>`;
    let cols = ''; for (let i = 0; i < n; i++) cols += col(i);
    if (loose.length) cols += `<div class="tcol loose" data-act="teamDrop" data-t="-1" style="--tc:#8f88b8"><h3>No team yet <small>${loose.length}</small></h3>${loose.map(chip).join('')}</div>`;
    G.modal(`<h2>Teams · ${esc(c.code)}</h2>
      <div class="row wrap"><span class="dim">How many teams?</span>${cnt(1)}${cnt(2)}${cnt(3)}${cnt(4)}</div>
      ${n > 1 ? `<p class="dim">Click a hero, then click the team to move them to. ${pickedId ? '<b class="gold">Now click a team.</b>' : ''}</p>
      <div class="tgrid" style="--n:${n + (loose.length ? 1 : 0)}">${cols}</div>
      <div class="row wrap"><button class="btn" data-act="teamShuffle">🎲 Shuffle evenly</button><button class="btn" data-act="teamBalance">⚖ Balance by power</button>`
        : '<p class="dim">The whole class plays as one team.</p><div class="row wrap">'}
      <span class="grow"></span><button class="btn primary" data-act="close">Done</button></div>`, 'wide');
  }
  function spread(c, order) { order.forEach((h, i) => { h.team = i % c.teams; }); }
  function balance(c) {
    const tot = new Array(c.teams).fill(0), cnt = new Array(c.teams).fill(0), cap = Math.ceil(c.heroes.length / c.teams);
    c.heroes.slice().sort((a, b) => G.power(b) - G.power(a)).forEach(h => {
      let best = -1; for (let i = 0; i < c.teams; i++) if (cnt[i] < cap && (best < 0 || tot[i] < tot[best])) best = i;
      h.team = best; tot[best] += G.power(h); cnt[best]++;
    });
  }
  /* Heroes without a team join the smallest one, so nobody is left out of a fight. */
  function placeLoose(c) {
    if (c.teams <= 1) return 0;
    let moved = 0;
    for (const h of c.heroes) {
      if (G.teamOf(c, h) >= 0) continue;
      const size = i => c.heroes.filter(x => G.teamOf(c, x) === i).length;
      let best = 0; for (let i = 1; i < c.teams; i++) if (size(i) < size(best)) best = i;
      h.team = best; moved++;
    }
    return moved;
  }

  /* =====================================================================
     BATTLE THE DRAGON
     ===================================================================== */
  /* Chances out of 100, approved by James. */
  const ODDS = [['dragon', 68], ['earth', 3.75], ['fire', 3.75], ['water', 3.75], ['wind', 3.75], ['super', 9], ['ultimate', 2.5], ['death', 2.5], ['ultima', 3]];
  /* GUESS: rounds = how many all-teams-right rounds the dragon lasts; ref = hero power the dragon expects;
     hit = share of a team's health one wrong answer costs; tricks = how it interferes with the question. */
  const RAID = {
    dragon: { grp: 0, rounds: 4, ref: 8, hit: 0.20, tricks: [] },
    earth: { grp: 1, rounds: 5, ref: 16, hit: 0.25, physResist: 0.5, tricks: ['quake'] },
    fire: { grp: 1, rounds: 5, ref: 16, hit: 0.30, tricks: ['flare'] },
    water: { grp: 1, rounds: 5, ref: 16, hit: 0.22, regen: 0.04, tricks: ['ripple'] },
    wind: { grp: 1, rounds: 5, ref: 16, hit: 0.25, tricks: ['gust'] },
    super: { grp: 2, rounds: 6, ref: 28, hit: 0.30, tricks: ['quake', 'gust'] },
    ultimate: { grp: 3, rounds: 7, ref: 45, hit: 0.34, regen: 0.02, tricks: ['quake', 'gust', 'flare'] },
    death: { grp: 3, rounds: 7, ref: 45, hit: 0.38, tricks: ['dark', 'gust'] },
    ultima: { grp: 4, rounds: 8, ref: 70, hit: 0.42, regen: 0.02, tricks: ['quake', 'gust', 'dark', 'flare'] }
  };
  const TRICKS = {
    quake: ['Earthquake', 'The question shakes when it appears.'], ripple: ['Tidal blur', 'The question starts out blurred.'],
    gust: ['Wind gust', 'The clock runs much faster for a moment.'], flare: ['Fire breath', 'Burns 3 seconds off the clock.'],
    dark: ['Darkness', 'The question vanishes for a moment.']
  };
  const GROUP = ['Common', 'Elemental', 'Super', 'Legendary', 'Ultima'];
  const WIN_XP = [3, 5, 8, 12, 20];
  const dragonName = key => G.DRAGONS.find(d => d.key === key).name;
  function spinDragon() { let x = trueRandom() * 100; for (const [k, w] of ODDS) { if (x < w) return k; x -= w; } return 'dragon'; }

  let B = null;            // the fight in progress
  let raf = 0, spinTimer = 0;
  function stopLoops() { cancelAnimationFrame(raf); raf = 0; clearTimeout(spinTimer); clearTimeout(dunTimer); }

  function openRaidSetup() {
    const c = G.cur(); if (!c) return;
    if (!c.heroes.length) return G.toast('Add heroes to the roster first.');
    const moved = placeLoose(c); if (moved) { G.save(); G.render(); }
    B = { phase: 'setup', mode: (B && B.mode) || 'coop', secs: (B && B.secs) || 20 };
    drawSetup();
  }
  function drawSetup() {
    const c = G.cur();
    const odds = [['Dragon', 68], ['Earth, Fire, Water or Wind Dragon', 15], ['Super Dragon', 9], ['Ultimate or Death Dragon', 5], ['Ultima Dragon', 3]];
    const beaten = Object.keys(c.trophies).map(k => dragonName(k) + ' ×' + c.trophies[k]).join(' · ');
    G.modal(`<div class="rsetup"><div>
        <h2>⚔ Battle the Dragon</h2>
        <p>${c.teams > 1 ? c.teams + ' teams' : 'The class is one team'} · ${c.heroes.length} heroes. You ask trivia questions. Teams that answer right attack; teams that answer wrong get hit.</p>
        <div class="fl"><span>Teams</span><div class="row tight wrap"><button class="btn sm ${B.mode === 'coop' ? 'on' : ''}" data-act="raidMode" data-v="coop">Work together</button>
          <button class="btn sm ${B.mode === 'versus' ? 'on' : ''}" data-act="raidMode" data-v="versus" ${c.teams > 1 ? '' : 'disabled'}>Compete for most damage</button>
          <button class="btn sm" data-act="teams">Change teams…</button></div></div>
        <table class="odds"><tr><th>Which dragon appears</th><th>Chance</th></tr>${odds.map(o => `<tr><td>${o[0]}</td><td>${o[1]}%</td></tr>`).join('')}</table>
        ${beaten ? `<p class="dim">Defeated so far: ${beaten}</p>` : ''}
      </div>
      <div class="wheel" id="wheel">${G.DRAGONS.map(d => `<div class="wslot" data-k="${d.key}">${A.dragonSVG(d.key)}<b>${d.name}</b></div>`).join('')}<div class="wq" id="wq">?</div></div></div>
      <div class="row end"><button class="btn" data-act="raidLeave">Close</button><button class="btn primary big" data-act="raidSpin" id="spinBtn">Spin for a dragon</button></div>`, 'wide locked');
  }
  function spin() {
    if (!B || B.phase !== 'setup') return;
    B.phase = 'spin';
    const result = spinDragon(), keys = G.DRAGONS.map(d => d.key);
    $('#spinBtn').disabled = true; $('#wq').remove();
    const show = k => document.querySelectorAll('.wslot').forEach(el => el.classList.toggle('on', el.dataset.k === k));
    const steps = G.lowFx() ? 10 : 24; let i = 0, last = null;
    const step = () => {
      if (!B || B.phase !== 'spin' || !$('#wheel')) return;
      i++;
      if (i >= steps) { show(result); $('#wheel').classList.add('landed'); spinTimer = setTimeout(() => startRaid(result), 1700); return; }
      let k; do { k = pick(keys); } while (k === last); last = k; show(k);
      spinTimer = setTimeout(step, 60 + i * i * 0.9);
    };
    step();
  }

  function startRaid(key) {
    const c = G.cur(); if (!c || !B) return;
    const cfg = RAID[key], d = diff();
    const teams = [];
    for (let i = 0; i < c.teams; i++) {
      const members = c.heroes.filter(h => G.teamOf(c, h) === i); if (!members.length) continue;
      const max = Math.round(members.reduce((a, h) => a + G.maxHp(h), 0) * (1 + 0.06 * Math.min(3, members.filter(h => h.cls === 'wmage').length)));   // GUESS: White Mage barrier = 6% more team health each, up to three
      teams.push({ i, name: c.teams > 1 ? TEAMS[i].name + ' team' : 'The class', color: c.teams > 1 ? TEAMS[i].color : '#ffc53d', members, max, hp: max,
        power: members.reduce((a, h) => a + G.power(h, cfg.physResist), 0), dmg: 0, streak: 0, mark: null,
        shield: 1, shielded: false, time: 1, heal: members.some(h => h.cls === 'priest') ? 1 : 0 });
    }
    const partyPower = teams.reduce((a, t) => a + t.power, 0);
    const maxHp = Math.max(10, Math.round(cfg.rounds * (0.5 * partyPower + 0.5 * c.heroes.length * cfg.ref) * d));
    B = Object.assign(B, { phase: 'ask', key, cfg, name: dragonName(key), teams, maxHp, hp: maxHp, round: 1, q: '', a: '', showA: false, last: [], masked: true, leaveArmed: false });
    drawRaid();
  }

  const qSize = t => (t.length > 420 ? 20 : t.length > 240 ? 26 : t.length > 120 ? 32 : t.length > 50 ? 40 : 52);
  function teamPanel(t) {
    const ko = t.hp <= 0, judging = B.phase === 'judge', live = B.phase === 'ask' || B.phase === 'count' || B.phase === 'judge';
    return `<div class="tp ${ko ? 'ko' : ''} ${t.mark === true ? 'right' : t.mark === false ? 'wrong' : ''}" style="--tc:${t.color}" data-tp="${t.i}">
      <div class="tph"><b>${t.name}</b>${t.streak >= 2 ? `<span class="streak" title="Right answers in a row">🔥${t.streak}</span>` : ''}${t.shielded ? '<span class="shd" title="Shield is up">🛡</span>' : ''}
        <span class="grow"></span><span class="tdmg" title="Damage dealt">⚔ ${Math.round(t.dmg)}</span></div>
      <div class="hpbar"><i style="width:${t.hp / t.max * 100}%"></i></div><div class="tphp">${ko ? 'Knocked out' : Math.round(t.hp) + ' / ' + t.max + ' HP'}</div>
      <div class="tpm">${t.members.map(mini).join('')}</div>
      ${judging && !ko ? `<div class="row tight"><button class="btn mk ok ${t.mark === true ? 'on' : ''}" data-act="raidMark" data-t="${t.i}" data-v="1">✔ Right</button><button class="btn mk no ${t.mark === false ? 'on' : ''}" data-act="raidMark" data-t="${t.i}" data-v="0">✘ Wrong</button></div>` : ''}
      ${live ? `<div class="row tight wrap">
        <button class="btn sm" data-act="raidUse" data-k="shield" data-t="${t.i}" ${t.shield && !t.shielded && !ko ? '' : 'disabled'} title="Halves the next hit on this team">🛡 Shield ${t.shield}</button>
        <button class="btn sm" data-act="raidUse" data-k="time" data-t="${t.i}" ${t.time && B.phase === 'count' && !ko ? '' : 'disabled'} title="Adds 10 seconds to the clock">⏳ +10s ${t.time}</button>
        ${t.members.some(h => h.cls === 'priest') ? `<button class="btn sm" data-act="raidUse" data-k="heal" data-t="${t.i}" ${t.heal && t.hp < t.max ? '' : 'disabled'} title="The Priest restores 35% health, even from a knockout">✚ Heal ${t.heal}</button>` : ''}</div>` : ''}
    </div>`;
  }
  function drawRaid() {
    if (!B) return;
    const c = B.cfg;
    let mid;
    if (B.phase === 'ask' && B.picking && window.QuizExt) {
      mid = `<div class="qask"><div class="row"><h3>Pick question ${B.round}</h3><span class="grow"></span><button class="btn" data-act="raidPick">Back</button></div>${window.QuizExt.pickerHTML(B.pickSet || 0)}</div>`;
    } else if (B.phase === 'ask') {
      mid = `<div class="qask">
        ${B.last.length ? `<div class="lastr">${B.last.map(l => `<div>${l}</div>`).join('')}</div>` : ''}
        <div class="row"><h3>Question ${B.round}</h3><span class="grow"></span>${window.QuizExt && window.QuizExt.hasSets() ? '<button class="btn" data-act="raidPick" title="Take the question from an imported set">📋 From the question board</button>' : ''}</div>
        <textarea id="rq" class="in area ${B.masked ? 'masked' : ''}" rows="4" placeholder="Paste or type the question here. Leave empty to ask it out loud."></textarea>
        <div class="row wrap"><input id="ra" class="in grow ${B.masked ? 'masked' : ''}" placeholder="Answer (optional, stays hidden until you reveal it)" autocomplete="off">
          <button class="btn sm" data-act="raidMask" title="Hide or show what you type, so the class cannot read ahead">${B.masked ? '👁 Show typing' : '🙈 Hide typing'}</button></div>
        <div class="row wrap"><span class="dim">Time</span><input id="rs" class="in short" type="number" min="5" max="600" value="${B.secs}"><span class="dim">seconds</span>
          ${[10, 20, 30, 60, 120].map(s => `<button class="btn sm" data-act="raidSecs" data-n="${s}">${s < 60 ? s + 's' : s / 60 + ' min'}</button>`).join('')}
          <span class="grow"></span><button class="btn" data-act="raidJudgeNow" title="Skip the timer and go straight to marking">No timer</button>
          <button class="btn primary big" data-act="raidGo">Reveal and start the clock</button></div></div>`;
    } else if (B.phase === 'count' || B.phase === 'judge') {
      const over = B.phase === 'judge';
      mid = `<div class="qshow"><div class="qtop"><span class="qn">Question ${B.round}</span><span id="trick" class="trick"></span><span class="grow"></span>
          <div class="clock ${over ? 'done' : ''}" id="clock">${over ? (B.timed ? "TIME'S UP" : 'Answer!') : ''}</div></div>
        <div class="qtext" id="qtext" style="font-size:${qSize(B.q)}px">${B.q ? esc(B.q) : '<span class="dim">Listen to the question…</span>'}</div>
        ${over && B.showA ? `<div class="qans">Answer: <b>${esc(B.a)}</b></div>` : ''}
        <div class="row wrap">${over
          ? `${B.a && !B.showA ? '<button class="btn" data-act="raidShowA">Reveal the answer</button>' : ''}<span class="dim">Mark each team, then resolve.</span><span class="grow"></span>
             <button class="btn primary big" data-act="raidResolve" ${B.teams.every(t => t.hp <= 0 || t.mark !== null) ? '' : 'disabled'}>Resolve the round</button>`
          : `<button class="btn" data-act="raidPause" id="pauseBtn">Pause</button><span class="grow"></span><button class="btn primary" data-act="raidStop">Stop the clock</button>`}</div></div>`;
    } else if (B.phase === 'anim') {
      mid = `<div class="qres" id="qres"></div>`;
    } else {
      mid = `<div class="qres over">${B.overHtml}</div>`;
    }
    G.modal(`<div class="raid">
      <div class="rd"><div class="rdh"><b>${B.name}</b><span class="rtag" style="--rc:${RARITY[c.grp].color}">${GROUP[c.grp]}</span></div>
        <div class="hpbar big"><i id="dhp" style="width:${B.hp / B.maxHp * 100}%"></i></div><div class="tphp" id="dhpTxt">${Math.round(B.hp)} / ${B.maxHp} HP</div>
        <div class="dwrap ${B.hp <= 0 ? 'dead' : ''}" id="dwrap">${A.dragonSVG(B.key, 'b')}<div id="dfloat"></div></div>
        <div class="tricks">${c.tricks.map(k => `<span title="${TRICKS[k][1]}">${TRICKS[k][0]}</span>`).join('') || '<span>No tricks</span>'}${c.regen ? '<span title="Heals every round">Regenerates</span>' : ''}${c.physResist ? '<span title="Strength damage is halved">Stone hide</span>' : ''}</div></div>
      <div class="rq">${mid}</div>
      <div class="rt" style="--n:${B.teams.length}">${B.teams.map(teamPanel).join('')}</div>
      <button class="btn sm leave" data-act="raidLeave">${B.phase === 'over' ? 'Close' : B.leaveArmed ? 'Click again to leave the fight' : 'Leave fight'}</button>
    </div>`, 'arena cave locked');
    if (B.phase === 'ask' && !B.picking) {
      const q = $('#rq'), a = $('#ra'), s = $('#rs');
      q.value = B.q; a.value = B.a;
      q.addEventListener('input', () => { B.q = q.value; }); a.addEventListener('input', () => { B.a = a.value; });
      s.addEventListener('input', () => { B.secs = clamp(Math.round(Number(s.value)) || 20, 5, 600); });
    }
  }

  /* ----- the countdown and the dragon's tricks ----- */
  function startCount() {
    B.q = B.q.trim(); B.a = B.a.trim(); B.showA = false; B.timed = true;
    B.teams.forEach(t => { t.mark = null; });
    const total = B.secs * 1000, tr = B.cfg.tricks, ev = [];
    const span = (lo, hi) => rnd(lo, hi) * total;
    if (tr.includes('quake')) ev.push({ k: 'quake', at: 0, len: Math.min(4500, total * 0.3) });
    if (tr.includes('ripple')) ev.push({ k: 'ripple', at: 0, len: Math.min(3500, total * 0.25) });
    if (total >= 8000) {
      if (tr.includes('gust')) ev.push({ k: 'gust', at: span(0.25, 0.55), len: Math.min(4000, total * 0.2) });
      if (tr.includes('dark')) ev.push({ k: 'dark', at: span(0.3, 0.7), len: Math.min(3000, total * 0.15) });
      if (tr.includes('flare')) ev.push({ k: 'flare', at: span(0.2, 0.6), len: 1500 });
    }
    B.clock = { total, remain: total, real: 0, paused: false, ev, lastT: 0 };
    B.phase = 'count'; drawRaid(); tick(0);
  }
  function tick(now) {
    if (!B || B.phase !== 'count') return;
    const k = B.clock;
    if (!k.lastT) k.lastT = now || performance.now();
    const t = now || performance.now(), dt = Math.min(250, t - k.lastT); k.lastT = t;
    const clockEl = $('#clock'), q = $('#qtext'), trick = $('#trick');
    if (!clockEl) return;
    if (!k.paused) {
      k.real += dt;
      let speed = 1, label = '', cls = '';
      for (const e of k.ev) {
        const on = k.real >= e.at && k.real < e.at + e.len;
        if (e.k === 'flare' && k.real >= e.at && !e.done) { e.done = true; k.remain = Math.max(1000, k.remain - 3000); }
        if (!on) continue;
        label = TRICKS[e.k][0].toUpperCase() + '!';
        if (e.k === 'gust') { speed = 2.5; cls += ' gust'; }
        if (e.k === 'quake') cls += ' quake';
        if (e.k === 'ripple') cls += ' ripple';
        if (e.k === 'dark') cls += ' dark';
        if (e.k === 'flare') cls += ' flare';
      }
      k.remain -= dt * speed;
      if (q.className !== 'qtext' + cls) q.className = 'qtext' + cls;   // write only what changed: the clock runs on every frame
      if (trick.textContent !== label) trick.textContent = label;
      clockEl.classList.toggle('fast', speed > 1); clockEl.classList.toggle('flare', cls.includes('flare'));
    }
    if (k.remain <= 0) { toJudge(); return; }
    const s = k.remain / 1000;
    const shown = s >= 60 ? Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') : s < 10 ? s.toFixed(1) : String(Math.ceil(s));
    if (clockEl.textContent !== shown) clockEl.textContent = shown;
    clockEl.classList.toggle('low', s < 5.5);
    raf = requestAnimationFrame(tick);
  }
  function toJudge() { cancelAnimationFrame(raf); B.phase = 'judge'; drawRaid(); }

  /* ----- one round ----- */
  function resolveRound() {
    const c = B.cfg, d = diff(), lines = [];
    const active = B.teams.filter(t => t.hp > 0), right = active.filter(t => t.mark === true), wrong = active.filter(t => t.mark === false);
    const unison = active.length >= 2 && right.length === active.length;
    const link = !unison && right.length >= 2;
    let total = 0;
    for (const t of right) {
      t.streak++;
      const dmg = Math.max(1, Math.round(t.power * rnd(0.9, 1.1) * (unison ? 1.5 : link ? 1.2 : 1) * (t.streak >= 3 ? 1.5 : 1)));
      t.dmg += dmg; total += dmg;
      const castle = B.teams.length > 1 && window.BoardExt ? (window.BoardExt.earn(t.i), ' · +1 🏯 castle') : '';
      lines.push(`<span style="color:${t.color}">${t.name}</span> attacks for <b>${dmg}</b>${t.streak >= 3 ? ' 🔥 on fire!' : ''}${castle}`);
    }
    wrong.forEach(t => { t.streak = 0; });
    if (unison) lines.unshift('<b class="gold">UNISON ATTACK!</b> Every team was right: +50% damage and the dragon is stunned.');
    else if (link) lines.unshift('<b class="gold">LINK ATTACK!</b> Teams combine for +20% damage.');
    B.hp = Math.max(0, B.hp - total);
    const hits = [];
    if (B.hp > 0 && !unison) {
      const special = right.length === 0;
      if (special) lines.push(`<b class="red">${B.name} unleashes a special attack on everyone!</b>`);
      for (const t of (special ? active : wrong)) {
        let dmg = c.hit * (0.5 * t.max + 0.5 * t.members.length * 60) * d * rnd(0.9, 1.1) * (special ? 1.3 : 1);
        const blocked = t.shielded; if (blocked) { dmg *= 0.5; t.shielded = false; }
        dmg = Math.max(1, Math.round(dmg)); t.hp = Math.max(0, t.hp - dmg); hits.push(t.i);
        lines.push(`<span style="color:${t.color}">${t.name}</span> ${blocked ? 'blocks and' : ''} takes <b class="red">${dmg}</b>${t.hp <= 0 ? ' and is knocked out!' : ''}`);
      }
      if (c.regen) { const heal = Math.round(B.maxHp * c.regen); B.hp = Math.min(B.maxHp, B.hp + heal); lines.push(`${B.name} regenerates ${heal} health.`); }
    }
    if (B.qref && window.QuizExt) { window.QuizExt.markUsed(B.qref[0], B.qref[1], B.qref[2]); B.qref = null; }
    if (right.length && B.teams.length > 1) G.save();          // castles earned for the Castle Board
    B.last = lines; B.teams.forEach(t => { t.mark = null; });
    const win = B.hp <= 0, lose = !win && B.teams.every(t => t.hp <= 0);
    B.phase = 'anim'; drawRaid(); playRound(lines, total, hits, win, lose);
  }
  function playRound(lines, total, hits, win, lose) {
    const box = $('#qres'); let i = 0;
    if (total > 0) { const dw = $('#dwrap'); dw.classList.add('hit'); $('#dfloat').innerHTML = `<b class="dmg">−${total}</b>`; }
    hits.forEach(ti => { const el = document.querySelector('[data-tp="' + ti + '"]'); if (el) el.classList.add('ouch'); });
    const step = () => {
      if (!B || B.phase !== 'anim' || !box.isConnected) return;
      if (i < lines.length) { const d = document.createElement('div'); d.className = 'rline'; d.innerHTML = lines[i++]; box.appendChild(d); spinTimer = setTimeout(step, G.lowFx() ? 450 : 800); return; }
      spinTimer = setTimeout(() => {
        if (!B || B.phase !== 'anim') return;
        if (win || lose) return finishRaid(win);
        B.round++; B.q = ''; B.a = ''; B.phase = 'ask'; drawRaid();
      }, 1300);
    };
    step();
  }
  function finishRaid(win) {
    const c = G.cur(), grp = B.cfg.grp;
    const rank = B.teams.slice().sort((a, b) => b.dmg - a.dmg);
    let html;
    if (win) {
      const top = rank[0], versus = B.mode === 'versus' && B.teams.length > 1;
      let items = 0;
      for (const t of B.teams) {
        const r = clamp(grp + (versus && t !== top ? 0 : 1), 0, 4);
        for (const h of t.members) {
          G.addXp(h, WIN_XP[grp]);
          const order = Object.keys(SLOTS).sort((a, b) => (h.items[a] ? h.items[a].r : -1) - (h.items[b] ? h.items[b].r : -1)), slot = order[0], old = h.items[slot];
          if (!old || r > old.r) { h.items[slot] = { slot, r, name: pick(G.PREFIX[r]) + ' ' + pick(SLOTS[slot].bases) }; items++; }
        }
      }
      if (c) { c.trophies[B.key] = (c.trophies[B.key] || 0) + 1; G.save(); G.render(); }
      html = `<div class="vic big">🏆 VICTORY!</div><p>The ${B.name} is defeated in ${B.round} round${B.round === 1 ? '' : 's'}.</p>
        ${B.teams.length > 1 ? `<div class="rank">${rank.map((t, i) => `<div style="color:${t.color}">${i === 0 ? '👑 ' : ''}${t.name}: <b>${Math.round(t.dmg)}</b> damage</div>`).join('')}</div>` : ''}
        <p>Every hero gains <b>${WIN_XP[grp] * 10} gold</b>. ${items} hero${items === 1 ? '' : 'es'} found better gear${versus ? ' (' + RARITY[clamp(grp + 1, 0, 4)].name + ' for the ' + top.name + ', ' + RARITY[grp].name + ' for the rest)' : ' (' + RARITY[clamp(grp + 1, 0, 4)].name + ')'}.</p>${G.sparkles(G.lowFx() ? 8 : 20)}`;
    } else {
      html = `<div class="def big">Defeat…</div><p>Every team was knocked out. The ${B.name} flies off with ${Math.round(B.hp)} health left.</p><p class="dim">Nothing is lost. Earn more points, then battle again.</p>`;
    }
    B.phase = 'over'; B.overHtml = html; drawRaid();
  }

  /* =====================================================================
     DUNGEON (end-of-class run, about two minutes)
     ===================================================================== */
  const ROOMS = [['slime', 'Slime'], ['bat', 'Cave Bat'], ['shroom', 'Sporecap'], ['ghost', 'Lantern Ghost'], ['golem', 'Stone Warden']];
  const CMD_MS = 6000;       // time to choose before the party simply attacks
  let R = null, dunTimer = 0;

  function openDungeon() {
    const c = G.cur(); if (!c) return;
    if (!c.heroes.length) return G.toast('Add heroes to the roster first.');
    R = null;
    G.modal(`<div class="rsetup"><div><h2>🏰 Dungeon · floor ${c.dungeon}</h2>
        <p>An end-of-class run of about two minutes. The whole class fights through five rooms, and the last one holds the boss.</p>
        <p>Each turn the class shouts a command and you click it: <b>Attack</b>, <b>Magic</b> (big damage, 3 charges), <b>Guard</b> (take less damage) or <b>Potion</b> (heal everyone, 2 potions).
          If nobody chooses within 6 seconds, the party attacks. When a monster drops gear, the class picks who equips it.</p>
        <p class="dim">Clearing the floor opens floor ${c.dungeon + 1}, which is harder. Heroes keep the gold and gear they find.</p></div>
        <div class="wheel">${A.monsterSVG('golem')}</div></div>
      <div class="row end"><button class="btn" data-act="close">Not now</button><button class="btn primary big" data-act="dunStart">Enter the dungeon</button></div>`, 'wide');
  }
  function monsterFor(i, c) {
    const L = c.dungeon, n = c.heroes.length, d = diff();                              // GUESS: all numbers
    const hp = Math.round(n * (10 + 7 * L) * (1 + 0.2 * i) * (i === 4 ? 1.4 : 1) * d);
    return { key: ROOMS[i][0], name: ROOMS[i][1], boss: i === 4, max: hp, hp, atk: n * (1.5 + 0.8 * L) * (1 + 0.2 * i) * d };
  }
  function startDungeon() {
    const c = G.cur(); if (!c) return;
    R = { floor: c.dungeon, room: 0, heroes: c.heroes.map(h => ({ h, id: h.id, max: G.maxHp(h), hp: G.maxHp(h) })), potions: 2, mana: 3, kills: 0, turn: 0, phase: 'cmd', log: 'A ' + ROOMS[0][1] + ' blocks the way!', found: [] };
    R.mon = monsterFor(0, c); drawDungeon(); armCmd();
  }
  function drawDungeon() {
    if (!R) return;
    const c = G.cur(), m = R.mon;
    let bar;
    if (R.phase === 'cmd' || R.phase === 'anim') {
      const dis = R.phase === 'cmd' ? '' : 'disabled';
      bar = `<div class="cmds"><button class="btn cmd" ${dis} data-act="dunCmd" data-k="attack">⚔ Attack<small>normal hit</small></button>
        <button class="btn cmd" ${dis || (R.mana ? '' : 'disabled')} data-act="dunCmd" data-k="magic">✨ Magic<small>${R.mana} left · big damage</small></button>
        <button class="btn cmd" ${dis} data-act="dunCmd" data-k="guard">🛡 Guard<small>take far less damage</small></button>
        <button class="btn cmd" ${dis || (R.potions ? '' : 'disabled')} data-act="dunCmd" data-k="potion">🧪 Potion<small>${R.potions} left · heal everyone</small></button></div>
        <div class="cmdbar"><i id="cmdbar"></i></div>`;
    } else if (R.phase === 'loot') {
      const it = R.loot;
      bar = `<div class="loot"><div><div class="dim">The ${esc(R.lootFrom)} dropped</div><div class="iname" style="color:${RARITY[it.r].color}">${SLOTS[it.slot].icon} ${esc(it.name)}</div><div class="ieff">${RARITY[it.r].name} · ${SLOTS[it.slot].eff(it.r)}</div></div>
        <div class="row wrap"><span class="dim">Who equips it? (heroes it would improve)</span>${R.cands.map(h => `<button class="btn tchip" data-act="dunEquip" data-id="${h.id}">${mini(h)}<span>${esc(h.name)}</span></button>`).join('')}<button class="btn" data-act="dunEquip" data-id="">Leave it</button></div></div>`;
    } else bar = `<div class="loot over">${R.overHtml}</div>`;
    G.modal(`<div class="dun">
      <div class="dunh"><b>Dungeon floor ${R.floor} · room ${R.room + 1} of 5</b><span class="rooms">${ROOMS.map((r, i) => `<i class="${i < R.room ? 'done' : i === R.room ? 'now' : ''}">${i === 4 ? '👑' : i + 1}</i>`).join('')}</span><span class="grow"></span><span id="dunlog">${R.log}</span></div>
      <div class="bt-party" style="--bhh:${R.heroes.length > 10 ? 'min(21vh, 11.5vw)' : R.heroes.length > 5 ? 'min(26vh, 14vw)' : 'min(34vh, 16vw)'}">${R.heroes.map(s => `<div class="bh ${s.hp <= 0 ? 'ko' : ''}" data-bh="${s.id}">${G.figureHTML(s.h)}<div class="hpbar"><i style="width:${s.hp / s.max * 100}%"></i></div><div class="bn">${esc(s.h.name)}</div></div>`).join('')}</div>
      <div class="bt-dragon"><h2>${m.name}${m.boss ? ' <span class="rtag" style="--rc:#ffc53d">Boss</span>' : ''}</h2><div class="hpbar big"><i id="dhp" style="width:${m.hp / m.max * 100}%"></i></div><div class="tphp">${Math.round(m.hp)} / ${m.max} HP</div>
        <div class="dwrap mon ${m.hp <= 0 ? 'dead' : ''}" id="dwrap">${A.monsterSVG(m.key)}<div id="dfloat"></div></div></div>
      <div class="dunbar">${bar}</div>
      <button class="btn sm leave" data-act="dunLeave">${R.phase === 'over' ? 'Close' : R.leaveArmed ? 'Click again to leave' : 'Leave dungeon'}</button>
    </div>`, 'arena locked');
  }
  function armCmd() {
    clearTimeout(dunTimer);
    const b = $('#cmdbar'); if (b) { b.style.transition = 'none'; b.style.transform = 'scaleX(1)'; void b.offsetWidth; b.style.transition = 'transform ' + CMD_MS + 'ms linear'; b.style.transform = 'scaleX(0)'; }   // a transform, not a width: the page is not laid out again on every frame
    dunTimer = setTimeout(() => dunTurn('attack'), CMD_MS);
  }
  function dunTurn(cmd) {
    if (!R || R.phase !== 'cmd') return;
    clearTimeout(dunTimer);
    if (cmd === 'magic' && !R.mana) cmd = 'attack';
    if (cmd === 'potion' && !R.potions) cmd = 'attack';
    R.turn++;
    const c = G.cur(), m = R.mon, alive = () => R.heroes.filter(s => s.hp > 0);
    const inspire = 1 + 0.04 * Math.min(3, alive().filter(s => s.h.cls === 'bard').length);
    let total = 0, crit = false, note = '';
    if (cmd === 'potion') { R.potions--; alive().forEach(s => { s.hp = Math.min(s.max, s.hp + Math.round(s.max * 0.35)); }); note = 'Potion! Everyone heals. '; }
    if (cmd === 'magic') R.mana--;
    for (const s of alive()) {
      const cl = G.clsOf(s.h); let dmg;
      if (cmd === 'magic') dmg = (s.h.arc * cl.mag * 2.5 + s.h.str * cl.phys * 0.5 + (s.h.items.weapon ? G.WPN[s.h.items.weapon.r] : 0)) * G.effect(s.h);
      else dmg = G.power(s.h);
      dmg *= inspire * rnd(0.85, 1.15) * (cmd === 'guard' ? 0.5 : 1);
      if (s.h.cls === 'rogue' && Math.random() < 0.2) { dmg *= 2; crit = true; }
      total += Math.max(1, Math.round(dmg));
    }
    m.hp = Math.max(0, m.hp - total);
    note += (cmd === 'magic' ? 'Magic blast for ' : cmd === 'guard' ? 'Guarding. A careful hit for ' : 'The party hits for ') + total + (crit ? ' (critical!)' : '') + '.';
    const hits = [];
    if (m.hp > 0) {
      const barrier = 1 - 0.08 * Math.min(3, alive().filter(s => s.h.cls === 'wmage').length);          // GUESS: each White Mage standing takes 8% off every hit, up to three
      const liv = alive(), k = Math.min(liv.length, Math.max(1, Math.round(R.heroes.length / 4))), per = m.atk / k * (cmd === 'guard' ? 0.35 : 1) * barrier;
      for (let i = 0; i < k; i++) { const t = liv.splice(Math.floor(Math.random() * liv.length), 1)[0]; t.hp = Math.max(0, t.hp - Math.max(1, Math.round(per * rnd(0.8, 1.2)))); hits.push(t.id); }
      for (const s of alive()) {
        if (s.h.cls !== 'priest') continue;
        const hurt = alive().filter(x => x.hp < x.max).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; if (!hurt) break;
        hurt.hp = Math.min(hurt.max, hurt.hp + Math.round(5 + s.h.arc * 1.2));
      }
      note += ' The ' + m.name + ' strikes back!';
    }
    R.log = note; R.phase = 'anim'; R.leaveArmed = false; drawDungeon();
    document.querySelectorAll('.bh:not(.ko)').forEach(el => el.classList.add('lunge'));
    $('#dwrap').classList.add('hit'); $('#dfloat').innerHTML = `<b class="dmg">−${total}</b>`;
    hits.forEach(id => { const el = document.querySelector('[data-bh="' + id + '"]'); if (el) el.classList.add('ouch'); });
    dunTimer = setTimeout(() => afterTurn(c), G.lowFx() ? 700 : 1150);
  }
  function afterTurn(c) {
    if (!R || R.phase !== 'anim') return;
    const m = R.mon;
    if (m.hp <= 0) {
      R.kills++;
      const drop = m.boss || Math.random() < 0.4;                                      // GUESS: drop chance
      if (drop) {
        const r = m.boss ? Math.max(2, G.rollRarity()) : G.rollRarity(), slot = pick(Object.keys(SLOTS));
        R.loot = { slot, r, name: pick(G.PREFIX[r]) + ' ' + pick(SLOTS[slot].bases) }; R.lootFrom = m.name;
        R.cands = c.heroes.filter(h => !h.items[slot] || h.items[slot].r < r).sort((a, b) => (a.items[slot] ? a.items[slot].r : -1) - (b.items[slot] ? b.items[slot].r : -1)).slice(0, 6);
        if (R.cands.length) { R.phase = 'loot'; drawDungeon(); dunTimer = setTimeout(() => equipLoot(R.cands[0].id), 12000); return; }
      }
      return nextRoom();
    }
    if (!R.heroes.some(s => s.hp > 0)) return finishDungeon(false);
    R.phase = 'cmd'; drawDungeon(); armCmd();
  }
  function equipLoot(id) {
    if (!R || R.phase !== 'loot') return;
    clearTimeout(dunTimer);
    const h = id && G.heroById(id);
    if (h) { h.items[R.loot.slot] = R.loot; R.found.push(esc(h.name) + ': ' + esc(R.loot.name)); G.save(); G.render(); }
    nextRoom();
  }
  function nextRoom() {
    const c = G.cur();
    if (R.room >= ROOMS.length - 1) return finishDungeon(true);
    R.room++; R.mon = monsterFor(R.room, c); R.log = (R.mon.boss ? 'The boss appears: ' : 'Next room: ') + R.mon.name + '!';
    R.phase = 'cmd'; drawDungeon(); armCmd();
  }
  function finishDungeon(win) {
    clearTimeout(dunTimer);
    const c = G.cur(), xp = R.kills + (win ? 3 : 0);
    if (c) { c.heroes.forEach(h => G.addXp(h, xp)); if (win) c.dungeon++; G.save(); G.render(); }
    R.overHtml = (win ? `<div class="vic big">🏆 Floor cleared!</div><p>The Stone Warden falls after ${R.turn} turns. Floor ${c.dungeon} is now open.</p>${G.sparkles(G.lowFx() ? 8 : 18)}`
      : `<div class="def big">The party retreats…</div><p>Everyone was knocked out in room ${R.room + 1}. Train, study and quest, then come back.</p>`)
      + `<p>Every hero gains <b>${xp * 10} gold</b>.${R.found.length ? ' Gear found: ' + R.found.join(', ') + '.' : ''}</p>`;
    R.phase = 'over'; drawDungeon();
  }

  /* =====================================================================
     clicks handed over by game.js
     ===================================================================== */
  function act(a, t) {
    const c = G.cur(); if (!c) return;
    const team = B && B.teams ? B.teams.find(x => String(x.i) === t.dataset.t) : null;
    switch (a) {
      /* teams */
      case 'teams': pickedId = null; stopLoops(); B = null; openTeams(); break;
      case 'teamCount': c.teams = clamp(Number(t.dataset.n) || 1, 1, 4); c.heroes.forEach(h => { if (h.team >= c.teams) h.team = -1; });
        if (c.teams > 1 && c.heroes.every(h => G.teamOf(c, h) < 0)) spread(c, c.heroes.slice());
        pickedId = null; G.save(); G.render(); openTeams(); break;
      case 'teamPick': pickedId = pickedId === t.dataset.id ? null : t.dataset.id; openTeams(); break;
      case 'teamDrop': { const h = pickedId && G.heroById(pickedId); if (h) { h.team = Number(t.dataset.t); pickedId = null; G.save(); G.render(); openTeams(); } else G.toast('Click a hero first, then a team.'); break; }
      case 'teamShuffle': spread(c, c.heroes.slice().sort(() => Math.random() - 0.5)); pickedId = null; G.save(); G.render(); openTeams(); break;
      case 'teamBalance': balance(c); pickedId = null; G.save(); G.render(); openTeams(); break;
      /* battle the dragon */
      case 'raid': stopLoops(); openRaidSetup(); break;
      case 'raidMode': if (B && B.phase === 'setup') { B.mode = t.dataset.v === 'versus' ? 'versus' : 'coop'; drawSetup(); } break;
      case 'raidSpin': spin(); break;
      case 'raidMask': B.masked = !B.masked; drawRaid(); break;
      case 'raidSecs': B.secs = clamp(Number(t.dataset.n) || 20, 5, 600); $('#rs').value = B.secs; break;
      case 'raidGo': if (B.phase === 'ask') startCount(); break;
      case 'raidJudgeNow': if (B.phase === 'ask') { B.q = B.q.trim(); B.a = B.a.trim(); B.showA = false; B.timed = false; B.teams.forEach(x => { x.mark = null; }); B.phase = 'judge'; drawRaid(); } break;
      case 'raidPause': if (B.phase === 'count') { B.clock.paused = !B.clock.paused; B.clock.lastT = 0; t.textContent = B.clock.paused ? 'Resume' : 'Pause'; } break;
      case 'raidStop': if (B.phase === 'count') toJudge(); break;
      case 'raidShowA': B.showA = true; drawRaid(); break;
      case 'raidMark': if (team && B.phase === 'judge') { team.mark = t.dataset.v === '1'; drawRaid(); } break;
      case 'raidResolve': if (B.phase === 'judge') resolveRound(); break;
      case 'raidUse': if (team) {
        const k = t.dataset.k;
        if (k === 'shield' && team.shield && !team.shielded) { team.shield--; team.shielded = true; }
        else if (k === 'heal' && team.heal && team.hp < team.max) { team.heal--; team.hp = Math.min(team.max, team.hp + Math.round(team.max * 0.35)); }
        else if (k === 'time' && team.time && B.phase === 'count') { team.time--; B.clock.remain += 10000; }
        else break;
        if (B.phase === 'count') { const el = document.querySelector('[data-tp="' + team.i + '"]'); if (el) el.outerHTML = teamPanel(team); } else drawRaid();
      } break;
      case 'raidLeave': if (!B || B.phase === 'over' || B.phase === 'setup' || B.phase === 'spin' || B.leaveArmed) { stopLoops(); B = null; G.closeModal(); } else { B.leaveArmed = true; t.textContent = 'Click again to leave the fight'; } break;
      /* dungeon */
      case 'dungeon': stopLoops(); B = null; openDungeon(); break;
      case 'dunStart': startDungeon(); break;
      case 'dunCmd': dunTurn(t.dataset.k); break;
      case 'dunEquip': equipLoot(t.dataset.id); break;
      case 'dunLeave': if (!R || R.phase === 'over' || R.leaveArmed) { clearTimeout(dunTimer); if (R && R.phase !== 'over' && R.kills) { c.heroes.forEach(h => G.addXp(h, R.kills)); G.save(); G.render(); } R = null; G.closeModal(); } else { R.leaveArmed = true; t.textContent = 'Click again to leave'; } break;
      case 'raidPick': if (B && B.phase === 'ask') { B.picking = !B.picking; drawRaid(); } break;
      case 'raidPickSet': if (B && B.picking) { B.pickSet = Number(t.dataset.s) || 0; drawRaid(); } break;
      case 'raidPickCell': if (B && B.picking && window.QuizExt) { const ref = [Number(t.dataset.s), Number(t.dataset.c), Number(t.dataset.q)], q = window.QuizExt.clueAt(ref[0], ref[1], ref[2]);
        if (q) { B.q = q.q; B.a = q.a; B.qref = ref; B.masked = true; B.picking = false; drawRaid(); } } break;
      default: if (a === 'board' || a === 'quiz') { stopLoops(); B = null; }
        if (window.BoardExt) window.BoardExt.act(a, t);
        if (window.QuizExt) window.QuizExt.act(a, t);
        if (window.WheelExt) window.WheelExt.act(a, t);
        if (window.TownExt) window.TownExt.act(a, t);
        if (window.TimerExt) window.TimerExt.act(a, t);
        if (window.SkyExt) window.SkyExt.act(a, t);
        if (window.SfxExt) window.SfxExt.act(a, t);
    }
  }
  window.GameExt = { act, onClose: () => { if (!$('#modalRoot .modal')) { stopLoops(); } } };
  window.__battle = { spinDragon, ODDS, state: () => B, dungeon: () => R, RAID };       // for testing
})();
