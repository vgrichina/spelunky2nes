'use strict';
// The temple, levels 13-15, with sacrifice pit and City of Gold: what gen.js needs besides its own parts.
// Ported line by line from scrRoomGen4, scrEntityGen (380-519) and scrSetupWalls. Trees and the walls'
// looks are those of gen-jungle.js.
//
// From Spelunky, Copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. This is a modified version:
// unofficial, free, not for sale. Terms: COPYING.txt.
//
// No odds are typed in: won(LINE) and roll(LINE) make the roll of that line of the GML, with its own
// numbers (areaTables in compiler/gml-tables.js).
//
// QUIRKS OF THE ORIGINAL that are kept:
//  T1 The sacrifice pit is dug before the path is found, so the path goes round it; and it says that the
//     level has its idol and its damsel already (scrLevelGen 71-88).
//  T2 The gold door in level 14 is chosen like the black market's door (J3): from 1 in 160, more with every
//     block tried. If none wins, it comes on the first block with air above, border or shop as well (479-492).
//     About one in 250 stands on the lower edge just right of the map, where he cannot go: no way to the city.
//  T3 A golden city needs `global.cityOfGold`, which he sets by going through the gold door. Its Lady Xoc
//     takes a room of the third row, also one of the path (scrLevelGen 136).
//  T4 In the idol room a stone door hangs in the wall behind two false blocks. Its mask leaves out the
//     first and last column, so a look at the cell's corner does not see it (sDoor).
//  T5 After a spear trap has taken a block's place, the block still runs to the end of its turn (446-474);
//     the trap above it keeps all else away.
//  T6 No push blocks beside lava (scrSetupWalls 463).
//  T7 The mask of the lava's surface picture begins one row down, so the lava below does not find it: every
//     row of a pool is a surface, and can spurt.
const branches = {
  temple: {
    start: 'if (scrGetRoomX(x) == global.startRoomX and scrGetRoomY(y) == global.startRoomY)',
    end: 'else if (scrGetRoomX(x) == global.endRoomX and scrGetRoomY(y) == global.endRoomY)',
    side: 'else if (roomPath == 0 and rand(1,4) > 1)', main: 'else if (roomPath == 0 or roomPath == 1)',
    landing: 'else if (roomPath == 3)', shopL: 'else if (roomPath == 4)', shopR: 'else if (roomPath == 5)',
    xoc: 'else if (roomPath == 6)', pitTop: 'else if (roomPath == 7)', pit: 'else if (roomPath == 8)', pitEnd: 'else if (roomPath == 9)',
    drop: 'else',
  },
};
const PATCH = { 8: 233, 5: 240, 6: 254, r: 270 }, TREE = { trunk: 523, right: 536, left: 542 };   // lines of scrRoomGen4
// What is in Lady Xoc's blocks: column, row (374-392)
const XOC = { '2,1': 'xocDiamond', '1,2': 'xocSapphire', '3,2': 'xocSapphire', '0,3': 'xocEmerald', '4,3': 'xocEmerald', '2,4': 'xocRuby' };

const LOOK_PICTURES = ['bgTemple', 'bgExtrasTemple', 'bgCaveTop2', 'bgCaveTop4', 'bgStatues', 'bgLadyXoc', 'bgWanted', 'bgDiceSign', 'bgKaliBody'];
const LOOK_SPRITES = `sTemple sTempleDown sTempleGold sTempleGoldBig sTempleUp sTempleUp2 sTempleUp3 sTempleUp4 sTempleUp5
  sTempleUp6 sTempleUp7 sTempleUp8 sGTemple sGTempleDown sGTempleUp sGTempleUp2 sGTempleUp3 sGTempleUp4 sGTempleUp5
  sGTempleUp6 sGTempleUp7 sGTempleUp8 sGoldBlock sGoldDoor sLush sLushUp sLushUp2 sLushDown sLushGold sLushGoldBig
  sBlock sEntrance sExit sLadderOrange sLadderTop sSpikes sWeb sIceBlock sLava sLavaTop sTreeTrunk sTreeTop
  sTreeBranchLeft sTreeBranchRight sLeaves sLeavesRight sSkullBlock sSpearTrap1 sSpearTrap2 sSpearTrapLit sCeilingTrap
  sDoor_0_0 sDoor_0_1 sSacAltarLeft sSacAltarRight sArrowTrapLeft sArrowTrapRight sArrowTrapLeftLit sArrowTrapRightLit
  sSignGeneral sSignBomb sSignWeapon sSignRare sSignClothing sSignCraps sSignKissing`.split(/\s+/);

function temple(g) {
  const { G, game, odds, create, destroy, pose, solid, solidOf, at, hit, hitSolid, tile, path, start, end, flags, entrance, inShop, roomX, roomY, all, H } = g;
  const jungle = require('./gen-jungle').create(g);
  const golden = o => { if (G.cityOfGold) pose(o, 'sGoldBlock'); };
  const wallOrGem = g.gemWall('oTemple', 'sTemple', 14);

  const created = {
    ...jungle.created,
    oTemple(b) { if (G.cityOfGold) { odds('oTemple').roll(7); pose(b, 'sGTemple'); } else wallOrGem(b); },
    oBlock: golden, oPushBlock: golden,
    oLava() { odds('oLava').roll(6); },                          // until it first spurts
    oSmashTrap(t) { t.extra = odds('oSmashTrap').roll(27); }, oSmashTrapLit(t) { t.extra = odds('oSmashTrapLit').roll(27); },
  };

  // Gone while the level is made means clean: no gold. Its own event calls no parent's, so spikes on it stay.
  const destroyed = { ...jungle.destroyed, oXocBlock(b) { g.tiles.splice(g.tiles.findIndex(t => t.depth === 99 && t.x === b.x && t.y === b.y), 1); } };

  // ============================================================ scrRoomGen4
  function choose(R, p, isStart, isEnd) {
    if (isStart) return ['start', R.roll(p === 2 ? 51 : 52)];
    if (isEnd) return ['end', R.roll(62)];
    if (p === 0 && R.won(68)) {
      if (G.cityOfGold) { const n = R.roll(72); return ['side', n === 12 ? 15 : n]; }
      if (!game.altar && R.won(75)) { game.altar = true; return ['side', 16]; }
      if (game.idol) return ['side', R.roll(82)];
      const n = R.roll(86);
      if (n === 12) game.idol = true;
      return ['side', n];
    }
    if (p === 0 || p === 1) return ['main', R.roll(G.cityOfGold ? 122 : 123)];
    if (p === 3) return ['landing', R.roll(145)];
    if (p === 4) return ['shopL', R.roll(game.damsel ? 159 : 160)];
    if (p === 5) return ['shopR', R.roll(game.damsel ? 176 : 177)];
    if (p >= 6 && p <= 9) return [['xoc', 'pitTop', 'pit', 'pitEnd'][p - 6], 0];
    return ['drop', R.roll(207)];
  }
  function roomGen(rx, ry) {
    const { rooms, patches } = g.data.areas.temple, R = odds('scrRoomGen4'), p = path[rx][ry];
    const isStart = rx === start[0] && ry === start[1], [set, n] = choose(R, p, isStart, rx === end[0] && ry === end[1]);
    let shopType = '';
    if (set === 'shopL' || set === 'shopR') {
      shopType = g.SHOPS[n];
      g.shops.push(shopType);
      if (n === 7) game.damsel = true;
    }
    const choice = rooms[set][n] ?? rooms[set][0];               // [0]: the plain shop
    const str = g.fillPatches(choice.length > 1 ? choice[R.won(105) ? 0 : 1] : choice[0], patches, t => R.roll(PATCH[t]));

    const wall = o => { o.shopWall = true; };
    for (let j = 0; j < 8; j++) for (let i = 0; i < 10; i++) {
      const t = str[i + j * 10], x = 16 + rx * 160 + i * 16, y = 16 + ry * 128 + j * 16;
      switch (t) {
        case '0': break;
        case '1': if (!solid(x, y)) create(x, y, R.won(319) ? 'oLush' : R.won(320) ? 'oBlock' : 'oTemple'); break;
        case '2': if (R.won(323) && !solid(x, y)) create(x, y, R.won(325) ? 'oBlock' : 'oTemple'); break;
        case '3': if (!solid(x, y)) create(x, y, R.won(330) ? 'oLava' : 'oTemple'); break;
        case 'R': if (!solid(x, y)) create(x, y, 'oTemple').kind = 'rubyBrick'; break;
        case 'L': create(x, y, 'oLadderOrange'); break;
        case 'P': create(x, y, 'oLadderTop'); break;
        case '7': if (R.won(340)) create(x, y, 'oSpikes'); break;
        case '4': if (R.won(341)) create(x, y, 'oPushBlock'); break;
        case '9': {
          const below = create(x, y + 16, 'oTemple');
          if (isStart) create(x, y, 'oEntrance');
          else { create(x, y, 'oExit'); below.invincible = true; }
          break;
        }
        case 'c': create(x + 8, y + 8, R.won(361) ? 'oChest' : 'oCrate'); break;
        case 't':
          if (R.won(366)) create(x + 8, y + 12, 'oRubyBig');
          else if (R.won(367)) create(x + 8, y + 12, 'oSapphireBig');
          else if (R.won(368)) create(x + 8, y + 12, 'oEmeraldBig');
          else create(x + 8, y + 8, 'oGoldBars');
          break;
        case 'x':
          create(x, y, 'oSacAltarLeft'); create(x + 16, y, 'oSacAltarRight');
          tile('bgKaliBody', 0, 0, 64, 64, x - 16, y - 48, 10001);
          create(x + 16, y - 64, 'oKaliHead');
          break;
        case 'X': for (let l = 0; l < 6; l++) for (let k = 0; k < 5; k++) {
          const b = create(x + k * 16, y + l * 16, 'oXocBlock');
          b.kind = XOC[[k, l]] ?? 'xoc';
          b.look = `bgLadyXoc_${k}_${l}`;
          tile('bgLadyXoc', k * 16, l * 16, 16, 16, b.x, b.y, 99);
        } break;
        case 'I': create(x + 16, y + 12, 'oGoldIdol'); break;
        case ';': create(x + 8, y + 8, 'oDamsel'); create(x + 24, y + 12, 'oGoldIdol'); break;
        case 'B': R.roll(408); create(x, y, 'oTrapBlock'); break;
        case 'C': create(x, y, 'oCeilingTrap'); break;
        case 'D': create(x, y, 'oDoor'); create(x, y, 'oTempleFake'); create(x, y + 16, 'oTempleFake'); break;   // T4
        case 'A': create(x + 8, y + 8, 'oDamsel').extra = 1; break;
        case '?': create(x, y, 'oTombLord'); break;
        case '.': if (!solid(x, y)) wall(create(x, y, 'oTemple')); break;
        case 'Q': if (shopType === 'Craps') tile('bgDiceSign', 0, 0, 48, 32, x, y, 9004); break;
        case 'q': R.roll(444); g.highEndItem(x + 8, y + 8).extra = 2; break;
        case '+': { const o = create(x, y, 'oSolid'); pose(o, 'sIceBlock'); wall(o); break; }
        case 'W': g.wanted(x, y); break;
        case 'b': wall(create(x, y, 'oTemple')); break;
        case 'l': create(x, y, 'oLamp'); break;
        case 'p': create(x, y, 'oLampRed'); break;
        case 'K': create(x, y, 'oShopkeeper').extra = g.SHOPS.indexOf(shopType); break;
        case 'k': pose(create(x, y, 'oSign'), 'sSign' + shopType); break;
        case 'i': g.shopItem(shopType, x, y).extra = 1; break;
        case 'w': create(x, y, 'oLava'); break;
        case 'u': create(x + 8, y + 8, 'oDice'); break;
        case 'd': create(x, y, 'oLush'); break;
        case 'T': jungle.tree(R, TREE, x, y); break;
        default: throw Error(`no rule for "${t}" in temple`);
      }
    }
  }

  // ============================================================ scrEntityGen 380-519
  function entityGen(dark, market, level) {
    const E = odds('scrEntityGen'), door = entrance();
    const seam = x => x === 160 || x === 176 || x === 320 || x === 336 || x === 480 || x === 496;
    const far = b => Math.hypot(b.x - door.x, b.y - door.y);
    const mayLord = level === 13 || E.won(385), mayDoor = level === 14;
    let lord = false, chance = g.data.goldChance;                // rolled in one level of a run only, so it need not be kept
    const goldDoor = s => { create(s.x, s.y - 16, 'oGoldDoor'); s.invincible = flags.goldDoor = true; };
    for (const s of all.slice()) if (s.solid && !s.dead) {
      const { x, y } = s;
      if (E.won(394) && !solid(x, y - 16)) tile('bgStatues', 0, 0, 16, 48, x, y - 32, 9005);
      if (inShop(x, y)) continue;
      const altar = s.is.has('oSacAltarLeft');
      if (y > 32 && !solid(x, y - 16) && mayDoor && !flags.goldDoor) {
        if (E.won(402, { 'global.goldChance': chance })) goldDoor(s); else chance--;       // T2
      } else if (s.o !== 'oTree' && !altar && y !== 0 && !solid(x, y - 16) && !at(x, y - 16, 'oLava') && !hit(x, y - 16, x + 15, y - 1, 'oEnemy') &&
          !solid(x, y - 32) && (!solid(x - 16, y) || !solid(x + 16, y)) && solid(x, y + 16) && !seam(x)) {
        if (E.won(420) && far(s) > 64 && !(solid(x - 16, y - 32) && solid(x + 16, y - 32))) {   // else it could block lava
          create(x, y, 'oSpearTrapBottom');
          create(x, y - 16, dark ? 'oSpearTrapLit' : 'oSpearTrapTop');
          destroy(s);                                            // T5
        }
      }
      if (y < H - 64 && !solid(x, y + 16) && !solid(x, y + 32) && !at(x, y + 16, 'oWater') && !at(x, y + 32, 'oWater') &&
        dark && E.won(449)) create(x, y + 16, 'oScarab');
      if ((roomX(x) !== start[0] || roomY(y - 16) !== start[1]) && !at(x, y - 16, 'oEnemy') && y > 16 && !solid(x, y - 16)) {
        if (mayLord && !lord && !hitSolid(x, y - 32, x + 32, y - 1) && E.won(460)) { create(x, y - 32, 'oTombLord'); lord = true; }
        else if (E.won(465)) create(x, y - 16, 'oCaveman');
        else if (E.won(466)) create(x, y - 16, 'oHawkman');
        else if (E.won(467)) create(x, y - 16, dark ? 'oSmashTrapLit' : 'oSmashTrap');
      }
      if (!altar) g.treasureGen(s);
    }
    if (mayDoor && !flags.goldDoor) goldDoor(all.find(s => s.solid && !s.dead && s.y > 32 && !solid(s.x, s.y - 16)));
    for (const b of all.slice()) if (b.o === 'oBlock' && !b.dead && !inShop(b.x, b.y)) {
      const { x, y } = b, n = far(b);
      if (!E.won(504) || y === door.y && n < 144 || n <= 48) continue;
      const trap = solid(x + 16, y) && !hitSolid(x - 32, y, x - 1, y + 15) ? 'oArrowTrapLeft' :
        solid(x - 16, y) && !hitSolid(x + 16, y, x + 48, y + 15) ? 'oArrowTrapRight' : null;
      if (trap) { create(x, y, trap + (dark ? 'Lit' : '')); destroy(b); }
    }
  }

  // ============================================================ scrSetupWalls
  function setupWalls(bottom) {
    const S = odds('scrSetupWalls');
    const each = (o, f) => { for (const b of all.slice()) if (b.o === o && !b.dead) f(b, b.x, b.y); };
    each('oLush', jungle.lushWall(S, bottom));
    each('oTemple', jungle.templeWall(S, bottom, G.cityOfGold ? [215, 216] : [250, 251]));
    each('oTempleFake', jungle.templeWall(S, Infinity, G.cityOfGold ? [299, 300] : null, true));
    each('oLava', (l, x, y) => {
      if (!solid(x, y - 16) && !at(x, y - 16, 'oWater')) { pose(l, 'sLavaTop'); if (S.won(413)) l.kind = 'lavaSpurt'; }
    });
    each('oBlock', (b, x, y) => {                                // the blocks are clean since scrEntityGen: no rubble
      const down = solidOf(x, y + 16, 'oBrick') || solidOf(x, y + 16, 'oTemple');
      if (down && !at(x - 16, y, 'oLava') && !at(x + 16, y, 'oLava') && S.won(466)) { create(x, y, 'oPushBlock'); destroy(b); }   // T6
    });
    each('oTree', jungle.treeTop);
    each('oTreeBranch', jungle.branchSide);
  }
  return { created, destroyed, roomGen, entityGen, setupWalls, waterTops: jungle.waterTops };
}
module.exports = { create: temple, branches, XOC, LOOK_PICTURES, LOOK_SPRITES };
