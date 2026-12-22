#!/usr/bin/env node
// Real-parts load on a generated geometric fixture. One instrumented emulator
// run measures completed atomic pairs, with no synthetic cycle delays.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const createNes=require('../nes'),{initializeRam}=require('./ram-init');
const {encodePng}=require('../../tools/png'),{THING}=require('../../compiler/things'),{KIND,kindFlags}=require('../../compiler/kinds');
const dir=path.resolve(__dirname,process.argv.includes('--work')?'../../build/engine/mixed-work':'../../build/engine/mixed'),rom=fs.readFileSync(path.join(dir,'mixed.nes'));
const data=fs.readFileSync(path.join(dir,'stress-data.bin')),chr=fs.readFileSync(path.join(dir,'stress.chr'));
const sym=Object.fromEntries(fs.readFileSync(path.join(dir,'mixed.sym'),'utf8').trim().split('\n').map(s=>[s.slice(5),parseInt(s,16)]));
const bSym=Object.fromEntries(fs.readFileSync(path.join(dir,'motion.sym'),'utf8').trim().split('\n').map(s=>[s.slice(5),parseInt(s,16)]));
const readWord=(m,a)=>m[a]|m[a+1]<<8;
const get=(n,name)=>readWord(n.ram,sym[name]);
const set=(n,name,v)=>{const a=sym[name];n.ram[a]=v;n.ram[a+1]=v>>8;};
const objectStart=0x14a0,field=(n,slot,f)=>n.prgRam[objectStart+64*f+slot];
const objectWord=(n,slot,lo)=>field(n,slot,lo)|field(n,slot,lo+1)<<8;
const stageNames=['MIX-HERO','MIX-STREAM','MIX-CREATURES','MIX-ITEMS','MIX-DRAW','MIX-COMMIT'];
const stageLabels=['hero','camera/dirty','wake/block/creatures','eight items','draw','commit'];
const watches=new Map();
function calls(word,target,action){
  const start=sym[word],end=Math.min(...Object.values(sym).filter(v=>v>start&&v>=0x8000));
  for(let pc=start;pc<end-2;pc++){
    const offset=pc<0xc000?16+pc-0x8000:16+3*8192+pc-0xe000;
    if(rom[offset]===0x20&&readWord(rom,offset+1)===sym[target]){action(pc+3);return;}
  }
  assert.fail('call missing '+word+' -> '+target);
}
for(let i=0;i<stageNames.length;i++){
  const name=stageNames[i],label=stageLabels[i];
  if(name!=='MIX-COMMIT'){watches.set(sym[name],{begin:label});calls('MIX-FRAME',name,pc=>watches.set(pc,{end:label}));}
}
watches.set(sym['MIX-FRAME'],{frame:true});
const commit=sym['MIX-COMMIT'];
const commitEnd=Math.min(...Object.values(sym).filter(v=>v>commit&&v>=0x8000));
let waits=0;
for(let pc=commit;pc<commitEnd-2;pc++){
  const offset=pc<0xc000?16+pc-0x8000:16+3*8192+pc-0xe000;
  if(rom[offset]===0x20&&readWord(rom,offset+1)===sym['MIX-WAIT']){
    if(!waits++)watches.set(pc+3,{begin:'commit',waitEnd:true});
    else {watches.set(pc,{end:'commit'});watches.set(pc+3,{waitEnd:true});}
  }
}
assert.equal(waits,2);watches.set(sym['MIX-WAIT'],{waitStart:true});
for(const name of ['NMI','IRQ']){
  const end=Math.min(...Object.values(sym).filter(v=>v>sym[name]&&v>=0x8000))-3;
  watches.set(sym[name],{interruptStart:name});watches.set(end,{interruptEnd:name});
}
watches.set(sym.SOUND_TICK,{sound:true});
calls('NMI','NMI_CALL',pc=>watches.set(pc,{soundEnd:true}));
watches.set(sym['MOBS-STEP'],{creature:true});
watches.set(bSym.ITEM_MOTION,{motion:true});
const bankOffset=16+23*8192;
for(let a=bSym.MIX_EIGHT;a<bSym.MIX_EIGHT+80;a++){
  const o=bankOffset+a-0xc000;if(rom[o]===0x20&&readWord(rom,o+1)===bSym.ITEM_MOTION){watches.set(a+3,{motionEnd:true});break;}
}
assert([...watches.values()].some(w=>w.motionEnd));
let n,irqCycles=0,parts={},starts={},irqStarts={},active=false,worst,completed=0,motionCalls=0,soundTicks=0,maxCreatures=0,soundStart,soundInNmi=0,creatureStart,screenPixels=0,previousCam,previousMoved=false,waitStart,waitCpu=0,pairRaw=0,worstSteady,totalWork=0,itemWant,itemChecks=0;
function add(label,v){parts[label]=(parts[label]||0)+Math.round(v);}
const signed=v=>v<<16>>16;
function referenceItem(m,slot){
  const o={x:objectWord(m,slot,2),y:objectWord(m,slot,4),vx:signed(objectWord(m,slot,6)),vy:signed(objectWord(m,slot,8))};
  const time=get(m,'ITEM_TIME'),fraction=v=>Math.abs(v)&255;
  const pixels=v=>Math.sign(v)*((Math.abs(v)>>8)+(fraction(v)&&time%Math.round(256/fraction(v))===0?1:0));
  const blocks=[];
  for(let i=0;i<m.ram[sym.SOLIDS_COUNT];i++){const a=sym.SOLID_SOURCE-0x6000+4*i;blocks.push({x:readWord(m.prgRam,a),y:readWord(m.prgRam,a+2)});}
  function hit(x,y,w,h){
    for(let r=y>>4;r<=(y+h-1)>>4;r++)for(let c=x>>4;c<=(x+w-1)>>4;c++)
      if(c<0||r<0||c>=42||r>=34||kindFlags[m.prgRam[r*42+c]]&1)return true;
    return blocks.some(b=>x<b.x+16&&b.x<x+w&&y<b.y+16&&b.y<y+h);
  }
  for(const [axis,d] of [['x',pixels(o.vx)],['y',pixels(o.vy)]]){
    const sign=Math.sign(d);
    for(let i=0;i<Math.abs(d);i++){
      const x=o.x-4,y=o.y-4;
      const blocked=axis==='x'?hit(x+(sign>0?8:-1),y,1,8):hit(x,y+(sign>0?8:-1),8,1);
      if(blocked)break;
      o[axis]+=sign;
    }
  }
  const x=o.x-4,y=o.y-4,ground=hit(x,y+8,8,1),top=hit(x,y-1,8,1),side=hit(x-1,y,1,8)||hit(x+8,y,1,8);
  if(!ground)o.vy=Math.min(o.vy+154,2048);
  if(side)o.vx=Math.round(-o.vx/2);
  if(top&&o.vy<0)o.vy=Math.round(-o.vy*4/5);
  if(ground){o.vy=o.vy>256?Math.round(-o.vy/2):0;o.vx=Math.abs(o.vx)<26?0:Math.round(o.vx*3/10);}
  return {slot,o,contact:+ground+2*top+4*side};
}
const palette=data.subarray(0x500,0x520);
function tilePixel(bank,tile,x,y){
  const a=bank*4096+tile*16+y;
  return (chr[a]>>(7-x)&1)|((chr[a+8]>>(7-x)&1)<<1);
}
function comparePicture(m){
  const cx=get(m,'DISPX'),cy=get(m,'DISPY');
  if(previousCam){
    const moved=cx!==previousCam[0]||cy!==previousCam[1];
    assert(Math.abs(cx-previousCam[0])<=16&&Math.abs(cy-previousCam[1])<=16);
    assert(!(moved&&previousMoved));previousMoved=moved;
  }
  previousCam=[cx,cy];
  for(let y=0;y<240;y++){
    const line=[];
    if(y>=24&&y<231)for(let i=0;i<64&&line.length<8;i++){const o=m.oam.subarray(4*i,4*i+4);if(y>=o[0]+1&&y<o[0]+17)line.push(o);}
    for(let x=0;x<256;x++){
      let p=0,pal=0;
      if(y>=8&&y<16&&x>=32&&x<112)p=tilePixel(0,'NES ENGINE'.charCodeAt((x-32)>>3),x&7,y&7);
      if(y>=24&&y<231&&x>=8){
        const wx=x+cx,wy=y+cy-24,l=m.prgRam[0x910+(wy>>4)*42+(wx>>4)],e=data[0x400+l];
        p=tilePixel(e&63,data[((wy>>3&1)*2+(wx>>3&1))*256+l],wx&7,wy&7);pal=e>>6;
      }
      let want=palette[p?pal*4+p:0];
      if(x>=8)for(const o of line){
        let sx=x-o[3],sy=y-o[0]-1;if(sx<0||sx>=8)continue;
        if(o[2]&64)sx=7-sx;if(o[2]&128)sy=15-sy;
        const sp=tilePixel(3,(o[1]&254)+(sy>>3),sx,sy&7);if(!sp)continue;
        if(!p||!(o[2]&32))want=palette[16+(o[2]&3)*4+sp];break;
      }
      assert.equal(m.screen[y*256+x],want,'mixed picture '+x+','+y+' camera '+cx+','+cy);
    }
  }
  screenPixels+=61440;
}
n=initializeRam(createNes(rom,{watch:[...watches.keys()],onExec(pc){
  const w=watches.get(pc),raw=n.cycles;
  if(w.motion){if(n.ram[sym.MAPPER_BANK]===0x97){motionCalls++;itemWant=referenceItem(n,n.state.x);}return;}
  if(w.motionEnd){if(n.ram[sym.MAPPER_BANK]===0x97&&itemWant){const {slot,o,contact}=itemWant;for(const [key,lo] of [['x',2],['y',4],['vx',6],['vy',8]])assert.equal(signed(objectWord(n,slot,lo)),o[key]||0,'bank item '+slot+' '+key);assert.equal(n.state.a,contact,'bank item contact');itemChecks++;itemWant=null;}return;}
  if(w.sound){soundTicks++;soundStart=raw;return;}
  if(w.soundEnd){if(soundStart!=null){soundInNmi=raw-soundStart;if(active)add('sound',soundInNmi);soundStart=null;}return;}
  if(w.interruptStart){irqStarts[w.interruptStart]=raw;if(w.interruptStart==='NMI')soundInNmi=0;return;}
  if(w.interruptEnd){const label=w.interruptEnd,t=irqStarts[label];if(t!=null){const cost=raw-t+13;irqCycles+=cost;if(active)add(label,cost-(label==='NMI'?soundInNmi:0));delete irqStarts[label];}return;}
  const c=raw-irqCycles;
  if(w.waitStart){if(active&&waitStart==null)waitStart=c;return;}
  if(w.waitEnd&&waitStart!=null){waitCpu+=c-waitStart;waitStart=null;}
  if(w.creature){creatureStart=c;return;}
  if(w.frame){
    if(active){
      const sum=Object.values(parts).reduce((a,b)=>a+b,0);
      const work=Math.round(raw-pairRaw-waitCpu);
      parts['dispatch/other']=work-sum;
      const result={cycles:work,step:get(n,'MIX_STEPS'),parts:{...parts},creatures:maxCreatures};
      if(!worst||work>worst.cycles)worst=result;
      if(completed>0&&(!worstSteady||work>worstSteady.cycles))worstSteady=result;
      totalWork+=work;completed++;
    }
    active=true;parts={};starts={};pairRaw=raw;waitCpu=0;
    return;
  }
  if(w.begin)starts[w.begin]=c;
  if(w.end&&starts[w.end]!=null){
    if(w.end==='wake/block/creatures'&&creatureStart!=null){add('wake/block',creatureStart-starts[w.end]);add('creatures',c-creatureStart);creatureStart=null;}
    else add(w.end,c-starts[w.end]);
    delete starts[w.end];
  }
},onFrame(m){if(m.ram[sym.FRAMES]||screenPixels)comparePicture(m);}}), 'random');
for(let i=0;i<3;i++)n.frame();
// The terrain/LOOK art comes from the same geometric fixture as step.js.
// Creature/item physics and sound are actual production routines.
n.prgRam.set(data.subarray(0x600,0x600+42*34),0);
n.prgRam.set(data.subarray(0xc00,0xc00+42*34),0x910);
// An aligned starting push block may become unaligned through hero motion.
n.prgRam[11*42+8]=KIND.pushBlock;
const entries=[];
for(const [type,positions] of [[THING.snake,[[4,11],[6,11],[10,11],[14,11]]],[THING.bat,[[5,8],[8,7],[12,8],[16,6]]],[THING.spiderHang,[[4,5],[9,5],[13,5],[17,5]]]]){
  assert.ok(type);for(const [x,y] of positions)entries.push(type,x,y,0);
}
n.prgRam.set([...entries,0],0x1220);
set(n,'MIX_OFFGRID',process.argv.includes('--aligned')?0:1);
set(n,'MIX_START',1);
for(let i=0;i<30&&!n.ram[sym.FRAMES];i++)n.frame();
assert.ok(n.ram[sym.FRAMES]);
const begin=get(n,'MIX_STEPS'),beginSound=soundTicks,beginMotion=motionCalls;
for(let i=0;i<180;i++){
  n.pad=i%100<40?1:i%100<80?2:0;
  if(i%36<10)n.pad|=128;
  n.frame();
  let creatures=0;for(let s=0;s<56;s++)if(field(n,s,0)&&(field(n,s,1)&2))creatures++;
  maxCreatures=Math.max(maxCreatures,creatures);
}
const steps=get(n,'MIX_STEPS')-begin,late=n.ram[sym.LATE];
assert(steps>20&&completed>20&&motionCalls-beginMotion>=8*(steps-1));
assert(maxCreatures>=6&&soundTicks-beginSound>=175);
assert.equal(n.warnings.size,0);
assert(itemChecks>=8*(steps-1));
assert(Math.abs(get(n,'MIX_ITEM_STEPS')-get(n,'MIX_STEPS'))<=1);
console.log({offgrid:!process.argv.includes('--aligned'),steps,late,completed,creatures:maxCreatures,itemMotionCalls:motionCalls-beginMotion,itemChecks,soundTicks:soundTicks-beginSound,screenPixels,mean:Math.round(totalWork/completed),worst,worstSteady});
console.log('measured pair including actual interrupts: '+worst.cycles+' cycles; steady peak '+worstSteady.cycles+' cycles; '+late+' late pictures');
const rgba=Buffer.alloc(256*240*4);
n.screen.forEach((v,i)=>rgba.writeUInt32BE((createNes.PALETTE[v]*256+255)>>>0,i*4));
fs.writeFileSync(path.join(dir,'mixed.png'),encodePng({w:256,h:240,data:rgba}));
