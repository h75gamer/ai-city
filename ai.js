// =====================================================================
//  ai.js — الربط الاختياري مع Gemini (عن طريق السيرفر)
//  المحاكاة تشتغل بالكامل بدونه. لما يكون المفتاح موجود في السيرفر:
//   - يكتب حوارات قصيرة بعد الأحداث المهمة
//   - يكتب أفكار أعمق للساكن لما تفتح ملفه وتضغط «فكّر بعمق»
// =====================================================================
window.AC = window.AC || {};

AC.AI = {
  available: false,
  model: '',
  queue: [],
  busy: false,
  lastAt: 0,
  gapMs: 8000,
  lastError: '',

  async init() {
    try {
      const res = await fetch('api/status', { cache: 'no-store' });
      const data = await res.json();
      this.available = Boolean(data.ai);
      this.model = data.model || '';
    } catch (e) {
      this.available = false;
    }
    if (AC.ui) AC.ui.renderAIStatus();
    setInterval(() => this.process(), 1500);
  },

  active() {
    return this.available && AC.state && AC.state.settings.aiEnabled;
  },

  async request(prompt) {
    try {
      const res = await fetch('api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.lastError = data.error === 'no_key' ? 'ما فيه مفتاح في السيرفر' : (data.error === 'daily' ? 'وصلت الحد اليومي' : (data.detail || data.error || 'خطأ'));
        if (data.error === 'no_key') this.available = false;
        if (AC.ui) AC.ui.renderAIStatus();
        return null;
      }
      this.lastError = '';
      return (data.text || '').trim();
    } catch (e) {
      this.lastError = 'تعذر الاتصال بالسيرفر';
      return null;
    }
  },

  describe(r) {
    const traits = r.traits.map(t => AC.TRAITS[t]).join('، ') || 'عادي';
    const work = r.business ? 'صاحب مشروع ' + r.business.name : (r.job ? AC.JOBS[r.job].name : 'بدون عمل');
    return `${r.name} (${r.gender === 'm' ? 'رجل' : 'امرأة'}، ${r.age} سنة، طبقة ${AC.CLASSES[r.cls].label}، ${work}، معه ${Math.round(r.money)} ريال، سماته: ${traits}، مزاجه ${r.mood}/100)`;
  },

  onMajor(state, entry, a, b) {
    if (!this.active() || !entry || !a) return;
    if (this.queue.length >= 3 || Math.random() > 0.6) return;
    this.queue.push({ kind: 'dialog', entry, a: a.id, b: b ? b.id : null });
  },

  async process() {
    if (!this.active() || this.busy || !this.queue.length) return;
    if (Date.now() - this.lastAt < this.gapMs) return;
    const job = this.queue.shift();
    const st = AC.state;
    const a = AC.byId(st, job.a), b = job.b ? AC.byId(st, job.b) : null;
    if (!a) return;
    this.busy = true;
    this.lastAt = Date.now();
    let prompt;
    if (b) {
      prompt = `حدث في المدينة: ${job.entry.text}\nالشخصية الأولى: ${this.describe(a)}\nالشخصية الثانية: ${this.describe(b)}\nاكتب حواراً قصيراً جداً من سطرين أو ثلاثة بين الشخصيتين بعد هذا الحدث مباشرة. كل سطر يبدأ باسم المتكلم ثم نقطتين. الحوار يعكس شخصياتهم وعلاقتهم. بدون أي عنف أو تفاصيل مؤذية.`;
    } else {
      prompt = `حدث في المدينة: ${job.entry.text}\nالشخصية: ${this.describe(a)}\nاكتب ما يقوله ${a.name} لنفسه بعد هذا الحدث في سطر أو سطرين، يبدأ بـ "${a.name}:"`;
    }
    const text = await this.request(prompt);
    this.busy = false;
    if (text) {
      AC.feed(st, 'ai', text.replace(/\n{2,}/g, '\n').slice(0, 400), b ? [a.id, b.id] : [a.id], { ai: true });
    }
  },

  async deepThought(r) {
    if (!this.active()) return null;
    const st = AC.state;
    const rels = Object.entries(r.rel)
      .map(([id, rel]) => ({ o: AC.byId(st, +id), rel }))
      .filter(x => x.o)
      .sort((x, y) => Math.abs(y.rel.aff) - Math.abs(x.rel.aff))
      .slice(0, 5)
      .map(x => `${x.o.name} (${AC.relLabel(x.rel).text})`).join('، ') || 'ما عنده علاقات قوية';
    const hist = r.history.slice(0, 6).map(h => h.text).join(' / ') || 'لا شيء بعد';
    const debts = AC.totalDebt(r) > 0 ? `عليه ديون ${Math.round(AC.totalDebt(r))} ريال.` : '';
    const prompt = `الساكن: ${this.describe(r)}\nيسوي الآن: ${AC.actionLabel(r)}\nعلاقاته: ${rels}\nآخر أحداثه: ${hist}\n${debts}\nاكتب أفكاره الداخلية الآن بصيغة المتكلم في جملتين أو ثلاث، تكشف دوافعه الحقيقية وخطته القادمة حسب شخصيته.`;
    this.busy = true;
    this.lastAt = Date.now();
    const text = await this.request(prompt);
    this.busy = false;
    if (text) r.aiThought = text.slice(0, 500);
    return text;
  }
};
