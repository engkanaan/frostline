// بيانات اللعبة: الوحدات والمباني والفصائل. عدّل الأرقام هنا لتغيير التوازن.
const TILE = 32;
const T = { GROUND: 0, ROAD: 1, WATER: 2, ROCK: 3, TREE: 4, BRIDGE: 5, BLOCK: 6 };
const PASS = [1, 1, 0, 0, 0, 1, 0];

// معامل ضرر كل سلاح ضد كل نوع درع. ما يصيب الطيران: فريق الدفاع الجوي وبطاريته، والعربة الخفيفة الأمريكية، ودبابة واحدة لكل جيش
// (الموجهة والرشاشة)، والمروحية المدرعة والمقاتلة، وبرج الدفاع بضرر أقل. الرماة ومضادو الدروع وبقية الدبابات لا يصيبونه
const DMG = {
  bullet: { inf: 1, light: .55, heavy: .15, air: 0, ship: 0, bld: .15 },
  shell: { inf: .6, light: 1, heavy: 1, air: 0, ship: 0, bld: .9 },
  rocket: { inf: .3, light: 1.1, heavy: 1.15, air: 0, ship: 0, bld: .9 }, // قاذف محمول ضد الدروع
  seeker: { inf: .3, light: 1.1, heavy: 1.15, air: .8, ship: .3, bld: .9 }, // صاروخ موجّه: الدبابة الموجهة والمروحية
  flak: { inf: 1.1, light: .9, heavy: .42, air: .8, ship: .5, bld: .3 },
  siege: { inf: 1, light: 1, heavy: .95, air: 0, ship: 0, bld: 1.6 },
  aagun: { inf: 0, light: 0, heavy: 0, air: 1.2, ship: .45, bld: 0 },
  sam: { inf: 0, light: 0, heavy: 0, air: 1.6, ship: 1.2, bld: 0 },
  blast: { inf: 1.2, light: .8, heavy: .5, air: 0, ship: 0, bld: 1.5 },
  tower: { inf: 1, light: 1, heavy: .9, air: .6, ship: 0, bld: .4 },
  aam: { inf: .3, light: .9, heavy: .7, air: 1.5, ship: .9, bld: .3 },
  // أسلحة العلوم الخاصة
  swarm: { inf: .8, light: 1, heavy: .85, air: .7, ship: .4, bld: .7 }, // مسيّرات
  ray: { inf: .9, light: 1, heavy: .9, air: .9, ship: .8, bld: .8 }, // شعاع يشتد كلما ثبت على هدفه
  frost: { inf: 1, light: .8, heavy: .6, air: 0, ship: 0, bld: .35 },
  wind: { inf: 1, light: .5, heavy: .25, air: 1, ship: .3, bld: .1 },
  drill: { inf: .8, light: 1, heavy: .9, air: 0, ship: 0, bld: 1.7 },
  crush: { inf: 3, light: 1.4, heavy: 1, air: 0, ship: 0, bld: 0 },
  // أسلحة البحر
  naval: { inf: .8, light: 1, heavy: .8, air: 0, ship: 0, bld: 1.05 }, // مدفع المدمرة: للسفن والشاطئ
  torp: { inf: 0, light: 0, heavy: 0, air: 0, ship: 0, bld: 0 }, // طوربيد: لما يطفو أو يغوص، والموانئ
  depth: { inf: 0, light: 0, heavy: 0, air: 0, ship: 0, bld: 0 }, // قنابل الأعماق
  cruise: { inf: .7, light: .9, heavy: .7, air: 0, ship: 0, bld: 1.5 }, // صواريخ جوالة تقليدية
  rail: { inf: .6, light: 1, heavy: 1.1, air: 0, ship: 0, bld: .95 },
  strike: { inf: .6, light: 1, heavy: .8, air: .35, ship: .35, bld: 1 }, // طائرات الحاملة
  coast: { inf: 0, light: 0, heavy: 0, air: 0, ship: 0, bld: 0 },
};
// درعان للبحر: hull سفينة طافية، وdeep غواصة غاطسة لا يصيبها إلا الطوربيد وقنابل الأعماق والطائرات. وdock الميناء
{ const H = { bullet: .12, shell: .7, rocket: .75, seeker: .85, flak: .35, siege: .9, aagun: 0, sam: 0, blast: .8, tower: .55, aam: .5, swarm: .7, ray: .9, frost: .5, wind: .1, drill: 0, crush: 0, naval: 1, torp: 1.35, depth: 0, cruise: .8, rail: 1.25, strike: 1, coast: 1.1 }, D = { torp: 1.1, depth: 1.5, strike: .6 };
  for (const w in DMG) { DMG[w].hull = H[w] || 0; DMG[w].deep = D[w] || 0; DMG[w].dock = w === 'torp' ? .9 : DMG[w].bld; } }

// range و sight بالمربعات، speed بالبكسل في الثانية. زمن الإنتاج من الثمن (WORK)، وtime للمباني التي لا تُشترى
const UNITS = {
  rifle: { cat: 'inf', arm: 'inf', cost: 100, hp: 110, speed: 48, range: 5, dmg: 10, cd: .6, w: 'bullet', sight: 7, r: 11, need: 'barracks' },
  at: { cat: 'inf', arm: 'inf', cost: 200, hp: 85, speed: 43, range: 6, dmg: 40, cd: 2, w: 'rocket', sight: 7, r: 11, need: 'barracks', tech: 'factory' },
  aa: { cat: 'inf', arm: 'inf', cost: 200, hp: 85, speed: 43, range: 8, dmg: 45, cd: 2.2, w: 'sam', sight: 8, r: 11, need: 'barracks', tech: 'airfield' },
  miner: { cat: 'veh', arm: 'light', cost: 350, hp: 380, speed: 64, range: 0, dmg: 0, cd: 1, mine: 26, cap: 160, sight: 5, r: 16, need: 'smelter', tech: 'factory' },
  // المهندس: ثمنه ثابت في الجيشين (flat)، يُصلح بيده، وداخل العربة الخفيفة أو البيت يُصلح ما حوله
  eng: { cat: 'inf', arm: 'inf', cost: 400, flat: 1, hp: 70, speed: 50, range: 1.4, dmg: 0, cd: 1, heal: 14, sight: 6, r: 10, need: 'barracks' },
  // خبير المتفجرات: يفجّر الجسور
  sapper: { cat: 'inf', arm: 'inf', cost: 250, hp: 95, speed: 52, range: 4, dmg: 8, cd: .45, w: 'bullet', sight: 7, r: 11, need: 'barracks', tech: 'factory' },
  // مركبة القيادة: تُنشر على أرض منبسطة فتصير قاعدة متقدمة
  mcu: { cat: 'veh', arm: 'heavy', cost: 2000, hp: 800, speed: 40, range: 0, dmg: 0, cd: 1, deploy: 'fob', sight: 7, r: 19, need: 'expand' },
  // مروحية النقل: بلا سلاح. المشاة مكان واحد والعربة الخفيفة 3
  hauler: { cat: 'air', arm: 'air', cost: 700, hp: 430, speed: 118, turn: .09, range: 0, dmg: 0, cd: 1, haul: 1, seat: 6, sight: 8, r: 22, need: 'helipad' },
  // العربة الخفيفة: مقعد واحد (seat) لفرقة مشاة أو مهندس
  caru: { cat: 'veh', size: 3, fac: 'us', arm: 'light', cost: 320, hp: 180, speed: 100, range: 7.5, dmg: 13, cd: .28, w: 'aagun', seat: 1, sight: 8, r: 13, need: 'factory' },
  cars: { cat: 'veh', size: 3, fac: 'su', arm: 'light', cost: 320, hp: 180, speed: 100, range: 5.6, dmg: 9, cd: .22, w: 'bullet', seat: 1, sight: 8, r: 13, need: 'factory' },
  scout: { cat: 'veh', size: 3, arm: 'light', cost: 280, hp: 200, speed: 108, range: 5.5, dmg: 10, cd: .3, w: 'bullet', sight: 10, r: 13, need: 'factory' },
  tank: { cat: 'veh', tab: 'tnk', arm: 'heavy', cost: 600, hp: 480, speed: 62, range: 6, dmg: 50, cd: 1.7, w: 'shell', sight: 7, r: 16, need: 'factory' },
  // دبابات خاصة بكل جيش: fac الجيش، tech المبنى الذي يفتحها
  lynx: { cat: 'veh', tab: 'tnk', fac: 'us', arm: 'light', cost: 440, hp: 290, speed: 90, range: 5.8, dmg: 21, cd: 1.1, w: 'shell', smoke: 1, sight: 8, r: 14, need: 'factory', tech: 'radar' },
  sniper: { cat: 'veh', tab: 'tnk', fac: 'us', arm: 'heavy', cost: 850, hp: 520, speed: 58, range: 9, dmg: 112, cd: 3, w: 'shell', aim: 1, sight: 9, r: 16, need: 'factory', tech: 'lab' },
  guided: { cat: 'veh', tab: 'tnk', fac: 'us', arm: 'heavy', cost: 800, hp: 510, speed: 66, range: 8, dmg: 72, cd: 2.3, w: 'seeker', sight: 8, r: 16, need: 'factory', tech: 'lab' },
  react: { cat: 'veh', tab: 'tnk', fac: 'su', arm: 'heavy', cost: 780, hp: 600, speed: 56, range: 6, dmg: 50, cd: 1.7, w: 'shell', plates: 5, sight: 7, r: 17, need: 'factory', tech: 'radar' },
  quad: { cat: 'veh', tab: 'tnk', fac: 'su', arm: 'heavy', cost: 620, hp: 440, speed: 60, range: 5.8, dmg: 14, cd: .24, w: 'flak', sight: 8, r: 16, need: 'factory', tech: 'radar' },
  siege: { cat: 'veh', tab: 'tnk', fac: 'su', arm: 'heavy', cost: 1050, hp: 880, speed: 42, range: 5.5, dmg: 105, cd: 3, w: 'siege', splash: 1.1, sight: 6, r: 19, need: 'factory', tech: 'lab' },
  // ---------- علوم الأمريكيين: الخداع والضوء. aid: مساندة بلا سلاح تسير مع الجيش، legend: واحدة فقط في الميدان ----------
  swarm: { cat: 'veh', tab: 'tnk', fac: 'us', arm: 'light', cost: 900, hp: 400, speed: 56, range: 10, min: 2, dmg: 36, cd: 4.6, w: 'swarm', salvo: 6, sight: 8, r: 16, need: 'factory', tech: 'radar' },
  decoy: { cat: 'veh', tab: 'tnk', fac: 'us', aid: 1, arm: 'light', cost: 650, hp: 300, speed: 78, range: 0, dmg: 0, cd: 1, fakes: 4, sight: 9, r: 14, need: 'factory', tech: 'radar' },
  dome: { cat: 'veh', tab: 'tnk', fac: 'us', aid: 1, arm: 'light', cost: 1000, hp: 420, speed: 60, range: 0, dmg: 0, cd: 1, shield: 1100, sight: 7, r: 16, need: 'factory', tech: 'lab' },
  spider: { cat: 'veh', tab: 'tnk', fac: 'us', leg: 1, legend: 1, arm: 'heavy', cost: 2800, hp: 2350, speed: 46, range: 8.5, dmg: 10, cd: .2, w: 'ray', sight: 10, r: 27, need: 'factory', tech: ['lab', 'airfield'] },
  // ---------- علوم السوفييت: قوى الطبيعة ----------
  frost: { cat: 'veh', tab: 'tnk', fac: 'su', arm: 'heavy', cost: 850, hp: 560, speed: 60, range: 6, dmg: 13, cd: .2, w: 'frost', sight: 7, r: 17, need: 'factory', tech: 'radar' },
  mole: { cat: 'veh', tab: 'tnk', fac: 'su', arm: 'light', cost: 900, hp: 430, speed: 72, range: 1.1, dmg: 60, cd: .7, w: 'drill', seat: 2, burrow: 1, sight: 7, r: 17, need: 'factory', tech: 'radar' },
  wind: { cat: 'veh', tab: 'tnk', fac: 'su', arm: 'heavy', cost: 900, hp: 500, speed: 60, range: 5.2, dmg: 6, cd: .2, w: 'wind', sight: 7, r: 17, need: 'factory', tech: 'lab' },
  wheel: { cat: 'veh', tab: 'tnk', fac: 'su', legend: 1, crush: 120, arm: 'heavy', cost: 2500, hp: 3100, speed: 66, range: 6.5, dmg: 72, cd: 1.5, w: 'shell', sight: 8, r: 28, need: 'factory', tech: ['lab', 'helipad'] },
  repair: { cat: 'veh', arm: 'light', cost: 420, hp: 240, speed: 66, range: 3, dmg: 0, cd: 1, heal: 22, sight: 6, r: 14, need: 'factory' },
  arty: { cat: 'veh', arm: 'light', cost: 750, hp: 200, speed: 48, range: 11, min: 3, dmg: 80, cd: 4.6, w: 'blast', splash: 1.5, sight: 6, r: 16, need: 'factory', tech: 'radar' },
  heli: { cat: 'air', arm: 'air', cost: 950, hp: 320, speed: 122, range: 6, dmg: 36, cd: 1.1, w: 'seeker', sight: 9, r: 17, need: 'helipad' },
  // طائرات: تنطلق من القاعدة الجوية وتعود للتزود، ammo عدد الطلقات
  fighter: { cat: 'air', plane: 1, guard: 1, arm: 'air', cost: 900, hp: 260, speed: 235, range: 6.5, dmg: 44, cd: .7, w: 'aam', ammo: 6, sight: 9, r: 17, need: 'airfield' },
  bomber: { cat: 'air', plane: 1, arm: 'air', cost: 1200, hp: 400, speed: 185, range: 1, dmg: 125, cd: .17, w: 'blast', splash: 1.7, ammo: 4, sight: 8, r: 20, need: 'airfield' },
  airship: { cat: 'air', fac: 'su', arm: 'ship', cost: 1700, hp: 2500, speed: 42, turn: .022, range: 1.3, dmg: 130, cd: 1.7, w: 'blast', bomb: 1, splash: 1.7, sight: 9, r: 40, need: 'airfield', tech: 'lab' },
  // ---------- البحرية: تُبنى في الميناء، وعلى الخرائط ذات البحر فقط ----------
  // sea تسير في الماء العميق، hover برمائية، sonar مدى كشف الغواصات بالمربعات، w2 سلاح ثانٍ لما لا يصيبه الأول
  boat: { cat: 'sea', arm: 'hull', cost: 420, hp: 340, speed: 98, turn: .1, range: 6.5, dmg: 12, cd: .24, w: 'flak', w2: 'depth', dmg2: 55, range2: 3.2, sonar: 6, sight: 9, r: 20, need: 'port' },
  hover: { cat: 'sea', hover: 1, arm: 'light', cost: 650, hp: 460, speed: 92, turn: .09, range: 0, dmg: 0, cd: 1, seat: 8, sight: 7, r: 27, need: 'port' },
  destroyer: { cat: 'sea', arm: 'hull', cost: 900, hp: 860, speed: 64, turn: .055, range: 8.5, dmg: 58, cd: 1.9, w: 'naval', w2: 'depth', dmg2: 120, range2: 4.6, sonar: 9, sight: 9, r: 29, need: 'port', tech: 'factory' },
  // الأمريكيون: القوة من بعيد
  rail: { cat: 'sea', fac: 'us', arm: 'hull', cost: 1450, hp: 950, speed: 58, turn: .05, range: 11, dmg: 205, cd: 5, w: 'rail', sight: 9, r: 30, need: 'port', tech: 'radar' },
  carrier: { cat: 'sea', fac: 'us', max: 2, wing: 4, arm: 'hull', cost: 2600, hp: 2500, speed: 40, turn: .03, range: 15, dmg: 1, cd: .5, w: 'strike', sight: 10, r: 50, need: 'port', tech: ['lab', 'airfield'] },
  jet: { cat: 'air', deck: 1, arm: 'air', cost: 300, hp: 165, speed: 215, range: 5, dmg: 72, cd: .5, w: 'strike', ammo: 2, sight: 7, r: 12, need: 'none' }, // طائرة الحاملة، لا تُشترى
  // السوفييت: الأعماق والجليد
  sub: { cat: 'sea', fac: 'su', dive: 1, arm: 'hull', cost: 850, hp: 430, speed: 60, turn: .05, range: 7, dmg: 125, cd: 3.4, w: 'torp', sonar: 5, sight: 8, r: 26, need: 'port', tech: 'factory' },
  polar: { cat: 'sea', fac: 'su', ice: 1, arm: 'hull', cost: 1250, hp: 1150, speed: 50, turn: .045, range: 5.5, dmg: 15, cd: .2, w: 'frost', sight: 8, r: 32, need: 'port', tech: 'radar' },
  msub: { cat: 'sea', fac: 'su', dive: 1, max: 3, arm: 'hull', cost: 1900, hp: 760, speed: 46, turn: .035, range: 13.5, min: 4, dmg: 78, cd: 9, w: 'cruise', salvo: 4, splash: 1.3, sight: 8, r: 35, need: 'port', tech: 'lab' },
  cargo: { cat: 'air', fac: 'us', cargo: 1, arm: 'air', cost: 1000, time: 1, hp: 430, speed: 180, range: 0, dmg: 0, cd: 1, sight: 7, r: 26, need: 'none' }, // طائرة الإنزال، لا تُشترى
};

// sup طاقة ينتجها المبنى، use طاقة يستهلكها. عند العجز: الدفاعات الأرضية والجوية تتوقف، والبناء والإنتاج أبطأ
const BLDS = {
  hq: { w: 3, h: 3, sup: 40, cost: 0, time: 1, hp: 4500, sight: 9 },
  power: { w: 2, h: 2, sup: 100, cost: 350, hp: 750, sight: 5 },
  depot: { w: 2, h: 2, cost: 500, hp: 800, sight: 5 },
  barracks: { w: 2, h: 2, use: 10, cost: 400, hp: 900, sight: 6 },
  smelter: { w: 3, h: 2, use: 20, cost: 800, hp: 1100, sight: 6 },
  factory: { w: 3, h: 2, use: 25, cost: 900, hp: 1400, sight: 6, tech: 'barracks' },
  tower: { w: 1, h: 1, def: 1, use: 15, cost: 450, hp: 700, sight: 8, tech: 'barracks', range: 7, dmg: 28, cd: .9, w8: 'tower' },
  sam: { w: 1, h: 1, def: 1, use: 25, cost: 550, hp: 650, sight: 9, tech: 'radar', range: 10, dmg: 46, cd: 1.5, w8: 'sam' },
  radar: { w: 2, h: 2, use: 30, cost: 600, hp: 700, sight: 15, tech: 'factory' },
  helipad: { w: 2, h: 2, use: 25, cost: 1000, hp: 900, sight: 6, tech: 'radar' },
  airfield: { w: 3, h: 2, use: 30, cost: 1100, hp: 1000, sight: 7, tech: 'radar' },
  lab: { w: 2, h: 2, use: 40, cost: 1200, hp: 800, sight: 6, tech: 'radar' },
  expand: { w: 3, h: 2, use: 20, cost: 900, hp: 1000, sight: 6, tech: 'factory' },
  port: { w: 3, h: 3, use: 25, cost: 1000, hp: 1500, sight: 9, tech: 'barracks', sea: 1, sonar: 7 },
  coast: { w: 1, h: 1, def: 1, use: 20, cost: 600, hp: 800, sight: 11, tech: 'port', sea: 1, sonar: 8, range: 11, dmg: 80, cd: 2.6, w8: 'coast', w2: 'torp', dmg2: 90, range2: 7.5 },
  fob: { w: 3, h: 3, sup: 30, cost: 2000, time: 6, hp: 2600, sight: 9, hidden: 1 },
  oil: { w: 2, h: 2, cost: 900, time: 1, hp: 1200, sight: 7, hidden: 1, neutral: 1 }, // محايدة حتى يشغّلها مهندس
  house: { w: 2, h: 2, cost: 0, time: 1, hp: 1000, sight: 8, neutral: 1 },
};

const FACTIONS = {
  us: {
    name: 'الأمريكيون', short: 'أمريكي', trait: 'أسرع وأبعد مدى، ورماتهم يتمترسون',
    speed: 1.1, range: 1.08, hp: 1, infCost: 1, vehCost: 1, tnkCost: 1, tnkSpeed: 1.1, tnkHp: 1, infHp: 1, infDmg: 1, dig: true,
    bn: { power: 'محطة توربينات' },
    colors: ['#2f7cc4', '#8a63d2', '#2fa88a', '#d8c04a'],
    units: { rifle: 'فرقة رماة', at: 'فريق مضاد للدروع', aa: 'فريق دفاع جوي', eng: 'مهندس', sapper: 'خبير متفجرات', mcu: 'قافلة قيادة', hauler: 'مروحية نقل', caru: 'عربة إسناد خفيفة', cargo: 'طائرة إنزال', miner: 'عربة تعدين', scout: 'عربة استطلاع', tank: 'دبابة مناورة', lynx: 'دبابة خفيفة', sniper: 'دبابة قنص', guided: 'دبابة صواريخ موجهة', swarm: 'حاملة السرب', decoy: 'عربة السراب', dome: 'عربة القبة', spider: 'العنكبوت الشمسي', repair: 'عربة صيانة', arty: 'مدفع ذاتي الحركة', heli: 'مروحية هجومية', fighter: 'مقاتلة اعتراض', bomber: 'قاذفة سريعة', boat: 'زورق دورية', hover: 'حوّامة إنزال', destroyer: 'مدمرة', rail: 'مدمرة الصاعقة', carrier: 'حاملة طائرات', jet: 'طائرة الحاملة' },
  },
  su: {
    name: 'السوفييت', short: 'سوفييتي', trait: 'دبابات أثقل وأبطأ وأغلى، وجندي أضعف وأرخص',
    speed: .95, range: 1, hp: 1.15, infCost: .8, vehCost: 1.05, tnkCost: 1.15, tnkSpeed: .84, tnkHp: 1.36, infHp: .85, infDmg: .85, dig: false,
    bn: { power: 'محطة حرارية' },
    colors: ['#cf3f31', '#dd8a2c', '#a83a6b', '#8c5a3c'],
    units: { rifle: 'فرقة مجندين', at: 'فريق قاذفات', aa: 'فريق صواريخ جوية', eng: 'مهندس', sapper: 'خبير تفجير', mcu: 'مجنزرة قيادة', hauler: 'مروحية شحن', cars: 'ناقلة خفيفة', airship: 'منطاد القصف', miner: 'قلّابة مناجم', scout: 'سيارة مدرعة', tank: 'دبابة ثقيلة', react: 'دبابة درع تفاعلي', quad: 'دبابة مدافع رشاشة', siege: 'دبابة حصار', frost: 'دبابة الصقيع', mole: 'الخُلد الحفّار', wind: 'دبابة الإعصار', wheel: 'عجلة القيصر', repair: 'عربة ورشة', arty: 'راجمة صواريخ', heli: 'مروحية مدرعة', fighter: 'مقاتلة جبهة', bomber: 'قاذفة ثقيلة', boat: 'زورق حراسة', hover: 'حوّامة إنزال', destroyer: 'مدمرة ثقيلة', sub: 'غواصة هجومية', polar: 'كاسحة القطب', msub: 'غواصة «الحوت الأسود»' },
  },
};

// سرعة العمل واحدة لكل شيء: 40 موردًا في الثانية. فالمدة تتبع الثمن وحده، في الجيشين وفي المباني والوحدات
const WORK = 40;
// عند عجز الطاقة يبطؤ البناء والإنتاج بقدر العجز: من 60% عند عجز بسيط إلى 25% عند عجز شديد. والدفاعات الأرضية والجوية تتوقف
const POWER = { top: .6, low: .25 };
const BNAMES = { power: 'محطة طاقة', hq: 'مقر القيادة', depot: 'مستودع إمداد', barracks: 'ثكنة', smelter: 'مصهر معادن', house: 'بيت', oil: 'محطة نفط', factory: 'مصنع مركبات', tower: 'برج دفاع', sam: 'بطارية دفاع جوي', airfield: 'قاعدة جوية', expand: 'ورشة توسّع', fob: 'قاعدة متقدمة', radar: 'محطة رادار', lab: 'مركز أبحاث', helipad: 'مهبط مروحيات', port: 'ميناء حربي', coast: 'بطارية ساحلية' };

const bname = (k, fac) => (fac && FACTIONS[fac].bn[k]) || BNAMES[k];
const DESC = {
  port: 'يُبنى على الماء عند أقرب شاطئ، حتى 16 مربعًا من مبانيك. ينتج السفن ويكشف الغواصات القريبة', coast: 'صواريخ ضد السفن وطوربيد ضد الغواصات. لا تصيب البر ولا الجو',
  boat: 'سريع ورخيص، رشاشه يصيب الطيران والمشاة، ومعه قنابل أعماق خفيفة', hover: 'تسير على الماء والبر بلا سلاح. تحمل 8: الفرقة بمكان، والمركبة بثلاثة. انقر شاطئ العدو فتنزل حمولتها وحدها',
  destroyer: 'مدفع يضرب السفن والشاطئ، وسونار يكشف الغواصات، وقنابل أعماق تغرقها', rail: 'طلقة كهرومغناطيسية تخترق كل ما على خطها: سفن ومركبات ومبانٍ. تعيد الشحن 5 ثوانٍ',
  carrier: 'أربع طائرات تقلع إلى الهدف وتعود للتزود. ما يسقط منها يُعوَّض مجانًا كل 13 ثانية، وإن غرقت الحاملة ضاعت طائراتها. ضعيفة وحدها، فاحمها', jet: 'تقلع من الحاملة وتعود إليها',
  sub: 'غاطسة لا يراها إلا السونار، وطوربيدها يغرق السفن. تنكشف لحظة الإطلاق', polar: 'تكسر الجليد وتصنعه: انقر الماء فتمد طريقًا جليديًا تعبره دباباتك وتعلق فيه سفن العدو', msub: 'تطفو لتطلق 4 صواريخ جوالة على القواعد البعيدة، ثم تغوص. أضعف لحظاتها حين تطفو',
  swarm: 'تطلق 6 مسيّرات تطارد الهدف وتنتقل إلى غيره إن دُمّر. المضادات الجوية تسقطها', decoy: 'تنشر 4 دبابات وهمية تتلقى نيران العدو بدل جيشك. تعمل وحدها عند اقتراب العدو، أو بزر U',
  dome: 'قبة تمتص القذائف القادمة من خارجها. من يدخل تحتها يتجاوزها، والقنابل من فوقها تمر', spider: 'يمشي فوق الصخور والأنهار، وشعاعه يشتد أربع مرات كلما ثبت على هدف واحد. واحد فقط في الميدان',
  frost: 'تبطئ العدو ثم تجمّده فيتضاعف ما يصيبه. وانقر الماء لتجمّد النهر وتعبر فوقه', mole: 'تمشي تحت الأرض والأنهار والصخور ومعها فرقتان، ثم تنفجر خارجة داخل قاعدة العدو',
  wind: 'محرك نفاث يدفع الأعداء بعيدًا، ويُسقط المروحيات، ويحرف الصواريخ والقذائف عن جيشك', wheel: 'عجلتان بارتفاع بيت تسحقان كل ما أمامهما، ومدفعان. واحدة فقط في الميدان',
  eng: 'يُصلح مبنى أو جسرًا، أو يشغّل محطة نفط، أو يستولي على مبنى ضعيف، ويُستهلك فيها. ومن العربة الخفيفة يُصلح المركبات بلا حد', oil: 'تدرّ الموارد لمن يشغّلها بمهندس، ويمكن بناء ثكنة ومضادات حولها', sapper: 'يفجّر الجسور من مربع الضفة، ومعه رشاش قصير', mcu: 'انشرها على أرض منبسطة لتصير قاعدة متقدمة تبني حولها', hauler: 'بلا سلاح، تحمل 6 فرق، أو عربة خفيفة و3 فرق',
  expand: 'تنتج مركبة قيادة تؤسس قاعدة جديدة', fob: 'مقر إضافي: تبني حوله، ولا تُهزم ما دام قائمًا', caru: 'رشاش يطلق على الطيران تلقائيًا، ومقعد لفرقة أو مهندس', cars: 'رشاش ضد المشاة، ومقعد لفرقة أو مهندس',
  airship: 'قلعة طائرة مدرعة، تحلق عاليًا فلا تصلها إلا الصواريخ والمدافع المضادة للطيران، وتلقي قنابل تقليدية ثقيلة', cargo: 'تنزل المظليين ثم تغادر',
  power: 'تفتح بقية المباني. إنتاجها ينخفض كلما تضررت، وعند العجز تتوقف الدفاعات ويبطؤ البناء والإنتاج',
  rifle: 'فعّالة ضد المشاة وتحتل نقاط الإمداد، ولا تصيب الطيران', at: 'ضد الدبابات والمركبات والمباني، ولا يصيب الطيران', aa: 'صواريخ محمولة ضد الطائرات والمروحيات فقط', miner: 'تجمع المعادن وتعيدها إلى المصهر وحدها',
  smelter: 'يحوّل المعادن إلى موارد، ومعه عربة مجانية', house: 'يدخله المشاة ويطلقون النار منه', scout: 'سريعة وترى بعيدًا',
  tank: 'عماد الهجوم البري', lynx: 'سريعة، وتطلق ستار دخان يحميها حين تتضرر', sniper: 'مدى بعيد، وضررها أعلى 50% وهي ثابتة', guided: 'صواريخ تصيب الدروع من بعيد، وتصيب الطيران أيضًا',
  react: 'صفائح تمتص خمس ضربات ثم تتجدد', quad: 'تحصد المشاة، وتصيب الطيران أيضًا', siege: 'مدفع ضخم يهدم المباني والبيوت، بطيئة وشديدة التحمّل', lab: 'يُظهر أقوى الدبابات', repair: 'تُصلح المركبات والمباني القريبة', arty: 'قصف بعيد المدى، ضعيف عن قرب', heli: 'تطير فوق كل التضاريس، وتصيب الدروع والمروحيات',
  hq: 'خسارته تعني الهزيمة', depot: 'دخل إضافي و10 وحدات للسعة', barracks: 'تدرّب المشاة', factory: 'ينتج المركبات، ويفتح عربات التعدين الإضافية ومضادي الدروع',
  tower: 'ضد القوات البرية، ويصيب الجو بضرر أقل', sam: 'مدى بعيد ضد الطائرات والمروحيات فقط', airfield: 'تتسع لـ4 طائرات وتزودها بالذخيرة',
  fighter: 'تعترض طائرات الخصم قرب قاعدتها وحدها', bomber: 'قنابل تقليدية تدمر المباني، ثم تعود للتزود', radar: 'رؤية واسعة، ويُظهر دبابات جديدة والمدفعية', helipad: 'ينتج المروحيات',
};

// المعادن: v قيمة الوحدة، a مخزون المربع، g ما يتجدد في الثانية
const ORE = {
  gold: { name: 'ذهب', v: 1, a: 700, g: .5, col: '#f2c23e' },
  gem: { name: 'جواهر', v: 2, a: 520, g: .2, col: '#e0508f' },
  dia: { name: 'ألماس', v: 3, a: 420, g: .1, col: '#c4f3ff' },
};
const SIZES = { s: 'صغيرة', m: 'متوسطة', l: 'كبيرة' };
// الترقية: النجمة تُمنح حين تبلغ قيمة ما دُمّر هذه المضاعفات من ثمن الوحدة
const RANK = { need: [1.5, 4, 8], dmg: [1, 1.25, 1.55, 2], hp: [1, 1.15, 1.3, 1.5], cd: [1, 1, 1.12, 1.3], range: [1, 1, 1.05, 1.1], name: ['', 'مدرّبة', 'خبيرة', 'نخبة'] };
// الإنزال المظلي: للأمريكيين، يتطلب رادارًا وقاعدة جوية. كل رادار أو قاعدة إضافية يقصّر الانتظار
const DROP = { base: 240, radar: 35, field: 45, min: 90, team: ['rifle', 'rifle', 'at', 'rifle', 'aa', 'rifle'], fall: 3.2 };
const BRIDGE = { plant: 3, fuse: 4, mend: 6, dmg: 900 }; // ثواني الزرع والفتيل والإصلاح
// الاستيلاء: ثواني التشغيل والاستيلاء، وحد القوة. حول محطة النفط تُبنى هذه المباني فقط
const TAKE = { oil: 4, time: 12, under: .5, near: ['barracks', 'tower', 'sam'] };
const HNAME = ['بيت', 'عمارة سكنية', 'متجر', 'حظيرة', 'طاحونة'];
// العلوم الخاصة: الصقيع والجليد والقبة والحفر، وعاصفة القطب، والصناديق
const SCI = { chill: { inf: .12, light: .085, heavy: .065, bld: .05, hull: .06 }, ice: 3.5, thaw: 5, brittle: 1.6, melt: 75, lane: 13, dome: 3.6, domeOff: 10, fake: 26, fakeCd: 34, push: { inf: 11, light: 6, heavy: 3, air: 10, ship: 1, hull: 3, deep: 0 } };
// البحر: بعد الميناء عن المباني، وتعويض طائرات الحاملة ووقودها بلا سطح، ومدة انكشاف الغواصة وطفوها، وكسر الجليد
const NAVY = { reach: 16, build: 13, fuel: 14, field: 45, show: 2.6, up: 5.5, crack: 5, body: 150 };
const MODES = { quick: 'سريعة', long: 'طويلة' };
const STORM = { base: 210, radar: 25, lab: 40, min: 100, t: 14, r: 6.5 };
const CRATE = { every: 70, max: 3 };
const techOf = d => d.tech ? [].concat(d.tech) : [];
const INCOME = { oil: 6, fob: 4, hq: 8, depot: 4, point: 4 };
const CAP = { base: 20, depot: 10, max: 60 };
// في «صعب» و«خبير» يلعب الخصم بقواعد اللاعب نفسها: الموارد والأسعار والدخل وزمن الإنتاج، والصعوبة في السلوك. وفي الأسهل دخله أقل (eco):
// think سرعة القرار، first أول هجوم، gap الفاصل بين الهجمات، stay مدة بقاء الموجة،
// wave حجم أول موجة، max أكبر موجة، army سقف الجيش، reach إلى أي حد يحتل النقاط القريبة منك
const LEVELS = {
  easy: { name: 'سهل', think: 3.4, first: 480, gap: 190, stay: 60, wave: 4, max: 8, army: 12, reach: .6, ships: 0, navy: 3, eco: .7, lim: 2, legend: 1e9 },
  normal: { name: 'متوسط', think: 2.4, first: 390, gap: 200, stay: 55, wave: 5, max: 12, army: 18, reach: .85, ships: 1, navy: 5, eco: .82, lim: 2, legend: 1000 },
  hard: { name: 'صعب', think: 1.7, first: 300, gap: 180, stay: 60, wave: 6, max: 16, army: 24, reach: 1, ships: 1, navy: 8, eco: 1, lim: 2, legend: 760 },
  expert: { name: 'خبير', think: .8, first: 160, gap: 65, stay: 200, wave: 9, max: 28, army: 60, reach: 9, ships: 2, navy: 12, eco: 1, lim: 3, legend: 560 },
};

const ART = {}; // رسوم محسّنة، يملؤها art/art.js

// ---------- رياضيات متطابقة على كل المتصفحات ----------
// Math.sin وأخواتها تختلف في الخانة الأخيرة من متصفح إلى آخر، وفرق صغير يكفي ليرى كل لاعب معركة مختلفة. الجمع والضرب والجذر متطابقة دائمًا.
const hyp = (a, b) => Math.sqrt(a * a + b * b);
function sinD(x) {
  x -= Math.round(x / 6.283185307179586) * 6.283185307179586; if (x > 1.5707963267948966) x = 3.141592653589793 - x; else if (x < -1.5707963267948966) x = -3.141592653589793 - x;
  const q = x * x; return x * (1 - q / 6 * (1 - q / 20 * (1 - q / 42 * (1 - q / 72 * (1 - q / 110 * (1 - q / 156 * (1 - q / 210)))))));
}
const cosD = x => sinD(x + 1.5707963267948966);
function atanD(y, x) {
  const X = Math.abs(x), Y = Math.abs(y); if (!X && !Y) return 0; let z = X > Y ? Y / X : X / Y, b = 0; if (z > .41421356) { z = (z - 1) / (z + 1); b = .7853981633974483; }
  const q = z * z; let a = b + z * (1 - q * (1 / 3 - q * (1 / 5 - q * (1 / 7 - q * (1 / 9 - q * (1 / 11 - q * (1 / 13 - q * (1 / 15 - q / 17))))))));
  if (Y >= X) a = 1.5707963267948966 - a; if (x < 0) a = 3.141592653589793 - a; return y < 0 ? -a : a;
}
const powD = (a, b) => Math.round(a ** b * 1e6) / 1e6;

if (typeof module !== 'undefined') Object.assign(globalThis, { hyp, sinD, cosD, atanD, powD, TILE, T, PASS, DMG, UNITS, BLDS, FACTIONS, BNAMES, DESC, INCOME, CAP, LEVELS, ORE, SIZES, RANK, POWER, WORK, bname, DROP, BRIDGE, TAKE, HNAME, SCI, STORM, CRATE, NAVY, MODES, techOf });
