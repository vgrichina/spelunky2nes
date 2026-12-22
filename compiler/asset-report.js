#!/usr/bin/env node
'use strict';
// node compiler/asset-report.js [out.html] : one page that explains the asset pipeline.
// It reads the source, build/orig, build/art, build/sound and the ROMs, and writes only the page (build/asset-pipeline.html).
// Counts and pictures are taken from the files at each run. What cannot be read from a file (times, sound measures,
// results of long checks) stands in NOTED below with its date, and the page says so.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { image, blit, crop, source } = require('./art-images'), { encodePng, decodePng } = require('./art-png');
const { rgbOf, quantize, render, histogram, error } = require('./art-colour');
const { background, BG, planar } = require('./tiles-mines'), { sprites, SPR, GHOST_PALETTE } = require('./sprites-mines');
const { extractTables } = require('./gml-tables'), { compileEffects } = require('./sound');
const root = path.join(__dirname, '..'), at = (...p) => path.join(root, ...p), read = (...p) => fs.readFileSync(at(...p));
const text = (...p) => read(...p).toString('utf8'), json = (...p) => JSON.parse(text(...p)), size = (...p) => fs.statSync(at(...p)).size;
const has = (...p) => fs.existsSync(at(...p)), n = v => v.toLocaleString('en-US'), sum = a => a.reduce((s, v) => s + v, 0);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const when = d => { const p = v => String(v).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
const mtime = (...p) => fs.statSync(at(...p)).mtime, sha = b => crypto.createHash('sha256').update(b).digest('hex');
const out = process.argv[2] ? path.resolve(process.argv[2]) : at('build/asset-pipeline.html');

// ---- noted by hand, not computed by this script
const NOTED = {
  date: '2026-12-22', commit: '379b447',
  // [command, input, output, seconds on the clock, seconds of CPU]
  times: [
    ['node compiler/gm8.js build/game/Spelunky.exe build/orig', 'Spelunky.exe', 'build/orig: pictures as PNG, scripts and objects as text, index.json', 3.08, 1.44],
    ['node compiler/art.js build/orig build/art/mines', 'build/orig, overrides/', 'build/art/mines, build/art.html', 27.42, 8.67],
    ['node compiler/art-check.js build/orig build/art/mines', 'the two folders above', 'passes or stops with an error', 5.95, 2.42],
    ['node compiler/art-window-check.js build/orig build/art/mines', 'the same, sprite windows', 'passes or stops with an error', 11.46, 4.85],
    ['node compiler/sound.js sounds build/sound', 'sounds/*.txt', 'effects.bin, effects.json', 0.09, 0.05],
    ['node compiler/music.js build sounds build/sound', 'sounds/*.song', 'cave.bin, title.bin, music.json', 0.12, 0.12],
    ['node compiler/music-check.js build/sound/cave.bin build/game/sound/cave.ogg 120', 'our song, the recording', 'likeness figures', 7.13, 2.92],
    ['node sounds/fit.js compare build/game/sound sounds', 'recordings, sounds/*.txt', 'table of distances', 86.16, 39.42],
    ['sh forth/gen.sh', 'templates and odds, forth/forth/gen*.fth', 'generator banks and a test ROM', 1.09, 0.58],
    ['sh forth/game.sh --work', 'all of the above, forth/forth/*.fth', 'build/mines.nes, build/mines.html', 10.98, 4.68],
  ],
  effects: { mean: 7.22, shape: 0.93, before: 19.66, shapeBefore: 0.68, worst: [['shotgun', 11.9], ['ghost', 11.4], ['mattockbreak', 11.1], ['alert', 10.5]] },
  songs: { cave: { chroma: 0.917, chance: 0.530, pitch: 0.867, onsets: 0.788, corr: 0.752 }, title: { chroma: 0.901, chance: 0.657, pitch: 0.854, onsets: 0.780, corr: 0.526 } },
};
// Before commit 3d249f8 the whip and the arrow had no colour map of their own and used the red palette.
const BEFORE = { palette: 3 };

// ---- pictures
// Clear pixels still hold a colour in the original's files (green, violet): show them black
const solid = im => { const o = image(im.w, im.h); for (let i = 0; i < im.data.length; i += 4) { if (im.data[i + 3] >= 128) im.data.copy(o.data, i, i, i + 3); o.data[i + 3] = 255; } return o; };
const uri = im => 'data:image/png;base64,' + encodePng(solid(im)).toString('base64');
const pic = (im, alt, s = 4) => `<img class="px" style="--w:${im.w};--s:${s}" width="${im.w * s}" height="${im.h * s}" src="${uri(im)}" alt="${esc(alt)}">`;
const pair = (name, o, r, note = '', s = 4) => `<figure><div class="two">${pic(o, name + ', original', s)}${pic(r, name + ', NES', s)}</div><figcaption>${esc(name)}${note ? `<br><small>${esc(note)}</small>` : ''}</figcaption></figure>`;
const hex = v => '$' + v.toString(16).toUpperCase().padStart(2, '0');
const swatch = c => { const [r, g, b] = rgbOf(c); return `<span class="sw"><i style="background:rgb(${r},${g},${b})"></i>${hex(c)}</span>`; };
const table = (head, rows, cls = '') => `<div class="scroll" tabindex="0"><table class="${cls}"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const code = s => `<code>${esc(s)}</code>`;

// ---- read everything
const src = source(at('build/orig')), bg = background(src), sp = sprites(src), index = src.index;
const anim = new Map(sp.animations.map(a => [a.name, a])), look = name => bg.looks[bg.names[name]];
const looks = bg.looks.filter(Boolean), inv = json('build/art/mines/mine-inventory.json');
const layout = json('build/art/mines/window/sprite-window-layout.json'), winInv = json('build/art/mines/window/sprite-window-inventory.json');
const frames = sum(sp.animations.map(a => a.frames.length)), groups = winInv.groups;
const overrides = fs.readdirSync(at('overrides')).filter(f => f.endsWith('.txt'));
const gmlFiles = ['scripts', 'objects'].flatMap(d => fs.readdirSync(at('build/orig', d)).filter(f => f.endsWith('.gml')).map(f => text('build/orig', d, f)));
const gmlLines = sum(gmlFiles.map(t => (t.match(/\n/g) || []).length));
const recordings = fs.readdirSync(at('build/game/sound')), oggs = recordings.filter(f => f.endsWith('.ogg')), wavs = recordings.filter(f => f.endsWith('.wav'));
const effects = json('build/sound/effects.json'), effectNames = Object.keys(effects), music = json('build/sound/music.json');
const effectBytes = size('build/sound/effects.bin');
const roomsIn = f => (text('build/orig/scripts', f).match(/"[0-9A-Za-z#.+\-*&%!@$^()<>=?~:;,|/\\ ]{80}"/g) || []).length;
const AREAS = [['scrRoomGen.gml', 'Mines', 'yes'], ['scrRoomGen2.gml', 'Jungle', 'no'], ['scrRoomGenMarket.gml', 'Black market', 'no'], ['scrRoomGen3.gml', 'Ice caves', 'no'], ['scrRoomGenYeti.gml', 'Yeti lair', 'no'], ['scrRoomGen4.gml', 'Temple', 'no'], ['scrRoomGen5.gml', 'Olmec', 'no']];
const levelData = require('../reference/gen').loadData(at('build/orig'), bg.names), slots = Object.values(levelData.rooms).flatMap(r => r.filter(Boolean)), versions = slots.flat(), onNes = new Set(versions);
const roomCounts = AREAS.map(([f]) => roomsIn(f)), roomTotal = sum(roomCounts), tables = extractTables(at('build/orig/scripts'));
const emptyRooms = sum(AREAS.map(([f]) => (text('build/orig/scripts', f).match(/"0{80}"/g) || []).length));
if (roomCounts[0] !== tables.rooms.length) throw Error(`Templates of the mines: ${roomCounts[0]} by text, ${tables.rooms.length} by gml-tables.js`);

// ---- cave tiles
const palCount = BG.map((_, i) => looks.filter(l => l.pal === i).length);
const tilesIn = b => { let c = 0; for (let k = 0; k < b.length; k += 16) if (b.subarray(k, k + 16).some(Boolean)) c++; return c; };
const chrBin = read('build/art/mines/chr.bin'), distinct = new Set();
for (let k = 0; k < chrBin.length; k += 16) if (chrBin.subarray(k, k + 16).some(Boolean)) distinct.add(chrBin.toString('hex', k, k + 16));
const sheet = (names, cols, key) => { const im = image(cols * 16, Math.ceil(names.length / cols) * 16); names.forEach((m, i) => blit(im, look(m)[key], i % cols * 16, (i / cols | 0) * 16)); return im; };
const cave = Array.from({ length: 16 }, (_, i) => `bgCave_${i % 4}_${i / 4 | 0}`), lit = im => { let c = 0; for (let i = 0; i < im.data.length; i += 4) if (im.data[i] | im.data[i + 1] | im.data[i + 2]) c++; return c; };
const caveNes = sheet(cave, 4, 'rendered');
const TILES = [['sBrick', 'Earth'], ['sBrick2', 'Earth, second look'], ['sBrickGold', 'Earth with gold'], ['sBlock', 'Stone block'], ['sLadder', 'Ladder'], ['sEntrance', 'Entrance'], ['sExit', 'Exit'], ['sSpikes', 'Spikes'], ['sWeb', 'Web'], ['sArrowTrapLeft', 'Arrow trap'], ['sAltarLeft', 'Altar, left half'], ['sSign', 'Sign']];
const brick = look('sBrick'), brickHist = histogram([brick.original]), brickErr = BG.map(p => error(brickHist, p) / 256);
const colours = im => { const m = new Map(); for (let i = 0; i < im.data.length; i += 4) if (im.data[i + 3] >= 128) { const k = im.data.toString('hex', i, i + 3); m.set(k, (m.get(k) || 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]); };
const usedFor = rgb => { for (let i = 0; i < 256; i++) if (brick.original.data.toString('hex', i * 4, i * 4 + 3) === rgb) return BG[brick.pal][brick.p[i]]; };
const nearest = rgb => { const im = image(1, 1); Buffer.from(rgb + 'ff', 'hex').copy(im.data); return BG[brick.pal][quantize(im, BG[brick.pal])[0]]; };

// ---- sprites
const still = (name, i = 0) => { const a = anim.get(name); if (!a) throw Error('no animation ' + name); return a.frames[i]; };
const spritePair = (label, name, i, note, s) => { const f = still(name, i); return pair(label, f.original, f.rendered, note, s); };
const cost = name => { const a = anim.get(name), m = Math.max(...a.frames.map(f => f.parts.length)), l = Math.max(...a.frames.map(f => f.max)); return `${a.frames.length} frame${a.frames.length > 1 ? 's' : ''}, ${m} piece${m > 1 ? 's' : ''}, ${l} a line`; };
const HEROES = [['Stand', 'sStandLeft', 0], ['Run', 'sRunLeft', 0], ['Jump', 'sJumpLeft', 0], ['Hang', 'sHangLeft', 0], ['Duck', 'sDuckLeft', 0], ['Whip arm', 'sAttackLeft', 5], ['Climb', 'sClimbUp', 0], ['Stunned', 'sStunL', 0]];
const CREATURES = [['Snake', 'sSnakeLeft'], ['Bat', 'sBatLeft'], ['Spider', 'sSpider'], ['Caveman', 'sCavemanLeft'], ['Skeleton', 'sSkeletonLeft'], ['Shopkeeper', 'sShopLeft'], ['Damsel', 'sDamselLeft'], ['Giant spider', 'sGiantSpider'], ['Ghost', 'sGhostLeft']];
const ITEMS = [['Bomb', 'sBomb'], ['Arrow', 'sArrowLeft'], ['Shotgun', 'sShotgunLeft'], ['Jetpack', 'sJetpackRight'], ['Mattock', 'sMattockRight'], ['Gold idol', 'sGoldIdol'], ['Ruby', 'sRubyBig'], ['Sapphire', 'sSapphireBig'], ['Emerald', 'sEmeraldBig'], ['Diamond', 'sDiamond'], ['Chest', 'sChest'], ['Pot', 'sJar'], ['Rock', 'sRock'], ['Compass', 'sCompass']];
const before = f => render(quantize(f.original, SPR[BEFORE.palette], true), f.original.w, f.original.h, SPR[BEFORE.palette], true);
const threes = [['Whip', 'sWhipLeft'], ['Whip drawn back', 'sWhipPreL'], ['Arrow', 'sArrowLeft']].map(([label, name]) => {
  const f = still(name);
  return `<figure><div class="two">${[['original', f.original], ['before', before(f)], ['now', f.rendered]].map(([k, im]) => `<div class="lab">${pic(im, `${label}, ${k}`, 6)}<small>${k}</small></div>`).join('')}</div><figcaption>${label}</figcaption></figure>`;
}).join('');
// The pieces of one frame, drawn over it
function pieces(name, s = 5) {
  const a = anim.get(name), f = a.frames[0], w = f.original.w, h = f.original.h;
  const pad = 8, x0 = Math.min(0, ...f.parts.map(p => p.dx + a.ox)), y0 = Math.min(0, ...f.parts.map(p => p.dy + a.oy)), W = Math.max(w, ...f.parts.map(p => p.dx + a.ox + 8)) - x0, H = Math.max(h, ...f.parts.map(p => p.dy + a.oy + 16)) - y0;
  return `<svg class="pieces" viewBox="${x0 - .5} ${y0 - .5} ${W + 1} ${H + 1}" width="${(W + 1) * s}" height="${(H + 1) * s}" role="img" aria-label="${name}: ${f.parts.length} pieces"><rect x="${x0}" y="${y0}" width="${W}" height="${H}" fill="#000"/><image href="${uri(f.rendered)}" width="${w}" height="${h}" style="image-rendering:pixelated"/>${f.parts.map(p => `<rect x="${p.dx + a.ox}" y="${p.dy + a.oy}" width="8" height="16" fill="none" stroke="#35d0ff" stroke-width=".35"/>`).join('')}</svg>`;
}
// Two halves of a review picture that art.js has made: the original at left, the NES at right
const halves = file => { const im = decodePng(read('build/art/mines', file)); if (im.w !== 512) throw Error(file + ' is not two views wide'); return [crop(im, 0, 0, 256, im.h), crop(im, 256, 0, 256, im.h)]; };
const view = (file, label) => { const [o, r] = halves(file); return `<figure class="wide"><div class="two">${pic(o, label + ', original', 2)}${pic(r, label + ', NES', 2)}</div><figcaption>${label}. Original first, NES second.</figcaption></figure>`; };

// ---- one template
const notUsed = tables.rooms.filter(r => !onNes.has(r.value)), roomText = levelData.rooms.main[1][0];
if (notUsed.some(r => /[^0]/.test(r.value))) throw Error('A template of the mines is not in the generator');
const runs = t => { let c = 0; for (let i = 0; i < 80; c++) { let k = 1; while (k < 8 && i + k < 80 && t[i + k] === t[i]) k++; i += k; } return c; };
const roomGrid = Array.from({ length: 8 }, (_, r) => roomText.slice(10 * r, 10 * r + 10)).join('\n');
const packedRooms = sum(versions.map(runs)), nesRooms = tables.rooms.length - notUsed.length;

// ---- the ROMs
function rom(file) {
  const b = read(file), prg = b[4] * 16384, prgAt = 16, chrAt = 16 + prg, K8 = 8192, K4 = 4096;
  const used = d => { let free = 0; for (let i = 0; i < d.length;) { let j = i; while (j < d.length && !d[j]) j++; if (j - i >= 32) free += j - i; i = j > i ? j : i + 1; } return d.length - free; };
  return { b, file, time: mtime(file), prg, chr: b.length - chrAt, mapper: b[6] >> 4 | b[7] & 240 | (b[8] & 15) << 8,
    banks: Array.from({ length: prg / K8 }, (_, i) => used(b.subarray(prgAt + i * K8, prgAt + (i + 1) * K8))),
    bank: i => b.subarray(prgAt + i * K8, prgAt + (i + 1) * K8),
    tiles: Array.from({ length: (b.length - chrAt) / K4 }, (_, i) => b.subarray(chrAt + i * K4, chrAt + (i + 1) * K4)) };
}
const preview = rom('build/mines-preview.nes'), latest = has('build/mines.nes') ? rom('build/mines.nes') : null;
const fingerprint = {};
for (const f of ['hud.bin', 'chr.bin', 'notice.chr', 'title.chr', 'transition.chr', 'gameover.chr', 'schr.bin', 'schr-1.bin', 'schr-2.bin', 'schr-3.bin']) { const d = read('build/art/mines', f); for (let i = 0; i < d.length; i += 4096) fingerprint[f + (d.length > 4096 ? ', half ' + (i / 4096 + 1) : '')] = d.subarray(i, i + 4096); }
function whose(t) {
  if (!tilesIn(t)) return 'empty';
  const [name, same] = Object.entries(fingerprint).map(([k, d]) => { let s = 0; for (let i = 0; i < 4096; i += 16) if (d.length >= i + 16 && d.subarray(i, i + 16).equals(t.subarray(i, i + 16))) s++; return [k, s]; }).sort((a, b) => b[1] - a[1])[0];
  return same === 256 ? `equals ${code(name)}` : same > 128 ? `${same} of 256 tiles equal ${code(name)}; the rest were put in for the hero's page` : 'not recognised';
}
const pairBytes = key => { const k = Buffer.from(key, 'latin1'); return Buffer.concat([planar(k.subarray(0, 64)), planar(k.subarray(64))]); };
const inRom = (r, f, p) => f.parts.every(q => r.b.includes(p ? p(q) : pairBytes(q.key)));
const whipNow = ['sWhipLeft', 'sWhipPreL'].every(w => inRom(preview, still(w)));
const PRG_USE = ['Engine code', 'Engine code', 'Level data: look table, palettes, kinds, hero tables', 'Fixed code, always in view', 'Sound effects and pitch table',
  ...[0, 1, 2, 3].map(i => `Sprite frames, page ${i}`), 'Level generator, part 1', 'Level generator, part 2', 'Light tables for dark levels', 'Cave song', 'Title song', 'Still screens',
  'Creatures', 'Creatures', 'Creatures', 'Items and hero actions', 'Items and hero actions', 'Items and hero actions', 'Game code used rarely', 'Pictures between levels', 'Shopkeeper, damsel, giant spider', 'Boulder', 'Hero code and tables', 'Waking of things, shops', 'Overflow of the game code', 'Planned: weapons, altar, idol', 'Free', 'Prompt (left empty in this file)', 'Mirror of bank 3'];
const bar = (v, max) => `<span class="bar"><i style="width:${(100 * v / max).toFixed(1)}%"></i></span>`;
const prgRows = preview.banks.map((u, i) => [i, PRG_USE[i], n(u), n(8192 - u), bar(u, 8192)]);
const chrRows = preview.tiles.map((t, i) => [i, whose(t), tilesIn(t), 256 - tilesIn(t), bar(tilesIn(t), 256)]);
const emptyBanks = preview.banks.map((u, i) => u ? -1 : i).filter(i => i >= 0), full = preview.banks.map((u, i) => [i, u]).filter(([i, u]) => u > 7800 && i !== 31).map(([i]) => i);
const mirror = preview.bank(3).equals(preview.bank(31));

const lightStub = /CODE LIGHT-STEP[^\n]*\n\s*inx\s+inx\s+rts\s+END-CODE/.test(text('forth/forth/game-base.fth'));

// ---- the page
const stage = (x, y, w, title, lines, cls = '') => `<g class="${cls}"><rect x="${x}" y="${y}" width="${w}" height="${34 + 17 * lines.length}" rx="6"/><text x="${x + 12}" y="${y + 23}" class="t">${esc(title)}</text>${lines.map((l, i) => `<text x="${x + 12}" y="${y + 42 + 17 * i}">${esc(l)}</text>`).join('')}</g>`;
const arrow = d => `<path d="${d}" marker-end="url(#a)"/>`;
const flow = `<svg class="flow" viewBox="0 0 980 392" role="img" aria-label="Flow: the EXE is decoded into build/orig; art, level tables and sounds are converted; the game build joins them into one ROM">
<defs><marker id="a" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L8 4L0 8z"/></marker></defs>
${stage(6, 90, 190, 'Spelunky.exe', [`${n(size('build/game/Spelunky.exe'))} bytes`, 'read by gm8.js'], 'src')}
${stage(6, 318, 190, 'build/game/sound', [`${wavs.length} .wav, ${oggs.length} .ogg`, 'beside the EXE'], 'src')}
${stage(248, 90, 190, 'build/orig', [`${n(index.sprites.length)} sprites`, `${fs.readdirSync(at('build/orig/scripts')).length} scripts, ${fs.readdirSync(at('build/orig/objects')).length} objects`])}
${stage(490, 6, 230, 'art.js', [`${looks.length} cave looks`, `${frames} sprite frames`, `${overrides.length} files drawn by hand`])}
${stage(490, 128, 230, 'gen-tables.js', [`${nesRooms} of ${roomTotal} room templates`, 'patches and odds'])}
${stage(490, 226, 230, 'forth/*.fth', ['game code, written by hand'], 'hand')}
${stage(248, 318, 190, 'sounds/', [`${effectNames.length} effects, ${Object.keys(music).length} songs`, 'fitted, then edited'], 'hand')}
${stage(490, 318, 230, 'sound.js, music.js', [`${n(effectBytes)} bytes of effects`, `${n(sum(Object.values(music).map(m => m.bytes)))} bytes of songs`])}
${stage(778, 160, 196, 'game.sh', ['build/mines.nes', `PRG ${preview.prg >> 10} KB of code, data`, 'CHR: the pictures'], 'end')}
${arrow('M196 124H246')}${arrow('M438 124H462V49H488')}${arrow('M438 124H462V162H488')}${arrow('M196 352H246')}${arrow('M438 352H488')}
${arrow('M720 49H748V190H776')}${arrow('M720 162H748V190H776')}${arrow('M720 252H748V220H776')}${arrow('M720 352H748V220H776')}</svg>`;
const flowList = `<ol class="flowlist"><li><b>Spelunky.exe</b> → <code>gm8.js</code> → <b>build/orig</b></li><li><b>build/orig</b> + <b>overrides/</b> → <code>art.js</code> → <b>build/art/mines</b></li><li><b>build/orig/scripts</b> → <code>gen-tables.js</code> → <b>generator banks</b></li><li><b>recordings</b> → fitted and edited <b>sounds/</b> → <code>sound.js</code>, <code>music.js</code> → <b>build/sound</b></li><li>all of these + <b>forth/</b> → <code>game.sh</code> → <b>build/mines.nes</b></li></ol>`;

const css = `
:root{color-scheme:light dark;--bg:#fbfaf7;--fg:#22211e;--dim:#66625a;--line:#d9d5cb;--card:#f1eee6;--acc:#9a4b12;--hand:#e9e2f5;--src:#e3edf5;--end:#e2f0e0}
@media(prefers-color-scheme:dark){:root{--bg:#171614;--fg:#e9e6df;--dim:#a7a297;--line:#3a3732;--card:#23211e;--acc:#f0a35e;--hand:#322a42;--src:#20303c;--end:#22361f}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.55 system-ui,sans-serif}
main{max-width:1072px;margin:0 auto;padding:28px 20px 80px}h1{font-size:30px;line-height:1.2;margin:0 0 6px}h2{font-size:22px;margin:52px 0 10px;padding-top:14px;border-top:1px solid var(--line)}h3{font-size:17px;margin:26px 0 6px}
p,li{max-width:74ch}small,.dim{color:var(--dim)}a{color:var(--acc)}code{font:.88em ui-monospace,Menlo,monospace;overflow-wrap:anywhere}
.scroll{overflow-x:auto;margin:12px 0}table{border-collapse:collapse;font-size:14.5px;min-width:100%}th,td{text-align:left;vertical-align:top;padding:6px 12px 6px 0;border-bottom:1px solid var(--line)}th{color:var(--dim);font-weight:600;white-space:nowrap}td{font-variant-numeric:tabular-nums}
td code{overflow-wrap:normal}.cmd td:first-child{min-width:290px}.cmd td:nth-child(3){min-width:200px}.cmd td:nth-child(n+4){white-space:nowrap}
.px{image-rendering:pixelated;background:#000;width:calc(var(--w)*var(--s)*1px);height:auto;display:block}
.grid{display:flex;flex-wrap:wrap;gap:18px 22px;margin:14px 0}figure{margin:0}.two{display:flex;gap:6px;align-items:flex-end;flex-wrap:wrap}figcaption{font-size:14px;margin-top:5px}figure small{font-size:12.5px}.wide{margin:16px 0}
.sw{display:inline-flex;align-items:center;gap:5px;margin-right:12px;font:13px ui-monospace,Menlo,monospace}.sw:not(:has(i)){vertical-align:5px}.sw i{width:20px;height:20px;border:1px solid var(--line);display:inline-block}
.bar{display:block;width:150px;height:11px;background:var(--card);border:1px solid var(--line);margin-top:6px}.bar i{display:block;height:100%;background:var(--acc)}
.flow{width:100%;height:auto;margin:14px 0}.flow rect{fill:var(--card);stroke:var(--line)}.flow .src rect{fill:var(--src)}.flow .hand rect{fill:var(--hand)}.flow .end rect{fill:var(--end)}.flow text{fill:var(--fg);font:13px system-ui,sans-serif}.flow .t{font-weight:650;font-size:15px}.flow path{fill:none;stroke:var(--dim);stroke-width:1.5}.flow marker path{fill:var(--dim);stroke:none}
.flowlist{display:none}.pieces{max-width:100%;height:auto}pre{background:var(--card);padding:12px;overflow-x:auto;font:14px/1.3 ui-monospace,Menlo,monospace;margin:0}
nav{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:14.5px;margin:14px 0}
@media(max-width:640px){main{padding:20px 14px 60px}h1{font-size:25px}.flow,.key{display:none}.flowlist{display:block;padding-left:20px}.wide .px{--s:1!important}}
@media(max-width:640px){.bar{width:90px}}`;

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Spelunky on the NES: asset pipeline</title><style>${css}</style></head><body><main>
<h1>From Spelunky.exe to NES data</h1>
<p class="dim">Made ${when(new Date())} by <code>compiler/asset-report.js</code>. Counts and pictures come from the files at that moment. Figures marked “noted” were measured by hand on ${NOTED.date} at commit ${NOTED.commit}.</p>
<p>The converter reads the original game file and turns the art, rooms and sounds of the <b>mines</b> into NES data. The other areas are decoded but not converted.</p>
<ul>
<li><b>Pictures:</b> ${looks.length} cave pictures of 16×16 and ${frames} sprite frames. Counting status bar, letters and still screens too, ${n(inv.summary.representedFrames)} of the original's ${n(inv.summary.sourceFrames)} frames are used.</li>
<li><b>Levels:</b> ${nesRooms} of ${roomTotal} room templates. The NES makes each level itself, with the original's rules.</li>
<li><b>Sound:</b> ${effectNames.length} effects and ${Object.keys(music).length} of ${oggs.length} songs. They match by measurement; no record says a person has listened to them.</li>
<li><b>By hand:</b> palettes, all ${groups.hero.frames} hero frames, the cave backdrop, colour maps of some things, and the sound files after fitting.</li>
<li><b>Out of date:</b> the ROM measured here, <code>mines-preview.nes</code>, is from ${when(preview.time)} and ${preview.chr === 65536 ? 'still has the old sprite layout' : `has ${preview.chr >> 10} KB of pictures`}.</li>
</ul>
<nav><a href="#source">Source</a><a href="#tiles">Cave tiles</a><a href="#sprites">Sprites</a><a href="#colours">Colours</a><a href="#sound">Sound</a><a href="#levels">Levels</a><a href="#rom">ROM map</a><a href="#commands">Commands</a><a href="#checks">Checks</a><a href="#hand">By hand</a><a href="#weak">Weak spots</a></nav>
${flow}${flowList}<p class="dim key">Blue: the original's files. Violet: edited by hand. Green: the result.</p>
${view('generated-1-start.png', 'One generated cave')}

<h2 id="source">1. Source: the EXE</h2>
<p>The original was made with GameMaker 8.0, which stores all its data inside the EXE. <code>gm8.js</code> undoes the scrambling, unpacks the parts and writes them out. It accepts one exact file and stops for any other. Its SHA-256 is <code>${sha(read('build/game/Spelunky.exe'))}</code>.</p>
${table(['What', 'Count', 'Written as'], [
  ['Sprites', `${n(index.sprites.length)}, with ${n(sum(index.sprites.map(s => s.n)))} frames`, 'one PNG a frame'],
  ['Backgrounds and tile sheets', index.backgrounds.length, 'PNG'],
  ['Scripts', fs.readdirSync(at('build/orig/scripts')).length, 'GameMaker language, text'],
  ['Objects', fs.readdirSync(at('build/orig/objects')).length, `text; ${n(gmlLines)} lines together with the scripts`],
  ['Rooms (GameMaker screens)', index.rooms.length, 'in <code>index.json</code>'],
  ['Sounds in the EXE', 0, 'none: they are files beside it'],
  ['Recordings beside the EXE', `${wavs.length} .wav, ${oggs.length} .ogg`, 'used as they are'],
])}

<h2 id="tiles">2. Cave tiles</h2>
<p>The cave is built from 16×16 pictures, called <b>looks</b>. The converter cuts each into four 8×8 NES tiles. A tile has four colours, and black is one of them.</p>
<div class="grid">${pair('Cave backdrop', sheet(cave, 4, 'original'), caveNes, '4 × 4 looks; NES version drawn by hand', 4)}${TILES.map(([m, label]) => pair(label, look(m).original, look(m).rendered)).join('')}</div>
<h3>How a look is stored</h3>
<ul>
<li>A usual NES gives one palette to each 16×16 area. The cartridge chip used here, the MMC5, gives every 8×8 cell its own palette and tile bank through extra memory (ExRAM).</li>
<li>Each look has five bytes: four tile numbers and one byte with palette and bank. So all four tiles of a look share a bank and a palette.</li>
<li>There is room for 256 looks. ${looks.length} are in use. Numbers of removed looks stay empty, so other numbers do not move.</li>
<li>Equal tiles in a bank are stored once. The ${looks.length} looks would need ${n(looks.length * 4)} tiles; the two banks hold ${tilesIn(chrBin)} that are not blank, ${distinct.size} different ones.</li>
<li>The last tile of each bank is kept black, for unlit cells in dark levels.</li>
</ul>
<h3>What was cut</h3>
<p>${inv.summary.removedLooks} looks and ${inv.summary.removedAnimationFrames} animation frames were taken out because the mines never show them. Example: only the first row of <code>bgCaveTop</code> is read by the original's own script. <code>mine-inventory.json</code> lists every picture that was kept or left out. The backdrop was thinned so that things in front stay readable: ${n(lit(caveNes))} of ${n(64 * 64)} pixels are not black now, against ${n(lit(sheet(cave, 4, 'original')))} in the original, where most are very dark.</p>

<h2 id="sprites">3. Sprites</h2>
<p>Everything that moves is a sprite. The NES draws sprites in pieces of 8×16, each with three colours and clear. It shows at most 64 pieces, and <b>at most 8 on one line</b>. More than 8 makes pieces vanish.</p>
<div class="grid">${pieces('sStandLeft')}${pieces('sGiantSpider')}${pieces('sGhostLeft')}</div>
<p class="dim">Pieces of 8×16 (outlined) in the hero, the giant spider and the ghost: ${['sStandLeft', 'sGiantSpider', 'sGhostLeft'].map(x => still(x).parts.length).join(', ')} pieces.</p>
<h3>Hero</h3>
<p>All ${groups.hero.frames} hero frames use pixels drawn by hand. He is never wider than ${groups.hero.maxScanline} pieces.</p>
<div class="grid">${HEROES.map(([l, m, i]) => spritePair(l, m, Math.min(i, anim.get(m).frames.length - 1), '')).join('')}</div>
<h3>Creatures</h3><div class="grid">${CREATURES.map(([l, m]) => spritePair(l, m, 0, cost(m))).join('')}</div>
<h3>Items</h3><div class="grid">${ITEMS.map(([l, m]) => spritePair(l, m, 0)).join('')}</div>
<h3>The whip, before and after</h3>
<p>The whip and the arrow had no colour choice of their own and took the red palette, so all browns fell on dark red. Now they share the hero's palette and have a small map from original colour to NES colour. The “before” pictures are made again here with the old rule. ${whipNow ? 'The preview ROM holds the new whip.' : 'The preview ROM does not hold the new whip tiles.'}</p>
<div class="grid">${threes}</div>
<h3>Size and banks</h3>
<p>${sp.animations.length} animations give ${frames} frames. Frames with equal content are stored once. Pieces that are equal, also when mirrored, are stored once too: ${winInv.uniquePairs} remain.</p>
${table(['Group', 'Frames', 'Different pieces', 'Most pieces in a frame', 'Most on one line'], Object.entries(groups).sort((a, b) => b[1].pairs - a[1].pairs).map(([k, g]) => [k === 'giantSpiderHang' ? 'giant spider' : k === 'spiderHang' ? 'spider' : k, g.frames, g.pairs, g.maxPieces, g.maxScanline]))}
<h3>Sprite windows</h3>
<p>The NES sees 8 KB of sprite pictures at a time. The older layout switched that as one page. So a thing from another page could not appear beside the hero unless its tiles were copied into his page.</p>
<p>The new layout (called A9 in the art, E10 in the engine) splits the view into eight windows of 1 KB. Window 0 is for the hero. Windows 1 to 6 hold ${layout.fixedPairs} common pieces. Window 7 changes with what is on screen. ${layout.bankCount} banks of 1 KB stand ready.</p>
<p>Not every crowd fits. In the art worker's tests, 1,000 mixed scenes fit; of 1,000 scenes made crowded on purpose, 785 did not (noted, from the test logs).</p>

<h2 id="colours">4. Colours</h2>
<p>The NES has 64 colour numbers, of which about 54 differ. There are four palettes for the cave and four for sprites. All eight were chosen by hand.</p>
${table(['Palette', 'Colours', 'Used by'], [...BG.map((p, i) => [`Cave ${i}`, p.map(swatch).join(''), `${palCount[i]} looks`]), ...SPR.map((p, i) => [`Sprite ${i}`, `<span class="sw">clear</span>` + p.slice(1).map(swatch).join(''), `${sp.animations.filter(a => a.pal === i).length} animations`]), ['Sprite 2 with a ghost', `<span class="sw">clear</span>` + GHOST_PALETTE.slice(1).map(swatch).join(''), 'while a ghost is on screen']])}
<ol>
<li>For each picture, the program finds the nearest colour of each palette for every pixel. Nearness is measured in OKLab, a colour space made to follow the eye.</li>
<li>For the cave it takes the palette with the smallest total error, unless the source names one. Sprites get a palette by group or by name.</li>
<li>Where the nearest colour looks wrong, a small map by hand says which colour to use.</li>
<li>Where that is not enough, a text file in <code>overrides/</code> gives each pixel as a digit 0 to 3.</li>
</ol>
<h3>Example: one earth tile</h3>
<p>Mean error a pixel with each cave palette: ${brickErr.map((e, i) => `palette ${i}: ${e.toFixed(4)}${i === brick.pal ? ' (used)' : ''}`).join('; ')}.</p>
${table(['Original colour', 'Pixels', 'Nearest', 'Used'], colours(brick.original).slice(0, 8).map(([c, k]) => [`<span class="sw"><i style="background:#${c}"></i>#${c}</span>`, k, swatch(nearest(c)), swatch(usedFor(c))]))}
<p>Where “nearest” and “used” differ, the map by hand decided. Here it turns the darkest brown into black, which keeps the gaps between the stones visible.</p>
<h3>Dark levels</h3>
<p>The original draws round light. The NES lights whole 8×8 cells: a cell is lit when its middle lies in a light circle. Unlit cells show the black tile. Palettes stay the same.</p>${lightStub ? `<p><b>This is not in the game yet.</b> The light code runs in its own test ROM. In the game its place, <code>LIGHT-STEP</code> in <code>game-base.fth</code>, is empty, so a dark level is shown fully lit. The pictures below are drawn by <code>art.js</code>.</p>` : ''}
${view('dark-place-1.png', 'A dark level near the entrance')}

<h2 id="sound">5. Sound</h2>
<h3>Effects</h3>
<p>The recordings are too large for the cartridge, so each effect is played by the NES sound chip. <code>sounds/fit.js</code> made a first version by searching for tone and noise settings close to the recording. The result is a text file that can be edited. <code>sound.js</code> packs ${effectNames.length} of them into ${n(effectBytes)} bytes.</p>
<div class="scroll"><pre>${esc(text('sounds/jump.txt').split('\n').slice(0, 9).join('\n'))}</pre></div>
<p class="dim">The start of <code>sounds/jump.txt</code>. Each row: how many frames, then five register values.</p>
${table(['Measure (noted)', 'First version', 'Now', 'Meaning'], [
  ['Distance of the spectrum', `${NOTED.effects.before} dB`, `${NOTED.effects.mean} dB`, 'lower is closer'],
  ['Likeness of loudness over time', NOTED.effects.shapeBefore, NOTED.effects.shape, '1 is equal']])}
<p>Farthest from the original: ${NOTED.effects.worst.map(([k, v]) => `${k} (${v} dB)`).join(', ')}.</p>
<h3>Music</h3>
<p>Songs are note files for four tone voices and drums. <code>music-find.js</code> made a draft from the recording; the notes were then corrected by hand. <code>sound-bank.js</code> packs each song into one bank of its own.</p>
${table(['Song', 'Length', 'Bytes', 'Pitch classes', 'By chance', 'Pitch', 'Note starts', 'Loudness'], Object.entries(music).map(([k, m]) => { const q = NOTED.songs[k]; return [esc(m.title), `${(m.frames / 60.0988).toFixed(2)} s`, n(m.bytes), q.chroma, q.chance, q.pitch, q.onsets, q.corr]; }))}
<p class="dim">Likeness to the recording, 1 is equal (noted). “By chance” is what unrelated music would score for pitch classes.</p>
<p>Not converted: ${oggs.filter(o => !music[o.replace('.ogg', '')]).map(o => o.replace('.ogg', '')).join(', ')}, and ${wavs.length} recordings against ${effectNames.length} effects.</p>

<h2 id="levels">6. Level data</h2>
<p>A room is a text of 80 characters: 10 cells wide, 8 high. The original picks templates, fills small patches at random and then places creatures and treasure.</p>
<div class="grid"><pre>${esc(roomGrid)}</pre><div><p>One template of the mines. Each character stands for a kind of cell or a chance. For example 0 is empty and 1 is earth; 5, 6 and 8 are places for a random patch of 5×3 cells.</p><p>80 characters become ${runs(roomText)} bytes: 5 bits for the character, 3 bits for how often it repeats.</p></div></div>
${table(['Area', 'Script', 'Templates', 'On the NES'], AREAS.map(([f, a, y], i) => [a, code(f), roomCounts[i], y === 'yes' ? nesRooms : 0]).concat([['<b>All</b>', '', `<b>${roomTotal}</b>`, `<b>${nesRooms}</b>`]]))}
<p>In the mines' script ${notUsed.length} of the ${tables.rooms.length} is only an empty starting value, so ${nesRooms} count. They fill ${slots.length} places in the generator's table; some places have two versions. As text they take ${n(versions.length * 80)} bytes, packed ${n(packedRooms)}. The other scripts may hold empty starting values too: ${emptyRooms} of all ${roomTotal} are only zeros.</p><p>The converter also takes the patches and the odds from the scripts.</p>
<p>The generator itself is Forth code in banks 9 and 10. A model in JavaScript is the reference. It was compared with the original scripts, and the NES with the model: 4,000 of 4,000 levels were equal. A level takes 856 ms on average and 951 ms at most (noted, from the test logs).</p>

<h2 id="rom">7. Map of the ROM</h2>
<p><code>${preview.file}</code>: ${n(preview.b.length)} bytes, written ${when(preview.time)}. Mapper ${preview.mapper} (MMC5), ${preview.prg >> 10} KB of code and data (PRG), ${preview.chr >> 10} KB of pictures (CHR).</p>
<p>“Used” is measured: a run of 32 or more zero bytes counts as free. So a table full of zeros looks free, and the last bytes may be off. The purpose of each PRG bank is from <code>CONTRACTS.md</code>.</p>
<h3>PRG, banks of 8 KB</h3>
${table(['Bank', 'Holds', 'Used', 'Free', ''], prgRows)}
<p>Over 7,800 bytes used: banks ${full.join(', ')}. Empty: banks ${emptyBanks.join(', ')}.${emptyBanks.includes(11) ? ' Bank 11 is meant for the light tables of dark levels, but <b>nothing is in it</b>.' : ''} Bank 31 ${mirror ? 'is the same as bank 3' : 'differs from bank 3'}.</p>
<h3>CHR, banks of 4 KB, 256 tiles each</h3>
${table(['Bank', 'Holds', 'Not blank', 'Blank', ''], chrRows)}
<p class="dim">The contents were found by comparing the tiles with <code>build/art/mines</code>.</p>
${latest ? `<p>A newer working build, <code>${latest.file}</code>, was there at ${when(latest.time)}: ${latest.prg >> 10} KB PRG and ${latest.chr >> 10} KB CHR.${latest.chr > preview.chr ? ' The larger CHR is the new sprite windows.' : ''} Other workers rebuild this file often, so its contents are not listed.</p>` : ''}

<h2 id="commands">8. Commands and times</h2>
${table(['Command', 'Input', 'Output', 'Clock', 'CPU'], NOTED.times.map(([c, i, o, s, u]) => [code(c), esc(i), esc(o), `${s.toFixed(2)} s`, `${u.toFixed(2)} s`]), 'cmd')}
<p class="dim">Noted: one run of each on ${NOTED.date}, on an Apple M1 in a separate copy. The machine was very busy (load 60 to 105), so clock times are too high. CPU time is the better guide.</p>
<p>In that copy, all 2,920 decoded files matched <code>build/orig</code> (pictures by pixels) and the art came out byte for byte the same.</p>

<h2 id="checks">9. Checks</h2>
<p><code>node tools/check.js</code> runs the tests; <code>--quick</code> runs a shorter set. Logs go to <code>build/check-all</code>.</p>
${table(['Stage', 'Check', 'What it guards'], [
  ['Source', code('gm8'), 'every decoded file equals the reference; a wrong EXE is refused'],
  ['Art', code('art'), 'converts, then draws each picture back from the NES data and compares pixels'],
  ['Sprite windows', code('windows'), 'the engine shows the right pieces on an emulated NES'],
  ['Sprite windows', code('art-window-check.js'), 'the window tables; <b>not run by check.js</b>, start it by hand'],
  ['Dark levels', code('light'), 'light code: correct cells, and cycles'],
  ['Effects, songs', code('sound-build') + ', ' + code('sound'), 'files pack; the player writes the right registers in time'],
  ['Songs', code('music-check'), 'likeness to the recordings (full run only, needs ffmpeg)'],
  ['Levels', code('gen') + ', ' + code('gen-stats'), 'the model against the original scripts; odds over many levels'],
  ['Levels', code('gen-nes'), 'NES levels equal the model'],
  ['Whole game', code('game'), 'the built ROM plays through a tour; late pictures are errors'],
  ['Second emulator', code('mesen-*'), 'the same in Mesen, only when <code>MESEN</code> is set'],
])}
${has('build/levels/check.log') ? (() => { const l = text('build/levels/check.log'), bad = l.split('\n').map(x => /^(\S+)\s+([1-9]\d*)\s/.exec(x)).filter(Boolean).map(x => x[1]), total = /(\d+) passed, (\d+) failed/.exec(l); return total ? `<p>The last saved summary, from ${when(mtime('build/levels/check.log'))}: ${total[1]} passed, ${total[2]} failed${bad.length ? ` (${bad.map(code).join(', ')})` : ''}. It covers a few checks only.</p>` : ''; })() : ''}

<h2 id="hand">10. Steps done by hand</h2>
<ul>
<li>Placing the original game beside the project. It is not in the repository.</li>
<li>Choosing the eight palettes and the colour maps in <code>tiles-mines.js</code> and <code>sprites-mines.js</code>.</li>
<li>Drawing: ${overrides.length} files in <code>overrides/</code>, some of them trials that are not used.</li>
<li>Deciding which pictures belong to the mines.</li>
<li>Correcting notes and effects in <code>sounds/</code>. Do not run <code>fit.js fit</code> again without care: it writes over those edits.</li>
<li>Looking at the review pages <code>build/art.html</code> and <code>build/sound.html</code>. No program can say if a picture is readable.</li>
<li>Copying a good build to <code>mines-preview.nes</code>.</li>
</ul>

<h2 id="weak">11. Weak spots and what is missing</h2>
<ul>
<li><b>The preview is behind the art.</b> ${preview.chr === 65536 ? 'It uses the old sprite pages. The new windows are only in working builds.' : 'Compare its date with the art before you judge pictures in it.'}</li>
<li><b>Only the mines.</b> Jungle, ice caves, temple, Olmec, the black market and the yeti lair have no tiles, creatures or templates on the NES. That is ${roomTotal - tables.rooms.length} template texts.</li>
${lightStub ? '<li><b>Dark levels are not dark.</b> The light tables and light code are made and tested, but not joined to the game.</li>\n' : ''}<li><b>Sound was measured, not heard.</b> The workers' notes say so. Someone should listen to it.</li>
<li><b>Crowded lines.</b> An explosion is up to ${groups.explosion.maxScanline} pieces wide and the hero ${groups.hero.maxScanline}. That is the limit of 8 already; anything more on the same line makes pieces vanish.</li>
<li><b>Few free banks.</b> Many code banks are nearly full (section 7). Other areas will need a larger ROM or tighter code.</li>
<li><b>One check is not automatic:</b> <code>art-window-check.js</code>.</li>
<li><b>Some documents are old.</b> <code>DESIGN.md</code> says templates need no packing; they are packed. <code>CONTRACTS.md</code> calls banks 23 to 29 free in one place and gives them uses in another.</li>
<li><b>Some animation speeds are estimates,</b> because the source gives no fixed speed for them.</li>
<li><b>Not known:</b> how it looks and runs on a real NES. No test on one is recorded.</li>
</ul>
</main></body></html>`;
for (const bad of [/\/Users\//, /\/home\//, /https?:/, /[\w.]+@[\w.]+\.\w+/]) if (bad.test(html.replace(/data:image\/png;base64,[A-Za-z0-9+/=]+/g, ''))) throw Error('The page holds a private path, an address or a link: ' + bad);
fs.writeFileSync(out, html);
console.log(`${path.relative(process.cwd(), out)}: ${n(html.length)} bytes, ${(html.match(/data:image/g) || []).length} pictures; whip in preview: ${whipNow}; packed rooms ${packedRooms}; GML lines ${gmlLines}`);
