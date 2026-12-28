// The cheats of the page's level menu: what he has at the start of a level, in every area.
// node player/test/page-cheats.js
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const createNes = require('../nes'), { THING } = require('../../compiler/things');
const build = path.join(__dirname, '../../build'), html = fs.readFileSync(path.join(build, 'mines.html'), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]), script = new vm.Script(scripts[1] + scripts[2]);
const sym = Object.fromEntries(fs.readFileSync(path.join(build, 'title/game.sym'), 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const ids = [...html.matchAll(/data-cheat="([^"]+)"/g)].map(m => m[1]);

function open() {
  const nodes = new Map(), store = new Map(), cheatNodes = [];
  let next, now = 0, nes, active, seed = 7;
  const make = (id, dataset = {}) => {
    const attrs = new Map();
    return {
      id, dataset, open: false, hidden: false, value: '', textContent: '', style: { setProperty() {} }, classList: { toggle() {} },
      setAttribute(k, v) { attrs.set(k, v); }, getAttribute(k) { return attrs.get(k); }, removeAttribute(k) { attrs.delete(k); }, addEventListener() {},
      showModal() { this.open = true; }, close() { this.open = false; }, focus() { active = this; }, blur() { active = null; },
      querySelector: s => s === '[data-level]' ? node('first-level') : null, querySelectorAll: s => s === '[data-cheat]' ? cheatNodes : [],
      closest(s) { return s.split(', ').some(t => t === '[data-cheat]' && dataset.cheat || t === '[data-level]' && dataset.level || t === '[data-place]' && dataset.place) ? this : null; },
      click() { if (this.disabled) return; if (Object.keys(dataset).length) node('level-panel').onclick({ target: this }); else this.onclick({ target: this }); },
    };
  };
  const node = id => nodes.get(id) ?? nodes.set(id, make(id)).get(id);
  node('screen').getContext = () => ({ createImageData: () => ({ data: new Uint8ClampedArray(256 * 240 * 4) }), putImageData() {} });
  for (const id of ids) cheatNodes.push(make(id, { cheat: id }));
  const context = {
    atob, btoa, console, navigator: {}, performance: { now: () => now }, ResizeObserver: class { observe() {} },
    document: { hidden: false, addEventListener() {}, get activeElement() { return active; }, getElementById: node },
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
    crypto: { getRandomValues(b) { b[0] = seed; return b; } }, addEventListener() {}, requestAnimationFrame(f) { next = f; },
    createNes: Object.assign((data, options) => (nes = createNes(data, { ...options, fast: true })), { PALETTE: createNes.PALETTE }),
  };
  context.window = context; vm.createContext(context); script.runInContext(context);
  const b = (name, i = 0) => { const a = sym[name] + i; return a < 0x800 ? nes.ram[a] : nes.prgRam[a - 0x6000]; };
  const page = {
    node, b, store, press: id => cheatNodes.find(n => n.dataset.cheat === id).click(), pressed: () => cheatNodes.filter(n => n.getAttribute('aria-pressed') === 'true').map(n => n.dataset.cheat),
    menu() { node('levels').onclick(); }, get nes() { return nes; },
    held: () => b('HELD', 1) & 128 ? 0 : b('OTYPE', b('HELD')),
    start(dataset) {
      make('go', dataset).click();
      for (let i = 0; i < 900; i++) {
        now += 1000 / 60; next(now);
        if (b('WEB_LEVEL') === sym.WEB_PRACTICE && b('LTIME') + 256 * b('LTIME', 1) > 2) return;
      }
      throw Error('the level does not start: ' + JSON.stringify(dataset));
    },
  };
  return page;
}

const page = open(), { b } = page;
const plain = what => {
  assert.deepEqual([b('H_HP'), b('BOMBS'), b('ROPES'), b('H_GEAR_LO'), b('H_GEAR_HI'), b('HUD_RELICS'), page.held()], [4, 4, 4, 0, 0, 0, 0], what);
};
page.menu(); page.start({ level: '2' }); plain('no cheats');
// amounts, all worn things, and one thing in his hands; again with "Same cave again"
page.menu();
for (const id of ['life:20', 'life:99', 'bombs:99', 'ropes:20', 'gear:0', 'gear:4', 'gear:10', 'gear:11', 'gear:12', 'gear:13', 'hold:' + THING.rock, 'hold:' + THING.shotgun]) page.press(id);
assert.deepEqual(page.pressed().sort(), ['life:99', 'bombs:99', 'ropes:20', 'gear:0', 'gear:4', 'gear:10', 'gear:11', 'gear:12', 'gear:13', 'hold:' + THING.shotgun].sort());
const all = what => assert.deepEqual([b('H_HP'), b('BOMBS'), b('ROPES'), b('H_GEAR_LO'), b('H_GEAR_HI'), b('HUD_RELICS') & 6, page.held()], [99, 99, 20, 17, 60, 6, THING.shotgun], what);
for (const level of ['2', '6', '10', '14', '16']) { page.start({ level }); all('level ' + level); page.menu(); }
page.node('level-same').onclick(); page.start({ level: '14' }); all('again');
page.menu(); page.start({ place: 'altar' }); all('a special place');
// the cape or the jetpack; a second press takes a cheat away
page.menu(); page.press('gear:3'); assert(page.pressed().includes('gear:3') && !page.pressed().includes('gear:4'));
page.press('gear:4'); assert(!page.pressed().includes('gear:3')); page.press('gear:4'); assert(!page.pressed().includes('gear:4'));
page.node('cheats-clear').onclick(); assert.deepEqual(page.pressed(), []);
page.start({ level: '6' }); plain('cleared');
// each thing that he can hold, in each area
let held = 0;
for (const level of ['2', '6', '10', '14', '16']) for (const id of ids.filter(i => i.startsWith('hold:'))) {
  page.menu(); page.press(id); page.start({ level });
  assert.equal(page.held(), Number(id.slice(5)), `${id} in level ${level}`); assert.equal(page.nes.warnings.size, 0, id);
  page.menu(); page.press(id); held++;
}
assert(![...page.store.keys()].some(k => k.startsWith('battery ')), 'records are kept');
console.log(`ok ${ids.length} cheats; ${held} starts with a thing in his hands; amounts, worn things, replay, special places and clearing`);
