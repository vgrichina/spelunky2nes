// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// What the original does around the levels, 30 steps a second, in our rooms of one screen.
// The title room, the room of the scores, and the room between two levels. The numbers behind build/orig files are lines. Checked by front-test.js against the original's own text.
'use strict';
const H = require('./hero'), D = require('./gml-hero'), { createMap, SOLID } = require('./hero-map');
const { PAD, STATE } = H;

// Our title room (compiler/art-screens.js): 16 x 15 cells. The original's right half lies 384 further to the right.
const TITLE = {
  shift: 384, hole: 216, rope: { x: 214, y: -4, h: 168 },  // oRope at 592, y 0..160: box 6-9 of 16, 0-7 of 8, from y - 4
  start: { x: 216, y: 184, facing: -1 }, fromScores: { x: 152, y: 184, facing: 1 }, fromPractice: { x: 184, y: 184, facing: -1 },
  doors: { start: { x: 64, y: 176 }, scores: { x: 144, y: 176 }, practice: { x: 176, y: 176 }, shortcut5: { x: 32, y: 128 }, shortcut9: { x: 96, y: 128 }, shortcut13: { x: 160, y: 128 } },
};
const DOORS = ['start', 'scores', 'shortcut5', 'shortcut9', 'shortcut13', 'practice'];
// oTitle.gml 31-55: the ladder leads to door 5; 9 and 13 need their own tunnels too.
function unlocked(tunnel1, tunnel2) {
  const house = tunnel1 === 0 || tunnel2 === 0;
  return { start: true, scores: true, practice: true, shortcut5: house, shortcut9: house && tunnel2 === 0, shortcut13: house && tunnel2 === 0 && tunnel1 === 0 };
}
function titleMap() {
  const m = createMap(16, 15), set = (c, r) => { m.cellFlags[r * 16 + c] = SOLID; };
  for (let r = 0; r < 15; r++) for (let c = 0; c < 16; c++) if (!c || c === 15 || !r && c !== 13 || r >= 12 || r === 9 && c < 13) set(c, r);
  for (let y = 0; y <= 160; y += 8) m.ropes.push({ x: TITLE.rope.x, y: y - 4, w: 4, h: 8 });
  return m;
}
const EXIT_PICTURES = 16;
function whip(h, pressed, pad, cry) { // world.js whip(): 12 steps; Down and attack is picking up
  if (pressed & PAD.B && !h.whipping && h.state !== STATE.DUCKTOHANG && !(pad & PAD.DOWN && D.ground(h))) { h.whipping = true; h.whipTimer = 13; }
  if (!h.whipTimer) return;
  const n = 13 - h.whipTimer--;
  if (n === 11) h.whipping = false;
  if (n === 5) cry('whip');
}

// options: tunnel1, tunnel2 (dollars still to pay), start 0 (the opening) 1 (from scores) 2 (the rope) 3 (from practice), practice (default true),
//   doubles: the original's numbers instead of the 8.8 ones of the NES, roll(n) -> 0..n-1 for the sparks
function createTitle(options = {}) {
  const o = { tunnel1: 100001, tunnel2: 200001, start: 0, practice: true, doubles: false, roll: n => Math.floor(Math.random() * n), ...options };
  const G = o.doubles ? D : H, u = o.doubles ? 1 : 256, F = v => o.doubles ? v : Math.round(v * 256), half = v => o.doubles ? v / 2 : Math.trunc(v / 2);
  const map = titleMap(), open = unlocked(o.tunnel1, o.tunnel2), time = { t: o.time || 1 };
  open.practice = o.practice;
  const r = { map, open, sounds: [], music: null, event: null };
  const cry = s => r.sounds.push(s);
  function begin(start) {
    Object.assign(r, { start, time: 0, state: 0, alarm: [0, 0, 0, 0], darkness: 0, needDark: true, fade: false, flare: null, sparks: [], dummy: null, leaving: null, hero: null, exit: null, heroWait: 0 });
    r.canPause = start !== 0; r.music = null;
    if (!start) { r.darkness = 1; r.alarm[0] = 50; return; }                            // 67-74
    const at = start === 1 ? TITLE.fromScores : start === 3 ? TITLE.fromPractice : TITLE.start;
    arrive(at.x, at.y, at.facing); light(188); r.music = 'title';                       // 75-92
  }
  function arrive(x, y, facing) { r.hero = G.createHero(x, y); r.hero.facing = facing; r.hero.time = time.t; r.image = 0; r.wasExit = false; }
  function light(y) { r.flare = { x: TITLE.hole, y, vy: 0, alarm: 1 }; }
  const solid = (x, y) => map.point(x, y);
  // oItem.gml 3_0, only what a thing without speed along x needs
  function burn(f) {
    f.y += G === D ? D.clockPixels(f.vy, time.t) : H.math.clockPixels(f.vy, time.t);
    if (f.y > 188) f.y = 188;                                                           // moveTo stops at the floor
    const bottom = f.y >= 188;
    if (!bottom) f.vy += F(0.6);
    if (f.vy > 8 * u) f.vy = 8 * u;
    if (bottom) f.vy = f.vy > u ? -half(f.vy) : 0;
    if (bottom && Math.abs(f.vy) < u) f.vy = 0;
  }
  function climb(d) { // oPDummy4.gml
    d.y += d.vy;
    if (d.y >= 160) { d.sprite = 'sFallLeft'; d.vy = F(4.2) / u; }
    else { d.sprite = 'sClimbUp3'; d.vy = 2; if (d.alarm < 1) d.alarm = 8; }
    if (d.y >= 184) { r.dummy = null; arrive(d.x, 184, -1); }
  }
  function door(h, pad, pressed) { // oPlayer1.gml 945-1025
    if (!(pad & PAD.UP) || !D.ground(h)) return;
    const name = DOORS.find(n => { const d = TITLE.doors[n]; return r.open[n] && (n !== 'practice' || pressed & PAD.UP) && h.x >= d.x && h.x < d.x + 16 && h.y >= d.y && h.y < d.y + 16; });
    if (!name) return;
    h.x = TITLE.doors[name].x + 8; r.exit = { name, picture: 1 }; r.music = null; cry('steps');
  }
  let before = 0;
  function step(pad = 0) {
    const pressed = pad & ~before; before = pad; r.sounds.length = 0;
    if (r.event) return r;
    r.time++; time.t++;
    if (!r.canPause && r.start === 0 && pressed & (PAD.B | PAD.START)) { begin(2); return r; } // 131-153: before anything else moves
    const due = i => r.alarm[i] > 0 && --r.alarm[i] === 0;
    if (due(0)) { r.state = 1; r.alarm[1] = 100; } // 127-128; the later alarms of a step count at once
    if (r.flare && --r.flare.alarm === 0) {
      const a = () => o.roll(4) - o.roll(4);
      r.sparks.push({ x: r.flare.x + a(), y: r.flare.y + a(), age: 0 }); r.flare.alarm = 2;
    }
    if (due(1)) { r.state = 2; r.alarm[2] = 70; }
    if (r.dummy && r.dummy.alarm > 0 && --r.dummy.alarm === 0) { cry(r.dummy.odd ? 'climb1' : 'climb2'); r.dummy.odd = !r.dummy.odd; }
    if (due(2)) { r.state = 3; light(-8); cry('ignite'); r.alarm[3] = 50; }
    if (due(3)) { r.canPause = true; r.dummy = { x: TITLE.hole, y: -32, vy: 0, alarm: 0, odd: false, sprite: 'sRunLeft' }; r.music = 'title'; }
    if (r.fade) { if (r.darkness < 1) r.darkness += 0.1; else r.event = 'credits'; }    // 168-175: oTitle moves before the others; ten tenths are still below 1
    if (r.leaving) { r.leaving.y--; if (r.leaving.y < -32) r.fade = true; }             // oPDummy5.gml
    if (r.hero && !r.exit) {
      const h = r.hero; h.hp = 4;                                                       // 274-278
      if (h.state === STATE.CLIMBING && h.y < 32) { r.leaving = { x: h.x, y: h.y }; r.hero = null; } // 321-331
      else { G.step(h, map, pad); if (!h.whipping) door(h, pad, pressed); if (!r.exit) whip(h, pressed, pad, cry); } // 942 before 1448: the whip begins and ends after the look at the door
    } else if (r.exit && ++r.exit.picture >= EXIT_PICTURES * 2) r.event = r.exit.name;  // 2449-2626
    if (r.dummy) climb(r.dummy);
    if (r.flare) burn(r.flare);
    for (const s of r.sparks) { s.y -= 0.1; s.age++; }
    r.sparks = r.sparks.filter(s => s.age < 13 && (s.y < 0 || !solid(s.x, Math.round(s.y))));        // 5 pictures at 0.4 a step
    if (r.flare && r.needDark) { r.darkness = Math.max(0, 160 - r.flare.y) / 160; if (!r.darkness) r.needDark = false; } // 177-184
    return r;
  }
  begin(o.start);
  return Object.assign(r, { step, begin });
}

// --- the scores: oHighscores, oButtonHighscore, oPushBlock; scrUpdateHighscores and scrResetHighscores ---
// The original's room is 320 wide. Ours has no second wall between ledges and table, and the table is 16 narrower.
const SCORES = { start: { x: 24, y: 184, facing: 1 }, door: { x: 16, y: 176 }, changingDoor: { x: 48, y: 144 }, block: { x: 80, y: 192 }, button: { x: 176, y: 192 }, sign: { x: 192, y: 192, w: 48 }, warn: 112,
  prizes: [['money', 16, 32], ['time', 48, 64], ['kills', 16, 96], ['saves', 48, 128]], reset: 20, shake: 60 };
const FRESH = { money: 0, time: 0, kills: 0, saves: 0, plays: 0, deaths: 0, wins: 0 };
// what a game leaves: game = { money, time (thousandths), kills, damsels, usedShortcut }. In time and prizes 0 is none; the return value says which are new
function updateBests(b, game, win) {
  const news = {}, time = Math.floor(game.time / 1000), best = (n, v) => { if (v > b[n]) { b[n] = v; news[n] = true; } };
  best('money', game.money); best('kills', game.kills); best('saves', game.damsels);
  if (win && (time < b.time || !b.time) && !game.usedShortcut) { b.time = time; news.time = true; }
  b.plays++; b[win ? 'wins' : 'deaths']++;
  return news;
}
const prize = (n, v) => n === 'time' ? (v > 0 && v < 960 ? v <= 600 ? 3 : v <= 720 ? 2 : 1 : 0) : (([a, b, c]) => v >= c ? 3 : v >= b ? 2 : v >= a ? 1 : 0)({ money: [50000, 100000, 200000], kills: [80, 100, 120], saves: [4, 6, 8] }[n]);
function scoresMap() {
  const m = createMap(16, 15), rows = ['################', '################', '#   ############', '#   ############', '##  ############', '#   ############', '#  #############', '#   ############', '##  ############', '#   ############', '#  #############', '#   ############', '###         ####', '################', '################'];
  rows.forEach((l, r) => [...l].forEach((c, i) => { if (c === '#') m.cellFlags[r * 16 + i] = SOLID; }));
  m.blocks.push({ ...SCORES.block, w: 16, h: 16, movable: true });
  return m;
}
// options: bests (changed in place by the button), news { money: true .. }, doubles, time, roll
function createScores(options = {}) {
  const o = { bests: { ...FRESH }, news: {}, doubles: false, time: 1, roll: n => Math.floor(Math.random() * n), ...options }, G = o.doubles ? D : H, map = scoresMap(), hero = G.createHero(SCORES.start.x, SCORES.start.y);
  const r = { map, bests: o.bests, news: o.news, hero, exit: null, event: null, who: 0, sounds: [], pushed: false, counter: 0, shake: 0, odd: false, scroll: 0, cleared: false, block: map.blocks[0] };
  r.prizes = SCORES.prizes.map(([n]) => prize(n, o.bests[n]));                          // oHighscores 34-105
  hero.facing = 1; hero.time = o.time; let before = 0;
  const cry = s => r.sounds.push(s);
  function step(pad = 0) {
    const pressed = pad & ~before; before = pad; r.sounds.length = 0;
    if (r.event) return r;
    if (r.shake > 0) { r.scroll = r.odd ? 1 + o.roll(8) : 0; r.odd = !r.odd; r.shake--; } else r.scroll = 0;   // oHighscores 3_0
    const b = r.block, S = SCORES.button, on = b.x + 15 >= S.x + 2 && b.x <= S.x + 13;    // oButtonHighscore 3_0
    if (on && !r.pushed) { r.counter = SCORES.reset; cry('click'); }
    r.pushed = on;
    if (on) {
      if (r.counter > 0) r.counter--;
      if (r.counter === 1) { Object.assign(r.bests, FRESH); r.shake = SCORES.shake; r.cleared = true; cry('thump'); }   // the tunnels too
      r.prizes = [0, 0, 0, 0];
    }
    const h = r.hero;
    if (!r.exit) {
      h.hp = 4; G.step(h, map, pad);
      const at = d => h.x >= d.x && h.x < d.x + 16 && h.y >= d.y && h.y < d.y + 16;
      if (!h.whipping && pad & PAD.UP && D.ground(h) && at(SCORES.door)) {
        h.x = SCORES.door.x + 8; r.exit = { name: 'title', picture: 1 }; cry('steps');
      } else if (!h.whipping && pressed & PAD.UP && D.ground(h) && r.prizes[3] === 3 && at(SCORES.changingDoor)) {
        h.x = SCORES.changingDoor.x + 8; r.exit = { name: 'change', picture: 1 }; cry('steps');
      } else whip(h, pressed, pad, cry);
    } else if (++r.exit.picture >= EXIT_PICTURES * 2) {
      if (r.exit.name === 'change') { r.exit = null; r.who ^= 1; h.facing = -1; h.state = STATE.STANDING; h.vx = 0; }
      else r.event = r.exit.name;
    }
    return r;
  }
  const section = () => { const y = r.hero.y; return y >= 156 ? 0 : y < 64 ? 1 : y < 96 ? 2 : y < 128 ? 3 : 4; };
  // oHighscores 8_0, at the original's places: [x, y, text, yellow]. The three bonus rooms stay closed
  function texts() {
    const out = [], say = (x, y, t, yellow = false) => out.push([x, y, t, yellow]), b = r.bests, n = section();
    if (n) {
      say(144, 32, 'SECRET CHALLENGES', true); say(128, 48, 'SUN:   0'); say(128, 64, 'MOON:  0'); say(128, 80, 'STARS: 0');
      say(n === 4 ? 160 : 168, 96, [, 'SUN ROOM', 'MOON ROOM', 'STARS ROOM', 'CHANGING ROOM'][n], true); say(128, 112, n === 4 && r.prizes[3] === 3 ? 'LADY IN RED...' : 'LOCKED.');
      return out;
    }
    say(160, 32, 'TOP DEFILERS', true); say(128, 48, 'MONEY:  ' + b.money); say(128, 64, 'KILLS:  ' + b.kills); say(128, 80, 'SAVES:  ' + b.saves);
    if (b.wins > 0) { say(128, 96, 'TIME: '); say(192, 96, clock(b.time * 1000)); }
    say(168, 112, 'STATISTICS', true); say(128, 128, 'PLAYS:  ' + b.plays); say(128, 144, 'DEATHS: ' + b.deaths); say(128, 160, 'WINS:   ' + b.wins);
    if (!r.pushed && r.block.x > SCORES.warn) say(52, 216, 'THIS WILL CLEAR EVERYTHING!', true);
    return out;
  }
  return Object.assign(r, { step, texts, section });
}

// --- between two levels: oTransition, oPDummy, oDamselKiss, oTunnelMan. Whole numbers only, so there is one version ---
// The original's room is 320 wide; ours begins 32 further to the right, so that he still walks 240 from door to door.
const BETWEEN = { shift: 32, start: 8, exit: 248, floor: 184, damsel: 152, man: 72, kissAt: 138, talkAt: 58 }; // he stops where x + 8 meets their boxes
const LOOT = ['gold', 'emeralds', 'sapphires', 'rubies', 'nuggets', 'goldbar', 'goldbars', 'bigemeralds', 'bigsapphires', 'bigrubies', 'diamonds', 'xdamsels', 'scarabs', 'idols', 'skulls'];
const KILLS = ['bats', 'snakes', 'spiders', 'deadfish', 'piranhas', 'skeletons', 'zombies', 'vampires', 'frogs', 'firefrogs', 'monkeys', 'mantraps', 'yetis', 'ufos', 'aliens', 'alienbosses', 'cavemen',
  'hawkmen', 'giantspiders', 'megamouths', 'yetikings', 'tomblords', 'damselsKilled', 'shopkeepers'];
const TUNNEL_MAX = [0, 100000, 200000, 300000];
const clock = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// options: level (the one that is done), area 0 or 1-3 (rTransition1x, 2x, 3x), counts of LOOT and KILLS, xmoney and xtime of the level,
//   money and time of the game, tunnel1, tunnel2 (dollars still to pay)
function createTransition(options = {}) {
  const o = { level: 1, area: 0, xmoney: 0, money: 0, xtime: 0, time: 0, tunnel1: 100001, tunnel2: 200001, ...options };
  const left = Object.fromEntries([...LOOT, ...KILLS].map(n => [n, o[n] || 0]));
  const r = { level: o.level, area: o.area, money: o.money, tunnel1: o.tunnel1, tunnel2: o.tunnel2, sounds: [], loot: [], kills: [], phase: -2, counted: 0, hurry: false, event: null, life: 0,
    walker: { x: BETWEEN.start, sprite: 'run', image: 0, stopped: false }, damsel: null, heart: null, man: null };
  const at = { x: 100, y: 83 }, alarm = { loot: 10, phase: 30, walk: 0 };
  if (left.xdamsels > 0) r.damsel = { kissing: false, kissed: false, image: 0 };
  const debt = o.area === 2 ? 'tunnel2' : 'tunnel1';                                   // 50-64
  if (o.area === 1 && r.tunnel1 > 0 && r.tunnel2 > 0 || o.area === 2 && r.tunnel1 === 0 && r.tunnel2 > 0 || o.area === 3 && r.tunnel1 > 0 && r.tunnel2 === 0) {
    if (r[debt] > TUNNEL_MAX[o.area]) r[debt]--;                                        // the first time he stays away
    else r.man = { talk: 0, donate: 0, wait: 0, held: 0, way: 0 };
  }
  function picture() { // oTransition 2_0
    if (r.phase === 0) { if (at.x > 272) { at.x = 100; at.y = at.y + 2 > 87 ? 83 : at.y + 2; } }
    else if (at.x > 232) { at.x = 96; at.y = at.y + 2 > 95 ? 91 : at.y + 2; }
    if (r.phase >= 0) {
      let kind = LOOT.find(n => left[n] > 0); const list = kind ? r.loot : r.kills;
      if (!kind) { if (r.phase === 0) { at.x = 96; at.y = 91; r.phase = 1; } kind = KILLS.find(n => left[n] > 0); }
      if (kind) { left[kind]--; list.push({ kind, x: at.x, y: at.y }); } else r.phase = 2;
    }
    if (r.phase === 0) at.x += 4; else if (r.phase > 0) at.x += 8;
    if (r.phase !== 2) alarm.loot = r.hurry ? 1 : 3;
  }
  function walk() { // oPDummy 3_0
    const w = r.walker; if (!w) return;
    const stop = () => { w.stopped = true; w.sprite = 'stand'; };
    if (!w.stopped && r.damsel && !r.damsel.kissed && w.x >= BETWEEN.kissAt && w.x < BETWEEN.kissAt + 16) { stop(); r.damsel.kissing = true; alarm.walk = 30; }
    if (!w.stopped && r.man && !r.man.talk && w.x >= BETWEEN.talkAt && w.x < BETWEEN.talkAt + 16) { stop(); r.man.talk = 1; }
    if (w.stopped) return;
    if (w.x < BETWEEN.exit) w.x += 2; else if (w.sprite !== 'exit') { w.sprite = 'exit'; r.sounds.push('steps'); }
  }
  function keys(pad, pressed) { // oTransition 3_0
    if (pressed & (PAD.B | PAD.START)) {
      if (r.phase === 2 && r.counted === o.xmoney && !(r.man && r.man.talk < 3)) { r.event = 'next'; if (r.damsel) r.life = 1; } else r.hurry = true;
    }
    const m = r.man;
    if (m && pressed & PAD.UP) m.donate = Math.min(m.donate + 100, r.money > r[debt] ? r[debt] : r.money);
    else if (m && pressed & PAD.DOWN) m.donate = Math.max(m.donate - 100, 0);
    if (r.phase === 2 && r.counted < o.xmoney) r.counted = r.hurry ? o.xmoney : Math.min(r.counted + 100, o.xmoney);
  }
  function talk(pad, pressed) { // oTunnelMan 3_0
    const m = r.man; if (!m) return;
    if (pressed & PAD.B) {
      if (m.talk === 1) m.talk = 2;
      else if (m.talk === 2) {
        m.talk = m.donate <= 0 ? 4 : m.donate >= r[debt] ? 5 : 3;
        if (m.donate > 0) { r.money -= m.donate; if (m.talk === 5 && o.area === 2) r.tunnel1 = TUNNEL_MAX[3] + 1; r[debt] -= m.donate; }
        if (r.walker) { r.walker.stopped = false; r.walker.sprite = 'run'; }
      }
    }
    if (m.talk !== 2) return;
    const way = pad & PAD.UP ? 1 : pad & PAD.DOWN ? -1 : 0;
    if (way !== m.way) { m.wait = m.held = 0; m.way = way; }
    if (!way) return;
    m.held++;
    if (m.wait < 20) m.wait++; else m.donate += way * (m.held > 100 ? 1000 : 100);
    m.donate = Math.max(0, Math.min(m.donate, r.money, r[debt]));
  }
  let before = 0;
  function step(pad = 0) {
    const pressed = pad & ~before; before = pad; r.sounds.length = 0;
    if (r.event) return r;
    if (alarm.loot > 0 && --alarm.loot === 0) picture();
    if (r.heart && --r.heart.alarm === 0) r.heart = null;
    if (alarm.phase > 0 && --alarm.phase === 0) { r.phase++; if (r.phase < 0) alarm.phase = r.hurry ? 1 : 30; }
    if (alarm.walk > 0 && --alarm.walk === 0 && r.walker) { r.walker.stopped = false; r.walker.sprite = 'run'; }
    walk(); keys(pad, pressed);
    const d = r.damsel;
    if (d && d.kissing && d.image === 7) { r.heart = { x: BETWEEN.damsel - 8, y: 176, alarm: 30 }; r.sounds.push('kiss'); }
    if (r.heart) r.heart.y--;
    talk(pad, pressed);
    if (r.walker) { const w = r.walker, n = { run: 6, stand: 1, exit: 16 }[w.sprite]; if (++w.image >= n) { w.image -= n; if (w.sprite === 'exit') r.walker = null; } }
    if (d && (d.image += 0.5) >= (d.kissing ? 10 : 1)) { d.image -= d.kissing ? 10 : 1; if (d.kissing) { d.kissing = false; d.kissed = true; } }
    return r;
  }
  function texts() { // oTransition 8_0, at the original's places
    const out = [], say = (x, y, t) => out.push([x, y, t]), middle = (y, t) => say(Math.ceil((320 - t.length * 8) / 2), y, t), m = r.man;
    if (m) {
      if (m.talk === 1) { middle(208, "HEY THERE! I'M THE TUNNEL MAN!"); middle(216, 'I DIG SHORTCUTS.'); }
      if (m.talk === 2) { middle(208, 'CAN YOU LEND ME A LITTLE MONEY?'); middle(216, `I NEED $${r[debt]} FOR A NEW SHORTCUT.`); say(Math.ceil((320 - `I NEED $${r[debt]} FOR A NEW SHORTCUT.`.length * 8) / 2), 224, 'DONATE: ' + m.donate); }
      if (m.talk > 2) middle(216, ["THANKS! YOU WON'T REGRET IT!", "I'LL NEVER GET THIS SHORTCUT BUILT!", 'ONE SHORTCUT, COMING UP!'][m.talk - 3]);
    } else if (r.damsel && r.damsel.kissed) middle(216, 'MY HERO!');
    say(32, 48, `LEVEL ${r.level} COMPLETED!`);
    ['TIME  = ', 'LOOT  = ', 'KILLS = ', 'MONEY = '].forEach((t, i) => say(32, 64 + 16 * i, t));
    if (r.phase >= 1 && !r.loot.length) say(96, 80, 'NONE');
    if (r.phase > -2) say(96, 64, `${clock(o.xtime)} / ${clock(o.time)}`);
    if (r.phase === 2) { if (!r.kills.length) say(96, 96, 'NONE'); say(96, 112, `$${r.counted} / $${r.money}`); }
    return out;
  }
  return Object.assign(r, { step, texts });
}
// --- the ending: rEnd (oEnd, oPDummy, oBigTreasure, oLavaSpray, oEndPlat, oBurn), rEnd2 (oEnd2, the silhouettes, oVolcanoFlame), rEnd3 (oEnd3, oPDummy2) ---
// Places are the original's, in 1/256 of a pixel; speeds too. Ours shows 256 of its 320 columns: 32 to the right of its left edge.
const ENDING = { shift: 32, far: 456, chest: { x: 528, y: 144 }, plat: { x: 432, y: 192 }, sand: 192, walk: 50, bonus: 50000 };
const px = v => Math.round(v / 256), P = n => n * 256;
// options: money, kills, damsels, time (thousandths), roll. Scenes: temple, volcano, desert; the event is 'credits'
function createEnding(options = {}) {
  const o = { money: 0, kills: 0, damsels: 0, time: 0, roll: n => Math.floor(Math.random() * n), ...options };
  const r = { scene: 'temple', money: o.money, sounds: [], music: null, event: null, poofs: [] };
  let before = 0, alarm = {}, solids = [];
  const cry = s => r.sounds.push(s), due = n => alarm[n] > 0 && --alarm[n] === 0;
  const poof = (x, y, vx) => r.poofs.push({ x, y, vx, age: 0 });
  const inside = (x, y) => solids.some(b => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
  const line = (x1, y1, x2, y2) => solids.some(b => x2 >= b.x && x1 < b.x + b.w && y2 >= b.y && y1 < b.y + b.h);
  function treasure(t) { // oBigTreasure 3_0
    t.x += t.vx; t.y += t.vy; if (t.vy < P(6)) t.vy += t.grav;
    const X = px(t.x), Y = px(t.y), X2 = px(t.x + P(31));
    if (t.vy < 0 && line(X, Y - 1, X2, Y - 1)) t.vy = Math.round(-t.vy * 0.8);
    if (line(X - 1, Y, X - 1, Y + 31) || line(X + 32, Y, X + 32, Y + 31)) t.vx = Math.round(-t.vx * 0.5);
    if (line(X, Y + 32, X2, Y + 32)) {
      if (t.vy > P(5)) { poof(t.x + P(12), t.y + P(30), -102); poof(t.x + P(20), t.y + P(30), 102); cry('thump'); }
      t.vy = t.vy > P(1) ? Math.round(-t.vy * 0.5) : 0;
      t.vx = Math.abs(t.vx) < 25.6 ? 0 : Math.round(t.vx * 0.3);
    }
    if (line(X, Y + 31, X2, Y + 31) && Math.abs(t.vy) < 256) { t.y -= 256; t.vy = 0; }
  }
  const puffs = () => { for (const p of r.poofs) p.x += p.vx; };
  const age = (list, rate, n) => { for (const p of list) p.age++; return list.filter(p => p.age * rate < n - 1e-9); };
  const open = {
    temple() {
      Object.assign(r, { man: { x: P(40), y: P(184), sprite: 'run', image: 0 }, chest: false, treasure: null, plat: P(192), spray: null, burns: [], view: { x: ENDING.shift, y: 0 } });
      let vy = 0, status = 2, timer = 0, shake = false, odd = false, plat = 0;
      const box = { ...ENDING.plat, w: 80, h: 16 }; solids = [box, { x: 512, y: 192, w: 128, h: 16 }];
      return keys => {
        const m = r.man, s = r.spray;
        if (due(0)) alarm[1] = 100;                                                     // oPDummy 2_0 to 2_4
        if (due(1)) { r.chest = true; r.treasure = { x: P(528), y: P(144), vx: P(-3), vy: P(-4), grav: 154 }; cry('click'); alarm[2] = 20; }
        if (due(2)) status = 3;
        if (due(3)) { r.spray = { x: P(432), y: r.plat + P(30), vy: 0, acc: 0, status: 0, image: 0 }; shake = true; alarm[4] = 10; }
        if (due(4)) r.spray.acc = -26;
        if (due(5)) { r.scene = 'volcano'; }
        m.y += vy;
        if (status === 2 && m.sprite === 'run') { if (m.x >= P(456)) { m.sprite = 'stand'; alarm[0] = 20; } else m.x += P(2); }
        else if (status === 3) { alarm[3] = 50; status = 4; }
        else if (status === 4) r.burns.push({ x: 432 + o.roll(81), age: 0 });
        r.plat += plat; box.y = px(r.plat);
        if (++timer > ENDING.walk && keys) r.scene = 'desert';                          // oEnd 3_0
        if (shake) { r.view.y = odd ? 1 + o.roll(8) : 0; odd = !odd; }
        if (r.view.x < 320 + ENDING.shift) r.view.x++;
        if (r.treasure) treasure(r.treasure);
        const w = r.spray;
        if (w) {                                                                        // oLavaSpray 3_0
          w.y += w.vy; if (w.vy > P(-6)) w.vy += w.acc;
          if (px(w.y) - 1 >= box.y && px(w.y - 256) < box.y + 16) { plat = vy = w.vy; r.treasure.vy = w.vy; r.treasure.grav = 0; }
          if (w.y < P(-16) && !w.status) { w.vy = w.acc = 0; alarm[5] = 40; w.status = 1; }
          if (!s) cry('flame');                                                         // and again whenever it has ended
          w.image = (w.image + 1) % 3;
        }
        puffs(); m.image = (m.image + 1) % (m.sprite === 'run' ? 6 : 1);
        r.burns = age(r.burns, 0.4, 9);
      };
    },
    volcano() {
      Object.assign(r, { man: null, treasure: null, flames: [] }); alarm[0] = 50; alarm[2] = 10;
      const fly = s => { s.x += s.vx; s.y += s.vy; if (s.vx < 0) s.vx += 26; if (s.vy < P(6)) s.vy += 154; s.image = (s.image + 1) % 8; };
      return keys => {
        if (due(0)) { r.man = { x: P(240), y: P(132), vx: P(-6), vy: P(-8), image: 0 }; alarm[1] = 30; }
        if (due(1)) r.treasure = { x: P(240), y: P(132), vx: P(-6), vy: P(-8), image: 0 };
        if (due(2)) {
          const f = { x: P(224 + o.roll(49)), y: P(144 + o.roll(9)), age: 0 };
          f.vx = o.roll(1024) - o.roll(1024); f.vy = -256 - o.roll(512); f.grav = Math.round((1 + o.roll(6)) * 25.6);
          r.flames.push(f); alarm[2] = 10 + o.roll(11);
        }
        if (keys) r.scene = 'desert';
        if (r.man) fly(r.man);
        if (r.treasure) { fly(r.treasure); if (r.treasure.y > P(240)) r.scene = 'desert'; }
        for (const f of r.flames) { f.x += f.vx; f.y += f.vy; if (f.vy < P(6)) f.vy += f.grav; }
        for (const f of r.flames) f.age++;
        r.flames = r.flames.filter(f => f.y < P(240) && f.x < P(320) && f.x > P(-16));   // 7_0: outside the room
      };
    },
    desert() {
      Object.assign(r, { man: null, treasure: null, status: 0, count: 0, fade: 0, box: false, facing: -1 }); alarm.room = 50;
      solids = [{ x: 0, y: ENDING.sand, w: 320, h: 48 }];
      let state = 0, bonus = false, fading = false;
      return keys => {
        if (due(0)) { r.treasure = { x: P(160), y: P(-32), vx: 0, vy: 0, grav: 154 }; cry('tfall'); } // oPDummy2 2_0 to 2_2
        if (due(1)) { r.man.sprite = 'stand'; r.man.image = 0; }
        if (due('room')) { r.man = { x: P(144), y: P(-32), vy: 0, sprite: 'fall', image: 0 }; cry('pfall'); }
        if (due('two')) { r.status = 2; alarm.three = 50; }                             // oEnd3 2_1 to 2_11; alarms go by number, so this one before the next
        if (due(2)) { r.status = 1; alarm.two = 50; r.music = 'victory'; }
        if (due('three')) r.status = 3;
        if (due('five')) { r.status = 5; alarm.six = 10; }
        if (due('six')) { r.status = 6; alarm.seven = 10; }
        if (due('seven')) r.status = 7;
        if (due('bonus')) { r.status = 4; cry('thump'); r.money += ENDING.bonus; r.count += ENDING.bonus; alarm.five = 50; }
        if (r.treasure) treasure(r.treasure);
        const m = r.man, sand = d => px(m.y) + d >= ENDING.sand;
        if (m) {                                                                        // oPDummy2 3_0
          m.y += m.vy;
          if (state === 0) { m.vy = P(6); if (sand(9)) { m.vy = 0; state = 1; m.sprite = 'stun'; m.image = 0; poof(m.x - P(4), m.y + P(6), -102); poof(m.x + P(4), m.y + P(6), 102); cry('thud'); } }
          else if (state === 1) { alarm[0] = 70; alarm[1] = 50; state = 2; }
          else if (state === 2) { if (r.treasure && r.treasure.vy === 0) { m.vy = P(-4); state = 3; } }
          else if (state === 3) {
            m.sprite = 'jump'; if (m.vy < P(4)) m.vy += 154;
            if (sand(6)) { m.vy = 0; state = 4; alarm[2] = 50; m.sprite = 'stand'; r.facing = 1; r.box = true; }
          }
          if (sand(6)) m.y -= P(2);
          if (sand(7)) m.y -= P(1);
          m.image = (m.image + 1) % (m.sprite === 'stun' ? 5 : 1);
        }
        if (keys) {                                                                     // oEnd3 3_0
          if (r.status === 7) { if (r.count < r.money) r.count = r.money; else fading = true; }
          else if (r.status === 8) r.event = 'credits';
        }
        if (r.status > 2) {
          const left = r.money - r.count; r.count += left > 1000 ? 1000 : left > 100 ? 100 : left;
          if (r.status === 3 && left === 0 && !bonus) { alarm.bonus = 50; bonus = true; }
        }
        if (fading) { if (r.fade < 11) r.fade++; else r.status = 8; }
        puffs();
      };
    },
  };
  let run = open.temple();
  function step(pad = 0) {
    const keys = pad & ~before & (PAD.B | PAD.START), scene = r.scene; before = pad; r.sounds.length = 0; r.music = null;
    if (r.event) return r;
    run(keys); r.poofs = age(r.poofs, 0.4, 6);
    if (r.scene !== scene) { alarm = {}; r.poofs = []; run = open[r.scene](); }
    return r;
  }
  function texts() { // oEnd3 8_0, at the original's places: [x, y, text, yellow]
    const out = [], say = (x, y, t, yellow = false) => out.push([x, y, t, yellow]), n = r.scene === 'desert' ? r.status : 0;
    if (n > 0) say(64, 32, 'YOU MADE IT!', true);
    if (n > 1) say(64, 64, 'FINAL SCORE:', true);
    if (n > 2) say(64, 72, '$' + r.count);
    if (n > 4) { say(64, 96, 'TIME: ', true); say(120, 96, clock(o.time)); }
    if (n > 5) { say(64, 104, 'KILLS: ', true); say(120, 104, String(o.kills)); }
    if (n > 6) { say(64, 112, 'SAVES: ', true); say(120, 112, String(o.damsels)); }
    if (n === 8) say(24, 116, 'YOU SHALL BE REMEMBERED AS A HERO.');
    return out;
  }
  return Object.assign(r, { step, texts });
}

// --- the credits: oCredits2 by day, with the caravan, and oCredits1 by night, when he climbed out of the title room ---
const CREDITS = [
  [[16, 16, 'SPELUNKY', 1]],
  [[16, 16, 'A GAME BY', 1], [64, 32, 'DEREK YU']],
  [[16, 16, 'PLATFORM ENGINE', 1], [16, 24, 'MARTIN PIECYK'], [16, 40, 'SOUND EFFECTS MADE USING', 1], [16, 48, "DR PETTER'S SFXR"], [16, 64, 'SCREEN SCALING CODE', 1], [16, 72, 'CHEVYRAY']],
  [[16, 16, 'MUSIC BY', 1], [32, 32, 'GEORGE BUZINKAI'], [32, 48, 'JONATHAN PERRY']],
  [[16, 16, 'BETA TESTING BY', 1], ...['ANNABELLE K.', 'BENZIDO', 'CHUTUP', 'CORPUS', 'GENERALVALTER', 'GUERT', 'GRAHAM GORING', 'HAOWAN', 'HIDEOUS', 'INANE'].map((n, i) => [16, 24 + 8 * i, n]),
    ...['INCREPARE', 'KAO', 'MARK JOHNS', 'MELLY', 'PAUL ERES', 'SUPER JOE', 'TANTAN', 'TEAM QUIGGAN', 'TERRY', 'XION', 'ZAPHOS'].map((n, i) => [128, 24 + 8 * i, n])],
  [[16, 16, 'THANKS FOR PLAYING!', 1], [32, 32, 'SEE YOU NEXT ADVENTURE!']],
  [[16, 16, 'SPELUNKY2NES', 1], [16, 32, 'UNOFFICIAL NES PORT'], [16, 48, 'SPELUNKY2NES.BERRRY.APP'], [16, 64, 'NOT FOR SALE']],
].map(p => p.map(([x, y, t, yellow]) => [x, y, t, !!yellow]));
const STAY = 160, LONG = [140, 140, 140, 140, 240, 240, 240];
// A hundredth of a pixel a step is counted: x - part / 100
function createCredits(options = {}) {
  const o = { night: false, roll: n => Math.floor(Math.random() * n), most: { shrub: Infinity, palm: Infinity }, ...options }; // most: how many of a plant at a time, for the NES
  const plant = (kind, x, y) => { if (r.plants.filter(p => p.kind === kind).length < o.most[kind]) r.plants.push({ kind, x, y }); };
  const r = { night: o.night, camel: null, caravan: null, plants: [], ground: 0, hills: 0, page: 0, dark: 10, fadingIn: true, fadingOut: false, music: null, event: null };
  const alarm = { camel: 0, column: 0, page: 0, clear: 0 }, due = n => alarm[n] > 0 && --alarm[n] === 0;
  let next = 1, scrolling = false, moving = false, begun = false, before = 0;
  const animal = (x, y, stop, n) => ({ x, y, stop, n, part: 0, status: 0, image: 0 });
  function walk(a) {
    if (a.status === 0) { if (--a.x <= a.stop) a.status = 1; } else if (a.status === 1) { if (++a.part === 100) { a.part = 0; a.x--; } } else a.x -= 2;
    a.image = (a.image + 0.5) % a.n;
    return a.x < -64 || a.x === -64 && a.part > 0;
  }
  function step(pad = 0) {
    const keys = pad & PAD.B || pad & ~before & PAD.START; before = pad; r.music = null;
    if (r.event) return r;
    if (due('camel')) { r.camel = animal(320, 144, STAY, 6); if (!o.night) r.caravan = animal(384, 128, STAY + 64, 4); }
    if (due('column') && scrolling) {
      moving = true;
      if (o.roll(8) === 0) plant('shrub', -16, 176); else if (o.roll(12) === 0) plant('palm', -32, 64);
      alarm.column = 16;
    }
    if (due('page')) {
      if (next <= CREDITS.length) { r.page = next; alarm.clear = LONG[next - 1]; alarm.page = LONG[next - 1] + 39; next++; }
      else { scrolling = false; r.camel.status = 2; if (r.caravan) r.caravan.status = 2; }
    }
    if (due('clear')) r.page = 0;
    const room = () => {                                                                // its step event
      if (keys && r.camel) r.fadingOut = true;
      if (r.camel && r.camel.x <= STAY && !begun) { alarm.column = 1; alarm.page = 20; begun = scrolling = true; }
      if (r.fadingIn) { if (r.dark >= 0) r.dark--; else { r.fadingIn = false; alarm.camel = 20; } } // tenths; -1 because a tenth is not exact
      else if (r.fadingOut) { if (r.dark < 10) r.dark++; else r.event = o.night ? 'title' : 'scores'; }
    };
    if (o.night) room(); else if (r.camel) r.hills++;                                   // a fiftieth of a pixel each
    if (scrolling && moving) { r.ground++; for (const p of r.plants) p.x++; r.plants = r.plants.filter(p => p.x < 256); }
    if (r.camel) {
      const was = r.camel.status; if (walk(r.camel) && o.night) r.fadingOut = true;
      if (!was && r.camel.status) r.music = 'credits';
    }
    if (!o.night) room();
    if (r.caravan && walk(r.caravan)) r.fadingOut = true;
    return r;
  }
  return Object.assign(r, { step, texts: () => r.page ? CREDITS[r.page - 1] : [] });
}
module.exports = { ENDING, createEnding, CREDITS, createCredits, SCORES, FRESH, updateBests, prize, scoresMap, createScores, BETWEEN, LOOT, KILLS, createTransition, TITLE, DOORS, unlocked, titleMap, createTitle, PAD, STATE };
