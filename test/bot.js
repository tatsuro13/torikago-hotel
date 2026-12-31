// ステージが解けることを確かめる自動操縦。敵なしで、近い苗から順に全部拾って屋上へ行く。
'use strict';
const C = require('../core.js');
const { FH, SW, floorY } = C;
const DT = 1 / 60;

function bot(stage, { limit = 400, noFoes = true, fight = false, trace = false } = {}) {
  const s = C.create(stage, { noFoes });
  const segOf = (f, x) => stage.walls.filter(w => w.f === f && w.x < x).length;
  const key = (f, x) => `${f}:${segOf(f, x)}`;

  // 今いる区画から各区画への最短手順(昇降機・ツタを 1 手と数える)
  function route(f, x, goal) {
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
      for (const v of stage.vines) {
        if (cf === v.f && key(cf, v.x) === k) go(v.f + 1, v.x, { vine: v, up: true });
        if (cf === v.f + 1 && key(cf, v.x) === k) go(v.f, v.x, { vine: v, up: false });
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
    const f = Math.round(-p.feet / FH);
    for (const c of s.cars) {
      if (f <= c.lo || f > c.hi) continue;
      const edge = (c.x - p.x) * d - SW / 2;
      if (edge < 0 || edge > 7 || Math.abs(x - c.x) < SW / 2) continue;
      if (Math.abs(c.y - p.feet) < 1) return { right: d > 0, left: d < 0 };
      const clear = c.y < p.feet - 110 || c.y - C.CARH > p.feet + 20;
      if (!clear) return {};
      airDir = d;
      return { right: d > 0, left: d < 0, jump: true };
    }
    return { right: d > 0, left: d < 0 };
  };

  function think() {
    const p = s.player;
    if (p.climb !== null) return { up: p.climbUp, down: !p.climbUp };
    if (!p.ground) return { right: airDir > 0, left: airDir < 0 };
    airDir = 0;
    const f = Math.round(-p.feet / FH);
    const goals = s.seeds.filter(o => o.state === 'wait').map(o => ({ f: o.f, x: o.x }));
    if (!goals.length) goals.push({ f: stage.floors - 1, x: stage.exit.x });
    // 低い階の苗から拾う(水に追われるので)
    goals.sort((a, b) => a.f - b.f || Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
    const g = goals[0];

    if (p.on && p.on.kind === 'car') {
      const c = s.cars[p.on.i];
      if (p.ride === undefined || p.ride.car !== c.i) {
        const e = (route(f, p.x, key(g.f, g.x)) || [])[0];
        p.ride = { car: c.i, to: e && e.car === c.i ? e.to : f };
      }
      const left = p.ride.to + p.feet / FH;
      if (Math.abs(left) < 0.001) {
        const e = (route(f, p.x, key(g.f, g.x)) || [])[0];
        if (e && e.car === c.i && e.to !== f) { p.ride.to = e.to; return {}; }
        const x = !e ? g.x : e.vine ? e.vine.x : stage.shafts[e.car].x;
        return walkTo(x);
      }
      return Math.abs(left) >= 0.98 ? { up: left > 0, down: left < 0 } : {};
    }
    p.ride = undefined;
    const e = (route(f, p.x, key(g.f, g.x)) || [])[0];
    if (!e) return walkTo(g.x);
    if (e.vine) {
      if (Math.abs(p.x - e.vine.x) > 5) return walkTo(e.vine.x);
      p.climbUp = e.up;
      return tick % 2 ? { up: e.up, down: !e.up } : {};
    }
    const c = s.cars[e.car], side = p.x < c.x ? -1 : 1, spot = c.x + side * (SW / 2 + 10);
    if (Math.abs(c.y - p.feet) < 1) return walkTo(c.x);
    if (Math.abs(p.x - c.x) > SW / 2 + 14 || Math.abs(p.x - c.x) < SW / 2) return walkTo(spot);
    return tick % 40 === 0 ? { up: true } : {};
  }

  // 近くの敵には向き直って風を吹き、低いトゲは跳び、高いトゲはしゃがむ
  function defend(inp) {
    const p = s.player;
    if (!p.ground || p.climb !== null || (p.on && p.on.kind === 'car' && Math.abs(Math.round(p.feet / FH) * FH - p.feet) > 1)) return inp;
    const b = s.shots.find(q => !q.mine && Math.abs(q.y - p.feet + 20) < 30 && (p.x - q.x) * q.vx > 0 && Math.abs(q.x - p.x) < 60);
    if (b) return b.y > p.feet - 20 ? { jump: true } : { down: true };
    const e = s.foes.find(q => q.stun <= 0.25 && Math.abs(q.feet - p.feet) < 30 && Math.abs(q.x - p.x) < 135 && !C.wallBetween(s, p.feet, q.x, p.x));
    if (!e) return inp;
    const d = Math.sign(e.x - p.x) || 1;
    return p.dir === d ? { fire: true } : { right: d > 0, left: d < 0 };
  }

  let hurts = 0;
  while (s.status === 'play' && s.t < limit) {
    tick++;
    C.step(s, fight ? defend(think()) : think(), DT);
    for (const e of s.ev.splice(0)) if (e.k === 'hurt') hurts++;
    if (trace && tick % 60 === 0) console.log(s.t.toFixed(0), s.player.x.toFixed(0), (-s.player.feet / FH).toFixed(2), s.got, s.waterY.toFixed(0));
  }
  return { status: s.status, t: s.t, got: s.got, hurts, kills: s.kills, score: s.score, hp: s.player.hp, waterY: s.waterY };
}

module.exports = { bot };
