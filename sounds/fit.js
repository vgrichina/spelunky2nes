'use strict';
// Effect scripts after the game's recordings.
//   node sounds/fit.js fit <recordings> <sounds dir> [names..]       writes <name>.txt, keeping its priority
//   node sounds/fit.js compare <recordings> <sounds dir> [names..]   renders the scripts and measures them against the recordings
// How: each NES frame of a recording becomes 40 bands of power, weighted as the ear does. All pulse and noise settings
// have such bands too, taken after the console's filters. The frame takes the setting that is nearest, then neighbours
// that can share one setting without a clear loss are joined. All effects share one gain, so loud stays loud.
const fs = require('node:fs'), path = require('node:path');
const { parseEffect } = require('../compiler/sound'), { allNames } = require('../compiler/sound-catalog');
const { machine, frame, concat } = require('../compiler/sound-render'), { decodeAudio } = require('../compiler/sound-analysis');
const HZ = 1789772.7272, FPS = HZ / 29780.5, RATE = 44100, N = 1024, BANDS = 40, GAIN = 0.32, JOIN = 0.2, RUMBLE = ['explosion', 'smallexplode', 'shotgun'], BUZZ = ['bigjump', 'bowpull', 'tfall'];      // blasts whose loudness flickers by chance;
const NOISE = [4, 8, 16, 32, 64, 96, 128, 160, 202, 254, 380, 508, 762, 1016, 2034, 4068];

// ---- spectra
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let s = 2; s <= n; s <<= 1) for (let j = 0; j < s / 2; j++) {
    const c = Math.cos(2 * Math.PI * j / s), d = -Math.sin(2 * Math.PI * j / s);
    for (let a = j; a < n; a += s) { const b = a + s / 2, x = re[b] * c - im[b] * d, y = re[b] * d + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; }
  }
}
const ear = f => { const q = f * f; return 1.26 * 12194 ** 2 * q * q / ((q + 20.6 ** 2) * Math.sqrt((q + 107.7 ** 2) * (q + 737.9 ** 2)) * (q + 12194 ** 2)); };
const mel = f => 1127 * Math.log(1 + f / 700), unmel = m => 700 * (Math.exp(m / 1127) - 1);
const EDGE = Array.from({ length: BANDS + 1 }, (_, i) => unmel(mel(50) + (mel(15000) - mel(50)) * i / BANDS));
const BAND = Int16Array.from({ length: N / 2 }, (_, k) => { const f = k * RATE / N; let b = -1; while (b < BANDS && f >= EDGE[b + 1]) b++; return b < BANDS ? b : -1; });
const EAR = Float64Array.from({ length: N / 2 }, (_, k) => ear(k * RATE / N) ** 2);
const HANN = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / N));
function bandsAt(x, middle) {                       // power in each band; a sine of amplitude a has a^2/2 in all
  const re = new Float64Array(N), im = new Float64Array(N), out = new Float64Array(BANDS), s = Math.round(middle) - N / 2;
  for (let i = 0; i < N; i++) re[i] = (x[s + i] || 0) * HANN[i];
  fft(re, im);
  for (let k = 1; k < N / 2; k++) if (BAND[k] >= 0) out[BAND[k]] += (re[k] ** 2 + im[k] ** 2) * EAR[k] * 2 / (N * N * 0.375);
  return out;
}
const FLOOR = 1e-7, dB = p => 10 * Math.log10(p + FLOOR);
function distance(a, b) {                           // mean over the bands, dB, bands that are louder count more; and the loudness of the whole
  let e = 0, w = 0, top = FLOOR, all = 0, both = 0;
  for (let i = 0; i < BANDS; i++) { top = Math.max(top, a[i], b[i]); all += a[i]; both += b[i]; }
  for (let i = 0; i < BANDS; i++) { const u = Math.sqrt(Math.sqrt(Math.max(a[i], b[i]) / top)) + 0.05; e += u * Math.abs(dB(a[i]) - dB(b[i])); w += u; }
  return (e / w + 0.6 * Math.abs(dB(all) - dB(both))) * Math.min(1, Math.max(0, (dB(top) + 70) / 25));      // what is hardly heard hardly counts
}

// ---- what the channels can do
const filter = f => { const h = c => f * f / (f * f + c * c); return h(90) * h(440) / (1 + (f / 14000) ** 2); };
const pulseBands = new Map();
function pulse(period, duty) {                      // at volume 15
  const key = period * 4 + duty;
  if (!pulseBands.has(key)) {
    const out = new Float64Array(BANDS), f0 = HZ / 16 / (period + 1), d = [0.125, 0.25, 0.5, 0.25][duty], high = 95.88 / (8128 / 15 + 100);
    for (let k = 1; k * f0 < 20000; k++) {
      const a = 2 * high * Math.sin(Math.PI * k * d) / (Math.PI * k), p = a * a / 2 * filter(k * f0), bin = Math.round(k * f0 * N / RATE);
      for (const [o, w] of [[-1, 1 / 6], [0, 2 / 3], [1, 1 / 6]]) if (BAND[bin + o] >= 0) out[BAND[bin + o]] += p * w * EAR[bin + o];
    }
    pulseBands.set(key, out);
  }
  return pulseBands.get(key);
}
let noises;
function noiseBands() {                             // measured on the emulator, volume 15, 32 kinds
  return noises ||= Array.from({ length: 32 }, (_, i) => {
    const apu = machine(RATE); apu.write(0x400c, 0x3f); apu.write(0x400e, i & 15 | (i & 16) << 3); apu.write(0x400f, 8);
    const x = concat(Array.from({ length: 40 }, (_, t) => frame(apu, t))), out = new Float64Array(BANDS);
    let n = 0; for (let at = 4000; at < x.length - N; at += 400, n++) bandsAt(x, at).forEach((v, b) => { out[b] += v; });
    return out.map(v => v / n);
  });
}

// ---- pitch
function pitches(x, middle, most = 5) {             // up to `most` likely pitches {f, clear}, clearest first
  const L = 620, W = 512, s = Math.round(middle), d = new Float64Array(L + 1), c = new Float64Array(L + 1).fill(1), out = []; let sum = 0;
  for (let l = 1; l <= L; l++) { const a = s - (W + l >> 1); for (let i = 0; i < W; i++) d[l] += ((x[a + i] || 0) - (x[a + i + l] || 0)) ** 2; sum += d[l]; c[l] = sum ? d[l] * l / sum : 1; }
  for (let l = 6; l < L; l++) if (c[l] < 0.75 && c[l] <= c[l - 1] && c[l] < c[l + 1]) { const q = c[l - 1] - 2 * c[l] + c[l + 1]; out.push({ f: RATE / (l + (q > 0 ? (c[l - 1] - c[l + 1]) / 2 / q : 0)), clear: 1 - c[l] }); }
  return out.sort((a, b) => b.clear - a.clear || b.f - a.f).slice(0, most);
}
function partial(x, middle, f) {                    // amplitude of a sine of f there
  let c = 0, s = 0; const W = 700, m = Math.round(middle), t = 2 * Math.PI * f / RATE;
  for (let i = -W; i < W; i++) { const v = (x[m + i] || 0) * (0.5 + 0.5 * Math.cos(Math.PI * i / W)); c += v * Math.cos(t * i); s += v * Math.sin(t * i); }
  return Math.hypot(c, s) / W;
}
function exact(x, middle, p) {                      // a pitch as a lag is rough and may be a fraction of the true one: the partials decide
  if (!p.f || p.clear < 0.6) return p;
  const a = Array.from({ length: 12 }, (_, k) => partial(x, middle, p.f * (k + 1)) ** 2), all = sum(a) + 1e-20; let m = 1;
  for (const k of [2, 3, 4, 5, 6]) if (sum(a.filter((_, i) => (i + 1) % k === 0)) > 0.98 * all) m = k;
  let f = p.f * m, most = -1, g = f;
  for (const wide of [0.03, 0.006]) { const mid = g; for (let i = -6; i <= 6; i++) { const q = mid * (1 + wide * i / 6), v = partial(x, middle, q) + partial(x, middle, 2 * q) * 0.5 + partial(x, middle, 3 * q) * 0.5; if (v > most) { most = v; g = q; } } }
  return { f: g, clear: p.clear };
}
function pitch(x, middle) {                         // the one that is heard: the highest of those that are about as clear
  const l = pitches(x, middle, 8); if (!l.length) return { f: 0, clear: 0 };
  return exact(x, middle, l.filter(p => p.clear > l[0].clear - (p.f > 1500 ? 0.3 : 0.08)).sort((a, b) => b.f - a.f)[0]);
}
const middle = t => (t + 0.5) / FPS * RATE;

// ---- fit.  A setting: { p: period, d: duty, v, n: kind of noise, w: its volume }
const NONE = new Float64Array(BANDS);
function bandsOf(s) { const a = s.v ? pulse(s.p, s.d) : NONE, b = s.w ? noiseBands()[s.n] : NONE, i = (s.v / 15) ** 2, j = (s.w / 15) ** 2; return a.map((v, k) => v * i + b[k] * j); }
let steady = false, voiced = false, rumble = false, buzz = false, shape = null;   // of the sound being fitted: a tone; at least half of one; the duty of each period, if a tone
// one channel rather than two; metal noise only if it must be; no hiss under a clear tone, though it would fill the
// gaps between the partials and so look nearer
const taste = s => (s.v && s.w ? 0.5 : 0) + (s.w && s.n > 15 ? 0.8 : 0) + (steady && s.w ? 99 : 0);
function best(targets, periods) {                   // the setting nearest to all of these frames together
  const pure = buzz && periods.length > 0, cost = s => { if (pure && s.w) return 1e9; const b = bandsOf(s); let e = 0; for (const t of targets) e += distance(t, b); return e + taste(s) * targets.length; };
  let win = { p: 0, d: 2, v: 0, n: 0, w: 0 }, least = cost(win);
  const see = s => { const e = cost(s); if (e < least) { least = e; win = s; return true; } return false; };
  const pulses = periods.flatMap(p => (steady ? [shape.get(p) ?? shape.get(periods[0])] : [0, 1, 2]).map(d => ({ p, d }))), kinds = noiseBands().map((_, n) => n);
  for (const n of kinds) for (let w = 1; w < 16; w += 2) see({ p: 0, d: 2, v: 0, n, w });
  const near = [win.n, win.n - 1, win.n + 1, win.n - 2, win.n + 2].filter(n => n >= 0 && n < 16);
  for (const q of pulses) for (let v = 1; v < 16; v += 2) see({ ...q, v, n: 0, w: 0 });
  const alone = { ...win };
  for (const q of pulses) for (const n of new Set([...near, 1, 3, 5, 8, 10, 12, 14])) for (let v = 2; v < 16; v += 4) for (let w = 1; w < 16; w += 4) see({ ...q, v, n, w });
  for (let again = true; again;) {                  // and down the hill from there
    again = false; const s = { ...win };
    for (const c of [{ v: s.v + 1 }, { v: s.v - 1 }, { w: s.w + 1 }, { w: s.w - 1 }, { v: s.v + 1, w: s.w - 1 }, { v: s.v - 1, w: s.w + 1 }, { n: s.n + 1 }, { n: s.n - 1 }, { v: 0 }, { w: 0 }]) {
      const q = { ...s, ...c }; if (q.v < 0 || q.v > 15 || q.w < 0 || q.w > 15 || q.n < 0 || q.n > 31 || (q.n > 15) !== (s.n > 15)) continue;
      if (see(q)) again = true;
    }
  }
  return { ...win, cost: least };
}
const toPeriod = f => Math.round(HZ / 16 / f) - 1, usable = p => p >= 8 && p < 2048;
function track(x, T) {                              // one steady pitch line: clear frames, no octave leaps that last a frame
  const c = Array.from({ length: T }, (_, t) => [...pitches(x, middle(t), 6), { f: 0, clear: 0 }]), top = c.map(l => Math.max(...l.map(p => p.clear)));
  const price = (p, t) => p.f ? (top[t] - p.clear) * 6 - 0.25 * Math.log2(p.f / 100) : top[t] * 2;
  let old = c[0].map(p => ({ e: price(p, 0), l: [p] }));
  for (let t = 1; t < T; t++) old = c[t].map(p => { let b = null; for (const o of old) { const q = o.l[o.l.length - 1], j = p.f && q.f ? Math.min(1, Math.abs(Math.log2(p.f / q.f)) * 1.2) : 0.4, e = o.e + j + price(p, t); if (!b || e < b.e) b = { e, l: [o, p] }; } return { e: b.e, l: [...b.l[0].l, p] }; });
  return old.sort((a, b) => a.e - b.e)[0].l.map((p, t) => exact(x, middle(t), p));
}
// A buzz is a pulse train that slides through the lowest pitches. Where it is too slow to be found as a pitch, the slide goes on.
function slide(line) {
  for (const l of [line, [...line].reverse()]) for (let t = l.length - 9; t >= 0; t--) if (l[t].clear <= 0.5 && l[t + 1].clear > 0.8 && l[t + 8].clear > 0.8) {
    const f = l[t + 1].f * (l[t + 1].f / l[t + 8].f) ** (1 / 7); if (f >= 55 && f < 150) l[t] = Object.assign(l[t], { f, clear: 0.81 });
  }
}
function fitOnce(x, line, trim = 1) {
  const T = Math.max(1, Math.round(x.length / RATE * FPS)); let target = Array.from({ length: T }, (_, t) => bandsAt(x, middle(t)).map(v => v * GAIN * GAIN * trim * trim));
  if (!steady && T > 20) target = target.map((b, t) => {      // a long noise: the flicker of its colour is chance, its loudness is not
    const near = target.slice(Math.max(0, t - 3), t + 4), all = b.map((_, k) => near.reduce((s, n) => s + n[k], 0)), g = sum(b) / (sum(all) + 1e-20);
    return all.map(v => v * g);
  });
  if (rumble) for (let k = 0; k < 2; k++) {
    const p = target.map(sum), q = p.map((v, t) => t < 2 || t > T - 2 ? v : (p[t - 1] + 2 * v + p[t + 1]) / 4);
    target = target.map((b, t) => b.map(v => v * q[t] / (p[t] + 1e-20)));
  }
  if (process.env.SHOW) console.log(steady, line.map(p => `${p.f.toFixed(0)}:${p.clear.toFixed(2)}`).join(' '));
  const periods = line.map(p => { const q = p.f && voiced && p.clear > 0.5 ? toPeriod(p.f) : -1; return usable(q) ? [q] : []; });
  let runs = target.map((b, t) => { const s = best([b], periods[t]); return { from: t, to: t + 1, s, cost: s.cost }; });
  for (;;) {                                        // join the two neighbours that lose least
    let win = null;
    for (let i = 0; i + 1 < runs.length; i++) {
      const a = runs[i], b = runs[i + 1]; a.with ||= {};
      if (a.with.b !== b) {
        const all = [...new Set([a.s, b.s].filter(s => s.v).map(s => s.p))], leap = all.length > 1 && Math.abs(12 * Math.log2((all[0] + 1) / (all[1] + 1))) > 0.7;
        const t = target.slice(a.from, b.to), mid = all.length > 1 ? [...all, Math.round((all[0] + all[1]) / 2)] : all, one = !steady || all.length < 2 || shape.get(all[0]) === shape.get(all[1]), s = leap || !one ? { cost: 1e9 } : best(t, mid);
        a.with = { b, s, loss: s.cost - a.cost - b.cost };
      }
      if (!win || a.with.loss < win.a.with.loss) win = { i, a, b };
    }
    if (!win || win.a.with.loss > JOIN * (win.b.to - win.a.from)) break;
    runs.splice(win.i, 2, { from: win.a.from, to: win.b.to, s: win.a.with.s, cost: win.a.with.s.cost });
  }
  for (const r of runs) if (!r.s.v && r.s.w === 1 && r.s.n < 4) r.s = { ...r.s, w: 0 };      // a lone tick of hiss at the edge of silence
  while (runs.length > 1 && !runs[runs.length - 1].s.v && !runs[runs.length - 1].s.w) runs.pop();
  const got = runs.flatMap(r => Array(r.to - r.from).fill(dB(sum(bandsOf(r.s))))), want = target.map(b => dB(sum(b))), top = want.indexOf(Math.max(...want));
  return { runs, short: want[top] - (got[top] ?? -70) };
}
function dutyLine(x, line) {                        // the duty whose partials are most like the sound's, seldom changed
  const cost = line.map((p, t) => {
    if (!p.f) return [0, 0, 0];
    const m = middle(t), a = Array.from({ length: 8 }, (_, k) => p.f * (k + 1) < 16000 ? partial(x, m, p.f * (k + 1)) : 0), low = v => Math.max(-28, 20 * Math.log10(v + 1e-9));
    return [0.125, 0.25, 0.5].map(d => {
      const b = a.map((_, k) => Math.abs(Math.sin(Math.PI * (k + 1) * d)) / (k + 1)), n = Math.max(...a), q = Math.max(...b);
      return a.reduce((s, v, k) => s + (v ? Math.abs(low(v / n) - low(b[k] / q)) / Math.sqrt(k + 1) : 0), 0) * Math.sqrt(n);
    });
  });
  let old = cost[0].map((e, d) => ({ e, l: [d] })); const turn = cost.reduce((s, c) => s + Math.min(...c), 0) / cost.length * 1.5;
  for (let t = 1; t < cost.length; t++) old = cost[t].map((e, d) => { const b = old.map((o, q) => ({ e: o.e + (q === d ? 0 : turn), l: o.l })).sort((a, b) => a.e - b.e)[0]; return { e: b.e + e, l: [...b.l, d] }; });
  return old.sort((a, b) => a.e - b.e)[0].l;
}
function fit(x) {
  const T = Math.max(1, Math.round(x.length / RATE * FPS)), line = track(x, T); let a = 0, b = 0;
  line.forEach((p, t) => { const w = Math.sqrt(sum(bandsAt(x, middle(t)))); a += w * p.clear; b += w; });
  steady = a / b > 0.75; voiced = a / b > 0.42; if (process.env.SHOW) console.log((a / b).toFixed(2));
  shape = new Map(); if (steady) dutyLine(x, line).forEach((d, t) => { if (line[t].f) shape.set(toPeriod(line[t].f), d); });
  if (buzz) { voiced = true; slide(line); }
  const { runs, short } = fitOnce(x, line);
  // a tone louder than the console can: quieter as a whole (4 dB at most) rather than flat at the top
  return steady && short > 2 ? fitOnce(x, line, 10 ** (-Math.min(6, short) * 0.7 / 20)).runs : runs;
}
const hex = v => v.toString(16).toUpperCase().padStart(2, '0'), DUTY = ['12%', '25%', '50%', '75%'];
function text(name, runs, priority) {
  let last = 0x08; const rows = runs.map(({ from, to, s }) => {
    const hi = s.v ? 8 | s.p >> 8 : last; last = hi;
    const said = [s.v && `${Math.round(HZ / 16 / (s.p + 1))} Hz, ${DUTY[s.d]}, ${s.v}`, s.w && `noise ${s.n & 15}${s.n > 15 ? ' metal' : ''}, ${s.w}`].filter(Boolean).join('; ') || 'silence';
    return `${String(to - from).padStart(3)}  ${[s.v ? s.d << 6 | 0x30 | s.v : 0x30, s.v ? s.p & 255 : 0, hi, 0x30 | s.w, s.w ? s.n & 15 | (s.n & 16) << 3 : 0].map(hex).join('  ')}   # ${said}`;
  });
  return `# ${name}: after the original's recording. First made by sounds/fit.js; edit freely.\n# frames  $4000  $4002  $4003  $400C  $400E\npriority ${priority}\n${rows.join('\n')}\n`;
}

// ---- compare
function render(steps, tail = 3, resetAlways = true) {
  const apu = machine(RATE), parts = []; let i = 0, hi = -1;
  for (const [n, a, b, c, d, e] of steps) {
    apu.write(0x4000, a); apu.write(0x4002, b); if (resetAlways || c !== hi) apu.write(0x4003, c); hi = c;
    apu.write(0x400c, d); apu.write(0x400e, e); apu.write(0x400f, e);
    for (let k = 0; k < n; k++) parts.push(frame(apu, i++));
  }
  apu.write(0x4000, 0x30); apu.write(0x400c, 0x30); for (let k = 0; k < tail; k++) parts.push(frame(apu, i++));
  return concat(parts);
}
const sum = a => a.reduce((s, v) => s + v, 0);
function measure(x, y, T) {
  const m = { far: 0, tones: 0, cents: [], attack: [0, 0], centre: 0 }, A = [], B = []; let weight = 0;
  for (let t = 0; t < T; t++) {
    const a = bandsAt(x, middle(t)).map(v => v * GAIN * GAIN), b = bandsAt(y, middle(t)), w = Math.sqrt(sum(a)) + 1e-6; A.push(sum(a)); B.push(sum(b));
    m.far += w * distance(a, b); weight += w;
    const centre = z => sum(z.map((v, k) => v * k)) / (sum(z) + 1e-12); m.centre += w * (centre(b) - centre(a));
    const p = pitch(x, middle(t)), q = pitch(y, middle(t)); if (p.clear > 0.8 && sum(a) > 1e-6) { m.tones++; if (q.clear > 0.7) m.cents.push(Math.abs(1200 * Math.log2(p.f / q.f))); else m.cents.push(1200); }
  }
  m.far /= weight; m.centre /= weight; const ea = A.map(Math.sqrt), eb = B.map(Math.sqrt), ma = sum(ea) / T, mb = sum(eb) / T; let ab = 0, aa = 0, bb = 0;
  ea.forEach((v, t) => { ab += (v - ma) * (eb[t] - mb); aa += (v - ma) ** 2; bb += (eb[t] - mb) ** 2; });
  m.shape = ab / Math.sqrt(aa * bb + 1e-30); m.attack = [ea.indexOf(Math.max(...ea)), eb.indexOf(Math.max(...eb))]; m.level = dB(sum(B)) - dB(sum(A)); m.cents.sort((a, b) => a - b); return m;
}
function compare(name, x, steps) {
  const T = Math.max(1, Math.round(x.length / RATE * FPS)), long = steps.reduce((n, s) => n + s[0], 0), m = measure(x, render(steps), Math.max(T, long)), n = measure(x, render(steps, 3, false), Math.max(T, long));
  const mid = l => l.length ? Math.round(l[l.length >> 1]) : null;
  return { name, frames: `${long}/${T}`, steps: steps.length, far: +m.far.toFixed(2), shape: +m.shape.toFixed(2), attack: m.attack.reverse().join('/'), level: +m.level.toFixed(1), bands: +m.centre.toFixed(1), tones: m.tones, cents: mid(m.cents), wrong: m.cents.filter(c => c > 100).length, farHeld: +n.far.toFixed(2) };
}
if (require.main === module) {
  const [what, records, dir, ...some] = process.argv.slice(2), names = some.length ? some : allNames;
  if (!dir || !['fit', 'compare'].includes(what)) throw Error('Usage: node sounds/fit.js fit|compare <recordings> <sounds dir> [names..]');
  const rows = [];
  for (const name of names) {
    const x = decodeAudio(path.join(records, name + '.wav'), RATE), file = path.join(dir, name + '.txt');
    if (what === 'fit') { const { priority } = parseEffect(fs.readFileSync(file, 'utf8'), name); rumble = RUMBLE.includes(name); buzz = BUZZ.includes(name); fs.writeFileSync(file, text(name, fit(x), priority)); }
    rows.push(compare(name, x, parseEffect(fs.readFileSync(file, 'utf8'), name).steps));
  }
  console.table(rows); const mean = k => (rows.reduce((s, r) => s + r[k], 0) / rows.length).toFixed(2);
  console.log(`mean: far ${mean('far')} dB, shape ${mean('shape')}; far if $4003 is written only when it changes ${mean('farHeld')} dB`);
}
module.exports = { bandsAt, distance, pitch, pitches, fit, render, compare, RATE, FPS, GAIN };
