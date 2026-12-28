#!/usr/bin/env node
// Makes one page that plays a ROM, for Safari or any browser, also from file://
//   node player/build.js [rom.nes] [page.html] [game.sym]
//   default: build/engine/forth/hello.nes to build/nes.html
// The page embeds the supplied ROM. BATTERY_FROM can name a compatible predecessor ROM. For the notice at the foot of the page:
// PAGE_VERSION is the version it names (none if not given), LICENCE_URL the address of COPYING.txt (the project's own if not given).
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const rom = path.resolve(process.argv[2] ?? root + '/build/engine/forth/hello.nes'), out = path.resolve(process.argv[3] ?? root + '/build/nes.html');
const data = fs.readFileSync(rom), source = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
require('./nes.js')(data);                                     // throws if it is no ROM for this player
let levels = null;
if (process.argv[4]) {
  const sym = new Map(fs.readFileSync(process.argv[4], 'latin1').trim().split('\n')
    .map(line => [line.slice(5), parseInt(line, 16)]));
  if (sym.has('WEB_LEVEL')) {
    const request = sym.get('WEB_LEVEL') - 0x6000, ready = sym.get('WEB_READY'), practice = sym.get('WEB_PRACTICE'), wish = sym.get('WISH');
    const seed = sym.get('HEAD') - 0x6000, hero = sym.get('HHERO') - 0x6000;
    if (!(request >= 0 && request < 0x2000 && wish >= 0 && wish < 0x800 && seed >= 0 && seed + 4 <= 0x2000 && hero >= 0 && hero < 0x2000 &&
          ready >= 0x60 && ready <= 0xFF && practice >= 0x60 && practice <= 0xFF && ready !== practice)) {
      throw Error('incomplete web level symbols');
    }
    levels = { request, ready, practice, wish, seed, hero, cheats: require('./cheats').addresses(sym) };
    if (sym.has('WEB_TUTORIAL')) {
      const state = sym.get('GEN_STATE') - 0x6000, tutorial = sym.get('WEB_TUTORIAL');
      if (!(state >= 0 && state < 0x2000 && tutorial > 16 && tutorial < 32)) throw Error('incomplete web destination symbols');
      Object.assign(levels, { state, tutorial });
    }
  }
}
let batteryFrom = null;
if (process.env.BATTERY_FROM) {
  const previous = fs.readFileSync(process.env.BATTERY_FROM);
  require('./nes.js')(previous);
  if (!(data[6] & previous[6] & 2)) throw Error('battery migration requires two battery-backed cartridges');
  let hash = 0x811C9DC5;
  for (const byte of previous) hash = Math.imul(hash ^ byte, 0x01000193) >>> 0;
  batteryFrom = 'battery ' + hash.toString(16);
}
const placeGroups = levels?.tutorial ? require('./level-places') : [];
const places = placeGroups.flatMap(([, entries]) => entries);
const escapeText = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const buttons = placeGroups.map(([group, entries]) => `      <div class="place-group">
        <h4>${escapeText(group)}</h4>
        <div class="place-options">
${entries.map(place => `          <button type="button" class="place-button" data-place="${place.id}"><span class="place-name">${escapeText(place.name)}</span><span class="place-hint">${escapeText(place.hint)}</span></button>`).join('\n')}
        </div>
      </div>`).join('\n');
const parts = { CHEATS: levels ? require('./cheats').html : '', PLACES: JSON.stringify(places), PLACE_BUTTONS: buttons, NES: source('apu.js') + source('nes.js'), PAGE: source('record.js') + source('page.js'), NAME: path.basename(rom).replace(/[^\w.-]/g, '_'), ROM: data.toString('base64'), LEVELS: JSON.stringify(levels), BATTERY_FROM: JSON.stringify(batteryFrom) };
const version = process.env.PAGE_VERSION ?? '', licence = process.env.LICENCE_URL ?? 'https://github.com/vgrichina/spelunky2nes/blob/main/COPYING.txt';
if (!/^[\w.-]*$/.test(version) || !/^[\w.:/#?=%~-]+$/.test(licence)) throw Error('PAGE_VERSION or LICENCE_URL has a sign that cannot be in it');
// Subsets of two fonts under the SIL Open Font License 1.1 (player/fonts/OFL-*.txt); the page loads nothing from elsewhere
const fonts = '/* Grenze: Copyright 2019 The Grenze Project Authors. Alegreya Sans: Copyright 2013 The Alegreya Sans Project Authors.\n' +
  '   Both SIL Open Font License 1.1, https://openfontlicense.org; subsets of Latin letters. */\n' +
  [['Grenze', 800, 'grenze-800'], ['Alegreya Sans', 500, 'alegreya-sans-500'], ['Alegreya Sans', 700, 'alegreya-sans-700']].map(([family, weight, file]) =>
    `@font-face { font-family: '${family}'; font-weight: ${weight}; src: url(data:font/woff2;base64,${fs.readFileSync(path.join(__dirname, 'fonts', file + '.woff2'), 'base64')}) format('woff2'); }`).join('\n');
Object.assign(parts, { FONTS: fonts, STYLE: source('page.css'), TOUCH: source('touch.js'), VERSION: version && ' ' + version, LICENCE: licence, SAVE_AS: `spelunky2nes${version && '-' + version}.nes` });
if (/<\/script/i.test(parts.NES + parts.PAGE + parts.TOUCH)) throw Error('a script holds "</script"');
fs.writeFileSync(out, source('page.html').replace(/\/\*(NES|PAGE|NAME|ROM|LEVELS|CHEATS|PLACES|PLACE_BUTTONS|BATTERY_FROM|FONTS|STYLE|TOUCH|VERSION|LICENCE|SAVE_AS)\*\//g, (_, k) => parts[k]));
console.log(`${out}: ${(fs.statSync(out).size / 1024).toFixed(0)} KB, with ${rom} of ${fs.statSync(rom).mtime.toLocaleString()}`);
