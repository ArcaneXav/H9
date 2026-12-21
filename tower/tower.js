/* Highrise Homeroom: classes, roster, points, building, saves. Drawing lives in sim.js. */
(function () {
  'use strict';
  const V = window.TowerView, S = window.Snd || { play() { }, crowd() { }, set() { } }, LS_KEY = 'h9tower.v1', MAX_STUDENTS = 13;
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const uid = () => Math.random().toString(36).slice(2, 10);
  const int = (v, d, a, b) => { v = Math.round(Number(v)); return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
  const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const colorOf = s => V.COLORS[s.color % V.COLORS.length];
  const E = V.econ, money = n => (n < 0 ? '−$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
  const per = n => '$' + (n % 1 ? n.toFixed(2) : n);
  const face = m => (m === null || m === undefined ? '' : m >= 0.66 ? '😀 Happy' : m >= 0.5 ? '🙂 Pleased' : m >= 0.35 ? '😐 So-so' : '😠 Unhappy');
  const repWord = v => (v >= 80 ? 'Loved' : v >= 62 ? 'Liked' : v >= 45 ? 'Mixed' : v >= 30 ? 'Poor' : 'Bad');
  const BONUS = { 5: 100, 10: 200, 15: 300, 20: 500 };            // GUESS: extra salary at the reward points
  const RESETS = {                                               // GUESS: two reset modes
    points: ['Points only', 'Points go back to 0. The tower, its rooms and everyone’s money stay.'],
    tower: ['New tower', 'Points, money and every room are cleared. Names stay.']
  };
  const PRAISE = ['What a wonderful place!', 'Best room in the whole tower!', 'I am telling all my friends!', 'Five stars, no question!', 'This is first-class work!'];

  const store = { classes: {}, deleted: [], lowFx: false, sound: true, vol: 0.6, current: null };
  const dirty = new Set();
  let atHome = true, selId = null, placing = null;
  const cur = () => (atHome ? null : store.classes[store.current] || null);
  const stu = id => { const c = cur(); return c && c.students.find(s => s.id === id); };

  /* ================= data ================= */
  const freshB = () => ({ neon: 0, gold: 0, landmark: 0, crown: 0, stars: 0, vips: 0 });
  function newStudent(name, color) { return { id: uid(), name: String(name).trim().slice(0, 20), color, points: 0, money: 0, earned: 0, today: 0, b: freshB() }; }
  function newClass(code) { return { code, updatedAt: 0, session: 1, sinceReset: 0, day: 0, visitors: 0, season: 0, sinceSeason: 0, settings: { cadence: 0, resetMode: 'points', dayLen: 75, seasonLen: 1 }, students: [], rooms: [] }; }
  function normalizeClass(c) {
    if (!c || typeof c !== 'object') return null;
    const code = cleanCode(c.code); if (!code) return null;
    const out = newClass(code), s = c.settings || {};
    out.updatedAt = Number(c.updatedAt) || 0; out.session = int(c.session, 1, 1, 9999); out.sinceReset = int(c.sinceReset, 0, 0, 99); out.day = int(c.day, 0, 0, 99999); out.season = int(c.season, 0, 0, 3); out.vipDue = c.vipDue ? String(c.vipDue).slice(0, 16) : null; out.sinceSeason = int(c.sinceSeason, 0, 0, 9); out.visitors = int(c.visitors, 0, 0, 1e9);
    out.settings = { cadence: int(s.cadence, 0, 0, 3), resetMode: RESETS[s.resetMode] ? s.resetMode : 'points', dayLen: [60, 75, 90].includes(Number(s.dayLen)) ? Number(s.dayLen) : 75, seasonLen: int(s.seasonLen, 1, 1, 2) };
    const ids = {};
    for (const h of (Array.isArray(c.students) ? c.students : []).slice(0, MAX_STUDENTS)) {
      if (!h || !String(h.name || '').trim()) continue;
      const n = newStudent(h.name, int(h.color, out.students.length, 0, 99)), b = h.b || {};
      n.id = String(h.id || n.id).slice(0, 16); if (ids[n.id]) n.id = uid(); ids[n.id] = 1;
      n.points = int(h.points, 0, 0, 999); n.money = h.money === undefined ? int(h.credits, 0, 0, 999) * 100 : int(h.money, 0, -1e7, 1e9); n.earned = int(h.earned, 0, -1e9, 1e9); n.today = int(h.today, 0, 0, 999);
      for (const k in n.b) n.b[k] = int(b[k], 0, 0, 99);
      out.students.push(n);
    }
    const used = {};
    for (const r of (Array.isArray(c.rooms) ? c.rooms : []).slice(0, 600)) {
      if (!r || !V.ALL[r.type] || !ids[r.owner]) continue;
      const f = int(r.floor, 0, 1, 200), sl = int(r.slot, -1, 0, V.SLOTS - 1); if (!f || sl < 0 || used[f + ':' + sl]) continue; used[f + ':' + sl] = 1;
      out.rooms.push({ id: String(r.id || uid()).slice(0, 16), owner: r.owner, type: r.type, level: int(r.level, 1, 1, 3), minors: int(r.minors, 0, 0, 2), floor: f, slot: sl, visits: int(r.visits, 0, 0, 1e9), spent: int(r.spent, V.ALL[r.type].cost, 0, 1e7), last: int(r.last, 0, -1e7, 1e7), lastV: int(r.lastV, 0, 0, 1e6), rep: int(r.rep, 60, 0, 100), fb: (Array.isArray(r.fb) ? r.fb : []).slice(0, 3).map(t => String(t).slice(0, 12)), fbSeason: int(r.fbSeason, 0, 0, 3) });
    }
    return out;
  }
  function loadLocal() {
    try {
      const raw = localStorage.getItem(LS_KEY); if (!raw) return;
      const s = JSON.parse(raw);
      for (const k in (s.classes || {})) { const c = normalizeClass(s.classes[k]); if (c) store.classes[c.code] = c; }
      store.deleted = Array.isArray(s.deleted) ? s.deleted.map(cleanCode).filter(Boolean) : [];
      store.lowFx = !!s.lowFx; store.sound = s.sound !== false; store.vol = [0.3, 0.6, 1].includes(s.vol) ? s.vol : 0.6;
      store.current = store.classes[s.current] ? s.current : (Object.keys(store.classes)[0] || null);
    } catch (e) { /* storage unavailable: run in memory */ }
  }
  function saveLocal() { try { localStorage.setItem(LS_KEY, JSON.stringify(store)); } catch (e) { /* ignore */ } }
  function save() { const c = cur(); if (c) { c.updatedAt = Date.now(); dirty.add(c.code); } saveLocal(); scheduleCloud(); }

  /* ================= rules ================= */
  const ownedLandmarks = (c, s) => c.rooms.filter(r => r.owner === s.id && V.LANDMARKS[r.type]).length;
  const landmarkTokens = (c, s) => Math.max(0, s.b.landmark - ownedLandmarks(c, s));
  function award(s) {
    s.points++; s.today++;
    const p = s.points; s.money += E.SAL + (BONUS[p] || 0); S.play(p === 10 || p === 15 || p === 20 ? 'compliment' : 'point');
    if (p === 10 || p === 20) cur().vipDue = s.id;                  // Mr. James is sure to come on the next day
    if (p === 5) { s.b.neon++; toast(s.name + ' reached 5 points: ' + money(BONUS[5]) + ' bonus and a neon sign!'); }   // GUESS: 5 point reward
    else if (p === 10) { s.b.gold++; s.b.vips++; showVip(s, 1, 'Mr. James, the VIP, will visit ' + s.name + ' on the next day. Their best room becomes a gold room, with a ' + money(BONUS[10]) + ' bonus!'); }
    else if (p === 15) { s.b.landmark++; showVip(s, 0, 'EXTREMELY RARE: a free landmark room and a ' + money(BONUS[15]) + ' bonus. Press Build to choose it.', 'LANDMARK UNLOCKED'); }   // GUESS: 15 point reward
    else if (p === 20) { s.b.crown++; s.b.vips += 2; showVip(s, 3, 'ULTRA RARE: 3 VIP compliments in total, a crown on the roof and a ' + money(BONUS[20]) + ' bonus!'); }
    else if (p > 20 && p % 5 === 0) { s.b.stars++; toast(s.name + ' put a star on the roof!'); }
    save(); render();
  }
  function unaward(s) {
    if (s.points <= 0) return;
    const p = s.points, dec = k => { s.b[k] = Math.max(0, s.b[k] - 1); };
    if (p === 5) dec('neon'); else if (p === 10) { dec('gold'); dec('vips'); } else if (p === 15) dec('landmark');
    else if (p === 20) { dec('crown'); dec('vips'); dec('vips'); } else if (p > 20 && p % 5 === 0) dec('stars');
    S.play('undo'); s.money -= E.SAL + (BONUS[p] || 0); s.points--; s.today = Math.max(0, s.today - 1);
    save(); render();
  }
  function canPlace(f, sl) { const c = cur(); return !!c && f >= 1 && f <= V.placeTop() && sl >= 0 && sl < V.SLOTS && !c.rooms.some(r => r.floor === f && r.slot === sl); }
  function build(s, type, floor, slot) {
    const c = cur(), T = V.ALL[type], lm = !!V.LANDMARKS[type];
    if (!T || !canPlace(floor, slot) || (lm ? landmarkTokens(c, s) < 1 : s.money < T.cost)) return null;
    const r = { id: uid(), owner: s.id, type, level: lm ? 3 : 1, minors: 0, floor, slot, visits: 0, spent: lm ? 0 : T.cost, last: 0, lastV: 0, rep: 60, fb: [], fbSeason: 0 };
    if (!lm) s.money -= T.cost;
    c.rooms.push(r); c.builtToday = (c.builtToday || 0) + 1; save(); return r;
  }
  function upgrade(r, kind) {
    const s = stu(r.owner); if (!s || V.LANDMARKS[r.type]) return false;
    if (kind === 'minor') { const k = E.minorCost(r); if (r.minors >= 2 || s.money < k) return false; s.money -= k; r.spent += k; r.minors++; }
    else { const k = E.majorCost(r); if (r.level >= 3 || s.money < k) return false; s.money -= k; r.spent += k; r.level++; r.minors = 0; }
    const c = cur(); c.builtToday = (c.builtToday || 0) + 1; save(); return true;
  }
  function removeRoom(r) {
    const c = cur(), s = stu(r.owner);
    c.rooms = c.rooms.filter(x => x !== r); if (s) s.money += Math.round((r.spent || 0) / 2);       // half the money comes back
    save();
  }
  function doReset(c, mode) {
    for (const s of c.students) { s.points = 0; s.today = 0; if (mode === 'tower') { s.money = 0; s.earned = 0; s.b = freshB(); } }
    if (mode === 'tower') { c.rooms = []; c.day = 0; c.visitors = 0; c.season = 0; c.sinceSeason = 0; }
    c.sinceReset = 0;
  }
  function endSession() {
    const c = cur(), sum = { code: c.code, session: c.session, rows: c.students.map(s => ({ name: s.name, color: colorOf(s), today: s.today, points: s.points })).sort((a, b) => b.today - a.today), built: c.builtToday || 0, rooms: c.rooms.length, reset: null };
    c.session++; c.sinceReset++; c.builtToday = 0; c.sinceSeason++; if (c.sinceSeason >= c.settings.seasonLen) { c.sinceSeason = 0; c.season = (c.season + 1) % 4; sum.season = c.season; } for (const s of c.students) s.today = 0;
    if (c.settings.cadence && c.sinceReset >= c.settings.cadence) { doReset(c, c.settings.resetMode); sum.reset = c.settings.resetMode; }
    save(); return sum;
  }
  function applyDay(res) {
    const c = cur(); if (!c) return null;
    const season = c.season; c.day++; c.visitors += res.total;
    const per = {}, rows = [];
    for (const r of c.rooms) { const n = res.visits[r.id] || 0, net = Math.round((res.income[r.id] || 0) - E.upkeepOf(r)); r.visits += n; r.last = net; r.lastV = n; if (n) { r.rep = Math.round(0.5 * r.rep + 0.5 * (res.sat[r.id] || 0.5) * 100); r.fb = res.tags[r.id] || []; r.fbSeason = season; } per[r.owner] = (per[r.owner] || 0) + net; rows.push({ r, n, net }); }
    for (const s of c.students) { const v = per[s.id] || 0; s.money += v; s.earned += v; }
    let vip = null;
    if (res.vip) { vip = res.vip.map(v => { const r = c.rooms.find(x => x.id === v.id); if (r) r.rep = Math.max(0, Math.min(100, r.rep + (v.ok ? 12 : -15))); return { r, ok: v.ok, why: v.ok ? v.say : v.why }; }).filter(v => v.r); c.vipDue = null; }   // GUESS: +12 / -15 reputation
    rows.sort((a, b) => b.net - a.net); save();
    return { vip, day: c.day, season, total: res.total, top: rows.slice(0, 3), worst: rows.length > 4 ? rows[rows.length - 1] : null, per };
  }
  /* ================= effects ================= */
  function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; const box = $('#toasts'); while (box.children.length >= 3) box.firstChild.remove(); box.appendChild(t); setTimeout(() => t.remove(), 3200); }
  function sparkles(n) { let h = ''; for (let i = 0; i < n; i++) h += `<span class="spark" style="left:${Math.random() * 100}%;top:${Math.random() * 100}%;animation-delay:${(Math.random() * 1.6).toFixed(2)}s">✦</span>`; return h; }
  function showVip(s, n, line, title) {
    const c = cur(), best = V.bestRoom(s.id), o = document.createElement('div');
    o.className = 'ov';
    const img = best ? `<img class="cprev" alt="" src="${V.preview(best.type, best.level, { owner: s.name, color: colorOf(s), gold: true, neon: s.b.neon > 0 })}">` : '';
    o.innerHTML = `<div class="rays"></div>${sparkles(store.lowFx ? 8 : 26)}<div class="compl"><div class="ctitle">${title || (n > 1 ? n + ' VIP COMPLIMENTS' : 'VIP COMPLIMENT')}</div>
      <div class="cname" style="color:${colorOf(s)}">${esc(s.name)}</div>${img}<div class="csub">${n ? '“' + pick(PRAISE) + '”<br>' : ''}${esc(line)}</div></div>`;
    $('#fx').appendChild(o);
    const kill = () => o.remove(); o.addEventListener('click', kill); setTimeout(kill, 9000);
    void c;
  }

  /* ================= render ================= */
  function render() {
    const c = cur();
    document.body.classList.toggle('home', !c); document.body.classList.toggle('lowfx', store.lowFx);
    $('#sessionInfo').textContent = c ? `${c.code} · class ${c.session} · day ${c.day + 1} · ${E.SEASONS[c.season]}` : '';
    $('#playBtn').disabled = V.running();
    if (c && selId && !stu(selId)) selId = null;
    if (placing && (!c || !stu(placing.sid) || V.running())) placing = null;
    V.setClass(c); V.select(selId); V.setPlacing(!!placing);
    const se = $('#season'); se.hidden = !c; if (c) { se.textContent = ['🌸', '☀️', '🍂', '❄️'][c.season] + ' ' + E.SEASONS[c.season]; se.className = 'sn' + c.season; }
    renderSide();
    const hint = $('#hint'), ps = placing && stu(placing.sid);
    hint.classList.toggle('act', !!ps);
    if (ps) hint.innerHTML = `Click a green space for <b style="color:${colorOf(ps)}">${esc(ps.name)}</b>’s ${esc(V.ALL[placing.type].name)}. <button class="btn sm" data-act="cancelPlace">Cancel</button>`;
    else hint.textContent = !c ? '' : V.running() ? 'Click a visitor or a room to see more.' : c.rooms.length ? 'Click a room to see it or upgrade it.' + (V.canScroll() ? ' Scroll the mouse wheel to see higher floors.' : '') : 'Give a point with +1, then press Build.';
  }
  function renderSide() {
    const c = cur(), el = $('#side'); if (!c) { el.innerHTML = ''; return; }
    if (!c.students.length) { el.innerHTML = '<div class="empty">No students yet.<br><br><button class="btn primary" data-act="roster">Open the roster</button></div>'; return; }
    const lead = c.students.reduce((a, s) => (s.earned > 0 && (!a || s.earned > a.earned) ? s : a), null);
    el.innerHTML = `<div class="sidehead"><span>${c.students.length} students · ${c.rooms.length} rooms</span><span class="grow"></span><span>points</span></div>` + c.students.map(s => {
      const lm = landmarkTokens(c, s), can = s.money >= 300 || lm > 0 || (s.money >= 100 && c.rooms.some(r => r.owner === s.id && !V.LANDMARKS[r.type] && r.minors < 2));
      return `<div class="srow ${s.id === selId ? 'sel' : ''}" style="--sc:${colorOf(s)}" data-act="select" data-id="${s.id}">
        <div class="nm"><b>${s === lead ? '👑 ' : ''}${esc(s.name)}</b><small><span class="cash ${s.money < 0 ? 'neg' : ''}">${money(s.money)}</span>${lm ? ' · ★ landmark' : ''} · made ${money(s.earned)}</small></div>
        <button class="btn bld ${can ? 'ready' : ''}" data-act="build" data-id="${s.id}" title="Build or upgrade a room">Build</button>
        <span class="pts">${s.points}</span>
        <button class="btn plus" data-act="award" data-id="${s.id}" title="Give 1 point (${money(E.SAL)} salary)">+1</button>
        <button class="btn minus" data-act="unaward" data-id="${s.id}" title="Take 1 point back">−</button></div>`;
    }).join('');
  }
  /* ================= dialogs ================= */
  function modal(html, cls) { $('#modalRoot').innerHTML = `<div class="veil" data-act="veil"><div class="modal ${cls || ''}" role="dialog">${html}</div></div>`; return $('#modalRoot .modal'); }
  function closeModal() { $('#modalRoot').innerHTML = ''; }
  let confirmCb = null;
  function askConfirm(title, bodyHtml, okLabel, cb, danger) {
    confirmCb = cb;
    modal(`<h2>${title}</h2><div class="body">${bodyHtml}</div><div class="row end"><button class="btn" data-act="close">Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" data-act="confirmOk">${okLabel}</button></div>`, 'narrow');
  }
  function openClasses() {
    const codes = Object.keys(store.classes).sort();
    const rows = codes.map(k => {
      const c = store.classes[k];
      return `<div class="lrow ${!atHome && k === store.current ? 'on' : ''}"><button class="btn grow left" data-act="switchClass" data-code="${k}"><b>${esc(k)}</b> <span class="dim">${c.students.length} student${c.students.length === 1 ? '' : 's'} · ${c.rooms.length} rooms · class ${c.session}${c.updatedAt ? ' · saved ' + new Date(c.updatedAt).toLocaleDateString() : ''}</span></button>
        <button class="btn sm danger" data-act="delClass" data-code="${k}">Delete</button></div>`;
    }).join('') || '<p class="dim">No classes yet. Type a class code below to start.</p>';
    modal(`<h2>Classes</h2><div class="list">${rows}</div><h3>New class</h3>
      <div class="row wrap"><input id="ncCode" class="in" maxlength="12" placeholder="Class code, e.g. 5B4Q" autocomplete="off">
        <label class="dim">Copy names from <select id="ncFrom" class="in"><option value="">(start empty)</option>${codes.map(k => `<option>${esc(k)}</option>`).join('')}</select></label>
        <button class="btn primary" data-act="createClass">Create</button></div>
      <div class="row end"><button class="btn" data-act="importOpen">Import a saved class…</button>${cur() ? '<button class="btn" data-act="close">Close</button>' : ''}</div>`);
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
      <span class="dim">${s.points} pts · ${money(s.money)}</span><button class="btn sm danger" data-act="delStudent" data-id="${s.id}">Remove</button></div>`).join('') || '<p class="dim">No students yet.</p>';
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
  function typeCard(type, s, lm) {
    const T = V.ALL[type], ok = lm || s.money >= T.cost, best = T.seas.indexOf(Math.max(...T.seas));
    return `<button class="tcard ${lm ? 'lm' : ''}" data-act="buildGo" data-id="${s.id}" data-type="${type}" ${ok ? '' : 'disabled'}><img alt="" src="${V.preview(type, lm ? 3 : 1, { owner: s.name, color: colorOf(s) })}">${esc(T.name)} <b class="gold">${lm ? 'free' : money(T.cost)}</b>
      <small>${per(T.price)} per visitor${T.upkeep ? ' · costs ' + money(T.upkeep) + ' a day' : ''}<br>best in ${E.SEASONS[best].toLowerCase()}${T.noise > 0 ? ' · noisy' : T.noise < 0 ? ' · needs quiet' : ''}</small></button>`;
  }
  function upButtons(r, s, from) {
    if (V.LANDMARKS[r.type]) return '';
    const U = E.UPG[r.type], mc = E.minorCost(r), jc = E.majorCost(r);
    return (r.minors < 2 ? `<button class="btn sm ${s.money >= mc ? 'primary' : ''}" data-act="upgrade" data-kind="minor" data-rid="${r.id}" data-from="${from}" ${s.money >= mc ? '' : 'disabled'} title="Minor update: a few more visitors, a little more money per visitor">Minor: ${U.minor[r.minors]} · ${money(mc)}</button>` : '') +
      (r.level < 3 ? `<button class="btn sm ${s.money >= jc ? 'primary' : ''}" data-act="upgrade" data-kind="major" data-rid="${r.id}" data-from="${from}" ${s.money >= jc ? '' : 'disabled'} title="Major update: new look, many more visitors, but it costs more to run each day">Major: ${U.major[r.level - 1]} · ${money(jc)}</button>` : '<span class="gold">★★★ top level</span>');
  }
  function openBuild(id) {
    const c = cur(), s = stu(id); if (!s) return;
    if (V.running()) return toast('Wait for the day to end before building.');
    const lm = landmarkTokens(c, s), mine = c.rooms.filter(r => r.owner === s.id);
    const mineHtml = mine.map(r => `<div class="lrow wrap"><div class="grow"><b>${esc(V.ALL[r.type].name)}</b> <span class="dim">floor ${r.floor} · ${V.LANDMARKS[r.type] ? 'landmark' : 'level ' + r.level} · last day ${money(r.last)}</span></div>${upButtons(r, s, 'build')}</div>`).join('');
    modal(`<h2><span style="color:${colorOf(s)}">${esc(s.name)}</span> builds <span class="gold">${money(s.money)}</span></h2>
      ${lm ? `<h3 class="gold">★ Landmark unlocked (free, choose one)</h3><div class="grid">${Object.keys(V.LANDMARKS).map(t => typeCard(t, s, true)).join('')}</div>` : ''}
      ${mine.length ? `<h3>Update a room</h3><div class="list" style="max-height:20vh">${mineHtml}</div>` : ''}
      <h3>New room: choose it, then click where it goes</h3><div class="grid five">${Object.keys(V.TYPES).sort((a, b) => V.ALL[a].cost - V.ALL[b].cost).map(t => typeCard(t, s, false)).join('')}</div>
      <p class="dim tip">Tips: noisy rooms (arcade, cinema, gym) beside or above a quiet room (hotel, office, bookshop) cost it visitors. Shops and cafes do best on floors 1 and 2. Hotels and restaurants like high floors. Cafes and restaurants like an office or hotel next door. Season now: <b>${E.SEASONS[c.season]}</b>, then <b>${E.SEASONS[(c.season + 1) % 4]}</b>.</p>
      <div class="row end"><button class="btn" data-act="close">Close</button></div>`, 'wide');
  }
  function openStyle(r, from, buying) {
    const c = cur(), cards = Object.keys(E.STYLES).map(k => { const St = E.STYLES[k]; return `<button class="btn stylebtn" data-act="${buying ? 'upgrade' : 'setStyle'}" data-kind="major" data-rid="${r.id}" data-from="${from}" data-style="${k}" style="border-left:10px solid ${St.acc}"><b>${St.name}</b><small>${St.menu} · busiest in ${E.SEASONS[St.best].toLowerCase()}${St.best === c.season ? ' (now)' : ''}</small></button>`; }).join('');
    modal(`<h2>Choose the cooking style</h2><p class="dim">${buying ? 'The new chef costs ' + money(E.majorCost(r)) + '. ' : ''}Each style has its own chef, menu and sign, and one season when it pulls 20% more visitors.</p><div class="stylegrid">${cards}</div><div class="row end"><button class="btn" data-act="close">Cancel</button></div>`, 'narrow');
  }
  function openRoom(r) {
    const c = cur(), s = stu(r.owner), T = V.ALL[r.type], lm = !!V.LANDMARKS[r.type], ap = E.appeal(r, c.season, c.rooms);
    modal(`<h2>${esc(E.STYLES[r.style] && r.type === 'restaurant' ? E.STYLES[r.style].sign : T.name)} <span class="dim">floor ${r.floor}</span></h2><img class="rprev" alt="" src="${V.preview(r.type, r.level, V.roomOpts(r))}">
      <p>Owner: <b style="color:${s ? colorOf(s) : '#fff'}">${s ? esc(s.name) : '?'}</b>${s ? ' (' + money(s.money) + ')' : ''} · ${lm ? 'landmark' : 'level ' + r.level + ' of 3, ' + r.minors + ' minor update' + (r.minors === 1 ? '' : 's')}</p>
      <p>${per(E.priceOf(r))} per visitor · costs ${money(E.upkeepOf(r))} a day · last day <b class="${r.last < 0 ? 'warn' : 'gold'}">${money(r.last)}</b> · ${r.visits} visitors so far</p>
      ${r.type === 'restaurant' && r.level >= 2 ? `<p>Cooking style: <b>${E.STYLES[r.style] ? E.STYLES[r.style].name + '</b> · ' + E.STYLES[r.style].menu + ' · busiest in ' + E.SEASONS[E.STYLES[r.style].best].toLowerCase() : 'not chosen</b>'} <button class="btn sm" data-act="pickStyle" data-rid="${r.id}">${E.STYLES[r.style] ? 'Change' : 'Choose'}</button></p>` : ''}
      <div class="row tight"><span class="dim" style="width:96px">Reputation</span><div class="grow meter"><div style="width:${r.rep}%"></div></div><b style="width:96px;text-align:right">${r.rep} · ${repWord(r.rep)}</b></div>
      ${r.lastV ? `<p class="dim" style="margin:8px 0 2px">Last day: ${r.lastV} customers. What they said:</p>${(r.fb || []).map(t => `<div class="say">“${esc(E.phrase(t, r, E.meta(r, c.rooms), r.fbSeason))}”</div>`).join('')}` : '<p class="dim">No customers yet. Play a day to hear what they think.</p>'}
      ${ap.notes.length ? '<p class="dim">Pull on visitors this season: ' + ap.notes.map(esc).join(', ') + '</p>' : ''}
      <div class="row wrap">${s ? upButtons(r, s, 'room') : ''}</div>
      <div class="row end"><button class="btn danger sm" data-act="removeRoom" data-rid="${r.id}">Remove room</button><span class="grow"></span><button class="btn" data-act="close">Close</button></div>`, 'narrow');
  }
  function openStandings() {
    const c = cur(); if (!c) return;
    const rows = c.students.map(s => ({ s, rooms: c.rooms.filter(r => r.owner === s.id).length })).sort((a, b) => b.s.earned - a.s.earned || b.s.points - a.s.points);
    modal(`<h2>Standings · ${esc(c.code)}</h2><table class="st"><tr><th></th><th>Student</th><th>Earned from visitors</th><th>Cash now</th><th>Points</th><th>Rooms</th><th>VIP</th></tr>
      ${rows.map((o, i) => `<tr style="--sc:${colorOf(o.s)}"><td>${i + 1}</td><td><span class="dot" style="display:inline-block;vertical-align:middle"></span> <b>${esc(o.s.name)}</b></td><td class="gold"><b>${money(o.s.earned)}</b></td><td>${money(o.s.money)}</td><td>${o.s.points}</td><td>${o.rooms}</td><td>${'★'.repeat(Math.min(6, o.s.b.vips))}</td></tr>`).join('')}</table>
      <p class="dim">Tower: ${c.rooms.length} rooms on ${c.rooms.reduce((m, r) => Math.max(m, r.floor), 0)} floors · ${c.visitors} visitors in ${c.day} day${c.day === 1 ? '' : 's'}.</p>
      <div class="row end"><button class="btn primary" data-act="close">Close</button></div>`);
  }
  function showDayReport(rep) {
    const c = cur(); if (!c || !rep) return;
    const max = Math.max(1, ...c.students.map(s => Math.abs(rep.per[s.id] || 0))), nx = (c.season + 1) % 4, left = c.settings.seasonLen - c.sinceSeason;
    const busy = Object.keys(V.ALL).filter(t => V.ALL[t].seas[nx] >= 1.3).map(t => V.ALL[t].name), slow = Object.keys(V.ALL).filter(t => V.ALL[t].seas[nx] <= 0.9).map(t => V.ALL[t].name);
    const line = (t, i) => { const s = stu(t.r.owner); return `<div class="lrow"><b>${i}</b><div class="grow"><b>${esc(V.ALL[t.r.type].name)}</b> <span class="dim">floor ${t.r.floor}</span> · <b style="color:${s ? colorOf(s) : '#fff'}">${s ? esc(s.name) : ''}</b> <span class="dim">${t.n} visitors</span></div><b class="${t.net < 0 ? 'warn' : 'gold'}">${money(t.net)}</b></div>`; };
    const order = c.students.slice().sort((a, b) => (rep.per[b.id] || 0) - (rep.per[a.id] || 0));
    modal(`<h2>Day ${rep.day} report · ${E.SEASONS[rep.season]}</h2><p class="big"><span class="gold">${rep.total}</span> visitors today</p>
      <h3>Money made today</h3>${order.map(s => { const v = rep.per[s.id] || 0; return `<div class="row tight" style="--sc:${colorOf(s)};margin-top:3px"><span style="width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.name)}</span><div class="grow"><div class="bar" style="width:${Math.round(Math.abs(v) / max * 100)}%;${v < 0 ? 'opacity:.35' : ''}"></div></div><b style="width:70px;text-align:right" class="${v < 0 ? 'warn' : ''}">${money(v)}</b></div>`; }).join('')}
      ${rep.top.length ? '<h3>Best rooms</h3>' + rep.top.map((t, i) => line(t, i + 1 + '.')).join('') + (rep.worst && rep.worst.net < 0 ? '<h3>Lost money today (too few visitors for its running cost)</h3>' + line(rep.worst, '▼') : '') : ''}
      ${rep.vip ? '<h3 class="gold">★ Mr. James visited</h3>' + rep.vip.map(v => { const s = stu(v.r.owner); return `<div class="lrow"><b>${v.ok ? '😀' : '😠'}</b><div class="grow"><b>${esc(V.ALL[v.r.type].name)}</b> <span class="dim">floor ${v.r.floor}</span> · <b style="color:${s ? colorOf(s) : '#fff'}">${s ? esc(s.name) : ''}</b>${v.why ? ' <span class="dim">“' + esc(v.why) + '”</span>' : ''}</div><b class="${v.ok ? 'gold' : 'warn'}">reputation ${v.ok ? '+12' : '−15'}</b></div>`; }).join('') : ''}
      <p class="dim tip">It stays ${E.SEASONS[c.season].toLowerCase()} until the end of ${left > 1 ? 'the next class' : 'this class'}. Then: <b>${E.SEASONS[nx]}</b>.${busy.length ? ' Busy: ' + busy.join(', ') + '.' : ''}${slow.length ? ' Slow: ' + slow.join(', ') + '.' : ''}</p>
      <div class="row end"><button class="btn primary" data-act="close">Close</button></div>`);
  }
  let inspT = 0;
  function drawInsp(force) {
    const el = $('#insp'), now = Date.now(); if (!force && now - inspT < 250) return; inspT = now;
    const i = V.info(); el.hidden = !i; if (!i) return;
    if (i.person) el.innerHTML = `<button class="btn sm x" data-act="inspClose">✕</button><b class="t">${esc(i.name)}</b><span class="dim">${esc(i.kind)}${i.stress > 0.6 ? ' · tired of waiting' : ''}</span>
      <div>${esc(i.doing)}</div>${i.say ? `<div class="say">“${esc(i.say)}”</div><div>Mood: ${face(i.mood)}</div>` : '<div class="dim">Has not visited a room yet.</div>'}<div class="dim">Spent today: ${money(i.spent)}</div>`;
    else { const r = i.room, o = stu(r.owner);
      el.innerHTML = `<button class="btn sm x" data-act="inspClose">✕</button><b class="t">${esc(V.ALL[r.type].name)} <span class="dim">floor ${r.floor}</span></b><span style="color:${o ? colorOf(o) : '#fff'}">${o ? esc(o.name) : ''}</span>
        <div>Today so far: <b>${i.visits}</b> customers · <b class="gold">${money(i.income)}</b> · ${i.inside} inside now</div>
        <div>Mood today: ${i.mood === null ? 'no customers yet' : face(i.mood) + ' (' + Math.round(i.mood * 100) + ' of 100)'} <span class="dim">· reputation ${r.rep}</span></div>${i.says.map(t => `<div class="say">“${esc(t)}”</div>`).join('')}`; }
  }
  function playDay() {
    const c = cur(); if (!c || V.running()) return;
    if (!c.rooms.length) return toast('Build at least one room first.');
    closeModal(); $('#hud').hidden = false;
    placing = null; S.play('morning');
    const due = c.vipDue && stu(c.vipDue), first = due && V.bestRoom(due.id), force = window.__vipForce;
    const vip = force !== undefined ? !!force : !!c.vipDue || Math.random() < 0.25;             // GUESS: Mr. James comes on 1 day in 4, and always after a compliment
    const banner = (txt, ms) => { const el = $('#banner'); el.textContent = txt; el.hidden = false; clearTimeout(banner.t); banner.t = setTimeout(() => { el.hidden = true; }, ms); };
    const hm = h => String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 6) * 10).padStart(2, '0');
    const onEvent = (type, data) => {
      if (type === 'pay') S.play('coin');
      else if (type === 'hour') { if (data === 18) S.play('evening'); }
      else if (type === 'vipComing') { S.play('vipComing'); banner('★ Mr. James, the VIP, is coming at ' + hm(data) + '! Will he like your rooms?', 7000); }
      else if (type === 'vipHere') { S.play('vipHere'); banner('★ Mr. James has arrived!', 4000); }
      else S.play(type);
    };
    let crowdT = 0;
    V.startDay({ len: c.settings.dayLen, season: c.season, vip, vipFirst: first ? first.id : null, onEvent, onTick: (hour, total, cash, people) => { const now = Date.now(); if (now - crowdT > 400) { crowdT = now; S.crowd(people); } const h = Math.min(23.99, hour); $('#clock').textContent = String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 6) * 10).padStart(2, '0'); $('#hudVis').textContent = total + ' visitors · ' + money(cash); drawInsp(); } },
      res => { $('#hud').hidden = true; $('#insp').hidden = true; $('#banner').hidden = true; S.crowd(0); S.play('dayEnd'); const rep = applyDay(res); render(); showDayReport(rep); });
    render();
  }
  function openEndSession() {
    const c = cur(); if (!c) return;
    const willReset = c.settings.cadence && c.sinceReset + 1 >= c.settings.cadence;
    askConfirm('End class ' + c.session + '?', `<p>Everything is saved. Next time, choose ${esc(c.code)} from the class list to carry on.</p>${willReset ? `<p class="warn">Automatic reset is due: <b>${RESETS[c.settings.resetMode][0]}</b>. ${RESETS[c.settings.resetMode][1]}</p>` : ''}`, 'End class and save', () => {
      const sum = endSession();
      modal(`<h2>Class ${sum.session} of ${esc(sum.code)} is saved</h2><p>${sum.built} room${sum.built === 1 ? '' : 's'} built or upgraded today · ${sum.rooms} rooms in the tower.</p>
        <table class="st"><tr><th>Student</th><th>Points today</th><th>Total</th></tr>${sum.rows.map(r => `<tr style="--sc:${r.color}"><td><span class="dot" style="display:inline-block;vertical-align:middle"></span> ${esc(r.name)}</td><td class="gold"><b>+${r.today}</b></td><td>${r.points}</td></tr>`).join('')}</table>
        ${sum.reset ? `<p class="warn">Reset done: ${RESETS[sum.reset][0]}.</p>` : ''}${sum.season !== undefined ? `<p>The season changes. Next class is <b class="gold">${E.SEASONS[sum.season]}</b>.</p>` : ''}
        <div class="row end"><button class="btn" data-act="close">Stay in this class</button><button class="btn primary" data-act="goHome">Back to the class list</button></div>`);
      render();
    });
  }
  function openStartOver() {
    const c = cur(); if (!c) return;
    modal(`<h2>Start over · ${esc(c.code)}</h2><p class="dim">Choose what to clear. Names always stay.</p>
      ${Object.keys(RESETS).map(k => `<button class="choice" data-act="resetGo" data-v="${k}"><b>${RESETS[k][0]}</b><span>${RESETS[k][1]}</span></button>`).join('')}
      <div class="row end"><button class="btn primary" data-act="close">Cancel, keep everything</button></div>`, 'narrow');
  }
  function openSettings() {
    const c = cur(); if (!c) return openClasses();
    const s = c.settings, opt = (f, v, label) => `<button class="btn sm ${String(s[f]) === String(v) ? 'on' : ''}" data-act="setOpt" data-f="${f}" data-v="${v}">${label}</button>`;
    modal(`<h2>Settings · ${esc(c.code)}</h2>
      <div class="fl"><span>Automatic reset</span><div class="row tight wrap">${opt('cadence', 1, 'Every class')}${opt('cadence', 2, 'Every 2 classes')}${opt('cadence', 3, 'Every 3 classes')}${opt('cadence', 0, 'Only when I choose')}</div></div>
      <div class="fl"><span>A reset clears</span><div class="row tight wrap">${Object.keys(RESETS).map(k => opt('resetMode', k, RESETS[k][0])).join('')}</div></div>
      <div class="fl"><span>A season lasts</span><div class="row tight wrap">${opt('seasonLen', 1, '1 class')}${opt('seasonLen', 2, '2 classes')}</div></div>
      <div class="fl"><span>A day lasts</span><div class="row tight wrap">${opt('dayLen', 60, '60 seconds')}${opt('dayLen', 75, '75 seconds')}${opt('dayLen', 90, '90 seconds')}</div></div>
      <div class="fl"><span>Effects</span><div class="row tight wrap"><button class="btn sm ${store.lowFx ? '' : 'on'}" data-act="setFx" data-v="0">Full</button><button class="btn sm ${store.lowFx ? 'on' : ''}" data-act="setFx" data-v="1">Simple (slow PC)</button></div></div>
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
      <h3>Save file</h3><p class="dim">This class saves by itself after every click. A backup lets you keep a copy or move the class to another computer.</p>
      <div class="row wrap"><button class="btn" data-act="exportOpen">Export this class…</button><button class="btn" data-act="importOpen">Import…</button>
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
    $('#expTxt').value = JSON.stringify({ app: 'highrise-homeroom', v: 1, class: c }, null, 1);
  }
  function openImport() {
    const c = cur();
    modal(`<h2>Import</h2><p class="dim">Paste an exported class, or choose its file. A plain list of names (one per line) is added to the roster. A Starfall Homeroom export brings in its names only.</p>
      <textarea id="impTxt" class="in area" rows="8" placeholder="Paste here"></textarea>
      <div class="row wrap"><input type="file" id="impFile" accept=".json,.txt,application/json,text/plain"><label class="dim">Into class <input id="impCode" class="in short" maxlength="12" value="${c ? esc(c.code) : ''}" placeholder="code"></label></div>
      <div class="row end"><button class="btn" data-act="${c ? 'close' : 'classes'}">Cancel</button><button class="btn primary" data-act="impGo">Import</button></div>`);
    $('#impFile').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { $('#impTxt').value = String(r.result); sniff(); }; r.readAsText(f); });
    $('#impTxt').addEventListener('input', sniff);
  }
  function parseImport(text) {
    try {
      const o = JSON.parse(text), k = o && o.class ? o.class : o;
      if (k && Array.isArray(k.heroes) && !k.students) return { names: k.heroes.map(h => h && h.name).filter(Boolean), code: cleanCode(k.code) };   // RPG export
      const c = normalizeClass(k); return c ? { cls: c, code: c.code } : null;
    } catch (e) { return null; }
  }
  function sniff() { const p = parseImport($('#impTxt').value); if (p && p.code && !$('#impCode').value) $('#impCode').value = p.code; }
  function doImport() {
    const text = $('#impTxt').value.trim(), code = cleanCode($('#impCode').value);
    if (!text) return toast('Paste something to import first.');
    if (!code) return toast('Type the class code to import into.');
    const p = parseImport(text);
    const go = () => {
      if (p && p.cls) { p.cls.code = code; store.classes[code] = p.cls; }
      else {
        if (!store.classes[code]) store.classes[code] = newClass(code);
        if (!addNames(store.classes[code], p ? p.names.join('\n') : text)) { toast('Nothing to import: no names found, or the class is full.'); return; }
      }
      store.deleted = store.deleted.filter(x => x !== code); store.current = code; atHome = false; selId = null; save(); render(); closeModal(); toast('Imported into class ' + code + '.');
    };
    if (p && p.cls && store.classes[code]) askConfirm('Replace class ' + esc(code) + '?', '<p class="warn">Class ' + esc(code) + ' already exists. Importing replaces its roster, points and tower.</p>', 'Replace', go, true); else go();
  }

  /* ================= clicks ================= */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-act]'); if (!t) return;
    const act = t.dataset.act, c = cur(), s = t.dataset.id ? stu(t.dataset.id) : null, room = t.dataset.rid && c ? c.rooms.find(r => r.id === t.dataset.rid) : null;
    switch (act) {
      case 'veil': if (e.target === t && cur()) closeModal(); break;
      case 'close': if (cur()) closeModal(); else openClasses(); break;
      case 'confirmOk': { const cb = confirmCb; confirmCb = null; closeModal(); if (cb) cb(); break; }
      case 'classes': if (V.running()) return toast('Wait for the day to end.'); openClasses(); break;
      case 'goHome': atHome = true; selId = null; render(); openClasses(); break;
      case 'switchClass': store.current = t.dataset.code; atHome = false; selId = null; saveLocal(); closeModal(); render(); break;
      case 'createClass': createClass(); break;
      case 'delClass': { const code = t.dataset.code; askConfirm('Delete class ' + esc(code) + '?', '<p class="warn">This deletes the roster, points and tower of ' + esc(code) + ' for good.</p>', 'Delete', () => { delete store.classes[code]; store.deleted.push(code); dirty.delete(code); if (store.current === code) { store.current = null; atHome = true; } saveLocal(); scheduleCloud(); render(); openClasses(); }, true); break; }
      case 'roster': openRoster(); break;
      case 'bulkAdd': { const n = addNames(c, $('#bulkTxt').value); if (!n) return toast('Type at least one name.'); save(); render(); openRoster(); break; }
      case 'delStudent': if (s) askConfirm('Remove ' + esc(s.name) + '?', '<p class="warn">Their points and their rooms are removed too.</p>', 'Remove', () => { c.students = c.students.filter(x => x !== s); c.rooms = c.rooms.filter(r => r.owner !== s.id); save(); render(); openRoster(); }, true); break;
      case 'select': if (e.target.closest('button')) break; selId = selId === t.dataset.id ? null : t.dataset.id; render(); break;
      case 'award': if (s) { e.stopPropagation(); award(s); } break;
      case 'unaward': if (s) unaward(s); break;
      case 'build': if (s) openBuild(s.id); break;
      case 'buildGo': if (s) { S.play('place'); placing = { sid: s.id, type: t.dataset.type }; closeModal(); selId = null; render(); } break;
      case 'cancelPlace': placing = null; render(); break;
      case 'inspClose': V.clearInspect(); $('#insp').hidden = true; break;
      case 'upgrade': if (room && room.type === 'restaurant' && t.dataset.kind === 'major' && room.level === 1 && !t.dataset.style) { const o = stu(room.owner); if (o && o.money >= E.majorCost(room)) { openStyle(room, t.dataset.from, true); break; } }
        if (room && upgrade(room, t.dataset.kind)) { if (t.dataset.style && E.STYLES[t.dataset.style]) { room.style = t.dataset.style; save(); } S.play(t.dataset.kind === 'minor' ? 'minor' : room.type === 'restaurant' && room.level === 2 ? 'chef' : 'major', room.style && 'chef_' + room.style); const o = stu(room.owner); render(); if (t.dataset.from === 'build' && o) openBuild(o.id); else openRoom(room); V.flash(room.id); toast(V.ALL[room.type].name + ': ' + (t.dataset.kind === 'minor' ? E.UPG[room.type].minor[room.minors - 1] : E.UPG[room.type].major[room.level - 2]) + '.'); } break;
      case 'setStyle': if (room && room.type === 'restaurant' && room.level >= 2 && E.STYLES[t.dataset.style]) { room.style = t.dataset.style; save(); S.play('chef', 'chef_' + room.style); render(); V.redraw(); openRoom(room); toast('Now a ' + E.STYLES[room.style].sign + '.'); } break;
      case 'pickStyle': if (room) openStyle(room, 'room', false); break;
      case 'removeRoom': if (room) askConfirm('Remove this ' + esc(V.ALL[room.type].name) + '?', '<p>The room is taken out of the tower. Half of the money spent on it (' + money((room.spent || 0) / 2) + ') goes back to the owner.</p>', 'Remove', () => { removeRoom(room); render(); }, true); break;
      case 'standings': openStandings(); break;
      case 'play': playDay(); break;
      case 'skip': V.skip(); break;
      case 'endSession': if (V.running()) return toast('Wait for the day to end.'); openEndSession(); break;
      case 'settings': openSettings(); break;
      case 'setOpt': c.settings[t.dataset.f] = t.dataset.f === 'resetMode' ? t.dataset.v : Number(t.dataset.v); save(); openSettings(); break;
      case 'setFx': store.lowFx = t.dataset.v === '1'; V.setLowFx(store.lowFx); saveLocal(); render(); openSettings(); break;
      case 'setSnd': store.sound = t.dataset.v === '1'; S.set(store.sound, store.vol); saveLocal(); openSettings(); S.play('point'); break;
      case 'hear': if (t.dataset.v === 'crowd') { S.crowd(80); setTimeout(() => { if (!V.running()) S.crowd(0); }, 5000); } else S.hear(t.dataset.v); break;
      case 'setVol': store.vol = Number(t.dataset.v); S.set(store.sound, store.vol); saveLocal(); openSettings(); S.play('coin'); break;
      case 'speedTest': speedTest(); break;
      case 'startOver': openStartOver(); break;
      case 'resetGo': { const m = t.dataset.v; askConfirm(RESETS[m][0] + '?', '<p class="warn">' + RESETS[m][1] + ' This cannot be undone.</p>', 'Yes, ' + RESETS[m][0].toLowerCase(), () => { doReset(c, m); save(); render(); toast('Done: ' + RESETS[m][0] + '.'); }, true); break; }
      case 'exportOpen': openExport(); break;
      case 'expCopy': { const x = $('#expTxt'); x.select(); (navigator.clipboard ? navigator.clipboard.writeText(x.value) : Promise.reject()).then(() => toast('Copied.'), () => toast('Press Ctrl+C to copy.')); break; }
      case 'expFile': if (downloads) downloads.save({ filename: 'highrise-' + c.code + '.json', data: $('#expTxt').value }).then(() => toast('Saved.'), err => { if (!err || err.code !== 'declined') toast('Could not save the file. Use Copy instead.'); }); break;
      case 'importOpen': openImport(); break;
      case 'impGo': doImport(); break;
      case 'fullscreen': try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => toast('Press F11 for full screen.')); } catch (err) { toast('Press F11 for full screen.'); } break;
    }
  });
  document.addEventListener('change', e => {
    const id = e.target.dataset && e.target.dataset.rename, s = id && stu(id); if (!s) return;
    const v = e.target.value.trim().slice(0, 20); if (v) { s.name = v; save(); render(); } else e.target.value = s.name;
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && placing) { placing = null; render(); } });
  $('#cv').addEventListener('click', e => {
    const c = cur(); if (!c) return;
    const b = e.currentTarget.getBoundingClientRect();
    if (V.running()) { V.pick(e.clientX - b.left, e.clientY - b.top); drawInsp(true); return; }
    const h = V.hit(e.clientX - b.left, e.clientY - b.top);
    if (placing) {
      const s = stu(placing.sid), r = h && !h.room && s ? build(s, placing.type, h.floor, h.slot) : null;
      if (!r) return toast('Click a green space, or press Cancel.');
      placing = null; S.play('build'); render(); V.ensureVisible(r); V.redraw(); V.flash(r.id); toast(s.name + ' built a ' + V.ALL[r.type].name + ' on floor ' + r.floor + '.'); return;
    }
    if (h && h.room) openRoom(h.room); else if (h && selId) openBuild(selId);
  });

  /* ================= cloud save (same method as Starfall Homeroom) =================
     Each class is one document, classes/<code>. The browser copy is used at once; the cloud copy wins only when newer.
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
        try { await db.doc('classes/' + code).set({ code, updatedAt: c.updatedAt, json: JSON.stringify(c) }); } catch (e) { dirty.add(code); throw e; }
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
        if (!lc || rc.updatedAt > (lc.updatedAt || 0)) { if (!(V.running() && rc.code === store.current && !atHome)) { store.classes[rc.code] = rc; changed = true; } }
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
    if (hot && hot.store && hot.store.classes) {                  // state carried across a live update of the page
      for (const k in hot.store.classes) { const c = normalizeClass(hot.store.classes[k]); if (c && (!store.classes[c.code] || c.updatedAt > store.classes[c.code].updatedAt)) store.classes[c.code] = c; }
      if (store.classes[hot.store.current]) store.current = hot.store.current;
    }
    atHome = !(hot && hot.inClass && store.classes[store.current]);
    window.addEventListener('towerart', () => { if (!V.running()) render(); });
    V.init($('#cv')); V.setLowFx(store.lowFx); S.set(store.sound, store.vol); render();
    if (atHome) openClasses();
    initCloud();
  }
  const hotApi = window.claude && window.claude.hot;
  if (hotApi && hotApi.snapshot) hotApi.snapshot(() => ({ inClass: !atHome, store: { current: store.current, classes: store.classes } }));
  if (hotApi && hotApi.ready) hotApi.ready(start); else start((hotApi && hotApi.data) || {});

  window.__tower = { store: () => store, cur, stu, award, unaward, build, upgrade, removeRoom, canPlace, endSession, doReset, applyDay, landmarkTokens };   // for testing
})();
