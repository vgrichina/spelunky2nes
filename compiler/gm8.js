'use strict';

// Extract the supplied executable's own data without running the executable.
// Layout and output conventions documented by build/orig/dump-reference.py.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const { encodePng } = require('./art-png');

const SHA256 = '56b913745d3507104ed851b46d1da1670c8474bc8a85dd576c1f0d1fbb907aa5';
class Reader {
  constructor(data, offset = 0) { this.data = data; this.offset = offset; }
  raw(n) {
    if (n < 0 || this.offset + n > this.data.length) throw Error('Truncated or invalid GM8 record');
    const bytes = this.data.subarray(this.offset, this.offset + n);
    this.offset += n;
    return bytes;
  }
  int() { return this.raw(4).readInt32LE(0); }
  block() { return this.raw(this.int()); }
  string() { return this.block().toString('latin1'); }
  ints(n) { return Array.from({ length: n }, () => this.int()); }
  skip(n) { this.raw(n); }
  skipInts(n) { this.skip(n * 4); }
  expect(value) {
    const actual = this.int();
    if (actual !== value) throw Error(`Expected ${value}, got ${actual}`);
  }
  list(read) {
    const count = this.int();
    if (count < 0) throw Error('Invalid list count');
    return Array.from({ length: count }, (_, i) => read(this, i));
  }
}

function decrypt(exe) {
  const r = new Reader(exe, 2000000);
  r.expect(1234321);
  r.expect(800);
  r.int(); // Debug flag.
  r.expect(800);
  zlib.inflateSync(r.block()); // Settings.
  r.string(); // DLL name.
  r.block(); // DLL bytes.
  const a = r.int(), b = r.int();
  r.skipInts(a);
  const swap = r.raw(256);
  r.skipInts(b);
  const data = Buffer.from(r.block());
  const inverse = new Uint8Array(256);
  for (let i = 0; i < 256; i++) inverse[swap[i]] = i;
  for (let i = data.length - 1; i > 0; i--) data[i] = inverse[data[i]] - data[i - 1] - i;
  for (let i = data.length - 1; i >= 0; i--) {
    const j = Math.max(0, i - swap[i & 255]);
    [data[i], data[j]] = [data[j], data[i]];
  }
  const out = new Reader(data);
  out.skipInts(out.int());
  out.skip(24); // Pro flag, game ID and GUID.
  return out;
}

function skipExtensions(r) {
  r.int(); // Version.
  r.list(ext => {
    ext.int(); ext.string(); ext.string();
    ext.list(file => {
      file.int(); file.string(); file.int(); file.string(); file.string();
      file.list(fn => {
        fn.int(); fn.string(); fn.string(); fn.skipInts(3 + 17 + 1);
      });
      file.list(constant => { constant.int(); constant.string(); constant.string(); });
    });
    ext.block();
  });
}

function assets(r, tag, read) {
  r.int(); // Version.
  const items = r.list((outer, id) => {
    const a = new Reader(zlib.inflateSync(outer.block()));
    return a.int() ? [id, read(a)] : null;
  }).filter(Boolean);
  console.log(`${tag}: ${items.length}`);
  return items;
}

function sound(a) {
  const name = a.string(); a.int();
  const kind = a.int(), ext = a.string(), file = a.string();
  const bytes = a.int() ? a.block().length : 0;
  return { name, kind, ext, file, bytes };
}
function sprite(a) {
  const name = a.string(); a.int();
  const ox = a.int(), oy = a.int();
  const frames = a.list(f => {
    f.int();
    return { w: f.int(), h: f.int(), pixels: f.block() };
  });
  const masks = [];
  if (frames.length) {
    const separate = a.int();
    for (let i = 0; i < (separate ? frames.length : 1); i++) {
      a.int();
      const w = a.int(), h = a.int();
      masks.push(a.ints(4));
      a.skip(4 * w * h);
    }
  }
  return { name, ox, oy, frames, masks };
}
function background(a) {
  const name = a.string(); a.skipInts(2);
  const w = a.int(), h = a.int();
  return { name, w, h, pixels: w * h ? a.block() : Buffer.alloc(0) };
}
function script(a) {
  const name = a.string(); a.int();
  return { name, code: a.string() };
}
function actions(a) {
  a.int();
  return a.list(r => {
    r.int();
    const lib = r.int(), id = r.int(), kind = r.int();
    r.skipInts(4);
    const fn = r.string(), code = r.string(), count = r.int();
    r.skipInts(r.int());
    const to = r.int(), rel = r.int();
    const args = r.list(arg => arg.string()).slice(0, count);
    const neg = r.int();
    return { lib, id, kind, fn, code, args, to, rel, neg };
  });
}
function timeline(a) {
  const name = a.string(); a.int();
  return { name, moments: a.list(r => [r.int(), actions(r)]) };
}
function object(a) {
  const name = a.string(); a.int();
  const [sprite, solid, visible, depth, persist, parent, mask] = a.ints(7);
  const events = {};
  const types = a.int() + 1;
  for (let type = 0; type < types; type++) {
    for (let sub = a.int(); sub !== -1; sub = a.int()) events[`${type}_${sub}`] = actions(a);
  }
  return { name, sprite, solid, visible, depth, persist, parent, mask, events };
}
function room(a) {
  const name = a.string(); a.int(); a.string();
  const [w, h, speed] = a.ints(3);
  a.skipInts(3);
  const code = a.string();
  a.list(r => r.skipInts(10)); a.int();
  const views = a.list(r => r.ints(14)).filter(v => v[0]);
  const inst = a.list(r => [...r.ints(4), r.string()]);
  const tiles = a.int();
  a.skipInts(tiles * 9);
  return { name, w, h, speed, code, views, inst, tiles };
}

function readExe(exe) {
  const hash = crypto.createHash('sha256').update(exe).digest('hex');
  if (hash !== SHA256) throw Error(`Unsupported executable SHA-256 ${hash}`);
  const r = decrypt(exe);
  skipExtensions(r);
  assets(r, 'triggers', a => { a.int(); return [a.string(), a.string(), a.int(), a.string()]; });
  r.int();
  const constants = r.list(a => [a.string(), a.string()]);
  const sounds = assets(r, 'sounds', sound);
  const sprites = assets(r, 'sprites', sprite);
  const backgrounds = assets(r, 'backgrounds', background);
  assets(r, 'paths', a => a.string());
  const scripts = assets(r, 'scripts', script);
  const fonts = assets(r, 'fonts', a => a.string());
  assets(r, 'timelines', timeline);
  const objects = assets(r, 'objects', object);
  const rooms = assets(r, 'rooms', room);
  return { constants, sounds, sprites, backgrounds, scripts, fonts, objects, rooms };
}

const values = list => list.map(([, value]) => value);
const noCR = code => code.replace(/\r/g, '');
const nameMap = list => new Map(list.map(([id, value]) => [id, value.name]));
function repr(s) {
  const quote = s.includes("'") && !s.includes('"') ? '"' : "'";
  return quote + s.replace(/\\/g, '\\\\').replace(/\r/g, '\\r').replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t').replaceAll(quote, '\\' + quote) + quote;
}
function objectText(o, sprites, objects) {
  let s = `// sprite ${sprites.get(o.sprite) ?? 'None'} parent ${objects.get(o.parent) ?? 'None'} solid ${o.solid} depth ${o.depth} persist ${o.persist}\n`;
  for (const [event, actions] of Object.entries(o.events)) {
    const collision = event.startsWith('4_') ? `with ${objects.get(Number(event.slice(2))) ?? '?'}` : '';
    s += `\n//// EVENT ${event} ${collision}\n`;
    for (const a of actions) {
      if (a.kind === 7) s += noCR(a.args[0]) + '\n';
      else {
        s += `// ACTION ${a.id} ${a.fn} [${a.args.map(repr).join(', ')}] rel=${a.rel} to=${a.to} not=${a.neg}`;
        if (a.args[0]?.includes('\n')) s += ' :: ' + noCR(a.args[0]);
        s += '\n';
      }
    }
  }
  return s;
}
// Preserve the reference dump's indent=0 and ASCII JSON convention.
function indexText(data) {
  return JSON.stringify(data, null, 1).replace(/^ +/gm, '')
    .replace(/[\u007f-\uffff]/g, char => '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'));
}
function writePicture(file, { w, h, pixels }) {
  if (!w || !h) return;
  if (pixels.length !== w * h * 4) throw Error(`Wrong picture length for ${file}`);
  const rgba = Buffer.from(pixels);
  for (let i = 0; i < rgba.length; i += 4) [rgba[i], rgba[i + 2]] = [rgba[i + 2], rgba[i]];
  fs.writeFileSync(file, encodePng({ w, h, data: rgba }, true));
}
function dump(data, out) {
  for (const dir of ['scripts', 'objects', 'sprites', 'backgrounds']) fs.mkdirSync(path.join(out, dir), { recursive: true });
  const sprites = nameMap(data.sprites), objects = nameMap(data.objects);
  for (const { name, code } of values(data.scripts)) fs.writeFileSync(path.join(out, 'scripts', name + '.gml'), noCR(code));
  for (const o of values(data.objects)) fs.writeFileSync(path.join(out, 'objects', o.name + '.gml'), objectText(o, sprites, objects));
  for (const s of values(data.sprites)) {
    for (const [i, f] of s.frames.entries()) writePicture(path.join(out, 'sprites', `${s.name}-${i}.png`), f);
  }
  for (const b of values(data.backgrounds)) writePicture(path.join(out, 'backgrounds', b.name + '.png'), b);
  const index = {
    sounds: values(data.sounds),
    sprites: values(data.sprites).map(s => ({ name: s.name, ox: s.ox, oy: s.oy, n: s.frames.length,
      w: s.frames[0]?.w ?? 0, h: s.frames[0]?.h ?? 0, mask: s.masks.slice(0, 1) })),
    backgrounds: values(data.backgrounds).map(({ name, w, h }) => ({ name, w, h })),
    rooms: values(data.rooms).map(m => ({ ...m, inst: m.inst.map(([x, y, o, , c]) => [x, y, objects.get(o) ?? null, c]) })),
    constants: data.constants,
    fonts: values(data.fonts),
  };
  fs.writeFileSync(path.join(out, 'index.json'), indexText(index));
}
if (require.main === module) {
  const [exe, out, ...extra] = process.argv.slice(2);
  if (!exe || !out || extra.length) {
    console.error('Usage: node compiler/gm8.js <Spelunky.exe> <outdir>');
    process.exitCode = 1;
  } else {
    try { dump(readExe(fs.readFileSync(exe)), out); }
    catch (error) { console.error(error.message); process.exitCode = 1; }
  }
}
module.exports = { SHA256, readExe, dump };
