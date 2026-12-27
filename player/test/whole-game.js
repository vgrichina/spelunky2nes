#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// One unbroken game: power-on, title, levels 1 to 16, ending, credits, scores, title, a new game. The area tests compare RAM and pictures on each cave step. The final room and ending also check progression.
//   AREAS=all node player/test/whole-game.js NAME [first piece] [last piece]      NAME: one, two, three, special, damsel, tunnel
// Piece n is level n, 17 is the ending. Each is a process of its own that begins at the saved state of the one before (build/whole/NAME/n.state), so a run can go on
// anywhere, with DICE=n for other pads. SEED=n selects the first cave and PICTURES=0 skips saving walkthrough PNGs.
// The fixture supplies equipment, health and a qualifying save. It places the hero at things and doors, and Olmec in the lava.
const fs = require('fs'), path = require('path'), { serialize, deserialize } = require('v8'), assert = require('assert/strict');
const { PORT_PAGE } = require('./credits-text');
const root = path.join(__dirname, '../..'), NAMES = ['one', 'two', 'three', 'special', 'damsel', 'tunnel'], name = process.argv[2];
const chosenSeed = process.env.SEED === undefined ? undefined : Number(process.env.SEED);
if (chosenSeed !== undefined) assert(Number.isInteger(chosenSeed) && chosenSeed >= 1 && chosenSeed <= 0xffffffff, 'invalid SEED');
const out = path.join(root, 'build/whole', name ?? '', chosenSeed === undefined ? '' : String(chosenSeed));
const RUNS = {
  one: { wait: 0, gear: ['gloves', 'compass'] },
  two: { wait: 13, gear: ['capePickup', 'spectacles'] },
  three: { wait: 31, gear: ['paste', 'mitt', 'paraPickup'] },
  special: { wait: 5, gear: ['jetpack', 'springShoes'], flags: ['dark', 'snakePit', 'cemetery', 'yetiLair', 'sacrificePit'] },
  damsel: { wait: 7, gear: ['spectacles'], who: 1, flags: ['alienCraft'] },
  tunnel: { wait: 21, gear: ['compass', 'paste'], who: 2 },
};
if (!RUNS[name]) { console.error('NAME is one of ' + NAMES.join(', ')); process.exit(2); }
const run = RUNS[name], [first = 1, last = 17] = process.argv.slice(3).map(Number), file = n => path.join(out, n + '.state');
fs.mkdirSync(out, { recursive: true });

if (!process.env.PIECE) {
  const { spawnSync } = require('child_process');
  let again = 0;
  for (let n = first, dice = +process.env.DICE || 0; n <= last; n++, dice = again, again = 0) {
    const t = Date.now(), r = spawnSync(process.execPath, [__filename, name], { env: { ...process.env, AREAS: 'all', PIECE: n, DICE: dice, SMOKE: '', LOOSE: '0' }, encoding: 'utf8', timeout: 600000 });
    process.stdout.write(r.stdout.replace(/\n$/, '') + ` (${((Date.now() - t) / 1000).toFixed(0)} s)\n`);
    if (r.status && /^he died/.test(r.stderr) && dice < 5) { console.log(`     again, piece ${n}, pads ${dice}: ${r.stderr.split('\n')[0]}`); again = dice + 1; n--; continue; }
    if (r.status !== 0) { console.log(`FAIL ${name}, seed ${chosenSeed ?? 'from title'}, piece ${n}, pads ${dice}: ${r.stderr.slice(0, 3000) || r.error?.message || r.signal}`); process.exit(1); }
  }
  console.log(`ok   ${name}, seed ${chosenSeed ?? 'from title'}: pieces ${first} to ${last}`); return;
}

const PIECE = +process.env.PIECE, A = 128, B = 64, SELECT = 32, START = 16, UP = 8, DOWN = 4, LEFT = 2, RIGHT = 1;
const GEAR = ['springShoes', 'gloves', 'spikeShoes', 'capePickup', 'jetpack', 'paraPickup', 'mitt', 'paste', 'compass', 'spectacles', 'kapala'];
function wholeGame(T) {
  const { result } = T;
  const roller = r => n => ((r = (Math.imul(r, 1664525) + 1013904223) >>> 0) >>> 8) % n, rnd = roller(PIECE * 977 + NAMES.indexOf(name) * 31 + 5 + (+process.env.DICE || 0));
  const { encodePng } = require('../../tools/png'), { PALETTE } = require('../nes');
  const s = T.machine(), { nes } = s; s.calm = true;
  const pictures = process.env.PICTURES !== '0';
  let shot = n => {
    if (!pictures) return;
    const d = Buffer.alloc(256 * 240 * 4);
    nes.screen.forEach((c, i) => d.writeUInt32BE((PALETTE[c] << 8 | 255) >>> 0, i * 4));
    fs.writeFileSync(path.join(out, `${String(PIECE).padStart(2, '0')}-${n}.png`), encodePng({ w: 256, h: 240, data: d }));
  };
  globalThis.failed = () => { if (!nes.fast) shot('FAIL'); };
  const save = (n, more) => fs.writeFileSync(file(n), serialize({ nes: nes.debug.snapshot(), ...more }));
  const back = n => { const t = deserialize(fs.readFileSync(file(n))); nes.debug.restore(t.nes); return t; };
  if (PIECE === 17) return ending();

  const { generate } = T; let level = PIECE, sum = { kills: 0, saved: 0 }, progress = {}, total = 0, seed, g;
  if (PIECE === 1) {
    const trophies = Buffer.alloc(19);
    // The first four payload bytes are the tunnel and tutorial records.
    const bests = trophies.subarray(4);
    if (run.who) bests.writeUInt16LE(8, 7);
    if (run.who === 2) {
      bests.writeUIntLE(200000, 0, 3);
      bests.writeUInt16LE(600, 3);
      bests.writeUInt16LE(120, 5);
    }
    nes.prgRam.set(require('./save-record').record(1, trophies), 0x3F00);
    for (let i = 0; i < 60 + run.wait; i++) s.frame(); shot('a-notice');
    nes.pad = START; s.frame(); s.frame(); nes.pad = 0; for (let i = 0; i < 3; i++) s.frame();
    if (run.who) selectHero(run.who);
    const want = chosenSeed ?? (run.flags ? special(generate) : undefined);
    globalThis.beforeMap = s => {
      if (seed !== undefined) return;
      if (want !== undefined) for (let i = 0; i < 4; i++) s.poke('HEAD', want >>> 8 * i, i);
      seed = T.seedNow(nes);
    };
    let k = 0; const { frame } = s; s.frame = () => { frame(); if (++k === 200) shot('b-title'); }; T.throughTitle(s); s.frame = frame;
    for (let i = 0; seed === undefined; i++) { assert(i < 400, 'no cave after the title'); s.frame(); }
    assert.equal(s.byte('HHERO'), run.who ?? 0, 'the selected hero entered the first cave');
    if (run.who) progress = run.who === 1 ? { isDamsel: true } : { isTunnelMan: true };
  } else { const t = back(PIECE); ({ progress, total, seed } = t);
    assert.equal(s.byte('HHERO'), run.who ?? 0, `the selected hero goes on to level ${level}`);
    const s16 = v => v << 16 >> 16, sums = () => ({ kills: s.word('KILLSUM'), saved: s.word('SAVESUM') }), { stats } = progress;
    assert.deepEqual({ favor: s16(s.word('KALI_FAVOR')) / 2, gift: s.byte('KALI_GIFT'), punish: s.byte('KALI_SEEN'), arrows: s.byte('IG_ARROWS'), thief: s.byte('WANTED') & 3, ...sums() }, { favor: progress.favor, gift: progress.kaliGift, punish: progress.kaliPunish, arrows: progress.arrows, thief: progress.thiefLevel, kills: t.sum.kills, saved: t.sum.saved }, `what else goes on to level ${level}`);
    progress = { ...progress, stats: undefined }; sum = t.sum;
    const has = { bombs: s.byte('BOMBS'), ropes: s.byte('ROPES'), money: T.bag(s).money, hp: s.byte('LIFE'), gear: GEAR.filter((n, i) => s.word('H_GEAR_LO') >> i & 1).join() };
    assert.deepEqual(has, { bombs: progress.bombs, ropes: progress.ropes, money: progress.money, hp: progress.hp, gear: GEAR.filter(n => progress.equipment[n]).join() }, `what he takes to level ${level}`); }
  if (level === 16) return olmec();
  g = generate(seed, level, progress);
  s.kept = progress;
  const play = T.enter(s, seed, level, g, progress.carried);
  globalThis.beforeMap = null;
  const { w } = play, h = w.hero, song = nes.ram[0x6DA] & 127, playing = nes.ram[0x6DB], flags = Object.keys(g.flags).filter(n => g.flags[n] === true).concat(g.flags.shop ? 'shop ' + g.flags.shop : []);
  const steps = n => { const t = play.steps() + n; for (let i = 0; play.steps() < t && !w.exited && !h.dead; i++) { assert(i < 20 * n + 60, `level ${level}: the game stands still at step ${play.steps()}`); s.frame(); } };
  const press = (pad, n) => { nes.pad = pad; steps(n); nes.pad = 0; };
  const heal = () => { if (h.hp < 40) { h.hp = 60; s.set('H_HP', 60); } };
  // the ice caves have no floor: out of the abyss he comes back to the entrance
  const home = { x: h.x, y: h.y }; let put = null, falls = 0; play.place = () => { if (!h.dead && !w.exited) heal(); if (level > 8 && level < 13 && h.y > (w.rows - 4) * 16 && h.vy > 0 && !put && !h.dead && !w.exited) { put = home; falls++; } if (!put || h.whipping || s.byte('IN') & B) return; const { x, y } = put; put = null; s.sincePut = 0; h.x = x; h.y = y; s.set('H_X', x); s.set('H_Y', y); for (const n of ['H_DIRTY', 'H_NEAR_DIRTY', 'H_COL_DIRTY']) s.poke(n, 1); s.poke('H_WIN_SAFE', 0); };
  const go = (x, y) => { put = { x, y }; for (let i = 0; put && i < 30; i++) steps(1); steps(1); };
  if (PIECE === 1) {
    const place = play.place;
    let supplied = false;
    play.place = () => {
      place();
      if (supplied || play.steps() < 2) return;
      supplied = true;
      let bits = 0;
      w.bombs = 40; w.ropes = 30;
      for (const n of ['BOMBS', 'IG_BOMBS']) s.poke(n, 40);
      for (const n of ['ROPES', 'IG_ROPES']) s.poke(n, 30);
      for (const n of run.gear) { w.equipment[n] = true; bits |= 1 << GEAR.indexOf(n); }
      s.set('H_GEAR_LO', bits); s.set('TALKGEAR', bits); play.says.has();
    };
  }
  if (process.env.TRACE) { const [t, from, to] = process.env.TRACE.split(','), step = s.step; s.step = (...a) => { const say = () => { if (play.steps() >= +from && play.steps() <= +to) for (const o of play.mobs().filter(o => o.type === t)) console.log(play.steps(), JSON.stringify(o)); if (play.steps() >= +from && play.steps() <= +to) console.log(play.steps(), 'in', s.byte('IN').toString(16), 'hero', h.x, h.y, h.vx, h.vy, h.state, h.hp, w.mode); }; try { return step(...a); } finally { say(); if (play.steps() === +to) eval(process.env.TRACE_ALSO ?? '0'); } }; }
  steps(4); shot('c-start');
  const music = s.music, lateBefore = result.lateInPlay ?? 0;
  // walk, run, jump, whip, a bomb, a rope, up and down, as a player would, with the pad alone
  const side = () => rnd(2) ? LEFT : RIGHT, moves = [() => press(side(), 8 + rnd(16)), () => { const d = side(); press(d | A, 4 + rnd(8)); press(d, 6); }, () => press(B, 2 + rnd(6)), () => { const d = side(); press(d | B, 14); press(d | A | B, 6); press(d, 4); }, () => press(rnd(2) ? UP : DOWN, 6), () => press(DOWN | side(), 8), () => press(DOWN | B, 2)];
  const mode = n => { for (let i = 0; i < 4 && w.mode !== n; i++) { press(SELECT, 2); steps(2); } };
  const goal = play.steps() + 150; let turn = 0;
  while (play.steps() < goal && !w.exited && !h.dead) {
    if (++turn === 3 && w.ropes) { mode(2); press(B, 2); steps(12); press(UP, 14); press(UP | A, 3); } else if (turn === 6 && w.bombs) { mode(1); press(B, 2); press(side(), 12); mode(0); } else moves[rnd(moves.length)]();
    steps(1 + rnd(4));
  }
  if (w.mode) mode(0);
  assert(!h.dead, `he died in level ${level}, step ${play.steps()}: at ${h.x},${h.y} hearts ${h.hp} state ${h.state} speed ${h.vx},${h.vy}, rows ${w.rows}`); shot('d-play');
  const notes = s.music - music;
  // something to carry along
  if (!w.held) { const o = play.items().find(o => ['rock', 'jar', 'skull', 'arrow', 'key', 'crate'].includes(o.type) && !o.buried && !o.vx && !o.vy && !o.cost && ![-5, 5].some(d => w.map.point(o.x + d, o.y - 4))); if (o) { go(o.x, o.y - 3); steps(8); press(DOWN | B, 2); steps(8); } }
  const line = () => `level ${String(level).padStart(2)} seed ${seed} ${flags.join(' ') || '-'}: ${play.steps()} steps equal, song ${song}${playing ? '' : ' STOPPED'} ${notes} notes, late ${(result.lateInPlay ?? 0) - lateBefore} most ${result.lateMost ?? 0}, stack 0${(0x200 - result.stack).toString(16)}, hearts ${h.hp} bombs ${w.bombs} ropes ${w.ropes} $${w.money + w.pendingMoney} ${GEAR.filter(n => w.equipment[n]).join(' ')} holds ${w.held?.type ?? '-'}${falls ? `, ${falls} times back from the abyss` : ''}`;
  const holds = w.held?.type;
  // A smash trap can rest over the exit: he stands where it sees him, and it leaves
  const door = (w.exit.y >> 4) * w.cols + (w.exit.x >> 4), over = () => w.kind[door] === w.KIND.smashTrap, locked = over(), room = (x, y) => [-5, 5].every(d => [-7, 0, 7].every(e => !w.map.point(x + d, y + e)));
  const beside = [[1, 0], [-1, 0], [0, 1], [0, -1]].flatMap(([dx, dy]) => [64, 48, 32].map(d => [w.exit.x + dx * d, w.exit.y + dy * d])).filter(([x, y]) => room(x, y) && room((x + w.exit.x + Math.sign(x - w.exit.x) * 16) >> 1, (y + w.exit.y + Math.sign(y - w.exit.y) * 16) >> 1));
  for (let i = 0; i < 24 && over(); i++) { assert(beside.length, 'no place beside the trap over the exit'); go(...beside[i % beside.length]); for (let n = 0; n < 12 && over(); n++) steps(1); }
  if (locked) { // it moves only while it is in the picture: he waits near, out of the row and column of each trap
    const aside = []; for (let dx = -112; dx <= 112; dx += 8) for (let dy = -72; dy <= 72; dy += 8) if (w.traps.every(t => t.dead || Math.abs(t.x + 8 - w.exit.x - dx) > 24 && Math.abs(t.y + 8 - w.exit.y - dy) > 24) && room(w.exit.x + dx, w.exit.y + dy)) aside.push([w.exit.x + dx, w.exit.y + dy]);
    assert(aside.length, 'no place aside of the trap'); const away = () => !w.traps.some(t => !t.dead && t.status && Math.abs(t.x + 8 - w.exit.x) < 120 && Math.abs(t.y + 8 - w.exit.y) < 120);
    for (let i = 0; i < 40 && !away(); i++) { go(...aside[i % aside.length]); steps(2); }
  }
  assert(!over(), 'the smash trap over the exit does not leave');
  for (let i = 0; i < 40 && !w.exited; i++) { assert(!h.dead, `he died at the exit: ${h.x - w.exit.x},${h.y - w.exit.y} hearts ${h.hp} state ${h.state} step ${play.steps()}`); go(w.exit.x, w.exit.y); steps(3); press(UP, 6); steps(h.stunned ? 30 : 2); }
  assert(w.exited, `level ${level}: he does not get out; at ${h.x - w.exit.x},${h.y - w.exit.y} state ${h.state}`);
  for (let i = 0; i < 90 && !s.word('LOADING'); i++) s.frame();
  const said = line(); play.end(); assert.equal(play.leaving, 32, 'steps through the exit');
  const after = w.state;
  sum = { kills: sum.kills + after.stats.kills, saved: sum.saved + after.stats.damselsSaved };
  { const { frame } = s; let k = 0; if (level % 4 === 0) s.frame = () => { frame(); if (++k % 60 === 0 && k < 1000) shot('e-scene' + String(k).padStart(3, '0')); };   // the scene between two areas
    T.tally(s, level, null, play.time, total += play.time, play); s.frame = frame; shot('e-tally'); }
  save(level + 1, { progress: JSON.parse(JSON.stringify(after)), total, seed, sum });
  console.log(said + (locked ? '; a smash trap lay over the exit' : '') + `; takes ${after.carried ?? '-'}${holds && !after.carried ? ' (left ' + holds + ')' : ''}`);
  finish();
  // Level 16 has a camera that goes to Olmec first, and player/test/olmec-*.js for all that moves there: here no reference, but what he brings, the clock of the steps, late pictures and the song
  function olmec() {
    const until = (what, ready, most) => { for (let i = 0; !ready(); i++) { assert(i < most, what + ': not after ' + most + ' pictures'); s.frame(); } }, time = () => s.word('H_TIME');
    until('level 16', () => !s.word('LOADING') && s.byte('HLEVEL') === 16 && time() > 0 && time() < 9, 600);
    const has = () => ({ hp: s.word('H_HP'), bombs: s.byte('BOMBS'), ropes: s.byte('ROPES'), money: T.bag(s).money, gear: s.word('H_GEAR_LO') }), brought = has(), late = nes.ram[s.sym.LATE], music = s.music; let most = 0, before = late, dead = 0;
    assert.deepEqual(brought, { hp: progress.hp, bombs: progress.bombs, ropes: progress.ropes, money: progress.money, gear: GEAR.reduce((n, k, i) => n | (progress.equipment[k] ? 1 << i : 0), 0) }, 'what he brings to Olmec');
    for (let i = 0; i < 6; i++) s.frame(); shot('c-start');
    const go = (pad, n) => { for (; n--;) { const t = time(); nes.pad = pad; for (let i = 0; time() === t; i++) { assert(i < 30, 'level 16 stands still at step ' + t); s.frame(); const l = nes.ram[s.sym.LATE]; most = Math.max(most, l - before & 255); before = l; if (s.word('H_HP') > 60 || s.word('H_HP') < 20) s.set('H_HP', 60); dead ||= s.byte('H_DEAD'); } } nes.pad = 0; };
    go(0, 60); shot('d-sleeps'); while (time() < 260 && !dead) { const d = rnd(2) ? LEFT : RIGHT; [() => go(d, 10), () => { go(d | A, 6); go(d, 4); }, () => go(B, 4), () => go(DOWN | B, 2)][rnd(4)](); go(0, 2); }
    assert(!dead, 'he died at Olmec, step ' + time()); shot('e-play');
    console.log(`level 16 seed ${seed}: ${time()} steps, song ${nes.ram[0x6DA] & 127}${nes.ram[0x6DB] ? '' : ' STOPPED'} ${s.music - music} notes, late ${nes.ram[s.sym.LATE] - late & 255} most ${most}, stack 0${(0x200 - result.stack).toString(16)}, brought ${JSON.stringify(brought)}, has ${JSON.stringify(has())}`);
    save(17, { seed, total, money: has().money, kills: sum.kills, saved: sum.saved }); finish();
  }
  // Olmec is put into the lava (player/test/olmec-route.js has a whole fight), the hero to the door that opens, and then all goes by itself: three scenes, credits, scores, title, a new game
  function ending() {
    const t = back(17), symbols = (dir, n) => Object.fromEntries(fs.readFileSync(path.join(root, 'build', dir, n + '.sym'), 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
    const boss = symbols('olmec-game', 'olmec'), en = symbols('title', 'ending'), cr = symbols('title', 'credits'), at = (a, n = 1) => { let v = 0; while (n--) v = v * 256 + (a + n < 0x800 ? nes.ram[a + n] : nes.prgRam[a + n - 0x6000]); return v; };
    const bank = n => nes.ram[0x6CE] === n, best = () => ({ plays: at(s.sym.BESTS + 9, 2), wins: at(s.sym.BESTS + 13, 2), money: at(s.sym.BESTS, 3) }), before = best();
    const until = (what, ready, most, pad = () => 0) => { let i = 0; for (; !ready(); i++) { assert(i < most, `${what}: not after ${most} pictures; bank ${nes.ram[0x6CE].toString(16)} hero ${s.word('H_X')},${s.word('H_Y')} state ${s.byte('H_STATE')}`); nes.pad = pad(i); s.frame(); } nes.pad = 0; return i; }, shoot = shot; shot = n => { if (!pictures) return; nes.fast = false; s.frame(); nes.fast = true; shoot(n); };
    const jump = (x, y) => { s.set('H_X', x); s.set('H_Y', y); s.set('H_VX', 0); s.set('H_VY', 0); for (const n of ['H_DIRTY', 'H_NEAR_DIRTY', 'H_COL_DIRTY']) s.poke(n, 1); s.poke('H_WIN_SAFE', 0); };
    nes.fast = true; s.set('H_HP', 60); until('Olmec wakes', () => { s.set('H_HP', 60); return (at(boss.OLFLAGS) & 5) === 4; }, 1500); shot('a-olmec');
    nes.prgRam[boss.OLY - 0x6000] = 770 & 255; nes.prgRam[boss.OLY - 0x5FFF] = 3;
    until('the door opens', () => { s.set('H_HP', 60); return at(s.sym.HEND) === 40 && !(at(boss.OLFLAGS) & 4); }, 200); shot('b-lava');
    until('he leaves', () => s.byte('MODE') === 1, 400, i => { if (i % 40 === 0) jump(40 * 16 + 8, at(s.sym.HEND + 1) * 16 + 8); return i % 40 > 6 ? UP : 0; }); shot('c-door');
    const songs = new Set(), scenes = new Map(), hear = () => nes.ram[0x6DB] && songs.add(nes.ram[0x6DA] & 127);
    until('the ending', () => bank(0xD6), 900);
    assert.equal(s.byte('HHERO'), run.who ?? 0, 'the selected hero enters the ending');
    const watch = () => { hear(); const n = at(en.EN_SCENE); if (!bank(0xD6)) return; scenes.set(n, (scenes.get(n) ?? 0) + 1); if ([90, 300, 500, 600, 900].includes(scenes.get(n))) shot(`d-ending${n}-${scenes.get(n)}`); };
    until('the credits', () => { watch(); return bank(0xBE); }, 6000, i => bank(0xD6) && at(en.EN_SCENE) === 2 && at(en.EN_STATUS) >= 7 && i % 40 >= 38 ? B : 0);
    let page = -1, since = 0; const pages = new Set();
    until('the scores', () => { hear(); if (bank(0xBE)) { const p = at(cr.CR_PAGE); if (p !== page) { page = p; since = 0; pages.add(p); } if (++since === 150) shot(`e-credits${p}`); } return bank(0xD5); }, 9000);
    assert.deepEqual([...pages], [0, 1, 2, 3, 4, 5, 6, PORT_PAGE], 'all credits pages precede Scores');
    for (let i = 0; i < 90; i++) { s.frame(); hear(); } shot('f-scores');
    const now = best(), said = `ending scenes ${[...scenes].map(([n, k]) => n + ': ' + k).join(', ')} pictures, ${pages.size - 1} pages of credits, songs ${[...songs].join(' ')}, scores ${JSON.stringify(before)} -> ${JSON.stringify(now)}; money ${t.money}, kills ${t.kills}, saved ${t.saved}`;
    until('the title', () => bank(0xD7), 900, i => i % 16 < 8 ? UP : 0); for (let i = 0; i < 60; i++) s.frame(); shot('g-title');
    const old = T.seedNow(nes); T.throughTitle(s); until('a new game', () => !s.word('LOADING') && s.byte('HLEVEL') === 1 && s.word('H_TIME') > 0, 600); shot('h-new');
    const fresh = { hp: s.byte('LIFE'), bombs: s.byte('BOMBS'), ropes: s.byte('ROPES'), money: T.bag(s).money, gear: s.word('H_GEAR_LO'), who: s.byte('HHERO'), favor: s.word('KALI_FAVOR'), wanted: s.byte('WANTED'), kills: s.word('KILLSUM'), saved: s.word('SAVESUM') };
    console.log(`${said}; a new game: ${JSON.stringify(fresh)}, seed ${old} -> ${T.seedNow(nes)}, stack 0${(0x200 - result.stack).toString(16)}`);
    assert.deepEqual([now.plays, now.wins], [before.plays + 1, before.wins + 1], 'plays and wins'); assert(now.money >= t.money, 'most money'); assert.notEqual(old, T.seedNow(nes));
    const who = run.who ?? 0, supplies = who === 2 ? 0 : 4;
    assert.deepEqual(fresh, { hp: who === 2 ? 2 : 4, bombs: supplies, ropes: supplies, money: 0, gear: 0, who, favor: 0, wanted: 0, kills: 0, saved: 0 }, 'the selected hero starts again with fresh supplies');
    finish();
  }
  function selectHero(who) {
    const symbols = n => Object.fromEntries(fs.readFileSync(path.join(root, 'build/title', n + '.sym'), 'latin1')
      .trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
    const title = symbols('title'), at = a => nes.debug.read(a), inBank = n => s.byte('MAPPER_BANK') === n;
    const x = () => s.word('H_X'), y = () => s.word('H_Y'), state = () => s.byte('H_STATE');
    const walk = target => {
      const distance = x() - target;
      if (Math.abs(distance) > 5) return distance > 0 ? LEFT : RIGHT;
      return s.word('H_VX') ? 0 : UP;
    };
    const go = (name, ready, pad, limit = 700) => {
      for (let i = 0; !ready(); i++) {
        assert(i < limit, `${name}: hero at ${x()},${y()}, state ${state()}`);
        nes.pad = pad(i); s.frame();
      }
      nes.pad = 0;
    };
    const titleReady = () => inBank(0xd7) && at(title.TL_WHO) === 2;
    go('the title hero', titleReady, i => i % 16 < 8 ? START : 0, 400);
    if (who === 1) {
      const scores = symbols('scores');
      go('Scores and its Damsel door', () => inBank(0xd5) && at(scores.SC_PRIZES + 3) === 3, () => walk(152));
      go('the Damsel changing door', () => s.byte('HHERO') === who, i => {
        if (state() === 23) return i % 4 ? 0 : A;
        if (y() === 152 && state() >= 10 && state() <= 13) {
          if (x() < 52) return RIGHT;
          if (x() > 60) return LEFT;
          return s.word('H_VX') || i % 12 >= 6 ? 0 : UP;
        }
        return x() < 28 ? RIGHT : RIGHT | (i % 40 < 36 ? A : 0);
      });
      for (let i = 0; i < 8; i++) s.frame();
      go('the title from Scores', titleReady, () => walk(24));
    } else {
      go('the Tunnel Man changing door', () => s.byte('HHERO') === who, i => {
        if (y() > 136) {
          if (state() === 14 || Math.abs(x() - 216) <= 6) return UP | (state() !== 14 && i % 20 < 10 ? A : 0);
          return x() < 216 ? RIGHT : LEFT;
        }
        if (state() === 14) return y() > 112 ? UP : LEFT | (i & 1 ? A : 0);
        const distance = x() - 72;
        if (Math.abs(distance) > 5) return distance > 0 ? LEFT : RIGHT;
        return s.word('H_VX') || i % 12 >= 6 ? 0 : UP;
      });
      for (let i = 0; i < 8; i++) s.frame();
      go('down from the Shortcut House', () => y() >= 176, () => RIGHT, 280);
    }
    console.log(`selected hero ${s.byte('HHERO')} at the changing door`);
  }
  function finish() { assert.equal(nes.warnings.size, 0, [...nes.warnings].join('; ')); process.exit(0); }
}
// A cave with all of run.flags on its way from 1 to 15
function special(generate) {
  const at = path.join(out, 'special.json'); if (fs.existsSync(at)) return JSON.parse(fs.readFileSync(at)).seed;
  for (let seed = 1; ; seed++) {
    let state = run.who === 1 ? { isDamsel: true } : {}; const seen = {}; for (let l = 1; l < 16; l++) { const g = generate(seed, l, state); for (const n in g.flags) if (g.flags[n] === true) seen[n] ??= l; state = g.state; }
    if (run.flags.every(n => seen[n])) { fs.writeFileSync(at, JSON.stringify({ seed, seen })); return seed; }
  }
}
globalThis.wholeGame = T => { try { wholeGame(T); } catch (e) { globalThis.failed?.(); console.error(e.message.slice(0, 2500) + '\n' + (e.stack ?? '').split('\n').filter(l => /^ +at/.test(l)).slice(0, 6).join('\n')); process.exit(1); } };
process.argv.splice(2); require('./game-areas');
