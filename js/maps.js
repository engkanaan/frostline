// الخرائط: كل خريطة تُرسم في ربع واحد ثم تُدار أربع مرات، فتتساوى فرص كل المواقع.
const MAPS = [
  {
    id: 'pine', name: 'وادي الصنوبر', n: 60, m: 88, l: 124, veins: [[26, 11, 'gem'], [23, 24, 'dia']], houses: [[13, 21, 2, 2], [36, 11, 3, 3], [19, 26, 3, 2, 3], [24, 5, 2, 2, 4], [12, 25, 2, 2], [38, 20, 2, 2]], oils: [[17, 22, 2]], fields: [[10, 27, 7, 5, 0], [33, 5, 6, 5, 1], [20, 3, 4, 5, 2]], info: 'نهر وأربعة جسور',
    pal: { g: ['#7f8f55', '#8f9a5e', '#6f8250'], road: '#a8946b', shore: '#b9a878', water: '#3f7f8f', deep: '#2f6878', rock: '#7d776b', rockTop: '#a39c8b', tree: ['#38573a', '#4a6d45'] },
    make(m) {
      m.blob(29.5, 29.5, 5, T.WATER); m.line(29.5, 27, 32, 14, 2.2, T.WATER); m.line(32, 14, 29.5, -1, 2.4, T.WATER);
      m.blob(22, 8, 2.6, T.TREE); m.blob(20, 20, 2.6, T.ROCK); m.blob(8, 22, 2.8, T.TREE); m.blob(23, 14, 1.6, T.TREE);
      m.blob(15, 25, 1.8, T.ROCK); m.blob(2, 2, 3, T.TREE); m.blob(14, 1, 2, T.TREE);
      m.line(9, 9, 18, 14, 1, T.ROAD); m.line(18, 14, 42, 17, 1.1, T.ROAD); m.line(42, 17, 50, 9, 1, T.ROAD);
    },
    points: [[17, 8], [9, 17], [25, 18], [29, 21]],
  },
  {
    id: 'ice', name: 'خليج الجليد', n: 68, m: 94, l: 130, veins: [[18, 28, 'gem'], [28, 29, 'dia']], houses: [[15, 17, 2, 2], [36, 18, 3, 3]], info: 'بحيرات وهضبة وسطى', snow: true,
    pal: { g: ['#dfe6e8', '#eef2f2', '#ccd8dd'], road: '#b9bdb9', shore: '#c3dbe3', water: '#5d9db5', deep: '#3f7f9c', rock: '#77838c', rockTop: '#b9c5cc', tree: ['#38564f', '#dfeaea'] },
    make(m) {
      m.blob(33.5, 6, 5.5, T.WATER); m.blob(30, 1, 5, T.WATER); m.blob(37, 1, 5, T.WATER);
      m.line(25, 25, 30, 22, 1.7, T.ROCK); m.line(25, 25, 22, 30, 1.7, T.ROCK);
      m.blob(20, 15, 2.4, T.WATER); m.blob(14, 23, 1.8, T.TREE); m.blob(24, 10, 1.9, T.TREE); m.blob(2, 3, 2.6, T.TREE);
      m.blob(28, 16, 1.5, T.ROCK); m.line(9, 9, 15, 19, .9, T.ROAD); m.line(15, 19, 23, 21, .9, T.ROAD); m.line(33.5, 15, 33.5, 33, .9, T.ROAD);
    },
    points: [[18, 9], [10, 19], [33, 14], [31, 31]],
  },
  {
    id: 'mesa', name: 'هضبة النحاس', n: 76, m: 100, l: 136, oils: [[13, 32, 2]], veins: [[26, 28, 'gem'], [32, 37, 'dia']], houses: [[13, 21, 2, 2], [28, 16, 3, 3]], info: 'أخاديد وممرات ضيقة',
    pal: { g: ['#cf9f68', '#dcae76', '#bd8a56'], road: '#e2c394', shore: '#d8c08c', water: '#4f9a96', deep: '#3b7f7d', rock: '#95532f', rockTop: '#c27a4b', tree: ['#6f7c42', '#87924e'] },
    make(m) {
      m.line(20, 1, 20, 7, 1.8, T.ROCK); m.line(20, 14, 21, 24, 2, T.ROCK); m.line(21, 24, 13, 27, 1.7, T.ROCK);
      m.line(31, 11, 38, 14, 1.9, T.ROCK); m.line(30, 22, 32, 29, 1.7, T.ROCK); m.blob(37.5, 37.5, 2.6, T.WATER);
      m.blob(27, 5, 1.4, T.TREE); m.blob(26, 17, 1.2, T.TREE); m.blob(2, 14, 1.6, T.TREE); m.blob(37, 5, 1.8, T.ROCK);
      m.line(9, 9, 19, 10.5, .9, T.ROAD); m.line(19, 10.5, 33, 18, .9, T.ROAD); m.line(33, 18, 37.5, 31, .9, T.ROAD);
    },
    points: [[17, 5], [6, 18], [26, 12], [37, 20], [35, 33]],
  },
  {
    id: 'port', name: 'مدينة الميناء', n: 96, m: 116, l: 148, start: 14, sea: 1, info: 'مدينة على جزيرة كبيرة، والبحر يلتف حولها', veins: [[26, 37, 'gem'], [44, 44, 'dia']],
    houses: [[31, 31, 3, 3], [37, 31, 3, 3, 1], [43, 31, 2, 2], [31, 37, 2, 2, 2], [37, 37, 3, 3], [43, 37, 3, 3, 1], [31, 43, 3, 3, 1], [37, 43, 2, 2], [36, 19, 3, 3], [42, 22, 2, 2], [21, 32, 3, 3], [26, 24, 2, 2], [34, 15, 2, 2, 2], [28, 19, 3, 3, 1], [41, 17, 3, 3, 1], [24, 29, 2, 2, 2], [49, 26, 3, 3, 1], [19, 38, 2, 2, 2]], oils: [[21, 42, 2]], city: true,
    pal: { g: ['#8d938c', '#9a9f95', '#7f877f'], road: '#5d6468', shore: '#cdc3a2', water: '#3b7f9a', deep: '#245a78', rock: '#6d7074', rockTop: '#9a9da0', tree: ['#4b6a49', '#61805a'] },
    make(m) {
      m.paint((x, y, N) => m.q8(x, y) > .85 + N * .1, T.WATER); m.blob(47.5, 12, 4.5, T.WATER);
      for (let v = 29; v <= 47; v += 6) m.line(29, v, 47.5, v, .8, T.ROAD);
      for (let v = 29; v <= 47; v += 6) m.line(v, 29, v, 47.5, .8, T.ROAD);
      m.line(15, 15, 29, 29, 1, T.ROAD); m.blob(23, 27, 1.3, T.TREE); m.blob(33, 24, 1.3, T.TREE);
    },
    points: [[25, 15], [16, 26], [34, 26], [47, 47]],
  },
  {
    id: 'isles', name: 'أرخبيل النفط', n: 100, m: 120, l: 152, start: 20, sea: 1, info: 'حلقة جزر حول بحيرة نفط، تربطها ألسنة رمل', veins: [[33, 21, 'gem'], [21, 35, 'dia']], houses: [], oils: [[48, 48, 2], [40, 41, 1], [28, 30, 1]],
    pal: { g: ['#a9b06a', '#bcbf7c', '#96a45c'], road: '#dcc795', shore: '#ecd9a4', water: '#2fa3a8', deep: '#1c7f92', rock: '#8a7d68', rockTop: '#b7a98d', tree: ['#3f7a45', '#5a9a50'], leaf: 'palm', bloom: ['#f2c94c', '#ef7f6a'] },
    make(m) { // بحر خارجي وبحر داخلي، واللسان الرملي بينهما ضيق
      m.paint(() => true, T.WATER); m.paint((x, y, N) => { const q = m.q8(x, y), s = Math.min(Math.abs(x), Math.abs(y)), w = clampM((s - .1) * 2.2, 0, 1); return q > .56 - .15 * w + N * .07 && q < .64 + .2 * w + N * .09; }, T.GROUND);
      m.paint((x, y, N) => hyp(x, y) < .13 + N * .04 || m.near4(x, y, -.19, -.17) < .055 + N * .02, T.GROUND);
      m.blob(27, 27, 2, T.TREE); m.blob(13, 26, 1.8, T.TREE); m.blob(27, 12, 1.8, T.TREE); m.blob(37, 17, 1.6, T.TREE); m.blob(17, 38, 1.4, T.ROCK); m.blob(49.5, 28, 1.1, T.ROCK); m.blob(43, 33, 1, T.ROCK);
      m.line(20, 20, 36, 20, .9, T.ROAD); m.line(36, 20, 49.5, 20, .9, T.ROAD); m.line(49.5, 20, 64, 20, .9, T.ROAD);
    },
    points: [[31, 15], [15, 31], [49, 20], [46, 52]],
  },
  {
    id: 'farm', name: 'ريف السنابل', n: 76, m: 100, l: 136, info: 'حقول وطواحين، وجسر واحد بين كل جارين', veins: [[29, 9, 'gem'], [31, 31, 'dia']], oils: [[24, 25, 3]],
    houses: [[20, 15, 3, 2, 3], [24, 15, 2, 2, 4], [15, 24, 2, 2], [12, 27, 3, 2, 3], [33, 18, 2, 2], [36, 14, 3, 3], [31, 24, 2, 2, 4], [19, 31, 2, 2], [40, 27, 3, 2, 3], [22, 6, 2, 2, 4]],
    fields: [[18, 18, 8, 5, 0], [28, 13, 6, 5, 1], [9, 30, 8, 6, 2], [33, 21, 8, 5, 0], [20, 9, 7, 4, 3], [16, 34, 7, 4, 1], [27, 34, 6, 6, 0]],
    pal: { g: ['#86a04e', '#98ae58', '#758f45'], road: '#c2a26c', shore: '#c9b77f', water: '#4a94a0', deep: '#357a89', rock: '#85806f', rockTop: '#aaa591', tree: ['#3c6b36', '#5b8f42'], leaf: 'round', bloom: ['#f4e27a', '#e8705c', '#ffffff'] },
    make(m) {
      m.line(37.5, -1, 35, 11, 2, T.WATER); m.line(35, 11, 40, 22, 1.9, T.WATER); m.line(40, 22, 37.5, 34, 1.8, T.WATER); m.blob(37.5, 37.5, 5, T.WATER);
      m.blob(2, 2, 2.4, T.TREE); m.blob(27, 21, 1.6, T.TREE); m.blob(10, 23, 1.5, T.TREE); m.blob(29, 5, 1.6, T.TREE); m.blob(16, 29, 1.3, T.TREE);
      m.line(9, 9, 28, 20, .9, T.ROAD); m.line(28, 20, 56, 28, .9, T.ROAD);
    },
    points: [[17, 8], [9, 18], [28, 28], [32, 11]],
  },
  {
    id: 'capital', name: 'العاصمة القديمة', n: 86, m: 108, l: 144, info: 'قلب محصّن خلف قناة بأربعة جسور', city: true, veins: [[30, 9, 'gem'], [37, 40, 'dia']], oils: [[13, 30, 2]],
    houses: [[33, 33, 3, 3, 1], [38, 33, 3, 3, 1], [33, 38, 2, 2, 2], [19, 19, 3, 3], [24, 18, 2, 2, 2], [18, 24, 2, 2, 2], [31, 18, 3, 3, 1], [37, 18, 2, 2], [42, 17, 3, 3, 1], [47, 18, 2, 2, 2], [22, 9, 2, 2], [26, 13, 3, 3], [35, 9, 3, 3, 1], [41, 8, 2, 2, 2], [12, 24, 3, 3], [36, 13, 2, 2]],
    pal: { g: ['#a19a86', '#aea791', '#928b78'], road: '#6a6c6d', shore: '#cfc6ae', water: '#3f8191', deep: '#2e6779', rock: '#77756f', rockTop: '#a3a199', tree: ['#47713f', '#6b9a50'], leaf: 'round', bloom: ['#e8705c', '#f4e27a'] },
    make(m) {
      m.line(27, 27, 58, 27, 1.7, T.WATER); m.blob(42.5, 42.5, 2.6, T.TREE); m.blob(2, 2, 2.2, T.TREE); m.blob(20, 28, 1.3, T.TREE); m.blob(29, 22, 1.1, T.TREE);
      m.line(9, 9, 22, 22, 1, T.ROAD); m.line(22, 22, 63, 22, 1.2, T.ROAD); m.line(42.5, 22, 42.5, 36, 1, T.ROAD); m.line(31, 36, 54, 36, 1, T.ROAD); m.line(28, 5, 28, 22, .8, T.ROAD);
    },
    points: [[19, 9], [10, 19], [42, 12], [31, 31], [42, 38]],
  },
  {
    id: 'autumn', name: 'غابة الخريف', n: 72, m: 96, l: 132, info: 'بحيرات وغابات برتقالية', veins: [[27, 14, 'gem'], [29, 29, 'dia']], houses: [[14, 22, 2, 2], [33, 17, 3, 3], [20, 28, 3, 2, 3], [24, 6, 2, 2]], oils: [[24, 24, 2]], fields: [[32, 21, 6, 4, 3]],
    pal: { g: ['#a88a4c', '#b99a58', '#977a42'], road: '#8a6f4d', shore: '#c4a874', water: '#3f7488', deep: '#2d5c72', rock: '#6f6a66', rockTop: '#98928b', tree: ['#c4612c', '#e39a35'], trees: ['#b8472a', '#d97a2e', '#e8ab3c', '#8f5a2c'], leaf: 'round', bloom: ['#d9572f', '#f0b545'] },
    make(m) {
      m.blob(35.5, 6, 5, T.WATER); m.blob(30, 3, 3, T.WATER); m.blob(35.5, 35.5, 3, T.ROCK); m.line(27, 27, 24, 33, 1.5, T.ROCK);
      m.blob(14, 27, 2.6, T.TREE); m.blob(25, 10, 2, T.TREE); m.blob(30, 21, 2.2, T.TREE); m.blob(2, 2, 3, T.TREE); m.blob(20, 23, 1.6, T.TREE); m.blob(22, 14, 1.4, T.TREE); m.blob(9, 32, 2, T.TREE);
      m.line(9, 9, 24, 19, .9, T.ROAD); m.line(24, 19, 52, 24, .9, T.ROAD);
    },
    points: [[17, 7], [9, 18], [34, 13], [31, 31]],
  },
  {
    id: 'gulf', name: 'البحر الداخلي', n: 88, m: 112, l: 144, start: 13, sea: 1, info: 'بحر في القلب، وكل قاعدة على شاطئه', veins: [[25, 10, 'gem'], [43, 9, 'dia']], houses: [[33, 13, 2, 2], [38, 5, 3, 2, 3], [9, 33, 2, 2, 4], [26, 4, 2, 2]], oils: [[42, 42, 2], [31, 30, 1]], fields: [[29, 4, 7, 5, 0], [4, 27, 6, 6, 1]],
    pal: { g: ['#8ea257', '#9fb064', '#7c904c'], road: '#c3a672', shore: '#e0cd97', water: '#3a93a8', deep: '#22687f', rock: '#857f72', rockTop: '#aea793', tree: ['#3d6f3b', '#5f9349'], leaf: 'round', bloom: ['#f4e27a', '#e8705c'] },
    make(m) {
      m.paint((x, y, N) => m.q8(x, y) < .57 + N * .11, T.WATER); m.paint((x, y, N) => hyp(x, y) < .15 + N * .06 || m.near4(x, y, -.27, -.29) < .07 + N * .03, T.GROUND);
      m.blob(3, 3, 3, T.TREE); m.blob(22, 4, 1.7, T.TREE); m.blob(5, 24, 1.7, T.TREE); m.blob(35, 3, 1.6, T.TREE); m.blob(17, 24, 1.5, T.ROCK); m.blob(43.5, 28, 1.2, T.ROCK);
      m.line(13, 13, 20, 7, .9, T.ROAD); m.line(20, 7, 66, 7, .9, T.ROAD); m.line(66, 7, 74, 13, .9, T.ROAD);
    },
    points: [[20, 13], [12, 21], [35, 9], [40, 46]],
  },
  {
    id: 'pearls', name: 'جزر اللؤلؤ', n: 100, m: 122, l: 154, start: 21, sea: 1, isle: 1, info: 'لكل جيش جزيرة، ولا طريق إلا البحر والجو', veins: [[29, 17, 'gem'], [26, 29, 'dia']], houses: [], oils: [[48, 47, 2], [49, 16, 1]],
    pal: { g: ['#9cae5c', '#b2bd70', '#879b4f'], road: '#dfcb98', shore: '#f0dfae', water: '#2c9fb4', deep: '#146b8c', rock: '#8d8272', rockTop: '#bcb19a', tree: ['#3b7a48', '#58a054'], leaf: 'palm', bloom: ['#ef7f6a', '#ffffff', '#f2c94c'] },
    make(m) {
      m.paint(() => true, T.WATER); m.paint((x, y, N) => m.near4(x, y, -.57, -.57) < .3 + N * .15 || m.near4(x, y, 0, -.66) < .13 + N * .09 || hyp(x, y) < .19 + N * .12 || m.near4(x, y, -.33, -.07) < .05 + N * .02, T.GROUND);
      m.blob(14, 14, 1.8, T.TREE); m.blob(31, 24, 1.6, T.TREE); m.blob(17, 32, 1.7, T.TREE); m.blob(28, 11, 1.3, T.TREE); m.blob(34, 34, 1.2, T.ROCK); m.blob(41, 24, 1, T.ROCK); m.blob(53, 44, 1.2, T.TREE);
      m.line(21, 21, 28, 22, .8, T.ROAD); m.line(21, 21, 21, 29, .8, T.ROAD);
    },
    points: [[30, 21], [20, 31], [50, 20], [45, 52]],
  },
  {
    id: 'fjord', name: 'مضائق الشمال', n: 92, m: 114, l: 146, start: 13, sea: 1, snow: true, info: 'أربعة جسور: طريق للدبابات وسدّ أمام السفن', veins: [[13, 31, 'gem'], [34, 33, 'dia']], houses: [[22, 14, 2, 2], [31, 27, 3, 3], [14, 38, 2, 2]], oils: [[43, 43, 1]],
    pal: { g: ['#dde5e8', '#edf2f3', '#c9d5db'], road: '#b3b8b5', shore: '#c9dde3', water: '#4b8fac', deep: '#285f80', rock: '#69757f', rockTop: '#aebbc4', tree: ['#35524c', '#dbe7e8'] },
    make(m) {
      m.paint((x, y, N) => { const a = Math.min(Math.abs(x), Math.abs(y)), b = Math.max(Math.abs(x), Math.abs(y)); const top = Math.abs(x) < Math.abs(y) ? 1 : -1; return a < .1 + b * .04 + N * .1 + top * .085 * sinD(b * 7.4 + .6) || hyp(x, y) < .31 + N * .1; }, T.WATER); m.paint((x, y, N) => hyp(x, y) < .11 + N * .04, T.GROUND);
      m.line(45, 23, 33, 21, 3.4, T.WATER); m.line(33, 21, 26, 21, 3, T.WATER);
      m.blob(37, 12, 2, T.ROCK); m.line(20, 34, 26, 30, 1.6, T.ROCK); m.blob(3, 3, 2.6, T.TREE); m.blob(29, 9, 1.8, T.TREE); m.blob(7, 26, 2, T.TREE); m.blob(22, 38, 1.8, T.TREE); m.blob(36, 27, 1.4, T.TREE);
      m.line(13, 13, 30, 6, .9, T.ROAD); m.line(30, 6, 61, 6, .9, T.ROAD); m.line(13, 13, 15, 30, .9, T.ROAD); m.line(15, 30, 6, 32, .8, T.ROAD);
    },
    points: [[24, 9], [8, 22], [30, 33], [23, 36]],
  },
  {
    id: 'spiral', name: 'الدوامة', n: 100, m: 122, l: 154, start: 17, sea: 1, info: 'أذرع يابسة وأذرع بحر تلتف نحو المركز', veins: [[14, 30, 'gem'], [30, 42, 'dia']], houses: [[19, 35, 2, 2], [22, 25, 3, 3], [27, 9, 2, 2]], oils: [[45, 45, 2], [41, 21, 1]],
    pal: { g: ['#c9a873', '#d8b985', '#b69561'], road: '#e8d3a4', shore: '#eadbb0', water: '#3a8fa0', deep: '#1d6279', rock: '#94603d', rockTop: '#c48a5c', tree: ['#6f7c42', '#8a9450'], leaf: 'palm' },
    make(m) {
      m.paint((x, y, N) => { const r = hyp(x, y), a = atanD(y, x), c = cosD(4 * a - 5.2 * (r - .92) + 3.1416); return m.q8(x, y) > .9 + N * .05 || r > .19 && c < .02 + N * .3; }, T.WATER);
      m.paint((x, y, N) => m.near4(x, y, -.16, -.56) < .075 + N * .03, T.GROUND); m.blob(10, 37, 1.5, T.TREE); m.blob(9, 10, 1.8, T.TREE); m.blob(24, 15, 1.5, T.TREE); m.blob(25, 36, 1.4, T.TREE); m.blob(37, 32, 1.1, T.ROCK); m.blob(49.5, 49.5, 1.6, T.ROCK);
      m.line(17, 17, 17, 29, .9, T.ROAD); m.line(17, 29, 26, 39, .9, T.ROAD); m.line(26, 39, 42, 48, .9, T.ROAD);
    },
    points: [[27, 18], [11, 24], [24, 41], [37, 47]],
  },
];

const clampM = (v, a, b) => v < a ? a : v > b ? b : v;
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// ---------- مولّد الخرائط: البذرة نفسها تعطي الخريطة نفسها ----------
const NAMES = [['سهل', 'وادي', 'مضيق', 'هضبة', 'خليج', 'ممر', 'ضفاف', 'تلال'], ['الغربان', 'الرماد', 'النسور', 'الصدى', 'الريح', 'البرق', 'الذئاب', 'الضباب', 'اللؤلؤ', 'السراب']];
function draftDef(seed, turn) {
  const R = rng(seed * 7919 + 13 + turn * 104729); for (let i = 0; i < 5; i++) R(); const pick = a => a[R() * a.length | 0], th = pick(['pine', 'ice', 'mesa', 'isles', 'farm', 'autumn']), base = MAPS.find(m => m.id === th), n = 74, c = 36.5, B = [], used = [];
  if (R() < .33) { // خريطة بحرية: سواحل جديدة من البذرة على أحد خمسة تصاميم
    const L = pick(MAPS.filter(m => m.sea && !m.city)), P = L.snow ? L : pick(MAPS.filter(m => m.sea && !m.snow && !m.city)); return { ...L, id: 'rnd:' + seed, wob: seed * 13 + turn, pal: P.pal, name: pick(['بحر', 'خليج', 'جزر', 'مضيق', 'شواطئ', 'مرفأ']) + ' ' + pick(NAMES[1]), info: 'خريطة بحرية مولّدة رقم ' + seed };
  }
  const spot = (r, lo, hi, tries = 60) => { for (let i = 0; i < tries; i++) { const x = 4 + R() * 33, y = 4 + R() * 33, h = hyp(x - 8, y - 8); if (h < lo || h > hi || used.some(u => hyp(u[0] - x, u[1] - y) < u[2] + r)) continue; used.push([x, y, r]); return [x, y]; } return null; };
  const wet = { pine: .5, ice: .5, mesa: .15, isles: .8, farm: .35, autumn: .5 }[th], isle = R() < wet + .15;
  if (isle) { const r = 7 + R() * 4; B.push(['blob', c, c, r, T.WATER], ['blob', c, c, r * .5, T.GROUND]); used.push([c, c, r + 2]); } else { const k = pick([T.ROCK, T.TREE, T.WATER]); B.push(['blob', c, c, 2.4 + R() * 2.5, k]); used.push([c, c, 6]); }
  const edge = R() < wet; if (edge) { B.push(['blob', c, 2 + R() * 3, 5 + R() * 3, T.WATER]); used.push([c, 4, 9]); }
  if (R() < wet) { const x = 24 + R() * 8, y = 14 + R() * 8; B.push(['line', x, -1, x + (R() - .5) * 8, y, 1.6, T.WATER], ['line', x, y, c, c, 1.6, T.WATER]); }
  const points = [], veins = [], houses = [], oils = [], fields = [], P = (r, lo, hi) => { const s = spot(r, lo, hi); return s && s.map(Math.round); };
  for (const [lo, hi] of [[9.5, 13], [9.5, 13], [18, 28], [24, 36]]) { const p = P(3, lo, hi); if (p) points.push(p); } let v = P(3, 16, 27); if (v) veins.push([...v, 'gem']); v = P(3, 26, 40); if (v) veins.push([...v, 'dia']);
  if (isle) oils.push([Math.round(c) - 3, Math.round(c) - 2, 2]); v = P(4, 16, 30); if (v) oils.push([...v, 1 + (R() * 3 | 0)]);
  if (!['ice', 'mesa'].includes(th)) for (let i = 0, k = 3 + R() * 5; i < k; i++) { v = P(3, 11, 40); if (v) { const st = pick([0, 0, 3, 4]); houses.push([...v, ...(st === 3 ? [3, 2] : st === 4 ? [2, 2] : pick([[2, 2], [3, 3]])), st]); } }
  if (th === 'farm' || th === 'pine') for (let i = 0; i < 4; i++) { v = P(4, 13, 40); if (v) fields.push([v[0] - 3, v[1] - 2, 7, 5, R() * 4 | 0]); }
  for (let i = 0, k = 4 + R() * 4; i < k; i++) { v = spot(2.6, 12, 44); if (v) R() < .5 ? B.push(['blob', ...v, 1.4 + R() * 1.6, T.ROCK]) : B.push(['line', v[0], v[1], v[0] + (R() - .5) * 9, v[1] + (R() - .5) * 9, 1.3 + R() * .5, T.ROCK]); }
  for (let i = 0, k = 6 + R() * 5; i < k; i++) { v = spot(2.2, 11, 46); if (v) B.push(['blob', ...v, 1.3 + R() * 1.7, th === 'mesa' && R() < .6 ? T.ROCK : T.TREE]); }
  // الطرق أخيرًا: تصل كل قاعدة بجارتها، وكل هدف بالطريق، فتضمن أن كل شيء يمكن بلوغه
  const hub = [19 + R() * 6, 19 + R() * 6]; B.push(['line', 9, 9, ...hub, 1, T.ROAD], ['line', ...hub, n - 1 - hub[1], hub[0], 1, T.ROAD]); for (const p of [...points, ...veins, ...oils.slice(isle ? 1 : 0)]) B.push(['line', p[0], p[1], ...(hyp(p[0] - 9, p[1] - 9) < hyp(p[0] - hub[0], p[1] - hub[1]) ? [9, 9] : hub), .8, T.ROAD]); for (const h of houses) B.push(['line', h[0], h[1] + 3, ...hub, .5, T.GROUND]);
  const roads = B.filter(b => b[b.length - 1] === T.ROAD), rest = B.filter(b => b[b.length - 1] !== T.ROAD); return { ...base, id: 'rnd:' + seed, name: pick(NAMES[0]) + ' ' + pick(NAMES[1]), info: 'خريطة مولّدة رقم ' + seed, n, m: 98, l: 134, city: false, points, veins, houses, oils, fields, make(m) { for (const [k, ...a] of [...rest, ...roads]) m[k](...a); } };
}
// يفحص أن كل ما يُحتل أو يُجمع يمكن بلوغه برًا، ما عدا محطات الجزر
function mapSound(m) {
  const n = m.n, blk = new Uint8Array(n * n), seen = new Uint8Array(n * n), put = (x, y, w, h) => { for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) blk[(y + b) * n + x + a] = 1; }; for (let i = 0; i < n * n; i++) blk[i] = PASS[m.t[i]] ? 0 : 1;
  for (const h of m.houses) put(h.x, h.y, h.w, h.h); for (const o of m.oils) put(o.x, o.y, 2, 2); const at = (x, y) => seen[y * n + x], s = m.starts[0][1] * n + m.starts[0][0], q = [s]; seen[s] = 1;
  for (const i of q) for (const j of [i - 1, i + 1, i - n, i + n]) if (j >= 0 && j < n * n && Math.abs(j % n - i % n) < 2 && !blk[j] && !seen[j]) { seen[j] = 1; q.push(j); }
  if (m.def.sea) { // البحرية: القواعد متصلة برًا إلا في خرائط الجزر، وكل شيء يُبلغ بالبر أو البحر
    const wet = new Uint8Array(n * n), w = [s]; wet[s] = 1; for (const i of w) for (const j of [i - 1, i + 1, i - n, i + n]) if (j >= 0 && j < n * n && Math.abs(j % n - i % n) < 2 && !wet[j] && (!blk[j] || m.t[j] === T.WATER)) { wet[j] = 1; w.push(j); } const go = (x, y) => wet[y * n + x];
    return m.starts.every(p => go(p[0], p[1]) && (m.def.isle || at(p[0], p[1]))) && m.points.length >= 8 && m.points.every(p => go(p.x, p.y)) && ['gold', 'gem', 'dia'].every(k => m.gold.some(c => c.k === k && at(c.x, c.y))) && m.oils.length > 1;
  }
  return m.starts.every(p => at(p[0], p[1])) && m.points.length >= 8 && m.points.every(p => at(p.x, p.y)) && m.gold.every(c => at(c.x, c.y)) && m.houses.every(h => at(h.x, h.y + h.h)) && ['gold', 'gem', 'dia'].every(k => m.gold.some(c => c.k === k)) && (m.oils.length > 1 || !m.def.oils);
}
const RND = new Map();
function randomDef(seed) { if (!RND.has(seed)) { let d; for (let k = 0; k < 150; k++) { d = draftDef(seed, k); if (['s', 'm', 'l'].every(z => mapSound(buildFrom(d, z)))) break; } RND.set(seed, d); } return RND.get(seed); }
const mapDef = id => String(id).startsWith('rnd:') ? randomDef(+String(id).slice(4)) : MAPS.find(d => d.id === id);
const buildMap = (id, size) => buildFrom(mapDef(id), size);

// الجسر الذي يمكن الالتفاف حوله بسهولة يصير طريقًا، والباقي يصير مستقيمًا بعرض ثلاثة مربعات من ضفة إلى ضفة
function tidyBridges(t, n, rot) {
  const done = new Set(), four = [1, -1, n, -n], land = i => PASS[t[i]] && t[i] !== T.BRIDGE, put = (x, y, v) => { for (const [a, b] of rot(x, y)) if (a >= 0 && b >= 0 && a < n && b < n) t[b * n + a] = v; };
  for (let s = 0; s < n * n; s++) {
    if (t[s] !== T.BRIDGE || done.has(s)) continue; const C = [s], I = new Set(C); for (const i of C) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = i + dy * n + dx; if (t[j] === T.BRIDGE && !I.has(j)) { I.add(j); C.push(j); } }
    for (const i of C) for (const [a, b] of rot(i % n, i / n | 0)) done.add(b * n + a);
    const cx = C.reduce((a, i) => a + i % n, 0) / C.length, cy = C.reduce((a, i) => a + (i / n | 0), 0) / C.length, rim = [...new Set(C.flatMap(i => four.map(d => i + d)))].filter(i => i >= 0 && i < n * n && land(i)); if (!rim.length) continue;
    let A = rim[0], B = rim[0], far = -1; for (const a of rim) for (const b of rim) { const d = hyp(a % n - b % n, (a / n | 0) - (b / n | 0)); if (d > far) { far = d; A = a; B = b; } }
    const D = new Map([[A, 0]]), Q = [A], ban = new Set(C.flatMap(i => rot(i % n, i / n | 0).map(([a, b]) => b * n + a))); for (const i of Q) { if (i === B) break; for (const d of four) { const j = i + d; if (j >= 0 && j < n * n && Math.abs(j % n - i % n) < 2 && PASS[t[j]] && !ban.has(j) && !D.has(j)) { D.set(j, D.get(i) + 1); Q.push(j); } } }
    if (D.has(B) && D.get(B) < far * 2.4 + 16) { for (const i of C) { const x = i % n, y = i / n | 0; put(x, y, T.ROAD); for (const d of four) if (t[i + d] === T.WATER) put((i + d) % n, (i + d) / n | 0, T.GROUND); } continue; }
    const X = Math.abs(A % n - B % n) > Math.abs((A / n | 0) - (B / n | 0)), at = (k, o) => X ? [k, Math.round(cy) + o] : [Math.round(cx) + o, k], mid = Math.round(X ? cx : cy), wet = k => [-1, 0, 1].some(o => { const [x, y] = at(k, o); return x >= 0 && y >= 0 && x < n && y < n && !land(y * n + x); }), ends = [];
    for (const i of C) put(i % n, i / n | 0, T.WATER); for (const g of [-1, 1]) { let k = mid; while (k > 1 && k < n - 2 && Math.abs(k - mid) < 30 && wet(k)) k += g; ends.push(k); }
    for (let k = ends[0] + 1; k < ends[1]; k++) for (const o of [-1, 0, 1]) put(...at(k, o), T.BRIDGE);
    ends.forEach((e, q) => { const g = q ? 1 : -1; for (const o of [-1, 0, 1]) for (let j = 0; j < 2; j++) { const [x, y] = at(e + g * j, o); if (land(y * n + x)) put(x, y, T.ROAD); }
      const [x0, y0] = at(e + g, 0), r = rim.filter(i => (X ? i % n : i / n | 0) * g > mid * g).sort((a, b) => hyp(a % n - x0, (a / n | 0) - y0) - hyp(b % n - x0, (b / n | 0) - y0))[0]; if (r === undefined) return; const x1 = r % n, y1 = r / n | 0, L = Math.ceil(hyp(x1 - x0, y1 - y0) * 2); for (let i = 0; i <= L; i++) for (const o of [0, 1]) { const x = Math.round(x0 + (x1 - x0) * i / (L || 1)) + (X ? 0 : o), y = Math.round(y0 + (y1 - y0) * i / (L || 1)) + (X ? o : 0); if (t[y * n + x] === T.GROUND) put(x, y, T.ROAD); } });
  }
}
function buildFrom(def, size) {
  // المقاسات الأكبر تمدّد الرسم نفسه، فتبتعد القواعد وتتسع الممرات
  const n = def[size] || def.n, F = n / def.n, sc = v => (v + .5) * F - .5, t = new Uint8Array(n * n), R = rng(n * 977);
  const wob = Array.from({ length: 16 }, () => R() * .7);
  const rot = (x, y) => { const o = []; for (let i = 0; i < 4; i++) { o.push([x, y]); [x, y] = [n - 1 - y, x]; } return o; };
  const set = (x, y, v) => { for (const [a, b] of rot(x, y)) if (a >= 0 && b >= 0 && a < n && b < n) { const i = b * n + a; t[i] = v === T.ROAD && (t[i] === T.WATER || t[i] === T.BRIDGE) ? T.BRIDGE : v; } };
  const m = {
    blob(cx, cy, r, v) {
      cx = sc(cx); cy = sc(cy); r *= F;
      for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
        const a = atanD(y - cy, x - cx), w = r > 2 ? wob[Math.floor((a + Math.PI) / 6.284 * 15.9)] : 0;
        if (x >= 0 && y >= 0 && x < n && y < n && hyp(x - cx, y - cy) <= r + w - .2) set(x, y, v);
      }
    },
    line(x0, y0, x1, y1, w, v) {
      x0 = sc(x0); y0 = sc(y0); x1 = sc(x1); y1 = sc(y1); w *= v === T.ROAD ? powD(F, .4) : powD(F, .8);
      const c = new Set(), L = Math.ceil(hyp(x1 - x0, y1 - y0) * 2);
      for (let i = 0; i <= L; i++) { const cx = x0 + (x1 - x0) * i / L, cy = y0 + (y1 - y0) * i / L; for (let y = Math.floor(cy - w); y <= cy + w; y++) for (let x = Math.floor(cx - w); x <= cx + w; x++) if (x >= 0 && y >= 0 && x < n && y < n && hyp(x - cx, y - cy) <= w) c.add(y * n + x); }
      for (const i of c) set(i % n, i / n | 0, v);
    },
    rect(x0, y0, x1, y1, v) { x0 = Math.round(sc(x0)); y0 = Math.round(sc(y0)); x1 = Math.round(sc(x1)); y1 = Math.round(sc(y1)); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, v); },
    // ساحل متعرج: f(x, y, N) في إحداثيات من -1 إلى 1 حول المركز، وN ضجيج ناعم متماثل على الأرباع الأربعة
    paint(f, v) { const h = Math.ceil(n / 2); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) { const u = (x + .5) / n * 2 - 1, w = (y + .5) / n * 2 - 1; if (f(u, w, noise(u, w))) set(x, y, v); } },
    q8(x, y) { x *= x; y *= y; x *= x; y *= y; return Math.sqrt(Math.sqrt(Math.sqrt(x * x + y * y))); }, // مربع بزوايا مدورة
    near4(x, y, a, b) { return Math.min(hyp(x - a, y - b), hyp(x + b, y - a), hyp(x + a, y + b), hyp(x - b, y + a)); },
  };
  const LT = Array.from({ length: 484 }, rng((def.wob || def.n) * 131 + 5)), sm = q => q * q * (3 - 2 * q), layer = (x, y, k) => { x = (x + 1) * k; y = (y + 1) * k; const a = Math.floor(x), b = Math.floor(y), p = sm(x - a), q = sm(y - b), L = (i, j) => LT[((j + 40) % 22) * 22 + (i + 40) % 22]; return (L(a, b) * (1 - p) + L(a + 1, b) * p) * (1 - q) + (L(a, b + 1) * (1 - p) + L(a + 1, b + 1) * p) * q; };
  const noise = (x, y) => { let s = 0; for (let i = 0; i < 4; i++) { s += layer(x, y, 4) * .65 + layer(x, y, 9) * .35; [x, y] = [-y, x]; } return (s / 4 - .5) * 4; };
  def.make(m); tidyBridges(t, n, rot);
  const clear = (cx, cy, r) => { for (const [a, b] of rot(cx, cy)) for (let y = Math.max(0, Math.floor(b - r)); y <= Math.min(n - 1, b + r); y++) for (let x = Math.max(0, Math.floor(a - r)); x <= Math.min(n - 1, a + r); x++) if (hyp(x - a, y - b) <= r && !PASS[t[y * n + x]]) t[y * n + x] = T.GROUND; };
  const S0 = Math.round(sc(def.start || 8)), home = [S0 - 4, S0 + 7, 'gold'], P0 = def.points.map(p => p.map(v => Math.round(sc(v)))), V0 = [home, ...def.veins.map(([x, y, k]) => [Math.round(sc(x)), Math.round(sc(y)), k])];
  clear(S0, S0, 8.5);
  for (const p of P0) clear(p[0], p[1], 2.3);
  for (const v of V0) clear(v[0], v[1], 3);
  const seen = new Set(), points = [];
  for (const p of P0) for (const [x, y] of rot(p[0], p[1])) {
    if (points.some(q => hyp(q.x - x, q.y - y) < 5)) continue;
    if (!seen.has(y * n + x)) { seen.add(y * n + x); points.push({ x, y, o: -1, by: -1, cap: 0 }); }
  }
  const starts = rot(S0, S0), far = (x, y, d) => starts.every(s => hyp(s[0] - x, s[1] - y) > d);
  // بيوت محايدة
  const houses = [], taken = new Set();
  for (const [hx, hy, w0, h0, st = 0] of def.houses) {
    let x = Math.round(sc(hx)), y = Math.round(sc(hy)), w = w0, h = h0;
    for (let i = 0; i < 4; i++) {
      const cells = []; for (let b = -1; b <= h; b++) for (let a = -1; a <= w; a++) cells.push([x + a, y + b]);
      const ok = cells.every(([a, b]) => a > 0 && b > 0 && a < n - 1 && b < n - 1 && !taken.has(b * n + a)) && far(x + w / 2, y + h / 2, 9) && points.every(p => hyp(p.x + .5 - x - w / 2, p.y + .5 - y - h / 2) > 3);
      if (ok) { houses.push({ x, y, w, h, st }); for (const [a, b] of cells) { taken.add(b * n + a); if (!PASS[t[b * n + a]]) t[b * n + a] = T.GROUND; } }
      [x, y, w, h] = [n - y - h, x, h, w];
    }
  }
  // محطات النفط متجاورة؛ تُسوّى الأرض تحتها فقط، فتبقى الجزر جزرًا
  const oils = []; for (const [ox, oy, cnt] of def.oils || []) for (let j = 0; j < cnt; j++) {
    let x = Math.round(sc(ox)) + j * 3, y = Math.round(sc(oy)) + (j % 2);
    for (let i = 0; i < 4; i++) { const cells = []; for (let b = -1; b <= 2; b++) for (let a = -1; a <= 2; a++) cells.push([x + a, y + b]); if (cells.every(([a, b]) => a > 0 && b > 0 && a < n - 1 && b < n - 1) && !cells.slice(5, 7).concat(cells.slice(9, 11)).some(([a, b]) => taken.has(b * n + a)) && far(x + 1, y + 1, 9) && points.every(p => hyp(p.x - x - .5, p.y - y - .5) > 2.8)) { oils.push({ x, y }); for (const [a, b] of cells) { taken.add(b * n + a); if (!PASS[t[b * n + a]]) t[b * n + a] = T.GROUND; } } [x, y] = [n - y - 2, x]; }
  }
  // حقول: زخرفة أرضية لا تعيق الحركة
  const field = new Uint8Array(n * n); for (const [fx, fy, fw, fh, k] of def.fields || []) { let x = Math.round(sc(fx)), y = Math.round(sc(fy)), w = Math.round(fw * F ** .7), h = Math.round(fh * F ** .7); for (let i = 0; i < 4; i++) { for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < n && Y < n) field[Y * n + X] = 1 + k + (i % 2) * 8; } [x, y, w, h] = [n - y - h, x, h, w]; } }
  // عروق المعادن
  const gold = [], at = new Set();
  for (const [vx, vy, k] of V0) for (const [cx, cy] of rot(vx, vy)) for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) {
    const i = y * n + x; if (x < 1 || y < 1 || x >= n - 1 || y >= n - 1 || hyp(x - cx, y - cy) > (k === 'gold' ? 1.9 : 1.5) || !PASS[t[i]] || t[i] === T.BRIDGE || taken.has(i) || at.has(i) || points.some(p => hyp(p.x - x, p.y - y) < 1.8)) continue;
    at.add(i); gold.push({ x, y, k, a: ORE[k].a, m: ORE[k].a });
  }
  return { def, n, t, points, starts, houses, gold, oils, field };
}

if (typeof module !== 'undefined') Object.assign(globalThis, { MAPS, buildMap, mapDef, mapSound, rng });
