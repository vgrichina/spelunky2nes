'use strict';   // build.js [GAME]: pong or tracker; without a name, the same as last time
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
process.chdir(require('node:path').join(__dirname, '..'));
fs.mkdirSync('build', { recursive: true });
if (process.argv[2]) { fs.accessSync(`examples/${process.argv[2]}.fth`); fs.writeFileSync('build/game', process.argv[2] + '\n'); }
const game = require('./game'), image = require('./image');
const { rom, words, labels, tiles, places } = image();
fs.writeFileSync('build/forth.inc', rom);
const font = fs.readFileSync('src/font.chr');        // plane by plane, 8 bytes each
for (const n in tiles) tiles[n].forEach((b, i) => { font[n * 16 + (i & 1) * 8 + (i >> 1)] = b; });
fs.writeFileSync('build/font.chr', font);
const run = (program, args) => execFileSync(program, args, { stdio: 'inherit' });
run('rgbasm', ['-D', 'PAD_DRIVER=0', '-o', `build/${game}.o`, 'src/vm.asm']);
run('rgblink', ['-n', `build/${game}.sym`, '-o', `build/${game}.gbc`, `build/${game}.o`]);
run('rgbfix', ['-C', '-v', '-p', '0xFF', '-m', 'MBC5', '-t', ('FORTH' + game.toUpperCase()).slice(0, 11), '-n', '0', `build/${game}.gbc`]);
// What is on the cartridge: tools/patch.js finds the changes against it.
const at = Object.fromEntries(fs.readFileSync(`build/${game}.sym`, 'utf8').split('\n').map(l => l.match(/^\w+:(\w+) (\S+)$/)).filter(Boolean).map(m => [m[2], parseInt(m[1], 16)]));
const used = Object.fromEntries([...labels].filter(([, label]) => at[label] !== undefined).map(([, label]) => [label, at[label]]));
for (const name in at) if (/^(P_\w+|lineBuffer|fault|dataSP|sprites|DictionaryImage|LastEntry|PushDE|PopDE|PopTwo|MapAddress|VideoByte|VideoWindow)$/.test(name)) used[name] = at[name];   // what CODE words may call
if (at.TableEnd > 0xCC00) throw Error('too many words for the table');
fs.writeFileSync('build/cart.json', JSON.stringify({ words, at: used, tiles, places, table: at.TableEnd, live: {}, pinned: [] }, null, 1));
console.log(`${game}: ${at.GameEnd - at.GameStart} of 16384 bytes in the ROM, ${(at.TableEnd - at.TableStart) / 3} of 256 words; 24 KB free for live changes`);
