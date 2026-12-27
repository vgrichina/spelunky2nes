// The page around nes.js: picture, keys, gamepad, sound, time.
'use strict';
const $ = id => document.getElementById(id);
const canvas = $('screen'), context = canvas.getContext('2d', { alpha: false });
const image = context.createImageData(256, 240), pixels = new Uint32Array(image.data.buffer);
const COLOURS = createNes.PALETTE.map(c => 0xFF000000 | c >> 16 | c & 0xFF00 | (c & 0xFF) << 16);   // canvas wants red first
const FRAME = 1000 / 60.0988;                    // an NES frame in ms
let nes = null, rom = null;
const levelsMenu = $('levels');
let levelStart = null;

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
    levelStart = null;
    levelsMenu.hidden = !levels;
    document.title = name.replace(/(-release)?\.nes$/, '') + ' (NES)';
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
levelsMenu.onchange = () => {
  const level = Number(levelsMenu.value);
  levelsMenu.value = '';
  if (!rom?.levels || !Number.isInteger(level) || level < 1 || level > 16) return;
  const hero = levelStart?.hero ?? nes.prgRam[rom.levels.hero];
  const seed = crypto.getRandomValues(new Uint8Array(4));
  // Reboot the cartridge so a skip can leave any room or screen. The new ROM
  // instance loads the saved battery, then opens its mailbox at the notice.
  start(rom.name, rom.data, rom.levels, slot ? kept : undefined);
  levelStart = { level, hero: hero <= 2 ? hero : 0, seed };
  clearKeys();
  head = filled = 0; playing = false;
  canvas.focus();
  sound();
};
function sendLevel() {
  const { request, ready, practice, wish, seed } = rom.levels;
  if (nes.prgRam[request] === ready) {
    nes.prgRam.set(levelStart.seed, seed);
    nes.prgRam[request] = levelStart.level | levelStart.hero << 5;
    nes.ram[wish] = 3;
  } else if (nes.prgRam[request] === practice) {
    levelStart = null;
  }
}

// ---- the controller. A key that went down and up between two frames counts for one frame
const A = 0x80, B = 0x40, SELECT = 0x20, START = 0x10, UP = 8, DOWN = 4, LEFT = 2, RIGHT = 1;
const KEYS = { KeyX: A, Space: A, KeyZ: B, ShiftLeft: B, Enter: START, ShiftRight: SELECT, Tab: SELECT, ArrowUp: UP, ArrowDown: DOWN, ArrowLeft: LEFT, ArrowRight: RIGHT };
const down = new Set();
let tapped = 0, lastX = 0, lastY = 0;
function clearKeys() { down.clear(); tapped = 0; }
const control = target => target?.closest?.('button, input, select');
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || control(e.target)) return;
  if (e.code === 'Escape' && !levelsMenu.hidden) {
    e.preventDefault();
    levelsMenu.focus();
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
addEventListener('click', e => { if (e.target.closest('button, label')) document.activeElement.blur(); });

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
  let bits = tapped | gamepad();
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
  if (audio) { if (audio.state !== 'running') audio.resume(); return; }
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
  node.connect(audio.destination);
  audio.resume();
  if (nes) nes.setRate(audio.sampleRate);
}
function hear() {
  const s = nes.sound();
  if (!audio || audio.state !== 'running') return;
  for (let i = 0; i < s.length && filled < ring.length; i++) ring[head + filled++ & ring.length - 1] = s[i] * 1.6;
  nes.speed(1 + Math.max(-1, Math.min(1, (GOAL - filled) / GOAL)) * 0.005);
}

// ---- time. The clock says how many frames are due, whatever the display's rate is
let before = 0, owed = 0, busy = 0, made = 0, shown = 0, since = 0, worst = 0;
function tick(now) {
  requestAnimationFrame(tick);
  if (document.hidden || !nes) { before = now; since = 0; return; }
  owed = Math.min(owed + now - before, 5 * FRAME); before = now;         // after a long stop: no hurry
  let any = false;
  while (owed > FRAME / 8) {                     // a display of 60 Hz gets one frame each time, not 0 and 2
    const t = performance.now();
    nes.pad = levelStart ? 0 : buttons();
    nes.frame();
    if (levelStart) sendLevel();
    hear();
    const ms = performance.now() - t;
    busy += ms; worst = Math.max(worst, ms); made++; owed -= FRAME; any = true;
  }
  if (any) {
    keep();
    const s = nes.screen;
    for (let i = 0; i < s.length; i++) pixels[i] = COLOURS[s[i]];
    context.putImageData(image, 0, 0); shown++;
  }
  if (!since) { since = now; made = shown = busy = worst = 0; }
  else if (now - since >= 1000) {
    const s = (now - since) / 1000;
    window.stats = { game: made / s, shown: shown / s, ms: busy / made, worst };
    $('stats').textContent = `${(made / s).toFixed(1)} frames a second, ${(shown / s).toFixed(1)} shown, ${(busy / made).toFixed(1)} ms each` + (audio ? '' : ', sound starts at the first key');
    since = now; made = shown = busy = worst = 0;
  }
}
document.addEventListener('visibilitychange', () => {
  clearKeys();
  say(document.hidden ? 'Paused' : '');
  if (audio) { if (document.hidden) audio.suspend(); else audio.resume(); }
  head = filled = 0; playing = false; owed = 0;
});

// ---- size: whole display dots for each NES dot
function fit() {
  const room = $('room'), dpr = window.devicePixelRatio || 1;
  const k = Math.max(1, Math.floor(Math.min(room.clientWidth * dpr / 256, room.clientHeight * dpr / 240)));
  canvas.style.width = 256 * k / dpr + 'px'; canvas.style.height = 240 * k / dpr + 'px';
  $('tv').style.setProperty('--dot', k / dpr + 'px');
}
new ResizeObserver(fit).observe($('room'));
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
  else ($('room').requestFullscreen || $('room').webkitRequestFullscreen).call($('room'));
};

const bundled = Uint8Array.from(atob(ROM.data), c => c.charCodeAt(0));
start(ROM.name, bundled, ROM.levels);
requestAnimationFrame(t => { before = t; tick(t); });
