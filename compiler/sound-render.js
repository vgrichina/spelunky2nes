'use strict';
const NesApu = require('../player/apu');
const HZ = 1789772.7272, CYCLES_PER_FRAME = 29780.5, FPS = HZ / CYCLES_PER_FRAME;
const VRUN = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 32, 48, 64, 128];
const BRUN = [1, 2, 3, 4, 8, 16, 48, 128];

function machine(rate) {
  const apu = new NesApu();
  apu.setRate(rate);
  apu.write(0x4015, 0x0f);
  apu.write(0x5015, 3);
  apu.write(0x4001, 8);
  apu.write(0x4005, 8);
  // Settle the DC filter of the idle DAC before recording.
  for (let i = 0; i < 8; i++) { apu.run(Math.round(CYCLES_PER_FRAME)); apu.take(); }
  return apu;
}
function frame(apu, index) {
  apu.run(Math.round((index + 1) * CYCLES_PER_FRAME) - Math.round(index * CYCLES_PER_FRAME));
  return apu.take();
}
function concat(parts) {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let pos = 0;
  for (const p of parts) { out.set(p, pos); pos += p.length; }
  return out;
}
// Register writes for the effect's frames, followed by the first silent frame.
// The high timer write resets pulse phase, so skip it when the byte is unchanged.
function* effectFrames(effect) {
  let lastHigh;
  for (const [duration, control, low, high, noise, period] of effect.steps) {
    const writes = [[0x4000, control], [0x4002, low]];
    if (high !== lastHigh) writes.push([0x4003, high]);
    lastHigh = high;
    writes.push([0x400c, noise], [0x400e, period], [0x400f, period]);
    yield writes;
    for (let i = 1; i < duration; i++) yield [];
  }
  yield [[0x4000, 0x30], [0x400c, 0x30]];
}
function renderEffect(effect, rate = 22050, tail = 3) {
  const apu = machine(rate), parts = [];
  const length = effect.steps.reduce((sum, step) => sum + step[0], 0) + tail;
  let index = 0;
  for (const writes of effectFrames(effect)) {
    for (const [addr, value] of writes) apu.write(addr, value);
    if (index < length) parts.push(frame(apu, index++));
  }
  while (index < length) parts.push(frame(apu, index++));
  return concat(parts);
}
// Reference for the forward 12-row song format. Independent of the 6502
// row pointers and timer table. Pause commands can hold the row state still.
function musicReference(bin) {
  const rows = Array.from({ length: 12 }, (_, i) => {
    const h = 6 + i * 6;
    return { at: bin.readUInt16LE(h), loop: bin.readUInt16LE(h + 2), end: bin.readUInt16LE(h + 4), left: 0, value: 0 };
  });
  const bases = [0x5000, 0x5004, 0x4008, 0x4004];
  const high = Array(4).fill(null);
  let first = true, triangleOn = false;
  const mute = () => {
    triangleOn = false;
    return [[0x5000, 0x30], [0x5004, 0x30], [0x4008, 0x80], [0x4004, 0x30]];
  };
  function next(attenuation = 0) {
    const writes = [];
    if (first) { writes.push([0x4011, bin[1]]); first = false; }
    const changed = rows.map((r, i) => {
      if (r.left > 0) { r.left--; return false; }
      if (r.at === r.end) r.at = r.loop;
      if (i % 3 === 0) { r.left = bin[r.at++]; r.value = bin[r.at++]; }
      else {
        r.value = bin[r.at++];
        r.left = i % 3 === 1 ? VRUN[r.value >> 4] : BRUN[r.value >> 5];
      }
      r.left--;
      return true;
    });
    for (const [i, base] of bases.entries()) {
      const pitch = rows[i * 3].value, volume = (rows[i * 3 + 1].value & 15) - attenuation;
      if ((pitch & 63) === 63 || volume <= 0) {
        writes.push([base, i === 2 ? 0x80 : 0x30]);
        if (i === 2) triangleOn = false;
        continue;
      }
      const midi = bin[0] + (pitch & 63) + ((rows[i * 3 + 2].value & 31) - 16) / 16;
      const period = Math.max(0, Math.min(2047, Math.round(HZ / (i === 2 ? 32 : 16) / (440 * 2 ** ((midi - 69) / 12))) - 1));
      const upper = period >> 8;
      writes.push([base, i === 2 ? 0xff : (pitch & 0xc0) | 0x30 | volume], [base + 2, period & 255]);
      if (upper !== high[i] || (i === 2 && (changed[i * 3] || !triangleOn))) {
        writes.push([base + 3, upper | 8]);
        high[i] = upper;
      }
      if (i === 2) triangleOn = true;
    }
    return writes;
  }
  return { next, mute };
}
function metrics(samples, rate) {
  let power = 0, peak = 0;
  for (const s of samples) { power += s * s; peak = Math.max(peak, Math.abs(s)); }
  return { seconds: samples.length / rate, peak, rms: Math.sqrt(power / samples.length) };
}
function waveform(samples, columns = 160) {
  const points = [];
  for (let i = 0; i < columns; i++) {
    const a = Math.floor(samples.length * i / columns), b = Math.floor(samples.length * (i + 1) / columns);
    let lo = 0, hi = 0;
    for (let j = a; j < b; j++) { lo = Math.min(lo, samples[j]); hi = Math.max(hi, samples[j]); }
    points.push([Number(lo.toFixed(4)), Number(hi.toFixed(4))]);
  }
  return points;
}
function wav(samples, rate) {
  const result = Buffer.alloc(44 + samples.length * 2);
  result.write('RIFF'); result.writeUInt32LE(result.length - 8, 4); result.write('WAVEfmt ', 8);
  result.writeUInt32LE(16, 16); result.writeUInt16LE(1, 20); result.writeUInt16LE(1, 22);
  result.writeUInt32LE(rate, 24); result.writeUInt32LE(2 * rate, 28); result.writeUInt16LE(2, 32); result.writeUInt16LE(16, 34);
  result.write('data', 36); result.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) result.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), 44 + 2 * i);
  return result;
}
module.exports = { HZ, FPS, VRUN, BRUN, machine, frame, concat, effectFrames, renderEffect, musicReference, metrics, waveform, wav };
