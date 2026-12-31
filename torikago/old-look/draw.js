// トリカゴホテル — 絵。画像は使わず、図形だけで canvas に描く。
(function (root) {
  'use strict';
  const { W, FH, SLAB, SW, CARH, CART, floorY, callable, doorAt } = root.TK.core;

  const INK = '#1f1a33', CARPET = '#8f2f45', GOLD = '#f2c14e', GOLD_D = '#b98420', IVORY = '#fff3d6';
  const TEAL = '#1f8a83', ORANGE = '#f0703a', BROWN = '#8a5a3c', ROSE = '#e88a6c';
  const TEXT = '"BIZ UDPGothic","Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif';
  const DECO = '"Kaisei Decol","Hiragino Mincho ProN","Yu Mincho",serif';
  const TAU = Math.PI * 2;

  const THEMES = [
    { wall: '#93cdc2', motif: '#80bfb3', panel: '#5f9f96', frame: '#3f7a73' },
    { wall: '#f3bfa6', motif: '#e9ae93', panel: '#c98368', frame: '#9a5a44' },
    { wall: '#ead189', motif: '#dfc273', panel: '#b99746', frame: '#8a6d28' },
    { wall: '#b9ade4', motif: '#aa9dda', panel: '#7f71b8', frame: '#594c93' },
  ];

  let g = null;
  const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
  function fill(c) { g.fillStyle = c; g.fill(); }
  function stroke(c, w) { g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
  function circle(x, y, r, c) { g.beginPath(); g.arc(x, y, r, 0, TAU); fill(c); }
  function oval(x, y, rx, ry, c, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); fill(c); }
  function poly(c, ...pts) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); fill(c); }
  function line(c, w, ...pts) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); stroke(c, w); }
  function label(text, x, y, size, c, { font = TEXT, weight = 700, align = 'center' } = {}) {
    g.font = `${weight} ${size}px ${font}`;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillStyle = c;
    g.fillText(text, x, y);
  }
  const mix = (a, b, k) => {
    const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const [x, y] = [p(a), p(b)];
    return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`;
  };

  // ---- 夜の街(夜明けへ少しずつ変わる) ----

  function sky(vw, vh, dawn, camY, t) {
    const gr = g.createLinearGradient(0, 0, 0, vh);
    gr.addColorStop(0, mix('#1a1d49', '#5f9bd0', dawn));
    gr.addColorStop(1, mix('#6a4f9c', '#ffbf8f', dawn));
    g.fillStyle = gr;
    g.fillRect(0, 0, vw, vh);
    const r = rng(77), m = Math.min(vw, vh);
    g.globalAlpha = 1 - dawn;
    for (let i = 0; i < 70; i++) {
      const x = r() * vw, y = r() * vh * 0.7, k = r();
      g.globalAlpha = (1 - dawn) * (0.35 + 0.5 * Math.abs(Math.sin(t * (0.5 + k) + i)));
      circle(x, y, 0.7 + k * 1.2, '#fff');
    }
    g.globalAlpha = 1;
    // 三日月は沈み、入れ替わりに朝日が昇る
    const mx = vw * 0.8, my = vh * (0.13 + dawn * 0.5), mr = m * 0.075;
    g.globalAlpha = 1 - dawn;
    g.beginPath();
    g.arc(mx, my, mr, 0.35, 4.4);
    g.quadraticCurveTo(mx - mr * 0.25, my + mr * 0.1, mx + mr * Math.cos(0.35), my + mr * Math.sin(0.35));
    fill('#fff0c2');
    g.globalAlpha = dawn;
    circle(vw * 0.2, vh * (1.1 - dawn * 0.45), m * 0.13, '#fff3d0');
    g.globalAlpha = 1;
    const base = vh * 0.92 - camY * 0.06;
    for (const [c, k, seed] of [['#3a3270', 1, 9], ['#2a2456', 0.62, 23]]) {
      const q = rng(seed);
      for (let x = -20; x < vw + 40;) {
        const w = 34 + q() * 60, h = m * (0.14 + q() * 0.4) * k, y = base - h;
        g.fillStyle = mix(c, k === 1 ? '#a97fa8' : '#7d6596', dawn);
        g.fillRect(x, y, w, vh - y + 20);
        if (q() < 0.5) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w / 2, y - 22); g.lineTo(x + w, y); g.fill(); }
        g.fillStyle = `rgba(255,216,130,${0.65 * (1 - dawn)})`;
        for (let i = 0; i < 9; i++) if (q() < 0.5) g.fillRect(x + 7 + (i % 3) * (w - 14) / 3, y + 12 + Math.floor(i / 3) * 18, 4.5, 7);
        x += w + 3 + q() * 12;
      }
    }
  }

  // ---- 館 ----

  function room(s, f, th) {
    const y = floorY(f), top = y - FH;
    g.save();
    g.beginPath();
    g.rect(0, top, W, FH);
    g.clip();
    g.fillStyle = th.wall;
    g.fillRect(0, top, W, FH);
    // 尾羽の壁紙
    g.strokeStyle = th.motif;
    g.lineWidth = 2;
    for (let row = 0; row < 3; row++) {
      for (let x = (row % 2) * 18; x <= W; x += 36) {
        for (const q of [15, 9]) { g.beginPath(); g.arc(x, top + 32 + row * 19, q, Math.PI, 0); g.stroke(); }
      }
    }
    g.fillStyle = th.panel;
    g.fillRect(0, y - 25, W, 25);
    g.fillStyle = th.frame;
    g.fillRect(0, y - 27, W, 2.4);
    for (let x = 6; x < W - 30; x += 44.5) { rr(x, y - 20, 34, 14, 3); stroke(th.frame, 1); }
    g.restore();
    // 額縁(ドアや縦穴と重ならない所だけ)
    const r = rng(31 + f * 97 + s.N * 11);
    for (let x = 46; x < W - 30; x += 62) {
      const kind = r();
      if (kind > 0.62) continue;
      const clear = s.doors.every(d => d.f !== f || Math.abs(d.x - x) > 48) &&
        s.cars.every(c => f < c.lo || f > c.hi || Math.abs(c.x - x) > SW / 2 + 22) &&
        s.stage.walls.every(w => w.f !== f || Math.abs(w.x - x) > 26) && !(s.stage.signs || []).some(o => o.f === f && Math.abs(o.x - x) < 90);
      if (!clear) continue;
      if (kind < 0.36) {
        rr(x - 14, y - 74, 28, 34, 3);
        fill(GOLD_D);
        g.fillStyle = IVORY;
        g.fillRect(x - 10.5, y - 70.5, 21, 27);
        oval(x, y - 54, 6, 7.5, th.frame);
        circle(x + 1, y - 64, 4, th.frame);
        poly(GOLD, [x + 4, y - 66], [x + 9, y - 63.5], [x + 4, y - 62]);
      } else {
        poly(th.frame, [x - 9, y - 16], [x + 9, y - 16], [x + 6, y], [x - 6, y]);
        for (let k = -2; k <= 2; k++) {
          g.beginPath();
          g.moveTo(x, y - 15);
          g.quadraticCurveTo(x + k * 5, y - 40, x + k * 12, y - 44 + Math.abs(k) * 7);
          stroke('#2f7d5b', 3.4);
        }
      }
    }
  }

  function slab(s, f) {
    const y = floorY(f);
    const cuts = s.cars.filter(c => f > c.lo && f <= c.hi).map(c => [c.x - SW / 2, c.x + SW / 2]).sort((a, b) => a[0] - b[0]);
    let x = 0;
    for (const [a, b] of [...cuts, [W, W]]) {
      if (a > x) {
        g.fillStyle = CARPET;
        g.fillRect(x, y, a - x, SLAB);
        g.fillStyle = GOLD;
        g.fillRect(x, y + SLAB - 2.4, a - x, 2.4);
        g.fillStyle = '#b8485c';
        g.fillRect(x, y, a - x, 2);
      }
      x = b;
    }
  }

  function shaft(s, c) {
    const top = floorY(c.hi) - FH + SLAB, bottom = floorY(c.lo), l = c.x - SW / 2;
    g.fillStyle = '#1c2f3c';
    g.fillRect(l, top, SW, bottom - top);
    g.fillStyle = 'rgba(255,255,255,.08)';
    for (let y = top + 12; y < bottom; y += 24) {
      g.fillRect(l + 3, y, 7, 12);
      g.fillRect(l + SW - 10, y, 7, 12);
    }
    line('#c8d3d8', 1.5, [c.x - 3, top + 4], [c.x - 3, c.y - CARH - 14]);
    line('#c8d3d8', 1.5, [c.x + 3, top + 4], [c.x + 3, c.y - CARH - 14]);
    circle(c.x, top + 5, 6.5, c.pair >= 0 ? ROSE : GOLD);
    if (c.pair >= 0 && !c.slave) line(ROSE, 2.4, [c.x, top + 2], [s.cars[c.pair].x, top + 2]);
  }

  // カゴは鳥かご
  function carBack(c) {
    const l = c.x - SW / 2 + 3, w = SW - 6, top = c.y - CARH;
    g.beginPath();
    g.moveTo(l, c.y);
    g.lineTo(l, top + 16);
    g.quadraticCurveTo(l, top - 2, c.x, top - 2);
    g.quadraticCurveTo(l + w, top - 2, l + w, top + 16);
    g.lineTo(l + w, c.y);
    fill(c.pair >= 0 ? '#5b3140' : '#4d3a2c');
    circle(c.x, top + 13, 4.4, '#fff2b5');
    g.globalAlpha = 0.16;
    circle(c.x, top + 18, 20, '#fff2b5');
    g.globalAlpha = 1;
  }

  function carFront(c) {
    const l = c.x - SW / 2, top = c.y - CARH, col = c.pair >= 0 ? ROSE : GOLD;
    g.globalAlpha = 0.5;
    for (const k of [0.3, 0.5, 0.7]) line(col, 1.3, [l + SW * k, top + 2], [l + SW * k, c.y]);
    g.globalAlpha = 1;
    g.beginPath();
    g.moveTo(l + 3, c.y);
    g.lineTo(l + 3, top + 16);
    g.quadraticCurveTo(l + 3, top - 2, c.x, top - 2);
    g.quadraticCurveTo(l + SW - 3, top - 2, l + SW - 3, top + 16);
    g.lineTo(l + SW - 3, c.y);
    stroke(col, 3);
    line(col, 2, [l + 3, top + 24], [l + SW - 3, top + 24]);
    g.beginPath();
    g.arc(c.x, top - 7, 4.5, 0, TAU);
    stroke(col, 2.4);
    rr(l + 1, c.y, SW - 2, CART + 1, 3);
    fill(col);
  }

  // ---- ドア ----

  function icon(who, x, y, k, c) {
    g.save();
    g.translate(x, y);
    g.scale(k, k);
    if (who === 'trumpet') {
      line(c, 2, [-8, 0], [4, 0]);
      poly(c, [2, 0], [9, -5], [9, 5]);
      rr(-4, 0, 6, 4.5, 2);
      stroke(c, 1.6);
    } else if (who === 'piano') {
      rr(-8, -6, 16, 12, 1.5);
      stroke(c, 1.7);
      for (const q of [-3.5, 0.5, 4.5]) { g.fillStyle = c; g.fillRect(q - 1.2, -6, 2.6, 7); }
    } else if (who === 'bass') {
      oval(0, 5, 5.5, 4.6, c);
      oval(0, 0, 4.2, 3.6, c);
      line(c, 2, [0, 0], [0, -10]);
      line(c, 1.6, [-2.5, -9], [2.5, -9]);
    } else if (who === 'clarinet') {
      line(c, 2.8, [-6, -7], [5, 6]);
      poly(c, [3, 7.5], [7, 4], [9, 9]);
      line(c, 1.4, [-1, -5], [1.5, -3]);
    } else if (who === 'drum') {
      rr(-7, -2, 14, 8, 2);
      fill(c);
      g.beginPath();
      g.ellipse(0, -3, 7, 2.6, 0, 0, TAU);
      stroke(c, 1.5);
      line(c, 1.4, [-8, -9], [-1, -4]);
      line(c, 1.4, [8, -9], [1, -4]);
    }
    g.restore();
  }

  function note(x, y, k, c) {
    g.save();
    g.translate(x, y);
    g.scale(k, k);
    oval(-3.5, 5, 3.2, 2.4, c, -0.4);
    oval(4.5, 3.4, 3.2, 2.4, c, -0.4);
    line(c, 1.7, [-0.8, 4.5], [-0.8, -6], [7.2, -7.6], [7.2, 3]);
    line(c, 2.6, [-0.8, -5.4], [7.2, -7]);
    g.restore();
  }

  function sigil(kind, x, y, c) {
    if (kind === 'moon') {
      g.beginPath();
      g.arc(x, y, 5.6, 0.6, TAU - 0.6);
      g.quadraticCurveTo(x - 1, y, x + 5.6 * Math.cos(0.6), y + 5.6 * Math.sin(0.6));
      fill(c);
    } else {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? 2.6 : 6.3;
        g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
      }
      g.closePath();
      fill(c);
    }
  }

  function door(s, d, i, t) {
    const y = floorY(d.f), p = s.player, busy = p.door && p.door.i === i;
    const sheet = d.who && !d.done, o = clamp(Math.sin(Math.min(1, d.open / 0.35) * Math.PI * 0.5), 0, 1);
    if (d.goal) return exitDoor(s, d, t);
    const w = 30, h = 60, l = d.x - w / 2;
    const [col, dark] = sheet ? [IVORY, '#d8bd84'] : d.link ? [TEAL, '#14605b'] : ['#6d4a55', '#4b303b'];
    if (sheet) {
      g.globalAlpha = 0.3 + Math.sin(t * 3 + d.x) * 0.12;
      rr(l - 9, y - h - 9, w + 18, h + 9, [24, 24, 0, 0]);
      fill('#fff8d8');
      g.globalAlpha = 1;
    }
    rr(l - 4, y - h - 4, w + 8, h + 4, [19, 19, 0, 0]);
    fill(sheet ? GOLD : '#3d2836');
    rr(l, y - h, w, h, [15, 15, 0, 0]);
    fill(o > 0 || busy ? '#ffdf94' : INK);
    // 開くと扉が細くなる
    const ww = w * (1 - o * 0.82);
    g.save();
    rr(l, y - h, w, h, [15, 15, 0, 0]);
    g.clip();
    g.fillStyle = col;
    g.fillRect(l, y - h, ww, h);
    if (o < 0.5) {
      rr(l + 5, y - 26, ww - 10, 20, 2);
      stroke(dark, 1.6);
      rr(l + 5, y - h + 7, ww - 10, 24, [9, 9, 2, 2]);
      stroke(dark, 1.6);
      circle(l + ww - 4, y - 28, 2, sheet ? GOLD_D : GOLD);
    }
    g.restore();
    if (o < 0.5) {
      if (sheet) note(d.x - 1, y - 40, 1, INK);
      else if (d.link) sigil(d.link, d.x, y - 40, '#fff3b0');
      else if (d.soup && !d.done) {
        rr(d.x - 6, y - 43, 11, 8, [1, 1, 5, 5]);
        fill(GOLD);
        g.beginPath();
        g.arc(d.x + 6, y - 40, 2.6, -1.4, 1.4);
        stroke(GOLD, 1.5);
        for (const q of [-3, 1]) line(IVORY, 1.2, [d.x + q, y - 45], [d.x + q + 1.5, y - 48.5 - Math.sin(t * 4 + q)]);
      }
    }
  }

  function exitDoor(s, d, t) {
    const y = floorY(d.f), ready = s.saved.length >= s.need, w = 48, h = 66, l = d.x - w / 2;
    rr(l - 5, y - h - 5, w + 10, h + 5, 6);
    fill(ready ? GOLD : '#4a4168');
    g.fillStyle = ready ? '#fff1c0' : '#2b2547';
    g.fillRect(l, y - h, w, h);
    // 上へ続く階段
    for (let i = 0; i < 6; i++) {
      g.fillStyle = ready ? mix('#d99a3a', '#fff1c0', i / 6) : mix('#5b5186', '#2b2547', i / 6);
      g.fillRect(l + i * 8, y - 8 - i * 9, w - i * 8, 9);
    }
    rr(d.x - 26, y - h - 17, 52, 14, 4);
    fill(ready ? CARPET : '#4a4168');
    label('ゴンドラ', d.x, y - h - 9.6, 9.5, ready ? '#fff1c0' : '#a79ccb');
    if (ready) for (let i = 0; i < 7; i++) circle(l - 2 + i * 8.7, y - h - 1.5, 2, Math.floor(t * 5 + i) % 2 ? '#fff' : '#ff9d5c');
  }

  function sign(o) {
    const y = floorY(o.f) - 88;
    g.font = `700 9.5px ${TEXT}`;
    const w = g.measureText(o.text).width + 14, x = clamp(o.x - w / 2, 6, W - w - 6);
    rr(x, y, w, 16, 8);
    fill(INK);
    g.fillStyle = '#ffe9b5';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(o.text, x + 7, y + 8.5);
  }

  // ---- 屋上と白鳥のゴンドラ ----

  function rooftop(s, t, away) {
    const y = floorY(s.stage.floors), gx = s.stage.doors.find(d => d.goal).x;
    g.fillStyle = CARPET;
    g.fillRect(-14, y - 4, W + 28, 14);
    g.fillStyle = GOLD;
    g.fillRect(-14, y - 6, W + 28, 3);
    // 看板
    const cx = gx < 300 ? 460 : gx > 420 ? 260 : 560;
    const name = 'トリカゴホテル', size = 34, step = cx === 560 ? 40 : 46;
    [...name].forEach((ch, i) => {
      const x = cx + (i - (name.length - 1) / 2) * step * (cx === 560 ? 0.95 : 1);
      line('#3a3270', 3, [x, y - 6], [x, y - 24]);
      g.save();
      g.shadowColor = '#ffb04a';
      g.shadowBlur = 14;
      label(ch, x, y - 42, size, Math.sin(t * 1.7 + i * 2.1) > -0.985 ? '#ffe6a3' : '#8a6a4a', { font: DECO });
      g.restore();
    });
    // 索道: 街の向こう(左)へのびる
    const post = gx + 34, ry = y - 96;
    line('#3a3270', 5, [post, y - 5], [post, ry]);
    line('#3a3270', 3, [post, y - 40], [post + 18, y - 5]);
    line('#e4dcf5', 1.8, [post, ry], [gx, ry + 1], [-900, ry + 190]);
    circle(post, ry, 6, GOLD);
    const x = gx - away, wy = ry + 1 + Math.max(0, away) * (189 / (gx + 900));
    swan(x, wy, t, s.status === 'clear' ? s.player : null, away);
  }

  function swan(x, y, t, rider, away) {
    g.save();
    g.translate(x, y);
    g.rotate(Math.sin(t * 1.6) * 0.035 + (away > 2 ? 0.06 : 0));
    circle(0, 0, 5, INK);
    line(INK, 2.4, [0, 0], [0, 40]);
    if (rider) { g.save(); g.translate(2, 72); g.scale(-1, 1); bird({ ...rider, vx: 0, ground: true, crouch: false, inv: 0, fireT: 0 }, t); g.restore(); }
    // 首
    g.beginPath();
    g.moveTo(-24, 66);
    g.bezierCurveTo(-44, 50, -22, 34, -36, 26);
    stroke('#ffffff', 8.5);
    circle(-36, 26, 6.6, '#fff');
    poly(ORANGE, [-41, 23], [-52, 28], [-41, 30]);
    circle(-38, 24.6, 1.5, INK);
    // 胴(舟)
    g.beginPath();
    g.moveTo(-32, 60);
    g.quadraticCurveTo(-28, 90, 4, 90);
    g.quadraticCurveTo(34, 90, 44, 52);
    g.quadraticCurveTo(26, 64, -32, 60);
    fill('#ffffff');
    g.beginPath();
    g.moveTo(-14, 68);
    g.quadraticCurveTo(8, 88, 34, 62);
    stroke('#c9d3ec', 2.4);
    g.beginPath();
    g.moveTo(-6, 66);
    g.quadraticCurveTo(10, 78, 28, 62);
    stroke('#c9d3ec', 2);
    line(GOLD, 3, [-31, 61], [41, 57]);
    g.restore();
  }

  // ---- 鳥たち ----

  // 主人公コマドリ
  function bird(p, t) {
    const air = !p.ground, run = Math.abs(p.vx) > 5 && p.ground, ph = p.walk * 0.13;
    const c = p.crouch ? 1 : 0, bob = run ? Math.abs(Math.sin(ph)) * 1.8 : Math.sin(t * 3) * 0.5;
    if (!c) {
      const a = run ? Math.sin(ph) * 6 : 0;
      line('#c8692a', 2.6, [-3, -10], [-3 + a - (air ? 4 : 0), air ? -3 : -1], [1 + a - (air ? 4 : 0), air ? -3 : -1]);
      line('#c8692a', 2.6, [3, -10], [3 - a + (air ? 3 : 0), air ? -5 : -1], [7 - a + (air ? 3 : 0), air ? -5 : -1]);
    }
    g.translate(0, c ? 11 : -bob);
    // 尾と襟巻き
    poly('#5f3b27', [-8, -20], [-20, -16 - (air ? 6 : 0)], [-18, -11 - (air ? 6 : 0)], [-7, -13]);
    const flow = run || air ? 12 : 5;
    g.beginPath();
    g.moveTo(-3, -26);
    g.quadraticCurveTo(-10, -28 + Math.sin(t * 9) * 2, -10 - flow, -23 + Math.sin(t * 9 + 1) * 3);
    stroke(TEAL, 4.4);
    oval(0, -17, 10.5, c ? 8.5 : 10.5, BROWN);
    oval(3.6, -16, 7.4, c ? 7 : 8.8, '#fff0dc');
    oval(4, -20, 7, 6.4, ORANGE);
    // 頭
    const hy = c ? -26 : -30;
    circle(2.6, hy, 8.2, BROWN);
    oval(6, hy + 1.6, 5.4, 5.6, ORANGE);
    poly('#ffcf5a', [10, hy - 2], [17, hy + 1], [10, hy + 3.4]);
    circle(6.4, hy - 1.8, 2.2, '#fff');
    circle(7, hy - 1.6, 1.4, INK);
    line(TEAL, 4, [-3, hy + 7], [7, hy + 7.6]);
    // 中折れ帽
    rr(-5, hy - 14, 14, 8, [4, 4, 0, 0]);
    fill('#2b3f63');
    g.fillStyle = GOLD;
    g.fillRect(-5, hy - 8.4, 14, 2.4);
    rr(-9, hy - 6.6, 23, 2.8, 1.4);
    fill('#2b3f63');
    // 種鉄砲
    const k = p.fireT > 0 ? -3 : 0, gy = c ? -20 : -26 + bob;
    line('#6b4028', 4, [1, -17], [9 + k, gy + 2]);
    rr(8 + k, gy - 2.4, 13, 4.4, 1.6);
    fill('#3d4a5c');
    g.fillStyle = GOLD;
    g.fillRect(19 + k, gy - 3, 2.6, 5.6);
    if (p.fireT > 0) circle(25, gy, 4.6, '#fff2b5');
  }

  function hero(p, t) {
    if (p.inv > 0 && Math.floor(p.inv * 14) % 2) return;
    g.save();
    g.translate(p.x, p.feet);
    g.scale(p.dir, 1);
    bird(p, t);
    g.restore();
  }

  // カラスとフクロウのエージェント
  function agent(e, t) {
    const owl = e.t === 'owl', low = e.h < 30, run = !e.aim && !e.hold && !low, ph = e.walk * 0.15;
    g.save();
    g.translate(e.x, e.feet);
    if (e.born > 0) { g.globalAlpha = clamp(1.4 - e.born * 2.4, 0, 1); }
    g.scale(e.dir, 1);
    const coat = e.flash > 0 ? '#fff' : owl ? '#5a2f4d' : '#3f4663', dark = owl ? '#6d4c35' : '#22243a';
    if (low) line(dark, 3, [-6, -6], [-9, -1], [-1, -1], [5, -7], [6, -1], [10, -1]);
    else {
      const a = run ? Math.sin(ph) * 5 : 3;
      line(owl ? '#d49a3a' : '#6f7694', 2.8, [-3, -9], [-3 - a, -1], [1 - a, -1]);
      line(owl ? '#d49a3a' : '#6f7694', 2.8, [3, -9], [3 + a, -1], [7 + a, -1]);
    }
    g.translate(0, low ? 13 : 0);
    const w = owl ? 11 : 8.5;
    poly(dark, [-6, -22], [-17, -12], [-8, -11]);
    g.beginPath();
    g.moveTo(-w + 1, -27);
    g.lineTo(w - 1, -27);
    g.lineTo(w + 1.5, low ? -17 : -8);
    g.lineTo(-w - 2, low ? -17 : -8);
    g.closePath();
    fill(coat);
    poly('#f4efe6', [1, -27], [7, -27], [5, -19]);
    line(owl ? GOLD : '#c79bff', 2, [4.6, -26], [4.8, -20]);
    if (owl) {
      circle(1, -32, 9, dark);
      poly(dark, [-6, -38], [-5, -45], [0, -40]);
      poly(dark, [3, -40], [8, -45], [8.5, -37]);
      circle(5.6, -33, 4.4, '#ffe18a');
      circle(6.6, -33, 1.9, INK);
      g.beginPath();
      g.arc(5.6, -33, 5.2, 0, TAU);
      stroke(GOLD, 1.5);
      poly('#d49a3a', [8.6, -30.6], [13, -28.6], [8, -27]);
    } else {
      circle(1, -32, 7.4, dark);
      poly('#8d93ad', [6, -34.5], [20, -30.4], [6, -28.4]);
      rr(1.4, -36, 8.6, 4.2, 1.6);
      fill('#ffcf5a');
      line(INK, 1.3, [1.6, -35], [-5, -34]);
      poly(dark, [-3, -38], [-9, -42], [-2, -35]);
    }
    const gy = e.aim || e.hold ? (low ? -23 : -28) : -18;
    line(coat, 4.4, [0, -23], [8, gy + 1.5]);
    rr(7, gy - 2, 13, 4, 1.4);
    fill('#0f0e1c');
    if (e.aim) circle(20.5, gy, 2 + Math.abs(Math.sin(t * 20)) * 1.4, '#ff7a5c');
    g.restore();
  }

  function shot(b) {
    const d = Math.sign(b.vx);
    g.globalAlpha = 0.45;
    line(b.mine ? '#fff2b5' : '#ff9d8a', 3, [b.x - d * (b.mine ? 20 : 12), b.y], [b.x, b.y]);
    g.globalAlpha = 1;
    oval(b.x, b.y, 4.6, 3, b.mine ? '#fffbe0' : '#ff5e4a');
    g.beginPath();
    g.ellipse(b.x, b.y, 4.6, 3, 0, 0, TAU);
    stroke(INK, 1);
  }

  // ---- 1 画面 ----

  // cam: { x, y, k } … 画面左上のワールド座標と拡大率
  function scene(ctx, vw, vh, s, cam, t, fx) {
    g = ctx;
    const th = THEMES[fx.theme % THEMES.length], top = s.stage.floors;
    g.lineCap = g.lineJoin = 'round';
    sky(vw, vh, fx.dawn || 0, cam.y * cam.k, t);
    g.save();
    g.scale(cam.k, cam.k);
    g.translate(-cam.x, -cam.y);
    const L = cam.x - 10, R = cam.x + vw / cam.k + 10, T = cam.y, B = cam.y + vh / cam.k + 10;
    const seen = f => floorY(f) > T - 20 && floorY(f) - FH < B;

    g.fillStyle = '#241f3d';
    g.fillRect(L, 8, R - L, Math.max(0, B));
    g.fillStyle = '#4b4270';
    g.fillRect(L, 6, R - L, 6);

    for (let f = 0; f < top; f++) if (seen(f)) room(s, f, th);
    s.doors.forEach((d, i) => { if (seen(d.f)) door(s, d, i, t); });
    for (const c of s.cars) shaft(s, c);
    for (let f = 0; f < top; f++) if (seen(f)) slab(s, f);
    if (floorY(top) > T - 40) rooftop(s, t, fx.away || 0);

    for (const x of [-14, W]) {
      g.fillStyle = CARPET;
      g.fillRect(x, floorY(top), 14, -floorY(top) + SLAB);
      g.fillStyle = GOLD;
      for (let f = 0; f <= top; f++) g.fillRect(x, floorY(f), 14, 3);
    }
    for (let f = 0; f < top; f++) {
      if (!seen(f)) continue;
      for (const x of [16, W - 16]) {
        circle(x, floorY(f) - 76, 8.5, th.frame);
        label(f + 1, x, floorY(f) - 75.5, 10.5, '#fff');
      }
    }
    for (const w of s.stage.walls) {
      if (!seen(w.f)) continue;
      const y = floorY(w.f);
      g.fillStyle = th.frame;
      g.fillRect(w.x - 6, y - FH + SLAB, 12, FH - SLAB);
      g.fillStyle = th.panel;
      g.fillRect(w.x - 2.5, y - FH + SLAB, 5, FH - SLAB);
      g.fillStyle = GOLD;
      g.fillRect(w.x - 8, y - 8, 16, 8);
      g.fillRect(w.x - 8, y - FH + SLAB, 16, 5);
    }
    for (const o of s.stage.signs || []) if (seen(o.f)) sign(o);
    for (const c of s.cars) carBack(c);
    for (const e of s.foes) agent(e, t);
    const p = s.player;
    if (!p.door && s.status !== 'clear' && !fx.hideHero) hero(p, t);
    for (const c of s.cars) carFront(c);
    for (const b of s.shots) shot(b);
    if (fx.hints) hints(s, t);
    particles(fx.parts);
    g.restore();
  }

  function hints(s, t) {
    const p = s.player;
    if (p.door) {
      const d = s.doors[p.door.i], y = p.feet - 84;
      const k = p.door.mode === 'who' ? p.door.t / 0.9 : p.door.mode === 'hide' ? 1 - p.door.t / 3 : -1;
      if (k >= 0) {
        rr(d.x - 18, y, 36, 6, 3);
        fill(INK);
        rr(d.x - 16.5, y + 1.5, 33 * clamp(k, 0.05, 1), 3, 1.5);
        fill(p.door.mode === 'who' ? GOLD : '#9fe3dc');
      }
      return;
    }
    const i = doorAt(s), near = i < 0 && callable(s);
    if (i >= 0) {
      const d = s.doors[i];
      const text = d.goal ? '↑ 脱出' : d.who && !d.done ? '↑ 楽譜' : d.link ? '↑ 抜ける' : d.soup && !d.done && p.hp < 3 ? '↑ 夜食' : '↑ 隠れる';
      bubble(d.x, p.feet - (d.goal ? 100 : 76), text);
    } else if (near && Math.abs(near.c.y - p.feet) > 2) bubble(p.x, p.feet - 60, '↑ 呼ぶ');
    else if (p.ground && p.on && p.on.kind === 'car' && Math.abs(p.vx) < 5) {
      const c = s.cars[p.on.i], k = Math.sin(t * 6) * 1.5;
      if (c.y > floorY(c.hi) + 0.5) poly('#fff6d6', [c.x - 6, c.y - CARH - 16 - k], [c.x + 6, c.y - CARH - 16 - k], [c.x, c.y - CARH - 23 - k]);
      if (c.y < floorY(c.lo) - 0.5) poly('#fff6d6', [c.x - 6, c.y + 13 + k], [c.x + 6, c.y + 13 + k], [c.x, c.y + 20 + k]);
    }
  }

  function bubble(x, y, text) {
    g.font = `700 10.5px ${TEXT}`;
    const w = g.measureText(text).width + 14;
    rr(x - w / 2, y - 9, w, 18, 9);
    fill(IVORY);
    stroke(INK, 1.6);
    label(text, x, y + 0.6, 10.5, INK);
  }

  function particles(list) {
    for (const q of list) {
      g.globalAlpha = clamp(q.life / (q.max * 0.5), 0, 1);
      if (q.text) {
        g.font = `700 ${q.size}px ${TEXT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = 4;
        g.strokeStyle = INK;
        g.strokeText(q.text, q.x, q.y);
        g.fillStyle = q.color;
        g.fillText(q.text, q.x, q.y);
      } else if (q.feather) {
        g.save();
        g.translate(q.x, q.y);
        g.rotate(q.rot);
        oval(0, 0, q.size * 2, q.size * 0.75, q.color);
        g.restore();
      } else circle(q.x, q.y, q.size * g.globalAlpha, q.color);
    }
    g.globalAlpha = 1;
  }

  // ---- 画面に固定の表示 ----

  function plate(x, y, w, h) { rr(x, y, w, h, 8); fill('rgba(31,26,51,.9)'); rr(x + 2.5, y + 2.5, w - 5, h - 5, 6); stroke(GOLD_D, 1.2); }

  function hud(ctx, vw, vh, s, o) {
    g = ctx;
    const small = vw < 620, pad = small ? 10 : 18, h = small ? 40 : 46, cy = pad + h / 2;
    // 羽(体力)と残り
    const w0 = small ? 104 : 134;
    plate(pad, pad, w0, h);
    for (let i = 0; i < 3; i++) {
      const on = i < s.player.hp, x = pad + 20 + i * (small ? 19 : 24);
      g.globalAlpha = on ? 1 : 0.25;
      g.save();
      g.translate(x, cy);
      g.rotate(-1.1);
      oval(0, 0, 11, 5, on ? ORANGE : '#fff');
      line(IVORY, 1.3, [-14, 0], [8, 0]);
      g.restore();
      g.globalAlpha = 1;
    }
    label(`×${o.lives}`, pad + w0 - 12, cy + 1, small ? 14 : 16, IVORY, { align: 'right' });

    // 楽譜
    const list = s.stage.doors.filter(d => d.who).map(d => d.who), step = small ? 23 : 32, w1 = list.length * step + 14;
    const x1 = small ? pad + w0 + 6 : vw / 2 - w1 / 2;
    plate(x1, pad, w1, h);
    list.forEach((who, i) => {
      const on = s.saved.includes(who), x = x1 + 7 + step * (i + 0.5);
      g.globalAlpha = on ? 1 : 0.32;
      if (on) { rr(x - step / 2 + 2, pad + 6, step - 4, h - 12, 3); fill(IVORY); }
      icon(who, x, cy, small ? 0.85 : 1.15, on ? CARPET : '#fff');
      g.globalAlpha = 1;
    });

    // 夜明けまで
    const left = Math.max(0, Math.ceil(s.stage.night - s.t)), late = s.dawn;
    const clock = late ? '夜明け' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    const wc = small ? 74 : 104, xc = small ? pad : vw - pad - 108 - wc, yc = small ? pad + h + 6 : pad, hc = small ? 30 : h;
    plate(xc, yc, wc, hc);
    circle(xc + 17, yc + hc / 2, small ? 6 : 8, late ? '#ffb26b' : '#fff0c2');
    if (!late) circle(xc + 20, yc + hc / 2 - 2, small ? 5 : 6.6, INK);
    label(clock, xc + wc - 10, yc + hc / 2 + 1, small ? 14 : 18, late || left <= 20 ? '#ff9d7a' : IVORY, { align: 'right' });

    // 得点
    g.lineWidth = 5;
    g.strokeStyle = INK;
    g.font = `700 ${small ? 18 : 24}px ${TEXT}`;
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    const sy = pad + h + (small ? 22 : 22);
    g.strokeText(s.score.toLocaleString(), vw - pad, sy);
    g.fillStyle = '#ffe6a3';
    g.fillText(s.score.toLocaleString(), vw - pad, sy);

    // 館の見取り図
    const n = s.stage.floors, top = pad + h + (small ? 46 : 14), H = Math.min(vh * (small ? 0.26 : 0.5), n * 24), mw = small ? 26 : 40, x = pad + 6, fh = H / n;
    plate(pad, top - 6, mw + 12, H + 12);
    const my = f => top + H - (f + 0.5) * fh;
    g.fillStyle = 'rgba(255,255,255,.16)';
    for (let f = 0; f < n; f++) g.fillRect(x, top + H - f * fh - 1.2, mw, 1.2);
    g.fillStyle = 'rgba(242,193,78,.35)';
    for (const c of s.cars) g.fillRect(x + (c.x / W) * mw - 1, my(c.hi) - fh / 2, 2, (c.hi - c.lo + 1) * fh);
    for (const d of s.doors) {
      const px = x + (d.x / W) * mw;
      if (d.goal) { g.fillStyle = s.saved.length >= s.need ? GOLD : '#7d73a5'; g.fillRect(px - 3.5, my(d.f) - 4, 7, 8); }
      else if (d.who && !d.done) circle(px, my(d.f), 3.2, IVORY);
    }
    circle(x + (s.player.x / W) * mw, my(clamp(-s.player.feet / FH, 0, n)), 4, ORANGE);
  }

  root.TK.draw = { scene, hud };
})(globalThis);
