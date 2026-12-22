'use strict';
// Reference generator for the mines, levels 1-4: the original's scrInitLevel and all it calls,
// line by line. "GML 123" means line 123 of the script or event named above the code.
//
// From Spelunky, Copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. This is a modified version:
// unofficial, free, not for sale. Terms: COPYING.txt.
//
// Nothing of the original is typed in here: templates, patches, sprites and masks come from the
// decoded files through loadData(). With that data the code also runs in a browser.
//
// WHERE GAMEMAKER 8 IS A GUESS (read from the GML or known of GM8, not measured in the original):
//  G1 (dropped) `and` and `or` always evaluate both sides, so a rand() in the second half always
//     rolls. It costs a third more rolls and changes no odds, so here they stop early (CONTRACTS.md).
//     generate(seed, level, state, true) still does it GameMaker's way.
//  G2 `with` visits instances in the order they were created, parents' and children's together.
//  G3 Arguments and operands are evaluated left to right (only background pebbles, bgExtras).
//  G4 distance_to_object without such an instance gives a large number. scrTreasureGen:26-28 would
//     otherwise return at once in every level without an idol, and there would be no treasure.
//  G5 `distance_to_object(oGiantSpider < 100)` (scrTreasureGen:55, 97) is a misplaced bracket.
//     oGiantSpider is object 749 in the EXE, so this asks for object 0, which does not exist: by G4
//     that is large, hence true, and webs are 1 in 5 (alcove) and 1 in 10 (tunnel), never 1 in 60.
//  G6 Distance between boxes is measured between their outermost pixels (1 for neighbours). If
//     it is measured between edges (0), some blocks at 43 across and 49 down of an idol differ.
//  G7 A dangling `else` belongs to the nearest `if` (scrLevelGen:108-124).
//  G8 A missing argument0 is 0 (scrTreasureGen is called without one).
//  G9 A destroyed instance is out of `with` and out of collision tests at once.
//  G10 bgCave starts at the room's corner (0,0).
// LEFT OUT: the 3 bits of rubble that each replaced oBlock throws at the start of a level (rolled,
// not returned), and the messages of shops.
const { KIND } = require('../compiler/kinds');
const { THING, things } = require('../compiler/things');

const COLS = 42, ROWS = 34;
const W = COLS * 16, H = ROWS * 16;            // rLevel: 672 x 544
const GW = COLS + 1;                           // the border loop also fills column 42, outside the room
const SHOPS = ['none', 'General', 'Bomb', 'Weapon', 'Rare', 'Clothing', 'Craps', 'Kissing'];
const PATROL = 8;                              // extra of a shopkeeper who guards the exit

// ---------------------------------------------------------------- data out of the original's files
const BRANCH = {
  start: 'if (scrGetRoomX(x) == global.startRoomX and scrGetRoomY(y) == global.startRoomY)',
  end: 'else if (scrGetRoomX(x) == global.endRoomX and scrGetRoomY(y) == global.endRoomY)',
  side: 'else if (roomPath == 0)', main: 'else if (roomPath == 0 or roomPath == 1)',
  landing: 'else if (roomPath == 3)', shopL: 'else if (roomPath == 4)', shopR: 'else if (roomPath == 5)',
  pit: 'else if (roomPath == 8)', pitEnd: 'else if (roomPath == 9)', drop: 'else',
};
function loadData(orig, looks) {
  const fs = require('fs'), path = require('path');
  const { extractTables } = require('../compiler/gml-tables');
  const t = extractTables(path.join(orig, 'scripts'));
  const rooms = {}, patches = { 5: [], 6: [], 8: [] }, probs = {}, objects = {}, sprites = {};
  for (const [key, branch] of Object.entries(BRANCH)) {
    const set = rooms[key] = [];
    // [n] = the template of case n, or two of them for `if (rand(1,2) == 1) ... else ...`
    for (const r of t.rooms) if (r.branch === branch) (set[r.case ?? 0] ??= []).push(r.value);
    if (!set.length) throw Error('no templates for ' + key);
  }
  for (const p of t.patches) patches[p.marker][p.case] = p.value;
  for (const p of t.probabilityDefaults) probs[p.name] = p.value;
  for (const f of fs.readdirSync(path.join(orig, 'objects'))) {
    const m = /^\/\/ sprite (\S+) parent (\S+) solid \d+ depth (-?\d+)/.exec(fs.readFileSync(path.join(orig, 'objects', f), 'utf8'));
    if (m) objects[f.slice(0, -4)] = [m[1], m[2], +m[3]];
  }
  for (const s of JSON.parse(fs.readFileSync(path.join(orig, 'index.json'))).sprites) {
    const [l, r, b, top] = s.mask[0] ?? [0, 0, 0, 0];
    sprites[s.name] = [l - s.ox, top - s.oy, r - s.ox, b - s.oy];   // box around the origin
  }
  return { rooms, patches, probs, objects, sprites, looks };
}

// ---------------------------------------------------------------- random numbers, as in CONTRACTS.md
class Rolls {
  constructor(seed, level, full = false) {
    this.full = full;
    this.x = ((seed & 0xFFFF) ^ (level * 0x9E37 & 0xFFFF)) || 1;
    this.w = seed >>> 16;
    this.count = this.idle = 0;
  }
  // `used` is false where only G1 makes the roll happen; the caller then ignores the result.
  rand(a, b, used = true) {
    if (!used) { this.idle++; if (!this.full) return a; }
    let x = this.x;
    x ^= x << 7 & 0xFFFF; x ^= x >> 9; x ^= x << 8 & 0xFFFF;
    this.x = x;
    this.w = this.w + 0x6487 & 0xFFFF;
    this.count++;
    return a + Math.floor((x + this.w & 0xFFFF) * (b - a + 1) / 65536);
  }
}

// ---------------------------------------------------------------- instances
const WATCHED = ['oTreasure', 'oChest', 'oSpikes', 'oEnemy', 'oEntrance', 'oExit'];
const SOLID_KIND = { oBrick: 'brick', oBlock: 'block', oPushBlock: 'pushBlock',
  oArrowTrapLeft: 'arrowLeft', oArrowTrapLeftLit: 'arrowLeft', oArrowTrapRight: 'arrowRight',
  oArrowTrapRightLit: 'arrowRight', oAltarLeft: 'altarLeft', oAltarRight: 'altarRight',
  oSacAltarLeft: 'sacAltarLeft', oSacAltarRight: 'sacAltarRight', oSolid: 'shopSolid',
  oBrickSmooth: 'shopSmooth', oSign: 'sign' };
const CELL_KIND = { oLadderOrange: 'ladder', oLadderTop: 'ladderTop', oSpikes: 'spikes',
  oEntrance: 'entrance', oExit: 'exit', oWeb: 'web' };
// If one cell holds several of them, the first in this list is kept.
const CELL_ORDER = ['oEntrance', 'oExit', 'oLadderTop', 'oLadderOrange', 'oSpikes', 'oWeb'];
const thingAt = new Map(things.filter(t => t.object).map(t => [`${t.object},${t.dx},${t.dy}`, t.id]));

function createGenerator(data) {
  const classes = {};                          // object -> what it is a child of, itself included
  for (const o in data.objects) {
    const set = classes[o] = new Set();
    for (let p = o; data.objects[p]; p = data.objects[p][1]) set.add(p);
  }

  return function generate(seed, level, stateIn = {}, full = false) {
    if (!(level >= 1 && level <= 4)) throw Error('only levels 1-4 exist so far');
    const rolls = new Rolls(seed, level, full);
    const rand = (a, b, used) => rolls.rand(a, b, used);
    const G = { madeUdjatEye: false, hadDarkLevel: false, noDarkLevel: false, madeBlackMarket: false,
      murderer: false, thiefLevel: 0, isDamsel: false, isTunnelMan: false, ...stateIn };
    const game = { damsel: false, idol: false, altar: false };   // oGame, new in every level
    const all = [], counts = {}, tiles = [], shops = [];
    const solidGrid = Array(GW * ROWS).fill(null);
    const cells = new Map();                                     // cell -> watched instances touching it
    let entrance = null, exit = null, idol = null;

    const exists = o => (counts[o] ?? 0) > 0;
    const eachCell = (b, f) => {
      for (let cy = b[1] >> 4; cy <= b[3] >> 4; cy++) for (let cx = b[0] >> 4; cx <= b[2] >> 4; cx++) f(cy * 64 + cx);
    };
    function create(x, y, o) {
      const head = data.objects[o];
      if (!head) throw Error('no object ' + o);
      const is = classes[o], m = data.sprites[head[0]] ?? [0, 0, 0, 0];
      const obj = { o, x, y, is, sprite: head[0], depth: head[2], dead: false, extra: 0,
        box: [x + m[0], y + m[1], x + m[2], y + m[3]], solid: is.has('oSolid') };
      all.push(obj);
      counts[o] = (counts[o] ?? 0) + 1;
      if (obj.solid) {
        const i = (y >> 4) * GW + (x >> 4);
        if (solidGrid[i] && !solidGrid[i].dead && !solidGrid[i].leaving) throw Error(`two solids at ${x},${y}`);
        solidGrid[i] = obj;
      } else if (WATCHED.some(c => is.has(c))) {
        eachCell(obj.box, i => cells.has(i) ? cells.get(i).push(obj) : cells.set(i, [obj]));
      }
      created[o]?.(obj);
      return obj;
    }
    function destroy(obj) {
      obj.dead = true;
      counts[obj.o]--;
      // oBlock, event 1_0: three bits of rubble, 4 rolls each for their places. The event does not
      // call its parent's, so spikes on the block stay and no shopkeeper gets angry.
      if (obj.o === 'oBlock') for (let i = 0; i < 12; i++) rand(0, 8);
    }
    const created = {
      oBrick(b) {                                                // object oBrick, event 0_0
        const { x, y } = b;
        if (rand(1, 10) === 1) b.sprite = 'sBrick2';
        const n = rand(1, 100);
        if (n < 20) b.sprite = 'sBrickGold';
        else if (n < 30) b.sprite = 'sBrickGoldBig';
        else if (x > 1 && x < W - 16 && y > 1 && y < H - 16) {
          if (rand(1, 100) === 1) create(x + 8, y + 8, 'oSapphireBig');
          else if (rand(1, 120) === 1) create(x + 8, y + 8, 'oEmeraldBig');
          else if (rand(1, 140) === 1) create(x + 8, y + 8, 'oRubyBig');
          else if (rand(1, 1200) === 1) undergroundItem(x + 8, y + 8);
        }
      },
      oGiantSpiderHang({ x, y }) { create(x, y + 16, 'oWeb'); create(x + 16, y + 16, 'oWeb'); },
      oKaliHead(k) { k.extra = rand(1, 3); k.sprite = 'sKaliHead' + k.extra; },
      oScarab(s) { s.extra = rand(10, 30); },
      oDice(d) { d.extra = rand(1, 6); },
      oEntrance(e) { entrance = e; }, oExit(e) { exit = e; }, oGoldIdol(i) { idol = i; },
    };

    // collision_point(x, y, c, 0, 0): boxes only, the asking instance included.
    const solid = (x, y) => {
      const o = x >= 0 && y >= 0 && x < GW * 16 && y < H ? solidGrid[(y >> 4) * GW + (x >> 4)] : null;
      return o && !o.dead ? o : null;
    };
    const at = (x, y, c) => {
      const list = cells.get((y >> 4) * 64 + (x >> 4));
      if (list) for (const o of list) {
        if (!o.dead && o.is.has(c) && x >= o.box[0] && x <= o.box[2] && y >= o.box[1] && y <= o.box[3]) return o;
      }
      return null;
    };
    const solidIn = (x1, x2, y) => { for (let x = x1 & ~15; x <= x2; x += 16) if (solid(x, y)) return true; return false; };
    const distance = (a, b) => {                                 // distance_to_object, see G4 and G6
      if (!b || b.dead) return 1e6;
      const p = a.box, q = b.box;
      return Math.hypot(Math.max(0, q[0] - p[2], p[0] - q[2]), Math.max(0, q[1] - p[3], p[1] - q[3]));
    };
    const tile = (bg, sx, sy, w, h, x, y, depth) => tiles.push({ bg, sx, sy, w, h, x, y, depth });

    // scrGetRoomX, scrGetRoomY, isInShop
    const roomX = x => x < 176 ? 0 : x < 336 ? 1 : x < 496 ? 2 : 3;
    const roomY = y => y < 144 ? 0 : y < 272 ? 1 : y < 400 ? 2 : y < 528 ? 3 : 4;
    const inShop = (x, y) => { const p = path[roomX(x)][roomY(y)]; return p === 4 || p === 5; };

    // ============================================================ scrGenerateItem
    function chance(list, last) { for (const [n, o] of list) if (rand(1, n) === 1) return o; return last; }
    const highEndItem = (x, y) => create(x, y, chance([[40, 'oJetpack'], [25, 'oCapePickup'], [20, 'oShotgun'],
      [10, 'oGloves'], [10, 'oTeleporter'], [8, 'oMattock'], [8, 'oPaste'], [8, 'oSpringShoes'],
      [8, 'oSpikeShoes'], [8, 'oCompass'], [8, 'oPistol'], [8, 'oMachete']], 'oBombBox'));
    function undergroundItem(x, y) {
      const [o, dx = 0, dy = 0] = [['oJetpack', 0, -2], ['oCapePickup'], ['oShotgun'], ['oMattock'],
        ['oTeleporter', 0, 3], ['oGloves', 0, -1], ['oSpectacles'], ['oWebCannon', -2, 0], ['oPistol'],
        ['oMitt', 0, -1], ['oPaste'], ['oSpringShoes'], ['oSpikeShoes'], ['oMachete'], ['oBombBox', 0, -2],
        ['oBow'], ['oCompass'], ['oParaPickup'], ['oRopePile']][rand(0, 18)];
      return create(x + dx, y + dy, o);
    }

    // ============================================================ scrInitLevel, first part
    if (level <= 1) G.hadDarkLevel = false;                      // GML 35-41
    const path = Array.from({ length: 4 }, () => [0, 0, 0, 0, 0]);   // path[x][y]
    for (let i = 0; i <= 42; i++) for (let j = 0; j <= 33; j++) {    // GML 85-157
      if (i === 0 || i === 41 || j === 0 || j >= 33) {
        const b = create(i * 16, j * 16, 'oBrick');
        b.sprite = 'sBrick';
        b.invincible = true;
      }
    }

    // ============================================================ scrLevelGen
    const startX = rand(0, 3), startY = 0;
    let endX = 0, endY = 0, snakePit = false, shop = false;
    {
      let x = startX, y = 0, prevX = x, prevY = 0;
      path[x][y] = 1;
      let n = rand(0, 3);
      rand(1, data.probs.probSacPit, false);                     // GML 71, temple only
      while (y < 4) {
        let d = false;
        if (x === 0) n = rand(3, 5);
        else if (x === 3) n = rand(5, 7);
        else n = rand(1, 5);
        // The dangling else (G7): blocked on one side it tries the other, and only if that room
        // exists and is taken too does it go down. At the edge it just rolls again.
        if (n < 3 || n > 5) {
          if (x > 0) {
            if (path[x - 1][y] === 0) x--;
            else if (x < 3) { if (path[x + 1][y] === 0) x++; else n = 5; }
          }
        } else if (n === 3 || n === 4) {
          if (x < 3) {
            if (path[x + 1][y] === 0) x++;
            else if (x > 0) { if (path[x - 1][y] === 0) x--; else n = 5; }
          }
        }
        if (n === 5) {
          y++;
          d = true;
          if (y < 4) { path[prevX][prevY] = 2; path[x][y] = 3; }
          else { endX = x; endY = y - 1; }
        }
        if (!d) path[x][y] = 1;
        prevX = x; prevY = y;
      }
      // Snake pit, GML 158-204
      pit: for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) {
        const p = path[i], free = p[j] === 0 && p[j + 1] === 0 && p[j + 2] === 0;
        if (rand(1, data.probs.probSnakePit, free) === 1 && free) {
          p[j] = 7; p[j + 1] = 8;
          if (j === 0 && p[3] === 0) { p[2] = 8; p[3] = 9; } else p[j + 2] = 9;
          snakePit = true;
          break pit;
        }
      }
      rand(1, data.probs.probAlien, false);                      // GML 243, 255: ice only
      rand(1, data.probs.probYetiLair, false);
      // Shop, GML 261-310
      if (rand(1, level) <= 2 && level > 1 && !G.madeBlackMarket) {
        const possible = [];
        for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) if (path[j][k] === 0) {
          const next = path[j < 3 ? j + 1 : j - 1][k];
          if (next === 1 || next === 2) possible.push([j, k, j < 3 ? 4 : 5]);
        }
        if (possible.length) {
          const [j, k, type] = possible[rand(0, possible.length - 1)];
          path[j][k] = type;
          shop = true;
        }
      }
    }
    rand(1, data.probs.probCemetary, false);                     // scrInitLevel 176, jungle only

    // ============================================================ scrRoomGen, once per oRoom
    for (let ry = 0; ry < 4; ry++) for (let rx = 0; rx < 4; rx++) roomGen(rx, ry);

    function roomGen(rx, ry) {
      const p = path[rx][ry], above = ry ? path[rx][ry - 1] : -1;
      const isStart = rx === startX && ry === startY;
      let shopType = 'General', set, n;
      if (isStart) { set = 'start'; n = p === 2 ? rand(5, 8) : rand(1, 4); }
      else if (rx === endX && ry === endY) { set = 'end'; n = above === 2 ? rand(2, 4) : rand(3, 6); }
      else if (p === 0) {
        set = 'side';
        const may = level > 1 && !game.altar;
        if (rand(1, 16, may) === 1 && may) { n = 11; game.altar = true; }
        else if (game.idol || ry === 3) n = rand(1, 9);
        else { n = rand(1, 10); if (n === 10) game.idol = true; }
      }
      else if (p === 1) { set = 'main'; n = rand(1, 12); }
      else if (p === 3) { set = 'landing'; n = rand(1, 8); }
      else if (p === 4 || p === 5) {
        set = p === 4 ? 'shopL' : 'shopR';
        n = rand(1, 7);
        shopType = SHOPS[n];
        shops.push(shopType);
        if (n === 7) game.damsel = true;
        if (!data.rooms[set][n]) n = 0;                          // the plain shop
      }
      else if (p === 8) { set = 'pit'; n = rand(1, 1); }
      else if (p === 9) { set = 'pitEnd'; n = rand(1, 1); }
      else { set = 'drop'; n = p === 7 ? rand(4, 12) : above !== 2 ? rand(1, 12) : rand(1, 8); }
      const choice = data.rooms[set][n];
      let str = choice.length > 1 ? choice[rand(1, 2) === 1 ? 0 : 1] : choice[0];

      // Patches, GML 261-347. They may cover cells that are still to be looked at.
      for (let i = 0; i < 80; i++) {
        const list = data.patches[str[i]];
        if (!list) continue;
        const patch = list[rand(1, list.length - 1)];
        for (let k = 0; k < 3; k++) {
          const j = i + 10 * k;                                  // string_delete, then string_insert
          str = str.slice(0, j) + str.slice(j + 5);
          str = str.slice(0, j) + patch.slice(5 * k, 5 * k + 5) + str.slice(j);
        }
      }

      const plain = (x, y) => create(x, y, rand(1, 10) === 1 ? 'oBlock' : 'oBrick');
      const wall = o => { o.shopWall = true; };
      for (let j = 0; j < 8; j++) for (let i = 0; i < 10; i++) { // GML 350-481
        const t = str[i + j * 10], x = 16 + rx * 160 + i * 16, y = 16 + ry * 128 + j * 16;
        if (t === '1' && !solid(x, y)) { plain(x, y); continue; }
        if (rand(1, 2, t === '2') === 1 && t === '2' && !solid(x, y)) { plain(x, y); continue; }
        if (t === 'L') { create(x, y, 'oLadderOrange'); continue; }
        if (t === 'P') { create(x, y, 'oLadderTop'); continue; }
        if (rand(1, 3, t === '7') === 1 && t === '7') { create(x, y, 'oSpikes'); continue; }
        if (rand(1, 4, t === '4') === 1 && t === '4') { create(x, y, 'oPushBlock'); continue; }
        switch (t) {
          case '9': {
            const block = create(x, y + 16, 'oBrick');
            if (isStart) create(x, y, 'oEntrance');
            else { create(x, y, 'oExit'); block.invincible = true; }
            break;
          }
          case 'A': create(x, y, 'oAltarLeft'); create(x + 16, y, 'oAltarRight'); break;
          case 'x':
            create(x, y, 'oSacAltarLeft'); create(x + 16, y, 'oSacAltarRight');
            tile('bgKaliBody', 0, 0, 64, 64, x - 16, y - 48, 10001);
            create(x + 16, y - 64, 'oKaliHead');
            break;
          case 'I': create(x + 16, y + 12, 'oGoldIdol'); break;
          case 'B':
            create(x + 16, y + 12, 'oGiantTikiHead');
            tile('bgTiki', 0, 0, 32, 64, x, y + 32, 10001);
            tile('bgTikiArms', 16 * rand(0, 2), 0, 16, 16, x + 32, y + 32, 10001);
            tile('bgTikiArms', 16 * rand(0, 2), 16, 16, 16, x - 16, y + 32, 10001);
            break;
          case 'Q': if (shopType === 'Craps') tile('bgDiceSign', 0, 0, 48, 32, x, y, 9004); break;
          case 'q': rand(1, 6); highEndItem(x + 8, y + 8).extra = 2; break;    // the prize of the dice house
          case '+': { const o = create(x, y, 'oSolid'); o.sprite = 'sIceBlock'; wall(o); break; }
          case 'W':
            if (G.murderer || G.thiefLevel > 0) tile('bgWanted', G.isDamsel ? 32 : G.isTunnelMan ? 64 : 0, 0, 32, 32, x, y, 9004);
            break;
          case '.': if (!solid(x, y)) wall(plain(x, y)); break;
          case 'b': wall(create(x, y, 'oBrickSmooth')); break;
          case 'l': create(x, y, game.damsel ? 'oLampRed' : 'oLamp'); break;
          case 'K': create(x, y, 'oShopkeeper').extra = SHOPS.indexOf(shopType); break;
          case 'k': create(x, y, 'oSign').sprite = 'sSign' + shopType; break;
          case 'i': shopItem(shopType, x, y).extra = 1; break;
          case 'd': create(x + 8, y + 8, 'oDice'); break;
          case 'D': create(x + 8, y + 8, 'oDamsel').extra = 1; break;
          case 's':
            if (rand(1, 10) === 1) create(x, y, 'oSnake');
            else if (rand(1, 2) === 1) create(x, y, 'oBrick');
            break;
          case 'S': create(x, y, 'oSnake'); break;
          case 'T': create(x + 8, y + 8, 'oRubyBig'); break;
          case 'M': create(x, y, 'oBrick'); create(x + 8, y + 8, 'oMattock'); break;
        }
      }
    }

    // ============================================================ scrShopItemsGen
    // A thing the level already has is never offered twice, except those marked with `!`.
    function shopItem(type, x, y) {
      const put = (o, dy) => create(x + 8, y + dy, o);
      const DY = { oPaste: 10, oWebCannon: 12, oShotgun: 12, oPistol: 12, oMachete: 12, oBow: 12,
        oSpringShoes: 10, oSpectacles: 10, oGloves: 8, oMitt: 8, oCapePickup: 10, oSpikeShoes: 10,
        oCompass: 10, oMattock: 10, oJetpack: 8, oTeleporter: 12 };
      let m = 20;
      for (;;) {
        let o = null, n;
        if (type === 'Bomb') {
          if (rand(1, 5) === 1) o = 'oPaste';
          else if (rand(1, 4) === 1) return put('oBombBox', 8);
          else return put('oBombBag', 10);
        } else if (type === 'Weapon') {
          n = rand(1, 4);
          if (m <= 0) return put('oBombBag', 10);
          else if (rand(1, 12) === 1) o = 'oWebCannon';
          else if (rand(1, 10) === 1) o = 'oShotgun';
          else if (rand(1, 6) === 1) return put('oBombBox', 10);
          else if (n === 3) return put('oBombBag', 10);
          else o = [, 'oPistol', 'oMachete', , 'oBow'][n];
        } else if (type === 'Clothing') {
          n = rand(1, 6);
          if (rand(1, m) === 1) return put('oRopePile', 11);
          o = [, 'oSpringShoes', 'oSpectacles', 'oGloves', 'oMitt', 'oCapePickup', 'oSpikeShoes'][n];
        } else if (type === 'Rare') {
          n = rand(1, 11);
          if (rand(1, m) === 1) return put('oBombBox', 8);
          o = [, 'oSpringShoes', 'oCompass', 'oMattock', 'oSpectacles', 'oJetpack', 'oGloves', 'oMitt',
            'oWebCannon', 'oCapePickup', 'oTeleporter', 'oSpikeShoes'][n];
        } else {
          n = rand(1, 3);
          if (rand(1, 20) === 1) o = 'oMattock';
          else if (rand(1, 10) === 1) o = 'oGloves';
          else if (rand(1, 10) === 1) o = 'oCompass';
          else if (n === 1) return put('oBombBag', 10);
          else if (n === 2) return put('oRopePile', 11);
          else return put('oParaPickup', 10);
        }
        if (!exists(o)) return put(o, DY[o]);
        m--;
      }
    }

    // ============================================================ scrInitLevel 194-226
    const mayDark = !G.hadDarkLevel && !G.noDarkLevel && level !== 1;
    const dark = rand(1, data.probs.probDarkLevel, mayDark) === 1 && mayDark;
    if (dark) G.hadDarkLevel = true;
    let genUdjatEye = false;
    if (!G.madeUdjatEye) {
      if (rand(1, 3, level === 2) === 1 && level === 2) genUdjatEye = true;
      else if (rand(1, 2, level === 3) === 1 && level === 3) genUdjatEye = true;
      else if (level === 4) genUdjatEye = true;
    }
    rand(1, 3, false); rand(1, 2, false);                        // 219-224: market entrance, jungle only

    // ============================================================ scrEntityGen
    let lockedChest = false, key = false, lockedChestChance = 8, giantSpider = false;
    const genGiantSpider = rand(1, 6) === 1;
    for (const s of all.slice()) if (s.solid) {                  // with oSolid; none is made or lost in here
      const { x, y } = s;
      if (inShop(x, y) || y <= 16) continue;
      if (!s.is.has('oSacAltarLeft')) treasureGen(s);            // type != "Altar": the idol's altar has type "None"
      if (roomX(x) === startX && roomY(y - 16) === startY) continue;
      if (y < H - 64 && !solid(x, y + 16) && !solid(x, y + 32) && !at(x, y + 16, 'oEnemy')) {
        const may = genGiantSpider && !giantSpider && !solid(x + 16, y + 16) && !solid(x + 16, y + 32);
        if (rand(1, 40, may) === 1 && may) { create(x, y + 16, 'oGiantSpiderHang'); giantSpider = true; }
        else if (rand(1, 60, dark) === 1 && dark) create(x, y + 16, 'oLamp');
        else if (rand(1, 40, dark) === 1 && dark) create(x, y + 16, 'oScarab');
        else if (rand(1, 60) === 1) create(x, y + 16, 'oBat');
        else if (rand(1, 80) === 1) create(x, y + 16, 'oSpiderHang');
      }
      if (!solid(x, y - 16)) {
        if (rand(1, 60) === 1) create(x, y - 16, 'oSnake');
        else if (rand(1, 800) === 1) create(x, y - 16, 'oCaveman');
      }
    }

    // ============================================================ scrTreasureGen
    function treasureGen(s) {
      const { x, y } = s;
      if (distance(s, entrance) < 32 || distance(s, exit) < 32 || distance(s, idol) < 64) return;
      const open = !solid(x, y - 16);
      const clear = open && !at(x, y - 8, 'oChest') && !at(x, y - 8, 'oSpikes') &&
        !at(x, y - 8, 'oEntrance') && !at(x, y - 8, 'oExit');
      const free = clear && !at(x, y - 1, 'oTreasure');
      if (free) {
        if (rand(1, 100) === 1) { create(x + 8, y - 4, 'oRock'); return; }
        if (rand(1, 40) === 1) { create(x + 8, y - 6, 'oJar'); return; }
      }
      const left = !!solid(x - 16, y - 16), right = !!solid(x + 16, y - 16);
      const bones = () => {
        if (rand(1, 8) === 1) create(x, y - 16, 'oFakeBones');
        else { create(x, y - 16, 'oBones'); create(x + 12, y - 4, 'oSkull'); }
      };
      if (free && solid(x, y - 32) && (left || right)) {         // alcove, GML 50-91
        if (rand(1, 5) === 1) create(x, y - 16, 'oWeb');         // 5: see G5
        else if (genUdjatEye && !lockedChest) {
          if (rand(1, lockedChestChance) === 1) { create(x + 8, y - 8, 'oLockedChest'); lockedChest = true; }
          else lockedChestChance--;
        }
        else if (rand(1, 10) === 1) create(x + 8, y - 8, 'oCrate');
        else if (rand(1, 15) === 1) create(x + 8, y - 8, 'oChest');
        else if (rand(1, 8, !game.damsel) === 1 && !game.damsel) { create(x + 8, y - 8, 'oDamsel'); game.damsel = true; }
        else if (rand(1, 40 - 2 * level) <= 1) bones();
        else if (rand(1, 3) === 1) create(x + 8, y - 4, 'oGoldBar');
        else if (rand(1, 6) === 1) create(x + 8, y - 8, 'oGoldBars');
        else if (rand(1, 6) === 1) create(x + 8, y - 4, 'oEmeraldBig');
        else if (rand(1, 8) === 1) create(x + 8, y - 4, 'oSapphireBig');
        else if (rand(1, 10) === 1) create(x + 8, y - 4, 'oRubyBig');
      } else if (free && left && right) {                        // tunnel, GML 92-116
        if (rand(1, 10) === 1) create(x, y - 16, 'oWeb');        // 10: see G5
        else if (rand(1, 4) === 1) create(x + 8, y - 4, 'oGoldBar');
        else if (rand(1, 8) === 1) create(x + 8, y - 8, 'oGoldBars');
        else if (rand(1, 80 - level) <= 1) bones();
        else if (rand(1, 8) === 1) create(x + 8, y - 4, 'oEmeraldBig');
        else if (rand(1, 9) === 1) create(x + 8, y - 4, 'oSapphireBig');
        else if (rand(1, 10) === 1) create(x + 8, y - 4, 'oRubyBig');
      } else if (clear) {                                        // normal, GML 117-133: treasure above is allowed
        if (rand(1, 40) === 1) create(x + 8, y - 4, 'oGoldBar');
        else if (rand(1, 50) === 1) create(x + 8, y - 8, 'oGoldBars');
        else if (rand(1, 140 - 2 * level) <= 1) bones();
      }
    }

    // ============================================================ scrEntityGen 85-194
    if (genUdjatEye && !lockedChest) {                           // no alcove won: beside the exit
      const { x, y } = exit;
      const room = dx => !solid(x + dx, y) && !at(x + dx, y + 15, 'oTreasure') && !at(x + dx, y + 8, 'oChest') && !at(x + dx, y + 8, 'oSpikes');
      create(room(-8) ? x - 8 : room(8) ? x + 24 : x + 8, y + 8, 'oLockedChest');
      lockedChest = true;
    }
    if (lockedChest) {                                           // the key replaces a treasure
      const treasures = all.filter(t => t.is.has('oTreasure'));
      const swap = t => {
        create(t.x, t.y + (t.o === 'oGoldBars' ? 4 : 0), 'oKey');
        key = true;
        destroy(t);
      };
      for (let n = 1; n < 8 && !key; n++) for (const t of treasures) {
        const may = !solid(t.x, t.y);
        if (rand(1, 8) <= 1 && may) { swap(t); break; }
      }
      if (!key) for (const t of treasures) if (!solid(t.x, t.y)) { swap(t); break; }
    }
    if (key) G.madeUdjatEye = true;

    for (const b of all.slice()) if (b.o === 'oBlock') {         // with oBlock: arrow traps
      const { x, y } = b;
      if (inShop(x, y)) continue;
      const n = Math.hypot(x - entrance.x, y - entrance.y);
      const may = !(y === entrance.y && n < 144) && n > 48;
      if (rand(1, 4) === 1 && may) {
        let trap = null;
        if (solid(x + 16, y) && !solidIn(x - 32, x - 1, y)) trap = 'oArrowTrapLeft';
        else if (solid(x - 16, y) && !solidIn(x + 16, x + 48, y)) trap = 'oArrowTrapRight';
        if (trap) { b.leaving = true; create(x, y, trap + (dark ? 'Lit' : '')); destroy(b); }
      }
    }
    if (dark) {                                                  // GML 523-542
      const { x, y } = entrance;
      create(!solid(x - 16, y) ? x - 8 : !solid(x + 16, y) ? x + 24 : x + 8, y + 8, 'oFlareCrate');
    }

    // ============================================================ scrSetupWalls(528)
    const brick = (x, y) => solid(x, y)?.o === 'oBrick';
    for (const b of all) if (b.o === 'oBrick') {
      const { x, y } = b;
      const up = y === 0 || brick(x, y - 16), down = y >= 528 || brick(x, y + 16);
      if (!up) {
        b.sprite = down ? 'sCaveUp' : 'sCaveUp2';                // gold in the brick is gone, as in the original
        tile('bgCaveTop', rand(1, 3) < 3 ? 0 : 16, 0, 16, 16, x, y - 16, 3);
      } else if (!down) b.sprite = 'sBrickDown';
    }
    for (const b of all.slice()) if (b.o === 'oBlock' && !b.dead) {
      const down = brick(b.x, b.y + 16);
      if (rand(1, 4, down) === 1 && down) { b.leaving = true; create(b.x, b.y, 'oPushBlock'); destroy(b); }
    }

    // ============================================================ scrInitLevel 250-303
    for (let i = 0; i < 20; i++) {
      rand(1, 3, false); rand(1, 3, false); rand(1, 3, false);   // the other areas' tests
      const f = 32 * rand(0, 1), x = 16 * rand(1, 42);
      tile('bgExtras', f, 0, 32, 32, x, 16 * rand(1, 33), 10002);
    }
    if (G.murderer || G.thiefLevel > 0) create(exit.x, exit.y, 'oShopkeeper').extra = PATROL;
    for (const t of all) if (!t.dead && t.is.has('oTreasure') && solid(t.x, t.y)?.invincible) destroy(t);

    // ============================================================ into the bytes of CONTRACTS.md
    const kind = new Uint8Array(COLS * ROWS), look = new Uint8Array(COLS * ROWS);
    const missingLooks = new Set();                              // the art has no look of this name yet
    const lookOf = name => data.looks[name] ?? (missingLooks.add(name), data.looks.sBlock ?? 0);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) look[r * COLS + c] = lookOf(`bgCave_${c & 3}_${r & 3}`);
    for (const t of tiles.slice().sort((a, b) => b.depth - a.depth)) {   // the nearest wins
      for (let v = 0; v < t.h; v += 16) for (let u = 0; u < t.w; u += 16) {
        const c = t.x + u >> 4, r = t.y + v >> 4;
        if (c < COLS && r < ROWS) look[r * COLS + c] = lookOf(`${t.bg}_${t.sx + u >> 4}_${t.sy + v >> 4}`);
      }
    }
    const at2 = new Map();                                       // cell -> what is drawn there
    const list = [], outside = [], hidden = [], missingThings = new Set(), objects = all.filter(o => !o.dead);
    const kindOf = o => {
      if (o.o === 'oBrick') return o.invincible ? 'border' : o.shopWall ? 'shopBrick' : 'brick';
      if (o.o === 'oBlock' && o.shopWall) return 'shopBlock';
      return SOLID_KIND[o.o];
    };
    for (const o of objects) {
      const c = o.x >> 4, r = o.y >> 4, i = r * COLS + c;
      if (c >= COLS || c < 0 || r < 0 || r >= ROWS) { outside.push(o.o); continue; }
      const name = o.solid ? kindOf(o) : CELL_KIND[o.o];
      if (name) {
        const id = KIND[name];
        if (id === undefined) throw Error('no kind ' + name);
        if (kind[i]) {
          const rank = q => q.solid ? -1 : CELL_ORDER.indexOf(q.o), old = at2.get(i);
          hidden.push(rank(old) <= rank(o) ? `${o.o} under ${old.o}` : `${old.o} under ${o.o}`);
          if (rank(old) <= rank(o)) continue;
        }
        at2.set(i, o);
        kind[i] = id;
        look[i] = lookOf(o.sprite);
        continue;
      }
      const offset = `${o.o},${o.x & 15},${o.y & 15}`;
      let type = thingAt.get(offset);
      if (type === undefined) {                                  // things.js lacks this offset: take another of the same object
        missingThings.add(offset);
        type = things.find(t => t.object === o.o)?.id;
        if (type === undefined) throw Error('no thing ' + o.o);
      }
      list.push(type, c, r, o.extra);
    }
    list.push(0, 0, 0, 0);

    const cell = o => ({ col: o.x >> 4, row: o.y >> 4 });
    return {
      cols: COLS, rows: ROWS, kind, look, things: Uint8Array.from(list),
      start: { ...cell(entrance), room: [startX, startY] }, end: { ...cell(exit), room: [endX, endY] },
      path: [0, 1, 2, 3].map(y => path.map(col => col[y])),      // path[row][column] of the 4x4 rooms
      flags: { dark, snakePit, shop: shop ? shops[0] : null, idol: !!idol, altar: game.altar, damsel: exists('oDamsel'),
        giantSpider, lockedChest, key },
      state: G,
      // For the page and the statistics, not for the NES:
      rolls: rolls.count, idleRolls: rolls.idle, tiles, objects, outside, hidden, missingLooks: [...missingLooks], missingThings: [...missingThings],
    };
  };
}

// generate(seed, level, state) with the files of this folder.
let standard = null;
function generate(seed, level, state, full) {
  if (!standard) {
    const path = require('path'), root = path.join(__dirname, '..');
    const looks = JSON.parse(require('fs').readFileSync(path.join(root, 'build/art/mines/looks.json')));
    standard = createGenerator(loadData(path.join(root, 'build/orig'), looks));
  }
  return standard(seed, level, state, full);
}
module.exports = { generate, createGenerator, loadData, Rolls, SHOPS, PATROL };

if (typeof process !== 'undefined' && require.main === module) {
  const [seed = 1, level = 1] = process.argv.slice(2).map(Number), g = generate(seed >>> 0, level);
  const { kinds } = require('../compiler/kinds');
  const sign = { empty: ' ', brick: '#', border: '%', block: 'B', pushBlock: 'P', ladder: 'H', ladderTop: 'T', spikes: '^', entrance: 'E', exit: 'X', web: 'w', arrowLeft: '<', arrowRight: '>' };
  for (let r = 0; r < g.rows; r++) console.log([...g.kind.subarray(r * g.cols, (r + 1) * g.cols)].map(k => sign[kinds[k].name] ?? '$').join(''));
  console.log(g.path.map(r => r.join(' ')).join('\n'), g.flags, g.things.length / 4 - 1, 'things', g.rolls, 'rolls', g.idleRolls, 'idle');
}
