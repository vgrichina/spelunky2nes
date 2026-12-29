const fs=require('fs');
const path=require('path');
const assert=require('assert/strict');
const {buildArea}=require('./art-area');
const {areas}=require('./art-area-config');
const {PALETTES:CITY_PALETTES}=require('./art-city');
const {wallPicture}=require('./art-wall');
const {sprites}=require('./sprites-mines');
const {rgbOf}=require('./art-colour');
const {basicHeadPixels}=require('./art-check');
const {pictureNames}=require('./area-beasts');
const {slotFor,pairFor,tileFor}=require('./art-windows');
const {damselOutline,DAMSEL_EYE_PATTERN}=require('./art-damsel');
const {NOSE_PATTERN}=require('./creature-colour-fixups');
const {areas:areaBanks,heroFrameBanks,damselFrameBanks}=require('../forth/tools/area-data');
const {WORN,wearName,poseNames}=require('./hero-poses');
const {ANIMS,restLooks,shopTiles}=require('./game-bank');
const {ACTOR,blinkOrder}=require('../player/test/blink-order');
function pixel(chr,at,x,y){return ((chr[at+y]>>(7-x))&1)|(((chr[at+8+y]>>(7-x))&1)<<1);}
const scanlinePeak=tops=>Math.max(0,...tops.map(line=>tops.filter(top=>line>=top&&line<top+16).length));
const jetpacks=[WORN.JET_SIDE,WORN.JET_BACK];
const jetNames=new Set(jetpacks.map(([sprite])=>wearName(sprite)));
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(dir,e.name)).map(f=>path.join(e.name,f)):[e.name]);}
function check(root,out,name){
  const repeat=path.join(path.dirname(out),'repeat-P2-'+name),{src,bg,sp,window,used,boss}=buildArea(root,repeat,name);
  for(const n of files(repeat))assert(fs.readFileSync(path.join(repeat,n)).equals(fs.readFileSync(path.join(out,n))),n+' deterministic output');
  const file=n=>fs.readFileSync(path.join(out,n)),looks=file('looks.bin'),chr=file('chr.bin'),pal=file('pal.bin');
  assert.equal(looks.length,1280);assert.equal(pal.length,32);assert(used<=JSON.parse(file('area-layout.json')).areaBudget,`${name} exceeds CHR allocation`);
  for(const l of bg.looks.filter(Boolean)){const ex=looks[1024+l.id],bank=ex&63;assert.equal(ex>>6,l.pal);for(let y=0;y<16;y++)for(let x=0;x<16;x++){
    const tile=looks[((y>>3)*2+(x>>3))*256+l.id];assert(tile<255);assert.equal(pixel(chr,bank*4096+tile*16,x%8,y%8),l.p[y*16+x]);
  }}
  for(let bank=0;bank<chr.length/4096;bank++)assert(chr.subarray(bank*4096+255*16,(bank+1)*4096).every(v=>v===0));
  for(const id of Object.values(JSON.parse(file('looks.json'))))assert(bg.looks[id]);
  for(const [n,id] of Object.entries(bg.names))if(wallPicture(n.split('_')[0])){
    const l=bg.looks[id];
    assert.equal(l.pal,bg.wallPalette,n);
    assert(l.p.every(v=>v<=1),n+' too bright');
  }
  if(name==='jungle'){
    assert.equal(pal[4*bg.wallPalette+1],0x0c,'Jungle water and wall ink');
    assert.equal(pal[21],0x01,'Jungle sprite ink');
    const rest=restLooks(bg.names,1),shop=shopTiles(1);
    assert.equal(rest[0xf0],0,'small sapphire stays in OAM at rest');
    for(const thing of require('./things').things.filter(t=>/^o(?:SapphireBig|Jetpack|Teleporter)$/.test(t.object))){
      assert.equal(rest[thing.id],0,thing.name+' stays in OAM at rest');
      assert.equal(shop[thing.id],0,thing.name+' stays in OAM when priced');
    }
  }else if(name==='temple'||name==='olmec'){
    assert.equal(pal[4*bg.wallPalette+1],0x0c,name+' wall ink');
    assert.equal(pal[21],0x01,name+' sprite ink');
    // What is blue as a sprite must not lie there in the wall's teal
    const rest=restLooks(bg.names,name==='olmec'?4:3),shop=shopTiles(name==='olmec'?4:3);
    assert.equal(rest[0xf0],0,'small sapphire stays in OAM at rest');
    for(const thing of require('./things').things.filter(t=>/^o(?:SapphireBig|Jetpack|Teleporter)$/.test(t.object))){
      assert.equal(rest[thing.id],0,thing.name+' stays in OAM at rest');
      assert.equal(shop[thing.id],0,thing.name+' stays in OAM when priced');
    }
    if(name==='temple'){
      assert.deepEqual([...pal.subarray(0,4)],[0x0f,0x07,0x18,0x37]);
      assert.deepEqual([...pal.subarray(4,12)],[0x0f,0x18,0x27,0x38,0x0f,0x0c,0x2d,0x3d]);
      assert.deepEqual(CITY_PALETTES,[[0x0f,0x07,0x27,0x38],[0x0f,0x07,0x17,0x38],[0x0f,0x17,0x19,0x38],[0x0f,0x01,0x16,0x37]]);
      // A grey thing keeps its body and light inks when it starts to move.
      const row=[...pal.subarray(8,12)],resting={sBlock:'sBlock',sFakeBonesLeft:'sFakeBonesLeft',sBonesLeft:'sBonesLeft',
        sKapala:'sKapala',sUdjatEye:'sUdjatEye',sLamp:'sLampItem',sSmashTrap:'sGiantTikiHead',sSmashTrapLit:'sGTHHole'};
      for(const [n,moving] of Object.entries(resting)){
        const l=bg.looks[bg.names[n]],f=sp.animations.find(a=>a.name===moving).frames[0],inks=new Map();
        assert.equal(l.pal,2,n+' grey row');
        assert(f.parts.every(p=>(p.attr&3)===2),moving+' grey sprite row');
        const colour=(im,i)=>im.data[i*4+3]<128?'':im.data.subarray(i*4,i*4+3).toString('hex');
        f.p.forEach((ink,i)=>{if(colour(f.original,i))inks.set(colour(f.original,i),ink===1?0:ink);});
        l.p.forEach((ink,i)=>assert.equal(ink,colour(l.original,i)?inks.get(colour(l.original,i)):0,n+' rest and move ink '+i));
        assert.equal(row[2],pal[16+2*4+2],n+' body colour');
      }
      for(const l of bg.looks.filter(Boolean))if(/^s(?:SmashTrap|Door|CeilingTrap|ArrowTrap|SpikesBlood|Lamp(?!Red))/.test(l.name))
        assert.equal(l.pal,2,l.name+' grey row');
    }
  }else assert.equal(pal[4*bg.wallPalette+1],pal[21],'wall and sprite inks');
  if(name!=='jungle'){
    for(let y=0;y<2;y++)for(let x=0;x<4;x++){
      const key=`bgExtras_${x}_${y}`,l=bg.looks[bg.names[key]];
      assert(l,key+' absent');assert.equal(l.pal,bg.wallPalette);assert(l.p.some(v=>v===1),key+' lost its backdrop detail');assert(l.p.every(v=>v<=1),key+' too bright');
    }
  }
  if(name==='ice'||name==='temple'){
    // The Temple's skull block and closed ceiling trap have equal pixels.
    const used=name==='temple'?254:255;
    assert.equal(bg.looks.length,used);
    if(name==='temple')assert.equal(bg.names.sSkullBlock,bg.names.sCeilingTrapS);
    assert.equal(bg.excluded.length,areas[name].reclaimLooks.length);
    // The table still has 256 slots. The rest are free.
    for(let i=0;i<looks.length;i++)if(i%256>=used)assert.equal(looks[i],0,name+' unused LOOK '+i%256);
  }
  if(name==='temple'){
    for(let x=0;x<5;x++)assert(bg.looks[bg.names[`bgCaveTop2_${x}_0`]],'Missing temple jungle ledge '+x);
  }
  if(name==='ice'){
    assert.deepEqual([...pal.subarray(0,16)],[
      0x0f,0x21,0x11,0x31, 0x0f,0x01,0x27,0x38,
      0x0f,0x07,0x2d,0x3d, 0x0f,0x14,0x16,0x37,
    ]);
    for(const l of bg.looks.filter(Boolean))if(/^s(?:Dark|ThinIce)/.test(l.name)){
      const before=bg.sourceLooks[l.id],oldRamp=before.pal===0?areas.ice.ramp:bg.palettes[before.pal];
      for(const [i,ink] of before.p.entries()){
        const colour=bg.palettes[l.pal][l.p[i]];
        assert.equal(colour===15,ink===0,l.name+' visibility '+i);
        if(l.name.startsWith('sDark')&&oldRamp[ink]===1)assert.equal(colour,1,l.name+' navy '+i);
      }
    }
    const quarters=file('ice-quarters.bin');
    assert.deepEqual(quarters,bg.iceQuarters);
    assert.equal(quarters.filter(p=>p!==255).length,6);
    const thinInks={'ffffff':3,'6dcff6':1,'0072bc':2,'003471':2,'002157':2};
    for(let n=1;n<=6;n++){
      const thin=bg.looks[bg.names['sThinIce'+n]];
      for(let q=0;q<4;q++){
        const navy=n<=3&&q>=2;
        assert.equal(quarters[q*256+thin.id],navy?1:255);
        for(let y=0;y<8;y++)for(let x=0;x<8;x++){
          const i=(y+(q>>1)*8)*16+x+(q&1)*8,at=i*4;
          const colour=thin.original.data.subarray(at,at+3).toString('hex');
          const ink=thin.original.data[at+3]<128?0:navy?1:thinInks[colour];
          assert.equal(thin.p[i],ink,thin.name+' source ink '+i);
        }
      }
    }
    const ice=bg.looks[bg.names.sIce];
    assert.equal(ice.pal,0);
    assert.deepEqual([1,2,3].map(ink=>ice.p.filter(v=>v===ink).length),[44,144,68]);
    const wall=bg.looks[bg.names.sIceBlock], block=bg.looks[bg.names.sBlock];
    const frame=sp.animations.find(a=>a.name==='sBlock').frames[0];
    assert.notEqual(block.id,wall.id);
    assert.equal(block.pal,0);
    assert.deepEqual(block.p,wall.p,'push block keeps the ordinary ice stripe pattern');
    assert.equal(frame.parts.length,2);
    assert(frame.parts.every(p=>(p.attr&3)===2),'ice block uses S2');
    for(let i=0;i<256;i++){
      assert.equal(frame.p[i]===3,wall.p[i]===3,'ice stripe '+i);
      if(frame.p[i]===1)assert((i&15)>=14||i>=13*16,'ice shadow on the lower or right bevel');
    }
    assert(frame.p.includes(2),'ice body uses $21');
    for(let i=0;i<3;i++){
      const beam=bg.looks[bg.names['sBarrier_0_'+i]];
      assert.equal(beam.pal,3);assert(beam.p.includes(1));assert(!beam.p.includes(2));
    }
    const fade=bg.looks[bg.names.sBlackFadeUp],black=bg.looks[bg.names.sBlack];
    assert.equal(fade.pal,1);assert.equal(black.pal,1);
    assert(fade.p.subarray(0,128).some(v=>v===1));assert(fade.p.subarray(240).every(v=>v===0));
    assert(black.p.every(v=>v===0));assert(black.original.data.every((v,i)=>v===(i%4===3?255:0)));
  }
  const suffix=i=>i?'-'+i:'',win=n=>file('window/'+n),layout=JSON.parse(win('sprite-window-layout.json')),physical=Buffer.concat(Array.from({length:layout.chunkCount},(_,i)=>win('schr'+suffix(i)+'.bin'))),alts=JSON.parse(win('frame-alternates.json'));
  const pages=sp.pages.map((p,i)=>{const s=suffix(i);return {legacy:file('frames'+s+'.bin'),chr:file('schr'+s+'.bin'),anim:file('anims'+s+'.bin'),win:win('frames'+s+'.bin'),banks:win('frame-banks'+s+'.bin'),slots:win('frame-slots'+s+'.bin'),masks:win('frame-masks'+s+'.bin')};});
  if(name==='ice'){
    const grouped=pictureNames('ice').filter(n=>/^sYeti(?!King|Throw)/.test(n));
    const banks=new Set(grouped.flatMap(n=>sp.meta[n].frames.map(f=>pages[sp.meta[n].page].banks[f])));
    assert.equal(banks.size,1,'ordinary Yeti poses share one window');
    assert(!banks.has(255),'the shared Yeti window is streamed');
  }
  if(name==='temple')for(const n of ['sDamselLeft','sDamselHoldL']){
    const {page,frames}=sp.meta[n],f=frames[0],p=pages[page];
    assert.equal(p.banks[f],255,n+' is a fixed picture');
    assert.equal(p.masks[f]&0xe0,0,n+' leaves all three lendable windows free');
  }
  assert.deepEqual(physical.subarray(0,window.bytes.length),window.bytes);
  const eyeTiles=JSON.parse(win('sprite-colour-fixups.json')).residentEyeTiles;
  assert.deepEqual(eyeTiles,window.fixupTiles);
  assert(Object.keys(eyeTiles).length>0,name+' resident eye tiles');
  for(const [bank,tile] of Object.entries(eyeTiles)){
    const offset=(Number(bank)-layout.spriteBase1K)*1024+pairFor(tile)*32;
    assert.equal(slotFor(tile),0);
    assert(offset>=0&&offset+DAMSEL_EYE_PATTERN.length/4<=physical.length);
    for(const [i,ink] of DAMSEL_EYE_PATTERN.entries())
      assert.equal(pixel(physical,offset+(i>>6)*16,i&7,(i>>3)&7),ink,`resident eyes in bank ${bank}, pixel ${i}`);
  }
  const nose=JSON.parse(win('sprite-colour-fixups.json')).residentNose;
  assert.equal(nose===undefined,name==='olmec','a red nose wherever there is a keeper');
  if(nose){
    const [bank,tile]=nose,slot=slotFor(tile),offset=(bank-layout.spriteBase1K)*1024+pairFor(tile)*32;
    assert(slot>0&&slot<5&&bank===layout.spriteBase1K+slot,'the nose is in a slot that is never lent');
    for(const [i,ink] of NOSE_PATTERN.entries())assert.equal(pixel(physical,offset+(i>>6)*16,i&7,(i>>3)&7),ink,'nose, pixel '+i);
    // both dots must be exactly where the original has red, in every picture of him
    for(const a of sp.animations.filter(a=>/^sShop/.test(a.name)))for(const [i,f] of a.frames.entries()){
      const {w,data}=f.original,[fix]=window.fixups[sp.meta[a.name].page+':'+sp.meta[a.name].frames[i]],dots=[];
      for(const [j,ink] of NOSE_PATTERN.entries())if(ink)dots.push((fix.dy+a.oy+(j>>3))*w+fix.dx+a.ox+(j&7));
      assert.deepEqual(dots,[...Array(data.length/4).keys()].filter(j=>data[j*4+3]>=128&&data[j*4]>170&&data[j*4+1]<70&&data[j*4+2]<70),a.name+' '+i+' nose');
    }
  }
  // Olmec keeps review-only effects in the legacy pages. Their reserved
  // runtime frame IDs must be empty, while installed frames must draw fully.
  const bossPictures=boss?new Set(['sOlmecJewel','sYellowBall','sOlmecDebris','sOlmecDebris2','sOlmecDebris3','sPsychicCreate','sYellowTrail',...pictureNames('olmec')]):null;
  const bossExtras=boss?new Set(sp.extra.map(a=>a.name)):null;
  const bossFrames=boss?new Set(sp.animations.filter(a=>!bossExtras.has(a.name)||bossPictures.has(a.name)).flatMap(a=>{
    const {page,frames}=sp.meta[a.name];
    return frames.map(id=>page+':'+id);
  })):null;
  let frames=0,legacyOnly=0,alternates=0,states=0;
  for(const a of sp.animations){const m=sp.meta[a.name],p=pages[m.page];
    for(const state of Object.values(m.states)){
      const at=1+state.animation*6,off=p.anim.readUInt16LE(at+4);assert.equal(p.anim[at],m.type);assert.equal(p.anim[at+1],state.action);assert.equal(p.anim[at+2],state.steps.length);
      assert.deepEqual([...p.anim.subarray(off,off+2*state.steps.length)],state.steps.flatMap(([f,d])=>[m.frames[f],d]));states++;
    }
    for(const [i,f] of a.frames.entries()){
      const id=m.frames[i],la=p.legacy.readUInt16LE(1+2*id),wa=p.win.readUInt16LE(1+2*id);
      const installed=!bossFrames||bossFrames.has(m.page+':'+id);
      assert.equal(p.win[wa],installed?f.parts.length:0,a.name+' window piece count');
      if(!f.replaced)assert.equal(p.legacy[la],f.parts.length,a.name+' legacy piece count');
      const head=a.variant==='BASIC_HEAD',expected=head?basicHeadPixels(f.original,name==='ice',a.ox,a.oy):f.p;
      function decode(records,at,bitmaps,baseFor,alt,expectedPixels=expected,expectedParts=f.parts){
        const result=Buffer.alloc(f.p.length);
        for(let j=0;j<records[at];j++){
          const b=at+1+4*j,dy=records.readInt8(b),dx=records.readInt8(b+3),tile=alt?tileFor(7,alt.pairs[j]):records[b+1],attr=records[b+2],base=baseFor(tile);
          assert.equal(attr,expectedParts[j].attr);
          for(let y=0;y<16;y++)for(let x=0;x<8;x++){
            const py=attr&128?15-y:y,px=attr&64?7-x:x,v=pixel(bitmaps,base+(py>>3)*16,px,py%8),X=dx+a.ox+x,Y=dy+a.oy+y;
            if(v){assert(X>=0&&X<f.original.w&&Y>=0&&Y<f.original.h);result[Y*f.original.w+X]=head?((attr&3)<<2)|v:v;}
          }
        }assert.deepEqual(result,expectedPixels,a.name+'-'+i);
      }
      if(!f.replaced)decode(p.legacy,la,p.chr,t=>(t&1)*4096+(t&254)*16,undefined,f.legacyPixels,f.legacyParts);   // ICE_SOLIDS and TEMPLE_SOLIDS of art-area.js: only the windows have them
      if(!installed){
        assert.deepEqual([p.banks[id],p.slots[id],p.masks[id]],[255,255,0],a.name+' omitted window');
        assert.deepEqual(alts[m.page][id],[],a.name+' omitted alternatives');
        legacyOnly++;
        continue;
      }
      const map=layout.initialBanks.slice();if(p.banks[id]!==255)map[p.slots[id]]=p.banks[id];
      decode(p.win,wa,physical,t=>map[slotFor(t)]*1024+pairFor(t)*32);frames++;
      for(const alt of alts[m.page][id]){decode(p.win,wa,physical,t=>alt.bank*1024+pairFor(t)*32,alt);alternates++;}
      const tops=f.parts.map(part=>part.dy);
      assert.equal(scanlinePeak(tops),f.max,a.name+' OAM accounting');
      assert(f.max<=8,a.name+' NES OAM per scanline');
      if(jetNames.has(a.name)){
        // The worn pack has separate shell and reflection masks.
        assert.deepEqual([...new Set(f.parts.map(part=>part.attr&3))].sort(),[1,2],a.name+' palettes');
        for(const palette of [1,2])
          assert(scanlinePeak(f.parts.filter(part=>(part.attr&3)===palette).map(part=>part.dy))<=2,a.name+' two columns per ink layer');
      }else if(f.original.w<=16){
        const zombie=/^sZombie/.test(a.name);
        if(zombie){ // the approved layers: teal skin one sprite wide, red and pale cloth two
          const wide=palette=>scanlinePeak(f.parts.filter(part=>(part.attr&3)===palette).map(part=>part.dy));
          assert.deepEqual([wide(0),wide(1),wide(2),wide(3)],[0,1,0,2],a.name+' layers');
        }
        const limit=zombie?3:/^s(?:Block|Jetpack(?:Right|Left))$/.test(a.name)?4:2;
        assert(f.max<=limit,a.name+' OAM per scanline');
      }
      if(a.group==='hero'&&a.name.startsWith('sPoseDAMSEL')){
        const {rim}=damselOutline(f.original);
        for(const [k,ink] of f.p.entries())
          assert.equal(!!ink,f.original.data[k*4+3]>=128&&!rim.has(k),a.name+' silhouette pixel '+k);
      }
    }
  }
  // Optional head and jetpack pieces share the scanlines of the complete body.
  const animations=new Map(sp.animations.map(a=>[a.name,a]));
  const topsOf=(frame,dy=0)=>frame?.parts.map(part=>32+dy+part.dy)??[];
  for(const body of new Set([...Object.values(ANIMS),...poseNames])){
    for(const [i,frame] of (animations.get(body)?.frames??[]).entries())for(const [jet,,dy] of jetpacks){
      const whole=topsOf(frame);
      const offers=[animations.get(body+'Head')?.frames[i],animations.get(wearName(jet)).frames[0]]
        .map((part,index)=>({priority:ACTOR,tops:topsOf(part,index?dy:0)}));
      for(const turn of [0,1]){
        const admitted=blinkOrder(whole,offers,turn);
        assert(scanlinePeak(whole.concat(...[...admitted].map(offer=>offer.tops)))<=8,`${body}-${i} with ${jet}, turn ${turn}`);
        if(scanlinePeak(whole.concat(...offers.map(offer=>offer.tops)))<=8)
          assert.equal(admitted.size,offers.length,`${body}-${i} optional pieces fit with ${jet}`);
      }
    }
  }
  if(name==='temple'||name==='olmec'){
    if(name==='temple'){
      const wave=sp.animations.find(a=>a.name==='sPsychicWaveP');
      assert.equal(pal[22],0x24,'purple sceptre wave ink');
      for(const [i,f] of wave.frames.entries()){
        const coloured=f.original.data.some((v,j)=>j%4===0&&f.original.data[j+3]>=128&&v!==f.original.data[j+1]);
        assert(f.parts.every(p=>(p.attr&3)===(coloured?1:2)),'sceptre wave colour '+i);
      }
    }
    // Brick inks follow the source shades everywhere, including the highlights.
    const stone={'000000':0,'261410':0,'272018':0,'493c2f':1,'70674e':2,ad9b68:3,'182808':1,'406618':2,c1b58e:2};
    assert.deepEqual([...pal.subarray(0,4)],name==='temple'?[0x0f,0x07,0x18,0x37]:[0x0f,0x07,0x18,0x3d]);
    for(const [n,id] of Object.entries(bg.names))if(/^sTemple(?!Gold)/.test(n)){
      const l=bg.looks[id];
      assert.equal(l.pal,0,n+' brick palette');
      for(const [i,ink] of l.p.entries()){
        const source=l.original.data.subarray(i*4,i*4+3).toString('hex');
        assert.equal(ink,stone[source],n+' brick ink '+i);
      }
    }
    for(const a of sp.animations.filter(a=>/^sMagma/.test(a.name))){
      assert.equal(a.pal,0,a.name+' orange fire palette');
      for(const f of a.frames)for(const part of f.parts)assert.equal(part.attr&3,0,a.name+' orange fire piece palette');
    }
  }
  const forms=file('look-forms.bin');assert.equal(forms.length,bg.forms.length*5);assert.deepEqual(forms,Buffer.from(bg.forms.flat()));for(const form of bg.forms)assert(form[4]%64*4096<chr.length);
  const base=sprites(src,false,name==='ice',name==='ice'||name==='temple',areas[name].number,(bg.sourceLooks??bg.looks)[bg.names.sBlock]);
  const layoutData=JSON.parse(file('area-layout.json'));
  for(const [n,m] of Object.entries(base.meta)){
    if(!sp.meta[n]&&name==='olmec'){assert(layoutData.omittedCommon.includes(n));continue;}
    assert.deepEqual(sp.meta[n],m,`${n}: common sprite ID and appearance changed`);
  }
  // Art sheets are decoded above. The linker repacks them into two common
  // gameplay pages, the area's creatures, and two hero pages.
  assert.equal(sp.pages.length,layoutData.sharedFramePages+layoutData.extraFramePages);
  const area=areaBanks[areas[name].number];
  assert.equal(layoutData.prgFrameBankCount,8);
  assert.equal(layoutData.prgFrameBankCount,area.frameCount);
  assert.equal(layoutData.prgFrameBankStart,area.frameFirst);
  const runtimeBanks=[area.frameFirst,area.frameFirst+1,area.frameFirst+2,heroFrameBanks[area.area],damselFrameBanks[area.area]];
  assert.equal(new Set(runtimeBanks).size,runtimeBanks.length,name+' distinct runtime frame banks');
  for(const bank of runtimeBanks)assert(bank>=area.frameFirst&&bank<area.frameFirst+area.frameCount,name+' runtime frame bank '+bank);
  if(bg.city){
    const {first,tiles,attrs,preview}=bg.city;
    assert.deepEqual(file('city-xoc.bin'),Buffer.concat([Buffer.from([first]),tiles,attrs]));
    assert.deepEqual(file('city-pal.bin').subarray(0,16),Buffer.from(CITY_PALETTES.flat()));
    for(let i=0;i<tiles.length;i++){
      const q=i%4,col=(i>>2)%5,row=(i>>2)/5|0;
      const x=col*16+q%2*8,y=row*16+(q>>1)*8,bank=attrs[i]&63,palette=CITY_PALETTES[attrs[i]>>6];
      assert(tiles[i]<255);
      for(let Y=0;Y<8;Y++)for(let X=0;X<8;X++){
        const v=pixel(chr,bank*4096+tiles[i]*16,X,Y),at=((y+Y)*80+x+X)*4;
        assert.deepEqual([...preview.data.subarray(at,at+3)],rgbOf(palette[v]));
      }
    }
  }
  if(boss){
    assert.deepEqual([...pal.subarray(4,12)],[0x0f,0x17,0x28,0x38,0x0f,0x07,0x18,0x28]);
    assert.equal(sp.meta.sOlmecJewel.palette,3);
    const bchr=file('boss/olmec.chr'),maps=file('boss/olmec-maps.bin'),packed=file('boss/olmec-maps-packed.bin'),pm=boss.metadata.packedMap;
    assert.equal(boss.metadata.bodyPhases,32);assert(boss.metadata.movingMapBytes<=5120);assert(bchr.length<=41472);assert(layoutData.bossBytes<=9*4096);
    const spill=layoutData.bossSpill;
    if(spill){
      const first=spill.bank*4096+spill.firstTile*16;
      assert(spill.firstTile+spill.tileCount<=255);
      assert.equal(spill.tileCount,boss.metadata.tiles-spill.fromBank*255);
      assert.deepEqual(chr.subarray(first,first+spill.tileCount*16),bchr.subarray(spill.fromBank*4096,spill.fromBank*4096+spill.tileCount*16));
      for(let i=0;i<256;i++)if((looks[1024+i]&63)===spill.bank)
        for(let q=0;q<4;q++)assert(looks[q*256+i]<spill.firstTile,'room LOOK shares boss overflow');
    }
    assert.deepEqual(bchr,boss.chr);assert.deepEqual(maps,boss.map);assert(packed.length<=5120);assert.equal(packed.length,pm.bytes);
    for(let i=0;i<pm.entries;i++){
      assert.equal(packed[pm.tileOffset+i],maps[2*i]);
      const index=(packed[pm.exramIndexOffset+(i>>1)]>>((i&1)*4))&15;
      assert.equal(packed[index],maps[2*i+1]);
    }
    for(const phase of boss.metadata.phases){
      assert.equal(phase.length,phase.cols*phase.rows*2);
      for(let i=phase.offset;i<phase.offset+phase.length;i+=2){
        const tile=maps[i],bank=maps[i+1]&63;assert(tile<255);assert(bank*4096<bchr.length);
        if(phase.name!=='body')continue;
        const cell=(i-phase.offset)/2,x0=cell%phase.cols*8-phase.xPhase,y0=Math.floor(cell/phase.cols)*8-phase.yPhase;
        for(let y=0;y<8;y++)for(let x=0;x<8;x++){
          const X=x0+x,Y=y0+y,expected=X>=0&&Y>=0&&X<boss.bodyWidth&&Y<boss.bodyHeight?boss.bodyIndices[Y*boss.bodyWidth+X]:0;
          assert.equal(pixel(bchr,bank*4096+tile*16,x,y),expected);
        }
      }
    }
  }
  const expected=base.palettes.map(p=>p.slice());if(name==='olmec')expected[2][3]=0x30;if(name==='ice')expected[2]=[15,15,0x21,0x30];if(name==='temple'){expected[1][2]=0x24;expected[2]=[15,15,0x2d,0x30];}
  assert.deepEqual(pal.subarray(16),Buffer.from(expected.flat()));
  const water=bg.timings.sWaterTop,lava=bg.timings.sLavaTop;if(water)assert(new Set(water.steps.map(x=>x[0])).size>1);if(lava)assert(lava.steps.length>=7);
  console.log(`Verified ${bg.looks.length} LOOKs, ${frames} source frames through both formats, ${legacyOnly} legacy-only frames, ${alternates} alternatives, ${states} timing records; ${files(repeat).length} files byte-identical. Common sprite IDs preserved; area palette matches specification.`);
}
if(require.main===module)check(...process.argv.slice(2));
module.exports={check};
