#!/usr/bin/env node
'use strict';
// node compiler/game-bank.js artDir generatorBanks soundDir out toolsDir: what build/mines.nes holds besides code.
// toolsDir has reference/hero-tables.js and forth/tools/pack-frames.js.
//   out/data.bin   PRG banks 2 and 4-14, for forth/tools/nes.js      out/chr.bin  all tiles
//   out/game-data.fth  numbers for forth/forth/game.fth      out/hero-tables.fth  places of the hero's tables
// The bank maps are PRG and CHR below; the 4 KB CHR banks are those of the ExRAM byte.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { things, THING } = require('./things'), K8 = 0x2000, K4 = 0x1000;
const PRG = { light: 2, effects: 4, sprites: [5, 6, 7, 8], generator: [9, 10], dark: 11, cave: 12, title: 13, screens: 14 };
const CHR = { hud: 0, mines: 1, screens: 4, sprites: 8 };                        // mines 3 banks, sprites 2 for each page
const PAGES = ['', '-1', '-2', '-3'];                                             // of the sprites
const SCREENS = ['notice', 'title', 'transition', 'gameover'];

// A resting thing becomes part of the background: type to look. Missing on purpose, as one 16x16 cell cannot show them:
// all creatures, the gold idol and the skull (between two cells), the tiki head (bigger), the Kali head, the sign (it is a kind).
const REST = {
  rock: 'sRock', jar: 'sJar', crate: 'sCrate', chest: 'sChest', lockedChest: 'sLockedChest', key: 'sKeyRight',
  goldBar: 'sGoldBar', goldBars: 'sGoldBars', emeraldBig: 'sEmeraldBig', sapphireBig: 'sSapphireBig', rubyBig: 'sRubyBig',
  goldNugget: 'sGoldNugget', bones: 'sBonesLeft', fakeBones: 'sFakeBonesLeft', lamp: 'sLamp', lampRed: 'sLampRed', dice: 'sDice1',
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
  DEAD: 'sDieL', DIELEFT: 'sDieLL', DIERIGHT: 'sDieLR', BOUNCE: 'sDieLBounce', DROP: 'sDieLFall', EXIT: 'sPExit',
};
// A push block on the move is a sprite too. Its tiles go to free places of the hero's page, so that both can be on the screen,
// and its frame behind the hero's frames. Returns { frames, tiles, block: the frame's number }.
function withBlock(file, sprites) {
  const frames = file('frames.bin'), tiles = Buffer.from(file('schr.bin')), n = frames[0], used = new Set();
  for (let i = 0; i < n; i++) for (let k = 0, at = frames.readUInt16LE(1 + 2 * i); k < frames[at]; k++) used.add(frames[at + 2 + 4 * k]);
  const { page, frames: [number] } = sprites.sBlock, from = file(page ? `frames-${page}.bin` : 'frames.bin'), art = file(page ? `schr-${page}.bin` : 'schr.bin');
  const at = from.readUInt16LE(1 + 2 * (number)), block = Buffer.from(from.subarray(at, at + 1 + 4 * from[at])), moved = new Map();
  const place = t => (t & 1) * K4 + (t & 254) * 16;
  let free = 255;
  for (let k = 0; k < block[0]; k++) {
    const t = block[2 + 4 * k];
    if (!moved.has(t)) {
      while (used.has(free)) free--;
      if (free < 0) throw Error('no free tile for the push block');
      used.add(free); moved.set(t, free);
      art.copy(tiles, place(free), place(t), place(t) + 32);
    }
    block[2 + 4 * k] = moved.get(t);
  }
  const head = Buffer.alloc(3 + 2 * n);
  head[0] = n + 1;
  for (let i = 0; i < n; i++) head.writeUInt16LE(frames.readUInt16LE(1 + 2 * i) + 2, 1 + 2 * i);
  head.writeUInt16LE(frames.length + 2, 1 + 2 * n);
  return { frames: Buffer.concat([head, frames.subarray(1 + 2 * n), block]), tiles, block: n };
}

function build(art, generator, sound, out, tools) {
  const file = f => fs.readFileSync(path.join(art, f)), data = Buffer.alloc(12 * K8);      // bank 2, then 4 to 14
  const put = (bank, at, bytes) => {
    if (at + bytes.length > K8) throw Error(`bank ${bank} is too full`);
    bytes.copy(data, (bank === 2 ? 0 : bank - 3) * K8 + at);
  };
  const names = JSON.parse(file('looks.json')), rest = Buffer.from(restLooks(names));
  const { kindFlags } = require('./kinds'), { packFrames } = require(path.resolve(tools, 'forth/tools/pack-frames.js'));
  const heroFile = path.join(out, 'hero-tables.bin');
  fs.writeFileSync(heroFile, Buffer.alloc(K8));
  execFileSync(process.execPath, [path.join(tools, 'reference/hero-tables.js'), path.join(out, 'hero-tables.fth'), heroFile]);
  const hero = fs.readFileSync(heroFile).subarray(0x600, 0x1400);
  for (const [bank, looks, pal] of [[PRG.light, 'looks.bin', 'pal.bin'], [PRG.dark, 'dark-looks.bin', 'dark-pal.bin']]) {
    const table = Buffer.from(file(looks));
    for (let i = 1024; i < 1280; i++) table[i] += CHR.mines;                               // the ExRAM byte: palette and bank
    put(bank, 0, table); put(bank, 0x500, file(pal)); put(bank, 0x540, Buffer.from(kindFlags)); put(bank, 0x600, hero); put(bank, 0x1700, rest);
  }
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
  const sprites = JSON.parse(file('sprites.json')), hero0 = withBlock(file, sprites);
  PAGES.forEach((p, i) => {
    tiles(CHR.sprites + 2 * i, i ? file(`schr${p}.bin`) : hero0.tiles, 2);
    put(PRG.sprites[i], 0, packFrames(i ? file(`frames${p}.bin`) : hero0.frames));
  });

  const lists = Object.values(ANIMS).map(n => { if (sprites[n].page) throw Error(n + ' is not in page 0'); return sprites[n].frames; }), bytes = a => '  .byte ' + a.join(' ');
  fs.writeFileSync(path.join(out, 'data.bin'), data);
  fs.writeFileSync(path.join(out, 'chr.bin'), chr);
  fs.writeFileSync(path.join(out, 'game-data.fth'), ['\\ Made by compiler/game-bank.js', 'DECIMAL',
    `${PRG.light | 128} CONSTANT LIGHT-BANK`, `${PRG.dark | 128} CONSTANT DARK-BANK`, `${PRG.screens | 128} CONSTANT SCREEN-BANK`,
    `${PRG.generator[0] | 128} CONSTANT GEN_BANK1`, `${PRG.generator[1] | 128} CONSTANT GEN_BANK2`,
    `${PRG.cave} CONSTANT CAVE-SONG`, `${PRG.title} CONSTANT TITLE-SONG`, `${CHR.sprites} CONSTANT SPRITE_TILES`, `${CHR.screens} CONSTANT SCREEN_TILES`,
    `${THING.dice} CONSTANT T_DICE`, `${names.sBrick} CONSTANT L_BLOCKS`, `${names.sBlock} CONSTANT L_PUSHBLOCK`, `${names.sWeb} CONSTANT L_WEB`, `${names.bgCave_0_0} CONSTANT L_CAVE`,
    `${PRG.sprites[0] | 128} CONSTANT HERO_FRAMES`, `${hero0.block} CONSTANT F_BLOCK`, ...Object.keys(ANIMS).map((n, i) => `${i} CONSTANT A_${n}`),
    'CODE ANIM_LENGTH', bytes(lists.map(l => l.length)), 'END-CODE', 'CODE ANIM_START', bytes(lists.map((l, i) => lists.slice(0, i).flat().length)), 'END-CODE',
    'CODE ANIM_FRAMES', bytes(lists.flat()), 'END-CODE', ''].join('\n'));
  console.log(`${out}: ${data.length >> 10} KB of data, ${chr.length >> 10} KB of tiles, ${Object.keys(REST).length} kinds of things as background`);
}
if (require.main === module) build(...process.argv.slice(2));
module.exports = { build, withBlock, ANIMS, PAGES, restLooks, REST, PRG, CHR, SCREENS };
