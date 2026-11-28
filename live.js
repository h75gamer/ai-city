// =====================================================================
//  live.js — وضع «المدينة الحية»
//  الموقع يقرأ حالة المدينة من state.json في GitHub (اللي تحدّثه
//  GitHub Actions كل ربع ساعة)، ويرسل أوامر المؤسس كـ GitHub Issues.
// =====================================================================
window.AC = window.AC || {};

AC.LIVE_CONFIG = {
  repo: 'h75gamer/ai-city',   // يُكتشف تلقائياً لو الموقع على github.io
  branch: 'main',
  pollMs: 90000,
  prefsKey: 'aicity_prefs'
};

AC.live = {
  enabled: false,
  repo: null,

  detectRepo() {
    const h = location.hostname;
    if (h.endsWith('.github.io')) {
      const owner = h.split('.')[0];
      const first = location.pathname.split('/').filter(Boolean)[0];
      return owner + '/' + (first || owner + '.github.io');
    }
    return AC.LIVE_CONFIG.repo;
  },

  async fetchJson(url, headers) {
    const res = await fetch(url, { headers: headers || {}, cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  },

  // يجرب أكثر من مصدر عشان يجيب أحدث نسخة
  async fetchState() {
    this.repo = this.repo || this.detectRepo();
    const b = AC.LIVE_CONFIG.branch;
    const api = () => this.fetchJson(`https://api.github.com/repos/${this.repo}/contents/state.json?ref=${b}`, { Accept: 'application/vnd.github.raw+json' });
    const raw = () => this.fetchJson(`https://raw.githubusercontent.com/${this.repo}/${b}/state.json?t=${Date.now()}`);
    const local = () => this.fetchJson('state.json?t=' + Date.now());
    const order = location.hostname.endsWith('.github.io') ? [api, raw, local] : [local, api, raw];
    for (const f of order) {
      try {
        const s = await f();
        if (s && Array.isArray(s.residents)) return s;
      } catch (e) { /* جرّب اللي بعده */ }
    }
    return null;
  },

  prefs() {
    try { return JSON.parse(localStorage.getItem(AC.LIVE_CONFIG.prefsKey) || '{}'); } catch (e) { return {}; }
  },

  savePrefs(state) {
    try { localStorage.setItem(AC.LIVE_CONFIG.prefsKey, JSON.stringify({ theme: state.settings.theme })); } catch (e) { /* تجاهل */ }
    return true;
  },

  prepare(s) {
    s.residents.forEach(r => { if (!r.look) r.look = AC.makeLook(r); r.path = []; });
    s.scheduled = s.scheduled || [];
    s.events = s.events || [];
    s.stats = s.stats || { crimesToday: 0, crimesTotal: 0 };
    s.settings = Object.assign({ theme: 'dark' }, s.settings || {}, this.prefs(), { speed: 1, aiEnabled: true });
    return s;
  },

  // تحديث الحالة مع إبقاء السكان في أماكنهم ثم يمشون لأماكنهم الجديدة
  apply(state, remote) {
    const pos = {};
    state.residents.forEach(r => { pos[r.id] = [r.x, r.y, r.lane]; });
    this.prepare(remote);
    remote.residents.forEach(r => {
      const p = pos[r.id];
      if (!p) return;
      const tx = r.x, ty = r.y;
      r.x = p[0]; r.y = p[1]; r.lane = p[2];
      const place = AC.PLACES[r.loc];
      AC.route(r, tx, ty, place ? place.walkY : 218);
    });
    Object.keys(state).forEach(k => delete state[k]);
    Object.assign(state, remote);
  },

  // أمر من المؤسس → صفحة GitHub Issue جاهزة، تضغط Submit وبس
  command(obj, title) {
    const body = 'أمر للمدينة — اضغط «Submit new issue» بدون تعديل:\n\n' + JSON.stringify(obj);
    const url = `https://github.com/${this.repo}/issues/new?title=${encodeURIComponent('AI City: ' + title)}&body=${encodeURIComponent(body)}`;
    window.open(url, '_blank', 'noopener');
    AC.ui.toast('انفتحت صفحة GitHub — اضغط Submit new issue، والأمر يتنفذ خلال دقيقة أو دقيقتين');
  },

  progress(state) {
    const total = (state.tickMinutes || 15) * 60000;
    return Math.max(0, Math.min(1, (Date.now() - (state.lastRun || Date.now())) / total));
  }
};
