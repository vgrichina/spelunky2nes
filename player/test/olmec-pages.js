#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
//   node player/test/olmec-pages.js
// Level 16's two pages of sprites (compiler/olmec-pages.js) have the numbers of the mines' pages. Each picture is one of these:
// - as in the mines: the same pixels at the same places as the mines' picture of that number;
// - one that looks different here than in the mines (OWN below): compared, pixel by pixel, with the source picture and the colours named here;
// - of something that never comes to Olmec (NEVER below): empty.
// Needs build/orig and build/art/mines and olmec.
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict'), G = require('../../compiler/game-bank'), { source } = require('../../compiler/art-images');
const root = path.join(__dirname, '../..'), at = dir => f => fs.readFileSync(path.join(root, dir, /^(schr|frame|rope-double)/.test(f) ? 'window' : '', f)), json = f => JSON.parse(f);
const mine = at('build/art/mines'), own = at('build/art/olmec'), sprites = json(mine('sprites.json'));
const windows = dir => fs.readdirSync(path.join(root, dir, 'window')).filter(f => /^schr(-\d+)?\.bin$/.test(f)).sort((x, y) => (+/\d+/.exec(x) || 0) - (+/\d+/.exec(y) || 0)), tiles = (file, dir) => Buffer.concat(windows(dir).map(file));
const old = [undefined, G.GUESTS2].map(g => G.withGuests(mine, sprites, g)), first = tiles(own, 'build/art/olmec').length / 1024;
const made = require('../../compiler/olmec-pages').pages({ file: mine, sprites }, { file: own, sprites: json(own('sprites.json')) }, old, first);
const chr = [tiles(mine, 'build/art/mines'), Buffer.concat([tiles(own, 'build/art/olmec'), made.chr])];
function picture(p, f, chr) {
  const a = p.frames.readUInt16LE(1 + 2 * f), n = p.frames[a], bank = p.windows.banks[f], out = [];
  for (let k = 0; k < n; k++) { const [dy, tile, attr, dx] = p.frames.subarray(a + 1 + 4 * k), w = (bank === 255 ? (tile & 1) * 4 + (tile >> 6) : bank) * 1024 + (tile & 62) * 16; out.push([dy, attr, dx, chr.toString('hex', w, w + 32)].join()); }
  return out;
}
// The mines were repainted for their own palettes: the bat in two layers, the bomb without its lightest grey, the dice in palette 3. The later areas keep
// the plain pictures. The push block that moves has two layers here:
// brown from palette 0, the rest from palette 2. Olmec's olive ($18) is in no palette of sprites, so its middle shade is grey.
// Here: source colour to NES colour, by hand, and the number of pieces.
const DICE = { '000000': 0x0F, '202020': 0x2D, '404040': 0x2D, '808080': 0x2D, c0c0c0: 0x30, ffffff: 0x30 };
const OWN = [
  [/^sBat(Left|Right)$/, 2, { '22123d': 0x01, '2b1c45': 0x01, '482b69': 0x01, '1b0a24': 0x09, f2f0e7: 0x2A }],
  [/^sBomb(Armed)?$/, 1, { '201f1e': 0x0F, '131515': 0x2D, '404040': 0x2D, '808080': 0x30, '800000': 0x2D, c00000: 0x2D, ff4040: 0x30, ff8080: 0x30, ffc0c0: 0x30 }],
  [/^sDice1$/, 2, { '800000': 0x07, c00000: 0x07, ff4040: 0x27, '808080': 0x27, c0c0c0: 0x37, ffffff: 0x37 }],    // its red dots: the brown palette
  [/^sDice([2-6]|Roll)$/, 2, DICE],
  [/^sBlock$/, 4, { '272018': 0x0F, '493c2f': 0x07, '70674e': 0x2D, ad9b68: 0x30 }],
];
// What never comes to Olmec, with the objects of the original that show it. checkNever looks in the original for who makes them.
const NEVER = [
  [/^s(FakeBones|Skeleton)/, ['oFakeBones', 'oSkeleton']], [/^sShop(?!ping)/, ['oShopkeeper']], [/^sGiantSpider/, ['oGiantSpiderHang', 'oGiantSpider']], [/^sGhost/, ['oGhost']],
  [/^s(Boulder|GiantTikiHead|GTHHole)/, ['oGiantTikiHead', 'oBoulder']], [/^sKaliHead/, ['oKaliHead']], [/^sLockedChestOpen$/, ['oLockedChest']],
];
const orig = source(path.join(root, 'build/orig')), never = name => NEVER.some(([r]) => r.test(name));
function checkNever() {
  const gml = Object.fromEntries(['scripts', 'objects'].flatMap(d => fs.readdirSync(path.join(root, 'build/orig', d)).filter(f => f.endsWith('.gml')).map(f => [f.slice(0, -4), fs.readFileSync(path.join(root, 'build/orig', d, f), 'utf8')])));
  // The rooms of the other areas, the level editor, and what has a condition that level 16 does not meet
  const elsewhere = new Set(['scrRoomGen', 'scrRoomGen2', 'scrRoomGen3', 'scrRoomGen4', 'scrRoomGenYeti', 'scrRoomGenMarket', 'scrCreateTileObj', 'scrEntityGen', 'scrTreasureGen', 'scrInitLevel',
    'oGame', 'oPlayer1', 'oSunRoom', 'oSacAltarLeft', 'oManTrap', ...NEVER.flatMap(([, objects]) => objects)]);
  for (const [, objects] of NEVER) for (const o of objects) {
    const makers = Object.keys(gml).filter(n => new RegExp('instance_create\\([^;]*\\b' + o + '\\b').test(gml[n]));
    assert(makers.length, 'nobody makes ' + o);
    for (const m of makers) assert(elsewhere.has(m), `${m} makes ${o}: can it come to Olmec?`);
  }
  const areas = [...gml.scrEntityGen.matchAll(/^(?:else )?if \(global\.levelType == (\d)\)/gm)].map(m => +m[1]);
  assert.deepEqual(areas, [0, 1, 2, 3], 'scrEntityGen puts nothing into level 16');
  for (const [n, text] of Object.entries(gml)) if (n !== 'scrTreasureGen' && /scrTreasureGen\(\)/.test(text)) assert.equal(n, 'scrEntityGen', 'who calls scrTreasureGen');
  // scrInitLevel puts an angry shopkeeper at each exit: Olmec's rooms have none. Its sign 9 would come from the sign 8
  const rooms = [...gml.scrRoomGen5.matchAll(/strTemp = "(\d{80})"/g)].map(m => m[1]);
  assert(rooms.length > 6); for (const r of rooms) assert(!/[89]/.test(r), 'an exit in the rooms of level 16');
  assert.match(gml.oGame, /not isRoom\("rOlmec"\)[^{]*not global\.ghostExists/, 'the ghost stays away from Olmec');
}
checkNever();
// Colours on the screen by place, from the picture's pieces; no two pieces may paint the same place
const palette = own('pal.bin').subarray(16);
function painted(pieces, what) {
  const out = {};
  for (const piece of pieces) {
    const [dy, attr, dx, hex] = piece.split(','), b = Buffer.from(hex, 'hex'); let seen = 0;
    assert.equal(attr & 0x3C, 0, what + ': attributes');
    for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) {
      const at = (y >> 3) * 16 + (y & 7), ink = b[at] >> 7 - x & 1 | (b[at + 8] >> 7 - x & 1) << 1; if (!ink) continue;
      const key = ((dx << 24 >> 24) + (attr & 64 ? 7 - x : x)) + ',' + ((dy << 24 >> 24) + (attr & 128 ? 15 - y : y));
      assert(!(key in out), `${what}: two pieces at ${key}`); out[key] = palette[(attr & 3) * 4 + ink]; seen++;
    }
    assert(seen, what + ': an empty piece');
  }
  return out;
}
function intended(name, shot, colours) {
  const im = orig.sprite(name, shot), { ox, oy } = orig.sprites.get(name), out = {};
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
    const i = (y * im.w + x) * 4; if (im.data[i + 3] < 128) continue;
    const c = im.data.subarray(i, i + 3).toString('hex'); assert(c in colours, `${name} ${shot}: no colour for ${c}`); out[(x - ox) + ',' + (y - oy)] = colours[c];
  }
  return out;
}
// The sprites that show each picture: "name, shot", by the mines' page and frame
const shows = new Map();
for (const [name, s] of Object.entries(sprites)) s.frames.forEach((f, i) => { const k = s.page + ':' + f; if (!shows.has(k)) shows.set(k, []); shows.get(k).push([name, i]); });
let equal = 0, empty = 0; const ownLook = new Set();
made.pages.forEach((p, i) => {
  assert.equal(p.frames[0], old[i].frames[0], 'number of pictures');
  const keys = Object.fromEntries(Object.entries(old[i].at).map(([k, f]) => [f, k]));
  for (let f = 0; f < p.frames[0]; f++) {
    const key = keys[f] ?? (i ? undefined : '0:' + f), all = key === 'rope2' || G.ONLY_ICE[key] ? [[key, 0]] : shows.get(key), what = `page ${i}, picture ${f}, ${all?.map(a => a.join(' ')).join(', ')}`;
    assert(all, what + ': no name');
    const got = picture(p, f, chr[1]), want = picture(old[i], f, chr[0]);
    if (all.every(([name]) => never(name))) { assert(want.length, what + ': the mines have it'); assert.deepEqual(got, [], what + ': never comes to Olmec'); empty++; continue; }
    const look = OWN.find(([r]) => r.test(all[0][0]));
    if (!look) { assert.deepEqual(got, want, what); equal++; continue; }
    assert.equal(got.length, look[1], what + ': pieces');
    for (const [name, shot] of all) { assert.deepEqual(painted(got, what), intended(name, shot, look[2]), what); ownLook.add(name + ' ' + shot); }
  }
});
// every picture of those sprites was seen
const due = Object.entries(sprites).filter(([name]) => OWN.some(([r]) => r.test(name))).flatMap(([name, s]) => s.frames.map((_, i) => name + ' ' + i));
assert.deepEqual([...ownLook].sort(), due.sort(), 'pictures with a look of their own');
console.log(`${equal} pictures equal to the mines', ${ownLook.size} of their own look as in the source, ${empty} empty: ${made.empty.join(', ')}; ${made.used.join('+')} tiles of the damsel in new windows`);
