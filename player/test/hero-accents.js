'use strict';

const assert = require('node:assert/strict');
const { damselOutline } = require('../../compiler/art-damsel');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(process.argv[2] ?? path.join(__dirname, '../..'));
const target = process.argv[3] && path.resolve(process.argv[3]);
process.chdir(root);
const file = path.join(root, 'build/title/title.nes');
const rom = fs.readFileSync(file);
const readSymbols = name => Object.fromEntries(fs.readFileSync(path.join(path.dirname(file), name + '.sym'), 'latin1')
  .trim().split('\n').map(row => [row.slice(5), parseInt(row, 16)]));
const sym = { ...readSymbols('title'), ...readSymbols('game') };
const chrOffset = 16 + rom[4] * 16384;
const createNes = require(path.join(root, 'player/nes'));
const { Machine } = require(path.join(root, 'tools/live-machine'));
const { SCENES } = require(path.join(root, 'tools/shots'));
const { ANIMS, withGuests, heroPage, heroAliases } = require(path.join(root, 'compiler/game-bank'));
const { VARIANTS, nameOf, WORN, wearName } = require(path.join(root, 'compiler/hero-poses'));
const { image, blit, scale } = require(path.join(root, 'compiler/art-images'));
const { encodePng } = require(path.join(root, 'tools/png'));
const heroes = [['Spelunker', ''], ['Damsel', 'DAMSEL'], ['Tunnel Man', 'TUNNEL']];
const areas = [['Mines', 'dice'], ['Jungle', 'graveyard'], ['Ice Caves', 'ice-frozen-caveman'], ['Temple', 'temple-play']];
const previews = [
  ['Standing', 'STAND', 0], ['Running', 'RUN', 1], ['Climbing', 'CLIMB', 2], ['Falling', 'FALL', 0],
  ['Cape open', 'FALL', 0, 'CAPE_OPEN'], ['Jetpack', 'JUMP', 0, 'JET_SIDE'],
  ['Climbing with cape', 'CLIMB', 2, 'CAPE_BACK'], ['Climbing with jetpack', 'CLIMB', 2, 'JET_BACK'],
];
const counts = { bodyFrames: 0, opaquePixels: 0, hairPixels: 0, backShades: 0, facings: 0, visibleAccents: 0,
  crowdedFallbacks: 0, captures: 0, outlinePixels: 0 };
const { source } = require(path.join(root, 'compiler/art-images'));
const artSource = source(path.join(root, 'build/orig'));
const strip = image(1068, 98 + areas.length * 3 * 131);
strip.data.fill(0x16);
for (let i = 3; i < strip.data.length; i += 4) strip.data[i] = 255;
const labels = [];
function label(x, y, size, value) {
  labels.push('-font', 'Helvetica', '-pointsize', String(size), '-fill', '#EEF1F3', '-annotate', '+' + x + '+' + y, value);
}
label(18, 31, 23, 'Heroes in the NES cartridge');
label(18, 55, 13, 'Each pair shows left and right. Frames are captured from the running ROM at 2×.');
previews.forEach(([name], i) => {
  label(155 + i * 113, 76, 12, name.replace('Climbing with ', 'Climb + '));
  label(174 + i * 113, 92, 11, 'L');
  label(228 + i * 113, 92, 11, 'R');
});
const aliases = heroAliases();

function art(area) {
  const dir = path.join(root, 'build/art', area.toLowerCase().split(' ')[0], 'window');
  const read = name => fs.readFileSync(path.join(dir, name));
  const sprites = JSON.parse(read('sprites.json'));
  const layout = JSON.parse(read('sprite-window-layout.json'));
  const region = area === 'Mines' ? 0 : JSON.parse(read('../area-layout.json')).chrHigh;
  const chunks = Buffer.concat(Array.from({ length: layout.chunkCount }, (_, i) => read('schr' + (i ? '-' + i : '') + '.bin')));
  const pages = new Map();
  function frame(name, phase) {
    const { page, frames } = sprites[name];
    if (!pages.has(page)) {
      const suffix = page ? '-' + page : '';
      pages.set(page, ['frames', 'frame-banks'].map(base => read(base + suffix + '.bin')));
    }
    const [table, banks] = pages.get(page), id = frames[phase], at = table.readUInt16LE(1 + 2 * id);
    const pieces = Array.from({ length: table[at] }, (_, i) => {
      const p = at + 1 + i * 4;
      return [table.readInt8(p), table[p + 1], table[p + 2], table.readInt8(p + 3)];
    });
    const bank = banks[id];
    if (bank !== 255) for (const [, tile] of pieces) {
      const pair = (tile & 62) * 16;
      const at = chrOffset + (region * 256 + layout.spriteBase1K + bank) * 1024 + pair;
      const from = bank * 1024 + pair;
      assert(rom.subarray(at, at + 32).equals(chunks.subarray(from, from + 32)), area + ' ROM CHR ' + name + '-' + phase);
    }
    return { pieces, bank, key: page + ':' + id, id, page };
  }
  function checkBody(name, phase, originalName, body, head) {
    const original = artSource.sprite(originalName, phase), { w, h, data } = original;
    const { ox, oy } = artSource.sprites.get(originalName);
    function inks(layer) {
      const result = new Map();
      for (const [dy, tile, attr, dx] of layer.pieces) {
        const pair = layer.bank * 1024 + (tile & 62) * 16;
        for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) {
          const row = attr & 128 ? 15 - y : y, bit = attr & 64 ? x : 7 - x, at = pair + row + (row & 8);
          const ink = (chunks[at] >> bit & 1) | (chunks[at + 8] >> bit & 1) << 1;
          const u = ox + dx + x, v = oy + dy + y;
          if (ink && u >= 0 && u < w && v >= 0 && v < h) result.set(v * w + u, (attr & 3) * 4 + ink);
        }
      }
      return result;
    }
    const cover = inks(body), accents = inks(head);
    const damsel = name.startsWith('sPoseDAMSEL'), back = /^sTunnel(?:Climb(?:2|3)?|Exit)$/.test(originalName);
    const rim = damsel ? damselOutline(original).rim : new Set();
    for (let i = 0; i < w * h; i++) if (data[i * 4 + 3] >= 128) {
      const at = name + ' phase ' + phase + ' at ' + i % w + ',' + Math.floor(i / w);
      if (rim.has(i)) {
        assert(!cover.has(i) && !accents.has(i), 'opaque Damsel outline in ' + at);
        counts.outlinePixels++;
        continue;
      }
      assert(cover.has(i), 'hole in ' + at);
      counts.opaquePixels++;
      const color = data.readUIntBE(i * 4, 3);
      if (damsel && (color === 0xfcff21 || color === 0xfff568)) {
        assert.equal(accents.get(i) ?? cover.get(i), 14, name + ' yellow hair');
        counts.hairPixels++;
      }
      if (damsel && (color === 0xc87a2c || color === 0xff9519)) {
        assert.equal(accents.get(i), color === 0xc87a2c ? 1 : 2, name + ' warm hair shadows');
        counts.hairPixels++;
      }
      if (back && (color === 0x001035 || color === 0x002681)) {
        assert.equal(cover.get(i), color === 0x001035 ? 2 : 3, name + ' dark back shades');
        counts.backShades++;
      }
    }
    counts.bodyFrames++;
  }
  return { sprites, frame, read, checkBody };
}
function screenCrop(nes, x, y) {
  const pixels = image(27, 42);
  for (let j = 0; j < pixels.h; j++) for (let i = 0; i < pixels.w; i++) {
    const ink = nes.screen[(y - 22 + j) * 256 + x - 13 + i];
    pixels.data.writeUInt32BE((createNes.PALETTE[ink] * 256 + 255) >>> 0, (j * pixels.w + i) * 4);
  }
  return pixels;
}

const mine = art('Mines');
const primary = withGuests(mine.read, mine.sprites).at;
const costumes = [false, true].map(dame => heroPage(mine.read, mine.sprites, dame, aliases[0]).at);
for (const [areaIndex, [area, scene]] of areas.entries()) {
  if (process.env.WHO_AREA && process.env.WHO_AREA !== area) continue;
  const drawing = art(area);
  const [, level, seed, gen, [worldX, worldY], [cameraX, cameraY]] = SCENES.find(item => item[0] === scene);
  for (const [hero, [labelName, collection]] of heroes.entries()) {
    let setup, inject, placement;
    const live = Object.assign(Object.create(Machine.prototype), { constants: sym, words: {}, pendingPad: null });
    const get = (name, width = 1) => {
      assert(Number.isInteger(sym[name]), name);
      return live.read(sym[name], width);
    };
    const set = (name, value, width = 1) => {
      assert(Number.isInteger(sym[name]), name);
      live.write(sym[name], value, width);
    };
    const nes = live.nes = createNes(rom, {
      audio: false, fast: true, powerOnSeed: 1, ppuPhase: 0,
      debug: { promptBank: 0, promptRam: 0xe000 },
      watch: [sym['DRAW-SPRITES'], sym.DRAW_HERO, sym.FINISH_LAYERS],
      onExec(pc) {
        if (!setup || (live.debug.bank(pc) !== 5 && live.debug.bank(pc) !== (get('A_FRAMES') & 127) && pc !== sym.FINISH_LAYERS)) return;
        if (pc === sym['DRAW-SPRITES']) {
          set('BLINK', 0);
          for (const n of ['SHOWN', 'LOOSE', 'H_BLOCKCOUNT', 'EFF_SEEN', 'EFF_ANY', 'BOOMS', 'ROPESEEN', 'BALLS', 'H_WHIPTIMER']) set(n, 0);
          set('HEADS_F', 0, 2);
          set('EFF_T', 0, 4);
          live.write(sym.EFF_T + 4, 0, 4);
          set('IG_SHOP', 0x80);
          set('HELD', 65535, 2);
          if (areaIndex & 1) live.write(0x67a8, 0); // TCOUNT in area-cells.fth
        } else if (pc === sym.DRAW_HERO) {
          const { selectors, right, gear, animation } = setup;
          set('H_X', worldX, 2);
          set('H_Y', worldY, 2);
          set('H_FACE', right ? 1 : 65535, 2);
          set('FRAMENO', selectors[0]);
          set('HERO_FRAME_PAGE', collection ? 1 : 0);
          set('HERO_HEAD_FRAME', selectors[1]);
          set('H_GEAR_LO', gear?.startsWith('CAPE') ? sym.HG_CAPE : gear?.startsWith('JET') ? sym.HG_JET : 0);
          set('H_FLIGHT', gear === 'CAPE_OPEN' ? sym.HF_CAPE_OPEN : 0);
          set('H_STATE', animation === 'CLIMB' ? sym.H_CLIMB : sym.H_FALLING, 2);
          set('ANIM', sym['A_' + animation]);
          set('H_WHIPPING', 0, 2);
          placement = [(worldX - get('CAMX', 2)) << 16 >> 16, (worldY - get('BASEY', 2)) << 16 >> 16];
        } else if (pc === sym.FINISH_LAYERS && inject) {
          // Seven independent 8x16 sprites sharing the hero's lines. Their
          // far-right X keeps them outside the hero crop.
          let at = get('OAMNEXT');
          const top = placement[1] + setup.head.pieces[0][0];
          for (let i = 0; i < 7; i++, at += 4) nes.ram.set([top, 0, 0, 240], 0x200 + at);
          set('OAMNEXT', at);
        }
      },
    });
    live.debug = nes.debug;
    function wait(n) {for (let i = 0; i < n; i++) nes.frame();}
    live.until(sym['WAIT-START'], 12000000, sym.START_BANK & 127);
    wait(6);
    live.seed(seed, level);
    for (const n of ['WANTED', 'DEFILED', 'KALI_GIFT', 'KALI_SEEN']) set(n, 0);
    set('KALI_FAVOR', 0, 2);
    set('GEN_STATE', gen);
    set('HHERO', hero);
    live.until(sym.VIEW, 24000000, sym.START_BANK & 127);
    set('LIFE', 4);
    live.until(sym.CAMERA, 24000000, sym.COLD_BANK & 127);
    live.execute('put ' + worldX + ' ' + worldY);
    set('LOGICX', Math.max(0, Math.min(cameraX - 32, get('MAXLX', 2))), 2);
    set('LOGICY', Math.max(0, Math.min(cameraY - 24, get('MAXLY', 2))), 2);
    live.until(sym['PLAY-STEP'], 24000000);
    set('H_INVINCIBLE', 999, 2);
    wait(20);
    assert.equal(get('HHERO'), hero);
    const checkpoint = live.debug.snapshot();
    const originalOf = animation => collection ? VARIANTS[collection][animation] : ANIMS[animation];
    const displayName = original => collection ? nameOf(collection, original) : original;
    function show(animation, phase, right, gear, capture = false, crowd = false) {
      const name = displayName(originalOf(animation));
      const body = drawing.frame(name, phase), head = drawing.frame(name + 'Head', phase);
      if (head.pieces.length) assert.equal(head.bank, body.bank, name + ' accent window');
      const base = mine.frame(name, phase), baseHead = mine.frame(name + 'Head', phase);
      const table = costumes[hero === 1 ? 1 : 0];
      const selectors = [collection ? table[base.key] : base.page ? primary[base.key] : base.id, table[baseHead.key]];
      assert(selectors.every(Number.isInteger), name);
      live.debug.restore(checkpoint);
      placement = null;
      setup = { body, head, right, gear, animation, selectors };
      inject = crowd;
      nes.fast = !capture;
      const label = [area, labelName, animation, phase, right ? 'right' : 'left', gear ?? 'plain'].join(' ');
      let shown = false;
      if (capture) wait(2);
      else {
        // Run the cartridge's native sprite-list builder with the staged
        // pose, as a live call. This avoids waiting for two raster pictures
        // per phase. The sheet path checks actual DMA and raster output.
        const returned = 0x4fff;
        const saved = live.debug.enter(sym['DRAW-SPRITES'], get('A_FRAMES') & 127, returned);
        try { live.until(returned, 200000); }
        finally { live.debug.leave(saved); }
      }
      for (let f = 0; f < (capture ? 6 : 1) && !shown; f++) {
        if (capture) wait(1);
        if (!placement) continue;
        const [x, y] = placement;
        const expected = pieces => pieces.map(([dy, tile, attr, dx]) => [y + dy, tile, attr ^ (right ? 64 : 0), x + (right ? -8 - dx : dx)]);
        const expectedHead = expected(head.pieces), expectedBody = expected(body.pieces);
        const same = (a, b) => a.every((v, i) => v === b[i]);
        const rows = [];
        const oam = capture ? nes.oam : nes.ram.subarray(sym.OAM, sym.OAM + 256);
        for (let i = 0; i < 256; i += 4) if (oam[i] < 240) rows.push([oam[i], oam[i + 1], oam[i + 2] & 0xe3, oam[i + 3]]);
        const firstBody = rows.findIndex(row => same(row, expectedBody[0]));
        if (firstBody < 0) {
          if (process.env.WHO_DEBUG) console.error({ label, placement, expectedBody, rows, selectors });
          continue;
        }
        for (const row of expectedBody) assert(rows.some(got => same(got, row)), label + ' missing body ' + row);
        // In the reference fixture the only sprites on the hero's lines are
        // the body and the accent. The Mines HUD sits above them.
        const reference = [...expectedBody, ...expectedHead];
        if (gear) {
          const [source, , dy] = WORN[gear];
          for (const [top] of drawing.frame(wearName(source), 0).pieces) reference.push([y + dy + top]);
        }
        if (crowd) for (let i = 0; i < 7; i++) reference.push([expectedHead[0][0]]);
        const fits = expectedHead.every(([top]) => Array.from({ length: 16 }, (_, i) => top + i)
          .every(y => reference.filter(([at]) => y >= at && y < at + 16).length <= 8));
        if (!gear) assert.equal(fits, !crowd, label + ' reference fixture');
        for (const row of expectedHead) {
          const present = rows.slice(0, firstBody).some(got => same(got, row));
          if (present !== fits && process.env.WHO_DEBUG) console.error({ label, rows, expectedBody, expectedHead, firstBody });
          assert.equal(present, fits, label + ' accent ' + row);
        }
        if (gear) {
          const [name, dx, dy] = WORN[gear];
          const mirror = right && !gear.endsWith('BACK');
          const wornName = wearName(name);
          const wornFits = drawing.sprites[wornName].frames.some((_, phase) =>
            drawing.frame(wornName, phase).pieces.every(([top, , attr, left]) => rows.some(r => r[0] === y + dy + top &&
              r[2] === (attr ^ (mirror ? 64 : 0)) && r[3] === x + (mirror ? -dx - 8 - left : dx + left))));
          if (!wornFits) {
            if (process.env.WHO_DEBUG) console.error({ label, rows, worn: drawing.frame(wornName, 0).pieces, placement });
            continue;
          }
        }
        shown = true;
      }
      assert(shown, label + ' did not reach OAM, placement ' + placement);
      assert.equal(nes.warnings.size, 0);
      if (crowd) counts.crowdedFallbacks++;
      else if (capture) counts.captures++;
      else {
        counts.facings++;
        if (head.pieces.length) counts.visibleAccents++;
      }
      return capture ? screenCrop(nes, placement[0], placement[1] + 1) : undefined;
    }
    if (!target) {
      for (const animation of Object.keys(ANIMS)) {
        const original = originalOf(animation), name = displayName(original);
        for (const phase of drawing.sprites[name].frames.keys()) {
          drawing.checkBody(name, phase, original, drawing.frame(name, phase), drawing.frame(name + 'Head', phase));
          show(animation, phase, false);
          show(animation, phase, true);
        }
      }
      for (const right of [false, true]) show('STAND', 0, right, undefined, false, true);
      continue;
    }
    const y = 94 + (areaIndex * 3 + hero) * 131;
    label(18, y + 22, 17, labelName);
    label(18, y + 42, 13, area);
    for (const [i, [, animation, phase, gear]] of previews.entries()) {
      for (const right of [false, true]) {
        blit(strip, scale(show(animation, phase, right, gear, true), 2), 153 + i * 113 + 54 * Number(right), y + 3);
      }
    }
  }
}
if (target) {
  label(18, strip.h - 13, 12, 'Based on Spelunky, copyright © 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. See COPYING.txt.');
  execFileSync('magick', ['png:-', ...labels, target], { input: encodePng(strip) });
}
console.log(JSON.stringify(counts, null, 2));
