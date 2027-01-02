#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// The smash traps of levels 13-15 in the game: forth/forth/game-smash.fth in PRG bank 53. For forth/area-beasts.sh, as compiler/area-beasts.js.
//   area-traps.js words GAME OUT       OUT/smash-link.fth: the game's names and addresses, and tables
//   area-traps.js join GAME OUT ROM    puts bank 53 into ROM
const fs = require('fs'), path = require('path'), K8 = 0x2000, BANK = 53, DOORS = ['TR_STEP', 'TR_LIFTS'];     // SPURTS of game-step.fth, LIFTS of compiler/game-link.js
const fail = s => { throw Error('area-traps: ' + s); }, hex = v => v.toString(16).toUpperCase(), lines = f => fs.readFileSync(f, 'latin1').trim().split('\n');
function vocabulary(source) {
  const uncomment = text => text.replace(/\\(?: .*|$)/gm, '').replace(/\( [^\n)]*\)/g, '');
  const files = new Map();
  const collect = text => {
    text = uncomment(text);
    for (const match of text.matchAll(/^\s*(?:\.fast\s+\S+\s+(\S+)|FAST-WORDS\s+(\S+))/gm)) {
      const file = match[1] ?? match[2];
      if (files.has(file)) continue;
      files.set(file, '');
      files.set(file, collect(fs.readFileSync(path.join('forth/stitch', file), 'latin1')));
    }
    return text;
  };
  const main = collect(source);
  return { main, bare: [main, ...files.values()].join('\n') };
}
function words(game, out) {
  const { THING } = require('./things').romThings(true), { KIND, kinds } = require('./kinds').romKinds(true), { kindLiquid } = require('./kinds'), looks = JSON.parse(fs.readFileSync('build/art/temple/looks.json'));
  const source = fs.readFileSync('forth/forth/game-smash.fth', 'latin1'), { main, bare } = vocabulary(source);
  const sym = new Map(lines(path.join(game, 'game.sym')).map(l => [l.slice(5), parseInt(l, 16)])), fixed = new Map(lines(path.join(game, 'game.parts')).map(l => { const [p, a, n] = l.split(' '); return [n, p === '0' ? parseInt(a, 16) : null]; }));
  const own = new Set([...main.matchAll(/^(?:(?:CODE|LIST:|FAST:|:)\s+(\S+)|.*?\bCONSTANT\s+(\S+))/gm)].map(m => m[1] ?? m[2]));
  // what a level may have behind a trap, and how that looks: roomGen of the temple, reference/gen.js. All else shows the cave
  const behind = { lavaTop: 'sLavaTop', lavaSpurt: 'sLavaTop', lava: 'sLava', ladder: 'sLadderOrange', ladderTop: 'sLadderTop', exit: 'sExit', goldDoor: 'sGoldDoor', spikes: 'sSpikes' };
  const made = { TR_SMASH: THING.smashTrap, TR_SMASHLIT: THING.smashTrapLit, TR_HIDDEN: THING.hiddenCell, TR_TOMBLORD: THING.tombLord, K_NOTHING: KIND.empty, CHANGE_CELL: fixed.get('CHANGE-CELL'), TR_IDOL: THING.goldIdol,
    K_BRICK: KIND.brick, K_CEILING: KIND.ceilingTrap, K_STONEDOOR: KIND.stoneDoor, K_STONEDOORLOW: KIND.stoneDoorLow, L_CEILING: looks.sCeilingTrap, L_DOOR: looks.sDoor_0_0, L_DOORLOW: looks.sDoor_0_1, AIDOL: 0x67AE };
  const tables = { TR_KINDS: [...Object.keys(behind).map(k => KIND[k]), 0], TR_LOOKS: Object.values(behind).map(n => looks[n]), TR_LIQUID: kinds.map((k, i) => kindLiquid[i] !== 2 ? 0 : k.name === 'lava' ? 128 : 1) };
  for (const n of new Set(bare.match(/[A-Za-z_]\w*(?:-[A-Za-z]\w*)*/g))) if ((n.length > 2 || /^G[XY]$/.test(n)) && !own.has(n) && !(n in made) && !(n in tables) && sym.has(n)) { if (fixed.get(n) === null) fail(n + ' is not on the fixed side'); made[n] = sym.get(n); }
  for (const [n, v] of [...Object.entries(made), ...Object.entries(tables).flatMap(([n, t]) => t.map(v => [n, v]))]) if (!Number.isInteger(v) || (n in tables && v > 255)) fail('no number for ' + n);
  fs.writeFileSync(path.join(out, 'smash.fth'), source, 'latin1');
  fs.writeFileSync(path.join(out, 'smash-link.fth'), '\\ Made by compiler/area-traps.js\nHEX\n' + Object.entries(made).map(([n, v]) => `${hex(v)} CONSTANT ${n}\n`).join('') +
    Object.entries(tables).map(([n, t]) => `CODE ${n}\n  .byte ${t.map(v => '$' + hex(v)).join(' ')}\nEND-CODE\n`).join('') + 'DECIMAL\n', 'latin1');
}
function join(game, out, rom) {
  const bytes = fs.readFileSync(rom), to = bytes.subarray(16 + BANK * K8, 16 + (BANK + 1) * K8), code = fs.readFileSync(path.join(out, 'smash.bank')), room = K8 - 3 * DOORS.length, sym = new Map(lines(path.join(out, 'smash.sym')).map(l => [l.slice(5), parseInt(l, 16)]));
  if (to.some(x => x && x !== 255)) fail(`bank ${BANK} is in use`);
  if (code.length > room) fail(`bank ${BANK} is too full`);
  to.fill(0); code.copy(to);
  DOORS.forEach((n, i) => { const a = sym.get(n) ?? fail('no ' + n); to.set([0x4C, a & 255, a >> 8], 0x1FFD - 3 * i); });
  fs.writeFileSync(rom, bytes); console.log(`bank ${BANK}, smash traps in the game: ${code.length} of ${room} bytes`);
}
const [what, ...args] = process.argv.slice(2); ({ words, join })[what](...args);
