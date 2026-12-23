/* Painted heroes. One picture per job, body and hairstyle, in one file with its hair shape and skin shape beside it.
   The student's hair colour and skin tone are laid over the picture once, on a small canvas,
   and that canvas is reused. Nothing here reads pixels, so it also works from a local file. */
(function () {
  'use strict';
  const DIR = 'art/';
  let SPR = {};                                   // filled by Paint.setSprites (see paint-data.js)
  const imgs = {}, done = {}, waiting = {};
  const hex = c => { const n = parseInt(String(c).replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const lum = c => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
  const rgb = c => 'rgb(' + c.map(v => Math.round(Math.max(0, Math.min(255, v)))).join(',') + ')';
  function load(src, cb) {
    const e = imgs[src];
    if (e) { if (e.ok) cb(e.img); else e.q.push(cb); return; }
    const rec = imgs[src] = { ok: false, q: [cb], img: new Image() };
    rec.img.onload = () => { rec.ok = true; rec.q.splice(0).forEach(f => f(rec.img)); };
    rec.img.onerror = () => { rec.ok = true; rec.img = null; rec.q.splice(0).forEach(f => f(null)); };
    rec.img.src = src;
  }
  /* one file per hero, three parts side by side: the picture, the hair shape, the skin shape */
  function third(img, i) { const w = img.naturalWidth / 3, h = img.naturalHeight, c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, i * w, 0, w, h, 0, 0, w, h); return c; }
  function layer(w, h, mask, fill) {             // the mask shape filled with one colour
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.fillStyle = fill; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'destination-in'; x.drawImage(mask, 0, 0, w, h); return c;
  }
  function robe(x, w, h, tint, hm, sm) {           // recolour the purple cloth only: hair, skin, gold trim and the staff keep their colours
    try {
      const im = x.getImageData(0, 0, w, h), d = im.data, keep = new Uint8Array(w * h);
      [hm, sm].forEach(m => { if (!m) return; const t = document.createElement('canvas'); t.width = w; t.height = h; const tx = t.getContext('2d'); tx.drawImage(m, 0, 0, w, h); const a = tx.getImageData(0, 0, w, h).data; for (let i = 0; i < w * h; i++) if (a[i * 4 + 3] > 40) keep[i] = 1; });
      for (let i = 0; i < w * h; i++) {
        if (keep[i] || d[i * 4 + 3] < 8) continue;
        const r = d[i * 4] / 255, g = d[i * 4 + 1] / 255, b = d[i * 4 + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, df = mx - mn;
        if (df < 0.08) continue;
        const sat = df / (1 - Math.abs(2 * l - 1) || 1); let hue = mx === r ? ((g - b) / df) % 6 : mx === g ? (b - r) / df + 2 : (r - g) / df + 4; hue = (hue * 60 + 360) % 360;
        if (hue < 212 || hue > 305 || sat < 0.12) continue;
        let H = hue, S = sat, L = l;
        if (tint === 'w') { H = 225; S = sat * 0.12; L = Math.min(0.97, 0.7 + l * 0.34); } else if (tint === 'd') { H = 265; S = sat * 0.45; L = l * 0.4; } else { H = 352; S = Math.max(sat, 0.6); L = l * 0.95; }
        const C = (1 - Math.abs(2 * L - 1)) * S, X = C * (1 - Math.abs((H / 60) % 2 - 1)), m0 = L - C / 2, q = H < 60 ? [C, X, 0] : H < 120 ? [X, C, 0] : H < 180 ? [0, C, X] : H < 240 ? [0, X, C] : H < 300 ? [X, 0, C] : [C, 0, X];
        d[i * 4] = (q[0] + m0) * 255; d[i * 4 + 1] = (q[1] + m0) * 255; d[i * 4 + 2] = (q[2] + m0) * 255;
      }
      x.putImageData(im, 0, 0);
    } catch (e) { /* pixels not readable here: the mage keeps the purple robe */ }
  }
  function compose(name, hair, skin, base, hm, sm, tint) {
    const s = SPR[name], c = document.createElement('canvas'); c.width = s.w; c.height = s.h; const x = c.getContext('2d');
    x.drawImage(base, 0, 0, s.w, s.h);
    if (tint) robe(x, s.w, s.h, tint, hm, sm);
    if (hm && hair && s.hl) {
      const t = hex(hair), lt = Math.max(0.06, lum(t));
      x.globalCompositeOperation = 'color'; x.drawImage(layer(s.w, s.h, hm, rgb(t)), 0, 0);
      if (lt < s.hl) { const g = 255 * Math.max(0.18, lt / s.hl); x.globalCompositeOperation = 'multiply'; x.drawImage(layer(s.w, s.h, hm, rgb([g, g, g])), 0, 0); }
      else { const g = 255 * Math.min(0.75, 1 - (1 - lt) / (1 - s.hl)); x.globalCompositeOperation = 'screen'; x.drawImage(layer(s.w, s.h, hm, rgb([g, g, g])), 0, 0); }
    }
    if (sm && skin && s.sk) {
      const t = hex(skin), mul = t.map((v, i) => 255 * Math.min(1, v / s.sk[i])), scr = t.map((v, i) => 255 * Math.max(0, 1 - (255 - v) / (255 - Math.min(254, s.sk[i]))));
      if (mul.some(v => v < 252)) { x.globalCompositeOperation = 'multiply'; x.drawImage(layer(s.w, s.h, sm, rgb(mul)), 0, 0); }
      if (scr.some(v => v > 3)) { x.globalCompositeOperation = 'screen'; x.drawImage(layer(s.w, s.h, sm, rgb(scr)), 0, 0); }
    }
    // blend modes can touch the soft edge; cut back to the picture's own outline
    x.globalCompositeOperation = 'destination-in'; x.drawImage(base, 0, 0, s.w, s.h);
    return c;
  }
  /* A dust mask drawn over the lower face (air dust days). The face spot comes from the picture's own landmarks (fx, f0, f1), so no pixels are read.
     Two kinds, both white: 'reg' = a flat pleated mask, 'kf' = the folded KF94 shape with a ridge. Girls' faces get a slightly smaller, rounder one. */
  function faceMask(c, name, kind) {
    const s = SPR[name]; if (!s || s.f1 == null) return; const x = c.getContext('2d'), girl = /_f(_|$)/.test(name);
    const L = ((s.ft || 0.99) - s.f1) * s.h, fh = L * 0.46, cx = s.fx * s.w, bot = s.f1 * s.h - L * 0.03, mh = L * (girl ? 0.175 : 0.185), top = bot - mh, hw = L * (girl ? 0.158 : 0.172);     // sized from chin-to-feet, which is the same for every hairstyle (the visible face is not)
    x.save(); x.globalCompositeOperation = 'source-over'; x.lineJoin = 'round'; x.lineCap = 'round';
    x.strokeStyle = 'rgba(235,238,245,.95)'; x.lineWidth = Math.max(1.5, fh * 0.022);                       // ear loops
    for (const d of [-1, 1]) { x.beginPath(); x.moveTo(cx + d * hw * 0.92, top + mh * 0.18); x.quadraticCurveTo(cx + d * hw * 1.42, top + mh * 0.42, cx + d * hw * 0.9, top + mh * 0.74); x.stroke(); }
    x.beginPath();
    if (kind === 'kf') { x.moveTo(cx - hw, top + mh * 0.2); x.quadraticCurveTo(cx - hw * 0.45, top - mh * 0.02, cx, top - mh * 0.1); x.quadraticCurveTo(cx + hw * 0.45, top - mh * 0.02, cx + hw, top + mh * 0.2);
      x.lineTo(cx + hw * 0.96, top + mh * 0.66); x.quadraticCurveTo(cx + hw * 0.5, bot + mh * 0.02, cx, bot + mh * 0.08); x.quadraticCurveTo(cx - hw * 0.5, bot + mh * 0.02, cx - hw * 0.96, top + mh * 0.66); }
    else { const r = mh * 0.22; x.moveTo(cx - hw + r, top); x.lineTo(cx + hw - r, top); x.quadraticCurveTo(cx + hw, top, cx + hw, top + r); x.lineTo(cx + hw * 0.94, bot - r * 1.4); x.quadraticCurveTo(cx + hw * 0.7, bot, cx, bot + mh * 0.03); x.quadraticCurveTo(cx - hw * 0.7, bot, cx - hw * 0.94, bot - r * 1.4); x.lineTo(cx - hw, top + r); x.quadraticCurveTo(cx - hw, top, cx - hw + r, top); }
    x.closePath(); const g = x.createLinearGradient(0, top, 0, bot); g.addColorStop(0, '#ffffff'); g.addColorStop(1, kind === 'kf' ? '#e4e8f0' : '#dfeaf5'); x.fillStyle = g; x.fill();
    x.strokeStyle = 'rgba(120,130,155,.85)'; x.lineWidth = Math.max(1.2, fh * 0.016); x.stroke();
    x.strokeStyle = 'rgba(150,160,185,.8)'; x.lineWidth = Math.max(1, fh * 0.012); x.beginPath();
    if (kind === 'kf') { x.moveTo(cx - hw * 0.98, top + mh * 0.36); x.quadraticCurveTo(cx, top + mh * 0.2, cx + hw * 0.98, top + mh * 0.36); x.moveTo(cx - hw * 0.96, top + mh * 0.62); x.quadraticCurveTo(cx, top + mh * 0.8, cx + hw * 0.96, top + mh * 0.62); x.moveTo(cx, top - mh * 0.08); x.lineTo(cx, top + mh * 0.27); }   // the two folds and the nose ridge
    else for (const k of [0.3, 0.52, 0.74]) { x.moveTo(cx - hw * 0.95, top + mh * k); x.lineTo(cx + hw * 0.95, top + mh * k); }                                                                                     // three pleats
    x.stroke(); x.restore();
  }
  function fill(cv) {
    const key = cv.getAttribute('data-pk'); if (!key) return;
    const d = done[key];
    if (d) { cv.getContext('2d').drawImage(d, 0, 0); cv.setAttribute('data-done', '1'); return; }
    if (waiting[key]) return; waiting[key] = true;
    const [name, hair, skin, tint, mask] = key.split('|');
    load(DIR + name + '.webp', img => {
      delete waiting[key]; if (!img) return;
      done[key] = compose(name, hair, skin, third(img, 0), third(img, 1), third(img, 2), tint); if (mask) faceMask(done[key], name, mask);
      document.querySelectorAll('canvas[data-pk="' + key + '"]:not([data-done])').forEach(fill); });
  }
  function scan() { document.querySelectorAll('canvas[data-pk]:not([data-done])').forEach(fill); }
  let t = 0; const later = () => { if (!t) t = requestAnimationFrame(() => { t = 0; scan(); }); };
  if (window.MutationObserver) document.addEventListener('DOMContentLoaded', () => { new MutationObserver(later).observe(document.body, { childList: true, subtree: true }); scan(); });
  /* which picture: job, body and hairstyle; an unknown hairstyle falls back to the short one */
  /* The three mage paths share the mage picture for now; the robe and hat are recoloured (white, dark, red) until each path has its own painted outfit. */
  const ROBE = { wmage: 'w', dmage: 'd', rmage: 'r' };
  const pick = (job0, body, style) => { const job = ROBE[job0] ? 'mage' : job0; const b = (job || 'novice') + '_' + (body === 'f' ? 'f' : 'm'); return SPR[b + '_' + style] ? b + '_' + style : SPR[b + '_short'] ? b + '_short' : SPR[b] ? b : ''; };
  window.Paint = {
    setSprites(m) { SPR = m || {}; },
    has(job, body) { return !!pick(job, body, 'short'); },
    /* size facts of one picture (w, h, bc = where the body's middle is, bw = how wide the body is), for the row layout */
    meta(name) { return SPR[name] || null; },
    /* html for one hero; hairHex and skinHex come from the look the teacher picked, style is the hairstyle key */
    html(job, body, hairHex, skinHex, style, mask) {
      const name = pick(job, body, style), s = SPR[name]; if (!s) return '';
      return `<canvas class="hero-svg paint" width="${s.w}" height="${s.h}" style="--ar:${(s.w / s.h).toFixed(3)};--bc:${s.bc == null ? 0.5 : s.bc};--hk:${s.hk || 1};--ft:${s.ft || 1};--fx:${s.fx == null ? 0.5 : s.fx};--fy:${s.fy == null ? 0.28 : s.fy};--fs:${s.f1 ? Math.max(0.1, s.f1 - s.f0).toFixed(3) : 0.2}" data-pk="${name}|${hairHex}|${skinHex}${mask ? '|' + (ROBE[job] || '') + '|' + mask : ROBE[job] ? '|' + ROBE[job] : ''}"></canvas>`;
    },
    /* true when this job and body has its own picture of this hairstyle */
    hasStyle(job0, body, style) { const job = ROBE[job0] ? 'mage' : job0; return !!SPR[(job || 'novice') + '_' + (body === 'f' ? 'f' : 'm') + '_' + style]; },
    /* hairstyles that have a painted picture for this body, in the order of the list given */
    styles(body, order) { const b = 'novice_' + (body === 'f' ? 'f' : 'm') + '_', have = Object.keys(SPR).filter(k => k.indexOf(b) === 0).map(k => k.slice(b.length)); return (order || []).filter(k => have.indexOf(k) >= 0).concat(have.filter(k => (order || []).indexOf(k) < 0)); },
    scan
  };
})();
