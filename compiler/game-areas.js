#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// Levels 5-16 in the game's ROM. For forth/game.sh and forth/game-areas.sh.
//   game-areas.js bank GAME TITLE OUT        OUT/area-bank-data.fth, OUT/area-window.fth: for forth/forth/game-area-bank.fth, with the words of the finished game
//   game-areas.js join GAME TITLE OUT GEN    TITLE/title.nes with the areas' banks -> OUT/areas.nes. GEN = build/gen-areas/gen-areas.bin
// What differs between the areas for the game's code lies in a block at D800 of each data bank; its first part is copied into RAM at 0100,
// the deep end of the return stack: game.js and game-areas.js fail if that comes below 0170. USE-AREA of forth/forth/game-area.fth loads it anew for each level.
const fs = require('fs'), path = require('path');
const AREAS = ['mines', 'jungle', 'ice', 'temple', 'olmec'], K8 = 0x2000, K4 = 0x1000;
const behind = require('../forth/tools/behind');
const colour = require('./blink-colour');
const { assemble } = require('../forth/tools/asm');
const { EYE_PALETTE, EYE_INKS } = require('./art-xoc');
const CITY_BANK = 92, CITY_ENTRY = 0xDDA0, CITY_FIRST = 0xDD81, CITY_INK_ENTRY = 0xCF80;
const CITY_TILES = 0xDE80, CITY_ATTR = 0xDF00;
const QUADRANT_MARK = 0xE4, QUADRANT_LOOKS = 30;
const CITY_HUD = 126;
const altarTiles = require('./altar-tiles');
let orig;
const original = () => orig ??= require('./art-images').source('build/orig');
const firstHud1K = bank => (bank & 63) * 4;
const TABLES = 0x100, BLOCK = 0xD800, CODE = 0xD880;
const PALETTE_VARIANTS = 0xDB00, PALETTE_END = 0xDB80, PALETTE_BYTES = 3 * 32;
const SONGS = ['lush', 'ice', 'temple', 'boss'], SONG = 56, GEN = 32;
const kinds = () => require('./kinds').romKinds().kinds;
// [name, bytes, value for an area's looks]; the names are used by the game's Forth files as places in RAM
const cave = n => Array.from({ length: 16 }, (_, i) => n[`bgCave_${i & 3}_${i >> 2}`] ?? fail('bgCave ' + i));
const range = (n, name, cells) => { const l = Array.from({ length: cells }, (_, i) => n[`${name}_${i}_0`]); return l.some(v => v === undefined) ? null : [Math.min(...l), Math.max(...l)]; };
const NONE = [255, 0];
const pair = (n, name) => [n[name] ?? 0, n[name + 'Big'] ?? 0];
const FIELDS = [
  ['IG_KIND_FLAGS', () => kinds().length, () => kinds().map(k => k.flags)],
  ['L_CAVE', () => 16, cave],
  ['L_BLOCKS', () => 1, (n, a, rest) => [a === 4 ? Math.min(...rest, n.sDice1) : a ? 0 : n.sBrick]],
  ['L_LEDGE', () => 4, (n, a) => [[range(n, 'bgCaveTop', 2), NONE], [[range(n, 'bgCaveTop2', 5), range(n, 'bgCaveTop4', 2)]].flat(), [range(n, 'bgCaveTop3', 2), NONE],
    [range(n, 'bgCaveTop4', 2), range(n, 'bgCaveTop2', 5)], [range(n, 'bgCaveTop4', 2), NONE]][a].flat()],   // the edges above walls, two ranges
  ['L_PUSHBLOCK', () => 1, n => [n.sBlock]], ['L_WEB', () => 1, n => [n.sWeb]], ['L_CHEST', () => 1, n => [n.sChest]], ['L_LAMPS', () => 2, n => [n.sLamp, n.sLampRed]],
  ['L_GOLD', () => 4, (n, a) => [['sBrickGold', 'sBrickGold'], ['sLushGold', 'sTempleGold'], ['sDarkGold', 'sDarkGold'], ['sTempleGold', 'sLushGold'], ['sTempleGold', 'sTempleGold']][a].flatMap(p => pair(n, p))],   // small and big, twice
  ['L_BLOCKS_LAST', () => 1, (n, a, rest) => [a === 4 ? Math.max(...rest, n.sDice1 + 5) : 255]],
  ['L_SPIKES', () => 1, n => { if (n.sSpikesBlood !== n.sSpikes + 1) fail('red spikes do not follow the spikes'); return [n.sSpikes]; }],   // FX_BLOODY
];
function fail(s) { throw Error('game-areas: ' + s); }
function places() { let at = TABLES; const all = {}; for (const [n, size] of FIELDS) { all[n] = at; at += size(); } if (at > 0x170) fail('the tables are too long'); return { all, size: at - TABLES }; }
// for out/game-data.fth, in place of numbers: HEX and DECIMAL as there
const constants = () => Object.entries({...places().all, CITY_LEVEL_BANK: CITY_BANK | 128, CITY_INK_ENTRY, ICE_LEVEL_BANK: require('../forth/tools/area-data').areas[2].prg | 128})
  .filter(([n]) => n !== 'IG_KIND_FLAGS').map(([n, a]) => `${a} CONSTANT ${n}`);
const looksOf = (game, a) => JSON.parse(fs.readFileSync(a ? `build/art/${AREAS[a]}/looks.json` : path.join(game, 'art/looks.json')));
function block(game, a) {
  const { areas } = require('../forth/tools/area-data'), n = looksOf(game, a), l = areas[a], rest = require('./game-bank').restLooks(n, a), used = [...rest].filter(Boolean);
  const copied = FIELDS.flatMap(([name, size, value]) => { const v = value(n, a, used); if (v.length !== size() || v.some(b => !Number.isInteger(b) || b < 0 || b > 255)) fail(`${name} of ${AREAS[a]}: ${v}`); return v; });
  const out = Buffer.alloc(CODE - BLOCK);
  out.set(copied);
  // frame bank, number, sprite base, region, first HUD bank
  out.set([l.frameFirst | 128, a, base(a), l.region, firstHud1K(l.hud4K)], 0x70);
  return { bytes: out, rest };
}
const base = a => a ? JSON.parse(fs.readFileSync(`build/art/${AREAS[a]}/area-layout.json`)).windowBankBase1K : 32;
const address = (file, name) => parseInt(fs.readFileSync(file, 'latin1').split('\n').find(l => l.slice(5) === name) ?? fail('no word ' + name), 16);

function bank(game, title, out) {
  const start = fs.readFileSync(path.join(game, 'start-data.fth'), 'latin1'), word = (s, n) => (new RegExp(`^CODE ${n}[ \\n][^]*?^END-CODE.*\\n`, 'm').exec(s) ?? fail('no word ' + n))[0];
  const hex = v => v.toString(16).toUpperCase(), { size } = places(), word_ = n => address(path.join(title, 'game.sym'), n), named = { A_INITSCREEN: word_('INIT_SCREEN'), A_WITHBANK: word_('WITH-BANK'), A_TITLEDOOR: word_('TITLE_DOOR') - 2, A_OLMECBANK: 91 | 128, A_BLOCK: BLOCK, A_TABLES: TABLES, A_COPIED: size, A_FRAMEBANK: BLOCK + 0x70, A_NUMBER: BLOCK + 0x71, A_SPRITES: BLOCK + 0x72, A_REGION: BLOCK + 0x73, A_HUD: BLOCK + 0x74, A_RESTLOOKS: 0xD700, T_DICE: require('./things').romThings().THING.dice };
  const known = fs.readFileSync(path.join(title, 'title-link.fth'), 'latin1');
  fs.writeFileSync(path.join(out, 'area-bank-data.fth'), ['\\ Made by compiler/game-areas.js', 'HEX', ...Object.entries(named).filter(([n]) => !known.includes(` CONSTANT ${n}\n`)).map(([n, v]) => `${hex(v)} CONSTANT ${n}`),
    `CODE A_PAD\n  .rep ${CODE - 0xC000 - 2}\n  .byte 0\n  .end\nEND-CODE`, 'DECIMAL', word(start, 'WAKES'), ''].join('\n'));
  fs.writeFileSync(path.join(out, 'area-window.fth'), 'HEX\n' + word(fs.readFileSync('forth/forth/area-load.fth', 'latin1'), 'AREA-WINDOW-ON').replace('AREA-WINDOW-ON', 'A_WINDOW') + 'DECIMAL\n');
}

function cityBank(game, temple, file, base4K, names, masks, spriteWindow) {
  const data = Buffer.from(temple), looks = file('city-looks.bin');
  data[BLOCK - 0xC000 + 0x74] = firstHud1K(CITY_HUD);
  const palette = file('city-pal.bin'), xoc = file('city-xoc.bin');
  if (looks.length !== 1280 || palette.length !== 32 || xoc.length !== 1 + QUADRANT_LOOKS * 8 || xoc[0] > 256 - QUADRANT_LOOKS) fail('invalid City art tables');
  looks.copy(data, 0, 0, 0x400);
  for (let id = 0; id < 256; id++) data[0x400+id] = looks[0x400+id] + base4K;
  behind.packBehind(names, data, masks).copy(data, behind.ADDRESS - 0xC000);
  for (let id = xoc[0]; id < xoc[0] + QUADRANT_LOOKS; id++) {
    for (let q = 0; q < 4; q++) data[q*256+id] = behind.MARK;
  }
  palette.copy(data, 0x500);
  for (let a = PALETTE_VARIANTS; a < PALETTE_END; a += 32) palette.copy(data, a - 0xC000);
  const length = QUADRANT_LOOKS * 4;
  installQuadrantTiles(game, data, xoc[0], xoc.subarray(1, 1 + length),
    xoc.subarray(1 + length).map(attr => attr + base4K));
  const { pieces } = JSON.parse(file('city-fixups.json'));
  if (!pieces.length || pieces.length > 32 || pieces.some(p => p.class !== 3 || p.x < 0 || p.x > 72 || p.y < 0 || p.y > 80)) fail('invalid Lady Xoc fix-ups');
  const at = 0xCC00, limit = 0xD000, symbols = new Map();
  for (const l of fs.readFileSync(path.join(game,'game.sym'),'latin1').trim().split('\n')) symbols.set(l.slice(5),parseInt(l,16));
  symbols.set('WAIT_SPARE_ADDR', symbols.get('WAIT_SPARE'));
  symbols.set('XOC_PATH', symbols.get('HEAD') + 24);
  symbols.set('XOC_LOOK_TOP', symbols.get('LOOK') + 18 * 42 + 3);
  symbols.set('XOC_COUNT', pieces.length);
  symbols.set('XOC_FIRST', CITY_FIRST);
  symbols.set('XOC_CHR', spriteWindow);
  symbols.set('XOC_EYES', pieces.filter(p => p.palette === EYE_PALETTE).length);
  symbols.set('XOC_BLUE', EYE_INKS[0]);
  symbols.set('XOC_GLINT', EYE_INKS[1]);
  symbols.set('XOC_EYE_PALETTE', EYE_PALETTE);
  symbols.set('XOC_ORIGINAL_BLUE', palette[16 + EYE_PALETTE * 4 + 2]);
  symbols.set('XOC_ORIGINAL_GLINT', palette[16 + EYE_PALETTE * 4 + 3]);
  symbols.set('XOC_REACH', Math.max(...pieces.map(p => p.y)) + 31);
  // the most pairs on one line of each pair's span, counting it and those before it
  const span = pieces.map((p, i) => Math.max(...Array.from({ length: 16 }, (_, k) => p.y + k)
    .map(y => pieces.slice(0, i + 1).filter(q => q.y <= y && y < q.y + 16).length)));
  const table = (name, field) => name + ': .byte ' + pieces.map(field).join(' ');
  const source = [
    fs.readFileSync('forth/forth/city-fixups.asm','latin1'),
    table('XOC_X', p => p.x), table('XOC_Y', p => p.y), table('XOC_TILE', (_, i) => i * 2),
    table('XOC_PAL', p => p.palette), table('XOC_LOOK', p => p.cell),
    table('XOC_SPAN', (_, i) => span[i]),
    table('XOC_CELL', p => (p.cell / 5 | 0) * 42 + p.cell % 5),
  ].join('\n').split('\n').map((line,i)=>[line,i+1]);
  const native = Buffer.from(assemble('Lady Xoc fix-ups',source,at,n=>symbols.get(n)));
  const inks = fs.readFileSync('forth/forth/city-ink.asm','latin1').split('\n').map((line,i)=>[line,i+1]);
  const publish = Buffer.from(assemble('Lady Xoc palette swap',inks,CITY_INK_ENTRY,n=>symbols.get(n)));
  if (at + native.length > CITY_INK_ENTRY || CITY_INK_ENTRY + publish.length > limit ||
      data.subarray(at-0xC000,limit-0xC000).some(Boolean)) fail('no City bank room for Lady Xoc fix-ups');
  native.copy(data,at-0xC000);
  publish.copy(data,CITY_INK_ENTRY-0xC000);
  return data;
}

function iceQuadrantTiles(game, data, quarters, masks) {
  if (quarters.length !== 1024) fail('invalid Ice Caves quadrant table');
  const edits = [];
  for (const [at, palette] of quarters.entries()) {
    if (palette === 255) continue;
    if (palette > 3 || data[at] === behind.MARK) fail('invalid Ice Caves quadrant at ' + at);
    edits.push(at);
  }
  if (!edits.length) return;
  const ids = edits.map(at => at & 255), first = Math.min(...ids), last = Math.max(...ids);
  if (last - first >= QUADRANT_LOOKS || masks.subarray(first, first + QUADRANT_LOOKS).some(Boolean))
    fail('Ice Caves quadrant LOOKs overlap the backdrop or exceed the decoder range');

  const tiles = Buffer.alloc((last - first + 1) * 4), attrs = Buffer.alloc(tiles.length);
  for (const at of edits) {
    const id = at & 255, i = (id - first) * 4 + (at >> 8);
    tiles[i] = data[at];
    attrs[i] = (quarters[at] << 6) | (data[1024 + id] & 63);
    data[at] = behind.MARK;
  }
  installQuadrantTiles(game, data, first, tiles, attrs);
}

function installQuadrantTiles(game, data, first, tiles, attrs) {
  data[behind.ADDRESS + behind.SIZE - 1 - 0xC000] = QUADRANT_MARK;
  data[CITY_FIRST - 0xC000] = first;
  tiles.copy(data, CITY_TILES - 0xC000);
  attrs.copy(data, CITY_ATTR - 0xC000);

  const symbols = new Map();
  for (const name of ['game.sym','light/light.sym']) {
    for (const l of fs.readFileSync(path.join(game,name),'latin1').trim().split('\n')) symbols.set(l.slice(5),parseInt(l,16));
  }
  for (const [name,value] of Object.entries({CITY_FIRST,CITY_TILES,CITY_ATTR})) symbols.set(name,value);
  const source = fs.readFileSync('forth/forth/city-tiles.asm','utf8').split('\n').map((l,i)=>[l,i+1]);
  const code = Buffer.from(assemble('Quadrant tile decoder',source,CITY_ENTRY,n=>symbols.get(n)));
  if (CITY_ENTRY + code.length > CITY_TILES) fail('quadrant tile decoder overlaps its tables');
  code.copy(data,CITY_ENTRY - 0xC000);
}

function join(game, title, out, gen) {
  const { areas, heroFrameBanks, damselFrameBanks, packAreaData } = require('../forth/tools/area-data'), { packFrames } = require(path.resolve(game, 'src/forth/tools/pack-frames.js')), G = require('./game-bank'), { packSong } = require('./sound-bank');
  const rom = Buffer.from(fs.readFileSync(path.join(title, 'title.nes'))), PRG = 128 * K8;
  if (rom.length !== 16 + 2 * PRG) fail('title.nes is not of 1 MB and 1 MB');
  const at = n => rom.subarray(16 + n * K8, 16 + (n + 1) * K8), tiles = n => rom.subarray(16 + PRG + n * K4);
  const put = (n, bytes) => { if (at(n).some(b => b && b !== 255)) fail(`bank ${n} is in use`); if (bytes.length > K8) fail(`bank ${n} is too full`); bytes.copy(at(n)); };
  const chr = (n, bytes, last) => { if (n + Math.ceil(bytes.length / K4) > last) fail('too many tiles at ' + n); if (tiles(n).subarray(0, bytes.length).some(b => b && b !== 255)) fail(`tiles ${n} are in use`); bytes.copy(tiles(n)); };
  // the code of the data banks
  const code = fs.readFileSync(path.join(out, 'area-bank.bank')).subarray(CODE - 0xC000), door = address(path.join(out, 'area-bank.sym'), 'A_DOOR');
  if (CODE + code.length > PALETTE_VARIANTS) fail('the code of the data banks overlaps the palette variants');
  const finish = (a, to) => { const b = block(game, a); b.bytes.copy(to, BLOCK - 0xC000); code.copy(to, CODE - 0xC000); to.set([0x4C, door & 255, door >> 8], K8 - 3); return b; };
  const mines = Buffer.from(at(2));
  const empty = bytes => bytes.every(b => b === 0 || b === 255);
  const variantAt = PALETTE_VARIANTS - 0xC000;
  const backdropAt = behind.ADDRESS - 0xC000;
  const variants = fs.readFileSync(path.join(game, 'art/pal-levels.bin'));
  const policyAt=PALETTE_END-0xC000;
  if (!empty(mines.subarray(BLOCK - 0xC000, variantAt)) ||
      !mines.subarray(variantAt, variantAt + PALETTE_BYTES).equals(variants) ||
      !empty(mines.subarray(variantAt + PALETTE_BYTES, policyAt)) ||
      !mines.subarray(policyAt,policyAt+128).equals(G.shopTiles(0)) ||
      !empty(mines.subarray(policyAt+128,backdropAt)) ||
      !empty(mines.subarray(backdropAt + behind.SIZE))) fail('unexpected data in bank 2 after D800');
  finish(0, at(2));
  const generator = fs.readFileSync(gen); if (generator.length !== 8 * K8) fail(gen);
  for (let i = 0; i < 8; i++) put(GEN + i, generator.subarray(i * K8, (i + 1) * K8));
  SONGS.forEach((s, i) => put(SONG + i, Buffer.from(packSong(fs.readFileSync(`build/sound/${s}.bin`)))));
  const mine = JSON.parse(fs.readFileSync(path.join(game, 'art/sprites.json')));
  const minesFile = f => fs.readFileSync(path.join(game, 'art', /^(schr|frame|rope-double)/.test(f) ? 'window' : '', f));
  const draw = fs.readFileSync(path.join(game, 'draw-5.bin'));
  const layers = fs.readFileSync(path.join(game, 'game-hero-layers.bin'));
  const aliases = G.heroAliases();
  const marker = fs.readFileSync(path.join(game, 'game-blink-mark.bin'));
  const mineHero = G.heroPage(minesFile, mine, false, aliases[0]), mineDamsel = G.heroPage(minesFile, mine, true, aliases[0]);
  const heroFrames = (hero, spriteBase, supplemental = []) => {
    const packed = packFrames(hero.frames, { ...hero.windows, base: spriteBase, supplemental, recordLimit: G.BLINK_LOCAL - 0xC000 });
    draw.copy(packed, 0xF00);
    marker.copy(packed, G.BLINK_LOCAL - 0xC000);
    layers.copy(packed, G.HERO_DRAW_ORIGIN - 0xC000);
    return packed;
  };
  put(damselFrameBanks[0], heroFrames(mineDamsel, base(0)));
  const layouts = [], minesReach = [undefined, G.GUESTS2].map(g => G.withGuests(minesFile, mine, g));
  const colourPages = new Map(), mineColour = colour.read(path.join(game, 'art', 'window'));
  const colourArt = [mineColour];
  minesReach.forEach((p, i) => colourPages.set(5 + i, colour.records(p, mineColour, i === 0)));
  for (let a = 1; a < 5; a++) {
    const art = `build/art/${AREAS[a]}`, l = areas[a], layout = JSON.parse(fs.readFileSync(`${art}/area-layout.json`));
    const file = f => fs.readFileSync(path.join(art, /^(schr|frame|rope-double)/.test(f) ? 'window' : '', f));
    // tiles: the background, the piece for ropes, then the windows of the sprites
    const windows = Array.from({ length: layout.spriteBytes / K8 }, (_, i) => `schr${i ? '-' + i : ''}.bin`), bg = file('chr.bin');
    if (layout.physicalBase4K !== l.chr4K || layout.windowBankBase1K !== base(a)) fail('layout of ' + AREAS[a]);
    const first = l.region * 64 + base(a) / 4, last = l.chr4K + l.banks4K;
    const rope = fs.readFileSync(`${art}/window/rope-overlay.chr`);
    chr(l.chr4K, bg, first); chr(l.chr4K + bg.length / K4, rope, first);
    const windowLayout = JSON.parse(file('window/sprite-window-layout.json'));
    const spriteData = Buffer.concat(windows.map(file)).subarray(0, windowLayout.bankCount * 1024);
    if (a !== 4) chr(first, spriteData, last);
    if (altarTiles.COPIES[a]) altarTiles.install(original(), a, tiles(0), first * 4, windowLayout.bankCount);
    if (l.hud4K && !tiles(l.hud4K).subarray(0, K4).equals(tiles(0).subarray(0, K4))) chr(l.hud4K, Buffer.from(tiles(0).subarray(0, K4)), 192);
    if (!tiles(l.hud4K).subarray(0, K4).equals(tiles(0).subarray(0, K4))) fail('letters of ' + AREAS[a]);
    if (a === 3) {
      const alternate = file('lava-crest.chr'), crest = 3 * 64 + l.chr4K % 64;
      if (alternate.length !== bg.length) fail('wrong size for the Temple lava CHR');
      chr(crest, Buffer.concat([alternate, rope]), 256);
    }
    // the two pages of sprites that the game draws, with the numbers of the mines, then the pages with the area's own
    const sprites = JSON.parse(file('sprites.json'));
    const olmec = a === 4 && require('./olmec-pages').install({ file: minesFile, sprites: mine }, { file, sprites }, minesReach,
      spriteData, windowLayout);
    const guestWindows = [];
    if (olmec) {
      const roomBytes = (last - first) * K4;
      chr(first, olmec.chr.subarray(0, roomBytes), last);
      if (olmec.chr.length > roomBytes) {
        // Bank 189 is free after the scene art and before the HUD.
        const guestBank = 189, overflow = olmec.chr.subarray(roomBytes);
        chr(guestBank, overflow, guestBank + 1);
        const from = roomBytes / 1024, to = (guestBank - first) * 4;
        for (let i = 0; i < overflow.length / 1024; i++) guestWindows.push(to + i);
      }
    }
    const placeWindows = page => {
      if (!guestWindows.length) return page;
      const from = (last - first) * 4;
      const banks = page.windows.banks.map(bank => {
        if (bank === 255 || bank < from) return bank;
        const extra = guestWindows[bank - from];
        if (extra === undefined) fail('no CHR bank for Olmec sprite window ' + bank);
        return extra;
      });
      return { ...page, windows: { ...page.windows, banks } };
    };
    const hero = G.heroPage(file, sprites, false, aliases[a]), damsel = G.heroPage(file, sprites, true, aliases[a]);
    for (const [page, minesPage, bank] of [[hero, mineHero, heroFrameBanks[a]], [damsel, mineDamsel, damselFrameBanks[a]]]) {
      for (const k of 'lrud') if (page.reach[k] > Math.max(minesPage.reach[k], G.BIG[k])) fail(`a hero picture of ${AREAS[a]} exceeds the drawing bounds`);
      const numbered = JSON.stringify(page.named) === JSON.stringify(minesPage.named) ? page : G.alignHeroPage(page, minesPage);
      put(bank, heroFrames(placeWindows(numbered), base(a), guestWindows));
    }
    const pages = olmec ? olmec.pages.map(placeWindows) : [G.withGuests(file, sprites), G.withGuests(file, sprites, G.GUESTS2)];
    const creatureColour = colour.read(path.join(art, 'window'));
    colourArt.push(creatureColour);
    pages.forEach((p, i) => {
      colourPages.set(l.frameFirst + i, colour.records(p, creatureColour, i === 0, p.colourOrigins, mineColour));
      const key = olmec ? 'at' : 'named';
      if (JSON.stringify(p[key]) !== JSON.stringify(minesReach[i][key])) fail(`page ${i} of ${AREAS[a]} has other numbers than in the mines`);
      for (const k of 'lrud') if (p.reach[k] > Math.max(minesReach[0].reach[k], minesReach[1].reach[k])) fail(`a picture of ${AREAS[a]} is bigger than those of the mines`);
      const bytes = packFrames(p.frames, { ...p.windows, base: base(a), supplemental: guestWindows });
      draw.copy(bytes, 0xF00);
      put(l.frameFirst + i, bytes);
    });
    const own = require('./area-beasts').page(AREAS[a]);                     // the third page: this area's creatures
    if (own) {
      colourPages.set(l.frameFirst + 2, colour.records(own, creatureColour, false));
      for (const k of 'lrud') if (own.reach[k] > Math.max(minesReach[0].reach[k], minesReach[1].reach[k], G.BIG[k])) fail(`a creature of ${AREAS[a]} is bigger than those of the mines and than BIG`);
      const bytes = packFrames(own.frames, { ...placeWindows(own).windows, base: base(a), supplemental: guestWindows });
      draw.copy(bytes, 0xF00); put(l.frameFirst + 2, bytes);
    }
    if (!olmec) for (const name of Object.values(G.ANIMS)) {
      const indices = (sprite, page) => sprite.frames.map(frame => sprite.page ? page.at[sprite.page + ':' + frame] : frame);
      if (JSON.stringify(indices(sprites[name], pages[0])) !== JSON.stringify(indices(mine[name], minesReach[0])))
        fail(`${name} of ${AREAS[a]} has different gameplay frame numbers`);
    }
    // looks, colours, what the items' code asks of a type: as in bank 2, with this area's looks
    const names = JSON.parse(file('looks.json')), looks = file('looks.bin'), palette = file('pal.bin');
    const masks = behind.floorMasks(names, looks, bg);
    fs.writeFileSync(path.join(game, 'art', 'behind-' + a + '.bin'), masks);
    const from = Buffer.from(mines), data = (() => { const { rest } = block(game, a); Buffer.from(rest).copy(from, 0x1700); return packAreaData(a, { looks, palette, kindFlags: Buffer.from(kinds().map(k => k.flags)), spriteBase: base(a), frameBanks: [l.frameFirst, l.frameFirst + 1], base: from }); })();
    mines.copy(data, 0x600, 0x600, 0x1700);
    // Later areas reuse their own palette in all three variant slots.
    for (let i = 0; i < PALETTE_BYTES; i += 32) palette.copy(data, variantAt + i);
    G.shopTiles(a).copy(data,policyAt);
    behind.packBehind(names, data, masks).copy(data, backdropAt);
    if (a === 2) iceQuadrantTiles(game, data, file('ice-quarters.bin'), masks);
    finish(a, data); put(l.prg, data);
    if (a === 3) {
      const window = base(a) + windowLayout.bankCount, accents = file('city-fixups.chr');
      const physical = l.region * 256 + window, at = 16 + PRG + physical * 1024;
      if (window > 255 || physical >= last * 4 || accents.length !== 1024 ||
          rom.subarray(at,at+1024).some(Boolean)) fail('no sprite CHR window for Lady Xoc');
      accents.copy(rom,at);
      put(CITY_BANK, cityBank(game,data,file,l.backgroundBase,names,masks,window));
    }
    layouts.push(`${AREAS[a]}: ${bg.length >> 10} + ${olmec ? olmec.chr.length / 1024 : spriteData.length / 1024} KB of tiles`);
  }
  // City BG2 uses brown, green and gold. Keep its bomb with those inks.
  const hud = Buffer.from(tiles(0).subarray(0, K4));
  chr(CITY_HUD, hud, CITY_HUD + 1);
  const { icons } = JSON.parse(minesFile('hud.json'));
  const greyShadow = (graphics, tiles) => {
    for (const tile of tiles) for (let y = 0; y < 8; y++) {
      const lo = tile * 16 + y, hi = lo + 8;
      const shadow = graphics[lo] & ~graphics[hi];
      graphics[lo] ^= shadow;
      graphics[hi] |= shadow;
    }
  };
  // BG2 ink 2 is grey in ordinary later areas.
  greyShadow(hud, icons.sBombIcon.tiles);
  for (const bank of new Set(areas.map(a => a.hud4K))) hud.copy(tiles(bank));
  fs.writeFileSync(path.join(game, 'art', 'hud-later.bin'), hud);

  // The ordinary Temple has blue in BG2 ink 1. Use greys for its sticky bomb.
  const templeHud = Buffer.from(hud);
  greyShadow(templeHud, icons.sStickyBombIcon.tiles);
  templeHud.copy(tiles(areas[3].hud4K));
  fs.writeFileSync(path.join(game, 'art', 'hud-temple.bin'), templeHud);
  colour.install(rom, game, colourPages, areas.map((area, i) => ({ ...area, label: AREAS[i], colour: colourArt[i] })));
  fs.writeFileSync(path.join(out, 'areas.nes'), rom);
  console.log(`areas: ${code.length} bytes of code in each data bank; ${layouts.join(', ')}`);
}
module.exports = { AREAS, TABLES, PALETTE_VARIANTS, PALETTE_END, PALETTE_BYTES, places, constants, block, base };
if (require.main === module) { const [what, ...args] = process.argv.slice(2); ({ bank, join })[what](...args); }
