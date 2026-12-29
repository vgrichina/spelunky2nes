'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// Which spikes are red: objects/oEnemy.gml 173, oDamsel.gml 147, oPlayer1.gml 1961-1982. The reference has no picture for it, so this
// looks at its questions for deadly cells, for game.js and game-areas.js. mark(cell) is called for a cell that turns red.
// Of several spikes that touch him the original takes any; the ROM takes the one under the point that was asked for, and for the hero
// the first of those under his middle, his left and his right side, below before above.
const LETHAL = require('../../reference/hero-map').LETHAL;
const BLOODLESS = new Set(['skeleton', 'vampire', 'tombLord', 'scarab', 'deadFish']);
function watch(w, mark) {
  const map = w.map, point = map.point, hit = map.hit, asked = (o, x, y) => {
    const [dx, dy] = o.type === 'damsel' ? [0, 6] : o.type === 'giantSpider' ? [16, 32] : [8, 16];
    return o.x + dx === x && o.y + dy === y && o.vy > 512 && !BLOODLESS.has(o.type);
  };
  const cell = (x, y) => (y >> 4) * w.cols + (x >> 4), hero = () => {
    const h = w.hero;
    for (const dy of [7, -4]) for (const dx of [0, -4, 3]) if (point.call(map, h.x + dx, h.y + dy, LETHAL)) return mark(cell(h.x + dx, h.y + dy));
  };
  map.point = function (x, y, what, ...rest) {
    const yes = point.call(this, x, y, what, ...rest);
    if (yes && what === LETHAL && w.objects.some(o => !o.dead && asked(o, x, y))) mark(cell(x, y));
    return yes;
  };
  map.hit = function (x, y, wide, high, what, ...rest) {
    const yes = hit.call(this, x, y, wide, high, what, ...rest);
    if (yes && what === LETHAL && wide === 8 && high === 12 && x === w.hero.x - 4 && y === w.hero.y - 4) hero();
    return yes;
  };
  // at the end of each step: one who has died of something else has fallen into them
  return () => { const h = w.hero; if (h.dead && h.vy > 0 && (h.fallTimer > 4 || h.stunned) && hit.call(map, h.x - 4, h.y - 4, 8, 12, LETHAL)) hero(); };
}
module.exports = { watch };
