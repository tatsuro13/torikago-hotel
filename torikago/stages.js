// トリカゴホテル — 館の定義
// 階は下から 0,1,2…、x は 0〜720。shafts の lo/hi はカゴが行き来する最下階と最上階。
// doors: who=そのパートの楽譜がある部屋 / link=同じ印のドアへ抜ける / soup=夜食(羽が 1 枚戻る)
//        goal=屋上のゴンドラ乗り場への扉 / 何もなし=隠れられる部屋(敵もここから出てくる)
(function (root) {
  'use strict';

  const room = (f, ...xs) => xs.map(x => ({ f, x }));
  const who = (f, x, w) => ({ f, x, who: w });
  const link = (f, x, l) => ({ f, x, link: l });
  const soup = (f, x) => ({ f, x, soup: true });
  const goal = (f, x) => ({ f, x, goal: true });

  const STAGES = [
    {
      name: 'ロビー館',
      floors: 6,
      start: { x: 60 },
      night: 110,
      foes: { max: 2, every: 5, owl: 0, shot: 190 },
      shafts: [{ x: 200, lo: 0, hi: 3 }, { x: 500, lo: 2, hi: 5 }],
      walls: [{ f: 1, x: 350 }],
      doors: [
        ...room(0, 330, 470), link(0, 640, 'moon'),
        ...room(1, 90), who(1, 440, 'trumpet'), link(1, 640, 'moon'),
        ...room(2, 90, 350, 640),
        who(3, 70, 'piano'), ...room(3, 340, 640),
        ...room(4, 120, 330, 620),
        goal(5, 120), ...room(5, 330, 640),
      ],
      agents: [{ f: 2, x: 400, d: -1 }],
      signs: [
        { f: 0, x: 90, text: 'ドアの前で↑ 中へ' },
        { f: 0, x: 555, text: '月の印どうしはつながる' },
        { f: 2, x: 270, text: '部屋に隠れてやり過ごせ' },
      ],
    },
    {
      name: '客室館',
      floors: 8,
      start: { x: 330 },
      night: 130,
      foes: { max: 3, every: 4.5, owl: 0.1, shot: 205 },
      shafts: [{ x: 120, lo: 0, hi: 4 }, { x: 400, lo: 1, hi: 5 }, { x: 620, lo: 3, hi: 7 }],
      walls: [{ f: 2, x: 260 }, { f: 4, x: 510 }, { f: 6, x: 330 }],
      doors: [
        ...room(0, 240, 500), link(0, 640, 'moon'),
        ...room(1, 230, 520), who(1, 650, 'clarinet'),
        ...room(2, 190, 500, 650),
        ...room(3, 50), link(3, 250, 'moon'), soup(3, 500),
        ...room(4, 230, 320), who(4, 685, 'piano'),
        ...room(5, 60, 510), link(5, 250, 'star'),
        link(6, 90, 'star'), who(6, 220, 'drum'), ...room(6, 450, 540),
        goal(7, 120), ...room(7, 330, 500),
      ],
      agents: [{ f: 1, x: 560, d: -1 }, { f: 3, x: 440, d: 1 }],
      signs: [{ f: 0, x: 415, text: '膝をついたら低い弾。跳べ' }],
    },
    {
      name: '時計館',
      floors: 9,
      start: { x: 360 },
      night: 140,
      foes: { max: 3, every: 3.8, owl: 0.25, shot: 220 },
      shafts: [{ x: 250, lo: 0, hi: 4 }, { x: 470, lo: 0, hi: 4 }, { x: 360, lo: 4, hi: 8 }],
      pairs: [[0, 1]],
      walls: [{ f: 1, x: 360 }, { f: 2, x: 360 }, { f: 3, x: 360 }, { f: 6, x: 210 }, { f: 7, x: 530 }],
      doors: [
        ...room(0, 100, 620),
        ...room(1, 80, 170, 560, 650),
        who(2, 60, 'clarinet'), ...room(2, 160, 580),
        ...room(3, 120, 560), who(3, 660, 'trumpet'),
        soup(4, 60), ...room(4, 160, 580, 670),
        link(5, 80, 'star'), ...room(5, 190, 560, 660),
        who(6, 60, 'drum'), link(6, 150, 'star'), ...room(6, 280, 480), link(6, 640, 'moon'),
        ...room(7, 100, 240, 460), link(7, 590, 'moon'), who(7, 670, 'piano'),
        goal(8, 120), ...room(8, 250, 500, 640),
      ],
      agents: [{ f: 1, x: 120, d: 1 }, { f: 2, x: 620, d: -1 }, { f: 5, x: 500, d: -1 }],
      signs: [{ f: 0, x: 360, text: '二つのカゴはつるべ仕掛け' }],
    },
    {
      name: '大ホール館',
      floors: 12,
      start: { x: 360 },
      night: 170,
      foes: { max: 5, every: 3, owl: 0.35, shot: 230 },
      shafts: [
        { x: 100, lo: 0, hi: 5 }, { x: 620, lo: 0, hi: 4 }, { x: 360, lo: 3, hi: 8 },
        { x: 180, lo: 7, hi: 11 }, { x: 540, lo: 7, hi: 11 },
      ],
      pairs: [[3, 4]],
      walls: [
        { f: 1, x: 360 }, { f: 4, x: 500 }, { f: 5, x: 240 },
        { f: 6, x: 500 }, { f: 9, x: 360 }, { f: 10, x: 320 },
      ],
      doors: [
        link(0, 240, 'moon'), ...room(0, 500),
        ...room(1, 200, 290, 450),
        ...room(2, 200), who(2, 360, 'bass'), ...room(2, 500),
        soup(3, 230), ...room(3, 480),
        ...room(4, 200, 430, 560), who(4, 685, 'clarinet'),
        link(5, 170, 'moon'), ...room(5, 430, 550), link(5, 660, 'star'),
        ...room(6, 80, 200, 290), who(6, 570, 'drum'), link(6, 660, 'star'),
        ...room(7, 60, 270, 450, 660),
        ...room(8, 60), soup(8, 270), ...room(8, 450, 650),
        who(9, 60, 'trumpet'), ...room(9, 280, 440, 640),
        ...room(10, 60), who(10, 420, 'piano'), ...room(10, 650),
        ...room(11, 60, 260), goal(11, 360), ...room(11, 460, 660),
      ],
      agents: [{ f: 1, x: 500, d: 1 }, { f: 2, x: 260, d: 1 }, { f: 4, x: 260, d: 1 }, { f: 7, x: 440, d: 1 }],
      signs: [{ f: 0, x: 360, text: '五つの楽譜を取り返せ' }],
    },
  ];

  root.TK = root.TK || {};
  root.TK.STAGES = STAGES;
  if (typeof module !== 'undefined') module.exports = STAGES;
})(typeof globalThis !== 'undefined' ? globalThis : this);
