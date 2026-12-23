'use strict';
// node reference/gen-page.js [output = build/gen.html]
// One file that opens from disk: the generator (gen*.js) with the original's pictures, any seed.
const fs = require('fs'), path = require('path');
const { loadData } = require('./gen');
const { image, blit, source, pngData } = require('../compiler/art-images');
const ROOT = path.join(__dirname, '..'), ORIG = path.join(ROOT, 'build/orig');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

function build(out) {
  const code = Object.fromEntries(['compiler/kinds.js', 'compiler/things.js', 'reference/gen.js', 'reference/gen-jungle.js', 'reference/gen-ice.js', 'reference/gen-temple.js', 'reference/gen-olmec.js', 'reference/gen-stats.js'].map(f => [f, read(f)]));
  const looks = JSON.parse(read('build/art/mines/looks.json')), full = loadData(ORIG, looks);
  const { things } = require('../compiler/things'), { kinds } = require('../compiler/kinds');

  // Only the objects and pictures that these areas use.
  const source_ = Object.keys(code).filter(f => /\/gen/.test(f)).map(f => code[f]).join('');
  const objects = {}, sprites = {}, names = new Set(source_.match(/\bs[A-Z]\w+/g));
  const keep = o => { if (full.objects[o] && !objects[o]) { objects[o] = full.objects[o]; names.add(objects[o][0]); keep(objects[o][1]); } };
  for (const o of [...things, ...kinds].map(t => t.object)) keep(o);
  for (const o of source_.match(/\bo[A-Z]\w+/g)) keep(o);
  for (const n in full.sprites) if (/^s(Sign|KaliHead|Grave|WaterBottom|G?Temple|Ice|Black)/.test(n)) names.add(n);
  for (const n of names) if (full.sprites[n]) sprites[n] = full.sprites[n];

  // One sheet of pictures, packed in rows.
  const src = source(ORIG), pictures = [];
  for (const n in sprites) {
    const { ox, oy, n: frames } = src.sprites.get(n);
    if (frames) pictures.push({ n, im: src.sprite(n), ox, oy });
  }
  for (const n of ['bgCave', 'bgCaveTop', 'bgExtras', 'bgKaliBody', 'bgTiki', 'bgTikiArms', 'bgDiceSign', 'bgWanted', 'bgExtrasLush', 'bgCaveTop2', 'bgCaveTop4', 'bgTrees', 'bgExtrasIce', 'bgCaveTop3', 'bgAlienShip', 'bgAlienShip2', 'bgAlienShip3', 'bgTemple', 'bgExtrasTemple', 'bgStatues', 'bgLadyXoc']) pictures.push({ n, im: src.background(n), ox: 0, oy: 0 });
  pictures.sort((a, b) => b.im.h - a.im.h);
  const places = {};
  let x = 0, y = 0, line = 0;
  for (const p of pictures) {
    if (x + p.im.w > 512) { x = 0; y += line; line = 0; }
    places[p.n] = [x, y, p.im.w, p.im.h, p.ox, p.oy];
    p.x = x; p.y = y; x += p.im.w; line = Math.max(line, p.im.h);
  }
  const sheet = image(512, y + line);
  for (const p of pictures) blit(sheet, p.im, p.x, p.y);

  const text = v => JSON.stringify(v).replace(/</g, '\\u003c');
  const modules = Object.entries(code).map(([f, js]) => `${text(path.basename(f, '.js'))}(module, exports, require) {\n${js.replace(/<\/script/g, '<\\/script')}\n}`).join(',\n');
  const html = PAGE.replace('/*DATA*/', () => `const DATA = ${text({ ...full, objects, sprites })};\nconst PLACES = ${text(places)};\nconst MODULES = {\n${modules}\n};`)
    .replace('SHEET', () => pngData(sheet)).replace('COPYING', () => fs.readFileSync(path.join(ROOT, 'COPYING.txt'), 'latin1').replace(/&/g, '&amp;').replace(/</g, '&lt;'));
  fs.writeFileSync(out, html);
  console.log(`${out}: ${Math.round(html.length / 1024)} KB, ${pictures.length} pictures`);
}

const PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Caves without end: spelunky2nes, an unofficial Spelunky mod</title>
<style>
:root { --rock: #14100f; --panel: #221a17; --edge: #46342a; --text: #eadfd2; --dim: #b09c8a; --gold: #f2b632; color-scheme: dark; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--rock); color: var(--text); font: 16px/1.5 ui-sans-serif, system-ui, sans-serif; }
header, main, footer { max-width: 1400px; margin: 0 auto; padding: 0 20px; }
header { padding-top: 24px; }
h1 { margin: 0; font-size: 30px; line-height: 1.15; letter-spacing: -.01em; text-wrap: balance; }
header p { margin: 6px 0 0; color: var(--dim); max-width: 72ch; }
.notice { font-size: 14px; }
.bar { display: flex; flex-wrap: wrap; gap: 10px 20px; align-items: center; margin: 18px 0 14px; padding: 12px 14px; background: var(--panel); border: 1px solid var(--edge); border-radius: 6px; }
.group { display: flex; gap: 6px; align-items: center; }
label { display: inline-flex; gap: 6px; align-items: center; cursor: pointer; font-size: 15px; white-space: nowrap; }
input[type=checkbox] { accent-color: var(--gold); width: 17px; height: 17px; }
button, input[type=text] { font: inherit; color: inherit; background: var(--rock); border: 1px solid var(--edge); border-radius: 4px; height: 38px; padding: 0 13px; }
button { cursor: pointer; }
button:hover { border-color: var(--gold); }
button[aria-pressed=true] { background: var(--gold); border-color: var(--gold); color: #1d1206; font-weight: 600; }
button:focus-visible, input:focus-visible, summary:focus-visible, a:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
#seed { width: 8.5em; font-family: ui-monospace, Menlo, Consolas, monospace; }
#levels { display: grid; gap: 22px; }
#levels.all { grid-template-columns: repeat(auto-fit, minmax(min(100%, 480px), 1fr)); }
figure { margin: 0; min-width: 0; }
figcaption { display: flex; flex-wrap: wrap; gap: 2px 14px; margin-bottom: 6px; min-height: 26px; align-items: baseline; }
figcaption b { font-size: 18px; }
figcaption span { color: var(--dim); font-size: 15px; }
[hidden] { display: none !important; }
canvas { display: block; width: 100%; height: auto; image-rendering: pixelated; border: 1px solid var(--edge); }
.all figcaption { min-height: 52px; align-content: flex-end; }
.one canvas { max-width: 1344px; }
#cell { min-height: 24px; margin: 10px 0 0; font-size: 15px; color: var(--dim); }
.legend { margin: 4px 0 0; font-size: 14px; color: var(--dim); }
.legend i { display: inline-block; width: 22px; height: 4px; vertical-align: middle; margin: 0 6px 2px 0; }
.legend i + i, .legend span + span i { margin-left: 16px; }
footer { padding-top: 26px; padding-bottom: 40px; font-size: 14px; color: var(--dim); }
footer p { max-width: 78ch; margin: 0 0 8px; }
a { color: var(--gold); }
pre { white-space: pre-wrap; font-size: 12px; max-width: 90ch; }
kbd { font: 13px ui-monospace, Menlo, monospace; border: 1px solid var(--edge); border-radius: 3px; padding: 0 5px; }
</style>
</head>
<body>
<header>
<h1>Caves without end</h1>
<p>Every seed is a run through the mines, the jungle, the ice caves and the temple down to Olmec, dug by the rules of Spelunky Classic. This is the cave viewer of spelunky2nes, an unofficial NES mod.</p>
<p class="notice">Based on Spelunky, Copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. This is a modified version. It is not official, and it is not for sale.</p>
</header>
<main>
<div class="bar">
  <div class="group"><label for="seed">Seed</label><input id="seed" type="text" inputmode="numeric" autocomplete="off" spellcheck="false">
    <button id="prev" title="Seed before (left arrow)">Back</button><button id="next" title="Next seed (right arrow)">Next</button><button id="random" title="Any seed (R)">Random</button></div>
  <div class="group" id="areas" role="group" aria-label="Area"></div>
  <div class="group" id="pick" role="group" aria-label="Level"></div>
  <div class="group" style="flex-wrap:wrap;gap:6px 16px">
    <label><input type="checkbox" id="rooms">Rooms and path</label>
    <label><input type="checkbox" id="route">A way out</label>
    <label><input type="checkbox" id="buried">See into walls</label>
    <label><input type="checkbox" id="thief">You robbed a shop</label>
    <label id="marketbox"><input type="checkbox" id="market">You take the door to the black market</label>
    <label id="goldbox"><input type="checkbox" id="gold">You take the golden door (crown and sceptre)</label>
  </div>
</div>
<div id="levels"></div>
<p id="cell">Point at a block to see what it is.</p>
<p class="legend" id="legend"></p>
</main>
<footer>
<p>A later level depends on the ones before it: a run has one Udjat eye, one door to the black market and at most one dark level in each area. So level 3 is shown as it comes after levels 1 and 2 of the same seed. The door to the black market is inside a wall: tick "See into walls" to find it. Temple 2 has a golden door for him who brings the crown and the sceptre; behind it the third level is the City of Gold. Random numbers are those of the NES version, so its seeds do not match the original's caves.</p>
<p>Keys: <kbd>&larr;</kbd> <kbd>&rarr;</kbd> seed, <kbd>1</kbd> to <kbd>4</kbd> level of the area, <kbd>0</kbd> all of the area, <kbd>A</kbd> next area, <kbd>R</kbd> random.</p>
<p>Original music by George Buzinkai and Jonathan Perry (not used here). Basic platform engine of the original by Martin Piecyk. The original is free at <a href="https://spelunkyworld.com/original.html">spelunkyworld.com</a>.</p>
<details><summary>Spelunky User License</summary><pre>COPYING</pre></details>
</footer>
<img id="sheet" alt="" hidden src="SHEET">
<script>
/*DATA*/
const loaded = {};
function need(name) {
  name = name.replace(/^.*\\//, '');
  if (!loaded[name]) { const m = loaded[name] = { exports: {} }; MODULES[name](m, m.exports, need); }
  return loaded[name].exports;
}
const generate = need('gen').createGenerator(DATA), { SHOPS, PATROL, ANKH } = need('gen');
const AREAS = [['Mines', 'Mine'], ['Jungle', 'Jungle'], ['Ice caves', 'Ice cave'], ['Temple', 'Temple', 3], ['Olmec', 'Olmec\\'s room', 1]];   // four levels each, if not said
const levels = a => AREAS[a][2] ?? 4, firstOf = a => a === 4 ? 16 : a * 4 + 1;
const { findPath } = need('gen-stats'), { kinds } = need('kinds'), { things } = need('things');
const $ = id => document.getElementById(id), sheet = $('sheet');
const ROOM = ['side room', 'corridor', 'drop', 'landing', 'shop', 'shop', 'special', 'pit', 'pit', 'pit floor'];
const LAKE = { 7: 'lake bed', 8: 'lake', 9: 'home of Jaws' }, ICE = { 6: 'moai', 7: 'bow of the ship', 8: 'alien ship', 9: 'bridge of the ship' }, TEMPLE = { 6: 'Lady Xoc', 7: 'top of the pit', 8: 'sacrifice pit', 9: 'pit floor' };
// level: 0 for all of the area
let seed = 1, area = 0, level = 1, shown = [];

const words = s => s.replace(/^[os](?=[A-Z])/, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
const count = (g, f) => g.objects.filter(f).length;
function facts(g, l) {
  const f = g.flags, a = [], treasure = count(g, o => o.is.has('oTreasure')), beasts = count(g, o => o.is.has('oEnemy') && o.o !== 'oShopkeeper');
  if (area === 4) a.push('the door on the right opens when Olmec is dead');
  if (f.dark) a.push('dark (shown lit)');
  if (f.shop) a.push({ Craps: 'dice house', Kissing: 'kissing parlour' }[f.shop] ?? f.shop.toLowerCase() + ' shop');
  if (f.snakePit) a.push('snake pit');
  if (f.lake) a.push('rushing water');
  if (f.cemetery) a.push('graveyard');
  if (f.blackMarket) a.push('black market');
  if (f.marketEntrance) a.push('hidden door to the black market');
  if (f.moai) a.push('moai');
  if (f.alienCraft) a.push('alien ship');
  if (f.yetiLair) a.push('yeti lair');
  if (f.cityOfGold) a.push('City of Gold');
  if (f.sacrificePit) a.push('sacrifice pit');
  if (f.goldDoor) a.push('golden door');
  if (f.idol) a.push(count(g, o => o.o === 'oCrystalSkull') ? 'crystal skull' : 'gold idol');
  if (f.altar) a.push('altar');
  if (f.giantSpider) a.push('giant spider');
  if (f.damsel) a.push('damsel');
  if (f.lockedChest) a.push('locked chest and key');
  a.push(beasts + (beasts === 1 ? ' creature' : ' creatures'), treasure + ' pieces of treasure');
  return a.join(', ');
}
function draw(canvas, g) {
  const c = canvas.getContext('2d'), Z = canvas.width / 672;
  c.setTransform(Z, 0, 0, Z, 0, 0);
  c.imageSmoothingEnabled = false;
  const put = (n, x, y, sx = 0, sy = 0, w, h) => {
    const p = PLACES[n]; if (!p) return;
    c.drawImage(sheet, p[0] + sx, p[1] + sy, w ?? p[2], h ?? p[3], x - p[4], y - p[5], w ?? p[2], h ?? p[3]);
  };
  const [wall, size] = area > 2 ? ['bgTemple', 32] : ['bgCave', 64];
  for (let y = 0; y < g.rows * 16; y += size) for (let x = 0; x < 672; x += size) put(wall, x, y, 0, 0, Math.min(size, 672 - x), Math.min(size, g.rows * 16 - y));
  const inWall = o => !o.solid && !/^s(Water|Lava)/.test(o.sprite) && g.objects.some(s => s.solid && s.x === (o.x & ~15) && s.y <= o.y && s.box[3] >= o.y);
  if (area === 2) for (let x = 0; x < 672; x += 16) { put('sBlackFadeUp', x, g.rows * 16 - 32); put('sBlack', x, g.rows * 16 - 16); }
  const depth = o => o.o === 'oMoaiInside' ? 99 : o.depth, all = [...g.tiles, ...g.objects].sort((a, b) => depth(b) - depth(a));
  for (const o of all) o.bg ? put(o.bg, o.x, o.y, o.sx, o.sy, o.w, o.h) : put(o.sprite, o.x, o.y);
  if ($('buried').checked) for (const o of g.objects) if (inWall(o)) {
    c.fillStyle = 'rgba(12,8,6,.72)'; c.fillRect(o.x & ~15, o.y & ~15, 16, 16); put(o.sprite, o.x, o.y);
  }
  const names = [];
  if ($('rooms').checked && area < 4) {
    c.lineWidth = 1; c.font = '600 11px ui-sans-serif, system-ui, sans-serif'; c.textBaseline = 'top';
    for (let ry = 0; ry < g.path.length; ry++) for (let rx = 0; rx < 4; rx++) {
      const t = g.path[ry][rx], x = 16 + rx * 160, y = 16 + ry * 128, on = t > 0 && t < 4;
      if (!on) { c.fillStyle = t ? 'rgba(80,60,160,.22)' : 'rgba(10,8,7,.45)'; c.fillRect(x, y, 160, 128); }
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.strokeRect(x + .5, y + .5, 159, 127);
      let name = g.flags.lake && LAKE[t] || area === 2 && ICE[t] || area === 3 && TEMPLE[t] || ROOM[t];
      names.push(() => {
      if (rx === g.start.room[0] && ry === 0) name = 'start, ' + name;
      if (rx === g.end.room[0] && ry === g.end.room[1]) name = 'end, ' + name;
      const w = c.measureText(name).width + 10;
      c.fillStyle = 'rgba(12,8,6,.88)'; c.fillRect(x + 2, y + 2, w, 16);
      c.fillStyle = on ? '#8fe0ff' : '#d8ccc0'; c.fillText(name, x + 7, y + 4);
      });
    }
    const at = (rx, ry) => [96 + rx * 160, 80 + ry * 128], way = [at(g.start.room[0], 0)];
    for (let ry = 0, d; ry < 3; ry++) {                          // moai and alien ship can take a room of the path
      d = [g.path[ry].indexOf(2), g.path[ry + 1].indexOf(3)].find(v => v >= 0) ?? d ?? g.start.room[0];
      way.push(at(d, ry), at(d, ry + 1));
    }
    way.push(at(g.end.room[0], 3));
    line(c, way, '#4cc3f0', 5);
  }
  if ($('route').checked) {
    const p = findPath(g, true, true);
    if (p) line(c, p.map(([x, y]) => [x * 16 + 8, y * 16 + 8]), '#7be05a', 2.5);
  }
  names.forEach(f => f());
}
function line(c, points, colour, width) {
  c.lineJoin = c.lineCap = 'round';
  for (const [w, s] of [[width + 3, 'rgba(0,0,0,.75)'], [width, colour]]) {
    c.lineWidth = w; c.strokeStyle = s; c.beginPath(); points.forEach(p => c.lineTo(...p)); c.stroke();
  }
}
function show() {
  let state = $('thief').checked ? { thiefLevel: 2 } : {};
  const run = [], first = firstOf(area), last = first + levels(area) - 1;
  for (let l = 1; l <= last; l++) {
    const g = run[l] = generate(seed, l, state);
    state = { ...g.state };
    if (g.flags.marketEntrance && $('market').checked) state.genBlackMarket = true;   // he leaves by that door
    if (g.flags.goldDoor && $('gold').checked) state.cityOfGold = true;
  }
  const word = AREAS[area][1] + ' ', list = level ? [level] : Array.from({ length: levels(area) }, (_, i) => first + i), box = $('levels');
  shown = [];
  box.className = level ? 'one' : 'all';
  box.replaceChildren(...list.map(l => {
    const g = run[l], fig = document.createElement('figure'), cap = document.createElement('figcaption'), b = document.createElement('b'), s = document.createElement('span'), cv = document.createElement('canvas');
    const name = levels(area) > 1 ? word + (l - first + 1) : word.trim();
    b.textContent = name; s.textContent = facts(g, l);
    if ($('route').checked && !findPath(g, true)) s.textContent += '. No way out found without bombs or ropes';
    cap.append(b, s);
    cv.width = 1344; cv.height = g.rows * 32;
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', name + ' of seed ' + seed + ': ' + facts(g, l));
    draw(cv, g);
    cv.addEventListener('pointermove', e => point(e, g, cv));
    if (!level) { cv.style.cursor = 'pointer'; cv.title = 'Show ' + name.toLowerCase() + ' alone'; cv.onclick = () => { level = l; show(); }; }
    fig.append(cap, cv);
    return fig;
  }));
  $('seed').value = seed;
  for (const b of $('pick').children) b.setAttribute('aria-pressed', +b.dataset.level === (level && level - first + 1));
  for (const b of $('areas').children) b.setAttribute('aria-pressed', +b.dataset.area === area);
  $('marketbox').hidden = area !== 1;
  $('goldbox').hidden = area !== 3;
  for (const b of $('pick').children) b.hidden = +b.dataset.level > levels(area) || levels(area) === 1 && b.dataset.level !== '1';
  const key = [];
  if ($('rooms').checked) key.push('<span><i style="background:#4cc3f0"></i>the planned path through the rooms</span>');
  if ($('route').checked) key.push('<span><i style="background:#7be05a"></i>a way found by a simple check: walking, jumping, hanging, ladders, pushing blocks; no bombs or ropes. It ignores creatures and traps.</span>');
  $('legend').innerHTML = key.join('');
  try { history.replaceState(null, '', '#' + seed + '/' + (level || first + '-' + last)); } catch {}
}
function point(e, g, cv) {
  const r = cv.getBoundingClientRect(), col = Math.floor((e.clientX - r.left) / r.width * 42), row = Math.floor((e.clientY - r.top) / r.height * g.rows);
  if (col < 0 || row < 0 || col > 41 || row >= g.rows) return;
  const kind = kinds[g.kind[row * 42 + col]], here = [];
  const block = g.objects.find(o => o.solid && o.x === col * 16 && o.y === row * 16);
  if (kind.name !== 'empty') here.push(block && /Gold/.test(block.sprite) ? 'brick with gold' : words(kind.name));
  for (let i = 0; i < g.things.length - 4; i += 4) if (g.things[i + 1] === col && g.things[i + 2] === row) {
    const t = things[g.things[i]], x = g.things[i + 3];
    here.push(t.name === 'hiddenCell' ? 'behind it ' + words(kinds[x].name) : words(t.object) + (t.object === 'oShopkeeper' ? x === PATROL ? ' guarding the exit' : x === ANKH ? ' (ankh)' : ' (' + SHOPS[x].toLowerCase() + ')' : x === 1 && t.category === 'item' && t.object !== 'oDice' && t.object !== 'oKaliHead' || x === 1 && t.object === 'oDamsel' ? ' for sale' : ''));
  }
  $('cell').textContent = 'Column ' + col + ', row ' + row + ': ' + (here.join(', ') || 'empty');
}
const set = s => { seed = s >>> 0; show(); };
for (const [l, name] of [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [0, 'All']]) {
  const b = document.createElement('button');
  b.textContent = name; b.dataset.level = l; b.onclick = () => { level = l && firstOf(area) + l - 1; show(); };
  if (l) b.setAttribute('aria-label', 'Level ' + l);
  $('pick').append(b);
}
const go = a => { level = level && firstOf(a) + Math.min(level - firstOf(area), levels(a) - 1); area = a; show(); };
AREAS.forEach(([name], a) => { const b = document.createElement('button'); b.textContent = name; b.dataset.area = a; b.onclick = () => go(a); $('areas').append(b); });
$('prev').onclick = () => set(seed - 1);
$('next').onclick = () => set(seed + 1);
$('random').onclick = () => set(Math.random() * 2 ** 32);
$('seed').onchange = e => {                                      // words make seeds too
  const v = e.target.value.trim();
  set(/^\\d+$/.test(v) ? Number(BigInt(v) & 0xFFFFFFFFn) : [...v].reduce((h, ch) => Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0, 2166136261));
};
for (const id of ['rooms', 'route', 'buried', 'thief', 'market', 'gold']) $(id).onchange = () => show();
document.addEventListener('keydown', e => {
  if (e.target.type === 'text' || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'ArrowLeft') set(seed - 1); else if (e.key === 'ArrowRight') set(seed + 1);
  else if (/^[0-4]$/.test(e.key)) { if (+e.key <= levels(area)) { level = +e.key && firstOf(area) + +e.key - 1; show(); } } else if (e.key === 'a' || e.key === 'A') go((area + 1) % AREAS.length); else if (e.key === 'r' || e.key === 'R') $('random').click(); else return;
  e.preventDefault();
});
function fromLink() {
  const m = /^#(\\d+)(?:\\/([\\w-]+))?(?:\\/(\\w+))?$/.exec(location.hash);
  if (m) { seed = Number(m[1]) >>> 0; const l = Math.min(firstOf(AREAS.length - 1) + levels(AREAS.length - 1) - 1, Math.max(1, parseInt(m[2]) || 1)); area = need('gen').areaOf(l); level = m[2] === 'all' || /-/.test(m[2]) ? 0 : l; for (const ch of m[3] ?? '') { const id = { r: 'rooms', w: 'route', b: 'buried', t: 'thief', m: 'market', g: 'gold' }[ch]; if (id) $(id).checked = true; } }
}
addEventListener('hashchange', () => { fromLink(); show(); });
fromLink();
sheet.decode().then(() => show());
</script>
</body>
</html>
`;
if (require.main === module) build(path.resolve(process.argv[2] ?? path.join(ROOT, 'build/gen.html')));
