#!/usr/bin/env node
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Pictures for forth/forth/ending.fth and credits.fth: the temple of the original's room rEnd as columns, platform, fountain of lava and open chest as patches, all moving
// things of the ending and the credits in one set of 8 KB, letters for their skies, the two desert pictures of the credits.
//   ending-pack.js GAME OUT   OUT/ending-data.fth, OUT/ending-data.bin (bank 63, mapped at A000), OUT/ending-tiles.bin (CHR 181-187)
'use strict';
const fs = require('fs'), path = require('path');
const { assemble } = require('./asm');
const FIXUP_DRAW = 0xbde0, CHAIN_DRAW = 0xbe40;
const { image, blit, crop, source } = require('../../compiler/art-images'), { quantize, histogram, choose } = require('../../compiler/art-colour'), { BackgroundBanks, planar } = require('../../compiler/tiles-mines');
const { CHEST_MAP } = require('../../compiler/art-front-sprites'), { CREDITS } = require('../../reference/front'), between = require('./between-pack');
const root = path.join(__dirname, '../..'), ART = path.join(root, 'build/art/screens'), BANK = 86, CREDITS_BANK = 62, DATA = 63, CHR = 181, FONT = 183, TEMPLE = 184, BIG = 186, LAVA = 187;
const HERO_DATA = [DATA, 78, 79], HERO_CHR = [CHR, 196, 198];
const SONGS = { victory: 60, credits: 61 }, EFFECTS = 96;                              // PRG banks: PLAN.md has 56-63 for the sound; no song needs 62 and 63
const RECORD = { temple: 5, volcano: 6, desert: 7 }, FIRST = 5, COLUMNS = 71;         // columns 5-75 of the room can be seen
const png = JSON.parse(fs.readFileSync(path.join(ART, 'front-background.json'))), maps = fs.readFileSync(path.join(ART, 'front-background-maps.bin'));
const json = JSON.parse(fs.readFileSync(path.join(ART, 'front-sprites.json'))), chr = fs.readFileSync(path.join(ART, 'front-sprites.chr'));
const palette = n => [...fs.readFileSync(path.join(ART, n + '.pal'))];

// --- moving things. The third word: turned round, he looks to the right ---
const SPRITES = [['EN_RUN', 'sRunLeft', 6, true], ['EN_STAND', 'sStandLeft', 1, true], ['EN_FALL', 'sDieLFall', 1], ['EN_STUN', 'sStunL', 5], ['EN_LEFTPOSE', 'sStandLeft', 1], ['EN_JUMP', 'sJumpLeft', 1], ['EN_JET', 'sJetpackRight', 1],
  ['EN_GOLD', 'sBigTreasure', 1], ['EN_BURN', 'sBurn', 9], ['EN_PUFF', 'sPoof', 6], ['EN_HESIL', 'sPlayerSil', 8], ['EN_GOLDSIL', 'sTreasureSil', 1], ['EN_FLAME', 'sVolcanoFlame', 5],
  ['EN_CAMEL', 'sCamel', 6], ['EN_CARAVAN', 'sCaravan1', 4], ['EN_CARAVANHER', 'sCaravan2', 4], ['EN_PALM', 'sPalmTree', 1], ['EN_SHRUB', 'sShrub', 1], ['EN_PALMNIGHT', 'sPalmTreeDark', 1], ['EN_SHRUBNIGHT', 'sShrubDark', 1],
  ['EN_IRON_BALL', 'sBall', 1], ['EN_CHAIN_LINK', 'sChain', 1]];
const actors = [
  {},
  { EN_RUN: 'sDamselRunL', EN_STAND: 'sDamselLeft', EN_FALL: 'sDamselFallL', EN_STUN: 'sDamselStunL', EN_LEFTPOSE: 'sDamselLeft', EN_JUMP: 'sDamselDieLR' },
  { EN_RUN: 'sTunnelRunL', EN_STAND: 'sTunnelLeft', EN_FALL: 'sTunnelFallL', EN_STUN: 'sTunnelStunL', EN_LEFTPOSE: 'sTunnelLeft', EN_JUMP: 'sTunnelDieLR' },
];
function pictures(hero = 0) {
  const pairs = [], frames = [], starts = {}, count = {};
  const artwork = hero ? between.sceneArt() : null;
  const pair = tile => {
    const i = pairs.findIndex(p => p.equals(tile));
    return i < 0 ? pairs.push(tile) - 1 : i;
  };
  const add = (sprite, i, turned, actor) => {
    const source = actor ? artwork.pieces(actor + 'Ending', i) : (() => {
      const s = json.sprites[sprite];
      if (!s) throw Error('no sprite ' + sprite);
      const f = s.frames[i], at = (f.bank - json.windowBankBase1K) * 1024;
      return f.pieces.map(([dy, n, attr, dx]) => [dy, chr.subarray(at + n * 32, at + n * 32 + 32), attr, dx]);
    })();
    frames.push(source.map(([dy, tile, attr, dx]) => [dy, pair(tile), turned ? attr ^ 64 : attr, turned ? -dx - 8 : dx]));
  };
  for (const [name, sprite, n, turned] of SPRITES) {
    starts[name] = frames.length;
    // oCaravan's rescued companion depends on who won. Each hero already
    // has an ending and credits sprite bank of their own.
    const model = hero === 1 && name === 'EN_CARAVANHER' ? 'sCaravan3' : sprite;
    for (let i = 0; i < n; i++) add(model, i, turned, actors[hero][name]);
    count[name] = Math.max(...frames.slice(starts[name]).map(f => f.length));
  }
  for (const [name, sprite] of between.HANDS) { starts[name] = frames.length; add(sprite, 0); }
  if (pairs.length > 256) throw Error(pairs.length + ' pairs of tiles in the ending, 256 fit');
  if (frames.length > 127) throw Error('too many pictures in the ending');
  return { pairs, frames, starts, count };
}

// --- the temple: rEnd, 640 wide. oEndPlat and the closed chest are part of it ---
const WALL = { '000000': 0, '070c10': 0, '10171f': 1, '1b2634': 2 }, CHEST = ['2c1613', '7b5443', 'b7875c', '926f51', 'e4c072'];
const count = (cell, keys) => { let n = 0; for (let i = 0; i < cell.data.length; i += 4) if (keys.includes(cell.data.subarray(i, i + 3).toString('hex'))) n++; return n; };
function look(cell) { // as compiler/art-screen-pack.js does it
  if (count(cell, CHEST)) return { pal: 1, map: { ...WALL, ...CHEST_MAP, '000000': 0, '10171f': 0, '1b2634': 0 } };
  if (count(cell, ['070c10', '10171f', '1b2634']) > 70) return { pal: 2, map: WALL };
}
function room(src, open) {
  const { inst } = src.index.rooms.find(r => r.name === 'rEnd'), im = image(640, 240), heads = new Map(); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
  for (const [, , o] of inst) if (!heads.has(o)) { const m = /^\/\/ sprite (\S+).*? depth (-?\d+)/.exec(fs.readFileSync(path.join(src.root, 'objects', o + '.gml'), 'utf8')); heads.set(o, m && src.sprites.has(m[1]) && o !== 'oPDummy' ? { sprite: m[1], depth: +m[2] } : null); }
  for (const [x, y, o] of inst.filter(i => heads.get(i[2])).sort((a, b) => heads.get(b[2]).depth - heads.get(a[2]).depth)) {
    let { sprite } = heads.get(o); if (o === 'oBigChest' && open) sprite = 'sBigChestOpen';
    const m = src.sprites.get(sprite); blit(im, src.sprite(sprite), x - m.ox, y - m.oy);
  }
  return im;
}
function temple() {
  const src = source(path.join(root, 'build/orig')), pals = [0, 1, 2, 3].map(i => palette('ending').slice(4 * i, 4 * i + 4)), banks = new BackgroundBanks(255);
  const encode = im => { const out = Array.from({ length: 80 }, () => Buffer.alloc(60));
    for (let y = 0; y < 15; y++) for (let x = 0; x < 40; x++) {
      const cell = crop(im, x * 16, y * 16, 16, 16), l = look(cell), pal = l?.pal ?? choose(histogram([cell], false), pals, false), { bank, ids } = banks.add(quantize(cell, pals[pal], false, l?.map));
      for (let q = 0; q < 4; q++) { const c = out[x * 2 + q % 2], r = y * 2 + (q >> 1); c[r] = ids[q]; c[r + 30] = pal << 6 | TEMPLE - 128 + bank; }
    } return out; };
  const shut = encode(room(src, false)), open = encode(room(src, true)), bytes = banks.bytes(); if (bytes.length > 2 * 4096) throw Error('the temple needs ' + bytes.length / 4096 + ' banks of tiles');
  const kinds = [], index = [];
  for (const c of shut.slice(FIRST, FIRST + COLUMNS)) { let i = kinds.findIndex(k => k.equals(c)); if (i < 0) i = kinds.push(c) - 1; index.push(i); }
  const cols = open.map((c, i) => c.equals(shut[i]) ? -1 : i).filter(i => i >= 0), rows = [...Array(30).keys()].filter(r => cols.some(c => open[c][r] !== shut[c][r] || open[c][r + 30] !== shut[c][r + 30]));
  const chest = { col: cols[0], row: rows[0], w: 10, h: rows.at(-1) - rows[0] + 1 }; chest.rows = Array.from({ length: chest.h }, (_, r) => Array.from({ length: chest.w }, (_, c) => [open[chest.col + c][chest.row + r], open[chest.col + c][chest.row + r + 30]]));
  return { shut, open, kinds, index, chest, tiles: bytes };
}
const asset = (name, frame = 0) => { const a = png.assets.find(a => a.name === name), f = a.frames[frame]; return { cols: f.cols, rows: f.rows, at: (c, r) => { const at = f.offset + (r * f.cols + c) * 2; return [maps[at], maps[at + 1] & 0xC0 | (maps[at + 1] & 63) + png.exramBase]; } }; };

// as compiler/art-front has them, but the second of the night is for its yellow letters
const DAY = [[15, 7, 23, 55], [15, 7, 39, 55], [15, 7, 23, 41], [15, 1, 33, 48]], NIGHTPAL = [[15, 1, 17, 49], [15, 1, 17, 40], [15, 1, 61, 48], [15, 7, 23, 55]];

// --- letters. colour of the letter, colour behind it. The big ones are sFont, 16 x 16 ---
const YELLOW = 0, NIGHT = 96, FRAME = 192, BIGS = [['y', 'YOU MADE IT!SPELUNKY', 2, 0], ['w', '$0123456789', 3, 0], ['n', 'SPELUNKY', 3, 1]];
function letters(game) {
  const own = fs.readFileSync(path.join(game, 'chr.bin')).subarray(0, 4096), out = Buffer.alloc(4096), big = Buffer.alloc(4096), index = { y: {}, w: {}, n: {} };
  for (let c = 0; c < 96; c++) for (const [at, ink, ground] of [[YELLOW, 2, 0], [NIGHT, 3, 1]]) for (let y = 0; y < 8; y++) {
    const on = own[(c + 32) * 16 + y] | own[(c + 32) * 16 + 8 + y], off = ~on & 255;
    out[(at + c) * 16 + y] = (ink & 1 ? on : 0) | (ground & 1 ? off : 0); out[(at + c) * 16 + 8 + y] = (ink & 2 ? on : 0) | (ground & 2 ? off : 0);
  }
  const src = source(path.join(root, 'build/orig')), GREY = { '000000': 0, ffffff: 3 };
  ['sMenuUL', 'sMenuTop', 'sMenuUR', 'sMenuLeft', 'sMenuRight', 'sMenuLL', 'sMenuBottom', 'sMenuLR'].forEach((n, i) => {
    const im = src.sprite(n); for (let q = 0; q < 4; q++) { const t = Buffer.alloc(64); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const p = ((y + (q >> 1) * 8) * im.w + x + q % 2 * 8) * 4, d = im.data.subarray(p, p + 4); t[y * 8 + x] = d[3] < 128 ? 0 : GREY[d.subarray(0, 3).toString('hex')] ?? (d[0] > 127 ? 3 : 0); } planar(t).copy(out, (FRAME + i * 4 + q) * 16); }
  });
  let n = 0;
  for (const [set, text, ink, ground] of BIGS) for (const c of new Set(text.replace(/ /g, ''))) {
    const g = src.sprite('sFont', c.charCodeAt(0) - 32); index[set][c] = n;
    for (let q = 0; q < 4; q++) { const t = Buffer.alloc(64); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const p = ((y + (q >> 1) * 8) * g.w + x + q % 2 * 8) * 4; t[y * 8 + x] = g.data[p + 3] >= 128 && g.data[p] > 127 ? ink : ground; } planar(t).copy(big, (n * 4 + q) * 16); }
    n++;
  }
  if (n > 64) throw Error('too many big letters'); return { small: out, big, index, count: n };
}

function build(game, out) {
  const variants = HERO_DATA.map((_, hero) => {
    const variant = pictures(hero), bytes = [], at = [];
    // The PPU shows sprites one line lower.
    for (const f of variant.frames) {
      at.push(bytes.length & 255, bytes.length >> 8);
      bytes.push(f.length);
      for (const [dy, p, attr, dx] of f) bytes.push(dy - 1 & 255, (p & 127) << 1 | p >> 7, attr, dx & 255);
    }
    return { ...variant, bytes, at };
  });
  const { frames, starts, count: pieces, bytes, at } = variants[0], t = temple(), l = letters(game);
  const fixups = JSON.parse(fs.readFileSync(path.join(ART, 'ending-fixups.json')));
  if (fixups.class !== 3) throw Error('ending accents must follow the ordinary sprites');
  function accents(pieces, tileIndex) {
    if (pieces.length > 8) throw Error('more than eight ending accents');
    const oam = pieces.flatMap((piece, i) => {
      const { x, y } = piece, index = tileIndex(piece, i);
      if (index > 255) throw Error('no room for the ending accents');
      return [y - 1, (index & 127) << 1 | index >> 7, 1, x];
    });
    while (oam.length < 32) oam.push(0xff, 0, 0, 0);
    return oam;
  }
  const crater = accents(fixups.crater, ({lo,hi}) => {
    const tile = Buffer.alloc(32);
    tile.set(lo); tile.set(hi, 8);
    return variants[0].pairs.push(tile) - 1;
  });
  const hillWindow = 5;
  for (const variant of variants) {
    // The desert can use the hero, treasure, jetpack, dust and carried items.
    const possible = [...variant.frames.slice(0, variant.starts.EN_HESIL), ...variant.frames.slice(variant.starts[between.HANDS[0][0]])];
    if (possible.some(frame=>frame.some(([,p])=>(p>>5)===hillWindow))) throw Error('the desert needs the hill sprite window');
    const jet=variant.frames[variant.starts.EN_JET];
    for (const frame of possible) if (frame!==jet&&frame.some(([,p,attr])=>{
      if ((attr&3)!==1) return false;
      const bytes=variant.pairs[p];
      return bytes.some((v,i)=>(i&8)===0&&(v&bytes[i+8])!==0);
    })) throw Error('the desert needs the jetpack ink for another sprite');
  }
  const hill = accents(fixups.hill, (piece,i)=>hillWindow*32+i);
  const table = (n, a) => [`CODE ${n}`, ...Array.from({ length: Math.ceil(a.length / 16) }, (_, i) => '  .byte ' + [...a.slice(16 * i, 16 * i + 16)].join(' ')), 'END-CODE'];
  const strip = cells => [...cells.map(c => c[0]), ...cells.map(c => c[1])], cells = (a, r) => Array.from({ length: a.cols }, (_, c) => a.at(c, r));
  const types = fs.readFileSync(path.join(game, 'items/item-types.fth'), 'latin1'), type = n => +(new RegExp(`^(\\d+) CONSTANT ${n}$`, 'm').exec(types) ?? (() => { throw Error('no ' + n); })())[1];
  // columns, then the hills of the day (rows 14-23, 48 columns, one palette), of the night, the moon, two columns of ground each
  const day = asset('day-wide'), night = asset('night-wide'), moon = asset('sMoon'), data = [], place = {}, put = (n, a) => { place[n] = data.length; data.push(...a); };
  const flat = (a, c0, cols, r0, rows, step = 1) => { const seen = new Set(), o = []; for (let r = r0; r < r0 + rows; r++) for (let c = c0; c < c0 + cols; c += step) { const [n, e] = a.at(c, r); o.push(n); seen.add(e); } return [o, seen]; };
  const one = (n, [o, seen]) => { if (seen.size !== 1) throw Error(n + ' has several colours: ' + [...seen]); put(n, o); place[n + '_EX'] = [...seen][0]; };
  const both = (n, a, cols, r0, rows) => put(n, Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => a.at(c, r0 + r))).flatMap(strip));
  put('EN_COLUMNS', t.index); put('EN_KINDS', t.kinds.flatMap(k => [...k]));
  one('EN_DAYHILLS', flat(day, 0, 48, 14, 10)); both('EN_NIGHTHILLS', night, 32, 14, 9); both('EN_MOON', moon, 12, 0, 12);  // these have a palette and a bank for each cell
  one('EN_DAYSAND', flat(day, 0, 2, 24, 6)); one('EN_NIGHTSAND', flat(night, 0, 2, 23, 7));
  // The fountain: its top, two lines, then eight lines that repeat, three pictures of them. Its tiles get a bank of their own; 255 is nothing
  const plat = asset('sEndPlat'), pack = fs.readFileSync(path.join(ART, 'front-background.chr')), lava = [Buffer.alloc(16)], spr = [];
  const line = (frame, r) => { const a = asset('sLavaSpray', frame); for (let c = 0; c < 10; c++) { const [n, e] = a.at(c, r), at = ((e & 63) - png.exramBase) * 4096 + n * 16, t = n === 255 ? lava[0] : pack.subarray(at, at + 16); if (n !== 255 && e >> 6 !== 3) throw Error('the fountain has several colours'); let i = lava.findIndex(o => o.equals(t)); if (i < 0) i = lava.push(Buffer.from(t)) - 1; spr.push(i); } };
  line(0, 0); line(0, 1); for (const f of [0, 1, 2]) for (let r = 8; r < 16; r++) line(f, r);
  if (lava.length > 256) throw Error('too many tiles in the fountain');
  const text = []; CREDITS.forEach((page, i) => page.forEach(([x, y, s, yellow]) => text.push(y / 8, x / 8 | (yellow ? 128 : 0), s.length, i + 1, ...Buffer.from(s)))); text.push(255);
  put('EN_PLAT', [0, 1].flatMap(r => strip(cells(plat, r))));
  put('EN_SPRAYLINES', spr);
  put('EN_CHEST', t.chest.rows.flatMap(strip));
  put('EN_DAYPAL', [...DAY, ...json.paletteSets.tunnel].flat());
  put('EN_NIGHTPAL', [...NIGHTPAL, ...json.paletteSets.tunnel].flat());
  put('EN_CREDITS', text);
  put('EN_WORDS', [...[[8, 2, 4, 'FINAL SCORE:'], [12, 5, 4, 'TIME:'], [13, 6, 4, 'KILLS:'], [14, 7, 4, 'SAVES:'], [14, 8, 4, 'YOU SHALL BE REMEMBERED'], [15, 8, 11, 'AS A HERO.']].flatMap(([line, status, col, t]) => [line, status, col, ...(status < 8 ? [0x77, 0xE0] : [0x3F, 0]), t.length, ...Buffer.from(t)]), 255]);
  put('EN_FIXUP_OAM', crater);
  put('EN_HILL_OAM', hill);
  put('EN_PICTURES', at);
  put('EN_PIECES', bytes);
  for (const [name, bank] of [['ending', BANK], ['credits', CREDITS_BANK]]) fs.writeFileSync(path.join(out, name + '-data.fth'), ['\\ Made by forth/tools/ending-pack.js', 'DECIMAL', `${BANK | 128} CONSTANT ENDING_BANK`, `${CREDITS_BANK | 128} CONSTANT CREDITS_BANK`, `${bank | 128} CONSTANT LN_BANK`, `${SONGS.victory} CONSTANT VICTORY_SONG`, `${SONGS.credits} CONSTANT CREDITS_SONG`, '240 CONSTANT EN_EMPTY',
    `${FONT - 128} CONSTANT EN_FONT`, `${BIG - 128} CONSTANT EN_BIG`, `${FIRST} CONSTANT EN_FIRST`, `${3 << 6 | LAVA - 128} CONSTANT EN_LAVA`, `${NIGHT} CONSTANT EN_NIGHTFONT`, `${FRAME} CONSTANT EN_FRAME`, `${t.chest.col & 31} CONSTANT EN_CHESTAT`, `${t.chest.row} CONSTANT EN_CHESTY`,
    `${FIXUP_DRAW} CONSTANT EN_FIXUPS`, `${fixups.hillChr} CONSTANT EN_HILL_CHR`, `${0x5120+hillWindow} CONSTANT EN_HILL_WINDOW`, `${CHAIN_DRAW} CONSTANT EN_CURSED_DRAW`, ...Object.entries(place).map(([n, v]) => `${n.endsWith('_EX') ? v : 0xA000 + v} CONSTANT ${n}`), ...SPRITES.map(([n]) => `${starts[n]} CONSTANT ${n}`),
    ...table('EN_ART_BANKS', HERO_DATA.map(n => n | 128)), ...table('EN_CHR_HIGH', HERO_CHR.map(n => n >> 6)), ...table('EN_CHR_LOW', HERO_CHR.map(n => (n & 63) * 4)),
    ...table('EN_HANDS', [...between.HANDS.flatMap(([n]) => [type(n), starts[n]]), 0]),         ...table('EN_YOUMADEIT', [...'YOU MADE IT!'].map(c => c === ' ' ? 255 : l.index.y[c] * 4)), ...table('EN_SPELUNKY', [...'SPELUNKY'].map(c => l.index.y[c] * 4)), ...table('EN_SPELUNKYN', [...'SPELUNKY'].map(c => l.index.n[c] * 4)),
    `${l.index.w.$ * 4} CONSTANT EN_DOLLAR`, `${l.index.w[0] * 4} CONSTANT EN_ZERO`, ''].join('\n'));
  for (const [hero, variant] of variants.entries()) {
    const sprites = Buffer.alloc(8192);
    variant.pairs.forEach((p, i) => p.copy(sprites, i * 32));
    fs.writeFileSync(path.join(out, 'ending-sprites-' + hero + '.bin'), sprites);
    const own = Buffer.from([...data.slice(0, place.EN_PICTURES), ...variant.at, ...variant.bytes]);
    if (own.length > FIXUP_DRAW - 0xa000) throw Error('too much in ending bank ' + HERO_DATA[hero] + ': ' + own.length);
    fs.writeFileSync(path.join(out, 'ending-data-' + hero + '.bin'), own);
  }
  const stones = Buffer.alloc(8192); t.tiles.copy(stones);
  const molten = Buffer.alloc(4096); lava.forEach((t, i) => t.copy(molten, i * 16));
  fs.writeFileSync(path.join(out, 'ending-tiles.bin'), Buffer.concat([l.small, stones, l.big, molten]));
  console.log(`ending: ${frames.length} pictures per character, ${variants.map(set => set.pairs.length).join('/')} of 256 pairs of tiles, ${data.length} bytes in bank ${DATA}`, 'pieces', JSON.stringify(pieces));
}
function linkChain(out) {
  const syms = new Map(fs.readFileSync(path.join(out, 'ending.sym'), 'latin1').trim().split('\n')
    .map(line => [line.slice(5), parseInt(line, 16)]));
  function load(file, start) {
    const lines = fs.readFileSync(path.join(root, 'forth/forth', file+'.asm'), 'latin1').split('\n');
    return assemble(file, lines.map((line, i) => [line, i + 1]), start, n => syms.get(n));
  }
  const accents = load('ending-fixups', FIXUP_DRAW), chain = load('ending-chain', CHAIN_DRAW);
  if (FIXUP_DRAW + accents.length > CHAIN_DRAW || CHAIN_DRAW + chain.length > 0xc000) throw Error('ending helpers exceed their data bank');
  const code = Buffer.alloc(CHAIN_DRAW - FIXUP_DRAW + chain.length);
  Buffer.from(accents).copy(code);
  Buffer.from(chain).copy(code, CHAIN_DRAW - FIXUP_DRAW);
  return { code, offset: FIXUP_DRAW - 0xa000 };
}

if (require.main === module) build(...process.argv.slice(2));
module.exports = { linkChain, BANK, SONGS, EFFECTS, CHR, FONT, TEMPLE, BIG, LAVA, CREDITS_BANK, DATA, HERO_DATA, HERO_CHR, RECORD, FIRST, COLUMNS, SPRITES, pictures, temple, asset, letters, palette, room, look };
