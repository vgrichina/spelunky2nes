'use strict';
// How near a song of ours is to the recording:   node compiler/music-check.js <song.bin> <recording> <tempo> [seconds of offset]
//   chroma  likeness (cosine) of the strengths of the 12 pitch classes in each step, 1 = the same; "chance" is the same measure
//           against another bar, to show what the key alone gives
//   pitch   the same with octaves, 28 to 100
//   onsets  steps where loudness jumps in both, of those in either (F measure); correlation of the jumps
const fs = require('node:fs'), { decode, Scale, onsets, RATE } = require('./music-lib'), { decodeSong, renderSong, FPS } = require('./music');
const cos = (a, b) => { let p = 0, q = 0, r = 0; for (let i = 0; i < a.length; i++) { p += a[i] * b[i]; q += a[i] ** 2; r += b[i] ** 2; } return p / Math.sqrt(q * r + 1e-20); };
function look(x, step, count) {
  const sc = new Scale({ lo: 28, hi: 100, per: 1 }), V = Array.from({ length: count }, (_, s) => sc.frame(x, (s + 0.5) * step * RATE).map(Math.sqrt));
  const chroma = V.map(v => { const c = new Float64Array(12); v.forEach((a, b) => { c[(b + 28) % 12] += a * a; }); const m = Math.min(...c); return c.map(z => z - m); });
  const per = 100, o = onsets(x, per), jump = Array.from({ length: count }, (_, s) => { let m = 0; for (let t = Math.round((s * step - 0.02) * per); t <= (s * step + 0.05) * per; t++) m = Math.max(m, o[t] || 0); return m; });
  return { V, chroma, jump };
}
function compare(song, x, tempo) {
  const step = 15 / tempo, bars = Math.min(Math.floor(song.frames / FPS / step / 16 + 0.01), Math.floor(x.length / RATE / step / 16 + 0.1)), n = bars * 16;
  const A = look(x, step, n), B = look(renderSong(song, RATE), step, n), mean = l => l.reduce((a, b) => a + b, 0) / l.length;
  const each = f => Array.from({ length: n }, (_, s) => f(s)), chroma = each(s => cos(A.chroma[s], B.chroma[s])), pitch = each(s => cos(A.V[s], B.V[s])), chance = each(s => cos(A.chroma[s], B.chroma[(s + (n > 80 ? 80 : n >> 1)) % n]));
  const limit = l => { const m = [...l].sort((a, b) => a - b); return m[Math.floor(n * 0.9)] * 0.4; }, la = limit(A.jump), lb = limit(B.jump); let both = 0, a = 0, b = 0;
  each(s => { const p = A.jump[s] > la, q = B.jump[s] > lb; a += p; b += q; both += p && q; });
  const ma = mean(A.jump), mb = mean(B.jump), corr = cos(A.jump.map(v => v - ma), B.jump.map(v => v - mb));
  return { chroma: mean(chroma), chance: mean(chance), pitch: mean(pitch), onsets: 2 * both / (a + b), both, a, b, corr, bars: Array.from({ length: bars }, (_, k) => [mean(chroma.slice(k * 16, k * 16 + 16)), mean(pitch.slice(k * 16, k * 16 + 16))]) };
}
if (require.main === module) {
  const [bin, record, tempo] = process.argv.slice(2); if (!(+tempo > 0)) throw Error('Usage: node compiler/music-check.js <song.bin> <recording> <tempo>');
  const r = compare(decodeSong(fs.readFileSync(bin)), decode(record)[0], +tempo), f = v => v.toFixed(3);
  console.log(`chroma ${f(r.chroma)} (chance ${f(r.chance)})  pitch ${f(r.pitch)}  onsets F ${f(r.onsets)} (${r.both} in both, ${r.a} in the recording, ${r.b} in ours), correlation ${f(r.corr)}`);
  r.bars.forEach((b, k) => { if (k % 4 === 0) process.stdout.write((k ? '\n' : '') + 'bars ' + String(k).padStart(2) + '- chroma/pitch '); process.stdout.write(` ${b[0].toFixed(2)}/${b[1].toFixed(2)}`); }); console.log();
}
module.exports = { compare };
