#!/usr/bin/env node
// Makes one page that plays a ROM, for Safari or any browser, also from file://
//   node player/build.js [rom.nes] [page.html] [game.sym]
//   default: build/engine/forth/hello.nes to build/nes.html
// The page embeds the supplied ROM. BATTERY_FROM can name a compatible predecessor ROM.
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const rom = path.resolve(process.argv[2] ?? root + '/build/engine/forth/hello.nes'), out = path.resolve(process.argv[3] ?? root + '/build/nes.html');
const data = fs.readFileSync(rom), source = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
require('./nes.js')(data);                                     // throws if it is no ROM for this player
let levels = null;
if (process.argv[4]) {
  const sym = new Map(fs.readFileSync(process.argv[4], 'latin1').trim().split('\n')
    .map(line => [line.slice(5), parseInt(line, 16)]));
  if (sym.has('WEB_LEVEL')) {
    const request = sym.get('WEB_LEVEL') - 0x6000, ready = sym.get('WEB_READY'), practice = sym.get('WEB_PRACTICE'), wish = sym.get('WISH');
    const seed = sym.get('HEAD') - 0x6000, hero = sym.get('HHERO') - 0x6000;
    if (!(request >= 0 && request < 0x2000 && wish >= 0 && wish < 0x800 && seed >= 0 && seed + 4 <= 0x2000 && hero >= 0 && hero < 0x2000 &&
          ready >= 0x60 && ready <= 0xFF && practice >= 0x60 && practice <= 0xFF && ready !== practice)) {
      throw Error('incomplete web level symbols');
    }
    levels = { request, ready, practice, wish, seed, hero };
  }
}
let batteryFrom = null;
if (process.env.BATTERY_FROM) {
  const previous = fs.readFileSync(process.env.BATTERY_FROM);
  require('./nes.js')(previous);
  if (!(data[6] & previous[6] & 2)) throw Error('battery migration requires two battery-backed cartridges');
  let hash = 0x811C9DC5;
  for (const byte of previous) hash = Math.imul(hash ^ byte, 0x01000193) >>> 0;
  batteryFrom = 'battery ' + hash.toString(16);
}
const parts = { NES: source('apu.js') + source('nes.js'), PAGE: source('page.js'), NAME: path.basename(rom).replace(/[^\w.-]/g, '_'), ROM: data.toString('base64'), LEVELS: JSON.stringify(levels), BATTERY_FROM: JSON.stringify(batteryFrom) };
if (/<\/script/i.test(parts.NES + parts.PAGE)) throw Error('a script holds "</script"');
fs.writeFileSync(out, source('page.html').replace(/\/\*(NES|PAGE|NAME|ROM|LEVELS|BATTERY_FROM)\*\//g, (_, k) => parts[k]));
console.log(`${out}: ${(fs.statSync(out).size / 1024).toFixed(0)} KB, with ${rom} of ${fs.statSync(rom).mtime.toLocaleString()}`);
