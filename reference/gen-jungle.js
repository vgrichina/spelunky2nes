'use strict';
// The jungle, levels 5-8, with lake, graveyard and black market: what gen.js needs besides its own parts.
// Ported line by line from scrRoomGen2, scrRoomGenMarket, scrEntityGen (173-337) and scrSetupWalls.
//
// From Spelunky, Copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. This is a modified version:
// unofficial, free, not for sale. Terms: COPYING.txt.
//
// No odds are typed in: won(LINE) and roll(LINE) make the roll of that line of the GML, with its own
// numbers (areaTables in compiler/gml-tables.js). In the two room scripts the lines have names, see LINES.
//
// QUIRKS OF THE ORIGINAL that are kept:
//  J1 Graves with ash: `ashGrave = true` (194) sets a variable of the block, not the global one. So
//     there can be several such graves, each with a shotgun.
//  J2 The trunk of a tree does not look whether its own first cell is free (497-515), so a tree can
//     stand in a block. The tree is drawn in front, KIND says tree; the block is lost. (Kept, but in
//     10,000 levels it never happened, so no seed proves it.)
//  J3 The chance of the market entrance grows with every candidate from 1 in 160. The blocks of the
//     border count, and come first: about 90 of them. So it is always in the first rooms.
//  J4 In the black market the last kind of shop that is still free becomes a general store (133-139).
//  J5 oTemple calls a block covered if the block BELOW it is a fake one (scrSetupWalls 202): no effect here.
//  J6 Bones or a pot in the graveyard's idol room: `if (rand(1,2))` is always true, so never a pot.
//  J7 A spear trap that replaces a block lets the block's own destroy event run: spikes on it vanish,
//     and by instance_place it can be those of the cell to the right, if they are older. (Never
//     happened in 10,000 levels either.)
const SHARED_BRANCHES = {
  start: 'if (scrGetRoomX(x) == global.startRoomX and scrGetRoomY(y) == global.startRoomY)',
  end: 'else if (scrGetRoomX(x) == global.endRoomX and scrGetRoomY(y) == global.endRoomY)',
  landing: 'else if (roomPath == 3)', drop: 'else',
};
const branches = {
  jungle: { ...SHARED_BRANCHES, side: 'else if (roomPath == 0 and rand(1,3) <= 2)', main: 'else if (roomPath == 0 or roomPath == 1)',
    shopL: 'else if (roomPath == 4)', shopR: 'else if (roomPath == 5)',
    lakeBottom: 'else if (roomPath == 7)', lakeTop: 'else if (roomPath == 8)', mouth: 'else if (roomPath == 9)' },
  market: { ...SHARED_BRANCHES, main: 'else if (roomPath == 1)', ankh: 'else if (roomPath == 4 and x == 496)',
    shopL: 'else if (roomPath == 4)', shopR: 'else if (roomPath == 5)' },
};
// The same roll in the two room scripts.
const LINES = {
  jungle: { startDrop: 54, start: 55, endBelow: 68, end: 69, landing: 145, dropBelow: 232, drop: 231, plinth: 259, ground: 267, ground2: 268,
    air: 280, vines: 291, two: 331, three: 346, seven: 351, prize: 417, bones: 492, trunk: 505, right: 518, left: 524 },
  market: { startDrop: 54, start: 55, endBelow: 67, end: 68, landing: 97, dropBelow: 150, drop: 149, plinth: 177, ground: 185, ground2: 186,
    air: 198, vines: 209, two: 249, three: 259, seven: 266, prize: 312, bones: 375, trunk: 388, right: 401, left: 407 },
};
// Rolls in the create events of objects, and what the generator hands on in `extra`.
const FACING = { oZombie: 20, oFrog: 22, oFireFrog: 22, oMonkey: 20 };

// Looks the jungle can ask for: whole pictures of 16x16 parts, and sprites. Until the art has its own
// table (build/art/jungle/looks.json) this order gives the numbers, from 1.
const LOOK_PICTURES = ['bgCave', 'bgExtras', 'bgExtrasLush', 'bgCaveTop2', 'bgTrees', 'bgWanted', 'bgDiceSign', 'bgKaliBody'];
const LOOK_SPRITES = `sLush sLushUp sLushUp2 sLushDown sLushGold sLushGoldBig sLushSmooth sTemple sTempleGold sTempleGoldBig
  sTempleUp sTempleUp2 sTempleUp3 sTempleUp4 sTempleUp5 sTempleUp6 sTempleUp7 sTempleUp8 sTempleDown
  sBlock sEntrance sExit sLadder sLadderTop sVine sVineSource sVineBottom sSpikes sWeb sIceBlock
  sWater sWaterTop sWaterBottom sWaterBottom2 sWaterBottom3 sWaterBottom4 sWaterBottomTall1 sWaterBottomTall2
  sTreeTrunk sTreeTop sTreeTopDead sTreeBranchLeft sTreeBranchRight sTreeBranchDeadL sTreeBranchDeadR
  sLeaves sLeavesRight sLeavesTop sLeavesDead sLeavesDeadR sSkullBlock sSpearTrap1 sSpearTrap2 sSpearTrapLit
  sGrave2 sGrave3 sGrave4 sGrave5 sGrave6 sGraveAsh sSacAltarLeft sSacAltarRight
  sSignGeneral sSignBomb sSignWeapon sSignRare sSignClothing sSignCraps sSignKissing`.split(/\s+/);

function jungle(g) {
  const { G, game, rand, odds, create, destroy, pose, solid, solidOf, at, hit, distance, tile, path, start, end,
    flags, entrance, inShop, roomX, roomY, all, W, H } = g;

  // ============================================================ create events
  const block = (name, sprite, first) => b => {                  // oLush and oTemple, event 0_0
    const { x, y } = b, O = odds(name), n = O.roll(7);
    if (n < 20) pose(b, sprite + 'Gold');
    else if (n < 30) pose(b, sprite + 'GoldBig');
    else if (x > 1 && x < W - 16 && y > 1 && y < H - 16) {
      if (O.won(first)) create(x + 8, y + 8, 'oSapphireBig');
      else if (O.won(first + 1)) create(x + 8, y + 8, 'oEmeraldBig');
      else if (O.won(first + 2)) create(x + 8, y + 8, 'oRubyBig');
      else if (O.won(first + 3)) g.undergroundItem(x + 8, y + 8);
    }
  };
  const created = {
    oLush: block('oLush', 'sLush', 13), oTemple: block('oTemple', 'sTemple', 14),
    oGrave: b => pose(b, 'sGrave' + (odds('oGrave').roll(5) + 1)),
    oLeaves(b) {
      const right = solidOf(b.x - 16, b.y, 'oTree') || at(b.x - 16, b.y, 'oLeaves');
      if (flags.cemetery) pose(b, right ? 'sLeavesDeadR' : 'sLeavesDead'); else if (right) pose(b, 'sLeavesRight');
    },
    oTreeBranch(b) { if (flags.cemetery) pose(b, 'sTreeBranchDeadR'); },
    oPiranha(b) { b.extra = odds('oPiranha').won(15) ? 1 : 0; },            // swims to the left
  };
  for (const [o, line] of Object.entries(FACING)) created[o] = b => { b.extra = odds(o).roll(line); };   // 0 left, 1 right

  // Destroy events. Rubble is rolled, not made; it flies about when the level starts.
  const rubble = n => { for (let i = 0; i < 4 * n; i++) rand(0, 8); };
  const destroyed = {
    // cleanDeath is set, so only what oSolid does: spikes on top go (J7)
    clean({ x, y }) { if (at(x + 8, y - 1, 'oSpikes')) destroy(hit(x + 8, y - 1, x + 23, y + 14, 'oSpikes')); },
    oGrave: () => rubble(3),
    oTreeBranch(b) { if (!/Dead/.test(b.sprite)) rubble(1); },
  };

  // ============================================================ scrRoomGen2, scrRoomGenMarket
  function roomGen(rx, ry) {
    const market = flags.blackMarket, name = market ? 'market' : 'jungle', S = LINES[name], { rooms, patches } = g.data.areas[name];
    const R = odds(market ? 'scrRoomGenMarket' : 'scrRoomGen2');
    const p = path[rx][ry], above = ry ? path[rx][ry - 1] : -1, isStart = rx === start[0] && ry === start[1];
    let shopType = '', set, n;
    if (isStart) { set = 'start'; n = R.roll(p === 2 ? S.startDrop : S.start); }
    else if (rx === end[0] && ry === end[1]) { set = 'end'; n = flags.lake ? R.roll(67) : R.roll(above === 2 ? S.endBelow : S.end); }
    else if (market) {
      if (p === 1) { set = 'main'; n = R.roll(79); }
      else if (p === 3) { set = 'landing'; n = R.roll(S.landing); }
      else if (p === 4 && rx === 3) { set = 'ankh'; n = 0; shopType = 'Ankh'; }
      else if (p === 4) {
        set = 'shopL'; n = 0;
        const list = ['', 'General', 'Bomb', 'Weapon', 'Rare', 'Clothing'];
        let k = R.roll(123);
        const m = k;
        while (shopType === '') {
          if (!game.shops.has(list[k])) { shopType = list[k]; game.shops.add(shopType); }
          if (++k > 5) k = 1;
          if (k === m) { shopType = 'General'; break; }          // J4
        }
      }
      else if (p === 5) { set = 'shopR'; n = 0; shopType = 'Craps'; }
    }
    else if (p === 0 && R.won(79)) {
      set = 'side';
      if (!game.altar && R.won(81)) { n = 10; game.altar = true; }
      else if (game.idol) n = R.roll(88);
      else { n = R.roll(92); if (n === 9) game.idol = true; }
    }
    else if (p === 0 || p === 1) { set = 'main'; n = R.roll(121); }
    else if (p === 3) { set = 'landing'; n = R.roll(S.landing); }
    else if (p === 4 || p === 5) {
      set = p === 4 ? 'shopL' : 'shopR';
      n = R.roll(p === 4 ? 164 : 179);
      shopType = g.SHOPS[n];
      if (n === 7) game.damsel = true;
    }
    else if (p === 7) { set = 'lakeBottom'; n = R.roll(192); }
    else if (p === 8) { set = 'lakeTop'; n = R.roll(above === 2 ? 207 : 209); }
    else if (p === 9) { set = 'mouth'; n = R.roll(224); }
    if (!set) { set = 'drop'; n = R.roll(above !== 2 ? S.drop : S.dropBelow); }
    if (shopType) g.shops.push(shopType);
    const choice = rooms[set][n] ?? rooms[set][0];               // [0]: the plain shop
    let str = choice[0];
    if (set === 'main' && choice.length > 1) str = choice[R.won(130) ? 0 : 1];
    if (set === 'side' && choice.length > 1) str = choice[flags.cemetery ? 0 : 1];

    // Patches. They may cover cells that are still to be looked at.
    for (let i = 0; i < 80; i++) {
      const list = patches[str[i]];
      if (!list) continue;
      let k;
      if (str[i] === '8') k = R.roll(S.plinth);
      else if (str[i] === '5') k = R.won(S.ground) ? R.roll(S.ground, {}, 1) : R.roll(S.ground2);
      else k = R.roll(str[i] === '6' ? S.air : S.vines);
      const patch = list[k];
      for (let row = 0; 5 * row < patch.length; row++) {         // string_delete, then string_insert
        const j = i + 10 * row;
        str = str.slice(0, j) + str.slice(j + 5);
        str = str.slice(0, j) + patch.slice(5 * row, 5 * row + 5) + str.slice(j);
      }
    }

    const wall = o => { o.shopWall = true; };
    for (let j = 0; j < 8; j++) for (let i = 0; i < 10; i++) {
      const t = str[i + j * 10], x = 16 + rx * 160 + i * 16, y = 16 + ry * 128 + j * 16;
      switch (t) {
        case '0': break;
        case '1': if (!solid(x, y)) create(x, y, 'oLush'); break;
        case '2': if (R.won(S.two) && !solid(x, y)) create(x, y, 'oLush'); break;
        case 't': if (!solid(x, y)) create(x, y, 'oTemple'); break;
        case 'r': if (!solid(x, y)) create(x, y, R.won(341) ? 'oTemple' : 'oLush'); break;
        case '3': if (!solid(x, y)) create(x, y, R.won(S.three) ? 'oWaterSwim' : 'oLush'); break;
        case 'L': create(x, y, 'oVine'); break;
        case 'G': create(x, y, 'oLadderOrange'); break;
        case 'H': create(x, y, 'oLadderTop'); break;
        case '7': if (R.won(S.seven)) create(x, y, 'oSpikes'); break;
        case 's': create(x, y, 'oSpikes'); break;
        case '4': create(x, y, 'oPushBlock'); break;
        case '9': {
          const below = create(x, y + 16, 'oLush');
          if (isStart) create(x, y, 'oEntrance');
          else { create(x, y, 'oExit'); below.invincible = true; }
          break;
        }
        case 'w': create(x, y, 'oWaterSwim'); break;
        case 'v': create(x, y, 'oWaterSwim'); create(x, y, 'oLush'); break;
        case ',': create(x, y, 'oWaterSwim'); if (R.won(388)) create(x, y, 'oLush'); break;
        case 'J': create(x, y, 'oWaterSwim'); create(x, y, 'oJaws'); break;
        case 'I': create(x + 16, y + 12, 'oGoldIdol'); break;
        case 'C': create(x + 16, y + 12, 'oCrystalSkull'); break;
        case '.': if (!solid(x, y)) wall(create(x, y, 'oLush')); break;
        case 'Q': if (shopType === 'Craps') tile('bgDiceSign', 0, 0, 48, 32, x, y, 9004); break;
        case 'q': R.roll(S.prize); g.highEndItem(x + 8, y + 8).extra = 2; break;
        case '+': { const o = create(x, y, 'oSolid'); pose(o, 'sIceBlock'); wall(o); break; }
        case 'W': g.wanted(x, y); break;
        case 'b': { const o = create(x, y, 'oBrickSmooth'); pose(o, 'sLushSmooth'); wall(o); break; }
        case 'l': create(x, y, game.damsel && !market ? 'oLampRed' : 'oLamp'); break;
        case 'K': create(x, y, 'oShopkeeper').extra = shopType === 'Ankh' ? g.ANKH : g.SHOPS.indexOf(shopType); break;
        case 'k': pose(create(x, y, 'oSign'), 'sSign' + shopType); break;
        case 'i': g.shopItem(shopType, x, y).extra = 1; break;
        case 'u': case 'z': create(x + 8, y + 8, 'oDice'); break;
        case 'D': create(x + 8, y + 8, 'oDamsel').extra = 1; break;
        case 'A': create(x + 8, y + 8, 'oAnkh').extra = 1; break;
        case 'B': create(x, y, 'oTrapBlock'); break;
        case 'x':
          create(x, y, 'oSacAltarLeft'); create(x + 16, y, 'oSacAltarRight');
          tile('bgKaliBody', 0, 0, 64, 64, x - 16, y - 48, 10001);
          create(x + 16, y - 64, 'oKaliHead');
          break;
        case 'p': R.roll(S.bones); create(x, y, 'oFakeBones'); break;      // J6
        case 'T': tree(x, y); break;
        default: throw Error(`no rule for "${t}" in ${name}`);
      }
    }

    function tree(x, y) {
      create(x, y, 'oTree');
      let ty = y - 16, right = false, left = false;
      for (let m = 0; m < 5; m++) {
        if (R.won(S.trunk, { m })) break;
        if (solid(x, ty - 16) || solid(x - 16, ty - 16) || solid(x + 16, ty - 16)) break;
        create(x, ty, 'oTree');                                  // J2
        if (m < 4) {                                             // a branch never above a branch
          if (R.won(S.right) && !right) { create(x + 16, ty, 'oTreeBranch'); right = true; } else right = false;
          if (R.won(S.left) && !left) { create(x - 16, ty, 'oTreeBranch'); left = true; } else left = false;
        }
        ty -= 16;
      }
      create(x - 16, ty + 16, 'oLeaves');
      create(x + 16, ty + 16, 'oLeaves');
    }
  }

  // ============================================================ scrEntityGen 173-337
  function entityGen(dark, genMarketEntrance) {
    const E = odds('scrEntityGen'), door = entrance();
    // The vertical lines between rooms. Neither graves nor spear traps there.
    const seam = x => x === 160 || x === 176 || x === 320 || x === 336 || x === 480 || x === 496;
    if (flags.cemetery) for (const { o, x, y } of all.slice()) if (o === 'oLush') {
      if (solid(x, y - 16) || at(x, y - 16, 'oEntrance') || at(x, y - 16, 'oExit') || !E.won(184) || seam(x)) continue;
      const grave = create(x, y - 16, 'oGrave');
      if (E.won(188)) { pose(grave, 'sGraveAsh'); create(x + 8, y + 8, 'oShotgun'); }   // J1
      else if (!at(x + 8, y + 8, 'oTreasure')) {
        if (E.won(198)) create(x + 8, y + 8, 'oGoldNugget');
        else if (E.won(199)) create(x + 8, y + 8, 'oSapphireBig');
        else if (E.won(200)) create(x + 8, y + 8, 'oEmeraldBig');
        else if (E.won(201)) create(x + 8, y + 8, 'oRubyBig');
      }
    }

    const isTree = s => s.o === 'oTree', isAltar = s => s.is.has('oSacAltarLeft');
    const marketDoor = s => { create(s.x, s.y - 16, 'oXMarket'); s.invincible = true; G.madeMarketEntrance = true; };
    let marketChance = g.data.marketChance;                      // never used in two levels, so it need not be kept
    // Traps made in here are not visited; a block they replace still runs to the end of its turn.
    for (const s of all.slice()) if (s.solid && !s.dead) {
      const { x, y } = s;
      if (E.won(210) && !solid(x, y - 16)) tile('bgTrees', 0, 0, 16, 48, x, y - 32, 9005);
      if (inShop(x, y)) continue;
      const above = solid(x, y - 16);
      if (y > 32 && above && genMarketEntrance && !G.madeMarketEntrance) {
        if (!isTree(above) && !isAltar(s) && !above.invincible && E.won(218, { 'global.marketChance': marketChance })) marketDoor(s);
        else marketChance--;                                     // J3
      } else if (!isTree(s) && !isAltar(s) && y !== 0 && !above && !solid(x, y - 32) && !hit(x, y - 16, x + 15, y - 1, 'oEnemy') &&
          (!solid(x - 16, y) || !solid(x + 16, y)) && solid(x, y + 16) && !at(x, y, 'oXMarket') &&
          Math.hypot(x - door.x, y - door.y) > 64) {
        if (dark && !at(x, y - 32, 'oWater') && E.won(235)) create(x, y - 32, 'oTikiTorch');
        else if (E.won(239) && !seam(x)) {                       // 242-246 can never happen: nothing solid is above
          create(x, y, 'oSpearTrapBottom');
          create(x, y - 16, dark ? 'oSpearTrapLit' : 'oSpearTrapTop');
          destroy(s);
        }
      }
      if (!isAltar(s)) g.treasureGen(s, flags.cemetery ? 10 : 0);

      if (roomX(x) === start[0] && roomY(y - 16) === start[1]) continue;
      if (y < H - 64 && !solid(x, y + 16) && !solid(x, y + 32) && !at(x, y + 16, 'oWater') && !at(x, y + 32, 'oWater')) {
        if (dark && E.won(271)) create(x, y + 16, 'oScarab');
        else if (E.won(272, { n: flags.cemetery ? 60 : 80 })) create(x, y + 16, 'oBat');   // 268, 269
      }
      if (y > 16 && !solid(x, y - 16) && !at(x, y, 'oEnemy') && !at(x, y, 'oSpikes')) {
        if (flags.cemetery) {
          if (E.won(282)) create(x, y - 16, 'oZombie');
          else if (E.won(283)) create(x, y - 16, 'oVampire');
        } else if (!at(x, y - 16, 'oWater')) {
          const n = flags.blackMarket && y % 128 === 0 ? 0 : 1;  // 287: no man trap beside the shopkeepers
          if (E.won(289, { n })) create(x, y - 16, 'oManTrap');
          else if (E.won(290)) create(x, y - 16, 'oCaveman');
          else if (E.won(291)) create(x, y - 16, 'oFireFrog');
          else if (E.won(292)) create(x, y - 16, 'oFrog');
        }
        else if (E.won(294)) create(x, y - 16, 'oFireFrog');
        else if (E.won(295)) create(x, y - 16, 'oFrog');
      }
    }
    // 304-319 would make a door in every wall, because the test for the first is missing. By J3 it never runs.
    if (genMarketEntrance && !G.madeMarketEntrance) throw Error('no market entrance');
    for (const v of all.slice()) if (v.o === 'oVine' && E.won(323)) create(v.x, v.y, 'oMonkey');
    for (const w of all.slice()) if (w.o === 'oWaterSwim' && !solid(w.x, w.y) && E.won(330)) create(w.x + 4, w.y + 4, flags.cemetery ? 'oDeadFish' : 'oPiranha');
  }

  // ============================================================ scrSetupWalls
  function setupWalls(bottom) {
    const S = odds('scrSetupWalls'), cover = (n, x, y) => tile('bgCaveTop2', n, 0, 16, 16, x, y, 3);
    const each = (o, f) => { for (const b of all.slice()) if (b.o === o && !b.dead) f(b, b.x, b.y); };
    each('oLush', (b, x, y) => {
      const up = y === 0 || solidOf(x, y - 16, 'oLush'), down = y >= bottom || solidOf(x, y + 16, 'oLush');
      if (!up) {
        pose(b, 'sLushUp');
        cover(S.won(87) ? 32 : S.won(88) ? 0 : 16, x, y - 16);
      }
      if (!down) {
        pose(b, up ? 'sLushDown' : 'sLushUp2');
        if (!solid(x, y + 16)) { if (S.won(100)) cover(48, x, y + 16); else if (S.won(101)) cover(64, x, y + 16); }
      }
    });
    each('oTemple', (b, x, y) => {
      const is = (x, y) => solidOf(x, y, 'oTemple');
      const up = y === 0 || is(x, y - 16), down = y >= bottom || is(x, y + 16), left = is(x - 16, y), right = is(x + 16, y);
      if (!up) {
        if (S.won(250)) tile('bgCaveTop4', 0, 0, 16, 16, x, y - 16, 3);
        else if (S.won(251)) tile('bgCaveTop4', 16, 0, 16, 16, x, y - 16, 3);
        const n = !left && !right ? [6, 5] : !left ? [7, 3] : !right ? [8, 4] : [2, ''];
        pose(b, 'sTempleUp' + n[down ? 1 : 0]);
      } else if (!down) pose(b, 'sTempleDown');
    });
    const water = (x, y) => at(x, y, 'oWater');
    each('oWaterSwim', (w, x, y) => {
      const upWater = water(x, y - 16), up = solid(x, y - 16), down = solid(x, y + 16) && !water(x, y + 16);
      if (!up && !upWater) pose(w, 'sWaterTop');
      if (upWater && water(x, y - 32) && down && S.won(378)) { pose(w, 'sWaterBottomTall2'); pose(upWater, 'sWaterBottomTall1'); }
      else if ((up || upWater) && down) pose(w, 'sWaterBottom' + ['', '2', '3', '4'][S.roll(386) - 1]);
    });
    each('oVine', (v, x, y) => {
      if (!at(x + 8, y - 8, 'oLadder')) pose(v, 'sVineSource');
      else if (!at(x + 8, y + 16, 'oLadder')) pose(v, 'sVineBottom');
    });
    each('oTree', (b, x, y) => { if (!solidOf(x, y - 16, 'oTree')) { pose(b, flags.cemetery ? 'sTreeTopDead' : 'sTreeTop'); b.depth = 1; } });
    each('oTreeBranch', (b, x, y) => {
      if (at(x, y - 16, 'oLeaves')) destroy(b);
      if (solidOf(x + 16, y, 'oTree')) pose(b, flags.cemetery ? 'sTreeBranchDeadL' : 'sTreeBranchLeft');
    });
  }

  // scrInitLevel 268-273, scrCheckWaterTop: the surface runs on to both sides, also under rock
  function waterTops() {
    const spread = (w, d) => {
      for (let o; (o = at(w.x + d, w.y, 'oWater')) && o.sprite !== 'sWaterTop'; w = o) pose(o, 'sWaterTop');
    };
    for (const w of all) if (w.o === 'oWaterSwim' && w.sprite === 'sWaterTop') { spread(w, -16); spread(w, 16); }
  }
  return { created, destroyed, roomGen, entityGen, setupWalls, waterTops };
}
module.exports = { create: jungle, branches, LOOK_PICTURES, LOOK_SPRITES };
