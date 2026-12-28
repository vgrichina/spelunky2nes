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
  $('menu').addEventListener('focusin', releaseTouch);

  for (const change of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(change, releaseTouch);

  // The rest of the page. For fingers, Reset and the TV filter lie apart, below the controls. Sideways all tools are in a sheet
  // that one plate opens: beside the picture there is no room for them, and on it they are in the way
  const stage = $('stage'), sheet = $('menu'), plate = $('menu-open');
  const coarse = matchMedia('(pointer: coarse)'), sideways = matchMedia('(pointer: coarse) and (orientation: landscape)');
  function place() {
    const filterTool = $('filter').parentNode;
    if (sideways.matches) $('menu-tools').append($('levels'), $('record'), $('full'), filterTool, $('reset'));
    else {
      closeSheet(false);
      $('dock').prepend($('levels'), $('record'), $('reset'), $('full'), filterTool);
      if (coarse.matches) $('tools').append($('reset'), filterTool);
    }
    look();
    fit();
  }

  function openSheet() {
    if (sheetOpen || panel.open || recording.previewOpen) return;
    clearMenuInput(); releaseTouch();
    note();
    sheetOpen = true;
    sheet.showModal();
    sheet.scrollTop = 0;
    plate.setAttribute('aria-expanded', 'true');
    ($('record').dataset.state === 'recording' ? $('record') : $('levels').hidden ? $('menu-close') : $('levels')).focus();
  }
  function closeSheet(focusGame = true) {
    if (!sheetOpen) return;
    sheet.close();
    sheetOpen = false;
    plate.setAttribute('aria-expanded', 'false');
    clearMenuInput();
    if (focusGame) canvas.focus({ preventScroll: true });
  }
  plate.onclick = openSheet;
  $('menu-close').onclick = () => closeSheet();
  sheet.oncancel = e => { e.preventDefault(); closeSheet(); };
  sheet.addEventListener('click', e => {         // before the tool's own handler: the recorder refuses while a menu is open
    if (e.target === sheet || e.target.closest('#levels, #record, #full, #reset')) closeSheet();
  }, true);
  function lamp() {                              // the plate shows what the recorder does
    const on = $('record').dataset.state === 'recording';
    $('menu-rec').hidden = !on;
    $('menu-time').textContent = $('record-time').textContent;
    const name = on ? 'Menu, recording' : 'Menu';
    if (plate.getAttribute('aria-label') !== name) plate.setAttribute('aria-label', name);
  }
  new MutationObserver(lamp).observe($('record'), { attributes: true, attributeFilter: ['data-state'], childList: true, subtree: true });

  // ---- Sideways in a browser that cannot give an element the full screen (an iPhone). Safari takes its bars away when the page is
  // scrolled by a finger, and only then. So the first row of the stage is made much higher than the screen and the game sticks in it:
  // a swipe scrolls the page, the game stays where it is. With the bars gone, touches scroll no more.
  const alone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;   // from the Home Screen: no bars
  const SLACK = 12;                              // px: the bars count as gone when the height is this close to the largest
  let gliding = false, clear = false, reading = false, dismissed = false, held = 0, runway = 0, rest = 0;
  function look() {
    const now = sideways.matches && (alone || $('full').hidden) && !document.fullscreenElement && !document.webkitFullscreenElement;
    if (now !== gliding) {
      gliding = now; reading = dismissed = clear = false;
      stage.classList.toggle('glide', now);
      if (!now) for (const name of ['--tall', '--runway']) stage.style.removeProperty(name);
      scrollTo(0, 0);
    }
    if (gliding) {
      const view = window.visualViewport, seen = Math.round((view ? view.height * view.scale : innerHeight) * 100) / 100;
      const large = $('large').getBoundingClientRect().height;
      runway = alone ? 0 : Math.round(large * 3);
      stage.style.setProperty('--tall', seen + 'px'); stage.style.setProperty('--runway', runway + 'px');
      clear = alone || large - seen < SLACK;
      if (clear) dismissed = false;
    }
    const locked = gliding && clear && !reading;
    stage.classList.toggle('clear', gliding && clear);
    stage.classList.toggle('locked', locked);
    stage.classList.toggle('reading', gliding && reading);
    $('hint').hidden = !gliding || clear || reading || dismissed;
    document[locked ? 'addEventListener' : 'removeEventListener']('touchmove', block, { passive: false });
    if (sheetOpen) note();
  }
  function block(e) {
    for (let n = e.target; n && n !== stage && n !== document.body; n = n.parentElement)   // a dialog's own list may scroll
      if (n.localName === 'video' || n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return;
    if (e.cancelable) e.preventDefault();
  }
  function settle() {                            // the scrolling has ended and no finger is down
    if (!gliding || held) return;
    look();
    if (reading) { if (scrollY <= runway) { reading = false; look(); } }
    else if (clear) { if (scrollY > runway) scrollTo(0, runway / 2); }
    else if (scrollY > runway + 1) { reading = true; look(); }   // bars that never leave: the page simply goes on
    else if (scrollY > runway / 2) scrollTo(0, 0);               // room for the next swipe
  }
  const soon = () => { clearTimeout(rest); rest = setTimeout(settle, 500); };
  addEventListener('scroll', () => {
    if (!gliding) return;
    if (clear && !reading && !held && scrollY > runway) scrollTo(0, runway / 2);   // a long swipe's momentum
    soon();
  }, { passive: true });
  for (const type of ['touchstart', 'touchend', 'touchcancel']) document.addEventListener(type, e => {
    held = e.touches.length;
    if (!held && gliding) soon();
  }, { passive: true, capture: true });
  const again = () => { look(); fit(); if (gliding) soon(); };
  addEventListener('resize', again);
  window.visualViewport?.addEventListener('resize', again);
  // Safari may tell the new size late after a rotation or a change of tabs
  const later = () => { again(); for (const ms of [300, 900]) setTimeout(again, ms); };
  for (const type of ['orientationchange', 'pageshow']) addEventListener(type, later);
  document.addEventListener('visibilitychange', () => { held = 0; if (!document.hidden) later(); });
  for (const change of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(change, look);
  $('hint-close').onclick = () => { dismissed = true; look(); };
  // The rest of the page, by the sheet or by moving the focus there; and the way back
  function toPage() { if (gliding && !reading) { reading = true; look(); } }
  $('about').onclick = () => {
    closeSheet();
    toPage();
    scrollTo(0, scrollY + $('links').getBoundingClientRect().top);
    $('github').focus({ preventScroll: true });
  };
  document.addEventListener('focusin', e => { if (e.target.closest?.('#links, .name, #keys, #more, #notice')) toPage(); });
  $('back').onclick = () => { reading = false; scrollTo(0, 0); look(); canvas.focus({ preventScroll: true }); };
  // Two fingers on the game are two buttons, not a zoom (Safari's own event; the others follow touch-action)
  document.addEventListener('gesturestart', e => { if (e.target.closest?.('#room, #pad, #dock')) e.preventDefault(); });
  function note() {
    // Only Safari on iPhones and iPads has navigator.standalone; an iPad has the full-screen button instead
    const iphone = gliding && !alone && 'standalone' in navigator;
    $('menu-note').hidden = !iphone;
    $('menu-note').textContent = (clear ? 'Full screen is on. A tap at the top edge brings the browser’s bars back.' : 'Full screen: close this menu, then swipe up on the game.') +
      ' To have it always: Share, then Add to Home Screen.';
  }

  if (coarse.matches) place();
  coarse.addEventListener?.('change', place);
  sideways.addEventListener?.('change', place);
  $('keys').open = !matchMedia('(pointer: coarse)').matches;
  $('remix').hidden = !/(^|\.)berrry\.app$/.test(location.hostname);
  for (const id of ['github', 'remix', 'download']) {   // the sheet has its own copies, in a new tab: the game goes on here
    const link = $(id).cloneNode(true);
    link.id = 'menu-' + id; link.target = '_blank'; link.rel = 'noopener';
    link.onclick = $(id).onclick;
    $('about').before(link);
  }
  const help = $('rom-help').cloneNode(true);
  help.removeAttribute('id'); help.querySelector('a').target = '_blank';
  $('menu-links').append(help);
}
