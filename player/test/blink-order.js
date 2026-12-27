'use strict';

const ACTOR = 2, BACKGROUND = 3;

// Model scanline admission from the offered geometry and the step number.
// Every offer's tops are in OAM coordinates, one less than the first line.
function blinkOrder(whole, offers, phase) {
  const lines = new Uint8Array(256), allowed = new Set();
  function add(tops, amount) {
    let fits = true;
    for (const top of tops) {
      for (let y = top; y < Math.min(239, top + 16); y++) {
        lines[y] += amount;
        if (lines[y] > 8) fits = false;
      }
    }
    return fits;
  }
  add(whole, 1);
  for (const priority of [ACTOR, BACKGROUND]) {
    const group = offers.filter(offer => offer.priority === priority);
    if (!group.length) continue;
    const start = (phase & 65535) % group.length;
    for (let i = 0; i < group.length; i++) {
      const offer = group[(start + i) % group.length];
      if (add(offer.tops, 1)) allowed.add(offer);
      else add(offer.tops, -1);
    }
  }
  return allowed;
}

module.exports = { ACTOR, BACKGROUND, blinkOrder };
