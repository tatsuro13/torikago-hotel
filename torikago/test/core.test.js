// 実行: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const STAGES = require('../stages.js');
const C = require('../core.js');
const { bot } = require('./bot.js');

const DT = 1 / 60;
const { FH, SW, floorY } = C;
const base = {
  floors: 5, start: { x: 60 }, night: 999, foes: { max: 0, every: 99, owl: 0, shot: 200 },
  shafts: [{ x: 300, lo: 0, hi: 4 }], walls: [], agents: [],
  doors: [{ f: 0, x: 120 }, { f: 0, x: 200, link: 'a' }, { f: 3, x: 500, link: 'a' }, { f: 1, x: 100, who: 'piano' }, { f: 1, x: 200, soup: true }, { f: 4, x: 100, goal: true }],
};
const make = (o = {}) => C.create({ ...base, ...o });
const run = (s, sec, inp = {}) => { for (let i = 0; i < Math.round(sec / DT); i++) C.step(s, inp, DT); return s; };
const tap = (s, k) => { run(s, DT, { [k]: true }); run(s, DT); };
const place = (s, f, x, dir = 1) => Object.assign(s.player, { x, feet: floorY(f), ground: true, on: null, fallFrom: floorY(f), dir });
const foe = (s, f, x, dir = -1, t = 'crow') => { const e = C.agent(s, t, x, floorY(f), dir); s.foes.push(e); return e; };
const kinds = s => s.ev.map(e => e.k);

test('撃つとエージェントが倒れて得点になる', () => {
  const s = make();
  place(s, 0, 60);
  const e = foe(s, 0, 200);
  e.cd = 99;
  run(s, 0.6, { fire: true });
  assert.equal(s.foes.length, 0);
  assert.equal(s.score, 100);
});

test('フクロウは 2 発', () => {
  const s = make();
  const e = foe(s, 0, 160, -1, 'owl');
  Object.assign(e, { cd: 99, aim: 1 }); // 構えている間は避けない
  tap(s, 'fire');
  run(s, 0.3);
  assert.equal(e.hp, 1);
  e.duck = 0;
  tap(s, 'fire');
  run(s, 0.3);
  assert.equal(s.foes.length, 0);
});

test('膝をついた敵には立ち撃ちが当たらず、しゃがみ撃ちが当たる', () => {
  for (const [inp, left] of [[{ fire: true }, 1], [{ fire: true, down: true }, 0]]) {
    const s = make();
    const e = foe(s, 0, 160);
    Object.assign(e, { cd: 99, duck: 99 });
    run(s, 0.4, inp);
    assert.equal(s.foes.length, left);
  }
});

test('高い弾はしゃがむ、低い弾は跳ぶと当たらない', () => {
  const shoot = (y, inp) => {
    const s = make();
    place(s, 0, 100);
    s.shots.push({ x: 160, y, vx: -200, life: 2, mine: false });
    run(s, 0.15, inp);
    run(s, 0.6, inp.down ? inp : {});
    return s.player.hp;
  };
  assert.equal(shoot(-28, {}), 2);
  assert.equal(shoot(-28, { down: true }), 3);
  assert.equal(shoot(-10, {}), 2);
  assert.equal(shoot(-10, { jump: true }), 3);
});

test('弾どうしは打ち消し合う', () => {
  const s = make();
  place(s, 0, 60);
  s.shots.push({ x: 170, y: -28, vx: -200, life: 2, mine: false });
  tap(s, 'fire');
  run(s, 0.5);
  assert.ok(kinds(s).includes('clash'));
  assert.equal(s.player.hp, 3);
});

test('ドアに隠れると弾も敵も通り過ぎ、3 秒で出てくる', () => {
  const s = make();
  place(s, 0, 120);
  tap(s, 'up');
  assert.ok(s.player.door);
  s.shots.push({ x: 160, y: -28, vx: -200, life: 2, mine: false });
  run(s, 1);
  assert.equal(s.player.hp, 3);
  assert.ok(s.player.door);
  run(s, 2.2);
  assert.equal(s.player.door, null);
  assert.equal(s.player.x, 120);
});

test('ドアから出るとき、前にいる敵をはね飛ばす', () => {
  const s = make();
  place(s, 0, 120);
  tap(s, 'up');
  run(s, 0.4);
  foe(s, 0, 128).cd = 99;
  tap(s, 'up');
  assert.equal(s.foes.length, 0);
  assert.equal(s.score, 300);
});

test('同じ印のドアは別の階へ抜ける', () => {
  const s = make();
  place(s, 0, 200);
  tap(s, 'up');
  run(s, 0.6);
  assert.equal(s.player.x, 500);
  assert.equal(s.player.feet, floorY(3));
  assert.equal(s.player.door, null);
});

test('楽譜がそろうまで脱出できず、そろえば脱出できる', () => {
  const s = make();
  place(s, 4, 100);
  tap(s, 'up');
  assert.equal(s.status, 'play');
  assert.ok(kinds(s).includes('need'));
  place(s, 1, 100);
  tap(s, 'up');
  run(s, 1.1);
  assert.deepEqual(s.saved, ['piano']);
  place(s, 4, 100);
  tap(s, 'up');
  assert.equal(s.status, 'clear');
});

test('夜食は減っているときだけ羽を 1 枚戻す', () => {
  const s = make();
  s.player.hp = 2;
  place(s, 1, 200);
  tap(s, 'up');
  run(s, 0.9);
  assert.equal(s.player.hp, 3);
  tap(s, 'up');
  assert.equal(s.player.door.mode, 'hide');
});

test('ドアの前の↑はドア、縦穴の横の↑はカゴ', () => {
  const s = make({ doors: [...base.doors, { f: 2, x: 250 }] });
  place(s, 2, 250);
  tap(s, 'up');
  assert.ok(s.player.door);
  assert.ok(!kinds(s).includes('call'));
  const q = make();
  place(q, 2, 255);
  tap(q, 'up');
  assert.ok(kinds(q).includes('call'));
});

test('エージェントはドアから出てきて、カゴで追ってくる', () => {
  const s = make({ foes: { max: 1, every: 1, owl: 0, shot: 200 }, doors: [...base.doors, { f: 0, x: 600 }, { f: 1, x: 600 }] });
  place(s, 0, 60);
  run(s, 3.5);
  assert.ok(kinds(s).includes('spawn'));

  const q = make();
  place(q, 3, 60);
  const e = foe(q, 0, 220, 1);
  let rode = false;
  for (let i = 0; i < 60 * 40 && q.foes.length; i++) { q.player.hp = 3; C.step(q, {}, DT); if (e.on) rode = true; }
  assert.ok(rode);
});

test('夜明けを過ぎると敵が増える', () => {
  const s = make({ night: 1 });
  run(s, 1.2);
  assert.ok(s.dawn);
  assert.ok(kinds(s).includes('dawn'));
});

test('下りてくるカゴは敵をつぶす', () => {
  const s = make();
  Object.assign(s.cars[0], { y: floorY(2), py: floorY(2), target: 0 });
  const e = foe(s, 0, 300);
  Object.assign(e, { cd: 99, hold: 99 });
  place(s, 4, 60);
  run(s, 2);
  assert.equal(s.foes.length, 0);
  assert.equal(s.score, 300);
});

test('でたらめに操作し続けても状態が壊れない', () => {
  let seed = 4242;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (const stage of STAGES) {
    for (let round = 0; round < 12; round++) {
      const s = C.create(stage, { seed: 100 + round });
      let inp = {};
      for (let i = 0; i < 60 * 90 && s.status === 'play'; i++) {
        if (i % 9 === 0) inp = { left: rnd() < 0.35, right: rnd() < 0.4, up: rnd() < 0.35, down: rnd() < 0.2, jump: rnd() < 0.3, fire: rnd() < 0.3 };
        s.player.hp = 3;
        C.step(s, inp, DT);
        const p = s.player, top = floorY(stage.floors);
        assert.ok(Number.isFinite(p.x) && Number.isFinite(p.feet), 'NaN');
        assert.ok(p.x >= 10 && p.x <= C.W - 10 && p.feet <= 0.01 && p.feet - p.h > top, `館の外 ${p.x},${p.feet}`);
        for (const c of s.cars) assert.ok(c.y <= floorY(c.lo) + 0.01 && c.y >= floorY(c.hi) - 0.01, 'カゴが範囲外');
        for (const e of s.foes) assert.ok(e.feet <= 0.01 && e.feet > top && e.x >= 0 && e.x <= C.W, '敵が館の外');
        assert.ok(s.foes.length <= stage.foes.max + 2 + stage.agents.length, '敵が増えすぎ');
      }
    }
  }
});

for (const [i, stage] of STAGES.entries()) {
  test(`${i + 1}「${stage.name}」: 配置がおかしくない`, () => {
    for (const d of stage.doors) {
      const at = `${d.f}階 x=${d.x}`, half = d.goal ? 28 : 17;
      assert.ok(d.f >= 0 && d.f < stage.floors && d.x >= half + 6 && d.x <= C.W - half - 6, `ドア ${at} が館の外`);
      for (const h of stage.shafts) if (d.f >= h.lo && d.f <= h.hi) assert.ok(Math.abs(d.x - h.x) >= SW / 2 + half, `ドア ${at} が縦穴に重なる`);
      for (const w of stage.walls) if (w.f === d.f) assert.ok(Math.abs(d.x - w.x) >= half + 6, `ドア ${at} が壁に重なる`);
      for (const o of stage.doors) if (o !== d && o.f === d.f) assert.ok(Math.abs(o.x - d.x) >= half + 20, `ドア ${at} が隣と重なる`);
      if (d.link) assert.equal(stage.doors.filter(o => o.link === d.link).length, 2, `${d.link} は 2 枚で 1 組`);
    }
    for (const w of stage.walls) for (const h of stage.shafts) if (w.f >= h.lo && w.f <= h.hi) assert.ok(Math.abs(w.x - h.x) >= SW / 2 + 12);
    assert.equal(stage.doors.filter(d => d.goal).length, 1);
    const names = stage.doors.filter(d => d.who).map(d => d.who);
    assert.equal(new Set(names).size, names.length, '同じ楽器が二人いる');
  });

  test(`${i + 1}「${stage.name}」: 楽譜を全部取り返して夜明け前に脱出できる`, () => {
    const r = bot(stage);
    assert.equal(r.status, 'clear', `${r.status} t=${r.t.toFixed(1)}`);
    assert.ok(stage.night / r.t > 1.9, `夜が短すぎる ${r.t.toFixed(0)}秒/${stage.night}秒`);
  });

  test(`${i + 1}「${stage.name}」: 撃ち合いながらでもクリアできる`, () => {
    const runs = Array.from({ length: 30 }, (_, k) => bot(stage, { fight: true, seed: 1000 + k * 37 }));
    const wins = runs.filter(r => r.status === 'clear');
    const avg = k => (runs.reduce((a, r) => a + r[k], 0) / runs.length).toFixed(1);
    console.log(`  ${stage.name}: 敵なし ${bot(stage).t.toFixed(0)}秒 / 撃ち合い 30回中${wins.length}回クリア、平均 ${avg('t')}秒 被弾${avg('hurts')} 撃破${avg('kills')}`);
    assert.ok(wins.length >= 8, `勝てない: ${wins.length}/30`);
  });
}
