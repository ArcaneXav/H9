/* Painted heroes. One picture per job and body, plus a hair mask and a skin mask.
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
  function layer(w, h, mask, fill) {             // the mask shape filled with one colour
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.fillStyle = fill; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'destination-in'; x.drawImage(mask, 0, 0, w, h); return c;
  }
  function compose(name, hair, skin, base, hm, sm) {
    const s = SPR[name], c = document.createElement('canvas'); c.width = s.w; c.height = s.h; const x = c.getContext('2d');
    x.drawImage(base, 0, 0, s.w, s.h);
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
  function fill(cv) {
    const key = cv.getAttribute('data-pk'); if (!key) return;
    const d = done[key];
    if (d) { cv.getContext('2d').drawImage(d, 0, 0); cv.setAttribute('data-done', '1'); return; }
    if (waiting[key]) return; waiting[key] = true;
    const [name, hair, skin] = key.split('|');
    let left = 3; const got = {};
    const part = k => img => { got[k] = img; if (--left) return;
      delete waiting[key]; if (!got.base) return;
      done[key] = compose(name, hair, skin, got.base, got.hair, got.skin);
      document.querySelectorAll('canvas[data-pk="' + key + '"]:not([data-done])').forEach(fill); };
    load(DIR + name + '.webp', part('base')); load(DIR + name + '.hair.webp', part('hair')); load(DIR + name + '.skin.webp', part('skin'));
  }
  function scan() { document.querySelectorAll('canvas[data-pk]:not([data-done])').forEach(fill); }
  let t = 0; const later = () => { if (!t) t = requestAnimationFrame(() => { t = 0; scan(); }); };
  if (window.MutationObserver) document.addEventListener('DOMContentLoaded', () => { new MutationObserver(later).observe(document.body, { childList: true, subtree: true }); scan(); });
  /* which picture: job, body and hairstyle; an unknown hairstyle falls back to the short one */
  const pick = (job, body, style) => { const b = (job || 'novice') + '_' + (body === 'f' ? 'f' : 'm'); return SPR[b + '_' + style] ? b + '_' + style : SPR[b + '_short'] ? b + '_short' : SPR[b] ? b : ''; };
  window.Paint = {
    setSprites(m) { SPR = m || {}; },
    has(job, body) { return !!pick(job, body, 'short'); },
    /* size facts of one picture (w, h, bc = where the body's middle is, bw = how wide the body is), for the row layout */
    meta(name) { return SPR[name] || null; },
    /* html for one hero; hairHex and skinHex come from the look the teacher picked, style is the hairstyle key */
    html(job, body, hairHex, skinHex, style) {
      const name = pick(job, body, style), s = SPR[name]; if (!s) return '';
      return `<canvas class="hero-svg paint" width="${s.w}" height="${s.h}" style="--ar:${(s.w / s.h).toFixed(3)};--bc:${s.bc == null ? 0.5 : s.bc};--hk:${s.hk || 1};--ft:${s.ft || 1};--fx:${s.fx == null ? 0.5 : s.fx};--fy:${s.fy == null ? 0.28 : s.fy};--fs:${s.f1 ? Math.max(0.1, s.f1 - s.f0).toFixed(3) : 0.2}" data-pk="${name}|${hairHex}|${skinHex}"></canvas>`;
    },
    /* hairstyles that have a painted picture for this body, in the order of the list given */
    styles(body, order) { const b = 'novice_' + (body === 'f' ? 'f' : 'm') + '_', have = Object.keys(SPR).filter(k => k.indexOf(b) === 0).map(k => k.slice(b.length)); return (order || []).filter(k => have.indexOf(k) >= 0).concat(have.filter(k => (order || []).indexOf(k) < 0)); },
    scan
  };
})();
