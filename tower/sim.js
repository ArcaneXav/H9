/* Highrise Homeroom: tower drawing and the "play a day" simulation (canvas, original art). */
(function () {
  'use strict';
  const RW = 150, RH = 72, LW = 84, SLOTS = 8, LX = RW * 4, TW = RW * SLOTS + LW, GROUND = 46, ROOF = 120, CARS = 3;
  const TYPES = {
    cafe: { name: 'Cafe', wall: '#f6e3c5', acc: '#b5651d', win: [[6, 11]], stay: [3, 6] },
    restaurant: { name: 'Restaurant', wall: '#f9d8d3', acc: '#c0392b', win: [[11, 14], [18, 21.5]], stay: [5, 8] },
    shop: { name: 'Shop', wall: '#d6eef8', acc: '#2e86c1', win: [[10, 19]], stay: [3, 5] },
    bookshop: { name: 'Bookshop', wall: '#ece0c8', acc: '#6d4c41', win: [[9, 18]], stay: [4, 7] },
    arcade: { name: 'Arcade', wall: '#2b2350', acc: '#ff4fd8', win: [[14, 22]], stay: [4, 8] },
    hotel: { name: 'Hotel room', wall: '#e6e0f5', acc: '#7d5fb5', win: [[17, 23]], stay: [30, 40] },
    cinema: { name: 'Cinema', wall: '#3a1f2b', acc: '#e74c3c', win: [[15, 22.5]], stay: [7, 10] },
    gym: { name: 'Gym', wall: '#dff3e3', acc: '#27ae60', win: [[6, 9], [17, 21]], stay: [4, 7] },
    office: { name: 'Office', wall: '#e3e8ee', acc: '#5d6d7e', win: [[7.5, 10]], stay: [22, 30] }
  };
  const LANDMARKS = {
    garden: { name: 'Sky Garden', wall: '#bfe9ff', acc: '#2e9d57', win: [[9, 20]], stay: [4, 7], lm: 1 },
    aquarium: { name: 'Aquarium', wall: '#0e3a66', acc: '#35c4e8', win: [[10, 20]], stay: [4, 7], lm: 1 },
    observatory: { name: 'Observatory', wall: '#1c1846', acc: '#b9a4ff', win: [[17, 23.5]], stay: [4, 7], lm: 1 }
  };
  const ALL = Object.assign({}, TYPES, LANDMARKS);
  /* Money rules. GUESS: every number here. cost, pay per visitor, upkeep per day, noise (1 noisy, -1 needs quiet), busy factor for spring / summer / autumn / winter */
  const ECON = { cafe: [300, 2.5, 10, 0, [1.1, 0.9, 1.1, 1.3]], shop: [350, 2.5, 12, 0, [1, 1, 1.1, 1.5]], bookshop: [350, 3, 12, -1, [1, 0.8, 1.4, 1.2]], office: [450, 8, 20, -1, [1, 1, 1, 1]],
    gym: [450, 4, 25, 1, [1.4, 1.1, 0.8, 1]], restaurant: [500, 5, 30, 0, [1.1, 1, 1.3, 1.1]], arcade: [500, 5, 30, 1, [1, 1.5, 0.9, 1.1]], hotel: [600, 14, 40, -1, [1.1, 1.5, 0.9, 0.8]], cinema: [700, 7, 50, 1, [0.9, 1.3, 1, 1.3]],
    garden: [0, 4, 0, 0, [1.5, 1.3, 1, 0.5]], aquarium: [0, 4, 0, 0, [1, 1.4, 1, 1.1]], observatory: [0, 4, 0, 0, [1, 1.1, 1.2, 1.4]] };
  for (const k in ECON) { const e = ECON[k]; Object.assign(ALL[k], { cost: e[0], price: e[1], upkeep: e[2], noise: e[3], seas: e[4] }); }
  const UPG = { cafe: { minor: ['New menu', 'Better coffee beans'], major: ['Bigger counter and seating', 'Designer interior'] }, restaurant: { minor: ['New menu', 'Dessert cart'], major: ['New chef and dining room', 'Grand dining room'] },
    shop: { minor: ['Window display', 'Sale signs'], major: ['More shelves', 'Flagship store'] }, bookshop: { minor: ['New arrivals table', 'Reading corner'], major: ['More bookcases', 'Grand library look'] },
    arcade: { minor: ['New game', 'Prize counter'], major: ['More machines', 'Neon mega arcade'] }, hotel: { minor: ['Fresh linen', 'Room service'], major: ['Deluxe room', 'Luxury suite'] },
    cinema: { minor: ['Popcorn stand', 'New film'], major: ['Colour screen', 'Premium seats'] }, gym: { minor: ['New weights', 'Juice bar'], major: ['More machines', 'Full fitness club'] }, office: { minor: ['Coffee machine', 'Faster computers'], major: ['More desks', 'Head office'] } };
  const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
  /* Cooking styles for a restaurant, chosen at the New chef upgrade (James 2026-12-20). GUESS: names, colours, best season and the +20% */
  const STYLES = { italian: { name: 'Italian', sign: 'Trattoria', acc: '#2e8b57', menu: 'Pasta and risotto', best: 2 }, fine: { name: 'Fine dining', sign: 'Fine Dining', acc: '#4a235a', menu: 'Tasting menu', best: 3 },
    burger: { name: 'Burger', sign: 'Burger Bar', acc: '#d35400', menu: 'Burgers and shakes', best: 1 }, pizza: { name: 'Pizza', sign: 'Pizzeria', acc: '#b03a2e', menu: 'Wood-fired pizza', best: 0 }, seafood: { name: 'Seafood', sign: 'Seafood Grill', acc: '#1f7a9c', menu: 'Catch of the day', best: 1 } };
  const econ = { SAL: 100, SEASONS, UPG, STYLES,
    minorCost: () => 100,                                            // one point of salary (James: a single point can buy a minor update)
    majorCost: r => Math.round(ALL[r.type].cost * (r.level === 1 ? 0.8 : 1.2) / 10) * 10,
    priceOf: r => Math.round(ALL[r.type].price * [0, 1, 1.3, 1.7][r.level] * (1 + 0.08 * (r.minors || 0)) * 10) / 10,
    upkeepOf: r => Math.round(ALL[r.type].upkeep * [0, 1, 1.5, 2.2][r.level]),
    /* how strongly a room pulls visitors: level, minor updates, season and where it sits */
    appeal(r, season, rooms) {
      const T = ALL[r.type], notes = []; let m = [0, 1, 1.5, 2.1][r.level] * (1 + 0.1 * (r.minors || 0));
      const add = (k, txt) => { m *= k; notes.push((k >= 1 ? '+' : '−') + Math.round(Math.abs(k - 1) * 100) + '% ' + txt); };
      if (T.seas[season] !== 1) add(T.seas[season], SEASONS[season].toLowerCase() + ' season');
      const St = r.type === 'restaurant' && STYLES[r.style]; if (St && St.best === season) add(1.2, St.name.toLowerCase() + ' food in ' + SEASONS[season].toLowerCase());
      const rk = 0.76 + 0.4 * (r.rep === undefined ? 60 : r.rep) / 100; if (Math.abs(rk - 1) > 0.02) add(rk, 'reputation');
      for (const n of rooms) {
        if (n === r) continue;
        const side = n.floor === r.floor && Math.abs(n.slot - r.slot) === 1 && (n.slot < 4) === (r.slot < 4), vert = n.slot === r.slot && Math.abs(n.floor - r.floor) === 1;
        if (!side && !vert) continue; const N = ALL[n.type];
        if (T.noise < 0 && N.noise > 0) add(0.75, 'noisy neighbour (' + N.name + ')');
        if ((r.type === 'cafe' || r.type === 'restaurant') && side && (n.type === 'office' || n.type === 'hotel')) add(1.15, 'customers next door (' + N.name + ')');
      }
      if ((r.type === 'shop' || r.type === 'cafe') && r.floor <= 2) add(1.2, 'near the street');
      if ((r.type === 'hotel' || r.type === 'restaurant' || T.lm) && r.floor > 3) add(1 + Math.min(0.3, (r.floor - 3) * 0.06), 'high floor view');
      return { m, notes };
    },
    /* what surrounds a room, for customer thoughts */
    meta(r, rooms) {
      const T = ALL[r.type], M = { noisy: null, view: (r.type === 'hotel' || r.type === 'restaurant' || !!T.lm) && r.floor > 3, street: (r.type === 'shop' || r.type === 'cafe') && r.floor <= 2 };
      if (T.noise < 0) for (const n of rooms) {
        const side = n.floor === r.floor && Math.abs(n.slot - r.slot) === 1 && (n.slot < 4) === (r.slot < 4), vert = n.slot === r.slot && Math.abs(n.floor - r.floor) === 1;
        if ((side || vert) && ALL[n.type].noise > 0) M.noisy = ALL[n.type].name;
      }
      return M;
    },
    phrase(tag, r, M, season) {
      const U = UPG[r.type], sn = SEASONS[season].toLowerCase(), nm = ALL[r.type].name.toLowerCase();
      switch (tag) {
        case 'noise': return 'Too noisy next to the ' + (M.noisy || 'neighbours').toLowerCase() + '.';
        case 'crowd': return 'So crowded, I could hardly get in.';
        case 'lift': return 'The lift took forever to get here.';
        case 'seasonUp': return 'Just the thing for ' + sn + '.';
        case 'seasonDown': return 'Not really a ' + sn + ' kind of place.';
        case 'view': return 'What a view from up here!';
        case 'street': return 'Handy, right by the street.';
        case 'major': return U ? 'The ' + U.major[r.level - 2].toLowerCase() + ' is impressive.' : 'This place looks fantastic.';
        case 'minor': return U ? 'The ' + U.minor[(r.minors || 1) - 1].toLowerCase() + ' is a nice touch.' : 'Nice little extras here.';
        case 'plain': return 'A bit plain. This ' + nm + ' could use an update.';
        case 'vip': return 'First-class. I will tell everyone.';
        default: return 'A nice ' + nm + '. I will come back.';
      }
    } };
  const FIRST = ['Ada', 'Ben', 'Cara', 'Dev', 'Elle', 'Finn', 'Gia', 'Hugo', 'Iris', 'Jude', 'Kai', 'Lena', 'Milo', 'Nora', 'Omar', 'Pia', 'Quinn', 'Rosa', 'Sam', 'Tess', 'Uma', 'Vik', 'Wren', 'Xavi', 'Yara', 'Zane', 'Amir', 'Bea', 'Cole', 'Dana', 'Eli', 'Faye', 'Gus', 'Hana', 'Ivan', 'Joy', 'Kofi', 'Lia', 'Max', 'Nell', 'Otis', 'Paz', 'Ravi', 'Suki', 'Theo', 'Vera'];
  const LAST = ['Abbot', 'Brook', 'Castle', 'Dale', 'Ember', 'Frost', 'Grove', 'Hale', 'Ivory', 'Jett', 'Kestrel', 'Lark', 'Marsh', 'North', 'Oakes', 'Pike', 'Quill', 'Reed', 'Stone', 'Thorn', 'Vale', 'Wilde', 'York', 'Ashby', 'Birch', 'Crane', 'Dunn', 'Ellis', 'Fenn', 'Gray'];
  const KIND = { office: ['Office worker', 1], hotel: ['Hotel guest', 4], shop: ['Shopper', 2], bookshop: ['Book lover', 2], arcade: ['Gamer', 3], cinema: ['Film fan', 0], gym: ['Gym member', 3], cafe: ['Coffee lover', 0], restaurant: ['Diner', 0], garden: ['Tourist', 3], aquarium: ['Tourist', 3], observatory: ['Stargazer', 3] };
  const COLORS = ['#ff6b6b', '#4dabf7', '#51cf66', '#ffd43b', '#b197fc', '#ff922b', '#22d3c5', '#f783ac', '#a9e34b', '#748ffc', '#e599f7', '#ffa8a8', '#63e6be'];
  const SKIN = ['#f6d3b3', '#e8b88f', '#c99367', '#9a6a45', '#fbe0c8'];
  const CLOTH = ['#e74c3c', '#3498db', '#2ecc71', '#f1c40f', '#9b59b6', '#e67e22', '#1abc9c', '#ecf0f1', '#34495e', '#fd79a8'];
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const slotX = s => s < 4 ? s * RW : LX + LW + (s - 4) * RW;
  const FONT = "'Fredoka','Segoe UI',sans-serif";

  let cv, ctx, layer, lctx, W = 0, H = 0, dpr = 1, scale = 1, scroll = 0, maxScroll = 0, ox = 0, gy = 0;
  let cls = null, selId = null, day = null, lowFx = false, flashId = null, flashT = 0, onChange = null, placing = false, pStyle = 1, insp = null;   // pStyle 1 = side-view walkers, chosen by James 2026-12-20

  /* ---------- pictures (art.js): rooms, lobby and people rendered from 3D models. Without them, or with ?art=0, the old drawn art is used ---------- */
  const ART = {}, NOART = /[?&]art=0/.test(location.search);
  if (window.TOWER_ART && !NOART) for (const k in window.TOWER_ART) { const im = new Image(); im.onload = () => { ART[k] = im; clearTimeout(ART._t); ART._t = setTimeout(() => { redraw(); window.dispatchEvent(new Event('towerart')); }, 30); }; im.src = window.TOWER_ART[k]; }
  const K = (oldCol, newCol) => ART.lobby ? newCol : oldCol;
  const PCOL = { 'Office worker': 0, 'Hotel guest': 1, 'Shopper': 2, 'Book lover': 2, 'Gamer': 3 }, PCW = 75, PCH = 110, PS = 0.47;
  /* ---------- helpers ---------- */
  function R(c, x, y, w, h, col, r) {
    c.fillStyle = col;
    if (!r) { c.fillRect(x, y, w, h); return; }
    c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.fill();
  }
  function C(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill(); }
  function star(c, x, y, r, col) {
    c.fillStyle = col; c.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    c.closePath(); c.fill();
  }
  const student = id => cls && cls.students.find(s => s.id === id);
  function bestRoom(sid) {
    let b = null;
    for (const r of cls.rooms) if (r.owner === sid && !LANDMARKS[r.type] && (!b || r.level > b.level)) b = r;
    return b;
  }
  function topFloor() { let m = 1; if (cls) for (const r of cls.rooms) m = Math.max(m, r.floor); return m; }
  function placeTop() { let m = 0; if (cls) for (const r of cls.rooms) m = Math.max(m, r.floor); return m + 1; }
  function nextSlot() {
    const used = {}; for (const r of cls.rooms) used[r.floor + ':' + r.slot] = 1;
    for (let f = 1; ; f++) for (let s = 0; s < SLOTS; s++) if (!used[f + ':' + s]) return { floor: f, slot: s };
  }

  /* ---------- room art (drawn in a RW x RH box, origin top left) ---------- */
  function table(c, x, y, col) { R(c, x - 9, y - 10, 18, 3, col, 1); R(c, x - 1, y - 8, 2, 8, '#6b4a2f'); R(c, x - 14, y - 6, 4, 6, '#8d6e63'); R(c, x + 10, y - 6, 4, 6, '#8d6e63'); }
  function shelf(c, x, y, w, rows, cols) {
    R(c, x, y, w, rows * 10 + 2, '#8d6e63', 1);
    for (let i = 0; i < rows; i++) for (let j = 0; j < Math.floor((w - 4) / 6); j++) R(c, x + 3 + j * 6, y + 2 + i * 10, 4, 7, cols[(i * 3 + j * 5 + j * j) % cols.length]);
  }
  function plant(c, x, y) { R(c, x - 4, y - 7, 8, 7, '#b5651d', 1); C(c, x, y - 12, 6, '#2e9d57'); C(c, x - 4, y - 9, 4, '#3cb371'); C(c, x + 4, y - 9, 4, '#3cb371'); }
  function drawRoom(c, type, level, o) {
    const T = ALL[type] || TYPES.shop, fy = RH - 8;              // fy = floor line
    const pic = ART[type + '-' + (T.lm ? 1 : level)];
    if (pic) c.drawImage(pic, 0, 0, RW, RH - 4);
    else { R(c, 0, 0, RW, RH, '#3b3f5c');
    R(c, 3, 4, RW - 6, RH - 10, T.wall);
    R(c, 3, fy, RW - 6, 4, 'rgba(0,0,0,.18)'); }
    const L2 = level >= 2, L3 = level >= 3;
    switch (pic ? '' : type) {
      case 'cafe':
        R(c, 8, fy - 16, 38, 16, '#8d5524', 2); R(c, 8, fy - 18, 38, 3, '#d7a86e'); R(c, 14, fy - 30, 10, 12, '#555', 2); C(c, 19, fy - 24, 2, '#e74c3c'); R(c, 30, fy - 24, 5, 6, '#fff');
        table(c, 72, fy, '#d7a86e'); if (L2) { table(c, 108, fy, '#d7a86e'); R(c, 50, 20, 22, 14, '#4e342e', 2); R(c, 53, 23, 16, 2, '#fff'); R(c, 53, 27, 12, 2, '#fff'); }
        if (L3) { plant(c, 136, fy); R(c, 96, 18, 30, 3, '#b5651d'); C(c, 102, 15, 3, '#fff'); C(c, 111, 15, 3, '#ffd35a'); C(c, 120, 15, 3, '#fff'); }
        break;
      case 'restaurant':
        table(c, 30, fy, '#fff'); table(c, 76, fy, '#fff'); C(c, 30, fy - 13, 2, '#ffd35a'); C(c, 76, fy - 13, 2, '#ffd35a');
        if (L2) { table(c, 122, fy, '#fff'); C(c, 122, fy - 13, 2, '#ffd35a'); R(c, 60, 4, 2, 10, '#b8860b'); R(c, 50, 14, 22, 4, '#ffd35a', 2); }
        if (L3) { R(c, 96, 18, 34, 20, '#7b241c', 2); R(c, 99, 21, 28, 14, '#f5cba7'); plant(c, 142, fy); R(c, 3, fy - 3, RW - 6, 3, '#a93226'); }
        break;
      case 'shop':
        shelf(c, 8, 22, 40, 2, ['#e74c3c', '#f1c40f', '#2ecc71', '#3498db']); R(c, 110, fy - 14, 30, 14, '#2e86c1', 2); R(c, 118, fy - 22, 12, 8, '#333', 1); R(c, 120, fy - 20, 8, 4, '#7fdbff');
        if (L2) { shelf(c, 54, 22, 40, 2, ['#9b59b6', '#e67e22', '#1abc9c', '#fd79a8']); R(c, 60, fy - 12, 4, 12, '#999'); R(c, 54, fy - 22, 16, 10, '#e74c3c', 2); }
        if (L3) { R(c, 76, fy - 20, 3, 20, '#999'); R(c, 70, fy - 30, 15, 12, '#f1c40f', 3); R(c, 90, fy - 9, 14, 9, '#f8c471', 1); R(c, 100, 20, 36, 6, '#2e86c1', 2); }
        break;
      case 'bookshop':
        shelf(c, 8, 20, 46, L2 ? 4 : 3, ['#c0392b', '#2980b9', '#27ae60', '#f39c12', '#8e44ad', '#ecf0f1']);
        R(c, 112, fy - 16, 22, 16, '#a0522d', 4); R(c, 110, fy - 22, 6, 22, '#8b4513', 2); R(c, 132, fy - 30, 2, 30, '#555'); C(c, 133, fy - 32, 5, '#ffe9a8');
        if (L2) shelf(c, 60, 20, 40, 4, ['#16a085', '#d35400', '#2c3e50', '#f1c40f', '#e84393']);
        if (L3) { R(c, 66, fy - 8, 30, 8, '#6d4c41', 1); R(c, 70, fy - 12, 8, 4, '#c0392b'); R(c, 82, fy - 11, 8, 3, '#2980b9'); plant(c, 144, fy); }
        break;
      case 'arcade': {
        const cols = ['#ff4fd8', '#35c4e8', '#ffe14d', '#7bff8a'], n = L3 ? 5 : L2 ? 4 : 3;
        for (let i = 0; i < n; i++) { const x = 10 + i * 27; R(c, x, fy - 30, 18, 30, '#151033', 2); R(c, x + 2, fy - 27, 14, 10, cols[i % 4], 1); R(c, x + 3, fy - 14, 12, 3, '#555'); C(c, x + 6, fy - 15, 1.6, '#e74c3c'); }
        R(c, 8, 18, RW - 16, 2, '#ff4fd8'); if (L2) R(c, 8, 22, RW - 16, 1, '#35c4e8');
        if (L3) { star(c, 132, 26, 6, '#ffe14d'); star(c, 20, 28, 4, '#7bff8a'); }
        break;
      }
      case 'hotel':
        R(c, 12, fy - 10, 46, 10, '#7d5fb5', 2); R(c, 12, fy - 14, 46, 5, '#fff', 2); R(c, 10, fy - 24, 5, 24, '#5b3f8c', 2); R(c, 16, fy - 18, 12, 5, '#f3e9ff', 2);
        R(c, 96, 20, 30, 24, '#9fd3ff', 2); R(c, 110, 20, 2, 24, '#fff'); R(c, 92, 18, 8, 28, '#b79be0'); R(c, 122, 18, 8, 28, '#b79be0');
        if (L2) { R(c, 64, fy - 10, 10, 10, '#8d6e63', 1); R(c, 68, fy - 20, 2, 10, '#555'); C(c, 69, fy - 22, 5, '#ffe9a8'); }
        if (L3) { R(c, 134, fy - 20, 10, 20, '#8d6e63', 1); R(c, 34, 20, 20, 14, '#d4af37', 1); R(c, 36, 22, 16, 10, '#6fa8dc'); plant(c, 84, fy); }
        break;
      case 'cinema':
        R(c, 30, 18, 90, 22, '#111', 2); R(c, 33, 20, 84, 18, L2 ? '#9fd3ff' : '#dfe6e9'); if (L2) { C(c, 60, 30, 5, '#ffd35a'); R(c, 80, 26, 24, 10, '#2e9d57'); }
        for (let i = 0; i < (L3 ? 9 : 7); i++) R(c, 12 + i * (L3 ? 15 : 19), fy - 9, 11, 9, '#c0392b', 3);
        R(c, 8, 16, 4, RH - 30, '#7b1f2b'); R(c, RW - 12, 16, 4, RH - 30, '#7b1f2b'); if (L3) { R(c, 126, fy - 20, 12, 12, '#fff', 1); R(c, 126, fy - 20, 12, 3, '#e74c3c'); }
        break;
      case 'gym':
        R(c, 10, fy - 6, 30, 6, '#333', 2); R(c, 34, fy - 22, 3, 18, '#777'); R(c, 28, fy - 24, 12, 4, '#27ae60', 1);
        R(c, 60, fy - 20, 2, 20, '#777'); R(c, 84, fy - 20, 2, 20, '#777'); R(c, 54, fy - 22, 38, 3, '#555'); C(c, 54, fy - 20, 5, '#222'); C(c, 92, fy - 20, 5, '#222');
        if (L2) { C(c, 112, fy - 7, 7, '#e74c3c'); R(c, 124, fy - 14, 18, 3, '#555'); R(c, 124, fy - 8, 18, 3, '#555'); C(c, 128, fy - 12, 3, '#222'); C(c, 138, fy - 6, 3, '#222'); }
        if (L3) { R(c, 100, 18, 40, 20, '#bfe9ff', 1); R(c, 46, fy - 3, 60, 3, '#27ae60'); }
        break;
      case 'office':
        for (let i = 0; i < (L3 ? 4 : L2 ? 3 : 2); i++) { const x = 10 + i * 34; R(c, x, fy - 12, 26, 3, '#a1887f'); R(c, x + 2, fy - 9, 2, 9, '#6d4c41'); R(c, x + 22, fy - 9, 2, 9, '#6d4c41'); R(c, x + 7, fy - 23, 13, 9, '#263238', 1); R(c, x + 8, fy - 22, 11, 7, '#7fdbff'); R(c, x + 12, fy - 14, 3, 2, '#263238'); }
        if (L2) { R(c, 118, 18, 22, 14, '#fff', 1); R(c, 121, 21, 10, 2, '#e74c3c'); R(c, 121, 25, 15, 2, '#3498db'); }
        if (L3) plant(c, 143, fy);
        break;
      case 'garden':
        R(c, 3, fy - 4, RW - 6, 4, '#2e9d57');
        for (const x of [22, 60, 128]) { R(c, x - 2, fy - 22, 4, 18, '#6d4c41'); C(c, x, fy - 28, 11, '#2e9d57'); C(c, x - 7, fy - 22, 7, '#3cb371'); C(c, x + 7, fy - 22, 7, '#3cb371'); }
        R(c, 84, fy - 10, 24, 6, '#90a4ae', 2); R(c, 94, fy - 20, 4, 10, '#b0bec5'); C(c, 96, fy - 22, 4, '#7fdbff'); C(c, 42, fy - 8, 3, '#ff6b9d'); C(c, 112, fy - 8, 3, '#ffd35a'); C(c, 140, fy - 8, 3, '#ff6b9d');
        break;
      case 'aquarium':
        R(c, 10, 18, RW - 20, 36, '#1565c0', 4); R(c, 12, 20, RW - 24, 32, '#1e88e5', 3);
        for (const f of [[30, 30, '#ffb347'], [70, 42, '#ff6b9d'], [104, 28, '#ffe14d'], [124, 44, '#7bff8a'], [52, 46, '#fff']]) { C(c, f[0], f[1], 4, f[2]); c.beginPath(); c.moveTo(f[0] - 4, f[1]); c.lineTo(f[0] - 9, f[1] - 4); c.lineTo(f[0] - 9, f[1] + 4); c.fill(); }
        R(c, 20, 44, 3, 8, '#2e9d57'); R(c, 90, 42, 3, 10, '#2e9d57'); C(c, 40, 24, 1.5, '#cfefff'); C(c, 112, 36, 1.5, '#cfefff');
        break;
      case 'observatory':
        for (const s of [[20, 18], [44, 26], [120, 16], [136, 30], [96, 22], [70, 14]]) C(c, s[0], s[1], 1.3, '#fff');
        c.fillStyle = '#b0bec5'; c.beginPath(); c.arc(60, fy, 26, Math.PI, 0); c.fill(); R(c, 56, fy - 26, 8, 14, '#1c1846');
        c.save(); c.translate(104, fy - 14); c.rotate(-0.6); R(c, -4, -22, 8, 26, '#eceff1', 2); R(c, -5, -26, 10, 5, '#b9a4ff', 1); c.restore(); R(c, 102, fy - 12, 3, 12, '#78909c'); C(c, 132, 22, 6, '#ffe9a8');
        break;
    }
    const mn = (o && o.minors) || 0;                                // minor updates show as bunting, then an award and flowers
    if (mn >= 1) for (let i = 0; i < 8; i++) { c.fillStyle = ['#ff6b6b', '#ffd35a', '#4dabf7'][i % 3]; c.beginPath(); c.moveTo(8 + i * 12, 20); c.lineTo(18 + i * 12, 20); c.lineTo(13 + i * 12, 27); c.fill(); }
    if (mn >= 2) { R(c, RW - 34, 21, 18, 13, '#fff', 2); star(c, RW - 25, 27.5, 5, '#ff6b6b'); C(c, 8, fy - 3, 3, '#ff6b9d'); C(c, 14, fy - 3, 3, '#ffd35a'); R(c, 5, fy - 1, 12, 1.5, '#2e9d57'); }
    /* sign and owner tag */
    const gold = o && o.gold, St = o && STYLES[o.style], name = St ? St.sign : T.name + (T.lm ? ' ★' : '');
    c.font = '600 13px ' + FONT; c.textBaseline = 'middle';
    const sw = c.measureText(name).width + 10;
    if (pic) {                                                     // quiet dark plate with a colour strip, so the room picture stays visible
      c.font = '600 11.5px ' + FONT; const w2 = c.measureText(name).width + 13, acc = St ? St.acc : T.acc;
      R(c, 3, 3, w2, 14, 'rgba(16,20,32,.86)', 3); R(c, 3, 3, 4, 14, o && o.neon ? '#7dffb0' : acc, 1.5); c.fillStyle = o && o.neon ? '#7dffb0' : '#fff'; c.fillText(name, 10.5, 10.5);
      if (!T.lm) { R(c, RW - 7 - level * 10, 3, level * 10 + 4, 14, 'rgba(16,20,32,.7)', 3); for (let i = 0; i < level; i++) star(c, RW - 10 - i * 10, 10, 4.4, '#ffd35a'); }
    } else {
    R(c, 5, 5, sw, 16, o && o.neon ? '#111' : St ? St.acc : T.acc, 3);
    c.fillStyle = o && o.neon ? '#7dffb0' : '#fff'; c.fillText(name, 10, 13.5);
    if (o && o.neon) { c.strokeStyle = '#7dffb0'; c.lineWidth = 1; c.strokeRect(5.5, 5.5, sw - 1, 15); }
    if (!T.lm) for (let i = 0; i < level; i++) star(c, RW - 12 - i * 12, 12, 5.5, '#ffd35a'); }
    if (o && o.owner && pic) {
      c.font = '600 11.5px ' + FONT; const nw = Math.min(80, c.measureText(o.owner).width + 9);
      R(c, RW - nw - 3, RH - 18, nw, 13, o.color || '#fff', 3); c.fillStyle = '#111'; c.save(); c.beginPath(); c.rect(RW - nw - 3, RH - 18, nw, 13); c.clip(); c.fillText(o.owner, RW - nw + 1.5, RH - 11); c.restore();
    } else if (o && o.owner) {
      c.font = '600 14px ' + FONT; const nw = Math.min(96, c.measureText(o.owner).width + 10);
      R(c, RW - nw - 4, RH - 23, nw, 16, o.color || '#fff', 4); c.fillStyle = '#111'; c.save(); c.beginPath(); c.rect(RW - nw - 4, RH - 23, nw, 16); c.clip(); c.fillText(o.owner, RW - nw + 1, RH - 14.5); c.restore();
    }
    if (o && o.rep !== undefined) {                                // reputation meter: heart and bar, red to green
      const v = clamp(o.rep, 0, 100), col = v >= 62 ? '#37c98b' : v >= 45 ? '#ffc93c' : '#ff5a6e';
      if (pic) { R(c, 3, RH - 18, 56, 13, 'rgba(16,20,32,.86)', 6); c.fillStyle = col; c.font = '700 11px ' + FONT; c.fillText('♥', 6, RH - 11); R(c, 18, RH - 14.5, 37, 6, '#3a4052', 3); R(c, 18, RH - 14.5, Math.max(3, 37 * v / 100), 6, col, 3); } else {
      R(c, 3, RH - 24, 78, 17, 'rgba(20,22,50,.9)', 8); c.fillStyle = col; c.font = '700 14px ' + FONT; c.fillText('♥', 7, RH - 15);
      R(c, 22, RH - 20, 54, 9, '#3a3f66', 4); R(c, 22, RH - 20, Math.max(4, 54 * v / 100), 9, col, 4); }
    }
    R(c, 0, RH - 4, RW, 4, K('#2a2d45', '#c9ced6')); if (pic) R(c, 0, RH - 1, RW, 1, '#8d939e');
    if (gold || T.lm) { c.strokeStyle = '#ffd35a'; c.lineWidth = 3; c.strokeRect(1.5, 1.5, RW - 3, RH - 7); c.strokeStyle = '#fff3b0'; c.lineWidth = 1; c.strokeRect(4, 4, RW - 8, RH - 12); }
  }
  function roomOpts(r) {
    const s = student(r.owner), b = s && s.b, best = s && bestRoom(s.id);
    return { owner: s ? s.name : '', color: s ? COLORS[s.color % COLORS.length] : '#ccc', minors: r.minors || 0, rep: r.rep, style: r.type === 'restaurant' ? r.style : undefined, neon: !!(b && b.neon > 0 && best === r), gold: !!(b && b.gold > 0 && best === r) };
  }
  function preview(type, level, o) {
    const p = document.createElement('canvas'); p.width = RW * 3; p.height = RH * 3; const c = p.getContext('2d'); c.scale(3, 3); drawRoom(c, type, level, o || {}); return p.toDataURL();
  }

  /* ---------- static tower layer ---------- */
  function layout() {
    const rect = cv.parentNode.getBoundingClientRect(); W = Math.max(200, Math.floor(rect.width)); H = Math.max(200, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, lowFx ? 1 : (window.__maxDpr || 1.5));
    for (const k of [cv, layer]) { k.width = Math.round(W * dpr); k.height = Math.round(H * dpr); }
    const worldH = (topFloor() + 2) * RH + ROOF + GROUND;
    scale = clamp(Math.min((W - 20) / (TW + 90), H / worldH), 0.55, 1.3);
    maxScroll = Math.max(0, Math.round(worldH * scale - H)); scroll = clamp(scroll, 0, maxScroll);
    ox = (W - TW * scale) / 2; gy = H - GROUND * scale + scroll;
  }
  function world(c) { c.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * gy); }
  function drawTower() {
    const c = lctx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, layer.width, layer.height); world(c);
    const top = topFloor(), roofY = -(top + 1) * RH, far = 3000;
    /* street */
    if (ART.ground) { R(c, -far, 0, far * 2, GROUND + 400, '#3c4048'); for (let x = Math.floor(-ox / scale / RW) * RW; x < (W - ox) / scale; x += RW) c.drawImage(ART.ground, x, 0, RW + 0.5, 60); } else {
    R(c, -far, 0, far * 2, GROUND + 400, '#3f4a5a'); R(c, -far, 0, far * 2, 5, '#7f8c9d');
    for (let x = -1200; x < 1900; x += 90) R(c, x, 22, 40, 3, '#cfd8dc'); }
    const sn = cls ? (cls.season || 0) % 4 : 1, leaf = [['#ff9ecb', '#ffc1dd'], ['#2e9d57', '#3cb371'], ['#e67e22', '#f0a04b'], ['#dfeaf2', '#ffffff']][sn];
    if (sn === 3) R(c, -far, 0, far * 2, 6, '#fff');
    if (ART['tree' + sn] && ART.lamp) { for (const x of [-70, -210, -350, TW + 70, TW + 210, TW + 350]) c.drawImage(ART['tree' + sn], x - 46, -106.5, 92, 115); for (const x of [-140, TW + 136]) c.drawImage(ART.lamp, x - 10, -75, 20, 80); } else {
    for (const x of [-60, -200, -340, TW + 60, TW + 200, TW + 340]) { R(c, x - 3, -46, 6, 46, '#6d4c41'); C(c, x, -58, 22, leaf[0]); C(c, x - 14, -44, 14, leaf[1]); C(c, x + 14, -44, 14, leaf[1]); }
    for (const x of [-130, TW + 126]) { R(c, x, -64, 3, 64, '#455a64'); R(c, x - 6, -68, 15, 5, '#ffe9a8', 2); } }
    /* shell */
    R(c, -10, roofY - 6, TW + 20, -roofY + 6, K('#565b82', '#d5d9de')); R(c, -10, roofY - 6, 10, -roofY + 6, K('#454a70', '#b4bac3')); R(c, TW, roofY - 6, 10, -roofY + 6, K('#454a70', '#b4bac3'));
    /* lobby */
    if (ART.lobby) { c.drawImage(ART.lobby, 0, -RH, TW, RH); c.font = '700 12px ' + FONT; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = '#ffd35a'; c.fillText(cls ? 'Class ' + cls.code + ' Tower' : 'Lobby', 140, -55); c.textAlign = 'left'; } else {
    R(c, 0, -RH, TW, RH, '#e9dcc3'); R(c, 0, -8, TW, 8, '#b08d57'); R(c, 0, -RH, TW, 6, '#b08d57');
    for (const x of [0, TW - 34]) { R(c, x, -50, 34, 50, '#8fd0f5'); R(c, x + 16, -50, 2, 50, '#fff'); }
    R(c, 96, -30, 90, 22, '#7b5a3a', 3); R(c, 96, -33, 90, 4, '#d7b98a'); plant(c, 70, -8); plant(c, TW - 70, -8); plant(c, 212, -8);
    R(c, TW - 250, -28, 60, 20, '#c0392b', 5); R(c, TW - 250, -36, 60, 10, '#e05a4b', 4); R(c, TW - 170, -28, 60, 20, '#c0392b', 5); R(c, TW - 170, -36, 60, 10, '#e05a4b', 4);
    c.font = '700 15px ' + FONT; c.textBaseline = 'middle'; c.fillStyle = '#6b4a2f'; c.fillText(cls ? 'Class ' + cls.code + ' Tower' : 'Lobby', 100, -52); }
    /* floors */
    const used = {};
    if (cls) for (const r of cls.rooms) {
      used[r.floor + ':' + r.slot] = 1;
      c.save(); c.translate(slotX(r.slot), -(r.floor + 1) * RH); drawRoom(c, r.type, r.level, roomOpts(r));
      if (selId && r.owner === selId) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.setLineDash([6, 4]); c.strokeRect(2, 2, RW - 4, RH - 8); c.setLineDash([]); }
      c.restore();
    }
    for (let f = 1; f <= top; f++) for (let s = 0; s < SLOTS; s++) if (!used[f + ':' + s]) {
      const x = slotX(s), y = -(f + 1) * RH;
      if (ART.empty) { c.drawImage(ART.empty, x, y, RW, RH - 4); R(c, x, y + RH - 4, RW, 4, '#c9ced6'); R(c, x, y + RH - 1, RW, 1, '#8d939e'); continue; }
      R(c, x, y, RW, RH, K('#3b3f5c', '#aab0b9')); R(c, x + 3, y + 4, RW - 6, RH - 10, K('#70759c', '#8f96a1')); R(c, x, y + RH - 4, RW, 4, K('#2a2d45', '#c9ced6'));
      c.strokeStyle = K('#8a8fb5', '#a4abb5'); c.lineWidth = 2; c.beginPath(); c.moveTo(x + 10, y + RH - 10); c.lineTo(x + RW - 10, y + 10); c.moveTo(x + 10, y + 10); c.lineTo(x + RW - 10, y + RH - 10); c.stroke();
    }
    /* lift shaft */
    R(c, LX, roofY, LW, -roofY, K('#1d2036', '#2b3038')); R(c, LX + 27, roofY, 2, -roofY, K('#3c4168', '#59606e')); R(c, LX + 55, roofY, 2, -roofY, K('#3c4168', '#59606e'));
    for (let f = 0; f <= top; f++) R(c, LX, -f * RH - 4, LW, 4, K('#2a2d45', '#c9ced6'));
    if (ART.lift) for (let f = 0; f <= top; f++) { c.drawImage(ART.lift, LX, -(f + 1) * RH, LW, RH - 4); R(c, LX, -f * RH - 1, LW, 1, '#8d939e'); }
    /* roof */
    if (ART.roof) { R(c, -16, roofY - 5, TW + 32, 5, '#c9ced6'); R(c, -16, roofY - 1, TW + 32, 1, '#8d939e'); c.drawImage(ART.roof, -16, roofY - 5 - 122, TW + 32, 122); } else {
    R(c, -16, roofY - 12, TW + 32, 12, K('#3d4166', '#7d838c'), 3); R(c, LX - 8, roofY - 34, LW + 16, 24, K('#565b82', '#c4c9d0'), 3); R(c, LX + LW / 2 - 2, roofY - 70, 4, 38, K('#9aa0c8', '#59606e')); C(c, LX + LW / 2, roofY - 72, 4, '#ff6b6b'); }
    if (cls) {
      let i = 0, st = 0;
      for (const s of cls.students) if (s.b && s.b.crown > 0) {
        let x = 50 + i * 92; if (x > LX - 50) x += LW + 100; const y = roofY - 12; i++;
        R(c, x - 3, y - 34, 6, 34, '#d4af37'); c.fillStyle = '#ffd35a'; c.beginPath(); c.moveTo(x - 16, y - 34); c.lineTo(x - 16, y - 54); c.lineTo(x - 8, y - 44); c.lineTo(x, y - 58); c.lineTo(x + 8, y - 44); c.lineTo(x + 16, y - 54); c.lineTo(x + 16, y - 34); c.closePath(); c.fill();
        C(c, x, y - 58, 3, '#ff6b9d'); c.font = '600 10px ' + FONT; c.textAlign = 'center'; R(c, x - 28, y - 30, 56, 12, COLORS[s.color % COLORS.length], 4); c.fillStyle = '#111'; c.fillText(s.name.slice(0, 9), x, y - 24); c.textAlign = 'left';
        st += s.b.stars || 0;
      } else if (s.b) st += s.b.stars || 0;
      for (let k = 0; k < Math.min(st, 12); k++) star(c, LX + LW / 2 + (k - (Math.min(st, 12) - 1) / 2) * 20, roofY - 92, 8, '#ffd35a');
    }
    if (cls && placing && !day) {
      c.textAlign = 'center'; c.font = '700 28px ' + FONT;
      for (let f = 1; f <= placeTop(); f++) for (let k = 0; k < SLOTS; k++) if (!used[f + ':' + k]) {
        const x = slotX(k), y = -(f + 1) * RH;
        R(c, x + 3, y + 3, RW - 6, RH - 8, f > top ? 'rgba(18,70,45,.82)' : 'rgba(46,204,113,.45)', 4);
        c.strokeStyle = '#7dffb0'; c.lineWidth = 3; c.setLineDash([8, 5]); c.strokeRect(x + 4, y + 4, RW - 8, RH - 10); c.setLineDash([]); c.fillStyle = '#eafff2'; c.fillText('+', x + RW / 2, y + RH / 2);
      }
      c.textAlign = 'left';
    }
  }

  /* ---------- sky ---------- */
  const SKY = [[5, '#1b1d4a', '#3a2e6b'], [6.5, '#ff9e7a', '#ffd9a0'], [9, '#5fb4f0', '#c9ecff'], [16, '#4aa3e8', '#bfe6ff'], [18.5, '#ff7e5f', '#feb47b'], [20, '#2b2a66', '#6a4c93'], [21.5, '#0e1030', '#232a5c'], [25, '#0e1030', '#232a5c']];
  function mix(a, b, t) { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16); const f = s => Math.round(((p >> s) & 255) + (((q >> s) & 255) - ((p >> s) & 255)) * t); return 'rgb(' + f(16) + ',' + f(8) + ',' + f(0) + ')'; }
  const starsBg = []; for (let i = 0; i < 46; i++) starsBg.push([Math.random(), Math.random() * 0.7, Math.random() * 1.2 + 0.5]);
  const clouds = [[0.1, 0.16, 1], [0.45, 0.08, 0.7], [0.72, 0.24, 1.2], [0.9, 0.12, 0.8]];
  function drawSky(hour, drift) {
    const c = ctx; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    let i = 0; while (i < SKY.length - 2 && hour >= SKY[i + 1][0]) i++;
    const a = SKY[i], b = SKY[i + 1], t = clamp((hour - a[0]) / (b[0] - a[0]), 0, 1);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, mix(a[1], b[1], t)); g.addColorStop(1, mix(a[2], b[2], t)); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const night = clamp((hour - 19) / 2, 0, 1);
    if (night > 0) { c.fillStyle = 'rgba(255,255,255,' + (night * 0.9) + ')'; for (const s of starsBg) c.fillRect(s[0] * W, s[1] * H, s[2], s[2]); }
    const sa = (hour - 6) / 13 * Math.PI;                         // sun arc 6h to 19h
    if (hour < 19.5) C(c, W * 0.5 - Math.cos(sa) * W * 0.46, H * 0.62 - Math.sin(sa) * H * 0.52, 26, '#fff3b0');
    if (hour > 19) { const ma = (hour - 19) / 9 * Math.PI; C(c, W * 0.5 - Math.cos(ma) * W * 0.46, H * 0.6 - Math.sin(ma) * H * 0.5, 20, '#eef1ff'); }
    if (ART.lobby) {
      for (const k of clouds) { const x = ((k[0] + drift * 0.02 * k[2]) % 1.2) * W - 60, y = k[1] * H, s2 = k[2] * 30; for (const [dx, dy, r] of [[0, 0, 1], [1.1, -0.25, 1.25], [2.3, 0.05, 1.05], [3.3, 0.2, 0.8], [1.6, 0.3, 1.3]]) { const g2 = c.createRadialGradient(x + dx * s2, y + dy * s2, 0, x + dx * s2, y + dy * s2, r * s2); g2.addColorStop(0, 'rgba(255,255,255,' + (0.62 - night * 0.45) + ')'); g2.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g2; c.fillRect(x + (dx - r) * s2, y + (dy - r) * s2, 2 * r * s2, 2 * r * s2); } }
      const low = mix(a[2], b[2], t), far = low.startsWith('rgb') ? low : low; world(c);
      c.globalAlpha = 0.55; c.fillStyle = far; c.fillRect(-3000, -60, 6000, 60);
      for (let pass = 0; pass < 2; pass++) { c.globalAlpha = 1; c.fillStyle = pass ? 'rgba(58,80,112,' + (0.3 + night * 0.35) + ')' : 'rgba(80,106,142,' + (0.17 + night * 0.3) + ')';
        for (let i = -14; i < 26; i++) { const r1 = Math.abs(Math.sin(i * 12.9898 + pass * 7.1) * 43758.5453) % 1, r2 = Math.abs(Math.sin(i * 78.233 + pass * 3.3) * 43758.5453) % 1, bw = 70 + r1 * 90, bh = (pass ? 90 : 170) + r2 * (pass ? 190 : 300), bx = i * 128 + pass * 61 + r2 * 40; c.fillRect(bx, -bh, bw, bh); if (r1 > 0.55) c.fillRect(bx + bw * 0.3, -bh - 16, bw * 0.4, 16); } }
      c.globalAlpha = 1; c.setTransform(dpr, 0, 0, dpr, 0, 0); return; }
    c.fillStyle = 'rgba(255,255,255,' + (0.85 - night * 0.6) + ')';
    for (const k of clouds) { const x = ((k[0] + drift * 0.02 * k[2]) % 1.2) * W - 60, y = k[1] * H, s = k[2] * 22; c.beginPath(); c.arc(x, y, s, 0, 6.3); c.arc(x + s, y - s * 0.4, s * 1.1, 0, 6.3); c.arc(x + s * 2.1, y, s * 0.9, 0, 6.3); c.fill(); }
  }

  /* ---------- people ---------- */
  const stressOf = p => (day ? clamp((p.waited || 0) / (5 * day.len / 75), 0, 1) : 0);
  function drawPersonArt(c, p, y) {
    if (p.av === undefined) p.av = Math.floor(Math.random() * 8);
    const col = p.vip ? 40 : (PCOL[p.kind] === undefined ? 4 : PCOL[p.kind]) * 8 + p.av, walk = p.state === 'walk';
    const row = walk ? [0, 1, 2, 1][Math.floor(p.ph / 1.6) % 4] : 1, bob = p.state === 'in' ? Math.sin(p.ph * 0.5) * 0.5 : 0, ride = p.state === 'ride', k = (p.vip ? 1.14 : 1) * (ride ? 0.86 : 1), fy = y - (ride ? 20.5 : 7);
    c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(p.x, fy, 8 * k, 2.2, 0, 0, 6.2832); c.fill();
    c.save(); c.translate(p.x, fy + bob); c.scale(k * (p.face || 1), k);
    c.drawImage(ART.people, col * PCW, row * PCH, PCW, PCH, -PCW * PS / 2, -(PCH - 6) * PS, PCW * PS, PCH * PS); c.restore();
    if (p.vip) { const tw = Math.sin(p.ph * 0.35); star(c, p.x, y - 62 + tw * 2, 8, '#ffd35a'); for (let i = 0; i < 3; i++) { const a = p.ph * 0.25 + i * 2.1, r = 2.2 + Math.sin(p.ph * 0.5 + i) * 1.4; star(c, p.x + Math.cos(a) * 20, y - 34 + Math.sin(a) * 22, Math.max(1, r), '#fff7c2'); } }
    else if (stressOf(p) > 0.6) { c.fillStyle = '#ff3b5c'; c.font = '700 13px ' + FONT; c.textAlign = 'center'; c.fillText('!', p.x, y - 50); c.textAlign = 'left'; }
  }
  function drawPerson(c, p, y) {
    if (ART.people) return drawPersonArt(c, p, y);
    if (pStyle || p.vip) return drawPerson2(c, p, y);
    c.save(); c.translate(p.x, y - 5); c.scale(1.3, 1.3);
    const x = 0, fy = 0, w = p.state === 'walk' ? Math.sin(p.ph) * 2.6 : 0, bob = p.state === 'in' ? Math.sin(p.ph * 0.5) * 0.6 : 0;
    c.fillStyle = '#2d3142'; c.fillRect(x - 3 + w * 0.5, fy - 7, 2.6, 7); c.fillRect(x + 0.4 - w * 0.5, fy - 7, 2.6, 7);
    R(c, x - 4.5, fy - 17 + bob, 9, 11, p.cloth, 3);
    C(c, x, fy - 21 + bob, 4.6, p.skin);
    c.fillStyle = p.hair; c.beginPath(); c.arc(x, fy - 22 + bob, 4.8, Math.PI, 0); c.fill();
    if (p.vip) { R(c, x - 5, fy - 30 + bob, 10, 5, '#111', 1); R(c, x - 7, fy - 26 + bob, 14, 2, '#111'); star(c, x, fy - 38 + Math.sin(p.ph * 0.4) * 1.5, 5, '#ffd35a'); }
    c.restore();
  }
  /* Styles 1 and 2 (samples, not live until James picks): slim side-view walkers that face the way they walk and carry something.
     Style 2 is a one-colour silhouette that turns from navy to pink to red as the wait for a lift gets long. */
  /* Mr. James, the VIP: tall, navy suit, gold tie, swept hair, sparkles */
  function drawJames(c, p, y) {
    const w = p.state === 'walk' ? Math.sin(p.ph * 0.8) : 0, tw = Math.sin(p.ph * 0.35);
    c.save(); c.translate(p.x, y - 5); c.scale(1.75 * (p.face || 1), 1.75);
    c.strokeStyle = '#141a33'; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-1, -10); c.lineTo(-1 + w * 3.2, -0.5); c.moveTo(1, -10); c.lineTo(1 - w * 3.2, -0.5); c.stroke();
    R(c, -2.2 + w * 3.2, -1.4, 4, 1.6, '#000', 0.8); R(c, -0.2 - w * 3.2, -1.4, 4, 1.6, '#000', 0.8);
    c.fillStyle = '#1f2d5c'; c.beginPath(); c.moveTo(-5, -21.5); c.lineTo(5, -21.5); c.lineTo(3.6, -9); c.lineTo(-3.6, -9); c.closePath(); c.fill();    // broad shoulders
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-0.6, -21.5); c.lineTo(3, -21.5); c.lineTo(1.4, -15); c.closePath(); c.fill();
    c.fillStyle = '#e8b923'; c.beginPath(); c.moveTo(1, -21.5); c.lineTo(2.2, -21.5); c.lineTo(2, -14.5); c.lineTo(1.2, -15.5); c.closePath(); c.fill();
    c.strokeStyle = '#1f2d5c'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-0.5, -20); c.lineTo(0.8 - w * 2, -11.5); c.stroke(); C(c, 0.8 - w * 2, -11, 1.2, '#f0c8a0');
    C(c, 0.6, -25.6, 4, '#f0c8a0'); R(c, 0.2, -22.4, 2.6, 1.6, '#f0c8a0');
    c.fillStyle = '#2b1d14'; c.beginPath(); c.moveTo(-3.6, -25); c.quadraticCurveTo(-4.4, -31.5, 1.5, -31); c.quadraticCurveTo(5.6, -30.6, 4.6, -27.4); c.quadraticCurveTo(2, -28.8, -1.6, -27.6); c.lineTo(-2.2, -24.4); c.closePath(); c.fill();   // swept quiff
    R(c, 1.8, -27.3, 2.6, 0.55, '#2b1d14', 0.2); C(c, 3, -25.9, 0.6, '#1b1b1b'); R(c, 2.2, -23.6, 1.8, 0.5, '#b5524a', 0.2);                                        // brow, smile glint
    c.restore();
    star(c, p.x, y - 66 + tw * 2, 8, '#ffd35a');
    for (let i = 0; i < 3; i++) { const a = p.ph * 0.25 + i * 2.1, r = 2.2 + Math.sin(p.ph * 0.5 + i) * 1.4; star(c, p.x + Math.cos(a) * 20, y - 34 + Math.sin(a) * 22, Math.max(1, r), '#fff7c2'); }
  }
  function drawPerson2(c, p, y) {
    if (p.vip) return drawJames(c, p, y);
    const st = stressOf(p), sil = pStyle === 2, w = p.state === 'walk' ? Math.sin(p.ph) : 0, bob = p.state === 'in' ? Math.sin(p.ph * 0.5) * 0.5 : 0;
    const body = sil ? mix('#1d2440', '#ff3b5c', st) : p.cloth, dark = sil ? body : '#22263a', skin = sil ? body : p.skin, hair = sil ? body : p.hair;
    c.save(); c.translate(p.x, y - 5); c.scale(1.35 * (p.face || 1), 1.35);
    c.strokeStyle = dark; c.lineWidth = 2.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(-0.8, -9); c.lineTo(-0.8 + w * 3.4, 0); c.moveTo(0.8, -9); c.lineTo(0.8 - w * 3.4, 0); c.stroke();
    if (p.item === 3) R(c, -6.2, -19 + bob, 3.4, 7.5, sil ? body : '#e8590c', 1.5);
    R(c, -3.4, -20.5 + bob, 6.8, 12.5, body, 3);
    c.strokeStyle = sil ? body : 'rgba(0,0,0,.35)'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(0.3, -18 + bob); c.lineTo(1.6 - w * 2.4, -10.5 + bob); c.stroke();
    if (p.item === 1) R(c, -0.6 - w * 2.4, -10.5 + bob, 5.5, 4, sil ? body : '#5d4037', 1);
    else if (p.item === 2) { R(c, -0.2 - w * 2.4, -10.5 + bob, 4.6, 5.4, sil ? body : '#ffd35a', 0.8); }
    else if (p.item === 4) R(c, 3.2, -6.5, 4.4, 6.5, sil ? body : '#607d8b', 1);
    C(c, 0.4, -24.3 + bob, 3.9, skin);
    c.fillStyle = hair; c.beginPath(); c.arc(0.1, -25 + bob, 4.1, Math.PI * 0.95, Math.PI * 1.95); c.fill(); c.fillRect(-3.9, -25.5 + bob, 2.2, p.long ? 6 : 3);
    if (p.vip) { R(c, -4.4, -33 + bob, 8.8, 5, '#111', 1); R(c, -6.4, -29 + bob, 12.8, 1.8, '#111'); }
    c.restore();
    if (p.vip) star(c, p.x, y - 5 - 50 + Math.sin(p.ph * 0.4) * 1.5, 6, '#ffd35a');
    else if (!sil && st > 0.6) { c.fillStyle = '#ff3b5c'; c.font = '700 13px ' + FONT; c.textAlign = 'center'; c.fillText('!', p.x, y - 48); c.textAlign = 'left'; }
  }
  const liftX = i => LX + 14 + i * 28;                         // car centre
  function weight(r, hour) {
    const T = ALL[r.type]; let inWin = false; for (const w of T.win) if (hour >= w[0] && hour <= w[1]) inWin = true;
    return (inWin ? 3 : (r.type === 'office' || r.type === 'hotel') ? 0.1 : 0.5) * day.app[r.id];
  }
  function chooseRoom(hour, not) {
    let tot = 0; const ws = day.rooms.map(r => { const w = r === not ? 0 : weight(r, hour); tot += w; return w; });
    let k = Math.random() * tot; for (let i = 0; i < ws.length; i++) { k -= ws[i]; if (k <= 0) return day.rooms[i]; }
    return day.rooms[0];
  }
  function spawn(vipRoom) {
    const side = Math.random() < 0.5 ? -1 : 1, hour = day.hour, p = { x: side < 0 ? Math.max(-320, -ox / scale - 20) : Math.min(TW + 320, (W - ox) / scale + 20), floor: 0, state: 'walk', ph: rnd(0, 6), speed: rnd(130, 180), side,
      cloth: vipRoom ? '#d4af37' : pick(CLOTH), skin: pick(SKIN), hair: pick(['#2d2016', '#5a3825', '#111', '#c9a227', '#8d4a2a', '#6b7280']), vip: !!vipRoom, plan: [], lift: Math.floor(Math.random() * CARS), t: 0, car: null, name: pick(FIRST) + ' ' + pick(LAST), spent: 0, waited: 0, say: '', mood: null, face: -side, long: Math.random() < 0.45 };
    if (vipRoom) { p.plan = vipRoom.slice(); p.speed = 95; p.name = 'Mr. James'; }
    else { const n = 2 + (Math.random() < 0.5 ? 1 : 0) + (Math.random() < 0.2 ? 1 : 0); let last = null; for (let i = 0; i < n; i++) { last = chooseRoom(hour, last); p.plan.push(last); } }
    const kd = vipRoom ? ['VIP guest', 1] : KIND[p.plan[0].type] || ['Visitor', 0]; p.kind = kd[0]; p.item = kd[1] || (Math.random() < 0.3 ? 2 : 0);
    newGoal(p); day.people.push(p);
  }
  function newGoal(p) {
    const r = p.plan[0];
    if (r) { p.gf = r.floor; p.gx = slotX(r.slot) + 18 + Math.random() * (RW - 36); }
    else { p.gf = 0; p.gx = p.side < 0 ? Math.max(-330, -ox / scale - 30) : Math.min(TW + 330, (W - ox) / scale + 30); }
  }
  function stepPerson(p, dt) {
    p.ph += dt * 11;
    if (p.state === 'in') {
      p.t -= dt; if (p.t <= 0 || day.hour > 23.3) { if (p.inRoom) { day.occ[p.inRoom.id]--; p.inRoom = null; } p.plan.shift(); if (day.hour > 22.3) p.plan.length = 0; newGoal(p); p.state = 'walk'; }
      return;
    }
    if (p.state === 'wait') { p.waited += dt; return; }
    if (p.state === 'ride') { p.x = liftX(p.lift) + p.off; return; }
    const tx = p.floor !== p.gf ? liftX(p.lift) : p.gx, d = tx - p.x, stepLen = p.speed * dt;
    if (Math.abs(d) > stepLen) { p.face = Math.sign(d); p.x += Math.sign(d) * stepLen; return; }
    p.x = tx;
    if (p.floor !== p.gf) { p.state = 'wait'; return; }
    const r = p.plan[0];
    if (!r) { p.dead = true; return; }
    p.state = 'in'; const st = ALL[r.type].stay; p.t = rnd(st[0], st[1]) * (day.len / 75) * 0.45; if (p.vip) p.t = 2.6 * (day.len / 75);
    feel(p, r); const pay = econ.priceOf(r) * (p.vip ? (p.verdict ? 8 : 0) : 1); p.spent += pay;
    day.visits[r.id] = (day.visits[r.id] || 0) + 1; day.income[r.id] = (day.income[r.id] || 0) + pay; day.total++; day.cash += pay;
    if (!p.vip && day.onEvent) day.onEvent('pay', r);
    day.pops.push({ x: p.x, y: -r.floor * RH - (p.vip ? 84 : 34), t: 0, txt: p.vip ? 'Mr. James: “' + p.say + '”' : '+$' + Math.round(pay), vip: p.vip, bad: p.vip && !p.verdict, col: roomOpts(r).color });
  }
  const CAP = 14;
  /* how a visitor liked a room: builds the room's reputation and the thoughts shown on a click */
  function feel(p, r) {
    const d = day, M = d.meta[r.id], T = ALL[r.type], sf = T.seas[d.season], stress = stressOf(p), tags = []; p.waited = 0;
    d.occ[r.id] = (d.occ[r.id] || 0) + 1; p.inRoom = r;
    let sat = 0.5 + 0.12 * (r.level - 1) + 0.06 * (r.minors || 0) + (sf - 1) * 0.3 + rnd(-0.1, 0.1);
    if (M.noisy) { sat -= 0.22; tags.push(['noise', 3]); }
    if (d.occ[r.id] > 3 + r.level * 2) { sat -= 0.2; tags.push(['crowd', 3]); }
    if (stress > 0.5) { sat -= 0.25 * stress; tags.push(['lift', 3]); }
    if (sf >= 1.3) tags.push(['seasonUp', 2]); else if (sf <= 0.9) tags.push(['seasonDown', 2]);
    if (M.view) { sat += 0.06; tags.push(['view', 1.5]); }
    if (M.street) tags.push(['street', 1]);
    if (!T.lm && r.level >= 2) tags.push(['major', 2]);
    if (r.minors) tags.push(['minor', 2]);
    if (!T.lm && r.level === 1 && !r.minors) tags.push(['plain', 1.5]);
    tags.push(['nice', 1]);
    let tot = 0; for (const t of tags) tot += t[1]; let k = Math.random() * tot, tag = 'nice'; for (const t of tags) { k -= t[1]; if (k <= 0) { tag = t[0]; break; } }
    sat = clamp(sat, 0, 1); p.mood = sat;
    if (p.vip) {                                                    // Mr. James judges: reputation, upgrades, noise, crowding
      const ok = sat + ((r.rep === undefined ? 60 : r.rep) - 60) / 200 >= 0.5; p.verdict = ok; p.say = ok ? pick(['Splendid! First-class work.', 'Wonderful. I am impressed.', 'Superb. Keep it up!']) : pick(['Hmm. Not good enough.', 'I expected better.', 'This needs work.']);
      d.vipRes.push({ id: r.id, ok, say: p.say, why: ok ? '' : econ.phrase(tag === 'nice' || tag === 'major' || tag === 'minor' || tag === 'view' || tag === 'street' || tag === 'seasonUp' ? 'plain' : tag, r, M, d.season) });
      if (d.onEvent) d.onEvent(ok ? 'vipGood' : 'vipBad', r); return;
    }
    p.say = econ.phrase(tag, r, M, d.season);
    d.sat[r.id] = (d.sat[r.id] || 0) + sat; const tg = d.tags[r.id] || (d.tags[r.id] = {}); tg[tag] = (tg[tag] || 0) + 1;
  }
  function topTags(id, n) { const tg = (day && day.tags[id]) || {}; return Object.keys(tg).sort((a, b) => tg[b] - tg[a]).slice(0, n); }
  function carNeeds(c, k) {
    let load = 0, out = false, wait = false;
    for (const p of day.people) { if (p.state === 'ride' && p.car === c) { load++; if (p.gf === k) out = true; } else if (p.state === 'wait' && p.lift === c.i && p.floor === k) wait = true; }
    return out || (wait && load < CAP);
  }
  function service(c, k) {
    let load = 0;
    for (const p of day.people) if (p.state === 'ride' && p.car === c) { if (p.gf === k) { p.state = 'walk'; p.floor = k; p.car = null; } else load++; }
    for (const p of day.people) if (p.state === 'wait' && p.lift === c.i && p.floor === k && load < CAP) { p.state = 'ride'; p.car = c; p.off = rnd(-7, 7); load++; }
    c.pause = 0.25;
  }
  function stepCar(c, dt) {
    if (c.pause > 0) { c.pause -= dt; return; }
    let up = false, down = false, any = false;
    for (const p of day.people) {
      let k = null; if (p.state === 'ride' && p.car === c) k = p.gf; else if (p.state === 'wait' && p.lift === c.i) k = p.floor;
      if (k === null) continue; any = true; if (k > c.f) up = true; else if (k < c.f) down = true;
    }
    if (!any) return;
    if (c.f === Math.round(c.f) && carNeeds(c, c.f)) { service(c, c.f); return; }
    if (c.dir > 0 && !up) c.dir = -1; else if (c.dir < 0 && !down) c.dir = 1;
    const nf = c.f + c.dir * 9 * dt, ni = c.dir > 0 ? Math.floor(c.f) + 1 : Math.ceil(c.f) - 1;
    if ((c.dir > 0 && nf >= ni) || (c.dir < 0 && nf <= ni)) {
      if (carNeeds(c, ni) || ni <= 0 || ni >= day.top) { c.f = ni; if (carNeeds(c, ni)) service(c, ni); if (ni <= 0) c.dir = 1; if (ni >= day.top) c.dir = -1; return; }
    }
    c.f = nf;
  }
  function stepDay(dt) {
    const d = day; d.t += dt; d.hour = 6 + 18 * d.t / d.len;
    if (d.rooms.length && d.hour > 6.4 && d.hour < 21.6) {
      const frac = (d.hour - 6.4) / 15.2;
      while (d.spawned < frac * d.want && d.people.length < d.cap) { spawn(null); d.spawned++; }
      if (d.spawned < frac * d.want - 3) d.spawned = Math.floor(frac * d.want - 3);     // do not pile up a backlog
    }
    if (d.vip && !d.vip.told && d.hour >= d.vip.tell) { d.vip.told = true; if (d.onEvent) d.onEvent('vipComing', d.vip.at); }
    if (d.vip && !d.vip.done && d.hour >= d.vip.at) { d.vip.done = true; spawn(d.vip.plan); if (d.onEvent) d.onEvent('vipHere'); }
    const hh = Math.floor(d.hour); if (hh !== d.lastHour) { d.lastHour = hh; if (d.onEvent) d.onEvent('hour', hh); }
    for (const c of d.cars) stepCar(c, dt);
    for (const p of d.people) stepPerson(p, dt);
    if (d.people.some(p => p.dead)) d.people = d.people.filter(p => !p.dead);
    for (const q of d.pops) q.t += dt; if (d.pops.length && d.pops[0].t > (d.pops[0].vip ? 4 : 1)) d.pops.shift();
  }
  function drawDay() {
    const d = day, c = ctx;
    drawSky(d.hour, d.t);
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(layer, 0, 0); world(c);
    if (ART.lift) { for (const k of d.cars) { const x = liftX(k.i) - 12, y = -(k.f + 1) * RH + 12, ry = -(d.top + 1) * RH; if (y > ry) { R(c, x + 8, ry, 1, y - ry, '#8a909c'); R(c, x + 15, ry, 1, y - ry, '#8a909c'); }
        R(c, x, y, 24, 41, '#a8aeb8', 2); const g = c.createLinearGradient(0, y, 0, y + 41); g.addColorStop(0, '#fff6dc'); g.addColorStop(1, '#d8c8a2'); c.fillStyle = g; c.fillRect(x + 1.5, y + 2, 21, 37.5); R(c, x + 5, y + 2, 14, 1.5, '#ffffff'); R(c, x + 1.5, y + 24, 21, 1, '#9a8f78'); R(c, x + 1.5, y + 37.5, 21, 2, '#7d735f'); }
      for (const p of d.people) if (p.state === 'ride' && !p.vip) drawPerson(c, p, -p.car.f * RH);
      for (let f = 0; f <= d.top; f++) c.drawImage(ART.lift, 0, ART.lift.height * 53 / 68, ART.lift.width, ART.lift.height * 15 / 68, LX, -(f + 1) * RH + 53, LW, 15), R(c, LX, -f * RH - 4, LW, 3, '#c9ced6'), R(c, LX, -f * RH - 1, LW, 1, '#8d939e'); }
    else for (const k of d.cars) { const x = liftX(k.i) - 12, y = -(k.f + 1) * RH + 10; R(c, x, y, 24, RH - 14, '#cfd8dc', 3); R(c, x + 2, y + 2, 20, RH - 18, '#f5f7fa', 2); { const ry = -(d.top + 1) * RH; if (y > ry) R(c, x + 11, ry, 1.5, y - ry, '#8a8fb5'); } }
    let vp = null; for (const p of d.people) { if (p.vip) { vp = p; continue; } if (ART.lift && p.state === 'ride') continue; drawPerson(c, p, p.state === 'ride' ? -p.car.f * RH : -p.floor * RH); }
    if (vp) drawPerson(c, vp, vp.state === 'ride' ? -vp.car.f * RH : -vp.floor * RH);   // Mr. James is drawn in front
    const night = clamp((d.hour - 18.6) / 2.2, 0, 1);
    if (night > 0) {
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = 'rgba(10,10,44,' + (night * 0.42) + ')'; c.fillRect(0, 0, W, H); world(c);
      c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,200,110,' + (night * 0.2) + ')';
      for (const r of d.rooms) if (!(r.type === 'office' && d.hour > 19) && !(d.hour > 23.2)) c.fillRect(slotX(r.slot) + 3, -(r.floor + 1) * RH + 4, RW - 6, RH - 10);
      c.fillRect(0, -RH + 6, TW, RH - 14); c.globalCompositeOperation = 'source-over';
    }
    if (insp && insp.r) { const r = insp.r; c.strokeStyle = '#fff'; c.lineWidth = 4; c.strokeRect(slotX(r.slot) + 1, -(r.floor + 1) * RH + 1, RW - 2, RH - 5); }
    if (insp && insp.p && !insp.p.dead) {
      const p = insp.p, py = (p.state === 'ride' ? -p.car.f * RH : -p.floor * RH) - 5;
      c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.ellipse(p.x, py - 16, 17, 28, 0, 0, 6.2832); c.stroke(); c.strokeStyle = '#ff3b5c'; c.lineWidth = 2; c.beginPath(); c.ellipse(p.x, py - 16, 20, 31, 0, 0, 6.2832); c.stroke();
      c.font = '700 18px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; const tw = c.measureText(p.name).width + 18; R(c, p.x - tw / 2, py - 76, tw, 26, '#fff', 10); c.fillStyle = '#1a1a2e'; c.fillText(p.name, p.x, py - 62.5); c.textAlign = 'left';
    }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const q of d.pops) {
      if (q.vip) { c.font = '700 19px ' + FONT; const w = c.measureText(q.txt).width + 24, bx = clamp(q.x, w / 2 - 30, TW - w / 2 + 30); R(c, bx - w / 2, q.y - 28 - q.t * 3, w, 30, q.bad ? '#ff8a98' : '#ffd35a', 12); c.fillStyle = '#3a2500'; c.fillText(q.txt, bx, q.y - 13 - q.t * 3); }
      else { c.globalAlpha = clamp(1 - q.t, 0, 1); c.font = '700 15px ' + FONT; c.fillStyle = '#111'; c.fillText(q.txt, q.x + 1, q.y - q.t * 22 + 0.8); c.fillStyle = q.col; c.fillText(q.txt, q.x, q.y - q.t * 22); c.globalAlpha = 1; }
    }
    c.textAlign = 'left';
  }
  function redraw() {
    if (!ctx) return;
    layout(); drawTower();
    if (day) { drawDay(); return; }
    drawSky(10.5, 0); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layer, 0, 0);
    if (flashId && cls) {
      const r = cls.rooms.find(q => q.id === flashId);
      if (r) { world(ctx); ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 + 0.5 * Math.sin(flashT * 12)) + ')'; ctx.lineWidth = 5; ctx.strokeRect(slotX(r.slot) - 1, -(r.floor + 1) * RH - 1, RW + 2, RH); }
    }
  }
  function flash(id) {
    flashId = id; flashT = 0; const t0 = performance.now();
    const tick = now => { if (flashId !== id || day) return; flashT = (now - t0) / 1000; if (flashT > 1.3) { flashId = null; redraw(); return; } redraw(); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
  function ensureVisible(r) {
    layout(); const sy = gy - (r.floor + 1) * RH * scale;            // screen y of the room top
    if (sy < 10) scroll = clamp(scroll + (10 - sy), 0, maxScroll); else if (sy + RH * scale > H - 10) scroll = clamp(scroll - (sy + RH * scale - H + 10), 0, maxScroll);
  }

  /* ---------- day control ---------- */
  function startDay(opts, done) {
    if (day || !cls) return false;
    const rooms = cls.rooms.slice();
    const season = opts.season || 0, app = {}; let w = 0;
    const meta = {}; for (const r of rooms) { const a = econ.appeal(r, season, rooms).m * (roomOpts(r).gold ? 1.3 : 1); app[r.id] = a; w += a; meta[r.id] = econ.meta(r, rooms); }
    insp = null; day = { t: 0, len: opts.len || 75, hour: 6, season, meta, occ: {}, sat: {}, tags: {}, rooms, app, people: [], pops: [], visits: {}, income: {}, cash: 0, total: 0, spawned: 0, top: topFloor(), speed: 1,
      want: clamp(Math.round(Math.min(10 + 9 * w, 30 + 60 * Math.sqrt(w))), 12, lowFx ? 300 : 520), cap: lowFx ? 60 : 130, cars: [0, 1, 2].map(i => ({ i, f: 0, dir: 1, pause: 0 })), vip: null, vipRes: [], lastHour: 6, onEvent: opts.onEvent, done, test: opts.test, frames: 0, worst: 0, onTick: opts.onTick };
    if (opts.vip && rooms.length) {                                // Mr. James: told about mid-morning, arrives about 2.5 hours later, inspects 3 or 4 rooms
      const pool = rooms.slice().sort(() => Math.random() - 0.5), plan = []; if (opts.vipFirst) { const f = rooms.find(r => r.id === opts.vipFirst); if (f) plan.push(f); }
      for (const r of pool) if (plan.length < 4 && !plan.includes(r)) plan.push(r);
      const tell = rnd(9, 10.5); day.vip = { tell, at: tell + 2, plan };
    }
    layout(); drawTower();
    let last = performance.now(); const t0 = last;
    const tick = now => {
      if (!day) return;
      const real = Math.min(0.25, (now - last) / 1000); day.worst = Math.max(day.worst, now - last); last = now; day.frames++;
      let left = day.frozen ? 0 : real * day.speed;
      while (left > 0 && day.t < day.len) { const dt = Math.min(0.05, left); stepDay(dt); left -= dt; }
      drawDay();
      if (day.onTick) day.onTick(day.hour, day.total, day.cash, day.people.length);
      if (day.test && now - t0 >= 5000) { const res = { fps: Math.round(day.frames / ((now - t0) / 1000)), worst: Math.round(day.worst), people: day.people.length }; day = null; done(res); return; }
      if (day.t >= day.len) { const res = { visits: day.visits, income: day.income, total: day.total, sat: {}, tags: {}, vip: day.vip && day.vip.done ? day.vipRes : null }; for (const id in day.visits) { res.sat[id] = day.sat[id] / day.visits[id]; res.tags[id] = topTags(id, 3); } day = null; insp = null; redraw(); done(res); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    return true;
  }
  function speedTest(cb) {
    const keep = cls, rooms = [], types = Object.keys(TYPES), students = [];
    for (let i = 0; i < 12; i++) students.push({ id: 's' + i, name: 'Student ' + (i + 1), color: i, b: { neon: 1, gold: i < 4 ? 1 : 0, vips: 0, crown: i < 2 ? 1 : 0, stars: 0 } });
    for (let f = 1; f <= 9; f++) for (let s = 0; s < SLOTS; s++) rooms.push({ id: 'r' + f + s, owner: 's' + ((f * 4 + s) % 12), type: types[(f + s * 2) % types.length], level: 1 + (f + s) % 3, minors: s % 3, floor: f, slot: s });
    cls = { code: 'TEST', students, rooms, season: 1 }; scroll = 0;
    startDay({ len: 9, season: 1, test: true }, res => { cls = keep; redraw(); cb(res); });
  }
  function hit(px, py) {
    const wx = (px - ox) / scale, wy = (py - gy) / scale, f = Math.floor(-wy / RH);
    if (!cls || f < 1 || wx < 0 || wx > TW) return null;
    let s = -1; for (let i = 0; i < SLOTS; i++) if (wx >= slotX(i) && wx < slotX(i) + RW) s = i;
    if (s < 0) return null;
    const room = cls.rooms.find(r => r.floor === f && r.slot === s);
    return room ? { room } : { floor: f, slot: s };
  }

  window.TowerView = {
    TYPES, LANDMARKS, ALL, COLORS, SLOTS, econ, placeTop, bestRoom, nextSlot, preview, roomOpts, hit, flash, ensureVisible, startDay, speedTest, redraw,
    init(canvas, change) {
      cv = canvas; ctx = cv.getContext('2d'); layer = document.createElement('canvas'); lctx = layer.getContext('2d'); onChange = change;
      cv.addEventListener('wheel', e => { if (!maxScroll) return; e.preventDefault(); scroll = clamp(scroll + (e.deltaY < 0 ? 60 : -60), 0, maxScroll); redraw(); }, { passive: false });
      let rz = 0; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(redraw, 120); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(redraw);
    },
    setClass(c) { if (cls !== c) scroll = 0; cls = c; redraw(); },
    select(id) { selId = id; redraw(); },
    setPlacing(v) { placing = !!v; redraw(); },
    setLowFx(v) { lowFx = !!v; redraw(); },
    skip() { if (day) day.speed = 14; },
    setPeopleStyle(n) { pStyle = n | 0; },
    /* during a day: pick the visitor or room under the pointer and remember it */
    pick(px, py) {
      if (!day) return null;
      const wx = (px - ox) / scale, wy = (py - gy) / scale; let best = null, bd = 26;
      for (const p of day.people) { const y = (p.state === 'ride' ? -p.car.f * RH : -p.floor * RH) - 20, dd = Math.abs(p.x - wx) * 1.6 + Math.abs(y - wy); if (dd < bd) { bd = dd; best = p; } }
      if (best) insp = { p: best }; else { const h = hit(px, py); insp = h && h.room ? { r: h.room } : null; }
      return insp;
    },
    clearInspect() { insp = null; },
    info() {
      if (!day || !insp) return null;
      if (insp.p) {
        const p = insp.p, r = p.plan[0], nm = r ? ALL[r.type].name : '';
        const doing = p.dead ? 'Has gone home' : p.state === 'in' ? 'Inside the ' + nm + ' on floor ' + r.floor : p.state === 'wait' ? 'Waiting for the lift on floor ' + p.floor : p.state === 'ride' ? 'Riding the lift' : r ? 'Walking to the ' + nm + ' on floor ' + r.floor : 'Going home';
        return { person: true, name: p.name, kind: p.kind, doing, say: p.say, spent: p.spent, mood: p.mood, stress: stressOf(p) };
      }
      const r = insp.r, n = day.visits[r.id] || 0;
      return { room: r, visits: n, income: day.income[r.id] || 0, inside: day.occ[r.id] || 0, mood: n ? day.sat[r.id] / n : null, says: topTags(r.id, 2).map(t => econ.phrase(t, r, day.meta[r.id], day.season)) };
    },
    _freeze(v) { if (day) day.frozen = !!v; },
    pos: (f, k) => ({ x: ox + (slotX(k) + RW / 2) * scale, y: gy - (f + 0.5) * RH * scale }),
    running: () => !!day,
    canScroll: () => maxScroll > 0,
    _day: () => day
  };
})();
