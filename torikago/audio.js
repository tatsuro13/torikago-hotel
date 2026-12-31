// トリカゴホテル — 音。効果音も曲もその場で合成する(音声ファイルなし)。
// 曲は自作の 8 小節スウィング。取り返した楽譜のパートだけが鳴る。
(function (root) {
  'use strict';
  let ctx = null, master = null, band = null, noiseBuf = null;
  let muted = false, playing = false, timer = 0, nextT = 0, pos = 0, hot = 0;
  let layers = new Set();

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(ctx.destination);
    band = ctx.createGain();
    band.gain.value = 0.42;
    band.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  function tone(f0, f1, dur, { type = 'triangle', vol = 0.2, at = 0, bus = master, attack = 0.005, lp = 0 } = {}) {
    if (!ctx) return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let out = o;
    if (lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(lp * 0.5, t);
      f.frequency.exponentialRampToValueAtTime(lp, t + Math.min(0.06, dur / 2));
      out = o.connect(f);
    }
    out.connect(g).connect(bus);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  function noise(dur, freq, { vol = 0.2, q = 1, to = freq, at = 0, type = 'bandpass', bus = master } = {}) {
    if (!ctx) return;
    const t = ctx.currentTime + at, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = noiseBuf;
    n.loop = true;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f).connect(g).connect(bus);
    n.start(t, Math.random() * 0.5);
    n.stop(t + dur + 0.02);
  }

  const run = (list, dur, gap, o = {}) => list.forEach((f, i) => tone(f, f, dur, { ...o, at: (o.at || 0) + i * gap }));

  const SFX = {
    fire: () => { noise(0.06, 1500, { vol: 0.4, to: 500, q: 0.7 }); tone(520, 190, 0.09, { type: 'square', vol: 0.12 }); },
    shot: () => { noise(0.07, 900, { vol: 0.3, to: 300, q: 0.7 }); tone(300, 110, 0.12, { type: 'square', vol: 0.12 }); },
    hit: () => tone(260, 120, 0.09, { vol: 0.28 }),
    spark: () => noise(0.03, 3200, { vol: 0.08 }),
    clash: () => { tone(1900, 1300, 0.1, { type: 'square', vol: 0.08 }); noise(0.05, 5200, { vol: 0.2 }); },
    aim: () => tone(210, 260, 0.07, { type: 'square', vol: 0.035 }),
    jump: () => tone(280, 540, 0.11, { type: 'sine', vol: 0.16 }),
    land: () => noise(0.05, 280, { vol: 0.12 }),
    door: out => { tone(out ? 190 : 150, out ? 130 : 210, 0.09, { type: 'sine', vol: 0.22 }); noise(0.06, 520, { vol: 0.2, at: 0.05 }); },
    ding: () => { tone(1175, 1175, 0.5, { type: 'sine', vol: 0.12 }); tone(1568, 1568, 0.5, { type: 'sine', vol: 0.08, at: 0.1 }); },
    call: () => tone(760, 760, 0.05, { type: 'square', vol: 0.05 }),
    kill: n => { const k = 1 + (n || 1) * 0.12; tone(520 * k, 260 * k, 0.12, { vol: 0.2 }); tone(700 * k, 1050 * k, 0.16, { vol: 0.13, at: 0.07 }); },
    save: () => run([523, 622, 784, 1047], 0.26, 0.07, { vol: 0.18 }),
    full: () => run([784, 932, 1175, 1568], 0.4, 0.09, { vol: 0.16, at: 0.35 }),
    heal: () => run([392, 494, 587], 0.24, 0.08, { type: 'sine', vol: 0.18 }),
    need: () => run([220, 185], 0.14, 0.13, { type: 'square', vol: 0.06 }),
    dawn: () => run([294, 294, 440], 0.5, 0.4, { type: 'sine', vol: 0.24 }),
    hurt: () => { noise(0.16, 1900, { vol: 0.32, to: 500, q: 1.4 }); tone(340, 110, 0.2, { type: 'square', vol: 0.12 }); },
    dead: () => run([466, 392, 311, 196], 0.34, 0.17, { vol: 0.2, at: 0.1 }),
    clear: () => run([523, 622, 784, 932, 1047, 1245], 0.5, 0.1, { vol: 0.17 }),
  };

  // 数字は C を 0 とした半音。1 小節 = 8 分音符 8 つ。_ は休み。
  const _ = null;
  const BASS = [[0, 3, 7, 9], [8, 12, 6, 8], [5, 8, 12, 8], [7, 11, 14, 11], [3, 7, 10, 7], [1, 5, 8, 5], [2, 5, 8, 6], [7, 5, 4, 1]];
  const CHORD = [[3, 9, 14], [6, 12, 15], [8, 15, 19], [5, 11, 20], [7, 12, 17], [5, 12, 15], [8, 12, 17], [5, 11, 15]];
  const LEAD = [
    [15, _, _, 14, _, 12, 9, _], [_, 8, 12, _, 15, _, _, 18], [19, _, 17, _, _, 15, 12, _], [14, _, _, _, 11, _, 8, _],
    [10, _, 12, 15, _, _, 19, _], [_, 17, _, 15, 13, _, 12, _], [14, _, _, 17, _, 20, _, 17], [15, _, 14, _, 11, _, _, _],
  ];
  const ANSWER = [
    [_, _, _, _, _, _, 7, 9], [12, _, _, _, _, _, _, _], [_, _, _, _, _, _, 8, 12], [17, _, _, 14, _, _, _, _],
    [_, _, _, _, 22, _, 19, _], [20, _, _, _, _, _, _, _], [_, _, 12, _, 14, _, _, _], [17, _, 20, _, 19, _, 17, 14],
  ];
  const hz = n => 130.81 * Math.pow(2, n / 12);

  function schedule() {
    if (!ctx || !playing) return;
    const beat = 0.4 - hot * 0.045;
    if (nextT < ctx.currentTime) nextT = ctx.currentTime + 0.05;
    while (nextT < ctx.currentTime + 0.3) {
      const at = nextT - ctx.currentTime, bar = Math.floor(pos / 8) % 8, turn = Math.floor(pos / 64) % 2, k = pos % 8, on = k % 2 === 0;
      const o = { bus: band, at };
      if (on) {
        const n = BASS[bar][k / 2];
        tone(hz(n - 12), hz(n - 12), 0.34, { ...o, type: 'sine', vol: 0.5 });
        if (layers.has('bass')) {
          tone(hz(n - 12), hz(n - 12), 0.38, { ...o, type: 'triangle', vol: 0.42 });
          noise(0.02, 900, { vol: 0.12, at, bus: band });
        }
      }
      if (k === 2 || k === 6) noise(0.04, 7000, { vol: 0.12, at, bus: band, type: 'highpass' });
      if (layers.has('drum')) {
        if (on || k === 3 || k === 7) noise(on ? 0.12 : 0.06, 8200, { vol: on ? 0.13 : 0.09, at, bus: band, type: 'highpass' });
        if (k === 2 || k === 6) noise(0.11, 1700, { vol: 0.2, at, bus: band, q: 0.6 });
        if (k === 0 || (k === 5 && bar % 2)) tone(105, 48, 0.13, { ...o, type: 'sine', vol: 0.5 });
      }
      if (layers.has('piano') && (k === 1 || k === 4 || (k === 7 && bar % 2))) {
        for (const n of CHORD[bar]) tone(hz(n), hz(n), k === 4 ? 0.26 : 0.16, { ...o, type: 'triangle', vol: 0.16 });
      }
      const lead = LEAD[bar][k];
      if (layers.has('trumpet') && lead !== null) tone(hz(lead + 12), hz(lead + 12), 0.3, { ...o, type: 'sawtooth', vol: 0.15, attack: 0.02, lp: 2300 });
      const ans = turn && !layers.has('trumpet') ? lead : ANSWER[bar][k];
      if (layers.has('clarinet') && ans !== null) tone(hz(ans + 12), hz(ans + 12), 0.36, { ...o, type: 'square', vol: 0.09, attack: 0.03, lp: 1500 });
      nextT += on ? beat * 0.62 : beat * 0.38; // はねるリズム
      pos++;
    }
  }

  root.TK = root.TK || {};
  root.TK.audio = {
    init,
    sfx(name, arg) { if (ctx && SFX[name]) SFX[name](arg); },
    layers(list) { layers = new Set(list); },
    music(on) {
      if (on === playing) return;
      playing = on;
      clearInterval(timer);
      if (on) { pos = 0; nextT = 0; timer = setInterval(schedule, 60); }
    },
    hot(v) { hot = v; },
    mute(v) { muted = v; if (master) master.gain.setTargetAtTime(v ? 0 : 0.8, ctx.currentTime, 0.02); },
  };
})(globalThis);
