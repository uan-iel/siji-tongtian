'use strict';
// ===== 四季同田 · 声音（全部实时合成） =====
G.Audio = {
  ctx: null, ok: false, vol: 0.8, musicVol: 0.6,
  unlock() {
    if (this.ok) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = C.createGain(); this.master.gain.value = this.vol; this.master.connect(C.destination);
      this.fx = C.createGain(); this.fx.gain.value = 0.6; this.fx.connect(this.master);
      this.rev = C.createConvolver(); this.rev.buffer = this.impulse(2.6); this.revG = C.createGain(); this.revG.gain.value = 0.35; this.rev.connect(this.revG); this.revG.connect(this.master);
      this.mus = C.createGain(); this.mus.gain.value = this.musicVol * 0.35; this.mus.connect(this.master); this.mus.connect(this.rev);
      this.amb = C.createGain(); this.amb.gain.value = 0.5; this.amb.connect(this.master);
      const nb = C.createBuffer(1, C.sampleRate * 2, C.sampleRate), d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = nb;
      this.loops = {};
      const loop = (name, type, f, q) => { const s = C.createBufferSource(); s.buffer = nb; s.loop = true; const fl = C.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = C.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.amb); s.start(); this.loops[name] = { g, fl }; };
      loop('rain', 'bandpass', 1400, 0.6); loop('wind', 'lowpass', 380, 0.8); loop('waves', 'lowpass', 520, 0.5);
      this.ok = true; this.nextNote = C.currentTime + 0.5; this.step16 = 0;
    } catch (e) { this.ok = false; }
  },
  impulse(sec) {
    const C = this.ctx, n = C.sampleRate * sec, b = C.createBuffer(2, n, C.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
    return b;
  },
  setVol(v) { this.vol = v; if (this.ok) this.master.gain.value = v; },
  tone(f, dur, o) {
    if (!this.ok) return;
    o = o || {};
    const C = this.ctx, t = C.currentTime + (o.delay || 0);
    const os = C.createOscillator(), g = C.createGain();
    os.type = o.type || 'sine'; os.frequency.setValueAtTime(f, t);
    if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    const v = (o.vol || 0.2);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + (o.att || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    os.connect(g); g.connect(o.dest || this.fx); if (o.rev) g.connect(this.rev);
    os.start(t); os.stop(t + dur + 0.05);
  },
  noise(dur, o) {
    if (!this.ok) return;
    o = o || {};
    const C = this.ctx, t = C.currentTime + (o.delay || 0);
    const s = C.createBufferSource(); s.buffer = this.noiseBuf; s.playbackRate.value = o.rate || 1;
    const f = C.createBiquadFilter(); f.type = o.ft || 'lowpass'; f.frequency.setValueAtTime(o.f || 1000, t); f.Q.value = o.q || 0.7;
    if (o.fto) f.frequency.exponentialRampToValueAtTime(o.fto, t + dur);
    const g = C.createGain(); const v = o.vol || 0.2;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + (o.att || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.fx);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  },
  sfx(n) {
    if (!this.ok) return;
    const T = (f, d, o) => this.tone(f, d, o), N = (d, o) => this.noise(d, o);
    switch (n) {
      case 'hoe': N(0.14, { f: 700, vol: 0.35 }); T(130, 0.12, { to: 70, type: 'triangle', vol: 0.2 }); break;
      case 'water': N(0.3, { ft: 'bandpass', f: 1800, q: 1.2, vol: 0.18, att: 0.04 }); break;
      case 'fill': N(0.5, { ft: 'bandpass', f: 600, fto: 1600, q: 2, vol: 0.2, att: 0.05 }); break;
      case 'chop': T(240, 0.08, { type: 'square', vol: 0.07, to: 160 }); N(0.06, { ft: 'highpass', f: 2000, vol: 0.15 }); break;
      case 'pick': T(1100, 0.09, { type: 'triangle', vol: 0.15, to: 900 }); N(0.05, { ft: 'highpass', f: 3000, vol: 0.12 }); break;
      case 'scythe': N(0.14, { ft: 'bandpass', f: 4000, fto: 1500, q: 1, vol: 0.15, att: 0.03 }); break;
      case 'plant': T(320, 0.1, { to: 440, vol: 0.12 }); break;
      case 'harvest': T(523, 0.12, { vol: 0.12 }); T(784, 0.16, { vol: 0.12, delay: 0.07 }); break;
      case 'pop': T(600, 0.07, { to: 950, vol: 0.12 }); break;
      case 'pickup': T(880, 0.06, { vol: 0.08 }); T(1320, 0.08, { vol: 0.07, delay: 0.04 }); break;
      case 'coin': T(988, 0.08, { vol: 0.1, type: 'triangle' }); T(1319, 0.18, { vol: 0.1, type: 'triangle', delay: 0.06 }); break;
      case 'tick': T(1400, 0.025, { vol: 0.05 }); break;
      case 'menu': T(700, 0.05, { vol: 0.07, type: 'triangle' }); break;
      case 'no': T(180, 0.14, { type: 'square', vol: 0.05 }); break;
      case 'place': N(0.1, { f: 400, vol: 0.25 }); T(160, 0.1, { type: 'triangle', vol: 0.15 }); break;
      case 'craft': [523, 659, 784].forEach((f, k) => T(f, 0.14, { vol: 0.1, delay: k * 0.06, type: 'triangle' })); break;
      case 'level': [523, 659, 784, 1047].forEach((f, k) => T(f, 0.25, { vol: 0.1, delay: k * 0.08, rev: true })); break;
      case 'combo': T(659, 0.4, { vol: 0.09, rev: true }); T(988, 0.5, { vol: 0.07, delay: 0.05, rev: true }); T(1318, 0.5, { vol: 0.05, delay: 0.1, rev: true }); break;
      case 'cast': N(0.25, { ft: 'bandpass', f: 3000, fto: 800, q: 1.4, vol: 0.12, att: 0.02 }); break;
      case 'plop': T(520, 0.14, { to: 180, vol: 0.18 }); break;
      case 'bite': T(950, 0.05, { vol: 0.1 }); T(950, 0.05, { vol: 0.1, delay: 0.1 }); break;
      case 'hook': T(300, 0.15, { to: 650, type: 'triangle', vol: 0.12 }); break;
      case 'snap': N(0.12, { ft: 'highpass', f: 2500, vol: 0.2 }); break;
      case 'fanfare': [523, 659, 784, 1047, 1319].forEach((f, k) => T(f, 0.35, { vol: 0.1, delay: k * 0.09, type: 'triangle', rev: true })); break;
      case 'eat': for (let k = 0; k < 3; k++) N(0.06, { f: 900, vol: 0.18, delay: k * 0.12 }); break;
      case 'door': T(150, 0.18, { type: 'triangle', vol: 0.15 }); T(110, 0.2, { type: 'triangle', vol: 0.12, delay: 0.12 }); break;
      case 'sleep': [392, 330, 262].forEach((f, k) => T(f, 0.6, { vol: 0.08, delay: k * 0.25, rev: true })); break;
      case 'throw': N(0.15, { ft: 'bandpass', f: 2500, fto: 900, vol: 0.1 }); break;
      case 'catch': T(784, 0.08, { vol: 0.1 }); T(988, 0.12, { vol: 0.1, delay: 0.06 }); break;
      case 'drop': T(220, 0.06, { vol: 0.08, type: 'triangle' }); break;
      case 'pet': T(880, 0.12, { vol: 0.06, rev: true }); T(1175, 0.18, { vol: 0.05, delay: 0.08, rev: true }); break;
      case 'cluck': T(720, 0.05, { to: 520, type: 'square', vol: 0.03 }); T(760, 0.05, { to: 540, type: 'square', vol: 0.03, delay: 0.09 }); break;
      case 'bark': T(420, 0.09, { to: 300, type: 'sawtooth', vol: 0.06 }); T(420, 0.09, { to: 300, type: 'sawtooth', vol: 0.06, delay: 0.16 }); break;
      case 'caw': T(520, 0.18, { to: 360, type: 'sawtooth', vol: 0.04 }); N(0.16, { ft: 'bandpass', f: 900, vol: 0.06 }); break;
      case 'thunder': N(2.2, { f: 220, fto: 60, vol: 0.5, att: 0.05 }); break;
      case 'sizzle': N(0.6, { ft: 'highpass', f: 4000, vol: 0.08, att: 0.05 }); break;
      case 'hammer': T(190, 0.07, { type: 'triangle', vol: 0.18 }); N(0.05, { f: 1500, vol: 0.12 }); break;
      case 'heavy': T(90, 0.2, { type: 'triangle', vol: 0.3 }); N(0.15, { f: 500, vol: 0.3 }); break;
      case 'fall': N(0.7, { f: 300, vol: 0.35, att: 0.1 }); T(80, 0.5, { vol: 0.25, delay: 0.3 }); break;
      case 'talk': for (let k = 0; k < 4; k++) T(380 + Math.random() * 300, 0.05, { vol: 0.04, delay: k * 0.07, type: 'triangle' }); break;
      case 'ship': T(330, 0.1, { type: 'triangle', vol: 0.12 }); T(440, 0.14, { type: 'triangle', vol: 0.12, delay: 0.07 }); break;
      case 'join': T(523, 0.2, { vol: 0.1, rev: true }); T(784, 0.3, { vol: 0.1, delay: 0.1, rev: true }); break;
      case 'moo': T(190, 0.4, { to: 120, type: 'sawtooth', vol: 0.05 }); T(150, 0.3, { to: 110, type: 'sawtooth', vol: 0.04, delay: 0.05 }); break;
      case 'baa': T(420, 0.22, { to: 360, type: 'triangle', vol: 0.07 }); T(430, 0.2, { to: 350, type: 'triangle', vol: 0.06, delay: 0.12 }); break;
      case 'undo': T(520, 0.09, { vol: 0.1, type: 'triangle' }); T(390, 0.14, { vol: 0.1, type: 'triangle', delay: 0.07 }); break;
      case 'ping': T(1047, 0.12, { vol: 0.09 }); T(1319, 0.2, { vol: 0.09, delay: 0.1 }); break;
    }
  },
  step(kind, snow) {
    if (!this.ok) return;
    this.noise(snow ? 0.09 : 0.05, { f: snow ? 2400 : (kind === 'fox' ? 900 : 1300), ft: snow ? 'bandpass' : 'lowpass', vol: snow ? 0.06 : 0.035 });
  },
  scales: [[60, 62, 64, 67, 69], [62, 64, 66, 69, 71], [57, 60, 62, 64, 67], [52, 55, 57, 59, 62]],
  mf: m => 440 * Math.pow(2, (m - 69) / 12),
  update(dt) {
    if (!this.ok || !G.S) return;
    const S = G.S, C = this.ctx, t = C.currentTime;
    const rain = S.weather === 'rain' ? 0.32 : S.weather === 'storm' ? 0.45 : 0;
    const wind = S.weather === 'windy' ? 0.3 : S.weather === 'snow' ? 0.15 : 0.04;
    let sea = 0;
    for (const p of S.players) if (p.active && !p.inHouse) { const cy = G.Game.W.coastY(Math.floor(p.x / 32)); sea = Math.max(sea, G.clamp(1 - (cy * 32 - p.y) / 600, 0, 1)); }
    const anyIn = S.players.filter(p => p.active).every(p => p.inHouse);
    const k = anyIn ? 0.3 : 1;
    this.loops.rain.g.gain.setTargetAtTime(rain * k, t, 0.5);
    this.loops.wind.g.gain.setTargetAtTime(wind * (0.7 + 0.3 * Math.sin(t * 0.4)) * k, t, 0.5);
    this.loops.waves.g.gain.setTargetAtTime(sea * 0.35 * (0.6 + 0.4 * Math.sin(t * 0.7)) * k, t, 0.3);
    const h = S.minutes / 60, s = G.Game.season, dk = G.Sim.darkness(S).night;
    // 鸟与虫
    if (!rain && s !== 3 && h > 5 && h < 11 && Math.random() < dt * 0.6) { const f = 2400 + Math.random() * 1600; this.tone(f, 0.09, { to: f * 1.3, vol: 0.03, dest: this.amb }); this.tone(f * 1.1, 0.07, { to: f * 0.9, vol: 0.025, delay: 0.12, dest: this.amb }); }
    if ((s === 1 || s === 2) && dk > 0.3 && !rain && Math.random() < dt * 2) { for (let q = 0; q < 3; q++) this.tone(4200 + Math.random() * 300, 0.03, { vol: 0.012, delay: q * 0.05, dest: this.amb }); }
    // 生成式配乐
    if (t < this.nextNote - 0.1 || G.Game.trans) return;
    const night = dk > 0.3;
    const beat = (s === 3 || night ? 0.75 : 0.5);
    const sc = this.scales[s];
    this.step16 = (this.step16 + 1) % 32;
    const st = this.step16;
    const vol = this.musicVol * (night ? 0.6 : 1) * (rain ? 0.6 : 1);
    if (vol > 0.01) {
      if (st % 8 === 0) { const root = sc[[0, 3, 4, 0][Math.floor(st / 8)]] - 24; this.pluck(this.mf(root), 2.4, 0.09 * vol, this.nextNote); this.pluck(this.mf(root + 7), 2.4, 0.05 * vol, this.nextNote); }
      if (Math.random() < (night ? 0.35 : 0.55)) { const m = sc[Math.floor(Math.random() * 5)] + (Math.random() < 0.3 ? 12 : 0) - (night ? 12 : 0); this.pluck(this.mf(m), 1.2, 0.07 * vol, this.nextNote); }
    }
    this.nextNote += beat;
    if (this.nextNote < t) this.nextNote = t + beat;
  },
  pluck(f, dur, vol, at) {
    const C = this.ctx;
    const os = C.createOscillator(), os2 = C.createOscillator(), g = C.createGain(), lp = C.createBiquadFilter();
    os.type = 'triangle'; os2.type = 'sine'; os.frequency.value = f; os2.frequency.value = f * 2.001;
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 6, at); lp.frequency.exponentialRampToValueAtTime(f * 1.5, at + dur);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    const g2 = C.createGain(); g2.gain.value = 0.3;
    os.connect(lp); os2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(this.mus);
    os.start(at); os2.start(at); os.stop(at + dur + 0.1); os2.stop(at + dur + 0.1);
  }
};