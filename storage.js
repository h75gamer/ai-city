// =====================================================================
//  storage.js — الحفظ التلقائي في المتصفح + إنشاء مدينة جديدة
// =====================================================================
window.AC = window.AC || {};

AC.SAVE_KEY = 'aicity_save_v1';

AC.newState = function () {
  const state = {
    version: 1,
    T: 0,
    nextId: 1,
    nextFeedId: 1,
    residents: [],
    feed: [],
    events: [],
    scheduled: [],
    stats: { crimesToday: 0, crimesTotal: 0 },
    settings: { speed: 1, theme: 'dark', aiEnabled: true }
  };
  AC.STARTER_RESIDENTS.concat(AC.NPC_RESIDENTS || []).forEach(s => {
    const r = AC.createResident(state, s);
    state.residents.push(r);
  });
  AC.STARTER_RELATIONS.forEach(([a, b, aff, trust]) => {
    const ra = state.residents.find(r => r.name === a);
    const rb = state.residents.find(r => r.name === b);
    if (!ra || !rb) return;
    Object.assign(AC.rel(ra, rb), { aff, trust, friend: aff >= 30 });
    Object.assign(AC.rel(rb, ra), { aff, trust, friend: aff >= 30 });
  });
  state.feed.push({ id: state.nextFeedId++, T: 0, type: 'city', text: 'تأسست مدينة AI City! السكان بدأوا حياتهم، وكل واحد يقرر مصيره بنفسه.', actors: [] });
  return state;
};

AC.save = function (state) {
  try {
    const copy = Object.assign({}, state, {
      residents: state.residents.map(r => {
        const c = Object.assign({}, r);
        delete c.bubble;
        return c;
      })
    });
    localStorage.setItem(AC.SAVE_KEY, JSON.stringify(copy));
    return true;
  } catch (e) {
    console.warn('تعذر الحفظ', e);
    return false;
  }
};

AC.load = function () {
  try {
    const raw = localStorage.getItem(AC.SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || s.version !== 1 || !Array.isArray(s.residents)) return null;
    s.residents.forEach(r => {
      if (!r.look) r.look = AC.makeLook(r);
      if (!r.path) r.path = [];
    });
    s.scheduled = s.scheduled || [];
    s.events = s.events || [];
    s.stats = s.stats || { crimesToday: 0, crimesTotal: 0 };
    s.settings = Object.assign({ speed: 1, theme: 'dark', aiEnabled: true }, s.settings || {});
    return s;
  } catch (e) {
    console.warn('ملف الحفظ تالف، بنبدأ مدينة جديدة', e);
    return null;
  }
};

AC.clearSave = function () {
  try { localStorage.removeItem(AC.SAVE_KEY); } catch (e) { /* تجاهل */ }
};
