'use strict';
// Shared parts of the music tools: decoding, FFT, spectra on a scale of semitones, tempo.
const { spawnSync } = require('node:child_process');
const HZ = 1789772.7272, FPS = HZ / 29780.5, RATE = 22050;

function decode(file, rate = RATE, channels = 1) {  // -> one Float32Array a channel
  const r = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-threads', '1', '-i', file, '-ac', String(channels), '-ar', String(rate), '-f', 'f32le', 'pipe:1'], { maxBuffer: 1 << 29, timeout: 60000 });
  if (r.error || r.status) throw Error('ffmpeg could not decode ' + file + ': ' + (r.error || r.stderr));
  const all = new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + r.stdout.length)), n = all.length / channels | 0;
  return Array.from({ length: channels }, (_, c) => Float32Array.from({ length: n }, (_, i) => all[i * channels + c]));
}
function makeFft(n) {                               // in place, complex, n a power of 2
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2), rev = new Uint32Array(n), bits = Math.log2(n);
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = Math.sin(2 * Math.PI * i / n); }
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i >> b & 1) r |= 1 << bits - 1 - b; rev[i] = r; }
  return (re, im) => {
    for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let s = 2; s <= n; s <<= 1) {
      const h = s >> 1, k = n / s;
      for (let i = 0; i < n; i += s) for (let j = 0, t = 0; j < h; j++, t += k) {
        const c = cos[t], d = sin[t], a = i + j, b = a + h, x = re[b] * c + im[b] * d, y = im[b] * c - re[b] * d;
        re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
      }
    }
  };
}
const midiHz = m => 440 * 2 ** ((m - 69) / 12), hzMidi = f => 69 + 12 * Math.log2(f / 440);
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const nameOf = m => NAMES[(m % 12 + 12) % 12] + (Math.floor(m / 12) - 1);
function midiOf(name) { const q = /^([A-G]#?)(-?\d)$/.exec(name); if (!q || !NAMES.includes(q[1])) throw Error('no such note: ' + name); return NAMES.indexOf(q[1]) + 12 * (+q[2] + 1); }

// Amplitudes on a scale of `per` bins a semitone, long windows for low notes and short ones for high notes, blended.
// A sine of amplitude 1 gives about 1 in total (root of the sum of squares).
class Scale {
  constructor({ rate = RATE, lo = 28, hi = 112, per = 3, sizes = [8192, 4096, 2048, 1024], edges = [45, 59, 74] } = {}) {
    Object.assign(this, { rate, lo, hi, per, bins: Math.round((hi - lo) * per) });
    this.parts = sizes.map((n, k) => {
      const win = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / n)), e = win.reduce((s, w) => s + w * w, 0);
      const idx = [], wt = [], start = [0];
      for (let b = 0; b < this.bins; b++) {
        const m = lo + (b + 0.5) / per, blend = e => Math.min(1, Math.max(0, (m - e + 3) / 6)); let w = 1;
        for (let i = 0; i < k; i++) w *= blend(edges[i]); if (k < edges.length) w *= 1 - blend(edges[k]);
        const from = midiHz(m - 0.5 / per) * n / rate, to = midiHz(m + 0.5 / per) * n / rate;
        const add = (i, x) => { if (w > 0 && x > 0 && i >= 0 && i <= n / 2) { idx.push(i); wt.push(x * w); } };
        if (to - from < 1) { const f = (from + to) / 2, i = Math.floor(f), u = f - i; add(i, (1 - u) * (to - from)); add(i + 1, u * (to - from)); }
        else for (let i = Math.floor(from + 0.5); i <= Math.floor(to + 0.5); i++) add(i, Math.min(to, i + 0.5) - Math.max(from, i - 0.5));
        start.push(idx.length);
      }
      return { n, win, fft: makeFft(n), re: new Float64Array(n), im: new Float64Array(n), norm: 4 / (e * n), idx, wt, start };
    });
  }
  frame(x, at, out = new Float32Array(this.bins)) {
    out.fill(0);
    for (const P of this.parts) {
      const s = Math.round(at) - P.n / 2;
      for (let i = 0; i < P.n; i++) { P.re[i] = (x[s + i] || 0) * P.win[i]; P.im[i] = 0; }
      P.fft(P.re, P.im);
      for (let b = 0; b < this.bins; b++) for (let j = P.start[b]; j < P.start[b + 1]; j++) out[b] += (P.re[P.idx[j]] ** 2 + P.im[P.idx[j]] ** 2) * P.norm / 2 * P.wt[j];
    }
    for (let b = 0; b < this.bins; b++) out[b] = Math.sqrt(out[b]);
    return out;
  }
  all(x, hop, count) { return Array.from({ length: count }, (_, i) => this.frame(x, i * hop * this.rate)); }
}
// growth of loudness, `per` values a second: 1024-point spectra, log, half-wave rectified, summed
function onsets(x, per = 100) {
  const n = 1024, fft = makeFft(n), win = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)), T = Math.floor(x.length / RATE * per), out = new Float64Array(T);
  let old = null; const re = new Float64Array(n), im = new Float64Array(n);
  for (let t = 0; t < T; t++) {
    const s = Math.round(t * RATE / per) - n / 2; for (let i = 0; i < n; i++) { re[i] = (x[s + i] || 0) * win[i]; im[i] = 0; } fft(re, im);
    const a = new Float64Array(48); for (let k = 2; k < n / 2; k++) a[Math.min(47, Math.floor(6 * Math.log2(k)))] += re[k] ** 2 + im[k] ** 2;
    for (let b = 0; b < 48; b++) a[b] = Math.log(1 + 30 * Math.sqrt(a[b]) / 20);
    if (old) for (let b = 0; b < 48; b++) out[t] += Math.max(0, a[b] - old[b]); old = a;
  }
  return out;
}
module.exports = { HZ, FPS, RATE, decode, makeFft, midiHz, hzMidi, nameOf, midiOf, Scale, onsets };
