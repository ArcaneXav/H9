/* wheel.js: the Wheel of Destiny. It only chooses names (for later teams, turns, volunteers).
   It never changes points, scores, gold or teams, and nothing here is saved: it starts fresh each time the class is opened.
   Every wedge is one "copy" of a student, tracked by the student's roster id, so two students with the same name stay apart. */
(function () {
  'use strict';
  const G = window.Game, $ = G.$, esc = G.esc;
  const MAX = 200;
  let W = null;                                            // { code, inc:{id:bool}, mult:{id:n}, gone:{id:n}, entries:[id], angle, spin, win }
  let raf = 0, wheelImg = null, wheelKey = '';
  const cls = () => G.cur();
  const hero = id => cls().heroes.find(h => h.id === id);
  const wanted = id => (W.inc[id] ? Math.max(0, (W.mult[id] || 1) - (W.gone[id] || 0)) : 0);
  const count = id => W.entries.filter(x => x === id).length;
  const asked = () => cls().heroes.reduce((a, h) => a + (W.inc[h.id] ? (W.mult[h.id] || 1) : 0), 0);
  function fresh() { const c = cls(); W = { code: c.code, inc: {}, mult: {}, gone: {}, entries: [], angle: 0, spin: null, win: null }; c.heroes.forEach(h => { W.inc[h.id] = false; W.mult[h.id] = 1; }); }
  /* Bring the wedge list in line with the roster choices. Copies are only added at the end or taken away; the rest keep their order. */
  function sync() {
    const c = cls(); c.heroes.forEach(h => { if (W.inc[h.id] == null) { W.inc[h.id] = false; W.mult[h.id] = 1; } });
    W.entries = W.entries.filter(id => hero(id));
    if (asked() > MAX) return false;                       // too many: nothing is cut off silently, the screen says so and waits
    c.heroes.forEach(h => { let n = count(h.id), w = wanted(h.id);
      while (n > w) { W.entries.splice(W.entries.lastIndexOf(h.id), 1); n--; }
      while (n < w) { W.entries.push(h.id); n++; } });
    return true;
  }
  function shuffle() { if (W.spin) return; const a = W.entries, was = a.join(','), mixed = new Set(a).size > 1;      // always a new order when one is possible
    for (let tries = 0; tries < 20; tries++) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } if (!mixed || a.join(',') !== was) break; }
    W.win = null; draw(); }
  const PAL = ['#4b2f9e', '#1f5aa0', '#12776f', '#8a2f96', '#2c44ad', '#a0336f', '#1b6d8c', '#6a37b8', '#255a86', '#7b2f66', '#3a3a9a', '#0f6a62', '#5a2fa8', '#99507a'];       // midnight jewel tones
  const colOf = id => PAL[Math.max(0, cls().heroes.findIndex(h => h.id === id)) % PAL.length];
  const season = () => { try { return window.__game.lessonInfo(cls()).season.toLowerCase(); } catch (e) { return 'spring'; } };
  /* The wheel is painted once per change into its own picture; turning it is then one cheap draw per frame. */
  function star(x, cx, cy, R, fill) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? R * 0.42 : R; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); x.fillStyle = fill; x.fill(); }
  function paintWheel(size) {
    const key = size + '|' + W.entries.join(','); if (key === wheelKey && wheelImg) return wheelImg; wheelKey = key;
    const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), r = size / 2, n = W.entries.length, ri = r - 30;   // ri: the coloured disc inside the gold rim
    x.translate(r, r);
    if (!n) { x.fillStyle = '#3c3a78'; x.beginPath(); x.arc(0, 0, ri, 0, 7); x.fill(); x.fillStyle = '#f6f3ff'; x.font = '600 ' + Math.round(size / 24) + 'px Fredoka, sans-serif'; x.textAlign = 'center'; x.fillText('Tick names on the right', 0, ri * 0.5); }
    const step = n ? Math.PI * 2 / n : 0, fs = Math.max(9, Math.min(size / 17, (ri * 0.86) * step * 0.78));
    W.entries.forEach((id, i) => { const a0 = i * step - Math.PI / 2 - step / 2;
      x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, ri, a0, a0 + step); x.closePath(); x.fillStyle = colOf(id); x.fill();
      const g = x.createRadialGradient(0, 0, ri * 0.15, 0, 0, ri); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(0.6, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.22)'); x.fillStyle = g; x.fill();   // painted shading
      x.strokeStyle = 'rgba(255,221,150,.85)'; x.lineWidth = n > 60 ? 0.7 : 1.6; x.stroke();
      if (n <= 60) { x.save(); x.clip(); let seed = i * 7919 + 13; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };       // a few fixed stars in each wedge
        for (let k = 0; k < 7; k++) { const a = a0 + rnd() * step, q = ri * (0.2 + rnd() * 0.75), z = 0.6 + rnd() * 1.5; x.beginPath(); x.arc(Math.cos(a) * q, Math.sin(a) * q, z, 0, Math.PI * 2); x.fillStyle = 'rgba(255,255,255,' + (0.25 + rnd() * 0.45).toFixed(2) + ')'; x.fill(); } x.restore(); }
      x.save(); x.rotate(a0 + step / 2); x.font = '600 ' + fs.toFixed(1) + 'px Fredoka, sans-serif'; x.textAlign = 'right'; x.textBaseline = 'middle';
      let name = hero(id).name; const maxW = ri * 0.66; while (name.length > 3 && x.measureText(name).width > maxW) name = name.replace(/…$/, '').slice(0, -1) + '…';
      if (fs >= 13) { x.lineWidth = Math.max(2, fs / 6); x.strokeStyle = 'rgba(20,22,56,.85)'; x.lineJoin = 'round'; x.strokeText(name, ri - 14, 0); }
      x.fillStyle = '#fff'; x.fillText(name, ri - 14, 0); x.restore(); });
    /* the gold rim with studs, and the crest hub */
    const rim = x.createRadialGradient(0, 0, ri, 0, 0, r - 3); rim.addColorStop(0, '#8a5a0a'); rim.addColorStop(0.25, '#ffd16a'); rim.addColorStop(0.55, '#fff1c2'); rim.addColorStop(0.8, '#e0a93a'); rim.addColorStop(1, '#7a4c06');
    x.beginPath(); x.arc(0, 0, r - 3, 0, Math.PI * 2); x.moveTo(ri, 0); x.arc(0, 0, ri, 0, Math.PI * 2, true); x.fillStyle = rim; x.fill('evenodd');
    x.beginPath(); x.arc(0, 0, r - 3, 0, 7); x.strokeStyle = '#20254c'; x.lineWidth = 4; x.stroke(); x.beginPath(); x.arc(0, 0, ri, 0, 7); x.lineWidth = 3; x.stroke();
    const studs = 24; for (let i = 0; i < studs; i++) { const a = i * Math.PI * 2 / studs, q = (r - 3 + ri) / 2; x.beginPath(); x.arc(Math.cos(a) * q, Math.sin(a) * q, i % 2 ? 4.5 : 6.5, 0, 7); const gx = Math.cos(a) * q, gy = Math.sin(a) * q, gg = x.createRadialGradient(gx - 1.5, gy - 1.5, 0.5, gx, gy, 7); gg.addColorStop(0, '#ffffff'); gg.addColorStop(0.45, i % 2 ? '#b79cff' : '#7fe7ff'); gg.addColorStop(1, i % 2 ? '#4b2f9e' : '#1b6d8c'); x.fillStyle = gg; x.fill(); x.strokeStyle = '#20254c'; x.lineWidth = 1.5; x.stroke(); }
    /* the hub: a crystal orb in a gold ring */
    x.beginPath(); x.arc(0, 0, r * 0.185, 0, Math.PI * 2); x.fillStyle = rim; x.fill(); x.strokeStyle = '#20254c'; x.lineWidth = 3; x.stroke();
    const orb = x.createRadialGradient(-r * 0.04, -r * 0.05, 2, 0, 0, r * 0.15); orb.addColorStop(0, '#ffffff'); orb.addColorStop(0.25, '#bff3ff'); orb.addColorStop(0.6, '#7b5cf0'); orb.addColorStop(1, '#1a1450');
    x.beginPath(); x.arc(0, 0, r * 0.15, 0, Math.PI * 2); x.fillStyle = orb; x.fill(); x.strokeStyle = '#20254c'; x.lineWidth = 2; x.stroke(); star(x, 0, 0, r * 0.075, 'rgba(255,241,194,.92)');
    return (wheelImg = c);
  }
  /* the magic circle behind the wheel: thin gold rings, tick marks and twelve signs (stars, moons, diamonds). Painted once. */
  function paintAura(cv) { const x = cv.getContext('2d'), S = cv.width, r = S / 2; x.clearRect(0, 0, S, S); x.save(); x.translate(r, r);
    const glow = x.createRadialGradient(0, 0, r * 0.55, 0, 0, r); glow.addColorStop(0, 'rgba(140,110,255,.55)'); glow.addColorStop(0.55, 'rgba(90,200,255,.22)'); glow.addColorStop(1, 'rgba(90,200,255,0)'); x.fillStyle = glow; x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.fill();
    x.strokeStyle = 'rgba(255,221,150,.85)'; x.lineWidth = 2; [0.985, 0.9].forEach(q => { x.beginPath(); x.arc(0, 0, r * q, 0, Math.PI * 2); x.stroke(); });
    x.lineWidth = 1; for (let i = 0; i < 72; i++) { const a = i * Math.PI / 36; x.beginPath(); x.moveTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9); x.lineTo(Math.cos(a) * r * (i % 6 ? 0.915 : 0.94), Math.sin(a) * r * (i % 6 ? 0.915 : 0.94)); x.stroke(); }
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + Math.PI / 12, cx = Math.cos(a) * r * 0.943, cy = Math.sin(a) * r * 0.943, z = r * 0.03; x.save(); x.translate(cx, cy); x.rotate(a + Math.PI / 2);
      if (i % 3 === 0) star(x, 0, 0, z * 1.25, '#ffe9b0');
      else if (i % 3 === 1) { x.beginPath(); x.arc(0, 0, z, 0, Math.PI * 2); x.fillStyle = '#d9d0ff'; x.fill(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(z * 0.5, -z * 0.2, z * 0.85, 0, Math.PI * 2); x.fill(); x.globalCompositeOperation = 'source-over'; }
      else { x.beginPath(); x.moveTo(0, -z * 1.2); x.lineTo(z * 0.8, 0); x.lineTo(0, z * 1.2); x.lineTo(-z * 0.8, 0); x.closePath(); x.fillStyle = '#9fefff'; x.fill(); }
      x.restore(); }
    x.restore(); }
  /* which wedge is under the pointer at the top for a given turn of the wheel */
  const indexAt = angle => { const n = W.entries.length; if (!n) return -1; const step = Math.PI * 2 / n; return ((Math.round(-angle / step) % n) + n) % n; };
  function frame(t) {
    raf = 0; const cv = $('#wheelCv'); if (!cv || !W) return;
    if (W.spin) { const s = W.spin, p = Math.min(1, (t - s.t0) / s.ms), e = p < 0.18 ? (p / 0.18) * (p / 0.18) * 0.12 : 0.12 + 0.88 * (1 - Math.pow(1 - (p - 0.18) / 0.82, 3));   // speed up, then a long slow-down
      W.angle = s.from + (s.to - s.from) * e; if (s.ms > 1) { const k = indexAt(W.angle); if (k !== s.k) { s.k = k; if (window.Sfx) window.Sfx.play('tick'); } }   // one soft tick per wedge passing the pointer
      if (p >= 1) { W.angle = s.to; W.win = s.index; W.spin = null; draw(); return; } }
    else if (W.win == null && W.entries.length && !document.body.classList.contains('lowfx')) W.angle += 0.0025;                     // slow idle turn
    const x = cv.getContext('2d'), size = cv.width; x.clearRect(0, 0, size, size); x.save(); x.translate(size / 2, size / 2); x.rotate(W.angle); x.drawImage(paintWheel(size), -size / 2, -size / 2); x.restore();
    if (W.win != null && W.entries.length) { const n = W.entries.length, step = Math.PI * 2 / n, off = W.angle + W.win * step, r = size / 2 - 30;   // gold frame on the one winning wedge
      x.save(); x.translate(size / 2, size / 2); x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.moveTo(0, 0); x.arc(0, 0, r, off - Math.PI / 2 - step / 2, off - Math.PI / 2 + step / 2); x.closePath(); x.fillStyle = 'rgba(20,22,56,.62)'; x.fill('evenodd');   // the other wedges fade
      x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, r, off - Math.PI / 2 - step / 2, off - Math.PI / 2 + step / 2); x.closePath(); x.strokeStyle = '#20254c'; x.lineWidth = 11; x.stroke(); x.strokeStyle = '#fff1c2'; x.lineWidth = 6; x.stroke(); x.restore(); }
    if (W.spin || (W.win == null && W.entries.length && !document.body.classList.contains('lowfx'))) raf = requestAnimationFrame(frame);
  }
  function spin(instant) {
    if (!W || W.spin || !W.entries.length || asked() > MAX) return false;
    const n = W.entries.length, step = Math.PI * 2 / n, index = Math.floor(Math.random() * n), low = document.body.classList.contains('lowfx');
    const base = -index * step + (Math.random() - 0.5) * step * 0.6;                                   // stop well inside the wedge, never on a line
    let to = base; const turns = low ? 2 : 5; while (to < W.angle + turns * Math.PI * 2) to += Math.PI * 2;
    W.win = null; W.spin = { from: W.angle, to, index, t0: performance.now(), ms: instant ? 1 : low ? 1800 : 5200 };
    draw(); if (!raf) raf = requestAnimationFrame(frame); return true;
  }
  function settle(how) {                                    // after a spin: keep, remove this copy, or remove every copy of this student
    if (!W || W.win == null) return; const id = W.entries[W.win];
    if (how === 'one') { W.entries.splice(W.win, 1); W.gone[id] = (W.gone[id] || 0) + 1; }
    if (how === 'all') { const n = count(id); W.entries = W.entries.filter(x => x !== id); W.gone[id] = (W.gone[id] || 0) + n; }
    W.win = null; draw();
  }
  function draw() {
    const c = cls(); if (!c) return; if (!W || W.code !== c.code) fresh();
    const ok = sync(), total = asked(), n = W.entries.length, win = W.win != null ? hero(W.entries[W.win]) : null, busy = !!W.spin;
    const on = c.heroes.filter(h => W.inc[h.id]), ms = [...new Set(on.map(h => W.mult[h.id] || 1))], allM = ms.length === 1 ? ms[0] : 0;
    const rows = c.heroes.map(h => { const isOn = W.inc[h.id], left = count(h.id), m = W.mult[h.id] || 1;
      return `<div class="wrow ${isOn ? 'on' : ''} ${win && win.id === h.id ? 'won' : ''}" data-wid="${h.id}"><button class="wname" data-act="wheelToggle" data-id="${h.id}" ${busy ? 'disabled' : ''} title="Click to put on or take off the wheel"><span class="wtick">${isOn ? '✓' : ''}</span><span class="mini wface" style="--wc:${colOf(h.id)}">${G.figureHTML(h)}</span><span class="wn">${esc(h.name)}${h.guest ? ' <small>guest</small>' : ''}</span></button>
        <span class="wmult"><button class="btn sm" data-act="wheelMult" data-id="${h.id}" data-v="-1" ${busy || !isOn || m <= 1 ? 'disabled' : ''}>−</button><b title="Copies asked for">×${m}</b><button class="btn sm" data-act="wheelMult" data-id="${h.id}" data-v="1" ${busy || !isOn || m >= 10 ? 'disabled' : ''}>+</button></span>
        <span class="wleft" title="Copies on the wheel now">${win && win.id === h.id ? '<b>chosen</b>' : isOn ? left + ' on wheel' : ''}</span></div>`; }).join('');
    const top = !ok ? `<div class="warn"><b>Too many names: ${total} of ${MAX}.</b> Lower a multiplier or take a student off. Nothing is cut off for you.</div>`
      : win ? `<div class="wwin"><span class="wwfig">${G.figureHTML(win)}</span><div><span>The wheel has chosen</span><b id="wheelWinner">${esc(win.name)}</b></div></div><div class="row center wrap"><button class="btn primary" data-act="wheelKeep">Keep on the wheel</button><button class="btn" data-act="wheelRemoveOne">Remove this copy</button><button class="btn" data-act="wheelRemoveAll">Remove all copies of ${esc(win.name)}</button></div>`
      : `<div class="row center wrap"><button class="btn big primary wspin" data-act="wheelSpin" ${busy || !n ? 'disabled' : ''}>${busy ? 'Spinning…' : '✦ Spin ✦'}</button><button class="btn" data-act="wheelShuffle" ${busy || new Set(W.entries).size < 2 ? 'disabled' : ''}>Shuffle</button><button class="btn" data-act="wheelReset" ${busy || !Object.values(W.gone).some(v => v > 0) ? 'disabled' : ''} title="Removed copies go back on the wheel">Put removed names back</button></div>`;
    const had = $('#wheelCv');
    const html = `<div class="wscene" style="background-image:radial-gradient(ellipse at 30% 45%,rgba(96,60,190,.35),rgba(16,12,52,.9) 70%),linear-gradient(rgba(22,16,70,.7),rgba(10,8,38,.92)),url(art/town-${season()}.jpg)">
      <div class="wstars"></div><div class="wtitle"><i>✦</i><h2>Wheel of Destiny</h2><i>✦</i><small>The stars choose a name · points and teams never change</small></div>
      <div class="wheelcols"><div class="wheelleft"><div class="wheelbox"><canvas id="wheelAura" class="waura" width="760" height="760"></canvas><div class="wpointer"></div><canvas id="wheelCv" width="620" height="620"></canvas></div>
        <div class="wcount" id="wheelCount"><b>${ok ? n : total}</b> ${ok ? (n === 1 ? 'name' : 'names') + ' on the wheel' : 'asked for'}</div><div id="wheelTop">${top}</div></div>
      <div class="wheelright"><div class="wpanel"><div class="row tight"><b class="wph">Warriors</b><span class="grow"></span><button class="btn sm" data-act="wheelAll" ${busy || on.length === c.heroes.length ? 'disabled' : ''}>Select all</button><button class="btn sm" data-act="wheelNone" ${busy || !on.length ? 'disabled' : ''}>Select none</button></div>
        <div class="wallm" title="Sets the same multiplier for every ticked name"><span>Multiply all ticked names</span><span class="wmult"><button class="btn sm" data-act="wheelMultAll" data-v="-1" ${busy || !on.length || allM === 1 ? 'disabled' : ''}>−</button><b id="wheelAllM">${on.length ? (allM ? '×' + allM : 'mixed') : '×1'}</b><button class="btn sm" data-act="wheelMultAll" data-v="1" ${busy || !on.length || allM === 10 ? 'disabled' : ''}>+</button></span></div>
        <div class="wlist">${rows}</div><p class="wfoot">×2 to ×10 puts that many copies of a name on the wheel. Copies never give points.</p>
        <div class="row end"><button class="btn" data-act="close">Close</button></div></div></div></div></div>`;
    if (had && $('#modalRoot .modal.wheelm')) $('#modalRoot .modal.wheelm').innerHTML = html; else G.modal(html, 'wide wheelm');
    const au = $('#wheelAura'); if (au) paintAura(au);
    if (raf) cancelAnimationFrame(raf); raf = 0; frame(performance.now());
  }
  function act(a, t) {
    if (a === 'wheel') { if (cls()) draw(); return; }
    if (!W || !a.startsWith('wheel') || !$('#modalRoot .modal.wheelm')) return;
    const id = t && t.dataset.id, busy = !!W.spin;
    switch (a) {
      case 'wheelToggle': if (!busy && hero(id)) { W.inc[id] = !W.inc[id]; if (!W.inc[id]) W.gone[id] = 0; W.win = null; draw(); } break;
      case 'wheelMult': if (!busy && hero(id) && W.inc[id]) { W.mult[id] = Math.max(1, Math.min(10, (W.mult[id] || 1) + Number(t.dataset.v))); W.win = null; draw(); } break;
      case 'wheelMultAll': if (!busy) { const on = cls().heroes.filter(h => W.inc[h.id]); if (on.length) {      // one multiplier for every ticked name
          const ms = on.map(h => W.mult[h.id] || 1), same = ms.every(m => m === ms[0]), v = Number(t.dataset.v);
          const to = Math.max(1, Math.min(10, same ? ms[0] + v : v > 0 ? Math.max(...ms) : Math.min(...ms)));       // mixed: + lifts all to the highest, − drops all to the lowest
          on.forEach(h => { W.mult[h.id] = to; }); W.win = null; draw(); } } break;
      case 'wheelAll': if (!busy) { cls().heroes.forEach(h => { W.inc[h.id] = true; }); W.win = null; draw(); } break;
      case 'wheelNone': if (!busy) { cls().heroes.forEach(h => { W.inc[h.id] = false; W.gone[h.id] = 0; }); W.win = null; draw(); } break;
      case 'wheelShuffle': shuffle(); break;
      case 'wheelReset': if (!busy) { W.gone = {}; W.win = null; draw(); } break;
      case 'wheelSpin': spin(false); break;
      case 'wheelKeep': settle('keep'); break;
      case 'wheelRemoveOne': settle('one'); break;
      case 'wheelRemoveAll': settle('all'); break;
    }
  }
  window.WheelExt = { act };
  window.__wheel = { state: () => W, spin, settle, shuffle, indexAt, MAX };       // for testing
})();
