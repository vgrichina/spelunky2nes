const fs=require('fs');
const path=require('path');
const {source}=require('./art-images');
const {background}=require('./tiles-mines');
const {page,backgroundHtml,spriteHtml,backdropReviews,generatorReviews,contrastReviews}=require('./art-preview');
const {sprites,GHOST_PALETTE}=require('./sprites-mines');
const {streamBanks}=require('./art-banks');
const {hud,screens}=require('./art-screens');
const {tag}=require('./art-preview');
const {encodePng}=require('./art-png');
function build(root,out){
  fs.mkdirSync(out,{recursive:true});
  const src=source(root), bg=background(src), sp=sprites(src), bank=streamBanks(sp), h=hud(src), sc=screens(src,bg,sp,h);
  const write=(name,data)=>fs.writeFileSync(path.join(out,name),data);
  const json=(name,data)=>write(name,JSON.stringify(data,null,2)+'\n');
  write('chr.bin',bg.chr);write('looks.bin',bg.bins);json('looks.json',bg.names);
  const pal=Buffer.from([...bg.palettes.flat(),...sp.palettes.flat()]);write('pal.bin',pal);
  const darkPal=Buffer.from(pal);darkPal.fill(15,12,16);write('dark-pal.bin',darkPal);
  const ghostPal=Buffer.from(pal),darkGhostPal=Buffer.from(darkPal);
  ghostPal.set(GHOST_PALETTE,24);darkGhostPal.set(GHOST_PALETTE,24);
  write('pal-ghost.bin',ghostPal);write('dark-pal-ghost.bin',darkGhostPal);
  json('palette-variants.json',{register:0x3f1b,normal:0x37,ghost:0x30,normalFiles:['pal.bin','dark-pal.bin'],ghostFiles:['pal-ghost.bin','dark-pal-ghost.bin'],rule:'While a ghost exists, write $30 to $3F1B during vblank; restore $37 when the last ghost leaves. Sprite palette 2 is shared.'});
  const darkLooks=Buffer.from(bg.bins);for(let i=1024;i<1280;i++)if(darkLooks[i]>>6===3)darkLooks[i]=(darkLooks[i]&63)|128;write('dark-looks.bin',darkLooks);
  sp.pages.forEach((p,i)=>{const suffix=i?'-'+i:'';write('schr'+suffix+'.bin',p.chr);write('frames'+suffix+'.bin',p.frames);write('anims'+suffix+'.bin',p.anims);});
  json('sprites.json',sp.meta);
  json('sprite-pages.json',sp.pages.map((p,i)=>({page:i,pairs:p.pairs,frames:p.frameCount,animations:Object.keys(p.meta)})));
  console.log(`${sp.animations.length} animations, ${sp.global.size} unique sprite pairs, ${sp.pages.length} pages, ${sp.clipped} hero pixels narrowed`);
  write('sprite-banks.bin',bank.bytes);json('sprite-bank-frames.json',bank.frames);json('sprite-bank-alternates.json',bank.alternates);json('sprite-bank-usage.json',{roles:bank.roles,banks:bank.banks,storedPairs:bank.storedPairs,usage:bank.usage,examples:bank.examples});
  write('hud.bin',h.chr);json('hud.json',{font:{first:32,last:95,palette:2},icons:h.icons});
  write('hud-review.png',encodePng(h.preview));
  let screenHtml='<h2 id="screens">HUD and screens</h2>'+tag(h.preview,3);
  for(const [name,s] of Object.entries(sc)){
    write(name+'.chr',s.chr);write(name+'.nam',s.name);write(name+'.exram',s.exram);
    write(name+'.png',encodePng(s.walkPreview||s.preview));
    screenHtml+=`<h3>${name}</h3>${tag(s.walkPreview||s.preview,2)}`;
  }
  const html=page(generatorReviews(src,bg,sp,out)+backgroundHtml(src,bg,out)+backdropReviews(bg,sp,out)+contrastReviews(bg,sp,out)+spriteHtml(bg,sp,out)+screenHtml);
  write('art.html',html);
  if(path.resolve(out)===path.resolve('build/art/mines'))fs.writeFileSync('build/art.html',html);
  console.log(`HUD ${h.chr.length} bytes; ${bank.bytes.length/1024} physical 1 KB sprite banks; sample scenes need ${bank.examples.map(x=>x.count).join(', ')} slots`);
  console.log(`${bg.looks.length} looks, ${bg.banks.banks.map(b=>b.tiles.length).join('+')} tiles, ${bg.chr.length} CHR bytes`);
}
if(require.main===module){if(process.argv.length!==4)throw Error('Usage: node compiler/art.js <orig dir> <output dir>');build(...process.argv.slice(2));}
module.exports={build};
