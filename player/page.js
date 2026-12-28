// The page around nes.js: picture, keys, gamepad, sound, time.
'use strict';
const $ = id => document.getElementById(id);
const canvas = $('screen'), context = canvas.getContext('2d', { alpha: false });
const image = context.createImageData(256, 240), pixels = new Uint32Array(image.data.buffer);
const COLOURS = createNes.PALETTE.map(c => 0xFF000000 | c >> 16 | c & 0xFF00 | (c & 0xFF) << 16);   // canvas wants red first
const FRAME = 1000 / 60.0988;                    // an NES frame in ms
const TITLE = document.title;
let nes = null, rom = null, waitingForNotice = false;
const levelsMenu = $('levels'), panel = $('level-panel');
const places = new Map((ROM.places ?? []).map(place => [place.id, place]));
let levelStart = null, lastChoice = null;
let sheetOpen = false;                           // the tools' sheet on phones held sideways (touch.js): it stops the game as the level menu does

// ---- its battery: the scores and tunnels (forth/forth/save.fth) stay in the browser, for each ROM its own. Without a store, or without
// room in it, everything goes on as with an empty battery
const RECORDS = [0x3F00, 0x3F99];                // both copies, in bank 1 of the PRG-RAM
let slot = null, kept = '', seen = '';
const battery = () => String.fromCharCode(...nes.prgRam.subarray(...RECORDS));
function validSave(copy, at) {
  if (copy.charCodeAt(at) !== 0xa5 || copy.charCodeAt(at + 1) !== 2) return false;
  let crc = 0xffff;
  for (let i = at + 1; i <= at + 22; i++) {
    crc ^= copy.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) crc = (crc & 0x8000 ? crc << 1 ^ 0x1021 : crc << 1) & 0xffff;
  }
  return crc === (copy.charCodeAt(at + 23) | copy.charCodeAt(at + 24) << 8);
}
function insert(data, records) {
  if (data !== rom?.data) {
    slot = null;
    if (data[6] & 2) {
      let h = 0x811C9DC5; for (const b of data) h = Math.imul(h ^ b, 0x01000193) >>> 0;
      slot = 'battery ' + h.toString(16);
    }
  }
  if (!slot) return;
  try {
    const existing = records ?? localStorage.getItem(slot);
    let old = records ?? atob(existing || '');
    if (existing === null && data === bundled && ROM.batteryFrom && ROM.batteryFrom !== slot) {
      const stored = localStorage.getItem(ROM.batteryFrom);
      const previous = atob(stored || '');
      if (previous.length === RECORDS[1] - RECORDS[0] && (validSave(previous, 0) || validSave(previous, 0x80))) {
        old = previous;
        try { localStorage.setItem(slot, stored); } catch (e) {}
      }
    }
    if (old.length === RECORDS[1] - RECORDS[0]) for (let i = 0; i < old.length; i++) nes.prgRam[RECORDS[0] + i] = old.charCodeAt(i);
  } catch (e) {}
  kept = seen = battery();
}
function keep() {                                // each time a picture is shown: what has changed and then stays is kept
  if (!slot || levelStart || rom.levels && nes.prgRam[rom.levels.request] === rom.levels.practice) return;
  const now = battery();
  if (now !== kept && now === seen) { kept = now; try { localStorage.setItem(slot, btoa(now)); } catch (e) {} }
  seen = now;
}

// ---- the cartridge
function start(name, data, levels, records) {
  $('warn').textContent = '';
  try {
    nes = createNes(data, { rate: audio ? audio.sampleRate : 48000, warn(text) { console.warn(text); $('warn').textContent = text; } });
    insert(data, records);
    rom = { name, data, levels };
    waitingForNotice = !!levels;
    if (waitingForNotice) {
      pixels.fill(0xff000000);
      context.putImageData(image, 0, 0);
    }
    levelStart = lastChoice = null;
    closeMenu(false);
    levelsMenu.hidden = !levels;
    $('level-specials').hidden = $('level-replay').hidden = !levels?.tutorial;
    updateChoice();
    document.title = data === bundled ? TITLE : name.replace(/(-release)?\.nes$/, '') + ' (NES)';
    say(document.hidden ? 'Paused' : '');
  } catch (e) { $('warn').textContent = name + ': ' + e.message; }
}
const say = text => { $('word').textContent = text; };
$('reset').onclick = () => { if (rom) start(rom.name, rom.data, rom.levels); };
$('file').onchange = async e => {
  const f = e.target.files[0];
  if (f) {
    const data = new Uint8Array(await f.arrayBuffer());
    const same = ROM.levels && data.length === bundled.length && data.every((byte, i) => byte === bundled[i]);
    start(f.name, data, same ? ROM.levels : null);
  }
  e.target.value = ''; e.target.blur();
};
function choiceButton() {
  if (!lastChoice) return null;
  const selector = lastChoice.id ? '[data-place="' + lastChoice.id + '"]' : '[data-level="' + lastChoice.level + '"]';
  return panel.querySelector(selector);
}
function updateChoice() {
  panel.querySelector('[aria-current]')?.removeAttribute('aria-current');
  choiceButton()?.setAttribute('aria-current', 'true');
  $('level-current').textContent = lastChoice?.name ?? 'Choose a level to enable replay.';
  $('level-same').disabled = !lastChoice;
  $('level-random').disabled = !lastChoice || !!lastChoice.tutorial;
}
function clearMenuInput() {
  clearKeys();
  nes.pad = 0;
  head = filled = owed = 0;
  playing = false;
}
// ---- cheats: what he has at the start of a level that is chosen in the menu. cheats.js has the list
const cheats = new Set();
const cheatsOf = kind => [...cheats].filter(id => id.startsWith(kind + ':')).map(id => Number(id.slice(kind.length + 1)));
function showCheats(on) {
  $('cheats').hidden = !on;
  $('level-choices').hidden = on;
  $('cheats-open').setAttribute('aria-expanded', String(on));
  for (const button of panel.querySelectorAll('[data-cheat]')) button.setAttribute('aria-pressed', String(cheats.has(button.dataset.cheat)));
  $('cheats-open').textContent = on ? 'Levels' : cheats.size ? `Cheats (${cheats.size})` : 'Cheats';
  $('cheats-clear').disabled = !cheats.size;
}
function toggleCheat(id) {
  if (cheats.delete(id)) return;
  const kind = id.split(':')[0];
  if (kind !== 'gear') for (const n of cheatsOf(kind)) cheats.delete(`${kind}:${n}`);   // one amount, one thing in his hands
  if (id === 'gear:3') cheats.delete('gear:4');      // the cape and the jetpack are both on his back
  if (id === 'gear:4') cheats.delete('gear:3');
  cheats.add(id);
}
function applyCheats(at) {
  const gear = cheatsOf('gear').reduce((all, bit) => all | 1 << bit, 0), [hold] = cheatsOf('hold');
  for (const kind of ['life', 'bombs', 'ropes']) for (const n of cheatsOf(kind)) nes.prgRam[at[kind]] = n;
  if (gear) { nes.prgRam[at.gearLow] = gear & 255; nes.prgRam[at.gearHigh] = gear >> 8; }
  if (hold) { nes.prgRam[at.hold] = hold; nes.prgRam[at.arrows] = 99; }
}
function openMenu() {
  if (!rom?.levels || panel.open) return;
  clearMenuInput();
  showCheats(false);
  panel.showModal();
  levelsMenu.setAttribute('aria-expanded', 'true');
  (choiceButton() ?? panel.querySelector('[data-level]')).focus();
}
function closeMenu(focusGame = true) {
  if (!panel.open) return;
  panel.close();
  levelsMenu.setAttribute('aria-expanded', 'false');
  clearMenuInput();
  if (focusGame) canvas.focus();
}
const randomWord = () => crypto.getRandomValues(new Uint32Array(1))[0];
function startChoice(choice, retry = '') {
  if (!rom?.levels || !choice || choice.id && !rom.levels.tutorial) return;
  const previous = retry && lastChoice;
  let level = choice.level, seed = 0;
  if (retry === 'same') {
    ({ level, seed } = previous);
  } else if (choice.caves) {
    const caves = previous ? choice.caves.filter(([l, s]) => l !== previous.level || s !== previous.seed) : choice.caves;
    [level, seed] = caves[randomWord() % caves.length];
  } else if (!choice.tutorial) {
    seed = randomWord();
    if (previous && seed === previous.seed) seed = (seed + 1) >>> 0;
  }
  const hero = previous ? previous.hero : (levelStart?.hero ?? nes.prgRam[rom.levels.hero]);
  // The notice in the new cartridge instance opens the request mailbox.
  start(rom.name, rom.data, rom.levels, slot ? kept : undefined);
  lastChoice = levelStart = { ...choice, level, seed, hero: hero <= 2 ? hero : 0 };
  updateChoice();
  clearMenuInput();
  canvas.focus();
  sound();
}
levelsMenu.onclick = openMenu;
$('level-close').onclick = () => closeMenu();
$('cheats-open').onclick = () => showCheats($('cheats').hidden);
$('cheats-clear').onclick = () => { cheats.clear(); showCheats(true); $('cheats-open').focus(); };
$('level-same').onclick = () => startChoice(lastChoice, 'same');
$('level-random').onclick = () => { if (lastChoice && !lastChoice.tutorial) startChoice(lastChoice, 'random'); };
panel.oncancel = e => { e.preventDefault(); closeMenu(); };
panel.onclick = e => {
  if (e.target === panel) { closeMenu(); return; }
  const cheat = e.target.closest('[data-cheat]');
  if (cheat) { toggleCheat(cheat.dataset.cheat); showCheats(true); return; }
  const button = e.target.closest('[data-level], [data-place]');
  if (!button) return;
  const level = Number(button.dataset.level);
  if (Number.isInteger(level) && level >= 1 && level <= 16) startChoice({ level, name: 'Level ' + level });
  else startChoice(places.get(button.dataset.place));
};
function sendLevel() {
  const { request, ready, practice, wish, seed, state, tutorial } = rom.levels;
  if (nes.prgRam[request] === ready) {
    if (state !== undefined) nes.prgRam[state] = levelStart.state ?? 0;
    for (let i = 0; i < 4; i++) nes.prgRam[seed + i] = levelStart.seed >>> (8 * i);
    nes.prgRam[request] = (levelStart.tutorial ? tutorial : levelStart.level) | levelStart.hero << 5;
    nes.ram[wish] = 3;
  } else if (nes.prgRam[request] === practice) {
    // NEW-GAME has cleared his things, and the level is not made yet
    if (!levelStart.tutorial) applyCheats(rom.levels.cheats);
    levelStart = null;
  }
}

// ---- the controller. A key that went down and up between two frames counts for one frame
const A = 0x80, B = 0x40, SELECT = 0x20, START = 0x10, UP = 8, DOWN = 4, LEFT = 2, RIGHT = 1;
const KEYS = { KeyX: A, Space: A, KeyZ: B, ShiftLeft: B, Enter: START, ShiftRight: SELECT, Tab: SELECT, ArrowUp: UP, ArrowDown: DOWN, ArrowLeft: LEFT, ArrowRight: RIGHT };
const down = new Set();
let tapped = 0, touched = 0, lastX = 0, lastY = 0;   // touched: the buttons under fingers (touch.js)
function clearKeys() { down.clear(); tapped = touched = 0; }
const control = target => target?.closest?.('button, input, select, a, summary');
const MENU_ARROWS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
function moveMenuFocus(dx, dy) {
  const active = document.activeElement;
  const center = button => {
    const r = button.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  const [x, y] = center(active);
  let next, best = Infinity;
  for (const button of panel.querySelectorAll('button:not(:disabled)')) {
    if (button.closest('[hidden]')) continue;
    const [bx, by] = center(button);
    const forward = (bx - x) * dx + (by - y) * dy;
    const across = (bx - x) * dy - (by - y) * dx;
    const score = forward ** 2 + 4 * across ** 2;
    if (forward > 1 && score < best) { next = button; best = score; }
  }
  next?.focus();
}
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || recording.previewOpen) return;
  if (panel.open) {
    if (e.code === 'Escape') { e.preventDefault(); closeMenu(); }
    else if (MENU_ARROWS[e.code]) { e.preventDefault(); moveMenuFocus(...MENU_ARROWS[e.code]); }
    else if (e.code === 'Enter') { e.preventDefault(); if (!e.repeat) document.activeElement.click(); }
    return;
  }
  if (e.code === 'Escape' && !sheetOpen && !levelsMenu.hidden) {
    e.preventDefault();
    if (!e.repeat) openMenu();
    return;
  }
  if (sheetOpen || control(e.target)) return;
  if (e.code === 'KeyR' && recording.available) {
    e.preventDefault();
    if (!e.repeat) recording.toggle();
    return;
  }
  const k = KEYS[e.code];
  if (!k || e.code === 'Tab' && (e.shiftKey || document.activeElement !== canvas)) return;
  e.preventDefault();
  if (e.repeat) return;
  if (document.activeElement !== canvas) canvas.focus();
  sound();
  down.add(e.code); tapped |= k;
  if (k & 3) lastX = k; if (k & 12) lastY = k;
});
addEventListener('keyup', e => {
  if (down.delete(e.code)) e.preventDefault();
  if (e.key === 'Meta') clearKeys();             // macOS sends no keyup for keys let go while Cmd is down
});
addEventListener('blur', clearKeys);
addEventListener('focusin', e => { if (control(e.target)) clearKeys(); });
addEventListener('click', e => {
  if (!panel.open && !sheetOpen && !recording.previewOpen && e.target.closest('button, label') && document.activeElement !== canvas) document.activeElement?.blur();
});

function gamepad() {
  let bits = 0;
  for (const g of navigator.getGamepads ? navigator.getGamepads() : []) {
    if (!g || !g.connected) continue;
    const on = i => g.buttons[i] && g.buttons[i].pressed;
    if (on(0) || on(3)) bits |= A;               // the lower and the upper button; the left and the right one: B
    if (on(2) || on(1) || on(4) || on(6)) bits |= B;
    if (on(8)) bits |= SELECT; if (on(9)) bits |= START;
    if (on(12) || g.axes[1] < -0.5) bits |= UP; if (on(13) || g.axes[1] > 0.5) bits |= DOWN;
    if (on(14) || g.axes[0] < -0.5) bits |= LEFT; if (on(15) || g.axes[0] > 0.5) bits |= RIGHT;
  }
  return bits;
}
function buttons() {
  let bits = tapped | touched | gamepad();
  tapped = 0;
  for (const code of down) bits |= KEYS[code];
  if ((bits & 3) === 3) bits &= ~3 | lastX;      // a real controller cannot do both: the newer key counts
  if ((bits & 12) === 12) bits &= ~12 | lastY;
  return bits;
}

// ---- sound, from the first key on. The player fills a ring and the sound card empties it; the
// player makes a little more or less of it a second, up to 0.5 %, to keep the ring at the same level
let audio = null, node = null;
const ring = new Float32Array(16384);
let head = 0, filled = 0, playing = false;
const GOAL = 2600;                               // samples kept, 55 ms
function sound() {
  if (audio) return audio.state !== 'running' ? audio.resume().catch(() => {}) : undefined;
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;
  audio = new Context({ latencyHint: 'interactive' });
  node = audio.createScriptProcessor(1024, 0, 1);
  node.onaudioprocess = e => {
    const out = e.outputBuffer.getChannelData(0);
    if (!playing && filled >= GOAL) playing = true;
    for (let i = 0; i < out.length; i++) {
      if (!playing || !filled) { out[i] = 0; playing = false; continue; }
      out[i] = ring[head]; head = head + 1 & ring.length - 1; filled--;
    }
  };
  // The recording taps the processor before the speaker gain or tab mute.
  const speaker = audio.createGain();
  node.connect(speaker);
  speaker.connect(audio.destination);
  if (nes) nes.setRate(audio.sampleRate);
  return audio.resume().catch(() => {});
}
function hear() {
  const s = nes.sound();
  if (!audio || audio.state !== 'running') return;
  for (let i = 0; i < s.length && filled < ring.length; i++) ring[head + filled++ & ring.length - 1] = s[i] * 1.6;
  nes.speed(1 + Math.max(-1, Math.min(1, (GOAL - filled) / GOAL)) * 0.005);
}

// ---- time. The clock says how many frames are due, whatever the display's rate is
let before = 0, owed = 0, busy = 0, made = 0, shown = 0, since = 0, worst = 0, captureBusy = 0;
function tick(now) {
  requestAnimationFrame(tick);
  if (document.hidden || panel.open || sheetOpen || recording.previewOpen || !nes) { before = now; since = 0; return; }
  owed = Math.min(owed + now - before, 5 * FRAME); before = now;         // after a long stop: no hurry
  let any = false;
  while (owed > FRAME / 8) {                     // a display of 60 Hz gets one frame each time, not 0 and 2
    const t = performance.now();
    nes.pad = levelStart ? 0 : buttons();
    nes.frame();
    // The bundled notice first enables drawing during vblank. frame() has finished that picture.
    if (waitingForNotice && (nes.state.mask & 0x18)) waitingForNotice = false;
    if (levelStart) sendLevel();
    hear();
    const ms = performance.now() - t;
    busy += ms; worst = Math.max(worst, ms); made++; owed -= FRAME; any = true;
  }
  if (any) {
    keep();
    if (!waitingForNotice) {
      const s = nes.screen;
      for (let i = 0; i < s.length; i++) pixels[i] = COLOURS[s[i]];
      context.putImageData(image, 0, 0); shown++;
      captureBusy += recording.frame();
    }
  }
  if (!since) { since = now; made = shown = busy = worst = captureBusy = 0; }
  else if (now - since >= 1000) {
    const s = (now - since) / 1000;
    window.stats = { game: made / s, shown: shown / s, ms: busy / made, worst, captureMs: captureBusy / shown };
    $('stats').textContent = `${(made / s).toFixed(1)} frames a second, ${(shown / s).toFixed(1)} shown, ${(busy / made).toFixed(1)} ms each` + (audio ? '' : ', sound starts at the first key or touch');
    since = now; made = shown = busy = worst = captureBusy = 0;
  }
}
document.addEventListener('visibilitychange', () => {
  clearKeys();
  say(document.hidden ? 'Paused' : '');
  if (audio) { if (document.hidden) audio.suspend(); else audio.resume(); }
  head = filled = 0; playing = false; owed = 0;
});

// ---- size: whole display dots for each NES dot. Fingers get the lines 8 to 235 (the title's notice ends on 234), in the full width
// or height of the screen (page.css sizes the room), with the edges on whole display dots; the canvas keeps all 240 lines
const LINES = 228, CUT = 8;                      // upright they share the place of 224, 2 % flatter: the controls need the rest
const byFinger = () => !!window.matchMedia?.('(pointer: coarse)').matches;
function fit() {
  const room = $('room'), dpr = window.devicePixelRatio || 1, stage = $('stage'), tv = $('tv');
  if (byFinger()) {
    const box = room.getBoundingClientRect(), upright = window.matchMedia('(orientation: portrait)').matches;
    const snap = v => Math.round(v * dpr) / dpr;
    const shape = upright ? 8 / 7 : 256 / LINES, wide = Math.min(box.width, box.height * shape), full = wide > box.width - 1;
    const width = full ? box.width : snap(wide), height = full ? snap(wide / shape) : box.height, dot = height / LINES;
    tv.style.width = width + 'px'; tv.style.height = height + 'px';
    canvas.style.width = width + 'px'; canvas.style.height = 240 * dot + 'px'; canvas.style.marginTop = -CUT * dot + 'px';
    tv.style.setProperty('--dot', dot + 'px');
    // Upright: too little room under the picture for the tools too? They go below the controls. The stage is as high as the
    // screen with the browser's bars, so this holds while they come and go.
    const px = (node, name) => parseFloat(getComputedStyle(node)[name]) || 0;
    const high = document.fullscreenElement || document.webkitFullscreenElement ? stage.clientHeight : px(stage, 'minHeight');
    const free = high - px(stage, 'paddingTop') - height - px($('pad'), 'paddingBottom');
    stage.classList.toggle('short', upright && free < 268);
    const picture = tv.getBoundingClientRect();
    stage.classList.toggle('thin', !upright && picture.left - px($('dock'), 'paddingLeft') < 106);   // little room beside it: Select stays lower
    stage.classList.toggle('over', ['dpad', 'ab', 'select'].some(id => {
      const r = $(id).getBoundingClientRect();
      return r.left < picture.right - 1 && r.right > picture.left + 1 && r.top < picture.bottom - 1 && r.bottom > picture.top + 1;
    }));
    return;
  }
  tv.style.width = tv.style.height = canvas.style.marginTop = '';
  stage.classList.remove?.('short', 'thin', 'over');
  const k = Math.max(1, Math.floor(Math.min(room.clientWidth * dpr / 256, room.clientHeight * dpr / 240)));
  canvas.style.width = 256 * k / dpr + 'px'; canvas.style.height = 240 * k / dpr + 'px';
  tv.style.setProperty('--dot', k / dpr + 'px');
}
const sizes = new ResizeObserver(fit);
for (const id of ['room', 'pad', 'dock']) sizes.observe($(id));   // the two bars: a notch may change sides without a new size
addEventListener('resize', fit);
const FILTER = 'tv filter';
const filter = $('filter');
try { filter.checked = localStorage.getItem(FILTER) !== 'off'; } catch (e) { filter.checked = true; }
$('tv').classList.toggle('tv', filter.checked);
filter.onchange = () => {
  $('tv').classList.toggle('tv', filter.checked);
  try { localStorage.setItem(FILTER, filter.checked ? 'on' : 'off'); } catch (e) {}
};
$('full').onclick = () => {
  if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  else enlarge.call($('stage'));
};
const enlarge = $('stage').requestFullscreen || $('stage').webkitRequestFullscreen;
$('full').hidden = !enlarge || document.fullscreenEnabled === false;   // an iPhone has none
// It may also end by Escape or Android's back gesture
for (const change of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(change, () => {
  const big = !!(document.fullscreenElement || document.webkitFullscreenElement);
  $('full').textContent = big ? 'Exit full screen' : 'Full screen';
  clearKeys(); fit();
  if (!big && byFinger()) $('stage').scrollIntoView();
});

const recording = createPageRecorder({
  canvas, colours: COLOURS, screen: () => nes.screen, filtered: () => filter.checked,
  getAudio() { const ready = sound(); return { audio, output: node, ready }; },
  menuOpen: () => panel.open || sheetOpen || !nes, freeze: clearMenuInput,
});
const bundled = Uint8Array.from(atob(ROM.data), c => c.charCodeAt(0));
// The page's own ROM as a file, also while another one plays. The game goes on; in the sheet it waits until that is closed
$('download').onclick = () => {
  const link = document.createElement('a'), url = URL.createObjectURL(new Blob([bundled], { type: 'application/octet-stream' }));
  link.href = url;
  if ('download' in link) link.download = ROM.saveAs; else link.target = '_blank';   // without it the file must not replace the game
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);   // an iPhone asks first and reads the file after that
  if (!sheetOpen) canvas.focus({ preventScroll: true });
};
start(ROM.name, bundled, ROM.levels);
requestAnimationFrame(t => { before = t; tick(t); });
