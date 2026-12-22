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
  function shuffle() { if (W.spin) return; const a = W.entries; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } W.win = null; draw(); }
  const hueOf = id => { const i = cls().heroes.findIndex(h => h.id === id), n = Math.max(1, cls().heroes.length); return Math.round((i * 360 / n + (i % 2) * 22) % 360); };
  /* The wheel is painted once per change into its own picture; turning it is then one cheap draw per frame. */
  function paintWheel(size) {
    const key = size + '|' + W.entries.join(','); if (key === wheelKey && wheelImg) return wheelImg; wheelKey = key;
    const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), r = size / 2, n = W.entries.length;
    x.translate(r, r);
    if (!n) { x.fillStyle = '#e4defb'; x.beginPath(); x.arc(0, 0, r - 6, 0, 7); x.fill(); x.fillStyle = '#20254c'; x.font = '600 ' + Math.round(size / 22) + 'px Fredoka, sans-serif'; x.textAlign = 'center'; x.fillText('Choose students on the right', 0, 8); return (wheelImg = c); }
    const step = Math.PI * 2 / n, fs = Math.max(9, Math.min(size / 16, (r * 0.86) * step * 0.78));
    W.entries.forEach((id, i) => { const a0 = i * step - Math.PI / 2 - step / 2, h = hueOf(id), light = i % 2 ? 80 : 88;
      x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, r - 6, a0, a0 + step); x.closePath(); x.fillStyle = `hsl(${h} 70% ${light}%)`; x.fill(); x.strokeStyle = '#20254c'; x.lineWidth = n > 60 ? 0.6 : 1.5; x.stroke();
      x.save(); x.rotate(a0 + step / 2); x.fillStyle = '#20254c'; x.font = '600 ' + fs.toFixed(1) + 'px Fredoka, sans-serif'; x.textAlign = 'right'; x.textBaseline = 'middle';
      let name = hero(id).name; const maxW = r * 0.62; while (name.length > 3 && x.measureText(name).width > maxW) name = name.replace(/…$/, '').slice(0, -1) + '…';
      x.fillText(name, r - 16, 0); x.restore(); });
    x.beginPath(); x.arc(0, 0, r - 5, 0, 7); x.strokeStyle = '#20254c'; x.lineWidth = 5; x.stroke(); x.beginPath(); x.arc(0, 0, r - 9, 0, 7); x.strokeStyle = '#ffd16a'; x.lineWidth = 3; x.stroke();
    x.beginPath(); x.arc(0, 0, r * 0.13, 0, 7); x.fillStyle = '#20254c'; x.fill(); x.strokeStyle = '#ffd16a'; x.lineWidth = 3; x.stroke();
    return (wheelImg = c);
  }
  /* which wedge is under the pointer at the top for a given turn of the wheel */
  const indexAt = angle => { const n = W.entries.length; if (!n) return -1; const step = Math.PI * 2 / n; return ((Math.round(-angle / step) % n) + n) % n; };
  function frame(t) {
    raf = 0; const cv = $('#wheelCv'); if (!cv || !W) return;
    if (W.spin) { const s = W.spin, p = Math.min(1, (t - s.t0) / s.ms), e = p < 0.18 ? (p / 0.18) * (p / 0.18) * 0.12 : 0.12 + 0.88 * (1 - Math.pow(1 - (p - 0.18) / 0.82, 3));   // speed up, then a long slow-down
      W.angle = s.from + (s.to - s.from) * e; if (p >= 1) { W.angle = s.to; W.win = s.index; W.spin = null; draw(); return; } }
    else if (W.win == null && W.entries.length && !document.body.classList.contains('lowfx')) W.angle += 0.0025;                     // slow idle turn
    const x = cv.getContext('2d'), size = cv.width; x.clearRect(0, 0, size, size); x.save(); x.translate(size / 2, size / 2); x.rotate(W.angle); x.drawImage(paintWheel(size), -size / 2, -size / 2); x.restore();
    if (W.win != null && W.entries.length) { const n = W.entries.length, step = Math.PI * 2 / n, off = W.angle + W.win * step, r = size / 2 - 6;   // gold frame on the one winning wedge
      x.save(); x.translate(size / 2, size / 2); x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.moveTo(0, 0); x.arc(0, 0, r, off - Math.PI / 2 - step / 2, off - Math.PI / 2 + step / 2); x.closePath(); x.fillStyle = 'rgba(246,243,255,.62)'; x.fill('evenodd');   // the other wedges fade
      x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, r, off - Math.PI / 2 - step / 2, off - Math.PI / 2 + step / 2); x.closePath(); x.strokeStyle = '#ffd16a'; x.lineWidth = 7; x.stroke(); x.strokeStyle = '#20254c'; x.lineWidth = 2.5; x.stroke(); x.restore(); }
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
    const rows = c.heroes.map(h => { const on = W.inc[h.id], left = count(h.id), m = W.mult[h.id] || 1;
      return `<div class="wrow ${on ? 'on' : ''} ${win && win.id === h.id ? 'won' : ''}" data-wid="${h.id}"><button class="wname" data-act="wheelToggle" data-id="${h.id}" ${busy ? 'disabled' : ''} title="Click to put on or take off the wheel"><span class="wtick">${on ? '✓' : ''}</span><i class="wdot" style="background:hsl(${hueOf(h.id)} 70% 80%)"></i>${esc(h.name)}${h.guest ? ' <small>guest</small>' : ''}</button>
        <span class="wmult"><button class="btn sm" data-act="wheelMult" data-id="${h.id}" data-v="-1" ${busy || !on || m <= 1 ? 'disabled' : ''}>−</button><b title="Copies asked for">×${m}</b><button class="btn sm" data-act="wheelMult" data-id="${h.id}" data-v="1" ${busy || !on || m >= 10 ? 'disabled' : ''}>+</button></span>
        <span class="wleft" title="Copies on the wheel now">${win && win.id === h.id ? '<b>chosen</b> · ' : ''}${on ? left + ' on wheel' : ''}</span></div>`; }).join('');
    const top = !ok ? `<div class="warn"><b>Too many names: ${total} of ${MAX}.</b> Lower a multiplier or take a student off. Nothing is cut off for you.</div>`
      : win ? `<div class="wwin"><span>The wheel chose</span><b id="wheelWinner" style="background:hsl(${hueOf(win.id)} 70% 84%)">${esc(win.name)}</b></div><div class="row center wrap"><button class="btn primary" data-act="wheelKeep">Keep on the wheel</button><button class="btn" data-act="wheelRemoveOne">Remove this copy</button><button class="btn" data-act="wheelRemoveAll">Remove all copies of ${esc(win.name)}</button></div>`
      : `<div class="row center wrap"><button class="btn big primary" data-act="wheelSpin" ${busy || !n ? 'disabled' : ''}>${busy ? 'Spinning…' : 'Spin'}</button><button class="btn" data-act="wheelShuffle" ${busy || n < 2 ? 'disabled' : ''}>Shuffle</button><button class="btn" data-act="wheelReset" ${busy ? 'disabled' : ''} title="Removed copies go back on the wheel">Put removed names back</button></div>`;
    const had = $('#wheelCv');
    const html = `<h2>Wheel of Destiny <span class="dim">picks names only, points and teams never change</span></h2>
      <div class="wheelcols"><div class="wheelleft"><div class="wheelbox"><div class="wpointer"></div><canvas id="wheelCv" width="560" height="560"></canvas></div>
        <div class="wcount" id="wheelCount"><b>${ok ? n : total}</b> ${ok ? (n === 1 ? 'name' : 'names') + ' on the wheel' : 'asked for'}</div><div id="wheelTop">${top}</div></div>
      <div class="wheelright"><div class="row tight"><b>Students</b><span class="grow"></span><button class="btn sm" data-act="wheelAll" ${busy ? 'disabled' : ''}>Select all</button><button class="btn sm" data-act="wheelNone" ${busy ? 'disabled' : ''}>Select none</button></div>
        <div class="wlist">${rows}</div><p class="dim" style="font-size:14px;margin:6px 0 0">×2 to ×10 puts that many copies of a name on the wheel. Copies never give points.</p>
        <div class="row end"><button class="btn" data-act="close">Close</button></div></div></div>`;
    if (had && $('#modalRoot .modal.wheelm')) $('#modalRoot .modal.wheelm').innerHTML = html; else G.modal(html, 'wide wheelm');
    if (raf) cancelAnimationFrame(raf); raf = 0; frame(performance.now());
  }
  function act(a, t) {
    if (a === 'wheel') { if (cls()) draw(); return; }
    if (!W || !a.startsWith('wheel') || !$('#modalRoot .modal.wheelm')) return;
    const id = t && t.dataset.id, busy = !!W.spin;
    switch (a) {
      case 'wheelToggle': if (!busy && hero(id)) { W.inc[id] = !W.inc[id]; if (!W.inc[id]) W.gone[id] = 0; W.win = null; draw(); } break;
      case 'wheelMult': if (!busy && hero(id) && W.inc[id]) { W.mult[id] = Math.max(1, Math.min(10, (W.mult[id] || 1) + Number(t.dataset.v))); W.win = null; draw(); } break;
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
