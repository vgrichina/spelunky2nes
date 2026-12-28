const fs=require('fs');
const path=require('path');
const {image,blit,scale,crop}=require('./art-images');
const {encodePng}=require('./art-png');
const {BG,planar}=require('./tiles-mines');
const {quantize,render,error,histogram,rgbOf}=require('./art-colour');
const {tag}=require('./art-preview');
const GOLD={'242100':0,'493e00':1,'6a5300':1,'967900':1,'d3a900':2,'ffe600':3,'ffff00':3,'ffffff':3,'400000':1,'800000':1,'c00000':1,'ff4040':2,'ff8080':3,'ffc0c0':3,'000000':0};
const AWAKE_ROW=2, AWAKE_GOLD=[0x0f,0x07,0x18,0x28], BOSS_BANKS=9;
const AWAKE_INKS={'242100':[0,1],'493e00':[1],'6a5300':[1,2],'967900':[2],'d3a900':[3],'ffe600':[3],'ffff00':[3],'ffffff':[3],'000000':[0]};
const START=['sOlmecStart1','sOlmecStart2','sOlmecStart3'];
const OLMEC_STONE=[0x0f,0x07,0x18,0x3d];
const STONE_INKS={'493c2f':1,'70674e':2,ad9b68:3,d6cdb1:3};
// Each red of his jewel has one fixed mix of three inks: the body's dark
// brown for the shadow, the sprite's red, and its pale ink for the glint. The
// shadow is made of holes in the sprite, with the body's ink 1 under them.
const GEM_HOLE=1,GEM_RED=2,GEM_GLINT=3,GEM_COLOURS={[GEM_RED]:0x16,[GEM_GLINT]:0x38};
const GEM={'400000':[GEM_RED,GEM_HOLE,GEM_HOLE],'800000':[GEM_RED,GEM_HOLE,GEM_RED],'c00000':[GEM_HOLE,GEM_RED,GEM_RED],
  'ff4040':[GEM_RED,GEM_RED,GEM_RED],'ff8080':[GEM_GLINT,GEM_RED,GEM_GLINT],'ffc0c0':[GEM_GLINT,GEM_GLINT,GEM_GLINT]};
function gemInk(ink,x,y){
  // Three groups: one pixel in four, half of them, one in four.
  return GEM[ink]?.[(x^y)&1?1:x&1?2:0]??0;
}
// The jewel is already part of the supplied body bitmap. Extract its
// coloured pixels as an OAM accent rather than reducing red to the gold ramp.
function jewel(src){
  const original=src.sprite('sOlmec');let x0=original.w,y0=original.h,x1=-1,y1=-1;
  for(let y=0;y<original.h;y++)for(let x=0;x<original.w;x++){const [r,g,b,a]=original.data.subarray((y*original.w+x)*4,(y*original.w+x)*4+4);if(a>=128&&r>40&&r>1.6*g&&r>1.6*b){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}}
  if(x1<x0)throw Error('No red accent in supplied boss body');
  const im=image(x1-x0+1,y1-y0+1),picture=image(im.w,im.h);
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const i=(y*original.w+x)*4,[r,g,b,a]=original.data.subarray(i,i+4);
    if(a>=128&&(r>40&&r>1.6*g&&r>1.6*b||Math.min(r,g,b)>180))original.data.copy(im.data,((y-y0)*im.w+x-x0)*4,i,i+4);
    const colour=a>=128&&GEM_COLOURS[gemInk(original.data.toString('hex',i,i+3),x,y)];
    if(colour)picture.data.set([...rgbOf(colour),255],((y-y0)*im.w+x-x0)*4);
  }
  return {name:'sOlmecJewel',original:im,picture,dx:x0,dy:y0};
}
// His own row and the stone row differ only in their brightest ink. So each
// source colour has one ink or one pattern in every pose, and a tile on the
// crack takes the row of the material with more bright pixels in it.
function bodyInk(ink,x,y){
  if(Object.hasOwn(GEM,ink))return 1; // under the jewel
  const look=AWAKE_INKS[ink];
  return look?look[(x+y)%look.length]:undefined;
}
function wakingCell(im,x,y){
  const cell=crop(im,x,y,8,8),indices=quantize(cell,BG[2],false);
  let gold=0,stone=0,brightGold=0,brightStone=0;
  for(let i=0;i<64;i++){
    if(cell.data[i*4+3]<128)continue;
    const X=x+(i&7),Y=y+(i>>3),ink=cell.data.subarray(i*4,i*4+3).toString('hex'),own=bodyInk(ink,X,Y);
    if(own!==undefined){
      indices[i]=own;
      if(ink!=='000000'){gold++;brightGold+=Number(own===3);}
      continue;
    }
    stone++;
    if(ink==='261410'||ink==='272018'){
      const at=Y*im.w+X;
      const edge=X===0||X===im.w-1||Y===0||Y===im.h-1||
        [-1,1,-im.w,im.w].some(d=>im.data[(at+d)*4+3]<128);
      indices[i]=edge?1:(X+Y)&1;
    }else if(Object.hasOwn(STONE_INKS,ink))indices[i]=STONE_INKS[ink];
    brightStone+=Number(indices[i]===3);
  }
  const pal=brightGold===brightStone?gold>stone?AWAKE_ROW:0:brightGold>brightStone?AWAKE_ROW:0;
  return {pal,indices,mixed:gold&&stone?{gold,stone,brightGold,brightStone,pal}:undefined};
}
function phaseArt(src,palettes=[OLMEC_STONE,BG[1],AWAKE_GOLD,BG[3]]){
  const tiles=[],records=[],phases=[],mixedStartCells=[],map=new Map(),body=src.sprite('sOlmec'),accent=jewel(src);
  const bodyIndices=Buffer.alloc(body.w*body.h);
  for(let y=0;y<body.h;y++)for(let x=0;x<body.w;x++){
    const i=y*body.w+x, at=i*4;
    if(body.data[at+3]<128)continue;
    const ink=body.data.subarray(at,at+3).toString('hex'), own=bodyInk(ink,x,y);
    if(own===undefined)throw Error('unknown awake Olmec ink '+ink);
    bodyIndices[i]=own;
  }
  function tile(p){const bytes=planar(p),k=bytes.toString('hex');if(!map.has(k)){map.set(k,tiles.length);tiles.push(bytes);}const n=map.get(k);return [n%255,Math.floor(n/255)];}
  function phase(name,im,p,dx,dy,pal){
    const cols=Math.ceil((im.w+dx)/8),rows=Math.ceil((im.h+dy)/8),at=records.length,preview=image(cols*8,rows*8);
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
      const cell=Buffer.alloc(64);
      if(p)for(let Y=0;Y<8;Y++)for(let X=0;X<8;X++){
        const sx=x*8+X-dx,sy=y*8+Y-dy;
        if(sx>=0&&sy>=0&&sx<im.w&&sy<im.h)cell[Y*8+X]=p[sy*im.w+sx];
      }
      const selected=p?{pal,indices:cell}:wakingCell(im,x*8,y*8);
      const {pal:localPal,indices,mixed}=selected;
      if(mixed)mixedStartCells.push({name,x,y,...mixed});
      const [id,bank]=tile(indices);
      records.push(id,(localPal<<6)|bank);blit(preview,render(indices,8,8,palettes[localPal]),x*8,y*8);
    }
    phases.push({name,xPhase:dx,yPhase:dy,cols,rows,offset:at,length:records.length-at});return preview;
  }
  const review=image(144,72*3);
  for(let y=0;y<8;y++)for(let x=0;x<8;x+=2){
    const im=phase('body',body,bodyIndices,x,y,AWAKE_ROW);
    if((x===0&&y===0)||(x===2&&y===3)||(x===6&&y===7)){
      const row=x===0?0:x===2?1:2;blit(review,body,x,row*72+y);blit(review,im,72,row*72);blit(review,render(quantize(accent.original,[15,6,40,56],true),accent.original.w,accent.original.h,[15,6,40,56],true),72+x+accent.dx,row*72+y+accent.dy);
    }
  }
  const movingLength=records.length,movingTiles=tiles.length;
  for(const name of START)phase(name,src.sprite(name),null,0,0);
  const slam=src.sprite('sOlmecSlam');phase('sOlmecSlam',slam,quantize(slam,palettes[3],false),0,0,3);
  const chr=Buffer.alloc(Math.ceil(tiles.length/255)*4096);tiles.forEach((t,i)=>t.copy(chr,Math.floor(i/255)*4096+(i%255)*16));
  // An optional packed map meets the combined moving + startup map budget.
  // Tile numbers are unchanged; ExRAM bytes index a 16-byte dictionary.
  const entries=records.length/2,dictionary=[...new Set(records.filter((_,i)=>i%2))];
  if(dictionary.length>16)throw Error('Boss map palette-bank dictionary overflow');
  const packed=Buffer.alloc(16+entries+Math.ceil(entries/2));packed.set(dictionary);
  for(let i=0;i<entries;i++){packed[16+i]=records[2*i];packed[16+entries+(i>>1)]|=dictionary.indexOf(records[2*i+1])<<((i&1)*4);}
  return {chr,map:Buffer.from(records),packed,review,bodyIndices,bodyWidth:body.w,bodyHeight:body.h,metadata:{source:'sOlmec/sOlmecStart1/2/3/sOlmecSlam supplied images',bodyPhases:32,movingMapBytes:movingLength,movingTiles,tiles:tiles.length,chrBytes:chr.length,packedMap:{bytes:packed.length,entries,dictionaryBytes:16,tileOffset:16,exramIndexOffset:16+entries,rule:'Two ExRAM dictionary indices per byte, low nibble first; phase raw offsets and lengths divided by two give tile entry offsets and lengths.'},phases,mixedStartCells,accent:{sprite:accent.name,dx:accent.dx,dy:accent.dy},rule:'Map contains tile and (palette<<6|local 4KB bank) for each cell. Add phase CHR physical base in the current ExRAM region. Restore underlying map cells when the figure moves. Edge tiles include black in the uncovered portion; the body shows through it in the shadow.'}};
}
// Decode the emitted tile map and CHR, rather than re-quantizing a still.
function renderBossPhase(boss,xPhase,yPhase,palettes){
  const phase=boss.metadata.phases.find(p=>p.name==='body'&&p.xPhase===xPhase&&p.yPhase===yPhase);
  if(!phase)throw Error('Missing body phase');
  const im=image(phase.cols*8,phase.rows*8);
  for(let i=0;i<phase.cols*phase.rows;i++){
    const at=phase.offset+i*2,tile=boss.map[at],ex=boss.map[at+1],address=(ex&63)*4096+tile*16,p=Buffer.alloc(64);
    for(let y=0;y<8;y++)for(let x=0;x<8;x++)p[y*8+x]=(boss.chr[address+y]>>(7-x)&1)|((boss.chr[address+8+y]>>(7-x)&1)<<1);
    blit(im,render(p,8,8,palettes[ex>>6]),i%phase.cols*8,Math.floor(i/phase.cols)*8);
  }
  return im;
}
// Compare against the earlier warm ramp using its earlier shade assignment.
function compareBossPalettes(src,boss,accent,palettes){
  const body=src.sprite('sOlmec'),old=quantize(body,BG[1],false,{...GOLD,'967900':2}),j=boss.metadata.accent;
  const mask=jewel(src).original;
  for(let y=0;y<mask.h;y++)for(let x=0;x<mask.w;x++)if(mask.data[(y*mask.w+x)*4+3]>=128)old[(j.dy+y)*body.w+j.dx+x]=1;
  const comparison=image(256,80);
  blit(comparison,body,8,8);blit(comparison,render(old,body.w,body.h,BG[1]),96,8);blit(comparison,renderBossPhase(boss,0,0,palettes),184,8);
  blit(comparison,accent,96+j.dx,8+j.dy);blit(comparison,accent,184+j.dx,8+j.dy);
  return scale(comparison,2);
}
function writeBoss(out,boss){
  fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'olmec.chr'),boss.chr);fs.writeFileSync(path.join(out,'olmec-maps.bin'),boss.map);fs.writeFileSync(path.join(out,'olmec-maps-packed.bin'),boss.packed);fs.writeFileSync(path.join(out,'olmec-phases.json'),JSON.stringify(boss.metadata,null,2)+'\n');fs.writeFileSync(path.join(out,'olmec-phase-review.png'),encodePng(scale(boss.review,2)));
  return '<h2>Large background figure: 32 sub-tile phases</h2><p>Source at left, packed gold body with separate red jewel sprite at right. Three offsets from the 8 vertical × 4 horizontal phase grid. Edge cells restore the underlying map as the figure moves.</p>'+tag(boss.review,1)+tag(boss.review,2);
}
module.exports={GEM_RED,gemInk,AWAKE_ROW,AWAKE_GOLD,BOSS_BANKS,jewel,phaseArt,wakingCell,writeBoss,renderBossPhase,compareBossPalettes,OLMEC_STONE};
