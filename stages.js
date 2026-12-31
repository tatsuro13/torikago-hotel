// ミズカサ — ステージ定義
// 階は下から 0,1,2…。いちばん上の階が屋上で、気球(exit)がある。
// x は 0〜720。shafts の lo/hi は昇降機が行き来する最下階と最上階。
// pairs でつないだ 2 基は「つるべ」になり、片方が上がるともう片方が下がる。
(function (root) {
  'use strict';

  const STAGES = [
    {
      name: '朝顔の棟',
      floors: 7,
      start: { x: 60 },
      exit: { x: 150 },
      need: 2,
      water: { delay: 25, speed: 7 },
      shafts: [
        { x: 210, lo: 0, hi: 3 },
        { x: 520, lo: 2, hi: 6 },
      ],
      walls: [{ f: 1, x: 360 }, { f: 4, x: 360 }],
      vines: [{ x: 600, f: 0 }, { x: 90, f: 3 }],
      seeds: [{ f: 1, x: 675 }, { f: 3, x: 665 }, { f: 4, x: 230 }],
      soil: [],
      enemies: [
        { t: 'bug', f: 2, x: 390, d: -1 },
        { t: 'bug', f: 3, x: 370, d: 1 },
        { t: 'bug', f: 5, x: 300, d: 1 },
      ],
      signs: [
        { f: 0, x: 92, text: '縦穴の横で↑ カゴを呼ぶ' },
        { f: 0, x: 330, text: '乗ったら↑↓で動かす' },
        { f: 0, x: 668, text: 'ツタは↑で登る' },
        { f: 2, x: 330, text: '風で縦穴へ落とせ' },
        { f: 5, x: 610, text: '苗を持って屋上へ' },
      ],
    },
    {
      name: '羊歯の棟',
      floors: 9,
      start: { x: 330 },
      exit: { x: 180 },
      need: 3,
      water: { delay: 22, speed: 7 },
      shafts: [
        { x: 130, lo: 0, hi: 4 },
        { x: 380, lo: 2, hi: 6 },
        { x: 610, lo: 4, hi: 8 },
      ],
      walls: [{ f: 1, x: 300 }, { f: 3, x: 500 }, { f: 5, x: 240 }],
      vines: [{ x: 540, f: 0 }, { x: 660, f: 2 }, { x: 80, f: 4 }],
      seeds: [{ f: 1, x: 685 }, { f: 3, x: 550 }, { f: 5, x: 190 }, { f: 7, x: 60 }],
      soil: [{ f: 4, x: 300 }],
      enemies: [
        { t: 'bug', f: 1, x: 420, d: 1 },
        { t: 'bird', f: 2, x: 250, d: 1 },
        { t: 'bug', f: 2, x: 540, d: -1 },
        { t: 'plant', f: 3, x: 270, d: -1 },
        { t: 'bug', f: 4, x: 480, d: 1 },
        { t: 'bird', f: 5, x: 440, d: -1 },
        { t: 'plant', f: 6, x: 90, d: 1 },
        { t: 'bug', f: 6, x: 520, d: -1 },
        { t: 'bird', f: 7, x: 320, d: 1 },
      ],
      signs: [
        { f: 2, x: 210, text: 'ハサミ鳥はしゃがんでかわす' },
        { f: 3, x: 200, text: 'トゲは風で打ち返せる' },
      ],
    },
    {
      name: 'つるべの棟',
      floors: 10,
      start: { x: 360 },
      exit: { x: 570 },
      need: 4,
      water: { delay: 20, speed: 8.5 },
      shafts: [
        { x: 230, lo: 0, hi: 5 },
        { x: 490, lo: 0, hi: 5 },
        { x: 360, lo: 5, hi: 9 },
      ],
      pairs: [[0, 1]],
      walls: [
        { f: 1, x: 360 }, { f: 2, x: 360 }, { f: 3, x: 360 },
        { f: 7, x: 200 }, { f: 8, x: 560 },
      ],
      vines: [{ x: 100, f: 6 }, { x: 640, f: 7 }],
      seeds: [{ f: 2, x: 60 }, { f: 3, x: 670 }, { f: 6, x: 670 }, { f: 7, x: 40 }, { f: 8, x: 695 }],
      soil: [{ f: 4, x: 360 }, { f: 7, x: 300 }],
      enemies: [
        { t: 'bug', f: 1, x: 120, d: 1 },
        { t: 'bird', f: 1, x: 600, d: -1 },
        { t: 'plant', f: 2, x: 130, d: 1 },
        { t: 'bug', f: 3, x: 580, d: 1 },
        { t: 'bug', f: 4, x: 90, d: 1 },
        { t: 'bird', f: 4, x: 620, d: -1 },
        { t: 'plant', f: 5, x: 640, d: -1 },
        { t: 'bug', f: 5, x: 110, d: 1 },
        { t: 'bird', f: 6, x: 180, d: 1 },
        { t: 'bug', f: 6, x: 520, d: 1 },
        { t: 'plant', f: 7, x: 580, d: -1 },
        { t: 'bug', f: 8, x: 140, d: 1 },
        { t: 'bird', f: 8, x: 460, d: -1 },
      ],
      signs: [{ f: 0, x: 360, text: '二つのカゴはつるべ仕掛け' }],
    },
    {
      name: '月下美人の棟',
      floors: 13,
      start: { x: 360 },
      exit: { x: 200 },
      need: 5,
      water: { delay: 18, speed: 9.5 },
      shafts: [
        { x: 110, lo: 0, hi: 5 },
        { x: 610, lo: 1, hi: 6 },
        { x: 280, lo: 5, hi: 10 },
        { x: 440, lo: 5, hi: 10 },
        { x: 650, lo: 8, hi: 12 },
      ],
      pairs: [[2, 3]],
      walls: [
        { f: 2, x: 360 }, { f: 4, x: 500 },
        { f: 7, x: 360 }, { f: 9, x: 545 }, { f: 11, x: 300 },
      ],
      vines: [{ x: 420, f: 1 }, { x: 160, f: 10 }],
      seeds: [
        { f: 1, x: 360 }, { f: 2, x: 320 }, { f: 4, x: 690 },
        { f: 7, x: 60 }, { f: 9, x: 690 }, { f: 11, x: 50 },
      ],
      soil: [{ f: 3, x: 360 }, { f: 8, x: 70 }],
      enemies: [
        { t: 'bug', f: 1, x: 220, d: 1, v: 60 },
        { t: 'plant', f: 2, x: 500, d: 1 },
        { t: 'bird', f: 2, x: 240, d: 1 },
        { t: 'bug', f: 3, x: 260, d: 1 },
        { t: 'bird', f: 3, x: 500, d: -1 },
        { t: 'bug', f: 4, x: 400, d: -1, v: 60 },
        { t: 'plant', f: 5, x: 690, d: -1 },
        { t: 'bird', f: 5, x: 360, d: 1 },
        { t: 'bug', f: 6, x: 520, d: -1 },
        { t: 'bug', f: 6, x: 140, d: 1, v: 60 },
        { t: 'plant', f: 7, x: 140, d: 1 },
        { t: 'bird', f: 7, x: 620, d: -1 },
        { t: 'bug', f: 8, x: 540, d: 1, v: 60 },
        { t: 'bird', f: 8, x: 180, d: 1 },
        { t: 'plant', f: 9, x: 90, d: 1 },
        { t: 'bug', f: 10, x: 560, d: -1, v: 60 },
        { t: 'bird', f: 10, x: 90, d: 1 },
        { t: 'plant', f: 11, x: 380, d: 1 },
        { t: 'bug', f: 11, x: 230, d: -1 },
      ],
      signs: [{ f: 0, x: 360, text: '最後の棟。落ち着いて、上へ' }],
    },
  ];

  root.MZ = root.MZ || {};
  root.MZ.STAGES = STAGES;
  if (typeof module !== 'undefined') module.exports = STAGES;
})(typeof globalThis !== 'undefined' ? globalThis : this);
