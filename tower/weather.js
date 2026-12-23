/* H9 Tower: season and weather. Two parts: which season and weather it is now (the real ones in Seoul, or the usual ones for the date when there is no internet), and the moving pictures of the sky.
   Nothing here changes a number of the game; what weather does to people is in sim.js (WEATHER). Only Seoul's position is sent to the weather service, nothing about the class or the user. */
(function () {
  'use strict';
  const KEY = window.H9_PREVIEW ? 'h9tower.preview.weather' : 'h9tower.weather', KINDS = ['sunny', 'normal', 'dust', 'rain1', 'rain2', 'snow1', 'snow2'], HOUR = 3600e3, FRESH = 0.5 * HOUR, OLD = 3 * HOUR;
  const PLACE = 'latitude=37.5665&longitude=126.978&timezone=Asia%2FSeoul', SKY_URL = 'https://api.open-meteo.com/v1/forecast?' + PLACE + '&current=temperature_2m,precipitation,weather_code', AIR_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality?' + PLACE + '&current=pm10,pm2_5';

  /* ---------- the date in Korea ---------- */
  const now = () => (window.__wxNow && window.__wxNow.at) || Date.now();              // the tests can set the clock
  const korea = () => new Date(now() + 9 * HOUR), day = () => korea().toISOString().slice(0, 10);
  const seasonOf = m => (m < 2 || m === 11 ? 3 : m < 5 ? 0 : m < 8 ? 1 : 2), season = () => seasonOf(korea().getUTCMonth());
  /* The usual weather of each month in Seoul, for a day without internet: chance in % of dust, light rain, heavy rain, light snow, heavy snow, sunny; the rest is normal. GUESS: rounded from the usual pattern of the year */
  const USUAL = [[8, 2, 0, 18, 6, 36], [12, 4, 0, 14, 4, 36], [24, 16, 2, 0, 0, 32], [22, 20, 4, 0, 0, 32], [14, 20, 6, 0, 0, 36], [4, 24, 14, 0, 0, 30], [0, 26, 30, 0, 0, 20], [0, 24, 24, 0, 0, 26], [2, 18, 10, 0, 0, 40], [4, 12, 3, 0, 0, 50], [10, 18, 3, 0, 0, 38], [8, 3, 0, 18, 6, 36]];
  function usual(d) {
    let h = 2166136261; for (const ch of d) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13;
    let k = (h >>> 0) / 4294967296 * 100; const u = USUAL[Number(d.slice(5, 7)) - 1], order = ['dust', 'rain1', 'rain2', 'snow1', 'snow2', 'sunny'];
    for (let i = 0; i < 6; i++) if ((k -= u[i]) < 0) return order[i]; return 'normal';
  }

  /* ---------- the real weather ---------- */
  /* WMO weather codes to our seven kinds. Air dust: fine dust from 36 or dust from 81, where the Korean scale starts to say "bad". Rain and snow win over dust */
  function kindOf(code, mm, pm10, pm25) {
    if ([75, 86].includes(code)) return 'snow2'; if ([71, 73, 77, 85].includes(code)) return 'snow1';
    if ([65, 67, 82, 95, 96, 97, 99].includes(code) || ([63, 81].includes(code) && mm >= 1)) return 'rain2'; if (code >= 51 && code <= 82) return 'rain1';      // mm: in the last 15 minutes
    if (pm25 >= 36 || pm10 >= 81) return 'dust'; return code <= 1 ? 'sunny' : 'normal';
  }
  let real = null, busy = null; const heard = [];
  try { const r = JSON.parse(localStorage.getItem(KEY)); if (r && KINDS.includes(r.kind) && Number.isFinite(r.at)) real = { kind: r.kind, temp: Number.isFinite(r.temp) ? r.temp : null, at: r.at }; } catch (e) { /* none */ }
  const age = () => (real ? now() - real.at : Infinity), good = () => age() >= -60e3 && age() < OLD;
  async function ask(url) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 8000);
    try { const r = await fetch(url, { signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error(r.status); return (await r.json()).current; } finally { clearTimeout(t); }
  }
  /* reads the weather at most every half hour. Without an answer the game simply uses the usual weather of the date */
  function refresh() {
    if (window.__wxNow || busy || age() < FRESH) return busy || Promise.resolve();
    return (busy = (async () => {
      const [a, b] = await Promise.all([ask(SKY_URL), ask(AIR_URL).catch(() => null)]); if (!a || !Number.isFinite(a.weather_code)) return;
      real = { kind: kindOf(a.weather_code, a.precipitation || 0, b ? b.pm10 : 0, b ? b.pm2_5 : 0), temp: Number.isFinite(a.temperature_2m) ? Math.round(a.temperature_2m) : null, at: now() };
      try { localStorage.setItem(KEY, JSON.stringify(real)); } catch (e) { /* works without storage */ } heard.forEach(f => f());
    })().catch(() => { /* no internet */ }).finally(() => { busy = null; }));
  }
  /* the weather for the automatic setting: { kind, temp, real } */
  function auto() { if (window.__wxNow) return { kind: window.__wxNow.kind || usual(day()), temp: null, real: false }; return good() ? { kind: real.kind, temp: real.temp, real: true } : { kind: usual(day()), temp: null, real: false }; }
  let lastDay = day(); setInterval(() => { if (document.hidden) return; refresh(); if (day() !== lastDay) { lastDay = day(); heard.forEach(f => f()); } }, 60e3);
  window.addEventListener('online', refresh); document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

  /* ================= pictures =================
     Everything is worked out from the clock t (seconds), so nothing has to be remembered between two frames. o: { c, W, H, t, kind, season, night (0 to 1), low, tint } */
  const TAU = 6.2832, frac = v => v - Math.floor(v), rnd = n => frac(Math.sin(n * 12.9898 + 4.137) * 43758.5453), lerp = (a, b, k) => a + (b - a) * k;
  const sprites = {};
  const sprite = (k, w, h, f) => { if (!sprites[k]) { const p = document.createElement('canvas'); p.width = w; p.height = h; f(p.getContext('2d')); sprites[k] = p; } return sprites[k]; };
  const blob = (c, x, y, r, rgb, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(0.55, 'rgba(' + rgb + ',' + a * 0.55 + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
  const flake = () => sprite('flake', 32, 32, c => blob(c, 16, 16, 16, '255,255,255', 1));
  /* a heavy cloud: dark below, lighter on top */
  const cloud = (rgbTop, rgbLow) => sprite('cloud' + rgbTop + rgbLow, 420, 200, c => {
    for (let i = 0; i < 16; i++) { const x = 70 + i * 18.5, r = 46 + 26 * Math.sin(i / 15 * Math.PI) + rnd(i) * 14; blob(c, x, 96 - Math.sin(i / 15 * Math.PI) * 24, r, rgbTop, 0.75); }
    for (let i = 0; i < 12; i++) blob(c, 84 + i * 23, 122 + rnd(i + 40) * 12, 44 + rnd(i + 9) * 14, rgbLow, 0.7);
  });
  /* the whole cloud cover in one picture that joins at its ends, so a frame only has to move it. Kept for the last few skies */
  const decks = [];
  function deck(kind, L, W, H, night) {
    const key = [kind, W, H, night].join(); let d = decks.find(q => q.key === key); if (d) return d.p; const p = document.createElement('canvas'), w = Math.max(420, W / 2.6), s = cloud(dim(L.up, night), dim(L.dn, night)); p.width = Math.ceil(W / 2); p.height = Math.ceil(H * 0.31);
    const c = p.getContext('2d'); c.scale(p.width / W, p.height / (H * 0.62)); c.globalAlpha = 0.9;
    for (let i = 0; i < L.n; i++) { const z = 0.75 + rnd(i) * 0.6, x = frac(i / L.n + rnd(i + 3) * 0.08) * W, y = -H * 0.08 + (i % 3) * H * 0.075 + rnd(i + 7) * 14 - (i % 2) * 26; for (const k of [-1, 0, 1]) c.drawImage(s, x + k * W - w * z / 2, y, w * z, w * z * 0.47); }
    decks.push({ key, p }); if (decks.length > 6) decks.shift(); return p;
  }
  /* how the sky changes: colours at the top and at the horizon, how much of them, how much sun is left, cloud colours and how many clouds */
  const LOOK = {
    sunny: { top: '20,120,226', low: '176,226,255', k: 0.42, sun: 1 }, normal: { k: 0, sun: 1 }, dust: { top: '196,180,142', low: '232,216,176', k: 0.86, sun: 0.5 },
    rain1: { top: '112,130,152', low: '178,192,206', k: 0.88, sun: 0, up: '150,163,180', dn: '118,132,152', n: 9 }, rain2: { top: '44,54,76', low: '98,114,136', k: 0.96, sun: 0, up: '82,94,116', dn: '44,54,74', n: 13 },
    snow1: { top: '154,176,202', low: '222,232,242', k: 0.84, sun: 0, up: '224,232,242', dn: '184,198,216', n: 9 }, snow2: { top: '122,140,164', low: '204,214,226', k: 0.95, sun: 0, up: '190,202,218', dn: '146,162,184', n: 13 }
  };
  const TONE = ['255,205,226', '120,205,255', '255,206,150', '214,232,250'];           // a breath of the season near the horizon
  const look = k => LOOK[k] || LOOK.normal, dim = (rgb, n) => rgb.split(',').map((v, i) => Math.round(lerp(Number(v), [12, 14, 34][i], n * 0.8))).join(',');

  /* the colour of the sky, drawn over the usual one of the hour */
  function sky(o) {
    const { c, W, H, night } = o, L = look(o.kind), day1 = 1 - night;
    if (L.k) { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(' + dim(L.top, night) + ',' + L.k + ')'); g.addColorStop(1, 'rgba(' + dim(L.low, night) + ',' + L.k * (o.kind === 'sunny' ? 0.5 : 1) + ')'); c.globalAlpha = o.kind === 'sunny' ? day1 : 1; c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
    if ((o.kind === 'normal' || o.kind === 'sunny') && day1 > 0) { const g = c.createLinearGradient(0, H * 0.35, 0, H); g.addColorStop(0, 'rgba(' + TONE[o.season] + ',0)'); g.addColorStop(1, 'rgba(' + TONE[o.season] + ',' + 0.62 * day1 + ')'); c.fillStyle = g; c.fillRect(0, H * 0.35, W, H * 0.65); }
  }
  /* the sun at x, y */
  function sun(o, x, y) {
    const { c, t } = o; if (o.kind === 'sunny') {
      const k = Math.max(0, 1 - o.night); c.save(); c.globalAlpha = k; blobAt(c, x, y, 230, '255,244,190', 0.85); c.translate(x, y); c.rotate(t * 0.03);
      for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); const len = 130 + 34 * Math.sin(t * 0.7 + i * 2.4), g = c.createLinearGradient(0, -34, 0, -len); g.addColorStop(0, 'rgba(255,246,200,.5)'); g.addColorStop(1, 'rgba(255,246,200,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(-5, -34); c.lineTo(5, -34); c.lineTo(15, -len); c.lineTo(-15, -len); c.fill(); } c.restore();
      disc(c, x, y, 37, '#ffe38a'); disc(c, x, y, 32, '#fff6cf');
    } else if (o.kind === 'dust') { blobAt(c, x, y, 90, '255,236,190', 0.5); disc(c, x, y, 24, 'rgba(255,240,206,.8)'); } else disc(c, x, y, 26, '#fff3b0');
  }
  const blobAt = (c, x, y, r, rgb, a) => blob(c, x, y, r, rgb, a), disc = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const leftSun = k => look(k).sun, overcast = k => !!look(k).n;

  /* behind the tower: clouds, haze, lightning and what falls far away */
  function back(o) {
    const { c, W, H, t, kind } = o, L = look(kind);
    if (L.n) {
      const s = deck(kind, L, W, H, Math.round(o.night * 4) / 4), x = frac(t * 0.0035) * W; c.drawImage(s, x - W, 0, W, H * 0.62); c.drawImage(s, x, 0, W, H * 0.62);
    }
    if (kind === 'dust') {
      const s = sprite('haze', 400, 160, q => { for (let i = 0; i < 9; i++) blob(q, 80 + i * 30, 80 + (rnd(i) - 0.5) * 34, 66, '206,176,120', 0.4); });
      for (let i = 0; i < (o.low ? 4 : 9); i++) { const x = frac(rnd(i) + t * (0.012 + rnd(i + 5) * 0.012)) * (W + 900) - 800; c.globalAlpha = 0.75 * (1 - o.night * 0.6); c.drawImage(s, x, H * (0.06 + 0.1 * i), 760, 210); } c.globalAlpha = 1;
    }
    if (kind === 'rain2' && !o.low) {                                                    // far lightning, soft and rare: one slow glow about every 16 seconds
      const n = Math.floor(t / 16), q = frac(t / 16) * 16 - 1 - rnd(n) * 11; if (q > 0 && q < 1.1) { const x = W * (0.12 + rnd(n + 50) * 0.76), a = Math.sin(q / 1.1 * Math.PI) * 0.42; blob(c, x, H * 0.12, Math.min(W, H) * 0.7, '214,226,255', a); c.strokeStyle = 'rgba(236,242,255,' + a * 1.5 + ')'; c.lineWidth = 2.2; c.beginPath(); let px = x, py = H * 0.12; c.moveTo(px, py); for (let i = 0; i < 7; i++) { px += (rnd(n * 7 + i) - 0.5) * 46; py += H * 0.055; c.lineTo(px, py); } c.stroke(); }
    }
    fall(o, 0);
  }
  /* rain and snow in layers, far ones small and slow; petals in spring and leaves in the fall. near: 0 behind the tower, 1 in front of it */
  function fall(o, near, share) {
    const { c, W, H, t, kind } = o, q = (o.low ? 0.35 : 1) * (share || 1) * Math.max(0.6, W / 1300);
    if (kind === 'rain1' || kind === 'rain2') {
      const hard = kind === 'rain2', slant = hard ? 0.2 : 0.07;
      for (const [n, len, v, a, lw] of near ? [[hard ? 120 : 48, hard ? 44 : 24, hard ? 1.9 : 1.15, hard ? 0.5 : 0.62, hard ? 1.9 : 1.6]] : [[hard ? 260 : 100, hard ? 22 : 12, hard ? 1.35 : 0.8, hard ? 0.34 : 0.5, 1.1], [hard ? 170 : 90, hard ? 33 : 19, hard ? 1.6 : 1, hard ? 0.44 : 0.6, 1.5]]) {
        c.strokeStyle = 'rgba(222,234,250,' + a + ')'; c.lineWidth = lw; c.beginPath(); const N = Math.round(n * q);
        for (let i = 0; i < N; i++) { const p = t * v * (0.92 + rnd(i) * 0.16) + rnd(i + 11), y = frac(p) * (H + 80) - 60, x = rnd(i * 1.7 + Math.floor(p) * 3.1 + n) * (W + H * slant) - y * slant + H * slant * 0.2, l = len * (0.8 + rnd(i + 2) * 0.4); c.moveTo(x, y); c.lineTo(x - l * slant, y + l); } c.stroke();
      }
    } else if (kind === 'snow1' || kind === 'snow2') {
      const s = flake(), hard = kind === 'snow2', wind = hard ? 70 : 12;
      for (const [n, r, v, a] of near ? [[hard ? 95 : 26, hard ? 8.5 : 7, hard ? 0.24 : 0.12, 0.95]] : [[hard ? 330 : 90, 3.6, hard ? 0.11 : 0.055, 0.85], [hard ? 210 : 60, 5.8, hard ? 0.16 : 0.085, 0.95]]) {
        c.globalAlpha = a; const N = Math.round(n * q);
        for (let i = 0; i < N; i++) { const p = t * v * (0.8 + rnd(i) * 0.4) + rnd(i + 21), y = frac(p) * (H + 40) - 20, z = r * (0.7 + rnd(i + 5) * 0.7), x = frac(rnd(i * 2.3 + Math.floor(p) * 1.9 + n) + (y / H) * -wind / W * 3) * (W + 40) - 20 + Math.sin(t * (0.7 + rnd(i)) + i) * 13; c.drawImage(s, x - z, y - z, z * 2, z * 2); }
      } c.globalAlpha = 1;
    } else if (kind === 'dust') {
      c.fillStyle = near ? 'rgba(176,144,88,.42)' : 'rgba(186,156,100,.5)'; const N = Math.round((near ? 26 : 80) * q);
      for (let i = 0; i < N; i++) { const p = t * (0.03 + rnd(i) * 0.05) + rnd(i + 31), x = frac(p) * (W + 30) - 15, y = rnd(i * 1.3 + Math.floor(p)) * H + Math.sin(t * 0.8 + i) * 12, r = 0.8 + rnd(i + 4) * 1.5; c.fillRect(x, y, r * 2.4, r); }
    } else if (o.season === 0 || o.season === 2) {                                        // dry days only
      const N = Math.round((near ? 14 : 34) * q), col = o.season ? ['#d9772b', '#c2502a', '#e2a13a', '#a8642e'] : ['#ffb7d3', '#ffd0e2', '#ff9ec6', '#ffe3ee'];
      for (let i = 0; i < N; i++) { const p = t * (0.045 + rnd(i) * 0.03) + rnd(i + 41), y = frac(p) * (H + 30) - 15, x = frac(rnd(i * 1.9 + Math.floor(p) * 2.7 + near) + y / H * 0.14) * (W + 40) - 20 + Math.sin(t * 1.1 + i * 2) * 20, a = t * (0.8 + rnd(i)) + i, w = (o.season ? 9.5 : 7) * (near ? 1.3 : 1) * (0.7 + rnd(i + 8) * 0.6); c.save(); c.translate(x, y); c.rotate(a); c.scale(1, 0.45 + 0.5 * Math.abs(Math.sin(a * 1.3))); c.fillStyle = col[i % 4]; c.globalAlpha = (near ? 0.95 : 0.8) * (1 - o.night * 0.6); c.beginPath(); c.moveTo(-w, 0); c.quadraticCurveTo(0, -w * 0.9, w, 0); c.quadraticCurveTo(0, w * 0.9, -w, 0); c.fill(); c.restore(); }
      c.globalAlpha = 1;
    }
  }
  /* splashes on a flat surface: x from a to b at height y, in the units the canvas is set to */
  function splash(o, a, b, y, n, deep) {
    if (o.low || (o.kind !== 'rain1' && o.kind !== 'rain2')) return; const { c, t } = o, hard = o.kind === 'rain2'; c.strokeStyle = 'rgba(226,238,252,' + (hard ? 0.75 : 0.55) + ')'; c.lineWidth = 1.2; c.beginPath();
    for (let i = 0; i < n * (hard ? 1 : 0.45); i++) { const p = t * (hard ? 3 : 2) * (0.8 + rnd(i) * 0.4) + rnd(i + 61), k = frac(p), x = a + rnd(i * 2.1 + Math.floor(p) * 5.3) * (b - a), yy = y + rnd(i + Math.floor(p)) * deep, r = 1.5 + k * 5.5; if (k > 0.75) continue; c.moveTo(x - r, yy); c.quadraticCurveTo(x - r * 0.7, yy - 5 * (1 - k), x - r * 0.4, yy - 1); c.moveTo(x + r, yy); c.quadraticCurveTo(x + r * 0.7, yy - 5 * (1 - k), x + r * 0.4, yy - 1); } c.stroke();
  }
  window.H9Weather = { KINDS, season, auto, refresh, kindOf, usual, onChange: f => heard.push(f), moves: (k, s) => k !== 'normal' || s === 0 || s === 2, sky, sun, leftSun, overcast, back, fall, splash, _day: day, _seasonOf: seasonOf };
})();
