// トリカゴホテル — 画面の進行・入力・カメラ・演出
(function (root) {
  'use strict';
  const { STAGES, core, draw, audio } = root.TK;
  const { FH, floorY, W } = core;
  const $ = id => document.getElementById(id);
  const canvas = $('view'), ctx = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DT = 1 / 60;

  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem('torikago.' + k)); return v ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('torikago.' + k, JSON.stringify(v)); } catch { /* 保存できない環境では覚えないだけ */ } },
  };

  let vw = 0, vh = 0, dpr = 1;
  let mode = 'title';           // title / play / pause / after(やられた・脱出の演出) / menu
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
  // tapped: 1 コマより短い入力も取りこぼさないよう、押した事実を次の 1 歩まで覚えておく
  const keys = new Set(), touch = new Set(), tapped = new Set();
  const input = () => {
    const o = {};
    for (const c of keys) o[KEYS[c]] = true;
    for (const a of touch) o[a] = true;
    for (const a of tapped) o[a] = true;
    tapped.clear();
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
      if (!e.repeat) { keys.add(e.code); tapped.add(KEYS[e.code]); }
    }
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); touch.clear(); tapped.clear(); if (mode === 'play') pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); });

  // タッチ: 指をすべらせても隣のボタンに移れるよう、毎回どの指がどこにあるかを見る
  const pads = $('pads'), fingers = new Map();
  const track = e => {
    e.preventDefault();
    if (e.type === 'pointerup' || e.type === 'pointercancel') fingers.delete(e.pointerId);
    else if (e.type === 'pointerdown' || fingers.has(e.pointerId)) {
      const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-act]');
      if (b && fingers.get(e.pointerId) !== b.dataset.act) tapped.add(b.dataset.act);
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
    // 題字の横に見せる一場面
    Object.assign(s.player, { x: 262, feet: floorY(2), fireT: 0.1 });
    Object.assign(s.foes[0], { x: 412, aim: 1, dir: -1 });
    s.foes.push(Object.assign(core.agent(s, 'owl', 420, floorY(4), -1), { walk: 9 }));
    s.shots.push({ x: 318, y: floorY(2) - 26, vx: 1, life: 1, mine: true }, { x: 366, y: floorY(2) - 28, vx: -1, life: 1, mine: false });
    s.doors.find(d => d.f === 1 && d.x === 90).open = 1;
    parts = [];
    audio.music(false);
    $('stages').replaceChildren(...STAGES.map((st, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = st.name;
      b.disabled = i >= open;
      if (b.disabled) b.title = '前の館から脱出すると選べます';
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
    s = core.create(STAGES[stageNo], { score: total, seed: 1 + Math.floor(Math.random() * 1e9) });
    parts = [];
    keys.clear();
    tapped.clear();
    mode = 'play';
    after = acc = 0;
    follow(1);
    show(null);
    banner(`"${STAGES[stageNo].name}"`, `黄色いドアから楽譜を${s.need}つ取り返せ`);
    audio.layers([]);
    audio.hot(0);
    audio.music(true);
  }

  function pause() { mode = 'pause'; keys.clear(); audio.music(false); show('paused'); }
  function resume() { mode = 'play'; last = 0; show(null); audio.music(true); }

  const WHY = {
    high: ['高い弾に当たった', '立って構えたら高い弾。しゃがめば頭の上を抜ける。'],
    low: ['低い弾に当たった', '膝をついたら低い弾。跳んでかわす。'],
    touch: ['取り押さえられた', '近づかれる前に撃つか、ドアに隠れる。'],
    fall: ['縦穴に落ちた', '2階ぶん以上落ちると体力が減る。'],
    crush: ['カゴの下敷き', '縦穴の底で立ち止まらないこと。'],
  };

  function record() {
    if (s.score <= best) return false;
    best = s.score;
    store.set('best', best);
    return true;
  }

  function settle() {
    mode = 'menu';
    audio.music(false);
    if (s.status === 'clear') {
      total = s.score;
      const lastOne = stageNo === STAGES.length - 1, isBest = record();
      if (!lastOne && open < stageNo + 2) { open = stageNo + 2; store.set('open', open); }
      if (lastOne) {
        $('endScore').textContent = total.toLocaleString();
        $('endBest').textContent = isBest ? '最高得点を更新' : `最高得点 ${best.toLocaleString()}`;
        return show('ending');
      }
      $('clearName').textContent = `"${s.stage.name}"から脱出`;
      const rows = [
        ['夜明けまで', `${s.bonus.left}秒`, `+${s.bonus.time.toLocaleString()}`],
        ['残った体力', `${s.player.hp}つ`, `+${s.bonus.hp.toLocaleString()}`],
        ['倒した敵', `${s.bonus.kills}羽`, ''],
      ];
      $('clearRows').replaceChildren(...rows.map(r => {
        const tr = document.createElement('tr');
        r.forEach((v, i) => { const c = document.createElement(i ? 'td' : 'th'); c.textContent = v; tr.append(c); });
        return tr;
      }));
      $('clearScore').textContent = total.toLocaleString();
      return show('clear');
    }
    lives -= 1;
    const [head, tip] = WHY[s.why] || WHY.touch;
    if (lives > 0) {
      $('deadHead').textContent = head;
      $('deadTip').textContent = tip;
      $('deadLeft').textContent = `残り${lives}回`;
      return show('dead');
    }
    record();
    $('overHead').textContent = head;
    $('overScore').textContent = s.score.toLocaleString();
    show('over');
  }

  function toggleMute() {
    muted = !muted;
    store.set('muted', muted);
    audio.mute(muted);
    muteLabel();
  }
  function muteLabel() {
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
    bannerTimer = setTimeout(() => $('banner').classList.remove('on'), 2300);
  }

  function popup(x, y, text, color = '#ffffff', size = 13) {
    parts.push({ x, y, vx: 0, vy: -34, g: 0, life: 1.1, max: 1.1, text, color, size });
  }
  function burst(x, y, n, colors, { v = 110, size = 3, g = 320, feather = false, up = 0 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, q = v * (0.4 + Math.random() * 0.7), life = (feather ? 0.7 : 0.35) + Math.random() * 0.5;
      parts.push({
        x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - up, g, life, max: life, size: size * (0.6 + Math.random() * 0.7),
        color: colors[i % colors.length], feather, rot: a, spin: (Math.random() - 0.5) * 9,
      });
    }
  }

  const PART = { trumpet: 'トランペット', piano: 'ピアノ', bass: 'ベース', clarinet: 'クラリネット', drum: 'ドラム' };
  const FEATHERS = { crow: ['#0a0a0a', '#ffffff', '#85898c'], owl: ['#0a0a0a', '#ffffff', '#85898c'] };

  function react(e) {
    const { sfx } = audio;
    switch (e.k) {
      case 'fire': sfx('fire'); burst(e.x, e.y, 3, ['#ff4f12'], { v: 60, size: 1.6, g: 0 }); break;
      case 'shot': sfx('shot'); burst(e.x, e.y, 3, ['#85898c'], { v: 50, size: 1.6, g: 0 }); break;
      case 'hit': sfx('hit'); burst(e.x, e.y, 5, ['#ff4f12', '#ffffff'], { v: 90, g: 0 }); break;
      case 'spark': sfx('spark'); burst(e.x, e.y, 3, ['#85898c'], { v: 60, size: 1.6 }); break;
      case 'clash': sfx('clash'); burst(e.x, e.y, 9, ['#ff4f12', '#0a0a0a', '#ffffff'], { v: 130, g: 0 }); popup(e.x, e.y - 12, '相殺 +20', '#ffffff', 11); break;
      case 'aim': sfx('aim'); break;
      case 'jump': sfx('jump'); break;
      case 'land': sfx('land'); burst(e.x, e.y - 2, e.hard ? 8 : 3, ['#85898c'], { v: 50, g: 60, up: 20 }); break;
      case 'door': sfx('door', e.out); break;
      case 'ding': if (Math.abs(e.y - s.player.feet) < FH * 1.5) sfx('ding'); break;
      case 'call': sfx('call'); break;
      case 'save':
        sfx('save');
        audio.layers(s.saved);
        burst(e.x, e.y, 16, ['#ffe100', '#0a0a0a', '#ffffff'], { v: 150, up: 60 });
        popup(e.x, e.y - 26, `${PART[e.who]}の楽譜 +500`, '#ffe100');
        if (e.full) { sfx('full'); banner('"楽譜"がそろった', '最上階の"EXIT"から白鳥で脱出'); }
        break;
      case 'heal': sfx('heal'); popup(e.x, e.y - 20, '体力が1つ戻った', '#ffffff', 12); break;
      case 'need': sfx('need'); popup(e.x, e.y, `楽譜があと${s.need - s.saved.length}つ必要`, '#ffffff', 13); break;
      case 'kill': {
        sfx('kill', e.combo);
        burst(e.x, e.y, 15, FEATHERS[e.t], { v: 130, up: 50, g: 130, feather: true });
        const how = { shot: '', drop: '落下 ', crush: '下敷き ', door: '扉で一撃 ' }[e.how];
        popup(e.x, e.y - 24, `${how}${e.combo > 1 ? `${e.combo}連続 ` : ''}+${e.pts}`);
        break;
      }
      case 'dawn': sfx('dawn'); banner('"夜明け"', '敵が増える。急いで脱出'); break;
      case 'hurt': sfx('hurt'); shake = calm ? 0 : 0.26; burst(e.x, e.y, 9, ['#ff4f12', '#ffffff', '#0a0a0a'], { v: 120, up: 30, g: 150, feather: true }); break;
      case 'dead': sfx('dead'); burst(e.x, e.y, 24, ['#ff4f12', '#ff4f12', '#ffffff', '#0a0a0a'], { v: 180, up: 70, g: 150, feather: true, size: 3.6 }); break;
      case 'clear': sfx('clear'); break;
    }
  }

  // ---- カメラ ----

  const away = () => (s.status === 'clear' ? Math.max(0, after - 0.5) ** 2 * 62 : 0);

  function follow(rate) {
    const portrait = vh > vw;
    if (mode === 'title') {
      // 表題欄を除いた余白に、図面がちょうど収まる大きさで置く
      const top = floorY(s.stage.floors) - 150, panel = $('title').getBoundingClientRect();
      const room = portrait ? vw : vw - panel.width, tall = portrait ? vh - panel.height : vh;
      const k = portrait ? vw / (W + 90) : Math.min(room / (W + 100), tall / (56 - top));
      cam = { k, x: portrait ? -26 : -(room - (W + 30) * k) / 2 / k, y: 56 - vh / k };
      return;
    }
    const k = Math.min(vh / 440, vw / 440), w = vw / k, h = vh / k, p = s.player;
    const low = 40 + (touchy() ? (portrait ? 160 : 100) : 0), high = floorY(s.stage.floors) - (s.status === 'clear' ? 230 : 64) - (vw < 620 ? 78 : 52) / k;
    let x = w >= W + 100 ? (W - w) / 2 : Math.max(-58 / k - 14, Math.min(W + 50 - w, p.x - w / 2 + p.dir * 24));
    let y = Math.max(high, Math.min(low - h, p.feet - h * 0.56));
    if (s.status === 'clear') { x -= away() * 0.72; y = high; }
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
      if (q.feather) { q.vx *= 1 - 2 * dt; q.vy *= 1 - 2.5 * dt; q.rot += q.spin * dt; }
      q.x += q.vx * dt;
      q.y += q.vy * dt;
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
        if (s.status !== 'play') { $('banner').classList.remove('on'); mode = 'after'; after = acc = 0; keys.clear(); break; }
      }
      audio.hot(s.dawn ? 1 : Math.max(0, 1 - (s.stage.night - s.t) / 25));
    } else if (mode === 'after' || (mode === 'menu' && s.status === 'clear')) {
      after += dt;
      if (mode === 'after' && after > (s.status === 'clear' ? 3.4 : 1.3)) settle();
    }
    if (mode !== 'pause') tickParts(dt);
    follow(mode === 'title' ? 1 : 1 - Math.exp(-dt * (s.status === 'clear' ? 4 : 9)));

    shake = Math.max(0, shake - dt);
    const c = shake ? { ...cam, x: cam.x + (Math.random() - 0.5) * shake * 20, y: cam.y + (Math.random() - 0.5) * shake * 20 } : cam;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw.scene(ctx, vw, vh, s, c, t, {
      theme: mode === 'title' ? 0 : stageNo,
      dawn: mode === 'title' ? 0 : Math.max(0, Math.min(1, (s.t / s.stage.night - 0.55) / 0.5)),
      parts,
      hints: mode === 'play',
      away: Math.min(away(), 1400),
      hideHero: s.status === 'dead',
    });
    if (mode !== 'title') draw.hud(ctx, vw, vh, s, { lives });
  }

  // 動作確認用の覗き窓
  root.TK.debug = { get state() { return s; }, get mode() { return mode; }, begin };

  audio.mute(muted);
  muteLabel();
  toTitle();
  resize();
  requestAnimationFrame(frame);
})(globalThis);
