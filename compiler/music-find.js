'use strict';
// What sounds when in a recording of a song that keeps strict time.
//   activity(x, tempo, bars)  takes the spectrum apart (non-negative matrix factorisation, Kullback-Leibler) into
//   draft(a, options)         a first text for sounds/<name>.song, to be corrected by hand
//   node compiler/music-find.js <recording> <cave|title> <tempo> <bars>   prints it
//     tones, one atom for each kind of sound and pitch, and a few free atoms for drums. PER values a step (16th).
// The kinds are starting points; the strengths of the partials are then learned, one profile a kind.
const { RATE, Scale, midiHz, nameOf, decode } = require('./music-lib');
const PER = 6;
// from, to: pitches; partials: amplitudes at the start
const KINDS = {
  cave: [
    { name: 'bass', from: 26, to: 57, partials: [1, 0.4, 0.2, 0.08, 0.04, 0.03, 0.02, 0.02] },
    { name: 'pad', from: 50, to: 76, partials: [1, 0.05, 0.6, 0.03, 0.12, 0.03, 0.05, 0.02, 0.03] },
    { name: 'lead', from: 58, to: 92, partials: [1, 0.03, 0.2, 0.02, 0.16, 0.02, 0.05] },
  ],
};
for (const name of ['title', 'lush', 'ice', 'temple', 'boss', 'credits', 'victory']) KINDS[name] = KINDS.cave;
function activity(x, tempo, bars, kinds, { rounds = 45, width = 16, log = () => {} } = {}) {   // width: steps a bar; a step is 15 / tempo seconds
  const sc = new Scale({ lo: 24, hi: 112, per: 3 }), step = 60 / tempo / 4, T = bars * width * PER, B = sc.bins;
  const V = Array.from({ length: T }, (_, t) => sc.frame(x, (t + 0.5) * step / PER * RATE));
  const sines = new Map(), sine = m => {             // spectrum of a sine of pitch m, to a sixth of a semitone
    const k = Math.round(m * 6);
    if (!sines.has(k)) { const f = midiHz(k / 6), y = Float32Array.from({ length: 8192 }, (_, i) => Math.sin(2 * Math.PI * f * i / RATE)), s = sc.frame(y, 4096); sines.set(k, [...s.keys()].filter(b => s[b] > 0.02).map(b => [b, s[b]])); }
    return sines.get(k);
  };
  const atoms = kinds.flatMap((k, i) => Array.from({ length: k.to - k.from + 1 }, (_, j) => ({ kind: i, p: k.from + j }))), profiles = kinds.map(k => [...k.partials]);
  const build = a => {                              // an atom from its kind's profile; `parts` says whose partial each bin is
    a.w = []; a.parts = []; const at = new Map(); let all = 0;
    profiles[a.kind].forEach((g, h) => { const m = a.p + 12 * Math.log2(h + 1); if (m > sc.hi - 1) return; for (const [b, v] of sine(m)) { at.set(b, (at.get(b) || 0) + g * v); all += g * v; a.parts.push([h, b, v]); } });
    a.bins = [...at.keys()]; a.w = a.bins.map(b => at.get(b) / all); a.all = all;
  };
  atoms.forEach(build);
  for (let i = 0; i < 6; i++) {                     // drums: a falling thump, noise low, middle and high
    const bins = [...Array(B).keys()].filter(b => i < 3 ? b < 100 : b > 40), mid = [30, 50, 75, 100, 160, 230][i], wide = i < 3 ? 10 : 45;
    const w = bins.map(b => Math.exp(-(((b - mid) / wide) ** 2)) + 0.01), s = w.reduce((a, b) => a + b, 0); atoms.push({ drum: i, bins, w: w.map(v => v / s) });
  }
  const P = atoms.length, H = V.map(v => new Float64Array(P).fill(v.reduce((a, b) => a + b, 0) / P + 1e-9)), R = new Float64Array(B);
  for (let k = 0; k < rounds; k++) {
    const learn = k > 5 && k < rounds - 6, num = profiles.map(p => p.map(() => 0)), den = profiles.map(p => p.map(() => 0)), dn = atoms.map(a => a.drum >= 0 ? new Float64Array(a.bins.length) : null);
    let err = 0, all = 0;
    for (let t = 0; t < T; t++) {
      const h = H[t], v = V[t]; R.fill(1e-7);
      atoms.forEach((a, p) => { if (h[p] > 1e-8) a.bins.forEach((b, i) => { R[b] += h[p] * a.w[i]; }); });
      for (let b = 0; b < B; b++) { err += Math.abs(v[b] - R[b]); all += v[b]; R[b] = v[b] / R[b]; }
      atoms.forEach((a, p) => {
        if (h[p] <= 1e-8) return; let u = 0; a.bins.forEach((b, i) => { u += a.w[i] * R[b]; });
        if (learn) { if (dn[p]) a.bins.forEach((b, i) => { dn[p][i] += h[p] * a.w[i] * R[b]; }); else for (const [q, b, s] of a.parts) { const g = h[p] * s / a.all * profiles[a.kind][q]; num[a.kind][q] += g * R[b]; den[a.kind][q] += g; } }
        h[p] *= u ** 1.1;
      });
    }
    if (learn) {
      profiles.forEach((f, i) => { f.forEach((g, q) => { if (den[i][q]) f[q] = g * (num[i][q] / den[i][q]) ** 0.7; }); const m = f[0]; f.forEach((_, q) => { f[q] = Math.min(2, f[q] / m); }); });
      atoms.forEach((a, p) => { if (dn[p]) { const s = dn[p].reduce((x, y) => x + y, 0); if (s > 0) a.w = a.w.map((_, i) => dn[p][i] / s); } else build(a); });
    }
    if (k === rounds - 1) log(`not explained: ${(100 * err / all).toFixed(1)}% of the spectrum`);
  }
  profiles.forEach((f, i) => log(kinds[i].name + ' partials ' + f.map(v => v.toFixed(2)).join(' ')));
  return { atoms: atoms.map(({ kind, p, drum }) => ({ kind, p, drum })), H, V, sc, profiles };
}
// Levels a step: the middle of the step, a pitch's tone kinds together. The recording's own echo (steps later, strength)
// is taken off again, so that a note is written once.
function levels({ atoms, H }, { echo = [3, 0.37] } = {}) {
  const S = H.length / PER, wet = Array.from({ length: S }, () => ({ low: {}, high: {} })), dry = [];
  wet.forEach((o, s) => atoms.forEach((a, k) => { if (a.drum >= 0) return; let v = 0; for (let i = 2; i < 5; i++) v += H[s * PER + i][k] / 3; const q = a.kind ? o.high : o.low; q[a.p] = (q[a.p] || 0) + v; }));
  wet.forEach((o, s) => { const d = {}; for (const p in o.high) d[p] = o.high[p] - (echo && s >= echo[0] ? echo[1] * wet[s - echo[0]].high[p] : 0); dry.push(d); });
  return { S, wet, dry };
}
function draft(act, { width = 16, floor = 0.15, lead = 71, echo = [3, 0.37], low = [36, 50] } = {}) {
  const { S, wet, dry } = levels(act, { echo }), drum = act.atoms.length - 6, lines = { pulse2: [], mmc1: [], mmc2: [], tri: [], drums: [] };
  let held = {};                                    // pitch -> the level it began with
  const upper = Array.from({ length: S }, (_, s) => {
    const now = {}, h = wet[s].high, d = dry[s], bass = p => Math.max(wet[s].low[p] || 0, 0);
    for (const k in h) {
      const p = +k, begins = d[p] > floor && !(s && h[p] < 0.5 * h0(s, p)), stays = held[p] && h[p] > 0.6 * held[p]; if (!begins && !stays) continue;
      if (!stays) {                                 // partials of others: third, octave
        if (h[p - 19] > 1.4 * h[p] || h[p - 12] > 2.2 * h[p] || bass(p - 12) > 1.6 * h[p] || bass(p - 19) > 1.6 * h[p]) continue;
      }
      now[p] = { new: !stays || d[p] > 1.5 * held[p], v: h[p], first: stays ? held[p] : h[p] };
    }
    held = Object.fromEntries(Object.entries(now).map(([p, n]) => [p, n.first])); return now;
  });
  function h0(s, p) { return wet[s - 1].high[p] || 0; }
  const at = { pulse2: 0, mmc1: 0, mmc2: 0 }; let bass = 0;
  upper.forEach((now, s) => {
    const left = Object.keys(now).map(Number), got = {};
    for (const v in at) if (at[v] && now[at[v]] && !now[at[v]].new) { got[v] = at[v]; left.splice(left.indexOf(at[v]), 1); }
    left.sort((a, b) => now[b].v - now[a].v);
    for (const p of left) { const v = (p >= lead ? ['pulse2', 'mmc1', 'mmc2'] : ['mmc1', 'mmc2', 'pulse2']).find(v => !got[v]); if (v) got[v] = p; }
    for (const v in at) { const p = got[v] || 0; lines[v].push(!p ? '.' : p === at[v] && !now[p].new ? '--' : nameOf(p)); at[v] = p; }
    let best = 0, most = 0; const l = wet[s].low, h = wet[s].high;
    for (let p = low[0]; p <= low[1]; p++) { const oct = Math.min(0.35, (l[p + 12] || 0) + (h[p + 12] || 0)), v = (l[p] || 0) + 1.5 * oct; if ((l[p] || 0) > 0.12 && v > most) { most = v; best = p; } }
    if (most < 0.36) best = 0; lines.tri.push(!best ? '.' : best === bass ? '--' : nameOf(best)); bass = best;
    const mean = k => (act.H[s * PER + 1][drum + k] + act.H[s * PER + 2][drum + k] + act.H[s * PER + 3][drum + k]) / 3;
    lines.drums.push(mean(5) > 0.5 && mean(1) < 0.3 ? 'S' : mean(1) > 0.45 && mean(2) > 0.22 ? 'K' : '.');
  });
  let text = ''; for (let b = 0; b < S / width; b++) { text += `bar ${b}\n`; for (const v in lines) { const l = lines[v].slice(b * width, b * width + width); if (l.some(t => t !== '.')) text += v.padEnd(7) + l.map(t => t.padEnd(5)).join('').trimEnd() + '\n'; } }
  return text;
}
module.exports = { PER, KINDS, activity, levels, draft };
if (require.main === module) {
  const [file, kinds, tempo, bars, width = 16] = process.argv.slice(2); if (!KINDS[kinds] || !(+tempo > 0) || !(+bars > 0)) throw Error('Usage: node compiler/music-find.js <recording> <song> <tempo> <bars> [steps in a bar]');
  const [x] = decode(file); console.log(draft(activity(x, +tempo, +bars, KINDS[kinds], { log: t => console.error(t), width: +width }), { width: +width }));
}
