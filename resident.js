// =====================================================================
//  resident.js — الساكن: إنشاؤه، شكله، علاقاته، ذاكرته، أفكاره
// =====================================================================
window.AC = window.AC || {};

AC.util = {
  rand: (a, b) => a + Math.random() * (b - a),
  randInt: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
  pick: arr => arr[Math.floor(Math.random() * arr.length)],
  clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
  chance: p => Math.random() < p,
  money: v => Math.round(v).toLocaleString('en-US'),
  seeded(seed) {
    let s = (seed * 9301 + 49297) % 233280 || 1;
    return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  }
};

// ---------------------------------------------------------------------
//  الشكل (ملابس وألوان) — يُولَّد مرة وحدة ويُحفظ
// ---------------------------------------------------------------------
AC.makeLook = function (r) {
  const rnd = AC.util.seeded(r.id * 131 + r.name.length * 17 + 7);
  const pick = arr => arr[Math.floor(rnd() * arr.length)];
  const skins = ['#f1c9a5', '#e8b896', '#d9a57c', '#c99572', '#b98563', '#e0ae8a', '#c08a62'];
  const hairs = ['#151515', '#2b1b10', '#3b2316', '#1a1a1a', '#4a2a1a', '#6b2e1a', '#2a1a10'];
  const shirts = ['#d83a3a', '#2f7fd8', '#2fa860', '#e0a030', '#7f77dd', '#d4537e', '#5dcaa5', '#e8e8e8', '#a0522d', '#4a4a52'];
  const pants = ['#2c4f8a', '#2b2b3a', '#3a3a5a', '#4a3a2a', '#141a2e', '#5a5a5a'];
  const L = { s: pick(skins), h: pick(hairs), t: pick(shirts), p: pick(pants) };
  const old = r.age >= 60;
  if (old) L.h = '#d8d8d8';
  if (r.gender === 'm') {
    const roll = rnd();
    if (r.cls === 'rich') {
      if (roll < 0.5) { L.head = 'short'; L.torso = 'suit'; L.t = pick(['#1f2a44', '#2a2a30', '#3a2a4a']); L.p = '#141a2e'; L.acc2 = pick(['#c0392b', '#2f7fd8', '#d4a017']); L.acc = 'case'; L.accC = '#6b3e1e'; }
      else { L.head = 'ghutra'; L.robe = '#f4f2ec'; }
    } else if (r.cls === 'middle') {
      if (roll < 0.4) { L.head = 'ghutra'; L.robe = '#f2f0ea'; }
      else if (roll < 0.7) { L.head = 'cap'; L.cap = pick(['#2f7fd8', '#1a1a1a', '#c0392b', '#2fa860']); }
      else { L.head = 'short'; }
    } else {
      if (roll < 0.3) { L.head = 'ghutra'; L.robe = '#e2ddd0'; L.gc = pick(['#c0392b', '#f4f2ec']); }
      else if (roll < 0.55) { L.head = 'helmet'; L.torso = 'vest'; L.t = '#f07a20'; }
      else if (roll < 0.8) { L.head = 'cap'; L.cap = pick(['#4a4a52', '#2b2b3a', '#a0522d']); L.t = pick(['#4a4a52', '#6b6b6b', '#a0522d']); }
      else { L.head = 'short'; L.t = pick(['#4a4a52', '#6b6b6b']); }
    }
    if (old) { L.head = 'ghutra'; L.robe = '#e8e4da'; L.gc = '#f4f2ec'; L.acc = 'cane'; L.accC = '#7a5232'; }
  } else {
    if (rnd() < 0.55) {
      L.head = 'hijab';
      L.robe = pick(['#1c1c22', '#1c1c22', '#2c2440', '#2a2f44', '#5a3a6a']);
      if (r.cls === 'rich' || rnd() < 0.3) { L.acc = 'bag'; L.accC = pick(['#d4537e', '#d4a017', '#2fa860', '#c0392b']); }
    } else {
      L.head = 'long'; L.f = 1;
      if (rnd() < 0.3) { L.acc = 'bag'; L.accC = pick(['#2fa860', '#d4537e', '#e0a030']); }
    }
    if (old) { L.head = 'hijab'; L.robe = '#2a2a30'; L.acc = 'cane'; L.accC = '#7a5232'; }
  }
  return L;
};

// ---------------------------------------------------------------------
//  إنشاء ساكن جديد
// ---------------------------------------------------------------------
AC.createResident = function (state, opts) {
  const U = AC.util;
  const cls = opts.cls || 'middle';
  const range = AC.CLASSES[cls].money;
  const id = state.nextId++;
  const r = {
    id,
    name: opts.name,
    gender: opts.gender || 'm',
    age: opts.age || U.randInt(20, 60),
    cls,
    money: opts.money != null ? opts.money : Math.round(U.rand(range[0], range[1])),
    traits: (opts.traits || []).slice(0, 3),
    energy: U.randInt(60, 95),
    food: U.randInt(50, 90),
    social: U.randInt(40, 80),
    mood: U.randInt(45, 75),
    job: opts.job || null,
    business: null,
    home: AC.HOME_BY_CLASS[cls],
    loc: AC.HOME_BY_CLASS[cls],
    rel: {},
    debts: {},
    memory: [],
    history: [],
    status: 'free',
    statusUntil: 0,
    action: 'idle',
    target: null,
    thought: 'وصلت المدينة للتو... خلني أشوف وش الوضع هنا.',
    aiThought: null,
    stats: { crimes: 0, caught: 0, deals: 0 },
    tier: opts.tier || null,
    bio: opts.bio || null,
    npc: Boolean(opts.npc),
    bornT: state.T,
    x: 0, y: 0, path: [], face: 1
  };
  if (opts.business) {
    r.business = { name: opts.business, value: U.randInt(9000, 16000), income: 0 };
    r.business.income = Math.round(r.business.value * 0.035);
  }
  const spot = U.pick(AC.PLACES[r.home].spots);
  r.x = spot[0] + U.randInt(-2, 2);
  r.y = spot[1];
  r.look = AC.makeLook(r);
  return r;
};

// ---------------------------------------------------------------------
//  العلاقات
// ---------------------------------------------------------------------
AC.rel = function (a, b) {
  if (!a.rel[b.id]) a.rel[b.id] = { aff: 0, trust: 30, fear: 0, ally: false, friend: false };
  return a.rel[b.id];
};

AC.relLabel = function (rel) {
  if (rel.ally) return { text: 'حليف', cls: 'ally' };
  if (rel.aff >= 60) return { text: 'صديق مقرّب', cls: 'good' };
  if (rel.aff >= 30) return { text: 'صديق', cls: 'good' };
  if (rel.aff <= -60) return { text: 'عدو', cls: 'bad' };
  if (rel.aff <= -25) return { text: 'خصم', cls: 'bad' };
  if (rel.fear >= 40) return { text: 'يخاف منه', cls: 'warn' };
  return { text: 'معرفة', cls: 'neutral' };
};

AC.adjustRel = function (a, b, d) {
  const r = AC.rel(a, b);
  const U = AC.util;
  if (d.aff) r.aff = U.clamp(r.aff + d.aff, -100, 100);
  if (d.trust) r.trust = U.clamp(r.trust + d.trust, 0, 100);
  if (d.fear) r.fear = U.clamp(r.fear + d.fear, 0, 100);
  return r;
};

// ---------------------------------------------------------------------
//  الذاكرة والسجل الشخصي
// ---------------------------------------------------------------------
AC.remember = function (r, state, type, otherId, valence, extra) {
  r.memory.unshift({ T: state.T, type, o: otherId, v: valence, x: extra || null });
  if (r.memory.length > 40) r.memory.length = 40;
};

AC.addHistory = function (r, state, text) {
  r.history.unshift({ T: state.T, text });
  if (r.history.length > 60) r.history.length = 60;
};

AC.has = (r, t) => r.traits.includes(t);

AC.totalDebt = function (r) {
  return Object.values(r.debts).reduce((s, d) => s + d.amount, 0);
};

// ---------------------------------------------------------------------
//  الأفكار المحلية (بدون Gemini)
// ---------------------------------------------------------------------
AC.THOUGHTS = {
  sleep: ['تعبت من اليوم... أحتاج أنام وأصحى رايق.', 'بكرة يوم جديد، خلني أرتاح.', 'عيوني ما عادت تشوف من التعب.'],
  work: ['الشغل ما يخلص، بس لازم أكمّل عشان الراتب.', 'كل ريال يفرق معي هالأيام.', 'لو أشتغل زيادة يمكن أرتاح بعدين.'],
  seekJob: ['لازم ألقى شغل بأي طريقة قبل ما تخلص فلوسي.', 'يمكن المصنع يبون ناس... أو السوق.', 'الجيب فاضي والإيجار ما يرحم.'],
  runBusiness: ['مشروعي هو مستقبلي، لازم أتابعه بنفسي.', 'لو ضبطت الحسابات هالأسبوع بيكبر المشروع.', 'المنافسة قوية... لازم أكون أذكى منهم.'],
  eat: ['بطني يصرخ، خلني آكل شي قبل كل شي.', 'وجبة حلوة تعدّل المزاج.'],
  socialize: ['أبي أشوف ناس وأسولف شوي.', 'الوحدة تذبح... خلني أطلع للمقهى.', 'يمكن ألقى أحد أتعرف عليه اليوم.'],
  relax: ['الحديقة هادية، أحتاج أصفّي ذهني.', 'شوية هدوء وبرجع أحسن.'],
  trade: ['فيه صفقة ممكن تطلع منها فلوس حلوة.', 'الفرص ما تجي مرتين، لازم أتحرك.'],
  startBusiness: ['جمعت فلوس كفاية... حان وقت مشروعي الخاص.', 'ما أبي أشتغل عند أحد طول عمري.'],
  lend: ['{t} محتاج، وأنا أقدر أساعد.', 'الدنيا دوّارة، اليوم له وبكرة لي.'],
  askLoan: ['ما بقى عندي شي... يمكن {t} يسلفني.', 'محرج أطلب، بس ما عندي خيار.'],
  repay: ['الدين همّ بالليل وذل بالنهار، خلني أسدد.', 'لازم أرجع فلوس {t} قبل ما تخرب العلاقة.'],
  steal: ['{t} عنده فلوس أكثر من حاجته... محد بيدري.', 'الجوع ما يرحم، والفرصة قدامي.', 'مرة وحدة بس... وبعدها أتوب.'],
  scam: ['{t} يثق فيني كثير... وهذي نقطة ضعفه.', 'كلمتين حلوة وتطلع الفلوس من جيبه.'],
  blackmail: ['أعرف سر {t}... والسر له ثمن.', 'لو انتشر اللي سواه {t}، انتهى.'],
  kidnap: ['وصلت لنهاية الطريق... {t} غني وعائلته بتدفع.', 'خطة مجنونة، بس ما بقى عندي شي أخسره.'],
  confront: ['{t} لازم يدفع ثمن اللي سواه فيني.', 'ما راح أسكت عن {t} بعد اليوم.'],
  ally: ['أنا و{t} لو اتحدنا ما أحد بيوقف قدامنا.', '{t} شخص أثق فيه، نحتاج نكون فريق.'],
  idle: ['أتمشى شوي وأشوف المدينة.', 'وش أسوي اليوم؟'],
  jailed: ['الحرية غالية... ليتني ما سويتها.', 'كل يوم هنا يعلّمني شي.'],
  held: ['وين أنا؟ لازم أطلع من هنا...', 'أتمنى عائلتي تلقاني بسرعة.']
};

AC.makeThought = function (r, action, target) {
  const list = AC.THOUGHTS[action] || AC.THOUGHTS.idle;
  let t = AC.util.pick(list).replace(/\{t\}/g, target ? target.name : 'أحد');
  if (r.money < 100 && action !== 'steal' && action !== 'seekJob' && AC.util.chance(0.4)) t = 'فلوسي قربت تخلص... ' + t;
  if (r.mood < 25 && AC.util.chance(0.4)) t = 'مزاجي في الأرض. ' + t;
  return t;
};
