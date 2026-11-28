// =====================================================================
//  engine.js — العقل: كل ساكن يقيّم وضعه ويقرر بنفسه (Utility AI)
//  القرارات مبنية على: الشخصية + الفلوس + الاحتياجات + العلاقات + الذاكرة
// =====================================================================
window.AC = window.AC || {};

(function () {
  const U = AC.util;
  const has = AC.has;
  // صيغة الفعل حسب الجنس
  const G = (r, m, f) => (r && r.gender === 'f') ? f : m;
  AC.G = G;

  // ---------------------------------------------------------------
  //  سجل الأحداث
  // ---------------------------------------------------------------
  AC.feed = function (state, type, text, actorIds, extra) {
    const entry = { id: state.nextFeedId++, T: state.T, type, text, actors: actorIds || [] };
    if (extra) Object.assign(entry, extra);
    state.feed.unshift(entry);
    if (state.feed.length > (AC.FEED_CAP || 300)) state.feed.length = (AC.FEED_CAP || 300);
    if (AC.onFeed) AC.onFeed(entry);
    return entry;
  };

  const byId = (state, id) => state.residents.find(r => r.id === id);
  AC.byId = byId;

  function major(state, entry, a, b) {
    if (a && a.npc && (!b || b.npc)) return;
    if (AC.AI && AC.AI.onMajor) AC.AI.onMajor(state, entry, a, b);
  }

  function bubble(r, text) { r.bubble = { text, until: performance.now() + 5000 }; }
  const clampMood = (r, d) => { r.mood = U.clamp(r.mood + d, 0, 100); };

  // ---------------------------------------------------------------
  //  الحركة داخل المدينة (على الأرصفة)
  // ---------------------------------------------------------------
  const HL = [66, 88, 147, 168, 218];
  const VL = [105, 127, 225, 247];

  AC.route = function (r, dx, dy, dLine) {
    const pts = [];
    const cx = r.x, cy = r.y;
    const onV = VL.find(v => Math.abs(cx - v) < 1.5);
    const onH = HL.find(h => Math.abs(cy - h) < 1.5);
    if (onV !== undefined && onH === undefined) {
      pts.push([onV, dLine], [dx, dLine], [dx, dy]);
    } else {
      const sLine = onH !== undefined ? onH : (r.lane || HL.reduce((a, b) => Math.abs(b - cy) < Math.abs(a - cy) ? b : a));
      if (Math.abs(sLine - dLine) < 1.5) {
        pts.push([cx, sLine], [dx, sLine], [dx, dy]);
      } else {
        let best = VL[0], bestD = 1e9;
        VL.forEach(v => { const d = Math.abs(cx - v) + Math.abs(dx - v); if (d < bestD) { bestD = d; best = v; } });
        pts.push([cx, sLine], [best, sLine], [best, dLine], [dx, dLine], [dx, dy]);
      }
    }
    r.path = pts.filter((p, i) => i === 0 || Math.abs(p[0] - pts[i - 1][0]) + Math.abs(p[1] - pts[i - 1][1]) > 0.5);
    r.lane = dLine;
  };

  AC.moveTo = function (r, placeId, nearTarget) {
    const place = AC.PLACES[placeId];
    let spot;
    if (nearTarget && nearTarget.loc === placeId) {
      const base = nearTarget.dest || [nearTarget.x, nearTarget.y];
      spot = [base[0] + (Math.random() < 0.5 ? -9 : 9), base[1]];
    } else {
      const s = U.pick(place.spots);
      spot = [s[0] + U.randInt(-3, 3), s[1]];
    }
    spot[0] = U.clamp(spot[0], 3, AC.WORLD_W - 3);
    if (r.loc === placeId && r.dest && Math.abs(r.dest[0] - spot[0]) < 12 && !nearTarget) return;
    r.loc = placeId;
    r.dest = spot;
    AC.route(r, spot[0], spot[1], place.walkY);
  };

  // ---------------------------------------------------------------
  //  اختيار الأهداف
  // ---------------------------------------------------------------
  function others(state, r) { return state.residents.filter(o => o !== r && o.status === 'free'); }

  function weightedPick(list, wfn) {
    let total = 0;
    const ws = list.map(o => { const w = Math.max(0, wfn(o)); total += w; return w; });
    if (total <= 0) return null;
    let x = Math.random() * total;
    for (let i = 0; i < list.length; i++) { x -= ws[i]; if (x <= 0) return list[i]; }
    return list[list.length - 1];
  }

  function pickVictim(state, r) {
    return weightedPick(others(state, r), o => {
      const rel = AC.rel(r, o);
      if (rel.ally || rel.aff > 35) return 0;
      if (o.money < 150) return 0;
      return o.money / 1500 + (-rel.aff) / 40 + 0.3 + (o.loc === r.loc ? 0.6 : 0);
    });
  }

  function pickTrusting(state, r) {
    return weightedPick(others(state, r), o => {
      const back = AC.rel(o, r);
      if (o.money < 300) return 0;
      if (back.trust < 40 && back.aff < 15) return 0;
      return back.trust / 30 + o.money / 3000;
    });
  }

  function grudgeTarget(state, r) {
    let best = null, worst = -45;
    for (const id in r.rel) {
      const rel = r.rel[id];
      const o = byId(state, +id);
      if (!o || o.status !== 'free') continue;
      if (state.T - (rel.lastConf == null ? -99 : rel.lastConf) < 10) continue;
      if (rel.aff < worst) { worst = rel.aff; best = o; }
    }
    return best;
  }

  function secretOn(state, r) {
    return r.memory.find(m => (m.type === 'witness' || m.type === 'knowsCrime') && !(m.x && m.x.used) && byId(state, m.o) && byId(state, m.o).status === 'free') || null;
  }

  function needyFriend(state, r) {
    return weightedPick(others(state, r), o => {
      const rel = AC.rel(r, o);
      if (o.money > 350 || rel.aff < 5) return 0;
      return rel.aff / 20 + (350 - o.money) / 200;
    });
  }

  function lender(state, r) {
    return weightedPick(others(state, r), o => {
      const back = AC.rel(o, r);
      if (o.money < 1200 || back.trust < 30 || back.aff < -10) return 0;
      return back.trust / 30 + back.aff / 30 + (has(o, 'empathic') ? 1 : 0);
    });
  }

  function allyCandidate(state, r) {
    return weightedPick(others(state, r), o => {
      const rel = AC.rel(r, o);
      if (rel.ally || rel.aff < 45 || rel.trust < 55) return 0;
      return rel.aff / 30;
    });
  }

  function partnerFor(state, r, place) {
    return weightedPick(others(state, r), o => {
      const rel = AC.rel(r, o);
      return 1 + (rel.aff + 50) / 40 + (o.loc === place ? 2 : 0) + (has(o, 'social') ? 0.6 : 0) + (rel.aff < -40 ? -3 : 0);
    });
  }

  const foodCost = (r, mods) => Math.round((r.cls === 'rich' ? 70 : 30) * mods.food);

  // ---------------------------------------------------------------
  //  تقييم الخيارات (Utility AI)
  // ---------------------------------------------------------------
  function choose(state, r, mods) {
    const p = state.T % 4;
    const t = k => (has(r, k) ? 1 : 0);
    const poorness = U.clamp(1 - r.money / 1800, 0, 1);
    const outage = AC.isActive(state, 'outage');
    const opts = [];
    const add = (action, u, target, extra) => { if (u > 0) opts.push({ action, u: u + (Math.random() - 0.5) * 0.35, target, extra }); };

    add('sleep', (100 - r.energy) / 100 * 1.2 + (p === 3 ? 1.3 : 0) + t('lazy') * 0.3 - (p === 0 ? 0.4 : 0));
    if (r.money >= foodCost(r, mods)) add('eat', (100 - r.food) / 100 * 1.5);

    if (r.job && (p < 2 || (p === 2 && has(r, 'ambitious')))) {
      let u = 0.95 + poorness * 0.6 + t('ambitious') * 0.3 - t('lazy') * 0.45 - (r.energy < 20 ? 1 : 0);
      if (outage && r.job === 'factory') u = 0.1;
      add('work', u);
    }
    if (!r.job && !r.business && p < 3 && r.age < 62) add('seekJob', 0.75 + poorness * 0.8 + t('ambitious') * 0.3 - t('lazy') * 0.35);
    if (r.business && p < 3) add('runBusiness', 1.0 + t('ambitious') * 0.3);

    add('socialize', (100 - r.social) / 100 * 0.95 + t('social') * 0.45 + mods.social + (p === 2 ? 0.3 : 0) - (p === 3 ? 0.5 : 0));
    add('relax', (100 - r.mood) / 100 * 0.6 + t('peaceful') * 0.25 + (p === 2 ? 0.1 : 0));

    if (r.money > 600 && p < 3) add('trade', 0.2 + t('ambitious') * 0.35 + t('greedy') * 0.3 + t('manip') * 0.1 + mods.trade);
    const bizCost = 4500 * (AC.isActive(state, 'crisis') ? 1.4 : 1);
    if (!r.business && r.money > bizCost + 800 && p < 3) add('startBusiness', 0.4 + t('ambitious') * 0.65 + t('greedy') * 0.2 - t('cautious') * 0.25 - t('lazy') * 0.3);

    if (r.money > 1300 && (has(r, 'empathic') || r.cls === 'rich')) {
      const f = needyFriend(state, r);
      if (f) add('lend', 0.3 + t('empathic') * 0.55 - t('greedy') * 0.4, f);
    }
    if (r.money < 160) {
      const l = lender(state, r);
      if (l && AC.totalDebt(r) < 1500) add('askLoan', 0.55 + poorness * 0.5 - t('rebel') * 0.15, l);
    }
    const debtIds = Object.keys(r.debts);
    if (debtIds.length) {
      const d = r.debts[debtIds[0]];
      if (r.money > d.amount + 250) add('repay', 0.55 + t('cautious') * 0.3 + t('peaceful') * 0.2 - t('manip') * 0.35 - t('greedy') * 0.25, byId(state, +debtIds[0]));
    }

    // نوايا مظلمة (ضمن إطار المحاكاة الدرامية)
    const night = p >= 2;
    const crimeDrive = poorness * 0.8 + t('greedy') * 0.5 + t('rebel') * 0.35 - t('peaceful') * 0.85 - t('cautious') * 0.3 - t('empathic') * 0.35
      + mods.crime + (outage && p === 3 ? 0.35 : 0) + (r.mood < 30 ? 0.2 : 0) + (night ? 0.1 : -0.15);
    if (crimeDrive > 0.35) {
      const v = pickVictim(state, r);
      if (v) add('steal', crimeDrive * 0.85, v);
    }
    const scamDrive = t('manip') * 0.6 + t('greedy') * 0.3 + poorness * 0.3 - t('peaceful') * 0.5 - t('empathic') * 0.3 + mods.crime * 0.5;
    if (scamDrive > 0.4) {
      const v = pickTrusting(state, r);
      if (v) add('scam', scamDrive * 0.8, v);
    }
    if (has(r, 'manip') || has(r, 'greedy')) {
      const s = secretOn(state, r);
      if (s) add('blackmail', 0.45 + t('greedy') * 0.2 + t('manip') * 0.2 - t('peaceful') * 0.5, byId(state, s.o), s);
    }
    if ((has(r, 'rebel') || has(r, 'greedy')) && !has(r, 'peaceful') && poorness > 0.75 && r.mood < 35 && U.chance(0.12)) {
      const rich = state.residents.filter(o => o !== r && o.status === 'free' && o.money > 6000 && !AC.rel(r, o).ally);
      if (rich.length) add('kidnap', 0.7 + mods.crime, U.pick(rich));
    }
    const g = grudgeTarget(state, r);
    if (g) {
      const aff = AC.rel(r, g).aff;
      add('confront', 0.25 + t('rebel') * 0.35 + (-aff - 45) / 100 - t('peaceful') * 0.45 - t('cautious') * 0.2, g);
    }
    const al = allyCandidate(state, r);
    if (al) add('ally', 0.3 + t('ambitious') * 0.2 + t('manip') * 0.2 + t('social') * 0.2, al);

    add('idle', 0.15);
    const allowed = r.npc ? opts.filter(o => AC.NPC_ACTIONS.includes(o.action)) : opts;
    allowed.sort((a, b) => b.u - a.u);
    return allowed[0] || { action: 'idle', u: 0 };
  }

  // ---------------------------------------------------------------
  //  تنفيذ الأفعال
  // ---------------------------------------------------------------
  function jail(state, r, ticks, reason) {
    r.status = 'jailed';
    r.statusUntil = state.T + ticks;
    r.stats.caught++;
    clampMood(r, -25);
    AC.moveTo(r, 'isolated');
    r.action = 'jailed';
    AC.addHistory(r, state, G(r, 'انحجز', 'انحجزت') + ' بسبب ' + reason);
  }

  function socialPlace(state, r) {
    if (AC.isActive(state, 'festival')) return U.chance(0.7) ? 'plaza' : 'cafe';
    const p = state.T % 4;
    if (has(r, 'peaceful') && U.chance(0.4)) return 'park';
    if (p === 2 || p === 3) return U.chance(0.65) ? 'cafe' : 'plaza';
    return U.pick(['cafe', 'plaza', 'park']);
  }

  const A = {};

  A.sleep = (state, r) => {
    AC.moveTo(r, r.home);
    r.energy = U.clamp(r.energy + 45, 0, 100);
    clampMood(r, 3);
  };

  A.eat = (state, r, o, mods) => {
    AC.moveTo(r, U.chance(0.6) ? 'cafe' : 'market');
    r.money -= foodCost(r, mods);
    r.food = U.clamp(r.food + 60, 0, 100);
    clampMood(r, 4);
  };

  A.work = (state, r, o, mods) => {
    const job = AC.JOBS[r.job];
    AC.moveTo(r, job.place);
    if (AC.isActive(state, 'outage') && r.job === 'factory') {
      clampMood(r, -4);
      AC.addHistory(r, state, G(r, 'راح', 'راحت') + ' للمصنع ولقاه واقف بسبب انقطاع الكهرباء');
      return;
    }
    const pay = Math.round(job.pay * mods.pay * (has(r, 'lazy') ? 0.85 : 1) * (has(r, 'ambitious') ? 1.1 : 1));
    r.money += pay;
    r.energy = U.clamp(r.energy - 12, 0, 100);
    clampMood(r, has(r, 'lazy') ? -5 : -2);
    if (has(r, 'lazy') && U.chance(0.03)) {
      AC.feed(state, 'eco', `${r.name} ${G(r, 'انطرد', 'انطردت')} من شغله (${job.name}) بسبب كثرة التأخير.`, [r.id]);
      AC.addHistory(r, state, G(r, 'انطرد', 'انطردت') + ' من الشغل');
      r.job = null;
      clampMood(r, -20);
    }
  };

  A.seekJob = (state, r, o, mods) => {
    const jobId = U.pick(AC.JOBS_FOR_CLASS[r.cls]);
    AC.moveTo(r, AC.JOBS[jobId].place);
    const p = 0.4 * mods.hire + (has(r, 'ambitious') ? 0.15 : 0) - (has(r, 'lazy') ? 0.15 : 0);
    if (U.chance(p)) {
      r.job = jobId;
      clampMood(r, 15);
      if (!r.npc) AC.feed(state, 'eco', `${r.name} ${G(r, 'لقى', 'لقت')} شغل جديد: ${AC.JOBS[jobId].name}.`, [r.id]);
      AC.addHistory(r, state, G(r, 'توظف', 'توظفت') + ': ' + AC.JOBS[jobId].name);
      bubble(r, G(r, 'توظفت!', 'توظفت!'));
    } else {
      clampMood(r, -5);
      AC.addHistory(r, state, G(r, 'دوّر', 'دوّرت') + ' شغل وما ' + G(r, 'لقى', 'لقت'));
    }
  };

  A.runBusiness = (state, r, o, mods) => {
    AC.moveTo(r, U.chance(0.7) ? 'market' : 'plaza');
    const b = r.business;
    r.money += Math.round(b.income * 0.25 * mods.biz * U.rand(0.5, 1.5));
    const drift = AC.isActive(state, 'crisis') ? U.rand(-0.06, 0.02) : U.rand(-0.025, 0.03) + (has(r, 'ambitious') ? 0.008 : 0);
    b.value = Math.round(b.value * (1 + drift));
    b.income = Math.round(b.value * 0.022);
    r.energy = U.clamp(r.energy - 8, 0, 100);
  };

  A.socialize = (state, r) => {
    const place = socialPlace(state, r);
    const p = partnerFor(state, r, place);
    AC.moveTo(r, place, p && p.loc === place ? p : null);
    r.social = U.clamp(r.social + 35, 0, 100);
    clampMood(r, 6);
    if (!p) return;
    p.social = U.clamp(p.social + 20, 0, 100);
    const before = AC.rel(r, p).aff;
    if ((has(r, 'rebel') && has(p, 'rebel') && U.chance(0.3)) || U.chance(0.06)) {
      AC.adjustRel(r, p, { aff: -12 }); AC.adjustRel(p, r, { aff: -12 });
      AC.feed(state, 'social', `${r.name} و${p.name} اختلفوا في ${AC.PLACES[place].name} وتعالت الأصوات.`, [r.id, p.id]);
      AC.addHistory(r, state, G(r, 'اختلف', 'اختلفت') + ' مع ' + p.name);
      AC.addHistory(p, state, G(p, 'اختلف', 'اختلفت') + ' مع ' + r.name);
      bubble(r, 'ما أتفق معك!');
      return;
    }
    const d = U.randInt(4, 14) + (has(r, 'social') ? 3 : 0) + (has(p, 'social') ? 3 : 0);
    AC.adjustRel(r, p, { aff: d, trust: 3 });
    AC.adjustRel(p, r, { aff: d, trust: has(r, 'manip') ? 9 : 3 });
    const after = AC.rel(r, p).aff;
    bubble(r, 'هلا ' + p.name);
    if (before < 30 && after >= 30 && !AC.rel(r, p).friend) {
      AC.rel(r, p).friend = true; AC.rel(p, r).friend = true;
      const e = AC.feed(state, 'rel', `${r.name} و${p.name} صاروا أصدقاء بعد سوالف طويلة في ${AC.PLACES[place].name}.`, [r.id, p.id]);
      AC.addHistory(r, state, 'صار بينه وبين ' + p.name + ' صداقة');
      AC.addHistory(p, state, 'صار بينه وبين ' + r.name + ' صداقة');
      major(state, e, r, p);
    } else if (before < 65 && after >= 65) {
      AC.feed(state, 'rel', `الصداقة بين ${r.name} و${p.name} صارت قوية جداً.`, [r.id, p.id]);
    }
    // نقل الأسرار والإشاعات
    const sec = r.memory.find(m => m.type === 'witness' || (m.type === 'robbed' && m.o));
    if (sec && AC.rel(r, p).aff > 30 && U.chance(0.3)) {
      const culprit = byId(state, sec.o);
      if (culprit && culprit !== p && !p.memory.some(m => m.type === 'knowsCrime' && m.o === culprit.id)) {
        AC.remember(p, state, 'knowsCrime', culprit.id, -1);
        AC.adjustRel(p, culprit, { aff: -15, trust: -20 });
        AC.feed(state, 'social', `${r.name} ${G(r, 'همس', 'همست')} لـ${p.name} بسر عن ${culprit.name}... والكلام بدأ ينتشر.`, [r.id, p.id, culprit.id]);
      }
    }
  };

  A.relax = (state, r) => {
    AC.moveTo(r, 'park');
    clampMood(r, 12);
    r.energy = U.clamp(r.energy + 5, 0, 100);
  };

  A.idle = (state, r) => {
    AC.moveTo(r, U.pick(['plaza', 'park', 'market', r.home]));
  };

  A.trade = (state, r, o, mods) => {
    const partner = weightedPick(others(state, r), x => (x.money > 800 && AC.rel(r, x).aff > -30) ? x.money / 2000 + (AC.rel(r, x).trust / 40) : 0);
    AC.moveTo(r, U.chance(0.5) ? 'market' : 'plaza', partner && partner.loc !== r.loc ? null : partner);
    if (!partner) return;
    const size = Math.round(Math.min(r.money * U.rand(0.08, 0.2), partner.money * 0.2));
    if (size < 80) return;
    const pSuccess = 0.48 + (has(r, 'ambitious') ? 0.1 : 0) + mods.trade + (has(r, 'cautious') ? 0.05 : 0) + (AC.rel(r, partner).ally ? 0.15 : 0);
    r.stats.deals++;
    if (U.chance(pSuccess)) {
      const g1 = Math.round(size * U.rand(0.15, 0.45)), g2 = Math.round(size * U.rand(0, 0.25));
      r.money += g1; partner.money += g2;
      AC.adjustRel(r, partner, { aff: 6, trust: 8 }); AC.adjustRel(partner, r, { aff: 6, trust: 8 });
      AC.feed(state, 'eco', `${r.name} ${G(r, 'عقد', 'عقدت')} صفقة ناجحة مع ${partner.name} و${G(r, 'ربح', 'ربحت')} ${U.money(g1)} ريال.`, [r.id, partner.id]);
      AC.addHistory(r, state, G(r, 'ربح', 'ربحت') + ' ' + U.money(g1) + ' من صفقة مع ' + partner.name);
      bubble(r, '+' + U.money(g1));
    } else {
      const loss = Math.round(size * U.rand(0.2, 0.5));
      r.money -= loss;
      AC.adjustRel(r, partner, { trust: -6 });
      AC.feed(state, 'eco', `صفقة ${r.name} مع ${partner.name} خسرت، وراح ${G(r, 'عليه', 'عليها')} ${U.money(loss)} ريال.`, [r.id, partner.id]);
      AC.addHistory(r, state, G(r, 'خسر', 'خسرت') + ' ' + U.money(loss) + ' في صفقة');
      clampMood(r, -8);
    }
  };

  A.startBusiness = (state, r) => {
    const cost = Math.round(U.randInt(4000, 7000) * (AC.isActive(state, 'crisis') ? 1.3 : 1));
    if (r.money < cost) return A.idle(state, r);
    const name = U.pick(AC.BUSINESS_NAMES);
    r.money -= cost;
    r.business = { name, value: cost, income: Math.round(cost * 0.022) };
    AC.moveTo(r, 'market');
    clampMood(r, 18);
    const e = AC.feed(state, 'eco', `${r.name} ${G(r, 'افتتح', 'افتتحت')} ${G(r, 'مشروعه', 'مشروعها')} الخاص «${name}» برأس مال ${U.money(cost)} ريال.`, [r.id]);
    AC.addHistory(r, state, G(r, 'افتتح', 'افتتحت') + ' ' + name);
    bubble(r, 'افتتحت مشروعي!');
    major(state, e, r, null);
  };

  A.lend = (state, r, t) => {
    if (!t || t.status !== 'free') return A.idle(state, r);
    AC.moveTo(r, t.loc, t);
    const gift = r.cls === 'rich' && has(r, 'empathic') && U.chance(0.5);
    const amount = Math.round(Math.min(r.money * 0.12, gift ? 600 : 900));
    r.money -= amount; t.money += amount;
    AC.adjustRel(r, t, { aff: 10, trust: 8 }); AC.adjustRel(t, r, { aff: 18, trust: 12 });
    if (gift) {
      AC.feed(state, 'social', `${r.name} ${G(r, 'تبرّع', 'تبرّعت')} لـ${t.name} بـ${U.money(amount)} ريال بدون مقابل.`, [r.id, t.id]);
      AC.addHistory(t, state, G(t, 'استلم', 'استلمت') + ' مساعدة من ' + r.name);
    } else {
      const d = t.debts[r.id] || { amount: 0, T: state.T };
      d.amount += amount; d.T = state.T;
      t.debts[r.id] = d;
      AC.feed(state, 'eco', `${r.name} ${G(r, 'سلّف', 'سلّفت')} ${t.name} ${U.money(amount)} ريال.`, [r.id, t.id]);
      AC.addHistory(t, state, G(t, 'تسلّف', 'تسلّفت') + ' ' + U.money(amount) + ' من ' + r.name);
    }
    AC.addHistory(r, state, (gift ? G(r, 'ساعد ', 'ساعدت ') : G(r, 'سلّف ', 'سلّفت ')) + t.name);
    bubble(r, 'خذ، الله يعينك');
  };

  A.askLoan = (state, r, l) => {
    if (!l || l.status !== 'free') return A.idle(state, r);
    AC.moveTo(r, l.loc, l);
    const back = AC.rel(l, r);
    const amount = U.randInt(250, 700);
    if (back.trust > 38 && (has(l, 'empathic') || back.aff > 25) && l.money > amount * 2 && !has(l, 'greedy')) {
      l.money -= amount; r.money += amount;
      const d = r.debts[l.id] || { amount: 0, T: state.T };
      d.amount += amount; d.T = state.T; r.debts[l.id] = d;
      AC.adjustRel(r, l, { aff: 12, trust: 6 });
      AC.feed(state, 'eco', `${l.name} ${G(l, 'وافق', 'وافقت')} ${G(l, 'يسلّف', 'تسلّف')} ${r.name} ${U.money(amount)} ريال.`, [r.id, l.id]);
      AC.addHistory(r, state, G(r, 'تسلّف', 'تسلّفت') + ' من ' + l.name);
    } else {
      AC.adjustRel(r, l, { aff: -8 });
      clampMood(r, -6);
      AC.feed(state, 'social', `${r.name} ${G(r, 'طلب', 'طلبت')} سلفة من ${l.name}، لكن ${l.name} ${G(l, 'رفض', 'رفضت')}.`, [r.id, l.id]);
      AC.addHistory(r, state, l.name + ' ' + G(l, 'رفض', 'رفضت') + ' السلفة');
    }
  };

  A.repay = (state, r, c) => {
    if (!c) return A.idle(state, r);
    const d = r.debts[c.id];
    if (!d) return;
    AC.moveTo(r, c.loc, c.status === 'free' ? c : null);
    r.money -= d.amount; c.money += d.amount;
    delete r.debts[c.id];
    AC.adjustRel(c, r, { aff: 8, trust: 15 });
    AC.feed(state, 'eco', `${r.name} ${G(r, 'سدد', 'سددت')} دينه لـ${c.name} (${U.money(d.amount)} ريال).`.replace('دينه', G(r, 'دينه', 'دينها')), [r.id, c.id]);
    AC.addHistory(r, state, G(r, 'سدد', 'سددت') + ' الدين لـ' + c.name);
  };

  A.steal = (state, r, t, mods) => {
    if (!t || t.status !== 'free') return A.idle(state, r);
    AC.moveTo(r, t.loc, t);
    const p = state.T % 4;
    const outageNight = AC.isActive(state, 'outage') && p === 3;
    const success = U.chance(0.55 + (has(r, 'cautious') ? 0.1 : 0) + (p === 3 ? 0.1 : 0) - (has(t, 'cautious') ? 0.2 : 0) + (outageNight ? 0.15 : 0));
    const noticed = U.chance(success ? 0.45 : 0.8);
    const caught = U.chance(U.clamp(0.22 + mods.catch - (has(r, 'cautious') ? 0.1 : 0) + (success ? 0 : 0.15) - (outageNight ? 0.12 : 0), 0.05, 0.9));
    const amount = Math.max(20, Math.round(Math.min(t.money * U.rand(0.1, 0.3), 3500)));
    r.stats.crimes++;
    bubble(r, '...');
    let e;
    if (success) {
      t.money -= amount; r.money += amount;
      clampMood(t, -15);
      AC.remember(t, state, 'robbed', noticed ? r.id : null, -1, { amount });
      AC.addHistory(t, state, 'انسرق ' + G(t, 'منه', 'منها') + ' ' + U.money(amount) + (noticed ? ' على يد ' + r.name : ''));
      AC.addHistory(r, state, G(r, 'سرق', 'سرقت') + ' ' + U.money(amount) + ' من ' + t.name);
      if (noticed) AC.adjustRel(t, r, { aff: -55, trust: -50, fear: 10 });
      e = AC.feed(state, 'crime', `${r.name} ${G(r, 'سرق', 'سرقت')} ${U.money(amount)} ريال من ${t.name}` + (noticed ? ` و${t.name} ${G(t, 'شاف', 'شافت')}${G(r, 'ه', 'ها')} ${G(r, 'وهو يهرب', 'وهي تهرب')}!` : ' وما أحد انتبه.'), [r.id, t.id]);
      const w = state.residents.find(o => o !== r && o !== t && o.status === 'free' && o.loc === r.loc && U.chance(0.35));
      if (w) {
        AC.remember(w, state, 'witness', r.id, -1);
        AC.adjustRel(w, r, { aff: -10, trust: -20 });
        AC.addHistory(w, state, G(w, 'شاف', 'شافت') + ' ' + r.name + ' ' + G(r, 'يسرق', 'تسرق') + ' ' + t.name);
        AC.feed(state, 'crime', `${w.name} ${G(w, 'شاف', 'شافت')} كل شيء... و${G(w, 'صار يعرف', 'صارت تعرف')} سر ${r.name}.`, [w.id, r.id]);
      }
    } else {
      if (noticed) AC.adjustRel(t, r, { aff: -35, trust: -30 });
      AC.addHistory(r, state, G(r, 'حاول يسرق ', 'حاولت تسرق ') + t.name + G(r, ' وفشل', ' وفشلت'));
      e = AC.feed(state, 'crime', `${r.name} ${G(r, 'حاول يسرق', 'حاولت تسرق')} ${t.name} لكن المحاولة فشلت.`, [r.id, t.id]);
    }
    if (caught) {
      if (success) { r.money -= amount; t.money += amount; }
      r.money = Math.max(0, r.money - 200);
      jail(state, r, U.randInt(4, 8), 'السرقة');
      AC.adjustRel(t, r, { aff: -20 });
      AC.feed(state, 'crime', `الشرطة قبضت على ${r.name}! رجعت الفلوس لـ${t.name} و${G(r, 'انحجز', 'انحجزت')} ${r.name}.`, [r.id, t.id]);
    }
    major(state, e, r, t);
  };

  A.scam = (state, r, t) => {
    if (!t || t.status !== 'free') return A.idle(state, r);
    AC.moveTo(r, t.loc, t);
    const success = U.chance(0.55 + (has(r, 'manip') ? 0.15 : 0) - (has(t, 'cautious') ? 0.25 : 0));
    r.stats.crimes++;
    if (success) {
      const amount = Math.max(50, Math.round(Math.min(t.money * U.rand(0.15, 0.3), 3000)));
      t.money -= amount; r.money += amount;
      AC.adjustRel(t, r, { trust: 5 });
      AC.addHistory(r, state, G(r, 'نصب', 'نصبت') + ' على ' + t.name + ' بـ' + U.money(amount));
      AC.addHistory(t, state, G(t, 'دخل', 'دخلت') + ' صفقة مع ' + r.name + ' (' + G(t, 'خسر', 'خسرت') + ' ' + U.money(amount) + ')');
      const e = AC.feed(state, 'crime', `${r.name} ${G(r, 'أقنع', 'أقنعت')} ${t.name} بصفقة وهمية ${G(r, 'وأخذ', 'وأخذت')} ${U.money(amount)} ريال... و${t.name} ما ${G(t, 'يدري', 'تدري')} للحين.`, [r.id, t.id]);
      if (U.chance(0.65)) state.scheduled.push({ T: state.T + U.randInt(3, 7), kind: 'scamFound', a: r.id, b: t.id, amount });
      bubble(r, G(t, 'ثق فيني!', 'ثقي فيني!'));
      major(state, e, r, t);
    } else {
      AC.adjustRel(t, r, { trust: -30, aff: -10 });
      AC.feed(state, 'social', `${t.name} ${G(t, 'شك', 'شكت')} في كلام ${r.name} ${G(t, 'ورفض', 'ورفضت')} الصفقة المشبوهة.`, [r.id, t.id]);
      AC.addHistory(r, state, t.name + ' ' + G(t, 'كشف', 'كشفت') + ' محاولة الاحتيال');
    }
  };

  A.blackmail = (state, r, t, mods, secret) => {
    if (!t || t.status !== 'free') return A.idle(state, r);
    AC.moveTo(r, t.loc, t);
    secret.x = Object.assign({}, secret.x || {}, { used: true });
    const demand = Math.max(100, Math.round(Math.min(t.money * U.rand(0.2, 0.35), 2500)));
    const pays = has(t, 'cautious') || AC.rel(t, r).fear > 30 || U.chance(0.5);
    r.stats.crimes++;
    let e;
    if (pays && t.money >= demand) {
      t.money -= demand; r.money += demand;
      AC.adjustRel(t, r, { fear: 30, aff: -50, trust: -40 });
      e = AC.feed(state, 'crime', `${r.name} ${G(r, 'ابتز', 'ابتزت')} ${t.name} بسر ${G(r, 'يعرفه', 'تعرفه')}، و${t.name} ${G(t, 'دفع', 'دفعت')} ${U.money(demand)} ريال عشان السر ما ينكشف.`, [r.id, t.id]);
      AC.addHistory(r, state, G(r, 'ابتز ', 'ابتزت ') + t.name);
      AC.addHistory(t, state, G(t, 'تعرض', 'تعرضت') + ' للابتزاز من ' + r.name);
      bubble(r, 'سرك عندي...');
    } else if (U.chance(0.5 + mods.catch)) {
      jail(state, r, 4, 'الابتزاز');
      e = AC.feed(state, 'crime', `${t.name} ${G(t, 'رفض', 'رفضت')} ابتزاز ${r.name} ${G(t, 'وبلّغ', 'وبلّغت')} الشرطة، و${G(r, 'انحجز', 'انحجزت')} ${r.name}.`, [r.id, t.id]);
    } else {
      AC.adjustRel(t, r, { aff: -60 }); AC.adjustRel(r, t, { aff: -40 });
      e = AC.feed(state, 'crime', `${t.name} ${G(t, 'رفض يدفع', 'رفضت تدفع')} لـ${r.name}، وصارت بينهم عداوة مكشوفة.`, [r.id, t.id]);
    }
    major(state, e, r, t);
  };

  A.kidnap = (state, r, t, mods) => {
    if (!t || t.status !== 'free') return A.idle(state, r);
    AC.moveTo(r, t.loc, t);
    r.stats.crimes++;
    let e;
    if (U.chance(0.5 - (has(t, 'cautious') ? 0.2 : 0) - mods.catch * 0.5)) {
      const until = state.T + U.randInt(2, 4);
      t.status = 'held'; t.statusUntil = until; t.heldBy = r.id; t.action = 'held';
      AC.moveTo(t, 'isolated');
      r.status = 'hiding'; r.statusUntil = until; r.action = 'kidnap';
      AC.moveTo(r, 'isolated');
      state.scheduled.push({ T: until, kind: 'release', a: r.id, b: t.id });
      e = AC.feed(state, 'crime', `حدث صادم: ${r.name} ${G(r, 'اختطف', 'اختطفت')} ${t.name} ${G(r, 'واحتجز', 'واحتجزت')}${G(t, 'ه', 'ها')} في المستودع المعزول، ${G(r, 'وطالب', 'وطالبت')} بفدية!`, [r.id, t.id]);
      AC.addHistory(r, state, G(r, 'اختطف ', 'اختطفت ') + t.name);
      AC.addHistory(t, state, G(t, 'اختُطف', 'اختُطفت') + ' على يد ' + r.name);
      state.residents.forEach(o => { if (o !== r && o !== t) clampMood(o, -5); });
    } else {
      AC.adjustRel(t, r, { fear: 40, aff: -80, trust: -60 });
      AC.remember(t, state, 'attacked', r.id, -1);
      e = AC.feed(state, 'crime', `${r.name} ${G(r, 'حاول يخطف', 'حاولت تخطف')} ${t.name}، لكن ${t.name} ${G(t, 'أفلت وهرب', 'أفلتت وهربت')}.`, [r.id, t.id]);
      if (U.chance(0.6 + mods.catch)) {
        jail(state, r, 8, 'محاولة الخطف');
        AC.feed(state, 'crime', `الشرطة لاحقت ${r.name} وقبضت ${G(r, 'عليه', 'عليها')}.`, [r.id]);
      }
    }
    major(state, e, r, t);
  };

  A.confront = (state, r, t, mods) => {
    if (!t || t.status !== 'free') return A.idle(state, r);
    AC.moveTo(r, t.loc, t);
    AC.rel(r, t).lastConf = state.T;
    AC.rel(t, r).lastConf = state.T;
    bubble(r, t.name + '!!');
    const peace = has(r, 'peaceful') || has(t, 'peaceful') || has(t, 'empathic');
    const roll = Math.random();
    let e;
    if (roll < (peace ? 0.4 : 0.18)) {
      AC.adjustRel(r, t, { aff: 45, trust: 10 }); AC.adjustRel(t, r, { aff: 40, trust: 10 });
      e = AC.feed(state, 'rel', `${r.name} ${G(r, 'واجه', 'واجهت')} ${t.name}، لكن بعد كلام طويل تصالحوا وفتحوا صفحة جديدة.`, [r.id, t.id]);
      AC.addHistory(r, state, G(r, 'تصالح', 'تصالحت') + ' مع ' + t.name); AC.addHistory(t, state, G(t, 'تصالح', 'تصالحت') + ' مع ' + r.name);
    } else if (roll < 0.75) {
      AC.adjustRel(r, t, { aff: 6 }); AC.adjustRel(t, r, { aff: -12 });
      clampMood(r, -6); clampMood(t, -8);
      e = AC.feed(state, 'crime', `نزاع حاد بين ${r.name} و${t.name} في ${AC.PLACES[r.loc].name}، والناس تفرّجوا.`, [r.id, t.id]);
      AC.addHistory(r, state, G(r, 'تهاوش', 'تهاوشت') + ' مع ' + t.name); AC.addHistory(t, state, G(t, 'تهاوش', 'تهاوشت') + ' مع ' + r.name);
    } else {
      [r, t].forEach(x => { x.energy = U.clamp(x.energy - 30, 0, 100); clampMood(x, -15); });
      AC.adjustRel(r, t, { aff: 4 }); AC.adjustRel(t, r, { aff: -20, fear: 15 });
      e = AC.feed(state, 'crime', `المواجهة بين ${r.name} و${t.name} تحولت لشجار، وتدخل الناس يفكونهم.`, [r.id, t.id]);
      AC.addHistory(r, state, G(r, 'تشاجر', 'تشاجرت') + ' مع ' + t.name); AC.addHistory(t, state, G(t, 'تشاجر', 'تشاجرت') + ' مع ' + r.name);
      if (U.chance(0.3 + mods.catch)) {
        jail(state, r, 2, 'الشجار'); jail(state, t, 2, 'الشجار');
        AC.feed(state, 'crime', `الشرطة حجزت ${r.name} و${t.name} نص يوم بسبب الشجار.`, [r.id, t.id]);
      }
    }
    for (const id in r.rel) {
      if (r.rel[id].ally) { const al = byId(state, +id); if (al && al !== t) AC.adjustRel(al, t, { aff: -10 }); }
    }
    major(state, e, r, t);
  };

  A.ally = (state, r, t) => {
    if (!t || t.status !== 'free') return A.idle(state, r);
    AC.moveTo(r, t.loc, t);
    const back = AC.rel(t, r);
    if (back.aff > 35 && back.trust > 45) {
      AC.rel(r, t).ally = true; back.ally = true;
      AC.adjustRel(r, t, { trust: 10 }); AC.adjustRel(t, r, { trust: 10 });
      const e = AC.feed(state, 'rel', `تحالف جديد: ${r.name} و${t.name} اتفقوا يوقفون مع بعض في كل شيء.`, [r.id, t.id]);
      AC.addHistory(r, state, G(r, 'تحالف', 'تحالفت') + ' مع ' + t.name); AC.addHistory(t, state, G(t, 'تحالف', 'تحالفت') + ' مع ' + r.name);
      bubble(r, 'إحنا فريق');
      major(state, e, r, t);
    } else {
      AC.adjustRel(r, t, { aff: -4 });
      AC.addHistory(r, state, G(r, 'عرض', 'عرضت') + ' تحالف على ' + t.name + ' وما ' + G(t, 'وافق', 'وافقت'));
    }
  };

  // ---------------------------------------------------------------
  //  التحديث اليومي (كل صباح)
  // ---------------------------------------------------------------
  const LIVING = { poor: 45, middle: 150, rich: 450 };

  function daily(state, mods) {
    state.stats.crimesToday = 0;
    state.residents.forEach(r => {
      // النسيان والتسامح مع الوقت
      for (const id in r.rel) {
        const rel = r.rel[id];
        if (rel.aff < 0) rel.aff = Math.min(0, rel.aff + (has(r, 'peaceful') || has(r, 'empathic') ? 4 : 2));
        if (rel.fear > 0) rel.fear = Math.max(0, rel.fear - 3);
      }
      if (r.status === 'held') return;
      const cost = Math.round(LIVING[r.cls] * mods.living);
      if (r.money >= cost) r.money -= cost;
      else {
        r.money = 0;
        clampMood(r, -12);
        AC.addHistory(r, state, 'ما ' + G(r, 'قدر يدفع', 'قدرت تدفع') + ' مصاريف المعيشة');
      }
      if (r.business) {
        const b = r.business;
        r.money += Math.round(b.income * mods.biz * U.rand(0.6, 1.4));
        if (AC.isActive(state, 'crisis')) b.value = Math.round(b.value * U.rand(0.88, 1.0));
        if (b.value < 1800 || (AC.isActive(state, 'crisis') && U.chance(0.05))) {
          const e = AC.feed(state, 'eco', `${r.name} ${G(r, 'أعلن', 'أعلنت')} إفلاس ${G(r, 'مشروعه', 'مشروعها')} «${b.name}».`, [r.id]);
          AC.addHistory(r, state, G(r, 'أفلس', 'أفلست') + ' مشروع ' + b.name);
          r.business = null;
          clampMood(r, -30);
          major(state, e, r, null);
        }
      } else if (r.cls === 'rich') r.money += 300;
      if (r.age >= 60 && !r.job) r.money += 110;
      if (r.job && mods.jobLoss && U.chance(mods.jobLoss)) {
        AC.feed(state, 'eco', `بسبب الأزمة، ${r.name} ${G(r, 'فقد', 'فقدت')} الوظيفة (${AC.JOBS[r.job].name}).`, [r.id]);
        AC.addHistory(r, state, G(r, 'فقد', 'فقدت') + ' الوظيفة بسبب الأزمة');
        r.job = null;
        clampMood(r, -18);
      }
      // الديون المتأخرة
      for (const cid in r.debts) {
        const d = r.debts[cid];
        if (state.T - d.T > 12) {
          const c = byId(state, +cid);
          if (c) { AC.adjustRel(c, r, { aff: -6, trust: -10 }); if (U.chance(0.2)) AC.feed(state, 'eco', `${c.name} ${G(c, 'بدأ يتضايق', 'بدأت تتضايق')} من تأخر ${r.name} في سداد الدين.`, [c.id, r.id]); }
        }
      }
      // تغيّر الطبقة
      const old = r.cls;
      if (r.cls === 'poor' && r.money > 3000) r.cls = 'middle';
      else if (r.cls === 'middle' && r.money > 22000) r.cls = 'rich';
      else if (r.cls === 'middle' && r.money < 300 && !r.business) r.cls = 'poor';
      else if (r.cls === 'rich' && r.money < 6000 && !r.business) r.cls = 'middle';
      if (old !== r.cls && !r.npc) {
        r.home = AC.HOME_BY_CLASS[r.cls];
        const order = ['poor', 'middle', 'rich'];
        const up = order.indexOf(r.cls) > order.indexOf(old);
        const clsName = { poor: 'الفقيرة', middle: 'المتوسطة', rich: 'الغنية' }[r.cls];
        const e = AC.feed(state, 'eco', up
          ? `${r.name} ${G(r, 'صعد', 'صعدت')} للطبقة ${clsName} ${G(r, 'وانتقل', 'وانتقلت')} لـ${AC.PLACES[r.home].name}!`
          : `${r.name} ${G(r, 'نزل', 'نزلت')} للطبقة ${clsName} ${G(r, 'واضطر ينتقل', 'واضطرت تنتقل')} لـ${AC.PLACES[r.home].name}.`, [r.id]);
        AC.addHistory(r, state, up ? G(r, 'صعد طبقة وانتقل', 'صعدت طبقة وانتقلت') : G(r, 'نزل طبقة وانتقل', 'نزلت طبقة وانتقلت'));
        clampMood(r, up ? 20 : -20);
        major(state, e, r, null);
      }
    });
  }

  // ---------------------------------------------------------------
  //  المهام المؤجلة (اكتشاف احتيال، إطلاق مخطوف)
  // ---------------------------------------------------------------
  function scheduled(state, mods) {
    const due = state.scheduled.filter(s => s.T <= state.T);
    state.scheduled = state.scheduled.filter(s => s.T > state.T);
    due.forEach(s => {
      const a = byId(state, s.a), b = byId(state, s.b);
      if (!a || !b) return;
      if (s.kind === 'scamFound') {
        AC.adjustRel(b, a, { aff: -70, trust: -80 });
        AC.remember(b, state, 'scammed', a.id, -1, { amount: s.amount });
        AC.addHistory(b, state, G(b, 'اكتشف', 'اكتشفت') + ' إن ' + a.name + ' ' + G(a, 'نصب', 'نصبت') + ' ' + G(b, 'عليه', 'عليها'));
        const e = AC.feed(state, 'crime', `${b.name} ${G(b, 'اكتشف', 'اكتشفت')} إن ${a.name} ${G(a, 'نصب', 'نصبت')} ${G(b, 'عليه', 'عليها')} بـ${U.money(s.amount)} ريال! الغضب واضح.`, [b.id, a.id]);
        major(state, e, b, a);
      } else if (s.kind === 'release') {
        b.status = 'free'; b.heldBy = null;
        AC.moveTo(b, b.home);
        if (U.chance(0.4 + mods.catch)) {
          a.status = 'free';
          jail(state, a, 12, 'الخطف');
          AC.feed(state, 'crime', `الشرطة داهمت المستودع وحررت ${b.name}، وقبضت على ${a.name}.`, [a.id, b.id]);
        } else {
          const ransom = Math.round(Math.min(b.money * 0.35, 8000));
          b.money -= ransom; a.money += ransom;
          a.status = 'free';
          AC.moveTo(a, a.home);
          AC.feed(state, 'crime', `${b.name} ${G(b, 'رجع لبيته', 'رجعت لبيتها')} بعد ما دُفعت فدية ${U.money(ransom)} ريال لـ${a.name}.`, [a.id, b.id]);
        }
        AC.adjustRel(b, a, { fear: 60, aff: -90, trust: -90 });
        AC.remember(b, state, 'kidnapped', a.id, -1);
        clampMood(b, -35);
      }
    });
  }

  // ---------------------------------------------------------------
  //  دورة زمنية كاملة
  // ---------------------------------------------------------------
  AC.tick = function (state) {
    const mods = AC.mods(state);
    const period = state.T % 4;
    AC.expireEvents(state);
    if (period === 0) daily(state, mods);
    scheduled(state, mods);

    state.residents.forEach(r => {
      if ((r.status === 'jailed' || r.status === 'hiding') && state.T >= r.statusUntil) {
        const wasJailed = r.status === 'jailed';
        r.status = 'free';
        AC.moveTo(r, r.home);
        if (wasJailed) {
          AC.feed(state, 'crime', `${r.name} ${G(r, 'خرج', 'خرجت')} من الاحتجاز.`, [r.id]);
          AC.addHistory(r, state, G(r, 'خرج', 'خرجت') + ' من الاحتجاز');
        }
      }
    });

    const order = state.residents.slice().sort(() => Math.random() - 0.5);
    order.forEach(r => {
      if (r.status !== 'free') {
        r.action = r.status === 'held' ? 'held' : (r.status === 'hiding' ? 'kidnap' : 'jailed');
        r.thought = AC.makeThought(r, r.action);
        return;
      }
      r.food = U.clamp(r.food - 16, 0, 100);
      r.social = U.clamp(r.social - 7, 0, 100);
      r.energy = U.clamp(r.energy - 9, 0, 100);
      if (r.food < 20) r.mood -= 6;
      if (r.energy < 15) r.mood -= 5;
      if (r.social < 20) r.mood -= 3;
      r.mood += (55 - r.mood) * 0.05;
      r.mood = U.clamp(Math.round(r.mood), 0, 100);

      const c = choose(state, r, mods);
      r.action = c.action;
      r.target = c.target ? c.target.id : null;
      r.thought = AC.makeThought(r, c.action, c.target);
      r.aiThought = null;
      (A[c.action] || A.idle)(state, r, c.target, mods, c.extra);
      if (['steal', 'scam', 'blackmail', 'kidnap'].includes(c.action)) state.stats.crimesToday++;
      if (['steal', 'scam', 'blackmail', 'kidnap', 'confront'].includes(c.action)) state.stats.crimesTotal++;
      r.money = Math.max(0, Math.round(r.money));
    });

    state.T++;
  };
})();
