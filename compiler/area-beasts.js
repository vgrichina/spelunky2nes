#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// The creatures of levels 5-15 in the game: their pictures (the third page of an area's sprites, behind the two that all areas have) and the
// code that joins banks 40-52 to the game, forth/forth/game-beasts.fth in PRG bank 67. For forth/area-beasts.sh and compiler/game-areas.js.
//   area-beasts.js words GAME OUT       OUT/beasts-link.fth: the game's names and addresses, tables of the pictures
//   area-beasts.js join GAME OUT ROM    puts banks 40-52 and 67 into ROM
const fs = require('fs'), path = require('path'), K8 = 0x2000, BANK = 67, FIRST = 75;           // FIRST: number of each area's first list, behind those of the mines
const { THING: LISTED } = require('./things').romThings(true), specs = { ...require('../reference/area-jungle').specs, ...require('../reference/area-ice').specs, ...require('../reference/area-temple').specs };
const THING = { ...LISTED, alien: 0xC0, alienEject: 0xC1, laser: 0xC2, ufoCrash: 0xC3, psychicWave: 0xC4, magma: 0xC5, magmaMan: 0xC6, fly: 0xC7, psychicWaveP: 0xC8 };       // made in play only: MADE of compiler/area-mobs.js
const fail = s => { throw Error('area-beasts: ' + s); };
const PARTS = [40, 41, 42, 43, 44, 45, 46, 47, 48, 50, 51, 52];
// Of each kind: what forth/tools/between-pack.js calls its killed, and a sprite for each of its picture boxes in `specs`. In the order of the types in their
// PRG bank, as the number of a picture (OEXTRA) counts through the bank: `first`, as in compiler/area-mobs.js.
// at: its place in the slot is so far left of and above that of its sprites. killed: null for what nobody kills. turns: false if it is never turned round. begins: number of the picture it has first. fast: pictures twice as fast as in the art's list
const BODY = ['sJawsBody1L', 'sJawsBody2L', 'sJawsBody3L'];
const BODY_RIGHT = ['sJawsBody1R', 'sJawsBody2R', 'sJawsBody3R'];                                      // of the mega mouth, by its life
const KINDS = {
  jungle: [
    { type: 'frog', killed: 'frogs', first: 0, sprites: ['sFrogLeft', 'sFrogJumpL'] },
    { type: 'fireFrog', killed: 'firefrogs', first: 2, sprites: ['sFireFrogLeft', 'sFireFrogJumpL'] },
    { type: 'monkey', killed: 'monkeys', first: 0, sprites: ['sMonkeyLeft', 'sMonkeyHangL', 'sMonkeyClimbL', 'sMonkeyJumpL', 'sMonkeyWalkL'] },
    { type: 'manTrap', killed: 'mantraps', first: 0, sprites: ['sManTrapLeft', 'sManTrapEatL', 'sManTrapSleepL', 'sManTrapStunL'], more: ['sManTrapEatDamselL', 'sManTrapEatCavemanL', 'sManTrapEatShopkeeperL', 'sManTrapEatTunnelL'] },   // more: GB_PICTURE takes them instead of the second
    { type: 'vampire', killed: 'vampires', first: 0, sprites: ['sVampireLeft', 'sVampireRunL', 'sVampireBatHang', 'sVampireBatLeft', 'sVampireStunL', 'sVampireBounceL', 'sVampireFallL', 'sVampireDieLL', 'sVampireDieLR', 'sVampireHeldL', 'sVampireJumpL', 'sVampireDHeldL'] },
    { type: 'zombie', killed: 'zombies', first: 4, sprites: ['sZombieLeft', 'sZombieJumpL'] },
    { type: 'piranha', killed: 'piranhas', first: 0, sprites: ['sPiranhaLeft'] },
    { type: 'deadFish', killed: 'deadfish', first: 1, sprites: ['sDeadFishLeft'] },
    { type: 'jaws', killed: 'megamouths', first: 2, sprites: ['sJawsLeft', 'sJawsLeft', 'sJawsTurnL', 'sJawsTurnR'], more: BODY, shift: { sJawsTurnL: -31, sJawsTurnR: -31, ...Object.fromEntries([...BODY, ...BODY_RIGHT].map(n => [n, -24])) } },   // shift: so far to the left, to stay within the bounds of drawing; GB_JAWS takes it back
  ],
  ice: [
    { type: 'yeti', killed: 'yetis', first: 0, sprites: ['sYetiLeft', 'sYetiRunLeft', 'sYetiThrowL', 'sYetiStunL', 'sYetiBounceL', 'sYetiFallL', 'sYetiDieLL', 'sYetiDieLR', 'sYetiDeadL', 'sYetiHeldL', 'sYetiDHeldL'] },
    { type: 'alien', killed: 'aliens', first: 11, sprites: ['sAlien'] },
    { type: 'ufo', killed: 'ufos', first: 0, turns: false, sprites: ['sUFO', 'sUFOBlast'] },
    { type: 'alienEject', killed: 'aliens', first: 12, turns: false, sprites: ['sAlienEject', 'sAlienDeploy', 'sAlienParachute'] },
    { type: 'laser', killed: null, first: 2, turns: false, sprites: ['sLaser'] },
    { type: 'ufoCrash', killed: null, first: 3, turns: false, sprites: ['sUFOCrash'] },
    { type: 'psychicWave', killed: null, first: 4, turns: false, sprites: ['sPsychicWave'] },
    { type: 'yetiKing', killed: 'yetikings', first: 0, begins: 4, turns: false, fast: ['sYetiKingYellL', 'sYetiKingYellR'],
      sprites: ['sYetiKingLeft', 'sYetiKingWalkL', 'sYetiKingTurnR', 'sYetiKingYellL', 'sYetiKingRight', 'sYetiKingWalkR', 'sYetiKingTurnL', 'sYetiKingYellR'] },
    { type: 'alienBoss', killed: 'alienbosses', first: 8, turns: false, sprites: ['sAlienBoss', 'sAlienBossHurt', 'sAlienBossDie', 'sAlienBossDead'], times: { sAlienBossHurt: [4, 2, 2, 2, 2] } },
  ],
  temple: [
    { type: 'hawkman', killed: 'hawkmen', first: 0, sprites: ['sHawkLeft', 'sHawkRunLeft', 'sHawkThrowL', 'sHawkStunL', 'sHawkBounceL', 'sHawkFallL', 'sHawkDieLL', 'sHawkDieLR', 'sHawkDeadL', 'sHawkHeldL', 'sHawkDHeldL'] },
    { type: 'magma', killed: null, first: 0, turns: false, at: 8, sprites: ['sMagma', 'sMagmaManCreate'], times: { sMagma: [6, 6, 6, 8], sMagmaManCreate: [6, 8, 6, 6, 8, 6, 6] } },
    { type: 'magmaMan', killed: null, first: 2, sprites: ['sMagmaManLeft', 'sMagmaManWalkL', 'sMagmaManDie'] },
    { type: 'tombLord', killed: 'tomblords', first: 0, begins: 0, turns: false, fast: ['sTombLordAttackL', 'sTombLordAttackR'],
      sprites: ['sTombLordLeft', 'sTombLordWalkL', 'sTombLordTurnR', 'sTombLordAttackL', 'sTombLordRight', 'sTombLordWalkR', 'sTombLordTurnL', 'sTombLordAttackR'] },
    { type: 'fly', killed: null, first: 8, sprites: ['sFlyLeft'] },
    { type: 'psychicWaveP', killed: null, first: 5, turns: false, sprites: ['sPsychicWaveP'] },
  ],
};
const EFFECTS = ['alienEject', 'laser', 'ufoCrash', 'psychicWave', 'magma', 'fly', 'psychicWaveP'], BODIES = ['yeti', 'alienBoss', 'hawkman'], BLEEDS = { frog: 2, monkey: 2, manTrap: 1, zombie: 1, piranha: 2, jaws: 7, yeti: 2, alien: 2, yetiKing: 6, hawkman: 2 };   // GB_SPILL: 1, 3, 4 drops, + 4 a wide one         // nothing that a trap sees; who counts when it dies, not when its body goes
// What they leave, and what only some areas have. It stands first in the same page: PUT_ITEM of game-draw.fth takes 0 and 1 for the sceptre, 0 for ankh and crown, and one number
// for the fire frog's bomb in every area. So the jungle's one picture of a jumping fire frog fills the second place there
const SPEARS = ['sSpearsLeft', 'sSpearsRight'];                                                  // PUT_SPEARS of game-draw.fth: an empty picture, five to the left, five to the right
// One piece per effect. Use the supplied Bubble, Drip and Bone art.
const JUNGLE_FX = { BUBBLE0: ['sBubble', 1], BUBBLE1: ['sBubble', 2], BUBBLE2: ['sBubble', 7],
  DRIP: ['sDrip', 0], BONE0: ['sBone', 0], BONE1: ['sBone', 2], BONE2: ['sBone', 4],
  LEAF0: ['sLeaf', 0], LEAF1: ['sLeaf', 1], LEAF2: ['sLeaf', 2] };
const SCEPTRE = ['sSceptreRight', 'sSceptreLeft'], LEFT = { jungle: ['sAnkh', 'sFireFrogJumpL', 'sFireFrogArmedL', 'sFishBone', 'sCrystalSkull', ...SPEARS], ice: ['sCrown'], temple: [...SCEPTRE, ...SPEARS], olmec: [...SCEPTRE, 'sFireFrogArmedL', 'sCavemanWorshipR'] };
const BEASTS = Object.values(KINDS).flat(), NAMES = BEASTS.map(b => b.type);
const OLMEC = [...KINDS.temple, ...KINDS.jungle].filter(b => ['hawkman', 'magma', 'magmaMan', 'frog', 'fireFrog', 'psychicWaveP'].includes(b.type));
const kindsFor = area => area === 'olmec' ? OLMEC : KINDS[area];
for (const b of BEASTS) if (specs[b.type][6].length !== b.sprites.length) fail('pictures of ' + b.type);
// the lists of an area: { type, area, page, frames: [frame, pictures of 1/60 s], mirror, next: number of the list after its end, 0 = its last picture stays }
function lists(area) {
  const sprites = spritesOf(area), all = kindsFor(area).flatMap(b => [...b.sprites, ...b.more ?? []].map(n => {
    const s = sprites[n] ?? fail('no sprite ' + n), fast = b.fast?.includes(n) ? 2 : 1, frames = s.states.default.steps.map(([i, t], k) => [s.frames[i], b.times?.[n]?.[k] ?? t / fast]);
    if (frames.some(f => f[1] & 1 || !f[1])) fail('picture ' + n);
    return { type: b.type, area, sprite: n, page: s.page, frames, mirror: b.turns !== false, loop: s.loop };
  }));
  if (all.length > 52) fail('more than 52 lists of ' + area);                                       // bit 7 of CPIC is a mark
  return all.map((l, i) => ({ ...l, next: l.loop ? FIRST + i : 0 }));
}
const read = (area, f) => fs.readFileSync(path.join('build/art', area, /^(schr|frame)/.test(f) ? 'window' : '', f)), spritesOf = area => JSON.parse(read(area, 'sprites.json'));
// the page of an area: as withGuests of compiler/game-bank.js gives it, nothing where an area has none yet
function pictureNames(area) {
  const kinds = kindsFor(area) ?? [];
  const extra = area === 'jungle' ? ['sManTrapEatTunnelL', 'sFishBoneTilt', 'sFrogFlameTrail', ...BODY_RIGHT, ...Object.values(JUNGLE_FX).map(([name]) => name)] : area === 'temple' ? ['sBone', 'sBurn', 'sFlameTrail'] : area === 'ice' ? [...require('./particles').ICE_FX, 'sDrip'] : [];   // the tomb lord's
  const regular = kinds.flatMap(b => [...b.sprites, ...b.more ?? []]).filter(n => !extra.includes(n));
  return [...new Set([...LEFT[area] ?? [], ...regular, ...extra])];
}
function page(area) {
  const kinds = kindsFor(area);
  if (!kinds) return null;
  const sprites = spritesOf(area), own = require('./game-bank').withGuests(f => read(area, f), sprites, pictureNames(area)), done = new Set();
  for (const b of kinds) if (b.at) for (const n of b.sprites) for (const f of sprites[n].frames) {
    const i = own.at[sprites[n].page + ':' + f], a = own.frames.readUInt16LE(1 + 2 * i); if (done.has(i)) continue; done.add(i);
    for (let k = 0; k < own.frames[a]; k++) for (const j of [1, 4]) own.frames[a + 4 * k + j] += b.at;
  }
  for (const b of kinds) for (const n in b.shift) for (const f of new Set(sprites[n].frames)) {
    const i = own.at[sprites[n].page + ':' + f], a = own.frames.readUInt16LE(1 + 2 * i); if (done.has(i)) continue; done.add(i);
    for (let k = 0; k < own.frames[a]; k++) own.frames[a + 4 * k + 4] += b.shift[n];
  }
  if (kinds.some(b => b.shift)) { own.reach.l = own.reach.r = 0; for (let i = 0; i < own.frames[0]; i++) for (let a = own.frames.readUInt16LE(1 + 2 * i), k = 0; k < own.frames[a]; k++) for (const x of [own.frames.readInt8(a + 4 * k + 4), -own.frames.readInt8(a + 4 * k + 4) - 8]) { own.reach.l = Math.max(own.reach.l, -x); own.reach.r = Math.max(own.reach.r, x); } }
  return own;
}

// for the second way out, and for things of a level that have other numbers in play
const ways = () => {
  const { KIND } = require('./kinds').romKinds(true), exit = a => JSON.parse(read(a, 'looks.json')).sExit, ice = JSON.parse(read('ice', 'looks.json'));
  return Object.entries({ GB_ANKH: LISTED.ankh, GB_CROWN: LISTED.crown, GB_XMARKET: LISTED.xMarket, GB_COVERED: LISTED.hiddenCell, GB_GOLDDOOR: KIND.goldDoor, GB_EXIT: KIND.exit, GB_SMASH: KIND.smashTrap, GB_EXIT_JUNGLE: exit('jungle'), GB_EXIT_TEMPLE: exit('temple'), GB_EXIT_ICE: exit('ice'), GB_MOAI: KIND.moaiInside, GB_THIN: KIND.thinIce, GB_SHIP: ice.bgAlienShip3, GB_ICE: ice.sThinIce1,
    GB_SAY_FITS: require('./game-texts').ID.fits, GB_SAY_ANKH: require('./game-texts').ID.shatters }).map(([n, v]) => `${hex(v)} CONSTANT ${n}\n`).join('');
};
const revive = out => fs.writeFileSync(path.join(out, 'revive-data.fth'), 'HEX\n' + ways().split('\n').filter(l => / GB_(MOAI|THIN|EXIT|SHIP|ICE|EXIT_ICE|SAY_ANKH)$/.test(l)).map(l => l.replace(' GB_', ' RV_') + '\n').join('') + 'DECIMAL\n');   // for game-revive.fth
const lines = f => fs.readFileSync(f, 'latin1').trim().split('\n'), hex = v => v.toString(16).toUpperCase();
function words(game, out) {
  // the words with _A in their names are made for each area, with tables of its own: an area's pictures and lists begin at 0 again
  const areas = [...Object.keys(KINDS), 'olmec'], whole = fs.readFileSync('forth/forth/game-beasts.fth', 'latin1');
  const call = fs.readFileSync('forth/forth/area-call.fth', 'latin1');
  const riser = /^CODE CREATURE_RISES [^]*?^END-CODE$/m.exec(call)?.[0] ?? fail('no worshipper routine');
  const text = whole.replace(/^CODE \w+_A\b[^]*?^END-CODE\n/gm, w => areas.map((area, i) =>
    w.replace(/\bGB_(LIST|MARK)_A\b/g, (_, n) => area === 'olmec' ? 'GB_' + n + '_4' : 'GB_' + n)
      .replace(/_A\b/g, '_' + (i + 1))).join('')) + '\nHEX\n' +
    riser.slice(0, riser.indexOf('hawk:')).replace('CODE CREATURE_RISES', 'CODE GB_RISE')
      .replace('  pha', '  lda $7214\n  pha') + 'hawk: lda #$B2\n  ldy #$F6\n  jmp IG_FAR\nEND-CODE\nDECIMAL\n';
  fs.writeFileSync(path.join(out, 'beasts.fth'), text, 'latin1');
  const sym = new Map(lines(path.join(game, 'game.sym')).map(l => [l.slice(5), parseInt(l, 16)]));
  const fixed = new Map(lines(path.join(game, 'game.parts')).map(l => { const [p, a, n] = l.split(' '); return [n, p === '0' ? parseInt(a, 16) : null]; }));
  const own = new Set([...text.matchAll(/^(?:CODE (\S+)|\S+ CONSTANT (\S+))/gm)].map(m => m[1] ?? m[2])), used = new Map(), bare = (text + [...text.matchAll(/^ *\.fast \S+ (\S+)/gm)].map(m => fs.readFileSync('forth/stitch/' + m[1], 'latin1')).join('\n')).replace(/\\ .*$/gm, '');
  for (const n of bare.match(/[A-Za-z_][\w]*(?:-[A-Za-z]\w*)*/g)) if (!own.has(n) && n.length > 2 && sym.has(n)) { if (fixed.get(n) === null) fail(`${n} is not on the fixed side`); used.set(n, sym.get(n)); }
  const table = (n, v) => { if (v.length > (n === 'GB_SORT' ? 256 : 255) || v.some(x => !(x >= 0 && x < 256))) fail('table ' + n); return `CODE ${n}\n${Array.from({ length: Math.ceil(v.length / 16) }, (_, i) => '  .byte ' + v.slice(16 * i, 16 * i + 16).map(x => '$' + hex(x)).join(' ')).join('\n')}\nEND-CODE\n`; };
  const extra = require('../forth/tools/between-pack').extra, byType = f => Array.from({ length: 0xE0 - 85 }, (_, i) => { const b = BEASTS.find(b => THING[b.type] === 85 + i); return b ? f(b) : 0; });
  // the boxes of all pictures of types 85-DF, one after the other, for the arrow traps; the first is of those that have none. OEXTRA counts from firstPic on
  const { specs: every, firstPic } = require('./area-mobs'), boxes = [[0, 0, 1, 1]], base = Array(0xE0 - 85).fill(0);
  for (const t in firstPic) if (THING[t] >= 85 && THING[t] < 0xE0) { base[THING[t] - 85] = boxes.length - firstPic[t] & 255; boxes.push(...every[t][6].map(b => EFFECTS.includes(t) ? [0, 0, 1, 1] : b)); }
  const killed = k => { const i = extra.indexOf(k); return k === null ? 255 : i < 0 ? fail('killed ' + k) : i; };
  const each = areas.map((area, i) => {
    const all = lists(area), { at } = page(area), k = '_' + (i + 1); let n = 0; const starts = all.map(l => (n += l.frames.length) - l.frames.length);
    return { all, text: `${hex(area === 'ice' ? FIRST + all.findIndex(l => l.sprite === 'sAlienBossDie') : 0)} CONSTANT GB_DIES${k}\n` + table('GB_START' + k, starts) + table('GB_LENGTH' + k, all.map(l => l.frames.length)) + table('GB_NEXT' + k, all.map(l => l.next)) +
      table('GB_FRAMES' + k, all.flatMap(l => l.frames.map(f => at[l.page + ':' + f[0]]))) + table('GB_STEPS' + k, all.flatMap(l => l.frames.map(f => f[1] / 2))) +
      table('GB_KIND' + k, all.map(l => (BODIES.includes(l.type) ? 31 : killed(BEASTS.find(b => b.type === l.type).killed) & 31) | 32 * (BLEEDS[l.type] ?? 0))) + table('GB_TURNS' + k, all.map(l => +l.mirror)) };
  }), listOf = b => each.map(e => e.all.findIndex(l => l.type === b.type)).find(i => i >= 0);
  for (const [area, n] of [['ice', 'sYetiDieLL'], ['temple', 'sHawkDieLL']]) if (FIRST + lists(area).findIndex(l => l.sprite === n) !== 81) fail(n + ' is no longer list 81, FX_FLIES of game-particles.fth');
  const olmecList = b => each[3].all.findIndex(l => l.type === b.type);
  const olmecStarts = table('GB_LIST_4', byType(b => olmecList(b) < 0 ? 0 : FIRST + olmecList(b) - b.first)) +
    table('GB_MARK_4', byType(b => olmecList(b) < 0 ? 0 : 128 | FIRST + olmecList(b) + (b.begins ?? 0)));
  fs.writeFileSync(path.join(out, 'beasts-link.fth'), `\\ Made by compiler/area-beasts.js\nHEX\n${hex(THING.damsel)} CONSTANT GB_LADY\n${hex(THING.yeti)} CONSTANT GB_YETI\n${hex(THING.hawkman)} CONSTANT GB_HAWK\n${hex(killed('hawkmen'))} CONSTANT GB_HAWKS\n${hex(FIRST + lists('jungle').findIndex(l => l.type === 'manTrap'))} CONSTANT GB_MANTRAP\n${hex(FIRST + lists('jungle').findIndex(l => l.type === 'jaws'))} CONSTANT GB_MOUTHS\n${hex(killed('megamouths'))} CONSTANT GB_MEGAMOUTHS\n${hex(killed('mantraps'))} CONSTANT GB_MANTRAPS\n${hex(killed('yetis'))} CONSTANT GB_YETIS\n${hex(killed('alienbosses'))} CONSTANT GB_BOSSES\n${ways()}${hex(fixed.get('CHANGE-CELL') ?? fail('CHANGE-CELL is not on the fixed side'))} CONSTANT CHANGE_CELL\n${[...used].map(([n, v]) => `${hex(v)} CONSTANT ${n}\n`).join('')}` +
    each.map(e => e.text).join('') +
    table('GB_BODIES', [...BODY, ...BODY_RIGHT].map(n => page('jungle').at[spritesOf('jungle')[n].page + ':' + spritesOf('jungle')[n].frames[0]])) +
    lavaTables(table) + table('GB_TBASE', base) + table('GB_TRIGHT', boxes.map(([x, , w]) => x + w - 1)) + table('GB_TWIDE', boxes.map(b => b[2] - 1)) + table('GB_TTOP', boxes.map(b => b[1])) + table('GB_THIGH', boxes.map(b => b[3] - 1)) +
    table('GB_LIST', byType(b => FIRST + listOf(b) - b.first + 256 & 255)) + table('GB_MARK', byType(b => 128 | FIRST + listOf(b) + (b.begins ?? 0))) + olmecStarts + 'DECIMAL\n', 'latin1');
}
// what lava does to whom, for GB_BURNS and GB_SINKS: levels 13-15, 42 columns
function lavaTables(table) {
  const J = require('../reference/area-jungle'), C = require('../reference/creatures'), { kinds, kindLiquid } = require('./kinds').romKinds(true), liquid = kindLiquid || require('./kinds').kindLiquid;
  const value = /^(gold(Bars?|Nugget|Chunk)|(emerald|sapphire|ruby)(Big)?|diamond)$/, made = Object.fromEntries([...fs.readFileSync('forth/item-game.sh', 'latin1').matchAll(/([0-9A-F]{2}) CONSTANT IT_(\w+)/g)].map(m => [parseInt(m[1], 16), m[2]]));
  const BORN = { SPIDER: 'spider', GOLDCHUNK: 'goldChunk', FISHBONE: 'fishBone', FIREFROGBOMB: 'fireFrogBomb', MATTOCKHEAD: 'mattockHead', LAMPITEM: 'lampItem', ROPETHROW: 'ropeThrow', ROPEEND: 'ropeEnd', ROPETOP: 'ropeTop' };                  // not in the list of things
  const name = i => Object.keys(THING).find(n => THING[n] === i) ?? { 0xE1: 'giantSpider', 0xE2: 'skeleton', 0xE3: 'ghost', 0xE4: 'sight', 0xF5: 'flare', 0xF6: 'udjatEye', 0xF7: 'ball', 0xF9: 'fireFrogBomb', 0xFA: 'lampItem', 0xFB: 'lampRedItem', 0xFC: 'fishBone', 0xFD: 'sceptre', 0xFE: 'crown', 0xFF: 'ankh' }[i] ?? (made[i] ? BORN[made[i]] ?? made[i].toLowerCase() : '');
  const sort = n => n === 'damsel' ? 32 : ['rope', 'ropeEnd'].includes(n) ? 18 : C.has(n) ? (/^(ghost|sight)$/.test(n) ? 0 : 1) | (/^(caveman|shopkeeper)$/.test(n) ? 8 : 0) | (n === 'giantSpider' ? 16 : 0) : n && n !== 'none' && !specs[n] && (value.test(n) || J.isItem({ type: n })) ? 2 | (n === 'bomb' ? 4 : 0) | (n === 'sceptre' ? 64 : 0) : 0;
  const rows = Array.from({ length: 48 }, (_, r) => r < 34 ? 0x6000 + 42 * r : 0x6000);
  return table('GB_16', [0, 16, 32, 48]) + table('GB_ROWLO', rows.map(a => a & 255)) + table('GB_ROWHI', rows.map(a => a >> 8)) + table('GB_LIQUID', kinds.map((k, i) => liquid[i] !== 2 ? 0 : k.name === 'lava' ? 128 : 1)) +
    table('GB_SORT', Array.from({ length: 256 }, (_, i) => i < 85 || i >= 0xE0 ? sort(name(i)) : 0));
}
const DOORS = ['GB_PICTURE', 'GB_AFTER', 'GB_BEFORE', 'GB_INIT', 'GB_GONE', 'GB_WOKEN', 'GB_BULLET', 'GB_TRAP', 'GB_FIRST', 'GB_RISE', 'GB_LEAVES', 'GB_WORTH', 'GB_BLOCKWORTH', 'GB_FLOATS'];       // forth/forth/game-mobs.fth and others call them by these places
function join(game, out, rom, mobs = 'build/area-mobs') {
  const bytes = fs.readFileSync(rom), sym = new Map([...lines(path.join(game, 'game.sym')), ...lines(path.join(out, 'beasts.sym'))].map(l => [l.slice(5), parseInt(l, 16)]));
  const put = (n, b) => { const to = bytes.subarray(16 + n * K8, 16 + (n + 1) * K8); if (to.some(x => x && x !== 255)) fail(`bank ${n} is in use`); if (b.length !== K8) fail(`bank ${n}: ${b.length} bytes`); b.copy(to); };
  for (const n of PARTS) put(n, fs.readFileSync(path.join(mobs, `area-${n}.bin`)));
  const game45 = parseInt(/^([0-9A-F]{4}) AGAME$/m.exec(fs.readFileSync(path.join(mobs, 'area-45.sym'), 'latin1'))[1], 16) - 0xC000, far = sym.get('IG_FAR'), stub = [0xA9, 0x9D, 0xA0, 0xF6, 0x20, far & 255, far >> 8, 0xA9, 1, 0x60];
  if (bytes.readUIntBE(16 + 45 * K8 + game45, 3) !== 0xA90060) fail('no AGAME in bank 45'); bytes.set(stub, 16 + 45 * K8 + game45);
  const patchBridge = (name, banks, stub, { folder = mobs, fileFor = n => 'area-' + n, old = [0x60], optional = false, within = 0 } = {}) => {
    for (const n of banks) {
      const symbol = lines(path.join(folder, fileFor(n) + '.sym')).find(l => l.endsWith(' ' + name));
      if (!symbol && optional) continue;
      if (!symbol) fail('no ' + name + ' in bank ' + n);
      let start = 16 + n * K8 + parseInt(symbol, 16) - 0xC000;
      if (within) { const i = bytes.subarray(start, start + within).indexOf(Buffer.from(old)); if (i < 0) fail('no place in ' + name + ' of bank ' + n); start += i; }   // the place lies inside the word
      if (old.some((v, i) => bytes[start + i] !== v) || bytes.subarray(start + old.length, start + stub.length).some(Boolean))
        fail(name + ' is in use in bank ' + n);
      bytes.set(stub, start);
    }
  };
  const lo = v => [v & 255, v >> 8], origin = sym.get('FX_ORIGIN');
  const mobSymbols = (n, name) => {
    const file = path.join(mobs, 'area-' + n + '.sym');
    const line = lines(file).find(l => l.endsWith(' ' + name)) ?? fail('no ' + name);
    return parseInt(line, 16);
  };
  const contact = [0xA9, 0xFC, 0xA0, 0xC0, 0x4C, ...lo(far)];
  patchBridge('MCONTACT', [15], contact, { folder: path.join(game, 'mobs'), fileFor: () => 'mobs' });
  patchBridge('MGCONTACT', [17], contact, { folder: path.join(game, 'mobs'), fileFor: () => 'mobs-giant' });
  patchBridge('MKCONTACT', [23], contact, { folder: path.join(game, 'mobs'), fileFor: () => 'mobs-shop' });
  patchBridge('MCV_BLOW', [23], [0xA9, 0xFC, 0xA0, 0xA8, 0x4C, ...lo(far)],
    { folder: path.join(game, 'mobs'), fileFor: () => 'mobs-shop', old: [0x18, 0x60] });
  patchBridge('MANGER_FAR', [23], [0xA9, 24 | 128, 0xA0, 0xED, 0x4C, ...lo(far)],
    { folder: path.join(game, 'mobs'), fileFor: () => 'mobs-shop' });
  patchBridge('CCONTACT', [16], contact, { folder: path.join(game, 'mobs'), fileFor: () => 'mobs-big' });
  patchBridge('CCONTACT', [17], contact, { folder: path.join(game, 'mobs'), fileFor: () => 'mobs-giant', optional: true });
  // What dies on spikes makes them red: FX_BLOODY.
  const BLOODY = [0x38, 0x60, 0, 0, 0, 0, 0], bloody = [0xA9, 0xFC, 0xA0, 0x9F, 0x4C, ...lo(far)];
  for (const [n, file] of [[15, 'mobs'], [16, 'mobs-big'], [17, 'mobs-giant'], [23, 'mobs-shop'], [24, 'mobs-boulder']])
    patchBridge('MCENTRE', [n], bloody, { folder: path.join(game, 'mobs'), fileFor: () => file, old: BLOODY, optional: true, within: 90 });
  patchBridge('MBLOODY', [17], bloody, { folder: path.join(game, 'mobs'), fileFor: () => 'mobs-giant', old: [0x38, 0x60] });
  const areaContact = (bank, offer, immediate) => patchBridge(offer, [bank], contact,
    { old: [0x4C, ...lo(mobSymbols(bank, immediate))] });
  areaContact(42, 'ATRAP_OFFER', 'ATRAP_RESTORE');
  areaContact(41, 'AMONKEY_OFFER', 'AMONKEY_RESTORE');
  areaContact(46, 'AYETI_OFFER', 'AYETI_RESTORE');
  areaContact(50, 'AHAWK_OFFER', 'AHAWK_RESTORE');
  areaContact(43, 'AVAMPIRE_OFFER', 'AVAMPIRE_RESTORE');
  patchBridge('AHOPPER_CONTACT', [40],
    [0x20, ...lo(mobSymbols(40, 'AMEETS')), 0x90, contact.length, ...contact, 0x60],
    { old: [0x4C, ...lo(mobSymbols(40, 'ATOUCH'))] });
  patchBridge('MLADY_SPEAR', [17], [0xA9, 0xA9, 0xA0, 0xF6, 0x4C, ...lo(far)],
    { folder: path.join(game, 'mobs'), fileFor: () => 'mobs-giant', old: [0x18, 0x60] });
  // A quenched fire frog reuses its slot. Mark it as the new creature now.
  patchBridge('AFROG_MARK', [40], [0xA9, BANK | 128, 0xA0, 0xED, 0x4C, ...lo(far)]);  // GB_WOKEN
  // Cell effects have a point already. Preserve the cell code's X.
  patchBridge('AFX_BRIDGE', [45], [0xA8, 0x8A, 0x48, 0x98, 0xAA, 0xA9, 0xFC, 0xA0, 0xBD,
    0x20, ...lo(far), 0x68, 0xAA, 0x60]);
  patchBridge('AFX_MANTRAP', [42], [0xA9, 0xFC, 0xA0, 0xCC, 0x4C, ...lo(far)]);
  // Actor effects leave X as the slot. The cold bank computes the point.
  patchBridge('AFX_AT', PARTS, [0x8D, ...lo(origin), 0x8C, ...lo(origin + 1),
    0xA9, 0xFB, 0xA0, 0xB4, 0x4C, ...lo(far)], { optional: true });
  patchBridge('AFX_DROPS', [41, 45], [0x85, sym.get('GTMP'), 0xA9, 0xFB, 0xA0, 0xAE, 0x4C, ...lo(far)]);
  const code = fs.readFileSync(path.join(out, 'beasts.bank')), all = Buffer.alloc(K8), room = K8 - 3 * DOORS.length; if (code.length > room) fail(`bank 67 is too full: ${code.length} of ${room}`); code.copy(all);
  DOORS.forEach((n, i) => { const a = sym.get(n) ?? fail('no ' + n); all.set([0x4C, a & 255, a >> 8], 0x1FFD - 3 * i); });
  put(BANK, all);
  const shop = new Map(lines(path.join(game, 'mobs/mobs-shop.sym')).map(l => [l.slice(5), parseInt(l, 16)]));
  for (const word of ['MCOMES', 'MHERE', 'MKDIES']) if (!shop.has(word)) fail('no ' + word + ' in bank 23');
  const pay = [0x20, ...lo(shop.get('MCOMES')), 0x20, ...lo(shop.get('MHERE')), 0x4C, ...lo(shop.get('MKDIES'))];
  forks(bytes, sym.get('OTYPE'), sym.get('AREA_NUMBER'), sym.get('MOBS_BANK'), far, pay);
  fs.writeFileSync(rom, bytes);
  console.log(`bank ${BANK}, creatures of levels 5-15 in the game: ${code.length} of ${room} bytes`);
}
// CREATURE_HIT and CREATURE_FIND of the fixed side go into bank 23. What is for bank 40 goes on there: a few bytes at the same place in both banks,
// so that the code after the change of banks is the other bank's. Nothing of this is on the fixed side.
// The first place in each bank is also the limit of its code: LIMIT in forth/area-creatures.fth (40, 52) and forth/creatures.fth (16, 23).
function forks(rom, OTYPE, AREA, SWITCH, FAR, pay) {
  const lo = v => [v & 255, v >> 8], bank = n => rom.subarray(16 + n * K8, 16 + (n + 1) * K8);
  const put = (n, at, code) => { const to = bank(n).subarray(at, at + code.length); if (to.some(b => b)) fail(`bank ${n} is in use at ${hex(at)}`); to.set(code); };
  const fork = (at, door, test, from = 23, to = 40) => {                                     // test: its last branches go to the end of the stub, 5 bytes behind it
    const old = bank(from).subarray(door, door + 3), stub = [...test, 0xA9, 0x80 | to, 0x20, ...lo(SWITCH)]; if (old[0] !== 0x4C || bank(to)[door] !== 0x4C) fail('no jump at ' + hex(door));
    put(from, at, [...stub, ...old]); put(to, at + stub.length, [0x4C, ...lo(0xC000 + door)]); old.set([0x4C, ...lo(0xC000 + at)]);
  };
  fork(0x1FC0, 0x1FF7, [0xBD, ...lo(OTYPE), 0xC9, THING.magmaMan, 0xD0, 5], 40, 52);         // lda OTYPE,x, cmp #, bne: a blow to a magma man
  fork(0x1FC0, 0x1FF7, [0xBD, ...lo(OTYPE), 0xC9, 85, 0x90, 9, 0xC9, 0xE0, 0xB0, 5]);        // lda OTYPE,x, cmp #85, bcc, cmp #$E0, bcs
  const far = (n, at, word) => put(n, at, [0xA9, BANK | 128, 0xA0, 0xFC - 3 * DOORS.indexOf(word), 0x4C, ...lo(FAR)]);   // see compiler/area-mobs-cut.js
  put(23, 0x1FAC, pay);                                                                     // FX_LAVA_KEEPER
  far(23, 0x1FB8, 'GB_BULLET'); far(16, 0x1FF0, 'GB_TRAP');
  fork(0x1FD4, 0x1FFA, [0xAD, ...lo(AREA), 0xF0, 5]);                                        // lda AREA_NUMBER, beq
  put(23, 0x1FE1, [0xA9, 0xFB, 0xA0, 0xA5, 0x4C, ...lo(FAR)]);                            // FX_IMPACT
  put(23, 0x1FE8, [0xA9, 0x98, 0xA0, 0xFC, 0x4C, ...lo(FAR)]);                            // MKTOUCH to MKSIDE
}
module.exports = { BANK, FIRST, JUNGLE_FX, KINDS, NAMES, THING, lists, pictureNames, page, spritesOf };
if (require.main === module) { const [what, ...args] = process.argv.slice(2); ({ words, join, revive })[what](...args); }
