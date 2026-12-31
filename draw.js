// トリカゴホテル — 絵。ホテルを建築の断面図として描き、物には物の名前をそのまま書く。
// 色の約束: オレンジ=自分 / 黄=目的(楽譜・脱出口) / それ以外は館ごとの地と線の 2 色。
(function (root) {
  'use strict';
  const { W, FH, SLAB, SW, CARH, CART, floorY, callable, doorAt } = root.TK.core;

  const INK = '#0a0a0a', WHITE = '#ffffff', YOU = '#ff4f12', GOAL = '#ffe100';
  const FONT = 'Archivo,"Helvetica Neue",Arial,"Zen Kaku Gothic New","Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif';
  const TAU = Math.PI * 2;

  // 紙 / 青焼き / コンクリート / 黒
  const THEMES = [
    { bg: '#dfe2e4', wall: '#ffffff', soft: '#eceeef', line: INK, on: WHITE, hole: '#cfd3d6' },
    { bg: '#0f2fae', wall: '#1b46dd', soft: '#2f58ea', line: WHITE, on: '#0f2fae', hole: '#0c268f' },
    { bg: '#85898c', wall: '#bcc0c2', soft: '#aeb2b5', line: INK, on: WHITE, hole: '#94989b' },
    { bg: '#000000', wall: '#161616', soft: '#292929', line: WHITE, on: INK, hole: '#000000' },
  ];
  // 壁紙のかわりに壁へ書く言葉
  const WORDS = ['LOBBY', 'WALLPAPER', 'HALLWAY', 'QUIET', 'CARPET', 'PLEASE KNOCK', 'CORRIDOR', 'NIGHT'];

  let g = null, th = THEMES[0];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const q = text => `"${text}"`;

  function rect(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
  function box(x, y, w, h, c, lw = 2) { g.strokeStyle = c; g.lineWidth = lw; g.strokeRect(x, y, w, h); }
  function fill(c) { g.fillStyle = c; g.fill(); }
  function stroke(c, w) { g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
  function circle(x, y, r, c) { g.beginPath(); g.arc(x, y, r, 0, TAU); fill(c); }
  function ring(x, y, r, c, w) { g.beginPath(); g.arc(x, y, r, 0, TAU); stroke(c, w); }
  function oval(x, y, rx, ry, c, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); fill(c); }
  function poly(c, ...pts) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); fill(c); }
  function line(c, w, ...pts) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); stroke(c, w); }
  function dash(c, w, pattern, ...pts) { g.setLineDash(pattern); line(c, w, ...pts); g.setLineDash([]); }
  function text(str, x, y, size, c, { align = 'center', weight = 800 } = {}) {
    g.font = `${weight} ${size}px ${FONT}`;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillStyle = c;
    g.fillText(str, x, y);
  }
  function upright(str, x, y, size, c, turn = -Math.PI / 2) {
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    text(str, 0, 0, size, c);
    g.restore();
  }
  const mix = (a, b, k) => {
    const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const [x, y] = [p(a), p(b)];
    return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`;
  };

  // ---- 外 ----

  // 夜明けが来ると、外の余白がまるごと黄色になる
  function outside(vw, vh, dawn, camY) {
    const pen = mix(th.line, INK, dawn);
    rect(0, 0, vw, vh, mix(th.bg, GOAL, dawn));
    g.globalAlpha = 0.13;
    for (let x = 0.5; x < vw; x += 48) line(pen, 1, [x, 0], [x, vh]);
    for (let y = 0.5 - ((camY * 0.06) % 48); y < vh; y += 48) line(pen, 1, [0, y], [vw, y]);
    g.globalAlpha = 1;
    const m = Math.min(vw, vh), r = m * 0.085, base = vh * 0.93 - camY * 0.06;
    const moonY = vh * (0.185 + dawn * 0.62);
    ring(vw * 0.88, moonY, r, pen, 2);
    text(q(dawn > 0.6 ? 'SUN' : 'MOON'), vw * 0.88, moonY, r * 0.38, pen);
    const n = rng(23);
    g.beginPath();
    g.moveTo(-10, vh + 10);
    for (let x = -10; x < vw + 60;) {
      const w = 40 + n() * 70, h = m * (0.08 + n() * 0.26);
      g.lineTo(x, base - h);
      g.lineTo(x + w, base - h);
      x += w;
    }
    g.lineTo(vw + 90, vh + 10);
    stroke(pen, 1.6);
  }

  // ---- 断面図 ----

  function room(s, f) {
    const y = floorY(f), top = y - FH;
    rect(0, top, W, FH, th.wall);
    g.save();
    g.beginPath();
    g.rect(0, top, W, FH);
    g.clip();
    const word = q(f === 0 ? WORDS[0] : WORDS[1 + ((f * 3 + s.stage.floors) % (WORDS.length - 1))]);
    g.font = `900 100px ${FONT}`;
    const size = Math.min(104, (W - 40) / g.measureText(word).width * 100);
    text(word, W / 2, y - FH / 2 + 8, size, th.soft, { weight: 900 });
    g.restore();
    line(th.line, 1, [0, y - 9], [W, y - 9]);
  }

  function slab(s, f) {
    const y = floorY(f);
    const cuts = s.cars.filter(c => f > c.lo && f <= c.hi).map(c => [c.x - SW / 2, c.x + SW / 2]).sort((a, b) => a[0] - b[0]);
    let x = 0;
    for (const [a, b] of [...cuts, [W, W]]) {
      if (a > x) rect(x, y, a - x, SLAB, th.line);
      x = b;
    }
    if (f < s.stage.floors) text(`FLOOR ${f + 1}`, 8, y + SLAB / 2 + 0.6, 7, th.on, { align: 'left' });
  }

  function shaft(s, c) {
    const top = floorY(c.hi) - FH + SLAB, bottom = floorY(c.lo), l = c.x - SW / 2, r = l + SW;
    rect(l, top, SW, bottom - top, th.hole);
    // 吹き抜けは図面では × で示す
    g.globalAlpha = 0.35;
    line(th.line, 1, [l, top], [r, bottom]);
    line(th.line, 1, [r, top], [l, bottom]);
    g.globalAlpha = 1;
    line(th.line, 1.6, [l, top], [l, bottom]);
    line(th.line, 1.6, [r, top], [r, bottom]);
    for (let f = c.lo; f < c.hi; f += 2) upright(q('VOID'), l + 10, floorY(f) - FH * 0.95, 13, th.line);
    line(th.line, 2, [c.x, top], [c.x, c.y - CARH]);
    if (c.pair >= 0 && !c.slave) {
      const m = s.cars[c.pair];
      line(th.line, 2, [c.x, top + 3], [m.x, top + 3]);
      text(q('ONE UP, ONE DOWN'), Math.min(c.x, m.x) + SW / 2 + 5, top + 13, 9, th.line, { align: 'left' });
    }
  }

  function carBack(c) {
    const l = c.x - SW / 2 + 2, top = c.y - CARH;
    rect(l, top, SW - 4, CARH, th.wall);
    g.globalAlpha = 0.4;
    for (const k of [0.25, 0.5, 0.75]) line(th.line, 1, [l + (SW - 4) * k, top + 12], [l + (SW - 4) * k, c.y]);
    g.globalAlpha = 1;
  }

  function carFront(c) {
    const l = c.x - SW / 2 + 2, top = c.y - CARH, w = SW - 4;
    box(l, top, w, CARH, th.line, 2.6);
    rect(l, top, w, 12, th.line);
    text(q(c.pair >= 0 ? 'PAIR' : 'CAGE'), c.x, top + 6.8, 9, th.on);
    rect(l - 1, c.y, w + 2, CART, th.line);
  }

  // ---- ドア ----

  function icon(who, x, y, k, c) {
    g.save();
    g.translate(x, y);
    g.scale(k, k);
    if (who === 'trumpet') {
      line(c, 2.2, [-8, 0], [4, 0]);
      poly(c, [2, 0], [9, -5.5], [9, 5.5]);
      box(-4, 0, 6, 4.5, c, 1.6);
    } else if (who === 'piano') {
      box(-8, -6, 16, 12, c, 1.8);
      for (const p of [-3.5, 0.5, 4.5]) rect(p - 1.2, -6, 2.6, 7, c);
    } else if (who === 'bass') {
      oval(0, 5, 5.5, 4.6, c);
      oval(0, 0, 4.2, 3.6, c);
      line(c, 2, [0, 0], [0, -10]);
      line(c, 1.6, [-2.5, -9], [2.5, -9]);
    } else if (who === 'clarinet') {
      line(c, 3, [-6, -7], [5, 6]);
      poly(c, [3, 7.5], [7, 4], [9, 9]);
    } else if (who === 'drum') {
      rect(-7, -2, 14, 8, c);
      g.beginPath();
      g.ellipse(0, -3, 7, 2.6, 0, 0, TAU);
      stroke(c, 1.6);
      line(c, 1.5, [-8, -9], [-1, -4]);
      line(c, 1.5, [8, -9], [1, -4]);
    }
    g.restore();
  }

  function sigil(kind, x, y, c) {
    g.beginPath();
    if (kind === 'moon') {
      g.arc(x, y, 6.4, 0.6, TAU - 0.6);
      g.quadraticCurveTo(x - 1, y, x + 6.4 * Math.cos(0.6), y + 6.4 * Math.sin(0.6));
    } else {
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 2.9 : 7;
        g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      g.closePath();
    }
    fill(c);
  }

  function door(s, d, i) {
    const y = floorY(d.f), p = s.player, busy = p.door && p.door.i === i;
    if (d.goal) return exitDoor(s, d);
    const sheet = d.who && !d.done, open = clamp(Math.sin(Math.min(1, d.open / 0.35) * Math.PI * 0.5), 0, 1);
    const w = 38, h = 62, l = d.x - w / 2, top = y - h;
    const face = sheet ? GOAL : d.link ? th.line : th.wall, pen = sheet ? INK : d.link ? th.on : th.line;
    if (open > 0 || busy) {
      // 開いた戸口は真っ黒(黒い館では白)。扉は細い板になる
      rect(l, top, w, h, th.line);
      rect(l, top, w * (1 - open * 0.82), h, face);
      box(l, top, w * (1 - open * 0.82), h, th.line, 1.6);
      if (busy) upright(q('YOU'), d.x + 2, y - h / 2, 13, YOU);
    } else {
      rect(l, top, w, h, face);
      // 開き勝手の記号
      g.globalAlpha = 0.5;
      dash(pen, 0.9, [3, 2.4], [l + w, top], [l + 1, y - h / 2], [l + w, y]);
      g.globalAlpha = 1;
      circle(l + w - 4.5, y - 27, 1.9, pen);
      if (sheet) icon(d.who, d.x, y - 44, 0.95, INK);
      else if (d.link) sigil(d.link, d.x, y - 44, pen);
      if (sheet || d.link || (d.soup && !d.done)) rect(l + 1.5, y - 22, w - 3, 11, face);
      const name = sheet ? 'SCORE' : d.link ? d.link.toUpperCase() : d.soup && !d.done ? 'SOUP' : 'DOOR';
      text(q(name), d.x, y - 16, name.length > 4 ? 7 : 8, pen);
    }
    box(l, top, w, h, sheet ? INK : th.line, 2.2);
    if (sheet) box(l - 4, top - 4, w + 8, h + 4, GOAL, 2.4);
  }

  function exitDoor(s, d) {
    const y = floorY(d.f), ready = s.saved.length >= s.need, w = 48, h = 66, l = d.x - w / 2;
    const face = ready ? GOAL : th.wall, pen = ready ? INK : th.line;
    rect(l, y - h, w, h, face);
    const step = [];
    for (let i = 0; i <= 6; i++) step.push([l + i * 8, y - i * 8], [l + i * 8, y - (i + 1) * 8]);
    line(pen, 1.6, ...step.slice(0, -1));
    box(l, y - h, w, h, ready ? INK : th.line, 2.6);
    rect(l, y - h - 14, w, 14, ready ? INK : th.line);
    text(q('EXIT'), d.x, y - h - 6.4, 10, ready ? GOAL : th.on);
    if (!ready) dash(pen, 1.2, [4, 3], [l, y - h], [l + w, y]);
  }

  function sign(o) {
    const y = floorY(o.f) - 90;
    g.font = `700 9.5px ${FONT}`;
    const w = g.measureText(o.text).width + 12, x = clamp(o.x - w / 2, 4, W - w - 4);
    rect(x, y, w, 15, th.line);
    text(o.text, x + 6, y + 8, 9.5, th.on, { align: 'left', weight: 700 });
  }

  // ---- 屋上、寸法線、ゴンドラ ----

  function rooftop(s, t, away, pen) {
    const y = floorY(s.stage.floors), gx = s.stage.doors.find(d => d.goal).x;
    rect(-12, y - 6, W + 24, 16, th.line);
    const cx = gx < 300 ? 470 : 565, size = cx === 470 ? 48 : 33;
    text(q('トリカゴホテル'), cx, y - 6 - size * 0.5, size, pen, { weight: 900 });
    // 全幅の寸法線(数字はゲーム内の実寸)
    const dy = y - 128;
    line(pen, 1, [0, dy], [W, dy]);
    for (const x of [0, W]) line(pen, 1.6, [x - 4, dy + 4], [x + 4, dy - 4]);
    text(String(W), W * 0.72, dy - 8, 10, pen);

    const post = gx + 34, ry = y - 92;
    line(pen, 4, [post, y - 6], [post, ry]);
    line(pen, 1.6, [post, ry], [-60, ry + 1], [-900, ry + 190]);
    circle(post, ry, 5, pen);
    const x = gx - away, wy = ry + 1 + Math.max(0, -60 - x) * (189 / 840);
    swan(x, wy, t, s.status === 'clear' ? s.player : null, away);
  }

  function swan(x, y, t, rider, away) {
    g.save();
    g.translate(x, y);
    g.rotate(Math.sin(t * 1.6) * 0.03 + (away > 2 ? 0.05 : 0));
    circle(0, 0, 4.5, YOU);
    line(INK, 2.6, [0, 0], [0, 40]);
    if (rider) {
      g.save();
      g.translate(4, 63);
      g.scale(-1, 1);
      bird({ ...rider, vx: 0, ground: true, crouch: false, inv: 0, fireT: 0, dir: -1 }, t, INK);
      g.restore();
    }
    // 首と舟。輪郭線を残した白
    g.beginPath();
    g.moveTo(-24, 66);
    g.bezierCurveTo(-44, 50, -22, 34, -36, 26);
    stroke(INK, 12);
    stroke(WHITE, 8);
    circle(-36, 26, 8, INK);
    circle(-36, 26, 6, WHITE);
    poly(YOU, [-42, 23], [-53, 28], [-42, 30]);
    circle(-38, 24.6, 1.4, INK);
    g.beginPath();
    g.moveTo(-32, 58);
    g.lineTo(42, 58);
    g.lineTo(34, 86);
    g.lineTo(-24, 86);
    g.closePath();
    fill(WHITE);
    stroke(INK, 2.4);
    line(WHITE, 6, [-25, 63], [-22, 66]);
    text(q('SWAN'), 5, 73, 14, INK);
    g.restore();
  }

  function levels(s, pen) {
    // 右側に階高の寸法線
    const x = W + 34, top = floorY(s.stage.floors);
    line(pen, 1, [x, 0], [x, top]);
    for (let f = 0; f <= s.stage.floors; f++) {
      const y = floorY(f);
      line(pen, 1, [W + 16, y], [x + 6, y]);
      line(pen, 1.6, [x - 4, y + 4], [x + 4, y - 4]);
      if (f < s.stage.floors) upright(String(FH), x - 8, y - FH / 2, 9.5, pen);
    }
  }

  // ---- 鳥たち。胸と背には呼び名だけが書いてある ----

  // 左右反転していても文字は裏返さない
  function tagged(str, x, y, size, c, dir) {
    g.save();
    g.translate(x, y);
    g.scale(dir, 1);
    text(str, 0, 0, size, c, { weight: 900 });
    g.restore();
  }

  function bird(p, t, pen) {
    const air = !p.ground, run = Math.abs(p.vx) > 5 && p.ground, ph = p.walk * 0.13;
    const c = p.crouch ? 1 : 0, bob = run ? Math.abs(Math.sin(ph)) * 1.8 : Math.sin(t * 3) * 0.4;
    if (!c) {
      const a = run ? Math.sin(ph) * 6 : 0;
      line(pen, 2.6, [-3, -10], [-3 + a - (air ? 4 : 0), air ? -3 : -1], [1 + a - (air ? 4 : 0), air ? -3 : -1]);
      line(pen, 2.6, [3, -10], [3 - a + (air ? 3 : 0), air ? -5 : -1], [7 - a + (air ? 3 : 0), air ? -5 : -1]);
    }
    g.translate(0, c ? 11 : -bob);
    poly(YOU, [-8, -20], [-20, -16 - (air ? 6 : 0)], [-18, -11 - (air ? 6 : 0)], [-7, -13]);
    oval(0, -17, 11.5, c ? 8.6 : 11, YOU);
    tagged('YOU', 0, -16.4, 8.4, WHITE, p.dir);
    const hy = c ? -26 : -30;
    circle(2.6, hy, 8.4, YOU);
    poly(pen, [10, hy - 2], [17.5, hy + 1], [10, hy + 3.6]);
    circle(6.2, hy - 1.4, 2.7, WHITE);
    circle(7, hy - 1.2, 1.5, INK);
    rect(-5, hy - 14, 14, 7.6, pen);
    rect(-9, hy - 7, 23, 2.8, pen);
    const k = p.fireT > 0 ? -3 : 0, gy = c ? -20 : -26 + bob;
    line(YOU, 4, [1, -18], [9 + k, gy + 2]);
    rect(8 + k, gy - 2.4, 14, 4.8, pen);
    if (p.fireT > 0) { circle(26, gy, 5.4, YOU); circle(26, gy, 2.6, WHITE); }
  }

  function hero(p, t) {
    if (p.inv > 0 && Math.floor(p.inv * 14) % 2) return;
    g.save();
    g.translate(p.x, p.feet);
    g.scale(p.dir, 1);
    bird(p, t, th.line);
    g.restore();
  }

  function agent(s, e, t) {
    const owl = e.t === 'owl', low = e.h < 30, run = !e.aim && !e.hold && !low, ph = e.walk * 0.15;
    const hit = e.flash > 0, body = hit ? th.wall : th.line, on = hit ? th.line : th.on, rim = hit ? th.line : th.wall;
    if (e.aim) {
      // 狙っている高さを破線で見せる
      const y = e.feet - (e.low ? 10 : 28);
      g.globalAlpha = 0.75;
      dash(th.line, 1.3, [6, 4], [e.x + e.dir * 22, y], [e.x + e.dir * 250, y]);
      g.globalAlpha = 1;
    }
    g.save();
    g.translate(e.x, e.feet);
    if (e.born > 0) g.globalAlpha = clamp(1.4 - e.born * 2.4, 0, 1);
    g.scale(e.dir, 1);
    // 床や扉に重なっても読めるよう、地の色でふちを取る
    for (const [c, grow] of [[rim, 3], [body, 0]]) {
      g.save();
      g.lineJoin = 'round';
      const shape = (...pts) => { poly(c, ...pts); if (grow) stroke(c, grow); };
      if (low) line(c, 3 + grow, [-6, -6], [-9, -1], [-1, -1], [5, -7], [6, -1], [10, -1]);
      else {
        const a = run ? Math.sin(ph) * 5 : 3;
        line(c, 2.8 + grow, [-3, -9], [-3 - a, -1], [1 - a, -1]);
        line(c, 2.8 + grow, [3, -9], [3 + a, -1], [7 + a, -1]);
      }
      g.translate(0, low ? 13 : 0);
      const w = owl ? 12.5 : 11;
      shape([-6, -22], [-18, -12], [-8, -11]);
      shape([-w + 1, -27], [w - 1, -27], [w + 1.5, low ? -17 : -8], [-w - 2, low ? -17 : -8]);
      circle(1, -32, (owl ? 9.2 : 7.6) + grow / 2, c);
      if (owl) { shape([-6, -38], [-6, -46], [0, -40]); shape([3, -40], [9, -46], [8.5, -37]); }
      else shape([5, -35], [20, -30.6], [5, -28]);
      const gy = e.aim || e.hold ? (low ? -23 : -28) : -18;
      line(c, 4.4 + grow, [0, -23], [8, gy + 1.5]);
      rect(7 - grow / 2, gy - 2.2 - grow / 2, 14 + grow, 4.4 + grow, c);
      g.restore();
    }
    g.translate(0, low ? 13 : 0);
    if (owl) { circle(5.4, -33, 4, on); circle(6.2, -33, 1.8, body); }
    else rect(1.6, -35.6, 8.4, 3.8, on);
    tagged(owl ? 'OWL' : 'THEM', -0.4, low ? -21.5 : -17, owl ? 8.4 : 6.2, on, e.dir);
    g.restore();
  }

  function shot(b) {
    const d = Math.sign(b.vx), c = b.mine ? YOU : th.line;
    line(c, 2.4, [b.x - d * (b.mine ? 24 : 14), b.y], [b.x, b.y]);
    circle(b.x, b.y, 5, th.wall);
    circle(b.x, b.y, 4, c);
  }

  // ---- 1 画面 ----

  // cam: { x, y, k } … 画面左上のワールド座標と拡大率
  function scene(ctx, vw, vh, s, cam, t, fx) {
    g = ctx;
    th = THEMES[fx.theme % THEMES.length];
    const top = s.stage.floors, dawn = fx.dawn || 0, pen = mix(th.line, INK, dawn);
    g.lineCap = 'butt';
    g.lineJoin = 'miter';
    outside(vw, vh, dawn, cam.y * cam.k);
    g.save();
    g.scale(cam.k, cam.k);
    g.translate(-cam.x, -cam.y);
    const L = cam.x - 10, R = cam.x + vw / cam.k + 10, T = cam.y, B = cam.y + vh / cam.k + 10;
    const seen = f => floorY(f) > T - 20 && floorY(f) - FH < B;

    rect(L, 4, R - L, Math.max(0, B), th.line);
    for (let x = Math.ceil((L - 60) / 170) * 170 + 60; x < R; x += 170) text(q('GROUND'), x, 34, 19, th.on);

    for (let f = 0; f < top; f++) if (seen(f)) room(s, f);
    s.doors.forEach((d, i) => { if (seen(d.f)) door(s, d, i); });
    for (const c of s.cars) shaft(s, c);
    for (let f = 0; f < top; f++) if (seen(f)) slab(s, f);
    rect(-12, floorY(top), 12, -floorY(top) + SLAB, th.line);
    rect(W, floorY(top), 12, -floorY(top) + SLAB, th.line);
    levels(s, pen);
    if (floorY(top) > T - 60) rooftop(s, t, fx.away || 0, pen);

    for (const w of s.stage.walls) {
      if (!seen(w.f)) continue;
      rect(w.x - 7, floorY(w.f) - FH + SLAB, 14, FH - SLAB, th.line);
      upright(q('WALL'), w.x + 0.8, floorY(w.f) - FH / 2 + 5, 11, th.on);
    }
    for (const o of s.stage.signs || []) if (seen(o.f)) sign(o);
    for (const c of s.cars) carBack(c);
    for (const e of s.foes) agent(s, e, t);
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
      const d = s.doors[p.door.i], y = p.feet - 82;
      const k = p.door.mode === 'who' ? p.door.t / 0.9 : p.door.mode === 'hide' ? 1 - p.door.t / 3 : -1;
      if (k >= 0) {
        rect(d.x - 20, y, 40, 8, INK);
        rect(d.x - 18, y + 2, 36, 4, WHITE);
        rect(d.x - 18, y + 2, 36 * clamp(k, 0, 1), 4, p.door.mode === 'who' ? GOAL : YOU);
      }
      return;
    }
    const i = doorAt(s), near = i < 0 && callable(s);
    if (i >= 0) {
      const d = s.doors[i];
      const label = d.goal ? '↑ 脱出' : d.who && !d.done ? '↑ 楽譜' : d.link ? '↑ 抜ける' : d.soup && !d.done && p.hp < 3 ? '↑ 夜食' : '↑ 隠れる';
      note(d.x, p.feet - (d.goal ? 93 : 73), label);
    } else if (near && Math.abs(near.c.y - p.feet) > 2) note(p.x, p.feet - 58, '↑ 呼ぶ');
    else if (p.ground && p.on && p.on.kind === 'car' && Math.abs(p.vx) < 5) {
      const c = s.cars[p.on.i], k = Math.sin(t * 6) * 1.5;
      if (c.y > floorY(c.hi) + 0.5) poly(YOU, [c.x - 8, c.y - CARH - 7 - k], [c.x + 8, c.y - CARH - 7 - k], [c.x, c.y - CARH - 17 - k]);
      if (c.y < floorY(c.lo) - 0.5) poly(YOU, [c.x - 8, c.y + 13 + k], [c.x + 8, c.y + 13 + k], [c.x, c.y + 23 + k]);
    }
  }

  function note(x, y, label) {
    g.font = `800 11px ${FONT}`;
    const w = g.measureText(label).width + 12;
    rect(x - w / 2, y - 9, w, 18, YOU);
    text(label, x, y + 0.8, 11, INK);
  }

  function particles(list) {
    for (const p of list) {
      g.globalAlpha = clamp(p.life / (p.max * 0.5), 0, 1);
      if (p.text) {
        g.font = `900 ${p.size}px ${FONT}`;
        const w = g.measureText(p.text).width + 10;
        rect(p.x - w / 2, p.y - p.size * 0.72, w, p.size * 1.44, INK);
        text(p.text, p.x, p.y + 0.8, p.size, p.color, { weight: 900 });
      } else if (p.feather) {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        oval(0, 0, p.size * 2, p.size * 0.75, p.color);
        g.restore();
      } else rect(p.x - p.size, p.y - p.size, p.size * 2, p.size * 2, p.color);
    }
    g.globalAlpha = 1;
  }

  // ---- 画面に固定の表示。上端に貼った 1 本の帯 ----

  function hud(ctx, vw, vh, s, o) {
    g = ctx;
    g.lineCap = 'butt';
    const small = vw < 620, h = small ? 44 : 50, tools = h * 2, names = vw >= 980;
    rect(0, 0, vw, small ? h + 32 : h, WHITE);
    rect(0, small ? h + 32 : h, vw, 3, INK);
    let x = 0;
    const cell = (w, y = 0, ch = h) => { const at = x; x += w; rect(x, y, 2, ch, INK); return at; };
    const name = (str, at, cy) => { text(q(str), at + 14, cy + 1, 13, INK, { align: 'left' }); return at + 14 + g.measureText(q(str)).width + 12; };

    // 体力と残り
    let at = cell(small ? 116 : names ? 224 : 142), cy = h / 2, px = names ? name('LIFE', at, cy) : at + 12;
    for (let i = 0; i < 3; i++) {
      if (i < s.player.hp) rect(px + i * 22, cy - 9, 18, 18, YOU);
      box(px + i * 22 + 1, cy - 8, 16, 16, INK, 2);
    }
    text(`×${o.lives}`, px + 74, cy + 1, 17, INK, { align: 'left' });

    // 楽譜
    const list = s.stage.doors.filter(d => d.who).map(d => d.who), step = small ? 23 : 34;
    at = cell(list.length * step + (names ? 116 : 16));
    px = names ? name('SCORE', at, cy) : at + 8;
    list.forEach((who, i) => {
      const on = s.saved.includes(who), bx = px + i * step;
      if (on) rect(bx + 1, cy - step / 2 + 1, step - 2, step - 2, GOAL);
      g.globalAlpha = on ? 1 : 0.28;
      icon(who, bx + step / 2, cy, small ? 0.85 : 1.15, INK);
      g.globalAlpha = 1;
    });

    // 夜明けまで
    const left = Math.max(0, Math.ceil(s.stage.night - s.t)), hurry = s.dawn || left <= 20;
    const clock = s.dawn ? '夜明け' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    if (small) { rect(0, h, vw, 2, INK); x = 0; cy = h + 17; }
    const cw = small ? 96 : names ? 196 : 104;
    if (hurry) rect(x + 2, small ? h + 2 : 0, cw - 2, small ? 30 : h, GOAL);
    at = cell(cw, small ? h : 0, small ? 32 : h);
    if (names) name('NIGHT', at, cy);
    text(clock, at + cw - 14, cy + 1, small ? 17 : 21, INK, { align: 'right', weight: 900 });

    // 得点
    text(s.score.toLocaleString(), small ? vw - 14 : vw - tools - 18, cy + 1, small ? 18 : 25, INK, { align: 'right', weight: 900 });

    // 見取り図
    const n = s.stage.floors, top = (small ? h + 32 : h) + 14, H = Math.min(vh * (small ? 0.24 : 0.48), n * 24), mw = small ? 28 : 44, mx = small ? 8 : 14, fh = H / n;
    rect(mx, top, mw + 8, H + 6, WHITE);
    box(mx, top, mw + 8, H + 6, INK, 2.4);
    const my = f => top + 3 + H - (f + 0.5) * fh, mapX = v => mx + 4 + (v / W) * mw;
    for (let f = 1; f < n; f++) rect(mx, top + 3 + H - f * fh, mw + 8, 1, '#b5b9bc');
    for (const c of s.cars) rect(mapX(c.x) - 1, my(c.hi) - fh / 2, 2, (c.hi - c.lo + 1) * fh, '#b5b9bc');
    for (const d of s.doors) {
      const on = d.goal ? s.saved.length >= s.need : d.who && !d.done;
      if (!on && !d.goal) continue;
      if (on) rect(mapX(d.x) - 4, my(d.f) - 4, 8, 8, GOAL);
      box(mapX(d.x) - 4, my(d.f) - 4, 8, 8, INK, 1.5);
    }
    circle(mapX(s.player.x), my(clamp(-s.player.feet / FH, 0, n)), 4.6, YOU);
  }

  root.TK.draw = { scene, hud };
})(globalThis);
