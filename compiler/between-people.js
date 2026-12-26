'use strict';
const fs = require('fs'), path = require('path');
const { split, canonical } = require('./sprites-mines');
const { planar } = require('./tiles-mines');

const palettes = [[15, 0x07, 0x17, 0x27], [15, 0x2D, 0x37, 0x30],
  [15, 0x01, 0x11, 0x21], [15, 0x06, 0x16, 0x38]];
const hero = {
  '632f1d': 1, '8e5925': 1, 'c87a2c': 2, edaf38: 3,
  '4b4b4b': 5, '737373': 5, '404040': 5, ffd8b5: 6, e3a688: 6, ffffff: 7, ed1c24: 14,
};
const damsel = {
  '400000': 13, '800000': 13, c00000: 14, ff4040: 14, fff568: 15, fcff21: 15,
  c87a2c: 15, ff9519: 15, f69679: 15, e3a688: 6, ffd8b5: 6, ffffff: 7,
};
const tunnel = {
  '261410': 1, '632f1d': 2, '8e5925': 2, '001035': 9, '002681': 9, '0059a1': 10,
  '68adec': 11, ffd8b5: 7, ffffff: 7, c0c0c0: 7,
};
const spider = { '202020': 5, '404040': 5, '616161': 5, '808080': 6, c0c0c0: 7, c00000: 13, ff4040: 14 };
function writePeople(src, out) {
  const people = {}, tiles = [], backdrops = [];
  const encode = p => Buffer.concat([planar(p.subarray(0, 64)), planar(p.subarray(64))]);
  const tileId = data => {
    const found = tiles.findIndex(tile => tile.equals(data));
    return found === -1 ? tiles.push(data) - 1 : found;
  };
  function actor(name, roles, quiet = false) {
    const m = src.sprites.get(name);
    return Array.from({ length: m.n }, (_, i) => {
      const original = src.sprite(name, i);
      const w = roles === spider ? 24 : m.w;
      const im = roles === spider ? { w, h: m.h, data: Buffer.alloc(w * m.h * 4) } : original;
      if (im !== original) for (let y = 0; y < im.h; y++) for (let x = 0; x < w; x++) {
        const at = 4 * (y * original.w + Math.floor(x * original.w / w));
        original.data.copy(im.data, 4 * (y * w + x), at, at + 4);
      }
      const inks = Buffer.alloc(w * m.h).map((_, j) => {
        if (im.data[4 * j + 3] < 128) return 0;
        const ink = roles[im.data.subarray(4 * j, 4 * j + 3).toString('hex')] ?? 0;
        if (quiet && ink === 14) return 2;
        const x = j % w, outsideFace = x < 4 || x >= 12;
        if (outsideFace && ink >= 5 && ink <= 7) {
          if (roles === damsel) return 15;
          if (quiet) return ink === 5 ? 1 : 3;
        }
        return ink;
      });
      const order = roles === tunnel ? [0, 2, 1] : [0, 1, 2, 3];
      const frame = order.flatMap(pal => {
        if (roles === damsel && pal === 3) return [];
        const mask = inks.map(ink => ink >> 2 === pal ? ink & 3 : 0);
        return split(mask, w, m.h, m.ox, m.oy).map(({ p, dx, dy }) => {
          const { data, flip } = canonical(p);
          return [dy, tileId(encode(data)), pal | flip, dx];
        });
      });
      if (roles === damsel) {
        const bg = inks.map(ink => ink >> 2 === 3 ? ink & 3 : 0), ids = [];
        for (let y = 0; y < 16; y += 8) for (let x = 0; x < 16; x += 8) {
          const grid = Buffer.alloc(64);
          for (let j = 0; j < 8; j++) bg.copy(grid, j * 8, (y + j) * 16 + x, (y + j) * 16 + x + 8);
          ids.push(planar(grid).toString('hex'));
        }
        backdrops.push(ids);
      }
      return frame;
    });
  }
  for (const name of ['sRunLeft', 'sStandLeft', 'sPExit']) {
    people[name] = actor(name, hero, name === 'sPExit');
    if (name !== 'sPExit') people[name + 'Quiet'] = actor(name, hero, true);
  }
  people.sDamselWaitScene = actor('sDamselLeft', damsel);
  people.sDamselKissScene = actor('sDamselKissL', damsel);
  people.sTunnelManBetween = actor('sTunnelManLeft', tunnel);
  people.sGiantSpiderDisp = actor('sGiantSpiderDisp', spider);
  fs.writeFileSync(path.join(out, 'between-people.chr'), Buffer.concat(tiles));
  fs.writeFileSync(path.join(out, 'between-people.json'), JSON.stringify({ people, backdrops }));
}
module.exports = { palettes, writePeople };
