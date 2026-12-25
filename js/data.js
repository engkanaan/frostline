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
};

// range و sight بالمربعات، speed بالبكسل في الثانية، time بالثواني
const UNITS = {
  rifle: { cat: 'inf', arm: 'inf', cost: 100, time: 5, hp: 110, speed: 48, range: 5, dmg: 10, cd: .6, w: 'bullet', sight: 7, r: 11, need: 'barracks' },
  at: { cat: 'inf', arm: 'inf', cost: 200, time: 8, hp: 85, speed: 43, range: 6, dmg: 40, cd: 2, w: 'rocket', sight: 7, r: 11, need: 'barracks' },
  aa: { cat: 'inf', arm: 'inf', cost: 200, time: 8, hp: 85, speed: 43, range: 8, dmg: 45, cd: 2.2, w: 'sam', sight: 8, r: 11, need: 'barracks' },
  miner: { cat: 'veh', arm: 'light', cost: 350, time: 11, hp: 380, speed: 64, range: 0, dmg: 0, cd: 1, mine: 26, cap: 160, sight: 5, r: 16, need: 'smelter' },
  // المهندس: ثمنه ثابت في الجيشين (flat)، يُصلح بيده، وداخل العربة الخفيفة أو البيت يُصلح ما حوله
  eng: { cat: 'inf', arm: 'inf', cost: 400, flat: 1, time: 9, hp: 70, speed: 50, range: 1.4, dmg: 0, cd: 1, heal: 14, sight: 6, r: 10, need: 'barracks' },
  // خبير المتفجرات: يفجّر الجسور
  sapper: { cat: 'inf', arm: 'inf', cost: 250, time: 9, hp: 95, speed: 52, range: 4, dmg: 8, cd: .45, w: 'bullet', sight: 7, r: 11, need: 'barracks' },
  // مركبة القيادة: تُنشر على أرض منبسطة فتصير قاعدة متقدمة
  mcu: { cat: 'veh', arm: 'heavy', cost: 2000, time: 30, hp: 800, speed: 40, range: 0, dmg: 0, cd: 1, deploy: 'fob', sight: 7, r: 19, need: 'expand' },
  // مروحية النقل: بلا سلاح. المشاة مكان واحد والعربة الخفيفة 3
  hauler: { cat: 'air', arm: 'air', cost: 700, time: 14, hp: 430, speed: 118, turn: .09, range: 0, dmg: 0, cd: 1, haul: 1, seat: 6, sight: 8, r: 22, need: 'helipad' },
  // العربة الخفيفة: مقعد واحد (seat) لفرقة مشاة أو مهندس
  caru: { cat: 'veh', size: 3, fac: 'us', arm: 'light', cost: 320, time: 8, hp: 180, speed: 100, range: 7.5, dmg: 13, cd: .28, w: 'aagun', seat: 1, sight: 8, r: 13, need: 'factory' },
  cars: { cat: 'veh', size: 3, fac: 'su', arm: 'light', cost: 320, time: 8, hp: 180, speed: 100, range: 5.6, dmg: 9, cd: .22, w: 'bullet', seat: 1, sight: 8, r: 13, need: 'factory' },
  scout: { cat: 'veh', size: 3, arm: 'light', cost: 280, time: 8, hp: 200, speed: 108, range: 5.5, dmg: 10, cd: .3, w: 'bullet', sight: 10, r: 13, need: 'factory' },
  tank: { cat: 'veh', tab: 'tnk', arm: 'heavy', cost: 600, time: 14, hp: 480, speed: 62, range: 6, dmg: 50, cd: 1.7, w: 'shell', sight: 7, r: 16, need: 'factory' },
  // دبابات خاصة بكل جيش: fac الجيش، tech المبنى الذي يفتحها
  lynx: { cat: 'veh', tab: 'tnk', fac: 'us', arm: 'light', cost: 440, time: 10, hp: 290, speed: 90, range: 5.8, dmg: 21, cd: 1.1, w: 'shell', smoke: 1, sight: 8, r: 14, need: 'factory', tech: 'radar' },
  sniper: { cat: 'veh', tab: 'tnk', fac: 'us', arm: 'heavy', cost: 850, time: 18, hp: 520, speed: 58, range: 9, dmg: 112, cd: 3, w: 'shell', aim: 1, sight: 9, r: 16, need: 'factory', tech: 'lab' },
  guided: { cat: 'veh', tab: 'tnk', fac: 'us', arm: 'heavy', cost: 800, time: 17, hp: 510, speed: 66, range: 8, dmg: 72, cd: 2.3, w: 'seeker', sight: 8, r: 16, need: 'factory', tech: 'lab' },
  react: { cat: 'veh', tab: 'tnk', fac: 'su', arm: 'heavy', cost: 780, time: 16, hp: 600, speed: 56, range: 6, dmg: 50, cd: 1.7, w: 'shell', plates: 5, sight: 7, r: 17, need: 'factory', tech: 'radar' },
  quad: { cat: 'veh', tab: 'tnk', fac: 'su', arm: 'heavy', cost: 620, time: 13, hp: 440, speed: 60, range: 5.8, dmg: 14, cd: .24, w: 'flak', sight: 8, r: 16, need: 'factory', tech: 'radar' },
  siege: { cat: 'veh', tab: 'tnk', fac: 'su', arm: 'heavy', cost: 1050, time: 21, hp: 880, speed: 42, range: 5.5, dmg: 105, cd: 3, w: 'siege', splash: 1.1, sight: 6, r: 19, need: 'factory', tech: 'lab' },
  repair: { cat: 'veh', arm: 'light', cost: 420, time: 12, hp: 240, speed: 66, range: 3, dmg: 0, cd: 1, heal: 22, sight: 6, r: 14, need: 'factory' },
  arty: { cat: 'veh', arm: 'light', cost: 750, time: 16, hp: 200, speed: 48, range: 11, min: 3, dmg: 80, cd: 4.6, w: 'blast', splash: 1.5, sight: 6, r: 16, need: 'factory', tech: 'radar' },
  heli: { cat: 'air', arm: 'air', cost: 950, time: 20, hp: 320, speed: 122, range: 6, dmg: 36, cd: 1.1, w: 'seeker', sight: 9, r: 17, need: 'helipad' },
  // طائرات: تنطلق من القاعدة الجوية وتعود للتزود، ammo عدد الطلقات
  fighter: { cat: 'air', plane: 1, guard: 1, arm: 'air', cost: 900, time: 18, hp: 260, speed: 235, range: 6.5, dmg: 44, cd: .7, w: 'aam', ammo: 6, sight: 9, r: 17, need: 'airfield' },
  bomber: { cat: 'air', plane: 1, arm: 'air', cost: 1200, time: 22, hp: 400, speed: 185, range: 1, dmg: 125, cd: .17, w: 'blast', splash: 1.7, ammo: 4, sight: 8, r: 20, need: 'airfield' },
  airship: { cat: 'air', fac: 'su', arm: 'ship', cost: 1700, time: 34, hp: 2500, speed: 42, turn: .022, range: 1.3, dmg: 130, cd: 1.7, w: 'blast', bomb: 1, splash: 1.7, sight: 9, r: 40, need: 'airfield', tech: 'lab' },
  cargo: { cat: 'air', fac: 'us', cargo: 1, arm: 'air', cost: 1000, time: 1, hp: 430, speed: 180, range: 0, dmg: 0, cd: 1, sight: 7, r: 26, need: 'none' }, // طائرة الإنزال، لا تُشترى
};

// sup طاقة ينتجها المبنى، use طاقة يستهلكها. عند العجز: المضادات الجوية تتوقف، والأبراج نصف سرعة، والبناء والإنتاج أبطأ
const BLDS = {
  hq: { w: 3, h: 3, sup: 40, cost: 0, time: 1, hp: 4500, sight: 9 },
  power: { w: 2, h: 2, sup: 100, cost: 350, time: 9, hp: 750, sight: 5 },
  depot: { w: 2, h: 2, cost: 500, time: 12, hp: 800, sight: 5 },
  barracks: { w: 2, h: 2, use: 10, cost: 400, time: 10, hp: 900, sight: 6 },
  smelter: { w: 3, h: 2, use: 20, cost: 800, time: 15, hp: 1100, sight: 6 },
  factory: { w: 3, h: 2, use: 25, cost: 900, time: 18, hp: 1400, sight: 6, tech: 'barracks' },
  tower: { w: 1, h: 1, use: 15, cost: 450, time: 10, hp: 700, sight: 8, tech: 'barracks', range: 7, dmg: 28, cd: .9, w8: 'tower' },
  sam: { w: 1, h: 1, use: 25, cost: 550, time: 11, hp: 650, sight: 9, tech: 'barracks', range: 10, dmg: 46, cd: 1.5, w8: 'sam' },
  radar: { w: 2, h: 2, use: 30, cost: 600, time: 14, hp: 700, sight: 15, tech: 'factory' },
  helipad: { w: 2, h: 2, use: 25, cost: 1000, time: 18, hp: 900, sight: 6, tech: 'radar' },
  airfield: { w: 3, h: 2, use: 30, cost: 1100, time: 20, hp: 1000, sight: 7, tech: 'radar' },
  lab: { w: 2, h: 2, use: 40, cost: 1200, time: 20, hp: 800, sight: 6, tech: 'radar' },
  expand: { w: 3, h: 2, use: 20, cost: 900, time: 16, hp: 1000, sight: 6, tech: 'factory' },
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
    units: { rifle: 'فرقة رماة', at: 'فريق مضاد للدروع', aa: 'فريق دفاع جوي', eng: 'مهندس', sapper: 'خبير متفجرات', mcu: 'قافلة قيادة', hauler: 'مروحية نقل', caru: 'عربة إسناد خفيفة', cargo: 'طائرة إنزال', miner: 'عربة تعدين', scout: 'عربة استطلاع', tank: 'دبابة مناورة', lynx: 'دبابة خفيفة', sniper: 'دبابة قنص', guided: 'دبابة صواريخ موجهة', repair: 'عربة صيانة', arty: 'مدفع ذاتي الحركة', heli: 'مروحية هجومية', fighter: 'مقاتلة اعتراض', bomber: 'قاذفة سريعة' },
  },
  su: {
    name: 'السوفييت', short: 'سوفييتي', trait: 'دبابات أثقل وأبطأ وأغلى، وجندي أضعف وأرخص',
    speed: .95, range: 1, hp: 1.15, infCost: .8, vehCost: 1.05, tnkCost: 1.15, tnkSpeed: .84, tnkHp: 1.36, infHp: .85, infDmg: .85, dig: false,
    bn: { power: 'محطة حرارية' },
    colors: ['#cf3f31', '#dd8a2c', '#a83a6b', '#8c5a3c'],
    units: { rifle: 'فرقة مجندين', at: 'فريق قاذفات', aa: 'فريق صواريخ جوية', eng: 'مهندس', sapper: 'خبير تفجير', mcu: 'مجنزرة قيادة', hauler: 'مروحية شحن', cars: 'ناقلة خفيفة', airship: 'منطاد القصف', miner: 'قلّابة مناجم', scout: 'سيارة مدرعة', tank: 'دبابة ثقيلة', react: 'دبابة درع تفاعلي', quad: 'دبابة مدافع رشاشة', siege: 'دبابة حصار', repair: 'عربة ورشة', arty: 'راجمة صواريخ', heli: 'مروحية مدرعة', fighter: 'مقاتلة جبهة', bomber: 'قاذفة ثقيلة' },
  },
};

const POWER = { build: .4, make: .5, tower: .5 }; // السرعة عند عجز الطاقة
const BNAMES = { power: 'محطة طاقة', hq: 'مقر القيادة', depot: 'مستودع إمداد', barracks: 'ثكنة', smelter: 'مصهر معادن', house: 'بيت', oil: 'محطة نفط', factory: 'مصنع مركبات', tower: 'برج دفاع', sam: 'بطارية دفاع جوي', airfield: 'قاعدة جوية', expand: 'ورشة توسّع', fob: 'قاعدة متقدمة', radar: 'محطة رادار', lab: 'مركز أبحاث', helipad: 'مهبط مروحيات' };

const bname = (k, fac) => (fac && FACTIONS[fac].bn[k]) || BNAMES[k];
const DESC = {
  eng: 'يُصلح مبنى أو جسرًا، أو يشغّل محطة نفط، أو يستولي على مبنى ضعيف، ويُستهلك فيها. ومن العربة الخفيفة يُصلح المركبات بلا حد', oil: 'تدرّ الموارد لمن يشغّلها بمهندس، ويمكن بناء ثكنة ومضادات حولها', sapper: 'يفجّر الجسور من مربع الضفة، ومعه رشاش قصير', mcu: 'انشرها على أرض منبسطة لتصير قاعدة متقدمة تبني حولها', hauler: 'بلا سلاح، تحمل 6 فرق، أو عربة خفيفة و3 فرق',
  expand: 'تنتج مركبة قيادة تؤسس قاعدة جديدة', fob: 'مقر إضافي: تبني حوله، ولا تُهزم ما دام قائمًا', caru: 'رشاش يطلق على الطيران تلقائيًا، ومقعد لفرقة أو مهندس', cars: 'رشاش ضد المشاة، ومقعد لفرقة أو مهندس',
  airship: 'قلعة طائرة مدرعة، تحلق عاليًا فلا تصلها إلا الصواريخ والمدافع المضادة للطيران، وتلقي قنابل تقليدية ثقيلة', cargo: 'تنزل المظليين ثم تغادر',
  power: 'تغذي المباني، ومن دونها تتوقف المضادات ويبطؤ البناء',
  rifle: 'فعّالة ضد المشاة وتحتل نقاط الإمداد، ولا تصيب الطيران', at: 'ضد الدبابات والمركبات والمباني، ولا يصيب الطيران', aa: 'صواريخ محمولة ضد الطائرات والمروحيات فقط', miner: 'تجمع المعادن وتعيدها إلى المصهر وحدها',
  smelter: 'يحوّل المعادن إلى موارد، ومعه عربة مجانية', house: 'يدخله المشاة ويطلقون النار منه', scout: 'سريعة وترى بعيدًا',
  tank: 'عماد الهجوم البري', lynx: 'سريعة، وتطلق ستار دخان يحميها حين تتضرر', sniper: 'مدى بعيد، وضررها أعلى 50% وهي ثابتة', guided: 'صواريخ تصيب الدروع من بعيد، والدبابة الأمريكية الوحيدة التي تصيب الطيران',
  react: 'صفائح تمتص خمس ضربات ثم تتجدد', quad: 'تحصد المشاة، والدبابة السوفيتية الوحيدة التي تصيب الطيران', siege: 'مدفع ضخم يهدم المباني والبيوت، بطيئة وشديدة التحمّل', lab: 'يُظهر أقوى الدبابات', repair: 'تُصلح المركبات والمباني القريبة', arty: 'قصف بعيد المدى، ضعيف عن قرب', heli: 'تطير فوق كل التضاريس، وتصيب الدروع والمروحيات',
  hq: 'خسارته تعني الهزيمة', depot: 'دخل إضافي و10 وحدات للسعة', barracks: 'تدرّب المشاة', factory: 'ينتج المركبات',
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
const INCOME = { oil: 6, fob: 4, hq: 8, depot: 4, point: 4 };
const CAP = { base: 20, depot: 10, max: 60 };
// الخصم يلعب بقواعد اللاعب نفسها: موارد البداية والأسعار والدخل وزمن الإنتاج. الصعوبة في السلوك فقط:
// think سرعة القرار، first أول هجوم، gap الفاصل بين الهجمات، stay مدة بقاء الموجة،
// wave حجم أول موجة، max أكبر موجة، army سقف الجيش، reach إلى أي حد يحتل النقاط القريبة منك
const LEVELS = {
  easy: { name: 'سهل', think: 3.2, first: 420, gap: 170, stay: 70, wave: 4, max: 10, army: 14, reach: .7, ships: 1 },
  normal: { name: 'متوسط', think: 1.7, first: 300, gap: 180, stay: 60, wave: 6, max: 16, army: 24, reach: 1, ships: 1 },
  hard: { name: 'صعب', think: .8, first: 160, gap: 65, stay: 200, wave: 9, max: 28, army: 60, reach: 9, ships: 2 },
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

if (typeof module !== 'undefined') Object.assign(globalThis, { hyp, sinD, cosD, atanD, powD, TILE, T, PASS, DMG, UNITS, BLDS, FACTIONS, BNAMES, DESC, INCOME, CAP, LEVELS, ORE, SIZES, RANK, POWER, bname, DROP, BRIDGE, TAKE, HNAME });
