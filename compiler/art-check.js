const assert=require('assert/strict');
const fs=require('fs');
const path=require('path');
const {source}=require('./art-images');
const {background,BG}=require('./tiles-mines');
const {ordinary,variants}=require('./mine-colours');
const {WALL_SPRITES}=require('./art-wall');
const {gather,sprites}=require('./sprites-mines');
const {hud,screens}=require('./art-screens');
const {rgbOf}=require('./art-colour');
const {selectBanks}=require('./art-banks');
const {restSprites}=require('./art-rest');
const {tables,litAt}=require('./art-lighting');
const {creatureStates,expected:creatureStatus}=require('./art-creatures');
function pixel(chr,at,x,y){return ((chr[at+y]>>(7-x))&1)|(((chr[at+8+y]>>(7-x))&1)<<1);}
// Keep the palette number with each accent pixel. Index 1 from the red
// scarf palette is different from index 1 in the lamp and boot palette.
function basicHeadPixels(original,ice=false,ox=8,oy=8){
  const out=Buffer.alloc(original.w*original.h);
  for(let i=0;i<out.length;i++){
    const at=i*4;
    if(original.data[at+3]<128)continue;
    const color=original.data.readUIntBE(at,3);
    const x=i%original.w,y=Math.floor(i/original.w);
    if(color===0xed1c24||color===0xff0000)out[i]=(3<<2)|1;
    else if(x>=ox-4&&x<ox+4){
      if(y>=oy+4&&(color===0x120a08||color===0x261410))out[i]=(2<<2)|1;
      else if(color===0xffffff)out[i]=(2<<2)|3;
      else if(color===0x4b4b4b)out[i]=(2<<2)|(ice?1:2);
      else if(color===0x737373)out[i]=(2<<2)|(ice?3:2);
    }
  }
  return out;
}
function verify(root,out){
  const src=source(root),bg=background(src,true),block=bg.looks[bg.names.sBlock];
  const sp=sprites(src,true,false,false,0,block),legacy=gather(src,false,false,0,ordinary.slice(4),block,true);
  const file=n=>fs.readFileSync(path.join(out,n));
  const legacyByName=new Map(legacy.animations.map(a=>[a.name,a]));
  assert.deepEqual(file('pal-levels.bin'),variants);
  const ghostVariants=Buffer.from(variants);
  for(let i=27;i<ghostVariants.length;i+=32){assert.equal(ghostVariants[i],0x37);ghostVariants[i]=0x30;}
  assert.deepEqual(file('pal-levels-ghost.bin'),ghostVariants);
  const looks=file('looks.bin'),chr=file('chr.bin');assert.equal(looks.length,1280);assert.equal(chr.length%4096,0);assert.equal(file('pal.bin').length,32);
  for(const l of bg.looks.filter(Boolean)){const bank=looks[1024+l.id]&63,pal=looks[1024+l.id]>>6;assert.equal(pal,l.pal);for(let y=0;y<16;y++)for(let x=0;x<16;x++){const q=(y>>3)*2+(x>>3),tile=looks[q*256+l.id];assert.equal(pixel(chr,bank*4096+tile*16,x%8,y%8),l.p[y*16+x]);}}
  const darkPal=file('dark-pal.bin'),darkLooks=file('dark-looks.bin');
  assert.equal(darkPal.length,32);assert(darkPal.subarray(12,16).every(c=>c===15));
  for(const [normal,name] of [[file('pal.bin'),'pal-ghost.bin'],[darkPal,'dark-pal-ghost.bin']]){const expected=Buffer.from(normal);assert.equal(expected[27],0x37);expected[27]=0x30;assert.deepEqual(file(name),expected);}
  for(const l of bg.looks.filter(Boolean)){const old=looks[1024+l.id];assert.equal(darkLooks[1024+l.id],old>>6===3?(old&63)|128:old);}
  const lighting=tables(bg,file('pal.bin')),unlit=file('dark-form.bin'),lit=file('dark-lit-form.bin');
  assert.deepEqual(unlit,lighting.unlit);assert.deepEqual(lit,lighting.lit);assert.deepEqual(darkLooks,lighting.darkLooks);assert.deepEqual(darkPal,lighting.darkPal);
  assert.equal(unlit.length,256);assert.equal(lit.length,256);assert.equal(darkPal[9],file('pal.bin')[13]);
  for(let i=0;i<256;i++){assert.equal(unlit[i],(looks[1024+i]&63)|192);assert.equal(lit[i],darkLooks[1024+i]);}
  const blackTile=file('dark-tile.bin');assert.deepEqual(blackTile,lighting.blackTile);assert.deepEqual([...blackTile],[255]);
  for(let bank=0;bank<chr.length/4096;bank++)assert(chr.subarray(bank*4096+blackTile[0]*16,(bank+1)*4096).every(b=>b===0));
  for(let i=0;i<16;i+=4)assert.equal(file('pal.bin')[i],15);
  for(const l of bg.looks.filter(Boolean))assert(l.ids.every(t=>t!==blackTile[0]));
  assert.deepEqual(JSON.parse(file('lighting.json')),lighting.metadata);
  assert(litAt(4,4,[{x:4,y:4,radius:8}]));assert(litAt(12,4,[{x:4,y:4,radius:8}]));assert(!litAt(12,12,[{x:4,y:4,radius:8}]));
  const darkPreview=JSON.parse(file('dark-preview.json'));assert.equal(darkPreview.places.length,3);
  for(const p of darkPreview.places){assert(p.radius>=32&&p.radius<=96);assert.equal(p.lights.at(-1).radius,p.radius);}
  const ladder=['sLadder','sLadderTop'].map(n=>bg.looks[bg.names[n]]);
  assert.equal(ladder[0].pal,ladder[1].pal);
  for(const l of ladder)for(let i=0;i<256;i++){
    const [r,g,b,a]=l.original.data.subarray(i*4,i*4+4);
    if(a>=128&&r===g&&r===b&&[64,128,192,255].includes(r))assert.equal(l.p[i],r<192?2:3);
  }
  const rest=restSprites(src,sp),restDisk=JSON.parse(file('rest-sprites.json'));
  assert.deepEqual(file('rest-sprites.bin'),rest.table);assert.deepEqual(restDisk,{entries:rest.entries,fitting:rest.fitting,rule:rest.rule});
  assert.deepEqual(rest.entries.map(e=>e.name),['emeraldBig','skull','goldIdol','giantTikiHead','kaliHead','bow','capePickup','chestCorner','teleporterCenter','emeraldBigCenter','crystalSkull']);
  for(const e of rest.entries){assert.equal(e.page,sp.meta[e.sprite].page);assert.equal(e.frame,sp.meta[e.sprite].frames[0]);if(e.type!==null){assert.equal(rest.table[e.type],e.page);assert.equal(rest.table[256+e.type],e.frame);}}
  for(const e of rest.fitting){assert(e.bounds[0]>=0&&e.bounds[1]>=0&&e.bounds[2]<16&&e.bounds[3]<16);assert.equal(rest.table[e.type],255);}
  console.log('Verified 256 lit/unlit ExRAM forms, three light positions, matching ladder rungs and all mandatory resting sprites.');
  for(const [name,pal,body] of [['sRuby',0,2],['sRubyBig',0,2],['sSapphire',2,1],['sSapphireBig',2,1]]){
    const l=bg.looks[bg.names[name]];assert.equal(l.pal,pal);assert(l.p.includes(body),name);
  }
  for(const [name,pal,body,color] of [['sRuby',3,1,22],['sRubyBig',3,1,22],['sSapphire',1,1,0x0C],['sSapphireBig',1,1,0x0C],['sEmerald',1,2,9],['sEmeraldBig',1,2,9]]){
    const a=sp.animations.find(a=>a.name===name);assert.equal(a.pal,pal);assert(a.frames[0].p.includes(body),name);assert.equal(sp.palettes[pal][body],color);
  }
  assert.equal(sp.palettes[1][1],bg.palettes[3][1],'wall sprite ink');
  for(const a of sp.animations.filter(a=>WALL_SPRITES.test(a.name))){
    assert.equal(a.pal,1,a.name);
    for(const f of a.frames)assert(f.p.every(v=>v<=1),a.name+' too bright');
  }
  // Small gameplay-critical sprites need their highlights even on black.
  const thin=sp.animations.filter(a=>/^(sWhip|s(?:Bomb)?Arrow(?:Left|Right)$|sBullet$|sRopeEnd$)/.test(a.name));
  for(const a of thin){
    const pal=/^sBombArrow/.test(a.name)?3:a.name==='sBullet'?2:0;
    assert.equal(a.pal,pal,a.name);
    for(const f of a.frames){
      assert(f.p.includes(2),a.name);if(/Arrow|Bullet/.test(a.name))assert(f.p.includes(3),a.name);
      for(let i=0;i<f.p.length;i++)assert.equal(Boolean(f.p[i]),f.original.data[i*4+3]>=128,`${a.name} pixel ${i}`);
    }
    if(a.name.startsWith('sWhip'))assert.equal(a.frames[0].p.filter(p=>p===2).length,a.name.includes('Pre')?21:13);
    if(a.name.startsWith('sBombArrow'))assert(!a.frames[0].p.equals(a.frames[1].p),`${a.name} flashing fuse`);
  }
  console.log('Verified whip highlights, arrow and bullet contrast, and unchanged opaque projectile shapes.');
  const physical=file('sprite-banks.bin'),bankFrames=JSON.parse(file('sprite-bank-frames.json')),alternates=JSON.parse(file('sprite-bank-alternates.json'));
  const diskMeta=JSON.parse(file('sprites.json'));assert.deepEqual(diskMeta,sp.meta);
  const creatureDisk=JSON.parse(file('creature-states.json'));assert.deepEqual(creatureDisk,creatureStates(sp));
  let creatureStatesChecked=0,variantsChecked=0;
  for(const [name,entry] of Object.entries(creatureDisk.objects)){
    assert.deepEqual(Object.keys(entry.states).map(Number),creatureStatus[name]);
    for(const r of Object.values(entry.states)){
      assert(r.variants.length);creatureStatesChecked++;
      for(const variant of r.variants)for(const a of [variant.left,variant.right].filter(v=>typeof v==='object')){
        const suffix=a.page?'-'+a.page:'',an=file('anims'+suffix+'.bin'),offset=1+6*a.animation;
        assert(a.animation<an[0]);assert.equal(an[offset],a.type);assert.equal(an[offset+1],a.action);assert.equal(an[offset+2],a.frames.length);assert.equal(an[offset+3]&1,Number(a.loop));
        const start=an.readUInt16LE(offset+4);assert.deepEqual([...an.subarray(start,start+2*a.frames.length)],a.frames.flat());variantsChecked++;
      }
    }
  }
  console.log(`Verified black tile $FF in every CHR bank, gem palettes and ${creatureStatesChecked} creature statuses (${variantsChecked} directional animation references).`);
  const bankUsage=JSON.parse(file('sprite-bank-usage.json')),bankCoverage=bankUsage.banks.map(()=>new Set());
  let alternateCount=0,timingCount=0,timingSteps=0;
  assert.equal(physical.length%1024,0);
  let checked=0,maxHero=0,maxAll=0;
  for(const a of sp.animations){
    const meta=sp.meta[a.name],suffix=meta.page?'-'+meta.page:'',sc=file('schr'+suffix+'.bin'),fr=file('frames'+suffix+'.bin'),an=file('anims'+suffix+'.bin');
    assert.equal(sc.length,8192);
    for(const t of a.timing){
      const state=meta.states[t.name],aa=1+state.animation*6;assert(state.animation<an[0]);
      assert.equal(an[aa],meta.type);assert.equal(an[aa+1],state.action);assert.equal(an[aa+2],t.steps.length);assert.equal(an[aa+3]&1,Number(t.loop));
      const steps=an.readUInt16LE(aa+4);assert(steps+t.steps.length*2<=an.length);
      for(const [i,[sourceFrame,duration]] of t.steps.entries()){
        assert.equal(an[steps+2*i],meta.frames[sourceFrame]);assert.equal(an[steps+2*i+1],duration);assert(duration>0&&duration%2===0);timingSteps++;
      }
      timingCount++;
    }
    for(let i=0;i<a.frames.length;i++){
      const f=a.frames[i],old=legacyByName.get(a.name).frames[i],id=meta.frames[i];assert(id<fr[0]);
      const off=fr.readUInt16LE(1+2*id),n=fr[off];assert.equal(n,old.parts.length);
      const head=a.variant==='BASIC_HEAD',expected=head?basicHeadPixels(f.original,false,a.ox,a.oy):null;
      const result=Buffer.alloc(f.p.length),lines=new Map();
      for(let j=0;j<n;j++){
        const k=off+1+j*4,dy=fr.readInt8(k),dx=fr.readInt8(k+3),tile=fr[k+1],attr=fr[k+2],base=(tile&1)*4096+(tile&254)*16;
        assert.equal(attr,old.parts[j].attr);
        for(let y=0;y<16;y++){
          lines.set(y+dy,(lines.get(y+dy)||0)+1);
          for(let x=0;x<8;x++){
            const py=attr&128?15-y:y,px=attr&64?7-x:x,v=pixel(sc,base+(py>>3)*16,px,py%8);
            const X=dx+a.ox+x,Y=dy+a.oy+y;
            if(v){assert(X>=0&&X<f.original.w&&Y>=0&&Y<f.original.h);result[Y*f.original.w+X]=head?((attr&3)<<2)|v:v;}
          }
        }
      }
      assert.deepEqual(result,expected??old.p,`legacy ${a.name}-${i}`);const max=Math.max(0,...lines.values());assert.equal(max,old.max);maxAll=Math.max(maxAll,f.max);if(a.group==='hero'){assert(max<=3);maxHero=Math.max(maxHero,max);}
      const bankFrame=bankFrames[a.name][i];assert.equal(bankFrame.length,f.parts.length);assert(new Set(bankFrame.map(t=>t[1])).size<=1);
      const streamed=Buffer.alloc(f.p.length);
      for(const [j,[dy,bank,pair,attr,dx]] of bankFrame.entries()){
        assert.equal(attr,f.parts[j].attr);
        assert(bank>=0&&bank*1024<physical.length&&pair>=0&&pair<32);bankCoverage[bank].add(pair);
        for(let y=0;y<16;y++)for(let x=0;x<8;x++){
          const py=attr&128?15-y:y,px=attr&64?7-x:x,v=pixel(physical,bank*1024+pair*32+(py>>3)*16,px,py%8);
          const X=dx+a.ox+x,Y=dy+a.oy+y;
          if(v){assert(X>=0&&X<f.original.w&&Y>=0&&Y<f.original.h);streamed[Y*f.original.w+X]=head?((attr&3)<<2)|v:v;}
        }
      }
      assert.deepEqual(streamed,expected??f.p,`bank frame ${a.name}-${i}`);
      // The Damsel is drawn without her dark outer outline; exactly those pixels are clear.
      const rim=a.group==='hero'&&a.name.startsWith('sPoseDAMSEL')?require('./art-damsel').damselOutline(f.original).rim:null;
      if(a.group==='hero')for(let k=0;k<streamed.length;k++){
        if(f.original.data[k*4+3]>=128)assert.equal(!!streamed[k],!rim?.has(k),'opaque source pixel '+a.name+'-'+i+': '+k);
      }
      for(const alt of alternates[a.name][i]){
        assert.equal(alt.pairs.length,bankFrame.length);assert(alt.bank>=0&&alt.bank*1024<physical.length);
        for(let j=0;j<alt.pairs.length;j++){
          assert(alt.pairs[j]>=0&&alt.pairs[j]<32);bankCoverage[alt.bank].add(alt.pairs[j]);
          const from=bankFrame[j][1]*1024+bankFrame[j][2]*32,to=alt.bank*1024+alt.pairs[j]*32;
          assert(physical.subarray(from,from+32).equals(physical.subarray(to,to+32)));
        }
        alternateCount++;
      }
      checked++;
    }
  }
  // Every bank may hold the Damsel's eye dot, which is drawn as a sprite of its own. Only that exact picture counts.
  const eye=require('./art-damsel').DAMSEL_EYE_PATTERN;assert.equal(eye.length,128);
  for(const b of bankUsage.banks)for(let pair=0;pair<b.pairs;pair++){
    const at=b.id*1024+pair*32;if(eye.every((v,i)=>pixel(physical,at+(i>>6)*16,i&7,(i>>3)&7)===v))bankCoverage[b.id].add(pair);
  }
  for(const b of bankUsage.banks)assert.equal(bankCoverage[b.id].size,b.pairs,`unused pair in physical bank ${b.id}`);
  const time=(name,state='default')=>sp.meta[name].states[state].steps.map(s=>s[1]);
  assert.deepEqual(time('sSnakeWalkL'),[6,4,6,4]);assert.deepEqual(time('sSnakeWalkL','stationary'),[10,10,10,10]);
  assert.deepEqual(time('sBombArmed'),[10,10]);assert.deepEqual(time('sBombArmed','fuseUrgent'),[2,2]);
  assert.equal(time('sExplosion').reduce((n,d)=>n+d,0),26);assert.equal(time('sGhostDisappear').reduce((n,d)=>n+d,0),140);
  assert.deepEqual(time('sAttackLeft'),[4,...Array(10).fill(2)]);assert.equal(time('sRunLeft','fast').reduce((n,d)=>n+d,0),12);
  assert.deepEqual(sp.meta.sBowRight.states.draw3.steps,[[3,2]]);
  console.log(`Verified ${timingCount} SANI state records, ${timingSteps} timed steps and source-rate examples.`);
  const hero=sp.animations.filter(a=>a.group==='hero'&&!a.variant),run=hero.find(a=>a.name==='sRunLeft');
  assert.equal(hero.reduce((n,a)=>n+a.frames.length,0),147);
  const {digits}=require('./art-overrides');
  const stand=digits('sStandLeft-0',16,16);
  assert.deepEqual(stand,digits('hero-stand-b',16,16));
  for(const a of hero)for(const [i,f] of a.frames.entries())assert(digits(a.name+'-'+i,f.original.w,f.original.h));
  const offsets=[[0,0],[-1,1],[0,2],[0,0],[-1,1],[0,1]];
  run.frames.forEach((f,i)=>{const raw=digits('sRunLeft-'+i,16,16),[dx,dy]=offsets[i];for(let y=0;y<9;y++)for(let x=0;x<16;x++){const X=x+dx;if(X>=0&&X<16)assert.equal(raw[(y+dy)*16+X],stand[y*16+x],`Run head frame ${i}`);}});
  console.log('147 hero overrides present; all six running heads match the standing head at their bob offsets.');
  const h=hud(src,true),screenData=screens(src,background(src),sp,h),hudChr=file('hud.bin');assert.equal(hudChr.length,4096);assert.deepEqual(hudChr,h.chr);
  const sharedHud=hud(src).chr, additional=h.icons.sMineBombIcon.tiles;
  for(const tile of additional)assert(sharedHud.subarray(tile*16,tile*16+16).every(b=>b===0));
  const originalHud=Buffer.from(hudChr);
  for(const tile of additional)originalHud.fill(0,tile*16,tile*16+16);
  assert.deepEqual(originalHud,sharedHud,'only the new mine bomb tiles change the shared HUD pack');

  for(const l of bg.excluded)for(let p=0;p<5;p++)assert.equal(looks[p*256+l.id],0);
  for(const a of sp.excluded.filter(a=>a.first===undefined))assert(!diskMeta[a.name]);
  const scope=JSON.parse(file('mine-inventory.json'));
  assert.equal(scope.sprites.length,src.index.sprites.length);
  for(const entry of scope.sprites){const all=[...entry.retained.map(f=>f.frame),...entry.omitted].sort((a,b)=>a-b);assert.deepEqual(all,Array.from({length:entry.sourceFrames},(_,i)=>i));}
  const lookTiming=JSON.parse(file('look-timing.json'));assert.deepEqual(lookTiming.sLamp.steps.map(s=>s[1]),[4,4,4]);assert.deepEqual(lookTiming.sFlareCrate.steps.map(s=>s[1]),[10,10,10]);
  for(const t of Object.values(lookTiming))for(const [id,duration] of t.steps){assert(bg.looks[id]);assert(duration>0&&duration%2===0);}
  console.log(`All ${bankCoverage.length} physical sprite banks contain referenced pairs; source frame inventory covers all ${scope.summary.sourceFrames} frames.`);
  for(let i=0;i<64;i++)for(let y=0;y<8;y++)for(let x=0;x<8;x++)assert.equal(pixel(hudChr,(i+32)*16,x,y),h.glyphs[i][y*8+x]);
  for(const [name,sc] of Object.entries(screenData)){
    const chr=file(name+'.chr'),nam=file(name+'.nam'),ex=file(name+'.exram');assert.equal(nam.length,960);assert.equal(ex.length,960);
    for(let y=0;y<240;y++)for(let x=0;x<256;x++){
      const i=(y>>3)*32+(x>>3),bank=ex[i]&63,pal=ex[i]>>6;assert(bank*4096<chr.length);
      const v=pixel(chr,bank*4096+nam[i]*16,x%8,y%8),rgb=rgbOf(BG[pal][v]);
      assert.deepEqual(rgb,Array.from(sc.preview.data.subarray((y*256+x)*4,(y*256+x)*4+3)));
    }
  }
  const groups=[['sRunLeft','sAttackLeft','sClimbUp3','sStunL'],['sSnakeWalkL','sBatLeft','sSpiderFlip'],['sSkeletonWalkLeft','sSkeletonCreateL','sSkeletonCreateR'],['sCavemanRunLeft','sCavemanStunL','sCavemanHeldL'],['sShopRunLeft','sShopThrowL','sShopStunL'],['sDamselRunL','sDamselYellL','sDamselStunL'],['sGiantSpider','sGiantSpiderSquirt','sGiantSpiderFlip'],['sGhostLeft','sGhostTurnRight','sGhostDisappear'],['sBomb','sExplosion','sBloodTrail'],['sShotgunLeft','sMacheteRight','sMattockRight']];
  let rng=123456789,maxSlots=0,overflow=0;
  const random=n=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng%n;};
  for(let i=0;i<1000;i++){
    const requests=groups.map(g=>{const n=g[random(g.length)];return [n,random(bankFrames[n].length)];});
    const selected=selectBanks(requests,bankFrames,alternates);maxSlots=Math.max(maxSlots,selected.length);if(selected.length>8)overflow++;
  }
  assert.equal(overflow,0,'Crowded mixed scene bank residency');
  console.log(`1,000 mixed-state scenes: ${overflow} above eight slots, max ${maxSlots}. Verified ${alternateCount} alternate bank references.`);
  console.log('Decoded 64 HUD glyphs, 4 full-screen nametables and all physical bank frames exactly.');
  console.log(`Decoded ${bg.looks.filter(Boolean).length} background looks and ${checked} sprite frames exactly; max hero ${maxHero}, overall ${maxAll} sprites/line.`);
}
if(require.main===module)verify(...process.argv.slice(2));
module.exports={verify,basicHeadPixels};
