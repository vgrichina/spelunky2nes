'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// Level 16: the two pages of sprites that the game draws, for compiler/game-areas.js. They have the mines' numbers, but Olmec's art has his own order and
// lacks what never comes to him. So each picture is looked up by its name. The damsel, who may be carried in, brings her tiles along;
// the rest (see NEVER) stays empty.
const G = require('./game-bank');
const NEVER = /^s(FakeBones|Skeleton|Shop(?!ping)|GiantSpider|Ghost|Boulder|GiantTikiHead|KaliHead|GTHHole|Scarab)|^s(?:CrateOpen|LockedChestOpen|GoldBars?Draw)$/, WINDOWS = 4, WINDOW = 1024;
// mines, own: { file: name => bytes, sprites: sprites.json }; old: the mines' two pages of withGuests, or pages as they are in the mines' art, { frames, page }; first: the first unused window after the area art
function pages(mines, own, old, first, spare = []) {
  const position = w => spare[w]?.bank ?? first + w - spare.length;
  const offset = w => spare[w]?.pairs ?? 0;
  const cache = new Map(), page = (from, p) => { const key = `${from === own} ${p}`; if (!cache.has(key)) cache.set(key, { frames: from.file(`frames${p ? '-' + p : ''}.bin`), ...G.windowTables(from.file, p ? '-' + p : '') }); return cache.get(key); };
  const take = (from, p, f) => { const t = page(from, p), a = t.frames.readUInt16LE(1 + 2 * f); return { bytes: Buffer.from(t.frames.subarray(a, a + 1 + 4 * t.frames[a])), banks: t.banks[f], slots: t.slots[f], masks: t.masks[f] }; };
  const tiles = Buffer.concat(G.SPRITE_TILES.map(p => mines.file(`schr${p}.bin`))), chr = Buffer.alloc(WINDOWS * WINDOW), windows = Array.from({ length: WINDOWS }, () => new Map()), empty = new Set(), moved = new Map();
  // Her picture with tiles in one of the new windows, slot 7. Those of the mines' fixed tiles (window 255) get a window too
  function damsel(f) {
    const at = t => f.banks === 255 ? ((t & 1) * 4 + (t >> 6)) * WINDOW + (t & 0x3E) * 16 : f.banks * WINDOW + (t & 0x3E) * 16;
    const data = Array.from({ length: f.bytes[0] }, (_, k) => tiles.subarray(at(f.bytes[2 + 4 * k]), at(f.bytes[2 + 4 * k]) + 32).toString('latin1'));
    const w = windows.findIndex((m, i) => offset(i) + new Set([...m.keys(), ...data]).size <= 32); if (w < 0) throw Error('olmec-pages: no room for the damsel');
    data.forEach((d, k) => { const m = windows[w]; if (!m.has(d)) { m.set(d, m.size); chr.write(d, w * WINDOW + m.get(d) * 32, 'latin1'); } f.bytes[2 + 4 * k] = 0xC1 | (offset(w) + m.get(d)) << 1; });
    return { bytes: f.bytes, banks: position(w), slots: 7, masks: 0 };
  }
  const names = new Map();
  for (const [name, s] of Object.entries(mines.sprites)) s.frames.forEach((f, i) => { const key = s.page + ':' + f; if (!names.has(key) || !own.sprites[names.get(key)[0]]) names.set(key, [name, i]); });
  // hers first and in one order, so that her tiles lie the same for whoever asks
  for (const [key, [name]] of names) if (/^sDamsel/.test(name) && !own.sprites[name]) moved.set(key, damsel(take(mines, ...key.split(':').map(Number))));
  const one = key => {
    const [name, i] = (G.ONLY_ICE[key] ? [G.ONLY_ICE[key], 0] : names.get(key)) ?? (() => { throw Error('olmec-pages: no name for ' + key); })(), s = own.sprites[name];
    if (s) return take(own, s.page, s.frames[i]);
    if (/^sDamsel/.test(name)) return moved.get(key);
    if (!NEVER.test(name)) throw Error('olmec-pages: not in his art: ' + name);
    empty.add(name); return { bytes: Buffer.from([0]), banks: 255, slots: 255, masks: 0 };
  };
  const out = old.map((o, second) => {
    const n = o.frames[0], keys = Array(n);
    const { page = second ? null : 0 } = o;
    if (page !== null) for (let f = 0; f < n; f++) if (names.has(page + ':' + f)) keys[f] = page + ':' + f;
    for (const [key, at] of Object.entries(o.at ?? {})) keys[at] = key;
    const list = keys.map(k => k === 'rope2' ? G.ropeFrame(own.file) : one(k));
    const head = Buffer.alloc(1 + 2 * n); head[0] = n; const parts = [head], seen = new Map(); let a = head.length;
    list.forEach((f, i) => { const k = f.bytes.toString('latin1'); if (!seen.has(k)) { seen.set(k, a); parts.push(f.bytes); a += f.bytes.length; } head.writeUInt16LE(seen.get(k), 1 + 2 * i); });
    const colourOrigins = keys.map(key => {
      const found = names.get(key);
      const sprite = found && own.sprites[found[0]];
      return sprite ? sprite.page + ':' + sprite.frames[found[1]] : key;
    });
    return { frames: Buffer.concat(parts), colourOrigins, colourImports: keys.map(k => moved.has(k)), at: o.at, reach: o.reach, windows: Object.fromEntries(['banks', 'slots', 'masks'].map(k => [k, list.map(f => f[k])])) };
  });
  return { pages: out, chr, empty: [...empty], used: windows.map(m => m.size), position, offset };
}
function install(mines, own, old, tiles, layout) {
  // Pack the guest into free pairs at the end of partially filled windows,
  // then append any additional windows she needs.
  const spare = layout.physicalBanks.filter(b => b.pairs <= 24).sort((a, b) => a.pairs - b.pairs);
  const art = pages(mines, own, old, layout.bankCount, spare);
  const count = Math.max(layout.bankCount, ...art.used.map((n, w) => n ? art.position(w) + 1 : 0));
  const chr = Buffer.alloc(count * WINDOW);
  tiles.copy(chr, 0, 0, layout.bankCount * WINDOW);
  art.used.forEach((n, w) => {
    if (n) art.chr.copy(chr, art.position(w) * WINDOW + art.offset(w) * 32, w * WINDOW, w * WINDOW + n * 32);
  });
  return { ...art, chr };
}
module.exports = { pages, install };
