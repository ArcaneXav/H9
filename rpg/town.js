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
  function next(c) {
    if (lastCode !== c.code) { used = {}; lastWho = ''; lastCode = c.code; turn = 0; }
    const ev = eventLines(c).filter(l => !used[l.id]), base = LINES.filter(l => !used[l.id]);
    if (!ev.length && !base.length) { used = {}; return next(c); }
    turn++;
    let pool = (turn % 2 === 0 && ev.length) || !base.length ? ev : base;
    const other = pool.filter(l => l.who !== lastWho); if (other.length) pool = other;
    const l = pool[Math.floor(Math.random() * pool.length)]; used[l.id] = true; lastWho = l.who; return l;
  }
  function close() { const el = $('#remark'); if (el) el.remove(); }
  function show() {
    const c = G.cur(); if (!c) return; close(); const l = next(c);
    const el = document.createElement('div'); el.id = 'remark'; el.dataset.line = l.id; el.dataset.who = l.who;
    el.innerHTML = `<div class="rbubble" role="status"><b class="rwho">${esc(l.who)}</b><p class="rtext">“${esc(l.text)}”</p>
      <div class="row end"><button class="btn" data-act="walk">Hear another</button><button class="btn primary" data-act="remarkClose">Close</button></div></div>`;
    ($('#stage') || document.body).appendChild(el);
  }
  function act(a) { if (a === 'walk') { if ($('#modalRoot .modal')) G.closeModal(); show(); } else if (a === 'remarkClose') close(); }
  /* leaving the town view (a menu, another class, ending the lesson) puts the remark away */
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-act]'); if (t && ['place', 'endSession', 'home', 'classBtn', 'switchClass', 'settings', 'teams', 'standings'].includes(t.dataset.act)) close(); }, true);
  window.TownExt = { act };
  window.__town = { LINES, eventLines, next, reset: () => { used = {}; lastWho = ''; turn = 0; } };       // for testing
})();
