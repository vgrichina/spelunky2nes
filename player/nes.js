// An NES with an MMC5 cartridge: 6502, PPU, controller; the sound is in apu.js.
//   const nes = createNes(new Uint8Array(rom), { onFrame, onVblank, warn, rate })
//     also { fast, audio: false, onApu(addr, value, pc), watch: [addresses], onExec(pc), onKeys() }
//   audio: false skips sample generation while keeping the hardware's sound status and timing.
//   nes.pad = bits   A 80, B 40, select 20, start 10, up 8, down 4, left 2, right 1
//   nes.frame()      runs to the end of the next picture, which is then in nes.screen:
//                    256 x 240 numbers, colour (0-3F) + emphasis bits << 6; PALETTE makes 0RGB of them
//
// Time is counted in PPU dots, 3 to a CPU cycle, as in MesenCE: 2 dots pass before the CPU's
// access to the bus and 1 after it. The PPU runs behind the CPU and catches up (sync) when the CPU
// touches something that it sees, or when something is due that the CPU sees (`due`). Whole lines
// that nothing disturbs are drawn at once by line(), all others dot by dot by step().
// Both must do the same: test/compare.js --slow runs everything dot by dot.
(function (root, make) {
  if (typeof module === 'object') module.exports = make(require('./apu.js')); else root.createNes = make(root.NesApu);
})(typeof self === 'object' ? self : this, function (NesApu) {
  'use strict';

  // The 64 colours of MesenCE's default palette, then darker ones for the three emphasis bits
  const BASE = ('666666 002A88 1412A7 3B00A4 5C007E 6E0040 6C0600 561D00 333500 0B4800 005200 004F08 00404D 000000 000000 000000 ' +
    'ADADAD 155FD9 4240FF 7527FE A01ACC B71E7B B53120 994E00 6B6D00 388700 0C9300 008F32 007C8D 000000 000000 000000 ' +
    'FFFEFF 64B0FF 9290FF C676FF F36AFF FE6ECC FE8170 EA9E22 BCBE00 88D800 5CE430 45E082 48CDDE 4F4F4F 000000 000000 ' +
    'FFFEFF C0DFFF D3D2FF E8C8FF FBC2FF FEC4EA FECCC5 F7D8A5 E4E594 CFEF96 BDF4AB B3F3CC B5EBF2 B8B8B8 000000 000000').split(' ').map(c => parseInt(c, 16));
  const PALETTE = Uint32Array.from({ length: 512 }, (_, i) => {
    let c = [BASE[i & 63] >> 16, BASE[i & 63] >> 8 & 255, BASE[i & 63] & 255];
    if ((i & 15) < 14) for (let e = 0; e < 3; e++) if (i >> 6 + e & 1) c = c.map((v, k) => k === e ? v : v * 0.84);
    return Math.floor(c[0]) << 16 | Math.floor(c[1]) << 8 | Math.floor(c[2]);
  });
  const MIRROR = Uint8Array.from({ length: 256 }, (_, v) => { let r = 0; for (let i = 0; i < 8; i++) r |= (v >> i & 1) << 7 - i; return r; });
  // One bit plane spread out to eight 2-bit pixels, leftmost first.
  const PLANE = Uint16Array.from({ length: 256 }, (_, v) => {
    let row = 0;
    for (let i = 0; i < 8; i++) row |= (v >> (7 - i) & 1) << (2 * i);
    return row;
  });
  const littleEndian = new Uint8Array(Uint16Array.of(1).buffer)[0] === 1;

  function createNes(file, opt = {}) {
    const said = new Set();
    // opt.fast: no picture and no sound are made; the CPU, its timing, the PPU's registers, vblank and the MMC5's
    // lines and IRQ are as before, sprite 0's hit too (lines with sprites are drawn). No APU frame interrupt.
    // For tests of RAM, cycles and the writes to the sound registers (opt.onApu); player/test/fast.js
    let fast = !!opt.fast;                                     // nes.fast = .. changes it, best between frames
    // opt.watch: addresses; opt.onExec(pc) runs before an instruction at one of them. opt.onKeys(): the byte read at 401F
    const debugging = opt.debug;
    const liveRegisters = debugging ? new Uint8Array(2) : null;
    let watched, watchHit, writerPc, writerBank;
    const watch = opt.watch ? new Uint8Array(0x10000) : null;
    if (watch) for (const a of opt.watch) watch[a] = 1;
    // opt.writes: addresses; opt.onWrite(addr, value) after the CPU wrote one of them
    const writes = opt.writes ? new Uint8Array(0x10000) : null;
    if (writes) for (const a of opt.writes) writes[a] = 1;
    const warn = text => { if (!said.has(text)) { said.add(text); (opt.warn || console.warn)('NES: ' + text); } };
    const hex = (v, n) => '$' + v.toString(16).toUpperCase().padStart(n, '0');

    // ---- the cartridge
    if (file[0] !== 0x4E || file[1] !== 0x45 || file[2] !== 0x53 || file[3] !== 0x1A) throw Error('This is not an .nes file.');
    const nes2 = (file[7] & 0x0C) === 8;
    const mapper = file[6] >> 4 | file[7] & 0xF0 | (nes2 ? (file[8] & 15) << 8 : 0);
    if (mapper !== 5) throw Error('This .nes file needs mapper ' + mapper + '. The player knows only mapper 5 (MMC5).');
    const romSize = (file[4] | (nes2 ? (file[9] & 15) << 8 : 0)) * 0x4000, chrSize = (file[5] | (nes2 ? file[9] >> 4 << 8 : 0)) * 0x2000;
    if (!romSize || romSize > 0x100000 || chrSize > 0x100000) throw Error('MMC5 supports at most 1 MB each of PRG and CHR ROM.');
    const at = 16 + (file[6] & 4 ? 512 : 0);
    if (file.length < at + romSize + chrSize) throw Error('The .nes file is shorter than its header says.');
    const shift = n => n ? 64 << n : 0;
    const ramSize = nes2 ? Math.max(0x2000, shift(file[10] & 15) + shift(file[10] >> 4)) : 0x20000;
    const chrRam = !chrSize;
    const prg = new Uint8Array(romSize + ramSize);             // ROM, then the PRG-RAM behind it
    prg.set(file.subarray(at, at + romSize));
    const chr = chrRam ? new Uint8Array(0x2000) : file.slice(at + romSize, at + romSize + chrSize);
    const chrMask = chr.length - 1;
    if (chr.length & chrMask || romSize & romSize - 1 || ramSize & ramSize - 1) throw Error('A memory size in the .nes file is not a power of two.');

    const ram = new Uint8Array(0x800), ciram = new Uint8Array(0x800), exram = new Uint8Array(0x400), oam = new Uint8Array(256);
    const screen = new Uint16Array(256 * 240);
    const apu = new NesApu(warn);
    const mixAudio = opt.audio !== false;
    if (opt.rate) apu.setRate(opt.rate);

    // ---- time, in dots
    let dots = 2;                    // of the CPU
    let pdots = 0;                   // of the PPU, never ahead of the CPU
    let due = 0;                     // when the PPU has to run at the latest
    let apuAt = 0;                   // CPU cycle the sound has reached
    const cycle = () => (dots - 4) / 3 | 0;                    // of the last access to the bus
    let base = 0;                    // cycles taken off by rebase()
    let ppuWarmUntil = 0;            // absolute CPU cycle; optional cold/reset test

    // ---- 6502
    let a = 0, x = 0, y = 0, sp = 0xFD, pc = 0;
    let fc = 0, fz = 1, fi = 1, fd = 0, fv = 0, fn = 0;        // fz: zero when the Z flag is set. fn: bit 7 is N
    let nmiLine = false, nmiBefore = false, nmiWant = false, nmiPoll = false;
    let irq = 0, irqNow = false, irqPoll = false;              // irq: 1 MMC5, 2 APU frame
    let dma = -1, bus = 0, stuck = false;
    let frameIrqAt = Infinity, frameIrq = false, inhibit = false;

    // ---- controller
    let strobe = 0, pads = 0;

    // ---- PPU. line -1..260 and dot 0..340: what was done last
    let line = -1, dot = 340, odd = true, frames = 0, frameDone = false;
    let v = 0, t = 0, fineX = 0, latch = false, ctrl = 0, mask = 0, status = 0, ppuBus = 0, readBuffer = 0;
    let on = false, onNext = false;                            // rendering, and the same one dot later
    let pending = false, vDelay = 0, vNext = 0, wDelay = 0, wValue = 0, rDelay = 0, incNext = false;   // register writes under way
    let lo = 0, hi = 0, pal0 = 0, pal1 = 0, tAddr = 0, tPal = 0, tLo = 0, tHi = 0;          // the background's shifters
    let oamAddr = 0, sec = 0, found = false, evalDone = false, sprite0 = false, sprites = 0, overCount = 0, oamByte = 0, noVbl = false;
    const sec2 = new Uint8Array(32), pal = new Uint8Array(32);
    const objects = new Uint8Array(256 + 8);                   // the next line's sprites: colour | palette << 2 | 10, 20 behind, 40 sprite 0
    const objectX = new Uint16Array(objects.length);
    let objectCount = 0;
    let anyObject = false;
    const oamWords = new Uint32Array(oam.buffer), secWords = new Uint32Array(sec2.buffer);
    const oldOam = new Uint32Array(64), spriteRows = new Uint32Array(240 * 8), rowSprites = new Uint8Array(240);
    const rowFlags = new Uint8Array(240);
    let spriteHeight = 0, oamExposed = false;
    // What a console's palette held after power on (nesdev wiki, "PPU power up state")
    pal.set([0x09, 0x01, 0x00, 0x01, 0x00, 0x02, 0x02, 0x0D, 0x08, 0x10, 0x08, 0x24, 0x00, 0x00, 0x04, 0x2C,
      0x09, 0x01, 0x34, 0x03, 0x00, 0x04, 0x00, 0x14, 0x08, 0x3A, 0x00, 0x02, 0x00, 0x20, 0x2C, 0x08]);
    const bgPixels = new Uint16Array(264), bgPairs = new Uint32Array(bgPixels.buffer);
    const bgViews = Array.from({ length: 8 }, (_, x) => bgPixels.subarray(x, x + 256));
    const bgOpaque = new Uint8Array(33), pairColours = new Uint32Array(64), pixelColours = new Uint16Array(32);
    const oldPal = new Uint8Array(32);
    let colourMask = -1, palExposed = false;

    // ---- MMC5
    // All seven PRG-ROM bank bits and all ten latched CHR bank bits matter
    // on large cartridges. $5113 always selects PRG-RAM.
    const prgReg = [0, 0, 0, 0, 0xFF], chrReg = new Uint16Array(12);
    const map = new Int32Array(8), canWrite = new Uint8Array(8);          // offsets in prg for each 8 KB of the CPU's memory
    const cpuMap = new Int32Array(8);                         // offsets biased by the CPU address of the window
    let prgMode = 3, chrMode = 0, protect1 = 0, protect2 = 0, exMode = 0, ntMap = 0, fillTile = 0, fillPal = 0, chrHigh = 0, lastChr = 0;
    const chrA = new Int32Array(8), chrB = new Int32Array(8);             // offsets in chr for each 1 KB: sprites, background
    let irqLine = 0, irqOn = false, irqPending = false, lineCount = 0, inFrame = false, needFrame = false;
    let lastRead = -1, sameReads = 0, lastReadAt = 0, bgFetch = true, ntReads = 0, useA = true, exLast = 0, exCount = 0, exBank = 0;
    let mulA = 0xFF, mulB = 0xFF;

    function mapPrg() {
      const bank = (window, reg, value) => {
        if (window === 3 || reg !== 4 && !(value & 0x80)) {
          map[window] = romSize + ((value & 15) * 0x2000 & ramSize - 1);
          canWrite[window] = protect1 === 2 && protect2 === 1 ? 1 : 0;
        } else { map[window] = (value & 0x7F) * 0x2000 & romSize - 1; canWrite[window] = 0; }
      };
      const wide = (window, reg, count) => { for (let i = 0; i < count; i++) bank(window + i, reg, prgReg[reg] & ~(count - 1) | i); };
      bank(3, 0, prgReg[0]);
      if (prgMode === 0) wide(4, 4, 4);
      else if (prgMode === 1) { wide(4, 2, 2); wide(6, 4, 2); }
      else {
        if (prgMode === 2) wide(4, 2, 2); else { bank(4, 1, prgReg[1]); bank(5, 2, prgReg[2]); }
        bank(6, 3, prgReg[3]); bank(7, 4, prgReg[4]);
      }
      for (let i = 3; i < 8; i++) cpuMap[i] = map[i] - (i << 13);
    }
    function mapChr() {
      const size = 8 >> chrMode;                               // in KB
      for (let i = 0; i < 8; i++) {
        const last = i | size - 1;
        chrA[i] = (chrReg[last] * size + (i & size - 1)) * 0x400 & chrMask;
        chrB[i] = (chrReg[8 + (last & 3)] * size + (i & size - 1)) * 0x400 & chrMask;
      }
    }
    mapPrg(); mapChr();

    // With 8x16 sprites the MMC5 has two sets of banks. It counts the name table reads of a line: from
    // 32 to 47 they are for sprites, and set A counts. Outside the frame it is the set written last, but
    // MesenCE keeps set A if the picture was turned off among the sprites. It decides anew only at
    // some moments, those where pickSet is called; we do as it does.
    function pickSet() {
      if (!(ctrl & 0x20)) lastChr = 0;
      useA = !(ctrl & 0x20) || ntReads >= 32 && ntReads < 48 || !inFrame && lastChr < 8;
    }
    const chrPages = () => useA ? chrA : chrB;
    function nameTable(addr) {
      const o = addr & 0x3FF;
      switch (ntMap >> (addr >> 9 & 6) & 3) {
        case 0: return ciram[o];
        case 1: return ciram[0x400 | o];
        case 2: return exMode < 2 ? exram[o] : 0;
        default: return o < 0x3C0 ? fillTile : fillPal * 0x55;
      }
    }
    // The MMC5 leaves "in frame" when the PPU has not read for 3 CPU cycles. n: dots up to now
    function lapse(n) {
      if (inFrame && Math.floor((n - 1) / 3) - Math.floor((lastReadAt - 2) / 3) >= 3) { inFrame = false; pickSet(); }
    }
    // Three reads of the same name table byte, then another: a new line has begun
    function lineStart() {
      if (!inFrame && !needFrame) { needFrame = true; lineCount = 0; }
      else {
        lineCount = lineCount + 1 & 255;
        if (lineCount === irqLine) { irqPending = true; if (irqOn) irq |= 1; }
      }
    }
    // One read by the PPU as the MMC5 sees it, for step()
    function ppuRead(addr, shade = false) {
      lapse(pdots);
      const nt = addr >= 0x2000 && (addr & 0x3FF) < 0x3C0 && addr < 0x3000;
      if (nt) {
        ntReads++;
        if (needFrame && !inFrame) { needFrame = false; inFrame = true; }
        if (inFrame) pickSet();
      }
      if (sameReads >= 2) lineStart();
      else if (addr >= 0x2000 && addr < 0x3000 && addr === lastRead) { if (++sameReads >= 2) ntReads = 0; }
      if (addr !== lastRead) sameReads = 0;
      lastRead = addr; lastReadAt = pdots + 1;
      if (exMode === 1 && inFrame && bgFetch) {
        if (nt) { exLast = addr & 0x3FF; exCount = 3; }
        else if (exCount > 0) {
          exCount--;
          if (exCount === 2) { const e = exram[exLast]; exBank = (e & 0x3F | chrHigh << 6) << 12; return (e >> 6) * 0x55; }
          const b = (exBank | addr & 0xFFF) & chrMask;
          if (shade) tShade = backgroundShade[b];
          return chr[b];
        }
      }
      if (addr >= 0x2000) return nameTable(addr);
      const b = chrPages()[addr >> 10] | addr & 0x3FF;
      if (shade) tShade = backgroundShade[b];
      return chr[b];
    }

    // The trial's shade plane changes displayed background colours only. The original planes still drive opacity and sprite hits.
    let backgroundShade = null, shadeShift = 0, tShade = 0;

    // ---- PPU, dot by dot
    function incY() {
      if ((v & 0x7000) !== 0x7000) v += 0x1000;
      else {
        v &= 0x0FFF;
        const row = v >> 5 & 31;
        if (row === 29) v = v & ~0x3E0 ^ 0x800; else if (row === 31) v &= ~0x3E0; else v += 32;
      }
    }
    function incX() { if ((v & 31) === 31) v = v & ~31 ^ 0x400; else v++; }
    const ntAddr = () => 0x2000 | v & 0xFFF;
    const atAddr = () => 0x23C0 | v & 0xC00 | v >> 4 & 0x38 | v >> 2 & 7;

    function fetchTile(d) {
      switch (d & 7) {
        case 0: lo = lo & 0xFF00 | tLo; hi = hi & 0xFF00 | tHi; pal0 = pal1; pal1 = tPal;
          shadeShift = shadeShift & 0xFF00 | tShade; break;
        case 1: tAddr = ppuRead(ntAddr()) << 4 | v >> 12 | (ctrl & 0x10) << 8; break;
        case 3: tPal = ppuRead(atAddr()) >> (v >> 4 & 4 | v & 2) & 3; break;
        case 5: tLo = ppuRead(tAddr, backgroundShade !== null); break;
        case 7: tHi = ppuRead(tAddr + 8); break;
      }
    }
    function loadSprite(i) {
      const o = i * 4, attr = sec2[o + 2], tall = ctrl & 0x20, height = tall ? 16 : 8;
      let row = (line < 0 ? 5 : line) - sec2[o];               // line -1 counts as 261, and that as 5
      const seen = row >= 0 && row < height;
      if (attr & 0x80) row ^= height - 1;
      const tile = sec2[o + 1];
      const addr = (tall ? (tile & 1) << 12 | (tile & 0xFE) << 4 | (row & 8) << 1 : (ctrl & 8) << 9 | tile << 4) | row & 7;
      let p, q;
      if (slowRead) { p = ppuRead(addr); q = ppuRead(addr + 8); }
      else { const b = chrPages()[addr >> 10] | addr & 0x3FF; p = chr[b]; q = chr[b + 8]; }
      if (!seen || !(p | q)) return;
      if (attr & 0x40) { p = MIRROR[p]; q = MIRROR[q]; }
      const extra = (attr & 3) << 2 | 0x10 | attr & 0x20 | (i === 0 && sprite0 ? 0x40 : 0);
      for (let k = 0, px = sec2[o + 3]; k < 8; k++, px++) {
        const c = p >> 7 - k & 1 | (q >> 7 - k & 1) << 1;
        if (c && !objects[px]) { objects[px] = c | extra; objectX[objectCount++] = px; }
      }
      anyObject = true;
    }
    let slowRead = true;

    function pixel(d) {
      let c;
      if (!onNext && (v & 0x3F00) === 0x3F00) c = pal[v & 31];
      else {
        const px = d - 1;
        let bg = 0;
        if (mask & 8 && (px >= 8 || mask & 2)) bg = (lo << fineX & 0x8000) >> 15 | (hi << fineX & 0x8000) >> 14;
        c = bg && !(shadeShift << fineX & 0x8000) ? (fineX + (px & 7) < 8 ? pal0 : pal1) << 2 | bg : 0;
        if (on && anyObject && mask & 0x10 && (px >= 8 || mask & 4)) {
          const s = objects[px];
          if (s) {
            if (s & 0x40 && bg && px !== 255) status |= 0x40;
            if (!bg || !(s & 0x20)) c = s & 0x1F;
          }
        }
        c = pal[c];
      }
      screen[line << 8 | d - 1] = (mask & 1 ? c & 0x30 : c) | (mask & 0xE0) << 1;
    }

    function evaluate(d) {                                     // dots 1 to 256: which sprites are on the next line
      if (d < 65) { oamByte = 0xFF; sec2[sec & 31] = 0xFF; if (!(d & 1)) sec++; return; }
      if (d === 65) { sprite0 = found = evalDone = false; sec = 0; overCount = 0; }
      if (d & 1) { oamByte = oam[oamAddr]; return; }
      let n = oamAddr >> 2, m = oamAddr & 3;
      const within = () => line >= oamByte && line < oamByte + (ctrl & 0x20 ? 16 : 8);
      const next = () => { n = n + 1 & 63; if (!n) evalDone = true; };
      if (evalDone) { n = n + 1 & 63; oamByte = sec2[sec & 31]; }
      else {
        if (!found && within()) found = true;
        if (sec < 32) {
          sec2[sec] = oamByte;
          if (found) {
            if (d === 66) sprite0 = true;
            m++; sec++;
            if (m === 4) { m = 0; next(); }
            if (!(sec & 3)) { found = false; if (m && !within()) m = 0; }
          } else { m = 0; next(); }
        } else {
          oamByte = sec2[sec & 31];
          if (found) {
            status |= 0x20;
            if (++m === 4) { m = 0; n = n + 1 & 63; }
            if (!overCount) overCount = 3; else if (!--overCount) { evalDone = true; m = 0; }
          } else { m = m + 1 & 3; next(); }                    // the PPU's own fault: it goes on with the wrong byte
        }
      }
      oamAddr = n << 2 | m;
    }

    function step() {                                          // one dot
      if (dot === 340) firstDot();
      else {
        const d = ++dot;
        if (line < 240) {
          if (d <= 256) {
            if (line >= 0) pixel(d);
            else if (d === 1) { status &= 0x7F; nmiLine = false; }
            if (on) {
              bgFetch = true;
              if (line >= 0) { evaluate(d); lo = lo << 1 & 0xFFFF; hi = (hi << 1 | 1) & 0xFFFF; shadeShift = shadeShift << 1 & 0xFFFF; }
              if (!(d & 7)) { incX(); if (d === 256) incY(); }
              fetchTile(d);
            }
          } else if (d <= 320) {
            if (d === 257) clearObjects();
            if (on) {
              oamAddr = 0; bgFetch = false;
              const k = d - 257 & 7;
              if (k === 0 || k === 2) ppuRead(ntAddr()); else if (k === 4) loadSprite(d - 257 >> 3);
              if (line < 0 && d >= 280 && d <= 304) v = v & ~0x7BE0 | t & 0x7BE0;
              if (!(d - 1 & 4)) sec++;
              if (d === 257) { v = v & ~0x41F | t & 0x41F; sec = 0; }
            }
          } else if (d <= 336) {
            if (on) {
              bgFetch = true;
              if (d === 321) sec++;
              if (!(d & 7)) incX();
              lo = lo << 1 & 0xFFFF; hi = (hi << 1 | 1) & 0xFFFF; shadeShift = shadeShift << 1 & 0xFFFF;
              fetchTile(d);
            }
          } else if (d === 337 || d === 339) {
            if (onNext) {
              bgFetch = true;
              ppuRead(ntAddr());
              if (d === 339 && line < 0 && odd) dot = 340;     // every other frame is one dot shorter
            }
          }
        } else if (line === 241 && d === 1) {
          if (!noVbl) { status |= 0x80; if (ctrl & 0x80) nmiLine = true; }
          noVbl = false;
        }
      }
      if (pending) afterDot();
    }
    function firstDot() {                                      // dot 0
      dot = 0;
      if (++line > 260) {
        line = -1; status &= 0x9F;
        if (onNext) copyRow(oamAddr >> 3, sec & 31);           // the PPU's own fault: it copies 8 bytes of OAM
      } else if (line < 240) { if (on) sec = 0; }
      else if (line === 240) {
        if (on) sec = 0;
        odd = !odd; frames++; frameDone = true;
        if (opt.onFrame) opt.onFrame(nes);
      } else if (line === 241 && opt.onVblank) opt.onVblank(nes);
    }
    function copyRow(from, to) {
      if (from === to) return;
      oam.copyWithin(to << 3, from << 3, (from << 3) + 8); sec2[to] = sec2[from];
      spriteHeight = 0;
    }
    function afterDot() {                                      // register writes that take effect some dots later
      pending = false;
      if (on !== onNext) {
        on = onNext;
        if (line < 240 && !on && dot >= 65 && dot <= 256) oamAddr = oamAddr + 1 & 255;
      }
      const want = (mask & 0x18) !== 0;
      if (onNext !== want) { onNext = want; pending = true; }
      if (vDelay) { if (--vDelay) pending = true; else v = t = vNext; }
      if (incNext) {
        incNext = false;
        if (line >= 240 || !onNext) v = v + (ctrl & 4 ? 32 : 1) & 0x7FFF; else { incX(); incY(); }
      }
      if (rDelay) {
        pending = true;
        if (!--rDelay) { const b = bgFetch; bgFetch = true; readBuffer = ppuRead(v & 0x3FFF); bgFetch = b; incNext = true; }
      }
      if (wDelay) {
        pending = true;
        if (!--wDelay) {
          const to = v & 0x3FFF;
          if (to >= 0x3F00) { pal[to & 31] = wValue & 63; if (!(to & 3)) pal[to & 31 ^ 16] = wValue & 63; colourMask = -1; }
          else vramWrite(to, line >= 240 || !onNext ? wValue : to & 255);
          incNext = true;
        }
      }
    }
    function vramWrite(to, value) {
      if (to < 0x2000) { if (chrRam) chr[chrPages()[to >> 10] | to & 0x3FF] = value; return; }
      const o = to & 0x3FF, which = ntMap >> (to >> 9 & 6) & 3;
      if (which < 2) ciram[which << 10 | o] = value; else if (which === 2 && exMode < 2) exram[o] = value;
    }

    // ---- PPU, a whole line at once. Leaves everything as 341 times step() would
    function evaluateLine() {
      const height = ctrl & 0x20 ? 16 : 8;
      if (oamExposed && spriteHeight) {
        for (let n = 0; n < 64; n++) if (oamWords[n] !== oldOam[n]) { spriteHeight = 0; break; }
      }
      if (spriteHeight !== height) cacheSpriteRows(height);
      const offset = line << 3;
      for (let i = 0; i < 8; i++) secWords[i] = spriteRows[offset + i];
      const flags = rowFlags[line];
      sprite0 = (flags & 1) !== 0;
      status |= flags & 0x20;
    }
    function cacheSpriteRows(height) {
      spriteHeight = height;
      if (oamExposed) oldOam.set(oamWords);
      spriteRows.fill(0xFFFFFFFF);
      rowFlags.fill(0);
      rowSprites.fill(0);
      for (let i = 0; i < 64; i++) {
        const top = oam[i << 2], end = Math.min(top + height, 240);
        for (let row = top; row < end; row++) {
          const count = rowSprites[row];
          if (count >= 8) continue;
          spriteRows[(row << 3) + count] = oamWords[i];
          rowSprites[row] = count + 1;
          if (!i) rowFlags[row] |= 1;
          if (count === 7) {
            // After eight sprites, evaluation walks diagonally through the bytes.
            for (let n = i + 1, m = 0; n < 64; n++, m = m + 1 & 3) {
              const y = oam[n << 2 | m];
              if (row >= y && row < y + height) { rowFlags[row] |= 0x20; break; }
            }
          }
        }
      }
      const lastY = oam[252], end = Math.min(lastY + height, 240);
      // The last rejected Y byte remains in the first empty slot.
      const tail = littleEndian ? 0xFFFFFF00 | lastY : 0x00FFFFFF | lastY << 24;
      for (let row = 0; row < 240; row++) {
        const count = rowSprites[row];
        if (count < 8 && (row < lastY || row >= end)) spriteRows[(row << 3) + count] = tail;
      }
    }
    function updateColours() {
      const colours = mask & 0xE1;
      if (colours === colourMask) {
        if (!palExposed) return;
        let i = 0;
        while (i < 32 && oldPal[i] === pal[i]) i++;
        if (i === 32) return;
      }
      colourMask = colours;
      if (palExposed) oldPal.set(pal);
      const grey = mask & 1 ? 0x30 : 0x3F, tint = (mask & 0xE0) << 1;
      for (let i = 0; i < 32; i++) pixelColours[i] = pal[i] & grey | tint;
      for (let c = 0; c < 4; c++) {
        for (let i = 0; i < 16; i++) {
          const a = pixelColours[i & 3 ? c * 4 + (i & 3) : 0];
          const b = pixelColours[i >> 2 ? c * 4 + (i >> 2) : 0];
          pairColours[c * 16 + i] = littleEndian ? a | b << 16 : b | a << 16;
        }
      }
    }
    // One tile: its bytes to tLo and tHi, its colours to tPal
    function tileNow() {
      const name = nameTable(v), low = v >> 12;
      if (exMode === 1 && inFrame) {
        const e = exram[v & 0x3FF], b = ((e & 0x3F | chrHigh << 6) << 12 | (ctrl & 0x10) << 8 & 0xFFF | name << 4 | low) & chrMask;
        tPal = e >> 6; tLo = chr[b]; tHi = chr[b + 8]; tShade = backgroundShade?.[b] ?? 0;
      } else {
        const addr = (ctrl & 0x10) << 8 | name << 4 | low, b = chrPages()[addr >> 10] | addr & 0x3FF;
        tPal = nameTable(atAddr()) >> (v >> 4 & 4 | v & 2) & 3; tLo = chr[b]; tHi = chr[b + 8]; tShade = backgroundShade?.[b] ?? 0;
      }
    }
    function putTile(tile, p, q, colours, shade) {
      bgOpaque[tile] = p | q;
      const row = PLANE[p & ~shade] | PLANE[q & ~shade] << 1, c = colours << 4, o = tile << 2;
      bgPairs[o] = pairColours[c | row & 15];
      bgPairs[o + 1] = pairColours[c | row >> 4 & 15];
      bgPairs[o + 2] = pairColours[c | row >> 8 & 15];
      bgPairs[o + 3] = pairColours[c | row >> 12];
    }
    function lineBegins() {                                    // the MMC5's part of the first dots
      const first = lastRead === ntAddr() && sameReads === 1;
      lapse(pdots + 1);
      return first;
    }
    function objectsLine() {
      clearObjects();
      slowRead = false;
      if (!fast || sprite0) for (let i = 0; i < 8; i++) if (sec2[i << 2] < 240 || line < 0) loadSprite(i);
      slowRead = true;
      oamAddr = 0;
    }
    function clearObjects() {
      if (anyObject) { objects.fill(0); anyObject = false; objectCount = 0; }
    }
    function line341() {                                       // from dot 340 to dot 340 of the next line
      firstDot();
      const begins = lineBegins(), draw = !fast || anyObject;   // fast: a line only where sprite 0 is, for its hit
      const backdrop = line >= 0 && draw && (mask & 8);
      if (line >= 0) {
        if (draw) updateColours();
        if (backdrop) { putTile(0, lo >> 8, hi >> 8, pal0, shadeShift >> 8); putTile(1, lo & 255, hi & 255, pal1, shadeShift & 255); }
        evaluateLine();
      } else { status &= 0x7F; nmiLine = false; }
      if (begins) ntReads = 0;
      if (inFrame) pickSet();
      if (!draw) {                                             // no picture: only what the MMC5 and v see
        if (begins) lineStart();
        if (needFrame && !inFrame) { needFrame = false; inFrame = true; ntReads = 1; pickSet(); }
        v ^= 0x400;
      } else for (let i = 0; i < 32; i++) {
        if (i === 1 && needFrame && !inFrame) { needFrame = false; inFrame = true; ntReads = 1; pickSet(); }
        tileNow();
        if (i === 0 && begins) lineStart();
        if (backdrop && i < 31) putTile(i + 2, tLo, tHi, tPal, tShade);
        incX();
      }
      incY();
      if (line >= 0 && draw) {
        const o = line << 8;
        if (backdrop) {
          screen.set(bgViews[fineX], o);
          if (!(mask & 2)) screen.fill(pixelColours[0], o, o + 8);
        } else screen.fill(pixelColours[0], o, o + 256);
        if (anyObject && mask & 0x10) {
          const first = mask & 4 ? 0 : 8, firstBg = mask & 2 ? 0 : 8;
          for (let i = 0; i < objectCount; i++) {
            const px = objectX[i];
            if (px < first || px >= 256) continue;
            const at = fineX + px, s = objects[px];
            const solid = backdrop && px >= firstBg && (bgOpaque[at >> 3] & 0x80 >> (at & 7));
            if (s & 0x40 && solid && px !== 255) status |= 0x40;
            if (!solid || !(s & 0x20)) screen[o | px] = pixelColours[s & 0x1F];
          }
        }
      }
      v = v & ~0x41F | t & 0x41F;
      ntReads = begins ? 32 : ntReads + 32;
      if (inFrame) pickSet();
      objectsLine();
      ntReads += 16;
      if (inFrame) pickSet();
      if (line < 0) v = v & ~0x7BE0 | t & 0x7BE0;
      if (fast && !anyObject) { incX(); incX(); } else {
        tileNow(); lo = tLo << 8; hi = tHi << 8; pal0 = tPal; shadeShift = tShade << 8; incX();
        tileNow(); lo |= tLo; hi |= tHi; pal1 = tPal; shadeShift |= tShade; incX();
      }
      sec = 32; bgFetch = true; ntReads += 3;
      lastRead = ntAddr(); sameReads = 1;
      dot = 340;
      const n = line < 0 && odd ? 340 : 341;
      pdots += n; lastReadAt = pdots - (n === 340 ? 0 : 1);
      return n;
    }
    function blankLine() {                                     // rendering is off
      firstDot();
      if (line >= 0 && !fast) screen.fill((mask & 1 ? pal[0] & 0x30 : pal[0]) | (mask & 0xE0) << 1, line << 8, line + 1 << 8);
      else { status &= 0x7F; nmiLine = false; }
      clearObjects();
      dot = 340; pdots += 341;
    }

    function runPpu() {
      while (pdots < dots) {
        if (!pending && !opt.slow) {
          const n = dots - pdots;
          if (line >= 240 && dot < 340 && (line !== 241 || dot > 0)) {       // nothing happens here
            const k = Math.min(n, 340 - dot);
            dot += k; pdots += k; continue;
          }
          if (dot === 340 && n >= 341 && (line < 239 || line === 260)) {
            if (on && onNext && !oamAddr) { line341(); continue; }
            if (!on && !onNext && (v & 0x3F00) !== 0x3F00) { blankLine(); continue; }
          }
        }
        step(); pdots++;
      }
    }
    // Everything the CPU can notice without asking: pictures, vblank, interrupts
    function sync() {
      runPpu();
      if (dots >= frameIrqAt) { frameIrq = true; irq |= 2; frameIrqAt = Infinity; }
      let next;
      if (line >= 240 && line < 260) next = line === 240 ? 340 - dot + 1 : line === 241 && dot < 1 ? 1 : (260 - line) * 341 + 340 - dot;
      else if (line === 260) next = 340 - dot + 330;           // before the end of line -1, which may be short
      else if (line < 0) next = dot < 330 ? 330 - dot : 1;
      else {
        next = (239 - line) * 341 + 341 - dot;
        if (irqOn && !irqPending) {
          // the line on which the count is reached, or the one before it: from there dot by dot
          const until = inFrame || needFrame ? line + irqLine - lineCount - 1 : line;
          if (irqLine > lineCount || !inFrame) next = Math.min(next, until > line ? (until - line) * 341 - dot : 1);
        }
      }
      if (line < 0 && irqOn && dot >= 330) next = 1;
      due = pdots + Math.max(1, next);
      if (frameIrqAt < due) due = frameIrqAt;
    }

    // ---- the CPU's bus
    let busDue = 0;
    function tock() {                                          // the last third of each cycle
      if (++dots >= due) sync();
      nmiPoll = nmiWant;
      if (nmiLine && !nmiBefore) nmiWant = true;
      nmiBefore = nmiLine;
      irqPoll = irqNow; irqNow = irq !== 0 && !fi;
      // Ordinary memory cycles can advance directly until the next scheduled
      // event once DMA is idle and the interrupt latches have settled.
      busDue = dma < 0 && !irq && !irqNow && !irqPoll && !nmiWant && !nmiPoll ? due : 0;
    }
    function rd(addr) {
      if (dots + 3 < busDue) {
        if (addr < 0x2000) { dots += 3; return bus = ram[addr & 0x7FF]; }
        if (addr >= 0x6000 && addr < 0xFFFA) { dots += 3; return bus = prg[cpuMap[addr >> 13] + addr]; }
      }
      busDue = 0;
      if (dma >= 0) runDma(addr);
      if ((dots += 2) >= due) sync();
      if (addr < 0x2000) bus = ram[addr & 0x7FF];
      else if (addr >= 0x6000 && addr < 0xFFFA) bus = prg[cpuMap[addr >> 13] + addr];
      else bus = readIo(addr);
      tock();
      return bus;
    }
    function wr(addr, value) {
      const matches = watched && addr >= watched.address && addr < watched.address + watched.width &&
        (watched.bank === undefined || watched.bank === debugBank(addr));
      const before = matches ? debugRead(addr) : 0;
      if (!matches && dots + 3 < busDue && addr < 0x2000) {
        ram[addr & 0x7FF] = bus = value;
        dots += 3;
        if (writes && writes[addr]) opt.onWrite(addr, value);
        return;
      }
      busDue = 0;
      if ((dots += 2) >= due) sync();
      if (addr < 0x2000) ram[addr & 0x7FF] = value;
      else if (addr >= 0x6000) {
        const page = map[addr >> 13];
        if (canWrite[addr >> 13] || (debugging?.promptRam <= addr && addr < 0xE000 && page === debugging.promptBank * 0x2000)) {
          prg[cpuMap[addr >> 13] + addr] = value;
        }
      }
      else writeIo(addr, value);
      bus = value;
      tock();
      if (writes && writes[addr]) opt.onWrite(addr, value);
      if (matches && before !== debugRead(addr) && !watchHit) {
        watchHit = { address: addr, before, after: debugRead(addr), pc: writerPc, bank: writerBank };
      }
    }
    function runDma(addr) {
      const page = dma << 8;
      dma = -1;
      rd(addr);                                                // the CPU stops
      if ((dots - 5) / 3 & 1) rd(addr);                        // and waits for an even cycle
      for (let i = 0; i < 256; i++) wr(0x2004, rd(page | i));
    }
    function readIo(addr) {
      if (addr < 0x4000) {
        runPpu();
        switch (addr & 7) {
          case 2:
            ppuBus = status | ppuBus & 0x1F;
            status &= 0x7F; latch = false; nmiLine = false;
            if (line === 241 && dot === 0) noVbl = true;
            break;
          case 4: ppuBus = line < 240 && onNext ? (dot >= 257 || !dot ? sec2[sec & 31] : oamByte) : oam[oamAddr]; break;
          case 7:
            if ((v & 0x3FFF) >= 0x3F00) ppuBus = pal[v & 31] & (mask & 1 ? 0x30 : 0x3F) | ppuBus & 0xC0;
            else ppuBus = readBuffer;
            rDelay = 5; pending = true; due = 0;
            break;
        }
        return ppuBus;
      }
      if (addr < 0x4020) {
        if (addr === 0x4015) {
          runApu();
          const s = apu.readStatus() | (frameIrq ? 0x40 : 0) | bus & 0x20;
          if (frameIrq) { frameIrq = false; irq &= ~2; setFrameIrq(); }
          return s;
        }
        if (addr === 0x4016) {
          if (!nes.padConnected) return bus & 0xE0;
          if (strobe) pads = nes.pad;
          const bit = pads >> 7; pads = (pads << 1 | 1) & 255;
          return bus & 0xE0 | bit;
        }
        if (addr === 0x4017) return bus & 0xE0;
        if (liveRegisters && (addr === 0x401A || addr === 0x401B)) return liveRegisters[addr - 0x401A];
        if (addr === 0x401F && opt.onKeys) return opt.onKeys();
        return bus;
      }
      if (addr >= 0xFFFA) {
        if (addr < 0xFFFC) { runPpu(); inFrame = false; lastRead = 0; lineCount = 0; irqPending = false; irq &= ~1; due = 0; pickSet(); }
        return prg[map[7] + (addr & 0x1FFF)];
      }
      if (addr >= 0x5C00) return exMode >= 2 ? exram[addr & 0x3FF] : bus;
      switch (addr) {
        case 0x5204: {
          runPpu(); lapse(dots);
          const s = (irqPending ? 0x80 : 0) | (inFrame ? 0x40 : 0);     // the other bits: 0, as in MesenCE
          irqPending = false; irq &= ~1; due = 0;
          return s;
        }
        case 0x5205: return mulA * mulB & 255;
        case 0x5206: return mulA * mulB >> 8;
        case 0x5010: return 0;                       // the PCM's interrupt, which we do not have, is off
        case 0x5015: runApu(); return apu.readMmc5Status();
      }
      if (addr > 0x5000) warn('read of ' + hex(addr, 4) + ', where the player has nothing');
      return bus;
    }
    function writeIo(addr, value) {
      if (addr < 0x4000) {
        runPpu(); due = 0;
        ppuBus = value;
        const reg = addr & 7;
        if (ppuWarmUntil && cycle() + base < ppuWarmUntil && (reg === 0 || reg === 1 || reg === 5 || reg === 6)) return;
        switch (reg) {
          case 0:
            lapse(dots);
            t = t & ~0xC00 | (value & 3) << 10; ctrl = value;
            nmiLine = (value & 0x80) !== 0 && (status & 0x80) !== 0;
            break;
          case 1: mask = value; if (onNext !== ((mask & 0x18) !== 0)) pending = true; break;
          case 3: oamAddr = value; break;
          case 4:
            if (line >= 240 || !onNext) {
              const byte = (oamAddr & 3) === 2 ? value & 0xE3 : value;
              if (oam[oamAddr] !== byte) { oam[oamAddr] = byte; spriteHeight = 0; }
              oamAddr = oamAddr + 1 & 255;
            }
            else oamAddr = oamAddr + 4 & 0xFC;
            break;
          case 5:
            if (latch) t = t & ~0x73E0 | (value & 0xF8) << 2 | (value & 7) << 12; else { t = t & ~31 | value >> 3; fineX = value & 7; }
            latch = !latch; break;
          case 6:
            if (latch) { t = t & 0xFF00 | value; vNext = t; vDelay = 3; pending = true; } else t = t & 0xFF | (value & 0x3F) << 8;
            latch = !latch; break;
          case 7: wDelay = 5; wValue = value; pending = true; break;
        }
        return;
      }
      if (addr < 0x4020) {
        if (liveRegisters && (addr === 0x401A || addr === 0x401B)) liveRegisters[addr - 0x401A] = value;
        else if (addr === 0x4014) dma = value;
        else if (addr === 0x4016) { strobe = value & 1; if (!strobe) pads = nes.pad; }
        else if (addr <= 0x4017) {
          runApu(); apu.write(addr, value); if (opt.onApu) opt.onApu(addr, value, pc);
          if (addr === 0x4017) { inhibit = (value & 0x40) !== 0; if (inhibit) { frameIrq = false; irq &= ~2; } setFrameIrq(); }
        }
        return;
      }
      if (addr < 0x5000) return;
      if (addr >= 0x5C00) {
        runPpu(); lapse(dots);
        if (exMode < 2) exram[addr & 0x3FF] = inFrame ? value : 0; else if (exMode === 2) exram[addr & 0x3FF] = value;
        return;
      }
      if (addr >= 0x5113 && addr <= 0x5117) { prgReg[addr - 0x5113] = value; mapPrg(); return; }
      if (addr < 0x5020) { runApu(); apu.write(addr, value); if (opt.onApu) opt.onApu(addr, value, pc); return; }
      runPpu(); lapse(dots); due = 0;
      if (addr >= 0x5120 && addr <= 0x512B) { chrReg[addr - 0x5120] = value | chrHigh << 8; lastChr = addr - 0x5120; pickSet(); mapChr(); return; }
      switch (addr) {
        case 0x5100: prgMode = value & 3; mapPrg(); break;
        case 0x5101: chrMode = value & 3; pickSet(); mapChr(); break;
        case 0x5102: protect1 = value & 3; mapPrg(); break;
        case 0x5103: protect2 = value & 3; mapPrg(); break;
        case 0x5104: exMode = value & 3; break;
        case 0x5105: ntMap = value; break;
        case 0x5106: fillTile = value; break;
        case 0x5107: fillPal = value & 3; break;
        case 0x5130: chrHigh = value & 3; break;
        case 0x5200: if (value & 0x80) warn('the MMC5\'s split screen ($5200) is not emulated: the picture will be wrong'); break;
        case 0x5201: case 0x5202: break;                       // of the split screen
        case 0x5203: irqLine = value; break;
        case 0x5204: irqOn = (value & 0x80) !== 0; if (!irqOn) irq &= ~1; else if (irqPending) irq |= 1; break;
        case 0x5205: mulA = value; break;
        case 0x5206: mulB = value; break;
        default: warn('write of ' + hex(value, 2) + ' to ' + hex(addr, 4) + ', where the player has nothing');
      }
    }
    function runApu() {
      const now = cycle() + base;
      if (now <= apuAt) return;
      if (!fast) {
        if (mixAudio) apu.run(now - apuAt); else apu.runSilent(now - apuAt);
      }
      apuAt = now;
    }
    function setFrameIrq() { frameIrqAt = inhibit || fast ? Infinity : dots + 3 * apu.untilIrq(); due = busDue = 0; }
    apu.fetch = addr => prg[map[addr >> 13] + (addr & 0x1FFF)];

    // ---- 6502 instructions
    const flags = () => fn & 0x80 | (fv ? 0x40 : 0) | 0x20 | (fd ? 8 : 0) | (fi ? 4 : 0) | (fz ? 0 : 2) | fc;
    const setFlags = p => { fn = p; fv = p & 0x40; fd = p & 8; fi = p & 4; fz = p & 2 ? 0 : 1; fc = p & 1; };
    const push = value => { wr(0x100 | sp, value); sp = sp - 1 & 255; };
    const pull = () => { sp = sp + 1 & 255; return rd(0x100 | sp); };
    function next() { const b = rd(pc); pc = pc + 1 & 0xFFFF; return b; }
    // addresses of operands; w: the instruction writes, so it always takes the extra cycle
    const zpx = () => { const z = next(); rd(z); return z + x & 255; };
    const zpy = () => { const z = next(); rd(z); return z + y & 255; };
    function abs() {
      if (dots + 6 < busDue && (pc & 0x1FFF) !== 0x1FFF && pc >= 0x6000 && pc < 0xFFF9) {
        const at = cpuMap[pc >> 13] + pc;
        const low = prg[at];
        bus = prg[at + 1];
        dots += 6; pc += 2;
        return low | bus << 8;
      }
      const low = next();
      return low | next() << 8;
    }
    function index(at, by, w) {
      const to = at + by & 0xFFFF;
      if (w || (at ^ to) & 0xFF00) rd(at & 0xFF00 | to & 0xFF);
      return to;
    }
    const absx = w => index(abs(), x, w), absy = w => index(abs(), y, w);
    const indx = () => { let z = next(); rd(z); z = z + x & 255; const l = rd(z); return l | rd(z + 1 & 255) << 8; };
    const indy = w => { const z = next(), l = rd(z); return index(l | rd(z + 1 & 255) << 8, y, w); };

    const nz = value => { fn = fz = value; return value; };
    const lda = value => { a = fn = fz = value; };
    const ora = value => { a = fn = fz = a | value; };
    const and = value => { a = fn = fz = a & value; };
    const eor = value => { a = fn = fz = a ^ value; };
    const adc = value => { const s = a + value + fc; fv = (a ^ s) & (value ^ s) & 0x80; fc = s >> 8; a = fn = fz = s & 255; };
    const cmp = (r, value) => { fc = r >= value ? 1 : 0; fn = fz = r - value & 255; };
    const bit = value => { fn = value; fv = value & 0x40; fz = a & value; };
    const asl = m => { fc = m >> 7; return nz(m << 1 & 255); };
    const lsr = m => { fc = m & 1; return nz(m >> 1); };
    const rol = m => { const c = fc; fc = m >> 7; return nz(m << 1 & 255 | c); };
    const ror = m => { const c = fc << 7; fc = m & 1; return nz(m >> 1 | c); };
    const inc = m => nz(m + 1 & 255), dec = m => nz(m - 1 & 255);
    const change = (at, op) => { const m = rd(at); wr(at, m); wr(at, op(m)); };
    let runningFrame = false;
    function peekMemory(addr) {
      if (addr < 0x2000) return ram[addr & 0x7FF];
      return addr >= 0x6000 && addr < 0xFFFA ? prg[cpuMap[addr >> 13] + addr] : -1;
    }
    function waitLoop(length) {
      // These backward branches poll ordinary RAM. Advance whole iterations
      // only between scheduled events and only when no debugger hook can run.
      if (pc < 0x6000 || (pc & 0xFF) + length > 255 || pc + length >= 0xFFFA) return;
      if (watch) for (let i = 0; i < length; i++) if (watch[pc + i]) return;
      const o = cpuMap[pc >> 13] + pc;
      let cost, value = a, rhs, overflow = fv;
      if (length === 4 && prg[o] === 0xC5 && prg[o + 2] === 0xF0) { cost = 6; rhs = ram[prg[o + 1]]; }
      else if (length === 5 && prg[o] === 0xCD && prg[o + 3] === 0xF0) {
        cost = 7; rhs = peekMemory(prg[o + 1] | prg[o + 2] << 8);
      }
      else if (length === 8 && prg[o] === 0xAD && prg[o + 3] === 0xCD && prg[o + 6] === 0xF0) {
        cost = 11; value = peekMemory(prg[o + 1] | prg[o + 2] << 8); rhs = peekMemory(prg[o + 4] | prg[o + 5] << 8);
      } else if (length === 11 && prg[o] === 0xAD && prg[o + 3] === 0x38 && prg[o + 4] === 0xED &&
        prg[o + 7] === 0xC9 && prg[o + 9] === 0x90) {
        const left = peekMemory(prg[o + 1] | prg[o + 2] << 8), right = peekMemory(prg[o + 5] | prg[o + 6] << 8);
        if (left < 0 || right < 0) return;
        const sum = left + (right ^ 255) + 1;
        overflow = (left ^ sum) & ((right ^ 255) ^ sum) & 0x80;
        cost = 15; value = sum & 255; rhs = prg[o + 8];
      } else return;
      if (value < 0 || rhs < 0 || (length === 11 ? value >= rhs : value !== rhs)) return;
      const dotsPerLoop = cost * 3;
      const rounds = Math.floor((busDue - 1 - dots) / dotsPerLoop);
      if (!rounds) return;
      a = value; fv = overflow; cmp(a, rhs);
      // Each iteration ends by reading the same fall-through byte.
      dots += rounds * dotsPerLoop;
    }
    function branch(yes) {
      const by = next();
      if (!yes) return;
      const to = pc + (by << 24 >> 24) & 0xFFFF;
      if (irqNow && !irqPoll) irqNow = false;                  // a taken branch delays an interrupt that has just come
      const crossed = (pc ^ to) & 0xFF00;
      const dummy = pc & 0xFF00 | to & 0xFF;
      const end = crossed ? dummy : pc, cost = crossed ? 6 : 3;
      if (dots + cost < busDue && pc >= 0x6000 && pc < 0xFFFA && end < 0xFFFA) {
        bus = prg[cpuMap[end >> 13] + end]; dots += cost;
      } else {
        rd(pc);
        if (crossed) rd(dummy);
      }
      pc = to;
      if (runningFrame && !frameDone && dots + 18 < busDue &&
        (by === 0xFB || by === 0xF8 || by === 0xF5 || by === 0xFC && !fast)) waitLoop(256 - by);
    }
    function interrupt(brk) {
      push(pc >> 8); push(pc & 255);
      let vector = 0xFFFE;
      if (nmiWant) { nmiWant = false; vector = 0xFFFA; }
      push(flags() | (brk ? 0x10 : 0));
      fi = 4;
      const l = rd(vector); pc = l | rd(vector + 1) << 8;
    }

    // fast: a loop "cmp zp / beq back" waiting for the NMI to change the byte goes round without being run,
    // whole rounds of 6 cycles, until just before the next thing the PPU, the MMC5 or the APU does
    let idle = -1;
    function skipIdle() {
      const o = map[pc >> 13] + (pc & 0x1FFF);
      if (pc < 0x8000 || (pc & 0x1FFF) > 0x1FFC || prg[o] !== 0xC5 || prg[o + 2] !== 0xF0 || prg[o + 3] !== 0xFC ||
        ram[prg[o + 1]] !== a || (pc >> 8) !== (pc + 4 >> 8) || dma >= 0 || nmiWant || nmiPoll || irqPoll || irqNow || irq) { idle = -1; return; }
      if (idle !== pc) { idle = pc; return; }                  // once round as it is, then the rest at once
      const k = Math.floor((due - dots - 24) / 18);
      if (k > 0) dots += 18 * k;
    }
    function instruction() {
      if (watched) { writerPc = pc; writerBank = debugBank(pc); }
      if (watch && watch[pc]) opt.onExec(pc);
      if (fast) skipIdle();
      const op = next();
      switch (op) {
        case 0xA9: lda(next()); break;
        case 0xA5: lda(rd(next())); break;
        case 0xB5: lda(rd(zpx())); break;
        case 0xAD: lda(rd(abs())); break;
        case 0xBD: lda(rd(absx(false))); break;
        case 0xB9: lda(rd(absy(false))); break;
        case 0xA1: lda(rd(indx())); break;
        case 0xB1: lda(rd(indy(false))); break;
        case 0xA2: x = nz(next()); break;
        case 0xA6: x = nz(rd(next())); break;
        case 0xB6: x = nz(rd(zpy())); break;
        case 0xAE: x = nz(rd(abs())); break;
        case 0xBE: x = nz(rd(absy(false))); break;
        case 0xA0: y = nz(next()); break;
        case 0xA4: y = nz(rd(next())); break;
        case 0xB4: y = nz(rd(zpx())); break;
        case 0xAC: y = nz(rd(abs())); break;
        case 0xBC: y = nz(rd(absx(false))); break;
        case 0x85: wr(next(), a); break;
        case 0x95: wr(zpx(), a); break;
        case 0x8D: wr(abs(), a); break;
        case 0x9D: wr(absx(true), a); break;
        case 0x99: wr(absy(true), a); break;
        case 0x81: wr(indx(), a); break;
        case 0x91: wr(indy(true), a); break;
        case 0x86: wr(next(), x); break;
        case 0x96: wr(zpy(), x); break;
        case 0x8E: wr(abs(), x); break;
        case 0x84: wr(next(), y); break;
        case 0x94: wr(zpx(), y); break;
        case 0x8C: wr(abs(), y); break;
        case 0xAA: rd(pc); x = nz(a); break;
        case 0x8A: rd(pc); a = nz(x); break;
        case 0xA8: rd(pc); y = nz(a); break;
        case 0x98: rd(pc); a = nz(y); break;
        case 0xBA: rd(pc); x = nz(sp); break;
        case 0x9A: rd(pc); sp = x; break;
        case 0x48: rd(pc); push(a); break;
        case 0x08: rd(pc); push(flags() | 0x10); break;
        case 0x68: rd(pc); rd(0x100 | sp); a = nz(pull()); break;
        case 0x28: rd(pc); rd(0x100 | sp); setFlags(pull()); break;
        case 0x69: adc(next()); break;
        case 0x65: adc(rd(next())); break;
        case 0x75: adc(rd(zpx())); break;
        case 0x6D: adc(rd(abs())); break;
        case 0x7D: adc(rd(absx(false))); break;
        case 0x79: adc(rd(absy(false))); break;
        case 0x61: adc(rd(indx())); break;
        case 0x71: adc(rd(indy(false))); break;
        case 0xE9: adc(next() ^ 255); break;
        case 0xE5: adc(rd(next()) ^ 255); break;
        case 0xF5: adc(rd(zpx()) ^ 255); break;
        case 0xED: adc(rd(abs()) ^ 255); break;
        case 0xFD: adc(rd(absx(false)) ^ 255); break;
        case 0xF9: adc(rd(absy(false)) ^ 255); break;
        case 0xE1: adc(rd(indx()) ^ 255); break;
        case 0xF1: adc(rd(indy(false)) ^ 255); break;
        case 0x29: and(next()); break;
        case 0x25: and(rd(next())); break;
        case 0x35: and(rd(zpx())); break;
        case 0x2D: and(rd(abs())); break;
        case 0x3D: and(rd(absx(false))); break;
        case 0x39: and(rd(absy(false))); break;
        case 0x21: and(rd(indx())); break;
        case 0x31: and(rd(indy(false))); break;
        case 0x09: ora(next()); break;
        case 0x05: ora(rd(next())); break;
        case 0x15: ora(rd(zpx())); break;
        case 0x0D: ora(rd(abs())); break;
        case 0x1D: ora(rd(absx(false))); break;
        case 0x19: ora(rd(absy(false))); break;
        case 0x01: ora(rd(indx())); break;
        case 0x11: ora(rd(indy(false))); break;
        case 0x49: eor(next()); break;
        case 0x45: eor(rd(next())); break;
        case 0x55: eor(rd(zpx())); break;
        case 0x4D: eor(rd(abs())); break;
        case 0x5D: eor(rd(absx(false))); break;
        case 0x59: eor(rd(absy(false))); break;
        case 0x41: eor(rd(indx())); break;
        case 0x51: eor(rd(indy(false))); break;
        case 0xC9: cmp(a, next()); break;
        case 0xC5: cmp(a, rd(next())); break;
        case 0xD5: cmp(a, rd(zpx())); break;
        case 0xCD: cmp(a, rd(abs())); break;
        case 0xDD: cmp(a, rd(absx(false))); break;
        case 0xD9: cmp(a, rd(absy(false))); break;
        case 0xC1: cmp(a, rd(indx())); break;
        case 0xD1: cmp(a, rd(indy(false))); break;
        case 0xE0: cmp(x, next()); break;
        case 0xE4: cmp(x, rd(next())); break;
        case 0xEC: cmp(x, rd(abs())); break;
        case 0xC0: cmp(y, next()); break;
        case 0xC4: cmp(y, rd(next())); break;
        case 0xCC: cmp(y, rd(abs())); break;
        case 0x24: bit(rd(next())); break;
        case 0x2C: bit(rd(abs())); break;
        case 0xE8: rd(pc); x = nz(x + 1 & 255); break;
        case 0xC8: rd(pc); y = nz(y + 1 & 255); break;
        case 0xCA: rd(pc); x = nz(x - 1 & 255); break;
        case 0x88: rd(pc); y = nz(y - 1 & 255); break;
        case 0xE6: change(next(), inc); break;
        case 0xF6: change(zpx(), inc); break;
        case 0xEE: change(abs(), inc); break;
        case 0xFE: change(absx(true), inc); break;
        case 0xC6: change(next(), dec); break;
        case 0xD6: change(zpx(), dec); break;
        case 0xCE: change(abs(), dec); break;
        case 0xDE: change(absx(true), dec); break;
        case 0x0A: rd(pc); a = asl(a); break;
        case 0x06: change(next(), asl); break;
        case 0x16: change(zpx(), asl); break;
        case 0x0E: change(abs(), asl); break;
        case 0x1E: change(absx(true), asl); break;
        case 0x4A: rd(pc); a = lsr(a); break;
        case 0x46: change(next(), lsr); break;
        case 0x56: change(zpx(), lsr); break;
        case 0x4E: change(abs(), lsr); break;
        case 0x5E: change(absx(true), lsr); break;
        case 0x2A: rd(pc); a = rol(a); break;
        case 0x26: change(next(), rol); break;
        case 0x36: change(zpx(), rol); break;
        case 0x2E: change(abs(), rol); break;
        case 0x3E: change(absx(true), rol); break;
        case 0x6A: rd(pc); a = ror(a); break;
        case 0x66: change(next(), ror); break;
        case 0x76: change(zpx(), ror); break;
        case 0x6E: change(abs(), ror); break;
        case 0x7E: change(absx(true), ror); break;
        case 0x10: branch(!(fn & 0x80)); break;
        case 0x30: branch((fn & 0x80) !== 0); break;
        case 0x50: branch(!fv); break;
        case 0x70: branch(fv !== 0); break;
        case 0x90: branch(!fc); break;
        case 0xB0: branch(fc !== 0); break;
        case 0xD0: branch(fz !== 0); break;
        case 0xF0: branch(fz === 0); break;
        case 0x4C: pc = abs(); break;
        case 0x6C: { const at = abs(), l = rd(at); pc = l | rd(at & 0xFF00 | at + 1 & 0xFF) << 8; break; }
        case 0x20: { const l = next(); rd(0x100 | sp); push(pc >> 8); push(pc & 255); pc = l | rd(pc) << 8; break; }
        case 0x60: { rd(pc); rd(0x100 | sp); const l = pull(); pc = l | pull() << 8; rd(pc); pc = pc + 1 & 0xFFFF; break; }
        case 0x40: { rd(pc); rd(0x100 | sp); setFlags(pull()); const l = pull(); pc = l | pull() << 8; break; }
        case 0x00: next(); interrupt(true); nmiPoll = false; break;
        case 0x18: rd(pc); fc = 0; break;
        case 0x38: rd(pc); fc = 1; break;
        case 0x58: rd(pc); fi = 0; break;
        case 0x78: rd(pc); fi = 4; break;
        case 0xB8: rd(pc); fv = 0; break;
        case 0xD8: rd(pc); fd = 0; break;
        case 0xF8: rd(pc); fd = 8; break;
        case 0xEA: rd(pc); break;
        default:
          if (!stuck) warn('undocumented instruction ' + hex(op, 2) + ' at ' + hex(pc - 1 & 0xFFFF, 4) + ': the CPU stops');
          stuck = true; pc = pc - 1 & 0xFFFF; nmiPoll = irqPoll = false;
      }
      if (nmiPoll || irqPoll) { rd(pc); rd(pc); interrupt(false); }
    }

    // The counts of dots start over from time to time, so that they stay small
    function rebase() {
      const k = 6 * 1000000;
      if (dots < 2 * k) return;
      dots -= k; pdots -= k; due -= k; busDue = Math.max(0, busDue - k); lastReadAt -= k; frameIrqAt -= k; base += k / 3;
    }

    const nes = {
      pad: 0, padConnected: true, screen, ram, exram, vram: ciram, prgRam: prg.subarray(romSize), warnings: said, setRate: hz => apu.setRate(hz), speed: k => apu.speed(k),
      setBackgroundShade(mask) {
        if (mask !== null && (chrRam || mask.length !== chr.length)) throw RangeError('Background shade does not match cartridge CHR.');
        backgroundShade = mask;
        shadeShift = tShade = 0;
      },
      get oam() { oamExposed = true; return oam; },
      get palette() { palExposed = true; return pal; },
      frame() {
        frameDone = false;
        const wasRunning = runningFrame;
        runningFrame = true;
        try { while (!frameDone) instruction(); } finally { runningFrame = wasRunning; }
        rebase();
      },
      instruction() {
        const wasRunning = runningFrame;
        runningFrame = false;
        try { instruction(); } finally { runningFrame = wasRunning; }
      },
      // Soft reset leaves RAM, palette, OAM and the cartridge's current mappings in place.
      // A front-loading NES also resets the PPU control and inhibits control writes briefly.
      reset({cpuOnly = false} = {}) {
        busDue = 0;
        fi = 4; fd = 0; nmiWant = nmiPoll = irqNow = irqPoll = false; stuck = false; dma = -1;
        if (!cpuOnly) {
          ctrl = mask = 0; on = onNext = false; latch = false;
          nmiLine = nmiBefore = false; pending = false; vDelay = wDelay = rDelay = 0; incNext = false;
          ppuWarmUntil = cycle() + base + 29658;
          pickSet(); due = 0;
        }
        rd(pc); rd(pc);
        for (let i = 0; i < 3; i++) { rd(0x100 | sp); sp = sp - 1 & 255; }
        const lo = rd(0xFFFC); pc = lo | rd(0xFFFD) << 8;
        nmiWant = nmiPoll = irqNow = irqPoll = false;
      },
      soundState() { runApu(); return apu.state(); },
      // Bits 0 through 4 are pulse 1, pulse 2, triangle and the two MMC5 pulses.
      activeTones() { runApu(); return apu.activeTones(); },
      sound() { runApu(); return apu.take(); },
      get frames() { return frames; },
      get accesses() { return Math.floor((pdots - 4) / 3) + base; },         // in onFrame: CPU cycles done, as MesenCE counts them
      get fast() { return fast; }, set fast(f) { fast = !!f; },
      get cycles() { return (dots - 4) / 3 + base; },
      get state() { return { pc, a, x, y, sp, p: flags(), line, dot, v, t, fineX, ctrl, mask, exMode, inFrame, lineCount, oamAddr, sec }; },
    };

    const debugBank = address => {
      const page = map[address >> 13];
      return page < romSize ? page >> 13 : (page - romSize) >> 13;
    };
    const debugRead = address => address < 0x2000 ? ram[address & 0x7FF] : prg[cpuMap[address >> 13] + address];
    if (debugging) {
      const memories = [ram, nes.prgRam, ciram, exram, oam, pal, sec2, objects, objectX, oldOam, spriteRows, rowSprites, rowFlags, bgPixels, bgOpaque, pairColours, pixelColours, oldPal, screen, chrReg, liveRegisters, ...(chrRam ? [chr] : [])];
      const physical = (address, bank) => (bank === undefined ? map[address >> 13] : bank * 0x2000) + (address & 0x1FFF);
      const prompt = prg.subarray(debugging.promptBank * 0x2000 + (debugging.promptRam & 0x1FFF),
        (debugging.promptBank + 1) * 0x2000);
      nes.debug = {
        get pc() { return pc; },
        get stuck() { return stuck; },
        bank: debugBank,
        watch(target) { watched = target; watchHit = undefined; },
        get watchHit() { return watchHit; },
        read(address, bank) {
          if (address < 0x2000) return ram[address & 0x7FF];
          if (address < 0x6000) throw Error('peek requires a RAM or PRG address');
          return prg[physical(address, address < 0x8000 && bank !== undefined ? (romSize >> 13) + bank : bank)];
        },
        write(address, value, bank) {
          if (address < 0x2000) ram[address & 0x7FF] = value;
          else if (address >= 0x6000) prg[physical(address, address < 0x8000 && bank !== undefined ? (romSize >> 13) + bank : bank)] = value;
          else throw Error('poke requires a RAM or PRG address');
        },
        enter(address, bank, returned, registers = {}) {
          const saved = { pc, a, x, y, sp, p: flags(), bank: prgReg[3], mirror: ram[0x6CE] };
          if (bank !== undefined) { prgReg[3] = ram[0x6CE] = bank | 128; mapPrg(); }
          ram[0x100 | sp] = (returned - 1) >> 8;
          ram[0x100 | (sp - 1 & 255)] = returned - 1;
          sp = sp - 2 & 255;
          pc = address;
          a = registers.a ?? a;
          x = registers.x ?? x;
          y = registers.y ?? y;
          return saved;
        },
        leave(saved) {
          ({ pc, a, x, y, sp } = saved);
          setFlags(saved.p);
          ram[0x6CE] = saved.mirror;
          prgReg[3] = saved.bank;
          mapPrg();
        },
        rebase,
        seek(address) { pc = address; },
        snapshot() {
          return { registers: [
          dots, pdots, due, apuAt, base, ppuWarmUntil, busDue, runningFrame,
          a, x, y, sp, pc, fc, fz, fi, fd, fv, fn, nmiLine, nmiBefore, nmiWant, nmiPoll, irq, irqNow, irqPoll, dma, bus, stuck, frameIrqAt, frameIrq, inhibit, strobe, pads,
          line, dot, odd, frames, frameDone, v, t, fineX, latch, ctrl, mask, status, ppuBus, readBuffer, on, onNext, pending, vDelay, vNext, wDelay, wValue, rDelay, incNext,
          lo, hi, pal0, pal1, tAddr, tPal, tLo, tHi, oamAddr, sec, found, evalDone, sprite0, sprites, overCount, oamByte, noVbl, anyObject, objectCount, spriteHeight, oamExposed, colourMask, palExposed, slowRead, idle,
          prgMode, chrMode, protect1, protect2, exMode, ntMap, fillTile, fillPal, chrHigh, lastChr, irqLine, irqOn, irqPending, lineCount, inFrame, needFrame,
          lastRead, sameReads, lastReadAt, bgFetch, ntReads, useA, exLast, exCount, exBank, mulA, mulB, fast,
          ], memory: memories.map(bytes => bytes.slice()), prgReg: [...prgReg],
            apu: apu.snapshot(), prompt: prompt.slice(), pad: nes.pad, padConnected: nes.padConnected, warnings: [...said] };
        },
        restore(state) {
          [
          dots, pdots, due, apuAt, base, ppuWarmUntil, busDue, runningFrame,
          a, x, y, sp, pc, fc, fz, fi, fd, fv, fn, nmiLine, nmiBefore, nmiWant, nmiPoll, irq, irqNow, irqPoll, dma, bus, stuck, frameIrqAt, frameIrq, inhibit, strobe, pads,
          line, dot, odd, frames, frameDone, v, t, fineX, latch, ctrl, mask, status, ppuBus, readBuffer, on, onNext, pending, vDelay, vNext, wDelay, wValue, rDelay, incNext,
          lo, hi, pal0, pal1, tAddr, tPal, tLo, tHi, oamAddr, sec, found, evalDone, sprite0, sprites, overCount, oamByte, noVbl, anyObject, objectCount, spriteHeight, oamExposed, colourMask, palExposed, slowRead, idle,
          prgMode, chrMode, protect1, protect2, exMode, ntMap, fillTile, fillPal, chrHigh, lastChr, irqLine, irqOn, irqPending, lineCount, inFrame, needFrame,
          lastRead, sameReads, lastReadAt, bgFetch, ntReads, useA, exLast, exCount, exBank, mulA, mulB, fast,
          ] = state.registers;
          memories.forEach((bytes, i) => bytes.set(state.memory[i]));
          prgReg.splice(0, prgReg.length, ...state.prgReg);
          prompt.set(state.prompt);
          apu.restore(state.apu);
          nes.pad = state.pad;
          nes.padConnected = state.padConnected;
          said.clear();
          for (const warning of state.warnings) said.add(warning);
          mapPrg();
          mapChr();
        },
      };
    }

    // Deterministically exercise unspecified power-on contents. The hardware
    // guarantees a ROM mapping for the reset vector; CPU/PPU phase is independent.
    if (opt.powerOnSeed != null) {
      let seed = opt.powerOnSeed >>> 0;
      const byte = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed >>> 24; };
      for (const memory of [ram, nes.prgRam, ciram, exram, oam, pal]) for (let i = 0; i < memory.length; i++) memory[i] = byte();
      for (let i = 0; i < pal.length; i++) pal[i] &= 63;
      for (let i = 2; i < oam.length; i += 4) oam[i] &= 0xE3;
      a = byte(); x = byte(); y = byte(); sp = byte(); setFlags(byte() | 4);
      v = byte() | (byte() & 0x7F) << 8; t = byte() | (byte() & 0x7F) << 8;
      fineX = byte() & 7; oamAddr = byte(); latch = !!(byte() & 1); status = byte() & 0xE0;
      prgMode = byte() & 3; chrMode = byte() & 3;
      protect1 = byte() & 3; protect2 = byte() & 3; exMode = byte() & 3;
      ntMap = byte(); fillTile = byte(); fillPal = byte() & 3; chrHigh = byte() & 3;
      for (let i = 0; i < 4; i++) prgReg[i] = byte();
      for (let i = 0; i < chrReg.length; i++) chrReg[i] = byte() | (byte() & 3) << 8;
      mulA = byte(); mulB = byte(); irqLine = byte(); irqPending = !!(byte() & 1); irqOn = !!(byte() & 1);
      if (irqPending && irqOn) irq |= 1;
      mapPrg(); mapChr(); pickSet();
      ppuWarmUntil = 29658;
    }
    if (opt.ppuPhase != null) dot = 340 - (opt.ppuPhase % 3);
    pc = prg[map[7] + 0x1FFC] | prg[map[7] + 0x1FFD] << 8;
    for (let i = 0; i < 8; i++) { if ((dots += 2) >= due) sync(); tock(); }
    setFrameIrq();
    return nes;
  }
  createNes.PALETTE = PALETTE;
  return createNes;
});
