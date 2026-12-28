'use strict';
// The cheats of the page's level menu: what he has when a level is chosen there. page.js
// writes it into the game's RAM after NEW-GAME has cleared it, and before the level is made.
const { THING } = require('../compiler/things');
// H_GEAR_LO and H_GEAR_HI, bits 0 to 13
const GEAR = [['Spring shoes', 0], ['Spike shoes', 2], ['Climbing gloves', 1], ['Pitcher’s mitt', 6], ['Cape', 3], ['Jetpack', 4], ['Parachute', 5],
  ['Sticky paste', 7], ['Compass', 8], ['Spectacles', 9], ['Kapala', 10], ['Udjat eye', 11], ['Ankh', 12], ['Hedjet', 13]];
const HOLD = [
  ['Weapons and tools', { machete: 'Machete', mattock: 'Mattock', pistol: 'Pistol', shotgun: 'Shotgun', bow: 'Bow, 99 arrows', webCannon: 'Web cannon', teleporter: 'Teleporter', sceptre: 'Sceptre' }],
  ['Gear to put down', { springShoes: 'Spring shoes', spikeShoes: 'Spike shoes', gloves: 'Climbing gloves', mitt: 'Pitcher’s mitt', capePickup: 'Cape', jetpack: 'Jetpack', paraPickup: 'Parachute',
    paste: 'Sticky paste', compass: 'Compass', spectacles: 'Spectacles', ankh: 'Ankh', crown: 'Hedjet' }],
  ['Things', { rock: 'Rock', jar: 'Jar', skull: 'Skull', key: 'Key', lamp: 'Lamp', flareCrate: 'Flares', goldIdol: 'Gold idol', crystalSkull: 'Crystal skull', crate: 'Crate', chest: 'Chest', dice: 'Die',
    bombBag: 'Bomb bag', bombBox: 'Bomb box', ropePile: 'Rope pile' }],
];
const amounts = kind => [1, 4, 20, 99].map(n => [String(n), `${kind}:${n}`]);
const groups = [
  ['Hearts', amounts('life')], ['Bombs', amounts('bombs')], ['Ropes', amounts('ropes')],
  ['Wearing', GEAR.map(([name, bit]) => [name, 'gear:' + bit])],
  ...HOLD.map(([title, things]) => ['In his hands: ' + title.toLowerCase(), Object.entries(things).map(([type, name]) => {
    if (!THING[type]) throw Error('cheats: no thing ' + type);
    return [name, 'hold:' + THING[type]];
  })]),
];
// their places in PRG-RAM, from the game's symbols
function addresses(sym) {
  return Object.fromEntries(Object.entries({ life: 'LIFE', bombs: 'BOMBS', ropes: 'ROPES', gearLow: 'H_GEAR_LO', gearHigh: 'H_GEAR_HI', hold: 'CARRY', arrows: 'IG_ARROWS' })
    .map(([key, name]) => {
      const at = sym.get(name) - 0x6000;
      if (!(at >= 0 && at < 0x2000)) throw Error('cheats: no place for ' + name);
      return [key, at];
    }));
}
const html = groups.map(([title, entries]) => `    <div class="cheat-group" role="group" aria-label="${title}">
      <h3>${title}</h3>
      <div class="cheat-options">
${entries.map(([name, id]) => `        <button type="button" class="cheat-button" data-cheat="${id}" aria-pressed="false">${name}</button>`).join('\n')}
      </div>
    </div>`).join('\n');
module.exports = { groups, addresses, html };
