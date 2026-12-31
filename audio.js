// ミズカサ — 音。効果音も曲もその場で合成する(音声ファイルなし)。
(function (root) {
  'use strict';
  let ctx = null, master = null, musicBus = null, noiseBuf = null;
  let muted = false, playing = false, timer = 0, nextT = 0, pos = 0, tension = 0;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0.32;
    musicBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  function tone(f0, f1, dur, { type = 'triangle', vol = 0.2, at = 0, bus = master, attack = 0.005 } = {}) {
    if (!ctx) return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus);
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
    n.connect(f).connect(g).connect(master === bus ? master : bus);
    n.start(t, Math.random() * 0.5);
    n.stop(t + dur + 0.02);
  }

  const SFX = {
    puff: () => { noise(0.17, 900, { vol: 0.35, to: 2600, q: 0.8 }); tone(240, 420, 0.1, { type: 'sine', vol: 0.12 }); },
    hit: () => { tone(320, 130, 0.13, { vol: 0.25 }); noise(0.06, 1800, { vol: 0.15 }); },
    thud: () => { tone(120, 55, 0.16, { type: 'sine', vol: 0.4 }); noise(0.08, 400, { vol: 0.2 }); },
    jump: () => tone(260, 520, 0.12, { type: 'sine', vol: 0.18 }),
    land: () => noise(0.05, 300, { vol: 0.12 }),
    ding: () => { tone(1318, 1318, 0.5, { type: 'sine', vol: 0.12 }); tone(988, 988, 0.6, { type: 'sine', vol: 0.1, at: 0.13 }); },
    call: () => tone(700, 700, 0.06, { type: 'square', vol: 0.05 }),
    seed: () => [523, 659, 880, 1175].forEach((f, i) => tone(f, f, 0.28, { vol: 0.16, at: i * 0.06 })),
    full: () => [587, 740, 988, 1480].forEach((f, i) => tone(f, f, 0.5, { vol: 0.16, at: 0.3 + i * 0.09 })),
    heal: () => [392, 523, 784].forEach((f, i) => tone(f, f, 0.25, { type: 'sine', vol: 0.18, at: i * 0.08 })),
    kill: n => { const k = 1 + (n || 1) * 0.12; tone(420 * k, 840 * k, 0.12, { vol: 0.2 }); tone(630 * k, 1260 * k, 0.18, { vol: 0.16, at: 0.08 }); },
    reflect: () => { tone(1500, 2400, 0.12, { type: 'square', vol: 0.07 }); },
    aim: () => tone(180, 230, 0.12, { type: 'sawtooth', vol: 0.05 }),
    shot: () => tone(620, 210, 0.12, { type: 'sawtooth', vol: 0.08 }),
    hurt: () => { noise(0.2, 2600, { vol: 0.35, to: 700, q: 2 }); tone(300, 90, 0.22, { type: 'square', vol: 0.12 }); },
    dead: () => { [392, 330, 262, 175].forEach((f, i) => tone(f, f * 0.94, 0.32, { vol: 0.2, at: 0.1 + i * 0.16 })); noise(0.35, 3200, { vol: 0.3, to: 500 }); },
    lost: () => tone(330, 165, 0.45, { type: 'sine', vol: 0.18 }),
    need: () => { tone(220, 220, 0.1, { type: 'square', vol: 0.06 }); tone(196, 196, 0.16, { type: 'square', vol: 0.06, at: 0.13 }); },
    alarm: () => [0, 0.34, 0.68].forEach(at => tone(330, 495, 0.28, { type: 'sawtooth', vol: 0.07, at })),
    clear: () => [523, 587, 784, 880, 1047, 1319].forEach((f, i) => tone(f, f, 0.45, { vol: 0.17, at: i * 0.1 })),
  };

  // ---- 曲: 6/8 拍子の自作ループ(8 小節 × 2)----
  // 数字は D を 0 とした半音。null は休み。
  const ROOTS = [0, 5, -2, 3, 0, 7, -4, -5];
  const COLOR = [[0, 7, 14], [0, 7, 11], [0, 7, 14], [0, 4, 11], [0, 7, 15], [0, 7, 10], [0, 4, 11], [0, 5, 10]];
  const TUNE = [
    [14, null, 10, 12, null, 7], [9, null, null, 12, 14, null], [17, null, 14, 10, null, 12], [7, null, null, null, 10, 9],
    [14, null, 15, 17, null, 22], [19, null, null, 17, 14, null], [15, null, 12, 8, null, 10], [12, null, null, 9, null, null],
    [null, 2, 5, 10, null, 9], [null, 5, 9, 14, null, 12], [10, null, 12, 14, null, 17], [15, null, null, 14, null, 10],
    [22, null, 21, 17, null, 14], [15, null, 14, 10, null, 7], [8, null, 12, 15, null, 19], [17, null, null, 14, null, 9],
  ];
  const hz = n => 146.83 * Math.pow(2, n / 12);

  function schedule() {
    if (!ctx || !playing) return;
    const beat = 0.205 - tension * 0.05;
    if (nextT < ctx.currentTime) nextT = ctx.currentTime + 0.05;
    while (nextT < ctx.currentTime + 0.25) {
      const at = nextT - ctx.currentTime, bar = Math.floor(pos / 6) % 16, k = pos % 6, r = ROOTS[bar % 8];
      const o = { bus: musicBus, at };
      const n = TUNE[bar][k];
      if (n !== null) {
        tone(hz(n + 12), hz(n + 12), 0.42, { ...o, type: 'triangle', vol: 0.34 });
        tone(hz(n + 24), hz(n + 24), 0.12, { ...o, type: 'sine', vol: 0.12 });
      }
      if (k === 0 || k === 3) tone(hz(r - 12), hz(r - 12), 0.34, { ...o, type: 'sine', vol: k ? 0.32 : 0.5 });
      const c = COLOR[bar % 8][[0, 1, 2, 1, 2, 1][k]];
      tone(hz(r + c), hz(r + c), 0.2, { ...o, type: 'triangle', vol: 0.13 });
      if (k === 2 || k === 5) noise(0.035, 6500, { vol: 0.07 + tension * 0.08, at, bus: musicBus });
      if (tension > 0.5 && k % 2 === 0) tone(hz(r - 24), hz(r - 24), 0.1, { ...o, type: 'square', vol: 0.12 });
      nextT += beat;
      pos++;
    }
  }

  root.MZ = root.MZ || {};
  root.MZ.audio = {
    init,
    sfx(name, arg) { if (ctx && SFX[name]) SFX[name](arg); },
    music(on) {
      if (on === playing) return;
      playing = on;
      clearInterval(timer);
      if (on) { pos = 0; nextT = 0; timer = setInterval(schedule, 60); }
    },
    tension(v) { tension = v; },
    mute(v) { muted = v; if (master) master.gain.setTargetAtTime(v ? 0 : 0.8, ctx.currentTime, 0.02); },
  };
})(globalThis);
