'use strict';
const { spawnSync } = require('node:child_process');
const { metrics } = require('./sound-render');
const RATE = 22050;

function decodeAudio(file, rate = RATE) {
  const result = spawnSync('ffmpeg', ['-nostdin','-v','error','-threads','1','-i',file,
    '-ac','1','-ar',String(rate),'-f','f32le','pipe:1'], { maxBuffer: 64 * 1024 * 1024, timeout: 15000 });
  if (result.error || result.status !== 0) throw Error(`Audio decode failed for ${file}: ${result.error ?? result.stderr}`);
  const { stdout } = result;
  if (stdout.length % 4) throw Error('Incomplete float audio');
  return new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.length));
}
function envelope(samples, rate = RATE, seconds = 0.01) {
  const size = Math.round(rate * seconds), energies = [];
  for (let at = 0; at < samples.length; at += size) {
    let sum = 0;
    const n = Math.min(size, samples.length - at);
    for (let i = 0; i < n; i++) sum += samples[at + i] ** 2;
    energies.push(Math.sqrt(sum / n));
  }
  return energies;
}
function describe(samples, rate = RATE) {
  const levels = envelope(samples, rate);
  const max = Math.max(...levels);
  const attack = levels.indexOf(max) * 0.01;
  let changes = 0;
  for (let i = 1; i < samples.length; i++) if ((samples[i] >= 0) !== (samples[i - 1] >= 0)) changes++;
  return { ...metrics(samples, rate), peakWindowSeconds: attack,
    zeroCrossingsPerSecond: changes * rate / samples.length };
}
module.exports = { RATE, decodeAudio, envelope, describe };
