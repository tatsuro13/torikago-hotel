// ミズカサ — 画面の進行・入力・カメラ・演出
(function (root) {
  'use strict';
  const { STAGES, core, draw, audio } = root.MZ;
  const { FH, floorY, W } = core;
  const $ = id => document.getElementById(id);
  const canvas = $('view'), ctx = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DT = 1 / 60;

  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem('mizukasa.' + k)); return v ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('mizukasa.' + k, JSON.stringify(v)); } catch { /* 保存できない環境では覚えないだけ */ } },
  };

  let vw = 0, vh = 0, dpr = 1;
  let mode = 'title';           // title / play / pause / after(死亡・脱出の演出) / menu
  let stageNo = 0, lives = 3, total = 0;
  let s = core.create(STAGES[0]);
  let cam = { x: 0, y: 0, k: 1 }, t = 0, acc = 0, last = 0, after = 0, shake = 0;
  let parts = [];
  let open = store.get('open', 1), best = store.get('best', 0), muted = store.get('muted', false);

  // ---- 入力 ----

  const KEYS = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    KeyX: 'jump', Space: 'jump', KeyK: 'jump', KeyZ: 'fire', KeyJ: 'fire',
  };
  const keys = new Set(), touch = new Set();
  const input = () => {
    const o = {};
    for (const c of keys) o[KEYS[c]] = true;
    for (const a of touch) o[a] = true;
    if (o.left && o.right) o.left = o.right = false;
    return o;
  };

  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === 'KeyM' && !e.repeat) return toggleMute();
    if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) {
      if (mode === 'play') pause();
      else if (mode === 'pause') resume();
      return;
    }
    if (mode === 'play' && KEYS[e.code]) {
      e.preventDefault();
      if (!e.repeat) keys.add(e.code);
    }
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); touch.clear(); if (mode === 'play') pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); });

  // タッチ: 指をすべらせても隣のボタンに移れるよう、毎回どの指がどこにあるかを見る
  const pads = $('pads');
  const fingers = new Map();
  const track = e => {
    e.preventDefault();
    if (e.type === 'pointerup' || e.type === 'pointercancel') fingers.delete(e.pointerId);
    else if (e.type === 'pointerdown' || fingers.has(e.pointerId)) {
      const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-act]');
      fingers.set(e.pointerId, b ? b.dataset.act : null);
    }
    touch.clear();
    for (const a of fingers.values()) if (a) touch.add(a);
    for (const b of pads.querySelectorAll('[data-act]')) b.classList.toggle('on', touch.has(b.dataset.act));
  };
  for (const n of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) pads.addEventListener(n, track);
  pads.addEventListener('contextmenu', e => e.preventDefault());

  // ---- 進行 ----

  function show(id) {
    for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== id;
    document.body.dataset.mode = mode;
    const b = id && $(id).querySelector('button.go');
    if (b) b.focus({ preventScroll: true });
  }

  function toTitle() {
    mode = 'title';
    s = core.create(STAGES[0]);
    Object.assign(s.player, { x: 268, feet: floorY(3) });
    s.foes[1].dir = -1;
    s.waterY = -34;
    parts = [];
    audio.music(false);
    const list = $('stages');
    list.replaceChildren(...STAGES.map((st, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = st.name;
      b.disabled = i >= open;
      if (b.disabled) b.title = '前の棟から脱出すると選べます';
      b.addEventListener('click', () => begin(i));
      return b;
    }));
    $('best').textContent = best ? `最高得点 ${best.toLocaleString()}` : '';
    show('title');
  }

  function begin(i) {
    audio.init();
    stageNo = i;
    lives = 3;
    total = 0;
    enter();
  }

  function enter() {
    s = core.create(STAGES[stageNo], { score: total });
    parts = [];
    keys.clear();
    mode = 'play';
    after = 0;
    acc = 0;
    follow(1);
    popup(W / 2, 0, '');
    show(null);
    banner(`${STAGES[stageNo].name}`, `苗を${s.stage.need}つ集めて屋上の気球へ`);
    audio.tension(0);
    audio.music(true);
  }

  function pause() { mode = 'pause'; keys.clear(); audio.music(false); show('paused'); }
  function resume() { mode = 'play'; last = 0; show(null); audio.music(true); }

  const WHY = {
    short: ['苗が水に沈んだ', '下の階の苗は早めに。水は待ってくれない。'],
    water: ['水にのまれた', '左端の見取り図で水の高さを見ておこう。'],
    fall: ['落ちて割れた', '2階ぶん以上落ちるとひびが入る。'],
    crush: ['カゴの下敷き', '縦穴の底で立ち止まらないこと。'],
    thorn: ['トゲに割られた', '高いトゲはしゃがむ、低いトゲは跳ぶ。'],
    bug: ['サビ虫にぶつかった', '風で吹けば気絶する。縦穴の近くなら落とせる。'],
    bird: ['ハサミ鳥に切られた', '頭の高さを飛ぶ。しゃがめば当たらない。'],
    plant: ['トゲ撒き草にぶつかった', '気絶しているあいだは通り抜けられる。'],
  };

  function record() {
    if (s.score > best) { best = s.score; store.set('best', best); return true; }
    return false;
  }

  function settle() {
    mode = 'menu';
    audio.music(false);
    if (s.status === 'clear') {
      total = s.score;
      const lastOne = stageNo === STAGES.length - 1;
      if (!lastOne && open < stageNo + 2) { open = stageNo + 2; store.set('open', open); }
      const isBest = record();
      if (lastOne) {
        $('endScore').textContent = total.toLocaleString();
        $('endBest').textContent = isBest ? '最高得点を更新' : `最高得点 ${best.toLocaleString()}`;
        show('ending');
      } else {
        $('clearName').textContent = `${s.stage.name}から脱出`;
        const rows = [
          ['水までの余裕', `${s.bonus.margin}階`, s.bonus.dry],
          ['余分に助けた苗', `${s.got - s.stage.need}つ`, s.bonus.extra],
          ['残った鉢', `${s.player.hp}つ`, s.bonus.hp],
        ];
        $('clearRows').replaceChildren(...rows.map(r => {
          const tr = document.createElement('tr');
          r.forEach((v, i) => {
            const td = document.createElement(i ? 'td' : 'th');
            td.textContent = i === 2 ? `+${v.toLocaleString()}` : v;
            tr.append(td);
          });
          return tr;
        }));
        $('clearScore').textContent = total.toLocaleString();
        show('clear');
      }
      return;
    }
    lives -= 1;
    const [head, tip] = WHY[s.why] || WHY.bug;
    if (lives > 0) {
      $('deadHead').textContent = head;
      $('deadTip').textContent = tip;
      $('deadLeft').textContent = `残り${lives}体`;
      show('dead');
    } else {
      record();
      $('overHead').textContent = head;
      $('overScore').textContent = s.score.toLocaleString();
      show('over');
    }
  }

  function toggleMute() {
    muted = !muted;
    store.set('muted', muted);
    audio.mute(muted);
    label();
  }
  function label() {
    $('mute').setAttribute('aria-pressed', String(muted));
    $('mute').setAttribute('aria-label', muted ? '音を出す' : '音を消す');
  }

  $('start').addEventListener('click', () => begin(Math.min(open, STAGES.length) - 1));
  $('resume').addEventListener('click', resume);
  $('retry').addEventListener('click', enter);
  $('next').addEventListener('click', () => { stageNo += 1; enter(); });
  $('again').addEventListener('click', () => begin(stageNo));
  $('pauseBtn').addEventListener('click', () => (mode === 'play' ? pause() : mode === 'pause' && resume()));
  $('mute').addEventListener('click', () => { audio.init(); toggleMute(); $('mute').blur(); });
  for (const b of document.querySelectorAll('.home')) b.addEventListener('click', toTitle);

  // ---- 演出 ----

  let bannerTimer = 0;
  function banner(head, sub) {
    $('bannerHead').textContent = head;
    $('bannerSub').textContent = sub;
    $('banner').classList.add('on');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => $('banner').classList.remove('on'), 2600);
  }

  function popup(x, y, text, color = '#fff2a8', size = 15) {
    if (text) parts.push({ x, y, vx: 0, vy: -34, g: 0, life: 1.1, max: 1.1, text, color, size });
  }
  function burst(x, y, n, colors, { v = 110, size = 3.4, g = 320, leafy = false, up = 0 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, q = v * (0.4 + Math.random() * 0.7), life = 0.4 + Math.random() * 0.5;
      parts.push({
        x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - up, g, life, max: life, size: size * (0.6 + Math.random() * 0.7),
        color: colors[i % colors.length], leaf: leafy, rot: a, spin: (Math.random() - 0.5) * 9,
      });
    }
  }

  const FOE_COL = { bug: ['#b23a4e', '#eb8b5b', '#5d2140'], bird: ['#4a55a8', '#f4f7fa', '#e2458b'], plant: ['#dd3f86', '#3fa65a', '#4b3f91'] };
  const LEAVES = ['#3fa65a', '#86d169', '#fff2a8'];

  function react(e) {
    const { sfx } = audio;
    switch (e.k) {
      case 'puff': sfx('puff'); burst(e.x, e.y, 3, ['#ffffff'], { v: 40, size: 2.4, g: 0 }); break;
      case 'hit': sfx('hit'); burst(e.x, e.y, 6, ['#ffffff', '#fff2a8'], { v: 90, g: 0 }); break;
      case 'thud': sfx('thud'); burst(e.x, e.y, 8, ['#f0b64c', '#ffffff'], { v: 120 }); break;
      case 'jump': sfx('jump'); break;
      case 'land': sfx('land'); burst(e.x, e.y - 2, e.hard ? 9 : 3, ['#e9dcc8'], { v: 55, g: 60, up: 20 }); break;
      case 'ding': if (Math.abs(e.y - s.player.feet) < FH * 1.5) sfx('ding'); break;
      case 'call': sfx('call'); break;
      case 'seed':
        sfx('seed');
        burst(e.x, e.y, 14, LEAVES, { leafy: true, v: 130, up: 60 });
        popup(e.x, e.y - 24, `+${e.pts}`);
        if (e.full) { sfx('full'); banner('苗がそろった', '屋上の気球へ急げ'); }
        break;
      case 'heal': sfx('heal'); burst(e.x, e.y, 10, LEAVES, { leafy: true }); popup(e.x, e.y - 24, 'ひびが直った', '#d9f7c9', 13); break;
      case 'lost': sfx('lost'); popup(e.x, e.y - 10, '苗が沈んだ', '#bfe8f7', 13); break;
      case 'kill': {
        if (e.how === 'water') { burst(e.x, e.y, 8, ['#d9f7f4', '#78d6e4'], { up: 60 }); break; }
        sfx('kill', e.combo);
        burst(e.x, e.y, 16, FOE_COL[e.t], { v: 150, up: 40 });
        const how = { drop: '落下', crush: '下敷き', thorn: '打ち返し' }[e.how];
        popup(e.x, e.y - 22, e.combo > 1 ? `${how} ${e.combo}連続 +${e.pts}` : `${how} +${e.pts}`);
        break;
      }
      case 'reflect': sfx('reflect'); burst(e.x, e.y, 7, ['#fff2a8'], { v: 130, g: 0 }); break;
      case 'aim': sfx('aim'); break;
      case 'shot': sfx('shot'); break;
      case 'hurt': sfx('hurt'); shake = calm ? 0 : 0.28; burst(e.x, e.y, 10, ['#dd5f36', '#b5431f', '#7a4a34'], { v: 130 }); break;
      case 'dead':
        sfx('dead');
        if (e.why !== 'short') burst(e.x, e.y, 26, ['#dd5f36', '#ee7a4c', '#b5431f', '#3fa65a'], { v: 190, up: 60, size: 4.6 });
        break;
      case 'need': sfx('need'); popup(e.x, e.y, `苗があと${s.stage.need - s.got}つ必要`, '#ffffff', 14); break;
      case 'alarm': sfx('alarm'); banner('水が上がってきた', '低い階から沈んでいく'); break;
      case 'clear': sfx('clear'); burst(e.x, e.y - 40, 26, LEAVES, { leafy: true, v: 190, up: 90 }); break;
    }
  }

  // ---- カメラ ----

  function follow(rate) {
    const portrait = vh > vw;
    if (mode === 'title') {
      // 題字の横(縦長なら下)に塔を置く
      const top = floorY(s.N - 1) - 190;
      const k = portrait ? vw / (W + 60) : Math.min((vw * 0.54) / (W + 40), vh / (70 - top));
      const left = portrait ? (vw - W * k) / 2 : vw - (W + 40) * k;
      cam = { k, x: -left / k, y: portrait ? top - (vh * 0.52) / k : 70 - vh / k };
      return;
    }
    const k = Math.min(vh / 440, vw / 440), w = vw / k, h = vh / k, p = s.player;
    const lift = s.status === 'clear' ? after * 46 : 0;
    const x = w >= W + 60 ? (W - w) / 2 : Math.max(portrait ? -44 / k - 14 : -30, Math.min(W + 30 - w, p.x - w / 2 + p.dir * 24));
    const low = 74 + (touchy() ? (portrait ? 130 : 84) : 0);
    const y = Math.max(floorY(s.N - 1) - 250 - lift, Math.min(low - h, p.feet - h * 0.56 - lift));
    cam.k = k;
    cam.x += (x - cam.x) * rate;
    cam.y += (y - cam.y) * rate;
  }
  const touchy = () => getComputedStyle(pads).display !== 'none';

  function resize() {
    vw = innerWidth;
    vh = innerHeight;
    dpr = Math.min(2.5, devicePixelRatio || 1);
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    follow(1);
  }
  addEventListener('resize', resize);

  // ---- 毎コマ ----

  function tickParts(dt) {
    for (const q of parts) {
      q.life -= dt;
      q.vy += q.g * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      if (q.leaf) q.rot += q.spin * dt;
    }
    parts = parts.filter(q => q.life > 0);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = last ? Math.min(0.1, (now - last) / 1000) : DT;
    last = now;
    if (mode !== 'pause') t += dt;

    if (mode === 'play') {
      for (acc += dt; acc >= DT; acc -= DT) {
        core.step(s, input(), DT);
        for (const e of s.ev.splice(0)) react(e);
        if (s.status !== 'play') { $('banner').classList.remove('on'); mode = 'after'; after = 0; acc = 0; keys.clear(); break; }
      }
      const gap = (s.waterY - s.player.feet) / FH;
      audio.tension(s.waterOn ? Math.max(0, Math.min(1, 1.4 - gap * 0.4)) : 0);
    } else if (mode === 'after') {
      after += dt;
      if (after > (s.status === 'clear' ? 2.4 : 1.3)) settle();
    }
    if (mode !== 'pause') tickParts(dt);
    follow(mode === 'title' ? 1 : 1 - Math.exp(-dt * 9));

    shake = Math.max(0, shake - dt);
    const c = shake ? { ...cam, x: cam.x + (Math.random() - 0.5) * shake * 22, y: cam.y + (Math.random() - 0.5) * shake * 22 } : cam;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw.scene(ctx, vw, vh, s, c, t, {
      theme: mode === 'title' ? 0 : stageNo,
      parts,
      hints: mode === 'play',
      lift: s.status === 'clear' ? after * after * 34 : 0,
      hideHero: s.status === 'dead',
    });
    if (mode !== 'title') draw.hud(ctx, vw, vh, s, { lives, t });
  }

  // 動作確認用の覗き窓
  root.MZ.debug = { get state() { return s; }, get mode() { return mode; }, begin, step: (inp, n = 1) => { for (let i = 0; i < n; i++) core.step(s, inp, DT); } };

  resize();
  audio.mute(muted);
  label();
  toTitle();
  resize();
  requestAnimationFrame(frame);
})(globalThis);
