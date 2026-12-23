'use strict';
// The ice caves, levels 9-12, with moai, alien ship and yeti lair: what gen.js needs besides its own parts.
// Ported line by line from scrLevelGen (212-237), scrRoomGen3, scrRoomGenYeti, scrEntityGen (338-377) and scrSetupWalls.
//
// From Spelunky, Copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. This is a modified version:
// unofficial, free, not for sale. Terms: COPYING.txt.
//
// No odds are typed in: won(LINE) and roll(LINE) make the roll of that line of the GML, with its own
// numbers (areaTables in compiler/gml-tables.js). In the two room scripts the lines have names, see LINES.
//
// THE LEVEL has 38 rows. It has no floor: below row 33 is an abyss, black in the last two rows. The side
// walls go on below the room's edge, and a row of blocks lies at y = 640. Nobody sees them, but they
// roll for gold and get treasure like all others (`outside` in the result).
//
// QUIRKS OF THE ORIGINAL that are kept:
//  I1 The moai comes once in a run, at the latest in level 12, and takes any room of the two middle rows,
//     also one of the path (scrLevelGen 220). Alien ship and yeti lair come only in levels after it.
//  I2 The alien ship also takes rooms of the path (222-233).
//  I3 A spring trap needs a block with the plain look sDark: none on blocks with gold (scrEntityGen 369).
//  I4 `rand(1,1)` and `rand(2,2)` are rolls too.
//  I5 The yeti king: 1 in 10 for a corridor or closed room, more in lower rows, certain in the last (Yeti 105-108).
//     So a lair has at most one, and none if no such room is left.
const SHARED_BRANCHES = {
  start: 'if (scrGetRoomX(x) == global.startRoomX and scrGetRoomY(y) == global.startRoomY)',
  end: 'else if (scrGetRoomX(x) == global.endRoomX and scrGetRoomY(y) == global.endRoomY)',
  shopL: 'else if (roomPath == 4)', shopR: 'else if (roomPath == 5)', rest: 'else',
};
const branches = {
  ice: { ...SHARED_BRANCHES, side: 'else if (roomPath == 0 and rand(1,2) == 1)',
    main: 'else if ((roomPath == 0 or roomPath == 1 or roomPath == 2) and (rand(1,10) < 10))',
    moai: 'else if (roomPath == 6)', bow: 'else if (roomPath == 7)', hull: 'else if (roomPath == 8)', stern: 'else if (roomPath == 9)' },
  yeti: { ...SHARED_BRANCHES, side: 'else if (roomPath == 0 and rand(1,4) < 4)',
    main: 'else if (roomPath == 0 or roomPath == 1)', landing: 'else if (roomPath == 3)' },
};
// The same roll in the two room scripts.
const LINES = {
  ice: { shopL: 126, shopR: 142, plinth: 203, ground: 215, air: 236, plates: 246, one: 297, two: 300, twoOther: 302, push: 308, prize: 344, half: 511 },
  yeti: { shopL: 154, shopR: 171, plinth: 230, ground: 243, air: 265, one: 303, two: 306, twoOther: 308, push: 318, prize: 363, half: 439 },
};
// Letters of the shops' furniture.
const SHOP = {
  ice: { Q: 'diceSign', q: 'prize', '+': 'glass', W: 'poster', ':': 'floor', l: 'lamp', K: 'keeper', k: 'sign', $: 'goods', u: 'dice', '!': 'damsel' },
  yeti: { Q: 'diceSign', q: 'prize', '+': 'glass', W: 'poster', b: 'floor', l: 'lamp', K: 'keeper', k: 'sign', $: 'goods', d: 'dice', D: 'damsel' },
};

const LOOK_PICTURES = ['bgCave', 'bgExtrasIce', 'bgCaveTop3', 'bgWanted', 'bgDiceSign', 'bgKaliBody', 'bgAlienShip', 'bgAlienShip2', 'bgAlienShip3'];
const LOOK_SPRITES = `sDark sDarkUp sDarkUp2 sDarkDown sDarkGold sDarkGoldBig sDarkSmooth sDarkFall sIce sIceUp sIceUp2 sIceDown
  sIceBlock sIceBottom2 sIceLeft sIceRight sIceLR sIceUL sIceUR sIceDL sIceDR sIceULR sIceDLR sIceUDL sIceUDR sThinIce1
  sAlienTop sAlienFloor sAlienFront sAlienFront2 sAlienFront3 sMoai_0_0 sMoai_0_1 sMoai_0_2 sMoai_0_3 sMoai2
  sMoai3_0_0 sMoai3_0_1 sMoai3_0_2 sMoai3_0_3 sMoaiInside_0_0 sMoaiInside_0_1 sMoaiInside_0_2 sBarrierEmitter
  sBarrier_0_0 sBarrier_0_1 sBarrier_0_2 sSpringTrap sBlock sEntrance sExit sSpikes sSacAltarLeft sSacAltarRight
  sSignGeneral sSignBomb sSignWeapon sSignRare sSignClothing sSignCraps sSignKissing`.split(/\s+/);

function ice(g) {
  const { G, game, rand, odds, create, pose, solid, solidOf, at, distance, tile, path, start, end, flags, entrance, inShop, roomX, roomY, all, W, H } = g;

  const created = {
    oDark: g.gemWall('oDark', 'sDark', 13, 5),
    oIce({ x, y }) { if (odds('oIce').won(5)) create(x, y, 'oFrozenCaveman'); },
    oIceBottom() { odds('oIceBottom').roll(5); },                // until the first drip
    oUFO(u) { u.extra = odds('oUFO').roll(29); },
    ...Object.fromEntries(['oMoai', 'oMoai2', 'oMoai3', 'oMoaiInside'].map(o => [o, m => { m.invincible = true; }])),
    oBarrierEmitter({ x, y }) { if (!g.exists('oBarrier')) create(x, y + 16, 'oBarrier'); },
  };

  // ============================================================ scrLevelGen 212-237
  function levelGen(level) {
    const L = odds('scrLevelGen');
    if (!G.madeMoai) {                                           // I1
      if (level === 9 ? L.won(215) : level === 10 ? L.won(216) : level === 11 ? L.won(217) : true) {
        G.madeMoai = flags.moai = true;
        const x = L.roll(220);
        path[x][L.roll(220, {}, 1)] = 6;
      }
    } else if (L.won(222, { 'global.probAlien': g.data.probs.probAlien })) {
      const k = L.roll(224), j = L.roll(225);
      for (let i = k; i < 4; i++) path[i][j] = i === k ? 7 : i === 3 ? 9 : 8;
      flags.alienCraft = true;
    } else if (L.won(234, { 'global.probYetiLair': g.data.probs.probYetiLair })) flags.yetiLair = true;
  }

  // ============================================================ scrRoomGen3, scrRoomGenYeti
  function chooseIce(R, p, isStart, isEnd) {
    if (isStart) return ['start', R.roll(p === 2 ? 51 : 52)];
    if (isEnd) return ['end', R.roll(62)];
    if (p === 0 && R.won(68)) {
      if (!game.altar && R.won(70)) { game.altar = true; return ['side', 10]; }
      if (game.idol) return ['side', R.roll(77)];
      const n = R.roll(81);
      if (n === 9) game.idol = true;
      return ['side', n];
    }
    if (p >= 0 && p <= 2 && R.won(104)) return ['main', R.roll(106)];
    if (p === 6) return ['moai', R.roll(155)];
    if (p === 7) return ['bow', R.roll(163)];
    if (p === 8) return ['hull', R.roll(170)];
    if (p === 9) return ['stern', R.roll(177)];
    return ['rest', R.roll(184)];
  }
  function chooseYeti(R, p, isStart, isEnd, above, y) {
    if (isStart) return ['start', R.roll(p === 2 ? 54 : 55)];
    if (isEnd) return ['end', R.roll(above === 2 ? 67 : 68)];
    if (p === 0 && R.won(80)) return ['side', R.roll(game.idol || roomY(y) === 3 ? 83 : 86)];
    if (p === 0 || p === 1) {
      if (g.exists('oYetiKing')) return ['main', R.roll(110)];
      const n = R.roll(105);                                     // I5
      return ['main', y > 384 || y > 256 && R.won(107) || y > 128 && R.won(108) ? 10 : n];
    }
    if (p === 3) return ['landing', R.roll(132)];
    return ['rest', R.roll(above !== 2 ? 199 : 200)];
  }

  function roomGen(rx, ry) {
    const name = flags.yetiLair ? 'yeti' : 'ice', S = LINES[name], { rooms, patches } = g.data.areas[name];
    const R = odds(flags.yetiLair ? 'scrRoomGenYeti' : 'scrRoomGen3');
    const p = path[rx][ry], above = ry ? path[rx][ry - 1] : -1, isStart = rx === start[0] && ry === start[1], isEnd = rx === end[0] && ry === end[1];
    let shopType = '', set, n;
    if ((p === 4 || p === 5) && !isStart && !isEnd) {
      set = p === 4 ? 'shopL' : 'shopR';
      n = R.roll(S[set]);
      shopType = g.SHOPS[n];
      g.shops.push(shopType);
      if (n === 7) game.damsel = true;
    } else [set, n] = (flags.yetiLair ? chooseYeti : chooseIce)(R, p, isStart, isEnd, above, 16 + ry * 128);
    let str = (rooms[set][n] ?? rooms[set][0])[0];               // [0]: the plain shop
    const markers = { 8: S.plinth, 5: S.ground, 6: S.air, F: S.plates };
    str = g.fillPatches(str, patches, t => R.roll(markers[t]));

    const wall = o => { o.shopWall = true; };
    // The block of which there is more, and the other
    const [most, other] = flags.yetiLair ? ['oIce', 'oDark'] : ['oDark', 'oIce'];
    const ground = (x, y, line, i = 0) => create(x, y, R.won(line, {}, i) ? other : most);
    const ship = (x, y, sprite, depth = 9005) => {
      if (sprite) pose(create(x, y, 'oAlienShip'), sprite);
      tile('bgAlienShip3', 0, 0, 16, 16, x, y, depth);
    };
    function furniture(what, x, y) {
      switch (what) {
        case 'diceSign': if (shopType === 'Craps') tile('bgDiceSign', 0, 0, 48, 32, x, y, 9004); break;
        case 'prize': R.roll(S.prize); g.highEndItem(x + 8, y + 8).extra = 2; break;
        case 'glass': { const o = create(x, y, 'oSolid'); pose(o, 'sIceBlock'); wall(o); break; }
        case 'poster': g.wanted(x, y); break;
        case 'floor': { const o = create(x, y, 'oBrickSmooth'); pose(o, 'sDarkSmooth'); wall(o); break; }
        case 'lamp': create(x, y, game.damsel ? 'oLampRed' : 'oLamp'); break;
        case 'keeper': create(x, y, 'oShopkeeper').extra = g.SHOPS.indexOf(shopType); break;
        case 'sign': pose(create(x, y, 'oSign'), 'sSign' + shopType); break;
        case 'goods': g.shopItem(shopType, x, y).extra = 1; break;
        case 'dice': create(x + 8, y + 8, 'oDice'); break;
        case 'damsel': create(x + 8, y + 8, 'oDamsel').extra = 1; break;
      }
    }
    for (let j = 0; j < 8; j++) for (let i = 0; i < 10; i++) {
      const t = str[i + j * 10], x = 16 + rx * 160 + i * 16, y = 16 + ry * 128 + j * 16;
      if (SHOP[name][t] && !(t === 'b' && !flags.yetiLair)) { furniture(SHOP[name][t], x, y); continue; }
      switch (t) {
        case '0': continue;
        case '1': if (!solid(x, y)) ground(x, y, S.one); continue;
        case '2': if (R.won(S.two) && !solid(x, y)) ground(x, y, S.twoOther); continue;
        case '4': if (R.won(S.push)) create(x, y, 'oPushBlock'); continue;
        case '.': if (!solid(x, y)) wall(create(x, y, 'oDark')); continue;
        case 'i': create(x, y, 'oIce'); continue;
        case 'j': if (R.won(S.half)) create(x, y, 'oIce'); continue;
        case '9': {
          const below = create(x, y + 16, 'oDark');
          if (isStart) create(x, y, 'oEntrance');
          else { create(x, y, 'oExit'); below.invincible = true; }
          continue;
        }
      }
      if (flags.yetiLair) switch (t) {
        case 't': if (!solid(x, y)) create(x, y, 'oThinIce'); break;
        case '7': if (R.won(317)) create(x, y, 'oSpikes'); break;
        case 's': create(x, y, 'oSpikes'); break;
        case 'Y': create(x, y, 'oYetiKing'); break;
        case 'y': create(x, y, 'oYeti'); break;
        default: throw Error(`no rule for "${t}" in yeti`);
      } else switch (t) {
        case '7': create(x, y, 'oSpikes'); break;
        case 'I': create(x + 16, y + 12, 'oGoldIdol'); break;
        case 'c': create(x, y, 'oThinIce'); break;
        case 'f': create(x, y, 'oDarkFall'); break;
        case 'm': if (!solid(x, y)) create(x, y, 'oDark').invincible = true; break;
        case 'x':
          create(x, y, 'oSacAltarLeft'); create(x + 16, y, 'oSacAltarRight');
          tile('bgKaliBody', 0, 0, 64, 64, x - 16, y - 48, 10001);
          create(x + 16, y - 64, 'oKaliHead');
          break;
        // The alien ship
        case 'A': create(x, y, 'oAlienShip'); ship(x, y); break;
        case 'B': ship(x, y, 'sAlienFloor'); break;
        case 'b': if (R.won(421)) ground(x, y, 423); else ship(x, y, 'sAlienFloor'); break;
        case 'C':
          for (const [k, look] of ['sAlienFront', 'sAlienFront', 'sAlienFront2'].entries()) pose(create(x, y + 16 * k, 'oAlienShip'), look);
          for (let k = 0; k < 3; k++) ship(x, y + 16 * k, null, k ? 160 : 9005);
          break;
        case 'D': ship(x, y, 'sAlienFront3'); break;
        case 'E': tile('bgAlienShip', R.won(453) ? 32 : 0, 0, 32, 64, x, y, 9005); break;
        case 'G': tile('bgAlienShip2', 0, 0, 32, 48, x, y, 9005); break;
        case 'X': create(x, y, 'oAlienBoss'); break;
        case 'T': create(x, y, 'oDark'); create(x + 8, y + 8, 'oJetpack'); break;
        case 't': create(x, y, 'oBarrierEmitter'); break;
        case 'M': if (!solid(x, y)) {
          create(x, y, 'oMoai'); create(x + 16, y, 'oMoai2'); create(x + 32, y, 'oMoai3'); create(x + 16, y + 16, 'oMoaiInside');
          for (const k of [16, 32]) tile('bgAlienShip3', 0, 0, 16, 16, x + 16, y + k, 150);
          create(x + 16, y + 32, 'oThinIce');
          create(x + 16, y + 48, 'oExit');                       // not the level's: that one is always made later
          create(x + 24, y + 56, 'oCrown');
          break;
        } break;
        default: throw Error(`no rule for "${t}" in ice`);
      }
    }
  }

  // ============================================================ scrEntityGen 338-377
  function entityGen() {
    const E = odds('scrEntityGen'), door = entrance(), n = flags.yetiLair ? 90 : 30;      // 345, 346
    for (const s of all.slice()) if (s.solid) {
      const { x, y } = s;
      if (inShop(x, y)) continue;
      const open = !solid(x, y - 16), high = y > 16 && y < 592;
      if (roomX(x) !== start[0] || roomY(y - 16) !== start[1]) {
        const over = y < H - 64 && !solid(x, y + 16) && !solid(x, y + 32) && !at(x, y + 16, 'oWater') && !at(x, y + 32, 'oWater');
        if (!over && high && open && E.won(358, { n })) create(x, y - 16, 'oUFO');         // none on a block that hangs free
      }
      if (high && open && !at(x + 8, y - 8, 'oEnemy') && !at(x + 8, y - 1, 'oSpikes') && Math.hypot(x - door.x, y - door.y) > 64) {
        const clear = () => [16, 32, 48, 64].every(d => !solid(x, y - d));
        if (E.won(369) && s.sprite === 'sDark' && clear() && g.exits.every(e => distance(s, e) > 64)) create(x, y - 16, 'oSpringTrap');   // I3
        else if (E.won(370)) create(x, y - 16, 'oYeti');
      }
      if (!s.is.has('oSacAltarLeft')) g.treasureGen(s);
    }
  }

  // ============================================================ scrSetupWalls 108-188
  function setupWalls(bottom) {
    const S = odds('scrSetupWalls');
    for (const b of all) if (b.o === 'oDark') {
      const { x, y } = b, up = y === 0 || solidOf(x, y - 16, 'oDark'), down = y >= bottom || solidOf(x, y + 16, 'oDark');
      if (!up) { pose(b, 'sDarkUp'); tile('bgCaveTop3', S.won(125) ? 0 : 16, 0, 16, 16, x, y - 16, 3); }
      if (!down) pose(b, up ? 'sDarkDown' : 'sDarkUp2');
    }
    for (const b of all.slice()) if (b.o === 'oIce') {
      const { x, y } = b, is = (x, y) => solidOf(x, y, 'oIce');
      const up = is(x, y - 16), down = is(x, y + 16), left = is(x - 16, y), right = is(x + 16, y);
      if (!down && S.won(170) && !solid(x, y + 16)) create(x, y + 16, 'oIceBottom');
      const free = (up ? '' : 'U') + (down ? '' : 'D') + (left ? '' : 'L') + (right ? '' : 'R');
      pose(b, { '': 'sIce', U: 'sIceUp', D: 'sIceDown', UD: 'sIceUp2', L: 'sIceLeft', R: 'sIceRight', UDLR: 'sIceBlock' }[free] ?? 'sIce' + free);
    }
  }
  return { created, destroyed: {}, levelGen, roomGen, entityGen, setupWalls };
}
module.exports = { create: ice, branches, LINES, LOOK_PICTURES, LOOK_SPRITES };
