// =====================================================================
//  main.js — تشغيل المدينة: الزمن، الحركة، الخريطة، الحفظ
// =====================================================================
window.AC = window.AC || {};

AC.main = (function () {
  const BASE_TICK_MS = 7000;          // مدة الفترة الواحدة على سرعة 1x
  const WALK_SPEED = 0.026;           // سرعة المشي (بكسل عالم / ملّي ثانية) على 1x
  const ZOOMS = [3, 4.5, 6, 9];

  let state, canvas, ctx;
  let acc = 0, last = performance.now(), lastSave = 0, lastUi = 0;
  const view = { z: 3, ox: 0, oy: 0 };
  let followId = null, hoverId = null;

  // ---------------- الكاميرا ----------------
  function clampView() {
    const vw = canvas.width / view.z, vh = canvas.height / view.z;
    view.ox = Math.max(0, Math.min(AC.WORLD_W - vw, view.ox));
    view.oy = Math.max(0, Math.min(AC.WORLD_H - vh, view.oy));
  }

  function zoomAt(newZ, sx, sy) {
    const wxp = sx / view.z + view.ox, wyp = sy / view.z + view.oy;
    view.z = newZ;
    view.ox = wxp - sx / view.z;
    view.oy = wyp - sy / view.z;
    clampView();
  }

  function zoomStep(dir, sx, sy) {
    let i = ZOOMS.indexOf(view.z);
    if (i === -1) i = 0;
    i = Math.max(0, Math.min(ZOOMS.length - 1, i + dir));
    zoomAt(ZOOMS[i], sx == null ? canvas.width / 2 : sx, sy == null ? canvas.height / 2 : sy);
  }

  function centerOn(x, y) {
    view.ox = x - canvas.width / view.z / 2;
    view.oy = y - canvas.height / view.z / 2;
    clampView();
  }

  function follow(id) {
    followId = id;
    if (id != null && view.z < 6) view.z = 6;
  }

  // ---------------- الإدخال ----------------
  function toCanvas(e) {
    const rect = canvas.getBoundingClientRect();
    return [(e.clientX - rect.left) * canvas.width / rect.width, (e.clientY - rect.top) * canvas.height / rect.height];
  }

  function setupInput() {
    let drag = null, moved = false;
    canvas.addEventListener('pointerdown', e => {
      const [sx, sy] = toCanvas(e);
      drag = { sx, sy, ox: view.ox, oy: view.oy };
      moved = false;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      const [sx, sy] = toCanvas(e);
      if (drag) {
        const dx = sx - drag.sx, dy = sy - drag.sy;
        if (Math.abs(dx) + Math.abs(dy) > 6) { moved = true; followId = null; canvas.classList.add('dragging'); }
        if (moved) {
          view.ox = drag.ox - dx / view.z;
          view.oy = drag.oy - dy / view.z;
          clampView();
        }
      } else {
        const r = AC.gfx.hitTest(state, sx, sy, view);
        hoverId = r ? r.id : null;
        canvas.classList.toggle('hovering', !!r);
      }
    });
    canvas.addEventListener('pointerup', e => {
      canvas.classList.remove('dragging');
      if (drag && !moved) {
        const [sx, sy] = toCanvas(e);
        const r = AC.gfx.hitTest(state, sx, sy, view);
        if (r) AC.ui.open(r.id);
      }
      drag = null;
    });
    canvas.addEventListener('pointerleave', () => { hoverId = null; });
    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      const [sx, sy] = toCanvas(e);
      zoomStep(e.deltaY < 0 ? 1 : -1, sx, sy);
    }, { passive: false });
    document.getElementById('zoomIn').onclick = () => zoomStep(1);
    document.getElementById('zoomOut').onclick = () => zoomStep(-1);
    document.getElementById('zoomFit').onclick = () => { followId = null; view.z = 3; view.ox = 0; view.oy = 0; };
  }

  // ---------------- الحركة ----------------
  function moveResidents(dt) {
    const speed = state.settings.speed;
    if (!speed) return;
    const step = WALK_SPEED * Math.max(1, speed * 0.85) * dt;
    state.residents.forEach(r => {
      let remaining = step;
      while (remaining > 0 && r.path && r.path.length) {
        const [tx, ty] = r.path[0];
        const dx = tx - r.x, dy = ty - r.y;
        const dist = Math.hypot(dx, dy);
        if (dx > 0.2) r.face = 1; else if (dx < -0.2) r.face = -1;
        if (dist <= remaining) {
          r.x = tx; r.y = ty; r.path.shift(); remaining -= dist;
        } else {
          r.x += dx / dist * remaining; r.y += dy / dist * remaining; remaining = 0;
        }
      }
    });
  }

  function snapAll() {
    state.residents.forEach(r => {
      if (r.path && r.path.length) {
        const lastP = r.path[r.path.length - 1];
        r.x = lastP[0]; r.y = lastP[1]; r.path = [];
      }
    });
  }

  // ---------------- الزمن ----------------
  function doTick() {
    AC.tick(state);
    AC.ui.renderClock(0);
    AC.ui.renderStats();
    AC.ui.renderActiveEvents();
    if (document.getElementById('tab-people').classList.contains('active')) AC.ui.renderPeople();
    if (AC.ui.selectedId != null) AC.ui.renderInspector();
    AC.save(state);
  }

  function advanceDay() {
    if (AC.live.enabled) { AC.live.command({ cmd: 'advance' }, 'تقديم يوم كامل'); return; }
    snapAll();
    do { AC.tick(state); } while (state.T % 4 !== 0);
    snapAll();
    acc = 0;
    AC.ui.renderClock(0);
    AC.ui.renderStats();
    AC.ui.renderActiveEvents();
    AC.ui.renderPeople();
    if (AC.ui.selectedId != null) AC.ui.renderInspector();
    AC.save(state);
    AC.ui.toast('تقدّم يوم كامل · اليوم ' + (Math.floor(AC.curT(state) / 4) + 1));
  }

  function resetCity() {
    if (AC.live.enabled) { AC.live.command({ cmd: 'reset' }, 'إعادة ضبط المدينة'); return; }
    AC.clearSave();
    const fresh = AC.newState();
    fresh.settings.theme = state.settings.theme;
    fresh.settings.aiEnabled = state.settings.aiEnabled;
    Object.keys(state).forEach(k => delete state[k]);
    Object.assign(state, fresh);
    AC.AI.queue = [];
    AC.ui.close();
    acc = 0;
    AC.ui.renderFeed();
    AC.ui.renderPeople();
    AC.ui.renderStats();
    AC.ui.renderActiveEvents();
    AC.ui.renderSpeed();
    AC.ui.renderClock(0);
    AC.save(state);
    AC.ui.toast('تأسست مدينة جديدة');
  }

  function loop(now) {
    const dt = Math.min(100, now - last);
    last = now;
    const speed = state.settings.speed;
    if (!AC.live.enabled && speed > 0) {
      acc += dt * speed;
      if (acc >= BASE_TICK_MS) { acc = 0; doTick(); }
    }
    moveResidents(dt);
    if (followId != null) {
      const r = AC.byId(state, followId);
      if (r) centerOn(r.x, r.y - 8); else followId = null;
    }
    AC.gfx.draw(ctx, state, now, view, { selectedId: AC.ui.selectedId, hoverId });
    if (now - lastUi > 250) {
      lastUi = now;
      AC.ui.renderClock(AC.live.enabled ? AC.live.progress(state) : acc / BASE_TICK_MS);
    }
    if (now - lastSave > 15000) { lastSave = now; AC.save(state); }
    requestAnimationFrame(loop);
  }

  // ---------------- البداية ----------------
  // ---------------- المدينة الحية (GitHub) ----------------
  async function poll() {
    const remote = await AC.live.fetchState();
    if (!remote) return;
    if (remote.updatedAt === state.updatedAt && remote.T === state.T) return;
    const newDay = remote.T !== state.T;
    AC.live.apply(state, remote);
    AC.ui.renderFeed();
    AC.ui.renderStats();
    AC.ui.renderActiveEvents();
    AC.ui.renderAIStatus();
    if (document.getElementById('tab-people').classList.contains('active')) AC.ui.renderPeople();
    if (AC.ui.selectedId != null) AC.ui.renderInspector();
    if (newDay) AC.ui.toast('تحديث من المدينة · اليوم ' + (Math.floor(AC.curT(state) / 4) + 1) + ' · ' + AC.PERIODS[AC.curT(state) % 4]);
  }

  async function start() {
    canvas = document.getElementById('city');
    ctx = canvas.getContext('2d');
    AC.gfx.init();
    const remote = await AC.live.fetchState();
    if (remote) {
      AC.live.enabled = true;
      state = AC.live.prepare(remote);
      AC.save = s => AC.live.savePrefs(s);
      document.body.classList.add('live-mode');
    } else {
      state = AC.load() || AC.newState();
    }
    AC.state = state;
    AC.ui.init();
    setupInput();
    AC.AI.init();
    if (AC.live.enabled) setInterval(poll, AC.LIVE_CONFIG.pollMs);
    // أول دورة فوراً عشان المدينة تبدأ تتحرك (الوضع المحلي)
    else if (state.T === 0) doTick();
    window.addEventListener('beforeunload', () => AC.save(state));
    document.addEventListener('visibilitychange', () => { if (document.hidden) AC.save(state); });
    requestAnimationFrame(t => { last = t; loop(t); });
  }

  return { start, advanceDay, resetCity, follow };
})();

window.addEventListener('DOMContentLoaded', () => {
  if (document.fonts && document.fonts.load) document.fonts.load('600 14px Tajawal').finally(() => AC.main.start());
  else AC.main.start();
});
