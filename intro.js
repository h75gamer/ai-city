// =====================================================================
//  intro.js — التعريف بالشخصيات الرئيسية الثمانية
//  يظهر أول ما تدخل الموقع، وتقدر تفتحه بعدين من زر «الشخصيات»
// =====================================================================
window.AC = window.AC || {};

(function () {
  const SEEN_KEY = 'aicity_intro_seen_v1';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mains = () => (AC.state ? AC.state.residents.filter(r => !r.npc) : []);

  const css = `
  .intro-overlay{position:fixed;inset:0;z-index:50;background:rgba(4,6,16,.78);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px;overflow-y:auto}
  .intro-overlay.hidden{display:none}
  .intro-card{max-width:1100px;width:100%;background:var(--glass-strong);border:1px solid var(--border-strong);border-radius:20px;padding:22px;box-shadow:var(--shadow);max-height:calc(100vh - 32px);overflow-y:auto}
  .intro-card h2{margin:0 0 4px;font-size:26px;font-weight:800;background:linear-gradient(90deg,var(--cyan),var(--violet),var(--pink));-webkit-background-clip:text;background-clip:text;color:transparent}
  .intro-card .lead{color:var(--text-2);margin:0 0 16px;line-height:1.7;font-size:15px}
  .intro-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}
  .intro-person{display:flex;gap:12px;padding:12px;border-radius:14px;border:1px solid var(--border);background:rgba(0,0,0,.15);cursor:pointer;transition:.2s;animation:slideIn .4s ease both}
  [data-theme="light"] .intro-person{background:rgba(255,255,255,.6)}
  .intro-person:hover{border-color:var(--cyan);box-shadow:var(--glow-cyan);transform:translateY(-2px)}
  .intro-person canvas{width:44px;height:76px;image-rendering:pixelated;flex:none;border-radius:10px;background:radial-gradient(circle,rgba(139,123,255,.35),transparent 70%)}
  .intro-person .nm{font-weight:800;font-size:17px;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
  .intro-person .tier{font-size:12px;font-weight:800;padding:2px 8px;border-radius:7px;background:rgba(34,240,214,.14);color:var(--cyan)}
  .intro-person .bio{font-size:13px;color:var(--text-2);line-height:1.6;margin:4px 0 6px}
  .intro-person .tr{display:flex;flex-wrap:wrap;gap:4px}
  .intro-person .tr span{font-size:11px;padding:2px 7px;border-radius:6px;background:rgba(255,79,216,.12);color:var(--pink);font-weight:700}
  .intro-foot{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:16px;flex-wrap:wrap}
  .intro-foot p{margin:0;color:var(--text-3);font-size:13px}
  .tier-line{display:flex;align-items:center;gap:6px;margin:-6px 0 12px;flex-wrap:wrap}
  .tier-line .tier{font-size:12.5px;font-weight:800;padding:3px 10px;border-radius:8px;background:rgba(34,240,214,.14);color:var(--cyan)}
  .tier-line .npc{font-size:12.5px;font-weight:700;padding:3px 10px;border-radius:8px;background:var(--border);color:var(--text-2)}
  .bio-box{font-size:13.5px;color:var(--text-2);line-height:1.7;margin:0 0 12px;padding:10px 12px;border-radius:12px;border:1px dashed var(--border-strong)}
  .main-star{color:var(--yellow);font-size:14px}
  .person.npc-row{opacity:.72}
  `;

  function addStyle() {
    const st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);
  }

  function buildOverlay() {
    const ov = document.createElement('div');
    ov.className = 'intro-overlay hidden';
    ov.id = 'introOverlay';
    ov.innerHTML = `
      <div class="intro-card">
        <h2>أهلاً بك في AI City</h2>
        <p class="lead">هذولا الشخصيات الثمانية الرئيسية في المدينة، كل واحد من طبقة مختلفة. يتحكم فيهم الذكاء الاصطناعي بالكامل: يقررون، يتاجرون، يتصاحبون، يتعادون، ويغلطون… وأنت تراقب بس.<br>باقي السكان أشخاص عاديين حياتهم بسيطة: شغل وأكل ونوم.</p>
        <div class="intro-grid" id="introGrid"></div>
        <div class="intro-foot">
          <p><i class="ti ti-hand-click"></i> اضغط على أي شخصية عشان تفتح ملفها</p>
          <button class="btn primary" id="introStart"><i class="ti ti-player-play"></i> ابدأ المشاهدة</button>
        </div>
      </div>`;
    document.body.appendChild(ov);
    ov.addEventListener('click', e => { if (e.target === ov) close(); });
    document.getElementById('introStart').onclick = close;
  }

  function fill() {
    const grid = document.getElementById('introGrid');
    if (!grid) return;
    grid.innerHTML = '';
    mains().forEach((r, i) => {
      const d = document.createElement('div');
      d.className = 'intro-person';
      d.style.animationDelay = (i * 60) + 'ms';
      d.innerHTML = `<div class="info"><div class="nm">${esc(r.name)} <span class="tier">${esc(r.tier || AC.CLASSES[r.cls].label)}</span></div>
        <div class="bio">${esc(r.bio || '')}</div>
        <div class="tr">${r.traits.map(t => `<span>${AC.TRAITS[t]}</span>`).join('')}</div></div>`;
      d.insertBefore(AC.gfx.portrait(r, 4), d.firstChild);
      d.onclick = () => { close(); AC.ui.open(r.id); };
      grid.appendChild(d);
    });
  }

  function open() {
    fill();
    document.getElementById('introOverlay').classList.remove('hidden');
  }

  function close() {
    document.getElementById('introOverlay').classList.add('hidden');
    try { localStorage.setItem(SEEN_KEY, '1'); } catch (e) { /* تجاهل */ }
  }

  function addButton() {
    const bar = document.querySelector('.top-actions');
    if (!bar || document.getElementById('btnIntro')) return;
    const b = document.createElement('button');
    b.className = 'icon-btn';
    b.id = 'btnIntro';
    b.title = 'تعرّف على الشخصيات';
    b.innerHTML = '<i class="ti ti-users-group"></i>';
    b.onclick = open;
    bar.insertBefore(b, bar.firstChild);
  }

  // إضافة الطبقة والنبذة داخل ملف الساكن
  function decorateInspector() {
    const body = document.getElementById('inspBody');
    if (!body || body.querySelector('.tier-line') || AC.ui.selectedId == null) return;
    const r = AC.byId(AC.state, AC.ui.selectedId);
    const head = body.querySelector('.insp-head');
    if (!r || !head) return;
    const line = document.createElement('div');
    line.className = 'tier-line';
    line.innerHTML = r.npc
      ? '<span class="npc"><i class="ti ti-user"></i> ساكن عادي — حياة بسيطة</span>'
      : `<span class="tier"><i class="ti ti-star"></i> شخصية رئيسية · ${esc(r.tier || AC.CLASSES[r.cls].label)}</span>`;
    head.after(line);
    if (r.bio) {
      const bio = document.createElement('p');
      bio.className = 'bio-box';
      bio.textContent = r.bio;
      line.after(bio);
    }
  }

  // تمييز الشخصيات الرئيسية في قائمة السكان
  function decoratePeople() {
    const list = document.getElementById('peopleList');
    if (!list || !AC.state) return;
    list.querySelectorAll('.person').forEach(li => {
      if (li.dataset.dec) return;
      li.dataset.dec = '1';
      const nm = li.querySelector('.nm');
      if (!nm) return;
      const name = nm.firstChild ? nm.firstChild.textContent.trim() : '';
      const r = AC.state.residents.find(x => x.name === name);
      if (!r) return;
      if (r.npc) li.classList.add('npc-row');
      else nm.insertAdjacentHTML('afterbegin', '<i class="ti ti-star main-star"></i>');
    });
  }

  function init() {
    if (!AC.state || !AC.gfx || !document.getElementById('inspBody')) { setTimeout(init, 300); return; }
    addStyle();
    buildOverlay();
    addButton();
    new MutationObserver(decorateInspector).observe(document.getElementById('inspBody'), { childList: true });
    new MutationObserver(decoratePeople).observe(document.getElementById('peopleList'), { childList: true });
    decoratePeople();
    let seen = false;
    try { seen = localStorage.getItem(SEEN_KEY) === '1'; } catch (e) { /* تجاهل */ }
    if (!seen && mains().length) open();
  }

  AC.intro = { open };
  document.addEventListener('DOMContentLoaded', () => setTimeout(init, 300));
})();
