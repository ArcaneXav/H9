/* game.js: Habit Nine Kingdoms (earlier working name Starfall Homeroom), a classroom participation RPG (pre-alpha, Town update).
   Sections: data tables, saved state, rules, rendering, dialogs, cloud save, boot.
   Two ledgers per lesson: the signed participation score, and the points a student may spend.
   Spending never lowers the score. Both start again at 0 every lesson.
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
  const MAX_HEROES = 14, MAX_REGULAR = 12, MAX_GUESTS = 2;   // 12 enrolled students and up to 2 guests
  const STATS = [['str', 'STR', 'Strength'], ['arc', 'MAG', 'Magic'], ['def', 'DEF', 'Defense'], ['agi', 'AGI', 'Agility'], ['vit', 'HP', 'Health']];
  const LESSON_MS = 150 * 60000;                          // one lesson = one dawn-to-midnight day in the town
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
    // 'mage' is the earlier single mage job. It stays valid so old saves keep working, but it is no longer offered: its owner picks one of the three paths for free.
    mage: { name: 'Mage', phys: 0.7, mag: 1.7, hp: 0.85, desc: 'Earlier mage. Choose a path for free; nothing is lost.', legacy: true },
    wmage: { name: 'White Mage', phys: 0.7, mag: 1.3, hp: 1.0, desc: 'Barriers and support: the whole party takes less damage.' },      // GUESS: numbers
    dmage: { name: 'Dark Mage', phys: 0.6, mag: 1.85, hp: 0.8, desc: 'Offensive magic: the biggest spells, little health.' },
    rmage: { name: 'Red Mage', phys: 1.2, mag: 1.25, hp: 1.0, desc: 'Sword and spell in balance.' },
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
    points: ['Scores only', 'Scores go back to 0. Heroes keep their levels, jobs, items and gold.'],
    job: ['Scores and abilities, keep jobs', 'Levels, stats, items, gold and dragons reset. Heroes keep their look and their job.'],
    all: ['Everything except looks', 'Levels, jobs, stats, items, gold and dragons reset. Only names and looks stay.']
  };
  const TEAMS = [{ name: 'Red', color: '#ff6b6b' }, { name: 'Blue', color: '#5aa9ff' }, { name: 'Green', color: '#5ddc8a' }, { name: 'Purple', color: '#b98cff' }];
  /* Team index of a hero: 0 when the class is one team, -1 when not placed yet. */
  const teamOf = (c, h) => (c.teams <= 1 ? 0 : (h.team >= 0 && h.team < c.teams ? h.team : -1));
  const DEMO_NAMES = ['Aiko', 'Ben', 'Chloe', 'Dario', 'Emi', 'Finn', 'Grace', 'Hiro'];

  /* ================= saved state ================= */
  let store = { v: 2, current: null, classes: {}, deleted: [], lowFx: false, paint: true };
  let selId = null;
  let pickClass = false;                                // on the opening screen: true once the teacher asked for the class list
  let atHome = false;                                   // true while the class list is showing
  const dirty = new Set();
  const cur = () => (atHome ? null : store.classes[store.current] || null);
  const heroById = id => { const c = cur(); return c ? c.heroes.find(h => h.id === id) : null; };

  function freshProgress() {
    return { cls: null, level: 1, xp: 0, str: 3, arc: 3, def: 3, agi: 3, vit: 3, gold: 0, items: {},
      score: 0, peak: 0, spent: 0, hurt: false,                       // this lesson: signed score, highest score reached, points spent
      points: 0, day: 0, tokens: 0, claimed: 0, lifetime: 0, compliments: 0 };   // points/day/tokens mirror the above for the older version
  }
  function newHero(name, gender) {
    return Object.assign({
      id: uid(), name: String(name).trim().slice(0, 24) || 'Hero', gender: gender === 'f' ? 'f' : 'm',
      hair: pick(hairList(gender === 'f' ? 'f' : 'm'))[0], hairColor: pick(A.HAIR_COLORS)[0], eye: pick(A.EYE_COLORS)[0], skin: pick(A.SKINS)[0], height: 100, team: -1, guest: false
    }, freshProgress());
  }
  function newClass(code) {
    return {
      code, updatedAt: Date.now(), session: 1, lessonStart: 0, dragon: 0, teams: 1, dungeon: 1, trophies: {}, board: null, qsets: [], heroes: [], history: [],
      settings: { cadence: 2, resetMode: 'points', difficulty: 1, shop: true }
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
      history: Array.isArray(c.history) ? c.history.slice(-40) : [], lessonStart: Number(c.lessonStart) > 0 ? Number(c.lessonStart) : 0,
      teams: int(c.teams, 1, 1, 4), dungeon: int(c.dungeon, 1, 1, 99), trophies: {},
      settings: {
        cadence: int(s.cadence, 2, 0, 3), resetMode: RESETS[s.resetMode] ? s.resetMode : 'points',
        difficulty: [0.75, 1, 1.3].includes(Number(s.difficulty)) ? Number(s.difficulty) : 1,
        shop: s.shop !== false && s.shop !== 0
      },
      // (the season and weather choice is added just below, only when the class has one: old saves stay exactly as they were)
      heroes: []
    };
    if (s.sky && ['auto', 'manual', 'game'].includes(s.sky.mode)) { const SS = ['Spring', 'Summer', 'Autumn', 'Winter'], WW = ['sunny', 'normal', 'cloudy', 'dust', 'lrain', 'hrain', 'lsnow', 'hsnow'];
      out.settings.sky = { mode: s.sky.mode }; if (SS.includes(s.sky.season) && WW.includes(s.sky.wx)) { out.settings.sky.season = s.sky.season; out.settings.sky.wx = s.sky.wx; } else if (s.sky.mode === 'manual') { out.settings.sky.season = 'Spring'; out.settings.sky.wx = 'normal'; } }
    /* The castle board is checked in full by board.js the first time it is used. */
    const cb = c.board;
    out.board = cb && typeof cb === 'object' && Array.isArray(cb.cells) && cb.cells.length === 169
      ? { cells: cb.cells.slice(), pieces: Array.isArray(cb.pieces) ? cb.pieces.slice(0, 4) : [], moves: Array.isArray(cb.moves) ? cb.moves.slice(-169) : [], wins: Array.isArray(cb.wins) ? cb.wins.slice(0, 4) : [] } : null;
    out.qsets = Array.isArray(c.qsets) ? c.qsets.slice(0, 8) : [];          // question sets, checked in full by quiz.js
    for (const d of DRAGONS) if (c.trophies && c.trophies[d.key]) out.trophies[d.key] = int(c.trophies[d.key], 0, 0, 9999);
    const has = (list, k) => list.some(x => x[0] === k);
    for (const h of c.heroes.slice(0, MAX_HEROES)) {
      if (!h || typeof h !== 'object') continue;
      const n = newHero(h.name, h.gender);
      n.id = typeof h.id === 'string' && /^[a-z0-9]{2,12}$/i.test(h.id) ? h.id : n.id;
      if (has(A.HAIR_STYLES, h.hair) || /^[a-z]{3,14}$/.test(String(h.hair))) n.hair = h.hair;   // later hairstyles keep their key; a picture that is missing falls back to Short
      n.height = Number(h.height) === 95 || Number(h.height) === 105 ? Number(h.height) : 100;
      if (has(A.HAIR_COLORS, h.hairColor)) n.hairColor = h.hairColor;
      if (has(A.EYE_COLORS, h.eye)) n.eye = h.eye;
      if (has(A.SKINS, h.skin)) n.skin = h.skin;
      n.cls = CLASSES[h.cls] ? h.cls : null; n.team = int(h.team, -1, -1, 3);
      n.level = int(h.level, 1, 1, 999); n.xp = int(h.xp, 0, 0, 99999); n.str = int(h.str, 3, 0, 99999); n.arc = int(h.arc, 3, 0, 99999);
      n.points = int(h.points, 0, 0, 9999); n.day = int(h.day, 0, 0, 9999); n.lifetime = int(h.lifetime, 0, 0, 99999); n.tokens = int(h.tokens, 0, 0, 9999);
      n.claimed = int(h.claimed, 0, 0, 9999); n.compliments = int(h.compliments, 0, 0, 999);
      n.def = int(h.def, 3, 0, 99999); n.agi = int(h.agi, 3, 0, 99999); n.vit = int(h.vit, 3, 0, 99999); n.gold = int(h.gold, 0, 0, 9999999);
      n.guest = !!h.guest; n.hurt = !!h.hurt; if (h.mask === 'reg' || h.mask === 'kf') n.mask = h.mask;
      if (h.score === undefined) { n.score = n.day; n.peak = n.day; n.spent = Math.max(0, n.day - n.tokens); }   // a save from before the Town update
      else { n.score = int(h.score, 0, -99, 99); n.peak = Math.max(int(h.peak, 0, 0, 99), n.score, 0); n.spent = Math.min(int(h.spent, 0, 0, 99), n.peak); }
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
      if (!s.v && !localStorage.getItem(LS_KEY + '.before-town')) localStorage.setItem(LS_KEY + '.before-town', raw);   // untouched copy of the old save, for rolling back
      for (const k in (s.classes || {})) { const c = normalizeClass(s.classes[k]); if (c) store.classes[c.code] = c; }
      store.deleted = Array.isArray(s.deleted) ? s.deleted.map(cleanCode).filter(Boolean) : [];
      store.lowFx = !!s.lowFx; store.paint = s.paint !== false;
      store.current = store.classes[s.current] ? s.current : (Object.keys(store.classes)[0] || null);
    } catch (e) { /* storage unavailable: run in memory */ }
  }
  function saveLocal() { try { localStorage.setItem(LS_KEY, JSON.stringify(store)); } catch (e) { /* ignore */ } }
  /* Call after every change to the current class. */
  function save() {
    const c = cur();
    if (c) {
      c.updatedAt = Date.now(); dirty.add(c.code);
      for (const h of c.heroes) { h.day = h.points = Math.max(0, h.score); h.tokens = toSpend(h); }   // keeps the save readable by the older version
    }
    saveLocal(); scheduleCloud();
  }

  /* ================= rules ================= */
  const clsOf = h => CLASSES[h.cls] || NOCLASS;
  const needXp = lv => 4 + lv * 2;                                  // GUESS: XP curve
  const toSpend = h => Math.max(0, Math.min(h.peak, h.score) - h.spent);   // points to spend follow the score: take a point back before it is used and it is gone; a used point stays used. Spending never lowers the score
  const condition = h => (h.hurt ? 'injured' : h.score < 0 ? 'tired' : 'ok');
  const effect = h => (h.hurt ? 0.6 : h.score < 0 ? 0.85 : 1);      // GUESS: how much a tired or injured hero can do
  /* Air dust (James, 2026-12-23): on a dusty day a student without a mask is at 85 health, with a regular mask 90, with a KF94 mask 100.
     It is a level, not a drain: it never keeps falling. Fights start from the same lower health. Masks are bought in the shop on dusty days. */
  const MASKS = { reg: { name: 'Regular mask', price: 50, k: 0.9 }, kf: { name: 'KF94 mask', price: 75, k: 1 } }, NO_MASK = 0.85;
  let dustMemo = null;
  function dusty() {
    const c = cur(); if (!c || !window.Sky) return false; if (dustMemo && dustMemo.code === c.code) return dustMemo.v;
    const li = lessonInfo(c), v = window.Sky.of(c, li, weatherOf(c, li)).wx === 'dust';
    dustMemo = { code: c.code, v }; Promise.resolve().then(() => { dustMemo = null; }); return v;      // remembered only until this click is finished
  }
  const dustK = h => (!dusty() ? 1 : MASKS[h.mask] ? MASKS[h.mask].k : NO_MASK);
  const health = h => Math.round(effect(h) * dustK(h) * 100);     // the number on the health bar, out of 100
  /* Small item pictures (art/icons/<key>.webp). Key = the item's kind: the last word of a gear name (blade, cloak, ring ...) or mask_reg / mask_kf. */
  const ICONS = {}; ['blade', 'wand', 'bow', 'gauntlets', 'spear', 'tome', 'jacket', 'cloak', 'mail', 'robe', 'vest', 'ring', 'pendant', 'charm', 'badge', 'ribbon', 'mask_reg', 'mask_kf'].forEach(k => { ICONS[k] = 1; });
  const iconKey = it => String(it.name || '').trim().split(' ').pop().toLowerCase();
  const itemIcon = key => (ICONS[key] ? `<img class="iicon" src="art/icons/${key}.webp" alt="">` : '');
  function buyMask(h, k) {
    const c = cur(), m = MASKS[k]; if (!c || !m || !c.settings.shop || !dusty()) return false;
    if (h.mask === k || (h.mask === 'kf' && k === 'reg') || h.gold < m.price) return false;      // never swap the better mask away
    if (h.mask === undefined) h.mask = ''; pushUndo(h); h.gold -= m.price; h.mask = k;
    save(); render(); floater(h.id, '😷 ' + m.name, 'gold'); return true;
  }
  const fmtScore = n => (n < 0 ? '−' + Math.abs(n) : String(n));
  function maxHp(h) { return Math.round((40 + h.level * 8 + (h.vit - 3) * 4 + (h.items.armor ? ARM[h.items.armor.r] : 0)) * clsOf(h).hp * (h.hurt ? 0.75 : 1) * dustK(h)); }
  function power(h, physResist) {
    const c = clsOf(h);
    let d = h.str * c.phys * (physResist == null ? 1 : physResist) + h.arc * c.mag + (h.items.weapon ? WPN[h.items.weapon.r] : 0);
    d *= 1 + (h.items.charm ? CHM[h.items.charm.r] : 0) / 100;
    return d * effect(h);
  }
  /* 2026-12-22, the teacher's rule: levels come ONLY from Special Training. Fights and spare items used to give XP;
     they now pay gold instead, and never a level. Old saves keep their level; the old h.xp number is kept but no longer used. */
  const FIGHT_GOLD = 10;                                            // GUESS: gold for each old XP point
  function addXp(h, n) { h.gold += Math.round(n * FIGHT_GOLD); return 0; }
  function rollRarity() {
    let x = Math.random() * 100;
    for (let i = 0; i < QUEST_ODDS.length; i++) { if (x < QUEST_ODDS[i]) return i; x -= QUEST_ODDS[i]; }
    return 0;
  }
  /* Gives an item of rarity r. Better gear is equipped; otherwise it is sold for 20 gold. */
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

  /* ----- the lesson clock: one dawn-to-midnight day per 150-minute lesson, two seasons per lesson ----- */
  const TIMES = [[0.08, 'Dawn', 'dawn'], [0.38, 'Morning', 'morning'], [0.55, 'Midday', 'midday'], [0.75, 'Afternoon', 'afternoon'], [0.9, 'Evening', 'evening'], [9, 'Night', 'night']];
  function lessonInfo(c, now) {
    const p = c.lessonStart ? clamp(((now || Date.now()) - c.lessonStart) / LESSON_MS, 0, 1) : 0;
    const first = c.session % 2 === 1, t = TIMES.find(x => p < x[0]);
    const season = first ? (p < 0.5 ? 'Spring' : 'Summer') : (p < 0.5 ? 'Autumn' : 'Winter');
    return { p, day: c.session, season, time: t[1], key: t[2] };
  }
  const GOLD_RATE = { Spring: 52, Summer: 47, Autumn: 54, Winter: 49 };   // GUESS: about 50 gold a point, a little different each season

  /* ----- undo: the last changes to a student, newest first. Kept in memory only. ----- */
  let undoStack = [];
  function pushUndo(h) { const c = cur(); if (!c) return; undoStack.push({ code: c.code, id: h.id, snap: JSON.stringify(h) }); if (undoStack.length > 40) undoStack.shift(); }
  function undoLast() {
    const c = cur(); if (!c) return;
    while (undoStack.length) {
      const u = undoStack.pop(); if (u.code !== c.code) continue;
      const h = c.heroes.find(x => x.id === u.id); if (!h) continue;
      const old = JSON.parse(u.snap); for (const k in h) if (!(k in old)) delete h[k]; Object.assign(h, old);
      save(); render(); floater(h.id, 'Undone', 'blue'); return;
    }
    render();
  }

  /* The quick +/− on the name plate. Only the teacher decides points; nothing else changes the score. */
  function changeScore(h, n) {
    const c = cur(); if (!c || !n) return;
    pushUndo(h);
    if (!c.lessonStart) c.lessonStart = Date.now();
    h.score = clamp(h.score + n, -99, 99);
    let ups = 0, note = null;
    if (h.score > h.peak) { const g = h.score - h.peak; h.peak = h.score; h.lifetime += g; }   // a new high: new points to spend (no XP: levels come from Special Training)
    if (h.score <= -5 && !h.hurt) { h.hurt = true; note = ['Injured', 'red']; }                                    // once per fall, not again while hovering near −5
    else if (h.score >= 0 && h.hurt) { h.hurt = false; note = ['Recovered · −1 ' + weaken(h), 'blue']; }          // a small lasting loss after an injury
    save(); render();
    floater(h.id, (n > 0 ? '+' : '−') + Math.abs(n), n > 0 ? 'gold' : 'red');
    if (ups) floater(h.id, 'LEVEL UP!', 'blue', 350);
    if (note) floater(h.id, note[0], note[1], 600);
  }
  function weaken(h) {
    const s = STATS.slice().sort((a, b) => h[b[0]] - h[a[0]])[0];
    if (h[s[0]] > 1) h[s[0]]--;
    return s[1];
  }
  function heal(h) { if (!h.hurt) return false; pushUndo(h); h.hurt = false; return true; }   // the teacher can always heal freely

  /* ----- spending ----- */
  function train(h, stat, special) {
    const cost = special ? 5 : 1; if (toSpend(h) < cost || !STATS.some(s => s[0] === stat)) return false;
    pushUndo(h); h.spent += cost;
    const label = STATS.find(s => s[0] === stat)[1];
    if (!special) { h[stat] += 2; save(); render(); floater(h.id, '+2 ' + label, 'gold'); return true; }
    h[stat] += 6; h.level++;                                                     // one level for every finished Special Training (teacher's rule); +6 is a GUESS
    const bonus = STATS.filter(s => s[0] !== stat).sort(() => Math.random() - 0.5).slice(0, 2);
    bonus.forEach(s => { h[s[0]] += 2; });
    save(); render(); floater(h.id, 'LEVEL ' + h.level + '!', 'blue'); floater(h.id, '+6 ' + label, 'gold', 350); floater(h.id, bonus.map(s => '+2 ' + s[1]).join('  '), 'blue', 700);
    return true;
  }
  function exchange(h) {
    const c = cur(); if (!c || toSpend(h) < 1) return false;
    pushUndo(h); h.spent++; const g = GOLD_RATE[lessonInfo(c).season]; h.gold += g;
    save(); render(); floater(h.id, '+' + g + ' gold', 'gold'); return true;
  }
  function findItem(h) {
    if (toSpend(h) < 1) return false;
    pushUndo(h); h.spent++; const res = giveItem(h, rollRarity());
    save(); render(); fx(() => showItem(h, res, esc(h.name) + ' searched the market…', res.item.r >= 2 ? 0 : 2600)); return true;
  }

  function standings(c) { return c.heroes.slice().sort((a, b) => b.score - a.score || b.level - a.level); }
  /* What the final signed score means. For the teacher's review only: nothing official happens by itself. */
  const complimentsFor = s => (s >= 15 ? 3 : s >= 12 ? 2 : s >= 10 ? 1 : 0);
  const flagFor = s => (s <= -10 ? 'strike' : s <= -5 ? 'warning' : '');
  function endSession() {
    const c = cur(); if (!c) return;
    const rows = standings(c).map(h => ({ name: h.name, score: h.score, comp: complimentsFor(h.score), flag: flagFor(h.score), guest: !!h.guest, level: h.level, look: JSON.parse(JSON.stringify(h)) }));
    const sum = { code: c.code, session: c.session, rows };
    c.history.push({ t: Date.now(), session: c.session, rows: rows.map(r => ({ name: r.name, score: r.score, comp: r.comp, flag: r.flag, guest: r.guest })) });
    c.history = c.history.slice(-40);
    for (const h of c.heroes) { h.compliments += complimentsFor(h.score); h.score = 0; h.peak = 0; h.spent = 0; h.hurt = false; }   // unspent points expire here
    c.heroes = c.heroes.filter(h => !h.guest);                       // guests are for one lesson only
    c.lessonStart = 0; undoStack = [];
    sum.reset = c.settings.cadence > 0 && c.session >= c.settings.cadence ? c.settings.resetMode : null;
    if (sum.reset) doReset(c, sum.reset); else c.session++;
    sum.next = c.session;
    save(); selId = null; dockMode = null; render();
    return sum;
  }
  function doReset(c, mode) {
    mode = RESETS[mode] ? mode : c.settings.resetMode;
    c.session = 1; c.lessonStart = 0;
    for (const h of c.heroes) {
      if (mode === 'points') { h.score = 0; h.peak = 0; h.spent = 0; h.hurt = false; }
      else { const job = h.cls, keep = { compliments: h.compliments, lifetime: h.lifetime }; Object.assign(h, freshProgress(), keep); if (mode === 'job') h.cls = job; }
    }
    if (mode !== 'points') { c.dragon = 0; c.dungeon = 1; c.board = null; }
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
        <div class="ctitle">${total >= 3 ? 'TRIPLE COMPLIMENT!' : total === 2 ? 'DOUBLE COMPLIMENT!' : 'COMPLIMENT!'}</div>
        <div class="chero"><div class="halo"></div>${figureHTML(h)}</div>
        <div class="cname">${esc(h.name)}</div>
        <div class="csub">${'★'.repeat(total || n)} earned the teacher's praise</div>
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
          <div class="inote">${res.equipped ? 'Equipped by ' + esc(h.name) + '!' : 'Not better than current gear: sold for +20 gold'}</div></div></div>
        <div class="hint">click to continue</div>
      </div>`, 'ov-item r' + it.r, autoMs);
  }

  /* ================= main rendering ================= */
  let dockMode = null;                                    // null, 'train' or 'special': the strip is asking which stat
  function render() { renderTop(); renderParty(); renderDock(); }

  /* A hero's picture. Painted art is used where a painted sprite exists (so far: the knight), drawn art everywhere else. */
  function figureHTML(h, opt) {
    const k = (opt && opt.cls) || h.cls;
    if (store.paint && window.Paint && Paint.has(k, h.gender)) {
      const hx = (list, key) => (list.find(x => x[0] === key) || list[0])[1];
      return Paint.html(k, h.gender, hx(A.HAIR_COLORS, h.hairColor), hx(A.SKINS, h.skin), h.hair);
    }
    return A.heroSVG(h, opt);
  }

  /* cosmetic height: 95, 100 or 105 percent. Saves without the field (all older saves) count as 100. */
  const HEIGHTS = [['95', 'Shorter'], ['100', 'Standard'], ['105', 'Taller']];
  function heightOf(h) { const v = Number(h && h.height); return v === 95 || v === 105 ? v / 100 : 1; }
  /* the hairstyles of one body: only those with a painted picture for that body while painted art is on */
  const HAIR_NAMES = { short: 'Short', spiky: 'Spiky', bob: 'Bob', long: 'Long', twintails: 'Twin tails', ponytail: 'Ponytail',
    buzz: 'Buzz cut', messy: 'Messy', sweep: 'Side sweep', spikeup: 'Spiked up', curly: 'Curly', slick: 'Slicked back', wild: 'Wild spikes', shaggy: 'Shaggy', tail: 'Tied back', bowl: 'Bowl cut',
    longst: 'Long straight', bobcut: 'Bob cut', twin: 'Twin tails', hipony: 'High ponytail', braids: 'Two braids', pixie: 'Pixie cut', wavy: 'Long wavy', buns: 'Twin buns', sidebraid: 'Side braid', hime: 'Princess cut' };
  const BOY_STYLES = ['buzz', 'messy', 'sweep', 'spikeup', 'curly', 'slick', 'wild', 'shaggy', 'tail', 'bowl'];     // the ten boys' hairstyles (2026-12-22)
  const GIRL_STYLES = ['longst', 'bobcut', 'twin', 'hipony', 'braids', 'pixie', 'wavy', 'buns', 'sidebraid', 'hime'];   // the ten girls' hairstyles (2026-12-23)
  /* A body whose outfit has its ten pictures gets exactly those ten. A style a student already wears is never taken away:
     an older style stays in the list, marked, until the teacher picks another. Outfits not yet painted keep the old list. */
  function hairList(body, job, current) {
    const b = body === 'f' ? 'f' : 'm', ten = b === 'f' ? GIRL_STYLES : BOY_STYLES;
    if (store && store.paint && window.Paint && Paint.hasStyle && ten.every(k => Paint.hasStyle(job, b, k))) {
      const l = ten.map(k => [k, HAIR_NAMES[k]]); if (current && !ten.includes(current) && HAIR_NAMES[current] && Paint.hasStyle(job, b, current)) l.push([current, HAIR_NAMES[current] + ' (old)']); return l; }
    const order = A.HAIR_STYLES.map(x => x[0]);
    if (store && store.paint && window.Paint && Paint.styles) { const ks = Paint.styles(body, order); if (ks.length) return ks.map(k => [k, HAIR_NAMES[k] || k.charAt(0).toUpperCase() + k.slice(1)]); }
    return A.HAIR_STYLES;
  }
  /* the weather of one lesson day: fixed for the day, drawn as a small picture beside day, season and time */
  const WEATHER = { Spring: ['sun', 'cloud', 'rain', 'sun', 'petal'], Summer: ['sun', 'sun', 'cloud', 'storm', 'sun'], Autumn: ['cloud', 'wind', 'rain', 'sun', 'wind'], Winter: ['snow', 'cloud', 'snow', 'sun', 'snow'] };
  const WNAME = { sun: 'Clear', cloud: 'Cloudy', rain: 'Rain', storm: 'Storm', wind: 'Windy', snow: 'Snow', petal: 'Blossom breeze', moon: 'Clear night' };
  function weatherOf(c, li) { let s = 0; for (const ch of c.code + '|' + li.day + '|' + li.season) s = (s * 31 + ch.charCodeAt(0)) >>> 0; const w = WEATHER[li.season][s % 5]; return li.key === 'night' && (w === 'sun' || w === 'petal') ? 'moon' : w; }
  function weatherSVG(w, night) {
    const cl = '<path d="M7 17a4 4 0 0 1 .6-7.9A5.5 5.5 0 0 1 18 10.5 3.3 3.3 0 0 1 17.5 17z" fill="#f6f3ff" stroke="#20254c" stroke-width="1.3" stroke-linejoin="round"/>';
    const sun = night ? '<path d="M15.5 4.5a6 6 0 1 0 4.2 9.6A7 7 0 0 1 15.5 4.500z" fill="#ffd16a" stroke="#20254c" stroke-width="1.2" transform="translate(-3 -1)"/>' : '<circle cx="9" cy="9" r="4.2" fill="#ffd16a" stroke="#20254c" stroke-width="1.2"/><g stroke="#ffd16a" stroke-width="1.8" stroke-linecap="round"><path d="M9 1.6v2M9 14.4v2M1.6 9h2M14.4 9h2M3.8 3.8l1.4 1.4M12.800 12.800l1.4 1.4M3.8 14.2l1.4-1.4M12.800 5.2l1.4-1.4"/></g>';
    const drops = (col, d) => `<g stroke="${col}" stroke-width="1.8" stroke-linecap="round">${d}</g>`;
    const body = { sun: `<g transform="translate(3 3)">${sun}</g>`, moon: '<path d="M15.5 3.500a8 8 0 1 0 5 12.5A9 9 0 0 1 15.5 3.500z" fill="#ffd16a" stroke="#20254c" stroke-width="1.3"/><circle cx="6" cy="6" r="1" fill="#f6f3ff"/><circle cx="4.500" cy="13" r=".8" fill="#f6f3ff"/>',
      cloud: `<g transform="translate(6 0) scale(.75)">${sun}</g>${cl}`, rain: cl + drops('#7fc4ff', '<path d="M8 19l-1 3M12 19l-1 3M16 19l-1 3"/>'), storm: cl + '<path d="M12.500 16l-3 4h3l-1.500 3.500 4.500-5h-3l1.500-2.500z" fill="#ffd16a" stroke="#20254c" stroke-width=".9" stroke-linejoin="round"/>',
      overcast: `<g transform="translate(-3 -3) scale(.8)" opacity=".75">${cl}</g><g transform="translate(2 2)">${cl}</g>`.replace(/#f6f3ff/g, '#c9cfe0'),
      dust: '<g fill="none" stroke="#e2c98a" stroke-width="2" stroke-linecap="round"><path d="M3 7h12M7 11.5h14M3 16h13M9 20.500h10"/></g><g fill="#e2c98a"><circle cx="19" cy="7" r="1.200"/><circle cx="4" cy="11.500" r="1.200"/><circle cx="19.500" cy="16" r="1.200"/><circle cx="5.500" cy="20.500" r="1.200"/></g>',
      hrain: cl + drops('#7fc4ff', '<path d="M6.500 18.500l-1.500 4M10 18.500l-1.500 4M13.500 18.500l-1.500 4M17 18.500l-1.500 4"/>'),
      hsnow: cl + '<g fill="#f6f3ff" stroke="#20254c" stroke-width=".7"><circle cx="6.500" cy="19.500" r="1.500"/><circle cx="11" cy="20.500" r="1.500"/><circle cx="15.500" cy="19.500" r="1.500"/><circle cx="8.500" cy="23" r="1.300"/><circle cx="13.500" cy="23" r="1.300"/></g>',
      snow: cl + '<g fill="#f6f3ff" stroke="#20254c" stroke-width=".7"><circle cx="8" cy="20.500" r="1.400"/><circle cx="12.500" cy="21.500" r="1.400"/><circle cx="16.500" cy="20.200" r="1.400"/></g>',
      wind: '<g fill="none" stroke="#f6f3ff" stroke-width="2" stroke-linecap="round"><path d="M3 9h10a3 3 0 1 0-3-3M3 13.500h15a3 3 0 1 1-3 3M3 18h7"/></g>',
      petal: `<g transform="translate(2 2)">${sun}</g><g fill="#ffb7d5" stroke="#20254c" stroke-width=".7"><ellipse cx="17" cy="16" rx="2.600" ry="1.500" transform="rotate(-30 17 16)"/><ellipse cx="12" cy="20" rx="2.300" ry="1.300" transform="rotate(20 12 20)"/><ellipse cx="20" cy="21" rx="2" ry="1.200" transform="rotate(-50 20 21)"/></g>` }[w] || '';
    return `<svg class="wx" viewBox="0 0 24 24" width="1.25em" height="1.25em" aria-hidden="true">${body}</svg>`;
  }
  /* the small imperial crest: a shield with nine stars under a crown (own drawing) */
  function crestSVG() {
    let stars = ''; for (let i = 0; i < 9; i++) { const x = 30 + (i % 3) * 20, y = 42 + Math.floor(i / 3) * 17; stars += `<path d="M${x} ${y - 6}l1.800 4.200 4.500.4-3.400 3 1 4.400-3.900-2.300-3.900 2.300 1-4.400-3.400-3 4.500-.4z" fill="#ffd16a"/>`; }
    return `<svg viewBox="0 0 100 110" aria-hidden="true"><path d="M26 14l8 10 8-13 8 13 8-13 8 13 8-10-3 16H29z" fill="#ffd16a" stroke="#20254c" stroke-width="2.500" stroke-linejoin="round"/><path d="M14 30h72v34c0 22-18 34-36 42C32 98 14 86 14 64z" fill="#5a4098" stroke="#ffd16a" stroke-width="4" stroke-linejoin="round"/><path d="M14 30h72v34c0 22-18 34-36 42C32 98 14 86 14 64z" fill="none" stroke="#20254c" stroke-width="1.500" stroke-linejoin="round" transform="translate(0 0)"/>${stars}</svg>`;
  }

  function renderTop() {
    const c = cur();
    $('#classBtn').innerHTML = c ? '<b>' + esc(c.code) + '</b> ▾' : 'Classes';
    $('#classBtn').title = c ? 'Back to the class list' : 'Classes';
    document.body.classList.toggle('home', !c);
    const bc = $('#brandCrest'); if (bc && !bc.firstChild) bc.innerHTML = crestSVG();
    document.body.classList.toggle('lowfx', !!store.lowFx);
    renderClock();
    const u = $('#undoBtn'); if (u) u.disabled = !c || !undoStack.some(x => x.code === c.code);
  }
  /* The day badge and the light over the town. Runs again every half minute. */
  function renderClock() {
    const c = cur(), pill = $('#daypill'), st = $('#stage'); if (!pill || !st) return;
    if (!c) { pill.textContent = ''; st.dataset.time = 'morning';      // the opening screen shows the season of the real date in Seoul, like a class on Automatic
      st.dataset.season = (m => m >= 3 && m <= 5 ? 'Spring' : m >= 6 && m <= 8 ? 'Summer' : m >= 9 && m <= 11 ? 'Autumn' : 'Winter')(new Date(Date.now() + 9 * 3600000).getUTCMonth() + 1); return; }
    const li = lessonInfo(c), last = c.settings.cadence > 0 && c.session >= c.settings.cadence;
    // what the teacher SEES (season, weather) comes from sky.js: real date, own choice or the game calendar. The game's own calendar still sets gold and prices.
    const gwx = weatherOf(c, li), sky = window.Sky ? window.Sky.of(c, li, gwx) : null, wx = sky ? sky.icon : gwx; pill.dataset.wx = sky ? sky.wx : gwx;
    pill.innerHTML = `${weatherSVG(wx === 'sun' && li.key === 'night' ? 'moon' : wx, li.key === 'night')} <b>Day ${li.day}</b> · ${sky ? sky.seasonName : li.season} · ${li.time} · <span class="wxn">${sky ? sky.name : WNAME[gwx]}</span>`;
    pill.title = (last ? 'Last lesson before a reset. ' : '') + 'Click to choose the season and weather'; pill.dataset.act = 'skyOpen';
    st.dataset.time = li.key; st.dataset.season = sky ? sky.season : li.season;
    // the season changes half way through a lesson: fetch the next picture a little early so the change is not a blank moment
    if (li.p > 0.4 && li.p < 0.5 && !renderClock.pre) { renderClock.pre = new Image(); renderClock.pre.src = 'art/town-' + (li.season === 'Spring' ? 'summer' : 'winter') + '.jpg'; } else if (li.p < 0.4) renderClock.pre = null;
  }
  setInterval(renderClock, 30000);

  /* Everyone stands in one row. Portraits shrink first; name plates and the +/− buttons keep their place. */
  function layout() {
    const c = cur(), el = $('#party'); if (!c || !c.heroes.length) return;
    const n = c.heroes.length, H = el.clientHeight;
    const gap = n > 10 ? 4 : n > 6 ? 8 : 14;
    let W = el.clientWidth - 16, cw = 0, fh = 0;
    // painted figures: where each body's middle is and how far hair and gear reach to each side (in units of the figure height)
    const fig = [...el.querySelectorAll('.card .figure canvas.paint')].map(cv => { const m = window.Paint && Paint.meta((cv.getAttribute('data-pk') || '').split('|')[0]); if (!m) return null; const ar = m.w / m.h, bc = m.bc == null ? 0.5 : m.bc, card = cv.closest('.card'), hh = card && heroById(card.dataset.id), k = (m.hk || 1) * (hh ? heightOf(hh) : 1); return { l: bc * ar * k, r: (1 - bc) * ar * k, bw: (m.bw || ar * 0.7) * k }; });
    const painted = fig.length === n && fig.every(Boolean);
    let sideL = 0, sideR = 0;
    for (let pass = 0; pass < 3; pass++) {       // later passes leave room so the end figures are not cut by the screen edge
      cw = Math.floor(clamp((W - sideL - sideR - gap * (n - 1)) / n, 56, 210));
      const plateH = cw < 130 ? 192 : 150;        // name plate + the day badge above; the narrow plate has two rows of controls
      fh = Math.floor(clamp(H - plateH, 70, Math.min(cw * 2.3, H * 0.47)));
      if (painted) {
        // neighbours: shrink the figures (never the name plates or the +/− buttons) until hair and gear do not cross;
        // in a very full row allow a little crossing of hair or a staff, but bodies never overlap
        const pitch = cw + gap; let fit = Infinity, body = Infinity;
        for (let i = 0; i + 1 < n; i++) { fit = Math.min(fit, pitch / (fig[i].r + fig[i + 1].l)); body = Math.min(body, 0.86 * pitch / ((fig[i].bw + fig[i + 1].bw) / 2)); }
        fh = Math.floor(Math.min(fh, body, Math.max(fit, fh * 0.76)));
        sideL = Math.max(0, Math.ceil(fig[0].l * fh - cw / 2) + 2); sideR = Math.max(0, Math.ceil(fig[n - 1].r * fh - cw / 2) + 2);
      } else sideL = sideR = Math.max(0, Math.ceil((fh * 0.8 - cw) / 2));
    }
    el.style.setProperty('--cw', cw + 'px'); el.style.setProperty('--fh', fh + 'px'); el.style.setProperty('--gap', gap + 'px');
    el.style.paddingLeft = (8 + sideL) + 'px'; el.style.paddingRight = (8 + sideR) + 'px';
    el.classList.toggle('tight', cw < 130);   // under 130 px a card stacks the score over two big buttons
    el.querySelectorAll('.nm').forEach(fitName);
  }
  /* long names: shrink the letters before cutting the name short */
  function fitName(nm) {
    nm.style.fontSize = ''; nm.style.height = ''; nm.style.lineHeight = ''; nm.style.letterSpacing = '';
    let f = parseFloat(getComputedStyle(nm).fontSize);
    const hgt = nm.getBoundingClientRect().height; nm.style.height = hgt + 'px'; nm.style.lineHeight = hgt + 'px';   // keep every plate the same height
    const rg = document.createRange(); rg.selectNodeContents(nm);
    const over = () => rg.getBoundingClientRect().width > nm.getBoundingClientRect().width - 0.5;   // exact widths: a sub-pixel overflow still cuts the name
    while (over() && f > 9) { f -= 1; nm.style.fontSize = f + 'px'; }
    if (over()) nm.style.letterSpacing = '-0.6px';
  }

  function cardHTML(h, i) {
    const c = cur(), ti = teamOf(c, h), tm = c.teams > 1 && ti >= 0 ? TEAMS[ti] : null, cond = condition(h);
    return `<div class="card ${h.id === selId ? 'sel' : ''} ${cond}" style="--hp:${heightOf(h)}" data-act="select" data-id="${h.id}">
      <div class="figure" style="animation-delay:-${(i * 0.37 % 3).toFixed(2)}s">${figureHTML(h)}</div>
      ${cond !== 'ok' ? `<div class="cond" data-cond="${cond}" title="${cond === 'injured' ? 'Injured: weaker until the score is back to 0, or the teacher heals' : 'Tired: a little weaker while the score is below 0'}">${cond === 'injured' ? '<svg viewBox="0 0 20 20" width="1em" height="1em" aria-hidden="true"><rect x="2" y="7" width="16" height="6" rx="3" fill="#f2c9a0" stroke="#7a5a3a" stroke-width="1.2" transform="rotate(-35 10 10)"/><rect x="8" y="7" width="4" height="6" fill="#fff6e8" transform="rotate(-35 10 10)"/></svg>' : '<svg viewBox="0 0 20 20" width="1em" height="1em" aria-hidden="true"><path d="M4 5h6l-6 7h6M11 11h5l-5 6h5" fill="none" stroke="#4a3f8a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'}</div>` : ''}
      <div class="plate ${tm ? 'team' : ''} ${h.guest ? 'guest' : ''}" ${tm ? `style="--tc:${tm.color}"` : ''}>
        <div class="nm">${esc(h.name)}${h.guest ? ' <small>guest</small>' : ''}</div>
        <div class="pm"><button class="pmb sub1" data-act="minus" data-id="${h.id}" title="Take 1 point">−</button><b class="sc ${h.score < 0 ? 'neg' : ''} ${fmtScore(h.score).length > 2 ? 'long' : ''}" title="Score this lesson">${fmtScore(h.score)}</b><button class="pmb add1" data-act="plus" data-id="${h.id}" title="Give 1 point">+</button></div>
      </div>
    </div>`;
  }

  let partyKey = '', partyHTML = [];
  function renderParty() {
    const c = cur(), el = $('#party');
    if (!c || !c.heroes.length) partyKey = '';
    const codes = Object.keys(store.classes).sort();
    if (!c && codes.length) {
      el.className = 'empty';
      const last = store.current && store.classes[store.current] ? store.current : codes[0];
      if (!pickClass) {
        el.innerHTML = `<div class="welcome opening"><div class="crest">${crestSVG()}</div><h1>Habit Nine Kingdoms</h1><p class="sub">The Ninth Kingdom awaits the Emperor’s warriors.</p>
          <div class="row center"><button class="btn big primary" data-act="switchClass" data-code="${esc(last)}">Continue · ${esc(last)}</button>
          <button class="btn big" data-act="showClasses">Classes</button></div></div>`;
        return;
      }
      el.innerHTML = `<div class="welcome wide"><h1>Habit Nine Kingdoms</h1><p>Choose your class</p>
        <div class="tiles">${codes.map(k => { const x = store.classes[k]; return `<button class="tile" data-act="switchClass" data-code="${k}"><b>${esc(k)}</b><span>${x.heroes.length} student${x.heroes.length === 1 ? '' : 's'} · day ${x.session}</span></button>`; }).join('')}
        <button class="tile new" data-act="classes"><b>＋</b><span>New class, import or delete</span></button></div></div>`;
      return;
    }
    if (!c) {
      el.className = 'empty';
      el.innerHTML = `<div class="welcome opening"><div class="crest">${crestSVG()}</div><h1>Habit Nine Kingdoms</h1>
        <p class="sub">Turn class participation into an adventure. Create a class, add your students, and click to reward them.</p>
        <div class="row center"><button class="btn big primary" data-act="classes">Create a class</button>
        <button class="btn big" data-act="demo">Try a demo class</button></div></div>`;
      return;
    }
    if (!c.heroes.length) {
      el.className = 'empty';
      el.innerHTML = `<div class="welcome"><h1>Class ${esc(c.code)}</h1><p>No students yet. Add them to the roster.</p>
        <div class="row center"><button class="btn big primary" data-act="roster">Open roster</button></div></div>`;
      return;
    }
    const shown = c.teams > 1 ? c.heroes.slice().sort((a, b) => (teamOf(c, a) + 9) % 9 - (teamOf(c, b) + 9) % 9) : c.heroes;   // grouped by team, unplaced last
    /* Quick path for the common click (a point given or taken, a student picked): the same students in the same order on the same
       size of screen. Only the cards whose content changed are swapped; the row is not rebuilt or measured again. */
    const html = shown.map(cardHTML), key = c.code + '|' + shown.map(h => h.id).join() + '|' + el.clientWidth + 'x' + el.clientHeight + '|' + (store.paint ? 1 : 0);
    const pkOf = node => { const cv = node.querySelector('canvas.paint'); return cv ? (cv.getAttribute('data-pk') || '').split('|')[0] : node.querySelector('.figure') ? node.querySelector('.figure').innerHTML.length : ''; };
    if (partyKey === key && !el.classList.contains('empty') && partyHTML.length === html.length && el.children.length === html.length) {
      let full = false;
      for (let i = 0; i < html.length && !full; i++) {
        if (html[i] === partyHTML[i]) continue;
        const old = el.children[i], tmp = document.createElement('div'); tmp.innerHTML = html[i]; const neu = tmp.firstElementChild;
        if (pkOf(neu) !== pkOf(old) || neu.querySelector('.nm').textContent !== old.querySelector('.nm').textContent) { full = true; break; }   // another picture or name: measure the whole row again
        const nmOld = old.querySelector('.nm'), nmNew = neu.querySelector('.nm'); nmNew.style.cssText = nmOld.style.cssText;                       // same name, same fitted size
        el.replaceChild(neu, old);
      }
      if (!full) { partyHTML = html; return; }
    }
    el.className = '';
    el.innerHTML = html.join(''); partyKey = key; partyHTML = html;
    layout();
  }

  function statChip(label, val, title) { return `<span class="stat" title="${title || ''}"><small>${label}</small><b>${val}</b></span>`; }

  /* The selected student's strip: who they are, what they can spend, and the few things to spend it on. */
  function renderDock() {
    const c = cur(), el = $('#dock'), h = selId && heroById(selId);
    if (!c) { el.innerHTML = '<div class="dockhint">Your class saves by itself after every click.</div>'; return; }
    if (!h) {
      dockMode = null;
      el.innerHTML = `<div class="dockhint"><b>+</b> and <b>−</b> under a student change their score for today. Click a student to train, exchange or see equipment.</div>`;
      return;
    }
    const ts = toSpend(h), cond = condition(h);
    const id = `<div class="s-id"><div class="d-face">${figureHTML(h)}</div>
        <div class="s-who"><div class="d-name">${esc(h.name)}${h.guest ? ' <small class="dim">guest</small>' : ''}</div>
          <div class="d-sub">Lv. ${h.level} ${esc(clsOf(h).name)}${cond === 'ok' ? '' : ' · <b class="' + cond + '">' + (cond === 'injured' ? 'Injured' : 'Tired') + '</b>'}</div>
          <div class="s-hp ${cond} ${health(h) < 100 && cond === 'ok' ? 'dusty' : ''}" title="${(cond === 'ok' ? 'In good shape' : cond === 'tired' ? 'Tired: 85% strength while the score is below 0' : 'Injured: 60% strength until the score is back to 0 or the teacher heals') + (dusty() ? (MASKS[h.mask] ? ' · Air dust: wearing a ' + MASKS[h.mask].name : ' · Air dust and no mask: health is lower. The shop sells masks today') : '')}"><i style="width:${health(h)}%"></i><b class="hpnum">${dusty() && MASKS[h.mask] ? '😷 ' : ''}${health(h)} / 100</b></div></div></div>`;
    if (dockMode) {
      const sp = dockMode === 'special';
      el.innerHTML = `${id}<span class="s-sep"></span><span class="s-ask">${sp ? 'Special training (5 points): which one?' : 'Train (1 point): which one?'}</span>
        ${STATS.map(s => `<button class="btn sbtn stat-b" data-act="trainGo" data-k="${s[0]}" data-id="${h.id}" title="${s[2]}">${s[1]} <b>${h[s[0]]}</b><small>+${sp ? 6 : 2}</small></button>`).join('')}
        <button class="btn sbtn" data-act="trainCancel">Cancel</button>`;
      return;
    }
    el.innerHTML = `${id}<span class="s-sep"></span>
      <span class="s-chip spend" title="Points earned today that are not spent yet. Spending never lowers the score."><b>${ts}</b> to spend</span>
      <span class="s-chip coin" title="Gold"><b>${h.gold}</b> gold</span><span class="s-sep"></span>
      <button class="btn sbtn" data-act="trainOpen" data-k="train" data-id="${h.id}" ${ts >= 1 ? '' : 'disabled'} title="1 point: +2 to one ability">⚔ Train</button>
      <button class="btn sbtn special" data-act="trainOpen" data-k="special" data-id="${h.id}" ${ts >= 5 ? '' : 'disabled'} title="5 points: one level up, +6 to one ability and +2 to two others">✦ Special · 5 · Level up</button>
      <button class="btn sbtn" data-act="exchange" data-id="${h.id}" ${ts >= 1 ? '' : 'disabled'} title="1 point: about 50 gold">🪙 Exchange</button>
      <button class="btn sbtn" data-act="equip" data-id="${h.id}" title="Abilities and equipment">🛡 Equipment</button>
      ${h.cls === 'mage' ? `<button class="btn sbtn special" data-act="magePath" data-id="${h.id}" title="Free one-time choice: White, Dark or Red Mage">✦ Mage path · free</button>` : ''}
      <button class="btn sbtn more" data-act="heroMore" data-id="${h.id}" title="Job, look, heal">⋯</button>`;
  }

  /* ================= dialogs ================= */
  function modal(html, cls) {
    const locked = /\blocked\b/.test(cls || '');      // 2026-12-23 James: every window has an X in the corner. In a fight it presses that window's own Leave button
    $('#modalRoot').innerHTML = `<div class="veil" data-act="veil"><div class="modal ${cls || ''}" role="dialog"><button class="mx" data-act="${locked ? 'xleave' : 'close'}" title="${locked ? 'Leave' : 'Close'}" aria-label="Close">✕</button>${html}</div></div>`;
    if (locked && !$('#modalRoot .modal [data-act=raidLeave], #modalRoot .modal [data-act=dunLeave]')) $('#modalRoot .mx').remove();
    return $('#modalRoot .modal');
  }
  function closeModal() { $('#modalRoot').innerHTML = ''; if (window.GameExt && window.GameExt.onClose) window.GameExt.onClose(); }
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
        <button class="btn grow left" data-act="switchClass" data-code="${k}"><b>${esc(k)}</b> <span class="dim">${c.heroes.length} student${c.heroes.length === 1 ? '' : 's'} · day ${c.session}${c.updatedAt ? ' · saved ' + new Date(c.updatedAt).toLocaleDateString() : ''}</span></button>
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
    if (from && store.classes[from]) c.heroes = store.classes[from].heroes.filter(h => !h.guest).map(h => Object.assign({}, h, { id: uid(), team: -1 }, freshProgress()));
    store.classes[code] = c; store.deleted = store.deleted.filter(x => x !== code);
    store.current = code; atHome = false; selId = null; save(); render();
    if (c.heroes.length) closeModal(); else openRoster();
  }

  /* ----- roster ----- */
  const regulars = c => c.heroes.filter(h => !h.guest).length, guests = c => c.heroes.filter(h => h.guest).length;
  function openRoster() {
    const c = cur(); if (!c) return openClasses();
    const rows = c.heroes.map(h => `<div class="lrow"><div class="mini">${figureHTML(h)}</div>
      <div class="grow"><b>${esc(h.name)}</b> ${h.guest ? '<span class="gtag">Guest · today only</span>' : ''} <span class="dim">Lv ${h.level} ${esc(clsOf(h).name)}</span></div>
      <button class="btn sm" data-act="pickClass" data-id="${h.id}">Job</button>
      <button class="btn sm" data-act="editHero" data-id="${h.id}">Edit</button>
      <button class="btn sm danger" data-act="delHero" data-id="${h.id}">Remove</button></div>`).join('') || '<p class="dim">No students yet.</p>';
    const fullR = regulars(c) >= MAX_REGULAR || c.heroes.length >= MAX_HEROES, fullG = guests(c) >= MAX_GUESTS || c.heroes.length >= MAX_HEROES;
    modal(`<h2>Roster for ${esc(c.code)} <span class="dim">${regulars(c)} of ${MAX_REGULAR} students · ${guests(c)} of ${MAX_GUESTS} guests</span></h2>
      <div class="list">${rows}</div>
      <div class="row wrap"><button class="btn primary" data-act="addHero" ${fullR ? 'disabled' : ''}>Add a student</button>
        <button class="btn" data-act="bulkOpen" ${fullR ? 'disabled' : ''}>Add several names at once</button>
        <button class="btn" data-act="addGuest" ${fullG ? 'disabled' : ''} title="A visitor for this lesson. Guests leave the roster when the class ends.">Add a guest</button>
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
      if (regulars(c) >= MAX_REGULAR || c.heroes.length >= MAX_HEROES) break;
      const m = line.split(','), name = (m[0] || '').trim(); if (!name) continue;
      const g = (m[1] || '').trim().toLowerCase();
      c.heroes.push(newHero(name, g.startsWith('f') ? 'f' : g.startsWith('m') ? 'm' : pick(['m', 'f']))); added++;
    }
    return added;
  }

  /* ----- hero editor ----- */
  let ed = null;
  function openEditor(id, guest) {
    const c = cur(); if (!c) return;
    if (id) { const h = heroById(id); if (!h) return; ed = { id, hair0: h.hair, name: h.name, gender: h.gender, hair: h.hair, hairColor: h.hairColor, eye: h.eye, skin: h.skin, height: String(Math.round(heightOf(h) * 100)), cls: h.cls, guest: !!h.guest }; }
    else { const n = newHero('', 'f'); ed = { id: null, name: '', gender: n.gender, hair: n.hair, hairColor: n.hairColor, eye: n.eye, skin: n.skin, height: '100', cls: null, guest: !!guest }; }
    drawEditor(true);
  }
  function drawEditor(focus) {
    const sw = (list, key, field) => list.map(x => `<button class="sw ${ed[field] === x[0] ? 'on' : ''}" style="background:${x[1]}" title="${x[0]}" data-act="edSet" data-f="${field}" data-v="${x[0]}"></button>`).join('');
    const seg = (list, field) => list.map(x => `<button class="btn sm ${ed[field] === x[0] ? 'on' : ''}" data-act="edSet" data-f="${field}" data-v="${x[0]}">${x[1]}</button>`).join('');
    modal(`<h2>${ed.id ? 'Edit ' + (ed.guest ? 'guest' : 'student') : ed.guest ? 'New guest (today only)' : 'New student'}</h2>
      <div class="edgrid"><div class="edprev" id="edPrev" style="--hp:${Number(ed.height) / 100}"><div class="edstage">${figureHTML(Object.assign({ id: ed.id || 'new' }, ed))}</div><div class="edface">${figureHTML(Object.assign({ id: ed.id || 'new' }, ed))}</div></div>
      <div class="edform">
        <label>Name<input id="edName" class="in" maxlength="24" value="${esc(ed.name)}" placeholder="Student name" autocomplete="off"></label>
        <div class="fl"><span>Body</span><div class="row tight">${seg([['f', 'Female'], ['m', 'Male']], 'gender')}</div></div>
        <div class="fl"><span>Hairstyle</span><div class="row tight wrap" id="edHair">${seg(hairList(ed.gender, ed.cls, ed.hair0), 'hair')}</div></div>
        <div class="fl"><span>Height</span><div class="row tight" id="edHeight">${seg(HEIGHTS, 'height')}</div></div>
        <div class="fl"><span>Hair color</span><div class="row tight wrap">${sw(A.HAIR_COLORS, 0, 'hairColor')}</div></div>
        <div class="fl" ${store.paint ? 'hidden' : ''}><span>Eyes</span><div class="row tight wrap">${sw(A.EYE_COLORS, 0, 'eye')}</div></div>
        <div class="fl"><span>Skin</span><div class="row tight wrap">${sw(A.SKINS, 0, 'skin')}</div></div>
      </div></div>
      <div class="row end"><button class="btn" data-act="edRandom">🎲 Randomize</button><span class="grow"></span>
        <button class="btn" data-act="roster">Cancel</button><button class="btn primary" data-act="edSave">${ed.id ? 'Save' : ed.guest ? 'Add guest' : 'Add student'}</button></div>`);
    const i = $('#edName'); i.addEventListener('input', () => { ed.name = i.value; });
    i.addEventListener('keydown', e => { if (e.key === 'Enter') saveEditor(); });
    if (focus && !ed.id) i.focus();
  }
  function saveEditor() {
    const c = cur(); if (!c || !ed) return;
    const name = ed.name.trim().slice(0, 24);
    if (!name) { toast('Type the student’s name.'); $('#edName').focus(); return; }
    let h = ed.id && heroById(ed.id);
    if (!h) {
      if (c.heroes.length >= MAX_HEROES) return toast('The class is full (' + MAX_HEROES + ').');
      if (ed.guest ? guests(c) >= MAX_GUESTS : regulars(c) >= MAX_REGULAR) return toast(ed.guest ? 'Only ' + MAX_GUESTS + ' guests at a time.' : 'Only ' + MAX_REGULAR + ' enrolled students. Add a visitor as a guest.');
      h = newHero(name, ed.gender); h.guest = !!ed.guest; c.heroes.push(h);
    }
    Object.assign(h, { name, gender: ed.gender, hair: ed.hair, hairColor: ed.hairColor, eye: ed.eye, skin: ed.skin, height: [95, 100, 105].includes(Number(ed.height)) ? Number(ed.height) : 100 });
    ed = null; save(); render(); openRoster();
  }

  /* ----- class (job) picker ----- */
  function openClassPicker(id) {
    const h = heroById(id); if (!h) return;
    const legacy = h.cls === 'mage';
    const cards = Object.keys(CLASSES).filter(k => !CLASSES[k].legacy).map(k => `<button class="jcard ${h.cls === k ? 'on' : ''}" data-act="setClass" data-id="${h.id}" data-k="${k}">
      <div class="jfig">${figureHTML(h, { cls: k })}</div><b>${CLASSES[k].name}</b><small>${CLASSES[k].desc}</small></button>`).join('');
    modal(`<h2>Choose a job for ${esc(h.name)}</h2>${legacy ? '<p class="note">' + esc(h.name) + ' is a Mage from before the three mage paths. White, Dark or Red Mage is a free choice: level, stats, gold and gear all stay.</p>' : ''}<div class="jgrid">${cards}</div>
      <div class="row end"><button class="btn" data-act="close">Cancel</button></div>`, 'wide');
  }

  /* ----- the free one-time choice for a Mage from an older save. Nothing is changed until the teacher clicks a path. ----- */
  const MAGE_PATHS = ['wmage', 'dmage', 'rmage'];
  function openMagePath(id) {
    const h = heroById(id); if (!h || h.cls !== 'mage') return;
    const cards = MAGE_PATHS.map(k => `<button class="jcard" data-act="setMagePath" data-id="${h.id}" data-k="${k}">
      <div class="jfig">${figureHTML(h, { cls: k })}</div><b>${CLASSES[k].name}</b><small>${CLASSES[k].desc}</small></button>`).join('');
    modal(`<h2>Choose a mage path for ${esc(h.name)}</h2>
      <p class="note">The Mage job is now three paths. This choice is free and resets nothing: level ${h.level}, stats, gold and gear all stay. ${esc(h.name)} stays a Mage until you choose.</p>
      <div class="jgrid three">${cards}</div>
      <div class="row end"><button class="btn" data-act="close">Decide later</button></div>`, 'wide');
  }

  /* ----- standings ----- */
  function standingsHTML(c) {
    const list = standings(c); let rank = 0, last = null;
    return '<div class="list">' + (list.map((h, i) => {
      if (h.score !== last) { rank = i + 1; last = h.score; }
      const medal = h.score <= 0 ? '–' : rank <= 3 ? ['🥇', '🥈', '🥉'][rank - 1] : rank;
      return `<div class="lrow"><div class="rank">${medal}</div><div class="mini">${figureHTML(h)}</div>
        <div class="grow"><b>${esc(h.name)}</b> <span class="dim">Lv ${h.level} ${esc(clsOf(h).name)} · ${h.gold} gold</span></div>
        <div class="pts"><b class="${h.score < 0 ? 'neg' : ''}">${fmtScore(h.score)}</b> today</div></div>`;
    }).join('') || '<p class="dim">No students yet.</p>') + '</div>';
  }
  function openStandings() {
    const c = cur(); if (!c) return openClasses();
    modal(`<h2>Standings · ${esc(c.code)} <span class="dim">day ${c.session}</span></h2>${standingsHTML(c)}
      <div class="row end"><button class="btn" data-act="close">Close</button></div>`);
  }
  function openEndSession() {
    const c = cur(); if (!c) return openClasses();
    const reset = c.settings.cadence > 0 && c.session >= c.settings.cadence;
    const left = c.heroes.filter(h => toSpend(h) > 0);
    const spend = left.length ? `<p class="warn"><b>Last chance to spend.</b> ${left.length === 1 ? 'One student still has' : left.length + ' students still have'} points to spend, and unspent points are lost when the class ends: ${left.map(h => esc(h.name) + ' (' + toSpend(h) + ')').join(', ')}.</p>` : '';
    const what = reset
      ? '<p class="warn">This is the last lesson before a reset. Ending it resets: <b>' + RESETS[c.settings.resetMode][0] + '</b>. ' + RESETS[c.settings.resetMode][1] + ' Change this in Settings.</p>'
      : '<p>Scores start again at 0 next lesson. Levels, jobs, items and gold are kept.</p>';
    confirmCb = () => { const sum = endSession(); if (sum) showDaySummary(sum); };
    modal(`<h2>End class ${esc(c.code)} for today?</h2><div class="body">${spend}${what}${standingsHTML(c)}</div>
      <div class="row end"><button class="btn" data-act="close">${left.length ? 'Go back and spend' : 'Cancel'}</button>
      <button class="btn ${reset ? 'danger' : 'primary'}" data-act="confirmOk">${reset ? 'End class, save and reset' : 'End class and save'}</button></div>`, 'narrow');
  }
  /* Shown on the big screen: final scores and compliments only. Warnings and strikes are in the teacher's review. */
  function showDaySummary(sum) {
    const rows = sum.rows.map(r => `<div class="lrow ${r.comp ? 'praise' : ''}"><div class="grow"><b>${esc(r.name)}</b>${r.guest ? ' <span class="gtag">Guest</span>' : ''} <span class="dim">Lv ${r.level}</span></div>
      ${r.comp ? `<span class="gold" title="Compliments">${'★'.repeat(r.comp)}</span>` : ''}<div class="pts"><b class="${r.score < 0 ? 'neg' : ''}">${fmtScore(r.score)}</b></div></div>`).join('');
    modal(`<h2>✔ Class ${esc(sum.code)} saved</h2>
      <p>Day ${sum.session} is closed. ${db ? 'Saved to the cloud and on this PC.' : 'Saved on this PC.'}</p>
      ${sum.reset ? '<p class="warn">Reset done: ' + RESETS[sum.reset][0] + '. Next lesson is day 1.</p>' : '<p class="dim">Next lesson is day ' + sum.next + '.</p>'}
      <div class="list">${rows}</div>
      <div class="row end"><button class="btn" data-act="review" title="Final scores with warnings and strikes. Open this away from the big screen.">Teacher review</button><span class="grow"></span>
        <button class="btn" data-act="close">Stay in this class</button><button class="btn primary" data-act="home">Back to class list</button></div>`);
    for (const r of sum.rows) if (r.comp) fx(() => showCompliment(r.look, r.comp, r.comp));
  }
  /* For the teacher only: final scores of past lessons, with what they mean. Nothing here acts by itself. */
  function openReview() {
    const c = cur(); if (!c) return openClasses();
    const days = c.history.filter(d => Array.isArray(d.rows)).slice(-12).reverse();
    const note = r => (r.comp ? r.comp + ' compliment' + (r.comp > 1 ? 's' : '') : r.flag === 'strike' ? 'Strike (−10 or lower)' : r.flag === 'warning' ? 'Warning (−5 to −9)' : '');
    const body = days.map(d => `<h3>Day ${d.session} · ${new Date(d.t).toLocaleDateString()}</h3><div class="list rv">${d.rows.map(r =>
      `<div class="lrow"><div class="grow"><b>${esc(r.name)}</b>${r.guest ? ' <span class="gtag">Guest</span>' : ''}</div><span class="${r.flag ? 'flag ' + r.flag : 'gold'}">${note(r)}</span><div class="pts"><b class="${r.score < 0 ? 'neg' : ''}">${fmtScore(Number(r.score) || 0)}</b></div></div>`).join('')}</div>`).join('')
      || '<p class="dim">No finished lessons yet.</p>';
    modal(`<h2>Teacher review · ${esc(c.code)}</h2>
      <p class="dim">For you, not for the big screen. Final score 10 or 11 = 1 compliment, 12 to 14 = 2, 15 or more = 3. −5 to −9 = warning, −10 or lower = strike. You decide what happens; the game does nothing by itself.</p>
      <div class="rvbody">${body}</div><div class="row end"><button class="btn primary" data-act="close">Close</button></div>`);
  }
  /* ----- places: the older activities live behind three doors ----- */
  const PLACES = {
    town: ['The Ninth Kingdom', [['roster', '🏛 Guild', 'Roster, guests and jobs'], ['innRest', '🛏 Inn', 'Everyone rests: heals all injuries'], ['shop', '🛒 Shop', 'Buy and sell simple equipment with gold'], ['townmap', '🗺 Town Map', 'Walk around town. Click the guard at the gate to hear the talk of the day']]],
    map: ['World Map', [['raid', '🐉 Dragon’s Lair', 'Battle the Dragon: a trivia fight for teams'], ['dungeon', '🏰 Old Dungeon', 'A five-room run for the end of class'], ['wheel', '🎡 Wheel of Destiny', 'Picks names for teams or turns. Never changes points'], ['timer', '⏳ Imperial Timer', 'A countdown for the class. Never changes points or game time']]],
    arena: ['Arena', [['board', '🏯 Castle Board', 'Teams place castles: five in a row wins'], ['quiz', '📋 Question Board', 'Ask from an imported Jeopardy game']]]
  };
  function openPlace(k) {
    const p = PLACES[k]; if (!p || !cur()) return;
    if (k === 'town' && window.TownExt && window.TownExt.openMap) return window.TownExt.openMap();      // 2026-12-23 James: Town and World Map open their map picture straight away; the places are name plates on it
    if (k === 'map' && window.TownExt && window.TownExt.openWorld) return window.TownExt.openWorld();
    modal(`<h2>${p[0]}</h2><div class="places">${p[1].map(x => `<button class="place" ${x[0] ? `data-act="${x[0]}"` : 'disabled'}><b>${x[1]}</b><span>${x[2]}</span></button>`).join('')}</div>
      <div class="row end"><button class="btn" data-act="close">Close</button></div>`, 'narrow');
  }

  /* ----- the shop: quick buy, equip and sell. Optional; the teacher can close it in Settings. -----
     One item per slot, as before. Buying puts the item on and trades the old one in at half price.
     The shop sells Common and Uncommon gear only; Rare and better comes from monsters and the item search. */
  const SHOP_PRICE = [60, 150, 400, 900, 2000];           // GUESS: gold value by rarity; selling gives half
  const SEASON_WORD = { Spring: 'Blossom', Summer: 'Sunlit', Autumn: 'Harvest', Winter: 'Frost' };
  const priceOf = (it, c) => Math.round(SHOP_PRICE[it.r] * (it.slot === 'charm' ? 1.2 : 1) * (it.deal ? 0.85 : 1) * GOLD_RATE[lessonInfo(c).season] / 50 / 5) * 5;
  const sellValue = (it, c) => Math.round(priceOf({ slot: it.slot, r: it.r }, c) / 2 / 5) * 5;
  function shopStock(c) {
    const info = lessonInfo(c), day = c.session + (c.history ? c.history.length : 0), slots = Object.keys(SLOTS), out = [];
    slots.forEach((slot, i) => {                           // basic stock: always there
      out.push({ slot, r: 0, name: 'Simple ' + SLOTS[slot].bases[i % SLOTS[slot].bases.length] });
      out.push({ slot, r: 1, name: 'Polished ' + SLOTS[slot].bases[(i + 1) % SLOTS[slot].bases.length] });
    });
    for (let k = 0; k < 2; k++) {                           // seasonal stock: two offers that change every lesson
      const slot = slots[(day + k) % slots.length], bases = SLOTS[slot].bases;
      out.push({ slot, r: 1, deal: true, name: SEASON_WORD[info.season] + ' ' + bases[(day * 2 + k * 3) % bases.length] });
    }
    // the rest of the basic range, so every job finds gear that suits it. Added after the first eight so their order never changes.
    slots.forEach(slot => SLOTS[slot].bases.forEach(base => [['Simple', 0], ['Polished', 1]].forEach(([w, r]) => { const name = w + ' ' + base; if (!out.some(it => it.name === name)) out.push({ slot, r, name }); })));
    return out;
  }
  function buyItem(h, k) {
    const c = cur(); if (!c || !c.settings.shop) return false;
    const it = shopStock(c)[k]; if (!it) return false;
    const old = h.items[it.slot], cost = priceOf(it, c) - (old ? sellValue(old, c) : 0);
    if (old && (old.r > it.r || (old.r === it.r && old.name === it.name))) return false;   // never swap better gear away by accident
    if (h.gold < cost) return false;
    pushUndo(h); h.gold -= cost; h.items[it.slot] = { slot: it.slot, r: it.r, name: it.name };
    save(); render(); floater(h.id, SLOTS[it.slot].icon + ' ' + it.name, 'gold'); return true;
  }
  function sellItem(h, slot) {
    const c = cur(); const it = c && h.items[slot]; if (!it || !c.settings.shop) return false;
    const v = sellValue(it, c); pushUndo(h); h.gold += v; delete h.items[slot];
    save(); render(); floater(h.id, '+' + v + ' gold', 'gold'); return true;
  }
  function giftGold(h, n) { pushUndo(h); h.gold = Math.max(0, h.gold + n); save(); render(); return true; }
  /* Which jobs a kind of gear suits. This only filters the shop list: anyone may still buy and wear anything. */
  const SUITS = { Blade: ['knight', 'crusader', 'rogue', 'rmage'], Wand: ['mage', 'wmage', 'dmage', 'rmage', 'priest'], Bow: ['ranger'], Gauntlets: ['monk'], Spear: ['knight', 'crusader'], Tome: ['mage', 'wmage', 'dmage', 'priest', 'bard'],
    Cloak: ['ranger', 'rogue', 'mage', 'dmage'], Mail: ['knight', 'crusader'], Robe: ['mage', 'wmage', 'dmage', 'rmage', 'priest'], Vest: ['monk', 'bard', 'rogue', 'ranger'] };
  const suits = (it, job) => { if (!job || job === 'all') return true; const s = SUITS[it.name.split(' ').pop()]; return !s || s.includes(job); };
  const SHOP_CATS = [['clothes', 'Clothes'], ['weapon', 'Weapons'], ['armor', 'Armor'], ['charm', 'Accessories'], ['items', 'Potions & Items'], ['misc', 'Misc']];
  /* Ten curios nobody can afford. They are for looking at: no buying, no gold taken, no effect. */
  const CURIOS = [["His Majesty’s Spare Eyebrow", 25000], ["The Knight’s Self-Polishing Boots", 40000], ["The Bard’s Last Encore", 60000], ["The Wizard’s Weather Vane", 90000], ['A Key to the Tenth Gate', 125000],
    ["The First Crusader’s Cape", 200000], ["The Dragon’s Written Apology", 350000], ['The Crown of Nine Bells', 500000], ['A Deed to the Sky Tower', 750000], ["Emperor James’s Gift", 999999]];
  let shopView = { id: null, job: 'all', cat: 'weapon' };
  function openShop(id) {
    const c = cur(); if (!c) return;
    if (!c.settings.shop) { modal(`<h2>Shop</h2><p class="dim">The shop is closed. You can open it in Settings.</p><div class="row end"><button class="btn primary" data-act="close">Close</button></div>`, 'narrow'); return; }
    const h = heroById(id) || heroById(selId) || c.heroes[0]; if (!h) return;
    if (selId !== h.id) { selId = h.id; dockMode = null; render(); }
    if (shopView.id !== h.id) shopView = { id: h.id, job: h.cls && !CLASSES[h.cls].legacy ? h.cls : 'all', cat: shopView.cat };   // a new student: start from gear that suits their job
    const who = c.heroes.map(x => `<button class="shopwho ${x.id === h.id ? 'on' : ''}" data-act="shop" data-id="${x.id}" title="${esc(x.name)}"><span class="mini">${figureHTML(x)}</span><small>${esc(x.name)}</small></button>`).join('');
    const row = (it, k) => {
      const old = h.items[it.slot], cost = priceOf(it, c) - (old ? sellValue(old, c) : 0), worse = old && old.r > it.r, same = old && old.r === it.r && old.name === it.name;
      const why = same ? 'Has it' : worse ? 'Has better' : h.gold < cost ? 'Needs ' + cost + ' gold' : '';
      return `<div class="lrow shoprow ${it.deal ? 'deal' : ''}">${itemIcon(iconKey(it))}<span class="rtag" style="--rc:${RARITY[it.r].color}">${SLOTS[it.slot].icon} ${esc(it.name)}</span>
        <span class="dim grow">${SLOTS[it.slot].eff(it.r)}${it.deal ? ' · this lesson only' : ''}</span>
        <button class="btn sm ${why ? '' : 'primary'}" data-act="buy" data-id="${h.id}" data-k="${k}" ${why ? 'disabled' : ''} title="${old && !why ? 'Trades in ' + esc(old.name) : ''}">${why || 'Buy · ' + cost + ' gold'}</button></div>`;
    };
    const stock = shopStock(c), cat = shopView.cat;
    const jobs = `<div class="row tight wrap shopjobs"><span class="sj">Show gear for</span><button class="btn sm ${shopView.job === 'all' ? 'on' : ''}" data-act="shopJob" data-id="${h.id}" data-v="all">All jobs</button>${Object.keys(CLASSES).filter(k => !CLASSES[k].legacy).map(k => `<button class="btn sm ${shopView.job === k ? 'on' : ''}" data-act="shopJob" data-id="${h.id}" data-v="${k}">${CLASSES[k].name}</button>`).join('')}</div>`;
    const cats = `<div class="row tight wrap shopcats">${SHOP_CATS.map(([k, n]) => `<button class="btn ${cat === k ? 'on' : ''}" data-act="shopCat" data-id="${h.id}" data-v="${k}">${n}</button>`).join('')}</div>`;
    const shown = stock.map((it, k) => [it, k]).filter(([it]) => it.slot === cat && suits(it, shopView.job)).sort((a, b) => (b[0].deal ? 1 : 0) - (a[0].deal ? 1 : 0) || a[0].r - b[0].r);
    const list = cat === 'misc' ? CURIOS.map(([n, p]) => `<div class="lrow shoprow curio"><span class="grow"><b>${esc(n)}</b></span><span class="cprice">${p.toLocaleString('en-US')} gold</span><span class="locked" title="Locked">🔒 Locked</span></div>`).join('') + '<p class="dim" style="font-size:14px;margin:2px 0 0">Curios from across the Nine Kingdoms. For looking only: nothing here can be bought.</p>'
      : cat === 'clothes' ? '<p class="dim">Outfits are not on sale yet. They arrive with the level looks in a later stage.</p>'
      : cat === 'items' ? (dusty() ? Object.keys(MASKS).map(k => { const m = MASKS[k], why = h.mask === k ? 'Wearing it' : h.mask === 'kf' ? 'Has better' : h.gold < m.price ? 'Needs ' + m.price + ' gold' : '';
          return `<div class="lrow shoprow deal">${itemIcon('mask_' + k)}<span class="rtag" style="--rc:#7fb6e6">😷 ${m.name}</span><span class="dim grow">Air dust day: health ${Math.round(m.k * 100)} / 100 instead of ${Math.round(NO_MASK * 100)}</span><button class="btn sm ${why ? '' : 'primary'}" data-act="buyMask" data-id="${h.id}" data-v="${k}" ${why ? 'disabled' : ''}>${why || 'Buy · ' + m.price + ' gold'}</button></div>`; }).join('') + '<p class="dim" style="font-size:14px;margin:2px 0 0">Masks are sold on air dust days. A mask is kept and is worn whenever the air is dusty.</p>'
          : '<p class="dim">Masks are sold here on air dust days. The air is clean today.' + (MASKS[h.mask] ? ' ' + esc(h.name) + ' owns a ' + MASKS[h.mask].name + '.' : '') + '</p>')
      : shown.length ? shown.map(([it, k]) => row(it, k)).join('') : `<p class="dim">Nothing in this group is made for a ${esc(CLASSES[shopView.job] ? CLASSES[shopView.job].name : 'student')}. "All jobs" shows everything; anyone can wear anything.</p>`;
    const mine = Object.keys(SLOTS).map(sl => { const it = h.items[sl];
      return it ? `<div class="lrow shoprow">${itemIcon(iconKey(it))}<span class="rtag" style="--rc:${RARITY[it.r].color}">${SLOTS[sl].icon} ${esc(it.name)}</span><span class="dim grow">${RARITY[it.r].name} · ${SLOTS[sl].eff(it.r)}</span><button class="btn sm" data-act="sell" data-id="${h.id}" data-slot="${sl}">Sell · +${sellValue(it, c)} gold</button></div>`
        : `<div class="lrow shoprow"><span class="dim grow">${SLOTS[sl].icon} no ${SLOTS[sl].label.toLowerCase()}</span></div>`; }).join('')
      + (MASKS[h.mask] ? `<div class="lrow shoprow">${itemIcon('mask_' + h.mask)}<span class="rtag" style="--rc:#7fb6e6">😷 ${MASKS[h.mask].name}</span><span class="dim grow">Misc · for air dust days</span></div>` : '');
    modal(`<div class="shophead"><img class="merchant" src="art/npc-merchant.webp" alt="The merchant"><div><h2>Shop <span class="dim">${lessonInfo(c).season} prices</span></h2><p class="msay">“Welcome, ${esc(h.name)}. Take your time. Good gear is never in a hurry.”</p></div></div>
      <div class="shopwhos">${who}</div>
      <div class="row"><b style="font-size:22px">${esc(h.name)}</b><span class="s-chip coin"><b>${h.gold}</b> gold</span>
        <button class="btn" data-act="shopGold" data-id="${h.id}" data-v="50" title="Teacher: give 50 gold">+50 gold</button><button class="btn" data-act="shopGold" data-id="${h.id}" data-v="-50" title="Teacher: take 50 gold" ${h.gold > 0 ? '' : 'disabled'}>−50 gold</button><span class="grow"></span><span class="dim">Teacher gives or takes gold here</span></div>
      ${jobs}${cats}
      <div class="shopcols"><div><div class="list shoplist" id="shopList">${list}</div></div>
      <div><h3>${esc(h.name)} is wearing</h3><div class="list">${mine}</div>
      <p class="shopnote">The job buttons only shorten the list. Anyone can buy and wear anything.</p><p class="dim" style="font-size:14px">Buying puts the item on and trades the old one in. Rare and better items come from monsters, not the shop. Undo takes back the last change.</p></div></div>
      <div class="row end"><button class="btn primary" data-act="close">Done</button></div>`, 'wide shop');
  }
  /* ----- the selected student: equipment, and the "more" menu ----- */
  function openEquip(id) {
    const h = heroById(id); if (!h) return;
    const slots = Object.keys(SLOTS).map(s => {
      const it = h.items[s];
      return it ? `<div class="slot big" style="--rc:${RARITY[it.r].color}">${itemIcon(iconKey(it))}${SLOTS[s].icon} ${esc(it.name)} <small>${RARITY[it.r].name} · ${SLOTS[s].eff(it.r)}</small></div>`
        : `<div class="slot big none">${SLOTS[s].icon} no ${SLOTS[s].label.toLowerCase()}</div>`;
    }).join('');
    const mk = MASKS[h.mask];      // 2026-12-23 James: the mask is not drawn on the face; it shows here, in a fourth section
    const misc = mk ? `<div class="slot big misc" style="--rc:#7fb6e6">${itemIcon('mask_' + h.mask)}😷 ${mk.name} <small>Misc · air dust days: health ${Math.round(mk.k * 100)} / 100${dusty() ? ' · in use today' : ''}</small></div>` : `<div class="slot big none misc">😷 no misc item</div>`;
    const need = needXp(h.level);
    modal(`<h2>${esc(h.name)} <span class="dim">Lv. ${h.level} ${esc(clsOf(h).name)}</span></h2>
      <p class="lvnote">Next level: finish one Special Training (5 points).</p>
      <div class="row tight wrap">${STATS.map(s => statChip(s[1], h[s[0]], s[2])).join('')}${statChip('Health', maxHp(h), 'Health in fights')}${statChip('Power', Math.round(power(h)), 'Damage each round')}</div>
      <h3>Equipment</h3><div class="eslots">${slots}${misc}</div>
      <div class="row end"><button class="btn" data-act="findItem" data-id="${h.id}" ${toSpend(h) >= 1 ? '' : 'disabled'} title="Spend 1 point to look for an item. Better items are equipped by themselves.">Look for an item · 1 point</button>
        <button class="btn" data-act="shop" data-id="${h.id}">Shop</button><span class="grow"></span><button class="btn primary" data-act="close">Close</button></div>`, 'narrow');
  }
  function openHeroMore(id) {
    const h = heroById(id); if (!h) return;
    modal(`<h2>${esc(h.name)}</h2><div class="places">
        <button class="place" data-act="pickClass" data-id="${h.id}"><b>${h.cls ? 'Change job' : 'Choose a job'}</b><span>Now: ${esc(clsOf(h).name)}</span></button>
        <button class="place" data-act="editHero" data-id="${h.id}"><b>Edit name and look</b><span>Hair, eyes, skin</span></button>
        <button class="place" data-act="healHero" data-id="${h.id}" ${h.hurt ? '' : 'disabled'}><b>Heal</b><span>${h.hurt ? 'Clears the injury now' : 'Not injured'}</span></button></div>
      <div class="row end"><button class="btn" data-act="close">Close</button></div>`, 'narrow');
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
      <p class="dim">Scores and points to spend start again at 0 every lesson. The reset below is the bigger one.</p>
      <div class="fl"><span>Bigger reset</span><div class="row tight wrap">${opt('cadence', 1, 'Every lesson')}${opt('cadence', 2, 'Every 2 lessons')}${opt('cadence', 3, 'Every 3 lessons')}${opt('cadence', 0, 'Only when I choose')}</div></div>
      <div class="fl"><span>A reset clears</span><div class="row tight wrap">${Object.keys(RESETS).map(k => opt('resetMode', k, RESETS[k][0])).join('')}</div></div>
      <div class="fl"><span>Dragon difficulty</span><div class="row tight wrap">${opt('difficulty', 0.75, 'Easy')}${opt('difficulty', 1, 'Normal')}${opt('difficulty', 1.3, 'Hard')}</div></div>
      <div class="fl"><span>Shop</span><div class="row tight wrap"><button class="btn sm ${s.shop ? 'on' : ''}" data-act="setOpt" data-f="shop" data-v="1">Open</button><button class="btn sm ${s.shop ? '' : 'on'}" data-act="setOpt" data-f="shop" data-v="0">Closed</button></div></div>
      ${window.Sky ? window.Sky.rows(c) : ''}
      ${window.Sfx ? window.Sfx.rows() : ''}
      <div class="fl"><span>Effects</span><div class="row tight wrap"><button class="btn sm ${store.lowFx ? '' : 'on'}" data-act="setFx" data-v="0">Full</button><button class="btn sm ${store.lowFx ? 'on' : ''}" data-act="setFx" data-v="1">Simple, low motion (slow PC)</button></div></div>
      <div class="fl"><span>Character art</span><div class="row tight wrap"><button class="btn sm ${store.paint ? 'on' : ''}" data-act="setPaint" data-v="1">Painted</button><button class="btn sm ${store.paint ? '' : 'on'}" data-act="setPaint" data-v="0">Drawn (older)</button></div></div>
      <div class="row wrap"><button class="btn" data-act="roster">Roster and guests</button><button class="btn" data-act="review" title="Final scores of past lessons, for the teacher">Teacher review</button></div>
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
      <div class="chero"><div class="halo"></div>${figureHTML(h)}</div><div class="csub">Measuring for 5 seconds…</div></div>`;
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
    const text = JSON.stringify({ app: 'starfall-homeroom', v: 2, class: c }, null, 1);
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
        if (mode === 'roster') { const f = newClass(code); f.heroes = parsed.heroes.filter(h => !h.guest).map(h => Object.assign(h, freshProgress())); store.classes[code] = f; }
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

  /* ================= clicks ================= */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-act]'); if (!t) return;
    const act = t.dataset.act, id = t.dataset.id, c = cur();
    const h = id ? heroById(id) : null;
    switch (act) {
      case 'veil': if (e.target === t && !$('.modal.locked')) closeModal(); break;
      case 'close': closeModal(); break;
      case 'xleave': { const b = $('#modalRoot .modal [data-act=raidLeave], #modalRoot .modal [data-act=dunLeave]'); if (b) b.click(); break; }
      case 'confirmOk': { const cb = confirmCb; confirmCb = null; if (cb) cb(); break; }
      case 'select': selId = selId === id ? null : id; dockMode = null; render(); break;
      case 'deselect': selId = null; dockMode = null; render(); break;
      case 'plus': e.stopPropagation(); if (h) { if (selId !== id) dockMode = null; selId = id; changeScore(h, 1); } break;
      case 'minus': e.stopPropagation(); if (h) { if (selId !== id) dockMode = null; selId = id; changeScore(h, -1); } break;
      case 'undoLast': undoLast(); break;
      case 'trainOpen': if (h) { dockMode = t.dataset.k === 'special' ? 'special' : 'train'; renderDock(); } break;
      case 'trainCancel': dockMode = null; renderDock(); break;
      case 'trainGo': if (h) { const sp = dockMode === 'special'; dockMode = null; if (!train(h, t.dataset.k, sp)) renderDock(); } break;
      case 'exchange': if (h) exchange(h); break;
      case 'equip': openEquip(id); break;
      case 'findItem': if (h && findItem(h)) closeModal(); break;
      case 'heroMore': openHeroMore(id); break;
      case 'magePath': openMagePath(id); break;
      case 'setMagePath': if (h && h.cls === 'mage' && MAGE_PATHS.includes(t.dataset.k)) { pushUndo(h); h.cls = t.dataset.k; h.magePath = true; save(); render(); closeModal(); floater(h.id, CLASSES[h.cls].name + '!', 'gold'); } break;
      case 'healHero': if (h && heal(h)) { save(); render(); closeModal(); floater(h.id, 'Healed', 'blue'); } break;
      case 'innRest': if (c) { let n = 0; c.heroes.forEach(x => { if (heal(x)) n++; }); save(); render(); closeModal(); toast(n ? n + ' healed at the inn.' : 'Everyone is already in good shape.'); } break;
      case 'place': openPlace(t.dataset.k); break;
      case 'shop': openShop(id); break;
      case 'buy': if (h && buyItem(h, Number(t.dataset.k))) openShop(id); break;
      case 'shopJob': if (h && (t.dataset.v === 'all' || (CLASSES[t.dataset.v] && !CLASSES[t.dataset.v].legacy))) { shopView.job = t.dataset.v; openShop(id); } break;
      case 'shopCat': if (h && SHOP_CATS.some(x => x[0] === t.dataset.v)) { shopView.cat = t.dataset.v; openShop(id); } break;
      case 'sell': if (h && sellItem(h, t.dataset.slot)) openShop(id); break;
      case 'buyMask': if (h && buyMask(h, t.dataset.v)) openShop(id); break;
      case 'shopGold': if (h && giftGold(h, Number(t.dataset.v))) openShop(id); break;
      case 'review': openReview(); break;
      case 'addGuest': openEditor(null, true); break;
      case 'setPaint': store.paint = t.dataset.v === '1'; saveLocal(); render(); openSettings(); break;
      case 'classes': openClasses(); break;
      case 'createClass': createClass(); break;
      case 'switchClass': store.current = t.dataset.code; atHome = false; selId = null; dockMode = null; saveLocal(); render(); closeModal(); break;
      case 'home': atHome = true; pickClass = false; selId = null; closeModal(); render(); break;
      case 'showClasses': pickClass = true; render(); break;
      case 'classBtn': if (cur()) { atHome = true; pickClass = true; selId = null; render(); } else if (Object.keys(store.classes).length && !pickClass) { pickClass = true; render(); } else openClasses(); break;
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
        const d = newClass('DEMO'), jobs = ['knight', 'mage', 'ranger', 'priest', 'monk', 'rogue', 'bard', 'crusader'];
        DEMO_NAMES.forEach((n, i) => { const x = newHero(n, i % 2 ? 'm' : 'f'); x.cls = jobs[i]; d.heroes.push(x); });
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
      case 'edSet': ed[t.dataset.f] = t.dataset.v; if (t.dataset.f === 'gender' && !hairList(ed.gender, ed.cls, ed.hair0).some(x => x[0] === ed.hair)) { const l = hairList(ed.gender, ed.cls, ed.hair0); ed.hair = (l.find(x => x[0] === (ed.gender === 'f' ? 'bobcut' : 'messy')) || l[0])[0]; } drawEditor(false); break;
      case 'edRandom': { const n = newHero('x', ed.gender); Object.assign(ed, { hair: n.hair, hairColor: n.hairColor, eye: n.eye, skin: n.skin }); drawEditor(false); break; }
      case 'edSave': saveEditor(); break;
      case 'pickClass': openClassPicker(id); break;
      case 'setClass': if (h) { pushUndo(h); h.cls = t.dataset.k; save(); render(); closeModal(); floater(h.id, CLASSES[h.cls].name + '!', 'gold'); } break;
      case 'standings': openStandings(); break;
      case 'endSession': openEndSession(); break;
      case 'settings': openSettings(); break;
      case 'setOpt': if (c) { c.settings[t.dataset.f] = t.dataset.f === 'resetMode' ? (RESETS[t.dataset.v] ? t.dataset.v : 'points') : t.dataset.f === 'shop' ? t.dataset.v === '1' : Number(t.dataset.v); if (c.settings.cadence && c.session > c.settings.cadence) c.session = c.settings.cadence; save(); render(); openSettings(); } break;
      case 'setFx': store.lowFx = t.dataset.v === '1'; saveLocal(); render(); openSettings(); break;
      case 'speedTest': speedTest(); break;
      case 'exportOpen': openExport(); break;
      case 'expCopy': { const ta = $('#expTxt'); ta.select(); (navigator.clipboard ? navigator.clipboard.writeText(ta.value) : Promise.reject()).then(() => toast('Copied.'), () => toast('Press Ctrl+C to copy the selected text.')); break; }
      case 'expFile': if (downloads) downloads.save({ filename: 'starfall-' + c.code + '.json', data: $('#expTxt').value }).then(() => toast('Saved.'), err => { if (!err || err.code !== 'declined') toast('Could not save the file. Use Copy instead.'); }); break;
      case 'importOpen': openImport(); break;
      case 'impMode': t.parentNode.querySelectorAll('.btn').forEach(b => b.classList.toggle('on', b === t)); break;
      case 'impGo': doImport(); break;
      default: if (window.GameExt) window.GameExt.act(act, t, e); break;
      case 'fullscreen': { const d = document.documentElement; try { (document.fullscreenElement ? document.exitFullscreen() : d.requestFullscreen()).catch(() => toast('Full screen is not available here. Try F11.')); } catch (err) { toast('Full screen is not available here. Try F11.'); } break; }
    }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('.modal.locked') && !$('#fx .ov')) { if ($('#modalRoot .modal')) closeModal(); else if (selId) { selId = null; dockMode = null; render(); } } });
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

  window.Game = { $, esc, rnd, pick, clamp, cur, heroById, save, render, modal, closeModal, toast, sparkles, power, maxHp, clsOf, addXp, rollRarity, effect, toSpend, figureHTML,
    RARITY, SLOTS, PREFIX, CLASSES, DRAGONS, TEAMS, teamOf, WPN, ARM, CHM, lowFx: () => !!store.lowFx };
  window.__game = { health, dusty, buyMask, MASKS, maxHp, shopStock, buyItem, sellItem, priceOf, sellValue, store: () => store, cur, endSession, doReset, changeScore, train, exchange, findItem, heal, undoLast, toSpend, lessonInfo, normalizeClass, heroById, LESSON_MS };   // for testing
})();
