/* board.js: the Castle Board. Teams place castles on a 17 x 17 grid on a meadow (13 x 13 before 2026-12-23; older boards are kept, placed in the middle); five in a row wins.
   Castles are earned from right answers (Battle the Dragon gives one automatically; the teacher can also give or take one here).
   The board is saved with the class, so a game can run over several lessons.
   Values marked GUESS are first-pass numbers meant to be tuned. */
(function () {
  'use strict';
  const G = window.Game;
  const { $, esc, clamp, TEAMS } = G;
  const SIZE = 17, NEED = 5, COLS = 'ABCDEFGHIJKLMNOPQ', OLD = 13, OFF = (SIZE - OLD) / 2;
  const up = i => (Math.floor(i / OLD) + OFF) * SIZE + (i % OLD) + OFF;      // a square of the older 13 x 13 board, on the 17 x 17 board
  const WIN_XP = 5;                                   // GUESS: XP for every hero on the winning team
  let sel = -1, armed = false;

  function fresh() { return { cells: new Array(SIZE * SIZE).fill(-1), pieces: [0, 0, 0, 0], moves: [], winner: -1, line: [], wins: [0, 0, 0, 0] }; }
  /* Makes a saved board safe to use. */
  function normalize(b) {
    const out = fresh();
    if (!b || typeof b !== 'object') return out;
    const n = (v, lo, hi) => { v = Math.round(Number(v)); return Number.isFinite(v) ? clamp(v, lo, hi) : lo; };
    const ok = v => (v === 0 || v === 1 || v === 2 || v === 3 ? v : -1), old = Array.isArray(b.cells) && b.cells.length === OLD * OLD;
    if (Array.isArray(b.cells) && b.cells.length === SIZE * SIZE) out.cells = b.cells.map(ok);
    else if (old) b.cells.forEach((v, i) => { out.cells[up(i)] = ok(v); });          // a board saved before the meadow: same game, in the middle
    for (let i = 0; i < 4; i++) { out.pieces[i] = n(b.pieces && b.pieces[i], 0, 99); out.wins[i] = n(b.wins && b.wins[i], 0, 999); }
    if (Array.isArray(b.moves)) out.moves = b.moves.map(v => (old ? up(n(v, 0, OLD * OLD - 1)) : n(v, 0, SIZE * SIZE - 1))).filter(i => out.cells[i] >= 0).slice(-SIZE * SIZE);
    const w = findWin(out.cells);
    if (w) { out.winner = w.team; out.line = w.line; }
    return out;
  }
  const seen = new WeakSet();
  function boardOf(c) { if (!c.board || !seen.has(c.board)) { c.board = normalize(c.board); seen.add(c.board); } return c.board; }

  /* Looks for five in a row through cell i (or anywhere when i is not given). Returns { team, line } or null. */
  function findWin(cells, only) {
    const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
    const at = (x, y) => (x < 0 || y < 0 || x >= SIZE || y >= SIZE ? -2 : cells[y * SIZE + x]);
    const list = only == null ? cells.map((_, i) => i) : [only];
    for (const i of list) {
      const t = cells[i]; if (t < 0) continue;
      const x = i % SIZE, y = (i - x) / SIZE;
      for (const [dx, dy] of dirs) {
        const line = [i];
        for (let k = 1; at(x + dx * k, y + dy * k) === t; k++) line.push((y + dy * k) * SIZE + x + dx * k);
        for (let k = 1; at(x - dx * k, y - dy * k) === t; k++) line.unshift((y - dy * k) * SIZE + x - dx * k);
        if (line.length >= NEED) return { team: t, line };
      }
    }
    return null;
  }

  const PIECE = ['red', 'blue', 'green', 'purple'];
  const castle = (color, letter, t) => t >= 0 ? `<img class="cpiece" src="art/castle-${PIECE[t]}.webp" alt="">` : `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="${color}" stroke="#120f2b" stroke-width="1.4" stroke-linejoin="round" d="M3 22V8h3v2h2V5h2v2h4V5h2v5h2V8h3v14h-7v-5a2 2 0 0 0-4 0v5z"/><text x="12" y="14.2" text-anchor="middle" font-size="7.5" font-weight="700" fill="#120f2b">${letter || ''}</text></svg>`;
  const cellName = i => COLS[i % SIZE] + (Math.floor(i / SIZE) + 1);

  function open() {
    const c = G.cur(); if (!c) return;
    const b = boardOf(c), n = c.teams;
    if (n < 2) {
      G.modal(`<h2>🏯 Castle Board</h2><p>The Castle Board is a team game: five castles in a row wins. Make 2 to 4 teams first.</p>
        <div class="row end"><button class="btn" data-act="close">Close</button><button class="btn primary" data-act="teams">Make teams</button></div>`, 'narrow');
      return;
    }
    if (sel >= n || (sel >= 0 && b.pieces[sel] < 1)) sel = -1;
    const over = b.winner >= 0, full = !over && b.cells.every(v => v >= 0);
    const last = b.moves.length ? b.moves[b.moves.length - 1] : -1;
    let head = '<i></i>'; for (let x = 0; x < SIZE; x++) head += `<i>${COLS[x]}</i>`;
    let grid = head;
    for (let y = 0; y < SIZE; y++) {
      grid += `<i>${y + 1}</i>`;
      for (let x = 0; x < SIZE; x++) {
        const i = y * SIZE + x, t = b.cells[i];
        grid += t >= 0
          ? `<span class="bc full ${b.line.includes(i) ? 'win' : ''} ${i === last ? 'last' : ''}" style="--tc:${TEAMS[t].color}" title="${cellName(i)} · ${TEAMS[t].name}">${castle(TEAMS[t].color, '', t)}</span>`
          : `<button class="bc" data-act="bdCell" data-i="${i}" title="${cellName(i)}" ${over ? 'disabled' : ''}></button>`;
      }
    }
    let side = '';
    for (let t = 0; t < n; t++) {
      const placed = b.cells.reduce((a, v) => a + (v === t ? 1 : 0), 0);
      side += `<div class="bteam ${sel === t ? 'on' : ''} ${b.winner === t ? 'won' : ''}" data-act="bdTeam" data-t="${t}" style="--tc:${TEAMS[t].color}">
        <div class="bt-name">${TEAMS[t].name} team ${b.wins[t] ? `<small>🏆 ${b.wins[t]}</small>` : ''}</div>
        <div class="bt-hand">${castle(TEAMS[t].color, '', t)}<b data-hand="${t}">× ${b.pieces[t]}</b><small>to place · ${placed} on the board</small></div>
        <div class="row tight"><button class="btn sm" data-act="bdGive" data-t="${t}" data-n="1" title="Right answer: give one castle">+1 castle</button>
          <button class="btn sm" data-act="bdGive" data-t="${t}" data-n="-1" ${b.pieces[t] < 1 ? 'disabled' : ''} title="Take one castle back">−1</button></div>
      </div>`;
    }
    const tip = over ? `<div class="bwin" style="--tc:${TEAMS[b.winner].color}">🏆 ${TEAMS[b.winner].name} team wins!<small>Five in a row. Every hero on the team gains ${WIN_XP * 10} gold.</small>${G.sparkles(G.lowFx() ? 6 : 14)}</div>`
      : full ? '<div class="bwin" style="--tc:#b3acd8">The board is full. It is a draw.</div>'
      : sel >= 0 ? `<p class="btip"><b style="color:${TEAMS[sel].color}">${TEAMS[sel].name} team</b>: click an empty square to build a castle.</p>`
      : '<p class="btip">Give a castle for each right answer. Then click a team and click a square. Five in a row wins.</p>';
    G.modal(`<div class="cboard">
      <div class="bgrid ${sel >= 0 && !over ? 'aim' : ''}" style="--tc:${sel >= 0 ? TEAMS[sel].color : '#fff'}">${grid}</div>
      <div class="bside"><h2>🏯 Castle Board</h2>${tip}${side}
        <div class="row wrap bbtns"><button class="btn" data-act="bdUndo" ${!b.moves.length || over ? 'disabled' : ''}>Undo last castle</button>
          <button class="btn ${over || full ? 'primary' : ''}" data-act="bdNew">${armed ? 'Click again to clear the board' : 'New board'}</button>
          <button class="btn" data-act="quiz" title="Ask from an imported question set">📋 Ask a question</button><button class="btn" data-act="close">Close</button></div>
        <p class="dim bnote">The board is saved with the class. Right answers in Battle the Dragon also give one castle.</p>
      </div></div>`, 'arena');
  }

  function place(c, i) {
    const b = boardOf(c);
    if (b.winner >= 0) return;
    if (sel < 0) return G.toast('Click a team first.');
    if (b.pieces[sel] < 1) return G.toast(TEAMS[sel].name + ' team has no castle to place. Give one for a right answer.');
    if (!(i >= 0 && i < SIZE * SIZE) || b.cells[i] >= 0) return;
    b.cells[i] = sel; b.pieces[sel]--; b.moves.push(i);
    const w = findWin(b.cells, i);
    if (w) {
      b.winner = w.team; b.line = w.line; b.wins[w.team]++;
      c.heroes.forEach(h => { if (G.teamOf(c, h) === w.team) G.addXp(h, WIN_XP); });
      G.render();
    }
  }

  /* Called by Battle the Dragon: a team that answered right earns one castle. */
  function earn(teamIndex) {
    const c = G.cur(); if (!c || c.teams < 2 || !(teamIndex >= 0 && teamIndex < c.teams)) return;
    const b = boardOf(c); b.pieces[teamIndex] = clamp(b.pieces[teamIndex] + 1, 0, 99);
  }

  function act(a, t) {
    const c = G.cur(); if (!c) return;
    if (a !== 'bdNew') armed = false;
    switch (a) {
      case 'board': sel = -1; open(); break;
      case 'bdTeam': { const k = Number(t.dataset.t); sel = sel === k ? -1 : k; if (sel >= 0 && boardOf(c).pieces[sel] < 1) { G.toast(TEAMS[sel].name + ' team has no castle to place yet.'); sel = -1; } open(); break; }
      case 'bdGive': { const b = boardOf(c), k = Number(t.dataset.t); if (k >= 0 && k < c.teams) { b.pieces[k] = clamp(b.pieces[k] + (t.dataset.n === '-1' ? -1 : 1), 0, 99); if (t.dataset.n !== '-1' && b.winner < 0) sel = k; G.save(); open(); } break; }
      case 'bdCell': place(c, Number(t.dataset.i)); G.save(); open(); break;
      case 'bdUndo': { const b = boardOf(c); if (b.winner < 0 && b.moves.length) { const i = b.moves.pop(), k = b.cells[i]; b.cells[i] = -1; if (k >= 0) b.pieces[k] = clamp(b.pieces[k] + 1, 0, 99); G.save(); } open(); break; }
      case 'bdNew': { const b = boardOf(c), busy = b.winner < 0 && b.cells.some(v => v >= 0) && !b.cells.every(v => v >= 0);
        if (busy && !armed) { armed = true; open(); break; }
        armed = false; const keep = fresh(); keep.pieces = b.pieces.slice(); keep.wins = b.wins.slice(); c.board = keep; seen.add(keep); sel = -1; G.save(); open(); break; }
    }
  }

  window.BoardExt = { act, earn, normalize, fresh };
  window.__board = { findWin, SIZE, board: () => (G.cur() ? boardOf(G.cur()) : null), sel: () => sel };       // for testing
})();
