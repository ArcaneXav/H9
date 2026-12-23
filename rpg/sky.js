/* sky.js: the season and weather the teacher sees. Three modes, saved per class in settings.sky:
     auto   (default)  season from the real date in Seoul; weather from a live Seoul report, or the likely weather for the date when there is no internet
     manual            the teacher picks one of four seasons and one of eight weathers
     game              the game's own calendar and weather, as before
   This is LOOKS ONLY (and town remarks). Gold per point, shop prices, fights and the lesson clock keep using the game's own calendar. */
(function () {
  'use strict';
  const G = window.Game, $ = G.$, esc = G.esc;
  const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'], SNAME = { Spring: 'Spring', Summer: 'Summer', Autumn: 'Fall', Winter: 'Winter' };
  const WX = ['sunny', 'normal', 'cloudy', 'dust', 'lrain', 'hrain', 'lsnow', 'hsnow'];
  const WNAME = { sunny: 'Sunny', normal: 'Normal', cloudy: 'Cloudy', dust: 'Air dust', lrain: 'Light rain', hrain: 'Heavy rain', lsnow: 'Light snow', hsnow: 'Heavy snow' };
  const ICON = { sunny: 'sun', normal: 'cloud', cloudy: 'overcast', dust: 'dust', lrain: 'rain', hrain: 'hrain', lsnow: 'snow', hsnow: 'hsnow' };
  const FROM_GAME = { sun: 'sunny', moon: 'sunny', petal: 'sunny', cloud: 'cloudy', wind: 'normal', rain: 'lrain', storm: 'hrain', snow: 'lsnow' };
  const now = () => Date.now() + (window.__off || 0);

  /* ----- the real date in Seoul (UTC+9, no summer time) ----- */
  function seoul(t) { const d = new Date((t || now()) + 9 * 3600000); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours() }; }
  function seasonOfMonth(m) { return m >= 3 && m <= 5 ? 'Spring' : m >= 6 && m <= 8 ? 'Summer' : m >= 9 && m <= 11 ? 'Autumn' : 'Winter'; }
  /* GUESS: how often each weather comes in Seoul, per 100 days of a season. Used only when there is no live report. */
  const LIKELY = {
    Spring: [['sunny', 25], ['normal', 30], ['cloudy', 15], ['dust', 15], ['lrain', 12], ['hrain', 3]],
    Summer: [['sunny', 20], ['normal', 25], ['cloudy', 15], ['dust', 3], ['lrain', 15], ['hrain', 22]],
    Autumn: [['sunny', 35], ['normal', 35], ['cloudy', 15], ['dust', 3], ['lrain', 10], ['hrain', 2]],
    Winter: [['sunny', 30], ['normal', 25], ['cloudy', 15], ['dust', 10], ['lsnow', 14], ['hsnow', 6]]
  };
  function likely(t) {                                    // the same answer all day: it depends on the date only
    const s = seoul(t), season = seasonOfMonth(s.m); let h = 2166136261;
    for (const ch of s.y + '-' + s.m + '-' + s.d) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    let r = h % 100; for (const [w, n] of LIKELY[season]) { if (r < n) return w; r -= n; } return 'normal';
  }

  /* ----- the live Seoul report (Open-Meteo: free, no key, no account). Only the city's position is sent, nothing about the class. ----- */
  const URL_WX = 'https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.978&current=weather_code&timezone=Asia%2FSeoul';
  const URL_AIR = 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=37.5665&longitude=126.978&current=pm10,pm2_5&timezone=Asia%2FSeoul';
  const KEEP_MS = 20 * 60000, CACHE = 'h9rpg.wx';
  function fromCode(code, pm10, pm25) {                   // WMO weather code to one of the eight
    const c = Number(code); if (!Number.isFinite(c)) return null;
    if ([71, 77, 85].includes(c)) return 'lsnow'; if ([73, 75, 86].includes(c)) return 'hsnow';
    if ([51, 53, 56, 61, 80].includes(c)) return 'lrain'; if ([55, 57, 63, 65, 66, 67, 81, 82, 95, 96, 99].includes(c)) return 'hrain';
    if (Number(pm10) >= 81 || Number(pm25) >= 36) return 'dust';      // Korea's "bad" air level
    if (c === 0) return 'sunny'; if (c === 1 || c === 2) return 'normal'; if (c === 3 || c === 45 || c === 48) return 'cloudy';
    return null;
  }
  let live = null, asking = false, lastTry = 0;
  try { const j = JSON.parse(localStorage.getItem(CACHE) || 'null'); if (j && WX.includes(j.wx) && Number(j.t) > 0) live = { wx: j.wx, t: Number(j.t) }; } catch (e) { /* no cache */ }
  function getJSON(url) {
    const ctl = typeof AbortController === 'function' ? new AbortController() : null, timer = setTimeout(() => ctl && ctl.abort(), 6000);
    return fetch(url, ctl ? { signal: ctl.signal } : undefined).then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); }).finally(() => clearTimeout(timer));
  }
  function ask() {
    if (asking || now() - lastTry < 60000 || typeof fetch !== 'function') return; asking = true; lastTry = now();
    getJSON(URL_WX).then(a => getJSON(URL_AIR).catch(() => null).then(b => {
      const wx = fromCode(a && a.current && a.current.weather_code, b && b.current && b.current.pm10, b && b.current && b.current.pm2_5);
      if (!wx) throw new Error('no weather in the answer');
      live = { wx, t: now() }; try { localStorage.setItem(CACHE, JSON.stringify(live)); } catch (e) { /* full */ }
    })).catch(() => { /* no internet, or the page may not reach the service: the likely weather is used */ }).finally(() => { asking = false; G.render(); });
  }
  const fresh = () => live && now() - live.t < KEEP_MS && now() >= live.t;

  /* ----- what to show for a class ----- */
  function setting(c) { const s = c && c.settings && c.settings.sky; return s && ['auto', 'manual', 'game'].includes(s.mode) ? s : { mode: 'auto' }; }
  /* li = the lesson clock of the class, gameWx = the game's own weather key for today */
  function of(c, li, gameWx) {
    const s = setting(c); let out;
    if (s.mode === 'manual') out = { mode: 'manual', season: SEASONS.includes(s.season) ? s.season : 'Spring', wx: WX.includes(s.wx) ? s.wx : 'normal', src: 'manual' };
    else if (s.mode === 'game') out = { mode: 'game', season: li.season, wx: FROM_GAME[gameWx] || 'normal', src: 'game' };
    else {
      if (!fresh()) ask();
      // an older report is still better than a guess for a few hours; after that the likely weather takes over
      const ok = live && now() - live.t < 3 * 3600000 && now() >= live.t;
      out = { mode: 'auto', season: seasonOfMonth(seoul().m), wx: ok ? live.wx : likely(), src: ok ? 'real' : 'likely' };
    }
    out.name = WNAME[out.wx]; out.seasonName = SNAME[out.season]; out.icon = ICON[out.wx]; out.night = li && li.key === 'night';
    cur = out; document.body.dataset.season = out.season; document.body.dataset.wx = out.wx; kick();
    return out;
  }
  let cur = null;

  /* ----- the settings rows and the chooser on the day badge ----- */
  function rows(c) {
    const s = setting(c), b = (act, v, label, on, tip) => `<button class="btn sm ${on ? 'on' : ''}" data-act="${act}" data-v="${v}"${tip ? ` title="${tip}"` : ''}>${label}</button>`;
    const man = s.mode === 'manual', note = s.mode === 'auto' ? (cur && cur.src === 'real' ? 'Now: ' + cur.seasonName + ', ' + cur.name + ' (live Seoul report).' : 'Now: ' + (cur ? cur.seasonName + ', ' + cur.name : '') + ' (likely weather for the date; no live report reached).')
      : s.mode === 'game' ? 'The game’s own calendar: two seasons pass in each lesson.' : 'Your choice stays until you change it.';
    return `<div class="fl skyrow"><span>Season and weather</span><div class="row tight wrap" id="skyModes">${b('skyMode', 'auto', 'Automatic', s.mode === 'auto', 'Real date and Seoul weather')}${b('skyMode', 'manual', 'My choice', man, 'Pick a season and a weather')}${b('skyMode', 'game', 'Game calendar', s.mode === 'game', 'The game’s own seasons')}</div></div>
      ${man ? `<div class="fl skyrow"><span>Season</span><div class="row tight wrap" id="skySeasons">${SEASONS.map(k => b('skySeason', k, SNAME[k], s.season === k)).join('')}</div></div>
      <div class="fl skyrow"><span>Weather</span><div class="row tight wrap" id="skyWxs">${WX.map(k => b('skyWx', k, WNAME[k], s.wx === k)).join('')}</div></div>` : ''}
      <p class="dim skynote" id="skyNote">${esc(note)} Looks and town remarks only: points, gold and prices do not change.</p>`;
  }
  let where = '';
  function openChooser() { const c = G.cur(); if (!c) return; where = 'chooser'; G.modal(`<h2>Season and weather · ${esc(c.code)}</h2>${rows(c)}<div class="row end"><button class="btn primary" data-act="close">Done</button></div>`, 'narrow'); }
  function act(a, t) {
    const c = G.cur(); if (!c) return;
    if (a === 'skyOpen') return openChooser();
    if (a !== 'skyMode' && a !== 'skySeason' && a !== 'skyWx') return;
    const s = setting(c), v = t.dataset.v, shown = cur || {};
    let n = { mode: s.mode, season: s.season, wx: s.wx };
    if (a === 'skyMode' && ['auto', 'manual', 'game'].includes(v)) { n.mode = v; if (v === 'manual') { n.season = SEASONS.includes(s.season) ? s.season : shown.season || 'Spring'; n.wx = WX.includes(s.wx) ? s.wx : shown.wx || 'normal'; } }
    if (a === 'skySeason' && SEASONS.includes(v)) { n.mode = 'manual'; n.season = v; n.wx = WX.includes(n.wx) ? n.wx : 'normal'; }
    if (a === 'skyWx' && WX.includes(v)) { n.mode = 'manual'; n.wx = v; n.season = SEASONS.includes(n.season) ? n.season : 'Spring'; }
    c.settings.sky = n.mode === 'manual' ? { mode: 'manual', season: n.season, wx: n.wx } : SEASONS.includes(n.season) && WX.includes(n.wx) ? { mode: n.mode, season: n.season, wx: n.wx } : { mode: n.mode };
    G.save(); G.render();
    if (document.querySelector('.veil #skyModes')) { if (where === 'chooser') openChooser(); else { const sb = document.querySelector('#top [data-act="settings"]'); if (sb) sb.click(); } }
  }
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-act]'); if (t && t.dataset.act === 'settings') where = ''; }, true);

  /* ----- the animated weather: one small canvas, drawn about 30 times a second, stopped when the page is hidden ----- */
  const P = {                                             // n = particles at 1366 px wide; tint = light over the scene
    sunny: { n: 0, tint: 'rgba(255, 236, 170, .10)', glow: 1 },
    normal: { n: 0, clouds: 5, cloudA: .5, tint: 'rgba(255, 255, 255, .02)' },
    cloudy: { n: 0, clouds: 11, cloudA: .62, tint: 'rgba(70, 80, 100, .26)', grey: 1 },
    dust: { n: 70, kind: 'mote', tint: 'rgba(196, 164, 96, .36)', haze: 1 },
    lrain: { n: 110, kind: 'rain', tint: 'rgba(50, 64, 92, .24)', clouds: 6, cloudA: .4, grey: 1 },
    hrain: { n: 340, kind: 'rain', heavy: 1, tint: 'rgba(28, 38, 64, .42)', clouds: 9, cloudA: .5, grey: 1 },
    lsnow: { n: 90, kind: 'snow', tint: 'rgba(220, 232, 250, .12)' },
    hsnow: { n: 300, kind: 'snow', heavy: 1, tint: 'rgba(226, 236, 250, .30)', haze: 1, bank: 1 }
  };
  let cv = null, ctx = null, parts = [], clouds = [], drawn = '', raf = 0, lastT = 0, W = 0, H = 0, strength = 1, frames = 0;
  const low = () => document.body.classList.contains('lowfx') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  /* where the weather shows: the timer view when it is open, the arena, dungeon and castle board, else the town. Other windows (shop, settings) are indoors. */
  function host() {
    const tv = $('#timerView'); if (tv && !tv.hidden) return { el: tv, k: 'timer', s: 1 };
    const tm = $('#townMap'); if (tm && !tm.hidden && !document.querySelector('.veil')) return { el: tm, k: 'map', s: 1 };
    const wm = $('#worldMap'); if (wm && !wm.hidden && !document.querySelector('.veil')) return { el: wm, k: 'world', s: 1 };
    const veil = document.querySelector('.veil');
    if (veil) { const out = veil.querySelector('.raid, .dun, .cboard'); return out ? { el: out, k: out.className.split(' ')[0], s: out.classList.contains('dun') ? .45 : .7 } : null; }
    if (document.body.classList.contains('home')) return null;
    const st = $('#stage'); return st ? { el: st, k: 'town', s: 1 } : null;
  }
  function seed(p) {
    const n = Math.round((p.n || 0) * Math.max(.6, W / 1366) * (low() ? .35 : 1)); parts = [];
    for (let i = 0; i < n; i++) parts.push(mk(p, true));
    clouds = []; for (let i = 0; i < (p.clouds || 0); i++) clouds.push({ x: Math.random() * (W + 600) - 300, y: Math.random() * H * .34 - 30, r: 90 + Math.random() * 150, v: 4 + Math.random() * 9, a: .55 + Math.random() * .45 });
  }
  function mk(p, any) {
    const y = any ? Math.random() * H : -20;
    if (p.kind === 'rain') { const z = .5 + Math.random() * .5; return { x: Math.random() * (W + 200) - 100, y, z, v: (p.heavy ? 1250 : 900) * z, l: (p.heavy ? 26 : 17) * z }; }
    if (p.kind === 'snow') { const z = .35 + Math.random() * .65; return { x: Math.random() * W, y, z, v: (p.heavy ? 115 : 70) * z, r: (p.heavy ? 3.6 : 2.8) * z, ph: Math.random() * 6.3, sw: 18 + Math.random() * 28 }; }
    return { x: Math.random() * W, y: Math.random() * H, z: Math.random(), v: 8 + Math.random() * 16, r: .8 + Math.random() * 1.7, ph: Math.random() * 6.3 };
  }
  function paint(p, dt, t) {
    ctx.clearRect(0, 0, W, H);
    const bare = cv.dataset.host === 'world' && (p.bank || p.kind === 'rain');     // the snowy and rainy World Maps are their own painted pictures: only flakes or drops fall over them
    if (p.tint && !bare) { ctx.fillStyle = p.tint; ctx.fillRect(0, 0, W, H); }
    if (cur && cur.night && p.glow) { /* a clear night: no sun glow */ } else if (p.glow) {
      const g = ctx.createRadialGradient(W * .86, -H * .05, 10, W * .86, -H * .05, H * .95); g.addColorStop(0, 'rgba(255, 244, 190, .55)'); g.addColorStop(.35, 'rgba(255, 232, 150, .16)'); g.addColorStop(1, 'rgba(255, 232, 150, 0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(W * .86, -H * .05); ctx.rotate(Math.sin(t / 9000) * .035);
      for (let i = 0; i < 6; i++) { const a = 1.75 + i * .2; ctx.fillStyle = `rgba(255, 244, 200, ${.055 + .03 * Math.sin(t / 2600 + i)})`; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * H * 1.5, Math.sin(a) * H * 1.5); ctx.lineTo(Math.cos(a + .07) * H * 1.5, Math.sin(a + .07) * H * 1.5); ctx.fill(); }
      ctx.restore();
    }
    if (p.haze && !bare) { const g = ctx.createLinearGradient(0, 0, 0, H); const c = p.kind === 'snow' ? '236, 242, 252' : '205, 178, 118'; g.addColorStop(0, `rgba(${c}, .30)`); g.addColorStop(.55, `rgba(${c}, .16)`); g.addColorStop(1, `rgba(${c}, .05)`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    for (const c of clouds) {                             // soft drifting clouds along the top
      c.x += c.v * dt; if (c.x - c.r * 2 > W) c.x = -c.r * 2;
      const col = p.grey ? '120, 128, 146' : '255, 255, 255', g = ctx.createRadialGradient(c.x, c.y, c.r * .15, c.x, c.y, c.r);
      g.addColorStop(0, `rgba(${col}, ${p.cloudA * c.a})`); g.addColorStop(1, `rgba(${col}, 0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r * 1.9, c.r * .62, 0, 0, 6.3); ctx.fill();
    }
    if (p.bank && !bare) {                                         // heavy snow lies deep: a white ground, drifts along the bottom and snow settled on the scene
      const g = ctx.createLinearGradient(0, H * .42, 0, H); g.addColorStop(0, 'rgba(255, 255, 255, 0)'); g.addColorStop(.55, 'rgba(250, 252, 255, .38)'); g.addColorStop(1, 'rgba(255, 255, 255, .78)'); ctx.fillStyle = g; ctx.fillRect(0, H * .42, W, H * .58);
      for (let i = 0; i < 9; i++) { const x = (i + .5) / 9 * W + Math.sin(i * 2.4) * W * .03, r = W * (.09 + .03 * Math.cos(i * 1.7)), y = H * (1.0 - .015 * (i % 3)), d = ctx.createRadialGradient(x, y, r * .2, x, y, r); d.addColorStop(0, 'rgba(255, 255, 255, .95)'); d.addColorStop(.7, 'rgba(246, 250, 255, .8)'); d.addColorStop(1, 'rgba(246, 250, 255, 0)'); ctx.fillStyle = d; ctx.beginPath(); ctx.ellipse(x, y, r * 1.5, r * .62, 0, 0, 6.3); ctx.fill(); }
    }
    if (p.kind === 'rain') {
      ctx.lineCap = 'round';
      for (const q of parts) { q.y += q.v * dt; q.x -= q.v * .16 * dt; if (q.y > H + 20) { Object.assign(q, mk(p)); }
        ctx.strokeStyle = `rgba(196, 220, 255, ${.28 + q.z * .34})`; ctx.lineWidth = p.heavy ? 1.2 + q.z : .9 + q.z * .7; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x + q.l * .16, q.y - q.l); ctx.stroke(); }
      if (p.heavy) { const g = ctx.createLinearGradient(0, H * .78, 0, H); g.addColorStop(0, 'rgba(200, 220, 255, 0)'); g.addColorStop(1, 'rgba(200, 220, 255, .16)'); ctx.fillStyle = g; ctx.fillRect(0, H * .78, W, H * .22); }
    } else if (p.kind === 'snow') {
      for (const q of parts) { q.y += q.v * dt; q.ph += dt * 1.1; const x = q.x + Math.sin(q.ph) * q.sw * q.z; if (q.y > H + 8) { Object.assign(q, mk(p)); }
        ctx.fillStyle = `rgba(255, 255, 255, ${.5 + q.z * .45})`; ctx.beginPath(); ctx.arc(x, q.y, q.r, 0, 6.3); ctx.fill(); }
    } else if (p.kind === 'mote') {
      for (const q of parts) { q.x += q.v * dt; q.ph += dt * .6; if (q.x > W + 6) q.x = -6;
        ctx.fillStyle = `rgba(236, 214, 160, ${.16 + q.z * .26})`; ctx.beginPath(); ctx.arc(q.x, q.y + Math.sin(q.ph) * 9, q.r, 0, 6.3); ctx.fill(); }
    }
    frames++;
  }
  function loop(t) {
    raf = 0; const h = host(), wx = cur && cur.wx;
    if (!h || !wx || !G.cur()) { if (cv) cv.style.display = 'none'; drawn = ''; return; }
    if (!cv) { cv = document.createElement('canvas'); cv.id = 'wxfx'; cv.setAttribute('aria-hidden', 'true'); ctx = cv.getContext('2d'); }
    // in town the weather is behind the students and their score cards, so names and scores stay sharp
    if (cv.parentNode !== h.el) { if ((h.k === 'timer' || h.k === 'map' || h.k === 'world') && h.el.firstChild) h.el.insertBefore(cv, h.el.firstChild); else if (h.k === 'town' && $('#daypill')) h.el.insertBefore(cv, $('#daypill')); else h.el.appendChild(cv); }
    cv.style.display = ''; cv.dataset.host = h.k; cv.dataset.wx = wx; cv.style.opacity = h.s;
    const r = h.el.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), hh = Math.max(1, Math.round(r.height)), key = wx + '|' + h.k + '|' + w + 'x' + hh + '|' + (low() ? 1 : 0) + '|' + (cur.night ? 1 : 0);
    const p = P[wx];
    if (key !== drawn) { W = cv.width = w; H = cv.height = hh; seed(p); drawn = key; lastT = t; cv.dataset.n = parts.length; cv.dataset.clouds = clouds.length; paint(p, 0, t); }
    else if (!low() && t - lastT >= 30) { paint(p, Math.min(.06, (t - lastT) / 1000), t); lastT = t; }
    if (!document.hidden) raf = requestAnimationFrame(loop);           // low-motion mode keeps the still picture and only watches for a change
  }
  function kick() { if (!raf && !document.hidden) raf = requestAnimationFrame(loop); }
  document.addEventListener('visibilitychange', kick);
  new MutationObserver(kick).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'style'] });

  window.Sky = { of, rows, WNAME, SNAME, get cur() { return cur; } };
  window.SkyExt = { act };
  window.__sky = { fromCode, likely, seoul, seasonOfMonth, setLive(wx, ageMs) { live = wx ? { wx, t: now() - (ageMs || 0) } : null; lastTry = now(); G.render(); }, retry() { lastTry = 0; live = null; G.render(); }, get live() { return live; }, get frames() { return frames; }, get parts() { return parts.length; }, URL_WX, URL_AIR };
  G.render();
})();
