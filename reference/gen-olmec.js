'use strict';
// Olmec's room, level 16, 42x55 cells: what gen.js needs besides its own parts.
// Ported line by line from scrRoomGen5 and the room file rOlmec. The walls' looks are those of gen-temple.js.
//
// From Spelunky, Copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. This is a modified version:
// unofficial, free, not for sale. Terms: COPYING.txt.
//
// No odds are typed in, see gen-temple.js. The floor, the lava, Olmec and his friends stand in the room file.
//
// QUIRKS OF THE ORIGINAL that are kept:
//  O1 Two of eight cases of the only patch, "6", do not exist: nothing hangs there (108-118).
//  O2 A path and a shop are planned as in every level, but no room asks for them.
//  O3 The blocks of this room are not clean when a push block takes their place: they roll for rubble.
//  O4 The room's own walls have their gold and gems from their create event. It runs before the level is made,
//     in the order of the room file (oGame, which makes the level, is behind the floor, Olmec and the lava).
//     That the instances behind oGame are there already is sure: half of the rooms' markers are among them.
const branches = { olmec: { air: 'if (y < 480)', ground: 'else' } };
const LOOK_PICTURES = ['bgTemple', 'bgExtras', 'bgCaveTop4'];
const LOOK_SPRITES = `sTemple sTempleDown sTempleGold sTempleGoldBig sTempleUp sTempleUp2 sTempleUp3 sTempleUp4 sTempleUp5
  sTempleUp6 sTempleUp7 sTempleUp8 sBlock sEntrance sExit sLava sLavaTop`.split(/\s+/);

function olmec(g) {
  const { rand, odds, create, solid } = g, temple = require('./gen-temple').create(g), room = g.data.olmecRoom;
  const created = {
    ...temple.created,
    oTemple(o) {
      const first = g.all.length;
      temple.created.oTemple(o);
      for (let i = first; i < g.all.length; i++) g.all[i].olmecBuried = true;
    },
    oOlmec(o) { o.extra = odds('oOlmec').roll(18); },
  };
  const destroyed = { ...temple.destroyed, oBlock() { for (let i = 0; i < 12; i++) rand(0, 8); } };   // O3

  function before() {                                            // O4
    const made = room.filter(([, , o]) => o !== 'oRoom').map(([x, y, o]) => create(x, y, o, true));
    for (const b of made) {
      g.created[b.o]?.(b);
      if (b.o === 'oLavaSolid' || b.o === 'oOlmec') b.invincible = true;
    }
    made.filter(o => o.o === 'oEntrance')[1].kind = 'lastDoor';
  }
  function roomsGen() { for (const [x, y, o] of room) if (o === 'oRoom') roomGen(x, y); }
  function roomGen(rx, ry) {
    const { rooms, patches } = g.data.areas.olmec, R = odds('scrRoomGen5');
    const choice = ry < 480 ? rooms.air[R.roll(51)] : rooms.ground[R.roll(63)];
    const str = g.fillPatches(choice[0], { 6: Array.from({ length: 9 }, (_, i) => patches[6][i] ?? '0'.repeat(15)) }, () => R.roll(108));   // O1
    for (let j = 0; j < 8; j++) for (let i = 0; i < 10; i++) {
      const t = str[i + j * 10], x = rx + i * 16, y = ry + j * 16;
      switch (t) {
        case '0': break;
        case '1': if (!solid(x, y)) create(x, y, R.won(142) ? 'oBlock' : 'oTemple'); break;
        case '2': if (R.won(148) && !solid(x, y)) create(x, y, R.won(150) ? 'oBlock' : 'oTemple'); break;
        case 'T':
          if (R.won(179)) create(x + 8, y + 8, 'oChest');
          else if (R.won(180)) create(x + 8, y + 8, 'oGoldBars');
          else if (R.won(181)) create(x + 8, y + 12, 'oEmeraldBig');
          else if (R.won(182)) create(x + 8, y + 12, 'oSapphireBig');
          else if (R.won(183)) create(x + 8, y + 12, 'oRubyBig');
          else if (R.won(184)) create(x + 8, y + 8, 'oCrate');
          else create(x, y, R.won(185) ? 'oBlock' : 'oTemple');
          break;
        default: throw Error(`no rule for "${t}" in olmec`);
      }
    }
  }
  return { created, destroyed, before, roomsGen, setupWalls: temple.setupWalls, waterTops: temple.waterTops };
}
module.exports = { create: olmec, branches, LOOK_PICTURES, LOOK_SPRITES };
