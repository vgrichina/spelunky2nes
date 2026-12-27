'use strict';

// LIGHT_CHECK=1 on game.js compares all decisions in the dark-room sprite list
// with the original GL_AT and GL_COVER calculations.
const assert = require('node:assert/strict');
const fs = require('node:fs');

module.exports = function lightCull(rom, file, game) {
  const light = Object.fromEntries(fs.readFileSync(file, 'latin1').trimEnd().split('\n')
    .map(line => [line.slice(5), parseInt(line, 16)]));
  const bank = 11, offset = 16 + bank * 8192;
  const ending = Buffer.from([0xae, light.GSX & 255, light.GSX >> 8, 0x60]);
  const from = light.LIT_SEEN - 0xa000;
  const filter = rom.subarray(offset + from, offset + 0x1fe8);
  const last = filter.indexOf(ending);
  assert(last >= 0 && last === filter.lastIndexOf(ending), 'find the return from LIT_SEEN');
  const finish = light.LIT_SEEN + last;
  let expected, steps = 0, slots = 0;
  const caves = new Set();

  function seen(nes, slot) {
    const read = (name, index = 0) => nes.debug.read(light[name] + index);
    const type = read('OTYPE', slot);
    if (slot === read('HELD') && !read('HELD', 1) || read('LTYPE', type)) return true;
    const point = axis => (read('O' + axis + 'L', slot) + 256 * read('O' + axis + 'H', slot) >> 2) & 255;
    let x = point('X'), y = point('Y');
    if (read('OFL', slot) & 2) {
      const centre = type === 0xe3 ? 4 : 2;
      x += centre;
      y += centre + (x > 255 ? 1 : 0);
    } else if (type === game.IT_LAMPITEM) {
      y--;
    }
    x = (x & 255) >> 1;
    y = (y & 255) >> 1;
    if (x >= 84 || y >= read('L_TILE_ROWS')) return false;
    const row = read('L_STATIC_LO', y) + 256 * read('L_STATIC_HI', y);
    if (nes.debug.read(row + read('L_BYTE_COL', x)) & read('L_BIT_COL', x)) return true;
    for (let source = 0; source < 3; source++) {
      const band = (y & read('L_ROW_MASKS', source)) | read('L_ROW_BASES', source);
      if (read('L_ROW_TAG', band) === y && x >= read('L_ROW_LO', band) && x < read('L_ROW_HI', band))
        return true;
    }
    return false;
  }

  process.on('exit', () => {
    if (steps) console.log(`Light filter matched ${slots} slots in ${steps} pictures across ${caves.size} dark caves`);
  });
  return {
    watch: [light.LIT_SEEN, finish],
    observe(nes, pc) {
      if (nes.debug.bank(pc) !== bank) return;
      const count = nes.debug.read(light.SHOWN);
      if (pc === light.LIT_SEEN) {
        steps++;
        slots += count;
        const level = nes.debug.read(game.HLEVEL);
        const seed = nes.prgRam.subarray(game.HEAD - 0x6000, game.HEAD - 0x6000 + 4).join('.');
        caves.add(level + ':' + seed);
        expected = [...nes.ram.subarray(0, count)].filter(entry => seen(nes, entry & 63));
      } else if (pc === finish) {
        assert.deepEqual([...nes.ram.subarray(0, count)], expected, 'dark-room sprite list');
      }
    },
  };
};
