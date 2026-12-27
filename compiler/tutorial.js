// Packs an independently authored practice course into the normal map ABI.
'use strict';
const { KIND } = require('./kinds');
const { THING } = require('./things');
const room = require('./data/practice.json');
const COLS = 42, MAX_ROWS = 24, MAX_PROMPTS = 20;
const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const check = (ok, text) => { if (!ok) throw Error('practice room: ' + text); };

function practiceMap(looks) {
  const { map, cells, supplies, things, prompts } = room;
  const width = map[0]?.length, height = map.length;
  check(integer(width, 3, COLS) && integer(height, 3, MAX_ROWS) &&
    map.every(row => typeof row === 'string' && row.length === width), 'map must be rectangular and fit 42 by 24');
  const rows = Math.max(15, height);
  function point(name) {
    const [col, row] = room[name];
    check(integer(col, 1, width - 2) && integer(row, 1, height - 2), name + ' is outside the playable area');
    return { col, row };
  }
  const start = point('start'), back = point('back'), end = point('exit');
  const kind = new Uint8Array(COLS * rows), look = new Uint8Array(kind.length);
  const cell = (c, r) => map[r]?.[c] === undefined ? ['border', 'minesBrick'] : cells[map[r][c]] ?? [];
  const brick = (c, r) => cell(c, r)[1] === 'minesBrick' || cell(c, r)[0] === 'hardBrick';
  for (let r = 0; r < rows; r++) for (let c = 0; c < COLS; c++) {
    const index = r * COLS + c, [type, picture] = cell(c, r);
    check(Object.hasOwn(KIND, type) && typeof picture === 'string', 'unknown cell ' + map[r]?.[c]);
    // scrSetupWalls.gml:22-53. The static room uses a fixed cell hash for
    // the same two cap choices and roughly one alternate brick in ten.
    const variation = Math.imul(index + 1, 0x9e3779b1) >>> 0;
    let name = picture.replace('{x}', c & 3).replace('{y}', r & 3);
    if (picture === 'minesBrick') {
      const up = brick(c, r - 1), down = brick(c, r + 1);
      name = up ? down ? (variation % 10 === 0 ? 'sBrick2' : 'sBrick') : 'sBrickDown' :
        down ? 'sCaveUp' : 'sCaveUp2';
    } else if (picture.startsWith('bgCave_{') && brick(c, r + 1)) {
      name = variation % 3 === 0 ? 'bgCaveTop_1_0' : 'bgCaveTop_0_0';
    }
    check(!looks || Object.hasOwn(looks, name), 'missing look ' + name);
    kind[index] = KIND[type];
    look[index] = looks?.[name] ?? 0;
  }
  check(kind[back.row * COLS + back.col] === KIND.entrance, 'return needs an entrance cell');
  check(kind[end.row * COLS + end.col] === KIND.exit, 'completion needs an exit cell');
  check(integer(supplies.bombs, 0, 99) && integer(supplies.ropes, 0, 99), 'bad starting supplies');
  check(things.length <= 159, 'too many things');
  const objects = things.flatMap(([name, col, row, extra]) => {
    check(Object.hasOwn(THING, name) && THING[name] && integer(col, 1, width - 2) &&
      integer(row, 1, height - 2) && integer(extra, 0, 255), 'bad thing ' + name);
    return [THING[name], col, row, extra];
  });
  check(prompts.length <= MAX_PROMPTS, 'too many prompts');
  for (const { box: [left, top, right, bottom], lines } of prompts) {
    check(integer(left, 0, width - 1) && integer(right, left + 1, width) &&
      integer(top, 0, height - 1) && integer(bottom, top + 1, height), 'bad prompt box');
    check(lines.length >= 1 && lines.length <= 2 && lines.every(line =>
      typeof line === 'string' && /^[ -_]{1,30}$/.test(line)), 'bad prompt text');
  }
  return { cols: COLS, rows, kind, look, things: Uint8Array.of(...objects, 0), start, end, back, supplies, prompts };
}

function forthMap(looks, table) {
  const { kind, look, things, start, end, supplies, rows, prompts } = practiceMap(looks);
  const pad = (data, size) => { const bytes = new Uint8Array(size); bytes.set(data); return bytes; };
  const text = [], offsets = [];
  for (const { lines } of prompts) {
    offsets.push(text.length);
    text.push(...Buffer.from(lines.join('\x01'), 'ascii'), 0);
  }
  const names = { ROWS: rows, START_COL: start.col, START_ROW: start.row, END_COL: end.col, END_ROW: end.row,
    BOMBS: supplies.bombs, ROPES: supplies.ropes, PROMPT_COUNT: prompts.length };
  return ['DECIMAL', ...Object.entries(names).map(([name, value]) => `${value} CONSTANT PRACTICE_${name}`),
    ...table('PRACTICE_KIND', pad(kind, 1024)), ...table('PRACTICE_LOOK', pad(look, 1024)),
    ...table('PRACTICE_THINGS', pad(things, 640)), ...table('PRACTICE_BOXES', prompts.flatMap(({ box }) => box)),
    ...table('PRACTICE_TEXT_LO', offsets.map(value => value & 255)),
    ...table('PRACTICE_TEXT_HI', offsets.map(value => value >> 8)),
    ...table('PRACTICE_TEXT', text), ''].join('\n');
}

module.exports = { practiceMap, forthMap };
