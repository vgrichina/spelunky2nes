// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// What the original does around the levels, 30 steps a second, in our rooms of one screen.
// Now: the title room. The numbers behind build/orig files are lines. Checked by front-test.js against the original's own text.
'use strict';
const H = require('./hero'), D = require('./gml-hero'), { createMap, SOLID } = require('./hero-map');
const { PAD, STATE } = H;

// Our title room (compiler/art-screens.js): 16 x 15 cells. The original's right half lies 384 further to the right.
const TITLE = {
  shift: 384, hole: 216, rope: { x: 214, y: -4, h: 168 },  // oRope at 592, y 0..160: box 6-9 of 16, 0-7 of 8, from y - 4
  start: { x: 216, y: 184, facing: -1 }, fromScores: { x: 152, y: 184, facing: 1 },
  doors: { start: { x: 64, y: 176 }, scores: { x: 144, y: 176 }, shortcut5: { x: 32, y: 128 }, shortcut9: { x: 96, y: 128 }, shortcut13: { x: 160, y: 128 } },
};
const DOORS = ['start', 'scores', 'shortcut5', 'shortcut9', 'shortcut13'];
// oTitle.gml 31-55: the ladder leads to door 5; 9 and 13 need their own tunnels too.
function unlocked(tunnel1, tunnel2) {
  const house = tunnel1 === 0 || tunnel2 === 0;
  return { start: true, scores: true, shortcut5: house, shortcut9: house && tunnel2 === 0, shortcut13: house && tunnel2 === 0 && tunnel1 === 0 };
}
function titleMap() {
  const m = createMap(16, 15), set = (c, r) => { m.cellFlags[r * 16 + c] = SOLID; };
  for (let r = 0; r < 15; r++) for (let c = 0; c < 16; c++) if (!c || c === 15 || !r && c !== 13 || r >= 12 || r === 9 && c < 13) set(c, r);
  for (let y = 0; y <= 160; y += 8) m.ropes.push({ x: TITLE.rope.x, y: y - 4, w: 4, h: 8 });
  return m;
}
const EXIT_PICTURES = 16;

// options: tunnel1, tunnel2 (dollars still to pay), start 0 (the opening) 1 (he comes from the scores) 2 (at the rope),
//   doubles: the original's numbers instead of the 8.8 ones of the NES, roll(n) -> 0..n-1 for the sparks
function createTitle(options = {}) {
  const o = { tunnel1: 100001, tunnel2: 200001, start: 0, doubles: false, roll: n => Math.floor(Math.random() * n), ...options };
  const G = o.doubles ? D : H, u = o.doubles ? 1 : 256, F = v => o.doubles ? v : Math.round(v * 256), half = v => o.doubles ? v / 2 : Math.trunc(v / 2);
  const map = titleMap(), open = unlocked(o.tunnel1, o.tunnel2), time = { t: o.time || 1 };
  const r = { map, open, sounds: [], music: null, event: null };
  const cry = s => r.sounds.push(s);
  function begin(start) {
    Object.assign(r, { start, time: 0, state: 0, alarm: [0, 0, 0, 0], darkness: 0, needDark: true, fade: false, flare: null, sparks: [], dummy: null, leaving: null, hero: null, exit: null, heroWait: 0 });
    r.canPause = start !== 0; r.music = null;
    if (!start) { r.darkness = 1; r.alarm[0] = 50; return; }                            // 67-74
    const at = start === 1 ? TITLE.fromScores : TITLE.start;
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
  function whip(h, pressed, pad) { // world.js whip(): 12 steps; Down and attack is picking up
    if (pressed & PAD.B && !h.whipping && h.state !== STATE.DUCKTOHANG && !(pad & PAD.DOWN && D.ground(h))) { h.whipping = true; h.whipTimer = 13; }
    if (!h.whipTimer) return;
    const n = 13 - h.whipTimer--;
    if (n === 11) h.whipping = false;
    if (n === 5) cry('whip');
  }
  function door(h, pad) { // oPlayer1.gml 945-1025
    if (!(pad & PAD.UP) || !D.ground(h)) return;
    const name = DOORS.find(n => { const d = TITLE.doors[n]; return r.open[n] && h.x >= d.x && h.x < d.x + 16 && h.y >= d.y && h.y < d.y + 16; });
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
      else { G.step(h, map, pad); const was = h.whipping; whip(h, pressed, pad); if (!was && !h.whipping) door(h, pad); } // the end of the whip comes after the look at the door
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
module.exports = { TITLE, DOORS, unlocked, titleMap, createTitle, PAD, STATE };
