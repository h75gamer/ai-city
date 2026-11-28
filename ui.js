// =====================================================================
//  ui.js — الواجهة: السجل، السكان، الإضافة، الأحداث، ملف الساكن
// =====================================================================
window.AC = window.AC || {};

AC.ui = (function () {
  const $ = id => document.getElementById(id);
  const U = AC.util;
  const filters = new Set(Object.keys(AC.FEED_TYPES));
  let selectedId = null;
  let feedLimit = 150;
  let addGender = 'm', addClass = 'middle';
  const addTraits = new Set();

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const timeLabel = T => 'ي' + (Math.floor(T / 4) + 1) + ' · ' + AC.PERIODS[T % 4];

  function linkify(text, actors) {
    let html = esc(text);
    const st = AC.state;
    const names = (actors || []).map(id => AC.byId(st, id)).filter(Boolean).sort((a, b) => b.name.length - a.name.length);
    const done = new Set();
    names.forEach(r => {
      if (done.has(r.name)) return;
      done.add(r.name);
      const safe = esc(r.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      html = html.replace(new RegExp(safe, 'g'), `<span class="name-link" data-id="${r.id}">${esc(r.name)}</span>`);
    });
    return html;
  }

  // ---------------- السجل ----------------
  function feedItem(e) {
    const t = AC.FEED_TYPES[e.type] || AC.FEED_TYPES.social;
    const li = document.createElement('li');
    li.className = 'feed-item ' + e.type;
    li.innerHTML = `<i class="ti ${t.icon}"></i><div><div class="meta"><span>${timeLabel(e.T)}</span><span>· ${t.label}</span></div><div class="txt">${linkify(e.text, e.actors)}</div></div>`;
    return li;
  }

  function renderFilters() {
    const box = $('feedFilters');
    box.innerHTML = '';
    Object.entries(AC.FEED_TYPES).forEach(([k, t]) => {
      const b = document.createElement('button');
      b.className = 'chip t-' + k + (filters.has(k) ? ' active' : '');
      b.innerHTML = `<i class="ti ${t.icon}"></i> ${t.label}`;
      b.onclick = () => { filters.has(k) ? filters.delete(k) : filters.add(k); renderFilters(); renderFeed(); };
      box.appendChild(b);
    });
  }

  function renderFeed() {
    const list = $('feedList');
    list.innerHTML = '';
    const all = AC.state.feed.filter(e => filters.has(e.type));
    const items = all.slice(0, feedLimit);
    if (!items.length) { list.innerHTML = '<li class="empty">ما فيه أحداث بهذا النوع للحين.</li>'; return; }
    const frag = document.createDocumentFragment();
    items.forEach(e => frag.appendChild(feedItem(e)));
    if (all.length > feedLimit) {
      const more = document.createElement('li');
      more.innerHTML = `<button class="btn small" style="width:100%;justify-content:center"><i class="ti ti-chevrons-down"></i> عرض أحداث أقدم (${all.length - feedLimit})</button>`;
      more.querySelector('button').onclick = () => { feedLimit += 150; renderFeed(); };
      frag.appendChild(more);
    }
    list.appendChild(frag);
  }

  function onFeed(e) {
    if (!filters.has(e.type)) return;
    const list = $('feedList');
    const empty = list.querySelector('.empty');
    if (empty) empty.remove();
    list.insertBefore(feedItem(e), list.firstChild);
    while (list.children.length > feedLimit + 1) list.removeChild(list.lastChild);
  }

  // ---------------- السكان ----------------
  function renderPeople() {
    const st = AC.state;
    const sort = $('peopleSort').value;
    const arr = st.residents.slice().sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name, 'ar') : (sort === 'mood' ? b.mood - a.mood : b.money - a.money));
    $('peopleCount').textContent = arr.length + ' ساكن';
    const list = $('peopleList');
    list.innerHTML = '';
    arr.forEach(r => {
      const li = document.createElement('li');
      li.className = 'person';
      const status = r.status === 'jailed' ? '<span class="badge status">محتجز</span>' : (r.status === 'held' ? '<span class="badge status">مخطوف</span>' : '');
      li.innerHTML = `<div class="info"><div class="nm">${esc(r.name)} <span class="badge ${r.cls}">${AC.CLASSES[r.cls].label}</span>${status}</div><div class="sub">${AC.actionLabel(r)} · ${AC.PLACES[r.loc] ? AC.PLACES[r.loc].name : ''}</div></div><div class="money">${U.money(r.money)}</div>`;
      li.insertBefore(AC.gfx.portrait(r, 2), li.firstChild);
      li.onclick = () => open(r.id);
      list.appendChild(li);
    });
  }

  // ---------------- الإحصائيات ----------------
  function renderStats() {
    const st = AC.state;
    const rs = st.residents;
    const wealth = rs.reduce((s, r) => s + r.money, 0);
    const mood = rs.length ? Math.round(rs.reduce((s, r) => s + r.mood, 0) / rs.length) : 0;
    const jobless = rs.filter(r => !r.job && !r.business && r.age < 62).length;
    let allies = 0, friends = 0;
    rs.forEach(r => Object.values(r.rel).forEach(x => { if (x.ally) allies++; if (x.aff >= 30) friends++; }));
    const jailed = rs.filter(r => r.status === 'jailed').length;
    $('statsBar').innerHTML = [
      ['c', 'السكان', rs.length], ['y', 'ثروة المدينة', U.money(wealth)], ['v', 'متوسط المزاج', mood + '%'],
      ['p', 'صداقات', Math.round(friends / 2)], ['c', 'تحالفات', Math.round(allies / 2)], ['y', 'بدون عمل', jobless],
      ['r', 'جرائم اليوم', st.stats.crimesToday], ['r', 'محتجزين', jailed]
    ].map(s => `<div class="stat ${s[0]}"><span>${s[1]}</span><b>${s[2]}</b></div>`).join('');
  }

  // ---------------- الساعة والسرعة ----------------
  function renderClock(progress) {
    const st = AC.state;
    const cur = AC.curT(st);
    $('dayLabel').textContent = 'اليوم ' + (Math.floor(cur / 4) + 1);
    $('periodLabel').textContent = AC.PERIODS[cur % 4];
    $('periodProgress').style.width = Math.round((progress || 0) * 100) + '%';
    const lb = $('liveBadge');
    if (lb && AC.live.enabled) {
      const mins = Math.max(0, Math.ceil(((st.tickMinutes || 15) * 60000 - (Date.now() - (st.lastRun || Date.now()))) / 60000));
      lb.innerHTML = '<i class="ti ti-broadcast"></i> مباشر · ' + (mins > 0 ? 'التحديث الجاي بعد ' + mins + ' د' : 'التحديث قريب...');
    }
  }

  function renderSpeed() {
    document.querySelectorAll('#speedBtns button[data-speed]').forEach(b => b.classList.toggle('active', +b.dataset.speed === AC.state.settings.speed));
  }

  // ---------------- الأحداث العامة ----------------
  function renderEvents() {
    const grid = $('eventGrid');
    grid.innerHTML = '';
    Object.entries(AC.CITY_EVENTS).forEach(([id, ev]) => {
      const d = document.createElement('div');
      d.className = 'event-card';
      d.innerHTML = `<div class="eh"><i class="ti ${ev.icon}"></i>${ev.name}</div><p>${ev.desc}</p><button class="btn small">${ev.days ? 'أطلق (' + ev.days + (ev.days === 1 ? ' يوم' : ' أيام') + ')' : 'أطلق الآن'}</button>`;
      d.querySelector('button').onclick = () => {
        if (AC.live.enabled) { AC.live.command({ cmd: 'event', id }, 'حدث عام: ' + ev.name); return; }
        AC.triggerCityEvent(AC.state, id);
        renderActiveEvents();
        AC.save(AC.state);
        toast('تم إطلاق: ' + ev.name);
      };
      grid.appendChild(d);
    });
    renderActiveEvents();
  }

  function renderActiveEvents() {
    const st = AC.state;
    const ul = $('activeEvents');
    const banner = $('eventBanner');
    if (!st.events.length) {
      ul.innerHTML = '<li class="none">المدينة هادية، ما فيه أحداث عامة.</li>';
      banner.innerHTML = '';
      return;
    }
    ul.innerHTML = st.events.map(e => {
      const def = AC.CITY_EVENTS[e.id];
      const left = Math.max(0, e.until - st.T);
      return `<li><span><i class="ti ${def.icon}"></i> ${def.name}</span><span>باقي ${left} ${left === 1 ? 'فترة' : 'فترات'}</span></li>`;
    }).join('');
    banner.innerHTML = st.events.map(e => `<span class="event-chip"><i class="ti ${AC.CITY_EVENTS[e.id].icon}"></i> ${AC.CITY_EVENTS[e.id].name}</span>`).join('');
  }

  // ---------------- حالة Gemini ----------------
  function renderAIStatus() {
    const pill = $('aiStatus');
    const st = AC.state;
    const info = $('aiInfo');
    $('aiToggle').checked = st.settings.aiEnabled;
    if (AC.live.enabled) {
      $('aiToggle').parentElement.style.display = 'none';
      if (st.aiOn) {
        pill.className = 'ai-pill on';
        pill.title = 'Gemini متصل عبر GitHub';
        info.innerHTML = 'متصل ✓ عن طريق مفتاحك المحفوظ في GitHub Secrets. كل ربع ساعة يكتب حوارات بعد الأحداث المهمة، وأفكار أعمق لبعض السكان (تظهر في ملف الساكن بعلامة Gemini).';
      } else {
        pill.className = 'ai-pill off';
        pill.title = 'Gemini غير مفعّل';
        info.innerHTML = 'غير مفعّل. المدينة شغالة بالكامل بدونه.<br>لتفعيله: في مستودعك على GitHub ادخل <b>Settings ← Secrets and variables ← Actions ← New repository secret</b>، الاسم <b>GEMINI_API_KEY</b> والقيمة مفتاحك من Google AI Studio. يتفعّل من التحديث الجاي.';
      }
      return;
    }
    if (!AC.AI.available) {
      pill.className = 'ai-pill off';
      pill.title = 'Gemini غير مفعّل — المحاكاة شغالة بالمحرك المحلي';
      info.innerHTML = 'غير مفعّل حالياً. المحاكاة شغالة بالكامل بالمحرك المحلي. لتفعيله أضف <b>GEMINI_API_KEY</b> في السيرفر (ملف <b>.env</b> أو إعدادات Render) وأعد تشغيله.' + (AC.AI.lastError ? '<br>آخر خطأ: ' + esc(AC.AI.lastError) : '');
    } else if (!st.settings.aiEnabled) {
      pill.className = 'ai-pill paused';
      pill.title = 'Gemini موقوف مؤقتاً';
      info.innerHTML = 'المفتاح موجود، لكنك موقف الحوارات مؤقتاً.';
    } else {
      pill.className = 'ai-pill on';
      pill.title = 'Gemini متصل';
      info.innerHTML = 'متصل ✓ (' + esc(AC.AI.model) + '). يكتب حوارات بعد الأحداث المهمة، وأفكار أعمق لما تضغط «فكّر بعمق» في ملف أي ساكن.' + (AC.AI.lastError ? '<br>آخر خطأ: ' + esc(AC.AI.lastError) : '');
    }
  }

  // ---------------- ملف الساكن ----------------
  function bar(label, v, color) {
    return `<div class="bar"><label><span>${label}</span><span>${Math.round(v)}%</span></label><div class="track"><div class="fill" style="width:${U.clamp(v, 0, 100)}%;background:${color}"></div></div></div>`;
  }

  function renderInspector() {
    if (selectedId == null) return;
    const st = AC.state;
    const r = AC.byId(st, selectedId);
    if (!r) { close(); return; }
    const body = $('inspBody');
    const work = r.business ? `صاحب «${esc(r.business.name)}»` : (r.job ? AC.JOBS[r.job].name : (r.age >= 62 ? 'متقاعد' : 'بدون عمل'));
    const status = r.status === 'jailed' ? '<span class="badge status">محتجز</span>' : (r.status === 'held' ? '<span class="badge status">مخطوف</span>' : '');
    const rels = Object.entries(r.rel).map(([id, rel]) => ({ o: AC.byId(st, +id), rel })).filter(x => x.o)
      .sort((a, b) => (b.rel.ally - a.rel.ally) || Math.abs(b.rel.aff) - Math.abs(a.rel.aff)).slice(0, 8);
    const debtsOwed = Object.entries(r.debts).map(([id, d]) => { const o = AC.byId(st, +id); return o ? `عليه ${U.money(d.amount)} لـ<span class="name-link" data-id="${o.id}">${esc(o.name)}</span>` : ''; }).filter(Boolean);
    const debtsIn = st.residents.filter(o => o.debts[r.id]).map(o => `له ${U.money(o.debts[r.id].amount)} عند <span class="name-link" data-id="${o.id}">${esc(o.name)}</span>`);
    const thought = r.aiThought || r.thought;
    const aiOn = AC.AI.active();

    body.innerHTML = `
      <div class="insp-head">
        <div id="inspPortrait"></div>
        <div>
          <h2>${esc(r.name)}</h2>
          <div class="sub">${r.gender === 'm' ? 'ذكر' : 'أنثى'} · ${r.age} سنة · <span class="badge ${r.cls}">${AC.CLASSES[r.cls].label}</span> ${status}</div>
          <div class="sub"><i class="ti ti-map-pin"></i> ${AC.PLACES[r.loc] ? AC.PLACES[r.loc].name : ''} · ${AC.actionLabel(r)}</div>
        </div>
      </div>
      <div class="cards3">
        <div class="mini"><span>الرصيد</span><b class="money">${U.money(r.money)}</b></div>
        <div class="mini"><span>العمل</span><b>${work}</b></div>
        <div class="mini"><span>السكن</span><b>${AC.PLACES[r.home].name}</b></div>
      </div>
      <div class="bars">
        ${bar('الطاقة', r.energy, 'linear-gradient(90deg,#ffd23f,#ff9b3f)')}
        ${bar('المزاج', r.mood, 'linear-gradient(90deg,#ff4fd8,#8b7bff)')}
        ${bar('الشبع', r.food, 'linear-gradient(90deg,#3ee07f,#22f0d6)')}
        ${bar('الحياة الاجتماعية', r.social, 'linear-gradient(90deg,#22f0d6,#2f7fd8)')}
      </div>
      <div class="traits">${r.traits.map(t => `<span class="trait">${AC.TRAITS[t]}</span>`).join('') || '<span class="empty">بدون سمات بارزة</span>'}</div>
      <div class="thought">
        <div class="th"><span><i class="ti ti-bulb"></i> أفكاره ودوافعه الآن</span>${r.aiThought ? '<span class="ai-tag"><i class="ti ti-sparkles"></i> Gemini</span>' : ''}</div>
        <p>«${esc(thought)}»</p>
      </div>
      <div class="insp-actions">
        <button class="btn small" id="btnFollow"><i class="ti ti-focus-2"></i> تتبّعه على الخريطة</button>
        ${aiOn ? '<button class="btn small" id="btnDeep"><i class="ti ti-sparkles"></i> فكّر بعمق</button>' : ''}
      </div>
      ${(debtsOwed.length || debtsIn.length) ? `<div class="section-title"><i class="ti ti-receipt"></i> الديون</div><div class="note">${debtsOwed.concat(debtsIn).join('<br>')}</div>` : ''}
      <div class="section-title"><i class="ti ti-heart-handshake"></i> العلاقات</div>
      <ul class="rels">${rels.length ? rels.map(x => {
        const l = AC.relLabel(x.rel);
        return `<li><span class="name-link" data-id="${x.o.id}">${esc(x.o.name)}</span><span class="nums">ود ${x.rel.aff} · ثقة ${x.rel.trust}${x.rel.fear > 10 ? ' · خوف ' + x.rel.fear : ''}</span><span class="rl ${l.cls}">${l.text}</span></li>`;
      }).join('') : '<li class="empty">ما كوّن علاقات للحين.</li>'}</ul>
      <div class="section-title"><i class="ti ti-history"></i> تاريخ أفعاله</div>
      <ul class="hist">${r.history.length ? r.history.slice(0, 25).map(h => `<li><span>${timeLabel(h.T)}</span>${esc(h.text)}</li>`).join('') : '<li class="empty">ما سوى شي للحين.</li>'}</ul>
    `;
    $('inspPortrait').appendChild(AC.gfx.portrait(r, 6));
    $('btnFollow').onclick = () => { AC.main.follow(r.id); toast('تتبع ' + r.name); };
    const deep = $('btnDeep');
    if (deep) deep.onclick = async () => {
      deep.disabled = true;
      deep.innerHTML = '<i class="ti ti-loader-2"></i> يفكر...';
      const t = await AC.AI.deepThought(r);
      if (!t) toast('ما قدر Gemini يرد الحين: ' + (AC.AI.lastError || ''));
      renderInspector();
    };
  }

  function open(id) {
    selectedId = id;
    $('inspector').classList.add('open');
    $('inspector').setAttribute('aria-hidden', 'false');
    renderInspector();
  }

  function close() {
    selectedId = null;
    $('inspector').classList.remove('open');
    $('inspector').setAttribute('aria-hidden', 'true');
    AC.main && AC.main.follow(null);
  }

  // ---------------- إضافة ساكن ----------------
  function renderTraitChips() {
    const box = $('fTraits');
    box.innerHTML = '';
    Object.entries(AC.TRAITS).forEach(([k, label]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (addTraits.has(k) ? ' active' : '');
      b.textContent = label;
      b.onclick = () => {
        if (addTraits.has(k)) addTraits.delete(k);
        else if (addTraits.size >= 3) { $('fErr').textContent = 'تقدر تختار ٣ سمات بحد أقصى.'; return; }
        else addTraits.add(k);
        $('fErr').textContent = '';
        renderTraitChips();
      };
      box.appendChild(b);
    });
  }

  function setupSeg(id, setter) {
    document.querySelectorAll('#' + id + ' button').forEach(b => {
      b.onclick = () => {
        document.querySelectorAll('#' + id + ' button').forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        setter(b.dataset.v);
      };
    });
  }

  function addResident(opts) {
    const st = AC.state;
    if (AC.live.enabled) {
      AC.live.command(Object.assign({ cmd: 'add' }, opts), 'إضافة ساكن ' + opts.name);
      return null;
    }
    const r = AC.createResident(st, opts);
    st.residents.push(r);
    AC.feed(st, 'city', `وصل ساكن جديد للمدينة: ${r.name} (${r.age} سنة، ${AC.CLASSES[r.cls].label}) وسكن في ${AC.PLACES[r.home].name}.`, [r.id]);
    AC.addHistory(r, st, 'وصل المدينة');
    AC.save(st);
    renderPeople();
    renderStats();
    toast('انضم ' + r.name + ' للمدينة');
    return r;
  }

  function randomResident() {
    const st = AC.state;
    const gender = Math.random() < 0.5 ? 'm' : 'f';
    const used = new Set(st.residents.map(r => r.name));
    const pool = AC.NAMES[gender].filter(n => !used.has(n));
    const name = pool.length ? U.pick(pool) : U.pick(AC.NAMES[gender]) + ' ' + U.randInt(2, 99);
    const cls = U.pick(['poor', 'poor', 'middle', 'middle', 'rich']);
    const keys = Object.keys(AC.TRAITS).sort(() => Math.random() - 0.5).slice(0, U.randInt(1, 3));
    const r = addResident({ name, gender, age: U.randInt(19, 70), cls, traits: keys });
    if (r) open(r.id);
  }

  // ---------------- تنبيه وتأكيد ----------------
  let toastTimer = null;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  function confirmBox(title, text) {
    return new Promise(res => {
      $('modalTitle').textContent = title;
      $('modalText').textContent = text;
      $('modal').classList.remove('hidden');
      const done = v => { $('modal').classList.add('hidden'); res(v); };
      $('modalOk').onclick = () => done(true);
      $('modalCancel').onclick = () => done(false);
    });
  }

  // ---------------- التهيئة ----------------
  function init() {
    // التبويبات
    document.querySelectorAll('#tabs button').forEach(b => {
      b.onclick = () => {
        document.querySelectorAll('#tabs button').forEach(x => x.classList.remove('active'));
        document.querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        $('tab-' + b.dataset.tab).classList.add('active');
        if (b.dataset.tab === 'people') renderPeople();
        if (b.dataset.tab === 'events') renderActiveEvents();
      };
    });

    // روابط الأسماء في أي مكان
    document.body.addEventListener('click', e => {
      const n = e.target.closest('.name-link');
      if (n) open(+n.dataset.id);
    });

    $('peopleSort').onchange = renderPeople;
    $('inspClose').onclick = close;
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

    // السرعة
    document.querySelectorAll('#speedBtns button[data-speed]').forEach(b => {
      b.onclick = () => { AC.state.settings.speed = +b.dataset.speed; renderSpeed(); AC.save(AC.state); };
    });
    $('btnDay').onclick = () => AC.main.advanceDay();

    // الثيم
    const applyTheme = () => {
      document.documentElement.dataset.theme = AC.state.settings.theme;
      $('btnTheme').innerHTML = AC.state.settings.theme === 'dark' ? '<i class="ti ti-sun"></i>' : '<i class="ti ti-moon"></i>';
    };
    $('btnTheme').onclick = () => { AC.state.settings.theme = AC.state.settings.theme === 'dark' ? 'light' : 'dark'; applyTheme(); AC.save(AC.state); };
    applyTheme();

    // إعادة الضبط
    $('btnReset').onclick = async () => {
      const ok = await confirmBox('إعادة ضبط المدينة؟', 'بيتم حذف كل السكان والأحداث والعلاقات، وتبدأ مدينة جديدة من الصفر.');
      if (ok) AC.main.resetCity();
    };

    // Gemini
    $('aiToggle').onchange = e => { AC.state.settings.aiEnabled = e.target.checked; AC.save(AC.state); renderAIStatus(); };

    // نموذج الإضافة
    setupSeg('fGender', v => addGender = v);
    setupSeg('fClass', v => addClass = v);
    renderTraitChips();
    $('addForm').onsubmit = e => {
      e.preventDefault();
      const name = $('fName').value.trim();
      const age = parseInt($('fAge').value, 10);
      const err = $('fErr');
      if (!name) { err.textContent = 'اكتب اسم الساكن.'; $('fName').focus(); return; }
      if (AC.state.residents.some(r => r.name === name)) { err.textContent = 'فيه ساكن بنفس الاسم، اختر اسم ثاني.'; return; }
      if (isNaN(age) || age < 18 || age > 85) { err.textContent = 'العمر لازم يكون بين ١٨ و ٨٥.'; return; }
      err.textContent = '';
      const r = addResident({ name, gender: addGender, age, cls: addClass, traits: Array.from(addTraits) });
      $('fName').value = '';
      addTraits.clear();
      renderTraitChips();
      if (r) open(r.id);
    };
    ['fName', 'fAge'].forEach(id => $(id).addEventListener('input', () => $('fErr').textContent = ''));
    $('btnRandom').onclick = randomResident;

    renderFilters();
    renderFeed();
    renderPeople();
    renderStats();
    renderEvents();
    renderSpeed();
    renderClock(0);
    renderAIStatus();
  }

  AC.onFeed = onFeed;

  return {
    init, renderFeed, renderPeople, renderStats, renderClock, renderSpeed, renderEvents, renderActiveEvents, renderAIStatus,
    renderInspector, open, close, toast, get selectedId() { return selectedId; }
  };
})();
