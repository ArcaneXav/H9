/* sfx.js: sound effects. A sound is only a sound: it never changes a score, a save or the game.
   Files are small mp3s in art/sfx/. They load after the first click (browsers allow sound only then).
   One button in the top bar turns everything on or off; Settings has the volume. Both are kept on this PC only
   (localStorage h9rpg.sfx), never in a class save. The Imperial Timer bell is separate and has its own switch. */
(function () {
  'use strict';
  const G = window.Game, $ = s => document.querySelector(s);
  const KEY = 'h9rpg.sfx', DIR = 'art/sfx/';
  /* name: [loudness 0..1, shortest gap between two plays in ms] */
  const SOUNDS = {
    tap: [0.22, 60], tick: [0.3, 45], talk: [0.4, 150],
    point: [0.55, 90], minus: [0.5, 90], place: [0.6, 90], coin: [0.55, 120], train: [0.6, 120], correct: [0.55, 150],
    hit: [0.6, 150], hurt: [0.5, 150], heal: [0.55, 300], chest: [0.65, 300],
    levelup: [0.7, 400], wheelwin: [0.7, 400], roar: [0.7, 800], victory: [0.7, 800], defeat: [0.6, 800], fanfare: [0.75, 800]
  };
  const VOLS = { quiet: 0.3, normal: 0.6, loud: 1 }, VNAME = { quiet: 'Quiet', normal: 'Normal', loud: 'Loud' };
  const FILE = location.protocol === 'file:';               // opened straight from a folder: the browser forbids fetch, so plain audio elements play the files
  let on = true, vol = 'normal', ac = null, master = null, loading = false;
  const buf = {}, last = {}, log = [];

  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) { on = s.on !== false; if (VOLS[s.vol]) vol = s.vol; } } catch (e) { /* defaults */ }
  function keep() { try { localStorage.setItem(KEY, JSON.stringify({ on, vol })); } catch (e) { /* not kept */ } }

  function ctx() {
    if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      try { ac = new C(); master = ac.createGain(); master.gain.value = VOLS[vol]; master.connect(ac.destination); } catch (e) { ac = null; return null; } }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  }
  function load() {                                           // fetch and decode every sound once
    if (loading) return;
    if (FILE) { loading = true; Object.keys(SOUNDS).forEach(n => { const a = new Audio(DIR + n + '.mp3'); a.preload = 'auto'; buf[n] = a; }); return; }
    if (!ctx()) return; loading = true;
    Object.keys(SOUNDS).forEach(n => {
      fetch(DIR + n + '.mp3').then(r => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); })
        .then(a => new Promise((ok, no) => ac.decodeAudioData(a, ok, no)))
        .then(b => { buf[n] = b; }).catch(() => { buf[n] = null; });
    });
  }
  function play(name, delay) {
    const d = SOUNDS[name]; if (!d || !on) return false;
    const now = performance.now() + (delay || 0); if (last[name] && now - last[name] < d[1]) return false; last[name] = now;
    log.push(name); if (log.length > 400) log.shift();
    if (FILE) { if (!loading) load(); const el = buf[name]; if (el) setTimeout(() => { try { const c = el.cloneNode(); c.volume = Math.min(1, d[0] * VOLS[vol]); const pr = c.play(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) { /* no sound */ } }, delay || 0); return true; }
    const a = ctx(); if (!a) return true; if (!loading) load();
    const b = buf[name]; if (!b) return true;                 // not loaded yet: skip quietly, never late
    try { const s = a.createBufferSource(), g = a.createGain(); s.buffer = b; g.gain.value = d[0]; s.connect(g); g.connect(master); s.start(a.currentTime + (delay || 0) / 1000); } catch (e) { /* no sound */ }
    return true;
  }

  /* ----- the switch in the top bar and the volume row in Settings ----- */
  function paint() { const b = $('#sfxBtn'); if (b) { b.textContent = on ? '🔊' : '🔇'; b.title = on ? 'Sound effects are on. Click to turn them off' : 'Sound effects are off. Click to turn them on'; b.classList.toggle('off', !on); } }
  function rows() {
    return `<div class="fl" id="sfxRow"><span>Sound effects</span><div class="row tight wrap"><button class="btn sm ${on ? '' : 'on'}" data-act="sfxVol" data-v="off">Off</button>${Object.keys(VOLS).map(k => `<button class="btn sm ${on && vol === k ? 'on' : ''}" data-act="sfxVol" data-v="${k}">${VNAME[k]}</button>`).join('')}<button class="btn sm" data-act="sfxTest" title="Plays one sound so you can set the speakers">▶ Test</button></div></div>`;
  }
  function redrawRow() { const r = $('#sfxRow'); if (r) r.outerHTML = rows(); paint(); }
  function act(a, t) {
    if (a === 'sfxToggle') { on = !on; keep(); redrawRow(); if (on) play('point'); }
    else if (a === 'sfxVol') { const v = t.dataset.v; if (v === 'off') on = false; else if (VOLS[v]) { on = true; vol = v; if (master) master.gain.value = VOLS[v]; } keep(); redrawRow(); if (on) play('point'); }
    else if (a === 'sfxTest') { if (!on) G.toast('Sound effects are off.'); else play('levelup'); }
  }

  /* ----- what a click did: compare the class before and after ----- */
  function snap() {
    const c = G.cur(); if (!c) return null; let score = 0, level = 0, gold = 0, hurt = 0, spent = 0, items = '';
    c.heroes.forEach(h => { score += h.score || 0; level += h.level || 0; gold += h.gold || 0; spent += h.spent || 0; if (h.hurt) hurt++; items += Object.keys(h.items || {}).map(k => (h.items[k] && h.items[k].name) || '').join(','); });
    return { score, level, gold, hurt, spent, items };
  }
  const OWN = ['sfxToggle', 'sfxVol', 'sfxTest'], SILENT = ['veil', 'wheelSpin', 'timerSound'];
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-act]'); if (!t) return;
    const a = t.dataset.act; if (OWN.includes(a) || SILENT.includes(a) || (a === 'veil' && e.target !== t)) return;
    if (!loading && on) load();
    const before = snap(), key = t.dataset.t;
    setTimeout(() => {
      const s = snap(), ch = (k) => before && s ? s[k] - before[k] : 0;
      if (a === 'guard' || a === 'walk') return play('talk');
      if (a === 'bdCell') return play('place');
      if (a === 'qzRight') { const b = document.querySelector('[data-act="qzRight"][data-t="' + key + '"]'); return play(b && b.classList.contains('on') ? 'correct' : 'tap'); }
      if (ch('level') > 0) return play('levelup');
      if (ch('hurt') < 0 && (a === 'healHero' || a === 'innRest')) return play('heal');
      if (ch('score') > 0 || (a === 'bdGive' && t.dataset.n !== '-1')) return play('point');
      if (ch('score') < 0 || a === 'bdGive') return play('minus');
      if (a === 'trainGo' && ch('spent') > 0) return play('train');
      if (ch('gold') !== 0 || (before && s && before.items !== s.items)) return play('coin');
      play('tap');
    }, 0);
  }, true);

  /* ----- what appeared on the screen: big moments announce themselves ----- */
  const APPEAR = [['.compl', 'fanfare'], ['.chest', 'chest'], ['.vic', 'victory'], ['.def.big', 'defeat'], ['.bwin', 'victory'], ['#wheelWinner', 'wheelwin'], ['.loot:not(.over)', 'chest']];
  const there = {};
  function look() {
    APPEAR.forEach(([sel, name]) => { const el = $(sel), was = there[sel]; there[sel] = !!el;
      if (el && !was && !(sel === '.compl' && /SPEED TEST/.test(el.textContent))) play(name); });
  }
  function start() {
    const b = document.createElement('button'); b.className = 'btn nav sfxbtn'; b.id = 'sfxBtn'; b.dataset.act = 'sfxToggle';
    const end = $('#top [data-act="endSession"]'), cloud = $('#cloud'); if (cloud && cloud.parentNode) cloud.parentNode.insertBefore(b, cloud); else if (end) end.parentNode.insertBefore(b, end); else if ($('#top')) $('#top').appendChild(b);
    paint(); look();
    new MutationObserver(recs => {
      let kids = false;
      recs.forEach(r => {
        if (r.type === 'childList') { kids = true; return; }
        const el = r.target, old = ' ' + (r.oldValue || '') + ' ', gained = k => el.classList.contains(k) && old.indexOf(' ' + k + ' ') < 0;
        if (el.id === 'dwrap' && gained('hit')) play('hit');
        else if (gained('ouch')) play('hurt', 180);
        else if (el.id === 'wheel' && gained('landed')) play('roar');
      });
      if (kids) look();
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  window.Sfx = { play, rows, get on() { return on; }, get vol() { return vol; } };
  window.SfxExt = { act };
  window.__sfx = { log, SOUNDS, buf, snap, state: () => ({ on, vol, loading, ctx: !!ac }) };       // for testing
})();
