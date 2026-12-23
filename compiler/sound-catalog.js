'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { withoutComments } = require('./gml-tables');

// Ordered cue list. These IDs are also the text-file IDs used by sound.js.
const cueNames = ['jump','land','whip','throw','pickup','coin','gem','hit','hurt','die','thud','break',
  'explosion','smallexplode','bombready','arrowtrap','bat','spiderjump','giantspider','cavemandie',
  'damsel','kiss','chestopen','climb1','climb2','click','push','steps','ghost','trap','shotgun','ignite',
  'thump','crunch','mattockbreak','alert','boing','teleport','jetpack'];
// Cues of the later areas, Olmec, the title and the ending; their IDs go on after those of the mines.
const laterNames = ['splash','flame','frog','zombie','monkey','alien','lasercharge','laser','psychic','yetiyell',
  'bigjump','slam','bowpull','blink1','blink2','pfall','tfall'];
const allNames = [...cueNames, ...laterNames];

function catalog(root, recordingDir, names = allNames) {
  const entries = new Map(names.map((name, i) => [name, { name, id: i + 1,
    file: name + '.wav', loads: [], calls: [], commentedCalls: [] }]));
  for (const dir of ['scripts', 'objects']) {
    for (const file of fs.readdirSync(path.join(root, dir)).sort()) {
      if (!file.endsWith('.gml')) continue;
      const original = fs.readFileSync(path.join(root, dir, file), 'utf8');
      const clean = withoutComments(original);
      const location = offset => ({ source: `${dir}/${file}`, line: original.slice(0, offset).split('\n').length });
      for (const m of clean.matchAll(/\bglobal\.snd(\w+)\s*=\s*SS_LoadSound\s*\(\s*"sound\/([^"/]+)"/g)) {
        const item = entries.get(m[1].toLowerCase());
        if (!item) continue;
        item.file = m[2];
        item.loads.push(location(m.index));
      }
      for (const m of original.matchAll(/\bplaySound\s*\(\s*global\.snd(\w+)\s*\)/g)) {
        const item = entries.get(m[1].toLowerCase());
        if (!item) continue;
        const list = clean.slice(m.index, m.index + m[0].length) === m[0] ? item.calls : item.commentedCalls;
        list.push(location(m.index));
      }
    }
  }
  for (const row of entries.values()) row.recording = fs.existsSync(path.join(recordingDir, row.file));
  return [...entries.values()];
}
function inventoryMarkdown(rows) {
  const where = refs => refs.map(r => `${r.source}:${r.line}`).join(', ') || 'None found';
  return `# Audio cue inventory\n\nIDs 1-${cueNames.length} are in the mines' effects; the later ones only in the bank of the later areas.\n\n` +
    'Source locations refer to the decoded GML dump. Calls in comments are listed separately. Shared objects may also run in later areas.\n\n' +
    rows.map(r => `## ${r.id}. ${r.name}\n\nRecording: \`${r.file}\` (${r.recording ? 'present' : 'missing'}).\n\n` +
      `Load: ${where(r.loads)}.\n\nCalls: ${where(r.calls)}.\n\nCommented calls: ${where(r.commentedCalls)}.\n`).join('\n');
}
if (require.main === module) {
  const [root, records, output] = process.argv.slice(2);
  if (!root || !records || !output) throw Error('Usage: node compiler/sound-catalog.js <GML dump> <recordings> <output.md>');
  const rows = catalog(root, records);
  fs.writeFileSync(output, inventoryMarkdown(rows));
  console.log(`${rows.length} cue IDs; ${rows.filter(r => r.recording).length} recordings; ${rows.reduce((s,r)=>s+r.calls.length,0)} active call sites; ${rows.filter(r=>!r.calls.length).map(r=>r.name).join(', ')} have no active call site`);
}
module.exports = { cueNames, laterNames, allNames, catalog, inventoryMarkdown };
