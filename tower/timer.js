/* H9 Tower: the classroom timer. A glass panel over the live tower view. It has its own clock and its own storage, and never touches the class, the scores or the game day. */
(function () {
  'use strict';
  const MAX = 99 * 3600 + 59 * 60 + 59, UNIT = [3600, 60, 1], NAMES = ['Hours', 'Minutes', 'Seconds'], KEY = window.H9_PREVIEW ? 'h9tower.preview.timer' : 'h9tower.timer', TITLE = document.title;
  const ICON = {
    clock: '<svg viewBox="0 0 24 24" class="ti"><circle cx="12" cy="14" r="8"/><path d="M12 14V9.5M9.5 2.5h5M12 2.5V6M18 6.8l1.6-1.6"/></svg>',
    on: '<svg viewBox="0 0 24 24" class="ti"><path class="f" d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15 9.2a4 4 0 0 1 0 5.6M17.7 6.5a8 8 0 0 1 0 11"/></svg>',
    off: '<svg viewBox="0 0 24 24" class="ti"><path class="f" d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
    close: '<svg viewBox="0 0 24 24" class="ti"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    play: '<svg viewBox="0 0 24 24" class="ti"><path class="f" d="M7 4.5v15l12-7.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" class="ti"><path class="f" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>',
    reset: '<svg viewBox="0 0 24 24" class="ti"><path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5M17.5 3v4h-4"/></svg>'
  };
  /* set: the length chosen, in seconds. left: milliseconds to go while not running. end: wall-clock moment it runs out, so the time stays right however long the page is in the background */
  const T = { mode: 'idle', set: 300, left: 300000, end: 0, sound: true };
  let open = false, sel = 1, draft = '', back = null, ctx = null, worker = null, ticking = 0;
  const $ = s => document.querySelector(s), clampS = n => Math.max(0, Math.min(MAX, n));
  const leftMs = () => (T.mode === 'run' ? Math.max(0, T.end - Date.now()) : T.left), secs = () => Math.ceil(leftMs() / 1000);
  const two = n => String(n).padStart(2, '0'), split = n => [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60];
  const short = n => { const p = split(n); return (p[0] ? p[0] + ':' + two(p[1]) : p[1]) + ':' + two(p[2]); };

  /* ---------- storage: the chosen length and the sound switch per browser, a running timer per tab ---------- */
  function keep() {
    try { localStorage.setItem(KEY, JSON.stringify({ set: T.set, sound: T.sound })); sessionStorage.setItem(KEY, JSON.stringify({ mode: T.mode, left: T.left, end: T.end, set: T.set })); } catch (e) { /* the timer works without storage */ }
  }
  function load() {
    const read = s => { try { return JSON.parse(s.getItem(KEY)) || {}; } catch (e) { return {}; } }, good = n => Number.isFinite(n) && n >= 0 && n <= MAX * 1000;
    try { const a = read(localStorage), b = read(sessionStorage); if (good(a.set) && a.set >= 1) T.set = Math.round(clampS(a.set)); T.sound = a.sound !== false; T.left = T.set * 1000;
      if (good(b.set) && b.set >= 1 && ['run', 'pause'].includes(b.mode)) { const left = b.mode === 'run' ? b.end - Date.now() : b.left; if (good(left) && left > 0) { T.set = Math.round(clampS(b.set)); T.mode = b.mode; T.left = left; T.end = b.end; } } } catch (e) { /* blocked */ }
  }

  /* ---------- changing the time ---------- */
  const editable = () => T.mode !== 'run';
  /* typed numbers: 90 in minutes becomes 1 hour 30 when the pair is left */
  function commit() {
    if (!draft) return; const p = split(secs()); p[sel] = Number(draft); draft = '';
    T.set = clampS(p[0] * 3600 + p[1] * 60 + p[2]); T.left = T.set * 1000; T.mode = 'idle';
  }
  function select(i) { if (!editable()) { hint('Press Pause to change the time'); return; } commit(); sel = i; paint(); const b = $('#timer [data-pair="' + i + '"]'); if (b && document.activeElement !== b) b.focus(); }
  function digit(d) { if (!editable()) return hint('Press Pause to change the time'); draft = draft.length === 1 ? draft + d : d; paint(); }
  function erase(all) { if (!editable()) return hint('Press Pause to change the time'); const v = draft ? two(draft) : two(split(secs())[sel]); draft = all ? '0' : String(Number(v.slice(0, 1))); paint(); }
  function add(n) {
    commit(); if (T.mode === 'idle') { T.set = clampS(T.set + n); T.left = T.set * 1000; }
    else { const l = Math.min(MAX * 1000, leftMs() + n * 1000); if (T.mode === 'run') T.end = Date.now() + l; else { T.left = l; if (T.mode === 'done') T.mode = 'pause'; } }
    keep(); paint();
  }
  function start() {
    commit(); if (secs() < 1 || T.mode === 'run') { paint(); if (secs() < 1) hint('Set at least 1 second'); return; }
    T.end = Date.now() + T.left; T.mode = 'run'; audio(); beat(true); keep(); paint();
  }
  function pause() { if (T.mode !== 'run') return; T.left = leftMs(); if (T.left <= 0) return check(); T.mode = 'pause'; beat(false); keep(); paint(); }
  function reset() { draft = ''; T.mode = 'idle'; T.left = T.set * 1000; hush(); beat(false); keep(); paint(); }
  function check() {
    if (T.mode !== 'run') return; if (leftMs() > 0) return paint();
    T.mode = 'done'; T.left = 0; beat(false); keep(); if (T.sound) chime(); if (!open) show(); else paint(); const b = $('#timer .tglass'); if (b) b.focus();
  }

  /* ---------- the beat: a worker, because browsers slow down the clocks of a page in the background ---------- */
  function beat(on) {
    if (worker) worker.postMessage(on ? 1 : 0); clearInterval(ticking); if (!on) return; ticking = setInterval(check, 200);
    if (!worker) try { const u = URL.createObjectURL(new Blob(['let i=0;onmessage=e=>{clearInterval(i);if(e.data)i=setInterval(()=>postMessage(0),200)}'], { type: 'text/javascript' })); worker = new Worker(u); worker.onmessage = check; worker.onerror = () => { worker = null; }; worker.postMessage(1); } catch (e) { worker = null; }
  }

  /* ---------- the sound at the end: three calm bell chords, made here ---------- */
  let voices = [], rung = 0;
  function audio() { try { if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (A) ctx = new A(); } if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => { }); } catch (e) { ctx = null; } return ctx; }
  function hush() { voices.forEach(o => { try { o.stop(); } catch (e) { /* ended */ } }); voices = []; }
  function chime() {
    rung++; if (!audio()) return; hush();
    try { for (let k = 0; k < 3; k++) [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => { const t = ctx.currentTime + 0.05 + k * 1.5 + i * 0.09, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4); o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 1.5); voices.push(o); }); } catch (e) { /* never break the timer */ }
  }

  /* ---------- the panel ---------- */
  function show() {
    if (open) return; open = true; back = document.activeElement; draft = ''; if (T.mode === 'idle') sel = 1;
    const d = document.createElement('div'); d.id = 'timer';
    d.innerHTML = `<div class="tglass" role="dialog" aria-modal="true" aria-label="Tower Timer" tabindex="-1"><canvas aria-hidden="true"></canvas>
      <div class="thead">${ICON.clock}<span id="tName">Tower Timer</span></div>
      <div class="ttools"><button data-t="sound"></button><button data-t="close" title="Close (Esc). A running timer keeps going." aria-label="Close">${ICON.close}</button></div>
      <div class="tdigits">${NAMES.map((n, i) => `${i ? '<i class="tcolon"><b></b><b></b></i>' : ''}<div class="tcol"><div class="tpair" data-pair="${i}" tabindex="0" role="spinbutton" aria-label="${n}" aria-valuemin="0"><span></span><span></span></div><small>${n}</small></div>`).join('')}</div>
      <div class="thint" id="tHint" aria-live="polite"></div>
      <div class="tquick">${[[10, '+10 sec'], [30, '+30 sec'], [60, '+1 min'], [300, '+5 min']].map(q => `<button data-t="add" data-n="${q[0]}">${q[1]}</button>`).join('')}</div>
      <div class="tmain"><button data-t="go" class="tgo"></button><button data-t="reset">${ICON.reset}<span>Reset</span></button></div></div>`;
    document.body.appendChild(d); size(); paint(); glassAt = 0; glass(0); (editable() && T.mode !== 'done' ? $('#timer [data-pair="' + sel + '"]') : $('#timer .tglass')).focus();
  }
  function hide() { if (!open) return; commit(); keep(); if (T.mode === 'done') { hush(); T.mode = 'idle'; T.left = T.set * 1000; keep(); } open = false; $('#timer').remove(); paint(); const b = back && document.contains(back) && back !== document.body ? back : $('#timerBtn'); if (b) b.focus({ preventScroll: true }); }
  /* the panel sits in the middle of the tower view, sized from it */
  function size() {
    const d = $('#timer'), v = $('#view'); if (!d || !v) return; const r = v.getBoundingClientRect(), s = d.style;
    s.setProperty('--l', r.left + 'px'); s.setProperty('--t', r.top + 'px'); s.setProperty('--w', r.width + 'px'); s.setProperty('--h', r.height + 'px'); s.setProperty('--u', Math.min(r.width * 0.88 / 1108, r.height * 0.84 / 634) + 'px');
  }
  /* what is behind the glass: the live tower, drawn very small and soft, 15 times a second during a day and twice a second otherwise */
  let glassAt = 0;
  function glass(now) {
    if (!open) return; requestAnimationFrame(glass); const V = window.TowerView; if (now && now - glassAt < (V && V.running() ? 66 : V && V.moving && V.moving() ? 100 : 500)) return; glassAt = now || 0;
    const cv = $('#cv'), g = $('#timer canvas'), a = cv && cv.getBoundingClientRect(), b = g && g.getBoundingClientRect(); if (!b || !b.width || !a.width) return;
    const w = Math.round(b.width / 5), h = Math.round(b.height / 5), k = cv.width / a.width, c = g.getContext('2d'); if (g.width !== w || g.height !== h) { g.width = w; g.height = h; }
    try { c.fillStyle = '#5f9fe0'; c.fillRect(0, 0, w, h); c.imageSmoothingQuality = 'medium'; c.filter = 'blur(1px)'; c.drawImage(cv, (b.left - a.left) * k, (b.top - a.top) * k, b.width * k, b.height * k, -1, -1, w + 2, h + 2); c.filter = 'none'; } catch (e) { /* plain blue glass */ }
  }
  let hintT = 0; function hint(t) { const h = $('#tHint'); if (!h) return; h.textContent = t; h.classList.add('say'); clearTimeout(hintT); hintT = setTimeout(() => { h.classList.remove('say'); paint(); }, 2200); }
  const set = (el, k, v) => { if (el && el[k] !== v) el[k] = v; };
  function paint() {
    const n = secs(), live = T.mode === 'run' || T.mode === 'pause', btn = $('#timerBtn');
    if (btn) { set($('#timerTxt'), 'textContent', T.mode === 'done' ? 'Time’s up' : live ? short(n) : 'Timer'); btn.classList.toggle('live', live); btn.classList.toggle('open', open); btn.classList.toggle('held', T.mode === 'pause'); }
    set(document, 'title', T.mode === 'run' ? short(n) + ' · ' + TITLE : T.mode === 'done' ? 'Time’s up · ' + TITLE : TITLE);
    if (!open) return; const d = $('#timer'), p = split(n); d.className = T.mode + (window.__tower && window.__tower.store().lowFx ? ' plain' : '');
    d.querySelectorAll('.tpair').forEach((e, i) => { const txt = i === sel && draft ? two(draft) : two(p[i]), on = editable() && T.mode !== 'done' && i === sel && document.activeElement === e; set(e.children[0], 'textContent', txt[0]); set(e.children[1], 'textContent', txt[1]); e.classList.toggle('on', on); e.setAttribute('aria-valuenow', Number(txt)); });
    set($('#tName'), 'textContent', T.mode === 'done' ? 'Time’s up!' : 'Tower Timer');
    const h = $('#tHint'); if (!h.classList.contains('say')) set(h, 'textContent', T.mode === 'run' ? 'Running. Close this window and it keeps going.' : T.mode === 'pause' ? 'Paused. Click a number to change it' : T.mode === 'done' ? 'Press Reset for the same time again' : 'Click a number to type');
    const go = $('#timer [data-t=go]'), g = T.mode === 'run' ? 'Pause' : T.mode === 'pause' ? 'Resume' : 'Start'; if (go.dataset.g !== g) { go.dataset.g = g; go.innerHTML = (g === 'Pause' ? ICON.pause : ICON.play) + '<span>' + g + '</span>'; }
    set(go, 'disabled', T.mode !== 'run' && n < 1 && !Number(draft)); set($('#timer [data-t=reset]'), 'disabled', T.mode === 'idle' && T.left === T.set * 1000 && !draft);
    const so = $('#timer [data-t=sound]'), sk = T.sound ? 'on' : 'off'; if (so.dataset.g !== sk) { so.dataset.g = sk; so.innerHTML = ICON[sk]; so.title = so.ariaLabel = T.sound ? 'Sound at the end: on' : 'Sound at the end: off'; so.setAttribute('aria-pressed', T.sound); }
  }

  /* ---------- mouse and keys. While the panel is open the game under it gets neither ---------- */
  document.addEventListener('click', e => {
    if (e.target.closest('#timerBtn')) { e.stopPropagation(); if (open) hide(); else show(); return; }
    if (!e.target.closest('#timer')) return; e.stopPropagation(); const b = e.target.closest('[data-t]'), p = e.target.closest('.tpair'); if (p) return select(Number(p.dataset.pair)); if (!b) return;
    const a = b.dataset.t; if (a === 'close') hide(); else if (a === 'add') add(Number(b.dataset.n)); else if (a === 'reset') reset(); else if (a === 'go') { if (T.mode === 'run') pause(); else start(); } else if (a === 'sound') { T.sound = !T.sound; if (T.sound) audio(); else hush(); keep(); paint(); }
  }, true);
  document.addEventListener('focusin', e => { if (!open) return; const p = e.target.closest('.tpair'); if (p && Number(p.dataset.pair) !== sel) { commit(); keep(); sel = Number(p.dataset.pair); } else if (!p) { commit(); keep(); } if (!e.target.closest('#timer')) return $('#timer .tglass').focus(); paint(); });
  document.addEventListener('focusout', () => setTimeout(paint, 0));
  document.addEventListener('keydown', e => {
    if (!open) return; if (/^F\d+$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey) return; e.stopImmediatePropagation();
    const at = document.activeElement, pair = at && at.closest('.tpair'), k = e.key, m = /^Numpad(\d)$/.exec(e.code || '') || (k === 'Process' && /^Digit(\d)$/.exec(e.code || '')), d = /^\d$/.test(k) ? k : m ? m[1] : '';
    if (d) { e.preventDefault(); if (e.repeat) return; if (editable() && !pair) $('#timer [data-pair="' + sel + '"]').focus(); if (T.mode === 'done') { T.mode = 'idle'; hush(); } digit(d); return; }
    if (k === 'Escape') { e.preventDefault(); return hide(); }
    if (k === 'Tab') { const l = [...document.querySelectorAll('#timer .tpair, #timer button:not(:disabled)')].sort((a, b) => !a.matches('.tpair') - !b.matches('.tpair')), i = l.indexOf(at); e.preventDefault(); const nx = l[i < 0 ? (e.shiftKey ? l.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + l.length) % l.length]; return nx.focus(); }
    if (!pair) return;
    if (k === 'Backspace' || k === 'Delete') { e.preventDefault(); erase(k === 'Delete'); } else if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); select((sel + (k === 'ArrowLeft' ? 2 : 1)) % 3); } else if (k === 'Enter') { e.preventDefault(); if (!e.repeat) { if (T.mode === 'run') pause(); else start(); } }
  }, true);
  window.addEventListener('resize', size); document.addEventListener('visibilitychange', () => { check(); paint(); });
  load(); if (T.mode === 'run') beat(true); paint();
  window.H9Timer = { state: () => ({ mode: T.mode, set: T.set, left: leftMs(), secs: secs(), sel, open, sound: T.sound, rung, draft }), show, hide };   // for testing
})();
