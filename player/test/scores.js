#!/usr/bin/env node
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// The room of the scores and the battery (forth/forth/scores.fth, save.fth) in OUT/title.nes against createScores and updateBests of reference/front.js.
//   node player/test/scores.js [walk | random | picture | bests | battery] [SEED]    each part takes less than a minute; without a name all of them
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), createNes = require('../nes');
const { createScores, updateBests, SCORES, PAD, STATE } = require('../../reference/front'), pack = require('../../forth/tools/score-pack');
const root = path.join(__dirname, '../..'), OUT = path.resolve(root, process.env.OUT || 'build/title'), rom = fs.readFileSync(OUT + '/title.nes');
const read = f => new Map(fs.readFileSync(`${OUT}/${f}.sym`, 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const own = read('scores'), title = read('title'), game = read('game'), at = n => own.get(n) ?? title.get(n) ?? game.get(n) ?? assert.fail('no ' + n);
const ORDER = [['money', 3], ['time', 2], ['kills', 2], ['saves', 2], ['plays', 2], ['deaths', 2], ['wins', 2]], NEWS = ['money', 'kills', 'saves', 'time'], EFFECT = { click: 26, thump: 33, steps: 28, whip: 3 };
const ZERO = { money: 0, time: 0, kills: 0, saves: 0, plays: 0, deaths: 0, wins: 0 }, roller = s => n => (s = s * 1103515245 + 12345 & 0x7FFFFFFF, (s >> 12) % n);
let compared = 0, steps = 0, frames = 0, late = 0; const met = {}, note = n => { met[n] = (met[n] || 0) + 1; };
const same = (what, got, want, where) => { compared++; if (got !== want) assert.fail(`${what} is ${got}, not ${want}, in ${where}`); };

// A console, and SCORES-MAIN called as if by the game: at the title room's door with 0 to 3
function machine(ram) {
  const m = { hook: null, bad: null, writes: null }, bank = pack.BANK | 128;
  const nes = m.nes = createNes(rom, { powerOnSeed: 9, fast: true, audio: false, watch: ['SCORES-MAIN', 'SC-DRAW', 'SC-LEAVE', 'EFFECT', 'SV-SAVE'].map(at), onExec(pc) {
    if (m.bad || !m.hook || nes.ram[0x6CE] !== bank) return;                 // other banks have code there too
    try { m.hook(pc, nes.state.x); } catch (e) { m.bad = e; }
  } });
  if (ram) nes.prgRam.set(ram);
  m.byte = (n, i = 0) => { const a = (typeof n === 'number' ? n : at(n)) + i; return a < 0x800 ? nes.ram[a] : nes.prgRam[a - 0x6000]; };
  m.put = (n, v, size) => { for (let i = 0; i < size; i++) nes.prgRam[(typeof n === 'number' ? n : at(n)) - 0x6000 + i] = v >> 8 * i & 255; };
  m.word = n => (m.byte(n) | m.byte(n, 1) << 8) << 16 >> 16;
  m.bests = () => { let a = 0; return Object.fromEntries(ORDER.map(([n, size]) => { let v = 0; for (let i = 0; i < size; i++) v += m.byte('BESTS', a++) * 256 ** i; return [n, v]; })); };
  m.setBests = b => { let a = at('BESTS'); for (const [n, size] of ORDER) { m.put(a, b[n], size); a += size; } };
  m.frame = () => { nes.frame(); frames++; if (m.bad) throw m.bad; };
  return m;
}
// from power-on into the room, by the title room's door: TITLE-MAIN is told that it has ended with event 2
function enter(m) {
  let into = false; m.hook = pc => { if (pc === at('SCORES-MAIN') && [0, 5].includes(m.nes.ram[m.nes.state.x])) { /* 5: with the title room's fade */ into = true; m.depth = m.nes.state.x; } };
  const { nes } = m;
  for (let i = 0, room = false; !into; i++) {   // START through the notice only: in the title room it begins a game
    room ||= nes.ram[0x6CE] === 0xD7;
    assert(i < 900, 'no room of the scores'); nes.pad = i & 16 && !room ? PAD.START : 0; m.frame();
    if (i > 100 && nes.ram[0x6CE] === 0xD7) m.put(0x6601, 2, 1);
  }
  nes.pad = 0;
}
function run({ bests = ZERO, news = {}, pads, until, look, m = machine() }) {
  let r = null, k = 0, before = null, done = null, depth = 0, last = 0, sounds = [];
  const { nes } = m; enter(m);
  m.setBests(bests); m.put('NEWS', NEWS.reduce((a, n, i) => a | (news[n] ? 1 << i : 0), 0), 1); m.put('TUNNELS', 0x01020301, 4);
  r = createScores({ bests: { ...bests }, news, roll: () => 0 }); depth = m.depth;
  m.hook = pc => {
    if (done) return;
    if (pc === at('EFFECT')) { if (nes.ram[nes.state.x] !== 255) sounds.push(nes.ram[nes.state.x]); return; }
    if (pc === at('SCORES-MAIN') || pc === at('SV-SAVE')) return;
    assert.equal(nes.state.x, depth + 2, 'the data stack (its pointer is X), step ' + k);
    if (before !== null) {
      r.step(before); steps++; compare(m, r, sounds, `step ${k}, buttons ${before}`);
      if (k > 1 && frames - last !== 2) late++;
    }
    last = frames; sounds = [];
    if (r.event) { assert.equal(pc, at('SC-LEAVE'), 'he goes'); done = 'door'; return; }
    assert.equal(pc, at('SC-DRAW'), `the room ends after step ${k}`);
    if (look) look(nes, r, k);
    if (until && until(r, k)) { done = 'until'; return; }
    before = k ? pads(r, k) : 0; k++; nes.pad = before;
  };
  for (let f = 0; f < 8000 && !done; f++) m.frame();
  assert.equal(nes.warnings.size, 0, [...nes.warnings].join());
  assert(done, `the room stands still after step ${k}: ${JSON.stringify(nes.state)}`); note(done);
  return { m, r };
}
function compare(m, r, sounds, where) {
  const b = (n, i = 0) => m.byte(n, i), h = r.hero, s = (what, got, want) => same(what, got, want, where);
  s('event', b('SC_EVENT'), r.event ? 1 : 0); s('door', b('SC_EXIT') > 0, !!r.exit); s('hero', b('HHERO'), r.who);
  s('x', m.word('H_X'), h.x); s('y', m.word('H_Y'), h.y);
  if (!r.exit) for (const [n, v] of [['H_VX', h.vx], ['H_VY', h.vy], ['H_STATE', h.state], ['H_FACE', h.facing], ['H_WHIPPING', +!!h.whipping], ['H_WHIPTIMER', h.whipTimer || 0]]) s(n, n[2] === 'W' ? b(n) : m.word(n), v);
  s('block x', m.word('H_BLOCKS'), r.block.x); s('block y', m.word(at('H_BLOCKS') + 2), r.block.y);
  s('button', !!b('SC_PUSHED'), r.pushed); s('its counter', b('SC_COUNTER'), r.counter); s('shaking', b('SC_SHAKE'), r.shake);
  s('shift', b('SC_SCROLL') > 0, r.scroll > 0); s('shift at most 8', b('SC_SCROLL') < 9, true); s('sprites shift', b('CAMY'), 24 + b('SC_SCROLL'));
  for (let i = 0; i < 4; i++) s('cup ' + i, b('SC_PRIZES', i), r.prizes[i]);
  s('numbers', JSON.stringify(m.bests()), JSON.stringify(Object.fromEntries(ORDER.map(([n]) => [n, r.bests[n]])))); s('tunnels', b('TUNNELS') | b('TUNNELS', 3) << 8, r.cleared ? 0 : 0x101);
  const mask = (r.section() === 4 && r.prizes[3] === 3 ? 128 : 1 << r.section()) | (!r.section() && r.bests.wins ? 32 : 0) | (!r.section() && !r.pushed && r.block.x > SCORES.warn ? 64 : 0); s('texts', b('SC_MASK'), mask);
  const cries = r.sounds.filter(n => n in EFFECT).map(n => EFFECT[n]); for (const c of cries) s('sound ' + c, sounds.includes(c), true); for (const c of Object.values(EFFECT)) if (!cries.includes(c)) s('no sound ' + c, sounds.includes(c), false);
}
function someBests(roll) { return { money: roll(3) ? roll(300000) : roll(10) * 50000, time: roll(3) ? 300 + roll(800) : 0, kills: roll(160), saves: roll(12), plays: roll(70000) % 65536, deaths: roll(900), wins: roll(3) ? 1 + roll(40) : 0 }; }
// The way up over the ledges, 32 higher each time: he jumps from the free column between them, hangs at the edge and jumps again; at the place of text number s he stays
const climb = s => (r, k) => {
  const h = r.hero, right = [184, 120, 56].includes(h.y), ground = right || [152, 88].includes(h.y);
  if (h.state === STATE.HANGING) return k % 4 ? 0 : PAD.A;
  if (h.state < 10 || h.state > 13 || !ground) return (k % 40 < 36 ? PAD.A : 0) | climb.way;
  if (r.section() === s) return 0;
  climb.way = right ? PAD.RIGHT : PAD.LEFT; const x = right ? 28 : 52;
  return right ? h.x < x ? PAD.RIGHT : k & 1 ? PAD.A | PAD.RIGHT : PAD.RIGHT : h.x > x ? PAD.LEFT : k & 1 ? PAD.A | PAD.LEFT : PAD.LEFT;
};
const crcOf = b => { let c = 0xFFFF; for (const v of b) { c ^= v << 8; for (let i = 0; i < 8; i++) c = (c & 0x8000 ? c << 1 ^ 0x1021 : c << 1) & 0xFFFF; } return c; };
const parts = {
  walk(seed) {
    const roll = roller(seed), full = { money: 987654, time: 599, kills: 130, saves: 9, plays: 12345, deaths: 12300, wins: 45 };
    let { m, r } = run({ bests: full, news: { money: true, kills: true }, pads: (r, k) => r.cleared && r.shake === 0 ? r.hero.x > 26 ? PAD.LEFT : PAD.UP : PAD.RIGHT, until: (r, k) => k > 400 }); assert(r.cleared, 'nothing is cleared');
    run({ bests: full, pads: () => PAD.UP });                            // out at once
    run({ bests: someBests(roll), pads: () => PAD.RIGHT | PAD.B, until: (r, k) => k > 260 });
    run({ bests: someBests(roll), pads: climb(1), until: r => r.section() === 1 && r.hero.y === 56 });
  },
  random(seed) {
    for (let n = 0; n < 10; n++) {
      const roll = roller(seed * 100 + n); let pad = 0, left = 0;
      run({ bests: someBests(roll), news: { money: !roll(2), saves: !roll(2), time: !roll(2), kills: !roll(2) }, until: (r, k) => k > 700, pads: r => {
        const door = r.hero.x < 44 && r.hero.y > 160 && n > 1 ? ~PAD.UP : 255;   // not out at once
        if (left-- > 0) return pad & door;
        left = roll(14); return pad = [0, PAD.LEFT, PAD.RIGHT, PAD.RIGHT, PAD.LEFT, PAD.UP, PAD.DOWN][roll(7)] | (roll(3) ? 0 : PAD.A) | (roll(3) ? 0 : PAD.B) | (roll(5) ? 0 : PAD.UP) & door;
      } });
    }
  },
  picture(seed) {
    const chr = fs.readFileSync(OUT + '/chr.bin'), art = pack.build(), pal = art.record.subarray(0x800), roll = roller(seed); let pixels = 0, places = new Set();
    const show = (bests, news, pads, stop) => {
      const m = machine(); let shift = null, turned = 0;
      m.nes.fast = false; const { r } = run({ m, bests, news, pads, until: (r, k) => (r.section() !== shift ? (shift = r.section(), turned = k) : 0, stop(r, k, k - turned)) });
      for (let i = 0; i < 1; i++) m.nes.frame();
      places.add(r.section());
      const nt = [...art.record.subarray(0, 960)], ex = [...art.record.subarray(0x400, 0x400 + 960)]; ex[0] = ex[1];
      const say = (c, l, s, a) => [...String(s)].forEach((q, i) => { nt[l * 32 + c + i] = q.charCodeAt(0); ex[l * 32 + c + i] = a; }), thing = (n, c, l, w = 2, h = 2) => { for (let i = 0; i < w * h; i++) { const p = (l + (i / w | 0)) * 32 + c + i % w; nt[p] = art.things + n * 4 + i; ex[p] = art.attrs[n * 4 + i]; } };
      r.prizes.forEach((p, i) => { if (p) thing(p - 1, SCORES.prizes[i][1] / 8, SCORES.prizes[i][2] / 8); }); if (r.pushed) thing(3, 22, 24); if (r.prizes[3] === 3) thing(5, 6, 18);
      for (const [x, y, s, yellow] of r.texts()) say(y === 216 ? 3 : x / 8 - 4, y / 8, s, yellow ? 0x7F : 0xFF);
      NEWS.forEach((n, i) => { if (r.news[n]) thing(4, 28, 6 + 2 * i, 2, 1); });
      const hx = m.word('H_X'), hy = m.word('H_Y'), shot = m.nes.screen;
      for (let y = 0; y < 240; y++) for (let x = 0; x < 256; x++) {
        if (Math.abs(x - hx) < 24 && Math.abs(y - hy) < 20) continue;
        let want;
        if (x >= r.block.x && x < r.block.x + 16 && y >= 192 && y < 208) { const i = (x - r.block.x >> 3) * 2 + (y - 192 >> 3), b = 7 - (x - r.block.x & 7), t = i * 16 + (y & 7), v = art.block[t] >> b & 1 | (art.block[t + 8] >> b & 1) << 1; if (v) want = pal[24 + v]; }
        if (want === undefined) { const c = (y >> 3) * 32 + (x >> 3), a = (128 + (ex[c] & 63)) * 4096 + nt[c] * 16 + (y & 7), b = 7 - (x & 7), v = chr[a] >> b & 1 | (chr[a + 8] >> b & 1) << 1; want = pal[v ? (ex[c] >> 6) * 4 + v : 0]; }
        if (shot[y * 256 + x] !== want) assert.fail(`pixel ${x},${y} is ${shot[y * 256 + x]}, not ${want}, section ${r.section()}`); pixels++;
      }
    };
    show({ ...ZERO }, {}, () => 0, (r, k) => k > 20);
    show({ money: 987654, time: 599, kills: 65535, saves: 9, plays: 12345, deaths: 12300, wins: 45 }, { money: 1, kills: 1, saves: 1, time: 1 }, () => 0, (r, k) => k > 20);
    show({ money: 100000, time: 959, kills: 80, saves: 6, plays: 5, deaths: 4, wins: 1 }, { time: 1 }, () => PAD.RIGHT, r => r.block.x === 140);
    show(someBests(roll), {}, () => PAD.RIGHT, (r, k) => r.cleared && r.shake === 0 && r.scroll === 0 && k > 300);
    for (const s of [4, 3, 2, 1]) show(someBests(roll), { money: 1 }, climb(s), (r, k, n) => r.section() === s && n > 20);
    assert.equal(places.size, 5); console.log(`  ${pixels} pixels of 8 pictures equal to the art, all five texts`);
  },
  bests(seed) { // what a game leaves
    const roll = roller(seed), m = machine(), b = { ...ZERO }; let games = 0, news = 0; enter(m);
    // the room ends at once and the title room again, whose door says 2: each time the call is turned into 2 or 3
    let want = null, call = 0;
    m.hook = (pc, x) => {
      if (pc === at('SV-SAVE')) { same('new', m.byte('NEWS'), want[1], 'game ' + games); return; }
      if (pc !== at('SCORES-MAIN')) return;
      if (want) { same('numbers', JSON.stringify(m.bests()), want[0], 'game ' + games); same('sums', m.byte('KILLSUM') | m.byte('SAVESUM') | m.byte('SHORTCUT'), 0, 'game ' + games);
        const slot = [0x3F00, 0x3F80].map(a => [...m.nes.prgRam.subarray(a, a + 25)]).filter(a => a[0] === 0xA5 && a[1] === 2 && crcOf(a.slice(1, 23)) === a[23] + a[24] * 256).sort((a, b) => b[2] + b[3] * 256 - a[2] - a[3] * 256)[0]; assert(slot, 'no good record in the battery'); same('the battery', slot.slice(4, 23).join(), [...m.nes.prgRam.subarray(0x1E00, 0x1E04), ...m.nes.prgRam.subarray(0x1E50, 0x1E5F)].join(), 'game ' + games); same('its number', slot[2] + slot[3] * 256, games, 'game ' + games); want = null; }
      if (games === 300) return;
      if (games % 8 === 0) { Object.assign(b, someBests(roll)); m.setBests(b); }
      const win = !roll(3), g = { money: roll(4) ? roll(400000) : b.money, minutes: roll(5) ? roll(30) : roll(900), part: roll(2000), sum: roll(5) ? roll(200) : roll(3) ? Math.max(0, b.kills - 200 + roll(3)) : 65000, more: Array.from({ length: 24 }, () => roll(8)), saves: roll(16), last: roll(3), usedShortcut: !roll(4) };
      const kills = g.sum + g.more.reduce((a, v) => a + v, 0), damsels = g.saves + g.last;
      const n = updateBests(b, { money: g.money, time: (g.minutes * 2000 + g.part) * 30, kills, damsels, usedShortcut: g.usedShortcut }, win);
      m.put('TUNNELS', roll(4) | roll(200000) << 8, 4); m.nes.ram[x] = win ? 3 : 2; m.put('MONEY', g.money, 3); m.put('GMIN', g.minutes, 2); m.put(at('GMIN') + 2, g.part, 2); m.put('KILLSUM', win ? kills : g.sum, 2); m.put('SAVESUM', win ? damsels : g.saves, 2); m.put('SHORTCUT', +g.usedShortcut, 1); m.put('NEWS', 0, 1);
      for (let i = 0; i < 8; i++) m.put(at('KILLS') + i, g.more[i], 1); for (let i = 0; i < 16; i++) m.put(0x7E13 + i, g.more[8 + i], 1); m.put(0x71F8, g.last, 1);
      want = [JSON.stringify(b), NEWS.reduce((a, q, i) => a | (n[q] ? 1 << i : 0), 0)]; games++; for (const q in n) { news++; note('new ' + q); }
    };
    for (let f = 0; f < 40000 && !(games === 300 && !want); f++) { if (m.nes.ram[0x6CE] === 0xD7) m.put(0x6601, 2, 1); if (m.nes.ram[0x6CE] === 0xD5 && m.byte('SC_EVENT') === 0 && games === 0) m.put('SC_EVENT', 1, 1); m.frame(); }
    assert.equal(games, 300, 'too few games'); assert(news > 20);
    console.log(`  ${games} games`);
  },
  cold() { // power-on with many different contents of the RAM: nothing of it may be left in the hero
    let hung = []; const N = 40;
    for (let i = 1; i <= N; i++) try { const roll = roller(i * 31), ram = new Uint8Array(machine.size ||= machine().nes.prgRam.length); for (let a = 0; a < ram.length; a++) ram[a] = roll(256); run({ m: machine(ram), pads: (r, k) => k < 12 ? 0 : k < 40 ? PAD.RIGHT : k < 50 ? PAD.A | PAD.LEFT : k < 60 ? PAD.B : PAD.DOWN, until: (r, k) => k > 80 }); } catch (e) { hung.push(`${i}: ${e.message.slice(0, 90)}`); }
    assert(!hung.length, `${hung.length} of ${N} starts go wrong: ${hung.slice(0, 4).join('; ')}`);
  },
  battery(seed) {
    const roll = roller(seed), SLOTS = [0x2000 + 0x1F00, 0x2000 + 0x1F80], { m } = run({ bests: ZERO, pads: () => PAD.UP });
    const load = ram => { // power-on with this RAM; what is in BESTS and TUNNELS when the notice waits
      const n = machine(ram); let seen = false; n.hook = pc => { if (pc === at('SCORES-MAIN')) seen = n.nes.ram[n.nes.state.x] === 1; };
      for (let i = 0; i < 40; i++) n.frame(); assert(seen, 'nothing is loaded'); return { ...n.bests(), tunnels: n.byte('TUNNELS') | n.byte('TUNNELS', 1) << 8 | n.byte('TUNNELS', 2) << 16 | n.byte('TUNNELS', 3) << 24 };
    };
    const crc = crcOf;
    const some = () => ({ ...someBests(roll), tunnels: roll(4) | roll(200000) << 8 }), pack3 = (v, n) => Array.from({ length: n }, (_, i) => Math.floor(v / 256 ** i) & 255);
    const record = (gen, s) => { const b = [2, ...pack3(gen, 2), ...pack3(s.tunnels, 4), ...ORDER.flatMap(([n, size]) => pack3(s[n], size))], c = crc(b); return [0xA5, ...b, c & 255, c >> 8]; };
    const empty = { ...ZERO, tunnels: 0 }, ask = (ram, want, where) => { const got = load(ram); same('loaded', JSON.stringify(got), JSON.stringify(want), where); };
    const noise = () => { const a = new Uint8Array(m.nes.prgRam.length); for (let i = 0; i < a.length; i++) a[i] = roll(256); return a; };
    ask(noise(), empty, 'RAM of a new cartridge'); ask(new Uint8Array(m.nes.prgRam.length), empty, 'empty RAM'); ask(new Uint8Array(m.nes.prgRam.length).fill(255), empty, 'RAM of FF');
    for (const [g0, g1, young] of [[1, 2, 1], [2, 1, 0], [65535, 0, 1], [0, 65535, 0], [32767, 32768, 1], [7, 6, 0]]) {
      const a = [some(), some()], ram = noise(); ram.set(record(g0, a[0]), SLOTS[0]); ram.set(record(g1, a[1]), SLOTS[1]); ask(ram, a[young], `records ${g0} and ${g1}`); note('two good');
      for (let i = 0; i < 4; i++) { const broken = ram.slice(), p = [0, 1, 3, 24, 5, 10, 22, 23][roll(8)]; broken[SLOTS[young] + p] ^= 1 << roll(8); ask(broken, a[1 - young], `byte ${p} of record ${young} wrong`); note('one broken'); }
      const both = ram.slice(); both[SLOTS[0] + 4] ^= 1; both[SLOTS[1] + 9] ^= 8; ask(both, empty, 'both wrong'); note('both broken');
    }
    // a save cut short at every byte that it writes: the old state or the new one, never another. The button's own save is taken
    const old = some(), ram = noise(), before = some(); ram.set(record(41, old), SLOTS[0]); ram.set(record(40, before), SLOTS[1]);
    const s = machine(ram), log = []; run({ m: s, bests: some(), pads: () => PAD.RIGHT, look: (nes, r) => { if (!r.cleared) log.start = nes.prgRam.slice(0x2000 + 0x1F00); }, until: r => r.cleared && r.shake < 50 });
    const end = s.nes.prgRam.slice(0x2000 + 0x1F00), start = log.start, after = record(42, empty);
    assert.deepEqual([...end.subarray(0, 0x80)], [...start.subarray(0, 0x80)], 'the good record is touched'); assert.deepEqual([...end.subarray(0x80, 0x80 + 25)], after, 'the new record'); assert.deepEqual([...end.subarray(0x99)], [...start.subarray(0x99)], 'something else is written');
    const writes = [[0, 0], ...after.slice(1).map((v, i) => [i + 1, v]), [0, 0xA5]], now = ram.slice(); now.set(start, 0x3F00);   // the order in SV_WRITE
    ask(now, old, 'no write yet'); for (const [i, [p, v]] of writes.entries()) { now[SLOTS[1] + p] = v; ask(now, i === writes.length - 1 ? empty : old, `current gone after ${i + 1} writes`); note('cut'); }
    // and over a power cycle of the same console, twice
    const again = machine(s.nes.prgRam); for (let i = 0; i < 40; i++) again.frame(); same('after power-on', JSON.stringify(again.bests()), JSON.stringify(ZERO), 'the same RAM');
  },
};
if (require.main === module) for (const name of process.argv[2] ? [process.argv[2]] : Object.keys(parts)) {
  const from = Date.now(); parts[name](+process.argv[3] || 1);
  console.log(`${name}: ${steps} steps, ${compared} comparisons, 0 differences, ${late} steps not of 2 pictures, ${frames} pictures, ${JSON.stringify(met)}, ${((Date.now() - from) / 1000).toFixed(1)} s`);
}
module.exports = { machine, run, climb };
