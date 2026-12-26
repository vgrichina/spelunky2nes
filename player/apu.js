// The sound of the NES: two pulses, triangle, noise, DMC, and the MMC5's two pulses and PCM.
// Runs behind the CPU: nes.js calls it with the CPU cycle up to which it shall go on.
//   write(addr, value)   readStatus()   run(cycles)   take() -> Float32Array of the samples made
(function (root, make) {
  if (typeof module === 'object') module.exports = make(); else root.NesApu = make();
})(typeof self === 'object' ? self : this, function () {
  'use strict';
  const LENGTHS = [10, 254, 20, 2, 40, 4, 80, 6, 160, 8, 60, 10, 14, 12, 26, 14, 12, 16, 24, 18, 48, 20, 96, 22, 192, 24, 72, 26, 16, 28, 32, 30];
  const DUTY = [0b00000010, 0b00000110, 0b00011110, 0b11111001];           // step 0 is the top bit
  const NOISE = [4, 8, 16, 32, 64, 96, 128, 160, 202, 254, 380, 508, 762, 1016, 2034, 4068];
  const DMC = [428, 380, 340, 320, 286, 254, 226, 214, 190, 160, 142, 128, 106, 84, 72, 54];
  const CPU_HZ = 1789772.7272;
  // The mixer of the 2A03 is not linear (nesdev wiki, "APU Mixer")
  const PULSES = Float32Array.from({ length: 31 }, (_, n) => n ? 95.88 / (8128 / n + 100) : 0);
  const TND = Float32Array.from({ length: 203 }, (_, n) => n ? 163.67 / (24329 / n + 100) : 0);

  class Envelope {
    constructor() { this.loop = this.fixed = this.start = false; this.volume = this.level = this.divider = 0; }
    set(v) { this.loop = (v & 0x20) !== 0; this.fixed = (v & 0x10) !== 0; this.volume = v & 15; }
    clock() {
      if (this.start) { this.start = false; this.level = 15; this.divider = this.volume; }
      else if (this.divider) this.divider--;
      else { this.divider = this.volume; if (this.level) this.level--; else if (this.loop) this.level = 15; }
    }
    get out() { return this.fixed ? this.volume : this.level; }
  }
  class Pulse {
    constructor(kind) {                              // 1, 2: of the 2A03, their sweep differs; 0: of the MMC5, no sweep
      this.kind = kind; this.env = new Envelope(); this.enabled = false; this.length = 0;
      this.duty = 0; this.step = 0; this.period = 0; this.timer = 0; this.level = 0;
      this.sweepOn = this.sweepNeg = this.sweepReload = false; this.sweepPeriod = this.sweepShift = this.sweepDiv = 0;
    }
    write(r, v) {
      if (r === 0) { this.duty = DUTY[v >> 6]; this.env.set(v); }
      else if (r === 1) {
        if (!this.kind) return;
        this.sweepOn = (v & 0x80) !== 0; this.sweepPeriod = v >> 4 & 7; this.sweepNeg = (v & 8) !== 0;
        this.sweepShift = v & 7; this.sweepReload = true;
      } else if (r === 2) this.period = this.period & 0x700 | v;
      else {
        this.period = this.period & 0xFF | (v & 7) << 8;
        if (this.enabled) this.length = LENGTHS[v >> 3];
        this.step = 0; this.env.start = true;
      }
      this.update();
    }
    enable(on) { this.enabled = on; if (!on) this.length = 0; this.update(); }
    target() {
      const d = this.period >> this.sweepShift;
      return this.sweepNeg ? this.period - d - (this.kind === 1 ? 1 : 0) : this.period + d;
    }
    halfFrame() {
      if (this.length && !this.env.loop) this.length--;
      if (this.kind) {
        if (!this.sweepDiv && this.sweepOn && this.sweepShift && this.period >= 8 && this.target() < 0x800) this.period = Math.max(0, this.target());
        if (!this.sweepDiv || this.sweepReload) { this.sweepDiv = this.sweepPeriod; this.sweepReload = false; } else this.sweepDiv--;
      }
    }
    get muted() {
      return !this.length || this.kind && (this.period < 8 || !this.sweepNeg && this.target() > 0x7FF);
    }
    update() {
      this.level = !this.muted && this.duty >> (7 - this.step) & 1 ? this.env.out : 0;
    }
    run(n) {                                         // n CPU cycles, no more than until()
      this.timer -= n;
      if (this.timer <= 0) { this.timer += 2 * (this.period + 1); this.step = this.step + 1 & 7; this.update(); }
    }
  }

  class NesApu {
    constructor(warn) {
      this.warn = warn || (() => {});
      this.p1 = new Pulse(1); this.p2 = new Pulse(2); this.m1 = new Pulse(0); this.m2 = new Pulse(0);
      this.tri = { on: false, length: 0, halt: false, linear: 0, linearLoad: 0, reload: false, period: 0, timer: 0, step: 0 };
      this.noise = { on: false, length: 0, env: new Envelope(), short: false, period: NOISE[0], timer: 0, shift: 1 };
      this.dmc = { period: DMC[0], timer: DMC[0], loop: false, irqOn: false, level: 0, start: 0xC000, size: 1, addr: 0, left: 0, buffer: -1, bits: 0, shift: 0, silent: true };
      this.pcm = 0; this.pcmRead = false;
      this.fiveStep = false; this.frame = 0;         // cycles since the frame sequence began
      this.mmc5Clock = 7457;                         // the MMC5 has its own clock of about 240 Hz
      this.fetch = null;                             // nes.js: reads the DMC's next byte
      this.setRate(48000);
    }
    snapshot() {
      return structuredClone(Object.fromEntries(Object.entries(this).filter(([, value]) => typeof value !== 'function')));
    }
    restore(state) {
      const copy = structuredClone(state);
      for (const key of ['p1', 'p2', 'm1', 'm2', 'noise']) {
        Object.assign(this[key].env, copy[key].env);
        delete copy[key].env;
        Object.assign(this[key], copy[key]);
        delete copy[key];
      }
      Object.assign(this, copy);
    }
    setRate(hz) {
      this.rate = hz; this.perSample = CPU_HZ / hz; this.room = this.perSample; this.sum = 0;
      this.out = new Float32Array(hz >> 1); this.count = 0;
      const pass = f => 1 / (1 + 2 * Math.PI * f / hz);              // the console's own filters: 90 and 440 Hz high, 14 kHz low
      this.h1 = pass(90); this.h2 = pass(440); this.low = 1 - Math.exp(-2 * Math.PI * 14000 / hz);
      this.x1 = this.y1 = this.y2 = this.y3 = 0;
    }
    speed(k) { this.perSample = CPU_HZ / this.rate / k; }      // k times as many samples a second
    write(a, v) {
      if (a < 0x4004) this.p1.write(a & 3, v);
      else if (a < 0x4008) this.p2.write(a & 3, v);
      else switch (a) {
        case 0x4008: this.tri.halt = (v & 0x80) !== 0; this.tri.linearLoad = v & 0x7F; break;
        case 0x400A: this.tri.period = this.tri.period & 0x700 | v; break;
        case 0x400B:
          this.tri.period = this.tri.period & 0xFF | (v & 7) << 8;
          if (this.tri.on) this.tri.length = LENGTHS[v >> 3];
          this.tri.reload = true; break;
        case 0x400C: this.noise.env.set(v); break;
        case 0x400E: this.noise.short = (v & 0x80) !== 0; this.noise.period = NOISE[v & 15]; break;
        case 0x400F: if (this.noise.on) this.noise.length = LENGTHS[v >> 3]; this.noise.env.start = true; break;
        case 0x4010:
          this.dmc.irqOn = (v & 0x80) !== 0; this.dmc.loop = (v & 0x40) !== 0; this.dmc.period = DMC[v & 15];
          if (v & 0x80) this.warn('DMC interrupts ($4010 bit 7) are not emulated');
          break;
        case 0x4011: this.dmc.level = v & 0x7F; break;
        case 0x4012: this.dmc.start = 0xC000 + v * 64; break;
        case 0x4013: this.dmc.size = v * 16 + 1; break;
        case 0x4015: {
          this.p1.enable((v & 1) !== 0); this.p2.enable((v & 2) !== 0);
          this.tri.on = (v & 4) !== 0; if (!this.tri.on) this.tri.length = 0;
          this.noise.on = (v & 8) !== 0; if (!this.noise.on) this.noise.length = 0;
          if (!(v & 16)) this.dmc.left = 0;
          else if (!this.dmc.left) {
            this.warn('DMC samples are played, but the CPU time they take is not counted');
            this.dmc.addr = this.dmc.start; this.dmc.left = this.dmc.size;
          }
          break;
        }
        case 0x4017:
          this.fiveStep = (v & 0x80) !== 0; this.frame = -3;         // takes 3 or 4 cycles
          if (this.fiveStep) { this.quarter(); this.half(); }
          break;
        case 0x5000: case 0x5001: case 0x5002: case 0x5003: this.m1.write(a & 3, v); break;
        case 0x5004: case 0x5005: case 0x5006: case 0x5007: this.m2.write(a & 3, v); break;
        case 0x5010: if (v & 0x81) this.warn('MMC5 PCM read mode and interrupts ($5010) are not emulated'); break;
        case 0x5011: if (v) this.pcm = v; break;
        case 0x5015: this.m1.enable((v & 1) !== 0); this.m2.enable((v & 2) !== 0); break;
      }
    }
    readStatus() {
      return (this.p1.length ? 1 : 0) | (this.p2.length ? 2 : 0) | (this.tri.length ? 4 : 0) | (this.noise.length ? 8 : 0) | (this.dmc.left ? 16 : 0);
    }
    readMmc5Status() { return (this.m1.length ? 1 : 0) | (this.m2.length ? 2 : 0); }
    quarter() {
      const t = this.tri;
      this.p1.env.clock(); this.p2.env.clock(); this.noise.env.clock();
      if (t.reload) t.linear = t.linearLoad; else if (t.linear) t.linear--;
      if (!t.halt) t.reload = false;
      this.p1.update(); this.p2.update();
    }
    half() {
      this.p1.halfFrame(); this.p2.halfFrame();
      if (this.tri.length && !this.tri.halt) this.tri.length--;
      if (this.noise.length && !this.noise.env.loop) this.noise.length--;
      this.p1.update(); this.p2.update();
    }
    sequence(n) {                                    // the frame counter, n cycles; run() stops at each of its steps
      const f = this.frame += n;
      if (f === 7457 || f === 22371) this.quarter();
      else if (f === 14913 || f === (this.fiveStep ? 37281 : 29829)) { this.quarter(); this.half(); }
      if (f === (this.fiveStep ? 37282 : 29830)) this.frame = 0;
    }
    untilIrq() { return this.fiveStep ? Infinity : (this.frame < 29828 ? 29828 : 29830 + 29828) - this.frame; }
    untilStep() {
      const f = this.frame;
      return (f < 7457 ? 7457 : f < 14913 ? 14913 : f < 22371 ? 22371 : this.fiveStep ? (f < 37281 ? 37281 : 37282) : f < 29829 ? 29829 : 29830) - f;
    }
    dmcBit() {
      const d = this.dmc;
      if (d.buffer < 0 && d.left && this.fetch) {
        d.buffer = this.fetch(d.addr); d.addr = d.addr === 0xFFFF ? 0x8000 : d.addr + 1;
        if (!--d.left && d.loop) { d.addr = d.start; d.left = d.size; }
      }
      if (!d.bits) { d.bits = 8; d.silent = d.buffer < 0; if (!d.silent) { d.shift = d.buffer; d.buffer = -1; } }
      if (!d.silent) { if (d.shift & 1) { if (d.level < 126) d.level += 2; } else if (d.level > 1) d.level -= 2; }
      d.shift >>= 1; d.bits--;
    }
    clockMmc5(n) {
      if ((this.mmc5Clock -= n) > 0) return;
      this.mmc5Clock = 7457;
      for (const m of [this.m1, this.m2]) {
        m.env.clock();
        if (m.length && !m.env.loop) m.length--;
        m.update();
      }
    }
    runSilent(cycles) {
      const d = this.dmc;
      while (cycles > 0) {
        // The CPU can observe the frame sequencer, length counters, and DMC
        // reads. Pulse, triangle and noise waveform positions only feed the mixer.
        const reading = d.left > 0 || d.buffer >= 0 || !d.silent;
        let n = Math.min(cycles, this.untilStep(), this.mmc5Clock);
        if (reading) n = Math.min(n, Math.max(1, d.timer));
        cycles -= n;
        if (reading && (d.timer -= n) <= 0) { d.timer += d.period; this.dmcBit(); }
        this.clockMmc5(n);
        this.sequence(n);
      }
    }
    run(cycles) {
      const { p1, p2, m1, m2, tri, noise, dmc } = this;
      while (cycles > 0) {
        // up to the next change of any output; a channel that is silent does not run
        const r1 = p1.length > 0, r2 = p2.length > 0, r3 = m1.length > 0, r4 = m2.length > 0, rn = noise.length > 0;
        const rd = dmc.left > 0 || dmc.buffer >= 0 || !dmc.silent;
        let n = Math.min(cycles, this.untilStep(), this.mmc5Clock);
        if (r1 && p1.timer < n) n = p1.timer; if (r2 && p2.timer < n) n = p2.timer;
        if (r3 && m1.timer < n) n = m1.timer; if (r4 && m2.timer < n) n = m2.timer;
        if (rn && noise.timer < n) n = noise.timer; if (rd && dmc.timer < n) n = dmc.timer;
        const triRuns = tri.length && tri.linear && tri.period > 1;
        if (triRuns && tri.timer < n) n = tri.timer;
        if (n < 1) n = 1;
        cycles -= n;
        // the level until then, as the mean over each sample
        const t = tri.step < 16 ? 15 - tri.step : tri.step - 16;
        const loud = rn && !(noise.shift & 1) ? noise.env.out : 0;
        const level = PULSES[p1.level + p2.level] + TND[3 * t + 2 * loud + dmc.level]
          + PULSES[m1.level + m2.level] + this.pcm * 0.0017;
        let k = n;
        while (k >= this.room) {
          k -= this.room; this.sum += level * this.room; this.sample(this.sum / this.perSample);
          this.sum = 0; this.room = this.perSample;
        }
        this.sum += level * k; this.room -= k;
        // and the change
        if (r1) p1.run(n); if (r2) p2.run(n); if (r3) m1.run(n); if (r4) m2.run(n);
        if (triRuns && (tri.timer -= n) <= 0) { tri.timer += tri.period + 1; tri.step = tri.step + 1 & 31; }
        if (rn && (noise.timer -= n) <= 0) {
          noise.timer += noise.period;
          noise.shift = noise.shift >> 1 | ((noise.shift ^ noise.shift >> (noise.short ? 6 : 1)) & 1) << 14;
        }
        if (rd && (dmc.timer -= n) <= 0) { dmc.timer += dmc.period; this.dmcBit(); }
        this.clockMmc5(n);
        this.sequence(n);
      }
    }
    sample(x) {
      const a = this.h1 * (this.y1 + x - this.x1); this.x1 = x;
      const b = this.h2 * (this.y2 + a - this.y1); this.y1 = a; this.y2 = b;
      this.y3 += this.low * (b - this.y3);
      if (this.count < this.out.length) this.out[this.count++] = this.y3;
    }
    activeTones() {
      const audible = p => !p.muted && p.env.out && p.duty;
      const t = this.tri;
      return (audible(this.p1) ? 1 : 0) | (audible(this.p2) ? 2 : 0) |
        (t.length && t.linear && t.period > 1 ? 4 : 0) |
        (audible(this.m1) ? 8 : 0) | (audible(this.m2) ? 16 : 0);
    }
    state() {                                        // for the test: period, volume and length of each channel
      const { p1, p2, noise, tri } = this;
      return [p1.period, p1.env.out, p1.length, p2.period, p2.env.out, p2.length, noise.period, noise.env.out, noise.length, tri.period, tri.length];
    }
    take() { const s = this.out.slice(0, this.count); this.count = 0; return s; }
  }
  return NesApu;
});
