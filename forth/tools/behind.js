'use strict';
// A reserved tile byte marks a backdrop quarter in the packed LOOK planes.
// The decoder indexes the repeating 8x8 grid of tile/attribute pairs at DD00.
const ADDRESS = 0xDD00, SIZE = 129, MARK = 0xFF, ENABLED = 0xE3;

function floorMasks(names, looks, chr, listed) {
  const masks = Buffer.alloc(256);
  const blank = (look, q) => {
    const at = (looks[0x400 + look] & 63) * 4096 + looks[q * 256 + look] * 16;
    return at + 16 <= chr.length && chr.subarray(at, at + 16).every(b => b === 0);
  };
  const floors = listed ?? Object.fromEntries(Object.keys(names).filter(n => /^bgCaveTop/.test(n))
    .map(n => [n, [0, 1, 2, 3].reduce((mask, q) => blank(names[n], q) ? mask | (1 << q) : mask, 0)]));
  for (const [name, mask] of Object.entries(floors)) {
    const look = names[name];
    if (look === undefined || !Number.isInteger(mask) || mask < 0 || mask > 15) throw Error('invalid backdrop LOOK ' + name);
    for (let q = 0; q < 4; q++) {
      if ((mask & (1 << q)) && !blank(look, q)) throw Error('backdrop quarter has ink: ' + name + ' ' + q);
    }
    masks[look] |= mask;
  }
  return masks;
}

function packBehind(names, lookTable, masks) {
  const data = Buffer.alloc(SIZE);
  if (!masks.some(Boolean)) return data;
  if (lookTable.subarray(0, 1024).includes(MARK)) throw Error('the backdrop marker is already a LOOK tile');
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const look = names[`bgCave_${x >> 1}_${y >> 1}`], q = 2 * (y & 1) + (x & 1);
    if (look === undefined || masks[look]) throw Error('invalid backdrop pattern');
    data[8 * y + x] = lookTable[256 * q + look];
    data[64 + 8 * y + x] = lookTable[0x400 + look];
  }
  data[128] = ENABLED;
  masks.forEach((mask, look) => {
    for (let q = 0; q < 4; q++) if (mask & (1 << q)) lookTable[256 * q + look] = MARK;
  });
  return data;
}

// Apply the darkness mask after the renderer has resolved the backdrop marker.
// The generated light engines all use the same five render words.
function withLightMask(engine) {
  const change = (source, from, to) => {
    if (source.split(from).length !== 2) throw Error('light renderer changed: ' + from);
    return source.replace(from, to);
  };
  engine = engine.replace(/^CODE FETCH_TILE [^]*?^END-CODE/m,
    code => change(code, 'ready: sta TILE', 'ready: jsr LIGHT_TILE\n  sta TILE'));
  for (const name of ['LOAD_COL', 'LOAD_ROW', 'LOAD_COL2', 'LOAD_ROW2']) {
    const col = name.startsWith('LOAD_COL'), suffix = name.endsWith('2') ? '2' : '';
    const nt = (col ? 'COLNT' : 'ROWNT') + suffix;
    engine = engine.replace(new RegExp('^CODE ' + name + ' [^]*?^END-CODE', 'm'), code => {
      const loop = col ? 'loop: lda WROW' : 'loop: lda WCOL';
      code = change(code, loop, '  jsr LIGHT_' + (col ? 'COL' : 'ROW') + '_MASK\n' + loop);
      // The plain tile and marker exit both contain a resolved tile in A here.
      return code.replace(new RegExp('  sta ' + nt + ',x\\n  lda (\\$C400,y|EXBYTE)', 'g'),
        '  ora L_STRIP,x\n  sta ' + nt + ',x\n  lda $1');
    });
  }
  return change(engine, 'norow: jsr PUT_DIRTY', 'norow: jsr PUT_DIRTY\n  jsr LIGHT_PUT');
}

module.exports = { ADDRESS, SIZE, MARK, floorMasks, packBehind, withLightMask };
