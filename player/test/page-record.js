// Run the bundled page with a real release NES and stand-ins for browser media APIs.
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const createNes = require('../nes');
const dir = path.join(__dirname, '../../build');
const cartridge = fs.readFileSync(path.join(dir, 'mines.nes'));
const html = fs.readFileSync(path.join(dir, 'mines.html'), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(([, source]) => source);
const script = new vm.Script(scripts[1] + scripts[2]);
const mp4 = 'video/mp4;codecs=avc1.424028,mp4a.40.2', webm = 'video/webm;codecs=vp8,opus';

function open({ formats = [mp4, webm], fail = [], audioLocked = false, canShare = true, nativeFilter = true } = {}) {
  const nodes = new Map(), listeners = new Map(), timers = new Map(), scheduled = [];
  const tracks = [], streams = [], encoders = [], requested = [], revoked = [], shared = [];
  const urls = new Map(), audioContexts = [], paints = [];
  let raf, focus, nes, time = 0, sequence = 0;
  const listener = (name, run) => listeners.set(name, [...listeners.get(name) ?? [], run]);
  const dispatch = (name, fields = {}) => {
    const e = { target: focus, ...fields, preventDefault() { this.consumed = true; } };
    for (const f of listeners.get(name) ?? []) f(e);
    return !!e.consumed;
  };
  const gradient = () => ({ addColorStop() {} });
  function domCanvas() {
    const node = { style: {}, width: 256, height: 240 };
    const ctx = node.ctx = {
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData(image) { this.image = image; },
      drawImage(layer) { paints.push([node, layer, this.imageSmoothingEnabled]); },
      createLinearGradient: gradient, createRadialGradient: gradient,
      createPattern() {}, fillRect() {}, translate() {}, scale() {},
    };
    if (nativeFilter) ctx.filter = 'none';
    node.getContext = () => ctx;
    node.captureStream = rate => {
      const video = track('video');
      streams.push({ node, rate, video });
      return stream([video]);
    };
    return node;
  }
  function node(id) {
    if (nodes.has(id)) return nodes.get(id);
    const element = {
      id, dataset: {}, style: { setProperty() {} }, classList: { toggle() {} }, open: false,
      focus() { focus = this; dispatch('focusin'); }, blur() { focus = null; },
      setAttribute() {}, removeAttribute(key) { delete this[key]; }, addEventListener() {},
      querySelector(q) { return q === '[data-level]' ? node('level-one') : null; },
      querySelectorAll() { return []; },
      showModal() { this.open = true; }, close() { this.open = false; },
      closest(selectors) { return /(^|, )button($|, )/.test(selectors) && id.startsWith('record-') ? this : null; },
      pause() { this.paused = true; }, load() { this.loaded = true; },
    };
    if (id === 'screen') Object.assign(element, domCanvas());
    if (id === 'level-one') {
      element.dataset.level = '1';
      element.closest = selectors => selectors.includes('[data-level]') ? element : null;
    }
    nodes.set(id, element);
    return element;
  }
  const document = { hidden: false, get activeElement() { return focus; }, getElementById: node,
    createElement: domCanvas, addEventListener: listener };
  const track = kind => {
    const t = { kind, stops: 0, stop() { this.stops++; } };
    tracks.push(t);
    return t;
  };
  const stream = items => ({
    getVideoTracks: () => items.filter(t => t.kind === 'video'),
    getAudioTracks: () => items.filter(t => t.kind === 'audio'),
    addTrack: t => items.push(t),
  });
  const connection = () => ({
    next: new Set(),
    connect(dest) { this.next.add(dest); },
    disconnect(dest) { assert(this.next.delete(dest), 'only remove the capture connection'); },
  });
  class AudioContext {
    constructor() { this.state = audioLocked ? 'suspended' : 'running'; this.destination = {}; this.sampleRate = 48000; audioContexts.push(this); }
    resume() {
      if (audioLocked && this.state !== 'running') return new Promise(resolve => { this.unlock = () => { this.state = 'running'; resolve(); }; });
      this.state = 'running';
      return Promise.resolve();
    }
    suspend() { this.state = 'suspended'; }
    createScriptProcessor() { return this.processor = connection(); }
    createGain() { return this.speaker = { gain: { value: 1 }, ...connection() }; }
    createMediaStreamDestination() { return this.capture = { stream: stream([track('audio')]) }; }
  }
  class MediaRecorder {
    static isTypeSupported(type) { requested.push(type); return formats.includes(type); }
    constructor(media, options) {
      this.media = media; this.options = options; this.mimeType = options.mimeType;
      this.state = 'inactive'; encoders.push(this);
    }
    start(slice) {
      if (fail.includes(this.mimeType)) throw Error('encoder unavailable');
      this.state = 'recording'; this.slice = slice;
    }
    stop() { this.state = 'inactive'; }
    data(str) { this.ondataavailable?.({ data: new Blob([str], { type: this.mimeType }) }); }
    flush(str = '') { this.data(str); this.onstop?.(); }
  }
  function timer(run, wait, repeat) {
    const id = ++sequence;
    timers.set(id, { run, wait, repeat, at: time + wait });
    scheduled.push(wait);
    return id;
  }
  function advance(ms) {
    time += ms;
    for (const [id, t] of timers) {
      if (t.at > time) continue;
      if (t.repeat) t.at = time + t.wait; else timers.delete(id);
      t.run();
    }
  }
  const context = {
    document, console, atob, btoa, Blob, File, MediaRecorder, AudioContext,
    URL: {
      createObjectURL(blob) { const url = 'blob:clip-' + ++sequence; urls.set(url, blob); return url; },
      revokeObjectURL(url) { assert(urls.delete(url)); revoked.push(url); },
    },
    navigator: {
      canShare: ({ files }) => canShare && files[0] instanceof File,
      async share({ files }) { shared.push(files[0]); },
    },
    performance: { now: () => time },
    addEventListener: listener, requestAnimationFrame(f) { raf = f; },
    setTimeout: (f, t) => timer(f, t, false), setInterval: (f, t) => timer(f, t, true),
    clearTimeout: n => timers.delete(n), clearInterval: n => timers.delete(n),
    localStorage: { getItem: () => null, setItem() {} },
    ResizeObserver: class { observe() {} },
    crypto: { getRandomValues(array) { array[0] = 13; return array; } },
    createNes: Object.assign((data, opt) => {
      assert.deepEqual(Buffer.from(data), cartridge);
      return nes = createNes(data, { ...opt, fast: true, powerOnSeed: 19, ppuPhase: 0 });
    }, { PALETTE: createNes.PALETTE }),
  };
  context.window = context;
  vm.createContext(context);
  script.runInContext(context);
  return {
    node, context, scheduled, tracks, streams, encoders, requested, revoked, shared, urls, audioContexts, paints,
    get nes() { return nes; }, get enc() { return encoders.at(-1); },
    mode() { return node('record').dataset.state; },
    click(id) { node(id).onclick(); },
    key(code, extra) { return dispatch('keydown', { code, ...extra }); },
    choose(n) { node('level-one').dataset.level = n; node('level-panel').onclick({ target: node('level-one') }); },
    visibility(hidden) { document.hidden = hidden; dispatch('visibilitychange'); },
    hidePage() { dispatch('pagehide'); },
    advance, run(n) { for (let i = 0; i < n; i++) { advance(1000 / 60); raf(time); } },
    eval(code) { return vm.runInContext(code, context); },
  };
}

function state(p) {
  const n = p.nes;
  return {
    cpu: { ...n.state }, frames: n.frames, cycles: n.cycles, pad: n.pad, sound: n.soundState(),
    ram: Buffer.from(n.ram), prgRam: Buffer.from(n.prgRam), vram: Buffer.from(n.vram), exram: Buffer.from(n.exram),
    screen: Buffer.from(n.screen),
  };
}

async function main() {
  assert(!/<script\s[^>]*src=/.test(html), 'recording is bundled into the offline page');
  const none = open({ formats: [] });
  assert(none.node('record').hidden);
  assert.match(none.node('record-unavailable').textContent, /MP4 or WebM/);
  assert.equal(none.key('KeyR'), false);

  const p = open(), control = open();
  for (const page of [p, control]) { page.node('screen').focus(); page.key('KeyX'); page.run(12); }
  p.node('screen').focus();
  assert.equal(p.key('KeyR', { ctrlKey: true }), false, 'browser reload keeps Ctrl+R');
  assert.equal(p.key('KeyR'), true);
  assert.equal(p.mode(), 'recording');
  assert.equal(p.key('KeyR', { repeat: true }), true);
  assert.equal(p.encoders.length, 1);
  assert.equal(p.enc.mimeType, mp4);
  assert.equal(p.enc.slice, 1000);
  assert.deepEqual(p.streams.map(({node, rate}) => [node.width, node.height, rate]), [[1024, 960, 60]]);
  assert(p.scheduled.includes(600000), 'limit has an independent wall clock');
  const audio = p.audioContexts[0];
  audio.speaker.gain.value = 0;
  assert(audio.processor.next.has(audio.capture) && audio.processor.next.has(audio.speaker), 'record before speaker mute');
  assert.deepEqual(p.enc.media.getAudioTracks(), audio.capture.stream.getAudioTracks());

  const measure = page => {
    const before = performance.now();
    page.run(120);
    return performance.now() - before;
  };
  const idle = measure(control), recording = measure(p);
  assert.deepEqual(state(p), state(control), 'recording leaves the emulator identical at equal wall steps');
  assert.deepEqual(Buffer.from(p.eval('bundled')), cartridge);
  p.advance(250);
  assert.equal(p.node('record-time').textContent, '0:02');
  const captured = p.streams[0].node;
  assert(p.paints.some(([target, from]) => target === captured && from !== p.node('screen')), 'TV glass is painted into the capture');
  p.node('filter').checked = false;
  p.node('filter').onchange();
  p.node('room').clientWidth = 390;
  p.node('room').clientHeight = 480;
  p.eval('fit()');
  p.run(3);
  assert.deepEqual(p.paints.at(-1), [captured, p.node('screen'), false]);
  assert.deepEqual([captured.width, captured.height], [1024, 960], 'window size leaves the stream format fixed');

  p.node('screen').focus();
  assert(p.key('Escape'));
  const frames = p.nes.frames, draws = p.paints.length;
  assert.equal(p.key('KeyR'), false, 'the menu keeps its keys');
  p.run(6);
  assert.equal(p.nes.frames, frames);
  assert.equal(p.paints.length, draws);
  p.choose(5);
  const firstStream = p.enc;
  p.run(80);
  assert.equal(p.enc, firstStream, 'a level change keeps the active encoder');
  assert.equal(p.eval('lastChoice.level'), 5);
  assert.equal(p.mode(), 'recording');

  p.enc.data('early');
  p.click('record');
  assert.equal(p.mode(), 'stopping');
  p.click('record');
  assert.equal(p.encoders.length, 1, 'no second start while finishing');
  p.enc.flush('last');
  assert.equal(p.mode(), 'preview');
  assert(p.node('record-preview').open);
  assert.match(p.node('record-save').download, /^spelunky2nes-\d{4}-\d{2}-\d{2}.*\.mp4$/);
  assert.equal(await [...p.urls.values()][0].text(), 'earlylast');
  assert.equal(p.tracks.every(t => t.stops === 1), true);
  assert.deepEqual([...audio.processor.next], [audio.speaker], 'speaker remains connected');
  assert.equal(p.node('record-share').hidden, false);
  await p.node('record-share').onclick();
  assert.equal(p.shared[0].type, 'video/mp4');
  const previewFrames = p.nes.frames;
  p.run(5);
  assert.equal(p.nes.frames, previewFrames, 'review pauses the game');
  p.click('record-close');
  assert.equal(p.urls.size, 1, 'closing preview keeps the draft');
  p.click('record');
  assert(p.node('record-preview').open, 'the draft can be reopened');
  p.click('record-discard');
  assert.equal(p.urls.size, 0);
  assert.equal(p.revoked.length, 1);
  p.click('record');
  assert.equal(p.encoders.length, 2, 'a second clip can start after discard');
  p.hidePage();
  assert(p.tracks.every(t => t.stops === 1));

  const fallback = open({ fail: [mp4], canShare: false, nativeFilter: false });
  fallback.click('record');
  assert.equal(fallback.enc.mimeType, webm, 'an MP4 launch failure falls back to WebM');
  assert.equal(fallback.tracks.length, 2);
  fallback.advance(600000);
  assert.equal(fallback.mode(), 'stopping');
  fallback.enc.flush('webm');
  assert.match(fallback.node('record-save').download, /\.webm$/);
  assert.match(fallback.node('record-note').textContent, /10-minute/);
  assert(fallback.node('record-share').hidden);
  fallback.hidePage();
  assert.equal(fallback.revoked.length, 1);

  const rejected = open({ fail: [mp4, webm] });
  rejected.click('record');
  assert(rejected.node('record').hidden);
  assert.match(rejected.node('record-unavailable').textContent, /could not start/);
  assert(rejected.tracks.every(t => t.stops === 1), 'failed encoders release both tracks');
  assert.equal(rejected.key('KeyR'), false);

  const hidden = open({ formats: [webm] });
  hidden.click('record');
  hidden.visibility(true);
  hidden.enc.flush('visible part');
  assert(!hidden.node('record-preview').open, 'the hidden page keeps the clip without a dialog');
  hidden.visibility(false);
  assert(hidden.node('record-preview').open);
  assert.match(hidden.node('record-note').textContent, /tab was hidden/);

  const locked = open({ audioLocked: true });
  locked.click('record');
  locked.click('record');
  assert.equal(locked.mode(), 'starting');
  assert.equal(locked.tracks.length, 0);
  locked.audioContexts[0].unlock();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(locked.mode(), 'recording');
  locked.click('record');
  locked.enc.flush();
  assert.equal(locked.mode(), 'idle', 'an empty recording releases the tracks and presents no draft');

  const denied = open({ audioLocked: true });
  denied.click('record');
  denied.advance(4000);
  assert.equal(denied.mode(), 'idle');
  assert.match(denied.node('record-status').textContent, /Sound could not start/);
  denied.audioContexts[0].unlock();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(denied.tracks.length, 0, 'a late sound unlock cannot start a cancelled recorder');

  console.log('2 formats and failover, preview and cleanup, share, hidden tab, mute, 10-minute limit and sound unlock passed.');
  console.log(`120 refreshes gave equal NES state. Emulator and mock canvas wall time ${idle.toFixed(1)} ms idle, ${recording.toFixed(1)} ms recording.`);
}

main().catch(e => { console.error(e); process.exitCode = 1; });
