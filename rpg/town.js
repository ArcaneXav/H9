/* town.js: town life. "Walk Around Town" shows one short remark from someone in the Ninth Kingdom.
   A remark is only words on the screen: it never moves the clock, the scene or the season, and it saves nothing.
   Lines marked james:true are the teacher's own sample lines, kept word for word. The others are drafts for his review. */
(function () {
  'use strict';
  const G = window.Game, $ = G.$, esc = G.esc;
  const LINES = [
    { id: 'j1', who: 'Guard', james: true, text: 'I once saw Emperor James stop a dragon with one raised eyebrow. I’ve been practising ever since.' },
    { id: 'j2', who: 'Bard', james: true, text: 'The court says his personality type begins with C and U. He’s definitely a T. And an E. Wait… C-U-T-E?' },
    { id: 'j3', who: 'Scholar', james: true, text: 'I had I, S and E for his type. The Emperor added a W at the front. W-I-S-E. Of course he did.' },
    { id: 'j4', who: 'Gatekeeper', james: true, text: 'This is only the Ninth Kingdom. They say another one stretches straight up into the clouds.' },
    { id: 'j5', who: 'Baker', james: true, text: 'They say he was a knight before he became a magician. That explains how he slices the bread from across the room.' },
    { id: 'd1', who: 'Innkeeper', text: 'The Emperor stayed here once. He left before dawn, and the dishes were already washed. By magic, I assume.' },
    { id: 'd2', who: 'Flower seller', text: 'The fountain changes with the seasons. The gossip around it never does.' },
    { id: 'd3', who: 'Guard', text: 'Nine kingdoms, and I still get the gate with the draught.' },
    { id: 'd4', who: 'Scholar', text: 'I asked the Emperor how to become wise. He said: come to class.' },
    { id: 'd5', who: 'Baker', text: 'Warriors who train before breakfast get the warm rolls. That is not a rule. That is just timing.' },
    { id: 'd6', who: 'Bard', text: 'I am writing a song about this class. It has many verses, and the dragon is nervous in all of them.' }
  ];
  /* Lines made from what really happened in this class. Only kind things are said in public: praise, get-well wishes, victories. */
  /* DRAFT lines that follow the season and weather on screen (sky.js). One for each weather, one for each season. */
  const SKY_LINES = {
    sunny: ['Baker', 'Not a cloud up there. Even the bread is rising faster today.'], normal: ['Flower seller', 'A few clouds, a little sun. The flowers call that perfect.'],
    cloudy: ['Gatekeeper', 'Grey from wall to wall. Good weather for guarding, poor weather for naps.'], dust: ['Scholar', 'The air is thick with dust today. Read indoors, and keep the windows shut.'],
    lrain: ['Innkeeper', 'Only a light rain. Come in anyway, the soup does not know the difference.'], hrain: ['Guard', 'Rain like this and the dragons stay home. So should we, but duty is duty.'],
    lsnow: ['Bard', 'First flakes on my lute strings. I shall call the song “Cold Fingers”.'], hsnow: ['Gatekeeper', 'Snow up to the gate hinges. Nobody gets in, and frankly nobody is trying.'],
    Spring: ['Flower seller', 'Spring in the Ninth Kingdom. I sell out before noon and smile until night.'], Summer: ['Innkeeper', 'Summer heat. I have moved every chair into the shade, including mine.'],
    Autumn: ['Baker', 'Fall is here. Everything I bake now has chestnuts in it. Everything.'], Winter: ['Scholar', 'Winter is the best season for study. Nobody can prove otherwise until spring.']
  };
  function skyLines() { const k = window.Sky && window.Sky.cur; return k ? [k.wx, k.season].filter(x => SKY_LINES[x]).map(x => ({ id: 'sky-' + x, who: SKY_LINES[x][0], text: SKY_LINES[x][1], sky: x })) : []; }
  function eventLines(c) {
    const out = [], hs = c.heroes;
    const top = hs.filter(h => h.score >= 5).sort((a, b) => b.score - a.score)[0];
    if (top) out.push({ id: 'e-top-' + top.id + '-' + top.score, who: 'Bard', text: `Have you heard? ${top.name} already has ${top.score} points today. I may need a longer song.` });
    hs.filter(h => h.hurt).slice(0, 2).forEach(h => out.push({ id: 'e-hurt-' + h.id, who: 'Innkeeper', text: `Tell ${h.name} to rest well. The inn keeps a bed warm for our injured warriors.` }));
    Object.keys(c.trophies || {}).filter(k => c.trophies[k] > 0).slice(0, 2).forEach(k => { const d = (G.DRAGONS || []).find(x => x.key === k); if (d) out.push({ id: 'e-dragon-' + k, who: 'Guard', text: `This class has beaten the ${d.name}. I saw the smoke from the gate.` }); });
    const high = hs.filter(h => h.level >= 3).sort((a, b) => b.level - a.level)[0];
    if (high) out.push({ id: 'e-level-' + high.id + '-' + high.level, who: 'Scholar', text: `${high.name} has reached level ${high.level}. The library is updating its records.` });
    const comp = hs.filter(h => h.compliments > 0).sort((a, b) => b.compliments - a.compliments)[0];
    if (comp) out.push({ id: 'e-comp-' + comp.id, who: 'Baker', text: `${comp.name} earned a compliment at court. I baked a roll shaped like a star.` });
    return out;
  }
  let used = {}, lastWho = '', lastCode = '', turn = 0;
  /* Next remark: nothing repeats until every line has been heard, the same person never speaks twice in a row,
     and when the class has news, every second remark is about the class. */
  function next(c, who) {
    if (lastCode !== c.code) { used = {}; lastWho = ''; lastCode = c.code; turn = 0; }
    const ev = eventLines(c).concat(skyLines()).filter(l => !used[l.id]), base = LINES.filter(l => !used[l.id]);
    if (!ev.length && !base.length) { used = {}; return next(c, who); }
    turn++;
    if (who) { const mine = base.concat(ev).filter(l => l.who === who); if (mine.length) { const l = mine[Math.floor(Math.random() * mine.length)]; used[l.id] = true; lastWho = l.who; return l; } }
    let pool = (turn % 2 === 0 && ev.length) || !base.length ? ev : base;
    const other = pool.filter(l => l.who !== lastWho); if (other.length) pool = other;
    const l = pool[Math.floor(Math.random() * pool.length)]; used[l.id] = true; lastWho = l.who; return l;
  }
  const FACE = { 'Guard': 'guard', 'Bard': 'bard', 'Scholar': 'scholar', 'Gatekeeper': 'gatekeeper', 'Baker': 'baker', 'Innkeeper': 'innkeeper', 'Flower seller': 'flower' };
  let typing = 0;
  function close() { clearInterval(typing); const el = $('#remark'); if (el) el.remove(); }
  /* An RPG message window: the speaker's picture and name plate, the line typed out letter by letter, a "next" mark.
     The whole line is in the page from the start (the untyped part is only invisible), so the window never changes size. */
  function show(who) {
    const c = G.cur(), map = $('#townMap'); if (!c || !map || map.hidden) return; close(); const l = next(c, who);      // the message window only ever opens on the Town Map
    const el = document.createElement('div'); el.id = 'remark'; el.dataset.line = l.id; el.dataset.who = l.who;
    const text = '“' + l.text + '”', low = document.body.classList.contains('lowfx');
    el.innerHTML = `<div class="rpgbox" role="status"><div class="rface"><img src="art/face-${FACE[l.who] || 'guard'}.webp" alt=""></div><b class="rwho">${esc(l.who)}</b>
      <p class="rtext"><span class="rshown">${low ? esc(text) : ''}</span><span class="rhid">${low ? '' : esc(text)}</span></p>
      <div class="rbtns"><button class="btn rnext" data-act="walk" title="Hear another remark">Next <i>▼</i></button><button class="btn rclose" data-act="remarkClose" title="Put the remark away">Close ✕</button></div></div>`;
    map.appendChild(el);
    if (!low) { let i = 0; const a = el.querySelector('.rshown'), b = el.querySelector('.rhid');
      typing = setInterval(() => { i = Math.min(text.length, i + 2); a.textContent = text.slice(0, i); b.textContent = text.slice(i); if (i >= text.length) clearInterval(typing); }, 28); }
  }
  /* The guard keeps watch from the wall walk beside the gate tower, behind the smithy roof. He is pinned to a spot in the town PICTURE
     (not the screen), so he stays behind the roof line at every screen size; the roof hides his legs. Clicking him = Walk Around Town, and he speaks first. */
  /* (2026-12-23, James: "remove the guard from all of the images, he doesn't belong there". The guard no longer stands in the town picture.
     He still speaks in Walk Around Town, with his portrait in the message window.) */
  /* The Town Map: a painted view of the Ninth Kingdom from above. The guard stands at the gate; a click on him opens the message window.
     He is pinned to a spot in the PICTURE (it is 1920 x 1084 and always covers the view), so he stays at the gate at every screen size. */
  const SPOT = { x: 1139, y: 740, h: 110 };
  function placeMap() { const v = $('#townMap'), g = $('#mapGuard'), top = $('#top'); if (!v || v.hidden) return; v.style.top = (top ? top.getBoundingClientRect().bottom : 56) + 'px';
    const W = v.clientWidth, H = v.clientHeight, s = Math.max(W / 1920, H / 1084), ox = (W - 1920 * s) / 2, oy = H - 1084 * s;      // the picture is held at its bottom edge, so the gate is never cut off
    g.style.left = (ox + SPOT.x * s) + 'px'; g.style.top = (oy + SPOT.y * s) + 'px'; g.style.height = (SPOT.h * s) + 'px'; g.style.width = (SPOT.h * s * 211 / 440) + 'px'; }
  function openMap() { if (!G.cur()) return; if ($('#modalRoot .modal')) G.closeModal(); let v = $('#townMap');
    if (!v) { v = document.createElement('section'); v.id = 'townMap'; v.setAttribute('aria-label', 'Town Map');
      v.innerHTML = '<div class="tmaptitle"><b>The Ninth Kingdom</b><span>Click the guard at the gate</span></div><button class="btn tmapclose" data-act="townmapClose" title="Back to the class">Close ✕</button><button id="mapGuard" data-act="guard" title="Talk to the guard"><img src="art/npc-guard.webp" alt="The guard at the gate"><i></i></button>';
      document.body.appendChild(v); window.addEventListener('resize', placeMap); }
    v.hidden = false; placeMap(); }
  function closeMap() { close(); const v = $('#townMap'); if (v) v.hidden = true; }
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('#top [data-act]'); if (t && $('#townMap') && !$('#townMap').hidden) closeMap(); }, true);     // any top-bar button leaves the map
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#townMap') && !$('#townMap').hidden && !$('#modalRoot .modal')) closeMap(); });
  function act(a) { if (a === 'townmap') openMap(); else if (a === 'townmapClose') closeMap(); else if (a === 'walk' || a === 'guard') { if ($('#modalRoot .modal')) G.closeModal(); show(a === 'guard' ? 'Guard' : ''); } else if (a === 'remarkClose') close(); }
  /* leaving the town view (a menu, another class, ending the lesson) puts the remark away */
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-act]'); if (t && ['place', 'endSession', 'home', 'classBtn', 'switchClass', 'settings', 'teams', 'standings'].includes(t.dataset.act)) close(); }, true);
  window.TownExt = { act };
  window.__town = { LINES, eventLines, skyLines, next, openMap, closeMap, SPOT, reset: () => { used = {}; lastWho = ''; turn = 0; } };       // for testing
})();
