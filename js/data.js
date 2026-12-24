// بيانات اللعبة: الوحدات والمباني والفصائل. عدّل الأرقام هنا لتغيير التوازن.
const TILE = 32;
const T = { GROUND: 0, ROAD: 1, WATER: 2, ROCK: 3, TREE: 4, BRIDGE: 5, BLOCK: 6 };
const PASS = [1, 1, 0, 0, 0, 1, 0];

// معامل ضرر كل سلاح ضد كل نوع درع
const DMG = {
  bullet: { inf: 1, light: .55, heavy: .15, air: .5, bld: .15 },
  shell: { inf: .6, light: 1, heavy: 1, air: 0, bld: .9 },
  rocket: { inf: .3, light: 1.1, heavy: 1.3, air: 1.2, bld: .9 },
  blast: { inf: 1.2, light: .8, heavy: .5, air: 0, bld: 1.5 },
  tower: { inf: 1, light: 1, heavy: .9, air: 1, bld: .4 },
};

// range و sight بالمربعات، speed بالبكسل في الثانية، time بالثواني
const UNITS = {
  rifle: { cat: 'inf', arm: 'inf', cost: 100, time: 5, hp: 110, speed: 48, range: 5, dmg: 10, cd: .6, w: 'bullet', sight: 7, r: 11, need: 'barracks' },
  at: { cat: 'inf', arm: 'inf', cost: 180, time: 8, hp: 85, speed: 43, range: 6, dmg: 40, cd: 2, w: 'rocket', sight: 7, r: 11, need: 'barracks' },
  scout: { cat: 'veh', arm: 'light', cost: 280, time: 8, hp: 200, speed: 108, range: 5.5, dmg: 10, cd: .3, w: 'bullet', sight: 10, r: 13, need: 'factory' },
  tank: { cat: 'veh', arm: 'heavy', cost: 600, time: 14, hp: 480, speed: 62, range: 6, dmg: 50, cd: 1.7, w: 'shell', sight: 7, r: 16, need: 'factory' },
  repair: { cat: 'veh', arm: 'light', cost: 420, time: 12, hp: 240, speed: 66, range: 3, dmg: 0, cd: 1, heal: 22, sight: 6, r: 14, need: 'factory' },
  arty: { cat: 'veh', arm: 'light', cost: 750, time: 16, hp: 200, speed: 48, range: 11, min: 3, dmg: 80, cd: 4.6, w: 'blast', splash: 1.5, sight: 6, r: 16, need: 'factory', tech: 'radar' },
  heli: { cat: 'air', arm: 'air', cost: 950, time: 20, hp: 270, speed: 122, range: 6, dmg: 36, cd: 1.1, w: 'rocket', sight: 9, r: 17, need: 'helipad' },
};

const BLDS = {
  hq: { w: 3, h: 3, cost: 0, time: 1, hp: 4500, sight: 9 },
  depot: { w: 2, h: 2, cost: 500, time: 12, hp: 800, sight: 5 },
  barracks: { w: 2, h: 2, cost: 400, time: 10, hp: 900, sight: 6 },
  factory: { w: 3, h: 2, cost: 900, time: 18, hp: 1400, sight: 6, tech: 'barracks' },
  tower: { w: 1, h: 1, cost: 450, time: 10, hp: 700, sight: 8, tech: 'barracks', range: 7, dmg: 28, cd: .9, w8: 'tower' },
  radar: { w: 2, h: 2, cost: 600, time: 14, hp: 700, sight: 15, tech: 'factory' },
  helipad: { w: 2, h: 2, cost: 1000, time: 18, hp: 900, sight: 6, tech: 'radar' },
};

const FACTIONS = {
  us: {
    name: 'الأمريكيون', short: 'أمريكي', trait: 'أسرع حركة وأبعد مدى',
    speed: 1.1, range: 1.08, hp: 1, infCost: 1,
    colors: ['#2f7cc4', '#2fa8a0', '#7a78d6', '#5aa0e0'],
    units: { rifle: 'فرقة رماة', at: 'فريق مضاد للدروع', scout: 'عربة استطلاع', tank: 'دبابة مناورة', repair: 'عربة صيانة', arty: 'مدفع ذاتي الحركة', heli: 'مروحية هجومية' },
  },
  su: {
    name: 'السوفييت', short: 'سوفيتي', trait: 'دروع أثقل ومشاة أرخص',
    speed: .95, range: 1, hp: 1.15, infCost: .8,
    colors: ['#cf3f31', '#dd8a2c', '#a83a6b', '#b5563a'],
    units: { rifle: 'فرقة مجندين', at: 'فريق قاذفات', scout: 'سيارة مدرعة', tank: 'دبابة ثقيلة', repair: 'عربة ورشة', arty: 'راجمة صواريخ', heli: 'مروحية مدرعة' },
  },
};

const BNAMES = { hq: 'مقر القيادة', depot: 'مستودع إمداد', barracks: 'ثكنة', factory: 'مصنع مركبات', tower: 'برج دفاع', radar: 'محطة رصد', helipad: 'مهبط مروحيات' };

const DESC = {
  rifle: 'فعّالة ضد المشاة وتحتل نقاط الإمداد', at: 'ضد الدروع والمروحيات', scout: 'سريعة وترى بعيدًا',
  tank: 'عماد الهجوم البري', repair: 'تُصلح المركبات والمباني القريبة', arty: 'تقصف من بعيد وتضعف عن قرب', heli: 'تطير فوق كل التضاريس',
  hq: 'خسارته تعني الهزيمة', depot: 'دخل إضافي و10 وحدات للسعة', barracks: 'تدرّب المشاة', factory: 'ينتج المركبات',
  tower: 'يصيب الأرض والجو', radar: 'رؤية واسعة وتفتح المدفعية والمهبط', helipad: 'ينتج المروحيات',
};

const INCOME = { hq: 8, depot: 4, point: 4 };
const CAP = { base: 20, depot: 10, max: 60 };
const LEVELS = {
  easy: { name: 'سهل', think: 2.6, income: .7, first: 330, wave: 5 },
  normal: { name: 'متوسط', think: 1.5, income: 1, first: 230, wave: 7 },
  hard: { name: 'صعب', think: .8, income: 1.35, first: 150, wave: 9 },
};

if (typeof module !== 'undefined') Object.assign(globalThis, { TILE, T, PASS, DMG, UNITS, BLDS, FACTIONS, BNAMES, DESC, INCOME, CAP, LEVELS });
