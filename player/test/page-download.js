// Download ROM in the bundled page: the file, its name, its address, and a game that takes no notice.
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const createNes = require('../nes');
const dir = path.join(__dirname, '../../build');
const cartridge = fs.readFileSync(path.join(dir, 'mines.nes'));
const html = fs.readFileSync(path.join(dir, 'mines.html'), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(([, source]) => source);
const script = new vm.Script(scripts[1] + scripts[2]);

function open({ attribute = true } = {}) {
  const nodes = new Map(), timers = new Map(), urls = new Map(), saved = [], encoders = [], listeners = new Map();
  let raf, focus, nes, starts = 0, time = 0, sequence = 0;
  const track = kind => ({ kind, stop() {} });
  const stream = items => ({
    getVideoTracks: () => items.filter(t => t.kind === 'video'), getAudioTracks: () => items.filter(t => t.kind === 'audio'),
    addTrack: t => items.push(t),
  });
  const gradient = () => ({ addColorStop() {} });
  const surface = () => ({
    style: {}, width: 256, height: 240, captureStream: () => stream([track('video')]),
    getContext: () => ({
      filter: 'none', createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {}, drawImage() {},
      createLinearGradient: gradient, createRadialGradient: gradient, createPattern() {}, fillRect() {}, translate() {}, scale() {},
    }),
  });
  function node(id) {
    if (!nodes.has(id)) nodes.set(id, {
      id, dataset: {}, style: { setProperty() {} }, classList: { toggle() {} }, open: false,
      focus() { focus = this; }, blur() { focus = null; }, setAttribute() {}, removeAttribute() {}, addEventListener() {},
      querySelector: () => null, showModal() { this.open = true; }, close() { this.open = false; }, closest: () => null,
      ...id === 'screen' ? surface() : {},
    });
    return nodes.get(id);
  }
  const anchor = () => ({
    ...attribute ? { download: '' } : {},
    click() { saved.push({ name: this.download, target: this.target, url: this.href, blob: urls.get(this.href) }); },
  });
  const connection = () => ({ connect() {}, disconnect() {} });
  const timer = (run, wait, repeat) => { timers.set(++sequence, { run, wait, repeat, at: time + wait }); return sequence; };
  const refuse = () => { throw Error('the page asked the network'); };
  const context = {
    document: { hidden: false, get activeElement() { return focus; }, getElementById: node, addEventListener() {},
      createElement: name => name === 'a' ? anchor() : surface() },
    console, atob, btoa, Blob, File, fetch: refuse, XMLHttpRequest: refuse, navigator: {},
    AudioContext: class {
      constructor() { this.state = 'running'; this.destination = {}; this.sampleRate = 48000; }
      resume() { return Promise.resolve(); }
      suspend() { this.state = 'suspended'; }
      createScriptProcessor() { return connection(); }
      createGain() { return { gain: { value: 1 }, ...connection() }; }
      createMediaStreamDestination() { return { stream: stream([track('audio')]) }; }
    },
    MediaRecorder: class {
      static isTypeSupported() { return true; }
      constructor(media, { mimeType }) { this.mimeType = mimeType; this.state = 'inactive'; encoders.push(this); }
      start() { this.state = 'recording'; }
      stop() { this.state = 'inactive'; }
    },
    URL: {
      createObjectURL(blob) { const url = 'blob:rom-' + ++sequence; urls.set(url, blob); return url; },
      revokeObjectURL(url) { assert(urls.delete(url), 'released once'); },
    },
    performance: { now: () => time },
    addEventListener(name, run) { listeners.set(name, run); }, requestAnimationFrame(f) { raf = f; },
    setTimeout: (f, t) => timer(f, t, false), setInterval: (f, t) => timer(f, t, true),
    clearTimeout: n => timers.delete(n), clearInterval: n => timers.delete(n),
    localStorage: { getItem: () => null, setItem() {} }, ResizeObserver: class { observe() {} },
    crypto: { getRandomValues(array) { array[0] = 13; return array; } },
    createNes: Object.assign((data, options) => {
      starts++;
      return nes = createNes(data, { ...options, fast: true, powerOnSeed: 19, ppuPhase: 0 });
    }, { PALETTE: createNes.PALETTE }),
  };
  context.window = context;
  vm.createContext(context);
  script.runInContext(context);
  function advance(ms) {
    time += ms;
    for (const [id, t] of timers) if (t.at <= time) { if (t.repeat) t.at = time + t.wait; else timers.delete(id); t.run(); }
  }
  return {
    node, saved, urls, encoders, advance, get starts() { return starts; }, get focus() { return focus; },
    run(n) { for (let i = 0; i < n; i++) { advance(1000 / 60); raf(time); } },
    eval: code => vm.runInContext(code, context),
    state: () => ({ cpu: { ...nes.state }, frames: nes.frames, cycles: nes.cycles, pad: nes.pad, sound: nes.soundState(),
      memory: [nes.ram, nes.prgRam, nes.vram, nes.exram, nes.screen].map(m => Buffer.from(m)) }),
  };
}

async function main() {
  const version = /<p>spelunky2nes( [\w.-]+)?, an unofficial/.exec(html)[1]?.trim();
  const name = `spelunky2nes${version ? '-' + version : ''}.nes`;
  const p = open(), control = open();
  for (const page of [p, control]) { page.run(30); page.node('record').onclick(); page.run(30); }
  assert.equal(p.encoders[0].state, 'recording');

  const before = p.state();
  p.node('download').focus();
  p.node('download').onclick();
  assert.deepEqual(p.state(), before, 'the click itself changes nothing');
  assert.equal(p.focus, p.node('screen'), 'the keys go to the game again');
  assert.equal(p.saved.length, 1);
  assert.equal(p.saved[0].name, name);
  assert(Buffer.from(await p.saved[0].blob.arrayBuffer()).equals(cartridge), 'byte for byte the ROM');

  for (const page of [p, control]) page.run(120);
  assert.deepEqual(p.state(), control.state(), 'the game goes on as one without a download');
  assert.equal(p.starts, 1, 'no reset');
  assert.equal(p.encoders[0].state, 'recording', 'the recording goes on');
  assert.equal(p.node('record').dataset.state, 'recording');

  assert(p.urls.has(p.saved[0].url), 'the address lives while a browser asks');
  p.advance(60000);
  assert.equal(p.urls.size, 0, 'and is released');

  // In the sheet of a phone held sideways the game waits, and the focus stays in the sheet
  p.eval('sheetOpen = true');
  p.node('download').focus();
  p.node('download').onclick();
  assert.equal(p.focus, p.node('download'));
  assert.equal(p.saved.length, 2);

  // Another ROM in the player: the button still saves the page's own
  p.eval("sheetOpen = false; start('other.nes', Uint8Array.from(bundled, (b, i) => i === bundled.length - 1 ? b ^ 1 : b), null)");
  p.node('download').onclick();
  assert(Buffer.from(await p.saved[2].blob.arrayBuffer()).equals(cartridge));

  const old = open({ attribute: false });
  old.node('download').onclick();
  assert.equal(old.saved[0].target, '_blank', 'without the attribute the game keeps its tab');

  // The words beside it, against the header
  const help = /<p class="rom-help"[^>]*>(.*?)<\/p>/.exec(html)[1].replaceAll('&nbsp;', ' ');
  const mapper = cartridge[6] >> 4 | cartridge[7] & 0xF0;
  assert.equal(mapper, 5);
  assert(help.includes(`mapper ${mapper}`) && help.includes(`${cartridge[4] / 64} MB PRG + ${cartridge[5] / 128} MB CHR`), help);
  const licence = /<a href="([^"]+)">Spelunky User License/.exec(html)[1];
  assert(help.includes(`href="${licence}"`), 'the licence the page has already');

  console.log(`${cartridge.length} bytes saved as ${name}; the game, the recording and the focus go on, and the address is released.`);
}

main().catch(e => { console.error(e); process.exitCode = 1; });
