#!/usr/bin/env node
'use strict';
// node compiler/game-bank.js artDir generatorBanks soundDir out toolsDir: what build/mines.nes holds besides code.
// node compiler/game-bank.js --code out mobs-15.bin mobs-16.bin ...: adds the banks with code: those of the creatures, 21 = out/game.bank of cross.js, 22 = out/more.bank
// node compiler/game-bank.js --fixed out NAME...: out/fixed.fth, the words of game.img that bank 22 calls, and out/more-*.fth with its variables
// toolsDir has reference/hero-tables.js and forth/tools/pack-frames.js.
//   out/data.bin   PRG banks 2 and 4-14, for forth/tools/nes.js      out/chr.bin  all tiles
//   out/game-data.fth  numbers for forth/forth/game*.fth    out/cold-data.fth  tables for bank 21, out/start-data.fth  for bank 27
//      out/hero-tables.fth  places of the hero's tables
// The bank maps are PRG and CHR below; the 4 KB CHR banks are those of the ExRAM byte.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { things, THING } = require('./things'), K8 = 0x2000, K4 = 0x1000;
const PRG = { level: 2, effects: 4, sprites: [5, 6, 7, 8], generator: [9, 10], lighting: 11, cave: 12, title: 13, screens: 14, creatures: 15, code: 21, more: 22, hero: 25, start: 27 };
const CHR = { hud: 0, mines: 1, screens: 4, sprites: 8 };                        // mines 3 banks, sprites 2 for each page
const PAGES = ['', '-1', '-2', '-3'];                                             // of the sprites
const SCREENS = ['notice', 'title', 'transition', 'gameover'];

// A resting thing becomes part of the background: type to look. Missing on purpose, as one 16x16 cell cannot show them:
// all creatures, the gold idol and the skull (between two cells), the tiki head (bigger), the Kali head, the sign (it is a kind).
const REST = {
  rock: 'sRock', jar: 'sJar', crate: 'sCrate', chest: 'sChest', lockedChest: 'sLockedChest', key: 'sKeyRight',
  goldBar: 'sGoldBar', goldBars: 'sGoldBars', emeraldBig: 'sEmeraldBig', sapphireBig: 'sSapphireBig', rubyBig: 'sRubyBig',
  goldNugget: 'sGoldNugget', bones: 'sBonesLeft', lamp: 'sLamp', lampRed: 'sLampRed', dice: 'sDice1',
  paste: 'sPaste', bombBox: 'sBombBox', bombBag: 'sBombBag', webCannon: 'sWebCannonR', shotgun: 'sShotgunRight', pistol: 'sPistolRight',
  machete: 'sMacheteRight', bow: 'sBowRight', ropePile: 'sRopePile', springShoes: 'sSpringShoes', spectacles: 'sSpectacles',
  gloves: 'sGlove', mitt: 'sMitt', capePickup: 'sCape', spikeShoes: 'sSpikeShoes', compass: 'sCompass', mattock: 'sMattockRight',
  jetpack: 'sJetpackRight', teleporter: 'sTeleporter', paraPickup: 'sParaPickup', flareCrate: 'sFlareCrate',
};
function restLooks(names) {
  const byObject = Object.fromEntries(Object.entries(REST).map(([n, look]) => [things[THING[n]].object, look])), out = new Uint8Array(256);
  for (const t of things) if (byObject[t.object]) {
    const look = names[byObject[t.object]];
    if (!look) throw Error(`no look ${byObject[t.object]} for ${t.name}`);
    out[t.id] = look;
  }
  return out;
}

// The hero's pictures by the names that game.fth uses, A_STAND and so on; the numbers count from 0 in this order.
const ANIMS = {
  STAND: 'sStandLeft', WHOA: 'sWhoaLeft', RUN: 'sRunLeft', LOOKRUN: 'sLookRunL', LOOK: 'sLookLeft', DUCK: 'sDuckLeft', CRAWL: 'sCrawlLeft',
  JUMP: 'sJumpLeft', FALL: 'sFallLeft', HANG: 'sHangLeft', PUSH: 'sPushLeft', CLIMB: 'sClimbUp', FLIP: 'sDuckToHangL', STUN: 'sStunL',
  DEAD: 'sDieL', DIELEFT: 'sDieLL', DIERIGHT: 'sDieLR', BOUNCE: 'sDieLBounce', DROP: 'sDieLFall', EXIT: 'sPExit', ATTACK: 'sAttackLeft',
};
// Sprites have one page of tiles at a time, the hero's. What has to be on the screen with him and lies in another page goes to free
// places of his: a push block on the move, false bones, skeletons. Places are free because some of his pictures are never shown: the kiss,
// and until ropes are in, climbing on them. The frames come behind his own. Returns { frames, tiles, at: 'page:frame' to number }.
const GUESTS = ['sBlock', 'sFakeBonesLeft', 'sSkeletonCreateL', 'sSkeletonCreateR', 'sSkeletonLeft', 'sSkeletonWalkLeft', 'sWhipLeft', 'sWhipPreL', 'sSkull', 'sRock', 'sJar', 'sArrowLeft', 'sGoldChunk', 'sGoldNugget', 'sGoldBar', 'sRuby', 'sSapphire', 'sEmerald'], ABSENT = ['sClimbUp2', 'sClimbUp3', 'sPKissL', 'sPKissR'];
function withGuests(file, sprites) {
  const frames = file('frames.bin'), tiles = Buffer.from(file('schr.bin')), n = frames[0], used = new Set(), at = {}, extra = [];
  const place = t => (t & 1) * K4 + (t & 254) * 16, start = (f, i) => f.readUInt16LE(1 + 2 * i);
  const absent = new Set(ABSENT.flatMap(s => sprites[s].page ? [] : sprites[s].frames));
  for (const s in sprites) if (!sprites[s].page && !ABSENT.includes(s)) for (const f of sprites[s].frames) absent.delete(f);
  for (let i = 0; i < n; i++) if (!absent.has(i)) for (let k = 0, a = start(frames, i); k < frames[a]; k++) used.add(frames[a + 2 + 4 * k]);
  const have = new Map([...used].map(t => [tiles.toString('hex', place(t), place(t) + 32), t]));
  let free = 255;
  for (const s of GUESTS) for (const f of sprites[s].frames) {
    const { page } = sprites[s], key = page + ':' + f, from = file(page ? `frames-${page}.bin` : 'frames.bin'), art = file(page ? `schr-${page}.bin` : 'schr.bin');
    if (at[key] !== undefined) continue;
    if (!page) { at[key] = f; continue; }
    const a = start(from, f), copy = Buffer.from(from.subarray(a, a + 1 + 4 * from[a]));
    for (let k = 0; k < copy[0]; k++) {
      const t = copy[2 + 4 * k], dots = art.toString('hex', place(t), place(t) + 32);
      if (!have.has(dots)) {
        while (used.has(free)) free--;
        if (free < 0) throw Error("no free tile in the hero's page for " + s);
        used.add(free); have.set(dots, free);
        art.copy(tiles, place(free), place(t), place(t) + 32);
      }
      copy[2 + 4 * k] = have.get(dots);
    }
    at[key] = n + extra.length; extra.push(copy);
  }
  const more = 2 * extra.length, head = Buffer.alloc(1 + 2 * n + more), old = frames.subarray(1 + 2 * n);
  head[0] = n + extra.length;
  for (let i = 0; i < n; i++) head.writeUInt16LE(start(frames, i) + more, 1 + 2 * i);
  for (let i = 0, a = head.length + old.length; i < extra.length; a += extra[i++].length) head.writeUInt16LE(a, 1 + 2 * (n + i));
  return { frames: Buffer.concat([head, old, ...extra]), tiles, at, left: 256 - used.size };
}

// Things that the items' code moves: the first frame of each in the hero's page. While a big treasure flies it looks like a small one, for want of tiles.
const ITEMS = { rock: 'sRock', jar: 'sJar', skull: 'sSkull', goldBar: 'sGoldBar', goldBars: 'sGoldBar', goldNugget: 'sGoldNugget', emeraldBig: 'sEmerald', sapphireBig: 'sSapphire', rubyBig: 'sRuby' };
const FLYING = { 0xE7: 'sGoldChunk', 0xEE: 'sArrowLeft', 0xEF: 'sEmerald', 0xF0: 'sSapphire', 0xF1: 'sRuby' };        // types made in play
const CREATURES = ['snake', 'bat', 'spiderHang', 'caveman', 'fakeBones'];
const itemPicture = type => FLYING[type] ?? ITEMS[Object.keys(ITEMS).find(n => things[THING[n]].object === things[type]?.object)];
// The picture lists of the creatures, in the order that forth/forth/game-mobs.fth names: { page, frames: [frame, pictures of 1/60 s], mirror: turned
// round when the creature looks to the right, next: the list after its end, 0 = its last picture stays }
function creaturePictures({ objects: o }) {
  const of = (type, status, n, side = 'left', next) => {
    const v = o[type].states[status].variants[n], s = v[side] === 'mirror' || v[side] === 'same' ? v.left : v[side];
    if (s.origin[0] || s.origin[1] || s.width !== 16 || s.frames.some(p => p[1] & 1)) throw Error('picture of ' + type);
    return { page: s.page, frames: s.frames, mirror: v.right === 'mirror', next: next ?? (s.loop ? 'same' : 0) };
  };
  return [of('snake', 1, 0), of('snake', 1, 1), of('bat', 0, 0), of('bat', 1, 0), of('bat', 1, 0, 'right'), of('spiderHang', 0, 0), of('spider', 0, 0, 'left', 8), of('spider', 0, 1),
    of('caveman', 0, 1), of('caveman', 0, 0), of('caveman', 2, 0), of('caveman', 98, 3), of('caveman', 98, 2), of('caveman', 98, 4), of('caveman', 98, 5), of('caveman', 98, 6), of('caveman', 98, 7),
    of('fakeBones', 0, 0), of('fakeBones', 1, 0), of('fakeBones', 1, 0, 'right'), of('skeleton', 0, 0, 'left', 23), of('skeleton', 0, 0, 'right', 23), of('skeleton', 0, 1), of('skeleton', 1, 0),
    of('caveman', 99, 1), of('caveman', 99, 2), of('caveman', 99, 3), of('caveman', 99, 4), of('caveman', 99, 5)].map((l, i) => ({ ...l, next: l.next === 'same' ? i + 1 : l.next }));
}
const address = (file, name) => parseInt(fs.readFileSync(file, 'latin1').split('\n').find(l => l.slice(5) === name) ?? (() => { throw Error('no word ' + name); })(), 16);
function fixedWords(out, ...names) {
  fs.writeFileSync(path.join(out, 'fixed.fth'), names.map(n => `CODE ${n}\n  jmp $${address(path.join(out, 'game.sym'), n).toString(16)}\nEND-CODE\n`).join(''));
  // the variables of these files have the places of game.img
  for (const [f, to] of [[path.join(out, 'src/forth/forth/mobs-call.fth'), 'more-call.fth'], ['forth/forth/game-base.fth', 'more-base.fth']])
    fs.writeFileSync(path.join(out, to), fs.readFileSync(f, 'latin1').replace(/^VARIABLE (\S+)/gm, (_, n) => `HEX ${address(path.join(out, 'game.sym'), n).toString(16).toUpperCase()} CONSTANT ${n}`), 'latin1');
}
function addCode(out, ...mobs) {
  const at = f => path.join(out, f), data = fs.readFileSync(at('data.bin')), all = Buffer.alloc((PRG.start - 2) * K8), more = fs.readFileSync(at('more.bank')), code = fs.readFileSync(at('game.bank'));
  data.copy(all, 0, 0, 12 * K8);
  for (const f of mobs) fs.readFileSync(f).copy(all, (+/(\d+)\.bin$/.exec(f)[1] - 3) * K8);                  // the number is in the name
  code.copy(all, (PRG.code - 3) * K8);
  if (more.length > K8 - 3) throw Error('bank 22 is too full');
  const known = new Set(fs.readFileSync(at('fixed.fth'), 'latin1').match(/jmp \$\w+/g).map(j => parseInt(j.slice(5), 16)));
  const wrong = new Set(fs.readFileSync(at('more.sym'), 'latin1').split('\n').map(l => parseInt(l, 16)));
  for (let i = 0; i < more.length - 2; i++) if (more[i] === 0x20 || more[i] === 0x4C) {          // a call of a fixed word that has another place in game.img
    const to = more.readUInt16LE(i + 1);
    if ((to >= 0x8000 && to < 0xC000 || to >= 0xE000 && to < 0xF000) && wrong.has(to) && !known.has(to)) throw Error(`bank 22 calls ${to.toString(16)}: name it in forth/game.sh (more.sym has it)`);
  }
  more.copy(all, (PRG.more - 3) * K8);
  all.set([0x4C, address(at('more.sym'), 'MORE-WORK') & 255, address(at('more.sym'), 'MORE-WORK') >> 8], (PRG.more - 2) * K8 - 3);   // its one door, at DFFD
  fs.writeFileSync(at('data.bin'), all);
  fs.rmSync(at('game.bank'));                                                              // nes.js would put it at bank 30
  fs.writeFileSync(at('game.mlb'), fs.readFileSync(at('game.mlb'), 'latin1').replace(/^NesPrgRom:(3[CD][0-9A-F]{3}):/gm, (_, a) => 'NesPrgRom:' + (parseInt(a, 16) - (30 - PRG.code) * K8).toString(16).toUpperCase() + ':'), 'latin1');
  console.log(`bank ${PRG.code}: ${code.length} of ${K8} bytes, bank ${PRG.more}: ${more.length}`);
}
// What the count after a level shows, in the order of objects/oTransition.gml, for the kinds of the mines. As background there are only the first eleven.
const LOOTS = ['sGoldChunk', 'sEmerald', 'sSapphire', 'sRuby', 'sGoldNugget', 'sGoldBar', 'sGoldBars', 'sEmeraldBig', 'sSapphireBig', 'sRubyBig', 'sDiamond'];
const KILLERS = ['sBatLeft', 'sSnakeLeft', 'sSpider', 'sSkeletonLeft', 'sCavemanLeft', 'sGiantSpiderDisp', '', ''];                  // no name, or not in the hero's page: a number only
function build(art, generator, sound, out, tools) {
  const file = f => fs.readFileSync(path.join(art, f)), data = Buffer.alloc(12 * K8);      // bank 2, then 4 to 14
  const put = (bank, at, bytes) => {
    if (at + bytes.length > K8) throw Error(`bank ${bank} is too full`);
    bytes.copy(data, (bank === 2 ? 0 : bank - 3) * K8 + at);
  };
  const names = JSON.parse(file('looks.json')), rest = Buffer.from(restLooks(names));
  const { KIND, kindFlags } = require('./kinds'), { packFrames } = require(path.resolve(tools, 'forth/tools/pack-frames.js'));
  const heroFile = path.join(out, 'hero-tables.bin');
  fs.writeFileSync(heroFile, Buffer.alloc(K8));
  execFileSync(process.execPath, [path.join(tools, 'reference/hero-tables.js'), path.join(out, 'hero-tables.fth'), heroFile]);
  const hero = fs.readFileSync(heroFile).subarray(0x600, 0x1400);
  const table = Buffer.from(file('looks.bin')), level = (at, bytes) => put(PRG.level, at, bytes);
  for (let i = 1024; i < 1280; i++) table[i] += CHR.mines;                                 // the ExRAM byte: palette and bank
  level(0, table); level(0x500, file('pal.bin')); level(0x540, Buffer.from(kindFlags)); level(0x600, hero); level(0x1700, rest);
  const { kinds } = require('./kinds'), origins = [t => t.dx, t => t.dy, t => t.category === 'creature' ? 2 : 0];         // for WAKE-OBJECTS
  origins.forEach((f, i) => level(0x1400 + i * 256, Buffer.from(things.map(t => t.object ? f(t) : 0))));
  const songs = fs.readFileSync(path.join(sound, 'sound-data.bin')), list = JSON.parse(fs.readFileSync(path.join(sound, 'sound-banks.json')));
  const songBank = n => songs.subarray((n - 3) * K8, (n - 2) * K8);
  put(PRG.effects, 0, songBank(4));
  for (const name of ['cave', 'title']) put(PRG[name], 0, songBank(list.find(s => s.name === name).bank));
  const gen = fs.readFileSync(generator);
  PRG.generator.forEach((bank, i) => put(bank, 0, gen.subarray(i * K8, (i + 1) * K8)));

  const chr = Buffer.alloc((CHR.sprites + 8) * K4), tiles = (bank, bytes, most) => {
    if (bytes.length > most * K4) throw Error('too many tiles for CHR bank ' + bank);
    bytes.copy(chr, bank * K4);
  };
  tiles(CHR.hud, file('hud.bin'), 1); tiles(CHR.mines, file('chr.bin'), CHR.screens - CHR.mines);
  SCREENS.forEach((s, i) => {
    const bank = CHR.screens + i, exram = file(s + '.exram'), extra = Buffer.from(exram).map(v => v + bank), nam = Buffer.concat([file(s + '.nam'), Buffer.alloc(64)], K4 / 4);
    nam[0x3C0] = exram[1] >> 6 | exram[2] >> 6 << 2;                                                         // line 0 starts before the MMC5 looks into ExRAM
    tiles(bank, file(s + '.chr'), 1);
    put(PRG.screens, i * 0x800, nam); put(PRG.screens, i * 0x800 + 0x400, Buffer.from(extra));
  });
  const sprites = JSON.parse(file('sprites.json')), hero0 = withGuests(file, sprites), number = (page, frame) => page ? hero0.at[page + ':' + frame] ?? (() => { throw Error(`page ${page} frame ${frame} is not in the hero's page`); })() : frame;
  PAGES.forEach((p, i) => {
    tiles(CHR.sprites + 2 * i, i ? file(`schr${p}.bin`) : hero0.tiles, 2);
    put(PRG.sprites[i], 0, packFrames(i ? file(`frames${p}.bin`) : hero0.frames));
  });

  const lists = Object.values(ANIMS).map(n => { if (sprites[n].page) throw Error(n + ' is not in page 0'); return sprites[n].frames; }), bytes = a => '  .byte ' + a.join(' ');
  const table8 = (name, values) => ['CODE ' + name, ...Array.from({ length: Math.ceil(values.length / 16) }, (_, i) => bytes(values.slice(16 * i, 16 * i + 16))), 'END-CODE'];
  const starts = l => l.map((_, i) => l.slice(0, i).flat().length);
  fs.writeFileSync(path.join(out, 'data.bin'), data);
  fs.writeFileSync(path.join(out, 'chr.bin'), chr);
  fs.writeFileSync(path.join(out, 'game-data.fth'), ['\\ Made by compiler/game-bank.js', 'DECIMAL',
    `${PRG.level | 128} CONSTANT LEVEL-DATA`, `${PRG.screens | 128} CONSTANT SCREEN_BANK`,
    `${PRG.generator[0] | 128} CONSTANT GEN_BANK1`, `${PRG.generator[1] | 128} CONSTANT GEN_BANK2`,
    `${PRG.cave} CONSTANT CAVE-SONG`, `${PRG.title} CONSTANT TITLE-SONG`, `${CHR.sprites} CONSTANT SPRITE_TILES`, `${CHR.screens} CONSTANT SCREEN_TILES`,
    `${PRG.code | 128} CONSTANT COLD_BANK`, `${PRG.more | 128} CONSTANT MORE_BANK`, `${PRG.start | 128} CONSTANT START_BANK`, `${THING.dice} CONSTANT T_DICE`, `${THING.snake} CONSTANT T_SNAKE`, `${THING.bat} CONSTANT T_BAT`, `${THING.spiderHang} CONSTANT T_HANG`, `${THING.caveman} CONSTANT T_CAVEMAN`, `${THING.fakeBones} CONSTANT T_BONES`, `${THING.skull} CONSTANT T_SKULL`, ...Object.entries({ NUGGET: 'goldNugget', BAR: 'goldBar', BARS: 'goldBars', EMERALD: 'emeraldBig', SAPPHIRE: 'sapphireBig', RUBY: 'rubyBig' }).map(([n, t]) => `${THING[t]} CONSTANT T_${n}`), `${KIND.sacAltarLeft} CONSTANT K_ALTAR`, `${names.sBrick} CONSTANT L_BLOCKS`, `${names.sBlock} CONSTANT L_PUSHBLOCK`, `${names.sWeb} CONSTANT L_WEB`, `${names.bgCave_0_0} CONSTANT L_CAVE`,
    `${PRG.sprites[0] | 128} CONSTANT HERO_FRAMES`, `${number(sprites.sBlock.page, sprites.sBlock.frames[0])} CONSTANT F_BLOCK`, ...[['WHIP', 'sWhipLeft'], ['WHIPPRE', 'sWhipPreL']].map(([n, s]) => `${number(sprites[s].page, sprites[s].frames[0])} CONSTANT F_${n}`), ...Object.keys(ANIMS).map((n, i) => `${i} CONSTANT A_${n}`), ...table8('ITEM_FRAMES', Array.from({ length: 128 }, (_, i) => { const s = sprites[itemPicture(i > 95 ? i + 128 : i)]; return s ? number(s.page, s.frames[0]) : 255; })), ''].join('\n'));
  const lists8 = creaturePictures(JSON.parse(file('creature-states.json'))), mobs = lists8.map(l => l.frames.map(([f, n]) => [number(l.page, f), n]));
  fs.writeFileSync(path.join(out, 'start-data.fth'), ['\\ Made by compiler/game-bank.js', 'DECIMAL',
    ...table8('REST_LOOKS', [...rest.subarray(0, things.length)]), ...table8('WAKES', things.map(t => CREATURES.some(n => things[THING[n]].object === t.object) ? 1 : itemPicture(t.id) ? 2 : 0)), ...table8('LEVEL_COLOURS', [...file('pal.bin').subarray(0, 32)]), ''].join('\n'));
  fs.writeFileSync(path.join(out, 'cold-data.fth'), ['\\ Made by compiler/game-bank.js', 'DECIMAL HIDE',
    ...table8('KIND_FLAGS', kinds.map(k => k.flags)), 
    ...table8('ANIM_LENGTH', lists.map(l => l.length)), ...table8('ANIM_START', starts(lists)), ...table8('ANIM_FRAMES', lists.flat()),
    ...table8('C_NEXT', lists8.map(l => l.next)), ...table8('C_MIRROR', lists8.map(l => +l.mirror)), ...table8('C_LENGTH', mobs.map(l => l.length)), ...table8('C_START', starts(mobs)), ...table8('C_FRAMES', mobs.flat().map(p => p[0])), ...table8('C_STEPS', mobs.flat().map(p => p[1] / 2)), ''].join('\n'));
  fs.writeFileSync(path.join(out, 'more-data.fth'), ['\\ Made by compiler/game-bank.js', 'DECIMAL', ...table8('LOOT_ICONS', LOOTS.flatMap(n => [0, 256, 512, 768, 1024].map(q => table[names[n] + q]))), ...table8('KILL_FRAMES', KILLERS.map(n => n && (!sprites[n].page || GUESTS.includes(n)) ? number(sprites[n].page, sprites[n].frames[0]) : 255)), ''].join('\n'));
  console.log(`${out}: ${data.length >> 10} KB of data, ${chr.length >> 10} KB of tiles, ${Object.keys(REST).length} kinds of things as background, ${hero0.left} tiles left in the hero's page`);
}
if (require.main === module) { if (process.argv[2] === '--code') addCode(...process.argv.slice(3)); else if (process.argv[2] === '--fixed') fixedWords(...process.argv.slice(3)); else build(...process.argv.slice(2)); }
module.exports = { build, LOOTS, KILLERS, creaturePictures, withGuests, GUESTS, ANIMS, PAGES, itemPicture, restLooks, REST, PRG, CHR, SCREENS };
