#!/usr/bin/env node
'use strict';
// Olmec as moving background: from the finished art of his area to the files of forth/forth/olmec-draw.fth.
//   node compiler/art.js build/orig build/art/olmec olmec
//   node compiler/olmec-pack.js [orig = build/orig] [art = build/art/olmec] [out = build/olmec]
// Writes  overlay-layout.json     where each appearance's tables lie
//         overlay-map-89.bin      8 KB, PRG bank 89: phase tables, dictionary, tiles, indices
//         overlay-region.chr      256 KB, CHR banks 128..191: ours are 128..151; 152..190 are left zero, 191 is the status bar
//         olmec-area.chr          96 KB, CHR banks 128..151 only: what a game build puts into its CHR
//         overlay-ref-<id>.bin    64x64 NES colours, from the source picture, not from the tiles
//
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
const fs=require('fs'),path=require('path');
const {source}=require('./art-images');
const {phaseArt,wakingCell,AWAKE_ROW}=require('./art-boss');
const BANK=8192,CHR=4096,FIRST=128,LAST=151,REGION=128,PRG=89,PHASES=4;
// pic is `pic` in reference/area-olmec.js. The first three stand still at (304,496) until he is free: one phase is enough.
// The slam (sOlmecSlam) is an object with visible = 0 in the original: only a box, never a picture.
const APPEARANCES=[{id:0,name:'stone',sprite:'sOlmecStart1'},{id:1,name:'half',sprite:'sOlmecStart2'},{id:2,name:'nearly',sprite:'sOlmecStart3'},{id:3,name:'free',sprite:'sOlmec',moves:true},
  // Lava is drawn in front of him in the original (depth 20 and 40). As he sinks, the game takes the table that shows only the rows of
  // tiles above the surface; the lava below stays as it is. The same tiles again, 128 bytes a table.
  ...Array.from({length:8},(_,i)=>({id:4+i,name:'sunk'+(i+1),sprite:'sOlmec',moves:true,rows:i+1}))];

function regionChr(art,layout,boss){
  const out=Buffer.alloc((LAST-FIRST+1)*CHR),used=new Map();
  if(layout.physicalBase4K!==FIRST||layout.chrHigh!==2)throw Error('Olmec\'s area does not start at CHR bank 128');
  const put=(what,bytes,bank)=>{
    if(bytes.length%CHR)throw Error(what+' is not whole banks');
    for(let b=0;b<bytes.length/CHR;b++){
      if(bank+b>LAST)throw Error(`${what} ends in bank ${bank+bytes.length/CHR-1}, ${bank+bytes.length/CHR-1-LAST} too many`);
      if(used.has(bank+b))throw Error(`${what} and ${used.get(bank+b)} both want CHR bank ${bank+b}`);
      used.set(bank+b,what);
    }
    bytes.copy(out,(bank-FIRST)*CHR);
  };
  const read=n=>fs.readFileSync(path.join(art,n)),room=read('chr.bin');
  put('room',room,FIRST);
  put('rope overlay',read('window/rope-overlay.chr'),FIRST+room.length/CHR);
  put('olmec',boss.chr.subarray(0,layout.bossBytes),layout.bossPhysicalBase4K);
  const chunks=layout.spriteBytes/BANK,sprites=Buffer.concat(Array.from({length:chunks},(_,i)=>read(`window/schr${i?'-'+i:''}.bin`)));
  const windows=JSON.parse(read('window/sprite-window-layout.json')).bankCount;
  const start=FIRST+layout.windowBankBase1K/4, capacity=(LAST-start+1)*CHR;
  const body=sprites.subarray(0,windows*1024), spill=body.subarray(capacity);
  if(spill.length>CHR)throw Error('Olmec sprite windows exceed their extra CHR bank');
  put('sprites',sprites.subarray(0,Math.min(capacity,Math.ceil(windows/4)*CHR)),start);
  return {chr:out,used,spill};
}
// The map again, in the module's form: one dictionary, one tile array and one index array for all appearances of the bank.
function packMaps(boss,chrBase,direct,spill){
  const meta=boss.metadata,tiles=[],exram=[],frames=[],tables=[],placed=new Map();
  for(const a of APPEARANCES){
    const find=(x,y)=>meta.phases.find(p=>p.name===(a.moves?'body':a.sprite)&&p.xPhase===x&&p.yPhase===y),table=Buffer.alloc(PHASES*8*4);
    for(let y=0;y<8;y++)for(let i=0;i<PHASES;i++){
      // A picture that never leaves the grid has its one phase in all places: a wrong anchor shows it whole, not torn.
      const p=a.moves?find(i*8/PHASES,y):find(0,0);
      if(!p)throw Error(`${a.sprite} has no phase ${i*8/PHASES},${y}`);
      if(!placed.has(p)){
        placed.set(p,tiles.length);
        for(let k=0;k<p.length;k+=2){
          let id=boss.map[p.offset+k], attr=boss.map[p.offset+k+1];
          if(spill&&(attr&63)===spill.fromBank){
            if(id>=spill.tileCount)throw Error('Olmec spill tile is outside room CHR');
            id+=spill.firstTile;
            attr=(attr&0xc0)|spill.bank;
          }else{
            if((attr&63)+chrBase>63)throw Error('bank number runs into the palette');
            attr+=chrBase;
          }
          tiles.push(id);exram.push(attr);
        }
      }
      const at=(y*PHASES+i)*4;table.writeUInt16LE(placed.get(p),at);table[at+2]=p.cols;table[at+3]=Math.min(p.rows,a.rows??9);
    }
    tables.push(table);
  }
  const dictionary=[...new Set(exram)].sort((a,b)=>a-b);
  if(dictionary.length>16)throw Error(`${dictionary.length} pairs of palette and bank, 16 fit`);
  const phaseBytes=PHASES*8*4,dictionaryOffset=phaseBytes*tables.length,tileOffset=dictionaryOffset+(direct?0:16),indexOffset=tileOffset+tiles.length,end=indexOffset+(direct?exram.length:Math.ceil(tiles.length/2));
  if(end>BANK)throw Error(`map data is ${end-BANK} bytes too long`);
  const bank=Buffer.alloc(BANK);
  tables.forEach((t,i)=>t.copy(bank,i*phaseBytes));Buffer.from(tiles).copy(bank,tileOffset);
  if(direct){
    exram.forEach((e,i)=>{bank[indexOffset+i]=e;});
  }else{
    Buffer.from(dictionary).copy(bank,dictionaryOffset);
    exram.forEach((e,i)=>{bank[indexOffset+(i>>1)]|=dictionary.indexOf(e)<<((i&1)*4);});
  }
  const attributeLayout=direct?{attributeOffset:indexOffset}:{dictionaryOffset,indexOffset,chrBase:0};
  APPEARANCES.forEach((a,i)=>frames.push({id:a.id,name:a.name,sprite:a.sprite,prgBank:PRG,horizontalPhases:PHASES,phaseOffset:i*phaseBytes,tileOffset,...attributeLayout,entries:tiles.length,onlyAligned:!a.moves,...(a.rows?{rows:a.rows}:{}),referenceFile:`overlay-ref-${a.rows?3:a.id}.bin`}));
  return {bank,frames,end,entries:tiles.length,dictionary};
}
// What each appearance must look like, straight from the source picture with the art's own colour rules.
function reference(src,a,palettes,boss){
  const im=src.sprite(a.sprite),out=Buffer.alloc(4096,palettes[0][0]);
  if(im.w!==64||im.h!==64)throw Error(a.sprite+' is not 64x64');
  if(a.moves){boss.bodyIndices.forEach((p,i)=>{out[i]=palettes[AWAKE_ROW][p];});return out;}
  for(let r=0;r<8;r++)for(let c=0;c<8;c++){
    const {pal,indices}=wakingCell(im,c*8,r*8,palettes);
    indices.forEach((p,i)=>{out[(r*8+(i>>3))*64+c*8+(i&7)]=palettes[pal][p];});
  }
  return out;
}
function pack(orig,art,out,{direct=false}={}){
  fs.mkdirSync(out,{recursive:true});
  const src=source(orig),layout=JSON.parse(fs.readFileSync(path.join(art,'area-layout.json'))),pal=fs.readFileSync(path.join(art,'pal.bin'));
  const palettes=[0,1,2,3].map(i=>[...pal.subarray(i*4,i*4+4)]),boss=phaseArt(src,palettes);
  for(const [name,data] of [['olmec.chr',boss.chr],['olmec-maps.bin',boss.map]])if(!fs.readFileSync(path.join(art,'boss',name)).equals(data))throw Error(name+' is older than the compiler: run compiler/art.js for Olmec again');
  const {chr,used,spill}=regionChr(art,layout,boss),chrBase=layout.bossPhysicalBase4K-REGION,maps=packMaps(boss,chrBase,direct,layout.bossSpill);
  const region=Buffer.alloc(64*CHR);chr.copy(region);spill.copy(region,(189-REGION)*CHR);fs.readFileSync(path.join(art,'hud.bin')).copy(region,63*CHR);
  const write=(n,d)=>fs.writeFileSync(path.join(out,n),d);
  write('olmec-area.chr',chr);write('overlay-region.chr',region);write(`overlay-map-${PRG}.bin`,maps.bank);
  for(const a of APPEARANCES)if(!a.rows)write(`overlay-ref-${a.id}.bin`,reference(src,a,palettes,boss));
  const count=n=>[...used.values()].filter(v=>v===n).length;
  const sizes={tiles:boss.metadata.tiles,movingTiles:boss.metadata.movingTiles,...(layout.bossSpill?{spill:layout.bossSpill}:{}),chrBanks:{room:count('room'),ropeOverlay:count('rope overlay'),olmec:count('olmec'),sprites:count('sprites'),free:LAST-FIRST+1-used.size},entries:maps.entries,mapBytes:maps.end,mapBytesFree:BANK-maps.end};
  write('overlay-layout.json',JSON.stringify({region:2,frames:maps.frames,accent:{sprite:'sOlmecJewel',...boss.metadata.accent,rule:'With frames 2 and 3, and with the sunk ones as long as y+21 is above the surface. Sprite at (x & ~1)+dx, y+dy: he is drawn on even columns.'},sunk:{surface:768,rule:'Below the surface (y+64 > 768): frame 3 + (96 - (y >> 3)); from y = 768 on he is not to be seen.'},chrBanks:Object.fromEntries(used),sizes},null,2)+'\n');
  return {sizes,used};
}
if(require.main===module){
  const [orig='build/orig',art='build/art/olmec',out='build/olmec',format]=process.argv.slice(2),{sizes}=pack(orig,art,out,{direct:format==='--direct'});
  console.log(JSON.stringify(sizes));
}
module.exports={pack,APPEARANCES,PRG};
