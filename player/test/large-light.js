#!/usr/bin/env node
const fs=require('node:fs'),assert=require('node:assert/strict'),createNes=require('../nes');
const rows=Number(process.argv[2]||55),dir='build/engine/light-'+rows,read=name=>fs.readFileSync(dir+'/'+name);
const rom=read('light.nes'),data=read('test-data.bin'),chr=read('test.chr');
const sym=Object.fromEntries(read('light.sym').toString().trim().split('\n').map(l=>[l.slice(5),parseInt(l,16)]));
const n=createNes(rom,{powerOnSeed:92}),cols=42,tileRows=rows*2;
const get=name=>n.ram[sym[name]]|n.ram[sym[name]+1]<<8;
function set(name,v){n.ram[sym[name]]=v;n.ram[sym[name]+1]=v>>8;}
const prg=name=>sym[name]-0x6000;
const kind=data.subarray(0x600,0x600+cols*rows),look=data.subarray(0x1000,0x1000+cols*rows);
n.prgRam.set(kind,0);n.prgRam.set(look,0x910);
for(let i=0;i<10;i++)n.frame();
const lamps=[{x:15,y:tileRows-3,r:12},{x:78,y:tileRows-7,r:12}];
const moving=[{x:42,y:tileRows-10,shape:7},{x:60,y:12,shape:4},{x:0,y:0,shape:0}];
n.prgRam.set(lamps.flatMap(l=>[l.x,l.y,l.r]),prg('L_LAMPS'));n.prgRam[prg('L_LAMP_COUNT')]=lamps.length;
function wanted(){n.prgRam.set(moving.flatMap(s=>[s.x,s.y,s.shape]),prg('L_WANTED'));}
wanted();
function command(op){
  const before=get('L_DONE');set('L_COMMAND',op);
  for(let i=0;i<40;i++){n.frame();if(get('L_DONE')!==before)return;}
  assert.fail('light command timed out');
}
const radii2=[-1,1,4,9,16,20,25,36,42,49];
const staticLit=(x,y)=>lamps.some(l=>(x-l.x)**2+(y-l.y)**2<=l.r*l.r);
const lit=(x,y)=>staticLit(x,y)||moving.some(s=>s.shape&&(x-s.x)**2+(y-s.y)**2<=radii2[s.shape]);
let pixels=0,pictures=0;
function compare(){
  const cx=get('DISPX'),cy=get('DISPY');
  for(let y=0;y<240;y++)for(let x=0;x<256;x++){
    let expected=data[0x500];
    if(y>=24&&y<231&&x>=8){
      const wx=x+cx,wy=y+cy-24,tx=wx>>3,ty=wy>>3;
      const l=look[(ty>>1)*cols+(tx>>1)],e=data[0x400+l];
      if(lit(tx,ty)){
        const tile=data[((ty&1)*2+(tx&1))*256+l],at=(e&63)*4096+tile*16+(wy&7),bit=7-(wx&7);
        const p=(chr[at]>>bit&1)|((chr[at+8]>>bit&1)<<1);
        expected=data[0x500+(p?(e>>6)*4+p:0)];
      }
    }
    assert.equal(n.screen[y*256+x],expected,'light pixel '+x+','+y+' camera '+cx+','+cy+' rows '+rows);
  }
  pictures++;pixels+=61440;
}
set('TARGETX',0);set('TARGETY',0);command(1);compare();
assert(get('L_ENABLED')&255,'light enabled');
for(let y=0;y<tileRows;y++)for(let x=0;x<84;x++){
  const bit=n.prgRam[8192+0x400+y*11+(x>>3)]>>(x&7)&1;
  assert.equal(bit,+staticLit(x,y),'banked static lamp bitmap '+x+','+y);
}
const maxY=rows*16-207;
for(const [x,y] of [[416,maxY],[0,maxY],[416,0],[0,0],[205,maxY-9]]){
  set('TARGETX',x);set('TARGETY',y);
  for(let step=0;step<100;step++){
    command(2);compare();
    if(get('DISPX')===x&&get('DISPY')===y)break;
    assert(step<99);
  }
}
moving[0].x+=3;moving[0].y-=2;wanted();
for(let i=0;i<40;i++)command(2);
compare();
assert.deepEqual(n.prgRam.slice(0,kind.length),new Uint8Array(kind));
assert.deepEqual(n.prgRam.slice(0x910,0x910+look.length),new Uint8Array(look));
assert.equal(n.warnings.size,0);
console.log('PASS: 42x'+rows+' light bitmap '+(tileRows*11)+' bytes, '+pictures+' pictures, '+pixels+' pixels, moving light and map intact');
