// =====================================================================
//  sprites.js — رسم المدينة بالبكسل + الشخصيات + الإضاءة
// =====================================================================
window.AC = window.AC || {};

AC.gfx = (function () {
  const W = AC.WORLD_W, H = AC.WORLD_H;
  let bg, g, wc, wx;
  const wins = [], lamps = [];
  let lit = [];
  const spriteCache = new Map();

  function sh(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const R = Math.min(255, Math.round(((n >> 16) & 255) * f));
    const G = Math.min(255, Math.round(((n >> 8) & 255) * f));
    const B = Math.min(255, Math.round((n & 255) * f));
    return 'rgb(' + R + ',' + G + ',' + B + ')';
  }

  // =================================================================
  //  الخلفية الثابتة (تُرسم مرة وحدة)
  // =================================================================
  function buildBackground() {
    bg = document.createElement('canvas'); bg.width = W; bg.height = H; g = bg.getContext('2d');
    let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const r = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const circ = (c, cx, cy, rad) => { for (let y = -rad; y <= rad; y++) { const w = Math.floor(Math.sqrt(rad * rad - y * y)); r(c, cx - w, cy + y, 2 * w + 1, 1); } };
    const ell = (c, cx, cy, rx, ry) => { for (let y = -ry; y <= ry; y++) { const w = Math.floor(rx * Math.sqrt(1 - (y * y) / (ry * ry))); r(c, cx - w, cy + y, 2 * w + 1, 1); } };

    r('#5d9e43', 0, 0, W, H);
    r('#4a4c54', 0, 68, W, 17); r('#4a4c54', 0, 149, W, 17); r('#4a4c54', 108, 0, 17, H); r('#4a4c54', 228, 0, 17, H);
    for (let i = 0; i < 1100; i++) r('rgba(0,0,0,0.08)', Math.floor(rnd() * W), Math.floor(rnd() * H), 1, 1);
    for (const ry of [68, 149]) { r('rgba(255,255,255,0.35)', 0, ry + 1, W, 1); r('rgba(255,255,255,0.35)', 0, ry + 15, W, 1); for (let x = 0; x < W; x += 8) { if ((x > 100 && x < 132) || (x > 220 && x < 252)) continue; r('#e2c044', x, ry + 8, 4, 1); } }
    for (const rx of [108, 228]) { r('rgba(255,255,255,0.35)', rx + 1, 0, 1, H); r('rgba(255,255,255,0.35)', rx + 15, 0, 1, H); for (let y = 0; y < H; y += 8) { if ((y > 60 && y < 92) || (y > 141 && y < 173)) continue; r('#e2c044', rx + 8, y, 1, 4); } }
    for (const ry of [68, 149]) for (const rx of [108, 228]) {
      r('#4a4c54', rx, ry, 17, 17);
      for (let y = ry + 1; y < ry + 16; y += 2) { r('#ececec', rx - 7, y, 5, 1); r('#ececec', rx + 19, y, 5, 1); }
      for (let x = rx + 1; x < rx + 16; x += 2) { r('#ececec', x, ry - 7, 1, 5); r('#ececec', x, ry + 19, 1, 5); }
    }
    r('#3a3c44', 112, 86, 8, 3); r('#3a3c44', 232, 165, 8, 3);
    const cols = [[0, 108], [125, 228], [245, 340]], rows = [[0, 68], [85, 149], [166, 220]];
    for (const [y0, y1] of rows) for (const [x0, x1] of cols) {
      r('#b9b5aa', x0, y0, x1 - x0, y1 - y0);
      for (let x = x0; x < x1; x += 6) r('#aaa69b', x, y0, 1, y1 - y0);
      for (let y = y0; y < y1; y += 6) r('#aaa69b', x0, y, x1 - x0, 1);
      r('#dcd8ce', x0, y0, x1 - x0, 1); r('#dcd8ce', x0, y1 - 1, x1 - x0, 1); r('#dcd8ce', x0, y0, 1, y1 - y0); r('#dcd8ce', x1 - 1, y0, 1, y1 - y0);
    }
    function tree(x, y, pink) {
      ell('rgba(0,0,0,0.22)', x + 2, y + 7, 7, 2); r('#6b4423', x - 1, y + 3, 3, 5); r('#4e3018', x + 1, y + 3, 1, 5);
      const c = pink ? ['#a8547a', '#d77fa6', '#f6c2d8'] : ['#2a6526', '#3c8634', '#66b450'];
      circ(c[0], x, y, 6); circ(c[1], x - 1, y - 1, 5); circ(c[2], x - 3, y - 3, 1); r(c[2], x - 2, y - 4, 2, 1);
    }
    function bld(x, y, w, rh, fh, o) {
      r('rgba(0,0,0,0.18)', x + w, y + 4, 3, rh + fh - 2);
      r(o.roof, x, y, w, rh); r(sh(o.roof, 1.15), x, y, w, 1); r(sh(o.roof, 0.78), x, y + rh - 2, w, 2);
      if (o.garden) { r('#4f8f3a', x + 2, y + 2, w - 4, rh - 5); for (let i = 0; i < 16; i++) r(rnd() < 0.5 ? '#76b852' : '#e86a9a', x + 3 + Math.floor(rnd() * (w - 6)), y + 3 + Math.floor(rnd() * (rh - 7)), 1, 1); }
      else if (!o.noac) {
        r('#c9cbd0', x + 3, y + 3, 5, 4); r('#a3a6ac', x + 3, y + 6, 5, 1); r('#6d7076', x + 4, y + 4, 3, 1);
        if (w > 26) { r('#7a4a2a', x + w - 10, y + 2, 6, 6); r('#5e3820', x + w - 10, y + 2, 6, 1); r('#5e3820', x + w - 9, y + 3, 1, 5); r('#9a6a42', x + w - 7, y + 3, 1, 4); }
      }
      if (o.solar) { for (let i = 0; i < 2; i++) { r('#2c4f8a', x + 11 + i * 5, y + 3, 4, 6); r('#5b85c8', x + 11 + i * 5, y + 3, 4, 1); r('#1e3a6a', x + 11 + i * 5, y + 6, 4, 1); } }
      const fy = y + rh; r(o.wall, x, fy, w, fh);
      for (let yy = fy + 1; yy < fy + fh; yy += 3) r('rgba(0,0,0,0.10)', x, yy, w, 1);
      for (let yy = fy; yy < fy + fh; yy += 3) for (let xx = ((yy / 3) % 2) * 3; xx < w; xx += 6) r('rgba(0,0,0,0.08)', x + xx, yy, 1, 3);
      r(sh(o.wall, 0.72), x, fy, w, 2); r(sh(o.wall, 1.2), x, fy + 2, w, 1);
      for (let wy = fy + 6; wy < fy + fh - 18; wy += 7) for (let wx2 = x + 3; wx2 <= x + w - 6; wx2 += 6) {
        r('#ece6d8', wx2 - 1, wy - 1, 5, 6);
        if (o.board && ((wx2 + wy) % 3 === 0)) { r('#7a5a3a', wx2, wy, 3, 4); r('#5a3a22', wx2, wy + 1, 3, 1); r('#5a3a22', wx2, wy + 3, 3, 1); }
        else {
          r('#33506e', wx2, wy, 3, 4); r('#86aed0', wx2, wy, 1, 2); r('#22384e', wx2 + 2, wy, 1, 4); wins.push([wx2, wy, 3, 4]);
          if (!o.board && rnd() < 0.35) { r('#a0522d', wx2 - 1, wy + 4, 5, 1); r('#4caf50', wx2 - 1, wy + 3, 5, 1); if (rnd() < 0.5) r('#ff6fa8', wx2 + 1, wy + 2, 1, 1); }
        }
      }
      if (o.fe) { for (let wy = fy + 10; wy < fy + fh - 16; wy += 7) { r('#262626', x + 2, wy, 9, 1); r('#262626', x + 2, wy - 3, 1, 3); r('#262626', x + 10, wy - 3, 1, 3); for (let k = 0; k < 3; k++) r('#262626', x + 4 + k * 2, wy - 1 - k, 1, 1); } }
      const sy = fy + fh - 10;
      if (o.sign) { r('#2a2a2a', x + 3, sy - 5, w - 6, 4); r('#3a3a3a', x + 3, sy - 5, w - 6, 1); for (let i = x + 5; i < x + w - 5; i += 2) if (rnd() < 0.8) r(o.sign, i, sy - 4, 1, 2); }
      if (o.aw) {
        for (let i = 0; i < w; i++) r(((i >> 1) % 2) ? '#f4f1ea' : o.aw, x + i, sy, 1, 3);
        r(sh(o.aw, 0.65), x, sy + 3, w, 1);
        r('#243446', x + 2, sy + 4, w - 4, 5); r('#8fb4d4', x + 3, sy + 5, 3, 1); r('#8fb4d4', x + w - 7, sy + 5, 2, 1); wins.push([x + 3, sy + 5, w - 6, 3]);
        r('#5a3a22', x + Math.floor(w / 2) - 2, sy + 4, 4, 6); r('#d4a017', x + Math.floor(w / 2) + 1, sy + 7, 1, 1);
      } else r('#5a3a22', x + Math.floor(w / 2) - 2, sy + 3, 4, 7);
      r('rgba(0,0,0,0.3)', x, fy + fh, w, 1);
    }
    function mansion(x, y, w, rh, fh, roof, wall) {
      r('rgba(0,0,0,0.18)', x + w, y + 4, 3, rh + fh);
      r(roof, x, y, w, rh); for (let yy = y + 1; yy < y + rh; yy += 2) r(sh(roof, 0.88), x, yy, w, 1);
      r(sh(roof, 1.25), x + 5, y + Math.floor(rh / 2), w - 10, 1); r(sh(roof, 0.7), x, y + rh - 1, w, 1);
      r('#8a8f96', x + 6, y + 2, 3, 4); r('#6a6f76', x + 6, y + 2, 3, 1);
      const fy = y + rh; r(wall, x, fy, w, fh); r(sh(wall, 0.85), x, fy, w, 2); r('#ffffff', x, fy + 2, w, 1);
      for (let wx2 = x + 3; wx2 <= x + w - 7; wx2 += 7) {
        r('#c9a33a', wx2 - 1, fy + 5, 6, 8); r('#33506e', wx2, fy + 6, 4, 6); r('#9cc4e4', wx2, fy + 6, 1, 3); wins.push([wx2, fy + 6, 4, 6]);
        r('#c9a33a', wx2 - 1, fy + 16, 6, 7); r('#33506e', wx2, fy + 17, 4, 5); wins.push([wx2, fy + 17, 4, 5]);
      }
      const dx = x + Math.floor(w / 2) - 4;
      r('#ffffff', dx - 3, fy + fh - 12, 2, 12); r('#ffffff', dx + 9, fy + fh - 12, 2, 12); r('#6b3e1e', dx, fy + fh - 9, 8, 9); r('#4e2c14', dx + 4, fy + fh - 9, 1, 9);
      r('#c9a33a', dx + 3, fy + fh - 5, 1, 1); r('#c9a33a', dx + 5, fy + fh - 5, 1, 1);
      r('#e6e0d0', dx - 4, fy + fh, 16, 2); r('rgba(0,0,0,0.3)', x, fy + fh + 2, w, 1);
    }
    function stall(x, y, c) {
      for (let i = 0; i < 16; i++) r(((i >> 1) % 2) ? '#ffffff' : c, x + i, y, 1, 5);
      r(sh(c, 0.65), x, y + 5, 16, 1); r('#8a5a2b', x + 1, y + 6, 1, 5); r('#8a5a2b', x + 14, y + 6, 1, 5); r('#a8743c', x, y + 8, 16, 3);
      r('#e04040', x + 2, y + 8, 2, 1); r('#f0c030', x + 5, y + 8, 2, 1); r('#60c040', x + 8, y + 8, 2, 1); r('#f08a30', x + 11, y + 8, 2, 1); r('#7a4a22', x, y + 10, 16, 1);
    }
    function umb(x, y, c) { circ(c, x, y, 4); r('#ffffff', x, y - 4, 1, 9); r('#ffffff', x - 4, y, 9, 1); r('#7a5a3a', x - 3, y + 5, 7, 2); r('#555', x - 5, y + 5, 1, 2); r('#555', x + 5, y + 5, 1, 2); }
    function bench(x, y) { r('#7a5232', x, y, 9, 2); r('#5a3a22', x, y + 2, 9, 1); r('#3a3a3a', x + 1, y + 3, 1, 1); r('#3a3a3a', x + 7, y + 3, 1, 1); }
    function pot(x, y) { r('#a0522d', x, y, 3, 2); r('#4caf50', x - 1, y - 2, 5, 2); r('#66c060', x, y - 3, 3, 1); }

    // السوق والعمل
    const mk = [['#a8553f', '#8d8f94', '#d83a3a', 1, '#ffd27a'], ['#d9b48a', '#7d8086', '#2f7fd8', 0, '#9fe1cb'], ['#8c4a3a', '#8d8f94', '#2fa860', 1, '#ffffff'], ['#c97a5a', '#94969b', '#e0a030', 0, '#ff9b7a']];
    mk.forEach((m, i) => bld(5 + i * 25, 6, 24, 14, 40, { wall: m[0], roof: m[1], aw: m[2], fe: m[3], sign: m[4], solar: i === 1, garden: i === 3 }));
    // المقهى والنادي
    bld(130, 6, 30, 14, 40, { wall: '#6b4a3a', roof: '#8d8f94', aw: '#ff6fa8', sign: '#ffb3d0' });
    bld(162, 6, 32, 14, 40, { wall: '#2e2a48', roof: '#77797e', aw: '#7f77dd', garden: 1 });
    r('#1a1630', 166, 30, 24, 6); r('#c86bff', 167, 31, 22, 1); r('#c86bff', 167, 34, 22, 1); r('#ff6fa8', 170, 32, 3, 1); r('#5dcaa5', 176, 32, 3, 1); r('#ffd27a', 182, 32, 3, 1);
    bld(196, 6, 27, 14, 40, { wall: '#e6d7b8', roof: '#8d8f94', aw: '#1d9e75', sign: '#5dcaa5' });
    pot(133, 61); pot(156, 61); pot(199, 61); pot(219, 61);
    // الحي الغني (أعلى)
    r('#4c8a36', 250, 5, 85, 58); for (let i = 0; i < 160; i++) r(rnd() < 0.5 ? '#5aa040' : '#447e30', 250 + Math.floor(rnd() * 85), 5 + Math.floor(rnd() * 58), 1, 1);
    mansion(252, 8, 40, 16, 32, '#3a5fa8', '#f4efe4'); mansion(296, 10, 38, 14, 30, '#2f7f8f', '#efe3c8');
    for (let x = 251; x < 334; x += 2) { r('#3a7a2a', x, 59, 2, 3); r('#4c9a38', x, 59, 1, 1); if (x % 6 === 0) r('#f6c2d8', x, 59, 1, 1); if (x % 10 === 4) r('#ffe08a', x + 1, 60, 1, 1); }
    // الحديقة
    r('#6aae4c', 5, 90, 98, 54);
    for (let i = 0; i < 220; i++) r(rnd() < 0.5 ? '#5c9e40' : '#7cbe58', 5 + Math.floor(rnd() * 98), 90 + Math.floor(rnd() * 54), 1, 1);
    for (let i = 0; i < 30; i++) r(['#ffe08a', '#ff9bc0', '#ffffff'][i % 3], 5 + Math.floor(rnd() * 98), 90 + Math.floor(rnd() * 54), 1, 1);
    for (let x = 5; x < 103; x++) circ('#cdae72', x, Math.round(124 + Math.sin(x / 11) * 10), 3);
    for (let x = 5; x < 103; x += 5) r('#b8995e', x, Math.round(124 + Math.sin(x / 11) * 10) + 1, 2, 1);
    ell('#2f6fa0', 34, 104, 17, 10); ell('#3a8fc8', 34, 104, 15, 8); ell('#4aa8e0', 34, 104, 13, 6); r('#9fd8f4', 27, 101, 5, 1); r('#9fd8f4', 38, 106, 4, 1);
    r('#ffffff', 42, 102, 3, 2); r('#f0a030', 45, 102, 1, 1); r('#ffffff', 24, 107, 3, 2); r('#f0a030', 23, 107, 1, 1);
    [[60, 98], [78, 96], [95, 102], [12, 132], [45, 140], [88, 136], [70, 130], [8, 96]].forEach((p, i) => tree(p[0], p[1], i === 4 || i === 7));
    bench(56, 113); bench(80, 113); r('#555', 72, 112, 3, 4); r('#777', 72, 112, 3, 1);
    // الحي المتوسط
    r('#9a9488', 5, 171, 98, 44); for (let i = 0; i < 80; i++) r('#8d877b', 5 + Math.floor(rnd() * 98), 171 + Math.floor(rnd() * 44), 1, 1);
    bld(6, 172, 30, 10, 32, { wall: '#c9b89a', roof: '#8d8f94' });
    bld(38, 172, 30, 10, 32, { wall: '#b5c4c9', roof: '#7d8086', solar: 1 });
    r('#e0cfa0', 72, 176, 30, 36); for (let i = 0; i < 50; i++) r('#cbb987', 72 + Math.floor(rnd() * 30), 176 + Math.floor(rnd() * 36), 1, 1);
    r('#d83a3a', 76, 182, 4, 12); r('#f06060', 80, 184, 7, 3); r('#c02a2a', 87, 187, 2, 8); r('#2f7fd8', 76, 180, 4, 2); r('#ffd27a', 77, 185, 2, 1);
    r('#555', 91, 180, 1, 12); r('#555', 100, 180, 1, 12); r('#555', 91, 180, 10, 1); r('#777', 94, 181, 1, 6); r('#777', 98, 181, 1, 6); r('#e0a030', 93, 187, 3, 1);
    tree(98, 205); pot(69, 212);
    // الساحة
    r('#c4b496', 130, 90, 93, 54); for (let y = 90; y < 144; y += 4) for (let x = 130 + ((y / 4) % 2) * 2; x < 223; x += 4) r('#b2a283', x, y, 1, 1);
    for (let a = 0; a < 6.28; a += 0.02) r('#d8ccb0', Math.round(176 + Math.cos(a) * 22), Math.round(118 + Math.sin(a) * 17), 1, 1);
    circ('#6f757d', 176, 116, 16); circ('#a7adb5', 176, 116, 15); circ('#8b9199', 176, 116, 13); circ('#2f7fc0', 176, 116, 12); circ('#4aa8e0', 176, 116, 10); circ('#7fc8ee', 176, 116, 6); circ('#a7adb5', 176, 116, 3); circ('#d0d6de', 176, 115, 1);
    stall(134, 93, '#d83a3a'); stall(203, 93, '#2f7fd8'); tree(136, 130); tree(214, 130); umb(148, 136, '#ff6fa8'); umb(204, 136, '#f0c030'); bench(158, 92); bench(186, 92); pot(132, 141); pot(220, 141);
    // الحي الغني (أسفل)
    r('#7cbe58', 252, 90, 83, 54); for (let i = 0; i < 100; i++) r('#5c9e40', 252 + Math.floor(rnd() * 83), 90 + Math.floor(rnd() * 54), 1, 1);
    mansion(253, 92, 40, 14, 30, '#a8553f', '#f4efe4');
    r('#ffffff', 297, 95, 34, 20); r('#2fa0d8', 299, 97, 30, 16); r('#3ab0e8', 299, 97, 30, 2); r('#6fc6ee', 301, 100, 8, 1); r('#6fc6ee', 312, 104, 10, 1); r('#6fc6ee', 304, 109, 7, 1); r('#e8e8e8', 327, 97, 1, 6); r('#e8e8e8', 329, 97, 1, 6);
    r('#ffffff', 299, 118, 5, 8); r('#f0c030', 300, 119, 3, 6); r('#ffffff', 307, 118, 5, 8); r('#f0c030', 308, 119, 3, 6); umb(322, 124, '#ffffff');
    r('rgba(0,0,0,0.25)', 299, 138, 15, 2); r('#d4a017', 298, 131, 15, 7); r('#e8bd3a', 299, 130, 13, 9); r('#2d3f55', 308, 131, 2, 7); r('#2d3f55', 301, 131, 2, 7); r('#f6dc84', 303, 132, 4, 5);
    tree(332, 96); tree(296, 140);
    // الحي الشعبي
    r('#8a7d6a', 130, 171, 93, 44); for (let i = 0; i < 140; i++) r(rnd() < 0.5 ? '#7a6e5c' : '#958874', 130 + Math.floor(rnd() * 93), 171 + Math.floor(rnd() * 44), 1, 1);
    bld(130, 172, 30, 10, 32, { wall: '#9a8a72', roof: '#6f6a62', board: 1, fe: 1 });
    r('#d84a8a', 134, 196, 3, 1); r('#5dcaa5', 137, 197, 4, 1); r('#f0c030', 141, 195, 2, 2);
    function shack(x, y, c) {
      r('rgba(0,0,0,0.18)', x + 18, y + 3, 2, 20); r('#868c92', x, y, 18, 9); for (let i = 0; i < 18; i += 2) r('#6c7278', x + i, y, 1, 9); r('#a0a6ac', x, y, 18, 1); r('#8a5a3a', x + 4, y + 2, 5, 4); r('#b07a4a', x + 12, y + 5, 4, 3);
      r(c, x, y + 9, 18, 14); r('#a08a5a', x + 2, y + 11, 4, 4); r('#6a5a4a', x + 12, y + 12, 3, 3); r('#3a2a1a', x + 8, y + 14, 4, 9); r('rgba(0,0,0,0.3)', x, y + 23, 18, 1); r('#c8b878', x + 13, y + 16, 3, 3); wins.push([x + 13, y + 16, 3, 3]);
    }
    shack(164, 175, '#8a7a68'); shack(185, 178, '#7a6a5a'); shack(205, 174, '#957f66');
    r('#dddddd', 165, 199, 40, 1); r('#e04040', 168, 200, 3, 4); r('#3cb8e0', 174, 200, 3, 5); r('#f0c030', 180, 200, 3, 3); r('#ffffff', 186, 200, 3, 4); r('#7f77dd', 193, 200, 3, 4);
    r('#4a5a4a', 210, 203, 5, 7); r('#5a6a5a', 210, 202, 5, 1); r('#3a3a3a', 202, 208, 6, 3); r('#2a2a2a', 203, 209, 4, 1);
    r('#7a5a3a', 140, 209, 1, 6); r('#7a5a3a', 138, 210, 2, 1); r('#7a5a3a', 141, 211, 2, 1);
    // المنطقة الصناعية
    r('#6c6e72', 250, 171, 85, 44); for (let i = 0; i < 80; i++) r('#5f6165', 250 + Math.floor(rnd() * 85), 171 + Math.floor(rnd() * 44), 1, 1);
    r('rgba(0,0,0,0.2)', 304, 180, 3, 32); r('#7a7f87', 252, 186, 52, 26);
    for (let i = 0; i < 6; i++) for (let k = 0; k < 9; k++) { const hh = Math.ceil((9 - k) / 1.6); r(k < 2 ? '#8a9098' : '#5a5f66', 252 + i * 9 + k, 186 - hh, 1, hh); }
    for (let x = 255; x < 302; x += 6) { r('#ffcf5a', x, 191, 4, 3); wins.push([x, 191, 4, 3]); }
    r('#4a4f56', 270, 199, 14, 13); for (let y = 200; y < 212; y += 2) r('#3a3f46', 270, y, 14, 1);
    r('#f0c030', 258, 200, 8, 2); r('#1a1a1a', 259, 200, 1, 2); r('#1a1a1a', 262, 200, 1, 2);
    r('#8a4a3a', 292, 158, 6, 22); r('#6a3a2a', 292, 158, 6, 2); r('#e8e8e8', 292, 164, 6, 1); r('#e8e8e8', 292, 170, 6, 1);
    r('#c0392b', 308, 200, 24, 9); r('#2c6fbb', 308, 190, 24, 9); r('#2fa860', 308, 180, 24, 9);
    for (let x = 310; x < 332; x += 2) { r('rgba(0,0,0,0.22)', x, 181, 1, 7); r('rgba(0,0,0,0.22)', x, 191, 1, 7); r('rgba(0,0,0,0.22)', x, 201, 1, 7); }
    r('#3f6e3f', 255, 175, 4, 6); r('#3f6e3f', 260, 176, 4, 5); r('#2f5a2f', 255, 175, 4, 1); r('#d4a017', 265, 176, 4, 5); r('#b48a10', 265, 176, 4, 1);
    for (let x = 250; x < 335; x += 3) r('#9a9ca0', x, 213, 1, 2); r('#9a9ca0', 250, 213, 85, 1);
    r('#2a2a2a', 306, 204, 6, 5); r('#d4a017', 308, 205, 2, 3);
    // إنارة وإشارات
    function lamp(x, y) { r('#2b2b2b', x, y - 9, 1, 9); r('#3a3a3a', x - 1, y - 10, 3, 1); r('#f6e8b0', x, y - 9, 1, 1); lamps.push([x, y - 10]); }
    [20, 60, 95, 140, 212, 262, 322].forEach(x => { lamp(x, 66); lamp(x, 147); });
    function tl(x, y) { r('#2b2b2b', x, y - 11, 1, 11); r('#1a1a1a', x - 1, y - 15, 3, 6); r('#e24b4a', x, y - 14, 1, 1); r('#5a4a1a', x, y - 12, 1, 1); r('#2fbf5a', x, y - 11, 1, 1); }
    tl(105, 66); tl(127, 88); tl(225, 66); tl(247, 88); tl(105, 147); tl(127, 169); tl(225, 147); tl(247, 169);
    [[102, 64], [244, 145], [127, 214]].forEach(p => { r('#d83a3a', p[0], p[1] - 3, 2, 3); r('#ff7070', p[0], p[1] - 3, 1, 1); });
    r('#2f7fd8', 160, 147, 10, 1); r('#9fd3f0', 160, 141, 10, 6); r('#2b2b2b', 160, 141, 1, 7); r('#2b2b2b', 169, 141, 1, 7); r('#2f7fd8', 159, 140, 12, 1);
    lit = wins.map((w, i) => ((i * 37) % 10) < 6);
  }

  // =================================================================
  //  الشخصيات
  // =================================================================
  const HEADS = {
    short: ['...HHH...', '..HHHHH..', '..HSSSH..', '..SESES..', '..SSSSS..', '...SSS...'],
    long: ['...HHH...', '..HHHHH..', '.HHSSSHH.', '.HSESESH.', '.HSSSSSH.', '.HHSSSHH.'],
    cap: ['..CCCC...', '..CCCCCCC', '..HSSSH..', '..SESES..', '..SSSSS..', '...SSS...'],
    helmet: ['...YYY...', '..YYYYY..', '.YYYYYYY.', '..SESES..', '..SSSSS..', '...SSS...'],
    ghutra: ['...BBB...', '..WGWGW..', '.WWSSSWW.', '.WSESESW.', '.WSSSSSW.', '.WWHHHWW.'],
    hijab: ['...XXX...', '..XXXXX..', '.XXSSSXX.', '.XSESESX.', '.XSSSSSX.', '.XXXXXXX.']
  };
  const TORSO = {
    casual: ['..TTTTT..', '.TTTTTTT.', '.TTTRTTT.', '.TTTTTTT.', '.STTTTTS.'],
    suit: ['..TWRWT..', '.TTTRTTT.', '.TTTRTTT.', '.TTTTTTT.', '.STTTTTS.'],
    vest: ['..TTTTT..', '.TTTTTTT.', '.YYYYYYY.', '.TTTTTTT.', '.STTTTTS.']
  };
  const LEGS = {
    m: [['..PPPPP..', '..PP.PP..', '..PP.PP..', '..PP.PP..', '..PP.PP..', '..KK.KK..'], ['..PPPPP..', '..PP.PP..', '..PP..PP.', '.PP...PP.', '.PP...PP.', '.KK...KK.']],
    f: [['.QQQQQQQ.', '.QQQQQQQ.', '..SS.SS..', '..SS.SS..', '..SS.SS..', '..KK.KK..'], ['.QQQQQQQ.', '.QQQQQQQ.', '..SS..SS.', '.SS...SS.', '.SS...SS.', '.KK...KK.']]
  };
  const ROBE = [
    ['..XXXXX..', '.XXXXXXX.', '.XXXXXXX.', '.XXXXXXX.', '.SXXXXXS.', '.XXXXXXX.', '.XXXXXXX.', '.XXXXXXX.', '.XXXXXXX.', '.XXXXXXX.', '..KK.KK..'],
    ['..XXXXX..', '.XXXXXXX.', '.XXXXXXX.', '.XXXXXXX.', '.SXXXXXS.', '.XXXXXXX.', '.XXXXXXX.', '.XXXXXXX.', '.XXXXXXX.', 'XXXXXXXXX', '.KK...KK.']
  ];

  function toHex(c) {
    if (c[0] === '#') return c;
    const m = c.match(/\d+/g);
    return '#' + m.slice(0, 3).map(v => (+v).toString(16).padStart(2, '0')).join('');
  }

  function rowsFor(o, fr) {
    let rows;
    if (o.robe) rows = HEADS[o.head].concat(ROBE[fr]);
    else rows = HEADS[o.head || 'short'].concat(TORSO[o.torso || 'casual']).concat(LEGS[o.f ? 'f' : 'm'][fr]);
    rows = rows.map(s => s.split(''));
    if (o.acc === 'bag') { rows[10][8] = 'a'; rows[11][8] = 'A'; rows[12][8] = 'A'; rows[13][8] = 'A'; }
    if (o.acc === 'case') { rows[10][8] = 'a'; rows[11][8] = 'A'; rows[12][8] = 'A'; rows[13][8] = 'A'; }
    if (o.acc === 'cane') { for (let i = 10; i < 17; i++) rows[i][8] = 'A'; }
    return rows;
  }

  function makeSprite(o, fr) {
    const c = document.createElement('canvas'); c.width = 11; c.height = 19;
    const x = c.getContext('2d');
    const rows = rowsFor(o, fr);
    const pal = {
      H: o.h, S: o.s, E: '#1b1410', T: o.t, R: o.acc2 || toHex(sh(o.t, 0.7)), P: o.p, Q: o.p, K: '#2a2420',
      W: '#f4f2ec', G: o.gc || '#c0392b', B: '#1c1c22', Y: '#f0c020', C: o.cap || '#c0392b', X: o.robe || '#1c1c22', A: o.accC || '#8a5a2b', a: '#3a2a1a'
    };
    const on = (cx, cy) => cy >= 0 && cy < 17 && cx >= 0 && cx < 9 && rows[cy][cx] !== '.';
    x.fillStyle = '#1a120c';
    for (let cy = -1; cy < 18; cy++) for (let cx = -1; cx < 10; cx++) {
      if (on(cx, cy)) continue;
      if (on(cx - 1, cy) || on(cx + 1, cy) || on(cx, cy - 1) || on(cx, cy + 1)) x.fillRect(cx + 1, cy + 1, 1, 1);
    }
    for (let cy = 0; cy < 17; cy++) for (let cx = 0; cx < 9; cx++) {
      const ch = rows[cy][cx]; if (ch === '.') continue;
      let col = pal[ch];
      if ('HTPQXWBRSC'.includes(ch) && cx >= 6 && col[0] === '#') col = sh(col, 0.8);
      x.fillStyle = col; x.fillRect(cx + 1, cy + 1, 1, 1);
      if ((ch === 'T' || ch === 'X') && cx === 2 && cy === 7) { x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(cx + 1, cy + 1, 1, 1); }
    }
    return c;
  }

  function spritesFor(r) {
    const key = r.id + ':' + JSON.stringify(r.look);
    let s = spriteCache.get(r.id);
    if (!s || s.key !== key) {
      s = { key, f0: makeSprite(r.look, 0), f1: makeSprite(r.look, 1) };
      spriteCache.set(r.id, s);
    }
    return s;
  }

  // =================================================================
  //  عناصر متحركة
  // =================================================================
  function px(c, x, y, w, h) { wx.fillStyle = c; wx.fillRect(x, y, w, h); }
  function carH(x, y, c, d, police, t) {
    px('rgba(0,0,0,0.25)', x + 1, y + 6, 14, 2); px(c, x + 1, y, 12, 7); px(c, x, y + 1, 14, 5); px(sh(c, 0.8), x, y + 5, 14, 1); px(sh(c, 1.15), x + 4, y + 1, 6, 4);
    px('#1e2c3e', d > 0 ? x + 10 : x + 2, y + 1, 2, 5); px('#1e2c3e', d > 0 ? x + 3 : x + 10, y + 1, 1, 5); px('rgba(255,255,255,0.4)', x + 5, y + 1, 4, 1);
    px('#fff5b0', d > 0 ? x + 13 : x, y + 1, 1, 1); px('#fff5b0', d > 0 ? x + 13 : x, y + 5, 1, 1); px('#e24b4a', d > 0 ? x : x + 13, y + 1, 1, 1); px('#e24b4a', d > 0 ? x : x + 13, y + 5, 1, 1);
    if (police) { const f = Math.floor(t / 250) % 2; px(f ? '#e24b4a' : '#2f7fd8', x + 6, y + 2, 1, 3); px(f ? '#2f7fd8' : '#e24b4a', x + 7, y + 2, 1, 3); px('#1a1a2a', x + 1, y + 3, 12, 1); }
  }
  function carV(x, y, c, d) {
    px('rgba(0,0,0,0.25)', x + 2, y + 2, 6, 14); px(c, x, y + 1, 7, 12); px(c, x + 1, y, 5, 14); px(sh(c, 0.8), x + 6, y + 1, 1, 12); px(sh(c, 1.15), x + 1, y + 4, 5, 6);
    px('#1e2c3e', x + 1, d > 0 ? y + 10 : y + 2, 5, 2); px('#1e2c3e', x + 1, d > 0 ? y + 3 : y + 10, 5, 1); px('rgba(255,255,255,0.4)', x + 1, y + 5, 1, 4);
    px('#fff5b0', x + 1, d > 0 ? y + 13 : y, 1, 1); px('#fff5b0', x + 5, d > 0 ? y + 13 : y, 1, 1); px('#e24b4a', x + 1, d > 0 ? y : y + 13, 1, 1); px('#e24b4a', x + 5, d > 0 ? y : y + 13, 1, 1);
  }
  function bus(x, y) {
    px('rgba(0,0,0,0.25)', x + 1, y + 7, 32, 2); px('#e8b030', x, y, 32, 8); px('#c89020', x, y + 6, 32, 2); px('#1d9e75', x, y + 5, 32, 1); px('#f6d070', x + 1, y, 30, 1);
    for (let i = 0; i < 5; i++) px('#1e2c3e', x + 5 + i * 5, y + 1, 3, 3);
    px('#1e2c3e', x + 1, y + 1, 3, 4); px('#fff5b0', x, y + 1, 1, 1); px('#fff5b0', x, y + 5, 1, 1); px('#5a4a1a', x + 26, y + 3, 3, 4);
  }
  const cars = [
    { h: 1, lane: 70, d: -1, c: '#d83a3a', v: 0.03, o: 0 }, { h: 1, lane: 78, d: 1, c: '#f0c030', v: 0.024, o: 120 }, { h: 1, lane: 70, d: -1, c: '#f4f2ec', v: 0.03, o: 200 },
    { h: 1, lane: 158, d: 1, c: '#2fa860', v: 0.022, o: 250 }, { h: 1, lane: 158, d: 1, c: '#7f77dd', v: 0.022, o: 90 },
    { h: 0, lane: 110, d: 1, c: '#e0a030', v: 0.02, o: 30 }, { h: 0, lane: 118, d: -1, c: '#c0392b', v: 0.024, o: 150 }, { h: 0, lane: 230, d: 1, c: '#e8e8e8', v: 0.021, o: 100 }, { h: 0, lane: 238, d: -1, c: '#2c6fbb', v: 0.026, o: 10 }
  ];
  const police = { h: 1, lane: 78, d: 1, c: '#f4f4f8', v: 0.04, o: 60 };
  function carPos(c, t) { const L = (c.h ? W : H) + 40; let p = ((t * c.v + c.o) % L) - 20; if (c.d < 0) p = (c.h ? W : H) - p; return Math.round(p); }

  // =================================================================
  //  الرسم الكامل لكل إطار
  // =================================================================
  function draw(ctx, state, t, view, opts) {
    const CW = ctx.canvas.width, CH = ctx.canvas.height;
    const period = AC.curT(state) % 4;
    const outage = AC.isActive(state, 'outage');
    const festival = AC.isActive(state, 'festival');
    const crack = AC.isActive(state, 'crackdown');
    wx.imageSmoothingEnabled = false;
    wx.drawImage(bg, 0, 0);

    // نافورة
    for (let i = 0; i < 16; i++) { const a = t / 300 + i * 0.4; const rr = 2 + ((t / 80 + i * 3) % 8); px('rgba(235,248,255,0.85)', Math.round(176 + Math.cos(a) * rr), Math.round(116 + Math.sin(a) * rr * 0.8), 1, 1); }
    px('#ffffff', 175, 110, 2, 5); px('#e8f6ff', 174, 109, 4, 1);
    // دخان المصنع
    if (!outage) for (let i = 0; i < 7; i++) { const k = ((t / 70) + i * 8) % 56; const al = Math.max(0, 0.75 - k / 64); px('rgba(215,215,220,' + al + ')', 293 + Math.round(Math.sin(t / 700 + i) * 2 + k * 0.35), 156 - Math.round(k * 0.55), 3 + (i % 2), 3); }
    // زينة المهرجان
    if (festival) {
      const cols = ['#ff4fd8', '#22f0d6', '#ffd23f', '#8b7bff', '#ff6b6b'];
      for (let x = 132; x < 222; x += 3) { const y = 97 + Math.round(Math.sin((x - 132) / 14.3) * 3); px(cols[(x + Math.floor(t / 300)) % 5], x, y, 1, 1); }
      for (let x = 132; x < 222; x += 3) { const y = 141 - Math.round(Math.sin((x - 132) / 14.3) * 3); px(cols[(x + 2 + Math.floor(t / 300)) % 5], x, y, 1, 1); }
      for (let i = 0; i < 12; i++) { const cx = 140 + ((i * 37 + Math.floor(t / 40)) % 80), cy = 100 + ((i * 53 + Math.floor(t / 30)) % 38); px(cols[i % 5], cx, cy, 1, 1); }
    }
    // السيارات والباص
    cars.forEach(c => { const p = carPos(c, t); if (c.h) carH(p, c.lane, c.c, c.d); else carV(c.lane, p, c.c, c.d); });
    if (crack) carH(carPos(police, t), police.lane, police.c, police.d, true, t);
    const bx = Math.round(W + 20 - ((t * 0.017) % (W + 60)));
    bus(bx, 150);

    // السكان (مرتبين حسب العمق)
    const list = state.residents.slice().sort((a, b) => a.y - b.y);
    list.forEach(r => {
      const s = spritesFor(r);
      const walking = r.path && r.path.length > 0;
      const step = walking && (Math.floor(t / 170 + r.id) % 2 === 1);
      const x = Math.round(r.x) - 5, y = Math.round(r.y) - 18 + (walking && !step ? -1 : 0);
      if (opts.selectedId === r.id) {
        const pulse = 0.5 + Math.sin(t / 200) * 0.3;
        px('rgba(34,240,214,' + pulse + ')', Math.round(r.x) - 6, Math.round(r.y) - 1, 12, 2);
        px('rgba(34,240,214,' + pulse + ')', Math.round(r.x) - 5, Math.round(r.y) - 2, 10, 1);
        px('rgba(34,240,214,' + pulse + ')', Math.round(r.x) - 5, Math.round(r.y) + 1, 10, 1);
      } else px('rgba(0,0,0,0.25)', x + 2, Math.round(r.y) - 1, 8, 2);
      const img = step ? s.f1 : s.f0;
      wx.save();
      if (r.status !== 'free') wx.globalAlpha = 0.85;
      if (r.face < 0) { wx.translate(x + 11, y); wx.scale(-1, 1); wx.drawImage(img, 0, 0); }
      else wx.drawImage(img, x, y);
      wx.restore();
    });

    // الإضاءة حسب الفترة
    if (period === 0) px('rgba(255,190,120,0.10)', 0, 0, W, H);
    if (period === 2) { px('rgba(255,110,50,0.16)', 0, 0, W, H); px('rgba(20,20,60,0.14)', 0, 0, W, H); }
    if (period === 3) {
      px(outage ? 'rgba(6,8,30,0.78)' : 'rgba(12,16,52,0.62)', 0, 0, W, H);
      if (!outage) {
        wins.forEach((w, i) => { if (lit[i]) px('#ffd86b', w[0], w[1], w[2], w[3]); });
        lamps.forEach(l => { wx.fillStyle = 'rgba(255,220,120,0.18)'; wx.beginPath(); wx.arc(l[0] + 0.5, l[1] + 6, 7, 0, 7); wx.fill(); px('#ffe9a0', l[0] - 1, l[1], 3, 1); });
        const nf = (Math.floor(t / 400) % 5) ? '#e08aff' : '#7a4a9a';
        px(nf, 167, 31, 22, 1); px(nf, 167, 34, 22, 1); px('#ff8ac0', 170, 32, 3, 1); px('#7fffd4', 176, 32, 3, 1); px('#ffe08a', 182, 32, 3, 1);
        px('#ffe08a', 161, 142, 8, 4);
      }
      cars.forEach(c => { const p = carPos(c, t); wx.fillStyle = 'rgba(255,240,170,0.28)'; if (c.h) wx.fillRect(c.d > 0 ? p + 14 : p - 8, c.lane, 8, 7); else wx.fillRect(c.lane, c.d > 0 ? p + 14 : p - 8, 7, 8); });
      wx.fillStyle = 'rgba(255,240,170,0.28)'; wx.fillRect(bx - 9, 150, 9, 8);
      if (festival) for (let x = 132; x < 222; x += 3) { const y = 97 + Math.round(Math.sin((x - 132) / 14.3) * 3); px(['#ff4fd8', '#22f0d6', '#ffd23f'][x % 3], x, y, 1, 1); }
      if (crack) { const p = carPos(police, t); const f = Math.floor(t / 250) % 2; wx.fillStyle = f ? 'rgba(226,75,74,0.35)' : 'rgba(47,127,216,0.35)'; wx.fillRect(p - 2, police.lane - 3, 18, 13); }
    } else {
      for (let i = 0; i < 4; i++) {
        const bxx = ((t * 0.025 + i * 85) % (W + 20)) - 10, by = 22 + i * 9 + Math.sin(t / 300 + i) * 3; const fl = Math.floor(t / 150 + i) % 2;
        px('#2a2a2a', Math.round(bxx), Math.round(by), 1, 1); px('#2a2a2a', Math.round(bxx) - 1, Math.round(by) + (fl ? -1 : 1), 1, 1); px('#2a2a2a', Math.round(bxx) + 1, Math.round(by) + (fl ? -1 : 1), 1, 1);
      }
    }

    // نقل العالم للشاشة
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, CW, CH);
    ctx.drawImage(wc, view.ox, view.oy, CW / view.z, CH / view.z, 0, 0, CW, CH);

    // النصوص فوق الخريطة
    ctx.textAlign = 'center';
    ctx.direction = 'rtl';
    const S2 = (x, y) => [(x - view.ox) * view.z, (y - view.oy) * view.z];
    const fs = Math.round(CW / 75);
    const tag = (txt, cx, cy, bgc, size, fg) => {
      ctx.font = '600 ' + size + 'px Tajawal, sans-serif';
      const w = ctx.measureText(txt).width + size * 0.9;
      const h = size * 1.45;
      ctx.fillStyle = bgc;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(cx - w / 2, cy - h / 2, w, h, h / 3); else ctx.rect(cx - w / 2, cy - h / 2, w, h);
      ctx.fill();
      ctx.fillStyle = fg || '#ffffff';
      ctx.fillText(txt, cx, cy + size * 0.35);
    };
    if (view.z <= 4.5) {
      [['السوق والعمل', 54, 3], ['المقهى والنادي', 176, 3], ['الحي الغني', 292, 3], ['الحديقة', 54, 88], ['الساحة', 176, 88], ['الحي المتوسط', 54, 169], ['الحي الشعبي', 176, 169], ['المنطقة الصناعية', 292, 169]]
        .forEach(d => { const p = S2(d[1], d[2]); tag(d[0], p[0], p[1] + fs, 'rgba(10,12,30,0.78)', fs); });
    }
    const now = performance.now();
    const showNames = view.z >= 6;
    list.forEach(r => {
      const p = S2(r.x, r.y - 19);
      if (p[0] < -50 || p[0] > CW + 50 || p[1] < -50 || p[1] > CH + 50) return;
      let yy = p[1];
      const sel = opts.selectedId === r.id, hov = opts.hoverId === r.id;
      if (r.status === 'jailed' || r.status === 'held') {
        tag(r.status === 'jailed' ? 'محتجز' : 'مخطوف', p[0], yy, 'rgba(120,20,40,0.9)', fs * 0.85); yy -= fs * 1.6;
      }
      if (showNames || sel || hov) {
        tag(r.name, p[0], yy, sel ? 'rgba(34,240,214,0.92)' : 'rgba(10,12,30,0.82)', fs * 0.9, sel ? '#04201c' : '#ffffff'); yy -= fs * 1.6;
      }
      if (r.bubble && r.bubble.until > now) {
        tag(r.bubble.text, p[0], yy, 'rgba(255,79,216,0.9)', fs * 0.85);
      } else if (sel) {
        tag(AC.actionLabel(r), p[0], yy, 'rgba(139,123,255,0.9)', fs * 0.85);
      }
    });
  }

  function hitTest(state, sx, sy, view) {
    const wxp = sx / view.z + view.ox, wyp = sy / view.z + view.oy;
    let best = null, bestD = 1e9;
    state.residents.forEach(r => {
      if (wxp >= r.x - 6 && wxp <= r.x + 6 && wyp >= r.y - 19 && wyp <= r.y + 1) {
        const d = Math.abs(wyp - (r.y - 9)) + Math.abs(wxp - r.x);
        if (d < bestD) { bestD = d; best = r; }
      }
    });
    return best;
  }

  function portrait(r, scale) {
    const s = spritesFor(r);
    const c = document.createElement('canvas');
    c.width = 11 * scale; c.height = 19 * scale;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.drawImage(s.f0, 0, 0, c.width, c.height);
    return c;
  }

  function init() {
    buildBackground();
    wc = document.createElement('canvas'); wc.width = W; wc.height = H; wx = wc.getContext('2d');
  }

  return { init, draw, hitTest, portrait };
})();
