// Authored mine artwork and level palette sets from the colour review.
const materialRows = require('../overrides/mine-materials.json');
const paletteData = require('../overrides/mine-palettes.json');

function artIndices(name) {
  const rows = materialRows[name];
  if (!rows) return undefined;
  if (rows.length !== 16 || rows.some(row => !/^[0-3]{16}$/.test(row))) throw Error('Invalid mine material ' + name);
  return Buffer.from(rows.join(''), 'ascii').map(v => v - 48);
}

const variantNames = ['shop', 'altar', 'dark'];
function loadRow(row) {
  if (!Array.isArray(row) || row.length !== 4 || row[0] !== '$0F' || row.some(v => !/^\$[0-3][0-9A-F]$/.test(v))) {
    throw Error('Invalid NES palette row: ' + row);
  }
  return row.map(v => parseInt(v.slice(1), 16));
}
const ordinary = paletteData.ordinary.map(loadRow);
if (ordinary.length !== 8) throw Error('Expected four background and four sprite palettes');
const variants = Buffer.from(variantNames.flatMap(name => {
  const rows = ordinary.slice();
  for (const [index, row] of Object.entries(paletteData[name])) {
    if (!/^[0-7]$/.test(index)) throw Error('Invalid palette index ' + index);
    rows[index] = loadRow(row);
  }
  return rows.flat();
}));
const hudText = paletteData.hudText;
if (!Number.isInteger(hudText) || hudText < 0 || hudText > 3) throw Error('Invalid mine HUD text palette');
const hudInks = [
  // Each palette covers two 8-pixel columns and both HUD rows.
  ...[2,3,2,2,2,1,2,1,2,2,2,2,2,2,2,2],
  ...[hudText,hudText,hudText,2,hudText,1,hudText,1,...Array(8).fill(hudText)],
];
const hudAttributes = Array.from({length: 16}, (_, i) => hudInks[i * 2] * 0x11 + hudInks[i * 2 + 1] * 0x44);
const ghostColours = (palette) => {
  const result = Buffer.from(palette);
  for (let i = 27; i < result.length; i += 32) result[i] = 0x30;
  return result;
};

module.exports = { artIndices, ordinary, variants, ghostColours, hudText, hudAttributes };
