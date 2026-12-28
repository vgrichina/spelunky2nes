// With an altar in the level, the blue of the sprites is the teal of the wall
// (LEVEL_SHADE of game-fade.fth). Dots would be lost there: the jetpack, and in the
// Jungle the bat, have solid tiles in second copies of their CHR banks.
// forth/forth/game-blink.fth chooses the copies and has the same numbers.
const { gather, canonical, split, jetLayers, batPixels, SPR, TEMPLE_SPR } = require('./sprites-mines');
const COPIES = { 1: { 145: 231, 205: 229, 206: 230 }, 3: { 432: 456, 433: 457 } };       // 1 KB banks
const NAMES = { 1: /^s(?:Bat|WearJet|Jetpack(?:Right|Left)$)/, 3: /^s(?:WearJet|Jetpack(?:Right|Left)$)/ };
const fail = m => { throw Error('altar tiles: ' + m); };
const planar = p => {
  const b = Buffer.alloc(32);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) {
    const v = p[y * 8 + x], at = (y & 8) * 2 + (y & 7), bit = 128 >> x;
    if (v & 1) b[at] |= bit;
    if (v & 2) b[at + 8] |= bit;
  }
  return b;
};
// The changed tiles of an area: Map of the dotted tile (32 bytes, hex) to { tile, name }
function solids(src, area) {
  const out = new Map(), palettes = area === 3 ? TEMPLE_SPR : SPR;
  for (const a of gather(src, false, area === 3, area, palettes, undefined, true).animations) {
    if (!NAMES[area].test(a.name)) continue;
    for (const f of a.frames) {
      const o = f.original, bat = a.name.startsWith('sBat');
      const make = solid => bat ? [batPixels(a.name, o, solid)] : jetLayers(o, false, palettes, solid).map(l => l[1]);
      const from = make(false), to = make(true);
      from.forEach((p, i) => {
        const seen = Buffer.alloc(p.length);
        for (const part of split(p, o.w, o.h, 0, 0)) {
          const q = Buffer.alloc(128), c = canonical(part.p), flip = c.flip >> 6;
          for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) {
            const X = part.dx + x, Y = part.dy + y;
            if (X < 0 || X >= o.w || Y < 0 || Y >= o.h) continue;
            seen[Y * o.w + X] = 1;
            q[(flip & 2 ? 15 - y : y) * 8 + (flip & 1 ? 7 - x : x)] = to[i][Y * o.w + X];
          }
          const key = planar(c.data).toString('hex'), tile = planar(q), old = out.get(key);
          if (old && !old.tile.equals(tile)) fail(`${a.name} and ${old.name} need different solid tiles`);
          out.set(key, { tile, name: a.name });
        }
        // Where the outline had only a gap between dots, up to two pixels lie outside the pieces: they stay clear.
        const outside = to[i].reduce((n, v, k) => n + (v && !seen[k] ? 1 : 0), 0);
        if (process.env.ALTAR_TILES) console.log(a.name, 'outside', outside, [...to[i].keys()].filter(k => to[i][k] && !seen[k]).map(k => `${k % o.w},${k / o.w | 0}`).join(' '));
        if (outside > 2) fail(`${outside} solid pixels of ${a.name} are outside its pieces`);
      });
    }
  }
  return out;
}
// chr = all CHR, first = the first 1 KB bank of the area's sprites, count = how many
function install(src, area, chr, first, count) {
  const at = b => chr.subarray(b * 1024, b * 1024 + 1024), copies = new Set(), found = new Set(), tiles = solids(src, area);
  for (let b = first; b < first + count; b++) for (let i = 0; i < 1024; i += 32) {
    const key = at(b).toString('hex', i, i + 32), t = tiles.get(key);
    if (!t) continue;
    found.add(key);
    if (t.tile.toString('hex') === key) continue;
    const to = COPIES[area][b];
    if (!to) fail(`${t.name} is in bank ${b}, which has no copy`);
    if (!copies.has(b)) {
      if (at(to).some(Boolean)) fail(`bank ${to} is in use`);
      at(b).copy(at(to)); copies.add(b);
    }
    t.tile.copy(at(to), i);
  }
  for (const [key, t] of tiles) if (!found.has(key)) fail(`no tile of ${t.name} in the ROM`);
  if (copies.size !== Object.keys(COPIES[area]).length) fail('a copy is not needed');
}
module.exports = { COPIES, solids, install };
