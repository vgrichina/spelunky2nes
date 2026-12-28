// The controls for fingers. page.js reads `touched` for each frame; `tapped` keeps a touch shorter than a frame.
'use strict';
{
  const pad = $('pad'), dpad = $('dpad'), ab = $('ab');
  const ids = { a: A, b: B, select: SELECT, start: START, up: UP, down: DOWN, left: LEFT, right: RIGHT };
  const fingers = new Map();                     // pointer id: { zone, bits }
  const middle = node => {
    const r = node.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, half: r.width / 2 };
  };
  function read(zone, x, y) {
    if (zone === dpad) {
      const m = middle(dpad), dx = x - m.x, dy = y - m.y;
      if (Math.hypot(dx, dy) < m.half * .18) return 0;
      // 52 degrees for each of the four directions, 38 for each diagonal: a run does not slip into a climb
      const cut = Math.tan(26 * Math.PI / 180), ax = Math.abs(dx), ay = Math.abs(dy);
      return (ax > ay * cut ? dx < 0 ? LEFT : RIGHT : 0) | (ay > ax * cut ? dy < 0 ? UP : DOWN : 0);
    }
    if (zone === ab) {                           // the nearer button, or both from between them
      const distance = id => { const m = middle($(id)); return Math.hypot(x - m.x, (y - m.y) * .8) / m.half; };
      const a = distance('a'), b = distance('b');
      if (Math.min(a, b) > 3) return 0;
      return Math.abs(a - b) < .45 && a + b < 3.2 ? A | B : a < b ? A : B;
    }
    return ids[zone.id];
  }
  function update() {
    const before = touched;
    touched = 0;
    for (const finger of fingers.values()) touched |= finger.bits;
    const fresh = touched & ~before;
    tapped |= fresh;
    if (fresh & 3) lastX = fresh & 3; if (fresh & 12) lastY = fresh & 12;
    for (const id in ids) $(id).classList.toggle('on', !!(touched & ids[id]));
  }
  function releaseTouch() { fingers.clear(); update(); }

  for (const zone of [dpad, ab, $('select'), $('start')]) {
    zone.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      e.preventDefault();
      zone.setPointerCapture(e.pointerId);       // the finger may leave the zone and stays with it
      if (document.activeElement !== canvas) canvas.focus({ preventScroll: true });
      sound();
      fingers.set(e.pointerId, { zone, bits: read(zone, e.clientX, e.clientY) });
      update();
    });
    zone.addEventListener('pointermove', e => {
      const finger = fingers.get(e.pointerId);
      if (finger) { finger.bits = read(zone, e.clientX, e.clientY); update(); }
    });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(end, e => {
      if (fingers.delete(e.pointerId)) update();
      if (end === 'pointerup') sound();          // for a finger the browser allows sound only now
    });
    zone.addEventListener('touchstart', e => e.preventDefault(), { passive: false });   // no zoom, no magnifier
    zone.addEventListener('touchend', sound);
    zone.addEventListener('contextmenu', e => e.preventDefault());
  }
  // A screen reader's click has no pointer: press for a moment
  pad.addEventListener('click', e => {
    const bits = ids[e.target.closest('button')?.id];
    if (bits && e.detail === 0) {
      fingers.set('click', { bits }); update();
      setTimeout(() => { fingers.delete('click'); update(); }, 100);
    }
  });
  addEventListener('blur', releaseTouch);
  addEventListener('pagehide', releaseTouch);
  document.addEventListener('visibilitychange', releaseTouch);
  $('level-panel').addEventListener('focusin', releaseTouch);
  $('record-preview').addEventListener('focusin', releaseTouch);

  for (const change of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(change, releaseTouch);

  // The rest of the page. For fingers, Reset and the TV filter lie apart, below the controls
  const coarse = matchMedia('(pointer: coarse)');
  function place() {
    if (coarse.matches) $('tools').append($('reset'), $('filter').parentNode);
    else $('record').after($('reset'), $('full'), $('filter').parentNode);
    fit();
  }
  if (coarse.matches) place();
  coarse.addEventListener?.('change', place);
  $('keys').open = !matchMedia('(pointer: coarse)').matches;
  $('remix').hidden = !/(^|\.)berrry\.app$/.test(location.hostname);
}
