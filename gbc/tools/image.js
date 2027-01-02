'use strict';
const fs = require('node:fs');

const base = ['forth/core', 'forth/lang', 'forth/gbc', 'forth/console', 'forth/live'], game = require('./game');
const load = name => fs.readFileSync(`${name}.fth`, 'utf8').replace(/^INCLUDE (\S+).*$/gm, (_, other) => load(require('node:path').join(require('node:path').dirname(name), other)));   // a word defined again replaces the first, for its callers too
const tokens = source => source.match(/S" [^"]*"|[^\s]+/g) ?? [];
const TABLE = 0xC900;
let places = {};   // the variables' addresses; a running game keeps the ones it has
let shapes = [];
function place(name) {
  places[name] ??= Math.max(0xC522, ...Object.values(places)) + 2;
  if (places[name] > 0xC5FE) throw Error(`no room for the variable ${name}`);
  return '$' + places[name].toString(16);
}
function read(source, own) {
  // Only token-position comments. In particular, keep the words \ and (.
  // CODE NAME ... END-CODE at the start of a line: SM83 assembler for rgbasm, kept line by line.
  const code = [];
  if (own) source = source.replace(/^CODE (\S+).*\n([^]*?)^END-CODE.*$/gm, (_, name, text) => `ASM ${name} ${code.push(text) - 1}`);
  const input = source.split('\n').flatMap(line => {
    const words = tokens(line);
    const kept = [];
    let inComment = false;
    for (const word of words) {
      if (inComment) {
        if (word === ')') inComment = false;
      } else if (word === '\\' && kept.at(-1) !== ':') break;
      else if (word === '(' && kept.at(-1) !== ':') inComment = true;
      else kept.push(word);
    }
    return kept;
  });
  const entries = [];
  while (input.length) {
    let name = input.shift();
    if (name === 'OPCODES') {
      for (let opcode = 0; input[0] !== 'END-OPCODES'; opcode++) {
        entries.push({ name: input.shift(), opcode });
      }
      input.shift();
    } else if (own && name === 'ASM') entries.push({ name: input.shift(), asm: code[input.shift()] });
    else if (name === 'CODE' || name === ':') {
      const end = name === 'CODE' ? 'END-CODE' : ';';
      const native = name === 'CODE';
      name = input.shift();
      const body = [];
      while (input.length && input[0] !== end) body.push(input.shift());
      if (input.shift() !== end) throw Error(`Unterminated ${name}`);
      const immediate = input[0] === 'IMMEDIATE';
      if (immediate) input.shift();
      entries.push({ name, body, native, immediate });
    } else if (name === 'VARIABLE') {
      const name = input.shift();
      entries.push({ name, value: place(name) });
    } else if (name === 'BYTES' || name === 'CELLS') {   // BYTES NAME n n n END
      const entry = { name: input.shift(), data: [], size: name === 'BYTES' ? 'db' : 'dw' };
      while (input.length && input[0] !== 'END') entry.data.push(input.shift());
      if (input.shift() !== 'END') throw Error(`${entry.name} has no END`);
      entries.push(entry);
    } else if (input[0] === 'SHAPE') {
      // n SHAPE NAME, up to three beside each other, then 8 rows with a column for each.
      const row = [];
      for (let n = name; ; n = input.shift()) {
        input.shift();
        row.push(+n);
        entries.push({ name: input.shift(), value: n });
        if (input[1] !== 'SHAPE') break;
      }
      for (let y = 0; y < 8; y++) for (const n of row) {
        const line = input.shift();
        if (!/^[.123]{8}$/.test(line)) throw Error(`Shape ${n}, row ${y + 1}: ${line}`);
        shapes.push([n, y, [...line].map(c => c === '.' ? 0 : +c)]);
      }
    } else {
      if (input.shift() !== 'CONSTANT') throw Error(`Expected CONSTANT after ${name}`);
      entries.push({ name: input.shift(), value: name });
    }
  }
  return entries;
}

// image(known, extra): known are addresses of variables, extra is more Forth source for the game.
// Gives { rom, words: name -> text in assembler, labels, shapes, places }.
module.exports = function image(known = {}, extra = '') {
  places = { ...known }; shapes = [];
  const inGame = new Set();
  const entries = new Map(base.map(load).flatMap(read).map(word => [word.name, word]));
  for (const word of read(load('examples/' + game) + '\n' + extra, true)) {
    if (entries.has(word.name) && !inGame.has(word.name) && !['BOOT', 'RECOVER'].includes(word.name)) throw Error(`${word.name} is a word of the system`);
    if (word.value === undefined) inGame.add(word.name);
    entries.set(word.name, word);
  }
  entries.delete('LESS');
  entries.delete('LOWER');
  const sys = ['VP', 'SEALED', 'DP', 'LATEST', 'SRC', 'SRC#', 'ARCH', 'RAM-KB',
    '>IN', 'STATE', 'BASE', "'ERR", 'BOOT-SRC', 'BOOT-SRC#', 'TMP', 'TMP#',
    'SAVED-DP', 'SAVED-LATEST', 'SAVED-VP', 'DEF-START', 'DEF-DEPTH', 'OVERFLOW'];
  sys.forEach((name, i) => entries.set(name, { name, value: String(0xC000 + i * 2) }));
  for (const [name, value] of Object.entries({
    SYS: '$C000', IMG: 'DictionaryImage', 'ROM-LATEST': 'LastEntry',
    LINE: 'lineBuffer', FAULT: 'fault',
  })) entries.set(name, { name, value });
  const primitives = {
    'KEY?': 'KEYQ', KEY: 'KEY', 'EMIT-BYTE': 'EMITBYTE', TILE: 'TILE',
    COLOR: 'COLOR', SPRITE: 'SPRITE', TONE: 'TONE', SEND: 'SEND', PART: 'PART', PICTURE: 'PICTURE', PAD: 'PAD',
    DEPTH: 'DEPTH', PICK: 'PICK', '/MOD-U': 'DIVIDE', FAIL: 'FAIL',
    XOR: 'XOR', '<': 'LESS', '1+': 'INC', '1-': 'DEC', '0=': 'ZERO', '+!': 'ADDTO',
    'BAD-CONTROL': 'BADCONTROL', 'NO-ROOM': 'NOROOM',
  };
  for (const [name, native] of Object.entries(primitives)) entries.set(name, { name, native });
  const labels = new Map([...entries.keys()].map(name => [name, 'Word_' + name.replace(/[^A-Za-z0-9]/g, c => '_' + c.charCodeAt(0).toString(16))]));
  const xt = name => {
    const word = entries.get(name);
    if (!word) throw Error(`${name}? no such word`);
    return word.opcode ?? labels.get(name);
  };
  const bytes = string => [...Buffer.from(string, 'ascii')].join(',');
  const system = ['SECTION "Forth image", ROM0', 'DictionaryImage:'], words = {};
  const last = [...entries.keys()].filter(name => !inGame.has(name)).at(-1);
  let previous = '0';
  let serial = 0;
  for (const word of entries.values()) {
    const { name, value, opcode, native, immediate, body, data, asm } = word;
    const label = labels.get(name);
    const output = inGame.has(name) ? words[name] = [] : system;
    if (inGame.has(name)) serial = 0;
    else {
      const header = `${label}_header`;
      if (name === last) output.push('LastEntry:');
      output.push(`${header}: dw ${previous}, ${xt(name)}`,
        `    db ${name.length | (immediate ? 128 : 0)}, ${bytes(name)}`);
      previous = header;
    }
    if (opcode !== undefined) continue;
    if (!inGame.has(name)) output.push(`${label}:`);     // a game word's own label is its place in the table
    const emit = (...cells) => output.push(`    dw ${cells.join(', ')}`);
    if (data) for (const n of data) {
      const v = entries.get(n)?.value ?? n;
      if (!/^(-?\d+|\$[\dA-F]+)$/i.test(v)) throw Error(`${name}: ${n} is not a number`);
      output.push(`    ${word.size} ${v}`);
    } else if (asm !== undefined) {                       // its constants and variables may be named: [NOW]
      emit(5);
      output.push(`${label}_asm:`, ...asm.split('\n').map(l => l.replace(/(^|\s)\\(\s.*|$)/, '').replace(/[A-Z][A-Z0-9-]+/g, w => entries.get(w)?.value ?? w).trimEnd()).filter(l => l.trim()).map(l => /^\s*\.\w+:?$/.test(l) ? l.trim() : '    ' + l.trim()));
    } else if (value !== undefined) emit(1, value, 0);
    else if (typeof native === 'string') {
      emit(5);
      output.push(`    jp P_${native}`);
    } else {
      if (native) throw Error(`Missing GBC definition of ${name}`);
      const control = [];
      const mark = () => `${label}_at${serial++}`;
      const branch = (op, dest) => {
        emit(op);
        emit(`${dest} - (@ + 2)`);
      };
      for (let i = 0; i < body.length; i++) {
        const token = body[i];
        if (token === 'IF') {
          const end = mark();
          branch(3, end);
          control.push(end);
        } else if (token === 'ELSE' || token === 'WHILE') {
          const end = mark();
          branch(token === 'ELSE' ? 2 : 3, end);
          if (token === 'ELSE') output.push(`${control.pop()}:`);
          control.push(end);
        } else if (token === 'THEN') output.push(`${control.pop()}:`);
        else if (token === 'BEGIN') {
          const start = mark();
          output.push(`${start}:`);
          control.push(start);
        } else if (token === 'UNTIL' || token === 'AGAIN') {
          branch(token === 'UNTIL' ? 3 : 2, control.pop());
        } else if (token === 'REPEAT') {
          const end = control.pop();
          branch(2, control.pop());
          output.push(`${end}:`);
        } else if (token === 'FOR') {
          emit(xt('>R'));
          const start = mark();
          const end = mark();
          output.push(`${start}:`);
          emit(xt('R@'));
          branch(3, end);
          control.push(start, end);
        } else if (token === 'NEXT') {
          const end = control.pop();
          emit(xt('R>'), xt('1-'), xt('>R'));
          branch(2, control.pop());
          output.push(`${end}:`);
          emit(xt('R>'), xt('DROP'));
        } else if (token === 'COMPILE') emit(1, xt(body[++i]), xt(','));
        else if (token === "[']") emit(1, xt(body[++i]));
        else if (token === '[COMPILE]') emit(xt(body[++i]));
        else if (token.startsWith('S" ')) {
          const string = token.slice(3, -1);
          const start = mark(), end = mark();
          branch(2, end);
          output.push(`${start}: db ${bytes(string)}`, `${end}:`);
          emit(1, start, 1, string.length);
        } else if (/^-?\d+$|^\$[\dA-F]+$/i.test(token)) emit(1, token);
        else if (entries.get(token)?.data) emit(1, labels.get(token));
        else if (entries.get(token)?.value !== undefined) emit(1, entries.get(token).value); // no call for a constant
        else emit(xt(token));
      }
      if (control.length) throw Error(`Unclosed control in ${name}`);
      emit(0);
    }
  }
  for (const name in words) words[name] = words[name].join('\n');
  // The game's words are in the ROM. A call goes through a table in RAM, so that a changed word can be anywhere.
  const isData = name => !!entries.get(name).data, coded = Object.keys(words).filter(n => !isData(n));
  const rom = [...system, 'TableImage:', `LOAD "Table", WRAM0[$${TABLE.toString(16)}]`, 'TableStart:',
    ...coded.map(n => `${labels.get(n)}: dw ${labels.get(n)}_rom\n    db 0`), 'TableEnd:', 'ENDL',
    'SECTION "Game", ROMX, BANK[1]', 'GameStart:', ...Object.entries(words).map(([n, text]) => `${labels.get(n)}${isData(n) ? '' : '_rom'}:\n${text}`), 'GameEnd:'].join('\n') + '\n';
  const tiles = Object.fromEntries([...new Set(shapes.map(s => s[0]))].map(n => [n, Array(16).fill(0)]));
  for (const [n, y, dots] of shapes) for (const plane of [0, 1])
    tiles[n][y * 2 + plane] = dots.reduce((a, c) => a << 1 | c >> plane & 1, 0);
  return { rom, words, labels, tiles, places, data: Object.keys(words).filter(isData), asm: Object.keys(words).filter(n => entries.get(n).asm !== undefined),
    bodies: Object.fromEntries(Object.keys(words).map(n => [n, entries.get(n).body ?? []])) };
};
