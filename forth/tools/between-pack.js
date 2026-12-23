#!/usr/bin/env node
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Pictures for forth/forth/between.fth out of build/art/screens/front-sprites.json: all that can show there in one set of 8 KB.
//   between-pack.js GAME OUT   OUT/between-data.fth, OUT/between-tiles.bin
'use strict';
const fs = require('fs'), path = require('path');
const { LOOT, KILLS } = require('../../reference/front');
const ART = path.join(__dirname, '../../build/art/screens'), BANK = 80, CHR = 179, SCREENS = 156;    // PRG bank of the code, 4 KB banks of the sprites and of transition1
const ICONS = { gold: 'sGoldChunk', emeralds: 'sEmerald', sapphires: 'sSapphire', rubies: 'sRuby', nuggets: 'sGoldNugget', goldbar: 'sGoldBarDraw', goldbars: 'sGoldBarsDraw', bigemeralds: 'sEmeraldBig',
  bigsapphires: 'sSapphireBig', bigrubies: 'sRubyBig', diamonds: 'sDiamond', xdamsels: 'sDamselLeft', scarabs: 'sScarabDisp', idols: 'sGoldIdolIco', skulls: 'sCrystalSkullIco',
  bats: 'sBatLeft', snakes: 'sSnakeLeft', spiders: 'sSpider', deadfish: 'sDeadFishLeftIco', piranhas: 'sPiranhaLeftIco', skeletons: 'sSkeletonLeft', zombies: 'sZombieLeft', vampires: 'sVampireLeft', frogs: 'sFrogLeft',
  firefrogs: 'sFireFrogLeft', monkeys: 'sMonkeyLeft', mantraps: 'sManTrapLeft', yetis: 'sYetiLeft', ufos: 'sUFO', aliens: 'sAlien', alienbosses: 'sAlienBossDisp', cavemen: 'sCavemanLeft', hawkmen: 'sHawkLeft',
  giantspiders: 'sGiantSpiderDisp', megamouths: 'sMegaMouth', yetikings: 'sYetiKingDisp', tomblords: 'sTombLordDisp', damselsKilled: 'sDamselLeftIco', shopkeepers: 'sShopLeftIco' };
// names in between.fth; the hero looks to the right: his pictures are turned round here
const OTHERS = [['BT_RUN', 'sRunLeft', 6, true], ['BT_STAND', 'sStandLeft', 1, true], ['BT_EXIT', 'sPExit', 16, true], ['BT_WAITS', 'sDamselLeft', 1], ['BT_KISS', 'sDamselKissL', 10], ['BT_MAN', 'sTunnelManLeft', 1],
  ['BT_HEARTS', 'sSmoochHeart', 2], ['BT_JET', 'sJetpackRight', 1], ['BT_JETBACK', 'sJetpackBack', 1], ['BT_CAPES', 'sCapeRight', 5], ['BT_CAPEDOWN', 'sCapeDR', 1], ['BT_CAPEBACK', 'sCapeBack', 1]];
const HANDS = [['IT_ROCK', 'sRock'], ['IT_JAR', 'sJar'], ['IT_SKULL', 'sSkull'], ['IT_ARROW', 'sArrowRight'], ['IT_MACHETE', 'sMacheteRight'], ['IT_MATTOCK', 'sMattockRight'], ['IT_MATTOCKHEAD', 'sMattockHead'],
  ['IT_PISTOL', 'sPistolRight'], ['IT_WEBCANNON', 'sWebCannonR'], ['IT_TELEPORTER', 'sTeleporter'], ['IT_SHOTGUN', 'sShotgunRight'], ['IT_BOW', 'sBowRight'], ['IT_KEY', 'sKeyRight']];
// what is said: state of the tunnel man (255: he is not there), line 25 + n - 4, text. Two are too long for a line
const SPEECH = [[1, 5, "HEY THERE! I'M THE TUNNEL MAN!"], [1, 6, 'I DIG SHORTCUTS.'], [2, 4, 'CAN YOU LEND ME A LITTLE MONEY?'], [2, 6, 'FOR A NEW SHORTCUT.'], [3, 6, "THANKS! YOU WON'T REGRET IT!"],
  [4, 5, "I'LL NEVER GET"], [4, 6, 'THIS SHORTCUT BUILT!'], [5, 6, 'ONE SHORTCUT, COMING UP!'], [255, 6, 'MY HERO!']];
// places of the counters: from KILLS on, where LOOT follows, or 80 + n in XCOUNTS
const KILLED = { bats: 0, snakes: 1, spiders: 2, skeletons: 3, cavemen: 4, giantspiders: 5, damselsKilled: 6, shopkeepers: 7 };
const extra = [...LOOT.slice(12), ...KILLS.filter(n => !(n in KILLED))];
const from = [...LOOT, ...KILLS].map((n, i) => i < 11 ? 8 + i : n === 'xdamsels' ? 0x80 : n in KILLED ? KILLED[n] : 0x80 + extra.indexOf(n));

function pictures() {
  const json = JSON.parse(fs.readFileSync(path.join(ART, 'front-sprites.json'))), chr = fs.readFileSync(path.join(ART, 'front-sprites.chr')), pairs = [], frames = [], starts = {};
  const pair = (bank, n) => { const at = (bank - json.windowBankBase1K) * 1024 + n * 32, t = chr.subarray(at, at + 32); let i = pairs.findIndex(p => p.equals(t)); if (i < 0) i = pairs.push(Buffer.from(t)) - 1; return i; };
  const add = (sprite, i, turned, behind = 0) => frames.push(json.sprites[sprite].frames[i].pieces.map(([dy, n, attr, dx]) => {
    const p = pair(json.sprites[sprite].frames[i].bank, n);
    return [dy, p, (turned ? attr ^ 64 : attr) | behind, turned ? -dx - 8 : dx];
  }));
  for (const n of [...LOOT, ...KILLS]) add(ICONS[n], 0, false, 32);                // behind the letters: the big ones reach into their number
  for (const [name, sprite, count, turned] of OTHERS) { starts[name] = frames.length; for (let i = 0; i < count; i++) add(sprite, i, turned); }
  for (const [name, sprite] of HANDS) { starts[name] = frames.length; add(sprite, 0); }
  if (pairs.length > 256) throw Error(pairs.length + ' pairs of tiles between the levels, 256 fit');
  if (frames.length > 127) throw Error('too many pictures between the levels');
  return { pairs, frames, starts };
}
function build(game, out) {
  const { pairs, frames, starts } = pictures(), pieces = [], at = [];
  for (const f of frames) { at.push(pieces.length & 255, pieces.length >> 8); pieces.push(f.length); for (const [dy, p, attr, dx] of f) pieces.push(dy - 1 & 255, (p & 127) << 1 | p >> 7, attr, dx & 255); }   // the PPU shows sprites a line lower
  const types = fs.readFileSync(path.join(game, 'items/item-types.fth'), 'latin1'), type = n => +(new RegExp(`^(\\d+) CONSTANT ${n}$`, 'm').exec(types) ?? (() => { throw Error('no ' + n); })())[1];
  const table = (n, a) => [`CODE ${n}`, ...Array.from({ length: Math.ceil(a.length / 16) }, (_, i) => '  .byte ' + a.slice(16 * i, 16 * i + 16).join(' ')), 'END-CODE'];
  fs.writeFileSync(path.join(out, 'between-data.fth'), ['\\ Made by forth/tools/between-pack.js', 'DECIMAL', `${BANK | 128} CONSTANT BETWEEN_BANK`, `${BANK | 128} CONSTANT LN_BANK`, `${(CHR - 128) * 4} CONSTANT BT_SPRITES`, `${(SCREENS - 128) * 4} CONSTANT BT_SCREENS`,
    ...OTHERS.map(([n]) => `${starts[n]} CONSTANT ${n}`), ...table('BT_FROM', from), ...table('BT_HANDS', [...HANDS.flatMap(([n]) => [type(n), starts[n]]), 0]), ...table('BT_SPEECH', [...SPEECH.flatMap(([t, l, s]) => [t, l, s.length, ...Buffer.from(s)]), 0, 0, 0]), ...table('BT_PICTURES', at), ...table('BT_PIECES', pieces), ''].join('\n'));
  fs.writeFileSync(path.join(out, 'between-tiles.bin'), Buffer.concat([...Array.from({ length: 2 }, (_, t) => { const b = Buffer.alloc(4096); pairs.slice(t * 128, t * 128 + 128).forEach((p, i) => p.copy(b, i * 32)); return b; })]));
  console.log(`between the levels: ${frames.length} pictures, ${pairs.length} of 256 pairs of tiles, ${pieces.length + at.length} bytes of tables`);
}
if (require.main === module) build(...process.argv.slice(2));
module.exports = { BANK, CHR, SCREENS, pictures, from, extra, HANDS, SPEECH, ICONS, KILLED };
