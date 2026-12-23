// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Runs the ORIGINAL GML text of creatures, traps and water of levels 5-16, from build/orig, as it stands.
// No rule of the game is written here. The grammar comes from gml-oracle.js; the machine is a second one, with
// events for every object: alarms 2_n, step 3_0, begin and end step, collisions 4_n, end of an animation 7_7, inheritance (action 604),
// the box of every picture of a sprite, and the original's order of objects.
//
// Assumed about GameMaker 8, besides what gml-oracle.js assumes:
//   the order alarms, step, collisions, end step, pictures; within an event by object number, then by age;
//   points are rounded to the pixel; collisions use the boxes of the pictures, not their pixels;
//   an instance that destroys itself finishes its event.
// Options:
//   fixed: speeds are kept in 1/256 (each time one is written), as our side has them; the text stays the same;
//   still: every sprite has the box of its first picture (spears and the psychic wave keep all of theirs; spikes with blood are 1 pixel lower, here not);
//   whole: point_direction sees whole pixels only;
//   trig: 'table' gives point_direction, cos and sin the 128 directions of creatures.js; 'real' the true ones.
// A roll counts only if its result can matter (CONTRACTS.md). The others, named in QUIET_ROLLS and CASES, take
// numbers from a second stream: pictures of blood, leaves and rubble; rolls of what is already gone.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const { compile, sprites: pictures, objects: known, round } = require('./gml-oracle');
const { direction } = require('./creatures');
const ORIG = path.join(__dirname, '../build/orig'), MASKS = path.join(__dirname, '../build/fauna/masks.json');
const read = (kind, name) => fs.readFileSync(path.join(ORIG, kind, name + '.gml'), 'latin1');

// The boxes of all pictures and the numbers of the objects are only in the game's file.
function masks() {
  if (!fs.existsSync(MASKS)) {
    const log = console.log; console.log = () => {};
    let d; try { d = require('../compiler/gm8').readExe(fs.readFileSync(path.join(__dirname, '../build/game/Spelunky.exe'))); } finally { console.log = log; }
    fs.mkdirSync(path.dirname(MASKS), { recursive: true });
    fs.writeFileSync(MASKS, JSON.stringify({ objects: d.objects.map(([i, o]) => [o.name, i]), masks: Object.fromEntries(d.sprites.map(([, s]) => [s.name, s.masks])) }));
  }
  return JSON.parse(fs.readFileSync(MASKS, 'utf8'));
}
const data = masks(), objects = Object.create(null), sprites = Object.create(null), byId = [];
for (const [name, id] of data.objects) if (known[name]) byId[id] = objects[name] = { name, id, sprite: known[name].sprite, parent: known[name].parent };
for (const n in pictures) byId[pictures[n].id] = sprites[n] = { ...pictures[n], mask: data.masks[n] };
for (const n in objects) { objects[n].kin = new Set(); for (let q = objects[n]; q; q = objects[q.parent]) objects[n].kin.add(q.id); }
const SCRIPTS = new Set(fs.readdirSync(path.join(ORIG, 'scripts')).map(f => f.slice(0, -4)));
const NOONE = -4;
const MOVING = new Set(['sSpearsLeft', 'sSpearsRight', 'sPsychicWave', 'sPsychicWaveP', 'sExplosion']); // these keep the boxes of all their pictures
const VK = { true: 1, false: 0, self: -1, other: -2, all: -3, noone: NOONE, pi: Math.PI, c_white: 0xffffff, c_yellow: 0xffff, c_red: 255, room: 1, room_speed: 30 };

const EFFECTS = ['oOlmecDebris', 'oPsychicCreate2', 'oYellowTrail', 'oMagmaTrail', 'oLavaDrip', 'oPsychicCreateP', 'oLeaf', 'oBurn', 'oBone', 'oRubble', 'oRubbleSmall', 'oRubblePiece', 'oDrip', 'oBloodTrail', 'oBubble', 'oSmokePuff', 'oSplash', 'oPoof', 'oFlame', 'oFlameTrail', 'oRubbleDark', 'oLaserTrail', 'oLaserExplode', 'oPsychicCreate', 'oFlareSpark'];
const QUIET_ROLLS = new RegExp(EFFECTS.join('\\b|') + '|rubble|bubbleTimer|scrCreateBlood|scrCreateFlame');
const QUIET = ['playSound', 'SS_IsSoundPlaying', 'playMusic', 'stopAllMusic', 'startMusic', 'scrUpdateHighscores', 'scrCreateFlame', 'scrShake', 'draw_sprite', 'draw_sprite_ext', 'tile_layer_find', 'tile_delete', 'instance_activate_object'];
// Rolls that matter only sometimes: [object, words of the line, when it is not one of ours].
const CASES = [
  ['oMonkey', 'global.money >= n and rand(1,10)', (R, S) => R.get(R.glob, 'money') < R.get(S, 'n')],
  ['oMonkey', '', R => R.actor.gone], // he died this step and still robs the hero
  // one degree to a side: less than half a step of the 128 directions
  ['oPiranha', 'rand(0,1)-rand(0,1)', () => true, true], ['oDeadFish', 'rand(0,1)-rand(0,1)', () => true, true],
  // the yell: he draws first and looks at the place then; ours draws only for the ice that can come loose
  ['oYetiKing', 'rand(1,60)', (R, S) => { const k = R.king; return Math.abs(k.x + 16 - (S.x + 8)) <= 16 || Math.sqrt((S.x - k.x) ** 2 + (S.y - k.y) ** 2) >= 96; }],
  ['oDarkFall', 'rand(', () => true], // rubble
  ['oLaser', 'rand(0,2)-rand(1,2)', () => true], ['oPsychicWave', 'rand(0,2)-rand(1,2)', () => true], // overwritten in the next line
  ['oAlienBoss', 'rand(1,2) == 1', () => true], ['oAlienBoss', 'rand(14,18)', () => true], // he bleeds
  ['oLava', 'flame.yVel', (R, S) => R.ids.get(S.flame).object !== 'oMagma'], // a flame is only a picture
  ['oPsychicWaveP', 'rand(0,2)-rand(1,2)', () => true],
  ['oOlmec', 'debris.', () => true],
  ['oManTrap', 'status == SLEEPY and image_index == 6', () => true],
];

// Of what is gone these rolls still count: its event goes on and makes a thing.
const LOUD = [['oTombLord', 'rand('], ['oMagmaMan', 'rand(1,6) == 1']];
// random() is a picture's, but for these: 1/256 steps.
const THROWN = ['oFly', 'oMagma', 'oYellowBall'];

const env = { constants: Object.assign(Object.create(null), VK), globals: new Set(['gamepad', 'joyid', 'debug']) };
for (const n in objects) env.constants[n] = objects[n].id;
for (const n in sprites) env.constants[n] = sprites[n].id;
const ARGS = 'var ' + Array.from({ length: 16 }, (_, i) => 'argument' + i).join(',') + ';';
const scripts = {}, code = {}, lines = {};
const make = (src, where) => compile(src, where, env, { withBreak: 'inner' });
const script = n => scripts[n] || (scripts[n] = make(ARGS + read('scripts', n), n + '.gml'));
function events(name) {
  if (code[name]) return code[name];
  const text = read('objects', name), parts = text.split(/^\/\/\/\/ EVENT (\S+).*$/m), out = code[name] = {};
  lines[name] = text.split('\n');
  let line = parts[0].split('\n').length;
  for (let i = 1; i < parts.length; i += 2) {
    const t = parts[i + 1], e = { inherits: /^\/\/ ACTION 604 /m.test(t), ends: /^\/\/ ACTION 203 /m.test(t), src: '\n'.repeat(line - 1) + t, run: null };
    const speed = /^\/\/ ACTION 611 .*'image_speed', '([\d.]+)'/m.exec(t); if (speed) e.speed = Number(speed[1]);
    if (/^\/\/ ACTION (?!604|203|611|603|605)\d+ /m.test(t)) e.odd = true;
    out[parts[i]] = e; line += t.split('\n').length - 1;
  }
  return out;
}
// The object whose text answers an event: itself or the nearest parent.
const answers = new Map();
function owner(name, e) {
  const k = name + ' ' + e; if (answers.has(k)) return answers.get(k);
  let o = name; while (objects[o] && !events(o)[e]) o = objects[o].parent;
  const r = objects[o] ? o : null; answers.set(k, r); return r;
}
const collisions = new Map();
function touches(name) {
  if (!collisions.has(name)) {
    const s = new Set(); for (let o = name; objects[o]; o = objects[o].parent) for (const e in events(o)) if (e.startsWith('4_')) s.add(Number(e.slice(2)));
    collisions.set(name, [...s].sort((a, b) => a - b));
  }
  return collisions.get(name);
}

function createArea(options = {}) {
  const opt = { fixed: true, trig: 'table', room: 'rLevel', still: true, roll: () => 0, quietRoll: n => Math.floor(Math.random() * n), live: [], width: 672, height: 544, ...options };
  const eq = (a, b) => a === b;
  const R = { round, line: '', t: v => v >= 0.5, unset: new Set(), glob: Object.create(null), top: Object.create(null), list: [], cells: [], ids: new Map(), nextId: 100001 };
  R.op = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => { if (b === 0) throw new Error('division by 0 at ' + R.line); return a / b; },
    div: (a, b) => Math.trunc(a / b), mod: (a, b) => a % b, '|': (a, b) => a | b, '&': (a, b) => a & b, '^': (a, b) => a ^ b, '<<': (a, b) => a << b, '>>': (a, b) => a >> b,
    '&&': (a, b) => R.t(a) && R.t(b) ? 1 : 0, '||': (a, b) => R.t(a) || R.t(b) ? 1 : 0, '^^': (a, b) => R.t(a) !== R.t(b) ? 1 : 0,
    '=': (a, b) => eq(a, b) ? 1 : 0, '==': (a, b) => eq(a, b) ? 1 : 0, '!=': (a, b) => eq(a, b) ? 0 : 1, '<>': (a, b) => eq(a, b) ? 0 : 1,
    '<': (a, b) => a < b ? 1 : 0, '>': (a, b) => a > b ? 1 : 0, '<=': (a, b) => a <= b ? 1 : 0, '>=': (a, b) => a >= b ? 1 : 0 };
  R.ix = (i, j) => { const n = Math.floor(i); return j === undefined ? (n ? `[${n}]` : '') : `[${n},${Math.floor(j)}]`; };
  R.get = (o, k) => { const v = o[k]; if (v !== undefined) return v; if (k in view) return view[k]; if (k === 'sprite_width') { const s = byId[o.sprite_index]; return s ? s.w : 0; } if (k === 'sprite_height') { const s = byId[o.sprite_index]; return s ? s.h : 0; } R.unset.add(k); return 0; };
  const snap = v => Math.sign(v) * Math.round(Math.abs(v) * 256 + 1e-7) / 256;
  const speeds = new Set(['xVel', 'yVel']);
  R.set = (holders, k, f, v) => { for (const o of holders) { let n = f ? f(R.get(o, k), v) : v; if (opt.fixed && speeds.has(k)) n = snap(n); if (k === 'image_index' || k === 'sprite_index') o.fresh = false; o[k] = n; } };
  const view = { view_xview: 0, view_yview: 0, view_wview: 320, view_hview: 240, room_width: opt.width, room_height: opt.height, room_speed: 30 };
  const fresh = () => { lists = new Map(); others.clear(); };
  const kind = (i, id) => objects[i.object].kin.has(id);
  let lists = new Map();
  const every = id => { let a = lists.get(id); if (!a) lists.set(id, a = [...R.cells, ...R.list].filter(i => !i.gone && kind(i, id))); return a; };
  R.all = (v, S, O) => {
    if (v === -1) return [S]; if (v === -2) return [O];
    if (v >= 100001) { const i = R.ids.get(v); return i && !i.gone ? [i] : []; }
    return every(v);
  };
  R.first = (v, S, O, where) => {
    if (v >= 100001 && R.ids.has(v)) return R.ids.get(v); // what is gone keeps its variables until the end of the event
    const a = R.all(v, S, O); if (!a.length) throw new Error(`no instance ${byId[v] ? byId[v].name : v} at ${R.line} (${where})`); return a[0];
  };
  const created = []; // what came in this step, effects left out
  function add(object, x, y) {
    const o = objects[object], i = Object.assign(Object.create(null), { id: R.nextId++, object, object_index: o.id, x, y, sprite_index: sprites[o.sprite] ? sprites[o.sprite].id : -1, image_index: 0, image_speed: 1, image_xscale: 1, image_yscale: 1, visible: 1, depth: 0 });
    for (let a = 0; a < 12; a++) i['alarm' + R.ix(a)] = -1;
    R.ids.set(i.id, i); return i;
  }
  const join = i => { R.list.push(i); fresh(); return i; };
  const box = (i, x = i.x, y = i.y) => {
    let s = byId[i.sprite_index]; if (opt.still && s === sprites.sSpikesBlood) s = sprites.sSpikes; if (!s || !s.mask || !s.mask.length) return null;
    const moving = !opt.still || MOVING.has(s.name);
    const [l, r, b, t] = s.mask[moving ? Math.floor(i.image_index) % s.mask.length : 0]; if (l > r || t > b) return null;
    x = round(x); y = round(y); return [x - s.ox + l, y - s.oy + t, x - s.ox + r, y - s.oy + b];
  };
  const meet = (a, b) => a && b && a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
  function find(q, object, skip) {
    if (!q) return NOONE; q = q.map(round);
    if (object >= 100001) { const i = R.ids.get(object); return i && !i.gone && i !== skip && meet(q, box(i)) ? i.id : NOONE; }
    if (q[2] - q[0] < 200) for (let r = (q[1] >> 4); r <= q[3] >> 4; r++) for (let c = q[0] >> 4; c <= q[2] >> 4; c++) {
      for (const i of grid.get(r * 1000 + c) || []) if (!i.gone && i !== skip && kind(i, object) && meet(q, box(i))) return i.id;
    }
    for (const i of loose(object)) if (i !== skip && meet(q, box(i))) return i.id;
    return NOONE;
  }
  // The cells of the level stand still: they are found by place, in the order they were made (row by row).
  const grid = new Map(), others = new Map();
  const loose = id => { let a = others.get(id); if (!a) others.set(id, a = every(id).filter(i => !i.isCell)); return a; };
  const area = (x1, y1, x2, y2) => [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)];
  // Not Math.hypot: its last bit is off for one pair in three, and two at the same distance would no longer be a tie (the older one wins).
  const length = (x, y) => Math.sqrt(x * x + y * y);
  const apart = (a, b) => a && b ? length(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3])) : 1e6;
  const angles = new Map(), table = opt.trig === 'table'; // degrees, and radians, to the unit vector of the table
  const turn = (v, a) => { angles.set(a, v); angles.set(a * Math.PI / 180, v); return a; };
  for (const [a, v] of [[0, [256, 0]], [90, [0, -256]], [180, [-256, 0]], [270, [0, 256]]]) turn(v, a);
  const F = {
    abs: Math.abs, floor: Math.floor, ceil: Math.ceil, round, frac: x => x - Math.trunc(x), sqrt: Math.sqrt, sqr: x => x * x, sign: Math.sign, min: Math.min, max: Math.max,
    degtorad: x => x * Math.PI / 180, radtodeg: x => x * 180 / Math.PI, arctan: Math.atan, string: String, string_length: s => s.length,
    cos: a => table && angles.has(a) ? angles.get(a)[0] / 256 : Math.cos(a), sin: a => table && angles.has(a) ? -angles.get(a)[1] / 256 : Math.sin(a),
    point_distance: (a, b, c, d) => length(c - a, d - b),
    point_direction: (a, b, c, d) => {
      if (!table) return (Math.atan2(b - d, c - a) * 180 / Math.PI + 360) % 360;
      const v = opt.whole ? direction(round(c) - round(a), round(d) - round(b)) : direction(c - a, d - b); if (!v[0] && !v[1]) return 0;
      return turn(v, (Math.atan2(-v[1], v[0]) * 180 / Math.PI + 360) % 360);
    },
    object_get_parent: x => { const q = objects[byId[x].parent]; return q ? q.id : -1; }, room_get_name: () => opt.room,
    keyboard_check: () => 0, keyboard_check_pressed: () => 0, keyboard_check_released: () => 0, joystick_exists: () => 0,
  };
  const G = { // functions that need to know who asks
    instance_exists: (S, O, v) => R.all(v, S, O).length ? 1 : 0, instance_number: (S, O, v) => R.all(v, S, O).length,
    instance_nearest: (S, O, x, y, v) => { if (opt.whole) { x = round(x); y = round(y); } const a = R.all(v, S, O); if (!a.length) return NOONE; return a.reduce((b, i) => length(i.x - x, i.y - y) < length(b.x - x, b.y - y) ? i : b).id; },
    instance_create: (S, O, x, y, v) => {
      const n = byId[v].name, i = add(n, x, y), effect = EFFECTS.includes(n) || n === 'oBlood' && !opt.live.includes('oBlood');
      if (effect) return i.id;
      join(i); created.push(i); i.frozen = !opt.live.includes(n);
      const quiet = R.quiet; if (i.frozen && opt.quietCreate !== false && !(opt.rollCreate || []).includes(n)) R.quiet = true;
      fire(i, '0_0', S); R.quiet = quiet; return i.id;
    },
    instance_destroy: S => { if (S.gone) return 0; S.gone = true; fresh(); if (!S.noEnd) fire(S, '1_0'); return 0; },
    instance_activate_region: () => 0, // everything is awake here
    instance_place: (S, O, x, y, v) => find(box(S, x, y), v, S), place_meeting: (S, O, x, y, v) => find(box(S, x, y), v, S) === NOONE ? 0 : 1,
    collision_point: (S, O, x, y, v, prec, notme) => find([x, y, x, y], v, R.t(notme) ? S : null),
    instance_position: (S, O, x, y, v) => find([x, y, x, y], v, null),
    collision_line: (S, O, a, b, c, d, v, prec, notme) => find(area(a, b, c, d), v, R.t(notme) ? S : null),
    collision_rectangle: (S, O, a, b, c, d, v, prec, notme) => find(area(a, b, c, d), v, R.t(notme) ? S : null),
    distance_to_object: (S, O, v) => Math.min(1e6, ...R.all(v, S, O).map(i => apart(box(S), box(i)))),
    distance_to_point: (S, O, x, y) => apart(box(S), [x, y, x, y]),
    random: (S, O, n) => { if (!THROWN.includes(S.object) || R.quiet || S.gone) return opt.quietRoll(1 << 16) / 65536 * n; const r = opt.roll(n * 256); rolls.push([n * 256, r, R.line]); return r / 256; },
    action_kill_object: S => G.instance_destroy(S),
  };
  const rolls = []; // the rolls of a step that count: [n, result, line]
  function rand(S, a, b) {
    const n = b - a + 1, [file, line] = R.line.split(':'), o = file.replace('.gml', ''), text = lines[o] ? lines[o][line - 1] : '';
    const special = CASES.find(c => c[0] === o && text.includes(c[1]) && c[2](R, S));
    if (special && special[3] && table) return a;
    if (R.quiet || S.gone && !LOUD.some(c => c[0] === o && text.includes(c[1])) || S.object === 'oBlood' || special || QUIET_ROLLS.test(text)) return a + opt.quietRoll(n);
    const r = opt.roll(n); rolls.push([n, r, R.line]); return a + r;
  }
  R.call = (n, S, O, args) => {
    if (n === 'rand') return rand(S, args[0], args[1]);
    if (QUIET.includes(n) || n.startsWith('draw_')) return 0;
    if (n === 'scrCreateBlood' && !opt.live.includes('oBlood')) return 0;
    if (SCRIPTS.has(n)) return script(n)(R, S, O, args);
    if (G[n]) return G[n](S, O, ...args);
    if (!F[n]) throw new Error('GameMaker function ' + n + ' is missing, at ' + R.line);
    return F[n](...args);
  };
  function fire(i, e, other = i, from = i.object) {
    const o = owner(from, e); if (!o) return false;
    const c = events(o)[e];
    if (c.odd) throw new Error(`${o} ${e}: an action that is not known here`);
    if (c.inherits && objects[o].parent !== 'None') fire(i, e, other, objects[o].parent);
    if (c.speed !== undefined) i.image_speed = c.speed;
    if (!c.run) c.run = make(c.src, o + '.gml');
    const outer = R.actor; R.actor = i;
    c.run(R, i, other, []);
    R.actor = outer;
    if (c.ends) G.instance_destroy(i);
    return true;
  }
  // Every live instance with an event, by object number and age. One that comes meanwhile takes part, if its turn is still to come.
  function phase(e) {
    const done = new Set();
    const ids = () => [...new Set(R.list.filter(i => !i.frozen && !i.gone && owner(i.object, e)).map(i => i.object_index))].sort((a, b) => a - b);
    for (let id = -1; (id = ids().find(n => n > id)) !== undefined;) {
      for (let n = 0; n < R.list.length; n++) { const i = R.list[n]; if (i.object_index === id && !i.gone && !i.frozen && !done.has(i)) { done.add(i); fire(i, e); } }
    }
  }
  function step() {
    created.length = rolls.length = 0;
    phase('3_1');
    for (let a = 0; a < 12; a++) { const k = 'alarm' + R.ix(a); for (const i of R.list.slice()) if (!i.frozen && !i.gone && i[k] > 0 && --i[k] === 0) { i[k] = -1; fire(i, '2_' + a); } }
    phase('3_0'); collide(); phase('3_2'); animate();
    if (R.cells.some(i => i.gone)) { R.cells = R.cells.filter(i => !i.gone); fresh(); }
    if (R.list.some(i => i.gone)) { R.list = R.list.filter(i => !i.gone); fresh(); }
  }
  function collide() {
    const order = [...new Set(R.list.filter(i => !i.frozen).map(i => i.object_index))].sort((a, b) => a - b);
    for (const id of order) for (const t of touches(byId[id].name)) for (const i of R.list.slice()) if (i.object_index === id && !i.frozen)
      for (const j of every(t).slice()) { if (i.gone) break; if (j !== i && !j.gone && meet(box(i), box(j))) fire(i, '4_' + t, j); }
  }
  function animate() {
    for (const i of R.list.slice()) if (!i.gone && !i.frozen) {
      const s = byId[i.sprite_index]; if (!s) continue;
      i.image_index = Math.round((i.image_index + i.image_speed) * 1e6) / 1e6; // 0.6 and 0.8 a step add up without dust
      if (i.image_index >= s.n) { i.image_index -= s.n; fire(i, '7_7'); }
    }
  }
  const game = join(add('oGame', 0, 0)); game.frozen = true; game.time = 1;
  Object.assign(R.glob, { plife: 4, bombs: 4, rope: 4, money: 0, currLevel: 5, levelType: 1, ...opt.globals });
  const hero = join(add('oPlayer1', 0, 0)); hero.frozen = true;
  // The variables a room, a cell or a hero has before the first step; cells roll nothing here.
  const put = (object, x, y, props = {}, make_ = true) => { const i = join(add(object, x, y)); if (make_) fire(i, '0_0'); Object.assign(i, props); return i; };
  const cell = (object, x, y, props = {}) => { const i = add(object, x, y); R.cells.push(i); fresh(); const at = (y >> 4) * 1000 + (x >> 4); if (!grid.has(at)) grid.set(at, []); grid.get(at).push(i); return Object.assign(i, { frozen: true, noEnd: true, isCell: true, invincible: 0, cleanDeath: 1 }, props); };
  // Lines of an object's file as they stand, run by an instance.
  const lines_ = (object, from, to) => { const run = make('\n'.repeat(from - 1) + read('objects', object).split('\n').slice(from - 1, to).join('\n'), object + '.gml'); events(object); return i => { const outer = R.actor; R.actor = i; run(R, i, i, []); R.actor = outer; }; };
  // A script of the original, run by an instance.
  const script_ = (n, i, args = []) => { const outer = R.actor; R.actor = i; const r = script(n)(R, i, i, args); R.actor = outer; return r; };
  return { R, event: (n, e) => owner(n, e), script: script_, lines: lines_, refresh: fresh, game, hero, view, put, cell, step, fire, collide, animate, box, created, rolls, every: n => every(objects[n].id), remove: i => G.instance_destroy(i), picture: i => byId[i.sprite_index].name, wear: (i, n) => { i.sprite_index = sprites[n].id; } };
}
module.exports = { createArea, sprites, objects, byId, EFFECTS, NOONE };
