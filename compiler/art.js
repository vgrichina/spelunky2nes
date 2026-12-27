const fs=require('fs');
const path=require('path');
const {source}=require('./art-images');
const {background,BG}=require('./tiles-mines');
const {page,backgroundHtml,spriteHtml,backdropReviews,generatorReviews,contrastReviews,a7Reviews,a8Reviews,thinReviews}=require('./art-preview');
const {sprites,SPR}=require('./sprites-mines');
const {variants,ghostColours}=require('./mine-colours');
const {streamBanks}=require('./art-banks');
const {hud,screens}=require('./art-screens');
const {tag}=require('./art-preview');
const {encodePng}=require('./art-png');
const {inventory,inventoryHtml}=require('./art-inventory');
const {stepsFor}=require('./art-timing');
const {tables}=require('./art-lighting');
const {restSprites}=require('./art-rest');
const {creatureStates}=require('./art-creatures');
const {windows,writeWindows}=require('./art-windows');
const {overlayRope,ropeReview}=require('./art-ropes');
function writeSharedReview(){
  const shared=fs.readFileSync('build/art/mines/art.html','utf8');
  const fragments=['jungle','ice','temple','olmec','screens'].map(n=>path.join('build/art',n,'area-fragment.html')).filter(f=>fs.existsSync(f)).map(f=>fs.readFileSync(f,'utf8'));
  fs.writeFileSync('build/art.html',shared.replace(/<\/html>\s*$/,()=>fragments.join('\n')+'</html>'));
}
function build(root,out){
  fs.mkdirSync(out,{recursive:true});
  const src=source(root), bg=background(src,true), sp=sprites(src,true,false,false,0,bg.looks[bg.names.sBlock]), bank=streamBanks(sp), h=hud(src,true);
  const sc=screens(src,background(src),sp,h), scope=inventory(src,bg,sp,h,bank),rest=restSprites(src,sp);
  const write=(name,data)=>fs.writeFileSync(path.join(out,name),data);
  const json=(name,data)=>write(name,JSON.stringify(data,null,2)+'\n');
  write('chr.bin',bg.chr);write('looks.bin',bg.bins);json('looks.json',bg.names);
  const lookRates={sLamp:{rate:0.5,source:'objects/oLamp.gml:4'},sLampRed:{rate:0.5,source:'objects/oLampRed.gml:4'},sFlareCrate:{rate:0.2,source:'objects/oFlareCrate.gml:9'},sArrowTrapLeftLit:{rate:1,source:'objects/oArrowTrapLeftLit.gml:1; parent has no image_speed assignment',estimated:true},sArrowTrapRightLit:{rate:1,source:'objects/oArrowTrapRightLit.gml:1; parent has no image_speed assignment',estimated:true}};
  json('look-timing.json',Object.fromEntries(Object.entries(lookRates).map(([name,t])=>{const count=src.sprites.get(name).n,ids=Array.from({length:count},(_,i)=>bg.names[i?name+'_'+i:name]);if(ids.some(id=>id===undefined))throw Error('Missing look phase '+name);return [name,{...t,steps:stepsFor(count,{rate:t.rate,loop:true}).map(([i,d])=>[ids[i],d])}];})));
  const pal=Buffer.from([...bg.palettes.flat(),...sp.palettes.flat()]);write('pal.bin',pal);
  write('pal-still.bin',Buffer.from([...BG.flat(),...SPR.flat()]));
  write('pal-levels.bin',variants);
  const lighting=tables(bg,pal),darkPal=lighting.darkPal;write('dark-pal.bin',darkPal);
  write('dark-form.bin',lighting.unlit);write('dark-lit-form.bin',lighting.lit);write('dark-tile.bin',lighting.blackTile);json('lighting.json',lighting.metadata);
  write('rest-sprites.bin',rest.table);json('rest-sprites.json',{entries:rest.entries,fitting:rest.fitting,rule:rest.rule});
  write('pal-ghost.bin',ghostColours(pal));write('dark-pal-ghost.bin',ghostColours(darkPal));
  write('pal-levels-ghost.bin',ghostColours(variants));
  json('palette-variants.json',{register:0x3f1b,normal:0x37,ghost:0x30,normalFiles:['pal.bin','dark-pal.bin'],ghostFiles:['pal-ghost.bin','dark-pal-ghost.bin'],rule:'While a ghost exists, write $30 to $3F1B during vblank; restore $37 when the last ghost leaves. Sprite palette 2 is shared.'});
  write('dark-looks.bin',lighting.darkLooks);
  sp.pages.forEach((p,i)=>{const suffix=i?'-'+i:'';write('schr'+suffix+'.bin',p.chr);write('frames'+suffix+'.bin',p.frames);write('anims'+suffix+'.bin',p.anims);});
  json('sprites.json',sp.meta);json('mine-inventory.json',scope);
  json('animation-timing.json',Object.fromEntries(sp.animations.map(a=>[a.name,sp.meta[a.name].states])));
  json('sprite-pages.json',sp.pages.map((p,i)=>({page:i,pairs:p.pairs,frames:p.frameCount,animations:Object.keys(p.meta)})));
  const creatureMap=creatureStates(sp);json('creature-states.json',creatureMap);
  console.log(`${sp.animations.length} animations, ${sp.global.size} unique sprite pairs, ${sp.pages.length} pages, ${sp.clipped} hero pixels narrowed`);
  write('sprite-banks.bin',bank.bytes);json('sprite-bank-frames.json',bank.frames);json('sprite-bank-alternates.json',bank.alternates);json('sprite-bank-usage.json',{roles:bank.roles,banks:bank.banks,storedPairs:bank.storedPairs,mergedBanks:bank.mergedBanks,usage:bank.usage,examples:bank.examples});
  write('hud.bin',h.chr);json('hud.json',{font:{first:32,last:95,palette:2},icons:h.icons});
  write('hud-review.png',encodePng(h.preview));
  let screenHtml='<h2 id="screens">HUD and screens</h2>'+tag(h.preview,3);
  for(const [name,s] of Object.entries(sc)){
    write(name+'.chr',s.chr);write(name+'.nam',s.name);write(name+'.exram',s.exram);
    write(name+'.png',encodePng(s.walkPreview||s.preview));
    screenHtml+=`<h3>${name}</h3>${tag(s.walkPreview||s.preview,2)}`;
  }
  const windowOut=path.join(out,'window'),windowData=windows(sp,bank),rope=overlayRope(src,bg);writeWindows(windowOut,windowData,sp);
  const ropeHtml=ropeReview(src,bg,sp,rope,windowOut);
  const html=page(thinReviews(bg,sp,out)+ropeHtml+a8Reviews(src,bg,sp,rest,sc,creatureMap,out)+a7Reviews(src,bg,sp,rest,lighting,out)+generatorReviews(src,bg,sp,out)+backgroundHtml(src,bg,out)+backdropReviews(bg,sp,out)+contrastReviews(bg,sp,out)+spriteHtml(bg,sp,out)+screenHtml+inventoryHtml(scope));
  write('art.html',html);
  if(path.resolve(out)===path.resolve('build/art/mines'))writeSharedReview();
  console.log(`HUD ${h.chr.length} bytes; ${bank.bytes.length/1024} physical 1 KB sprite banks; sample scenes need ${bank.examples.map(x=>x.count).join(', ')} slots`);
  console.log(`${bg.looks.filter(Boolean).length} looks, ${bg.banks.banks.map(b=>b.tiles.length).join('+')} tiles, ${bg.chr.length} CHR bytes`);
  console.log(`A9: ${windowData.layout.fixedPairs} fixed pairs, ${windowData.layout.bankCount} physical 1 KB banks, ${rope.metadata.supportedLooks.length} rope-overlay looks / ${rope.metadata.tileCount} tiles`);
}
if(require.main===module){
  if(process.argv.length===4)build(...process.argv.slice(2));
  else if(process.argv.length===5){
    const [root,out,area]=process.argv.slice(2);if(area==='screens')require('./art-screen-pack').buildScreens(root,out);else require('./art-area').buildArea(root,out,area);
    if(path.resolve(out)===path.resolve('build/art',area))writeSharedReview();
  }else throw Error('Usage: node compiler/art.js <orig dir> <output dir> [area]');
}
module.exports={build,writeSharedReview};
