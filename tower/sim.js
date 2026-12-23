/* H9 Tower: tower drawing and the "play a day" simulation (canvas, original art). */
(function () {
  'use strict';
  const ROOM_W = 150, RW = ROOM_W, RH = 72, LW = 84, SLOTS = 8, LX = RW * 4, TW = RW * SLOTS + LW, GROUND = 46, ROOF = 120, CARS = 3;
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
    observatory: { name: 'Observatory', wall: '#1c1846', acc: '#b9a4ff', win: [[17, 23.5]], stay: [4, 7], lm: 1 },
    skyrest: { name: 'Sky restaurant', wall: '#1a2346', acc: '#f0b85a', win: [[12, 14], [18, 23.5]], stay: [6, 9], lm: 1 },
    themepark: { name: 'Indoor theme park', wall: '#9fdcf4', acc: '#e8553a', win: [[10, 20]], stay: [7, 11], lm: 1, w: 2 },
    ballroom: { name: 'Imperial ballroom', wall: '#7a1f34', acc: '#e8b923', win: [[18.5, 23.5]], stay: [8, 11], lm: 1, w: 2 },
    /* James 2026-12-22: the second rarest place a player can create, and very good. Conditions are in tower.js (rareLock) */
    academy: { name: 'Habit 9 Academy', wall: '#24407f', acc: '#e8b923', win: [[9, 12], [13.5, 21]], stay: [7, 10], lm: 1, w: 2, rare: 1, lv: 5 },
    /* James 2026-12-22: the rarest place in the game */
    jamesoffice: { name: 'Mr. James’s Office', wall: '#17493c', acc: '#e8b923', win: [[9, 12.5], [13.5, 19]], stay: [6, 9], lm: 1, w: 2, rare: 2, lv: 5 }
  };
  /* Phase 10: seven more businesses, each with a behaviour of its own. GUESS: every name and number */
  const MORE = {
    store: { name: 'Convenience store', wall: '#e9f4ee', acc: '#2f9a5a', win: [[6, 9], [12, 13.5], [17, 23.9]], stay: [2, 3] },
    icecream: { name: 'Ice cream shop', wall: '#ffd9e6', acc: '#e8609a', win: [[12, 21]], stay: [3, 5] },
    florist: { name: 'Florist', wall: '#dfeedd', acc: '#4a8a5a', win: [[9, 19]], stay: [2, 4] },
    fastfood: { name: 'Fast food', wall: '#ffe08a', acc: '#d2321f', win: [[11, 14], [17, 23.5]], stay: [3, 5] },
    apartment: { name: 'Apartment', wall: '#e8d8c0', acc: '#a0764a', win: [[6, 24]], stay: [30, 40] },
    pcbang: { name: 'PC bang', wall: '#1f2a4a', acc: '#2fb8f0', win: [[13, 23.7]], stay: [9, 14] },
    bowling: { name: 'Bowling alley', wall: '#26406a', acc: '#f2933a', win: [[14, 23]], stay: [9, 13], w: 2 }
  };
  /* Rooms unlocked by tower stars (James 2026-12-20: two new, slightly better rooms per star, up to a wedding hall at five). GUESS: every name and number */
  const STARROOMS = {
    bakery: { name: 'Bakery', wall: '#f3e2c0', acc: '#c98a3a', win: [[6.5, 10], [15, 18]], stay: [3, 5], star: 1 },
    karaoke: { name: 'Karaoke room', wall: '#3a2350', acc: '#d94fd0', win: [[18, 23.5]], stay: [6, 9], star: 1 },
    sushi: { name: 'Sushi bar', wall: '#e8dcc6', acc: '#b03a2e', win: [[11.5, 14], [18, 21.5]], stay: [5, 8], star: 2 },
    spa: { name: 'Spa', wall: '#d6ebe6', acc: '#2f9c8f', win: [[10, 21]], stay: [10, 14], star: 2 },
    gallery: { name: 'Art gallery', wall: '#f2f2ee', acc: '#4a4f5c', win: [[10, 19]], stay: [5, 8], star: 3 },
    pool: { name: 'Rooftop pool', wall: '#bfe6f5', acc: '#1e88d0', win: [[9, 19]], stay: [6, 9], star: 3 },
    concert: { name: 'Concert hall', wall: '#2a1f33', acc: '#c9a13a', win: [[18.5, 22.5]], stay: [8, 11], star: 4 },
    penthouse: { name: 'Penthouse suite', wall: '#e9e2d2', acc: '#8a6a2a', win: [[17, 23]], stay: [30, 40], star: 4 },
    wedding: { name: 'Wedding hall', wall: '#f6eef0', acc: '#c97f9a', win: [[11, 15], [17, 21]], stay: [9, 12], star: 5 },
    lounge: { name: 'Sky lounge', wall: '#1f2a44', acc: '#e0b04a', win: [[17, 23.5]], stay: [6, 9], star: 5 }
  };
  const ALL = Object.assign({}, TYPES, MORE, STARROOMS, LANDMARKS);
  const low = t => (ALL[t].rare ? ALL[t].name : ALL[t].name.toLowerCase());      // a name inside a sentence; the Academy keeps its capitals
  /* groups in the Build window */
  const BUILD_KINDS = { all: ['All', []], food: ['🍽️ Food', ['cafe', 'restaurant', 'icecream', 'fastfood', 'bakery', 'sushi', 'lounge']], shops: ['🛍️ Shops', ['shop', 'bookshop', 'store', 'florist']], fun: ['🎉 Fun', ['arcade', 'cinema', 'pcbang', 'bowling', 'karaoke', 'gallery', 'concert', 'wedding', 'lounge']], live: ['🏠 Stay and work', ['office', 'hotel', 'apartment', 'penthouse']], health: ['💚 Health', ['gym', 'spa', 'pool']] };
  /* The wedding hall, the bowling alley and two landmarks are two spaces wide. A hall from an older save with no space beside it stays narrow (r.narrow). */
  ALL.wedding.w = 2;
  const spanOf = r => (ALL[r.type].w === 2 && !r.narrow ? 2 : 1), covers = (r, f, s) => r.floor === f && s >= r.slot && s < r.slot + spanOf(r), roomAt = (rooms, f, s) => rooms.find(r => covers(r, f, s));
  /* is there room for this type here? A wide room must stay on one side of the lifts */
  const fits = (rooms, type, f, s) => { const n = ALL[type] && ALL[type].w || 1; if (s < 0 || s + n > SLOTS || (n === 2 && s % 4 === 3)) return false; for (let k = 0; k < n; k++) if (roomAt(rooms, f, s + k)) return false; return true; };
  const beside = (a, b) => a.floor === b.floor && (a.slot < 4) === (b.slot < 4) && (a.slot + spanOf(a) === b.slot || b.slot + spanOf(b) === a.slot);
  const above = (a, b) => Math.abs(a.floor - b.floor) === 1 && a.slot < b.slot + spanOf(b) && b.slot < a.slot + spanOf(a);
  /* Money rules. GUESS: every number here. cost, pay per visitor, upkeep per day, noise (1 noisy, -1 needs quiet), busy factor for spring / summer / fall / winter */
  const ECON = { cafe: [300, 2.5, 10, 0, [1.1, 0.9, 1.1, 1.3]], shop: [350, 2.5, 12, 0, [1, 1, 1.1, 1.5]], bookshop: [350, 3, 12, -1, [1, 0.8, 1.4, 1.2]], office: [450, 8, 20, -1, [1, 1, 1, 1]],
    gym: [450, 4, 25, 1, [1.4, 1.1, 0.8, 1]], restaurant: [500, 5, 30, 0, [1.1, 1, 1.3, 1.1]], arcade: [500, 5, 30, 1, [1, 1.5, 0.9, 1.1]], hotel: [600, 14, 40, -1, [1.1, 1.5, 0.9, 0.8]], cinema: [700, 7, 50, 1, [0.9, 1.3, 1, 1.3]],
    bakery: [800, 6, 35, 0, [1.1, 0.9, 1.2, 1.3]], karaoke: [850, 8, 45, 1, [1, 1.2, 1, 1.3]], sushi: [1000, 9, 55, 0, [1.1, 1.3, 1, 1]], spa: [1100, 16, 60, -1, [1, 0.9, 1.2, 1.5]],
    gallery: [1300, 11, 60, -1, [1.3, 1, 1.3, 0.9]], pool: [1400, 12, 80, 1, [1.1, 1.6, 0.8, 0.5]], concert: [1700, 14, 110, 1, [1, 1.1, 1.3, 1.3]], penthouse: [1900, 34, 110, -1, [1.1, 1.5, 1, 0.9]],
    wedding: [2600, 22, 170, 1, [1.6, 1, 1.4, 0.8]], lounge: [2400, 20, 140, 0, [1, 1.4, 1.1, 1.2]],
    store: [350, 3, 15, 0, [1, 1.1, 1, 1.1]], icecream: [400, 3, 18, 0, [1.1, 1.9, 0.8, 0.4]], florist: [400, 5, 18, 0, [1.6, 1, 0.9, 0.9]], fastfood: [450, 3, 30, 0, [1, 1.1, 1, 1.1]], apartment: [650, 20, 24, -1, [1, 1, 1, 1]], pcbang: [700, 7, 40, 0, [0.9, 1.2, 0.9, 1.3]], bowling: [1200, 6.5, 85, 1, [1, 0.9, 1.1, 1.4]],
    skyrest: [0, 4, 0, 0, [1.1, 1.2, 1.1, 1.2]], themepark: [0, 3.5, 0, 0, [1.2, 1.5, 1, 0.8]], ballroom: [0, 5, 0, 0, [1.1, 1, 1.2, 1.5]], academy: [0, 6, 0, 0, [1.3, 1, 1.4, 1.2]], jamesoffice: [0, 15, 0, 0, [1.2, 1.1, 1.2, 1.2]],
    garden: [0, 4, 0, 0, [1.5, 1.3, 1, 0.5]], aquarium: [0, 4, 0, 0, [1, 1.4, 1, 1.1]], observatory: [0, 4, 0, 0, [1, 1.1, 1.2, 1.4]] };
  for (const k in ECON) { const e = ECON[k]; Object.assign(ALL[k], { cost: e[0], price: e[1], upkeep: e[2], noise: e[3], seas: e[4] }); }
  const UPG = { cafe: { minor: ['New menu', 'Better coffee beans'], major: ['Bigger counter and seating', 'Designer interior'] }, restaurant: { minor: ['New menu', 'Dessert cart'], major: ['New chef and dining room', 'Grand dining room'] },
    shop: { minor: ['Window display', 'Sale signs'], major: ['More shelves', 'Flagship store'] }, bookshop: { minor: ['New arrivals table', 'Reading corner'], major: ['More bookcases', 'Grand library look'] },
    arcade: { minor: ['New game', 'Prize counter'], major: ['More machines', 'Neon mega arcade'] }, hotel: { minor: ['Fresh linen', 'Room service'], major: ['Deluxe room', 'Luxury suite'] },
    bakery: { minor: ['Fresh pastries', 'Cake display'], major: ['Stone oven', 'Master baker'] }, karaoke: { minor: ['New songs', 'Tambourines'], major: ['More rooms', 'Party stage'] }, sushi: { minor: ['Seasonal fish', 'Sake list'], major: ['Longer counter', 'Master chef'] },
    spa: { minor: ['Scented oils', 'Tea corner'], major: ['Sauna', 'Grand bath house'] }, gallery: { minor: ['New exhibit', 'Audio guide'], major: ['Sculpture room', 'Famous collection'] }, pool: { minor: ['Sun beds', 'Juice bar'], major: ['Bigger pool', 'Resort deck'] },
    concert: { minor: ['New programme', 'Better lights'], major: ['More seats', 'Grand stage'] }, penthouse: { minor: ['Fresh flowers', 'Butler service'], major: ['Private terrace', 'Royal suite'] }, wedding: { minor: ['Flower arch', 'String quartet'], major: ['Banquet tables', 'Grand ballroom'] }, lounge: { minor: ['Live piano', 'Signature drinks'], major: ['Window seats', 'Skyline terrace'] },
    cinema: { minor: ['Popcorn stand', 'New film'], major: ['Colour screen', 'Premium seats'] }, gym: { minor: ['New weights', 'Juice bar'], major: ['More machines', 'Full fitness club'] }, office: { minor: ['Coffee machine', 'Faster computers'], major: ['More desks', 'Head office'] },
    store: { minor: ['Hot noodles', 'Self-checkout'], major: ['More fridges', 'Food corner'] }, icecream: { minor: ['Bubble tea', 'New flavors'], major: ['Seating corner', 'Giant cones'] }, florist: { minor: ['Bouquets', 'Gift cards'], major: ['More flowers', 'Flower wall'] }, fastfood: { minor: ['Combo meals', 'Milkshakes'], major: ['More tables', 'Bigger kitchen'] },
    apartment: { minor: ['Fresh paint', 'Fast internet'], major: ['Living room', 'Family home'] }, pcbang: { minor: ['Hot snacks', 'Faster PCs'], major: ['Second row', 'Comfy chairs'] }, bowling: { minor: ['New balls', 'Nachos'], major: ['Score screens', 'Party corner'] } };
  /* The five levels of every business (levels 4 and 5 since phase 8; rooms from older saves keep the level they have) */
  const GRADES = { cafe: ['Coffee counter', 'Cozy café', 'Specialty coffee shop', 'Designer café', 'Panorama lounge'], restaurant: ['Small diner', 'Family restaurant', 'Grand dining room', 'Designer kitchen', 'Skyline restaurant'],
    shop: ['Corner shop', 'Bigger shop', 'Flagship store', 'Fashion boutique', 'Luxury gallery'], bookshop: ['Book corner', 'Bookshop', 'Grand bookshop', 'Reading house', 'Royal library'], arcade: ['Three machines', 'Game room', 'Neon arcade', 'Racing arcade', 'Game palace'],
    hotel: ['Guest room', 'Standard room', 'Deluxe room', 'Executive suite', 'Presidential penthouse'], cinema: ['Black and white cinema', 'Colour cinema', 'Premium cinema', 'Giant screen', 'Movie palace'], gym: ['Training room', 'Gym', 'Fitness club', 'Power studio', 'Sky fitness and pool'],
    office: ['Two desks', 'Office', 'Head office', 'Creative studio', 'Executive floor'], bakery: ['Bread counter', 'Bakery', 'Stone-oven bakery', 'Cake studio', 'Royal patisserie'], karaoke: ['Karaoke room', 'Party room', 'Karaoke stage', 'Pop studio', 'Star lounge'],
    sushi: ['Sushi counter', 'Sushi bar', 'Sushi house', 'Long counter', 'Ocean sushi hall'], spa: ['Hot tub room', 'Spa', 'Bath house', 'Forest spa', 'Sky spa'], gallery: ['Picture room', 'Gallery', 'Art collection', 'Modern art hall', 'Grand museum hall'], pool: ['Small pool', 'Pool deck', 'Garden pool', 'Lagoon pool', 'Sunset resort'],
    concert: ['Piano stage', 'Concert hall', 'Grand concert hall', 'Live arena', 'Royal opera'], penthouse: ['Penthouse', 'Family penthouse', 'Royal suite', 'Garden penthouse', 'Night sky palace'], wedding: ['Wedding room', 'Banquet hall', 'Flower ballroom', 'White palace', 'Crystal ballroom'], lounge: ['Window bar', 'Sky lounge', 'Piano lounge', 'Neon sky bar', 'Golden sky club'],
    store: ['Corner store', 'Open 24 hours', 'Super store', 'City market', 'Fine food market'], icecream: ['Ice cream counter', 'Ice cream shop', 'Sundae parlor', 'Bubble tea bar', 'Dessert palace'], florist: ['Flower stand', 'Flower shop', 'Flower house', 'Flower studio', 'Glass greenhouse'], fastfood: ['Burger counter', 'Burger place', 'Burger kitchen', 'Burger studio', 'Panorama diner'],
    apartment: ['One-room flat', 'City apartment', 'Family home', 'Designer home', 'Dream home'], pcbang: ['Four computers', 'PC bang', 'Gaming lounge', 'Red zone', 'E-sports stage'], bowling: ['Four lanes', 'Bowling alley', 'Bowling center', 'Night bowling', 'Royal bowling club'] };
  /* Upgrades do different things. Major: 2 more seats, 3 trained staff, 4 higher quality, 5 premium guests. Minor: by kind. GUESS: every number */
  const KINDS = { pull: { pull: 1.14, txt: 'draws more visitors' }, pay: { pay: 1.12, txt: 'people spend 12% more' }, quick: { stay: 0.8, txt: 'faster service, shorter queues' }, good: { sat: 0.09, txt: 'happier customers, who come back' }, seats: { seats: 1.25, txt: '25% more places' }, season: { slow: 0.5, txt: 'slow seasons hurt only half as much' } };
  const MINOR = { cafe: ['pull', 'quick'], restaurant: ['season', 'pay'], shop: ['pull', 'pay'], bookshop: ['pull', 'seats'], arcade: ['pull', 'good'], hotel: ['good', 'pay'], bakery: ['pull', 'pay'], karaoke: ['pull', 'good'], sushi: ['season', 'pay'], spa: ['good', 'season'], gallery: ['pull', 'pay'], pool: ['seats', 'pay'],
    concert: ['pull', 'good'], penthouse: ['good', 'pay'], wedding: ['good', 'pay'], lounge: ['pull', 'pay'], cinema: ['pay', 'pull'], gym: ['quick', 'pay'], office: ['good', 'pay'], store: ['pay', 'quick'], icecream: ['season', 'pull'], florist: ['pull', 'pay'], fastfood: ['pay', 'pull'], apartment: ['good', 'pay'], pcbang: ['pay', 'good'], bowling: ['good', 'pay'] };
  const MAJOR = [null, null, { icon: '🪑', name: 'More places', txt: 'More people fit inside at the same time.' }, { icon: '⏱️', name: 'Trained staff', txt: 'Every visit is 15% quicker, so queues are shorter.' }, { icon: '💎', name: 'Higher quality', txt: 'Happier customers and a clearly higher price.' }, { icon: '👑', name: 'Premium guests', txt: 'Wealthy guests look for it, and slow seasons hurt only half as much.' }];
  const LEVELS = { pay: [0, 1, 1.3, 1.7, 2.2, 2.8], up: [0, 1, 1.5, 2.2, 3.2, 4.4], pull: [0, 1, 1.5, 2.1, 2.6, 3.1], seats: [0, 1, 1.4, 1.9, 2.2, 2.5], cost: [0, 0.8, 1.2, 2.4, 4], sat: [0, 0, 0.12, 0.24, 0.32, 0.38] };
  function fxOf(r) {
    const f = { pay: 1, pull: 1, stay: r.level >= 3 && !LANDMARKS[r.type] ? 0.85 : 1, sat: LEVELS.sat[r.level], seats: 1, slow: r.level >= 5 ? 0.5 : 1 }, m = r.minors || 0, K = MINOR[r.type]; if (!K) return f;
    for (let i = 0; i < Math.min(m, 2); i++) { const k = KINDS[K[i]]; f.pay *= (k.pay || 1.03); f.pull *= (k.pull || 1.04); f.stay *= k.stay || 1; f.sat += k.sat || 0.03; f.seats *= k.seats || 1; if (k.slow) f.slow *= k.slow; } return f;
  }
  const SEASONS = ['Spring', 'Summer', 'Fall', 'Winter'];
  /* The weather (James 2026-12-23). like: how much more or less each kind of room is wanted (his "medium": about 30 to 50% more). mood: added to how much people enjoy a visit. crowd: share of the people from the street who still come.
     stay: chance that somebody who wanted to leave stays for one more stop. calm: patience at the lift. bed: chance to stay the night. hot: chance to want a hot meal at any hour. GUESS: every number, tuned with tests/wx.js */
  const WEATHER = {
    sunny: { icon: '☀️', name: 'Sunny', mood: 0.06, calm: 1.1, like: { icecream: 1.5, garden: 1.5, pool: 1.5, cinema: 0.85, bookshop: 0.85 }, col: '#d98a12', does: 'People are happy. They want ice cream, a garden or a swim.', up: 'Just right for a sunny day.', dn: 'It is too sunny to sit inside here.' },
    normal: { icon: '🌤️', name: 'Normal', like: null, col: '#4a86c0', does: 'An ordinary day. The weather changes nothing.' },
    dust: { icon: '😷', name: 'Air dust', mood: -0.07, calm: 0.85, stay: 0.35, like: { spa: 1.5, cinema: 1.5, cafe: 1.5, garden: 0.6, icecream: 0.8, pool: 0.85, themepark: 0.8 }, col: '#8f7440', does: 'People are grumpy and stay inside. They want a spa, a film or a cafe.', up: 'The air in here is so much cleaner.', dn: 'Not on a dusty day like this.' },
    rain1: { icon: '🌧️', name: 'Light rain', mood: 0.02, calm: 1.2, like: { cafe: 1.5, bookshop: 1.5, bakery: 1.5, garden: 0.7, icecream: 0.75, pool: 0.85 }, col: '#4d7396', does: 'People are calm. They want a cafe, a book or fresh bread.', up: 'The perfect place on a rainy day.', dn: 'Not what I want on a rainy day.' },
    rain2: { icon: '⛈️', name: 'Heavy rain', mood: -0.02, crowd: 0.8, stay: 0.55, like: { restaurant: 1.5, arcade: 1.5, cinema: 1.5, garden: 0.55, icecream: 0.6, pool: 0.8, themepark: 0.75 }, col: '#33466e', does: 'Fewer people come, but they stay longer. They want a restaurant, an arcade or a film.', up: 'I am staying here until the rain stops.', dn: 'Not what I want in this storm.' },
    snow1: { icon: '🌨️', name: 'Light snow', mood: 0.06, calm: 1.06, like: { cafe: 1.5, bakery: 1.5, florist: 1.5, icecream: 0.65, garden: 0.8, pool: 0.7 }, col: '#4f8fc2', does: 'People are excited. They want a cafe, a bakery or flowers.', up: 'Snow outside and warm in here. Lovely!', dn: 'It is too cold for this today.' },
    snow2: { icon: '☃️', name: 'Heavy snow', mood: 0, crowd: 0.78, hot: 0.22, bed: 0.25, stay: 0.25, like: { restaurant: 1.5, fastfood: 1.5, hotel: 1.5, spa: 1.5, icecream: 0.5, garden: 0.55, pool: 0.6, themepark: 0.7 }, col: '#3a6c9e', does: 'Fewer people come. They want hot food, a hotel bed or a spa.', up: 'So warm in here. I do not want to go back out.', dn: 'It is much too cold for this.' }
  };
  const wxOf = k => WEATHER[k] || WEATHER.normal, wxLike = (k, type) => { const l = wxOf(k).like; return (l && l[type]) || 1; };
  /* Cooking styles for a restaurant, chosen at the New chef upgrade (James 2026-12-20). GUESS: names, colours, best season and the +20% */
  const STYLES = { italian: { name: 'Italian', sign: 'Trattoria', acc: '#2e8b57', menu: 'Pasta and risotto', best: 2 }, fine: { name: 'Fine dining', sign: 'Fine Dining', acc: '#4a235a', menu: 'Tasting menu', best: 3 },
    burger: { name: 'Burger', sign: 'Burger Bar', acc: '#d35400', menu: 'Burgers and shakes', best: 1 }, pizza: { name: 'Pizza', sign: 'Pizzeria', acc: '#b03a2e', menu: 'Wood-fired pizza', best: 0 }, seafood: { name: 'Seafood', sign: 'Seafood Grill', acc: '#1f7a9c', menu: 'Catch of the day', best: 1 },
    korean: { name: 'Korean', sign: 'Korean BBQ', acc: '#c0392b', menu: 'Grilled beef and stews', best: 3 }, chinese: { name: 'Chinese', sign: 'Golden Wok', acc: '#d4a017', menu: 'Dumplings and noodles', best: 0 } };
  /* What a shop sells, a free first choice from level 2. who: visitors who like it more. GUESS: every name and number */
  const WARES = { fashion: { name: 'Clothing', sign: 'Fashion House', acc: '#c2417a', menu: 'For wealthy shoppers and couples', best: 2, icon: '👗', who: { shopper: 1.3, couple: 1.3 } }, gadgets: { name: 'Electronics', sign: 'Gadget World', acc: '#2f6fd0', menu: 'For students, gamers and business travelers', best: 3, icon: '🎧', who: { student: 1.3, gamer: 2, traveler: 2 } },
    toys: { name: 'Toys', sign: 'Toy Box', acc: '#f28c28', menu: 'For families and tourists', best: 3, icon: '🧸', who: { family: 2.4, tourist: 1.2 } }, jewelry: { name: 'Jewelry', sign: 'Jeweler', acc: '#8a6ad8', menu: 'For wealthy shoppers and stars', best: 0, icon: '💎', who: { shopper: 1.45, celebrity: 2, couple: 1.2 } }, pets: { name: 'Pet shop', sign: 'Pet Corner', acc: '#3f9a6a', menu: 'For families, students and older visitors', best: 1, icon: '🐶', who: { family: 1.8, elder: 2, student: 1.2 } } };
  const STYLED = { restaurant: STYLES, shop: WARES }, styleOf = r => (STYLED[r.type] && STYLED[r.type][r.style]) || null, wareOf = (r, key) => (r.type === 'shop' && WARES[r.style] && WARES[r.style].who[key]) || 1;
  /* Store names (James 2026-12-20: more than 21 names, each with a slight effect, three offered at random). GUESS: every word and number.
     fx: pay = money per visitor, vis = pull on visitors, up = running cost, wear = how fast the condition drops, fix = repair cost, maj = major update cost, seas = [season, pull], quiet = ignores noisy neighbours, rep0 = starting reputation, noslow = no slow season */
  const NAMES = {
    golden: ['Golden', { pay: 1.06 }, 'earns 6% more per visitor'], royal: ['Royal', { pay: 1.1, up: 1.15 }, 'earns 10% more per visitor, costs 15% more to run'], budget: ['Budget', { up: 0.75, pay: 0.96 }, 'costs 25% less to run, earns 4% less per visitor'],
    cozy: ['Cozy', { vis: 1.06 }, 'draws 6% more visitors'], famous: ['Famous', { vis: 1.1, wear: 1.25 }, 'draws 10% more visitors, wears out faster'], sturdy: ['Sturdy', { wear: 0.6 }, 'wears out much slower'],
    sparkling: ['Sparkling', { fix: 0.5 }, 'cleaning and repairs cost half'], smart: ['Smart', { maj: 0.9 }, 'major updates cost 10% less'], quiet: ['Quiet', { quiet: 1 }, 'not bothered by noisy neighbours'],
    blossom: ['Blossom', { seas: [0, 1.12] }, 'draws 12% more visitors in spring'], sunny: ['Sunny', { seas: [1, 1.12] }, 'draws 12% more visitors in summer'], harvest: ['Harvest', { seas: [2, 1.12] }, 'draws 12% more visitors in fall'], snowy: ['Snowy', { seas: [3, 1.12] }, 'draws 12% more visitors in winter'],
    lucky: ['Lucky', { pay: 1.03, vis: 1.03 }, 'a little more of everything: 3% more visitors and money'], family: ['Family', { vis: 1.08, pay: 0.97 }, 'draws 8% more visitors, earns 3% less per visitor'], deluxe: ['Deluxe', { pay: 1.08, vis: 0.96 }, 'earns 8% more per visitor, draws 4% fewer visitors'],
    thrifty: ['Thrifty', { up: 0.85 }, 'costs 15% less to run'], grand: ['Grand', { vis: 1.05, up: 1.08 }, 'draws 5% more visitors, costs 8% more to run'], friendly: ['Friendly', { rep0: 72 }, 'starts with a better reputation'],
    classic: ['Classic', { wear: 0.8, pay: 1.02 }, 'wears out slower, earns 2% more per visitor'], modern: ['Modern', { maj: 0.94, vis: 1.03 }, 'major updates cost 6% less, draws 3% more visitors'], central: ['Central', { vis: 1.04, pay: 1.02 }, 'draws 4% more visitors, earns 2% more per visitor'],
    hidden: ['Hidden Gem', { pay: 1.12, vis: 0.94 }, 'earns 12% more per visitor, draws 6% fewer visitors'], evergreen: ['Evergreen', { noslow: 1 }, 'never has a slow season']
  };
  const nfx = r => (NAMES[r.nm] && NAMES[r.nm][1]) || {};
  const econ = { SAL: 100, TOP: 5, SEASONS, WEATHER, wxOf, wxLike, UPG, GRADES, KINDS, MINOR, MAJOR, fxOf, gradeOf: (type, level) => (GRADES[type] ? GRADES[type][level - 1] : ALL[type].name), STYLES, WARES, STYLED, styleOf, NAMES,
    label: r => { const St = styleOf(r), base = St ? St.sign : ALL[r.type].name; return NAMES[r.nm] ? NAMES[r.nm][0] + ' ' + base.replace(/ room$/, '') : base; },
    /* condition (James 2026-12-20: students look after the room now and then for a minor cost). GUESS: every number */
    wear: (r, visits) => Math.round((6 + Math.min(8, (visits || 0) / 12)) * (nfx(r).wear || 1)),
    repairCost: r => Math.round(50 * r.level * (nfx(r).fix || 1)),
    condOf: r => (r.cond === undefined || LANDMARKS[r.type] ? 100 : r.cond),            // landmarks never wear out
    minorCost: () => 100,                                            // one point of salary (James: a single point can buy a minor update)
    majorCost: r => Math.round(ALL[r.type].cost * LEVELS.cost[r.level] * (nfx(r).maj || 1) / 10) * 10,
    priceOf: r => Math.round(ALL[r.type].price * LEVELS.pay[r.level] * fxOf(r).pay * (nfx(r).pay || 1) * 10) / 10,
    upkeepOf: r => Math.round(ALL[r.type].upkeep * LEVELS.up[r.level] * (nfx(r).up || 1)),
    /* how strongly a room pulls visitors: level, minor updates, season and where it sits */
    appeal(r, season, rooms, gold) {
      const T = ALL[r.type], notes = []; const F = fxOf(r); let m = LEVELS.pull[r.level] * F.pull;
      const add = (k, txt) => { m *= k; notes.push((k >= 1 ? '+' : '−') + Math.round(Math.abs(k - 1) * 100) + '% ' + txt); };
      const N = nfx(r), word = NAMES[r.nm] ? 'the name ' + NAMES[r.nm][0] : '', cd = r.cond === undefined ? 100 : r.cond;
      if (T.seas[season] !== 1 && !(N.noslow && T.seas[season] < 1)) add(T.seas[season] < 1 ? 1 - (1 - T.seas[season]) * F.slow : T.seas[season], SEASONS[season].toLowerCase() + ' season');
      if (N.vis) add(N.vis, word); if (N.seas && N.seas[0] === season) add(N.seas[1], word + ' in ' + SEASONS[season].toLowerCase());
      if (cd < 30) add(0.7, 'run-down, needs a clean and repair'); else if (cd < 60) add(0.9, 'worn, needs a clean and repair');
      const St = styleOf(r); if (St && St.best === season) add(1.2, r.type === 'shop' ? 'the best season for ' + St.name.toLowerCase() : St.name.toLowerCase() + ' food in ' + SEASONS[season].toLowerCase());
      const rk = 0.76 + 0.4 * (r.rep === undefined ? 60 : r.rep) / 100; if (Math.abs(rk - 1) > 0.02) add(rk, 'reputation');
      for (const n of rooms) {
        if (n === r) continue;
        const side = beside(n, r), vert = above(n, r);
        if (!side && !vert) continue; const N = ALL[n.type];
        if (T.noise < 0 && N.noise > 0 && !nfx(r).quiet) { if (r.proof || n.proof) add(0.96, 'neighbour behind soundproof walls (' + N.name + ')'); else add(0.75, 'noisy neighbour (' + N.name + ')'); }
        if ((r.type === 'cafe' || r.type === 'restaurant') && side && (n.type === 'office' || n.type === 'hotel')) add(1.15, 'customers next door (' + N.name + ')');
      }
      if ((r.type === 'shop' || r.type === 'cafe') && r.floor <= 2) add(1.2, 'near the street');
      if ((r.type === 'hotel' || r.type === 'restaurant' || r.type === 'apartment' || T.lm) && r.floor > 3) add(1 + Math.min(0.3, (r.floor - 3) * 0.06), 'high floor view');
      if (gold) add(1.3, 'gold room'); if (r.rec > 0) add(1.15, 'Mr. James’s Recommendation');
      return { m, notes };
    },
    PROOF: 150,                               // GUESS: $150 for soundproofing
    seats: r => Math.round((SEATS[r.type] || 10) * LEVELS.seats[r.level] * fxOf(r).seats),
    /* who would be disturbed if this room stood here? Used for the friendly warning before building */
    noiseCheck(t, floor, slot, rooms) {
      const me = ALL[t].noise, out = [], here = { type: t, floor, slot }; if (!me) return out;
      for (const n of rooms) { const side = beside(n, here), vert = above(n, here); if ((side || vert) && ALL[n.type].noise * me < 0 && !n.proof && !(me > 0 && nfx(n).quiet)) out.push(n); }
      return out;
    },
    /* what surrounds a room, for customer thoughts */
    meta(r, rooms) {
      const T = ALL[r.type], M = { noisy: null, view: (r.type === 'hotel' || r.type === 'restaurant' || r.type === 'apartment' || !!T.lm) && r.floor > 3, street: (r.type === 'shop' || r.type === 'cafe') && r.floor <= 2 };
      if (T.noise < 0) for (const n of rooms) {
        const side = beside(n, r), vert = above(n, r);
        if ((side || vert) && ALL[n.type].noise > 0 && !r.proof && !n.proof) M.noisy = ALL[n.type].name;
      }
      return M;
    },
    phrase(tag, r, M, season) {
      if (/^(up|dn)-/.test(tag)) return wxOf(tag.slice(3))[tag.slice(0, 2)] || 'A nice place.';
      const U = UPG[r.type], sn = SEASONS[season].toLowerCase(), nm = low(r.type);
      switch (tag) {
        case 'noise': return 'Too noisy next to the ' + (M.noisy || 'neighbours').toLowerCase() + '.';
        case 'back': if (HOMES.includes(r.type)) return 'Home, sweet home.'; break;
      }
      if (HOMES.includes(r.type) && ['plain', 'nice', 'major', 'price', 'value'].includes(tag)) return { plain: 'Our home is a bit small and simple.', nice: 'We like living here.', major: 'I love our ' + GRADES[r.type][r.level - 1].toLowerCase() + '.', price: 'The rent is a little high.', value: 'We hoped for a nicer home.' }[tag];
      switch (tag) {
        case 'full': return 'I could not get a seat. Maybe tomorrow.';
        case 'price': return 'Nice, but a little too expensive for me.';
        case 'value': return 'I expected something more special here.';
        case 'worn': return 'It could use a good clean and some repairs.';
        case 'back': return 'I came back because I liked it last time.';
        case 'handy': return 'So handy, right after my last stop.';
        case 'crowd': return 'So crowded, I could hardly get in.';
        case 'lift': return 'The lift took forever to get here.';
        case 'seasonUp': return 'Just the thing for ' + sn + '.';
        case 'seasonDown': return 'Not really a ' + sn + ' kind of place.';
        case 'view': return 'What a view from up here!';
        case 'street': return 'Handy, right by the street.';
        case 'major': return U ? 'This ' + GRADES[r.type][r.level - 1].toLowerCase() + ' is impressive.' : 'This place looks fantastic.';
        case 'minor': return U ? 'The ' + U.minor[(r.minors || 1) - 1].toLowerCase() + ' is a nice touch.' : 'Nice little extras here.';
        case 'plain': return 'A bit plain. This ' + nm + ' could use an update.';
        case 'vip': return 'First-class. I will tell everyone.';
        default: return r.type === 'jamesoffice' ? 'I met Mr. James himself! I will come back.' : 'A nice ' + nm + '. I will come back.';
      }
    } };
  const FIRST = ['Ada', 'Ben', 'Cara', 'Dev', 'Elle', 'Finn', 'Gia', 'Hugo', 'Iris', 'Jude', 'Kai', 'Lena', 'Milo', 'Nora', 'Omar', 'Pia', 'Quinn', 'Rosa', 'Sam', 'Tess', 'Uma', 'Vik', 'Wren', 'Xavi', 'Yara', 'Zane', 'Amir', 'Bea', 'Cole', 'Dana', 'Eli', 'Faye', 'Gus', 'Hana', 'Ivan', 'Joy', 'Kofi', 'Lia', 'Max', 'Nell', 'Otis', 'Paz', 'Ravi', 'Suki', 'Theo', 'Vera'];
  const LAST = ['Abbot', 'Brook', 'Castle', 'Dale', 'Ember', 'Frost', 'Grove', 'Hale', 'Ivory', 'Jett', 'Kestrel', 'Lark', 'Marsh', 'North', 'Oakes', 'Pike', 'Quill', 'Reed', 'Stone', 'Thorn', 'Vale', 'Wilde', 'York', 'Ashby', 'Birch', 'Crane', 'Dunn', 'Ellis', 'Fenn', 'Gray'];
  /* ---------- who visits ----------
     Everybody is somebody before they choose a room. come: arrival hours. money: budget per person. wait: patience in seconds. like: how much they want each kind of room.
     need: rooms without which they do not come at all. size: people travelling together. GUESS: every number, tuned with tests/bal.js */
  const FOOD = ['restaurant', 'cafe', 'bakery', 'sushi'], LUNCH = ['restaurant', 'sushi', 'cafe', 'bakery', 'fastfood', 'store'], BEDS = ['hotel', 'penthouse'], HOMES = ['apartment'];
  const PROFILES = {
    worker: { name: 'Office worker', look: 0, base: 3.7, come: [6.8, 8.6], money: [35, 60], wait: 7, stops: [1, 1], need: ['office'], like: { office: 1.5 } },
    student: { name: 'University student', look: 3, base: 1.3, come: [9.5, 17], money: [14, 34], wait: 8, stops: [2, 3], like: { icecream: 1.4, fastfood: 1.2, pcbang: 1.4, store: 0.7, themepark: 1.2, cafe: 1.3, bookshop: 3, arcade: 1.3, karaoke: 1.4, shop: 0.9, cinema: 0.7, bakery: 0.8 } },
    tourist: { name: 'Tourist', look: 4, base: 0.9, come: [8.5, 17], money: [45, 100], wait: 9, stops: [3, 4], like: { icecream: 0.9, store: 0.5, florist: 0.2, themepark: 2.5, skyrest: 1.6, ballroom: 1.2, garden: 2.5, aquarium: 2.5, observatory: 2.5, gallery: 2, pool: 1.2, shop: 2.2, restaurant: 0.5, cafe: 0.9, spa: 0.4, sushi: 0.4 } },
    shopper: { name: 'Wealthy shopper', look: 2, base: 1.1, come: [10, 18], money: [120, 320], wait: 5, stops: [2, 4], hope: 2, like: { florist: 1, skyrest: 1.4, ballroom: 1.4, shop: 3, spa: 1, bookshop: 1.2, restaurant: 0.5, lounge: 1.5, gallery: 1.2, sushi: 0.6, cafe: 0.5, penthouse: 0 } },
    family: { name: 'Family', look: 4, base: 0.55, size: 3, come: [9.5, 17], money: [28, 60], wait: 6, stops: [2, 3], like: { icecream: 1.8, fastfood: 1, themepark: 3.2, store: 0.4, florist: 0.4, cinema: 1.6, restaurant: 0.3, aquarium: 2.5, pool: 2, arcade: 0.7, bakery: 1, garden: 1.5, shop: 0.5 } },
    gamer: { name: 'Gamer', look: 3, base: 0.8, come: [12.5, 20], money: [22, 55], wait: 8, stops: [2, 3], long: 1.6, like: { pcbang: 3.6, fastfood: 0.7, store: 0.6, arcade: 3, cafe: 0.4, bakery: 0.4, karaoke: 0.6, cinema: 0.4 } },
    fitness: { name: 'Fitness fan', look: 4, base: 3.6, come: [6.4, 8.6, 16, 19.5], money: [18, 45], wait: 7, stops: [1, 2], like: { store: 0.4, icecream: 0.2, gym: 3, pool: 1.5, spa: 0.6, cafe: 0.35 } },
    traveler: { name: 'Business traveler', look: 1, base: 1.9, come: [14, 20], money: [80, 240], wait: 4, stops: [1, 2], need: BEDS, like: { store: 0.6, skyrest: 1.2, ballroom: 1, hotel: 2.3, penthouse: 6, lounge: 0.5 } },
    celebrity: { name: 'Celebrity', look: 2, base: 0.03, come: [12, 19], money: [300, 700], wait: 5, stops: [2, 3], hope: 3, like: { skyrest: 2, ballroom: 2, florist: 1, penthouse: 3, spa: 2, lounge: 2, shop: 1.5, restaurant: 1, gallery: 1 } },
    elder: { name: 'Elderly visitor', look: 4, base: 0.6, come: [8, 15], money: [25, 60], wait: 7, stops: [2, 3], slow: 0.65, far: 0.3, calm: 1, like: { florist: 2, icecream: 0.6, ballroom: 0.6, store: 0.4, garden: 2.5, cafe: 1.5, bookshop: 2.8, gallery: 1, bakery: 1.4 } },
    critic: { name: 'Food critic', look: 0, base: 0.05, come: [11, 19], money: [60, 160], wait: 5, stops: [2, 2], hope: 2, voice: 5, like: { skyrest: 2.4, fastfood: 0.6, icecream: 0.8, restaurant: 2.5, sushi: 1.6, bakery: 1.2, cafe: 1 } },
    couple: { name: 'Couple', look: 2, base: 0.6, size: 2, come: [16, 20.8], money: [40, 110], wait: 7, stops: [2, 3], like: { florist: 1.7, skyrest: 2.5, icecream: 1, ballroom: 2.2, themepark: 1.2, cinema: 1.8, restaurant: 0.55, observatory: 2.5, lounge: 1.8, karaoke: 1.3, concert: 2, sushi: 0.7, wedding: 0.5 } },
    nightout: { name: 'Friends on a night out', look: 3, base: 0.9, size: 2, come: [17, 21], money: [60, 170], wait: 7, stops: [2, 3], need: ['concert', 'karaoke', 'lounge'], like: { skyrest: 1.4, ballroom: 2.5, fastfood: 0.8, store: 0.4, concert: 5.5, karaoke: 2.8, lounge: 2.2, cinema: 0.4, sushi: 0.4 } },
    visitor: { name: 'Conference visitor', look: 1, base: 0, need: ['conference'], come: [8, 10], money: [90, 240], wait: 6, stops: [1, 3], like: { skyrest: 1.4, ballroom: 1.2, store: 0.4, restaurant: 0.8, sushi: 0.7, shop: 1, lounge: 1.6, cafe: 0.8, gallery: 1, observatory: 1.5 } },
    resident: { name: 'Resident', look: 3, base: 0, come: [7, 8], money: [70, 140], wait: 9, stops: [2, 3], like: { cafe: 1, bakery: 1, shop: 0.8, bookshop: 1, gym: 1.2, cinema: 1, arcade: 0.6, karaoke: 0.7, spa: 0.8, pool: 1, garden: 1.6, lounge: 0.6, store: 1.4, icecream: 1, florist: 0.8, pcbang: 0.7, bowling: 0.4, gallery: 0.6, observatory: 1, aquarium: 0.8, themepark: 0.8, skyrest: 0.8, concert: 0.8 } },
    friends: { name: 'Bowling friends', look: 3, base: 1, size: 4, come: [13, 20.5], money: [40, 90], wait: 8, stops: [2, 2], need: ['bowling'], like: { bowling: 6, fastfood: 0.8, icecream: 0.6, karaoke: 0.5, arcade: 0.4, restaurant: 0.15 } },
    wedding: { name: 'Wedding guests', look: 1, base: 1.8, size: 4, come: [9.5, 18.5], money: [70, 180], wait: 8, stops: [1, 2], need: ['wedding'], like: { ballroom: 1.5, florist: 1.4, skyrest: 0.6, wedding: 3.2, lounge: 0.6, restaurant: 0.2 } },
    learner: { name: 'Academy student', look: 3, base: 2.6, come: [8.5, 18.5], money: [45, 90], wait: 9, stops: [2, 3], need: ['academy'], like: { academy: 9, bookshop: 1.6, cafe: 1, bakery: 0.5, fastfood: 0.8, store: 0.5, icecream: 0.6, pcbang: 0.4 } },
    partner: { name: 'Guest of Mr. James', look: 1, base: 2, come: [8.5, 17.5], money: [180, 420], wait: 10, stops: [2, 3], need: ['jamesoffice'], like: { jamesoffice: 12, restaurant: 1, sushi: 1, skyrest: 1.4, cafe: 1, shop: 1, lounge: 1, spa: 0.6, gallery: 0.8, florist: 0.5 } }
  };
  const MEAL = { restaurant: 0.15, sushi: 0.16, bakery: 0.8, fastfood: 0.28, store: 0.45, skyrest: 0.2 };          // a full meal costs more, so fewer choose it over a snack
  /* how many people fit at level 1; higher levels hold 1.4 and 1.9 times as many */
  const SEATS = { cafe: 10, shop: 14, bookshop: 14, office: 14, gym: 14, restaurant: 14, arcade: 16, hotel: 10, cinema: 30, bakery: 10, karaoke: 16, sushi: 14, spa: 10, gallery: 20, pool: 20, concert: 40, penthouse: 6, wedding: 45, lounge: 20, garden: 40, aquarium: 40, observatory: 40, store: 14, icecream: 12, florist: 10, fastfood: 18, apartment: 4, pcbang: 18, bowling: 32, skyrest: 24, themepark: 60, ballroom: 60, academy: 70, jamesoffice: 40 };
  /* one visit leads to another: after the first kind of room, the second is this much more tempting */
  const LINKS = { office: { cafe: 1.6, restaurant: 1.8, sushi: 1.6, bakery: 1.4 }, cinema: { restaurant: 2.4, arcade: 1.7, sushi: 2, karaoke: 1.6 }, hotel: { bakery: 2.2, spa: 2, cafe: 1.6, restaurant: 1.5 }, penthouse: { spa: 2, bakery: 1.8, lounge: 1.8 }, gym: { cafe: 1.7, bakery: 1.3, spa: 1.5 }, bookshop: { cafe: 2.4, bakery: 1.6 }, cafe: { bookshop: 1.6 }, aquarium: { cafe: 1.8, bakery: 1.8 }, wedding: { hotel: 2, penthouse: 2 }, observatory: { restaurant: 1.8, sushi: 1.6, lounge: 2 }, concert: { restaurant: 2.4, sushi: 2, lounge: 2 }, garden: { cafe: 1.6 }, arcade: { cafe: 1.3 }, shop: { cafe: 1.4 }, bowling: { fastfood: 2.6, icecream: 1.6 }, pcbang: { fastfood: 2.4, store: 2 }, themepark: { icecream: 3, fastfood: 2.2 }, florist: { skyrest: 2.4, restaurant: 2, wedding: 2.5, sushi: 1.5 }, skyrest: { ballroom: 2.5, observatory: 2 }, ballroom: { skyrest: 1.8, hotel: 1.6 }, icecream: { cinema: 1.4 }, apartment: { cafe: 1.3 } };
  Object.assign(LINKS.cinema, { skyrest: 2.4, fastfood: 2, icecream: 1.8 }); Object.assign(LINKS.concert, { skyrest: 3, fastfood: 1.8 }); Object.assign(LINKS.hotel, { store: 1.6, skyrest: 1.6 }); Object.assign(LINKS.gym, { icecream: 1.3 }); Object.assign(LINKS.wedding, { ballroom: 2.4 }); Object.assign(LINKS.office, { fastfood: 1.5, skyrest: 1.4 });
  LINKS.academy = { bookshop: 2.6, cafe: 2.2, bakery: 1.8, fastfood: 1.8, icecream: 1.5 }; for (const [k, v] of [['student', 2], ['elder', 1], ['resident', 1], ['shopper', 0.8], ['tourist', 0.8], ['visitor', 1.4]]) PROFILES[k].like.academy = v;      // after class students go to the neighbours
  LINKS.jamesoffice = { restaurant: 2.6, sushi: 2.4, skyrest: 2.4, cafe: 2, shop: 1.8, lounge: 1.8 }; for (const [k, v] of [['traveler', 1.5], ['celebrity', 3], ['visitor', 1.5], ['shopper', 0.5]]) PROFILES[k].like.jamesoffice = v;      // by appointment: nobody else walks in
  Object.assign(econ, { SEATS, LINKS, PROFILES, low });
  /* ---------- daily events ----------
     Each one works through the visitors: who comes, what they want and how long they stay. Nothing is damaged and no money is given.
     at: earliest and latest start. len: hours. like: how much more each kind of room is wanted. grp: people who come because of it (key, share of a normal day, least, most, first wish).
     need: rooms without which it makes no sense. seas: how likely in spring, summer, fall, winter. GUESS: every number.
     Events marked old belong to the time before the weather setting (2026-12-23). They are never picked any more, but a day that was cut off can still be finished. */
  const FOODS = ['restaurant', 'sushi', 'bakery', 'cafe', 'icecream', 'fastfood', 'skyrest'];
  const EVENTS = {
    rain: { old: 1, icon: '☔', name: 'Heavy rain', at: [9.5, 14], len: 4, seas: [1.2, 0.8, 1.4, 0.2], sky: 'rain', like: {}, does: 'Fewer people walk in. Those already inside stay longer. The garage and the metro help.', say: 'Fewer people come in, but those inside stay longer.' },
    heat: { icon: '🌡️', name: 'Heatwave', at: [10.5, 12.5], len: 6, seas: [0.2, 1.8, 0.1, 0], sky: 'heat', need: ['pool', 'cafe', 'lounge', 'icecream'], like: { icecream: 3, pool: 2.2, cafe: 1.7, lounge: 1.4, cinema: 1.3, store: 1.4, gym: 0.7 }, does: 'Everybody wants a pool, ice cream or a cold drink.', say: 'Pools and cold drinks are popular today.' },
    snow: { old: 1, icon: '❄️', name: 'Snow', at: [8, 11], len: 7, seas: [0, 0, 0.1, 2], sky: 'snow', need: ['cafe', 'restaurant', 'hotel', 'bakery', 'sushi'], like: { cafe: 1.8, restaurant: 1.7, bakery: 1.5, sushi: 1.3, hotel: 1.6, spa: 1.6, pool: 0.5, garden: 0.7 }, does: 'People look for hot food, a warm cafe or a hotel bed.', say: 'Hot food, cafes and hotels are popular today.' },
    premiere: { icon: '🎬', name: 'Blockbuster premiere', at: [17.5, 18.5], len: 4.5, seas: [1, 1, 1, 1], need: ['cinema'], like: { cinema: 2.2, restaurant: 1.4, arcade: 1.3, icecream: 1.4 }, grp: { key: 'couple', share: 0.13, min: 8, max: 90, t: ['cinema'], txt: 'came for the big film premiere' }, does: 'A crowd comes for the film. Afterwards they visit places nearby.', say: 'A film crowd is on its way to the cinema!' },
    bus: { icon: '🚌', name: 'Tourist bus', at: [9.5, 14.5], len: 5, seas: [1.2, 1.2, 1, 0.8], like: {}, grp: { key: 'tourist', share: 0.06, min: 8, max: 26, bus: 1, txt: 'came with the tourist bus' }, does: 'A group of tourists arrives together.', say: 'A whole group of tourists is getting off the bus!' },
    celebrity: { icon: '📸', name: 'Celebrity visit', at: [12, 16], len: 7, seas: [1, 1, 1, 1], like: {}, star: 1, does: 'Mr. James, the famous star, visits a few places. Fans follow him there.', say: 'Mr. James is here! Fans will follow.' },
    food: { icon: '🍜', name: 'Food festival', at: [11, 12], len: 9, seas: [1, 1, 1.5, 0.8], need: ['restaurant', 'sushi', 'bakery', 'cafe'], like: { restaurant: 2, sushi: 2, bakery: 1.6, cafe: 1.4, icecream: 1.6, fastfood: 1.8, skyrest: 1.6 }, grp: { key: 'couple', share: 0.1, min: 6, max: 70, t: FOODS, spread: 7, txt: 'came for the food festival' }, does: 'Hungry visitors look for restaurants, sushi, bakeries and cafes.', say: 'Hungry visitors are coming for the food!' },
    exams: { icon: '📚', name: 'Examination season', at: [9, 10], len: 9, seas: [1.4, 0.6, 1.2, 1.2], need: ['bookshop', 'cafe'], like: { bookshop: 1.7, academy: 1.6, cafe: 1.5, icecream: 1.3, store: 1.3, arcade: 0.6, pcbang: 0.6, bowling: 0.6, karaoke: 0.6 }, grp: { key: 'student', share: 0.12, min: 6, max: 70, t: ['bookshop', 'cafe'], spread: 6, txt: 'is studying for exams' }, does: 'Students fill the bookshops and cafes. Arcades are quieter.', say: 'Students need books and coffee.' },
    wedding: { icon: '💐', name: 'Wedding day', at: [11, 13], len: 9, seas: [1.6, 1, 1.4, 0.5], need: ['wedding', 'hotel', 'restaurant', 'florist'], like: { florist: 3, hotel: 1.6, penthouse: 1.8, restaurant: 1.4, lounge: 1.4, ballroom: 1.6 }, grp: { key: 'wedding', share: 0.1, min: 8, max: 60, t: ['wedding', 'florist', 'restaurant', 'hotel', 'penthouse'], spread: 1.5, sleep: 0.4, txt: 'is a guest at the wedding' }, does: 'Wedding guests want flowers, a good dinner and a hotel room.', say: 'The wedding guests are arriving!' },
    gaming: { icon: '🎮', name: 'Gaming tournament', at: [13, 15], len: 7, seas: [1, 1.3, 1, 1.2], need: ['arcade', 'pcbang'], like: { arcade: 1.8, pcbang: 2, fastfood: 1.4, store: 1.3 }, grp: { key: 'gamer', share: 0.12, min: 8, max: 70, t: ['arcade', 'pcbang'], spread: 3, txt: 'came to play in the tournament' }, does: 'Gamers fill the arcade, then look for food.', say: 'Players from the whole city are coming!' },
    lift: { icon: '🔧', name: 'Elevator maintenance', at: [10, 13], len: 3, seas: [1, 1, 1, 1], floors: 3, out: 1, like: {}, does: 'One lift is closed for three hours. Escalators and the express lift help.', say: 'One lift is closed for three hours.' },
    conference: { icon: '🌐', name: 'International conference', at: [8.3, 9], len: 9, seas: [1.2, 0.7, 1.4, 1], need: ['office', 'hotel'], like: { office: 1.6, hotel: 1.8, penthouse: 1.6, restaurant: 1.6, sushi: 1.5, lounge: 1.3 }, grp: { key: 'visitor', share: 0.1, min: 6, max: 60, t: ['office'], spread: 1, work: 1, sleep: 0.5, txt: 'is here for the conference' }, does: 'Visitors work in the offices, eat in the restaurants and sleep in the hotels.', say: 'Business visitors from many countries are arriving.' }
  };
  /* Which events fit this tower today. n: how many. A quiet day is normal. Uses its own dice, never the day's. */
  const eventFits = (k, rooms) => { const e = EVENTS[k]; return !(e.need && !rooms.some(r => e.need.includes(r.type))) && !(e.floors && Math.max(0, ...rooms.map(r => r.floor)) < e.floors) && !(e.star && !rooms.some(r => !LANDMARKS[r.type])); };
  const dryFor = (k, wx) => k !== 'heat' || !wx || wx === 'sunny' || wx === 'normal';          // no heatwave in the rain
  function pickEvents(rooms, o) {
    const g = mulberry((o.seed || 1) ^ 0x5bd1e995), q = g(), n = o.want ? o.want.length : q < 0.3 ? 0 : q < 0.8 ? 1 : 2, out = [];
    const timed = k => ({ k, h: Math.round((EVENTS[k].at[0] + g() * (EVENTS[k].at[1] - EVENTS[k].at[0])) * 4) / 4 });
    if (o.want) return o.want.filter(k => EVENTS[k] && eventFits(k, rooms) && dryFor(k, o.wx)).slice(0, 2).map(timed);
    for (let i = 0; i < n; i++) {
      const pool = Object.keys(EVENTS).filter(k => eventFits(k, rooms) && !EVENTS[k].old && dryFor(k, o.wx) && EVENTS[k].seas[o.season || 0] > 0 && !(o.last || []).includes(k) && !(k === 'lift' && o.vip) && !out.some(e => e.k === k || (EVENTS[e.k].sky && EVENTS[k].sky)));
      let t = 0; for (const k of pool) t += EVENTS[k].seas[o.season || 0]; if (!t) break; let c = g() * t; for (const k of pool) if ((c -= EVENTS[k].seas[o.season || 0]) <= 0) { out.push(timed(k)); break; }
    }
    return out;
  }
  Object.assign(econ, { EVENTS, eventFits, pickEvents });
  const LOOKING = { shop: 0.86, bookshop: 0.86, gallery: 0.9, florist: 0.9 };         // some people only look
  const COLORS = ['#ff6b6b', '#4da3ff', '#3fcf5a', '#ffd43b', '#a98bff', '#ff9430', '#1fd1c7', '#ff85d0', '#c3ef3c', '#e9edf5', '#c07a45', '#8d97a8', '#98a43c', '#d9307a'];   // 14 colours that stay apart on a projector
  const SKIN = ['#f6d3b3', '#e8b88f', '#c99367', '#9a6a45', '#fbe0c8'];
  const CLOTH = ['#e74c3c', '#3498db', '#2ecc71', '#f1c40f', '#9b59b6', '#e67e22', '#1abc9c', '#ecf0f1', '#34495e', '#fd79a8'];
  /* The day runs on its own seeded random numbers and a fixed step, so the same tower and seed give the same result at any
     day length, frame rate, screen size or effects setting. Nothing in the drawing code may call rand(). */
  const SIM_LEN = 75, SIM_DT = 0.05, SIM_STEPS = Math.round(SIM_LEN / SIM_DT), EDGE = 360;
  function mulberry(a) { a >>>= 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const rand = () => day.rng();
  const rnd = (a, b) => a + rand() * (b - a), pick = a => a[Math.floor(rand() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const slotX = s => s < 4 ? s * RW : LX + LW + (s - 4) * RW;
  const FONT = "'Fredoka','Segoe UI',sans-serif";

  let cv, ctx, layer, lctx, W = 0, H = 0, dpr = 1, scale = 1, scroll = 0, maxScroll = 0, ox = 0, gy = 0;
  let cls = null, selId = null, day = null, lowFx = false, flashId = null, flashT = 0, onChange = null, placing = false, pStyle = 1, insp = null, view = 'tower';   // pStyle 1 = side-view walkers, chosen by James 2026-12-20

  /* ---------- pictures (art.js): rooms, lobby and people rendered from 3D models. Without them, or with ?art=0, the old drawn art is used ---------- */
  const ART = {}, NOART = /[?&]art=0/.test(location.search);
  if (window.TOWER_ART && !NOART) for (const k in window.TOWER_ART) { const im = new Image(); im.onload = () => { ART[k] = im; clearTimeout(ART._t); ART._t = setTimeout(() => { redraw(); window.dispatchEvent(new Event('towerart')); }, 30); }; im.src = window.TOWER_ART[k]; }
  const K = (oldCol, newCol) => ART.lobby ? newCol : oldCol;
  const PCW = 75, PCH = 110, PS = 0.47;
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
    const used = {}; for (const r of cls.rooms) for (let k = 0; k < spanOf(r); k++) used[r.floor + ':' + (r.slot + k)] = 1;
    for (let f = 1; ; f++) for (let s = 0; s < SLOTS; s++) if (!used[f + ':' + s]) return { floor: f, slot: s };
  }

  /* ---------- room art (drawn in a RW x RH box, origin top left) ---------- */
  function table(c, x, y, col) { R(c, x - 9, y - 10, 18, 3, col, 1); R(c, x - 1, y - 8, 2, 8, '#6b4a2f'); R(c, x - 14, y - 6, 4, 6, '#8d6e63'); R(c, x + 10, y - 6, 4, 6, '#8d6e63'); }
  function shelf(c, x, y, w, rows, cols) {
    R(c, x, y, w, rows * 10 + 2, '#8d6e63', 1);
    for (let i = 0; i < rows; i++) for (let j = 0; j < Math.floor((w - 4) / 6); j++) R(c, x + 3 + j * 6, y + 2 + i * 10, 4, 7, cols[(i * 3 + j * 5 + j * j) % cols.length]);
  }
  function plant(c, x, y) { R(c, x - 4, y - 7, 8, 7, '#b5651d', 1); C(c, x, y - 12, 6, '#2e9d57'); C(c, x - 4, y - 9, 4, '#3cb371'); C(c, x + 4, y - 9, 4, '#3cb371'); }
  /* the big wheel of the theme park turns during the day */
  function ferris(c, x, y, t) {
    const X = x + 243, Y = y + 34, q = 22; c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.beginPath(); c.arc(X, Y, q, 0, 6.3); c.stroke(); c.strokeStyle = '#e8553a'; c.lineWidth = 1; c.beginPath(); c.arc(X, Y, q - 3, 0, 6.3); for (let i = 0; i < 8; i++) { const a = t * 0.5 + i * Math.PI / 4; c.moveTo(X, Y); c.lineTo(X + Math.cos(a) * q, Y + Math.sin(a) * q); } c.stroke();
    for (let i = 0; i < 8; i++) { const a = t * 0.5 + i * Math.PI / 4, gx = X + Math.cos(a) * q, g = Y + Math.sin(a) * q; R(c, gx - 4, g, 8, 6, ['#d2414f', '#ffd35a', '#2f6fd0', '#3fbf7a'][i % 4], 2); R(c, gx - 4, g - 1.5, 8, 1.8, '#ffffff', 1); } C(c, X, Y, 3, '#ffd35a');
  }
  function drawRoom(c, type, level, o) {
    const RW = ROOM_W * (o && o.span === 2 ? 2 : 1);
    const T = ALL[type] || TYPES.shop, fy = RH - 8;              // fy = floor line
    const pic = ART[type + '-' + (T.lm ? 1 : level)];
    if (pic) { c.drawImage(pic, 0, 0, RW, RH - 4); if (type === 'themepark' && !(o && o.live)) ferris(c, 0, 0, 0); if (type === 'jamesoffice' && !(o && o.james === false)) deskJames(c); }
    else { R(c, 0, 0, RW, RH, '#3b3f5c');
    R(c, 3, 4, RW - 6, RH - 10, T.wall);
    R(c, 3, fy, RW - 6, 4, 'rgba(0,0,0,.18)'); }
    const L2 = level >= 2, L3 = level >= 3;
    if (!pic && STARROOMS[type]) { R(c, 0, 0, RW, RH - 4, T.wall); R(c, 0, fy - 7, RW, 11, 'rgba(0,0,0,.14)'); c.font = '600 10px ' + FONT; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = 'rgba(0,0,0,.4)'; c.fillText('picture to come', RW / 2, 36); c.textAlign = 'left'; }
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
    if (T.rare === 2) { const g = c.createLinearGradient(0, 0, RW, RH); [['#fff6c4', 0], ['#e8a90c', 0.3], ['#fff6c4', 0.5], ['#e8a90c', 0.75], ['#fff6c4', 1]].forEach(q => g.addColorStop(q[1], q[0])); c.strokeStyle = g; c.lineWidth = 5; c.strokeRect(2.5, 2.5, RW - 5, RH - 9); for (const [x, y] of [[5, 5], [RW - 5, 5], [5, RH - 9], [RW - 5, RH - 9]]) { c.fillStyle = '#c2255c'; c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x + 6, y); c.lineTo(x, y + 6); c.lineTo(x - 6, y); c.fill(); c.strokeStyle = '#fff3b0'; c.lineWidth = 1.2; c.stroke(); } }      // the rarest place has a thick gold frame with jewels
    const gold = o && o.gold, St = o && ((STYLED[type] || STYLES)[o.style]), name = (o && o.label) || (St ? St.sign : (T.rare === 2 ? '👑 ' : '') + T.name + (T.lm && T.rare !== 2 ? ' ★' : ''));
    c.font = '600 13px ' + FONT; c.textBaseline = 'middle';
    const sw = c.measureText(name).width + 10;
    if (pic) {                                                     // quiet dark plate with a colour strip, so the room picture stays visible
      let fz = 11.5; c.font = '600 11.5px ' + FONT; while (fz > 8.5 && c.measureText(name).width + 18 > RW - (T.lm ? 3 : level * 10 + 7)) { fz -= 0.5; c.font = '600 ' + fz + 'px ' + FONT; } const w2 = c.measureText(name).width + 13, acc = St ? St.acc : T.acc; if (St && St.icon) { R(c, 3, 19, 21, 19, St.acc, 4); R(c, 4.5, 20.5, 18, 16, 'rgba(255,255,255,.88)', 3); c.font = '12px ' + FONT; c.textAlign = 'center'; c.fillText(St.icon, 13.5, 29.5); c.textAlign = 'left'; c.font = '600 ' + fz + 'px ' + FONT; }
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
    if (o && o.view === 'owners' && o.owner) {
      c.globalAlpha = 0.94; R(c, 0, 0, RW, RH - 4, o.color || '#ccc'); c.globalAlpha = 1; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#10131c';
      let fs = 24; c.font = '700 ' + fs + 'px ' + FONT; while (fs > 12 && c.measureText(o.owner).width > RW - 14) { fs -= 2; c.font = '700 ' + fs + 'px ' + FONT; } c.fillText(o.owner, RW / 2, 30);
      c.font = '600 11.5px ' + FONT; c.fillText(name.length > 22 ? name.slice(0, 21) + '…' : name, RW / 2, 52); c.textAlign = 'left';
    } else if (o && o.view === 'cond' && o.cond !== undefined) {
      const cd = o.cond, col = cd >= 60 ? '#1f9d63' : cd >= 30 ? '#d99a1c' : '#d2414f', rv = o.rep === undefined ? 60 : o.rep;
      c.globalAlpha = 0.95; R(c, 0, 0, RW, RH - 4, col); c.globalAlpha = 1; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff';
      c.font = '700 11px ' + FONT; c.fillText((cd >= 60 ? 'CONDITION · ' : '') + (cd >= 60 ? 'GOOD' : (cd >= 30 ? 'WORN' : 'RUN-DOWN') + (o.fix ? ' · FIX $' + o.fix : '')), RW / 2, 12); c.font = '700 25px ' + FONT; c.fillText(Math.round(cd) + '%', RW / 2, 32);
      R(c, RW / 2 - 37, 46, 74, 16, 'rgba(16,20,32,.8)', 8); c.fillStyle = rv >= 62 ? '#5fe3a8' : rv >= 45 ? '#ffc93c' : '#ff8a98'; c.font = '700 11.5px ' + FONT; c.fillText('♥ rating ' + rv, RW / 2, 54.5); c.textAlign = 'left';
    } else if (o && o.cond !== undefined && o.cond < 30) { R(c, RW / 2 - 34, 26, 68, 15, 'rgba(210,65,79,.92)', 7); c.fillStyle = '#fff'; c.font = '700 10.5px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('needs repair', RW / 2, 34); c.textAlign = 'left'; }
    R(c, 0, RH - 4, RW, 4, K('#2a2d45', '#c9ced6')); if (pic) R(c, 0, RH - 1, RW, 1, '#8d939e');
    if (o && o.plaque && o.view !== 'owners' && o.view !== 'cond') {       // the plaque of Mr. James; a golden statue after three of them
      if (o.rec > 0) { R(c, 3, 19, 92, 13, '#e8b923', 3); R(c, 4, 20, 90, 11, '#fff1b8', 2.5); c.font = '700 8.5px ' + FONT; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#5a3a00'; star(c, 11, 25.5, 4.4, '#d2414f'); c.fillText('MR. JAMES’S PICK', 17, 26, 74); } else { R(c, 4, 20, 15, 12, '#e8b923', 2); star(c, 11.5, 26, 4.2, '#7a1f2b'); }
      if (o.plaque >= 3) { const x = RW - 12, y = RH - 20; R(c, x - 7, y - 4, 14, 5, '#6b4a2f', 1); R(c, x - 3.5, y - 17, 7, 13, '#e8b923', 2); C(c, x, y - 20, 3.6, '#ffd96a'); star(c, x, y - 11, 2.6, '#fff6cf'); }
    }
    if ((gold || T.lm) && T.rare !== 2) { c.strokeStyle = '#ffd35a'; c.lineWidth = 3; c.strokeRect(1.5, 1.5, RW - 3, RH - 7); c.strokeStyle = '#fff3b0'; c.lineWidth = 1; c.strokeRect(4, 4, RW - 8, RH - 12); }
  }
  function roomOpts(r) {
    const s = student(r.owner), b = s && s.b, best = s && bestRoom(s.id);
    return { view, james: !day, live: !!day && !lowFx, span: spanOf(r), fix: econ.repairCost(r), label: r.nm || styleOf(r) ? econ.label(r) : undefined, cond: econ.condOf(r), owner: s ? s.name : '', color: s ? COLORS[s.color % COLORS.length] : '#ccc', minors: r.minors || 0, rep: r.rep, rec: r.rec || 0, plaque: r.plaque || 0, style: styleOf(r) ? r.style : undefined, neon: !!(b && b.neon > 0 && best === r), gold: !!(b && b.gold > 0 && best === r) };
  }
  function preview(type, level, o) {
    const p = document.createElement('canvas'), n = ALL[type].w === 2 && !(o && o.span === 1) ? 2 : 1; o = Object.assign({}, o, { span: n }); p.width = RW * 3 * n; p.height = RH * 3; const c = p.getContext('2d'); c.scale(3, 3); drawRoom(c, type, level, o); return p.toDataURL();
  }

  /* ---------- static tower layer ---------- */
  let infra = 0; const basements = () => (infra >= 6 ? 2 : infra >= 4 ? 1 : 0), ground = () => GROUND + basements() * RH;
  function layout() {
    const rect = cv.parentNode.getBoundingClientRect(); W = Math.max(200, Math.floor(rect.width)); H = Math.max(200, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, lowFx ? 1 : (window.__maxDpr || 1.5));
    for (const k of [cv, layer]) { k.width = Math.round(W * dpr); k.height = Math.round(H * dpr); }
    const worldH = (topFloor() + 2) * RH + ROOF + ground();
    scale = clamp(Math.min((W - 20) / (TW + 90), H / worldH), 0.55, 1.3);
    maxScroll = Math.max(0, Math.round(worldH * scale - H)); scroll = clamp(scroll, 0, maxScroll);
    ox = (W - TW * scale) / 2; gy = H - ground() * scale + scroll;
  }
  function world(c) { c.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * gy); }
  /* ---------- what the class built together ---------- */
  const steps = (c, x1, y1, x2, y2, t) => { c.lineWidth = 11; c.strokeStyle = '#4b5462'; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.lineWidth = 7; c.strokeStyle = '#d5dce5'; c.setLineDash([4, 3]); c.lineDashOffset = -(t || 0) * 14; c.stroke(); c.setLineDash([]); c.lineDashOffset = 0; c.lineWidth = 3; c.strokeStyle = '#232a3a'; c.beginPath(); c.moveTo(x1, y1 - 15); c.lineTo(x2, y2 - 15); c.stroke(); };
  function drawBelow(c) {
    const n = basements(); if (!n) return; R(c, -3000, GROUND, 6000, n * RH + 400, '#4a3f38'); for (let i = 0; i < 90; i++) C(c, -900 + (i * 397) % 3100, GROUND + 10 + (i * 61) % (n * RH), 2 + i % 3, i % 2 ? '#5b4e45' : '#3e342e');
    R(c, -12, 0, TW + 24, n * RH + 8, '#8a909c'); const wall = c.createLinearGradient(0, 0, 0, RH); wall.addColorStop(0, '#59616e'); wall.addColorStop(1, '#7b8492'); c.fillStyle = wall; c.fillRect(0, 4, TW, RH - 8);
    for (let x = 6; x < TW; x += 98) { R(c, x, 4, 9, RH - 8, '#4b525e'); R(c, x, 40, 9, 5, '#ffc93c'); R(c, x + 24, 8, 44, 3, '#f4fbff', 1); } R(c, 0, RH - 9, TW, 5, '#3f454f'); for (let x = 30; x < TW; x += 49) R(c, x, RH - 9, 2, 5, '#f4f4f4');
    const cars = ['#d2414f', '#2f6fd0', '#f0b429', '#ffffff', '#1f9d63', '#6b4fc0', '#232a3a']; for (let i = 0; i < 20; i++) { const x = 40 + i * 62; if (x > LX - 150 && x < LX + 10 || i % 5 === 3 || x > TW - 60) continue; car(c, x, RH - 6, cars[(i * 3) % 7]); }
    R(c, 14, 15, 24, 24, '#2f6fd0', 4); c.font = '700 20px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText('P', 26, 28); c.textAlign = 'left';
    steps(c, LX - 30, 2, LX - 90, RH - 6);
    if (n < 2) return; const y = RH; R(c, 0, y, TW, 5, '#c9ced6'); const g = c.createLinearGradient(0, y, 0, y + RH); g.addColorStop(0, '#e9edf1'); g.addColorStop(1, '#c4ccd6'); c.fillStyle = g; c.fillRect(0, y + 5, TW, RH - 9); R(c, 0, y + 27, TW, 7, '#e0567a'); R(c, 0, y + RH - 7, TW, 4, '#ffc93c'); R(c, 0, y + RH - 3, TW, 6, '#2c313b');
    for (const x of [90, 330, 800, 1100]) { R(c, x - 14, y + 6, 156, 17, '#1d2740', 4); c.font = '700 12.5px ' + FONT; c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText('Ⓜ H9 TOWER STATION', x + 64, y + 15); c.textAlign = 'left'; } steps(c, LX - 90, y + 2, LX - 30, y + RH - 6);
  }
  function car(c, x, y, col) { R(c, x, y - 13, 44, 9, col, 3); c.fillStyle = col; c.beginPath(); c.moveTo(x + 8, y - 12); c.lineTo(x + 14, y - 21); c.lineTo(x + 30, y - 21); c.lineTo(x + 37, y - 12); c.fill(); R(c, x + 15, y - 19, 7, 6, '#bfe3f5', 1); R(c, x + 23.5, y - 19, 8, 6, '#bfe3f5', 1); C(c, x + 11, y - 4, 4.2, '#15181f'); C(c, x + 34, y - 4, 4.2, '#15181f'); C(c, x + 11, y - 4, 1.7, '#c9d1db'); C(c, x + 34, y - 4, 1.7, '#c9d1db'); R(c, x + 41, y - 11, 3, 3, '#fff3b0'); }
  function drawInfra(c, top) {
    if (infra >= 1) {                                                // a grander lobby: chandeliers, marble edge, flowers, a welcome carpet
      for (const x of [330, 520, TW - 520, TW - 330, TW - 130]) { R(c, x - 0.7, -RH + 2, 1.4, 9, '#c99a2e'); R(c, x - 15, -RH + 11, 30, 2.5, '#e8b923', 1); for (const k of [-13, -7, 0, 7, 13]) { C(c, x + k, -RH + 16, 2.6, '#fff3c4'); R(c, x + k - 0.6, -RH + 18, 1.2, 4, 'rgba(255,255,255,.8)'); } const g = c.createRadialGradient(x, -RH + 15, 2, x, -RH + 15, 34); g.addColorStop(0, 'rgba(255,226,140,.55)'); g.addColorStop(1, 'rgba(255,226,140,0)'); c.fillStyle = g; c.fillRect(x - 34, -RH + 2, 68, 48); }
      R(c, 0, -RH, TW, 2.5, '#e8b923'); R(c, 0, -7, LX, 3, '#a3223a'); R(c, LX + LW, -7, TW - LX - LW, 3, '#a3223a'); R(c, 0, -7.6, TW, 0.9, '#e8b923');
      for (const x of [290, 470, TW - 440, TW - 235]) { R(c, x - 5, -17, 10, 11, '#f4efe6', 2); for (const q of [[-6, -22, '#ff6b9d'], [0, -26, '#ffd35a'], [6, -22, '#ff8a5c'], [-3, -19, '#7ad07f'], [3, -19, '#ff9ecb']]) C(c, x + q[0], q[1], 4, q[2]); }
    }
    if (infra >= 2 && !day) for (let i = 0; i < 4; i++) { const w = LW / 4 - 3, x = LX + LW * i / 4 + 1.5, g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#8f98a6'); g.addColorStop(0.5, '#dfe5ec'); g.addColorStop(1, '#8f98a6'); R(c, x - 1, -52, w + 2, 48, '#4a515d', 1); c.fillStyle = g; c.fillRect(x, -47, w, 43); R(c, x + w / 2 - 0.5, -47, 1, 43, '#4a515d'); c.font = '700 8px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffd35a'; c.fillText(i + 1, x + w / 2, -56); c.textAlign = 'left'; }
    if (infra >= 3) { const n = Math.min(ESC_TOP, top); R(c, -48, -(n + 1) * RH + 8, 38, (n + 1) * RH - 8, 'rgba(150,215,245,.42)', 6); c.strokeStyle = '#e4eef5'; c.lineWidth = 2; for (let f = 0; f <= n; f++) { R(c, -48, -f * RH - 3, 38, 3, '#c9ced6'); c.strokeRect(-48, -(f + 1) * RH + 8, 38, RH - 10); } for (let f = 0; f < n; f++) steps(c, escX(f), -f * RH - 5, escX(f + 1), -(f + 1) * RH - 5); }
    if (infra >= 5) { const h = (top + 1) * RH; R(c, TW + 11, -h, 32, h, 'rgba(120,200,240,.45)', 5); R(c, TW + 11, -h - 6, 32, 7, '#e8b923', 2); R(c, TW + 13, -h, 2, h, '#eef6fb'); R(c, TW + 39, -h, 2, h, '#eef6fb'); const e = expressFrom(top); for (let f = 0; f <= top; f++) if (!f || f >= e) R(c, TW + 8, -f * RH - 4, 35, 3, '#e8b923'); c.save(); c.translate(TW + 27, -h * 0.5 - (top % 2 ? 0 : 20)); c.rotate(-Math.PI / 2); c.font = '700 17px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#1d2740'; c.fillText('EXPRESS LIFT', 0, 1); c.restore(); if (!day) skyCar(c, 0); }
  }
  function skyCar(c, f) { const y = -(f + 1) * RH + 14; R(c, EXPRESS_X - 12, y, 24, 54, '#e8b923', 3); R(c, EXPRESS_X - 10, y + 3, 20, 48, '#fff6dc', 2); R(c, EXPRESS_X - 10, y + 30, 20, 1.5, '#c99a2e'); }
  const TRAIN = ['#e0567a', '#f7f9fb'];
  function drawMoving(c) {                                          // escalator steps, the glass lift and the trains
    const d = day; if (!lowFx && d.infra >= 3) { const n = Math.min(ESC_TOP, d.top); for (let f = 0; f < n; f++) steps(c, escX(f), -f * RH - 5, escX(f + 1), -(f + 1) * RH - 5, d.t); }
    if (d.sky) { skyCar(c, d.sky.cars[0].f); if (ART.lift) for (const p of d.sky.cars[0].riders) if (!hidden(p) && !p.vip) drawPerson(c, p, -levelOf(p) * RH); }
    if (d.infra >= 6 && d.hour > 6.3 && d.hour < 22.4) { const k = ((d.hour + 0.18) * TRAINS) % 1, q = k < 0.14 ? k / 0.14 - 1 : k < 0.4 ? 0 : k < 0.56 ? (k - 0.4) / 0.16 : null; if (q !== null) { const x0 = (q < 0 ? -q * -q : -q * q * -1) * (q < 0 ? -1 : 1) * 1500, y = 2 * RH - 4; c.save(); c.beginPath(); c.rect(-10, RH, TW + 20, RH); c.clip(); for (let i = 0; i < 4; i++) { const x = 60 + i * 290 + x0; R(c, x, y - 45, 284, 41, TRAIN[1], 7); for (const q of [30, 60, 220, 250]) C(c, x + q, y - 2, 5, '#232a3a'); R(c, x, y - 15, 284, 7, TRAIN[0]); for (let j = 0; j < 5; j++) R(c, x + 14 + j * 54, y - 40, 38, 19, '#26324a', 3), R(c, x + 16 + j * 54, y - 38, 34, 15, '#ffe9a8', 2); } c.restore(); } }
  }
  /* the season and the weather that are shown: those of the running day, otherwise those chosen for the class */
  let idleWx = 'normal'; const wxNow = () => (day ? day.wxk : idleWx), seasonNow = () => (day ? day.season : cls ? cls.season || 0 : 1) % 4;
  /* a soft edge of snow from a to b, standing on y */
  function snowCap(c, a, b, y, h, seed) {
    c.fillStyle = '#c9d8e8'; c.beginPath(); capPath(c, a, b, y + 2, h, seed); c.fill(); c.fillStyle = '#fcfeff'; c.beginPath(); capPath(c, a, b, y, h, seed); c.fill();
  }
  function capPath(c, a, b, y, h, seed) { c.moveTo(a, y); let i = seed * 3; c.lineTo(a, y - h * 0.5); for (let x = a; x < b; i++) { const w = 34 + (i * 29) % 38, e = Math.min(b, x + w); c.quadraticCurveTo((x + e) / 2, y - h * (1.05 + ((i * 17) % 9) / 16), e, y - h * (e === b ? 0.5 : 0.72)); x = e; } c.lineTo(b, y); }
  function drawTower() {
    const c = lctx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, layer.width, layer.height); world(c);
    const top = topFloor(), roofY = -(top + 1) * RH, far = 3000;
    /* street */
    if (ART.ground) { R(c, -far, 0, far * 2, GROUND + 400, '#3c4048'); for (let x = Math.floor(-ox / scale / RW) * RW; x < (W - ox) / scale; x += RW) c.drawImage(ART.ground, x, 0, RW + 0.5, 60); } else {
    R(c, -far, 0, far * 2, GROUND + 400, '#3f4a5a'); R(c, -far, 0, far * 2, 5, '#7f8c9d');
    for (let x = -1200; x < 1900; x += 90) R(c, x, 22, 40, 3, '#cfd8dc'); }
    const sn = seasonNow(), wk = wxNow(), leaf = [['#ff9ecb', '#ffc1dd'], ['#2e9d57', '#3cb371'], ['#e67e22', '#f0a04b'], ['#dfeaf2', '#ffffff']][sn];
    if (wk === 'rain1' || wk === 'rain2') { R(c, -far, 0, far * 2, GROUND + 400, wk === 'rain2' ? 'rgba(40,58,92,.42)' : 'rgba(70,92,124,.3)'); for (let x = -900, i = 0; x < 2200; x += 118, i++) { c.fillStyle = 'rgba(178,202,230,' + (wk === 'rain2' ? 0.34 : 0.24) + ')'; c.beginPath(); c.ellipse(x + (i * 37) % 60, 15 + (i * 23) % 22, 30 + (i * 13) % 26, 3.6, 0, 0, 6.3); c.fill(); } }
    else if (wk === 'dust') R(c, -far, 0, far * 2, GROUND + 400, 'rgba(196,166,110,.3)');
    if (wk === 'snow2') { R(c, -far, 0, far * 2, GROUND + 400, 'rgba(240,246,252,.62)'); snowCap(c, -far, far, 2, 13, 1); } else if (wk === 'snow1') { R(c, -far, 0, far * 2, GROUND + 400, 'rgba(240,246,252,.26)'); R(c, -far, 0, far * 2, 7, '#fbfdff'); } else if (sn === 3) R(c, -far, 0, far * 2, 5, '#f4f8fc');
    if (ART['tree' + sn] && ART.lamp) { for (const x of [-70, -210, -350, TW + 70, TW + 210, TW + 350]) c.drawImage(ART['tree' + sn], x - 46, -106.5, 92, 115); for (const x of [-140, TW + 136]) c.drawImage(ART.lamp, x - 10, -75, 20, 80); } else {
    for (const x of [-60, -200, -340, TW + 60, TW + 200, TW + 340]) { R(c, x - 3, -46, 6, 46, '#6d4c41'); C(c, x, -58, 22, leaf[0]); C(c, x - 14, -44, 14, leaf[1]); C(c, x + 14, -44, 14, leaf[1]); }
    for (const x of [-130, TW + 126]) { R(c, x, -64, 3, 64, '#455a64'); R(c, x - 6, -68, 15, 5, '#ffe9a8', 2); } }
    drawBelow(c);
    /* shell */
    R(c, -10, roofY - 6, TW + 20, -roofY + 6, K('#565b82', '#d5d9de')); R(c, -10, roofY - 6, 10, -roofY + 6, K('#454a70', '#b4bac3')); R(c, TW, roofY - 6, 10, -roofY + 6, K('#454a70', '#b4bac3'));
    /* lobby */
    if (ART.lobby) { c.drawImage(ART.lobby, 0, -RH, TW, RH); c.font = '700 12px ' + FONT; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = '#ffd35a'; c.fillText(cls ? 'Class ' + cls.code + ' Tower' : 'Lobby', 140, cls && cls.stars ? -59 : -55); c.textAlign = 'left'; if (cls) for (let i = 0; i < (cls.stars || 0); i++) star(c, 140 + (i - (cls.stars - 1) / 2) * 13, -47.5, 5, '#ffd35a'); } else {
    R(c, 0, -RH, TW, RH, '#e9dcc3'); R(c, 0, -8, TW, 8, '#b08d57'); R(c, 0, -RH, TW, 6, '#b08d57');
    for (const x of [0, TW - 34]) { R(c, x, -50, 34, 50, '#8fd0f5'); R(c, x + 16, -50, 2, 50, '#fff'); }
    R(c, 96, -30, 90, 22, '#7b5a3a', 3); R(c, 96, -33, 90, 4, '#d7b98a'); plant(c, 70, -8); plant(c, TW - 70, -8); plant(c, 212, -8);
    R(c, TW - 250, -28, 60, 20, '#c0392b', 5); R(c, TW - 250, -36, 60, 10, '#e05a4b', 4); R(c, TW - 170, -28, 60, 20, '#c0392b', 5); R(c, TW - 170, -36, 60, 10, '#e05a4b', 4);
    c.font = '700 15px ' + FONT; c.textBaseline = 'middle'; c.fillStyle = '#6b4a2f'; c.fillText(cls ? 'Class ' + cls.code + ' Tower' : 'Lobby', 100, -52); if (cls) for (let i = 0; i < (cls.stars || 0); i++) star(c, 250 + i * 15, -53, 6, '#ffb400'); }
    /* floors */
    const used = {};
    if (cls) for (const r of cls.rooms) {
      for (let k = 0; k < spanOf(r); k++) used[r.floor + ':' + (r.slot + k)] = 1;
      c.save(); c.translate(slotX(r.slot), -(r.floor + 1) * RH); drawRoom(c, r.type, r.level, roomOpts(r));
      if (selId && r.owner === selId) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.setLineDash([6, 4]); c.strokeRect(2, 2, RW * spanOf(r) - 4, RH - 8); c.setLineDash([]); }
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
    drawInfra(c, top);
    /* roof */
    if (ART.roof) { R(c, -16, roofY - 5, TW + 32, 5, '#c9ced6'); R(c, -16, roofY - 1, TW + 32, 1, '#8d939e'); c.drawImage(ART.roof, -16, roofY - 5 - 122, TW + 32, 122); } else {
    R(c, -16, roofY - 12, TW + 32, 12, K('#3d4166', '#7d838c'), 3); R(c, LX - 8, roofY - 34, LW + 16, 24, K('#565b82', '#c4c9d0'), 3); R(c, LX + LW / 2 - 2, roofY - 70, 4, 38, K('#9aa0c8', '#59606e')); C(c, LX + LW / 2, roofY - 72, 4, '#ff6b6b'); }
    if (ART.roof && ART['tree' + sn]) for (const q of [0.17, 0.375, 0.6, 0.795]) for (const k of [-34, 34]) c.drawImage(ART['tree' + sn], TW * q + k - 31, roofY - 14 - 78, 62, 78);      // the roof garden shows the season
    if (wk === 'snow1' || wk === 'snow2') { snowCap(c, -16, TW + 16, roofY - 18, wk === 'snow2' ? 15 : 6, 0); if (ART.roof) snowCap(c, LX - 14, LX + LW + 14, roofY - 47, wk === 'snow2' ? 11 : 5, 0); }
    if (infra >= 7) { const px = HELI_X, w = 150, y = roofY - PAD_H; for (const q of [-58, -20, 20, 58]) R(c, px + q - 3, y, 6, PAD_H - 5, '#59606e'); R(c, px - w / 2, y - 3, w, 9, '#3a4256', 3); R(c, px - w / 2, y - 3, w, 2.5, '#ffd35a', 1); for (let k = 0; k < 5; k++) C(c, px - w / 2 + 8 + k * (w - 16) / 4, y - 5, 2.6, '#ff6b6b'); R(c, px - 14, y + 8, 28, 24, '#e8b923', 4); c.font = '800 20px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#1b1e28'; c.fillText('H', px, y + 21); c.textAlign = 'left'; }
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
      for (let f = 1; f <= placeTop(); f++) for (let k = 0; k < SLOTS; k++) if (fits(cls.rooms, placing, f, k) || ALL[placing].w === 2 && fits(cls.rooms, placing, f, k - 1)) {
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
  const wxClock = () => (window.__wxT !== undefined ? window.__wxT : performance.now() / 1000), skyArgs = (c, night) => ({ c, W, H, t: wxClock(), kind: wxNow(), season: seasonNow(), night, low: lowFx });
  /* what falls in front of everything outside. The rooms stay clear; only when a tall tower hides the sky, a little of it passes in front of them too */
  function drawFront(c, night) {
    const WX = window.H9Weather; if (!WX) return; const o = skyArgs(c, night), roof = gy - (day ? day.top + 1 : topFloor() + 1) * RH * scale, x0 = ox - 12 * scale, x1 = ox + (TW + 12) * scale;
    c.save(); c.setTransform(dpr, 0, 0, dpr, 0, 0); if (roof < H * 0.16 && !WX_DRY.includes(o.kind)) { c.globalAlpha = 1; c.save(); c.beginPath(); c.rect(x0, Math.max(0, roof), x1 - x0, gy - Math.max(0, roof)); c.clip(); WX.fall(o, 1, 0.3); c.restore(); }
    c.beginPath(); c.rect(0, 0, W, Math.max(0, roof)); c.rect(0, Math.max(0, roof), x0, H); c.rect(x1, Math.max(0, roof), W - x1, H); c.rect(x0, gy + 2, x1 - x0, basements() ? 1 : H); c.clip(); WX.fall(o, 1);
    c.restore(); world(c); if (o.kind === 'rain1' || o.kind === 'rain2') { const top = -(day ? day.top + 1 : topFloor() + 1) * RH; WX.splash(o, -14, TW + 14, top - 4, 46, 0); WX.splash(o, -ox / scale, basements() ? -14 : (W - ox) / scale, 6, basements() ? 10 : 54, 26); if (basements()) WX.splash(o, TW + 14, (W - ox) / scale, 6, 10, 26); }
  }
  const WX_DRY = ['normal', 'sunny'];
  function drawSky(hour, drift) {
    const c = ctx; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    let i = 0; while (i < SKY.length - 2 && hour >= SKY[i + 1][0]) i++;
    const a = SKY[i], b = SKY[i + 1], t = clamp((hour - a[0]) / (b[0] - a[0]), 0, 1);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, mix(a[1], b[1], t)); g.addColorStop(1, mix(a[2], b[2], t)); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const night = clamp((hour - 19) / 2, 0, 1), WX = window.H9Weather, wk = wxNow(), o = skyArgs(c, night), sunny = WX ? WX.leftSun(wk) : 1, over = WX && WX.overcast(wk); if (WX) WX.sky(o);
    if (night > 0 && !over && wk !== 'dust') { c.fillStyle = 'rgba(255,255,255,' + (night * 0.9) + ')'; for (const s of starsBg) c.fillRect(s[0] * W, s[1] * H, s[2], s[2]); }
    const sa = (hour - 6) / 13 * Math.PI;                         // sun arc 6h to 19h
    if (hour < 19.5 && sunny) { const x = W * 0.5 - Math.cos(sa) * W * 0.46, y = H * 0.62 - Math.sin(sa) * H * 0.52; if (WX) WX.sun(o, x, y); else C(c, x, y, 26, '#fff3b0'); }
    if (hour > 19 && !over) { const ma = (hour - 19) / 9 * Math.PI; C(c, W * 0.5 - Math.cos(ma) * W * 0.46, H * 0.6 - Math.sin(ma) * H * 0.5, 20, '#eef1ff'); }
    if (ART.lobby) {
      if (WX && wk !== 'normal' && wk !== 'sunny') WX.back(o); else for (const k of wk === 'sunny' ? clouds.slice(0, 2) : clouds) { const x = ((k[0] + drift * 0.02 * k[2]) % 1.2) * W - 60, y = k[1] * H, s2 = k[2] * 30; for (const [dx, dy, r] of [[0, 0, 1], [1.1, -0.25, 1.25], [2.3, 0.05, 1.05], [3.3, 0.2, 0.8], [1.6, 0.3, 1.3]]) { const g2 = c.createRadialGradient(x + dx * s2, y + dy * s2, 0, x + dx * s2, y + dy * s2, r * s2); g2.addColorStop(0, 'rgba(255,255,255,' + (0.62 - night * 0.45) + ')'); g2.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g2; c.fillRect(x + (dx - r) * s2, y + (dy - r) * s2, 2 * r * s2, 2 * r * s2); } }
      if (WX && (wk === 'normal' || wk === 'sunny')) WX.fall(o, 0);
      const low = mix(a[2], b[2], t), far = low.startsWith('rgb') ? low : low; world(c);
      const mist = { rain1: 0.62, rain2: 0.5, snow1: 0.55, snow2: 0.3, dust: 0.45 }[wk] || 1;
      if (mist === 1) { c.globalAlpha = 0.55; c.fillStyle = far; c.fillRect(-3000, -60, 6000, 60); }
      for (let pass = 0; pass < 2; pass++) { c.globalAlpha = 1; c.fillStyle = pass ? 'rgba(58,80,112,' + (0.3 + night * 0.35) * mist + ')' : 'rgba(80,106,142,' + (0.17 + night * 0.3) * mist + ')';
        for (let i = -14; i < 26; i++) { const r1 = Math.abs(Math.sin(i * 12.9898 + pass * 7.1) * 43758.5453) % 1, r2 = Math.abs(Math.sin(i * 78.233 + pass * 3.3) * 43758.5453) % 1, bw = 70 + r1 * 90, bh = (pass ? 90 : 170) + r2 * (pass ? 190 : 300), bx = i * 128 + pass * 61 + r2 * 40; c.fillRect(bx, -bh, bw, bh); if (night > 0 && !lowFx) { const f = c.fillStyle; c.fillStyle = 'rgba(255,214,130,' + night * 0.55 + ')'; for (let k = 0; k < 9; k++) { const q = Math.abs(Math.sin(i * 31.7 + k * 57.3 + pass * 11) * 9999) % 1, q2 = Math.abs(Math.sin(i * 17.1 + k * 91.7 + pass * 5) * 9999) % 1; c.fillRect(bx + 8 + Math.floor(q * (bw - 20) / 12) * 12, -bh + 12 + Math.floor(q2 * (bh - 40) / 16) * 16, 6, 8); } c.fillStyle = f; } if (r1 > 0.55) c.fillRect(bx + bw * 0.3, -bh - 16, bw * 0.4, 16); } }
      c.globalAlpha = 1; c.setTransform(dpr, 0, 0, dpr, 0, 0); return; }
    c.fillStyle = 'rgba(255,255,255,' + (0.85 - night * 0.6) + ')';
    for (const k of clouds) { const x = ((k[0] + drift * 0.02 * k[2]) % 1.2) * W - 60, y = k[1] * H, s = k[2] * 22; c.beginPath(); c.arc(x, y, s, 0, 6.3); c.arc(x + s, y - s * 0.4, s * 1.1, 0, 6.3); c.arc(x + s * 2.1, y, s * 0.9, 0, 6.3); c.fill(); }
  }

  /* ---------- people ---------- */
  const stressOf = p => (day ? clamp((p.waited || 0) / (p.wait || 5), 0, 1) : 0);
  /* what somebody bought and carries: flowers or an ice cream */
  function drawCarry(c, p, fy, k) {
    const px = p.x + (p.face || 1) * 7.5 * k, py = fy - 23 * k; c.save(); c.translate(px, py); c.scale(0.72, 0.72); c.translate(-px, -py);
    const x = px, y = py; if (p.carry === 'cone') { c.fillStyle = '#d99a4e'; c.beginPath(); c.moveTo(x - 3.4, y); c.lineTo(x + 3.4, y); c.lineTo(x, y + 9); c.fill(); C(c, x, y - 2, 4.4, ['#ff9ec2', '#a8e0c0', '#fff0a8'][p.n % 3]); C(c, x, y - 7, 3.4, '#8a5a3c'); c.restore(); return; }
    c.fillStyle = '#f6e7c8'; c.beginPath(); c.moveTo(x - 6, y - 2); c.lineTo(x + 6, y - 2); c.lineTo(x, y + 11); c.fill(); for (let i = 0; i < 6; i++) C(c, x + Math.cos(i * 1.05) * 4.6, y - 5 + Math.sin(i * 1.05) * 3.6, 3, ['#e0415f', '#ffffff', '#ffd35a', '#ff9ec2', '#b890e8', '#e0415f'][i]); C(c, x, y - 5, 3, '#ff9ec2');
    c.restore();
  }
  function drawPersonArt(c, p, y) {
    if (p.size > 1 && !p.mate) { const n = Math.min(4, p.size); for (let i = n - 1; i > 0; i--) drawPersonArt(c, Object.assign({}, p, { mate: i, x: p.x - (p.face || 1) * i * 11, av: (p.av + i * 3) % 8, ph: p.ph + i * 2.1, waited: 0, small: p.key === 'family' && i > 1 }), y); }
    
    const col = p.vip ? 40 : p.look * 8 + p.av, walk = p.state === 'walk';
    const row = walk ? [0, 1, 2, 1][Math.floor(p.ph / 1.6) % 4] : 1, bob = p.state === 'in' ? Math.sin(p.ph * 0.5) * 0.5 : 0, ride = p.state === 'ride', k = (p.vip ? 1.14 : p.small ? 0.72 : 1) * (ride ? 0.86 : 1), fy = y - (ride ? 20.5 : 7);
    c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(p.x, fy, 8 * k, 2.2, 0, 0, 6.2832); c.fill();
    c.save(); c.translate(p.x, fy + bob); c.scale(k * (p.face || 1), k);
    c.drawImage(ART.people, col * PCW, row * PCH, PCW, PCH, -PCW * PS / 2, -(PCH - 6) * PS, PCW * PS, PCH * PS); c.restore();
    if (p.carry && !p.mate && !(p.carry === 'cone' && day && day.hour > p.eaten)) drawCarry(c, p, fy + bob, k);
    if (p.vip && !p.desk) { const tw = Math.sin(p.ph * 0.35); star(c, p.x, y - 62 + tw * 2, 8, '#ffd35a'); for (let i = 0; i < 3; i++) { const a = p.ph * 0.25 + i * 2.1, r = 2.2 + Math.sin(p.ph * 0.5 + i) * 1.4; star(c, p.x + Math.cos(a) * 20, y - 34 + Math.sin(a) * 22, Math.max(1, r), '#fff7c2'); } }
    else if (stressOf(p) > 0.6) { c.fillStyle = '#ff3b5c'; c.font = '700 13px ' + FONT; c.textAlign = 'center'; c.fillText('!', p.x, y - 50); c.textAlign = 'left'; }
  }
  /* Mr. James sits at his desk in his office, but only while he is nowhere else: not on a day when he comes as the star, and before a visit he is still on his way */
  function atDesk() {
    const d = day; if (!d) return true; if (d.hour < 8 || d.hour > 20) return false;
    return !(d.ev.some(e => e.def.star) || (d.vip && !d.vip.done) || d.people.some(p => p.vip || p.star));
  }
  let deskSeen = 0;      // counts drawings, for the tests
  function deskJames(c) {
    deskSeen++;
    c.save(); c.beginPath(); c.rect(RW - 24, 18, 48, 23); c.clip(); c.translate(RW, 89); c.scale(1.2, 1.2);
    drawPerson(c, { vip: true, desk: true, x: 0, ph: day ? day.t * 4 : 0, state: 'in', av: 0, look: 0, size: 1, face: 1, wait: 1, waited: 0 }, 0); c.restore();
  }
  function drawPerson(c, p, y) {
    if (p.star && !p.vip) p = Object.assign({}, p, { vip: true });      // the famous star is Mr. James and looks like him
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
  /* Mr. James: tall, navy suit, gold tie, swept hair, sparkles */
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
  const liftX = i => { const n = day && day.cols || CARS; return LX + LW * ((i % n) + 0.5) / n; };                         // car centre
  const inWindow = (T, hour) => T.win.some(w => hour >= w[0] && hour <= w[1]);
  /* The next stop is chosen when somebody is ready for it, from what they want, the hour, the distance, the price, the crowd and what they did before. */
  function choose(p, types, why) {
    const P = p.prof, hour = day.hour, last = p.last, L = last && LINKS[last.type]; let tot = 0; const ws = [];
    for (const r of day.rooms) {
      let w = 0; const T = ALL[r.type], like = types ? (types.includes(r.type) ? (r.type === 'store' && (hour < 9.5 || hour > 20.5) ? 1.6 : MEAL[r.type] || 1) : 0) : (P.like[r.type] || 0.12);
      if (like && r !== last && !p.no.includes(r) && !(BEDS.includes(r.type) && why !== 'sleep') && !HOMES.includes(r.type) && !(r.type === 'office' && why !== 'work') && !(r.type === 'jamesoffice' && (p.star || !P.like.jamesoffice))) {
        const price = econ.priceOf(r); if (price <= p.money) {
          w = like * day.app[r.id] * (day.em ? (day.em[r.type] || 1) * (day.hot[r.id] || 1) : 1) * (why === 'sleep' || why === 'work' || inWindow(T, hour) ? 3 : 0.6) / (1 + (P.far || 0.09) * Math.abs(r.floor - p.floor)) * (1 - 0.45 * price / p.money);
          if (L && L[r.type]) w *= L[r.type]; if (last && last.floor === r.floor) w *= 1.35; if (p.done[r.type]) w *= 0.25; if (P.calm && day.meta[r.id].loud) w *= 0.5;
          if (P.hope) w *= r.level < P.hope && !T.lm ? 0.6 : r.level >= 5 ? 2 : 1; if (r.type === 'shop' && r.style) w *= wareOf(r, p.key); if ((day.occ[r.id] || 0) >= day.seats[r.id]) w *= 0.45;
        }
      }
      tot += w; ws.push(w);
    }
    if (tot <= 0) return null;
    let k = rand() * tot; for (let i = 0; i < ws.length; i++) { k -= ws[i]; if (k <= 0 && ws[i] > 0) return day.rooms[i]; }
    return null;
  }
  /* what somebody wants now: a kind of room, a reason and, for work, an hour to stay until */
  function wish(p) {
    const h = day.hour, P = p.prof, had = p.had;
    if (h > 22.3 && !(p.sleep && !p.bed)) return null;
    if (p.res) return resWish(p, h);
    if (p.key === 'worker') {
      if (!had.coffee) { had.coffee = 1; if (h < 9 && rand() < 0.5) return { t: ['cafe', 'bakery', 'store'], why: 'coffee' }; }
      if (!had.work) { had.work = 1; return { t: ['office'], why: 'work', until: 11.6 + rand() * 0.9 }; }
      if (!had.lunch) { had.lunch = 1; if (h < 14.5 && rand() < 0.85) return { t: LUNCH, why: 'lunch' }; }
      if (had.work === 1 && p.desk) { had.work = 2; if (h < 16) return { room: p.desk, why: 'work', until: 17 + rand() * 1.2 }; }
      if (!had.after) { had.after = 1; if (rand() < 0.55) return { t: ['gym', 'arcade', 'restaurant', 'karaoke', 'shop', 'lounge', 'cinema', 'sushi', 'bookshop', 'pcbang', 'bowling', 'fastfood', 'florist', 'skyrest'], why: 'after' }; }
      return null;
    }
    if (p.woke && !had.breakfast) { had.breakfast = 1; if (rand() < 0.75) return { t: ['bakery', 'cafe', 'store'], why: 'breakfast' }; }
    if (p.sleep && !p.bed && (h > 19 || p.key === 'traveler' && !had.checkin)) { had.checkin = 1; if (p.key === 'traveler' && h < 18.5 && rand() < 0.35) return { why: 'visit' }; return { t: BEDS, why: 'sleep' }; }
    if (p.stops <= 0 || h > 21.8) return null;
    if (!had.lunch && h > 11.3 && h < 14 && rand() < 0.35) { had.lunch = 1; return { t: LUNCH, why: 'lunch' }; }
    if (day.wx.hot && !had.hot && h > 9) { had.hot = 1; if (rand() < day.wx.hot) return { t: ['restaurant', 'fastfood', 'sushi'], why: 'warm' }; }
    if (!had.dinner && h > 17.7 && h < 20.8 && rand() < 0.3) { had.dinner = 1; return { t: ['restaurant', 'sushi', 'fastfood', 'skyrest'], why: 'dinner' }; }
    return { why: 'visit' };
  }
  /* ---------- people who live here ----------
     The same people every day, made from the room's id, so nothing about them has to be saved. They get up at home, have breakfast in the tower, go to
     work or school (in a tower office when there is one), come back in the evening and sleep at home. GUESS: every number */
  const JOBS = { work: 'office worker', school: 'student', calm: 'retired', house: 'works from home' };
  function residentOf(r, i) {
    let h = 2166136261; const k = r.id + ':' + i; for (let j = 0; j < k.length; j++) h = Math.imul(h ^ k.charCodeAt(j), 16777619); const g = mulberry(h), q = g(), job = q < 0.45 ? 'work' : q < 0.7 ? 'school' : q < 0.85 ? 'house' : 'calm';
    return { name: FIRST[Math.floor(g() * FIRST.length)] + ' ' + LAST[Math.floor(g() * LAST.length)], job, look: { work: 0, school: 3, house: 2, calm: 4 }[job], av: Math.floor(g() * 8), up: job === 'work' ? 6.4 + g() * 1.1 : job === 'school' ? 7 + g() : 7.6 + g() * 2 };
  }
  const livingIn = r => (HOMES.includes(r.type) ? Math.min(r.res || 0, econ.seats(r)) : 0);
  function resWish(p, h) {
    const had = p.had, J = p.res.job, home = { room: p.homeRoom, why: 'sleep' };
    if (h > 20.6) { if (!had.snack && h < 22.6 && day.rooms.some(r => r.type === 'store')) { had.snack = 1; if (rand() < 0.4) return { t: ['store'], why: 'snack' }; } return home; }
    if (!had.breakfast) { had.breakfast = 1; if (h < 11 && rand() < 0.75) return { t: ['bakery', 'cafe', 'store'], why: 'breakfast' }; }
    if (J === 'work' || J === 'school') {
      if (!had.work) { had.work = 1; if (J === 'work' && rand() < 0.6 && day.rooms.some(r => r.type === 'office')) { had.here = 1; return { t: ['office'], why: 'work', until: 11.6 + rand() * 0.9 }; } return { out: J === 'work' ? 16.8 + rand() * 1.4 : 14.2 + rand() * 2 }; }
      if (had.here && !had.lunch) { had.lunch = 1; if (h < 14.5) return { t: LUNCH, why: 'lunch' }; }
      if (had.here === 1 && p.desk) { had.here = 2; if (h < 16) return { room: p.desk, why: 'work', until: 16.8 + rand() * 1.2 }; }
    } else if (h < 16.5) {
      if (!had.walk) { had.walk = 1; return { why: 'visit' }; }
      if (!had.lunch && h > 11.2) { had.lunch = 1; return { t: LUNCH, why: 'lunch' }; }
      if (!had.rest) { had.rest = 1; return { room: p.homeRoom, why: 'rest', until: Math.max(h + 1, 14.5 + rand() * 2.5) }; }
      if (!had.walk2) { had.walk2 = 1; return { why: 'visit' }; }
    }
    if (!had.dinner && h > 16.5) { had.dinner = 1; if (rand() < 0.6) return { t: ['restaurant', 'sushi', 'fastfood', 'cafe', 'skyrest'], why: 'dinner' }; }
    if (!had.fun && h > 16) { had.fun = 1; if (rand() < 0.65) return { why: 'visit' }; }
    return home;
  }
  /* residents pay their rent when they leave home in the morning. A quiet, clean, well-liked home is worth more. */
  const rentOf = r => { const F = fxOf(r); return Math.round(econ.priceOf(r) * clamp((day.app[r.id] || 1) / (LEVELS.pull[r.level] * F.pull), 0.7, 1.35)); };
  function payRent(p) {
    const d = day, r = p.homeRoom, rent = rentOf(r); p.rent = rent; feel(p, r, true); p.trip.push([d.hour, r.id, 'home']); d.visits[r.id] = (d.visits[r.id] || 0) + 1; d.buys[r.id] = (d.buys[r.id] || 0) + 1; d.income[r.id] = (d.income[r.id] || 0) + rent; d.total++; d.cash += rent;
    if (d.onEvent) d.onEvent('pay', r); if (!d.headless) d.pops.push({ x: p.x, y: -r.floor * RH - 34, t: 0, txt: 'rent +$' + rent, vip: false, bad: false, col: roomOpts(r).color });
  }
  Object.assign(econ, { dryFor, HOMES, JOBS, residentOf, livingIn });
  const WHY = { warm: 'is cold and wants something hot', snack: 'wants a late snack', rest: 'wants a quiet hour at home', coffee: 'wants a coffee before work', work: 'has work to do', lunch: 'is hungry, it is lunchtime', after: 'finished work and wants some fun', breakfast: 'slept here and wants breakfast', sleep: 'needs a bed for the night', dinner: 'wants dinner', visit: 'felt like it', back: 'liked it last time and came back', other: 'the first choice was full', event: 'came for a special event' };
  function reason(p, r, why) {
    const L = p.last && LINKS[p.last.type]; if (why === 'visit' && L && L[r.type]) return 'fancied it after the ' + low(p.last.type);
    if (why === 'visit') return p.last && p.last.floor === r.floor ? 'it is on the same floor' : (r.rep || 60) >= 72 ? 'heard good things about it' : p.prof.like[r.type] >= 1.4 ? 'loves this kind of place' : 'felt like a look';
    return WHY[why];
  }
  function nextStop(p) {
    if (p.vip) p.goal = p.plan.shift() || null;
    else {
      p.goal = null;
      if (p.back) { const b = p.back; p.back = null; p.came = b; p.goal = b; p.why = WHY.back; p.want = { why: 'back' }; }
      if (p.first) { const w = p.first; p.first = null; const g = w.room || choose(p, w.t, w.work ? 'work' : 'event'); if (g) { p.goal = g; p.want = w.work ? { t: w.t, why: 'work', until: 11.8 + rand() * 0.7 } : { t: w.t, why: 'event' }; p.why = w.txt; } }
      for (let i = 0; !p.goal && i < 3; i++) { const w = wish(p); if (!w) break; if (w.out) { p.out = w.out; p.why = p.res.job === 'school' ? 'has classes today' : 'works in another building'; break; } const g = w.room || choose(p, w.t, w.why); if (g) { p.goal = g; p.want = w; p.why = p.res && w.why === 'sleep' ? 'lives here and is going home' : reason(p, g, w.why); } else if (w.t) { const t = w.t[0]; day.lost[t] = (day.lost[t] || 0) + p.size; } else break; }
      if (!p.goal && p.sleep && p.bed && !p.woke && !p.out) { p.goal = p.bed; if (p.res) { p.want = { why: 'sleep' }; p.why = 'lives here and is going home'; } }
    }
    const r = p.goal;
    if (r) { p.gf = r.floor; p.gx = slotX(r.slot) + 18 + rand() * (RW * spanOf(r) - 36); p.tries = 0; }
    else goHome(p);
  }
  function person(key, extra) {
    const P = PROFILES[key] || {}, side = rand() < 0.5 ? -1 : 1, size = P.size ? (key === 'family' ? 2 + Math.floor(rand() * 3) : P.size) : 1;
    const p = Object.assign({ n: day.bodies++, key, prof: P, size, look: P.look || 0, kind: P.name, x: side < 0 ? -EDGE : TW + EDGE, floor: 0, state: 'walk', ph: rnd(0, 6), speed: rnd(130, 180) * (P.slow || 1), side,
      cloth: pick(CLOTH), skin: pick(SKIN), hair: pick(['#2d2016', '#5a3825', '#111', '#c9a227', '#8d4a2a', '#6b7280']), plan: [], goal: null, last: null, no: [], done: {}, had: {}, trip: [], lift: 0, spot: 6 + rand() * (LW - 12), t: 0, car: null, name: pick(FIRST) + ' ' + pick(LAST),
      spent: 0, waited: 0, say: '', mood: null, face: -side, long: rand() < 0.45, av: Math.floor(rand() * 8), item: 0, wait: P.wait || 7 }, extra);
    p.item = { worker: 1, shopper: 2, gamer: 3, fitness: 3, student: 3, tourist: 3, traveler: 4 }[key] || (rand() < 0.3 ? 2 : 0);
    if (!p.vip) { p.money = rnd(P.money[0], P.money[1]); p.stops = P.stops[0] + Math.floor(rand() * (P.stops[1] - P.stops[0] + 1)); p.sleep = key === 'traveler' || (key === 'tourist' && rand() < 0.3) || (key === 'couple' && rand() < 0.12); day.made += size; day.kinds[key] = (day.kinds[key] || 0) + size; }
    return p;
  }
  function arrive(a) { const p = person(a.key, a.back ? { back: a.back } : null); if (a.ev) joinEvent(p, a); if (a.home) { p.home = p.floor = a.home; goHome(p); p.x = p.gx; if (!a.bus) day.used[a.home === -1 ? 'car' : 'metro'] += p.size; } if (a.bus) p.x = BUS_X + rnd(-16, 16); nextStop(p); if (p.goal) day.people.push(p); else { day.made -= p.size; day.kinds[a.key] -= p.size; } }
  /* people who come because of an event */
  const STAR_NAME = 'Mr. James';                                                    // the famous star is Mr. James (James 2026-12-22)
  function joinEvent(p, a) {
    const e = a.ev, g = e.def.grp; e.n += p.size; p.ev = e.k; if (a.first) p.first = a.first; if (g && g.sleep && rand() < g.sleep) p.sleep = true;
    if (a.bus) p.wait += 6; if (a.star) { p.star = true; p.stops = 4; p.name = STAR_NAME; p.kind = 'Famous star'; p.speed = 120; }
  }
  const HELI_X = LX + LW + 330, BUS_X = LX + LW + 200, CAR_X = LX - 70, carX = d => (d.infra >= 4 ? LX - 330 : CAR_X), isOn = e => day.hour >= e.h && day.hour < e.h + e.def.len, evOn = k => day && day.ev.find(e => e.k === k && isOn(e));
  function stepEvents() {
    const d = day; let m = d.wx.like ? Object.assign({}, d.wx.like) : null; d.em = null;
    for (const e of d.ev) {
      const on = isOn(e); if (on && !e.told) { e.told = true; if (d.onEvent) d.onEvent('event', e); }
      if (e.def.out) d.cars[d.cars.length - 1].out = on; if (on && dryFor(e.k, d.wxk)) { m = m || {}; for (const t in e.def.like) m[t] = (m[t] || 1) * e.def.like[t]; }
    }
    if (m || Object.keys(d.hot).length) d.em = m || {};
  }
  /* fans follow a star to the same room */
  function starSeen(p, r) {
    const d = day, e = d.ev.find(x => x.def.star); if (!e || d.hot[r.id]) return; d.hot[r.id] = 1.7; e.rooms.push(r.id); const n = clamp(Math.round(d.want * 0.03), 3, 14);
    for (let i = 0; i < n; i++) { const a = { h: d.hour + 0.3 + rand() * 1.6, key: rand() < 0.3 ? 'shopper' : 'student', ev: e, first: { room: r, txt: 'heard that Mr. James was here' } }; let k = d.nextIn; while (k < d.plan.length && d.plan[k].h <= a.h) k++; d.plan.splice(k, 0, a); }
  }
  function vipArrives(rooms) { const p = person('vip', { vip: true, plan: rooms.slice(), speed: 95, name: 'Mr. James', cloth: '#d4af37', kind: day.starBoss ? 'Famous star and owner of the tower' : 'Owner of the tower', size: 1 }); if (day.starBoss) day.starBoss.n = 1; p.x = p.car0 = carX(day); if (day.infra >= 7) { p.x = p.car0 = HELI_X; p.home = p.floor = day.top; } else if (day.infra >= 4) p.home = p.floor = -1; nextStop(p); day.people.push(p); day.boss = p; }
  function leaveRoom(p) {
    const r = p.inRoom; if (p.res && r === p.homeRoom && !p.rent) payRent(p); if (r) { day.occ[r.id] -= p.size; p.inRoom = null; p.last = r; p.done[r.type] = 1; }
    if (!p.vip && p.mood !== null) { if (p.mood < 0.33 && rand() < 0.5) p.stops = 0; else if (p.mood > 0.75 && rand() < 0.25) p.stops++; }      // a bad stop can end the trip, a great one makes it longer
    if (!p.vip && !p.res && day.wx.bed && !p.sleep && day.hour > 15 && rand() < day.wx.bed && day.rooms.some(x => BEDS.includes(x.type))) p.sleep = true;      // too much snow to go home
    if (!p.vip && !p.res && p.stops <= 0 && !p.dry && day.wx.stay) { p.dry = 1; if (rand() < day.wx.stay) { p.stops++; day.wxs.stay += p.size; } }      // stays inside a little longer
    if (!p.vip && !p.dry && evOn('rain')) { p.dry = 1; if (rand() < 0.55) { p.stops++; evOn('rain').stay += p.size; } }                      // nobody likes to go out into the rain
    nextStop(p); p.state = 'walk';
  }
  function stepPerson(p, dt) {
    p.ph += dt * 11;
    if (p.state === 'out') { if (day.hour >= p.out) { p.out = 0; p.state = 'walk'; p.face = -p.face; nextStop(p); } return; }
    if (p.state === 'in') { if (p.t === Infinity) return; p.t -= dt; if (p.t <= 0 || day.hour > 23.3) leaveRoom(p); return; }
    if (p.state === 'queue') {                                      // waiting at the door for a seat
      p.t -= dt; if ((day.occ[p.goal.id] || 0) + p.size <= day.seats[p.goal.id]) { enter(p, p.goal); return; }
      if (p.t <= 0) giveUp(p); return;
    }
    if (p.state === 'wait') { p.waited += dt; if (p.waited > p.wait * 1.6 * day.calm && p.floor === 0 && !p.vip && !p.res) { day.gaveUp += p.size; leaveQueue(p); p.goal = null; goHome(p); p.why = 'gave up waiting for the lift'; p.state = 'walk'; } return; }
    if (p.state === 'esc') { stepEsc(p, dt); return; }
    if (p.state === 'ride') { p.x = bankOf(p).at(p.lift) + p.off; return; }
    const leg = p.floor !== p.gf ? nextLeg(p) : null, tx = leg ? leg.x : p.gx, d = tx - p.x, stepLen = p.speed * dt;
    if (Math.abs(d) > stepLen) { p.face = Math.sign(d); p.x += Math.sign(d) * stepLen; return; }
    p.x = tx;
    if (leg) { if (leg.how === 'esc') { p.state = 'esc'; p.et = 0; return; } p.to = leg.to; p.bank = leg.how; p.state = 'wait'; joinQueue(p); return; }
    const r = p.goal;
    if (!r) { if (p.out) p.state = 'out'; else p.dead = true; return; }
    if (!p.vip && (day.occ[r.id] || 0) + p.size > day.seats[r.id]) { p.state = 'queue'; p.t = p.wait * 0.3; p.queued = true; return; }
    enter(p, r);
  }
  /* ---------- ways through the building ----------
     Escalators in a glass tube on the left join floors 0 to 3. The express lift is a glass lift on the right that stops only in the lobby and on the upper half.
     The garage and the metro are floors -1 and -2, joined to the lobby by escalators. People take the way that looks quickest to them. GUESS: every number */
  const PAD_H = 46, ESC_TOP = 3, ESC_TIME = 0.8, expressFrom = top => Math.max(2, Math.ceil(top / 2)), liftSum = (x, gx, wait, v) => (Math.abs(x) + Math.abs(gx)) / v + wait;
  const escX = f => (f % 2 ? -38 : -16), escFrom = (f, up) => (f === 0 && up ? escX(0) : f === -1 ? LX - 90 : LX - 30);
  const EXPRESS_X = TW + 27, bankOf = p => (p.bank === 'sky' ? day.sky : day);
  function goHome(p) { const h = p.home || 0; p.gf = h; p.gx = p.car0 ? p.car0 : h === -1 ? 90 + (p.n * 137) % (LX - 260) : h === -2 ? 120 + (p.n * 89) % (TW - 240) : p.side < 0 ? -EDGE - 10 : TW + EDGE + 10; }
  function nextLeg(p) {
    const d = day, f = p.floor, L = p.leg; if (L && L.f === f && L.gf === p.gf && L.gx === p.gx) return L;
    const to = p.gf < 0 && f > 0 ? 0 : p.gf, mk = (how, t, x) => (p.leg = { how, to: t, x, f, gf: p.gf, gx: p.gx }); if (f < 0 || to < 0) return mk('esc', f < to ? f + 1 : f - 1, escFrom(f, f < to));
    const gx = p.gf < 0 ? LX : p.gx, v = p.speed, up = to > f ? 'up' : 'dn', q = b => (b.q[f] ? b.q[f][up].reduce((n, o) => n + o.size, 0) : 0), wait = b => 1.2 + 2.5 * q(b) / (b.cap * b.cars.length) + Math.abs(to - f) / b.liftSpeed;
    let how = 'main', x = LX + p.spot, t = liftSum(p.x - LX, gx - LX, wait(d), v);
    if (d.infra >= 3 && f <= ESC_TOP && to <= ESC_TOP && f <= d.top) { const e = liftSum(p.x + 16, gx + 16, Math.abs(to - f) * ESC_TIME, v); if (e < t) { t = e; how = 'esc'; x = escX(f); } }
    if (d.sky && (f === 0 && to >= d.sky.from || to === 0 && f >= d.sky.from)) { const e = liftSum(p.x - TW, gx - TW, wait(d.sky), v); if (e < t) { how = 'sky'; x = TW - 6 - p.spot * 0.6; } }
    return mk(how, how === 'esc' ? f + Math.sign(to - f) : to, x);
  }
  function stepEsc(p, dt) {
    const L = p.leg, a = L.x, end = L.f >= 0 && L.to >= 0 ? escX(L.to) : escFrom(L.to, false); p.et += dt / ESC_TIME; const k = Math.min(1, p.et);
    p.x = a + (end - a) * k; p.ey = L.f + (L.to - L.f) * k; p.face = Math.sign(end - a); if (k < 1) return;
    if (L.f >= 0 && L.to >= 0) day.used.esc += p.size; p.floor = L.to; p.x = end; p.state = 'walk'; p.leg = null;
  }
  const levelOf = p => (p.state === 'ride' ? p.car.f : p.state === 'esc' ? p.ey : p.floor);
  function giveUp(p) {
    const r = p.goal, d = day; d.full[r.id] = (d.full[r.id] || 0) + p.size; vote(p, r, 0.3, 'full'); p.say = econ.phrase('full', r, d.meta[r.id], d.season); p.trip.push([d.hour, r.id, 'full']); hear(p, r, ['restaurant', 'sushi'].includes(r.type) ? 'fullfood' : 'full'); p.no.push(r); p.queued = false;
    const w = p.want, g = w && w.t && p.tries < 2 ? choose(p, w.t, w.why) : null; if (g) { p.tries++; p.goal = g; p.why = WHY.other; p.gf = g.floor; p.gx = slotX(g.slot) + 18 + rand() * (RW * spanOf(g) - 36); } else { p.stops--; nextStop(p); }
    p.state = 'walk';
  }
  function vote(p, r, sat, tag) { const d = day, n = p.size * (p.prof.voice || 1); d.sat[r.id] = (d.sat[r.id] || 0) + sat * n; d.votes[r.id] = (d.votes[r.id] || 0) + n; const tg = d.tags[r.id] || (d.tags[r.id] = {}); tg[tag] = (tg[tag] || 0) + 1; }
  function enter(p, r) {
    const d = day, T = ALL[r.type], w = p.want || {}, price = econ.priceOf(r), st = T.stay, again = p.desk === r || p.bed === r;   // back at the same desk or bed: no second payment
    d.occ[r.id] = (d.occ[r.id] || 0) + p.size; p.inRoom = r; p.state = 'in';
    p.t = rnd(st[0], st[1]) * 0.45 * (p.prof.long || 1) * fxOf(r).stay; if (p.vip) p.t = 2.6; else if (w.until) p.t = Math.max(1.5, (w.until - d.hour) * SIM_LEN / 18); else if (w.why === 'sleep' || (p.bed === r && !p.woke)) { p.t = Infinity; p.bed = r; d.night[r.id] = (d.night[r.id] || 0) + p.size; }
    if (w.why === 'work') p.desk = r;
    if (p.last && !p.vip && LINKS[p.last.type] && LINKS[p.last.type][r.type]) { const k = p.last.id + '>' + r.id; d.flow[k] = (d.flow[k] || 0) + p.size; }
    if (again) { p.trip.push([d.hour, r.id, 'again']); return; }
    const buys = p.vip ? p : (LOOKING[r.type] === undefined || rand() < LOOKING[r.type] + 0.06 * (r.level - 1)) && price <= p.money;
    feel(p, r, !!buys);
    const pay = p.vip ? (p.verdict ? price * 8 : 0) : buys ? price * p.size : 0; p.spent += pay; if (!p.vip) { p.money -= buys ? price : 0; if (w.why !== 'coffee' && w.why !== 'work') p.stops--; }
    p.trip.push([d.hour, r.id, buys ? 'paid' : 'looked']);
    if (buys && !p.vip) { if (r.type === 'florist') p.carry = 'flowers'; else if (r.type === 'icecream') { p.carry = 'cone'; p.eaten = d.hour + 1.4; } }
    if (p.star || (p.vip && d.starBoss)) starSeen(p, r); if (!p.vip) for (const e of d.ev) if (isOn(e) && (e.def.like[r.type] || 1) > 1) e.v += p.size;
    d.visits[r.id] = (d.visits[r.id] || 0) + p.size; if (buys) d.buys[r.id] = (d.buys[r.id] || 0) + p.size; d.income[r.id] = (d.income[r.id] || 0) + pay; d.total += p.size; d.cash += pay;
    if (pay && !p.vip && d.onEvent) d.onEvent('pay', r);
    if (!d.headless && (pay || p.vip)) d.pops.push({ x: p.x, y: -r.floor * RH - (p.vip ? 84 : 34), t: 0, txt: p.vip ? 'Mr. James: “' + p.say + '”' : '+$' + Math.round(pay), vip: p.vip, bad: p.vip && !p.verdict, col: roomOpts(r).color });
  }
  /* What Mr. James says. Every complaint names something that is really true for that room. The six quotes marked * are by James. */
  const CHAIR = {
    cafe: ['Excellent coffee. I shall purchase this establishment immediately.'],                                                                         // *
    bakery: ['I have traveled through nine kingdoms, and this may be the finest bakery of them all.'],                                                     // *
    profit: ['Splendid. Another successful investment by yours truly.'],                                                                                 // *
    any: ['First-class work. My compliments to the owner.', 'Superb. This is how a tower should look.', 'Wonderful. I shall bring my friends here.'],
    lift: ['This elevator has taken longer than my reign as Emperor.'],                                                                                  // *
    chef: ['An interesting restaurant. Where exactly is the chef?'],                                                                                     // *
    wall: ['I specifically requested a room with a view. Why am I looking at a wall?'],                                                                  // *
    noise: ['I came for some peace. I can hear the neighbors instead.', 'Is there a festival behind this wall?'], worn: ['When was this room last cleaned? Before my coronation?', 'Someone, please, find a brush and some paint.'], crowd: ['I own this building, and I still cannot find a seat.', 'Popular, I see. Far too popular for my elbows.'],
    plain: ['A modest beginning. I expect more on my next visit.', 'Small and simple. Grow, and then invite me again.'], rep: ['People told me about this place. Now I see why.', 'Win your customers first. Then you will win me.'], seasonDown: ['A brave choice for this season.', 'I shall come back when the season suits you better.'], dull: ['Not bad. But an emperor expects more than not bad.', 'Almost. Surprise me next time.']
  };
  const praise = (r, sat) => (r.type === 'cafe' ? CHAIR.cafe : r.type === 'bakery' && r.level >= 3 ? CHAIR.bakery : []).concat(r.last > 0 ? CHAIR.profit : [], CHAIR.any.slice(0, r.type === 'cafe' || r.type === 'bakery' ? 1 : 3));
  econ.CHAIR = CHAIR;
  /* one memorable visit of the day for the newspaper: long trips and strong feelings win, with a little variety from the visitor's number */
  function reviewOf(p, r, sat, tag, buys) {
    const d = day, paid = p.trip.filter(t => t[2] === 'paid').length + (buys ? 1 : 0), t0 = p.trip.length ? p.trip[0][0] : d.hour, sc = paid * 0.28 + Math.abs(sat - 0.5) + (d.hour - t0 > 3 ? 0.3 : 0) + (p.ev ? 0.25 : 0) + ((p.n * 2654435761) >>> 0) / 4294967296 * 0.7;
    if (p.woke || (d.review && d.review.sc >= sc)) return; const f = p.trip.length ? p.trip[0][1] : r.id;
    d.review = { sc, name: p.name, kind: p.kind, rid: r.id, first: f, hours: Math.round((d.hour - t0) * 10) / 10, paid, spent: Math.round(p.spent + (buys ? econ.priceOf(r) * p.size : 0)), sat: Math.round(sat * 100), say: p.say, ev: p.ev || '' };
  }
  /* how a visitor liked a room: builds the room's reputation, tomorrow's returning customers and the thoughts shown on a click */
  function feel(p, r, buys) {
    const d = day, M = d.meta[r.id], T = ALL[r.type], P = p.prof || {}, sf = T.seas[d.season], stress = stressOf(p), tags = [], cd = econ.condOf(r); p.waited = 0;
    let sat = 0.5 + fxOf(r).sat + (sf - 1) * 0.3 * (sf < 1 ? fxOf(r).slow : 1) + rnd(-0.12, 0.12) + (HOMES.includes(r.type) ? 0 : d.wx.mood || 0); const wl = wxLike(d.wxk, r.type);
    if (M.noisy) { sat -= P.calm ? 0.28 : 0.2; tags.push(['noise', 3]); }
    if (p.queued) { sat -= 0.08; tags.push(['crowd', 2]); p.queued = false; } else if (d.occ[r.id] > 0.9 * d.seats[r.id] && d.seats[r.id] > 6 && !BEDS.includes(r.type) && !HOMES.includes(r.type) && r.type !== 'office') { sat -= 0.08; tags.push(['crowd', 2]); }
    if (p.carry === 'flowers' && ['restaurant', 'sushi', 'skyrest', 'wedding', 'ballroom', 'lounge'].includes(r.type)) sat += 0.06;      // a date with flowers goes well
    if (stress > 0.5) { sat -= 0.22 * stress; tags.push(['lift', 3]); }
    if (cd < 60) { sat -= cd < 30 ? 0.16 : 0.07; tags.push(['worn', 3]); }
    if (P.hope && r.level < P.hope) { sat -= 0.1; tags.push(['value', 2]); }
    if (!buys && !p.vip) tags.push(['price', 2]);
    if (sf >= 1.3) tags.push(['seasonUp', 2]); else if (sf <= 0.9) tags.push(['seasonDown', 2]); if (wl >= 1.3) tags.push(['up-' + d.wxk, 2.5]); else if (wl <= 0.8) tags.push(['dn-' + d.wxk, 1.5]);
    if (M.view) { sat += 0.06; tags.push(['view', 1.5]); }
    if (M.street) tags.push(['street', 1]);
    if (p.came === r) { sat += 0.05; tags.push(['back', 3]); }
    if (p.last && p.last.floor === r.floor && LINKS[p.last.type] && LINKS[p.last.type][r.type]) { sat += 0.05; tags.push(['handy', 2]); }
    if (!T.lm && r.level >= 2) tags.push(['major', 2]);
    if (r.minors) tags.push(['minor', 2]);
    if (!T.lm && r.level === 1 && !r.minors) tags.push(['plain', 1.5]);
    tags.push(['nice', 1]);
    /* what they say must fit their mood */
    const grumble = ['noise', 'crowd', 'lift', 'worn', 'value', 'price', 'seasonDown', 'plain', 'dn-' + d.wxk], happy = clamp(sat, 0, 1); if (!p.vip) for (const t of tags) if (happy >= 0.6 ? grumble.includes(t[0]) : happy < 0.4 ? !grumble.includes(t[0]) : false) t[1] = 0;
    if (happy < 0.4 && !p.vip && !tags.some(t => t[1])) tags.push(['plain', 1]);
    let tot = 0; for (const t of tags) tot += t[1]; let k = rand() * tot, tag = 'nice'; for (const t of tags) if (t[1]) { tag = t[0]; break; } for (const t of tags) { k -= t[1]; if (t[1] && k <= 0) { tag = t[0]; break; } }
    sat = clamp(sat, 0, 1); p.mood = sat;
    if (p.vip) {                                                    // Mr. James judges: reputation, upgrades, noise, crowding
      const q = sat + ((r.rep === undefined ? 60 : r.rep) - 60) / 200, ok = q >= 0.5, has = t => tags.some(x => x[0] === t); p.verdict = ok; let why = '';
      if (!ok) { why = has('worn') ? 'worn' : has('noise') ? 'noise' : has('lift') ? 'lift' : has('crowd') ? 'crowd' : BEDS.includes(r.type) && r.floor <= 3 ? 'wall' : r.level === 1 ? 'plain' : (r.rep || 60) < 45 ? 'rep' : has('seasonDown') ? 'seasonDown' : 'dull'; }
      const lines = ok ? praise(r, sat) : why === 'plain' && ['restaurant', 'sushi'].includes(r.type) ? CHAIR.chef : CHAIR[why], fresh = lines.filter(t => !d.vipRes.some(v => v.say === t)); p.say = pick(fresh.length ? fresh : lines);
      d.sat[r.id] = (d.sat[r.id] || 0) + sat; d.votes[r.id] = (d.votes[r.id] || 0) + 1;                          // his mood counts like any other visitor's
      d.vipRes.push({ id: r.id, ok, q: Math.round(q * 100), say: p.say, why: ok ? '' : why });
      if (d.onEvent) d.onEvent(ok ? 'vipGood' : 'vipBad', r); return;
    }
    p.say = econ.phrase(tag, r, M, d.season); reviewOf(p, r, sat, tag, buys); vote(p, r, sat, tag); remark(p, r, tag, sat, buys, econ.priceOf(r));
    /* delighted people come back and bring a friend, happy ones come back alone, unhappy ones stay away and warn others */
    d.again[r.id] = (d.again[r.id] || 0) + p.size * (sat >= 0.72 ? 2 : sat >= 0.5 ? 1 : sat < 0.35 ? -1 : 0);
  }
  function topTags(id, n) { const tg = (day && day.tags[id]) || {}; return Object.keys(tg).sort((a, b) => tg[b] - tg[a]).slice(0, n); }
  /* ---------- lifts ----------
     People wait in one queue per floor and direction. Twice a second each call goes to the car that can be there soonest;
     a long queue calls more than one car. Cars collect people going their way and turn when nobody is left ahead. */
  let bk = null;                                                    // the group of lifts being worked on: the main shaft (the day itself) or the express lift
  const calls = f => bk.q[f] || (bk.q[f] = { up: [], dn: [] });
  function joinQueue(p) { bk = bankOf(p); calls(p.floor)[p.to > p.floor ? 'up' : 'dn'].push(p); }
  function leaveQueue(p) { bk = bankOf(p); for (const w of ['up', 'dn']) { const q = calls(p.floor)[w], i = q.indexOf(p); if (i >= 0) q.splice(i, 1); } }
  const load = c => c.riders.reduce((n, p) => n + p.size, 0);
  const ahead = (c, k) => c.riders.some(p => (p.to - k) * c.dir > 0) || c.jobs.some(j => (j.f - k) * c.dir > 0);
  function assignCalls() {
    const d = bk; for (const c of d.cars) c.jobs = [];
    for (let f = 0; f <= d.top; f++) for (const way of ['up', 'dn']) {
      const n = d.q[f] ? d.q[f][way].length : 0; if (!n) continue; const dir = way === 'up' ? 1 : -1, used = [];
      for (let left = n; left > 0 && used.length < d.cars.length; left -= d.cap) {
        let best = null, bc = 1e9;
        for (const c of d.cars) {
          if (used.includes(c) || c.out) continue; const gap = (f - c.f) * c.dir; let cost;
          if (!c.riders.length && !c.jobs.length) cost = Math.abs(f - c.f);
          else if (gap >= 0 && dir === c.dir) cost = gap;
          else { let end = c.f; for (const p of c.riders) if ((p.to - end) * c.dir > 0) end = p.to; for (const j of c.jobs) if ((j.f - end) * c.dir > 0) end = j.f; cost = Math.abs(end - c.f) + Math.abs(end - f); }
          cost += c.jobs.length * 1.5 + c.riders.length * 6 / d.cap; if (cost < bc) { bc = cost; best = c; }
        }
        if (!best) break; best.jobs.push({ f, dir }); used.push(best);
      }
    }
  }
  function service(c, k) {
    const stay = []; let moved = false;
    for (const p of c.riders) if (p.to === k) { p.state = 'walk'; p.floor = k; p.car = null; moved = true; } else stay.push(p); c.riders = stay;
    if (!stay.length && !ahead(c, k)) { const q = calls(k); if (q.up.length || q.dn.length) c.dir = q.up.length >= q.dn.length ? 1 : -1; }
    const q = calls(k)[c.dir > 0 ? 'up' : 'dn'];
    for (let n = load(c); !c.out && q.length && n + q[0].size <= bk.cap;) { const p = q.shift(); n += p.size; p.state = 'ride'; p.car = c; p.lift = c.i; p.leg = null; if (bk === day.sky) day.used.sky += p.size; p.off = rnd(-7, 7); c.riders.push(p); moved = true; }
    c.jobs = c.jobs.filter(j => !(j.f === k && (j.dir === c.dir || !c.riders.length))); if (moved) c.pause = 0.25; return moved;
  }
  const stopsAt = (c, k) => c.riders.some(p => p.to === k) || c.jobs.some(j => j.f === k && ((j.dir === c.dir && load(c) < bk.cap - 3) || !ahead(c, k)));
  function stepCar(c, dt) {
    if (c.pause > 0) { c.pause -= dt; return; } if (c.out && !c.riders.length) return;
    if (c.f === Math.round(c.f) && stopsAt(c, c.f) && service(c, c.f)) return;
    if (!c.riders.length && !c.jobs.length) { if (c.i || c.f === 0) return; c.dir = -1; }           // an idle first car waits in the lobby
    else if (!ahead(c, c.f)) c.dir = -c.dir;
    const nf = c.f + c.dir * bk.liftSpeed * dt, ni = c.dir > 0 ? Math.floor(c.f + 1e-9) + 1 : Math.ceil(c.f - 1e-9) - 1;
    if ((nf - ni) * c.dir >= 0) { c.f = clamp(ni, 0, bk.top); if (stopsAt(c, c.f)) service(c, c.f); return; }
    c.f = nf;
  }
  /* a change of weather or season, from this step on. It is written down in the day's plan, so a day that is finished later or watched again comes out the same */
  function setWx(d, x) {
    d.wxk = WEATHER[x[1]] ? x[1] : 'normal'; d.wx = wxOf(d.wxk); d.calm = d.calm0 * (d.wx.calm || 1); if (!d.wxs.seen.includes(d.wxk)) d.wxs.seen.push(d.wxk);
    if (x[2] !== d.season) { d.season = x[2]; for (const r of d.rooms) d.app[r.id] = econ.appeal(r, d.season, d.rooms, d.gold.includes(r.id)).m; }
  }
  function stepDay(dt) {
    const d = day; d.step++; d.t = d.step * SIM_DT; d.hour = 6 + 18 * d.step / SIM_STEPS;
    while (d.wxs.next.length && d.wxs.next[0][0] <= d.step) setWx(d, d.wxs.next.shift());
    if (d.ev.length || d.wx.like) stepEvents(); else d.em = null;
    while (d.nextIn < d.plan.length && d.plan[d.nextIn].h <= d.hour) { const a = d.plan[d.nextIn++]; if (d.wx.crowd && !a.home && !a.ev && rand() >= d.wx.crowd) { d.wxs.away += PROFILES[a.key].size || 1; if (a.back) d.back--; } else arrive(a); }
    if (d.vip && !d.vip.told && d.hour >= d.vip.tell) { d.vip.told = true; if (d.onEvent) d.onEvent('vipComing', d.vip.at); }
    if (d.vip && !d.vip.done && d.hour >= d.vip.at) { d.vip.done = true; vipArrives(d.vip.plan); if (d.onEvent) d.onEvent('vipHere'); }
    const hh = Math.floor(d.hour); if (hh !== d.lastHour) { d.lastHour = hh; if (d.onEvent) d.onEvent('hour', hh); }
    for (const b of [d, d.sky]) if (b) { bk = b; if (d.step % 10 === 0) assignCalls(); for (const c of b.cars) stepCar(c, dt); }
    for (const p of d.people) stepPerson(p, dt);
    if (d.people.some(p => p.dead)) d.people = d.people.filter(p => !p.dead);
    for (const q of d.pops) q.t += dt; if (d.pops.length && d.pops[0].t > (d.pops[0].vip ? 4 : 1)) d.pops.shift();
  }
  /* At most about 170 people are drawn, or 60 with Simple effects. This is only what is painted: everybody still walks, waits and pays. */
  const hidden = p => day.every > 1 && !p.vip && p.n % day.every !== 0 && !(insp && insp.p === p);

  /* ================= the staging of a day =================
     Only pictures: opening shutters, lights, curtains, cleaners and speech bubbles. Nothing here changes a number or uses the day's dice. */
  const SHUTTER = ['cafe', 'shop', 'bookshop', 'bakery', 'restaurant', 'sushi', 'arcade', 'icecream', 'florist', 'fastfood'];
  const TABLE = { cafe: '#8a623c', restaurant: '#f4efe6', sushi: '#c79a62', office: '#8d939e', cinema: '#7a1f2b', concert: '#7a1f3a', karaoke: '#7a35a0', lounge: '#5a4030', wedding: '#fbf7f2', bakery: '#8a5a30', icecream: '#ffffff', fastfood: '#ffffff', pcbang: '#20222c', skyrest: '#fbf7f2' };
  /* opens about an hour before its first busy time and closes a little after the last one */
  const hoursOf = type => { const w = ALL[type].win; return type === 'store' ? [0, 25] : type === 'office' ? [6.9, 19] : [Math.max(6.2, w[0][0] - 1), Math.min(23.7, w[w.length - 1][1] + 0.8)]; };
  const asleep = p => p.t === Infinity && p.bed === p.inRoom && day.hour > 21.3;
  /* Short days give more time to the rush hours, so they stay easy to follow. A 90-second day runs evenly. */
  const RUSH = [[7.3, 9.4], [11.5, 13.6], [17.4, 20]];
  function paceFor(len) {
    const k = len >= 88 ? 1 : len >= 70 ? 1.3 : 1.6, slow = h => (RUSH.some(w => h >= w[0] && h < w[1]) ? 1 / k : 1); let sum = 0;
    for (let i = 0; i < SIM_STEPS; i++) sum += 1 / slow(6 + 18 * i / SIM_STEPS); const f = sum / SIM_STEPS; return h => slow(h) * f;
  }
  function stageRooms(c, dt) {
    const d = day, sh = d.sh || (d.sh = {}), coming = {}; for (const p of d.people) if (p.goal && p.floor === p.goal.floor && p.state !== 'in') coming[p.goal.id] = 1;
    for (const r of d.rooms) {
      const h = hoursOf(r.type), busy = (d.occ[r.id] || 0) > 0 || coming[r.id], home = HOMES.includes(r.type), bed = BEDS.includes(r.type), want = bed || home || busy || (d.hour >= h[0] && d.hour < h[1]) ? 1 : 0;
      let o = sh[r.id] === undefined ? want : sh[r.id]; o = clamp(o + clamp(want - o, -dt * 1.4, dt * 1.4), 0, 1); sh[r.id] = o;
      const x = slotX(r.slot), y = -(r.floor + 1) * RH, w = RW * spanOf(r);
      if (o < 1) {
        if (SHUTTER.includes(r.type)) { const sh2 = (RH - 37) * (1 - o); R(c, x + 3, y + 18, w - 6, sh2, '#a3abb8'); c.fillStyle = '#7f8896'; for (let k = 0; k < sh2 - 2; k += 6) c.fillRect(x + 3, y + 18 + k, w - 6, 1.5); R(c, x + 3, y + 16 + sh2, w - 6, 3, '#5d6675'); }
        else { c.fillStyle = 'rgba(8,10,28,' + (0.55 * (1 - o)) + ')'; c.fillRect(x + 3, y + 18, w - 6, RH - 37); }
      }
      if (r.type === 'themepark' && !lowFx) ferris(c, x, y, d.t); if (r.type === 'jamesoffice' && atDesk()) { c.save(); c.translate(x, y); deskJames(c); c.restore(); }
      if (busy && !lowFx) glowOf(c, r, x, y, w, d.t);
      if (home) {                                                  // dark at night, a warm light while somebody is at home and awake
        const inside = d.people.filter(p => p.inRoom === r), up = inside.some(p => !asleep(p) && !(d.hour < 7.5 && p.res && d.hour < p.res.up - 0.3)), k = d.homeLight = d.homeLight || {}, to = up ? 0 : 1; k[r.id] = k[r.id] === undefined ? to : clamp(k[r.id] + clamp(to - k[r.id], -dt * 1.5, dt * 1.5), 0, 1);
        c.fillStyle = 'rgba(10,12,40,' + ((d.hour > 18 || d.hour < 8 ? 0.55 : 0.2) * k[r.id]) + ')'; c.fillRect(x + 3, y + 18, w - 6, RH - 37);
        if (inside.length && !up) { c.font = '700 13px ' + FONT; c.fillStyle = '#dfe6ff'; for (let i = 0; i < 3; i++) { const q = (d.t * 0.25 + i / 3) % 1; c.globalAlpha = 1 - q; c.fillText('z', x + 34 + i * 5 + q * 6, y + 44 - q * 20); } c.globalAlpha = 1; }
      }
      if (bed && d.night[r.id] && d.hour > 20.8) {                  // curtains close and the lights go out
        const k = clamp((d.hour - 21) / 0.8, 0, 1), a = r.type === 'hotel' ? [x + 10, 37] : [x + 60, 86], hw = a[1] / 2 * k; for (const cx of [a[0] - 2, a[0] + a[1] + 2 - hw]) { R(c, cx, y + 15, hw, 27, '#b9687c'); c.fillStyle = 'rgba(70,20,40,.45)'; for (let q = 3; q < hw - 1; q += 6) c.fillRect(cx + q, y + 16, 2, 26); } R(c, a[0] - 4, y + 13.5, a[1] + 8, 2.5, '#e0b96a');
        c.fillStyle = 'rgba(10,12,40,' + (0.45 * k) + ')'; c.fillRect(x + 3, y + 18, w - 6, RH - 37);
        if (k === 1) { c.font = '700 13px ' + FONT; c.fillStyle = '#dfe6ff'; for (let i = 0; i < 3; i++) { const q = (d.t * 0.25 + i / 3) % 1; c.globalAlpha = 1 - q; c.fillText('z', x + w * 0.55 + i * 5 + q * 6, y + 46 - q * 22); } c.globalAlpha = 1; }
      }
    }
  }
  function glowOf(c, r, x, y, w, t) {
    const ty = r.type; if (!['arcade', 'cinema', 'karaoke', 'concert', 'aquarium', 'lounge', 'pcbang', 'bowling', 'ballroom'].includes(ty)) return;
    if (ty === 'bowling') return strike(c, r, x, y, t);
    c.save(); c.beginPath(); c.rect(x + 3, y + 18, w - 6, RH - 26); c.clip(); c.globalCompositeOperation = 'lighter';
    if (ty === 'arcade' || ty === 'pcbang') { const cs = ['255,79,216', '79,216,255', '255,211,90', '109,255,156']; for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(' + cs[(i + Math.floor(t * 3)) % 4] + ',' + (0.12 + 0.1 * Math.sin(t * 7 + i * 2)) + ')'; c.fillRect(x + 8 + i * 24, y + 20, 22, 36); } }
    else if (ty === 'cinema') { c.fillStyle = 'rgba(210,225,255,' + (0.08 + 0.07 * Math.sin(t * 5) * Math.sin(t * 2.3)) + ')'; c.fillRect(x, y, w, RH); }
    else if (ty === 'aquarium') { c.fillStyle = 'rgba(120,220,255,.12)'; for (let i = 0; i < 4; i++) c.fillRect(x + ((i * 42 + t * 12) % 160), y + 18, 9, 40); }
    else { const cs = ty === 'lounge' || ty === 'ballroom' ? ['255,190,110', '255,150,90'] : ty === 'concert' ? ['255,230,170', '255,170,210'] : ['255,95,208', '95,208,255', '255,211,90']; cs.forEach((q, i) => { const a = x + w / 2 + Math.sin(t * 0.9 + i * 2.2) * 45; c.fillStyle = 'rgba(' + q + ',.17)'; c.beginPath(); c.moveTo(x + w * (0.3 + i * 0.2), y + 16); c.lineTo(a - 13, y + RH); c.lineTo(a + 13, y + RH); c.fill(); }); }
    c.restore();
  }
  /* balls roll down the lanes; every few throws all the pins fall */
  function strike(c, r, x, y, t) {
    const lv = r.level, lanes = lv === 4 ? 6 : lv === 5 ? 3 : 4, step = 22.5, x0 = x + (lv === 5 ? 45 : lv === 4 ? 87 : 90) - (lanes - 1) * step / 2;
    for (let i = 0; i < lanes; i++) { const n = Math.floor(t / 3 + i * 0.37), q = frac(t / 3 + i * 0.37); if ((n * 7 + i * 3) % 5 === 0) continue; const X = x0 + i * step; if (q < 0.45) { const k = q / 0.45; C(c, X, y + 59 - k * 12, 3.4 - k * 1.4, ['#d2414f', '#2f6fd0', '#2f9a5a', '#8a4ad0'][(i + n) % 4]); } else if (q < 0.9 && (n + i) % 3 === 0) { c.globalAlpha = clamp((0.9 - q) * 5, 0, 1); c.font = '800 9px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; const Y = y + 40 - (q - 0.45) * 16; R(c, X - 20, Y - 6, 40, 12, '#ffd35a', 5); c.fillStyle = '#7a1f2b'; c.fillText('STRIKE!', X, Y + 0.5); c.textAlign = 'left'; c.globalAlpha = 1; } }
  }
  /* early and late: a few cleaners go up and down the floors */
  function drawCleaners(c) {
    const d = day; if (d.hour > 7.7 && d.hour < 22.9) return; const n = lowFx ? 2 : Math.min(6, 2 + Math.floor(d.top / 2)), len = LX - 60;
    for (let i = 0; i < n; i++) {
      const f = i === 0 ? 0 : 1 + (i * 2 - 1) % Math.max(1, d.top), left = i % 2 === 0, q = (d.t * 34 + i * 137) % (len * 2), back = q > len, x = (left ? 30 : LX + LW + 30) + (back ? len * 2 - q : q), face = back ? -1 : 1, y = -f * RH;
      drawPerson(c, { x, floor: f, state: 'walk', ph: d.t * 6 + i, face, cloth: '#1f9c8f', skin: SKIN[i % SKIN.length], hair: '#2d2016', look: 0, av: i, item: 0, waited: 0, wait: 9, n: 0 }, y);
      R(c, x - 6, y - 24, 12, 4, '#ffd35a', 1); c.strokeStyle = '#8a6a48'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + face * 4, y - 30); c.lineTo(x + face * 15, y - 7); c.stroke(); R(c, x + face * 15 - 6, y - 9, 12, 4, '#eef3f7', 2);
      R(c, x - face * 19 - 6, y - 15, 12, 10, '#2f8fd0', 2);
    }
  }
  /* ---------- pictures of the events and of the visit of Mr. James; nothing here changes a number ---------- */
  const evK = e => clamp(Math.min((day.hour - e.h) / 0.4, (e.h + e.def.len - day.hour) / 0.4), 0, 1), frac = v => v - Math.floor(v);
  function drawWeather(c) {
    const e = day.ev.find(x => x.def.sky && isOn(x)); if (!e) return; const k = evK(e), t = day.t, n = lowFx ? 40 : 150; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (e.def.sky === 'rain') { c.fillStyle = 'rgba(52,62,84,' + 0.58 * k + ')'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(214,230,255,' + 0.6 * k + ')'; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i < n; i++) { const x = frac(i * 0.6180339) * (W + 80), y = frac(i * 0.7548777 + t * (1.5 + (i % 5) * 0.12)) * (H + 40) - 20; c.moveTo(x - y * 0.09, y); c.lineTo(x - y * 0.09 - 3, y + 17); } c.stroke(); }
    else if (e.def.sky === 'snow') { c.fillStyle = 'rgba(196,210,228,' + 0.5 * k + ')'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,' + 0.95 * k + ')'; c.beginPath(); for (let i = 0; i < n; i++) { const y = frac(i * 0.7548777 + t * (0.1 + (i % 5) * 0.02)) * (H + 20) - 10, x = frac(i * 0.6180339) * W + Math.sin(t + i) * 14; c.moveTo(x, y); c.arc(x, y, 2 + (i % 4) * 0.9, 0, 6.3); } c.fill(); }
    else { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,186,84,' + 0.86 * k + ')'); g.addColorStop(1, 'rgba(255,232,176,' + 0.82 * k + ')'); c.fillStyle = g; c.fillRect(0, 0, W, H); const s = (day.hour - 6) / 13 * Math.PI, x = W * 0.5 - Math.cos(s) * W * 0.46, y = H * 0.62 - Math.sin(s) * H * 0.52; if (day.hour < 19) for (let i = 3; i > 0; i--) C(c, x, y, 26 + i * 14 + Math.sin(t * 2 + i) * 3, 'rgba(255,226,120,' + 0.2 * k + ')'); }
  }
  const BOARD = { rain: '#3b5b8c', heat: '#d9622b', snow: '#3d86b8', premiere: '#a3223a', bus: '#1f7a9c', celebrity: '#b0307f', food: '#c2501f', exams: '#3f6b3a', wedding: '#b9557f', gaming: '#5b36b0', lift: '#8a6a10', conference: '#27457d' };
  function drawEventBack(c) {
    const on = day.ev.filter(isOn); on.forEach((e, i) => {
      const k = evK(e), x0 = i ? 326 : TW - 420, w = 262, y = -RH + 4; c.globalAlpha = k; R(c, x0, y, w, 25, BOARD[e.k], 5); R(c, x0 + 1.5, y + 1.5, w - 3, 22, 'rgba(255,255,255,.12)', 4); c.font = '700 17px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(e.def.icon + ' ' + e.def.name, x0 + w / 2, y + 14); c.textAlign = 'left';
      const flags = { food: ['#ff8a3c', '#ffd35a', '#7ad07f'], wedding: ['#ff9ecb', '#ffffff', '#ffd9e8'], gaming: ['#7de3ff', '#b68cff', '#7dffb0'], premiere: ['#ffd35a', '#ff6b6b', '#ffd35a'], conference: ['#4da3ff', '#ff6b6b', '#ffd35a', '#3fcf5a'], celebrity: ['#ff85d0', '#ffd35a'] }[e.k];
      if (flags) for (let x = 8, j = 0; x < TW - 10; x += 17, j++) { if (x > LX - 14 && x < LX + LW) continue; c.fillStyle = flags[j % flags.length]; c.beginPath(); c.moveTo(x, -RH + 31); c.lineTo(x + 13, -RH + 31); c.lineTo(x + 6.5, -RH + 41); c.fill(); }
      if (e.k === 'food') for (const x of [-250, -150, TW + 70, TW + 170]) { R(c, x, -26, 62, 22, '#a8713f', 2); R(c, x + 3, -58, 2.5, 34, '#6b4a2f'); R(c, x + 57, -58, 2.5, 34, '#6b4a2f'); for (let j = 0; j < 6; j++) R(c, x - 3 + j * 11.4, -66, 11.4, 14, j % 2 ? '#fff' : '#e2572b', 2); for (let j = 0; j < 4; j++) C(c, x + 11 + j * 13, -28, 4, ['#ffd35a', '#e2572b', '#7ad07f', '#c98a3a'][j]); if (!lowFx) for (let j = 0; j < 2; j++) { const q = frac(day.t * 0.5 + j * 0.5); C(c, x + 22 + j * 18, -34 - q * 20, 3 + q * 4, 'rgba(255,255,255,' + 0.4 * (1 - q) + ')'); } }
      if (e.k === 'snow') { R(c, -3000, -3, 2990, 6, '#fafcff'); R(c, TW + 10, -3, 3000, 6, '#fafcff'); const y = -(day.top + 1) * RH; c.fillStyle = '#fafcff'; c.beginPath(); c.moveTo(-12, y - 22); for (let x = -12; x < TW + 12; x += 40) c.quadraticCurveTo(x + 20, y - 34 - (x * 7 % 4), Math.min(TW + 12, x + 40), y - 26); c.lineTo(TW + 12, y - 22); c.fill(); }
      if (e.k === 'premiere' && day.hour > 17.8 && !lowFx) for (const q of [-1, 1]) { const x = q < 0 ? -70 : TW + 70, a = Math.sin(day.t * 0.8 + q) * 170; c.fillStyle = 'rgba(255,240,190,.2)'; c.beginPath(); c.moveTo(x - 5, -4); c.lineTo(x + a - 60, -900); c.lineTo(x + a + 60, -900); c.lineTo(x + 5, -4); c.fill(); R(c, x - 11, -13, 22, 12, '#232a3a', 3); }
      if (e.def.out) { const car = day.cars[day.cars.length - 1], x = liftX(car.i), yy = -(car.f + 1) * RH + 12; if (!car.riders.length) for (let j = 0; j < 6; j++) R(c, x - 11, yy + j * 7, 22, 3.5, j % 2 ? '#1b1e28' : '#ffc93c'); }
      c.globalAlpha = 1;
    });
  }
  /* a car drives up, waits and leaves again: q is hours since it came, stay is how long it waits */
  const driveIn = (x, q, stay) => (q < 0 ? x - 1500 * q * q * 6 : q > stay ? x + 1500 * (q - stay) * (q - stay) * 6 : x);
  function drawStreet(c) {
    if (day.ev.some(e => e.def.out && isOn(e))) { R(c, LX - 14, -RH - 1, LW + 28, 21, '#1b1e28', 5); R(c, LX - 12, -RH + 1, LW + 24, 17, '#ffc93c', 4); c.font = '700 12px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#1b1e28'; c.fillText('ONE LIFT CLOSED', LX + LW / 2, -RH + 10); c.textAlign = 'left'; }
    for (const e of day.ev) if (isOn(e) && !e.def.out) for (const r of day.rooms) {      // a badge on every room that this event helps
      if ((e.def.like[r.type] || 1) < 1.3 && !(e.rooms.includes(r.id))) continue; const x = slotX(r.slot) + RW * spanOf(r) / 2 + (e === day.ev[1] ? 26 : 0), y = -(r.floor + 1) * RH + 13 + Math.sin(day.t * 3 + r.slot) * 1.5; c.globalAlpha = evK(e); C(c, x, y, 12, '#ffffff'); C(c, x, y, 10.5, BOARD[e.k]); c.font = '14px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(e.def.icon, x, y + 1); c.textAlign = 'left'; c.globalAlpha = 1;
    }
    if (day.wx.like) for (const r of day.rooms) {                    // a small badge on every room that people want in this weather
      if (wxLike(day.wxk, r.type) < 1.3) continue; const x = slotX(r.slot) + RW * spanOf(r) / 2 - (day.ev.some(isOn) ? 26 : 0), y = -(r.floor + 1) * RH + 25 + Math.sin(day.t * 2 + r.slot) * 1.2; C(c, x, y, 10.5, '#ffffff'); C(c, x, y, 9.2, day.wx.col); c.font = '12px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(day.wx.icon, x, y + 1); c.textAlign = 'left';
    }
    if (day.infra >= 7) drawHeli(c); const d = day, below = d.infra >= 4; if (below) { c.save(); c.beginPath(); c.rect(-12, 3, TW + 24, RH - 4); c.clip(); } drawCars(c, d, below ? RH - 3 : GROUND - 5); if (below) c.restore();
  }
  /* the helicopter of Mr. James lands on the roof, waits and flies away again */
  function drawHeli(c) {
    const d = day; if (!d.vip) return; const b = d.boss, gone = b && b.dead ? (d.bossGone = d.bossGone || d.hour) : 0, q = gone ? d.hour - gone : d.hour < d.vip.at ? d.hour - d.vip.at : 0; if (q < -0.9 || q > 1.1) return;
    const far2 = Math.abs(q), x = HELI_X + (q < 0 ? 900 : -900) * far2 * far2, y = -(d.top + 1) * RH - PAD_H - 4 - Math.min(240, far2 * 420), fly = far2 > 0 ? 1 : 0, f = q < 0 || !gone ? -1 : -1;
    c.save(); c.translate(x, y); c.scale(f, 1); if (fly) c.rotate(q < 0 ? 0.08 : 0.12); R(c, -96, -33, 70, 7, '#141a33', 3); R(c, -100, -46, 7, 22, '#e8b923', 2); c.fillStyle = '#1f2d5c'; c.beginPath(); c.ellipse(0, -28, 42, 21, 0, 0, 6.3); c.fill(); c.fillStyle = '#a8d4ee'; c.beginPath(); c.ellipse(20, -31, 19, 13, 0, -1.6, 1.6); c.fill(); R(c, -14, -40, 15, 14, '#a8d4ee', 3); R(c, -38, -22, 74, 2.5, '#e8b923'); R(c, -30, -3, 62, 3, '#59606e', 1.5); R(c, -20, -10, 2.5, 8, '#59606e'); R(c, 18, -10, 2.5, 8, '#59606e'); R(c, -2, -56, 4, 10, '#59606e');
    const w = fly ? 78 : gone || q < 0 ? 60 : 78, a = fly && !lowFx ? Math.abs(Math.cos(d.t * 26)) : 1; c.fillStyle = 'rgba(40,46,62,' + (fly ? 0.75 : 1) + ')'; c.fillRect(-w * a, -58, w * 2 * a, 3); c.restore(); star(c, x + 8, y - 24, 5, '#ffd35a');
  }
  function drawCars(c, d, base) {
    const bus = d.ev.find(e => e.def.grp && e.def.grp.bus); if (bus) { const q = d.hour - bus.h; if (q > -0.55 && q < 1.4) { const x = driveIn(BUS_X, q, 0.8) - 95, y = base; R(c, x, y - 58, 190, 50, '#1f9cc4', 9); R(c, x, y - 28, 190, 9, '#ffd35a'); for (let i = 0; i < 6; i++) R(c, x + 9 + i * 26, y - 51, 22, 18, '#dff4fb', 3); R(c, x + 166, y - 51, 19, 34, '#dff4fb', 3); for (const w of [36, 150]) { C(c, x + w, y - 7, 9, '#15181f'); C(c, x + w, y - 7, 4, '#c9d1db'); } c.font = '700 13px ' + FONT; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText('CITY TOURS', x + 54, y - 13); } }
    if (!d.vip || d.infra >= 7) return; const b = d.boss, gone = b && b.dead ? (d.bossGone = d.bossGone || d.hour) : 0, q = gone ? d.hour - gone : d.hour < d.vip.at ? d.hour - d.vip.at : 0; if (q < -0.55 || q > 0.8) return;
    const X = carX(d), x = driveIn(X, q, gone ? 0.05 : 9) - 74, y = base - 1; if (base < RH - 10 && (q === 0 || gone && q < 0.05)) { R(c, CAR_X - 8, -6, 90, 4, '#b01f3a'); R(c, CAR_X - 8, -6, 90, 1, '#e8b923'); }
    R(c, x, y - 25, 148, 18, '#12141f', 6); c.fillStyle = '#12141f'; c.beginPath(); c.moveTo(x + 22, y - 24); c.lineTo(x + 34, y - 40); c.lineTo(x + 112, y - 40); c.lineTo(x + 126, y - 24); c.fill(); for (let i = 0; i < 4; i++) R(c, x + 37 + i * 19, y - 37, 16, 11, '#8fb4cf', 2); R(c, x + 2, y - 17, 144, 2, '#e8b923'); for (const w of [26, 122]) { C(c, x + w, y - 6, 8, '#07080d'); C(c, x + w, y - 6, 4, '#e8b923'); } R(c, x + 143, y - 21, 4, 5, '#fff3b0'); R(c, x + 134, y - 42, 1.5, 18, '#c9d1db'); R(c, x + 135, y - 42, 15, 9, '#e8b923'); star(c, x + 142, y - 37.5, 3.6, '#7a1f2b'); c.font = '700 10px ' + FONT; c.textBaseline = 'middle'; c.fillStyle = '#ffd35a'; c.fillText('JAMES 1', x + 56, y - 11);
  }
  /* two guards and an assistant walk behind the owner, two photographers behind the famous star. They follow the path the leader took. */
  function escort(c, p) {
    const d = day, T = p.path || (p.path = []), L = T[T.length - 1]; if (!L || L.t < d.t - 0.04) T.push({ t: d.t, x: p.x, y: -levelOf(p) * RH, s: p.state, face: p.face, ph: p.ph }); if (T.length > 90) T.shift();
    const n = p.vip ? 3 : 2; for (let i = n; i > 0; i--) {
      const at = d.t - i * 0.3, q = T.find(o => o.t >= at) || T[0]; if (p.state === 'ride' || q.s === 'ride' || p.dead) continue; const still = p.state !== 'walk', x = still ? p.x + [0, -27, 27, -48][i] : q.x, face = still ? (x < p.x ? 1 : -1) : q.face, y = still ? -levelOf(p) * RH : q.y;
      drawPerson(c, { x, floor: 0, state: still ? 'in' : 'walk', ph: q.ph + i * 2, face, look: p.vip ? 1 : 3, av: p.vip ? [0, 2, 5, 3][i] : 4 + i, cloth: p.vip ? '#1b1e2b' : '#5a6275', skin: SKIN[i], hair: '#15151a', item: p.vip && i === 3 ? 1 : 0, waited: 0, wait: 9, n: 0 }, y);
      if (!p.vip) { R(c, x + face * 7 - 5, y - 40, 10, 7, '#1b1e28', 2); C(c, x + face * 12, y - 36.5, 2.5, '#8fb4cf'); }
    }
  }
  /* people who eat, work or watch sit behind a table or a seat */
  function drawVisitor(c, p, y) {
    if (p.state === 'out') return;
    if (p.state === 'in' && p.inRoom && (p.inRoom.type === 'ballroom' || p.inRoom.type === 'wedding' && day.hour > 19) && !p.vip && !lowFx) { const q = day.t * 1.6 + p.n, o = Object.assign({}, p, { x: p.x + Math.sin(q) * 13, face: Math.cos(q) > 0 ? 1 : -1 }); return drawPerson(c, o, y - Math.abs(Math.sin(q * 2)) * 2.5); }
    if (p.star) { escort(c, p); drawPerson(c, p, y); if (!lowFx) for (let i = 0; i < 3; i++) { const q = Math.sin(day.t * (5.3 + i) + i * 2.1); if (q > 0.86) star(c, p.x + [-34, 30, 44][i], y - 34 - i * 5, 11, '#ffffff'); } return; }
    if (p.floor === 0 && (p.x < -14 || p.x > TW + 14) && (evOn('rain') || ['rain1', 'rain2', 'snow2'].includes(day.wxk))) { drawPerson(c, p, y); c.fillStyle = p.cloth; c.beginPath(); c.arc(p.x, y - 50, 17, Math.PI, 0); c.fill(); R(c, p.x - 0.8, y - 50, 1.6, 26, '#2b2f3a'); return; }
    const col = p.state === 'in' && p.inRoom && p.n % 5 && TABLE[p.inRoom.type]; if (p.state === 'in' && asleep(p)) return;
    if (!col) return drawPerson(c, p, y);
    c.save(); c.beginPath(); c.rect(p.x - 40, y - 80, 80, 68); c.clip(); drawPerson(c, p, y + 6); c.restore(); R(c, p.x - 1.5, y - 14, 3, 9, '#4a4038'); R(c, p.x - 7, y - 6, 14, 2, '#4a4038', 1); R(c, p.x - 14, y - 16, 28, 5, col, 2); R(c, p.x - 13, y - 16, 26, 2.5, 'rgba(255,255,255,.35)', 1); if (TABLE[p.inRoom.type] === TABLE.restaurant || p.inRoom.type === 'sushi') { R(c, p.x - 5, y - 18, 10, 2, '#fff', 1); C(c, p.x, y - 18.5, 2.2, '#d9713a'); }
  }
  /* ---------- speech bubbles ----------
     One or two at a time, each caused by something that really happened to that visitor. Praise may name the owner, complaints never do.
     Lines are not repeated during a day and every student gets a turn. */
  const TALK = {
    good: {
      cafe: ['{O}’s coffee is worth coming back for!', 'This is my new favorite cafe.', 'One coffee and I feel human again.'], bakery: ['Who can walk past fresh bread? Not me!', 'I only wanted one croissant. I bought six.'],
      restaurant: ['I’m bringing my friends here tomorrow.', 'I’m full, but I’d still like dessert.', '{O} really knows good food!'], pizza: ['That was the best pizza I’ve had all week.'], sushi: ['The fish is so fresh!', 'I could eat here every day.'],
      shop: ['I came for a gift, and I bought two for myself.', 'What a lovely shop!'], bookshop: ['Just one more chapter…', 'I could stay here all afternoon.', '{O}’s bookshop has everything!'], arcade: ['One more game, I promise!', 'I beat my own high score!'], office: ['I get so much done here.', 'Nice office. I could get used to this.'],
      gym: ['I’ll feel this tomorrow, but it was worth it.', 'Best workout of the week!'], cinema: ['What an ending! Don’t tell me you didn’t cry.', 'The popcorn was as good as the film.'], hotel: ['This bed is so comfortable!', '{O}’s hotel feels like home.'], penthouse: ['So this is how the rich live!'], karaoke: ['Nobody told me I could sing!', 'Next song is mine!'],
      spa: ['I haven’t felt this relaxed in months.'], gallery: ['I don’t understand it, but I love it.'], pool: ['The water is perfect!'], concert: ['I got goosebumps!', 'Encore! Encore!'], wedding: ['I always cry at weddings.', 'What a beautiful hall!'], lounge: ['The whole city is shining tonight.'],
      garden: ['I forgot I was inside a building.'], aquarium: ['That fish looked straight at me!'], observatory: ['I can see the moon’s craters!'], store: ['Open all day and all night. I love it.', 'I only came for milk. Now I have a full bag.'], icecream: ['Two scoops? Three, please!', 'It’s melting! Eat faster!'], florist: ['Flowers for somebody special.', 'It smells like spring in here.'], fastfood: ['Best burger after a long day.', 'Can I finish your fries?'], pcbang: ['We won! One more round!', 'Is it dark outside already?'],
      bowling: ['STRIKE! Did you all see that?', 'I hit nothing, but I had fun.'], apartment: ['Home, sweet home.', 'I love living at {O}’s place.'], skyrest: ['Dinner above the clouds!'], themepark: ['Again! Again!', 'I was not scared at all. Well, maybe a little.'], ballroom: ['May I have this dance?'], academy: ['I learned something new today!', 'One new habit a day. I can do that.', 'Class was over too soon.'], jamesoffice: ['He shook my hand!', 'What a view. What an office!', 'Mr. James said yes!']
    },
    view: ['Wow, look at the view from up here!', 'You can see the whole city from this floor!'], back: ['I told you I’d come back!', 'Same place, same smile. I love it here.'], handy: ['{L} first, then {T}. What a good day!', 'Everything I need is on one floor.'],
    gymfood: ['I came here to exercise, but then I smelled the food.'], shopping: ['That was supposed to be a five-minute shopping trip.', 'I only came in for one thing, and that was three hours ago.'], broke: ['I promised myself I wouldn’t spend any more money today.', 'I think I spent my lunch money.'], brokearcade: ['I accidentally spent my entire salary at the arcade.'],
    price: ['It’s lovely, but it’s a bit too expensive for me.', 'Maybe after payday.'], noise: ['Why is there {N} next to my room?', 'Can somebody turn that down, please?'], lift: ['I’ve been waiting for this elevator forever.', 'Next time I’ll take the stairs.'],
    full: ['I couldn’t get a seat. Maybe tomorrow.', 'It’s full again! It must be good.'], fullfood: ['This restaurant really needs more tables.'], worn: ['It’s nice here, but it needs a good clean.'], night: ['Good night! See you at breakfast.'],
    'wx-sunny': ['What a beautiful day!', 'Sunshine makes everything better.', 'I should have brought my sunglasses.'], 'wx-dust': ['At last, some clean air!', 'I’m not going back out in that dust.', 'Even my glasses are dusty.'], 'wx-rain1': ['I love the sound of rain from in here.', 'A little rain, a warm drink. Perfect.', 'Rainy days are for staying in.'],
    'wx-rain2': ['Listen to that rain! I’m staying.', 'My umbrella gave up. I didn’t.', 'We can wait for the storm in here.'], 'wx-snow1': ['It’s snowing! Look, look!', 'My hands are warm again.', 'Snow makes the whole city quiet.'], 'wx-snow2': ['The snow is up to my knees out there!', 'Something hot, please. Very hot!', 'I think I’ll stay here tonight.'], morning: ['Good morning! What’s for breakfast?', 'I can walk to work from here!']
  };
  const RARE = { 'wx-sunny': 0.6, 'wx-dust': 0.6, 'wx-rain1': 0.6, 'wx-rain2': 0.6, 'wx-snow1': 0.6, 'wx-snow2': 0.6, morning: 0.8, noise: 1, full: 1, fullfood: 1, brokearcade: 1, gymfood: 1, view: 1, night: 1, lift: 0.7, worn: 0.6, back: 0.6, shopping: 0.8, broke: 0.7, handy: 0.5, price: 0.4, good: 0.35 };
  const an = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
  function hear(p, r, kind) {
    const d = day; if (d.headless || d.test || p.vip || d.speed > 1 || hidden(p)) return; const T = d.talk || (d.talk = { live: [], used: {}, by: {}, next: 1.2, n: 0, rng: mulberry(d.rooms.length * 977 + d.plan.length) });
    if (T.live.length > 1 || d.clock < T.next || T.rng() > (RARE[kind] || 0.5) || d.pops.some(q => q.vip) || !(d.sh && d.sh[r.id] > 0.5)) return;
    const s = student(r.owner), least = Math.min(...cls.students.filter(q => d.rooms.some(z => z.owner === q.id)).map(q => T.by[q.id] || 0)); if (s && (T.by[s.id] || 0) > least + 1) return;
    const y = (gy - r.floor * RH * scale), x = ox + p.x * scale; if (y < 150 || y > H + 10 || T.live.some(b => Math.abs(ox + b.p.x * scale - x) < 290 && Math.abs(gy - b.f * RH * scale - y) < 90)) return;
    let l = TALK[kind]; if (kind === 'good') l = (r.style === 'pizza' ? TALK.good.pizza : []).concat(TALK.good[r.type] || []); l = l.filter(t => !T.used[t]); if (!l.length) return; const t = l[Math.floor(T.rng() * l.length)]; T.used[t] = 1;
    const last = p.last && p.last !== r ? ALL[p.last.type].name : '', txt = t.replace('{O}', s ? s.name : 'This place').replace('{L}', last).replace('{T}', low(r.type)).replace('{N}', an(String((d.meta[r.id] || {}).noisy || 'party').toLowerCase()));
    if (/\{/.test(txt) || (t.includes('{L}') && !last)) return; T.live.push({ p, x: clamp(p.x, slotX(r.slot) + 14, slotX(r.slot) + RW * spanOf(r) - 14), f: r.floor, txt, kind, rid: r.id, until: d.clock + 3.6, from: d.clock }); T.next = d.clock + 1.5; T.n++; if (s) T.by[s.id] = (T.by[s.id] || 0) + 1; if (d.onEvent) d.onEvent('talk', { txt, kind, rid: r.id, n: p.n });
  }
  /* what a visit was like, turned into one kind of remark */
  function remark(p, r, tag, sat, buys, price) {
    if (day.headless || p.vip) return; if (p.res && r === p.homeRoom) return hear(p, r, tag === 'noise' ? 'noise' : p.state === 'in' && day.hour < 11 && (sat < 0.62 || p.n % 2) ? 'morning' : 'good'); const paid = p.trip.filter(t => t[2] === 'paid').length, lt = p.last && p.last.type;
    if (p.want && p.want.why === 'sleep') return hear(p, r, tag === 'noise' ? 'noise' : 'night');
    if (tag === 'noise' || tag === 'lift' || tag === 'worn') return hear(p, r, tag); if (!buys) return hear(p, r, 'price');
    if (r.type === 'arcade' && p.money - price < 6 && paid > 1) return hear(p, r, 'brokearcade'); if (p.money - price < 5 && paid > 1) return hear(p, r, 'broke');
    if (lt === 'gym' && ['bakery', 'cafe', 'restaurant', 'sushi'].includes(r.type)) return hear(p, r, 'gymfood'); if (tag === 'view') return hear(p, r, 'view'); if (tag === 'back') return hear(p, r, 'back');
    if (wxLike(day.wxk, r.type) >= 1.3 && p.n % 3 === 0 && sat >= 0.5) return hear(p, r, 'wx-' + day.wxk);
    if (sat >= 0.6 && paid > 2 && p.trip.length && day.hour - p.trip[0][0] > 3) return hear(p, r, 'shopping'); if (sat >= 0.6 && lt && p.last.floor === r.floor && paid && T_day.has(r.type)) return hear(p, r, 'handy'); if (sat >= 0.62) hear(p, r, 'good');
  }
  const T_day = new Set(['cafe', 'shop', 'bookshop', 'restaurant', 'bakery', 'sushi', 'cinema', 'spa', 'pool']);
  function drawTalk(c) {
    const T = day.talk; if (!T) return; T.live = T.live.filter(b => day.clock < b.until && day.speed === 1);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.font = '600 18px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const b of T.live) {
      const px = clamp(ox + b.x * scale, 20, W - 20), fl = b.f;     // the bubble stays at the room it is about
      const words = b.txt.split(' '), lines = ['']; for (const w of words) { const t = lines[lines.length - 1]; if (c.measureText(t + ' ' + w).width > 250 && t) lines.push(w); else lines[lines.length - 1] = t ? t + ' ' + w : w; }
      const w = Math.max(...lines.map(t => c.measureText(t).width)) + 26, h = lines.length * 23 + 14, x = clamp(px, w / 2 + 8, W - w / 2 - 8), yb = gy - fl * RH * scale - 52 * Math.max(0.8, scale), y = Math.max(64, yb - h - 9);
      c.globalAlpha = clamp(Math.min((day.clock - b.from) / 0.18, (b.until - day.clock) / 0.3), 0, 1);
      R(c, x - w / 2 - 2, y - 2, w + 4, h + 4, 'rgba(16,20,40,.55)', 14); R(c, x - w / 2, y, w, h, '#ffffff', 12); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(clamp(px, x - w / 2 + 14, x + w / 2 - 14) - 8, y + h - 1); c.lineTo(px, y + h + 11); c.lineTo(clamp(px, x - w / 2 + 14, x + w / 2 - 14) + 8, y + h - 1); c.fill();
      c.fillStyle = '#14182e'; lines.forEach((t, i) => c.fillText(t, x, y + 19 + i * 23)); c.globalAlpha = 1;
    }
    c.textAlign = 'left'; world(c);
  }
  function drawDay() {
    day.every = Math.max(1, Math.ceil(day.people.length / (lowFx ? 60 : 170)));
    const d = day, c = ctx;
    drawSky(d.hour, d.t); if (dryFor('heat', d.wxk)) drawWeather(c);
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(layer, 0, 0); world(c);
    stageRooms(c, d.lastDraw === undefined ? 1 : clamp(d.clock - d.lastDraw, 0, 0.3)); d.lastDraw = d.clock || 0;
    drawMoving(c); drawEventBack(c);
    if (ART.lift) { for (const k of d.cars) { const x = liftX(k.i) - 12, y = -(k.f + 1) * RH + 12, ry = -(d.top + 1) * RH; if (y > ry) { R(c, x + 8, ry, 1, y - ry, '#8a909c'); R(c, x + 15, ry, 1, y - ry, '#8a909c'); }
        const cw = d.cols > CARS ? 20 : 24, x1 = x + 12 - cw / 2; R(c, x1, y, cw, 41, '#a8aeb8', 2); const g = c.createLinearGradient(0, y, 0, y + 41); g.addColorStop(0, '#fff6dc'); g.addColorStop(1, '#d8c8a2'); c.fillStyle = g; c.fillRect(x1 + 1.5, y + 2, cw - 3, 37.5); R(c, x1 + 4, y + 2, cw - 8, 1.5, '#ffffff'); R(c, x1 + 1.5, y + 24, cw - 3, 1, '#9a8f78'); R(c, x1 + 1.5, y + 37.5, cw - 3, 2, '#7d735f'); }
      for (const p of d.people) if (p.state === 'ride' && p.bank !== 'sky' && !p.vip && !hidden(p)) drawPerson(c, p, -p.car.f * RH);
      for (let f = 0; f <= d.top; f++) c.drawImage(ART.lift, 0, ART.lift.height * 53 / 68, ART.lift.width, ART.lift.height * 15 / 68, LX, -(f + 1) * RH + 53, LW, 15), R(c, LX, -f * RH - 4, LW, 3, '#c9ced6'), R(c, LX, -f * RH - 1, LW, 1, '#8d939e'); }
    else for (const k of d.cars) { const x = liftX(k.i) - 12, y = -(k.f + 1) * RH + 10; R(c, x, y, 24, RH - 14, '#cfd8dc', 3); R(c, x + 2, y + 2, 20, RH - 18, '#f5f7fa', 2); { const ry = -(d.top + 1) * RH; if (y > ry) R(c, x + 11, ry, 1.5, y - ry, '#8a8fb5'); } }
    let vp = null; for (const p of d.people) { if (p.vip) { vp = p; continue; } if ((ART.lift && p.state === 'ride') || hidden(p)) continue; drawVisitor(c, p, -levelOf(p) * RH); }
    drawCleaners(c);
    if (vp) { escort(c, vp); drawPerson(c, vp, -levelOf(vp) * RH); }   // Mr. James is drawn in front
    drawStreet(c); drawFront(c, clamp((d.hour - 19) / 2, 0, 1));
    const night = clamp((d.hour - 18.6) / 2.2, 0, 1);
    if (night > 0) {
      // darkness everywhere except in the rooms with their lights on, which get a warm glow
      const lit = d.rooms.filter(r => d.sh[r.id] > 0.5 && !(BEDS.includes(r.type) && d.night[r.id] && d.hour > 21.6) && !(d.hour > 23.75)), box = r => c.rect(slotX(r.slot) + 3, -(r.floor + 1) * RH + 4, RW * spanOf(r) - 6, RH - 9), hall = () => { c.rect(0, -RH + 6, TW, RH - 10); if (basements()) c.rect(0, 4, TW, basements() * RH - 4); };
      c.beginPath(); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.rect(0, 0, W, H); world(c); lit.forEach(box); if (d.hour < 23.6) hall(); c.fillStyle = 'rgba(10,10,44,' + (night * 0.55) + ')'; c.fill('evenodd');
      c.beginPath(); lit.forEach(box); if (d.hour < 23.6) hall(); c.fillStyle = 'rgba(255,170,70,' + (night * 0.1) + ')'; c.fill();
    }
    if (insp && insp.r) { const r = insp.r; c.strokeStyle = '#fff'; c.lineWidth = 4; c.strokeRect(slotX(r.slot) + 1, -(r.floor + 1) * RH + 1, RW * spanOf(r) - 2, RH - 5); }
    if (insp && insp.p && !insp.p.dead) {
      const p = insp.p, py = (-levelOf(p) * RH) - 5;
      c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.ellipse(p.x, py - 16, 17, 28, 0, 0, 6.2832); c.stroke(); c.strokeStyle = '#ff3b5c'; c.lineWidth = 2; c.beginPath(); c.ellipse(p.x, py - 16, 20, 31, 0, 0, 6.2832); c.stroke();
      c.font = '700 18px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; const tw = c.measureText(p.name).width + 18; R(c, p.x - tw / 2, py - 76, tw, 26, '#fff', 10); c.fillStyle = '#1a1a2e'; c.fillText(p.name, p.x, py - 62.5); c.textAlign = 'left';
    }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const q of d.pops) {
      if (q.vip) { c.font = '700 19px ' + FONT; const w = c.measureText(q.txt).width + 24, bx = clamp(q.x, w / 2 - 30, TW - w / 2 + 30); R(c, bx - w / 2, q.y - 28 - q.t * 3, w, 30, q.bad ? '#ff8a98' : '#ffd35a', 12); c.fillStyle = '#3a2500'; c.fillText(q.txt, bx, q.y - 13 - q.t * 3); c.fillStyle = q.bad ? '#ff8a98' : '#ffd35a'; c.beginPath(); c.moveTo(q.x - 7, q.y + 1 - q.t * 3); c.lineTo(q.x + 7, q.y + 1 - q.t * 3); c.lineTo(q.x, q.y + 11 - q.t * 3); c.fill(); }
      else { c.globalAlpha = clamp(1 - q.t, 0, 1); c.font = '700 15px ' + FONT; c.fillStyle = '#111'; c.fillText(q.txt, q.x + 1, q.y - q.t * 22 + 0.8); c.fillStyle = q.col; c.fillText(q.txt, q.x, q.y - q.t * 22); c.globalAlpha = 1; }
    }
    c.textAlign = 'left'; drawTalk(c);
  }
  function redraw() {
    if (!ctx) return;
    layout(); drawTower();
    if (day) { drawDay(); return; }
    paintIdle();
    if (flashId && cls) {
      const r = cls.rooms.find(q => q.id === flashId);
      if (r) { world(ctx); ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 + 0.5 * Math.sin(flashT * 12)) + ')'; ctx.lineWidth = 5; ctx.strokeRect(slotX(r.slot) - 1, -(r.floor + 1) * RH - 1, RW * spanOf(r) + 2, RH); }
    }
  }
  function paintIdle() { drawSky(10.5, 0); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layer, 0, 0); drawFront(ctx, 0); }
  /* between two days only the weather moves: the tower itself is not drawn again. 24 pictures a second, none while a window covers the view, the page is hidden or Simple effects are on */
  const moving = () => !!(ctx && cls && !day && !lowFx && !flashId && !document.hidden && window.H9Weather && window.H9Weather.moves(idleWx, seasonNow()));
  let idleAt = 0; function idleTick(now) { requestAnimationFrame(idleTick); if (now - idleAt < 40 || !moving() || document.querySelector('#modalRoot .veil') || !layer.width) return; idleAt = now; paintIdle(); }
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
  /* Everything a day needs, and nothing else. opts: seed, season, gold (room ids), vip, vipPlan, vipFirst */
  /* How many people a tower draws. w is the pull of all rooms added up. Each new room brings people, a little fewer than the one before,
     with no ceiling. Busy towers get bigger cars and tall ones faster cars. GUESS: every number, tuned with tests/bal.js */
  const TRAINS = 1.5, CROWD = [1, 1, 1, 1, 1.05, 1.05, 1.12, 1.12];                                 // trains an hour; extra people from the garage and the metro. GUESS
  const DEMAND = { base: 17, power: 0.785 };
  const crowdFor = w => clamp(Math.round(DEMAND.base * Math.pow(w, DEMAND.power)), 12, 3000);
  const liftCap = people => Math.round(14 + people * 0.03), liftSpeed = top => 9 + 0.8 * Math.max(0, top - 3);
  const carsFor = top => CARS + Math.floor(Math.max(0, top - 4) / 2);   // from floor 6 up a shaft holds more than one car
  /* Decides who comes and when, from what the tower has to offer. Last night's guests wake up here and returning customers come on top (at most a fifth more). */
  function planCrowd(d) {
    if (!d.rooms.length) return; const keep = day; day = d;
    try {
      for (const r of d.rooms) for (let n = Math.min(r.guests || 0, d.seats[r.id]); n > 0 && BEDS.includes(r.type); n--) {
        const p = person(rand() < 0.6 ? 'traveler' : 'tourist', { woke: true }); Object.assign(p, { bed: r, inRoom: r, last: r, floor: r.floor, gf: r.floor, x: slotX(r.slot) + 18 + rand() * (RW * spanOf(r) - 36), state: 'in', t: rnd(0.8, 13), stops: rand() < 0.35 ? 1 : 0, sleep: false }); d.occ[r.id] = (d.occ[r.id] || 0) + 1; d.people.push(p);
      }
      for (const r of d.rooms) for (let i = 0, n = livingIn(r); i < n; i++) {
        const R0 = residentOf(r, i), p = person('resident', { sleep: true }); Object.assign(p, { res: R0, homeRoom: r, bed: r, inRoom: r, last: null, floor: r.floor, gf: r.floor, x: slotX(r.slot) + 18 + (i + 0.5) * (RW - 36) / n, state: 'in', t: (R0.up - 6) * SIM_LEN / 18, sleep: true, name: R0.name, look: R0.look, av: R0.av, item: R0.job === 'work' ? 1 : R0.job === 'school' ? 3 : 0, kind: 'Lives here, ' + JOBS[R0.job], home: d.infra >= 6 && i % 2 ? -2 : undefined }); d.occ[r.id] = (d.occ[r.id] || 0) + 1; d.people.push(p);
      }
      const keys = Object.keys(PROFILES), share = keys.map(k => { const P = PROFILES[k]; if (P.need && !d.rooms.some(r => P.need.includes(r.type))) return 0; let v = 0; for (const r of d.rooms) if (!HOMES.includes(r.type)) v += d.app[r.id] * (P.like[r.type] || 0.05) * (r.style && r.type === 'shop' ? wareOf(r, k) : 1) * (P.hope && r.level >= 5 && !ALL[r.type].lm ? 2 : 1); return v * P.base * (d.infra >= 5 && P.hope ? (d.infra >= 7 ? 1.6 : 1.3) : 1) * (d.infra >= 6 && ['tourist', 'student', 'shopper'].includes(k) ? 1.2 : 1); }), tot = share.reduce((a, b) => a + b, 0);
      const hourOf = P => { const w = P.come, two = w.length > 2 && rand() < 0.5 ? 2 : 0; return w[two] + rand() * (w[two + 1] - w[two]); };
      for (let n = 0; n < d.want && tot > 0;) { let k = rand() * tot, i = 0; while (i < share.length - 1 && (k -= share[i]) > 0) i++; while (!share[i]) i--; const P = PROFILES[keys[i]]; d.plan.push({ h: hourOf(P), key: keys[i] }); n += P.size || 1; }
      let left = Math.round(d.want * 0.2);
      for (const r of d.rooms.filter(x => x.loyal > 0 && x.type !== 'office' && !BEDS.includes(x.type) && !HOMES.includes(x.type)).sort((a, b) => b.loyal - a.loyal)) for (let n = Math.min(r.loyal, left); n > 0; n--) {
        left--; d.back++; const fit = keys.filter(k => (PROFILES[k].like[r.type] || 0) >= 0.7 && !PROFILES[k].size && PROFILES[k].base && k !== 'worker' && !PROFILES[k].need), w = ALL[r.type].win, v = w[Math.floor(rand() * w.length)];
        d.plan.push({ h: clamp(v[0] - 0.7 + rand() * (v[1] - v[0]), 6.5, 20.5), key: fit.length ? fit[Math.floor(rand() * fit.length)] : 'student', back: r });
      }
      /* the garage and the metro bring some of the people. Trains come once an hour, so metro passengers arrive in waves */
      if (d.infra >= 4) for (const a of d.plan) { const k = rand(); if (d.infra >= 6 && k < 0.35) { a.home = -2; a.h = Math.min(22, Math.ceil(a.h * TRAINS) / TRAINS); } else if (k > 0.75) a.home = -1; }
      for (const e of d.ev) {
        const g = e.def.grp; if (e.def.sky === 'rain') { d.plan = d.plan.filter(a => { if (a.home || a.ev || a.h < e.h || a.h > e.h + e.def.len || rand() >= 0.35) return true; e.away += PROFILES[a.key].size || 1; return false; }); d.back = d.plan.filter(a => a.back).length; }
        if (e.def.star && !d.starBoss) d.plan.push({ h: e.h, key: 'celebrity', ev: e, star: 1 }); if (!g) continue;
        const P = PROFILES[g.key], n = clamp(Math.round(d.want * g.share), g.min, g.max) / (P.size || 1);
        for (let i = 0; i < n; i++) d.plan.push({ h: e.h + (g.bus ? 0.02 + i * 0.03 : g.key === 'couple' && !g.spread ? -0.6 + rand() * 1.1 : rand() * (g.spread || 1)), key: g.key, ev: e, bus: g.bus, home: g.bus && d.infra >= 4 ? -1 : undefined, first: g.t ? { t: g.t, work: g.work, txt: g.txt } : null });
      }
      d.plan.sort((a, b) => a.h - b.h);
    } finally { day = keep; }
  }
  function makeDay(rooms, opts) {
    const infra = opts.infra || 0, season = Array.isArray(opts.wx) && opts.wx[0] ? opts.wx[0][2] : opts.season || 0, app = {}, meta = {}, gold = opts.gold || []; let w = 0, top = 1;
    for (const r of rooms) { const a = econ.appeal(r, season, rooms, gold.includes(r.id)).m; app[r.id] = a; if (!HOMES.includes(r.type)) w += a; meta[r.id] = econ.meta(r, rooms); top = Math.max(top, r.floor); }
    for (const r of rooms) if (ALL[r.type].noise > 0) meta[r.id].loud = true;
    const d = { ev: (opts.ev || []).filter(e => EVENTS[e.k]).map(e => ({ k: e.k, h: e.h, def: EVENTS[e.k], n: 0, v: 0, away: 0, stay: 0, rooms: [], told: false })), hot: {}, em: null, review: null, rng: mulberry(opts.seed || 1), step: 0, t: 0, hour: 6, made: 0, bodies: 0, kinds: {}, every: 1, season, meta, occ: {}, seats: {}, votes: {}, buys: {}, full: {}, lost: {}, flow: {}, night: {}, again: {}, gaveUp: 0, plan: [], nextIn: 0, sat: {}, tags: {}, rooms, app, people: [], pops: [], visits: {}, income: {}, cash: 0, total: 0, top, headless: true,
      infra, calm: infra >= 1 ? 1.3 : 1, calm0: infra >= 1 ? 1.3 : 1, gold, wx: WEATHER.normal, wxk: 'normal', wxs: { next: [], seen: [], away: 0, stay: 0 }, cols: CARS + (infra >= 2 ? 1 : 0), used: { esc: 0, sky: 0, car: 0, metro: 0 }, at: liftX, want: Math.round(crowdFor(w) * (opts.buzz || 1) * CROWD[infra] * (rooms.some(r => ALL[r.type].rare === 1) ? 1.18 : 1) * (rooms.some(r => ALL[r.type].rare === 2) ? 1.22 : 1)), q: [], cap: liftCap(crowdFor(w)), back: 0, liftSpeed: liftSpeed(top), cars: Array.from({ length: carsFor(top) + (infra >= 2 ? 1 : 0) }, (_, i) => ({ i, f: 0, dir: 1, pause: 0, riders: [], jobs: [] })), vip: null, vipRes: [], lastHour: 6, onEvent: null };
    if (infra >= 5) d.sky = { q: [], cap: d.cap, liftSpeed: d.liftSpeed * 1.8, top, from: expressFrom(top), at: () => EXPRESS_X, cars: [{ i: 0, f: 0, dir: 1, pause: 0, riders: [], jobs: [] }] };
    for (const r of rooms) d.seats[r.id] = econ.seats(r);
    d.wxs.next = (Array.isArray(opts.wx) ? opts.wx : [[0, opts.wx || 'normal', season]]).map(x => x.slice()); while (d.wxs.next.length && d.wxs.next[0][0] <= 0) setWx(d, d.wxs.next.shift());
    /* the owner and the famous star are both Mr. James: when both would come on one day, his one visit does both jobs and the fans follow it */
    const others = rooms.filter(r => r.type !== 'jamesoffice');      // he does not visit his own office
    if (opts.vip && others.length && (!opts.inspect || (opts.vipPlan || []).some(id => others.some(r => r.id === id)))) d.starBoss = d.ev.find(e => e.def.star) || null;
    planCrowd(d);
    if (opts.vip && rooms.length) {                                // Mr. James: told about mid-morning, arrives about 2 hours later. Promised rooms come first, then others, up to 4
      const pool = others.slice(); for (let i = pool.length - 1; i > 0; i--) { const k = Math.floor(d.rng() * (i + 1)); [pool[i], pool[k]] = [pool[k], pool[i]]; }
      const plan = []; for (const id of opts.vipPlan || []) { const f = others.find(r => r.id === id); if (f && !plan.includes(f)) plan.push(f); }
      if (!opts.inspect) for (const r of pool) if (plan.length < 4 && !plan.includes(r)) plan.push(r);
      const tell = 9 + d.rng() * 1.5; if (plan.length) { d.vip = { tell, at: tell + 2, plan }; if (d.starBoss) d.starBoss.h = d.vip.at; }
    }
    return d;
  }
  function resultOf(d) {
    const res = { visits: d.visits, buys: d.buys, income: d.income, total: d.total, people: d.made, kinds: d.kinds, back: d.back, full: d.full, lost: d.lost, gaveUp: d.gaveUp, used: d.used, night: d.night, live: d.rooms.reduce((n, r) => n + livingIn(r), 0), sat: {}, tags: {}, loyal: {}, flow: [], vip: d.vip && d.vip.done ? d.vipRes : null, ev: d.ev.map(e => ({ k: e.k, h: e.h, n: e.n, v: e.v, away: e.away, stay: e.stay, rooms: e.rooms })), review: d.review, season: d.season, wx: { k: d.wxk, seen: d.wxs.seen, away: d.wxs.away, stay: d.wxs.stay } };
    for (const id in d.votes) { res.sat[id] = d.sat[id] / d.votes[id]; const tg = d.tags[id] || {}; res.tags[id] = Object.keys(tg).sort((a, b) => tg[b] - tg[a]).slice(0, 3); }
    for (const id in d.again) { const n = Math.round(clamp(d.again[id] * 0.12, 0, (d.visits[id] || 0) * 0.2)); if (n) res.loyal[id] = n; }
    res.flow = Object.keys(d.flow).map(k => k.split('>').concat(d.flow[k])).sort((a, b) => b[2] - a[2]).slice(0, 6);
    return res;
  }
  /* the same day without any drawing, all at once: used to finish an interrupted day and by the tests */
  function simulate(rooms, opts) {
    const keep = day; day = makeDay(rooms.map(r => Object.assign({}, r)), opts);
    try { while (day.step < SIM_STEPS) { stepDay(SIM_DT); if (opts.watch) opts.watch(day); } return resultOf(day); } finally { day = keep; }
  }
  function startDay(opts, done) {
    if (day || !cls) return false;
    insp = null; infra = opts.infra || 0; const d = makeDay(cls.rooms.map(r => Object.assign({}, r)), opts);
    Object.assign(d, { headless: false, clock: 0, pace: opts.test ? () => 1 : paceFor(opts.len || 75), rate: SIM_LEN / (opts.len || 75), speed: 1, test: opts.test, onEvent: opts.onEvent, onTick: opts.onTick, frames: 0, worst: 0 }); day = d;
    layout(); drawTower();
    let last = performance.now(), acc = 0; const t0 = last;
    const tick = now => {
      if (day !== d) return;
      const real = Math.min(0.25, (now - last) / 1000); d.worst = Math.max(d.worst, now - last); last = now; d.frames++;
      if (!d.frozen) { acc += real * d.rate * d.speed * d.pace(d.hour); d.clock += real; }
      while (acc >= SIM_DT && d.step < SIM_STEPS) { acc -= SIM_DT; stepDay(SIM_DT); }
      drawDay();
      if (d.onTick) d.onTick(d.hour, d.total, d.cash, d.people.length, d.made);
      if (d.test && now - t0 >= 5000) { const res = { fps: Math.round(d.frames / ((now - t0) / 1000)), worst: Math.round(d.worst), people: d.people.length }; day = null; done(res); return; }
      if (d.step >= SIM_STEPS && !d.test) { const res = resultOf(d); day = null; insp = null; redraw(); done(res); return; }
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
    startDay({ len: 9, season: 1, test: true, seed: 7 }, res => { cls = keep; redraw(); cb(res); });
  }
  function hit(px, py) {
    const wx = (px - ox) / scale, wy = (py - gy) / scale, f = Math.floor(-wy / RH);
    if (!cls || f < 1 || wx < 0 || wx > TW) return null;
    let s = -1; for (let i = 0; i < SLOTS; i++) if (wx >= slotX(i) && wx < slotX(i) + RW) s = i;
    if (s < 0) return null;
    const room = roomAt(cls.rooms, f, s);
    return room ? { room } : { floor: f, slot: s };
  }

  window.TowerView = {
    _desk: () => [atDesk(), deskSeen], KINDS: BUILD_KINDS, fits, spanOf, roomAt, TYPES, MORE, STARROOMS, LANDMARKS, ALL, COLORS, SLOTS, econ, placeTop, bestRoom, nextSlot, preview, roomOpts, hit, flash, ensureVisible, startDay, simulate, speedTest, redraw,
    init(canvas, change) {
      cv = canvas; ctx = cv.getContext('2d'); layer = document.createElement('canvas'); lctx = layer.getContext('2d'); onChange = change;
      cv.addEventListener('wheel', e => { if (!maxScroll) return; e.preventDefault(); scroll = clamp(scroll + (e.deltaY < 0 ? 60 : -60), 0, maxScroll); redraw(); }, { passive: false });
      let rz = 0; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(redraw, 120); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(redraw); requestAnimationFrame(idleTick);
    },
    setClass(c) { if (cls !== c) scroll = 0; cls = c; redraw(); },
    select(id) { selId = id; redraw(); },
    setPlacing(v) { placing = v || false; redraw(); },
    setLowFx(v) { lowFx = !!v; redraw(); },
    skip() { if (day) day.speed = 14; },
    setPeopleStyle(n) { pStyle = n | 0; },
    setView(v) { view = v === 'owners' || v === 'cond' ? v : 'tower'; redraw(); }, view: () => view,
    /* during a day: pick the visitor or room under the pointer and remember it */
    pick(px, py) {
      if (!day) return null;
      const wx = (px - ox) / scale, wy = (py - gy) / scale; let best = null, bd = 26;
      for (const p of day.people) { if (hidden(p) || p.state === 'out') continue; const y = (-levelOf(p) * RH) - 20, dd = Math.abs(p.x - wx) * 1.6 + Math.abs(y - wy); if (dd < bd) { bd = dd; best = p; } }
      if (best) insp = { p: best }; else { const h = hit(px, py); insp = h && h.room ? { r: h.room } : null; }
      return insp;
    },
    clearInspect() { insp = null; },
    info() {
      if (!day || !insp) return null;
      if (insp.p) {
        const p = insp.p, r = p.goal, nm = r ? econ.label(r) : '';
        const doing = p.dead ? 'Has gone home' : p.state === 'in' ? (p.t === Infinity ? 'Asleep in the ' : p.res && p.inRoom === p.homeRoom ? 'At home in the ' : 'Inside the ') + econ.label(p.inRoom) + ' on floor ' + p.inRoom.floor : p.state === 'queue' ? 'Waiting for a seat at the ' + nm : p.state === 'wait' ? 'Waiting for the ' + (p.bank === 'sky' ? 'express lift' : 'lift') + (p.floor ? ' on floor ' + p.floor : ' in the lobby') : p.state === 'esc' ? 'On the escalator' : p.state === 'ride' ? (p.bank === 'sky' ? 'Riding the express lift' : 'Riding the lift') : r ? 'Walking to the ' + nm + ' on floor ' + r.floor : 'Going home';
        return { person: true, name: p.name, kind: p.kind + (p.size > 1 ? ' of ' + p.size : ''), doing, why: r && !p.vip ? p.why : p.why === 'gave up waiting for the lift' ? p.why : '', trip: p.trip, money: p.vip ? null : p.money, say: p.say, spent: p.spent, mood: p.mood, stress: stressOf(p) };
      }
      const r = insp.r, n = day.visits[r.id] || 0;
      return { room: r, visits: n, income: day.income[r.id] || 0, inside: day.occ[r.id] || 0, seats: day.seats[r.id], full: day.full[r.id] || 0, mood: day.votes[r.id] ? day.sat[r.id] / day.votes[r.id] : null, living: livingIn(r), says: topTags(r.id, 2).map(t => econ.phrase(t, r, day.meta[r.id], day.season)) };
    },
    /* the weather for the class while no day runs */
    setWeather(k) { k = WEATHER[k] ? k : 'normal'; if (k !== idleWx) { idleWx = k; if (!day) redraw(); } }, weather: () => ({ wx: wxNow(), season: seasonNow() }), moving,
    /* a change during a day, from the next step on. Returns the line that has to be saved with the day */
    changeWeather(k, season) { if (!day || !WEATHER[k]) return null; const x = [day.step + 1, k, season], keep = day.season; setWx(day, x); redraw(); void keep; return x; },
    _freeze(v) { if (day) day.frozen = !!v; },
    pos: (f, k) => ({ x: ox + (slotX(k) + RW / 2) * scale, y: gy - (f + 0.5) * RH * scale }),
    running: () => !!day,
    canScroll: () => maxScroll > 0,
    _paceFor: paceFor, TALK, events: () => (day ? day.ev.map(e => ({ k: e.k, h: e.h, to: e.h + e.def.len, on: isOn(e), icon: e.def.icon, name: e.def.name })) : []),
    setInfra(n) { if (infra !== n) { infra = n; if (!day) redraw(); } }, expressFrom,
    _day: () => day
  };
})();
