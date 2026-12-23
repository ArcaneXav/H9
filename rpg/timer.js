/* timer.js: the Imperial Timer, a classroom countdown.
   It never changes points, scores, gold, teams or game time, and it is not part of the class save.
   Time is counted from the computer's clock (an end time), not from ticks, so it stays right while another
   window is in front. The finish chime is booked on the sound clock at Start, so it also plays on time in the background. */
(function () {
  'use strict';
  const G = window.Game, $ = G.$;
  const MAXS = 99 * 3600 + 59 * 60 + 59, KEY = 'h9rpg.timer', SKEY = 'h9rpg.timerSound';
  const now = () => Date.now();
  /* state: idle (showing the set time), run, pause, done */
  let T = { set: 300, left: 300, endAt: 0, st: 'idle' };
  let sel = -1, typed = 0, open = false, iv = 0, ac = null, booked = [];
  let sound = true; try { sound = localStorage.getItem(SKEY) !== '0'; } catch (e) { /* no storage: sound stays on */ }
  try { const s = JSON.parse(sessionStorage.getItem(KEY) || 'null');            // a page reload in the middle of class keeps the countdown
    if (s && s.set >= 0 && ['idle', 'run', 'pause', 'done'].includes(s.st)) T = { set: s.set | 0, left: s.left | 0, endAt: Number(s.endAt) || 0, st: s.st }; } catch (e) { /* start fresh */ }
  const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify(T)); } catch (e) { /* not kept */ } };
  const clamp = s => Math.max(0, Math.min(MAXS, Math.round(s)));
  /* seconds left right now (whole seconds, rounded up so the last second shows as 1 until it is over) */
  function left() { return T.st === 'run' ? clamp(Math.ceil((T.endAt - now()) / 1000)) : T.st === 'done' ? 0 : T.left; }
  const parts = s => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60];
  const two = n => (n < 10 ? '0' : '') + n;
  const fmt = s => { const p = parts(s); return (p[0] ? two(p[0]) + ':' : '') + two(p[1]) + ':' + two(p[2]); };

  /* ----- sound: three soft bells, booked ahead on the sound clock ----- */
  function ctx() { if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (C) try { ac = new C(); } catch (e) { ac = null; } } if (ac && ac.state === 'suspended') ac.resume().catch(() => {}); return ac; }
  function unbook() { booked.forEach(o => { try { o.stop(); o.disconnect(); } catch (e) { /* already ended */ } }); booked = []; }
  function book(inSec) {
    unbook(); if (!sound) return; const a = ctx(); if (!a) return;
    [0, 0.55, 1.1].forEach((d, i) => { const t = a.currentTime + Math.max(0.02, inSec) + d, o = a.createOscillator(), g = a.createGain();
      o.type = 'sine'; o.frequency.value = i === 2 ? 1046.5 : 784; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + (i === 2 ? 1.1 : 0.45));
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + 1.3); booked.push(o); });
  }

  /* ----- the countdown ----- */
  function start() { const s = T.st === 'pause' ? T.left : T.set; if (s < 1) return; if (T.st !== 'pause') T.left = T.set;
    T.endAt = now() + s * 1000; T.st = 'run'; sel = -1; book(s); keep(); paint(); }
  function pause() { if (T.st !== 'run') return; T.left = left(); T.st = T.left > 0 ? 'pause' : 'done'; unbook(); keep(); paint(); }
  function reset() { unbook(); T.left = T.set; T.st = 'idle'; T.endAt = 0; sel = -1; keep(); paint(); }
  function add(sec) {
    if (T.st === 'run') { const s = clamp(left() + sec); T.endAt = now() + s * 1000; book(s); }
    else if (T.st === 'pause') T.left = clamp(T.left + sec);
    else { T.set = clamp((T.st === 'done' ? 0 : T.set) + sec); T.left = T.set; T.st = 'idle'; }
    typed = 0; keep(); paint();
  }
  function tick() {
    if (T.st === 'run' && now() >= T.endAt) { T.st = 'done'; T.left = 0; keep(); if (!open && inClass()) show(); if (sound && !booked.length) { book(0); } booked = []; }
    if (open && !inClass()) hide();
    paint();
  }
  const inClass = () => !!G.cur() && !document.querySelector('#app.home, body.home, .home #top');

  /* ----- typing into a pair ----- */
  const canEdit = () => T.st !== 'run';
  function setPair(i, v) { const base = T.st === 'pause' ? T.left : T.st === 'done' ? 0 : T.set, p = parts(base); p[i] = Math.max(0, Math.min(i === 0 ? 99 : 59, v));
    const s = clamp(p[0] * 3600 + p[1] * 60 + p[2]); T.set = s; T.left = s; if (T.st === 'done') T.st = 'idle'; if (T.st === 'pause' && s < 1) T.st = 'idle'; keep(); }
  function pick(i) { if (!canEdit()) return; sel = i; typed = 0; paint(); }
  function digit(d) {
    if (sel < 0 || !canEdit()) return;
    const base = T.st === 'pause' ? T.left : T.st === 'done' ? 0 : T.set, cur = parts(base)[sel];
    if (typed === 0) { setPair(sel, d); typed = 1; }                              // the first key replaces the pair
    else { setPair(sel, (cur % 10) * 10 + d); typed = 0; if (sel < 2) sel++; }    // the second key completes it and moves on
    paint();
  }
  function back() { if (sel < 0 || !canEdit()) return; const base = T.st === 'pause' ? T.left : T.st === 'done' ? 0 : T.set, cur = parts(base)[sel];
    if (cur === 0 && typed === 0 && sel > 0) { sel--; paint(); return; } setPair(sel, Math.floor(cur / 10)); typed = Math.floor(cur / 10) > 0 ? 1 : 0; paint(); }
  function key(e) {
    if (!open || document.querySelector('#modalRoot .modal') || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key, np = /^Numpad(\d)$/.exec(e.code || '');
    const d = /^\d$/.test(k) ? Number(k) : np ? Number(np[1]) : -1;               // number row, or keypad with Num Lock on or off
    if (d >= 0) { if (sel < 0 && canEdit()) { sel = 1; typed = 0; } digit(d); e.preventDefault(); return; }
    if (k === 'Tab') { if (!canEdit()) return; sel = sel < 0 ? (e.shiftKey ? 2 : 0) : (sel + (e.shiftKey ? 2 : 1)) % 3; typed = 0; paint(); e.preventDefault(); return; }
    if (k === 'ArrowRight' || k === ':') { if (canEdit() && sel >= 0) { sel = Math.min(2, sel + 1); typed = 0; paint(); } e.preventDefault(); return; }
    if (k === 'ArrowLeft') { if (canEdit() && sel >= 0) { sel = Math.max(0, sel - 1); typed = 0; paint(); } e.preventDefault(); return; }
    if (k === 'Backspace' || k === 'Delete') { back(); e.preventDefault(); return; }
    if (k === 'Enter' || k === ' ') { const b = e.target && e.target.closest && e.target.closest('button'); if (b && !b.classList.contains('tmpair')) return;   // a focused button does its own job
      main(); e.preventDefault(); return; }
    if (k === 'Escape') { if (sel >= 0) { sel = -1; paint(); } else hide(); e.stopPropagation(); }
  }
  function main() { if (T.st === 'run') pause(); else if (T.st === 'done') reset(); else start(); }

  /* ----- the view ----- */
  const HG = '<svg viewBox="0 0 64 80" aria-hidden="true"><defs><linearGradient id="tmg" x1="0" x2="1"><stop offset="0" stop-color="#b9770e"/><stop offset=".5" stop-color="#ffe9a8"/><stop offset="1" stop-color="#b9770e"/></linearGradient></defs>'
    + '<rect x="8" y="4" width="48" height="8" rx="3" fill="url(#tmg)" stroke="#6b4406" stroke-width="1.5"/><rect x="8" y="68" width="48" height="8" rx="3" fill="url(#tmg)" stroke="#6b4406" stroke-width="1.5"/>'
    + '<rect x="11" y="12" width="4" height="56" fill="url(#tmg)" stroke="#6b4406"/><rect x="49" y="12" width="4" height="56" fill="url(#tmg)" stroke="#6b4406"/>'
    + '<path d="M19 13h26c0 14-9 20-11 27 2 7 11 13 11 27H19c0-14 9-20 11-27-2-7-11-13-11-27z" fill="#efe9ff" fill-opacity=".9" stroke="#6b4406" stroke-width="1.5"/>'
    + '<path class="tmsandtop" d="M23 22h18c-2 8-7 12-9 17-2-5-7-9-9-17z" fill="#8a5be0"/><path class="tmsandbot" d="M21 66c1-8 6-11 11-14 5 3 10 6 11 14z" fill="#6f3fd0"/><rect class="tmfall" x="31.3" y="39" width="1.4" height="14" fill="#8a5be0"/>'
    + '<path d="M32 0l4 5-4 5-4-5z" fill="#b48bff" stroke="#3c2a78"/></svg>';
  function build() {
    let v = $('#timerView'); if (v) return v;
    v = document.createElement('section'); v.id = 'timerView'; v.hidden = true; v.setAttribute('aria-label', 'Imperial Timer');
    v.innerHTML = '<div class="tmframe"><i class="tmgem g1"></i><i class="tmgem g2"></i><i class="tmgem g3"></i><i class="tmgem g4"></i><i class="tmgem g5"></i><i class="tmgem g6"></i><i class="tmgem g7"></i>'
      + '<div class="tmglass">' + HG + '</div>'
      + '<div class="tmtools"><button class="tmico" data-act="timerSound" id="tmSound" title="Bell when the time is up"></button><button class="tmico" data-act="timerClose" title="Close the timer. It keeps counting">✕</button></div>'
      + '<h2 class="tmtitle"><span>Imperial Timer</span></h2>'
      + '<div class="tmdigits" id="tmDigits">' + [0, 1, 2].map(i => (i ? '<span class="tmcolon">:</span>' : '') + '<button class="tmpair" data-act="timerPick" data-i="' + i + '" id="tmP' + i + '"><b></b><b></b><i class="tmcaret"></i><small>' + ['HOURS', 'MINUTES', 'SECONDS'][i] + '</small></button>').join('') + '</div>'
      + '<p class="tmhint" id="tmHint"></p>'
      + '<div class="tmquick">' + [[10, '+10 sec'], [30, '+30 sec'], [60, '+1 min'], [300, '+5 min']].map(q => '<button class="tmq" data-act="timerAdd" data-v="' + q[0] + '">' + q[1] + '</button>').join('') + '</div>'
      + '<div class="tmmain"><button class="tmgo" data-act="timerMain" id="tmGo"></button><button class="tmreset" data-act="timerReset" id="tmReset">↻ Reset</button></div></div>';
    document.body.appendChild(v); return v;
  }
  function place() { const v = $('#timerView'), top = $('#top'); if (v && top) v.style.top = Math.round(top.getBoundingClientRect().bottom) + 'px'; }
  function paint() {
    const s = left(), btn = $('#timerBtn');
    if (btn) { const live = T.st === 'run' || T.st === 'pause'; btn.innerHTML = '⏳ ' + (live ? '<b>' + fmt(s) + '</b>' : T.st === 'done' ? '<b>Time’s up</b>' : 'Timer'); btn.classList.toggle('on', open); btn.classList.toggle('live', live); btn.classList.toggle('done', T.st === 'done'); }
    if (!open) return; const v = $('#timerView'); if (!v) return; const p = parts(s);
    v.dataset.st = T.st;
    for (let i = 0; i < 3; i++) { const el = $('#tmP' + i), bs = el.querySelectorAll('b'), t = two(p[i]); if (bs[0].textContent !== t[0]) bs[0].textContent = t[0]; if (bs[1].textContent !== t[1]) bs[1].textContent = t[1]; el.classList.toggle('sel', sel === i && canEdit()); el.disabled = !canEdit(); }
    $('#tmHint').textContent = T.st === 'run' ? 'Pause to change the time' : T.st === 'done' ? 'Time’s up!' : 'Click a number to type';
    const go = $('#tmGo'); go.textContent = T.st === 'run' ? '❚❚ Pause' : T.st === 'pause' ? '▶ Resume' : T.st === 'done' ? '↻ Reset' : '▶ Start'; go.disabled = T.st === 'idle' && T.set < 1;
    $('#tmReset').disabled = T.st === 'idle' && T.left === T.set; $('#tmReset').style.display = T.st === 'done' ? 'none' : '';
    const sb = $('#tmSound'); sb.textContent = sound ? '🔔' : '🔕'; sb.setAttribute('aria-pressed', sound ? 'true' : 'false'); sb.classList.toggle('off', !sound);
  }
  function show() { if (!G.cur()) return; if ($('#modalRoot .modal')) G.closeModal(); build().hidden = false; open = true; sel = -1; typed = 0; place(); paint(); }
  function hide() { const v = $('#timerView'); if (v) v.hidden = true; open = false; sel = -1; paint(); }

  function act(a, t) {
    if (!a || !a.startsWith('timer')) return;
    switch (a) {
      case 'timer': if (open) hide(); else show(); break;
      case 'timerClose': hide(); break;
      case 'timerPick': pick(Number(t.dataset.i)); break;
      case 'timerAdd': add(Number(t.dataset.v)); break;
      case 'timerMain': main(); break;
      case 'timerReset': reset(); break;
      case 'timerSound': sound = !sound; try { localStorage.setItem(SKEY, sound ? '1' : '0'); } catch (e) { /* not kept */ } if (T.st === 'run') { if (sound) book(left()); else unbook(); } else if (sound) ctx(); paint(); break;
    }
  }
  document.addEventListener('keydown', key, true);
  document.addEventListener('click', e => { if (!open) return; const b = e.target.closest && e.target.closest('#top [data-act]');      // another toolbar button: the timer steps aside and keeps counting
    if (b && !/^timer/.test(b.dataset.act) && b.dataset.act !== 'fullscreen') hide(); }, true);
  window.addEventListener('resize', place);
  document.addEventListener('visibilitychange', tick);
  iv = setInterval(tick, 200);
  window.TimerExt = { act };
  window.__timer = { state: () => Object.assign({ leftNow: left(), sel, open, sound, booked: booked.length }, T), start, pause, reset, add, show, hide };     // for testing
  if (document.readyState !== 'loading') paint(); else document.addEventListener('DOMContentLoaded', paint);
})();
