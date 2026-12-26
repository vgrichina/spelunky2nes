'use strict';
// Reference generator: the original's scrInitLevel and all it calls, line by line. This file has the
// mines, levels 1-4, and what all areas share; gen-jungle.js has the rest of levels 5-8, gen-ice.js of 9-12, gen-temple.js of 13-15, gen-olmec.js has 16.
// "GML 123" means line 123 of the script or event named above the code.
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
const { KIND, kindLiquid } = require('../compiler/kinds');
const { THING, things } = require('../compiler/things');

// The other areas. Read only when asked for: a page with the mines alone goes without them.
const jungle = () => require('./gen-jungle'), ice = () => require('./gen-ice'), temple = () => require('./gen-temple'), olmec = () => require('./gen-olmec');
const AREAS = [null, { name: 'jungle', code: jungle, self: 'oLush', sprite: 'sLush', extras: [232, 'bgExtrasLush'] },
  { name: 'ice', code: ice, self: 'oDark', sprite: 'sDark', extras: [234, 'bgExtrasIce'] },
  { name: 'temple', code: temple, self: 'oTemple', sprite: 'sTemple', extras: [236, 'bgExtrasTemple'], wall: 'bgTemple' },
  { name: 'olmec', code: olmec, self: 'oTemple', sprite: 'sTemple', extras: null, wall: 'bgTemple' }];
const areaOf = level => level === 16 ? 4 : level - 1 >> 2;     // 0 mines, 1 jungle, 2 ice, 3 temple, 4 Olmec

const COLS = 42, W = COLS * 16;                // every room is 672 wide
const MINE_ROWS = 34, LAKE_ROWS = 42, ICE_ROWS = 38, OLMEC_ROWS = 55;   // rLevel is 544 high, rLevel3 672, rLevel2 608, rOlmec 880
const GW = COLS + 1;                           // the border loop also fills column 42, outside the room
const SHOPS = ['none', 'General', 'Bomb', 'Weapon', 'Rare', 'Clothing', 'Craps', 'Kissing'];
const PATROL = 8;                              // extra of a shopkeeper who guards the exit
const ANKH = 9;                                // extra of the one who sells the Ankh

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
  const { extractTables, areaTables } = require('../compiler/gml-tables');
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
  const a = areaTables(path.join(orig, 'scripts')), areas = {};
  const branches = { ...jungle().branches, ...ice().branches, ...temple().branches, ...olmec().branches };
  for (const [name, table] of Object.entries(a.rooms)) {
    if (!branches[name]) continue;                                          // an area whose generator is still to come
    const area = areas[name] = { rooms: {}, patches: {} };
    for (const [key, branch] of Object.entries(branches[name])) {
      const set = area.rooms[key] = [];
      for (const r of table.rooms) if (r.branch === branch) (set[r.case ?? 0] ??= []).push(r.value);
      if (!set.length) throw Error(`no templates for ${name} ${key}`);
    }
    for (const p of table.patches) (area.patches[p.marker] ??= [])[p.case] = p.value;
  }
  return { rooms, patches, probs, objects, sprites, looks, areas, odds: a.odds, marketChance: a.marketChance, goldChance: a.goldChance, market: a.market,
    olmecRoom: JSON.parse(fs.readFileSync(path.join(orig, 'index.json'))).rooms.find(r => r.name === 'rOlmec').inst.map(i => i.slice(0, 3)).filter(i => !/^o(Game|Level|FinalBoss|Player1)$/.test(i[2])) };
}
// The looks of an area, as long as the art has no table of its own: numbers in the order of the names.
function plainLooks(orig, { LOOK_PICTURES, LOOK_SPRITES }) {
  const { backgrounds } = JSON.parse(require('fs').readFileSync(require('path').join(orig, 'index.json')));
  const looks = {};
  let n = 0;
  for (const name of LOOK_PICTURES) {
    const { w, h } = backgrounds.find(b => b.name === name);
    for (let v = 0; v < h >> 4; v++) for (let u = 0; u < w >> 4; u++) looks[`${name}_${u}_${v}`] = ++n;
  }
  for (const name of LOOK_SPRITES) looks[name] = ++n;
  if (n > 255) throw Error(`${n} looks`);
  return looks;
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
const SOLID_KIND = { oBrick: 'brick', oBlock: 'block', oPushBlock: 'pushBlock',
  oArrowTrapLeft: 'arrowLeft', oArrowTrapLeftLit: 'arrowLeft', oArrowTrapRight: 'arrowRight',
  oArrowTrapRightLit: 'arrowRight', oAltarLeft: 'altarLeft', oAltarRight: 'altarRight',
  oSacAltarLeft: 'sacAltarLeft', oSacAltarRight: 'sacAltarRight', oSolid: 'shopSolid',
  oBrickSmooth: 'shopSmooth', oSign: 'sign', oTree: 'tree', oGrave: 'grave', oTrapBlock: 'trapBlock',
  oSpearTrapBottom: 'spearBottom', oSpearTrapTop: 'spearTop', oSpearTrapLit: 'spearTop',
  oIce: 'ice', oThinIce: 'thinIce', oDarkFall: 'darkFall', oAlienShip: 'brick', oMoai: 'border', oMoai2: 'border', oMoai3: 'border',
  oCeilingTrap: 'ceilingTrap', oDoor: 'stoneDoor', oSmashTrap: 'smashTrap', oSmashTrapLit: 'smashTrap', oLavaSolid: 'solidLava' };
const CELL_KIND = { oLadderOrange: 'ladder', oLadderTop: 'ladderTop', oSpikes: 'spikes',
  oEntrance: 'entrance', oExit: 'exit', oWeb: 'web', oVine: 'vine', oLeaves: 'leaves', oTreeBranch: 'treeBranch', oWaterSwim: 'water',
  oIceBottom: 'iceBottom', oSpringTrap: 'springTrap', oBarrierEmitter: 'barrierEmitter', oBarrier: 'barrier',
  oLava: 'lava', oGoldDoor: 'goldDoor' };
const SPRITE_KIND = { sWaterTop: 'waterTop', sLavaTop: 'lavaTop', sLeavesRight: 'leavesRight', sLeavesDeadR: 'leavesRight' };
// If one cell holds several of them, the first in this list is kept.
const CELL_ORDER = ['oEntrance', 'oExit', 'oLadderTop', 'oLadderOrange', 'oVine', 'oSpikes', 'oWeb', 'oLeaves', 'oTreeBranch', 'oWaterSwim', 'oLava', 'oGoldDoor', 'oSpringTrap', 'oBarrierEmitter', 'oBarrier', 'oIceBottom'];
// The middle of the moai, 3 cells high, has thin ice and an exit behind it.
const MOAI = ['moaiInside', 'moaiIce', 'moaiExit'];
const WALLS = new Set(['oBrick', 'oLush', 'oTemple', 'oDark']);
const HIDDEN_CELL = things.find(t => t.name === 'hiddenCell').id;
const thingAt = new Map(things.filter(t => t.object).map(t => [`${t.object},${t.dx},${t.made}`, t.id]));

function createGenerator(data) {
  const classes = {};                          // object -> what it is a child of, itself included
  for (const o in data.objects) {
    const set = classes[o] = new Set();
    for (let p = o; data.objects[p]; p = data.objects[p][1]) set.add(p);
  }

  return function generate(seed, level, stateIn = {}, full = false) {
    if (!(level >= 1 && level <= 16)) throw Error('no level ' + level);
    const area = areaOf(level), A = AREAS[area];
    const rolls = new Rolls(seed, level, full);
    const rand = (a, b, used) => rolls.rand(a, b, used);
    const G = { madeUdjatEye: false, hadDarkLevel: false, noDarkLevel: false, madeBlackMarket: false,
      murderer: false, thiefLevel: 0, isDamsel: false, isTunnelMan: false,
      ...area ? { madeMarketEntrance: false, genBlackMarket: false } : {}, ...area > 1 ? { madeMoai: false } : {}, ...area > 2 ? { cityOfGold: false } : {}, ...stateIn };
    const game = { damsel: false, idol: false, altar: false, shops: new Set() };   // oGame, new in every level
    const all = [], counts = {}, tiles = [], shops = [];
    // oTransition 391-396: whether a level has a lake is rolled before its room is made. In this port it
    // is the level's first roll.
    const lake = area === 1 && !G.genBlackMarket && rand(1, data.probs.probLake) === 1;
    const NO_FLOOR = area === 2 || area === 4;                   // its border is left, right and above only
    const ROWS = area === 4 ? OLMEC_ROWS : area === 2 ? ICE_ROWS : lake ? LAKE_ROWS : MINE_ROWS, H = ROWS * 16, BOTTOM = area === 2 ? 528 : H - 16;
    const DEEP = area === 2 ? 41 * 16 : H;                       // the ice has a row of blocks far below its room
    const SKY = 2;                                               // rows above the room: graves can stand on its upper edge
    const solidGrid = Array.from({ length: GW * (SKY + (DEEP >> 4)) }, () => []);
    const cells = new Map();                                     // cell -> instances touching it that are not solid
    let entrance = null, exit = null;
    const exits = [], idols = [];

    const exists = o => (counts[o] ?? 0) > 0;
    const eachCell = (b, f) => {
      for (let cy = b[1] >> 4; cy <= b[3] >> 4; cy++) for (let cx = b[0] >> 4; cx <= b[2] >> 4; cx++) f(cy * 64 + cx);
    };
    const index = obj => eachCell(obj.box, i => {                // the lists stay in the order of creation
      const list = cells.get(i);
      if (!list) cells.set(i, [obj]);
      else if (!list.includes(obj)) {
        let k = list.length;
        while (k && list[k - 1].n > obj.n) k--;
        list.splice(k, 0, obj);
      }
    });
    const boxOf = (sprite, x, y) => { const m = data.sprites[sprite] ?? [0, 0, 0, 0]; return [x + m[0], y + m[1], x + m[2], y + m[3]]; };
    function pose(obj, sprite) {                                 // sprite_index = ..., and with it the mask
      if (!data.sprites[sprite]) throw Error('no sprite ' + sprite);
      obj.sprite = sprite;
      obj.box = boxOf(sprite, obj.x, obj.y);
      if (!obj.solid) index(obj);
      return obj;
    }
    function create(x, y, o, quiet) {                            // quiet: without its create event
      const head = data.objects[o];
      if (!head) throw Error('no object ' + o);
      const is = classes[o];
      const obj = { n: all.length, o, x, y, is, sprite: head[0], depth: head[2], dead: false, extra: 0,
        box: boxOf(head[0], x, y), solid: is.has('oSolid') };
      all.push(obj);
      counts[o] = (counts[o] ?? 0) + 1;
      if (obj.solid) {
        const i = ((y >> 4) + SKY) * GW + (x >> 4);
        if (!area && solidGrid[i].some(b => !b.dead && !b.leaving)) throw Error(`two solids at ${x},${y}`);
        solidGrid[i].push(obj);
        for (let v = y + 16; v <= obj.box[3]; v += 16) solidGrid[((v >> 4) + SKY) * GW + (x >> 4)].push(obj);   // the moai
      } else index(obj);
      if (!quiet) created[o]?.(obj);
      return obj;
    }
    function destroy(obj) {
      if (area) { (destroyed[obj.o] ?? (obj.solid ? destroyed.clean : null))?.(obj); obj.dead = true; counts[obj.o]--; return; }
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
      oEntrance(e) { entrance ??= e; }, oExit(e) { exit = e; exits.push(e); }, oXMarket(e) { exits.push(e); },
      oGoldIdol(i) { idols.push(i); }, oCrystalSkull(i) { idols.push(i); },
    };
    let destroyed = {};

    // collision_point(x, y, c, 0, 0): boxes only, the asking instance included.
    const solid = (x, y) => {
      if (!(x >= 0 && y >= -16 * SKY && x < GW * 16 && y < DEEP)) return null;
      const list = solidGrid[((y >> 4) + SKY) * GW + (x >> 4)];
      for (let i = 0; i < list.length; i++) if (!list[i].dead && x >= list[i].box[0]) return list[i];   // the oldest; a stone door begins 1 to the right
      return null;
    };
    const hitSolid = (x1, y1, x2, y2) => {                       // collision_rectangle with oSolid
      for (let r = y1 >> 4; r <= y2 >> 4; r++) for (let c = x1 >> 4; c <= x2 >> 4; c++) {
        if (solidGrid[(r + SKY) * GW + c]?.some(b => !b.dead && x1 <= b.box[2] && b.box[0] <= x2 && y1 <= b.box[3] && b.box[1] <= y2)) return true;
      }
      return false;
    };
    const solidOf = (x, y, o) => x >= 0 && y >= -16 * SKY && x < GW * 16 && y < DEEP &&
      solidGrid[((y >> 4) + SKY) * GW + (x >> 4)].find(b => !b.dead && b.o === o) || null;
    const at = (x, y, c) => {
      const list = cells.get((y >> 4) * 64 + (x >> 4));
      if (list) for (const o of list) {
        if (!o.dead && o.is.has(c) && x >= o.box[0] && x <= o.box[2] && y >= o.box[1] && y <= o.box[3]) return o;
      }
      return null;
    };
    // collision_rectangle and instance_place: the oldest instance of c that touches the box
    const hit = (x1, y1, x2, y2, c) => {
      let first = null;
      eachCell([x1, y1, x2, y2], i => {
        for (const o of cells.get(i) ?? []) {
          if (!o.dead && o.is.has(c) && x1 <= o.box[2] && o.box[0] <= x2 && y1 <= o.box[3] && o.box[1] <= y2 && (!first || o.n < first.n)) first = o;
        }
      });
      return first;
    };
    const solidIn = (x1, x2, y) => { for (let x = x1 & ~15; x <= x2; x += 16) if (solid(x, y)) return true; return false; };
    const distance = (a, b) => {                                 // distance_to_object, see G4 and G6
      if (!b || b.dead) return 1e6;
      const p = a.box, q = b.box;
      return Math.hypot(Math.max(0, q[0] - p[2], p[0] - q[2]), Math.max(0, q[1] - p[3], p[1] - q[3]));
    };
    const near = (a, list, d) => list.some(b => distance(a, b) < d);
    const tile = (bg, sx, sy, w, h, x, y, depth) => tiles.push({ bg, sx, sy, w, h, x, y, depth });

    // The roll of one line of the GML, see areaTables. `vars` gives its variables, `i` which roll of the line.
    const odds = name => {
      const lines = data.odds[name];
      const call = (line, vars, i = 0) => {
        const [a, b, op, value] = lines[line][i], v = x => {
          if (typeof x === 'number') return x;
          const got = vars?.[x];
          if (got === undefined) throw Error(`${name}:${line}: ${x}?`);
          return got;
        };
        return [rand(v(a), v(b)), op, op && v(value)];
      };
      return {
        roll: (...a) => call(...a)[0],
        won(...a) {
          const [n, op, m] = call(...a);
          switch (op) { case '==': return n === m; case '<=': return n <= m; case '<': return n < m; case '>': return n > m; }
          throw Error(`${name}:${a[0]}: not a test`);
        },
      };
    };

    // Shared by the other areas. The create event of a wall that may hold gold or a gem (oLush, oTemple, oDark):
    const gemWall = (name, sprite, first, line = 7) => b => {
      const { x, y } = b, O = odds(name), n = O.roll(line);
      if (n < 20) pose(b, sprite + 'Gold');
      else if (n < 30) pose(b, sprite + 'GoldBig');
      else if (x > 1 && x < W - 16 && y > 1 && y < H - 16) {
        if (O.won(first)) create(x + 8, y + 8, 'oSapphireBig');
        else if (O.won(first + 1)) create(x + 8, y + 8, 'oEmeraldBig');
        else if (O.won(first + 2)) create(x + 8, y + 8, 'oRubyBig');
        else if (O.won(first + 3)) undergroundItem(x + 8, y + 8);
      }
    };
    // Patches in the template of a room; choose(marker) makes the roll. They may cover cells that are still to be looked at.
    function fillPatches(str, patches, choose) {
      for (let i = 0; i < 80; i++) {
        const list = patches[str[i]], w = str[i] === 'F' ? 3 : str[i] === 'r' ? 4 : 5;
        if (!list) continue;
        const patch = list[choose(str[i])];
        for (let row = 0; w * row < patch.length; row++) {       // string_delete, then string_insert
          const j = i + 10 * row;
          str = str.slice(0, j) + str.slice(j + w);
          str = str.slice(0, j) + patch.slice(w * row, w * row + w) + str.slice(j);
        }
      }
      return str;
    }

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
    if (level <= 1 || level === 5 || level === 9 || level === 13) G.hadDarkLevel = false;                     // GML 35-41
    const path = Array.from({ length: 4 }, () => [0, 0, 0, 0, 0]);   // path[x][y]
    const start = [0, 0], end = [0, 0];
    const flags = { dark: false, snakePit: false, ...area ? { lake, cemetery: false, blackMarket: false, marketEntrance: false } : {},
      ...area === 2 ? { moai: false, alienCraft: false, yetiLair: false } : {},
      ...area === 3 ? { sacrificePit: false, goldDoor: false, cityOfGold: G.cityOfGold } : {} };
    const SELF = area ? A.self : 'oBrick';
    const special = area ? A.code().create({ data, G, game, rand, odds, create, destroy, pose, solid, solidOf, at, hit, tile, path, start, end, flags,
      entrance: () => entrance, inShop, roomX, roomY, all, W, H, shops, SHOPS, ANKH, treasureGen, undergroundItem, highEndItem, shopItem, wanted, gemWall, fillPatches, distance, exits, exists, hitSolid, tiles, created }) : null;
    if (special) { Object.assign(created, special.created); destroyed = special.destroyed; }
    special?.before?.();                                         // what stands in the room file
    for (let i = 0; i <= 42; i++) for (let j = 0; j <= (area === 2 ? 38 : area === 4 ? 54 : BOTTOM >> 4); j++) {   // GML 85-157
      if (i === 0 || i === 41 || j === 0 || j === BOTTOM >> 4 && !NO_FLOOR) {
        const b = create(i * 16, j * 16, SELF);
        if (!G.cityOfGold) b.sprite = area ? A.sprite : 'sBrick';
        b.invincible = true;
      }
    }
    if (area === 2) for (let i = 0; i <= 42; i++) create(i * 16, 640, SELF);   // GML 159-166

    // ============================================================ scrLevelGen
    start[0] = rand(0, 3);
    let snakePit = false, shop = false;
    if (area === 1 && !G.madeBlackMarket && G.genBlackMarket) {  // GML 47-69: a fixed path, and one roll that is not used
      rand(0, 3);
      flags.blackMarket = G.madeBlackMarket = true;
      start[0] = 0; end[0] = end[1] = 3;
      data.market.forEach((column, x) => column.forEach((p, y) => { path[x][y] = p; }));
    } else {
      let x = start[0], y = 0, prevX = x, prevY = 0;
      path[x][y] = 1;
      let n = rand(0, 3);
      if (rand(1, data.probs.probSacPit, area === 3) === 1 && area === 3) {   // GML 71-88: the sacrifice pit
        while (n === x) n = rand(0, 3);
        path[n].splice(0, 4, 7, 8, 8, 9);
        flags.sacrificePit = game.idol = game.damsel = true;
      }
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
          else { end[0] = x; end[1] = y - 1; }
        }
        if (!d) path[x][y] = 1;
        prevX = x; prevY = y;
      }
      if (G.cityOfGold) path[rand(0, 3)][2] = 6;                 // GML 136: Lady Xoc
      // Snake pit, GML 158-204
      if (!area) pit: for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) {
        const p = path[i], free = p[j] === 0 && p[j + 1] === 0 && p[j + 2] === 0;
        if (rand(1, data.probs.probSnakePit, free) === 1 && free) {
          p[j] = 7; p[j + 1] = 8;
          if (j === 0 && p[3] === 0) { p[2] = 8; p[3] = 9; } else p[j + 2] = 9;
          snakePit = flags.snakePit = true;
          break pit;
        }
      }
      if (area === 2) special.levelGen(level);                   // GML 212-237: moai, alien ship, yeti lair
      else { rand(1, data.probs.probAlien, false); rand(1, data.probs.probYetiLair, false); }
      if (lake) {                                                // GML 194-210
        for (let i = 0; i < 4; i++) { path[i][3] = 8; path[i][4] = 7; }
        let n = rand(0, 3);
        while (n === end[0]) n = rand(0, 3);
        path[n][4] = 9;
      }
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
    // scrInitLevel 148, jungle only
    if (rand(1, data.probs.probCemetary, area === 1) === 1 && area === 1) flags.cemetery = true;

    // ============================================================ scrRoomGen, once per oRoom
    if (special?.roomsGen) special.roomsGen();
    else for (let ry = 0; ry < (lake ? 5 : 4); ry++) for (let rx = 0; rx < 4; rx++) (special?.roomGen ?? roomGen)(rx, ry);

    function wanted(x, y) {
      if (G.murderer || G.thiefLevel > 0) tile('bgWanted', G.isDamsel ? 32 : G.isTunnelMan ? 64 : 0, 0, 32, 32, x, y, 9004);
    }

    function roomGen(rx, ry) {
      const p = path[rx][ry], above = ry ? path[rx][ry - 1] : -1;
      const isStart = rx === start[0] && ry === start[1];
      let shopType = 'General', set, n;
      if (isStart) { set = 'start'; n = p === 2 ? rand(5, 8) : rand(1, 4); }
      else if (rx === end[0] && ry === end[1]) { set = 'end'; n = above === 2 ? rand(2, 4) : rand(3, 6); }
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
          case 'W': wanted(x, y); break;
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
    const mayDark = !G.hadDarkLevel && !G.noDarkLevel && level !== 1 && area !== 2 && area !== 4;
    let dark = rand(1, data.probs.probDarkLevel, mayDark) === 1 && mayDark;
    if (dark) G.hadDarkLevel = true;
    if (flags.blackMarket) dark = false;
    flags.dark = dark;
    let genUdjatEye = false;
    if (!G.madeUdjatEye) {
      if (rand(1, 3, level === 2) === 1 && level === 2) genUdjatEye = true;
      else if (rand(1, 2, level === 3) === 1 && level === 3) genUdjatEye = true;
      else if (level === 4) genUdjatEye = true;
    }
    let genMarketEntrance = false;                               // 186-192: jungle only
    if (!area) { rand(1, 3, false); rand(1, 2, false); }
    else if (!G.madeMarketEntrance) {
      const I = odds('scrInitLevel');
      genMarketEntrance = level === 5 ? I.won(189) : level === 6 ? I.won(190) : level === 7;
    }

    // ============================================================ scrEntityGen
    let lockedChest = false, key = false, lockedChestChance = 8, giantSpider = false;
    const genGiantSpider = !area && rand(1, 6) === 1;
    special?.entityGen?.(dark, genMarketEntrance, level);
    if (area === 1) flags.marketEntrance = exits.length > 1;
    if (!area) for (const s of all.slice()) if (s.solid) {                  // with oSolid; none is made or lost in here
      const { x, y } = s;
      if (inShop(x, y) || y <= 16) continue;
      if (!s.is.has('oSacAltarLeft')) treasureGen(s);            // type != "Altar": the idol's altar has type "None"
      if (roomX(x) === start[0] && roomY(y - 16) === start[1]) continue;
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
    function treasureGen(s, moreBones = 0) {
      const { x, y } = s;
      if (distance(s, entrance) < 32 || near(s, exits, 32) || near(s, idols, 64)) return;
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
        if (area !== 2 && rand(1, 5) === 1) create(x, y - 16, 'oWeb');         // 5: see G5
        else if (genUdjatEye && !lockedChest) {
          if (rand(1, lockedChestChance) === 1) { create(x + 8, y - 8, 'oLockedChest'); lockedChest = true; }
          else lockedChestChance--;
        }
        else if (rand(1, 10) === 1) create(x + 8, y - 8, 'oCrate');
        else if (rand(1, 15) === 1) create(x + 8, y - 8, 'oChest');
        else if (rand(1, 8, !game.damsel) === 1 && !game.damsel && !(area && at(x + 8, y - 8, 'oWater'))) { create(x + 8, y - 8, 'oDamsel'); game.damsel = true; }
        else if (rand(1, 40 - 2 * level) <= 1 + moreBones) bones();
        else if (rand(1, 3) === 1) create(x + 8, y - 4, 'oGoldBar');
        else if (rand(1, 6) === 1) create(x + 8, y - 8, 'oGoldBars');
        else if (rand(1, 6) === 1) create(x + 8, y - 4, 'oEmeraldBig');
        else if (rand(1, 8) === 1) create(x + 8, y - 4, 'oSapphireBig');
        else if (rand(1, 10) === 1) create(x + 8, y - 4, 'oRubyBig');
      } else if (free && left && right) {                        // tunnel, GML 92-116
        if (area !== 2 && rand(1, 10) === 1) create(x, y - 16, 'oWeb');        // 10: see G5
        else if (rand(1, 4) === 1) create(x + 8, y - 4, 'oGoldBar');
        else if (rand(1, 8) === 1) create(x + 8, y - 8, 'oGoldBars');
        else if (rand(1, 80 - level) <= 1 + moreBones) bones();
        else if (rand(1, 8) === 1) create(x + 8, y - 4, 'oEmeraldBig');
        else if (rand(1, 9) === 1) create(x + 8, y - 4, 'oSapphireBig');
        else if (rand(1, 10) === 1) create(x + 8, y - 4, 'oRubyBig');
      } else if (clear) {                                        // normal, GML 117-133: treasure above is allowed
        if (rand(1, 40) === 1) create(x + 8, y - 4, 'oGoldBar');
        else if (rand(1, 50) === 1) create(x + 8, y - 8, 'oGoldBars');
        else if (rand(1, 140 - 2 * level) <= 1 + moreBones) bones();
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

    if (area < 3) for (const b of all.slice()) if (b.o === 'oBlock' && !b.dead) { // with oBlock: arrow traps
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

    // ============================================================ scrSetupWalls
    special?.setupWalls(BOTTOM);
    const brick = (x, y) => solid(x, y)?.o === 'oBrick';
    for (const b of all) if (b.o === 'oBrick') {
      const { x, y } = b;
      const up = y === 0 || brick(x, y - 16), down = y >= 528 || brick(x, y + 16);
      if (!up) {
        b.sprite = down ? 'sCaveUp' : 'sCaveUp2';                // gold in the brick is gone, as in the original
        tile('bgCaveTop', rand(1, 3) < 3 ? 0 : 16, 0, 16, 16, x, y - 16, 3);
      } else if (!down) b.sprite = 'sBrickDown';
    }
    if (area < 3) for (const b of all.slice()) if (b.o === 'oBlock' && !b.dead) {
      const down = brick(b.x, b.y + 16);
      if (rand(1, 4, down) === 1 && down) { b.leaving = true; create(b.x, b.y, 'oPushBlock'); destroy(b); }
    }

    // ============================================================ scrInitLevel 250-303
    for (let i = 0; i < 20; i++) {
      let own = false;
      if (A?.extras) own = odds('scrInitLevel').won(A.extras[0]);
      else { rand(1, 3, false); rand(1, 3, false); rand(1, 3, false); }   // the other areas' tests
      const f = 32 * rand(0, 1), x = 16 * rand(1, 42);
      tile(own ? A.extras[1] : 'bgExtras', f, 0, 32, 32, x, 16 * rand(1, 33), 10002);
    }
    if (exit && (G.murderer || G.thiefLevel > 0)) create(exit.x, exit.y, 'oShopkeeper').extra = PATROL;
    for (const t of all) if (!t.dead && t.is.has('oTreasure') && solid(t.x, t.y)?.invincible) destroy(t);
    special?.waterTops?.();

    // ============================================================ into the bytes of CONTRACTS.md
    const kind = new Uint8Array(COLS * ROWS), look = new Uint8Array(COLS * ROWS);
    const missingLooks = new Set();                              // the art has no look of this name yet
    const lookOf = name => data.looks[name] ?? (missingLooks.add(name), data.looks.sBlock ?? 0);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) look[r * COLS + c] = lookOf(A?.wall ? `${A.wall}_${c & 1}_${r & 1}` : `bgCave_${c & 3}_${r & 3}`);
    for (const t of tiles.slice().sort((a, b) => b.depth - a.depth)) {   // the nearest wins
      for (let v = 0; v < t.h; v += 16) for (let u = 0; u < t.w; u += 16) {
        const c = t.x + u >> 4, r = t.y + v >> 4;
        const name = `${t.bg}_${t.sx + u >> 4}_${t.sy + v >> 4}`, id = data.looks[name];
        if (id === undefined) missingLooks.add(name);            // the wall behind stays as it is
        else if (c < COLS && r < ROWS) look[r * COLS + c] = id;
      }
    }
    const at2 = new Map(), wet = new Set();                      // cell -> what is drawn there; cells with water
    const list = [], outside = [], hidden = [], missingThings = new Set(), objects = all.filter(o => !o.dead);
    const buriedSlots = [];
    function addThing(type, col, row, extra, buried = false) {
      if (area === 4) {
        // Retain the actors and room prizes ahead of buried loot without changing survivor order.
        if (list.length === 86 * 4) {
          if (buried || !buriedSlots.length) return;
          list.splice(buriedSlots.pop(), 4);
        }
        if (buried) buriedSlots.push(list.length);
      }
      list.push(type, col, row, extra);
    }
    const kindOf = o => {
      if (o.kind) return o.kind;
      if (o.invincible && o.o === 'oBlock') return 'border';   // under the gold door
      if (WALLS.has(o.o)) return o.invincible ? 'border' : o.shopWall ? 'shopBrick' : 'brick';
      if (o.o === 'oBlock' && o.shopWall) return 'shopBlock';
      return SOLID_KIND[o.o];
    };
    if (area) for (const o of objects) if (o.is.has('oWater')) wet.add((o.y >> 4) * COLS + (o.x >> 4));
    // What shares a cell with something else goes into the list: things.js, hiddenCell. Not in the mines, and not
    // what the kind says already: the moai's inside, cells with water behind.
    const tucked = [], tuck = (i, o, name) => { if (area && at2.get(i).o !== 'oMoaiInside' && o.o !== 'oMoaiInside') tucked.push([i, KIND[name]]); };
    const VOID = area === 2 ? ['sBlackFadeUp', 'sBlack'] : [];   // the last rows of the ice's room, behind all else
    VOID.forEach((name, v) => {
      if (data.looks[name] === undefined) missingLooks.add(name);
      look.fill(data.looks[name] ?? data.looks.blank ?? 0, (ROWS - VOID.length + v) * COLS, (ROWS - VOID.length + v + 1) * COLS);
    });
    for (const o of objects) {
      const c = o.x >> 4, r = o.y >> 4, i = r * COLS + c;
      if (c >= COLS || c < 0 || r < 0 || r >= ROWS) { outside.push(o.o); continue; }
      const name = o.solid ? kindOf(o) : o.kind ?? SPRITE_KIND[o.sprite] ?? CELL_KIND[o.o];
      const high = area > 1 && /^o(Moai|Moai3|MoaiInside|Barrier|Door)$/.test(o.o) ? (o.box[3] - o.y >> 4) + 1 : 0;
      if (high) {                                                // several cells one below the other
        for (let v = 0; v < high; v++) {
          const j = i + v * COLS;
          if (o.o === 'oBarrier' ? kind[j] : at2.has(j)) { hidden.push(`${o.o} and ${at2.get(j).o}`); if (o.o === 'oBarrier') { tuck(j, o, 'barrier'); continue; } }
          at2.set(j, o);
          kind[j] = KIND[o.o === 'oMoaiInside' ? MOAI[v] : o.o === 'oBarrier' ? 'barrier' : o.o === 'oDoor' ? v ? 'stoneDoorLow' : 'stoneDoor' : 'border'];
          look[j] = lookOf(`${o.sprite}_0_${v}`);
        }
        continue;
      }
      if (o.o === 'oTempleFake') { look[i] = lookOf(o.sprite); continue; }   // in front of the stone door
      if (name) {
        const id = KIND[name];
        if (id === undefined) throw Error('no kind ' + name);
        if (kind[i]) {
          const rank = q => q.solid ? -1 : CELL_ORDER.indexOf(q.o), old = at2.get(i);
          hidden.push(rank(old) <= rank(o) ? `${o.o} under ${old.o}` : `${old.o} under ${o.o}`);
          // Two solids: only a tree in a block (J2). The nearer one is seen.
          if (area && old.solid && o.solid ? old.depth <= o.depth : rank(old) <= rank(o)) { tuck(i, o, name); continue; }
          tuck(i, old, Object.keys(KIND)[kind[i]]);
        }
        at2.set(i, o);
        kind[i] = id;
        look[i] = lookOf(o.look ?? o.sprite);
        if (name !== 'smashTrap') continue;                      // at rest a cell, but the list has its direction
      }
      const offset = `${o.o},${o.x & 15},${o.y & 15}`;
      let type = thingAt.get(offset);
      if (type === undefined) {                                  // things.js lacks this offset: take another of the same object
        missingThings.add(offset);
        type = things.find(t => t.object === o.o)?.id;
        if (type === undefined) throw Error('no thing ' + o.o);
      }
      addThing(type, c, r, o.extra, o.olmecBuried);
      if (area === 2 && o.o === 'oFrozenCaveman' && kind[i] === KIND.ice && data.looks.sFrozenIce !== undefined) look[i] = data.looks.sFrozenIce;
    }
    for (const i of wet) {
      const o = at2.get(i), name = Object.keys(KIND)[kind[i]];
      // A web in water is gone after the first step (oWeb, event 4_304).
      if (o.o === 'oWeb') { const { sprite } = at(o.x, o.y + 8, 'oWater'); kind[i] = KIND[SPRITE_KIND[sprite] ?? 'water']; look[i] = lookOf(sprite); }
      else if (KIND[name + 'Wet'] !== undefined) kind[i] = KIND[name + 'Wet'];
      else if (!o.is.has('oWater')) hidden.push(`water lost under ${name}`);
    }
    for (const [i, k] of tucked) if (k !== kind[i] && !(kindLiquid[k] && kindLiquid[kind[i]])) addThing(HIDDEN_CELL, i % COLS, i / COLS | 0, k);
    list.push(0, 0, 0, 0);

    const cell = o => ({ col: o.x >> 4, row: o.y >> 4 });
    return {
      cols: COLS, rows: ROWS, kind, look, things: Uint8Array.from(list),
      start: { ...cell(entrance), room: start }, end: { ...cell(exit ?? all.find(o => o.kind === 'lastDoor')), room: end },
      path: (lake ? [0, 1, 2, 3, 4] : [0, 1, 2, 3]).map(y => path.map(col => col[y])),      // path[row][column] of the 4x4 rooms
      flags: { ...flags, shop: shop ? shops[0] ?? null : null, idol: idols.length > 0, altar: game.altar, damsel: exists('oDamsel'),
        giantSpider, lockedChest, key },
      state: G,
      // For the page and the statistics, not for the NES:
      rolls: rolls.count, idleRolls: rolls.idle, tiles, objects, outside, hidden, missingLooks: [...missingLooks], missingThings: [...missingThings],
    };
  };
}

// The art's looks of an area if it has made them, else plainLooks.
function areaLooks(root, area, names) {
  const fs = require('fs'), path = require('path'), file = path.join(root, `build/art/${area}/looks.json`);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : plainLooks(path.join(root, 'build/orig'), names);
}
// generate(seed, level, state) with the files of this folder.
let standard = null;
function generate(seed, level, state, full) {
  if (!standard) {
    const path = require('path'), root = path.join(__dirname, '..');
    const looks = JSON.parse(require('fs').readFileSync(path.join(root, 'build/art/mines/looks.json')));
    const orig = path.join(root, 'build/orig'), mines = loadData(orig, looks);
    standard = AREAS.map(a => createGenerator(a ? { ...mines, looks: areaLooks(root, a.name, a.code()) } : mines));
  }
  return (standard[areaOf(level)] ?? standard[0])(seed, level, state, full);
}
module.exports = { generate, createGenerator, loadData, plainLooks, areaLooks, AREAS, areaOf, Rolls, SHOPS, PATROL, ANKH };

if (typeof process !== 'undefined' && require.main === module) {
  const [seed = 1, level = 1] = process.argv.slice(2).map(Number), g = generate(seed >>> 0, level);
  const { kinds } = require('../compiler/kinds');
  const sign = { empty: ' ', brick: '#', border: '%', block: 'B', pushBlock: 'P', ladder: 'H', ladderTop: 'T', spikes: '^', entrance: 'E', exit: 'X', web: 'w', arrowLeft: '<', arrowRight: '>' };
  for (let r = 0; r < g.rows; r++) console.log([...g.kind.subarray(r * g.cols, (r + 1) * g.cols)].map(k => sign[kinds[k].name] ?? '$').join(''));
  console.log(g.path.map(r => r.join(' ')).join('\n'), g.flags, g.things.length / 4 - 1, 'things', g.rolls, 'rolls', g.idleRolls, 'idle');
}
