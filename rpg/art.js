/* art.js: draws heroes and dragons as SVG text. All art here is original placeholder art,
   meant to be swapped for real sprites later. Nothing in this file touches saved data. */
(function () {
  'use strict';

  const HAIR_COLORS = [
    ['black', '#2f2f3d'], ['brown', '#70482a'], ['blonde', '#f3d06a'], ['red', '#cf4634'],
    ['pink', '#f58fb4'], ['blue', '#4c7fe0'], ['teal', '#2db8a6'], ['purple', '#8d5fdb'],
    ['silver', '#d3d9e6'], ['orange', '#f28d3a']
  ];
  const EYE_COLORS = [
    ['brown', '#7a4a22'], ['blue', '#2f7fe6'], ['green', '#2fa85a'], ['violet', '#8a4fd6'],
    ['amber', '#e09a1f'], ['red', '#d23b3b'], ['gray', '#7d8796'], ['teal', '#1fa6a6']
  ];
  const SKINS = [['light', '#ffe6d5'], ['fair', '#f8d2b0'], ['tan', '#dca87c'], ['deep', '#9c6846']];
  const HAIR_STYLES = [
    ['short', 'Short'], ['spiky', 'Spiky'], ['bob', 'Bob'],
    ['long', 'Long'], ['twintails', 'Twin tails'], ['ponytail', 'Ponytail']
  ];
  const SHIRTS = ['#ffffff', '#cfe6ff', '#ffe1ea', '#e3f7d6', '#fff2c2', '#e6dcff'];
  const LINE = '#3a2e39';

  const lookup = (list, key) => (list.find(x => x[0] === key) || list[0])[1];

  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    if (f <= 1) { r *= f; g *= f; b *= f; }
    else { const t = f - 1; r += (255 - r) * t; g += (255 - g) * t; b += (255 - b) * t; }
    return '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  }
  const mir = s => `<g transform="translate(120,0) scale(-1,1)">${s}</g>`;

  /* ---------- hair ---------- */
  function hairBack(style, c, d) {
    const cap = '<path d="M26,58 C22,18 98,18 94,58 L94,64 L26,64 Z"/>';
    let s = '';
    if (style === 'short') s = cap;
    else if (style === 'spiky') s = '<path d="M26,60 L17,42 L28,45 L24,24 L40,32 L44,10 L58,25 L70,8 L77,27 L94,19 L91,42 L103,40 L94,60 Z"/>';
    else if (style === 'bob') s = '<path d="M24,56 C20,16 100,16 96,56 L99,84 C91,93 80,92 76,86 L44,86 C40,92 29,93 21,84 Z"/>';
    else if (style === 'long') s = '<path d="M24,56 C20,16 100,16 96,56 L103,140 C91,149 79,146 74,139 L46,139 C41,146 29,149 17,140 Z"/>';
    else if (style === 'twintails') {
      const tail = '<path d="M27,48 C5,58 2,110 13,134 C22,121 27,92 33,66 Z"/>';
      s = cap + tail + mir(tail);
    } else if (style === 'ponytail') s = cap + '<path d="M86,30 C113,32 118,80 105,114 C99,97 97,70 85,52 Z"/>';
    return `<g fill="${c}" stroke="${d}" stroke-width="1.5" stroke-linejoin="round">${s}</g>`;
  }

  function hairFront(style, c, d, tie) {
    const zig = '<path d="M28,58 C24,18 96,18 92,58 L86,43 L80,56 L72,41 L64,56 L56,41 L48,56 L40,43 L34,56 Z"/>';
    const swept = '<path d="M28,58 C24,18 96,18 92,58 C89,49 85,44 80,41 C70,53 50,55 37,46 C33,50 30,54 28,58 Z"/>';
    let s = (style === 'short' || style === 'bob' || style === 'ponytail') ? swept : zig;
    if (style === 'bob' || style === 'long' || style === 'twintails') {
      const lock = '<path d="M28,54 L25,82 L34,74 L35,52 Z"/>';
      s += lock + mir(lock);
    }
    let extra = `<path d="M41,31 C50,25 70,25 79,31" fill="none" stroke="${shade(c, 1.45)}" stroke-width="3" stroke-linecap="round" opacity=".55"/>`;
    if (style === 'twintails') extra += `<circle cx="28" cy="52" r="4" fill="${tie}" stroke="${LINE}" stroke-width="1"/><circle cx="92" cy="52" r="4" fill="${tie}" stroke="${LINE}" stroke-width="1"/>`;
    if (style === 'ponytail') extra += `<circle cx="89" cy="36" r="4" fill="${tie}" stroke="${LINE}" stroke-width="1"/>`;
    return `<g fill="${c}" stroke="${d}" stroke-width="1.5" stroke-linejoin="round">${s}</g>${extra}`;
  }

  /* ---------- face ---------- */
  function face(h, skin, eye, hairDark) {
    const fem = h.gender === 'f';
    const ry = fem ? 8.5 : 7.5;
    const one = x => `
      <ellipse cx="${x}" cy="64" rx="7" ry="${ry}" fill="#fff"/>
      <ellipse cx="${x}" cy="64.6" rx="5.6" ry="${ry - 0.8}" fill="${eye}"/>
      <ellipse cx="${x}" cy="66.5" rx="4.4" ry="${ry - 3.6}" fill="${shade(eye, 1.35)}" opacity=".7"/>
      <ellipse cx="${x}" cy="64" rx="2.4" ry="3.8" fill="#1d1622"/>
      <circle cx="${x - 2.4}" cy="60.6" r="2.1" fill="#fff"/>
      <circle cx="${x + 2.2}" cy="67.6" r="1" fill="#fff"/>
      <path d="M${x - 8},${59.5 - (ry - 7.5)} Q${x},${52.5 - (ry - 7.5)} ${x + 8},${59.5 - (ry - 7.5)}" fill="none" stroke="${LINE}" stroke-width="${fem ? 2.6 : 2.2}" stroke-linecap="round"/>`;
    const lash = fem
      ? `<path d="M38.6,58.4 L35.8,56.2 M81.4,58.4 L84.2,56.2" stroke="${LINE}" stroke-width="1.6" stroke-linecap="round"/>` : '';
    const brow = fem
      ? `<path d="M41,49.5 Q47,47.5 53,49.5 M67,49.5 Q73,47.5 79,49.5" fill="none" stroke="${hairDark}" stroke-width="1.5" stroke-linecap="round"/>`
      : `<path d="M40,50.5 L54,48.5 M80,50.5 L66,48.5" fill="none" stroke="${hairDark}" stroke-width="2.4" stroke-linecap="round"/>`;
    return `
      <ellipse cx="29" cy="64" rx="4" ry="6" fill="${skin}" stroke="${LINE}" stroke-width="1.3"/>
      <ellipse cx="91" cy="64" rx="4" ry="6" fill="${skin}" stroke="${LINE}" stroke-width="1.3"/>
      <path d="M30,54 C30,28 90,28 90,54 C90,76 75,89 60,89 C45,89 30,76 30,54 Z" fill="${skin}" stroke="${LINE}" stroke-width="1.5"/>
      <ellipse cx="40" cy="75" rx="5.5" ry="3" fill="#ff8fa3" opacity="${fem ? 0.5 : 0.28}"/>
      <ellipse cx="80" cy="75" rx="5.5" ry="3" fill="#ff8fa3" opacity="${fem ? 0.5 : 0.28}"/>
      ${one(47)}${one(73)}${lash}${brow}
      <path d="M55.5,79 Q60,83 64.5,79" fill="none" stroke="${LINE}" stroke-width="1.5" stroke-linecap="round"/>`;
  }

  /* ---------- plain modern clothes ---------- */
  function plainBody(h, skin) {
    let n = 0; for (const ch of String(h.id || h.name || '')) n = (n * 31 + ch.charCodeAt(0)) % 997;
    const shirt = SHIRTS[n % SHIRTS.length], sd = shade(shirt, 0.82);
    const st = `stroke="${LINE}" stroke-width="1.4" stroke-linejoin="round"`;
    const arm = `<path d="M28.5,112 L27,138 a4.5,4.5 0 0 0 9,0 L38,112 Z" fill="${skin}" ${st}/>`;
    const sleeve = `<path d="M41,97 L27,105 L30,118 L42,112 Z" fill="${shirt}" ${st}/>`;
    const shoe = x => `<ellipse cx="${x}" cy="179" rx="9.5" ry="5" fill="#f4f4f6" ${st}/><path d="M${x - 7},180.5 h14" stroke="#e2574c" stroke-width="1.6"/>`;
    let legs;
    if (h.gender === 'f') {
      legs = `<rect x="45" y="150" width="10" height="28" fill="${skin}" ${st}/><rect x="65" y="150" width="10" height="28" fill="${skin}" ${st}/>
        ${shoe(50)}${shoe(70)}
        <path d="M39,133 L81,133 L88,156 L32,156 Z" fill="#55679c" ${st}/>
        <path d="M46,135 L43,155 M60,135 L60,155 M74,135 L77,155" stroke="#3f4f7c" stroke-width="1.2"/>`;
    } else {
      legs = `<rect x="42" y="136" width="16" height="42" rx="3" fill="#4d6290" ${st}/><rect x="62" y="136" width="16" height="42" rx="3" fill="#4d6290" ${st}/>
        ${shoe(50)}${shoe(70)}`;
    }
    const torso = h.gender === 'f'
      ? `<path d="M42,96 L78,96 L82,136 L38,136 Z" fill="${shirt}" ${st}/>`
      : `<path d="M40,96 L80,96 L84,140 L36,140 Z" fill="${shirt}" ${st}/>`;
    return `<rect x="54" y="84" width="12" height="14" fill="${skin}" ${st}/>
      ${legs}${arm}${mir(arm)}${torso}${sleeve}${mir(sleeve)}
      <path d="M52,96 Q60,104 68,96" fill="${skin}" stroke="${LINE}" stroke-width="1.3"/>
      <path d="M44,120 h32" stroke="${sd}" stroke-width="1.5" opacity=".7"/>`;
  }

  /* ---------- class outfits ---------- */
  const STEEL = '#c9d2de', GOLD = '#f2c14e', WOOD = '#8a5a34';
  const st = `stroke="${LINE}" stroke-width="1.4" stroke-linejoin="round"`;
  const star = (x, y, r, fill) => {
    let p = '';
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 4 * i - Math.PI / 2, rr = i % 2 ? r * 0.42 : r;
      p += (i ? 'L' : 'M') + (x + Math.cos(a) * rr).toFixed(1) + ',' + (y + Math.sin(a) * rr).toFixed(1);
    }
    return `<path d="${p}Z" fill="${fill}" stroke="${LINE}" stroke-width="1"/>`;
  };
  const sword = `<path d="M89,72 L93,84 L93,134 L85,134 L85,84 Z" fill="#eef3f8" ${st}/><path d="M89,80 V132" stroke="#b5c0cf" stroke-width="1.2"/>
    <rect x="79" y="133" width="20" height="4.5" rx="2" fill="${GOLD}" ${st}/><rect x="87" y="137" width="4" height="11" fill="${WOOD}" ${st}/>`;
  const staff = (orb) => `<path d="M31,74 V178" stroke="${WOOD}" stroke-width="4.5" stroke-linecap="round"/><path d="M31,74 V178" stroke="${shade(WOOD, 1.4)}" stroke-width="1.2"/>
    <circle cx="31" cy="66" r="11" fill="${orb}" opacity=".28"/><circle cx="31" cy="66" r="7" fill="${orb}" ${st}/><circle cx="28.6" cy="63.6" r="2" fill="#fff" opacity=".9"/>`;

  const OUTFITS = {
    knight: {
      top: '#b9c4d3', bottom: '#6f7c92', boots: '#4b5568',
      extra: `<ellipse cx="37" cy="101" rx="11" ry="7.5" fill="${STEEL}" ${st}/><ellipse cx="83" cy="101" rx="11" ry="7.5" fill="${STEEL}" ${st}/>
        <path d="M48,104 L72,104 L68,128 L52,128 Z" fill="#e6ecf3" ${st}/><rect x="37" y="133" width="46" height="5.5" fill="#7a2f2f" ${st}/>`,
      weapon: sword,
      hat: `<path d="M30,44 Q60,34 90,44 L90,49 Q60,39 30,49 Z" fill="${STEEL}" ${st}/>${star(60, 41, 5, '#e24d4d')}`
    },
    mage: {
      robe: true, top: '#5a3fb0', trim: '#f2c14e',
      weapon: staff('#7fe3ff'),
      hat: `<path d="M36,33 L57,-16 Q63,-22 71,-12 L64,-10 L85,33 Z" fill="#5a3fb0" ${st}/>
        <ellipse cx="60" cy="33" rx="41" ry="8.5" fill="#4a3396" ${st}/>
        <path d="M38,30 Q60,37 83,30 L81,24 Q60,31 40,24 Z" fill="${GOLD}" ${st}/>${star(60, 12, 5.5, '#ffe58a')}`
    },
    priest: {
      robe: true, top: '#f6f3ea', trim: '#f2c14e',
      extra: `<path d="M44,97 L50,97 L57,150 L51,150 Z M76,97 L70,97 L63,150 L69,150 Z" fill="#6fb7e8" ${st}/>${star(60, 114, 6, GOLD)}`,
      weapon: `<path d="M31,84 V178" stroke="#e9e2cf" stroke-width="4.5" stroke-linecap="round"/><circle cx="31" cy="72" r="12" fill="#ffe58a" opacity=".3"/>
        <circle cx="31" cy="72" r="8" fill="none" stroke="${GOLD}" stroke-width="3.5"/><circle cx="31" cy="72" r="3" fill="#fff6c9" stroke="${LINE}" stroke-width="1"/>`,
      hat: `<ellipse cx="60" cy="14" rx="20" ry="5.5" fill="none" stroke="#ffe58a" stroke-width="3.5"/><ellipse cx="60" cy="14" rx="20" ry="5.5" fill="none" stroke="#fff" stroke-width="1" opacity=".8"/>`
    },
    crusader: {
      top: '#aeb9c9', bottom: '#77839a', boots: '#4b5568',
      extra: `<ellipse cx="37" cy="101" rx="10" ry="7" fill="${STEEL}" ${st}/><ellipse cx="83" cy="101" rx="10" ry="7" fill="${STEEL}" ${st}/>
        <path d="M46,97 L74,97 L77,158 L43,158 Z" fill="#fbfaf5" ${st}/>${star(60, 122, 9, GOLD)}<rect x="43" y="136" width="34" height="4" fill="${GOLD}" ${st}/>`,
      weapon: sword + `<path d="M17,112 L45,112 L45,138 C45,151 31,158 31,158 C31,158 17,151 17,138 Z" fill="#fbfaf5" ${st}/>
        <path d="M21,116 L41,116 L41,137 C41,147 31,153 31,153 C31,153 21,147 21,137 Z" fill="#3f6fc4" ${st}/>${star(31, 132, 7, GOLD)}`,
      hat: `<path d="M31,45 Q60,35 89,45 L89,49 Q60,39 31,49 Z" fill="${GOLD}" ${st}/>`
    },
    ranger: {
      top: '#3f8f55', bottom: '#6b5236', boots: '#4a3723', cape: '#2f6e42',
      extra: `<path d="M37,133 h46 v5 h-46 Z" fill="#5b3f24" ${st}/><path d="M42,98 L78,134" stroke="#5b3f24" stroke-width="3"/>`,
      weapon: `<path d="M26,92 Q6,134 26,174" fill="none" stroke="${WOOD}" stroke-width="4" stroke-linecap="round"/><path d="M26,92 V174" stroke="#f4f0e4" stroke-width="1"/>`,
      hat: `<path d="M30,38 C38,14 82,12 92,34 L104,41 L28,41 Z" fill="#3f8f55" ${st}/><path d="M80,28 C92,8 104,6 108,10 C102,18 94,26 84,32 Z" fill="#f2efe6" ${st}/>`
    },
    rogue: {
      top: '#3b3f52', bottom: '#2c3040', boots: '#1f2230',
      extra: `<path d="M44,95 Q60,108 76,95 L78,103 Q60,115 42,103 Z" fill="#c23a4b" ${st}/><path d="M72,103 L84,126 L76,124 L72,112 Z" fill="#c23a4b" ${st}/>
        <rect x="37" y="133" width="46" height="5" fill="#8b6a3d" ${st}/>`,
      weapon: `<path d="M89,112 L92,120 L92,136 L86,136 L86,120 Z" fill="#eef3f8" ${st}/><rect x="83" y="135" width="12" height="3.5" fill="${GOLD}" ${st}/>` +
        mir(`<path d="M89,112 L92,120 L92,136 L86,136 L86,120 Z" fill="#eef3f8" ${st}/><rect x="83" y="135" width="12" height="3.5" fill="${GOLD}" ${st}/>`),
      hat: `<path d="M29,42 Q60,33 91,42 L91,49 Q60,40 29,49 Z" fill="#c23a4b" ${st}/><path d="M90,44 L104,52 L96,53 L101,62 L88,50 Z" fill="#c23a4b" ${st}/>`
    },
    monk: {
      top: '#ee8a2c', bottom: '#f4ecd8', boots: '#8b6a3d',
      extra: `<path d="M48,97 L60,118 L72,97" fill="none" stroke="#f4ecd8" stroke-width="4"/><rect x="37" y="131" width="46" height="7" fill="#7a2f2f" ${st}/><path d="M66,138 L70,156 L62,152 Z" fill="#7a2f2f" ${st}/>`,
      weapon: '', wraps: true,
      hat: `<path d="M30,43 Q60,34 90,43 L90,48 Q60,39 30,48 Z" fill="#f4ecd8" ${st}/>`
    },
    bard: {
      top: '#c8456b', bottom: '#3d4a78', boots: '#5b3f24',
      extra: `<path d="M48,97 Q60,110 72,97 L70,104 Q60,114 50,104 Z" fill="#fff" ${st}/><rect x="37" y="133" width="46" height="5" fill="${GOLD}" ${st}/>`,
      weapon: `<path d="M70,104 L92,138" stroke="${WOOD}" stroke-width="5" stroke-linecap="round"/><ellipse cx="90" cy="146" rx="13" ry="15" fill="#d99a4e" ${st}/>
        <circle cx="90" cy="145" r="4.5" fill="#5b3f24"/><path d="M72,105 L90,160" stroke="#fff" stroke-width=".7" opacity=".8"/>`,
      hat: `<path d="M28,36 C34,12 84,10 94,32 C80,40 44,42 28,36 Z" fill="#c8456b" ${st}/><path d="M34,30 C24,6 14,2 10,6 C16,16 22,26 30,34 Z" fill="#ffe58a" ${st}/>`
    }
  };

  function classBody(h, skin, key) {
    const o = OUTFITS[key], top = o.top, td = shade(top, 0.8);
    const sleeve = `<path d="M41,97 L27,106 L25,137 L37,139 L41,113 Z" fill="${top}" ${st}/>`;
    const hand = x => `<circle cx="${x}" cy="141" r="5.2" fill="${o.wraps ? '#f4ecd8' : skin}" ${st}/>`;
    let lower, torso = '';
    if (o.robe) {
      lower = `<ellipse cx="50" cy="180" rx="8" ry="4" fill="#4a3723" ${st}/><ellipse cx="70" cy="180" rx="8" ry="4" fill="#4a3723" ${st}/>
        <path d="M40,96 L80,96 L93,178 L27,178 Z" fill="${top}" ${st}/>
        <path d="M57,97 h6 V178 h-6 Z" fill="${o.trim}" stroke="${LINE}" stroke-width="1"/>
        <path d="M28,171 L92,171" stroke="${o.trim}" stroke-width="3.5"/><path d="M52,96 Q60,105 68,96" fill="${skin}" stroke="${LINE}" stroke-width="1.3"/>`;
    } else {
      lower = `<rect x="42" y="136" width="16" height="30" fill="${o.bottom}" ${st}/><rect x="62" y="136" width="16" height="30" fill="${o.bottom}" ${st}/>
        <path d="M41,160 h18 v19 q-9,4 -19,0 Z" fill="${o.boots}" ${st}/><path d="M61,160 h18 l1,19 q-10,4 -19,0 Z" fill="${o.boots}" ${st}/>`;
      torso = `<path d="M40,96 L80,96 L84,139 L36,139 Z" fill="${top}" ${st}/><path d="M52,96 Q60,104 68,96" fill="${skin}" stroke="${LINE}" stroke-width="1.3"/>
        <path d="M44,118 h32" stroke="${td}" stroke-width="1.4" opacity=".6"/>`;
    }
    const cape = o.cape ? `<path d="M36,98 L84,98 L99,170 Q60,182 21,170 Z" fill="${o.cape}" ${st}/>` : '';
    return `${cape}<rect x="54" y="84" width="12" height="14" fill="${skin}" ${st}/>
      ${lower}${torso}${sleeve}${mir(sleeve)}${o.extra || ''}${o.weapon || ''}${hand(31)}${hand(89)}`;
  }

  /* h: {id, gender:'m'|'f', hair, hairColor, eye, skin, cls}.  opts.cls previews another class. */
  function heroSVG(h, opts) {
    opts = opts || {};
    const cls = opts.cls !== undefined ? opts.cls : h.cls;
    const hc = lookup(HAIR_COLORS, h.hairColor), hd = shade(hc, 0.62);
    const eye = lookup(EYE_COLORS, h.eye), skin = lookup(SKINS, h.skin);
    const tie = h.gender === 'f' ? '#ff6f91' : '#4c7fe0';
    const body = cls && OUTFITS[cls] ? classBody(h, skin, cls) : plainBody(h, skin);
    const hat = cls && OUTFITS[cls] ? OUTFITS[cls].hat : '';
    return `<svg class="hero-svg" viewBox="0 -26 120 214" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="60" cy="183" rx="30" ry="5" fill="#000" opacity=".22"/>
      ${hairBack(h.hair, hc, hd)}${body}${face(h, skin, eye, hd)}${hairFront(h.hair, hc, hd, tie)}${hat}</svg>`;
  }

  /* ---------- dragons ---------- */
  const DRAGON_LOOKS = {
    dragon: { body: '#5fb354', belly: '#f3e6a6', wing: '#3f8a3c', eye: '#ffd23d' },
    earth: { body: '#a27a4a', belly: '#e6d0a6', wing: '#6f5534', eye: '#b6ff5c', deco: 'earth' },
    fire: { body: '#e65a31', belly: '#ffd67d', wing: '#a9331d', eye: '#fff36b', deco: 'fire' },
    water: { body: '#3d93dd', belly: '#d2f0ff', wing: '#2969ad', eye: '#c9fbff', deco: 'water' },
    wind: { body: '#7fd9c4', belly: '#f4fffa', wing: '#4fb19c', eye: '#ffffff', deco: 'wind' },
    super: { body: '#c43fd8', belly: '#ffd9f7', wing: '#7d2496', eye: '#ffe45c', deco: 'crown' },
    ultimate: { body: '#f0b62b', belly: '#fff5c9', wing: '#c2531e', eye: '#ff4d4d', deco: 'ultimate' },
    death: { body: '#3d3554', belly: '#8f88ab', wing: '#211b31', eye: '#7dffb3', deco: 'death' },
    ultima: { body: 'url(#ugrad)', belly: '#ffffff', wing: 'url(#ugrad2)', eye: '#ffffff', deco: 'ultima', line: '#2a1b4d' }
  };

  /* Painted dragons (2026-12-24, James: "We need the assets"). All nine kinds are painted since 2026-12-24 (second round). A kind listed here shows its picture art/dragon-<key>.webp; a kind not listed falls back to the drawn dragon below. */
  const DRAGON_ART = { dragon: 1, earth: 1, fire: 1, water: 1, wind: 1, super: 1, ultimate: 1, death: 1, ultima: 1 };
  /* pose 'b' = the battle picture (reared up, roaring) art/dragon-<key>-b.webp; no pose = the calm lair picture */
  function dragonSVG(key, pose) {
    if (DRAGON_ART[key]) return `<span class="dragon-svg dragon-pic${pose === 'b' ? ' battle' : ''}" data-k="${key}"><img src="art/dragon-${key}${pose === 'b' ? '-b' : ''}.webp" alt="" draggable="false"></span>`;
    const L = DRAGON_LOOKS[key] || DRAGON_LOOKS.dragon;
    const ln = L.line || '#2f2433';
    const s = `stroke="${ln}" stroke-width="3" stroke-linejoin="round"`;
    const wing = `<path d="M150,140 C100,30 30,30 14,84 C40,74 58,92 66,108 C54,112 44,130 44,152 C74,132 100,142 124,158 Z" fill="${L.wing}" ${s}/>
      <path d="M146,136 C110,80 70,70 20,84 M144,138 C110,110 80,110 48,146" fill="none" stroke="${ln}" stroke-width="2" opacity=".55"/>`;
    const flip = x => `<g transform="translate(400,0) scale(-1,1)">${x}</g>`;
    const horn = `<path d="M162,72 L138,14 L180,58 Z" fill="#f6efdc" ${s}/>`;
    const eyeOne = `<path d="M158,92 Q174,80 192,98 Q176,112 158,104 Z" fill="${L.eye}" ${s}/><ellipse cx="176" cy="98" rx="3.2" ry="8" fill="#16101c"/>
      <path d="M152,84 L194,92" stroke="${ln}" stroke-width="5" stroke-linecap="round"/>`;
    const leg = `<ellipse cx="148" cy="266" rx="30" ry="17" fill="${L.body}" ${s}/><path d="M124,272 l-5,10 l10,-5 M140,278 l-2,10 l9,-7 M158,278 l2,10 l7,-9" fill="#fff" stroke="${ln}" stroke-width="2"/>`;
    const arm = `<ellipse cx="126" cy="204" rx="15" ry="26" transform="rotate(18 126 204)" fill="${L.body}" ${s}/>`;
    let back = '', front = '', defs = '';

    if (L.deco === 'earth') front += `<path d="M120,176 l14,-22 l12,20 Z M250,160 l16,-20 l10,24 Z M186,150 l12,-16 l12,16 Z" fill="#7b6a58" ${s}/><path d="M40,270 l18,-26 l22,26 Z M330,272 l14,-20 l18,20 Z" fill="#8b7a66" ${s}/>`;
    if (L.deco === 'fire') back += `<path d="M330,150 C350,120 340,100 352,80 C366,104 380,120 366,152 Z" fill="#ffb02e" ${s}/><path d="M344,146 C352,130 350,118 356,106 C364,122 368,132 360,148 Z" fill="#fff36b"/>`
      , front += `<path d="M190,54 C186,36 196,28 200,14 C208,30 216,38 210,56 Z" fill="#ffb02e" ${s}/>`;
    if (L.deco === 'water') front += `<path d="M60,210 q10,-22 20,0 a10,10 0 0 1 -20,0 Z M318,96 q8,-18 16,0 a8,8 0 0 1 -16,0 Z M338,236 q7,-15 14,0 a7,7 0 0 1 -14,0 Z" fill="#bfeaff" ${s}/>`
      , back += `<path d="M196,58 C170,40 176,10 200,4 C224,10 230,40 204,58 Z" fill="#8fd0ff" ${s}/>`;
    if (L.deco === 'wind') front += `<path d="M34,200 q26,-26 52,-6 q-18,-4 -24,10 M316,120 q26,-22 50,-2 q-18,-6 -26,8 M300,250 q24,-18 44,0" fill="none" stroke="#e9fff8" stroke-width="5" stroke-linecap="round"/>`;
    if (L.deco === 'crown' || L.deco === 'ultimate' || L.deco === 'ultima')
      front += `<path d="M170,58 L166,22 L184,42 L200,12 L216,42 L234,22 L230,58 Z" fill="#ffd23d" ${s}/><circle cx="200" cy="44" r="6" fill="#ff4d6d" stroke="${ln}" stroke-width="2"/>`;
    if (L.deco === 'ultimate' || L.deco === 'ultima') back += `<g transform="translate(0,58) scale(1,.72)" opacity=".9">${wing}${flip(wing)}</g>`;
    if (L.deco === 'death') front += `<path d="M172,150 l6,14 l6,-14 M190,154 l6,14 l6,-14 M208,154 l6,14 l6,-14" fill="#fff" stroke="${ln}" stroke-width="2"/>
      <path d="M166,214 h68 M172,232 h56 M180,250 h40" stroke="#e9e4f5" stroke-width="5" stroke-linecap="round" opacity=".8"/>`;
    if (L.deco === 'ultima') {
      defs = `<defs><linearGradient id="ugrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5fa2"/><stop offset=".35" stop-color="#ffd23d"/><stop offset=".7" stop-color="#4be0c1"/><stop offset="1" stop-color="#6a7dff"/></linearGradient>
        <linearGradient id="ugrad2" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a7dff"/><stop offset=".5" stop-color="#b56bff"/><stop offset="1" stop-color="#ff5fa2"/></linearGradient></defs>`;
      back = `<ellipse cx="200" cy="40" rx="70" ry="16" fill="none" stroke="#fff6c9" stroke-width="7" opacity=".9"/>` + back;
    }

    return `<svg class="dragon-svg" viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${defs}
      <ellipse cx="200" cy="284" rx="140" ry="12" fill="#000" opacity=".25"/>
      ${back}${wing}${flip(wing)}
      <path d="M262,232 C330,250 384,214 372,150 L388,150 L366,120 L352,154 C356,190 330,206 282,196 Z" fill="${L.body}" ${s}/>
      ${leg}${flip(leg)}
      <ellipse cx="200" cy="204" rx="86" ry="72" fill="${L.body}" ${s}/>
      <ellipse cx="200" cy="218" rx="56" ry="52" fill="${L.belly}" stroke="${ln}" stroke-width="2"/>
      <path d="M152,200 h96 M148,220 h104 M154,240 h92" stroke="${ln}" stroke-width="1.6" opacity=".3"/>
      ${arm}${flip(arm)}
      ${horn}${flip(horn)}
      <ellipse cx="200" cy="108" rx="64" ry="54" fill="${L.body}" ${s}/>
      <ellipse cx="200" cy="132" rx="42" ry="27" fill="${L.belly}" stroke="${ln}" stroke-width="2"/>
      <ellipse cx="188" cy="122" rx="3.5" ry="5" fill="${ln}"/><ellipse cx="212" cy="122" rx="3.5" ry="5" fill="${ln}"/>
      <path d="M170,140 Q200,160 230,140" fill="none" stroke="${ln}" stroke-width="3" stroke-linecap="round"/>
      <path d="M178,145 l5,11 l5,-9 Z M212,147 l5,9 l5,-11 Z" fill="#fff" stroke="${ln}" stroke-width="1.6"/>
      ${eyeOne}${flip(eyeOne)}${front}</svg>`;
  }

  /* ---------- dungeon monsters (placeholder art) ---------- */
  function monsterSVG(key) {
    const ln = '#2f2433', s = `stroke="${ln}" stroke-width="3" stroke-linejoin="round"`;
    const eyes = (x1, x2, y, c) => `<ellipse cx="${x1}" cy="${y}" rx="9" ry="11" fill="#fff" ${s}/><ellipse cx="${x2}" cy="${y}" rx="9" ry="11" fill="#fff" ${s}/>
      <circle cx="${x1 + 2}" cy="${y + 2}" r="4.5" fill="${c || ln}"/><circle cx="${x2 - 2}" cy="${y + 2}" r="4.5" fill="${c || ln}"/>
      <path d="M${x1 - 12},${y - 15} l22,7 M${x2 + 12},${y - 15} l-22,7" stroke="${ln}" stroke-width="4" stroke-linecap="round"/>`;
    let body = '';
    if (key === 'slime') body = `<path d="M30,160 C20,110 60,50 100,50 C140,50 180,110 170,160 C150,176 50,176 30,160 Z" fill="#5fd6a0" ${s}/>
      <ellipse cx="74" cy="84" rx="14" ry="8" fill="#fff" opacity=".5"/>${eyes(80, 122, 118)}<path d="M84,144 Q100,156 118,144" fill="none" ${s}/>`;
    else if (key === 'bat') body = `<path d="M100,96 C70,50 30,56 8,84 C30,82 34,100 40,112 C52,100 62,108 70,122 Z" fill="#6a4fa8" ${s}/>
      <path d="M100,96 C130,50 170,56 192,84 C170,82 166,100 160,112 C148,100 138,108 130,122 Z" fill="#6a4fa8" ${s}/>
      <path d="M76,70 L70,40 L92,62 Z M124,70 L130,40 L108,62 Z" fill="#8a6fd0" ${s}/><ellipse cx="100" cy="106" rx="36" ry="40" fill="#8a6fd0" ${s}/>
      ${eyes(86, 114, 98, '#d23b3b')}<path d="M90,122 l5,10 l5,-10 l5,10 l5,-10" fill="#fff" stroke="${ln}" stroke-width="2"/>`;
    else if (key === 'shroom') body = `<path d="M70,110 h60 l10,58 q-40,14 -80,0 Z" fill="#f4e6c8" ${s}/>
      <path d="M22,112 C22,54 60,28 100,28 C140,28 178,54 178,112 C150,124 50,124 22,112 Z" fill="#e2554f" ${s}/>
      <circle cx="64" cy="70" r="12" fill="#fff"/><circle cx="118" cy="56" r="14" fill="#fff"/><circle cx="150" cy="92" r="9" fill="#fff"/>${eyes(86, 116, 134)}`;
    else if (key === 'ghost') body = `<path d="M44,170 C36,90 52,34 100,34 C148,34 164,90 156,170 L138,154 L120,172 L100,154 L80,172 L62,154 Z" fill="#e9f2ff" ${s}/>
      ${eyes(84, 116, 90, '#3d93dd')}<ellipse cx="100" cy="122" rx="9" ry="12" fill="${ln}"/>
      <path d="M160,96 v34" stroke="${ln}" stroke-width="3"/><rect x="148" y="128" width="24" height="30" rx="5" fill="#ffd23d" ${s}/><circle cx="160" cy="143" r="16" fill="#ffd23d" opacity=".3"/>`;
    else body = `<rect x="52" y="76" width="96" height="84" rx="12" fill="#8d8fa3" ${s}/><rect x="14" y="84" width="34" height="62" rx="10" fill="#7a7c90" ${s}/><rect x="152" y="84" width="34" height="62" rx="10" fill="#7a7c90" ${s}/>
      <rect x="62" y="158" width="30" height="26" rx="6" fill="#7a7c90" ${s}/><rect x="108" y="158" width="30" height="26" rx="6" fill="#7a7c90" ${s}/>
      <rect x="64" y="22" width="72" height="60" rx="10" fill="#a3a5b8" ${s}/><rect x="76" y="44" width="48" height="14" rx="4" fill="${ln}"/><circle cx="88" cy="51" r="5" fill="#ff5f5f"/><circle cx="112" cy="51" r="5" fill="#ff5f5f"/>
      <path d="M100,96 l14,16 l-14,16 l-14,-16 Z" fill="#6fd3ff" ${s}/><path d="M60,100 l14,8 M140,120 l-12,10 M70,140 l10,-6" stroke="${ln}" stroke-width="2"/>`;
    return `<svg class="monster-svg" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><ellipse cx="100" cy="182" rx="70" ry="9" fill="#000" opacity=".25"/>${body}</svg>`;
  }

  /* drawn (older) art for the three mage paths: the mage outfit in another cloth colour */
  OUTFITS.wmage = Object.assign({}, OUTFITS.mage, { top: '#eef0f7' }); OUTFITS.dmage = Object.assign({}, OUTFITS.mage, { top: '#2b2340' }); OUTFITS.rmage = Object.assign({}, OUTFITS.mage, { top: '#b3312f' });
  window.Art = { DRAGON_ART, HAIR_COLORS, EYE_COLORS, SKINS, HAIR_STYLES, heroSVG, dragonSVG, monsterSVG, CLASS_KEYS: Object.keys(OUTFITS) };
})();
