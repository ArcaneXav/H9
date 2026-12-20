/* quiz.js: question sets. Import a Jeopardy-style game (for example from the Print page of jeopardylabs.com),
   keep it with the class, and ask from a question board. Battle the Dragon can pick its question from the same board.
   Nothing here goes online: the teacher pastes text or chooses a saved file. */
(function () {
  'use strict';
  const G = window.Game;
  const { $, esc, clamp, TEAMS } = G;
  const MAX_SETS = 8, MAX_CATS = 12, MAX_CLUES = 12;
  let S = { view: 'home', set: 0, cat: 0, clue: 0, showA: false, right: [], preview: null, name: '', armed: -1, raw: '' };

  /* ---------- reading pasted text ---------- */
  /* Every tag starts a new piece of text, except plain text styling. */
  const INLINE = new Set(['B', 'I', 'EM', 'STRONG', 'U', 'SUB', 'SUP', 'FONT', 'SMALL', 'BIG', 'S', 'MARK', 'CODE']);
  function htmlToText(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('script, style, noscript, template, svg, head').forEach(n => n.remove());
    let out = '';
    (function walk(n) {
      for (const k of n.childNodes) {
        if (k.nodeType === 3) out += k.nodeValue.replace(/\s+/g, ' ');
        else if (k.nodeType === 1) { const b = !INLINE.has(k.tagName); if (b) out += '\n'; walk(k); if (b) out += '\n'; }
      }
    })(doc.body || doc);
    return out;
  }
  /* JeopardyLabs pages (print, play and the downloaded file) mark every square the same way:
     .grid-cell[data-col] holding the points, .answer (the clue shown to players) and .question (the response). */
  function fromJeopardyLabs(doc) {
    const txt = el => { if (!el) return ''; const k = el.cloneNode(true); k.querySelectorAll('br').forEach(b => b.replaceWith(' ')); return clip(k.textContent, 600); };
    const names = Array.from(doc.querySelectorAll('.cat-cell, [role=columnheader]')).map(txt).filter(Boolean);
    const cells = Array.from(doc.querySelectorAll('.grid-cell')).filter(el => el.querySelector('.answer, .question'));
    if (!cells.length) return null;
    const n = names.length || 1, cats = [];
    cells.forEach((el, i) => {
      const dc = el.getAttribute('data-col'), col = dc !== null && /^\d+$/.test(dc) ? Number(dc) : i % n;
      const q = txt(el.querySelector('.answer')), a = txt(el.querySelector('.question'));
      const v = numOf(txt(el.querySelector('.points, .cell-inner[data-category]')).replace(/[$,]/g, '')) || Array.from(el.querySelectorAll('.cell-inner')).map(k => numOf(txt(k))).find(Boolean) || 0;
      if (col >= MAX_CATS || (!q && !a)) return;
      while (cats.length <= col) cats.push({ name: names[cats.length] || 'Category ' + (cats.length + 1), clues: [] });
      cats[col].clues.push({ v, q: q || a, a: q ? clip(a, 300) : '' });
    });
    const t = doc.querySelector('title');
    return { title: t ? clip(t.textContent, 60).replace(/\s*Jeopardy Template$/i, '') : '', cats };
  }
  const NOISE = /^(show:?|questions?|responses?|answers?|clues?|print|edit|download|share|embed|menu|play|continue|close|team \d+|jeopardylabs.*|press f11.*|[-–—|•·]+)$/i;
  const numOf = s => { const m = /^\$?\s?(\d{1,5})(\s?(points?|pts))?$/i.exec(s); return m ? Number(m[1]) : null; };
  const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

  /* Returns { title, cats: [{ name, clues: [{ v, q, a }] }], warn: [] }. */
  function parse(text) {
    text = String(text || '');
    const warn = [];
    if (/<\s*(html|body|table|div|td|p|span|h1|h2|meta)\b/i.test(text)) {
      const jl = fromJeopardyLabs(new DOMParser().parseFromString(text, 'text/html'));
      if (jl && jl.cats.some(c => c.clues.length)) return finish(jl.title, jl.cats, warn);
      text = htmlToText(text);
    }
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    /* 1. One question per line: Category | 100 | Question | Answer (bars or tabs, as copied from a spreadsheet). */
    const rows = lines.map(l => l.split(l.includes('\t') ? '\t' : '|').map(f => f.trim()));
    const good = rows.filter(r => r.length >= 3 && numOf(r[0]) === null && numOf(r[1]) !== null && r[2]);
    if (good.length && good.length >= lines.length * 0.6) {
      const cats = [];
      for (const r of good) {
        let cat = cats.find(c => c.name.toLowerCase() === r[0].toLowerCase());
        if (!cat) { cat = { name: clip(r[0], 60), clues: [] }; cats.push(cat); }
        cat.clues.push({ v: numOf(r[1]), q: clip(r[2], 600), a: clip(r.slice(3).join(' '), 300) });
      }
      if (good.length < lines.length) warn.push((lines.length - good.length) + ' line(s) were skipped because they did not look like "Category | points | question | answer".');
      return finish('', cats, warn);
    }
    /* 2. A copied board: category names, then for every square its points, the clue and (maybe) the response. */
    const tok = text.split(/[\t\r\n]+/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const first = tok.findIndex(t => numOf(t) !== null);
    if (first < 0) return finish('', [], ['No point values (100, 200, ...) were found, so the squares could not be told apart.']);
    const head = tok.slice(0, first).filter(t => !NOISE.test(t));
    const base = numOf(tok[first]), cells = [];
    let n = 0, rowVal = base, inRow = 0, cur = null;
    for (let i = first; i < tok.length; i++) {
      const v = numOf(tok[i]);
      let marker = false;
      if (v !== null && base > 0 && v % base === 0) {
        if (!n) { if (v === base) marker = true; else if (v > base && cells.length) { n = cells.length; marker = true; } }   // first row still open
        else marker = (v === rowVal && inRow < n) || (v > rowVal && inRow >= n);
      }
      if (marker) {
        if (v !== rowVal) { rowVal = v; inRow = 0; }
        cur = { v, parts: [] }; cells.push(cur); inRow++;
      } else if (cur && !NOISE.test(tok[i])) cur.parts.push(tok[i]);
    }
    const filled = cells.filter(c => c.parts.length);
    if (filled.length < cells.length) warn.push((cells.length - filled.length) + ' empty square(s) were left out.');
    if (!n) n = head.length && cells.length % head.length === 0 ? head.length : 0;
    let cats;
    if (n > 0 && n <= MAX_CATS) {
      const names = head.slice(-n), title = head.length > n ? head[head.length - n - 1] : '';
      cats = []; for (let k = 0; k < n; k++) cats.push({ name: clip(names[k] || 'Category ' + (k + 1), 60), clues: [] });
      if (names.length < n) warn.push('Some category names were not found. Check the names below.');
      else if (head.length > n + 1) warn.push('The category names may be mixed up (a name on two lines counts twice in plain text). Check and fix the names below.');
      if (cells.length % n) warn.push('The squares do not divide evenly into ' + n + ' categories. Check the board below.');
      cells.forEach((c, i) => { if (c.parts.length) cats[i % n].clues.push({ v: c.v, q: clip(c.parts[0], 600), a: clip(c.parts.slice(1).join(' '), 300) }); });
      return finish(title, cats, warn);
    }
    warn.push('The categories could not be told apart, so all questions are in one list.');
    cats = [{ name: 'Questions', clues: filled.map(c => ({ v: c.v, q: clip(c.parts[0], 600), a: clip(c.parts.slice(1).join(' '), 300) })) }];
    return finish(head[0] || '', cats, warn);
  }
  function finish(title, cats, warn) {
    cats = cats.filter(c => c.clues.length).slice(0, MAX_CATS);
    cats.forEach(c => { if (c.clues.length > MAX_CLUES) { c.clues = c.clues.slice(0, MAX_CLUES); warn.push('"' + c.name + '" was cut to ' + MAX_CLUES + ' questions.'); } });
    return { title: clip(title, 40), cats, warn };
  }

  /* ---------- saved sets ---------- */
  const seen = new WeakSet();
  function cleanSet(s) {
    if (!s || typeof s !== 'object' || !Array.isArray(s.cats)) return null;
    const cats = s.cats.slice(0, MAX_CATS).map(c => ({
      name: clip(c && c.name, 60) || 'Category',
      clues: (c && Array.isArray(c.clues) ? c.clues : []).slice(0, MAX_CLUES).filter(q => q && typeof q === 'object' && clip(q.q, 600))
        .map(q => ({ v: clamp(Math.round(Number(q.v)) || 0, 0, 99999), q: clip(q.q, 600), a: clip(q.a, 300), used: !!q.used }))
    })).filter(c => c.clues.length);
    if (!cats.length) return null;
    const score = [0, 1, 2, 3].map(i => clamp(Math.round(Number(s.score && s.score[i])) || 0, -999999, 999999));
    return { name: clip(s.name, 40) || 'Question set', cats, score };
  }
  function setsOf(c) {
    if (!Array.isArray(c.qsets) || !seen.has(c.qsets)) { c.qsets = (Array.isArray(c.qsets) ? c.qsets : []).map(cleanSet).filter(Boolean).slice(0, MAX_SETS); seen.add(c.qsets); }
    return c.qsets;
  }
  const count = s => s.cats.reduce((a, c) => a + c.clues.length, 0);
  const usedCount = s => s.cats.reduce((a, c) => a + c.clues.filter(q => q.used).length, 0);

  /* The grid of one set. act = the data-act each square gets. */
  function gridHTML(s, si, act) {
    const rows = Math.max(...s.cats.map(c => c.clues.length));
    let h = `<div class="qgrid" style="--n:${s.cats.length}">` + s.cats.map(c => `<div class="qcat">${esc(c.name)}</div>`).join('');
    for (let r = 0; r < rows; r++) for (let ci = 0; ci < s.cats.length; ci++) {
      const q = s.cats[ci].clues[r];
      h += q ? `<button class="qcell ${q.used ? 'used' : ''}" data-act="${act}" data-s="${si}" data-c="${ci}" data-q="${r}">${q.v || '?'}</button>` : '<span class="qcell none"></span>';
    }
    return h + '</div>';
  }
  /* For Battle the Dragon: the board inside the fight screen. */
  function pickerHTML(si) {
    const c = G.cur(), sets = c ? setsOf(c) : [];
    if (!sets.length) return '<p>No question sets yet. Close the fight and open Questions to import one.</p>';
    si = clamp(si || 0, 0, sets.length - 1);
    return `<div class="row wrap">${sets.map((s, i) => `<button class="btn sm ${i === si ? 'on' : ''}" data-act="raidPickSet" data-s="${i}">${esc(s.name)}</button>`).join('')}</div>${gridHTML(sets[si], si, 'raidPickCell')}`;
  }
  function clueAt(si, ci, qi) { const c = G.cur(), s = c && setsOf(c)[si]; return s && s.cats[ci] ? s.cats[ci].clues[qi] || null : null; }
  function markUsed(si, ci, qi) { const q = clueAt(si, ci, qi); if (q) { q.used = true; G.save(); } }

  /* ---------- screens ---------- */
  function draw() {
    const c = G.cur(); if (!c) return;
    const sets = setsOf(c);
    if (S.view === 'board' || S.view === 'clue') { if (!sets[S.set]) S.view = 'home'; }
    if (S.view === 'home') {
      const list = sets.map((s, i) => `<div class="lrow"><b class="grow">${esc(s.name)}</b><span class="dim">${s.cats.length} categories · ${count(s)} questions · ${usedCount(s)} asked</span>
          <button class="btn sm primary" data-act="qzOpen" data-s="${i}">Open</button>
          <button class="btn sm" data-act="qzFresh" data-s="${i}" title="Mark every question as not asked and set team scores to 0">Start again</button>
          <button class="btn sm danger" data-act="qzDel" data-s="${i}">${S.armed === i ? 'Click again to delete' : 'Delete'}</button></div>`).join('');
      G.modal(`<h2>📋 Questions · ${esc(c.code)}</h2>
        ${sets.length ? `<div class="list">${list}</div>` : '<p>No question sets yet. Import a Jeopardy game to get a board of questions for this class.</p>'}
        <div class="row end"><button class="btn" data-act="close">Close</button>
          <button class="btn ${sets.length ? '' : 'primary'}" data-act="qzImport" ${sets.length >= MAX_SETS ? 'disabled' : ''}>Import a Jeopardy game</button></div>
        <p class="dim">Sets are saved with this class. Battle the Dragon can take its question from a set.</p>`, 'wide');
    } else if (S.view === 'import') {
      const p = S.preview;
      const prev = !p ? '' : !p.cats.length ? `<p class="warn">No questions were found. ${esc(p.warn.join(' '))}</p>` : `
        <div class="qprev"><div class="row wrap"><span class="dim">Name of this set</span><input id="qzName" class="in grow" maxlength="40" value="${esc(S.name)}">
          <b class="gold" id="qzSum">${p.cats.length} categories · ${p.cats.reduce((a, k) => a + k.clues.length, 0)} questions · ${p.cats.reduce((a, k) => a + k.clues.filter(q => q.a).length, 0)} with answers</b></div>
          ${p.warn.length ? `<p class="warn">${p.warn.map(esc).join('<br>')}</p>` : ''}
          <div class="qptable"><table><tr><th>Points</th>${p.cats.map((k, i) => `<th><input class="in qcn" data-i="${i}" maxlength="60" value="${esc(k.name)}" title="Category name (you can change it)"></th>`).join('')}</tr>
          ${Array.from({ length: Math.max(...p.cats.map(k => k.clues.length)) }, (_, r) => `<tr><td>${p.cats.map(k => k.clues[r] ? k.clues[r].v : '').find(v => v !== '') || ''}</td>${p.cats.map(k => { const q = k.clues[r]; return `<td>${q ? esc(q.q) + (q.a ? `<small>${esc(q.a)}</small>` : '') : ''}</td>`; }).join('')}</tr>`).join('')}</table></div></div>`;
      G.modal(`<h2>Import a Jeopardy game</h2>
        ${p && p.cats.length ? '' : `<ol class="qsteps"><li>Open your game on jeopardylabs.com. In the menu at the bottom of the game choose <b>Print</b>. A page with every question opens (its address is jeopardylabs.com/print/your-game).</li>
          <li>Press <b>Ctrl+A</b> then <b>Ctrl+C</b> to copy the whole page.</li><li>Click the box below, press <b>Ctrl+V</b>, then <b>Read it</b>.</li></ol>
        <textarea id="qzPaste" class="in area" rows="7" placeholder="Paste the copied page here.&#10;&#10;You can also type your own, one question per line:&#10;Category | 100 | Question | Answer"></textarea>
        <div class="row wrap"><label class="btn sm">Or choose a saved file (the game's Download file, .html or .txt)<input id="qzFile" type="file" accept=".html,.htm,.txt,.csv,.tsv,text/html,text/plain" hidden></label><span class="dim">Tip: import before class. The check on the next screen shows every question and answer.</span></div>`}
        ${prev}
        <div class="row end"><button class="btn" data-act="qzHome">Back</button>
          ${p && p.cats.length ? '<button class="btn" data-act="qzImport">Paste again</button><button class="btn primary" data-act="qzSave">Save this set</button>' : '<button class="btn primary" data-act="qzRead">Read it</button>'}</div>`, 'wide');
      const ta = $('#qzPaste'), f = $('#qzFile'), nm = $('#qzName');
      if (ta) { ta.value = S.raw; ta.addEventListener('input', () => { S.raw = ta.value; }); }
      if (nm) nm.addEventListener('input', () => { S.name = nm.value; });
      document.querySelectorAll('.qcn').forEach(el => el.addEventListener('input', () => { const k = S.preview && S.preview.cats[Number(el.dataset.i)]; if (k) k.name = el.value; }));
      /* A copy from a web page also carries the page's own markup, which tells the squares apart exactly. Use it when it is there. */
      if (ta) ta.addEventListener('paste', e => { const h = e.clipboardData && e.clipboardData.getData('text/html'); if (!h) return;
        const r = parse(h); if (r.cats.length) { e.preventDefault(); S.raw = h; S.preview = r; if (!S.name) S.name = r.title || 'Jeopardy ' + (setsOf(G.cur()).length + 1); draw(); } });
      if (f) f.addEventListener('change', () => { const file = f.files && f.files[0]; if (!file) return; if (file.size > 3e6) return G.toast('That file is too big.');
        const r = new FileReader(); r.onload = () => { S.raw = String(r.result || ''); if (!S.name) S.name = file.name.replace(/\.[a-z]+$/i, '').slice(0, 40); read(); }; r.onerror = () => G.toast('The file could not be read.'); r.readAsText(file); });
    } else if (S.view === 'board') {
      const s = sets[S.set], n = c.teams;
      G.modal(`<div class="qboard"><div class="row qbh"><h2>📋 ${esc(s.name)}</h2><span class="grow"></span>
          ${n > 1 ? TEAMS.slice(0, n).map((t, i) => `<span class="qscore" style="--tc:${t.color}">${t.name} <b data-qs="${i}">${s.score[i]}</b></span>`).join('') : ''}
          <button class="btn" data-act="qzHome">All sets</button><button class="btn" data-act="close">Close</button></div>
        ${gridHTML(s, S.set, 'qzCell')}</div>`, 'arena');
    } else if (S.view === 'clue') {
      const s = sets[S.set], k = s.cats[S.cat], q = k && k.clues[S.clue], n = c.teams;
      if (!q) { S.view = 'board'; return draw(); }
      const len = q.q.length, size = len < 60 ? 54 : len < 140 ? 42 : len < 300 ? 32 : 25;
      G.modal(`<div class="qclue"><div class="row qbh"><span class="qtag">${esc(k.name)} · ${q.v || '?'}</span><span class="grow"></span><button class="btn" data-act="qzBack">Back to the board</button></div>
        <div class="qbig" style="font-size:${size}px">${esc(q.q)}</div>
        ${S.showA ? `<div class="qans">Answer: <b>${esc(q.a || '(no answer was imported)')}</b></div>` : ''}
        <div class="row wrap center">${!S.showA && q.a ? '<button class="btn big" data-act="qzShowA">Show the answer</button>' : ''}
          ${n > 1 ? '<span class="dim">Who was right?</span>' + TEAMS.slice(0, n).map((t, i) => `<button class="btn big qright ${S.right[i] ? 'on' : ''}" style="--tc:${t.color}" data-act="qzRight" data-t="${i}">${S.right[i] ? '✓ ' : ''}${t.name}</button>`).join('') : ''}
          <button class="btn primary big" data-act="qzDone" title="Marks this square as asked and goes back to the board">Done, back to the board</button></div>
        ${n > 1 ? `<p class="dim center">Each team that was right gets ${q.v || 0} points and one castle for the Castle Board.</p>` : ''}</div>`, 'arena');
    }
  }
  function read() {
    S.preview = parse(S.raw);
    if (S.preview.cats.length && !S.name) S.name = S.preview.title || 'Jeopardy ' + (setsOf(G.cur()).length + 1);
    draw();
  }

  function act(a, t) {
    const c = G.cur(); if (!c) return;
    const sets = setsOf(c), si = Number(t.dataset.s);
    if (a !== 'qzDel') S.armed = -1;
    switch (a) {
      case 'quiz': S.view = sets.length === 1 ? 'board' : 'home'; S.set = 0; draw(); break;
      case 'qzHome': S.view = 'home'; S.preview = null; draw(); break;
      case 'qzImport': S.view = 'import'; S.preview = null; S.raw = ''; S.name = ''; draw(); break;
      case 'qzRead': if (!S.raw.trim()) { G.toast('Paste the copied page first.'); break; } read(); break;
      case 'qzSave': { const s = S.preview && cleanSet({ name: S.name, cats: S.preview.cats }); if (!s) break; if (sets.length >= MAX_SETS) { G.toast('This class already has ' + MAX_SETS + ' sets. Delete one first.'); break; }
        sets.push(s); G.save(); S.set = sets.length - 1; S.view = 'board'; S.preview = null; S.raw = ''; draw(); G.toast('Saved "' + s.name + '" with ' + count(s) + ' questions.'); break; }
      case 'qzOpen': if (sets[si]) { S.set = si; S.view = 'board'; draw(); } break;
      case 'qzFresh': if (sets[si]) { sets[si].cats.forEach(k => k.clues.forEach(q => { q.used = false; })); sets[si].score = [0, 0, 0, 0]; G.save(); draw(); } break;
      case 'qzDel': if (sets[si]) { if (S.armed === si) { sets.splice(si, 1); S.armed = -1; G.save(); } else S.armed = si; draw(); } break;
      case 'qzCell': if (clueAt(si, Number(t.dataset.c), Number(t.dataset.q))) { S.set = si; S.cat = Number(t.dataset.c); S.clue = Number(t.dataset.q); S.showA = false; S.right = []; S.view = 'clue'; draw(); } break;
      case 'qzShowA': S.showA = true; draw(); break;
      case 'qzRight': { const k = Number(t.dataset.t); S.right[k] = !S.right[k]; draw(); break; }
      case 'qzBack': S.view = 'board'; draw(); break;
      case 'qzDone': { const s = sets[S.set], q = clueAt(S.set, S.cat, S.clue); if (!q) break; q.used = true;
        if (c.teams > 1) for (let i = 0; i < c.teams; i++) if (S.right[i]) { s.score[i] += q.v || 0; if (window.BoardExt) window.BoardExt.earn(i); }
        G.save(); S.view = 'board'; draw(); break; }
    }
  }

  window.QuizExt = { act, pickerHTML, clueAt, markUsed, hasSets: () => { const c = G.cur(); return !!c && setsOf(c).length > 0; } };
  window.__quiz = { parse, sets: () => (G.cur() ? setsOf(G.cur()) : []), state: () => S };       // for testing
})();
