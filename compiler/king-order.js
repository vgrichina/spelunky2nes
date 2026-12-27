'use strict';

// A row lists pairs of 8x16 pieces to swap for the number of nearby yetis,
// the king's place among them, and the parity of the game step.
function kingOrder(source) {
  const bases = [0, 0];
  const lows = [], highs = [], rows = [];
  for (let yetis = 2; yetis <= 7; yetis++) {
    bases.push(lows.length);
    for (let king = 0; king <= yetis; king++) for (let phase = 0; phase < 2; phase++) {
      const pieces = [];
      for (let group = 0; group <= yetis; group++) {
        const positions = group === king ? [1, 3, 5, 7] : [0, 1];
        positions.forEach((position, i) => pieces.push({
          piece: group + 8 * position,
          first: (group === king ? i >> 1 : i) === phase
        }));
      }
      const prefix = yetis + 2;
      const holes = pieces.slice(0, prefix).filter(p => !p.first);
      const label = 'row' + lows.length;
      lows.push('<' + label);
      highs.push('>' + label);
      const swaps = pieces.slice(prefix).filter(p => p.first).flatMap((p, i) => [holes[i].piece, p.piece]);
      rows.push(label + ': .byte ' + [...swaps, 255].join(' '));
    }
  }
  return source.replace('ORDER_TABLES', [
    'order_base: .byte ' + bases.join(' '),
    'order_lo: .byte ' + lows.join(' '),
    'order_hi: .byte ' + highs.join(' '),
    ...rows
  ].join('\n'));
}

module.exports = { kingOrder };
