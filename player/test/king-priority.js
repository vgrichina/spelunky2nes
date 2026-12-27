'use strict';

// Model the PPU order after the ice renderer balances the king and nearby yetis.
function order(pieces, phase) {
  const actors = new Map();
  for (const p of pieces) if (p.species === 'yeti' || p.species === 'yetiKing') {
    const group = actors.get(p.actor) ?? [];
    group.push(p);
    actors.set(p.actor, group);
  }
  const groups = [...actors.values()].filter(g => g.length === (g[0].species === 'yetiKing' ? 8 : 2)).slice(0, 8);
  const king = groups.find(g => g[0].species === 'yetiKing');
  if (!king) return pieces;
  const waist = king[3].top;
  const nearby = groups.filter(g => g[0].species === 'yeti' && Math.abs(g[0].top-waist) < 16);
  if (nearby.length < 2) return pieces;
  const lower = king.filter((_,i)=>i&1);
  const group = [...lower, ...nearby.flat()].sort((a, b) => a.index-b.index);
  const first = new Set(lower.slice(2*phase,2*phase+2));
  for (const g of nearby) first.add(g[phase]);
  const sorted = pieces.slice();
  const prefix = nearby.length+2;
  const holes = group.slice(0,prefix).filter(p=>!first.has(p));
  for (const [i,p] of group.slice(prefix).filter(p=>first.has(p)).entries()) {
    const to = holes[i].index;
    sorted[p.index] = sorted[to];
    sorted[to] = p;
  }
  return sorted;
}

function draw(p, out, colours, partsOf, dotsOf) {
  const ordered = [];
  let used = p.hudHeart ? 2 : 0;
  for (const [actor, sprite] of p.sprites.entries()) {
    const { species, page, frame, flip, x, y } = sprite;
    const sx = x-p.x, sy = y-p.y+23;
    const dots = dotsOf(page, frame, flip);
    for (const [piece, [dy,,,dx]] of partsOf(page, frame).entries()) {
      const top = sy+(dy<<24>>24);
      const left = sx+(flip ? -8-(dx<<24>>24) : dx<<24>>24);
      if (top < 23 || top >= 215 || left < 0 || left >= 256) continue;
      if (++used > 64) break;
      ordered.push({ actor, species, sx, sy, top, dots, piece, index: ordered.length });
    }
  }
  const pieces = order(ordered, p.kingPhase);
  const rows = new Uint8Array(256);
  const accepted = pieces.map(part => {
    let mask = 0;
    for (let i = 0; i < 16; i++) if (++rows[part.top+1+i] <= 8) mask |= 1<<i;
    return mask;
  });
  for (let n = pieces.length-1; n >= 0; n--) {
    const { sx, sy, top, dots, piece } = pieces[n];
    const mask = accepted[n];
    for (let i = 0; i < dots.length; i += 6) {
      if (dots[i+5] !== piece) continue;
      const x = sx+dots[i], y = sy+dots[i+1]+1;
      if (x >= 8 && x < 256 && (mask & (1<<(y-top-1)))) out[y*256+x] = colours[dots[i+2]];
    }
  }
  return used > 64 || accepted.some(mask => mask !== 0xffff);
}

module.exports = { order, draw };
