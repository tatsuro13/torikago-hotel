// トリカゴホテル — ゲームのルール(DOM・描画に依存しない)
// create(stage) で状態を作り、step(state, input, dt) を 1/60 秒ごとに呼ぶ。
// 起きたことは state.ev に積まれ、音と演出の側がそれを読む。
// y は下向きが正。f 階の床は y=-f*FH。地形と昇降機の仕組みは『ミズカサ』と同じ。
(function (root) {
  'use strict';

  const W = 720, FH = 96, SLAB = 10;
  const SW = 56, CARH = 74, CART = 6;   // 縦穴の幅、カゴの高さと床板
  const HW = 10, STAND = 40, CROUCH = 22;
  const WALK = 136, JUMP = 252, GRAV = 800, MAXFALL = 540;
  const RIDE = 135, CRUISE = 72, STEP = 8;
  const FALL_HURT = FH * 1.6, FALL_KILL = FH * 0.8;
  const FOE = { crow: { h: 38, low: 24, v: 58, hp: 1, dodge: 0.25 }, owl: { h: 40, low: 24, v: 50, hp: 2, dodge: 0.45 } };

  const floorY = f => 0 - f * FH;
  const floorOf = y => Math.round(-y / FH);
  const approach = (v, to, d) => (v < to ? Math.min(to, v + d) : Math.max(to, v - d));
  const inShaft = (c, x) => Math.abs(x - c.x) < SW / 2;
  const rnd = s => (s.seed = (s.seed * 48271) % 2147483647) / 2147483647;

  function create(stage, opts = {}) {
    const cars = stage.shafts.map((h, i) => ({
      i, x: h.x, lo: h.lo, hi: h.hi, y: floorY(h.lo), py: floorY(h.lo),
      dir: 1, vdir: 1, wait: 1.2, target: null, pair: -1, slave: false,
    }));
    for (const [a, b] of stage.pairs || []) {
      cars[a].pair = b;
      cars[b].pair = a;
      cars[b].slave = true;
      cars[b].y = cars[b].py = mirror(cars[a], cars[a].y);
    }
    const s = {
      // 最上階の天井も床として扱うので、階数 +1
      stage, cars, N: stage.floors + 1, t: 0, status: 'play', why: '', ev: [],
      score: opts.score || 0, combo: 0, comboT: 0, kills: 0, prev: {}, seed: opts.seed || 20261,
      need: stage.doors.filter(d => d.who).length, saved: [], needT: 0, dawn: false,
      spawnT: 3, noFoes: !!opts.noFoes,
      player: {
        x: stage.start.x, feet: 0, vx: 0, vy: 0, dir: 1, h: STAND, hp: 3, inv: 0,
        ground: true, on: null, crouch: false, door: null, fallFrom: 0,
        coyote: 0, buffer: 0, cool: 0, fireT: 0, kv: 0, kt: 0, walk: 0,
      },
      doors: stage.doors.map(d => ({ ...d, open: 0, done: false })),
      foes: [], shots: [],
    };
    if (!s.noFoes) for (const a of stage.agents) s.foes.push(agent(s, 'crow', a.x, floorY(a.f), a.d));
    return s;
  }

  function agent(s, t, x, feet, dir) {
    return {
      t, x, feet, dir, w: 22, h: FOE[t].h, v: FOE[t].v, hp: FOE[t].hp, alive: true,
      vy: 0, ground: true, on: null, fallFrom: feet, walk: 0, born: 0, flash: 0,
      cd: 0.9 + rnd(s) * 0.6, aim: 0, low: false, hold: 0, duck: 0, lost: 0, rideT: 0, plan: 3,
    };
  }

  function mirror(c, y) { return floorY(c.lo) + floorY(c.hi) - y; }

  // ---- 地形の問い合わせ ----

  function solid(s, f, x) {
    if (f < 0 || f >= s.N || x < 0 || x > W) return false;
    for (const c of s.cars) if (f > c.lo && f <= c.hi && inShaft(c, x)) return false;
    return true;
  }

  // 足もと(±STEP)にある足場。カゴを床より優先する。
  function support(s, x, feet) {
    for (const c of s.cars) {
      if (!inShaft(c, x)) continue;
      if (Math.abs(c.y - feet) <= STEP) return { y: c.y, on: { kind: 'car', i: c.i } };
      if (Math.abs(c.y - CARH - feet) <= STEP) return { y: c.y - CARH, on: { kind: 'roof', i: c.i } };
    }
    const f = Math.round(-feet / FH);
    if (Math.abs(floorY(f) - feet) <= STEP && solid(s, f, x)) return { y: floorY(f), on: null };
    return null;
  }

  function blocked(s, fromX, x, feet, h) {
    if (x < HW || x > W - HW) return true;
    for (const w of s.stage.walls) {
      const y = floorY(w.f);
      if (feet <= y + 1 && feet > y - FH + 1 && Math.abs(x - w.x) < HW + 4) return true;
    }
    for (let g = 0; g < s.N; g++) {
      const y = floorY(g);
      if (feet > y + STEP && feet - h < y + SLAB && solid(s, g, x)) return true;
    }
    for (const c of s.cars) {
      if (!inShaft(c, x) || inShaft(c, fromX)) continue;
      for (const y of [c.y, c.y - CARH]) if (y > feet - h - CART && y < feet - STEP) return true;
    }
    return false;
  }

  function wallBetween(s, feet, a, b) {
    return s.stage.walls.some(w => {
      const y = floorY(w.f);
      return feet <= y + 1 && feet > y - FH + 1 && (w.x - a) * (w.x - b) < 0;
    });
  }

  // prev→next と落ちるあいだに触れる、いちばん高い足場
  function landing(s, x, prev, next, vy) {
    let best = null;
    const take = (y, on) => { if (!best || y < best.y) best = { y, on }; };
    if (vy >= 0) {
      for (let g = 0; g < s.N; g++) {
        const y = floorY(g);
        if (prev <= y + 0.5 && next >= y && solid(s, g, x)) take(y, null);
      }
    }
    for (const c of s.cars) {
      if (!inShaft(c, x)) continue;
      if (prev <= c.py + 0.5 && next >= c.y) take(c.y, { kind: 'car', i: c.i });
      if (prev <= c.py - CARH + 0.5 && next >= c.y - CARH) take(c.y - CARH, { kind: 'roof', i: c.i });
    }
    return best;
  }

  // ---- 昇降機 ----

  function atFloor(c) {
    const f = Math.round(-c.y / FH);
    return Math.abs(floorY(f) - c.y) < 0.01 ? f : null;
  }

  function isRiding(s, i) {
    const p = s.player;
    return p.ground && p.on && p.on.kind === 'car' && p.on.i === i;
  }

  function stepCars(s, inp, dt) {
    for (const c of s.cars) c.py = c.y;
    for (const c of s.cars) {
      if (c.slave) continue;
      const mate = c.pair >= 0 ? s.cars[c.pair] : null;
      const push = (inp.up ? 1 : 0) - (inp.down ? 1 : 0);
      const self = isRiding(s, c.i), other = !!mate && isRiding(s, mate.i);
      const at = atFloor(c);
      const up = Math.ceil(-c.y / FH - 1e-6), down = Math.floor(-c.y / FH + 1e-6);
      let ny = c.y;

      if (self || other) {
        const want = self ? push : -push;
        c.target = null;
        c.wait = 0.8;
        if (want) {
          c.vdir = want;
          ny = approach(c.y, floorY(want > 0 ? c.hi : c.lo), RIDE * dt);
        } else if (at === null) {
          ny = approach(c.y, floorY(c.vdir > 0 ? up : down), RIDE * dt);
        }
        c.dir = c.vdir;
      } else if (c.target !== null) {
        ny = approach(c.y, floorY(c.target), RIDE * dt);
        if (ny === floorY(c.target)) {
          c.target = null;
          c.wait = 2.6;
          s.ev.push({ k: 'ding', x: c.x, y: ny });
        }
      } else if (at !== null && c.wait > 0) {
        c.wait -= dt;
      } else {
        // 誰も操作していないカゴは巡回する
        if (at !== null) {
          if (at >= c.hi) c.dir = -1;
          else if (at <= c.lo) c.dir = 1;
        }
        const to = floorY(at !== null ? at + c.dir : c.dir > 0 ? up : down);
        ny = approach(c.y, to, CRUISE * dt);
        if (ny === to) c.wait = 1.1;
      }

      const oldY = c.y;
      c.y = ny;
      if (mate) mate.y = mirror(c, ny);
      if (jammed(s, c) || (mate && jammed(s, mate))) {
        c.y = oldY;
        if (mate) mate.y = mirror(c, oldY);
        c.dir = c.vdir = c.dir * -1;
        c.target = null;
        c.wait = 0;
      }
      c.moving = c.y !== c.py;
      if (mate) mate.moving = c.moving;
    }
  }

  // カゴの下敷き・天井とのはさまり。プレイヤーが当たったら true(カゴは引き返す)
  function jammed(s, c) {
    const p = s.player, dy = c.y - c.py, under = c.y + CART;
    if (dy > 0) {
      for (const e of s.foes) {
        if (e.alive && e.ground && inShaft(c, e.x) && e.feet > under && e.feet - e.h < under) kill(s, e, 'crush');
      }
      if (p.ground && inShaft(c, p.x) && p.feet > under && p.feet - p.h < under) {
        hurt(s, p.x < c.x ? -1 : 1, 'crush');
        return true;
      }
    } else if (dy < 0 && p.ground && p.on && p.on.kind === 'roof' && p.on.i === c.i && c.hi < s.N - 1) {
      if (c.y - CARH - STAND < floorY(c.hi + 1) + SLAB) return true;
    }
    return false;
  }

  function carry(s, e) {
    if (!e.ground || !e.on) return;
    const c = s.cars[e.on.i];
    e.feet = e.on.kind === 'car' ? c.y : c.y - CARH;
  }

  // プレイヤーが呼べる縦穴(横に立っているとき)
  function callable(s) {
    const p = s.player;
    if (!p.ground || (p.on && p.on.kind === 'car')) return null;
    const f = Math.round(-p.feet / FH);
    if (Math.abs(floorY(f) - p.feet) > 1) return null;
    let best = null;
    for (const c of s.cars) {
      const d = Math.abs(p.x - c.x);
      if (f < c.lo || f > c.hi || d > SW / 2 + 40 || wallBetween(s, p.feet, p.x, c.x)) continue;
      if (!best || d < best.d) best = { c, f, d };
    }
    return best;
  }

  function call(s, c, f) {
    const m = c.slave ? s.cars[c.pair] : c;
    const to = c.slave ? m.lo + m.hi - f : f;
    if (atFloor(m) === to) m.wait = 2.6;
    else m.target = to;
    s.ev.push({ k: 'call', x: c.x, y: floorY(f) });
  }

  // ---- ダメージと得点 ----

  function hurt(s, dir, why) {
    const p = s.player;
    if (s.status !== 'play' || p.inv > 0 || p.door) return;
    p.hp -= 1;
    p.inv = 1.7;
    if (why !== 'fall') {
      p.kv = dir * 130;
      p.kt = 0.16;
      if (p.ground) { p.vy = -130; p.ground = false; p.on = null; p.fallFrom = p.feet; }
    }
    s.ev.push({ k: 'hurt', why, x: p.x, y: p.feet - 20 });
    if (p.hp <= 0) {
      s.status = 'dead';
      s.why = why;
      s.ev.push({ k: 'dead', why, x: p.x, y: p.feet - 20 });
    }
  }

  function kill(s, e, how) {
    if (!e.alive) return;
    e.alive = false;
    s.combo = s.comboT > 0 ? Math.min(5, s.combo + 1) : 1;
    s.comboT = 4;
    s.kills += 1;
    const pts = ({ shot: 100, drop: 200, crush: 300, door: 300 }[how] + (e.t === 'owl' ? 100 : 0)) * s.combo;
    s.score += pts;
    s.ev.push({ k: 'kill', how, t: e.t, x: e.x, y: e.feet - e.h / 2, pts, combo: s.combo });
  }

  // ---- ドア ----

  // いま入れるドアの番号(なければ -1)
  function doorAt(s) {
    const p = s.player;
    if (!p.ground || p.on || p.door) return -1;
    return s.doors.findIndex(d => floorY(d.f) === p.feet && Math.abs(d.x - p.x) < (d.goal ? 26 : 17));
  }

  function enter(s, i) {
    const p = s.player, d = s.doors[i];
    if (d.goal) {
      if (s.saved.length >= s.need) return finish(s, d);
      if (s.needT <= 0) { s.needT = 1.5; s.ev.push({ k: 'need', x: p.x, y: p.feet - 54 }); }
      return;
    }
    const mode = d.who && !d.done ? 'who' : d.link ? 'link' : d.soup && !d.done && p.hp < 3 ? 'soup' : 'hide';
    Object.assign(p, { door: { i, t: 0, mode }, x: d.x, vx: 0, crouch: false, h: STAND, buffer: 0 });
    d.open = 0.35;
    s.ev.push({ k: 'door', x: d.x, y: p.feet - 30 });
  }

  function inside(s, dt, hit) {
    const p = s.player, r = p.door, d = s.doors[r.i];
    r.t += dt;
    if (r.mode === 'link' && r.t > 0.45) {
      const j = s.doors.findIndex((o, k) => k !== r.i && o.link === d.link);
      p.x = s.doors[j].x;
      p.feet = p.fallFrom = floorY(s.doors[j].f);
      leave(s, j);
    } else if (r.mode === 'who' && r.t > 0.9) {
      d.done = true;
      s.saved.push(d.who);
      s.score += 500;
      s.ev.push({ k: 'save', who: d.who, x: d.x, y: p.feet - 40, full: s.saved.length === s.need });
      leave(s, r.i);
    } else if (r.mode === 'soup' && r.t > 0.7) {
      d.done = true;
      p.hp += 1;
      s.ev.push({ k: 'heal', x: d.x, y: p.feet - 40 });
      leave(s, r.i);
    } else if (r.mode === 'hide') {
      const any = ['up', 'down', 'left', 'right', 'jump', 'fire'].some(hit);
      if (r.t > 3 || (r.t > 0.25 && any)) leave(s, r.i);
    }
  }

  // 出るとき、扉のまん前にいる敵ははね飛ばす
  function leave(s, i) {
    const p = s.player, d = s.doors[i];
    p.door = null;
    p.inv = Math.max(p.inv, 0.45);
    d.open = 0.45;
    s.ev.push({ k: 'door', x: d.x, y: p.feet - 30, out: true });
    for (const e of s.foes) if (e.alive && Math.abs(e.x - d.x) < 27 && Math.abs(e.feet - p.feet) < 20) kill(s, e, 'door');
  }

  // ---- プレイヤー ----

  function stepPlayer(s, inp, dt) {
    const p = s.player;
    const hit = k => inp[k] && !s.prev[k];
    p.inv = Math.max(0, p.inv - dt);
    p.cool = Math.max(0, p.cool - dt);
    p.fireT = Math.max(0, p.fireT - dt);
    if (p.door) return inside(s, dt, hit);
    p.buffer = hit('jump') ? 0.12 : Math.max(0, p.buffer - dt);
    p.coyote = p.ground ? 0.08 : Math.max(0, p.coyote - dt);
    carry(s, p);

    if (p.ground && hit('up')) {
      const i = doorAt(s);
      if (i >= 0) {
        enter(s, i);
        if (p.door || s.status !== 'play') return;
      } else {
        const near = callable(s);
        if (near) call(s, near.c, near.f);
      }
    }

    const car = p.ground && p.on && p.on.kind === 'car' ? s.cars[p.on.i] : null;
    p.crouch = !!(p.ground && inp.down && !(car && car.y < floorY(car.lo) - 0.01));
    p.h = p.crouch ? CROUCH : STAND;

    const move = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (move) p.dir = move;
    p.vx = p.crouch ? 0 : move * WALK;
    if (p.kt > 0) { p.kt -= dt; p.vx = p.kv; }

    if (p.buffer > 0 && p.coyote > 0 && !p.crouch) {
      Object.assign(p, { vy: -JUMP, ground: false, on: null, buffer: 0, coyote: 0, fallFrom: p.feet });
      s.ev.push({ k: 'jump', x: p.x, y: p.feet });
    }

    if (inp.fire && p.cool <= 0 && s.shots.filter(b => b.mine).length < 3) {
      p.cool = 0.28;
      p.fireT = 0.12;
      const y = p.feet - (p.crouch ? 11 : 26);
      s.shots.push({ x: p.x + p.dir * 14, y, vx: p.dir * 430, life: 0.85, mine: true });
      s.ev.push({ k: 'fire', x: p.x + p.dir * 20, y, dir: p.dir });
    }

    if (p.vx) {
      const nx = p.x + p.vx * dt;
      if (!blocked(s, p.x, nx, p.feet, p.h)) p.x = nx;
      if (p.ground) p.walk += Math.abs(p.vx) * dt;
    }
    fall(s, p, dt, (dist, y) => {
      s.ev.push({ k: 'land', x: p.x, y, hard: dist > FALL_HURT });
      if (dist > FALL_HURT) { p.inv = 0; hurt(s, 0, 'fall'); }
    });
  }

  // 足場に立つ/落ちる/着地する。プレイヤーと敵で共用。
  function fall(s, e, dt, onLand) {
    if (e.ground) {
      const sup = support(s, e.x, e.feet);
      if (sup) { e.feet = sup.y; e.on = sup.on; return; }
      e.ground = false;
      e.on = null;
      e.vy = 0;
      e.fallFrom = e.feet;
    }
    const prev = e.feet;
    e.vy = Math.min(MAXFALL, e.vy + GRAV * dt);
    let next = prev + e.vy * dt;

    const headLimit = [];
    for (let g = 0; g < s.N; g++) {
      const under = floorY(g) + SLAB;
      if (prev - e.h >= under - 1 && solid(s, g, e.x)) headLimit.push(under);
    }
    for (const c of s.cars) {
      if (!inShaft(c, e.x)) continue;
      if (prev <= c.py + 1 && prev > c.py - CARH) headLimit.push(c.y - CARH + 4);
      else if (prev - e.h >= c.py + CART - 1) headLimit.push(c.y + CART);
    }
    const lim = Math.max(...headLimit, -Infinity);
    if (e.vy < 0 && next - e.h < lim) { next = lim + e.h; e.vy = 0; }

    const land = landing(s, e.x, prev, next, e.vy);
    e.feet = next;
    e.fallFrom = Math.min(e.fallFrom, next);
    if (land) {
      const dist = land.y - e.fallFrom;
      Object.assign(e, { feet: land.y, on: land.on, ground: true, vy: 0 });
      onLand(dist, land.y);
      e.fallFrom = land.y;
    }
  }

  // ---- エージェント ----

  function stepFoe(s, e, dt) {
    const p = s.player, K = FOE[e.t];
    carry(s, e);
    e.flash = Math.max(0, e.flash - dt);
    if (e.born > 0) { e.born -= dt; return; }
    e.duck = Math.max(0, e.duck - dt);
    e.hold = Math.max(0, e.hold - dt);

    const dx = p.x - e.x;
    const sees = !p.door && e.ground && Math.abs(p.feet - e.feet) < 30 && Math.abs(dx) < 370 && !wallBetween(s, e.feet, e.x, p.x);
    const car = e.on && e.on.kind === 'car' ? s.cars[e.on.i] : null;
    let vx = 0;

    if (sees) {
      e.lost = 0;
      if (!e.aim) e.dir = dx < 0 ? -1 : 1;
      e.cd -= dt;
      if (e.cd < 0.5 && !e.aim) {
        e.aim = 1;
        e.low = rnd(s) < (p.crouch ? 0.65 : 0.4);
        s.ev.push({ k: 'aim', x: e.x, y: e.feet - 30 });
      }
      if (e.cd <= 0) {
        const y = e.feet - (e.low ? 10 : 28);
        s.shots.push({ x: e.x + e.dir * 16, y, vx: e.dir * s.stage.foes.shot, life: 2.4, mine: false });
        s.ev.push({ k: 'shot', x: e.x + e.dir * 18, y, dir: e.dir });
        e.cd = (e.t === 'owl' ? 1.2 : 1.6) + rnd(s) * 0.7;
        e.aim = 0;
        e.hold = 0.3;
      } else if (!e.aim && !e.duck && !e.hold && Math.abs(dx) > 130) {
        vx = e.dir * e.v;
      }
    } else {
      e.lost += dt;
      e.aim = 0;
      e.cd = Math.max(e.cd, 0.8);
      if (car) vx = ride(s, e, car, dt);
      else if (!e.hold) vx = e.dir * e.v;
      if (!car && e.lost > 7 && slipAway(s, e, dt)) return;
    }
    if (!car) { e.rideT = 0; e.plan = 2 + rnd(s) * 6; }
    e.h = e.duck > 0 || ((e.aim || e.hold) && e.low) ? K.low : K.h;

    if (vx) {
      const nx = e.x + vx * dt;
      if (blocked(s, e.x, nx, e.feet, K.h) || !support(s, nx, e.feet)) {
        if (!sees) e.dir = vx > 0 ? -1 : 1;
      } else {
        e.x = nx;
        e.dir = vx > 0 ? 1 : -1;
        e.walk += Math.abs(vx) * dt;
      }
    }
    fall(s, e, dt, dist => { if (dist > FALL_KILL) kill(s, e, 'drop'); });
  }

  // カゴに乗った敵は、プレイヤーのいる階か、しびれを切らした階で降りる
  function ride(s, e, car, dt) {
    e.rideT += dt;
    const f = atFloor(car);
    if (f !== null && e.rideT > 0.6 && (f === floorOf(s.player.feet) || e.rideT > e.plan)) {
      return (s.player.x < e.x ? -1 : 1) * e.v;
    }
    return Math.abs(e.x - car.x) > 3 ? Math.sign(car.x - e.x) * e.v : 0;
  }

  // 見失って長い敵は、通りがかりのドアへ引っ込む(また近くのドアから出てくる)
  function slipAway(s, e, dt) {
    const d = s.doors.find(o => plain(o) && floorY(o.f) === e.feet && Math.abs(o.x - e.x) < e.v * dt);
    if (!d || rnd(s) > 0.4) return false;
    d.open = 0.4;
    e.alive = false;
    return true;
  }

  const plain = d => !d.goal && !d.link && !d.soup && !d.who;

  function spawn(s, dt) {
    const p = s.player, cfg = s.stage.foes, max = cfg.max + (s.dawn ? 2 : 0);
    s.spawnT -= dt;
    if (s.spawnT > 0) return;
    s.spawnT = 0.5;
    if (s.foes.length >= max) return;
    const pf = floorOf(p.feet);
    const from = s.doors.filter(d => plain(d) && Math.abs(d.f - pf) <= 1 &&
      (d.f !== pf || Math.abs(d.x - p.x) > 130) && !(p.door && s.doors[p.door.i] === d));
    if (!from.length) return;
    const d = from[Math.floor(rnd(s) * from.length)];
    const e = agent(s, rnd(s) < cfg.owl + (s.dawn ? 0.25 : 0) ? 'owl' : 'crow', d.x, floorY(d.f), p.x < d.x ? -1 : 1);
    e.born = 0.55;
    d.open = 0.6;
    s.foes.push(e);
    s.spawnT = cfg.every * (s.dawn ? 0.6 : 1) * (0.8 + rnd(s) * 0.4);
    s.ev.push({ k: 'spawn', x: d.x, y: floorY(d.f) - 30 });
  }

  // ---- 弾 ----

  const roomFeet = y => floorY(Math.floor(-y / FH + 1e-6));

  function stepShots(s, dt) {
    const p = s.player;
    for (const b of s.shots) {
      const ox = b.x;
      b.x += b.vx * dt;
      b.life -= dt;
      if (b.x < 0 || b.x > W || wallBetween(s, roomFeet(b.y), ox, b.x)) {
        b.life = 0;
        s.ev.push({ k: 'spark', x: ox, y: b.y });
        continue;
      }
      if (b.mine) {
        for (const e of s.foes) {
          if (!e.alive || Math.abs(e.feet - b.y - 19) > 60) continue;
          // 高い弾は、膝をつかせた敵の頭上を抜ける
          if (!b.seen && !e.duck && !e.born && b.y < e.feet - 24 && Math.abs(e.feet - b.y) < 40 && (e.x - b.x) * b.vx > 0 && Math.abs(e.x - b.x) < 95) {
            b.seen = true;
            if (rnd(s) < FOE[e.t].dodge && !e.aim) { e.duck = 0.55; e.h = FOE[e.t].low; }
          }
          if (Math.abs(b.x - e.x) < e.w / 2 + 4 && b.y + 2 > e.feet - e.h && b.y - 2 < e.feet) {
            b.life = 0;
            e.hp -= 1;
            e.flash = 0.15;
            s.ev.push({ k: 'hit', x: b.x, y: b.y });
            if (e.hp <= 0) kill(s, e, 'shot');
            break;
          }
        }
      } else if (!p.door && p.inv <= 0 && Math.abs(b.x - p.x) < 11 && b.y > p.feet - p.h - 1 && b.y < p.feet + 2) {
        b.life = 0;
        hurt(s, Math.sign(b.vx), b.y > p.feet - 20 ? 'low' : 'high');
      }
    }
    // 弾どうしは打ち消し合う
    for (const a of s.shots) {
      if (!a.mine || a.life <= 0) continue;
      const b = s.shots.find(q => !q.mine && q.life > 0 && Math.abs(q.x - a.x) < 11 && Math.abs(q.y - a.y) < 6);
      if (b) {
        a.life = b.life = 0;
        s.score += 20;
        s.ev.push({ k: 'clash', x: (a.x + b.x) / 2, y: a.y });
      }
    }
    s.shots = s.shots.filter(b => b.life > 0);
  }

  // ---- 1 コマ進める ----

  function step(s, inp, dt) {
    if (s.status !== 'play') return;
    const p = s.player;
    s.t += dt;
    s.comboT = Math.max(0, s.comboT - dt);
    s.needT = Math.max(0, s.needT - dt);
    for (const d of s.doors) d.open = Math.max(0, d.open - dt);
    if (!s.dawn && s.t >= s.stage.night) { s.dawn = true; s.ev.push({ k: 'dawn', x: p.x, y: p.feet }); }

    stepCars(s, inp, dt);
    if (s.status === 'play') stepPlayer(s, inp, dt);
    if (!s.noFoes) spawn(s, dt);
    for (const e of s.foes) if (e.alive) stepFoe(s, e, dt);
    stepShots(s, dt);
    for (const e of s.foes) {
      if (!e.alive || e.born > 0 || p.door || p.inv > 0) continue;
      if (Math.abs(e.x - p.x) < 15 && p.feet > e.feet - e.h + 4 && p.feet - p.h < e.feet - 1) hurt(s, p.x < e.x ? -1 : 1, 'touch');
    }
    s.foes = s.foes.filter(e => e.alive);
    s.prev = { ...inp };
  }

  function finish(s, d) {
    const left = Math.max(0, Math.floor(s.stage.night - s.t));
    s.bonus = { left, time: left * 10, hp: s.player.hp * 100, kills: s.kills };
    s.score += s.bonus.time + s.bonus.hp;
    s.status = 'clear';
    s.ev.push({ k: 'clear', x: d.x, y: floorY(d.f) });
  }

  const api = { W, FH, SLAB, SW, CARH, CART, STAND, CROUCH, floorY, floorOf, create, step, callable, doorAt, solid, support, atFloor, mirror, wallBetween, agent };
  root.TK = root.TK || {};
  root.TK.core = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
