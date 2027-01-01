#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// AREAS=all node player/test/game-areas.js [levels = 22] [processes = 3] [load, or -] [number of the first level = 0]
// player/test/game.js for levels 5 to 15: the same test, with what differs put in below: height, looks, pictures and colours of the area, the
// generator's reference with its second state, and the way on from level to level up to 15. LEVEL=n: only levels n (and those he then comes to). LAKE=1: only jungles with a lake. BEAST=name: only levels with this creature.
// Until the areas' own creatures and things are in the ROM the reference goes without them too: water, lava, ice and vines' leaves are what their
// flags in compiler/kinds.js say, dark levels are lit, and things that the game does not know are left out.
const fs = require('fs'), path = require('path'), Module = require('module');
if (process.env.AREAS !== 'all') throw Error('AREAS=all is missing');
// of the rules of the areas' creatures the reference has those of the kinds that the ROM has: KINDS of compiler/area-beasts.js
const load = Module._load, SRC = path.join(__dirname, '../../build/levels/game/src/reference');
Module._load = function (name, ...rest) {
  if (/reference.area-(jungle|ice|temple)\.js$/.test(rest[0]?.filename) && fs.existsSync(path.join(SRC, name + '.js'))) return load.call(this, path.join(SRC, name + '.js'), ...rest);   // the same hero and creatures as the world has
  if (name !== './area-olmec') return load.call(this, name, ...rest);
  const [jungle, ice, temple] = ['jungle', 'ice', 'temple'].map(n => load.call(this, path.join(__dirname, `../../reference/area-${n}.js`), ...rest));
  return { install(c) {
    if (c.ice) return; const { after } = c; ice.install(c); temple.install(c);
    const { behind, resting } = c; for (const n of ['before', 'after', 'behind', 'idol', 'solids', 'resting', 'favor']) delete c[n];
    c.resting = resting; c.behind = (k, w, i) => k === K.smashTrap ? behind(k, w, i) : undefined;                 // only a trap that leaves its cell shows what was behind it
    c.after = w => { after?.(w); if (w.hasLava && w.level < 16) { temple.lavaTakes(w); temple.ropesBurn(w); }
      if (w.goldDoor >= 0) { temple.goldDoor(w); if (/^The sceptre/.test(w.message)) { w.say = SAYS.fits; w.message = ''; } } };
    // a look wakes all hawkmen near him; the console only those it has loaded, and just after he was put somewhere one may not be: world.missed of game.js
    { const { step } = c; c.step = (o, w) => {
      if (o.type !== 'sight') return step(o, w);
      const asleep = w.objects.filter(p => p.type === 'hawkman' && !p.dead && p.status < 2).map(p => [p, p.status]);
      step(o, w);
      for (const [p, status] of asleep) if (p.status === 2 && w.missed?.(p)) p.status = status;
    }; }
    { const { after } = c; c.after = w => { after(w); if (w.level > 8 && w.level < 13) cold(w); require('../../reference/area-jungle').udjat(w); if (w.level > 8) return; if (w.idolTaken === w.time) jungle.graveGhost(w);   // after the creatures, like the ghost of an altar
     
      const cells = w.settled ?? 0, hid = Object.keys(w.hidden ?? {}).length; jungle.after(w); if (Object.keys(w.hidden ?? {}).length < hid) saw('something behind a falling cell'); if (w.settled > cells) saw('water and plants that lose their hold', w.settled - cells); }; }
    const smashed = c.behind; c.behind = (k, w, i) => { if (w.level > 8) return smashed?.(k, w, i); const left = jungle.behind(k, w, i); if (left) saw('something behind a cell'); return left; };
    const cold = w => {                                                     // springs, and the barrier of the alien ship
      const { objects } = w, h = w.hero, vy = objects.map(o => [o, o.vy, o.vx]), hy = h.vy, was = w.emitter, lent = objects.filter(o => o.slot === undefined && o.category !== 'creature' && !o.buried);   // things have no slot here; in view all are there
      for (const o of lent) o.slot = 99; ice.cold(w); for (const o of lent) delete o.slot;
      if (h.vy === -4096 && hy !== -4096) global.sprung('a spring throws he'); if (was && h.invincible === 30 && h.vy === -512) global.sprung('the barrier bites him'); if (was && !w.emitter) global.sprung('the emitter breaks');
      for (const [o, v, vx] of vy) if (o.vy === -2048 && v !== -2048) global.sprung('a spring throws ' + o.type); else if (o.vy === -512 && o.vx < -1000 && vx !== o.vx) global.sprung('the barrier throws ' + o.type); else if (was && o.dead && o.type === 'bullet') global.sprung('a bullet ends near a barrier');
    };
    // gems in walls and in Lady Xoc, and push blocks of the City of Gold: objects/oTemple.gml, oXocBlock.gml, oPushBlock.gml 1_0
    c.gems = k => ({ [K.rubyBrick]: ['rubyBig'], [K.xocDiamond]: ['diamond', 'diamond'], [K.xocSapphire]: ['sapphireBig', 'sapphireBig'], [K.xocEmerald]: ['emeraldBig', 'emeraldBig'], [K.xocRuby]: ['rubyBig', 'rubyBig'] })[k];
    c.blockGold = (p, w, queue) => { if (!w.flags?.cityOfGold) return; const off = () => w.roll(5) - w.roll(5); for (let i = 0; i < 4; i++) { const x = p.x + 8 + off(), y = p.y + 8 + off(), vx = w.roll(4) - w.roll(4); queue(i < 3 ? 'goldChunk' : 'goldNugget', x, y, vx, 2 + w.roll(3)); } };
    // smash traps hurt him before all other things there, and move after the spears, one after the other
    c.before = w => { if (w.traps) temple.strikes(w); cells(w);
      for (const o of w.traps ?? []) if (o.dead) { if (!o.told) { o.told = true; globalThis.saw('trap broken'); } } else { const was = [o.status, o.x, o.y]; temple.step(o, w); o.moved = w.time; if (o.dead) { o.told = true; globalThis.saw('trap gone in lava'); } else if (o.status !== was[0]) globalThis.saw('trap ' + (o.status === 1 ? 'goes ' + 'right down left up'.split(' ')[o.dir] : o.status ? 'in lava' : 'waits again')); }
      for (const o of w.roof ?? []) if (!o.dead) { temple.step(o, w); o.moved = w.time; if (o.landed) saw(o.type + ' is a cell again'); else if (o.status === 2) saw(o.type + ' lies off the grid'); } };
    const cells = w => { if (w.frozen?.length) { const iced = w.frozen.length; ice.thaw(w); for (let n = w.frozen.length; n < iced; n++) global.sprung('a caveman out of the ice'); } if (w.level < 16 && w.spurts?.length) temple.spurts(w); if (w.level > 12 && w.idolTaken < w.time) { w.idolTaken = undefined; temple.idol(w); w.roof = w.map.blocks.filter(b => /^ceil|^stone/.test(b.type)); if (w.roof.length) saw('ceiling and doors', w.roof.length); }
      if (w.level > 15 || w.level > 8 && w.level < 13) return;
      const marked = [...itemSlots].filter(([o]) => o.slot === undefined); for (const [o, n] of marked) o.slot = n; for (const o of w.objects) if (o.type === 'bomb' && !o.dead && o.slot === undefined && !itemsBefore.has(o)) { o.slot = 63; marked.push([o]); }   // thrown in this very step
      for (const o of w.objects) if (!o.dead && o.slot === undefined) { const n = wokenSlot(o); if (n !== undefined) { o.slot = n; marked.push([o]); } }   // woken in this very step
      const born = newborn(new Set(w.objects.map(o => o.slot))); w.objects.push(...born);   // out of a jar that broke in this very step: the console has it before the traps look
      const below = w.falling?.length ?? 0, cells = w.settled ?? 0, hp = w.hero.hp; w.breaks = true; w.speared = o => saw('speared ' + o.type);   // a trap asks for things in the order of the console's slots
      jungle.before(w); for (const b of born) w.objects.splice(w.objects.indexOf(b), 1); for (const [o] of marked) delete o.slot;
      if (w.falling && w.falling.length < below) saw('idol blocks that fell', below - w.falling.length);
      if (w.spears) saw('steps with a spear'); if (w.spears?.some(s => s.born === w.time)) saw('spears come out'); if (w.hero.hp < hp) saw('a spear hits him'); if (w.settled > cells) saw('cells that lose their hold', w.settled - cells); };
    c.idol = w => { if (w.level < 16) w.idolTaken = w.time; };                   // the console sees it in the next step
    // an arrow trap sees the box of a creature's picture; a ray, a wave and magma never (oDetritus is not among the collisions of oArrowTrapTest)
    c.trapBox = p => p.type === 'magma' || ['alienEject', 'laser', 'ufoCrash', 'psychicWave', 'psychicWaveP', 'fly'].includes(p.type) ? { x: -999, y: -999, w: 1, h: 1 } : temple.has(p.type) ? temple.picture(p) : ice.has(p.type) ? ice.picture(p) : null;
    // of what the temple's levels have the console knows lava, also behind a trap that rests
    global.templeLava = (w, things) => { w.hidden = {}; if (w.level < 9) { w.cemetery = w.flags.cemetery; for (let i = 0; things[i]; i += 4) if (things[i] === B.THING.hiddenCell && things[i + 3]) w.hidden[things[i + 2] * w.cols + things[i + 1]] = things[i + 3]; } const hidden = []; for (let i = 0; things[i]; i += 4) if (things[i] === B.THING.hiddenCell) hidden.push({ type: 'hiddenCell', x: things[i + 1] * 16, y: things[i + 2] * 16, extra: things[i + 3] });
      const t = Object.assign(Object.create(w), { objects: hidden, flags: { cityOfGold: w.flags.cityOfGold } }); temple.setUp(t); w.mainExit = w.exit; for (const n of ['spurts', 'hasLava', 'temple', 'goldDoor']) w[n] = t[n];
      if (w.level > 8) for (const h of hidden) w.spawn('hiddenCell', h.x, h.y, { extra: h.extra, static: true }); w.traps = [];
      for (let i = 0; things[i]; i += 4) if ([B.THING.smashTrap, B.THING.smashTrapLit].includes(things[i])) { const o = w.spawn(things[i] === B.THING.smashTrap ? 'smashTrap' : 'smashTrapLit', things[i + 1] * 16, things[i + 2] * 16, { extra: things[i + 3], static: true, category: 'solid' }); temple.settle(o, w); w.traps.push(o); } };
    // just before the first creature's turn the console does what the rays have broken, the ice that a yell has loosened, and rays and waves that hit him
    const { step } = c; c.step = (o, w) => { iceTurn?.(w); if (!o.dead) step(o, w); };
  } };
};
const SAYS = require('../../compiler/game-texts').ID, K = require('../../compiler/kinds').KIND, B = require('../../compiler/area-beasts'), beastLists = Object.fromEntries(Object.keys(B.KINDS).map(a => [a, B.lists(a)])), listAt = n => Object.values(beastLists).map(l => l.findIndex(l => l.type === n)).find(i => i >= 0), extra = require('../../forth/tools/between-pack').extra;
Object.assign(global, { iceTurn: null, BEAST_TYPES: B.THING, BEAST_LISTS: beastLists, BEASTS_AT: Object.fromEntries(B.NAMES.map(n => [n, B.FIRST + listAt(n)])), BEAST_KILLS: Object.values(B.KINDS).flat().filter(b => b.killed && b.type !== 'alienEject').map(b => [b.type, extra.indexOf(b.killed)]) });
globalThis.itemSlots = new Map(); globalThis.lastSlots = new Map(); globalThis.itemsBefore = new Set(); globalThis.IDOLFALL = [0x67A9, 0x6790, 0x6798, 0x67A0]; globalThis.SPEAR_KINDS = [K.spearTop, K.spearBottom];
globalThis.laterSprites = B.spritesOf('jungle');
globalThis.coldAt = (w, things) => {                                                  // where they are: ACOLDS of forth/forth/area-cold.fth
  const { KIND } = require('../../compiler/kinds'), { SPRING_LIMIT } = require('../../reference/area-ice');
  const at = w.kind.indexOf(KIND.barrierEmitter); w.springs = [];
  w.emitter = at < 0 ? null : { x: at % w.cols * 16, y: (at / w.cols | 0) * 16 }; w.kind.forEach((k, i) => { if (k === KIND.springTrap && w.springs.length < SPRING_LIMIT) w.springs.push({ i, counter: 0 }); });
  w.frozen = []; for (let i = 0; things[i]; i += 4) if (things[i] === B.THING.frozenCaveman) w.frozen.push({ x: things[i + 1] * 16, y: things[i + 2] * 16 });
}; globalThis.laterPictures = B.spritesOf;
let source = fs.readFileSync(path.join(__dirname, 'game.js'), 'utf8').replace(/^#!.*\n/, '\n');
const put = (from, to, times = 1) => { const n = source.split(from).length - 1; if (n !== times) throw Error(`game.js has ${n} times: ${from}`); source = source.split(from).join(to); };
put(', ROWS = 34, STEPS', ', STEPS');
put("const names = JSON.parse(art('looks.json')), rest = restLooks(names), sprites", "let ROWS = 34, areaNow = 0, city = null;\nlet names = JSON.parse(art('looks.json')), rest = restLooks(names); const sprites");
put("const table = art('looks.bin'), pal = art('pal.bin');\nconst chr = art('chr.bin'), hud", "let table = art('looks.bin'), pal = art('pal.bin'), chr = art('chr.bin'); let hud");
put("const window = f => art('window/' + f), spriteTiles =", "const window = f => areaNow ? own('window/' + f) : art('window/' + f); let spriteTiles =");
put('const pages = PAGES', 'let pages = PAGES');
put('const ALTAR = [', 'let ALTAR = [');
put('  play.place = () => { // before a step of the ROM\n', '  globalThis.beforeStep = null; globalThis.heals = false;\n  play.place = () => { // before a step of the ROM\n    if (globalThis.heals) { globalThis.heals = false; play.w.hero.hp = 99; s.set("H_HP", 99); }   // never while a step is under way\n    globalThis.beforeStep?.(); globalThis.beforeStep = null;\n');
// the creatures
put(", lists = creaturePictures(JSON.parse(art('creature-states.json')), sprites);", "; const mineLists = creaturePictures(JSON.parse(art('creature-states.json')), sprites); let lists = mineLists; for (const n in BEASTS_AT) ALIVE[BEAST_TYPES[n]] = n;");
put('function pictures(o, first)', 'function pictures(o, first, hero)');
put('pictures(o, first);', 'pictures(o, first, g.state.isDamsel ? 1 : g.state.isTunnelMan ? 2 : 0);');
put('  const list = people[o.type] ?', '  const list = BEASTS_AT[o.type] ? BEASTS_AT[o.type] + (o.type === "manTrap" && o.pic === 1 ? (o.meal ? 3 + o.meal : hero === 1 ? 4 : hero === 2 ? 7 : 1) : o.pic) : people[o.type] ?');
// the sceptre of a tomb lord: he goes behind the things' own step, so the console has it at its place and lists it in the next step
put('o.source === 255 || known.has(o.source)); };', "o.source === 255 || known.has(o.source)).filter(o => !(o.type === 'sceptre' && o.source === 255 && Array.from({ length: 64 }, (_, i) => i).some(i => field('OTYPE', i) === 0xFD && !itemOrderHas(i) && wide('OX', i) === o.x && wide('OY', i) === o.y))); };");
put(', mobs = () => w.objects.filter(isMob);', ', mobs = () => w.objects.filter(isMob); w.nes = level > 4; if (level > 8 && level < 13) coldAt(w, g.things); if (level > 4 && level < 9 || level > 12 && level < 16) templeLava(w, g.things); w.market = null; for (let i = 0; g.things[i]; i += 4) if (g.things[i] === THING.xMarket) w.market = { x: g.things[i + 1] * 16, y: g.things[i + 2] * 16 }; const makes = w.spawn; w.spawn = (t, ...a) => { if (w.time && ["looseRope", "goldNugget", "fireFrogBomb", "fishBone"].includes(t)) saw("made " + t); const o = makes(t, ...a), l = w.objects.at(-2); if (t === "capePickup" && l?.type === "skull" && l.x === o.x && l.y === o.y) { o.late = true; saw("made cape"); } return o; };');
// a caveman whom a creature of ours kills while he is stunned counts when he comes to rest
put("    play.kills().forEach(", "    if (areaNow & 1 && play.w.spearTraps) { const T = play.w.spearTraps, m = k => nes.prgRam[k - 0x6000]; if (m(0x67A8) !== T.length) bad('spear traps', m(0x67A8), T.length); const F = (play.w.falling ?? []).map(b => b.i % COLS + ',' + (b.i / COLS | 0) + ':' + b.left).sort().join(' '), G = Array.from({ length: m(IDOLFALL[0]) }, (_, i) => [m(IDOLFALL[1] + i), m(IDOLFALL[2] + i), m(IDOLFALL[3] + i)]).filter(b => b[0] && b[2] < 128).map(b => b[0] + ',' + b[1] + ':' + b[2]).sort().join(' '); if (F !== G) bad('idol blocks', G + ' raw ' + [0x67AE, 0x67A9, 0x6790, 0x6791, 0x6798, 0x67A0, 0x67A1, 0x67AC, 0x67AD, 0x7DF4].map(m), F); T.forEach((t, i) => { const got = m(0x66E8 + i) ? m(0x6718 + i) & 63 : 'gone', out = play.w.spears?.some(o => !o.dead && o.y === t.y && o.x - 16 * o.facing === t.x), want = t.gone && !out ? 'gone' : t.rest;   /* a trap that has just dropped keeps its record while its spear is still seen */ if (got !== want) bad(`spear trap ${i} at ${t.x},${t.y}, creatures ${play.mobs().map(o => o.type + '/' + play.slot(o) + ' ' + [o.x, o.y, o.active, o.status])}, things ${thingsNow()}; ${play.items().map(o => o.type + '/' + itemSlots.get(o) + ' ' + o.x + ',' + o.y)}`, got, want); }); }\n    for (const o of play.w.objects) if (o.falls && o.status === 99) { o.falls = false; play.w.stats.kills++; play.w.stats.cavemanKills = (play.w.stats.cavemanKills ?? 0) + 1; }\n    for (const [n, i] of BEAST_KILLS) { const v = play.w.stats[n + 'Kills'] ?? 0; if (s.byte('XCOUNTS', i) !== v) bad('killed ' + n, s.byte('XCOUNTS', i), v); result.beasts[n] = (result.beasts[n] ?? 0) + play.mobs().filter(o => o.type === n && o.active).length; if (v > (s.beastKills?.[n] ?? 0)) result.beasts[n + ' killed'] = (result.beasts[n + ' killed'] ?? 0) + v - (s.beastKills?.[n] ?? 0); (s.beastKills ??= {})[n] = v; }\n    for (const o of play.mobs()) if (o.active && /^magma/.test(o.type)) result.beasts[o.type] = (result.beasts[o.type] ?? 0) + 1;\n    play.kills().forEach(");
put("new Set(['sight', 'webBall', 'bullet'])", "new Set(['sight', 'webBall', 'bullet', 'alienEject', 'laser', 'ufoCrash', 'psychicWave', 'psychicWaveP', 'magma', 'fly'])");
put("objectsBefore = play.w.objects.length; play.step(pad);", "objectsBefore = play.w.objects.length; if (areaNow > 1) for (const o of play.mobs()) o.slot ??= play.slot(o); play.step(pad);");   // `loaded` of area-ice.js: which creatures the console has in play
put('a = o.anim ??= {', 'a = o.film ??= {');                                 // in area-ice.js `anim` is the creature's own
// two of them keep the count of their pictures where the others count their steps; what a creature leaves behind is new to the items' code in the next step
put("vy: wide('OVY', i), status: field('OXF', i), counter: field('OTIMERL', i),", "vy: wide('OVY', i), status: field('OXF', i), counter: ['alienEject', 'psychicWave', 'fly'].includes(ALIVE[field('OTYPE', i)]) ? 0 : ALIVE[field('OTYPE', i)] === 'psychicWaveP' ? Math.max(0, 5 - field('OTIMERL', i)) : field('OTIMERL', i),");
// a creature is seen if the light is on its middle: that is where magma's place is, the others' is their corner
put("o.type === 'ghost' ? 16 : 8; return s.lit", "o.type === 'ghost' ? 16 : o.type === 'magma' ? 0 : 8; return s.lit");
// magma: its slot is 8 left of and above its place; it and the men keep more in the fields of the others
put('  let steps = 0;\n  const here', `  const creature = i => { const o = creatureOf(i), time = o.counter, state = field('OXF', i); if (/^magma/.test(o.type)) o.hp &= 255; if (/^psychicWave/.test(o.type)) { o.status = 0; o.hp = 1; }   // 256ths of its place
    if (o.type === 'magma') { o.x += 8; o.y += 8; o.status = o.counter = 0; o.life = time; o.anim = state; } else if (o.type === 'magmaMan') { if (state === 99) { o.anim = time; delete o.counter; } else o.anim = field('OEXTRA', i) >> 4; } return o; };
  let steps = 0;\n  const here`);
put('  const creature = i => ({ type', '  const creatureOf = i => ({ type');
put(": must[i][k] & 255 : k === 'hp'", ": must[i].type === 'piranha' && must[i].status === 3 ? must[i].bite : ['yeti', 'hawkman', 'vampire'].includes(must[i].type) ? Math.max(0, must[i].counter) & 255 : must[i][k] & 255 : k === 'hp'");
put("['skull', 'shotgun', 'goldNugget',", "['skull', 'shotgun', 'spikeShoes', 'ropePile', 'bomb', 'explosion', 'goldNugget',");
// a hawkman who runs at him shows each picture for half as long, GB_FAST of game-beasts.fth
put("    a.wait = lists[a.list - 1].frames[a.at][1] / 2;\n", "    a.wait = lists[a.list - 1].frames[a.at][1] / 2; if (o.type === 'hawkman' && o.fast) { a.wait = Math.max(1, a.wait >> 1); result.scenes['a hawkman runs'] = (result.scenes['a hawkman runs'] ?? 0) + 1; }\n");
put("wait: lists[list - 1].frames[0][1] / 2 });", "wait: Math.max(1, lists[list - 1].frames[0][1] / 2 >> (o.type === 'hawkman' && o.fast ? 1 : 0)) });");
put('  result.pictured[a.list] =', "  if (o.type === 'manTrap') a.at = (o.anim >> 1) % lists[a.list - 1].frames.length;\n  result.pictured[a.list] =");
// WALK=1: from level 5 through the exit of each level to the next, a short stay in each, with always hearts enough; 12 levels go from 5 to 15 and to a new cave
put('STEPS = 420', 'STEPS = process.env.WALK ? 50 : 420');
put('const leave = done', 'const leave = !!process.env.WALK || done');
put('if (MANY && !h.dead', 'if ((MANY || process.env.WALK || process.env.SPEARS || process.env.IDOL || process.env.SETTLE) && !h.dead');
put('// The LOOK plane at the start', `const NAMES = ['mines', 'jungle', 'ice', 'temple', 'olmec'], own = f => fs.readFileSync(path.join(root, 'build/art', NAMES[areaNow], f));
const mineSprites = { ...sprites };
const mineRope = pages[PAGES.length];
let lavaCrest, iceQuarters, carving;
function useArea(level, flags) {
  const a = level > 15 ? 4 : level - 1 >> 2, golden = a === 3 && !!flags?.cityOfGold;
  if (a === areaNow && golden === !!city) return;
  areaNow = a; dots.clear(); lists = [...mineLists, ...BEAST_LISTS[NAMES[a]] ?? []];
  const file = f => a ? own(f) : art(f);
  const chunks = a ? JSON.parse(own('area-layout.json')).spriteBytes / 8192 : SPRITE_TILES.length;
  const windows = Array.from({ length: chunks }, (_, i) => \`schr\${i ? '-' + i : ''}.bin\`);
  // An area can add frame pages; restore the Mines' art on every switch.
  for (const name of Object.keys(sprites)) if (!(name in mineSprites)) delete sprites[name];
  Object.assign(sprites, mineSprites);
  if (a === 1 || a === 3) for (const n of a === 1 ? ['sBubble', 'sDrip', 'sBone', 'sFrogFlameTrail'] : ['sBone', 'sBurn', 'sFlameTrail']) sprites[n] = laterSprites[n];
  if (a === 2) Object.assign(sprites, Object.fromEntries(Object.entries(JSON.parse(own('sprites.json'))).filter(([n]) => n.startsWith('sRubbleDark') || n === 'sDrip' || require('../../compiler/particles').ICE_FX.includes(n))));   // the ice caves alone have these
  const localSprites = a && a < 4 ? JSON.parse(own('sprites.json')) : mineSprites;
  paintedSprite = name => localSprites[name] ?? sprites[name];
  city = golden ? file('city-xoc.bin') : null;
  hud = art(!a || golden ? 'hud.bin' : a === 3 ? 'hud-temple.bin' : 'hud-later.bin');
  names = JSON.parse(file('looks.json')); rest = restLooks(names, a); table = file(golden ? 'city-looks.bin' : 'looks.bin'); pal = file(golden ? 'city-pal.bin' : 'pal.bin'); chr = file('chr.bin');
  lavaCrest = a === 3 ? file('lava-crest.chr') : undefined;
  iceQuarters = a === 2 ? file('ice-quarters.bin') : undefined;
  const rope = JSON.parse(window('rope-double.json'));
  const areaRope = ropePicture(rope.dy, rope.tile, rope.attr, rope.dx, rope.mask);
  spriteTiles = Buffer.concat(windows.map(window));
  pages = [...(a === 4 ? PAGES : frameSuffixes(localSprites)).map(p => ({ frames: window(\`frames\${p}.bin\`), ...windowTables(window, p) })), a ? areaRope : mineRope];
  if (a === 4) { // his art has other numbers, and the damsel comes with her tiles: compiler/olmec-pages.js, which player/test/olmec-pages.js checks
    const at = dir => f => fs.readFileSync(path.join(dir, /^(schr|frame|rope-double)/.test(f) ? 'window' : '', f)), mine = at(path.join(dir, 'art')), made = require('../../compiler/olmec-pages').install({ file: mine, sprites }, { file: at(path.join(root, 'build/art/olmec')), sprites: JSON.parse(own('sprites.json')) }, PAGES.map((p, page) => ({ frames: mine(\`frames\${p}.bin\`), page })), spriteTiles, JSON.parse(own('window/sprite-window-layout.json')));
    pages = [...made.pages.map(p => ({ frames: p.frames, ...p.windows })), { frames: window(\`frames-\${PAGES.length}.bin\`), ...windowTables(window, \`-\${PAGES.length}\`) }, areaRope];   // the last but one: THIRD_FRAMES of the game, the sceptre and the fire frog
    spriteTiles = made.chr;
    ropePageId = pages.length - 1;
    colourArt = colourPictures(window, pages, made.pages, mineColours.metadata);
  } else {
    ropePageId = pages.length - 1;
    colourArt = colourPictures(window, pages);
  }
  carving = null;
  if (city) {
    const { pieces } = JSON.parse(file('city-fixups.json')), windowInfo = JSON.parse(window('sprite-window-layout.json'));
    const { chrHigh, windowBankBase1K } = JSON.parse(file('area-layout.json'));
    const frames = Buffer.alloc(1 + pieces.length * 7);
    frames[0] = pieces.length;
    pieces.forEach(({ palette }, i) => {
      const at = 1 + pieces.length * 2 + i * 5;
      frames.writeUInt16LE(at, 1 + i * 2);
      frames.set([1, 0, i * 2, palette, 0], at);
    });
    carving = { pieces, page: pages.length, bank: chrHigh * 256 + windowBankBase1K + windowInfo.bankCount };
    pages.push({ frames, banks: Buffer.alloc(pieces.length), pixels: file('city-fixups.chr') });
  }
  ALTAR = [names.sSacAltarLeft, names.sSacAltarRight];
  behind = process.env.E30_CONTROL ? Buffer.alloc(256) : art('behind-' + a + '.bin'); backdrop = cavePattern(names);
}
// the edges above walls, by objects/oSolid.gml: all that is named bgCaveTop in the area's generator
const { EYE_PALETTE, EYE_INKS } = require('../../compiler/art-xoc');
const cityEyeInks = [undefined, undefined, ...EYE_INKS];
function carvingPicture(p, nes, g) {
  if (!carving) return p;
  const origin = g.tiles.find(t => t.bg === 'bgLadyXoc');
  const found = [], seen = new Set(), lines = new Uint8Array(256);
  let ordinaryEyeRow = false;
  for (let i = 0; i < nes.oam.length; i += 4) {
    const [top, tile, attr, left] = nes.oam.subarray(i, i + 4);
    if (top >= 239) continue;
    const slot = (tile & 1) * 4 + (tile >> 6);
    if (nes.spriteBank(slot) === carving.bank) {
      const frame = (tile & 62) >> 1, piece = carving.pieces[frame];
      assert(piece && !seen.has(frame) && origin && !p.lit, 'unexpected Lady Xoc fix-up');
      assert.equal(p.look[(origin.y / 16 + (piece.cell / 5 | 0)) * COLS + origin.x / 16 + piece.cell % 5],
        city[0] + piece.cell, 'Lady Xoc fix-up over a changed block');
      const x = origin.x + piece.x, y = origin.y + piece.y;
      assert.deepEqual([top, left, attr], [y - p.y + 23, x - p.x, piece.palette], 'Lady Xoc OAM');
      for (let row = top + 1; row <= top + 16; row++) assert(lines[row] < 8, 'Lady Xoc fix-up covers a full line');
      seen.add(frame);
      const spriteInks = piece.palette === EYE_PALETTE ? cityEyeInks : undefined;
      if (spriteInks) {
        assert(!ordinaryEyeRow, 'Lady Xoc would recolour an ordinary sprite');
        assert.deepEqual([...nes.palette.subarray(16 + EYE_PALETTE * 4 + 2, 16 + EYE_PALETTE * 4 + 4)], EYE_INKS, 'Lady Xoc eye inks');
      }
      found.push({ page: carving.page, frame, x, y, flip: false, oamPieces: 1, spriteInks });
    } else {
      assert.equal(found.length, 0, 'ordinary sprite after Lady Xoc');
      ordinaryEyeRow ||= (attr & 3) === EYE_PALETTE;
    }
    for (let row = top + 1; row <= top + 16; row++) lines[row]++;
  }
  result.carving = Math.max(result.carving ?? 0, found.length);
  return found.length ? { ...p, sprites: [...p.sprites, ...found] } : p;
}
const edgeLooks = () => Object.keys(names).filter(n => [/^bgCaveTop_/, /^bgCaveTop[24]_/, /^bgCaveTop3_/, /^bgCaveTop[24]_/, /^bgCaveTop4_/][areaNow].test(n)).map(n => names[n]);
const goldLooks = () => ['sBrickGold', 'sLushGold', 'sDarkGold', 'sTempleGold'].flatMap(n => [names[n], names[n + 'Big']]).filter(Boolean);
// The LOOK plane at the start`);
// A separate background bank is visible for four pictures, even on a late game step.
// LEVEL-PUBLISH puts FRAMES back during the last picture of the fade: the first one of a level keeps the crest that its NMI chose.
put('const picture = drawPicture(shown);', "const picture = drawPicture(carvingPicture(lavaCrest && (steps === 0 && s.byte('FRAMES') === 1 ? nes.ram[sym.LAVA_RESTORE] : s.byte('FRAMES') & 4) ? { ...shown, groundChr: lavaCrest } : shown, nes, g));");
// Lady Xoc and thin ice can have one attribute per 8x8 quadrant.
put('    const e = table[1024 + l], t = (e & 63) * 4096 + table[q * 256 + l] * 16 + (wy & 7);',
    '    const part = city ? (l - city[0]) * 4 + q : -1, carved = part >= 0 && part < 120;\n    const icePal = iceQuarters?.[q * 256 + l] ?? 255, attr = table[1024 + l];\n    const e = carved ? city[121 + part] : icePal < 4 ? (icePal << 6) | (attr & 63) : attr, tile = carved ? city[1 + part] : table[q * 256 + l];\n    const t = (e & 63) * 4096 + tile * 16 + (wy & 7);');

put('edge = [names.bgCaveTop_0_0, names.bgCaveTop_1_0];', 'edge = edgeLooks();');
// a trap that leaves its cell breaks nothing: what hangs there stays (oSmashTrap.gml deletes no tile, oExplosion.gml 114-122 does)
put('if (altar || !(kindFlags[before[i]] & flags.solid)) continue;', 'if (altar || !(kindFlags[before[i]] & flags.solid) || before[i] === KIND.smashTrap && trapsOut(w).some(t => Math.abs(t.x - i % COLS * 16) < 16 && Math.abs(t.y - (i / COLS | 0) * 16) < 16)) continue;');
put('look[i] === names.sBrickGold || look[i] === names.sBrickGoldBig', 'goldLooks().includes(look[i])');
put("function follow(s, seed, level, g, progress) {\n", "function follow(s, seed, level, g, progress) {\n  ROWS = g.rows ?? 34; useArea(level, g.flags); result.each[level] = (result.each[level] ?? 0) + 1;\n");
put('assert.equal(compareLevel(g, m), undefined, what);', "assert.equal((level > 4 ? require('./gen-areas').compare : compareLevel)(g, m), undefined, what);");
// levels 9-12: thin ice melts under him, platforms fall, and he falls out below the last row. Things in the ROM still have a floor there, and know
// neither that a platform is 9 pixels high, before and while it falls, nor how thin the ice is: only his own reference knows, and what crushes him
let heroMap = null, heroLow; const heroRules = require('../../build/levels/game/src/reference/hero'), heroStep = heroRules.step;
let platforms = null; const lying = (m, k = 'falls') => m.blocks.filter(b => b[k] && !b.dead), exact = (m, on) => { m.open = on; m.low = on ? heroLow : undefined; for (const b of lying(m)) { b.h = on ? 9 : 16; b.movable = !on; } };   // movable: nobody pushes it, but a bomb and the mattock break it
heroRules.step = (h, m, ...rest) => {
  if (m !== heroMap) { try { return heroStep(h, m, ...rest); } finally { m.open = false; } }
  exact(m, true); try { platforms.before(); return heroStep(h, m, ...rest); } finally { platforms.after(); exact(m, false); }
};
require('../../build/levels/game/src/reference/creatures').after = w => { if (w.map === heroMap) { exact(w.map, true); platforms.last(w); } };
globalThis.heroOn = (m, low, p) => { heroMap = m; heroLow = low; platforms = p; }; globalThis.heroOff = m => exact(m, false); globalThis.fallingNow = w => lying(w.map); globalThis.freed = []; globalThis.pushedIce = globalThis.landedNow = false; globalThis.looseIce = w => lying(w.map, 'ice');
globalThis.trapsOut = w => w.map.blocks.filter(b => /^smashTrap|^ceil|^stone/.test(b.type) && !b.dead); globalThis.inOrder = w => [...looseIce(w), ...fallingNow(w), ...trapsOut(w)];
// nobody is put inside a crushing trap: places come from the cells, and a trap is a thing. One that runs into him is another matter, and so is the way to the exit (waits: 90)
put('    const { x, y, pad } = put; put = null; result.places++;', "    if (!(put.waits > 90) && play.w.objects.some(o => o.type === 'smashTrap' && !o.dead && o.x < put.x + 8 && put.x - 8 < o.x + 16 && o.y < put.y + 8 && put.y - 8 < o.y + 16)) { put = scene = null; globalThis.trapSpots = (globalThis.trapSpots ?? 0) + 1; return; }\n    const { x, y, pad } = put; put = null; result.places++;");
// put somewhere else he has to look at the map again, as after a teleporter (HERO-DIRTY); and he is put into lakes too
put("s.set('H_X', x); s.set('H_Y', y);\n  };", "s.set('H_X', x); s.set('H_Y', y); for (const n of ['H_DIRTY', 'H_NEAR_DIRTY', 'H_COL_DIRTY']) s.poke(n, 1); s.poke('H_WIN_SAFE', 0);\n  };");
put('  const items = play.items().filter(o => !o.buried && !o.held), mobs = play.mobs();', `// GUN=1: the rock or skull in his hand turns into a pistol, which has the same box; then he is put in line with a creature and shoots
  if (process.env.GUN && !s.inside) {
    const o = w.held, rocks = play.items().filter(o => ['rock', 'skull'].includes(o.type) && !o.buried && !o.held);
    if (o && ['rock', 'skull'].includes(o.type)) { const n = play.slot(o); o.type = 'pistol'; s.poke('OTYPE', THING.pistol, n); }
    if (o?.type === 'pistol') { const all = play.mobs().filter(m => THING[m.type] >= 85 && THING[m.type] < 0xE0 && !m.dead);
      for (let i = 0; i < 60 && all.length; i++) { const m = all[rnd(all.length)], d = rnd(2) ? 1 : -1, x = m.x + 8 - d * (24 + rnd(60)), y = m.y + 8;
        if (free(x, y) && free(x + 12 * d, y)) return { kind: 'scene', name: 'shot', x, y, pad: d > 0 ? 1 : 2, dash: [[d > 0 ? 1 : 2, 2], [B, 2], [0, 44], [B, 2], [0, 44]] }; } }
    else if (!o && rocks.length) { const p = near(rocks[rnd(rocks.length)]); if (p) return { kind: 'scene', name: 'arming', ...p, pad: B | DOWN, dash: [[0, 6]] }; }
  }
  // SETTLE=2: he lays bombs down beside a trunk or a grave, and waits
  if (process.env.SETTLE === '2' && !w.held) { const k = w.kind, spots = []; k.forEach((v, i) => { if ((v === KIND.tree || v === KIND.grave) && (!globalThis.bySpikes || bySpikes(w, i))) for (const d of [-1, 1]) { const x = (i % COLS + d) * 16 + 8, y = (i / COLS | 0) * 16 + 8; if (kindFlags[k[i + d + COLS]] & flags.solid && free(x, y)) spots.push([x, y]); } });
    if (spots.length) { const [x, y] = spots[rnd(spots.length)]; play.arms = true; return { kind: 'scene', name: 'bomb at a trunk', x, y, pad: 0, dash: [[0, 14], [B | DOWN, 2], [0, 14], [B | DOWN, 2], [0, 80]] }; } }
  // IDOL=1: he takes the idol that lies on blocks that fall, and stays or runs. IDOL=ceiling: the one of the temple's room with the ceiling and the doors; he stays under it, stands in a doorway or runs
  // The Jungle idol starts at floor height minus four (scrRoomGen2.gml).
  // Put the hero within reach at a clear position, as his feet extend eight pixels down.
  if (process.env.IDOL && !w.held && !w.falling) {
    const o = play.items().find(o => o.type === 'goldIdol' && !o.held || o.type === 'crystalSkull');
    if (o && process.env.IDOL === 'ceiling') { if (s.word('H_HP') === (w.hero.hp & 0xFFFF)) { w.hero.hp = 99; s.set('H_HP', 99); } else globalThis.heals = true;   /* the ROM has taken this step already, the reference has not */ const beside = () => { const p = free(o.x + 20, o.y - 4) ? { x: o.x + 20, y: o.y - 4 } : near(o); return p && { kind: 'scene', name: 'beside the idol', ...p, pad: 0, dash: [[0, 2]] }; }; if (rnd(2)) return { kind: 'scene', name: 'idol under the ceiling', x: o.x, y: o.y - 4, pad: B | DOWN, dash: [[0, 340]] }; const d = rnd(2) ? 1 : -1, n = play.slot(o); if (n === undefined) return beside(); const x = o.x + d * 56 - (d > 0 ? 8 : 0); if (!free(x, o.y - 4) || !w.map.point(x, o.y + (o.bottom ?? 8))) return beside(); return { kind: 'scene', name: 'idol in a doorway', first() { const n = play.slot(o); if (n === undefined) return; /* its slot now: he may have waited for this since the scene was chosen */ o.x = x; s.poke('OXL', x & 255, n); s.poke('OXH', x >> 8, n); s.poke('OSTATUS', s.byte('OSTATUS', n) & 234 | 2, n);   /* moved, as item-rules.fth marks it: bits 1 and 4 would keep it asleep */ }, x, y: o.y - 4, pad: B | DOWN, dash: [[0, 4 + rnd(40)], [d > 0 ? 2 : 1, 30], [0, 20]] }; }
    const p = o && near(o);
    if (p) return { kind: 'scene', name: 'idol on blocks', ...p, pad: B | DOWN, dash: [[0, rnd(2) ? 60 : 4], [1 + rnd(2), 30], [0, 20]] };
  }
  // BEAST=type: levels that have one; he is put beside it with a whip
  if (process.env.BEAST) {
    if (w.hero.fallTimer > 15) return null;   // the console has taken the hearts of this fall already
    globalThis.heals = true;
    // LIFT=bone: a rock or skull turns into a fish bone beside one that is awake; he throws it
    if (process.env.LIFT === 'bone' && !w.held) {
      const o = play.items().find(o => ['rock', 'skull'].includes(o.type) && !o.held && play.slot(o) !== undefined && !(s.byte('OFL', play.slot(o)) & 4)), m = play.mobs().find(m => m.type === process.env.BEAST && m.active && !m.dead), n = o && play.slot(o);
      if (o && m) for (const d of [28, -28, 36, -36]) { const x = m.x + 8 + d, y = m.y + 12; if (!free(x, y - 4)) continue;
        const go = () => { for (const [k, v] of Object.entries({ OTYPE: 0xFC, OXL: x & 255, OXH: x >> 8, OYL: y & 255, OYH: y >> 8, OVXL: 0, OVXH: 0, OVYL: 0, OVYH: 0, OSTATUS: 0 })) s.poke(k, v, n); Object.assign(o, { type: 'fishBone', x, y, vx: 0, vy: 0, half: 4, top: 4, bottom: 4, static: false, safe: false }); saw('a bone'); };
        globalThis.beforeStep = go; return { kind: 'scene', name: 'throws a bone', x, y: y - 4, pad: 0, dash: [[0, 2], [B | DOWN, 2], [0, 4], [d > 0 ? 2 : 1, 4], [B, 2], [0, 40]] }; }
    }
    const left = !w.held && play.items().find(o => ['fireFrogBomb', 'looseRope', 'fishBone'].includes(o.type) && !o.buried && (o.fuse ?? 99) > 30 && free(o.x, o.y));
    if (left) return { kind: 'scene', name: 'takes ' + left.type, x: left.x, y: left.y, pad: B | DOWN, dash: [[0, 4], [rnd(3) ? 1 : 2, 6], [B | [0, 8, DOWN][rnd(3)], 2], [0, 40]] };
    const all = play.mobs().filter(m => m.type === process.env.BEAST && !m.dead && !m.held);
    // LIFT=dry: a fish lies on the dry beside him; LIFT=life: the mega mouth has lost some of its life
    if (['dry', 'life'].includes(process.env.LIFT)) {
      const m = all.find(m => m.active && !fed.has(m) && play.slot(m) !== undefined), n = m && play.slot(m);
      if (m && process.env.LIFT === 'life') { fed.add(m); const life = [21, 11, 1][rnd(3)]; globalThis.beforeStep = () => { m.hp = life; s.poke('OHP', life, n); saw('weaker'); }; return { kind: 'scene', name: 'it is weaker', x: w.hero.x, y: w.hero.y, pad: 0, dash: [[0, 2]] }; }
      if (m && process.env.LIFT === 'dry') for (let i = 0; i < 200; i++) { const x = m.x + rnd(160) - 80 & ~7, y = m.y - rnd(120) & ~15; if (!free(x + 4, y + 8) || !free(x + 4, y + 24) || w.kind[(y + 4 >> 4) * COLS + (x + 4 >> 4)] === KIND.water || w.kind[(y + 4 >> 4) * COLS + (x + 4 >> 4)] === KIND.waterTop) continue;
        fed.add(m); globalThis.heals = true; const go = () => { m.x = x; m.y = y; for (const [k, v] of [['OXL', x & 255], ['OXH', x >> 8], ['OYL', y & 255], ['OYH', y >> 8]]) s.poke(k, v, n); saw('on the dry'); }; globalThis.beforeStep = go;
        return { kind: 'scene', name: 'looks at it', x: x + 4, y: y + 8, pad: 0, dash: [[0, 60]] }; }
    }
    const lies = !['dry', 'life', 'bone'].includes(process.env.LIFT) && process.env.LIFT && !w.held && all.find(m => m.active && (m.status < 3 || m.status === 98) && !m.vy && free(m.x + 8, m.y + 8));   // LIFT=1: one is stunned, and he lifts and throws it; LIFT=wall: it is put into the floor
    if (lies) {
      const n = play.slot(lies); globalThis.beforeStep = () => { lies.status = 98; lies.counter = 60; lies.vx = lies.vy = 0; for (const [k, v] of [['OXF', 98], ['OTIMERL', 60], ['OVXL', 0], ['OVXH', 0], ['OVYL', 0], ['OVYH', 0]]) s.poke(k, v, n); if (process.env.LIFT === 'wall') { lies.y += 8; s.poke('OYL', lies.y & 255, n); s.poke('OYH', lies.y >> 8, n); } saw('lifts ' + lies.type); };
      return { kind: 'scene', name: 'he lifts', x: lies.x + 8, y: lies.y + 8, pad: 0, dash: [[0, 3], [DOWN, 2], [B | DOWN, 2], [0, 4], [rnd(3) ? 1 : 2, 6], [B | [0, 8, DOWN][rnd(3)], 2], [0, 40]] };
    }
    // BEAST=manTrap FEED=caveman, damsel or shopkeeper: one is put beside a man trap; FEED=he: he goes there himself
    const eater = process.env.FEED && all.find(m => m.active && m.status < 2 && Math.abs(m.x - w.hero.x) < 100), meal = play.mobs().find(o => o.type === process.env.FEED && !o.dead && !o.held && o.hp > 0);
    if (eater && meal && !fed.has(meal)) {
      const side = rnd(2) ? 1 : -1, mid = meal.type === 'damsel' ? 8 : 0, X = eater.x + 11 * side + mid, Y = eater.y + mid, n = play.slot(meal); fed.add(meal);
      if (n !== undefined && !w.map.hit(X - mid + 1, Y - mid, 14, 15)) globalThis.beforeStep = () => { meal.x = X; meal.y = Y; s.poke('OXL', X & 255, n); s.poke('OXH', X >> 8, n); s.poke('OYL', Y & 255, n); s.poke('OYH', Y >> 8, n); s.poke('MDIRTY', 1); saw('served'); };   // not while the ROM is in the middle of a step
    }
    if (meal && all.length && rnd(4)) { const m = all[rnd(all.length)]; for (let i = 0; i < 30; i++) { const x = m.x + 8 + (rnd(2) ? 1 : -1) * (30 + rnd(50)), y = m.y + 8 - 16 * rnd(3); if (free(x, y)) { globalThis.heals = true; return { kind: 'scene', name: 'he waits', x, y, pad: 0, dash: [[0, fed.has(meal) ? 120 : 20]] }; } } }
    if (process.env.FEED === 'he' && all.length && !w.hero.dead) { const m = all.find(m => m.active && m.status < 2) ?? all[rnd(all.length)]; for (const d of [1, -1]) if (free(m.x + 8 - 14 * d, m.y + 8)) return { kind: 'scene', name: 'he goes in', x: m.x + 8 - 14 * d, y: m.y + 8, pad: d > 0 ? 1 : 2, dash: [[d > 0 ? 1 : 2, 30], [0, 60]] }; }
    // ARROW=1: a rock or skull turns into an arrow that hangs in a wall, where a monkey reaches it
    const rock = process.env.ARROW && play.items().find(o => ['rock', 'skull'].includes(o.type) && !o.buried && !o.held && play.slot(o) !== undefined), thief = all.find(m => m.active && !m.throwWait && [0, 1, 7].includes(m.status));
    if (rock && thief) {
      const n = play.slot(rock), x = thief.x + 8, y = thief.y + 8, set = { OTYPE: THING.arrow ?? 0xEE, OXL: x & 255, OXH: x >> 8, OYL: y & 255, OYH: y >> 8, OVXL: 0, OVXH: 0, OVYL: 0, OVYH: 0, OFRAME: 1, OEXTRA: 0, OTIMERL: 0, OTIMERH: 0, OSTATUS: 9, OWIDTH: 8, OHEIGHT: 8 };
      for (const [k, v] of Object.entries(set)) if (s.sym[k] !== undefined) s.poke(k, v, n);
      Object.assign(rock, { type: 'arrow', x, y, vx: 0, vy: 0, stuck: true, static: true, half: 4, top: 4, bottom: 4, heavy: false }); saw('arrow hung up');
      watched.push(rock);
    }
    for (let i = 0; i < 60 && all.length; i++) { const m = all[rnd(all.length)], d = rnd(2) ? 1 : -1, x = m.x + 8 - d * (14 + rnd(12)), y = m.y + 8;
      if (free(x, y)) globalThis.heals = true; else continue;
      return { kind: 'scene', name: 'beast', x, y, pad: d > 0 ? 1 : 2, dash: m.type === 'monkey' && rnd(3) ? [[0, 200]] : [[B, 2], [0, 14], [B, 2], [0, 10 + rnd(30)], [B | DOWN, 3], [0, 40], [B, 2], [0, 60]] }; }
  }
  // over the abyss, see over()
  if (w.map.collisionRows > w.rows && (process.env.FALL || rnd(3))) for (let i = 0; i < 400; i++) { const c = 1 + rnd(COLS - 2), r = 28 + rnd(9), at = (c, r) => w.map.flags(c, r) & flags.solid; if (!at(c, r) && !at(c, r - 1) && at(c, r + 1)) return { kind: 'scene', name: 'low', x: c * 16 + 8, y: r * 16 + 8, pad: 0, dash: [[0, 40]] }; }
  const WET = KIND.water;
  if (w.kind.includes(WET) && rnd(2)) for (let i = 0; i < 400; i++) { const x = 24 + rnd(COLS * 16 - 48), y = (1 + rnd(ROWS - 3)) * 16 + 8; if (w.kind[(y >> 4) * COLS + (x >> 4)] === WET && free(x, y)) return { kind: 'scene', name: 'lake', x, y, pad: rnd(3), dash: [] }; }
  if (w.hasLava && w.level < 16 && (process.env.LAVA || rnd(3) === 0)) for (let i = 0; i < 400; i++) { const c = 1 + rnd(COLS - 2), r = 3 + rnd(ROWS - 6); if (free(c * 16 + 8, r * 16 + 8) && w.map.flags(c, r + 1) & flags.solid && [-4, -3, -2, 2, 3, 4].some(d => [0, 1, 2].some(e => w.kind[(r + e) * COLS + c + d] === KIND.lavaTop))) return { kind: 'scene', name: 'by the lava', x: c * 16 + 8, y: r * 16 + 8, pad: 0, dash: [] }; }
  const items = play.items().filter(o => !o.buried && !o.held), mobs = play.mobs();`);
put('raster: s.restRaster, ...at,', 'raster: s.restRaster, kingLair: s.w.flags.yetiLair, kingPhase: s.w.hero.time & 1, ...at,');
put('if (changed || p.hudHeart !== last.hudHeart', 'if (changed || p.kingLair && p.kingPhase !== last.kingPhase || p.hudHeart !== last.hudHeart');
put('function drawSprites(p, out, colours) {', `function drawSprites(p, out, colours) {
  if (p.kingLair && !p.full && p.sprites.some(s => s.species === 'yetiKing')) {
    return require('./king-priority').draw(p, out, colours, pieces, dotsOf);
  }`);
put('  const look = shownLook(g), blocks', `  const look = shownLook(g);
  if (level > 8 && level < 13) {
    const I = require('../../reference/area-ice'), { KIND: K } = require('../../compiler/kinds'), thin = [], step = w.step; const low = new Uint8Array(w.kind.length), stood = { hero: w.hero, cols: w.cols, kind: w.kind, thin: [], falls: [], setKind(c, r) { loose.push(r * w.cols + c); }, spawn: () => ({}), map: { blocks: [] } }; let loose = [];
    // a blast breaks what lies loose, oExplosion 4_126; world.js knows only push blocks. Asking for the hero, hit.has(0), is the end of its turn
    const blow = (o, f) => { const [dx, dy, bw, bh] = [[-13, -12, 25, 24], [-19, -19, 38, 38], [-24, -22, 48, 44]][f / 3], x = o.x + dx, y = o.y + dy; for (const b of inOrder(w)) if (b.x < x + bw && x < b.x + 16 && b.y < y + bh && y < b.y + 16) b.dead = true; };
    const blasts = late => { for (const o of w.objects) if (o.type === 'explosion' && !o.watched) { o.watched = true; if (late && o.frame === 1) blow(o, 0); o.hit.has = function (id) { if (id === 0) blow(o, o.frame); return Set.prototype.has.call(this, id); }; } };
    // the console's queue of changed cells takes 8 in a step; iceRoom says how many were left when the loosened ice had its turn
    w.queueFull = () => iceRoom-- <= 0;
    let turned = -1; iceTurn = v => {
      if (v !== w || turned === w.time) return;
      turned = w.melted = w.time;                                                     // the king's own step melts nothing: last() does
      for (const b of w.rayBreaks || []) if (b.c !== undefined) w.breakCell(b.c, b.r); else if (b.movable) { if (b.type) w.remove(b); else b.dead = true; } w.rayBreaks = [];
      w.loosened = (w.loosened || []).filter(({ c, r }) => {
        if (w.kind[r * w.cols + c] !== K.ice || w.map.blocks.length >= 32 || w.objects.some(o => o.type === 'boulder' && !o.dead)) return false;
        if (w.queueFull()) return true;
        w.setKind(c, r, K.empty); w.map.blocks.push({ x: c * 16, y: r * 16, was: c * 16, w: 16, h: 16, vy: 0, movable: true, ice: true }); result.yelledFree = (result.yelledFree ?? 0) + 1; return false;
      });
      I.strikes(w);
    };
    w.lowCells = low; heroOn(w.map, low, {
      before() { blasts(); for (const o of fallingNow(w)) { I.sink(o, w); result.fallen++; } for (const o of looseIce(w)) { I.iceBlock(o, w); o.was = o.x; } },
      after() { I.wear(stood); },
      last() {
        iceTurn(w); w.melted = -1; blasts(true); landedNow = false;
        pushedIce = looseIce(w).some(o => o.x !== o.was);
        for (const i of freed.splice(0)) { w.setKind(i % w.cols, i / w.cols | 0, K.empty); w.map.blocks.push({ x: i % w.cols * 16, y: (i / w.cols | 0) * 16, w: 16, h: 16, vy: 0, movable: true, ice: true }); result.freed++; }
        if (w.yell) { w.yell = false; for (const t of w.thin) { const x = t.i % w.cols * 16, y = (t.i / w.cols | 0) * 16; if (x + 16 > w.viewX - 96 && x < w.viewX + 416 && y + 9 > w.viewY - 96 && y < w.viewY + 336) t.left -= 2; } }
        I.melt(w);
        for (const i of loose) if (w.kind[i] === K.darkFall) { w.setKind(i % w.cols, i / w.cols | 0, K.empty); low[i] = 0; w.map.blocks.push({ x: i % w.cols * 16, y: (i / w.cols | 0) * 16, w: 16, h: 9, vy: 0, falls: true }); result.loosened++; }
        loose = []; for (const o of fallingNow(w)) { I.broken(o, w); if (o.dead) { o.landed = landedNow = true; result.landed++; } }
      },
    });
    let r32 = seed ^ 0x5EED; const own = n => (r32 = (Math.imul(r32, 1664525) + 1013904223) >>> 0, (r32 >>> 8) % n); freed.length = 0;
    // Not the ice under Kali's altar: here it goes after ALTAR-CHANGE, so that the altar would fall a step late; a real yell comes before it, ICE-LOOSE
    // what the yeti king's yell does: at the end of a step of the console HL_ICEBLOCK of hero-later.fth lets a block of ice near the hero loose
    freeIce = ram => {
      if (process.env.LOOSE === '0' || w.paused || w.exited || own(12) || looseIce(w).length > 7) return;
      const near = []; for (let i = 0; i < w.kind.length; i++) if (ram[i] === K.ice && w.kind[i] === K.ice && w.kind[i - w.cols] !== K.sacAltarLeft && w.kind[i - w.cols] !== K.sacAltarRight && Math.abs(i % w.cols * 16 + 8 - w.hero.x) < 80 && Math.abs((i / w.cols | 0) * 16 + 8 - w.hero.y) < 64) near.push(i);
      if (near.length) { freed.push(near[own(near.length)]); return freed[0]; }
    };
    w.kind.forEach((k, i) => { if (k === K.thinIce || k === K.darkFall) low[i] = 9; if (k === K.thinIce) thin.push({ i, left: 60 }); }); w.thin = thin;
    w.step = (...a) => {
      const left = w.thin.map(t => t.left); I.wear({ hero: w.hero, map: w.map, cols: w.cols, kind: {}, thin: w.thin, falls: [] }); const had = inOrder(w), r = step.apply(w, a); if (w.paused) { w.thin.forEach((t, j) => { t.left = left[j]; }); return r; }
      for (const spring of w.springs) if (w.kind[spring.i] === K.springTrap) {
        const phase = 10 - spring.counter;
        look[spring.i] = phase >= 1 && phase <= 8 ? names['sSpringFrame' + phase] : names.sSpringTrap;
      }
      w.melted = -1; for (const t of w.thin) if (w.kind[t.i] === K.thinIce && t.left > 0 && t.left < 60) look[t.i] = names.sThinIce1 + 5 - Math.floor((t.left - 1) / 10);
      heroOff(w.map); for (const o of had) if (o.dead && !o.landed && o.y < 576) result[o.ice ? 'iceBlown' : 'platformsBlown']++; return r;
    };
  }
  const blocks`);
put("      for (const t of blocks) if (t.sprite) yield one('sBlock', 0, t.x, t.y);\n", "      const movingIce = function* () { for (const t of blocks) if (t.sprite) yield one('sBlock', 0, t.x, t.y); for (const o of looseIce(w)) yield one('sBlock', 0, o.x, o.y); for (const o of fallingNow(w)) yield one('sGiantTikiHead', 0, o.x, o.y); };\n      let afterCreatures = areaNow === 2 && !(h.time & 1) && seen.some(o => o.type === 'yetiKing');\n      if (areaNow !== 2 && areaNow !== 3) for (const t of blocks) if (t.sprite) yield one('sBlock', 0, t.x, t.y);\n      if (areaNow === 2 && !afterCreatures) yield* movingIce();\n      if (areaNow === 3) { const shapes = [...blocks.filter(t => t.sprite).map(t => one('sBlock', 0, t.x, t.y)), ...(function* () { for (const o of trapsOut(w)) if (o.type === 'ceilingTrap') yield one('sBoulderRotateR', (o.y & 15) < 3 ? 3 : 0, o.x, o.y); else if (/^stone/.test(o.type)) { if (!(w.map.flags(o.x + 8 >> 4, o.y + 8 >> 4) & flags.solid)) yield one('sBoulderRotateR', o.type === 'stoneDoor' ? 2 : 1, o.x, o.y); } else yield one(o.type === 'smashTrap' ? 'sGiantTikiHead' : 'sGTHHole', 0, o.x, o.y); })()]; yield* h.time & 1 ? shapes.reverse() : shapes; }\n");   // these pictures are sIceBlock and sDarkFall there, and sSmashTrap and sSmashTrapLit in the temple
put("parts = play.blocks.length + (rock ? 4 : 0);", "parts = play.blocks.length + (rock ? 4 : 0) + (areaNow === 2 || areaNow === 3 ? inOrder(play.w).length : 0); if (areaNow === 2 && !play.w.paused && !play.w.exited) { if (landedNow && !s.byte('OLDNOISE')) bad('OLDNOISE', 0, 'the sound of a platform that breaks'); if (!!s.byte('PUSHED') !== pushedIce) bad('PUSHED', s.byte('PUSHED'), pushedIce); result.icePushed += pushedIce; if (s.byte('LOOSE') !== parts - fallingNow(play.w).length) bad('LOOSE', s.byte('LOOSE'), parts - fallingNow(play.w).length); };");
put("    play.blocks.forEach(({ b }, i) => {", "    [...play.blocks, ...areaNow === 2 || areaNow === 3 ? inOrder(play.w).map(b => ({ b })) : []].forEach(({ b }, i) => {");
put("    'MAKE-LEVEL'() {", "    'NEW-MAP'() {");
put("    REMEMBER() { s.inside = true; s.before?.(); },", "    REMEMBER() { s.inside = true; s.before?.(); },\n    'ICE-LOOSE'() { iceRoom = 8 - nes.ram[sym.QCOUNT]; },\n    ICE_LAST() { const i = areaNow === 2 && !s.byte('PAUSED') && nes.ram[sym.QCOUNT] < 8 && s.step ? freeIce(nes.prgRam) : undefined; nes.prgRam[FREE - 0x6000] = +(i !== undefined); if (i === undefined) return; s.poke('H_C', i % COLS); s.poke('H_R', i / COLS | 0); },");
// ICE_LAST maps the ice hero bank. Its HL_LAST doorway first runs the test's helper there.
put("  let r = 5;\n", `  if (!LOAD) {
    const bank = 125, release = 0xDFFD, last = at(0xDFFA, bank), helper = 0xDFC0, to = at(helper, bank);
    const original = rom.subarray(last, last + 3);
    const ask = [0xAD, FREE & 255, FREE >> 8, 0xF0, 3, 0x20, release & 255, release >> 8, ...original];
    assert(original[0] === 0x4C && rom[at(release, bank)] === 0x4C, 'ice hero doorways');
    assert(rom.subarray(to, to + ask.length).every(v => !v), 'room for the ice test in bank 125');
    rom.set(ask, to);
    rom.set([0x4C, helper & 255, helper >> 8], last);
  }
  let r = 5;
`);
put("function machine() {\n", "const FREE = 0x7E48; let freeIce = () => undefined, iceRoom = 8;\nfunction machine() {\n");
// bombs go off beside a falling platform; he is put on platforms, now and then with a bomb in his hand
put("  play.place = () => { // before a step of the ROM\n", `  play.place = () => { // before a step of the ROM
    if (areaNow === 2 && !play.w.paused && !play.w.exited) {
      const p = fallingNow(play.w)[0], o = p && play.items().find(o => o.type === 'bomb' && o.fuse > 3 && !o.held && !o.sticky && Math.abs(o.x - p.x) < 100 && Math.abs(o.y - p.y) < 90), x = p?.x + (p?.x & 16 ? 24 : -8), y = p?.y + 8;
      if (o && !play.w.map.hit(x - 5, y - 5, 10, 10)) { const i = play.slot(o); Object.assign(o, { x, y, vx: 0, vy: 0, fuse: 2 }); [['OX', x], ['OY', y], ['OVX', 0], ['OVY', 0], ['OTIMER', 2]].forEach(([f, v]) => { s.poke(f + 'L', v & 255, i); s.poke(f + 'H', v >> 8, i); }); }
    }
`);
put("    if (paste && !look && i % 80 === 20", `    if (areaNow === 2 && i % 80 === 30 && !look && !web && !put && !dash.length && !play.w.paused) {
      const { w } = play, spots = []; w.kind.forEach((k, n) => { if (k === KIND.darkFall && !w.map.hit((n % COLS) * 16 + 3, (n / COLS | 0) * 16 - 16, 10, 16)) spots.push(n); });
      if (spots.length) { const n = spots[rnd(spots.length)]; put = { kind: 'platform', x: n % COLS * 16 + 4 + rnd(9), y: (n / COLS | 0) * 16 - 8, pad: 0 }; arm = rnd(2) === 0; nes.pad = 0; hold = 0; dash = [[0, 2 + rnd(10)], [arm ? 0x44 : rnd(3), 3], [0, 44]]; }
    }
    if (paste && !look && i % 80 === 20`);
put("function waitScreen(s, name) {\n", "function waitScreen(s, name) {\n  useArea(1);\n");
put("  if (!from) { starts(); Object", "  if (!from) { Object");
put('  buttonTests(s, ask);\n', '');
// Creatures and push blocks fall out of the ice caves: now and then one is put over the abyss, with FALL=1 all the time: LEVEL=9 FALL=1 SMOKE=9 ... 1 1 - n
if (process.env.GUN) put('i % 80 === (play.g.flags.shop ? 0 : 40)', 'i % 50 === 5');
if (process.env.TRAP === 'mattock') put('++calm > 25) meet', '++calm > 4) meet');
if (process.env.LAVA || process.env.SPRINGS || process.env.BARRIER || process.env.FROZEN) put('++calm > 25) meet', '++calm > 12) meet');
put('meet(s, play, rnd) && (calm = 0);', '{ const m = meet(s, play, rnd); if (m) calm = 0; if (m?.kind) { scene = put = m; if (process.env.FROZEN) dash = [...m.dash]; } }');   // a scene: he himself is put there
if (process.env.TRAP) put('i % 80 === (play.g.flags.shop ? 0 : 40)', process.env.TRAP === 'mattock' ? 'i % 24 === 5' : 'i % 50 === 5');
if (process.env.FALL) { put('i % 80 === (play.g.flags.shop ? 0 : 40)', 'i % 60 === 5'); put('++calm > 25) meet', '++calm > 4) meet'); }
put(" && !o.end);   // a rope is", " && !/^smashTrap|^ceilingTrap|^stoneDoor|^hiddenCell$/.test(o.type) && !o.end);   // a rope is");
put("        else if (w.kind[i] === KIND.exit) look[i] = names.sExit;", "        else if (before[i] === KIND.smashTrap && w.kind[i] !== KIND.empty) look[i] = names[{ [KIND.lavaTop]: 'sLavaTop', [KIND.lavaSpurt]: 'sLavaTop', [KIND.ladder]: 'sLadderOrange', [KIND.ladderTop]: 'sLadderTop', [KIND.goldDoor]: 'sGoldDoor', [KIND.exit]: 'sExit' }[w.kind[i]]];\n        else if ({ [KIND.ceilingTrap]: 1, [KIND.stoneDoor]: 1, [KIND.stoneDoorLow]: 1 }[w.kind[i]] && before[i] !== w.kind[i]) look[i] = names[{ [KIND.ceilingTrap]: 'sCeilingTrap', [KIND.stoneDoor]: 'sDoor_0_0', [KIND.stoneDoorLow]: 'sDoor_0_1' }[w.kind[i]]];\n        else if (w.kind[i] === KIND.exit) look[i] = names.sExit;");
put('  const items = play.items().filter(o => !o.buried && !o.held), mobs = play.mobs();', `  // smash traps: he stands in the row or column of one, now and then with a bomb beside it. TRAP=1: nothing else. TRAP=mattock: what he holds is one, and he digs at a trap
  if (process.env.TRAP === 'mattock' && w.traps?.length && !s.inside) {
    const dig = () => {
      const o = w.held; if (!o || !['rock', 'skull', 'mattock'].includes(o.type)) return null;
      const spots = []; for (const t of w.traps) if (!t.dead) for (const d of [1, -1]) for (const low of [1, 0]) { const x = t.x + 8 - d * (low ? 16 : 15), y = low ? t.y - 8 : t.y + 8; if (free(x, y) && w.map.hit(x - 5, y + 8, 10, 1, 1)) spots.push([x, y, d, low]); }
      const some = spots.some(p => p[3]) ? spots.filter(p => p[3]) : spots; if (!some.length) return null;   // best of all in the floor before him, where he is not in the trap's way
      const [x, y, d, low] = some[rnd(some.length)]; w.hero.hp = 99; s.set('H_HP', 99); return { kind: 'scene', name: low ? 'digs at a trap in the floor' : 'digs at a trap', first() { if (w.held === o && o.type !== 'mattock') { const n = play.slot(o); o.type = 'mattock'; s.poke('OTYPE', THING.mattock, n); } }, x, y, pad: d > 0 ? 1 : 2, dash: [[0, 2], [B, 2], [0, 40]] };
    };
    if (w.held) { const scene = dig(); if (scene) return scene; }
    const rocks = play.items().filter(o => ['rock', 'skull'].includes(o.type) && !o.buried && !o.held);
    if (!w.held && rocks.length) { const p = near(rocks[rnd(rocks.length)]); if (p) { w.hero.hp = 99; s.set('H_HP', 99); return { kind: 'scene', name: 'arming', ...p, pad: 0, dash: [[0, 6], [DOWN, 3], [B | DOWN, 2], [0, 6], dig] }; } }
  }
  if (w.traps?.length && (process.env.TRAP ? process.env.TRAP !== 'mattock' : rnd(3) === 0)) for (let i = 0; i < 300; i++) {
    const o = w.traps[rnd(w.traps.length)], d = (rnd(2) ? 1 : -1) * (20 + rnd(90)), row = rnd(3), x = o.x + 8 + (row ? d : rnd(15) - 7), y = o.y + 8 + (row ? 0 : d); if (o.dead || !free(x, y)) continue;
    return { kind: 'scene', name: 'by a trap', first() { w.hero.hp = 99; s.set('H_HP', 99); }, x, y, pad: 0, dash: rnd(3) ? [[0, 60 + rnd(120)]] : [[d > 0 ? 2 : 1, 3 + rnd(12)], [0x44, 3], [0, 60 + rnd(90)]] };
  }
  const items = play.items().filter(o => !o.buried && !o.held), mobs = play.mobs();`);
// A creature's touch starts the blink (oEnemy.gml 4_271), and a wall or trap that kills him later in the same step leaves it running.
{ const C = require('../../build/levels/game/src/reference/creatures'), { touch } = C;
  C.touch = (o, w, ...rest) => { const h = w.hero, safe = h.invincible, r = touch(o, w, ...rest); if (!safe && h.invincible === 30 && o.type !== 'ghost') w.touchedAt = w.time; return r; }; }
put('const pan = () => {', 'w.touchedAt = -1; const pan = () => {');
put('hearts - h.hp !== 99', '(hearts - h.hp < 99 || w.touchedAt >= 0)');                                 // a smash trap may strike in the same step
put('function meet(s, play, rnd) {\n', `function over(s, play, rnd) {
  const { w } = play, { map } = w; if (w.viewY < 352) return false;
  const mobs = play.mobs().filter(o => o.active && o.y < 528 && !o.held && !['ghost', 'sight', 'bullet', 'webBall', 'giantSpider', 'giantSpiderHang'].includes(o.type) && !(o.type === 'damsel' && (o.cost || o.status === 4))), rests = play.blocks.filter(t => !(t.b.x & 15 | t.b.y & 15) && !t.b.vy && t.b.y < 528);
  for (let i = 0; i < 40; i++) {
    const c = Math.max(1, Math.min(COLS - 2, (w.viewX >> 4) + rnd(20))), r = 33 + rnd(3), t = mobs.length && (rnd(3) || !rests.length) ? mobs[rnd(mobs.length)] : rests[rnd(rests.length)]; if (!t) return false;
    let y = r; while (y < 40 && !(map.flags(c, y) & flags.solid)) y++; if (y < 40 || Math.abs(c * 16 + 8 - w.hero.x) < 40) continue;
    const own = t.b || t, d = t.type === 'damsel' ? 8 : 0, X = c * 16 + d, Y = r * 16 + d; if ([...play.items(), ...play.mobs()].some(p => Math.abs(p.x - X) < 24 && Math.abs(p.y - Y) < 24)) continue;
    own.x = X; own.y = Y; result.scenes['over the abyss'] = (result.scenes['over the abyss'] ?? 0) + 1;
    if (t.b) { const a = s.sym.H_BLOCKS - 0x6000 + 4 * play.blocks.indexOf(t); [X, X >> 8, Y, Y >> 8].forEach((v, k) => { s.nes.prgRam[a + k] = v; }); for (const n of ['H_DIRTY', 'H_NEAR_DIRTY', 'H_COL_DIRTY']) s.poke(n, 1); s.poke('H_WIN_SAFE', 0); }
    else { const n = play.slot(t); s.poke('OXL', X & 255, n); s.poke('OXH', X >> 8, n); s.poke('OYL', Y & 255, n); s.poke('OYH', Y >> 8, n); s.poke('MDIRTY', 1); }
    return true;
  }
  return false;
}
// Levels 13-15: a creature of the mines, the damsel or a thing is put just over lava, with LAVA=1 all the time
function overLava(s, play, rnd) {
  const { w } = play, wet = (c, r) => w.kind[r * COLS + c] === KIND.lavaTop || w.kind[r * COLS + c] === KIND.lavaSpurt, free = (c, r) => !w.map.flags(c, r) && w.kind[r * COLS + c] === KIND.empty;
  const mobs = play.mobs().filter(o => o.active && !o.held && /^(snake|bat|spider|giantSpider|caveman|skeleton|damsel)$/.test(o.type) && !o.cost), things = play.items().filter(o => !o.buried && !o.held && !o.attachedId && !o.static && !o.cost && !/^(rope|explosion|boulder|ball|goldIdol|lamp|kali|giantTiki|bones|xMarket|tikiTorch|arrow$)/.test(o.type) && play.slot(o) !== undefined && !(s.byte('OFL', play.slot(o)) & 4) && o.x > w.viewX && o.x < w.viewX + 256 && o.y > w.viewY && o.y < w.viewY + 224);
  if (!w.kind.some((k, i) => k === KIND.lavaTop && (i % COLS) * 16 > w.viewX && (i % COLS) * 16 < w.viewX + 256 && (i / COLS | 0) * 16 > w.viewY + 16 && (i / COLS | 0) * 16 < w.viewY + 224)) return false;
  const o = mobs.length && (rnd(2) || !things.length) ? mobs[rnd(mobs.length)] : things[rnd(things.length)]; if (!o) return false;
  const mob = mobs.includes(o), big = o.type === 'giantSpider';
  for (let i = 0; i < 300; i++) {
    const c = Math.max(2, Math.min(COLS - 4, (w.viewX >> 4) + rnd(17))), r = Math.max(3, (w.viewY >> 4) + rnd(15)); if (!wet(c, r) || !free(c, r - 1) || !free(c, r - 2) || big && !(wet(c + 1, r) && free(c + 1, r - 1) && free(c + 1, r - 2))) continue;
    const d = mob && o.type !== 'damsel' ? 0 : 8, X = c * 16 + d, Y = (r - (big ? 2 : 1)) * 16 + d - (big ? 0 : rnd(8)); if (Math.abs(X - w.hero.x) < 40 && Math.abs(Y - w.hero.y) < 40 || [...play.items(), ...play.mobs()].some(p => p !== o && Math.abs(p.x - X) < 24 && Math.abs(p.y - Y) < 24)) continue;
    const n = play.slot(o); if (n === undefined) return false; o.x = X; o.y = Y; o.vx = o.vy = 0; for (const [k, v] of [['OX', X], ['OY', Y], ['OVX', 0], ['OVY', 0]]) { s.poke(k + 'L', v & 255, n); s.poke(k + 'H', v >> 8, n); }
    if (mob) s.poke('MDIRTY', 1); else s.poke('OSTATUS', 2, n);
    saw('over lava: ' + (mob ? o.type : 'a thing')); return true;
  }
  return false;
}
// Levels 9-12: he, a creature or a thing is put just over a spring in view, with SPRINGS=1 all the time
function overSpring(s, play, rnd) {
  const { w } = play, near = w.springs.filter(t => { const x = t.i % COLS * 16, y = (t.i / COLS | 0) * 16; return w.kind[t.i] === KIND.springTrap && x > w.viewX && x < w.viewX + 240 && y > w.viewY + 24 && y < w.viewY + 216 && !w.map.flags(t.i % COLS, (t.i / COLS | 0) - 1); });
  if (!near.length) {
    const l = w.springs.filter(t => w.kind[t.i] === KIND.springTrap && w.kind[t.i - COLS] === KIND.empty && w.kind[t.i - 2 * COLS] === KIND.empty); if (!process.env.SPRINGS || !l.length) return false;
    const t = l[rnd(l.length)]; return { kind: 'scene', name: 'he over a spring', x: t.i % COLS * 16 + 8, y: ((t.i / COLS | 0) - 1) * 16 + 8, pad: 0, dash: [] };
  }
  const t = near[rnd(near.length)], mobs = play.mobs().filter(o => o.active && !o.held && /^(yeti|alien|caveman|damsel|shopkeeper)$/.test(o.type) && !o.cost), things = play.items().filter(o => !o.buried && !o.held && !o.attachedId && !o.static && !o.cost && !/^(rope|explosion|boulder|ball|goldIdol|lamp|kali|giantTiki|bones|xMarket|tikiTorch|bomb$|arrow$)/.test(o.type) && play.slot(o) !== undefined && !(s.byte('OFL', play.slot(o)) & 4) && o.x > w.viewX && o.x < w.viewX + 256 && o.y > w.viewY && o.y < w.viewY + 224);
  if (rnd(4) === 0 && process.env.SPRINGS) return { kind: 'scene', name: 'he over a spring', x: t.i % COLS * 16 + 8, y: ((t.i / COLS | 0) - 1) * 16 + 8, pad: 0, dash: [] };
  const o = mobs.length && (rnd(2) || !things.length) ? mobs[rnd(mobs.length)] : things[rnd(things.length)]; if (!o) return false;
  const mob = mobs.includes(o), d = mob && o.type !== 'damsel' ? 0 : 8, X = t.i % COLS * 16 + d, Y = ((t.i / COLS | 0) - 1) * 16 + d, n = play.slot(o); if (n === undefined || [...play.items(), ...play.mobs()].some(p => p !== o && Math.abs(p.x - X) < 24 && Math.abs(p.y - Y) < 24)) return false;
  o.x = X; o.y = Y; o.vx = o.vy = 0; for (const [k, v] of [['OX', X], ['OY', Y], ['OVX', 0], ['OVY', 0]]) { s.poke(k + 'L', v & 255, n); s.poke(k + 'H', v >> 8, n); }
  if (mob) s.poke('MDIRTY', 1); else s.poke('OSTATUS', 2, n);
  saw('over a spring: ' + (mob ? o.type : 'a thing')); return true;
}
// The barrier of an alien ship: he, a creature or a thing is put into it, or the emitter is broken by a bomb. SPECIAL=1 BARRIER=1 SMOKE=12 ... 8 1 - n, all levels are ships
function atBarrier(s, play, rnd) {
  const { w } = play, e = w.emitter, X = e.x, Y = e.y + 24, seen = X > w.viewX + 16 && X < w.viewX + 224 && Y > w.viewY + 24 && Y < w.viewY + 200;
  if (!seen || rnd(3) === 0) return { kind: 'scene', name: 'he at the barrier', x: X + 8 + (rnd(3) - 1) * 14, y: Y + 8, pad: 0, dash: [] };
  const mobs = play.mobs().filter(o => o.active && !o.held && /^(yeti|alien|caveman|damsel)$/.test(o.type) && !o.cost), things = play.items().filter(o => !o.buried && !o.held && !o.attachedId && !o.static && !o.cost && /^(rock|jar|skull|jetpack|crate|chest)$/.test(o.type) && play.slot(o) !== undefined);
  const o = mobs.length && (rnd(2) || !things.length) ? mobs[rnd(mobs.length)] : things[rnd(things.length)]; if (!o) return false;
  const mob = mobs.includes(o), d = mob && o.type !== 'damsel' ? 0 : 8, x = X + d, y = Y + d, n = play.slot(o); if (n === undefined) return false;
  o.x = x; o.y = y; o.vx = o.vy = 0; for (const [k, v] of [['OX', x], ['OY', y], ['OVX', 0], ['OVY', 0]]) { s.poke(k + 'L', v & 255, n); s.poke(k + 'H', v >> 8, n); }
  if (mob) s.poke('MDIRTY', 1); else s.poke('OSTATUS', 2, n);
  saw('at the barrier: ' + o.type); return true;
}
// Levels 5-8 and 13-15: a creature, a thing or a push block is put before a spear trap
function beforeSpear(s, play, rnd) {
  const { w } = play, free = (c, r) => !w.map.flags(c, r) && w.kind[r * COLS + c] === KIND.empty, spots = [];
  w.kind.forEach((k, i) => { const c = i % COLS, r = i / COLS | 0; if (!SPEAR_KINDS.includes(k) || c * 16 < w.viewX || c * 16 > w.viewX + 256 || r * 16 < w.viewY || r * 16 > w.viewY + 208) return;
    for (const d of [-1, 1]) for (let n = 1; n < 4 && free(c + d * n, r); n++) spots.push([c + d * n, r]); });
  const mobs = play.mobs().filter(o => o.active && !o.held && !o.dead && !o.cost && /^(snake|bat|spider|caveman|damsel|frog|fireFrog|zombie|monkey|manTrap|vampire|hawkman)$/.test(o.type)), things = play.items().filter(o => !o.buried && !o.held && !o.attachedId && !o.static && !o.cost && !/^(rope|explosion|boulder|ball|goldIdol|lamp|kali|giantTiki|bones|xMarket|tikiTorch|arrow$)/.test(o.type) && play.slot(o) !== undefined && !(s.byte('OFL', play.slot(o)) & 4) && o.x > w.viewX && o.x < w.viewX + 256 && o.y > w.viewY && o.y < w.viewY + 224);
  const o = mobs.length && (rnd(4) || !things.length) ? mobs[rnd(mobs.length)] : things[rnd(things.length)]; if (!o || !spots.length) return false;
  const mob = mobs.includes(o), d = mob && o.type !== 'damsel' ? 0 : 8;
  for (let i = 0; i < 40; i++) {
    const [c, r] = spots[rnd(spots.length)], X = c * 16 + d, Y = r * 16 + d; if (Math.abs(X - w.hero.x) < 24 && Math.abs(Y - w.hero.y) < 24 || [...play.items(), ...play.mobs()].some(p => p !== o && Math.abs(p.x - X) < 24 && Math.abs(p.y - Y) < 24)) continue;
    const n = play.slot(o); if (n === undefined) return false; o.x = X; o.y = Y; o.vx = o.vy = 0; for (const [k, v] of [['OX', X], ['OY', Y], ['OVX', 0], ['OVY', 0]]) { s.poke(k + 'L', v & 255, n); s.poke(k + 'H', v >> 8, n); }
    if (mob) s.poke('MDIRTY', 1); else s.poke('OSTATUS', 2, n);
    saw('before a trap: ' + (mob ? o.type : 'a thing')); return true;
  }
  return false;
}
// FROZEN=1 LEVEL=10: he lays a bomb beside a caveman in the ice
function atFrozen(s, play, rnd) {
  const { w } = play, l = w.frozen.flatMap(o => [[-1, 0], [1, 0], [0, -1], [-1, -1], [1, -1]].map(([c, r]) => [(o.x >> 4) + c, (o.y >> 4) + r])).filter(([c, r]) => c > 0 && r > 1 && w.kind[r * COLS + c] === KIND.empty && w.map.flags(c, r + 1) & 1);
  if (!l.length) return false; const [c, r] = l[rnd(l.length)];
  return { kind: 'scene', name: 'a bomb at a frozen caveman', x: c * 16 + 8, y: r * 16 + 8, pad: 0, dash: [[0, 4], () => { w.mode = 1; s.poke('IG_MODE', 1); w.bombs = 9; s.poke('BOMBS', 9); s.poke('IG_BOMBS', 9); return null; }, [0x44, 3], [0, 3], [rnd(2) ? 1 : 2, 20], [0, 90]] };
}
function meet(s, play, rnd) {
  if (play.w.frozen?.length && process.env.FROZEN) { const r = atFrozen(s, play, rnd); if (r) return r; }
  if (areaNow & 1 && (process.env.SPEARS ? rnd(4) : !rnd(4)) && beforeSpear(s, play, rnd)) return true;
  if (play.w.emitter && process.env.BARRIER) { const r = atBarrier(s, play, rnd); if (r) return r; }
  if (play.w.springs?.length && areaNow === 2 && (process.env.SPRINGS || rnd(3) === 0)) { const r = overSpring(s, play, rnd); if (r) return r; }
  if (play.w.hasLava && play.w.level < 16 && (process.env.LAVA || rnd(3) === 0) && overLava(s, play, rnd)) return true;
  if (play.w.map.collisionRows > play.w.rows && (process.env.FALL || rnd(3)) && over(s, play, rnd)) return true;
`);
put('  play.end = () => { for', '  play.end = () => { result.sunk += play.w.fallen ?? 0; for');
put('  let scene = null, toExit', "  if (play.w.level > 8 && play.w.level < 13) assert(nes.prgRam.slice(0x63C, 0x63C + 168).every((k, i) => k === (i >= 84 || i % 42 === 0 || i % 42 === 41 ? KIND.border : 0)), 'incorrect off-screen collision cells');\n  let scene = null, toExit");
put(' unmade: 0,', ' unmade: 0, sunk: 0, loosened: 0, landed: 0, fallen: 0, freed: 0, icePushed: 0, iceBlown: 0, platformsBlown: 0,'); put('levels left early as more than 16 things had been made there', 'levels left early as more than 16 things had been made there, ${all.sunk} creatures and blocks fell out of the ice caves; ${all.loosened} platforms came loose, ${all.landed} broke, ${all.fallen} steps of falling ones, ${all.platformsBlown} blown up; ${all.freed} blocks of ice came loose, pushed in ${all.icePushed} steps, ${all.iceBlown} blown up');
put('{ safe: o.safe || 0 }', "{ safe: o.type === 'goldNugget' && o.collectDelay || o.safe || 0 }");               // of what a monkey has stolen
put("o.type !== 'boulder' && !HEADS", "o.type !== 'boulder' && o.type !== 'spears' && !HEADS");
put("      if (held?.cost > 0) yield one('sSmallCollect'", "      if (areaNow & 1) for (const o of w.spears ?? []) { const p = laterPictures(areaNow === 1 ? 'jungle' : 'temple')[o.facing < 0 ? 'sSpearsLeft' : 'sSpearsRight'], n = w.time - o.born; if (n > 1 && !o.dead && (!s.lit || s.lit((o.x >> 4) * 2 + 1, (o.y >> 4) * 2 + 1))) yield { page: p.page, frame: p.frames[n], flip: false, x: o.x, y: o.y }; }\n      if (held?.cost > 0) yield one('sSmallCollect'");
// A mantrap can eat its prey on the step it wakes. The pre-motion roster still has the prey's slot.
// What he picks up in a step has left the console's list when the reference takes that step: the slots are those of the end of the step before.
put("      if (slots.length !== all.length) bad('list of things', ", "      globalThis.lastSlots = new Map(slots.length === all.length ? all.map((o, i) => [o, slots[i]]) : []);\n      if (slots.length !== all.length) bad('list of things', ");
put('  play.wake = () => {\n', '  play.wake = () => {\n    play.w.ring = s.byte("QCOUNT"); globalThis.newborn = known => { const out = [], at = (f, n) => (s.byte(f + "L", n) | s.byte(f + "H", n) << 8) << 16 >> 16; for (let n = 0; n < 64; n++) { const t = s.byte("OTYPE", n) & 127, type = Object.keys(THING).find(k => THING[k] === t); if (t && s.byte("OSOURCE", n) === 255 && !known.has(n) && /^(frog|fireFrog|snake|spider|bat|caveman|zombie|monkey)$/.test(type)) out.push({ type, category: "creature", slot: n, x: at("OX", n), y: at("OY", n) }); } return out; }; globalThis.wokenSlot = o => { if (o.source !== undefined && o.source !== 255) for (let n = 0; n < 64; n++) if (s.byte("OTYPE", n) && s.byte("OSOURCE", n) === o.source) return n; }; itemSlots.clear(); itemsBefore.clear(); if (areaNow & 1) for (const o of play.items()) { itemsBefore.add(o); const n = lastSlots.get(o) ?? play.slot(o); if (n !== undefined) itemSlots.set(o, n); }\n    if (level > 4) for (const o of play.mobs()) { const before = areaNow === 1 && o.source !== 255 ? listed.get(o.source) : undefined; o.slot = play.slot(o) ?? before ?? o.slot; if (o.throwWait === 60) saw("monkey throws"); } for (const o of play.mobs()) if (o.type === process.env.BEAST && (o.active || o.held)) saw(o.type + " picture " + o.pic); for (const o of play.mobs()) if (o.type === "manTrap") { if (o.status === 97 && o.was !== 97) saw("eaten " + ["he", "damsel", "caveman", "shopkeeper"][o.meal]); o.was = o.status; } for (const o of watched.splice(0)) if (!o.stuck) saw("arrow thrown"); else if (!o.dead) watched.push(o);   // looks() of area-jungle.js: every fourth step, by the slot\n');
put('function game(g, seed, level', 'const watched = [], fed = new WeakSet();\nconst saw = globalThis.saw = (n, k = 1) => { result.scenes[n] = (result.scenes[n] ?? 0) + k; };\nglobal.sprung = saw;\nfunction game(g, seed, level');
// TRACK=type,from: all things of that kind in each step from there on, in the ROM and in the reference
if (process.env.TRACK) put("      if (slots.length !== all.length) bad('list of things'", "      { const [t, n] = process.env.TRACK.split(','), f = o => `${o.x},${o.y} v ${o.vx},${o.vy} safe ${o.safe}`; if (result.steps >= +n) for (const m of play.mobs()) if (m.type === process.env.BEAST && Math.abs(m.x - play.w.hero.x) < 100) console.log(result.steps, m.type, m.x, m.y, 'status', m.status, 'pic', m.pic, 'wait', m.throwWait, m.vx, m.vy, 'slot', m.slot, play.slot(m)); if (result.steps >= +n) slots.forEach((v, i) => { if (all[i]?.type === t) console.log(result.steps, 'slot', v, 'fl', field('OFL', v), 'st', field('OSTATUS', v), f(actual(v)), '| ref', f(expected(all[i])), 'static', all[i].static); }); }\n      if (slots.length !== all.length) bad('list of things'");
put("filter(i => ['skull', 'shotgun',", "filter(i => ['skull', 'fireFrogBomb', 'looseRope', 'fishBone', 'capePickup', 'crate', 'shotgun',");
put("(o.type !== 'skull' || o.held)) o.turn", "(o.type !== 'skull' && !o.late || o.held)) o.turn");   // a vampire's cape comes behind its skull, both in the next step
put('  const { page, frames, mirror } = lists[a.list - 1], flip = mirror && right;', "  if (o.type === 'jaws') { const p = laterSprites[['sJawsLeft', 'sJawsLeft', 'sJawsTurnL', 'sJawsTurnR'][o.pic]], one = (p, i, flip, x) => ({ page: p.page, frame: p.frames[i], flip, x, y: o.y }), r = o.pic === 1, b = laterSprites['sJawsBody' + (o.hp >= 20 ? 1 : o.hp >= 10 ? 2 : 3) + (r ? 'R' : 'L')]; saw('jaws life ' + (o.hp >= 20 ? 3 : o.hp >= 10 ? 2 : 1));\n    return o.pic > 1 ? one(p, a.at, false, o.x) : [one(p, a.at, r, o.x + 16 * r), one(b, 0, false, r ? o.x - 48 : o.x + 16)]; }\n  const { page, frames, mirror } = lists[a.list - 1], flip = mirror && right;");
put('      for (const o of paintOrder) {', '      for (const o of paintOrder) {\n        if (afterCreatures && rope(o)) { yield* movingIce(); afterCreatures = false; }');
put("      if (held?.cost > 0) yield one('sSmallCollect'", "      if (afterCreatures) yield* movingIce();\n      if (held?.cost > 0) yield one('sSmallCollect'");
put('        if (isMob(o)) yield o.picture;', '        if (isMob(o)) for (const picture of [o.picture].flat()) yield picture && { ...picture, species: o.held ? undefined : o.type };');
put("    const plain = itemPicture(typeId(o.type))", "    if (o.type === 'fishBone') { const { tilt, flip } = require('../../compiler/jungle-pictures').bonePose(o.vx, o.vy); const p = tilt < 0 ? laterSprites.sFishBone : laterSprites.sFishBoneTilt; return { page: p.page, frame: p.frames[Math.max(0, tilt)], flip, x: o.x, y: o.y }; }\n    if (o.type === 'fireFrogBomb') { const p = laterSprites.sFireFrogArmedL; return { page: p.page, frame: p.frames[(o.fuse >> 1) % 3], flip: false, x: o.x, y: o.y }; }\n    if (o.skull) { const p = laterSprites.sCrystalSkull; return { page: p.page, frame: p.frames[0], flip: false, x: o.x, y: o.y }; }\n    if (['sceptre', 'crown', 'ankh'].includes(o.type)) { const p = laterPictures(NAMES[areaNow])[o.type === 'crown' ? 'sCrown' : o.type === 'ankh' ? 'sAnkh' : o.left ? 'sSceptreLeft' : 'sSceptreRight']; return { page: p.page, frame: p.frames[0], flip: false, x: o.x, y: o.y }; }\n    const plain = itemPicture(typeId(o.type))");
put('    s.set(\'WISH\', 3);\n  };\n  // Select', "    nes.prgRam[0x1EE2] = require('./gen-areas').pack2(state);\n    s.set('WISH', 3);\n  };\n  // Select");
put('level = 1 + i % 4, state', 'level = Number(process.env.LEVEL || process.env.WALK && 5) || (process.env.LAKE ? 5 + i % 4 : 5 + i % 11), state');
if (process.env.BEAST) { put("    if ((i % 5 === 1 || FOCUS === 'dark') && level > 1) while", "    while (!generate(seed, level, state).things.some((t, k) => !(k & 3) && t === THING[process.env.BEAST]) || THING[process.env.FEED] && !generate(seed, level, state).things.some((t, k) => !(k & 3) && t === THING[process.env.FEED])) seed = (seed + 1) >>> 0;\n    if (false) while"); put('i % 80 === (play.g.flags.shop ? 0 : 40)', 'i % 45 === 5'); }
if (process.env.LAKE) put("    if ((i % 5 === 1 || FOCUS === 'dark') && level > 1) while", '    while (!generate(seed, level, state).flags.lake) seed = (seed + 1) >>> 0;\n    if (false) while');
put('while (!generate(seed, level, state).flags.dark) seed', 'for (let n = 0; n < 300 && !generate(seed, level, state).flags.dark; n++) seed');
put("if (level === 1) level = 2 + i % 3; while (generate(seed, level, state).flags.shop !== ", "for (let n = 0; n < 600 && generate(seed, level, state).flags.shop !== ");
put("'Kissing'][shop]) seed", "'Kissing'][shop]; n++) seed");
put('else if (i % 3 === 1 && !(i % 5 === 1 && level > 1))', 'else if (false)');     // the mines' big creatures and idols
put('while (!hangingAltar(generate(seed, level, state))) seed', 'for (let n = 0; n < 300 && !hangingAltar(generate(seed, level, state)); n++) seed');
// SPECIAL=1: each start is a level of another special kind: SPECIAL=1 WALK=1 ... 2 1 - n for n from 0 to 10; SPECIAL=blackMarket: all of that kind
put('    let g = generate(seed, level, state);\n    // a bomb', `    if (process.env.SPECIAL) {
      const [flag, first, before] = [['lake', 6, {}], ['cemetery', 6, {}], ['blackMarket', 7, { genBlackMarket: true, madeMarketEntrance: true }], ['marketEntrance', 6, {}], ['moai', 10, {}], ['alienCraft', 10, { madeMoai: true }], ['yetiLair', 10, { madeMoai: true }], ['sacrificePit', 14, {}], ['cityOfGold', 15, { cityOfGold: true }], ['goldDoor', 14, {}], ['dark', 6, {}]].find(([n], k) => n === process.env.SPECIAL || k === (process.env.BARRIER ? 5 : i % 11) && process.env.SPECIAL === '1');
      level = first; state = before; let n = 0; while (!generate(seed, level, state).flags[flag] && ++n < 3000) seed = (seed + 1) >>> 0;
      result.special[flag + (n < 3000 ? '' : ' not found')] = 1;
    }
    let g = generate(seed, level, state);\n    // a bomb`);
// BEAST=tombLord: levels that have this creature, and he is mostly put near it: BEAST=tombLord LEVEL=14 SMOKE=9 ... 1 1 - n
if (process.env.BEAST) { const t = process.env.BEAST;
  put('    let g = generate(seed, level, state);', `    for (let n = 0; n < 2000 && !generate(seed, level, state).things.some((v, k) => k % 4 === 0 && v === BEAST_TYPES[${JSON.stringify(t)}]); n++) seed = (seed + 1) >>> 0;\n    let g = generate(seed, level, state);`);
  put("o.type === 'fakeBones' || o.type === 'skeleton'", `o.type === ${JSON.stringify(t)}`);
}
// SPEARS=1: levels with spear traps, and he is put before one of them, one to four cells away. SPEARS=1 LEVEL=6 SMOKE=9 ... 1 1 - n
if (process.env.SPEARS) {
  const trap = SPEAR_KINDS;
  put('    let g = generate(seed, level, state);', `    for (let n = 0; n < 2000 && generate(seed, level, state).kind.filter(k => k === ${trap[0]}).length < 3; n++) seed = (seed + 1) >>> 0;\n    let g = generate(seed, level, state);`);
  put('    const { x, y, pad } = put; put = null;', `    if (rnd(5) && !scene && !toExit && Math.abs(put.x - play.w.exit.x) > 24) { const k = play.w.kind, free = i => !(kindFlags[k[i]] & (flags.solid | 16)), spots = []; k.forEach((v, i) => { if (${JSON.stringify(trap)}.includes(v)) for (const d of [-1, 1]) for (let n = 1; n < 5 && free(i + d * n); n++) if (free(i + d * n - COLS)) spots.push(i + d * n); });
      if (spots.length) { const i = spots[rnd(spots.length)]; put.x = i % COLS * 16 + 8; put.y = (i / COLS | 0) * 16 + 8; } }
    const { x, y, pad } = put; put = null;`);
}
// TRAP and IDOL=ceiling put him every 24 to 50 steps to where most things are awake: there up to 1 late picture in 5 steps was measured, without the traps 1 in 6. The limit is 1 in 4, and 4 in one step
if (process.env.TRAP || process.env.IDOL === 'ceiling') { put('all.lateMost <= 3 && all.late - all.lateInPlay <= all.steps / 40', 'all.lateMost <= 4 && all.late - all.lateInPlay <= all.steps / 4'); put('in a step (limit 3)', 'in a step (limit 4)'); put('of all steps (limit 40)', 'of all steps (limit 4)'); }
put('if (scene) { const n = scene.name;', 'if (scene) { const n = scene.name; scene.first?.();');
if (process.env.TRAP === 'mattock') put('    let g = generate(seed, level, state);', `    const digs = g => { const k = g.kind, solid = i => kindFlags[k[i]] & flags.solid, open = i => k[i] === KIND.empty; return k.some((v, i) => v === KIND.smashTrap && open(i - COLS) && [-1, 1].some(d => solid(i + d) && open(i + d - COLS))) && g.things.some((v, n) => n % 4 === 0 && [THING.rock, THING.skull].includes(v) && !solid(g.things[n + 2] * COLS + g.things[n + 1])); };
    for (let n = 0; n < 3000 && !digs(generate(seed, level, state)); n++) seed = (seed + 1) >>> 0;
    let g = generate(seed, level, state);`);
if (process.env.SETTLE === '2') put('i % 80 === (play.g.flags.shop ? 0 : 40)', 'i % 130 === 5');
if (process.env.IDOL) { if (!process.env.PLANTS) put('    let g = generate(seed, level, state);', `    for (let n = 0; n < 3000 && !(generate(seed, level, state).kind.includes(KIND[process.env.IDOL === 'ceiling' ? 'ceilingTrap' : 'trapBlock']) && generate(seed, level, state).things.some((v, k, t) => k % 4 === 0 && [THING.goldIdol, THING.goldIdolMiddle, THING.crystalSkull].includes(v) && generate(seed, level, state).kind[t[k + 2] * COLS + t[k + 1]] !== KIND.smashTrap)); n++) seed = (seed + 1) >>> 0;\n    let g = generate(seed, level, state);`); put('i % 80 === (play.g.flags.shop ? 0 : 40)', 'i % 40 === 5'); }
if (process.env.SPECIAL === 'blackMarket') put('i % 80 === (play.g.flags.shop ? 0 : 40)', 'i % 60 === 5');   // the shops' scenes
// the hidden door shows in the step in which its wall goes, at the end of it
put('      blast(cells, before);\n', `      blast(cells, before);
      if (w.level < 9) { const { market: m, marketExit } = w; require('../../reference/area-jungle').marketDoor(w); if (w.marketExit && !marketExit) { look[(m.y >> 4) * COLS + (m.x >> 4)] = names.sExit; saw('the hidden door shows'); } }\n`);
// levels 5-8: water that runs out or gets waves, and what lay behind a cell
globalThis.LATER = { [K.water]: 'sWater', [K.waterTop]: 'sWaterTop', [K.vine]: 'sVine', [K.spikes]: 'sSpikes', [K.treeBranch]: 'sTreeBranch', [K.web]: 'sWeb' };
put("        else if (w.kind[i] === KIND.exit) look[i] = names.sExit;", "        else if (areaNow === 1 && w.kind[i] !== before[i] && LATER[w.kind[i]]) { let n = LATER[w.kind[i]]; if (w.kind[i] === KIND.treeBranch) { const right = w.kind[i - 1] === KIND.tree; n += w.flags.cemetery ? right ? 'DeadR' : 'DeadL' : right ? 'Right' : 'Left'; } const t = blocks.find(t => !t.sprite && t.cell === i); if (t) t.under = names[n]; else look[i] = names[n]; }\n        else if (w.kind[i] === KIND.exit) look[i] = names.sExit;");
// SETTLE=1: he is put beside water, plants and cells with something behind them; SETTLE=2: beside trunks and graves. With BOMBS=1 and LAKE=1 or PLANTS=1 (graveyards)
if (process.env.SETTLE) put('    const { x, y, pad } = put; put = null;', `    if (rnd(5) && !scene && !toExit && Math.abs(put.x - play.w.exit.x) > 24) { const w = play.w, k = w.kind, solid = i => !!(kindFlags[k[i]] & flags.solid), free = i => !(kindFlags[k[i]] & (flags.solid | 16)), spots = [], names = [${[K.water, K.waterTop, K.tree, K.treeBranch, K.leaves, K.vine, K.vineTop]}];
      k.forEach((v, i) => { const c = i % COLS, r = i / COLS | 0; if (r < 2 || r > w.rows - 4 || c < 2 || c > COLS - 3 || !free(i) || !free(i - COLS) || !solid(i + COLS) || names.includes(v)) return; for (const d of [-2, -1, 0, 1, 2]) for (const e of [-1, 0, 1]) { const j = i + d + e * COLS; if (process.env.SETTLE === '2' ? !e && Math.abs(d) < 2 && [${K.tree}, ${K.grave}].includes(k[j]) : w.hidden?.[j] || names.includes(k[j])) { spots.push(i); return; } } });
      if (spots.length) { const i = spots[rnd(spots.length)]; put.x = i % COLS * 16 + 8; put.y = (i / COLS | 0) * 16 + 8; } }
    const { x, y, pad } = put; put = null;`);
// PLANTS=1: only graveyards
if (process.env.PLANTS) {   // PLANTS=1; with IDOL=1 those with an idol on blocks; PLANTS=spikes: with spikes behind a grave
  globalThis.wantedGraves = g => { if (!g.flags.cemetery) return false; const has = f => g.things.some((v, k) => k % 4 === 0 && f(v, k)); if (process.env.IDOL) return has(v => v === B.THING.goldIdol || v === B.THING.crystalSkull); return process.env.PLANTS !== 'spikes' || has((v, k) => v === B.THING.hiddenCell && g.things[k + 3] === K.spikes && g.kind[g.things[k + 2] * 42 + g.things[k + 1]] === K.grave); };
  globalThis.bySpikes = (w, i) => process.env.PLANTS !== 'spikes' || w.hidden?.[i] === K.spikes;
  put('    let g = generate(seed, level, state);', `    for (let n = 0; n < 30000 && !wantedGraves(generate(seed, level, state)); n++) seed = (seed + 1) >>> 0;\n    let g = generate(seed, level, state);`);
}
put('  const items = () => w.objects.filter', `  if (level === 16) {
    // The tall room uses a 64-pixel vertical margin. The entrance picture
    // begins at y = 400, as in oOlmec.gml's Create event.
    w.edge = 64;
    w.viewY = 0;
    w.camera();
  }
  const items = () => w.objects.filter`);
put('if (!s.leaving) s.speed = Math.min(16, 4 +', 'if (!s.leaving) s.speed = level === 16 ? Math.abs(w.displayX - s.x) <= 8 ? 10 : 8 : Math.min(16, 4 +');
put('    SEND_STAGE() { if (stepStart)', "    SEND_STAGE() { if (s.byte('HLEVEL') === 16) s.shakes?.(); if (stepStart)");
put('  if (h.dead && !play.w.exited || !leave ||', '  if ((play.w.level === 16 && s.smoked) || h.dead && !play.w.exited || !leave ||');
// Level 16: LOOK of rows 42-48 lies at 737C, and both maps are whole in PRG-RAM bank 2, where the picture comes from. It must hold what bank 0 has
put("s.fresh = nes.prgRam.slice(0, 0x2000);", "s.fresh = nes.prgRam.slice(0, 0x2000); s.fresh2 = nes.prgRam.slice(0x4000, 0x6000);");
put('assert.equal(m[0x910 + i], look[i]', 'assert.equal((level === 16 ? s.fresh2 : m)[0x910 + i], look[i]');
put('if (nes.prgRam[0x910 + i] !== shownNow[i]) bad(', 'if (lookAt(nes.prgRam, i, level) !== shownNow[i]) bad(');
put("    const shownNow = steps % 32 === 0 && play.lookNow();", "    const shownNow = steps % 32 === 0 && play.lookNow(); if (shownNow && level === 16) result.deep = Math.max(result.deep ?? 0, shownNow.slice(42 * COLS).filter((v, i) => v !== s.fresh2[0x910 + 42 * COLS + i]).length); if (shownNow && level === 16 && !nes.ram[sym.QCOUNT]) for (let i = 0; i < COLS * ROWS; i++) if (nes.prgRam[0x4000 + i] !== nes.prgRam[i] || nes.prgRam[0x4910 + i] !== lookAt(nes.prgRam, i, level)) bad(`the drawn map at ${i % COLS},${i / COLS | 0}`, [nes.prgRam[0x4000 + i], nes.prgRam[0x4910 + i]], [nes.prgRam[i], lookAt(nes.prgRam, i, level)]);");
put('// The LOOK plane at the start', "const lookAt = (ram, i, level) => ram[level === 16 && i >= 0x6F0 ? i < 49 * COLS ? 0x910 + 0x37C + i : 0x4910 + i : 0x910 + i];\n// The LOOK plane at the start");
// Behind level 16's exit is the ending. player/test/ending.js looks at that; here it runs for a while and is cut short, and the test goes on with a new cave
put("        const counted = tally(", `        if (level === 16) {
          const E = require('../../forth/tools/ending-pack'), until = (bank, n) => { for (let k = 0; nes.ram[0x6CE] !== (bank | 128); k++) { assert(k < n, 'no ' + (bank === E.BANK ? 'ending' : 'credits') + ' behind level 16'); s.frame(); } };
          until(E.BANK, 400); for (let k = 0; k < 90; k++) s.frame();
          assert.equal(bag(s).money, play.w.money, 'money in the ending'); assert.equal(nes.prgRam[0x5A0], 0, 'the temple comes first'); s.endings = (s.endings ?? 0) + 1; s.rich = Math.max(s.rich || 0, bag(s).money); result.endings = (result.endings ?? 0) + 1;
          nes.prgRam[0x5A1] = 3; until(E.CREDITS_BANK, 900); for (let k = 0; k < 90; k++) s.frame(); nes.prgRam[0x5A1] = 4; for (let k = 0; nes.ram[0x6CE] === (E.CREDITS_BANK | 128); k++) { assert(k < 400, "the credits do not end"); s.frame(); } break;
        }
        const counted = tally(`);
put("if (level === 15) { level = 1; play = enter(s, undefined, 1, undefined, carried); assert.notEqual(play.seed, seed); seed = play.seed; g = play.g; }\n        else ", '');
// Olmec's floor is nine rows thick, and nobody gets through it by chance: a shaft of four bombs, so that rows 42-44 change
put("  return list.length ? pickOf(list)() : undefined;\n}", `  if (w.level === 16 && result.levels % 3 === 1) list.length = 0, add(3, () => {
    const c = 3 + rnd(COLS - 6), side = c < COLS / 2 ? 80 : -80, floor = x => { let r = 33; while (r < 47 && free(x, r * 16 + 8)) r++; return { x, y: r * 16 - 8, pad: 0 }; };
    const bomb = () => [() => { play.arms = true; return floor(c * 16 + 8); }, [0, 8], [B | DOWN, 2], [0, 4], () => floor(c * 16 + 8 + side), [0, 270]];
    return { kind: 'scene', name: 'shaft', ...floor(c * 16 + 8), dash: [bomb(), bomb(), bomb(), bomb(), [() => { { const r = floor(c * 16 + 8).y + 8 >> 4; result.shafts[r] = (result.shafts[r] ?? 0) + 1; } return floor(c * 16 + 8 + side); }]].flat() }; });
  return list.length ? pickOf(list)() : undefined;
}`);
put('!!play.g.flags.shop && result.levels % 4 > 0', '(play.w.level === 16 ? result.levels % 3 === 1 : !!(play.g.flags.shop || play.g.flags.blackMarket) && result.levels % 4 > 0)');
// All that he can bring from another level, in turn: these pictures of the mines have to be among the sprites of level 16. A damsel is saved at the door.
// Left out: the teleporter and the flare. Brought from another level their flicker is one step (1/30 s) behind the reference in every level, because IG_REGISTER_SLOT starts their count anew in the first step.
const BRING = ['rock', 'jar', 'skull', 'arrow', 'machete', 'mattock', 'pistol', 'webCannon', 'shotgun', 'bow', 'key', 'mattockHead', 'sceptre'], TYPES = fs.readFileSync(path.join(__dirname, '../../build/levels/game/items/item-types.fth'), 'latin1');
globalThis.bring = n => { const type = BRING[n % BRING.length]; return [type, parseInt(new RegExp('^(\\d+) CONSTANT IT_' + type + '$', 'mi').exec(TYPES)[1], 10)]; };
put('    let play = enter(s, seed, level, g);\n    for (;;)', `    const [brought, number] = level === 16 && i % 3 ? bring(i) : [];
    if (brought) { s.poke('CARRY', number); result.scenes['to Olmec: ' + brought] = (result.scenes['to Olmec: ' + brought] ?? 0) + 1; }
    let play = enter(s, seed, level, g, brought);\n    for (;;)`);
put("const MOST = ['stack',", "const MOST = ['deep', 'stack',");
put('const result = { stack: 0, kept: 0, scenes: {}', 'const result = { stack: 0, kept: 0, special: {}, each: {}, beasts: {}, endings: 0, deep: 0, shafts: {}, scenes: {}');
// WHO=file: the awake creatures of each step whose creatures' part is dearer than all before
if (process.env.WHO) put('if (s.mobsAt) result.mobs = Math.max(', "if (s.mobsAt && nes.cycles - s.mobsAt > result.mobs) fs.appendFileSync(process.env.WHO, `${Math.round(nes.cycles - s.mobsAt)} cycles, step ${result.steps}, ${s.sincePut ?? 0} after he was put: ${Array.from({ length: s.byte('IG_CREATURES') }, (_, i) => { const n = s.byte('IG_CORDER', i), t = s.byte('OTYPE', n); return (Object.keys(THING).find(k => THING[k] === t) ?? t.toString(16)); }).join(' ')}; ${s.byte('H_BLOCKCOUNT')} blocks\\n`); if (s.mobsAt) result.mobs = Math.max(");
// AREAS=all node player/test/game-areas.js city-of-gold: the sceptre at the gold door without and with the Hedjet, through the door to the City of Gold, gold out of its
// walls, Lady Xoc's gems, a push block of gold, and on to Olmec
// the ankh: oPlayer1.gml 2122-2170, by revive() of area-jungle.js; the moai opens as in area-ice.js, whose lists the console's levels do not have
globalThis.ankhStep = (w, s, look) => {
  if (!w.hero.dead || !w.equipment.ankh || w.exited) return false;
  const i = w.kind.indexOf(K.moaiInside), at = i => ({ x: i % w.cols * 16 + 8, y: (i / w.cols | 0) * 16 + 8 });
  if (!require('../../reference/area-jungle').revive(w, i >= 0 ? at(i) : w.level === 16 ? { x: 24, y: 552 } : w.entrance)) return false;
  w.say = SAYS.shatters; if (i < 0) return true;
  const n = JSON.parse(fs.readFileSync(path.join(__dirname, '../../build/art/ice/looks.json'))), ice = i + w.cols, out = ice + w.cols, set = (i, k, l) => { w.setKind(i % w.cols, i / w.cols | 0, k); look[i] = l; };
  set(i, K.empty, n.bgAlienShip3); set(ice, K.thinIce, n.sThinIce1); set(out, K.exit, n.sExit); w.thin.push({ i: ice, left: 60 }); w.lowCells[ice] = 9; w.mainExit = w.exit; w.moaiExit = at(out);
  return i;   // behind it is the ship's own background, scrRoomGen3.gml 493
};
put('w.broke = rare.broke = []; w.step(pad);', 'if (w.moaiExit) w.exit = (h.x >> 4) === (w.moaiExit.x >> 4) && (h.y >> 4) === (w.moaiExit.y >> 4) ? w.moaiExit : w.mainExit; w.broke = rare.broke = []; w.step(pad); s.reborn = ankhStep(w, s, look);');
put("if (!s.leaving) s.speed = ", "if (!s.leaving) s.speed = s.blink > 30 ? 16 : ");   // the view hurries to him
put("      blast(cells, before);\n", "      blast(cells, before); if (s.reborn > 1) look[s.reborn] = names.bgAlienShip3; s.reborn = false;\n");
put("      pan();\n      if (w.exited && !s.leaving)", "      pan(); if (s.reborn) s.blink = 60;\n      if (w.exited && !s.leaving)");
put("else if (process.argv[2] === 'gun-twice') gunTwice();", "else if (process.argv[2] === 'gun-twice') gunTwice();\nelse if (/^(ankh|eye|idol|skull|sceptre|lava|doors|market|tomb-lord|walled|ice-sounds|blows|burns|second-door|treasure|shops)$/.test(process.argv[2])) cityOfGold(process.argv[2]);\nelse if (process.argv[2] === 'city-of-gold') cityOfGold();");
// AREAS=all node player/test/game-areas.js ball-and-chain
put("else if (process.argv[2] === 'altar-outcomes') altarOutcomes();", "else if (process.argv[2] === 'ball-and-chain') ballAndChain();\nelse if (process.argv[2] === 'altar-outcomes') altarOutcomes();");
put("function altarOutcomes() {\n", `function ballAndChain() {
  const seed = 1, { STATE } = require('../../reference/hero');
  for (const level of [5, 9, 13]) for (const direction of [-1, 1]) {
    const s = machine(), { nes } = s, state = {};
    s.calm = true;
    for (let i = 0; i < 40; i++) s.frame();
    [seed, 0, 0, 0, level, 0, 0].forEach((value, i) => { nes.prgRam[0x1AA0 + i] = value; });
    nes.prgRam[0x1EE2] = require('./gen-areas').pack2(state);
    s.poke('WANTED', 0);
    s.poke('KALI_GIFT', 0);
    s.poke('DEFILED', 2);
    s.poke('KALI_SEEN', 2);
    s.set('KALI_FAVOR', 0);
    s.set('WISH', 3);
    s.frame();
    s.poke('LIFE', 50);
    const play = enter(s, seed, level, generate(seed, level, state)), { map, hero, entrance } = play.w;
    const label = 'level ' + level + ' ' + (direction > 0 ? 'right' : 'left');
    for (let i = 0; i < 60 && play.steps() < 3; i++) s.frame();
    assert.equal(play.steps(), 3, label + ' finishes entering the cave');
    const ball = play.w.objects.find(o => o.type === 'ball'), slot = s.byte('BALLS') & 127;
    assert(ball && s.byte('BALLS'), label + ' starts chained');
    const floor = [];
    for (let row = 1; row < map.rows - 1; row++) for (let col = 3; col < COLS - 3; col++) {
      const x = col * 16 + 8, y = (row + 1) * 16;
      if (map.hit(x - 44, y - 16, 89, 16, flags.solid | flags.ladder | flags.web | flags.lethal)) continue;
      if ([-40, -24, -8, 8, 24, 40].every(dx => map.point(x + dx, y))) floor.push({ x, y });
    }
    const distance = p => Math.abs(p.x - entrance.x) + Math.abs(p.y - entrance.y);
    floor.sort((a, b) => distance(a) - distance(b));
    assert(floor.length, label + ' has a clear floor');
    const { x, y } = floor[0];
    const start = x + 32 * direction;
    play.place = () => {
      play.place = null;
      s.sincePut = 0;
      const vx = direction * 768;
      Object.assign(hero, { x: start, y: y - 8, vx, vy: 0, state: STATE.RUNNING, facing: direction, invincible: 20 });
      s.poke('H_INVINCIBLE', 20);
      for (const [name, value] of [['H_X', start], ['H_Y', y - 8], ['H_VX', vx], ['H_VY', 0]]) s.set(name, value);
      s.poke('H_STATE', STATE.RUNNING);
      s.poke('H_FACE', direction);
      for (const field of ['H_DIRTY', 'H_NEAR_DIRTY', 'H_COL_DIRTY']) s.poke(field, 1);
      Object.assign(ball, { x, y: y - 5, vx: 0, vy: 0 });
      [x, x >> 8, y - 5, (y - 5) >> 8, 0, 0, 0, 0].forEach((value, i) => {
        s.poke(['OXL', 'OXH', 'OYL', 'OYH', 'OVXL', 'OVXH', 'OVYL', 'OVYH'][i], value, slot);
      });
    };
    const step = () => {
      const at = play.steps();
      for (let i = 0; i < 30 && play.steps() === at; i++) s.frame();
      assert.equal(play.steps(), at + 1, label + ' advances one step');
    };
    nes.pad = direction > 0 ? 1 : 2;
    step();
    assert.equal(play.place, null, label + ' stages both positions');
    const taut = hero.x;
    assert(Math.sign(taut - start) === direction && Math.abs(taut - x) >= 34, label + ' walks until the chain is taut');
    assert.equal(ball.x, x, label + ' leaves the ball in place until the next step');
    step();
    assert.equal(hero.x, taut, label + ' stays at the end of the chain');
    assert.equal(hero.vx, 0, label + ' loses horizontal velocity');
    play.end();
    console.log('PASS ball and chain ' + label + ' at x=' + taut);
  }
}
function altarOutcomes() {
`);
put('g.udjatEye && gear.EYE', 'g.udjatEye && (w.udjatBlink ? gear.BLINK : gear.EYE)');
// AREAS=all node player/test/game-areas.js ankh: he takes it, dies, comes to himself in the moai, takes the Hedjet there and leaves by its door; and dies in a level without a moai
put("function altarOutcomes() {\n", `function cityOfGold(ankh) {
  let seed = 1, s, nes, play, w;
  const until = (ready, name, limit = 120) => { for (let i = 0; i < limit && !ready(); i++) s.frame(); assert(ready(), name); };
  const before = f => { play.place = () => { play.place = null; f(); }; until(() => !play.place, 'nothing before a step'); };
  const place = (x, y) => before(() => { Object.assign(w.hero, { x, y, vx: 0, vy: 0, hp: 90 }); s.sincePut = 0; for (const [n, v] of [['H_X', x], ['H_Y', y], ['H_VX', 0], ['H_VY', 0], ['H_HP', 90]]) s.set(n, v); for (const n of ['H_DIRTY', 'H_NEAR_DIRTY', 'H_COL_DIRTY']) s.poke(n, 1); s.poke('H_WIN_SAFE', 0); });
  const leave = () => { nes.pad = 8; until(() => w.exited, 'he does not leave', 20); nes.pad = 0; for (let k = 0; k < 90 && !s.word('LOADING'); k++) s.frame(); play.end(); };
  let total = 0; const onward = (level, equipment = { crown: true }) => { total += play.time; tally(s, level, n => 0, play.time, total, play); s.kept = { thiefLevel: w.state.thiefLevel, murderer: w.state.murderer, equipment }; const { state, carried } = w; play = enter(s, seed, level + 1, generate(seed, level + 1, state), carried); w = play.w; };
  const start = (level, state, carry, name) => {
  s = machine(); nes = s.nes; s.calm = true; for (let i = 0; i < 40; i++) s.frame();
  [seed & 255, seed >> 8, 0, 0, level, 0, 0].forEach((v, i) => { nes.prgRam[0x1AA0 + i] = v; }); nes.prgRam[0x1EE2] = require('./gen-areas').pack2(state);
  s.poke('LIFE', 50); s.poke('WANTED', 0); for (const n of ['DEFILED', 'KALI_GIFT', 'KALI_SEEN']) s.poke(n, 0); s.set('KALI_FAVOR', 0); s.poke('CARRY', carry); s.set('WISH', 3); s.frame(); s.poke('LIFE', 50);   // the title clears it at its first look at the pad, room.fth TL_FRESH
  play = enter(s, seed, level, generate(seed, level, state), name); w = play.w; };
  const room = (c, r) => c > 0 && c < COLS - 1 && r > 0 && r < ROWS - 1 && !(w.map.flags(c, r) & (flags.solid | flags.lethal | flags.water)) && !w.map.hit(c * 16, r * 16, 16, 16), floor = (c, r) => room(c, r) && w.map.flags(c, r + 1) & flags.solid;
  // the crystal skull of a graveyard: he takes it, the ghost comes, and he leaves with it; and he sells it in a shop
  if (ankh === 'skull') {
    const takes = (n, level) => { seed = n; start(level, {}, 0); assert(play.g.flags.cemetery, 'a graveyard'); until(() => play.time > 2, 'steps'); const o = w.objects.find(o => o.skull); assert(o, 'the skull');
      place(o.x, o.y - 4); for (let i = 0; i < 8; i++) s.frame(); assert(!w.ghostExists); nes.pad = 0x44; until(() => w.held === o, 'he takes it', 20); nes.pad = 0; s.frame(); s.frame(); assert(w.ghostExists && w.objects.some(o => o.type === 'ghost' && !o.dead), 'the ghost');
      for (let i = 0; i < 60; i++) s.frame(); process.env.PNG && globalThis.shoot?.(s); console.log('PASS he takes the skull, and the ghost comes'); return o; };
    takes(22, 5); let had = w.money + w.pendingMoney; place(w.exit.x, w.exit.y); until(() => !w.held, 'sold at the exit', 20); assert.equal(w.money + w.pendingMoney - had, 30000); assert(w.stats.skulls === 1 && !w.stats.idols, 'a skull counts');
    for (let i = 0; i < 20; i++) s.frame(); place(w.exit.x, w.exit.y); until(() => !w.hero.stunned, 'steady', 60); leave(); tally(s, 5, n => 0, play.time, play.time, play); console.log('PASS 30000 at the exit, counted as a skull');
    const o = takes(58, 5); const keeper = w.objects.find(o => o.type === 'shopkeeper'); let spot; for (const d of [2, -2, 3, -3, 1, -1]) { const c = (keeper.x + 8 >> 4) + d, r = keeper.y + 8 >> 4; if (!spot && floor(c, r) && w.kind[(r + 1) * COLS + c] === KIND.shopSmooth) spot = [c * 16 + 8, r * 16 + 8]; } assert(spot, 'a place in the shop');
    had = w.money + w.pendingMoney; place(...spot); for (let i = 0; i < 6; i++) s.frame(); nes.pad = 0x44; until(() => !w.held, 'he lays it down', 20); nes.pad = 0; until(() => o.dead, 'sold in the shop', 40); assert.equal(w.money + w.pendingMoney - had, 30000); assert(w.stats.idols === 1, 'the shop counts it as an idol'); for (let i = 0; i < 40; i++) s.frame();
    console.log('PASS 30000 in the shop'); play.end(); return void console.log(\`\${result.steps} steps compared, \${process.uptime().toFixed(1)} s\`);
  }
  const count = t => w.objects.filter(o => o.type === t && !o.dead).length, free = (c, r) => c > 0 && r > 0 && !(w.map.flags(c, r) & (flags.solid | flags.lethal)) && !/^lava/.test(Object.keys(KIND).find(n => KIND[n] === w.kind[r * COLS + c])) && !w.map.hit(c * 16, r * 16, 16, 16);
  // a bomb of his goes off at x, y, while he stands on a floor nearby
  const seen = (x, y) => w.traps?.some(t => !t.dead && (Math.abs(t.x + 8 - x) < 20 && Math.abs(t.y + 8 - y) < 112 || Math.abs(t.y + 8 - y) < 20 && Math.abs(t.x + 8 - x) < 112));   // by a smash trap
  const blast = (x, y) => {
    let best, least = 1e9; for (let r = 1; r < ROWS - 1; r++) for (let c = 1; c < COLS - 1; c++) { const d = Math.hypot(c * 16 + 8 - x, r * 16 + 8 - y); if (d > 56 && d < least && !seen(c * 16 + 8, r * 16 + 8) && free(c, r) && !free(c, r + 1) && w.map.flags(c, r + 1) & flags.solid) { least = d; best = [c * 16 + 8, r * 16 + 8]; } }
    place(...best); for (let i = 0, still = 0, was; i < 300 && still < 12; i++) { const now = s.word('CAMX') * 1024 + s.word('CAMY'); still = now === was ? still + 1 : 0; was = now; s.frame(); } before(() => { w.mode = 1; s.poke('IG_MODE', 1); w.bombs = 9; s.poke('BOMBS', 9); s.poke('IG_BOMBS', 9); });
    const old = w.objects.filter(o => o.type === 'bomb'); const mine = () => w.objects.find(o => o.type === 'bomb' && !old.includes(o) && !o.held); for (let k = 0; k < 80 && !mine(); k++) { nes.pad = k % 20 < 3 ? 0x44 : 0; s.frame(); } nes.pad = 0; assert(mine(), 'a bomb'); for (let i = 0; i < 4; i++) s.frame();
    before(() => { const o = mine(), i = play.slot(o); Object.assign(o, { x, y, vx: 0, vy: 0, fuse: 2 }); [['OX', x], ['OY', y], ['OVX', 0], ['OVY', 0], ['OTIMER', 2]].forEach(([f, v]) => { s.poke(f + 'L', v & 255, i); s.poke(f + 'H', v >> 8, i); }); });
  };
  // a bomb opens the hidden door to the black market, and he leaves there
  if (ankh === 'market') {
    const near = m => [[1, 0], [-1, 0], [0, -1], [0, 1]].map(([c, r]) => [(m.x >> 4) + c, (m.y >> 4) + r]).find(([c, r]) => free(c, r));
    for (seed = 1; ; seed++) { assert(seed < 200, 'a door with room beside it'); start(6, {}, 0); if (w.market && near(w.market)) break; play.end(); }
    const m = w.market, i = (m.y >> 4) * COLS + (m.x >> 4), [c, r] = near(m); until(() => play.time > 2, 'steps'); blast(c * 16 + 8, r * 16 + 8);
    until(() => w.kind[i] === KIND.exit, 'the door shows', 40); for (let i = 0; i < 60; i++) s.frame(); console.log('PASS seed ' + seed + ': a bomb opens the door');
    place(m.x + 8, m.y + 8); for (let i = 0; i < 20 && w.hero.stunned; i++) s.frame(); leave(); assert.equal(nes.prgRam[0x1EE2] & 2, 2, 'the way to the market');
    onward(6, {}); assert(play.g.flags.blackMarket, 'the black market'); until(() => play.said?.says?.id === Says.ID.market, 'its name', 60); console.log('PASS the black market, its map and its name');
    const keepers = () => w.objects.filter(o => o.type === 'shopkeeper' && !o.dead), press = (pad, n) => { nes.pad = pad; for (let i = 0; i < n; i++) s.frame(); nes.pad = 0; for (let i = 0; i < 8; i++) s.frame(); };
    const grab = o => { place(o.x, o.y); for (let i = 0; i < 40; i++) s.frame(); for (let k = 0; k < 4 && w.hero.held !== o && w.held !== o; k++) press(0x44, 4); assert(w.held === o, o.type + ' in his hands'); };
    const rich = v => before(() => { put3(s, 'MONEY', v); s.set('IG_MONEY', v & 65535); s.set('IG_MONEY_HI', v >> 16); w.money = v; });
    const ankhThing = w.objects.find(o => o.type === 'ankh'); assert.equal(ankhThing.cost, 50000); assert.equal(keepers().length, 7);
    place(ankhThing.x, ankhThing.y); for (let i = 0; i < 40; i++) s.frame(); rich(49999); grab(ankhThing); press(0x20, 4); assert(!w.equipment.ankh && w.money === 49999, 'one coin too few');
    rich(60000); grab(ankhThing); press(0x20, 4); assert(w.equipment.ankh && w.money === 10000 && s.byte('H_GEAR_HI') & 16, 'he has bought the ankh'); console.log('PASS the ankh for 50,000');
    const visited = new Set(); for (const o of w.objects.filter(o => o.cost && !o.dead)) { const room = (o.x - 16) / 160 << 0 | ((o.y - 16) / 128 << 0) << 2; if (visited.has(room)) continue; visited.add(room); place(o.x, o.y); for (let i = 0; i < 50; i++) s.frame(); }
    assert(visited.size >= 5, 'shops visited'); assert.equal(keepers().filter(o => o.angered).length, 0); console.log('PASS ' + visited.size + ' shops visited, nobody angry');
    grab(w.objects.find(o => o.cost && !o.dead)); place(24, 24); for (let i = 0; i < 30; i++) s.frame();
    // scrShopkeeperAnger.gml: the nearest attacks and nothing has a price any more; oShopkeeper.gml:176: the others patrol from their next step on, and attack when they see him
    assert.equal(keepers().filter(o => o.angered).length, 1, 'one angry'); assert(w.thiefLevel > 0 && !w.objects.some(o => o.cost), 'no price left');
    for (const k of keepers()) { place(k.x + 8, k.y + 8); for (let i = 0; i < 12; i++) s.frame(); assert(k.dead || k.status !== 0, 'he still waits for customers'); }
    console.log('PASS a theft: one shopkeeper attacks, nothing has a price, none of the ' + keepers().length + ' waits for customers');
    play.end(); return void console.log(\`\${result.steps} steps compared, \${process.uptime().toFixed(1)} s\`);
  }
  // the hidden door again: a mattock opens it, a freed damsel leaves through it, he follows as a wanted thief; in the market a guard at the exit is the eighth shopkeeper, and he goes on to level 8
  if (ankh === 'doors') {
    const beside = m => [1, -1].find(d => floor((m.x >> 4) + d, m.y >> 4));
    for (seed = 1; ; seed++) { assert(seed < 400, 'a door with a floor beside it and a damsel'); const g = generate(seed, 6, {}); if (!g.flags.marketEntrance && !g.things.some((v, k) => k % 4 === 0 && v === THING.xMarket)) continue; start(6, {}, THING.mattock, 'mattock'); if (w.market && beside(w.market) && !w.flags.lake && w.objects.some(o => o.type === 'damsel')) break; play.end(); }
    const m = w.market, i = (m.y >> 4) * COLS + (m.x >> 4), d = beside(m), lady = w.objects.find(o => o.type === 'damsel'); until(() => play.time > 2, 'steps'); assert.equal(w.held?.type, 'mattock');
    place(m.x + 8 + d * 13, m.y + 8); for (let k = 0; k < 40; k++) s.frame(); for (let k = 0; k < 4 && w.kind[i] !== KIND.exit; k++) { nes.pad = d > 0 ? 2 : 1; for (let n = 0; n < 4; n++) s.frame(); nes.pad = 0x40; for (let n = 0; n < 4; n++) s.frame(); nes.pad = 0; for (let n = 0; n < 50; n++) s.frame(); }
    assert.equal(w.kind[i], KIND.exit, 'the mattock opens the door'); console.log('PASS seed ' + seed + ': a mattock opens the door');
    place(lady.x, lady.y - 8); until(() => play.slot(lady) !== undefined, 'she is awake', 90); for (let k = 0; k < 20; k++) s.frame(); assert(lady.hp > 0 && !w.rescued, 'she lives');
    place(m.x + 8 + d * 20, m.y + 8); before(() => { const n = play.slot(lady); Object.assign(lady, { x: m.x + 8, y: m.y + 8, vx: 0, vy: 0, status: 0, counter: 50 }); [['OX', lady.x], ['OY', lady.y], ['OVX', 0], ['OVY', 0]].forEach(([f, v]) => { s.poke(f + 'L', v & 255, n); s.poke(f + 'H', v >> 8, n); }); s.poke('OSTATUS', s.byte('OSTATUS', n), n); });
    until(() => w.rescued === 1, 'she leaves', 12); assert(lady.x === m.x + 8 && lady.y === m.y + 8 && w.hero.x >> 4 !== m.x >> 4); for (let k = 0; k < 60; k++) s.frame(); console.log('PASS a freed damsel leaves through it, he stands beside it');
    before(() => { w.thiefLevel = 3; s.poke('IG_THIEF', 3); }); place(m.x + 8, m.y + 8); for (let k = 0; k < 20; k++) s.frame(); leave(); s.poke('WANTED', w.thiefLevel);
    onward(6, {}); assert(play.g.flags.blackMarket, 'the black market'); const keepers = () => w.objects.filter(o => o.type === 'shopkeeper' && !o.dead); until(() => play.time > 2, 'steps'); assert.equal(keepers().length, 8);
    for (const k of keepers()) { place(k.x + 8, k.y + 8); for (let n = 0; n < 24; n++) s.frame(); } console.log('PASS wanted: the guard at the exit is the eighth shopkeeper, all of them met');
    place(w.exit.x, w.exit.y); until(() => { if (w.hero.stunned || w.hero.whipping) place(w.exit.x, w.exit.y); return !w.hero.stunned && w.hero.x >> 4 === w.exit.x >> 4; }, 'steady', 200);
    for (let n = 0; n < 12 && !w.exited; n++) { place(w.exit.x, w.exit.y); nes.pad = 8; for (let k = 0; k < 10 && !w.exited; k++) s.frame(); nes.pad = 0; }   // the guard may throw him off the door
    leave(); onward(7, {}); assert(!play.g.flags.blackMarket && w.level === 8); until(() => play.time > 20, 'steps'); console.log('PASS from the market to level 8');
    play.end(); return void console.log(\`\${result.steps} steps compared, \${process.uptime().toFixed(1)} s\`);
  }
  // AREAS=all [SHOP=dark or monkey] node player/test/game-areas.js shops: he walks around shops in dark levels, whose lamps light all prices; a monkey throws goods, oMonkey.gml 377-403.
  // One that flies into the shopkeeper makes him attack, so that nothing has a price any more, oItem.gml 342. SEEDS=[[level,seed],..]: other shops for the monkey
  if (ankh === 'shops') {
    const goods = () => w.objects.filter(o => o.cost > 0 && !o.dead && !isMob(o)), put16 = (n, f, v) => { s.poke(f + 'L', v & 255, n); s.poke(f + 'H', v >> 8 & 255, n); };
    const shopOf = () => w.objects.find(o => o.type === 'shopkeeper'), only = process.env.SHOP;
    if (only !== 'monkey') for (const [level, n] of [[6, 15], [7, 63], [8, 43], [8, 263], [14, 236]]) {
      seed = n; start(level, {}, 0); assert(play.g.flags.dark && play.g.flags.shop, 'a dark level with a shop'); until(() => play.time > 2, 'steps');
      const k = shopOf(), R = k.y + 8 >> 4, C = k.x + 8 >> 4, spots = []; for (let r = R - 6; r < R + 7; r++) for (let c = C - 13; c < C + 14; c++) if (floor(c, r)) spots.push([c, r]); let lit = 0, dark = 0;
      for (const [c, r] of spots.filter((c, i) => i % 4 === 0)) { place(c * 16 + 8, r * 16 + 8); for (let i = 0; i < 24; i++) s.frame(); const at = s.light(), all = goods().filter(o => o.x > play.x && o.x < play.x + 256 && o.y > play.y && o.y < play.y + 200), n = all.filter(o => at(o.x >> 3, o.y >> 3)).length; lit += n; dark += all.length - n; }
      assert(lit + dark, 'no prices seen'); console.log('PASS level ' + level + ' seed ' + seed + ' ' + play.g.flags.shop + ': ' + spots.length + ' places, prices in the light ' + lit + ', in the dark ' + dark); play.end();
    }
    if (only !== 'dark') { const kinds = {};
      for (const [level, n] of (process.env.SEEDS ? JSON.parse(process.env.SEEDS) : [[5, 16], [5, 120], [5, 178], [6, 4], [6, 265], [7, 190]])) {
        seed = n; start(level, {}, 0); until(() => play.time > 2, 'steps'); const thief = play.mobs().find(o => o.type === 'monkey'); if (!thief || !goods().length) { console.log('no monkey or goods in ' + n); play.end(); continue; }
        const k = shopOf(), base = goods(); let angry = false;
        { let best, least = 1e9; for (let r = 2; r < ROWS - 2; r++) for (let c = 2; c < COLS - 2; c++) { const d = Math.hypot(c * 16 - thief.x, r * 16 - thief.y); if (d > 70 && d < least && floor(c, r)) { least = d; best = [c * 16 + 8, r * 16 + 8]; } } place(...best); } until(() => play.slot(thief) !== undefined, 'the monkey awake', 90);
        for (const o of base) { if (o.dead || angry || kinds[o.type]) continue;
          const c = o.x >> 4, r = o.y >> 4, stand = [5, -5, 6, -6, 4, -4].map(d => c + d).find(c => floor(c, r)); if (!stand) continue;
          place(stand * 16 + 8, r * 16 + 8); for (let i = 0; i < 12; i++) s.frame(); if (o.dead || !o.cost || thief.dead) continue;
          before(() => { const i = play.slot(thief); if (i === undefined) return; Object.assign(thief, { x: o.x - 8, y: o.y - 9, vx: 0, vy: 0 }); put16(i, 'OX', thief.x); put16(i, 'OY', thief.y); put16(i, 'OVX', 0); put16(i, 'OVY', 0); s.poke('OSTATUS', s.byte('OSTATUS', i) | 2, i); });
          const was = [o.x, o.y]; let flew = false; for (let i = 0; i < 260 && !flew; i++) { s.frame(); flew = !o.held && Math.abs(o.vx) + Math.abs(o.vy) > 400; }
          if (flew) { kinds[o.type] = (kinds[o.type] ?? 0) + 1; for (let i = 0; i < 90; i++) s.frame(); angry = !!w.thiefLevel; console.log('     level ' + level + ' seed ' + seed + ': ' + o.type + ' from ' + was + ' to ' + [o.x, o.y] + ', price ' + o.cost + (angry ? ', the shopkeeper is angry' : '')); }
        }
        play.end();
      }
      assert(Object.keys(kinds).length > 3, 'too few kinds thrown'); console.log('PASS thrown by a monkey: ' + JSON.stringify(kinds)); }
    return void console.log(\`\${result.steps} steps compared, \${result.pictures} pictures, \${process.uptime().toFixed(1)} s\`);
  }
  // an idol and a damsel in his hands at the open door of the black market: both count as at any other way out
  if (ankh === 'second-door') {
    const near = m => [[1, 0], [-1, 0], [0, -1], [0, 1]].map(([c, r]) => [(m.x >> 4) + c, (m.y >> 4) + r]).find(([c, r]) => free(c, r));
    for (seed = 1; ; seed++) { assert(seed < 200, 'a door with room beside it, and a damsel'); if (!Array.from(generate(seed, 6, {}).things).some((v, k) => k % 4 === 0 && v === THING.damsel)) continue; start(6, {}, THING.goldIdol, 'goldIdol'); if (w.market && near(w.market)) break; play.end(); }
    const m = w.market, i = (m.y >> 4) * COLS + (m.x >> 4), [c, r] = near(m), idol = w.held, lady = w.objects.find(o => o.type === 'damsel'); assert.equal(idol?.type, 'goldIdol'); until(() => play.time > 2, 'steps');
    const lays = () => { until(() => !w.hero.stunned, 'steady', 90); nes.pad = 4; for (let k = 0; k < 12; k++) s.frame(); nes.pad = 0x44; until(() => !w.held, 'he lays it down', 12); nes.pad = 0; for (let k = 0; k < 20; k++) s.frame(); };
    const grab = (o, dy) => { for (let k = 0; k < 6 && w.held !== o; k++) { place(o.x, o.y + dy); for (let n = 0; n < 16; n++) s.frame(); nes.pad = 0x44; for (let n = 0; n < 5; n++) s.frame(); nes.pad = 0; for (let n = 0; n < 8; n++) s.frame(); } assert(w.held === o, o.type + ' in his hands'); };
    lays(); blast(c * 16 + 8, r * 16 + 8); until(() => w.kind[i] === KIND.exit, 'the door shows', 40); for (let k = 0; k < 60; k++) s.frame(); before(() => { w.mode = 0; s.poke('IG_MODE', 0); }); console.log('PASS seed ' + seed + ': the door is open');
    grab(idol, -4); let had = w.money + w.pendingMoney; place(m.x + 8, m.y + 8); until(() => !w.held, 'the idol is sold', 12); assert.equal(w.money + w.pendingMoney - had, 10000); assert.equal(w.stats.idols, 1); for (let k = 0; k < 40; k++) s.frame(); console.log('PASS 10000 for the idol at the market door');
    place(lady.x, lady.y - 8); until(() => play.slot(lady) !== undefined, 'she is awake', 90); assert(lady.hp > 0); grab(lady, 0); place(m.x + 8, m.y + 8); until(() => w.rescued === 1, 'she leaves', 12); for (let k = 0; k < 30; k++) s.frame(); console.log('PASS a damsel in his hands leaves there');
    until(() => !w.hero.stunned, 'steady', 90); leave(); assert.equal(nes.prgRam[0x1EE2] & 2, 2, 'the way to the market'); tally(s, 6, n => 0, play.time, play.time, play); return void console.log(\`\${result.steps} steps compared, \${process.uptime().toFixed(1)} s\`);
  }
  // the Udjat eye near the black market's door: he waits at three places, each step's icon and every picture as in the reference
  if (ankh === 'eye') {
    start(6, {}, 0); assert(w.market, 'the way to the market'); until(() => play.time > 2, 'steps');
    before(() => { w.equipment.udjatEye = true; s.poke('H_GEAR_HI', s.byte('H_GEAR_HI') | 8); s.set('TALKGEAR', s.word('H_GEAR_LO')); play.says.has(); });
    const m = w.market, away = (c, r) => Math.hypot(c * 16 - m.x, r * 16 - m.y), spots = []; for (let r = 1; r < ROWS - 1; r++) for (let c = 1; c < COLS - 1; c++) if (floor(c, r)) spots.push([c, r]);
    for (const d of [20, 60, 130, 400]) { const [c, r] = spots.sort((a, b) => Math.abs(away(...a) - d) - Math.abs(away(...b) - d))[0]; place(c * 16 + 8, r * 16 + 8); const were = w.eyeBlinks ?? 0; let sounds = 0; for (let i = 0; i < 240; i++) { const n = play.time; s.frame(); if (play.time !== n) { assert.equal(s.byte('HUD_RELICS') & 1, +!!w.udjatBlink, 'the eye at step ' + play.time); sounds += s.byte('OLDNOISE') > 52; } }
      const n = (w.eyeBlinks ?? 0) - were; assert(d === 400 ? n < 2 && !w.udjatBlink : n > 0, d + ' away: blinks ' + n); console.log('PASS ' + Math.round(away(c, r)) + ' from the door: ' + n + ' blinks in 240 frames, ' + sounds + ' sounds'); }
    play.end(); return void console.log(\`\${result.steps} steps compared, \${process.uptime().toFixed(1)} s\`);
  }
  // who throws him, or a turn over a ledge, lifts the idol in his hands by 8 first
  if (ankh === 'idol') {
    const lifts = (name, go, right) => { const o = w.held; assert.equal(o?.type, 'goldIdol'); let seen; const { step } = w; w.step = pad => { const y = o.y, held = w.held === o; step(pad); if (held && !w.held) seen = [y, o.y, right()]; }; go(); until(() => seen, name, 90); for (let i = 0; i < 20; i++) s.frame(); play.end(); assert(seen[2], name + ': he let go for another reason'); console.log('PASS ' + name + ', idol from ' + seen[0] + ' to ' + seen[1]); };
    const thrown = (type, level, status) => { let o; for (seed = 1; seed < 30 && !o; seed++) if (Array.from(generate(seed, level, {}).things).some((t, i) => i % 4 === 0 && t === THING[type])) { start(level, {}, THING.goldIdol, 'goldIdol'); o = play.mobs().find(o => o.type === type); if (!o) play.end(); }
      assert(o, type); until(() => play.time > 2, 'steps'); const near = [32, -32, 48, -48, 0].find(d => room(o.x + 8 + d >> 4, o.y + 8 >> 4)); place((o.x + 8 + near & ~15) + 8, o.y + 8); until(() => play.slot(o) !== undefined && o.active, type + ' awake', 60);
      lifts(type + ' throws him', () => { before(() => { const i = play.slot(o); if (type === 'shopkeeper') { let to, least = 1e9; for (let r = 2; r < ROWS - 2; r++) for (let c = 2; c < COLS - 2; c++) { const d = Math.hypot(c * 16 - o.x, r * 16 - o.y); if (d < least && floor(c, r) && room(c, r - 1) && room(c + 1, r)) { least = d; to = [c * 16, r * 16]; } } Object.assign(o, { x: to[0], y: to[1], vx: 0, vy: 0 }); [['OX', to[0]], ['OY', to[1]], ['OVX', 0], ['OVY', 0]].forEach(([f, v]) => { s.poke(f + 'L', v & 255, i); s.poke(f + 'H', v >> 8, i); }); s.poke('OSTATUS', s.byte('OSTATUS', i) | 2, i); o.status = 2; o.counter = 0; s.poke('OXF', 2, i); s.poke('OTIMERL', 0, i); o.firing = 30; s.poke('MKFIRE', 30, s.byte('OEXTRA', i) >> 3 & 7); /* he has just fired: with a loaded gun he shoots before he throws, oShopkeeper.gml 423-463 */ } w.hero.invincible = 0; s.set('H_INVINCIBLE', 0); }); place(o.x + 12, o.y + 8); }, () => o.status === 3 && w.hero.stunned); };
    thrown('yeti', 10); thrown('hawkman', 13); thrown('shopkeeper', 6);
    seed = 2; start(6, {}, THING.goldIdol, 'goldIdol'); until(() => play.time > 2, 'steps'); let at; for (let r = 3; r < ROWS - 5 && !at; r++) for (let c = 3; c < COLS - 3 && !at; c++) if (floor(c, r) && floor(c + 1, r) && [0, 1, 2].every(k => room(c - 1, r + k)) && room(c - 1, r - 1) && room(c, r - 1)) at = [c, r]; assert(at, 'a ledge');
    lifts('over a ledge', () => { place(at[0] * 16 + 6, at[1] * 16 + 8); for (let i = 0; i < 20; i++) s.frame(); nes.pad = 2; for (let i = 0; i < 2; i++) s.frame(); nes.pad = 4; for (let i = 0; i < 12; i++) s.frame(); nes.pad = 6; }, () => w.hero.state === 24); nes.pad = 0;
    return void console.log(\`\${result.steps} steps compared, \${process.uptime().toFixed(1)} s\`);
  }
  // push blocks and ropes in the lava of levels 13-15
  if (ankh === 'lava') {
    const lava = i => w.kind[i] === KIND.lava || w.kind[i] === KIND.lavaTop, tops = () => [...w.kind.keys()].filter(i => w.kind[i] === KIND.lavaTop && [1, 2, 3, 4].every(k => room(i % COLS, (i / COLS | 0) - k))), pools = () => { const all = tops(), at = all[0]; return all.find(i => Math.abs(i % COLS - at % COLS) > 2 && all.includes(i + 1) && [5, 6].every(k => room(i % COLS + 1, (i / COLS | 0) - k))); }; let block;
    for (seed = Number(process.argv[3] ?? 1); seed < 200; seed++) { const g = generate(seed, 13 + seed % 3, {}), n = Array.from(g.kind); if (n.includes(KIND.pushBlock) && n.filter(k => k === KIND.lavaTop).length > 6) { start(13 + seed % 3, {}, 0); if (pools()) break; play.end(); } }
    until(() => play.time > 2, 'steps'); const top = tops()[0], X = top % COLS * 16, Y = (top / COLS | 0) * 16, list = w.map.blocks.filter(b => b.type === 'pushBlock'), n = list.findIndex(b => b.type === 'pushBlock'); block = list[n]; assert(block, 'a push block');
    place(X + 8, Y - 60); before(() => { Object.assign(block, { x: X, y: Y - 18, vy: 0 }); [X & 255, X >> 8, Y - 18 & 255, Y - 18 >> 8].forEach((v, i) => s.poke('H_BLOCKS', v, 4 * n + i)); s.poke('BOLDX', X + 1 & 255, n); }); s.frame(); s.frame(); place(X + 8, Y - 44);
    until(() => w.kind[(block.y + 14 >> 4) * COLS + (block.x + 8 >> 4)] === KIND.lavaTop && block.y + 14 & 15, 'it reaches the lava', 60); const from = block.y; let on = 0; for (let i = 0; i < 260; i++) { s.frame(); on += w.hero.y === block.y - 8; if (i === 130) globalThis.shoot?.(s); }
    assert(on > 60 && !w.hero.dead, 'he stands on it, ' + on); console.log('PASS a push block floats with him on it: ' + (block.y - from) + ' lines in 260 frames, he stood ' + on);
    // a rope into the lava: it burns from its end up, and he, who climbs it, falls. It comes down in the column beside his
    const far = pools(), x = far % COLS * 16 + 8, y = (far / COLS | 0) * 16; before(() => { w.ropes = 5; s.poke('ROPES', 5); s.poke('IG_ROPES', 5); });
    w.hero.facing < 0 && (place(x, y - 48), nes.pad = 1, s.frame(), s.frame(), s.frame()); place(x - 8, y - 72); nes.pad = 0x24; s.frame(); s.frame(); nes.pad = 0xA4; for (let i = 0; i < 40 && !w.objects.some(o => o.type === 'ropeTop'); i++) { s.frame(); if (w.hero.y > y - 32) place(x - 8, y - 72); } nes.pad = 0; assert(w.objects.some(o => o.type === 'ropeTop'), 'a rope'); const rope = w.objects.find(o => o.type === 'ropeTop'); let most = 0, climbed = 0; place(rope.x, y - 48);
    for (let i = 0; i < 400 && !(most && !rope.count); i++) { nes.pad = 8; s.frame(); most = Math.max(most, rope.count); climbed += w.hero.state === 14; if (w.hero.y > y - 24 && w.hero.state !== 14) place(rope.x, y - 48); if (climbed === 120) globalThis.shoot?.(s); }
    nes.pad = 0; assert(most > 2 && rope.count === 0 && !rope.dead, 'it burns down to its hook: ' + most + ' to ' + rope.count); assert(climbed > 5, 'he climbed'); place(w.entrance.x, w.entrance.y); for (let i = 0; i < 10; i++) s.frame(); play.end();
    return void console.log(\`PASS a rope of \${most} pieces burns down to its hook, he climbed it for \${climbed} frames
seed \${seed}, level \${13 + seed % 3}: \${result.steps} steps compared, \${process.uptime().toFixed(1)} s\`);
  }
  // the sceptre: waves among the creatures of levels 13-15, every step and picture as in the reference
  if (ankh === 'sceptre') {
    let waves = 0, struck = 0, heard = 0; seed = Number(process.argv[3] ?? 1); start(13 + seed % 3, {}, 253, 'sceptre'); until(() => play.time > 2, 'steps');
    const spawn = w.spawn; w.spawn = (t, ...a) => { if (t === 'psychicWaveP') waves++; return spawn(t, ...a); };
    const spots = []; for (let r = 2; r < ROWS - 2; r++) for (let c = 2; c < COLS - 2; c++) if (floor(c, r)) spots.push([c, r]);
    const foes = play.mobs().filter(o => ['hawkman', 'tombLord', 'caveman'].includes(o.type) && !o.dead); assert(foes.length, 'nobody is there');
    for (const o of foes.slice(0, 3)) { const hp = o.hp, [c, r] = spots.sort((a, b) => Math.abs(Math.hypot(a[0] * 16 - o.x, a[1] * 16 - o.y) - 60) - Math.abs(Math.hypot(b[0] * 16 - o.x, b[1] * 16 - o.y) - 60))[0]; if (w.held?.type !== 'sceptre') break; place(c * 16 + 8, r * 16 + 8);
      for (let i = 0; i < 160; i++) { nes.pad = i % 60 < 5 ? 0x40 : 0; const n = waves; s.frame(); if (waves > n) heard += s.byte('OLDNOISE') === 48; } nes.pad = 0; struck += o.dead || o.hp < hp; }
    if (w.held?.type === 'sceptre') { until(() => !w.hero.stunned, 'steady', 60); const n = waves; nes.pad = 4; for (let i = 0; i < 12; i++) s.frame(); nes.pad = 0x44; until(() => !w.held, 'he lays it down', 12); nes.pad = 0; for (let i = 0; i < 20; i++) s.frame(); assert.equal(waves, n, 'no wave while he ducks'); }
    play.end(); assert(waves, 'no wave'); assert(heard, 'its sound'); return void console.log(\`PASS level \${13 + seed % 3}: \${waves} waves, \${struck} creatures struck; \${result.steps} steps compared, \${process.uptime().toFixed(1)} s\`);
  }
  // a caveman inside a wall, standing and stunned: he is gone, and nobody's kill
  if (ankh === 'walled') {
    for (const lies of [false, true]) {
      let o; for (seed = Number(process.argv[3] ?? 1); !o; seed++) if (Array.from(generate(seed, 13, {}).things).some((t, i) => i % 4 === 0 && t === THING.caveman)) { start(13, {}, 0); o = play.mobs().find(o => o.type === 'caveman'); if (!o) play.end(); }
      until(() => play.time > 2, 'steps'); const near = [40, -24, 56, -40].find(d => room(o.x + d >> 4, o.y >> 4)); assert(near !== undefined, 'room beside him'); place((o.x + near & ~15) + 8, o.y + 8); until(() => play.slot(o) !== undefined && o.active, 'he is awake', 60);
      const kills = w.stats.kills; before(() => { const i = play.slot(o), c = o.x >> 4, r = Array.from({ length: 6 }, (_, k) => (o.y >> 4) + k).find(r => play.g.kind[r * COLS + c] === KIND.brick); assert(r, 'a wall below him'); o.x = c * 16; o.y = r * 16; o.vy = 0; s.poke('OXL', o.x & 255, i); s.poke('OXH', o.x >> 8, i); s.poke('OYL', o.y & 255, i); s.poke('OYH', o.y >> 8, i); s.poke('OVYL', 0, i); s.poke('OVYH', 0, i); s.poke('MDIRTY', 1);
        if (lies) { o.status = 98; o.counter = 100; s.poke('OXF', 98, i); s.poke('OTIMERL', 100, i); } });
      let cry = false; until(() => { cry ||= s.byte('OLDNOISE') === 20; return o.dead; }, 'he is gone', 6); assert(cry || s.byte('OLDNOISE') === 20, 'his cry'); for (let i = 0; i < 60; i++) s.frame(); assert.equal(w.stats.kills, kills); play.end();
    }
    return void console.log(\`PASS a caveman in a wall is gone; \${result.steps} steps compared, \${process.uptime().toFixed(1)} s\`);
  }
  // more sounds. blows: machete, mattock, sacrifice, hawkman; burns: magma, and a tree that falls without a crunch
  if (/^(blows|burns)$/.test(ankh)) {
    const heard = new Set(), cues = [];
    const enters = (level, carry, name) => { start(level, {}, carry, name); heard.clear(); const { frame } = s; s.frame = (...a) => { const r = frame(...a); heard.add(s.byte('OLDNOISE')); return r; }; until(() => play.time > 2, 'steps'); };
    const hears = (n, name, limit = 120) => { until(() => heard.has(n), name, limit); cues.push(name); console.log('PASS ' + name); };
    const safe = () => before(() => { w.hero.invincible = 250; s.set('H_INVINCIBLE', 250); }), mobs = t => play.mobs().filter(o => o.type === t && !o.dead);
    const beside = (o, d) => { const spots = []; for (let r = 1; r < ROWS - 1; r++) for (let c = 1; c < COLS - 1; c++) if (floor(c, r)) spots.push([c * 16 + 8, r * 16 + 8]); const far = ([x, y]) => Math.abs(Math.abs(x - o.x - 8) - d) + 3 * Math.abs(y - o.y - 8); place(...spots.sort((a, b) => far(a) - far(b))[0]); until(() => play.slot(o) !== undefined && o.active, o.type + ' awake', 60); };
    const having = (level, t) => { for (; seed < 60; seed++) if (Array.from(generate(seed, level, {}).things).some((k, i) => i % 4 === 0 && k === THING[t])) return; assert(0, 'no ' + t); };
    const move = (o, x, y) => { const i = play.slot(o), d = o.type === 'magma' ? 8 : 0; /* its middle there, its corner here */ Object.assign(o, { x, y, vx: 0, vy: 0 }); [['OX', x - d], ['OY', y - d], ['OVX', 0], ['OVY', 0]].forEach(([f, v]) => { s.poke(f + 'L', v & 255, i); s.poke(f + 'H', v >> 8, i); }); s.poke('OSTATUS', s.byte('OSTATUS', i) | 2, i); /* its cells are not known any more */ };
    let o;
    if (ankh === 'blows') {
    for (const name of ['machete', 'mattock']) {
      seed = 1; having(2, 'caveman'); enters(2, THING[name], name); assert.equal(w.held?.type, name); const o = mobs('caveman')[0]; beside(o, 20); safe(); heard.clear(); const hp = o.hp;
      for (let i = 0; i < 160 && !heard.has(8); i++) { const k = i % 40, to = w.hero.x < o.x + 8 ? 1 : 2; nes.pad = k < 5 ? to : k < 10 ? to | 0x40 : 0; s.frame(); } nes.pad = 0; until(() => o.dead || o.hp < hp, 'it hurts him', 6); hears(8, name + ' meets a caveman', 1); play.end();
    }
    seed = 249; enters(2, 0); const cell = w.kind.indexOf(KIND.sacAltarLeft), ax = cell % COLS * 16, ay = (cell / COLS | 0) * 16; place(ax + 56, ay + 8); const victim = play.mobs().find(o => o.source === 28); until(() => play.slot(victim) !== undefined, 'the victim wakes');
    before(() => { const i = play.slot(victim); move(victim, ax, ay - 16); Object.assign(victim, { status: 98, counter: 120 }); s.poke('OXF', 98, i); s.poke('OTIMERL', 120, i); }); heard.clear(); until(() => w.stats.sacrifices === 1, 'sacrificed'); hears(14, 'Kali takes a sacrifice', 4); play.end();
    seed = 1; having(13, 'hawkman'); enters(13, 0); o = mobs('hawkman')[0]; beside(o, 32); heard.clear(); before(() => { w.hero.invincible = 0; s.set('H_INVINCIBLE', 0); }); for (let k = 0; k < 8 && !w.hero.stunned; k++) { place(o.x + 8, o.y + 8); for (let i = 0; i < 20 && !w.hero.stunned; i++) s.frame(); } assert(w.hero.stunned, 'he is thrown'); for (let i = 0; i < 4; i++) s.frame(); assert(!heard.has(8), 'a throw is silent');
    safe(); heard.clear(); before(() => { o.hp = 0; s.poke('OHP', 0, play.slot(o)); }); hears(20, 'hawkman dies'); play.end();
    } else {
    const lavas = () => [...w.kind.keys()].filter(i => w.kind[i] === KIND.lavaSpurt), foe = () => mobs('caveman').concat(mobs('hawkman')).find(o => lavas().some(i => Math.hypot(i % COLS * 16 - o.x, (i / COLS | 0) * 16 - o.y) < 90));
    for (seed = 3; ; seed++) { assert(seed < 60, 'a creature near lava'); const g = generate(seed, 14, {}); if (!Array.from(g.kind).includes(KIND.lavaSpurt)) continue; enters(14, 0); if (foe()) break; play.end(); }
    o = foe(); beside(o, 48); safe(); const magma = () => w.objects.find(m => m.type === 'magma' && !m.dead && play.slot(m) !== undefined); for (let k = 0; k < 6 && !magma(); k++) { safe(); for (let i = 0; i < 50 && !magma(); i++) { before(() => w.spurts.forEach((q, n) => { q.left = 0; nes.prgRam[0x70C0 + n] = nes.prgRam[0x7100 + n] = 0; })); s.frame(); } } assert(magma(), 'magma'); safe(); assert(!o.dead && o.status !== 98, 'the creature stands'); heard.clear(); before(() => { const m = magma(); assert(m, 'magma stays'); move(m, o.x + 8, o.y + 8); }); hears(41, 'magma sets a creature on fire', 6); play.end();
    const trees = () => [...w.kind.keys()].filter(i => w.kind[i] === KIND.tree), side = () => trees().filter(i => w.kind[i + COLS] !== KIND.tree).flatMap(i => [i - 1, i + 1]).map(i => [i % COLS, i / COLS | 0]).filter(([c, r]) => floor(c, r)).map(([c, r]) => [c * 16 + 8, r * 16 + 8])[0]; for (seed = 1; ; seed++) { assert(seed < 60, 'a tree'); if (!Array.from(generate(seed, 6, {}).kind).includes(KIND.tree)) continue; enters(6, 0); if (side()) break; play.end(); }
    const all = trees().length; blast(...side()); until(() => trees().length < all, 'the tree breaks', 60); const first = trees().length; for (let i = 0; i < 90; i++) s.frame(); console.log('tree cells ' + all + ', ' + first + ', ' + trees().length); assert(!heard.has(34), 'a crunch in the jungle'); play.end(); console.log('PASS a tree falls without a crunch');
    }
    return void console.log(\`\${result.steps} steps compared, \${process.uptime().toFixed(1)} s\`);
  }
  // gold and gems fall through creatures, the idol and a rock hurt them
  if (ankh === 'treasure') {
    const types = { diamond: 242, goldChunk: 231, rubyBig: 19, goldIdol: 23, rock: 9 };
    for (const [type, number] of Object.entries(types)) {
      let o; for (seed = 1; seed < 20 && !o; seed++) if (Array.from(generate(seed, 2, {}).things).some((t, i) => i % 4 === 0 && t === THING.caveman)) { start(2, {}, 9, 'rock'); o = play.mobs().find(o => o.type === 'caveman' && !o.held && room(o.x + 8 >> 4, o.y - 12 >> 4)); if (!o) play.end(); }
      assert(o, 'a caveman'); until(() => play.time > 2, 'steps'); const spots = []; for (let r = 1; r < ROWS - 1; r++) for (let c = 1; c < COLS - 1; c++) if (floor(c, r)) spots.push([c * 16 + 8, r * 16 + 8]); const far = ([x, y]) => Math.abs(Math.hypot(x - o.x - 8, 2 * (y - o.y - 8)) - 56); place(...spots.sort((a, b) => far(a) - far(b))[0]); before(() => { w.hero.invincible = 250; s.set('H_INVINCIBLE', 250); });
      until(() => play.slot(o) !== undefined && o.active, 'he is awake', 60); const t = w.held; assert.equal(t?.type, 'rock'); nes.pad = 0x40; until(() => !w.held, 'thrown', 12); nes.pad = 0;
      let hp, heard = 0, met = 0; before(() => { const i = play.slot(t); hp = o.hp; Object.assign(t, { type, x: o.x + 8, y: o.y - 6, vx: 0, vy: 700, .../rock|Idol/.test(type) ? {} : { value: 5000 } }); s.poke('OTYPE', number, i); [['OX', o.x + 8], ['OY', o.y - 6], ['OVX', 0], ['OVY', 700]].forEach(([f, v]) => { s.poke(f + 'L', v & 255, i); s.poke(f + 'H', v >> 8, i); }); });
      for (let i = 0; i < 24; i++) { s.frame(); heard |= s.byte('OLDNOISE') === 8; met |= Math.abs(t.x - o.x - 8) < 8 && Math.abs(t.y - o.y - 8) < 8; } play.end();
      const hurts = /goldIdol|rock/.test(type); assert(met, type + ' never met him'); assert.equal(o.hp < hp, hurts, type + ': lives ' + hp + ' to ' + o.hp); assert.equal(!!heard, hurts, type + ': the sound'); console.log('PASS ' + type + (hurts ? ' hurts a caveman' : ' falls through a caveman, without a sound'));
    }
    return void console.log(\`\${result.steps} steps compared, \${process.uptime().toFixed(1)} s\`);
  }
  // what is heard and said in a yeti king's cave and an alien ship: every step and picture as in the reference, the sounds as the original's objects play them
  if (ankh === 'ice-sounds') {
    const heard = new Set(), ever = new Set(), cues = [], moai = { madeMoai: true };
    const enters = (n, flag) => { seed = n; start(9, moai, 0); assert(play.g.flags[flag], flag); const { frame } = s; s.frame = (...a) => { const r = frame(...a); heard.add(s.byte('OLDNOISE')); ever.add(s.byte('OLDNOISE')); return r; }; until(() => play.time > 2, 'steps'); };
    const says = id => { until(() => play.said?.says?.id === id, 'its words', 80); console.log('PASS ' + Says.textOf({ id, n: 0 }, seed).map(l => l.trim()).join(' ')); };
    const hears = (n, name, limit = 120) => { until(() => heard.has(n), name, limit); cues.push(name); };
    const safe = () => before(() => { w.hero.invincible = 250; s.set('H_INVINCIBLE', 250); });
    const spots = () => { const l = []; for (let r = 2; r < ROWS - 2; r++) for (let c = 2; c < COLS - 2; c++) if (floor(c, r) && room(c, r - 1)) l.push([c, r]); return l; };
    const beside = (o, dx, dy = 0) => { const far = ([c, r]) => Math.min(...[1, -1].map(k => Math.hypot(c * 16 + 8 - (o.x + 8 + k * dx), 3 * (r * 16 + 8 - (o.y + 8 + dy))))); const [c, r] = spots().sort((a, b) => far(a) - far(b))[0]; place(c * 16 + 8, r * 16 + 8); safe(); until(() => play.slot(o) !== undefined && o.active, o.type + ' awake', 60); };
    const all = t => play.mobs().filter(o => o.type === t && !o.dead), lone = t => all(t).sort((a, b) => (a.y - b.y) || a.x - b.x)[0];
    const falls = o => { heard.clear(); before(() => { o.hp = 0; s.poke('OHP', 0, play.slot(o)); }); };
    enters(6, 'yetiLair'); says(Says.ID.fur);
    const at = w.kind.indexOf(KIND.springTrap); heard.clear(); place(at % COLS * 16 + 8, (at / COLS | 0) * 16 + 8); safe(); hears(37, 'spring'); assert(!heard.has(8), 'a spring is no blow'); for (let i = 0; i < 60; i++) s.frame();
    const close = o => Math.min(...spots().map(([c, r]) => Math.abs(Math.abs(c * 16 - o.x) - 20) + 9 * Math.abs(r * 16 - o.y))); let o = all('yeti').sort((a, b) => close(a) - close(b))[0]; beside(o, 20); heard.clear(); for (let i = 0; i < 90 && !heard.has(8); i++) { const k = i % 30, to = w.hero.x < o.x + 8 ? 1 : 2; nes.pad = k < 3 ? to : k < 6 ? to | 0x40 : 0; s.frame(); } nes.pad = 0; hears(8, 'whip meets a yeti', 1); beside(o, 40); falls(o); hears(20, 'yeti dies');
    o = lone('yetiKing'); heard.clear(); beside(o, 64); hears(49, 'yeti king yells', 200);
    const under = o => Math.min(...spots().filter(([c, r]) => r * 16 > o.y + 24 && r * 16 < o.y + 80).map(([c]) => Math.abs(c * 16 - o.x))); o = all('ufo').sort((a, b) => under(a) - under(b))[0]; heard.clear(); beside(o, 0, 48); until(() => ever.has(45), 'ufo sees him', 200); cues.push('ufo sees him'); /* perhaps from afar, a while ago */ safe(); hears(46, 'its ray is charged', 400); hears(47, 'ray'); hears(14, 'ray bursts'); play.end();
    enters(31, 'alienCraft'); says(Says.ID.psychic);
    o = lone('alienBoss'); heard.clear(); beside(o, 48); before(() => { w.hero.invincible = 0; s.set('H_INVINCIBLE', 0); }); hears(48, 'boss sends a wave', 200); safe(); falls(o); hears(14, 'emitter bursts', 200); play.end(); assert(!ever.has(34), 'nothing crunches here');
    return void console.log(\`PASS heard: \${cues.join(', ')}; \${result.steps} steps compared, \${process.uptime().toFixed(1)} s\`);
  }
  // a tomb lord dies on level 13 and leaves the sceptre, which he takes: every step and picture as in the reference
  if (ankh === 'tomb-lord') {
    let o; for (seed = Number(process.argv[3] ?? 1); !o; seed++) if (Array.from(generate(seed, 13, {}).things).some((t, i) => i % 4 === 0 && t === THING.tombLord)) { start(13, {}, 0); o = play.mobs().find(o => o.type === 'tombLord'); if (!o) play.end(); }
    until(() => play.time > 2, 'steps'); const near = [40, -24, 56, -40].find(d => room(o.x + d >> 4, o.y + 24 >> 4)); assert(near !== undefined, 'room beside him'); place((o.x + near & ~15) + 8, o.y + 24); until(() => play.slot(o) !== undefined && o.active, 'he is awake', 60);
    before(() => { o.hp = 0; s.poke('OHP', 0, play.slot(o)); }); const left = () => w.objects.find(o => o.type === 'sceptre' && !o.dead); until(left, 'the sceptre', 6); assert(o.dead, 'he is gone'); for (let i = 0; i < 60; i++) s.frame();
    place(left().x, left().y - 4); for (let i = 0; i < 8; i++) s.frame(); nes.pad = 0x44; until(() => w.held?.type === 'sceptre', 'he takes it', 30); nes.pad = 0; for (let i = 0; i < 10; i++) s.frame(); play.end();
    return void console.log(\`PASS a tomb lord leaves the sceptre and he takes it; \${result.steps} steps compared, \${process.uptime().toFixed(1)} s\`);
  }
  if (ankh) {
    const solid = () => { const far = i => Math.hypot(i % COLS * 16 + 8 - w.hero.x, (i / COLS | 0) * 16 + 8 - w.hero.y), all = [...w.kind.keys()].filter(i => w.kind[i] === KIND.brick && i % COLS > 2 && i % COLS < COLS - 3 && i > 3 * COLS && i < w.kind.length - 4 * COLS); return all.sort((a, b) => far(b) - far(a))[0]; };
    const dies = () => { const i = solid(); place(i % COLS * 16 + 8, (i / COLS | 0) * 16 + 8); for (let k = 0; k < 6 && (w.equipment.ankh || !play.said?.says); k++) s.frame(); assert(!w.equipment.ankh && !w.hero.dead && w.hero.hp === 4, 'he lives'); };
    const wears = n => { until(() => play.time > 2, 'steps'); const rock = w.held; assert.equal(rock?.type, 'rock'); nes.pad = 0x44; until(() => !w.held, 'he lays the rock down', 12); nes.pad = 0; for (let i = 0; i < 40; i++) s.frame(); place(rock.x, w.hero.y); for (let i = 0; i < 8; i++) s.frame();
      before(() => { const i = play.slot(rock); assert(i !== undefined); rock.type = n; s.poke('OTYPE', { ankh: 255, crown: 254 }[n], i); }); s.frame(); nes.pad = 0x44; until(() => w.equipment[n], 'he takes it', 12); nes.pad = 0; for (let i = 0; i < 20; i++) s.frame(); };
    const given = () => { before(() => { w.equipment.ankh = true; s.poke('H_GEAR_HI', s.byte('H_GEAR_HI') | 16); s.set('TALKGEAR', s.word('H_GEAR_LO')); play.says.has(); }); for (let i = 0; i < 6; i++) s.frame(); };
    seed = 1; start(7, {}, 9, 'rock'); wears('ankh'); console.log('PASS he takes the ankh in a level, its icon and words');
    dies(); assert(Math.abs(w.hero.x - w.entrance.x) < 9, 'at the entrance'); for (let i = 0; i < 160; i++) s.frame(); play.end(); console.log('PASS dead, and alive at the entrance');
    seed = 4; start(10, {}, 0); assert(play.g.flags.moai, 'a moai'); until(() => play.time > 2, 'steps'); given(); dies(); assert.equal(w.kind.indexOf(KIND.moaiInside), -1); console.log('PASS dead, and alive inside the moai');
    until(() => w.hero.y > w.moaiExit.y - 12 && !w.hero.stunned && !w.hero.vy, 'through the ice', 400); const crown = w.objects.find(o => o.type === 'crown'); assert(crown, 'the Hedjet');
    nes.pad = 0x44; until(() => w.equipment.crown, 'he takes the Hedjet', 20); nes.pad = 0; for (let i = 0; i < 10; i++) s.frame(); console.log('PASS the Hedjet of the moai');
    leave(); assert.equal(nes.prgRam[0x1EE2] & 4, 4, 'the moai was made'); onward(10); for (let i = 0; i < 20; i++) s.frame(); console.log('PASS out by its door'); play.end();
    // level 16 without a comparison: the reference of this test does not know its view
    s = machine(); nes = s.nes; for (let i = 0; i < 40; i++) s.frame(); [1, 0, 0, 0, 16, 0, 0].forEach((v, i) => { nes.prgRam[0x1AA0 + i] = v; });
    nes.prgRam[0x1EE2] = 0; for (const n of ['WANTED', 'DEFILED', 'KALI_GIFT', 'KALI_SEEN', 'CARRY']) s.poke(n, 0); s.set('KALI_FAVOR', 0); s.set('WISH', 3); s.frame(); s.poke('LIFE', 50); for (let i = 0; i < 900 && (s.byte('HLEVEL') !== 16 || s.word('LOADING') || i < 60); i++) s.frame(); const olmec = () => nes.prgRam[2 * 0x2000 + 0x1911]; for (let i = 0; i < 2500 && olmec() & 1; i++) s.frame(); assert.equal(olmec() & 7, 4, 'Olmec is awake'); let alone = 0;
    assert.equal(s.byte('HLEVEL'), 16); s.before = () => { s.before = null; const b = (s.byte('H_BLOCKCOUNT') - 16) * 4, inside = [0, 2].map(d => s.byte('H_BLOCKS', b + d) + 256 * s.byte('H_BLOCKS', b + d + 1) + 32); s.poke('H_GEAR_HI', 16); s.set('H_X', inside[0]); s.set('H_Y', inside[1]); s.set('H_HP', 4); for (const n of ['H_DIRTY', 'H_NEAR_DIRTY', 'H_COL_DIRTY']) s.poke(n, 1); s.poke('H_WIN_SAFE', 0); };
    for (let i = 0; i < 6; i++) { s.frame(); alone |= olmec() & 2; } assert(!alone, 'Olmec never goes on alone');
    assert(s.word('H_X') === 24 && s.word('H_Y') === 552 && s.word('H_HP') === 4 && !s.byte('H_DEAD') && !(s.byte('H_GEAR_HI') & 16), 'he lives in level 16'); nes.pad = 1; for (let i = 0; i < 30; i++) s.frame(); nes.pad = 0; assert(s.word('H_X') > 30 && s.byte('MODE') === 0, 'he walks'); console.log('PASS dead, and alive in level 16, not compared');
    return void console.log(\`\${result.steps} steps compared, \${process.uptime().toFixed(1)} s\`);
    play.end(); return void console.log(\`\${result.steps} steps compared, \${process.uptime().toFixed(1)} s\`);
  }
  const cityColours = () => {
    assert.deepEqual([...nes.palette.subarray(0,16)], [...pal.subarray(0,16)], 'active background palette');
  };
  start(14, {}, 253, 'sceptre');
  cityColours();
  const at = w.kind.indexOf(KIND.goldDoor), door = { x: at % COLS * 16 + 8, y: (at / COLS | 0) * 16 + 8 }; assert(at > 0 && w.held?.type === 'sceptre', 'door and sceptre');
  place(door.x, door.y);
  until(() => play.said.says?.id === Says.ID.fits, 'the sceptre fits', 40); assert.equal(w.kind[at], KIND.goldDoor); console.log('PASS without the Hedjet the door stays shut');
  before(() => { w.equipment.crown = true; s.poke('H_GEAR_HI', 32); s.set('TALKGEAR', s.word('H_GEAR_LO')); play.says.has(); });
  until(() => !w.held, 'the door opens', 6); assert.equal(w.kind[at], KIND.exit); for (let i = 0; i < 40; i++) s.frame(); console.log('PASS with it the door opens, and the sceptre is gone');
  leave(); assert.equal(nes.prgRam[0x1EE2] & 8, 8, 'the way to the City'); onward(14); assert(play.g.flags.cityOfGold, 'the City of Gold');
  until(() => play.said?.says?.id === Says.ID.city, 'the City by its name', 60); cityColours(); console.log('PASS the City of Gold and its palette');
  const wall = w.kind.findIndex((k, i) => k === KIND.brick && i > 5 * COLS && free(i % COLS, (i / COLS | 0) - 1)), top = i => [i % COLS * 16 + 8, (i / COLS | 0) * 16 - 5];
  blast(...top(wall)); until(() => count('goldChunk') >= 3 && count('goldNugget') >= 1, 'gold out of the wall', 30); for (let i = 0; i < 60; i++) s.frame();
  const had = w.money, piece = w.objects.find(o => /^gold(Chunk|Nugget)$/.test(o.type) && !o.dead && !o.vx && !o.vy); assert(piece, 'gold at rest'); place(piece.x, piece.y - 2); until(() => w.money + w.pendingMoney > had, 'he takes it', 40); console.log('PASS gold out of a wall, and he takes it');
  place(w.exit.x, w.exit.y); for (let i = 0; i < 20 && w.hero.stunned; i++) s.frame(); leave(); tally(s, 15, n => 0, play.time, play.time, play); for (let i = 0; i < 900 && (s.byte('HLEVEL') !== 16 || s.word('LOADING')); i++) s.frame(); assert.equal(s.byte('HLEVEL'), 16); assert(!s.word('LOADING')); console.log('PASS out of the City to level 16, whose picture is not compared here');
  start(15, { cityOfGold: true }, 0);
  if (process.env.CITY_SHOT) {
    const at = play.g.look.indexOf(city[0]), c = at % COLS, r = at / COLS | 0;
    assert(at >= 0, 'Lady Xoc in the City');
    place((c + 6) * 16 + 8, (r + 5) * 16 + 8);
    until(() => { const p = play.picture(); return r * 16 >= p.y + 8 && (r + 6) * 16 <= p.y + 192; }, 'mural in the view', 160);
    for (let i = 0; i < 4; i++) s.frame();
    const { NES_RGB } = require('../../compiler/art-colour'), { encodePng } = require('../../compiler/art-png');
    const data = Buffer.alloc(256 * 240 * 4);
    for (let i = 0; i < nes.screen.length; i++) {
      const rgb = NES_RGB[nes.screen[i] & 63];
      data.writeUInt32BE(((rgb << 8) | 255) >>> 0, i * 4);
    }
    fs.writeFileSync(process.env.CITY_SHOT, encodePng({w:256,h:240,data}));
    start(15, { cityOfGold: true }, 0);
  }
  const gems = { [KIND.xocDiamond]: 'diamond', [KIND.xocRuby]: 'rubyBig', [KIND.xocSapphire]: 'sapphireBig', [KIND.xocEmerald]: 'emeraldBig' }, near = i => [-COLS, -1, 1, COLS].map(d => i + d).find(i => free(i % COLS, i / COLS | 0));
  const xoc = w.kind.findIndex((k, i) => gems[k] && near(i)), beside = near(xoc), gem = gems[w.kind[xoc]], were = count(gem); assert(xoc > 0, 'Lady Xoc'); blast(beside % COLS * 16 + 8, (beside / COLS | 0) * 16 + 8); until(() => count(gem) >= were + 2, 'her gems', 40); for (let i = 0; i < 60; i++) s.frame(); console.log('PASS the gems of Lady Xoc');
  const side = o => near((o.y >> 4) * COLS + (o.x >> 4)), block = w.objects.find(o => o.type === 'pushBlock' && !o.dead && side(o)); if (block) { const n = count('goldNugget'); const b = side(block); blast(b % COLS * 16 + 8, (b / COLS | 0) * 16 + 8); until(() => block.dead && count('goldNugget') > n, 'gold out of a push block', 30); for (let i = 0; i < 40; i++) s.frame(); console.log('PASS a push block of gold'); } else console.log('no push block here');
  play.end();
  // Lady Xoc in the light, with nobody near: every one of her pairs must come, and each picture is compared with them.
  seed = 1; start(15, { cityOfGold: true }, 0); assert(!play.g.flags.dark, 'a City with its lights on');
  {
    const mural = play.g.look.indexOf(city[0]), c = mural % COLS, r = mural / COLS | 0;
    const spot = [c+5, c+6, c-1, c-2].find(x => floor(x,r+5) && room(x,r+4));
    assert(spot !== undefined, 'ground next to the lit Lady Xoc');
    place(spot*16+8,(r+5)*16+8);
    result.carving = 0;
    for (let i = 0; i < 180; i++) s.frame();
    assert.equal(result.carving, carving.pieces.length, 'all pairs of Lady Xoc in one picture');
    console.log('PASS Lady Xoc with all ' + result.carving + ' pairs');
  }
  play.end();
  seed = 9; start(15, { cityOfGold: true }, 0); assert(play.g.flags.dark, 'dark City of Gold');
  const mural = play.g.look.indexOf(city[0]), c = mural % COLS, r = mural / COLS | 0;
  const spot = [c+5, c+6, c-1].find(x => floor(x,r+5) && room(x,r+4));
  assert(spot !== undefined, 'lit ground next to Lady Xoc');
  place(spot*16+8,(r+5)*16+8);
  const faceX = c * 2 + (spot < c ? 0 : 9), faceY = (r + 5) * 2 + 1;
  until(() => {
    const p = play.picture(), x = faceX * 8 - p.x, y = faceY * 8 - p.y;
    return x >= 8 && x < 256 && y >= 0 && y < 204 && p.lit?.(faceX, faceY);
  }, 'the mural in the moving light', 180);
  for (let i = 0; i < 6; i++) s.frame();
  cityColours(); play.end();
  console.log('PASS dark City, including the mural in the moving light');
  console.log(\`\${result.steps} steps compared, \${process.uptime().toFixed(1)} s\`);
}
function altarOutcomes() {
`);
// FAULT=name: a fault is planted in the ROM, and the test must fail
const beast = (rom, name, at, to) => { const a = parseInt(fs.readFileSync(path.join(__dirname, '../../build/area-beasts/beasts.sym'), 'latin1').split('\n').find(l => l.slice(5) === name), 16); rom[16 + 67 * 0x2000 + a - 0xC000 + at] = to; };
const bank40 = (rom, name, at, to) => { const a = parseInt(fs.readFileSync(path.join(__dirname, '../../build/area-mobs/area-40.sym'), 'latin1').split('\n').find(l => l.slice(5) === name), 16), i = 16 + 40 * 0x2000 + a - 0xC000 + at; if (rom[i] !== to + 1) throw Error('nothing to change'); rom[i] = to; };
const swapped = (rom, bank, code, at, to) => { const b = 16 + bank * 0x2000, i = rom.subarray(b, b + 0x2000).indexOf(Buffer.from(code)); if (i < 0) throw Error('nothing to change'); rom[b + i + at] = to; };
const FAULTS = {
  crunchAll: rom => swapped(rom, 29, [0xD0, 5, 0xA9, 34], 1, 0),               // scene burns: every cell that goes crunches
  ladyDoor: rom => swapped(rom, 17, [0xAD, 0xFF, 0x67, 0xC9, 2], 4, 3),       // scene doors: a freed damsel does not see the market's open door
  noDoor: rom => beast(rom, 'GB_OPENS', 0, 0x60),                             // scene market: the hidden door stays a hole
  ankhPrice: rom => swapped(rom, 26, [0xA9, 0x50], 1, 0x4F),                  // scene market: one coin less
  noShops: rom => swapped(rom, 29, [0x1D, 0xCC, 0x7A, 0x9D, 0xCC, 0x7A], 0, 0x3D),   // scene market: no room is a shop
  lastKept: rom => swapped(rom, 26, [0x0D, 0x06, 0x72, 0x8D, 0x06, 0x72], 0, 0x2D),   // SPECIAL=blackMarket: nobody follows him with the goods
  heldBat: rom => swapped(rom, 43, [0xA9, 9, 0x9D], 1, 4),                    // BEAST=vampire LIFT=1: the picture of one that lies, in his hands
  batSmoke: rom => swapped(rom, 43, [0xA9, 0xFF, 0x9D, 0x60, 0x78, 0x20], 1, 0),            // LIFT=wall: one that ends in a wall is his kill
  dryKill: rom => swapped(rom, 44, [0xA9, 0xFF, 0x9D, 0x60, 0x78], 1, 0),     // BEAST=piranha LIFT=dry: a fish that dries out is his kill
  boneBreaks: rom => swapped(rom, 18, [0xC9, 0xFC, 0xF0, 0x1D], 1, 0),        // BEAST=frog LIFT=bone: a fish bone stays whole when it hits
  jawsLife: rom => swapped(rom, 67, [0xC9, 10, 0xB0], 1, 1),                  // BEAST=jaws LIFT=life: the body of one with little life
  jawsTurn: rom => swapped(rom, 67, [0xA9, 31, 0x18], 1, 30),                 // BEAST=jaws: a pixel beside its place while it turns
  onRopes: rom => swapped(rom, 41, [0xE9, 3, 0xC9, 12], 3, 0),                // monkeys find no rope: BEAST=vampire LEVEL=5, start 15, step 464
  trapMeal: rom => swapped(rom, 67, [0x29, 0x18, 0x18, 0xF0], 1, 0),          // BEAST=manTrap FEED=damsel: the picture without her
  trapKill: rom => swapped(rom, 42, [0xA9, 0x40, 0x0D, 0x37, 0x7F], 1, 0),    // FEED=shopkeeper: the kill is not counted
  settleNever: rom => swapped(rom, 45, [0xC9, 1, 0xD0, 0x2E, 0xA5], 1, 9),   // SETTLE=1 BOMBS=1: water and plants stay
  hiddenNever: rom => swapped(rom, 45, [0xC9, 1, 0xD0, 0x43, 0x8E], 1, 9),    // SETTLE=1 BOMBS=1: nothing comes out from behind a cell
  listLost: rom => swapped(rom, 45, [0xA0, 30, 0xB9, 0xEE, 0x7E], 3, 0xF1),   // SETTLE=1 BOMBS=1: the list of what is drawn comes back shifted
  spearBlunt: rom => swapped(rom, 45, [0x38, 0xE9, 28, 0xC9, 4], 2, 40),       // SPEARS=1: a spear does no harm
  spearSide: rom => swapped(rom, 45, [0x69, 3, 0xC9, 7], 3, 1),                   // SPEARS=1: nobody but the hero is in line
  spearPicture: rom => { for (let b = 0; b < 256; b++) try { swapped(rom, b, [0x29, 0x7F, 0x38, 0xE9, 20], 4, 21); } catch {} }, // SPEARS=1: a picture late
  idolLate: rom => swapped(rom, 45, [0xC0, 81, 0xB0], 1, 40),                 // IDOL=1: the blocks at one side fall at once
  idolGround: rom => swapped(rom, 45, [0xA9, 1, 0x8D, 0xD9, 0x70], 1, 0),     // IDOL=1: the creatures do not notice it
  trapGone: rom => swapped(rom, 42, [0xA9, 32, 0x9D, 0xA0, 0x78], 1, 1),       // FEED=caveman: the prey counts as a kill
  frogBomb: rom => bank40(rom, 'AFROGBOMB', 8, 119),                       // BEAST=fireFrog: goes off a step too early
  arrowHangs: rom => { const at = 16 + 41 * 0x2000, i = rom.subarray(at, at + 0x2000).indexOf(Buffer.from([0xC9, 0xEE, 0xD0, 5, 0xA9, 0])); if (i < 0) throw Error('nothing to change'); rom[at + i + 1] = 0; },   // BEAST=monkey ARROW=1
  theft: rom => beast(rom, 'GB_THEFT', 0, 0x60),
  frogPicture: rom => beast(rom, 'GB_FRAMES_1', 0, 1),
  frogTempo: rom => beast(rom, 'GB_STEPS_1', 0, 4),
  frogKill: rom => beast(rom, 'GB_KIND_1', 0, 5),
  bodies: rom => beast(rom, 'GB_AFTER', 0, 0x60),
  hitFork: rom => { rom[16 + 23 * 0x2000 + 0x1FC4] = 89; },                    // frogs are hit by the mines' rules
  findFork: rom => { rom[16 + 23 * 0x2000 + 0x1FD7] = 0x4C; },
  fallen: rom => beast(rom, 'GB_FALLEN', 0, 0x60),
  bullet: rom => { beast(rom, 'GB_BULLET', 0, 0x18); beast(rom, 'GB_BULLET', 1, 0x60); },   // GUN=1: hits nobody
  bulletKind: rom => beast(rom, 'GB_BULLET', 0x39, 4),                         // it hits like a thing
  jump: rom => { const b = rom.subarray(16 + 40 * 0x2000, 16 + 41 * 0x2000), i = b.indexOf(Buffer.from([0xA9, 3, 0x85])); if (i < 0) throw Error('jump'); b[i + 1] = 2; },
  edges: rom => { for (const b of [72, 73, 74]) rom.fill(255, 16 + b * 0x2000 + 0x1800 + 82, 16 + b * 0x2000 + 0x1800 + 86); },
  cave: rom => { for (const b of [72, 73, 74]) rom[16 + b * 0x2000 + 0x1800 + 65]++; },      // a look of the cave
  colour: rom => { for (const b of [72, 73, 74]) rom[16 + b * 0x2000 + 0x505] ^= 1; },
  height: rom => word(rom, 'build/areas/game/area-bank.sym', 'A_HEIGHT', [72, 73, 74]),
  rests: rom => word(rom, 'build/areas/game/area-bank.sym', 'A_RESTING', [72, 73, 74]),
  map: rom => swapped(rom, 80, [0xC9, 37, 0x90, 2, 0xA0, 0xE4], 1, 0xFF),      // the room between the levels wipes the end of a high map
  // level 16: with LEVEL=16, the last with LEVEL=15
  sync: rom => word(rom, 'build/olmec-game/olmec-game.sym', 'L_SYNC', [91]),
  bottom: rom => word(rom, 'build/olmec-game/olmec-game.sym', 'L_BOTTOM', [91]),
  tallkeep: rom => swapped(rom, 80, [0xC9, 55, 0xF0], 1, 0xFF),
};
const word = (rom, file, name, banks) => { const at = parseInt(fs.readFileSync(path.join(__dirname, '../..', file), 'latin1').split('\n').find(l => l.slice(5) === name), 16); for (const b of banks) { if (!(at >= 0xC000)) throw Error('no ' + name); rom[16 + b * 0x2000 + at - 0xC000] = 0x60; } };
function roomFixture(rom) {
  // The area reference exercises the tall map without the boss. Keep the
  // room renderer and ordinary play loop. olmec-parity.js plays the fight.
  const symbols = fs.readFileSync(path.join(__dirname, '../../build/olmec-game/olmec-game.sym'), 'latin1');
  const at = name => {
    const address = parseInt(symbols.split('\n').find(line => line.slice(5) === name), 16);
    if (!(address >= 0xc000 && address < 0xdffd)) throw Error('no room word ' + name);
    return 16 + 91 * 0x2000 + address - 0xc000;
  };
  for (const name of ['L-FIGHT-INIT', 'L-BOSS-STEP', 'L-BODY', 'OLMEC-PUSH', 'OLMEC-CLOCK']) rom[at(name)] = 0x60;
  rom.set([0xca, 0xca, 0xa9, 0, 0x95, 0, 0x95, 1, 0x60], at('OLMEC-ASLEEP?')); // 0 on the Forth stack
  const parts = fs.readFileSync(path.join(__dirname, '../../build/levels/game/game.parts'), 'latin1');
  const wakes = /^9 ([\dA-F]+) WAKES$/m.exec(parts);
  if (!wakes) throw Error('no wake table in bank 27');
  const start = 16 + 27 * 0x2000 + parseInt(wakes[1], 16) - 0xc000;
  for (const name of ['cavemanWorship', 'hawkmanWorship']) rom[start + B.THING[name]] = 0;
}
global.plantFault = rom => {
  // The tall-map comparison disables the boss. The whole game and ankh scene run the full fight.
  if (!globalThis.wholeGame && process.argv[2] !== 'ankh') roomFixture(rom);
  if (process.env.FAULT) FAULTS[process.env.FAULT](rom);
};
put("const rom = fs.readFileSync(control ? path.join(control, 'mines.nes') : path.join(root, 'build/mines.nes')), at", "const rom = fs.readFileSync(control ? path.join(control, 'mines.nes') : path.join(root, 'build/mines.nes')); global.plantFault(rom); const at");
put('if (level === 4) { s.kept', 'if (false) { s.kept');
put("      for (const c of all.checks) console.log('     ' + c);", "      console.log('     levels: ' + JSON.stringify(all.each) + '; steps of awake creatures: ' + JSON.stringify(all.beasts) + (all.endings ? `; ${all.endings} times the ending` : '') + (process.env.LEVEL === '16' ? `; ${all.deep} changed deep cells, shafts ${JSON.stringify(all.shafts)}` : '') + (process.env.SPECIAL ? '; special: ' + Object.keys(all.special).join(', ') : ''));\n      for (const c of all.checks) console.log('     ' + c);");
put("'late-parts.json'", "'late-parts-areas.json'");
// PAUSE=1: the page of START: its numbers are the reference's, the picture after it is that before it, what is held only for a moment does nothing.
// Levels with an even number end by his death there, the others in the title room. PAUSE=2: he dies in the step after the page, PAUSE=3: in the one before START. PAUSE=1 LEVEL=2 SMOKE=9 ... 2 1 - n; FOCUS=dark for dark ones
if (process.env.PAUSE) {
  put('function untilShown(s) {', `function pausePages(s, play, i) {
  const { nes } = s, { w } = play, h = w.hero, hold = (pad, n) => { nes.pad = pad; while (n--) s.frame(); nes.pad = 0; };
  const S = 0x20, A = 0x80, B = 0x40, START = 0x10, page = () => s.word('LOADMASK') === 0x18, two = n => String(n).padStart(2, '0');
  const open = () => { hold(START, 3); for (let k = 0; !page(); k++) { if (h.dead && s.byte('PAUSED') === 1) return false; assert(k < 60, 'no page'); s.frame(); } hold(0, 3); return true; };   // false: he died in that step, and the picture stands still as it did before there was a page
  const clock = steps => { const t = Math.floor(steps * 30 / 1000); return Math.floor(t / 60) + ':' + two(t % 60); };   // oGame.gml 66: 30 thousandths a step
  const line = r => String.fromCharCode(...nes.vram.subarray(0x400 + 32 * r, 0x420 + 32 * r)).trim();
  let barBack; const barNow = () => nes.vram.slice(0x400, 0x440);   // as the level comes back: a step later a message may be over
  const back = () => {
    const all = result.pictures; hold(START, 2); for (let k = 0; s.word('LOADING'); k++) { assert(k < 60, 'the level does not come back'); s.frame(); }
    barBack = barNow(); hold(0, 12); assert(!w.paused && !s.byte('PAUSED') && result.pictures > all, 'he does not go on');
  };
  s.set('KILLSUM', 260); s.set('SAVESUM', 2); s.set('GMIN', 3); s.set('SHORTCUT', 0); nes.prgRam.set([1000 & 255, 1000 >> 8], 0x1F87);
  // in the step that is under way, for both: his hearts, his place, the end of his life, Kali's darkness
  let kill = false, darken = false, place = null; const how = process.env.PAUSE;
  s.before = (was => () => {
    was?.(); if (h.dead) return; if (h.hp < 60) { h.hp = 90; s.set('H_HP', 90); }
    if (place) { Object.assign(h, { ...place, vx: 0, vy: 0 }); s.set('H_X', h.x); s.set('H_Y', h.y); s.set('H_VX', 0); s.set('H_VY', 0); for (const n of ['H_DIRTY', 'H_NEAR_DIRTY', 'H_COL_DIRTY']) s.poke(n, 1); s.poke('H_WIN_SAFE', 0); place = null; s.sincePut = 0; }
    if (kill) { Object.assign(h, { hp: -9, dead: true, stunned: true }); s.set('H_HP', -9 & 0xFFFF); s.set('H_DEAD', 1); s.set('H_STUN', 1); play.time++; kill = false; }
    if (darken) { w.flags.dark = true; nes.prgRam[0x1FFD] = 1; darken = false; }
  })(s.before);
  // where most creatures and things are around him; then so many that he sees, and so many that stand in the dark
  const others = () => [...play.mobs(), ...play.items().filter(o => !o.buried && !o.held)], round = o => others().filter(p => Math.abs(p.x - o.x) < 110 && Math.abs(p.y - o.y) < 80).length;
  const spots = []; for (let r = 2; r < 32; r++) for (let c = 1; c < 41; c++) if (w.kind[r * COLS + c] === KIND.empty && w.kind[r * COLS - COLS + c] === KIND.empty && w.map.flags(c, r + 1) & 1 && !w.shopAt?.(c * 16 + 8, r * 16 + 8)) spots.push({ x: c * 16 + 8, y: r * 16 + 8 });
  spots.sort((a, b) => round(b) - round(a));
  const go = n => { place = spots[n]; hold(0, 50); };
  const look = () => { const all = others().filter(o => (isMob(o) ? o.active : o.turn !== undefined) && o.x > play.x && o.x < play.x + 240 && o.y > play.y && o.y < play.y + 190), dark = all.filter(o => s.light() && !s.light()(o.x >> 3, o.y >> 3)).length;
    const most = (n, v) => { result.scenes[n] = Math.max(result.scenes[n] ?? 0, v); }; most('around him', all.length); most('of them in the dark', dark); };
  const gone = what => { // he is dead, and the level ends as ever
    for (let k = 0; k < 400 && !h.dead; k++) s.frame(); assert(h.dead, 'he lives'); result.scenes[what] = (result.scenes[what] ?? 0) + 1;
    const all = result.pictures; hold(0, 60); assert(result.pictures > all + 20, 'his fall is not seen');
    for (let k = 0; k < 400 && s.word('LOADMASK') !== 30; k++) s.frame(); play.end(); waitScreen(s, 'gameover'); nes.pad = 0x10; s.frame(); s.frame(); nes.pad = 0; throughScores(s);
  };
  const stillDead = () => { // the old pause of one who is dead
    hold(0, 20); assert(s.byte('PAUSED') === 1 && !page() && w.paused && h.dead, 'the old pause'); hold(START, 3); hold(0, 6); assert(!w.paused, 'it goes on'); gone('the old pause, dead');
  };
  const over = () => { play = enter(s, undefined, 1); assert.equal(play.w.hero.hp, 4); assert.deepEqual([s.word('KILLSUM'), s.word('SAVESUM'), s.word('GMIN'), s.byte('PAUSED')], [0, 0, 0, 0]); hold(1, 20); play.end(); };
  hold(0, 20);
  if (play.level === 16) { // no page there: the picture stands still. A that goes down meanwhile and stays down is no jump, one after it is
    for (let k = 0; k < 160 && (h.state !== 10 || h.vy); k++) s.frame(); assert.equal(h.state, 10, 'he does not stand');
    hold(START, 3); hold(0, 6); for (let k = 0, at = ''; k < 200 && at !== (at = s.word('CAMX') + ',' + s.word('CAMY')); k += 8) hold(0, 8);   // the view still arrives while it is paused, also in the reference
    hold(0, 30); assert.match(String.fromCharCode(...nes.vram.subarray(0x400, 0x480)), /PAUSED/);
    const level = () => nes.screen.slice(33 * 256), still = level(), y = h.y, time = play.time; hold(0, 30); hold(A, 20);   // the bar, whose money may still arrive, is the reference's in every picture
    assert(s.byte('PAUSED') === 1 && w.paused && !page() && s.word('LOADMASK') !== 0x18 && play.time === time, 'the old pause'); assert.deepEqual(level(), still, 'the picture moves');
    hold(A | START, 3); nes.pad = A; for (let k = 0; k < 16; k++) { s.frame(); assert.equal(h.y, y, 'A from the pause makes him jump'); }
    assert(!w.paused && !s.byte('PAUSED') && play.time > time, 'he does not go on'); hold(0, 6); hold(A, 8); assert(h.y < y, 'he does not jump');
    result.scenes['the old pause, level 16'] = 1; hold(0, 60); kill = true; gone('dies in level 16'); return over();
  }
  for (let n = 0; n < 6; n++) {
    if (n % 2 === 0) go(n * 2);
    hold([1, 2, 0x81, 0x82, S | B, 4][n], n === 4 ? 6 : 24); look();
    if (n === 1) { w.shake = 20; s.poke('SHAKE_COUNT', 20); hold(0, 3); }
    if (n === 2) for (let k = 0; k < 80 && (h.state !== 10 || h.vy); k++) s.frame();   // he stands, where A would make him jump
    if (!open()) { stillDead(); return over(); }
    const bar = nes.vram.slice(0x400, 0x480), sum = play.time + 7000;
    assert.deepEqual([5, 8, 10, 12, 14, 16, 18, 20].map(line), ['PAUSED', 'LEVEL ' + play.level,
      'DEPTH: ' + (174.8 * (play.level - 1) + (h.y + 8) * .34).toFixed(2) + ' FEET', 'MONEY: ' + w.money, 'KILLS: ' + (260 + w.stats.kills),
      'TIME:  ' + clock(play.time) + ' / ' + clock(sum), 'SAVES: ' + (2 + (w.rescued ?? 0)), 'SEED:  ' + (play.seed >>> 0).toString(16).toUpperCase().padStart(8, '0')], 'the page');
    result.scenes['pages'] = (result.scenes['pages'] ?? 0) + 1;
    const still = nes.screen.slice(), stays = what => { hold(0, 4); assert(page() && s.byte('PAUSED') === 8, what); assert.deepEqual(nes.screen, still, what); };
    hold(A, 80); stays('A alone'); hold(B | S, 40); stays('B and SELECT for a moment'); hold(S, 5); hold(S | A, 50); hold(S, 5); hold(S | A, 50); stays('A and SELECT, twice for a moment');
    hold(S, 5); hold(S | A, 40); hold(S | B, 40); hold(S | A | B, 90); stays('one after the other, then both');
    if (n === 2) { // held into the page and out of it. Only one who rises already, from a jump or a creature he trod on, may go on up, and never faster
      nes.pad = A; for (let k = 0; k < 6; k++) s.frame(); const { y, vy } = h, look = k => { while (k--) { s.frame(); assert(vy < 0 ? h.vy >= vy : h.y >= y, 'A from the page makes him jump'); } };
      if (h.state === 10) result.scenes['A held, he stands'] = (result.scenes['A held, he stands'] ?? 0) + 1;
      nes.pad = A | START; look(3); nes.pad = A; for (let k = 0; k < 60 && s.word('LOADING'); k++) look(1); barBack = barNow(); look(8); nes.pad = 0; hold(0, 6);
    }
    else back();
    assert.deepEqual(barBack, bar.slice(0, 64), 'the bar');
  }
  if (!w.flags.dark && !w.equipment.crown && play.level > 1) { // Kali makes it dark in the step before START, or in the one after the page
    const after = how === '2'; go(0);
    if (after) { open(); darken = true; back(); hold(0, 60); } else { darken = true; for (let k = 0; darken; k++) { assert(k < 9); s.frame(); } open(); back(); }
    assert(w.flags.dark && nes.ram[0x5FE], 'it is not dark'); look(); result.scenes['dark ' + (after ? 'after' : 'before') + ' the page'] = 1;
  }
  go(1); look();
  if (how === '2') { open(); kill = true; back(); gone('dies in the step after the page'); }
  else if (how === '3') { // START right behind his death: the picture stands still, without the page
    kill = true; for (let k = 0; kill; k++) { assert(k < 9); s.frame(); } hold(START, 3); for (let k = 0; !s.byte('PAUSED'); k++) { assert(k < 40, 'START is lost'); if (k % 8 === 0) hold(START, 3); s.frame(); }
    stillDead();
  } else {
  open(); hold(S, 5);
  if (play.level % 2 === 0) {
    nes.pad = S | B; for (let k = 0; s.byte('PAUSED'); k++) { assert(k < 80, 'he does not die'); s.frame(); assert(k > 55 || s.byte('PAUSED'), 'he dies too soon'); }
    w.step(play.padWas = s.paged); s.paged = undefined; w.paused = false; Object.assign(h, { vx: 768 * h.facing, vy: -1536, hp: -99, dead: true, stunned: true });   // oScreen.gml 80-103, facing 18 is left
    play.time++; s.darkWas = 0;                                            // the step in which he dies still counts, and the level comes back lit
    hold(0, 70); assert(play.steps() > 100 && s.byte('MODE') === 2, 'he is not dead'); result.scenes['died there'] = (result.scenes['died there'] ?? 0) + 1;
    for (let k = 0; k < 400 && s.word('LOADMASK') !== 30; k++) s.frame(); play.end(); waitScreen(s, 'gameover'); nes.pad = 0x10; s.frame(); s.frame(); nes.pad = 0; throughScores(s);
  } else {
    hold(S | A, 62); play.end(); for (let k = 0; nes.ram[0x6CE] !== 0xD7; k++) { assert(k < 60, 'not in the title room'); s.frame(); }
    result.scenes['quit'] = (result.scenes['quit'] ?? 0) + 1; throughTitle(s);
  }
  }
  play = enter(s, undefined, 1); assert.equal(play.w.hero.hp, 4); assert.deepEqual(play.bar, baseHud(4, { bombs: 4, ropes: 4, money: 0 }, {}, Array(8).fill(32), 1));
  assert.deepEqual([s.word('KILLSUM'), s.word('SAVESUM'), s.word('GMIN'), s.byte('PAUSED')], [0, 0, 0, 0]); hold(1, 20); play.end();
}
function untilShown(s) {`);
  put('g, brought);\n    for (;;)', 'g, brought);\n    if (process.env.PAUSE) { pausePages(s, play, i); done++; continue; }\n    for (;;)');
}
// player/test/whole-game.js: one game from power-on to the ending, with this test's tools
if (globalThis.wholeGame) {
  put("s.nes = createNes(rom, { audio: false,", "s.nes = createNes(rom, { audio: false, debug: { promptBank: 0, promptRam: 0xE000 },");   // for saved states
  put("    'NEW-MAP'() {", "    'NEW-MAP'() { globalThis.beforeMap?.(s);");
  put('if (WALL_TEST) wallEdges();', "if (globalThis.wholeGame) wholeGame({ machine, enter, tally, throughTitle, seedNow, bag, result, generate });\nelse if (WALL_TEST) wallEdges();");
}
const m = module; m._compile(source, __filename);
