'use strict';
const fs = require('fs'), path = require('path');
const { split, canonical } = require('./sprites-mines');
const { planar } = require('./tiles-mines');
const { damselOutline, damselEyes, hairNear } = require('./art-damsel');

const palettes = [[15, 0x07, 0x17, 0x27], [15, 0x2D, 0x37, 0x0F],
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
const walkingTunnel = { ...tunnel, '131313': 9, '120a08': 1, '202020': 7, '404040': 5,
  '4b4b4b': 5, '737373': 5, '808080': 7, c87a2c: 2 };
const tunnelOutline = new Set(['131313', '202020', '261410', '120a08']);
const endingDamsel = { ...damsel, '131313': 1, '120a08': 13, e3a688: 3, ffd8b5: 3, ffffff: 3,
  c87a2c: 2, ff9519: 2, f69679: 2, fff568: 3, fcff21: 15 };
const endingTunnel = { '131313': 9, '120a08': 9, '202020': 9, '404040': 10, '4b4b4b': 10, '737373': 10,
  '632f1d': 9, '8e5925': 11, '261410': 9, c87a2c: 11,
  '001035': 5, '002681': 5, '0059a1': 6, '68adec': 6, '808080': 11, ffd8b5: 11, ffffff: 11 };
const spider = { '202020': 5, '404040': 5, '616161': 5, '808080': 6, c0c0c0: 7, c00000: 13, ff4040: 14 };
function writePeople(src, out) {
  const people = {}, tiles = [], backdrops = [];
  const encode = p => Buffer.concat([planar(p.subarray(0, 64)), planar(p.subarray(64))]);
  const tileId = data => {
    const found = tiles.findIndex(tile => tile.equals(data));
    return found === -1 ? tiles.push(data) - 1 : found;
  };
  function actor(name, roles, { quiet = false, backdrop = false, shade = false, fit = 8 } = {}) {
    const m = src.sprites.get(name);
    return Array.from({ length: m.n }, (_, i) => {
      const original = src.sprite(name, i);
      const w = roles === spider ? 24 : m.w;
      const im = roles === spider ? { w, h: m.h, data: Buffer.alloc(w * m.h * 4) } : original;
      if (im !== original) for (let y = 0; y < im.h; y++) for (let x = 0; x < w; x++) {
        const at = 4 * (y * original.w + Math.floor(x * original.w / w));
        original.data.copy(im.data, 4 * (y * w + x), at, at + 4);
      }
      const dark = roles === damsel || roles === endingDamsel ? damselOutline(im) : null;
      const eyes = new Set(dark ? damselEyes(im, dark.inside) : []);
      const inks = Buffer.alloc(w * m.h).map((_, j) => {
        if (im.data[4 * j + 3] < 128 || dark?.rim.has(j)) return 0;
        if (eyes.has(j)) return roles === endingDamsel ? 1 : 7;
        if (dark?.inside.has(j)) return hairNear(im,j) ? 15 : roles === endingDamsel ? 3 : 6;
        const colour = im.data.subarray(4 * j, 4 * j + 3).toString('hex');
        // The transition's neutral row reserves its third ink for dark hair.
        const ink = roles === walkingTunnel && tunnelOutline.has(colour) ? 7 : roles[colour] === 7 ? 6 : roles[colour] ?? 0;
        if (quiet && ink === 14) return 2;
        const x = j % w, outsideFace = x < 4 || x >= 12;
        if (shade && !outsideFace && (colour === 'c87a2c' || colour === 'ff9519')) return 3;
        if (outsideFace && ink >= 5 && ink <= 7) {
          if (roles === damsel) return 15;
          if (quiet) return ink === 5 ? 1 : 3;
        }
        return ink;
      });
      const order = roles === tunnel ? [0, 2, 1] : [0, 1, 2, 3];
      const pieces = order.flatMap(pal => {
        if (backdrop && pal === 3) return [];
        const mask = inks.map(ink => ink >> 2 === pal ? ink & 3 : 0);
        return split(mask, w, m.h, m.ox, m.oy).map(({ p, dx, dy }) => ({ p, dx, dy, pal }));
      });
      // Keep the heavily inked pieces when other actors need the same lines.
      for (const y of [...new Set(pieces.map(p => p.dy))].sort((a,b) => a-b)) {
        const onLine = pieces.filter(p => p.dy <= y && y < p.dy + 16);
        const ink = p => p.p.reduce((n, v) => n + Number(!!v), 0);
        onLine.sort((a,b) => ink(a) - ink(b));
        for (const piece of onLine.slice(0, Math.max(0, onLine.length-fit))) pieces.splice(pieces.indexOf(piece),1);
      }
      const frame = pieces.map(({ p, dx, dy, pal }) => {
        const { data, flip } = canonical(p);
        return [dy, tileId(encode(data)), pal | flip, dx];
      });
      if (backdrop) {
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
    people[name] = actor(name, hero, { quiet: name === 'sPExit' });
    if (name !== 'sPExit') people[name + 'Quiet'] = actor(name, hero, { quiet: true });
  }
  people.sDamselWaitScene = actor('sDamselLeft', damsel, { backdrop: true });
  people.sDamselKissScene = actor('sDamselKissL', damsel, { backdrop: true });
  people.sDamselLeft = actor('sDamselLeft', damsel, { shade: true });
  people.sDamselStandScene = actor('sDamselLeft', damsel, { fit: 3 });
  people.sDamselStandQuiet = actor('sDamselLeft', damsel, { fit: 2 });
  people.sDamselLeftIco = actor('sDamselLeftIco', damsel, { shade: true });
  people.sStandLeftIco = actor('sStandLeftIco', hero, { quiet: true });
  people.sStandLeftPartner = actor('sStandLeft', hero, { quiet: true, fit: 2 });
  people.sPKissL = actor('sPKissL', hero, { quiet: true, fit: 2 });
  people.sDamselRunL = actor('sDamselRunL', damsel, { fit: 3 });
  people.sDamselRunQuiet = actor('sDamselRunL', damsel, { fit: 2 });
  people.sDamselExit = actor('sDamselExit', damsel, { fit: 2 });
  for (const name of ['sTunnelLeft', 'sTunnelRunL', 'sTunnelExit']) people[name] = actor(name, walkingTunnel, { fit: 3 });
  for (const [roles, names] of [
    [endingDamsel, ['sDamselLeft','sDamselRunL','sDamselFallL','sDamselStunL','sDamselDieLR']],
    [endingTunnel, ['sTunnelLeft','sTunnelRunL','sTunnelFallL','sTunnelStunL','sTunnelDieLR']],
  ]) for (const name of names) people[name + 'Ending'] = actor(name, roles);
  people.sTunnelManBetween = actor('sTunnelManLeft', tunnel);
  people.sGiantSpiderDisp = actor('sGiantSpiderDisp', spider);
  fs.writeFileSync(path.join(out, 'between-people.chr'), Buffer.concat(tiles));
  fs.writeFileSync(path.join(out, 'between-people.json'), JSON.stringify({ people, backdrops }));
}
module.exports = { palettes, writePeople };
