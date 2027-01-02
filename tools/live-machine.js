'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { serialize, deserialize } = require('node:v8');
const createNes = require('../player/nes');
const { encodePng } = require('./png');
const ref = require('./live-ref');

const build = path.resolve(__dirname, '../build');
// Dictionary searches and compilation can span several emulated pictures.
const promptCycles = 600000;
const padBits = { A: 128, B: 64, SELECT: 32, START: 16, UP: 8, DOWN: 4, LEFT: 2, RIGHT: 1, NONE: 0 };
const aliases = { HP: 'H_HP', X: 'H_X', Y: 'H_Y', VX: 'H_VX', VY: 'H_VY', OBJ: 'OTYPE' };
const cells = new Set(['H_HP', 'H_X', 'H_Y', 'H_VX', 'H_VY', 'WISH']);
const creatures = new Set('SNAKE BAT SPIDER SPIDERHANG CAVEMAN FAKEBONES SKELETON GHOST DAMSEL SHOPKEEPER GIANTSPIDER GIANTSPIDERHANG'.split(' '));
const hex = n => '$' + n.toString(16).toUpperCase().padStart(4, '0');
function integer(value, low, high) {
  const text = String(value);
  const n = /^\$[\dA-F]+$/i.test(text) ? parseInt(text.slice(1), 16) : Number(text);
  if (!text || !Number.isInteger(n) || n < low || n > high) throw Error(`expected ${low}…${high}, got ${text}`);
  return n;
}
function safeName(name) {
  if (!/^[a-z0-9][a-z0-9_-]{0,31}$/i.test(name ?? '')) throw Error('use 1–32 letters, digits, underscores or hyphens');
  return name;
}

class Machine {
  constructor(name) {
    this.meta = JSON.parse(fs.readFileSync(path.join(build, 'mines-dev.json'), 'utf8'));
    this.words = this.meta.words;
    this.constants = this.meta.constants;
    this.directory = path.join(build, 'live', 'states', safeName(name));
    this.input = [];
    this.pendingPad = null;
    this.trace = null;
    this.reference = null;
    this.difference = null;
    this.watched = null;
    this.output = '';
    this.step = 0;
    this.running = true;
    this.patches = [];
    const rom = fs.readFileSync(path.join(build, 'mines-dev.nes'));
    if (createHash('sha256').update(rom.subarray(0, -32)).digest('hex') !== this.meta.rom) {
      throw Error('development ROM and symbol map do not match');
    }
    this.nes = createNes(rom, {
      audio: false, debug: this.meta,
      onKeys: () => this.input.shift() ?? 0,
      writes: [0x401E], onWrite: (_address, value) => { this.output += String.fromCharCode(value); },
    });
    this.debug = this.nes.debug;
    this.until(this.words['WAIT-START'].address, 12000000, this.words['WAIT-START'].bank);
    this.seed(1, 1);
    this.until(this.meta.boundary);
    this.execute('level 1 1');
  }

  until(address, limit = 24000000, bank, stopOnWatch = false) {
    const expires = this.nes.cycles + limit;
    let count = 0;
    while (this.debug.pc !== address || bank !== undefined && this.debug.bank(address) !== bank) {
      if (!(count++ & 255) && (this.nes.cycles > expires || this.debug.stuck)) throw Error(`CPU stopped at ${hex(this.debug.pc)} before ${hex(address)}`);
      this.nes.instruction();
      if (stopOnWatch && this.debug.watchHit) return false;
    }
    this.debug.rebase();
    return true;
  }

  read(address, width = 1, bank) {
    let value = 0;
    for (let i = 0; i < width; i++) value += this.debug.read(address + i, bank) * 256 ** i;
    return value;
  }

  write(address, value, width = 1, bank) {
    for (let i = 0; i < width; i++) this.debug.write(address + i, value >>> (8 * i) & 255, bank);
  }

  seed(seed, level) {
    this.write(this.constants.HEAD, seed, 4);
    this.write(this.constants.HLEVEL, level);
    this.write(this.constants.HSTATE, 0);
    this.write(this.constants.GEN_STATE, 0);
    this.write(this.constants.WISH, 3, 2);
  }

  call(name, args = [], registers = {}) {
    const word = this.words[name];
    if (!word) throw Error(`unknown game word ${name}`);
    const x = registers.x ?? 0x80 - args.length * 2;
    args.forEach((value, i) => this.write(0x80 - (i + 1) * 2, value, 2));
    const entry = word.entry ?? word.address;
    const saved = this.debug.enter(entry, entry >= 0xC000 && entry < 0xE000 ? word.bank : undefined,
      this.meta.callable, { ...registers, x });
    const before = this.nes.cycles;
    try {
      this.until(this.meta.callable);
      return { ...this.nes.state, cycles: this.nes.cycles - before };
    } finally {
      this.debug.leave(saved);
    }
  }

  timed(line, args) {
    const state = this.capture();
    try {
      const [word, ...values] = args;
      const name = word?.toUpperCase();
      if (Object.hasOwn(this.words, name)) {
        const cells = values.map(value => integer(value, -32768, 65535));
        if (cells.length > 24) throw Error('cycles takes at most 24 stack cells');
        return `${this.call(name, cells).cycles} cycles`;
      }
      if (!line) throw Error('cycles requires a game word or a Forth line');
      const from = this.nes.cycles;
      const result = this.forth(line);
      if (!/(?:^|\n)(?:ok|\.\.)$/.test(result)) {
        throw Error(`Forth rejected the line: ${result.split('\n').at(-1)}`);
      }
      return `${this.nes.cycles - from} cycles (includes prompt)\n${result}`;
    } finally { this.restore(state); }
  }

  tick(count = 1, pad = 0) {
    let completed = 0;
    for (; completed < count; completed++) {
      const initial = this.patches.length ? this.capture() : null;
      if (this.pendingPad === null) {
        this.pendingPad = this.nes.pad = pad;
        this.nes.instruction();
      }
      try {
        if (!this.until(this.meta.boundary, 7000000, undefined, true)) {
          const hit = this.debug.watchHit;
          const overlay = this.patches.flat().find(item => item.name && item.bank === hit.bank &&
            hit.pc >= item.address + 2 && hit.pc < item.address + item.bytes.length);
          const word = overlay?.name ?? Object.entries(this.words).find(([, item]) => item.bank === hit.bank &&
            hit.pc >= item.address && hit.pc < item.address + item.size)?.[0] ??
            this.meta.creatureLabels?.[hit.bank]?.find(([address]) => address <= hit.pc)?.[1];
          this.watched = null;
          this.debug.watch(null);
          this.running = false;
          return `${hex(hit.address)} changed ${hit.before} → ${hit.after} at step ${this.step + 1}, ${word ?? 'code'} bank ${hit.bank}:${hex(hit.pc)}`;
        }
      } catch (error) {
        if (initial) this.restore(initial);
        throw error;
      }
      const input = this.pendingPad;
      this.pendingPad = null;
      this.nes.pad = 0;
      this.step++;
      if (this.trace) this.trace.pads.push(input);
      if (this.reference) {
        this.reference.step(input);
        this.difference = ref.compare(this, this.reference);
        if (this.difference) {
          this.running = false;
          return this.difference;
        }
      }
    }
    return `${completed} steps, at ${this.step}`;
  }

  boundary() {
    if (this.pendingPad === null) return;
    this.debug.watch(null);
    try { this.tick(); }
    finally { this.debug.watch(this.watched); }
  }

  forth(line) {
    this.boundary();
    // The console dictionary contains the language. The host supplies game addresses.
    let base = this.read(0x314, 2);
    const translated = line.split(/(S"[^"]*"|\([^)]*\)|\\.*$|\s+)/i).map(token => {
      const name = aliases[token.toUpperCase()] ?? token.toUpperCase();
      if (name === 'HEX') base = 16;
      if (name === 'DECIMAL') base = 10;
      return Object.hasOwn(this.constants, name) && base >= 2 && base <= 36 ?
        this.constants[name].toString(base).toUpperCase() : token;
    }).join('');
    if (translated.length > 80 || /[^ -~]/.test(translated)) throw Error('Forth accepts at most 80 printable ASCII characters per line');
    const initial = this.nes.debug.snapshot();
    const { steps, olmecBank, promptBank, afterPoll, boundary } = this.meta;
    const olmec = steps?.olmec && this.read(this.constants.MAPPER_BANK) === (olmecBank | 128);
    this.input = [...Buffer.from(translated + '\r')];
    this.output = '';
    try {
      this.nes.instruction();
      if (steps) {
        this.until(afterPoll, promptCycles, promptBank);
        this.until(olmec ? steps.olmec : steps.game, 150000, olmec ? olmecBank : undefined);
      } else {
        this.until(afterPoll, promptCycles);
        this.until(afterPoll + 7);
      }
      // Pause before the step starts, with the caller's bank and stack restored.
      this.debug.seek(boundary);
      return this.output.replace(/\r/g, '\n').trim();
    } catch (error) {
      this.debug.restore(initial);
      throw error;
    } finally { this.input = []; }
  }

  locate(name, index) {
    const [symbol, suffix] = (name ?? '').toUpperCase().split('@');
    const key = aliases[symbol] ?? symbol;
    const word = this.words[key];
    const bank = suffix === undefined ? word?.bank : integer(suffix, 0, 127);
    const address = (word?.address ?? this.constants[key] ?? integer(symbol, 0, 65535)) + (index === undefined ? 0 : integer(index, 0, 63));
    const width = index === undefined && cells.has(key) ? 2 : 1;
    if (address + width > 65536 || bank !== undefined && (address < 0x6000 || address < 0x8000 && bank > 3)) {
      throw Error('address or bank out of range');
    }
    return { address, width, bank };
  }

  save(slot) {
    fs.mkdirSync(this.directory, { recursive: true, mode: 0o700 });
    const file = path.join(this.directory, safeName(slot) + '.state');
    const state = serialize({ ...this.capture(), rom: this.meta.rom });
    fs.writeFileSync(file + '.tmp', state, { mode: 0o600 });
    fs.renameSync(file + '.tmp', file);
    return `saved ${slot} at step ${this.step}`;
  }

  capture() {
    return {
      machine: this.debug.snapshot(), step: this.step, patches: this.patches.slice(),
      pendingPad: this.pendingPad, trace: this.trace && { ...this.trace, pads: this.trace.pads.slice() },
      refOn: !!this.reference, difference: this.difference, watched: this.watched,
    };
  }

  restore(state) {
    if (state.rom !== undefined && state.rom !== this.meta.rom) throw Error('save belongs to another development ROM');
    while (this.patches.length) this.undo();
    this.debug.restore(state.machine);
    this.step = state.step;
    this.pendingPad = state.pendingPad ?? null;
    this.trace = state.trace ?? null;
    this.reference = state.refOn && this.trace ? ref.replay(this.trace) : null;
    this.difference = state.difference ?? null;
    this.watched = state.watched ?? null;
    this.debug.watch(this.watched);
    for (const batch of state.patches) this.patch(batch);
  }

  patch(batch) {
    for (const { address, bank, bytes } of batch) bytes.forEach((value, i) => this.debug.write(address + i, value, bank));
    this.patches.push(batch);
  }

  undo() {
    const batch = this.patches.pop();
    if (!batch) throw Error('nothing to undo');
    for (const { address, bank, old } of batch) old.forEach((value, i) => this.debug.write(address + i, value, bank));
    return 'undone';
  }

  shot(file) {
    if (path.extname(file ?? '') !== '.png') throw Error('shot requires a .png path');
    const data = Buffer.alloc(256 * 240 * 4);
    this.nes.screen.forEach((color, i) => data.writeUInt32BE((createNes.PALETTE[color] << 8 | 255) >>> 0, i * 4));
    fs.writeFileSync(file, encodePng({ w: 256, h: 240, data }));
    return file;
  }

  execute(line) {
    const [command, ...args] = line.trim().split(/\s+/);
    const [first, second, third] = args;
    switch (command) {
      case 'pause': this.running = false; return `paused at step ${this.step}`;
      case 'resume': this.running = true; return 'running';
      case 'run': this.running = false; return this.tick(integer(first, 0, 600));
      case 'pad': {
        this.running = false;
        const pad = first?.toUpperCase().split(/[+,]/).reduce((bits, key) => {
          if (!Object.hasOwn(padBits, key)) throw Error(`unknown pad key ${key}`);
          return bits | padBits[key];
        }, 0);
        if (pad === undefined) throw Error('pad KEYS N');
        return this.tick(integer(second, 0, 600), pad);
      }
      case 'level': {
        const seed = integer(first, 0, 0xFFFFFFFF), level = integer(second, 1, 16);
        if (level === 16 && this.meta.olmecBank === undefined) throw Error('this development ROM has no Olmec prompt');
        this.boundary();
        this.call('NEW-GAME');
        this.seed(seed, level);
        if (level === 16) {
          // FULFIL enters Olmec's own play loop on the next pass through MAIN.
          this.nes.instruction();
          this.until(this.meta.boundary, 24000000);
          if (this.read(this.constants.MAPPER_BANK) !== (this.meta.olmecBank | 128)) throw Error('Olmec play loop did not start');
        } else {
          this.write(this.constants.WISH, 0, 2);
          this.call('GRANT', [3]);
        }
        this.step = 0;
        this.trace = { seed, level, pads: [] };
        this.reference = this.reference ? ref.replay(this.trace) : null;
        this.difference = null;
        return `seed ${seed}, level ${level}`;
      }
      case 'put': {
        const x = integer(first, 0, this.read(this.constants.COLS) * 16 - 1);
        const y = integer(second, 0, this.read(this.constants.ROWS) * 16 - 1);
        this.write(this.constants.H_X, x, 2);
        this.write(this.constants.H_Y, y, 2);
        for (const name of ['H_XF', 'H_YF', 'H_VX', 'H_VY']) this.write(this.constants[name], 0, 2);
        this.write(this.constants.H_COL_DIRTY, 1);
        return `hero at ${x}, ${y}`;
      }
      case 'spawn': {
        const name = first?.toUpperCase();
        const id = this.constants['IT_' + name] ?? integer(first, 1, 255);
        const x = integer(second, 0, this.read(this.constants.COLS) * 16 - 1);
        const y = integer(third, 0, this.read(this.constants.ROWS) * 16 - 1);
        let slot;
        if (creatures.has(name)) {
          this.write(0x7210, x, 2);
          this.write(0x7212, y, 2);
          slot = this.call('CREATURE_MAKE', [], { a: id }).x;
        } else {
          const result = this.call('IG-NEW', [id, x, y, 0, 0]);
          slot = this.read(result.x);
        }
        if (slot >= 64) throw Error('no object slot was allocated');
        return `slot ${slot}, type ${id} at ${x}, ${y}`;
      }
      case 'give': {
        const item = first?.toUpperCase();
        if (item === 'BOMBS' || item === 'ROPES') {
          const count = integer(second ?? 4, 0, 99);
          this.write(this.constants[item], count);
          this.write(this.constants['IG_' + item], count, 2);
        } else {
          const mask = this.constants['HG_' + item];
          if (mask === undefined || mask === 0 || mask > 255) throw Error(`unknown equipment ${first}`);
          const address = this.constants[['COMPASS', 'SPECTACLES'].includes(item) ? 'H_GEAR_HI' : 'H_GEAR_LO'];
          this.write(address, this.read(address) | mask);
          this.call('HERO-GEAR-SYNC');
        }
        return `gave ${first}`;
      }
      case 'peek':
      case 'poke': {
        const { address, width, bank } = this.locate(first, command === 'poke' ? third === undefined ? undefined : second : second);
        if (command === 'poke') {
          const value = integer(second === undefined ? undefined : args.at(-1), -(256 ** width / 2), 256 ** width - 1);
          if (address >= 0x8000) {
            const page = bank ?? this.debug.bank(address);
            this.patch([{ address, bank: page, bytes: [value & 255], old: [this.read(address, 1, page)] }]);
          } else this.write(address, value, width, bank);
        }
        return `${hex(address)} = ${this.read(address, width, bank)}`;
      }
      case 'save': return this.save(first);
      case 'load': {
        this.restore(deserialize(fs.readFileSync(path.join(this.directory, safeName(first) + '.state'))));
        this.running = false;
        return `loaded ${first} at step ${this.step}`;
      }
      case 'shot': return this.shot(first);
      case 'watch': {
        const target = first === 'off' ? null : this.locate(first, second);
        if (target && target.address >= 0x2000 && (target.address < 0x6000 || target.address >= 0x8000)) {
          throw Error('watch requires a RAM address');
        }
        this.watched = target;
        this.debug.watch(target);
        return target ? `watching ${hex(target.address)}` : 'watch off';
      }
      case 'ref': {
        if (first === 'off') { this.reference = null; this.difference = null; return 'ref off'; }
        this.boundary();
        this.reference = ref.replay(this.trace);
        this.difference = ref.compare(this, this.reference);
        if (this.difference) { this.running = false; return this.difference; }
        if (first === undefined) return `reference matches at step ${this.step}`;
        this.running = false;
        const result = this.tick(integer(first, 0, 600));
        return this.difference ?? (this.pendingPad !== null ? result : `reference matches through step ${this.step}`);
      }
      case 'fast': case 'slow': case 'use': {
        if (this.pendingPad !== null) throw Error('finish the watched step before replacing code');
        return require('./live-patch').install(this, first, args.slice(1), { fast: 'FAST:', slow: ':' }[command]);
      }
      case 'undo': {
        if (this.pendingPad !== null) throw Error('finish the watched step before undo');
        return this.undo();
      }
      case 'cycles':
        this.boundary();
        return this.timed(line.slice(command.length).trimStart(), args);
      default: return this.forth(line);
    }
  }
}

module.exports = { Machine, safeName, build };
