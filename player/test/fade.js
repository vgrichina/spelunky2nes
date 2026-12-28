// The palette fades of the two Scores doors and one ordinary cave exit.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const createNes = require('../nes');
const out = process.env.OUT || 'build/title';
const rom = fs.readFileSync(path.join(out, 'title.nes'));
const read = n => new Map(fs.readFileSync(path.join(out, n + '.sym'), 'utf8').trim().split('\n')
  .map(l => [l.slice(5), parseInt(l, 16)]));
const game = read('game'), title = read('title'), scores = read('scores'), between = read('between');
const rgb = createNes.PALETTE;
function machine(points) {
  const frames = [], events = {}, writes = [];
  const palette = new Uint8Array(32);
  let mask = 0;
  const get = addr => addr < 0x800 ? nes.ram[addr] : nes.prgRam[addr - 0x6000];
  const put = (addr, v) => {
    if (addr < 0x800) nes.ram[addr] = v;
    else nes.prgRam[addr - 0x6000] = v;
  };
  const b = n => get(game.get(n));
  const word = n => b(n) | get(game.get(n) + 1) << 8;
  const set = (n, v) => { put(game.get(n), v); put(game.get(n) + 1, v >> 8); };
  const nes = createNes(rom, { audio: false, watch: points.map(([pc]) => pc), writes: [0x2007, 0x2001],
    onExec(pc) {
      for (const [at, bank, name] of points) if (pc === at && (bank === null || b('MAPPER_BANK') === bank)) {
        (events[name] ??= []).push(nes.frames);
      }
    },
    onWrite(addr, value) {
      const { v, line } = nes.state;
      const was = mask;
      if (addr === 0x2001) mask = value;
      if (addr === 0x2001 ? (was & 0x18) && !(value & 0x18) : (v & 0x3F00) === 0x3F00) {
        writes.push([nes.frames, line, addr]);
        if (addr === 0x2007) {
          const i = v & 31;
          palette[i] = value & 63;
          if (!(i & 3)) palette[i ^ 16] = value & 63;
        }
      }
    },
  });
  function tick(pad) {
    nes.pad = pad;
    nes.frame();
    frames.push({ blank: nes.screen.every(c => !rgb[c]), colours: palette.slice() });
  }
  function checkBlank(from, until) {
    for (let f = from; f < until; f++) assert(frames[f].blank, 'stray colour in black frame ' + f);
  }
  function checkWrites(from, until) {
    const list = writes.filter(([frame]) => frame >= from && frame < until);
    assert(list.some(([, , addr]) => addr === 0x2007), 'the fade wrote colours');
    for (const [frame, line, addr] of list) assert(line >= 241 && line <= 260, `${addr.toString(16)} on line ${line} of frame ${frame}`);
  }
  function shades(from, full, stages) {
    const normal = frames[full].colours;
    for (const [i, amount] of stages.entries()) {
      const expected = normal.map(c => c < amount * 16 ? 15 : c - amount * 16);
      assert.deepEqual(frames[from + i].colours, expected, 'palette of frame ' + (from + i));
    }
  }
  return { b, get, word, set, tick, events, checkBlank, checkWrites, shades };
}
function scoreDoors() {
  const m = machine([[title.get('TL-DRAW'), 0xD7, 'title'], [title.get('TL-LEAVE'), 0xD7, 'titleOut'],
    [scores.get('SC-DRAW'), 0xD5, 'scores'], [scores.get('SC-LEAVE'), 0xD5, 'scoresOut']]);
  const { events } = m;
  let toScores = false, back = false;
  for (let f = 0; f < 720; f++) {
    const x = m.word('H_X');
    let pad = 0;
    const playable = m.get(title.get('TL_WHO')) === 2;
    if (f >= 300 && !events.scores && !playable && f % 30 < 4) pad = 0x10;
    if (events.title && !events.scores && playable && !toScores) {
      if (x >= 144 && x <= 159) { pad = 8; toScores = true; }
      else pad = x > 159 ? 2 : 1;
    }
    if (events.scores && !back && f >= events.scores[0] + 13) { pad = 8; back = true; }
    m.tick(pad);
  }
  assert(back && events.scoresOut && events.title.filter(f => f > events.scoresOut[0]).length > 6, 'Scores round trip');
  const a = events.titleOut[0], b = events.scoresOut[0];
  const firstScores = events.scores[0], firstTitle = events.title.find(f => f > b);
  for (const [leave, arrive] of [[a, firstScores], [b, firstTitle]]) {
    m.shades(leave - 7, leave - 9, [1, 1, 2, 2, 3, 3, 4, 4]);
    m.checkBlank(leave - 1, arrive);
    m.shades(arrive, arrive + 9, [3, 3, 3, 2, 2, 1, 1, 0]);
    m.checkWrites(leave - 7, arrive + 9);
  }
}
function caveExit() {
  const m = machine([[game.get('PLAY-STEP'), null, 'play'], [game.get('GRANT'), 0x9B, 'grant'],
    [between.get('BT-GO'), 0xD0, 'go'], [between.get('BT-LEAVE'), 0xD0, 'leave']]);
  const { events } = m;
  let loaded = false, placed = false;
  for (let f = 0; f < 490; f++) {
    let pad = 0;
    if (!loaded && m.b('WEB_LEVEL') === game.get('WEB_READY')) {
      m.set('HEAD', 1); m.set('HLEVEL', 1); m.set('LIFE', 4); m.set('WISH', 3);
      loaded = true;
    }
    if (loaded && !placed && (events.play?.length ?? 0) >= 5) {
      const door = m.word('HEND');
      m.set('H_X', (door & 255) * 16 + 8); m.set('H_Y', (door >> 8) * 16 + 8);
      m.set('H_VX', 0); m.set('H_VY', 0); m.set('H_STATE', 10);
      m.set('H_INVINCIBLE', 120);
      placed = true;
    }
    if (placed && events.grant.length < 2) pad = 8;
    if (events.go && !events.leave) pad = f % 8 < 4 ? 0x10 : 0;
    m.tick(pad);
  }
  assert(placed && events.leave && m.b('HLEVEL') === 2, 'the next cave starts');
  const exit = events.grant[1], leave = events.leave[0];
  const next = events.play.find(f => f > leave);
  m.shades(exit + 1, exit, [1, 1, 2, 2, 3, 3, 4]);
  m.checkBlank(exit + 7, exit + 12);
  m.shades(exit + 12, exit + 19, [3, 3, 3, 2, 2, 1, 1, 0]);
  m.shades(leave + 1, leave, [1, 1, 2, 2, 3, 3, 4]);
  m.checkBlank(leave + 7, next - 6);
  m.shades(next - 6, next, [3, 3, 2, 2, 1, 1, 0]);
  m.checkWrites(exit, next + 1);
}
scoreDoors();
caveExit();
console.log('PASS Scores both ways and cave exit: palette steps in vblank, steady black while loading');
