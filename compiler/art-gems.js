// Preserve gem hue where the shared hardware palettes carry it. The green
// emerald has no matching background palette and needs OAM even at rest.
const red={'400000':1,'800000':1,'c00000':1,'ff4040':1,'f69679':3,'ffffff':3,'120a08':1};
const blue={'003471':1,'0072bc':1,'00aeef':1,'6dcff6':1,'ffffff':3,'002157':1};
const green={'00200e':2,'003818':2,'007236':2,'406618':2,'8dc63f':3,'fff568':3,'ffffff':3};
function gem(name,sprite){
  if(/^sRuby(?:Big)?(?:Tile)?$/.test(name))return {pal:3,map:sprite?red:{...red,'400000':2,'120a08':0,'800000':2,'c00000':2,'ff4040':2}};
  if(/^sSapphire(?:Big)?(?:Tile)?$/.test(name))return {pal:sprite?1:3,map:sprite?blue:{...blue,'002157':0,'6dcff6':3}};
  if(/^sEmerald(?:Big)?(?:Tile)?$/.test(name)&&sprite)return {pal:1,map:green};
}
module.exports={gem};
