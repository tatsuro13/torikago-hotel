// ミズカサ — 絵。画像は使わず、切り絵ふうの図形を canvas に描く。
(function (root) {
  'use strict';
  const { W, FH, SLAB, SW, CARH, CART, floorY, callable, mirror } = root.MZ.core;

  const PLUM = '#2f1b45', SLABC = '#54325f', BRASS = '#f0b64c', CAR = '#f6b92f', CORAL = '#f2694b';
  const POT = '#dd5f36', POT_D = '#b5431f', LEAF = '#3fa65a', LEAF_L = '#86d169';
  const FONT = '"Zen Maru Gothic","Hiragino Maru Gothic ProN","Yu Gothic",sans-serif';
  const TAU = Math.PI * 2;

  // 棟ごとの空と室内の色
  const THEMES = [
    { sky: ['#5fb4d9', '#fdebc0'], far: '#93cdd3', near: '#6fb5b9', room: '#cfeedb', pane: '#e9f9ea', leaf: '#a3d9b7', ink: '#2f6a57' },
    { sky: ['#e4637a', '#ffcf86'], far: '#f09a7c', near: '#d9776f', room: '#fbe0b4', pane: '#fff1d2', leaf: '#e6c083', ink: '#8a5526' },
    { sky: ['#4b70ae', '#c4dbe0'], far: '#8fabc6', near: '#6d8cb2', room: '#bfd6ea', pane: '#dbeaf5', leaf: '#a9c6e0', ink: '#345a86' },
    { sky: ['#2b2064', '#b066a8'], far: '#5b4391', near: '#46327c', room: '#b5a9e3', pane: '#d3caf3', leaf: '#a193d6', ink: '#41307f' },
  ];

  let g = null;
  const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
  function fill(c) { g.fillStyle = c; g.fill(); }
  function stroke(c, w) { g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
  function circle(x, y, r, c) { g.beginPath(); g.arc(x, y, r, 0, TAU); fill(c); }
  function line(c, w, ...pts) {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    stroke(c, w);
  }
  function leaf(x, y, len, ang, c, fat = 0.34) {
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(len * 0.5, -len * fat, len, 0);
    g.quadraticCurveTo(len * 0.5, len * fat, 0, 0);
    fill(c);
    g.restore();
  }

  // ---- 背景 ----

  function sky(vw, vh, th, camY, t) {
    const gr = g.createLinearGradient(0, 0, 0, vh);
    gr.addColorStop(0, th.sky[0]);
    gr.addColorStop(1, th.sky[1]);
    g.fillStyle = gr;
    g.fillRect(0, 0, vw, vh);
    const m = Math.min(vw, vh);
    g.globalAlpha = 0.5;
    circle(vw * 0.2, vh * 0.3 + camY * 0.02, m * 0.13, '#fff6dc');
    g.globalAlpha = 1;
    const base = vh * 0.8 - camY * 0.08;
    // 遠くの温室群
    const r = rng(41);
    g.fillStyle = th.far;
    for (let x = -30; x < vw + 60;) {
      const w = 40 + r() * 70, h = m * (0.16 + r() * 0.34);
      g.beginPath();
      g.moveTo(x, vh);
      g.lineTo(x, base - h);
      g.arc(x + w / 2, base - h, w / 2, Math.PI, 0);
      g.lineTo(x + w, vh);
      g.fill();
      x += w + 14 + r() * 50;
    }
    // 雲
    g.fillStyle = '#ffffff';
    g.globalAlpha = 0.35;
    for (let i = 0; i < 5; i++) {
      const x = ((i * 337 + t * (5 + i)) % (vw + 260)) - 130, y = vh * (0.1 + ((i * 37) % 45) / 100);
      g.beginPath();
      g.ellipse(x, y, 62, 13, 0, 0, TAU);
      g.ellipse(x + 26, y - 11, 30, 14, 0, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = th.near;
    g.beginPath();
    g.moveTo(0, vh);
    for (let x = 0; x <= vw + 40; x += 40) g.lineTo(x, base + 46 + Math.sin(x * 0.011) * 18 + Math.sin(x * 0.031) * 8);
    g.lineTo(vw, vh);
    g.fill();
  }

  // ---- 塔 ----

  function room(s, f, th) {
    const y = floorY(f), top = y - FH;
    g.fillStyle = th.room;
    g.fillRect(0, top, W, FH);
    const r = rng(97 + f * 131 + s.N * 7);
    for (let i = 0; i < 8; i++) {
      const x = 8 + i * 89;
      g.beginPath();
      g.moveTo(x + 5, y);
      g.arc(x + 40, top + 52, 35, Math.PI, 0);
      g.lineTo(x + 75, y);
      fill(th.pane);
      const kind = Math.floor(r() * 5), cx = x + 20 + r() * 40;
      if (kind === 0) {
        for (let k = -3; k <= 3; k++) leaf(cx, y, 40 + r() * 14, -Math.PI / 2 + k * 0.33, th.leaf, 0.22);
      } else if (kind === 1) {
        g.fillStyle = th.leaf;
        g.beginPath();
        g.moveTo(cx - 13, top + 34);
        g.lineTo(cx + 13, top + 34);
        g.lineTo(cx + 8, top + 48);
        g.lineTo(cx - 8, top + 48);
        g.fill();
        line(th.leaf, 1.4, [cx, top + SLAB], [cx, top + 34]);
        for (let k = -2; k <= 2; k++) leaf(cx + k * 5, top + 40, 26, Math.PI / 2 - k * 0.32, th.leaf, 0.2);
      } else if (kind === 2) {
        line(th.leaf, 3, [cx, y], [cx + 3, y - 54]);
        for (let k = 0; k < 6; k++) leaf(cx + k * 0.5, y - 14 - k * 8, 22, k % 2 ? -0.5 : Math.PI + 0.5, th.leaf, 0.38);
      } else if (kind === 3) {
        rr(cx - 8, y - 44, 16, 44, 8);
        fill(th.leaf);
        rr(cx - 20, y - 32, 9, 18, 5);
        fill(th.leaf);
        g.fillRect(cx - 14, y - 20, 10, 6);
      }
    }
  }

  function slab(s, f) {
    const y = floorY(f);
    const cuts = s.cars.filter(c => f > c.lo && f <= c.hi).map(c => [c.x - SW / 2, c.x + SW / 2]).sort((a, b) => a[0] - b[0]);
    let x = 0;
    for (const [a, b] of [...cuts, [W, W]]) {
      if (a > x) {
        g.fillStyle = SLABC;
        g.fillRect(x, y, a - x, SLAB);
        g.fillStyle = BRASS;
        g.fillRect(x, y, a - x, 2.4);
      }
      x = b;
    }
  }

  function shaft(s, c) {
    const top = floorY(c.hi) - (c.hi === s.N - 1 ? CARH + 14 : FH - SLAB), bottom = floorY(c.lo);
    const l = c.x - SW / 2;
    g.fillStyle = '#3d2557';
    if (c.hi === s.N - 1) { rr(l - 5, top - 8, SW + 10, 14, 5); g.fill(); }
    g.fillStyle = 'rgba(61,37,87,.9)';
    g.fillRect(l, top, SW, bottom - top);
    g.fillStyle = 'rgba(255,255,255,.09)';
    g.fillRect(l + 5, top, 2, bottom - top);
    g.fillRect(l + SW - 7, top, 2, bottom - top);
    for (let f = c.lo; f <= c.hi; f++) {
      g.fillRect(l, floorY(f) - 30, SW, 1.5);
      g.fillRect(l, floorY(f) - 62, SW, 1.5);
    }
    // 索と滑車
    line('#d9c9e6', 1.6, [c.x, top + 8], [c.x, c.y - CARH]);
    circle(c.x, top + 8, 6, c.pair >= 0 ? CORAL : BRASS);
    circle(c.x, top + 8, 2.2, PLUM);
    if (c.pair >= 0 && !c.slave) {
      const m = s.cars[c.pair];
      line(CORAL, 2.4, [c.x, top + 2], [m.x, top + 2]);
    }
  }

  function carBack(c) {
    const l = c.x - SW / 2 + 2, w = SW - 4, top = c.y - CARH;
    g.fillStyle = c.pair >= 0 ? '#c4472f' : '#cc8a16';
    g.fillRect(l, top, w, CARH);
    rr(l + 7, top + 14, w - 14, 34, 8);
    fill(c.pair >= 0 ? '#f7b49c' : '#ffe39a');
    circle(c.x, top + 11, 3.6, '#fffbe6');
  }

  function carFront(c) {
    const l = c.x - SW / 2, top = c.y - CARH, col = c.pair >= 0 ? CORAL : CAR;
    g.fillStyle = col;
    rr(l + 1, c.y, SW - 2, CART + 1, 2); g.fill();
    rr(l + 1, top, SW - 2, 7, [5, 5, 1, 1]); g.fill();
    g.fillRect(l + 2, top, 3, CARH);
    g.fillRect(l + SW - 5, top, 3, CARH);
    g.fillStyle = 'rgba(47,27,69,.35)';
    g.fillRect(l + 1, c.y + CART - 1, SW - 2, 2);
  }

  function sign(o) {
    const y = floorY(o.f) - 66;
    g.font = `700 10px ${FONT}`;
    const w = g.measureText(o.text).width + 16;
    const x = Math.max(6, Math.min(W - w - 6, o.x - w / 2));
    rr(x, y, w, 18, 4);
    fill('#fffaf0');
    stroke(SLABC, 1.4);
    g.fillStyle = PLUM;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(o.text, x + 8, y + 9.5);
  }

  function vine(v, t) {
    const y0 = floorY(v.f), y1 = floorY(v.f + 1);
    g.beginPath();
    g.moveTo(v.x, y0);
    for (let y = y0; y >= y1 - 8; y -= 6) g.lineTo(v.x + Math.sin(y * 0.09) * 3.2, y);
    stroke('#2c7a45', 4);
    for (let y = y0 - 8, i = 0; y > y1 - 4; y -= 11, i++) {
      const s = i % 2 ? 1 : -1;
      leaf(v.x, y, 14, (s > 0 ? 0 : Math.PI) - s * 0.35 + Math.sin(t * 1.5 + i) * 0.08, i % 3 ? LEAF : LEAF_L, 0.42);
    }
  }

  function seedling(o, t, need) {
    if (o.state !== 'wait') return;
    const y = o.y, b = Math.sin(t * 2.4 + o.x) * 1.4;
    g.globalAlpha = 0.35 + Math.sin(t * 3 + o.x) * 0.12;
    circle(o.x, y - 14, 20, need ? '#fff7b0' : '#ffffff');
    g.globalAlpha = 1;
    rr(o.x - 8, y - 9, 16, 9, 2);
    fill('#8a4a2b');
    line(LEAF, 2.4, [o.x, y - 9], [o.x + b * 0.4, y - 18]);
    leaf(o.x + b * 0.4, y - 17, 11, -0.6 + b * 0.05, LEAF_L, 0.45);
    leaf(o.x + b * 0.4, y - 17, 11, Math.PI + 0.6 + b * 0.05, LEAF, 0.45);
    // ガラスの覆い
    g.beginPath();
    g.moveTo(o.x - 13, y);
    g.lineTo(o.x - 13, y - 17);
    g.arc(o.x, y - 17, 13, Math.PI, 0);
    g.lineTo(o.x + 13, y);
    g.closePath();
    fill('rgba(255,255,255,.28)');
    stroke('rgba(255,255,255,.95)', 1.6);
    circle(o.x, y - 32, 2.4, BRASS);
  }

  function soilBag(o, t) {
    if (o.taken) return;
    g.save();
    g.translate(o.x, o.y + Math.sin(t * 3) * 1.2 - 1);
    rr(-11, -22, 22, 22, 5);
    fill('#7b4a86');
    rr(-8, -25, 16, 5, 2);
    fill(BRASS);
    leaf(0, -7, 9, -Math.PI / 2 - 0.5, LEAF_L, 0.5);
    leaf(0, -7, 9, -Math.PI / 2 + 0.5, LEAF_L, 0.5);
    g.restore();
  }

  function balloon(x, y, t, ready) {
    g.save();
    g.translate(x, y);
    const sway = Math.sin(t * 1.3) * 2.5;
    line(PLUM, 1.4, [-15, -20], [-30 + sway, -82]);
    line(PLUM, 1.4, [15, -20], [30 + sway, -82]);
    g.save();
    g.translate(sway, -118);
    g.beginPath();
    g.arc(0, 0, 50, Math.PI * 0.82, Math.PI * 0.18);
    g.lineTo(14, 48);
    g.lineTo(-14, 48);
    g.closePath();
    fill(ready ? CORAL : '#a88fb0');
    g.save();
    g.clip();
    g.fillStyle = ready ? '#ffe08a' : '#c4b2ca';
    g.beginPath();
    g.ellipse(0, 0, 32, 62, 0, 0, TAU);
    g.ellipse(0, 0, 14, 62, 0, 0, TAU, true);
    g.fill();
    g.restore();
    leaf(0, -50, 16, -2.2, LEAF, 0.4);
    leaf(0, -50, 16, -0.9, LEAF_L, 0.4);
    g.restore();
    rr(-19, -22, 38, 22, [3, 3, 9, 9]);
    fill('#a2602f');
    g.fillStyle = '#d38b4b';
    g.fillRect(-21, -24, 42, 5);
    g.restore();
  }

  // ---- キャラ ----

  function hero(p, t, { calm = false } = {}) {
    if (p.inv > 0 && !calm && Math.floor(p.inv * 14) % 2) return;
    g.save();
    g.translate(p.x, p.feet);
    g.scale(p.dir, 1);
    const air = !p.ground && p.climb === null, run = Math.abs(p.vx) > 5 && p.ground;
    const ph = p.walk * 0.13, cr = p.crouch ? 1 : 0;
    const bob = run ? Math.abs(Math.sin(ph)) * 1.6 : Math.sin(t * 3) * 0.5;
    if (!cr) {
      const a = run || p.climb !== null ? Math.sin(ph) * 5 : 0;
      line(PLUM, 3.6, [-4, -11], [-4 + a - (air ? 3 : 0), air ? -3 : -1.8 - Math.max(0, -a * 0.4)]);
      line(PLUM, 3.6, [4, -11], [4 - a + (air ? 4 : 0), air ? -5 : -1.8 - Math.max(0, a * 0.4)]);
    }
    g.translate(0, cr ? 8 : -bob);
    // 芽
    const lean = cr ? -1.15 : Math.max(-0.5, Math.min(0.5, -Math.abs(p.vx) * 0.0026 + (air ? p.vy * 0.0012 : 0)));
    g.save();
    g.translate(0, cr ? -25 : -31);
    g.rotate(lean);
    line(LEAF, 2.6, [0, 2], [0, -7]);
    const w = Math.sin(t * 5 + ph) * 0.12;
    leaf(0, -6, 12, -0.55 + w, LEAF_L, 0.46);
    leaf(0, -6, 12, Math.PI + 0.55 - w, LEAF, 0.46);
    g.restore();
    // 鉢
    const top = cr ? -26 : -30, bot = cr ? -9 : -8;
    g.beginPath();
    g.moveTo(-11.5, top + 4);
    g.lineTo(11.5, top + 4);
    g.lineTo(8, bot);
    g.quadraticCurveTo(0, bot + 2.5, -8, bot);
    g.closePath();
    fill(POT);
    g.beginPath();
    g.moveTo(-11.5, top + 4);
    g.lineTo(-5, top + 4);
    g.lineTo(-3.5, bot + 1);
    g.lineTo(-8, bot);
    fill(POT_D);
    rr(-13.5, top, 27, 6.4, 2.4);
    fill('#ee7a4c');
    // 顔
    const blink = (t % 3.4) < 0.12 || p.hp <= 0;
    for (const ex of [1.5, 8]) {
      if (blink) line(PLUM, 1.5, [ex - 1.8, top + 12], [ex + 1.8, top + 12]);
      else {
        g.beginPath();
        g.ellipse(ex, top + 12, 2.5, 3.2, 0, 0, TAU);
        fill('#fff8ea');
        circle(ex + 0.8, top + 12.4, 1.5, PLUM);
      }
    }
    // ひび
    if (p.hp < 3) line(PLUM, 1.2, [-9, top + 6], [-5, top + 10], [-7, top + 14], [-3, top + 18]);
    if (p.hp < 2) line(PLUM, 1.2, [11, top + 6], [6, top + 18], [9, top + 20]);
    // 風のラッパ
    const k = p.fireT > 0 ? -4 : 0;
    g.translate(k, cr ? 2 : 0);
    g.beginPath();
    g.moveTo(5, top + 17);
    g.lineTo(13, top + 16);
    g.quadraticCurveTo(17, top + 15, 20, top + 10.5);
    g.lineTo(20, top + 24);
    g.quadraticCurveTo(17, top + 20, 13, top + 19.4);
    g.lineTo(5, top + 20);
    fill(BRASS);
    line('#fff1b8', 1.6, [20, top + 11], [20, top + 23.5]);
    g.restore();
  }

  function dizzy(x, y, t) {
    for (let i = 0; i < 3; i++) {
      const a = t * 6 + (i * TAU) / 3;
      circle(x + Math.cos(a) * 11, y + Math.sin(a) * 3.4, 2, '#fff2a8');
    }
  }

  function bug(e, t) {
    const st = e.stun > 0, ph = e.walk * 0.25;
    g.save();
    if (st) { g.translate(0, -20); g.scale(1, -1); }
    for (const lx of [-8, 0, 8]) {
      const a = st ? Math.sin(t * 22 + lx) * 3 : Math.sin(ph + lx) * 3;
      line(PLUM, 2.4, [lx, -7], [lx + a, 0]);
    }
    circle(12, -8, 5.5, '#5d2140');
    circle(14, -9, 1.7, '#ffe08a');
    line('#5d2140', 1.4, [13, -12], [18, -18]);
    g.beginPath();
    g.moveTo(-14, -5);
    g.bezierCurveTo(-14, -26, 11, -26, 11, -5);
    g.closePath();
    fill('#b23a4e');
    line('#7c2440', 1.8, [-5, -20], [-6, -5]);
    line('#7c2440', 1.8, [3, -19.5], [3, -5]);
    circle(-9.5, -11, 2, '#eb8b5b');
    circle(-1, -14, 2, '#eb8b5b');
    g.restore();
  }

  function bird(e, t) {
    const st = e.stun > 0, open = st ? 0.1 : 0.16 + Math.abs(Math.sin(t * 7)) * 0.26;
    g.save();
    g.translate(0, -10 + (st ? 2 : Math.sin(t * 6) * 1.2));
    for (const s of [1, -1]) {
      g.save();
      g.rotate(open * s);
      g.beginPath();
      g.moveTo(2, 0);
      g.lineTo(21, -1.5 * s);
      g.lineTo(3, -5 * s);
      fill(s > 0 ? '#f4f7fa' : '#c9d3df');
      g.restore();
      g.beginPath();
      g.ellipse(-14, 4.4 * s, 5, 3.6, -0.5 * s, 0, TAU);
      stroke('#e2458b', 2.8);
    }
    g.beginPath();
    g.ellipse(-2, 0, 9.5, 7.5, 0, 0, TAU);
    fill('#4a55a8');
    const f = st ? 0.6 : Math.sin(t * 16);
    g.beginPath();
    g.moveTo(-6, -2);
    g.quadraticCurveTo(-10, -12 * f - 3, -1, -16 * f);
    g.quadraticCurveTo(3, -7 * f, 2, -1);
    fill('#7d8be0');
    circle(3.5, -2.4, 2.4, '#fff8ea');
    circle(4.2, -2.2, 1.2, PLUM);
    g.restore();
  }

  function plant(e, t) {
    const st = e.stun > 0;
    const headY = st ? -14 : e.aim ? (e.high ? -31 : -10) : -24 + Math.sin(t * 3) * 1.5;
    rr(-12, -11, 22, 9, 2);
    fill('#4b3f91');
    circle(-7, -2, 3, PLUM);
    circle(5, -2, 3, PLUM);
    g.beginPath();
    g.moveTo(-3, -10);
    g.quadraticCurveTo(-13, headY + 4, 0, headY);
    stroke('#2c7a45', 3.4);
    leaf(-5, -13, 11, Math.PI + 0.5, LEAF, 0.4);
    g.save();
    g.translate(2, headY);
    if (e.aim) g.scale(1.14, 1.14);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * 0.45 + (i * Math.PI * 1.1) / 6;
      line('#8c1d5c', 2, [Math.cos(a) * 7, Math.sin(a) * 7], [Math.cos(a) * 12, Math.sin(a) * 12]);
    }
    circle(0, 0, 8.4, '#dd3f86');
    g.beginPath();
    g.moveTo(0, 0);
    const j = e.aim ? 0.62 : 0.26;
    g.arc(0, 0, 9, -j, j);
    fill(PLUM);
    circle(-0.5, -4.4, 1.7, '#fff8ea');
    g.restore();
  }

  function foe(e, t) {
    g.save();
    g.translate(e.x, e.feet - e.alt);
    if (e.stun > 0 && e.stun < 0.35) g.translate(Math.sin(t * 60) * 1.3, 0);
    g.save();
    g.scale(e.dir, 1);
    ({ bug, bird, plant })[e.t](e, t);
    g.restore();
    if (e.stun > 0) dizzy(0, -e.h - 3, t);
    g.restore();
  }

  function puff(a) {
    const k = 1 - a.life / 0.5;
    g.globalAlpha = 1 - k * 0.75;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.ellipse(a.x - a.dir * i * 7, a.y, 3.5 + k * 3, 9 + k * 5 - i * 2, 0, 0, TAU);
      stroke(i ? '#ffffff' : '#fffbe0', 2.8 - i * 0.7);
    }
    g.globalAlpha = 1;
  }

  function shot(b) {
    g.save();
    g.translate(b.x, b.y);
    g.scale(Math.sign(b.vx), 1);
    g.beginPath();
    g.moveTo(9, 0);
    g.lineTo(-7, -4.5);
    g.lineTo(-3, 0);
    g.lineTo(-7, 4.5);
    g.closePath();
    fill(b.mine ? '#fff2a8' : '#dd3f86');
    stroke(PLUM, 1.2);
    g.restore();
  }

  function water(y, l, r, bottom, t) {
    const wave = (off, amp) => {
      g.beginPath();
      g.moveTo(l, bottom);
      for (let x = l; x <= r + 12; x += 12) g.lineTo(x, y + off + Math.sin(x * 0.034 + t * 2) * amp + Math.sin(x * 0.013 - t * 1.3) * amp);
      g.lineTo(r + 12, bottom);
      g.closePath();
    };
    wave(-4, 3);
    fill('rgba(120,214,228,.5)');
    wave(1, 2.4);
    fill('rgba(18,112,168,.7)');
    g.beginPath();
    for (let x = l; x <= r + 12; x += 12) g.lineTo(x, y + 1 + Math.sin(x * 0.034 + t * 2) * 2.4 + Math.sin(x * 0.013 - t * 1.3) * 2.4);
    stroke('#d9f7f4', 2);
    g.fillStyle = 'rgba(217,247,244,.5)';
    for (let i = 0; i < 26; i++) {
      const bx = l + ((i * 173.3) % (r - l)), rise = (t * (14 + (i % 5) * 6) + i * 61) % 220;
      const by = y + 220 - rise;
      if (by < bottom && by > y + 6) { g.beginPath(); g.arc(bx + Math.sin(t * 2 + i) * 3, by, 1.4 + (i % 3), 0, TAU); g.fill(); }
    }
  }

  // ---- 1 画面 ----

  // cam: { x, y, k } … 画面左上のワールド座標と拡大率
  function scene(ctx, vw, vh, s, cam, t, fx) {
    g = ctx;
    const th = THEMES[fx.theme % THEMES.length];
    g.lineCap = g.lineJoin = 'round';
    sky(vw, vh, th, cam.y * cam.k, t);
    g.save();
    g.scale(cam.k, cam.k);
    g.translate(-cam.x, -cam.y);
    const L = cam.x - 10, R = cam.x + vw / cam.k + 10, T = cam.y, B = cam.y + vh / cam.k + 10;
    const seen = f => floorY(f) > T - 20 && floorY(f) - FH < B;
    const roof = s.N - 1;

    // 地面と基礎
    g.fillStyle = '#4a2c3f';
    g.fillRect(L, 6, R - L, Math.max(0, B));
    g.fillStyle = '#6d4350';
    g.fillRect(L, 4, R - L, 10);

    for (let f = 0; f < roof; f++) if (seen(f)) room(s, f, th);
    for (const c of s.cars) shaft(s, c);
    for (let f = 0; f <= roof; f++) if (seen(f)) slab(s, f);

    // 外壁と屋上の手すり
    g.fillStyle = SLABC;
    g.fillRect(-12, floorY(roof), 12, -floorY(roof) + 10);
    g.fillRect(W, floorY(roof), 12, -floorY(roof) + 10);
    g.fillRect(-18, floorY(roof), W + 36, 3);
    for (let x = -14; x <= W + 14; x += 34) {
      if (s.cars.some(c => c.hi === roof && Math.abs(c.x - x) < SW / 2 + 8)) continue;
      line(SLABC, 2, [x, floorY(roof)], [x, floorY(roof) - 17]);
      circle(x, floorY(roof) - 18, 2.6, BRASS);
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let f = 0; f < roof; f++) {
      if (!seen(f)) continue;
      for (const x of [16, W - 16]) {
        g.font = `900 15px ${FONT}`;
        g.fillStyle = th.ink;
        g.fillText(f + 1, x, floorY(f) - 78);
      }
    }
    for (const w of s.stage.walls) {
      if (!seen(w.f)) continue;
      g.fillStyle = SLABC;
      g.fillRect(w.x - 5, floorY(w.f) - FH + SLAB, 10, FH - SLAB);
      g.fillStyle = BRASS;
      for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(w.x, floorY(w.f) - 12 - i * 21, 1.8, 0, TAU); g.fill(); }
    }

    for (const o of s.stage.signs || []) if (seen(o.f)) sign(o);
    for (const v of s.stage.vines) vine(v, t);
    for (const c of s.cars) carBack(c);
    for (const o of s.seeds) seedling(o, t, s.got < s.stage.need);
    for (const o of s.soil) soilBag(o, t);

    const lift = fx.lift || 0, ex = s.stage.exit.x, ey = floorY(roof) - lift;
    const p = s.player;
    if (s.status === 'clear') hero({ ...p, x: ex, feet: ey - 8, vx: 0, inv: 0, ground: true, crouch: false }, t, { calm: true });
    balloon(ex, ey, t, s.got >= s.stage.need);

    for (const e of s.foes) foe(e, t);
    if (s.status !== 'clear' && !fx.hideHero) hero(p, t);
    for (const c of s.cars) carFront(c);
    for (const a of s.puffs) puff(a);
    for (const b of s.shots) shot(b);

    if (fx.hints) {
      const near = callable(s);
      if (near && Math.abs(near.c.y - p.feet) > 2) bubble(p.x, p.feet - 56, '↑ 呼ぶ');
      else if (p.ground && p.on && p.on.kind === 'car' && Math.abs(p.vx) < 5) arrows(s, s.cars[p.on.i], t);
    }
    water(s.waterY, L, R, B, t);
    particles(fx.parts);
    g.restore();
  }

  function arrows(s, c, t) {
    const k = Math.sin(t * 6) * 1.5;
    g.fillStyle = '#fffbe6';
    const tri = (y, d) => { g.beginPath(); g.moveTo(c.x - 6, y); g.lineTo(c.x + 6, y); g.lineTo(c.x, y - 7 * d); g.fill(); };
    if (c.y > floorY(c.hi) + 0.5) tri(c.y - CARH - 6 - k, 1);
    if (c.y < floorY(c.lo) - 0.5) tri(c.y + CART + 7 + k, -1);
  }

  function bubble(x, y, text) {
    g.font = `900 11px ${FONT}`;
    const w = g.measureText(text).width + 14;
    rr(x - w / 2, y - 9, w, 18, 9);
    fill(PLUM);
    g.fillStyle = '#fff8ea';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, x, y + 0.5);
  }

  function particles(list) {
    for (const q of list) {
      const a = Math.min(1, q.life / (q.max * 0.5));
      g.globalAlpha = Math.max(0, a);
      if (q.text) {
        g.font = `900 ${q.size}px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = 4;
        g.strokeStyle = PLUM;
        g.strokeText(q.text, q.x, q.y);
        g.fillStyle = q.color;
        g.fillText(q.text, q.x, q.y);
      } else if (q.leaf) leaf(q.x, q.y, q.size * 2.4, q.rot, q.color, 0.4);
      else circle(q.x, q.y, q.size * a, q.color);
    }
    g.globalAlpha = 1;
  }

  // ---- 画面に固定の表示 ----

  function hudPot(x, y, k, full) {
    g.save();
    g.translate(x, y);
    g.scale(k, k);
    g.globalAlpha = full ? 1 : 0.35;
    g.beginPath();
    g.moveTo(-9, -4);
    g.lineTo(9, -4);
    g.lineTo(6, 10);
    g.lineTo(-6, 10);
    g.closePath();
    fill(full ? POT : PLUM);
    rr(-11, -8, 22, 6, 2);
    fill(full ? '#ee7a4c' : PLUM);
    if (full) { leaf(0, -8, 9, -0.7, LEAF_L, 0.5); leaf(0, -8, 9, Math.PI + 0.7, LEAF, 0.5); }
    g.restore();
  }

  function hud(ctx, vw, vh, s, o) {
    g = ctx;
    const small = vw < 620, pad = small ? 10 : 18, h = small ? 40 : 46;
    // 左上: 鉢(体力)と残り
    rr(pad, pad, small ? 122 : 150, h, h / 2);
    fill('rgba(255,250,240,.93)');
    const k = small ? 0.92 : 1.1;
    for (let i = 0; i < 3; i++) hudPot(pad + 23 + i * 24 * k, pad + h / 2 + 1, k * 0.95, i < s.player.hp);
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillStyle = PLUM;
    g.font = `900 ${small ? 15 : 17}px ${FONT}`;
    g.fillText(`×${o.lives}`, pad + 18 + 72 * k, pad + h / 2 + 1);

    // 中央: 苗
    const n = s.seeds.length, sw = n * 22 + (small ? 22 : 30);
    const cx = small ? pad + 122 + 8 + sw / 2 : vw / 2, cy = pad + h / 2;
    rr(cx - sw / 2, pad, sw, h, h / 2);
    fill('rgba(255,250,240,.93)');
    let got = s.got, lost = s.seeds.filter(q => q.state === 'lost').length;
    for (let i = 0; i < n; i++) {
      const x = cx + (i - (n - 1) / 2) * 22, on = i < got, dead = i >= n - lost;
      g.globalAlpha = on ? 1 : 0.28;
      line(on ? LEAF : PLUM, 2.4, [x, cy + 10], [x, cy]);
      leaf(x, cy + 1, 11, -0.75, on ? LEAF_L : PLUM, 0.5);
      leaf(x, cy + 1, 11, Math.PI + 0.75, on ? LEAF : PLUM, 0.5);
      g.globalAlpha = 1;
      if (dead) line('#1c78ad', 2.6, [x - 7, cy - 6], [x + 7, cy + 8]);
      if (i === s.stage.need - 1 && n > s.stage.need) line(CORAL, 2.4, [x + 11, cy - 12], [x + 11, cy + 12]);
    }

    // 右上: 得点(ボタンの左)
    g.textAlign = 'right';
    g.font = `900 ${small ? 19 : 26}px ${FONT}`;
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(255,250,240,.93)';
    const sx = vw - (small ? pad : pad + 108), sy = small ? pad + h + 24 : pad + h / 2 + 1;
    g.strokeText(s.score.toLocaleString(), sx, sy);
    g.fillStyle = PLUM;
    g.fillText(s.score.toLocaleString(), sx, sy);

    // 左端: 塔の見取り図(水・苗・自分)
    const top = pad + h + 18, H = Math.min(vh * (small ? 0.3 : 0.52), 300), x = pad + 8, w = small ? 12 : 16;
    const span = (s.N - 1) * FH + 70, my = y => top + H - ((70 - y) / span) * H;
    rr(x - 4, top - 6, w + 8, H + 12, 8);
    fill('rgba(255,250,240,.93)');
    g.fillStyle = 'rgba(47,27,69,.22)';
    for (let f = 0; f < s.N; f++) g.fillRect(x, my(floorY(f)), w, 1.4);
    g.fillStyle = '#1c78ad';
    const wy = Math.max(top, my(s.waterY));
    g.fillRect(x, wy, w, top + H - wy);
    for (const q of s.seeds) if (q.state === 'wait') circle(x + 3 + (q.x / W) * (w - 6), my(q.y - 40), 2.8, LEAF);
    circle(x + 3 + (s.player.x / W) * (w - 6), my(s.player.feet - 30), 4.6, POT);
    if (s.waterOn && s.waterY - s.player.feet < FH * 1.4 && Math.floor(o.t * 4) % 2) {
      g.textAlign = 'center';
      g.font = `900 ${small ? 17 : 22}px ${FONT}`;
      g.lineWidth = 6;
      g.strokeStyle = '#fffaf0';
      g.strokeText('水がすぐ下まで来ている', vw / 2, pad + h + (small ? 58 : 34));
      g.fillStyle = '#12628f';
      g.fillText('水がすぐ下まで来ている', vw / 2, pad + h + (small ? 58 : 34));
    }
  }

  root.MZ.draw = { scene, hud, THEMES };
})(globalThis);
