'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Machine } = require('./live-machine');

const start = performance.now();
const machine = new Machine('directed-test');
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'nes-live-'));
machine.directory = directory;
try {
  const run = command => machine.execute(command);
  assert.match(run('pause'), /step 0/);
  if (machine.meta.olmecBank !== undefined) {
    const initial = machine.capture();
    assert.match(run('level 2 16'), /seed 2, level 16/);
    for (let i = 0; i < 8; i++) assert.match(run(`: DEF${i} ${i} ;`), /ok/);
    assert.match(run(': SQ DUP * ; 12 SQ .'), /\. 144/);
    assert.match(run('run 2'), /2 steps/);
    assert.match(run('13 SQ .'), /\. 169/);
    machine.restore(initial);
  }
  assert.match(run('level 7 1'), /seed 7, level 1/);
  assert.match(run('peek HP'), /= 4$/);
  assert.match(run('1 2 + .'), /\. 3/);
  assert.match(run(': TWICE DUP + ;'), /ok/);
  assert.match(run('19 TWICE .'), /\. 38/);
  assert.match(run('NO-SUCH-WORD'), /NO-SUCH-WORD \?/);
  assert.match(run('HP @ .'), /\. 4/);
  assert.match(run('poke HP 5'), /= 5$/);
  assert.match(run('peek HP'), /= 5$/);
  const slot = +run('spawn bat 160 160').match(/slot (\d+)/)[1];
  assert.match(run('peek OBJ ' + slot), /= 2$/);
  assert.match(run('put 144 128'), /144, 128/);
  assert.match(run('give spring'), /spring/);
  assert.match(run('pad RIGHT+A 3'), /3 steps/);
  run('save mark');
  const before = machine.capture();
  assert.match(run('cycles CAMERA'), /^\d+ cycles$/);
  assert.match(run('cycles 1 2 + .'), /cycles \(includes prompt\).*\n.*\. 3/s);
  assert.throws(() => run('cycles NOSUCH'), /NOSUCH \?/);
  assert.throws(() => run('cycles GAME-STEP'), /GAME-STEP \?/);
  assert.deepEqual(machine.capture(), before);
  run('run 2');
  assert.match(run('load mark'), /step 3/);
  assert.deepEqual(machine.capture(), before);
  const png = path.join(directory, 'test.png');
  run('shot ' + png);
  assert.equal(fs.readFileSync(png).readUInt32BE(16), 256);
  assert.equal(fs.readFileSync(png).readUInt32BE(20), 240);

  run('level 7 1');
  assert.match(run('ref 2'), /reference matches through step 2/);
  run('ref off');
  run('watch X');
  assert.match(run('pad RIGHT 3'), /changed .* bank \d+:\$[\dA-F]+/);
  run('save watch');
  const watched = machine.capture();
  run('run 1');
  run('load watch');
  assert.deepEqual(machine.capture(), watched);
  run('run 1');

  run('level 7 1');
  run('run 1');
  run('save jump');
  const file = path.join(directory, 'jump.fth');
  // a long word is replaced where it is, a short one gets a far jump to the spare bank
  for (const [word, where] of [['SHOW-CREATURES', /in place/], ['CAMERA', /in bank \d+/]]) {
    run('load jump');
    fs.writeFileSync(file, `: ${word} 9 H_HP ! ;\n`);
    assert.match(run(`use ${file} ${word}`), where);
    assert.match(run('ref 1'), /step 2: hero.hp ROM 9, JS 4/);
    assert.match(run('undo'), /undone/);
  }

  run('load jump');
  run('give spring');
  run('save spring');
  run('pad A 1');
  const baselineJump = machine.read(machine.constants.H_VY, 2);
  run('load spring');
  fs.writeFileSync(file, `CODE H_GEAR_SPRING
  .rep 40
  nop
  .end
  jsr H_ABSVX
  lda H_AY+1
  sec
  sbc #1
  sta H_AY+1
  rts
END-CODE
`);
  assert.match(run(`use ${file} H_GEAR_SPRING`), /in bank \d+/);
  run('save far');
  run('pad A 1');
  assert(machine.read(machine.constants.H_VY, 2) > baselineJump);
  run('undo');
  run('load far');
  run('pad A 1');
  assert(machine.read(machine.constants.H_VY, 2) > baselineJump);
  run('undo');
  assert.throws(() => run(`use ${file} NMI`), /runs in NMI or IRQ/);
  assert.throws(() => run(`use ${file} DUP`), /Inlined words/);
  run('level 7 1');
  const bat = +run('spawn bat 160 160').match(/slot (\d+)/)[1];
  run(`watch OYL ${bat}`);
  assert.match(run('run 6'), /changed 160 → 159 at step 3, \w+ bank 15:/);
  run('level 7 5');
  assert.match(run('ref 1'), /reference matches through step 1/);
  assert(performance.now() - start < 15000);
  console.log(`live directed test passed in ${Math.round(performance.now() - start)} ms`);
} finally {
  fs.rmSync(directory, { recursive: true, force: true });
}
