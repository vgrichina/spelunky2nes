#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// The creatures of levels 5-15 in the game: their pictures (the third page of an area's sprites, behind the two that all areas have) and the
// code that joins banks 40-48 to the game, forth/forth/game-beasts.fth in PRG bank 67. For forth/area-beasts.sh and compiler/game-areas.js.
//   area-beasts.js words GAME OUT       OUT/beasts-link.fth: the game's names and addresses, tables of the pictures
//   area-beasts.js join GAME OUT ROM    puts banks 40-48 and 67 into ROM
const fs = require('fs'), path = require('path'), K8 = 0x2000, BANK = 67, FIRST = 75;           // FIRST: number of the first list, behind those of the mines
const { THING: LISTED } = require('./things').romThings(true), specs = { ...require('../reference/area-jungle').specs, ...require('../reference/area-ice').specs };
const THING = { ...LISTED, alien: 0xC0, alienEject: 0xC1, laser: 0xC2, ufoCrash: 0xC3, psychicWave: 0xC4 };       // made in play only: MADE of compiler/area-mobs.js
const fail = s => { throw Error('area-beasts: ' + s); };
const PARTS = [40, 41, 42, 43, 44, 45, 46, 47, 48];
// Of each kind: what forth/tools/between-pack.js calls its killed, and a sprite for each of its picture boxes in `specs`. In the order of the types in their
// PRG bank, as the number of a picture (OEXTRA) counts through the bank: `first`, as in compiler/area-mobs.js.
// killed: null for what nobody kills. turns: false if it is never turned round. begins: number of the picture it has first. fast: pictures twice as fast as in the art's list
const KINDS = {
  jungle: [
    { type: 'frog', killed: 'frogs', first: 0, sprites: ['sFrogLeft', 'sFrogJumpL'] },
    { type: 'zombie', killed: 'zombies', first: 4, sprites: ['sZombieLeft', 'sZombieJumpL'] },
  ],
  ice: [
    { type: 'yeti', killed: 'yetis', first: 0, sprites: ['sYetiLeft', 'sYetiRunLeft', 'sYetiThrowL', 'sYetiStunL', 'sYetiBounceL', 'sYetiFallL', 'sYetiDieLL', 'sYetiDieLR', 'sYetiDeadL', 'sYetiHeldL', 'sYetiDHeldL'] },
    { type: 'alien', killed: 'aliens', first: 11, sprites: ['sAlien'] },
    { type: 'ufo', killed: 'ufos', first: 0, turns: false, sprites: ['sUFO', 'sUFOBlast'] },
    { type: 'alienEject', killed: 'aliens', first: 2, turns: false, sprites: ['sAlienEject', 'sAlienDeploy', 'sAlienParachute'] },
    { type: 'laser', killed: null, first: 5, turns: false, sprites: ['sLaser'] },
    { type: 'ufoCrash', killed: null, first: 6, turns: false, sprites: ['sUFOCrash'] },
    { type: 'psychicWave', killed: null, first: 7, turns: false, sprites: ['sPsychicWave'] },
    { type: 'yetiKing', killed: 'yetikings', first: 0, begins: 4, turns: false, fast: ['sYetiKingYellL', 'sYetiKingYellR'],
      sprites: ['sYetiKingLeft', 'sYetiKingWalkL', 'sYetiKingTurnR', 'sYetiKingYellL', 'sYetiKingRight', 'sYetiKingWalkR', 'sYetiKingTurnL', 'sYetiKingYellR'] },
    { type: 'alienBoss', killed: 'alienbosses', first: 8, turns: false, sprites: ['sAlienBoss', 'sAlienBossHurt', 'sAlienBossDie', 'sAlienBossDead'], times: { sAlienBossHurt: [4, 2, 2, 2, 2] } },
  ],
};
const EFFECTS = ['alienEject', 'laser', 'ufoCrash', 'psychicWave'], BODIES = ['yeti', 'alienBoss'];         // nothing that a trap sees; who counts when it dies, not when its body goes
const BEASTS = Object.values(KINDS).flat(), NAMES = BEASTS.map(b => b.type);
for (const b of BEASTS) if (specs[b.type][6].length !== b.sprites.length) fail('pictures of ' + b.type);
// the lists of all areas, one area after the other: { type, area, page, frames: [frame, pictures of 1/60 s], mirror, next: number of the list after its end, 0 = its last picture stays }
function lists() {
  return Object.keys(KINDS).flatMap(area => { const sprites = spritesOf(area); return KINDS[area].flatMap(b => b.sprites.map(n => {
    const s = sprites[n] ?? fail('no sprite ' + n), fast = b.fast?.includes(n) ? 2 : 1, frames = s.states.default.steps.map(([i, t], k) => [s.frames[i], b.times?.[n]?.[k] ?? t / fast]);
    if (frames.some(f => f[1] & 1 || !f[1])) fail('picture ' + n);
    return { type: b.type, area, sprite: n, page: s.page, frames, mirror: b.turns !== false, loop: s.loop };
  })); }).map((l, i) => ({ ...l, next: l.loop ? FIRST + i : 0 }));
}
// the list in which one of a type begins
const begins = (all, type) => FIRST + all.findIndex(l => l.type === type) + (BEASTS.find(b => b.type === type).begins ?? 0);
const read = (area, f) => fs.readFileSync(path.join('build/art', area, /^(schr|frame)/.test(f) ? 'window' : '', f)), spritesOf = area => JSON.parse(read(area, 'sprites.json'));
// the page of an area: as withGuests of compiler/game-bank.js gives it, nothing where an area has none yet
const page = area => KINDS[area] ? require('./game-bank').withGuests(f => read(area, f), spritesOf(area), [...new Set(KINDS[area].flatMap(b => b.sprites))]) : null;

const lines = f => fs.readFileSync(f, 'latin1').trim().split('\n'), hex = v => v.toString(16).toUpperCase();
function words(game, out) {
  const text = fs.readFileSync('forth/forth/game-beasts.fth', 'latin1'), sym = new Map(lines(path.join(game, 'game.sym')).map(l => [l.slice(5), parseInt(l, 16)]));
  const fixed = new Map(lines(path.join(game, 'game.parts')).map(l => { const [p, a, n] = l.split(' '); return [n, p === '0' ? parseInt(a, 16) : null]; }));
  const own = new Set([...text.matchAll(/^(?:CODE (\S+)|\S+ CONSTANT (\S+))/gm)].map(m => m[1] ?? m[2])), used = new Map(), bare = text.replace(/\\ .*$/gm, '');
  for (const n of bare.match(/[A-Za-z_][\w]*(?:-[A-Za-z]\w*)*/g)) if (!own.has(n) && n.length > 2 && sym.has(n)) { if (fixed.get(n) === null) fail(`${n} is not on the fixed side`); used.set(n, sym.get(n)); }
  const all = lists(), at = Object.fromEntries(Object.keys(KINDS).map(a => [a, page(a).at])), table = (n, v) => { if (v.length > 255 || v.some(x => !(x >= 0 && x < 256))) fail('table ' + n); return `CODE ${n}\n${Array.from({ length: Math.ceil(v.length / 16) }, (_, i) => '  .byte ' + v.slice(16 * i, 16 * i + 16).map(x => '$' + hex(x)).join(' ')).join('\n')}\nEND-CODE\n`; };
  const extra = require('../forth/tools/between-pack').extra, byType = f => Array.from({ length: 0xE0 - 85 }, (_, i) => { const b = BEASTS.find(b => THING[b.type] === 85 + i); return b ? f(b) : 0; });
  // the boxes of all pictures of types 85-DF, one after the other, for the arrow traps; the first is of those that have none. OEXTRA counts from firstPic on
  const { specs: every, firstPic } = require('./area-mobs'), boxes = [[0, 0, 1, 1]], base = Array(0xE0 - 85).fill(0);
  for (const t in firstPic) if (THING[t] >= 85 && THING[t] < 0xE0 && !EFFECTS.includes(t)) { base[THING[t] - 85] = boxes.length - firstPic[t] & 255; boxes.push(...every[t][6]); }
  const killed = k => { const i = extra.indexOf(k); return k === null ? 255 : i < 0 ? fail('killed ' + k) : i; };
  let n = 0; const starts = all.map(l => (n += l.frames.length) - l.frames.length);
  fs.writeFileSync(path.join(out, 'beasts-link.fth'), `\\ Made by compiler/area-beasts.js\nHEX\n${hex(THING.damsel)} CONSTANT GB_LADY\n${hex(THING.yeti)} CONSTANT GB_YETI\n${hex(FIRST + all.findIndex(l => l.sprite === 'sAlienBossDie'))} CONSTANT GB_DIES\n${hex(killed('yetis'))} CONSTANT GB_YETIS\n${hex(killed('alienbosses'))} CONSTANT GB_BOSSES\n${[...used].map(([n, v]) => `${hex(v)} CONSTANT ${n}\n`).join('')}` +
    table('GB_START', starts) + table('GB_LENGTH', all.map(l => l.frames.length)) + table('GB_NEXT', all.map(l => l.next)) + table('GB_FRAMES', all.flatMap(l => l.frames.map(f => at[l.area][l.page + ':' + f[0]]))) + table('GB_STEPS', all.flatMap(l => l.frames.map(f => f[1] / 2))) +
    table('GB_TBASE', base) + table('GB_TRIGHT', boxes.map(([x, , w]) => x + w - 1)) + table('GB_TWIDE', boxes.map(b => b[2] - 1)) + table('GB_TTOP', boxes.map(b => b[1])) + table('GB_THIGH', boxes.map(b => b[3] - 1)) +
    table('GB_KIND', all.map(l => BODIES.includes(l.type) ? 255 : killed(BEASTS.find(b => b.type === l.type).killed))) + table('GB_TURNS', all.map(l => +l.mirror)) +
    table('GB_LIST', byType(b => FIRST + all.findIndex(l => l.type === b.type) - b.first + 256 & 255)) + table('GB_MARK', byType(b => 128 | begins(all, b.type))) + 'DECIMAL\n', 'latin1');
}
const DOORS = ['GB_PICTURE', 'GB_AFTER', 'GB_BEFORE', 'GB_INIT', 'GB_GONE', 'GB_WOKEN', 'GB_BULLET', 'GB_TRAP'];       // forth/forth/game-mobs.fth and others call them by these places
function join(game, out, rom, mobs = 'build/area-mobs') {
  const bytes = fs.readFileSync(rom), sym = new Map([...lines(path.join(game, 'game.sym')), ...lines(path.join(out, 'beasts.sym'))].map(l => [l.slice(5), parseInt(l, 16)]));
  const put = (n, b) => { const to = bytes.subarray(16 + n * K8, 16 + (n + 1) * K8); if (to.some(x => x && x !== 255)) fail(`bank ${n} is in use`); if (b.length !== K8) fail(`bank ${n}: ${b.length} bytes`); b.copy(to); };
  for (const n of PARTS) put(n, fs.readFileSync(path.join(mobs, `area-${n}.bin`)));
  const code = fs.readFileSync(path.join(out, 'beasts.bank')), all = Buffer.alloc(K8), room = K8 - 3 * DOORS.length; if (code.length > room) fail('bank 67 is too full'); code.copy(all);
  DOORS.forEach((n, i) => { const a = sym.get(n) ?? fail('no ' + n); all.set([0x4C, a & 255, a >> 8], 0x1FFD - 3 * i); });
  put(BANK, all); forks(bytes, sym.get('OTYPE'), sym.get('AREA_NUMBER'), sym.get('MOBS_BANK'), sym.get('IG_FAR')); fs.writeFileSync(rom, bytes);
  console.log(`bank ${BANK}, creatures of levels 5-15 in the game: ${code.length} of ${room} bytes`);
}
// CREATURE_HIT and CREATURE_FIND of the fixed side go into bank 23. What is for bank 40 goes on there: a few bytes at the same place in both banks,
// so that the code after the change of banks is the other bank's. Nothing of this is on the fixed side.
function forks(rom, OTYPE, AREA, SWITCH, FAR) {
  const lo = v => [v & 255, v >> 8], bank = n => rom.subarray(16 + n * K8, 16 + (n + 1) * K8);
  const put = (n, at, code) => { const to = bank(n).subarray(at, at + code.length); if (to.some(b => b)) fail(`bank ${n} is in use at ${hex(at)}`); to.set(code); };
  const fork = (at, door, test) => {                                                         // test: its last branches go to the end of the stub, 5 bytes behind it
    const old = bank(23).subarray(door, door + 3), stub = [...test, 0xA9, 0xA8, 0x20, ...lo(SWITCH)]; if (old[0] !== 0x4C || bank(40)[door] !== 0x4C) fail('no jump at ' + hex(door));
    put(23, at, [...stub, ...old]); put(40, at + stub.length, [0x4C, ...lo(0xC000 + door)]); old.set([0x4C, ...lo(0xC000 + at)]);
  };
  fork(0x1FC0, 0x1FF7, [0xBD, ...lo(OTYPE), 0xC9, 85, 0x90, 9, 0xC9, 0xE0, 0xB0, 5]);        // lda OTYPE,x, cmp #85, bcc, cmp #$E0, bcs
  const far = (n, at, word) => put(n, at, [0xA9, BANK | 128, 0xA0, 0xFC - 3 * DOORS.indexOf(word), 0x4C, ...lo(FAR)]);   // see compiler/area-mobs-cut.js
  far(23, 0x1FB8, 'GB_BULLET'); far(16, 0x1FF0, 'GB_TRAP');
  fork(0x1FD4, 0x1FFA, [0xAD, ...lo(AREA), 0xF0, 5]);                                        // lda AREA_NUMBER, beq
}
module.exports = { BANK, FIRST, KINDS, NAMES, THING, lists, page, spritesOf };
if (require.main === module) { const [what, ...args] = process.argv.slice(2); ({ words, join })[what](...args); }
