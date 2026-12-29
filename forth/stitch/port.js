#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// node forth/stitch/port.js [--write]: the shared creature rules in this folder, compiled for the NES, are the parts of
// forth/forth/mobs.fth between "\ stitched: NAME" and "\ end stitched". Without --write it only checks that they are up to date.
const fs = require('fs'), path = require('path'), { compile } = require('./compiler');
const here = f => fs.readFileSync(path.join(__dirname, f), 'utf8'), game = path.join(__dirname, '../forth/mobs.fth');
const PARTS = { 'the snake': { files: ['snake.fth'], entry: 'SNAKE', end: 'jmp MMEET' }, 'the bat': { files: ['bat.fth'], entry: 'BAT', end: 'jmp MTOUCH' },
  'the hanging spider': { files: ['spider.fth'], entry: 'SPIDER-HANGS', end: 'rts' }, 'the spider': { files: ['spider.fth'], entry: 'SPIDER', end: 'jmp MTOUCH' } };
const old = fs.readFileSync(game, 'latin1'); let text = old;
for (const [name, { files, entry, end }] of Object.entries(PARTS)) {
  const made = compile(['words.fth', 'world-nes.fth', ...files].map(here).join('\n'), entry, 'nes', { end, temps: ['MSX', 'MP', 'MP+1'] });
  if (/\bS\d[LH]\b/.test(made.text)) throw Error(name + ' keeps a value on the stack over a branch: no place for it on the NES yet');
  const code = `\\ stitched: ${name}\n\\ from forth/stitch/${files.join(', ')} by forth/stitch/port.js: change it there\n${made.text}\\ end stitched\n`;
  const place = new RegExp(`\\\\ stitched: ${name}\\n[^]*?\\\\ end stitched\\n`); if (!place.test(text)) throw Error('no place for ' + name);
  text = text.replace(place, () => code);
}
if (process.argv.includes('--write')) fs.writeFileSync(game, text, 'latin1');
else if (text !== old) { console.error('forth/forth/mobs.fth is not what forth/stitch gives: node forth/stitch/port.js --write'); process.exit(1); }
console.log(`${Object.keys(PARTS).join(', ')}: ${text === old ? 'up to date' : 'written'}`);
