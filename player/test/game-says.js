'use strict';
// For game.js: which text has to stand where the status bar is, from the state of the reference; and that the texts are the original's.
const fs = require('fs'), path = require('path');
const { TEXTS, ID, NAMES, GEAR, PURCHASE_TEXT, WHOSES, lines } = require('../../compiler/game-texts');

function create(play) { // step(said): once in each step that is not paused; the text then is { id, n }
  const t = { id: 0, n: 0, time: 0, up: false, wares: false };
  let was; const welcomed = new Set();
  const { w } = play, say = (id, n = 0) => { Object.assign(t, { id, n, up: true, time: TEXTS[id - 1].time }); };
  const keepers = () => w.objects.filter(o => o.type === 'shopkeeper' && !o.dead && o.active), waits = () => keepers().some(k => [0, 5].includes(k.status));
  const bet = 1000 + 500 * play.level, kiss = 5000 * play.level;
  t.step = (heard, time) => {
    const said = heard & 127;                                               // bit 7: his own sacrifice
    const now = { bombs: w.bombs, ropes: w.ropes, money: w.money, gear: GEAR.filter(n => w.equipment[n]) }, old = was, wares = t.wares, cost = t.n;
    was = now; t.wares = false;
    if (time < 2) return;
    if (t.time && !--t.time) { t.id = 0; t.up = false; }
    const { dark, market, cemetery, lake, pit, yeti, alien, city, prayers } = play;
    const crown = w.equipment.crown, temple = yeti ? ID.fur : alien ? ID.psychic : city ? ID.city : prayers && ID.altar, delayed = dark || market;
    // oPlayer1.gml alarms 0, 1 and 4, 210 steps apart.
    const entry = {
      10: dark ? crown ? ID.shining : ID.dark : market ? ID.market : pit ? ID.pit : cemetery ? ID.graves : lake ? ID.lake : temple,
      220: delayed ? pit ? ID.pit : dark && cemetery ? ID.graves : lake ? ID.lake : temple :
        cemetery && lake ? ID.lake : city && prayers && ID.altar,
      430: dark && cemetery && lake && !pit ? ID.water :
        delayed && !pit && !lake && !(dark && cemetery) && city && prayers && ID.altar,
    }[time];
    if (entry) say(entry);
    if (time === 3601 && play.level > 1 && play.level !== 16 && !crown) say(ID.ghost);
    const got = n => say(ID['got ' + n]), fresh = now.gear.find(n => !old.gear.includes(n));
    const purchase = PURCHASE_TEXT[w.purchased];
    if (purchase) { say(purchase); t.time = 80; }
    else if (now.bombs - old.bombs === 3) got('bombs3'); else if (now.bombs - old.bombs === 12) got('bombs12'); else if (now.ropes - old.ropes === 3) got('ropes3');
    else if (fresh) got(fresh);
    if (said) {
      const dice = w.objects.filter(o => o.type === 'dice' && !o.dead).reduce((a, o) => a + o.die, 0), n = said === 2 || said === 4 ? bet : said === 6 ? (wares ? cost : kiss) : said === 8 || said === 9 ? dice : heard >> 7;
      say(said >= 10 && said <= 12 && w.murderer ? ID.crimes : said, n);
    }
    if (w.held?.cost && waits()) { say(w.held.type === 'damsel' ? ID.damsel : ID[w.held.type], w.held.cost); t.wares = true; }
    // each of the black market's says it when he comes into his room
    // the room alone counts, even if the keeper is no longer in his shop: oShopkeeper.gml 180
    const part = (v, size) => Math.max(0, Math.min(3, Math.floor((v - 16) / size))), room = o => part(o.y, 128) * 4 + part(o.x, 160);
    if (!w.thiefLevel && !w.murderer) for (const k of keepers()) if (!welcomed.has(k) && k.status === 0 && room(w.hero) === room(k)) { welcomed.add(k); say(k.style > 7 ? ID.welcomeAnkh : ID.welcomeGeneral + k.style - 1, k.style === 6 ? bet : k.style === 7 ? kiss : 0); }
  };
  t.has = () => { if (was) was.gear = GEAR.filter(n => w.equipment[n]); };   // given by the test: nothing to say
  t.now = () => t.up ? { id: t.id, n: t.n } : null;
  return t;
}
const textOf = (t, seed) => lines(t.id, t.n, seed & 31);

// each line of the original stands in its sources
function check(orig) {
  const all = ['objects', 'scripts'].flatMap(d => fs.readdirSync(path.join(orig, d)).filter(f => f.endsWith('.gml')).map(f => fs.readFileSync(path.join(orig, d, f), 'latin1'))).join('\n').toUpperCase(), missing = [];
  for (const t of TEXTS) for (const w of t.was) for (const l of w.includes('\x04') ? WHOSES.map(x => w.replace('\x04', x)) : [w]) for (const part of l.split(/[\x02\x03]|PRESS SELECT/)) if (part.trim().length > 1 && !all.includes(part.trim())) missing.push(`${t.name}: ${part}`);
  for (const n of NAMES) if (!all.includes(`"${n}"`)) missing.push(n);
  return missing;
}
module.exports = { create, textOf, check, ID, count: TEXTS.length, name: id => TEXTS[id - 1].name };
if (require.main === module) { const m = check(path.join(__dirname, '../../build/orig')); console.log(m.length ? 'not in the original:\n' + m.join('\n') : `ok   ${TEXTS.length} texts and ${NAMES.length} names are the original's`); process.exitCode = +!!m.length; }
