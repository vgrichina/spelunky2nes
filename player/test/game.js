#!/usr/bin/env node
'use strict';
// node player/test/game.js [levels = 36] [processes = 3] [load, or -] [number of the first level's seed = 0]
// node player/test/game.js expect: build/levels/game/expect.bin for game.lua, the same check in MesenCE
// The game in build/mines.nes is played, and each step is compared with the references, which get the pad that the ROM saw:
//   hero, push blocks, webs, spikes, exit and camera with reference/world.js (the copy that forth/game.sh takes: committed, or with --work as it lies there); the level with reference/gen.js;
//   the hero's picture with the original's rules, written here again; and every pixel of every frame with a picture drawn
//   here from the art files (build/levels/game/art, the state that the ROM was made of).
//   snakes, bats and spiders: every field, their order and the random numbers with the same world.js, their pictures with creature-states.json.
//   rocks, jars, skulls, arrows and treasure: every field, their order, what he holds, money, and the counters after the level.
//   bombs, also with paste, explosions, ropes, loot out of walls: every field, and the walls that are gone.
//   crates, chests, wares, weapons, dice: every field with the price, their pictures. RAM starts with random bytes.
// BOMBS=1: he throws a bomb every 14 steps and has always hearts enough. DBG=seed,level,from,to: prints bombs, explosions, what moves and the creatures, ROM and
//   reference, in these steps. A run repeats exactly with the same ROM and the same arguments (levels, processes, load, first), so a case is found again by its command.
// To reach spikes, blocks, webs, creatures, long falls and exits often, the test puts the hero there in both.
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), { fork } = require('child_process');
const createNes = require('../nes'), { initializeRam } = require('./ram-init'), { encodePng } = require('../../tools/png');
const { ACTOR, blinkOrder } = require('./blink-order');
const { colourPictures, insertColours } = require('./blink-colour');
const Says = require('./game-says'), { generate, SHOPS } = require('../../reference/gen'), { createWorld } = require('../../build/levels/game/src/reference/world');
// An arrow, a rock or a blast hurts him without a blink: objects/oPlayer1.gml 1783-1832 and 1885-1895. Only these call hurt so.
let byThing = false;
{ const H = require('../../build/levels/game/src/reference/hero'), { hurt } = H;
  H.hurt = (h, damage, vx, vy, stun) => { const r = hurt(h, damage, vx, vy, stun); if (r && (damage === 2 && vy === -4 && stun === 20 || damage === 10 && vy === -6 && stun === 100)) byThing = true; return r; }; }
const { restLooks, itemPicture, ANIMS, creaturePictures, LOOTS, KILLERS, GUESTS, SPRITE_TILES, windowTables, withGuests, heroPage, heroAliases } = require('../../compiler/game-bank'), { THING, things } = require('../../compiler/things'), { KIND, kindFlags, flags } = require('../../compiler/kinds');
const { COMPASS_ARROWS } = require('../../compiler/sprites-mines');
const { VARIANTS, WORN, wearName, nameOf, extraPoses, TUNNEL_PALETTE, TUNNEL_ICE_HEAD, DAMSEL_PALETTE } = require('../../compiler/hero-poses');
const { pack, compare: compareLevel } = require('./gen');
const WALL_TEST = process.argv[2] === 'wall-edges';
const root = path.join(__dirname, '../..'), dir = path.join(root, 'build/levels/game'), art = f => fs.readFileSync(path.join(dir, 'art', f));
const LEVELS = Number(process.argv[2] ?? 36), JOBS = Number(process.argv[3] ?? 3), LOAD = (process.argv[4] ?? '').replace('-', ''), FROM = Number(process.argv[5] ?? 0), COLS = 42, ROWS = 34, STEPS = 420, MANY = !!process.env.BOMBS;

const SMOKE = Number(process.env.SMOKE) || 0;   // tools/smoke.sh: so many seconds, then the result so far

// --- the picture as it should be ---
const names = JSON.parse(art('looks.json')), rest = restLooks(names), sprites = JSON.parse(art('sprites.json')), icons = JSON.parse(art('hud.json')).icons;
const table = art('looks.bin'), pal = art('pal.bin');
const chr = art('chr.bin'), hud = art('hud.bin'), signed = v => v << 24 >> 24, s16 = v => v << 16 >> 16, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cavePattern = names => Array.from({ length: 16 }, (_, i) => names[`bgCave_${i & 3}_${i >> 2}`]);
let behind = process.env.E30_CONTROL ? Buffer.alloc(256) : art('behind-0.bin'), backdrop = cavePattern(names);
const stillPal = art('pal-still.bin'), levelVariants = art('pal-levels.bin');
const { gear, ammo, tileRole, rolePalette } = require('../../compiler/hud-gear');
const { hudText } = require('../../compiler/mine-colours');
const bits = (tiles, at, x) => (tiles[at] >> (7 - x) & 1) | (tiles[at + 8] >> (7 - x) & 1) * 2;
const window = f => art('window/' + f), spriteTiles = Buffer.concat(SPRITE_TILES.map(p => window(`schr${p}.bin`)));
const frameSuffixes = pictures => Array.from({ length: Math.max(...Object.values(pictures).map(s => s.page)) + 1 }, (_, i) => i ? '-' + i : '');
const PAGES = frameSuffixes(sprites);
let paintedSprite = name => sprites[name];
const pages = PAGES.map(p => ({ frames: window(`frames${p}.bin`), ...windowTables(window, p) }));
const heroFrames = withGuests(window, sprites).at;
const [mineAliases] = heroAliases();
const extraFrames = heroPage(window, sprites, false, mineAliases).at;
const damselFrames = heroPage(window, sprites, true, mineAliases).at;
const heart = JSON.parse(window('hud-heart.json')), rope = JSON.parse(window('rope-double.json'));
const ropePicture = (dy, tile, attr, dx, mask) => ({ frames: Buffer.from([1, 3, 0, 1, dy, tile, attr, dx]), banks: [255], slots: [255], masks: [mask] });
pages.push(ropePicture(rope.dy, rope.tile, rope.attr, rope.dx, rope.mask));
let ropePageId = pages.length - 1;
const mineColours = colourPictures(window, pages);
let colourArt = mineColours;
const pieces = (page, n) => { const f = pages[page].frames, at = f.readUInt16LE(1 + 2 * n); return Array.from({ length: f[at] }, (_, i) => [...f.subarray(at + 1 + 4 * i, at + 5 + 4 * i)]); };
// Back-to-front dots: x, y, colour, piece top, piece left, original OAM piece index.
// With the wall's teal in the sprites the jetpack and the Jungle's bat have solid tiles: compiler/altar-tiles.js.
let solidArea = 0, solidTiles = null;
function useSolidTiles(area) {
  const { COPIES, solids } = require('../../compiler/altar-tiles');
  if (!COPIES[area]) area = 0;
  if (area === solidArea) return;
  solidArea = area; dots.clear();
  solidTiles = area ? solids(require('../../compiler/art-images').source(path.join(__dirname, '../../build/orig')), area) : null;
}
const dots = new Map(), dotsOf = (page, n, flip) => {
  const key = page + ' ' + n + flip;
  if (dots.has(key)) return dots.get(key);
  const out = [];
  const frame = pieces(page, n);
  for (let piece = frame.length - 1; piece >= 0; piece--) {
    const [dy, tile, a, dx] = frame[piece];
    const attr = flip ? a ^ 64 : a, left = flip ? -8 - signed(dx) : signed(dx);
    const chr = pages[page].pixels ?? spriteTiles, start = (pages[page].banks[n] === 255 ? (tile & 1) * 4 + (tile >> 6) : pages[page].banks[n]) * 1024 + (tile & 62) * 16;
    const solid = solidTiles?.get(Buffer.from(chr.subarray(start, start + 32)).toString('hex'))?.tile;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) {
      const v = attr & 128 ? 15 - y : y, p = bits(solid ?? chr, (solid ? 0 : start) + v + (v & 8), attr & 64 ? 7 - x : x);
      if (p) out.push(left + x, signed(dy) + y, 16 + (attr & 3) * 4 + p, signed(dy), left, piece);
    }
  }
  dots.set(key, out);
  return out;
};
// The LOOK plane at the start: the generator's, with what lies still in empty cells; the first thing of a cell shows.
function shownLook(g) {
  const look = g.look.slice(), taken = new Set();
  for (let i = 0; g.things[i]; i += 4) {
    const [type, col, row, extra] = g.things.subarray(i, i + 4), at = row * COLS + col;
    if (!rest[type] || g.kind[at] || taken.has(at) || itemPicture(type)) continue; // the last: see OVERLAY
    taken.add(at);
    look[at] = type === THING.dice ? names['sDice' + extra] : rest[type];
  }
  return look;
}
const ALTAR = [names.sSacAltarLeft, names.sSacAltarRight];
const caveLook = at => names[`bgCave_${at % COLS & 3}_${(at / COLS | 0) & 3}`];
const gearNames = [
  'springShoes', 'gloves', 'spikeShoes', 'capePickup', 'jetpack', 'paraPickup', 'mitt', 'paste',
  'compass', 'spectacles', 'kapala', 'udjatEye',
];
function carriedGear(s) {
  const bits = s.word('H_GEAR_LO'), relics = s.byte('HUD_RELICS');
  return { equipment: { ...Object.fromEntries(gearNames.map((name, bit) => [name, !!(bits & 1 << bit)])),
    ankh: !!(relics & 2), crown: !!(relics & 4) }, bloodLevel: s.byte('KAPALA_BLOOD') };
}
// START shows the page of forth/forth/pause.fth, and the bar stays as it was; only here the picture stands still and the bar says PAUSED
const frozen = w => w.paused && (w.hero.dead || w.exited || w.level === 16);
function gearTiles(w, seed) {
  if (frozen(w)) return Array.from(seed.toString(16).toUpperCase().padStart(8, '0'), c => c.charCodeAt(0));
  const g = w.equipment;
  return [g.udjatEye && gear.EYE, g.ankh && gear.ANKH, g.crown && gear.CROWN,
    g.kapala && gear.CUP0 + Math.min(4, Math.ceil(w.bloodLevel / 2)), g.spectacles && gear.GLASSES,
    g.gloves && gear.GLOVES, g.mitt && gear.MITT, g.springShoes && gear.SPRING, g.spikeShoes && gear.SPIKES,
    g.capePickup && gear.CAPE, g.jetpack && gear.JET, g.compass && gear.COMPASS, g.paraPickup && gear.CHUTE,
    w.held?.type === 'bow' && ammo[Math.min(10, w.arrows)]].filter(Boolean);
}
function gearLine(worn, rotate = 0) {
  return worn.length > 8 ? [...worn.slice(0, 7), worn[7 + rotate % (worn.length - 7)]] :
    [...worn, ...Array(8 - worn.length).fill(32)];
}
function gearInks(line, level) {
  return [-1, 1, 3, 5, 7].map(i => rolePalette(tileRole(line[i]) || tileRole(line[i + 1]), level <= 4, level >= 5 && level <= 8));
}
function baseHud(hp, counts, equipment, tiles, level) {
  return { hp, ...counts, says: [null, null, null, null, null], gear: tiles,
    sticky: Array(2).fill(!!equipment.paste), gearInks: gearInks(tiles, level) };
}
function drawHud(p, pal, out) { // gear, seed on pause, and speech in pieces
  const inkPalette = p.level <= 4 ? hudText : 2;
  const cells = [new Uint8Array(32).fill(32), new Uint8Array(32).fill(32)], colours = [new Uint8Array(16).fill(inkPalette), new Uint8Array(16).fill(inkPalette)];
  const text = (col, row, t) => [...t].forEach((c, i) => { cells[row - 1][col + i] = c.charCodeAt(0); });
  const mine = p.level <= 4;
  ['sHeart', mine ? 'sMineBombIcon' : 'sBombIcon', 'sRopeIcon', 'sDollarSign'].forEach((name, i) => {
    if (!mine || i) {
      const {tiles, palette} = icons[name];
      tiles.forEach((tile, k) => {
        cells[k >> 1][2 + 4 * i + (k & 1)] = i === 1 && p.sticky?.[k >> 1] ? icons.sStickyBombIcon.tiles[k] : tile;
        colours[k >> 1][1 + 2 * i] = palette;
      });
    }
    text(4 + 4 * i, 2, '' + [p.hp, p.bombs, p.ropes, p.money][i]);
  });
  if (p.mode) text(4 + 4 * p.mode, 1, '>');
  if (p.pending) text(16, 1, p.pending);
  if (p.gear) cells[0].set(p.gear, 23);
  if (p.gearInks) colours[0].set(p.gearInks, 11);
  if (p.paused !== null) text(23, 2, p.paused ? 'PAUSED ' : 'LEVEL ' + p.level);
  const [ink, ...halves] = p.says ?? [];
  if (ink) { colours[0].fill(2); colours[1].fill(1); }
  halves.forEach((t, i) => { if (t) text(1 + 15 * (i & 1), 1 + (i >> 1), t[i >> 1].slice(15 * (i & 1), 15 + 15 * (i & 1))); });
  out.fill(pal[0], 0, 6144);
  cells.forEach((line, row) => line.forEach((tile, col) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const b = bits(hud, tile * 16 + y, x); out[((row + 1) * 8 + y) * 256 + col * 8 + x] = pal[b && colours[row][col >> 1] * 4 + b]; } }));
  if (p.hudHeart) for (const { x, y, tile, attr } of heart) {
    const start = ((tile & 1) * 4 + (tile >> 6)) * 1024 + (tile & 62) * 16;
    for (let row = 0; row < 16; row++) for (let col = 0; col < 8; col++) {
      const dot = bits(spriteTiles, start + row + (row & 8), col);
      if (dot) out[(y + 1 + row) * 256 + x + col] = pal[16 + attr * 4 + dot];
    }
  }
  for (let y = 0; y < 24; y++) out.fill(pal[0], y * 256, y * 256 + 8);
}
function drawGround(p, out, colours, from, to) {
  const groundChr = p.groundChr ?? chr;
  for (let y = from; y < to; y++) for (let x = 8; x < 256;) {
    const wx = x + p.x, wy = y - 24 + p.y, n = Math.min(8 - (wx & 7), 256 - x), at = y * 256 + x;
    const q = (wy >> 3 & 1) * 2 + (wx >> 3 & 1);
    let l = p.look[(wy >> 4) * COLS + (wx >> 4)];
    if (behind[l] & (1 << q)) l = backdrop[((wy >> 4) & 3) * 4 + ((wx >> 4) & 3)];
    const e = table[1024 + l], t = (e & 63) * 4096 + table[q * 256 + l] * 16 + (wy & 7);
    if (p.lit && !p.lit(wx >> 3, wy >> 3)) out.fill(colours[0], at, at + n);       // in the dark
    else for (let i = 0; i < n; i++) { const b = bits(groundChr, t, (wx & 7) + i); out[at + i] = colours[b && (e >> 6) * 4 + b]; }
    const raster = p.raster;
    if (raster && wx >> 4 === raster.col && wy >> 4 === raster.row) {
      for (let i = 0; i < n; i++) {
        const dot = raster.ink[(wy & 15) * 16 + ((wx + i) & 15)];
        if (dot >= 0) out[at+i] = colours[dot];
      }
    }
    x += n;
  }
}
const hudFields = ['hp', 'bombs', 'ropes', 'money', 'mode', 'seed', 'paused', 'level', 'says', 'hudHeart', 'pending', 'gear', 'gearInks', 'sticky'];
function pictureRenderer(colours) {
  const out = new Uint16Array(61440).fill(colours[0]), ground = out.slice(6144, 231 * 256);
  let last, lastLook, crowded = false;
  return p => {
    if (!last || hudFields.some(key => p[key] !== last[key])) drawHud(p, colours, out);
    const moved = !last || last.x !== p.x || last.y !== p.y || last.groundChr !== p.groundChr || p.raster !== last.raster || !!p.lit || !!last.lit;
    let changed = moved;
    if (moved) drawGround(p, out, colours, 24, 231);
    // The look plane is a snapshot. Only redraw the visible rows of changed cells.
    const look = p.look === last?.look ? lastLook : Buffer.from(p.look.buffer, p.look.byteOffset, p.look.byteLength);
    if (moved || look !== lastLook) {
      const left = (p.x + 8) >> 4, right = ((p.x + 255) >> 4) + 1;
      for (let y = 24; y < 231;) {
        const wy = y - 24 + p.y, end = Math.min(231, y + 16 - (wy & 15));
        const at = (wy >> 4) * COLS;
        if (moved || look.compare(lastLook, at + left, at + right, at + left, at + right)) {
          if (!moved) drawGround(p, out, colours, y, end);
          ground.set(out.subarray(y * 256, end * 256), (y - 24) * 256);
          changed = true;
        }
        y = end;
      }
    }
    const sprites = p.sprites;
    // The heart reserves two of the 64 OAM entries, even below the HUD.
    if (changed || p.hudHeart !== last.hudHeart || sprites.length !== last.sprites.length || sprites.some((sprite, i) => {
      const old = last.sprites[i];
      return sprite.x !== old.x || sprite.y !== old.y || sprite.page !== old.page || sprite.frame !== old.frame || sprite.flip !== old.flip || sprite.oamPieces !== old.oamPieces;
    })) {
      out.set(ground, 6144);
      crowded = drawSprites(p, out, colours);
    }
    result.leftOut += p.leftOut;
    if (p.full) result.full++;
    if (crowded) result.crowded++;
    last = p; lastLook = look;
    return out;
  };
}
function spriteRows(p, sprite) {
  const { page, frame, flip, x, y } = sprite;
  return pieces(page, frame).flatMap(([dy, tile, , dx]) => {
    const top = y - p.y + 23 + signed(dy), left = x - p.x + (flip ? -8 - signed(dx) : signed(dx));
    return top >= 23 && top < 215 && left >= 0 && left < 256 ? [{ top, tile }] : [];
  });
}
const spriteLines = (p, sprite) => spriteRows(p, sprite).map(row => row.top);
function checkOptionalLines(p, sprites) {
  if (!sprites.some(sprite => sprite.layer)) return sprites;
  const whole = p.hudHeart ? [7, 7] : [], offers = [];
  for (const sprite of sprites) {
    const tops = spriteLines(p, sprite).slice(0, sprite.oamPieces);
    if (sprite.layer) offers.push({ sprite, tops, priority: ACTOR });
    else whole.push(...tops);
  }
  const admitted = blinkOrder(whole, offers, p.turn);
  return sprites.filter(sprite => !sprite.layer || offers.some(offer => offer.sprite === sprite && admitted.has(offer)));
}
// The tiles of the sprites are in eight windows of 1 KB: 0 is the hero's, 1-6 have what is seen often, 7 what is rare. If more than one rare picture is
// there, it borrows window 6, then 5, if nothing yet needs what is in it; else the picture is left out. See build/art/A9-ABI.md
function windowed(p, offered) {
  const windows = [null, , , , , null, null, null], used = new Set(), occupied = new Set();
  let sprites = [], count = p.hudHeart ? 2 : 0, leftOut = 0;
  const offer = sprite => {
    const { page, frame } = sprite;
    if (sprite.layer === 'accent' && count >= 56) return;
    const rows = spriteRows(p, sprite), visible = rows.length;
    let streamedSlot;
    if (!visible) return;
    const bank = pages[page].banks[frame], mask = pages[page].masks[frame];
    if (bank === 255) {
      if ([5, 6].some(w => mask >> w & 1 && windows[w] !== null)) { leftOut++; return; }
      for (const w of [5, 6]) if (mask >> w & 1) used.add(w);
    } else {
      const slot = (pages[page].slots[frame] ? [7, 6, 5] : [0]).find(w => windows[w] === bank || windows[w] === null && !used.has(w));
      if (slot === undefined) { leftOut++; return; }
      windows[slot] = bank;
      streamedSlot = slot;
    }
    // Hiding an accent later keeps its occupied OAM entries. A frame
    // cut short here cannot gain pieces when that accent is hidden.
    sprites.push({ ...sprite, oamPieces: Math.min(visible, 64 - count) });
    if (colourArt.byFrame.size) for (const { tile } of rows.slice(0, 64 - count)) {
      occupied.add(streamedSlot ?? ((tile & 1) * 4 + (tile >> 6)));
    }
    count += visible;
  };
  const late = offered.findIndex(sprite => sprite.layer === 'lateParticle');
  const ordinary = late < 0 ? offered.length : late;
  // PUT_PIECE stops the traversal on the 64th accepted piece, even mid-frame.
  for (let i = 0; i < ordinary && count < 64; i++) offer(offered[i]);
  const colours = insertColours(p, sprites, count, occupied, colourArt.byFrame, spriteRows);
  count = colours.count;
  if (colours.colourSlot !== undefined) windows[colours.colourSlot] = -1;
  sprites = checkOptionalLines(p, sprites);
  // The late particle draw reuses whichever windows and OAM slots are left.
  if (late >= 0) for (let i = late; i < offered.length && count < 64; i++) offer(offered[i]);
  return { sprites, leftOut, full: count >= 64 };
}
function drawSprites(p, out, colours) {
  // a line shows the first eight pieces that are on it, wherever they are from left to right
  const lines = new Uint8Array(256), hidden = new Set();
  p.sprites.forEach(({ page, frame, flip, x, y, oamPieces }, n) => {
    let remaining = oamPieces;
    pieces(page, frame).forEach(([dy, , , dx], piece) => {
      const top = y - p.y + 23 + signed(dy), left = x - p.x + (flip ? -8 - signed(dx) : signed(dx));
      if (top < 23 || top >= 215 || left < 0 || left >= 256) return;
      const accepted = remaining-- > 0;
      for (let k = 0; k < 16; k++) if (!accepted || ++lines[top + 1 + k] > 8) hidden.add(`${n} ${piece} ${k}`);
    });
  });
  for (let n = p.sprites.length - 1; n >= 0; n--) {
    const { page, frame, flip, x, y, spriteInks } = p.sprites[n], d = dotsOf(page, frame, flip), sx = x - p.x, sy = y - p.y + 23;
    for (let i = 0; i < d.length; i += 6) {
      const top = sy + d[i + 3], left = sx + d[i + 4], px = sx + d[i];
      if (hidden.size && hidden.has(`${n} ${d[i + 5]} ${d[i + 1] - d[i + 3]}`)) continue;
      if (top >= 23 && top < 215 && left >= 0 && left < 256 && px >= 8 && px < 256) out[(sy + d[i + 1] + 1) * 256 + px] = spriteInks?.[d[i + 2] & 3] ?? colours[d[i + 2]];
    }
  }
  return hidden.size !== 0;
}
// The room after a level: player/test/between.js knows it
const between = () => require('./between'), { LOOT: LOOTED_ALL, KILLS: KILLED_ALL } = require('../../reference/front'), KILLED_AT = require('../../forth/tools/between-pack').KILLED, XKINDS = require('../../forth/tools/between-pack').extra;
function drawScore(money, out) { // in the middle of line 15
  const t = '$' + money;
  for (let y = 120; y < 136; y++) out.fill(stillPal[0], y * 256 + 72, y * 256 + 192);   // the art has a 0 there
  [...t].forEach((c, i) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const b = bits(hud, c.charCodeAt(0) * 16 + y, x); out[(120 + y) * 256 + (16 - (t.length >> 1) + i) * 8 + x] = stillPal[b && 8 + b]; } });
}
function drawScreen(name, out) {
  const tiles = art(name + '.chr'), nam = art(name + '.nam'), ex = art(name + '.exram');
  for (let y = 0; y < 240; y++) for (let x = 0; x < 256; x++) {
    const at = (y >> 3) * 32 + (x >> 3), p = bits(tiles, (ex[at] & 63) * 4096 + nam[at] * 16 + (y & 7), x & 7);
    out[y * 256 + x] = p ? stillPal[(ex[at] >> 6) * 4 + p] : stillPal[0];
  }
}

// --- the game as it should be: a level, step by step ---
// Which picture of the hero: scripts/characterSprite.gml, and image_speed from the end of characterStepEvent.gml in 1/256
function animator(state) {
  let name = 'STAND', at = 0, speed = 0, last = [], fast = false;
  return (w, pad, leaving) => {
    const h = w.hero, vx = Math.abs(h.vx), vy = Math.abs(h.vy), solid = w.map.point(h.x - 2, h.y + 9);
    if (leaving) { name = 'EXIT'; speed = 128; if (leaving === 1) at = 0; }
    else if (h.dead || h.stunned) {
      speed = 102;
      name = !h.vx ? h.dead ? 'DEAD' : 'STUN' : h.bounced ? h.vy < 0 ? 'BOUNCE' : 'DROP' : h.vx < 0 ? 'DIELEFT' : 'DIERIGHT';
    } else {
      const run = (vx >> 4) + (vx >> 5) + (vx >> 8) + 26, c = Math.max(vx, vy);
      switch (h.state) {
        case 10: name = solid ? 'STAND' : 'WHOA'; if (!solid) speed = 154; break;
        case 11: name = pad & 8 ? 'LOOKRUN' : 'RUN'; if (vx < 1024) speed = run; break;
        case 12: name = !vx ? 'DUCK' : vx < 768 ? 'CRAWL' : 'RUN'; if (!fast || !(pad & 3)) speed = 205; else { speed ||= 256; result.runs += vx < 1024; } break; // in a run with Down it keeps the speed it had; after the whip that is 1
        case 13: name = vx ? 'LOOKRUN' : 'LOOK'; if (vx < 1024) speed = run; break;
        case 14: name = w.map.ropes.some(r => !r.dead && !r.object?.dead && h.x >= r.x && h.x < r.x + r.w && h.y >= r.y && h.y < r.y + r.h) ? pad & 4 ? 'ROPEDOWN' : 'CLIMBROPE' : 'CLIMB'; result.scenes[name] = (result.scenes[name] ?? 0) + 1; speed = c < 512 ? (c >> 2) + (c >> 3) + (c >> 5) : 255; break;
        case 15: name = 'JUMP'; break;
        case 16: if (last[0] === 16 && last[1] === 16) name = 'FALL'; break;
        case 23: name = 'HANG'; break;
        case 24: name = 'FLIP'; break;
      }
      last = [h.state, last[0]];
      if (h.pushTimer > 20 && h.state !== 14 && h.state !== 24) name = 'PUSH';
      const whip = h.whipTimer;                      // his arm is out in the last step too, though he is free again
      if (whip) { name = 'ATTACK'; at = Math.max(0, 11 - whip) << 8; speed = 0; } else {
      if (vx >= 1024) speed = 256;
      if (name === 'FLIP') { at = Math.max(0, 11 - h.duckFrames) * 205 & 0xFF00; speed = 0; } }
    }
    const variant = state.isDamsel ? 'DAMSEL' : state.isTunnelMan ? 'TUNNEL' : '';
    const body = VARIANTS[variant]?.[name], sprite = body ? nameOf(variant, body) : ANIMS[name], art = sprites[sprite];
    const list = art.frames;
    at %= list.length * 256;
    const phase = at >> 8, frame = list[phase];
    const head = paintedSprite(sprite + 'Head'), picture = paintedSprite(sprite);
    if (name === 'FLIP') at &= 0xFF00;
    at += speed; fast = vx >= 512;
    const extra = +extraPoses.includes(sprite);
    return { name, page: picture.page, frame: picture.frames[phase], extra, head: head && { page: head.page, frame: head.frames[phase] },
      packed: extra ? (variant === 'DAMSEL' ? damselFrames : extraFrames)[art.page + ':' + frame] : art.page ? heroFrames[art.page + ':' + frame] : frame };
  };
}
// The creatures that the ROM has, and the picture lists by the numbers of forth/forth/game-mobs.fth
const ALIVE = { [THING.snake]: 'snake', [THING.bat]: 'bat', [THING.spiderHang]: 'spiderHang', 0xE0: 'spider', [THING.caveman]: 'caveman', [THING.fakeBones]: 'fakeBones', 0xE2: 'skeleton', 0xE4: 'sight', [THING.shopkeeper]: 'shopkeeper', [THING.damsel]: 'damsel', 0xE5: 'webBall', 0xE6: 'bullet', [THING.giantSpiderHang]: 'giantSpiderHang', 0xE1: 'giantSpider', 0xE3: 'ghost' }, lists = creaturePictures(JSON.parse(art('creature-states.json')), sprites);
const MOBILE = new Set(['sight', 'webBall', 'bullet']);                     // no creatures in the reference, but in the creatures' slots
const isMob = o => o.category === 'creature' || MOBILE.has(o.type);
const isAwake = o => o.active || !o.age && (o.type === 'bullet' || o.type === 'webBall');   // these are made awake
const thrown = (o, n) => o.bounced ? o.vy < 0 ? n : n + 1 : o.vx < 0 ? n + 2 : n + 3, fallen = (o, n, lies) => o.vy ? o.vy < 0 ? n : n + 1 : o.vx ? o.vx < 0 ? n + 2 : n + 3 : lies;
const people = { // which list, by objects/oShopkeeper.gml and oDamsel.gml
  shopkeeper: (o, was) => o.held ? o.hp > 0 ? 35 : 36 : o.status === 99 ? fallen(o, 39, 43) : o.status === 98 ? o.vy ? thrown(o, 39) : [31, 37, 44].includes(was) ? 37 : 38
    : o.status === 3 ? was === 33 || was === 34 ? was : was === 31 || was === 44 ? 34 : 33 : o.status === 2 ? o.vx ? 31 : 44 : o.vx ? 30 : 32,
  damsel: (o, was) => o.status === 4 ? 56 : o.held ? 45 : o.status === 99 ? fallen(o, 50, 59) : o.status === 2 ? o.vx ? thrown(o, 50) : was === 47 || was === 48 ? 48 : 49
    : o.status === 1 ? 47 : o.status === 3 ? o.facing > 0 ? 55 : 54 : o.status === 6 ? o.facing > 0 ? 58 : 57 : 46,
  bullet: () => 62, webBall: () => 63, giantSpiderHang: () => 64,                 // objects/oGiantSpider.gml, oGhost.gml
  giantSpider: (o, was) => o.status === 5 ? 69 : o.status === 3 ? 68 : o.status === 1 ? !o.vy || o.vy < 0 && !(o.vy & 255) ? 66 : 67 : [0, 64, 65].includes(was) ? 65 : 66,
  ghost: (o, was) => !o.status ? 74 : was === 72 || was === 73 ? was : was === 70 ? o.facing > 0 ? 73 : 70 : o.facing > 0 ? 71 : 72,
};
// small pictures that nothing touches, four at most at a time, the last free place is taken first: poofs for 15 steps, hearts for 30, a cry for help for 40
let rare = null;
const POOF = [0, 0, 0, 1, 1, 2, 2, 2, 3, 3, 4, 4, 4, 5, 5, 5], LASTS = { poof: 15, heart: 30, yell: 40, gear: 40, bombs: 40, ropes: 40 };
const PICKUP_PICTURES = { gear: 'sItemGet', bombs: 'sBombsGet', ropes: 'sRopeGet' };
const effect = (kind, x, y, way = 0) => { const i = [3, 2, 1, 0].find(i => !rare.effects[i]); if (i !== undefined) rare.effects[i] = { kind, x, y, way, age: 0 }; result.scenes['a ' + kind] = (result.scenes['a ' + kind] ?? 0) + 1; };
// rubble, in the four places behind them: out of a cell that breaks one big piece and two small ones, compiler/rubble.js. Each falls until it is in a wall.
const { PICTURES: RUBBLE, rubbleOf, DX, DY, FALLS } = require('../../compiler/rubble'), debris = rubbleOf.kinds(KIND);
const { SPRITE: PARTICLES, FX, ICE_FX, life: particleLife, bloodUp, SCENE_FX, sceneLife, sceneSpread } = require('../../compiler/particles');
const bloodDrop = e => e && (e.kind === FX.bloodLeft || e.kind === FX.bloodRight);
const lastParticle = e => e?.kind >= SCENE_FX.leaf || (e?.kind === FX.smoke && e.drops > 1);
const { flameRise } = require('../../compiler/jungle-pictures');
const extendedEffect = i => i < 4 ? ICE_FX[i] : ['sFrogFlameTrail', 'sFlameTrail', 'sBurn'][i - 4];
const iceAt = e => e.kind === FX.ice ? e.drops - 1 : 0;
const lifeOf = e => e.kind === FX.smoke && e.drops > 1
  ? (e.drops === 2 ? 20 : 9) : (e.kind >= SCENE_FX.leaf ? sceneLife[e.kind - SCENE_FX.leaf] : particleLife[e.kind - FX.dustLeft + iceAt(e)]);
function particlePose({kind, x, y, age, drops}) {
  const side = kind & 1 ? 1 : -1, phase = age >> 2;
  if (kind === SCENE_FX.leaf) return ['sLeaf', Math.floor(age / 5), x + (x & 1 ? -phase : phase), y + (age >> 1)];
  if (kind === SCENE_FX.drip) return ['sDrip', 0, x, y + Math.floor(3 * age * (age - 1) / 10)];
  if (kind === SCENE_FX.burn) return ['sBurn', Math.floor(age * 2 / 5), x, y];
  if (kind === SCENE_FX.flame) return ['sFlame', 0, x, y - Math.max(0, Math.round(2 * age - 3 * age * (age - 1) / 10))];
  if (kind < FX.dustLeft) return [RUBBLE[kind - 6], 0, x, y];
  if (kind < FX.bloodLeft) return ['sPoof', POOF[age], x + side * (4 + POOF[age]), y];
  if (kind < FX.leaf) return [PARTICLES, age >> 3, x + side * (age >> 1), y - bloodUp[age >> 1]];
  if (kind < FX.splash) return [PARTICLES, 2 + (phase & 1), x + side * phase, y + (age >> 1)];
  if (kind === FX.spark) return ['sFlareSpark', 0, x, y - phase];
  if (kind === FX.exhaust) return age < 3 ? ['sFlareSpark', 0, x, y + age * 2] : ['sPoof', age >> 1, x, y + age * 2];
  if (kind === FX.bloodSpark) return [PARTICLES, 1, x, y - (age >> 1)];
  if (kind === FX.bubble) return ['sBubble', [1, 2, 7][phase], x, y - age];
  if (kind === FX.drip) return ['sDrip', 0, x, y + age * 2];
  if (kind === FX.boneLeft || kind === FX.boneRight) return ['sBone', [0, 2, 4, 2][(age >> 1) & 3], x + side * (age >> 1), y - bloodUp[age >> 1]];
  if (kind === FX.smoke && drops === 2) return ['sSmokePuff', Math.floor(age * 2 / 5), x, y - Math.floor(age / 10)];
  if (kind === FX.smoke && drops >= 6) return ['sBone', Math.floor(age * 3 / 10), x + (drops === 6 ? -age : age),
    y - Math.max(0, Math.round(2 * age - 3 * age * (age - 1) / 10))];
  if (kind === FX.smoke && drops > 2) return ['sRubbleTanSmall', 0, x + [-2, 2, 0][drops - 3] * age, y + Math.floor(3 * age * (age - 1) / 10)];
  if (kind === FX.ice && drops === 5) return ['sFrogFlameTrail', phase, x + phase, y - flameRise[phase]];
  if (kind === FX.ice && drops > 5) return [extendedEffect(drops - 1), Math.floor(age * (drops === 6 ? 2 : 4) / 5), x, y - (drops === 7 ? age : 0)];
  if (kind === FX.ice) return [ICE_FX[drops - 1], Math.floor(age * (drops === 3 ? 0.8 : 0.4) + 1e-9), x + (drops === 4 ? 2 * age : 0), y];
  if (kind >= FX.smoke) return ['sPoof', POOF[age], x + (kind === FX.smoke ? 0 : side * age), y];
  return [PARTICLES, 4 + phase, x, y];
}
const rubble = (c, r, kind) => {
  let piece = debris[kind] === 255 ? rubbleOf.wall[rare.area] : debris[kind];
  for (let i = 7, n = 3; piece && n && i > 3; i--) if (!rare.effects[i] || rare.effects[i].kind >= SCENE_FX.leaf) { rare.effects[i] = { kind: piece, x: c * 16 + DX[i - 4], y: r * 16 + DY[i - 4], age: 0 }; piece |= 1; n--; result.scenes['a piece of rubble'] = (result.scenes['a piece of rubble'] ?? 0) + 1; }
};
// Rubble moves in its step event, and an explosion breaks walls in a collision event, oExplosion.gml 4_126: what breaks in this step still stops it
const wasWall = (c, r) => (rare.broke ?? []).some(([bc, br, kind]) => bc === c && br === r && kindFlags[kind] & 1) ? 1 : 0;
const falls = (w, e) => { const was = e.y, age = e.age++; e.y += FALLS[age]; return age < FALLS.length - 1 && !((!age || was >> 4 !== e.y >> 4) && (e.x >> 4 >= w.cols || e.y >> 4 >= w.rows || (w.map.flags(e.x >> 4, e.y >> 4) | wasWall(e.x >> 4, e.y >> 4)) & 1)); };
function pictures(o, first) { // which list, how long each: as creature-states.json says, a picture for each step
  if (o.type === 'sight') return null;
  const still = first || !o.vx, a = o.anim ??= { list: 0, at: 0, wait: 0 }, right = o.facing > 0 && !first, was = a.list;
  const list = people[o.type] ? people[o.type](o, was) : o.type === 'caveman' && o.held ? o.hp > 0 ? 60 : 61 : o.type === 'snake' ? still ? 1 : 2 : o.type === 'bat' ? !o.status ? 3 : right ? 5 : 4 : o.type === 'spiderHang' ? 6 : o.type === 'spider' ? was === 8 ? 8 : 7
    : o.type === 'fakeBones' ? !o.status ? 18 : right ? 20 : 19 : o.type === 'skeleton' ? o.status ? 24 : !was ? right ? 22 : 21 : was === 21 || was === 22 ? was : 23
      : o.status < 2 || first ? still ? 9 : 10 : o.status === 2 ? 11
        : o.status === 98 ? !o.vx && o.hp > 0 ? was === 11 || was === 13 ? 13 : 12 : o.bounced ? o.vy < 0 ? 14 : 15 : o.vx ? 16 : 17
          : o.vy ? o.vy < 0 ? 25 : 26 : o.vx ? o.vx < 0 ? 27 : 28 : 29;
  if (list !== was) Object.assign(a, { list, at: 0, wait: lists[list - 1].frames[0][1] / 2 });
  else if (!--a.wait) {
    if (++a.at === lists[a.list - 1].frames.length) if (lists[a.list - 1].next) { a.at = 0; a.list = lists[a.list - 1].next; } else a.at--;
    a.wait = lists[a.list - 1].frames[a.at][1] / 2;
    if (a.at === 7 && (a.list === 57 || a.list === 58)) effect('heart', o.x + (a.list === 57 ? -8 : 8), o.y - 8);
    if (a.at === 4 && (a.list === 54 || a.list === 55)) effect('yell', o.x, o.y - 16);
  }
  result.pictured[a.list] = (result.pictured[a.list] ?? 0) + 1;
  const { page, frames, mirror } = lists[a.list - 1], flip = mirror && right;  // mirrored about the middle of its 16 pixels: x + 16 for the point that is mirrored
  return { page, frame: frames[a.at][0], flip, x: o.x + (flip && o.type !== 'damsel' ? o.type.startsWith('giant') ? 32 : 16 : 0), y: o.y };   // the damsel's place is her middle
}
// Things that the items' code moves
const RUNTIME = { 0xE7: 'goldChunk', 0xE8: 'bomb', 0xE9: 'explosion', 0xEA: 'ropeThrow', 0xEB: 'ropeEnd', 0xEC: 'ropeTop', 0xED: 'rope', 0xEE: 'arrow', 0xEF: 'emerald', 0xF0: 'sapphire', 0xF1: 'ruby', 0xF2: 'diamond', 0xF3: 'mattockHead', 0xF4: 'kapala', 0xF5: 'flare', 0xF6: 'udjatEye', 0xF7: 'ball', 0xF8: 'looseRope', 0xF9: 'fireFrogBomb', 0xFA: 'lampItem', 0xFB: 'lampRedItem', 0xFC: 'fishBone', 0xFD: 'sceptre', 0xFE: 'crown', 0xFF: 'ankh' }, typeId = n => +(Object.keys(RUNTIME).find(k => RUNTIME[k] === n) ?? THING[n]);
const typeName = id => RUNTIME[id] ?? things[id]?.object?.slice(1).replace(/^./, c => c.toLowerCase()) ?? "type " + id;
const GLOWS = ['flare', 'flareCrate', 'lampItem', 'explosion', 'ghost'];                // what gives light
const LAMP_ITEMS = ['lampItem', 'lampRedItem'];
const LOOTED = ['goldChunk', 'emerald', 'sapphire', 'ruby', 'goldNugget', 'goldBar', 'goldBars', 'emeraldBig', 'sapphireBig', 'rubyBig', 'diamond'];
const HEADS = ['kaliHead', 'giantTikiHead', 'lamp', 'lampRed'];              // part of the cave, but the spiders, the boulder and the lamps that fall come out of them
function game(g, seed, level, progress = {}) {
  const list = [], from = [];
  for (let i = 0; g.things[i]; i += 4) if (ALIVE[g.things[i]] || itemPicture(g.things[i]) || [...HEADS, 'crown', 'ankh', 'crystalSkull'].includes(things[g.things[i]]?.name)) { list.push(...g.things.subarray(i, i + 4)); from.push(i / 4); }
  const w = createWorld(level, seed, { map: { ...g, things: Uint8Array.from([...list, 0]) }, progress, pad: 0x20, managedBlood: true }), mobs = () => w.objects.filter(isMob); w.blood = (o, n, lands) => { if (n === 1 && !lands && o.hp < -12) return; w.bled = (w.bled ?? 0) + n; (w.bleeds ??= []).push(o.type + ' ' + n); };
  w.poof = (x, y, way) => effect('poof', x, y, way);
  w.itemsGet = (kind, x, y) => effect(kind, x, y);
  const items = () => w.objects.filter(o => !isMob(o) && o.type !== 'pushBlock' && o.type !== 'arrowTrap' && o.type !== 'rope' && o.type !== 'boulder' && !HEADS.includes(o.type) && !o.end);   // a rope is one thing in the console: its end while it comes down, then its top
  w.objects.filter(o => o.type !== 'pushBlock' && o.type !== 'arrowTrap').slice(0, from.length).forEach((o, i) => { o.source = from[i]; });
  const gone = () => { s.shot = w.objects.filter(o => o.type === 'arrow').map(o => `${o.x},${o.y}`).join(' ') || 'none'; for (let i = w.objects.length; i--;) if (w.objects[i].type === 'arrow' || w.objects[i].type === 'skull') { result[w.objects[i].type + 's']++; w.objects.splice(i, 1); } };   // the ROM has no code yet that moves these
  const look = shownLook(g), blocks = w.map.blocks.map(b => ({ b, x: b.x, y: b.y, cell: b.y / 16 * COLS + b.x / 16 }));
  for (const t of blocks) t.under = caveLook(t.cell);
  const redden = require('./bloody-spikes').watch(w, cell => { if (look[cell] === names.sSpikes) { look[cell] = names.sSpikesBlood; result.scenes['bloody spikes'] = (result.scenes['bloody spikes'] ?? 0) + 1; } });
  // Initial WAKE-OBJECTS includes the top and left boundary. Active steps use the creature clock.
  const inView = o => o.x >= w.viewX - 20 && o.x < w.viewX + 324 && o.y >= w.viewY - 20 && o.y < w.viewY + 244;
  const inReach = o => o.x >= w.viewX - 16 && o.x < w.viewX + 336 && o.y >= w.viewY - 16 && o.y < w.viewY + 256;   // where things wake, forth/forth/objects.fth VIEW_TEST
  let painted, turns = 0;
  const show = first => {
    const awake = mobs().filter(o => first ? inView(o) : isAwake(o) || o.type === 'giantSpiderHang');
    const lying = lain = s.lying(), room = s.itemWakeHasRoom?.(first) ?? true;
    // After a jump in the test, the camera may still be catching up to the wake window.
    const thing = items().filter(o => !o.held && !o.buried && !lying.has(o) &&
      (o.source === undefined || o.source === 255 || o.turn !== undefined || room && (first || inReach(o))));
    for (const o of awake) o.picture = pictures(o, first);
    for (const o of thing) { if (o.type === 'arrow' && o.vx) o.right = o.vx > 0; o.picture = true; }
    const rope = o => o.type === 'ropeEnd' || o.type === 'ropeTop', far = o => o.type === 'explosion' ? 24 : 8;
    awake.push(...thing.filter(o => o.x >= s.x - far(o) && o.x < s.x + 256 + far(o) && (rope(o) || o.y >= s.y - far(o) && o.y < s.y + (o.type === 'explosion' ? 280 : 256))));  // what the picture can show
    const ascending = !!(w.hero.time & 1);
    // Waiting objects still offer pictures, after the objects with a slot.
    const at = new Map(awake.map(o => {
      const slot = s.slot(o);
      return [o, slot === undefined ? 64 : ascending ? slot : 63 - slot];
    }));
    picks = awake.sort((a, b) => at.get(a) - at.get(b)).filter(o => o.picture).slice(0, 48);
  };
  // things with several pictures: each counts its own steps. Flare crate image_speed 0.2, teleporter and rolling dice 1
  let picks = [], hand = null, lain = new Set();
  const paint = (advance = true) => {
    const turn = o => {
      if (w.paused) return;
      if (o.type === 'flareCrate') o.shows = ((o.shows ?? 0) + 1) % 15; else if (o.type === 'teleporter') o.shows = ((o.shows ?? 0) + 1) % 16; else if (o.type === 'flare') o.shows = ((o.shows ?? 0) + 1) % 20; else if (LAMP_ITEMS.includes(o.type)) o.shows = ((o.shows ?? 0) + 1) % 3;
      else if (o.type === 'dice') { if (Math.abs(o.vx) > 512 || Math.abs(o.vy) > 512) o.shows = (o.shows ?? 0) % 6 + 1; else if (!o.vy) o.shows = 0; }
    };
    const one = (name, i, x, y) => { const picture = paintedSprite(name); return { page: picture.page, frame: picture.frames[i], flip: false, x, y }; };
    const head = n => w.objects.find(o => o.type === n);
    // Every item near him goes on to its next pose, also in the dark or without room among the sprites, as in the original.
    const h = w.hero, held = w.held;
    if (advance) {
      if (held && !isMob(held)) { held.left = h.facing < 0; turn(held); }
      for (const o of picks) if (!isMob(o)) turn(o);
    }
    s.lit = s.light?.();
    const lit = o => !s.lit || GLOWS.includes(o.type) || o.type === 'scarab' || ['rope', 'ropeTop', 'ropeEnd', 'ropeThrow'].includes(o.type) || at(o), at = o => { const d = !isMob(o) ? 0 : o.type === 'ghost' ? 16 : 8; return s.lit(o.x + d >> 3, o.y + d >> 3); };
    const rope = o => o.type === 'ropeEnd' || o.type === 'ropeTop';
    const seen = picks.filter(o => o !== s.restHidden && (o.held || lit(o)));   // remove an installed background actor before allocating windows and OAM
    // Both directions use the same cut for a pair of steps. Held creatures
    // count in the slot list and are offered by inHand() before either pass.
    let start = 0;
    if (seen.length >= 14 && seen.length <= 16) {
      const cut = ((w.hero.time >> 1) * 3 & 63) * seen.length >> 6;
      start = cut && !(w.hero.time & 1) ? seen.length - cut : cut;
    }
    const order = [...seen.slice(start), ...seen.slice(0, start)];
    const paintOrder = [...seen.filter(o => o.type === 'explosion'),
      ...order.filter(o => !o.held && o.type !== 'explosion' && !rope(o)), ...seen.filter(rope)];
    const wear = (label, phase = 0, flip = false) => {
      const [name, dx, dy] = WORN[label];
      return { ...one(wearName(name), phase, h.x + (flip ? -dx : dx), h.y + dy), flip, layer: label.endsWith('_BACK') ? 'front' : 'side' };
    };
    // Offer frames in draw order.
    function* offered() {
      if (w.equipment.compass) {
        const y0 = s.y + (s.shift?.() ?? 0) - 23;
        const exit = w.mainExit ?? w.exit;
        const dx = (level === 16 ? 640 : exit.x - 8) - s.x;
        const dy = (level === 16 ? 544 : exit.y - 8) - y0;
        const side = dx < 0 || dx > 240, below = dy >= 240;
        if (side || below) {
          const right = dx > 240;
          const name = below ? side ? 'DOWN_LEFT' : 'DOWN' : 'LEFT';
          const x = side ? right ? 256 : 8 : Math.max(4, dx);
          const y = below ? side ? 206 : 204 : clamp(dy, 19, 210);
          yield { ...one(COMPASS_ARROWS[name], 0, s.x + x, y0 + y), flip: right };
        }
      }
      yield* inHand(advance);
      const visible = !h.ghostHidden && !h.hidden && !(s.blink & 1);
      const offers = s.layerBudget?.() ?? 0, right = h.facing > 0, side = right ? 'Right' : 'Left';
      if (visible) {
        const layers = offers & 1;
        if (layers && w.bowArmed && held?.type === 'bow') {
          const bomb = !!w.bombArrowFuse;
          yield one((bomb ? 'sBombArrow' : 'sArrow') + side, bomb ? h.time & 1 : 0, h.x + h.facing * 4, h.y + (bomb ? 2 : 1));
        }
        if (offers & 2) yield wear('CAPE_BACK');
        if (offers & 4) yield wear('JET_BACK');
        if (frame.head) yield { ...frame.head, layer: 'accent', flip: right, x: h.x, y: h.y };
        yield { page: frame.page, frame: frame.frame, flip: right, x: h.x, y: h.y };
        if (layers && h.parachuteOpen) yield { ...one('sParachute', 0, h.x - 8, h.y - 16), layer: 'parachute' };
      }
      for (const t of blocks) if (t.sprite) yield one('sBlock', 0, t.x, t.y);
      const rock = head('boulder');
      if (rock && (!s.lit || s.lit(rock.x >> 3, rock.y >> 3))) yield one('sBoulderRotateR', rock.vx < 0 ? 3 - (rare.roll >> 8) : rare.roll >> 8, rock.x, rock.y);
      for (const o of paintOrder) {
        if (isMob(o)) yield o.picture;
        else {
          const image = itemSprite(o, !!o.right);
          if (Array.isArray(image)) yield* image;
          else yield image;
        }
      }
      if (held?.cost > 0) yield one('sSmallCollect', rare.dollar, held.x, held.y - 12);
      // Over goods at rest, which are background, and over the others; the one nearest to him changes places with the first
      const signs = [...[...lain].filter(o => o.cost > 0 && lit(o)), ...seen.filter(o => !o.held && o.cost > 0)], size = v => v < 0 ? ~v : v;
      const away = o => { const x = size(o.x - h.x), y = size(o.y - h.y); return x > 255 || y > 255 ? 255 : Math.min(255, x + y); };
      let best = 0; signs.forEach((o, i) => { if (away(o) < (i ? away(signs[best]) : 255)) best = i; });
      if (signs.length) [signs[0], signs[best]] = [signs[best], signs[0]];
      if (h.time & 1) signs.push(...signs.splice(1).reverse());                    // the others from the first or from the last, in turn
      for (const o of signs) yield one('sSmallCollect', rare.dollar, o.x, o.y - 12);
      for (const [n, name] of [['kaliHead', 'sKaliHead' + (1 + (seed & 255) % 3)], ['giantTikiHead', 'sGiantTikiHead']]) {
        const o = head(n);
        if (o && (!s.lit || s.lit((o.x >> 4) * 2 + 1, (o.y >> 4) * 2 + 1))) yield one(o.timer === 0 ? 'sGTHHole' : name, 0, o.x, o.y);
      }
      const back = !h.whipping && (h.state === 14 || frame.name === 'EXIT');
      if (visible && offers & 8 && !back) {
        if (w.equipment.jetpack) yield wear('JET_SIDE', 0, right);
        if (w.equipment.capePickup) {
          if (h.capeOpen) yield wear('CAPE_OPEN', h.time & 1, right);
          else if (h.vx) yield wear('CAPE_RUN', (h.time & 255) % 5, right);
          else yield wear('CAPE_DOWN', 0, right);
        }
      }
      const late = (...pose) => ({ ...one(...pose), layer: 'lateParticle' });
      for (const e of rare.effects.slice(0, 4)) if (e && PICKUP_PICTURES[e.kind]) {
        yield late(PICKUP_PICTURES[e.kind], Math.floor(e.age * 4 / 5) & 1, e.x, e.y - (e.age >> 2));
      }
      for (const e of rare.effects.slice(0, 4)) if (e) {
        if (e.kind === 'poof') yield late('sPoof', POOF[e.age], e.x + e.way * POOF[e.age], e.y);
        else if (e.kind === 'heart') yield late('sSmoochHeart', e.age & 1, e.x, e.y - e.age);
        else if (e.kind === 'yell') yield late('sYellHelp', 0, e.x, e.y - Math.floor(e.age / 10));
      }
      if (rare.seen & 1) for (const e of rare.effects) if (e?.kind >= 0 && !lastParticle(e)) yield late(...particlePose(e));
      if (rare.seen & 1) for (const e of rare.effects.slice(4).reverse()) if (lastParticle(e) && e.age >= 0 && (e.kind < SCENE_FX.leaf || rare.spare >= 6)) {
        yield late(...particlePose(e));
      }
    }
    return painted = [...offered()];
  };
  const ropeSprites = o => { // the end, then from below: an odd piece, pairs, the hook
    const n = o.count, list = [], one = (name, y) => { const p = sprites[name]; list.push({ page: p.page, frame: p.frames[0], flip: false, x: o.x, y }); }, y = o.type === 'ropeEnd' ? o.y : o.y + 8 * n;
    if (o.type === 'ropeEnd') one('sRopeEnd', y);
    if (n & 1) one('sRope', y);
    for (let k = n & ~1; k; k -= 2) list.push({ page: ropePageId, frame: 0, flip: false, x: o.x, y: y - 8 * (n - k) - 8 });
    one('sRopeTop', y - 8 * n);
    return list;
  };
  const itemSprite = (o, flip) => { if (o.type === 'explosion') return { page: sprites.sExplosion.page, frame: sprites.sExplosion.frames[o.frame], flip: false, x: o.x, y: o.y }; if (o.type === 'ropeEnd' || o.type === 'ropeTop') return ropeSprites(o);
    if (o.type === 'bomb' && o.fuse && (o.fuse > 40 ? o.fuse % 10 > 0 && o.fuse % 10 < 6 : o.fuse & 1)) return { page: sprites.sBombArmed.page, frame: sprites.sBombArmed.frames[1], flip: false, x: o.x, y: o.y };
    const plain = itemPicture(typeId(o.type)), other = plain.replace(/Right$/, 'Left').replace(/R$/, 'L'), sides = o.type !== 'jetpack' && other !== plain;
    const p = sprites[o.type === 'chest' && o.open ? 'sChestOpen' : o.type === 'dice' ? o.shows ? 'sDiceRoll' : 'sDice' + o.die : sides && o.left ? other : plain], bent = w.bowStrength / 256;
    const at = o.type === 'dice' ? Math.max(0, (o.shows ?? 0) - 1) : o.type === 'flareCrate' ? Math.floor(o.shows / 5) : o.type === 'teleporter' || LAMP_ITEMS.includes(o.type) ? o.shows : o.type === 'flare' ? Math.floor(o.shows * .3 + 1e-9) & 1 : o.type === 'bow' && o === w.held ? bent >= 10 ? 3 : bent > 6 ? 2 : bent > 2 ? 1 : 0 : 0;
    return { page: p.page, frame: p.frames[at], flip: flip && o.type === 'arrow', x: o.x, y: o.y }; };
  rare = { area: level - 1 >> 2, effects: Array(8).fill(null), wait: 0, dollar: 0, roll: 0 };
  const s = { w, look, mobs, items, show, paint, lying: () => new Set(), covered: [], wake() {}, wakeBehind() {}, turn: () => turns++, random: () => w.roll.state(), slot: () => 0, blocks, leaving: 0, pushed: 0, fell: 0, webs: 0, altars: 0, bombs: 0, booms: 0, ropes: 0, blown: 0, gold: 0, broken: 0, x: w.displayX, y: w.displayY }, choose = animator(g.state);
  s.itemSprite = itemSprite;
  let frame = choose(w, 0);
  const scene = n => { result.scenes[n] = (result.scenes[n] ?? 0) + 1; };
  s.effects = () => rare.effects;
  s.addParticle = particle => {
    const slots = particle.kind >= SCENE_FX.leaf ? [4, 5, 6, 7] : [7, 6, 5, 4];
    const i = slots.find(i => !rare.effects[i] || (particle.kind < SCENE_FX.leaf && rare.effects[i].kind >= SCENE_FX.leaf)) ??
      (bloodDrop(particle) ? slots.find(i => rare.effects[i].kind >= FX.exhaust) ?? slots.find(i => !bloodDrop(rare.effects[i])) : undefined);
    if (i === undefined && bloodDrop(particle)) {                          // four of blood: the youngest carries it too, 16 at most
      const e = slots.map(i => rare.effects[i]).reduce((p, q) => q.age <= p.age ? q : p); if (e.drops + particle.drops <= 16) e.drops += particle.drops; scene('blood on blood');
    }
    if (i !== undefined) {
      if (particle.kind >= SCENE_FX.leaf) particle.x += sceneSpread[i - 4];
      rare.effects[i] = particle;
      const n = particle.kind === FX.ice ? extendedEffect(particle.drops - 1) : 'particle ' + particle.kind; result.scenes[n] = (result.scenes[n] ?? 0) + 1;
    }
  };
  s.crumble = (seen, particles, spare) => { // the console says whether it has the time for rubble, bit 0. If not, it waits; 15 steps at most
    const live = () => rare.effects.slice(4).some(e => e), scene = n => { result.scenes[n] = (result.scenes[n] ?? 0) + 1; };
    rare.seen = seen; rare.spare = spare; if (!rare.ran) return; rare.ran = false;             // not in a pause
    if (seen & 1) {
      rare.wait = 0;
      rare.effects = rare.effects.map(e => !e || !(e.kind >= 0) || (e.kind < FX.dustLeft ? falls(w, e) : ++e.age < lifeOf(e)) ? e : null);
      scene('steps with debris');
    }
    else if (live()) {
      scene('steps in which rubble waits');
      const discard = ++rare.wait > 15;
      for (let i = 4; i < 8; i++) {
        const e = rare.effects[i];
        if (bloodDrop(e) ? ++e.age >= particleLife[e.kind - FX.dustLeft] : discard) rare.effects[i] = null;
      }
      if (discard) {
        rare.wait = 0;
        scene('rubble that had no time');
      }
    }
    // The native hooks give the timing of cosmetic requests. Reference physics supplies the broken cells.
    const breaks = (rare.broke ?? []).filter(([, , kind]) => debris[kind]);
    let next = 0;
    for (const {ordinal, ...particle} of particles) {
      while (next < Math.min(ordinal, breaks.length)) rubble(...breaks[next++]);
      s.addParticle(particle);
    }
    while (next < breaks.length) rubble(...breaks[next++]);
    rare.broke = [];
    const h = w.hero;
    if (w.equipment.kapala && !w.exited && !h.dead && h.hp > 0) {
      for (let i = 7; i >= 4; i--) {
        const e = rare.effects[i];
        if (!bloodDrop(e) || e.age < 5) continue;
        const [, , x, y] = particlePose(e);
        if (x < h.x - 8 || x >= h.x + 8 || y < h.y - 8 || y >= h.y + 8) continue;
        rare.effects[i] = { kind: FX.bloodSpark, x, y, age: 0 };
        for (let n = 0; n < e.drops; n++) if (++w.bloodLevel === 9) {
          w.bloodLevel = 0;
          if (h.hp < 99) h.hp++;
          effect('heart', h.x, h.y - 8);
        }
      }
    }
  };
  s.step = pad => {
    const { hero: h } = w, x = h.x, y = h.y, alive = !w.exited && !h.dead, safe = h.invincible, hearts = h.hp, thrown = h.wallHurt;
    const pan = () => { s.x += clamp(w.displayX - s.x, -s.speed, s.speed); s.y += clamp(w.displayY - s.y, -s.speed, s.speed); };
    const before = w.kind.slice(), cells = w.changes;
    s.moved = false; rare = s.rare;
    const stopped = w.paused !== !!(pad & 16 && !(s.padWas & 16)); s.padWas = pad;
    if (!stopped) {
      rare.ran = true; rare.effects = rare.effects.map(e => e && (e.kind >= 0 || ++e.age < LASTS[e.kind]) ? e : null); rare.dollar = (rare.dollar + 1) % 10;
      const rock = w.objects.find(o => o.type === 'boulder'); if (rock) rare.roll = rare.roll + (Math.abs(rock.vx) * 51 >> 8) & 1023;
    }
    if (w.exited) s.leaving++; else {
      s.wake();
      const place = o => isMob(o) ? 1e9 : o.type === "arrowTrap" ? -1 : o.turn ?? 1e8;                      // things in the order in which the console got to know them, then the creatures
      if (!stopped && alive && level > 1 && level !== 16 && s.time >= 4500 && !w.ghostExists) { w.spawn('ghost', h.x > COLS * 8 ? w.viewX + 328 : w.viewX - 32, w.viewY + 120, { active: true }); w.ghostExists = true; }   // as spawnGhost() of world.js, whose own clock the test does not put on
      w.objects.sort((a, b) => place(a) - place(b)); const had = w.held, jars = items().filter(o => o.type === 'jar').length; const bombs = w.bombs, ropes = w.ropes; w.broke = rare.broke = []; w.step(pad); s.bombs += w.bombs < bombs; result.runBombs += w.bombs < bombs && pad & 4 && Math.abs(w.hero.vx) >= 1024; s.ropes += w.ropes < ropes; joinRopes(); result.picked += !had && !!w.held; result.jars += Math.max(0, jars - items().filter(o => o.type === 'jar').length);
      for (const o of items()) if (o.source === undefined && (o.type !== 'skull' || o.held)) o.turn ??= turns++;
      for (const o of items()) if (o.source === undefined) o.turn ??= turns++;        // the console lists the skull of a skeleton in the next step
      s.wakeBehind();
      w.objects.sort((a, b) => place(a) - place(b));
      for (const o of items()) if (o.type === 'explosion' && !o.counted) { o.counted = true; s.booms++; }
    }
    redden();                                                                   // in the step that moved his body, as for a living hero
    if (!w.paused) {
      s.time += alive;
      for (const o of w.objects) if ((o.type === 'arrow' || o.type === 'skull') && !o.counted) { o.counted = true; if (o.source === undefined) result[o.type + 's']++; }
      s.blink = h.invincible === 30 && !byThing && (safe !== 30 || hearts > h.hp) && hearts - h.hp !== 99 && !(thrown > h.wallHurt && hearts - h.hp === 99 + thrown - h.wallHurt) ? 30 : Math.max(0, s.blink - 1);   // a creature hurt him: objects/oEnemy.gml 371; 99 is a wall or spikes alone, and one more when he was thrown against a wall in the same step
      byThing = false;
      if (!s.leaving) s.speed = Math.min(16, 4 + Math.max(Math.abs(signed(seen.x - x)), Math.abs(signed(seen.y - y)))); // the camera's
      pan();
      if (w.exited && !s.leaving) { s.leaving = 1; h.x = w.exit.x; h.y = w.exit.y; }
      const still = [];
      for (const t of blocks) if (t.b.x !== t.x || t.b.y !== t.y) {
        s.moved = true; s.pushed += t.b.x !== t.x; s.fell += t.b.y !== t.y;
        if (!t.sprite) { look[t.cell] = t.under; t.sprite = true; }
        t.x = t.b.x; t.y = t.b.y;
      } else still.push(t);
      for (const i of cells) if (w.kind[i] === KIND.web && before[i] !== KIND.web) { look[i] = names.sWeb; result.webBalls = (result.webBalls ?? 0) + 1; }   // a web ball has become a web
        else if (w.kind[i] === KIND.exit) look[i] = names.sExit;                 // the gold door
      blast(cells, before);
      for (let i = lamps.length; i--;) if (lamps[i].dead) { look[lamps[i].y / 16 * COLS + lamps[i].x / 16] = caveLook(lamps[i].y / 16 * COLS + lamps[i].x / 16); lamps.splice(i, 1); result.lampsFallen = (result.lampsFallen ?? 0) + 1; }
      for (const t of still) if (!t.b.dead && t.sprite && !t.b.floats && !(t.x & 15 | t.y & 15) && !w.exited && t.x >= w.viewX - 16 && t.x < w.viewX + 336 && t.y >= w.viewY - 16 && t.y < w.viewY + 256) {
        t.sprite = false; t.cell = t.y / 16 * COLS + t.x / 16; t.under = look[t.cell]; look[t.cell] = names.sBlock;
      }
      for (let i = blocks.length; i--;) if (blocks[i].b.dead) { if (!blocks[i].sprite) look[blocks[i].cell] = blocks[i].under; blocks.splice(i, 1); s.broken++; }
      if (s.leaving < 2) for (const o of w.objects) o.source ??= 255;             // also in the step in which he leaves: it is still compared
      if (!s.leaving || s.leaving === 1) show();
      frame = choose(w, pad, s.leaving);
    } else pan();
    s.frame = frame.packed; s.framePage = frame.extra;
  };
  // a rope: its top knows its end while that comes down, and how many pieces hang from it; when the end is gone the top has its turn
  function joinRopes() {
    for (const o of w.objects) if (o.type === 'ropeTop' && o.count === undefined) { o.count = 0; o.end = w.objects.find(e => e.type === 'ropeEnd' && !e.hook && e.x === o.x && e.y === o.y + 8 * e.count); if (o.end) o.end.hook = o; }
    for (const o of w.objects) if (o.end) { if (o.end.dead) { o.turn = o.end.turn ?? o.turn; o.end = undefined; } else o.count = o.end.count; }
  }
  // A broken wall takes its edge above with it, even when it exposes water.
  function blast(cells, before) {
    const under = i => blocks.find(t => !t.sprite && t.cell === i);
    for (const i of cells) {
      const empty = w.kind[i] === KIND.empty && before[i] !== KIND.empty;
      const exposedWater = before[i] === KIND.brickWet && (w.kind[i] === KIND.water || w.kind[i] === KIND.waterTop);
      if (!empty && !exposedWater) continue;
      const altar = ALTAR.includes(look[i]), t = under(i);
      s.altars += altar; s.webs += look[i] === names.sWeb; s.blown += !!(kindFlags[before[i]] & flags.solid); s.gold += look[i] === names.sBrickGold || look[i] === names.sBrickGoldBig;
      if (empty) { if (t) t.under = caveLook(i); else look[i] = caveLook(i); }
      if (altar || !(kindFlags[before[i]] & flags.solid)) continue;
      const u = under(i - COLS), edge = [names.bgCaveTop_0_0, names.bgCaveTop_1_0];
      if (u ? edge.includes(u.under) : edge.includes(look[i - COLS])) if (u) u.under = caveLook(i - COLS); else look[i - COLS] = caveLook(i - COLS);
    }
  }
  const lamps = w.objects.filter(o => o.type === 'lamp' || o.type === 'lampRed');   // they hang there until the ceiling goes
  s.speed = 4; s.time = 0; s.blink = 0; s.rare = rare; s.padWas = 0; s.kills = () => [...['bat', 'snake', 'spider', 'skeleton', 'caveman', 'giantSpider'].map(n => w.stats[n + 'Kills'] ?? 0), w.stats.damselsKilled, w.stats.shopkeeperKills ?? 0];
  let viewY = w.viewY, seen = w.hero;                                       // where he was when the camera looked: leaving moves him
  Object.defineProperty(w, 'viewY', { get: () => viewY, set(v) { viewY = v; seen = { x: w.hero.x, y: w.hero.y }; } });
  const inHand = advance => { // the whip, and what he holds
    const h = w.hero, t = h.whipTimer, out = [];
    const ball = w.objects.find(o => o.type === 'ball');                        // oChain.gml: at the quarters between the two, before everything
    if (ball) { for (let i = 1; i < 5; i++) out.push({ page: sprites.sChain.page, frame: sprites.sChain.frames[0], flip: false, x: ball.x + ((h.x - ball.x) * i + 2 >> 2), y: ball.y + ((h.y - ball.y) * i + 2 >> 2) }); if (advance) result.scenes['ball and chain'] = (result.scenes['ball and chain'] ?? 0) + 1; }
    if (t) {                                                                    // behind him, then before him, on the side where it came: oSlash, oMattockHit, oMachetePre, oMattockPre
      const rear = t > (w.attackType === 'whip' ? 8 : 7), none = { whip: [12, 8], machete: [11, 7], mattock: [12] }[w.attackType];
      const [q, n] = rear ? [sprites[{ whip: 'sWhipPreL', machete: 'sMachetePreL', mattock: 'sMattockPreL' }[w.attackType]], 0] : { whip: [sprites.sWhipLeft, 0], machete: [sprites.sSlashLeft, (6 - t) % 3], mattock: [sprites.sMattockHitL, (7 - t >> 1) % 3] }[w.attackType];
      if (advance) result.scenes['swing ' + w.attackType] = (result.scenes['swing ' + w.attackType] ?? 0) + 1;
      if (t < 13 && !none.includes(t)) out.push({ page: q.page, frame: q.frames[n], flip: (rear ? -w.whipSide : w.whipSide) > 0, x: h.x + 16 * w.whipSide, y: h.y });
    }
    if (w.held && !(h.whipping && w.attackType !== 'whip')) out.push(...[isMob(w.held) ? w.held.picture : itemSprite(w.held, h.facing > 0)].filter(Boolean));
    return out;
  };
  const lookNow = () => { const l = look.slice(); for (const [cell, v] of s.covered) l[cell] = v; return l; };
  s.lookNow = lookNow;
  s.picture = () => { const at = { hudHeart: s.hudHeart, colours: s.colours, turn: w.hero.time, x: s.x, y: s.y + (s.shift?.() ?? 0) }; return { lit: s.lit, raster: s.restRaster, ...at, look: lookNow(), seed, level, ...s.bar, paused: w.paused, ...windowed(at, painted) }; };
  s.frame = frame.packed; s.framePage = frame.extra;
  return s;
}
const FIELDS = { x: 'H_X', y: 'H_Y', vx: 'H_VX', vy: 'H_VY', ax: 'H_AX', ay: 'H_AY', state: 'H_STATE', facing: 'H_FACE', limit: 'H_LIMIT', gravity: 'H_GRAV', jumpTime: 'H_JTIME', released: 'H_RELEASED',
  ladderTimer: 'H_LADDER', hangCount: 'H_HANG', time: 'H_TIME', hp: 'H_HP', stunTimer: 'H_STIMER', stunned: 'H_STUN', dead: 'H_DEAD', bounced: 'H_BOUNCED', fallTimer: 'H_FALL', pushTimer: 'H_PUSH',
  duckFrames: 'H_DUCKFRAMES', cantJump: 'H_CANTJUMP', invincible: 'H_INVINCIBLE' };

// --- the ROM ---
const FOCUS = process.env.FOCUS;
const SPY = (process.env.SPY ?? '').split(',').filter(Boolean).map(a => parseInt(a, 16));   // addresses: who wrote there last
const result = { stack: 0, kept: 0, scenes: {}, behind: 0, slots: 0, noRoom: 0, back: 0, priced: 0, unmade: 0, texts: {}, full: 0, packed: 0, looked: 0, outside: 0, selects: 0, held: 0, runs: 0, runBombs: 0, nmi: 0, lightLag: 0, lampLag: 0, awayLag: 0, calmSteps: 0, fuseSteps: 0, blastSteps: 0, lateCalm: 0, lateFuse: 0, lateBlast: 0, lateMost: 0, leftOut: 0, stuck: 0, bombs: 0, booms: 0, together: 0, ropes: 0, blown: 0, gold: 0, broken: 0, trapsBlown: 0, queue: 0, missed: 0, away: 0, values: 0, mobs: 0, awake: 0, things: 0, rests: 0, picked: 0, carried: 0, jars: 0, arrows: 0, skulls: 0, turns: 0, meetings: 0, moved: 0, crowd: 0, hurt: 0, killed: 0, crowded: 0, levels: 0, dark: 0, steps: 0, pictures: 0, moving: 0, blocks: 0, skipped: 0, screens: 0, exits: 0, deaths: 0, spiked: 0, pushed: 0, fell: 0, webs: 0, altars: 0, crushed: 0, starts: 0, places: 0, late: 0, lateInPlay: 0, lost: 0, stolen: 0, spent: 0, first: 0, whole: 0, states: {}, effects: {}, pieces: {}, pictured: {}, dearest: {}, silent: {}, checks: [] };
const LOW = 0x100, AREA_TABLES = { size: parseInt(/^(.{4}) A_COPIED$/m.exec(fs.readFileSync(path.join(__dirname, '../../build/areas/game/area-bank.sym'), 'latin1'))[1], 16) };
const MOST = ['stack', 'slots', 'nmi', 'lightLag', 'lampLag', 'awayLag', 'lateMost', 'queue', 'together', 'mobs', 'crowd', 'spent', 'first', 'whole'], want = new Uint16Array(61440);
const pictureBytes = new WeakMap();
function bytes(pixels) {
  let view = pictureBytes.get(pixels);
  if (!view) { view = Buffer.from(pixels.buffer, pixels.byteOffset, pixels.byteLength); pictureBytes.set(pixels, view); }
  return view;
}
function same(nes, what, expected = want) {
  const screen = nes.screen, got = bytes(screen), wanted = bytes(expected);
  if (!got.equals(wanted)) {
    let row = 0;
    while (!got.compare(wanted, row, row + 512, row, row + 512)) row += 512;
    let i = row >> 1;
    while (expected[i] === screen[i]) i++;
    for (const [n, px] of [['want', expected], ['got', screen]]) {
      const d = Buffer.alloc(61440 * 4);
      px.forEach((v, k) => d.writeUInt32BE((createNes.PALETTE[v] * 256 + 255) >>> 0, k * 4));
      fs.writeFileSync(path.join(dir, `fail-${n}.png`), encodePng({ w: 256, h: 240, data: d }));
    }
    const all = Buffer.alloc(61440 * 12);                                    // got, wanted, difference side by side
    for (let k = 0; k < 61440; k++) [screen[k], expected[k], screen[k] === expected[k] ? 15 : 48].forEach((v, j) => all.writeUInt32BE((createNes.PALETTE[v] * 256 + 255) >>> 0, ((k >> 8) * 768 + j * 256 + (k & 255)) * 4));
    fs.writeFileSync(path.join(dir, 'fail.png'), encodePng({ w: 768, h: 240, data: all }));
    let n = 0;
    for (let k = 0; k < 61440; k++) n += expected[k] !== screen[k];
    throw Error(`${typeof what === 'function' ? what() : what}: ${n} pixels differ, first at ${i % 256},${i >> 8}: ${screen[i]}, wanted ${expected[i]} (fail-got.png, fail-want.png)`);
  }
  result.pictures++;
}
function machine() {
  const control = process.env.E30_CONTROL;
  const sym = Object.fromEntries(fs.readFileSync(path.join(control || dir, 'game.sym'), 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
  const rom = fs.readFileSync(control ? path.join(control, 'mines.nes') : path.join(root, 'build/mines.nes')), at = (a, bank = 2) => a >= 0xC000 && a < 0xE000 || bank === 123 && a >= 0xA000 && a < 0xC000 ? 16 + bank * 0x2000 + (a & 0x1FFF) : 16 + a - 0x8000;
  const end = (sym.BG_BOTTOM ?? sym.IRQ) - 3;                              // the NMI's rti, before the first IRQ helper
  assert.equal(rom[at(end)], 0x40);
  // A load for the steps, late: up to 45,000 cycles too many, in both halves; then steps come late, but no picture may be torn and no sound tick lost.
  const draw = sym['DRAW-SPRITES'], xsave = [...rom.subarray(at(draw, 5), at(draw, 5) + 3)], step = sym['LIGHT-STEP'], five = [...rom.subarray(at(step), at(step) + 5)];   // two counters at LOAD_AT, which nothing uses; burn at + 4 of LOAD_IN, the free end of the 4 KB at E000
  const LOAD_AT = 0x7E48, LOAD_IN = 0xF000 - 43, to = n => { const a = (n < 2 ? LOAD_AT : LOAD_IN) + n; return [a & 255, a >> 8]; };
  const burn = [0xAC, ...to(1), 0xF0, 10, 0xA9, 214, 0x38, 0xE9, 1, 0xD0, 0xFB, 0x88, 0xD0, 0xF6, 0x60, ...xsave, 0xAC, ...to(0), 0x20, ...to(7), 0x4C, draw + 3 & 255, draw + 3 >> 8, 0x20, ...to(4), ...five, 0x4C, step + 5 & 255, step + 5 >> 8];
  const bankOf = new Map(fs.readFileSync(path.join(control || dir, 'game.parts'), 'latin1').split('\n').map(l => { const [p, , n] = l.split(' '); return [n, [0, 0, 0, 21, 18, 19, 20, 25, 26, 27, 5, 28, 29, 7, 123, 123, 124][p] | 128]; }));
  if (process.env.MUTE) {
    const name = process.env.MUTE, address = sym[name];
    assert.notEqual(address, undefined, 'no word to mute: ' + name);
    const bank = bankOf.get(name) & 127;
    // The drawing code is shared by the two mines frame banks.
    for (const copy of bank === 5 ? [5, 6] : [bank]) rom[at(address, copy)] = 0x60;
  }
  if (LOAD) {
    assert(rom.subarray(at(LOAD_IN) + 4, at(LOAD_IN) + 43).every(v => !v), 'no room for the load'); rom.set(burn, at(LOAD_IN) + 4); assert.equal(burn.length, 39);
    assert.deepEqual([five[0], five[1], five[2]], [0xB5, 0, 0x8D]); assert.equal(xsave[0], 0x8E);                     // lda 0,x; sta GIVEN
    rom.set([0x4C, ...to(32)], at(step)); rom.set([0x4C, ...to(20)], at(draw, 5));
  }
  let r = 5;
  const chance = () => ((r = (Math.imul(r, 1664525) + 1013904223) >>> 0) >>> 8) % 6 ? 0 : 1 + (r >>> 16) % 30;
  const s = { sym, spied: [], ticks: 0, begin: 0, vblank: 0, music: false, musicFrames: 0, sounds: [], waitingCreatures: new Set() };
  let inNmi = false, stepStart = 0;
  const on = {
    SOUND_TICK() { s.ticks++; if (s.vblank && !s.word('LOADING')) result.nmi = Math.max(result.nmi, nes.cycles - s.vblank); },
    // the light must trust nothing that a level before has left in its memory
    'SCREEN-IN'() { for (let i = 0x4500; i < 0x5C40; i++) nes.prgRam[i] = Math.imul(i + nes.cycles, 0x9E3779B1) >>> 24; },
    NMI() {
      inNmi = true; s.vblank = nes.cycles;
      if (s.word('LOADING')) { stepStart = 0; return; }
      // Count cave music on its own channels. Pulse 1 and noise can still play effects.
      if (s.nmi && !s.music && !s.byte('PAUSED') && !s.byte('MODE')) {
        s.musicFrames++;
        s.music = Boolean(nes.activeTones() & 0x1E);
      }
      s.eye?.();                                                           // the picture before this moment is complete
      const ready = nes.ram[sym.READY];
      if (ready & 0x80) stepStart = nes.cycles;
      s.nmi?.(ready);
    },
    'MAKE-LEVEL'() { s.begin = nes.cycles; stepStart = 0; },
    MORE() { s.made(); },
    BETWEEN() { s.made(); },
    VIEW() { s.tables = null; s.made(); if (LOAD) nes.prgRam.set([0, 0], LOAD_AT - 0x6000); },
    'LIGHT-STEP'() {
      s.shakes?.();
      const n = s.byte('GIVEN'); result.pieces[n] = (result.pieces[n] ?? 0) + 1;
      if (LOAD) nes.prgRam.set([chance(), chance()], LOAD_AT - 0x6000);
    },
    'START-CELL'() {
      s.fresh = nes.prgRam.slice(0, 0x2000);
      s.tables = nes.ram.slice(LOW, LOW + AREA_TABLES.size); const from = at(0xD800, s.byte('DATA_BANK') & 127);      // the tables of the area are written anew for each level
      assert.deepEqual(s.tables, new Uint8Array(rom.subarray(from, from + AREA_TABLES.size)), 'the tables of the area at a level\'s start');
    },
    // the boulder's code calls the altar's, which keeps page 0 at 6810 for that time: in PRG-RAM bank 0, untouched, and never twice at once
    BL_AWAY() { assert(!s.keeps, 'a second altar inside the first'); s.keeps = nes.ram.slice(0, 60); result.kept++; },
    BL_HOME() { assert(s.keeps, 'nothing was kept'); assert.deepEqual(nes.prgRam.slice(0x810, 0x810 + 60), s.keeps, 'what was kept for the boulder'); s.keeps = null; },
    'PLAY-STEP'() { s.waitingCreatures.clear(); },
    REMEMBER() { s.inside = true; s.before?.(); },                           // until SAY_CHANGES a step is under way: a scene must not write anything then
    RELIGHT() { s.relit = nes.cycles; },
    SEND() { if (s.relit && s.word('LOADING')) s.relight?.(); },
    SEND_STAGE() { if (stepStart) result.first = Math.max(result.first, nes.cycles - stepStart); },
    SEND_COMMIT() { if (stepStart) result.whole = Math.max(result.whole, nes.cycles - stepStart); stepStart = 0; s.sent?.(); },
    'BEFORE-CREATURES'() { s.mobsAt = nes.cycles; },
    'ALTAR-CHANGE'() { if (s.mobsAt) result.mobs = Math.max(result.mobs, nes.cycles - s.mobsAt); s.mobsAt = 0; }, // waking, rules and pictures of the creatures
    'ITEM-GAME-ACTIONS'() { s.acts?.(); },
    'ITEM-GAME-MOTION'() { s.loaded?.(); },
    'TALK-STEP'() { s.heard = s.byte('IG_SAY'); },
    ...(sym.HUD_BOMB !== undefined ? { HUD_BOMB() { s.sticky?.(); } } : {}),
    RUBBLE() { if (debris[s.byte('IG_SCAN_KIND')]) s.rubbleCalls++; },
    FX_SPILL() { if (process.env.BLOOD) (s.spills ??= []).push(`list ${nes.ram[0xFF]} slot ${nes.state.x} type ${s.byte("OTYPE", nes.state.x)}`); },
    FX_HERO() { s.hisBlood = true; }, FX_KAPALA() { s.hisBlood = false; },
    FX_EMIT() { const k = nes.state.a & 31; if ((k === FX.bloodLeft || k === FX.bloodRight) && !s.hisBlood) s.spilt = (s.spilt ?? 0) + (nes.state.a >> 5) + 1;
      if (s.particles) s.particles.push({ ordinal: s.rubbleCalls, kind: nes.state.a & 31, drops: (nes.state.a >> 5) + 1,
      x: s.word('FX_ORIGIN'), y: s.byte('FX_ORIGIN', 2) | s.byte('FX_ORIGIN', 3) << 8, age: 0 }); },
    FX_SCENE_PART() {
      if (s.particles) s.particles.push({ ordinal: s.rubbleCalls, kind: nes.state.a, drops: 1,
        x: s.word('FX_ORIGIN'), y: s.byte('FX_ORIGIN', 2) | s.byte('FX_ORIGIN', 3) << 8, age: nes.state.a === SCENE_FX.burn ? -1 : 0 });
    },
    SAY_CHANGES() { s.step?.(); s.inside = false; },
    EFFECT() { const n = nes.ram[nes.state?.x ?? nes.x ?? 0]; result.effects[n] = (result.effects[n] ?? 0) + 1; },
    end() { inNmi = false; },
  };
  // what the dearest step was spent on: cycles until each of these words begins
  let marks = [];
  for (const n of ['BUTTONS', 'CAMERA', 'LIGHT-STEP', 'SEND_STAGE', 'MOVE-BLOCKS', 'BLOCKS-REBUILD', 'BEFORE-CREATURES', 'WOKEN', 'ITEM-GAME-ACTIONS', 'TRAPS-STEP', 'ITEM-GAME-MOTION', 'MOBS-STEP', 'AFTER-CREATURES', 'ALTAR-CHANGE', 'ANIMATE', 'SAY_CHANGES', 'DRAW-SPRITES', 'SEND_COMMIT']) {
    const old = on[n];
    on[n] = () => { if (n === 'BUTTONS') marks = []; if (stepStart) marks.push(`${n} ${nes.cycles - stepStart}`); if (n === 'SEND_COMMIT' && stepStart && nes.cycles - stepStart > result.whole) s.dearest = marks.join(', '); if (n === 'SEND_COMMIT' && process.env.COSTS && stepStart) fs.appendFileSync(process.env.COSTS, `${s.sincePut ?? 0} ${s.byte('IG_COUNT')} ${s.about?.()} ${marks.join(', ')}\n`); old?.(); };
  }
  // address to words, each in its bank: at C000 a word counts only while its bank is there
  const places = new Map();
  for (const [n, f] of Object.entries(on)) { const at = n === 'end' ? end : sym[n] ?? assert.fail('no word ' + n); places.set(at, [...places.get(at) ?? [], [at >= 0xC000 && at < 0xE000 && (bankOf.get(n) ?? assert.fail('no bank of ' + n)), f]]); }
  // Capture a failed wake at the branch taken when ALLOC_OBJ_FROM returns $FF.
  // A generated creature still waits to enter play until a retry finds a slot.
  const wake = rom.subarray(at(sym.WAKE_THINGS), at(sym.WAKE_FAR));
  const refused = Buffer.from([0xA9, 0xC0, 0x8D, sym.IG_REMOVED & 255, sym.IG_REMOVED >> 8, 0x60]);
  const wakeFailed = wake.indexOf(refused);
  if (wakeFailed >= 0) {
    assert.equal(wakeFailed, wake.lastIndexOf(refused), 'more than one failed wake path');
    places.set(sym.WAKE_THINGS + wakeFailed, [[false, () => {
      if (!(s.byte('OBJECT_FLAGS') & 2)) return;
      assert(Array.from({ length: 64 }, (_, i) => s.byte('OTYPE', i)).every(Boolean), 'wake deferred with a free slot');
      s.waitingCreatures.add(s.byte('THIDX'));
    }]]);
  }
  // A caveman's look is allocated after items have had a chance to free their slots.
  const big = path.join(control || dir, 'mobs', 'mobs-big.sym');
  if (fs.existsSync(big)) {
    const entry = /^([0-9A-F]{4}) MLOOKOUT$/m.exec(fs.readFileSync(big, 'latin1'));
    if (entry) {
      const pc = parseInt(entry[1], 16);
      places.set(pc, [...places.get(pc) ?? [], [0x90, () => s.lookout?.(nes.state.x)]]);
    }
  }
  const video = WALL_TEST ? [0x2006, 0x2007, 0x4014, ...Array.from({ length: 1024 }, (_, i) => 0x5C00 + i)] : [];
  const lightCull = process.env.LIGHT_CHECK ? require('./light-cull')(rom, path.join(control || dir, 'light/light.sym'), sym) : null;
  const nes = s.nes = createNes(rom, { audio: false, debug: !!lightCull, watch: [...new Set([...places.keys(), ...lightCull?.watch ?? []])], writes: [0x5205, 0x5206, ...SPY, ...video],
    onWrite(a, v) { if (WALL_TEST && video.includes(a)) { if (inNmi) s.wallVideo?.(a, nes.state.line); return; } if (SPY.includes(a)) { const pc = nes.state?.pc ?? nes.pc, bank = nes.ram[sym.MAPPER_BANK] & 127; s.spied.push(`${a.toString(16)}=${v.toString(16)} by ${bank}:${pc.toString(16)} step ${result.steps}`); } else if (inNmi) result.stolen++; }, onExec(pc) { lightCull?.observe(nes, pc); for (const [bank, f] of places.get(pc) ?? []) if (!bank || nes.ram[sym.MAPPER_BANK] === bank) f(); } });
  initializeRam(nes, 'random');
  const mem = a => a < 0x2000 ? nes.ram[a] : nes.prgRam[a - 0x6000];
  // the tiles that are lit: compiler/light-bank.js has them in the RAM of the light, the lamps as bits and three moving circles as spans of rows
  s.light = () => {
    if (!nes.ram[0x5FE]) return undefined;
    const ram = nes.prgRam.slice(0x4000, 0x6000), rows = new Map(); for (let i = 0; i < 48; i++) { const y = ram[0x1594 + i]; if (y < 255) rows.set(y, [...rows.get(y) ?? [], [ram[0x15C4 + i], ram[0x15F4 + i]]]); }
    return (x, y) => !!(ram[0x18A4 + y * 11 + (x >> 3)] >> (x & 7) & 1) || !!rows.get(y)?.some(([a, b]) => x >= a && x < b);
  };
  s.made = () => { if (s.begin) result.spent = Math.max(result.spent, nes.cycles - s.begin); s.begin = 0; };
  s.byte = (n, i = 0) => mem(sym[n] + i); s.word = n => mem(sym[n]) | mem(sym[n] + 1) << 8;
  s.set = (n, v) => { const a = sym[n]; if (a < 0x2000) { nes.ram[a] = v; nes.ram[a + 1] = v >> 8; } else { nes.prgRam[a - 0x6000] = v; nes.prgRam[a - 0x5FFF] = v >> 8; } };
  s.poke = (n, v, i = 0) => { nes.prgRam[sym[n] + i - 0x6000] = v; };
  s.enrich = (n, play) => { // other numbers in the status bar, any time
    if (s.calm) return;
    const r = Math.imul(n + 1, 0x9E3779B1) >>> 0;
    if (r & 1) { play.w.bombs = (r >>> 8) % 100; s.poke('BOMBS', play.w.bombs); s.poke('IG_BOMBS', play.w.bombs); }
    if (r & 2) { play.w.ropes = (r >>> 9) % 12; s.poke('ROPES', play.w.ropes); s.poke('IG_ROPES', play.w.ropes); }
    if (r & 4) { const v = (r >>> 7) % [100, 5000, 900000][n % 3]; put3(s, 'MONEY', v); s.set('IG_MONEY', v & 65535); s.set('IG_MONEY_HI', v >> 16); play.w.money = v; }
  };
  // Page 1: the area's tables at 0100, nothing from there to 016F, above it the return stack. Marks tell how deep that ever went
  let begun = 0;
  s.page1 = () => {
    if (++begun < 6) return; if (begun === 6) { assert((nes.state.sp ?? 0) > 0xC8, 'the stack is short at the start'); return void nes.ram.fill(0xA5, LOW + AREA_TABLES.size, 0x1C0); }
    let i = LOW + AREA_TABLES.size; while (i < 0x1C0 && nes.ram[i] === 0xA5) i++;
    assert(i >= 0x170, `the return stack or something else wrote to 0${i.toString(16)}`); result.stack = Math.max(result.stack, 0x200 - i);
    if (s.word('WISH')) s.tables = null;                                   // the level is over, the next one or another room loads its own
    if (s.tables && !s.word('LOADING')) assert.deepEqual(nes.ram.slice(LOW, LOW + AREA_TABLES.size), s.tables, 'something wrote into the tables of the area ' + s.spied.slice(-12).join(', '));
  };
  s.frame = () => {
    const t = s.ticks, from = s.vblank; nes.frame(); s.page1(); if (s.byte('PAUSED') === 8 && s.word('LOADING')) s.paged = s.byte('IN');
    if (s.ticks === t) { result.lost++; result.silent[`loading ${s.word('LOADING')}, mask ${s.word('LOADMASK')}, wish ${s.word('WISH')}, level ${s.byte('HLEVEL')}, steps ${result.steps}, pc ${(nes.state?.pc ?? nes.pc)?.toString(16)}, interrupts ${s.vblank === from ? 0 : 1}, cycles since ${nes.cycles - s.vblank}`] = 1; }
  };
  return s;
}
// Follows a level: compares each step and each picture
function follow(s, seed, level, g, progress) {
  const { nes, sym } = s, what = `seed ${seed} level ${level}`, m = s.fresh, look = shownLook(g), play = game(g, seed, level, { ...progress, ...carriedGear(s), kaliPunish: s.byte('KALI_SEEN'), favor: s16(s.word('KALI_FAVOR')) / 2, kaliGift: s.byte('KALI_GIFT'), bombs: s.byte('BOMBS'), ropes: s.byte('ROPES'), money: bag(s).money, arrows: s.byte('IG_ARROWS') }), h = play.w.hero;
  for (let i = 0; i < COLS * ROWS; i++) assert.equal(m[0x910 + i], look[i], `${what}: LOOK at ${i % COLS},${i / COLS | 0}; wanted ${s.byte('WANTED')}, state ${JSON.stringify(progress)}; written: ${s.spied.slice(-12).join(', ')}`);
  m.set(g.look, 0x910);
  assert.equal(compareLevel(g, m), undefined, what);
  assert.equal(s.byte('H_ROPECOUNT'), 0, 'ropes at the start of a level');
  const variant = g.flags.dark ? 2 : SHOPS.indexOf(g.flags.shop) > 0 ? 0 : g.flags.altar ? 1 : -1;
  const colours = Buffer.from(level <= 4 && variant >= 0 ? levelVariants.subarray(variant * 32, (variant + 1) * 32) : pal);
  // The statue's head is a sprite: with an altar in the level its blue is the teal of
  // the wall. The Ice Caves and the City of Gold (brown stone at 9) have blue walls.
  // A graveyard has the teal skin and the dark red clothes of the zombies.
  if (level >= 5 && level <= 8 && g.flags.cemetery) { colours[21] = 0x1C; colours[29] = 0x06; }
  if (g.flags.altar && !(level >= 9 && level <= 12) && colours[9] !== 0x17) colours[21] = 0x0C;
  useSolidTiles(colours[21] === 0x0C || colours[21] === 0x1C ? level - 1 >> 2 : 0);
  if (g.state.isTunnelMan) {
    colours.set(TUNNEL_PALETTE.slice(1), 17);
    if (level >= 9 && level <= 12) colours[25] = TUNNEL_ICE_HEAD[1];
  }
  if (g.state.isDamsel) colours.set(DAMSEL_PALETTE.slice(1), 29);
  result.levels++; result.dark += +!!g.flags.dark;
  h.hp = s.byte('LIFE'); play.bar = baseHud(h.hp, bag(s), play.w.equipment, gearLine(gearTiles(play.w, seed)), level);
  const shop = play.w.path.flat().findIndex(p => p === 4 || p === 5);
  const says = play.says = Says.create({ w: play.w, level, dark: g.flags.dark, pit: g.flags.snakePit, cemetery: g.flags.cemetery, lake: g.flags.lake, market: g.flags.blackMarket, prayers: g.flags.sacrificePit, yeti: g.flags.yetiLair, alien: g.flags.alienCraft, city: g.flags.cityOfGold, shop: { room: shop, type: SHOPS.indexOf(g.flags.shop) } });
  // the console's creatures, in the order of their steps; the slot is where one lies, which only the order of drawing needs
  const O = f => sym[f] - 0x6000, field = (f, i) => sym[f] < 0x2000 ? nes.ram[sym[f] + i] : nes.prgRam[O(f) + i], wide = (l, i) => s16(field(l + 'L', i) | field(l + 'H', i) << 8);
  const order = () => Array.from({ length: nes.prgRam[0x10D8] }, (_, i) => nes.prgRam[0x1030 + i]);
  const mem = a => nes.prgRam[a - 0x6000], itemOrderHas = i => { for (let k = s.byte('IG_COUNT'); k--;) if (mem(sym.IG_ORDER + k) === i) return true; }, turned = i => typeName(field('OTYPE', i)) === 'diamond' && !(field('OFL', i) & 16), itemOrder = () => Array.from({ length: s.byte('IG_COUNT') }, (_, i) => mem(sym.IG_ORDER + i)).filter(i => field('OTYPE', i) || !s.byte('CARRY'))   // what he takes along is gone at once
    .concat(Array.from({ length: 64 }, (_, i) => i).filter(i => ['skull', 'shotgun', 'goldNugget', 'emeraldBig', 'sapphireBig', 'rubyBig', 'paste'].includes(typeName(field('OTYPE', i))) && !(field('OFL', i) & 18) && field('OSOURCE', i) === 255 && !itemOrderHas(i)).reverse())   // a skeleton, a shopkeeper or a giant spider died in MOBS-STEP: the items' code lists what is left in the next step
    .sort((a, b) => turned(a) - turned(b));                                // a gem that the ghost touched counts as new, made behind all else: IG_RECONCILE_DIAMONDS moves it to the end in the next step
  // those that the console has woken: the others are far away and have not moved
  const present = () => { const known = new Set(itemOrder().map(i => field('OSOURCE', i))); return play.items().filter(o => o.source === undefined || o.source === 255 || known.has(o.source)); };
  play.slot = o => {
    if (!isMob(o)) return itemOrder()[present().indexOf(o)];
    if (o.source !== 255) { for (let i = 0; i < 64; i++) if (field('OTYPE', i) && field('OSOURCE', i) === o.source) return i; return; }
    return order().filter(i => field('OSOURCE', i) === 255)[play.mobs().filter(p => p.source === 255).indexOf(o)];
  };
  const creature = i => ({ type: ALIVE[field('OTYPE', i)], x: wide('OX', i), y: wide('OY', i), vx: wide('OVX', i), vy: wide('OVY', i), status: field('OXF', i), counter: field('OTIMERL', i),
    facing: field('OFACE', i) ? 1 : -1, hp: field('OHP', i) << 24 >> 24, active: !!(field('OFL', i) & 1), source: field('OSOURCE', i) });
  let steps = 0;
  const here = () => `${what} step ${steps}`;
  const thingsNow = () => itemOrder().map(i => `${typeName(field("OTYPE", i))}/${i} ${wide("OX", i)},${wide("OY", i)} OFL ${field("OFL", i)} OSTATUS ${field("OSTATUS", i)}`).join("; ");
  // OVERLAY: which things the console shows as part of the background. It may only do so where the picture of the cell shows the thing at its place.
  play.lying = () => {
    const out = new Set(), all = present();
    play.covered = [];
    itemOrder().forEach((slot, i) => {
      if (!(field('OFL', slot) & 4)) return;
      const o = all[i], col = field('REST_COL', slot) & 63, row = field('REST_ROW', slot) & 63, cell = row * COLS + col, t = things[THING[o?.type]];
      if (!o || o.type !== typeName(field("OTYPE", slot)) || o.x !== wide("OX", slot)) return;   // the list of things differs: said later
      assert(!o.vx && !o.vy && !o.held && !o.buried && o.x === col * 16 + t?.dx && o.y === row * 16 + t?.dy, `${o.vx},${o.vy} ${o.held} ${o.buried} slot ${slot} source ${o.source} ${field("OSOURCE", slot)} ${wide("OX", slot)},${wide("OY", slot)} ${here()}: ${o.type} at ${o.x},${o.y} is shown in cell ${col},${row}; its speed there ${field("OVXL", slot)},${field("OVXH", slot)},${field("OVYL", slot)},${field("OVYH", slot)}; hero ${h.x},${h.y}, put ${s.sincePut} steps ago; explosions ${play.items().filter(o => o.type === "explosion").map(o => [o.x, o.y, o.frame])}`);
      assert.equal(field('REST_NEWLOOK', slot), rest[THING[o.type]], `${here()}: look of ${o.type} in slot ${slot} at ${col},${row}; written: ${s.spied.slice(-12).join(', ')}`);
      const over = play.blocks.find(t => !t.sprite && t.cell === cell);     // a push block stands before it
      assert.equal(field('REST_OLDLOOK', slot), over ? over.under : play.look[cell], `${here()}: look under ${o.type} at ${col},${row}`);
      out.add(o); if (!over) play.covered.push([cell, rest[THING[o.type]]]);
    });
    result.rests += out.size; result.things += all.length;
    return out;
  };
  const attached = o => { if (!o.attachedId) return -1; const p = play.w.objects.find(p => p.id === o.attachedId && !p.dead); return p ? play.slot(p) : 254; };
  const fresh = new Set();                                                 // listed after its place in the step had gone by: the console looks whether it is in a wall when its own first step comes, the next one
  const expected = o => o.type === 'ropeTop' ? { type: 'rope', x: o.x, y: o.y + 8 * o.count, count: o.count, vx: 0, vy: 0, held: false } : ({ ...(o.type === 'ropeEnd' ? { count: o.count } : o.type === 'explosion' ? { frame: o.frame, cursor: o.terrainCursor || 0, wait: o.blastWait || 0 } : o.type === 'bomb' ? { fuse: o.fuse ?? 0, sticky: !!o.sticky, attached: attached(o) } : {}), type: o.type, x: o.x, y: o.y, vx: o.vx || 0, vy: o.vy || 0, held: !!o.held, age: o.age & 65535, ...(o.type === 'explosion' ? {} : { safe: o.safe || 0 }), buried: !!o.buried || fresh.has(o), stuck: !!o.stuck,
    ...(o.type === 'chest' ? { open: !!o.open } : o.type === 'dice' ? { face: o.die, rolls: +!!o.rolled + 2 * !!o.rolling } : {}), ...(o.type === 'bow' ? { empty: !o.new } : {}), ...(o.type === 'ankh' || THING[o.type] >= THING.paste && THING[o.type] <= THING.paraPickup ? { price: o.prize ? o.cost ? 2 : 3 : o.cost ? 1 : 0 } : {}) });
  const actual = i => ({ count: field('OFRAME', i), frame: field('OFRAME', i), cursor: field('OTIMERL', i), wait: field('OANIM', i), fuse: wide('OTIMER', i), sticky: !!(field('OFL', i) & 64), attached: field('OANIM', i) - 1, type: typeName(field('OTYPE', i)), x: wide('OX', i), y: wide('OY', i), vx: wide('OVX', i), vy: wide('OVY', i), held: !!field('OHOLDER', i), age: field('OFL', i) & 16 ? s.word('H_TIME') - (field('OXF', i) | field('OYF', i) << 8) & 65535 : 0, safe: field('OEXTRA', i),
    open: field('OFRAME', i) === 1, face: field('OANIM', i), rolls: field('OFRAME', i), price: field('OANIM', i), empty: field('OFRAME', i) === 1, buried: !!(field('OFL', i) & 32), stuck: typeName(field('OTYPE', i)) === 'arrow' && !!field('OFRAME', i) });
  const waiting = () => { // loot that has no slot yet
    const out = [], end = s.byte('IG_DEBRIS_TAIL'), limit = s.byte('IG_QUEUE_LIMIT');
    for (let i = s.byte('IG_DEBRIS_HEAD'); i !== end; i = (i + 1) % limit) { const a = sym.IG_QUEUE_TOP - i * 8, b = Array.from({ length: 8 }, (_, k) => mem(a + k));
      if (b[0]) { out.push([typeName(b[0]), s16(b[1] | b[2] << 8), s16(b[3] | b[4] << 8), signed(b[5]), signed(b[6])]); continue; }
      let x = b[4] | b[5] << 8, w = b[6] | b[7] << 8;                        // the rest of a brick with gold: its random numbers are drawn when a piece gets a slot
      const roll = k => { x = (x ^ x << 7) & 65535; x ^= x >>> 9; x = (x ^ x << 8) & 65535; w = w + 0x6487 & 65535; return Math.floor((x + w & 65535) * k / 65536); }, n = b[1] & 15;
      for (let j = 0; j < n; j++) out.push([j === n - 1 && b[1] & 16 ? 'goldNugget' : 'goldChunk', b[2] * 16 + 8 + roll(5) - roll(5), b[3] * 16 + 8 + roll(5) - roll(5), roll(4) - roll(4), 2 + roll(3)]); }
    return out;
  };
  // a thing far away is asleep: for the console its life begins when it wakes, which only a gem feels, as it cannot be taken for 20 steps
  let listed = new Map();                                                       // creatures loaded before the things move in this step
  s.loaded = () => { listed = new Map(order().map(i => [field('OSOURCE', i), i])); };
  play.w.missed = p => {                                                       // see compiler/game-link.js
    if (p.active || (p.source ?? 255) === 255) return false;                   // what was made in this step is loaded
    const { viewX: x, viewY: y } = play.w, far = s.sincePut > 12;                // a thing may also fly into one that sleeps outside the picture: the console looks only at those that are loaded
    if (listed.has(p.source) || far && p.x < x + 320 && p.x + 16 > x && p.y < y + 240 && p.y + 16 > y) return false;
    result[far ? 'outside' : 'missed']++; return true;
  };
  s.about = () => { // for COSTS: a line for each step
    const blast = play.w.objects.filter(o => o.type === 'explosion').length, fuse = play.w.objects.filter(o => o.type === 'bomb' && o.fuse).length, free = o => (o.vx || o.vy) && o.category !== 'creature' && !o.held;
    return `${blast ? 'blast' : fuse ? 'fuse' : 'none'} ${blast} ${fuse} ${play.items().filter(free).length} ${play.mobs().filter(o => o.active).length} ${s.byte('SHOWN')} ${s.byte('AWAKE')} ${s.byte('BALLS') ? 'ball' : '-'}`; };
  // The free slots as the ROM's things begin their step, less what the reference has made since: the last one may be taken in this very step, and one that a creature leaves comes too late for a trap.
  const slotsFree = () => Array.from({ length: 64 }, (_, i) => field('OTYPE', i)).filter(t => !t).length;
  let freeBefore = 0, objectsBefore = 0, gone = [];
  // A full pool may leave an authored item waiting even inside the wake window.
  play.itemWakeHasRoom = first => (first ? slotsFree() : freeBefore) > 0;
  const sightRoom = [];
  s.lookout = slot => sightRoom.push({ x: wide('OX', slot), y: wide('OY', slot), room: slotsFree() > 0 });
  const gaveBack = o => o.turn !== undefined && o.source !== undefined && o.source !== 255 && !s.byte('CREATED', o.source) && s.byte('MODE') !== 1 && !s.word('LOADING');   // also while his body lies there: the level goes on
  s.acts = () => { sightRoom.length = 0; freeBefore = slotsFree(); result.slots = Math.max(result.slots, 64 - freeBefore); gone = play.items().filter(gaveBack); };   // a blast of this same step may wake it again
  play.w.hasSlot = () => play.w.objects.slice(objectsBefore).filter(o => o.type !== 'rope' && o.type !== 'ropeTop' && o.type !== 'spears').length < freeBefore;   // a spear is an age in its trap's table, TROW of area-cells.fth
  // what a creature makes in its own step finds no slot either when all 64 are in use: a shopkeeper's bullets, looks, magma. MALLOC of mobs-big.fth
  const makeOne = play.w.spawn, BRIEF = new Set(['sight', 'bullet', 'webBall', 'alien', 'alienEject', 'laser', 'ufoCrash', 'psychicWave', 'psychicWaveP', 'magma', 'fly']);
  play.w.spawn = (type, x, y, props) => {
    if (!BRIEF.has(type) || !steps) return makeOne(type, x, y, props);
    const i = type === 'sight' ? sightRoom.findIndex(p => p.x === x && p.y === y) : -1;
    const room = i < 0 ? play.w.hasSlot() : sightRoom.splice(i, 1)[0].room;
    if (room) return makeOne(type, x, y, props);
    result.noRoom++;
    return { type, x, y, vx: 0, vy: 0, ...props, dead: true };
  };
  // What a blast wakes can come into the console's list behind the new explosion, if another explosion looks for creatures later in the same step: then it has its turn after it here too
  const begins = o => { o.turn = play.turn(); o.home ??= o.x + ',' + o.y; if (steps) { o.age = 0; if (o.collectDelay !== undefined) o.collectDelay = 20; } };
  let listedBefore = new Set();
  play.wake = () => {
    const list = itemOrder(), id = i => i + '/' + field('OTYPE', i); let made = false; play.behind = []; fresh.clear();
    for (const o of play.items()) if (gone.includes(o) || gaveBack(o)) {   // slots ran short, IG_GIVE_BACK of item-native.fth: only what is still in its wall, unseen and unmoved. Its life begins anew when it wakes
      const x = o.x - s.word('LOGICX'), y = o.y - s.word('LOGICY');
      assert(o.buried && !o.held && !o.vx && !o.vy && o.home === o.x + ',' + o.y && !(x >= -16 && x < 336 && y >= -16 && y < 256), `${here()}: ${o.type} ${o.x},${o.y} gave its slot back; buried ${o.buried}, first ${o.home}, view ${s.word('LOGICX')},${s.word('LOGICY')}`);
      delete o.turn; result.back++;
    }
    gone = [];
    for (const i of list) {
      const source = field('OSOURCE', i), o = source !== 255 && play.items().find(o => o.source === source);
      if (source === 255 && typeName(field('OTYPE', i)) === 'explosion' && !listedBefore.has(id(i))) made = true;
      if (!o || o.turn !== undefined) continue;
      if (made && steps) play.behind.push(o); else begins(o);
    }
    listedBefore = new Set(list.map(id));
  };
  play.wakeBehind = () => { for (const o of play.behind.splice(0)) if (o.turn === undefined) { begins(o); fresh.add(o); result.behind++; } };
  // Is the light where the original has it (oScreen.gml:225-299)? The picture is compared with what the ROM itself calls lit; here that is held against the
  // reference's things. A tile well inside of a circle has to be lit and one far outside of all has to be dark, once the light had pieces of work enough to follow.
  const wrong = new Uint16Array(84 * 68), unseen = new Uint16Array(84 * 68), queued = new Uint16Array(84 * 68), LAMPS = [THING.lamp, THING.lampRed], lamps = [], born = new Map();
  for (let i = 0; g.things[i]; i += 4) if (LAMPS.includes(g.things[i])) lamps.push([g.things[i + 1], g.things[i + 2]]);
  const firstLights = lamps.length + play.items().filter(o => o.type === 'flareCrate').length;
  const templeSources = [];
  if (level >= 13 && level <= 15) {
    const lavaEdge = k => k === KIND.lavaTop || k === KIND.lavaSpurt;
    let admitted = firstLights + g.kind.filter(k => k === KIND.arrowLeft || k === KIND.arrowRight).length;
    const trap = (k, i) => k === KIND.spearTop && g.look[i] === names.sSpearTrapLit || k === KIND.smashTrap && g.look[i] === names.sSmashTrapLit;
    const edge = (k, i) => lavaEdge(k) && (!(i % COLS & 1) || !lavaEdge(g.kind[i - 1]));
    for (const [pick, penalty] of [[trap, 48], [edge, 0]]) {
      for (let i = 0; i < g.kind.length && admitted < 12; i++) {
        if (!pick(g.kind[i], i)) continue;
        admitted++;
        templeSources.push([i, penalty]);
      }
    }
  }
  const lightState = () => { const at = (a, n) => [...nes.prgRam.slice(a - 0x8000, a - 0x8000 + n)]; return `wanted ${at(0xD704, 9)}, active ${at(0xD70D, 9)}, pending ${at(0xD716, 3)}, settled ${at(0xD719, 3)}, things ${at(0xD3E0, 3)}, lamps ${at(0xD722, 1)}: ${at(0xD6B4, 48)}, to ${at(0xD6E4, 16)}, kinds ${at(0xD3C0, 16)}, of ${at(0xD3D0, 16)}`; };
  s.checkLight = () => {
    if (!s.lit) { wrong.fill(0); queued.fill(0); unseen.fill(0); return; }
    const w = play.w, given = w.paused || s.byte('MODE') === 1 ? 0 : s.byte('GIVEN'), list = [], add = (x, y, sure, most) => list.push([x / 8, y / 8, sure / 8, most / 8]);   // sure, most: radius in pixels
    let near = 1e9; const nearest = (x, y, half, more = 0) => { const dx = Math.max(0, Math.abs(x - h.x) - half), dy = Math.max(0, Math.abs(y - h.y) - half); near = Math.min(near, Math.hypot(dx, dy) + more); };
    for (const [c, r] of lamps) if (w.kind[(r - 1) * COLS + c] !== KIND.empty) { add(c * 16 + 8, r * 16 + 8, 84, 104); nearest(c * 16 + 8, r * 16 + 8, 8); }
    let traps = 0; for (let i = 0; i < COLS * ROWS; i++) if ((w.kind[i] === KIND.arrowLeft || w.kind[i] === KIND.arrowRight)) { const x = i % COLS * 16 + 8, y = (i / COLS | 0) * 16 + 8; traps++; add(x, y, firstLights + traps > 12 || g.kind[i] !== w.kind[i] ? 0 : 20, 44); if (firstLights + traps <= 12) nearest(x, y, 8, 48); }
    // oScreen.gml 286–301: 32-pixel lights around these traps and the lava. Lamps and arrows have first use of the static slots.
    for (const [i, penalty] of templeSources) {
      if (w.kind[i] !== g.kind[i]) continue;
      const x = i % COLS * 16 + 8, y = (i / COLS | 0) * 16 + 8;
      add(x, y, 20, 44);
      nearest(x, y, 8, penalty);
    }
    for (const trap of w.traps ?? []) if (trap.type === 'smashTrapLit' && !trap.dead && !trap.rests) add(trap.x + 8, trap.y + 8, 0, 44);
    const moves = play.w.objects.filter(o => !o.dead && GLOWS.includes(o.type) && o !== w.held), full = firstLights + traps + moves.length > 12 || moves.length > 2;
    for (const o of moves) { const d = o.type === 'ghost' ? 16 : 0, up = o.type === 'lampItem' ? 4 : 0, was = born.get(o), n = was && was[0] === o.x >> 3 && was[1] === o.y >> 3 ? was[2] + (given > 0) : !was && o.type === 'flareCrate' && steps < 2 ? 99 : 0; born.set(o, [o.x >> 3, o.y >> 3, n]);
      add(o.x + d, o.y + d - up, full ? 0 : /^(flare|lamp)/.test(o.type) && n > 60 ? 84 : 20, o.type === 'ghost' ? 72 : 110);
      if (o.type === 'explosion') { const i = o.frame ?? 0; nearest(o.x, o.y, 4 + (i <= 3 ? i * 16 : 0), i > 3 ? (i - 3) * 16 : 0); } else if (o.type !== 'ghost') nearest(o.x, o.y, 4); }
    if (w.held && ['flare', 'flareCrate', 'lampItem'].includes(w.held.type)) near = 0;
    const r = 96 - 64 * Math.min(.9, near / 160); add(h.x, h.y, Math.min(r, 56) - 14, Math.min(r, 56) + 14);
    const got = nes.prgRam[0x5706];
    // The lamps wait in a row and change by a ring at a time: what is lit or dark because one of them is still waiting may take longer, and is counted by itself.
    const waits = []; for (let i = 0; i < nes.prgRam[0x5722]; i++) { const [cx, cy, now] = nes.prgRam.slice(0x56B4 + 3 * i, 0x56B7 + 3 * i), to = nes.prgRam[0x56E4 + i]; if (now !== to) waits.push([cx, cy, Math.max(now, to) + 1.5]); }
    for (let y = 0; y < 68; y++) for (let x = 0; x < 84; x++) {
      let sure = false, may = false;
      for (const [cx, cy, a, b] of list) { const d = (x + .5 - cx) ** 2 + (y + .5 - cy) ** 2; if (d < b * b) { may = true; if (d < a * a) { sure = true; break; } } }
      const i = y * 84 + x, lit = s.lit(x, y);
      if (sure && !lit || !may && lit) { const kind = waits.some(([cx, cy, r]) => (x + .5 - cx) ** 2 + (y + .5 - cy) ** 2 < r * r) ? 'lampLag' : x * 8 + 8 <= play.x || x * 8 >= play.x + 256 || y * 8 + 8 <= play.y || y * 8 >= play.y + 207 ? 'awayLag' : 'lightLag', count = kind === 'lampLag' ? queued : kind === 'awayLag' ? unseen : wrong; count[i] += given; if (count[i] > result[kind]) result[kind] = count[i]; if (count[i] > (kind === 'lightLag' ? 120 : 900)) throw Error(`${here()}: light at ${x},${y} is ${lit}, the original's ${sure}; hero ${h.x},${h.y} radius ${r | 0} got ${got}; ${lightState()}; lights ${JSON.stringify(list.map(l => l.map(v => Math.round(v * 10) / 10)))}`); } else wrong[i] = queued[i] = unseen[i] = 0;
    }
  };
  const turnOf = o => isMob(o) ? 1e9 : o.type === "arrowTrap" ? -1 : o.turn ?? 1e8;           // the traps look first, as in the reference
  play.wake(); play.w.objects.sort((a, b) => turnOf(a) - turnOf(b));
  play.base = play.bar.money;
  play.hudHeart = level <= 4 && !s.byte('TALKPOS');
  play.light = s.light; play.layerBudget = () => s.byte('HERO_LAYER_BUDGET');
  const coloursHaveTime = () => s.byte('COLOUR_SCRATCH', 34) < 2;
  play.colours = coloursHaveTime(); // VIEW has already drawn the first sprite list.
  play.show(true); play.paint();
  assert(play.covered.length || !play.items().some(o => { const t = things[THING[o.type]]; return t && o.type !== 'skull' && rest[t.id] && o.turn !== undefined && !o.buried && !o.held && o.x === (o.x >> 4) * 16 + t.dx && play.w.map.point(o.x, o.y + (o.bottom ?? 8)) && !g.kind[(o.y >> 4) * COLS + (o.x >> 4)]
    && g.kind[(o.y + (o.bottom ?? 8) >> 4) * COLS + (o.x >> 4)] !== KIND.pushBlock; }), what + ': nothing lies still at the start: ' + itemOrder().map(i => `${typeName(field('OTYPE', i))}/${i} ${wide('OX', i)},${wide('OY', i)} OFL ${field('OFL', i)} OSTATUS ${field('OSTATUS', i)}`).join(', '));
  let alive = play.mobs().length, shown = play.picture(), next = null, drew = false, seen = { x: -1, y: -1 };
  s.particles = []; s.rubbleCalls = 0;
  let queuedSticky;
  s.sticky = () => { queuedSticky = !!play.w.equipment.paste; };
  const stop = play.stop = () => { s.particles = null; s.eye = s.nmi = s.before = s.sent = s.step = s.acts = s.lookout = s.sticky = s.relight = null; };
  play.light = s.light; s.relit = s.blackSeen = false; s.paged = undefined;
  Object.assign(play, { seed, level, g, steps: () => steps, shift: () => s.byte('SHAKE_DELTA') << 24 >> 24 });   // how far the picture shakes is the engine's, how long is ours
  s.shakes = () => { if (play.w.shake) { play.w.shake--; result.scenes['shaking steps'] = (result.scenes['shaking steps'] ?? 0) + 1; } };
  const drawPicture = pictureRenderer(colours);
  let publishedRaster;
  const restPicture = () => {
    play.restHidden = undefined;
    play.restRaster = undefined;
    if (level > 4 || sym.REST_RASTER === undefined || s.byte('REST_RASTER') === 0) return;
    assert.equal(s.byte('REST_RASTER'), 1, `${here()}: background return was not prepared`);
    assert(!g.flags.dark && !s.byte('L_ENABLED'), `${here()}: resting picture in darkness`);
    const slot = s.byte('REST_TILE_SLOT'), x = wide('OX',slot), y = wide('OY',slot);
    const col = x >> 4, row = y >> 4, cell = row * COLS + col;
    assert.equal(s.byte('REST_TILE_COL'), col*2, `${here()}: wrong resting column`);
    assert.equal(s.byte('REST_TILE_ROW'), row*2+1, `${here()}: wrong resting row`);
    assert.equal(s.byte('REST_TILE_READY'), 1, `${here()}: incomplete resting picture`);
    const jar = field('OTYPE',slot) === THING.jar;
    const type = jar ? 'jar' : 'spiderHang';
    const actor = (jar ? play.items() : play.mobs()).find(o => o.type === type && o.x === x && o.y === y && !o.dead && !o.held && !o.buried && !o.vx && !o.vy);
    assert(actor, `${here()}: no resting ${type} at ${x},${y}`);
    const look = play.lookNow()[cell];
    assert.equal(play.w.kind[cell], jar ? KIND.ladder : KIND.empty);
    if (jar) {
      assert.equal(look, names.sLadder);
      assert.equal(x & 15, 8);
      assert.equal(y & 15, 10);
    } else {
      assert.equal(field('OTYPE',slot), THING.spiderHang);
      assert(backdrop.includes(look));
      assert.equal((x | y) & 15, 0);
    }
    const sameActor = publishedRaster && publishedRaster.actor === actor && publishedRaster.col === col && publishedRaster.row === row;
    if (sameActor) {
      result.scenes[`resting ${type} as tiles`] = (result.scenes[`resting ${type} as tiles`] ?? 0) + 1;
      play.restHidden = actor;
      play.restRaster = publishedRaster;
      return;
    }
    assert(!s.byte('BOOMS') && !s.word('WISH') && !s.byte('ROPESEEN'), `${here()}: new background during a blast, rope or relight`);
    result.scenes[`installing ${type}`] = (result.scenes[`installing ${type}`] ?? 0) + 1;
    const pose = jar ? play.itemSprite(actor, false) : actor.picture;
    const pixels = dotsOf(pose.page, pose.frame, pose.flip);
    const ink = new Int8Array(256).fill(jar ? -1 : 0);
    const palette = jar ? table[1024 + look] >> 6 : 2;
    const offered = [0, 1, 2, 3].map(i => i ? 4*palette+i : 0);
    const distance = (a,b) => [0,8,16].reduce((n,shift) => n + ((createNes.PALETTE[a] >> shift & 255) - (createNes.PALETTE[b] >> shift & 255)) ** 2,0);
    for (let i = 0; i < pixels.length; i += 6) {
      const ax = (x & 15) + pixels[i], ay = (y & 15) + pixels[i+1], source = pixels[i+2];
      assert(ax >= 0 && ax < 16 && ay >= 0 && ay < 16, `${here()}: rest graphic extends past one cell`);
      const colour = colours[source];
      let dot = offered.find(p => colours[p] === colour);
      if (jar) assert.notEqual(dot, undefined, `${here()}: jar ink has no exact background equivalent`);
      else if (dot === undefined) dot = offered.slice(1).reduce((a,b) => distance(colour,colours[a]) <= distance(colour,colours[b]) ? a : b);
      ink[ay*16+ax] = dot;
    }
    play.restRaster = { actor, col, row, ink, palette };
  };
  s.relight = () => {
    queued.fill(0); unseen.fill(0);                                             // the lamps outside of the picture begin again, as in a new level
    // oScreen.gml:225-269 removes darkness on death. Offer the same poses under the new light,
    // including sprites formerly hidden by the light mask. The first bright frame still compares every dot.
    publishedRaster = play.restRaster = play.restHidden = undefined;
    const offered = play.paint(false);
    if (shown) {
      // RELIGHT drew and admitted the fix-ups again. The previous stage's
      // colour budget only applied to the old lighting.
      const relit = { ...shown, colours: coloursHaveTime(), lit: play.lit, raster: undefined };
      shown = { ...relit, ...windowed(relit, offered) };
    }
  };
  s.eye = () => {
    if (s.relit && !s.blackSeen) { s.blackSeen = true; return; }                  // the last black one
    if (s.relit) { s.blackSeen = false; const way = nes.ram[0x5FE] ? 'black for, dark' : 'black for, dead'; result.scenes[way] = Math.max(result.scenes[way] ?? 0, Math.round((nes.cycles - s.relit) / 29780.5)); s.relit = false; }
    if (!shown) { result.skipped++; return; }
    const picture = drawPicture(shown);
    const shade = sym.LEVEL_SHADE_AMOUNT === undefined ? 0 : s.byte('LEVEL_SHADE_AMOUNT');
    // The renderer can reuse its undimmed picture across several NES frames.
    const dimmed = shade ? picture.map(pixel => {
      const colour = (pixel & 63) - shade;
      return (pixel & ~63) | (colour < 0 ? 15 : colour);
    }) : picture;
    same(nes, () => `${here()} camera ${shown.x},${shown.y}; the console's list ${Array.from({ length: Math.min(48, s.byte('SHOWN')) }, (_, i) => { const n = nes.ram[i] & 63; return `${n}:${creature(n).type}@${creature(n).x},${creature(n).y}/${field('CPIC', n)}`; }).join(' ')}; BLINK ${s.byte('BLINK')}, hearts ${s.byte('H_HP')}, safe for ${s.byte('H_INVINCIBLE')}, reference ${play.w.hero.hp}, ${play.w.hero.invincible}; small pictures ${[0, 1, 2, 3, 4, 5, 6, 7].map(i => ['EFF_T', 'EFF_A', 'EFF_XL', 'EFF_XH', 'EFF_YL', 'EFF_YH'].map(n => s.byte(n, i)))}, reference ${JSON.stringify(play.rare.effects)}; things ${thingsNow()}; wanted ${JSON.stringify(shown.sprites)}`, dimmed);
    s.film?.picture(shown.step, dimmed);
    result.moving += shown.x !== seen.x || shown.y !== seen.y; result.blocks += shown.sprites.length > 1; seen = shown;
  };
  s.nmi = ready => {
    if (s.byte('HUDGO') && s.byte('HUDLEN')) { // letters go with the first half of a step, or in a late picture just before it; never with rows
      // MAY-WRITE can arm the HUD before SEND_STAGE publishes READY.
      const hudOnly = ready === 0 && !(s.byte('PEND') & 0x14);
      assert(!(ready & 0x14) && (ready & 0x40 || hudOnly), 'letters at the wrong time');
      const at = s.byte('HUDAT'), length = s.byte('HUDLEN'), attr = s.byte('HUDAT', 1) === 0x23;
      const update = (name, start, value) => {
        const data = [...play.bar[name]];
        value.slice(start, start + length).forEach((expected, i) => {
          assert.notEqual(data[start + i], expected, 'unchanged HUD cell was queued');
          data[start + i] = expected;
        });
        play.bar[name] = data;
      };
      const gearNow = () => gearLine(play.said.gear, s.byte('HUD_ROLL'));
      if (attr && at >= 0xC5 && at <= 0xC7) {
        const start = Math.max(0, (at - 0xC5) * 2 - 1), end = (at + length - 0xC5) * 2 - 1;
        const inks = gearInks(gearNow(), level);
        play.bar.gearInks = play.bar.gearInks.map((ink, i) => i >= start && i < end ? inks[i] : ink);
      } else if (!attr && (at === 0x26 || at === 0x46)) {
        assert.equal(length, 2);
        const row = at >> 6;
        const sticky = queuedSticky ?? play.said.sticky;
        queuedSticky = undefined;
        assert.notEqual(play.bar.sticky[row], sticky, 'unchanged bomb was queued');
        play.bar.sticky = play.bar.sticky.map((v, i) => i === row ? sticky : v);
      } else if (!attr && at >= 0x37 && at + length <= 0x3F) {
        update('gear', at - 0x37, gearNow());
      } else if (!attr && at >= 0x30 && at + length <= 0x37) {
        play.bar.pending ??= ' '.repeat(7);
        update('pending', at - 0x30, [...play.said.pending]);
        play.bar.pending = play.bar.pending.join('');
      } else {
        const piece = { 0xC0: 0, 0x21: 1, 0x30: 2, 0x41: 3, 0x50: 4 }[s.byte('HUDAT')], what = piece !== undefined && s.byte('HUDLEN') === (piece ? 15 : 8) ? 'says' : { 0x44: 'hp', 0x48: 'bombs', 0x4C: 'ropes', 0x28: 'mode', 0x2C: 'mode', 0x50: 'money', 0x57: 'paused' }[s.byte('HUDAT')];
        assert.equal({ hp: 2, bombs: 2, ropes: 2, mode: 1, money: 6, paused: 8, says: piece ? 15 : 8 }[what], s.byte('HUDLEN'));
        if (what === 'says') {
          const now = play.said.says, key = now && now.id + ',' + now.n, back = play.back !== undefined && play.back === key;   // once the status bar began to come back in a pause, all of it does, before the same text comes again
          const t = now && !play.said.paused && !back ? Says.textOf(now, seed) : null;
          if (!t && piece) play.back = key; else play.back = undefined;
          play.bar.says = play.bar.says.with(piece, t);
          if (!t && !piece) play.bar.gearInks = gearInks([], level);
          if (!t && piece === 1) { play.bar.mode = 0; play.bar.sticky = [false, play.bar.sticky[1]]; }
          if (!t && piece === 2) { play.bar.gear = Array(8).fill(32); play.bar.pending = ' '.repeat(7); }
          if (!t && piece === 3) play.bar.sticky = [play.bar.sticky[0], false]; if (!t && piece === 3) for (const n of ['hp', 'bombs', 'ropes']) play.bar[n] = ''; if (!t && piece === 4) { play.bar.money = ''; play.shownPause = null; }   // the money begins at 2050, where the last piece does
        } else if (what === 'paused') play.shownPause = play.said.paused; else if (what === 'mode') { const old = play.bar.mode, m = old || play.said.mode; assert.equal(s.byte('HUDAT'), 0x24 + 4 * m, `the mark for B, seed ${seed} level ${level} step ${steps}`); play.bar.mode = old ? 0 : m; } else play.bar[what] = play.said[what];
      }
      if (shown) shown = { ...shown, ...play.bar, paused: play.shownPause === null ? null : !!play.shownPause };
      if (next) next = { ...next, ...play.bar, paused: play.shownPause === null ? null : !!play.shownPause };
    }
    if (ready & 0x80 && next) { publishedRaster = next.raster; shown = nes.ram[sym.QCOUNT] ? null : next; next = null; }
  };
  s.before = () => play.place?.();
  s.sent = () => {
    if (!drew) return;
    drew = false;
    // SAY_CHANGES prepares the HUD before DRAW-SPRITES seals this OAM list.
    play.hudHeart = level <= 4 && !s.byte('TALKPOS');
    // Timing supplies the budget. The reference still chooses every admitted span.
    play.colours = coloursHaveTime();
    for (const particle of s.particles) play.addParticle(particle); // a flare emits during TURN_THINGS
    s.particles = [];
    restPicture();
    play.paint();
    next = { ...play.picture(), paused: play.shownPause === null ? null : !!play.shownPause, step: steps };
  };
  s.step = () => {
    if (play.w.exited && play.leaving >= 32 || play.over) return;
    s.sincePut = (s.sincePut ?? 0) + 1;
    const l = nes.ram[sym.LATE]; const more = steps < 2 ? Math.max(0, l - (s.lateSeen ?? 0)) : l - s.lateSeen & 255, lit = play.w.objects.some(o => o.type === 'explosion') ? 'Blast' : play.w.objects.some(o => o.type === 'bomb' && o.fuse) ? 'Fuse' : 'Calm'; if (s.sincePut > 12) { result[lit.toLowerCase() + 'Steps']++; if (more > 0) { s.lateInPlay = (s.lateInPlay ?? 0) + more; result['late' + lit] += more; result.lateMost = Math.max(result.lateMost, more); } } s.lateSeen = l; s.lateAll = steps < 2 ? l : s.lateAll + more;   // the console's counter is a byte: some levels have more

    if (s.paged !== undefined) { play.w.step(play.padWas = s.paged); s.paged = undefined; }   // the page has looked at the pad; it is no step, the view stands still
    const pad = s.byte('IN');
    const bad = (n, got, want) => { throw Error(`${here()} pad ${pad.toString(16)}, ${s.sincePut} after he was put: ${n} is ${got}, reference ${want}; hero ${h.x},${h.y} facing ${h.facing} whip ${h.whipping ? h.whipTimer : '-'} holds ${play.w.held?.type}; blocks ${play.blocks.map((b, i) => `${b.x},${b.y}:${s.byte("BSTAT", i)}`).join(" ")}; moving ${play.items().filter(o => o.vx || o.vy).map(o => `${o.type} ${o.x},${o.y} ${o.vx},${o.vy}`).join(', ')}${s.spied.length ? '; written: ' + s.spied.slice(-12).join(', ') : ''}`); };
    const was = { hp: h.hp, sat: play.mobs().filter(o => o.active && o.type !== 'spiderHang') };
    const objects = play.w.objects;
    let beforeWake, deferred;
    if (s.waitingCreatures.size) {
      for (const source of s.waitingCreatures) if (s.byte('CREATED', source)) s.waitingCreatures.delete(source);
      if (s.waitingCreatures.size) {
        beforeWake = objects.slice();
        deferred = new Set();
        for (let i = objects.length; i--;) {
          const o = objects[i];
          if (!isMob(o) || !s.waitingCreatures.has(o.source)) continue;
          o.active = false;
          deferred.add(o);
          objects.splice(i, 1);
        }
      }
    }
    objectsBefore = play.w.objects.length; play.step(pad); steps++; result.steps++;
    if (deferred?.size) {
      let at = objects.length;
      for (let i = beforeWake.length; i--;) {
        const o = beforeWake[i];
        if (deferred.has(o)) objects.splice(at, 0, o);
        else {
          const found = objects.indexOf(o);
          if (found >= 0) at = found;
        }
      }
    }
    play.crumble(s.byte('EFF_SEEN'), s.particles, s.byte('SPARE'));
    s.particles = []; s.rubbleCalls = 0;
    if (s.sent) for (const i of [4, 5, 6, 7]) { const e = play.effects()[i]; if (bloodDrop(e) && s.byte('EFF_T', i) === e.kind && (s.byte('EFF_XH', i) >> 4) + 1 !== e.drops) bad(`drops in slot ${i}`, (s.byte('EFF_XH', i) >> 4) + 1, e.drops); else if (bloodDrop(e) && e.drops > 1) result.scenes['several drops in one picture'] = (result.scenes['several drops in one picture'] ?? 0) + 1; }
    { // the drops that the creatures shed against those of the reference: the pictures may tell a step or two later
      const w = play.w, off = (s.spilt ?? 0) - (w.bled ?? 0), many = (n, k) => { result.scenes[n] = (result.scenes[n] ?? 0) + k; }, anew = () => { s.spilt = w.bled = s.apart = 0; w.bleeds = []; };
      if (!off) { if (w.bled) many('drops of blood shed as in the reference', w.bled); anew(); }
      else if ((s.apart = (s.apart ?? 0) + 1) > 40) { many(`drops ${off > 0 ? 'too many' : 'missing'}: ${Math.abs(off)} at ${(w.bleeds ?? []).join(', ') || 'none'}`, 1); if (process.env.BLOOD) console.log(`blood ${off}: seed ${seed} level ${level} step ${steps} [${(w.bleeds ?? []).join(', ')}] rom ${(s.spills ?? []).slice(-4).join('; ')}`); anew(); }
    }
    if (s.byte('KAPALA_BLOOD') !== play.w.bloodLevel) bad('Kapala drops', s.byte('KAPALA_BLOOD'), play.w.bloodLevel);
    if ((s.byte('HUD_RELICS') >> 4 & 7) !== Math.ceil(play.w.bloodLevel / 2)) bad('Kapala fill', s.byte('HUD_RELICS') >> 4 & 7, Math.ceil(play.w.bloodLevel / 2));
    if (play.died && play.w.paused) play.died++;                           // his body does not fall on while the game is paused
    if (!play.w.paused) result.states[h.state] = (result.states[h.state] ?? 0) + 1;
    if (h.dead && !play.died) { play.died = steps; result.deaths++; if (h.hp < -50) result[h.vy < 0 ? 'crushed' : 'spiked']++; }
    if (process.env.DBG) { const [sd, lv, f, t] = process.env.DBG.split(',').map(Number); if (seed === sd && level === lv && steps >= f && steps <= t) { console.log(`-- ${steps} free ${slotsFree()} pad ${pad.toString(16)} LATE ${nes.ram[sym.LATE]} hero ${h.x},${h.y} ${h.vx},${h.vy} hp ${h.hp}`); if (process.env.AROUND) { const q = play.w, c = h.x >> 4, r = h.y >> 4; for (let y = r - 2; y <= r + 2; y++) console.log(`   cells row ${y}: ` + [-2, -1, 0, 1, 2].map(d => { const i = y * q.cols + c + d; return `${c + d}:${Object.keys(KIND).find(k => KIND[k] === q.kind[i])}/${q.map.flags(c + d, y)}`; }).join(' ')); console.log('   idols ' + JSON.stringify(play.items().filter(o => o.type === 'goldIdol').map(o => { const n = play.slot(o); return [o.x, o.y, o.vy, !!o.held, n, n === undefined ? null : [s.byte('OXH', n) << 8 | s.byte('OXL', n), s.byte('OYH', n) << 8 | s.byte('OYL', n), s.byte('OSTATUS', n), s.byte('OFL', n)]]; })) + ' put ' + s.sincePut + ' scene ' + Object.keys(result.scenes).slice(-1)); console.log('   blocks ' + JSON.stringify(q.map.blocks.filter(b => Math.abs(b.x - h.x) < 48 && Math.abs(b.y - h.y) < 48).map(b => [b.type, b.x, b.y, b.w, b.h, b.vy, b.status]))); }
      const all = present(); itemOrder().forEach((sl, i) => { const a = actual(sl), w = all[i] && expected(all[i]); if (!w || a.vx || a.vy || w.vx || w.vy || ['bomb', 'explosion'].includes(a.type)) console.log(`  ${sl} OFL ${field('OFL', sl)} OSTATUS ${field('OSTATUS', sl)} ${JSON.stringify(a)}${w && Object.keys(w).some(k => w[k] !== a[k]) ? ' REF ' + JSON.stringify(w) : ''}`); });
      play.w.objects.filter(o => o.category === 'creature').forEach(o => console.log('   ref ' + JSON.stringify([o.type, o.source, o.x, o.y, o.vx, o.vy, o.hp, o.status, o.active, o.dead]))); console.log('   rom ' + order().map(sl => { const c = creature(sl); return [sl, c.type, c.source, c.x, c.y, c.hp, c.status, 'p' + field('CPIC', sl) + '/' + field('OFRAME', sl), 'f' + field('OFL', sl)].join(' '); }).join(' | ')); } }
    const money = s.word('IG_MONEY') + 65536 * s.byte('IG_MONEY_HI'), bagNow = bag(s);
    if (money !== play.w.money) bad('money of the items', money, play.w.money);
    if (bagNow.money !== play.w.money) bad('money', bagNow.money, play.w.money);
    if (gainedNow(s) !== play.w.xmoney) bad('money of the level', gainedNow(s), play.w.xmoney);
    if (s.byte('IG_ARROWS') !== play.w.arrows) bad('arrows', s.byte('IG_ARROWS'), play.w.arrows);
    for (const [n, v] of [['IG_THIEF', play.w.thiefLevel], ['IG_MURDER', +play.w.murderer], ['IG_BET', +!!play.w.bet]]) if (s.byte(n) !== v && (n !== 'IG_THIEF' || !play.w.exited)) bad(n, s.byte(n), v);
    if ((s.heard ?? s.byte('IG_SAY')) !== play.w.say) bad('IG_SAY', s.heard ?? s.byte('IG_SAY'), play.w.say); const heard = s.heard !== undefined; s.heard = undefined;
    if (play.w.say && play.w.say !== s.said) result.scenes['say ' + play.w.say] = (result.scenes['say ' + play.w.say] ?? 0) + 1; s.said = play.w.say;
    if (heard) {
      says.step(play.w.say, play.time); play.w.say = 0;
      const got = s.byte('TALKTIME') ? {
        id: s.byte('TALKNOW'), n: s.word('TALKN') + 65536 * s.byte('TALKN_HI'),
      } : null;
      const must = says.now();
      if (JSON.stringify(got) !== JSON.stringify(must)) bad('what is said', JSON.stringify(got), JSON.stringify(must) + ', ' + JSON.stringify(must && Says.textOf(must, seed)));
      if (must) result.texts[Says.name(must.id)] = 1;
    }
    if (!!(s.byte('H_GEAR_HI') & 16) !== !!play.w.equipment.ankh) bad('ankh', s.byte('H_GEAR_HI'), play.w.equipment.ankh);
    for (const n of ['bombs', 'ropes']) if (bagNow[n] !== play.w[n]) bad(n + ` (items ${s.byte(n === 'bombs' ? 'IG_BOMBS' : 'IG_ROPES')}, held ${s.word('HELD')}, say ${play.w.say}, money ${play.w.money}, bought ${play.w.stats.itemsBought}, IG_COST ${mem(0x7209)})`, bagNow[n], play.w[n]);
    if (s.byte('IG_MODE') !== play.w.mode) bad('mode of B', s.byte('IG_MODE'), play.w.mode);
    if (!s.film && steps % 37 === 0) s.enrich(steps, play);
    if (!s.byte('HUDLEN')) {
      const w = play.w, pending = w.collectCounter && w.pendingMoney ? '+' + Math.min(999999, w.pendingMoney) : '';
      play.said = { hp: Math.max(0, h.hp), ...bag(s), mode: w.mode, paused: frozen(w), says: says.now(),
        pending: pending.padEnd(7), sticky: !!w.equipment.paste, gear: gearTiles(w, seed) };
    }   // what SAY_CHANGES now sees
    for (const [k, n] of Object.entries(FIELDS)) if (s16(s.word(n)) !== +h[k]) bad(k, s16(s.word(n)), +h[k]);
    const rock = play.w.objects.find(o => o.type === 'boulder'), parts = play.blocks.length + (rock ? 4 : 0);
    if (s.byte('BL_ON') !== (rock ? 4 : 0)) bad('BL_ON', s.byte('BL_ON'), rock ? 4 : 0);
    if (rock) { ['x', 'y', 'vx', 'vy'].forEach((k, i) => { const v = s16(s.byte('BL_STATE', 2 * i) | s.byte('BL_STATE', 2 * i + 1) << 8); if (v !== rock[k]) bad(k + ' of the boulder', v, rock[k]); }); result.scenes['boulder steps'] = (result.scenes['boulder steps'] ?? 0) + 1; }
    if (s.byte('H_BLOCKCOUNT') !== parts) bad('blocks', s.byte('H_BLOCKCOUNT'), parts);
    if (s.byte('XCOUNTS', 1) !== (play.w.stats.idols ?? 0)) bad('count of idols', s.byte('XCOUNTS', 1), play.w.stats.idols ?? 0);
    if (s.byte('XCOUNTS', 2) !== (play.w.stats.skulls ?? 0)) bad('count of crystal skulls', s.byte('XCOUNTS', 2), play.w.stats.skulls ?? 0);
    if (!play.leaving || play.leaving === 1) {
      const slots = itemOrder(), fresh = slots.filter(i => !itemOrderHas(i)), last = present().slice(-fresh.length || undefined);
      // the console lists what creatures left by slot, not by age: when several bullets hit a shopkeeper in one step, his shotgun gets a slot behind the gold, as the bullets were still in the others
      if (fresh.length > 1 && last.some((o, i) => o.type !== typeName(field('OTYPE', fresh[i])))) { const rest = last.slice(), got = fresh.map(i => { const a = actual(i), k = rest.findIndex(o => ['type', 'x', 'y', 'vx', 'vy'].every(n => a[n] === expected(o)[n])); return k < 0 ? null : rest.splice(k, 1)[0]; });
        if (got.every(Boolean)) { const at = last.map(o => [play.w.objects.indexOf(o), o.turn]); got.forEach((o, i) => { play.w.objects[at[i][0]] = o; o.turn = at[i][1]; }); result.scenes['left in another order'] = (result.scenes['left in another order'] ?? 0) + 1; } }
      const all = present();
      const list = l => l.map(o => `${o.type} ${o.x},${o.y}`).join(', ');
      if (slots.length !== all.length) bad('list of things', list(slots.map(actual)), list(all));
      slots.forEach((slot, i) => { const got = actual(slot), want = expected(all[i]); for (const k in want) { result.values++; if (got[k] !== want[k]) bad(`${k} of ${want.type} ${i} (slot ${slot}, OFL ${field('OFL', slot)}, OSTATUS ${field('OSTATUS', slot)}) at ${want.x},${want.y}`, got[k], want[k]); } });
      const hand = s16(s.word('HELD')), wantHand = play.w.held ? play.slot(play.w.held) : -1;
      if (hand !== wantHand) bad('slot in his hands', hand, wantHand);
      const pending = s.word('IG_PENDING') + 65536 * s.byte('IG_PENDING_HI');
      if (pending !== play.w.pendingMoney) bad('money on its way', pending, play.w.pendingMoney);
      if (s.byte('IG_COLLECT_COUNTER') !== play.w.collectCounter) bad('collectCounter', s.byte('IG_COLLECT_COUNTER'), play.w.collectCounter);
      const ropes = play.items().filter(o => o.type === 'ropeTop' || o.type === 'ropeEnd').length, stuck = play.items().filter(o => o.attachedId).length; result.stuck += stuck;
      if (s.byte('H_ROPECOUNT') !== ropes) bad('ropes that hang', s.byte('H_ROPECOUNT'), ropes);
      if (s.byte('H_ATTACHED_COUNT') !== stuck) bad('bombs that stick', s.byte('H_ATTACHED_COUNT'), stuck);
      for (let i = 0; i < s.byte('IG_TRAP_COUNT'); i++) {
        const c = mem(sym.IG_TRAP_COL + i) & 127, r = mem(sym.IG_TRAP_ROW + i), trap = play.w.objects.find(o => o.type === 'arrowTrap' && o.c === c && o.r === r), state = mem(sym.IG_TRAP_STATE + i);
        if (!state !== !trap || trap && (state === 128) !== !!trap.fired) bad(`arrow trap at ${c},${r}`, state, trap ? +!!trap.fired : 'gone');
      }
      result.together = Math.max(result.together, play.items().filter(o => o.type === 'explosion').length); result.queue = Math.max(result.queue, nes.ram[sym.QCOUNT]);
      if (s.byte('IG_FAILED')) bad('IG_FAILED', s.byte('IG_FAILED'), 0);
      const late = JSON.stringify(waiting()), lateWant = JSON.stringify(play.w.waitingLoot);
      if (late !== lateWant) bad('loot that waits', late, lateWant);
      LOOTED.forEach((n, i) => { if (s.byte('LOOT', i) !== (play.w.stats[n] ?? 0)) bad('count of ' + n, s.byte('LOOT', i), play.w.stats[n] ?? 0); });
      const got = order().map(creature), known = new Set(got.map(o => o.source)), beasts = play.mobs(), awake = beasts.filter(isAwake).length;
      const must = beasts.filter(o => o.source === 255 || known.has(o.source) || isAwake(o));
      if (got.length !== must.length) { const say = l => `${l.length}: ` + l.map(o => `${o.type} ${o.x},${o.y} hearts ${o.hp}`).join(', '); bad(`list of creatures `, say(got), say(must)); }
      got.forEach((o, i) => { for (const k in o) { result.values++; if (o[k] !== (k === 'active' ? isAwake(must[i]) : k === 'counter' ? must[i].type === 'sight' ? o[k] : must[i].type === 'bullet' ? Math.min(must[i].age, 128) : must[i][k] & 255 : k === 'hp' ? Math.max(-128, must[i].hp) : must[i][k])) bad(`${k} of ${must[i].type} ${i} (${got.map(o => o.type + ' ' + o.source).join(', ')}; reference ${must.map(o => o.type + ' ' + o.source).join(', ')})`, o[k], must[i][k]); } });
      const [x, w] = play.random();
      if (nes.prgRam[0x10DA] !== (x & 255) || nes.prgRam[0x10DB] !== x >> 8 || nes.prgRam[0x10DC] !== (w & 255) || nes.prgRam[0x10DD] !== w >> 8) bad('random numbers', [...nes.prgRam.slice(0x10DA, 0x10DE)], [x, w]);
      // near a block that is off the grid: here the list that BLOCKS-REBUILD makes matters
      const off = play.w.map.blocks.filter(b => (b.x | b.y) & 15);
      if (off.length) for (const o of beasts) if (o.active && o.type !== 'sight' && off.some(b => Math.abs(b.x - o.x) < 20 && Math.abs(b.y - o.y) < 20)) result.meetings++;
      result.awake += awake; result.crowd = Math.max(result.crowd, awake); play.awake = awake;
      if (h.hp < was.hp && h.hp > -50 && h.invincible === 30) result.hurt++;
      if (beasts.length < alive) result.killed += alive - beasts.length;
      alive = beasts.length;
    }
    play.blocks.forEach(({ b }, i) => { for (const [k, o] of [['x', 0], ['y', 2]]) { const a = sym.H_BLOCKS - 0x6000 + 4 * i + o, v = nes.prgRam[a] | nes.prgRam[a + 1] << 8; if (v !== b[k]) bad(`${k} of block ${i}`, v, b[k]); } });
    for (const [n, v] of [['LOGICX', play.w.viewX], ['LOGICY', play.w.viewY], ['TARGETX', play.w.displayX], ['TARGETY', play.w.displayY], ['CAMX', play.x], ['CAMY', play.y]]) if (s.word(n) !== v) bad(n, s.word(n), v);
    const darkNow = +!!(play.w.flags.dark && !h.dead && !play.w.equipment.crown); if (steps > 1 && nes.ram[0x5FE] !== s.darkWas) bad('dark', nes.ram[0x5FE], s.darkWas); s.darkWas = darkNow; if (darkNow) result.scenes['dark steps'] = (result.scenes['dark steps'] ?? 0) + 1;
    s.lit = play.lit; s.checkLight();
    if (s.byte('SHAKE_COUNT') !== (play.w.shake ?? 0)) bad('shaking for', s.byte('SHAKE_COUNT'), play.w.shake ?? 0);
    // in play the picture never leaves the part of the cave where things wake: so a player sees no thing missing. After the test has put him far away it has to come there first
    if (play.w.viewY !== s.viewWas && play.w.hero.y === s.heroWas) result.looked++; s.viewWas = play.w.viewY; s.heroWas = play.w.hero.y;
    const inside = play.x >= play.w.viewX - 8 && play.x + 256 <= play.w.viewX + 328 && play.y >= play.w.viewY - 8 && play.y + 207 <= play.w.viewY + 248;
    if (s.sincePut === 1 || Math.abs(play.w.hero.x - (s.heroX ?? 0)) > 48 || Math.abs(play.w.hero.y - (s.heroY ?? 0)) > 48) s.jumped = 4;   // the last two: a teleporter or Kali's exit
    if (s.jumped > 0) { s.jumped--; s.arrived = false; }
    s.heroX = play.w.hero.x; s.heroY = play.w.hero.y;
    if (inside) s.arrived ??= true; if (play.x === play.w.displayX && play.y === play.w.displayY) s.arrived = true;   // after he was put: once it stood where it has to, not when it is just near enough and a bomb throws him on
    if (!inside) if (s.arrived ?? true) bad('picture outside of what is awake', `${play.x},${play.y}`, `${play.w.viewX},${play.w.viewY}`); else result.away++;
    if (s.byte('FRAMENO') !== play.frame) bad('picture', s.byte('FRAMENO'), play.frame);
    if (s.byte('HERO_FRAME_PAGE') !== play.framePage) bad('hero frame page', s.byte('HERO_FRAME_PAGE'), play.framePage);
    if (s.word('LTIME') !== play.time) bad('time', s.word('LTIME'), play.time);
    play.kills().forEach((n, i) => { if (s.byte('KILLS', i) !== n) bad('kills of kind ' + i, s.byte('KILLS', i), n); });
    if (!!(s.byte('BLINK') & 128) !== !!h.ghostHidden) bad('hidden by the ghost', !!(s.byte('BLINK') & 128), !!h.ghostHidden);
    if (s.byte('MODE') !== (play.w.exited ? 1 : h.dead ? 2 : 0)) bad('mode', s.byte('MODE'), play.w.exited ? 1 : h.dead ? 2 : 0);
    if (play.w.exited && play.leaving === 1) result.exits++;
    const shownNow = steps % 32 === 0 && play.lookNow();
    if (shownNow) for (let i = 0; i < COLS * ROWS; i++) {
      if (nes.prgRam[i] !== play.w.kind[i]) bad(`KIND at ${i % COLS},${i / COLS | 0}`, nes.prgRam[i], play.w.kind[i]);
      if (nes.prgRam[0x910 + i] !== shownNow[i]) bad(`LOOK at ${i % COLS},${i / COLS | 0} (${thingsNow()})`, nes.prgRam[0x910 + i], shownNow[i]);
    }
    drew = true;
    s.film?.step(pad, play);
  };
  play.end = () => { for (const n of ['itemsBought', 'itemsStolen', 'diceGamesPlayed', 'diceGamesWon', 'diceGamesLost', 'kissesBought', 'damselsSaved', 'damselsKilled', 'shopkeeperKills']) if (play.w.stats[n]) result.scenes[n] = (result.scenes[n] ?? 0) + play.w.stats[n]; if (play.w.carried) result.scenes['along: ' + play.w.carried] = (result.scenes['along: ' + play.w.carried] ?? 0) + 1;
    for (const n of ['bombs', 'booms', 'ropes', 'blown', 'gold', 'broken']) result[n] += play[n]; result.pushed += play.pushed; result.fell += play.fell; result.webs += play.webs; result.altars += play.altars; result.late += Math.max(s.lateAll ?? 0, s.lateInPlay ?? 0); s.lateAll = 0; result.lateInPlay += s.lateInPlay ?? 0; s.lateInPlay = 0; stop(); };
  return play;
}
function gainedNow(s) { return s.byte('GAINED') | s.byte('GAINED', 1) << 8 | s.byte('GAINED', 2) << 16; }
function bag(s) { return { bombs: s.byte('BOMBS'), ropes: s.byte('ROPES'), money: s.byte('MONEY') | s.byte('MONEY', 1) << 8 | s.byte('MONEY', 2) << 16 }; }
const put3 = (s, n, v) => [v, v >> 8, v >> 16].forEach((b, i) => s.poke(n, b, i));
// The count after the level that has just ended: with other loot and money that the test puts there, after a look at the true ones
function tally(s, level, rnd, time, total, play) { // for game.lua without rnd: what is there
  const { nes } = s, room = between(), at = n => nes.prgRam[room.at(n) - 0x6000], made = gainedNow(s);
  if (play) { assert.equal(made, play.w.xmoney, 'money of the level for the count'); LOOTED.forEach((n, i) => assert.equal(s.byte('LOOT', i), play.w.stats[n] ?? 0, 'count of ' + n)); }
  const v = !rnd ? { level, time, total, loot: LOOTS.map((_, k) => s.byte('LOOT', k)), kills: KILLERS.map((_, k) => s.byte('KILLS', k)), gained: made, money: bag(s).money } : { level, time, total, loot: LOOTS.map(() => rnd(3) ? 0 : 1 + rnd(12)), kills: KILLERS.map((_, k) => s.byte('KILLS', k)), gained: rnd(3) ? rnd(9000) : 0, money: rnd(1000000) };
  if (rnd?.(2)) { v.kills = v.kills.map(() => rnd(2) ? 0 : 1 + rnd(9)); v.kills.forEach((n, i) => s.poke('KILLS', n, i)); }
  if (rnd && !rnd(4)) v.loot.fill(0);
  v.loot.forEach((n, i) => s.poke('LOOT', n, i)); put3(s, 'GAINED', v.gained); put3(s, 'MONEY', v.money);
  const more = XKINDS.map((_, i) => !rnd ? nes.prgRam[0x1E10 + i] : rnd(6) ? 0 : 1 + rnd(9)), saved = nes.prgRam[0x11F8], hearts = s.byte('LIFE'); if (rnd) more.forEach((n, i) => { nes.prgRam[0x1E10 + i] = n; });
  if (play) assert.equal(saved, play.w.rescued, 'damsels saved');
  let there = false;                                                         // the room has begun; while he walks in, the next level's generator has its own banks mapped
  for (let i = 0; i < 260 && !(there && s.word('LOADMASK') === 30 && s.word('LOADING') && at('BT_SPRITE') === 0); i++) { s.frame(); there ||= nes.ram[0x6CE] === 0xD0; }
  assert.equal(at('BT_SPRITE'), 0, 'he does not walk');
  const hurry = rnd?.(2);
  let n = 0;
  const done = () => at('BT_PHASE') === 4 && at('BT_SPRITE') === 3 && [0, 1, 2].every(i => nes.prgRam[room.at('BT_COUNTED') - 0x6000 + i] === (v.gained >> 8 * i & 255)) && at('BT_DAMSEL') !== 2 && !at('BT_HEART');
  for (; !done(); n++) {
    assert(n < 3000, 'the count does not end');
    const talk = at('BT_TALK'); nes.pad = hurry && n === 80 || (talk === 1 || talk === 2) && n % 40 < 4 ? 0x40 : 0;   // the tunnel man gets nothing here
    s.frame(); assert(s.word('LOADING'), 'the count ended by itself');
  }
  nes.pad = 0; for (let i = 0; i < 4; i++) s.frame();
  if (!rnd) assert(n < 850, 'game.lua waits 900 pictures: ' + n);
  const names = LOOTED_ALL.map((k, i) => [k, i < 11 ? v.loot[i] : i === 11 ? saved : more[i - 12]]), killed = KILLED_ALL.map(k => [k, KILLED_AT[k] === undefined ? more[XKINDS.indexOf(k)] : v.kills[KILLED_AT[k]]]);
  const seen = (all, page) => all.filter(l => l[1]).slice(5 * page, 5 * page + 5).flatMap(([kind, k]) => Array(k).fill(0).map(() => ({ kind })));
  const pages = [nes.prgRam[room.at('BT_PAGE') - 0x6000], nes.prgRam[room.at('BT_PAGE') + 1 - 0x6000]];
  if (nes.prgRam[room.at('BT_PAGETIME') - 0x6000] > 50) for (let i = 0; i < 24; i++) s.frame();
  pages.forEach((_, i) => { pages[i] = nes.prgRam[room.at('BT_PAGE') + i - 0x6000]; }); if (pages[0] || pages[1]) result.turns++;
  const r = { phase: 2, counted: v.gained, money: v.money, walker: null, heart: null, damsel: saved ? { kissed: true } : null, man: at('BT_TALK') < 128 ? { talk: at('BT_TALK') } : null, loot: seen(names, pages[0]), kills: seen(killed, pages[1]) };
  room.look({ nes, byte: () => 0, frame: () => s.frame() }, r, { level, steps: time, before: total - time, hero: s.byte('HHERO') });
  want.set(nes.screen); result.screens++;                                   // equal to the art, texts and sprites: that is what game.lua has to find
  nes.pad = [0x40, 0x10][rnd?.(2) ?? 1]; for (let i = 0; i < 8 && !at('BT_EVENT'); i++) s.frame(); nes.pad = 0;   // no longer: the level comes at once
  assert.equal(s.byte('LIFE'), Math.min(99, hearts + (saved ? 1 : 0)), 'the kiss gives a heart');
  return v;
}
// START shows the page, or while he dies, goes out or fights Olmec a picture that stands still: then SELECT, let go, makes a new cave
function newCave(s) {
  let start = false;
  for (let i = 0; s.byte('PAUSED') !== 1 && !(s.byte('PAUSED') && s.word('LOADMASK') === 0x18); i++) {
    assert(i < 40, 'no pause before the restart');
    // A START at the end of the last run may already have closed the page.
    // Leave a page that is still loading alone and press once play resumes.
    if (s.byte('PAUSED') || s.word('LOADING') || s.word('WISH')) start = false;
    else if (!(s.byte('IN') & 0x10)) start = true;
    s.nes.pad = start ? 0x10 : 0;
    s.frame();
  }
  s.nes.pad = 0; s.frame(); s.frame(); s.frame(); s.nes.pad = 0x20; for (let i = 0; i < 3; i++) s.frame(); s.nes.pad = 0;
}
function closePausePage(s) {
  const { nes } = s;
  nes.pad = 0;
  // PAUSED stays at 8 until the cave has been drawn again.
  if (s.word('WISH') === 8) {
    // A START at the end of the run may have closed the page a moment ago: then its wish goes, and play resumes below.
    for (let i = 0; s.word('LOADMASK') !== 0x18 && s.word('WISH') === 8; i++) { assert(i < 120, 'pause page did not open'); s.frame(); }
    if (s.word('WISH') === 8) {
      for (let i = 0; i < 3; i++) s.frame();
      nes.pad = 0x10;
      for (let i = 0; i < 3; i++) s.frame();
      nes.pad = 0;
    }
  }
  for (let i = 0; s.byte('PAUSED') === 8 || s.word('LOADING'); i++) { assert(i < 240, 'pause page did not close'); s.frame(); }
}
function untilShown(s) { for (let i = 0; s.word('LOADING') || s.word('WISH'); i++) { assert(i < 400, 'no level appears'); s.frame(); } }

// Places to put the hero: above spikes, beside push blocks and webs, high over the ground, at the exit
// An altar over a push block: that is no support
const hangingAltar = g => g.kind.some((k, i) => (k === KIND.sacAltarLeft || k === KIND.sacAltarRight) && g.kind[i + COLS] === KIND.pushBlock);
function placesOf(g, rnd, mobs, items) {
  const at = (c, r) => c < 0 || r < 0 || c >= COLS || r >= ROWS ? 1 : kindFlags[g.kind[r * COLS + c]], free = (c, r) => !(at(c, r) & (flags.solid | flags.lethal)), solid = (c, r) => at(c, r) & flags.solid, out = [];
  const roomy = (x, y) => [-5, 5].every(d => [-8, 7].every(e => free(x + d >> 4, y + e >> 4)));
  const add = (kind, c, r, pad = 0, dx = 0) => out.push({ kind, x: c * 16 + 8 + dx, y: r * 16 + 8, pad });
  for (let r = 1; r < ROWS - 1; r++) for (let c = 1; c < COLS - 1; c++) {
    const k = g.kind[r * COLS + c];
    if (k === KIND.spikes) { let up = 0; while (up < 6 && free(c, r - 1 - up) && !(at(c, r - 1 - up) & flags.web)) up++; if (up >= 3) add('spikes', c, r - up); }
    if (k === KIND.pushBlock) for (const d of [-1, 1]) if (free(c + d, r) && solid(c + d, r + 1)) { add('block', c + d, r, d < 0 ? 1 : 2); if (free(c - d, r)) add('block', c + d, r, d < 0 ? 1 : 2); }
    if (k === KIND.arrowLeft || k === KIND.arrowRight) for (let i = 1, d = k === KIND.arrowLeft ? -1 : 1; i < 6 && free(c + i * d, r); i++) add('trap', c + i * d, r);
    if (k === KIND.web) for (const d of [-1, 1]) { add('web', c, r, d < 0 ? 0x81 : 0x82); if (free(c + d, r)) add('web', c + d, r, d < 0 ? 1 : 2); }
    if (k === KIND.brick || k === KIND.pushBlock) for (let i = k === KIND.brick ? 1 : 20; i; i--) add('inside', c, r);
    if (free(c, r)) { let n = 0; while (free(c, r + n + 1)) n++; if (n >= 8 && !solid(c, r - 1)) add('fall', c, r); }
  }
  const kinds = [...new Set(out.map(p => p.kind))];
  return only => {
    const light = items?.().filter(o => !o.buried && !o.held && ['rock', 'jar', 'skull', 'arrow'].includes(o.type)) ?? [];
    if (light.length && (only || !rnd(3))) { const o = light[rnd(light.length)], take = rnd(3), x = o.x + (take ? rnd(9) - 4 : rnd(2) ? 14 : -14); return roomy(x, o.y - 4) ? { kind: 'item', x, y: o.y - 4, pad: take ? 0x44 : 0x40 } : undefined; }
    if (only) return;
    const near = mobs?.() ?? [];                                              // over a creature, beside it, or under one that hangs
    const bones = near.filter(o => o.type === 'fakeBones' || o.type === 'skeleton');   // few levels have them: more often to these
    if (near.length && rnd(2)) for (let i = 0; i < 12; i++) {
      const o = bones.length && rnd(3) ? bones[rnd(bones.length)] : near[rnd(near.length)], c = (o.x + 8 >> 4) + [0, 0, -1, 1, 3, -3][rnd(6)], r = (o.y + 8 >> 4) + (o.type === 'spiderHang' || o.type === 'bat' && rnd(2) ? 1 + rnd(4) : -rnd(4));
      if (c > 0 && r > 0 && free(c, r) && !(at(c, r) & flags.web)) return { kind: 'creature', x: c * 16 + 8, y: r * 16 + 8, pad: 0 };
    }
    if (!kinds.length) return; let k = kinds[rnd(kinds.length)]; if (k === 'inside' && rnd(6)) k = kinds.find(n => n !== k) ?? k; const l = out.filter(p => p.kind === k); return l[rnd(l.length)]; };
}
const PADS = [0x40, 0x40, 0x44, 0x48, 0x41, 0x42, 1, 1, 1, 2, 2, 2, 0x81, 0x82, 0x81, 0x82, 0x41, 0x42, 0xC1, 0xC2, 0x80, 8, 4, 5, 6, 9, 10, 0x84, 0x88, 0, 0x60, 0x68, 0x64, 0x61, 0x62, 0xA0, 0xA4, 0x20];
// Puts a push block off the grid next to a creature, on both sides, before the hero's step: as if he had pushed it there
function meet(s, play, rnd) {
  const { map, hero: h } = play.w, near = play.mobs().filter(o => o.active && o.type !== 'sight'), rests = play.blocks.filter(t => !(t.b.x & 15 | t.b.y & 15) && !t.b.vy && !play.items().some(p => Math.abs(p.x - t.b.x - 8) < 24 && Math.abs(p.y - t.b.y - 8) < 24));   // none from under a thing: he pushes it away step by step
  if (!near.length || !rests.length) return true;
  for (let i = 0; i < 8; i++) {
    const o = near[rnd(near.length)], t = rests[rnd(rests.length)], { b } = t, x = o.x + (rnd(2) ? 17 + rnd(14) : -17 - rnd(14)), y = o.y & ~15;
    if (x < play.w.viewX || x > play.w.viewX + 304 || y < play.w.viewY || y > play.w.viewY + 224) continue;   // where he could push it
    if (!(x & 15) || x < 32 || x > COLS * 16 - 48 || map.hit(x, y, 16, 16, 1, b) || !map.hit(x, y + 16, 16, 1, 1, b) || Math.abs(h.x - x - 8) < 24 && Math.abs(h.y - y - 8) < 28) continue;
    if (play.items().some(p => Math.abs(p.x - x - 8) < 20 && Math.abs(p.y - y - 8) < 20)) continue;
    if (play.mobs().some(p => p.x < x + 16 && p.x + 16 > x && p.y < y + 16 && p.y + 16 > y)) continue;
    const slot = play.blocks.indexOf(t), a = s.sym.H_BLOCKS - 0x6000 + 4 * slot;
    b.x = x; b.y = y; [x, x >> 8, y, y >> 8].forEach((v, k) => { s.nes.prgRam[a + k] = v; });
    for (const n of ['H_DIRTY', 'H_NEAR_DIRTY', 'H_COL_DIRTY']) s.poke(n, 1);                 // as HERO-DIRTY does
    s.poke('H_WIN_SAFE', 0);
    result.moved++;
    return true;
  }
  return false;
}
function beside(play, rnd) { // where a bomb he throws meets a creature
  const { map } = play.w, near = play.mobs().filter(o => o.active && o.type !== 'sight' && !map.hit(o.x - 32, o.y, 80, 16, 1));
  if (!near.length) return null;
  const o = near[rnd(near.length)], d = rnd(2) ? 1 : -1;
  return { kind: 'stick', x: o.x + 8 - 24 * d, y: o.y + 8, pad: 0x40 | (d < 0 ? 2 : 1) };
}
function buttonTests(s, ask) {
  if (SMOKE) return;
  const { nes } = s, S = 0x20, A = 0x80, B = 0x40, START = 0x10, now = () => [s.byte('IG_MODE'), s.byte('IG_BOMBS'), s.byte('IG_ROPES')];
  s.poke('LIFE', 35); s.poke('WANTED', 0); s.calm = true; ask(7, 1, {});
  let play = enter(s, 7, 1, generate(7, 1));
  const press = (...pads) => { for (const p of pads) { nes.pad = p; for (let i = 0; i < 6; i++) s.frame(); } };
  const test = (name, pads, mode, bombs = 0, ropes = 0) => {
    const was = now(); press(...pads); const is = now();
    assert.deepEqual(is, [(was[0] + mode) % 3, was[1] - bombs, was[2] - ropes], 'Select: ' + name); assert(!play.w.hero.stunned && !play.w.paused, name); result.selects++;
  };
  press(0, 0, 0, 0);
  test('down', [S], 0); test('let go', [0], 1); test('three times', [S, 0, S, 0, S, 0], 0); test('back to the whip', [S, 0, S, 0], 2);
  test('and A', [S, S | A, S, 0], 0, 0, 1); test('A held before', [A, A | S, A, 0], 0); test('A held before and let go first', [A, A | S, S, 0], 0);
  for (const [name, pads] of [['A', [S, S | A, A, A]], ['A held before', [A, A | S, A, A]]]) { // Select goes up first: the rope is thrown, he does not jump, nor does the mode change
    nes.pad = 0; for (let i = 0; i < 60; i++) s.frame(); const was = now(), h = play.w.hero; assert(!h.vy, 'he stands');
    if (name === 'A') { const y = h.y; press(...pads); assert.equal(h.y, y, 'he jumps when Select goes up before A'); assert.deepEqual(now(), [was[0], was[1], was[2] - 1]); }
    else { press(...pads); for (let i = 0; i < 60; i++) s.frame(); const y = h.y; press(A, A); assert.equal(h.y, y); assert.deepEqual(now(), was); }
    nes.pad = 0; for (let i = 0; i < 8; i++) s.frame(); const y = h.y; nes.pad = A; let up = false; for (let i = 0; i < 12; i++) { s.frame(); up ||= h.y < y; } assert(up, 'after that A jumps again'); press(0, 0, 0, 0, 0, 0, 0, 0); result.selects++;
  }
  test('A in the step in which it is let go', [S, A, 0], 1); test('and again twice', [S, 0, S, 0], 2);
  test('a pause', [S, S | START, S, 0, START, 0], 0); test('down over a pause', [S, S | START, S, S | START, S, 0], 0);
  test('and B', [S, S | B, S, 0], 0, 1);
  const was = now(); nes.pad = B; let whip = false; for (let i = 0; i < 8; i++) { s.frame(); whip ||= play.w.hero.whipping; } nes.pad = 0;
  assert(whip, 'the whip after Select and B'); assert.deepEqual(now(), was); result.selects++;
  press(0, S); play.end(); ask(8, 1, {}); play = enter(s, 8, 1, generate(8, 1)); press(S, S); assert.equal(nes.pad, S); test('another level while it is down', [0], 0); test('in the next level', [S, 0], 1); play.end(); nes.pad = 0; s.calm = false;
}
// Crates, chests, goods, dice, the damsel and the shopkeeper: a place and the buttons after it, [pad, steps]; a function gives another place or does something to both.
// rich: money for it; carry: straight to the exit with what he holds
const SCENES = { rope: 'ropes climbed', crate: 'crates opened', chest: 'chests opened', goods: 'goods taken', bet: 'bets', dice: 'dice thrown', kiss: 'kisses asked', lady: 'damsels taken', out: 'taken outside', keeper: 'keeper attacked', body: 'bodies taken', flares: 'flare crates opened', key: 'keys taken', unlock: 'keys at the locked chest', idol: 'idols taken', giant: 'giant spiders woken', altar: 'bodies to the altar', fell: 'creatures whipped at an altar', defile: 'altars bombed', arms: 'machetes and mattocks swung' };
// what the test itself puts in his bag: never 3 or 12 more at once, also not after he has thrown one, as the game tells of those as found (TALK_GOT)
const supply = (has, n) => { while ([3, 4, 12, 13].includes(n - has)) n++; return n; };
function keepUnseenSuppliesPriced(s, play) {
  if ((!play.w.thiefLevel && !play.w.murderer) || s.byte('IG_VOID')) return;
  for (const o of play.items()) {
    if ((o.extra !== 1 && o.extra !== 2) || o.held || o.buried || play.slot(o) !== undefined) continue;
    if (!['bombBag', 'bombBox', 'ropePile'].includes(o.type)) continue;
    // Stock and dice prizes still have a price before their first native shop turn.
    o.cost = 1;
    o.forSale = o.extra === 1;
    result.priced++;
  }
}
function scenesOf(play, rnd, s) {
  const w = play.w, h = w.hero, S = 0x20, B = 0x40, DOWN = 4, shopCell = o => w.shopAt?.(o.x, o.y), pickOf = l => l[rnd(l.length)];
  const free = (x, y) => x >= 5 && x + 5 <= w.cols * 16 && y >= 8 && !w.map.hit(x - 5, y - 8, 10, 16, 1), near = (o, dx = 0) => { for (const d of [dx, 0, 3, -3, 6, -6, 9, -9]) for (const e of [0, -4, 4, -8]) if (free(o.x + d, o.y + e)) return { x: o.x + d, y: o.y + e }; };
  const mobAt = o => ({ x: o.x + 8, y: o.y + 8 }), at = o => isMob(o) && o.type !== 'damsel' ? mobAt(o) : o;
  const outside = () => { for (let i = 0; i < 400; i++) { const x = 24 + rnd(COLS * 16 - 48), y = (1 + rnd(ROWS - 3)) * 16 + 8; if (free(x, y) && !w.map.hit(x - 5, y - 8, 10, 16, 2) && w.map.point(x, y + 9) && !w.shopAt(x, y)) return { x, y, pad: 0 }; } };
  const items = play.items().filter(o => !o.buried && !o.held), mobs = play.mobs();
  // BLOOD=1: he has the kapala and spike shoes and lands on a creature, or whips it
  if (process.env.BLOOD) {
    const foes = mobs.filter(o => o.active && !['damsel', 'ghost', 'sight', 'bullet', 'webBall', 'magma', 'laser', 'psychicWave', 'fly'].includes(o.type) && !o.held && (o.type !== 'shopkeeper' || !rnd(4))), all = foes.length ? foes : mobs.filter(o => !['damsel', 'sight'].includes(o.type)), o = pickOf(all), wide = /giant|jaws|King|Lord|Boss/.test(o?.type) ? 8 : 0;
    if (!o) return;
    for (let i = 0; i < 9; i++) { const up = rnd(3), d = rnd(2) ? 1 : -1, x = o.x + 8 + wide + (up ? 0 : 22 * d), y = o.y + (up ? -14 - rnd(12) : 8); if (free(x, y)) return { kind: 'scene', name: 'after ' + o.type, x, y, pad: 0, dash: up ? [[0, 24]] : [[d > 0 ? 2 : 1, 2], [B, 2], [0, 14]] }; }
    return;
  }
  if (mobs.filter(o => o.type === 'shopkeeper').length > 1) result.scenes['with two shopkeepers'] = (result.scenes['with two shopkeepers'] ?? 0) + 1;
  const keeper = pickOf(mobs.filter(o => o.type === 'shopkeeper' && o.hp > 0)), lady = mobs.find(o => o.type === 'damsel' && o.hp > 0 && !o.held);
  const goods = items.filter(o => o.type === 'ankh' || THING[o.type] >= THING.paste && THING[o.type] <= THING.paraPickup), priced = goods.filter(o => o.cost), dice = items.filter(o => o.type === 'dice'), bodies = mobs.filter(o => o.status >= 98 && o.active && !o.held && o.type !== 'damsel'), boxes = items.filter(o => o.type === 'crate'), chests = items.filter(o => o.type === 'chest' && !o.open);
  const put = (name, o, pad, then = [], more = {}) => { const p = o && near(at(o), more.dx); if (!p) return; const real = { kind: 'scene', name, ...p, pad, dash: then, ...more };
    if (isMob(o) ? o.active : o.turn !== undefined) return real;
    for (const d of [48, -48, 32, -32, 64, -64, 24, -24]) if (free(p.x + d, p.y)) return { kind: 'scene', name: 'visit', x: p.x + d, y: p.y, pad: 0, dash: [[0, 14], () => real] }; };   // it has to wake first: in play nobody gets to a thing that sleeps
  const list = [], add = (n, f) => { for (; n; n--) list.push(f); };
  if (boxes.length) add(2, () => put('crate', pickOf(boxes), B | 8));
  if (chests.length) add(2, () => put('chest', pickOf(chests), B | 8));
  if (goods.length) add(3, () => put('goods', pickOf(priced.length ? priced : goods), B | DOWN, [[0, 4 + rnd(6)], [rnd(3) ? S : 0, 4], [0, 8], [rnd(2) ? B : 0, 2], [0, 20]], { rich: rnd(3) }));
  if (priced.length) add(1, () => put('out', pickOf(priced), B | DOWN, [[0, 6], outside, [0, 30]]));
  if (keeper?.style === 6 || dice.length) { add(2, () => put('bet', pickOf(dice), 0, [[0, 4], [S, 4], [0, 10], [rnd(3) ? 0 : S, 4], [0, 6]], { rich: rnd(4) }));
    if (dice.length) add(5, () => put('dice', pickOf(dice), B | DOWN, [[0, 6], [B | rnd(3), 2], [0, 50]])); }
  if (lady) { if (lady.forSale) add(3, () => put('kiss', lady, 0, [[0, 3], [S, 4], [0, 40]], { rich: rnd(4) }));
    add(2, () => put('lady', lady, B | DOWN, [[0, 6], [lady.forSale ? S : 0, 4], [0, 10], ...(rnd(2) ? [[B, 2], [0, 30]] : [[1 + rnd(2), 20]])], { rich: rnd(4), carry: !rnd(3) })); }
  if (keeper) add(1, () => put('keeper', keeper, B, [[0, 6], [B, 2], [0, 10], [B, 2], [0, 20]], { dx: rnd(2) ? 14 : -14 }));
  if (bodies.length) add(3, () => put('body', pickOf(bodies), B | DOWN, [[0, 8], [1 + rnd(2), 12], [B, 2], [0, 10]]));
  const one = n => items.find(o => o.type === n), key = one('key'), chest = one('lockedChest'), idol = one('goldIdol'), flares = one('flareCrate'), giant = mobs.find(o => o.type.startsWith('giantSpider')), flat = play.w.kind.indexOf(KIND.sacAltarLeft);
  if (flares) add(3, () => put('flares', flares, B | 8, [[0, 20]]));
  if (idol) add(3, () => put('idol', idol, B | DOWN, [[0, rnd(3) ? 112 : 20], [1 + rnd(2), 40], [0, 20]]));
  if (idol) add(2, () => put('idol', idol, B | DOWN, [[0, 6], () => ({ x: w.exit.x, y: w.exit.y, pad: 0 }), [0, 4]]));
  if (key && chest) add(4, () => put('key', key, B | DOWN, [[0, 6], () => put('unlock', chest, 0, [[0, 30]])]));
  if (giant) add(4, () => { const p = put('giant', giant, 0, [[0, 60], [B, 2], [0, 12], [B, 2], [0, 40], [B, 2], [0, 40]]); if (p) { p.x += 8; if (!free(p.x, p.y)) p.x -= 8; } return p; });
  // Kali: a body, or a creature that he whips until it lies, goes on the altar; and a bomb breaks the altar, the first, second or third in this game
  const top = () => ({ x: flat % COLS * 16 + 16, y: (flat / COLS | 0) * 16 - 8, pad: 0 }), lies = o => o.type === 'damsel' ? o.status === 2 || o.status === 99 : o.status >= 98;
  const give = o => () => lies(o) && !o.dead && !h.stunned ? put('altar', o, B | DOWN, [[0, 6], () => { if (!w.held || !isMob(w.held)) return; const more = [-9, -3, 0, 7, 15, 31, 47][rnd(7)], had = rnd(5); w.favor = more; s.set('KALI_FAVOR', 2 * more); w.kaliGift = had; s.poke('KALI_GIFT', had); if (!rnd(4)) { { const n = supply(w.bombs, 85); w.bombs = n; s.poke('BOMBS', n); s.poke('IG_BOMBS', n); } } return top(); }, [0, 6], [DOWN, 6], [B | DOWN, 2], [DOWN, 8], [0, 110]]) : null;
  const prey = mobs.filter(o => ['caveman', 'damsel'].includes(o.type) && !o.held && o.hp > 0 && !lies(o)), dead = mobs.filter(o => o.active && !o.held && lies(o));
  const fell = (o, n) => { const d = rnd(2) ? 12 : -12; return put('fell', o, B | (d > 0 ? 2 : 1), [[0, 28], n ? () => lies(o) ? give(o)() : o.dead ? null : fell(o, n - 1) : give(o)], { dx: d }); };
  const kali = FOCUS === 'altar' ? 12 : 1, arms = items.filter(o => ['machete', 'mattock'].includes(o.type) && !o.cost);
  if (arms.length) add(6, () => put('arms', pickOf(arms), B | DOWN, [[0, 6], [1 + rnd(2), 5], [0, 4], [B, 2], [0, 16], [B, 2], [1 + rnd(2), 12], [B, 2], [0, 20], [B, 2], [0, 14]]));
  if (flat >= 0 && dead.length) add(8 * kali, () => give(pickOf(dead))());
  if (flat >= 0 && prey.length) add(4 * kali, () => fell(pickOf(prey), 4));
  if (flat >= 0 && !w.held) add(2, () => { const n = rnd(3); return { kind: 'scene', name: 'defile', ...top(), dash: [[0, 4], () => { w.kaliPunish = n; w.defiled = n; s.poke('KALI_SEEN', n); s.poke('DEFILED', n); w.mode = 1; s.poke('IG_MODE', 1); { const n = supply(w.bombs, 9); w.bombs = n; s.poke('BOMBS', n); s.poke('IG_BOMBS', n); } return null; }, [B | DOWN, 2], [0, 6], outside, [0, 100], top, [0, 90]] }; });
  // a rope: he throws one, hangs on it and climbs up, waits, and climbs down. One at a wall not with the ball: it would be put into the wall, where it never gets in play
  add(FOCUS === 'rope' ? 40 : 1, () => { const start = outside(); return start && { kind: 'scene', name: 'rope', ...start, dash: [[0, 4], () => { w.mode = 2; s.poke('IG_MODE', 2); const n = supply(w.ropes, 5); w.ropes = n; s.poke('ROPES', n); s.poke('IG_ROPES', n); return null; }, [B, 2], [0, 40],
    () => { const r = w.map.ropes.filter(r => !r.dead && !r.object?.dead && (!w.objects.some(o => o.type === 'ball') || free(r.x + 2, r.y + 4))).at(-4); return r && { x: r.x + 2, y: r.y + 4, pad: 8 }; }, [8, 14], [0, 6], [DOWN, 16], [8, 10], [9, 3], [0, 12]] }; });
  return list.length ? pickOf(list)() : undefined;
}
function playLevel(s, play, rnd, leave, frameLimit) {
  const { nes, sym } = s, pick = placesOf(play.g, rnd, play.mobs, play.items), h = play.w.hero;
  const polite = !s.film && (!!play.g.flags.shop && result.levels % 4 > 0 || FOCUS === 'altar' && !!play.g.flags.altar);   // one scene after the other, no blows in between
  let scene = null, toExit = false, arm = false, dash = [], calm = 0, hold = 0, age = 0, put = null, web = null, mash = 0, look = 0, still = 0;
  const paste = !s.film && result.levels % 4 === 1;
  let setGear = true;
  play.place = () => { // before a step of the ROM
    // Keep the gear of an entrance step whose sprites have yet to be published.
    if (setGear) {
      setGear = false;
      const blood = !!process.env.BLOOD;
      play.w.equipment = { paste, ...blood && { spikeShoes: true, kapala: true } };
      const gear = (paste ? 128 : 0) | (blood ? 0x404 : 0);
      s.set('H_GEAR_LO', gear);
      s.set('TALKGEAR', gear);
      nes.prgRam[0x10DF] = blood ? 4 : 0;   // MSPIKES, the creatures' copy of the spike shoes
      play.says.has();
    }
    if (play.w.level > 1 && !s.film && result.levels % 4 === 3 && !play.w.exited && !h.dead) for (const [at, to] of [[60, 3560], [3660, 4470]]) if (play.time === at) { play.time = to; s.set('LTIME', to); }   // what comes when he takes long: only the clock of the level, as speeds count with the other
    if (process.env.BLOOD && !h.dead && !play.w.exited && h.hp < 9) { h.hp = 50; s.set('H_HP', 50); }
    if (MANY && !h.dead && !play.w.exited && h.hp < 30 && !h.invincible) { h.hp = 90; s.set('H_HP', 90); }
    if ((arm || play.arms) && !play.w.paused) { arm = play.arms = false; play.w.mode = 1; s.poke('IG_MODE', 1); { const n = supply(play.w.bombs, 9); play.w.bombs = n; s.poke('BOMBS', n); s.poke('IG_BOMBS', n); } }
    if (!put && !s.film && !polite && !h.dead && !play.w.exited && !play.w.paused && !look && ++calm > 25) meet(s, play, rnd) && (calm = 0);
    if (!put || h.dead || h.stunned || play.w.exited) return;
    if (h.whipping || s.byte('IN') & 0x40) { nes.pad &= ~0x40; return; }    // creatures that wake in this very step do not feel the whip yet: never so in play, as they wake outside the picture
    // nothing may be in the air when he is put away from it: for the console it would still be awake in this step. In play nobody goes so far at once
    if (!s.film && (put.waits = (put.waits ?? 0) + 1) < 90 && play.items().some(o => (o.vx || o.vy) && !o.held && o.x > play.w.viewX - 24 && o.x < play.w.viewX + 344 && o.y > play.w.viewY - 24 && o.y < play.w.viewY + 264)) return;
    const { x, y, pad } = put; put = null; result.places++; s.sincePut = 0;
    if (pad) nes.pad = pad;
    keepUnseenSuppliesPriced(s, play);
    if (scene) { const n = scene.name; result.scenes[n] = (result.scenes[n] ?? 0) + 1; if (scene.rich !== undefined) { const v = [1200, 20000, 300000, 65500][scene.rich]; put3(s, 'MONEY', v); s.set('IG_MONEY', v & 65535); s.set('IG_MONEY_HI', v >> 16); play.w.money = v; if (result.scenes[n] % 2) { play.w.pendingMoney = 20000; s.set('IG_PENDING', 20000); s.poke('IG_PENDING_HI', 0); play.w.collectCounter = 0; s.poke('IG_COLLECT_COUNTER', 0); } } dash = scene.dash.slice();   // and every second time money is still on its way to him
      scene = null; }
    if (play.w.held && isMob(play.w.held)) play.w.held.picture = null;      // she is far away from the picture in this one step
    s.film?.put(x, y); h.x = x; h.y = y;
    const ball = play.w.objects.find(o => o.type === 'ball'), at = s.byte('BALLS') & 127; if (ball) { const x = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8, -8, 9, -9].map(d => h.x + d).find(x => !play.w.map.hit(x - 5, y - 5, 10, 10, 1)) ?? h.x;   // some places put him a little into a wall, where the ball never gets
      Object.assign(ball, { x, y, vx: 0, vy: 0 }); ['OXL', 'OXH', 'OYL', 'OYH', 'OVXL', 'OVXH', 'OVYL', 'OVYH'].forEach((n, i) => s.poke(n, [x, x >> 8, y, y >> 8][i] ?? 0, at)); s.poke('OSTATUS', 2, at); }   // as the teleporter does
    s.set('H_X', x); s.set('H_Y', y);
  };
  const frames = frameLimit ?? (s.film ? 300 : polite ? 6 * STEPS : 2 * STEPS);
  for (let i = 0; i < frames; i++) {
    if (SMOKE && process.uptime() > SMOKE) { s.smoked = true; break; }
    if (play.w.paused) { if (++still > 40) { nes.pad = still & 4 ? 0 : 0x10; s.frame(); continue; } } else if (still) { if (still > 40) nes.pad = 0; still = 0; }   // START again after 20 steps: else he may stand there for hundreds
    if (play.items().filter(o => o.source === undefined || o.source === 255).length > 16 || Array.from({ length: 64 }, (_, k) => s.byte('OTYPE', k)).filter(Boolean).length > 52) { result.packed++; break; }   // more bombs, ropes and gold than a game brings together: the next level
    if (polite && !put) { look = 0; web = null; if (!dash.length && !play.w.paused && i > 9 && i % 8 === 0 && (scene = put = scenesOf(play, rnd, s) ?? null)) { nes.pad = 0; if (scene.carry && leave) toExit = true; } else if (dash.length) { if (typeof dash[0] === 'function') { if (!s.inside) { put = dash.shift()() ?? null; if (put?.kind === 'scene') scene = put; } nes.pad = 0; } else { nes.pad = dash[0][0]; if (!--dash[0][1]) dash.shift(); } } else nes.pad = 0;
      s.frame(); if (play.w.exited || play.died || toExit && !dash.length && !put && play.w.held) break; continue; }
    if (polite) { s.frame(); continue; }
    if (i % 160 === 25 && !web && !s.film) { const d = 1 + rnd(2), b = rnd(3) ? 0x40 : 0; dash = [[d, 12 + rnd(20)], [d | 4, 8 + rnd(30)], [d | 4 | b, 2], [d | 4, 6], [4, 6]];   // walk, then Down: he runs; B in the run
      if (b && rnd(2) && !play.w.held) arm = true; }
    if (i % 320 === 181 && !web && !put && !s.film) look = rnd(2) ? 110 : -110;   // Down or Up for 55 steps, and nothing else happens to him
    if (look) { nes.pad = look > 0 ? 4 : 8; look -= Math.sign(look); hold = 0; }
    else if (dash.length && !put && typeof dash[0] === 'function') { if (!s.inside) { put = dash.shift()() ?? null; if (put?.kind === 'scene') scene = put; } nes.pad = 0; hold = 0; }
    else if (dash.length && !put) { nes.pad = dash[0][0]; hold = 0; if (!--dash[0][1]) dash.shift(); }
    else if (web && i % 4 === 0) { put = web; nes.pad = 0x80; hold = 2; if (++mash === 14) web = null; } else if (web) nes.pad = i % 4 < 2 ? 0x80 : 0; // it takes 11 jumps to break a web
    else     if (age++, --hold < 0) { const old = nes.pad; nes.pad = PADS[rnd(PADS.length)]; hold = rnd(40); if (!s.film && !rnd(12) && !(old & 0x20 && age < 7)) { nes.pad |= 0x10; hold = 3; } if (nes.pad & 0x10 || play.w.paused) nes.pad = nes.pad & ~0x20 | (nes.pad & 0x10 && !play.w.paused && old & 0x20 && age > 6 && ++result.held && 0x20); age = 0; }   // SELECT in a pause is a new cave, but not if it was down before
    if (!s.film && !look && !web && !put && !dash.length && !play.w.paused && !(nes.pad & 0x70) && (i % 80 === (play.g.flags.shop ? 0 : 40) || process.env.BLOOD && i % 30 === 20) && (scene = put = scenesOf(play, rnd, s) ?? null)) { nes.pad = 0; hold = 0; if (scene.carry && leave) toExit = true; }
    if (!look && !scene && !dash.length && (i % 80 === 60 && !web || i % 160 === 100)) { put = pick(i % 160 !== 100) ?? null; if (put?.kind === 'web' && put.pad & 0x80) { web = put; mash = 0; } if (put && put.pad) { nes.pad = put.pad & ~0x40; hold = put.kind === 'item' ? 6 + rnd(12) : 60; } }
    if (paste && !look && i % 80 === 20 && !web && !put && !play.w.paused && (put = beside(play, rnd))) { arm = true; nes.pad = put.pad & ~0x40; hold = 8; }
    if (MANY && i % 14 === 3 && !web && !put && !look && !play.w.paused && !play.w.held) { arm = true; nes.pad = [0x41, 0x42, 0x49, 0x4A, 0x45, 0x46, 0x48, 0x44][rnd(8)]; hold = 5; dash = []; }
    s.frame();
    if (play.w.exited || play.died || toExit && !dash.length && !put && play.w.held) break;
  }
  nes.pad = 0; put = null;
  const noFloor = () => [-8, 0, 8].some(d => !play.w.map.point(play.w.exit.x + d, play.w.exit.y + 8));
  if (h.dead && !play.w.exited || !leave || noFloor()) return;   // a bomb took the ground at the exit
  for (let i = 0; i < (LOAD === 'late' ? 9 : 3); i++) s.frame();          // START may still be down; late steps take longer to see it
  if (s.byte('PAUSED') === 8) closePausePage(s);
  else if (play.w.paused) { nes.pad = 0x10; for (let i = 0; i < (LOAD === 'late' ? 6 : 2); i++) s.frame(); nes.pad = 0; for (let i = 0; i < (LOAD === 'late' ? 6 : 0); i++) s.frame(); }
  const rests = () => { for (let i = 0; i < 400 && !h.dead && !play.w.exited && (h.stunned || h.vy || h.vx || h.state === 24 || h.whipping); i++) s.frame(); };
  const goTo = (x, y) => { rests(); put = { x: play.w.exit.x + x, y: play.w.exit.y + y, waits: 90 }; for (let i = 0; i < 4 && put; i++) s.frame(); rests(); };
  // oPlayer1.gml:1029-1036: not stunned, no swing, his middle in the exit, and he runs, stands, ducks or looks up. So before and after a step that has read UP: then he has left
  const may = () => !h.dead && !h.stunned && !h.whipping && !play.w.paused && h.x >= play.w.exit.x - 8 && h.x < play.w.exit.x + 8 && h.y >= play.w.exit.y - 8 && h.y < play.w.exit.y + 8 && [10, 11, 12, 13].includes(h.state);
  let thrown = false;                                                 // stunned he cannot leave: oPlayer1.gml:1030
  const up = n => { thrown = false; nes.pad = 8; for (let i = 0; i < n && !play.w.exited; i++) { const t = play.steps(), could = may(); s.frame(); thrown ||= h.stunned; assert(play.w.exited || play.steps() === t || !could || !may() || !(s.byte('IN') & 8), `seed ${play.seed} level ${play.level}: UP at the exit does nothing: he is at ${h.x - play.w.exit.x},${h.y - play.w.exit.y} state ${h.state}`); } nes.pad = 0; for (let i = 0; i < 2; i++) s.frame(); };
  if (rnd(2) && !play.w.exited) { goTo(rnd(2) ? 9 : -9, 0); let far = true, way = ''; nes.pad = 8;
    for (let i = 0; i < 6 && !play.w.exited; i++) { const now = Math.abs(h.x - play.w.exit.x) > 8 + Math.abs(h.vx) / 256 || h.x === play.w.exit.x + 8 && !h.vx; way += ` ${h.x - play.w.exit.x},${h.vx}`; s.frame(); far &&= now; }   // something may push him in
    nes.pad = 0; s.frame(); s.frame(); assert(!play.w.exited || h.dead || !far, `seed ${play.seed} level ${play.level}: he leaves from too far away: ${h.x - play.w.exit.x},${h.y - play.w.exit.y} after ${way}`); }
  let tries = 0;
  do { assert(tries++ < 50, `seed ${play.seed} level ${play.level}: he cannot be put at the exit: ${h.x - play.w.exit.x},${h.y - play.w.exit.y} state ${h.state} paused ${play.w.paused} exited ${play.w.exited}`); goTo(rnd(17) - 8, -rnd(3)); } while (!h.dead && !play.w.exited && Math.abs(h.x - play.w.exit.x) > 8); // what is left of a run may move him on by a pixel
  // put here from a ladder he climbs on in the air, as in the original, until DOWN; and he may hang on an edge beside the exit
  for (let i = 0; i < 5 && [14, 23, 24].includes(h.state) && !h.dead && !play.w.exited; i++) { // from an edge with DOWN and A, then to the middle
    nes.pad = 4; for (let k = 0; k < 4; k++) s.frame();
    if (h.state === 23) { nes.pad = 0x84; for (let k = 0; k < 4; k++) s.frame(); }
    nes.pad = 0; goTo(0, 0);
  }
  up(12);
  // a creature or a push block may have moved him away or into the air meanwhile: again, but not if he stood there
  for (let i = 0; i < 4 && !h.dead && !play.w.exited && (Math.abs(h.x - play.w.exit.x) > 8 || h.x === play.w.exit.x + 8 || h.y !== play.w.exit.y || h.vy || h.stunned || thrown); i++) { goTo(0, 0); up(12); }   // or he stands on something else than the floor by now: up() sees whether he could have left
  if (!play.w.exited && noFloor()) return;                            // a bomb that was still burning above took it since
  assert(play.w.exited || h.dead || thrown, `seed ${play.seed} level ${play.level}: UP at the exit does nothing: he is at ${h.x - play.w.exit.x},${h.y - play.w.exit.y} state ${h.state} stunned ${h.stunned} paused ${play.w.paused} vy ${h.vy}`);
}
function waitScreen(s, name) {
  const { nes } = s;
  for (let i = 0; i < 150 && s.word('LOADMASK') !== 30; i++) s.frame();
  for (let i = 0; i < 6; i++) s.frame();
  drawScreen(name, want); drawScore(bag(s).money, want); same(nes, name); result.screens++;
}
// REMEMBER runs once in VIEW, before the picture, and then before each step: the second time all is ready to be followed.
function enter(s, seed, level, g, carried) {
  let play, times = 0;
  s.fresh = null; const kept = s.kept; s.kept = undefined;
  s.before = () => {
    if (!s.fresh || ++times < 2) return;
    s.before = null;
    const actualSeed = seed ?? seedNow(s.nes);
    play = follow(s, actualSeed, level, g ?? generate(actualSeed, level, kept ?? {}), { carried, ...kept });
    result.carried += !!carried;
    s.before();
  };
  for (let i = 0; !play; i++) { assert(i < 500, `no level appears after ${s.lastAt}: PAUSED ${s.byte('PAUSED')} LOADING ${s.word('LOADING')} WISH ${s.word('WISH')} TICKS ${s.byte('TICKS')} DEADLINE ${s.nes.ram[s.sym.LATE]}`); s.frame(); }
  return play;
}
// A new cave keeps the character chosen at the changing door, but no items.
function enterAfterRestart(s, previous) {
  const { isDamsel, isTunnelMan } = previous.g.state;
  s.kept = { isDamsel, isTunnelMan };
  const play = enter(s, undefined, 1);
  assert.notEqual(play.seed, previous.seed);
  assert.equal(s.byte('HHERO'), isDamsel ? 1 : isTunnelMan ? 2 : 0);
  const hp = isTunnelMan ? 2 : 4, supplies = isTunnelMan ? 0 : 4;
  assert.equal(play.w.hero.hp, hp);
  assert.deepEqual(play.bar, baseHud(hp, { bombs: supplies, ropes: supplies, money: 0 }, {}, Array(8).fill(32), 1));
  return play;
}
const seedNow = nes => (nes.prgRam[0x1AA0] | nes.prgRam[0x1AA1] << 8 | nes.prgRam[0x1AA2] << 16 | nes.prgRam[0x1AA3] << 24) >>> 0;
// Through the title room: START ends its opening, then he walks to the left door and up into it
function throughTitle(s) {
  let ready = false; const TL_STATE = 0x600, DOOR = 0x48;
  for (let k = 0; !ready || s.nes.prgRam[TL_STATE]; k++) {       // it wipes its RAM as it ends
    assert(k < 900, 'he does not get out of the title room'); const x = s.word('H_X'); ready ||= s.nes.prgRam[TL_STATE] === 3;
    s.nes.pad = k < 20 ? 0 : s.nes.prgRam[TL_STATE] !== 3 ? (k & 8 ? 0x10 : 0) : x > DOOR + 3 ? 2 : x < DOOR - 3 ? 1 : 8; s.frame();
  }
  s.nes.pad = 0;
}
// Out of the room of the scores at once: its door is where he stands. Then the title room, where he comes out of it
function throughScores(s) {
  const inBank = n => s.nes.ram[0x6CE] === (n | 128);
  for (let k = 0, on = 0; !inBank(87); k++) { assert(k < 900, 'he does not get out of the room of the scores'); on += inBank(85); s.nes.pad = on > 90 && on % 16 < 8 ? 8 : 0; s.frame(); }
  s.nes.pad = 0; throughTitle(s);
}
// The same RAM at power-on, START at different moments, then SELECT: every cave is another one
function starts() {
  const { record } = require('./save-record');
  const caves = [];
  const keep = s => {
    for (let i = 0; !s.word('LOADING'); i++) { assert(i < 100, 'nothing starts'); s.frame(); }
    s.nes.pad = 0; untilShown(s);
    caves.push(s.nes.prgRam.slice(0, COLS * ROWS));
  };
  for (let i = 0; i < 20; i++) {
    const s = machine();
    s.nes.prgRam.set(record(), 0x3F00); // returning cartridges enter the procedural Mines
    for (let k = 0; k < 40 + i + (i > 9 ? 57 * (i - 9) : 0); k++) s.frame();
    s.nes.pad = 0x10; s.frame(); s.frame(); s.nes.pad = 0; s.frame();
    throughTitle(s);
    for (let k = 0; k < 400 && !(s.word('LOADMASK') === 0 && s.word('LOADING')); k++) s.frame();
    untilShown(s); caves.push(s.nes.prgRam.slice(0, COLS * ROWS));
    if (i % 7 === 0) { s.nes.pad = 0x20; for (let k = 0; k < 5; k++) s.frame(); assert(!s.word('LOADING') && !s.word('WISH'), 'SELECT without a pause'); s.nes.pad = 0x10; s.frame(); s.frame(); s.nes.pad = 0; newCave(s); keep(s); }
  }
  for (let i = 0; i < caves.length; i++) for (let j = 0; j < i; j++) {
    let n = 0;
    for (let k = 0; k < COLS * ROWS; k++) n += caves[i][k] !== caves[j][k];
    assert(n > 100, `caves ${j} and ${i} are nearly the same: ${n} cells differ`);
  }
  result.starts = caves.length;
}
function job(from, to) {
  if (!from) { starts(); Object.assign(result, { lost: 0, stolen: 0, spent: 0, first: 0, whole: 0, effects: {}, pieces: {}, pictured: {}, dearest: {}, silent: {} }); }
  const s = machine(), { nes, sym } = s;
  if (process.env.PAUSE) nes.prgRam.set(require('./save-record').record(), 0x3F00);
  let r = 77 + from;
  const rnd = n => ((r = (Math.imul(r, 1664525) + 1013904223) >>> 0) >>> 8) % n;
  for (let i = 0; i < 20 + (SMOKE ? from % 40 : from); i++) s.frame();
  drawScreen('notice', want); same(nes, 'notice'); result.screens++;
  result.lost = 0;
  const ask = (seed, level, state) => {
    if (s.byte('PAUSED') === 8) closePausePage(s);
    [seed, seed >>> 8, seed >>> 16, seed >>> 24, level, pack(state), state.isDamsel ? 1 : state.isTunnelMan ? 2 : 0].forEach((v, i) => { nes.prgRam[0x1AA0 + i] = v; });
    for (const n of ['DEFILED', 'KALI_GIFT', 'KALI_SEEN']) s.poke(n, 0); s.set('KALI_FAVOR', 0);   // as NEW-CAVE does: this way into a level goes round it
    s.set('WISH', 3);
  };
  // Select: when it is let go, and only if it was down alone
  buttonTests(s, ask);
  let done = from, total = 0;
  while (done < to) {
    if (process.env.ONLY && done !== +process.env.ONLY) { done++; continue; }
    // any seed; every fifth place takes the next dark level
    const i = done;
    let seed = Math.imul(i + 1, 0x9E3779B1) >>> 0, level = 1 + i % 4, state = i % 8 === 3 || i % 8 === 4 ? { thiefLevel: 1 } : i % 8 === 2 ? { thiefLevel: 2 } : {};
    if ((i % 5 === 1 || FOCUS === 'dark') && level > 1) while (!generate(seed, level, state).flags.dark) seed = (seed + 1) >>> 0;
    if (i % 3 === 2 && i % 6 !== 5 || i % 12 === 0) state = {};
    const shop = i % 3 === 2 && i % 6 !== 5 || i % 12 === 0 ? [6, 7, 1, 2, 3, 4, 5][(i / 3 | 0) % 7] : 0;   // each kind of shop in turn
    if (shop) { if (level === 1) level = 2 + i % 3; while (generate(seed, level, state).flags.shop !== ['none', 'General', 'Bomb', 'Weapon', 'Rare', 'Clothing', 'Craps', 'Kissing'][shop]) seed = (seed + 1) >>> 0; }
    else if (i % 3 === 1 && !(i % 5 === 1 && level > 1)) { const f = ['giantSpider', 'altar', 'idol', 'lockedChest'][(i / 3 | 0) % 4]; if (level === 1 && i % 2) level = 2 + i % 3; if (level === 1 && 'altar lockedChest'.includes(f)) level = 3; while (!generate(seed, level, state).flags[f]) seed = (seed + 1) >>> 0; }
    else if (i % 6 === 5) while (!hangingAltar(generate(seed, level, state))) seed = (seed + 1) >>> 0;
    if (FOCUS && FOCUS !== 'rope') { // FOCUS=dark, altar or keepers: only dark levels, or levels with an altar and somebody to lay on it, or with a shop and a second shopkeeper who waits at the exit
      level = 2 + i % 3; state = FOCUS === 'keepers' ? { thiefLevel: 1 + i % 2 } : {};
      const ok = g => FOCUS === 'dark' ? g.flags.dark : FOCUS === 'keepers' ? g.flags.shop : g.flags.altar && !g.flags.dark && (g.flags.damsel || [...g.things].some(t => (t.type ?? t) === THING.caveman)); while (!ok(generate(seed, level, state))) seed = (seed + 1) >>> 0; }
    if (SMOKE && i === from && level < 5) state[MANY ? 'isTunnelMan' : 'isDamsel'] = true;
    let g = generate(seed, level, state);
    // a bomb takes ten hearts
    s.poke('LIFE', shop ? 60 : i % 2 ? 1 + i % 4 : 35); s.poke('WANTED', state.thiefLevel ?? 0);
    ask(seed, level, state);
    let play = enter(s, seed, level, g);
    for (;;) {
      const leave = done % 2 === 0 || done + 1 >= to;
      playLevel(s, play, rnd, leave); done++;
      if (s.smoked) { done = to; break; }
      const h = play.w.hero;
      if (play.w.exited) { // over the picture to the next level; after the last one a new cave
        for (let k = 0; k < 90 && !s.word('LOADING'); k++) s.frame();
        const hp = h.hp; play.end();
        assert.equal(play.leaving, 32, 'steps through the exit');
        assert.equal(s.byte('LIFE'), hp, 'hearts before the kiss');
        const counted = tally(s, level, rnd, play.time, total += play.time, play), { carried } = play.w; s.kept = { thiefLevel: play.w.state.thiefLevel, murderer: play.w.state.murderer };
        if (level === 4) { s.kept = undefined; untilShown(s); break; }        // level 5 and further: game-areas.js
        if (level === 15) { level = 1; play = enter(s, undefined, 1, undefined, carried); assert.notEqual(play.seed, seed); seed = play.seed; g = play.g; }
        else { level++; g = generate(seed, level, play.w.state); play = enter(s, seed, level, g, carried); }
        assert.equal(play.bar.money, counted.money, 'money in the next level');
        if (done >= to) { for (let k = 0; k < 20; k++) s.frame(); play.end(); break; }
        continue;
      }
      if (h.dead) { // his body falls for two seconds, then the picture, then a new cave
        // Let the relight finish before checking for a START edge the player carried into death.
        for (let k = 0, settled = 0; k < 400 && settled < 3; k++) {
          s.frame();
          settled = s.relit ? 0 : settled + 1;
        }
        if (play.w.paused) { nes.pad = 0x10; s.frame(); s.frame(); nes.pad = 0; for (let k = 0; k < 6; k++) s.frame(); assert(!play.w.paused, 'START does not end the pause'); }
        for (let k = 0; k < 1200 && (!s.word('LOADING') || s.relit); k++) s.frame();   // only against hanging: with ten bombs about, a step takes 7 pictures
        assert(play.steps() - play.died >= 58 &&   // MODETIME 60; the step in which it ends may load before it is compared
           play.steps() - play.died <= 61, `seed ${seed} level ${level}: steps after death: ${play.steps() - play.died}`);
        play.end(); waitScreen(s, 'gameover');
        const kept = (a, n) => { let v = 0; while (n--) v = v * 256 + nes.prgRam[a - 0x6000 + n]; return v; };   // BESTS of save.fth, all 0 at power-on: the RAM is no battery's
        s.deaths = (s.deaths || 0) + 1; s.rich = Math.max(s.rich || 0, kept(0x7F82, 3));
        assert.deepEqual([kept(0x7E5B, 2), kept(0x7E59, 2), kept(0x7E50, 3)], [s.deaths, s.deaths + (s.endings ?? 0), s.rich], 'deaths, plays, most money in the scores');
        nes.pad = 0x10; s.frame(); s.frame(); nes.pad = 0; throughScores(s);
        play = enterAfterRestart(s, play); total = 0;
        for (let k = 0; k < 20; k++) s.frame();
      }
      if (done % 3 === 0) { // SELECT: a new cave
        nes.pad = 0; s.frame(); s.frame(); s.frame();
        if (!play.w.paused) { nes.pad = 0x10; s.frame(); s.frame(); for (let k = 0; k < 6 && !s.byte('PAUSED'); k++) s.frame(); nes.pad = 0;   // the pad is read three times in a step: a late one may miss a press of two pictures
          s.frame(); s.frame(); }
        newCave(s); play.end();
        play = enterAfterRestart(s, play); total = 0;
        for (let k = 0; k < 20; k++) s.frame();
      }
      play.end();
      break;
    }
  }
  if (!SMOKE || s.musicFrames >= 8) assert(s.music, 'no music');
  result.dearest = { [result.whole]: s.dearest };
  assert.equal(nes.warnings.size, 0, [...nes.warnings].join('; '));
}
// What game.lua plays again in MesenCE: for each level its HEAD, then per step the pad, a new place or 0,0, the state afterwards
// and, for some steps, the picture that is then on the screen.
function expectFile() {
  const s = machine(), { nes, sym } = s, out = [], num = v => [v & 255, v >> 8 & 255];
  for (const n of ['notice', 'gameover']) { drawScreen(n, want); if (n === 'gameover') drawScore(0, want); out.push(Buffer.from(want)); }
  let levels = 0, total = 0, r = 9, carried, film, place = [0, 0];
  const rnd = n => ((r = (Math.imul(r, 1664525) + 1013904223) >>> 0) >>> 8) % n;
  const cut = (play, asked) => { // end of a level: asked = 0: it comes behind the last one, else the test asks for it: 1 + 2 * WANTED
    const h = nes.prgRam.slice(0x1AA0, 0x1AA7);
    film = { head: [asked, ...h.subarray(0, 7)], steps: [], pictures: new Map() };
    s.film = { put(x, y) { place = [x, y]; },
      step(pad, p) { film.steps.push([pad, ...num(place[0]), ...num(place[1]), ...STATE.flatMap(([n, w]) => w === 2 ? num(s.word(n)) : [s.byte(n)])]); place = [0, 0]; },
      picture(step, picture) {
        if (!step || step % 6) return;
        const pixels = Buffer.from(picture), old = film.pictures.get(step);
        film.pictures.set(step, old === undefined ? pixels : old && old.equals(pixels) ? old : null);
      } };
  };
  const save = over => {
    levels++;
    const pictures = [...film.pictures].filter(p => p[1]);
    out.push(Buffer.from([...film.head, over, ...num(film.steps.length), pictures.length]));
    for (const t of film.steps) out.push(Buffer.from(t));
    for (const [step, p] of pictures) out.push(Buffer.from(num(step)), p);
    if (over === 1) out.push(Buffer.from(want));                            // the count after it
  };
  for (let i = 0; i < 40; i++) s.frame();
  for (const [seed, first, state, n] of [[0x12345678, 1, {}, 2], [3, 3, {}, 1], [0xCAFEBABE, 4, { thiefLevel: 1 }, 1], [77, 2, {}, 1]]) {
    let level = first, g = generate(seed, level, state);
    [seed, seed >>> 8, seed >>> 16, seed >>> 24, level, pack(state), 0].forEach((v, i) => { nes.prgRam[0x1AA0 + i] = v; });
    s.poke('LIFE', 4); s.poke('WANTED', state.thiefLevel ?? 0); for (const n of ['DEFILED', 'KALI_GIFT', 'KALI_SEEN']) s.poke(n, 0); s.set('KALI_FAVOR', 0); s.set('WISH', 3); cut(null, 1 + 2 * (state.thiefLevel ?? 0));   // game.lua does the same
    for (let k = 0; k < n; k++) {
      const play = enter(s, seed, level, g, k ? carried : undefined);
      playLevel(s, play, rnd, k + 1 < n || n === 1);
      for (let i = 0; i < 150 && !s.word('LOADING'); i++) s.frame();
      const { exited, hero } = play.w; carried = play.w.carried; play.end();
      if (exited) tally(s, level, null, play.time, total += play.time, play);
      save(exited ? 1 : hero.dead ? 2 : 0);
      if (hero.dead) put3(s, 'MONEY', 0);                                  // as game.lua does before the last picture
      if (exited && k + 1 === n) untilShown(s);                            // the next level is on its way: not to be disturbed
      if (!exited || k + 1 === n) break;
      level++; g = generate(seed, level, play.w.state); cut(play, 0); film.head = [0, seed, seed >>> 8, seed >>> 16, seed >>> 24, level, 0, 0].map(v => v & 255);
    }
  }
  fs.writeFileSync(path.join(dir, 'expect.bin'), Buffer.concat([Buffer.from([levels, STATE.length, ...STATE.map(t => t[1])]), Buffer.from(STATE.map(t => t[0]).join(' ') + '\n'), ...out]));
  console.log(`${levels} levels, ${result.steps} steps, ${result.exits} exits, ${result.deaths} deaths, ${result.places} places`);
}
const STATE = [['H_X', 2], ['H_Y', 2], ['H_VX', 2], ['H_VY', 2], ['H_STATE', 1], ['H_HP', 1], ['FRAMENO', 1], ['CAMX', 2], ['CAMY', 2], ['MODE', 1], ['MRANDOM', 2]];
// A quiet pot at (216, 122), with room for every particle.
function jarOutcome() {
  const s = machine(), seed = 722001, level = 1, state = {};
  s.calm = true;
  for (let i = 0; i < 40; i++) s.frame();
  [seed, seed >>> 8, seed >>> 16, seed >>> 24, level, pack(state), 0]
    .forEach((v, i) => { s.nes.prgRam[0x1AA0 + i] = v; });
  s.poke('LIFE', 50);
  s.poke('WANTED', 0);
  for (const n of ['DEFILED', 'KALI_GIFT', 'KALI_SEEN']) s.poke(n, 0);
  s.set('KALI_FAVOR', 0);
  s.set('WISH', 3);
  const play = enter(s, seed, level, generate(seed, level, state));
  play.place = () => {
    play.place = null;
    Object.assign(play.w.hero, {x: 198, y: 120});
    s.set('H_X', 198);
    s.set('H_Y', 120);
    for (const n of ['H_DIRTY', 'H_NEAR_DIRTY', 'H_COL_DIRTY']) s.poke(n, 1);
    s.poke('H_WIN_SAFE', 0);
  };
  for (let i = 0; i < 60 && play.steps() < 12; i++) s.frame();
  const now = play.steps();
  s.nes.pad = 0x40;
  for (let i = 0; i < 10 && play.steps() === now; i++) s.frame();
  s.nes.pad = 0;
  for (let i = 0; i < 48; i++) s.frame();
  assert.equal(result.jars, 1);
  assert.equal(result.scenes['particle 28'], 4);
  play.end();
  console.log(`ok   ${result.steps} steps and ${result.pictures} pictures, one jar and four particles`);
}
// Deterministic outcome checks for the altar and the two-keeper encounters.
function altarOutcomes() {
  function start(seed, level, state = {}) {
    const s = machine();
    s.calm = true;
    for (let i = 0; i < 40; i++) s.frame();
    [seed, seed >>> 8, seed >>> 16, seed >>> 24, level, pack(state), 0]
      .forEach((v, i) => { s.nes.prgRam[0x1AA0 + i] = v; });
    s.poke('WANTED', state.thiefLevel ?? 0);
    s.poke('LIFE', 50);
    for (const n of ['DEFILED', 'KALI_GIFT', 'KALI_SEEN']) s.poke(n, 0);
    s.set('KALI_FAVOR', 0);
    s.set('WISH', 3);
    return { s, play: enter(s, seed, level, generate(seed, level, state)) };
  }
  function until(s, ready, name, limit = 120) {
    for (let i = 0; i < limit && !ready(); i++) s.frame();
    assert(ready(), name);
  }
  function place(s, play, x, y) {
    play.place = () => {
      play.place = null;
      Object.assign(play.w.hero, { x, y });
      s.set('H_X', x); s.set('H_Y', y);
      for (const n of ['H_DIRTY', 'H_NEAR_DIRTY', 'H_COL_DIRTY']) s.poke(n, 1);
      s.poke('H_WIN_SAFE', 0);
    };
    until(s, () => !play.place, 'place the hero');
  }
  function altar(play) {
    const cell = play.w.kind.indexOf(KIND.sacAltarLeft);
    assert(cell >= 0, 'level has an altar');
    return { x: cell % COLS * 16, y: Math.floor(cell / COLS) * 16 };
  }
  function favor(s, w, wanted, gift) {
    assert.equal(w.favor, wanted);
    assert.equal(s16(s.word('KALI_FAVOR')), 2 * wanted);
    assert.equal(w.kaliGift, gift);
    assert.equal(s.byte('KALI_GIFT'), gift);
  }
  for (const [name, seed, level, source, status, before, after, gift] of [
    ['stunned caveman and first gift', 249, 2, 28, 98, 7, 9, 1],
    ['dead caveman', 249, 2, 28, 99, 0, 1, 0],
    ['stunned damsel', 265, 3, 18, 2, 0, 8, 1],
  ]) {
    const { s, play } = start(seed, level), w = play.w, a = altar(play);
    place(s, play, a.x + 56, a.y + 8);
    const victim = play.mobs().find(o => o.source === source);
    assert(victim, name);
    until(s, () => play.slot(victim) !== undefined, name + ' wakes');
    const slot = play.slot(victim);
    const dead = status === 99, damsel = victim.type === 'damsel';
    Object.assign(victim, { x: a.x + (damsel ? 8 : 0), y: a.y - (damsel ? 8 : 16), vx: 0, vy: 0,
      hp: dead ? 0 : victim.hp, status, counter: 120, deadBody: dead });
    for (const [field, value] of [['OX', victim.x], ['OY', victim.y], ['OVX', 0], ['OVY', 0]]) {
      s.poke(field + 'L', value, slot); s.poke(field + 'H', value >> 8, slot);
    }
    s.poke('OHP', victim.hp, slot); s.poke('OXF', status, slot); s.poke('OTIMERL', 120, slot);
    s.poke('OSTATUS', s.byte('OSTATUS', slot) | 2, slot);
    if (dead) s.poke('CWAIT', s.byte('CWAIT', slot) | 128, slot);  // a body whose death was already counted
    w.favor = before; s.set('KALI_FAVOR', 2 * before);
    until(s, () => w.stats.sacrifices === 1, name + ' sacrificed');
    assert.equal(s.byte('OTYPE', slot), 0, name + ' removed');
    for (let i = 0; i < 24; i++) s.frame();                                   // THE or YOUR sacrifice stands in the picture
    assert.equal(play.said.says?.n, +damsel, name + ': whose sacrifice');
    favor(s, w, after, gift);
    play.end();
    console.log('PASS', name, 'favour', after, 'gift count', gift);
  }
  {
    const { s, play } = start(249, 2), w = play.w, a = altar(play);
    place(s, play, a.x + 16, a.y - 8);
    w.mode = 1; s.poke('IG_MODE', 1);
    const bombs = w.bombs;
    s.nes.pad = 0x44;
    until(s, () => w.bombs < bombs, 'bomb placed on altar');
    s.nes.pad = 0;
    place(s, play, a.x + 72, a.y + 8);
    until(s, () => w.kaliPunish === 1, 'altar punishes the bomb', 350);
    assert.equal(w.defiled, 1);
    assert.equal(s.byte('DEFILED'), 1);
    assert.equal(s.byte('KALI_SEEN'), 1);
    assert.equal(s.byte('ALTARCOL'), 0);
    favor(s, w, -16, 0);
    play.end();
    console.log('PASS altar defiled by bomb, favour -16');
  }
  {
    const { s, play } = start(1, 3, { thiefLevel: 1 });
    const keepers = play.mobs().filter(o => o.type === 'shopkeeper');
    assert.equal(keepers.length, 2);
    place(s, play, 200, 424);
    until(s, () => keepers.every(o => play.slot(o) !== undefined), 'both keepers loaded');
    assert.equal(new Set(keepers.map(play.slot)).size, 2);
    for (const o of keepers) assert.equal(s.byte('OEXTRA', play.slot(o)) & 15, o.style);
    for (let i = 0; i < 16; i++) s.frame();
    play.end();
    console.log('PASS a shopkeeper and an exit guard in separate slots');
  }
}
// One step in which a shopkeeper takes his shotgun up and is made to drop it again: the new one often gets the slot of the old one.
// oShopkeeper.gml, event 4_670 destroys the one he touches, 107-115 makes another, so in the list it leaves its place and comes last.
function gunTwice() {
  const s = machine(), state = {}, seed = 1, level = 3;
  s.calm = true;
  for (let i = 0; i < 40; i++) s.frame();
  [seed, 0, 0, 0, level, pack(state), 0].forEach((v, i) => { s.nes.prgRam[0x1AA0 + i] = v; });
  s.poke('WANTED', 0); s.poke('LIFE', 50); for (const n of ['DEFILED', 'KALI_GIFT', 'KALI_SEEN']) s.poke(n, 0); s.set('KALI_FAVOR', 0); s.set('WISH', 3);
  const play = enter(s, seed, level, generate(seed, level, state)), w = play.w, h = w.hero;
  const keeper = play.mobs().find(o => o.type === 'shopkeeper'), guns = () => w.objects.filter(o => o.type === 'shotgun' && !o.dead);
  const until = (ready, what, limit = 200) => { for (let i = 0; i < limit && !ready(); i++) s.frame(); assert(ready(), `${what}: he ${h.x},${h.y} v ${h.vx},${h.vy} hp ${h.hp} state ${h.state}; shopkeeper ${keeper.x},${keeper.y} status ${keeper.status} gun ${keeper.hasGun}`); };
  const before = (what, change) => { play.place = () => { if (change() !== false) play.place = null; }; until(() => !play.place, what); };   // right before a step of the console
  const at = (o, slot, x, y) => { Object.assign(o, { x, y, vx: 0, vy: 0 }); [['OX', x], ['OY', y], ['OVX', 0], ['OVY', 0]].forEach(([n, v]) => { s.poke(n + 'L', v, slot); s.poke(n + 'H', v >> 8, slot); }); s.poke('OSTATUS', s.byte('OSTATUS', slot) | 2, slot); };
  const X = keeper.x + 40, Y = keeper.y;   // nothing hangs over him there
  const hero = () => { h.hp = 90; s.set('H_HP', 90); h.x = X + 8; h.y = Y - 24; s.set('H_X', h.x); s.set('H_Y', h.y); for (const n of ['H_DIRTY', 'H_NEAR_DIRTY', 'H_COL_DIRTY']) s.poke(n, 1); s.poke('H_WIN_SAFE', 0); };
  until(() => play.steps() > 20, 'the level runs');
  before('the hero is put there', hero);
  until(() => play.slot(keeper) !== undefined, 'the shopkeeper is there');
  let same = 0;
  for (let round = 0; round < 10; round++) {
    before('he is over him', () => { if (h.vx || h.vy || h.stunned || h.invincible) return false; at(keeper, play.slot(keeper), X, Y); hero(); });
    let old;
    before('he falls on him', () => {
      if (h.y + 8 + (h.vy >> 8) + 1 < keeper.y) return false;
      const slot = Array.from({ length: 64 }, (_, i) => i).find(i => s.byte('OTYPE', i) === THING.shotgun), k = play.slot(keeper);
      old = guns()[0]; at(keeper, k, X, Y); if (old && slot !== undefined) at(old, slot, X + 8, Y + 8);
      keeper.status = 2; keeper.counter = 0; s.poke('OXF', 2, k); s.poke('OTIMERL', 0, k);
    });
    for (let i = 0; i < 4; i++) s.frame();
    if (old?.dead && guns().length === 1 && !keeper.hasGun) same++;
    for (let i = 0; i < 12; i++) s.frame();
  }
  assert(same > 1, 'taken and dropped in one step: ' + same);
  play.end();
  console.log(`PASS a shotgun taken and dropped in one step, ${same} times`);
}
// The ghost touches a big gem in the step in which a giant spider dies: her gems are made in her step, the diamond in the collision behind all steps. Then he takes the diamond.
function gemOrder() {
  for (const [what, wakes] of [['a gem that is awake', true], ['a gem that sleeps far away', false]]) {
    const s = machine(), state = {}, seed = 1016310481, level = 4;
    s.calm = true;
    for (let i = 0; i < 40; i++) s.frame();
    [seed, seed >>> 8, seed >>> 16, seed >>> 24, level, pack(state), 0].forEach((v, i) => { s.nes.prgRam[0x1AA0 + i] = v; });
    s.poke('WANTED', 0); s.poke('LIFE', 50); for (const n of ['DEFILED', 'KALI_GIFT', 'KALI_SEEN']) s.poke(n, 0); s.set('KALI_FAVOR', 0); s.set('WISH', 3);
    const play = enter(s, seed, level, generate(seed, level, state)), w = play.w, h = w.hero, one = t => w.objects.find(o => o.type === t && !o.dead);
    const until = (ready, text, limit = 300) => { for (let i = 0; i < limit && !ready(); i++) s.frame(); assert(ready(), `${what}: ${text}: he ${h.x},${h.y} v ${h.vx},${h.vy} hp ${h.hp} state ${h.state}; ${play.mobs().filter(o => /giant|ghost/.test(o.type)).map(o => `${o.type} ${o.x},${o.y} hp ${o.hp}`)}`); };
    const before = (text, change) => { play.place = () => { if (change() !== false) play.place = null; }; until(() => !play.place, text); };   // right before a step of the console
    const at = (o, x, y) => { const slot = play.slot(o); Object.assign(o, { x, y, vx: 0, vy: 0 }); [['OX', x], ['OY', y], ['OVX', 0], ['OVY', 0]].forEach(([n, v]) => { s.poke(n + 'L', v, slot); s.poke(n + 'H', v >> 8, slot); }); s.poke('OSTATUS', s.byte('OSTATUS', slot) | 2, slot); return slot; };
    const hero = (x, y) => { Object.assign(h, { x, y, vx: 0, vy: 0, hp: 90 }); for (const [n, v] of [['H_HP', 90], ['H_X', x], ['H_Y', y], ['H_VX', 0], ['H_VY', 0]]) s.set(n, v); for (const n of ['H_DIRTY', 'H_NEAR_DIRTY', 'H_COL_DIRTY']) s.poke(n, 1); s.poke('H_WIN_SAFE', 0); };
    until(() => play.steps() > 20, 'the level runs');
    const hang = one('giantSpiderHang'), gem = play.items().find(o => o.type === 'rubyBig' && !o.buried);
    if (wakes) before('he is at the gem', () => hero(gem.x - 32, gem.y - 20));   // it lies in a hole of the floor, he stands beside it
    if (wakes) { until(() => play.slot(gem) !== undefined, 'the gem wakes'); for (let i = 0; i < 20; i++) s.frame(); }
    assert((play.slot(gem) !== undefined) === wakes, what);
    before('he is under her', () => hero(hang.x + 16, hang.y + 40));
    until(() => one('giantSpider') && play.slot(one('giantSpider')) !== undefined, 'she falls');
    before('the ghost is due', () => { play.time = 4499; s.set('LTIME', 4499); });
    until(() => one('ghost') && play.slot(one('ghost')) !== undefined, 'the ghost is there');
    const spider = one('giantSpider'), ghost = one('ghost'), X = hang.x + 16, Y = hang.y + 40;
    before('he is over her', () => { if (h.stunned || h.invincible || spider.hit) return false; hero(X, Y); at(ghost, gem.x - 200, gem.y); });
    before('he falls on her', () => {
      if (h.vy < 512) return false;
      const slot = at(spider, h.x - 16, h.y - 8); spider.hp = 1; s.poke('OHP', 1, slot);
      at(ghost, gem.x - 8, gem.y - 8);
    });
    until(() => one('diamond'), 'the ghost touches the gem', 12);
    assert(spider.dead, what + ': she dies in that step');
    const live = play.items(), stone = one('diamond'), k = live.indexOf(stone);
    assert(live[k - 1]?.type === 'paste', `${what}: made in the order ${live.slice(Math.max(0, k - 3), k + 3).map(o => o.type)}`);
    before('he goes to the diamond', () => { hero(stone.x, stone.y - 4); at(ghost, 336, 480); });
    until(() => stone.dead, 'he takes it', 120);
    for (let i = 0; i < 12; i++) s.frame();
    play.end();
    console.log(`PASS ${what}: her gems, then the diamond; ${play.steps()} steps equal to the reference`);
  }
}
// A bomb takes the ceiling from over a lamp (oSolid.gml:35-43): in a dark cave, in a shop, the red one. Then he picks the lamp up, walks and throws it.
function lampsFall() {
  for (const [seed, level, what] of [[6, 2, 'dark cave'], [5, 3, 'shop'], [19, 3, 'red, in a shop']]) {
    const s = machine(), state = {}; s.calm = true;
    for (let i = 0; i < 40; i++) s.frame();
    [seed, 0, 0, 0, level, pack(state), 0].forEach((v, i) => { s.nes.prgRam[0x1AA0 + i] = v; });
    s.poke('WANTED', 0); s.poke('LIFE', 50); for (const n of ['DEFILED', 'KALI_GIFT', 'KALI_SEEN']) s.poke(n, 0); s.set('KALI_FAVOR', 0); s.set('WISH', 3);
    const g = generate(seed, level, state), play = enter(s, seed, level, g), w = play.w, h = w.hero;
    const until = (ready, text, limit = 200) => { for (let i = 0; i < limit && !ready(); i++) s.frame(); assert(ready(), `${what}: ${text}: he ${h.x},${h.y} hp ${h.hp} state ${h.state}`); };
    const put = (x, y) => { play.place = () => { play.place = null; Object.assign(h, { x, y, vx: 0, vy: 0, hp: 90 }); s.set('H_HP', 90); s.set('H_X', x); s.set('H_Y', y); s.set('H_VX', 0); s.set('H_VY', 0); for (const n of ['H_DIRTY', 'H_NEAR_DIRTY', 'H_COL_DIRTY']) s.poke(n, 1); s.poke('H_WIN_SAFE', 0); }; until(() => !play.place, 'he is put there'); };
    let i = 0; while (![THING.lamp, THING.lampRed].includes(g.things[i])) i += 4;
    const c = g.things[i + 1], r = g.things[i + 2], solid = (x, y) => kindFlags[g.kind[y * COLS + x]] & 1, lamps = () => w.objects.filter(o => LAMP_ITEMS.includes(o.type) && !o.dead);
    let floor = r; while (!solid(c, floor + 1)) floor++;
    until(() => play.steps() > 10, 'the level runs');
    put(c * 16 + 8, floor * 16 + 8);
    w.mode = 1; s.poke('IG_MODE', 1);
    const bombs = w.bombs; s.nes.pad = 0x44; until(() => w.bombs < bombs, 'a bomb is put down'); s.nes.pad = 0;
    const away = []; for (let y = r - 4; y < r + 6; y++) for (let x = c - 9; x < c + 10; x++) if (x > 1 && x < COLS - 2 && y > 1 && y < g.rows - 1 && Math.hypot(x - c, y - r) > 4 && !g.kind[y * COLS + x] && solid(x, y + 1)) away.push([Math.hypot(x - c, y - r), x, y]);
    const [, ax, ay] = away.sort((a, b) => a[0] - b[0])[0]; put(ax * 16 + 8, ay * 16 + 8);
    const bomb = () => w.objects.find(o => o.type === 'bomb' && !o.dead);
    let moved = false;
    play.place = () => { const b = bomb(); if (!b || b.fuse > 4) return; play.place = null; moved = true;
      const slot = Array.from({ length: 64 }, (_, n) => n).find(n => s.byte('OTYPE', n) === 0xE8), x = c * 16 + 8, y = r * 16 + 8; Object.assign(b, { x, y, vx: 0, vy: 0, static: false });
      for (const [n, v] of [['OX', x], ['OY', y], ['OVX', 0], ['OVY', 0]]) { s.poke(n + 'L', v, slot); s.poke(n + 'H', v >> 8, slot); } s.poke('OSTATUS', 2, slot); };
    until(() => moved && lamps().length, 'the lamp falls', 400);
    const [lamp] = lamps();
    until(() => !lamp.vy && play.steps() > 160, 'it lies');
    for (let n = 0; n < 40; n++) s.frame();                                    // its light settles
    put(lamp.x, lamp.y - 4); w.mode = 0; s.poke('IG_MODE', 0); s.nes.pad = 0x44; until(() => w.held === lamp, 'he takes it');
    for (const [pad, n] of [[0, 8], [0x80, 20], [4, 10], [0x40, 4], [0, 60]]) { s.nes.pad = pad; for (let k = 0; k < n; k++) s.frame(); }
    play.end();
    console.log(`PASS a lamp falls, ${what}: ${lamp.type} now at ${lamp.x},${lamp.y}, held ${w.held === lamp}, ${play.steps()} steps`);
  }
}
// He pushes a block off a ledge, past an arrow trap: oArrowTrapTest.gml, collision with oMoveableSolid
function blockTraps() {
  for (const [seed, level, c, r, d, tc, tr] of [[21, 2, 36, 6, -1, 32, 7], [1150, 1, 28, 7, 1, 31, 9], [834, 1, 36, 3, -1, 34, 6]]) {
    const s = machine(), state = {}; s.calm = true;
    for (let i = 0; i < 40; i++) s.frame();
    [seed & 255, seed >> 8, 0, 0, level, pack(state), 0].forEach((v, i) => { s.nes.prgRam[0x1AA0 + i] = v; });
    s.poke('WANTED', 0); s.poke('LIFE', 50); for (const n of ['DEFILED', 'KALI_GIFT', 'KALI_SEEN']) s.poke(n, 0); s.set('KALI_FAVOR', 0); s.set('WISH', 3);
    const play = enter(s, seed, level, generate(seed, level, state)), w = play.w, h = w.hero, block = w.objects.find(o => o.type === 'pushBlock' && o.x === c * 16 && o.y === r * 16), trap = w.objects.find(o => o.type === 'arrowTrap' && o.c === tc && o.r === tr);
    const until = (ready, text, limit = 300) => { for (let i = 0; i < limit && !ready(); i++) s.frame(); assert(ready(), `seed ${seed}: ${text}: he ${h.x},${h.y} state ${h.state}; block ${block.x},${block.y}`); };
    until(() => play.steps() > 10, 'the level runs');
    play.place = () => { play.place = null; Object.assign(h, { x: (c - d) * 16 + 8, y: r * 16 + 8 }); s.set('H_X', h.x); s.set('H_Y', h.y); for (const n of ['H_DIRTY', 'H_NEAR_DIRTY', 'H_COL_DIRTY']) s.poke(n, 1); s.poke('H_WIN_SAFE', 0); };
    until(() => !play.place, 'he is put there');
    s.nes.pad = d > 0 ? 1 : 2; until(() => block.y > r * 16 || trap.fired, 'the block falls'); s.nes.pad = 0;
    assert(block.y > r * 16, 'it must be the block');
    // gameStepEvent.gml:243-254 adds gravity first and stops on the first blocked pixel.
    const fullFall = [1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7, 8];
    const expected = seed === 21 ? [...fullFall.slice(0, 6), 1, 0, 0, 0, 0, 0] :
      seed === 834 ? [...fullFall.slice(0, 11), 4] : fullFall;
    let last = r * 16, thuds = 0;
    for (let i = 0; i < expected.length; i++) {
      assert.equal(block.y - last, expected[i], `seed ${seed}: fall step ${i + 1}`);
      last = block.y;
      if (s.byte('OLDNOISE') === 11) thuds++;
      const step = play.steps();
      until(() => play.steps() > step, 'one fall step');
    }
    assert.equal(thuds, seed === 1150 ? 0 : 1, `seed ${seed}: landing thud`);
    until(() => trap.fired, 'the trap fires');
    for (let i = 0; i < 40; i++) s.frame();
    play.end();
    console.log(`PASS a falling push block sets off a trap: seed ${seed}, ${play.steps()} steps`);
  }
}
// Compare the real renderer while moving and while publishing artificial LOOK-only edits.
function wallEdges() {
  const s = machine(), { nes, sym } = s, seed = 7, level = 1, state = {};
  const g = generate(seed, level, state), spots = [[232, 40], [56, 152], [120, 72], [392, 120], [88, 120], [408, 56]];
  s.calm = true;
  for (let i = 0; i < 40; i++) s.frame();
  [seed, 0, 0, 0, level, pack(state), 0].forEach((v, i) => { nes.prgRam[0x1AA0 + i] = v; });
  for (const n of ['DEFILED', 'KALI_GIFT', 'KALI_SEEN', 'WANTED']) s.poke(n, 0);
  s.poke('LIFE', 99);
  s.set('KALI_FAVOR', 0);
  s.set('WISH', 3);
  const play = enter(s, seed, level, g), h = play.w.hero;
  let edits = 0, spot = 0, video = 0, last = 241, ppuOutside = 0;
  s.wallVideo = (a, line) => {
    video++;
    last = Math.max(last, line);
    if (line < 241) ppuOutside++;
  };
  const first = result.pictures, edge = names.bgCaveTop_0_0;
  const actions = s.acts;
  let editNext = false;
  s.acts = () => {
    actions();
    if (!editNext) return;
    editNext = false; // stage preparation already ran; both edits fit in the commit
    const cx = (s.word('CAMX') >> 4) + 4, cy = (s.word('CAMY') >> 4) + 2;
    if (s.byte('QCOUNT') > 30) return;
    for (let dx = 0; dx < 2; dx++) {
      const cell = cy * COLS + cx + dx;
      play.look[cell] = edge;
      nes.prgRam[sym.LOOK - 0x6000 + cell] = edge;
      const tail = s.byte('QTAIL');
      s.poke('QUEUE', cx + dx, tail);
      s.poke('QUEUE', cy, (tail + 1) & 63);
      nes.ram[sym.QTAIL] = (tail + 2) & 63;
      nes.ram[sym.QCOUNT]++;
      edits++;
    }
  };
  for (let i = 0; result.pictures - first < 600; i++) {
    assert(i < 1500 && !h.dead && !play.w.exited, 'wall trial must remain in its cave');
    if (i % 48 === 12) {
      const [x, y] = spots[spot++ % spots.length];
      play.place = () => {
        play.place = null;
        Object.assign(h, { x, y });
        s.set('H_X', x); s.set('H_Y', y);
        s.sincePut = 0;
        for (const n of ['H_DIRTY', 'H_NEAR_DIRTY', 'H_COL_DIRTY']) s.poke(n, 1);
        s.poke('H_WIN_SAFE', 0);
      };
    }
    if (i % 48 === 9) editNext = true;
    s.frame();
  }
  play.end();
  assert(edits >= 20 && result.moving > 100 && video > 0, 'both edits and scrolling must be exercised');
  assert.equal(ppuOutside, 0, 'all NMI video transfers must be in vblank');
  console.log(JSON.stringify({ pictures: result.pictures - first, steps: result.steps, scrolling: result.moving,
    edits, skipped: result.skipped, late: result.late, nmiVideoWrites: video, lastVideoLine: last }));
}
// Enter a cave with a compass. The first step draws before the harness installs its gear fixture.
function compassEntry() {
  const seed = 3319579783, level = 3, state = { thiefLevel: 1 };
  const s = machine(), { nes } = s;
  s.calm = true;
  for (let i = 0; i < 40; i++) s.frame();
  [seed, seed >>> 8, seed >>> 16, seed >>> 24, level, pack(state), 0].forEach((v, i) => { nes.prgRam[0x1AA0 + i] = v; });
  s.poke('LIFE', 4);
  s.poke('WANTED', state.thiefLevel);
  for (const n of ['DEFILED', 'KALI_GIFT', 'KALI_SEEN']) s.poke(n, 0);
  s.set('KALI_FAVOR', 0);
  s.set('WISH', 3);
  for (let i = 0; !s.word('LOADING'); i++) { assert(i < 120, 'the cave starts to load'); s.frame(); }
  for (let i = 0; i < 8; i++) s.frame();
  s.set('H_GEAR_LO', 0x100); s.set('TALKGEAR', 0x100);
  const play = enter(s, seed, level, generate(seed, level, state));
  assert(play.w.equipment.compass, 'the entrance carries a compass');
  const compare = s.eye, arrowPixel = 215 * 256 + 44;
  let arrow = false, gone = false;
  s.eye = () => {
    compare();
    if (nes.screen[arrowPixel] === 0x16) arrow = true;
    else if (arrow) gone = true;
  };
  const idle = n => n === PADS.length ? PADS.indexOf(0) : n - 1;
  playLevel(s, play, idle, false, 12);
  assert(arrow && gone, 'the first compass arrow is shown, then cleared');
  assert(!(s.byte('H_GEAR_HI') & 1) && !play.w.equipment.compass, 'both sides cleared the compass');
  play.end();
  console.log('PASS compass entry: shown and cleared, ' + result.pictures + ' pictures equal to the reference');
}

if (WALL_TEST) wallEdges();
else if (process.argv[2] === 'compass-entry') compassEntry();
else if (process.argv[2] === 'jar-outcome') jarOutcome();
else if (process.argv[2] === 'altar-outcomes') altarOutcomes();
else if (process.argv[2] === 'gun-twice') gunTwice();
else if (process.argv[2] === 'gem-order') gemOrder();
else if (process.argv[2] === 'lamps') lampsFall();
else if (process.argv[2] === 'block-traps') blockTraps();
else if (process.argv[2] === 'expect') expectFile();
else if (process.send) {
  process.on('message', ([from, to]) => {
    try { job(from, to); } catch (e) { result.checks.push(process.env.TRACE ? e.stack : e.message); }
    process.send(result, () => process.disconnect());
  });
} else {
  const t = Date.now(), all = { ...result, scenes: {}, states: {}, effects: {}, pieces: {}, pictured: {}, dearest: {}, silent: {}, checks: [] };
  let open = JOBS;
  for (let j = 0; j < JOBS; j++) {
    const p = fork(__filename, [LEVELS, JOBS, LOAD]);
    let r = null;
    p.on('message', m => { r = m; });
    p.on('exit', code => {
      if (!r) all.checks.push(`process ${j} ended with ${code} and no result`);
      else for (const k in all) {
        if (k === 'checks') all.checks.push(...r.checks);
        else if (k === 'dearest') all[k] = { ...all[k], ...r[k] };
        else if (typeof all[k] === 'object') for (const n in r[k]) all[k][n] = (all[k][n] ?? 0) + r[k][n];
        else all[k] = MOST.includes(k) ? Math.max(all[k], r[k]) : all[k] + r[k];
      }
      if (--open) return;
      // Late pictures: the game then waits, and all is compared as always. The limits, for all runs with this ROM in parts of the same size together, from 20 levels on:
      const LIMITS = { Calm: 300, Fuse: 30, Blast: 4 }, partsFile = path.join(dir, 'late-parts.json'), id = require('crypto').createHash('sha1').update(fs.readFileSync(path.join(root, 'build/mines.nes'))).digest('hex') + ' ' + LEVELS;
      let known = {}; try { known = JSON.parse(fs.readFileSync(partsFile)); } catch {}
      if (known.id !== id) known = { id, parts: {} };
      const own = { levels: all.levels }; for (const k in LIMITS) { own[k + 'Steps'] = all[k.toLowerCase() + 'Steps']; own['late' + k] = all['late' + k]; }
      if (!LOAD && !all.checks.length) { known.parts[FROM] = own; fs.writeFileSync(partsFile, JSON.stringify(known)); }
      const sums = {}; for (const p of LOAD || all.checks.length ? [own] : Object.values(known.parts)) for (const k in p) sums[k] = (sums[k] ?? 0) + p[k];
      const judged = sums.levels >= 20, slow = Object.keys(LIMITS).filter(k => sums['late' + k] * LIMITS[k] > sums[k + 'Steps']);
      // The 12 steps after he was put to a new place, where many things wake at once, have a number and a limit of their own: one in 40 of all steps.
      const good = SMOKE ? !all.checks.length && all.steps > 0 : !all.checks.length && (LOAD === 'late' ? all.late > 0 : !(judged && slow.length) && all.lateMost <= 3 && all.late - all.lateInPlay <= all.steps / 40) && !all.lost && !all.stolen && all.levels >= LEVELS && (LEVELS < 30 || all.exits && all.deaths > all.spiked + all.crushed && all.spiked && all.crushed && all.altars && all.pushed && all.fell && all.webs && all.meetings > 1000 && all.arrows && all.skulls && all.awake && all.hurt && all.killed && all.picked && all.carried && all.jars && all.rests && all.bombs && all.booms && all.blown && all.gold && all.broken && all.ropes && all.stuck && all.runs && all.runBombs && [3, 4, 5, 6, 7, 8, 12, 13, 16].every(n => all.effects[n])); // short runs do not meet everything
      console.log(`${good ? 'ok  ' : 'FAIL'} ${all.levels} levels (${all.dark} dark), ${all.steps} steps equal to the reference, ${all.pictures} pictures equal, ${all.moving} of them scrolling, ${all.blocks} with moving blocks (${((Date.now() - t) / 1000).toFixed(0)} s)`);
      console.log(`     steps in each state ${JSON.stringify(all.states)}; put to ${all.places} places; ${all.exits} exits, ${all.deaths} deaths (${all.spiked} on spikes, ${all.crushed} inside a wall), blocks pushed in ${all.pushed} and falling in ${all.fell} steps, ${all.webs} webs broken, ${all.altars} halves of altars fallen; ${all.screens} still screens; ${all.starts} starts with the same RAM give different caves`);
      console.log(`     creatures: ${all.values} values equal, ${all.awake} steps of awake ones, ${all.crowd} at once at most; hero hurt ${all.hurt} times, ${all.killed} creatures killed; ${all.crowded} pictures with more than 8 sprites on a line, ${all.leftOut} sprites left out for want of a window, ${all.full} pictures that filled all 64 sprite pieces, ${all.packed} levels left early as more than 16 things had been made there`);
      console.log(`     things: ${all.things} steps of them, ${all.rests} as part of the background; picked up ${all.picked} times, taken to the next level ${all.carried} times, ${all.jars} jars broken; return stack down to 0${(0x200 - all.stack).toString(16)} (limit 0170); the boulder at an altar ${all.kept} times`);
      console.log(`     effects played ${JSON.stringify(all.effects)}; pictures not compared as the queue of cells was not empty: ${all.skipped}`);
      console.log(`     late pictures in play ${all.lateInPlay}, 1 in ${(all.steps / all.lateInPlay).toFixed(0)} steps, at most ${all.lateMost} in a step (limit 3); of ${sums.levels} levels with this ROM: ${Object.entries(LIMITS).map(([k, n]) => `${{ Calm: 'without a bomb', Fuse: 'while a bomb burns', Blast: 'in an explosion' }[k]} ${sums['late' + k]} in ${sums[k + 'Steps']} steps (limit 1 in ${n}${slow.includes(k) ? ', MISSED' : ''})`).join(', ')}${judged ? '' : ', not judged below 20 levels'}; in the 12 steps after he was put somewhere ${all.late - all.lateInPlay}, 1 in ${(all.steps / (all.late - all.lateInPlay)).toFixed(0)} of all steps (limit 40); frames without a sound tick ${all.lost}${all.lost ? ' ' + Object.keys(all.silent).join('; ') : ''}; multiplier used inside the NMI ${all.stolen}; longest generation ${(all.spent / 1789.773).toFixed(0)} ms`);
      console.log(`     dearest step: first half ready after ${Math.round(all.first)} of 29,780 cycles, all of it after ${Math.round(all.whole)} of 56,200 (two pictures, less the lines under the picture); the creatures' part of a step ${Math.round(all.mobs)} at most`);
      console.log(`     the dearest: ${Object.entries(all.dearest).pop()?.join(' cycles: ')}`);
      console.log(`     the picture was still on its way to where things wake in ${all.away} steps, all after he was put somewhere\n     push blocks put beside creatures ${all.moved} times, ${all.meetings} steps of creatures near a block off the grid; ${all.arrows} arrow traps fired, ${all.unmade} times a blast found nothing where a thing was never near him, ${all.missed} things went through a creature that was not loaded yet (only just after he was put somewhere), ${all.outside} through one that sleeps outside the picture, ${all.skulls} skeletons killed; ${all.back} times a thing in a wall far away gave its slot back, ${all.priced} goods not loaded yet still had their price for a wanted thief put onto them, at most ${all.slots} of the 64 slots in use as the things begin their step, ${all.noRoom} times none for a look, bullet or the like; ${all.behind} things woken by a blast and listed behind it in the same step; pictures of each kind ${JSON.stringify(all.pictured)}`);
      console.log(`     longest NMI up to the sound: ${all.nmi} cycles\n     dark levels: the light was behind for at most ${all.lightLag} pieces of work (limit 120), ${all.lampLag} where a lamp waited its turn, ${all.awayLag} outside of the picture (limit 900); pieces: ${Object.entries(all.pieces).map(([n, k]) => `${n} pieces in ${k} steps`).join(', ')}${LOAD ? `; with the load "${LOAD}"` : ''}`);
      console.log(`     in shops and at crates ${JSON.stringify(all.scenes)}; said ${Object.keys(all.texts).length} of the ${Says.count} texts: ${Object.keys(all.texts).join(', ')}`);
      console.log(`     tests of Select ${all.selects}, pauses with Select down ${all.held}`);
      console.log(`     bombs thrown ${all.bombs}, explosions ${all.booms}, ${all.together} at once at most, ${all.blown} blocks of the walls blown away, ${all.gold} of them with gold, ${all.broken} push blocks; bombs that stick in ${all.stuck} steps, ${all.runBombs} thrown with Down in a run; runs with Down ${all.runs} steps; ropes ${all.ropes}; the window moved for looking up or down in ${all.looked} steps; ${all.queue} cells in the queue at most`);
      for (const c of all.checks) console.log('     ' + c);
      process.exitCode = good ? 0 : 1;
    });
    p.send([FROM + Math.floor(LEVELS * j / JOBS), FROM + Math.floor(LEVELS * (j + 1) / JOBS)]);
  }
}
