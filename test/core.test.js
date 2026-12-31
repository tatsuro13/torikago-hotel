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
  floors: 6, start: { x: 60 }, exit: { x: 60 }, need: 1, water: { delay: 9999, speed: 0 },
  shafts: [{ x: 300, lo: 0, hi: 4 }], walls: [], vines: [], seeds: [{ f: 5, x: 700 }], soil: [], enemies: [],
};
const make = (o = {}) => C.create({ ...base, ...o });
const run = (s, sec, inp = {}) => { for (let i = 0; i < sec / DT; i++) C.step(s, inp, DT); return s; };
const place = (s, f, x) => Object.assign(s.player, { x, feet: floorY(f), ground: true, on: null, fallFrom: floorY(f) });
const kinds = s => s.ev.map(e => e.k);

test('歩く・壁で止まる', () => {
  const s = make({ walls: [{ f: 0, x: 200 }] });
  run(s, 3, { right: true });
  assert.ok(s.player.x > 180 && s.player.x < 200, `x=${s.player.x}`);
  assert.equal(s.player.feet, 0);
});

test('しゃがむと背が低くなり、立つと戻る', () => {
  const s = make();
  run(s, 0.1, { down: true });
  assert.equal(s.player.h, C.CROUCH);
  run(s, 0.1);
  assert.equal(s.player.h, C.STAND);
});

test('カゴに乗って↑で上がり、離すと階ちょうどで止まる', () => {
  const s = make();
  s.cars[0].wait = 99;
  place(s, 0, 300);
  run(s, 0.05);
  assert.equal(s.player.on.kind, 'car');
  run(s, 0.1, { up: true });
  run(s, 2);
  assert.equal(s.player.feet, floorY(1));
  run(s, 5, { up: true });
  assert.equal(s.player.feet, floorY(4), '最上階で止まる');
});

test('横で↑を押すとカゴが呼べる', () => {
  const s = make();
  place(s, 3, 250);
  run(s, DT * 2, { up: true });
  run(s, 3);
  assert.equal(s.cars[0].y, floorY(3));
  assert.ok(kinds(s).includes('ding'));
});

test('縦穴に落ちる: 1 階ぶんは無傷、2 階ぶん以上はひびが入る', () => {
  for (const [f, hp] of [[1, 3], [3, 2]]) {
    const s = make({ shafts: [{ x: 300, lo: 0, hi: 4 }] });
    s.cars[0].y = s.cars[0].py = floorY(4);
    s.cars[0].wait = 99;
    place(s, f, 300);
    run(s, 2);
    assert.equal(s.player.feet, 0);
    assert.equal(s.player.hp, hp, `${f}階から`);
  }
});

test('ジャンプで縦穴を越えられる', () => {
  const s = make();
  s.cars[0].wait = 99;
  place(s, 3, 300 - SW / 2 - 6);
  run(s, DT * 2, { right: true, jump: true });
  run(s, 0.8, { right: true });
  assert.equal(s.player.feet, floorY(3));
  assert.ok(s.player.x > 300 + SW / 2);
});

test('つるべの 2 基は逆に動く', () => {
  const s = make({ shafts: [{ x: 200, lo: 0, hi: 4 }, { x: 400, lo: 0, hi: 4 }], pairs: [[0, 1]] });
  assert.equal(s.cars[1].y, floorY(4));
  place(s, 4, 400);
  run(s, 0.05);
  run(s, 6, { down: true });
  assert.equal(s.player.feet, floorY(0), '右のカゴで下りた');
  assert.equal(s.cars[0].y, floorY(4), '左のカゴは上がった');
});

test('つるべの従側も呼べる', () => {
  const s = make({ shafts: [{ x: 200, lo: 0, hi: 4 }, { x: 400, lo: 0, hi: 4 }], pairs: [[0, 1]] });
  place(s, 1, 450);
  run(s, DT * 2, { up: true });
  run(s, 4);
  assert.equal(s.cars[1].y, floorY(1));
});

test('虫は縦穴の手前で引き返し、風で吹くと落ちて得点になる', () => {
  const s = make({ enemies: [{ t: 'bug', f: 3, x: 240, d: 1 }] });
  s.cars[0].wait = 99;
  place(s, 0, 60);
  run(s, 5);
  assert.equal(s.foes[0].feet, floorY(3));
  Object.assign(s.foes[0], { x: 250, dir: 1 });
  place(s, 3, 190);
  s.player.dir = 1;
  run(s, DT * 2, { fire: true });
  run(s, 2.5);
  assert.equal(s.foes.length, 0);
  assert.equal(s.score, 150);
  assert.equal(s.player.hp, 3);
});

test('気絶した鳥は縦穴に落ちる', () => {
  const s = make({ enemies: [{ t: 'bird', f: 3, x: 262, d: 1 }] });
  s.cars[0].wait = 99;
  place(s, 3, 190);
  run(s, DT * 2, { fire: true });
  run(s, 2.5);
  assert.equal(s.foes.length, 0);
});

test('鳥はしゃがめばやり過ごせて、立っていると当たる', () => {
  for (const [inp, hp] of [[{ down: true }, 3], [{}, 2]]) {
    const s = make({ enemies: [{ t: 'bird', f: 0, x: 200, d: -1 }] });
    place(s, 0, 120);
    run(s, 1.6, inp);
    assert.equal(s.player.hp, hp);
  }
});

test('トゲは立って撃てば打ち返せて、撃った敵を倒す', () => {
  const s = make();
  place(s, 0, 60);
  s.foes = C.create({ ...base, enemies: [{ t: 'plant', f: 0, x: 220, d: -1 }] }).foes;
  s.foes[0].cd = 99;
  s.shots.push({ x: 130, y: -31, vx: -155, life: 3, mine: false });
  run(s, DT * 2, { fire: true });
  run(s, 1);
  assert.equal(s.foes.length, 0);
  assert.equal(s.score, 250);
});

test('下りてくるカゴは敵をつぶし、プレイヤーにはひびを入れて引き返す', () => {
  const s = make({ enemies: [{ t: 'plant', f: 0, x: 300, d: 1 }] });
  Object.assign(s.cars[0], { y: floorY(2), py: floorY(2), target: 0 });
  s.foes[0].feet = 0;
  run(s, 3);
  assert.equal(s.foes.length, 0);
  assert.equal(s.score, 300);

  const q = make();
  Object.assign(q.cars[0], { y: floorY(2), py: floorY(2), target: 0 });
  place(q, 0, 300);
  run(q, 1.5);
  assert.equal(q.player.hp, 2);
});

test('苗が足りないと気球は出ない。足りれば脱出', () => {
  const s = make();
  place(s, 5, 60);
  run(s, 0.5);
  assert.equal(s.status, 'play');
  assert.ok(kinds(s).includes('need'));
  s.got = 1;
  run(s, 0.1);
  assert.equal(s.status, 'clear');
});

test('水: 沈むとひびが入り、苗が沈みきると失敗になる', () => {
  const s = make({ seeds: [{ f: 0, x: 700 }, { f: 4, x: 700 }], water: { delay: 0, speed: 60 } });
  run(s, 3.5);
  assert.ok(s.player.hp < 3);
  const q = make({ seeds: [{ f: 0, x: 700 }], water: { delay: 0, speed: 60 } });
  run(q, 3);
  assert.equal(q.status, 'short');
});

for (const [i, stage] of STAGES.entries()) {
  test(`ステージ${i + 1}「${stage.name}」: 敵がいても戦いながらクリアできる`, () => {
    const r = bot(stage, { noFoes: false, fight: true });
    assert.equal(r.status, 'clear', `${r.why || r.status} t=${r.t.toFixed(1)}`);
  });

  test(`ステージ${i + 1}「${stage.name}」: 配置がおかしくない`, () => {
    const s = C.create(stage);
    const inside = (f, x, what) => {
      for (const c of s.cars) {
        if (f >= c.lo && f <= c.hi) assert.ok(Math.abs(x - c.x) >= SW / 2 + 12, `${what} ${f}階 x=${x} が縦穴 ${c.x} に近い`);
      }
      assert.ok(x > 20 && x < C.W - 20 && f >= 0 && f < stage.floors, `${what} ${f}階 x=${x} が塔の外`);
    };
    stage.seeds.forEach(o => inside(o.f, o.x, '苗'));
    stage.soil.forEach(o => inside(o.f, o.x, '土'));
    stage.walls.forEach(o => inside(o.f, o.x, '壁'));
    stage.enemies.forEach(o => inside(o.f, o.x, '敵'));
    stage.vines.forEach(o => { inside(o.f, o.x, 'ツタ下'); inside(o.f + 1, o.x, 'ツタ上'); });
    inside(0, stage.start.x, '開始');
    inside(stage.floors - 1, stage.exit.x, '気球');
    assert.ok(stage.need <= stage.seeds.length);
  });

  test(`ステージ${i + 1}「${stage.name}」: 苗を全部集めて水より先に屋上へ着ける`, () => {
    const r = bot(stage);
    assert.equal(r.status, 'clear', `${r.status} t=${r.t.toFixed(1)}`);
    assert.equal(r.got, stage.seeds.length);
    const flood = stage.water.delay + ((stage.floors - 1) * FH + 70) / stage.water.speed;
    assert.ok(flood / r.t > 2.2, '水が速すぎる');
    console.log(`  全回収 ${r.t.toFixed(0)}秒 / 水が屋上に届くまで ${flood.toFixed(0)}秒 (余裕 ${(flood / r.t).toFixed(2)}倍)`);
  });
}

test('でたらめに操作し続けても状態が壊れない', () => {
  let seed = 12345;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (const stage of STAGES) {
    for (let round = 0; round < 12; round++) {
      const s = C.create(stage);
      let inp = {};
      for (let i = 0; i < 60 * 90 && s.status === 'play'; i++) {
        if (i % 9 === 0) inp = { left: rnd() < 0.35, right: rnd() < 0.4, up: rnd() < 0.35, down: rnd() < 0.2, jump: rnd() < 0.3, fire: rnd() < 0.3 };
        if (s.player.hp < 3) s.player.hp = 3;
        C.step(s, inp, DT);
        const p = s.player;
        assert.ok(Number.isFinite(p.x) && Number.isFinite(p.feet), 'NaN');
        assert.ok(p.x >= 10 && p.x <= C.W - 10, `x=${p.x}`);
        assert.ok(p.feet <= 0.01, `床を抜けた feet=${p.feet}`);
        for (const w of stage.walls) assert.ok(!(Math.round(-p.feet / FH) === w.f && p.ground && !p.on && Math.abs(p.x - w.x) < 5), '壁の中');
        for (const c of s.cars) assert.ok(c.y <= floorY(c.lo) + 0.01 && c.y >= floorY(c.hi) - 0.01, 'カゴが範囲外');
        for (const e of s.foes) assert.ok(e.feet <= 0.01 && e.x >= 0 && e.x <= C.W, '敵が塔の外');
      }
    }
  }
});
