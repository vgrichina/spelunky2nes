#!/usr/bin/env node
// Commented hex to binary: hex.js in.hex out.bin origin
// # starts a comment. A group of 2 digits is a byte, of 4 a 16-bit word, low byte first.
// A comment that begins with 4 hex digits names the address its line starts at (or, with
// no bytes on the line, the address reached there); a wrong one is an error, so hand
// assembly cannot drift.
const fs = require('fs');
const [inFile, outFile, origin = 'F000'] = process.argv.slice(2);
const out = [];
const org = parseInt(origin, 16);
fs.readFileSync(inFile, 'latin1').split('\n').forEach((line, n) => {
  const [code, ...rest] = line.split('#');
  const comment = rest.join('#').trim();
  const m = /^([0-9A-F]{4})\s/.exec(comment + ' ');
  if (m && parseInt(m[1], 16) !== org + out.length)
    throw Error(`${inFile}:${n + 1}: at ${(org + out.length).toString(16).toUpperCase()}, comment says ${m[1]}`);
  for (const t of code.split(/\s+/).filter(Boolean)) {
    if (/^[0-9A-F]{2}$/.test(t)) out.push(parseInt(t, 16));
    else if (/^[0-9A-F]{4}$/.test(t)) { const w = parseInt(t, 16); out.push(w & 255, w >> 8); }
    else throw Error(`${inFile}:${n + 1}: not hex: ${t}`);
  }
});
fs.writeFileSync(outFile, Buffer.from(out));
