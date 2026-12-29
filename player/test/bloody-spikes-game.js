#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// node player/test/bloody-spikes-game.js [folder for pictures]
// Spikes under whoever dies on them turn red in build/mines.nes and stay so: oEnemy.gml 173, oDamsel.gml 147, oPlayer1.gml 1961-1982.
// Each creature is taken where its level has it, gets spikes below and falls on them. The rule is checked cell by cell in the whole map,
// also that nothing but LOOK changes, that `bloodless` ones leave nothing, a scroll away and back, and a bomb. game.js and
// game-areas.js follow the same rule in play with bloody-spikes.js; levels 13-16 have no spikes in the original,
// and the ROM has no moving scarab.
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), root = path.join(__dirname, '../..');
process.chdir(root);
const createNes = require('../nes'), { THING } = require('../../compiler/things'), { KIND, kindFlags, flags } = require('../../compiler/kinds'), { generate } = require('../../reference/gen');
const sym = Object.fromEntries(fs.readFileSync('build/title/game.sym', 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const rom = fs.readFileSync('build/mines.nes'), out = process.argv[2], COLS = 42, LOOK = 0x910, AREAS = ['mines', 'jungle', 'ice', 'temple', 'olmec'];
const N = n => sym[n] ?? assert.fail('no ' + n), cells = [];
const names = AREAS.map(a => JSON.parse(fs.readFileSync(`build/art/${a}/looks.json`)));
if (out) fs.mkdirSync(out, { recursive: true });

function start(level, seed, kit = {}, state = 0) {
  const n = createNes(rom), rd = (a, i = 0) => { a = N(a) + i; return a < 0x800 ? n.ram[a] : n.prgRam[a - 0x6000]; };
  const wr = (a, v, i = 0) => { a = N(a) + i; if (a < 0x800) n.ram[a] = v & 255; else n.prgRam[a - 0x6000] = v & 255; };
  const until = (test, most, what) => { for (let f = 0; !test(); f++) { assert(f < most, what); n.frame(); } };
  until(() => rd('WEB_LEVEL') === N('WEB_READY'), 400, 'no notice');
  wr('GEN_STATE', state); for (let i = 0; i < 4; i++) wr('HEAD', seed >>> 8 * i, i); wr('WEB_LEVEL', level); wr('WISH', 3);
  until(() => rd('WEB_LEVEL') === N('WEB_PRACTICE'), 400, 'no practice'); for (const [k, v] of Object.entries(kit)) wr(k, v);
  until(() => rd('LTIME') + 256 * rd('LTIME', 1) > 4, 900, 'the level does not start');
  const g = { n, rd, wr, level, seed, area: rd('AREA_NUMBER'), rows: rd('ROWS'), word: (a, i = 0) => (rd(a, i) | rd(a, i + 1) << 8) << 16 >> 16,
    put: (a, v) => { wr(a, v); wr(a, v >> 8, 1); }, frames(k, pad = 0) { n.pad = pad; for (; k > 0; k--) n.frame(); n.pad = 0; }, kind: () => n.prgRam.slice(0, COLS * g.rows), look: () => n.prgRam.slice(LOOK, LOOK + COLS * g.rows) };
  g.sharp = names[g.area].sSpikes; g.red = names[g.area].sSpikesBlood;
  g.hero = (x, y) => { g.put('H_X', x); g.put('H_Y', y); g.put('H_VX', 0); g.put('H_VY', 0); g.put('H_FALL', 0); wr('H_HP', 90); wr('H_HP', 0, 1); };
  g.slots = type => Array.from({ length: 64 }, (_, i) => i).filter(i => rd('OTYPE', i) === type);
  g.at = i => ({ x: rd('OXL', i) | rd('OXH', i) << 8, y: rd('OYL', i) | rd('OYH', i) << 8 });
  g.set = (c, r, kind, look) => { n.prgRam[r * COLS + c] = kind; n.prgRam[LOOK + r * COLS + c] = look; wr('GRID_EPOCH', rd('GRID_EPOCH') + 1); wr('MDIRTY', 1); };
  return g;
}
const shoot = (n, name, zoom = 3) => { if (!out) return; const { encodePng } = require('../../compiler/art-png'), { PALETTE } = createNes, w = 256 * zoom, h = 240 * zoom, d = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = PALETTE[n.screen[(y / zoom | 0) * 256 + (x / zoom | 0)] & 63]; d.set([c >> 16 & 255, c >> 8 & 255, c & 255, 255], (y * w + x) * 4); }
  fs.writeFileSync(path.join(out, name + '.png'), encodePng({ w, h, data: d })); };
const redDots = (g, c, r) => { const x0 = c * 16 - g.word('DISPX'), y0 = r * 16 - g.word('DISPY') , reds = [0x05, 0x06, 0x15, 0x16]; let k = 0; for (let y = y0; y < y0 + 48; y++) for (let x = x0; x < x0 + 16; x++) if (x >= 0 && x < 256 && y >= 0 && y < 240 && reds.includes(g.n.screen[y * 256 + x] & 63)) k++; return k; };

// a level with this creature, and a place near it: air two high over a wall, where spikes are put
function find(object, levels, state, from = 1) {
  for (let seed = from; seed < from + 400; seed++) for (const level of levels) {
    const g = generate(seed, level, state ?? {}), o = g.objects?.find(o => o.o === object); if (o) return { level, seed, x: o.x, y: o.y };
  }
  assert.fail('no level with ' + object);
}
function place(g, x, y) {
  const k = g.kind(), f = (c, r) => c < 1 || r < 1 || c >= COLS - 1 || r >= g.rows - 1 ? 1 : k[r * COLS + c], best = [];
  for (let r = 3; r < g.rows - 1; r++) for (let c = 2; c < COLS - 2; c++)
    if (kindFlags[f(c, r + 1)] & flags.solid && [0, 1, 2, 3].every(d => f(c, r - d) === KIND.empty) && [1, 2, 3].every(d => f(c + 1, r - d) === KIND.empty && f(c - 1, r - d) === KIND.empty)) best.push([Math.hypot(c * 16 - x, r * 16 - y), c, r]);
  return best.sort((a, b) => a[0] - b[0])[0]?.slice(1);
}
const SIZE = { damsel: [0, 6], giant: [16, 32] };

function creature(name, object, type, levels, { blood = true, state = {}, big = false, prepare } = {}) {
  let last = 'nothing';
  for (let from = 1, tries = 0; tries < 12; tries++) {
    const p = find(object, levels, state, from); from = p.seed + 1;
    const g = start(p.level, p.seed, {}, state.genBlackMarket ? 2 : state.madeMoai ? 4 : 0); let slot = -1;
    g.hero(p.x + 40, p.y); for (let i = 0; i < 40 && slot < 0; i++) { if (big) g.hero(p.x + 16, p.y + 64); else g.hero(p.x + 40, p.y); g.frames(4); slot = g.slots(type)[0] ?? -1; }
    if (slot < 0) { last = 'it does not wake'; continue; }
    const at = g.at(slot), spot = place(g, at.x, at.y); if (!spot || Math.hypot(spot[0] * 16 - at.x, spot[1] * 16 - at.y) > 120) { last = 'no room'; continue; }
    const [c, r] = spot; g.set(c, r, KIND.spikes, g.sharp); g.frames(2);
    if (prepare) prepare(g, slot);
    const kind = g.kind(), look = g.look(), dx = name === 'damsel' ? 8 : big ? -8 : 0, dy = name === 'damsel' ? 40 : big ? 56 : 44;
    const put = [['OX', c * 16 + dx], ['OY', r * 16 - dy]]; for (const [a, v] of put) { g.wr(a + 'L', v, slot); g.wr(a + 'H', v >> 8, slot); }
    g.wr('OVYL', 0, slot); g.wr('OVYH', 4, slot); g.wr('OVXL', 0, slot); g.wr('OVXH', 0, slot); g.wr('MDIRTY', 1);
    let red = -1; for (let i = 0; i < 90; i++) { g.hero(p.x + 40, p.y); g.frames(1); if (red < 0 && g.look()[r * COLS + c] === g.red) red = i; }
    const died = g.rd('OTYPE', slot) !== type || (g.rd('OHP', slot) << 24 >> 24) <= 0; if (!died && red < 0) { last = 'it has not died'; continue; }
    const k = g.kind(), l = g.look();
    // someone else has died on spikes of the level itself: take another level, here one cell is followed
    if (kind.some((v, i) => v === KIND.spikes && i !== r * COLS + c && l[i] !== look[i])) { last = 'someone else has died'; continue; }
    for (let i = 0; i < k.length; i++) if (kind[i] === KIND.spikes) { assert.equal(k[i], kind[i], name + ': the kind of spikes'); if (i !== r * COLS + c) assert.equal(l[i], look[i], name + ': other spikes'); }
    assert.equal(l[r * COLS + c], blood ? g.red : g.sharp, `${name}, level ${p.level} seed ${p.seed}: LOOK of the spikes at ${c},${r}`);
    cells.push(`${name} ${blood ? 'red after ' + red : 'none'}`); return g;
  }
  assert.fail(name + ': ' + last);
}

// the hero, the way out of the picture and back, then a bomb
function hero(level, seed, label, state = 0, dead = false) {
  let g, spot; for (; ; seed++) { g = start(level, seed, {}, state); spot = place(g, g.word('H_X'), g.word('H_Y')); if (spot) break; }
  const [c, r] = spot; g.set(c, r, KIND.spikes, g.sharp); g.hero(c * 16 + 8, r * 16 - 36); g.put('H_FALL', 20); g.put('H_VY', 0x300);
  if (dead) { g.wr('H_HP', 0xF8); g.wr('H_HP', 0xFF, 1); g.wr('H_DEAD', 1); g.wr('H_STUN', 1); }
  g.frames(60); assert.equal(g.look()[r * COLS + c], g.red, `${label}: the hero's spikes`); assert.equal(g.kind()[r * COLS + c], KIND.spikes, label);
  shoot(g.n, 'hero-' + label); cells.push(`hero ${dead ? 'dead before, ' : ''}${label}`);
}
function stays(level, seed, label, state = 0) {
  let g, spot, kit = { BOMBS: 9, IG_BOMBS: 9 };
  for (; ; seed++) { g = start(level, seed, kit, state); spot = place(g, 330, 270); if (spot) break; }
  // someone has died there: LOOK only, as FX_REDDEN leaves it; the picture must follow on its own when it comes into view
  const [c, r] = spot, i = r * COLS + c; g.set(c, r, KIND.spikes, g.red); const hold = (x, y, k) => { for (; k > 0; k--) { g.hero(x, y); g.frames(1); } };
  const [fc, fr] = place(g, c > 21 ? 40 : 630, r > 16 ? 60 : 500); hold(fc * 16 + 8, fr * 16 - 12, 170); const vx = g.word('DISPX'), vy = g.word('DISPY');
  assert(c * 16 < vx - 16 || c * 16 > vx + 256 || r * 16 < vy - 48 || r * 16 > vy + 240, label + ': the spikes are still in view'); assert.equal(g.look()[i], g.red); hold(c * 16 + 24, r * 16 - 24, 200);
  const dots = redDots(g, c, r); shoot(g.n, 'spikes-' + label); assert.equal(g.look()[i], g.red, label + ' after a scroll'); assert(dots >= 8, `${label}: ${dots} red dots after a scroll`);
  g.wr('BOMBS', 9); g.wr('IG_BOMBS', 9); g.wr('IG_MODE', 1); let away = false;
  g.hero(c * 16 + 24, r * 16 - 24); g.frames(4, 0x44); const bomb = g.slots(N('IT_BOMB'))[0]; assert(bomb !== undefined, label + ': no bomb');   // his bomb is kept over the spikes until it goes off
  for (let f = 0; f < 260 && g.kind()[i] === KIND.spikes; f++) {
    if (g.rd('OTYPE', bomb) === N('IT_BOMB')) for (const [a, v] of [['OX', c * 16 + 8], ['OY', r * 16 + 4]]) { g.wr(a + 'L', v, bomb); g.wr(a + 'H', v >> 8, bomb); }
    g.hero(c * 16 + 24, r * 16 - 36); g.frames(1);
  }
  away = g.kind()[i] !== KIND.spikes; assert(away, label + ': the bomb has left the spikes'); g.frames(20); assert.notEqual(g.look()[i], g.red, label + ': red after the bomb'); assert.notEqual(g.look()[i], g.sharp);
  cells.push(`stays and goes ${label}`);
}
const MINES = [1, 2, 3, 4], JUNGLE = [5, 6, 7, 8], ICE = [9, 10, 11, 12], TEMPLE = [13, 14, 15];
const tests = [
  () => creature('snake', 'oSnake', THING.snake, MINES), () => creature('caveman', 'oCaveman', THING.caveman, MINES),
  () => creature('shopkeeper', 'oShopkeeper', THING.shopkeeper, MINES.slice(1)), () => creature('damsel', 'oDamsel', THING.damsel, MINES),
  () => creature('giant spider', 'oGiantSpiderHang', N('T_GIANT'), MINES, { big: true }),
  () => creature('skeleton', 'oFakeBones', N('T_SKELETON'), MINES, { blood: false }),
  () => creature('frog', 'oFrog', THING.frog, JUNGLE), () => creature('fire frog', 'oFireFrog', THING.fireFrog, JUNGLE), () => creature('monkey', 'oMonkey', THING.monkey, JUNGLE),
  () => creature('man trap', 'oManTrap', THING.manTrap, JUNGLE), () => creature('zombie', 'oZombie', THING.zombie, JUNGLE), () => creature('vampire', 'oVampire', THING.vampire, JUNGLE, { blood: false }),
  () => creature('yeti', 'oYeti', THING.yeti, ICE), () => creature('hawkman', 'oHawkman', THING.hawkman, TEMPLE), () => creature('tomb lord', 'oTombLord', THING.tombLord, TEMPLE, { blood: false }),
  () => hero(2, 7, 'mines'), () => hero(6, 47, 'jungle'), () => hero(10, 8, 'ice'), () => hero(2, 9, 'mines', 0, true),
  () => stays(2, 7, 'mines'), () => stays(6, 61, 'jungle'), () => stays(10, 8, 'ice'),
];
let bad = 0;
for (const t of tests) try { t(); } catch (e) { bad++; console.log('FAIL ' + String(t).slice(6, 60) + ': ' + e.message.split('\n')[0]); }
console.log(`${bad ? 'FAIL' : 'ok'} ${cells.length} of ${tests.length} cases: ${cells.join('; ')}`); process.exitCode = bad ? 1 : 0;
