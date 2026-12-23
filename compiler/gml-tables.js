'use strict';

// Static tables extracted from a caller-supplied GML dump. No GML is executed.
// Source locations use 1-based lines and columns in the unmodified dump.
const fs = require('node:fs');
const path = require('node:path');

const scriptNames = ['scrInitLevel', 'scrLevelGen', 'scrRoomGen', 'scrShopItemsGen',
  'scrEntityGen', 'scrTreasureGen', 'scrSetupWalls', 'scrGenerateItem', 'scrClearGlobals'];

// Retain strings and newlines while blanking comments so offsets are stable.
function withoutComments(source) {
  return source.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,
    token => token.startsWith('/') ? token.replace(/[^\r\n]/g, ' ') : token);
}
function location(source, index) {
  return { line: source.slice(0, index).split('\n').length,
    column: index - source.lastIndexOf('\n', index - 1) };
}
function roomTables(source, script = 'scrRoomGen') {
  const text = withoutComments(source);
  const split = text.indexOf('for (i = 1; i < 81; i += 1)');
  if (split < 0) throw Error(`${script}: obstacle loop not found`);
  const rooms = [];
  let branch = 'default', caseNumber = null;
  for (const [i, line] of text.slice(0, split).split('\n').entries()) {
    if (/^(?:if\s*\(|else\b)/.test(line)) {
      branch = line.trim();
      caseNumber = null;
    }
    const c = /^\s*case\s+(\d+)\s*:/.exec(line);
    if (c) caseNumber = Number(c[1]);
    for (const m of line.matchAll(/\bstrTemp\s*=\s*"([^"]*)"/g)) {
      if (m[1].length !== 80) throw Error(`${script}:${i + 1}: room must have 80 cells`);
      const prefix = line.slice(0, m.index);
      const variant = /\b(?:else|if\s*\(.*\))\s*$/.exec(prefix)?.[0].trim() ?? null;
      rooms.push({ branch, case: caseNumber, variant, line: i + 1, value: m[1] });
    }
  }

  // Patch definitions all occur as numbered cases in the obstacle loop.
  const patches = [];
  let marker = null;
  const offset = location(text, split).line;
  for (const [i, line] of text.slice(split).split('\n').entries()) {
    const m = /^\s*(?:else\s+)?if\s*\(tile\s*==\s*"(.)"\s*\)/.exec(line);
    if (m) marker = /\d/.test(m[1]) ? Number(m[1]) : m[1];      // the jungle also has "V", four rows of vines, the ice "F", three cells wide, the temple "r", four
    const c = /^\s*case\s+(\d+)\s*:/.exec(line);
    if (!c) continue;
    const rows = [...line.matchAll(/\bstrObs([1234])\s*=\s*"([^"]*)"/g)];
    if (!rows.length) continue;
    if (marker === null || rows.length !== (marker === 'V' ? 4 : 3) || rows.some((r, j) => Number(r[1]) !== j + 1 || r[2].length !== ({ F: 3, r: 4 }[marker] ?? 5))) {
      throw Error(`${script}:${offset + i}: invalid patch`);
    }
    patches.push({ marker, case: Number(c[1]), line: offset + i, value: rows.map(r => r[2]).join('') });
  }
  if (!rooms.length || !patches.length) throw Error(`${script}: missing room or patch definitions`);
  return { rooms, patches };
}

// Find the comma separating the two arguments and the matching closing paren.
// `rand(0-8)` in some destroy events has one argument; GameMaker takes 0 for the other.
// Nested calls and other expressions remain intact as text.
function argumentsAt(text, open) {
  let depth = 0, comma = -1;
  for (let i = open; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"' || ch === "'") {
      const quote = ch;
      while (++i < text.length && text[i] !== quote) if (text[i] === '\\') i++;
      continue;
    }
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') {
      if (--depth === 0) {
        if (comma < 0) return { args: [text.slice(open + 1, i).trim(), '0'], end: i + 1 };
        return { args: [text.slice(open + 1, comma).trim(), text.slice(comma + 1, i).trim()], end: i + 1 };
      }
    } else if (ch === ',' && depth === 1) {
      if (comma !== -1) throw Error('rand call with more than two arguments');
      comma = i;
    }
  }
  throw Error('Unclosed rand call');
}
const numberOrExpression = value => /^-?\d+$/.test(value) ? Number(value) : value;
function oddsTable(source, script) {
  const text = withoutComments(source), calls = [];
  // Skip quoted strings as well as comments.
  const tokens = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\brand\s*\(/g;
  for (const m of text.matchAll(tokens)) {
    if (!m[0].startsWith('rand')) continue;
    const open = m.index + m[0].length - 1;
    const { args, end } = argumentsAt(text, open);
    const loc = location(source, m.index);
    const comparison = /^\s*(==|!=|<=|>=|<|>|=)\s*([^),;\r\n]+?)(?=\s+(?:and|or)\b|[),;\r\n]|$)/.exec(text.slice(end));
    calls.push({ script, ...loc, min: numberOrExpression(args[0]), max: numberOrExpression(args[1]),
      comparison: comparison ? { operator: comparison[1], value: numberOrExpression(comparison[2].trim()) } : null,
      source: source.slice(m.index, end) });
  }
  return calls;
}
function probabilityDefaults(source) {
  const text = withoutComments(source);
  return [...text.matchAll(/\bglobal\.(prob\w+)\s*=\s*(\d+)\s*;/g)].map(m => ({
    name: m[1], value: Number(m[2]), script: 'scrClearGlobals', ...location(source, m.index),
  }));
}
// Levels 5 and later: the templates of each room script, and every rand by place, so that a generator
// names the line it follows and types no odds: odds[script or object][line] = [[min, max, operator, value], ...].
const areaRooms = { jungle: 'scrRoomGen2', market: 'scrRoomGenMarket', ice: 'scrRoomGen3', yeti: 'scrRoomGenYeti', temple: 'scrRoomGen4', olmec: 'scrRoomGen5' };
const areaOdds = ['scrLevelGen', 'scrInitLevel', 'scrEntityGen', 'scrSetupWalls', 'scrRoomGen2', 'scrRoomGenMarket', 'scrRoomGen3', 'scrRoomGenYeti', 'scrRoomGen4', 'scrRoomGen5'];
const areaObjects = ['oLush', 'oTemple', 'oGrave', 'oZombie', 'oFrog', 'oFireFrog', 'oMonkey', 'oPiranha', 'oDark', 'oIce', 'oIceBottom', 'oUFO', 'oLava', 'oSmashTrap', 'oSmashTrapLit', 'oOlmec'];
function areaTables(dir) {
  const read = name => fs.readFileSync(path.join(dir, `${name}.gml`), 'utf8'), rooms = {}, odds = {};
  for (const [name, script] of Object.entries(areaRooms)) rooms[name] = roomTables(read(script), script);
  for (const name of [...areaOdds, ...areaObjects.map(o => '../objects/' + o)]) {
    const lines = odds[path.basename(name)] = {};
    for (const c of oddsTable(read(name), name)) {
      (lines[c.line] ??= []).push([c.min, c.max, ...c.comparison ? [c.comparison.operator, c.comparison.value] : []]);
    }
  }
  const chance = name => Number(new RegExp(`global\\.${name}\\s*=\\s*(\\d+)`).exec(read('scrClearGlobals'))[1]);
  const marketChance = chance('marketChance'), goldChance = chance('goldChance');
  // The black market's rooms do not depend on any roll: market[x][y], as written in scrLevelGen.
  const market = [[], [], [], []], fixed = read('scrLevelGen').split('global.blackMarket = true;')[1].split('return 0;')[0];
  for (const m of fixed.matchAll(/roomPath\[(\d), (\d)\] = (\d)/g)) market[m[1]][m[2]] = Number(m[3]);
  return { rooms, odds, marketChance, goldChance, market };
}
function extractTables(dir) {
  const scripts = Object.fromEntries(scriptNames.map(name => [name, fs.readFileSync(path.join(dir, `${name}.gml`), 'utf8')]));
  const rooms = roomTables(scripts.scrRoomGen);
  const odds = scriptNames.flatMap(name => oddsTable(scripts[name], name));
  // Shared scripts contain rules for other areas too. Source locations keep them distinguishable.
  return { ...rooms, odds, probabilityDefaults: probabilityDefaults(scripts.scrClearGlobals) };
}
if (require.main === module) {
  const [dir, output, ...extra] = process.argv.slice(2);
  if (!dir || !output || extra.length) {
    console.error('Usage: node compiler/gml-tables.js <GML scripts dir> <tables.json>');
    process.exitCode = 1;
  } else {
    try {
      const tables = extractTables(dir);
      fs.mkdirSync(path.dirname(output), { recursive: true });
      fs.writeFileSync(output, JSON.stringify(tables, null, 2) + '\n');
      console.log(`${tables.rooms.length} rooms; ${tables.patches.length} patches; ${tables.odds.length} random call sites; ${tables.probabilityDefaults.length} probability defaults`);
    } catch (error) { console.error(error.message); process.exitCode = 1; }
  }
}
module.exports = { extractTables, areaTables, roomTables, oddsTable, withoutComments };
