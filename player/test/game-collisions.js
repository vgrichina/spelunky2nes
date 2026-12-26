#!/usr/bin/env node
'use strict';
// node player/test/game-collisions.js
// A falling shopkeeper overlaps a snake outside the loaded part of the mine.
const assert = require('node:assert/strict');
const { createWorld } = require('../../reference/world');

function bodyHits(loaded) {
  const cols = 42, rows = 34;
  const map = {
    cols, rows, start: { col: 14, row: 23 },
    kind: new Uint8Array(cols * rows), look: new Uint8Array(cols * rows),
    things: Uint8Array.of(0),
  };
  const world = createWorld(3, 473685215, { map });
  const keeper = world.spawn('shopkeeper', 284, 474, {
    status: 98, hp: -68, deadBody: true, hasGun: false, vx: -448, vy: 2048,
  });
  const snake = world.spawn('snake', 288, 496, { source: 50 });
  if (process.env.FAULT !== 'body') world.missed = target => target === snake && !loaded;
  world.step();
  assert.equal(keeper.y, 482);
  assert.equal(keeper.vy, 2048);
  assert.equal(snake.active, false, 'the snake is outside the active creature window');
  assert.equal(keeper.vx, loaded ? -134 : -448, 'airborne shopkeeper horizontal speed');
  assert.equal(snake.dead, loaded, 'a sleeping snake can be hit only if already loaded');
}

bodyHits(false);
bodyHits(true);
console.log('PASS airborne shopkeeper with a loaded and an unlisted snake');
