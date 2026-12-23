#!/usr/bin/env node
// Real-parts load on a generated geometric fixture. One instrumented emulator
// run measures completed atomic pairs, with no synthetic cycle delays.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const createNes=require('../nes'),{initializeRam}=require('./ram-init');
const {encodePng}=require('../../tools/png'),{THING}=require('../../compiler/things'),{KIND,kindFlags}=require('../../compiler/kinds');
const usual=process.argv.includes('--usual'),itemCount=usual?2:8,firstItem=64-itemCount;
const windows=process.argv.includes('--windows');
const dir=path.resolve(__dirname,'../../build/engine/mixed'+(process.argv.includes('--work')?'-work':'')+(windows?'-windows':'')),rom=fs.readFileSync(path.join(dir,'mixed.nes'));
if(windows)assert.equal(rom[5],16,'128 KB window CHR');
const data=fs.readFileSync(path.join(dir,'stress-data.bin')),chr=fs.readFileSync(path.join(dir,'stress.chr'));
const sym=Object.fromEntries(fs.readFileSync(path.join(dir,'mixed.sym'),'utf8').trim().split('\n').map(s=>[s.slice(5),parseInt(s,16)]));
const rasterBurst=process.argv.includes('--raster-burst');
const audit=rasterBurst||process.argv.includes('--raster')?require('./raster-audit').rasterAudit(sym):null;
const bSym=Object.fromEntries(fs.readFileSync(path.join(dir,'motion.sym'),'utf8').trim().split('\n').map(s=>[s.slice(5),parseInt(s,16)]));
const readWord=(m,a)=>m[a]|m[a+1]<<8;
const get=(n,name)=>readWord(n.ram,sym[name]);
const set=(n,name,v)=>{const a=sym[name];n.ram[a]=v;n.ram[a+1]=v>>8;};
const objectStart=0x14a0,field=(n,slot,f)=>n.prgRam[objectStart+64*f+slot];
const objectWord=(n,slot,lo)=>field(n,slot,lo)|field(n,slot,lo+1)<<8;
const stageNames=['MIX-HERO','MIX-STREAM','MIX-CREATURES','MIX-ITEMS','MIX-DRAW','MIX-COMMIT'];
const stageLabels=['hero','camera/dirty','wake/block/creatures','moving items','draw','commit'];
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
const drawStats={},drawPaths={},itemStats={},lastContacts=new Map(),poseStats={count:0,total:0,max:0};
let drawEntry,poseEntry,expectedSprites;
for(const name of ['DRAW_SIMPLE','DRAW_PRECOMP']){
  watches.set(sym[name],{drawObject:name});
  calls('DRAW_OBJECTS',name,pc=>watches.set(pc,{drawObjectEnd:name}));
  calls('DRAW_WINDOW_OBJECT',name,pc=>watches.set(pc,{drawObjectEnd:name}));
}
watches.set(sym.MIX_POSE,{pose:true});calls('MIX-DRAW','MIX_POSE',pc=>watches.set(pc,{poseEnd:true}));
watches.set(sym['DRAW-OBJECTS'],{spriteList:true});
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
const bankOffset=16+24*8192;
for(let a=bSym.MIX_EIGHT;a<bSym.MIX_EIGHT+80;a++){
  const o=bankOffset+a-0xc000;if(rom[o]===0x20&&readWord(rom,o+1)===bSym.ITEM_MOTION){watches.set(a+3,{motionEnd:true});break;}
}
assert([...watches.values()].some(w=>w.motionEnd));
let n,irqCycles=0,parts={},starts={},irqStarts={},active=false,worst,completed=0,motionCalls=0,soundTicks=0,maxCreatures=0,soundStart,soundInNmi=0,creatureStart,screenPixels=0,previousCam,previousMoved=false,waitStart,waitCpu=0,pairRaw=0,worstSteady,totalWork=0,itemWant,itemChecks=0,stagePeaks={},stageMeans={},scrolls=0,heroMinY=Infinity,heroMaxY=0,heroMinX=Infinity,heroMaxX=0,restMin=Infinity,restMax=0,throttledSteps=0,fullLoadSteps=0,minAwake=64,maxAwake=0,worstFullLoad;
function add(label,v){parts[label]=(parts[label]||0)+Math.round(v);}
const signed=v=>v<<16>>16;
function referenceItem(m,slot){
  const o={x:objectWord(m,slot,2),y:objectWord(m,slot,4),vx:signed(objectWord(m,slot,6)),vy:signed(objectWord(m,slot,8))};
  const prior={...o};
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
  return {slot,o,prior,contact:+ground+2*top+4*side};
}
const frameData=data.subarray(0x4000,0x6000);
function expectedOam(m){
  const list=[];
  for(let i=0;i<64&&list.length<64;i++){
    const slot=(m.ram[sym.ROTATE]+i)&63,frame=field(m,slot,15);
    if(!field(m,slot,0)||(field(m,slot,1)&5)!==1||frame>=frameData[0])continue;
    const base=readWord(frameData,1+2*frame),flip=field(m,slot,14)&1;
    for(let j=0;j<frameData[base]&&list.length<64;j++){
      const a=base+1+4*j,dx=frameData[a+3]<<24>>24,dy=frameData[a]<<24>>24;
      const x=objectWord(m,slot,2)-get(m,'CAMX')+(flip?-8-dx:dx);
      const y=objectWord(m,slot,4)-get(m,'CAMY')+23+dy;
      if(x>=0&&x<=255&&y>=23&&y<=214)list.push([y,frameData[a+1],frameData[a+2]^(flip?64:0),x]);
    }
  }
  return list;
}
function compareOam(m,list){
  for(let i=0;i<64;i++){
    const a=0x200+4*i;
    if(i<list.length)assert.deepEqual([...m.ram.subarray(a,a+4)],list[i],'mixed sprite '+i);
    else assert.equal(m.ram[a],248);
  }
}
const palette=data.subarray(0x500,0x520);
function tilePixel(bank,tile,x,y){
  const a=bank*4096+tile*16+y;
  return (chr[a]>>(7-x)&1)|((chr[a+8]>>(7-x)&1)<<1);
}
function spritePixel(tile,x,y){
  if(!windows)return tilePixel(3,(tile&254)+(y>>3),x,y&7);
  const slot=(tile&1)*4+(tile>>6),a=(32+slot)*1024+((tile&0x3e)+(y>>3))*16+(y&7);
  return (chr[a]>>(7-x)&1)|((chr[a+8]>>(7-x)&1)<<1);
}
function comparePicture(m){
  const cx=get(m,'DISPX'),cy=get(m,'DISPY');
  if(previousCam){
    const moved=cx!==previousCam[0]||cy!==previousCam[1];
    assert(Math.abs(cx-previousCam[0])<=16&&Math.abs(cy-previousCam[1])<=16);
    assert(!(moved&&previousMoved));previousMoved=moved;if(moved)scrolls++;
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
        const sp=spritePixel(o[1],sx,sy);if(!sp)continue;
        if(!p||!(o[2]&32))want=palette[16+(o[2]&3)*4+sp];break;
      }
      assert.equal(m.screen[y*256+x],want,'mixed picture '+x+','+y+' camera '+cx+','+cy);
    }
  }
  screenPixels+=61440;
}
n=initializeRam(createNes(rom,{watch:[...watches.keys(),...(audit?.watch||[])],writes:audit?.writes,ppuPhase:process.env.RASTER_PHASE==null?undefined:+process.env.RASTER_PHASE,onWrite(addr,value){audit?.write(n,addr,value);},onExec(pc){
  audit?.exec(n,pc);
  const w=watches.get(pc),raw=n.cycles;
  if(w.motion){if(n.ram[sym.MAPPER_BANK]===0x98){motionCalls++;itemWant=referenceItem(n,n.state.x);itemWant.start=raw-irqCycles;}return;}
  if(w.motionEnd){if(n.ram[sym.MAPPER_BANK]===0x98&&itemWant){const {slot,o,contact}=itemWant;for(const [key,lo] of [['x',2],['y',4],['vx',6],['vy',8]])assert.equal(signed(objectWord(n,slot,lo)),o[key]||0,'bank item '+slot+' '+key);assert.equal(n.state.a,contact,'bank item contact');const before=itemWant.prior,old=lastContacts.get(slot)||0;lastContacts.set(slot,contact);const bounce=(before.vx&&o.vx&&Math.sign(before.vx)!==Math.sign(o.vx))||(before.vy&&o.vy&&Math.sign(before.vy)!==Math.sign(o.vy));const category=!contact?'free':bounce?'bounce':old&contact?'sliding':'first contact';const near=n.ram[bSym.DYN_NEAR_COUNT]?'near block':'grid';const key=near+' '+category,r=itemStats[key]??={calls:0,total:0,peak:0};const span=raw-irqCycles-itemWant.start;r.calls++;r.total+=span;r.peak=Math.max(r.peak,span);itemChecks++;itemWant=null;}return;}
  if(w.sound){soundTicks++;soundStart=raw;return;}
  if(w.soundEnd){if(soundStart!=null){soundInNmi=raw-soundStart;if(active)add('sound',soundInNmi);soundStart=null;}return;}
  if(w.interruptStart){irqStarts[w.interruptStart]=raw;if(w.interruptStart==='NMI')soundInNmi=0;return;}
  if(w.interruptEnd){const label=w.interruptEnd,t=irqStarts[label];if(t!=null){const cost=raw-t+13;irqCycles+=cost;if(active)add(label,cost-(label==='NMI'?soundInNmi:0));delete irqStarts[label];}return;}
  const c=raw-irqCycles;
  if(w.spriteList){expectedSprites=expectedOam(n);return;}
  if(w.pose){poseEntry=c;return;}
  if(w.poseEnd){const span=c-poseEntry;poseStats.count++;poseStats.total+=span;poseStats.max=Math.max(poseStats.max,span);return;}
  if(w.drawObject){const slot=n.state.x;const kind=slot>=firstItem?"item":slot===n.ram[sym.MIX_HERO_SLOT]?"hero":"creature";drawEntry={c,kind,oam:n.ram[sym.OAMNEXT],method:w.drawObject};return;}
  if(w.drawObjectEnd&&drawEntry){const r=drawStats[drawEntry.kind]??={count:0,sprites:0,total:0,max:0};const span=c-drawEntry.c;r.count++;const count=((n.ram[sym.OAMNEXT]-drawEntry.oam)&255)/4;r.sprites+=count;r.total+=span;r.max=Math.max(r.max,span);const key=drawEntry.method==='DRAW_SIMPLE'?'simple':n.ram[sym.SAFEPIECE]?'interior':'clipped';const v=drawPaths[key]??={calls:0,sprites:0,total:0,max:0};v.calls++;v.sprites+=count;v.total+=span;v.max=Math.max(v.max,span);drawEntry=null;return;}
  if(w.waitStart){if(active&&waitStart==null)waitStart=c;return;}
  if(w.waitEnd&&waitStart!=null){waitCpu+=c-waitStart;waitStart=null;}
  if(w.creature){creatureStart=c;return;}
  if(w.frame){
    if(active){
      const sum=Object.values(parts).reduce((a,b)=>a+b,0);
      const work=Math.round(raw-pairRaw-waitCpu);
      parts['dispatch/other']=work-sum;
      let awake=0;for(let slot=0;slot<64;slot++)if(field(n,slot,0)&&(field(n,slot,1)&3)===3)awake++;
      minAwake=Math.min(minAwake,awake);maxAwake=Math.max(maxAwake,awake);
      const result={cycles:work,step:get(n,'MIX_STEPS'),parts:{...parts},creatures:awake};
      if(awake===(usual?5:11)){fullLoadSteps++;if(!worstFullLoad||work>worstFullLoad.cycles)worstFullLoad=result;}
      if(!worst||work>worst.cycles)worst=result;
      if(completed>0&&(!worstSteady||work>worstSteady.cycles))worstSteady=result;
      for(const [part,cycles] of Object.entries(parts)){
        stagePeaks[part]=Math.max(stagePeaks[part]||0,cycles);
        stageMeans[part]=(stageMeans[part]||0)+cycles;
      }
      if(n.ram[sym.THROTTLE])throttledSteps++;
      totalWork+=work;completed++;
    }
    active=true;parts={};starts={};pairRaw=raw;waitCpu=0;
    return;
  }
  if(w.begin==='camera/dirty'&&rasterBurst&&!n.ram[sym.QCOUNT]){
    if(get(n,'MIX_STEPS')===0){
      // Exercise staging two rows and committing two columns with a full queue.
      set(n,'TARGETX',Math.min(get(n,'MAXX'),get(n,'CAMX')+16));
      set(n,'TARGETY',Math.min(get(n,'MAXY'),get(n,'CAMY')+16));
    }
    // Queue existing LOOK cells unchanged, exercising both dirty budgets with
    // actual scrolling and audio while preserving the independent picture oracle.
    const col=Math.min(33,(get(n,'CAMX')>>4)+2),row=Math.min(29,(get(n,'CAMY')>>4)+2);
    const queue=sym.QUEUE>=0x6000?n.prgRam:n.ram;
    const offset=sym.QUEUE>=0x6000?sym.QUEUE-0x6000:sym.QUEUE;
    for(let i=0;i<32;i++){queue[offset+2*i]=col+(i&7);queue[offset+2*i+1]=row+(i>>3);}
    n.ram[sym.QHEAD]=n.ram[sym.QTAIL]=0;n.ram[sym.QCOUNT]=32;
  }
  if(w.begin)starts[w.begin]=c;
  if(w.end==='draw'&&expectedSprites){compareOam(n,expectedSprites);expectedSprites=null;}
  if(w.end&&starts[w.end]!=null){
    if(w.end==='wake/block/creatures'&&creatureStart!=null){add('wake/block',creatureStart-starts[w.end]);add('creatures',c-creatureStart);creatureStart=null;}
    else add(w.end,c-starts[w.end]);
    delete starts[w.end];
  }
},onFrame(m){if(m.ram[sym.FRAMES]||screenPixels)comparePicture(m);}}), 'random');
for(let i=0;i<20&&get(n,'MIX_START')!==65535;i++)n.frame();
assert.equal(get(n,'MIX_START'),65535,'mixed fixture ready for terrain');
// The terrain/LOOK art comes from the same geometric fixture as step.js.
// Creature/item physics and sound are actual production routines.
n.prgRam.set(data.subarray(0x600,0x600+42*34),0);
n.prgRam.set(data.subarray(0xc00,0xc00+42*34),0x910);
// An aligned starting push block may become unaligned through hero motion.
n.prgRam[11*42+8]=KIND.pushBlock;
// Keep the usual run on a continuous floor so the hero can repeatedly jump.
if(usual)for(let col=1;col<41;col++)n.prgRam[12*42+col]=1;
const entries=[];
const creaturesToPlace=usual?[[THING.snake,[[10,11],[14,11]]],[THING.bat,[[5,8],[12,8]]],[THING.spiderHang,[[9,5]]]]:[[THING.snake,[[4,11],[6,11],[10,11],[14,11]]],[THING.bat,[[5,8],[8,7],[12,8],[16,6]]],[THING.spiderHang,[[4,5],[9,5],[13,5],[17,5]]]];
for(const [type,positions] of creaturesToPlace){
  assert.ok(type);for(const [x,y] of positions)entries.push(type,x,y,0);
}
n.prgRam.set([...entries,0],0x1220);
set(n,'MIX_OFFGRID',process.argv.includes('--aligned')?0:1);
set(n,'MIX_USUAL',+usual);
set(n,'MIX_START',1);
for(let i=0;i<30&&!n.ram[sym.FRAMES];i++)n.frame();
assert.ok(n.ram[sym.FRAMES]);
const begin=get(n,'MIX_STEPS'),beginSound=soundTicks,beginMotion=motionCalls;
for(let i=0;i<180;i++){
  n.pad=usual?(i<8?0:i<130?1:2):i%100<40?1:i%100<80?2:0;
  if(usual?i%36>=8&&i%36<18:i%36<10)n.pad|=128;
  n.frame();
  let creatures=0;for(let s=0;s<56;s++)if(field(n,s,0)&&(field(n,s,1)&2))creatures++;
  maxCreatures=Math.max(maxCreatures,creatures);
  let resting=0;for(let s=0;s<64;s++)if(field(n,s,0)&&(field(n,s,1)&4))resting++;
  restMin=Math.min(restMin,resting);restMax=Math.max(restMax,resting);
  const x=readWord(n.prgRam,sym.H_X-0x6000),y=readWord(n.prgRam,sym.H_Y-0x6000);
  heroMinX=Math.min(heroMinX,x);heroMaxX=Math.max(heroMaxX,x);heroMinY=Math.min(heroMinY,y);heroMaxY=Math.max(heroMaxY,y);
}
const steps=get(n,'MIX_STEPS')-begin,late=n.ram[sym.LATE];
assert(steps>20&&completed>20&&motionCalls-beginMotion>=itemCount*(steps-1));
assert(maxCreatures>=(usual?5:6)&&soundTicks-beginSound>=175,JSON.stringify({maxCreatures,sound:soundTicks-beginSound,steps,restMin,restMax,scrolls,heroMinX,heroMaxX,heroMinY,heroMaxY}));
if(usual){assert(fullLoadSteps>=20,'five awake creatures for at least twenty completed steps');assert.equal(restMin,12);assert.equal(restMax,12);assert(scrolls>0&&heroMaxX-heroMinX>64&&heroMinY<172&&heroMaxY<200,JSON.stringify({scrolls,heroMinX,heroMaxX,heroMinY,heroMaxY}));}
assert.equal(n.warnings.size,0);
assert(itemChecks>=itemCount*(steps-1));
assert(Math.abs(get(n,'MIX_ITEM_STEPS')-get(n,'MIX_STEPS'))<=1);
console.log({usual,restMin,restMax,fullLoadSteps,minAwake,maxAwake,scrolls,heroRange:[heroMinX,heroMaxX,heroMinY,heroMaxY],throttledSteps,offgrid:!process.argv.includes('--aligned'),steps,late,completed,creatures:maxCreatures,itemMotionCalls:motionCalls-beginMotion,itemChecks,soundTicks:soundTicks-beginSound,screenPixels,mean:Math.round(totalWork/completed),worst,worstSteady,worstFullLoad});
console.log('stage mean and peak:',Object.fromEntries(Object.entries(stageMeans).map(([k,total])=>[k,[Math.round(total/completed),stagePeaks[k]]])));
console.log('mean of item motion:',Math.round(Object.values(itemStats).reduce((a,v)=>a+v.total,0)/itemChecks));
console.log('draw object profile:',Object.fromEntries(Object.entries(drawStats).map(([k,v])=>[k,{calls:v.count,sprites:v.sprites,mean:Math.round(v.total/v.count),peak:v.max}])),'pose:',{mean:Math.round(poseStats.total/poseStats.count),peak:poseStats.max});
console.log('draw paths:',Object.fromEntries(Object.entries(drawPaths).map(([k,v])=>[k,{calls:v.calls,sprites:v.sprites,mean:Math.round(v.total/v.calls),peak:v.max}])));
console.log('item motion profile:',Object.fromEntries(Object.entries(itemStats).map(([k,v])=>[k,{calls:v.calls,mean:Math.round(v.total/v.calls),peak:Math.round(v.peak)}])));
console.log('measured pair including actual interrupts: '+worst.cycles+' cycles; steady peak '+worstSteady.cycles+' cycles; '+late+' late pictures');
if(audit)console.log('raster audit:',JSON.stringify(audit.summary()));
const rgba=Buffer.alloc(256*240*4);
n.screen.forEach((v,i)=>rgba.writeUInt32BE((createNes.PALETTE[v]*256+255)>>>0,i*4));
fs.writeFileSync(path.join(dir,'mixed.png'),encodePng({w:256,h:240,data:rgba}));
