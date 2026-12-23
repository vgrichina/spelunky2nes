'use strict';
// node reference/gen-test.js [levels per number] [levels compared with the GML] [--g1] [--area jungle, ice, temple or olmec]
// FROM=n in the environment: begin with the n-th seed of each level, so that a long check can be split.
// --g1: roll as GameMaker 8 does, where `and` and `or` always evaluate both sides.
// 1. Rules every level keeps. 2. The port against the original's own scripts: a small GML to
// JavaScript translator runs scrInitLevel and everything it calls, with the same random numbers;
// rolls, objects, sprites, tiles and room path must all be equal. Both share the guesses G1-G10
// about GameMaker listed in gen.js, so this proves the port, not those guesses.
const fs = require('fs'), path = require('path');
const G1 = process.argv.includes('--g1'), at = process.argv.indexOf('--area'), AREA = at < 0 ? 'mines' : process.argv[at + 1];
const LEVEL = { mines: [1, 4], jungle: [5, 8], ice: [9, 12], temple: [13, 15], olmec: [16, 16] }[AREA], MINES = AREA === 'mines', JUNGLE = AREA === 'jungle', ICE = AREA === 'ice', TEMPLE = AREA === 'temple', OLMEC = AREA === 'olmec';
if (!LEVEL || !MINES && G1) throw Error('unknown area, or --g1 outside the mines');
const numbers = process.argv.slice(2).filter((a, i) => a !== '--g1' && (at < 0 || i + 2 < at || i + 2 > at + 1)).map(Number);
const gen = require('./gen'), { Rolls } = gen, generate = (seed, level, state) => gen.generate(seed, level, state, G1);
const { KIND, kinds, kindLiquid } = require('../compiler/kinds'), { things, byName } = require('../compiler/things');
const ORIG = path.join(__dirname, '../build/orig');
const N = numbers[0] ?? 500, M = numbers[1] ?? 100;
let failed = 0;
function check(name, count, f) {
  const t = Date.now(), bad = [];
  let done = 0;
  const from = Number(process.env.FROM ?? 0);
  for (let level = LEVEL[0]; level <= LEVEL[1]; level++) for (let i = from; i < from + count; i++) {
    const seed = Math.imul(i * 4 + level, 0x9E3779B1) >>> 0;
    let error = null;
    try { error = f(seed, level, i); } catch (e) { error = e.message; }
    done++;
    if (error) bad.push(`seed ${seed} level ${level}: ${error}`);
  }
  if (bad.length) failed++;
  console.log(`${bad.length ? 'FAIL' : 'ok  '} ${name}: ${done - bad.length}/${done} (${Date.now() - t} ms)`);
  for (const b of bad.slice(0, 5)) console.log('     ' + b);
}
const same = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;
// A run's state differs from level to level: every third seed comes with thieves, darkness had, or both.
// In the jungle every sixth level is a black market, and in every fifth its door was already made.
// In the ice the moai was already made in three of four levels, else there would be neither ship nor lair.
// In the temple every fourth level is a City of Gold.
const stateFor = i => TEMPLE ? { ...i % 3 ? {} : { thiefLevel: i % 2 * 2, isDamsel: i % 7 === 0, hadDarkLevel: i % 4 === 0 }, ...i % 4 ? {} : { cityOfGold: true }, ...i % 9 === 8 ? { madeBlackMarket: true } : {} } : ICE ? { ...i % 3 ? {} : { thiefLevel: i % 2 * 2, isDamsel: i % 7 === 0, hadDarkLevel: i % 4 === 0 }, ...i % 4 ? { madeMoai: true } : {}, ...i % 9 === 8 ? { madeBlackMarket: true } : {} } : JUNGLE ? { ...i % 3 ? {} : { thiefLevel: i % 2 * 2, hadDarkLevel: i % 4 === 0, murderer: i % 5 === 1, isDamsel: i % 7 === 0 },
  ...i % 6 === 5 ? { genBlackMarket: true, madeMarketEntrance: true } : i % 5 === 4 ? { madeMarketEntrance: true } : {},
  ...i % 30 === 7 ? { genBlackMarket: true, madeMarketEntrance: true, madeBlackMarket: true } : {} } : i % 3 ? {} : { thiefLevel: i % 2 * 2, hadDarkLevel: i % 4 === 0, madeUdjatEye: i % 5 === 0 };

check('same seed, same bytes, and the state given is not changed', Math.min(N, 200), (seed, level, i) => {
  const s = stateFor(i), before = JSON.stringify(s), a = generate(seed, level, s);
  generate(seed + 1, level);
  const b = generate(seed, level, s);
  if (JSON.stringify(s) !== before) return 'state changed';
  if (!same(a.kind, b.kind) || !same(a.look, b.look) || !same(a.things, b.things)) return 'different';
});
const looks = JSON.parse(fs.readFileSync(path.join(__dirname, `../build/art/${AREA}/looks.json`)));
const maxLook = Math.max(...Object.values(looks)), seen = {};
const gaps = new Set();
const CELLS = new Set(kinds.map(k => k.object).filter(o => o && !/^o(Brick|Lush|Temple|Dark|Solid)$/.test(o)));
const hiddenCell = (g, k) => { for (let i = 0; i < g.things.length; i += 4) if (g.things[i] === byName.hiddenCell.id && g.things[i + 3] === k) return true; return false; };
check('rules', N, (seed, level, i) => {
  const g = generate(seed, level, stateFor(i)), { cols, rows, kind, look } = g, count = k => kind.reduce((n, v) => n + (v === k), 0);
  g.missingLooks.forEach(x => gaps.add('look ' + x)); g.missingThings.forEach(x => gaps.add('thing ' + x));
  const height = OLMEC ? 55 : ICE ? 38 : g.flags.lake ? 42 : 34;
  if (rows !== height || kind.length !== 42 * height || look.length !== 42 * height) return 'size';
  for (const [k, v] of Object.entries(g.flags)) if (v) seen[k] = (seen[k] ?? 0) + 1;
  // A smash trap can rest on the exit: then that is a hiddenCell.
  const covered = kind[g.end.row * cols + g.end.col] === KIND.smashTrap && hiddenCell(g, KIND.exit), door = OLMEC ? KIND.lastDoor : covered ? KIND.smashTrap : KIND.exit;
  if (covered) seen.coveredExit = (seen.coveredExit ?? 0) + 1;
  if (count(KIND.entrance) !== 1 || (covered ? count(KIND.exit) !== 0 : count(door) !== 1)) return 'doors';
  if (kind[g.start.row * cols + g.start.col] !== KIND.entrance || kind[g.end.row * cols + g.end.col] !== door) return 'start or end';
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    if ((c === 0 || c === 41 || r === 0 || r === rows - 1 && !ICE) && kind[r * cols + c] !== (OLMEC && r === rows - 1 && c % 41 ? KIND.solidLava : KIND.border)) return `border ${c},${r}`;
  }
  if (kind.some(k => k >= kinds.length)) return 'kind';
  if (look.some(l => l > maxLook)) return 'look';
  const t = g.things;
  if (t.length % 4 || t.length > 640) return `things ${t.length} bytes`;
  if (t.slice(-4).some(v => v)) return 'no end of list';
  for (let j = 0; j < t.length - 4; j += 4) {
    if (!t[j] || t[j] >= things.length || t[j + 1] >= cols || t[j + 2] >= rows) return `thing ${t.slice(j, j + 4)}`;
  }
  if (g.flags.dark && (level === 1 || ICE || OLMEC)) return 'dark level';
  if (ICE && (level === 12 && !g.state.madeMoai || count(KIND.moaiExit) !== +g.flags.moai)) return 'moai';
  if (OLMEC && (t.filter((v, j) => j % 4 === 0 && /^(olmec|hawkmanWorship)$/.test(things[v].name)).length !== 2 || kind.filter(k => kindLiquid[k] === 2).length !== 240)) return 'Olmec, his friend or the lava';
  if (g.objects.filter(o => /^oSmashTrap/.test(o.o) && o.x < 672).length !== count(KIND.smashTrap) || t.filter((v, j) => j % 4 === 0 && /^smashTrap/.test(things[v].name)).length !== count(KIND.smashTrap)) return 'smash traps are not both cell and thing';
  if (TEMPLE && g.kind.some(k => kindLiquid[k] === 1)) return 'water in the temple';
  if (TEMPLE && (count(KIND.goldDoor) !== +(level === 14) && !hiddenCell(g, KIND.goldDoor) && !g.objects.some(o => o.o === 'oGoldDoor' && o.x === 672) || count(KIND.xocDiamond) !== +g.flags.cityOfGold)) return 'gold door or Xoc';
  // Nothing that was made may be missing: it is the cell's kind or a hiddenCell. Water and lava, webs in them and
  // the moai's inside are told by the kind itself; walls have one kind for four objects.
  if (AREA !== 'mines') {
    const known = new Set();
    for (let i = 0; i < t.length; i += 4) if (t[i] === byName.hiddenCell.id) known.add(`${t[i + 1]},${t[i + 2]},${kinds[t[i + 3]].object}`);
    for (const o of g.objects) {
      const c = o.x >> 4, r = o.y >> 4;
      if (!CELLS.has(o.o) || o.is.has('oWater') || c >= cols || r < 0 || r >= rows) continue;
      const k = kinds[kind[r * cols + c]];
      if (k.object !== o.o && !known.has(`${c},${r},${o.o}`) && !/^moai/.test(k.name) && !(o.o === 'oWeb' && kindLiquid[k.id]) && !(k.name === 'border' && o.o === 'oBlock')) return `${o.o} at ${c},${r} is lost under ${k.name}`;
    }
  }
  if (g.flags.key && !g.flags.lockedChest) return 'key without chest';
  if (JUNGLE && level === 7 && !g.state.madeMarketEntrance) return 'no way to the black market';
  if (g.state.madeUdjatEye === false && g.flags.key) return 'eye not kept';
  if (t.filter((v, j) => j % 4 === 0 && v === byName.damsel.id).length > 2) return 'damsels';
});
if (!MINES) console.log('     seen: ' + Object.entries(seen).map(([k, v]) => k + ' ' + v).join(', '));
if (gaps.size) console.log('     still missing in shared files, replaced for now: ' + [...gaps].join('; '));

// ---------------------------------------------------------------- the GML itself
const heads = {}, events = {}, code = {};
for (const f of fs.readdirSync(ORIG + '/objects')) {
  const name = f.slice(0, -4), text = fs.readFileSync(`${ORIG}/objects/${f}`, 'utf8');
  const m = /^\/\/ sprite (\S+) parent (\S+) solid \d+ depth (-?\d+)/.exec(text);
  heads[name] = { sprite: m[1], parent: m[2], depth: +m[3] };
  events[name] = {};
  for (const part of text.split(/^\/\/\/\/ EVENT /m).slice(1)) events[name][part.split(/\s/)[0]] = part.slice(part.indexOf('\n'));
}
const index = JSON.parse(fs.readFileSync(ORIG + '/index.json'));
const spriteOf = Object.fromEntries(index.sprites.map(s => [s.name, s]));
const pictures = new Set([...index.sprites, ...index.backgrounds].map(s => s.name));
const ids = Object.keys(heads), idOf = Object.fromEntries(ids.map((o, i) => [o, 126 + i]));   // the EXE's first object is 126
const scripts = new Set(fs.readdirSync(ORIG + '/scripts').map(f => f.slice(0, -4)));

function translate(text) {
  const tokens = text.replace(/^\/\/ ACTION 604 .*$/gm, 'event_inherited();').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
    .match(/"[^"]*"|\d+(?:\.\d+)?|\.\d+|\w+|[=!<>+\-*\/]=|&&|\|\||\S/g) ?? [];
  let p = 0, depth = 0;
  const peek = () => tokens[p], take = () => tokens[p++], self = () => 's' + depth;
  const eat = t => peek() === t && ++p > 0;
  const need = t => { if (!eat(t)) throw Error(`expected ${t}, got ${tokens.slice(p - 5, p + 5).join(' ')}`); };
  const args = close => { const a = []; while (!eat(close)) { a.push(expr()); eat(','); } return a; };
  function primary() {
    const t = take();
    let e;
    if (t === '(') { e = `(${expr()})`; need(')'); }
    else if (t === 'not' || t === '!') return `!(${primary()})`;
    else if (t === '-') return `-(${primary()})`;
    else if (/^["\d.]/.test(t)) return t;
    else if (peek() === '(') { take(); return `call(${[JSON.stringify(t), self(), ...args(')')].join()})`; }
    else if (/^(true|false)$/.test(t)) return t;
    else if (t === 'global') e = 'global';
    else if (idOf[t]) e = `${idOf[t]}`;
    else if (pictures.has(t)) return JSON.stringify(t);
    else if (/^argument\d$/.test(t)) return `(args[${t.at(-1)}] ?? 0)`;
    else e = field(self(), t);
    while (eat('.')) e = field(e === 'global' ? e : `the(${e})`, take());
    return e;
  }
  const field = (on, name) => eat('[') ? `${on}[${JSON.stringify(name + '[')} + [${args(']').join()}]]` : `${on}.${name}`;
  const LEVELS = [['and', 'or', '&&', '||'], ['==', '=', '!=', '<', '>', '<=', '>='], ['+', '-'], ['*', '/', 'div', 'mod']];
  function expr(l = 0) {
    if (l === 4) return primary();
    let e = expr(l + 1);
    while (LEVELS[l].includes(peek())) {
      const op = take(), b = expr(l + 1);
      if (l === 0) { const and = op === 'and' || op === '&&'; e = G1 ? `${and ? 'and' : 'or'}(${e},${b})` : `(${e} ${and ? '&&' : '||'} ${b})`; }
      else if (op === 'div') e = `Math.trunc(${e}/${b})`;
      else e = `(${e} ${op === '=' ? '==' : op === 'mod' ? '%' : op} ${b})`;
    }
    return e;
  }
  function simple() {                                            // an assignment or a call
    const left = primary();
    if (/^([+\-*\/]?=)$/.test(peek() ?? '')) return `${left} ${take()} ${expr()}`;
    return left;
  }
  function statement() {
    if (eat(';')) return ';';
    if (eat('{')) { let s = '{'; while (!eat('}')) s += statement(); return s + '}'; }
    if (eat('globalvar') || eat('var')) { while (take() !== ';'); return ';'; }
    if (eat('if')) { const c = expr(); let s = `if (${c}) ${statement()}`; if (eat('else')) s += ` else ${statement()}`; return s; }
    if (eat('while')) return `while (${expr()}) ${statement()}`;
    if (eat('repeat')) return `for (const _ of Array(${expr()})) ${statement()}`;
    if (eat('for')) {
      need('('); const a = simple(); need(';'); const b = expr(); need(';'); const c = simple(); need(')');
      return `for (${a}; ${b}; ${c}) ${statement()}`;
    }
    if (eat('with')) { const w = expr(); depth++; const s = `for (const ${self()} of each(${w})) ${statement()}`; depth--; return s; }
    if (eat('switch')) {
      let s = `switch (${expr()}) {`; need('{');
      while (!eat('}')) { if (eat('case')) { s += `case ${expr()}:`; need(':'); } else if (eat('default')) { need(':'); s += 'default:'; } else s += statement(); }
      return s + '}';
    }
    if (eat('break')) { eat(';'); return 'break;'; }
    if (eat('exit')) { eat(';'); return 'return 0;'; }
    if (eat('return')) { const e = expr(); eat(';'); return `return ${e};`; }
    const s = simple(); eat(';'); return s + ';\n';
  }
  let out = '';
  while (p < tokens.length) out += statement();
  return out;
}
const compile = (key, text) => code[key] ??= new Function('s0', 'args', 'global', 'call', 'the', 'each', 'and', 'or',
  'const room = global.testRoom, room_width = 672, room_height = global.testHeight;' + translate(text).replace(/s\d+\.(room|room_width|room_height)\b/g, '$1'));

function original(seed, level, state) {
  const rolls = new Rolls(seed, level, G1), all = [], tiles = [], global = {};
  const members = new Map();                                   // object -> its instances and its children's, in order of creation
  const live = id => (members.get(id) ?? []).filter(s => !s.dead);
  const each = w => typeof w === 'object' ? [w] : function* (list) { for (const s of list) if (!s.dead) yield s; }(live(w));
  const the = e => typeof e === 'object' ? e : live(e)[0];
  const and = (a, b) => !!a && !!b, or = (a, b) => !!a || !!b;
  const box = (s, x, y) => {
    if (x !== undefined) return place(s, x, y);
    if (s.at !== s.sprite_index + s.x + ',' + s.y) { s.at = s.sprite_index + s.x + ',' + s.y; s.box = place(s, s.x, s.y); }
    return s.box;
  };
  const place = (s, x, y) => {
    const p = spriteOf[s.sprite_index]; if (!p) return [x, y, x, y];
    const [l, r, b, t] = p.mask[0]; return [x - p.ox + l, y - p.oy + t, x - p.ox + r, y - p.oy + b];
  };
  const hits = (a, id) => { for (const s of members.get(id) ?? []) if (!s.dead) { const b = box(s); if (a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3]) return s; } return 0; };
  const run = (key, text, s, args = []) => compile(key, text)(s, args, global, call, the, each, and, or);
  function event(s, object, number) {
    for (let o = object; heads[o]; o = heads[o].parent) if (events[o][number] !== undefined) {
      const outer = s.inherit;
      s.inherit = () => event(s, heads[o].parent, number);
      run(o + number, events[o][number], s);
      s.inherit = outer;
      return;
    }
  }
  function make(x, y, object) {
    const h = heads[object], p = spriteOf[h.sprite], s = { object, x, y, sprite_index: h.sprite, depth: h.depth, sprite_width: p?.w ?? 0, sprite_height: p?.h ?? 0 };
    all.push(s);
    for (let o = object; heads[o]; o = heads[o].parent) members.has(idOf[o]) ? members.get(idOf[o]).push(s) : members.set(idOf[o], [s]);
    return s;
  }
  const native = {
    rand: (s, a, b) => rolls.rand(a, b),
    instance_create: (s, x, y, id) => { const o = ids[id - 126], n = make(x, y, o); event(n, o, '0_0'); return n; },
    instance_destroy: s => { event(s, s.object, '1_0'); s.dead = true; },
    event_inherited: s => s.inherit(),
    instance_exists: (s, id) => typeof id === 'object' ? !id.dead : live(id).length > 0,   // an instance or an object
    collision_point: (s, x, y, id) => hits([x, y, x, y], id),
    collision_rectangle: (s, x1, y1, x2, y2, id) => hits([x1, y1, x2, y2], id),
    instance_place: (s, x, y, id) => hits(box(s, x, y), id),
    distance_to_object: (s, id) => live(+id).reduce((d, o) => {
      const a = box(s), b = box(o); return Math.min(d, Math.hypot(Math.max(0, b[0] - a[2], a[0] - b[2]), Math.max(0, b[1] - a[3], a[1] - b[3])));
    }, 1e6),
    point_distance: (s, a, b, c, d) => Math.hypot(a - c, b - d),
    tile_add: (s, bg, sx, sy, w, h, x, y, depth) => tiles.push([bg, sx, sy, w, h, x, y, depth].join()),
    tile_layer_find: (s, depth, x, y) => 1 + tiles.findIndex(t => { const [, , , w, h, tx, ty, d] = t.split(',').map(Number); return d === depth && x >= tx && x < tx + w && y >= ty && y < ty + h; }),
    tile_delete: (s, n) => { tiles.splice(n - 1, 1); },
    room_get_name: (s, r) => r,
    abs: (s, v) => Math.abs(v),
    string: (s, v) => String(v), string_upper: (s, v) => v.toUpperCase(),
    string_char_at: (s, t, i) => t[i - 1] ?? '',
    string_delete: (s, t, i, n) => t.slice(0, i - 1) + t.slice(i - 1 + n),
    string_insert: (s, a, t, i) => t.slice(0, i - 1) + a + t.slice(i - 1),
  };
  const call = (name, s, ...args) => {
    if (native[name]) return native[name](s, ...args);
    if (!scripts.has(name)) throw Error('no function ' + name);
    return run(name, code[name] ? '' : fs.readFileSync(`${ORIG}/scripts/${name}.gml`, 'utf8'), s, args);
  };
  // oTransition 391-396: the lake is rolled before the level's room is made
  const lake = JUNGLE && !state.genBlackMarket && rolls.rand(1, Number(/global\.probLake = (\d+)/.exec(fs.readFileSync(ORIG + '/scripts/scrClearGlobals.gml', 'utf8'))[1])) === 1;
  const room = index.rooms.find(r => r.name === (lake ? 'rLevel3' : ICE ? 'rLevel2' : OLMEC ? 'rOlmec' : 'rLevel'));
  Object.assign(global, { testRoom: room.name, testHeight: room.h });
  for (const [x, y, o] of room.inst) if (o !== 'oLevel') make(x, y, o);
  const game = all.find(s => s.object === 'oGame');
  Object.assign(global, { isTunnelMan: false, isDamsel: false, gameStart: true, lake, customLevel: false, cleanSolids: false, graphicsHigh: true, hadDarkLevel: false });
  call('scrClearGlobals', game);
  Object.assign(global, { noDarkLevel: false, lake }, state, { currLevel: level });
  Object.assign(game, { damsel: false, idol: false, altar: false });
  // Create events of what stands in Olmec's room, up to oGame's, which makes the level. The other rooms' roll nothing.
  if (OLMEC) for (const o of all.slice(0, all.indexOf(game))) if (/^o(Temple|Lava|LavaSolid|Olmec)$/.test(o.object)) event(o, o.object, '0_0');
  call('scrInitLevel', game);
  return { rolls, tiles, all, global };
}
const SIDED = { oZombie: 'facing', oFrog: 'facing', oFireFrog: 'facing', oMonkey: 'facing', oPiranha: 'dir', oUFO: 'shiftToggle', oSmashTrap: 'dir', oSmashTrapLit: 'dir', oOlmec: 'facing' };   // what `extra` says
const drawn = s => !/^o(Rubble\w*|Leaf|Room|Game|Player1|FinalBoss|BlackBG|BlackFadeUp)$/.test(s.object);
check('port equals the original scripts, run as GML', M, (seed, level, i) => {
  const s = stateFor(i), a = generate(seed, level, s), b = original(seed, level, s);
  for (let y = 0; y < a.path.length; y++) for (let x = 0; x < 4; x++) if (a.path[y][x] !== b.global[`roomPath[${x},${y}`]) return 'path';
  const line = (o, x, y, sprite, hard, shop, side) => `${o} ${x},${y} ${sprite}${hard ? ' invincible' : ''}${shop ? ' shop wall' : ''}${side}`;
  const mine = a.objects.map(o => line(o.o, o.x, o.y, o.sprite, o.invincible, o.shopWall, SIDED[o.o] ? ' ' + o.extra : /^xoc|^ruby|^lavaS/.test(o.kind) ? ' ' + o.kind : ''));
  const theirs = b.all.filter(s => !s.dead && drawn(s)).map(o => line(o.object, o.x, o.y, o.sprite_index, o.invincible, o.shopWall,
    o.object === 'oPiranha' ? ' ' + (o.dir === 180 ? 1 : 0) : SIDED[o.object] ? ' ' + o[SIDED[o.object]] : o.spurt ? ' lavaSpurt' : o.object === 'oXocBlock' ? ' xoc' + o.treasure : o.treasure ? ' rubyBrick' : ''));
  const d = mine.findIndex((v, j) => v !== theirs[j]);
  if (d >= 0 || mine.length !== theirs.length) return `object ${d}: ${mine[d]}, GML ${theirs[d]}`;
  if (a.rolls !== b.rolls.count) return `${a.rolls} rolls, GML ${b.rolls.count}`;
  const tiles = a.tiles.map(t => [t.bg, t.sx, t.sy, t.w, t.h, t.x, t.y, t.depth].join());
  if (tiles.join('|') !== b.tiles.join('|')) return 'tiles';
  for (const k of ['madeUdjatEye', 'hadDarkLevel', ...JUNGLE ? ['madeMarketEntrance', 'madeBlackMarket'] : [], ...ICE ? ['madeMoai'] : []]) if (!!a.state[k] !== !!b.global[k]) return k;
  if (a.flags.dark !== b.global.darkLevel || a.flags.snakePit !== b.global.snakePit) return 'flags';
  if (JUNGLE && (a.flags.lake !== b.global.lake || a.flags.cemetery !== b.global.cemetary || a.flags.blackMarket !== b.global.blackMarket)) return 'flags of the jungle';
  if (ICE && (a.flags.alienCraft !== b.global.alienCraft || a.flags.yetiLair !== b.global.yetiLair)) return 'flags of the ice';
  if (TEMPLE && (a.flags.sacrificePit !== b.global.sacrificePit || a.flags.goldDoor !== b.global.madeGoldEntrance)) return 'flags of the temple';
});
process.exitCode = failed ? 1 : 0;
