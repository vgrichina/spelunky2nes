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
  assert.deepEqual(machine.capture(), before);
  run('run 2');
  assert.match(run('load mark'), /step 3/);
  assert.deepEqual(machine.capture(), before);
  const png = path.join(directory, 'test.png');
  run('shot ' + png);
  assert.equal(fs.readFileSync(png).readUInt32BE(16), 256);
  assert.equal(fs.readFileSync(png).readUInt32BE(20), 240);
  assert(performance.now() - start < 15000);
  console.log(`live directed test passed in ${Math.round(performance.now() - start)} ms`);
} finally {
  fs.rmSync(directory, { recursive: true, force: true });
}
