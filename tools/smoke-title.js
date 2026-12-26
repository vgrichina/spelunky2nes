'use strict';
// From power-on with START now and then: notice, title and more must come. Part of tools/smoke.sh.
const fs = require('fs'), path = require('path'), createNes = require('../player/nes'), crypto = require('crypto');
const nes = createNes(fs.readFileSync(path.join(__dirname, '../build/mines.nes'))), seen = new Set(), end = Date.now() + 1000 * (Number(process.env.SMOKE) || 9);
let frames = 0, lit = 0;
for (; frames < 1500 && Date.now() < end; frames++) {
  nes.pad = frames % 200 > 190 ? 0x10 : 0; nes.frame();
  if (frames % 20 === 0) { const first = nes.screen[0]; lit = Math.max(lit, nes.screen.reduce((n, v) => n + (v !== first), 0)); seen.add(crypto.createHash('sha1').update(Buffer.from(Uint16Array.from(nes.screen).buffer)).digest('hex')); }
}
const good = seen.size >= 3 && lit > 1000;
console.log(`${good ? 'ok  ' : 'FAIL'} ${frames} pictures from power-on, ${seen.size} different ones, ${lit} dots drawn at most`);
process.exitCode = good ? 0 : 1;
