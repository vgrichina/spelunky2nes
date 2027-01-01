#!/usr/bin/env node
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// The banks of the screens around the levels, behind a finished build of the game (forth/game.sh), for forth/title.sh.
//   title-pack.js link GAME OUT   OUT/title-link.fth: the game's words and places; OUT/title-data.fth, OUT/title-tiles.bin: pictures
//   title-pack.js join GAME OUT   OUT/data.bin, OUT/chr.bin: the game's, with PRG banks 60, 61 (songs), 62 (credits.fth), 54 (pause.fth), 63 (pictures for it and the ending), 96 (all effects), 80 (between.fth), 81-84 (screens), 85 (scores.fth), 86 (ending.fth), 87 (title.fth) and CHR 152-191
'use strict';
const fs = require('fs'), path = require('path');
const { image, blit, crop, source } = require('../../compiler/art-images'), between = require('./between-pack'), scores = require('./score-pack'), ending = require('./ending-pack');
const { forthMap } = require('../../compiler/tutorial');
const K4 = 4096, K8 = 8192, ART = 'build/art/screens', ORIG = 'build/orig';
const RECORDS = ['title', 'transition1', 'transition2', 'transition3', 'transition4', 'ending', 'ending2', 'ending3', 'scores', 'gameover', 'notice'];
const FIRST = 81, CODE = 87, PAUSE = 54, PRACTICE = 49, CHR = { extra: 177, sprites: 178, font: 191 };
const list = () => JSON.parse(fs.readFileSync(path.join(ART, 'screens.json')));
const art = (name, ext) => fs.readFileSync(path.join(ART, name + ext));
const hex = n => n.toString(16).toUpperCase();

function record(entry) {
  const exram = Buffer.from(art(entry.name, '.exram')).map(v => v & 0xC0 | (v & 0x3F) + entry.exramBase);
  const nt = art(entry.name, '.nam').subarray(0, 960), palette = art(entry.name, '.pal'), out = Buffer.alloc(K4);
  if (nt.length !== 960 || exram.length < 960 || palette.length !== 32 || palette.some(v => v > 63)) throw Error(entry.name + ': not a screen');
  nt.copy(out); exram.copy(out, 0x400, 0, 960); palette.copy(out, 0x800);
  for (let i = 0; i < 16; i += 4) out[0x810 + i] = out[0x800 + i];     // the PPU has these four only once
  out[0x3C0] = exram[1] >> 6 | exram[2] >> 6 << 2;                      // line 0 starts before the MMC5 looks into ExRAM
  return out;
}

// --- cells of the title room that the still picture has not: walls without a door, the hole for the rope ---
const ROCK = { '000000': 0, '070c10': 0, '0e141b': 0, '10171f': 0, '131b24': 1, '151e28': 0, '1b2634': 1, '34465b': 2, '47617e': 3 };
const WALL = { '000000': 0, '120a08': 0, '261410': 0, '632f1d': 1, '8e5925': 2, 'c87a2c': 3, 'edaf38': 3 };
const colour = (im, x, y) => { const i = (y * im.w + x) * 4; return im.data[i + 3] < 128 ? null : im.data.subarray(i, i + 3).toString('hex'); };
function tile(im, x, y, map) {
  const out = Buffer.alloc(16);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const c = colour(im, x + i, y + j), v = c === null ? 0 : map[c];
    if (v === undefined) throw Error(`colour ${c} at ${x + i},${y + j}`);
    out[j] |= (v & 1) << 7 - i; out[j + 8] |= (v >> 1) << 7 - i;
  }
  return out;
}
function pictures() {
  const src = source(ORIG), wall = image(256, 240), back = src.background('bgCave');
  for (let y = 0; y < 240; y += 64) for (let x = 0; x < 256; x += 64) blit(wall, back, x, y);
  blit(wall, src.sprite('sTitleBG'), 32, 24);
  const tiles = [], number = t => { let n = tiles.findIndex(o => o.equals(t)); if (n < 0) { n = tiles.length; tiles.push(t); } return n; };
  const patches = {};
  function patch(name, im, col, row, w, h, style) {
    const nt = [], ex = [];
    for (let r = row; r < row + h; r++) for (let c = col; c < col + w; c++) {
      const { map, pal } = style(r);
      nt.push(number(tile(im, c * 8, r * 8, map))); ex.push(pal << 6 | CHR.extra - 128);
    }
    patches[name] = [(row * 32 + col) & 255, (row * 32 + col) >> 8, w, h, ...nt, ...ex];
  }
  const rock = () => ({ map: ROCK, pal: 3 });
  for (const [n, x] of [[5, 32], [9, 96], [13, 160]]) patch('TL_NO' + n, wall, (x - 16) / 8, 14, 6, 4, rock);   // door and sign: 16 more on both sides, 16 above
  const { backgroundPack: pack } = list(), man = pack.assets.find(a => a.name === 'title-tunnel-man').frames[0], cells = [...art('front-background-maps', '.bin').subarray(man.offset, man.offset + 8)];
  patches.TL_MAN = [8, 2, 2, 2, ...cells.filter((_, i) => !(i & 1)), ...cells.filter((_, i) => i & 1).map(v => v & 0xC0 | (v & 63) + pack.exramBase)];   // 64,128, between two doors
  const trophy = image(256, 240);
  blit(trophy, wall, 0, 0);
  blit(trophy, src.sprite('sMultiGold'), 64, 112);
  blit(trophy, src.sprite('sExit'), 64, 128);
  const gold = { ...ROCK, '261410': 0, '7e5c3a': 1, ff9519: 2, fff568: 3, ffffff: 3 };
  patch('TL_TUNNEL', trophy, 8, 14, 2, 4, r => r < 16 ? { map: gold, pal: 1 } : rock());
  const hole = image(256, 240), rope = crop(src.sprite('sRope'), 8, 0, 8, 8);
  for (const y of [0, 8]) blit(hole, rope, 212, y);
  const practice = image(256, 240);
  blit(practice, src.sprite('sExit'), 176, 176);
  patch('TL_PRACTICE', practice, 22, 22, 2, 2, () => ({ map: { ...ROCK, '151e28': 1 }, pal: 2 }));

  // Three-pixel letters fit in the clean space between Scores and the rope.
  const glyphs = { P: '65644', R: '65655', A: '25755', C: '34443', T: '72222', I: '72227', E: '74647' };
  const label = image(256, 240);
  [...'PRACTICE'].forEach((letter, i) => {
    [...glyphs[letter]].forEach((bits, y) => {
      for (let x = 0; x < 3; x++) if (Number(bits) & 4 >> x) {
        const at = ((169 + y) * label.w + 176 + i * 4 + x) * 4;
        label.data.fill(255, at, at + 4);
      }
    });
  });
  patch('TL_PRACTICE_LABEL', label, 22, 21, 4, 1, () => ({ map: { ffffff: 3 }, pal: 1 }));
  patch('TL_HOLE', hole, 26, 0, 2, 2, () => ({ map: WALL, pal: 0 }));
  if (tiles.length > 256) throw Error('too many tiles for the title room');
  // sprites of 8 x 16 in the last window: two of the flare, five of a spark
  const SPR = { ff4040: 1, ffc0c0: 2, ffff40: 2, ffffff: 3 }, fire = [];
  const add = (name, i) => { const im = blit(image(8, 16), src.sprite(name, i), 0, 0); fire.push(tile(im, 0, 0, SPR), tile(im, 0, 8, SPR)); };
  for (const i of [0, 1]) add('sFlare', i);
  for (const i of [0, 1, 2, 3, 4]) add('sFlareSpark', i);
  return { patches, tiles: Buffer.concat(tiles), fire: Buffer.concat(fire) };
}

// --- the game's words ---
const BANKS = { 0: null, 3: 21, 4: 18, 5: 19, 6: 20, 7: 25, 8: 26, 9: 27, 10: 5, 11: 28 };          // parts of compiler/game-link.js
function link(game, out) {
  const read = f => fs.readFileSync(path.join(game, f), 'latin1').trim().split('\n');
  const sym = read('game.sym').map(l => [l.slice(5), parseInt(l, 16)]);
  const parts = new Map(read('game.parts').map(l => { const [p, a, n] = l.split(' '); return [n, { part: +p, at: parseInt(a, 16) }]; }));
  const ways = new Map(read('game.ways').map(l => [l.split(' ')[1], parseInt(l, 16)]));
  const need = n => parts.get(n) ?? (() => { throw Error('the game has no word ' + n); })();
  const fixed = n => { const w = need(n); if (w.part) throw Error(n + ' is not on the fixed side'); return w.at; };
  const lines = ['\\ Made by forth/tools/title-pack.js', 'HEX'], names = new Map(sym.filter(([n]) => !parts.has(n)));
  for (const [n, v] of names) lines.push(`${hex(v)} CONSTANT ${n}`);
  for (const [as, n] of [['A_SPRITE_CHR_SEND', 'SPRITE_CHR_SEND'], ['A_EVERY_PICTURE', 'EVERY-PICTURE'], ['A_SOUND_TICK', 'SOUND_TICK']]) lines.push(`${hex(fixed(n))} CONSTANT ${as}`);
  // for WITH-BANK ( xt bank -- ): the word where it lies, with its own bank; or its way in, which finds the bank itself
  const own = (as, n, bank) => { const w = need(n); if (w.part && BANKS[w.part] !== bank) throw Error(`${n} is in bank ${BANKS[w.part]}`); lines.push(`${hex(w.at - 2)} CONSTANT ${as}`); };
  const way = (as, n) => { const a = ways.get(n) ?? fixed(n); lines.push(`${hex(a - 2)} CONSTANT ${as}`); };
  own('X_HERO_INIT', 'HERO-INIT', 27); own('X_H_CLOCK', 'H_CLOCK', 25);
  for (const n of ['REMEMBER', 'ANIMATE', 'TAKE_PAD']) own('X_' + n, n, 21);
  way('X_HERO_STEP', 'HERO-STEP'); way('X_NOISE', 'NOISE'); way('X_DRAW_SPRITES', 'DRAW-SPRITES'); way('X_H_PIXELS', 'H_PIXELS');
  for (const n of ['WITH-BANK', 'EFFECT', 'MUSIC_START', 'MUSIC_STOP', 'WAIT-TICK', 'PADS', 'POOL-INIT', 'NMI-HOOK!', 'DIGITS', 'HERO-DIRTY', 'BLINK_BEGIN', 'BLINK_MARK', 'BLINK_END']) lines.push(`CODE ${n}\n  jmp $${hex(fixed(n))}\nEND-CODE`);
  lines.push(`: SPRITE-WINDOW-ON 2 ${hex(fixed('TITLE_DOOR') - 2)} 82 WITH-BANK ;`);   // work 2 of forth/forth/game-area-bank.fth, in the mines' data bank
  const { KIND } = require('../../compiler/kinds').romKinds();
  const sprites = JSON.parse(fs.readFileSync('build/art/mines/sprites.json')), row = a => '  .byte ' + a.join(' ');
  const { patches, tiles, fire } = pictures(), table = (n, a) => [`CODE ${n}`, ...Array.from({ length: Math.ceil(a.length / 16) }, (_, i) => row(a.slice(16 * i, 16 * i + 16))), 'END-CODE'];
  for (const n of ['sClimbUp3', 'sClimbUp2', 'sFallLeft']) if (sprites[n].page) throw Error(n + " is not in the hero's page");
  const title = list().entries.find(e => e.name === 'title');
  fs.writeFileSync(path.join(out, 'title-link.fth'), lines.join('\n') + '\n');
  fs.writeFileSync(path.join(out, 'title-data.fth'), ['\\ Made by forth/tools/title-pack.js', 'DECIMAL', `${CODE | 128} CONSTANT TITLE_BANK`, `${25 | 128} CONSTANT HERO_BANK`, `${KIND.brick} CONSTANT K_WALL`,
    `${sprites.sFallLeft.frames[0]} CONSTANT F_FALLS`, `${CHR.sprites * 4 - 512} CONSTANT TL_SPRITES`, `${title.physicalBase4K * 4 - 512} CONSTANT TITLE_TILES`,
    ...table('TL_DOWN', sprites.sClimbUp3.frames), ...table('TL_UP', sprites.sClimbUp2.frames), ...Object.entries(patches).flatMap(([n, a]) => table(n, a)), ''].join('\n'));
  fs.writeFileSync(path.join(out, 'practice-data.fth'), forthMap(JSON.parse(fs.readFileSync('build/art/mines/looks.json')), table));
  const extra = Buffer.alloc(2 * K4); tiles.copy(extra); fire.copy(extra, K4);   // forth/tools/score-pack.js has the block for behind them
  if (fire.length !== 14 * 16) throw Error('the block of the scores has tile CF');
  fs.writeFileSync(path.join(out, 'title-tiles.bin'), extra);
  console.log(`title room: ${tiles.length / 16} tiles for doors and hole, ${fire.length / 16} for flare and sparks`);
}
function join(game, out) {
  const data = Buffer.alloc((ending.EFFECTS - 2) * K8), old = fs.readFileSync(path.join(game, 'data.bin'));
  if (old.length > (30 - 3) * K8) throw Error('the game reaches bank 30');
  old.copy(data);
  const { entries } = list(), chr = Buffer.alloc(200 * K4), tiles = fs.readFileSync(path.join(game, 'chr.bin'));
  if (tiles.length > 152 * K4) throw Error("the game's tiles reach the screens");
  tiles.copy(chr);
  RECORDS.forEach((name, i) => {
    const e = entries.find(e => e.name === name);
    (name === 'scores' ? fs.readFileSync(path.join(out, 'scores.rec')) : record(e)).copy(data, (FIRST - 3 + Math.floor(i / 3)) * K8 + i % 3 * 0x900, 0, 0x900);
    art(name, '.chr').copy(chr, e.physicalBase4K * K4);
  });
  fs.readFileSync(path.join(out, 'scores-tiles.bin')).copy(chr, scores.CHR * K4);
  art('front-background', '.chr').copy(chr, list().backgroundPack.physicalBase4K * K4);
  fs.readFileSync(path.join(out, 'title-tiles.bin')).copy(chr, CHR.extra * K4);
  fs.readFileSync(path.join(out, 'scores-block.bin')).copy(chr, CHR.sprites * K4 + 14 * 16);
  tiles.copy(chr, CHR.font * K4, 0, K4);                               // the letters of the status bar, for these screens
  for (const [hero, bank] of between.HERO_CHR.entries()) {
    fs.readFileSync(path.join(out, 'between-tiles-' + hero + '.bin')).copy(chr, bank * K4);
  }
  fs.readFileSync(path.join(out, 'between-pictures.bin')).copy(data, (between.DATA - 3) * K8);
  fs.readFileSync(path.join(out, 'between-damsel-tiles.bin')).copy(chr, between.DAM_CHR * K4);
  fs.readFileSync(path.join(out, 'ending-tiles.bin')).copy(chr, ending.FONT * K4);
  const chain = ending.linkChain(out);
  for (const [hero, bank] of ending.HERO_CHR.entries()) {
    fs.readFileSync(path.join(out, 'ending-sprites-' + hero + '.bin')).copy(chr, bank * K4);
    const at = (ending.HERO_DATA[hero] - 3) * K8;
    fs.readFileSync(path.join(out, 'ending-data-' + hero + '.bin')).copy(data, at);
    chain.code.copy(data, at + chain.offset);
  }
  const { packSong } = require('../../compiler/sound-bank');
  for (const [n, bank] of Object.entries(ending.SONGS)) {
    packSong(fs.readFileSync(`build/sound/${n}.bin`)).copy(data, (bank - 3) * K8);
  }
  const effects = fs.readFileSync('build/sound/effects-later.bin');
  if (effects.length > K8) throw Error('effects-later.bin does not fit its PRG bank');
  effects.copy(data, (ending.EFFECTS - 3) * K8);
  // a call that leaves the bank may go only to words named in title-link.fth or to the VM
  const known = new Set(fs.readFileSync(path.join(out, 'title-link.fth'), 'latin1').match(/jmp \$\w+/g).map(j => parseInt(j.slice(5), 16)));
  for (const [name, bank, main] of [['title', CODE, 'TITLE-MAIN'], ['between', between.BANK, 'BETWEEN-MAIN'], ['scores', scores.BANK, 'SCORES-MAIN'], ['ending', ending.BANK, 'ENDING-MAIN'], ['credits', ending.CREDITS_BANK, 'CREDITS-MAIN'], ['pause', PAUSE, 'PAUSE-MAIN'], ['practice', PRACTICE, 'PRACTICE-MAIN']]) {
    const code = fs.readFileSync(path.join(out, name + '.bank')), sym = fs.readFileSync(path.join(out, name + '.sym'), 'latin1').split('\n');
    if (code.length > K8 - 3) throw Error(`bank ${bank} is too full`);
    code.copy(data, (bank - 3) * K8);
    const at = parseInt(sym.find(l => l.slice(5) === main), 16), own = new Set(sym.map(l => parseInt(l, 16)));
    for (let i = 0; i < code.length - 2; i++) if (code[i] === 0x20) { const to = code.readUInt16LE(i + 1); if (to >= 0x8000 && to < 0xC000 && own.has(to) && !known.has(to)) console.log(`look at ${name} ${hex(0xC000 + i)}: jsr ${hex(to)}`); }
    if (bank === PRACTICE) {
      if (code.length > K8 - 6) throw Error('practice bank overlaps its doors');
      const prompt = parseInt(sym.find(l => l.slice(5) === 'PRACTICE-PROMPT'), 16);
      if (!(prompt >= 0xc000 && prompt < 0xdffa)) throw Error('missing practice prompt entry');
      data.set([0x4C, prompt & 255, prompt >> 8], (bank - 2) * K8 - 6);
    }
    data.set([0x4C, at & 255, at >> 8], (bank - 2) * K8 - 3);            // its one door, at DFFD
    console.log(`bank ${bank}, ${name}: ${code.length} of ${K8} bytes`);
  }
  fs.writeFileSync(path.join(out, 'data.bin'), data); fs.writeFileSync(path.join(out, 'chr.bin'), chr);
  console.log(`${RECORDS.length} screens in banks ${FIRST}-${FIRST + Math.floor((RECORDS.length - 1) / 3)}`);
}
if (require.main === module) { const [what, game, out] = process.argv.slice(2); ({ link, join })[what](game, out); }
module.exports = { RECORDS, FIRST, CODE, CHR, record, pictures };
