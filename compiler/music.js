'use strict';
// Songs: text (sounds/<name>.song) -> bytes for the NES player, and the same player here for listening and tests.
//   node compiler/music.js build <sounds dir> <out dir> [wav dir]    every *.song -> <name>.bin, music.json, and WAVs
//
// The text. A step is a quarter of a beat, or what `beat` says. `#` followed by a space starts a comment.
//   title Cave            credit ..             tempo 120 (beats a minute)      loop 0 (bar to go back to)
//   beat 3                                      steps a beat, for songs in triplets. A bar has as many steps as its lines, up to 32
//   voice pulse2 duty 50 loud 11                voices: mmc1 mmc2 tri pulse2; duty 12 25 50 75
//   echo pulse2 mmc2 3 0.37 2                   repeats a voice in another one where that rests: steps later, strength, times
//   bar 4                                       then a line for each voice that plays, 16 steps or other:
//   pulse2  F#5  --  .  ..                      a note begins, goes on, silence; F#5:8 is as loud as 8, F#5~ dies away
//   drums   K . . . S KS H ...                  K: kick, S: snare, s: soft snare, KS, Ks: both at once, H: hi-hat. S, s and H are noise, for which effects go first
//   kick tri                                    before the bars: the kick is tri (a falling thump), noise, or both. With a snare it leaves the noise to it
// The bytes: build/sound-work/SONG-FORMAT.md, sounds/FORMAT.md.
const fs = require('node:fs'), path = require('node:path');
const { wav, renderMusicTick } = require('./sound-render');
const { midiOf } = require('./music-lib');
const HZ = 1789772.7272, FRAME = 29780.5, FPS = HZ / FRAME;
const VOICES = ['mmc1', 'mmc2', 'tri', 'pulse2'], BASE = [0x5000, 0x5004, 0x4008, 0x4004], REST = 63, HEAD = 78;
const VRUN = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 32, 48, 64, 128], BRUN = [1, 2, 3, 4, 8, 16, 48, 128];
const DRUM = { kick: 1, snare: 2, hat: 3, soft: 4 }, THUMP = [57, 50, 46, 44, 42, 40, 39, 38, 37, 36];       // the triangle's pitch in the frames of a thump
const DUTY = { 12: 0, 25: 1, 50: 2, 75: 3 };

// ---- text -> what each voice does in each frame
function parse(text, name = 'song') {
  const song = { title: name, tempo: 120, beat: 4, pluck: 8, loop: 0, level: 0, kick: 'tri', voices: {}, echoes: [], bars: [] }; let bar = null;
  for (const [i, raw] of text.split(/\r?\n/).entries()) {
    const f = raw.replace(/(^|\s)#(\s.*|$)/, '').trim().split(/\s+/).filter(Boolean), bad = why => { throw Error(`${name}:${i + 1}: ${why}`); };
    if (!f.length) continue;
    if (f[0] === 'title' || f[0] === 'credit') song[f[0]] = f.slice(1).join(' ');
    else if (['tempo', 'loop', 'level', 'beat', 'pluck'].includes(f[0])) { song[f[0]] = Number(f[1]); if (!(song[f[0]] >= 0)) bad('expected a number'); }
    else if (f[0] === 'kick') { song.kick = f[1]; if (!['tri', 'noise', 'both'].includes(f[1])) bad('the kick is tri, noise or both'); }
    else if (f[0] === 'voice') { const o = {}; for (let k = 2; k < f.length; k += 2) o[f[k]] = Number(f[k + 1]); if (!VOICES.includes(f[1]) || !(o.duty in DUTY) || !(o.loud > 0 && o.loud < 16)) bad('bad voice'); song.voices[f[1]] = o; }
    else if (f[0] === 'echo') { if (!VOICES.includes(f[1]) || !VOICES.includes(f[2])) bad('bad echo'); song.echoes.push({ from: f[1], to: f[2], steps: +f[3], gain: +f[4], times: +(f[5] || 1) }); }
    else if (f[0] === 'bar') { if (+f[1] !== song.bars.length) bad('bars are counted from 0'); song.bars.push(bar = {}), bar.steps = 0; }
    else if (VOICES.includes(f[0]) || f[0] === 'drums') {
      if (!bar || f.length > 33 || bar.steps && f.length !== bar.steps + 1 || bar[f[0]]) bad('expected as many steps as the other lines, once a bar'); bar.steps = f.length - 1;
      bar[f[0]] = f.slice(1).map(t => {
        if (t === '.' || t === '--') return t; if (f[0] === 'drums') return /^(K|S|s|H|KS|Ks)$/.test(t) ? t : bad('drums are K, S, s, KS, Ks and H');
        const pluck = t.endsWith('~'), [n, v] = t.replace('~', '').split(':'); if (v !== undefined && !(+v > 0 && +v < 16)) bad('loudness is 1 to 15'); return { p: midiOf(n), v: v && +v, pluck };
      });
    } else bad('what is ' + f[0] + '?');
  }
  if (!song.bars.length || song.loop >= song.bars.length) throw Error(name + ': no bars, or the loop is behind the end');
  let at = 0; for (const b of song.bars) { b.steps ||= 16; b.at = at; at += b.steps; } song.steps = at;
  return song;
}
function arrange(song) {                            // -> { frames, loop, tracks: per voice, per frame { p, d, v } or null }
  const steps = song.steps, at = s => Math.round(s * (60 / song.beat) / song.tempo * FPS), frames = at(steps), notes = {};
  for (const v of VOICES) {
    const l = notes[v] = []; let n = null, tied = false;
    song.bars.forEach((b, i) => (b[v] || Array(b.steps).fill('.')).forEach((t, k) => {
      const s = b.at + k; if (t === '--') { if (!n) throw Error(`bar ${i}, ${v}: -- without a note`); n.to = s + 1; return; }
      n = null; if (t !== '.') { if (!song.voices[v]) throw Error('no line "voice ' + v + '"'); l.push(n = { from: s, to: s + 1, p: t.p, v: t.v ?? song.voices[v].loud, pluck: t.pluck }); }
    }));
  }
  const busy = Object.fromEntries(VOICES.map(v => [v, new Uint8Array(steps)])), claim = (v, n) => busy[v].fill(1, n.from, n.to);
  for (const v of VOICES) for (const n of notes[v]) claim(v, n);
  const sounds = (v, p, s) => notes[v].some(n => !n.echo && n.p === p && n.from <= s && n.to > s);      // an echo of what still sounds would only beat with it
  for (const e of song.echoes) for (let k = 1; k <= e.times; k++) for (const n of notes[e.from].filter(n => !n.echo)) {
    const v = Math.round(n.v * e.gain ** k); if (v < 1) continue; let m = null;
    for (let s = n.from + k * e.steps; s < n.to + k * e.steps && s < steps; s++) { if (busy[e.to][s] || sounds(e.from, n.p, s)) { m = null; continue; } if (m) m.to++; else notes[e.to].push(m = { from: s, to: s + 1, p: n.p, v, echo: true }); }
    for (const q of notes[e.to]) if (q.echo) claim(e.to, q);
  }
  const tracks = VOICES.map((v, voice) => {
    const t = Array(frames).fill(null), d = v === 'tri' ? 0 : DUTY[song.voices[v]?.duty ?? 50], l = notes[v].sort((a, b) => a.from - b.from);
    l.forEach((n, i) => {
      const a = at(n.from), next = l[i + 1]; let b = at(n.to); if (next && next.from === n.to && next.p === n.p) b--;      // struck again: a frame of silence before
      const late = 1 + voice % 3 * 2;                 // so that the voices do not all write in the same frame
      for (let f = a; f < b; f++) t[f] = { p: n.p, d, v: !n.pluck || v === 'tri' ? n.v : Math.max(Math.min(n.v, 2), Math.round(n.v * 0.7 ** Math.floor((f - a + song.pluck - late) / song.pluck))), start: f === a };
    });
    return t;
  });
  const drums = song.bars.some(b => b.drums) ? new Uint8Array(frames) : null;      // what begins in each frame
  song.bars.forEach((b, i) => (b.drums || []).forEach((t, k) => {
    if (t === '.' || t === '--') return; const a = at(b.at + k), kick = t[0] === 'K'; drums[a] = t.endsWith('S') ? DRUM.snare : t.endsWith('s') ? DRUM.soft : t === 'H' ? DRUM.hat : song.kick === 'tri' ? 0 : DRUM.kick;
    if (!kick || song.kick === 'noise') return; const tri = tracks[2], free = !tri[a];
    for (let f = 0; f < (free ? THUMP.length : 2) && a + f < frames; f++) { if (free && tri[a + f]) break; tri[a + f] = { p: THUMP[f], d: 0, v: 15, start: !f }; }
  }));
  return { frames, loop: at(song.bars[song.loop].at), level: song.level, tracks, drums };
}

// ---- frames -> bytes
function runs(values, loop) {                       // [value, length]; one begins at the loop frame
  const out = []; values.forEach((v, i) => { const l = out[out.length - 1]; if (l && l[0] === v && i !== loop) l[1]++; else out.push([v, 1]); }); return out;
}
function split(n, lengths) {                        // fewest table lengths that make n
  const best = [[]]; for (let i = 1; i <= Math.min(n, 256); i++) { let b = null; lengths.forEach((l, k) => { if (l <= i && best[i - l] && (!b || best[i - l].length + 1 < b.length)) b = [k, ...best[i - l]]; }); best.push(b); }
  const out = []; const top = lengths.length - 1; while (n > 256) { out.push(top); n -= lengths[top]; } return out.concat(best[n]);
}
function encode({ frames, loop, level, tracks, drums }) {
  const all = tracks.flat().filter(Boolean).map(c => c.p), lo = Math.min(...all); if (Math.max(...all) - lo > 62) throw Error('the pitches span more than 62 semitones');
  if (frames > 65535) throw Error('too long');
  const rows = [], size = HEAD + (drums ? 6 : 0), head = Buffer.alloc(size); head[0] = lo; head[1] = level | (drums ? 128 : 0); head.writeUInt16LE(frames, 2); head.writeUInt16LE(loop, 4); let offset = size, row = 0;
  const add = (values, size, put) => {
    const bytes = []; let t = 0, start = offset, again = offset;
    for (const [v, n] of runs(values, loop)) { if (t === loop) again = offset + bytes.length; put(bytes, v, n); t += n; }
    if (loop > 0 && again === start) throw Error('no step at the loop'); [start, again, offset += bytes.length].forEach((o, i) => head.writeUInt16LE(o, 6 + row * 6 + i * 2)); rows.push(Buffer.from(bytes)); row++;
  };
  for (const track of tracks) {
    let id = 0, last = REST; const keep = track.map(c => { if (c) { if (c.start) id++; last = c.p - lo | c.d << 6; } return c ? `${last},${id}` : null; });      // equal pitches of two notes stay two steps
    // a silent voice keeps its pitch: loudness 0 is enough, but the triangle and long silence say rest
    add(keep.map((k, i) => k ?? 'rest'), 2, (b, v, n) => { const q = v === 'rest' ? REST : +v.split(',')[0]; for (; n > 0; n -= 255) b.push(Math.min(255, n), q); });
    add(track.map(c => c ? c.v : 0), 1, (b, v, n) => { for (const k of split(n, VRUN)) b.push(v | k << 4); });
    add(track.map(() => 16), 1, (b, v, n) => { for (const k of split(n, BRUN)) b.push(v | k << 5); });
  }
  if (drums) {                                      // every drum begins a step; the time after it, if long, goes on in steps without one
    let n = 0; const beats = Array.from(drums, d => { if (d) n++; return d + ',' + n; });
    add(beats, 2, (b, v, len) => { let d = +v.split(',')[0]; for (; len > 0; len -= 255) { b.push(Math.min(255, len), d); d = 0; } });
  }
  return Buffer.concat([head, ...rows]);
}
function decodeSong(bin) {                          // bytes -> { frames, loop, level, lo, drums, bin, channels: [{ name, pitch, loud, bend, starts }] }
  const frames = bin.readUInt16LE(2), loop = bin.readUInt16LE(4), channels = VOICES.map((name, v) => {
    const c = { name, pitch: new Uint8Array(frames), loud: new Uint8Array(frames), bend: new Uint8Array(frames), starts: new Uint8Array(frames) };
    [c.pitch, c.loud, c.bend].forEach((out, k) => {
      const [a, again, b] = [0, 2, 4].map(o => bin.readUInt16LE(6 + (v * 3 + k) * 6 + o)); let t = 0, met = false;
      for (let i = a; i < b;) {
        if (i === again) { if (t !== loop) throw Error(`${name}: row ${k} loops at frame ${t}, not ${loop}`); met = true; }
        let n, x; if (k) { x = bin[i] & (k === 1 ? 15 : 31); n = k === 1 ? VRUN[bin[i] >> 4] : BRUN[bin[i] >> 5]; i++; } else { n = bin[i]; x = bin[i + 1]; c.starts[t] = 1; i += 2; }
        out.fill(x, t, t + n); t += n;
      }
      if (t !== frames || !met) throw Error(`${name}: row ${k} has ${t} frames of ${frames}, or no loop step`);
    });
    return c;
  });
  let drums = null;
  if (bin[1] & 128) {
    drums = new Uint8Array(frames); const [a, again, b] = [78, 80, 82].map(o => bin.readUInt16LE(o)); let t = 0, met = false;
    for (let i = a; i < b; i += 2) { if (i === again) met = t === loop; drums[t] = bin[i + 1]; t += bin[i]; }
    if (t !== frames || !met) throw Error(`the drum row has ${t} frames of ${frames}, or no loop step`);
  }
  return { frames, loop, level: bin[1] & 127, lo: bin[0], channels, drums, bin };
}

// ---- what the notes write, before the cartridge's player spreads the voices and leaves out what does not change
const hz = u => 440 * 2 ** ((u / 32 - 69) / 12), pulsePeriod = u => Math.max(0, Math.min(2047, Math.round(HZ / 16 / hz(u)) - 1)), triPeriod = u => Math.max(0, Math.min(2047, Math.round(HZ / 32 / hz(u)) - 1));
const periodTable = (from, to) => Uint16Array.from({ length: to - from }, (_, i) => pulsePeriod(from + i));      // of pitches in 1/32 semitones
function begin(song) { return { high: [-1, -1, -1, -1], on: false, writes: [[0x5015, 3], [0x4005, 8], [0x4011, song.level]] }; }
function writes(song, frame, state) {               // of one frame; `state` from begin(), and forward only. Without it: played from the start
  if (!state) { state = begin(song); for (let f = 0; f < frame; f++) writes(song, f, state); }
  const out = [], f = frame;
  song.channels.forEach((c, v) => {
    const x = c.pitch[f], p = x & 63, loud = c.loud[f], base = BASE[v], u = (song.lo + p) * 32 + (c.bend[f] - 16) * 2;
    if (p === REST || !loud) { if (v === 2) { out.push([0x4008, 0x80]); state.on = false; } else out.push([base, 0x30]); return; }
    if (v === 2) {
      const t = triPeriod(u); out.push([0x4008, 0xff], [0x400a, t & 255]);
      if (c.starts[f] || !state.on || t >> 8 !== state.high[2]) out.push([0x400b, t >> 8 | 8]); state.high[2] = t >> 8; state.on = true; return;
    }
    const t = pulsePeriod(u); out.push([base, (x & 0xc0) | 0x30 | loud], [base + 2, t & 255]);
    if (t >> 8 !== state.high[v]) { out.push([base + 3, t >> 8 | 8]); state.high[v] = t >> 8; }
  });
  return out;
}
// As the cartridge plays it, drums too. One bit of the mask for each voice, the fifth is the drums.
const renderSong = (song, rate = 22050, mask = 31, count = song.frames) => renderMusicTick(song.bin, rate, mask, count);
function build(dir, out, wavs) {
  const about = {}; fs.mkdirSync(out, { recursive: true });
  for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.song')).sort()) {
    const name = path.basename(file, '.song'), text = parse(fs.readFileSync(path.join(dir, file), 'utf8'), name), song = arrange(text), bin = encode(song), back = decodeSong(bin);
    back.channels.forEach((c, v) => song.tracks[v].forEach((t, f) => { const p = c.pitch[f] & 63; if ((t && c.loud[f] ? p + back.lo : null) !== (t ? t.p : null) || (t ? t.v : 0) !== c.loud[f]) throw Error(`${name}: ${c.name} differs after decoding at frame ${f}`); }));
    if (song.drums && Buffer.compare(Buffer.from(song.drums), Buffer.from(back.drums))) throw Error(name + ': the drums differ after decoding');
    fs.writeFileSync(path.join(out, name + '.bin'), bin); about[name] = { title: text.title, credit: text.credit, bytes: bin.length, frames: song.frames, loop: song.loop };
    if (wavs) { fs.mkdirSync(wavs, { recursive: true }); fs.writeFileSync(path.join(wavs, name + '.wav'), wav(renderSong(back, 44100), 44100)); }
    console.log(`${name}: ${bin.length} bytes, ${song.frames} frames (${(song.frames / FPS).toFixed(2)} s), loop at ${song.loop}, ${song.drums ? song.drums.filter(Boolean).length : 0} drums on noise`);
  }
  fs.writeFileSync(path.join(out, 'music.json'), JSON.stringify(about, null, 2) + '\n');
}
if (require.main === module) {
  const [what, dir, out, wavs] = process.argv.slice(2); if (what !== 'build' || !out) throw Error('Usage: node compiler/music.js build <sounds dir> <out dir> [wav dir]');
  build(dir, out, wavs);
}
module.exports = { parse, arrange, encode, decodeSong, renderSong, begin, writes, periodTable, build, VOICES, FPS };
