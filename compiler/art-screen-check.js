const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {buildScreens}=require('./art-screen-pack');
const {decodePng}=require('./art-png');
const {rgbOf}=require('./art-colour');
const {palettes:BETWEEN_PEOPLE}=require('./between-people');
const {BETWEEN_SCREENS}=require('./art-front-sprites');
const {damselOutline,damselEyes}=require('./art-damsel');
function check(root,out){
  const repeat=path.join(path.dirname(out),'repeat-P2-screens'),{front,layers}=buildScreens(root,repeat);
  for(const name of fs.readdirSync(repeat))assert(fs.readFileSync(path.join(repeat,name)).equals(fs.readFileSync(path.join(out,name))),name+' deterministic output');
  const file=n=>fs.readFileSync(path.join(out,n)),layout=JSON.parse(file('screens.json')),chunks=[];let pixels=0,bank=152;
  for(const entry of layout.entries){
    const {name,banks,physicalBase4K,exramBase}=entry,chr=file(name+'.chr'),nam=file(name+'.nam'),ex=file(name+'.exram'),pal=file(name+'.pal'),im=decodePng(file(name+'.png'));
    assert.equal(physicalBase4K,bank);assert.equal(exramBase,bank-128);assert.equal(chr.length,banks*4096);assert.equal(nam.length,960);assert.equal(ex.length,960);assert.equal(pal.length,32);assert.equal(im.w,256);assert.equal(im.h,240);
    for(let p=0;p<8;p++)assert.equal(pal[p*4],pal[0],name+' universal backdrop mirror');
    // The tally swaps in its own inks through the split. The static file
    // starts with the lower scene's actor palettes.
    const active=BETWEEN_SCREENS.includes(name)?BETWEEN_PEOPLE:
      layout.spritePack.paletteSets?.[layout.spritePack.screenPaletteSets?.[name]??'default']??layout.spritePack.palettes;
    for(let p=0;p<4;p++){
      const wanted=name==='ending2'&&p===1?[0x30,0x16,active[p][3]]:active[p].slice(1);
      assert.deepEqual([...pal.subarray(17+p*4,20+p*4)],wanted,name+' sprite palette '+p);
    }
    for(let i=0;i<960;i++){
      const tile=nam[i],local=ex[i]&63,p=ex[i]>>6;assert(local<banks);const at=local*4096+tile*16;
      for(let y=0;y<8;y++)for(let x=0;x<8;x++){
        const v=(chr[at+y]>>(7-x)&1)|((chr[at+8+y]>>(7-x)&1)<<1),offset=((Math.floor(i/32)*8+y)*256+i%32*8+x)*4;
        assert.deepEqual([...im.data.subarray(offset,offset+3)],rgbOf(pal[4*p+v]));assert.equal(im.data[offset+3],255);pixels++;
      }
    }
    chunks.push(chr);bank+=banks;
  }
  const title=layout.entries.find(e=>e.name==='title'),room=title.room;
  assert.deepEqual(room.doors.map(d=>d.name),['start','scores','shortcut5','shortcut9','shortcut13']);
  for(const d of room.doors){assert.equal(d.col*16,d.x);assert.equal(d.row*16,d.y);assert(d.x>=16&&d.x+16<=240&&d.y<192);}
  assert.equal(room.heroStart.x,room.rope.x);assert(room.heroStart.y>=room.rope.top&&room.heroStart.y<=room.rope.bottom);
  // Verify the actual source-colour boundaries, including the opaque
  // volcano backdrop and the hill behind each plant.
  function checkColours(name,sourceColours,allowed,byPalette={}){
    const original=decodePng(file(name+'-source.png')),nes=decodePng(file(name+'.png')),expected=allowed.map(c=>Buffer.from(rgbOf(c)).toString('hex'));
    const attrs=file(name+'.exram'),alts=Object.fromEntries(Object.entries(byPalette).map(([pal,inks])=>[pal,inks.map(c=>Buffer.from(rgbOf(c)).toString('hex'))]));
    let count=0;
    for(let i=0;i<original.data.length;i+=4){
      if(!sourceColours.includes(original.data.subarray(i,i+3).toString('hex')))continue;
      const tile=(i>>13)*32+(i>>5&31),inks=alts[attrs[tile]>>6]??expected;
      assert(inks.includes(nes.data.subarray(i,i+3).toString('hex')),name+' colour boundary at pixel '+i/4);count++;
    }
    assert(count>0,name+' source colours absent');return count;
  }
  const volcano=file('ending2.pal');assert.equal(volcano[0],0x07);
  assert.deepEqual([...volcano.subarray(8,12)],[0x07,0x17,0x16,0x27]);
  assert.equal(volcano[7],0x30);assert.equal(volcano[6],0x21);assert.equal(volcano[15],0x21);
  const mountainPixels=checkColours('ending2',['21100a','361a10','632f1d','784512'],[0x07,0x17]);
  const skyPixels=checkColours('ending2',['3d84d1','649cdb'],[0x11,0x21])
    +checkColours('ending2',['88b4e3','a0c2e9','c8dcf2'],[0x21,0x30]);
  checkColours('ending2',['ffffff'],[0x30]);
  // Only the sparse lava in palette 1 uses brown. Other lava retains
  // its existing shades, including crater tiles that need dot sprites.
  checkColours('ending2',['ff4200'],[0x16,0x27],{1:[0x17]});
  checkColours('ending2',['eca613','fcff21'],[0x27],{1:[0x17]});
  const hillPixels=checkColours('ending3',['632f1d'],[0x07])+checkColours('ending3',['8f551b'],[0x17]);
  checkColours('ending3',['000000'],[0x0f]);
  const sandPixels=checkColours('ending3',['fbd562','ab9b41'],[0x27,0x37]);
  const fixups=JSON.parse(file('ending-fixups.json'));
  assert.equal(fixups.class,3);
  for(const [name,list,srcInk,bodyInk,bits] of [
    ['ending2',fixups.crater,0xff4200,0x16,2],['ending3',fixups.hill,0x00200e,0x0f,1]
  ]){
    const original=decodePng(file(name+'-source.png')), base=decodePng(file(name+'.png'));
    const target=Buffer.from(rgbOf(bodyInk)), allowed=new Set();
    if(name==='ending3')assert(list.every(({hi})=>hi.every(v=>v===0)));
    for(const {x,y,lo,hi} of list)for(let j=0;j<8;j++)for(let k=0;k<8;k++){
      const bit=7-k,v=(lo[j]>>bit&1)|(hi[j]>>bit&1)<<1,at=(y+j)*256+x+k;
      if(v!==bits)continue;
      assert.equal(original.data.readUIntBE(at*4,3),srcInk,name+' accent source at '+at);
      assert(!allowed.has(at),name+' overlapping accents at '+at);
      allowed.add(at);
    }
    assert(allowed.size>0,name+' fixed accent pixels');
    if(name==='ending3')assert.equal(allowed.size,18,'three leaf shadows in each of six seam tiles');
    for(let i=0;i<original.data.length;i+=4)if(original.data.readUIntBE(i,3)===srcInk){
      assert(base.data.subarray(i,i+3).equals(target)||allowed.has(i/4),name+' shade seam at '+i/4);
    }
  }
  console.log(`Verified ${mountainPixels} mountain, ${skyPixels} sky, ${hillPixels} hill, ${sandPixels} sand pixels retain intended shades.`);
  const spriteMeta=JSON.parse(file('front-sprites.json')),spriteChr=file('front-sprites.chr'),{sprites:allSprites,...spritePack}=spriteMeta;
  assert.deepEqual(layout.spritePack,spritePack);assert.deepEqual(layout.sprites,allSprites);
  assert.equal(spriteMeta.physicalBase4K,bank);assert.equal(spriteMeta.windowBankBase1K,(bank-128)*4);assert.equal(spriteChr.length,spriteMeta.banks*4096);
  let spriteFrames=0,alternateFrames=0;
  function pixel(chr,at,x,y){return (chr[at+y]>>(7-x)&1)|((chr[at+8+y]>>(7-x)&1)<<1);}
  for(const a of front.animations){
    const meta=allSprites[a.name];assert.equal(meta.sourceFrames,a.frames.length);assert.deepEqual(meta.origin,[a.ox,a.oy]);
    for(const [i,f] of a.frames.entries()){
      const record=meta.frames[i];assert.equal(record.maxScanline,f.max);assert(f.max<=8);assert.equal(record.pieces.length,f.parts.length);
      const palettes=spriteMeta.paletteSets?.[meta.paletteSet??'default']??spriteMeta.palettes;
      function decode(bank,pairs){
        const data=Buffer.alloc(f.rendered.data.length);
        for(const [j,[dy,pair,attr,dx]] of record.pieces.entries()){
          const b=bank-spriteMeta.windowBankBase1K;assert(b>=0&&b<spriteMeta.used1KB);assert(pair>=0&&pair<32);
          const at=b*1024+(pairs?.[j]??pair)*32;
          for(let y=0;y<16;y++)for(let x=0;x<8;x++){
            const px=attr&64?7-x:x,py=attr&128?15-y:y,v=pixel(spriteChr,at+(py>>3)*16,px,py%8);
            if(!v)continue;
            const X=dx+a.ox+x,Y=dy+a.oy+y;assert(X>=0&&X<meta.w&&Y>=0&&Y<meta.h);
            data.set([...rgbOf(palettes[attr&3][v]),255],(Y*meta.w+X)*4);
          }
        }
        assert.deepEqual(data,f.rendered.data,a.name+' frame '+i);
      }
      decode(record.bank);spriteFrames++;
      for(const alternate of record.alternates){decode(alternate.bank,alternate.pairs);alternateFrames++;}
    }
  }
  for(const name of ['sTunnelManLeft','sTunnelManRight']){
    const a=allSprites[name];assert.equal(a.paletteSet,'tunnel');
    assert(a.frames.every(f=>f.pieces.some(p=>(p[2]&3)===1)&&f.pieces.some(p=>(p[2]&3)===2)));
  }
  for(const name of ['sCamel','sCamelDamsel','sCamelTunnel'])assert(allSprites[name].frames.every(f=>f.pieces.some(p=>(p[2]&3)===0)&&f.pieces.some(p=>(p[2]&3)===3)),name+' brown body/red saddle');
  assert.equal(allSprites.sCamelTunnel.paletteSet,'tunnel');
  for(const name of ['transition1','transition2','transition3','transition4'])assert.equal(spriteMeta.screenPaletteSets[name],'between');
  function colourPixels(name,sourceColour,nesColour){
    const animation=front.animations.find(a=>a.name===name);
    for(const f of animation.frames){
      let count=0;
      for(let i=0;i<f.original.data.length;i+=4){
        if(f.original.data[i+3]<128||f.original.data.subarray(i,i+3).toString('hex')!==sourceColour)continue;
        assert.deepEqual([...f.rendered.data.subarray(i,i+4)],[...rgbOf(nesColour),255],name+' '+sourceColour);count++;
      }
      if(name==='sCamelTunnel'||name==='sDamselLeft')assert(count>0,name+' source colour missing');
    }
  }
  colourPixels('sCamelTunnel','ffd8b5',0x37);
  colourPixels('sCamelTunnel','131313',0x0f);
  for(const suffix of ['','Big']){
    colourPixels('sEmerald'+suffix,'007236',0x2a);
    colourPixels('sSapphire'+suffix,'0072bc',0x21);
    colourPixels('sRuby'+suffix,'c00000',0x16);
  }
  colourPixels('sDamselLeft','fcff21',0x28);
  colourPixels('sDamselLeft','c00000',0x16);
  // The tally uses the split kiss scene. The dress and hair are tiles,
  // while the front art above is decoded as a complete sprite.
  const kiss=front.animations.find(a=>a.name==='sDamselKissL');
  const {people,backdrops}=JSON.parse(file('between-people.json')), kissScene=people.sDamselKissScene;
  const actorChr=file('between-people.chr');
  assert.equal(kissScene.length,kiss.frames.length);
  assert.equal(backdrops.length,1+kiss.frames.length);
  for(const [i,f] of kiss.frames.entries()){
    const {rim,inside}=damselOutline(f.original);
    for(let k=0;k<f.original.data.length;k+=4)
      assert.equal(f.rendered.data[k+3]>=128,f.original.data[k+3]>=128&&!rim.has(k/4),`kiss frame ${i} outline pixel ${k/4}`);
    const parts=kissScene[i];
    for(const [line] of parts)assert(parts.filter(([dy])=>line>=dy&&line<dy+16).length<=3,`tally kiss frame ${i} OAM per line`);
    const face=Buffer.alloc(f.original.w*f.original.h);
    for(const [dy,pair,attr,dx] of parts){
      assert((attr&3)!==3&&pair*32+32<=actorChr.length,`tally kiss frame ${i} face mask`);
      for(let y=0;y<16;y++)for(let x=0;x<8;x++){
        const py=attr&128?15-y:y,px=attr&64?7-x:x,ink=pixel(actorChr,pair*32+(py>>3)*16,px,py%8);
        if(!ink)continue;
        const X=dx+kiss.ox+x,Y=dy+kiss.oy+y;
        assert(X>=0&&X<f.original.w&&Y>=0&&Y<f.original.h);
        face[Y*f.original.w+X]=(attr&3)*4+ink;
      }
    }
    const eyes=damselEyes(f.original,inside);
    assert.equal(eyes.length,2,`tally kiss frame ${i} eye pair`);
    for(const k of eyes)assert.equal(face[k],7,`tally kiss frame ${i} eye ink at ${k}`);
  }
  for(const name of ['sBigChest','sBigChestOpen']){
    assert.equal(allSprites[name].paletteSet,'warm');assert(allSprites[name].frames.every(f=>f.pieces.every(p=>(p[2]&3)===2)),name+' one wood palette');
  }
  assert.equal(allSprites.sDamselKissL.sourceFrames,10);assert.equal(allSprites.sSmoochHeart.sourceFrames,2);assert.equal(spriteMeta.cues.kiss.frame,7);
  for(const name of ['sTunnelManLeft','sTunnelManRight','sTunnelRunL','sTunnelExit','sCamel','sCamelDamsel','sCamelTunnel','sCaravan1','sCaravan2','sCaravan3','sBigTreasure','sTreasureSil','sBigChestOpen','sPlayerSil','sVolcanoFlame'])assert(allSprites[name],name+' missing');
  chunks.push(spriteChr);bank+=spriteMeta.banks;
  const bgMeta=JSON.parse(file('front-background.json')),bgChr=file('front-background.chr'),maps=file('front-background-maps.bin');
  assert.deepEqual(layout.backgroundPack,bgMeta);assert.equal(bgMeta.physicalBase4K,bank);assert.equal(bgMeta.exramBase,bank-128);assert.equal(bgChr.length,bgMeta.banks*4096);
  let layerFrames=0,layerPixels=0;
  for(const asset of bgMeta.assets){
    const expected=layers.images.get(asset.name);assert.equal(asset.frames.length,expected.rendered.length);
    for(const [i,frame] of asset.frames.entries()){
      const im=expected.rendered[i],data=Buffer.alloc(im.data.length);assert.equal(frame.length,frame.cols*frame.rows*2);assert.equal(im.w,frame.cols*8);assert.equal(im.h,frame.rows*8);
      for(let j=0;j<frame.cols*frame.rows;j++){
        const tile=maps[frame.offset+2*j],ex=maps[frame.offset+2*j+1],local=ex&63;assert(local<bgMeta.banks);
        if(tile===255){assert(asset.transparent);continue;}
        for(let y=0;y<8;y++)for(let x=0;x<8;x++){
          const v=pixel(bgChr,local*4096+tile*16,x,y),X=j%frame.cols*8+x,Y=Math.floor(j/frame.cols)*8+y;
          data.set([...rgbOf(asset.palettes[ex>>6][v]),255],(Y*im.w+X)*4);layerPixels++;
        }
      }
      assert.deepEqual(data,im.data,asset.name+' frame '+i);layerFrames++;
    }
  }
  assert.equal(bgMeta.assets.find(a=>a.name==='day-wide').w,480);assert.equal(bgMeta.assets.find(a=>a.name==='sLavaSpray').frames.length,3);
  chunks.push(bgChr);bank+=bgMeta.banks;
  console.log(`Verified ${spriteFrames} front sprite frames, ${alternateFrames} alternative banks, ${layerFrames} layer frames and ${layerPixels} background pixels.`);
  assert(bank<=188);assert.deepEqual(file('screens.chr'),Buffer.concat(chunks));assert.equal(layout.usedBanks,bank-152);
  console.log(`${layout.entries.length} screens, ${pixels} decoded pixels, ${fs.readdirSync(repeat).length} byte-identical files, ${layout.usedBanks} banks`);
}
if(require.main===module)check(...process.argv.slice(2));
module.exports={check};
