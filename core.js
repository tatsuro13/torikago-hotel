// ミズカサ — ゲームのルール(DOM・描画に依存しない)
// create(stage) で状態を作り、step(state, input, dt) を 1/60 秒ごとに呼ぶ。
// 起きたことは state.ev に積まれ、音と演出の側がそれを読む。
// y は下向きが正。地上階の床が y=0、f 階の床は y=-f*FH。
(function (root) {
  'use strict';

  const W = 720;        // 塔の幅
  const FH = 96;        // 1 階ぶんの高さ
  const SLAB = 10;      // 床板の厚み
  const SW = 56;        // 縦穴の幅
  const CARH = 74;      // カゴの高さ
  const CART = 6;       // カゴの床板の厚み
  const HW = 10;        // キャラの半幅(壁との当たり)
  const STAND = 40, CROUCH = 22;
  const WALK = 132, JUMP = 252, GRAV = 800, MAXFALL = 540, CLIMB = 95;
  const RIDE = 125, CRUISE = 72;
  const STEP = 8;       // この段差までは歩いてまたげる
  const FALL_HURT = FH * 1.6;
  const FALL_KILL = FH * 0.8;

  const FOE = {
    bug: { w: 26, h: 22, v: 42, kv: 270 },
    bird: { w: 28, h: 20, v: 78, kv: 270 },
    plant: { w: 24, h: 36, v: 0, kv: 215 },
  };
  const BIRD_ALT = 25;

  const floorY = f => 0 - f * FH; // 0 - … は -0 を避けるため
  const approach = (v, to, d) => (v < to ? Math.min(to, v + d) : Math.max(to, v - d));
  const inShaft = (c, x) => Math.abs(x - c.x) < SW / 2;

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
    return {
      stage, cars, N: stage.floors, t: 0, status: 'play', why: '', ev: [],
      score: opts.score || 0, combo: 0, comboT: 0, got: 0, kills: 0,
      waterY: 70, waterOn: false, wetT: 0, needT: 0, prev: {}, seed: 7,
      player: {
        x: stage.start.x, feet: 0, vx: 0, vy: 0, dir: 1, h: STAND, hp: 3, inv: 0,
        ground: true, on: null, crouch: false, climb: null, fallFrom: 0,
        coyote: 0, buffer: 0, cool: 0, fireT: 0, kv: 0, kt: 0, walk: 0,
      },
      seeds: stage.seeds.map(o => ({ ...o, y: floorY(o.f), state: 'wait' })),
      soil: (stage.soil || []).map(o => ({ ...o, y: floorY(o.f), taken: false })),
      foes: (opts.noFoes ? [] : stage.enemies).map(e => ({
        t: e.t, x: e.x, feet: floorY(e.f), dir: e.d || 1, v: e.v || FOE[e.t].v,
        w: FOE[e.t].w, h: FOE[e.t].h, alt: e.t === 'bird' ? BIRD_ALT : 0,
        vy: 0, kv: 0, stun: 0, ground: true, on: null, fallFrom: floorY(e.f),
        cd: 1.4, high: true, aim: 0, walk: 0, alive: true,
      })),
      puffs: [], shots: [],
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

  function floodFloor(s) { return Math.max(0, Math.ceil((4 - s.waterY) / FH)); }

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
        // 誰も乗っていないカゴは巡回する。水に沈んだ階へは降りない。
        const low = mate ? c.lo : Math.min(c.hi, Math.max(c.lo, floodFloor(s)));
        if (at !== null) {
          if (at >= c.hi) c.dir = -1;
          else if (at <= low) c.dir = 1;
        }
        if (!(at !== null && low >= c.hi)) {
          const to = floorY(at !== null ? at + c.dir : c.dir > 0 ? up : down);
          ny = approach(c.y, to, CRUISE * dt);
          if (ny === to) c.wait = 1.1;
        }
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
        if (e.alive && e.ground && !e.alt && inShaft(c, e.x) && e.feet > under && e.feet - e.h < under) kill(s, e, 'crush');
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
    if (s.status !== 'play' || (p.inv > 0 && why !== 'water')) return;
    p.hp -= 1;
    p.inv = 1.7;
    p.climb = null;
    if (why !== 'water' && why !== 'fall') {
      p.kv = dir * 150;
      p.kt = 0.2;
      if (p.ground) { p.vy = -150; p.ground = false; p.on = null; p.fallFrom = p.feet; }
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
    let pts = 0;
    if (how !== 'water') {
      s.combo = s.comboT > 0 ? Math.min(5, s.combo + 1) : 1;
      s.comboT = 5;
      s.kills += 1;
      pts = { drop: 150, crush: 300, thorn: 250 }[how] * s.combo;
      s.score += pts;
    }
    s.ev.push({ k: 'kill', how, t: e.t, x: e.x, y: e.feet - e.alt - e.h / 2, pts, combo: s.combo });
  }

  // ---- プレイヤー ----

  function stepPlayer(s, inp, dt) {
    const p = s.player;
    const hit = k => inp[k] && !s.prev[k];
    p.inv = Math.max(0, p.inv - dt);
    p.cool = Math.max(0, p.cool - dt);
    p.fireT = Math.max(0, p.fireT - dt);
    p.buffer = hit('jump') ? 0.12 : Math.max(0, p.buffer - dt);
    p.coyote = p.ground ? 0.08 : Math.max(0, p.coyote - dt);
    carry(s, p);

    if (p.climb !== null) { climb(s, inp, dt, hit); return; }

    if (p.ground) {
      const vine = s.stage.vines.findIndex(v => Math.abs(v.x - p.x) < 14 && (
        (hit('up') && Math.abs(p.feet - floorY(v.f)) < 1) ||
        (hit('down') && Math.abs(p.feet - floorY(v.f + 1)) < 1)));
      if (vine >= 0) {
        Object.assign(p, { climb: vine, ground: false, on: null, crouch: false, h: STAND, vx: 0, x: s.stage.vines[vine].x });
        p.feet += inp.up ? -2 : 2;
        return;
      }
      if (hit('up')) {
        const near = callable(s);
        if (near) call(s, near.c, near.f);
      }
    }

    const car = p.ground && p.on && p.on.kind === 'car' ? s.cars[p.on.i] : null;
    p.crouch = !!(p.ground && inp.down && !(car && car.y < floorY(car.lo) - 0.01));
    p.h = p.crouch ? CROUCH : STAND;

    const move = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (move) p.dir = move;
    const wet = s.waterY < p.feet - 10;
    p.vx = p.crouch ? 0 : move * WALK * (wet ? 0.6 : 1);
    if (p.kt > 0) { p.kt -= dt; p.vx = p.kv; }

    if (p.buffer > 0 && p.coyote > 0 && !p.crouch) {
      Object.assign(p, { vy: -JUMP, ground: false, on: null, buffer: 0, coyote: 0, fallFrom: p.feet });
      s.ev.push({ k: 'jump', x: p.x, y: p.feet });
    }

    if (inp.fire && p.cool <= 0) {
      p.cool = 0.38;
      p.fireT = 0.18;
      s.puffs.push({ x: p.x + p.dir * 12, y: p.feet - (p.crouch ? 11 : 26), dir: p.dir, life: 0.5 });
      s.ev.push({ k: 'puff', x: p.x + p.dir * 20, y: p.feet - (p.crouch ? 11 : 26), dir: p.dir });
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

  function climb(s, inp, dt, hit) {
    const p = s.player, v = s.stage.vines[p.climb];
    const d = (inp.up ? 1 : 0) - (inp.down ? 1 : 0);
    p.feet -= d * CLIMB * dt;
    p.walk += Math.abs(d) * CLIMB * dt;
    const top = floorY(v.f + 1), bottom = floorY(v.f);
    if (p.feet <= top || p.feet >= bottom) {
      p.feet = p.feet <= top ? top : bottom;
      Object.assign(p, { climb: null, ground: true, on: null, vy: 0 });
    } else if (hit('jump')) {
      Object.assign(p, { climb: null, vy: 0, fallFrom: p.feet, buffer: 0, coyote: 0 });
    }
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

  // ---- 敵 ----

  function stepFoe(s, e, dt) {
    carry(s, e);
    e.stun = Math.max(0, e.stun - dt);
    const pushed = Math.abs(e.kv) > 5;
    let vx = 0;
    if (pushed) {
      vx = e.kv;
      e.kv = approach(e.kv, 0, 520 * dt);
    } else if (e.stun <= 0 && e.ground) {
      vx = e.dir * e.v;
    }
    if (vx) {
      const nx = e.x + vx * dt;
      if (blocked(s, e.x, nx, e.feet, e.h)) {
        if (pushed) {
          if (Math.abs(e.kv) > 110) {
            e.stun = Math.max(e.stun, 2.8);
            s.ev.push({ k: 'thud', x: e.x, y: e.feet - e.h / 2 });
          }
          e.kv *= -0.3;
        } else e.dir *= -1;
      } else if (!pushed && e.t === 'bug' && !support(s, nx, e.feet)) {
        e.dir *= -1;
      } else {
        e.x = nx;
        e.walk += Math.abs(vx) * dt;
      }
    }

    if (e.t === 'bird') {
      if (e.stun > 0) e.alt = Math.max(0, e.alt - 170 * dt);
      else if (e.ground) {
        // 気絶していない鳥は縦穴の上も飛び越える
        e.alt = Math.min(BIRD_ALT, e.alt + 60 * dt);
        e.on = null;
        e.feet = approach(e.feet, floorY(Math.round(-e.feet / FH)), 60 * dt);
        return waterCheck(s, e);
      }
      if (e.alt > 0) return waterCheck(s, e);
    }
    if (e.t === 'plant') aim(s, e, dt);

    fall(s, e, dt, dist => { if (dist > FALL_KILL) kill(s, e, 'drop'); });
    waterCheck(s, e);
  }

  function waterCheck(s, e) {
    if (e.alive && s.waterY < e.feet - e.alt - e.h) kill(s, e, 'water');
  }

  function aim(s, e, dt) {
    const p = s.player, dx = p.x - e.x;
    const sees = e.stun <= 0 && e.ground && Math.abs(p.feet - e.feet) < 45 &&
      Math.abs(dx) < 330 && !wallBetween(s, e.feet, e.x, p.x);
    if (!sees) { e.cd = Math.max(e.cd, 0.9); e.aim = 0; return; }
    if (e.aim === 0) e.dir = dx < 0 ? -1 : 1;
    e.cd -= dt;
    if (e.cd < 0.6 && e.aim === 0) {
      s.seed = (s.seed * 16807) % 2147483647;
      e.high = s.seed % 100 < 50;
      e.aim = 1;
      s.ev.push({ k: 'aim', x: e.x, y: e.feet - 24 });
    }
    if (e.cd <= 0) {
      s.shots.push({ x: e.x + e.dir * 16, y: e.feet - (e.high ? 31 : 9), vx: e.dir * 155, life: 3.2, mine: false });
      s.ev.push({ k: 'shot', x: e.x, y: e.feet - 24 });
      e.cd = 2.1;
      e.aim = 0;
    }
  }

  // ---- 風・トゲ ----

  function foeBox(e) { return { l: e.x - e.w / 2, r: e.x + e.w / 2, t: e.feet - e.alt - e.h, b: e.feet - e.alt }; }

  function hitFoe(s, x, y, r) {
    return s.foes.find(e => {
      if (!e.alive) return false;
      const b = foeBox(e);
      return x + r > b.l && x - r < b.r && y + r > b.t && y - r < b.b;
    });
  }

  function roomFeet(y) { return floorY(Math.floor(-y / FH + 1e-6)); }

  function stepShots(s, dt) {
    const p = s.player;
    for (const a of s.puffs) {
      const ox = a.x;
      a.x += a.dir * 340 * dt;
      a.life -= dt;
      if (a.x < 0 || a.x > W || wallBetween(s, roomFeet(a.y), ox - a.dir * 6, a.x)) { a.life = 0; continue; }
      const e = hitFoe(s, a.x, a.y, 10);
      if (e) {
        a.life = 0;
        e.kv = a.dir * FOE[e.t].kv;
        e.stun = Math.max(e.stun, 1.6);
        e.aim = 0;
        s.ev.push({ k: 'hit', x: a.x, y: a.y });
        continue;
      }
      for (const b of s.shots) {
        if (!b.mine && Math.abs(b.x - a.x) < 16 && Math.abs(b.y - a.y) < 14) {
          Object.assign(b, { mine: true, vx: a.dir * 300, life: 1.6 });
          a.life = 0;
          s.ev.push({ k: 'reflect', x: b.x, y: b.y });
        }
      }
    }
    for (const b of s.shots) {
      const ox = b.x;
      b.x += b.vx * dt;
      b.life -= dt;
      if (b.x < 0 || b.x > W || wallBetween(s, roomFeet(b.y), ox, b.x)) { b.life = 0; continue; }
      if (b.mine) {
        const e = hitFoe(s, b.x, b.y, 5);
        if (e) { b.life = 0; kill(s, e, 'thorn'); }
      } else if (p.inv <= 0 && Math.abs(b.x - p.x) < 12 && b.y > p.feet - p.h - 2 && b.y < p.feet + 2) {
        b.life = 0;
        hurt(s, Math.sign(b.vx), 'thorn');
      }
    }
    s.puffs = s.puffs.filter(a => a.life > 0);
    s.shots = s.shots.filter(b => b.life > 0);
  }

  // ---- 1 コマ進める ----

  function step(s, inp, dt) {
    if (s.status !== 'play') return;
    const p = s.player;
    s.t += dt;
    s.comboT = Math.max(0, s.comboT - dt);
    s.needT = Math.max(0, s.needT - dt);

    if (s.t > s.stage.water.delay) {
      if (!s.waterOn) { s.waterOn = true; s.ev.push({ k: 'alarm', x: p.x, y: p.feet }); }
      // 屋上だけは沈まない
      s.waterY = Math.max(floorY(s.N - 1) + 24, s.waterY - s.stage.water.speed * dt);
    }

    stepCars(s, inp, dt);
    if (s.status === 'play') stepPlayer(s, inp, dt);
    for (const e of s.foes) if (e.alive) stepFoe(s, e, dt);
    s.foes = s.foes.filter(e => e.alive);
    stepShots(s, dt);

    for (const e of s.foes) {
      if (e.stun > 0 || !e.ground || p.inv > 0) continue;
      const b = foeBox(e);
      if (p.x + 6 > b.l && p.x - 6 < b.r && p.feet > b.t + 3 && p.feet - p.h < b.b - 1) hurt(s, p.x < e.x ? -1 : 1, e.t);
    }

    for (const o of s.seeds) {
      if (o.state !== 'wait') continue;
      if (Math.abs(o.x - p.x) < 20 && Math.abs(o.y - p.feet) < 34) {
        o.state = 'got';
        s.got += 1;
        s.score += 200;
        s.ev.push({ k: 'seed', x: o.x, y: o.y - 16, pts: 200, full: s.got === s.stage.need });
      } else if (s.waterY < o.y - 24) {
        o.state = 'lost';
        s.ev.push({ k: 'lost', x: o.x, y: o.y - 16 });
      }
    }
    for (const o of s.soil) {
      if (!o.taken && p.hp < 3 && Math.abs(o.x - p.x) < 20 && Math.abs(o.y - p.feet) < 34) {
        o.taken = true;
        p.hp += 1;
        s.ev.push({ k: 'heal', x: o.x, y: o.y - 16 });
      }
    }

    if (s.waterY < p.feet - 28) {
      s.wetT += dt;
      if (s.wetT > 1.3) { s.wetT = 0; hurt(s, 0, 'water'); }
    } else s.wetT = Math.max(0, s.wetT - dt);

    if (s.status === 'play' && p.ground && p.feet === floorY(s.N - 1) && Math.abs(p.x - s.stage.exit.x) < 24) {
      if (s.got >= s.stage.need) finish(s);
      else if (s.needT <= 0) { s.needT = 2; s.ev.push({ k: 'need', x: p.x, y: p.feet - 50 }); }
    }
    if (s.status === 'play' && s.seeds.filter(o => o.state !== 'lost').length < s.stage.need) {
      s.status = 'short';
      s.why = 'short';
      s.ev.push({ k: 'dead', why: 'short', x: p.x, y: p.feet - 20 });
    }
    s.prev = { ...inp };
  }

  function finish(s) {
    const margin = Math.max(0, Math.floor((s.waterY - s.player.feet) / FH));
    s.bonus = { margin, dry: margin * 100, extra: (s.got - s.stage.need) * 500, hp: s.player.hp * 100 };
    s.score += s.bonus.dry + s.bonus.extra + s.bonus.hp;
    s.status = 'clear';
    s.ev.push({ k: 'clear', x: s.player.x, y: s.player.feet });
  }

  const api = {
    W, FH, SLAB, SW, CARH, CART, STAND, CROUCH, BIRD_ALT,
    floorY, create, step, callable, solid, support, atFloor, mirror, wallBetween,
  };
  root.MZ = root.MZ || {};
  root.MZ.core = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
