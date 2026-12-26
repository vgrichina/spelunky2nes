#!/usr/bin/env node
'use strict';
// The pictures of README.md from a built game, always the same ones:
//   node tools/readme-shots.js [--sheet FILE.png] [ROM] [game.sym] [OUT] [SCENE ...]
// ROM: build/mines.nes, game.sym: that of the same build, build/levels/game/game.sym, OUT: build/shots.
// A scene is a level by its seed, a place for the hero and what is pressed. Everything after that is the game's own play.
const fs = require('fs'), path = require('path');
const createNes = require('../player/nes'), { encodePng } = require('./png');
const root = path.join(__dirname, '..');
const KEYS = { RIGHT: 1, LEFT: 2, DOWN: 4, UP: 8, START: 16, SELECT: 32, B: 64, A: 128 };
const keys = s => s.split('+').reduce((n, k) => { if (k && !KEYS[k]) throw Error('no key ' + k); return n | (KEYS[k] || 0); }, 0);

// name, what it shows, level, seed, what is done, state. Done: [col, row] puts him into a cell and waits until the picture stands still (not with false behind it),
// a number waits so many pictures, 'KEYS' n holds them for n. Level 4 with between: the room after it, title: the title room from power-on.
const SCENES = [
  ['title', 'The title room', 0, 0, ['START', 4, 650], { title: true }],
  ['play', 'The whip and a snake in the Mines', 1, 5, ['LEFT', 30, 'LEFT+B', 8]],
  ['dice', 'The dice house', 2, 22, [[22, 7], 60]],
  ['altar', 'An altar to Kali, and a golden idol', 4, 22, [[33, 7], 60]],
  ['giant-spider', 'A giant spider drops through its webs', 3, 46, [[21, 7], 'LEFT', 26, 24]],
  ['damsel', 'A damsel in the Mines', 4, 3, [[12, 26], 20]],
  ['boulder', 'A boulder rolls toward the idol thief', 1, 13, [[36, 7], 20, 'DOWN', 10, 'DOWN+B', 6, 'LEFT', 60, 184]],
  ['explosion', 'A bomb explodes', 1, 5, [[20, 15], 20, 'LEFT', 3, 'SELECT+B', 4, 244]],
  ['ghost', 'The ghost approaches the hero', 4, 14, [[30, 31], 20, g => g.poke('LTIME', 4490, 2), 200]],   // after two and a half minutes in a level
  ['dark', 'A dark level, lit only around the hero', 2, 3, [[33, 7], 60]],
  ['jungle', 'Monkeys, vines and a tree in the Jungle', 8, 1, [[30, 29], 5]],
  ['monkey', 'A monkey steals ropes under a man-eating plant', 6, 4, [[26, 32], 10]],
  ['mantrap', 'A man-eating plant waits beside the path', 6, 1, [[19, 29], 5]],
  ['spears', 'A spear trap goes off', 7, 4, [[15, 15, false], 58], { life: 16 }],
  ['kali', 'An altar to Kali between the vines', 6, 5, [[32, 30], 60]],
  ['lake', 'The mega mouth and its piranhas', 8, 16, [[14, 30], 20]],
  ['idol', 'The floor falls away as the golden idol is taken', 5, 4, [[25, 2], 20, 'DOWN', 12, 'DOWN+B', 8, 'LEFT+B', 12]],
  ['graveyard', 'Zombies walk among the graves', 8, 3, [[17, 21], 10]],
  ['skull', 'A crystal skull rests among the graves', 5, 22, [[14, 27], 60]],
  ['market', 'The black market: an ankh for 50,000', 7, 1, [[37, 18], 40], { gen: 3, money: 60000, life: 16 }],
  ['dark-graveyard', 'A graveyard in the dark', 5, 86, [30]],
  ['tunnel-man', 'The Tunnel Man digs shortcuts', 4, 0x12345678, [350], { between: true }],
  ['pause', 'The pause page, with the number of the cave', 6, 1, [[31, 29], 10, 'START', 4, 20]],
];

class Game {
  constructor(rom, symbols, title = false) {
    this.sym = Object.fromEntries(fs.readFileSync(symbols, 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
    const { sym } = this;
    this.steps = 0; this.notice = false; this.jobs = [];
    this.nes = createNes(fs.readFileSync(rom), { audio: false, fast: true, powerOnSeed: 1, ppuPhase: 0, watch: [sym['WAIT-START'], sym['PLAY-STEP']], onExec: pc => {
      if (pc === sym['WAIT-START']) this.notice = true;
      if (pc === sym['PLAY-STEP']) { this.steps++; for (const job of this.jobs.splice(0)) job(); }   // between two steps
    } });
    this.until(() => this.notice, 'the notice'); this.wait(6);
    if (title) this.nes.fast = false; else this.load(1, 1);   // the first one begins a new game
  }
  at(name) { const a = this.sym[name]; if (a === undefined) throw Error('no name ' + name); return a; }
  poke(name, value, size = 1) { for (let i = 0; i < size; i++) { const a = this.at(name) + i, v = value >>> 8 * i & 255; if (a < 0x800) this.nes.ram[a] = v; else this.nes.prgRam[a - 0x6000] = v; } }
  peek(name, size = 1, index = 0) { let v = 0; for (let i = size; i--;) { const a = this.at(name) + index + i; v = v * 256 + (a < 0x800 ? this.nes.ram[a] : this.nes.prgRam[a - 0x6000]); } return v; }
  wait(n, pad = 0) { while (n--) { this.nes.pad = pad; this.nes.frame(); } this.nes.pad = 0; }
  until(done, what, limit = 900) { for (let i = 0; !done(); i++) { if (i === limit) throw Error('waited in vain for ' + what); this.wait(1); } }
  load(level, seed, state = {}) {
    const before = this.steps; this.nes.fast = true;
    this.poke('HEAD', seed, 4); this.poke('HLEVEL', level); this.poke('HSTATE', 0); this.poke('GEN_STATE', state.gen ?? 0); this.poke('LIFE', state.life ?? 4); this.poke('HHERO', state.hero ?? 0);   // the title room is passed over, so who plays is set here
    for (const n of ['WANTED', 'DEFILED', 'KALI_GIFT', 'KALI_SEEN']) this.poke(n, 0);
    this.poke('KALI_FAVOR', 0, 2); this.poke('MONEY', state.money ?? 0, 3); this.poke('BOMBS', 4); this.poke('ROPES', 4); this.poke('WISH', 3, 2);
    this.until(() => this.steps > before && !this.peek('WISH', 2) && !this.peek('LOADING', 2), `level ${level}`);
    this.nes.fast = false; this.wait(6);
  }
  // the way out of the level, with what he has gathered; the Tunnel Man got a dollar before, so he stands there
  between() {
    this.poke('MONEY', 12345, 3); this.poke('GAINED', 2350, 3); this.poke('LTIME', 3000, 2); this.poke('LIFE', 3);
    const count = (n, v) => { this.nes.prgRam[this.at('KILLS') - 0x6000 + n] = v; };
    count(0, 3); count(1, 2); count(4, 1); count(8, 4); count(9, 1); count(12, 3);        // bats, snakes, a caveman; gold, an emerald, nuggets
    [0, 1, 0, 0].forEach((v, i) => { this.nes.prgRam[this.at('TUNNELS') - 0x6000 + i] = v; });          // TUNNELS, GIVENS (forth/forth/between.fth)
    this.poke('WISH', 1, 2);
  }
  put(col, row, settle = true) {
    let done = false;
    this.jobs.push(() => { this.poke('H_X', Math.round(col * 16 + 8), 2); this.poke('H_Y', Math.round(row * 16 + 8), 2); for (const n of ['H_XF', 'H_YF', 'H_VX', 'H_VY']) this.poke(n, 0, 2); this.poke('H_COL_DIRTY', 1); done = true; });
    this.until(() => done, 'a step', 60);
    if (!settle) return;
    let still = 0, x = 0, y = 0; this.until(() => { const a = this.peek('CAMX', 2), b = this.peek('CAMY', 2); still = a === x && b === y ? still + 1 : 0; x = a; y = b; return still > 5; }, 'the picture to come to him', 400);
  }
  play(actions) {
    for (let i = 0; i < actions.length; i++) {
      const a = actions[i];
      if (Array.isArray(a)) this.put(...a); else if (typeof a === 'number') this.wait(a); else if (typeof a === 'function') a(this); else this.wait(actions[++i], keys(a));
    }
  }
  picture() { const data = Buffer.alloc(256 * 240 * 4); this.nes.screen.forEach((c, i) => data.writeUInt32BE((createNes.PALETTE[c] << 8 | 255) >>> 0, i * 4)); return { w: 256, h: 240, data }; }
}
function sheet(pictures, across = 4) {
  const w = across * 264 + 8, h = Math.ceil(pictures.length / across) * 248 + 8, data = Buffer.alloc(w * h * 4, 0x60);
  pictures.forEach((p, i) => { for (let y = 0; y < 240; y++) p.data.copy(data, ((Math.floor(i / across) * 248 + 8 + y) * w + i % across * 264 + 8) * 4, y * 1024, y * 1024 + 1024); });
  return { w, h, data };
}
function main(args) {
  const at = args.indexOf('--sheet'), sheetFile = at < 0 ? null : args.splice(at, 2)[1];
  const [rom = path.join(root, 'build/mines.nes'), symbols = path.join(root, 'build/levels/game/game.sym'), out = path.join(root, 'build/shots'), ...names] = args;
  for (const n of names) if (!SCENES.some(s => s[0] === n)) throw Error('no scene ' + n);
  fs.mkdirSync(out, { recursive: true });
  const pictures = [];
  for (const [name, text, level, seed, actions, state = {}] of SCENES) {
    if (names.length && !names.includes(name)) continue;
    const game = new Game(rom, symbols, state.title);          // a new machine for each: one scene alone gives the same picture
    if (!state.title) game.load(level, seed, state);
    if (state.between) game.between();
    game.play(actions);
    const life = state.title ? 4 : game.peek('H_HP', 2);
    if (!life || life > 99 || game.nes.warnings.size) throw Error(`${name}: life ${life} ${[...game.nes.warnings].join('; ')}`);
    const p = game.picture(); pictures.push(p);
    fs.writeFileSync(path.join(out, name + '.png'), encodePng(p));
    console.log(`${name}.png  ${text}`);
  }
  if (sheetFile) fs.writeFileSync(sheetFile, encodePng(sheet(pictures)));
}
if (require.main === module) main(process.argv.slice(2));
module.exports = { Game, sheet, SCENES, KEYS };
