'use strict';
// patch.js [FORTH [DEFINITIONS]]: compiles the game again and gives the messages that bring the running game up to date, as JSON.
// A changed word goes into free RAM and its place in the table (see image.js) then leads there. FORTH, if given, is run once at the end.
// RAM for changes: code in banks 1 to 6 at D000 (bank 7 is a song's); at CC00, which every bank can see, only what needs it: tables, texts that a word
// passes on, CODE words that change the bank themselves, and the CODE words that read texts.
const fs = require('node:fs'), { execFileSync } = require('node:child_process');
process.chdir(require('node:path').join(__dirname, '..'));
const PART = 48;                                             // bytes in a message: 64 arrive, 96 did not
const LINE = 0xC800, AREAS = [{ bank: 0, from: 0xCC00, to: 0xD000 }, ...[1, 2, 3, 4, 5, 6].map(bank => ({ bank, from: 0xD000, to: 0xE000 }))];
const old = JSON.parse(fs.readFileSync(fs.existsSync('build/live.json') ? 'build/live.json' : 'build/cart.json')), [line, session] = process.argv.slice(2);
const stop = error => { console.log(JSON.stringify({ error })); process.exit(0); };
let now;
try { now = require('./image')(old.places, (session ?? '') + '\n' + (line ? `: RUN-ONCE NEW-REPLY ${line}\n;` : '')); } catch (e) { stop(e.message); }
const label = n => now.labels.get(n), isData = n => now.data.includes(n), isAsm = n => now.asm.includes(n), names = Object.keys(now.words);
const differs = names.filter(n => now.words[n] !== old.words[n]), moved = differs.filter(isData).map(label);
const changed = names.filter(n => differs.includes(n) || moved.some(l => new RegExp(`\\b${l}\\b`).test(now.words[n])));

// --- where everything goes ---
const size = text => text.split('\n').reduce((n, l) => {
  const m = l.match(/^(?:\w+:)?\s*(db|dw|jp) (.*)$/); return n + (!m ? 0 : m[1] === 'jp' ? 3 : m[2].split(',').length * (m[1] === 'dw' ? 2 : 1));
}, 0);
const live = { ...old.live }, pinned = [...old.pinned], at = { ...old.at }, placed = {}; let table = old.table;
const room = (bytes, areas) => {                             // the first gap that is long enough; old versions count until the update is over
  const used = [...Object.values(old.live), ...Object.values(placed), ...pinned];
  for (const { bank, from, to } of areas) {
    let a = from;
    for (const u of used.filter(u => u.bank === bank).sort((x, y) => x.address - y.address)) { if (u.address - a >= bytes) break; a = Math.max(a, u.address + u.size); }
    if (a + bytes <= to) return { bank, address: a, size: bytes };
  }
  stop('no room left for live changes: write the cartridge with flash.sh');
};
const readers = new Set(['LETTERS', 'TYPE']);
const passesText = n => now.bodies[n].some((t, i, all) => t.startsWith('S" ') && !readers.has(all[i + 1]));
const everywhere = n => isData(n) || (isAsm(n) ? readers.has(n) || now.words[n].includes('$FF70') : passesText(n));
const never = new Set();                                     // words that wait for messages are still running when one comes: their old code stays
for (let more = true; more;) { more = false; for (const n of names) if (!never.has(n) && now.bodies[n].some(t => t === 'LISTEN' || never.has(t))) { never.add(n); more = true; } }
for (const n of changed) {
  const bytes = isAsm(n) ? 2 + 3 * (now.words[n].split('\n').length - 2) : size(now.words[n]);      // no instruction is longer than 3 bytes
  if (n === 'RUN-ONCE') { if (bytes > 253) stop('this line is too long'); placed[n] = { bank: 0, address: LINE + 3, size: bytes }; at[label(n)] = LINE; continue; }
  placed[n] = room(bytes, everywhere(n) ? AREAS.slice(0, 1) : AREAS.slice(1));
  if (isData(n)) at[label(n)] = placed[n].address;
  else if (at[label(n)] === undefined) { at[label(n)] = table; table += 3; if (table > 0xCC00) stop('too many words: write the cartridge with flash.sh'); }
}

// --- the messages ---
const messages = [], entries = [], cell = v => [v & 255, v >> 8 & 255];
const send = (bank, address, bytes) => {                     // address $1000 to $7FFF: in RAM bank 1 to 7
  for (let i = 0; i < bytes.length; i += PART) messages.push([(bank ? bank << 12 | address & 0xFFF : address) + i, bytes.slice(i, i + PART)]);
};
if (changed.length) {
  let offset = 0; const text = Object.entries(at).map(([n, a]) => `DEF ${n} EQU ${a}`);
  for (const n of changed) {
    const p = placed[n]; p.offset = offset;
    text.push(`SECTION "rom ${offset}", ROM0[${offset}]`, `LOAD "ram ${offset}", ${p.bank ? `WRAMX[${p.address}], BANK[${p.bank}]` : `WRAM0[${p.address}]`}`, now.words[n], isAsm(n) ? `ds ${p.address + p.size} - @, 0` : `ASSERT @ == ${p.address + p.size}`, 'ENDL');
    offset += p.size;
  }
  fs.writeFileSync('build/live.asm', text.join('\n') + '\n');
  execFileSync('rgbasm', ['-o', 'build/live.o', 'build/live.asm'], { stdio: ['ignore', 'inherit', 'inherit'] });
  execFileSync('rgblink', ['-o', 'build/live.bin', 'build/live.o']);
  const out = fs.readFileSync('build/live.bin'), code = n => [...out.subarray(placed[n].offset, placed[n].offset + placed[n].size)];
  const runs = [];                                           // neighbours go together
  for (const n of changed) if (n !== 'RUN-ONCE') {
    const p = placed[n], r = runs.find(r => r.bank === p.bank && r.address + r.bytes.length === p.address);
    if (r) r.bytes.push(...code(n)); else runs.push({ bank: p.bank, address: p.address, bytes: code(n) });
  }
  for (const r of runs) send(r.bank, r.address, r.bytes);
  for (const n of changed) if (n !== 'RUN-ONCE') {           // only when all the code is there
    if (!isData(n)) entries.push([...cell(at[label(n)]), ...cell(placed[n].address), placed[n].bank]);
    if (old.live[n] && (isData(n) || never.has(n))) pinned.push(old.live[n]);
    live[n] = placed[n];
  }
  if (line) send(0, LINE, [...cell(LINE + 3), 0, ...code('RUN-ONCE')]);
}
const shapes = [];                                           // neighbours go together: the screen is off for a moment with each message
for (const n of Object.keys(now.tiles).map(Number).sort((a, b) => a - b)) if (String(now.tiles[n]) !== String(old.tiles[n])) {
  const r = shapes.at(-1);
  if (r && r.end === n) { r.bytes.push(...now.tiles[n]); r.end++; } else shapes.push({ n, end: n + 1, bytes: [...now.tiles[n]] });
}
for (const s of shapes) send(0, 0x8000 + s.n * 16, s.bytes);
// The table changes last, and only if the game has counted all the parts before: a lost one must not lead into nothing.
while (entries.length) messages.push([1, [messages.length, ...entries.splice(0, 9).flat()]]);
if (line) { messages.push([0, cell(LINE)]); delete now.words['RUN-ONCE']; delete at[label('RUN-ONCE')]; }
const taken = [...Object.values(live), ...pinned].reduce((n, p) => n + p.size, 0);
fs.writeFileSync('build/next.json', JSON.stringify({ words: now.words, at, tiles: now.tiles, places: now.places, table, live, pinned }, null, 1));
console.log(JSON.stringify({ changed: changed.filter(n => n !== 'RUN-ONCE'), messages, taken }));
