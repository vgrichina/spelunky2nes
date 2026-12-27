'use strict';
const { createWorld, PAD } = require('./world');
const { ground } = require('./hero');
const { practiceMap } = require('../compiler/tutorial');

function createPractice(looks) {
  const map = practiceMap(looks), world = createWorld(1, 1, { map, progress: map.supplies });
  let event = null;
  function step(pad) {
    if (event) return event;
    world.step(pad);
    const h = world.hero;
    if (h.dead) event = 'title';
    else if (world.exited) event = 'mines';
    else if (pad & PAD.UP && ground(h) && !h.stunned && !h.whipping &&
      (h.x >> 4) === map.back.col && (h.y >> 4) === map.back.row) event = 'title';
    return event;
  }
  function lesson() {
    const x = world.hero.x >> 4, y = world.hero.y >> 4;
    return map.prompts.find(({ box: [left, top, right, bottom] }) =>
      x >= left && x < right && y >= top && y < bottom);
  }
  return { world, step, lesson };
}

module.exports = { createPractice };
