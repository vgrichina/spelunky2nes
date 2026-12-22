#!/usr/bin/env node
// Makes one page that plays a ROM, for Safari or any browser, also from file://
//   node player/build.js [rom.nes] [page.html]
//   default: build/engine/forth/hello.nes to build/nes.html
// The page embeds the supplied ROM.
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const rom = path.resolve(process.argv[2] ?? root + '/build/engine/forth/hello.nes'), out = path.resolve(process.argv[3] ?? root + '/build/nes.html');
const data = fs.readFileSync(rom), source = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
require('./nes.js')(data);                                     // throws if it is no ROM for this player
const parts = { NES: source('apu.js') + source('nes.js'), PAGE: source('page.js'), NAME: path.basename(rom).replace(/[^\w.-]/g, '_'), ROM: data.toString('base64') };
if (/<\/script/i.test(parts.NES + parts.PAGE)) throw Error('a script holds "</script"');
fs.writeFileSync(out, source('page.html').replace(/\/\*(NES|PAGE|NAME|ROM)\*\//g, (_, k) => parts[k]));
console.log(`${out}: ${(fs.statSync(out).size / 1024).toFixed(0)} KB, with ${rom} of ${fs.statSync(rom).mtime.toLocaleString()}`);
