'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { cueNames, allNames } = require('./sound-catalog');

// A text row is a frame run followed by the five register values from the sound contract.
function parseEffect(text, name) {
  let priority;
  const steps = [];
  for (const [lineNo, line] of text.split(/\r?\n/).entries()) {
    const fields = line.replace(/#.*/, '').trim().split(/\s+/).filter(Boolean);
    if (!fields.length) continue;
    if (fields[0] === 'priority') {
      if (priority !== undefined || fields.length !== 2 || !/^\d+$/.test(fields[1])) throw Error(`${name}:${lineNo + 1}: bad priority`);
      priority = Number(fields[1]);
      continue;
    }
    if (fields.length !== 6 || !/^\d+$/.test(fields[0]) || fields.slice(1).some(f => !/^[\da-f]{2}$/i.test(f))) {
      throw Error(`${name}:${lineNo + 1}: expected frames and five two-digit hex bytes`);
    }
    const step = [Number(fields[0]), ...fields.slice(1).map(f => parseInt(f, 16))];
    if (step[0] < 1 || step[0] > 255) throw Error(`${name}:${lineNo + 1}: frame run out of range`);
    steps.push(step);
  }
  if (!steps.length || !Number.isInteger(priority) || priority < 0 || priority > 255) throw Error(`${name}: missing steps or invalid priority`);
  return { priority, steps, frames: steps.reduce((total, s) => total + s[0], 0) };
}
function compileEffects(dir, names = cueNames) {
  if (names.length > 255 || new Set(names).size !== names.length) throw Error('Invalid cue name list');
  const effects = {}, records = [];
  const header = Buffer.alloc(1 + names.length * 3);
  header[0] = names.length;
  let offset = header.length;
  for (const [i, name] of names.entries()) {
    const { priority, steps, frames } = parseEffect(fs.readFileSync(path.join(dir, `${name}.txt`), 'utf8'), name);
    const body = Buffer.from([...steps.flat(), 0]);
    if (offset + body.length > 65535) throw Error('Effect bank too large for 16-bit offsets');
    header.writeUInt16LE(offset, 1 + 3 * i);
    header[3 + 3 * i] = priority;
    effects[name] = { id: i + 1, priority, frames, offset };
    records.push(body);
    offset += body.length;
  }
  return { bin: Buffer.concat([header, ...records]), effects };
}
function decodeEffect(bin, id) {
  if (!Number.isInteger(id) || id < 1 || id > bin[0] || 1 + bin[0] * 3 > bin.length) throw Error(`Invalid effect id ${id}`);
  let offset = bin.readUInt16LE(1 + 3 * (id - 1));
  const steps = [], priority = bin[3 + 3 * (id - 1)];
  if (offset < 1 + bin[0] * 3) throw Error('Invalid effect offset');
  while (offset < bin.length && bin[offset]) {
    if (offset + 6 > bin.length) throw Error('Truncated effect');
    steps.push([...bin.subarray(offset, offset + 6)]);
    offset += 6;
  }
  if (offset === bin.length) throw Error('Missing effect terminator');
  return { steps, priority, frames: steps.reduce((sum, step) => sum + step[0], 0) };
}
if (require.main === module) {
  const [dir, out] = process.argv.slice(2);
  if (!dir || !out) throw Error('Usage: node compiler/sound.js <sounds dir> <out dir>');
  const { bin, effects } = compileEffects(dir), later = compileEffects(dir, allNames);
  if (later.bin.length > 8192) throw Error(`Effects of the later areas exceed 8 KB: ${later.bin.length}`);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'effects.bin'), bin);
  fs.writeFileSync(path.join(out, 'effects.json'), JSON.stringify(effects, null, 2) + '\n');
  // The same effects under the same IDs, then those of the later areas: a full bank to put in place of the mines' one.
  fs.writeFileSync(path.join(out, 'effects-later.bin'), later.bin);
  fs.writeFileSync(path.join(out, 'effects-later.json'), JSON.stringify(later.effects, null, 2) + '\n');
  console.log(`${Object.keys(effects).length} effects; ${bin.length} bytes, including ${1 + bin[0] * 3} directory bytes; with the later areas ${later.bin[0]} effects, ${later.bin.length} bytes`);
}
module.exports = { parseEffect, compileEffects, decodeEffect };
