/* H9 Tower: classes, roster, points, building, saves. Drawing lives in sim.js. */
(function () {
  'use strict';
  const V = window.TowerView, S = window.Snd || { play() { }, crowd() { }, set() { } }, PREVIEW = !!window.H9_PREVIEW, LS_KEY = PREVIEW ? 'h9tower.preview.v1' : 'h9tower.v1', MAX_STUDENTS = 14;   // the preview never reads or writes the real class saves
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const uid = () => Math.random().toString(36).slice(2, 10);
  const int = (v, d, a, b) => { v = Math.round(Number(v)); return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
  const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const colorOf = s => V.COLORS[s.color % V.COLORS.length];
  const E = V.econ, money = n => (n < 0 ? '−$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
  const signed = n => (n < 0 ? '−' + -n : String(n));
  const per = n => '$' + (n % 1 ? n.toFixed(2) : n);
  const face = m => (m === null || m === undefined ? '' : m >= 0.66 ? '😀 Happy' : m >= 0.5 ? '🙂 Pleased' : m >= 0.35 ? '😐 So-so' : '😠 Unhappy');
  const repWord = v => (v >= 80 ? 'Loved' : v >= 62 ? 'Liked' : v >= 45 ? 'Mixed' : v >= 30 ? 'Poor' : 'Bad');
  /* Business rewards. They belong to the game, are paid once per lesson at the first time today's score reaches them, and can be tuned here. GUESS: the amounts */
  const BONUS = { 5: 100, 10: 200, 15: 300, 20: 500 }, STYLE_COST = 200;
  const isMs = n => n === 5 || n === 10 || n === 15 || (n >= 20 && n % 5 === 0);
  /* Classroom results, from the final score of a lesson only (James 2026-12-22). They are suggestions: Mr. James decides. */
  const complimentsFor = n => (n >= 15 ? 3 : n >= 12 ? 2 : n >= 10 ? 1 : 0), reviewFor = n => (n <= -10 ? 'strike' : n <= -5 ? 'warning' : '');
  const RESETS = {
    points: ['Totals only', 'The all-lessons point totals go back to 0. Today’s scores, money and the tower stay.'],
    tower: ['New tower', 'Scores, money, star rating and every room are cleared. Names and past lessons stay.']
  };
  const PRAISE = ['What a wonderful place!', 'Best room in the whole tower!', 'I am telling all my friends!', 'Five stars, no question!', 'This is first-class work!'];

  const store = { h9: 1, classes: {}, deleted: [], lowFx: false, sound: true, vol: 0.6, current: null };
  const dirty = new Set(), known = {};                             // known: the version of each class this window last saw on disk
  let saveErr = '', notice = '', myStamp = null, savedAt = 0;
  let TAB = uid(); try { TAB = sessionStorage.getItem('h9tower.tab') || TAB; sessionStorage.setItem('h9tower.tab', TAB); } catch (e) { /* private window */ }
  let atHome = true, selId = null, placing = null;
  const cur = () => (atHome ? null : store.classes[store.current] || null);
  const stu = id => { const c = cur(); return c && c.students.find(s => s.id === id); };

  /* ================= data ================= */
  const freshB = () => ({ neon: 0, gold: 0, landmark: 0, crown: 0, stars: 0, vips: 0 });
  function newStudent(name, color) { return { id: uid(), name: String(name).trim().slice(0, 20), color, points: 0, money: 0, owed: 0, earned: 0, today: 0, t0: 0, compl: 0, guest: false, away: false, insp: 0, b: freshB() }; }
  function newClass(code) { return { code, updatedAt: 0, session: 1, sinceReset: 0, day: 0, visitors: 0, people: 0, builtToday: 0, vipQ: [], log: [], history: [], daysNow: 0, seen: 0, run: null, lastRun: null, syncAt: 0, team: 0, infra: 0, season: 0, sinceSeason: 0, settings: { cadence: 0, resetMode: 'points', dayLen: 75, wx: 'auto', sea: 'auto', buzz: 1, fix: 0, events: 1 }, nextEv: [], lastEv: [], bestNet: 0, invested: 0, students: [], rooms: [] }; }
  const list = v => (Array.isArray(v) ? v : []), sid16 = v => String(v || '').slice(0, 16);
  /* Reads any class ever saved (Highrise Homeroom or H9 Tower) and returns a clean one. info.dropped counts rooms that could not be read. */
  function normalizeClass(c, info) {
    if (!c || typeof c !== 'object') return null;
    const code = cleanCode(c.code); if (!code) return null;
    const out = newClass(code), s = c.settings || {};
    out.updatedAt = Number(c.updatedAt) || 0; out.session = int(c.session, 1, 1, 9999); out.sinceReset = int(c.sinceReset, 0, 0, 99); out.day = int(c.day, 0, 0, 99999); out.season = int(c.season, 0, 0, 3); out.stars = int(c.stars, 0, 0, 5); out.inspect = !!c.inspect; out.inspected = !!c.inspected; out.sinceSeason = int(c.sinceSeason, 0, 0, 9); out.visitors = int(c.visitors, 0, 0, 1e9); out.people = int(c.people, 0, 0, 1e9); out.builtToday = int(c.builtToday, 0, 0, 9999); out.lastRun = c.lastRun ? sid16(c.lastRun) : null; out.syncAt = Number(c.syncAt) || 0;
    out.settings = { cadence: int(s.cadence, 0, 0, 3), resetMode: RESETS[s.resetMode] ? s.resetMode : 'points', dayLen: [60, 75, 90].includes(Number(s.dayLen)) ? Number(s.dayLen) : 75, wx: E.WEATHER[s.wx] ? s.wx : 'auto', sea: [0, 1, 2, 3].includes(s.sea) ? s.sea : 'auto', buzz: int(s.buzz, 1, 0, 1), fix: int(s.fix, 0, 0, 1), events: int(s.events, 1, 0, 1) }; const evs = v => list(v).map(String).filter(k => E.EVENTS[k] || k === 'quiet').slice(0, 2); out.nextEv = evs(c.nextEv).filter(k => !(E.EVENTS[k] || {}).old); out.lastEv = evs(c.lastEv); out.bestNet = int(c.bestNet, 0, 0, 1e9); out.invested = int(c.invested, 0, 0, 9999); out.call = !!c.call; out.daysNow = int(c.daysNow, 0, 0, 999); out.seen = int(c.seen, 0, 0, 9999);
    out.infra = int(c.infra, 0, 0, TEAM.length);
    const ids = {};
    for (const h of (Array.isArray(c.students) ? c.students : []).slice(0, MAX_STUDENTS)) {
      if (!h || !String(h.name || '').trim()) continue;
      const n = newStudent(h.name, int(h.color, out.students.length, 0, 99)), b = h.b || {};
      n.id = String(h.id || n.id).slice(0, 16); if (ids[n.id]) n.id = uid(); ids[n.id] = 1;
      n.points = int(h.points, 0, -9999, 9999); n.money = h.money === undefined ? int(h.credits, 0, 0, 999) * 100 : int(h.money, 0, -1e7, 1e9); n.earned = int(h.earned, 0, -1e9, 1e9); n.today = int(h.today, 0, -99, 99); n.t0 = Array.isArray(c.log) ? int(h.t0, 0, -99, 99) : n.today; n.owed = int(h.owed, 0, 0, 1e7); n.guest = !!h.guest; n.away = !!h.away; n.insp = int(h.insp, 0, 0, 9999); n.compl = int(h.compl === undefined ? b.vips : h.compl, 0, 0, 9999);
      for (const k in n.b) n.b[k] = int(b[k], 0, 0, 99);
      out.students.push(n);
    }
    const used = {}, all = list(c.rooms).length, rids = {}, starts = {}; for (const r of list(c.rooms)) if (r) starts[r.floor + ':' + r.slot] = 1;
    for (const r of (Array.isArray(c.rooms) ? c.rooms : []).slice(0, 600)) {
      if (!r || !V.ALL[r.type] || !ids[r.owner]) continue;
      const f = int(r.floor, 0, 1, 200), sl = int(r.slot, -1, 0, V.SLOTS - 1); if (!f || sl < 0 || used[f + ':' + sl]) continue; const two = V.ALL[r.type].w === 2 && !r.narrow && sl % 4 !== 3 && !starts[f + ':' + (sl + 1)]; used[f + ':' + sl] = 1; if (two) used[f + ':' + (sl + 1)] = 1;
      let rid = sid16(r.id || uid()); if (rids[rid]) rid = uid(); rids[rid] = 1;
      out.rooms.push({ id: rid, narrow: V.ALL[r.type].w === 2 && !two ? true : undefined, style: E.styleOf(r) ? r.style : undefined, res: E.HOMES.includes(r.type) ? int(r.res, 2, 0, 20) : undefined, owner: r.owner, type: r.type, level: int(r.level, 1, 1, 5), chg: Array.isArray(r.chg) ? [int(r.chg[0], 0, -1e6, 1e6), String(r.chg[1] || '').slice(0, 12)] : undefined, prev: r.prev && typeof r.prev === 'object' ? { inc: Number(r.prev.inc) || 0, lv: int(r.prev.lv, 1, 1, 5), mn: int(r.prev.mn, 0, 0, 2), se: int(r.prev.se, 0, 0, 3), cd: int(r.prev.cd, 100, 0, 100), rep: int(r.prev.rep, 60, 0, 100), ppl: Number(r.prev.ppl) || 0 } : undefined, minors: int(r.minors, 0, 0, 2), rec: int(r.rec, 0, 0, 3), plaque: int(r.plaque, 0, 0, 99), born: int(r.born, -1, -1, 99999), floor: f, slot: sl, visits: int(r.visits, 0, 0, 1e9), spent: int(r.spent, V.ALL[r.type].cost, 0, 1e7), last: int(r.last, 0, -1e7, 1e7), lastV: int(r.lastV, 0, 0, 1e6), rep: int(r.rep, 60, 0, 100), cond: int(r.cond, 100, 0, 100), loyal: int(r.loyal, 0, 0, 9999), guests: int(r.guests, 0, 0, 99), proof: r.proof ? true : undefined, away: int(r.away, 0, 0, 9999), nm: E.NAMES[r.nm] ? r.nm : undefined, offer: (Array.isArray(r.offer) ? r.offer : []).filter(k => E.NAMES[k]).slice(0, 3), fb: (Array.isArray(r.fb) ? r.fb : []).slice(0, 3).map(t => String(t).slice(0, 12)), fbSeason: int(r.fbSeason, 0, 0, 3) });
    }
    /* a class from before the shared building starts with the points its students already have */
    out.team = c.team === undefined ? out.students.reduce((a, s) => a + Math.max(0, s.points - Math.max(0, s.today)), 0) : int(c.team, 0, 0, 1e6);
    if (info) info.dropped = all - out.rooms.length;
    const room = id => out.rooms.find(r => r.id === id);
    const q = Array.isArray(c.vipQ) ? c.vipQ : c.vipDue ? [{ sid: c.vipDue, ms: [10] }] : [];           // older saves could remember one student only
    for (const e of q) { const sid = sid16(e && e.sid); if (ids[sid] && !out.vipQ.some(x => x.sid === sid)) out.vipQ.push({ sid, ms: list(e.ms).map(Number).filter(n => n > 0).slice(0, 20) }); }
    out.log = list(c.log).filter(e => e && ids[sid16(e.sid)] && ['pt', 'buy', 'sell'].includes(e.k)).slice(-1500).map(e => Object.assign({}, e, { id: sid16(e.id || uid()) }));
    out.history = list(c.history).filter(h => h && Array.isArray(h.rows)).slice(-60).map(h => ({ session: int(h.session, 1, 1, 9999), at: Number(h.at) || 0, rows: h.rows.slice(0, MAX_STUDENTS).map(x => ({ name: String(x.name || '').slice(0, 20), today: int(x.today, 0, -99, 99) })) }));
    const u = c.run; if (u && u.id && Number(u.day) === out.day) out.run = { id: sid16(u.id), tab: sid16(u.tab), at: Number(u.at) || 0, day: out.day, seed: int(u.seed, 1, 1, 4294967295), season: int(u.season, 0, 0, 3), wx: list(u.wx).filter(x => Array.isArray(x) && E.WEATHER[x[1]]).slice(0, WXMAX).map(x => [int(x[0], 0, 0, 1e6), x[1], int(x[2], int(u.season, 0, 0, 3), 0, 3)]), vip: !!u.vip, inspect: !!u.inspect, infra: int(u.infra, 0, 0, TEAM.length), ev: list(u.ev).filter(e => e && E.EVENTS[e.k]).slice(0, 2).map(e => ({ k: e.k, h: Math.max(6, Math.min(22, Number(e.h) || 12)) })), buzz: Math.max(0.1, Math.min(1, Number(u.buzz) || 1)), gold: list(u.gold).map(sid16).filter(room), vipPlan: list(u.vipPlan).map(sid16).filter(room), promised: list(u.promised).filter(x => x && ids[x.sid] && room(x.rid)).map(x => ({ sid: x.sid, rid: x.rid, ms: list(x.ms).map(Number) })) };
    return out;
  }
  /* ---------- saving in this browser ---------- */
  const STAMP = LS_KEY + '.stamp', RESTORE = LS_KEY + '.restore', DAMAGED = LS_KEY + '.damaged', BEFORE = LS_KEY + '.before-h9-tower';
  function readRestore() { try { return list(JSON.parse(localStorage.getItem(RESTORE) || '[]')).filter(x => x && x.code && x.json); } catch (e) { return []; } }
  /* A restore point is a full copy of one class. The newest 4 of each class are kept. If the browser is short of space the oldest go first. */
  function restorePoint(c, why) {
    if (!c) return null;
    const p = { id: uid(), at: Date.now(), code: c.code, why, json: JSON.stringify(c) }, n = {}; let l = [p].concat(readRestore()).filter(x => (n[x.code] = (n[x.code] || 0) + 1) <= 4).slice(0, 32);
    while (l.length) { try { localStorage.setItem(RESTORE, JSON.stringify(l)); return p; } catch (e) { l.pop(); } }
    return null;
  }
  function restoreGo(id) {
    const p = readRestore().find(x => x.id === id); let c = null; try { c = p && normalizeClass(JSON.parse(p.json)); } catch (e) { /* damaged copy */ }
    if (!c) { toast('That copy could not be read.'); return false; }
    const now = store.classes[c.code]; if (now) restorePoint(now, 'Before going back'); c.syncAt = now ? now.syncAt : c.syncAt;
    store.classes[c.code] = c; store.deleted = store.deleted.filter(x => x !== c.code); store.current = c.code; atHome = false; selId = null; save(c); return true;
  }
  function readDisk() { const raw = localStorage.getItem(LS_KEY); return raw ? JSON.parse(raw) : null; }
  function loadLocal() {
    let s = null, raw = null;
    try { raw = localStorage.getItem(LS_KEY); myStamp = localStorage.getItem(STAMP); } catch (e) { saveErr = 'This browser is blocking storage, so nothing can be saved here.'; return; }
    if (!raw) return;
    try { s = JSON.parse(raw); if (!s || typeof s !== 'object') throw new Error('bad'); } catch (e) {                 // damaged save: keep it aside and rebuild from the restore points
      try { localStorage.setItem(DAMAGED, raw); } catch (x) { /* no room */ }
      for (const p of readRestore()) if (!store.classes[p.code]) { try { const c = normalizeClass(JSON.parse(p.json)); if (c) store.classes[c.code] = c; } catch (x) { /* skip */ } }
      const n = Object.keys(store.classes).length; notice = 'The save file in this browser was damaged. ' + (n ? 'I brought back ' + n + ' class' + (n === 1 ? '' : 'es') + ' from the newest restore points. Please check them.' : 'There was no restore point to use. Import a backup file if you have one.');
      return;
    }
    /* first start after Highrise Homeroom: keep one untouched copy of the old save file beside the new one */
    try { if (!s.h9 && !localStorage.getItem(BEFORE)) localStorage.setItem(BEFORE, raw); } catch (e) { /* no room */ }
    for (const k in (s.classes || {})) { const c = normalizeClass(s.classes[k]); if (c) { store.classes[c.code] = c; known[c.code] = c.updatedAt; } }
    store.deleted = list(s.deleted).map(cleanCode).filter(Boolean);
    store.lowFx = !!s.lowFx; store.sound = s.sound !== false; store.vol = [0.3, 0.6, 1].includes(s.vol) ? s.vol : 0.6;
    store.current = store.classes[s.current] ? s.current : (Object.keys(store.classes)[0] || null);
  }
  /* Another window or tab may have saved since this one looked. Its classes are taken over, never overwritten by an old copy. */
  function mergeDisk() {
    let stamp = null; try { stamp = localStorage.getItem(STAMP); } catch (e) { return false; }
    if (!stamp || stamp === myStamp) return false;
    let d = null; try { d = readDisk(); } catch (e) { return false; } if (!d) return false;
    let changed = false; myStamp = stamp;
    for (const k in (d.classes || {})) {
      const v = Number(d.classes[k].updatedAt) || 0, l = store.classes[k];
      if (l && v === known[k]) continue;
      if (!l && store.deleted.includes(k)) continue;
      if (V.running() && cur() && cur().code === k) continue;       // settled when the day ends
      const c = normalizeClass(d.classes[k]); if (!c) continue;
      if (l && l.updatedAt !== known[k] && l.updatedAt !== v) { restorePoint(l, 'This window, before the other window’s version'); setTimeout(() => toast(k + ' was changed in another window, so that version is used. Your last click here was not counted.'), 0); }
      store.classes[k] = c; known[k] = v; dirty.delete(k); changed = true;
    }
    for (const k of list(d.deleted)) if (store.classes[k] && !(d.classes || {})[k]) { delete store.classes[k]; if (store.current === k) { store.current = null; atHome = true; } changed = true; }
    return changed;
  }
  function saveLocal() {
    const merged = mergeDisk();
    for (let tries = 0; ; tries++) {
      try {
        localStorage.setItem(LS_KEY, JSON.stringify(store)); myStamp = TAB + ':' + uid(); localStorage.setItem(STAMP, myStamp);
        for (const k in store.classes) known[k] = store.classes[k].updatedAt; saveErr = ''; savedAt = Date.now(); break;
      } catch (e) {
        const l = readRestore(); if (tries < 40 && l.length) { l.pop(); try { localStorage.setItem(RESTORE, JSON.stringify(l)); } catch (x) { try { localStorage.removeItem(RESTORE); } catch (y) { /* blocked */ } } continue; }
        saveErr = 'This browser could not save (' + (e && e.name === 'QuotaExceededError' ? 'its storage is full' : 'storage is blocked') + ').'; break;
      }
    }
    setCloud();
    return merged;
  }
  function save(c) { c = c || cur(); if (c) { c.updatedAt = Math.max(Date.now(), (c.updatedAt || 0) + 1); dirty.add(c.code); } const merged = saveLocal(); scheduleCloud(); if (merged) render(); }
  function lookAgain() { if (mergeDisk() && !V.running()) { closeModal(); render(); if (!cur()) openClasses(); } }

  /* ================= rules ================= */
  const ownedLandmarks = (c, s) => c.rooms.filter(r => r.owner === s.id && V.LANDMARKS[r.type] && V.ALL[r.type].rare !== 2).length;
  const landmarkTokens = (c, s) => Math.max(0, s.b.landmark - ownedLandmarks(c, s));
  /* Habit 9 Academy, the second rarest place (James 2026-12-22). GUESS: it needs both a landmark from 15 points in one lesson and all 5 tower stars, and a tower has only one */
  /* Mr. James's Office, the rarest place (James 2026-12-22). GUESS: 20 points in one lesson plus all 5 tower stars. It uses the crown from 20 points, so the landmark from 15 points is still free to choose */
  const isOffice = t => V.ALL[t].rare === 2, officeTokens = (c, s) => Math.max(0, s.b.crown - c.rooms.filter(r => r.owner === s.id && isOffice(r.type)).length), tokensFor = (c, s, type) => (isOffice(type) ? officeTokens : landmarkTokens)(c, s);
  const whose = (name, type, room) => (isOffice(type) ? room + ' (' + name + ')' : name + '’s ' + room);      // never “Emi’s Mr. James’s Office”
  const rareIn = (c, type) => c.rooms.find(r => r.type === type), rareLock = (c, type) => (!V.ALL[type].rare ? '' : rareIn(c, type) ? 'one in each tower' : (c.stars || 0) < 5 ? 'needs ★★★★★ tower' : '');
  /* Tower stars (James 2026-12-20). The class works together: 3 points for every student who is here. One student can bring up to 5, so nobody
     who is quiet, away or a guest can block the class. The teacher can also call Mr. James at any time.
     GUESS: 3 points each, at most 5 from one student, up to 6 rooms inspected, 2 of 3 must be good, one inspection per lesson */
  const STAR_GOAL = 3, STAR_MAX = 5, STAR_ROOMS = 6, STAR_PASS = 2 / 3;
  const here = c => c.students.filter(s => !s.guest && !s.away);
  const goalOf = c => { const l = here(c); return { need: l.length * STAR_GOAL, have: l.reduce((a, s) => a + Math.max(0, Math.min(STAR_MAX, s.today)), 0) }; };
  const goalMet = c => { const g = goalOf(c); return g.need > 0 && g.have >= g.need; };
  const unlocksAt = n => Object.keys(V.STARROOMS).filter(t => V.STARROOMS[t].star === n).map(t => V.STARROOMS[t].name);
  /* ---------- the shared building ----------
     Every student's best score of each lesson is added to one class total that is never reset with the scores. At six totals the building itself improves,
     free for everybody. The totals are written for a class of 12 and scaled to the real class size, so 4 students need a third of the points.
     An improvement is safe as soon as a day has been played with it. GUESS: a normal class is 12 */
  const TEAM_REF = 12, TEAM = [
    { at: 20, icon: '🛎️', name: 'Grand lobby', what: 'Chandeliers, flowers and a front-desk team. People wait more patiently, and cleaners help: rooms wear 15% slower.' },
    { at: 40, icon: '🛗', name: 'Extra lift', what: 'One more lift for everybody. Shorter queues at lunch and in the evening.' },
    { at: 60, icon: '↗️', name: 'Glass escalators', what: 'A glass tube on the left side joins the lobby and floors 1 to 3, with no waiting.' },
    { at: 80, icon: '🅿️', name: 'Parking garage', what: 'A level under the tower. About 5% more visitors, and they arrive by car.' },
    { at: 100, icon: '🚀', name: 'Express lift', what: 'A fast glass lift on the right goes straight to the upper half. Wealthy guests come more often.' },
    { at: 120, icon: '🚇', name: 'Metro station', what: 'Trains bring waves of tourists, students and shoppers. About 7% more visitors again.' },
    { at: 140, icon: '🚁', name: 'Helicopter pad', what: 'A landing place on the roof. Mr. James arrives by helicopter, and even more wealthy guests come.' }];
  const teamSize = c => Math.max(1, c.students.filter(s => !s.guest).length), teamNeed = (c, i) => Math.max(1, Math.ceil(TEAM[i].at * teamSize(c) / TEAM_REF)), teamOf = c => (c.team || 0) + bestOf(c);
  const infraOf = c => { let n = 0; while (n < TEAM.length && teamOf(c) >= teamNeed(c, n)) n++; return Math.max(n, c.infra || 0); };
  const keepInfra = c => { c.infra = infraOf(c); };
  function checkTeam(c, was) { const n = infraOf(c); if (n <= was) return; const T = TEAM[n - 1]; S.play('compliment'); showVip(null, 0, 'You built it together with ' + teamOf(c) + ' class points: ' + T.what + ' It is free for everybody.', T.icon + ' ' + T.name.toUpperCase()); }
  function openTeam() {
    const c = cur(); if (!c) return; const t = teamOf(c), n = infraOf(c), sz = teamSize(c);
    modal(`<h2>Our building <span class="gold">${t} class point${t === 1 ? '' : 's'}</span></h2><p>Every point that a student earns in class also counts here. The building gets better for everyone and <b>nobody pays for it</b>. This total never goes back to zero after a lesson.</p>
      <div class="team">${TEAM.map((T, i) => { const need = teamNeed(c, i), from = i ? teamNeed(c, i - 1) : 0, done = i < n, now = i === n; return `<div class="tm ${done ? 'done' : now ? 'now' : ''}"><div class="ti">${T.icon}</div><div class="grow"><b>${T.name}</b> ${done ? '<span class="gold">✓ open</span>' : `<span class="dim">at ${need} points${now ? ', ' + Math.max(0, need - t) + ' to go' : ''}</span>`}<div class="dim">${T.what}</div>${now ? `<div class="meter"><div style="width:${Math.round(100 * Math.max(0, Math.min(1, (t - from) / Math.max(1, need - from))))}%"></div></div>` : ''}</div></div>`; }).join('')}</div>
      <p class="dim tip">The points needed depend on the size of the class. This class has ${sz} students. What is open stays open.</p>
      <div class="row end"><button class="btn primary" data-act="close">Close</button></div>`, 'wide');
  }
  function checkGoal(up) {
    const c = cur(); if (!c) return;
    if (up && !c.inspect && !c.inspected && (c.stars || 0) < 5 && goalMet(c)) { c.inspect = true; S.play('compliment'); showVip(null, 0, 'You reached the class goal of ' + goalOf(c).need + ' points together. Mr. James will inspect the tower on the next day. If he likes the rooms, the tower gains a star and new rooms to build!', 'CLASS GOAL REACHED'); }
    else if (!up && c.inspect && !c.call && !goalMet(c)) c.inspect = false;
  }
  function callInspection() { const c = cur(); if (!c || c.inspect || c.inspected || (c.stars || 0) >= 5 || !c.rooms.length) return false; c.inspect = c.call = true; save(); return true; }
  /* who gets inspected: promised visits first, then the students Mr. James has judged least often, then by chance */
  function inspectionPlan(c, best, first) { const plan = first.slice(), mix = best.map(x => ({ x, k: Math.random() })).sort((a, b) => (a.x.s.insp || 0) - (b.x.s.insp || 0) || a.k - b.k); for (const { x } of mix) if (plan.length < STAR_ROOMS && !plan.includes(x.r.id)) plan.push(x.r.id); return plan; }
  /* ---------- scores, pay and corrections ----------
     c.log is the lesson's record: every point (k:'pt', d:+1/-1), purchase (k:'buy') and removal (k:'sell'). It empties when the lesson ends.
     Pay follows the highest score reached today, so going down and up again never pays twice, and nothing is paid below zero. */
  function scoreOf(c, s) {
    let today = s.t0 || 0, peak = Math.max(0, today), pay = 0; const ms = [];
    for (const e of c.log) if (e.k === 'pt' && e.sid === s.id) { today += e.d; if (today > peak) { peak = today; pay += E.SAL + (BONUS[peak] || 0); if (isMs(peak)) ms.push(peak); } }
    return { today, peak, pay, ms };
  }
  function credit(s, n) { s.money += n; if (n > 0 && s.owed > 0) { const k = Math.min(s.owed, Math.max(0, s.money), n); s.owed -= k; s.money -= k; } }
  function promiseVip(c, s, m) { const q = c.vipQ.find(x => x.sid === s.id); if (q) q.ms.push(m); else c.vipQ.push({ sid: s.id, ms: [m] }); }
  function dropVip(c, s, m) { const q = c.vipQ.find(x => x.sid === s.id); if (!q) return; const i = q.ms.lastIndexOf(m); if (i >= 0) q.ms.splice(i, 1); if (!q.ms.length) c.vipQ = c.vipQ.filter(x => x !== q); }
  function grant(c, s, p) {
    const visit = V.bestRoom(s.id) ? 'Mr. James will visit ' + s.name + ' on the next day.' : 'Mr. James will visit as soon as ' + s.name + ' has a room.';
    if (p === 5) { s.b.neon++; toast(s.name + ' reached 5 today: ' + money(BONUS[5]) + ' bonus and a neon sign!'); }
    else if (p === 10) { s.b.gold++; promiseVip(c, s, 10); showVip(s, 0, visit + ' The best room becomes a gold room, with a ' + money(BONUS[10]) + ' bonus!', 'GOLD ROOM'); }
    else if (p === 15) { s.b.landmark++; showVip(s, 0, 'EXTREMELY RARE: a free landmark room and a ' + money(BONUS[15]) + ' bonus. Press Build to choose it.' + (rareLock(c, 'academy') ? '' : ' The tower has 5 stars, so even Habit 9 Academy is open!'), 'LANDMARK UNLOCKED'); }
    else if (p === 20) { s.b.crown++; promiseVip(c, s, 20); showVip(s, 0, 'ULTRA RARE: a crown on the roof and a ' + money(BONUS[20]) + ' bonus! ' + (rareLock(c, 'jamesoffice') ? '' : 'The rarest place of all is open: press Build for Mr. James’s Office. ') + visit, 'TOWER CROWN'); }
    else { s.b.stars++; toast(s.name + ' put a star on the roof!'); }
  }
  function revoke(c, s, p) { const k = p === 5 ? 'neon' : p === 10 ? 'gold' : p === 15 ? 'landmark' : p === 20 ? 'crown' : 'stars'; s.b[k] = Math.max(0, s.b[k] - 1); if (p === 10 || p === 20) dropVip(c, s, p); }
  function point(s, d) {
    const c = cur(), a = scoreOf(c, s); if (Math.abs(a.today + d) > 99) return;
    const was0 = infraOf(c); c.log.push({ id: uid(), at: Date.now(), k: 'pt', sid: s.id, d });
    const b = scoreOf(c, s), got = b.ms.filter(m => !a.ms.includes(m)), built = was0;
    s.today = b.today; s.points += d; credit(s, b.pay - a.pay);
    S.play(d < 0 ? 'undo' : got.some(m => m >= 10) ? 'compliment' : 'point');
    for (const m of got) grant(c, s, m);
    checkGoal(d > 0); checkTeam(c, built); save(); render();
  }
  const award = s => point(s, 1), unaward = s => point(s, -1);
  /* purchases of this lesson can be taken back in full until the next day is played */
  function canUndoBuy(c, e) {
    if (V.running() || e.day !== c.day || !c.students.some(s => s.id === e.sid)) return false;
    if (e.k === 'sell') { const s = c.students.find(x => x.id === e.sid); return s.money >= e.refund && (e.room.narrow ? !V.roomAt(c.rooms, e.room.floor, e.room.slot) : V.fits(c.rooms, e.room.type, e.room.floor, e.room.slot)) && (!V.LANDMARKS[e.room.type] || tokensFor(c, s, e.room.type) > 0) && !(V.ALL[e.room.type].rare && rareIn(c, e.room.type)); }
    const r = c.rooms.find(x => x.id === e.rid); return !!r && r.owner === e.sid && !c.log.slice(c.log.indexOf(e) + 1).some(x => x.k === 'buy' && x.rid === e.rid);
  }
  function undoBuy(c, e) {
    if (!canUndoBuy(c, e)) return false;
    const s = c.students.find(x => x.id === e.sid), r = c.rooms.find(x => x.id === e.rid);
    if (e.k === 'sell') { c.rooms.push(e.room); s.money -= e.refund; }
    else { if (e.what === 'build') c.rooms = c.rooms.filter(x => x !== r); else Object.assign(r, e.prev); if (e.what !== 'style' && e.what !== 'repair') c.builtToday = Math.max(0, c.builtToday - 1); credit(s, e.cost); }
    c.log = c.log.filter(x => x !== e); return true;
  }
  function planUndo(c, e) {
    const s = c.students.find(x => x.id === e.sid), a = scoreOf(c, s), keep = c.log; c.log = keep.filter(x => x !== e); const b = scoreOf(c, s); c.log = keep;
    const lost = a.ms.filter(m => !b.ms.includes(m)), got = b.ms.filter(m => !a.ms.includes(m)), pay = b.pay - a.pay, short = Math.max(0, -pay - Math.max(0, s.money));
    let lm = null; if (lost.includes(15) && landmarkTokens(c, s) < 1) lm = c.rooms.filter(r => r.owner === s.id && V.LANDMARKS[r.type] && !isOffice(r.type)).pop() || null;
    const office = lost.includes(20) && officeTokens(c, s) < 1 ? c.rooms.find(r => r.owner === s.id && isOffice(r.type)) || null : null, out = [lm, office].filter(Boolean);
    const buys = []; let sum = 0;                                    // the newest purchases that would cover the gap
    if (short) { const rest = c.log.filter(x => x.k === 'buy' && x.sid === s.id && x.cost > 0).reverse(), gone = []; for (const x of rest) { if (sum >= short) break; const later = c.log.slice(c.log.indexOf(x) + 1).filter(y => y.k === 'buy' && y.rid === x.rid && !gone.includes(y)); const r = c.rooms.find(q => q.id === x.rid); if (V.running() || x.day !== c.day || later.length || !r || r.owner !== s.id) continue; buys.push(x); gone.push(x); sum += x.cost; } }
    return { s, d: e.d, today: b.today, pay, lost, got, short, lm: out.length ? out : null, buys: sum >= short ? buys : [], sum };
  }
  /* how: 'buys' takes back purchases first; 'later' lets the rest come out of future income */
  function undoPoint(c, e, how) {
    if (!c.log.includes(e)) return false;
    let p = planUndo(c, e); if (p.lm && V.running()) { toast('Wait for the day to end, then correct this point.'); return false; }
    if (p.short && how === 'buys') { for (const x of p.buys) undoBuy(c, x); p = planUndo(c, e); }
    const s = p.s; c.log = c.log.filter(x => x !== e); s.today = p.today; s.points -= e.d;
    if (p.pay > 0) credit(s, p.pay); else if (p.pay < 0) { const t = Math.min(-p.pay, Math.max(0, s.money)); s.money -= t; s.owed += -p.pay - t; }
    if (p.lm) c.rooms = c.rooms.filter(r => !p.lm.includes(r));
    for (const m of p.lost) revoke(c, s, m); for (const m of p.got) grant(c, s, m);
    checkGoal(p.today >= p.today + e.d); save(); return true;
  }
  const lastUndo = c => { for (let i = c.log.length - 1; i >= 0; i--) if (c.log[i].k === 'pt' || canUndoBuy(c, c.log[i])) return c.log[i]; return null; };
  function entryText(c, e) {
    const s = c.students.find(x => x.id === e.sid), n = s ? s.name : '?', T = e.k === 'sell' ? V.ALL[e.room.type] : V.ALL[e.type];
    if (e.k === 'pt') return n + (e.d > 0 ? ' +1' : ' −1');
    if (e.k === 'sell') return n + ' removed ' + T.name;
    return n + ' ' + ({ build: 'built ', minor: 'updated ', major: 'upgraded ', style: e.type === 'shop' ? 'changed the goods at ' : 'changed cooking at ', proof: 'soundproofed ', repair: 'repaired ' }[e.what] || '') + T.name;
  }
  function undoEntry(e) {
    const c = cur(); if (!c || !e) return;
    if (e.k !== 'pt') { if (!undoBuy(c, e)) return toast('This can no longer be undone, because a day has been played or the room has changed.'); S.play('undo'); save(); render(); toast('Undone: ' + e.txt + '.'); return; }
    const p = planUndo(c, e), T = entryText(c, e);
    if (!p.short && !p.lm) { if (undoPoint(c, e)) { S.play('undo'); render(); toast('Undone: ' + T + '.'); } return; }
    const roomOf = x => { const r = c.rooms.find(q => q.id === x.rid); return entryText(c, x).replace(p.s.name + ' ', '') + (r ? ' on floor ' + r.floor : '') + ' (' + money(x.cost) + ')'; };
    modal(`<h2>Correct a point for ${esc(p.s.name)}</h2><p>Undoing this point takes back ${money(-p.pay)}.${p.short ? ' ' + esc(p.s.name) + ' has ' + money(p.s.money) + ', so ' + money(p.short) + ' is already spent.' : ''}</p>
      ${(p.lm || []).map(r => `<p class="warn">${isOffice(r.type) ? 'The rarest place, from 20 points' : 'The landmark from 15 points'} (${esc(V.ALL[r.type].name)}, floor ${r.floor}) is taken out too.</p>`).join('')}
      ${p.short && p.buys.length ? `<button class="choice" data-act="undoGo" data-eid="${e.id}" data-how="buys"><b>Take back the purchase too</b><span>Full refund: ${p.buys.map(roomOf).map(esc).join(', ')}.</span></button>` : ''}
      <button class="choice" data-act="undoGo" data-eid="${e.id}" data-how="later"><b>${p.short ? 'Keep the rooms, pay it back later' : 'Undo the point'}</b><span>${p.short ? money(p.short) + ' comes out of the next money ' + esc(p.s.name) + ' earns. It shows as “owes”.' : 'The score, pay and reward go back.'}</span></button>
      <p class="dim tip">If the point was fair and the score should only go down, cancel and press − instead. That keeps the money.</p>
      <div class="row end"><button class="btn" data-act="close">Cancel</button></div>`, 'narrow');
  }
  function openLog() {
    const c = cur(); if (!c) return;
    const rows = c.log.slice().reverse().slice(0, 80).map(e => { const ok = e.k === 'pt' || canUndoBuy(c, e); return `<div class="lrow"><span class="dim" style="width:52px">${new Date(e.at || 0).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}</span><div class="grow">${esc(entryText(c, e))}${e.k === 'buy' && e.cost ? ' <span class="dim">' + money(e.cost) + '</span>' : ''}</div><button class="btn sm" data-act="undoOne" data-eid="${e.id}" ${ok ? '' : 'disabled title="A day has been played since, or the room changed"'}>Undo</button></div>`; }).join('');
    modal(`<h2>This lesson so far</h2><p class="dim">Undo a click that was a mistake: its score, pay and reward all go back. Purchases can be undone until the next day is played.</p><div class="list">${rows || '<p class="dim">Nothing yet.</p>'}</div><div class="row end"><button class="btn primary" data-act="close">Close</button></div>`, 'narrow');
  }
  const logBuy = (c, r, what, cost, prev) => { const e = { id: uid(), at: Date.now(), k: 'buy', sid: r.owner, rid: r.id, type: r.type, what, cost, day: c.day, prev }; e.txt = entryText(c, e); c.log.push(e); };
  const prevOf = r => ({ proof: r.proof, level: r.level, minors: r.minors, spent: r.spent, style: r.style, cond: r.cond });
  function canPlace(f, sl, type) { const c = cur(); return !!c && f >= 1 && f <= V.placeTop() && V.fits(c.rooms, type || 'cafe', f, sl); }
  function build(s, type, floor, slot) {
    const c = cur(), T = V.ALL[type], lm = !!V.LANDMARKS[type];
    if (T && ((T.star && (c.stars || 0) < T.star) || rareLock(c, type))) return null;
    if (!T || !canPlace(floor, slot, type) || (lm ? tokensFor(c, s, type) < 1 : s.money < T.cost)) return null;
    const r = { id: uid(), owner: s.id, type, level: lm ? T.lv || 3 : 1, minors: 0, floor, slot, visits: 0, spent: lm ? 0 : T.cost, last: 0, lastV: 0, rep: 60, cond: 100, res: E.HOMES.includes(type) ? 2 : undefined, born: c.day, rec: 0, plaque: 0, fb: [], fbSeason: 0 };
    if (!lm) r.offer = Object.keys(E.NAMES).filter(k => !(k === 'quiet' && V.ALL[r.type].noise > 0)).sort(() => Math.random() - 0.5).slice(0, 3);            // three names to choose from, drawn once
    if (!lm) s.money -= T.cost;
    c.rooms.push(r); c.builtToday++; logBuy(c, r, 'build', lm ? 0 : T.cost); save(); return r;
  }
  function upgrade(r, kind) {
    const s = stu(r.owner), c = cur(), prev = prevOf(r), had = s && s.money; if (!s || V.LANDMARKS[r.type]) return false;
    if (kind === 'minor') { const k = E.minorCost(r); if (r.minors >= 2 || s.money < k) return false; s.money -= k; r.spent += k; r.minors++; }
    else { const k = E.majorCost(r); if (r.level >= E.TOP || s.money < k) return false; s.money -= k; r.spent += k; r.level++; r.minors = 0; }
    c.builtToday++; logBuy(c, r, kind, had - s.money, prev); save(); return true;
  }
  function nameRoom(r, k) {
    if (!r || r.nm || !E.NAMES[k] || !(r.offer || []).includes(k)) return false;
    r.nm = k; r.offer = []; const fx = E.NAMES[k][1]; if (fx.rep0) r.rep = Math.max(r.rep, fx.rep0); save(); return true;
  }
  function repair(r) {
    const s = stu(r.owner), k = E.repairCost(r); if (!s || E.condOf(r) >= 100 || s.money < k) return false;
    s.money -= k; logBuy(cur(), r, 'repair', k, prevOf(r)); r.cond = 100; save(); return true;
  }
  const worn = (c, sid) => c.rooms.filter(r => (!sid || r.owner === sid) && !V.LANDMARKS[r.type] && E.condOf(r) < 60).sort((a, b) => E.condOf(a) - E.condOf(b));
  /* one click for every worn room (of one student or of the class). Everybody pays for their own rooms, the worst rooms first */
  function repairWorn(sid) { const c = cur(), l = worn(c, sid); let n = 0; for (const r of l) if (repair(r)) n++; return { n, left: l.length - n }; }
  function soundproof(r) { const s = stu(r.owner); if (!s || r.proof || !V.ALL[r.type].noise || s.money < E.PROOF) return false; const prev = prevOf(r); s.money -= E.PROOF; r.spent += E.PROOF; r.proof = true; logBuy(cur(), r, 'proof', E.PROOF, prev); save(); return true; }
  /* What a shop sells works the same way. The first cooking style comes with the new chef. A later change means a new kitchen and menu, so it has a price. GUESS: $200 */
  const styleCost = r => (r.style ? STYLE_COST : 0);
  function setStyle(r, k) {
    const s = stu(r.owner), cost = styleCost(r); if (!s || !E.STYLED[r.type] || r.level < 2 || !E.STYLED[r.type][k] || r.style === k || s.money < cost) return false;
    const prev = prevOf(r); s.money -= cost; r.style = k; logBuy(cur(), r, 'style', cost, prev); save(); return true;
  }
  /* a landmark takes its unlock with it, so counts stay right for both owners */
  function transferRoom(c, r, to) {
    const a = c.students.find(s => s.id === r.owner); if (!to || !c.students.includes(to) || a === to) return false;
    if (V.LANDMARKS[r.type]) { const k = isOffice(r.type) ? 'crown' : 'landmark'; if (a) a.b[k] = Math.max(0, a.b[k] - 1); to.b[k]++; }
    r.owner = to.id; return true;
  }
  function openNames(r) {
    const s = stu(r.owner), T = V.ALL[r.type]; if (!r.offer || !r.offer.length || r.nm) return;
    modal(`<h2>Name ${s ? '<span style="color:' + colorOf(s) + '">' + esc(s.name) + '</span>’s ' : 'the '}${esc(T.name.toLowerCase())}</h2><p class="dim">Choose one of three names. Each name changes the room a little.</p>
      ${r.offer.map(k => `<button class="choice" data-act="nameGo" data-rid="${r.id}" data-k="${k}"><b>${esc(E.label({ type: r.type, style: r.style, nm: k }))}</b><span>${esc(E.NAMES[k][2])}</span></button>`).join('')}`, 'narrow');
  }
  function removeRoom(r) {
    const c = cur(), s = stu(r.owner);
    const refund = Math.round((r.spent || 0) / 2);                  // half the money comes back
    c.rooms = c.rooms.filter(x => x !== r); if (s) { credit(s, refund); c.log.push({ id: uid(), at: Date.now(), k: 'sell', sid: s.id, room: Object.assign({}, r), refund, day: c.day, txt: s.name + ' removed ' + V.ALL[r.type].name }); }
    save();
  }
  function doReset(c, mode) {
    for (const s of c.students) { if (mode !== 'tower') { s.points = s.today; continue; } Object.assign(s, { points: 0, today: 0, t0: 0, money: 0, owed: 0, earned: 0, b: freshB() }); }
    if (mode === 'tower') Object.assign(c, { rooms: [], team: 0, infra: 0, stars: 0, inspect: false, inspected: false, call: false, day: 0, visitors: 0, people: 0, builtToday: 0, daysNow: 0, seen: 0, vipQ: [], log: [], run: null, season: 0, sinceSeason: 0 });
    c.sinceReset = 0;
  }
  /* expected: the lesson number the teacher saw. A second click, or a click from an old dialog, ends nothing. */
  function endSession(expected) {
    const c = cur(); if (!c || V.running() || c.run || (expected !== undefined && c.session !== expected)) return null;
    const point = restorePoint(c, 'Before ending lesson ' + c.session);
    const sum = { code: c.code, session: c.session, back: point && point.id, rows: c.students.map(s => ({ name: s.name, color: colorOf(s), today: s.today, points: s.points })), built: c.builtToday, rooms: c.rooms.length, reset: null };
    c.history.push({ session: c.session, at: Date.now(), rows: sum.rows.map(r => ({ name: r.name, today: r.today })) }); if (c.history.length > 60) c.history.shift();
    keepInfra(c); c.team = teamOf(c);
    for (const s of c.students) { s.compl += complimentsFor(s.today); s.today = 0; s.t0 = 0; }
    c.session++; c.sinceReset++; c.builtToday = 0; c.daysNow = 0; c.seen = 0; c.log = []; c.inspect = false; c.inspected = false; c.call = false; for (const s of c.students) s.away = false;
    if (c.settings.cadence && c.sinceReset >= c.settings.cadence) { doReset(c, c.settings.resetMode); sum.reset = c.settings.resetMode; }
    save(); return sum;
  }
  const RES_IN = 45, RES_OUT = 35;                                  // reputation at which people move in or out of an apartment. GUESS
  const REC_MIN = 62, INVEST_MIN = 80, INVEST = 200;
  function applyDay(res, inspect, c, run) {
    c = c || cur(); if (!c) return null;
    const season = res.season !== undefined ? res.season : run ? run.season : c.season, per = {}, rows = []; let gross = 0, cost = 0, happy = 0, voted = 0; const day0 = c.day, sats = {}, homes = []; c.day++; c.daysNow++; c.seen = bestOf(c); c.visitors += res.total; c.people += res.people || 0;
    for (const r of c.rooms) {
      const n = res.visits[r.id] || 0, sales = Math.round(res.income[r.id] || 0), up = E.upkeepOf(r), net = sales - up; gross += sales; cost += up;
      r.loyal = (res.loyal && res.loyal[r.id]) || 0; r.guests = (res.night && res.night[r.id]) || 0; r.away = (res.full && res.full[r.id]) || 0;
      r.visits += n; r.last = net; r.lastV = n; r.cond = Math.max(0, E.condOf(r) - Math.round(E.wear(r, n) * (((run && run.infra) || 0) >= 1 ? 0.85 : 1)));
      if (n) { const sat = res.sat[r.id] === undefined ? 0.5 : res.sat[r.id]; happy += sat * n; voted += n; sats[r.id] = sat; r.rep = Math.round(0.5 * r.rep + 0.5 * sat * 100); r.fb = res.tags[r.id] || []; r.fbSeason = season; }
      if (E.HOMES.includes(r.type)) { const cap = E.seats(r), was = E.livingIn(r); r.res = r.rep >= RES_IN ? Math.min(cap, was + 2) : r.rep < RES_OUT ? Math.max(0, was - 1) : was; if (r.res !== was) homes.push([r, r.res - was]); }
      if (r.rec > 0) r.rec--; const was = r.prev ? r.prev.inc : 0;
      noteChange(r, sales, season, res.people || 0); per[r.owner] = (per[r.owner] || 0) + net; rows.push({ r, n, net, sales, was, sat: sats[r.id], isNew: r.born === day0 });
    }
    for (const s of c.students) { const v = per[s.id] || 0; credit(s, v); s.earned += v; }
    let vip = null;
    if (res.vip) {
      vip = res.vip.map(v => { const r = c.rooms.find(x => x.id === v.id); if (r) r.rep = Math.max(0, Math.min(100, r.rep + (v.ok ? 12 : -15))); return { r, ok: v.ok, q: v.q || 0, say: v.say || '', why: v.ok ? '' : v.why }; }).filter(v => v.r);   // GUESS: +12 / -15 reputation
      for (const p of (run && run.promised) || []) if (res.vip.some(v => v.id === p.rid)) for (const m of p.ms) dropVip(c, { id: p.sid }, m);        // a promise is only closed when he really came
    }
    /* what an excellent visit earns, always limited: one Recommendation a visit (15% more visitors for three days and a gold plaque), and at most one $200 investment a lesson. GUESS: every number */
    let rec = null; if (vip) { const b = vip.filter(v => v.ok && v.q >= REC_MIN && !(v.r.rec > 0) && !V.LANDMARKS[v.r.type]).sort((a, z) => z.q - a.q)[0]; if (b) { b.r.rec = 3; b.r.plaque = Math.min(99, (b.r.plaque || 0) + 1); rec = { r: b.r, q: b.q, plaque: b.r.plaque, level: b.r.level, rep: b.r.rep, cond: E.condOf(b.r), money: 0 }; const s = c.students.find(x => x.id === b.r.owner); if (b.q >= INVEST_MIN && c.invested !== c.session && s) { c.invested = c.session; credit(s, INVEST); rec.money = INVEST; } } }
    let insp = null;
    if (inspect && vip && vip.length) { const good = vip.filter(v => v.ok).length, pass = good / vip.length >= STAR_PASS - 1e-9; c.inspect = false; c.call = false; c.inspected = true; for (const s of c.students) if (vip.some(v => v.r.owner === s.id)) s.insp = (s.insp || 0) + 1; if (pass) c.stars = Math.min(5, (c.stars || 0) + 1); insp = { pass, good, total: vip.length, stars: c.stars || 0, unlocked: pass ? unlocksAt(c.stars) : [] }; }
    /* optional: worn rooms are repaired overnight when the owner can pay */
    let fixed = 0, fixCost = 0; if (c.settings.fix) for (const r of c.rooms) { const s = c.students.find(x => x.id === r.owner), k = E.repairCost(r); if (s && !V.LANDMARKS[r.type] && E.condOf(r) < 60 && s.money >= k) { s.money -= k; r.cond = 100; fixed++; fixCost += k; } }
    rows.sort((a, b) => b.net - a.net); const best = c.day > 1 && gross - cost > c.bestNet && c.bestNet > 0; c.bestNet = Math.max(c.bestNet, gross - cost); save(c);
    const why = !vip ? '' : inspect ? 'class' : run && run.promised && run.promised.length ? run.promised.map(p => (c.students.find(s => s.id === p.sid) || {}).name).filter(Boolean).join(', ') : 'chance';
    const buys = Object.values(res.buys || {}).reduce((a, n) => a + n, 0); return { wx: res.wx || null, best, homes, live: res.live || 0, visitWhy: why, rec, buys, ev: res.ev || [], review: res.review || null, awards: awardsOf(rows), tip: tipOf(rows, c), vip, insp, fixed, fixCost, need: goalOf(c).need, day: c.day, season, total: res.total, people: res.people || 0, gross, cost, net: gross - cost, sat: voted ? happy / voted : null, back: res.back || 0, loyal: Math.min(c.rooms.reduce((a, r) => a + (r.loyal || 0), 0), Math.round((res.people || 0) * 0.2)), kinds: res.kinds || {}, flow: (res.flow || []).map(f => [c.rooms.find(r => r.id === f[0]), c.rooms.find(r => r.id === f[1]), f[2]]).filter(f => f[0] && f[1] && f[2] >= 3), lost: res.lost || {}, away: rows.filter(x => x.r.away >= 4).sort((a, b) => b.r.away - a.r.away).map(x => [x.r, x.r.away])[0] || null, gaveUp: res.gaveUp || 0, used: res.used || {}, infra: infraOf(c), buzz: run ? run.buzz : 1, moved: [c.rooms.filter(r => r.chg && r.chg[0] > 0).sort((a, b) => b.chg[0] - a.chg[0])[0], c.rooms.filter(r => r.chg && r.chg[0] < 0).sort((a, b) => a.chg[0] - b.chg[0])[0]].filter(Boolean), top: rows.slice(0, 3), worst: rows.length > 4 ? rows[rows.length - 1] : null, per };
  }
  /* Six ways to be good at this, not only money. Each goes to the room that really has the best number, and to nobody when there is no good number. */
  function awardsOf(rows) {
    const l = rows.filter(x => !V.LANDMARKS[x.r.type]), top = (ok, val) => l.filter(ok).sort((a, b) => val(b) - val(a))[0], out = [], add = (icon, name, x, txt) => { if (x) out.push({ icon, name, rid: x.r.id, sid: x.r.owner, label: E.label(x.r), txt: txt(x) }); };
    if (l.length < 2) return out;
    add('💰', 'Highest profit', top(x => x.net > 0, x => x.net), x => money(x.net) + ' profit');
    add('😊', 'Happiest customers', top(x => x.n >= 8 && x.sat >= 0.55, x => x.sat), x => Math.round(x.sat * 100) + '% satisfied');
    add('📈', 'Most improved', top(x => x.was > 0 && x.sales - x.was >= 20 && x.r.chg && !['seasonUp', 'crowdUp'].includes(x.r.chg[1]), x => x.sales / x.was), x => 'sales up by ' + money(x.sales - x.was));
    add('👣', 'Most visitors', top(x => x.n >= 10, x => x.n), x => x.n + ' visits');
    add('💎', 'Best luxury business', top(x => x.r.level >= 4 && x.net > 0, x => x.net), x => 'level ' + x.r.level + ', ' + money(x.net) + ' profit');
    add('🌱', 'Best newcomer', top(x => x.isNew && x.net > 0, x => x.net), x => 'first day, ' + x.n + ' visits');
    return out;
  }
  /* one useful idea for the room that earned least, from what was really wrong */
  function tipOf(rows, c) {
    const l = rows.filter(x => !V.LANDMARKS[x.r.type]); if (l.length < 3) return null; const x = l[l.length - 1], r = x.r, M = E.meta(r, c.rooms), k = r.minors < 2 ? E.UPG[r.type].minor[r.minors] : ''; if (x.net > 0 && x.net > l[0].net * 0.4) return null;
    const txt = E.condOf(r) < 60 ? 'A repair for ' + money(E.repairCost(r)) + ' brings more visitors back.' : M.noisy ? 'The ' + M.noisy.toLowerCase() + ' next door is noisy. Soundproof walls would help.' : r.away >= 4 ? 'People found it full. ' + (r.level === 1 ? 'Level 2 adds more places.' : 'The next level adds more places.') : r.rep < 45 ? 'Customers were not happy yet. ' + (k ? k + ' for $100 is a good start.' : 'The next level makes them happier.') : k ? 'Try “' + k + '” for $100: ' + kindTxt(r) + '.' : r.level < 5 ? 'The next level would bring more people in.' : 'A better season will bring more people.';
    return { rid: r.id, sid: r.owner, label: E.label(r), txt };
  }
  /* Word of mouth. The first day of a lesson always gets a full crowd. For more days in the same lesson the crowd follows the new points
     earned since the last day: one new point per student is a full crowd again, none is 40%. Undone points do not count. Can be switched off in Settings. GUESS: the 40% */
  const BUZZ_LOW = 0.4;
  const bestOf = c => c.students.reduce((a, s) => a + scoreOf(c, s).peak, 0);
  function buzzOf(c) { if (!c.settings.buzz || !c.daysNow) return 1; const n = Math.max(1, here(c).length); return Math.min(1, BUZZ_LOW + (1 - BUZZ_LOW) * Math.max(0, bestOf(c) - c.seen) / n); }
  /* A day belongs to one class and one run id. It is counted once: a second finish, another class or a reload cannot count it again. */
  function settle(code, id, res) {
    let c = store.classes[code]; if (!c || !c.run || c.run.id !== id) return null;
    try { const d = readDisk(), k = d && d.classes && d.classes[code]; if (k && k.lastRun === id) { store.classes[code] = normalizeClass(k); known[code] = k.updatedAt; toast('This day was already counted in another window.'); return null; }
      if (k && k.run && k.run.id === id && k.updatedAt !== known[code]) { c = store.classes[code] = normalizeClass(k); known[code] = k.updatedAt; dirty.delete(code); } } catch (e) { /* storage off: this window decides */ }
    const run = c.run; c.run = null; c.lastRun = id; return applyDay(res, run.inspect, c, run);
  }
  function finishInterrupted(sure) {
    const c = cur(); if (!c || !c.run || V.running()) return false;
    if (!sure && c.run.tab !== TAB && Date.now() - c.run.at < 180000) { modal(`<h2>Day ${c.run.day + 1} is not finished</h2><p>It started a moment ago, maybe in another window. If that window is still open, let it finish there.</p><div class="row end"><button class="btn" data-act="goHome">Back to the class list</button><button class="btn primary" data-act="finishRun">Finish the day here</button></div>`, 'narrow'); return true; }
    const id = c.run.id, rep = settle(c.code, id, V.simulate(c.rooms, c.run)); render(); if (rep) { rep.late = true; showDayReport(rep); } return true;
  }
  /* ================= effects ================= */
  function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; const box = $('#toasts'); while (box.children.length >= 3) box.firstChild.remove(); box.appendChild(t); setTimeout(() => t.remove(), 3200); }
  function sparkles(n) { let h = ''; for (let i = 0; i < n; i++) h += `<span class="spark" style="left:${Math.random() * 100}%;top:${Math.random() * 100}%;animation-delay:${(Math.random() * 1.6).toFixed(2)}s">✦</span>`; return h; }
  function showVip(s, n, line, title) {
    const c = cur(), best = s && V.bestRoom(s.id), o = document.createElement('div');
    o.className = 'ov';
    const img = best ? `<img class="cprev" alt="" src="${V.preview(best.type, best.level, { owner: s.name, color: colorOf(s), gold: true, neon: s.b.neon > 0 })}">` : '';
    o.innerHTML = `<div class="rays"></div>${sparkles(store.lowFx ? 8 : 26)}<div class="compl"><div class="ctitle">${title || 'WELL DONE'}</div>
      <div class="cname" style="color:${s ? colorOf(s) : '#ffd35a'}">${s ? esc(s.name) : 'The whole class'}</div>${img}<div class="csub">${n ? '“' + pick(PRAISE) + '”<br>' : ''}${esc(line)}</div></div>`;
    $('#fx').appendChild(o);
    const kill = () => o.remove(); o.addEventListener('click', kill); setTimeout(kill, 9000);
    void c;
  }

  /* ================= season and weather =================
     Each is automatic (the date and the real weather in Seoul) or chosen by the teacher. The choice is saved with the class and stays until it is switched back (James 2026-12-23). */
  const WXMAX = 60, WX = window.H9Weather || { auto: () => ({ kind: 'normal' }), season: () => 0, refresh() { }, onChange() { } };
  const climateOf = c => { const a = WX.auto(); return { auto: a, wx: c.settings.wx === 'auto' ? a.kind : c.settings.wx, season: c.settings.sea === 'auto' ? WX.season() : c.settings.sea }; };
  function setClimate(f, v) {
    const c = cur(); if (!c) return; const was = c.settings[f]; if (f === 'wx') c.settings.wx = E.WEATHER[v] ? v : 'auto'; else c.settings.sea = v === 'auto' ? 'auto' : int(v, 0, 0, 3); if (c.settings[f] === was) return;
    const n = climateOf(c), now = V.weather();
    if (V.running() && filming) toast('This replay keeps the weather it had. Your choice counts from the next day on.');
    else if (V.running() && c.run && c.run.tab === TAB && (n.wx !== now.wx || n.season !== now.season)) { if (c.run.wx.length >= WXMAX) toast('That is enough weather for one day. Your choice counts from the next day on.'); else { const x = V.changeWeather(n.wx, n.season); if (x) c.run.wx.push(x); } }
    save(); render();
  }
  let climateOpen = false;
  function renderClimate() {
    const c = cur(), chip = $('#season'), box = $('#climate'); chip.hidden = !c; if (!c) climateOpen = false; box.hidden = !climateOpen; chip.setAttribute('aria-expanded', String(climateOpen)); if (!c) return;
    const n = V.running() ? V.weather() : climateOf(c), a = WX.auto(), s = c.settings, w = E.wxOf(n.wx), kw = Object.keys(E.WEATHER), icons = ['🌸', '🌻', '🍂', '❄️'];
    chip.innerHTML = `<span>${icons[n.season]} ${E.SEASONS[n.season]}</span><span class="wx">${w.icon}<small>${w.name}</small></span>`; chip.className = 'sn' + n.season; chip.title = 'Season and weather: ' + E.SEASONS[n.season] + ', ' + w.name.toLowerCase() + '. Click to change.';
    if (!climateOpen) return; const btn = (f, v, on, txt, tip) => `<button class="btn sm ${on ? 'on' : ''}" data-act="climate" data-f="${f}" data-v="${v}" aria-pressed="${on}" ${tip ? 'title="' + tip + '"' : ''}>${txt}</button>`, deg = a.temp === null || a.temp === undefined ? '' : ', ' + (a.temp < 0 ? '−' : '') + Math.abs(a.temp) + '°C';
    const top = box.scrollTop, html = `<div class="chead"><b>Season and weather</b><button class="btn sm" data-act="climateOpen" aria-label="Close">✕</button></div>
      <h4>Season</h4><div class="cauto">${btn('sea', 'auto', s.sea === 'auto', '🗓️ Automatic <small>today’s date: ' + E.SEASONS[WX.season()].toLowerCase() + '</small>')}</div><div class="crow">${E.SEASONS.map((q, i) => btn('sea', i, s.sea === i, icons[i] + ' ' + q)).join('')}</div>
      <h4>Weather</h4><div class="cauto">${btn('wx', 'auto', s.wx === 'auto', '📍 Automatic <small>' + (a.real ? 'Seoul now: ' : 'usual for this date: ') + E.wxOf(a.kind).name.toLowerCase() + deg + '</small>')}</div><div class="crow">${kw.map(k => btn('wx', k, s.wx === k, E.WEATHER[k].icon + ' ' + E.WEATHER[k].name)).join('')}</div>
      <p>${w.icon} ${w.does}</p><p class="csmall">Saved for class ${esc(c.code)}. ${a.real ? 'Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a>.' : 'No live weather right now.'}</p>`;
    if (box.innerHTML !== html) { const f = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset : null, key = f && [f.act, f.f, f.v]; box.innerHTML = html; box.scrollTop = top; if (key) { const b = [...box.querySelectorAll('button')].find(x => x.dataset.act === key[0] && x.dataset.f === key[1] && x.dataset.v === key[2]); if (b) b.focus(); } }
  }

  /* ================= render ================= */
  let filming = false;                                              // a replay shows the tower as it was that day
  function render() {
    const c = cur(); if (c && !V.running()) { const n = climateOf(c); c.season = n.season; V.setWeather(n.wx); }
    document.body.classList.toggle('home', !c); document.body.classList.toggle('lowfx', store.lowFx);
    $('#sessionInfo').textContent = c ? `${c.code} · lesson ${c.session} · day ${c.day + 1}${c.stars ? ' · ' + '★'.repeat(c.stars) : ''}${c.inspect ? ' · inspection next day' : ''}` : '';
    $('#playBtn').disabled = V.running(); if (c) $('#playBtn').title = 'Run one day in the tower. Crowd: ' + Math.round(buzzOf(c) * 100) + '%';
    if (c && selId && !stu(selId)) selId = null;
    if (placing && (!c || !stu(placing.sid) || V.running())) placing = null;
    if (!filming && !V.running()) V.setInfra(c ? infraOf(c) : 0); if (!filming) V.setClass(c); V.select(selId); V.setPlacing(placing && placing.type);
    $('#views').style.display = c ? 'flex' : 'none'; renderLegend();
    const gb = $('#goalBtn'); gb.hidden = !c || V.running(); if (c) { const g = goalOf(c); gb.textContent = '★ ' + (c.stars || 0) + (c.inspect ? ' · inspection next' : (c.stars || 0) < 5 && !c.inspected && g.need ? ' · goal ' + Math.min(g.have, g.need) + '/' + g.need : ''); gb.classList.toggle('on', !!c.inspect); }
    const tb = $('#teamBtn'); tb.hidden = !c || V.running() || !c.students.length; if (!tb.hidden) { const n = infraOf(c), t = teamOf(c); tb.textContent = n < TEAM.length ? TEAM[n].icon + ' ' + TEAM[n].name + ' ' + t + '/' + teamNeed(c, n) : '🏢 Building complete'; }
    const eb = $('#evBtn'); eb.hidden = !c || V.running() || !c.rooms.length; if (!eb.hidden) { eb.textContent = '📅 ' + (c.nextEv.length ? c.nextEv.map(k => (k === 'quiet' ? 'Quiet day' : E.EVENTS[k].icon)).join(' ') + ' next' : 'Events'); eb.classList.toggle('on', c.nextEv.length > 0); }
    renderClimate();
    renderSide();
    const hint = $('#hint'), ps = placing && stu(placing.sid);
    hint.classList.toggle('act', !!ps);
    if (ps) hint.innerHTML = `Click a green space for ${whose(`<b style="color:${colorOf(ps)}">${esc(ps.name)}</b>`, placing.type, esc(V.ALL[placing.type].name))}.${V.ALL[placing.type].w === 2 ? ' It needs two spaces side by side.' : ''} <button class="btn sm" data-act="cancelPlace">Cancel</button>`;
    else hint.textContent = !c ? '' : V.running() ? 'Click a visitor or a room to see more.' : c.rooms.length ? (buzzOf(c) < 0.99 ? 'Next day’s crowd: ' + Math.round(buzzOf(c) * 100) + '%. New points bring more people.' : 'Click a room to see it or upgrade it.') + (V.canScroll() ? ' Scroll the mouse wheel to see higher floors.' : '') : 'Give a point with +1, then press Build.';
  }
  /* what the colours mean, and the quick repair, only in the Owners and Condition views */
  function renderLegend() {
    const c = cur(), el = $('#legend'), v = V.view(); el.hidden = !c || v === 'tower' || V.running(); if (el.hidden) return;
    if (v === 'owners') { el.innerHTML = c.students.map(s => `<span class="key"><i style="background:${colorOf(s)}"></i>${esc(s.name)} <b>${c.rooms.filter(r => r.owner === s.id).length}</b></span>`).join(''); return; }
    const l = worn(c), n = k => c.rooms.filter(r => !V.LANDMARKS[r.type] && k(E.condOf(r))).length;
    el.innerHTML = `<span class="key"><i style="background:#1f9d63"></i>Good <b>${n(x => x >= 60)}</b></span><span class="key"><i style="background:#d99a1c"></i>Worn, 10% fewer visitors <b>${n(x => x < 60 && x >= 30)}</b></span><span class="key"><i style="background:#d2414f"></i>Run-down, 30% fewer <b>${n(x => x < 30)}</b></span>${l.length ? fixButton('', 'Repair all ' + l.length) : ''}`;
  }
  function renderSide() {
    const c = cur(), el = $('#side'); if (!c) { el.innerHTML = ''; return; }
    if (!c.students.length) { el.innerHTML = '<div class="empty">No students yet.<br><br><button class="btn primary" data-act="roster">Open the roster</button></div>'; return; }
    const lead = c.students.reduce((a, s) => (s.earned > 0 && (!a || s.earned > a.earned) ? s : a), null);
    el.innerHTML = `<div class="sidehead"><button class="btn sm" data-act="undoLast" ${lastUndo(c) ? '' : 'disabled'} title="Undo the last click: score, pay and reward go back">↶ ${lastUndo(c) ? esc(entryText(c, lastUndo(c))) : 'Undo'}</button><button class="btn sm" data-act="openLog" title="Every point and purchase of this lesson">History</button><span class="grow"></span><span>points today</span></div>` + c.students.map(s => {
      const lm = landmarkTokens(c, s) + (officeTokens(c, s) && !rareLock(c, 'jamesoffice') ? 1 : 0), can = s.money >= 300 || lm > 0 || (s.money >= 100 && c.rooms.some(r => r.owner === s.id && !V.LANDMARKS[r.type] && r.minors < 2));
      return `<div class="srow ${s.id === selId ? 'sel' : ''}" style="--sc:${colorOf(s)}" data-act="select" data-id="${s.id}" title="${esc(s.name)}: business profit ${money(s.earned)}">
        <div class="nm"><b>${s === lead ? '👑 ' : ''}${esc(s.name)}${s.guest ? ' <span class="dim">guest</span>' : ''}</b><small><span class="cash ${s.money < 0 ? 'neg' : ''}">${money(s.money)}</span>${s.owed ? ' · owes ' + money(s.owed) : ''}${lm ? ' <span class="gold" title="A free landmark is waiting: press Build">★</span>' : ''}</small></div>
        <button class="btn bld ${can ? 'ready' : ''}" data-act="build" data-id="${s.id}" title="Build or upgrade a room">Build</button>
        <span class="pts" title="Today’s score">${signed(s.today)}</span>
        <button class="btn plus" data-act="award" data-id="${s.id}" title="Give 1 point (${money(E.SAL)} the first time today’s score gets there)">+1</button>
        <button class="btn minus" data-act="unaward" data-id="${s.id}" title="Lower today’s score by 1. Money already paid stays. For a wrong click use Undo above.">−</button></div>`;
    }).join('');
  }
  /* ================= dialogs ================= */
  function modal(html, cls) { $('#modalRoot').innerHTML = `<div class="veil" data-act="veil"><div class="modal ${cls || ''}" role="dialog">${html}</div></div>`; return $('#modalRoot .modal'); }
  let confirmCb = null;
  function closeModal() { $('#modalRoot').innerHTML = ''; confirmCb = null; }
  function askConfirm(title, bodyHtml, okLabel, cb, danger) {
    confirmCb = cb;
    modal(`<h2>${title}</h2><div class="body">${bodyHtml}</div><div class="row end"><button class="btn" data-act="close">Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" data-act="confirmOk">${okLabel}</button></div>`, 'narrow');
  }
  function openClasses() {
    const codes = Object.keys(store.classes).sort();
    const rows = codes.map(k => {
      const c = store.classes[k];
      return `<div class="lrow ${!atHome && k === store.current ? 'on' : ''}"><button class="btn grow left" data-act="switchClass" data-code="${k}"><b>${esc(k)}</b> <span class="dim">${c.students.length} student${c.students.length === 1 ? '' : 's'} · ${c.rooms.length} rooms · lesson ${c.session}${c.updatedAt ? ' · saved ' + new Date(c.updatedAt).toLocaleDateString() : ''}${c.run ? ' · day not finished' : ''}</span></button>
        <button class="btn sm danger" data-act="delClass" data-code="${k}">Delete</button></div>`;
    }).join('') || '<p class="dim">No classes yet. Type a class code below to start.</p>';
    modal(`<h2>Classes</h2>${notice ? '<p class="warn">' + esc(notice) + '</p>' : ''}<div class="list">${rows}</div><h3>New class</h3>
      <div class="row wrap"><input id="ncCode" class="in" maxlength="12" placeholder="Class code, e.g. 5B4Q" autocomplete="off">
        <label class="dim">Copy names from <select id="ncFrom" class="in"><option value="">(start empty)</option>${codes.map(k => `<option>${esc(k)}</option>`).join('')}</select></label>
        <button class="btn primary" data-act="createClass">Create</button></div>
      <div class="row end">${PREVIEW ? '<button class="btn" data-act="demo">Load the demo class</button>' : ''}<button class="btn" data-act="restoreOpen">Restore points…</button><button class="btn" data-act="importOpen">Import a saved class…</button>${cur() ? '<button class="btn" data-act="close">Close</button>' : ''}</div>`);
    const i = $('#ncCode'); if (i && !codes.length) i.focus();
  }
  function createClass() {
    const code = cleanCode($('#ncCode').value), from = $('#ncFrom').value;
    if (!code) return toast('Type a class code first (letters and numbers).');
    if (store.classes[code]) return toast('Class ' + code + ' already exists.');
    const c = newClass(code);
    if (from && store.classes[from]) c.students = store.classes[from].students.map((s, i) => newStudent(s.name, i));
    store.classes[code] = c; store.deleted = store.deleted.filter(x => x !== code);
    store.current = code; atHome = false; selId = null; save(); render();
    if (c.students.length) closeModal(); else openRoster();
  }
  function openRoster() {
    const c = cur(); if (!c) return openClasses();
    const rows = c.students.map(s => `<div class="lrow" style="--sc:${colorOf(s)}"><span class="dot"></span><input class="in grow" data-rename="${s.id}" maxlength="20" value="${esc(s.name)}">
      <span class="dim">${money(s.money)}</span><button class="btn sm ${s.guest ? 'on' : ''}" data-act="guest" data-id="${s.id}" title="A guest can play, but the class goal does not wait for them">Guest</button><button class="btn sm danger" data-act="delStudent" data-id="${s.id}">Remove</button></div>`).join('') || '<p class="dim">No students yet.</p>';
    const full = c.students.length >= MAX_STUDENTS;
    modal(`<h2>Roster for ${esc(c.code)} <span class="dim">${c.students.length} / ${MAX_STUDENTS}</span></h2><div class="list">${rows}</div>
      <h3>Add names</h3><p class="dim" style="margin:0">One name per line. You can paste a whole list.</p>
      <textarea id="bulkTxt" class="in area" rows="4" placeholder="Mina&#10;Tom&#10;Alex" ${full ? 'disabled' : ''}></textarea>
      <div class="row end"><button class="btn primary" data-act="bulkAdd" ${full ? 'disabled' : ''}>Add to roster</button><button class="btn" data-act="close">Done</button></div>`);
  }
  function addNames(c, text) {
    let added = 0;
    for (const line of String(text).split(/\r?\n/)) {
      if (c.students.length >= MAX_STUDENTS) break;
      const name = line.split(',')[0].trim(); if (!name) continue;
      const usedCols = c.students.map(s => s.color); let col = 0; while (usedCols.includes(col)) col++;
      c.students.push(newStudent(name, col)); added++;
    }
    return added;
  }
  /* the Academy before somebody can build it: the picture and what is still missing */
  function rareCard(type, s, lm) {
    const T = V.ALL[type], c = cur(), o = rareIn(c, type), has = o && stu(o.owner), n = c.stars || 0, tick = ok => (ok ? '✓' : '○');
    return `<button class="tcard rare" disabled><img alt="" src="${V.preview(type, 3, { owner: '', color: '#e8b923' })}">🔒 ${esc(T.name)}
      <small>${o ? `${esc(has ? has.name : '?')} built it on floor ${o.floor}.<br>Each tower can have only one.` : `${lm && T.rare !== 2 ? '' : (T.rare === 2 ? 'the rarest place of all' : 'the 2nd rarest place') + ' · 2 spaces<br>'}${tick(lm)} you: ${T.rare === 2 ? 20 : 15} points in one lesson<br>${tick(n >= 5)} class: 5 tower stars (now ${n})`}</small></button>`;
  }
  function typeCard(type, s, lm) {
    const T = V.ALL[type], pay = E.priceOf({ type, level: lm ? T.lv || 3 : 1 }), c0 = cur(), locked = !!T.star && (c0.stars || 0) < T.star;
    if (T.rare && (!lm || rareLock(c0, type))) return rareCard(type, s, lm); if (locked) return `<button class="tcard" disabled style="opacity:.55"><div style="font-size:26px;padding:14px 0">🔒</div>${esc(T.name)} <b class="gold">${money(T.cost)}</b><small>needs ${'★'.repeat(T.star)}<br>${per(pay)} per visit</small></button>`;
    const ok = lm || s.money >= T.cost, best = T.seas.indexOf(Math.max(...T.seas));
    return `<button class="tcard ${lm ? 'lm' : ''}" data-act="buildGo" data-id="${s.id}" data-type="${type}" ${ok ? '' : 'disabled'}><img alt="" src="${V.preview(type, lm ? 3 : 1, { owner: s.name, color: colorOf(s) })}">${esc(T.name)} <b class="gold">${lm ? 'free' : money(T.cost)}</b>
      <small>${per(pay)} ${E.HOMES.includes(type) ? 'rent per person' : 'per visit'}${T.upkeep ? ' · costs ' + money(T.upkeep) + ' a day' : ''}${T.w === 2 ? ' · 2 spaces' : ''}<br>${T.rare ? (T.rare === 2 ? 'the rarest place of all' : '2nd rarest place') : E.HOMES.includes(type) ? 'people live here' : 'best in ' + E.SEASONS[best].toLowerCase()}${T.noise > 0 ? ' · noisy' : T.noise < 0 ? ' · needs quiet' : ''}</small></button>`;
  }
  const kindTxt = r => { const k = E.MINOR[r.type][r.minors]; return E.HOMES.includes(r.type) ? { good: 'happier residents', pay: '12% more rent' }[k] || E.KINDS[k].txt : E.KINDS[k].txt; };
  function upButtons(r, s, from) {
    if (V.LANDMARKS[r.type]) return '';
    const U = E.UPG[r.type], mc = E.minorCost(r), jc = E.majorCost(r);
    return (r.minors < 2 ? `<button class="btn sm ${s.money >= mc ? 'primary' : ''}" data-act="upgrade" data-kind="minor" data-rid="${r.id}" data-from="${from}" ${s.money >= mc ? '' : 'disabled'} title="Small update: ${kindTxt(r)}">${U.minor[r.minors]} · ${money(mc)}<small>${s.money >= mc ? kindTxt(r) : 'needs ' + money(mc - s.money) + ' more'}</small></button>` : '') +
      (r.level < E.TOP ? `<button class="btn sm ${s.money >= jc ? 'primary' : ''}" data-act="upgrade" data-kind="major" data-rid="${r.id}" data-from="${from}" ${s.money >= jc ? '' : 'disabled'} title="New look. ${E.MAJOR[r.level + 1].txt} It costs more to run each day.">★ ${E.gradeOf(r.type, r.level + 1)} · ${money(jc)}<small>${s.money >= jc ? E.MAJOR[r.level + 1].name.toLowerCase() : 'needs ' + money(jc - s.money) + ' more'}</small></button>` : '<span class="gold">★★★★★ top level</span>');
  }
  const fixButton = (sid, label) => { const c = cur(), l = worn(c, sid), k = l.reduce((a, r) => a + E.repairCost(r), 0); return `<button class="btn sm primary" data-act="repairWorn" data-sid="${sid || ''}" title="Everybody pays for their own rooms">🔧 ${label} · ${money(k)}</button>`; };
  function openStars() {
    const c = cur(); if (!c) return; const g = goalOf(c), n = c.stars || 0, l = here(c), out = c.students.filter(s => s.away), can = !c.inspect && !c.inspected && n < 5;
    const next = n >= 5 ? 'The tower has all 5 stars. Well done!' : c.inspect ? 'Mr. James will inspect the tower on the next day you play.' : c.inspected ? 'Mr. James was here this lesson. The next chance is next lesson.' : `The class has <b class="gold">${g.have} of ${g.need}</b> points for the next inspection.`;
    modal(`<h2>Tower stars <span class="gold">${'★'.repeat(n)}${'☆'.repeat(5 - n)}</span></h2><p>${next}</p>${can && g.need ? `<div class="meter"><div style="width:${Math.min(100, Math.round(g.have / g.need * 100))}%"></div></div>` : ''}
      <div class="cols"><div><h3>How it works</h3><ol class="how"><li>The goal is ${STAR_GOAL} points for each student who is here (${l.length} today). Everyone’s points count together, but only the first ${STAR_MAX} from each student.</li><li>Then Mr. James inspects up to ${STAR_ROOMS} rooms, one per student. Students he has seen least often come first.</li><li>If he likes 2 of every 3 rooms, the tower gets a star. Good reputation, upgrades, repairs and quiet neighbours help.</li><li>If not, nothing is lost. Try again next lesson.</li></ol></div>
      <div><h3>What each star unlocks</h3>${[1, 2, 3, 4, 5].map(k => `<div class="lrow ${k <= n ? '' : 'dim'}"><b class="gold" style="width:96px;flex:none">${'★'.repeat(k)}</b><span class="grow">${unlocksAt(k).join(' and ')}${k === 5 ? '. With 15 points in one lesson: Habit 9 Academy. With 20: Mr. James’s Office, the rarest place' : ''}</span>${k <= n ? '✓' : k === n + 1 ? 'next' : ''}</div>`).join('')}</div></div>
      <h3>Who is away today?</h3><div class="row tight wrap">${c.students.filter(s => !s.guest).map(s => `<button class="btn sm ${s.away ? 'on' : ''}" data-act="away" data-id="${s.id}">${esc(s.name)}${s.away ? ' · away' : ''}</button>`).join('')}</div><p class="dim tip">${out.length ? 'Students who are away do not count in the goal.' : 'Click a name if a student is absent. The goal gets smaller.'}</p>
      <div class="row end">${can ? `<button class="btn" data-act="callGo" ${c.rooms.length ? '' : 'disabled'} title="The teacher can decide that the class has earned an inspection">Invite Mr. James now</button>` : ''}<span class="grow"></span><button class="btn primary" data-act="close">Close</button></div>`, 'wide');
  }
  let buildKind = 'all';
  function openBuild(id) {
    const c = cur(), s = stu(id); if (!s) return; const types = l => Object.keys(l).filter(t => buildKind === 'all' || V.KINDS[buildKind][1].includes(t)).sort((a, b) => (V.ALL[a].star || 0) - (V.ALL[b].star || 0) || V.ALL[a].cost - V.ALL[b].cost);
    if (V.running()) return toast('Wait for the day to end before building.');
    const lm = landmarkTokens(c, s), office = officeTokens(c, s) > 0 && !rareLock(c, 'jamesoffice'), mine = c.rooms.filter(r => r.owner === s.id);
    const mineHtml = mine.map(r => `<div class="lrow wrap"><div class="grow"><b>${esc(V.ALL[r.type].name)}</b> <span class="dim">floor ${r.floor} · ${V.LANDMARKS[r.type] ? 'landmark' : esc(E.gradeOf(r.type, r.level)) + ', level ' + r.level} · last day ${money(r.last)}</span></div>${upButtons(r, s, 'build')}</div>`).join('');
    modal(`<h2><span style="color:${colorOf(s)}">${esc(s.name)}</span> can spend <span class="gold">${money(s.money)}</span></h2>
      ${office ? `<h3 class="gold">👑 The rarest place of all is open (free)</h3><div class="grid rarest">${typeCard('jamesoffice', s, true)}</div>` : ''}
      ${lm ? `<h3 class="gold">★ Landmark unlocked (free, choose one)</h3><div class="grid six seven">${Object.keys(V.LANDMARKS).filter(t => !isOffice(t)).sort((a, b) => (V.ALL[b].rare || 0) - (V.ALL[a].rare || 0)).map(t => typeCard(t, s, true)).join('')}</div>` : ''}
      ${mine.length ? `<h3>Update a room ${worn(c, s.id).length ? fixButton(s.id, 'Repair ' + worn(c, s.id).length + ' worn') : ''}</h3><div class="list" style="max-height:20vh">${mineHtml}</div>` : ''}
      <div class="row wrap kinds"><h3>New room: choose it, then click where it goes</h3><span class="grow"></span>${Object.keys(V.KINDS).map(k => `<button class="btn sm ${buildKind === k ? 'on' : ''}" data-act="buildKind" data-id="${s.id}" data-k="${k}">${V.KINDS[k][0]}</button>`).join('')}</div><div class="grid five">${types(Object.assign({}, V.TYPES, V.MORE)).map(t => typeCard(t, s, false)).join('') || '<p class="dim">Only star rooms in this group.</p>'}</div>
      <h3 class="gold">Star rooms <span class="dim">· the tower has ${c.stars || 0} of 5 stars. </span><button class="btn sm" data-act="stars">How do we get stars?</button></h3><div class="grid five">${types(V.STARROOMS).concat(buildKind !== 'all' ? [] : Object.keys(V.LANDMARKS).filter(t => V.ALL[t].rare && !(isOffice(t) ? office : lm))).map(t => typeCard(t, s, V.ALL[t].rare ? tokensFor(c, s, t) > 0 : false)).join('') || '<p class="dim">No star rooms in this group.</p>'}</div>
      <p class="dim tip">Tips: noisy rooms (arcade, cinema, gym) beside or above a quiet room (hotel, office, bookshop) cost it visitors. Shops and cafes do best on floors 1 and 2. Hotels and restaurants like high floors. Cafes and restaurants like an office or hotel next door. Now: <b>${E.SEASONS[c.season]}</b>, <b>${E.wxOf(climateOf(c).wx).name.toLowerCase()}</b>.</p>
      <div class="row end"><button class="btn" data-act="close">Close</button></div>`, 'wide');
  }
  function openStyle(r, from, buying) {
    const c = cur(), s = stu(r.owner), nx = (c.season + 1) % 4, cost = buying ? 0 : styleCost(r), base = Object.assign({}, r, buying ? { level: 2, minors: 0 } : {});
    const pull = (k, se) => E.appeal(Object.assign({}, base, { style: k }), se, c.rooms).m, now = pull(r.style, c.season), next = pull(r.style, nx), pct = (a, b) => { const v = Math.round((a / b - 1) * 100); return v ? (v > 0 ? '+' : '−') + Math.abs(v) + '%' : 'the same'; };
    const shop = r.type === 'shop', cards = Object.keys(E.STYLED[r.type]).map(k => { const St = E.STYLED[r.type][k], mine = r.style === k; return `<button class="btn stylebtn" data-act="${buying ? 'upgrade' : 'setStyle'}" data-kind="major" data-rid="${r.id}" data-from="${from}" data-style="${k}" style="border-left:10px solid ${St.acc}" ${mine || (s && s.money < cost) ? 'disabled' : ''}><b>${St.icon ? St.icon + ' ' : ''}${St.name}${mine ? ' (now)' : ''}</b><small>${St.menu} · busiest in ${E.SEASONS[St.best].toLowerCase()}${mine ? '' : `<br>Visitors, compared with today’s choice: ${pct(pull(k, c.season), now)} now (${E.SEASONS[c.season].toLowerCase()}), ${pct(pull(k, nx), next)} in ${E.SEASONS[nx].toLowerCase()}`}</small></button>`; }).join('');
    modal(`<h2>${shop ? 'Choose what the shop sells' : 'Choose the cooking style'}</h2><p class="dim">${shop ? (cost ? 'A change means new goods and a new sign: <b class="gold">' + money(cost) + '</b>. ' : 'The first choice is free. ') + 'Each kind of shop is a favorite of different visitors, and has one season when it pulls 20% more of them.' : (buying ? 'The new chef costs ' + money(E.majorCost(r)) + ' and the first style is included. ' : cost ? 'A change means a new kitchen and menu: <b class="gold">' + money(cost) + '</b>. ' : 'The first style is free. ') + 'Each style has its own chef, menu and sign, and one season when it pulls 20% more visitors.'}</p><div class="stylegrid">${cards}</div><div class="row end"><button class="btn" data-act="close">Cancel</button></div>`, 'narrow');
  }
  /* what the next level looks like, what it costs and what it brings */
  function nextCard(r, s) {
    if (V.LANDMARKS[r.type]) return ''; const steps = `<div class="grades">${[1, 2, 3, 4, 5].map(l => `<span class="${l < r.level ? 'was' : l === r.level ? 'on' : ''}">${l}. ${esc(E.gradeOf(r.type, l))}</span>`).join('')}</div>`; if (r.level >= E.TOP) return steps;
    const n = Object.assign({}, r, { level: r.level + 1, minors: 0 }), M = E.MAJOR[n.level], row = (t, a, b) => `<tr><td>${t}</td><td>${a}</td><td>→</td><td><b>${b}</b></td></tr>`;
    return steps + `<div class="next"><img alt="" src="${V.preview(r.type, n.level, Object.assign({}, V.roomOpts(r), { minors: 0, label: undefined, neon: false, gold: false }))}"><div><b class="gold">Next: ${esc(E.gradeOf(r.type, n.level))} · ${money(E.majorCost(r))}</b><div>${M.icon} <b>${M.name}.</b> ${M.txt}</div><table>${row(E.HOMES.includes(r.type) ? 'Rent per person' : 'Per visit', per(E.priceOf(r)), per(E.priceOf(n)))}${row('Places', E.seats(r), E.seats(n))}${row('Running cost', money(E.upkeepOf(r)), money(E.upkeepOf(n)))}</table>${r.minors ? '<div class="dim">Small updates start again on the new level.</div>' : ''}</div></div>`;
  }
  /* why the income changed since the day before: the biggest cause that points the same way */
  const WHYINC = { level: 'the upgrade', minor: 'the small update', level0: 'the change to the room', seasonUp: 'a better season', seasonDown: 'a slower season', crowdUp: 'more people in the tower', crowdDown: 'fewer people in the tower', repair: 'the repair', worn: 'its worn condition', repUp: 'a better reputation', repDown: 'a lower reputation', full: 'too few free places', other: 'competition from other rooms', luck: 'luck: more people chose it' };
  function noteChange(r, inc, season, ppl) {
    const o = r.prev, now = { inc, lv: r.level, mn: r.minors, se: season, cd: E.condOf(r), rep: r.rep, ppl }; r.prev = now; r.chg = undefined; if (!o || (!o.inc && !inc)) return;
    const up = inc >= o.inc, seas = V.ALL[r.type].seas, wear = cd => (cd < 30 ? 0.7 : cd < 60 ? 0.9 : 1), k = (a, b) => Math.log(Math.max(0.05, a) / Math.max(0.05, b)), pw = (l, m) => E.priceOf(Object.assign({}, r, { level: l, minors: m })) * E.fxOf(Object.assign({}, r, { level: l, minors: m })).pull * (1 + 0.45 * (l - 1));
    const c = [[r.level !== o.lv ? (r.level > o.lv ? 'level' : 'level0') : 'minor', r.level === o.lv && r.minors === o.mn ? 0 : k(pw(r.level, r.minors), pw(o.lv, o.mn))], [seas[season] > seas[o.se] ? 'seasonUp' : 'seasonDown', k(seas[season], seas[o.se])], [ppl > o.ppl ? 'crowdUp' : 'crowdDown', k(ppl, o.ppl)], [wear(now.cd) > wear(o.cd) ? 'repair' : 'worn', k(wear(now.cd), wear(o.cd))], [r.rep > o.rep ? 'repUp' : 'repDown', k(0.76 + 0.4 * r.rep / 100, 0.76 + 0.4 * o.rep / 100)]].filter(x => (up ? x[1] > 0.04 : x[1] < -0.04)).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    const d = Math.round(inc - o.inc); if (Math.abs(d) >= Math.max(5, 0.08 * o.inc)) r.chg = [d, c.length ? c[0][0] : up ? 'luck' : r.away >= 4 ? 'full' : 'other'];
  }
  const chgText = r => (r.chg ? `Sales ${r.chg[0] > 0 ? 'rose' : 'fell'} by ${money(Math.abs(r.chg[0]))}, mainly because of ${WHYINC[r.chg[1]] || 'chance'}.` : '');
  function openRoom(r) {
    const c = cur(), s = stu(r.owner), T = V.ALL[r.type], lm = !!V.LANDMARKS[r.type], ap = E.appeal(r, c.season, c.rooms, V.roomOpts(r).gold), St = E.styleOf(r), home = E.HOMES.includes(r.type), live = E.livingIn(r), wk = climateOf(c).wx, wl = home ? 1 : E.wxLike(wk, r.type); if (wl !== 1) ap.notes.push((wl > 1 ? '+' : '−') + Math.round(Math.abs(wl - 1) * 100) + '% ' + E.wxOf(wk).name.toLowerCase());
    modal(`<h2>${esc(E.label(r))} <span class="dim">${r.nm ? esc(T.name.toLowerCase()) + ' · ' : ''}floor ${r.floor}${lm ? '' : ' · ' + esc(E.gradeOf(r.type, r.level))}</span></h2><div class="${lm ? 'lmroom' : 'cols room'}"><div><img class="rprev" alt="" src="${V.preview(r.type, r.level, V.roomOpts(r))}">
      <p>Owner: <b style="color:${s ? colorOf(s) : '#fff'}">${s ? esc(s.name) : '?'}</b>${s ? ' (' + money(s.money) + ')' : ''} · ${lm ? 'landmark' : 'level ' + r.level + ' of 5, ' + r.minors + ' of 2 small updates done'}</p>
      <p>${per(E.priceOf(r))} ${home ? 'rent from each person every day' : 'per visit'} · room for ${E.seats(r)}${home ? '' : ' at once'} · costs ${money(E.upkeepOf(r))} a day${r.visits ? ` · last day’s profit <b class="${r.last < 0 ? 'warn' : 'gold'}">${money(r.last)}</b> ${home ? '' : ` · ${r.visits} visits so far`}` : ''}</p>
      ${E.STYLED[r.type] && r.level >= 2 ? `<p>${r.type === 'shop' ? 'Sells' : 'Cooking style'}: <b>${St ? St.name + '</b> · ' + St.menu + ' · busiest in ' + E.SEASONS[St.best].toLowerCase() : 'not chosen</b>'} <button class="btn sm" data-act="pickStyle" data-rid="${r.id}">${St ? 'Change · ' + money(STYLE_COST) : 'Choose'}</button></p>` : ''}
      <div class="row tight"><span class="dim" style="width:96px">Reputation</span><div class="grow meter"><div style="width:${r.rep}%"></div></div><b style="min-width:96px;white-space:nowrap;text-align:right">${r.rep} · ${repWord(r.rep)}</b></div>
      ${lm ? '' : `<div class="row tight" style="margin-top:6px"><span class="dim" style="width:96px">Condition</span><div class="grow meter"><div style="width:${E.condOf(r)}%;background:${E.condOf(r) >= 60 ? '#37c98b' : E.condOf(r) >= 30 ? '#ffc93c' : '#ff5a6e'}"></div></div><b style="min-width:96px;white-space:nowrap;text-align:right">${E.condOf(r)}% · ${E.condOf(r) >= 60 ? 'good' : E.condOf(r) >= 30 ? 'worn' : 'run-down'}</b></div>
      ${home ? `<p><b>${live} of ${E.seats(r)} live here:</b> ${Array.from({ length: live }, (_, i) => E.residentOf(r, i)).map(p => esc(p.name) + ' <span class="dim">(' + E.JOBS[p.job] + ')</span>').join(', ') || 'nobody yet'}. <span class="dim">${r.rep >= RES_IN ? live < E.seats(r) ? 'New people move in after each day.' : 'It is full. The next level has room for more.' : r.rep < RES_OUT ? 'People move out when the reputation is under ' + RES_OUT + '.' : 'Nobody new comes while the reputation is under ' + RES_IN + '.'}</span></p>` : ''}
      <p>${r.nm ? 'Name: <b>' + esc(E.NAMES[r.nm][0]) + '</b> · ' + esc(E.NAMES[r.nm][2]) : (r.offer && r.offer.length ? `No name yet. <button class="btn sm primary" data-act="pickName" data-rid="${r.id}">Choose a name</button>` : '')}</p>`}
      ${r.chg ? '<p>' + (r.chg[0] > 0 ? '📈 ' : '📉 ') + esc(chgText(r)) + '</p>' : ''}${r.lastV ? `<p class="dim" style="margin:8px 0 2px">Last day: ${home ? (r.lastV === 1 ? '1 person' : r.lastV + ' people') + ' paid rent' : r.lastV + ' visits'}.${r.away ? ' ' + r.away + ' people found it full.' : ''}${r.loyal ? ' About ' + r.loyal + ' will come back tomorrow.' : ''}${r.guests && !home ? ' ' + r.guests + ' stayed the night.' : ''} What they said:</p>${(r.fb || []).map(t => `<div class="say">“${esc(E.phrase(t, r, E.meta(r, c.rooms), r.fbSeason))}”</div>`).join('')}` : '<p class="dim">No customers yet. Play a day to hear what they think.</p>'}
      ${ap.notes.length ? '<p class="dim">' + (home ? 'What the rent depends on: ' : 'Why visitors choose it now: ') + ap.notes.map(esc).join(', ') + '</p>' : ''}
      </div><div>${nextCard(r, s)}
      <div class="row wrap">${s && T.noise && !r.proof && E.noiseCheck(r.type, r.floor, r.slot, c.rooms.filter(x => x !== r)).length ? `<button class="btn sm ${s.money >= E.PROOF ? 'primary' : ''}" data-act="proof" data-rid="${r.id}" ${s.money >= E.PROOF ? '' : 'disabled'} title="Ends the noise problem between this room and its neighbours">Soundproof walls · ${money(E.PROOF)}</button>` : ''}${s && !lm && E.condOf(r) < 100 ? `<button class="btn sm ${s.money >= E.repairCost(r) ? 'primary' : ''}" data-act="repair" data-rid="${r.id}" ${s.money >= E.repairCost(r) ? '' : 'disabled'} title="Brings the condition back to 100%">Clean and repair · ${money(E.repairCost(r))}</button>` : ''}${s ? upButtons(r, s, 'room') : ''}</div></div></div>
      <div class="row end"><button class="btn danger sm" data-act="removeRoom" data-rid="${r.id}">Remove room</button>${c.students.length > 1 ? `<button class="btn sm" data-act="giveOpen" data-rid="${r.id}">Change owner…</button>` : ''}<span class="grow"></span><button class="btn" data-act="close">Close</button></div>`, lm ? 'narrow' : 'wide');
  }
  function openStandings() {
    const c = cur(); if (!c) return;
    const rows = c.students.map(s => ({ s, rooms: c.rooms.filter(r => r.owner === s.id).length })).sort((a, b) => b.s.earned - a.s.earned || b.s.points - a.s.points);
    modal(`<h2>Standings · ${esc(c.code)}</h2><table class="st"><tr><th></th><th>Student</th><th>Business profit</th><th>Cash now</th><th>Today</th><th>All lessons</th><th>Rooms</th><th>Compliments</th></tr>
      ${rows.map((o, i) => `<tr style="--sc:${colorOf(o.s)}"><td>${i + 1}</td><td><span class="dot" style="display:inline-block;vertical-align:middle"></span> <b>${esc(o.s.name)}</b></td><td class="gold"><b>${money(o.s.earned)}</b></td><td>${money(o.s.money)}</td><td>${signed(o.s.today)}</td><td>${signed(o.s.points)}</td><td>${o.rooms}</td><td>${o.s.compl ? '★ ' + o.s.compl : ''}</td></tr>`).join('')}</table>
      <p class="dim">Tower: ${c.rooms.length} rooms on ${c.rooms.reduce((m, r) => Math.max(m, r.floor), 0)} floors · ${c.visitors} room visits in ${c.day} day${c.day === 1 ? '' : 's'}. Profit is sales minus running costs, added up over all days.</p>
      <div class="row end"><button class="btn primary" data-act="close">Close</button></div>`);
  }
  let news = null;                                                  // the paper that is open, for its two pages
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const who = r => { const s = r && stu(r.owner); return !s ? 'a room' : whose(s.name, r.type, E.label(r)); };
  const WHYVIP = { worn: 'Repair it to change his mind.', noise: 'It is next to a noisy room. Soundproof walls help.', lift: 'He waited too long for a lift.', crowd: 'It was full. More places help.', wall: 'He likes high floors. From floor 4 up a hotel has a view.', plain: 'It is still level 1. Upgrade it once.', rep: 'Its reputation is low. Happier customers fix that.', seasonDown: 'It is a slow season for this room.', dull: 'A small update or a better reputation would do it.' };
  /* one line about what an event really did, from numbers counted during the day */
  function evLine(e) {
    const E1 = E.EVENTS[e.k], n = x => x.toLocaleString('en-US'), at = (e.rooms || []).map(id => cur().rooms.find(r => r.id === id)).filter(Boolean).map(who);
    return E1.icon + ' ' + { rain: `Heavy rain kept ${n(e.away)} people at home, and ${n(e.stay)} stayed longer inside.`, heat: `Heatwave! ${n(e.v)} visits to pools, ice cream shops and other cool places.`, snow: `Snow outside, ${n(e.v)} visits to warm places inside.`, premiere: `${n(e.n)} people came for the film premiere.`, bus: `${n(e.n)} tourists arrived in one bus.`, celebrity: at.length ? `Mr. James, the famous star, visited ${at.length > 2 ? at.slice(0, 2).join(', ') + ' and ' + n(at.length - 2) + ' more place' + (at.length > 3 ? 's' : '') : at.join(' and ')}. ${n(Math.max(0, e.n - 1))} fans followed.` : 'Mr. James, the famous star, looked around the tower.', food: `The food festival brought ${n(e.n)} guests. Food places had ${n(e.v)} visits.`, exams: `${n(e.n)} students came to study. Bookshops and cafes had ${n(e.v)} visits.`, wedding: `${n(e.n)} wedding guests filled the tower.`, gaming: `${n(e.n)} players came to the gaming tournament.`, lift: 'One lift was closed for three hours.', conference: `${n(e.n)} conference visitors came from abroad.` }[e.k];
  }
  function wxLine(w) {
    const n = x => x.toLocaleString('en-US'), W = E.wxOf(w.k), bits = []; if (w.away) bits.push(n(w.away) + (w.away === 1 ? ' person' : ' people') + ' stayed at home'); if (w.stay) bits.push(n(w.stay) + ' stayed longer inside');
    return W.icon + ' ' + W.name + '. ' + W.does + (bits.length ? ' ' + bits.join(', and ') + '.' : '');
  }
  function headline(rep) {
    if (rep.insp && rep.insp.pass) return 'The tower earns star number ' + rep.insp.stars + '!'; if (rep.rec) return 'Mr. James recommends ' + who(rep.rec.r);
    if (rep.ev.length) { const e = rep.ev[0]; return { rain: 'Rainy day, cozy tower', heat: 'The hottest day of the year', snow: 'Snow day in the tower', premiere: 'Big premiere night at the cinema', bus: 'A bus full of tourists', celebrity: 'Mr. James walks through our tower', food: 'Food festival fills the tower', exams: 'Exam season: books and coffee', wedding: 'Wedding bells in the tower', gaming: 'Game on! Players fill the tower', lift: 'Busy day with one lift less', conference: 'The world meets in our tower' }[e.k]; }
    if (!rep.best && rep.net >= 0 && rep.wx && rep.wx.k !== 'normal') return { sunny: 'Sunshine fills the tower with smiles', dust: 'Dusty air outside, busy rooms inside', rain1: 'A soft rain and a warm tower', rain2: 'Storm outside, full tables inside', snow1: 'Snowflakes and happy faces', snow2: 'Deep snow, hot soup' }[rep.wx.k];
    if (rep.best) return 'Best day ever: ' + money(rep.net) + ' profit'; if (rep.net < 0) return 'A hard day. Tomorrow is a new chance'; return rep.people.toLocaleString('en-US') + ' people enjoy a quiet day';
  }
  function reviewText(v) {
    const c = cur(), at = c.rooms.find(r => r.id === v.rid), first = c.rooms.find(r => r.id === v.first), nm = r => (isOffice(r.type) ? '' : 'the ') + E.low(r.type), H = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][Math.min(12, Math.floor(v.hours))];
    if (first && at !== first && v.hours >= 3 && v.paid >= 3) return { cafe: 'I only came in for a coffee', bakery: 'I only came in for some bread', shop: 'I only came in to buy a gift', bookshop: 'I only came in for a book', restaurant: 'I only came in for lunch', store: 'I only came in for some milk', icecream: 'I only came in for one ice cream', florist: 'I only came in for some flowers' }[first.type] ? { cafe: 'I only came in for a coffee', bakery: 'I only came in for some bread', shop: 'I only came in to buy a gift', bookshop: 'I only came in for a book', restaurant: 'I only came in for lunch', store: 'I only came in for some milk', icecream: 'I only came in for one ice cream', florist: 'I only came in for some flowers' }[first.type] + ', but I ended up spending ' + H + ' hours in this building.' : 'My first stop was ' + nm(first) + ', and I stayed for ' + H + ' hours. I spent ' + money(v.spent) + '!';
    return v.say;
  }
  function showDayReport(rep, page) {
    const c = cur(); if (!c || !rep) return; page = page || 'front'; news = { rep, page };
    const max = Math.max(1, ...c.students.map(s => Math.abs(rep.per[s.id] || 0))), nx = c.season;
    const open = t => !V.ALL[t].star || V.ALL[t].star <= (c.stars || 0), busy = Object.keys(V.ALL).filter(open).filter(t => V.ALL[t].seas[nx] >= 1.3).map(t => V.ALL[t].name), slow = Object.keys(V.ALL).filter(open).filter(t => V.ALL[t].seas[nx] <= 0.9).map(t => V.ALL[t].name);
    const line = (t, i) => { const s = stu(t.r.owner); return `<div class="lrow"><b>${i}</b><div class="grow"><b>${esc(V.ALL[t.r.type].name)}</b> <span class="dim">floor ${t.r.floor}</span> · <b style="color:${s ? colorOf(s) : '#fff'}">${s ? esc(s.name) : ''}</b> <span class="dim">${t.n} visits</span></div><b class="${t.net < 0 ? 'warn' : 'gold'}">${money(t.net)}</b></div>`; };
    const order = c.students.slice().sort((a, b) => (rep.per[b.id] || 0) - (rep.per[a.id] || 0));
    const num = n => n.toLocaleString('en-US'), own = id => { const s = stu(id); return s ? `<b style="color:${ink(colorOf(s))}">${esc(s.name)}</b>` : ''; }, at = rep.review && c.rooms.find(r => r.id === rep.review.rid);
    const front = () => `<h1>${esc(headline(rep))}</h1>
      <div class="ncols"><div>
        ${rep.wx && rep.wx.k !== 'normal' ? `<p class="lead">${esc(wxLine(rep.wx))}</p>` : ''}${rep.ev.length ? rep.ev.map(e => `<p class="lead">${esc(evLine(e))}</p>`).join('') : `<p class="lead">No special events today. ${rep.top[0] && rep.top[0].net > 0 ? esc(who(rep.top[0].r)) + ' earned the most.' : ''}</p>`}
        ${rep.review && at ? `<blockquote>“${esc(reviewText(rep.review))}”<cite>${esc(rep.review.name)}, ${esc(rep.review.kind.toLowerCase().replace('guests', 'guest').replace('mr. james', 'Mr. James'))}, at ${esc(who(at))}</cite></blockquote>` : ''}
        ${rep.rec ? `<div class="nbox rec"><b>🏅 Mr. James’s Recommendation: ${esc(who(rep.rec.r))}</b><br>Earned with level ${rep.rec.level}, reputation ${rep.rec.rep} and condition ${rep.rec.cond}%. It brings 15% more visitors for 3 days and ${rep.rec.plaque >= 3 ? 'plaque number ' + rep.rec.plaque + '. A golden statue stands in the room.' : 'a gold plaque.'}${rep.rec.money ? ' He also invests ' + money(rep.rec.money) + '.' : ''}</div>` : ''}
        ${rep.insp ? `<div class="nbox"><b>${rep.insp.pass ? '★'.repeat(rep.insp.stars) + ' Tower inspection passed!' : 'Tower inspection: not this time'}</b><br>Mr. James liked ${rep.insp.good} of ${rep.insp.total} rooms.${rep.insp.pass ? ' The tower now has ' + rep.insp.stars + ' star' + (rep.insp.stars === 1 ? '' : 's') + '.' + (rep.insp.unlocked.length ? ' New to build: <b>' + rep.insp.unlocked.join('</b> and <b>') + '</b>.' : '') : ' He needs to like 2 of every 3. Nothing is lost. The next chance is next lesson' + (rep.need ? ', at ' + rep.need + ' class points' : '') + '.'}</div>` : ''}
        ${rep.vip ? `<h3>★ Mr. James was here <small>${rep.visitWhy === 'class' ? 'He came because the class reached its goal.' : rep.visitWhy === 'chance' || !rep.visitWhy ? 'It was a surprise visit.' : 'He came because of the 10 points of ' + esc(rep.visitWhy) + '.'}</small></h3>` + rep.vip.map(v => `<div class="nrow"><span>${v.ok ? '👍' : '👎'}</span><div>${own(v.r.owner)}, ${esc(E.label(v.r))}: “${esc(v.say)}”${v.ok ? '' : ' <i>' + WHYVIP[v.why] + '</i>'}</div><b class="rp">${v.ok ? '+12' : '−15'}<small>reputation</small></b></div>`).join('') : ''}
      </div><div>
        ${rep.awards.length ? '<h3>Today’s best' + (c.rooms.some(r => V.LANDMARKS[r.type]) ? ' <small>landmarks are not counted here</small>' : '') + '</h3>' + rep.awards.map(a => `<div class="nrow aw"><span>${a.icon}</span><div><small>${a.name}</small>${own(a.sid)}, ${esc(a.label)}</div><b>${a.txt}</b></div>`).join('') : ''}
        ${rep.tip ? `<h3>Idea for tomorrow</h3><p>💡 ${own(rep.tip.sid)}, ${esc(rep.tip.label)}: ${esc(rep.tip.txt)}</p>` : ''}
      </div></div>`;
    const back = () => `<div class="npanel"><div class="cols"><div><h3>Profit today</h3>${order.map(s => { const v = rep.per[s.id] || 0; return `<div class="row tight" style="--sc:${colorOf(s)};margin-top:3px"><span style="width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.name)}</span><div class="grow"><div class="bar" style="width:${Math.round(Math.abs(v) / max * 100)}%;${v < 0 ? 'opacity:.35' : ''}"></div></div><b style="width:70px;text-align:right" class="${v < 0 ? 'warn' : ''}">${money(v)}</b></div>`; }).join('')}
      </div><div>${rep.top.length ? '<h3>Best rooms</h3>' + rep.top.map((t, i) => line(t, i + 1 + '.')).join('') + (rep.worst && rep.worst.net < 0 ? '<h3>Lost money today (too few visits for its running cost)</h3>' + line(rep.worst, '▼') : '') : ''}
      ${(() => {
        const nm = r => { const o = stu(r.owner); return whose(`<b style="color:${o ? colorOf(o) : '#fff'}">${o ? esc(o.name) : ''}</b>`, r.type, esc(E.label(r))); }, L = [];
        for (const f of rep.flow.slice(0, 3)) L.push(`🔗 ${f[2]} people went from ${nm(f[0])} to ${nm(f[1])}.`);
        const mv = (rep.homes || []).filter(h => h[1] > 0), out = (rep.homes || []).filter(h => h[1] < 0); if (mv.length) L.push(`🏠 ${mv.reduce((a, h) => a + h[1], 0)} new people move in: ${mv.slice(0, 3).map(h => nm(h[0])).join(', ')}.`); if (out.length) L.push(`📦 Somebody moves out of ${nm(out[0][0])}. The reputation is too low.`); if (rep.live) L.push(`🔑 ${rep.live} ${rep.live === 1 ? 'person lives' : 'people live'} in the tower and paid rent.`);
        if (rep.away) L.push(`🪑 ${rep.away[1]} people found ${nm(rep.away[0])} full. A major update adds places.`);
        const lost = Object.keys(rep.lost).sort((a, b) => rep.lost[b] - rep.lost[a])[0]; if (lost && rep.lost[lost] >= 8) L.push(`🔍 ${rep.lost[lost]} people looked for ${lost === 'hotel' ? 'a bed for the night' : lost === 'cafe' ? 'a coffee or a snack' : lost === 'bakery' ? 'breakfast' : lost === 'restaurant' ? 'a meal' : esc(V.ALL[lost].name.toLowerCase())} and found none.`);
        if (rep.gaveUp >= 5) L.push(`🛗 ${rep.gaveUp} people gave up waiting for the lift. ${rep.infra < TEAM.length ? 'Help: ' + Math.max(0, teamNeed(c, rep.infra) - teamOf(c)) + ' more class points open the ' + TEAM[rep.infra].name.toLowerCase() + '.' : 'Rooms on low floors are quicker to reach.'}`);
        const U = rep.used || {}, by = [[U.esc, 'took the escalators'], [U.sky, 'rode the express lift'], [U.car, 'came by car'], [U.metro, 'came by metro']].filter(x => x[0]); if (by.length) L.push('🏢 ' + by.map(x => x[0].toLocaleString('en-US') + ' ' + x[1]).join(', ') + '.');
        if (rep.back || rep.loyal) L.push(`↩️ ${rep.back ? rep.back + (rep.back === 1 ? ' visitor' : ' visitors') + ' came back because they liked it last time. ' : ''}${rep.loyal ? 'About ' + rep.loyal + ' people will return next time.' : ''}`);
        for (const x of rep.moved || []) L.push(`${x.chg[0] > 0 ? '📈' : '📉'} ${nm(x)}: ${esc(chgText(x).replace(/^S/, 's'))}`);
        if (rep.fixed) L.push(`🔧 ${rep.fixed} worn room${rep.fixed === 1 ? ' was' : 's were'} repaired overnight for ${money(rep.fixCost)}.`);
        if (rep.buzz < 0.99) L.push(`📣 The crowd was ${Math.round(rep.buzz * 100)}% today. New points fill the tower again.`);
        return L.length ? '<h3>What happened</h3>' + L.map(x => '<div class="hap">' + x + '</div>').join('') : ''; })()}</div></div>
      <p class="dim tip">In <b>${E.SEASONS[nx].toLowerCase()}</b>${busy.length ? ' these are busy: ' + busy.join(', ') + '.' : ''}${slow.length ? ' These are slow: ' + slow.join(', ') + '.' : ''}</p></div>`;
    modal(`<h2><span class="mast">H9 Tower Daily News</span><span class="ndate">Day ${rep.day}, ${DAYS[(rep.day - 1) % 7]} · ${E.SEASONS[rep.season]}${rep.wx ? ', ' + rep.wx.seen.map(k => E.wxOf(k).name.toLowerCase()).join(', then ') : ''}${rep.again ? ' · replay, nothing is paid again' : ''}</span></h2>${rep.late ? '<p class="late">This day was interrupted. The tower finished it, and it has been counted once.</p>' : ''}
      <div class="nums"><div><b>${num(rep.people)}</b><small>people</small></div><div><b>${num(rep.total)}</b><small>visits</small></div><div><b>${num(rep.buys)}</b><small>purchases</small></div><div><b>${money(rep.gross)}</b><small>sales</small></div><div><b>− ${money(rep.cost)}</b><small>costs</small></div><div><b class="${rep.net < 0 ? 'bad' : 'good'}">${money(rep.net)}</b><small>profit</small></div>${rep.sat === null ? '' : `<div><b>${Math.round(rep.sat * 100)}%</b><small>satisfied</small></div>`}<div><b>${num(rep.back)}</b><small>came back</small></div></div>
      ${page === 'money' ? back() : front()}
      <div class="row end nend"><button class="btn ${page === 'front' ? 'on' : ''}" data-act="newsPage" data-p="front">Front page</button><button class="btn ${page === 'money' ? 'on' : ''}" data-act="newsPage" data-p="money">Money and details</button><span class="grow"></span>${lastDay && lastDay.code === c.code ? '<button class="btn" data-act="replay">Watch this day again</button>' : ''}<span class="nmore">▼ more below</span><button class="btn primary" data-act="close">Close</button></div>`, 'news');
    const el = $('.modal.news'), more = () => el.classList.toggle('more', el.scrollHeight - el.scrollTop - el.clientHeight > 12); el.addEventListener('scroll', more); more();
  }
  /* student colours are bright; on paper they need to be darker to be readable */
  function ink(h) { const n = parseInt(h.slice(1), 16), v = [n >> 16, (n >> 8) & 255, n & 255], l = (v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11), k = Math.min(1, 92 / l); return 'rgb(' + v.map(x => Math.round(x * k)).join(',') + ')'; }
  const hhmm = h => String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 6) * 10).padStart(2, '0');
  let inspT = 0;
  function drawInsp(force) {
    const el = $('#insp'), now = Date.now(); if (!force && now - inspT < 250) return; inspT = now;
    const i = V.info(); el.hidden = !i; if (!i) return;
    if (i.person) el.innerHTML = `<button class="btn sm x" data-act="inspClose">✕</button><b class="t">${esc(i.name)}</b><span class="dim">${esc(i.kind)}${i.stress > 0.6 ? ' · tired of waiting' : ''}</span>
      <div>${esc(i.doing)}</div>${i.say ? `<div class="say">“${esc(i.say)}”</div><div>Mood: ${face(i.mood)}</div>` : '<div class="dim">Has not visited a room yet.</div>'}${i.why ? `<div><b>Why:</b> ${esc(i.why)}</div>` : ''}${i.trip.length ? '<div class="trip">' + i.trip.slice(-5).map(t => { const r = cur() && cur().rooms.find(x => x.id === t[1]), o = r && stu(r.owner); return r ? `<div><b>${hhmm(t[0])}</b> ${o ? whose('<span style="color:' + colorOf(o) + '">' + esc(o.name) + '</span>', r.type, esc(E.label(r))) : esc(E.label(r))}${t[2] === 'full' ? ' <span class="warn">full</span>' : t[2] === 'looked' ? ' <span class="dim">only looked</span>' : ''}</div>` : ''; }).join('') + '</div>' : ''}<div class="dim">Spent today: ${money(i.spent)}${i.money === null ? '' : ' · ' + money(i.money) + (/ of /.test(i.kind) ? ' each' : '') + ' left'}</div>`;
    else { const r = i.room, o = stu(r.owner);
      el.innerHTML = `<button class="btn sm x" data-act="inspClose">✕</button><b class="t">${esc(V.ALL[r.type].name)} <span class="dim">floor ${r.floor}</span></b><span style="color:${o ? colorOf(o) : '#fff'}">${o ? esc(o.name) : ''}</span>
        ${E.HOMES.includes(r.type) ? `<div><b>${i.living}</b> ${i.living === 1 ? 'person lives' : 'people live'} here. ${i.inside} at home now.</div>` : ''}<div>Today so far: <b>${i.visits}</b> ${E.HOMES.includes(r.type) ? 'paid rent' : 'customers'} · <b class="gold">${money(i.income)}</b> · ${i.inside} of ${i.seats} places taken${i.full ? ' · <span class="warn">' + i.full + ' found it full</span>' : ''}</div>
        <div>Mood today: ${i.mood === null ? 'no customers yet' : face(i.mood) + ' (' + Math.round(i.mood * 100) + ' of 100)'} <span class="dim">· reputation ${r.rep}</span></div>${i.says.map(t => `<div class="say">“${esc(t)}”</div>`).join('')}`; }
  }
  let lastDay = null;                                               // kept in memory for a replay: the tower as it was, the day's plan and its report
  /* events chosen by the teacher come first, otherwise the day decides. The very first day of a class is quiet. */
  function planEvents(c, vip) {
    const f = window.__evForce, want = f !== undefined ? f : c.nextEv.length ? c.nextEv.filter(k => k !== 'quiet') : null; if (!want && (!c.settings.events || !c.day)) return [];
    return E.pickEvents(c.rooms, { seed: window.__seed || 1 + Math.floor(Math.random() * 4294967290), season: c.season, wx: climateOf(c).wx, last: c.lastEv, vip, want });
  }
  function openEvents() {
    const c = cur(); if (!c) return; const on = c.nextEv, quiet = on.includes('quiet');
    modal(`<h2>Events</h2><p>${c.settings.events ? 'On most days the tower chooses one or two events by itself. Some days are quiet.' : 'Events only happen when you choose them here.'} Pick up to two for the next day, or a quiet day.</p>
      <div class="evs">${Object.keys(E.EVENTS).filter(k => !E.EVENTS[k].old).map(k => { const e = E.EVENTS[k], dry = E.dryFor(k, climateOf(c).wx), ok = dry && E.eventFits(k, c.rooms); return `<button class="btn ev ${on.includes(k) ? 'on' : ''}" data-act="pickEv" data-k="${k}" ${ok ? '' : 'disabled'}><b>${e.icon} ${e.name}</b><small>${ok ? e.does : !dry ? 'Needs sunny or normal weather.' : e.floors ? 'Needs a tower with ' + e.floors + ' floors.' : 'Needs a ' + e.need.filter(t => V.ALL[t]).slice(0, 3).map(t => V.ALL[t].name.toLowerCase()).join(' or ') + '.'}</small></button>`; }).join('')}</div>
      <p class="dim tip">Events change who comes and what people want. They never damage a room or take money away.</p>
      <div class="row end"><button class="btn sm ${c.settings.events ? 'on' : ''}" data-act="autoEv">Automatic events: ${c.settings.events ? 'on' : 'off'}</button><button class="btn sm ${quiet ? 'on' : ''}" data-act="pickEv" data-k="quiet">Quiet next day</button><span class="grow"></span><button class="btn primary" data-act="close">Close</button></div>`, 'wide');
  }
  function pickEv(k) { const c = cur(), i = c.nextEv.indexOf(k); if (i >= 0) c.nextEv.splice(i, 1); else if (k === 'quiet') c.nextEv = ['quiet']; else { c.nextEv = c.nextEv.filter(x => x !== 'quiet').slice(-1); c.nextEv.push(k); } save(); }
  function playDay() {
    const c = cur(); if (!c || V.running()) return;
    if (c.run) return finishInterrupted();
    if (!c.rooms.length) return toast('Build at least one room first.');
    if (mergeDisk()) { render(); return toast('This class was changed in another window. That version is shown now, press Play again.'); }
    placing = null; const best = c.students.map(s => ({ s, r: V.bestRoom(s.id) })).filter(x => x.r), force = window.__vipForce, inspect = !!c.inspect;
    /* promised visits come first, oldest first. Those who do not fit stay in the queue for the next day. */
    const promised = c.vipQ.map(q => { const x = best.find(b => b.s.id === q.sid); return x && { sid: q.sid, rid: x.r.id, ms: q.ms.slice() }; }).filter(Boolean).slice(0, inspect ? STAR_ROOMS : 4);
    const plan = inspect ? inspectionPlan(c, best, promised.map(p => p.rid)) : promised.map(p => p.rid);
    const vip = inspect || (force !== undefined ? !!force : promised.length > 0 || Math.random() < 0.25);             // GUESS: Mr. James comes on 1 day in 4, and always when a visit is promised
    c.run = { id: uid(), tab: TAB, at: Date.now(), day: c.day, seed: window.__seed || 1 + Math.floor(Math.random() * 4294967290), season: c.season, wx: [[0, climateOf(c).wx, c.season]], buzz: buzzOf(c), infra: infraOf(c), ev: planEvents(c, vip), vip, inspect, gold: c.rooms.filter(r => V.roomOpts(r).gold).map(r => r.id), vipPlan: plan, promised: vip ? promised : [] };
    c.lastEv = c.run.ev.map(e => e.k); c.nextEv = []; keepInfra(c); const run = c.run, code = c.code, film = JSON.parse(JSON.stringify({ code, season: c.season, stars: c.stars, students: c.students, rooms: c.rooms }));
    save(); if (cur() !== c || c.run !== run) return;
    runDay(run, c.settings.dayLen, res => { const rep = settle(code, run.id, res); if (rep) lastDay = { code, film, run, rep }; render(); if (rep) showDayReport(rep); });
  }
  function replayDay() {
    const d = lastDay, c = cur(); if (!d || !c || V.running() || d.code !== c.code) return;
    V.setClass(d.film); filming = true; runDay(d.run, c.settings.dayLen, () => { filming = false; render(); showDayReport(Object.assign({}, d.rep, { again: true })); });
  }
  function runDay(run, len, done) {
    const inspect = run.inspect; closeModal(); $('#hud').hidden = false; $('#clock').textContent = '06:00'; S.play('morning');
    const banner = (txt, ms) => { const el = $('#banner'); el.textContent = txt; el.hidden = false; clearTimeout(banner.t); banner.t = setTimeout(() => { el.hidden = true; }, ms); };
    const hm = h => String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 6) * 10).padStart(2, '0');
    const onEvent = (type, data) => {
      if (type === 'event') { banner(data.def.icon + ' ' + data.def.name + '. ' + data.def.say, 5000); return; } if (type === 'talk') return; if (type === 'pay') S.play('coin');
      else if (type === 'hour') { if (data === 18) S.play('evening'); }
      else if (type === 'vipComing') { S.play('vipComing'); banner(inspect ? '★ Tower inspection! Mr. James is coming at ' + hm(data) + ' to rate the whole tower.' : '★ Mr. James is coming at ' + hm(data) + '! Will he like your rooms?', 7000); }
      else if (type === 'vipHere') { S.play('vipHere'); banner('★ Mr. James has arrived with his team!', 4000); }
      else S.play(type);
    };
    let crowdT = 0, evHtml = ''; const drawEvs = () => { const h = V.events().map(e => `<span class="${e.on ? 'on' : ''}">${e.icon} ${e.name} <small>${hm(e.h)} to ${hm(Math.min(23.9, e.to))}</small></span>`).join(''); if (h !== evHtml) { evHtml = h; $('#evBar').innerHTML = h; } $('#evBar').hidden = !h; };
    V.startDay(Object.assign({}, run, { len, onEvent, onTick: (hour, total, cash, people, made) => { const now = Date.now(); if (now - crowdT > 400) { crowdT = now; S.crowd(people); } const h = Math.min(23.99, hour); $('#clock').textContent = String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 6) * 10).padStart(2, '0'); $('#hudVis').textContent = made + ' people · ' + total + ' visits · ' + money(cash) + ' sales'; drawEvs(); drawInsp(); } }),
      res => { $('#hud').hidden = true; $('#insp').hidden = true; $('#banner').hidden = true; $('#evBar').hidden = true; S.crowd(0); S.play('dayEnd'); done(res); });
    render();
  }
  /* The class screen may be mirrored, so this shows good news only. Everything else is behind the teacher notes button, which is always there. */
  const star = n => '★'.repeat(n);
  const goodRows = rows => { const l = rows.filter(r => complimentsFor(r.today)).sort((a, b) => b.today - a.today); return l.length ? `<table class="st"><tr><th>Student</th><th>Points today</th><th>Compliments</th></tr>${l.map(r => `<tr style="--sc:${r.color}"><td><span class="dot" style="display:inline-block;vertical-align:middle"></span> <b>${esc(r.name)}</b></td><td class="gold"><b>+${r.today}</b></td><td class="gold">${complimentsFor(r.today) ? star(complimentsFor(r.today)) + ' ' + complimentsFor(r.today) : ''}</td></tr>`).join('')}</table>` : '<p class="dim">No compliments in this lesson. All totals are in the teacher notes.</p>'; };
  function openEndSession() {
    const c = cur(); if (!c) return;
    const willReset = c.settings.cadence && c.sinceReset + 1 >= c.settings.cadence, rows = c.students.map(s => ({ name: s.name, color: colorOf(s), today: s.today }));
    modal(`<h2>End lesson ${c.session}?</h2><p class="dim">Compliments from today’s totals so far. Everyone’s total is in the teacher notes. The lesson is still open, so you can go back and change points.</p>${goodRows(rows)}
      <p class="dim tip">Compliments come from the final total: 10 or 11 is one, 12 to 14 is two, 15 or more is three. Mr. James decides.</p>
      ${willReset ? `<p class="warn">Automatic reset is due: <b>${RESETS[c.settings.resetMode][0]}</b>. ${RESETS[c.settings.resetMode][1]}</p>` : ''}
      <div class="row end"><button class="btn sm" data-act="notes" data-n="now">Teacher notes…</button><span class="grow"></span><button class="btn" data-act="close">Stay in the lesson</button><button class="btn primary" data-act="endGo" data-n="${c.session}">End lesson and save</button></div>`, 'mid');
  }
  function endGo(n) {
    const sum = endSession(n); if (!sum) return;
    lastDay = null; placing = null; atHome = true; selId = null; render();
    modal(`<h2>Lesson ${sum.session} of ${esc(sum.code)} is ${saveErr ? 'ended, but not saved' : 'saved'}</h2>${saveErr ? `<p class="warn">${esc(saveErr)} Open the class and export a backup before you close this page.</p>` : ''}<p>${sum.built} room${sum.built === 1 ? '' : 's'} built or upgraded · ${sum.rooms} rooms in the tower.</p>${goodRows(sum.rows)}
      ${sum.reset ? `<p class="warn">Reset done: ${RESETS[sum.reset][0]}.</p>` : ''}
      <div class="row end">${sum.back ? `<button class="btn" data-act="reopen" data-pid="${sum.back}" title="Puts everything back as it was before the lesson ended">Reopen this lesson</button>` : ''}<span class="grow"></span><button class="btn primary" data-act="goHome">Back to the class list</button></div>`, 'narrow');
  }
  /* private: asks first, because the screen may be shared */
  function openNotes(n, sure) {
    const c = cur(); if (!c) return; const back = n === 'now' ? 'endSession' : 'pastOpen';
    if (!sure) return modal(`<h2>Teacher notes</h2><p>These notes are private. Check that the class cannot see this screen first.</p><div class="row end"><button class="btn" data-act="${back}">Back</button><button class="btn primary" data-act="notesGo" data-n="${n}">Show the notes</button></div>`, 'narrow');
    const h = n === 'now' ? { session: c.session, rows: c.students } : c.history[Number(n)]; if (!h) return;
    const word = t => (reviewFor(t) === 'strike' ? 'Strike review' : reviewFor(t) === 'warning' ? 'Warning review' : complimentsFor(t) ? complimentsFor(t) + ' compliment' + (complimentsFor(t) > 1 ? 's' : '') : '');
    modal(`<h2>Teacher notes · lesson ${h.session}</h2><table class="st"><tr><th>Student</th><th>Total</th><th>To review</th></tr>${h.rows.slice().sort((a, b) => a.today - b.today).map(r => `<tr><td>${esc(r.name)}</td><td>${signed(r.today)}</td><td>${word(r.today)}</td></tr>`).join('')}</table>
      <p class="dim tip">−5 to −9 suggests a warning review, −10 or lower a strike review. Nothing happens by itself. You decide.${n === 'now' ? ' The lesson is still open, so a student can still recover.' : ''}</p><div class="row end"><button class="btn primary" data-act="${back}">Hide the notes</button></div>`, 'narrow');
  }
  function openPast() {
    const c = cur(); if (!c) return;
    modal(`<h2>Past lessons · ${esc(c.code)}</h2><div class="list">${c.history.map((h, i) => { const good = h.rows.filter(r => complimentsFor(r.today)); return `<div class="lrow"><div class="grow"><b>Lesson ${h.session}</b> <span class="dim">${new Date(h.at).toLocaleDateString()}</span><br><span class="dim">${good.length ? good.map(r => esc(r.name) + ' ' + star(complimentsFor(r.today))).join(', ') : 'no compliments'}</span></div><button class="btn sm" data-act="notes" data-n="${i}">Teacher notes…</button></div>`; }).reverse().join('') || '<p class="dim">No finished lessons yet.</p>'}</div><div class="row end"><button class="btn" data-act="settings">Back</button></div>`, 'narrow');
  }
  function openRestore() {
    const l = readRestore(), one = cur() && cur().code, rows = l.filter(p => !one || p.code === one);
    modal(`<h2>Restore points${one ? ' · ' + esc(one) : ''}</h2><p class="dim">A copy of a class is kept here before a lesson ends, a reset, an import, a removed student or a deleted class, and the first time you open a class each day. The newest 4 of each class are kept, on this PC only.</p>
      <div class="list">${rows.map(p => { let n = ''; try { const c = JSON.parse(p.json); n = c.students.length + ' students · ' + c.rooms.length + ' rooms · lesson ' + c.session + ', day ' + c.day; } catch (e) { n = 'cannot be read'; } return `<div class="lrow"><div class="grow"><b>${esc(p.code)}</b> ${esc(p.why)}<br><span class="dim">${new Date(p.at).toLocaleString()} · ${n}</span></div><button class="btn sm" data-act="restoreAsk" data-pid="${p.id}">Go back to this</button></div>`; }).join('') || '<p class="dim">None yet.</p>'}</div>
      <div class="row end"><button class="btn" data-act="${one ? 'settings' : 'classes'}">Back</button></div>`);
  }
  function openSaveInfo() {
    const c = cur(), db0 = !!db;
    modal(`<h2>Where is my class saved?</h2>${saveErr ? `<p class="warn"><b>Not saved.</b> ${esc(saveErr)} Your work is only in this open window.</p>` : `<p>Last saved on this PC: <b>${savedAt ? new Date(savedAt).toLocaleTimeString() : 'nothing new yet'}</b></p>`}
      <p><b>This PC:</b> every click is saved in this browser. Another browser or computer cannot see it, and clearing browser data removes it.</p>
      <p><b>Cloud:</b> ${PREVIEW ? 'switched off in this preview. Your real classes are not touched.' : db0 ? 'on. Each class is also saved to your account. If two computers changed the same class, the newest is used and the other is kept as a restore point.' : 'not available on this page. Use a backup file to move a class.'}</p>
      <div class="row end">${c ? '<button class="btn" data-act="exportOpen">Export a backup…</button>' : ''}<button class="btn primary" data-act="close">Close</button></div>`, 'narrow');
  }
  function openGive(r) {
    const c = cur(); modal(`<h2>New owner for ${isOffice(r.type) ? '' : 'the '}${esc(V.ALL[r.type].name)}</h2><p class="dim">The new owner gets its profit from the next day on. No money changes hands.</p><div class="row wrap">${c.students.filter(s => s.id !== r.owner).map(s => `<button class="btn" style="border-left:8px solid ${colorOf(s)}" data-act="giveGo" data-rid="${r.id}" data-id="${s.id}">${esc(s.name)}</button>`).join('')}</div><div class="row end"><button class="btn" data-act="close">Cancel</button></div>`, 'narrow');
  }
  function openRemove(s) {
    const c = cur(), n = c.rooms.filter(r => r.owner === s.id).length;
    modal(`<h2>Remove ${esc(s.name)}?</h2><p>${n ? 'What happens to their ' + n + ' room' + (n === 1 ? '' : 's') + '?' : 'They own no rooms.'} A restore point is kept.</p>
      ${n && c.students.length > 1 ? `<div class="row wrap"><span class="dim">Give the rooms to</span><select id="remTo" class="in">${c.students.filter(x => x !== s).map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select><button class="btn primary" data-act="remGo" data-id="${s.id}" data-how="give">Give and remove</button></div>` : ''}
      <div class="row end"><button class="btn" data-act="roster">Cancel</button><button class="btn danger" data-act="remGo" data-id="${s.id}" data-how="drop">${n ? 'Remove the rooms too' : 'Remove'}</button></div>`, 'narrow');
  }
  function removeStudent(s, to) {
    const c = cur(); restorePoint(c, 'Before removing ' + s.name);
    for (const r of c.rooms.filter(x => x.owner === s.id)) if (to) transferRoom(c, r, to); else c.rooms = c.rooms.filter(x => x !== r);
    c.students = c.students.filter(x => x !== s); c.vipQ = c.vipQ.filter(q => q.sid !== s.id); c.log = c.log.filter(e => e.sid !== s.id); if (selId === s.id) selId = null; checkGoal(false); save();
  }
  /* made-up names only */
  function loadDemo() {
    const old = store.classes.DEMO; if (old) restorePoint(old, 'Before a new demo');
    const c = newClass('DEMO'); c.students = ['Emi', 'Grace', 'Finn', 'Hiro', 'Chloe', 'Leo', 'Nora', 'Sam', 'Ivy', 'Max', 'Zoe', 'Kai'].map((n, i) => newStudent(n, i)); c.session = 3; c.day = 6;
    const plan = ['cafe', 'office', 'shop', 'bookshop', 'restaurant', 'office', 'cafe', 'shop', 'office', 'cafe', 'restaurant', 'office', 'bookshop', 'gym', 'arcade', 'cinema', 'hotel', 'hotel', 'spa', 'restaurant', 'bakery', 'cafe', 'gym', 'arcade', 'hotel', 'hotel', 'observatory', 'apartment', 'apartment', 'store', 'icecream', 'fastfood', 'florist', 'pcbang', 'bowling']; c.stars = 2;
    plan.forEach((t, i) => { const T = V.ALL[t], s = c.students[i % 12], lm = !!V.LANDMARKS[t], lv = lm ? 3 : 1 + (i % 5 === 4 ? 1 : 0) + (i === 4 ? 1 : 0); if (lm) s.b.landmark++; c.rooms.push({ id: uid(), owner: s.id, type: t, level: lv, minors: lm ? 0 : i % 3, floor: 1 + Math.floor(i / 8), slot: i % 8, visits: 0, spent: T.cost, last: 0, lastV: 0, rep: 60, cond: 88 - i, fb: [], fbSeason: 0, res: t === 'apartment' ? 4 : undefined, style: t === 'restaurant' && lv >= 2 ? 'italian' : undefined, nm: Object.keys(E.NAMES)[i % 24] }); if (lm) delete c.rooms[c.rooms.length - 1].nm; });
    c.students.forEach((s, i) => { s.money = 150 + (i * 130) % 700; s.points = 9 + (i * 5) % 14; });
    store.classes.DEMO = c; store.deleted = store.deleted.filter(x => x !== 'DEMO'); store.current = 'DEMO'; atHome = false; selId = null; save(c); render(); closeModal(); toast('Demo class with made-up names. Try +1, Build and Play.');
  }
  function openStartOver() {
    const c = cur(); if (!c) return;
    modal(`<h2>Start over · ${esc(c.code)}</h2><p class="dim">Choose what to clear. Names always stay, and a restore point is kept.</p>
      ${Object.keys(RESETS).map(k => `<button class="choice" data-act="resetGo" data-v="${k}"><b>${RESETS[k][0]}</b><span>${RESETS[k][1]}</span></button>`).join('')}
      <div class="row end"><button class="btn primary" data-act="close">Cancel, keep everything</button></div>`, 'narrow');
  }
  function openSettings() {
    const c = cur(); if (!c) return openClasses();
    const s = c.settings, opt = (f, v, label) => `<button class="btn sm ${String(s[f]) === String(v) ? 'on' : ''}" data-act="setOpt" data-f="${f}" data-v="${v}">${label}</button>`;
    modal(`<h2>Settings · ${esc(c.code)}</h2>
      <div class="fl"><span>Automatic reset</span><div class="row tight wrap">${opt('cadence', 1, 'Every lesson')}${opt('cadence', 2, 'Every 2 lessons')}${opt('cadence', 3, 'Every 3 lessons')}${opt('cadence', 0, 'Only when I choose')}</div></div>
      <div class="fl"><span>A reset clears</span><div class="row tight wrap">${Object.keys(RESETS).map(k => opt('resetMode', k, RESETS[k][0])).join('')}</div></div>
      <div class="fl"><span>Season and weather</span><div class="row tight wrap"><button class="btn sm" data-act="climateShow">${E.SEASONS[c.season]}, ${E.wxOf(climateOf(c).wx).name.toLowerCase()} · Change…</button><span class="dim">Automatic, or your own choice for this class</span></div></div>
      <div class="fl"><span>A day lasts</span><div class="row tight wrap">${opt('dayLen', 60, '60 seconds')}${opt('dayLen', 75, '75 seconds')}${opt('dayLen', 90, '90 seconds')}<span class="dim">Same result, faster or slower to watch</span></div></div>
      <div class="fl"><span>Extra days</span><div class="row tight wrap">${opt('buzz', 1, 'Crowd follows new points')}${opt('buzz', 0, 'Always a full crowd')}<span class="dim">The first day of a lesson is always full</span></div></div>
      <div class="fl"><span>Repairs</span><div class="row tight wrap">${opt('fix', 0, 'By hand')}${opt('fix', 1, 'Automatic overnight')}<span class="dim">Worn rooms are repaired when the owner can pay</span></div></div>
      <div class="fl"><span>Effects</span><div class="row tight wrap"><button class="btn sm ${store.lowFx ? '' : 'on'}" data-act="setFx" data-v="0">Full</button><button class="btn sm ${store.lowFx ? 'on' : ''}" data-act="setFx" data-v="1">Simple (slow PC)</button><span class="dim">Changes the picture only, never the money</span></div></div>
      <div class="fl"><span>Sound</span><div class="row tight wrap"><button class="btn sm ${store.sound ? 'on' : ''}" data-act="setSnd" data-v="1">On</button><button class="btn sm ${store.sound ? '' : 'on'}" data-act="setSnd" data-v="0">Off</button></div></div>
      <div class="fl"><span>Listen</span><div class="row tight wrap"><button class="btn sm" data-act="hear" data-v="register">Cash register</button><button class="btn sm" data-act="hear" data-v="build">Building</button><button class="btn sm" data-act="hear" data-v="crowd">Crowd, 5 seconds</button><button class="btn sm" data-act="hear" data-v="coin">Coin</button></div></div>
      <div class="fl"><span>New: morning bell</span><div class="row tight wrap"><button class="btn sm" data-act="hear" data-v="morning1">1 School bell (in game)</button><button class="btn sm" data-act="hear" data-v="morning2">2 Morning Mood</button></div></div>
      <div class="fl"><span>New: evening bell</span><div class="row tight wrap"><button class="btn sm" data-act="hear" data-v="evening1">1 Going Home (in game)</button><button class="btn sm" data-act="hear" data-v="evening2">2 Auld Lang Syne</button></div></div>
      <div class="fl"><span>New: Mr. James</span><div class="row tight wrap"><button class="btn sm" data-act="hear" data-v="heremix1">Voice + fanfare 1 (in game)</button><button class="btn sm" data-act="hear" data-v="heremix2">Voice + fanfare 2</button><button class="btn sm" data-act="hear" data-v="here1">Voice only 1</button><button class="btn sm" data-act="hear" data-v="here2">Voice only 2</button><button class="btn sm" data-act="hear" data-v="vip1">Fanfare only (old)</button></div></div>
      <div class="fl"><span>New: Italian chef</span><div class="row tight wrap"><button class="btn sm" data-act="hear" data-v="chef_italian">Take 1 (in game)</button><button class="btn sm" data-act="hear" data-v="chef_italian2">Take 2</button></div></div>
      <div class="fl"><span>New: fine dining chef</span><div class="row tight wrap"><button class="btn sm" data-act="hear" data-v="chef_fine">Take 1 (in game)</button><button class="btn sm" data-act="hear" data-v="chef_fine2">Take 2</button></div></div>
      <div class="fl"><span>New: burger chef</span><div class="row tight wrap"><button class="btn sm" data-act="hear" data-v="chef_burger">Take 1 (in game)</button><button class="btn sm" data-act="hear" data-v="chef_burger2">Take 2</button></div></div>
      <div class="fl"><span>New: pizza chef</span><div class="row tight wrap"><button class="btn sm" data-act="hear" data-v="chef_pizza">Take 1 (in game)</button><button class="btn sm" data-act="hear" data-v="chef_pizza2">Take 2</button></div></div>
      <div class="fl"><span>New: seafood chef</span><div class="row tight wrap"><button class="btn sm" data-act="hear" data-v="chef_seafood">Take 1 (in game)</button><button class="btn sm" data-act="hear" data-v="chef_seafood2">Take 2</button></div></div>
      <div class="fl" ${store.sound ? '' : 'style="opacity:.45"'}><span>Volume</span><div class="row tight wrap">${[[0.3, 'Quiet'], [0.6, 'Normal'], [1, 'Loud']].map(v => `<button class="btn sm ${store.vol === v[0] ? 'on' : ''}" data-act="setVol" data-v="${v[0]}">${v[1]}</button>`).join('')}</div></div>
      <h3>Lessons and saves</h3><p class="dim">This class saves by itself after every click. A backup lets you keep a copy or move the class to another computer.</p>
      <div class="row wrap"><button class="btn" data-act="exportOpen">Export this class…</button><button class="btn" data-act="importOpen">Import…</button><button class="btn" data-act="restoreOpen">Restore points…</button><button class="btn" data-act="pastOpen">Past lessons…</button>
        <button class="btn" data-act="speedTest" title="Checks how smoothly this computer runs a busy day">Speed test</button><span class="grow"></span><button class="btn danger" data-act="startOver">Start over…</button></div>
      <div class="row end"><button class="btn primary" data-act="close">Done</button></div>`);
  }
  function speedTest() {
    if (V.running()) return; closeModal(); toast('Speed test: a busy 9-floor tower for 5 seconds…');
    V.speedTest(res => {
      const verdict = res.fps >= 45 ? 'Smooth. Full effects are fine on this computer.' : res.fps >= 25 ? 'Usable, a little choppy. Consider Simple effects in Settings.' : 'Slow. Switch Effects to Simple in Settings.';
      modal(`<h2>Speed test result</h2><p class="big"><span class="gold">${res.fps}</span> frames per second</p><p>${verdict}</p>
        <p class="dim">Longest single pause: ${res.worst} ms · effects: ${store.lowFx ? 'Simple' : 'Full'} · screen ${window.innerWidth}×${window.innerHeight}</p>
        <div class="row end"><button class="btn" data-act="speedTest">Run again</button><button class="btn primary" data-act="settings">Back to settings</button></div>`, 'narrow');
      render();
    });
  }
  let downloads = null;
  function openExport() {
    const c = cur(); if (!c) return;
    modal(`<h2>Export ${esc(c.code)}</h2><p class="dim">Copy this text into a file or note to keep a backup. Import it later from Settings.</p><textarea id="expTxt" class="in area" rows="10" readonly></textarea>
      <div class="row end"><button class="btn primary" data-act="expCopy">Copy</button>${downloads ? '<button class="btn" data-act="expFile">Download file</button>' : ''}<button class="btn" data-act="close">Close</button></div>`);
    $('#expTxt').value = JSON.stringify({ app: 'h9-tower', v: 2, savedAt: new Date().toISOString(), students: c.students.length, rooms: c.rooms.length, class: c }, null, 1);
  }
  function openImport() {
    const c = cur();
    modal(`<h2>Import</h2><p class="dim">Paste an exported class, or choose its file. A plain list of names (one per line) is added to the roster. A Habit Nine Kingdoms export brings in its names only. Older Highrise Homeroom exports work too.</p>
      <textarea id="impTxt" class="in area" rows="8" placeholder="Paste here"></textarea>
      <div class="row wrap"><input type="file" id="impFile" accept=".json,.txt,application/json,text/plain"><label class="dim">Into class <input id="impCode" class="in short" maxlength="12" value="${c ? esc(c.code) : ''}" placeholder="code"></label></div>
      <div class="row end"><button class="btn" data-act="${c ? 'close' : 'classes'}">Cancel</button><button class="btn primary" data-act="impGo">Import</button></div>`);
    $('#impFile').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { $('#impTxt').value = String(r.result); sniff(); }; r.readAsText(f); });
    $('#impTxt').addEventListener('input', sniff);
  }
  function parseImport(text) {
    if (!/^\s*[{[]/.test(text)) return null;                          // plain names
    let o = null; try { o = JSON.parse(text); } catch (e) { return { err: 'This backup is not complete or was changed, so it cannot be read. Nothing was imported. Copy the whole file and try again.' }; }
    const k = o && o.class ? o.class : o;
    if (k && Array.isArray(k.heroes) && !k.students) return { names: k.heroes.map(h => h && h.name).filter(Boolean), code: cleanCode(k.code) };   // RPG export
    if (!k || !Array.isArray(k.students) || !Array.isArray(k.rooms) || !cleanCode(k.code)) return { err: 'This is not an H9 Tower backup. Nothing was imported.' };
    const info = {}, c = normalizeClass(k, info); if (!c) return { err: 'This backup could not be read. Nothing was imported.' };
    const lost = k.students.length - c.students.length;
    if (o.app === 'h9-tower' && (o.students !== k.students.length || o.rooms !== k.rooms.length)) return { err: 'Part of this backup is missing. Nothing was imported.' };
    return { cls: c, code: c.code, warn: (info.dropped ? info.dropped + ' room' + (info.dropped === 1 ? '' : 's') + ' could not be read and will be left out. ' : '') + (lost ? lost + ' student' + (lost === 1 ? '' : 's') + ' could not be read or did not fit. ' : '') };
  }
  function sniff() { const p = parseImport($('#impTxt').value); if (p && p.code && !$('#impCode').value) $('#impCode').value = p.code; }
  function doImport() {
    const text = $('#impTxt').value.trim(), code = cleanCode($('#impCode').value);
    if (!text) return toast('Paste something to import first.');
    if (!code) return toast('Type the class code to import into.');
    const p = parseImport(text); if (p && p.err) return toast(p.err);
    const go = () => {
      if (V.running()) return; if (store.classes[code]) restorePoint(store.classes[code], 'Before an import');
      if (p && p.cls) { p.cls.code = code; p.cls.syncAt = store.classes[code] ? store.classes[code].syncAt : 0; store.classes[code] = p.cls; }
      else {
        if (!store.classes[code]) store.classes[code] = newClass(code);
        if (!addNames(store.classes[code], p ? p.names.join('\n') : text)) { toast('Nothing to import: no names found, or the class is full.'); return; }
      }
      store.deleted = store.deleted.filter(x => x !== code); store.current = code; atHome = false; selId = null; save(); render(); closeModal(); toast('Imported into class ' + code + '.');
    };
    const sum = c => `${c.students.length} students, ${c.rooms.length} rooms, lesson ${c.session}, day ${c.day}${c.updatedAt ? ', saved ' + new Date(c.updatedAt).toLocaleString() : ''}`;
    const old = store.classes[code];
    if (p && p.cls && (old || p.warn)) askConfirm((old ? 'Replace class ' : 'Import class ') + esc(code) + '?', `<p>Backup: <b>${sum(p.cls)}</b></p>${old ? `<p>In H9 Tower now: <b>${sum(old)}</b></p><p class="warn">Importing replaces the roster, points and tower of ${esc(code)}. The version you have now is kept as a restore point.</p>` : ''}${p.warn ? '<p class="warn">' + esc(p.warn) + '</p>' : ''}`, old ? 'Replace' : 'Import', go, !!old); else go();
  }

  /* ================= clicks ================= */
  /* while a day runs, nothing may change the rooms, the roster, the class or the save under it. Points, sound and effects stay open. */
  const LOCKED = new Set(['classes', 'goHome', 'switchClass', 'createClass', 'delClass', 'roster', 'bulkAdd', 'delStudent', 'remGo', 'guest', 'build', 'buildKind', 'buildGo', 'upgrade', 'setStyle', 'pickStyle', 'repair', 'repairWorn', 'away', 'callGo', 'proof', 'placeGo', 'pickName', 'nameGo', 'removeRoom', 'giveOpen', 'giveGo', 'endSession', 'endGo', 'setOpt', 'speedTest', 'startOver', 'resetGo', 'importOpen', 'impGo', 'restoreOpen', 'restoreAsk', 'reopen', 'demo', 'replay', 'confirmOk']);
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-act]'); if (!t) return;
    const act = t.dataset.act, c = cur(), s = t.dataset.id ? stu(t.dataset.id) : null, room = t.dataset.rid && c ? c.rooms.find(r => r.id === t.dataset.rid) : null;
    if (V.running() && LOCKED.has(act)) return toast('Wait for the day to end, or press Skip to night.');
    const entry = t.dataset.eid && c ? c.log.find(x => x.id === t.dataset.eid) : null;
    switch (act) {
      case 'veil': if (e.target === t && cur()) closeModal(); break;
      case 'close': if (cur()) closeModal(); else openClasses(); break;
      case 'confirmOk': { const cb = confirmCb; confirmCb = null; closeModal(); if (cb) cb(); break; }
      case 'classes': placing = null; render(); openClasses(); break;
      case 'goHome': placing = null; atHome = true; selId = null; render(); openClasses(); break;
      case 'switchClass': placing = null; store.current = t.dataset.code; atHome = false; selId = null; saveLocal(); closeModal(); render(); enterClass(); break;
      case 'createClass': createClass(); break;
      case 'delClass': { const code = t.dataset.code; askConfirm('Delete class ' + esc(code) + '?', '<p class="warn">This deletes the roster, points and tower of ' + esc(code) + '. A restore point is kept on this PC.</p>', 'Delete', () => { restorePoint(store.classes[code], 'Before it was deleted'); delete store.classes[code]; delete known[code]; store.deleted.push(code); dirty.delete(code); if (store.current === code) { store.current = null; atHome = true; } saveLocal(); scheduleCloud(); render(); openClasses(); }, true); break; }
      case 'roster': if (!V.running() && c) keepInfra(c); openRoster(); break;
      case 'team': if (!V.running()) openTeam(); break;
      case 'events': if (!V.running()) openEvents(); break;
      case 'pickEv': pickEv(t.dataset.k); render(); openEvents(); break;
      case 'autoEv': cur().settings.events = cur().settings.events ? 0 : 1; save(); openEvents(); break;
      case 'newsPage': if (news) { news.page = t.dataset.p; showDayReport(news.rep, news.page); } break;
      case 'bulkAdd': { const n = addNames(c, $('#bulkTxt').value); if (!n) return toast('Type at least one name.'); save(); render(); openRoster(); break; }
      case 'delStudent': if (s) openRemove(s); break;
      case 'remGo': if (s) { const to = t.dataset.how === 'give' ? stu($('#remTo').value) : null; if (t.dataset.how === 'give' && !to) break; removeStudent(s, to); render(); openRoster(); } break;
      case 'guest': if (s) { s.guest = !s.guest; checkGoal(true); save(); render(); openRoster(); } break;
      case 'undoLast': undoEntry(lastUndo(c)); break;
      case 'openLog': openLog(); break;
      case 'undoOne': if (entry) { closeModal(); undoEntry(entry); if (!$('#modalRoot').firstChild) openLog(); } break;
      case 'undoGo': closeModal(); if (entry && undoPoint(c, entry, t.dataset.how)) { S.play('undo'); render(); toast('The point is corrected.'); } break;
      case 'giveOpen': if (room) openGive(room); break;
      case 'giveGo': if (room && s && transferRoom(c, room, s)) { save(); render(); openRoom(room); toast(s.name + ' owns it now.'); } break;
      case 'endGo': endGo(Number(t.dataset.n)); break;
      case 'reopen': if (restoreGo(t.dataset.pid)) { closeModal(); render(); toast('The lesson is open again.'); } break;
      case 'notes': openNotes(t.dataset.n); break;
      case 'notesGo': openNotes(t.dataset.n, true); break;
      case 'pastOpen': openPast(); break;
      case 'restoreOpen': openRestore(); break;
      case 'restoreAsk': { const pid = t.dataset.pid; askConfirm('Go back to this copy?', '<p>The class becomes what it was then. The version you have now is kept as a restore point, so you can undo this.</p>', 'Go back', () => { if (restoreGo(pid)) { render(); enterClass(); toast('Done.'); } }); break; }
      case 'saveInfo': openSaveInfo(); break;
      case 'finishRun': closeModal(); finishInterrupted(true); break;
      case 'replay': replayDay(); break;
      case 'demo': loadDemo(); break;
      case 'select': if (e.target.closest('button')) break; selId = selId === t.dataset.id ? null : t.dataset.id; render(); break;
      case 'award': if (s) { e.stopPropagation(); award(s); } break;
      case 'unaward': if (s) unaward(s); break;
      case 'build': buildKind = 'all'; if (s) openBuild(s.id); break;
      case 'buildKind': buildKind = V.KINDS[t.dataset.k] ? t.dataset.k : 'all'; if (s) { const top = $('#modalRoot .modal').scrollTop; openBuild(s.id); $('#modalRoot .modal').scrollTop = top; } break;
      case 'buildGo': if (s) { S.play('place'); placing = { sid: s.id, type: t.dataset.type }; closeModal(); selId = null; render(); } break;
      case 'cancelPlace': placing = null; render(); break;
      case 'inspClose': V.clearInspect(); $('#insp').hidden = true; break;
      case 'upgrade': if (room && room.type === 'restaurant' && t.dataset.kind === 'major' && room.level === 1 && !t.dataset.style) { const o = stu(room.owner); if (o && o.money >= E.majorCost(room)) { openStyle(room, t.dataset.from, true); break; } }
        if (room && upgrade(room, t.dataset.kind)) { if (t.dataset.style && E.STYLES[t.dataset.style] && !room.style) { room.style = t.dataset.style; save(); } S.play(t.dataset.kind === 'minor' ? 'minor' : room.type === 'restaurant' && room.level === 2 ? 'chef' : 'major', room.style && 'chef_' + room.style); const o = stu(room.owner); render(); if (t.dataset.from === 'build' && o) openBuild(o.id); else openRoom(room); V.flash(room.id); toast(V.ALL[room.type].name + ': ' + (t.dataset.kind === 'minor' ? E.UPG[room.type].minor[room.minors - 1] : E.UPG[room.type].major[room.level - 2]) + '.'); } break;
      case 'setStyle': if (room && setStyle(room, t.dataset.style)) { if (room.type === 'shop') S.play('minor'); else S.play('chef', 'chef_' + room.style); render(); V.redraw(); openRoom(room); toast('New sign: ' + E.styleOf(room).sign + '.'); } break;
      case 'pickStyle': if (room) openStyle(room, 'room', false); break;
      case 'repair': if (room && repair(room)) { S.play('minor'); render(); V.redraw(); openRoom(room); } break;
      case 'stars': if (!V.running()) openStars(); break;
      case 'away': if (s) { s.away = !s.away; checkGoal(s.away); save(); render(); openStars(); } break;
      case 'callGo': if (callInspection()) { S.play('vipComing'); render(); closeModal(); toast('Mr. James will inspect the tower on the next day.'); } break;
      case 'repairWorn': { const sid = t.dataset.sid, q = repairWorn(sid); if (q.n) S.play('minor'); render(); V.redraw(); if (sid) openBuild(sid); toast(q.n ? q.n + ' room' + (q.n === 1 ? '' : 's') + ' repaired.' + (q.left ? ' ' + q.left + ' could not be paid yet.' : '') : 'Not enough money yet.'); break; }
      case 'proof': if (room && soundproof(room)) { S.play('minor'); render(); V.redraw(); openRoom(room); toast('Soundproof walls are in.'); } break;
      case 'placeGo': { const w = waiting; waiting = null; closeModal(); if (w && placing) placeRoom(w.floor, w.slot); break; }
      case 'pickName': if (room) openNames(room); break;
      case 'nameGo': if (room && nameRoom(room, t.dataset.k)) { S.play('minor'); closeModal(); render(); V.redraw(); V.flash(room.id); toast('It is now the ' + E.label(room) + '.'); } break;
      case 'view': V.setView(t.dataset.v); document.querySelectorAll('#views button').forEach(b => b.classList.toggle('primary', b.dataset.v === V.view())); renderLegend(); break;
      case 'removeRoom': if (room) askConfirm('Remove this ' + esc(V.ALL[room.type].name) + '?', '<p>The room is taken out of the tower. Half of the money spent on it (' + money((room.spent || 0) / 2) + ') goes back to the owner.</p>', 'Remove', () => { removeRoom(room); render(); }, true); break;
      case 'standings': openStandings(); break;
      case 'play': playDay(); break;
      case 'skip': V.skip(); break;
      case 'endSession': openEndSession(); break;
      case 'climateOpen': climateOpen = !climateOpen; if (climateOpen) WX.refresh(); renderClimate(); if (!climateOpen) $('#season').focus({ preventScroll: true }); break;
      case 'climateShow': closeModal(); climateOpen = true; WX.refresh(); renderClimate(); break;
      case 'climate': setClimate(t.dataset.f, t.dataset.v); break;
      case 'settings': openSettings(); break;
      case 'setOpt': c.settings[t.dataset.f] = t.dataset.f === 'resetMode' ? t.dataset.v : Number(t.dataset.v); save(); openSettings(); break;
      case 'setFx': store.lowFx = t.dataset.v === '1'; V.setLowFx(store.lowFx); saveLocal(); render(); openSettings(); break;
      case 'setSnd': store.sound = t.dataset.v === '1'; S.set(store.sound, store.vol); saveLocal(); openSettings(); S.play('point'); break;
      case 'hear': if (t.dataset.v === 'crowd') { S.crowd(80); setTimeout(() => { if (!V.running()) S.crowd(0); }, 5000); } else S.hear(t.dataset.v); break;
      case 'setVol': store.vol = Number(t.dataset.v); S.set(store.sound, store.vol); saveLocal(); openSettings(); S.play('coin'); break;
      case 'speedTest': speedTest(); break;
      case 'startOver': openStartOver(); break;
      case 'resetGo': { const m = t.dataset.v; askConfirm(RESETS[m][0] + '?', '<p class="warn">' + RESETS[m][1] + '</p>', 'Yes, ' + RESETS[m][0].toLowerCase(), () => { restorePoint(c, 'Before “' + RESETS[m][0] + '”'); doReset(c, m); lastDay = null; save(); render(); toast('Done: ' + RESETS[m][0] + '.'); }, true); break; }
      case 'exportOpen': openExport(); break;
      case 'expCopy': { const x = $('#expTxt'); x.select(); (navigator.clipboard ? navigator.clipboard.writeText(x.value) : Promise.reject()).then(() => toast('Copied.'), () => toast('Press Ctrl+C to copy.')); break; }
      case 'expFile': if (downloads) downloads.save({ filename: 'h9-tower-' + c.code + '.json', data: $('#expTxt').value }).then(() => toast('Saved.'), err => { if (!err || err.code !== 'declined') toast('Could not save the file. Use Copy instead.'); }); break;
      case 'importOpen': openImport(); break;
      case 'impGo': doImport(); break;
      case 'fullscreen': try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => toast('Press F11 for full screen.')); } catch (err) { toast('Press F11 for full screen.'); } break;
    }
  });
  document.addEventListener('change', e => {
    const id = e.target.dataset && e.target.dataset.rename, s = id && stu(id); if (!s) return;
    const v = e.target.value.trim().slice(0, 20); if (v) { s.name = v; save(); render(); } else e.target.value = s.name;
  });
  let waiting = null;
  function placeRoom(floor, slot) {
    const s = placing && stu(placing.sid), r = s ? build(s, placing.type, floor, slot) : null; if (!r) return toast('Click a green space, or press Cancel.');
    placing = null; S.play('build'); render(); V.ensureVisible(r); V.redraw(); V.flash(r.id); toast(s.name + ' built a ' + V.ALL[r.type].name + ' on floor ' + r.floor + '.'); openNames(r);
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && climateOpen && !$('#modalRoot').firstChild && !$('#timer')) { climateOpen = false; renderClimate(); $('#season').focus({ preventScroll: true }); } });
  document.addEventListener('pointerdown', e => { if (climateOpen && !e.target.closest('#climate, #season, #timer')) { climateOpen = false; renderClimate(); } });      // a click elsewhere puts the panel away
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && placing) { placing = null; render(); } });
  $('#cv').addEventListener('click', e => {
    const c = cur(); if (!c) return;
    const b = e.currentTarget.getBoundingClientRect();
    if (V.running()) { V.pick(e.clientX - b.left, e.clientY - b.top); drawInsp(true); return; }
    let h = V.hit(e.clientX - b.left, e.clientY - b.top);
    if (placing) {
      if (h && !canPlace(h.floor, h.slot, placing.type) && canPlace(h.floor, h.slot - 1, placing.type)) h = { floor: h.floor, slot: h.slot - 1 };      // the right half of a wide space
      if (!h || h.room || !canPlace(h.floor, h.slot, placing.type)) return toast('Click a green space, or press Cancel.');
      const near = E.noiseCheck(placing.type, h.floor, h.slot, c.rooms), T = V.ALL[placing.type];
      if (near.length) {                                            // a friendly warning, not a ban
        waiting = h; const who = n => { const o = stu(n.owner); return whose(`<b style="color:${o ? colorOf(o) : '#fff'}">${o ? esc(o.name) : '?'}</b>`, n.type, esc(E.low(n.type))); };
        return modal(`<h2>A noisy neighbour</h2><p>${T.noise > 0 ? `This ${esc(T.name.toLowerCase())} is noisy. It would cost ${near.map(who).join(' and ')} about 25% of ${near.length > 1 ? 'their' : 'its'} visitors.` : `This ${esc(T.name.toLowerCase())} needs quiet. ${near.map(who).join(' and ')} close to it ${near.length > 1 ? 'are' : 'is'} noisy, so it would lose about ${near.length > 1 ? 'a quarter for each' : '25%'} of its visitors.`}</p>
          <p class="dim">Talk about it, or pick another space. Either owner can also buy soundproof walls later for ${money(E.PROOF)}.</p><div class="row end"><button class="btn primary" data-act="close">Pick another space</button><button class="btn" data-act="placeGo">Build here anyway</button></div>`, 'narrow');
      }
      placeRoom(h.floor, h.slot); return;
    }
    if (h && h.room) openRoom(h.room); else if (h && selId) openBuild(selId);
  });

  /* ================= cloud save  =================
     Each class is one document, classes/<code>. The browser copy is used at once; the cloud copy wins only when newer.
     Nothing is written to the cloud before the first cloud read has answered. */
  let db = null, flushTimer = 0, flushing = false, flushAgain = false, retries = 0;
  let cloudState = 'local';
  function setCloud(state) {
    const el = $('#cloud'); if (state) cloudState = state; if (!el) return;
    const map = { connecting: ['…', 'Connecting to cloud save'], ok: ['☁ Saved', 'Saved to the cloud and on this PC'], saving: ['☁ Saving…', 'Saving'],
      local: ['💾 Saved on this PC', 'Saved in this browser only. Click to learn more.'], error: ['⚠ This PC only', 'Cloud save could not be reached. Saved in this browser; it will retry.'] };
    const m = saveErr ? ['⚠ NOT SAVED', saveErr] : map[cloudState]; el.textContent = m[0]; el.title = m[1]; el.className = 'btn chip ' + (saveErr ? 'bad' : cloudState);
    const b = $('#saveBar'); if (b) { b.hidden = !saveErr; if (saveErr) b.innerHTML = `<b>Your work is not being saved.</b> ${esc(saveErr)} <button class="btn sm" data-act="${cur() ? 'exportOpen' : 'saveInfo'}">${cur() ? 'Export a backup now' : 'What can I do?'}</button>`; }
  }
  function scheduleCloud() { if (!db) return; setCloud('saving'); clearTimeout(flushTimer); flushTimer = setTimeout(flush, 1200); }
  async function flush() {
    if (!db) return;
    if (flushing) { flushAgain = true; return; }
    flushing = true;
    try {
      for (const code of Array.from(dirty)) {
        const c = store.classes[code]; dirty.delete(code); if (!c) continue;
        const at = c.updatedAt;
        try {
          const ref = db.doc('classes/' + code), snap = ref.get ? await ref.get() : null, was = snap && (typeof snap.data === 'function' ? snap.data() : null), v = was && Number(was.updatedAt) || 0;
          if (v > at && v !== c.syncAt && was.json) {                // another computer saved a newer version: use it, keep ours as a restore point
            if (V.running() && cur() && cur().code === code) { dirty.add(code); flushAgain = false; setTimeout(scheduleCloud, 15000); continue; }
            const rc = normalizeClass(JSON.parse(was.json)); if (rc) { restorePoint(c, 'This PC, before the newer cloud version'); rc.syncAt = v; store.classes[code] = rc; saveLocal(); render(); toast(code + ' was changed on another computer. That newer version is shown now.'); continue; }
          } else if (v && v !== c.syncAt && v !== at && was.json) { try { const rc = normalizeClass(JSON.parse(was.json)); if (rc) restorePoint(rc, 'Cloud version from another computer'); } catch (x) { /* unreadable */ } }
          c.syncAt = at; await db.doc('classes/' + code).set({ code, updatedAt: at, json: JSON.stringify(c) }); } catch (e) { dirty.add(code); throw e; }
      }
      for (const code of store.deleted.slice()) { await db.doc('classes/' + code).delete(); store.deleted = store.deleted.filter(x => x !== code); saveLocal(); }
      retries = 0; setCloud('ok');
    } catch (e) { setCloud('error'); if (retries++ < 4) { clearTimeout(flushTimer); flushTimer = setTimeout(flush, 8000 * retries); } }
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
        if (!lc || rc.updatedAt > (lc.updatedAt || 0)) { if (!(V.running() && rc.code === store.current && !atHome)) { if (lc && lc.updatedAt !== lc.syncAt) restorePoint(lc, 'This PC, before the newer cloud version'); rc.syncAt = rc.updatedAt; store.classes[rc.code] = rc; changed = true; } }
        else if ((lc.updatedAt || 0) > rc.updatedAt) dirty.add(rc.code);
      }
      if (snap.metadata && snap.metadata.fromCache) { if (attempt < 3) setTimeout(() => cloudLoad(d, attempt + 1), 15000); }
      else for (const code in store.classes) if (!seen.has(code)) dirty.add(code);
      db = d;
      if (changed) { if (!store.classes[store.current]) store.current = Object.keys(store.classes)[0] || null; saveLocal(); render(); if (!cur()) openClasses(); }
      if (dirty.size || store.deleted.length) flush(); else setCloud('ok');
    } catch (e) { setCloud('error'); if (attempt < 3) setTimeout(() => cloudLoad(d, attempt + 1), attempt ? 60000 : 15000); }
  }
  async function initCloud() {
    if (PREVIEW || !window.claude || !window.claude.use) { setCloud('local'); return; }
    setCloud('connecting');
    window.claude.use('downloads').then(x => { downloads = x || null; }, () => { });
    let d = null; try { d = await window.claude.use('db'); } catch (e) { /* none */ }
    if (!d) { setCloud('local'); return; }
    cloudLoad(d, 0);
  }

  /* ================= boot ================= */
  /* opening a class: finish a day that was cut off, and keep one restore point a day */
  function enterClass() {
    const c = cur(); if (!c) return;
    if (!readRestore().some(p => p.code === c.code && Date.now() - p.at < 12 * 3600e3)) restorePoint(c, 'When the class was opened');
    finishInterrupted();
  }
  function start(hot) {
    loadLocal();
    if (hot && hot.store && hot.store.classes) {                  // state carried across a live update of the page
      for (const k in hot.store.classes) { const c = normalizeClass(hot.store.classes[k]); if (c && (!store.classes[c.code] || c.updatedAt > store.classes[c.code].updatedAt)) store.classes[c.code] = c; }
      if (store.classes[hot.store.current]) store.current = hot.store.current;
    }
    atHome = !(hot && hot.inClass && store.classes[store.current]);
    window.addEventListener('towerart', () => { if (!V.running()) render(); }); WX.onChange(() => { if (V.running()) renderClimate(); else render(); }); WX.refresh();
    V.init($('#cv')); V.setLowFx(store.lowFx); S.set(store.sound, store.vol); render();
    if (atHome) openClasses(); else enterClass();
    setCloud('local'); initCloud();
    window.addEventListener('storage', e => { if (e.key === STAMP) lookAgain(); }); window.addEventListener('focus', lookAgain);
  }
  const hotApi = window.claude && window.claude.hot;
  if (hotApi && hotApi.snapshot) hotApi.snapshot(() => ({ inClass: !atHome, store: { current: store.current, classes: store.classes } }));
  if (hotApi && hotApi.ready) hotApi.ready(start); else start((hotApi && hotApi.data) || {});

  window.__tower = { climateOf, setClimate, rareLock, store: () => store, cur, buzzOf, soundproof, scoreOf, goalOf, teamOf, teamNeed, infraOf, TEAM, inspectionPlan, callInspection, repairWorn, worn, planUndo, undoPoint, undoBuy, canUndoBuy, lastUndo, setStyle, transferRoom, removeStudent, settle, normalizeClass, parseImport, restorePoint, readRestore, restoreGo, complimentsFor, reviewFor, saveError: () => saveErr, KEY: LS_KEY, stu, checkGoal, nameRoom, repair, award, unaward, build, upgrade, removeRoom, canPlace, endSession, doReset, applyDay, landmarkTokens, officeTokens, openRoom, closeModal, planEvents, showDayReport, awardsOf, tipOf, headline, evLine };   // for testing
})();
