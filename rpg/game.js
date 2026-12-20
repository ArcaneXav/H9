/* game.js: Starfall Homeroom, a classroom participation RPG (pre-alpha).
   Sections: data tables, saved state, rules, rendering, dialogs, dragon battle, cloud save, boot.
   Values marked GUESS are first-pass design guesses that are meant to be tuned. */
(function () {
  'use strict';
  const A = window.Art;
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const uid = () => 'h' + Math.random().toString(36).slice(2, 9);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ================= data tables ================= */
  const LS_KEY = 'h9rpg.v1';
  const MAX_HEROES = 13;
  const RARITY = [
    { name: 'Common', color: '#aab2c0' }, { name: 'Uncommon', color: '#4cc36b' }, { name: 'Rare', color: '#4a9bff' },
    { name: 'Extremely Rare', color: '#b56bff' }, { name: 'Ultra Rare', color: '#ffc53d' }
  ];
  const QUEST_ODDS = [62, 28, 8.5, 1.4, 0.1];           // GUESS: chance of each rarity from a normal quest
  const WPN = [2, 4, 8, 14, 24], ARM = [10, 20, 40, 70, 120], CHM = [5, 10, 15, 25, 40];
  const SLOTS = {
    weapon: { icon: '⚔', label: 'Weapon', bases: ['Blade', 'Wand', 'Bow', 'Gauntlets', 'Spear', 'Tome'], eff: r => '+' + WPN[r] + ' damage' },
    armor: { icon: '🛡', label: 'Armor', bases: ['Jacket', 'Cloak', 'Mail', 'Robe', 'Vest'], eff: r => '+' + ARM[r] + ' HP' },
    charm: { icon: '💍', label: 'Charm', bases: ['Ring', 'Pendant', 'Charm', 'Badge', 'Ribbon'], eff: r => '+' + CHM[r] + '% damage' }
  };
  const PREFIX = [
    ['Worn', 'Simple', 'Plain', 'Sturdy'], ['Polished', 'Keen', 'Lucky', 'Bright'], ['Moonlit', 'Stormforged', 'Azure', 'Runed'],
    ['Starfire', 'Voidglass', 'Phoenix', 'Dragonbone'], ['Celestial', 'Eternal', 'Worldsong', 'Sunheart']
  ];
  const QUESTS = ['searched the old library basement', 'explored the subway tunnels', 'climbed the clock tower', 'helped the night market merchants',
    'followed a strange cat into an alley', 'cleared slimes from the school pool', 'dived into the arcade portal', 'crossed the rooftop gardens'];
  const NOCLASS = { name: 'Student', phys: 1, mag: 1, hp: 1, desc: 'No class yet' };
  const CLASSES = {                                       // GUESS: class list and bonuses
    knight: { name: 'Knight', phys: 1.5, mag: 0.8, hp: 1.3, desc: 'Strong and tough. Best with Train.' },
    mage: { name: 'Mage', phys: 0.7, mag: 1.7, hp: 0.85, desc: 'Huge magic damage. Best with Study.' },
    priest: { name: 'Priest', phys: 0.8, mag: 1.2, hp: 1.0, desc: 'Heals the weakest ally every round.' },
    crusader: { name: 'Crusader', phys: 1.25, mag: 1.05, hp: 1.2, desc: 'Balanced holy warrior.' },
    ranger: { name: 'Ranger', phys: 1.4, mag: 0.9, hp: 1.0, desc: 'Sharp shooter with steady damage.' },
    rogue: { name: 'Rogue', phys: 1.3, mag: 0.8, hp: 0.9, desc: '20% chance to strike for double.' },
    monk: { name: 'Monk', phys: 1.15, mag: 1.15, hp: 1.2, desc: 'Body and mind in balance.' },
    bard: { name: 'Bard', phys: 1.0, mag: 1.0, hp: 1.0, desc: 'Inspires the party: +4% damage for all.' }
  };
  const DRAGONS = [                                       // GUESS: all numbers. hpPer/atkPer are per hero in the party.
    { key: 'dragon', name: 'Dragon', hpPer: 30, atkPer: 3, trait: 'A young dragon. A good first fight.' },
    { key: 'earth', name: 'Earth Dragon', hpPer: 80, atkPer: 5, physResist: 0.5, trait: 'Stone hide: strength (STR) damage is halved. Bring magic.' },
    { key: 'fire', name: 'Fire Dragon', hpPer: 130, atkPer: 9, trait: 'Scorching breath: hits much harder.' },
    { key: 'water', name: 'Water Dragon', hpPer: 220, atkPer: 8, regen: 0.04, trait: 'Heals 4% of its health every round.' },
    { key: 'wind', name: 'Wind Dragon', hpPer: 260, atkPer: 11, dodge: 0.2, trait: 'Dodges 1 attack in 5.' },
    { key: 'super', name: 'Super Dragon', hpPer: 450, atkPer: 15, trait: 'Bigger, meaner, crowned.' },
    { key: 'ultimate', name: 'Ultimate Dragon', hpPer: 750, atkPer: 22, trait: 'Four wings. Needs a well-trained party.' },
    { key: 'death', name: 'Death Dragon', hpPer: 1200, atkPer: 32, regen: 0.02, trait: 'Undying: heals 2% every round.' },
    { key: 'ultima', name: 'Ultima Dragon', hpPer: 2000, atkPer: 45, dodge: 0.1, trait: 'The final dragon. Nearly impossible.' }
  ];
  /* What a reset clears. James: usually points only; sometimes abilities too, always keeping looks. */
  const RESETS = {
    points: ['Points only', 'Points go back to 0. Heroes keep their levels, classes, items and compliments.'],
    job: ['Points and abilities, keep classes', 'Levels, stats, items, compliments and dragons reset. Heroes keep their look and their class.'],
    all: ['Everything except looks', 'Levels, classes, items, compliments and dragons reset. Only names and looks stay.']
  };
  const DEMO_NAMES = ['Aiko', 'Ben', 'Chloe', 'Dario', 'Emi', 'Finn', 'Grace', 'Hiro'];

  /* ================= saved state ================= */
  let store = { current: null, classes: {}, deleted: [], lowFx: false };
  let selId = null;
  let atHome = false;                                   // true while the class list is showing
  const dirty = new Set();
  const cur = () => (atHome ? null : store.classes[store.current] || null);
  const heroById = id => { const c = cur(); return c ? c.heroes.find(h => h.id === id) : null; };

  function freshProgress() {
    return { cls: null, level: 1, xp: 0, str: 3, arc: 3, points: 0, day: 0, lifetime: 0, tokens: 0, claimed: 0, compliments: 0, items: {} };
  }
  function newHero(name, gender) {
    return Object.assign({
      id: uid(), name: String(name).trim().slice(0, 24) || 'Hero', gender: gender === 'f' ? 'f' : 'm',
      hair: pick(A.HAIR_STYLES)[0], hairColor: pick(A.HAIR_COLORS)[0], eye: pick(A.EYE_COLORS)[0], skin: pick(A.SKINS)[0]
    }, freshProgress());
  }
  function newClass(code) {
    return {
      code, updatedAt: Date.now(), session: 1, dragon: 0, heroes: [], history: [],
      settings: { cadence: 2, resetMode: 'points', difficulty: 1 }
    };
  }
  const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12);
  const int = (v, d, lo, hi) => { v = Math.round(Number(v)); return Number.isFinite(v) ? clamp(v, lo, hi) : d; };

  /* Makes any loaded or imported class safe to use; returns null if it is not a class. */
  function normalizeClass(c) {
    if (!c || typeof c !== 'object' || !Array.isArray(c.heroes)) return null;
    const code = cleanCode(c.code); if (!code) return null;
    const s = c.settings || {};
    const out = {
      code, updatedAt: Number(c.updatedAt) || 0, session: int(c.session, 1, 1, 999), dragon: int(c.dragon, 0, 0, DRAGONS.length),
      history: Array.isArray(c.history) ? c.history.slice(-12) : [],
      settings: {
        cadence: int(s.cadence, 2, 0, 3), resetMode: RESETS[s.resetMode] ? s.resetMode : 'points',
        difficulty: [0.75, 1, 1.3].includes(Number(s.difficulty)) ? Number(s.difficulty) : 1
      },
      heroes: []
    };
    const has = (list, k) => list.some(x => x[0] === k);
    for (const h of c.heroes.slice(0, MAX_HEROES)) {
      if (!h || typeof h !== 'object') continue;
      const n = newHero(h.name, h.gender);
      n.id = typeof h.id === 'string' && /^[a-z0-9]{2,12}$/i.test(h.id) ? h.id : n.id;
      if (has(A.HAIR_STYLES, h.hair)) n.hair = h.hair;
      if (has(A.HAIR_COLORS, h.hairColor)) n.hairColor = h.hairColor;
      if (has(A.EYE_COLORS, h.eye)) n.eye = h.eye;
      if (has(A.SKINS, h.skin)) n.skin = h.skin;
      n.cls = CLASSES[h.cls] ? h.cls : null;
      n.level = int(h.level, 1, 1, 999); n.xp = int(h.xp, 0, 0, 99999); n.str = int(h.str, 3, 0, 99999); n.arc = int(h.arc, 3, 0, 99999);
      n.points = int(h.points, 0, 0, 9999); n.day = int(h.day, 0, 0, 9999); n.lifetime = int(h.lifetime, 0, 0, 99999); n.tokens = int(h.tokens, 0, 0, 9999);
      n.claimed = int(h.claimed, 0, 0, 9999); n.compliments = int(h.compliments, 0, 0, 999);
      n.items = {};
      for (const slot in SLOTS) {
        const it = h.items && h.items[slot];
        if (it && typeof it === 'object') n.items[slot] = { slot, r: int(it.r, 0, 0, 4), name: String(it.name || SLOTS[slot].label).slice(0, 40) };
      }
      out.heroes.push(n);
    }
    return out;
  }

  function loadLocal() {
    try {
      const raw = localStorage.getItem(LS_KEY); if (!raw) return;
      const s = JSON.parse(raw);
      for (const k in (s.classes || {})) { const c = normalizeClass(s.classes[k]); if (c) store.classes[c.code] = c; }
      store.deleted = Array.isArray(s.deleted) ? s.deleted.map(cleanCode).filter(Boolean) : [];
      store.lowFx = !!s.lowFx;
      store.current = store.classes[s.current] ? s.current : (Object.keys(store.classes)[0] || null);
    } catch (e) { /* storage unavailable: run in memory */ }
  }
  function saveLocal() { try { localStorage.setItem(LS_KEY, JSON.stringify(store)); } catch (e) { /* ignore */ } }
  /* Call after every change to the current class. */
  function save() {
    const c = cur();
    if (c) { c.updatedAt = Date.now(); dirty.add(c.code); }
    saveLocal(); scheduleCloud();
  }

  /* ================= rules ================= */
  const clsOf = h => CLASSES[h.cls] || NOCLASS;
  const needXp = lv => 4 + lv * 2;                                  // GUESS: XP curve
  function maxHp(h) { return Math.round((40 + h.level * 8 + (h.items.armor ? ARM[h.items.armor.r] : 0)) * clsOf(h).hp); }
  function power(h, physResist) {
    const c = clsOf(h);
    let d = h.str * c.phys * (physResist == null ? 1 : physResist) + h.arc * c.mag + (h.items.weapon ? WPN[h.items.weapon.r] : 0);
    d *= 1 + (h.items.charm ? CHM[h.items.charm.r] : 0) / 100;
    return d * (1 + 0.1 * h.compliments);                           // GUESS: each compliment is a permanent +10% damage blessing
  }
  function bestRarity(h) { let b = -1; for (const s in h.items) b = Math.max(b, h.items[s].r); return b; }
  function nextMilestone(p) { return p < 20 ? (Math.floor(p / 5) + 1) * 5 : (Math.floor(p / 5) + 1) * 5; }

  function addXp(h, n) {
    let ups = 0; h.xp += n;
    while (h.xp >= needXp(h.level)) { h.xp -= needXp(h.level); h.level++; h.str++; h.arc++; ups++; }
    return ups;
  }
  function rollRarity() {
    let x = Math.random() * 100;
    for (let i = 0; i < QUEST_ODDS.length; i++) { if (x < QUEST_ODDS[i]) return i; x -= QUEST_ODDS[i]; }
    return 0;
  }
  /* Gives an item of rarity r. Better gear is equipped; otherwise it turns into 2 XP. */
  function giveItem(h, r, slot) {
    if (!slot) {
      const order = Object.keys(SLOTS).sort((a, b) => (h.items[a] ? h.items[a].r : -1) - (h.items[b] ? h.items[b].r : -1));
      const low = h.items[order[0]] ? h.items[order[0]].r : -1;
      slot = pick(order.filter(s => (h.items[s] ? h.items[s].r : -1) === low));
    }
    const item = { slot, r, name: pick(PREFIX[r]) + ' ' + pick(SLOTS[slot].bases) };
    const old = h.items[slot];
    const equipped = !old || r > old.r;
    if (equipped) h.items[slot] = item; else addXp(h, 2);
    return { item, equipped };
  }

  function award(h, n) {
    h.points += n; h.day = (h.day || 0) + n; h.lifetime += n; h.tokens += n;
    const ups = addXp(h, n);
    const events = [];
    for (let m = nextMilestone(h.claimed); m <= h.points; m += 5) {
      h.claimed = m;
      const r = m >= 20 ? 4 : m >= 15 ? 3 : m >= 10 ? 2 : 1;        // 5 uncommon (GUESS), 10 rare, 15 extremely rare, 20+ ultra rare
      let comp = 0;
      if (m === 10) comp = 1;
      if (m === 20) comp = 2;                                        // James: 20 points = 3 compliments in total
      if (comp) { h.compliments += comp; events.push({ type: 'compliment', n: comp, total: h.compliments }); }
      events.push({ type: 'item', res: giveItem(h, r), title: m + '-point reward!' });
    }
    save(); render();
    floater(h.id, '+' + n, 'gold');
    if (ups) floater(h.id, 'LEVEL UP!', 'blue', 350);
    for (const ev of events) {
      if (ev.type === 'compliment') fx(() => showCompliment(h, ev.n, ev.total));
      else fx(() => showItem(h, ev.res, ev.title, 0));
    }
    if (events.length) fx(async () => render());
  }
  function unaward(h) {
    if (h.points <= 0) return;
    h.points--; h.day = Math.max(0, (h.day || 0) - 1); h.lifetime = Math.max(0, h.lifetime - 1); if (h.tokens > 0) h.tokens--;
    save(); render(); floater(h.id, '−1', 'red');
  }
  function doAction(h, kind) {
    if (h.tokens <= 0) return;
    h.tokens--;
    let ups = 0;
    if (kind === 'train') { h.str += 2; ups = addXp(h, 1); save(); render(); floater(h.id, '+2 STR', 'red'); }
    else if (kind === 'study') { h.arc += 2; ups = addXp(h, 1); save(); render(); floater(h.id, '+2 ARC', 'blue'); }
    else {
      const res = giveItem(h, rollRarity()); ups = addXp(h, 1);
      save(); render();
      fx(() => showItem(h, res, esc(h.name) + ' ' + pick(QUESTS) + '…', res.item.r >= 2 ? 0 : 2600));
    }
    if (ups) floater(h.id, 'LEVEL UP!', 'blue', 350);
  }

  function standings(c) {
    return c.heroes.slice().sort((a, b) => b.points - a.points || b.compliments - a.compliments || b.level - a.level);
  }
  function endSession() {
    const c = cur(); if (!c) return;
    const sum = { code: c.code, session: c.session, rows: standings(c).map(h => ({ name: h.name, day: h.day || 0, points: h.points, level: h.level })) };
    c.history.push({ t: Date.now(), session: c.session, top: sum.rows.map(r => ({ name: r.name, points: r.points })) });
    c.history = c.history.slice(-12);
    sum.reset = c.settings.cadence > 0 && c.session >= c.settings.cadence ? c.settings.resetMode : null;
    c.heroes.forEach(h => { h.day = 0; });
    if (sum.reset) doReset(c, sum.reset); else c.session++;
    sum.next = c.session;
    save(); selId = null; render();
    return sum;
  }
  function doReset(c, mode) {
    mode = RESETS[mode] ? mode : c.settings.resetMode;
    c.session = 1;
    for (const h of c.heroes) {
      if (mode === 'points') { h.points = 0; h.claimed = 0; h.day = 0; }
      else { const job = h.cls; Object.assign(h, freshProgress()); if (mode === 'job') h.cls = job; }
    }
    if (mode !== 'points') c.dragon = 0;
  }

  /* ================= small UI helpers ================= */
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    $('#toasts').appendChild(t); setTimeout(() => t.remove(), 3600);
  }
  function floater(id, text, cls, delay) {
    setTimeout(() => {
      const card = document.querySelector('.card[data-id="' + id + '"]'); if (!card) return;
      const r = card.getBoundingClientRect();
      const f = document.createElement('div'); f.className = 'floater ' + (cls || ''); f.textContent = text;
      f.style.left = (r.left + r.width / 2) + 'px'; f.style.top = (r.top + r.height * 0.25) + 'px';
      $('#app').appendChild(f); setTimeout(() => f.remove(), 1500);   // under dialogs and overlays
    }, delay || 0);
  }
  const fxQ = []; let fxBusy = false;
  function fx(fn) { fxQ.push(fn); if (!fxBusy) pump(); }
  async function pump() { fxBusy = true; while (fxQ.length) { try { await fxQ.shift()(); } catch (e) { /* keep going */ } } fxBusy = false; }
  /* Full-screen overlay; resolves when clicked, or after autoMs if given. */
  function overlay(html, cls, autoMs) {
    return new Promise(res => {
      const o = document.createElement('div'); o.className = 'ov ' + (cls || ''); o.innerHTML = html;
      let done = false;
      const end = () => { if (done) return; done = true; o.remove(); res(); };
      const armAt = Date.now() + 350;
      o.addEventListener('click', () => { if (Date.now() >= armAt) end(); });
      $('#fx').appendChild(o);
      if (autoMs) setTimeout(end, autoMs);
    });
  }
  function sparkles(n) {
    let s = '';
    for (let i = 0; i < n; i++) s += `<i class="spark" style="left:${rnd(4, 96).toFixed(1)}%;top:${rnd(4, 92).toFixed(1)}%;animation-delay:${rnd(0, 1.8).toFixed(2)}s;font-size:${rnd(14, 38).toFixed(0)}px">✦</i>`;
    return s;
  }
  function showCompliment(h, n, total) {
    return overlay(`<div class="rays"></div>${sparkles(store.lowFx ? 10 : 28)}
      <div class="compl">
        <div class="ctitle">${total >= 3 ? 'TRIPLE COMPLIMENT!' : 'COMPLIMENT!'}</div>
        <div class="chero"><div class="halo"></div>${A.heroSVG(h)}</div>
        <div class="cname">${esc(h.name)}</div>
        <div class="csub">${'★'.repeat(total || n)} earned the teacher's praise · +${n * 10}% power</div>
        <div class="hint">click to continue</div>
      </div>`, 'ov-compl', 0);
  }
  function itemLine(it) { return `<span class="rtag" style="--rc:${RARITY[it.r].color}">${SLOTS[it.slot].icon} ${esc(it.name)}</span>`; }
  function showItem(h, res, title, autoMs) {
    const it = res.item, R = RARITY[it.r];
    return overlay(`${it.r >= 2 ? sparkles(it.r * 5) : ''}
      <div class="chest" style="--rc:${R.color}">
        <div class="ct">${title}</div>
        <div class="cgrid"><div class="cmini">${A.heroSVG(h)}</div>
          <div><div class="crar">${R.name}</div><div class="iname">${SLOTS[it.slot].icon} ${esc(it.name)}</div>
          <div class="ieff">${SLOTS[it.slot].eff(it.r)}</div>
          <div class="inote">${res.equipped ? 'Equipped by ' + esc(h.name) + '!' : 'Not better than current gear: traded for +2 XP'}</div></div></div>
        <div class="hint">click to continue</div>
      </div>`, 'ov-item r' + it.r, autoMs);
  }

  /* ================= main rendering ================= */
  function render() { renderTop(); renderParty(); renderDock(); }

  function renderTop() {
    const c = cur();
    $('#classBtn').innerHTML = c ? '◂ Classes · <b>' + esc(c.code) + '</b>' : 'Classes';
    document.body.classList.toggle('home', !c);
    let s = '';
    if (c) {
      s = c.settings.cadence > 0
        ? 'Session ' + c.session + ' of ' + c.settings.cadence + (c.session >= c.settings.cadence ? ' · resets today' : '')
        : 'Session ' + c.session;
    }
    $('#sessionInfo').textContent = s;
    document.body.classList.toggle('lowfx', !!store.lowFx);
  }

  function layout() {
    const c = cur(), el = $('#party'); if (!c || !c.heroes.length) return;
    const n = c.heroes.length, W = el.clientWidth - 32, H = el.clientHeight - 24;
    const fit = rows => { const cols = Math.ceil(n / rows); return { cols, cw: Math.max(70, Math.min(W / cols - 12, (H / rows - 70) * 120 / 214, 250)) }; };
    const one = fit(1), two = fit(2), best = n > 3 && two.cw > one.cw * 1.15 ? two : one;   // one row unless two rows are clearly bigger
    const cols = best.cols, cw = best.cw;
    const w = Math.floor(cw), pad = Math.max(16, Math.floor((el.clientWidth - (cols * w + (cols - 1) * 12)) / 2) - 2);
    el.style.setProperty('--cw', w + 'px'); el.style.paddingLeft = el.style.paddingRight = pad + 'px';   // keeps the two rows even
  }

  function cardHTML(h, i) {
    const br = bestRarity(h), nm = nextMilestone(h.points), base = nm - 5;
    const pct = clamp((h.points - base) / 5 * 100, 0, 100);
    return `<div class="card ${h.id === selId ? 'sel' : ''} ${h.compliments ? 'glow' : ''}" data-act="select" data-id="${h.id}" style="--rc:${br >= 0 ? RARITY[br].color : '#5b5791'}">
      <div class="aura"></div>
      <div class="figure" style="animation-delay:-${(i * 0.37 % 3).toFixed(2)}s">${A.heroSVG(h)}</div>
      <div class="lv">Lv ${h.level}</div>
      ${h.compliments ? `<div class="stars" title="Compliments">★${h.compliments > 1 ? h.compliments : ''}</div>` : ''}
      ${h.tokens ? `<div class="tok" title="Actions to spend">${h.tokens}</div>` : ''}
      <div class="plate">
        <div class="nm">${esc(h.name)}</div>
        <div class="sub">${esc(clsOf(h).name)} · <b>${h.points}</b> pt${h.points === 1 ? '' : 's'}</div>
        <div class="bar" title="${h.points} of ${nm} points to the next reward"><i style="width:${pct}%"></i></div>
      </div>
      <button class="plus" data-act="plus" data-id="${h.id}" title="Give 1 point">+1</button>
    </div>`;
  }

  function renderParty() {
    const c = cur(), el = $('#party');
    const codes = Object.keys(store.classes).sort();
    if (!c && codes.length) {
      el.className = 'empty'; el.style.paddingLeft = el.style.paddingRight = '';
      el.innerHTML = `<div class="welcome wide"><h1>✦ Starfall Homeroom</h1><p>Choose your class</p>
        <div class="tiles">${codes.map(k => { const x = store.classes[k]; return `<button class="tile" data-act="switchClass" data-code="${k}"><b>${esc(k)}</b><span>${x.heroes.length} hero${x.heroes.length === 1 ? '' : 'es'} · session ${x.session}</span></button>`; }).join('')}
        <button class="tile new" data-act="classes"><b>＋</b><span>New class, import or delete</span></button></div></div>`;
      return;
    }
    if (!c) {
      el.className = 'empty'; el.style.paddingLeft = el.style.paddingRight = '';
      el.innerHTML = `<div class="welcome"><h1>✦ Starfall Homeroom</h1>
        <p>Turn class participation into an adventure. Create a class, add your students as heroes, and click to reward them.</p>
        <div class="row center"><button class="btn big primary" data-act="classes">Create a class</button>
        <button class="btn big" data-act="demo">Try a demo class</button></div></div>`;
      return;
    }
    if (!c.heroes.length) {
      el.className = 'empty'; el.style.paddingLeft = el.style.paddingRight = '';
      el.innerHTML = `<div class="welcome"><h1>Class ${esc(c.code)}</h1><p>No heroes yet. Add your students to the roster.</p>
        <div class="row center"><button class="btn big primary" data-act="roster">Open roster</button></div></div>`;
      return;
    }
    el.className = '';
    el.innerHTML = c.heroes.map(cardHTML).join('');
    layout();
  }

  function statChip(label, val, title) { return `<span class="stat" title="${title || ''}"><small>${label}</small><b>${val}</b></span>`; }

  function renderDock() {
    const c = cur(), el = $('#dock'), h = selId && heroById(selId);
    if (!c) { el.innerHTML = '<div class="dockhint">Your class saves by itself after every click.</div>'; return; }
    if (!h) {
      el.innerHTML = `<div class="dockhint"><b>How it works:</b> click <span class="kbd">+1</span> on a hero to give a point. Each point is also one action:
        <b>Train</b> (strength), <b>Study</b> (arcane) or <b>Quest</b> (find an item). Bonus rewards arrive at <b>5, 10, 15 and 20</b> points,
        and <b>10</b> earns a glowing Compliment. Click a hero to see their actions.
        <div class="row center"><button class="btn sm danger" data-act="startOver">Start over…</button></div></div>`;
      return;
    }
    const need = needXp(h.level), slots = Object.keys(SLOTS).map(s => {
      const it = h.items[s];
      return it ? `<div class="slot" style="--rc:${RARITY[it.r].color}" title="${RARITY[it.r].name}: ${SLOTS[s].eff(it.r)}">${SLOTS[s].icon} ${esc(it.name)}</div>`
        : `<div class="slot none">${SLOTS[s].icon} no ${SLOTS[s].label.toLowerCase()}</div>`;
    }).join('');
    const dis = h.tokens > 0 ? '' : 'disabled';
    el.innerHTML = `
      <div class="d-id">
        <div class="d-face">${A.heroSVG(h)}</div>
        <div><div class="d-name">${esc(h.name)} ${h.compliments ? `<span class="gold">${'★'.repeat(Math.min(h.compliments, 6))}</span>` : ''}</div>
          <div class="d-sub">Level ${h.level} ${esc(clsOf(h).name)}</div>
          <div class="xp" title="${h.xp} of ${need} XP"><i style="width:${h.xp / need * 100}%"></i></div>
          <div class="row tight"><button class="btn sm" data-act="pickClass" data-id="${h.id}">${h.cls ? 'Change class' : 'Choose class'}</button>
          <button class="btn sm" data-act="editHero" data-id="${h.id}">Edit look</button></div></div>
      </div>
      <div class="d-stats">
        <div class="row tight">${statChip('STR', h.str, 'Strength: sword damage')}${statChip('ARC', h.arc, 'Arcane: magic damage')}${statChip('HP', maxHp(h), 'Health in dragon fights')}${statChip('Power', Math.round(power(h)), 'Damage each round')}</div>
        <div class="slots">${slots}</div>
      </div>
      <div class="d-award">
        <div class="lbl">Points this adventure: <b>${h.points}</b></div>
        <div class="row tight"><button class="btn primary big" data-act="give" data-n="1" data-id="${h.id}">+1</button>
          <button class="btn primary" data-act="give" data-n="2" data-id="${h.id}">+2</button>
          <button class="btn primary" data-act="give" data-n="3" data-id="${h.id}">+3</button>
          <button class="btn" data-act="undo" data-id="${h.id}" title="Take 1 point back">−1</button></div>
      </div>
      <div class="d-act">
        <div class="lbl">Actions to spend: <b class="${h.tokens ? 'gold' : ''}">${h.tokens}</b></div>
        <div class="row tight">
          <button class="btn act train" ${dis} data-act="do" data-k="train" data-id="${h.id}">💪 Train<small>+2 STR</small></button>
          <button class="btn act study" ${dis} data-act="do" data-k="study" data-id="${h.id}">📖 Study<small>+2 ARC</small></button>
          <button class="btn act quest" ${dis} data-act="do" data-k="quest" data-id="${h.id}">🗺 Quest<small>find an item</small></button>
        </div>
      </div>
      <button class="btn icon close" data-act="deselect" title="Close">✕</button>`;
  }

  /* ================= dialogs ================= */
  function modal(html, cls) {
    $('#modalRoot').innerHTML = `<div class="veil" data-act="veil"><div class="modal ${cls || ''}" role="dialog">${html}</div></div>`;
    return $('#modalRoot .modal');
  }
  function closeModal() { $('#modalRoot').innerHTML = ''; battleTok++; }
  let confirmCb = null;
  function askConfirm(title, bodyHtml, okLabel, cb, danger) {
    confirmCb = cb;
    modal(`<h2>${title}</h2><div class="body">${bodyHtml}</div>
      <div class="row end"><button class="btn" data-act="close">Cancel</button>
      <button class="btn ${danger ? 'danger' : 'primary'}" data-act="confirmOk">${okLabel}</button></div>`, 'narrow');
  }

  /* ----- classes ----- */
  function openClasses() {
    const codes = Object.keys(store.classes).sort();
    const rows = codes.map(k => {
      const c = store.classes[k];
      return `<div class="lrow ${k === store.current ? 'on' : ''}">
        <button class="btn grow left" data-act="switchClass" data-code="${k}"><b>${esc(k)}</b> <span class="dim">${c.heroes.length} hero${c.heroes.length === 1 ? '' : 'es'} · session ${c.session}${c.updatedAt ? ' · saved ' + new Date(c.updatedAt).toLocaleDateString() : ''}</span></button>
        <button class="btn sm danger" data-act="delClass" data-code="${k}">Delete</button></div>`;
    }).join('') || '<p class="dim">No classes yet.</p>';
    modal(`<h2>Classes</h2><div class="list">${rows}</div>
      <h3>New class</h3>
      <div class="row wrap"><input id="ncCode" class="in" maxlength="12" placeholder="Class code, e.g. 5B4Q" autocomplete="off">
        <label class="dim">Copy roster from <select id="ncFrom" class="in"><option value="">(start empty)</option>${codes.map(k => `<option>${esc(k)}</option>`).join('')}</select></label>
        <button class="btn primary" data-act="createClass">Create</button></div>
      <div class="row end"><button class="btn" data-act="importOpen">Import a saved class…</button><button class="btn" data-act="close">Close</button></div>`);
    const i = $('#ncCode'); if (i && !codes.length) i.focus();
  }
  function createClass() {
    const code = cleanCode($('#ncCode').value), from = $('#ncFrom').value;
    if (!code) return toast('Type a class code first (letters and numbers).');
    if (store.classes[code]) return toast('Class ' + code + ' already exists.');
    const c = newClass(code);
    if (from && store.classes[from]) c.heroes = store.classes[from].heroes.map(h => Object.assign({}, h, { id: uid() }, freshProgress()));
    store.classes[code] = c; store.deleted = store.deleted.filter(x => x !== code);
    store.current = code; atHome = false; selId = null; save(); render();
    if (c.heroes.length) closeModal(); else openRoster();
  }

  /* ----- roster ----- */
  function openRoster() {
    const c = cur(); if (!c) return openClasses();
    const rows = c.heroes.map(h => `<div class="lrow"><div class="mini">${A.heroSVG(h)}</div>
      <div class="grow"><b>${esc(h.name)}</b> <span class="dim">${h.gender === 'f' ? 'Female' : 'Male'} · Lv ${h.level} ${esc(clsOf(h).name)}</span></div>
      <button class="btn sm" data-act="editHero" data-id="${h.id}">Edit</button>
      <button class="btn sm danger" data-act="delHero" data-id="${h.id}">Remove</button></div>`).join('') || '<p class="dim">No students yet.</p>';
    const full = c.heroes.length >= MAX_HEROES;
    modal(`<h2>Roster for ${esc(c.code)} <span class="dim">${c.heroes.length} / ${MAX_HEROES}</span></h2>
      <div class="list">${rows}</div>
      <div class="row wrap"><button class="btn primary" data-act="addHero" ${full ? 'disabled' : ''}>Add a student</button>
        <button class="btn" data-act="bulkOpen" ${full ? 'disabled' : ''}>Add several names at once</button>
        <span class="grow"></span><button class="btn" data-act="close">Done</button></div>`);
  }
  function openBulk() {
    modal(`<h2>Add several students</h2><p class="dim">One name per line. Add <b>f</b> or <b>m</b> after a comma to set female or male, for example “Mina, f”. Looks are random and can be edited after.</p>
      <textarea id="bulkTxt" class="in area" rows="9" placeholder="Mina, f&#10;Tom, m&#10;Alex"></textarea>
      <div class="row end"><button class="btn" data-act="roster">Back</button><button class="btn primary" data-act="bulkAdd">Add to roster</button></div>`, 'narrow');
    $('#bulkTxt').focus();
  }
  function addNames(c, text) {
    let added = 0;
    for (const line of String(text).split(/\r?\n/)) {
      if (c.heroes.length >= MAX_HEROES) break;
      const m = line.split(','), name = (m[0] || '').trim(); if (!name) continue;
      const g = (m[1] || '').trim().toLowerCase();
      c.heroes.push(newHero(name, g.startsWith('f') ? 'f' : g.startsWith('m') ? 'm' : pick(['m', 'f']))); added++;
    }
    return added;
  }

  /* ----- hero editor ----- */
  let ed = null;
  function openEditor(id) {
    const c = cur(); if (!c) return;
    if (id) { const h = heroById(id); if (!h) return; ed = { id, name: h.name, gender: h.gender, hair: h.hair, hairColor: h.hairColor, eye: h.eye, skin: h.skin, cls: h.cls }; }
    else { const n = newHero('', 'f'); ed = { id: null, name: '', gender: n.gender, hair: n.hair, hairColor: n.hairColor, eye: n.eye, skin: n.skin, cls: null }; }
    drawEditor(true);
  }
  function drawEditor(focus) {
    const sw = (list, key, field) => list.map(x => `<button class="sw ${ed[field] === x[0] ? 'on' : ''}" style="background:${x[1]}" title="${x[0]}" data-act="edSet" data-f="${field}" data-v="${x[0]}"></button>`).join('');
    const seg = (list, field) => list.map(x => `<button class="btn sm ${ed[field] === x[0] ? 'on' : ''}" data-act="edSet" data-f="${field}" data-v="${x[0]}">${x[1]}</button>`).join('');
    modal(`<h2>${ed.id ? 'Edit hero' : 'New hero'}</h2>
      <div class="edgrid"><div class="edprev" id="edPrev">${A.heroSVG(Object.assign({ id: ed.id || 'new' }, ed))}</div>
      <div class="edform">
        <label>Name<input id="edName" class="in" maxlength="24" value="${esc(ed.name)}" placeholder="Student name" autocomplete="off"></label>
        <div class="fl"><span>Body</span><div class="row tight">${seg([['f', 'Female'], ['m', 'Male']], 'gender')}</div></div>
        <div class="fl"><span>Hairstyle</span><div class="row tight wrap">${seg(A.HAIR_STYLES, 'hair')}</div></div>
        <div class="fl"><span>Hair color</span><div class="row tight wrap">${sw(A.HAIR_COLORS, 0, 'hairColor')}</div></div>
        <div class="fl"><span>Eyes</span><div class="row tight wrap">${sw(A.EYE_COLORS, 0, 'eye')}</div></div>
        <div class="fl"><span>Skin</span><div class="row tight wrap">${sw(A.SKINS, 0, 'skin')}</div></div>
      </div></div>
      <div class="row end"><button class="btn" data-act="edRandom">🎲 Randomize</button><span class="grow"></span>
        <button class="btn" data-act="roster">Cancel</button><button class="btn primary" data-act="edSave">${ed.id ? 'Save' : 'Add hero'}</button></div>`);
    const i = $('#edName'); i.addEventListener('input', () => { ed.name = i.value; });
    i.addEventListener('keydown', e => { if (e.key === 'Enter') saveEditor(); });
    if (focus && !ed.id) i.focus();
  }
  function saveEditor() {
    const c = cur(); if (!c || !ed) return;
    const name = ed.name.trim().slice(0, 24);
    if (!name) { toast('Type the student’s name.'); $('#edName').focus(); return; }
    let h = ed.id && heroById(ed.id);
    if (!h) { if (c.heroes.length >= MAX_HEROES) return toast('The party is full (13).'); h = newHero(name, ed.gender); c.heroes.push(h); }
    Object.assign(h, { name, gender: ed.gender, hair: ed.hair, hairColor: ed.hairColor, eye: ed.eye, skin: ed.skin });
    ed = null; save(); render(); openRoster();
  }

  /* ----- class (job) picker ----- */
  function openClassPicker(id) {
    const h = heroById(id); if (!h) return;
    if (h.lifetime < 1 && !h.cls) { toast(h.name + ' needs to earn 1 point before choosing a class.'); return; }   // GUESS: unlock rule
    const cards = Object.keys(CLASSES).map(k => `<button class="jcard ${h.cls === k ? 'on' : ''}" data-act="setClass" data-id="${h.id}" data-k="${k}">
      <div class="jfig">${A.heroSVG(h, { cls: k })}</div><b>${CLASSES[k].name}</b><small>${CLASSES[k].desc}</small></button>`).join('');
    modal(`<h2>Choose a class for ${esc(h.name)}</h2><div class="jgrid">${cards}</div>
      <div class="row end"><button class="btn" data-act="close">Cancel</button></div>`, 'wide');
  }

  /* ----- standings ----- */
  function standingsHTML(c) {
    const list = standings(c); let rank = 0, last = null;
    return '<div class="list">' + (list.map((h, i) => {
      if (h.points !== last) { rank = i + 1; last = h.points; }
      const medal = h.points <= 0 ? '–' : rank <= 3 ? ['🥇', '🥈', '🥉'][rank - 1] : rank;
      return `<div class="lrow"><div class="rank">${medal}</div><div class="mini">${A.heroSVG(h)}</div>
        <div class="grow"><b>${esc(h.name)}</b> <span class="dim">Lv ${h.level} ${esc(clsOf(h).name)}</span> ${h.compliments ? `<span class="gold">${'★'.repeat(Math.min(h.compliments, 6))}</span>` : ''}</div>
        <div class="pts"><b>${h.points}</b> pts</div></div>`;
    }).join('') || '<p class="dim">No heroes yet.</p>') + '</div>';
  }
  function openStandings() {
    const c = cur(); if (!c) return openClasses();
    modal(`<h2>Standings · ${esc(c.code)} <span class="dim">session ${c.session}</span></h2>${standingsHTML(c)}
      <div class="row end"><button class="btn" data-act="close">Close</button></div>`);
  }
  function openEndSession() {
    const c = cur(); if (!c) return openClasses();
    const reset = c.settings.cadence > 0 && c.session >= c.settings.cadence;
    const what = reset
      ? '<p class="warn">This is the last class before a reset. Ending it resets: <b>' + RESETS[c.settings.resetMode][0] + '</b>. ' + RESETS[c.settings.resetMode][1] + ' Change this in Settings.</p>'
      : '<p>Everything is kept for next class. Nothing is reset.</p>';
    askConfirm('End class ' + esc(c.code) + ' for today?', what + standingsHTML(c), reset ? 'End class, save and reset' : 'End class and save', () => {
      const sum = endSession(); if (sum) showDaySummary(sum);
    }, reset);
  }
  function showDaySummary(sum) {
    const total = sum.rows.reduce((a, r) => a + r.day, 0);
    const rows = sum.rows.slice().sort((a, b) => b.day - a.day).map(r => `<div class="lrow"><div class="grow"><b>${esc(r.name)}</b> <span class="dim">Lv ${r.level}</span></div>
      <div class="pts"><b>+${r.day}</b> today <span class="dim">· ${r.points} total</span></div></div>`).join('');
    modal(`<h2>✔ Class ${esc(sum.code)} saved</h2>
      <p>Session ${sum.session} is closed. The class earned <b class="gold">${total}</b> point${total === 1 ? '' : 's'} today. ${db ? 'Saved to the cloud and on this PC.' : 'Saved on this PC.'}</p>
      ${sum.reset ? '<p class="warn">Reset done: ' + RESETS[sum.reset][0] + '. Next class is session 1.</p>' : '<p class="dim">Next class is session ' + sum.next + '.</p>'}
      <div class="list">${rows}</div>
      <div class="row end"><button class="btn" data-act="close">Stay in this class</button><button class="btn primary" data-act="home">Back to class list</button></div>`);
  }
  function openStartOver() {
    const c = cur(); if (!c) return openClasses();
    modal(`<h2>Start over · ${esc(c.code)}</h2><p>Choose what to clear. Names and looks are always kept. This cannot be undone, so export a backup from Settings first if unsure.</p>
      ${Object.keys(RESETS).map(k => `<button class="choice" data-act="resetGo" data-v="${k}"><b>${RESETS[k][0]}</b><span>${RESETS[k][1]}</span></button>`).join('')}
      <div class="row end"><button class="btn primary" data-act="close">Cancel, keep everything</button></div>`, 'narrow');
  }

  /* ----- settings and backups ----- */
  function openSettings() {
    const c = cur(); if (!c) return openClasses();
    const s = c.settings;
    const opt = (f, v, label) => `<button class="btn sm ${String(s[f]) === String(v) ? 'on' : ''}" data-act="setOpt" data-f="${f}" data-v="${v}">${label}</button>`;
    modal(`<h2>Settings · ${esc(c.code)}</h2>
      <div class="fl"><span>Automatic reset</span><div class="row tight wrap">${opt('cadence', 1, 'Every class')}${opt('cadence', 2, 'Every 2 classes')}${opt('cadence', 3, 'Every 3 classes')}${opt('cadence', 0, 'Only when I choose')}</div></div>
      <div class="fl"><span>A reset clears</span><div class="row tight wrap">${Object.keys(RESETS).map(k => opt('resetMode', k, RESETS[k][0])).join('')}</div></div>
      <div class="fl"><span>Dragon difficulty</span><div class="row tight wrap">${opt('difficulty', 0.75, 'Easy')}${opt('difficulty', 1, 'Normal')}${opt('difficulty', 1.3, 'Hard')}</div></div>
      <div class="fl"><span>Effects</span><div class="row tight wrap"><button class="btn sm ${store.lowFx ? '' : 'on'}" data-act="setFx" data-v="0">Full</button><button class="btn sm ${store.lowFx ? 'on' : ''}" data-act="setFx" data-v="1">Simple (slow PC)</button></div></div>
      <h3>Save file</h3>
      <p class="dim">This class saves by itself after every click. A backup file lets you keep a copy or move the class to another computer.</p>
      <div class="row wrap"><button class="btn" data-act="exportOpen">Export this class…</button><button class="btn" data-act="importOpen">Import…</button>
        <button class="btn" data-act="speedTest" title="Checks how smoothly this computer runs the effects">Speed test</button>
        <span class="grow"></span><button class="btn danger" data-act="startOver">Start over…</button></div>
      <div class="row end"><button class="btn primary" data-act="close">Done</button></div>`);
  }
  /* Plays the heaviest effect for 5 seconds and counts frames, so the teacher can judge the classroom PC. */
  function speedTest() {
    const c = cur(); closeModal();
    const h = (c && c.heroes[0]) || newHero('Hero', 'f');
    const o = document.createElement('div'); o.className = 'ov ov-compl';
    o.innerHTML = `<div class="rays"></div>${sparkles(store.lowFx ? 10 : 28)}<div class="compl"><div class="ctitle">SPEED TEST</div>
      <div class="chero"><div class="halo"></div>${A.heroSVG(h)}</div><div class="csub">Measuring for 5 seconds…</div></div>`;
    $('#fx').appendChild(o);
    let frames = 0, worst = 0, last = performance.now(); const t0 = last;
    const tick = now => {
      frames++; worst = Math.max(worst, now - last); last = now;
      if (now - t0 < 5000) return requestAnimationFrame(tick);
      o.remove();
      const fps = Math.round(frames / ((now - t0) / 1000));
      const verdict = fps >= 45 ? 'Smooth. Full effects are fine on this computer.' : fps >= 25 ? 'Usable, a little choppy. Consider Simple effects in Settings.' : 'Slow. Switch Effects to Simple in Settings.';
      modal(`<h2>Speed test result</h2><p style="font-size:34px;margin:4px 0"><b class="gold">${fps}</b> frames per second</p>
        <p>${verdict}</p><p class="dim">Longest single pause: ${Math.round(worst)} ms · effects mode: ${store.lowFx ? 'Simple' : 'Full'} · screen ${window.innerWidth}×${window.innerHeight}</p>
        <div class="row end"><button class="btn" data-act="speedTest">Run again</button><button class="btn primary" data-act="settings">Back to settings</button></div>`, 'narrow');
    };
    requestAnimationFrame(tick);
  }
  let downloads = null;
  function openExport() {
    const c = cur(); if (!c) return;
    const text = JSON.stringify({ app: 'starfall-homeroom', v: 1, class: c }, null, 1);
    modal(`<h2>Export ${esc(c.code)}</h2><p class="dim">Copy this text into a file or note to keep a backup. Import it later from Settings.</p>
      <textarea id="expTxt" class="in area" rows="10" readonly></textarea>
      <div class="row end"><button class="btn primary" data-act="expCopy">Copy</button>${downloads ? '<button class="btn" data-act="expFile">Download file</button>' : ''}<button class="btn" data-act="close">Close</button></div>`);
    $('#expTxt').value = text;
  }
  function openImport() {
    const c = cur();
    modal(`<h2>Import</h2><p class="dim">Paste an exported class, or choose its file. You can also paste a plain list of names (one per line) to add them to the roster.</p>
      <textarea id="impTxt" class="in area" rows="8" placeholder="Paste here"></textarea>
      <div class="row wrap"><input type="file" id="impFile" accept=".json,.txt,application/json,text/plain">
        <label class="dim">Into class <input id="impCode" class="in short" maxlength="12" value="${c ? esc(c.code) : ''}" placeholder="code"></label></div>
      <div class="fl"><span>Bring in</span><div class="row tight wrap" id="impMode"><button class="btn sm on" data-act="impMode" data-v="all">Everything (with progress)</button><button class="btn sm" data-act="impMode" data-v="roster">Roster only (fresh heroes)</button></div></div>
      <div class="row end"><button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="impGo">Import</button></div>`);
    $('#impFile').addEventListener('change', e => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => { $('#impTxt').value = String(r.result); sniffImport(); };
      r.readAsText(f);
    });
    $('#impTxt').addEventListener('input', sniffImport);
  }
  function parseImport(text) {
    try { const o = JSON.parse(text); return normalizeClass(o && o.class ? o.class : o); } catch (e) { return null; }
  }
  function sniffImport() { const c = parseImport($('#impTxt').value); if (c) $('#impCode').value = c.code; }
  function doImport() {
    const text = $('#impTxt').value.trim(), code = cleanCode($('#impCode').value);
    const mode = ($('#impMode .on') || {}).dataset.v || 'all';
    if (!text) return toast('Paste something to import first.');
    if (!code) return toast('Type the class code to import into.');
    const parsed = parseImport(text);
    const go = () => {
      if (parsed) {
        parsed.code = code;
        if (mode === 'roster') { const f = newClass(code); f.heroes = parsed.heroes.map(h => Object.assign(h, freshProgress())); store.classes[code] = f; }
        else store.classes[code] = parsed;
      } else {
        if (!store.classes[code]) store.classes[code] = newClass(code);
        const n = addNames(store.classes[code], text);
        if (!n) { toast('Nothing to import: no names found, or the party is full.'); return; }
      }
      store.deleted = store.deleted.filter(x => x !== code);
      store.current = code; atHome = false; selId = null; save(); render(); closeModal(); toast('Imported into class ' + code + '.');
    };
    if (parsed && store.classes[code]) askConfirm('Replace class ' + esc(code) + '?', '<p class="warn">Class ' + esc(code) + ' already exists. Importing replaces its roster and progress.</p>', 'Replace', go, true);
    else go();
  }

  /* ================= dragon lair and battle ================= */
  function simulate(c) {
    const D = DRAGONS[c.dragon], n = c.heroes.length, diff = c.settings.difficulty;
    const maxD = Math.round(D.hpPer * n * diff); let dhp = maxD;
    const hs = c.heroes.map(h => ({ id: h.id, h, max: maxHp(h), hp: maxHp(h) }));
    const inspire = 1 + 0.04 * Math.min(3, c.heroes.filter(h => h.cls === 'bard').length);
    const rounds = []; let win = false;
    for (let r = 1; r <= 20; r++) {
      const R = { total: 0, crits: 0, misses: 0, dhits: [], heals: [], regen: 0 };
      for (const s of hs) {
        if (s.hp <= 0) continue;
        if (D.dodge && Math.random() < D.dodge) { R.misses++; continue; }
        let d = power(s.h, D.physResist) * inspire * rnd(0.85, 1.15);
        if (s.h.cls === 'rogue' && Math.random() < 0.2) { d *= 2; R.crits++; }
        R.total += Math.max(1, Math.round(d));
      }
      dhp = Math.max(0, dhp - R.total); R.dhp = dhp;
      if (dhp <= 0) { rounds.push(R); win = true; break; }
      if (D.regen) { R.regen = Math.round(maxD * D.regen); dhp = Math.min(maxD, dhp + R.regen); R.dhpAfter = dhp; }
      const alive = hs.filter(s => s.hp > 0);
      const k = Math.min(alive.length, Math.max(1, Math.round(n / 4)));
      const per = D.atkPer * n * diff / k;
      for (let i = 0; i < k; i++) {
        const t = alive.splice(Math.floor(Math.random() * alive.length), 1)[0];
        const dmg = Math.max(1, Math.round(per * rnd(0.8, 1.2)));
        t.hp = Math.max(0, t.hp - dmg); R.dhits.push({ id: t.id, dmg, hp: t.hp });
      }
      for (const s of hs) {
        if (s.hp <= 0 || s.h.cls !== 'priest') continue;
        const hurt = hs.filter(x => x.hp > 0 && x.hp < x.max).sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
        if (!hurt) break;
        const amt = Math.round(5 + s.h.arc * 1.2);
        hurt.hp = Math.min(hurt.max, hurt.hp + amt); R.heals.push({ id: hurt.id, amt, hp: hurt.hp });
      }
      rounds.push(R);
      if (!hs.some(s => s.hp > 0)) break;
    }
    return { win, rounds, maxD, D, start: hs.map(s => ({ id: s.id, h: s.h, max: s.max })) };
  }
  function winChance(c) { let w = 0; for (let i = 0; i < 40; i++) if (simulate(c).win) w++; return w / 40; }

  function openLair() {
    const c = cur(); if (!c) return openClasses();
    const done = c.dragon >= DRAGONS.length;
    const ladder = DRAGONS.map((d, i) => `<div class="lad ${i < c.dragon ? 'beat' : i === c.dragon ? 'now' : 'locked'}">
      <span class="ln">${i < c.dragon ? '✔' : i + 1}</span> ${d.name}</div>`).join('');
    let right;
    if (done) right = `<div class="champ"><h2>🏆 All nine dragons defeated!</h2><p>Class ${esc(c.code)} are true dragon slayers.</p>${A.dragonSVG('ultima')}</div>`;
    else if (!c.heroes.length) right = '<p class="dim">Add heroes to the roster before entering the lair.</p>';
    else {
      const D = DRAGONS[c.dragon], ch = winChance(c);
      const word = ch >= 0.9 ? 'Ready!' : ch >= 0.55 ? 'Good odds' : ch >= 0.2 ? 'Risky' : ch > 0 ? 'Very dangerous' : 'Not strong enough yet';
      right = `<div class="dview"><h2>${D.name}</h2><div class="dbox">${A.dragonSVG(D.key)}</div>
        <p>${D.trait}</p>
        <div class="row tight wrap">${statChip('Dragon HP', Math.round(D.hpPer * c.heroes.length * c.settings.difficulty))}${statChip('Party power', Math.round(c.heroes.reduce((a, h) => a + power(h, D.physResist), 0)), 'Total damage per round against this dragon')}${statChip('Party HP', c.heroes.reduce((a, h) => a + maxHp(h), 0))}</div>
        <div class="odds"><div class="obar"><i style="width:${Math.round(ch * 100)}%"></i></div><span>${word} · about ${Math.round(ch * 100)}% chance</span></div>
        <button class="btn primary big" data-act="fight">⚔ Fight the ${D.name}!</button></div>`;
    }
    modal(`<div class="lair"><div class="ladder"><h3>Dragon ladder</h3>${ladder}</div><div class="lairmain">${right}</div></div>
      <div class="row end"><button class="btn" data-act="close">Leave the lair</button></div>`, 'wide');
  }

  let battleTok = 0, battleSkip = false;
  const wait = ms => new Promise(r => { if (battleSkip) return r(); const t0 = Date.now(); const iv = setInterval(() => { if (battleSkip || Date.now() - t0 >= ms) { clearInterval(iv); r(); } }, 40); });
  async function startBattle() {
    const c = cur(); if (!c || !c.heroes.length || c.dragon >= DRAGONS.length) return;
    const sim = simulate(c), D = sim.D;
    battleSkip = false;
    modal(`<div class="bt">
      <div class="bt-party">${sim.start.map(s => `<div class="bh" data-bh="${s.id}">${A.heroSVG(s.h)}<div class="hpbar"><i style="width:100%"></i></div><div class="bn">${esc(s.h.name)}</div></div>`).join('')}</div>
      <div class="bt-dragon"><h2>${D.name}</h2><div class="hpbar big"><i id="dhp" style="width:100%"></i></div><div id="dhpTxt">${sim.maxD} / ${sim.maxD}</div>
        <div class="dwrap" id="dwrap">${A.dragonSVG(D.key)}<div id="dfloat"></div></div></div>
      <div class="bt-bar"><span id="btRound">Get ready…</span><span id="btMsg"></span><span class="grow"></span><button class="btn" data-act="btSkip" id="btSkip">Skip to the end</button></div>
    </div>`, 'wide locked');
    const tok = ++battleTok;
    const live = () => tok === battleTok && $('#dwrap');
    const setD = hp => { $('#dhp').style.width = (hp / sim.maxD * 100) + '%'; $('#dhpTxt').textContent = hp + ' / ' + sim.maxD; };
    const hpOf = {}; sim.start.forEach(s => { hpOf[s.id] = s.max; });
    const setH = (id, hp) => {
      const el = document.querySelector('[data-bh="' + id + '"]'); if (!el) return;
      const max = sim.start.find(s => s.id === id).max;
      $('i', el).style.width = (hp / max * 100) + '%'; el.classList.toggle('ko', hp <= 0);
    };
    const pace = sim.rounds.length > 10 ? 0.6 : 1;
    await wait(900);
    for (let i = 0; i < sim.rounds.length; i++) {
      if (!live()) return;
      const R = sim.rounds[i];
      $('#btRound').textContent = 'Round ' + (i + 1);
      $('#btMsg').textContent = 'The party attacks for ' + R.total + (R.crits ? ' (critical hit!)' : '') + (R.misses ? ' · ' + R.misses + ' dodged' : '');
      document.querySelectorAll('.bh:not(.ko)').forEach(el => { el.classList.remove('lunge'); void el.offsetWidth; el.classList.add('lunge'); });
      await wait(260 * pace); if (!live()) return;
      const dw = $('#dwrap'); dw.classList.remove('hit'); void dw.offsetWidth; dw.classList.add('hit');
      $('#dfloat').innerHTML = `<b class="dmg">−${R.total}</b>`;
      setD(R.dhp);
      await wait(620 * pace); if (!live()) return;
      if (R.dhp <= 0) break;
      if (R.regen) { setD(R.dhpAfter); $('#dfloat').innerHTML = `<b class="dmg heal">+${R.regen}</b>`; }
      $('#btMsg').textContent = 'The ' + D.name + ' strikes back!';
      dw.classList.remove('roar'); void dw.offsetWidth; dw.classList.add('roar');
      for (const hit of R.dhits) {
        setH(hit.id, hit.hp);
        const el = document.querySelector('[data-bh="' + hit.id + '"]');
        if (el) { el.classList.remove('ouch'); void el.offsetWidth; el.classList.add('ouch'); }
      }
      await wait(520 * pace); if (!live()) return;
      for (const heal of R.heals) setH(heal.id, heal.hp);
      await wait(260 * pace);
    }
    if (!live()) return;
    // final state, also reached by Skip
    const lastR = sim.rounds[sim.rounds.length - 1]; setD(sim.win ? 0 : (lastR.dhpAfter != null ? lastR.dhpAfter : lastR.dhp));
    const final = {}; sim.start.forEach(s => { final[s.id] = s.max; });
    sim.rounds.forEach(R => { R.dhits.forEach(x => { final[x.id] = x.hp; }); R.heals.forEach(x => { final[x.id] = x.hp; }); });
    Object.keys(final).forEach(id => setH(id, final[id]));
    $('#btSkip').remove();
    if (sim.win) {
      c.dragon++; c.heroes.forEach(h => addXp(h, 3)); save(); render();
      $('#dwrap').classList.add('dead');
      const next = DRAGONS[c.dragon];
      $('.bt-bar').innerHTML = `<span class="vic">🏆 VICTORY! The ${D.name} is defeated in ${sim.rounds.length} rounds.</span><span>Everyone gains 3 XP. ${next ? 'Next: ' + next.name + '.' : 'That was the last dragon!'}</span>
        <span class="grow"></span><button class="btn primary" data-act="dragon">Continue</button>`;
      const sp = document.createElement('div'); sp.className = 'vsparks'; sp.innerHTML = sparkles(store.lowFx ? 8 : 22); $('.bt').appendChild(sp);
    } else {
      const allDown = !Object.keys(final).some(id => final[id] > 0);
      $('.bt-bar').innerHTML = `<span class="def">${allDown ? 'The party was knocked out.' : 'The dragon flew away after 20 rounds.'} The ${D.name} wins this time.</span><span>Earn more points, train, study and quest, then try again.</span>
        <span class="grow"></span><button class="btn primary" data-act="dragon">Back to the lair</button>`;
    }
  }

  /* ================= clicks ================= */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-act]'); if (!t) return;
    const act = t.dataset.act, id = t.dataset.id, c = cur();
    const h = id ? heroById(id) : null;
    switch (act) {
      case 'veil': if (e.target === t && !$('.modal.locked')) closeModal(); break;
      case 'close': closeModal(); break;
      case 'confirmOk': { const cb = confirmCb; confirmCb = null; if (cb) cb(); break; }
      case 'select': selId = selId === id ? null : id; render(); break;
      case 'deselect': selId = null; render(); break;
      case 'plus': e.stopPropagation(); if (h) { selId = id; award(h, 1); } break;
      case 'give': if (h) award(h, Number(t.dataset.n) || 1); break;
      case 'undo': if (h) unaward(h); break;
      case 'do': if (h) doAction(h, t.dataset.k); break;
      case 'classes': openClasses(); break;
      case 'createClass': createClass(); break;
      case 'switchClass': store.current = t.dataset.code; atHome = false; selId = null; saveLocal(); render(); closeModal(); break;
      case 'home': atHome = true; selId = null; closeModal(); render(); break;
      case 'classBtn': if (cur()) { atHome = true; selId = null; render(); } else openClasses(); break;
      case 'startOver': openStartOver(); break;
      case 'resetGo': if (c && RESETS[t.dataset.v]) { const mode = t.dataset.v; askConfirm('Start over: ' + RESETS[mode][0] + '?', '<p class="warn">Class ' + esc(c.code) + ': ' + RESETS[mode][1] + ' This cannot be undone.</p>', 'Yes, start over', () => { doReset(c, mode); save(); selId = null; render(); closeModal(); toast('Class ' + c.code + ' started over: ' + RESETS[mode][0].toLowerCase() + '.'); }, true); } break;
      case 'delClass': {
        const code = t.dataset.code;
        askConfirm('Delete class ' + esc(code) + '?', '<p class="warn">This removes the roster and all progress for ' + esc(code) + '. It cannot be undone. Export it first if you want a backup.</p>', 'Delete class', () => {
          delete store.classes[code]; dirty.delete(code);
          if (!store.deleted.includes(code)) store.deleted.push(code);
          if (store.current === code) { store.current = Object.keys(store.classes)[0] || null; atHome = true; }
          selId = null; saveLocal(); scheduleCloud(); render(); openClasses();
        }, true);
        break;
      }
      case 'demo': {
        const d = newClass('DEMO'); DEMO_NAMES.forEach((n, i) => d.heroes.push(newHero(n, i % 2 ? 'm' : 'f')));
        store.classes.DEMO = d; store.deleted = store.deleted.filter(x => x !== 'DEMO'); store.current = 'DEMO'; atHome = false; save(); render(); break;
      }
      case 'roster': ed = null; openRoster(); break;
      case 'addHero': openEditor(null); break;
      case 'editHero': openEditor(id); break;
      case 'delHero': if (h) askConfirm('Remove ' + esc(h.name) + '?', '<p class="warn">This removes the hero and their progress from class ' + esc(c.code) + '.</p>', 'Remove', () => {
        c.heroes = c.heroes.filter(x => x.id !== id); if (selId === id) selId = null; save(); render(); openRoster();
      }, true); break;
      case 'bulkOpen': openBulk(); break;
      case 'bulkAdd': { const n = addNames(c, $('#bulkTxt').value); save(); render(); openRoster(); toast(n ? n + ' added.' : 'No names found.'); break; }
      case 'edSet': ed[t.dataset.f] = t.dataset.v; drawEditor(false); break;
      case 'edRandom': { const n = newHero('x', ed.gender); Object.assign(ed, { hair: n.hair, hairColor: n.hairColor, eye: n.eye, skin: n.skin }); drawEditor(false); break; }
      case 'edSave': saveEditor(); break;
      case 'pickClass': openClassPicker(id); break;
      case 'setClass': if (h) { h.cls = t.dataset.k; save(); render(); closeModal(); floater(h.id, CLASSES[h.cls].name + '!', 'gold'); } break;
      case 'standings': openStandings(); break;
      case 'endSession': openEndSession(); break;
      case 'settings': openSettings(); break;
      case 'setOpt': if (c) { c.settings[t.dataset.f] = t.dataset.f === 'resetMode' ? (RESETS[t.dataset.v] ? t.dataset.v : 'points') : Number(t.dataset.v); if (c.settings.cadence && c.session > c.settings.cadence) c.session = c.settings.cadence; save(); render(); openSettings(); } break;
      case 'setFx': store.lowFx = t.dataset.v === '1'; saveLocal(); render(); openSettings(); break;
      case 'speedTest': speedTest(); break;
      case 'exportOpen': openExport(); break;
      case 'expCopy': { const ta = $('#expTxt'); ta.select(); (navigator.clipboard ? navigator.clipboard.writeText(ta.value) : Promise.reject()).then(() => toast('Copied.'), () => toast('Press Ctrl+C to copy the selected text.')); break; }
      case 'expFile': if (downloads) downloads.save({ filename: 'starfall-' + c.code + '.json', data: $('#expTxt').value }).then(() => toast('Saved.'), err => { if (!err || err.code !== 'declined') toast('Could not save the file. Use Copy instead.'); }); break;
      case 'importOpen': openImport(); break;
      case 'impMode': t.parentNode.querySelectorAll('.btn').forEach(b => b.classList.toggle('on', b === t)); break;
      case 'impGo': doImport(); break;
      case 'dragon': openLair(); break;
      case 'fight': startBattle(); break;
      case 'btSkip': battleSkip = true; break;
      case 'fullscreen': { const d = document.documentElement; try { (document.fullscreenElement ? document.exitFullscreen() : d.requestFullscreen()).catch(() => toast('Full screen is not available here. Try F11.')); } catch (err) { toast('Full screen is not available here. Try F11.'); } break; }
    }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('.modal.locked') && !$('#fx .ov')) { if ($('#modalRoot .modal')) closeModal(); else if (selId) { selId = null; render(); } } });
  let rz = 0; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(layout, 120); });

  /* ================= cloud save =================
     Each class is one document, classes/<code>, holding the class as JSON text.
     The browser copy is used at once; the cloud copy wins only when it is newer.
     Nothing is written to the cloud before the first cloud read has answered. */
  let db = null, flushTimer = 0, flushing = false, flushAgain = false, retries = 0;
  function setCloud(state) {
    const el = $('#cloud'); if (!el) return;
    const map = { connecting: ['…', 'Connecting to cloud save'], ok: ['☁ Saved', 'Saved to the cloud and on this PC'], saving: ['☁ Saving…', 'Saving'],
      local: ['💾 This PC only', 'Saved in this browser only. Export a backup from Settings to move it.'], error: ['⚠ This PC only', 'Cloud save could not be reached. Saved in this browser; it will retry.'] };
    el.textContent = map[state][0]; el.title = map[state][1]; el.className = state;
  }
  function scheduleCloud() { if (!db) return; setCloud('saving'); clearTimeout(flushTimer); flushTimer = setTimeout(flush, 1200); }
  async function flush() {
    if (!db) return;
    if (flushing) { flushAgain = true; return; }
    flushing = true;
    try {
      for (const code of Array.from(dirty)) {
        const c = store.classes[code]; dirty.delete(code); if (!c) continue;
        try { await db.doc('classes/' + code).set({ code, updatedAt: c.updatedAt, json: JSON.stringify(c) }); }
        catch (e) { dirty.add(code); throw e; }
      }
      for (const code of store.deleted.slice()) {
        await db.doc('classes/' + code).delete();
        store.deleted = store.deleted.filter(x => x !== code); saveLocal();
      }
      retries = 0; setCloud('ok');
    } catch (e) {
      setCloud('error');
      if (retries++ < 4) { clearTimeout(flushTimer); flushTimer = setTimeout(flush, 8000 * retries); }
    }
    flushing = false;
    if (flushAgain) { flushAgain = false; flush(); }
  }
  const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
  async function cloudLoad(d, attempt) {
    try {
      const snap = await timeout(d.collection('classes').get(), 10000);
      const seen = new Set(); let changed = false;
      for (const doc of snap.docs) {
        const data = doc.data(); if (!data || typeof data.json !== 'string') continue;
        let rc = null; try { rc = normalizeClass(JSON.parse(data.json)); } catch (e) { /* skip */ }
        if (!rc) continue;
        seen.add(rc.code);
        if (store.deleted.includes(rc.code)) continue;
        const lc = store.classes[rc.code];
        if (!lc || rc.updatedAt > (lc.updatedAt || 0)) { store.classes[rc.code] = rc; changed = true; }
        else if ((lc.updatedAt || 0) > rc.updatedAt) dirty.add(rc.code);
      }
      if (snap.metadata && snap.metadata.fromCache) { if (attempt < 3) setTimeout(() => cloudLoad(d, attempt + 1), 15000); }
      else for (const code in store.classes) if (!seen.has(code)) dirty.add(code);
      db = d;
      if (changed) { if (!store.classes[store.current]) store.current = Object.keys(store.classes)[0] || null; saveLocal(); render(); }
      if (dirty.size || store.deleted.length) flush(); else setCloud('ok');
    } catch (e) {
      setCloud('error');
      if (attempt < 3) setTimeout(() => cloudLoad(d, attempt + 1), attempt ? 60000 : 15000);
    }
  }
  async function initCloud() {
    if (!window.claude || !window.claude.use) { setCloud('local'); return; }
    setCloud('connecting');
    window.claude.use('downloads').then(x => { downloads = x || null; }, () => { });
    let d = null; try { d = await window.claude.use('db'); } catch (e) { /* none */ }
    if (!d) { setCloud('local'); return; }
    cloudLoad(d, 0);
  }

  /* ================= boot ================= */
  function start(hot) {
    loadLocal();
    if (hot && hot.store && hot.store.classes) {          // state carried across a live update of the page
      for (const k in hot.store.classes) {
        const c = normalizeClass(hot.store.classes[k]);
        if (c && (!store.classes[c.code] || c.updatedAt > store.classes[c.code].updatedAt)) store.classes[c.code] = c;
      }
      if (store.classes[hot.store.current]) store.current = hot.store.current;
    }
    atHome = !(hot && hot.inClass) && Object.keys(store.classes).length > 0;   // open on the class list
    render(); initCloud();
  }
  const hotApi = window.claude && window.claude.hot;
  if (hotApi && hotApi.snapshot) hotApi.snapshot(() => ({ inClass: !atHome, store: { current: store.current, classes: store.classes } }));
  if (hotApi && hotApi.ready) hotApi.ready(start); else start((hotApi && hotApi.data) || {});

  window.__game = { store: () => store, cur, endSession, doReset, award, doAction, simulate, winChance, heroById };   // for testing
})();
