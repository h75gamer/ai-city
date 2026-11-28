// =====================================================================
//  sim.js — يشغّل المدينة على خوادم GitHub (GitHub Actions) كل ربع ساعة
//  حتى لو الموقع مقفول، السكان يكملون حياتهم والأحداث تنحفظ في state.json
//  مفتاح Gemini يُقرأ من GitHub Secrets باسم GEMINI_API_KEY (ما يظهر لأحد)
// =====================================================================
global.window = global;
const fs = require('fs');
const path = require('path');
const vm = require('vm');

['data.js', 'resident.js', 'events.js', 'engine.js', 'storage.js'].forEach(f => {
  vm.runInThisContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), { filename: f });
});

// ---------------------------------------------------------------------
//  ⚙️  الإعدادات
// ---------------------------------------------------------------------
const CONFIG = {
  tickMinutes: 5,            // كل فترة = 5 دقائق حقيقية → اليوم = 20 دقيقة
  maxCatchUp: 96,            // أقصى عدد فترات يعوّضها لو تأخر التشغيل
  feedKeep: 1000,            // عدد الأحداث في state.json (الأقدم ينتقل للأرشيف)
  archiveDir: 'archive',
  apiKey: process.env.GEMINI_API_KEY || '',
  model: process.env.GEMINI_MODEL || 'gemini-flash-lite-latest',
  fallbackModel: 'gemini-flash-latest',
  maxAiCalls: 2
};

const STATE_FILE = path.join(__dirname, 'state.json');
AC.FEED_CAP = 100000;

// ---------------------------------------------------------------------
//  تحميل الحالة
// ---------------------------------------------------------------------
function loadState() {
  if (!fs.existsSync(STATE_FILE)) return null;
  try {
    const s = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    s.residents.forEach(r => { if (!r.look) r.look = AC.makeLook(r); r.path = []; });
    s.scheduled = s.scheduled || [];
    s.events = s.events || [];
    s.stats = s.stats || { crimesToday: 0, crimesTotal: 0 };
    s.settings = Object.assign({ speed: 1, theme: 'dark', aiEnabled: true }, s.settings || {});
    return s;
  } catch (e) {
    console.error('state.json تالف، بتبدأ مدينة جديدة', e.message);
    return null;
  }
}

function snap(state) {
  state.residents.forEach(r => {
    if (r.path && r.path.length) { const l = r.path[r.path.length - 1]; r.x = l[0]; r.y = l[1]; }
    r.path = [];
    delete r.bubble;
  });
}

// ---------------------------------------------------------------------
//  Gemini (من GitHub Secrets)
// ---------------------------------------------------------------------
const aiQueue = [];
AC.AI = {
  onMajor(state, entry, a, b) {
    if (!CONFIG.apiKey || !a || aiQueue.length >= 3 || Math.random() > 0.7) return;
    aiQueue.push({ entry, a: a.id, b: b ? b.id : null });
  }
};

async function gemini(model, prompt) {
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent';
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': CONFIG.apiKey },
    signal: AbortSignal.timeout(25000),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: 'أنت راوي لعبة محاكاة مدينة اسمها AI City. تكتب بالعربية بلهجة سعودية خفيفة، بجمل قصيرة ودرامية، بدون أي وصف عنيف أو دموي أو مؤذٍ. أعد النص المطلوب فقط بدون مقدمات.' }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens: 900 }
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error((data.error && data.error.message) || ('HTTP ' + res.status)); e.status = res.status; throw e; }
  const parts = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
  const text = parts.filter(p => p.text && !p.thought).map(p => p.text).join('').trim();
  if (!text) throw new Error('رد فاضي');
  return text;
}

async function ask(prompt) {
  try {
    try { return await gemini(CONFIG.model, prompt); }
    catch (e) { if ([400, 404, 429, 500, 503].includes(e.status)) return await gemini(CONFIG.fallbackModel, prompt); throw e; }
  } catch (e) {
    console.error('[Gemini]', e.message);
    return null;
  }
}

function describe(r) {
  const traits = r.traits.map(t => AC.TRAITS[t]).join('، ') || 'عادي';
  const work = r.business ? 'صاحب مشروع ' + r.business.name : (r.job ? AC.JOBS[r.job].name : 'بدون عمل');
  return `${r.name} (${r.gender === 'm' ? 'رجل' : 'امرأة'}، ${r.age} سنة، طبقة ${AC.CLASSES[r.cls].label}، ${work}، معه ${Math.round(r.money)} ريال، سماته: ${traits}، مزاجه ${r.mood}/100)`;
}

async function runAI(state) {
  state.aiOn = Boolean(CONFIG.apiKey);
  if (!CONFIG.apiKey) return;
  let calls = 0;
  for (const job of aiQueue) {
    if (calls >= 2) break;
    const a = AC.byId(state, job.a), b = job.b ? AC.byId(state, job.b) : null;
    if (!a) continue;
    const prompt = b
      ? `حدث في المدينة: ${job.entry.text}\nالشخصية الأولى: ${describe(a)}\nالشخصية الثانية: ${describe(b)}\nاكتب حواراً قصيراً جداً من سطرين أو ثلاثة بين الشخصيتين بعد هذا الحدث مباشرة. كل سطر يبدأ باسم المتكلم ثم نقطتين. بدون أي عنف أو تفاصيل مؤذية.`
      : `حدث في المدينة: ${job.entry.text}\nالشخصية: ${describe(a)}\nاكتب ما يقوله ${a.name} لنفسه بعد هذا الحدث في سطر أو سطرين، يبدأ بـ "${a.name}:"`;
    calls++;
    const text = await ask(prompt);
    if (text) AC.feed(state, 'ai', text.replace(/\n{2,}/g, '\n').slice(0, 400), b ? [a.id, b.id] : [a.id], { ai: true });
  }
  // أفكار أعمق لبعض السكان
  const free = state.residents.filter(r => r.status === 'free' && !r.npc).sort(() => Math.random() - 0.5).slice(0, Math.max(0, CONFIG.maxAiCalls - calls));
  for (const r of free) {
    const rels = Object.entries(r.rel).map(([id, rel]) => ({ o: AC.byId(state, +id), rel })).filter(x => x.o)
      .sort((x, y) => Math.abs(y.rel.aff) - Math.abs(x.rel.aff)).slice(0, 5)
      .map(x => `${x.o.name} (${AC.relLabel(x.rel).text})`).join('، ') || 'ما عنده علاقات قوية';
    const hist = r.history.slice(0, 6).map(h => h.text).join(' / ') || 'لا شيء بعد';
    const text = await ask(`الساكن: ${describe(r)}\nيسوي الآن: ${AC.actionLabel(r)}\nعلاقاته: ${rels}\nآخر أحداثه: ${hist}\nاكتب أفكاره الداخلية الآن بصيغة المتكلم في جملتين أو ثلاث، تكشف دوافعه الحقيقية وخطته القادمة حسب شخصيته.`);
    if (text) r.aiThought = text.slice(0, 500);
  }
}

// ---------------------------------------------------------------------
//  أوامر المؤسس (تجي من GitHub Issues اللي يفتحها الموقع)
// ---------------------------------------------------------------------
function applyCommand(state, body) {
  const m = (body || '').match(/\{[\s\S]*\}/);
  if (!m) { console.log('ما فيه أمر صالح'); return state; }
  let cmd;
  try { cmd = JSON.parse(m[0]); } catch (e) { console.log('أمر غير مفهوم'); return state; }
  const U = AC.util;
  if (cmd.cmd === 'add') {
    let name = String(cmd.name || '').trim().slice(0, 20);
    if (!name) return state;
    if (state.residents.some(r => r.name === name)) name = name + ' ' + U.randInt(2, 99);
    const gender = cmd.gender === 'f' ? 'f' : 'm';
    const age = U.clamp(parseInt(cmd.age, 10) || 28, 18, 85);
    const cls = ['poor', 'middle', 'rich'].includes(cmd.cls) ? cmd.cls : 'middle';
    const traits = (Array.isArray(cmd.traits) ? cmd.traits : []).filter(t => AC.TRAITS[t]).slice(0, 3);
    const r = AC.createResident(state, { name, gender, age, cls, traits, npc: true });
    state.residents.push(r);
    AC.feed(state, 'city', `وصل ساكن جديد للمدينة: ${r.name} (${r.age} سنة، ${AC.CLASSES[r.cls].label}) وسكن في ${AC.PLACES[r.home].name}.`, [r.id]);
    AC.addHistory(r, state, 'وصل المدينة');
  } else if (cmd.cmd === 'event' && AC.CITY_EVENTS[cmd.id]) {
    AC.triggerCityEvent(state, cmd.id);
  } else if (cmd.cmd === 'advance') {
    do { AC.tick(state); } while (state.T % 4 !== 0);
  } else if (cmd.cmd === 'reset') {
    state = AC.newState();
    AC.tick(state);
  }
  return state;
}

// ---------------------------------------------------------------------
//  أرشفة الأحداث القديمة (عشان ما يضيع أي حدث)
// ---------------------------------------------------------------------
function archive(state) {
  if (state.feed.length <= CONFIG.feedKeep) return;
  const old = state.feed.splice(CONFIG.feedKeep);
  const dir = path.join(__dirname, CONFIG.archiveDir);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir);
  const file = path.join(dir, new Date().toISOString().slice(0, 7) + '.json');
  let arr = [];
  if (fs.existsSync(file)) { try { arr = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { arr = []; } }
  arr = old.concat(arr);
  fs.writeFileSync(file, JSON.stringify(arr));
  state.archived = (state.archived || 0) + old.length;
  console.log('انأرشف', old.length, 'حدث في', file);
}

// ---------------------------------------------------------------------
//  التشغيل
// ---------------------------------------------------------------------
(async function main() {
  const now = Date.now();
  let state = loadState();
  if (!state) { state = AC.newState(); state.lastRun = now - CONFIG.tickMinutes * 60000; }
  const before = state.T;

  if (process.env.EVENT_NAME === 'issues') {
    state = applyCommand(state, process.env.ISSUE_BODY);
  } else {
    const last = state.lastRun || (now - CONFIG.tickMinutes * 60000);
    const n = Math.max(1, Math.min(CONFIG.maxCatchUp, Math.floor((now - last) / (CONFIG.tickMinutes * 60000))));
    for (let i = 0; i < n; i++) AC.tick(state);
    state.lastRun = now;
  }
  if (!state.lastRun) state.lastRun = now;
  snap(state);
  await runAI(state);
  archive(state);
  state.tickMinutes = CONFIG.tickMinutes;
  state.updatedAt = now;
  fs.writeFileSync(STATE_FILE, JSON.stringify(state));
  console.log(`المدينة تقدمت من الفترة ${before} إلى ${state.T} · السكان ${state.residents.length} · Gemini ${state.aiOn ? 'مفعّل' : 'غير مفعّل'}`);
})();
