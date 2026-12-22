#!/usr/bin/env node
'use strict';
// node compiler/game-bank.js artDir generatorBanks soundDir out: what build/mines.nes holds besides code.
//   out/data.bin   PRG banks 2 and 4-14, for forth/tools/nes.js      out/chr.bin  all tiles
//   out/game-data.fth  numbers for forth/forth/game.fth
// The bank maps are PRG and CHR below; the 4 KB CHR banks are those of the ExRAM byte.
const fs = require('fs'), path = require('path');
const { things, THING } = require('./things'), K8 = 0x2000, K4 = 0x1000;
const PRG = { light: 2, effects: 4, sprites: [5, 6, 7, 8], generator: [9, 10], dark: 11, cave: 12, title: 13, screens: 14 };
const CHR = { hud: 0, mines: 1, screens: 4, sprites: 8 };                        // mines 3 banks, sprites 2 for each page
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

function build(art, generator, sound, out) {
  const file = f => fs.readFileSync(path.join(art, f)), data = Buffer.alloc(12 * K8);      // bank 2, then 4 to 14
  const put = (bank, at, bytes) => {
    if (at + bytes.length > K8) throw Error(`bank ${bank} is too full`);
    bytes.copy(data, (bank === 2 ? 0 : bank - 3) * K8 + at);
  };
  const names = JSON.parse(file('looks.json')), rest = Buffer.from(restLooks(names));
  const { kindFlags } = require('./kinds');
  for (const [bank, looks, pal] of [[PRG.light, 'looks.bin', 'pal.bin'], [PRG.dark, 'dark-looks.bin', 'dark-pal.bin']]) {
    const table = Buffer.from(file(looks));
    for (let i = 1024; i < 1280; i++) table[i] += CHR.mines;                               // the ExRAM byte: palette and bank
    put(bank, 0, table); put(bank, 0x500, file(pal)); put(bank, 0x540, Buffer.from(kindFlags)); put(bank, 0x1700, rest);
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
    const bank = CHR.screens + i, extra = Buffer.from(file(s + '.exram')).map(v => v + bank);
    tiles(bank, file(s + '.chr'), 1);
    put(PRG.screens, i * 0x800, file(s + '.nam')); put(PRG.screens, i * 0x800 + 0x400, Buffer.from(extra));
  });
  ['schr.bin', 'schr-1.bin', 'schr-2.bin', 'schr-3.bin'].forEach((f, i) => tiles(CHR.sprites + 2 * i, file(f), 2));

  // The hero as he stands, at the entrance: pieces of dy, tile, attribute, dx from the middle of the cell
  const frames = file('frames.bin'), at = frames.readUInt16LE(1 + 2 * JSON.parse(file('sprites.json')).sStandLeft.frames[0]);
  const hero = frames.subarray(at + 1, at + 1 + 4 * frames[at]);
  fs.writeFileSync(path.join(out, 'data.bin'), data);
  fs.writeFileSync(path.join(out, 'chr.bin'), chr);
  fs.writeFileSync(path.join(out, 'game-data.fth'), ['\\ Made by compiler/game-bank.js', 'DECIMAL',
    `${PRG.light | 128} CONSTANT LIGHT-BANK`, `${PRG.dark | 128} CONSTANT DARK-BANK`, `${PRG.screens | 128} CONSTANT SCREEN-BANK`,
    `${PRG.generator[0] | 128} CONSTANT GEN_BANK1`, `${PRG.generator[1] | 128} CONSTANT GEN_BANK2`,
    `${PRG.cave} CONSTANT CAVE-SONG`, `${PRG.title} CONSTANT TITLE-SONG`, `${CHR.sprites} CONSTANT SPRITE_TILES`, `${CHR.screens} CONSTANT SCREEN_TILES`,
    `${THING.dice} CONSTANT T_DICE`, `${names.sBrick} CONSTANT L_BLOCKS`, `${hero.length} CONSTANT HERO_SIZE`, 'CODE HERO_PIECES', '  .byte ' + [...hero].join(' '), 'END-CODE', ''].join('\n'));
  console.log(`${out}: ${data.length >> 10} KB of data, ${chr.length >> 10} KB of tiles, ${Object.keys(REST).length} kinds of things as background`);
}
if (require.main === module) build(...process.argv.slice(2));
module.exports = { build, restLooks, REST, PRG, CHR, SCREENS };
