// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// reference/front.js beside the original's own text: oTitle, oFlare, oPDummy4 and oPDummy5 in area-oracle.js, oPlayer1 in gml-oracle.js.
//   node reference/front-test.js [opening | doors | hero | between]
'use strict';
const { createArea, objects } = require('./area-oracle'), { createGame } = require('./gml-oracle');
const { TITLE, DOORS, unlocked, titleMap, createTitle, PAD, BETWEEN, LOOT, KILLS, createTransition } = require('./front');
const HERO = objects.oPlayer1.id;
const only = process.argv[2]; let checks = 0, bad = 0;
const check = (name, a, b) => { checks++; if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; if (bad < 12) console.log(`FAIL ${name}: original ${JSON.stringify(a)}, ours ${JSON.stringify(b)}`); } };
const near = v => Math.round(v * 1000) / 1000;

function theirs(tunnel1, tunnel2, start, still) { // the original's room, right half as in rTitle.room
  const live = ['oTitle', 'oFlare', 'oPDummy4', 'oPDummy5'];
  const area = createArea({ room: 'rTitle', live, width: 640, height: 240, fixed: !still, globals: { titleStart: start, tunnel1, tunnel2, firstTime: 0 } }), log = { sounds: [], music: [], rooms: [], keys: 0 };
  const call = area.R.call;
  area.R.call = (n, S, O, args) => {
    if (n === 'playSound' || n === 'playMusic') { const g = area.R.glob, k = Object.keys(g).find(k => g[k] === args[0]); log[k === 'musTitle' ? 'music' : 'sounds'].push(k); return 0; }
    if (n === 'instance_create' && args[2] === HERO) return area.put('oPlayer1', args[0], args[1], { frozen: true }, false).id;
    if (n === 'highscore_value') return [0, 9000000, 8000000, 7000000, 6000000][args[0]];
    if (n === 'checkAttackPressed') return log.keys; if (n === 'checkStartPressed') return 0;
    if (n === 'room_goto' || n === 'room_restart') { log.rooms.push(n); return 0; }
    return call(n, S, O, args);
  };
  ['musTitle', 'sndIgnite', 'sndClimb1', 'sndClimb2'].forEach((n, i) => { area.R.glob[n] = 9001 + i; });
  for (let c = 20; c < 40; c++) area.cell('oBrick', c * 16, 192);
  area.remove(area.hero); area.refresh(); area.R.list = area.R.list.filter(i => !i.gone); area.refresh();
  area.R.glob.view = 0;
  area.view.view_xview = 320;
  area.R.top.gamepad = area.put('oGamepad', 0, 0, { frozen: true }, false).id;
  const screen = area.put('oScreen', 0, 0, { frozen: true, canPause: 1 }, false);
  const title = area.put('oTitle', 0, 0);
  const step = area.step; area.step = () => { area.game.time++; step(); }; // oGame's clock, for moveTo
  return { area, title, log, screen, all: n => area.every(n).filter(i => !i.gone) };
}

function opening() {
  const o = theirs(100001, 200001, 0), t = createTitle({ roll: () => 0 });
  const seen = {};
  for (let n = 1; n <= 420; n++) {
    o.log.sounds.length = o.log.music.length = 0;
    o.area.step(); t.step(0);
    const f = o.all('oFlare')[0], d = o.all('oPDummy4')[0], h = o.all('oPlayer1')[0];
    if (f) o.title.darkness = o.title.needDark ? Math.max(0, 160 - f.y) / 160 : o.title.darkness; // its draw event, 177-184
    if (f && !o.title.darkness) o.title.needDark = 0;
    check(`step ${n} state`, o.title.state, t.state);
    check(`step ${n} dark`, near(o.title.darkness), near(t.darkness));
    check(`step ${n} flare`, f ? [f.x - TITLE.shift, f.y, near(f.yVel)] : null, t.flare ? [t.flare.x, t.flare.y, near(t.flare.vy / 256)] : null);
    check(`step ${n} dummy`, d ? [d.x - TITLE.shift, near(d.y), o.area.picture(d)] : null, t.dummy ? [t.dummy.x, near(t.dummy.y), t.dummy.sprite] : null);
    check(`step ${n} sounds`, o.log.sounds, t.sounds.map(s => 'snd' + s[0].toUpperCase() + s.slice(1)));
    if (f && !seen.flare) seen.flare = n; if (d && !seen.dummy) seen.dummy = n; if (h && !seen.hero) seen.hero = n;
    if (h) { check(`step ${n} he is there`, [h.x - TITLE.shift, h.y, h.facing], t.hero && [t.hero.x, t.hero.y, 18]); break; }
    if (t.hero) { check(`step ${n} he is there`, null, [t.hero.x, t.hero.y]); break; }
  }
  console.log('opening: flare, man on the rope, hero from step', seen);
  // the skip
  for (const at of [1, 60, 200, 225, 269]) {
    const a = theirs(100001, 200001, 0), b = createTitle(); for (let i = 1; i < at; i++) { a.area.step(); b.step(0); }
    a.log.keys = 1; a.area.step(); b.step(PAD.B);
    check(`skip at ${at}`, [a.log.rooms.length > 0, a.area.R.glob.titleStart], [b.start === 2, b.start]);
  }
  // out by the rope
  const a = theirs(100001, 200001, 2), b = createTitle({ start: 2 });
  a.all('oPlayer1').forEach(a.area.remove); a.area.put('oPDummy5', 600, 31); b.hero = null; b.leaving = { x: 216, y: 31 }; b.needDark = false; a.title.needDark = 0;
  let end = [0, 0];
  for (let n = 1; n < 120 && !(end[0] && end[1]); n++) { a.area.step(); b.step(0); if (a.log.rooms.length && !end[0]) end[0] = n; if (b.event && !end[1]) end[1] = n; }
  check('out by the rope', end[0], end[1]); console.log('from y 31 on the rope to the credits:', end);
}

function doors() { // which doors there are, for all kinds of tunnels
  const names = { shortcut5: 'oXShortcut5', shortcut9: 'oXShortcut9', shortcut13: 'oXShortcut13' };
  for (const t1 of [0, 1, 50000, 100000, 100001, 300001]) for (const t2 of [0, 1, 200000, 200001, 300001]) {
    const o = theirs(t1, t2, 2), way = o.all('oLadderOrange').length > 0, u = unlocked(t1, t2);
    check(`doors ${t1} ${t2}`, [way, way && o.all(names.shortcut9).length > 0, way && o.all(names.shortcut13).length > 0], [u.shortcut5, u.shortcut9, u.shortcut13]);
  }
}

function heroes() { // his own text in our room
  const KEYS = [[PAD.A, 'jump'], [PAD.B, 'attack'], [PAD.UP, 'up'], [PAD.DOWN, 'down'], [PAD.LEFT, 'left'], [PAD.RIGHT, 'right']];
  const OBJECT = { start: 'oXStart', scores: 'oXScores', shortcut5: 'oXShortcut5', shortcut9: 'oXShortcut9', shortcut13: 'oXShortcut13' };
  const ends = {}; let steps = 0;
  // In the original the picture of the door begins with the number that his last picture had; ours always with the first.
  const wait = {}, caught = {}; let slow = 0;
  function late(name, steps, closed, rest) {
    const more = rest(); wait[more] = (wait[more] || 0) + 1;
    check(`${name}: the door closes behind him`, true, closed && more <= 15 && steps + more === 31);
  }
  function run(name, script, options = {}) {
    const o = createGame({ room: 'rTitle', live: ['oWhip', 'oWhipPre'], width: 256, height: 240, withBreak: 'outer', downToRun: true, time: options.time || 1, globals: { tunnel1: 0, tunnel2: 0, isDamsel: 0, isTunnelMan: 0 } }), rooms = [], map = titleMap();
    const call = o.R.call; let music = 0;
    o.R.call = (n, S, O, args) => { if (n === 'room_goto') { rooms.push(args[0]); return 0; } if (n === 'stopAllMusic') { music++; return 0; } return call(n, S, O, args); };
    for (let r = 0; r < 15; r++) for (let c = 0; c < 16; c++) if (map.flags(c, r)) o.place('oBrick', c * 16, r * 16);
    for (let y = 0; y <= 160; y += 8) o.place('oRope', 208, y);
    for (const d of DOORS) o.place(OBJECT[d], TITLE.doors[d].x, TITLE.doors[d].y);
    const t = createTitle({ tunnel1: 0, tunnel2: 0, start: 2, doubles: true, time: options.time || 1 });
    o.start(options.x ?? 216, options.y ?? 184); o.hero.facing = 18; t.hero.x = options.x ?? 216; t.hero.y = options.y ?? 184; t.hero.time = o.game.time;
    let n = 0, closed = 0, gone = 0, was = 0;
    walk: for (const [count, pad] of script) for (let i = 0; i < count; i++) {
      n++; steps++;
      const a = o.hero; if (a.gone) { gone = n; break walk; }
      o.step(KEYS.filter(k => pad & k[0]).map(k => k[1])); t.step(pad);
      const h = t.hero, exit = o.sprite(a) === 'sPExit', left = a.gone;
      if (left) { check(`${name} step ${n}: on the way out`, true, !!t.leaving && !h); gone = n; break walk; }
      if (!h) { check(`${name} step ${n}: still there`, [a.x, a.y], null); return; }
      // He catches the rope's end from below: the original takes the highest piece that his box meets, gml-hero.js and hero.fth the one 8 above
      // his middle, up to 8 pixels lower. Which one GameMaker 8 finds first is not known; counted here, and ours goes on from the original's place.
      if (a.state === 14 && h.state === 14 && was !== 14 && h.y !== a.y && Math.abs(h.y - a.y) <= 8) { caught[h.y - a.y] = (caught[h.y - a.y] || 0) + 1; h.y = a.y; }
      // A speed of exactly 0.4: known and kept, player/test/hero-oracle.js.
      if (Math.abs(Math.abs(a.xVel) - 0.4) < 1e-9 && Math.abs(h.x - a.x) === 1 && h.y === a.y) { slow++; h.x = a.x; }
      was = a.state;
      check(`${name} step ${n}`, [a.x, a.y, exit ? 0 : near(a.xVel), exit ? 0 : near(a.yVel), a.state, a.facing === 18 ? -1 : 1, !!a.whipping, exit], [h.x, h.y, t.exit ? 0 : near(h.vx), t.exit ? 0 : near(h.vy), h.state, h.facing, h.whipping, !!t.exit]);
      if (exit && !closed) closed = n;
      if (rooms.length || t.event) { late(name, n - closed, rooms.length > 0, () => { let k = 0; while (!t.event && k < 20) { t.step(0); k++; } return k; }); break walk; }
    }
    ends[name] = { door: t.exit && t.exit.name, at: closed, steps: closed ? n - closed : 0, rope: gone, silent: music, x: Math.round(o.hero.x), y: Math.round(o.hero.y) };
    return t;
  }
  const L = PAD.LEFT, R = PAD.RIGHT, U = PAD.UP, A = PAD.A, B = PAD.B, DN = PAD.DOWN;
  for (const time of [1, 14, 27]) {
    run('to START ' + time, [[5, 0], [50, L], [9, 0], [70, U]], { time });
    run('to SCORES ' + time, [[5, 0], [24, L], [9, 0], [70, U]], { time });
    run('up the rope and out ' + time, [[5, 0], [3, U | A], [220, U]], { time });
    run('up the rope, over to the house ' + time, [[5, 0], [3, U | A], [60, U], [1, L], [3, L | A], [14, L], [9, 0], [70, U]], { time });
    run('house, further ' + time, [[5, 0], [3, U | A], [60, U], [1, L], [3, L | A], [55, L], [12, 0], [70, U]], { time });
    run('whip and up at once ' + time, [[5, 0], [50, L], [9, 0], [2, B], [60, U]], { time });
    run('run and jump ' + time, [[5, 0], [30, L | B], [6, L | B | A], [20, L], [10, R], [9, R | A], [20, 0], [9, DN], [30, DN | R]], { time });
  }
  for (const [n, x, y] of [['5', 40, 136], ['9', 104, 136], ['13', 168, 136], ['left middle', 65, 184], ['left edge', 64, 184], ['right middle', 78, 184], ['right edge', 79, 184], ['outside', 82, 184]]) run('door ' + n, [[4, 0], [50, U]], { x, y });
  let seed = 7; const rnd = n => (seed = (seed * 1103515245 + 12345) >>> 0, (seed >>> 8) % n);
  for (let k = 0; k < 60; k++) run('random ' + k, Array.from({ length: 40 }, () => [1 + rnd(14), rnd(4) ? rnd(256) & (L | R | U | DN | A | B) : [L, R, U][rnd(3)]]), { time: 1 + rnd(60), x: 30 + rnd(180), y: rnd(2) ? 184 : 136 });
  for (const [n, e] of Object.entries(ends)) if (!n.startsWith('random')) console.log(n.padEnd(36), JSON.stringify(e));
  const tally = {}; for (const [n, e] of Object.entries(ends)) if (n.startsWith('random')) { const k = e.door || (e.rope ? 'rope' : 'stays'); tally[k] = (tally[k] || 0) + 1; }
  console.log('doors by how many steps ours closes later', wait);
  console.log('caught the rope lower than the original, pixels: times', caught, 'speed 0.4:', slow);
  console.log('60 random walks end at', tally, `${steps} steps compared`);
}

function between() { // oTransition, oPDummy, oDamselKiss and oTunnelMan as they stand, with random counts and buttons
  let seed = 5; const rnd = n => (seed = (seed * 1103515245 + 12345) >>> 0, (seed >>> 8) % n);
  const ROOMS = ['rTransition1', 'rTransition1x', 'rTransition2x', 'rTransition3x'], met = {}, count = n => { met[n] = (met[n] || 0) + 1; };
  const FRESH = [[100001, 200001], [100000, 200001], [100000, 200000], [100, 200000], [0, 200001], [0, 200000], [0, 900], [300001, 0], [300000, 0], [2500, 0], [0, 0]];
  let steps = 0;
  for (let k = 0; k < 240; k++) {
    const area = k % 4, [tunnel1, tunnel2] = FRESH[area ? rnd(FRESH.length) : 0], g = { level: 1 + rnd(15), area, tunnel1, tunnel2, money: [0, 50, 3333, 99950, 150000, 400000][rnd(6)], xmoney: rnd(4) ? rnd(6000) : 0, xtime: rnd(200000), time: 200000 + rnd(900000) };
    for (const n of [...LOOT, ...KILLS]) g[n] = rnd(5) || k % 9 === 8 ? 0 : 1 + rnd(k % 7 ? 3 : 25);
    if (k % 3) g.xdamsels = 0;
    const area_ = createArea({ room: ROOMS[area], live: ['oTransition', 'oPDummy', 'oDamselKiss', 'oTunnelMan', 'oHeart', 'oSprite'], width: 320, height: 240, fixed: true, globals: { isDamsel: 0, isTunnelMan: 0, hasCape: 0, hasJetpack: 0, kaliPunish: 0, customLevel: 0, firstTime: 0, probLake: 1e9, genBlackMarket: 0,
      tunnel1Max: 100000, tunnel2Max: 200000, tunnel3Max: 300000, ...g, currLevel: g.level + 1, pickupItem: '' } });
    const { R } = area_, call = R.call, log = { sounds: [], texts: [], gone: false }; let pad = 0, old = 0;
    R.call = (n, S, O, args) => {
      if (n === 'playSound') { const k2 = Object.keys(R.glob).find(q => R.glob[q] === args[0]); log.sounds.push(k2); return 0; }
      if (n === 'draw_text') { log.texts.push(args); return 0; }
      if (n === 'string_length') return args[0].length; if (n === 'string') return String(args[0]); if (n === 'ceil') return Math.ceil(args[0]);
      if (n.startsWith('draw_')) return 0;
      if (n === 'room_goto') { log.gone = true; return 0; }
      const down = pad & ~old, press = { checkAttackPressed: PAD.B, checkStartPressed: PAD.START, checkUpPressed: PAD.UP, checkDownPressed: PAD.DOWN }[n], held = { checkUp: PAD.UP, checkDown: PAD.DOWN }[n];
      if (press) return down & press ? 1 : 0; if (held) return pad & held ? 1 : 0;
      return call(n, S, O, args);
    };
    R.glob.sndKiss = 9001; R.glob.sndSteps = 9002;
    area_.remove(area_.hero); area_.refresh(); R.list = R.list.filter(i => !i.gone); area_.refresh();
    R.top.gamepad = area_.put('oGamepad', 0, 0, { frozen: true }, false).id;
    const dummy = area_.put('oPDummy', 40, 184), room = area_.put('oTransition', 0, 0), t = createTransition(g), life = R.glob.plife;
    const all = n => area_.every(n).filter(i => !i.gone), shown = () => all('oSprite').filter(i => i.sprite_index >= 0 && i.x >= 0).length;
    let hold = 0;
    for (let n = 1; n <= 1500; n++) {
      steps++; old = pad; if (--hold < 0) { pad = n < 200 && k % 5 ? 0 : [0, 0, PAD.B, PAD.UP, PAD.UP, PAD.DOWN, PAD.START, PAD.UP | PAD.B][rnd(8)]; hold = pad & (PAD.UP | PAD.DOWN) ? rnd(160) : rnd(20); }
      log.sounds.length = log.texts.length = 0; area_.step(); t.step(pad); area_.fire(room, '8_0');
      const what = `between ${k} step ${n}`, w = all('oPDummy')[0], d = all('oDamselKiss')[0], h = all('oHeart')[0], m = all('oTunnelMan')[0], bad0 = bad;
      check(what + ' he', w ? [w.x - 32, w.y, area_.picture(w), w.image_index] : null, t.walker && [t.walker.x, 184, { run: 'sRunLeft', stand: 'sStandLeft', exit: 'sPExit' }[t.walker.sprite], t.walker.image]);
      check(what + ' damsel', d ? [area_.picture(d), d.image_index, !!d.kissed] : null, t.damsel && [t.damsel.kissing ? 'sDamselKissL' : 'sDamselLeft', t.damsel.image, t.damsel.kissed]);
      check(what + ' heart', h ? [h.x - 32, h.y] : null, t.heart && [t.heart.x, t.heart.y]);
      check(what + ' tunnel man', m ? [m.talk, m.donate] : null, t.man && [t.man.talk, t.man.donate]);
      check(what + ' numbers', [room.drawLoot, room.moneyCount, !!room.hurryup, R.glob.money, R.glob.tunnel1, R.glob.tunnel2], [t.phase, t.counted, t.hurry, t.money, t.tunnel1, t.tunnel2]);
      check(what + ' pictures', shown(), t.loot.length + t.kills.length);
      check(what + ' texts', log.texts, t.texts());
      check(what + ' sounds', log.sounds, t.sounds.map(s => 'snd' + s[0].toUpperCase() + s.slice(1)));
      check(what + ' over', log.gone, t.event === 'next');
      if (m && m.talk > 2) count('talk ' + m.talk); if (d && d.kissed) count('kissed'); if (bad > bad0) break;
      if (log.gone || t.event) { count('left'); all('oDamselKiss').forEach(i => area_.fire(i, '7_5')); check(what + ' life', R.glob.plife - life, t.life); break; }
    }
    const places = l => l.map(i => [i.x, i.y]), theirs_ = all('oSprite').filter(i => i.sprite_index >= 0);
    check(`between ${k} places`, places(theirs_), places([...t.loot, ...t.kills]));
  }
  console.log(`between: 240 rooms, ${steps} steps; steps with`, met);
}
const parts = { opening, doors, hero: heroes, between };
for (const p in parts) if (!only || only === p) parts[p]();
console.log(`${checks} comparisons, ${bad} differences`); process.exitCode = bad ? 1 : 0;
