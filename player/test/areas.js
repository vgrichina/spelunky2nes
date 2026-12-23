#!/usr/bin/env node
const fs=require('node:fs'),assert=require('node:assert/strict'),createNes=require('../nes');
const {areas}=require('../../forth/tools/area-data');
const dir='build/engine/areas/',read=n=>fs.readFileSync(dir+n);
const data=read('area-data.bin'),chr=read('area.chr');
const sym=Object.fromEntries(read('area.sym').toString().trim().split('\n').map(l=>[l.slice(5),parseInt(l,16)]));
const active=Array(8),regionWrites=[],hudWrites=[];
const writes=[0x5130,0x512b,...Array.from({length:8},(_,i)=>0x5120+i)];
const n=createNes(read('area.nes'),{powerOnSeed:192,writes,onWrite(a,v){
  if(a===0x5130)regionWrites.push(v);
  else if(a===0x512b)hudWrites.push(v);
  else active[a-0x5120]=v;
}});
const get=k=>n.ram[sym[k]]|n.ram[sym[k]+1]<<8;
function set(k,v){n.ram[sym[k]]=v;n.ram[sym[k]+1]=v>>8;}
function command(op){
  const old=get('AD_DONE');set('AD_GO',op);
  for(let i=0;i<40;i++){n.frame();if(get('AD_DONE')!==old){n.frame();return;}}
  assert.fail('area fixture timed out');
}
function pixel(addr,x){
  return (chr[addr]>>(7-x)&1)|((chr[addr+8]>>(7-x)&1)<<1);
}
const bases=[32,144,20,116,20];
let pictures=0,pixels=0;
const ledger=[];
function picture(a,group){
  const at=(a.prg===2?0:a.prg-3)*8192,d=data.subarray(at,at+8192),base=bases[a.area];
  const expectedBanks=Array.from({length:8},(_,i)=>base+i);
  let sprites=[];
  if(group!==null){
    if(group===0){
      expectedBanks[0]=base+8;expectedBanks[7]=base+9;expectedBanks[6]=base+10;expectedBanks[5]=base+11;
      sprites=[0,7,6,5].map((slot,i)=>({x:48+32*i,y:73,slot,pal:i}));
    }else{
      expectedBanks[0]=base+8;expectedBanks[7]=base+9;
      sprites=[5,6].map((slot,i)=>({x:48+32*i,y:73,slot,pal:i}));
    }
  }
  assert.deepEqual(active,expectedBanks,'sprite windows area '+a.area+' group '+group);
  assert.equal(hudWrites.at(-1),a.region?255:3);
  for(let i=0;i<sprites.length;i++){
    const s=sprites[i],o=i*4;
    assert.equal(n.oam[o],s.y-1);assert.equal(n.oam[o+3],s.x);
    const t=n.oam[o+1];assert.equal((t&1)*4+(t>>6),s.slot);
  }
  const expected=Buffer.alloc(61440);
  for(let y=0;y<240;y++)for(let x=0;x<256;x++){
    let p=0,pal=0;
    if(y<24){
      const t=y>=8&&y<16&&x>=32&&x<112?'NES ENGINE'.charCodeAt((x-32)>>3):0;
      p=pixel(a.hud4K*4096+t*16+(y&7),x&7);
    }else if(y<231&&x>=8){
      const wy=y-24,l=d[0xc00+(wy>>4)*42+(x>>4)],e=d[0x400+l];
      const t=d[(((wy>>3)&1)*2+((x>>3)&1))*256+l];
      p=pixel((a.region*64+(e&63))*4096+t*16+(wy&7),x&7);pal=e>>6;
    }
    let want=d[0x500+(p?pal*4+p:0)];
    for(const s of sprites){
      const sx=x-s.x,sy=y-s.y;
      if(sx<0||sx>=8||sy<0||sy>=16)continue;
      const sp=pixel((a.region*256+expectedBanks[s.slot])*1024+(sy>>3)*16+(sy&7),sx);
      if(sp)want=d[0x510+s.pal*4+sp];
    }
    expected[y*256+x]=want;
    assert.equal(n.screen[y*256+x],want,'area '+a.area+' group '+group+' pixel '+x+','+y);
  }
  ledger.push(expected);pictures++;pixels+=61440;
}
// Boot and settle while blank.
for(let i=0;i<8;i++)n.frame();
for(const area of [0,1,2,3,4,0]){
  const a=areas[area],before=regionWrites.length;
  set('AD_AREA',area);set('AD_PAGE',a.frameCount-1);command(1);
  assert.equal(get('AD_RESULT'),65535);assert.equal(get('AD_FLAGS'),0x40+area);
  assert.equal(get('AD_FIRST_BANK'),0x80+a.frameFirst);
  assert.equal(get('AD_BANK'),0x80+a.frameFirst+a.frameCount-1);
  assert.equal(get('AD_BAD_PAGE'),0);
  assert.deepEqual(regionWrites.slice(before),[a.region],'one region write per load');
  picture(a,null);
  for(const group of [0,1]){
    set('AD_GROUP',group);command(2);picture(a,group);
  }
  assert.equal(regionWrites.length,before+1,'region changed during draw');
}
const before=regionWrites.length;
for(const invalid of [5,256]){
  set('AD_AREA',invalid);command(1);
  assert.equal(get('AD_RESULT'),0);assert.equal(n.prgRam[sym.AREA_NUMBER-0x6000],0);
}
assert.equal(regionWrites.length,before);
assert.equal(n.warnings.size,0);
fs.writeFileSync(dir+'area-expected.bin',Buffer.concat(ledger));
console.log('PASS: six area loads, '+pictures+' pictures, '+pixels+' pixels, regional HUD, sprite loans and fixed restoration');
