// Exercise the generated browser page against the release ROM.
// node player/test/page-levels.js [--live]   Compare matching development ROM steps if requested.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const createNes = require('../nes');
const { dirname, resolve } = require('node:path');

const root = resolve(__dirname, '../..');
const html = fs.readFileSync(resolve(root, 'build/mines.html'), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
const pageScript = new vm.Script(scripts[1] + scripts[2]);
const otherRom = fs.readFileSync(resolve(root, 'build/levels/forth/gen.nes'));
const filterScript = new vm.Script(`const ROM = { name: "gen.nes", data: "${otherRom.toString('base64')}" };` + scripts[2]);
const symbols = file => Object.fromEntries(fs.readFileSync(resolve(root, file), 'latin1').trim().split('\n')
  .map(line => [line.slice(5), parseInt(line, 16)]));
const game = symbols('build/title/game.sym');
const title = symbols('build/title/title.sym');
const scores = symbols('build/title/scores.sym');
const ending = symbols('build/title/ending.sym');
const credits = symbols('build/title/credits.sym');
const olmec = symbols('build/olmec-game/olmec-game.sym');
const store = new Map();
let batteryWrites = 0;
const storage = {
  getItem(key) { return store.get(key) ?? null; },
  setItem(key, value) { if (key.startsWith('battery ')) batteryWrites++; store.set(key, value); },
};
const battery = nes => Buffer.from(nes.prgRam.subarray(0x3F00, 0x3F99));
const read = (nes, address) => address < 0x800 ? nes.ram[address] : nes.prgRam[address - 0x6000];
const write = (nes, address, value) => {
  if (address < 0x800) nes.ram[address] = value;
  else nes.prgRam[address - 0x6000] = value;
};
const bank = nes => read(nes, game.MAPPER_BANK);
const snapshot = nes => {
  const map = nes.prgRam.subarray(0, 42 * read(nes, game.ROWS));
  const actors = ['H_X', 'H_Y', 'H_VX', 'H_VY', 'H_STATE', 'H_HP', 'IG_BOMBS', 'IG_ROPES', 'LTIME'];
  return { map: Buffer.from(map), hero: actors.map(name => [read(nes, game[name]), read(nes, game[name] + 1)]) };
};

function open(localStorage = storage, script = pageScript) {
  let next, now = 0, nes, active, seed = 4;
  const seen = new Set(), steps = [], events = new Map(), nodes = new Map();
  const places = new Map([
    [game['WAIT-START'], [0x9B, 'notice']], [title['TL-DRAW'], [0xD7, 'title']],
    [game['NEW-MAP'], [0x9B, 'map']],
    [scores['SC-DRAW'], [0xD5, 'scores']],
    [ending['EN-DRAW'], [0xD6, 'ending']], [credits['CR-DRAW'], [0xBE, 'credits']],
    [olmec['L-STEP'], [0xDB, 'olmec']],
  ]);
  const document = {
    hidden: false,
    addEventListener() {},
    get activeElement() { return active; },
    getElementById(id) {
      if (!nodes.has(id)) nodes.set(id, {
        value: '', style: { setProperty() {} }, classList: { toggle(_name, on) { this.on = on; } },
        focus() { active = this; events.get('focusin')?.({ target: this }); },
        blur() { if (active === this) active = null; },
        closest(selector) {
          const tag = { levels: 'select', reset: 'button', full: 'button', file: 'input', filter: 'input' }[id];
          return selector.split(', ').includes(tag) ? this : null;
        },
      });
      return nodes.get(id);
    },
  };
  const node = id => document.getElementById(id);
  node('screen').getContext = () => ({
    createImageData: () => ({ data: new Uint8ClampedArray(256 * 240 * 4) }), putImageData() {},
  });
  const context = {
    atob, btoa, console, document, localStorage, navigator: {},
    performance: { now: () => now },
    ResizeObserver: class { observe() {} },
    crypto: { getRandomValues(bytes) { new DataView(bytes.buffer).setUint32(0, seed++, true); return bytes; } },
    addEventListener(name, fn) { events.set(name, fn); },
    requestAnimationFrame(fn) { next = fn; },
    createNes: Object.assign((data, options) => {
      seen.clear();
      steps.length = 0;
      nes = createNes(data, { ...options, fast: true, watch: [game['PLAY-STEP'], ...places.keys()], onExec(pc) {
        const [mapped, name] = places.get(pc) ?? [];
        if (bank(nes) === mapped) seen.add(name);
        if ((pc === game['PLAY-STEP'] || name === 'olmec' && bank(nes) === mapped) &&
            read(nes, game.WEB_LEVEL) === game.WEB_PRACTICE && steps.length < 3) steps.push(snapshot(nes));
      } });
      nes.screen = [];
      return nes;
    }, { PALETTE: createNes.PALETTE }),
  };
  context.window = context;
  vm.createContext(context);
  script.runInContext(context);
  const run = () => { now += 1000 / 60; next(now); };
  const key = (code, kind = 'keydown') => {
    let consumed = false;
    events.get(kind)({ code, target: active, preventDefault() { consumed = true; } });
    return consumed;
  };
  return {
    get nes() { return nes; }, seen, steps, node, key,
    run, until(check, message, frames = 300) {
      for (let i = 0; !check(); i++) { assert(i < frames, message); run(); }
    },
    choose(level) { node('levels').value = String(level); node('levels').onchange(); },
    async load(data) {
      const target = node('file');
      target.files = [{ name: 'other.nes', arrayBuffer: async () => data }];
      await target.onchange({ target });
    },
  };
}

async function main() {
  const menu = html.match(/<select id="levels"[\s\S]*?<\/select>/)[0];
  assert.deepEqual([...menu.matchAll(/optgroup label="([^"]+)"/g)].map(m => m[1]),
    ['Mines', 'Jungle', 'Ice Caves', 'Temple', 'Olmec']);
  assert.deepEqual([...menu.matchAll(/option value="(\d+)"/g)].map(m => +m[1]),
    Array.from({ length: 16 }, (_, i) => i + 1));

  const page = open();
  const b = name => read(page.nes, game[name]);
  const put = (name, value) => write(page.nes, game[name], value);
  const pad = (key, frames = 1) => {
    assert(page.key(key), key + ' belongs to the game');
    for (let i = 0; i < frames; i++) page.run();
    page.key(key, 'keyup');
    page.run();
  };
  const inTitle = () => page.seen.has('title') && bank(page.nes) === 0xD7;
  const startShortcut = () => {
    page.until(() => inTitle() && read(page.nes, title.TL_WHO) === 2 && (read(page.nes, title.TL_OPEN) & 3) === 3,
      'title hero and doors ready');
    write(page.nes, title.TL_OPEN, 7); // Enable the Jungle shortcut as on a paid tunnel profile.
    put('H_X', 40);
    write(page.nes, game.H_X + 1, 0);
    put('H_Y', 136);
    write(page.nes, game.H_Y + 1, 0);
    page.seen.delete('map');
    pad('ArrowUp', 6);
    assert.equal(read(page.nes, title.TL_DOOR), 3, 'the hero enters the Jungle shortcut');
    write(page.nes, title.TL_WAIT, 31);
    page.until(() => page.seen.has('map') && b('HLEVEL') === 5, 'level 5 through the title shortcut door');
    assert.equal(b('SHORTCUT'), 1, 'the title door is counted as a shortcut');
  };
  const gameOver = () => {
    page.seen.delete('notice');
    put('MODE', 2);
    put('MODETIME', 1);
    page.until(() => page.seen.has('notice'), 'game over reaches its prompt');
    for (let i = 0; i < 4; i++) page.run();
  };
  const bootTitle = () => {
    page.node('reset').onclick();
    page.until(() => page.seen.has('notice'), 'boot reaches the notice');
    for (let i = 0; i < 4; i++) page.run();
    pad('Enter', 8);
    page.until(inTitle, 'boot reaches the title');
  };

  assert.equal(page.node('levels').hidden, false);
  assert.equal(page.node('filter').checked, true);
  page.node('filter').checked = false;
  page.node('filter').onchange();
  assert.equal(page.node('tv').classList.on, false);

  // The first choice lands before the notice has run at all.
  let pristine = battery(page.nes);
  const live = process.argv.includes('--live') ? new (require('../../tools/live-machine').Machine)('page-levels') : null;
  if (live) live.nes.fast = true;
  let compared = 0;
  let previousSeed;
  const choose = level => {
    page.choose(level);
    page.until(() => page.seen.has('map'), 'the release ROM starts to generate level ' + level);
    const seed = Buffer.from(page.nes.prgRam.subarray(game.HEAD - 0x6000, game.HEAD - 0x6000 + 4)).readUInt32LE();
    assert.notEqual(seed, previousSeed, 'the shortcut seeds a new cave');
    previousSeed = seed;
  };
  for (let level = 1; level <= 16; level++) {
    if (level === 3) {
      gameOver();
      assert.deepEqual(battery(page.nes), pristine, 'practice death cannot write scores');
    }
    if (level === 4) {
      bootTitle();
      assert(page.key('Escape'), 'Escape focuses the level menu');
      assert.equal(page.key('ArrowDown'), false, 'arrow keys belong to the native menu');
      assert.equal(page.key('Enter'), false, 'Enter belongs to the native menu');
    }
    if (level === 14) put('HHERO', 1);
    if (level === 15) put('HHERO', 2);
    if (level === 16) put('HHERO', 0);
    const hero = b('HHERO');
    choose(level);
    assert.equal(page.node('levels').value, '', 'the same option can be selected again');
    assert.equal(b('WEB_LEVEL'), game.WEB_PRACTICE);
    assert.equal(b('HLEVEL'), level);
    assert.equal(b('HHERO'), hero);
    assert.equal(b('SHORTCUT'), 1);
    assert.deepEqual(['LIFE', 'BOMBS', 'ROPES'].map(b), hero === 2 ? [2, 0, 0] : [4, 4, 4],
      'the shortcut uses the chosen hero’s starting inventory');
    for (let i = 0; i < 3; i++) assert.equal(read(page.nes, game.MONEY + i), 0);
    assert.deepEqual(battery(page.nes), pristine);
    assert.equal(page.nes.warnings.size, 0);
    if (level === 16) choose(16);
    if (level > 2 && level < 16) continue;
    page.until(() => page.steps.length === 3, 'play steps in level ' + level);
    assert.equal(b('H_HP'), 4, 'four lives when play starts');
    if (live && level !== 2) {
      live.execute(`level ${previousSeed} ${level}`);
      for (const [i, step] of page.steps.entries()) {
        assert.deepEqual(step, snapshot(live.nes), `level ${level}, step ${i + 1} compared with the live prompt`);
        compared++;
        if (i + 1 < page.steps.length) live.tick(1);
      }
    }
  }
  console.log('16 level choices reached level generation');
  assert(page.seen.has('olmec'), 'the Olmec play loop starts');
  assert(page.key('ArrowRight'), 'game keys work after using the menu');
  page.run();
  assert.equal(page.nes.pad & 1, 1);
  page.key('ArrowRight', 'keyup');

  // Trigger Olmec's existing exit event and let the ending and credits run.
  put('TUNNELS', 3);
  put('WISH', 1);
  for (let scene = 0; scene < 3; scene++) {
    page.seen.delete('ending');
    page.until(() => page.seen.has('ending') && read(page.nes, ending.EN_SCENE) === scene,
      'Olmec ending scene ' + scene);
    // Advance at the scene boundary so the smoke test fits its time limit.
    write(page.nes, ending.EN_NEXT, scene + 1);
  }
  page.until(() => page.seen.has('credits'), 'the ending goes to the credits');
  console.log('Olmec exit reached all ending scenes and the credits');
  assert.deepEqual(battery(page.nes), pristine, 'practice win cannot write scores or tunnel progress');
  assert.equal(batteryWrites, 0, 'localStorage battery remained untouched by all practice runs');
  write(page.nes, credits.CR_FADEIN, 0);
  write(page.nes, credits.CR_FADEOUT, 1);
  write(page.nes, credits.CR_DARK, 10);
  page.until(() => page.seen.has('scores'), 'credits return to the scores');
  write(page.nes, scores.SC_EXIT, 31);
  page.until(inTitle, 'the scores room returns to the title');
  assert.equal(b('TUNNELS'), 0, 'practice tunnel progress is discarded in the title room');

  startShortcut();
  console.log('The title door started level 5 after the practice run');
  assert.equal(b('WEB_LEVEL'), 0, 'the title shortcut can save records again');
  // The existing page-battery test covers normal game records. Here a changed
  // battery byte checks that starting through the title re-enables page writes.
  page.nes.prgRam[0x3F00] = 7;
  page.run();
  page.run();
  page.run();
  assert.notDeepEqual(battery(page.nes), pristine, 'a normal game can still record changes');
  assert.equal(batteryWrites, 1);
  pristine = battery(page.nes);
  choose(1);
  assert.deepEqual(battery(page.nes), pristine);
  assert.equal(batteryWrites, 1);
  page.node('reset').onclick();
  assert.deepEqual(battery(page.nes), pristine);

  await page.load(otherRom);
  assert.equal(page.node('levels').hidden, true, 'another ROM plays without the menu');
  assert.equal(page.nes.warnings.size, 0);
  await page.load(fs.readFileSync(resolve(root, 'build/mines.nes')));
  assert.equal(page.node('levels').hidden, false, 'the same compatible ROM can be reopened');
  const nextVisit = open(storage, filterScript);
  assert.equal(nextVisit.node('filter').checked, false, 'the TV filter preference survives a visit');
  const unavailable = open({ getItem() { throw Error('denied'); }, setItem() { throw Error('denied'); } }, filterScript);
  assert.equal(unavailable.node('filter').checked, true, 'the filter defaults on with storage denied');
  unavailable.node('filter').checked = false;
  unavailable.node('filter').onchange();
  assert.equal(unavailable.node('tv').classList.on, false);
  console.log(`16 level choices, startup, title, live play and game over, Olmec and credits, battery and TV filter; ${compared} live-prompt steps compared`);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
