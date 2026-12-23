#!/usr/bin/env node
'use strict';
// Original geometric panel. Compare every published picture, including the
// first (old-body) picture of a two-picture step, against the source pixels.
const fs = require('node:fs'), assert = require('node:assert/strict');
const createNes = require('../nes'), { rasterAudit } = require('./raster-audit');
const dir = 'build/engine/olmec-draw/', read = name => fs.readFileSync(dir + name);
const sym = Object.fromEntries(read('overlay.sym').toString().trim().split('\n').map(l => [l.slice(5),parseInt(l,16)]));
const chr = read('overlay.chr'), data = read('test-data.bin'), panel = read('overlay-pixels.bin');
const even=process.argv.includes('--even');
const audit = rasterAudit(sym), commits = [], partCosts = [], prepCosts = [];
let n, running = false, checked = 0, framesWithBody = 0, lastCommitTick, partStart, beginStart, maxStep = 0, stepStart;
let codeBank=0x81,bankedInterrupts=0;
let mismatch, savedImage=false, firstHalf = 0, secondHalf = 0, secondStart,maxFirst=0,maxSecond=0,maxLogic=0,maxBottom=0,bottomStart,lastBottomDot=0,bottomActive=false;
const byte = (name, off=0) => { const a = sym[name]+off;return a>=0x6000&&a<0x8000?n.prgRam[a-0x6000]:n.ram[a]; };
const word = name => byte(name)|byte(name,1)<<8;
const set = (name,v) => { const a=sym[name];n.ram[a]=v;n.ram[a+1]=v>>8; };
function colour(bank,tile,x,y,pal) {
  const a=bank*4096+tile*16+y;
  const p=(chr[a]>>(7-x)&1)|((chr[a+8]>>(7-x)&1)<<1);
  return data[0x500+(p?pal*4+p:0)];
}
function expected(x,y,cx,cy,bx,by,marker) {
  if(y<24){const tile=y>=8&&y<16&&x>=32&&x<112?'NES ENGINE'.charCodeAt((x-32)>>3):0;return colour(191,tile,x&7,y&7,0);}
  if(x<8||y>=231)return data[0x500];
  const wx=cx+x,wy=cy+y-24;
  let result;
  const displayX=even?(bx&~1):bx;
  const tx=wx>>3,ty=wy>>3,bodyCol=displayX>>3,bodyRow=by>>3;
  const bodyW=8+Number((displayX&7)!==0),bodyH=8+Number((by&7)!==0);
  if(bx!==65535&&by!==65535&&tx>=bodyCol&&tx<bodyCol+bodyW&&ty>=bodyRow&&ty<bodyRow+bodyH&&tx<84&&ty<110){
    const px=wx-displayX,py=wy-by,p=px>=0&&px<64&&py>=0&&py<64?panel[py*64+px]:0;
    result=data[0x500+(p?12+p:0)];
  }else if(wx<672&&wy<880){
    const look=data[0x1000+(wy>>4)*42+(wx>>4)],e=data[0x400+look],t=data[((wy>>3&1)*2+(wx>>3&1))*256+look];
    result=colour(128+(e&63),t,wx&7,wy&7,e>>6);
  }else result=data[0x500];
  if(marker){
    const sprites=[[120,101,0],[176,129,1]],ax=bx+24-cx,ay=by+48-cy;
    if(ax>=0&&ax<256&&ay>=24&&ay<=215)sprites.push([ax,ay,2]);
    for(const [sx,sy,pal] of sprites)if(x>=sx&&x<sx+8&&y>=sy&&y<sy+16){
      const py=y-sy,a=592*1024+(py>>3)*16+(py&7),bit=7-(x-sx),p=(chr[a]>>bit&1)|((chr[a+8]>>bit&1)<<1);
      if(p)return data[0x510+pal*4+p];
    }
  }
  return result;
}
function compare(){
  if(!running)return;
  const cx=word('DISPX'),cy=word('DISPY'),bx=word('BD_SHOW_X'),by=word('BD_SHOW_Y'),marker=word('BD_COMMITS')!==0;
  let bad=0,first;
  for(let y=0;y<240;y++)for(let x=0;x<256;x++){
    const want=expected(x,y,cx,cy,bx,by,marker),got=n.screen[y*256+x];
    if(want!==got){bad++;first||={x,y,want,got};}
  }
  if(bad){mismatch={frame:n.frames,commit:word('BD_COMMITS'),cx,cy,bx,by,bad,first,ready:byte('READY'),state:byte('BG_STATE')};throw Error(JSON.stringify(mismatch));}
  checked++;framesWithBody+=Number(bx!==65535);
  if(!even&&!savedImage&&word('BD_COMMITS')===300){const {encodePng}=require('../../tools/png');const rgba=Buffer.alloc(61440*4);n.screen.forEach((c,i)=>rgba.writeUInt32BE((createNes.PALETTE[c]*256+255)>>>0,i*4));fs.writeFileSync(dir+'overlay-preview.png',encodePng({w:256,h:240,data:rgba}));savedImage=true;}
}
// The adjacent generator header and creature table must be untouched.
const protectedRam = [
  ...Array.from({length:14}, (_,i)=>0x7ee0+i),
  ...Array.from({length:72}, (_,i)=>0x7f38+i)
];
const protectedSet = new Set(protectedRam);
const sentinel = a => (a*73+29)&255;
let protecting = false;
function checkProtectedRam() {
  for(const a of protectedRam) assert.equal(n.prgRam[a-0x6000],sentinel(a),'reserved RAM '+a.toString(16));
}
const watch=[...audit.watch,sym['BG-RESET'],sym['BG-BEGIN'],sym['BG-PART'],sym['BG-ARM'],sym.BG_NMI,sym['BD-STEP'],sym.SEND_STAGE,sym.SEND_COMMIT,sym.BG_BOTTOM,sym.BG_NMI-3];
n=createNes(read('overlay.nes'),{powerOnSeed:219,writes:[...audit.writes,0x5115,...protectedRam],watch,onExec(pc){
  audit.exec(n,pc);
  if(pc===sym['BG-RESET']){for(const a of protectedRam)n.prgRam[a-0x6000]=sentinel(a);protecting=true;}
  if((pc===sym.NMI||pc===sym.IRQ)&&codeBank===0xda)bankedInterrupts++;
  if(pc===sym.SEND_STAGE||pc===sym.SEND_COMMIT)assert.equal(codeBank,0x81,'restore A000 bank');
  if(pc===sym['BD-STEP'])stepStart=n.cycles;
  if(pc===sym['BG-BEGIN'])beginStart=n.cycles;
  if(pc===sym['SEND_STAGE']){firstHalf=n.cycles-stepStart;secondStart=true;}
  if(pc===sym['BG-PART']){partStart=n.cycles;if(secondStart===true)secondStart=n.cycles;}
  if(pc===sym['BG-ARM']){if(partStart!==undefined)partCosts.push(n.cycles-partStart);partStart=undefined;prepCosts.push(n.cycles-beginStart);secondHalf=n.cycles-secondStart;}
  if(pc===sym.SEND_COMMIT){secondHalf=n.cycles-secondStart;secondStart=undefined;}
  if(pc===sym.BG_BOTTOM&&byte('BG_STATE')===1){bottomStart=n.cycles;bottomActive=true;}
  if(pc===sym.BG_NMI-3&&bottomActive){maxBottom=Math.max(maxBottom,n.cycles-bottomStart);bottomActive=false;}
  if(pc===sym.BG_NMI){const tick=word('TICKS');if(lastCommitTick!==undefined)assert.equal((tick-lastCommitTick)&65535,2,JSON.stringify({issue:'two pictures per overlay step',commit:commits.length,tick,lastCommitTick,firstHalf,secondHalf,tiles:byte('BG_COUNT'),writes:byte('BG_WRITES'),x:word('BD_X'),y:word('BD_Y'),cam:[word('CAMX'),word('CAMY')]}));lastCommitTick=tick;maxFirst=Math.max(maxFirst,firstHalf);maxSecond=Math.max(maxSecond,secondHalf);maxLogic=Math.max(maxLogic,firstHalf+secondHalf);commits.push({tick,tiles:byte('BG_COUNT'),writes:byte('BG_WRITES')});maxStep=Math.max(maxStep,n.cycles-stepStart);}
},onWrite(a,v){if(protecting&&protectedSet.has(a))assert.fail('write to reserved RAM '+a.toString(16));if(a===0x5115)codeBank=v;audit.write(n,a,v);if(bottomActive&&a>=0x5c00&&a<0x6000){const {line,dot}=n.state;lastBottomDot=Math.max(lastBottomDot,(line-230)*341+dot);}},onVblank(){compare();}});
// Boot with randomized RAM, then start the mailbox just after the CPU reaches
// idle. Host feeds the next command immediately after the previous commit.
for(let i=0;i<16;i++)n.frame();
assert.equal(word('BD_DONE'),0);assert.equal(word('BD_SHOW_X'),65535);
assert(protecting);checkProtectedRam();
if(even){n.prgRam[sym.BG_MAP_BANK-0x6000]=0xd9;n.prgRam[sym.BG_PHASE_SHIFT-0x6000]=1;}
const path=[];
const add=(x,y)=>path.push({x,y,cx:Math.max(0,Math.min(416,x-92)),cy:Math.max(0,Math.min(673,y-85))});
// All 64 sub-tile phase combinations.
for(let dy=0;dy<8;dy++)for(let dx=0;dx<8;dx++)add(80+(dy&1?7-dx:dx),80+dy);
// Abstract travelling arch, through horizontal and vertical ring wrap points.
for(let i=0;i<=480;i++)add(88+i,88+Math.round(i*1.34-150*Math.sin(Math.PI*i/480)));
for(let i=0;i<=60;i++)add(568-i*4,731-i*6);
// A body crossing the map boundary is clipped against the room.
for(let i=0;i<=32;i++)add(328+i*8,371+i*8);
for(let i=1;i<=32;i++)add(584+i*4,627+i*8);
for(let i=1;i<=32;i++)add(712-i*4,883-i*8);
for(let i=1;i<=16;i++)add(584-i*4,627);
for(const i of [...Array.from({length:8},(_,i)=>i+1),...Array.from({length:8},(_,i)=>7-i)])path.push({x:520,y:627,cx:416-16*i,cy:542-16*i,speed:16,batch:0});
const send=p=>{set('CAMSTEP',p.speed??8);set('BD_BATCH',p.batch??48);set('BD_X',p.x);set('BD_Y',p.y);set('BD_CX',p.cx);set('BD_CY',p.cy);set('BD_GO',1);};
if(!even){const commands=Buffer.alloc(path.length*12);path.forEach((p,i)=>[p.x,p.y,p.cx,p.cy,p.speed??8,p.batch??48].forEach((v,j)=>commands.writeUInt16LE(v,i*12+j*2)));fs.writeFileSync(dir+'overlay-path.bin',commands);}
let next=0, done=0;running=true;send(path[next++]);
for(let k=0;k<100000000&&done<path.length;k++){
  n.instruction();const current=word('BD_DONE');
  if(current===done+1){assert.equal(word('BD_RESULT'),65535,JSON.stringify({done,p:path[done],tiles:byte('BG_COUNT'),writes:byte('BG_WRITES'),error:byte('BG_ERR'),mode:byte('BG_BUILD_MODE')}));done=current;checkProtectedRam();if(done===1){const i=6*42+6;n.prgRam[0x910+i]=13;data[0x1000+i]=13;}if(next<path.length)send(path[next++]);}
}
assert.equal(done,path.length,'overlay test timeout');
n.frame();
assert.equal(commits.length,path.length);
const successfulPictures=checked,oldX=word('BD_SHOW_X'),oldY=word('BD_SHOW_Y');
// A disjoint relocation is over budget. Its partial staging program must
// never be published. The old panel and foreground remain visible.
send({x:428,y:552,cx:416,cy:542});
for(let k=0;k<2000000&&word('BD_DONE')!==done+1;k++)n.instruction();
assert.equal(word('BD_DONE'),done+1,'over-budget request returned');
assert.equal(word('BD_RESULT'),0,'over-budget request must be refused');
assert.equal(byte('BG_STATE'),0);assert.equal(word('BD_SHOW_X'),oldX);assert.equal(word('BD_SHOW_Y'),oldY);
assert.equal(commits.length,path.length);
n.frame();checkProtectedRam();running=false;
const summary=audit.summary();
console.log(JSON.stringify({horizontalPhases:even?4:8,steps:done,protectedBytes:protectedRam.length,checkedPictures:successfulPictures,pixels:successfulPictures*61440,rejectedPictures:checked-successfulPictures,framesWithBody,maxTiles:Math.max(...commits.map(c=>c.tiles)),maxPpuWrites:Math.max(...commits.map(c=>c.writes)),maxStep,maxFirst,maxSecond,maxLogic,maxBottom,lastBottomDot,maxPart:Math.max(...partCosts),maxPrepSpan:Math.max(...prepCosts),bankedInterrupts,maxNmi:summary.maxNmi,maxPpu:summary.maxPpu,latePpu:summary.latePpu,invalidEx:summary.invalidEx}));
