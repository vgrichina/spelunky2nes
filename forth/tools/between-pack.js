#!/usr/bin/env node
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Pictures for forth/forth/between.fth from build/art/screens: one set of tiles per chosen character.
//   between-pack.js GAME OUT   OUT/between-data.fth, OUT/between-pictures.bin and three 8 KB tile sets
'use strict';
const fs = require('fs'), path = require('path');
const { LOOT, KILLS } = require('../../reference/front');
const ART = path.join(__dirname, '../../build/art/screens'), BANK = 80, CHR = 179, SCREENS = 156;    // PRG bank of the code, 4 KB banks of the sprites and of transition1
const MAN_TILE = 252, MAN_ATTRIBUTE = 2 << 6 | (CHR + 1 - 128);
const DAM_CHR = 188, DAM_ATTRIBUTE = 3 << 6 | (DAM_CHR - 128);
const DATA = 77, HERO_CHR = [CHR, 192, 194];
const ICONS = { gold: 'sGoldChunk', emeralds: 'sEmerald', sapphires: 'sSapphire', rubies: 'sRuby', nuggets: 'sGoldNugget', goldbar: 'sGoldBarDraw', goldbars: 'sGoldBarsDraw', bigemeralds: 'sEmeraldBig',
  bigsapphires: 'sSapphireBig', bigrubies: 'sRubyBig', diamonds: 'sDiamond', xdamsels: 'sDamselLeft', scarabs: 'sScarabDisp', idols: 'sGoldIdolIco', skulls: 'sCrystalSkullIco',
  bats: 'sBatLeft', snakes: 'sSnakeLeft', spiders: 'sSpider', deadfish: 'sDeadFishLeftIco', piranhas: 'sPiranhaLeftIco', skeletons: 'sSkeletonLeft', zombies: 'sZombieLeft', vampires: 'sVampireLeft', frogs: 'sFrogLeft',
  firefrogs: 'sFireFrogLeft', monkeys: 'sMonkeyLeft', mantraps: 'sManTrapLeft', yetis: 'sYetiLeft', ufos: 'sUFO', aliens: 'sAlien', alienbosses: 'sAlienBossDisp', cavemen: 'sCavemanLeft', hawkmen: 'sHawkLeft',
  giantspiders: 'sGiantSpiderDisp', megamouths: 'sMegaMouth', yetikings: 'sYetiKingDisp', tomblords: 'sTombLordDisp', damselsKilled: 'sDamselLeftIco', shopkeepers: 'sShopLeftIco' };
// names in between.fth; the hero looks to the right: his pictures are turned round here
const OTHERS = [['BT_RUN', 'sRunLeft', 6, true], ['BT_STAND', 'sStandLeft', 1, true], ['BT_RUN_QUIET', 'sRunLeftQuiet', 6, true], ['BT_STAND_QUIET', 'sStandLeftQuiet', 1, true],
  ['BT_EXIT', 'sPExit', 16, true], ['BT_WAITS', 'sDamselWaitScene', 1], ['BT_KISS', 'sDamselKissScene', 10], ['BT_MAN', 'sTunnelManBetween', 1], ['BT_MAN_QUIET', 'sTunnelManQuiet', 1],
  ['BT_HEARTS', 'sSmoochHeart', 2], ['BT_JET', 'sJetpackRight', 1], ['BT_JETBACK', 'sJetpackBack', 1], ['BT_CAPES', 'sCapeRight', 5], ['BT_CAPEDOWN', 'sCapeDR', 1], ['BT_CAPEBACK', 'sCapeBack', 1]];
const HANDS = [['IT_ROCK', 'sRock'], ['IT_JAR', 'sJar'], ['IT_SKULL', 'sSkull'], ['IT_ARROW', 'sArrowRight'], ['IT_MACHETE', 'sMacheteRight'], ['IT_MATTOCK', 'sMattockRight'], ['IT_MATTOCKHEAD', 'sMattockHead'],
  ['IT_PISTOL', 'sPistolRight'], ['IT_WEBCANNON', 'sWebCannonR'], ['IT_TELEPORTER', 'sTeleporter'], ['IT_SHOTGUN', 'sShotgunRight'], ['IT_BOW', 'sBowRight'], ['IT_KEY', 'sKeyRight'], ['IT_SCEPTRE', 'sSceptreRight']];
// what is said: state of the tunnel man (255: he is not there), line 25 + n - 4, text. Two are too long for a line
const SPEECH = [[1, 5, "HEY THERE! I'M THE TUNNEL MAN!"], [1, 6, 'I DIG SHORTCUTS.'], [2, 4, 'CAN YOU LEND ME A LITTLE MONEY?'], [2, 6, 'FOR A NEW SHORTCUT.'], [3, 6, "THANKS! YOU WON'T REGRET IT!"],
  [4, 5, "I'LL NEVER GET"], [4, 6, 'THIS SHORTCUT BUILT!'], [5, 6, 'ONE SHORTCUT, COMING UP!'], [255, 6, 'MY HERO!']];
// places of the counters: from KILLS on, where LOOT follows, or 80 + n in XCOUNTS
const KILLED = { bats: 0, snakes: 1, spiders: 2, skeletons: 3, cavemen: 4, giantspiders: 5, damselsKilled: 6, shopkeepers: 7 };
const extra = [...LOOT.slice(12), ...KILLS.filter(n => !(n in KILLED))];
const from = [...LOOT, ...KILLS].map((n, i) => i < 11 ? 8 + i : n === 'xdamsels' ? 0x80 : n in KILLED ? KILLED[n] : 0x80 + extra.indexOf(n));
const costumes = [
  {},
  { sRunLeft: 'sDamselRunL', sRunLeftQuiet: 'sDamselRunQuiet', sStandLeft: 'sDamselStandScene', sStandLeftQuiet: 'sDamselStandQuiet',
    sPExit: 'sDamselExit', sDamselWaitScene: 'sStandLeftPartner', sDamselKissScene: 'sPKissL' },
  { sRunLeft: 'sTunnelRunL', sRunLeftQuiet: 'sTunnelRunL', sStandLeft: 'sTunnelLeft', sStandLeftQuiet: 'sTunnelLeft', sPExit: 'sTunnelExit' },
];
const costume = (sprite, hero) => costumes[hero]?.[sprite] ?? sprite;
const icon = (kind, hero) => hero === 1 && kind === 'xdamsels' ? 'sStandLeft' :
  hero === 1 && kind === 'damselsKilled' ? 'sStandLeftIco' : ICONS[kind];

function sceneArt() {
  const json = JSON.parse(fs.readFileSync(path.join(ART, 'front-sprites.json')));
  const chr = fs.readFileSync(path.join(ART, 'front-sprites.chr'));
  const { people, backdrops } = JSON.parse(fs.readFileSync(path.join(ART, 'between-people.json')));
  const actorChr = fs.readFileSync(path.join(ART, 'between-people.chr'));
  const blank = '0'.repeat(32), backdrop = [...new Set([blank, ...backdrops.flat()])];
  if (backdrop.length > 256) throw Error('Damsel backdrop exceeds one CHR bank');
  function pieces(sprite, i) {
    if (sprite === 'sTunnelManQuiet') return pieces('sTunnelManBetween', i).filter(piece => (piece[2] & 3) !== 1);
    const actor = people[sprite];
    if (actor) return actor[i % actor.length].map(([dy, n, attr, dx]) => [dy, actorChr.subarray(n * 32, n * 32 + 32), attr, dx]);
    const frames = json.sprites[sprite].frames, f = frames[i % frames.length], base = (f.bank - json.windowBankBase1K) * 1024;
    return f.pieces.map(([dy, n, attr, dx]) => {
      const ink = attr & 3;
      let tile = chr.subarray(base + n * 32, base + n * 32 + 32);
      if (!ink && sprite === 'sSmoochHeart') return [dy, tile, attr | 1, dx];
      if (ink === 2) {
        // Turn opaque black into a cutout. Transfer the middle and light
        // inks of the old steel row to grey and cream in the new row.
        tile = Buffer.from(tile);
        for (const half of [0, 16]) for (let y = half; y < half + 8; y++) {
          const low = tile[y], high = tile[y + 8];
          tile[y] = high & ~low;
          tile[y + 8] = high & low;
        }
      }
      return [dy, tile, attr & 0xFC | [0, 2, 1, 3][ink], dx];
    });
  }
  return { pieces, backdrop, backgroundFrames: [[blank, blank, blank, blank], ...backdrops].flat().map(key => backdrop.indexOf(key)) };
}
function pictures(hero = 0) {
  const art = sceneArt(), pairs = [], frames = [], starts = {};
  const add = (sprite, i, turned, behind = 0) => frames.push(art.pieces(sprite, i).map(([dy, tile, attr, dx]) => {
    const found = pairs.findIndex(p => p.equals(tile)), p = found < 0 ? pairs.push(tile) - 1 : found;
    return [dy, p, (turned ? attr ^ 64 : attr) | behind, turned ? -dx - 8 : dx];
  }));
  for (const n of [...LOOT, ...KILLS]) add(icon(n, hero), 0, false, 32);
  for (const [name, sprite, count, turned] of OTHERS) { starts[name] = frames.length; for (let i = 0; i < count; i++) add(costume(sprite, hero), i, turned); }
  for (const [name, sprite] of HANDS) { starts[name] = frames.length; add(sprite, 0); }
  if (pairs.length > 128 + MAN_TILE / 2) throw Error(pairs.length + ' sprite pairs overlap the Tunnel Man backdrop');
  if (frames.length > 127) throw Error('too many pictures between the levels');
  return { pairs, frames, starts, art };
}
function build(game, out) {
  const sets = HERO_CHR.map((_, hero) => pictures(hero)), { starts, art } = sets[0];
  const data = Buffer.alloc(8192);
  let end = sets.length * 256;
  for (const [hero, { frames, pairs }] of sets.entries()) {
    const records = new Map();
    for (const [i, f] of frames.entries()) {
      const record = [f.length, ...f.flatMap(([dy, p, attr, dx]) => [dy - 1 & 255, (p & 127) << 1 | p >> 7, attr, dx & 255])];
      const key = record.join(',');
      if (!records.has(key)) {
        if (end + record.length > data.length) throw Error('between pictures exceed their data bank');
        records.set(key, end);
        data.set(record, end);
        end += record.length;
      }
      data.writeUInt16LE(0xA000 + records.get(key), hero * 256 + 2 * i);
    }
    const tiles = Buffer.alloc(2 * 4096);
    pairs.forEach((pair, i) => pair.copy(tiles, i * 32));
    if (!hero) fs.readFileSync(path.join(ART, 'between-man.chr')).copy(tiles, 4096 + MAN_TILE * 16);
    fs.writeFileSync(path.join(out, 'between-tiles-' + hero + '.bin'), tiles);
  }
  fs.writeFileSync(path.join(out, 'between-pictures.bin'), data);
  const types = fs.readFileSync(path.join(game, 'items/item-types.fth'), 'latin1'), type = n => +(new RegExp(`^(\\d+) CONSTANT ${n}$`, 'm').exec(types) ?? (() => { throw Error('no ' + n); })())[1];
  const table = (n, a) => [`CODE ${n}`, ...Array.from({ length: Math.ceil(a.length / 16) }, (_, i) => '  .byte ' + a.slice(16 * i, 16 * i + 16).join(' ')), 'END-CODE'];
  fs.writeFileSync(path.join(out, 'between-data.fth'), ['\\ Made by forth/tools/between-pack.js', 'DECIMAL', `${BANK | 128} CONSTANT BETWEEN_BANK`, `${BANK | 128} CONSTANT LN_BANK`, `${DATA | 128} CONSTANT BT_PICTURE_BANK`, `${(SCREENS - 128) * 4} CONSTANT BT_SCREENS`,
    ...OTHERS.map(([n]) => `${starts[n]} CONSTANT ${n}`), `${MAN_TILE} CONSTANT BT_MAN_TILE`, `${MAN_ATTRIBUTE} CONSTANT BT_MAN_ATTRIBUTE`, `${DAM_ATTRIBUTE} CONSTANT BT_DAM_ATTRIBUTE`,
    ...table('BT_CHR_HIGH', HERO_CHR.map(n => n >> 6)), ...table('BT_CHR_LOW', HERO_CHR.map(n => (n & 63) * 4)),
    ...table('BT_DAMS_TILES', art.backgroundFrames), ...table('BT_FROM', from), ...table('BT_HANDS', [...HANDS.flatMap(([n]) => [type(n), starts[n]]), 0]), ...table('BT_SPEECH', [...SPEECH.flatMap(([t, l, s]) => [t, l, s.length, ...Buffer.from(s)]), 0, 0, 0]), ''].join('\n'));
  const damsel = Buffer.alloc(4096);
  art.backdrop.forEach((data, i) => Buffer.from(data, 'hex').copy(damsel, i * 16));
  fs.writeFileSync(path.join(out, 'between-damsel-tiles.bin'), damsel);
  console.log(`between the levels: ${sets[0].frames.length} pictures per character, ${sets.map(set => set.pairs.length).join('/')} sprite pairs, ${end} bytes of pictures`);
}
if (require.main === module) build(...process.argv.slice(2));
module.exports = { BANK, CHR, HERO_CHR, DATA, SCREENS, MAN_TILE, MAN_ATTRIBUTE, DAM_CHR, pictures, sceneArt, costume, icon, from, extra, HANDS, SPEECH, ICONS, KILLED };
