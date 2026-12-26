'use strict';
const { hudText } = require('./mine-colours');

// Hand-drawn HUD glyphs. Each row is one byte wide, in NES colour indices.
const glyphs = {
  EYE:    '00333000 03333300 33222330 32111230 32313230 03333300 00333000 00030000',
  BLINK:  '00333000 03333300 33222330 32111230 33333330 03333300 00333000 00030000',
  ANKH:   '00333000 03222300 03202300 00333000 33333330 00030000 00030000 00030000',
  CROWN:  '00000000 30030030 33030330 33333330 32222230 32323230 33333330 00000000',
  CUP0:   '00000000 03333300 33232330 33333330 30303030 03333300 00333000 00000000',
  CUP1:   '00000000 03333300 33232330 33333330 30303030 03323300 00333000 00000000',
  CUP2:   '00000000 03333300 33232330 33333330 30222030 03323300 00333000 00000000',
  CUP3:   '00000000 03333300 33232330 33222330 30222030 03323300 00333000 00000000',
  CUP4:   '00000000 03333300 32222230 33222330 30222030 03323300 00333000 00000000',
  GLASSES:'00000000 00000000 33303330 30232030 30303030 33303330 00000000 00000000',
  GLOVES: '00303000 03233300 03232230 33222230 32222230 03322300 00333300 00333300',
  MITT:   '00333000 03222300 03212230 33212230 32222230 03222300 00333000 00000000',
  SPRING: '03000000 03300000 03233300 03333330 00303000 03030000 00303000 03333300',
  SPIKES: '00300000 00330000 00323330 03333333 03333333 03030300 03030300 00000000',
  CAPE:   '00333000 00303000 03222300 03222300 03222230 32222230 32223230 03330330',
  JET:    '03303300 32232230 32323230 32323230 32232230 03303300 03003000 01001000',
  COMPASS:'00333000 03323300 33202330 32022330 32220330 03333300 00333000 00000000',
  CHUTE:  '00333000 03333300 33232330 33333330 03000300 00303000 00030000 00333000',
};
const gear = Object.fromEntries(Object.keys(glyphs).map((name, i) => [name, 0xE8 + i]));
const ammo = [0xFA, 0xFB, 0xFC, 0xFD, 0xFE, 0xFF, 0xD0, 0xD1, 0xD4, 0xD5, 0xD7];
const numerals = [
  '111 101 101 101 111', '010 110 010 010 111', '110 001 111 100 111',
  '110 001 011 001 110', '101 101 111 001 001', '111 100 110 001 110',
  '011 100 110 101 010', '111 001 010 010 010', '010 101 010 101 010',
  '010 101 011 001 110', '000 010 111 010 000',
];
const arrow = ['0030', '0330', '3030', '0300', '3000', '3300', '3300', '0000'];
const role = Object.fromEntries(Object.keys(gear).map(name => [name,
  /^(GLOVES|SPRING|EYE|BLINK)$/.test(name) ? 1 :
  /^(CAPE|CUP[1-4])$/.test(name) ? 2 : /^(JET|CROWN|ANKH|CHUTE|MITT)$/.test(name) ? 3 : 0
]));
const rolePalette = (which, mine, jungle) => [mine ? hudText : 2, jungle ? 0 : mine ? 1 : 2, 3, 1][which];

function pack(hud, icons) {
  const put = (tile, rows) => {
    const at = tile * 16;
    if (hud.subarray(at, at + 16).some(Boolean)) throw Error('Gear HUD tile already in use: ' + tile.toString(16));
    // The old icon sheet also gave some entirely transparent quadrants their own tile.
    for (const icon of Object.values(icons)) icon.tiles = icon.tiles.map(t => t === tile ? 0x20 : t);
    rows.forEach((row, y) => {
      for (const dot of row) {
        hud[at + y] = hud[at + y] * 2 + (dot & 1);
        hud[at + y + 8] = hud[at + y + 8] * 2 + (dot >> 1);
      }
    });
  };
  for (const [name, rows] of Object.entries(glyphs)) put(gear[name], rows.split(' '));
  numerals.forEach((digit, i) => {
    const rows = ['000', ...digit.split(' '), '000', '000'];
    put(ammo[i], arrow.map((shape, y) => shape + '0' + rows[y].replaceAll('1', '3')));
  });
}

function forth(table8, icons) {
  return [
    ...Object.entries(gear).map(([name, tile]) => tile + ' CONSTANT HUD_' + name),
    ...table8('HUD_AMMO', ammo),
    ...table8('HUD_ROLES', roles),
    ...table8('HUD_COLOURS', [false, true, false].flatMap((mine, i) =>
      [0, 1, 2, 3].map(which => rolePalette(which, mine, i === 2)))),
    ...table8('HUD_STICKY', icons.sStickyBombIcon.tiles),
  ];
}

const roles = Object.values(role);
const tileRole = tile => roles[tile - gear.EYE] ?? 0;
module.exports = { gear, ammo, tileRole, rolePalette, pack, forth };
