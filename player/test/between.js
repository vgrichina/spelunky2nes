#!/usr/bin/env node
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// The room between two levels (forth/forth/between.fth) in OUT/title.nes against createTransition of reference/front.js, every step of it,
// and its picture against the art.
//   node player/test/between.js [walk | man | kinds | picture] [SEED]    each part takes less than a minute; without a name all of them
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), createNes = require('../nes');
const { createTransition, LOOT, KILLS, PAD } = require('../../reference/front'), pack = require('../../forth/tools/between-pack'), { decodePng } = require('../../compiler/art-png');
const root = path.join(__dirname, '../..'), OUT = path.resolve(root, process.env.OUT || 'build/title'), GAME = path.resolve(root, process.env.GAME || 'build/levels/game'), ART = path.join(root, 'build/art/screens/'), rom = fs.readFileSync(OUT + '/title.nes');
const read = f => new Map(fs.readFileSync(`${OUT}/${f}.sym`, 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const own = read('between'), game = read('game'), at = n => own.get(n) ?? game.get(n) ?? assert.fail('no ' + n);
const MRESCUED = 0x71F8, STAGE = [100001, 200001, 300001];
const types = new Map([...fs.readFileSync(GAME + '/items/item-types.fth', 'latin1').matchAll(/^(\d+) CONSTANT (IT_\w+)$/gm)].map(m => [m[2], +m[1]]));
let compared = 0, steps = 0, rooms = 0, frames = 0, late = 0; const events = {}, making = [0, 0];
const roller = s => n => (s = s * 1103515245 + 12345 & 0x7FFFFFFF, (s >> 12) % n);

function machine(more = { watch: [], onExec() {} }) {   // more: what else to look at, for between-gen.js
  const m = { nes: null, room: null, bad: null }, bank = pack.BANK | 128, mine = ['BETWEEN-MAIN', 'BT-DRAW', 'BT-LEAVE'].map(at);
  const nes = m.nes = createNes(rom, { powerOnSeed: 5, fast: true, writes: more.writes, onWrite: more.onWrite, watch: mine.concat(more.watch), onExec(pc) {
    more.onExec(pc, m);
    if (!mine.includes(pc) || nes.ram[0x6CE] !== bank || m.bad || !m.room) return;               // other banks have code there too
    try { m.room.exec(pc, nes.state.x); } catch (e) { m.bad = e; }
  } });
  m.byte = (n, i = 0) => { const a = (typeof n === 'number' ? n : at(n)) + i; return a < 0x800 ? nes.ram[a] : nes.prgRam[a - 0x6000]; };
  m.poke = (n, v, i = 0) => { const a = (typeof n === 'number' ? n : at(n)) + i; if (a < 0x800) nes.ram[a] = v & 255; else nes.prgRam[a - 0x6000] = v & 255; };
  m.three = n => m.byte(n) | m.byte(n, 1) << 8 | m.byte(n, 2) << 16;
  m.put = (n, v, size) => { for (let i = 0; i < size; i++) m.poke(n, v >> 8 * i, i); };
  m.frame = () => { nes.frame(); frames++; if (m.bad) throw m.bad; };
  for (let i = 0; i < 30; i++) m.frame();
  [1, 2, 3, 4, 1, 0, 0].forEach((v, i) => { nes.prgRam[0x1AA0 + i] = v; }); m.put('WISH', 3, 2);
  return m;
}
// One room: g as the options of createTransition, stage and given for the tunnel man, life, gear, carry; pads(r, k) -> buttons
function run(m, g, pads, { until } = {}) {
  const shows = () => { for (let i = 0; m.byte('LOADING') || m.byte('WISH'); i++) { assert(i < 600, 'no level appears'); m.frame(); } };
  shows(); if (m.byte('HLEVEL') === 16) { [1, 2, 3, 4, 1, 0, 0].forEach((v, i) => { m.nes.prgRam[0x1AA0 + i] = v; }); m.put('WISH', 3, 2); shows(); }   // behind Olmec comes the ending, not this room
  let last = 0, r = null, k = 0, before = null, done = null, depth = 0, shown = 0;
  const owed = (stage, n) => g.stage === stage ? STAGE[stage] - g.given : stage < g.stage ? 0 : STAGE[n];
  const tunnels = () => [g.stage === 0 ? STAGE[0] - g.given : g.stage === 1 || g.stage > 2 ? 0 : STAGE[2] - g.given, g.stage > 1 ? 0 : g.stage === 1 ? STAGE[1] - g.given : STAGE[1]];
  const area = g.level % 4 ? 0 : g.level / 4, [tunnel1, tunnel2] = tunnels();
  m.room = { exec(pc, x) {
    const { nes } = m, n = nes.ram[x];
    if (pc === at('BETWEEN-MAIN') && n === 1) {
      depth = x; shown = frames; nes.pad = 0;
      m.poke('HLEVEL', g.level); m.put('GAINED', g.xmoney, 3); m.put('MONEY', g.money, 3); m.put('LTIME', g.steps, 2); m.poke('LIFE', g.life);
      if (g.hero !== undefined) m.poke('HHERO', g.hero);
      m.put('GMIN', Math.floor(g.before / 2000), 2); m.put(at('GMIN') + 2, g.before % 2000, 2);
      m.poke('TUNNELS', g.stage); m.put(at('TUNNELS') + 1, g.given, 3); m.poke('H_GEAR_LO', g.gear ?? 0); m.poke('CARRY', g.carry ?? 0);
      [...LOOT, ...KILLS].forEach((kind, i) => { const f = pack.from[i], v = g[kind] || 0; if (kind === 'xdamsels') m.poke(MRESCUED, v); else if (f & 0x80) m.poke(0x7E10 + (f & 127), v); else m.poke(at('KILLS') + f, v); });
      r = createTransition({ ...g, area, tunnel1, tunnel2, xtime: g.steps * 30, time: (g.steps + g.before) * 30 }); return;
    }
    if (pc === at('BETWEEN-MAIN')) {
      assert.equal(n, 2); making[0]++; making[1] = Math.max(making[1], frames - shown); return;
    }
    if (!r) return;
    // The game's own data stack, from which the number has been taken; the steps come in the interrupt and have one of their own
    assert.equal(x, pc === at('BT-LEAVE') || !k ? depth + 2 : at('BT_STACK'), 'the data stack (its pointer is X)');
    if (before !== null) { r.step(before); steps++; compare(m, r, g, `step ${k}, buttons ${before}, of ${JSON.stringify(g)}`); }
    if (r.event) { assert.equal(pc, at('BT-LEAVE'), 'he goes on'); done = 'next'; events.next = (events.next || 0) + 1; assert.equal(m.byte('LIFE'), Math.min(99, g.life + r.life), 'hearts'); m.room = null; return; }
    assert.equal(pc, at('BT-DRAW'), `the room ends after step ${k}`);
    if (k && frames - last !== 2) { late++; } last = frames;
    if (until && until(r, k)) { done = 'until'; m.room = null; return; }
    before = k ? pads(r, k) : 0; k++; nes.pad = before;
  } };
  m.put('WISH', 1, 2);
  for (let i = 0; !done; i++) { assert(i < 6000, `the room stands still after step ${k}`); m.frame(); }
  rooms++; assert.equal(m.nes.warnings.size, 0, [...m.nes.warnings].join());
  return r;
}
function compare(m, r, g, where) {
  const same = (what, got, want) => { compared++; if (got !== want) assert.fail(`${what} is ${got}, not ${want}, in ${where}`); }, b = m.byte;
  same('phase', b('BT_PHASE'), r.phase + 2); same('event', b('BT_EVENT'), +!!r.event); same('hurry', b('BT_HURRY'), +r.hurry); same('counted', m.three('BT_COUNTED'), r.counted); same('money', m.three('MONEY'), r.money);
  same('him', b('BT_SPRITE'), r.walker ? ['run', 'stand', 'exit'].indexOf(r.walker.sprite) : 3);
  if (r.walker) { same('x', b('BT_X'), r.walker.x); same('picture', b('BT_IMAGE'), r.walker.image); same('stopped', b('BT_STOPPED'), +r.walker.stopped); }
  same('damsel', b('BT_DAMSEL'), !r.damsel ? 0 : r.damsel.kissing ? 2 : r.damsel.kissed ? 3 : 1); if (r.damsel) same('her picture', b('BT_DIMAGE'), r.damsel.image * 2);
  same('heart', b('BT_HEART'), r.heart ? r.heart.alarm : 0); if (r.heart) same('y of the heart', b('BT_HEARTY'), r.heart.y);
  same('tunnel man', b('BT_TALK'), r.man ? r.man.talk : 255);
  if (r.man) { same('donation', m.three('BT_DONATE'), r.man.donate); if (r.man.talk === 2) { same('wait', b('BT_WAIT'), r.man.wait); same('held', b('BT_HELD'), Math.min(255, r.man.held)); if (r.man.held > 100) events.fast = (events.fast || 0) + 1; } }
  const stage = b('TUNNELS'), rest = STAGE[stage] - m.three(at('TUNNELS') + 1);   // after the third none is left
  same('first tunnel', stage === 0 || stage === 2 ? rest : 0, r.tunnel1); same('second tunnel', stage === 0 ? STAGE[1] : stage === 1 ? rest : 0, r.tunnel2);
  const count = {}; for (const { kind } of [...r.loot, ...r.kills]) count[kind] = (count[kind] || 0) + 1;
  [...LOOT, ...KILLS].forEach((kind, i) => same(kind, b('BT_SHOWN', i), count[kind] || 0));
  [LOOT, KILLS].forEach((all, row) => {                                     // five of them show; with more they take turns
    const shown = all.filter(n => count[n]).map(n => [...LOOT, ...KILLS].indexOf(n)), page = b('BT_PAGE', row); same('kinds', b('BT_N', row), shown.length); assert(!page || page * 5 < shown.length, 'an empty page ' + where);
    if (page) events.pages = (events.pages || 0) + 1;
    for (let i = 0; i < 5; i++) same('icon ' + i, b('BT_ICON', row * 5 + i), shown[page * 5 + i] ?? 255);
  });
}
const some = (rnd, chance, most) => rnd(chance) ? 0 : 1 + rnd(most);
function gains(rnd, chance) { const g = {}; for (const n of [...LOOT, ...KILLS]) g[n] = some(rnd, chance, 5); g.xdamsels = some(rnd, 2, 1); return g; }
const base = rnd => ({ level: 1 + rnd(15), stage: 0, given: 0, xmoney: rnd(4) ? rnd(9000) : 0, money: rnd(3) ? rnd(60000) : rnd(1000000), steps: rnd(12000), before: rnd(90000), life: 1 + rnd(99) });
function mash(rnd, rare) { let pad = 0, left = 0; return () => { if (left-- <= 0) { left = rnd(16); pad = rnd(rare) ? 0 : [PAD.B, PAD.START, PAD.UP, PAD.DOWN, PAD.A, PAD.LEFT][rnd(6)]; } return pad; }; }
const seedOf = n => (+process.argv[3] || 1) * 7919 + n;
const parts = {
  walk() { // all levels, with and without a damsel, the buttons at random
    const rnd = roller(seedOf(1)), m = machine();
    for (let i = 0; i < 24; i++) { const g = { ...base(rnd), ...gains(rnd, 8), level: 1 + i % 15 }, p = mash(rnd, 6); run(m, g, (r, k) => k > 500 ? (k & 1 ? PAD.B : 0) : p()); }
  },
  man() { // his three tunnels: the first time, greeting, asking, all sorts of sums
    const rnd = roller(seedOf(2)), m = machine();
    for (let i = 0; i < 24; i++) {
      const stage = i % 4, given = i % 8 === 0 ? 0 : stage === 3 ? 0 : i % 3 ? STAGE[stage] - 1 - rnd(40) * 100 : 1 + rnd(4) * 25000, g = { ...base(rnd), level: stage === 3 ? 4 + 4 * rnd(3) : 4 + 4 * stage, stage, given, xdamsels: rnd(2), bats: rnd(3), gold: rnd(3) };
      const way = rnd(5), hold = rnd(4) ? rnd(300) : 0; let asked = 0; events['stage ' + stage + (given ? '' : ' first')] = 1;
      const r = run(m, g, (r, k) => {
        if (k > 1200) return k & 1 ? PAD.B : 0;
        if (!r.man || r.man.talk !== 2) return k % 40 === 39 ? PAD.B : way === 4 && k % 7 === 0 ? PAD.UP : 0;
        asked++; if (asked < hold) return way === 1 && asked % 50 > 40 ? PAD.DOWN : way === 2 ? (asked & 1 ? PAD.UP : 0) : PAD.UP;
        return asked & 1 ? PAD.B : 0;
      });
      events['answer ' + (r.man ? r.man.talk : 'none')] = (events['answer ' + (r.man ? r.man.talk : 'none')] || 0) + 1;
    }
  },
  kinds() { // everything that can be counted, one or two of each; nobody hurries
    const rnd = roller(seedOf(3)), m = machine();
    for (let i = 0; i < 3; i++) { const g = { ...base(rnd), ...gains(rnd, 1 + i), level: 5 + i }; run(m, g, (r, k) => r.phase === 2 && k % 300 === 299 ? PAD.START : 0); }
  },
  picture() { // the art, the texts and the sprites where they belong, in both pictures of a step
    const m = machine(), all = { bats: 2, snakes: 1, spiders: 3, cavemen: 12 }; let pixels = 0, sprites = 0; m.nes.fast = false;
    const shots = [
      [{ level: 1 }, r => !r.walker && r.phase === 2],
      [{ level: 2, xmoney: 12345, money: 987654, ...all, gold: 12, rubies: 1, bigemeralds: 2, diamonds: 1, xdamsels: 1 }, r => !r.walker && r.phase === 2 && r.counted === 12345],
      [{ level: 3, bats: 99, gold: 30, xdamsels: 1 }, r => r.heart && r.heart.alarm === 20],
      [{ level: 4, stage: 0, given: 1, money: 5000, giantspiders: 1, skeletons: 2 }, (r, k) => r.man.talk === 1 && k > 150],
      [{ level: 4, stage: 0, given: 90001, money: 5000, nuggets: 3 }, (r, k) => r.man.talk === 2 && r.man.donate === 700 && k > 150],
      [{ level: 8, stage: 1, given: 1, money: 0 }, (r, k) => r.man.talk === 4 && !r.walker && k > 150],
      [{ level: 12, stage: 2, given: 1, money: 900 }, (r, k) => r.man.talk === 3 && !r.walker && k > 150],
      [{ level: 12, stage: 2, given: 300000, money: 900 }, (r, k) => r.man.talk === 5 && k > 150],
      [{ level: 13, xmoney: 200, money: 200, deadfish: 1, scarabs: 1, idols: 1, skulls: 2, tomblords: 1 }, r => !r.walker && r.phase === 2],
      [{ level: 7, gear: 0x10, carry: types.get('IT_SKULL') }, (r, k) => k === 25],
      [{ level: 6, gear: 0x08 }, r => r.walker && r.walker.sprite === 'exit' && r.walker.image === 5],
    ];
    for (const [opts, when] of shots) {
      const g = { stage: 0, given: 0, steps: 1234, before: 4321, life: 4, xmoney: 0, money: 0, ...opts };
      const r = run(m, g, (r, k) => !r.man || r.man.talk < 1 || r.man.talk > 2 ? 0 : r.man.talk === 1 ? (g.given > 1 || g.level > 4) && k % 8 === 7 ? PAD.B : 0 : r.man.donate < 700 && g.money && g.given < 3e5 ? (k & 1 ? PAD.UP : 0) : g.level === 4 ? 0 : g.given === 3e5 && !r.man.donate ? PAD.UP : k % 20 === 19 ? PAD.B : 0, { until: when });
      m.nes.pad = 0;
      const line = m.byte('BT_DIRTY'), got = look(m, r, g); pixels += got[0]; sprites += got[1]; assert(line >= 0);
      m.poke('BT_EVENT', 2); for (let i = 0; i < 6; i++) m.frame(); m.put('WISH', 3, 2); for (let i = 0; i < 6; i++) m.frame();
    }
    console.log('  ' + pixels + ' pixels of ' + shots.length + ' pictures equal to the art, texts and ' + sprites + ' sprites where they belong');
  },
};
// The text that belongs on the 30 lines: [line, column, text]; the original's words, the places of FRONT-NOTES
function lines(r, g) {
  const out = [[4, 3, 'LEVEL ' + g.level + ' COMPLETED!']], clock = n => { const s = Math.floor(n / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const middle = (y, t) => out.push([y, Math.floor((32 - t.length) / 2), t]), list = (row, all) => {
    const kinds = [...new Set(all.map(o => o.kind))]; assert(kinds.length < 6);
    kinds.forEach((kind, i) => out.push([row, 14 + 4 * i, String(all.filter(o => o.kind === kind).length)]));
  };
  ['TIME', 'LOOT', 'KILLS', 'MONEY'].forEach((t, i) => out.push([7 + 2 * i, 4, t], [7 + 2 * i, 10, '=']));
  if (r.phase > -2) out.push([7, 12, clock(g.steps * 30) + ' / ' + clock((g.steps + g.before) * 30)]);
  list(9, r.loot); list(11, r.kills);
  if (r.phase >= 1 && !r.loot.length) out.push([9, 12, 'NONE']);
  if (r.phase === 2) { if (!r.kills.length) out.push([11, 12, 'NONE']); out.push([13, 12, '$' + r.counted + ' / $' + r.money]); }
  if (r.man) {
    if (r.man.talk === 1) { middle(26, "HEY THERE! I'M THE TUNNEL MAN!"); middle(27, 'I DIG SHORTCUTS.'); }
    if (r.man.talk === 2) { const t = 'I NEED $' + (r.tunnel1 || r.tunnel2); middle(25, 'CAN YOU LEND ME A LITTLE MONEY?'); middle(26, t); middle(27, 'FOR A NEW SHORTCUT.'); out.push([28, Math.floor((32 - t.length) / 2), 'DONATE: ' + r.man.donate]); }
    if (r.man.talk === 3) middle(27, "THANKS! YOU WON'T REGRET IT!");
    if (r.man.talk === 4) { middle(26, "I'LL NEVER GET"); middle(27, 'THIS SHORTCUT BUILT!'); }
    if (r.man.talk === 5) middle(27, 'ONE SHORTCUT, COMING UP!');
  } else if (r.damsel && r.damsel.kissed) middle(27, 'MY HERO!');
  return out;
}
const scene = pack.sceneArt();
function sprites(r, g) { // [x, y, attributes, 32 bytes of the tile] of all that shows
  const out = [], put = (name, i, x, y, turned, behind = 0) => {
    for (const [dy, tile, attr, dx] of scene.pieces(name, i)) { const X = x + (turned ? -dx - 8 : dx); if (X >= 0 && X < 256) out.push([X, y + dy, (turned ? attr ^ 64 : attr) | behind, tile.toString('hex')].join()); } };
  const w = r.walker;
  const quiet = !!r.man;
  if (w && w.sprite === 'exit') { if (g.gear & 16) put('sJetpackBack', 0, w.x, 184); if (g.gear & 8) put('sCapeBack', 0, w.x, 188); put(pack.costume('sPExit', g.hero), w.image, w.x, 184, true); } else if (w) {
    if (g.carry) put(pack.HANDS.find(h => types.get(h[0]) === g.carry)[1], 0, w.x + 4, 186);
    put(pack.costume((w.sprite === 'run' ? 'sRunLeft' : 'sStandLeft') + (quiet ? 'Quiet' : ''), g.hero), w.image, w.x, 184, true);
    if ((!quiet || !r.damsel) && g.gear & 16) put('sJetpackRight', 0, w.x - 4, 183);
  }
  if (r.heart) put('sSmoochHeart', r.heart.alarm & 1, r.heart.x, r.heart.y);
  if (r.damsel) put(pack.costume(r.damsel.kissing ? 'sDamselKissScene' : 'sDamselWaitScene', g.hero), r.damsel.kissing ? Math.floor(r.damsel.image) : 0, 152, 184);
  if (r.man) put(r.heart ? 'sTunnelManQuiet' : 'sTunnelManBetween', 0, 72, 184);
  for (const [all, dx, y] of [[r.loot, 104, 75], [r.kills, 96, 83]]) [...new Set(all.map(o => o.kind))].forEach((kind, i) => put(pack.icon(kind, g.hero), 0, dx + 32 * i, y, false, 32));
  return out.sort();
}
function look(m, r, g) {
  const { nes } = m, area = Math.min(3, g.level - 1 >> 2), want = sprites(r, g), art = decodePng(fs.readFileSync(ART + 'transition' + (area + 1) + '.png')), PAL = createNes.PALETTE;
  const spriteBank = pack.HERO_CHR[g.hero ?? 0];
  for (let i = 0; i < 2; i++) {
    m.frame(); const got = [];
    for (let k = 0; k < 256; k += 4) { const [y, t, a, x] = nes.oam.subarray(k, k + 4); if (y >= 0xEF) continue; const at = 16 + 1048576 + spriteBank * 4096 + (t & 1) * 4096 + (t & 254) * 16; got.push([x, y + 1, a & 0xE3, rom.subarray(at, at + 32).toString('hex')].join()); }
    assert.deepEqual(got.sort(), want, 'sprites of level ' + g.level);
  }
  const palettes = fs.readFileSync(ART + 'transition' + (area + 1) + '.pal');
  for (let row = 0; row < 4; row++)
    assert.deepEqual([...nes.palette.subarray(17 + row * 4, 20 + row * 4)], [...palettes.subarray(17 + row * 4, 20 + row * 4)], 'sprite palette ' + row);
  const man = r.man && fs.readFileSync(ART + 'between-man.chr');
  const damselPose = r.damsel?.kissing ? Math.floor(r.damsel.image) + 2 : 1;
  const texts = lines(r, g), taken = new Set([4, 7, 9, 11, 13, 14, 25, 26, 27, 28]), tile = c => c === ' ' ? null : c;
  const rows = [...taken].map(y => { const s = Array(32).fill(' '); for (const [ty, x, t] of texts) if (ty === y) [...t].forEach((c, i) => { s[x + i] = c; }); return [y, s]; });
  // letters of the status bar's set have their ASCII code; LEVEL, TIME and so on are part of the art
  for (const [y, s] of rows) for (let x = 0; x < 32; x++) { if (!tile(s[x]) || nes.exram[y * 32 + x] % 64 !== 63) continue; const n = nes.vram[y * 32 + x]; assert.equal(String.fromCharCode(n), s[x], 'letter at line ' + y + ' column ' + x + ' of level ' + g.level); }
  for (const [y, s] of rows) if (y > 4 && y < 14 || y > 24) for (let x = 0; x < 32; x++) if (!tile(s[x])) assert(nes.exram[y * 32 + x] % 64 !== 63 || nes.vram[y * 32 + x] === 32, 'a letter too many at line ' + y + ' column ' + x);
  let n = 0;
  const box = (x, y) => want.some(p => { const [X, Y] = p.split(','); return x >= +X && x < +X + 8 && y >= +Y && y < +Y + 16; });
  for (let y = 0; y < 240; y++) if (!taken.has(y >> 3)) for (let x = 0; x < 256; x++) if (!box(x, y)) {
    const at = (y * 256 + x) * 4;
    let expected = art.data[at] << 16 | art.data[at + 1] << 8 | art.data[at + 2];
    if (y >= 176 && y < 192) {
      const sample = (bytes, row) => {
        const bit = 7 - (x & 7);
        return (bytes[row] >> bit & 1) | (bytes[row + 8] >> bit & 1) << 1;
      };
      if (man && x >= 64 && x < 80) {
        const tile = (y - 176 >> 3) * 2 + (x - 64 >> 3);
        expected = PAL[palettes[8 + sample(man, tile * 16 + (y & 7))]];
      } else if (r.damsel && g.hero !== 1 && x >= 144 && x < 160) {
        const tile = (y - 176 >> 3) * 2 + (x - 144 >> 3), id = scene.backgroundFrames[damselPose * 4 + tile];
        expected = PAL[palettes[12 + sample(Buffer.from(scene.backdrop[id], 'hex'), y & 7)]];
      }
    }
    assert.equal(PAL[nes.screen[y * 256 + x]], expected, 'pixel ' + x + ',' + y + ' of level ' + g.level);
    n++;
  }
  return [n, want.length];
}
if (require.main === module) for (const name of process.argv[2] ? [process.argv[2]] : Object.keys(parts)) {
  const from = Date.now(); parts[name]();
  console.log(`${name}: ${rooms} rooms, ${steps} steps, ${compared} comparisons, 0 differences, ${late} steps not of 2 pictures, ${frames} pictures, a level is made in at most ${making[1]}, ${JSON.stringify(events)}, ${((Date.now() - from) / 1000).toFixed(1)} s`);
}
module.exports = { machine, run, parts, at, look };
