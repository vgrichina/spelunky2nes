// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Runs the ORIGINAL GML text of the hero, from build/orig, as it stands: no rule of the game is written here.
// It shares nothing with gml-hero.js, so that the two can be compared: player/test/hero-oracle.js.
//
// What is run, in the order of GameMaker 8:
//   alarms of oPlayer1; step of oGame (only its first action, gameStepEvent); step of oPlayer1 (all of it), oWeb;
//   end step of oPlayer1; draw event (only for image_xscale); image_index += image_speed and the animation end event 7_7.
// Stubs, all in the lists STUBS and QUIET below: sounds, effects (their instances exist but do nothing and nothing
//   collides with them), highscores, music. Create events of solids, ladders and webs are not run, except oWeb's.
// Assumed about GameMaker 8, not proven by the text; each has an option:
//   break inside `with` leaves only the `with` (withBreak: 'inner'; 'outer' leaves the loop around it too);
//   round() goes to the even number at .5 (Delphi); comparison is exact (epsilon: 0);
//   oGame's step comes before the hero's (gameFirst: true);
//   and, or, xor have one priority, from left to right, and both sides are evaluated;
//   collisions test whole pixels, box edges included; an uninitialised variable reads 0 (listed in `unset`);
//   the collision box of a mirrored sprite is mirrored about its origin.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const ORIG = path.join(__dirname, '../build/orig');
const read = (kind, name) => fs.readFileSync(path.join(ORIG, kind, name + '.gml'), 'latin1');
const names = kind => fs.readdirSync(path.join(ORIG, kind)).filter(f => f.endsWith('.gml')).map(f => f.slice(0, -4)).sort();

// --- tokens and grammar ---------------------------------------------------
function tokens(src) {
  const out = [], re = /\s+|\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|(\$[0-9a-fA-F]+|\d+\.?\d*|\.\d+)|("[^"]*"|'[^']*')|([A-Za-z_]\w*)|(&&|\|\||\^\^|:=|==|!=|<>|<=|>=|<<|>>|\+=|-=|\*=|\/=|\|=|&=|\^=|[-+*\/=<>!~&|^(){}\[\];,.:?])/gy;
  let line = 1;
  while (re.lastIndex < src.length) {
    const at = re.lastIndex, m = re.exec(src);
    if (!m) throw new Error('character ' + JSON.stringify(src[at]) + ' in line ' + line);
    if (m[1]) out.push({ t: 'num', v: m[1][0] === '$' ? parseInt(m[1].slice(1), 16) : Number(m[1]), line });
    else if (m[2]) out.push({ t: 'str', v: m[2].slice(1, -1), line });
    else if (m[3]) out.push({ t: 'id', v: { begin: '{', end: '}', not: '!', and: '&&', or: '||', xor: '^^' }[m[3]] || m[3], line });
    else if (m[4]) out.push({ t: 'op', v: m[4], line });
    line += m[0].split('\n').length - 1;
  }
  out.push({ t: 'eof', v: null, line });
  return out;
}
const LEVELS = [['&&', '||', '^^'], ['<', '<=', '=', '==', '!=', '<>', '>', '>='], ['|', '&', '^'], ['<<', '>>'], ['+', '-'], ['*', '/', 'div', 'mod']];
const ASSIGN = ['=', ':=', '+=', '-=', '*=', '/=', '|=', '&=', '^='];

function compile(src, where, env, opt) {
  const T = tokens(src), locals = new Set(); let p = 0, uid = 0;
  const loops = [];
  const is = v => T[p].v === v && T[p].t !== 'str';
  const eat = v => is(v) && (p++, true);
  const need = v => { if (!eat(v)) throw new Error(`${where}:${T[p].line}: ${v} expected, ${T[p].v} found`); };
  const J = JSON.stringify;
  function primary() {
    const k = T[p++];
    let e;
    if (k.t === 'num' || k.t === 'str') return { code: J(k.v) };
    if (k.v === '(') { e = { code: '(' + expr() + ')' }; need(')'); }
    else if (k.t === 'id') {
      if (is('(')) {
        p++; const args = [];
        while (!is(')')) { args.push(expr()); if (!eat(',')) break; }
        need(')'); e = { code: `R.call(${J(k.v)},S,O,[${args.join(',')}])` };
      } else e = { root: k.v, name: k.v };
    } else throw new Error(`${where}:${k.line}: unexpected ${k.v}`);
    for (;;) {
      if (is('[')) {
        p++; const ix = [expr()]; if (eat(',')) ix.push(expr()); need(']');
        e = { ...e, index: ix };
      } else if (is('.')) { p++; const n = T[p++].v; e = { of: value(e), name: n, global: e.root === 'global' }; }
      else return e;
    }
  }
  const key = e => e.index ? `${J(e.name)}+R.ix(${e.index.join(',')})` : J(e.name);
  function owner(e) { // the object that holds a variable without a dot
    if (locals.has(e.name)) return 'L';
    if (env.globals.has(e.name)) return 'R.top';
    return 'S';
  }
  function value(e) {
    if (e.code) return e.code;
    if (e.global) return `R.get(R.glob,${key(e)})`;
    if (e.of) return `R.get(R.first(${e.of},S,O,${J(where)}),${key(e)})`;
    if (!locals.has(e.name) && !e.index && e.name in env.constants) return J(env.constants[e.name]);
    return `R.get(${owner(e)},${key(e)})`;
  }
  function unary() {
    if (eat('!')) return `(R.t(${unary()})?0:1)`;
    if (eat('-')) return `(-${unary()})`;
    if (eat('+')) return unary();
    if (eat('~')) return `(~${unary()})`;
    return value(primary());
  }
  function expr(l = 0) {
    if (l === LEVELS.length) return unary();
    let a = expr(l + 1);
    while (T[p].t !== 'str' && LEVELS[l].includes(T[p].v)) { const o = T[p++].v; a = `R.op[${J(o)}](${a},${expr(l + 1)})`; }
    return a;
  }
  function assignment() {
    const e = primary(), o = T[p].v;
    if (e.code && !ASSIGN.includes(o)) return e.code;
    if (!ASSIGN.includes(o) || e.code) throw new Error(`${where}:${T[p].line}: statement expected`);
    p++;
    const v = expr(), f = o === '=' || o === ':=' ? 'null' : `R.op[${J(o[0])}]`;
    const holders = e.global ? '[R.glob]' : e.of ? `R.all(${e.of},S,O)` : `[${owner(e)}]`;
    return `R.set(${holders},${key(e)},${f},${v})`;
  }
  const block = () => { let s = ''; while (!eat('}')) s += statement(); return s; };
  function loop(kind, f) { const n = 'l' + uid++; loops.push([kind, n]); const s = f(n); loops.pop(); return s; }
  const statement = () => { const s = one(); if (!s.empty) eat(';'); return s.code; };
  function one() { const empty = is(';'); return { empty, code: plain() }; }
  function plain() {
    const k = T[p], tick = `R.line=${J(where + ':' + k.line)};`;
    if (eat(';')) return '';
    if (eat('{')) return '{' + block() + '}';
    if (k.t === 'id') {
      if (eat('if')) {
        const c = expr(); eat('then');
        const a = statement(); let s = `${tick}if(R.t(${c})){${a}}`;
        if (eat('else')) s += `else{${statement()}}`;
        return s;
      }
      if (eat('while')) { const c = expr(); eat('do'); return loop('loop', n => `${n}:while(R.t(${c})){${statement()}}`); }
      if (eat('repeat')) { const c = expr(); return loop('loop', n => `${n}:for(let i=R.round(${c});i>0;i--){${statement()}}`); }
      if (eat('do')) return loop('loop', n => { const s = statement(); need('until'); return `${n}:do{${s}}while(!R.t(${expr()}));`; });
      if (eat('for')) {
        need('('); const a = is(';') ? '' : assignment(); eat(';'); const c = is(';') ? '1' : expr(); eat(';');
        const s = is(')') ? '' : assignment(); eat(';'); need(')');
        return loop('loop', n => `${tick}${a};${n}:for(;R.t(${c});${s}){${statement()}}`);
      }
      if (eat('with')) {
        const c = expr(); eat('do');
        return loop('with', n => `${tick}${n}:for(const I of R.all(${c},S,O)){const P=S;{const O=P,S=I;${statement()}}}`);
      }
      if (eat('switch')) {
        const c = expr(); need('{');
        return loop('loop', n => { let s = `${n}:switch(${c}){`; while (!eat('}')) { if (eat('case')) { s += `case ${expr()}:`; need(':'); } else if (eat('default')) { need(':'); s += 'default:'; } else s += statement(); } return s + '}'; });
      }
      if (eat('break')) {
        let i = loops.length - 1;
        if (opt.withBreak === 'outer') while (i > 0 && loops[i][0] === 'with') i--;
        return `break ${loops[i][1]};`;
      }
      if (eat('continue')) return `continue ${loops[loops.length - 1][1]};`;
      if (eat('exit')) return 'return 0;';
      if (eat('return')) return `return ${expr()};`;
      if (eat('var')) { do locals.add(T[p++].v); while (eat(',')); return ''; }
      if (eat('globalvar')) { do env.globals.add(T[p++].v); while (eat(',')); return ''; }
    }
    return tick + assignment() + ';';
  }
  let body = '';
  while (T[p].t !== 'eof') body += statement();
  return new Function('R', 'S', 'O', 'args', `const L=Object.create(null);args.forEach((v,i)=>{L['argument'+i]=v;});${body}\nreturn 0;`);
}
// arguments are locals
const ARGUMENTS = Array.from({ length: 16 }, (_, i) => 'argument' + i);

// --- the machine ----------------------------------------------------------
const QUIET = ['playSound', 'SS_IsSoundPlaying', 'playMusic', 'stopAllMusic', 'startMusic', 'scrUpdateHighscores', 'scrCreateBlood', 'scrCreateFlame', 'scrShake',
  'draw_sprite', 'draw_sprite_ext', 'make_color_rgb', 'tile_layer_find', 'tile_delete'];
const STUBS = { effects: 'every instance_create gives an instance that does nothing and that nothing hits, except those named in options.live', quiet: QUIET };
const NOONE = -4;
const VK = { vk_left: 37, vk_up: 38, vk_right: 39, vk_down: 40, vk_shift: 16, vk_control: 17, vk_alt: 18, vk_space: 32, vk_enter: 13 };
const BUTTON = { left: 37, up: 38, right: 39, down: 40, jump: 90, attack: 88, run: 16, item: 67, bomb: 65, rope: 83, pay: 80 };

const index = JSON.parse(fs.readFileSync(path.join(ORIG, 'index.json'), 'latin1'));
const objectNames = names('objects'), scriptNames = new Set(names('scripts'));
const objects = Object.create(null), sprites = Object.create(null), byId = [];
objectNames.forEach((n, i) => {
  const m = /^\/\/ sprite (\S+) parent (\S+)/.exec(read('objects', n));
  objects[n] = { id: i + 1, name: n, sprite: m[1], parent: m[2] };
  byId[i + 1] = objects[n];
});
index.sprites.forEach((s, i) => { sprites[s.name] = { ...s, id: 10001 + i }; byId[10001 + i] = sprites[s.name]; });
function events(name) {
  const out = {}, parts = read('objects', name).split(/^\/\/\/\/ EVENT (\S+).*$/m);
  let line = parts[0].split('\n').length;
  for (let i = 1; i < parts.length; i += 2) { out[parts[i]] = '\n'.repeat(line - 1) + parts[i + 1]; line += parts[i + 1].split('\n').length - 1; }
  return out;
}
const ancestors = o => { const s = new Set(); for (let q = o; q; q = objects[q.parent]) s.add(q.id); return s; };
for (const n of objectNames) objects[n].kin = ancestors(objects[n]);

const cache = new Map();
function program(options) {
  const id = options.withBreak;
  if (cache.has(id)) return cache.get(id);
  const constants = Object.assign(Object.create(null), VK, { true: 1, false: 0, self: -1, other: -2, all: -3, noone: NOONE, pi: Math.PI, c_white: 0xffffff, room: 1 });
  for (const n of objectNames) constants[n] = objects[n].id;
  for (const n in sprites) constants[n] = sprites[n].id;
  const env = { constants, globals: new Set(['gamepad', 'joyid', 'debug']) };
  const scripts = {}, code = {};
  const make = (src, where) => compile(src, where, env, options);
  const prog = { script(n) { return scripts[n] || (scripts[n] = make('var ' + ARGUMENTS.join(',') + ';' + read('scripts', n), n + '.gml')); },
    event(o, e) {
      if (!code[o]) { code[o] = {}; const all = events(o); for (const k in all) code[o][k] = all[k]; }
      const c = code[o][e];
      if (typeof c === 'string') code[o][e] = make(c, o + '.gml');
      return code[o][e];
    } };
  cache.set(id, prog);
  return prog;
}

function round(x) { const f = Math.floor(x), d = x - f; return d > 0.5 || (d === 0.5 && f % 2 !== 0) ? f + 1 : f; }

function createGame(options = {}) {
  const opt = { withBreak: 'inner', epsilon: 0, gameFirst: true, downToRun: false, time: 1, room: 'rLevel', ...options };
  const prog = program(opt), E = opt.epsilon, eq = (a, b) => typeof a === 'string' || typeof b === 'string' ? a === b : a === b || Math.abs(a - b) < E;
  const R = { round, line: '', t: v => v >= 0.5, unset: new Set(), glob: Object.create(null), top: Object.create(null), list: [], ids: new Map(), nextId: 100001, held: new Set(), pressed: new Set(), released: new Set() };
  R.op = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => { if (b === 0) throw new Error('division by 0 at ' + R.line); return a / b; },
    div: (a, b) => Math.trunc(a / b), mod: (a, b) => a % b, '|': (a, b) => a | b, '&': (a, b) => a & b, '^': (a, b) => a ^ b, '<<': (a, b) => a << b, '>>': (a, b) => a >> b,
    '&&': (a, b) => R.t(a) && R.t(b) ? 1 : 0, '||': (a, b) => R.t(a) || R.t(b) ? 1 : 0, '^^': (a, b) => R.t(a) !== R.t(b) ? 1 : 0,
    '=': (a, b) => eq(a, b) ? 1 : 0, '==': (a, b) => eq(a, b) ? 1 : 0, '!=': (a, b) => eq(a, b) ? 0 : 1, '<>': (a, b) => eq(a, b) ? 0 : 1,
    '<': (a, b) => a < b && !eq(a, b) ? 1 : 0, '>': (a, b) => a > b && !eq(a, b) ? 1 : 0, '<=': (a, b) => a <= b || eq(a, b) ? 1 : 0, '>=': (a, b) => a >= b || eq(a, b) ? 1 : 0 };
  R.ix = (i, j) => { const n = Math.floor(i); return j === undefined ? (n ? `[${n}]` : '') : `[${n},${Math.floor(j)}]`; };
  R.get = (o, k) => { const v = o[k]; if (v === undefined) { R.unset.add(k); return 0; } return v; };
  R.set = (holders, k, f, v) => { for (const o of holders) o[k] = f ? f(R.get(o, k), v) : v; };
  const live = new Set(opt.live), alive = i => live.has(i.object) && !i.gone; // objects made in play that run too, e.g. oWhip and oWhipPre: their alarms, step event and picture
  const kind = (i, id) => objects[i.object].kin.has(id);
  let lists = new Map(); // object -> its live instances, made anew when one comes or goes
  const every = id => { let a = lists.get(id); if (!a) lists.set(id, a = R.list.filter(i => !i.gone && kind(i, id))); return a; };
  R.all = (v, S, O) => {
    if (v === -1) return [S]; if (v === -2) return [O];
    if (v >= 100001) { const i = R.ids.get(v); return i && !i.gone ? [i] : []; }
    return every(v);
  };
  R.first = (v, S, O, where) => { const a = R.all(v, S, O); if (!a.length) throw new Error(`no instance ${byId[v] ? byId[v].name : v} at ${R.line} (${where})`); return a[0]; };
  function add(object, x, y, inert) {
    const o = objects[object], i = Object.assign(Object.create(null), { id: R.nextId++, object, object_index: o.id, x, y, sprite_index: sprites[o.sprite] ? sprites[o.sprite].id : -1,
      image_index: 0, image_speed: 1, image_xscale: 1, image_yscale: 1, visible: 1, depth: 0 });
    for (let a = 0; a < 12; a++) i['alarm' + R.ix(a)] = -1;
    R.ids.set(i.id, i); if (!inert) { R.list.push(i); lists = new Map(); }
    return i;
  }
  const box = (i, x = i.x, y = i.y) => {
    const s = byId[i.sprite_index]; if (!s || !s.mask) return null;
    const [l, r, b, t] = s.mask[0];
    return i.image_xscale < 0 ? [x + s.ox - 1 - r, y - s.oy + t, x + s.ox - 1 - l, y - s.oy + b] : [x - s.ox + l, y - s.oy + t, x - s.ox + r, y - s.oy + b];
  };
  const meet = (a, b) => a && b && a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
  function find(q, object, skip) {
    if (object >= 100001) { const i = R.ids.get(object); return i && !i.gone && i !== skip && meet(q, box(i)) ? i.id : NOONE; }
    for (const i of every(object)) if (i !== skip && !(i.x > q[2] + 64 || i.x < q[0] - 64 || i.y > q[3] + 64 || i.y < q[1] - 64) && meet(q, box(i))) return i.id;
    return NOONE;
  }
  const area = (x1, y1, x2, y2) => [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)];
  const F = { // functions of GameMaker 8
    abs: (S, O, x) => Math.abs(x), floor: (S, O, x) => Math.floor(x), ceil: (S, O, x) => Math.ceil(x), round: (S, O, x) => round(x), frac: (S, O, x) => x - Math.trunc(x),
    sqrt: (S, O, x) => Math.sqrt(x), sqr: (S, O, x) => x * x, point_distance: (S, O, a, b, c, d) => Math.sqrt((c - a) ** 2 + (d - b) ** 2), random: (S, O, n) => (opt.random || Math.random)() * n,
    string: (S, O, x) => String(x), object_get_parent: (S, O, x) => { const q = objects[byId[x].parent]; return q ? q.id : -1; }, room_get_name: () => opt.room,
    keyboard_check: (S, O, k) => R.held.has(k) ? 1 : 0, keyboard_check_pressed: (S, O, k) => R.pressed.has(k) ? 1 : 0, keyboard_check_released: (S, O, k) => R.released.has(k) ? 1 : 0,
    instance_exists: (S, O, v) => R.all(v, S, O).length ? 1 : 0, instance_number: (S, O, v) => R.all(v, S, O).length,
    instance_nearest: (S, O, x, y, v) => { const a = R.all(v, S, O); if (!a.length) return NOONE; return a.reduce((b, i) => (i.x - x) ** 2 + (i.y - y) ** 2 < (b.x - x) ** 2 + (b.y - y) ** 2 ? i : b).id; },
    instance_create: (S, O, x, y, v) => { const n = byId[v].name, i = add(n, x, y, !live.has(n)); if (live.has(n)) fire(i, '0_0', true); return i.id; }, instance_destroy: S => { S.gone = true; lists = new Map(); return 0; },
    instance_place: (S, O, x, y, v) => find(box(S, x, y), v, S), place_meeting: (S, O, x, y, v) => find(box(S, x, y), v, S) === NOONE ? 0 : 1,
    collision_point: (S, O, x, y, v, prec, notme) => find([x, y, x, y], v, R.t(notme) ? S : null),
    collision_line: (S, O, a, b, c, d, v, prec, notme) => { if (a !== c && b !== d) throw new Error('slanted line'); return find(area(a, b, c, d), v, R.t(notme) ? S : null); },
    collision_rectangle: (S, O, a, b, c, d, v, prec, notme) => find(area(a, b, c, d), v, R.t(notme) ? S : null),
    distance_to_object: (S, O, v) => { const q = box(S); return R.all(v, S, O).reduce((m, i) => { const b = box(i); return !b || !q ? m : Math.min(m, Math.sqrt(Math.max(0, b[0] - q[2], q[0] - b[2]) ** 2 + Math.max(0, b[1] - q[3], q[1] - b[3]) ** 2)); }, 1000000); },
    move_snap: (S, O, h, v) => { S.x = round(S.x / h) * h; S.y = round(S.y / v) * v; return 0; },
  };
  R.call = (n, S, O, args) => {
    if (QUIET.includes(n)) return 0;
    if (scriptNames.has(n)) return prog.script(n)(R, S, O, args);
    if (!F[n]) throw new Error('GameMaker function ' + n + ' is missing, at ' + R.line);
    return F[n](S, O, ...args);
  };
  // `kin`: with the parent's event, if the object has none of its own or calls it (action 604, action_inherited)
  const fire = (i, e, kin, object = i.object) => {
    const c = prog.event(object, e), up = kin && objects[object].parent;
    if (kin && objects[up] && (!c || /ACTION 604 /.test(events(object)[e]))) fire(i, e, true, up);
    if (c) c(R, i, i, []);
  };
  // the settings of scrInit.gml:29-61, and a room without items, creatures and special things
  Object.assign(R.glob, { downToRun: opt.downToRun ? 1 : 0, gamepadOn: 0, plife: 4, bombs: 4, rope: 4, currLevel: 1, ...opt.globals });
  for (const [n, b] of Object.entries({ Left: 'left', Up: 'up', Right: 'right', Down: 'down', Jump: 'jump', Attack: 'attack', Run: 'run', Item: 'item', Bomb: 'bomb', Rope: 'rope', Pay: 'pay' })) R.glob[`key${n}Val`] = BUTTON[b];
  R.glob.keyStartVal = 13;
  const pad = add('oGamepad', 0, 0); fire(pad, '0_0'); R.top.gamepad = pad.id;
  const game = add('oGame', 0, 0); game.time = opt.time;
  const place = (object, x, y, sprite) => { const i = add(object, x, y); if (sprite) i.sprite_index = sprites[sprite].id; if (object === 'oWeb') fire(i, '0_0'); if (kind(i, objects.oMovingSolid.id)) Object.assign(i, { sprite_width: byId[i.sprite_index].w, sprite_height: byId[i.sprite_index].h, sprite_xoffset: byId[i.sprite_index].ox, sprite_yoffset: byId[i.sprite_index].oy }); if (kind(i, objects.oMoveableSolid.id)) Object.assign(i, { xVel: 0, yVel: 0, myGrav: 0.6 }); return i; };
  let hero = null;
  function view(x, y) { for (const [k, v] of Object.entries({ view_xview: x, view_yview: y, view_wview: opt.viewWidth || 320, view_hview: opt.viewHeight || 240, room_width: opt.width || 672, room_height: opt.height || 544, room_speed: 30 })) for (const i of R.list) i[k] = v; }
  function start(x, y) {
    hero = add('oPlayer1', x, y); hero.image_speed = 1;
    prog.script('characterCreateEvent')(R, hero, hero, []); // its create event: action 601 with the script of this purpose, then the code
    fire(hero, '0_0'); view(0, 0);
    return hero;
  }
  // `buttons` are names of BUTTON. A tap within the step is in `tapped`: pressed and released, but not held any more.
  function step(buttons, tapped = []) {
    const now = new Set(buttons.map(b => BUTTON[b])), was = R.held, tap = tapped.map(b => BUTTON[b]);
    R.pressed = new Set([...[...now].filter(k => !was.has(k)), ...tap]); R.released = new Set([...[...was].filter(k => !now.has(k)), ...tap]); R.held = now;
    for (let a = 0; a < 12; a++) { const k = 'alarm' + R.ix(a); if (hero[k] > 0 && --hero[k] === 0) { hero[k] = -1; fire(hero, '2_' + a); } }
    for (const i of R.list.filter(alive)) for (let a = 0; a < 12; a++) { const k = 'alarm' + R.ix(a); if (i[k] > 0 && --i[k] === 0) { i[k] = -1; fire(i, '2_' + a, true); } }
    const g = () => prog.script('gameStepEvent')(R, game, game, []);
    if (opt.gameFirst) g();
    fire(hero, '3_0');
    for (const i of R.list) if (i.object === 'oWeb' && !i.gone) fire(i, '3_0');
    hero.wears = box(hero); // as thin ice sees him
    for (const i of R.list.filter(alive)) fire(i, '3_0', true); // their numbers are higher than the hero's, so those he made in this step run too
    if (!opt.gameFirst) g();
    fire(hero, '3_2');
    hero.made = R.list.filter(alive).map(i => ({ object: i.object, sprite: byId[i.sprite_index].name, image: Math.floor(i.image_index), x: i.x, y: i.y, box: box(i) })); // as the collision events see them
    hero.touches = box(hero); // the same for him
    prog.script('characterDrawEvent')(R, hero, hero, []);
    hero.shown = [byId[hero.sprite_index].name, Math.floor(hero.image_index)];
    hero.image_index += hero.image_speed;
    const n = byId[hero.sprite_index].n;
    if (hero.image_index >= n) { hero.image_index -= n; fire(hero, '7_7'); }
    for (const i of R.list.filter(alive)) { i.image_index += i.image_speed; const k = byId[i.sprite_index].n; if (i.image_index >= k) { i.image_index -= k; fire(i, '7_7', true); } }
    if (R.list.some(i => i.gone)) R.list = R.list.filter(i => !i.gone);
    return hero;
  }
  // Runs one event of an object that is not `live`, as a collision with `other`: its own or the nearest parent's.
  const event = (i, e, other) => { let n = i.object, c; while (objects[n] && !(c = prog.event(n, e))) n = objects[n].parent; if (!c) throw Error(i.object + ' has no event ' + e); c(R, i, other, []); };
  return { R, place, start, step, view, game, event, box: i => box(i), sprite: i => byId[i.sprite_index].name, get hero() { return hero; }, unset: R.unset };
}
module.exports = { createGame, compile, tokens, round, STUBS, BUTTON, sprites, objects };
