#!/usr/bin/env node
// H8a cartridge vs the frozen reference. Compare at the step boundary.
// The initial milestone projects generated mines to its item types, excluding
// H8b-H8d behavior and disabling creature AI, without modifying world.js.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const createNes=require('../nes'),W=require('../../reference/world'),H=require('../../reference/hero'),C=require('../../reference/creatures');
const {generate}=require('../../reference/gen'),{THING,things}=require('../../compiler/things'),{KIND}=require('../../compiler/kinds');
const dir=path.resolve(__dirname,'../../build/hero/item-game');
const rom=fs.readFileSync(path.join(dir,'item-game.nes'));
const sym=Object.fromEntries(fs.readFileSync(path.join(dir,'item-game.sym'),'utf8').trim().split('\n').map(l=>[l.slice(5),parseInt(l,16)]));
const profiling=process.argv.includes('--profile')||process.argv.includes('--profile-load'),dearest=[];
// Exclusive CPU cycles, including native instructions and cross-bank stubs.
// Use physical ROM addresses so words in banks 18 and 19 are distinct.
function wordProfile(){
    const entries=fs.readFileSync(path.join(dir,'item-game.mlb'),'utf8').split('\n').filter(s=>s.startsWith('NesPrgRom:')).map(s=>{
        const [,address,,name]=s.split(':');return [parseInt(address,16),name];
    });
    const vm=fs.readFileSync(path.resolve(__dirname,'../../forth/vm/6502.hex'),'utf8');
    for(const m of vm.matchAll(/# (F[0-9A-F]{3}) [0-9A-F]{2} (\S+)/g))entries.push([parseInt(m[1],16)-0x8000,'VM '+m[2]]);
    entries.push([0x7000,'VM dispatch'],[0x7000+fs.statSync(path.join(dir,'vm.bin')).size,'VM tail']);
    const labels=new Map(entries);
    for(let a=0;a<0x4000-24;a++){
        const p=a+16;
        if(rom[p]!==0xad||rom[p+1]!==0xce||rom[p+2]!==6||rom[p+3]!==0x48||rom[p+4]!==0xa9||rom[p+12]!==0x20)continue;
        const target=(rom[p+5]&127)*8192+rom.readUInt16LE(p+13)-0xc000;
        if(labels.has(target))entries.push([a,'bank call '+labels.get(target)]);
    }
    const lookup=[],starts=new Map(entries);let name='ROM';
    for(let a=0;a<rom.length;a++){if(starts.has(a))name=starts.get(a);lookup[a]=name;}
    const stats={};return {stats,step(n){
        const pc=n.state.pc,bank=read(n,sym.MAPPER_BANK)&127;
        const a=pc>=0xc000&&pc<0xe000?bank*8192+pc-0xc000:pc-0x8000;
        const key=lookup[a]||'other',entry=stats[key]??={count:0,cycles:0};
        if(starts.has(a))entry.count++;
        const before=n.cycles;n.instruction();entry.cycles+=Math.round(n.cycles-before);
    }};
}
const {A,B,DOWN,UP,LEFT,RIGHT,SELECT}=H.PAD,F=H.math.scalar;
const runtime={spider:0xe0,goldChunk:0xe7,bomb:0xe8,explosion:0xe9,ropeThrow:0xea,ropeEnd:0xeb,ropeTop:0xec,rope:0xed};
const typeId=type=>runtime[type]??THING[type];
const typeName=id=>Object.keys(runtime).find(k=>runtime[k]===id)||things[id]?.object?.slice(1).replace(/^./,c=>c.toLowerCase());
const fields={x:'H_X',y:'H_Y',vx:'H_VX',vy:'H_VY',ax:'H_AX',ay:'H_AY',state:'H_STATE',previousState:'H_PREVSTATE',facing:'H_FACE',half:'H_HALF',top:'H_TOP',limit:'H_LIMIT',gravity:'H_GRAV',jumpTime:'H_JTIME',released:'H_RELEASED',ladderTimer:'H_LADDER',hangCount:'H_HANG',runHeld:'H_RUNHELD',leftHeld:'H_LEFTHELD',rightHeld:'H_RIGHTHELD',pad:'H_PAD',time:'H_TIME',hp:'H_HP',stunTimer:'H_STIMER',stunned:'H_STUN',dead:'H_DEAD',bounced:'H_BOUNCED',fallTimer:'H_FALL',wallHurt:'H_WALLHURT',pushTimer:'H_PUSH',duckFrames:'H_DUCKFRAMES',whipping:'H_WHIPPING',cantJump:'H_CANTJUMP',invincible:'H_INVINCIBLE',whipTimer:'H_WHIPTIMER'};
const flags=new Set(['released','stunned','dead','bounced','whipping']);
const signed=v=>v&0x8000?v-65536:v;
function read(n,a){return a>=0x6000?n.prgRam[a-0x6000]:n.ram[a];}
function write(n,a,v){if(a>=0x6000)n.prgRam[a-0x6000]=v;else n.ram[a]=v;}
function word(n,name){let a=sym[name];return read(n,a)|read(n,a+1)<<8;}
function put(n,name,v){let a=sym[name];write(n,a,v);write(n,a+1,v>>8);}
function getField(n,name,s){return read(n,sym[name]+s);}
function putField(n,name,s,v){write(n,sym[name]+s,v);}
function fieldWord(n,name,s){return signed(getField(n,name,s)|read(n,sym[name]+s+64)<<8);}
function setFieldWord(n,name,s,v){putField(n,name,s,v);write(n,sym[name]+s+64,v>>8);}
let measure=0,startCycles=null,cycles=[];
function fresh(){
    const n=createNes(rom,{fast:true,watch:[sym['ITEM-GAME-STEP'],sym['WAKE-REST']],onExec(pc){
        if(pc===sym['ITEM-GAME-STEP'])startCycles=n.cycles;
        else if(startCycles!==null){measure=Math.round(n.cycles-startCycles);startCycles=null;}
    }});
    for(let i=0;i<6&&word(n,'DATA_BANK')!==0x82;i++)n.frame();n.frame();return n;
}
function command(n,op,pad=0,profile=null){
    put(n,'IG_TEST_PAD',pad);const done=word(n,'IG_TEST_DONE'),begin=n.cycles;put(n,'IG_TEST_OP',op);
    let count=0;while(word(n,'IG_TEST_DONE')===done){
        if(profile&&(n.state.pc===sym['ITEM-GAME-STEP']||startCycles!==null&&n.state.pc!==sym['WAKE-REST']))profile.step(n);
        else n.instruction();
        if(++count>500000)throw Error('item mailbox timeout '+JSON.stringify(n.state));
    }
    for(let i=0;i<16&&!(n.state.x===0x80&&n.state.sp===0xfd);i++)n.instruction();
    assert.equal(word(n,'IG_TEST_OP'),0);assert.equal(n.state.x,0x80,'Forth stack leak');
    return op===2?measure:Math.round(n.cycles-begin);
}
function rngState(seed,level,rolls){let x=(seed^(level*0x9e37))&65535,w=seed>>>16;if(!x)x=1;
    while(rolls--){x=(x^(x<<7))&65535;x^=x>>>9;x=(x^(x<<8))&65535;w=(w+0x6487)&65535;}
    return [x,w];}
function init(n,w,data){
    n.prgRam.set(w.kind,0);n.prgRam.set(w.look,0x910);
    put(n,'IG_TEST_X',w.hero.x);put(n,'IG_TEST_Y',w.hero.y);command(n,1);
    for(const [key,name] of Object.entries(fields))put(n,name,Number(w.hero[key]));
    let [x,r]=rngState(w.seed,w.level,data.rolls||0);put(n,'IG_RANDOM',x);write(n,sym.IG_RANDOM+2,r);write(n,sym.IG_RANDOM+3,r>>8);
    w.objects.forEach((o,s)=>{assert.ok(s<64);const type=typeId(o.type);assert.ok(type,o.type);putField(n,'OTYPE',s,type);putField(n,'OFL',s,1);putField(n,'OSOURCE',s,255);
        for(const [name,key] of [['OXL','x'],['OYL','y'],['OVXL','vx'],['OVYL','vy']])setFieldWord(n,name,s,o[key]);
        if(o.fuse!==undefined)setFieldWord(n,'OTIMERL',s,o.fuse);
        if(o.safe)putField(n,'OEXTRA',s,o.safe);
    });
    // The cartridge's level wake code increments this for new item records.
    if(w.objects.length)write(n,sym.ITEM_EPOCH,(read(n,sym.ITEM_EPOCH)+w.objects.length)&255);
    if(w.map.blocks.length){
        write(n,sym.H_BLOCKCOUNT,w.map.blocks.length);
        w.map.blocks.forEach((b,i)=>{const a=sym.H_BLOCKS+i*4;write(n,a,b.x);write(n,a+1,b.x>>8);write(n,a+2,b.y);write(n,a+3,b.y>>8);});
        command(n,3);
    }
}
function expected(o){return {type:o.type,x:o.x,y:o.y,vx:o.vx||0,vy:o.vy||0,held:!!o.held,age:o.age&65535,safe:o.safe||0,
    ...(o.type==='bomb'?{fuse:o.fuse??0}:{}),...(o.type==='explosion'?{frame:o.frame,cursor:o.terrainCursor||0}:{}),...(o.type==='ropeEnd'?{count:o.count}:{} )};}
function actual(n,s){const type=typeName(getField(n,'OTYPE',s));return {type,x:fieldWord(n,'OXL',s),y:fieldWord(n,'OYL',s),vx:fieldWord(n,'OVXL',s),vy:fieldWord(n,'OVYL',s),held:!!getField(n,'OHOLDER',s),age:(word(n,'H_TIME')-fieldWord(n,'OXF',s))&65535,safe:type==='explosion'?0:getField(n,'OEXTRA',s),
    ...(type==='bomb'?{fuse:fieldWord(n,'OTIMERL',s)}:{}),...(type==='explosion'?{frame:getField(n,'OFRAME',s),cursor:getField(n,'OTIMERL',s)}:{}),...(type==='ropeEnd'?{count:getField(n,'OFRAME',s)}:{})};}
function compare(n,w,where){
    for(const [key,name] of Object.entries(fields)){
        const raw=word(n,name),got=flags.has(key)?!!raw:signed(raw);
        assert.equal(got,flags.has(key)?w.hero[key]:(w.hero[key]||0),`${where} hero.${key}`);
    }
    assert.equal(word(n,'IG_COUNT'),w.objects.length,`${where} object count`);
    for(let i=0;i<w.objects.length;i++){
        const slot=read(n,sym.IG_ORDER+i);assert.deepEqual(actual(n,slot),expected(w.objects[i]),`${where} slot ${slot} ordered ${i}, flags ${getField(n,'OFL',slot)}, status ${getField(n,'OSTATUS',slot)}, rest ${getField(n,'REST_COL',slot)},${getField(n,'REST_ROW',slot)}, changed ${w.changes.join(',')}`);
    }
    for(const [key,name] of [['bombs','IG_BOMBS'],['ropes','IG_ROPES'],['mode','IG_MODE'],['money','IG_MONEY'],['pendingMoney','IG_PENDING'],['collectCounter','IG_COLLECT_COUNTER']])assert.equal(word(n,name),w[key],`${where} ${key}`);
    assert.equal(read(n,sym.H_ROPECOUNT),w.map.ropes.length,`${where} ladder segments`);
    assert.equal(read(n,sym.H_BLOCKCOUNT),w.map.blocks.length,`${where} block count`);
    for(let i=0;i<w.map.blocks.length;i++){
        const a=sym.H_BLOCKS+i*4,b=w.map.blocks[i];
        assert.equal(read(n,a)|read(n,a+1)<<8,b.x,`${where} block x`);
        assert.equal(read(n,a+2)|read(n,a+3)<<8,b.y,`${where} block y`);
    }
    assert.equal(signed(word(n,'IG_HELD')),w.held?read(n,sym.IG_ORDER+w.objects.indexOf(w.held)):-1,`${where} held slot`);
    const overlays=new Map();
    for(let s=0;s<64;s++)if(getField(n,'OFL',s)&4){
        const cell=(getField(n,'REST_ROW',s)&63)*w.cols+(getField(n,'REST_COL',s)&63);
        assert.ok(!overlays.has(cell),`${where} overlapping rest overlays`);
        assert.equal(read(n,0x6910+cell),getField(n,'REST_NEWLOOK',s),`${where} overlay LOOK ${cell}`);
        overlays.set(cell,getField(n,'REST_OLDLOOK',s));
    }
    for(let i=0;i<w.kind.length;i++){assert.equal(read(n,0x6000+i),w.kind[i],`${where} KIND ${i}`);assert.equal(overlays.get(i)??read(n,0x6910+i),w.look[i],`${where} underlying LOOK ${i}`);}
    assert.equal(word(n,'IG_FAILED'),0,`${where} allocation/edit failed`);
}
function fixture(){const cols=42,rows=34,kind=new Uint8Array(cols*rows);
    for(let r=0;r<rows;r++){kind[r*cols]=KIND.border;kind[r*cols+cols-1]=KIND.border;}
    kind.fill(KIND.border,0,cols);kind.fill(KIND.border,cols*10,cols*11);kind.fill(KIND.border,cols*33);
    kind[9*cols+2]=KIND.entrance;kind[9*cols+35]=KIND.exit;
    return {cols,rows,kind,look:new Uint8Array(kind.length),things:Uint8Array.of(0)};
}
function projection(data){const kind=data.kind.slice(),good=new Set(['oRock','oJar','oSkull']);
    for(let i=0;i<kind.length;i++){
        if([KIND.pushBlock,KIND.arrowLeft,KIND.arrowRight,KIND.sacAltarLeft,KIND.sacAltarRight].includes(kind[i]))kind[i]=KIND.brick;
        else if([KIND.spikes,KIND.web].includes(kind[i]))kind[i]=KIND.empty;
    }
    const list=[];for(let i=0;data.things[i];i+=4)if(good.has(things[data.things[i]]?.object))list.push(...data.things.slice(i,i+4));
    // Hidden gold-bearing brick loot belongs to H8b. Keep the generated geometry.
    return {...data,kind,things:Uint8Array.from([...list,0]),objects:undefined};
}
C.step=()=>{};C.hit=()=>{};
let blastWorst=0,blastWhere='';
function run(label,data,seed,level,setup,pads){const w=W.createWorld(level,seed,{map:data});setup?.(w);const n=fresh();init(n,w,data);const start=cycles.length;
    for(let i=0;i<pads.length;i++){const p=pads[i],blasting=w.objects.some(o=>o.type==='explosion');w.step(p);try{
        const measured=command(n,2,p);cycles.push(measured);
        if((blasting||w.objects.some(o=>o.type==='explosion'))&&measured>blastWorst){blastWorst=measured;blastWhere=`${label}:${i}`;}
        compare(n,w,`${label}:${i} pad ${p}`);
    }catch(e){console.error('world hero',w.hero,'items',w.objects.map(expected),'bank',read(n,sym.MAPPER_BANK));throw e;}}
    // Check the next draw from the cartridge state without advancing the ROM.
    let x=word(n,'IG_RANDOM'),r=read(n,sym.IG_RANDOM+2)|read(n,sym.IG_RANDOM+3)<<8;
    x=(x^(x<<7))&65535;x^=x>>>9;x=(x^(x<<8))&65535;r=(r+0x6487)&65535;
    assert.equal(Math.floor(((x+r)&65535)*65535/65536),w.roll(65535),`${label} next RNG draw`);
    const sample=cycles.slice(start),tail=sample.slice(-10);
    if(profiling&&(process.argv.includes('--profile-load')?label==='eight moving rocks':label.startsWith('generated ')))for(let i=0;i<sample.length;i++){
        dearest.push({label,data,seed,level,setup,pads,step:i,cycles:sample[i]});
        dearest.sort((a,b)=>b.cycles-a.cycles);dearest.length=Math.min(5,dearest.length);
    }
    console.log('PASS',label,pads.length,'mean',Math.round(sample.reduce((a,b)=>a+b,0)/sample.length),'worst',Math.max(...sample),'last ten max',Math.max(...tail));return n;
}
const hold=(n,p=0)=>Array(n).fill(p);
if(process.argv.includes('--directed')){
    run('rock pickup and throw',fixture(),123,1,w=>w.spawn('rock',44,152),[DOWN|B,0,B,...hold(55)]);
    run('skull aimed throw',fixture(),123,1,w=>w.spawn('skull',44,152),[DOWN|B,0,UP|B,...hold(55)]);
    run('rock low throw',fixture(),123,1,w=>w.spawn('rock',44,152),[DOWN|B,0,DOWN|B,...hold(55)]);
    run('blast forced drop',fixture(),123,1,w=>{
        w.spawn('rock',44,152);w.spawn('bomb',40,152,{fuse:2});
    },[DOWN|B,...hold(40)]);
    run('whip',fixture(),123,1,null,[B,...hold(20)]);
    run('jar',fixture(),123,1,w=>w.spawn('jar',56,152),[B,...hold(20)]);
    // These seeds cover every branch of the jar's successive drop rolls.
    for(const seed of [1,2,3,4,11,15,16,17])run('jar drop seed '+seed,fixture(),seed,1,w=>w.spawn('jar',56,152),[B,...hold(35)]);
    run('bomb fuse',fixture(),123,1,null,[SELECT|B,...hold(150)]);
    run('low bomb',fixture(),123,1,null,[SELECT|B|DOWN,...hold(150)]);
    run('high bomb',fixture(),123,1,null,[SELECT|B|UP,...hold(150)]);
    run('mode cycle',fixture(),123,1,null,[SELECT,0,B,0,SELECT,0,B,...hold(150)]);
    const blast=fixture();for(let r=8;r<=10;r++)for(let c=7;c<=8;c++)blast.kind[r*blast.cols+c]=KIND.brick;
    run('blast terrain and chain',blast,123,1,w=>{
        w.spawn('bomb',112,124,{fuse:1});w.spawn('bomb',104,124,{fuse:100});
    },hold(30));
    run('three explosions queue',fixture(),123,1,w=>{
        for(const x of [104,168,232])w.spawn('bomb',x,120,{fuse:1});
    },hold(35));
    run('rope',fixture(),123,1,null,[SELECT|A,...hold(70)]);
    const climbed=run('rope climb',fixture(),123,1,null,[SELECT|A,...hold(35),...hold(8,UP|RIGHT),...hold(35,UP)]);
    assert.ok(word(climbed,'H_Y')<135,'rope must support upward motion');
    const blocked=fixture();blocked.kind[5*blocked.cols+2]=KIND.brick;
    run('rope ceiling',blocked,123,1,null,[SELECT|A,...hold(65)]);
    const ceiling=fixture();ceiling.kind[8*ceiling.cols+2]=KIND.brick;
    const under=run('blocked up-rope',ceiling,123,1,null,[SELECT|A,...hold(15)]);
    assert.equal(word(under,'IG_ROPES'),4);assert.equal(word(under,'IG_COUNT'),0);
    const both=fixture();both.kind[9*both.cols+3]=KIND.brick;both.kind[9*both.cols+4]=KIND.brick;
    const stopped=run('blocked down-rope',both,123,1,null,[SELECT|A|DOWN,...hold(15)]);
    assert.equal(word(stopped,'IG_ROPES'),4);assert.equal(word(stopped,'IG_COUNT'),0);
    run('eight moving rocks',fixture(),123,1,w=>{for(let i=0;i<8;i++)w.spawn('rock',72+i*24,50+i*3,{vx:F(i%2?-2:2),vy:F(1)});},hold(50));
    const resting=run('eight resting rocks',fixture(),123,1,w=>{for(let i=0;i<8;i++)w.spawn('rock',72+i*24,156);},hold(50));
    assert.ok(Array.from({length:8},(_,s)=>getField(resting,'OFL',s)&4).every(Boolean),'all eight resting rocks tiled');
    const thrown=run('wake tiled rock and throw',fixture(),123,1,w=>w.spawn('rock',56,156),[...hold(15),...hold(10,RIGHT),DOWN|B,0,B,...hold(40)]);
    assert.equal(signed(word(thrown,'IG_HELD')),-1);assert.ok(fieldWord(thrown,'OXL',0)>56);
    run('off-grid block item contacts',fixture(),123,1,w=>{
        w.map.blocks.push({x:103,y:128,w:16,h:16,movable:true});w.spawn('rock',80,136,{vx:F(4)});w.spawn('rock',111,112);
    },hold(50));
    const data=fixture(),w=W.createWorld(1,123,{map:data}),n=fresh();init(n,w,data);
    w.spawn('skull',56,156);put(n,'IG_TEST_X',56);put(n,'IG_TEST_Y',156);
    command(n,4,typeId('skull'));const slot=word(n,'IG_TEST_RESULT');assert.ok(slot<64);
    assert.equal(getField(n,'OFL',slot),1);assert.equal(getField(n,'OWIDTH',slot),8);assert.equal(getField(n,'OHEIGHT',slot),8);
    w.step();cycles.push(command(n,2));compare(n,w,'external item creation');console.log('PASS external item creation');
}
const count=Number(process.argv.find(s=>/^\d+$/.test(s))||0);
for(let i=0;i<count;i++){
    const seed=i+1+Number(process.env.H8_OFFSET||0),level=1+((seed-1)%4),data=projection(generate(seed,level));
    let r=seed,pad=0;
    const actions=[0,RIGHT,LEFT,RIGHT|A,LEFT|A,A,B,DOWN|B,SELECT|B,SELECT|A,SELECT|A|DOWN,DOWN];
    const pads=Array.from({length:Number(process.env.H8_STEPS||180)},(_,t)=>{
        if(!process.argv.includes('--random'))return t%60<30?RIGHT:t%60<40?RIGHT|A:0;
        if(t%7===0){r=(Math.imul(r,1664525)+1013904223)>>>0;pad=actions[(r>>>16)%actions.length];}
        return pad;
    });
    run('generated '+seed,data,seed,level,null,pads);
}
console.log(JSON.stringify({steps:cycles.length,mean:cycles.length?Math.round(cycles.reduce((a,b)=>a+b,0)/cycles.length):0,worst:Math.max(0,...cycles),blastWorst,blastWhere}));
if(profiling)for(const p of dearest){
    const w=W.createWorld(p.level,p.seed,{map:p.data}),n=fresh();p.setup?.(w);init(n,w,p.data);
    for(let i=0;i<p.step;i++)command(n,2,p.pads[i]);
    const profile=wordProfile(),measured=command(n,2,p.pads[p.step],profile);
    assert.equal(measured,p.cycles);
    const words=Object.entries(profile.stats).sort((a,b)=>b[1].cycles-a[1].cycles);
    assert.equal(words.reduce((sum,[,v])=>sum+v.cycles,0),measured,'profile cycle total');
    console.log(JSON.stringify({seed:p.seed,step:p.step,pad:p.pads[p.step],cycles:measured,words}));
}
