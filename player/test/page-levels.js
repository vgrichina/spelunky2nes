// Exercise the generated browser page against the release ROM.
// node player/test/page-levels.js [--places | --lake | --live]
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const createNes = require('../nes');
const destinations = require('../level-places').flatMap(([, places]) => places);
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

function open(localStorage = storage, script = pageScript, lakeView = false) {
  let next, now = 0, nes, active, seed = 4, generated;
  const seen = new Set(), steps = [], events = new Map(), nodes = new Map();
  const places = new Map([
    [game['WAIT-START'], [0x9B, 'notice']], [title['TL-DRAW'], [0xD7, 'title']],
    [game['NEW-MAP'], [0x9B, 'map']], [game.VIEW, [0x9B, 'view']],
    [game['NEXT-RANDOM'], [0x9B, 'next-random']],
    [scores['SC-DRAW'], [0xD5, 'scores']],
    [ending['EN-DRAW'], [0xD6, 'ending']], [credits['CR-DRAW'], [0xBE, 'credits']],
    [olmec['L-STEP'], [0xDB, 'olmec']],
  ]);
  const document = {
    hidden: false,
    addEventListener() {},
    get activeElement() { return active; },
    getElementById(id) {
      if (!nodes.has(id)) {
        const dataset = id.startsWith('number-') ? { level: id.slice(7) } : id.startsWith('place-') ? { place: id.slice(6) } : {};
        const attrs = new Map();
        const button = !!(dataset.level || dataset.place || /^(levels|reset|full|level-(close|same|random))$/.test(id));
        nodes.set(id, {
          dataset, open: false, value: '', style: { setProperty() {} }, classList: { toggle(_name, on) { this.on = on; } },
          setAttribute(k, v) { attrs.set(k, v); }, removeAttribute(k) { attrs.delete(k); }, getAttribute(k) { return attrs.get(k); },
          showModal() { this.open = true; }, close() { this.open = false; },
          querySelector(selector) {
            if (selector === '[aria-current]') return [...nodes.values()].find(n => n.getAttribute('aria-current'));
            if (selector === '[data-level]') return node('number-1');
            const m = /\[data-(level|place)="([^"]+)"\]/.exec(selector);
            return m ? node((m[1] === 'level' ? 'number-' : 'place-') + m[2]) : null;
          },
          querySelectorAll() { return Array.from({ length: 16 }, (_, i) => node('number-' + (i + 1))); },
          getBoundingClientRect() {
            const i = Number(dataset.level) - 1;
            return { left: i % 4 * 50, top: Math.floor(i / 4) * 50, width: 44, height: 44 };
          },
          focus() { active = this; events.get('focusin')?.({ target: this }); },
          blur() { if (active === this) active = null; },
          click() {
            if (this.disabled) return;
            if (dataset.level || dataset.place) node('level-panel').onclick({ target: this });
            else this.onclick?.({ target: this });
          },
          closest(selector) {
            if (selector === '[data-level], [data-place]') return dataset.level || dataset.place ? this : null;
            const tag = button ? 'button' : { file: 'input', filter: 'input', 'darker-lake': 'input' }[id];
            return selector.split(', ').includes(tag) ? this : null;
          },
        });
      }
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
      generated = null;
      const watch = [game['PLAY-STEP'], ...places.keys()];
      if (lakeView) watch.push(game['START-CELL']);
      nes = createNes(data, { ...options, fast: !lakeView, debug: lakeView ? {} : undefined, watch, onExec(pc) {
        if (lakeView && pc === game['START-CELL'] && bank(nes) === 0x9B && read(nes, game.ROWS) === 42) {
          // Start above the lake bed to exercise its visible tiles.
          write(nes, game.HSTART, 24);
          write(nes, game.HSTART + 1, 37);
        }
        const [mapped, name] = places.get(pc) ?? [];
        if (bank(nes) === mapped) {
          seen.add(name);
          // The later generator has returned. NEXT-RANDOM reuses four LOOK bytes in Olmec.
          if (name === 'next-random' || name === 'view' && !generated) generated = Buffer.from(nes.prgRam);
        }
        if ((pc === game['PLAY-STEP'] || name === 'olmec' && bank(nes) === mapped) &&
            read(nes, game.WEB_LEVEL) === game.WEB_PRACTICE && steps.length < 3) steps.push(snapshot(nes));
      } });
      if (!lakeView) nes.screen = [];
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
    get nes() { return nes; }, get generated() { return generated; }, get active() { return active; },
    seen, steps, node, key, nextRandom(n) { seed = n; },
    run, until(check, message, frames = 300) {
      for (let i = 0; !check(); i++) { assert(i < frames, message); run(); }
    },
    menu() { node('levels').click(); },
    choose(level) { this.menu(); node('number-' + level).click(); },
    place(id) { this.menu(); node('place-' + id).click(); },
    retry(which) { this.menu(); node('level-' + which).click(); },
    async load(data) {
      const target = node('file');
      target.files = [{ name: 'other.nes', arrayBuffer: async () => data }];
      await target.onchange({ target });
    },
  };
}

async function main() {
  const menu = html.match(/<dialog id="level-panel"[\s\S]*?<\/dialog>/)[0];
  assert.deepEqual([...menu.matchAll(/class="level-group">\s*<h4>([^<]+)<\/h4>/g)].map(m => m[1]),
    ['Mines', 'Jungle', 'Ice Caves', 'Temple', 'Olmec']);
  assert.deepEqual([...menu.matchAll(/data-level="(\d+)"/g)].map(m => +m[1]),
    Array.from({ length: 16 }, (_, i) => i + 1));
  assert.deepEqual([...menu.matchAll(/data-place="([^"]+)"/g)].map(m => m[1]), destinations.map(d => d.id));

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
    if (level === 4) {
      page.menu();
      page.node('number-4').focus();
      assert(page.key('Enter'), 'Enter starts the focused choice');
      assert.equal(page.active, page.node('screen'));
    } else page.choose(level);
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
      assert(page.key('Escape'), 'Escape opens the level menu');
      assert(page.node('level-panel').open);
      const frame = page.nes.frames;
      page.node('number-1').focus();
      assert(page.key('ArrowDown'), 'an arrow key stays in the menu');
      assert.equal(page.active, page.node('number-5'));
      assert.equal(page.key('KeyX'), false, 'a game key is ignored while the menu is open');
      page.run();
      page.run();
      assert.equal(page.nes.frames, frame, 'opening the menu pauses the cartridge');
      assert.equal(page.nes.pad, 0);
      assert(page.key('Escape'), 'Escape closes the menu');
      assert.equal(page.active, page.node('screen'));
      page.run();
      assert(page.nes.frames > frame, 'closing resumes the cartridge');
    }
    if (level === 14) put('HHERO', 1);
    if (level === 15) put('HHERO', 2);
    if (level === 16) put('HHERO', 0);
    const hero = b('HHERO');
    choose(level);
    assert.equal(page.node('level-panel').open, false, 'a choice closes the panel');
    assert.equal(page.node('number-' + level).getAttribute('aria-current'), 'true');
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
  const waitForMap = () => {
    page.until(() => page.generated, 'replay generated a map');
    return page.generated.subarray(0, 0x1aa4);
  };
  const first = waitForMap();
  const seed = previousSeed;
  page.retry('same');
  assert.deepEqual(waitForMap(), first, 'same cave restores seed, tiles and things');
  page.retry('random');
  assert.notDeepEqual(waitForMap(), first, 'new cave replaces tiles and things');
  assert.notEqual(page.generated.readUInt32LE(game.HEAD - 0x6000), seed);
  page.node('reset').onclick();
  assert(page.node('level-same').disabled, 'reset clears the active choice');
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


function specialPlaces() {
  const { generate } = require('../../reference/gen');
  const mines = require('./gen');
  const areas = require('./gen-areas');
  const { practiceMap } = require('../../compiler/tutorial');
  const object = (g, pattern) => g.objects.some(o => pattern.test(o.o));
  const hasFeature = {
    dark: g => g.flags.dark,
    'snake-pit': g => g.flags.snakePit,
    shop: g => g.flags.shop && g.flags.shop !== 'Craps' && object(g, /^oShopkeeper$/),
    'dice-shop': g => g.flags.shop === 'Craps' && object(g, /^oShopkeeper$/),
    altar: g => g.flags.altar && object(g, /^oAltar/),
    'giant-spider': g => g.flags.giantSpider && object(g, /^oGiantSpider/),
    'black-market': g => g.flags.blackMarket && object(g, /^oAnkh$/),
    graveyard: g => g.flags.cemetery && !g.flags.dark,
    'dark-graveyard': g => g.flags.cemetery && g.flags.dark,
    lake: g => g.flags.lake && object(g, /^oWaterSwim$/),
    'yeti-king': g => g.flags.yetiLair && object(g, /^oYetiKing$/),
    'alien-ship': g => g.flags.alienCraft && object(g, /^oAlienShip/),
    'alien-boss': g => g.flags.alienCraft && object(g, /^oAlienBoss$/),
    moai: g => g.flags.moai && object(g, /^oMoaiInside$/),
    'city-of-gold': g => g.flags.cityOfGold && g.tiles.some(t => t.bg === 'bgLadyXoc'),
    'tomb-lord': g => object(g, /^oTombLord$/),
    'sacrifice-pit': g => g.flags.sacrificePit && object(g, /^oSacAltarLeft$/),
    olmec: g => object(g, /^oOlmec$/),
  };
  const page = open();
  const pristine = battery(page.nes);
  const play = () => page.until(() => page.steps.length, 'started play from the menu', 550);
  const b = n => read(page.nes, game[n]);
  const visibleSeed = () => page.generated.readUInt32LE(game.HEAD - 0x6000);
  const realMap = () => page.generated.subarray(0, game.HEAD - 0x6000);
  const checkStart = (g, expected) => {
    play();
    assert.equal(b('WEB_LEVEL'), game.WEB_PRACTICE);
    assert.equal(b('HLEVEL'), expected);
    const hero = page.steps[0].hero.slice(0, 2).map(([lo, hi]) => lo + 256 * hi);
    assert.deepEqual(hero, [g.start.col * 16 + 8, g.start.row * 16 + 8], 'normal entrance');
    assert.equal(b('H_HP'), 4);
    assert.equal(b('BOMBS'), expected ? 4 : 0);
    assert.equal(b('ROPES'), expected ? 4 : 2);
    assert.deepEqual([...page.nes.prgRam.subarray(game.MONEY - 0x6000, game.MONEY - 0x6000 + 3)], [0, 0, 0]);
    assert.equal(batteryWrites, 0);
    assert.deepEqual(battery(page.nes), pristine);
    assert.equal(page.nes.warnings.size, 0);
  };
  let variants = 0;
  for (const place of destinations.filter(d => d.caves)) {
    for (const [i, [level, seed]] of place.caves.entries()) {
      const state = {
        madeMarketEntrance: !!(place.state & 1), genBlackMarket: !!(place.state & 2),
        madeMoai: !!(place.state & 4), cityOfGold: !!(place.state & 8),
      };
      const g = generate(seed, level, state);
      const label = place.id + ', level ' + level + ' seed ' + seed;
      assert(hasFeature[place.id](g), label + ' has the named feature');
      page.nextRandom(i);
      page.place(place.id);
      page.until(() => page.generated, label + ' generated', 550);
      assert.equal(visibleSeed(), seed, label + ' preserved the seed');
      assert.equal((level <= 4 ? mines : areas).compare(g, page.generated), undefined, label);
      checkStart(g, level);
      variants++;
    }
    console.log(place.id + ' ' + place.caves.map(([level, seed]) => level + '/' + seed).join(' '));
    if (place.id === 'black-market') {
      const first = realMap(), seed = visibleSeed();
      page.retry('same');
      page.until(() => page.generated, 'replayed the black market');
      assert.equal(visibleSeed(), seed);
      assert.deepEqual(realMap(), first, 'market retry preserves terrain and stock');
      page.retry('random');
      page.until(() => page.generated, 'generated another black market');
      assert.notEqual(visibleSeed(), seed, 'named retry chose a different verified seed');
      assert.notDeepEqual(realMap(), first, 'named retry gives different terrain or stock');
      assert.equal(page.generated[game.GEN_FLAGS - 0x6000] & 4, 4, 'named retry is still a black market');
    }
  }

  const tutorial = practiceMap();
  page.place('tutorial');
  page.until(() => page.generated, 'entered the tutorial');
  assert.deepEqual([...page.generated.subarray(0, tutorial.kind.length)], [...tutorial.kind]);
  checkStart(tutorial, 0);
  assert(page.node('level-random').disabled, 'the fixed practice room has no random variant');
  page.retry('same');
  page.until(() => page.generated, 'restarted the tutorial');
  checkStart(tutorial, 0);
  console.log(variants + ' named seed variants matched the reference and started at the entrance, plus the fixed tutorial');
}

function checkLakeTrial() {
  const legacy = new vm.Script(scripts[1] + ';ROM.lakeTrial = null;' + scripts[2]);
  const control = open(null, legacy, true), page = open(null, pageScript, true);
  const check = page.node('darker-lake');
  assert.equal(check.checked, false);
  assert.equal(page.node('lake-option').hidden, false);
  assert.equal(control.node('lake-option').hidden, true);
  const embedded = Buffer.from(scripts[1].match(/data: '([^']+)'/)[1], 'base64');
  assert.deepEqual(embedded, fs.readFileSync(resolve(root, 'build/mines.nes')));

  const both = () => { control.run(); page.run(); };
  const compare = () => {
    for (const key of ['ram', 'prgRam', 'vram', 'exram', 'oam']) assert.deepEqual(page.nes[key], control.nes[key], key);
    assert.deepEqual(page.nes.debug.snapshot().registers, control.nes.debug.snapshot().registers, 'machine registers and timing');
  };
  const picture = () => Uint16Array.from(page.nes.screen);
  const equalPictures = () => assert.deepEqual(picture(), control.nes.screen);
  const start = (choice, seed) => {
    for (const p of [control, page]) {
      p.nextRandom(seed);
      choice === 'lake' ? p.place('lake') : p.choose(5);
      p.until(() => p.steps.length >= 3, 'started ' + choice, 550);
    }
  };
  start('lake', 0);
  assert.equal(read(page.nes, game.ROWS), 42);
  for (let n = 0; n < 6; n++) both();
  compare();
  equalPictures();

  const instance = page.nes;
  check.focus();
  assert.equal(page.key('Space'), false, 'the focused checkbox owns Space');
  check.checked = true;
  check.onchange();
  both();
  assert.equal(page.nes, instance, 'no reset when switching on');
  compare();
  const on = picture(), off = control.nes.screen;
  const changed = on.reduce((count, pixel, i) => count + (pixel !== off[i]), 0);
  assert(changed > 0, 'the lake floor changed');

  if (process.env.LAKE_CAPTURE) {
    const capture = (name, pixels) => {
      const { encodePng } = require('../../tools/png');
      const data = new Uint8Array(pixels.length * 4);
      pixels.forEach((p, i) => {
        const c = createNes.PALETTE[p];
        data.set([c >> 16 & 255, c >> 8 & 255, c & 255, 255], i * 4);
      });
      fs.writeFileSync(resolve(process.env.LAKE_CAPTURE, name + '.png'), encodePng({ w: 256, h: 240, data }));
    };
    capture('lake-off', off);
    capture('lake-on', on);
  }

  check.checked = false;
  check.onchange();
  both();
  assert.equal(page.nes, instance, 'no reset when switching off');
  compare();
  equalPictures();

  // The trial can stay checked in the regular Jungle. Its pools retain their colours.
  check.checked = true;
  check.onchange();
  start('regular Jungle', 1);
  assert.equal(read(page.nes, game.ROWS), 34);
  compare();
  equalPictures();
  console.log(changed + ' lake pixels changed with equal game state. Off and regular Jungle matched every pixel.');
}

Promise.resolve().then(() => process.argv.includes('--lake') ? checkLakeTrial() :
  process.argv.includes('--places') ? specialPlaces() : main())
  .catch(error => { console.error(error); process.exitCode = 1; });
