/* بيانات اللعبة: المدافع، الخرائط، القدرات، الترقيات، والمعادلات */
(function (BB) {
  'use strict';
  BB.W = 400;

  /* المدافع. rate/dmg مضاعفات، streams عدد السبطانات، pierce عدد الكرات الإضافية التي تخترقها الطلقة،
     magnet مضاعف مدى جذب العملات، coin مضاعف قيمة العملة، shield دروع لكل مرحلة،
     dur مضاعف مدة القدرات، drop مضاعف فرصة سقوط القدرات */
  BB.SKINS = [
    {id: 'classic', name: 'الكلاسيكي', price: 0, desc: 'مدفع متوازن، نقطة البداية لكل بطل.',
     body: ['#ffb35c', '#e8550f'], wheel: '#8d95d6', barrel: 'std', bullet: '#fff3c4'},
    {id: 'falcon', name: 'الصقر', price: 300, desc: 'سبطانة طويلة تطلق أسرع بنسبة 25%.', rate: 1.25,
     body: ['#7cc4ff', '#1f6fe0'], wheel: '#cfe6ff', barrel: 'long', bullet: '#bfe4ff'},
    {id: 'hammer', name: 'المطرقة', price: 650, desc: 'طلقات ثقيلة: ضرر أعلى 45% وإطلاق أبطأ 10%.', dmg: 1.45, rate: 0.9,
     body: ['#ff7a7a', '#b3122a'], wheel: '#ffb3b3', barrel: 'heavy', bullet: '#ffd0c4'},
    {id: 'magnet', name: 'المغناطيس', price: 1000, desc: 'يجذب العملات من مسافة ثلاثة أضعاف، وكل عملة تساوي 50% أكثر.', magnet: 3, coin: 1.5,
     body: ['#e9edf5', '#8a93a8'], wheel: '#ff5d73', barrel: 'magnet', bullet: '#ffd9df'},
    {id: 'twin', name: 'التوأم', price: 1500, desc: 'سبطانتان تطلقان معاً دائماً، بضرر 70% لكل طلقة.', streams: 2, dmg: 0.7,
     body: ['#7ef0b4', '#119a5c'], wheel: '#c9ffe3', barrel: 'twin', bullet: '#d4ffe8'},
    {id: 'guardian', name: 'الحارس', price: 2300, desc: 'درع يصدّ ضربة واحدة في كل مرحلة.', shield: 1,
     body: ['#cba6ff', '#6a2fd6'], wheel: '#e6d6ff', barrel: 'dome', bullet: '#eadcff'},
    {id: 'storm', name: 'العاصفة', price: 3400, desc: 'الطلقة تخترق كرتين، والقدرات تدوم 30% أطول.', pierce: 1, dur: 1.3,
     body: ['#6ff3ff', '#0b8ea8'], wheel: '#ffe066', barrel: 'coil', bullet: '#fff6a8'},
    {id: 'dragon', name: 'التنين', price: 5000, desc: 'طلقات نارية بضرر أعلى 30%، وضعف فرصة سقوط القدرات.', dmg: 1.3, drop: 2,
     body: ['#ffd36b', '#c0391b'], wheel: '#ffe9a8', barrel: 'dragon', bullet: '#ffb04a'}
  ];

  const MINOR = [0, 2, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10],
        HIJAZ = [0, 1, 4, 5, 7, 8, 10], PENTA = [0, 2, 4, 7, 9];

  /* الخرائط: shape شكل الكرات، pal ألوانها [فاتح، أساسي، داكن]، coin مكافأة العملات، music مقطوعتها المولدة */
  BB.MAPS = [
    {id: 'night', name: 'سماء الليل', price: 0, coin: 1, shape: 'ball', desc: 'كرات ملونة لامعة تحت النجوم والهلال.',
     pal: [['#ff9aa8', '#ff4d6d', '#9e1430'], ['#ffd88a', '#ffab1f', '#9c5a00'], ['#9cf5c8', '#22c97a', '#0b6a3e'],
           ['#a8d4ff', '#3b8cff', '#173f99'], ['#d7b8ff', '#9b5cff', '#4a1f9e'], ['#a5f3fc', '#14c4dc', '#0a6371']],
     music: {bpm: 100, root: 57, scale: MINOR, prog: [0, 5, 3, 4], bass: 'triangle', lead: 'triangle', arp: 2, drums: 1, pad: true, seed: 11}},
    {id: 'desert', name: 'الصحراء', price: 0, coin: 1, shape: 'rock', desc: 'صخور خشنة تتدحرج عند الغروب بين الكثبان.',
     pal: [['#e9c9a0', '#b9875a', '#6b4429'], ['#e8b08f', '#b4613f', '#5f2b18'], ['#d9cbb4', '#9c8b72', '#4f4434'],
           ['#f0c98a', '#c98f3c', '#6e4a14'], ['#cfa89a', '#8f5f52', '#4a2d26']],
     music: {bpm: 96, root: 50, scale: HIJAZ, prog: [0, 0, 6, 1], bass: 'triangle', lead: 'sawtooth', arp: 4, drums: 3, pad: false, seed: 23}},
    {id: 'neon', name: 'مدينة النيون', price: 900, coin: 1.1, shape: 'poly', desc: 'أشكال هندسية غير منتظمة تدور وتتوهج. عملات أكثر 10%.',
     pal: [['#ffb3f0', '#ff2fd0', '#7a0a63'], ['#b3fbff', '#00e5ff', '#006a78'], ['#e6ffb3', '#b6ff2e', '#4f7a00'],
           ['#fff3b3', '#ffd400', '#7a6500'], ['#d6c2ff', '#8a5bff', '#3a1f8a']],
     music: {bpm: 118, root: 45, scale: MINOR, prog: [0, 5, 2, 6], bass: 'sawtooth', lead: 'square', arp: 1, drums: 2, pad: true, seed: 37}},
    {id: 'cave', name: 'كهف الكريستال', price: 1800, coin: 1.2, shape: 'gem', desc: 'أحجار كريمة متعددة الأوجه في كهف مضيء. عملات أكثر 20%.',
     pal: [['#e7c6ff', '#a24dff', '#4b1580'], ['#b8ffe1', '#1ed79a', '#0a6547'], ['#bfe0ff', '#3f8cff', '#173e8c'],
           ['#ffc2cc', '#ff3d63', '#85102a'], ['#fff0b8', '#ffc21f', '#8a6200']],
     music: {bpm: 84, root: 52, scale: DORIAN, prog: [0, 3, 0, 4], bass: 'sine', lead: 'sine', arp: 1, drums: 0, pad: true, seed: 41, hi: 24}},
    {id: 'sea', name: 'أعماق البحر', price: 3000, coin: 1.3, shape: 'blob', desc: 'قناديل هلامية تتمايل بين الأعشاب والفقاعات. عملات أكثر 30%.',
     pal: [['#ffc2e6', '#ff6fb8', '#8a1f5c'], ['#b8fff4', '#2fd9c4', '#0b6b60'], ['#d9c9ff', '#9c7bff', '#4a2f9e'],
           ['#c9ecff', '#4fb8ff', '#16578a'], ['#fff1c2', '#ffbf47', '#8a5a00']],
     music: {bpm: 76, root: 53, scale: PENTA, prog: [0, 3, 4, 2], bass: 'sine', lead: 'triangle', arp: 2, drums: 0, pad: true, seed: 53, hi: 12}}
  ];

  /* القدرات المتساقطة: المدة بالثواني */
  BB.POWERS = {
    double: {name: 'مدفع ثنائي', dur: 10, color: '#3ddc97', w: 5},
    triple: {name: 'مدفع ثلاثي', dur: 8, color: '#4aa8ff', w: 3},
    rapid:  {name: 'إطلاق فائق', dur: 8, color: '#ffc83d', w: 4},
    freeze: {name: 'تجميد', dur: 5, color: '#9be7ff', w: 3},
    power:  {name: 'قوة مضاعفة', dur: 8, color: '#ff5d73', w: 3},
    shield: {name: 'درع', dur: 12, color: '#b57bff', w: 2}
  };
  BB.POWER_KEYS = Object.keys(BB.POWERS);

  /* ===== منحنى الصعوبة والاقتصاد (مضبوط بمحاكاة 80 مرحلة: tools/sim) =====
     الصلابة الكلية للمرحلة تنمو 12% لكل مرحلة، والدخل 9%، وقوة الضرر 12% لكل ترقية بتكلفة تنمو 12%.
     النتيجة: مدة المرحلة لِلاعب يطوّر باستمرار ترتفع بانتظام (≈10ث ← 33ث عند المرحلة 60)،
     مع موجة داخل كل فصل من 5 مراحل، والزعيم قمتها. */
  BB.G = 1.12;
  BB.WAVE = [0.9, 0.97, 1.04, 1.11, 1.35];
  BB.levelTotal = L => 45 * Math.pow(BB.G, L - 1) * BB.WAVE[(L - 1) % 5];
  BB.levelIncome = L => 40 * Math.pow(1.09, L - 1) * (BB.isBoss(L) ? 1.6 : 1);
  BB.levelShape = L => ({
    count: Math.min(8, 3 + Math.floor((L - 1) / 4)),
    maxT: Math.min(4, 2 + Math.floor((L - 1) / 6)),
    speed: 55 + 32 * (1 - Math.exp(-(L - 1) / 25)),          // سرعة الكرات الأفقية
    gap: 4.2 - 1.8 * (1 - Math.exp(-(L - 1) / 20))             // الفاصل بين ظهور الكرات
  });

  BB.RATE_MAX = 16;
  BB.fireRate = l => Math.min(28, 8 * Math.pow(1.09, l - 1));
  BB.dmgOf = l => Math.pow(BB.G, l - 1);
  BB.durMul = l => 1 + 0.15 * (l - 1);
  BB.UPGRADES = [
    {id: 'rate', name: 'سرعة الإطلاق', base: 60, g: 1.42, max: BB.RATE_MAX, val: l => (+BB.fireRate(l).toFixed(1)) + ' طلقة/ث'},
    {id: 'dmg', name: 'قوة الطلقة', base: 100, g: BB.G, max: 999, val: l => Math.round(BB.dmgOf(l) * 100) + '%'},
    {id: 'dur', name: 'مدة القدرات', base: 300, g: 1.7, max: 8, val: l => '+' + Math.round((BB.durMul(l) - 1) * 100) + '%'}
  ];
  BB.upCost = (u, l) => Math.round(u.base * Math.pow(u.g, l - 1));
  BB.reviveCost = L => Math.max(30, Math.round(BB.levelIncome(L) * 0.6 / 5) * 5);

  /* المكافأة اليومية: 7 أيام متتالية، وتتناسب مع أفضل مرحلة وصلها اللاعب */
  BB.DAILY = [0.6, 0.8, 1, 1.3, 1.6, 2, 3];
  BB.dailyReward = (day, best) => Math.max(20, Math.round(BB.levelIncome(Math.max(1, best)) * BB.DAILY[day] / 5) * 5);

  /* المهام: كل مهمة مراحل متتالية، والمكافأة تتضاعف تقريباً مع كل مرحلة */
  BB.MISSIONS = [
    {id: 'kill', name: 'محطم الأحجار', unit: 'كرة محطمة', stat: 'destroyed', tiers: [50, 250, 1000, 4000, 15000, 50000]},
    {id: 'level', name: 'المغامر', unit: 'أفضل مرحلة', stat: 'best', tiers: [5, 10, 20, 30, 45, 60, 80, 100]},
    {id: 'boss', name: 'قاهر الزعماء', unit: 'زعيم مهزوم', stat: 'bosses', tiers: [1, 3, 8, 15, 25, 40]},
    {id: 'power', name: 'جامع القدرات', unit: 'قدرة ملتقطة', stat: 'powers', tiers: [5, 25, 80, 250, 700]},
    {id: 'combo', name: 'سيد السلاسل', unit: 'أطول سلسلة ضربات', stat: 'maxCombo', tiers: [40, 100, 200, 400, 800]},
    {id: 'rich', name: 'الكنز', unit: 'عملة مكتسبة', stat: 'earned', tiers: [500, 3000, 15000, 60000, 250000]},
    {id: 'skins', name: 'جامع المدافع', unit: 'مدفع مملوك', stat: 'skins', tiers: [2, 4, 6, 8]},
    {id: 'maps', name: 'المستكشف', unit: 'خريطة مملوكة', stat: 'maps', tiers: [3, 4, 5]},
    {id: 'days', name: 'الوفاء', unit: 'يوم لعب', stat: 'days', tiers: [3, 7, 14, 30, 60]}
  ];
  BB.missionReward = i => Math.round(80 * Math.pow(2.1, i) / 10) * 10;

  BB.skin = id => BB.SKINS.find(s => s.id === id) || BB.SKINS[0];
  BB.map = id => BB.MAPS.find(m => m.id === id) || BB.MAPS[0];
  BB.isBoss = L => L % 5 === 0;
  BB.fmt = n => { n = Math.ceil(n); return n >= 1e7 ? Math.round(n / 1e6) + 'M' : n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 10000 ? Math.round(n / 1000) + 'K' : n >= 1000 ? (n / 1000).toFixed(1) + 'K' : String(n); };
  BB.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  BB.rnd = (a, b) => a + Math.random() * (b - a);
})(window.BB = window.BB || {});
