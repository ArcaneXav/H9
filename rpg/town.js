/* town.js: town life. On the Town Map the guard at the gate says one short remark per click.
   A remark is only words on the screen: it never moves the clock, the scene or the season, and it saves nothing.
   Lines marked james:true are the teacher's own sample lines, kept word for word. The others are drafts for his review. */
(function () {
  'use strict';
  const G = window.Game, $ = G.$, esc = G.esc;
  /* 2026-12-23 James: only the guard speaks. Lines j1 to j5 are the teacher's own words, kept word for word. The others are drafts for his review. */
  const G_ = 'Guard';
  const LINES = [
    { id: 'j1', james: true, text: 'I once saw Emperor James stop a dragon with one raised eyebrow. I’ve been practising ever since.' },
    { id: 'j2', james: true, text: 'The court says his personality type begins with C and U. He’s definitely a T. And an E. Wait… C-U-T-E?' },
    { id: 'j3', james: true, text: 'I had I, S and E for his type. The Emperor added a W at the front. W-I-S-E. Of course he did.' },
    { id: 'j4', james: true, text: 'This is only the Ninth Kingdom. They say another one stretches straight up into the clouds.' },
    { id: 'j5', james: true, text: 'They say he was a knight before he became a magician. That explains how he slices the bread from across the room.' },
    // compliments about Emperor James
    { id: 'c1', text: 'The Emperor stayed at the inn once. He left before dawn, and the dishes were already washed. By magic, I assume.' },
    { id: 'c2', text: 'I asked the Emperor how to become wise. He said: come to class.' },
    { id: 'c3', text: 'Emperor James remembers every guard’s name. All nine kingdoms of us. I checked.' },
    { id: 'c4', text: 'The Emperor never raises his voice. He raises one eyebrow, and the whole court sits up straight.' },
    { id: 'c5', text: 'They say the Emperor’s handwriting is so neat that the scribes frame his shopping lists.' },
    { id: 'c6', text: 'Emperor James passed this gate at sunrise. He said good morning first. An emperor! To me!' },
    { id: 'c7', text: 'When the Emperor explains something, even my helmet understands it.' },
    // the fantasy world
    { id: 'w1', text: 'Nine kingdoms, and I still get the gate with the draught.' },
    { id: 'w2', text: 'The fountain changes with the seasons. The gossip around it never does.' },
    { id: 'w3', text: 'Warriors who train before breakfast get the warm rolls at the bakery. That is not a rule. That is just timing.' },
    { id: 'w4', text: 'The bard is writing a song about this class. It has many verses, and the dragon is nervous in all of them.' },
    { id: 'w5', text: 'A slime tried to walk in yesterday. I asked for its papers. It had none. It is still thinking about it.' },
    { id: 'w6', text: 'The smith says a sword is only as sharp as the one who trains with it. Then he charged me for the advice.' },
    { id: 'w7', text: 'Dragons to the north, a dungeon to the east, and a castle board in the meadow. Quiet town, they told me.' },
    { id: 'w8', text: 'The Wheel of Destiny chose me for night duty three times in a row. I do not trust that wheel.' }
  ].map(l => Object.assign({ who: G_ }, l));
  /* DRAFT lines that follow the season and weather on screen (sky.js). One for each weather, one for each season. */
  const SKY_LINES = {
    sunny: 'Not a cloud up there. My helmet is hot enough to fry an egg, and I have considered it.', normal: 'A few clouds, a little sun. Perfect guarding weather. I may even enjoy it.',
    cloudy: 'Grey from wall to wall. Good weather for guarding, poor weather for naps.', dust: 'The air is thick with dust today. Keep your visor down, and the windows shut.',
    lrain: 'Only a light rain. The inn says the soup does not know the difference, and neither does my armour.', hrain: 'Rain like this and the dragons stay home. So should we, but duty is duty.',
    lsnow: 'First flakes on my spear tip. I am told that is poetic. My fingers disagree.', hsnow: 'Snow up to the gate hinges. Nobody gets in, and frankly nobody is trying.',
    Spring: 'Spring in the Ninth Kingdom. Blossom in my helmet again. Every single year.', Summer: 'Summer heat. I have moved my post into the shade of the gate. Purely for security reasons.',
    Autumn: 'Fall is here. The baker puts chestnuts in everything now. Everything. I am not complaining.', Winter: 'Winter is the best season for training. Standing still at this gate is the hard part.'
  };
  function skyLines() { const k = window.Sky && window.Sky.cur; return k ? [k.wx, k.season].filter(x => SKY_LINES[x]).map(x => ({ id: 'sky-' + x, who: G_, text: SKY_LINES[x], sky: x })) : []; }
  /* Lines made from how this class really stands: scores, roles, levels, victories. Only kind things are said in public. */
  const jobOf = h => { const k = G.clsOf && G.clsOf(h); return (k && k.name) || 'warrior'; };
  const an = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
  function eventLines(c) {
    const out = [], hs = c.heroes, add = (id, text) => out.push({ id, who: G_, text });
    const ranked = hs.filter(h => h.score >= 1).sort((a, b) => b.score - a.score), top = ranked[0], second = ranked[1];
    if (top && top.score >= 3) add('e-top-' + top.id + '-' + top.score, `Word at the gate: ${top.name} the ${jobOf(top)} leads today with ${top.score} points. I saluted. Twice.`);
    if (top && second && second.score >= 3 && top.score - second.score <= 2 && second.id !== top.id) add('e-close-' + second.id + '-' + second.score, `${second.name} is right behind ${top.name}, ${second.score} to ${top.score}. I have put my lunch on a close finish.`);
    const sum = hs.reduce((n, h) => n + Math.max(0, h.score), 0);
    if (sum >= 10) add('e-sum-' + sum, `This class has earned ${sum} points today, all together. The Emperor will hear of it. From me, loudly.`);
    const jobs = {}; hs.forEach(h => { const j = jobOf(h); jobs[j] = (jobs[j] || 0) + 1; });
    const jl = Object.keys(jobs).sort((a, b) => jobs[b] - jobs[a]);
    if (hs.length >= 2 && jl.length >= 2) add('e-jobs-' + jl.slice(0, 2).join('-') + jobs[jl[0]], `I counted your party from the wall: ${jobs[jl[0]]} ${jl[0]}${jobs[jl[0]] > 1 ? 's' : ''} and ${jobs[jl[1]]} ${jl[1]}${jobs[jl[1]] > 1 ? 's' : ''} among you. A dragon would think twice.`);
    if (top) { const rare = jl.filter(j => jobs[j] === 1), h = rare.length && hs.find(x => jobOf(x) === rare[0]); if (h) add('e-only-' + h.id + '-' + rare[0], `${h.name} is the only ${rare[0]} in the party. Look after ${h.name}. Every party needs ${an(rare[0])}.`); }
    hs.filter(h => h.hurt).slice(0, 2).forEach(h => add('e-hurt-' + h.id, `Tell ${h.name} to rest well. The inn keeps a bed warm for our injured warriors.`));
    Object.keys(c.trophies || {}).filter(k => c.trophies[k] > 0).slice(0, 2).forEach(k => { const d = (G.DRAGONS || []).find(x => x.key === k); if (d) add('e-dragon-' + k, `This class has beaten the ${d.name}. I saw the smoke from the gate.`); });
    const high = hs.filter(h => h.level >= 3).sort((a, b) => b.level - a.level)[0];
    if (high) add('e-level-' + high.id + '-' + high.level, `${high.name} has reached level ${high.level}. I remember when ${high.name} could not lift the gate bar.`);
    const comp = hs.filter(h => h.compliments > 0).sort((a, b) => b.compliments - a.compliments)[0];
    if (comp) add('e-comp-' + comp.id, `${comp.name} earned a compliment at court. From the Emperor himself. I have never been so proud of someone else’s day.`);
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
  const FACE = { 'Guard': 'guard' };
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
    g.style.left = (ox + SPOT.x * s) + 'px'; g.style.top = (oy + SPOT.y * s) + 'px'; g.style.height = (SPOT.h * s) + 'px'; g.style.width = (SPOT.h * s * 211 / 440) + 'px'; pins(v, s, ox, oy); placeWorld(); }
  /* Places on a map are gold name plates pinned to a spot in the PICTURE, like the guard. A click does what the old menu line did. */
  const TOWN_PINS = [['innRest', '🛏 Inn', 452, 330, 'Everyone rests: heals all injuries'], ['roster', '🏛 Guild', 1010, 215, 'Roster, guests and jobs'], ['shop', '🛒 Shop', 1420, 330, 'Buy and sell simple equipment with gold'], ['place', '🌍 World Map', 1640, 290, 'Leave town: dragon, dungeon, arena', 'map']];
  const WORLD_PINS = [['place', '🏘 The Ninth Kingdom', 1010, 400, 'Town: guild, inn, shop and the guard at the gate', 'town'], ['raid', '🐉 Dragon’s Lair', 1540, 180, 'Battle the Dragon: a trivia fight for teams'], ['dungeon', '🏰 Old Dungeon', 480, 640, 'A five-room run for the end of class'],
    ['wheel', '🎡 Wheel of Destiny', 570, 215, 'Picks names for teams or turns. Never changes points'], ['timer', '⏳ Imperial Timer', 1140, 215, 'A countdown for the class. Never changes points or game time'], ['place', '⚔ Arena', 1445, 660, 'Team games: Castle Board and Question Board', 'arena']];
  const pinHTML = list => list.map(p => `<button class="mpin" data-act="${p[0]}"${p[5] ? ` data-k="${p[5]}"` : ''} data-x="${p[2]}" data-y="${p[3]}" title="${p[4]}">${p[1]}</button>`).join('');
  function pins(v, s, ox, oy) { v.querySelectorAll('.mpin').forEach(b => { b.style.left = (ox + Number(b.dataset.x) * s) + 'px'; b.style.top = Math.max(64, oy + Number(b.dataset.y) * s) + 'px'; }); }
  function placeWorld() { const v = $('#worldMap'), top = $('#top'); if (!v || v.hidden) return; v.style.top = (top ? top.getBoundingClientRect().bottom : 56) + 'px';
    const W = v.clientWidth, H = v.clientHeight, s = Math.max(W / 1920, H / 1084); pins(v, s, (W - 1920 * s) / 2, (H - 1084 * s) / 2); }
  function openWorld() { if (!G.cur()) return; if ($('#modalRoot .modal')) G.closeModal(); closeMap(); let v = $('#worldMap');
    if (!v) { v = document.createElement('section'); v.id = 'worldMap'; v.className = 'mapview'; v.setAttribute('aria-label', 'World Map');
      v.innerHTML = '<div class="tmaptitle"><b>World Map</b><span>Click a place to go there</span></div><button class="btn tmapclose" data-act="worldmapClose" title="Back to the class">Close ✕</button>' + pinHTML(WORLD_PINS);
      document.body.appendChild(v); window.addEventListener('resize', placeWorld); }
    v.hidden = false; placeWorld(); }
  function closeWorld() { const v = $('#worldMap'); if (v) v.hidden = true; }
  function openMap() { if (!G.cur()) return; if ($('#modalRoot .modal')) G.closeModal(); closeWorld(); let v = $('#townMap');
    if (!v) { v = document.createElement('section'); v.id = 'townMap'; v.setAttribute('aria-label', 'Town Map');
      v.innerHTML = '<div class="tmaptitle"><b>The Ninth Kingdom</b><span>Click a place, or the guard at the gate</span></div><button class="btn tmapclose" data-act="townmapClose" title="Back to the class">Close ✕</button><button id="mapGuard" data-act="guard" title="Talk to the guard"><img src="art/npc-guard.webp" alt="The guard at the gate"><i></i></button>' + pinHTML(TOWN_PINS);
      document.body.appendChild(v); window.addEventListener('resize', placeMap); }
    v.hidden = false; placeMap(); }
  function closeMap() { close(); const v = $('#townMap'); if (v) v.hidden = true; }
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('#top [data-act]'); if (t && $('#townMap') && !$('#townMap').hidden) closeMap(); if (t) closeWorld(); }, true);     // any top-bar button leaves the maps
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#townMap') && !$('#townMap').hidden && !$('#modalRoot .modal')) closeMap(); else if (e.key === 'Escape' && $('#worldMap') && !$('#worldMap').hidden && !$('#modalRoot .modal')) closeWorld(); }, true);     // capture: asked before the game closes a window, so Escape closes the window first and the map only on the next press
  function act(a) { if (a === 'townmap') openMap(); else if (a === 'townmapClose') closeMap(); else if (a === 'worldmap') openWorld(); else if (a === 'worldmapClose') closeWorld(); else if (a === 'walk' || a === 'guard') { if ($('#modalRoot .modal')) G.closeModal(); show(a === 'guard' ? 'Guard' : ''); } else if (a === 'remarkClose') close(); }
  /* leaving the town view (a menu, another class, ending the lesson) puts the remark away */
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-act]'); if (t && ['place', 'endSession', 'home', 'classBtn', 'switchClass', 'settings', 'teams', 'standings'].includes(t.dataset.act)) close(); }, true);
  window.TownExt = { act, openMap, openWorld };
  window.__town = { LINES, eventLines, skyLines, next, openMap, closeMap, openWorld, closeWorld, TOWN_PINS, WORLD_PINS, SPOT, reset: () => { used = {}; lastWho = ''; turn = 0; } };       // for testing
})();
