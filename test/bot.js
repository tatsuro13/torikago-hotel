// 館が解けることを確かめる自動操縦。楽譜を近い順に取り返してゴンドラへ行く。
// fight: true なら敵と撃ち合いながら進む。
'use strict';
const C = require('../core.js');
const { FH, SW, floorY, floorOf } = C;
const DT = 1 / 60;

function bot(stage, { limit = 400, fight = false, seed } = {}) {
  const s = C.create(stage, { noFoes: !fight, seed });
  const segOf = (f, x) => stage.walls.filter(w => w.f === f && w.x < x).length;
  const key = (f, x) => `${f}:${segOf(f, x)}`;

  // 今いる区画からの最短手順(カゴ・つながるドアを 1 手と数える)
  const memo = new Map();
  function route(f, x, goal) {
    const k = `${key(f, x)}>${goal}`;
    if (!memo.has(k)) memo.set(k, search(f, x, goal));
    return memo.get(k);
  }
  function search(f, x, goal) {
    const start = key(f, x), q = [[start, f]], from = { [start]: null };
    while (q.length) {
      const [k, cf] = q.shift();
      if (k === goal) break;
      const go = (nf, nx, edge) => {
        const nk = key(nf, nx);
        if (!(nk in from)) { from[nk] = { prev: k, edge }; q.push([nk, nf]); }
      };
      stage.shafts.forEach((h, i) => {
        if (cf < h.lo || cf > h.hi || key(cf, h.x) !== k) return;
        for (let nf = h.lo; nf <= h.hi; nf++) if (nf !== cf) go(nf, h.x, { car: i, to: nf });
      });
      for (const d of stage.doors) {
        if (!d.link || d.f !== cf || key(cf, d.x) !== k) continue;
        const o = stage.doors.find(q => q !== d && q.link === d.link);
        go(o.f, o.x, { door: d });
      }
    }
    if (!(goal in from)) return null;
    const path = [];
    for (let k = goal; from[k]; k = from[k].prev) path.unshift(from[k].edge);
    return path;
  }

  let tick = 0, airDir = 0;
  const walkTo = x => {
    const p = s.player, d = Math.sign(x - p.x);
    if (Math.abs(x - p.x) < 3) return {};
    const f = floorOf(p.feet);
    for (const c of s.cars) {
      if (f <= c.lo || f > c.hi) continue;
      const edge = (c.x - p.x) * d - SW / 2;
      if (edge < 0 || edge > 7 || Math.abs(x - c.x) < SW / 2) continue;
      if (Math.abs(c.y - p.feet) < 1) return { right: d > 0, left: d < 0 };
      if (!(c.y < p.feet - 110 || c.y - C.CARH > p.feet + 20)) return {};
      airDir = d;
      return { right: d > 0, left: d < 0, jump: true };
    }
    return { right: d > 0, left: d < 0 };
  };
  const useDoor = d => (Math.abs(s.player.x - d.x) > 6 ? walkTo(d.x) : tick % 2 ? { up: true } : {});

  function think() {
    const p = s.player;
    if (p.door) return p.door.mode === 'hide' && tick % 2 ? { up: true } : {};
    if (!p.ground) return { right: airDir > 0, left: airDir < 0 };
    airDir = 0;
    const f = floorOf(p.feet);
    const cost = d => { const r = route(f, p.x, key(d.f, d.x)); return r ? r.length * 1000 + Math.abs(d.x - p.x) : 1e9; };
    const left = s.doors.filter(d => d.who && !d.done);
    const g = (left.length ? left : s.doors.filter(d => d.goal)).slice().sort((a, b) => cost(a) - cost(b))[0];
    const next = () => (route(f, p.x, key(g.f, g.x)) || [])[0];

    if (p.on && p.on.kind === 'car') {
      const c = s.cars[p.on.i];
      if (!p.ride || p.ride.car !== c.i) {
        const e = next();
        p.ride = { car: c.i, to: e && e.car === c.i ? e.to : f };
      }
      const gap = p.ride.to + p.feet / FH;
      if (Math.abs(gap) < 0.001) {
        const e = next();
        if (e && e.car === c.i && e.to !== f) { p.ride.to = e.to; return {}; }
        return walkTo(!e ? g.x : e.door ? e.door.x : stage.shafts[e.car].x);
      }
      return Math.abs(gap) >= 0.98 ? { up: gap > 0, down: gap < 0 } : {};
    }
    p.ride = null;
    const e = next();
    if (!e) return useDoor(g);
    if (e.door) return useDoor(e.door);
    const c = s.cars[e.car], side = p.x < c.x ? -1 : 1;
    if (Math.abs(c.y - p.feet) < 1) return walkTo(c.x);
    if (Math.abs(p.x - c.x) > SW / 2 + 14 || Math.abs(p.x - c.x) < SW / 2) return walkTo(c.x + side * (SW / 2 + 10));
    return tick % 40 === 0 ? { up: true } : {};
  }

  // 低い弾は跳び、高い弾はしゃがみ、敵が見えたら向き直って撃つ
  function defend(inp) {
    const p = s.player;
    if (!p.ground || p.door || (p.on && Math.abs(floorY(floorOf(p.feet)) - p.feet) > 1)) return inp;
    const b = s.shots.find(q => !q.mine && Math.abs(q.y - p.feet + 20) < 30 && (p.x - q.x) * q.vx > 0 && Math.abs(q.x - p.x) < 62);
    if (b) return b.y > p.feet - 20 ? { jump: true } : { down: true };
    const e = s.foes.find(q => Math.abs(q.feet - p.feet) < 30 && Math.abs(q.x - p.x) < 300 && !C.wallBetween(s, p.feet, q.x, p.x));
    if (!e) return inp;
    const d = Math.sign(e.x - p.x) || 1;
    if (p.dir !== d) return { right: d > 0, left: d < 0 };
    return { fire: true, down: e.h < 30 && !p.on };
  }

  let hurts = 0;
  while (s.status === 'play' && s.t < limit) {
    tick++;
    C.step(s, fight ? defend(think()) : think(), DT);
    for (const e of s.ev.splice(0)) if (e.k === 'hurt') hurts++;
  }
  return { status: s.status, why: s.why, t: s.t, saved: s.saved.length, hurts, kills: s.kills, score: s.score };
}

module.exports = { bot };
