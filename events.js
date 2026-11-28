// =====================================================================
//  events.js — الأحداث العامة اللي يطلقها المؤسس على المدينة
// =====================================================================
window.AC = window.AC || {};

AC.CITY_EVENTS = {
  crisis: {
    name: 'أزمة اقتصادية', icon: 'ti-chart-arrows-vertical', days: 3,
    desc: 'الرواتب تنخفض، المشاريع تتضرر، وبعض الناس يفقدون وظائفهم.',
    start: 'ضربت المدينة أزمة اقتصادية! الأسواق هادية والكل قلقان على رزقه.',
    end: 'انتهت الأزمة الاقتصادية وبدأت الأسواق تتنفس.'
  },
  outage: {
    name: 'انقطاع كهرباء', icon: 'ti-bolt-off', days: 1,
    desc: 'المصنع يتوقف، الليل مظلم تماماً، وبعض النفوس تستغل الظلام.',
    start: 'انقطعت الكهرباء عن المدينة كلها! الشوارع ظلام والمصنع وقف.',
    end: 'رجعت الكهرباء للمدينة.'
  },
  festival: {
    name: 'مهرجان', icon: 'ti-confetti', days: 1,
    desc: 'الساحة تمتلئ، المزاج يرتفع، والتجارة تنشط.',
    start: 'انطلق مهرجان المدينة في الساحة! أضواء وبسطات وزحمة.',
    end: 'انتهى المهرجان والساحة رجعت هادية.'
  },
  prices: {
    name: 'ارتفاع أسعار', icon: 'ti-trending-up', days: 3,
    desc: 'الأكل والمعيشة يغلون، والفقير يتعب أكثر.',
    start: 'الأسعار ارتفعت فجأة! الأكل والإيجارات صارت نار.',
    end: 'الأسعار رجعت لطبيعتها تقريباً.'
  },
  crackdown: {
    name: 'حملة أمنية', icon: 'ti-shield-check', days: 2,
    desc: 'دوريات في كل مكان، والجريمة صارت مخاطرة كبيرة.',
    start: 'بدأت حملة أمنية واسعة! الدوريات منتشرة في كل الأحياء.',
    end: 'انتهت الحملة الأمنية.'
  },
  grant: {
    name: 'منحة حكومية', icon: 'ti-gift', days: 0,
    desc: 'دعم مالي فوري للفقراء ومتوسطي الدخل.',
    start: 'صرفت الحكومة منحة للسكان! الفقير أخذ ٥٠٠ والمتوسط ٢٥٠.',
    end: ''
  }
};

// الفترة الحالية المعروضة (آخر دورة تمت)
AC.curT = function (state) { return Math.max(0, state.T - 1); };

AC.isActive = function (state, id) {
  return state.events.some(e => e.id === id);
};

// معاملات الاقتصاد والسلوك حسب الأحداث الشغالة
AC.mods = function (state) {
  const m = { pay: 1, biz: 1, food: 1, living: 1, crime: 0, catch: 0, social: 0, trade: 0, jobLoss: 0, hire: 1 };
  if (AC.isActive(state, 'crisis')) { m.pay *= 0.6; m.biz *= 0.5; m.crime += 0.15; m.jobLoss += 0.08; m.hire *= 0.4; m.trade -= 0.15; }
  if (AC.isActive(state, 'prices')) { m.food *= 1.8; m.living *= 1.4; m.crime += 0.08; }
  if (AC.isActive(state, 'festival')) { m.social += 0.5; m.trade += 0.3; m.biz *= 1.4; }
  if (AC.isActive(state, 'crackdown')) { m.catch += 0.3; m.crime -= 0.35; }
  if (AC.isActive(state, 'outage')) { m.crime += 0.12; }
  return m;
};

AC.triggerCityEvent = function (state, id) {
  const def = AC.CITY_EVENTS[id];
  if (!def) return;
  const U = AC.util;
  if (id === 'grant') {
    state.residents.forEach(r => {
      if (r.cls === 'poor') { r.money += 500; r.mood = U.clamp(r.mood + 15, 0, 100); }
      else if (r.cls === 'middle') { r.money += 250; r.mood = U.clamp(r.mood + 8, 0, 100); }
      AC.addHistory(r, state, 'استلم من المنحة الحكومية');
    });
    AC.feed(state, 'city', def.start, []);
    return;
  }
  const existing = state.events.find(e => e.id === id);
  if (existing) {
    existing.until = state.T + def.days * 4;
    AC.feed(state, 'city', 'تمدد حدث «' + def.name + '» لأيام إضافية.', []);
    return;
  }
  state.events.push({ id, until: state.T + def.days * 4 });
  AC.feed(state, 'city', def.start, []);
  state.residents.forEach(r => {
    if (id === 'crisis' || id === 'prices') r.mood = U.clamp(r.mood - 10, 0, 100);
    if (id === 'outage') r.mood = U.clamp(r.mood - 6, 0, 100);
    if (id === 'festival') r.mood = U.clamp(r.mood + 15, 0, 100);
  });
};

AC.expireEvents = function (state) {
  state.events = state.events.filter(e => {
    if (state.T >= e.until) {
      const def = AC.CITY_EVENTS[e.id];
      if (def && def.end) AC.feed(state, 'city', def.end, []);
      return false;
    }
    return true;
  });
};
