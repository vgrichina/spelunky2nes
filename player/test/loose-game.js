'use strict';
// AREAS=all node player/test/loose-game.js: ice that the yeti king's yell loosens, in the whole game: ICE-LOOSE and bank 125's door $DFFD beside loosen() of
// reference/area-ice.js. The test writes the list $7F46-$7F4E; cells, blocks and what still waits must be the same behind each step.
const fs = require('node:fs'), path = require('node:path'), Module = require('node:module');
const filename = path.join(__dirname, 'game.js'), text = fs.readFileSync(filename, 'utf8').replace(/^#![^\n]*\n/, '');
const end = text.indexOf("if (process.argv[2] === 'expect')");
const test = new Module(filename, module); test.filename = filename; test.paths = module.paths;
const hooks = text.slice(0, end).replace('  const on = {\n', `  const on = {\n    'ICE-LOOSE'() { s.loose?.(); }, 'MOBS-STEP'() { s.looseEnd?.(); },\n`);
if (hooks.length === end) throw Error('no place for the hooks in game.js');
test._compile(hooks + `;
const Ice = require('../../reference/area-ice');
const seen = {};
for (const scene of ['four', 'full queue', '31 blocks', '32 blocks', 'boulder', 'no ice', 'twice', 'side by side']) {
  const s = machine(), { nes } = s, ram = nes.prgRam;
  for (let k = 0; k < 26; k++) s.frame();
  ram.set([17, 0, 0, 0, 9, 0, 0], 0x1AA0); s.poke('LIFE', 40); s.set('WISH', 3);
  let warm = 0, step = 0, w = null, waited = 0, cells;
  const at = a => ram[a - 0x6000];
  s.before = () => {
    if (!s.fresh || s.byte('AREA_NUMBER') !== 2 || ++warm < 3) return;
    if (!w) {
      const kind = ram.subarray(0, 42 * 38), col = Math.max(6, Math.min(35, s.word('H_X') >> 4)), row = Math.max(4, Math.min(28, s.word('H_Y') >> 4));
      const n = scene === '31 blocks' ? 31 : scene === '32 blocks' ? 32 : 0, base = scene.endsWith('blocks') ? 0 : null;
      cells = scene === 'side by side' ? [[col - 4, row], [col - 3, row], [col - 2, row]] : [[col - 4, row], [col - 2, row + 1], [col + 2, row], [col + 4, row + 2]];
      if (scene === 'twice') cells = [cells[0], cells[1], cells[0]];
      for (const [c, r] of cells) { kind[r * 42 + c] = scene === 'no ice' && c < col - 3 ? KIND.brick : KIND.ice; kind[(r + 1) * 42 + c] = KIND.brick; }
      if (base !== null) { for (let i = 0; i < n; i++) { const c = 1 + i % 40, r = 34, o = 0x1C08 + 4 * i; kind[r * 42 + c] = KIND.empty; kind[(r + 1) * 42 + c] = KIND.brick; ram[o] = c * 16 & 255; ram[o + 1] = c * 16 >> 8; ram[o + 2] = r * 16 & 255; ram[o + 3] = r * 16 >> 8; } s.poke('H_BLOCKCOUNT', n); s.poke('LOOSE', n); for (let i = 0; i < n; i++) { ram[0x1D10 + i] = 3; ram[0x1D30 + i] = 0; ram[0x1D50 + i] = ram[0x1C08 + 4 * i]; } }
      w = { cols: 42, rows: 38, kind: kind.slice(), map: { blocks: Array(s.byte('H_BLOCKCOUNT')).fill(0) }, objects: scene === 'boulder' ? [{ type: 'boulder' }] : [], loosened: cells.map(([c, r]) => ({ c, r })),
        setKind(c, r, k) { this.kind[r * 42 + c] = k; }, spawn(type, x, y) { return { type, x, y }; } };
      ram[0x1F46] = cells.length; cells.forEach(([c, r], i) => { ram[0x1F47 + i] = c; ram[0x1F4B + i] = r; });
      if (scene === 'boulder') ram[0x1FFF] = 4;
    }
  };
  // the queue of changed cells is full for two steps, just while ICE-LOOSE runs
  let held = 0, was = -1;
  s.loose = () => { if (w && scene === 'full queue' && held < 2) { held++; was = nes.ram[s.sym.QCOUNT]; nes.ram[s.sym.QCOUNT] = 32; } };
  s.looseEnd = () => { if (was >= 0) { nes.ram[s.sym.QCOUNT] = was; was = -1; } };
  s.step = () => {
    if (!w || step >= 8) return;
    const wait = at(0x7F46), list = Array.from({ length: wait }, (_, i) => at(0x7F47 + i) + ',' + at(0x7F4B + i)).sort();
    if (step === 0) { seen[scene] = { waits: wait, blocks: s.byte('H_BLOCKCOUNT') }; }
    if (wait) waited++;
    step++;
    if (step === 1 || !wait) {
      if (!wait) { w.iceKept ||= 0; while (w.loosened.length) Ice.loosen(w); }
      for (const [c, r] of cells) if (!wait) assert.equal(ram[r * 42 + c], w.kind[r * 42 + c], scene + ': cell ' + c + ',' + r);
      if (!wait) assert.equal(s.byte('H_BLOCKCOUNT'), w.map.blocks.length, scene + ': blocks');
    }
  };
  for (let k = 0; k < 400 && step < 8; k++) s.frame();
  assert.equal(step, 8, scene + ': steps');
  assert.equal(at(0x7F46), 0, scene + ': the list is empty');
  if (scene === 'full queue') assert.equal(waited, 2, 'the full queue keeps them for two steps');
  seen[scene].stepsWaited = waited; seen[scene].kept = w.iceKept; seen[scene].blocksAfter = s.byte('H_BLOCKCOUNT');
}
console.log(seen);
`, filename);
