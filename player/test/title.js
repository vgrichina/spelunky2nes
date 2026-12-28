#!/usr/bin/env node
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// The title room of OUT/title.nes (forth/title.sh) against reference/front.js, every step of it, and its picture against the art.
//   node player/test/title.js [notice | nightCredits | doors | random | cold | picture]
'use strict';
const fs = require('fs'), assert = require('assert/strict'), createNes = require('../nes');
const { createTitle, PAD, STATE, TITLE } = require('../../reference/front'), pack = require('../../forth/tools/title-pack');
const { assertPortPage, PORT_PAGE } = require('./credits-text');
const OUT = process.env.OUT || 'build/title', rom = fs.readFileSync(OUT + '/title.nes');
const read = f => new Map(fs.readFileSync(`${OUT}/${f}.sym`, 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const own = read('title'), game = read('game'), at = n => own.get(n) ?? game.get(n) ?? assert.fail('no ' + n);
const EVENTS = [null, 'start', 'scores', 'shortcut5', 'shortcut9', 'shortcut13', 'credits', null, null, 'practice'];
let compared = 0, steps = 0, frames = 0, lag = 0;

// pads(ref, k) -> buttons of the next step. until(ref) -> stop. seen: shared counts of what happened
function run({ tunnels = 0, pads, until, most = 5000, fast = true, seed = 71, look, creditsPad }) {
  let r = null, k = 0, before = null, done = null, start = 0, bad = null, last = 0, depth = 0;
  const creditDraw = creditsPad && read('credits').get('CR-DRAW');
  const titleEvents = [at('TITLE-MAIN'), at('TL-DRAW'), at('TL-LEAVE')];
  const watch = creditDraw ? [...titleEvents, creditDraw] : titleEvents;
  const nes = createNes(rom, { powerOnSeed: seed, fast, audio: false, watch, onExec(pc) {
    if (pc === creditDraw && nes.ram[0x6CE] === at('CREDITS_BANK')) { nes.pad = creditsPad(nes); return; }
    if (pc === at('TITLE-MAIN') && nes.ram[0x6CE] === (pack.CODE | 128)) depth = nes.state.x;
    if (done || bad || nes.ram[0x6CE] !== (pack.CODE | 128) || !titleEvents.includes(pc)) return;
    try {
      if (pc === at('TITLE-MAIN')) {
        r = createTitle({ tunnel1: tunnels & 1 ? 0 : 100001, tunnel2: tunnels & 2 ? 0 : 200001, start, roll: () => 0 });
        nes.prgRam[at('TUNNELS') - 0x6000] = tunnels; before = null; k = 0; last = 0;
        return;
      }
      assert.equal(nes.state.x, depth + (pc === at('TL-DRAW') ? 2 : 0), 'the data stack (its pointer is X)');
      if (before !== null) { r.step(before); steps++; compare(nes, r, `step ${k} of start ${start}, buttons ${before}`, start === 1 ? k : 0); }
      if (r.event) {
        if (seen) seen[r.event] = (seen[r.event] || 0) + 1;
        if (r.event === 'scores') start = 1; else if (r.event === 'credits') start = 0; else { done = r.event; return; }
        return;
      }
      assert.equal(pc, at('TL-DRAW'), `the room ends after step ${k} of start ${start}`);
      if (look) look(nes, r, k);
      if (until && until(r, k)) { done = 'until'; return; }
      before = k ? pads(r, k) : 0; k++; nes.pad = before;             // what is held as the room begins is no news
    } catch (e) { bad = e; }
  } });
  const seen = run.seen;
  for (let i = 0; !depth && !bad; i++) { assert(i < 200, 'no title room after the notice'); nes.pad = i & 16 ? PAD.START : 0; nes.frame(); }
  for (let f = 0; f < most * 2 + 200 && !done && !bad; f++) {
    if (nes.ram[0x6CE] === 0xD5) nes.pad = f % 16 < 8 ? PAD.UP : 0;  // out of the scores again
    nes.frame();
    frames++; }
  if (bad) throw bad;
  assert.equal(nes.warnings.size, 0, [...nes.warnings].join());
  assert(done, `the room stands still after step ${k} of start ${start}: state ${JSON.stringify(nes.state)}`);
  return { nes, r, done };
}
run.seen = {};
function compare(nes, r, where, scoreReturnStep) {
  const m = nes.prgRam, b = (n, i = 0) => m[at(n) - 0x6000 + i], w = n => (b(n) | b(n, 1) << 8) << 16 >> 16;
  const same = (what, got, want) => { compared++; if (got !== want) assert.fail(`${what} is ${got}, not ${want}, in ${where}`); };
  same('event', b('TL_EVENT'), Math.max(0, EVENTS.indexOf(r.event)));
  same('state', b('TL_STATE'), r.start ? 3 : r.state);
  for (let i = 0; i < 4; i++) same('alarm ' + i, b('TL_A' + i), Math.max(0, r.alarm[i]));
  same('pause', b('TL_CANPAUSE'), +r.canPause);
  same('who', b('TL_WHO'), r.exit ? 3 : r.hero ? 2 : r.leaving ? 4 : r.dummy ? 1 : 0);
  if (r.flare) {
    same('flare y', w('TL_FY'), r.flare.y);
    same('flare speed', w('TL_FVY'), r.flare.vy);
    same('flare alarm', b('TL_FA'), r.flare.alarm);
    // The port shades the last four Scores door steps and the first three steps back.
    const scoresExit = r.exit?.name === 'scores' && r.exit.picture >= 28;
    const normal = Math.min(4, r.fade ? Math.round(r.darkness * 10) >> 1 : Math.floor(r.darkness * 5));
    const shade = scoresExit ? Math.min(4, r.exit.picture - 27) : scoreReturnStep > 0 && scoreReturnStep < 3 ? 3 - scoreReturnStep : normal;
    same('darkness', b('TL_LEVEL'), shade);
  }
  else same('flare', b('TL_FLARE'), 0);
  same('sparks', [0, 1, 2, 3, 4, 5, 6, 7].map(i => b('TL_SA', i)).filter(a => a).map(a => a - 1).sort((x, y) => x - y).join(), r.sparks.map(s => s.age).sort((x, y) => x - y).join());
  const who = r.dummy || r.leaving;
  if (who) same('y on the rope', w('H_Y'), Math.floor(who.y));
  if (r.hero) {
    const h = r.hero;
    same('x', w('H_X'), h.x); same('y', w('H_Y'), h.y);
    if (!r.exit) for (const [n, v] of [['H_VX', h.vx], ['H_VY', h.vy], ['H_STATE', h.state], ['H_FACE', h.facing], ['H_WHIPPING', +!!h.whipping], ['H_WHIPTIMER', h.whipTimer || 0]]) same(n, n[2] === 'W' ? b(n) : w(n), v);
  }
}
// How to get to a door, by looking at the reference
const catches = (h, k) => PAD.UP | (h.state !== STATE.CLIMBING && k & 8 ? PAD.A : 0);                   // the rope ends above his head
function way(target) {
  return (r, k) => {
    const h = r.hero; if (!h || r.exit) return 0;
    if (target === 'credits') return Math.abs(h.x - 216) > 3 && h.state !== STATE.CLIMBING ? (h.x < 216 ? PAD.RIGHT : PAD.LEFT) : catches(h, k);
    const d = TITLE.doors[target], x = d.x + 8, high = d.y < 144;
    if (high && h.y > 136) return h.state === STATE.CLIMBING || Math.abs(h.x - 216) <= 3 ? catches(h, k) : h.x < 216 ? PAD.RIGHT : PAD.LEFT;
    if (high && h.state === STATE.CLIMBING) return h.y > 112 ? PAD.UP : PAD.LEFT | (k & 1 ? PAD.A : 0);
    if (Math.abs(h.x - x) > 5) return h.x < x ? PAD.RIGHT : PAD.LEFT;
    return Math.abs(h.vx) > 0 ? 0 : PAD.UP;
  };
}
const parts = {
  notice() {
    let ready = false;
    const nes = createNes(rom, { powerOnSeed: 71, audio: false, fast: false,
      watch: [at('WAIT-START')], onExec() { if (nes.ram[0x6CE] === at('START_BANK')) ready = true; } });
    for (let i = 0; !ready; i++) { assert(i < 200, 'the notice appeared'); nes.frame(); }
    nes.frame();
    const want = new Uint8Array(256 * 240);
    const chr = 16 + 1024 * 1024;
    const lines = [
      [24, 'BASED ON SPELUNKY'], [38, '(C) 2008, 2009'], [52, 'DEREK YU AND MOSSMOUTH, LLC.'],
      [72, 'UNOFFICIAL NES MOD.'], [86, 'NOT FOR SALE.'],
      [106, 'ORIGINAL MUSIC:'], [120, 'GEORGE BUZINKAI'], [134, 'JONATHAN PERRY'],
      [156, 'SPELUNKY2NES'], [170, 'NES PORT'], [184, 'SPELUNKY2NES.BERRRY.APP'], [206, 'PRESS START'],
    ];
    for (const [top, line] of lines) {
      const left = (256 - line.length * 8) / 2;
      assert(left >= 8 && top >= 8 && top + 8 <= 224, `safe notice position for ${line}`);
      for (const [i, c] of [...line].entries()) {
        const glyph = chr + c.charCodeAt(0) * 16;
        let ink = 0;
        for (let y = 0; y < 8; y++) {
          const bits = rom[glyph + y] | rom[glyph + 8 + y];
          ink |= bits;
          for (let x = 0; x < 8; x++) want[(top + y) * 256 + left + i * 8 + x] = bits >> (7 - x) & 1;
        }
        assert.equal(Boolean(ink), c !== ' ', `notice glyph for ${c}`);
      }
    }
    const black = nes.screen[0];
    for (let p = 0; p < want.length; p++) assert.equal(Number(nes.screen[p] !== black), want[p], `notice pixel ${p % 256},${p >> 8}`);
    compared += want.length;
    for (let i = 0; nes.ram[0x6CE] !== (pack.CODE | 128); i++) {
      assert(i < 180, 'Start left the notice for the title room');
      nes.pad = i % 16 >= 8 ? PAD.START : 0;
      nes.frame();
    }
  },
  nightCredits() {
    const credits = read('credits');
    for (const rescued of [false, true]) for (const pad of [0, rescued ? PAD.B : PAD.START]) {
      const pages = new Set();
      const target = pad ? 1 : PORT_PAGE;
      let shown = 0;
      const { done } = run({ pads: way('credits'), until: () => shown >= 18, creditsPad(nes) {
        const byte = n => nes.prgRam[credits.get(n) - 0x6000];
        const page = byte('CR_PAGE');
        if (page === 1 && !pages.has(page)) nes.prgRam[credits.get('EN_HER') - 0x6000] = Number(rescued);
        pages.add(page);
        if (page === target && ++shown === 18) {
          assert.equal(byte('EN_NIGHT'), 1);
          assert.equal(byte('EN_HER'), Number(rescued));
          if (page === PORT_PAGE) assertPortPage(nes, rom, true);
        }
        return shown >= 18 ? pad : 0;
      } });
      assert.equal(done, 'until', 'returned from the night credits to the title');
      assert.deepEqual([...pages], pad ? [0, 1] : [0, 1, 2, 3, 4, 5, 6, PORT_PAGE]);
      if (pad) assert(shown < 60, 'the button cut short the credits');
      else assert.equal(shown, 239, 'the port page played until its clear alarm');
    }
  },
  doors() {
    for (const [tunnels, target] of [[0, 'start'], [0, 'practice'], [1, 'shortcut5'], [2, 'shortcut5'], [2, 'shortcut9'], [3, 'shortcut13']]) assert.equal(run({ tunnels, pads: way(target), most: 1200 }).done, target);
    // out of the scores, away and back; up the rope; then the opening again, cut short by START
    let n = 0; const go = [way('scores'), way('credits'), way('start')], was = { ...run.seen };
    const { done } = run({ tunnels: 0, most: 3000, pads: (r, k) => (n = (run.seen.scores || 0) - (was.scores || 0) + (run.seen.credits || 0) - (was.credits || 0)) === 2 && k === 30 ? PAD.START : go[n](r, k) });
    assert.equal(done, 'start'); assert.equal(n, 2);
    // a closed door stays closed
    const shut = run({ tunnels: 0, pads: way('shortcut5'), until: (r, k) => k > 900, most: 1000 });
    assert.equal(shut.done, 'until'); assert(shut.r.hero && shut.r.hero.y < 144 && Math.abs(shut.r.hero.x - 40) < 8);
  },
  random() {
    for (let seed = 1; seed <= 6; seed++) {
      let s = seed * 7919, pad = 0, left = 0;
      const roll = n => (s = s * 1103515245 + 12345 & 0x7FFFFFFF, (s >> 12) % n);
      run({ tunnels: seed & 3, seed, most: 1600, until: (r, k) => k > 1500, pads: (r, k) => {
        if (k === 5 + seed * 40) return PAD.B;                          // at once to the rope, in different states of the opening
        if (left-- > 0) return pad;
        left = roll(12); pad = [0, PAD.LEFT, PAD.RIGHT, PAD.LEFT, PAD.RIGHT, PAD.UP, PAD.DOWN][roll(7)] | (roll(3) ? 0 : PAD.A) | (roll(3) ? 0 : PAD.B) | (roll(4) ? 0 : PAD.UP) | (roll(6) ? 0 : PAD.DOWN);
        return pad;
      } });
    }
  },
  cold() { // power-on with many different contents of the RAM: nothing of it may be left in the hero
    let hung = []; const N = 40;
    for (let seed = 1; seed <= N; seed++) try { run({ seed: seed * 104729, most: 200, until: (r, k) => k > 80, pads: (r, k) => k === 5 ? PAD.B : k < 12 ? 0 : k < 40 ? PAD.LEFT : k < 50 ? PAD.A | PAD.RIGHT : k < 60 ? PAD.B : PAD.DOWN }); } catch (e) { hung.push(`${seed}: ${e.message.slice(0, 90)}`); }
    assert(!hung.length, `${hung.length} of ${N} starts go wrong: ${hung.slice(0, 4).join('; ')}`);
  },
  picture() {
    const read = e => fs.readFileSync('build/art/screens/title' + e), chr = fs.readFileSync(OUT + '/chr.bin'), pal = read('.pal'), { patches } = pack.pictures();
    let pixels = 0;
    for (const tunnels of [0, 1, 2, 3]) {
      const nt = [...read('.nam').subarray(0, 960)], ex = [...read('.exram').subarray(0, 960)].map(v => v & 0xC0 | (v & 63) + 25);
      const put = n => { const [lo, hi, w, h, ...t] = patches[n]; for (let i = 0; i < w * h; i++) { const c = (hi << 8 | lo) + (i / w | 0) * 32 + i % w; nt[c] = t[i]; ex[c] = t[w * h + i]; } };
      put('TL_HOLE'); put('TL_PRACTICE'); put('TL_PRACTICE_LABEL'); put(tunnels ? 'TL_MAN' : 'TL_NO5'); if (!(tunnels & 2)) put('TL_NO9'); if (tunnels !== 3) put('TL_NO13');
      for (const above of [false, true]) {
        let shot = null;
        const { nes } = run({ tunnels, fast: false, most: 1200, pads: (r, k) => k === 5 ? PAD.START : above ? way('shortcut5')(r, k) & ~(r.hero && r.hero.y < 144 && r.hero.x < 190 ? 255 : 0) : 0, until: (r, k) => k > (above ? 220 : 60) });
        nes.frame(); nes.frame(); nes.frame(); shot = nes.screen;
        const cells = [...nt], attrs = [...ex];
        if (above && tunnels) [...'WELCOME TO THE SHORTCUT HOUSE!'].forEach((c, i) => { cells[26 * 32 + 1 + i] = c.charCodeAt(0); attrs[26 * 32 + 1 + i] = 0xBF; });
        const ram = n => nes.prgRam[at(n) - 0x6000], hx = ram('H_X'), hy = ram('H_Y');
        assert.equal(hy < 144, above, 'he stands at y ' + hy);
        for (let y = 0; y < 240; y++) for (let x = 0; x < 256; x++) {
          if (Math.abs(x - hx) < 17 && Math.abs(y - hy) < 17 || Math.abs(x - 216) < 9 && y > 175 && y < 195) continue;     // he, the flare
          const c = (y >> 3) * 32 + (x >> 3), a = (128 + (attrs[c] & 63)) * 4096 + cells[c] * 16 + (y & 7), bit = 7 - (x & 7), p = chr[a] >> bit & 1 | (chr[a + 8] >> bit & 1) << 1;
          const want = pal[p ? (attrs[c] >> 6) * 4 + p : 0];
          if (shot[y * 256 + x] !== want) assert.fail(`tunnels ${tunnels}, ${above ? 'on the ledge' : 'below'}: pixel ${x},${y} is ${shot[y * 256 + x]}, not ${want}`);
          pixels++;
        }
      }
    }
    console.log(`  ${pixels} pixels of 8 pictures equal to the art`);
  },
};
for (const name of process.argv[2] ? [process.argv[2]] : Object.keys(parts)) {
  const from = Date.now(); parts[name]();
  console.log(`${name}: ${steps} steps, ${compared} comparisons, 0 differences, ${frames} pictures, ${JSON.stringify(run.seen)}, ${((Date.now() - from) / 1000).toFixed(1)} s`);
}
