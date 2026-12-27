const assert=require('assert/strict');
const fs=require('fs');
const path=require('path');
const {source}=require('./art-images');
const {background}=require('./tiles-mines');
const {sprites}=require('./sprites-mines');
const {streamBanks}=require('./art-banks');
const {windows,planWindows,tileFor,slotFor,pairFor}=require('./art-windows');
const {overlayRope}=require('./art-ropes');
const {basicHeadPixels}=require('./art-check');
function pixel(chr,at,x,y){return ((chr[at+y]>>(7-x))&1)|(((chr[at+8+y]>>(7-x))&1)<<1);}
function verify(root,out){
  const src=source(root),bg=background(src,true),sp=sprites(src,true,false,false,0,bg.looks[bg.names.sBlock]),stream=streamBanks(sp),w=windows(sp,stream),rope=overlayRope(src,bg),dir=path.join(out,'window');
  const file=n=>fs.readFileSync(path.join(dir,n)),json=n=>JSON.parse(file(n)),suffix=i=>i?'-'+i:'';
  const layout=json('sprite-window-layout.json'),colors=json('sprites.json'),alternates=json('frame-alternates.json');
  assert.deepEqual(colors,sp.meta);assert.deepEqual(layout,w.layout);assert.deepEqual(json('sprite-window-inventory.json'),w.inventory);
  const physical=Buffer.concat(Array.from({length:layout.chunkCount},(_,i)=>file('schr'+suffix(i)+'.bin')));
  assert.deepEqual(physical.subarray(0,w.bytes.length),w.bytes);assert(physical.subarray(w.bytes.length).every(c=>c===0));
  const pages=w.pages.map((records,i)=>{
    const s=suffix(i),frames=file('frames'+s+'.bin'),banks=file('frame-banks'+s+'.bin'),slots=file('frame-slots'+s+'.bin'),masks=file('frame-masks'+s+'.bin'),choices=file('frame-alternates'+s+'.bin');
    assert.equal(frames[0],records.length);assert.equal(banks.length,records.length);assert.equal(slots.length,records.length);assert.equal(masks.length,records.length);
    assert.deepEqual(file('anims'+s+'.bin'),sp.pages[i].anims);
    assert.equal(choices[0],records.length);
    for(let j=0;j<records.length;j++){
      const at=choices.readUInt16LE(1+2*j),n=choices[at];assert.equal(n,alternates[i][j].length);
      const count=records[j].record[0];
      for(let k=0;k<n;k++){
        const base=at+1+k*(1+count),a=alternates[i][j][k];assert.equal(choices[base],a.bank);assert.deepEqual([...choices.subarray(base+1,base+1+count)],a.pairs);
      }
    }
    return {frames,banks,slots,masks};
  });
  let checked=0,altChecked=0,staticCount=0,heroCount=0,maxParts=0;
  for(const a of sp.animations)for(const [i,f] of a.frames.entries()){
    const m=colors[a.name],id=m.frames[i],page=pages[m.page],at=page.frames.readUInt16LE(1+2*id),n=page.frames[at];
    assert.equal(n,f.parts.length);maxParts=Math.max(maxParts,n);
    const mask=page.masks[id],bank=page.banks[id],slot=page.slots[id],mapping=layout.initialBanks.slice();
    const usesHeroSlot=a.group==='hero'||a.group==='heroHead'&&n>0;
    if(usesHeroSlot){assert.equal(slot,0);assert.equal(mask,0);heroCount++;}else if(bank===255){assert.equal(slot,255);staticCount++;}else assert.equal(slot,layout.flexSlots[0]);
    if(bank!==255){assert(bank<layout.bankCount);mapping[slot]=bank;}
    const head=a.variant==='BASIC_HEAD';
    const expected=head?basicHeadPixels(f.original,false,a.ox,a.oy):f.p;
    function draw(map,alternative,altSlot){
      const pixels=Buffer.alloc(expected.length);
      for(let j=0;j<n;j++){
        const b=at+1+j*4,dy=page.frames.readInt8(b),dx=page.frames.readInt8(b+3),tile=alternative?tileFor(altSlot,alternative.pairs[j]):page.frames[b+1],attr=page.frames[b+2];
        assert.equal(attr,f.parts[j].attr);assert.equal(dx,f.parts[j].dx);assert.equal(dy,f.parts[j].dy);
        const bank=map[slotFor(tile)],base=bank*1024+pairFor(tile)*32;
        if(!alternative&&page.banks[id]===255)assert(mask&(1<<slotFor(tile)));
        for(let y=0;y<16;y++)for(let x=0;x<8;x++){
          const py=attr&128?15-y:y,px=attr&64?7-x:x,v=pixel(physical,base+(py>>3)*16,px,py%8),X=dx+a.ox+x,Y=dy+a.oy+y;
          if(v){assert(X>=0&&X<f.original.w&&Y>=0&&Y<f.original.h);pixels[Y*f.original.w+X]=head?((attr&3)<<2)|v:v;}
        }
      }
      assert.deepEqual(pixels,expected,`${a.name}-${i}`);
    }
    draw(mapping);checked++;
    for(const alt of alternates[m.page][id]){
      assert(alt.bank<layout.bankCount&&alt.pairs.length===n);const map=layout.initialBanks.slice(),s=usesHeroSlot?0:7;map[s]=alt.bank;
      draw(map,alt,s);altChecked++;
    }
  }
  assert.deepEqual(file('rope-overlay.bin'),rope.table);assert.deepEqual(file('rope-overlay.chr'),rope.chr);assert.deepEqual(json('rope-overlay.json'),rope.metadata);
  for(const t of rope.preview)for(let y=0;y<8;y++)for(let x=0;x<8;x++)assert.equal(pixel(rope.chr,t.id*16,x,y),t.cell[y*8+x]);
  assert(rope.chr.subarray(255*16).every(c=>c===0));
  for(const l of bg.looks.filter(Boolean))if(l.name==='blank'||/^bgCave_/.test(l.name))for(let q=0;q<12;q++)assert.notEqual(rope.table[q*256+l.id],255);
  // The three OAM poses and the backdrop overlay must use the same source
  // shade indices, with the brown/orange hero palette on the sprite side.
  for(const [i,name] of rope.metadata.parts.entries()){
    const a=sp.animations.find(a=>a.name===name),f=a.frames[0],left=8-a.ox-(name==='sRope'?8:0);
    assert.equal(a.pal,0);
    for(let y=0;y<f.original.h;y++)for(let x=0;x<f.original.w;x++)if(f.original.data[(y*f.original.w+x)*4+3]>=128)assert.equal(f.p[y*f.original.w+x],rope.parts[i].p[y*16+left+x]);
  }
  const d=json('rope-double.json'),a=sp.animations.find(a=>a.name==='sRope'),f=a.frames[0],base=slotFor(d.tile)*1024+pairFor(d.tile)*32;
  for(let y=0;y<16;y++)for(let x=0;x<8;x++)assert.equal(pixel(physical,base+(y>>3)*16,x,y%8),f.p[(y%8)*f.original.w+x+8]);
  assert.equal(d.attr&3,a.pal);assert.equal(d.dx,-4);assert.equal(d.dy,-4);
  console.log(`Decoded ${checked} source frames (${heroCount} hero, ${staticCount} fixed), ${altChecked} alternate frame mappings, max ${maxParts} pieces. ${rope.preview.length} rope overlay tiles, doubled body verified.`);

  // Requests are (page,frame), so this also checks the existing SANI and
  // creature-state IDs can address the new records without renumbering.
  const request=(name,i)=>[sp.meta[name].page,sp.meta[name].frames[i]];
  let seed=0x9e3779b1;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  const common=[['sStandLeft','sRunLeft','sAttackLeft','sClimbUp3'],['sSnakeWalkL','sBatLeft','sSpiderFlip'],['sSkeletonWalkLeft','sSkeletonCreateL','sSkeletonCreateR'],['sCavemanRunLeft','sCavemanStunL','sCavemanHeldL'],['sShopRunLeft','sShopThrowL','sShopStunL'],['sDamselRunL','sDamselYellL','sDamselStunL'],['sGiantSpider','sGiantSpiderSquirt','sGiantSpiderFlip'],['sGhostLeft','sGhostTurnRight','sGhostDisappear'],['sBomb','sExplosion','sBloodTrail'],['sShotgunLeft','sMacheteRight','sMattockRight']];
  function exercise(groups,n){
    let max=0,repacked=0,failed=0;
    for(let i=0;i<n;i++){
      const req=groups.map(g=>{const name=g[rand(g.length)];return request(name,rand(sp.meta[name].frames.length));});
      const plan=planWindows(w,req);if(!plan){failed++;continue;}max=Math.max(max,plan.slots);repacked+=Number(plan.streamOnly);
      for(const [j,r] of req.entries()){
        const record=w.pages[r[0]][r[1]],s=plan.selected[j];
        if(s.fixed){for(let bit=0;bit<8;bit++)if(record.mask&(1<<bit))assert.equal(plan.mapping[bit],bit);}
        else{assert.equal(plan.mapping[s.slot],s.bank);assert(record.choices.some(c=>c.bank===s.bank&&JSON.stringify(c.pairs)===JSON.stringify(s.pairs)));if(record.hero)assert.equal(s.slot,0);}
      }
    }
    return {n,max,repacked,failed};
  }
  const mixed=exercise(common,1000);console.log('Mixed-state stress',JSON.stringify(mixed));assert.equal(mixed.failed,0);
  const crowded=exercise([...common,['sRope'],['sEmeraldBig','sRubyBig','sSapphireBig'],['sBombsGet','sRopeGet','sItemGet'],['sExplosion']],1000);
  console.log('Crowded artificial stress (includes both rare creatures, ghost, explosion and words)',JSON.stringify(crowded));
  const {createGenerator,loadData}=require('../reference/gen'),{things}=require('./things').romThings(false),gen=createGenerator(loadData(root,bg.names));
  const rest=new Set(JSON.parse(fs.readFileSync(path.join(out,'rest-sprites.json'))).entries.map(e=>e.type));
  const movement={snake:['sSnakeWalkL'],bat:['sBatHang','sBatLeft'],spiderHang:['sSpiderHang','sSpider','sSpiderFlip'],giantSpiderHang:['sGiantSpiderHang','sGiantSpider','sGiantSpiderSquirt'],caveman:['sCavemanLeft','sCavemanRunLeft','sCavemanStunL'],fakeBones:['sFakeBonesLeft','sSkeletonCreateL','sSkeletonWalkLeft'],scarab:['sScarab'],shopkeeper:['sShopLeft','sShopRunLeft','sShopThrowL'],damsel:['sDamselLeft','sDamselRunL','sDamselStunL']};
  const sourceName=new Map(things.filter(t=>t.object).map(t=>[t.id,/^\/\/ sprite (\S+)/.exec(fs.readFileSync(path.join(root,'objects',t.object+'.gml'),'utf8'))?.[1]]));
  const picture=name=>request(name,rand(sp.meta[name].frames.length));
  const sample={views:0,baseFailed:0,loadedFailed:0,baseMax:0,loadedMax:0,baseMaxPieces:0,loadedMaxPieces:0,baseOAMAbove64:0,loadedOAMAbove64:0,bothRare:0,loadedWithoutWordFailed:0,loadedWithoutEffectsFailed:0};
  for(let level=1;level<=4;level++)for(let i=0;i<100;i++){
    const g=gen(Math.imul(i*4+level,0x9e3779b1)>>>0,level),objects=[];
    for(let j=0;j<g.things.length&&g.things[j];j+=4){
      const [type,col,row,extra]=g.things.subarray(j,j+4),t=things[type];
      if(t.category!=='creature'&&!rest.has(type))continue;
      if(t.name.startsWith('emerald')&&g.kind[row*g.cols+col])continue;
      const candidates=movement[t.name]??[t.name==='kaliHead'?'sKaliHead'+extra:sourceName.get(type)],name=candidates[rand(candidates.length)];
      // The resting mandatory items use frame 0; only creatures vary here.
      if(sp.meta[name]){
        const frame=rand(sp.meta[name].frames.length);
        objects.push({name,x:col*16+t.dx,y:row*16+t.dy,req:request(name,t.category==='creature'?frame:0)});
      }
    }
    for(let ry=0;ry<4;ry++)for(let rx=0;rx<4;rx++){
      const x=Math.max(0,Math.min(g.cols*16-256,(1+rx*10+5)*16-128)),y=Math.max(0,Math.min(g.rows*16-208,(1+ry*8+4)*16-104));
      const visible=objects.filter(o=>o.x>=x-16&&o.x<x+256&&o.y>=y-16&&o.y<y+208),req=[picture('sRunLeft'),...visible.map(o=>o.req)];
      if(visible.some(o=>o.name.startsWith('sShop'))&&visible.some(o=>o.name.startsWith('sGiantSpider')))sample.bothRare++;
      const full=[...req,picture(['sShotgunLeft','sMacheteRight','sMattockRight','sRock'][rand(4)]),picture('sBomb')],loaded=[...full,picture('sExplosion'),picture(['sBombsGet','sRopeGet','sItemGet'][rand(3)])];
      if(level>1&&i%4===0)loaded.push(picture('sGhostLeft'));
      const pieces=r=>r.reduce((sum,[p,f])=>sum+w.pages[p][f].record[0],0);
      const basePieces=pieces(req),loadedPieces=pieces(loaded)+10; // full 16-segment rope, two caps, doubled body
      sample.views++;sample.baseMaxPieces=Math.max(sample.baseMaxPieces,basePieces);sample.loadedMaxPieces=Math.max(sample.loadedMaxPieces,loadedPieces);
      sample.baseOAMAbove64+=Number(basePieces>64);sample.loadedOAMAbove64+=Number(loadedPieces>64);
      const base=planWindows(w,req);if(base)sample.baseMax=Math.max(sample.baseMax,base.slots);else {sample.baseFailed++;console.log('Unfitted generated base picture',{level,i,rx,ry,visible:visible.map(o=>[o.name,...o.req])});}
      const load=planWindows(w,loaded,d.mask);if(load)sample.loadedMax=Math.max(sample.loadedMax,load.slots);else {
        sample.loadedFailed++;
        if(!planWindows(w,loaded.filter((_,j)=>j!==full.length+1),d.mask)){
          sample.loadedWithoutWordFailed++;
          console.log('Unfitted gameplay plus effects',{level,i,rx,ry,visible:visible.map(o=>[o.name,...o.req]),items:loaded.slice(req.length)});
        }
        if(!planWindows(w,full,d.mask)){sample.loadedWithoutEffectsFailed++;console.log('Unfitted gameplay picture',{level,i,rx,ry,visible:visible.map(o=>[o.name,...o.req]),items:full.slice(req.length)});}
      }
    }
  }
  console.log('Generated room-centre view samples',JSON.stringify(sample));assert.equal(sample.baseFailed,0);
  return {checked,altChecked,staticCount,heroCount,mixed,crowded,sample};
}
if(require.main===module)verify(...process.argv.slice(2));
module.exports={verify};
