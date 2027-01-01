#!/usr/bin/env node
'use strict';
// node compiler/game-bank.js artDir generatorBanks soundDir out toolsDir: what build/mines.nes holds besides code.
// node compiler/game-bank.js --code out mobs-15.bin mobs-16.bin ...: adds the banks with code: those of the creatures, 21 = out/game.bank of cross.js, 22 = out/more.bank
// node compiler/game-bank.js --fixed out NAME...: out/fixed.fth, the words of game.img that bank 22 calls, and out/more-*.fth with its variables
// toolsDir has reference/hero-tables.js and forth/tools/pack-frames.js.
//   out/data.bin   PRG banks 2 and 4-14, for forth/tools/nes.js      out/chr.bin  all tiles
//   out/game-data.fth  numbers for forth/forth/game*.fth    out/cold-data.fth  tables for bank 21, out/pose-data.fth  for bank 22, out/start-data.fth  for bank 27
//      out/hero-tables.fth  places of the hero's tables
// The bank maps are PRG and CHR below; the 4 KB CHR banks are those of the ExRAM byte.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { things, THING } = require('./things').romThings(), K8 = 0x2000, K4 = 0x1000;
const PRG = { level: 2, effects: 4, sprites: 5, sprites2: 6, says: 7, generator: [9, 10], lighting: 11, cave: 12, title: 13, screens: 14, creatures: 15, code: 21, more: 22, hero: 25, start: 27, arms: 28, altar: 29 };
const CHR = { hud: 0, mines: 1, screens: 4, sprites: 8 };                        // mines 3 banks, sprites 24
const PAGES = ['', '-1', '-2', '-3', '-4', '-5'];                                 // sprite frame records; their tiles are in windows of 1 KB, see build/art/A9-ABI.md
const { VARIANTS, nameOf, poseNames, extraPoses } = require('./hero-poses');
const { COMPASS_ARROWS } = require('./sprites-mines');
const { heroFrameBanks, damselFrameBanks } = require('../forth/tools/area-data');
const { assemble } = require('../forth/tools/asm');
const HERO_DRAW_ORIGIN = 0xDE00, BLINK_LOCAL = 0xCB00, BLINK_ORIGIN = 0xD200, BLINK_MARK_ORIGIN = 0xD700, BLINK_BANK = 24;
const SPRITE_TILES = Array.from({ length: 12 }, (_, i) => i ? '-' + i : '');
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
const {restPolicy,SPRITE,SHOP_TILE}=require('./art-item-policy');
const MOVES = ['sDice1', 'sFlareCrate', 'sTeleporter'];                              // not these: they have several pictures
const restByObject=Object.fromEntries(Object.entries(REST).map(([n,look])=>[things[THING[n]].object,look]));
function restLooks(names, area = 0) {
  const byObject=restByObject, out=new Uint8Array(256);
  for (const t of things) if (byObject[t.object]) {
    const look = names[byObject[t.object]];
    if (!look) throw Error(`no look ${byObject[t.object]} for ${t.name}`);
    if (!MOVES.includes(byObject[t.object]) && restPolicy(byObject[t.object],area)!==SPRITE) out[t.id] = look;
  }
  return out;
}

const shopTiles=area=>Buffer.from(Array.from({length:128},(_,id)=>Number(restPolicy(restByObject[things[id]?.object],area)===SHOP_TILE)));

// The hero's pictures by the names that game.fth uses, A_STAND and so on; the numbers count from 0 in this order.
const ANIMS = {
  STAND: 'sStandLeft', WHOA: 'sWhoaLeft', RUN: 'sRunLeft', LOOKRUN: 'sLookRunL', LOOK: 'sLookLeft', DUCK: 'sDuckLeft', CRAWL: 'sCrawlLeft',
  JUMP: 'sJumpLeft', FALL: 'sFallLeft', HANG: 'sHangLeft', PUSH: 'sPushLeft', CLIMB: 'sClimbUp', CLIMBROPE: 'sClimbUp2', ROPEDOWN: 'sClimbUp3', FLIP: 'sDuckToHangL', STUN: 'sStunL',
  DEAD: 'sDieL', DIELEFT: 'sDieLL', DIERIGHT: 'sDieLR', BOUNCE: 'sDieLBounce', DROP: 'sDieLFall', EXIT: 'sPExit', ATTACK: 'sAttackLeft',
};
// All sprites that the game draws are frames of one bank, the hero's: those from other pages come behind his own. Their tiles need no copy, as
// each frame says which window it needs. Returns { frames, windows: for pack-frames.js, at: 'page:frame' to number }.
const PICKUP_ICONS = ['sItemGet', 'sBombsGet', 'sRopeGet'];
const GUESTS = ['sBlock', 'sFakeBonesLeft', 'sSkeletonCreateL', 'sSkeletonCreateR', 'sSkeletonLeft', 'sSkeletonWalkLeft', 'sWhipLeft', 'sWhipPreL', 'sSkull', 'sRock', 'sJar', 'sArrowLeft', 'sGoldChunk', 'sGoldNugget', 'sGoldBar', 'sRuby', 'sSapphire', 'sEmerald',
  'sGoldBars', 'sEmeraldBig', 'sSapphireBig', 'sRubyBig', 'sDiamond', 'sBomb', 'sBombArmed', 'sRopeTop', 'sRope', 'sRopeEnd', 'sExplosion', 'sSlashLeft', 'sMachetePreL', 'sMattockPreL', 'sMattockHitL', 'sBall', 'sChain', ...poseNames.filter(n => !extraPoses.includes(n)), 'sSmokePuff', 'sBone', 'sBurn', 'sFlame', ...PICKUP_ICONS];
// The second page, bank 6: wares, crates and chests, and the big creatures, each with the same code for drawing behind its frames. Of what has a picture
// for each side the one to the right comes first.
const { PICTURES: RUBBLE } = require('./rubble');
const { SPRITE: PARTICLES } = require('./particles');
const GUESTS2 = ['sCrate', 'sChest', 'sChestOpen', 'sLockedChest', 'sLockedChestOpen', 'sKeyRight', 'sKeyLeft', 'sUdjatEye', 'sDice1', 'sDice2', 'sDice3', 'sDice4', 'sDice5', 'sDice6', 'sDiceRoll',
  'sPaste', 'sBombBox', 'sBombBag', 'sWebCannonR', 'sWebCannonL', 'sShotgunRight', 'sShotgunLeft', 'sPistolRight', 'sPistolLeft', 'sMacheteRight', 'sMacheteLeft', 'sMattockRight', 'sMattockLeft', 'sBowRight', 'sBowLeft',
  'sRopePile', 'sSpringShoes', 'sSpectacles', 'sGlove', 'sMitt', 'sCape', 'sSpikeShoes', 'sCompass', 'sJetpackRight', 'sTeleporter', 'sParaPickup', 'sFlareCrate', 'sFlare',
  'sShopLeft', 'sShopRunLeft', 'sShopDieLL', 'sShopDieLR', 'sShopBounceL', 'sShopFallL', 'sShopDieL', 'sShopStunL', 'sShopThrowL', 'sShopHeldL', 'sShopDHeldL',
  'sDamselLeft', 'sDamselHoldL', 'sDamselDieLL', 'sDamselDieLR', 'sDamselBounceL', 'sDamselFallL', 'sDamselDieL', 'sDamselYellL', 'sDamselYellR', 'sDamselRunL', 'sDamselKissL', 'sDamselKissR', 'sDamselStunL', 'sDamselExit2',
  'sBullet', 'sWebBall', 'sWebCreate', 'sMattockHead', 'sYellHelp', 'sSmoochHeart', 'sPoof',
  'sGiantSpiderHang', 'sGiantSpiderFlip', 'sGiantSpider', 'sGiantSpiderJump', 'sGiantSpiderCrawl', 'sGiantSpiderSquirt', 'sGhostLeft', 'sGhostRight', 'sGhostTurnLeft', 'sGhostTurnRight', 'sGhostDisappear',
  'sBoulderRotateR', 'sGiantTikiHead', 'sKaliHead1', 'sKaliHead2', 'sKaliHead3', 'sGTHHole', 'sSmallCollect', 'sGoldIdol', 'sKapala', 'sLampItem', 'sLampRedItem', ...RUBBLE, PARTICLES, 'sFlareSpark', ...Object.values(COMPASS_ARROWS)];
const ONLY_ICE = { sRubbleDark: 'sRubble', sRubbleDarkSmall: 'sRubbleSmall' };                      // pictures of one area: what the others have at their number
function ropeFrame(file) {
  const { dy, tile, attr, dx, mask } = JSON.parse(file('rope-double.json'));
  return { bytes: Buffer.from([1, dy, tile, attr, dx]), banks: 255, slots: 255, masks: mask };
}
const windowTables = (file, p) => ({ banks: file(`frame-banks${p}.bin`), slots: file(`frame-slots${p}.bin`), masks: file(`frame-masks${p}.bin`) });
const frameRecord = (table, frame) => {
  const at = table.readUInt16LE(1 + 2 * frame);
  return table.subarray(at, at + 1 + 4 * table[at]);
};
const BIG = { l: 33, r: 25, u: 25, d: 31 };    // how far the biggest creatures of levels 5-15 reach, the yeti king, and up a man trap that eats: compiler/game-areas.js checks it
function withGuests(file, sprites, guests = GUESTS, placements = {}, aliases = {}) {
  const second = guests !== GUESTS, frames = second ? Buffer.from([0]) : file('frames.bin'), n = frames[0], at = {};
  const records = Array.from({ length: n }, (_, i) => frameRecord(frames, i));
  const own = windowTables(file, ''), windows = Object.fromEntries(Object.entries(own).map(([k, t]) => [k, [...t.subarray(0, n)]]));
  // The legacy art pages still supply these for previews. Gameplay has no
  // selectors for them. Leave alone any frame shared with another sprite.
  const unused = new Set(['sThrowLeft', 'sPKissL', 'sPKissR']);
  const spare = new Set();
  if (!second) {
    for (const name of unused) if (sprites[name]?.page === 0) {
      for (const f of sprites[name].frames) spare.add(f);
    }
    for (const [name, meta] of Object.entries(sprites)) {
      if (!meta.page && !unused.has(name)) for (const f of meta.frames) spare.delete(f);
    }
  }
  const available = [...spare].sort((a, b) => a - b);
  const insert = (id, frame, table) => {
    records[id] = frame;
    for (const k in windows) windows[k][id] = table[k];
  };
  for (const s of guests) for (const f of (sprites[s] ?? sprites[ONLY_ICE[s]]).frames) {
    if (s === 'sFlareSpark' && f !== sprites[s].frames[0]) continue;             // a single spark fits the gameplay frame page
    const { page } = sprites[s] ?? sprites[ONLY_ICE[s]], key = ONLY_ICE[s] ? s : page + ':' + f;
    if (at[key] !== undefined) continue;
    if (at[aliases[key]] !== undefined) { at[key] = at[aliases[key]]; continue; }
    if (!page && !second) { at[key] = f; continue; }
    const suffix = PAGES[page] ?? '-' + page, table = windowTables(file, suffix);
    const id = poseNames.includes(s) && available.length ? available.shift() : records.length;
    at[key] = id;
    let body = frameRecord(file(`frames${suffix}.bin`), f);
    if (placements[s]) {
      const [dx, dy] = placements[s];
      body = Buffer.from(body);
      for (let piece = 1; piece < body.length; piece += 4) {
        body.writeInt8(body.readInt8(piece) + dy, piece);
        body.writeInt8(body.readInt8(piece + 3) + dx, piece + 3);
      }
    }
    insert(id, body, Object.fromEntries(Object.entries(table).map(([k, bytes]) => [k, bytes[f]])));
  }
  if (!second) {
    at.rope2 = records.length;
    const rope = ropeFrame(file);
    insert(at.rope2, rope.bytes, rope);
  }
  if (records.length > 255) throw Error('too many sprites for one bank');
  const head = Buffer.alloc(1 + 2 * records.length);
  head[0] = records.length;
  const bodies = [], offsets = new Map();
  let next = head.length;
  for (const [i, bytes] of records.entries()) {
    const key = bytes.toString('latin1');
    if (!offsets.has(key)) {
      offsets.set(key, next);
      bodies.push(bytes);
      next += bytes.length;
    }
    head.writeUInt16LE(offsets.get(key), 1 + 2 * i);
  }
  // how far the pictures reach from their places, turned round as well: DRAW_FRAME of game-draw.fth looks only once whether all of one is to be seen
  const all = Buffer.concat([head, ...bodies]), reach = { l: 0, r: 0, u: 0, d: 0 };
  for (const bytes of records) for (let k = 0; k < bytes[0]; k++) {
    const y = bytes.readInt8(1 + 4 * k), x = bytes.readInt8(4 + 4 * k);
    for (const v of [x, -x - 8]) { reach.l = Math.max(reach.l, -v); reach.r = Math.max(reach.r, v); }
    reach.u = Math.max(reach.u, -y); reach.d = Math.max(reach.d, y);
  }
  const named = Object.fromEntries(guests.map(name => {
    const sprite = sprites[name] ?? sprites[ONLY_ICE[name]];
    return [name, sprite.frames.map(frame => at[ONLY_ICE[name] ? name : sprite.page + ':' + frame])];
  }));
  return { frames: all, windows, at, reach, named };
}
// Layer records use the body origin. characterDrawEvent.gml:11–48,
// oCape.gml:37–53 and oParachute.gml:3–7 supply the layer offsets.
const HERO_LAYERS = {
  ARROW_L: ['sArrowLeft', -4, 1], ARROW_R: ['sArrowRight', 4, 1],
  BOMB_L: ['sBombArrowLeft', -4, 2], BOMB_R: ['sBombArrowRight', 4, 2],
  PARA: ['sParachute', -8, -16],
};
const { WORN, wearName } = require('./hero-poses');
for (const [label, [source, x, y]] of Object.entries(WORN)) HERO_LAYERS[label] = [wearName(source), x, y];
const layerNames = Object.values(HERO_LAYERS);
const headOf = (sprites, body) => sprites[body + 'Head'];
const damselPose = name => name.startsWith('sPoseDAMSEL');
function heroAliases() {
  const areas = ['mines', 'jungle', 'ice', 'temple', 'olmec'].map(area => {
    const dir = path.join('build/art', area, 'window'), read = f => fs.readFileSync(path.join(dir, f));
    const sprites = JSON.parse(read('sprites.json')), pages = new Map();
    const key = (name, phase) => sprites[name].page + ':' + sprites[name].frames[phase];
    const look = (name, phase) => {
      const [page, id] = key(name, phase).split(':').map(Number);
      const suffix = page ? '-' + page : '';
      if (!pages.has(page)) pages.set(page, [read('frames' + suffix + '.bin'), windowTables(read, suffix)]);
      const [records, windows] = pages.get(page);
      return [frameRecord(records, id).toString('hex'), windows.banks[id], windows.slots[id], windows.masks[id]];
    };
    return { sprites, key, look, aliases: {} };
  });
  // An alias must have identical tiles and OAM in every area, since one
  // animation selector is shared by all of their costume banks.
  for (const damsel of [false, true]) {
    const same = new Map();
    const bodies = extraPoses.filter(body => damselPose(body) === damsel);
    if (!damsel) bodies.push(...Object.values(ANIMS));
    for (const body of bodies) {
      const name = body + 'Head', head = areas[0].sprites[name];
      if (!head) continue;
      for (const phase of head.frames.keys()) {
        const keys = areas.map(a => a.key(name, phase));
        const signature = JSON.stringify(areas.map(a => a.look(name, phase)));
        const prior = same.get(signature);
        if (prior) areas.forEach((a, i) => { if (keys[i] !== prior[i]) a.aliases[keys[i]] = prior[i]; });
        else same.set(signature, keys);
      }
    }
  }
  return areas.map(a => a.aliases);
}
function heroPage(file, sprites, damsel = false, aliases = {}) {
  const bodies = extraPoses.filter(body => damselPose(body) === damsel), heads = bodies.filter(body => headOf(sprites, body));
  if (!damsel) heads.push(...Object.values(ANIMS).filter(body => headOf(sprites, body)));
  // Equipment has the same frame numbers in both costume banks.
  const names = [...layerNames.map(([name]) => name), ...bodies, ...heads.map(body => body + 'Head')];
  const extra = withGuests(file, sprites, names,
    Object.fromEntries(layerNames.map(([name, x, y]) => [name, [x, y]])), aliases);
  const id = (sprite, i) => extra.at[sprite.page + ':' + sprite.frames[i]];
  const bodyBanks = new Map();
  const bodyBank = (sprite, phase) => {
    const suffix = PAGES[sprite.page] ?? '-' + sprite.page;
    if (!bodyBanks.has(suffix)) bodyBanks.set(suffix, file('frame-banks' + suffix + '.bin'));
    return bodyBanks.get(suffix)[sprite.frames[phase]];
  };
  const rows = record => Array.from({ length: record[0] }, (_, i) => record.readInt8(1 + 4 * i));
  const onLine = (tops, y) => tops.filter(top => top <= y && y < top + 16).length;
  for (const name of heads) {
    const body = sprites[name], head = headOf(sprites, name);
    if (head.frames.length !== body.frames.length) throw Error(`head and body phases differ for ${name}`);
    for (const [i] of head.frames.entries()) {
      const frame = id(head, i), record = frameRecord(extra.frames, frame), tops = rows(record);
      if (record[0] > 4 || record[0] && (extra.windows.slots[frame] !== 0 || extra.windows.banks[frame] !== bodyBank(body, i)))
        throw Error(`head frame for ${name} needs at most four pieces in the hero's CHR window`);
      if (name.startsWith('sPoseTUNNEL') && tops.some((_, piece) => (record[3 + 4 * piece] & 3) !== 2))
        throw Error(`head frame for ${name} must use sprite palette 2`);
      const together = tops.concat(bodies.includes(name) ? rows(frameRecord(extra.frames, id(body, i))) : []);
      if (together.some(y => onLine(tops, y) > 2 || onLine(together, y) > 5))
        throw Error(`head frame for ${name} exceeds its scanline budget`);
    }
  }
  return extra;
}
// The animation table uses the Mines frame numbers. An area's swatches can
// make two otherwise distinct frames use the same CHR, as with Ice boots.
function alignHeroPage(page, mine) {
  const order = Array(mine.frames[0]);
  for (const [name, frames] of Object.entries(mine.named)) {
    const local = page.named[name];
    if (local?.length !== frames.length) throw Error('hero phase count: ' + name);
    frames.forEach((id, i) => {
      if (order[id] !== undefined && order[id] !== local[i]) throw Error('ambiguous area hero frame: ' + name);
      order[id] = local[i];
    });
  }
  if (order.includes(undefined)) throw Error('unnamed hero frame');
  const header = Buffer.alloc(1 + 2 * order.length), records = [];
  header[0] = order.length;
  let offset = header.length;
  order.forEach((source, i) => {
    const record = frameRecord(page.frames, source);
    header.writeUInt16LE(offset, 1 + 2 * i);
    offset += record.length;
    records.push(record);
  });
  const windows = Object.fromEntries(Object.entries(page.windows).map(([key, values]) => [key, order.map(i => values[i])]));
  return { ...page, frames: Buffer.concat([header, ...records]), windows };
}
function heroLayerFrames(sprites, extra) {
  return Object.fromEntries(Object.entries(HERO_LAYERS).map(([label, [name]]) => {
    const { page, frames } = sprites[name], ids = frames.map(f => extra.at[page + ':' + f]);
    if (ids.some((n, i) => n !== ids[0] + i)) throw Error(`hero layer ${name} needs consecutive frames`);
    return ['LAYER_' + label, ids[0]];
  }));
}
function assembleHeroLayers(out, source, origin, limit) {
  const symbols = Object.fromEntries(fs.readFileSync(path.join(out, 'game.sym'), 'latin1').trimEnd().split('\n')
    .map(line => [line.slice(5), parseInt(line, 16)]));
  Object.assign(symbols, JSON.parse(fs.readFileSync(path.join(out, 'hero-layer-frames.json'))));
  const file = 'forth/forth/' + source + '.fth', body = fs.readFileSync(file, 'latin1').split('\n')
    .map((line, i) => [line, i + 1]);
  const bytes = Buffer.from(assemble(file, body, origin, name => symbols[name]));
  if (bytes.length > limit - origin) throw Error(source + ' exceeds its reserved space');
  return bytes;
}

// Things that the items' code moves: their first picture.
const { bones, lamp, lampRed, ...ITEMS } = { ...REST, skull: 'sSkull', goldIdol: 'sGoldIdol' };
const FLYING = { 0xE7: 'sGoldChunk', 0xE8: 'sBomb', 0xEA: 'sRopeEnd', 0xEE: 'sArrowLeft', 0xEF: 'sEmerald', 0xF0: 'sSapphire', 0xF1: 'sRuby', 0xF2: 'sDiamond', 0xF3: 'sMattockHead', 0xF4: 'sKapala', 0xF5: 'sFlare', 0xF6: 'sUdjatEye', 0xF7: 'sBall', 0xF8: 'sRopeEnd', 0xFA: 'sLampItem', 0xFB: 'sLampRedItem' };        // types made in play
const CREATURES = ['snake', 'bat', 'spiderHang', 'caveman', 'fakeBones', 'shopkeeper', 'damsel', 'giantSpiderHang'];
// What ITEM_LOOKS of game-draw.fth says of a type: 128 its pictures are in the second page, 64 one for each side, 16 or 32 the width in which a
// creature is turned round, 0: about its place; the low bits: 1 dice, 2 flare crate, 3 teleporter, 4 chest, 5 bow, 6 arrow, 7 flare
const HOW = { dice: 1, flareCrate: 2, teleporter: 3, chest: 4, bow: 5 }, WAY = { 0xEE: 6, 0xF5: 7 };
const BEASTS = { snake: 16, bat: 16, spiderHang: 16, caveman: 16, fakeBones: 16, 0xE0: 16, 0xE2: 16, shopkeeper: 144, damsel: 128, giantSpiderHang: 160, giantSpider: 160, ghost: 128, 0xE1: 160, 0xE3: 128, 0xE5: 128, 0xE6: 128 };
const itemPicture = type => FLYING[type] ?? ITEMS[Object.keys(ITEMS).find(n => things[THING[n]].object === things[type]?.object)];
// The picture lists of the creatures, in the order that forth/forth/game-mobs.fth names: { page, frames: [frame, pictures of 1/60 s], mirror: turned
// round when the creature looks to the right, next: the list after its end, 0 = its last picture stays }
function creaturePictures({ objects: o }, sprites) {
  const of = (type, status, n, side = 'left', next) => {
    const v = o[type].states[status].variants[n], s = v[side] === 'mirror' || v[side] === 'same' ? v.left : v[side];
    if (!(type in BEASTS && BEASTS[type] & 128) && (s.origin[0] || s.origin[1] || s.width !== 16) || s.frames.some(p => p[1] & 1)) throw Error('picture of ' + type);
    return { type, page: s.page, frames: s.frames, mirror: v.right === 'mirror', next: next ?? (s.loop ? 'same' : 0) };
  };
  return [of('snake', 1, 0), of('snake', 1, 1), of('bat', 0, 0), of('bat', 1, 0), of('bat', 1, 0, 'right'), of('spiderHang', 0, 0), of('spider', 0, 0, 'left', 8), of('spider', 0, 1),
    of('caveman', 0, 1), of('caveman', 0, 0), of('caveman', 2, 0), of('caveman', 98, 3), of('caveman', 98, 2), of('caveman', 98, 4), of('caveman', 98, 5), of('caveman', 98, 6), of('caveman', 98, 7),
    of('fakeBones', 0, 0), of('fakeBones', 1, 0), of('fakeBones', 1, 0, 'right'), of('skeleton', 0, 0, 'left', 23), of('skeleton', 0, 0, 'right', 23), of('skeleton', 0, 1), of('skeleton', 1, 0),
    of('caveman', 99, 1), of('caveman', 99, 2), of('caveman', 99, 3), of('caveman', 99, 4), of('caveman', 99, 5),
    of('shopkeeper', 1, 0), of('shopkeeper', 2, 0), of('shopkeeper', 0, 0), of('shopkeeper', 3, 0), of('shopkeeper', 3, 1), ...[0, 1, 2, 3, 4, 5, 6, 7].map(n => of('shopkeeper', 98, n)), of('shopkeeper', 99, 5), of('shopkeeper', 2, 1),
    of('damsel', 0, 0), of('damsel', 0, 1), of('damsel', 1, 1), ...[1, 2, 3, 4, 5, 6].map(n => of('damsel', 2, n)), of('damsel', 3, 1), of('damsel', 3, 1, 'right'), of('damsel', 4, 0), of('damsel', 6, 0), of('damsel', 6, 0, 'right'), of('damsel', 99, 5),
    of('caveman', 98, 0), of('caveman', 98, 1), ...['sBullet', 'sWebBall'].map(n => ({ type: 'bullet', page: sprites[n].page, frames: [[sprites[n].frames[0], 2]], mirror: false, next: 0 })),
    of('giantSpiderHang', 0, 0), of('giantSpider', 0, 0, 'left', 66), of('giantSpider', 0, 1), of('giantSpider', 1, 0), of('giantSpider', 3, 0), of('giantSpider', 5, 0), of('ghost', 1, 2), of('ghost', 1, 2, 'right'), of('ghost', 1, 0, 'left', 70), of('ghost', 1, 1, 'left', 71), of('ghost', 0, 0)].map((l, i) => ({ ...l, next: l.next === 'same' ? i + 1 : l.next }));
}
const address = (file, name) => parseInt(fs.readFileSync(file, 'latin1').split('\n').find(l => l.slice(5) === name) ?? (() => { throw Error('no word ' + name); })(), 16);
function fixedWords(out, ...names) {
  const ways = new Map(fs.readFileSync(path.join(out, 'game.ways'), 'latin1').split('\n').map(l => [l.split(' ')[1], parseInt(l, 16)]));   // of words in other banks
  fs.writeFileSync(path.join(out, 'fixed.fth'), names.map(n => `CODE ${n}\n  jmp $${(ways.get(n) ?? address(path.join(out, 'game.sym'), n)).toString(16)}\nEND-CODE\n`).join(''));
  // the variables of these files have the places of game.img
  for (const [f, to] of [[path.join(out, 'src/forth/forth/mobs-call.fth'), 'more-call.fth'], ['forth/forth/game-base.fth', 'more-base.fth']])
    fs.writeFileSync(path.join(out, to), fs.readFileSync(f, 'latin1').replace(/^VARIABLE (\S+)/gm, (_, n) => `HEX ${address(path.join(out, 'game.sym'), n).toString(16).toUpperCase()} CONSTANT ${n}`), 'latin1');
}
function addCode(out, ...mobs) {
  const at = f => path.join(out, f), data = fs.readFileSync(at('data.bin')), all = Buffer.alloc((PRG.altar - 2) * K8), more = fs.readFileSync(at('more.bank')), code = fs.readFileSync(at('game.bank'));
  data.copy(all, 0, 0, 12 * K8);
  for (const f of mobs) fs.readFileSync(f).copy(all, (+/(\d+)\.bin$/.exec(f)[1] - 3) * K8);                  // the number is in the name
  code.copy(all, (PRG.code - 3) * K8);
  for (const bank of [PRG.sprites, PRG.sprites2]) fs.readFileSync(at('draw-5.bin')).copy(all, (bank - 3) * K8 + 0xF00);   // over the tables of the frames for the drawer of the engine
  const hero = fs.readFileSync(at('hero-frames.bin'));
  fs.readFileSync(at('draw-5.bin')).copy(hero, 0xF00);
  const layers = assembleHeroLayers(out, 'game-hero-layers', HERO_DRAW_ORIGIN, 0xE000);
  fs.writeFileSync(at('game-hero-layers.bin'), layers);
  layers.copy(hero, HERO_DRAW_ORIGIN - 0xC000);
  const marker = assembleHeroLayers(out, 'game-blink-mark', BLINK_LOCAL, 0xCC00);
  fs.writeFileSync(at('game-blink-mark.bin'), marker);
  marker.copy(hero, BLINK_LOCAL - 0xC000);
  for (const [source, origin, end] of [['game-blink', BLINK_ORIGIN, BLINK_MARK_ORIGIN], ['game-blink-mark', BLINK_MARK_ORIGIN, 0xDFEE]]) {
    const blink = assembleHeroLayers(out, source, origin, end);
    const bank = (BLINK_BANK - 3) * K8 + origin - 0xC000;
    if (all.subarray(bank, bank + blink.length).some(Boolean)) throw Error('blink scheduler overlaps the boulder bank');
    blink.copy(all, bank);
  }
  hero.copy(all, (heroFrameBanks[0] - 3) * K8);
  if (more.length > K8 - 6) throw Error('bank 22 is too full');
  const known = new Set(fs.readFileSync(at('fixed.fth'), 'latin1').match(/jmp \$\w+/g).map(j => parseInt(j.slice(5), 16)));
  const wrong = new Set(fs.readFileSync(at('more.sym'), 'latin1').split('\n').map(l => parseInt(l, 16)));
  for (let i = 0; i < more.length - 2; i++) if (more[i] === 0x20 || more[i] === 0x4C) {          // a call of a fixed word that has another place in game.img
    const to = more.readUInt16LE(i + 1);
    if ((to >= 0x8000 && to < 0xC000 || to >= 0xE000 && to < 0xF000) && wrong.has(to) && !known.has(to)) throw Error(`bank 22 calls ${to.toString(16)}: name it in forth/game.sh (more.sym has it)`);
  }
  more.copy(all, (PRG.more - 3) * K8);
  const light = require('./light-bank'), tables = fs.readFileSync(at('light/tables.bin')), from = light.TABLES - 0xC000;
  if (more.length > from || from + tables.length > K8 - 6) throw Error('bank 22 has no place for the tables of the light');
  tables.copy(all, (PRG.more - 3) * K8 + from); fs.readFileSync(at('light/bank.bin')).copy(all, (PRG.lighting - 3) * K8);
  ['MORE-WORK', 'POSE'].forEach((n, i) => { const a = address(at('more.sym'), n); all.set([0x4C, a & 255, a >> 8], (PRG.more - 2) * K8 - 3 * i - 3); });   // its doors, at DFFD and DFFA
  fs.writeFileSync(at('data.bin'), all);
  fs.rmSync(at('game.bank'));                                                              // nes.js would put it at bank 30
  fs.writeFileSync(at('game.mlb'), fs.readFileSync(at('game.mlb'), 'latin1').replace(/^NesPrgRom:(3[CD][0-9A-F]{3}):/gm, (_, a) => 'NesPrgRom:' + (parseInt(a, 16) - (30 - PRG.code) * K8).toString(16).toUpperCase() + ':'), 'latin1');
  console.log(`bank ${PRG.code}: ${code.length} of ${K8} bytes, bank ${PRG.more}: ${more.length}`);
}
// What the count after a level shows, in the order of objects/oTransition.gml, for the kinds of the mines. As background there are only the first eleven.
const LOOTS = ['sGoldChunk', 'sEmerald', 'sSapphire', 'sRuby', 'sGoldNugget', 'sGoldBar', 'sGoldBars', 'sEmeraldBig', 'sSapphireBig', 'sRubyBig', 'sDiamond'];
const KILLERS = ['sBatLeft', 'sSnakeLeft', 'sSpider', 'sSkeletonLeft', 'sCavemanLeft', 'sGiantSpiderDisp', '', ''];                  // no name, or not in the hero's page: a number only
function build(art, generator, sound, out, tools) {
  const { hudAttributes } = require('./mine-colours');
  const { TUNNEL_PALETTE } = require('./hero-poses');
  const file = f => fs.readFileSync(path.join(art, /^(schr|frame|rope-double)/.test(f) ? 'window' : '', f)), data = Buffer.alloc(12 * K8);      // bank 2, then 4 to 14
  const put = (bank, at, bytes) => {
    if (at + bytes.length > K8) throw Error(`bank ${bank} is too full`);
    bytes.copy(data, (bank === 2 ? 0 : bank - 3) * K8 + at);
  };
  const windowData = f => JSON.parse(fs.readFileSync(path.join(art, 'window', f)));
  const heart = windowData('hud-heart.json');
  const bomb = JSON.parse(file('hud.json')).icons.sMineBombIcon.tiles;
  if (bomb.length !== 4 || bomb.some((tile, i) => tile !== bomb[0] + i)) throw Error('invalid mine bomb HUD tiles');
  const names = JSON.parse(file('looks.json')), rest = Buffer.from(restLooks(names));
  const { KIND, kindFlags } = require('./kinds').romKinds(), { packFrames } = require(path.resolve(tools, 'forth/tools/pack-frames.js'));
  const heroFile = path.join(out, 'hero-tables.bin');
  fs.writeFileSync(heroFile, Buffer.alloc(K8));
  execFileSync(process.execPath, [path.join(tools, 'reference/hero-tables.js'), path.join(out, 'hero-tables.fth'), heroFile]);
  const hero = fs.readFileSync(heroFile).subarray(0x600, 0x1400);
  const table = Buffer.from(file('looks.bin')), level = (at, bytes) => put(PRG.level, at, bytes);
  const behind = require('../forth/tools/behind'), masks = behind.floorMasks(names, table, file('chr.bin'),
    require('../overrides/mine-wall-behind.json'));
  fs.writeFileSync(path.join(art, 'behind-0.bin'), masks);
  for (let i = 1024; i < 1280; i++) table[i] += CHR.mines;                                 // the ExRAM byte: palette and bank
  level(behind.ADDRESS - 0xC000, behind.packBehind(names, table, masks));
  level(0, table); level(0x500, file('pal.bin')); level(0x540, Buffer.from(kindFlags)); level(0x600, hero); level(0x1700, rest);
  const { kinds } = require('./kinds').romKinds(), origins = [t => t.dx, t => t.dy, t => t.category === 'creature' ? 2 : 0];         // for WAKE-OBJECTS
  origins.forEach((f, i) => level(0x1400 + i * 256, Buffer.from(things.map(t => t.object ? f(t) : 0))));
  level(0x14FD, Buffer.from([8, 8, 8])); level(0x15FD, Buffer.from([8, 8, 8]));                          // sceptre, crown and ankh by their numbers in play
  const { PALETTE_VARIANTS, PALETTE_END, PALETTE_BYTES } = require('./game-areas');
  const variants = file('pal-levels.bin'), variantAt = PALETTE_VARIANTS - 0xC000;
  if (variants.length !== PALETTE_BYTES || data.subarray(variantAt, PALETTE_END - 0xC000).some(Boolean))
    throw Error('invalid or overlapping mine palette variants');
  level(variantAt, variants);
  level(PALETTE_END-0xC000,shopTiles(0));
  const songs = fs.readFileSync(path.join(sound, 'sound-data.bin')), list = JSON.parse(fs.readFileSync(path.join(sound, 'sound-banks.json')));
  const songBank = n => songs.subarray((n - 3) * K8, (n - 2) * K8);
  put(PRG.effects, 0, songBank(4));
  for (const name of ['cave', 'title']) put(PRG[name], 0, songBank(list.find(s => s.name === name).bank));
  const gen = fs.readFileSync(generator);
  PRG.generator.forEach((bank, i) => put(bank, 0, gen.subarray(i * K8, (i + 1) * K8)));

  const chr = Buffer.alloc((CHR.sprites + 24) * K4), tiles = (bank, bytes, most) => {
    if (bytes.length > most * K4) throw Error('too many tiles for CHR bank ' + bank);
    bytes.copy(chr, bank * K4);
  };
  // The dollar of sFontSmall has two bars and looks like # in one tile: here one bar. Written back, as the test of the picture reads the same file.
  const hud = file('hud.bin'); for (const at of [0, 8]) hud.set([0x10, 0x3E, 0x60, 0x7E, 0x06, 0x7C, 0x10, 0], 0x24 * 16 + at);
  const gearHud = require('./hud-gear');
  const hudInfo = JSON.parse(file('hud.json'));
  gearHud.pack(hud, hudInfo.icons);
  fs.writeFileSync(path.join(art, 'hud.json'), JSON.stringify(hudInfo));
  fs.writeFileSync(path.join(art, 'hud.bin'), hud);
  tiles(CHR.hud, hud, 1); tiles(CHR.mines, file('chr.bin'), CHR.screens - CHR.mines);
  SCREENS.forEach((s, i) => {
    const bank = CHR.screens + i, exram = file(s + '.exram'), extra = Buffer.from(exram).map(v => v + bank), nam = Buffer.concat([file(s + '.nam'), Buffer.alloc(64)], K4 / 4);
    nam[0x3C0] = exram[1] >> 6 | exram[2] >> 6 << 2;                                                         // line 0 starts before the MMC5 looks into ExRAM
    tiles(bank, file(s + '.chr'), 1);
    put(PRG.screens, i * 0x800, nam); put(PRG.screens, i * 0x800 + 0x400, Buffer.from(extra));
  });
  const sprites = JSON.parse(file('sprites.json')), hero0 = withGuests(file, sprites), hero2 = withGuests(file, sprites, GUESTS2), number = (page, frame) => page ? hero0.at[page + ':' + frame] ?? (() => { throw Error(`page ${page} frame ${frame} is not in the hero's page`); })() : frame;
  SPRITE_TILES.forEach((p, i) => tiles(CHR.sprites + 2 * i, file(`schr${p}.bin`), 2));
  put(PRG.sprites, 0, packFrames(hero0.frames, hero0.windows)); put(PRG.sprites2, 0, packFrames(hero2.frames, hero2.windows));
  const [aliases] = heroAliases();
  const extra = heroPage(file, sprites, false, aliases), damsel = heroPage(file, sprites, true, aliases);
  fs.writeFileSync(path.join(out, 'hero-frames.bin'), packFrames(extra.frames, { ...extra.windows, recordLimit: BLINK_LOCAL - 0xC000 }));
  fs.writeFileSync(path.join(out, 'hero-layer-frames.json'), JSON.stringify(heroLayerFrames(sprites, extra)));
  const first2 = n => hero2.at[sprites[n].page + ':' + sprites[n].frames[0]], reach = Object.fromEntries('lrud'.split('').map(k => [k, Math.max(hero0.reach[k], hero2.reach[k], extra.reach[k], damsel.reach[k], BIG[k])]));
  for (const [r, l, n = 1] of [['sKeyRight', 'sKeyLeft'], ['sWebCannonR', 'sWebCannonL'], ['sShotgunRight', 'sShotgunLeft'], ['sPistolRight', 'sPistolLeft'], ['sMacheteRight', 'sMacheteLeft'], ['sMattockRight', 'sMattockLeft'], ['sBowRight', 'sBowLeft', 4]])
    if (first2(l) !== first2(r) + n) throw Error('sides of ' + r);
  const rare = Object.entries({ BOULDER: ['sBoulderRotateR', 4], TIKI: ['sGiantTikiHead', 1], KALI: ['sKaliHead1', 3], HOLE: ['sGTHHole', 1], DOLLAR: ['sSmallCollect', 3], HEART: ['sSmoochHeart', 2], YELL: ['sYellHelp', 1], POOF: ['sPoof', 6], FLARE: ['sFlare', 2], RUBBLE: ['sRubble', 1], PARTICLES: [PARTICLES, 7], SPARK: ['sFlareSpark', 1] });
  for (const [direction, sprite] of Object.entries(COMPASS_ARROWS)) rare.push(['COMPASS_' + direction, [sprite, 1]]);
  const pickupFrames = PICKUP_ICONS.flatMap(n => sprites[n].frames.map(f => number(sprites[n].page, f)));
  if (pickupFrames.length !== 6) throw Error('pickup icon frames');
  const impactFrames = name => {
    const {page, frames} = sprites[name], ids = frames.map(f => number(page, f));
    if (ids.some((f, i) => f !== ids[0] + i)) throw Error('pictures of ' + name);
    return ids[0];
  };
  const impactData = [`${impactFrames('sSmokePuff')} CONSTANT F_JAR_SMOKE`, `${impactFrames('sBone')} CONSTANT F_SKULL_BONE`,
    `${impactFrames('sBurn')} CONSTANT F_LAVA_BURN`, `${impactFrames('sFlame')} CONSTANT F_LAVA_FLAME`];
  RUBBLE.forEach((s, i) => { if (hero2.at[ONLY_ICE[s] ? s : sprites[s].page + ':' + sprites[s].frames[0]] !== first2('sRubble') + i) throw Error('pictures of rubble'); });
  for (const [n, [s, k]] of rare) for (let i = 0; i < k; i++) if (n === 'KALI' ? first2('sKaliHead' + (i + 1)) !== first2(s) + i : [...new Set(sprites[s].frames)].map(f => hero2.at[sprites[s].page + ':' + f])[i] !== first2(s) + i) throw Error('pictures of ' + n);
  if ([1, 2, 3, 4, 5].some(i => first2('sDice' + (i + 1)) !== first2('sDice1') + i)) throw Error('dice');
  const twoSides = ['sKeyRight', 'sWebCannonR', 'sShotgunRight', 'sPistolRight', 'sMacheteRight', 'sMattockRight', 'sBowRight'];
  const looksOf = i => {                                                                       // [picture, ITEM_LOOKS] of a type; those made in play lie at 96
    const type = i > 95 ? i + 128 : i, n = itemPicture(type), s = sprites[n], object = things[type]?.object;
    if (!s) return [255, BEASTS[type] ?? BEASTS[things[type]?.name] ?? 0];
    const key = s.page + ':' + s.frames[0], own = s.page ? hero0.at[key] : s.frames[0], how = WAY[type] ?? HOW[Object.keys(HOW).find(k => things[THING[k]].object === object)] ?? 0;
    return own !== undefined ? [own, how] : [hero2.at[key] ?? (() => { throw Error('no page has ' + n); })(), 128 | (twoSides.includes(n) ? 64 : 0) | how];
  };

  const animations = [...Object.values(ANIMS), ...poseNames];
  const pages = animations.map(n => +extraPoses.includes(n));
  const costumePage = name => damselPose(name) ? damsel : extra;
  const lists = animations.map((n, i) => sprites[n].frames.map(f => pages[i] ? costumePage(n).at[sprites[n].page + ':' + f] : number(sprites[n].page, f)));
  const sequences = [0, 1].map(page => lists.filter((_, i) => pages[i] === page).flat());
  const headList = name => {
    const head = headOf(sprites, name);
    return head ? head.frames.map(f => costumePage(name).at[head.page + ':' + f]) : sprites[name].frames.map(() => 255);
  };
  const heads = animations.filter((_, i) => pages[i]).flatMap(headList);
  const primaryHeads = animations.filter((_, i) => !pages[i]).flatMap(headList);
  if (sequences.some(l => l.length > 256)) throw Error('hero animation frames exceed one-byte offsets on their page');
  const position = lists.map((_, i) => lists.slice(0, i).reduce((at, list, j) => at + (pages[i] === pages[j] ? list.length : 0), 0));
  const bytes = a => '  .byte ' + a.join(' ');
  const table8 = (name, values) => ['CODE ' + name, ...Array.from({ length: Math.ceil(values.length / 16) }, (_, i) => bytes(values.slice(16 * i, 16 * i + 16))), 'END-CODE'];
  const starts = l => l.map((_, i) => l.slice(0, i).flat().length);
  fs.writeFileSync(path.join(out, 'data.bin'), data);
  fs.writeFileSync(path.join(out, 'chr.bin'), chr);
  fs.writeFileSync(path.join(out, 'game-data.fth'), ['\\ Made by compiler/game-bank.js', 'DECIMAL',
    `${require('../forth/tools/between-pack').extra.indexOf('megamouths')} CONSTANT COUNT_MEGAMOUTHS`,
    ...['water', 'waterTop'].map(k => require('./kinds').KIND[k] + ' CONSTANT FX_' + k.toUpperCase()),
    `${PRG.level | 128} CONSTANT LEVEL-DATA`, `${PRG.screens | 128} CONSTANT SCREEN_BANK`,
    `${PRG.generator[0] | 128} CONSTANT GEN_BANK1`, `${PRG.generator[1] | 128} CONSTANT GEN_BANK2`,
    `${PRG.cave} CONSTANT CAVE-SONG`, `${PRG.title} CONSTANT TITLE-SONG`, `${CHR.sprites} CONSTANT SPRITE_TILES`, `${CHR.screens} CONSTANT SCREEN_TILES`,
    `${PRG.code | 128} CONSTANT COLD_BANK`, `${PRG.more | 128} CONSTANT MORE_BANK`, `${PRG.start | 128} CONSTANT START_BANK`, `${THING.dice} CONSTANT T_DICE`, `${THING.snake} CONSTANT T_SNAKE`, `${THING.bat} CONSTANT T_BAT`, `${THING.spiderHang} CONSTANT T_HANG`, `${THING.caveman} CONSTANT T_CAVEMAN`, `${THING.fakeBones} CONSTANT T_BONES`, `${THING.shopkeeper} CONSTANT T_SHOPKEEPER`, `${THING.damsel} CONSTANT T_DAMSEL`, `${THING.giantSpiderHang} CONSTANT T_GIANTHANG`, `${THING.giantTikiHead} CONSTANT T_TIKIHEAD`, `${THING.kaliHead} CONSTANT T_KALIHEAD`, `${THING.skull} CONSTANT T_SKULL`, ...Object.entries({ NUGGET: 'goldNugget', BAR: 'goldBar', BARS: 'goldBars', EMERALD: 'emeraldBig', SAPPHIRE: 'sapphireBig', RUBY: 'rubyBig' }).map(([n, t]) => `${THING[t]} CONSTANT T_${n}`), `${KIND.sacAltarLeft} CONSTANT K_ALTAR`, `${KIND.sacAltarRight} CONSTANT K_ALTAR2`, ...require('./game-areas').constants(),
    `${reach.l} CONSTANT SAFE_LEFT`, `${256 - reach.r - reach.l} CONSTANT SAFE_WIDE`, `${23 + reach.u} CONSTANT SAFE_TOP`, `${215 - reach.d - 23 - reach.u} CONSTANT SAFE_HIGH`, `${number(sprites.sBlock.page, sprites.sBlock.frames[0])} CONSTANT F_BLOCK`, ...[['WHIP', 'sWhipLeft'], ['WHIPPRE', 'sWhipPreL'], ['SLASH', 'sSlashLeft'], ['MACHETEPRE', 'sMachetePreL'], ['MATTOCKPRE', 'sMattockPreL'], ['DIG', 'sMattockHitL'], ['CHAIN', 'sChain'], ['ROPETOP', 'sRopeTop'], ['ROPE', 'sRope'], ['ROPEEND', 'sRopeEnd'], ['EXPLOSION', 'sExplosion'], ['ARMED', 'sBombArmed', 1]].map(([n, s, i = 0]) => `${number(sprites[s].page, sprites[s].frames[i])} CONSTANT F_${n}`), `${hero0.at.rope2} CONSTANT F_ROPE2`, ...Object.keys(ANIMS).map((n, i) => `${i} CONSTANT A_${n}`),
    `${HERO_DRAW_ORIGIN} CONSTANT HERO_EXTRA_DRAW`, `${BLINK_ORIGIN} CONSTANT BLINK_END_NATIVE`, `${BLINK_MARK_ORIGIN} CONSTANT BLINK_MARK_NATIVE`, `${BLINK_LOCAL} CONSTANT BLINK_MARK_LOCAL`, `${HERO_DRAW_ORIGIN + 3} CONSTANT HERO_HEAD_DRAW`,
    ...heroFrameBanks.map((n, i) => `${n | 128} CONSTANT HERO_FRAME_BANK_${i}`),
    ...damselFrameBanks.map((n, i) => `${n | 128} CONSTANT DAMSEL_FRAME_BANK_${i}`),
    `${heart[0].tile} CONSTANT HUD_HEART_LEFT`, `${heart[1].tile} CONSTANT HUD_HEART_RIGHT`, `${bomb[0] - 4} CONSTANT MINE_BOMB_OFFSET`, ''].join('\n'));
  const later = require('./area-beasts'), theirs = later.spritesOf('jungle'), at3 = later.page('jungle').at;   // the third page
  const spears = area => { const { at } = later.page(area), f = ['sSpearsLeft', 'sSpearsRight'].flatMap(n => { const s = later.spritesOf(area)[n]; return [2, 3, 18, 19, 20].map(i => at[s.page + ':' + s.frames[i]]); }); if (f.some((v, i) => v !== f[0] + i)) throw Error('pictures of the spears'); return f[0]; };
  const bonesOf = area => { const { at } = later.page(area), s = later.spritesOf(area).sBone, f = s.frames.slice(0, 5).map(i => at[s.page + ':' + i]); if (f.some((v, i) => v !== f[0] + i)) throw Error('pictures of the bones'); return f[0]; };
  const left = (s, n) => { const f = theirs[s].frames.map(f => at3[theirs[s].page + ':' + f]); if (f.length !== n || f.some((v, i) => v !== f[0] + i)) throw Error('pictures of ' + s); return f[0]; };
  for (const [area, ...names] of [['jungle', 'sAnkh'], ['ice', 'sCrown'], ['temple', 'sSceptreRight', 'sSceptreLeft'], ['olmec', 'sSceptreRight', 'sSceptreLeft', 'sFireFrogArmedL'], ['jungle', 'sAnkh', 'sFireFrogJumpL', 'sFireFrogArmedL']]) {   // PUT_ITEM takes them for 0 and 1, and the bomb for 2 in each area
    const s = later.spritesOf(area), { at } = later.page(area);
    names.forEach((n, i) => { if (at[s[n].page + ':' + s[n].frames[0]] !== i) throw Error('picture ' + n + ' of ' + area); });
  }
  const flash = sprites.sTeleporter.frames.map(f => hero2.at[sprites.sTeleporter.page + ':' + f]);
  const { flameRise } = require('./jungle-pictures');
  const effectFrames = (area, name) => {
    const sprite = later.spritesOf(area)[name], frames = later.page(area).at;
    return sprite.frames.map(frame => frames[sprite.page + ':' + frame]);
  };
  const magmaTrail = effectFrames('temple', 'sFlameTrail'), ropeFire = effectFrames('temple', 'sBurn');
  if (magmaTrail.length !== 5 || ropeFire.length !== 9 ||
      [...magmaTrail, ...ropeFire].some(v => !(v >= 0 && v < 256))) throw Error('magma trail and rope fire frames');
  const iceArt = later.spritesOf('ice'), iceAt = later.page('ice').at, iceFx = require('./particles').ICE_FX.flatMap(n => iceArt[n].frames.map(f => iceAt[iceArt[n].page + ':' + f]));
  if (iceFx.length !== 28 || iceFx.some(v => !(v >= 0 && v < 256))) throw Error('small pictures of the ice');
  fs.writeFileSync(path.join(out, 'draw-data.fth'), ['\\ Made by compiler/game-bank.js', 'DECIMAL', `${PRG.sprites | 128} CONSTANT FRAMES_1`, ...impactData, `${THING.chest} CONSTANT T_CHEST`, `${THING.yetiKing} CONSTANT T_YETI_KING`, `${first2('sChestOpen')} CONSTANT F_CHESTOPEN`, `${first2('sDiceRoll')} CONSTANT F_DICEROLL`, `${left('sFireFrogArmedL', 3)} CONSTANT F_FROGBOMB`, `${left('sFishBone', 1)} CONSTANT F_FISHBONE`, `${left('sFishBoneTilt', 5)} CONSTANT F_FISHBONE_TILT`, `${left('sFrogFlameTrail', flameRise.length)} CONSTANT F_FROG_FLAME`, `${flameRise.length * 4} CONSTANT FROG_FLAME_LIFE`, `${flameRise.map((y, i) => `${y} CONSTANT FROG_FLAME_Y${i}`).join('\n')}`, ...Object.entries(later.JUNGLE_FX).map(([n, [name, i]]) => at3[theirs[name].page + ':' + theirs[name].frames[i]] + ' CONSTANT F_' + n), ...iceFx.map((v, i) => `${v} CONSTANT F_ICE${i}`), `${iceAt[iceArt.sDrip.page + ':' + iceArt.sDrip.frames[0]]} CONSTANT F_ICE_DRIP`, ...magmaTrail.map((v, i) => `${v} CONSTANT F_MAGMA_TRAIL${i}`), ...ropeFire.map((v, i) => `${v} CONSTANT F_ROPE_FIRE${i}`), `${bonesOf('temple') - bonesOf('jungle') & 255} CONSTANT BONES_3`, `${left('sCrystalSkull', 1)} CONSTANT F_CRYSTALSKULL`, `${spears('jungle')} CONSTANT F_SPEARS_1`, `${spears('temple')} CONSTANT F_SPEARS_3`, `${first2('sFlareCrate')} CONSTANT F_FLARECRATE`, ...rare.map(([n, [s]]) => `${first2(s)} CONSTANT F_${n}`),
    ...table8('ITEM_FRAMES', Array.from({ length: 128 }, (_, i) => looksOf(i)[0])), ...table8('ITEM_LOOKS', Array.from({ length: 128 }, (_, i) => looksOf(i)[1])), ...table8('TELEPORTER_FRAMES', flash), ...table8('PICKUP_FRAMES', pickupFrames), ''].join('\n'));
  const lists8 = creaturePictures(JSON.parse(file('creature-states.json')), sprites);
  const second = l => ['shopkeeper', 'damsel', 'bullet', 'giantSpiderHang', 'giantSpider', 'ghost'].includes(l.type), beast = (page, f) => hero2.at[page + ':' + f] ?? (() => { throw Error('not in the second page: ' + page + ':' + f); })();
  const mobs = lists8.map(l => l.frames.map(([f, n]) => [second(l) ? beast(l.page, f) : number(l.page, f), n]));
  const high = starts(mobs).findIndex(n => n > 255);                       // the lists from this one on are in the second 256 bytes of the pictures
  if (starts(mobs)[high - 1] + mobs[high - 1].length > 256 || starts(mobs).at(-1) + mobs.at(-1).length > 512) throw Error('a list of pictures goes over the end of 256');
  fs.writeFileSync(path.join(out, 'say-data.fth'), require('./game-texts').forth(table8) + ['DECIMAL', ...table8('HUD_INKS', hudAttributes), ...gearHud.forth(table8, hudInfo.icons), ''].join('\n'));
  const worshippers = process.env.OLMEC_WORSHIPPERS !== '0' ? new Set(['cavemanWorship', 'hawkmanWorship']) : new Set();
  fs.writeFileSync(path.join(out, 'start-data.fth'), ['\\ Made by compiler/game-bank.js', 'DECIMAL',
    ...table8('TUNNEL_INKS', TUNNEL_PALETTE.slice(1)),
    ...table8('REST_LOOKS', [...rest.subarray(0, things.length)]), ...table8('WAKES', things.map(t => [...CREATURES, ...require('./area-beasts').NAMES].some(n => things[THING[n]]?.object === t.object) ? 1 : itemPicture(t.id) || worshippers.has(t.name) || ['crown', 'ankh'].includes(t.name) ? 2 : 0)), ...table8('LEVEL_COLOURS', [...file('pal-still.bin')]), ''].join('\n'));
  fs.writeFileSync(path.join(out, 'cold-data.fth'), ['\\ Made by compiler/game-bank.js', 'DECIMAL HIDE',
    `${require('./game-areas').TABLES} CONSTANT KIND_FLAGS`,
    ...table8('C_NEXT', lists8.map(l => l.next)), ...table8('C_MIRROR', lists8.map(l => +l.mirror)), ...table8('C_LENGTH', mobs.map(l => l.length)), ...table8('C_START', starts(mobs).map(n => n & 255)), `${high + 1} CONSTANT C_HIGH`, ...table8('C_FRAMES', mobs.flat().map(p => p[0])), ...table8('C_STEPS', mobs.flat().map(p => p[1] / 2)), ''].join('\n'));
  fs.writeFileSync(path.join(out, 'pose-data.fth'), ['\\ Made by compiler/game-bank.js', 'DECIMAL', `${require('./game-areas').TABLES} CONSTANT KIND_FLAGS`,
    ...table8('ANIM_LENGTH', lists.map(l => l.length)), ...table8('ANIM_START', position), ...table8('ANIM_PAGE', pages),
    ...table8('ANIM_FRAMES', sequences[0]), ...table8('ANIM_EXTRA_FRAMES', sequences[1]), ...table8('ANIM_HEAD_FRAMES', heads),
    ...table8('ANIM_PRIMARY_HEADS', primaryHeads),
    ...Object.entries(VARIANTS).flatMap(([variant, poses]) => table8(variant + '_ANIMS', Object.entries(ANIMS).map(([pose, body]) =>
      animations.indexOf(poses[pose] ? nameOf(variant, poses[pose]) : body)))),
    ''].join('\n'));
  fs.writeFileSync(path.join(out, 'more-data.fth'), ['\\ Made by compiler/game-bank.js', 'DECIMAL', ...table8('LOOT_ICONS', LOOTS.flatMap(n => [0, 256, 512, 768, 1024].map(q => table[names[n] + q]))), ...table8('KILL_FRAMES', KILLERS.map(n => n && (!sprites[n].page || GUESTS.includes(n)) ? number(sprites[n].page, sprites[n].frames[0]) : 255)), ''].join('\n'));
  console.log(`${out}: ${data.length >> 10} KB of data, ${chr.length >> 10} KB of tiles, ${Object.keys(REST).length} kinds of things as background, ${hero0.frames[0]} and ${hero2.frames[0]} frames of sprites in ${hero0.frames.length} and ${hero2.frames.length} bytes`);
}
module.exports = { build, BIG, LOOTS, KILLERS, creaturePictures, withGuests, ropeFrame, ONLY_ICE, heroPage, heroAliases, alignHeroPage, HERO_DRAW_ORIGIN, windowTables, SPRITE_TILES, GUESTS, GUESTS2, BLINK_LOCAL, ANIMS, PAGES, itemPicture, restLooks, shopTiles, REST, PRG, CHR, SCREENS };
if (require.main === module) { if (process.argv[2] === '--code') addCode(...process.argv.slice(3)); else if (process.argv[2] === '--fixed') fixedWords(...process.argv.slice(3)); else build(...process.argv.slice(2)); }
