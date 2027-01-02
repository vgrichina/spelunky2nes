#!/usr/bin/env node
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// The ending (forth/forth/ending.fth) and the credits (credits.fth) in OUT/title.nes against createEnding and createCredits of reference/front.js,
// every step of them, and their pictures against the art.
//   node player/test/ending.js [whole | keys | night | port | picture] [SEED]    each part takes about a minute or less; without a name all of them
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), createNes = require('../nes');
const { createEnding, createCredits, CREDITS, PAD } = require('../../reference/front'), pack = require('../../forth/tools/ending-pack');
const { assertPortPage, PORT_PAGE } = require('./credits-text');
const root = path.join(__dirname, '../..'), OUT = path.resolve(root, process.env.OUT || 'build/title'), rom = fs.readFileSync(OUT + '/title.nes');
const read = f => new Map(fs.readFileSync(`${OUT}/${f}.sym`, 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const syms = { ending: read('ending'), credits: read('credits') }, game = read('game');
const at = (n, p) => (p ? syms[p].get(n) : syms.ending.get(n) ?? syms.credits.get(n)) ?? game.get(n) ?? assert.fail('no ' + n);
const [MAN, GOLD, SPRAY, PLAT, FLAMES, POOFS] = ['MAN', 'GOLD', 'SPRAY', 'PLAT', 'FLAMES', 'POOFS'].map(n => at(n)), MOST = [{ shrub: 3, palm: 1 }, { shrub: 4, palm: 2 }];
let compared = 0, steps = 0, frames = 0, late = [], runs = 0; const events = {}, tell = n => { events[n] = (events[n] || 0) + 1; };
const roller = s => n => (s = s * 1103515245 + 12345 & 0x7FFFFFFF, (s >> 12) % n);
// EN_ROLL: xorshift 7, 9, 8
const nesRoll = seed => n => { seed ^= seed << 7 & 0xFFFF; seed ^= seed >> 9; seed ^= seed << 8 & 0xFFFF; return (seed >> 8) * n >> 8; };

function machine(options = {}) {
  const m = { nes: null, on: null, bad: null }, banks = { [pack.BANK | 128]: 'ending', [pack.CREDITS_BANK | 128]: 'credits' }, places = new Map();
  for (const [p, names] of [['ending', ['ENDING-MAIN', 'EN-DRAW', 'EN-LEAVE', 'MUSIC_START']], ['credits', ['CREDITS-MAIN', 'CR-DRAW', 'TL_WIPE', 'MUSIC_START']]]) for (const n of names) places.set(p + at(n, p), n);
  const EFFECT = parseInt(/CODE EFFECT\n  jmp \$(\w+)/.exec(fs.readFileSync(OUT + '/title-link.fth', 'latin1'))[1], 16);
  const nes = m.nes = createNes(rom, { powerOnSeed: 5, fast: true, watch: [EFFECT, ...[...places.keys()].map(k => +k.replace(/\D+/, ''))], onExec(pc) {
    if (m.bad || !m.on) return; const bank = banks[nes.ram[0x6CE]];
    try { if (pc === EFFECT) m.on('EFFECT', nes.state.x); else if (bank && places.has(bank + pc)) m.on(places.get(bank + pc), nes.state.x); } catch (e) { m.bad = e; }
  }, ...options });
  m.byte = (n, i = 0) => { const a = (typeof n === 'number' ? n : at(n)) + i; return a < 0x800 ? nes.ram[a] : nes.prgRam[a - 0x6000]; };
  m.poke = (n, v, i = 0) => { const a = (typeof n === 'number' ? n : at(n)) + i; if (a < 0x800) nes.ram[a] = v & 255; else nes.prgRam[a - 0x6000] = v & 255; };
  m.word = (n, i = 0) => m.byte(n, i) | m.byte(n, i + 1) << 8; m.short = (n, i = 0) => m.word(n, i) << 16 >> 16; m.three = (n, i = 0) => m.word(n, i) | m.byte(n, i + 2) << 16;
  m.put = (n, v, size) => { for (let i = 0; i < size; i++) m.poke(n, v >> 8 * i, i); };
  m.frame = () => { nes.frame(); frames++; if (m.bad) throw m.bad; };
  for (let i = 0; i < 30; i++) m.frame();
  [1, 2, 3, 4, 1, 0, 0].forEach((v, i) => { nes.prgRam[0x1AA0 + i] = v; }); m.put('WISH', 3, 2);
  return m;
}
// The whole way once: g as the options of createEnding, night: the credits by night; pads(r, k) -> buttons; until(r, k): stop there and leave the machine as it is
function run(m, g, pads, { until, night = false, free = false } = {}) {
  for (let i = 0; m.byte('LOADING') || m.byte('WISH'); i++) { assert(i < 600, 'no level appears'); m.frame(); }
  let r = null, k = 0, before = null, depth = 0, last = 0, done = null, sounds = [], songs = [], part = '', start = 0, all = 0;
  const step = where => { r.step(before); steps++; compare(m, r, `step ${k} of ${part}, ${where}, buttons ${before}, of ${JSON.stringify(g)}`, sounds, songs); sounds = []; songs = []; };
  m.on = (n, x) => {
    const { nes } = m;
    if (n === 'EFFECT') { sounds.push(nes.ram[x]); return; } if (n === 'MUSIC_START') { songs.push(nes.ram[x]); return; }
    if (n.endsWith('MAIN')) {
      depth = x; r = null; before = null; k = 0; last = 0; nes.pad = 0; sounds = []; part = n === 'ENDING-MAIN' ? 'the ending' : 'the credits'; start = frames;
      if (part === 'the credits') { nes.ram[x] = +night; depth += 2; return; }
      if (g.hero !== undefined) m.poke('HHERO', g.hero);
      m.put('MONEY', g.money, 3); m.put('GMIN', Math.floor(g.before / 2000), 2); m.put(at('GMIN') + 2, g.before % 2000, 2); m.put('LTIME', g.steps, 2);
      m.put('KILLSUM', g.killed, 2); m.put('SAVESUM', g.saved, 2); for (let i = 0; i < 8; i++) m.poke('KILLS', i < 3 ? g.kills3[i] : 0, i); m.poke('MRESCUED', g.rescued);
      if (g.gear !== undefined) m.poke('H_GEAR_LO', g.gear); m.poke('CARRY', g.carry ?? 0);
      m.poke('KALI_SEEN', g.kaliPunish ?? 0); return;
    }
    if (n === 'EN-LEAVE' || n === 'TL_WIPE') {
      if (!r) return; step('its last'); assert(r.event, `${part} ends after step ${k}`); assert.equal(x, depth, 'the data stack');
      if (part === 'the ending') assert.deepEqual([m.three('MONEY'), m.word('KILLSUM'), m.word('SAVESUM'), m.byte('EN_HER') > 0], [r.money, g.killed + g.kills3[0] + g.kills3[1] + g.kills3[2], g.saved + g.rescued, g.saved + g.rescued > 0]);
      all += k; tell(part + ' to its end'); r = null; if (part === 'the credits') { done = 'end'; m.on = null; if (!free) m.put('WISH', 3, 2); } return;
    }
    assert.equal(x, depth, 'the data stack (its pointer is X)');
    if (!r) { const roll = nesRoll(m.word('EN_SEED')); r = part === 'the ending' ? createEnding({ ...g, roll, time: (g.before + g.steps) * 30, kills: g.killed + g.kills3[0] + g.kills3[1] + g.kills3[2], damsels: g.saved + g.rescued }) : createCredits({ night, roll, most: MOST[+night] }); }
    if (before !== null) { const scene = r.scene; step(r.scene || 'credits'); if (r.scene !== scene) { tell(scene + ' to ' + r.scene); last = 0; } }
    assert(!r.event, `${part} goes on after step ${k}`);
    if (last && frames - last !== 2) late.push(`${frames - last} pictures for step ${k} of ${part} (${r.scene || 'credits'}${r.status === 8 ? ', the last words' : ''})`); last = frames;
    if (until && until(r, k, part)) { done = 'until'; m.on = null; return; }
    before = k ? pads(r, k, part) : 0; k++; nes.pad = before;
  };
  m.put('WISH', 5, 2);
  for (let i = 0; !done; i++) { assert(i < 9000, `${part} stands still after step ${k}`); m.frame(); }
  runs++; assert.equal(m.nes.warnings.size, 0, [...m.nes.warnings].join());
  return r;
}
const IDS = { click: 26, flame: 41, thump: 33, pfall: 55, tfall: 56, thud: 11 };
function compare(m, r, where, sounds, songs) {
  const same = (what, got, want) => { compared++; if (got !== want) assert.fail(`${what} is ${got}, not ${want}, in ${where}`); }, b = m.byte;
  same('song', songs.join(), r.music ? String(pack.SONGS[r.music]) : ''); if (r.music) tell('song ' + r.music);
  if (r.night === undefined) ending(); else credits();
  function thing(name, o, t, shift) {
    same(name + ', x', m.three('EN_O', o) << 8 >> 8, t.x - shift); same(name + ', y', m.three('EN_O', o + 3) << 8 >> 8, t.y);
    if (t.vx !== undefined) same(name + ', speed to a side', m.short('EN_O', o + 6), t.vx); if (t.vy !== undefined) same(name + ', speed down', m.short('EN_O', o + 8), t.vy);
  }
  function ending() {
    const scene = b('EN_NEXT') || b('EN_SCENE'); same('scene', ['temple', 'volcano', 'desert', 'desert'][scene], r.scene); same('end', +(scene === 3), +!!r.event);
    const heard = sounds.filter(n => n !== IDS.flame), wanted = r.sounds.filter(n => n !== 'flame').map(n => IDS[n]); same('sounds', heard.join(), wanted.join()); if (r.sounds.includes('flame')) same('flame', sounds.includes(IDS.flame), true);
    for (const n of sounds) tell('sound ' + n); same('money', m.three('MONEY'), r.money);
    if (b('EN_NEXT') && b('EN_NEXT') !== 3) return;                                          // the next scene has not been opened here
    const shift = r.scene === 'temple' ? 0 : 32 * 256;
    if (r.man) { same('he is there', b('EN_MANON'), 1); thing('he', MAN, r.scene === 'volcano' ? r.man : { x: r.man.x, y: r.man.y }, shift); }
    same('treasure is there', b('EN_GOLDON'), +!!r.treasure); if (r.treasure) thing('treasure', GOLD, r.treasure, shift);
    const poofs = [], flames = []; for (let i = 0; i < 6; i++) if (b('EN_PAGE', i)) { const o = POOFS + 10 * i; poofs.push([m.three('EN_O', o) + shift, m.three('EN_O', o + 3), m.short('EN_O', o + 6), b('EN_PAGE', i) - 1].join()); }
    same('poofs', poofs.sort().join(' '), r.poofs.map(p => [p.x, p.y, p.vx, p.age].join()).sort().join(' ')); if (poofs.length) tell('poofs');
    if (r.scene === 'temple') {
      const poses = { run: at('EN_RUN'), stand: at('EN_STAND') }; same('pose', b('EN_POSE'), poses[r.man.sprite]); same('his picture', b('EN_IMAGE'), r.man.image);
      same('platform', m.three('EN_O', PLAT + 3) << 8 >> 8, r.plat); same('view', m.word('EN_VIEW'), r.view.x); same('view, y', b('EN_VIEWY'), r.view.y);
      same('lava', b('EN_LAVAON'), +!!r.spray); if (r.spray) { same('lava, y', m.three('EN_O', SPRAY + 3) << 8 >> 8, r.spray.y); same('lava, speed', m.short('EN_O', SPRAY + 8), r.spray.vy); same('its picture', b('EN_LAVAIMAGE'), r.spray.image); }
      const n = b('EN_BURNN'), burns = []; for (let age = Math.min(n, 22); age; age--) burns.push([432 + b('EN_BURNS', n - age & 31), age].join()); same('burns', burns.join(' '), r.burns.map(p => [p.x, p.age].join()).join(' ')); if (burns.length) tell('burns');
    } else if (r.scene === 'volcano') {
      for (let i = 0; i < 10; i++) if (b('EN_FAGE', i)) { const o = FLAMES + 10 * i; flames.push([(m.three('EN_O', o) << 8 >> 8) + shift, m.three('EN_O', o + 3) << 8 >> 8, m.short('EN_O', o + 6), m.short('EN_O', o + 8), b('EN_FG', i), b('EN_FAGE', i) - 1].join()); }
      same('flames', flames.sort().join(' '), r.flames.map(f => [f.x, f.y, f.vx, f.vy, f.grav, f.age * 3 % 50].join()).sort().join(' ')); events.flames = Math.max(events.flames || 0, flames.length);
      if (r.man) same('his picture', b('EN_IMAGE') & 7, r.man.image);
    } else {
      if (r.man) { const pose = { fall: 'EN_FALL', stun: 'EN_STUN', stand: r.facing > 0 ? 'EN_STAND' : 'EN_LEFTPOSE', jump: 'EN_JUMP' }[r.man.sprite]; same('pose', b('EN_POSE'), at(pose)); same('his picture', b('EN_IMAGE'), r.man.image); same('his speed', m.short('EN_O', MAN + 8), r.man.vy); }
      same('status', b('EN_STATUS'), r.status); same('counted', m.three('EN_COUNT'), r.count); same('fading', b('EN_FADE'), r.fade); tell('status ' + r.status);
    }
  }
  function credits() {
    for (const [i, a] of [r.camel, r.caravan].entries()) { same('animal', b('CR_ON', i), +!!a); if (a) { same('its x', (b('CR_XH', i) << 24 >> 16) + b('CR_X', i), a.x); same('its part', b('CR_PART', i), a.part); same('its status', b('CR_STATUS', i), a.status); same('its picture', b('CR_IMAGE', i), a.image * 2); } }
    const plants = []; for (let i = 0; i < 17; i++) if (b('CR_PLANT', i)) plants.push([['shrub', 'palm'][b('CR_PLANT', i) - 1], (b('CR_PXH', i) << 24 >> 16) + b('CR_PX', i)].join());
    same('plants', plants.sort().join(' '), r.plants.map(p => [p.kind, p.x].join()).sort().join(' ')); for (const p of r.plants) tell(p.kind);
    same('page', b('CR_PAGE'), r.page); same('dark', b('CR_DARK') << 24 >> 24, r.dark); same('ground', b('CR_GROUND'), r.ground & 255); same('hills', b('CR_HILLS', 1) * 50 + b('CR_HILLS'), r.hills); tell('page ' + r.page);
    same('end', b('EN_NEXT'), r.event ? 4 : 0);
  }
}
const base = rnd => ({ money: rnd(3) ? rnd(200000) : rnd(3) * 700, before: rnd(90000), steps: rnd(12000), killed: rnd(300), kills3: [rnd(9), rnd(9), rnd(9)], saved: rnd(3), rescued: rnd(2) }), seedOf = n => (+process.argv[3] || 1) * 7919 + n;
const mash = (rnd, rare) => { let pad = 0, left = 0; return () => { if (left-- <= 0) { left = rnd(16); pad = rnd(rare) ? 0 : [PAD.B, PAD.START, PAD.UP, PAD.A, PAD.LEFT][rnd(5)]; } return pad; }; };
const parts = {
  chain() {
    const g = { ...base(roller(7)), hero: 2, kaliPunish: 2 }, m = machine(), art = pack.pictures(g.hero);
    const chosen = [8, 40, 130, 349, 455], seen = [];
    const frame = n => art.frames[art.starts[n]];
    const tiles = new Map();
    for (const name of ['EN_IRON_BALL', 'EN_CHAIN_LINK']) for (const [, i] of frame(name)) {
      const tile = (i & 127) << 1 | i >> 7;
      tiles.set(tile, name);
    }
    let previous, ball = 40;
    run(m, g, (r, k) => {
      if (r.scene !== 'temple') return 0;
      if (previous && chosen.includes(k)) {
        const { man, view, plat } = previous, x = Math.round(man.x / 256);
        const floor = Math.round(plat / 256), y = Math.round(man.y / 256) + Math.round(floor / 8) * 8 - floor;
        const expected = (name, X, Y) => frame(name).map(([dy, i, a, dx]) =>
          [Y + dy - view.y - 1, (i & 127) << 1 | i >> 7, a, X + dx - view.x]);
        const wanted = [...Array.from({ length: 4 }, (_, i) => expected('EN_CHAIN_LINK',
          Math.round(ball + (x - ball) * (i + 1) / 4), Math.round(186 + (y - 186) * (i + 1) / 4))).flat(),
          ...expected('EN_IRON_BALL', ball, 186)];
        const drawn = Array.from({length:64}, (_, i) => [...m.nes.oam.subarray(4*i, 4*i + 4)])
          .filter(([y, tile]) => y < 240 && tiles.has(tile));
        assert.deepEqual(drawn, wanted.filter(([y,,,x]) => y >= 0 && y < 240 && x >= 0 && x < 256),
          'temple ball and four chain links at step ' + k);
        seen.push(k);
      }
      const { man } = r, x = man.x / 256, y = Math.floor(man.y / 256);
      if (Math.hypot(Math.max(x - ball - 10, 0), Math.max(186 - y - 13, 0)) >= 24) ball = x - 24;
      previous = { man: {...man}, view: {...r.view}, plat: r.plat };
      return 0;
    }, { until: r => r.scene !== 'temple' || seen.length === chosen.length });
    assert.deepEqual(seen, chosen);
  },
  caravan() {
    const art = path.join(root, 'build/art/screens/');
    const { sprites, windowBankBase1K } = JSON.parse(fs.readFileSync(art + 'front-sprites.json'));
    const chr = fs.readFileSync(art + 'front-sprites.chr');
    for (const [hero, rescued, name] of [[1, 1, 'sCaravan3'], [1, 0, 'sCaravan1'], [0, 1, 'sCaravan2']]) {
      const g = { ...base(roller(7)), hero, saved: 0, rescued }, m = machine(), seen = new Set();
      let previous;
      run(m, g, (r, k, part) => {
        if (part === 'the ending') return k >= 60 && k % 40 === 39 ? PAD.B : 0;
        if (previous && previous.x <= 224) {
          const i = Math.floor(previous.image), frame = sprites[name].frames[i];
          const base = (frame.bank - windowBankBase1K) * 1024;
          const x = previous.x - Number(previous.part > 50);
          const pieces = new Set();
          const offset = 16 + 1048576 + pack.HERO_CHR[hero] * 4096;
          for (let p = 0; p < 256; p += 4) {
            const [y, tile, attr, dx] = m.nes.oam.subarray(p, p + 4);
            const at = offset + (tile & 1) * 4096 + (tile & 254) * 16;
            if (y < 240) pieces.add([dx, y + 1, attr, rom.subarray(at, at + 32).toString('hex')].join());
          }
          for (const [dy, tile, attr, dx] of frame.pieces) {
            const at = base + 32 * tile;
            assert(pieces.has([x + dx, 128 + dy, attr, chr.subarray(at, at + 32).toString('hex')].join()),
              name + ' frame ' + i + ' at ' + (x + dx) + ',' + (128 + dy));
          }
          seen.add(i);
        }
        previous = r.caravan && {...r.caravan};
        return 0;
      }, { until: () => seen.size === 4 });
      assert.equal(seen.size, 4, name);
    }
  },
  whole() { // everything without a button until the desert's end, and the credits by day to the caravan's end
    const rnd = roller(seedOf(1)), m = machine(), g = { ...base(rnd), money: 123456 }; run(m, g, (r, k) => r.status === 7 && r.count === r.money || r.status === 8 ? k % 40 === 39 ? PAD.B : 0 : 0, { free: true });
    const banks = []; m.nes.pad = 0; let home = false;
    for (let i = 0; i < 900; i++) { // out of the scores into the title room; there he is left alone and must stay, whatever a change of rooms takes
      m.nes.pad = home ? 0 : i % 60 > 30 ? PAD.UP : PAD.LEFT; m.frame(); const b = m.nes.ram[0x6CE]; if (banks.at(-1) !== b) banks.push(b);
      home ||= b === (87 | 128) && banks.includes(85 | 128);
    }
    assert(home, 'the title room comes after the scores');
    const rooms = banks.filter(b => b === (85 | 128) || b === (87 | 128));   // a picture may end in a bank that the room calls
    assert.deepEqual([rooms.includes(85 | 128), rooms.at(-1)], [true, 87 | 128], 'after the credits come the scores and the title room: banks ' + banks);
  },
  keys() { const rnd = roller(seedOf(2)), m = machine(); for (let i = 0; i < 16; i++) { const p = mash(rnd, [4, 12, 30, 60][i % 4]); run(m, base(rnd), (r, k) => k > 900 ? k & 1 ? PAD.B : 0 : p(), { night: rnd(2) > 0 }); } },
  night() { const rnd = roller(seedOf(3)), m = machine(); run(m, base(rnd), (r, k, part) => part === 'the ending' ? k % 9 === 8 ? PAD.B : 0 : 0, { night: true }); },
  port() {
    for (const rescued of [0, 1]) for (const button of [0, rescued ? PAD.B : PAD.START]) {
      const m = machine({ audio: false }), g = { ...base(roller(7)), saved: 0, rescued };
      const durations = new Map();
      run(m, g, (r, k, part) => {
        if (part === 'the ending') return k % 9 === 8 ? PAD.B : 0;
        assert.equal(m.byte('EN_HER'), rescued, 'the day credits inherit the rescue');
        if (!r.page) return 0;
        const count = (durations.get(r.page) ?? 0) + 1;
        durations.set(r.page, count);
        if (r.page === PORT_PAGE && count === 18) assertPortPage(m.nes, rom, false);
        return r.page === 1 && count >= 18 ? button : 0;
      }, { free: true });
      if (button) {
        assert.deepEqual([...durations.keys()], [1]);
        assert(durations.get(1) < 60, 'the button cut short the credits');
      } else {
        assert.deepEqual([...durations.keys()], [1, 2, 3, 4, 5, 6, PORT_PAGE]);
        // The clear alarm ticks once on the step where the page is scheduled.
        assert.deepEqual([...durations.values()], [139, 139, 139, 139, 239, 239, 239]);
      }

      const banks = new Set();
      for (let i = 0; !banks.has(0xd7); i++) {
        assert(i < 900, 'the day credits return to the title');
        m.nes.pad = i % 16 < 8 ? PAD.UP : 0;
        m.frame();
        banks.add(m.nes.ram[0x6ce]);
      }
      assert(banks.has(0xd5), 'the score room is shown on the way back');
    }
  },
  picture() { // the art, the texts and the sprites where they belong
    const m = machine(), { decodePng } = require('../../compiler/art-png'), ART = path.join(root, 'build/art/screens/'), g = { ...base(roller(7)), money: 12345, killed: 30, saved: 1 }, temple = pack.temple(), pics = pack.pictures(), font = pack.letters(path.join(root, process.env.GAME || 'build/levels/game'));
    // before a step is drawn the screen still has the one before, so that is what everything is compared with
    let cells = 0, pixels = 0, letters = 0, sprites = 0; m.nes.fast = false; const C = 16 + 1048576, tile = (e, n) => rom.subarray(C + ((e & 63) + 128) * 4096 + n * 16, C + ((e & 63) + 128) * 4096 + n * 16 + 16).toString('hex');
    const cell = (c, r) => [m.nes.exram[r * 32 + c], m.nes.vram[r * 32 + c]], px = v => Math.round(v / 256), dark = pack.palette, ended = (r, k) => r.status === 7 && r.count === r.money || r.status === 8 ? k % 40 === 39 ? PAD.B : 0 : 0;
    const picture = (name, i) => pics.starts[name] + i, thing = (name, i, x, y) => pics.frames[picture(name, i)].map(([dy, p, attr, dx]) => [x + dx, y + dy, attr, pics.pairs[p].toString('hex')]);
    const objects = () => { const o = []; for (let k = 0; k < 256; k += 4) { const [y, t, a, x] = m.nes.oam.subarray(k, k + 4), at = C + pack.CHR * 4096 + (t & 1) * 4096 + (t & 254) * 16; if (y < 0xEF) o.push([x, y + 1, a & 0xE3, rom.subarray(at, at + 32).toString('hex')]); } return o; };
    const has = (list, what) => { const o = new Set(objects().map(p => p.join())); for (const p of list) if (p[0] >= 0 && p[0] < 256 && p[1] > 0 && p[1] < 240) { assert(o.has(p.join()), what + ' has no sprite at ' + p.slice(0, 2)); sprites++; } };
    const art = (name, texts) => { const im = decodePng(fs.readFileSync(ART + name + '.png')), o = objects(); for (let y = 0; y < 240; y++) for (let x = 0; x < 256; x++) { if (texts && [pack.BIG - 128, pack.FONT - 128, 63].includes(cell(x >> 3, y >> 3)[0] & 63) || o.some(([X, Y]) => x >= X && x < X + 8 && y >= Y && y < Y + 16)) continue; const a = (y * 256 + x) * 4; assert.equal(createNes.PALETTE[m.nes.screen[y * 256 + x]], im.data[a] << 16 | im.data[a + 1] << 8 | im.data[a + 2], name + ', pixel ' + x + ',' + y); pixels++; } };
    const big = {}, small = {}; for (const c of new Set('YOU MADE IT!SPELUNKY$0123456789'.replace(/ /g, ''))) for (const set of ['y', 'w', 'n']) if (font.index[set][c] !== undefined) big[(pack.BIG - 128) + ',' + font.index[set][c] * 4] = c; for (let c = 32; c < 128; c++) for (const add of [0, 96]) small[(pack.FONT - 128) + ',' + (c - 32 + add)] = String.fromCharCode(c), small[63 + ',' + c] = String.fromCharCode(c);
    const reads = (x, y, t, large) => { for (let i = 0; i < t.length; i++) { if (t[i] === ' ') continue; const [e, n] = cell(x + i * (large ? 2 : 1), y); assert.equal((large ? big : small)[(e & 63) + ',' + n], t[i], 'letter ' + i + ' of ' + t); letters++; } };
    const seen = new Set(), stop = 1500, shots = (day, r, k, part) => {
      if (part === 'the ending' && r.scene === 'temple') {
        const ring = (skip = () => false) => { const open = r.chest && k > 340, first = r.view.x >> 3; for (let c = first + 1; c < first + (r.view.x & 7 ? 33 : 32); c++) for (let y = 0; y < 30; y++) { if (skip(c, y)) continue; const [e, n] = cell(c & 31, y), w = (open ? temple.open : temple.shut)[c]; assert.deepEqual([n, e], [w[y], w[y + 30]], `cell ${c},${y} of the temple, step ${k}`); cells++; } };
        if ([2, 40, 120, 200, 240, 319, 345, 370].includes(k)) { ring(); has(thing(r.man.sprite === 'run' ? 'EN_RUN' : 'EN_STAND', r.man.image, px(r.man.x) - r.view.x, px(r.man.y)), 'he'); if (r.treasure && k > 340) has(thing('EN_GOLD', 0, px(r.treasure.x) - r.view.x, px(r.treasure.y)), 'the treasure'); seen.add(k); }
        if ([441, 455, 465].includes(k)) { // what has been written: the last step's place
          const plat = pack.asset('sEndPlat'), rows = [...Array(30).keys()].filter(y => { const [e, n] = cell(54 & 31, y), [pn, pe] = plat.at(0, 0); return n === pn && e === pe; }), R = rows[0], top = px(r.plat) - r.view.y; assert(rows.length, 'no platform'); assert(Math.abs(R * 8 - px(r.plat)) <= 8, 'platform on row ' + R);
          for (let y = R; y < R + 2; y++) for (let c = 0; c < 10; c++) { const [pn, pe] = plat.at(c, y - R), [e, n] = cell(54 + c & 31, y); assert.deepEqual([n, e], [pn, pe]); cells++; }
          ring((c, y) => c > 53 && c < 64 && y >= R); for (let y = R + 4; y < 30; y++) for (let c = 2; c < 8; c++) { assert.equal(cell(54 + c & 31, y)[0], 192 | pack.LAVA - 128, 'fountain'); cells++; } seen.add(k);
        }
      } else if (part === 'the ending' && r.scene === 'volcano') { if ([20, 45, 70].includes(k - from)) { art('ending2'); if (r.man) has(thing('EN_HESIL', r.man.image, px(r.man.x) - 32, px(r.man.y)), 'his shadow'); seen.add('volcano ' + (k - from)); } }
      else if (part === 'the ending') {
        if (k - from === 40) { art('ending3'); seen.add('desert'); } if (r.status && r.status < 8 && r.fade === 0 && !seen.has('status ' + r.status) && since++ > 8) {
          art('ending3', true); has(thing('EN_STAND', 0, px(r.man.x) - 32, px(r.man.y)), 'he'); has(thing('EN_GOLD', 0, px(r.treasure.x) - 32, px(r.treasure.y)), 'the treasure');
          for (const [x, y, t] of r.texts()) if (!(t[0] === '$' && r.count !== r.money)) reads((x - 32) / 8, y / 8, t.trimEnd(), t[0] === '$' || y === 32); seen.add('status ' + r.status); since = 0;
        }
        if (r.status === 8 && !seen.has('last') && since++ > 6) { reads(4, 14, 'YOU SHALL BE REMEMBERED'); reads(11, 15, 'AS A HERO.'); seen.add('last'); }
      } else {
        const name = (day ? 'day' : 'night') + ' page ' + r.page; if (r.page && !seen.has(name) && pageAt !== r.page) { pageAt = r.page; pageK = k; }
        if (r.page && k === pageK + 30) { for (const [x, y, t] of r.texts()) reads(x / 8, y / 8, t, y === 16 && t === 'SPELUNKY'); let n = 0; for (let y = 2; y < 14; y++) for (let x = 0; x < 32; x++) { const [e, t] = cell(x, y), c = small[(e & 63) + ',' + t]; if (c && c !== ' ') n++; } assert.equal(n, r.page === 1 ? 0 : r.texts().reduce((a, t) => a + t[2].replace(/ /g, '').length, 0), 'letters of ' + name); 
          const a = r.camel, x = a.x - (a.part > 50 ? 1 : 0); has(thing('EN_CAMEL', Math.floor(a.image), x, a.y), 'the camel'); seen.add(name); }
      }
    }; let was = {}, from = 0, scene = '', since = 0, pageAt = 0, pageK = -1;
    for (const day of [true, false]) { pageAt = 0; pageK = -1; run(m, g, (r, k, part) => { if (r.scene && r.scene !== scene) { scene = r.scene; from = k; } if (r.scene && !day) return k % 9 === 8 ? PAD.B : 0; shots(day, { ...was, texts: r.texts }, k, part); was = JSON.parse(JSON.stringify(r)); return part === 'the ending' ? ended(r, k) : 0; }, { night: !day }); }
    console.log('  ' + [...seen].join(', ')); assert(seen.size >= 34, 'only ' + seen.size + ' places'); console.log(`  ${cells} cells and ${pixels} pixels as the art has them, ${letters} letters, ${sprites} sprites where they belong`);
  },
};
module.exports = { machine, run, at, base, roller, PAD, pack, CREDITS };
if (require.main === module) {
  const name = process.argv[2], list = name && parts[name] ? [name] : Object.keys(parts); if (name && !parts[name]) throw Error('no part ' + name);
  for (const n of list) { const t = Date.now(); parts[n](); console.log(`${n}: equal, ${((Date.now() - t) / 1000).toFixed(1)} s`); }
  console.log(`${runs} runs, ${steps} steps, ${compared} comparisons, no difference; ${late.length} late steps${late.length ? ': ' + [...new Set(late)].slice(0, 12).join('; ') : ''}`); console.log(JSON.stringify(events)); assert(late.every(t => t.includes('the last words')), 'late pictures');
}
