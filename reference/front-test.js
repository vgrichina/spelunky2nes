// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// reference/front.js beside the original's own text: oTitle, oFlare, oPDummy4 and oPDummy5 in area-oracle.js, oPlayer1 in gml-oracle.js.
//   node reference/front-test.js [opening | doors | hero | bests | scores | climb | between]
'use strict';
const { createArea, objects } = require('./area-oracle'), { createGame } = require('./gml-oracle');
const { TITLE, DOORS, unlocked, titleMap, createTitle, PAD, BETWEEN, LOOT, KILLS, createTransition, SCORES, FRESH, updateBests, scoresMap, createScores } = require('./front');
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
  const wait = {}; let slow = 0;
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
  console.log('speed 0.4:', slow);
}

// The original's table of ten numbers: each lies above a million of its own, so that its place is always the same
const PLACES = ['money', 'time', 'kills', 'saves', 'plays', 'wins', 'deaths', 'tunnel1', 'tunnel2'], ABOVE = [9e6, 8e6, 7e6, 6e6, 5e6, 4e6, 3e6, 2e6, 1e6];
function table(R, values) { // highscore_add and the others for an oracle; values by name
  let list = [];
  const fill = v => { list = PLACES.map((n, i) => v[n] + ABOVE[i]); list.push(0); };
  fill(values); const call = R.call;
  R.call = (n, S, O, args) => {
    if (n === 'highscore_value') return list[args[0] - 1] || 0;
    if (n === 'highscore_clear') { list = []; return 0; }
    if (n === 'highscore_add') { list.push(args[1]); list.sort((a, b) => b - a); list.length = Math.min(10, list.length); return 0; }
    return call(n, S, O, args);
  };
  return () => Object.fromEntries(PLACES.map((n, i) => [n, list[i] - ABOVE[i]]));
}
function dice(seed) { return n => (seed = (seed * 1103515245 + 12345) >>> 0, (seed >>> 8) % n); }
const TUNNELS = { tunnel1: 100000, tunnel2: 150001 };

function bests() { // scrUpdateHighscores and scrResetHighscores as they stand, over many games
  const rnd = dice(3), met = {};
  for (let run = 0; run < 40; run++) {
    const area = createArea({ room: 'rLevel', live: [], globals: { keepScore: 1, mini1: 0, mini2: 0, mini3: 0, tunnel1Max: 100000, tunnel2Max: 200000 } }), { R } = area, b = { ...FRESH }, read = table(R, { ...b, tunnel1: 100001, tunnel2: 200001 });
    for (let k = 0; k < 50; k++) {
      const g = { money: rnd(4) ? rnd(300000) : b.money, time: rnd(3) ? 400000 + rnd(900000) : b.time * 1000 + rnd(1000), kills: rnd(150), damsels: rnd(12), usedShortcut: !rnd(4) }, win = !rnd(3);
      Object.assign(R.glob, g, { usedShortcut: +g.usedShortcut, ...TUNNELS, newMoney: 0, newTime: 0, newKills: 0, newSaves: 0 });
      const again = !rnd(12); if (!again) area.script('scrUpdateHighscores', area.hero, [win ? 1 : 0]); else R.call('scrResetHighscores', area.hero, area.hero, []);
      const t = read();
      if (again) { Object.assign(b, FRESH); check('numbers after the clearing', PLACES.slice(0, 7).map(q => t[q]), PLACES.slice(0, 7).map(() => 0)); check('tunnels after the clearing', [R.glob.tunnel1, R.glob.tunnel2], [100001, 200001]); met.cleared = (met.cleared || 0) + 1; continue; }
      const n = updateBests(b, g, win);
      check(`game ${run} ${k}`, [...PLACES.slice(0, 7).map(q => t[q]), !!R.glob.newMoney, !!R.glob.newTime, !!R.glob.newKills, !!R.glob.newSaves, t.tunnel1, t.tunnel2], [...PLACES.slice(0, 7).map(q => b[q]), !!n.money, !!n.time, !!n.kills, !!n.saves, TUNNELS.tunnel1, TUNNELS.tunnel2]);
      for (const q in n) met[q] = (met[q] || 0) + 1;
    }
  }
  console.log('bests: 2000 games; new', met);
}

function scores() { // oHighscores and oButtonHighscore as they stand; the block is moved by hand, from the original's place to its button
  const rnd = dice(9), EDGE = { money: [0, 49999, 50000, 99999, 100000, 199999, 200000, 987654], time: [0, 59, 600, 601, 720, 721, 959, 960, 1500], kills: [0, 79, 80, 99, 100, 119, 120, 300], saves: [0, 3, 4, 5, 6, 7, 8, 14] }; let steps = 0;
  for (let k = 0; k < 160; k++) {
    const b = { ...FRESH, plays: rnd(500), deaths: rnd(500), wins: rnd(2) * rnd(30) }; for (const n in EDGE) b[n] = EDGE[n][k < 9 ? k % EDGE[n].length : rnd(EDGE[n].length)];
    const news = { money: !rnd(2), time: !rnd(2), kills: !rnd(2), saves: !rnd(2) }, flag = n => +news[n];
    const area = createArea({ room: 'rHighscores', live: ['oHighscores', 'oButtonHighscore', 'oTrophy', 'oNew', 'oXSun', 'oXMoon', 'oXStars', 'oXChange'], width: 320, height: 256, fixed: true, quietRoll: () => 0,
      globals: { scoresStart: 0, newMoney: flag('money'), newTime: flag('time'), newKills: flag('kills'), newSaves: flag('saves'), shake: 0, tunnel1Max: 100000, tunnel2Max: 200000, ...TUNNELS } }), { R } = area;
    const read = table(R, { ...b, ...TUNNELS }), log = { sounds: [], texts: [] }, call = R.call; let colour = 0;
    R.glob.sndClick = 9001; R.glob.sndThump = 9002;
    R.call = (n, S, O, args) => {
      if (n === 'playSound') { log.sounds.push(args[0] === 9001 ? 'click' : 'thump'); return 0; }
      if (n === 'draw_set_color') { colour = args[0]; return 0; }
      if (n === 'draw_text') { if (args[2] !== '') log.texts.push([...args, colour]); return 0; }
      if (n === 'string_length') return args[0].length; if (n === 'string') return String(args[0]);
      return call(n, S, O, args);
    };
    area.put('oScreen', 0, 0, { frozen: true }, false);
    const h = area.put('oPlayer1', 40, 184, { frozen: true }, false), block = area.put('oPushBlock', 96, 192, { frozen: true }, false), button = area.put('oButtonHighscore', 224, 192), room = area.put('oHighscores', 48, 16);
    area.remove(area.hero); area.refresh(); R.list = R.list.filter(i => !i.gone); area.refresh();
    const t = createScores({ bests: { ...b }, news, roll: () => 0 }), all = n => area.every(n).filter(i => !i.gone);
    for (let n = 0; n < 230; n++) {
      steps++; log.sounds.length = log.texts.length = 0;
      // he stands somewhere, or pushes: ours moves the block a pixel, which is less to go than in the original
      const y = n < 60 ? [184, 155, 156, 159, 128, 127, 100, 96, 95, 64, 63, 40][n / 5 | 0] : 184, x = n < 60 ? 80 : 80 + Math.min(96, n - 59);
      h.y = t.hero.y = y; h.x = 40; t.hero.x = 24; t.hero.vx = t.hero.vy = 0; block.x = x === 80 ? 96 : x + 48; t.block.x = x;
      area.step(); const back = { ...t.hero }; t.step(0); Object.assign(t.hero, back); t.hero.y = y;
      R.first(objects.oHighscores.id, room, room, '').alarm0 = -1; area.fire(room, '8_0');
      const what = `scores ${k} step ${n}`, was = bad;
      const cups = t.prizes.map((p, i) => p ? [SCORES.prizes[i][1] + 16, SCORES.prizes[i][2], [, 'sBronzeTrophy', 'sSilverTrophy', 'sGoldTrophy'][p]].join() : '').filter(Boolean).sort();
      check(what + ' trophies', all('oTrophy').map(i => [i.x, i.y, area.picture(i)].join()).sort(), cups);
      check(what + ' their doors', [all('oXSun').length, all('oXMoon').length, all('oXStars').length, all('oXChange').length], t.prizes.map(p => +(p === 3)));
      check(what + ' button', [!!button.pushed, area.picture(button)], [t.pushed, t.pushed ? 'sButtonPushed' : 'sButton']);
      check(what + ' new', all('oNew').map(i => i.y).sort((a, b) => a - b), ['money', 'kills', 'saves', 'time'].map((q, i) => news[q] ? 48 + 16 * i : 0).filter(Boolean));
      const got = read(); check(what + ' numbers', [...PLACES.slice(0, 7).map(q => got[q])], PLACES.slice(0, 7).map(q => t.bests[q]));
      check(what + ' tunnels', [R.glob.tunnel1, R.glob.tunnel2], t.cleared ? [100001, 200001] : [TUNNELS.tunnel1, TUNNELS.tunnel2]);
      check(what + ' shake', [R.glob.shake, !!room.shakeToggle, room.view_yview > 0], [t.shake, t.odd, t.scroll > 0]);
      check(what + ' sounds', log.sounds, t.sounds);
      // The original has more to say where a bonus room is open. (For the moon it compares seconds with 600000, so any time will do there.)
      const n1 = t.section(), open = n1 && !t.pushed && (n1 === 2 ? b.time > 0 : t.prizes[n1 - 1] === 3), theirs = log.texts.map(([x, y, s]) => [x, y, s]);
      let ours = t.texts().map(([x, y, s]) => [x, y, s]);
      if (open) { check(what + ' where it is open', theirs.slice(0, 5), ours.slice(0, 5)); check(what + ' its door', false, theirs[5][2] === 'LOCKED.'); } else check(what + ' texts', theirs, ours);
      const colours = [...new Set(log.texts.map(a => a[3]))]; check(what + ' colours', colours.length, 2); check(what + ' yellow', log.texts.slice(0, 6).map(a => a[3] === log.texts[0][3]), t.texts().slice(0, 6).map(a => a[3]));
      if (bad > was) break;
    }
  }
  console.log(`scores: 160 rooms, ${steps} steps`);
}

function climb() { // his own text in our room: ledges, block, door
  const KEYS = [[PAD.A, 'jump'], [PAD.B, 'attack'], [PAD.UP, 'up'], [PAD.DOWN, 'down'], [PAD.LEFT, 'left'], [PAD.RIGHT, 'right']], L = PAD.LEFT, R = PAD.RIGHT, U = PAD.UP, A = PAD.A, B = PAD.B, DN = PAD.DOWN;
  const ends = {}; let steps = 0, slow = 0, highest = 999;
  function run(name, script, options = {}) {
    const o = createGame({ room: 'rHighscores', live: ['oWhip', 'oWhipPre'], width: 256, height: 240, withBreak: 'outer', downToRun: true, time: options.time || 1, globals: { isDamsel: 0, isTunnelMan: 0, scoresStart: 0 } }), rooms = [], map = scoresMap(), call = o.R.call;
    o.R.call = (n, S, O, args) => { if (n === 'room_goto') { rooms.push(args[0]); return 0; } if (n === 'stopAllMusic') return 0; return call(n, S, O, args); };
    for (let r = 0; r < 15; r++) for (let c = 0; c < 16; c++) if (map.flags(c, r)) o.place('oBrick', c * 16, r * 16);
    const block = o.place('oPushBlock', SCORES.block.x, SCORES.block.y); o.place('oXTitle', SCORES.door.x, SCORES.door.y);
    const t = createScores({ doubles: true, time: options.time || 1 }), x = options.x ?? 24, y = options.y ?? 184;
    o.start(x, y); o.hero.facing = 19; t.hero.x = x; t.hero.y = y; t.hero.time = o.game.time;
    let n = 0, closed = 0;
    walk: for (const [count, pad] of script) for (let i = 0; i < count; i++) {
      n++; steps++; const a = o.hero; o.step(KEYS.filter(k => pad & k[0]).map(k => k[1])); t.step(pad);
      const h = t.hero, exit = o.sprite(a) === 'sPExit';
      if (Math.abs(Math.abs(a.xVel) - 0.4) < 1e-9 && Math.abs(h.x - a.x) === 1 && h.y === a.y) { slow++; h.x = a.x; }
      highest = Math.min(highest, h.y);
      check(`${name} step ${n}`, [a.x, a.y, exit ? 0 : near(a.xVel), exit ? 0 : near(a.yVel), a.state, a.facing === 18 ? -1 : 1, !!a.whipping, exit, block.x, block.y], [h.x, h.y, t.exit ? 0 : near(h.vx), t.exit ? 0 : near(h.vy), h.state, h.facing, h.whipping, !!t.exit, t.block.x, t.block.y]);
      if (bad > 20) break walk;
      if (exit && !closed) closed = n;
      if (rooms.length || t.event) { let k = 0; while (!t.event && k < 20) { t.step(0); k++; } check(name + ': the door closes', true, rooms.length > 0 && n - closed + k === 31); break walk; }
    }
    ends[name] = [t.hero.x, t.hero.y, t.block.x, t.exit ? 'door' : ''].join(' ');
  }
  for (const time of [1, 14, 27]) {
    run('the block to the button ' + time, [[5, 0], [260, R]], { time }); run('the block, running ' + time, [[5, 0], [200, R | B]], { time });
    run('out at once ' + time, [[5, 0], [40, U]], { time });
    run('up the ledges ' + time, [[3, 0], [14, R], [4, 0], [12, U | A], [30, U], [8, 0], [2, U | A], [20, R | A], [12, U | A], [12, L | A], [20, L], [12, L | A], [20, U], [20, R | A], [20, L | A], [20, L]], { time });
  }
  const rnd = dice(11);
  for (let k = 0; k < 90; k++) run('random ' + k, Array.from({ length: 40 }, () => [1 + rnd(16), rnd(4) ? rnd(256) & (L | R | U | DN | A | B) : [L, R, U | A, A][rnd(4)]]), { time: 1 + rnd(60), x: [24, 24, 56, 24, 56][k % 5], y: [184, 120, 152, 56, 88][k % 5] });
  const tally = {}; for (const n in ends) if (n.startsWith('random')) { const k = ends[n].endsWith('door') ? 'door' : 'stays'; tally[k] = (tally[k] || 0) + 1; } else console.log(n.padEnd(32), ends[n]);
  console.log(`90 random walks: ${JSON.stringify(tally)}, highest y ${highest}, ${steps} steps, speed 0.4: ${slow}`);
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
const parts = { opening, doors, hero: heroes, bests, scores, climb, between };
for (const p in parts) if (!only || only === p) parts[p]();
console.log(`${checks} comparisons, ${bad} differences`); process.exitCode = bad ? 1 : 0;
