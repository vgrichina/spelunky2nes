#!/usr/bin/env node
'use strict';
// node compiler/gen-pick.js from.fth out.fth [--constants regexp] WORD...
// Copies the named definitions out of a Forth file as they stand, in the order of that file: what the areas'
// generator (forth/forth/gen-areas.fth) shares with the mines' (gen.fth), so that nothing is written twice.
const fs = require('fs');
const [from, out, ...rest] = process.argv.slice(2);
const pattern = rest[0] === '--constants' ? new RegExp(rest.splice(0, 2)[1]) : null, want = new Set(rest), got = [];
const lines = fs.readFileSync(from, 'latin1').split('\n');
for (let i = 0; i < lines.length; i++) {
  const c = /^(.*) CONSTANT (\S+)/.exec(lines[i]), w = /^(CODE|:) (\S+)/.exec(lines[i]);
  if (c && (pattern?.test(lines[i]) || want.delete(c[2]))) got.push(lines[i]);
  if (!w) continue;
  const end = w[1] === 'CODE' ? /^END-CODE/ : /(^|\s);(\s|$)/, first = i;
  while (!end.test(lines[i])) if (++i >= lines.length) throw Error(w[2] + ' does not end');
  if (want.delete(w[2])) got.push(...lines.slice(first, i + 1));
}
if (want.size) throw Error(`${from} has no ${[...want].join(' ')}`);
fs.writeFileSync(out, `\\ Made by compiler/gen-pick.js from ${require('path').basename(from)}. Do not edit.\nHEX\n${got.join('\n')}\nDECIMAL\n`, 'latin1');
