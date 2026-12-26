#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// AREAS=all node player/test/game-areas.js [levels = 22] [processes = 3] [load, or -] [number of the first level = 0]
// player/test/game.js for levels 5 to 15: the same test, with what differs put in below: height, looks, pictures and colours of the area, the
// generator's reference with its second state, and the way on from level to level up to 15. LEVEL=n: only levels n (and those he then comes to). LAKE=1: only jungles with a lake.
// Until the areas' own creatures and things are in the ROM the reference goes without them too: water, lava, ice and vines' leaves are what their
// flags in compiler/kinds.js say, dark levels are lit, and things that the game does not know are left out.
const fs = require('fs'), path = require('path'), Module = require('module');
if (process.env.AREAS !== 'all') throw Error('AREAS=all is missing');
// the rules of the areas' creatures stay out of the reference
const load = Module._load;
Module._load = function (name, ...rest) { return name === './area-olmec' ? { install() {} } : load.call(this, name, ...rest); };
// Known: the ROM counts prices in two bytes, so the damsel of a shop (15000 a level) is too cheap from level 5 on and a kiss (5000 a level) from level 14.
// The reference is made to do the same. PRICES=full: as it should be, for whoever mends item-shop.fth and game-say.fth.
const wrap = process.env.PRICES === 'full' ? [] : [[/build.levels.game.src.reference.world\.js$/, '3*kissPrice()', '(3*kissPrice()&65535)'], [/build.levels.game.src.reference.world\.js$/, 'return 10000+5000*(level-2);', 'return 10000+5000*(level-2)&65535;'], [/game-says\.js$/, 'kiss = 5000 * play.level;', 'kiss = 5000 * play.level & 65535;']];
const plain = Module._extensions['.js'];
Module._extensions['.js'] = (m, file) => {
  const mine = wrap.filter(([f]) => f.test(file)); if (!mine.length) return plain(m, file);
  let text = fs.readFileSync(file, 'utf8');
  for (const [, from, to] of mine) { if (text.split(from).length !== 2) throw Error(`${file} has not once: ${from}`); text = text.replace(from, to); }
  m._compile(text, file);
};
let source = fs.readFileSync(path.join(__dirname, 'game.js'), 'utf8').replace(/^#!.*\n/, '\n');
const put = (from, to, times = 1) => { const n = source.split(from).length - 1; if (n !== times) throw Error(`game.js has ${n} times: ${from}`); source = source.split(from).join(to); };
put(', ROWS = 34, STEPS', ', STEPS');
put("const names = JSON.parse(art('looks.json')), rest = restLooks(names), sprites", "let ROWS = 34, areaNow = 0;\nlet names = JSON.parse(art('looks.json')), rest = restLooks(names); const sprites");
put("const table = art('looks.bin'), pal = art('pal.bin');\nconst chr = art('chr.bin'), hud", "let table = art('looks.bin'), pal = art('pal.bin'), chr = art('chr.bin'); const hud");
put("const window = f => art('window/' + f), spriteTiles =", "const window = f => areaNow ? own('window/' + f) : art('window/' + f); let spriteTiles =");
put('const pages = PAGES', 'let pages = PAGES');
put('const ALTAR = [', 'let ALTAR = [');
// WALK=1: from level 5 through the exit of each level to the next, a short stay in each, with always hearts enough; 12 levels go from 5 to 15 and to a new cave
put('STEPS = 420', 'STEPS = process.env.WALK ? 50 : 420');
put('const leave = done', 'const leave = !!process.env.WALK || done');
put('if (MANY && !h.dead', 'if ((MANY || process.env.WALK) && !h.dead');
put('// The LOOK plane at the start', `const NAMES = ['mines', 'jungle', 'ice', 'temple', 'olmec'], own = f => fs.readFileSync(path.join(root, 'build/art', NAMES[areaNow], f));
const mineRope = pages[pages.length - 1], areaRope = ropePicture(-4, 0x13, 0, -4, 0x10);
function useArea(level) {
  const a = level > 15 ? 4 : level - 1 >> 2;
  if (a === areaNow) return;
  areaNow = a; dots.clear();
  const file = f => a ? own(f) : art(f), windows = fs.readdirSync(a ? path.join(root, 'build/art', NAMES[a], 'window') : path.join(dir, 'art/window')).filter(f => /^schr(-\\d+)?\\.bin$/.test(f)).sort((x, y) => (+/\\d+/.exec(x) || 0) - (+/\\d+/.exec(y) || 0));
  names = JSON.parse(file('looks.json')); rest = restLooks(names); table = file('looks.bin'); pal = file('pal.bin'); chr = file('chr.bin');
  spriteTiles = Buffer.concat(windows.map(window));
  pages = [...PAGES.map(p => ({ frames: window(\`frames\${p}.bin\`), ...windowTables(window, p) })), a ? areaRope : mineRope];
  ALTAR = [names.sSacAltarLeft, names.sSacAltarRight];
  behind = process.env.E30_CONTROL ? Buffer.alloc(256) : art('behind-' + a + '.bin'); backdrop = cavePattern(names);
}
// the edges above walls, by objects/oSolid.gml: all that is named bgCaveTop in the area's generator
const edgeLooks = () => Object.keys(names).filter(n => [/^bgCaveTop_/, /^bgCaveTop[24]_/, /^bgCaveTop3_/, /^bgCaveTop[24]_/, /^bgCaveTop4_/][areaNow].test(n)).map(n => names[n]);
const goldLooks = () => ['sBrickGold', 'sLushGold', 'sDarkGold', 'sTempleGold'].flatMap(n => [names[n], names[n + 'Big']]).filter(Boolean);
// The LOOK plane at the start`);
put('edge = [names.bgCaveTop_0_0, names.bgCaveTop_1_0];', 'edge = edgeLooks();');
put('look[i] === names.sBrickGold || look[i] === names.sBrickGoldBig', 'goldLooks().includes(look[i])');
put("function follow(s, seed, level, g, progress) {\n", "function follow(s, seed, level, g, progress) {\n  ROWS = g.rows ?? 34; useArea(level); result.each[level] = (result.each[level] ?? 0) + 1;\n");
put('assert.equal(compareLevel(g, m), undefined, what);', "assert.equal((level > 4 ? require('./gen-areas').compare : compareLevel)(g, m), undefined, what);");
// levels 9-12: thin ice melts under him, and he falls out below the last row. Things in the ROM still have a floor there, and know
// neither that a platform is 9 pixels high nor how thin the ice is: only his own reference knows. Platforms do not fall yet
let heroMap = null, heroLow; const heroRules = require('../../build/levels/game/src/reference/hero'), heroStep = heroRules.step;
heroRules.step = (h, m, ...rest) => { if (m === heroMap) { m.open = true; m.low = heroLow; } try { return heroStep(h, m, ...rest); } finally { m.open = false; if (m === heroMap) m.low = undefined; } };
globalThis.heroOn = (m, low) => { heroMap = m; heroLow = low; };
// put somewhere else he has to look at the map again, as after a teleporter (HERO-DIRTY); and he is put into lakes too
put("s.set('H_X', x); s.set('H_Y', y);\n  };", "s.set('H_X', x); s.set('H_Y', y); for (const n of ['H_DIRTY', 'H_NEAR_DIRTY', 'H_COL_DIRTY']) s.poke(n, 1); s.poke('H_WIN_SAFE', 0);\n  };");
put('  const items = play.items().filter(o => !o.buried && !o.held), mobs = play.mobs();', `  const WET = KIND.water;
  if (w.kind.includes(WET) && rnd(2)) for (let i = 0; i < 400; i++) { const x = 24 + rnd(COLS * 16 - 48), y = (1 + rnd(ROWS - 3)) * 16 + 8; if (w.kind[(y >> 4) * COLS + (x >> 4)] === WET && free(x, y)) return { kind: 'scene', name: 'lake', x, y, pad: rnd(3), dash: [] }; }
  const items = play.items().filter(o => !o.buried && !o.held), mobs = play.mobs();`);
put('  const look = shownLook(g), blocks', `  const look = shownLook(g);
  if (level > 8 && level < 13) {
    const I = require('../../reference/area-ice'), { KIND: K } = require('../../compiler/kinds'), thin = [], step = w.step; const low = new Uint8Array(w.kind.length); heroOn(w.map, low);
    w.kind.forEach((k, i) => { if (k === K.thinIce || k === K.darkFall) low[i] = 9; if (k === K.thinIce) thin.push({ i, left: 60 }); }); w.thin = thin;
    w.step = (...a) => {
      const left = w.thin.map(t => t.left); I.wear({ hero: w.hero, map: w.map, cols: w.cols, kind: {}, thin: w.thin, falls: [] }); const r = step.apply(w, a); if (w.paused) { w.thin.forEach((t, j) => { t.left = left[j]; }); return r; }
      w.melted = -1; for (const t of w.thin) if (w.kind[t.i] === K.thinIce && t.left > 0 && t.left < 60) look[t.i] = names.sThinIce1 + 5 - Math.floor((t.left - 1) / 10);
      w.map.low = low; I.melt(w); w.map.low = undefined; return r;
    };
  }
  const blocks`);
put("    'MAKE-LEVEL'() {", "    'NEW-MAP'() {");
put("function waitScreen(s, name) {\n", "function waitScreen(s, name) {\n  useArea(1);\n");
put("  if (!from) { starts(); Object", "  if (!from) { Object");
put('  buttonTests(s, ask);\n', '');
// Known: the last row of the ice caves is open in the original (reference/area-ice.js, map.open), which comes with their creatures. The ROM lets creatures fall
// through it already, the reference used here does not: the level ends when one falls so low, and the number of these levels is printed
put('    if (polite && !put) { look = 0;', '    if (play.w.level > 8 && play.w.level < 13 && !h.dead && play.mobs().some(o => o.y > play.w.rows * 16 - 32)) { result.sunk++; play.end(); play.end = () => {}; return; }\n    if (polite && !put) { look = 0;');
put('  let scene = null, toExit', "  if (play.w.level > 8 && play.w.level < 13) assert(nes.prgRam.slice(0x63C, 0x63C + 126).every(k => k === 0), 'something lies under the ice caves');\n  let scene = null, toExit");
put(' unmade: 0,', ' unmade: 0, sunk: 0,'); put('levels left early as more than 16 things had been made there', 'levels left early as more than 16 things had been made there, ${all.sunk} as a creature fell out of the ice caves');
put('s.music > 100', 's.music > 10');                                          // the walks are short
put('    s.set(\'WISH\', 3);\n  };\n  // Select', "    nes.prgRam[0x1EE2] = require('./gen-areas').pack2(state);\n    s.set('WISH', 3);\n  };\n  // Select");
put('level = 1 + i % 4, state', 'level = Number(process.env.LEVEL || process.env.WALK && 5) || (process.env.LAKE ? 5 + i % 4 : 5 + i % 11), state');
if (process.env.LAKE) put('    if (i % 5 === 1 && level > 1) while', '    while (!generate(seed, level, state).flags.lake) seed = (seed + 1) >>> 0;\n    if (false) while');
put('while (!generate(seed, level, state).flags.dark) seed', 'for (let n = 0; n < 300 && !generate(seed, level, state).flags.dark; n++) seed');
put("if (level === 1) level = 2 + i % 3; while (generate(seed, level, state).flags.shop !== ", "for (let n = 0; n < 600 && generate(seed, level, state).flags.shop !== ");
put("'Kissing'][shop]) seed", "'Kissing'][shop]; n++) seed");
put('else if (i % 3 === 1 && !(i % 5 === 1 && level > 1))', 'else if (false)');     // the mines' big creatures and idols
put('while (!hangingAltar(generate(seed, level, state))) seed', 'for (let n = 0; n < 300 && !hangingAltar(generate(seed, level, state)); n++) seed');
// SPECIAL=1: each start is a level of another special kind: SPECIAL=1 WALK=1 ... 2 1 - n for n from 0 to 10. 2, the black market, fails: the game knows one shop in a level
put('    let g = generate(seed, level, state);\n    // a bomb', `    if (process.env.SPECIAL) {
      const [flag, first, before] = [['lake', 6, {}], ['cemetery', 6, {}], ['blackMarket', 7, { genBlackMarket: true, madeMarketEntrance: true }], ['marketEntrance', 6, {}], ['moai', 10, {}], ['alienCraft', 10, { madeMoai: true }], ['yetiLair', 10, { madeMoai: true }], ['sacrificePit', 14, {}], ['cityOfGold', 15, { cityOfGold: true }], ['goldDoor', 14, {}], ['dark', 6, {}]][i % 11];
      level = first; state = before; let n = 0; while (!generate(seed, level, state).flags[flag] && ++n < 3000) seed = (seed + 1) >>> 0;
      result.special[flag + (n < 3000 ? '' : ' not found')] = 1;
    }
    let g = generate(seed, level, state);\n    // a bomb`);
put('const result = { stack: 0, kept: 0, scenes: {}', 'const result = { stack: 0, kept: 0, special: {}, each: {}, scenes: {}');
// FAULT=name: a fault is planted in the ROM, and the test must fail
const FAULTS = {
  edges: rom => { for (const b of [72, 73, 74]) rom.fill(255, 16 + b * 0x2000 + 0x1800 + 82, 16 + b * 0x2000 + 0x1800 + 86); },
  cave: rom => { for (const b of [72, 73, 74]) rom[16 + b * 0x2000 + 0x1800 + 65]++; },      // a look of the cave
  colour: rom => { for (const b of [72, 73, 74]) rom[16 + b * 0x2000 + 0x505] ^= 1; },
  height: rom => word(rom, 'build/areas/game/area-bank.sym', 'A_HEIGHT', [72, 73, 74]),
  rests: rom => word(rom, 'build/areas/game/area-bank.sym', 'A_RESTING', [72, 73, 74]),
  map: rom => word(rom, 'build/title/between.sym', 'BT_MAP', [80]),
};
const word = (rom, file, name, banks) => { const at = parseInt(fs.readFileSync(path.join(__dirname, '../..', file), 'latin1').split('\n').find(l => l.slice(5) === name), 16); for (const b of banks) { if (!(at >= 0xC000)) throw Error('no ' + name); rom[16 + b * 0x2000 + at - 0xC000] = 0x60; } };
global.plantFault = rom => { if (process.env.FAULT) FAULTS[process.env.FAULT](rom); };
put("const rom = fs.readFileSync(control ? path.join(control, 'mines.nes') : path.join(root, 'build/mines.nes')), at", "const rom = fs.readFileSync(control ? path.join(control, 'mines.nes') : path.join(root, 'build/mines.nes')); global.plantFault(rom); const at");
put('if (level === 4) { s.kept', 'if (false) { s.kept');
put("      for (const c of all.checks) console.log('     ' + c);", "      console.log('     levels: ' + JSON.stringify(all.each) + (process.env.SPECIAL ? '; special: ' + Object.keys(all.special).join(', ') : ''));\n      for (const c of all.checks) console.log('     ' + c);");
put("'late-parts.json'", "'late-parts-areas.json'");
const m = module; m._compile(source, __filename);
