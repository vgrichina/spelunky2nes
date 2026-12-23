'use strict';
const assert = require('node:assert/strict');

// The fixture requests durations through the public SHAKE word. Model the
// independent cosmetic RNG, ring geometry and commit publication on the host.
function shakeProbe(sym, { get, word, set }, enabled) {
  let count, seed, phase, delta, published, drawn, ready, expectedCamera;
  let steps = 0, requests = 0, idle = 0, up = 0, down = 0, clipped = 0, fineMask = 0, min = 0, max = 0;
  let extended=0, retained=0;
  let top = 0, bottom = 0;
  function reset() {
    count = phase = delta = published = drawn = 0;
    seed = 0xa7;
    ready = false;
    expectedCamera = undefined;
  }
  reset();
  function nextCamera(axis) {
    const old = word('CAM'+axis), max = word('MAX'+axis), goal = Math.max(0, Math.min(max, word('TARGET'+axis) << 16 >> 16));
    return old + Math.max(-get('CAMSTEP'), Math.min(get('CAMSTEP'), goal - old));
  }
  function checkState() {
    assert.equal(get('SHAKE_COUNT'), count, 'shake countdown');
    assert.equal(get('SHAKE_RANDOM'), seed, 'independent shake RNG');
    assert.equal(get('SHAKE_PHASE'), phase, 'shake alternation');
    assert.equal(get('SHAKE_DELTA'), delta & 255, 'bounded shake displacement');
  }
  function exec(pc) {
    if (pc === sym.SETUP) reset();
    if (pc === sym.TEST_SHAKE_REQUEST) {
      assert.equal(word('TEST_SHAKE_ORDERS_RESULT'),0x0a0a,'5 then 10 and 10 then 5 both keep 10');
      assert.equal(word('TEST_SHAKE_DIRECT_RESULT'),3,'direct assignment shortens shake');
      expectedCamera = [nextCamera('X'), nextCamera('Y')];
      if (enabled) {
        const i = steps % 40;
        const request = i === 0 ? 32 : i === 11 ? 5 : i === 12 ? 20 : i === 15 ? 18 : undefined;
        if (request !== undefined) {
          set('TEST_SHAKE', request + 1);
          if(request>count)extended++;else retained++;
          count = Math.max(count,request);
          requests++;
        }
      }
    }
    if (pc === sym.SHAKE_TICK) {
      if (expectedCamera) assert.deepEqual([word('CAMX'),word('CAMY')], expectedCamera, 'shake preserves camera motion');
      expectedCamera = undefined;
      assert.equal(get('SHAKE_COUNT'), count, 'request accepted before step');
      steps++;
      const camera = word('CAMY'), fine = camera % 8, bottomRoom = word('MAXY') - camera;
      if (count) {
        count--;
        seed = (seed >>> 1) ^ ((seed & 1) ? 0xb8 : 0);
        phase ^= 1;
        const amount = (seed & 7) + 1;
        const limit = phase ? Math.min(8, bottomRoom, (get('ATOMIC') ? 27 : 30)*8 - 207 - fine) : Math.min(8, fine);
        delta = Math.min(amount, limit) * (phase ? 1 : -1) || 0;
        clipped += Number(amount > limit);
        fineMask |= 1 << fine;
        if (phase && !bottomRoom) bottom++;
        if (!phase && !camera) top++;
      } else {
        delta = 0;
        idle++;
      }
      min = Math.min(min, delta); max = Math.max(max, delta);
      up += Number(delta < 0); down += Number(delta > 0);
    }
    if (pc === sym.SCROLL_REGS) {
      checkState();
      const row=word('CAMY')>>3;
      assert.equal(get('CTILE'),word('CAMX')>>3,'shake leaves the column ring unchanged');
      assert.equal(get('RTILE'),row,'shake leaves the row ring unchanged');
      assert.equal(get('R30'),row%30,'shake leaves the physical row unchanged');
    }
    if (pc === sym.PUT_DIRTY && !(get('READY') & 0x40)) {
      published = delta;
      ready = true;
    }
    if (ready && pc === sym.IRQ && get('IRQPHASE') === 0) {
      drawn = published;
      const y = (word('DISPY') + drawn) % 240;
      assert.equal(get('IRQY'), y, 'published vertical scroll');
      assert.equal(get('IRQHI'), ((y & 7) << 4) | (y >> 6), 'published coarse/fine high');
      assert.equal(get('IRQLO'), ((y >> 3 & 7) << 5) | (word('DISPX') >> 3 & 31), 'published coarse low');
    }
  }
  return {
    watch: ['SETUP','TEST_SHAKE_REQUEST','SHAKE_TICK','SCROLL_REGS','PUT_DIRTY','IRQ'].map(name => sym[name]),
    exec,
    pending: () => delta,
    drawn: () => drawn,
    summary() {
      if (enabled) assert(requests && extended && retained && idle && up && down && clipped, 'shake coverage');
      return { steps, requests, extended, retained, idle, up, down, clipped, fineMask, min, max, top, bottom };
    }
  };
}
module.exports = { shakeProbe };
