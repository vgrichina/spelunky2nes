#!/usr/bin/env node
// Cartridge vs the frozen reference. Compare at the step boundary.
// Project generated mines to H8a/b item types and disable creature AI.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const createNes=require('../nes'),W=require('../../reference/world'),H=require('../../reference/hero'),C=require('../../reference/creatures');
const {generate}=require('../../reference/gen'),{THING,things}=require('../../compiler/things'),{KIND,kindFlags}=require('../../compiler/kinds');
const dir=path.resolve(__dirname,'../../build/hero/item-game');
const rom=fs.readFileSync(path.join(dir,'item-game.nes'));
const sym=Object.fromEntries(fs.readFileSync(path.join(dir,'item-game.sym'),'utf8').trim().split('\n').map(l=>[l.slice(5),parseInt(l,16)]));
const profiling=process.argv.includes('--profile')||process.argv.includes('--profile-load')||process.argv.includes('--profile-gold')||process.argv.includes('--profile-money'),dearest=[];
// Exclusive CPU cycles, including native instructions and cross-bank stubs.
// Use physical ROM addresses so words in banks 18 and 19 are distinct.
function wordProfile(){
    const entries=fs.readFileSync(path.join(dir,'item-game.mlb'),'utf8').split('\n').filter(s=>s.startsWith('NesPrgRom:')).map(s=>{
        const [,address,,name]=s.split(':');return [parseInt(address,16),name];
    });
    const vm=fs.readFileSync(path.join(dir,'vm.hex'),'utf8');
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
        const key=bank===16&&pc>=0xc000&&pc<0xe000?'TRAPS bank 16':lookup[a]||'other',entry=stats[key]??={count:0,cycles:0};
        if(starts.has(a))entry.count++;
        const before=n.cycles;n.instruction();entry.cycles+=Math.round(n.cycles-before);
    }};
}
const {A,B,DOWN,UP,LEFT,RIGHT,SELECT}=H.PAD,F=H.math.scalar;
const runtime={spider:0xe0,goldChunk:0xe7,bomb:0xe8,explosion:0xe9,ropeThrow:0xea,ropeEnd:0xeb,ropeTop:0xec,rope:0xed,arrow:0xee,emerald:0xef,sapphire:0xf0,ruby:0xf1,diamond:0xf2};
const typeId=type=>runtime[type]??THING[type];
const typeName=id=>Object.keys(runtime).find(k=>runtime[k]===id)||things[id]?.object?.slice(1).replace(/^./,c=>c.toLowerCase());
const itemObjects=w=>w.objects.filter(o=>o.type!=='pushBlock'&&o.type!=='arrowTrap');
const fields={x:'H_X',y:'H_Y',vx:'H_VX',vy:'H_VY',ax:'H_AX',ay:'H_AY',state:'H_STATE',previousState:'H_PREVSTATE',facing:'H_FACE',half:'H_HALF',top:'H_TOP',limit:'H_LIMIT',gravity:'H_GRAV',jumpTime:'H_JTIME',released:'H_RELEASED',ladderTimer:'H_LADDER',hangCount:'H_HANG',runHeld:'H_RUNHELD',leftHeld:'H_LEFTHELD',rightHeld:'H_RIGHTHELD',pad:'H_PAD',time:'H_TIME',hp:'H_HP',stunTimer:'H_STIMER',stunned:'H_STUN',dead:'H_DEAD',bounced:'H_BOUNCED',fallTimer:'H_FALL',wallHurt:'H_WALLHURT',pushTimer:'H_PUSH',duckFrames:'H_DUCKFRAMES',whipping:'H_WHIPPING',cantJump:'H_CANTJUMP',invincible:'H_INVINCIBLE',whipTimer:'H_WHIPTIMER'};
const flags=new Set(['released','stunned','dead','bounced','whipping']);
const gearKeys=['springShoes','gloves','spikeShoes','capePickup','jetpack','paraPickup','mitt','paste','compass','spectacles'];
const gearBits=e=>gearKeys.reduce((bits,key,i)=>bits|(e[key]?1<<i:0),0);
const flightBits=h=>(h.capeOpen?1:0)|(h.parachuteOpen?2:0)|(h.gearJumped?4:0);
const signed=v=>v&0x8000?v-65536:v;
function read(n,a){return a>=0x6000?n.prgRam[a-0x6000]:n.ram[a];}
function write(n,a,v){if(a>=0x6000)n.prgRam[a-0x6000]=v;else n.ram[a]=v;}
function word(n,name){let a=sym[name];return read(n,a)|read(n,a+1)<<8;}
function put(n,name,v){let a=sym[name];write(n,a,v);write(n,a+1,v>>8);}
function getField(n,name,s){return read(n,sym[name]+s);}
function putField(n,name,s,v){write(n,sym[name]+s,v);}
function fieldWord(n,name,s){return signed(getField(n,name,s)|read(n,sym[name]+s+64)<<8);}
function setFieldWord(n,name,s,v){putField(n,name,s,v);write(n,sym[name]+s+64,v>>8);}
let measure=0,trapCycles=0,trapStart=null,startCycles=null,cycles=[],itemCycles=[],initialization=[];
function fresh(){
    const n=createNes(rom,{fast:true,watch:[sym['ITEM-GAME-ACTIONS'],sym.IG_TEST_TRAPS_STEP,sym['ITEM-GAME-MOTION'],sym['WAKE-REST']],onExec(pc){
        if(pc===sym['ITEM-GAME-ACTIONS']){startCycles=n.cycles;trapCycles=0;}
        else if(pc===sym.IG_TEST_TRAPS_STEP&&startCycles!==null)trapStart=n.cycles;
        else if(pc===sym['ITEM-GAME-MOTION']&&trapStart!==null){trapCycles=Math.round(n.cycles-trapStart);trapStart=null;}
        else if(pc===sym['WAKE-REST']&&startCycles!==null){measure=Math.round(n.cycles-startCycles);startCycles=null;}
    }});
    for(let i=0;i<6&&word(n,'DATA_BANK')!==0x82;i++)n.frame();n.frame();return n;
}
function command(n,op,pad=0,profile=null){
    put(n,'IG_TEST_PAD',pad);const done=word(n,'IG_TEST_DONE'),begin=n.cycles;put(n,'IG_TEST_OP',op);
    let count=0;while(word(n,'IG_TEST_DONE')===done){
        if(profile&&(n.state.pc===sym['ITEM-GAME-ACTIONS']||startCycles!==null&&n.state.pc!==sym['WAKE-REST']))profile.step(n);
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
    write(n,sym.H_LYING,Number(w.hero.lying));
    let [x,r]=rngState(w.seed,w.level,data.rolls||0);put(n,'IG_RANDOM',x);write(n,sym.IG_RANDOM+2,r);write(n,sym.IG_RANDOM+3,r>>8);
    const items=itemObjects(w);
    items.forEach((o,s)=>{assert.ok(s<64);const type=typeId(o.type);assert.ok(type,o.type);putField(n,'OTYPE',s,type);putField(n,'OFL',s,1|(o.buried?32:0)|(o.sticky?64:0)|(o.gravity===F(0.1)?128:0));putField(n,'OSOURCE',s,255);
        for(const [name,key] of [['OXL','x'],['OYL','y'],['OVXL','vx'],['OVYL','vy']])setFieldWord(n,name,s,o[key]);
        if(o.fuse!==undefined)setFieldWord(n,'OTIMERL',s,o.fuse);
        if(o.safe)putField(n,'OEXTRA',s,o.safe);
        if(o.type==='crate')putField(n,'OEXTRA',s,o.extra||0);
        if(o.type==='chest'&&o.open)putField(n,'OFRAME',s,1);
    });
    // The cartridge's level wake code increments this for new item records.
    if(items.length)write(n,sym.ITEM_EPOCH,(read(n,sym.ITEM_EPOCH)+items.length)&255);
    if(w.map.blocks.length){
        write(n,sym.H_BLOCKCOUNT,w.map.blocks.length);
        w.map.blocks.forEach((b,i)=>{const a=sym.H_BLOCKS+i*4;write(n,a,b.x);write(n,a+1,b.x>>8);write(n,a+2,b.y);write(n,a+3,b.y>>8);});
        command(n,3);
    }
    n.prgRam.set(data.things,sym.THINGS-0x6000);
    n.initialThings=data.things;
    // The actual game initializes the gameplay order after waking the level.
    // Keep this cost visible separately from steady logic steps.
    initialization.push(command(n,5));
    items.forEach((o,s)=>{if(o.ofLevel)putField(n,'OSTATUS',s,getField(n,'OSTATUS',s)&~2);}); // a level puts nothing into its walls: IG_REGISTER_SLOT, by the source
    write(n,sym.IG_AREA,Math.min(4,(w.level-1)>>2));
    command(n,10,gearBits(w.equipment));write(n,sym.H_FLIGHT,flightBits(w.hero));write(n,sym.H_FUEL,w.hero.jetpackFuel||0);
}
function expected(o,attached=-1){return {type:o.type,x:o.x,y:o.y,vx:o.vx||0,vy:o.vy||0,held:!!o.held,age:o.age&65535,safe:o.safe||0,
    ...(o.type==='bomb'?{fuse:o.fuse??0,sticky:!!o.sticky,attached}:{}),...(o.type==='arrow'?{fuse:o.fuse??0,stuck:!!o.stuck}:{}),...(o.type==='explosion'?{frame:o.frame,cursor:o.terrainCursor||0}:{}),...(o.type==='ropeEnd'?{count:o.count}:{} ),...(o.type==='chest'?{open:!!o.open}:{}),...(o.type==='crate'?{extra:o.extra||0}:{}),...(o.buried?{buried:true}:{}),...(o.gravity===F(0.1)?{lowGravity:true}:{})};}
function actual(n,s){const type=typeName(getField(n,'OTYPE',s));return {type,x:fieldWord(n,'OXL',s),y:fieldWord(n,'OYL',s),vx:fieldWord(n,'OVXL',s),vy:fieldWord(n,'OVYL',s),held:!!getField(n,'OHOLDER',s),age:(word(n,'H_TIME')-fieldWord(n,'OXF',s))&65535,safe:type==='explosion'?0:getField(n,'OEXTRA',s),
    ...(type==='bomb'?{fuse:fieldWord(n,'OTIMERL',s),sticky:!!(getField(n,'OFL',s)&64),attached:getField(n,'OANIM',s)-1}:{}),...(type==='arrow'?{fuse:fieldWord(n,'OTIMERL',s),stuck:!!getField(n,'OFRAME',s)}:{}),...(type==='explosion'?{frame:getField(n,'OFRAME',s),cursor:getField(n,'OTIMERL',s)}:{}),...(type==='ropeEnd'?{count:getField(n,'OFRAME',s)}:{}),...(type==='chest'?{open:!!getField(n,'OFRAME',s)}:{}),...(type==='crate'?{extra:getField(n,'OANIM',s)}:{}),...(getField(n,'OFL',s)&32?{buried:true}:{}),...(getField(n,'OFL',s)&128?{lowGravity:true}:{})};}
function waitingLoot(n){
    const entries=[],end=read(n,sym.IG_DEBRIS_TAIL),limit=read(n,sym.IG_QUEUE_LIMIT);
    for(let i=read(n,sym.IG_DEBRIS_HEAD);i!==end;i=(i+1)%limit){
        assert.ok(i<limit&&entries.length<limit*4,'loot ring bounds');
        const a=sym.IG_QUEUE_TOP-i*8,b=Array.from({length:8},(_,j)=>read(n,a+j));
        if(b[0])entries.push([typeName(b[0]),signed(b[1]|b[2]<<8),signed(b[3]|b[4]<<8),signed(b[5]<<8)/256,signed(b[6]<<8)/256]);
        else{
            let x=b[4]|b[5]<<8,r=b[6]|b[7]<<8;
            const roll=k=>{x=(x^(x<<7))&65535;x^=x>>>9;x=(x^(x<<8))&65535;r=(r+0x6487)&65535;return Math.floor(((x+r)&65535)*k/65536);};
            const count=b[1]&15;
            assert.ok(count>=1&&count<=4,'brick count');
            for(let j=0;j<count;j++)entries.push([j===count-1&&b[1]&16?'goldNugget':'goldChunk',b[2]*16+8+roll(5)-roll(5),b[3]*16+8+roll(5)-roll(5),roll(4)-roll(4),2+roll(3)]);
        }
    }
    return entries;
}
function compare(n,w,where){
    for(const [key,name] of Object.entries(fields)){
        const raw=word(n,name),got=flags.has(key)?!!raw:signed(raw);
        assert.equal(got,flags.has(key)?w.hero[key]:(w.hero[key]||0),`${where} hero.${key}`);
    }
    assert.equal(read(n,sym.H_LYING),Number(w.hero.lying),`${where} hero.lying`);
    assert.equal(word(n,'H_GEAR_LO'),gearBits(w.equipment),`${where} equipment`);
    assert.equal(read(n,sym.H_FLIGHT),flightBits(w.hero),`${where} flight`);
    assert.equal(read(n,sym.H_FUEL),w.hero.jetpackFuel||0,`${where} jetpack fuel`);
    assert.equal(!!read(n,0x68df),!!w.equipment.spikeShoes,`${where} MSPIKES`);
    const items=itemObjects(w),ropePart=o=>['ropeTop','ropeEnd','rope'].includes(o.type);
    const ordinary=items.filter(o=>!ropePart(o)),ropeParts=[],ordinarySlots=[];
    for(let i=0;i<word(n,'IG_COUNT');i++){
        const slot=read(n,sym.IG_ORDER+i),o=actual(n,slot);
        if(o.type==='ropeEnd'||o.type==='rope'){
            const count=getField(n,'OFRAME',slot),age=(word(n,'H_TIME')-fieldWord(n,'OTIMERL',slot))&65535,top=o.y-count*8;
            const part=(type,x,y,age)=>({type,x,y,age,vx:0,vy:0,held:false,safe:0});
            if(o.type==='ropeEnd')ropeParts.push(o);
            ropeParts.push(part('ropeTop',o.x,top,age));
            for(let j=1;j<=count;j++)ropeParts.push(part('rope',o.x-8,top+j*8,age-j));
        }else ordinarySlots.push(slot);
    }
    assert.equal(ordinarySlots.length,ordinary.length,`${where} object count`);
    for(let i=0;i<ordinary.length;i++){
        const slot=ordinarySlots[i],o=ordinary[i],attached=o.attachedId?(ordinarySlots[ordinary.findIndex(p=>p.id===o.attachedId)]??254):-1;
        assert.deepEqual(actual(n,slot),expected(o,attached),`${where} slot ${slot} ordered ${i}, flags ${getField(n,'OFL',slot)}, status ${getField(n,'OSTATUS',slot)}, rest ${getField(n,'REST_COL',slot)},${getField(n,'REST_ROW',slot)}, changed ${w.changes.join(',')}`);
    }
    assert.equal(read(n,sym.H_ATTACHED_COUNT),ordinary.filter(o=>o.type==='bomb'&&o.attachedId).length,`${where} sticky count`);
    const sorted=parts=>parts.sort((a,b)=>a.type.localeCompare(b.type)||a.x-b.x||a.y-b.y||a.age-b.age||a.vx-b.vx||a.vy-b.vy);
    assert.deepEqual(sorted(ropeParts),sorted(items.filter(ropePart).map(expected)),`${where} expanded rope objects`);
    assert.deepEqual(waitingLoot(n),w.waitingLoot,`${where} pending loot order and parameters`);
    assert.deepEqual(n.prgRam.slice(sym.THINGS-0x6000,sym.THINGS-0x6000+n.initialThings.length),n.initialThings,`${where} original thing records`);
    for(const [key,name] of [['bombs','IG_BOMBS'],['ropes','IG_ROPES']])assert.equal(word(n,name),w[key],`${where} ${key}`);
    for(const [key,name] of [['mode','IG_MODE'],['collectCounter','IG_COLLECT_COUNTER']])assert.equal(read(n,sym[name]),w[key],`${where} ${key}`);
    assert.equal(word(n,'IG_MONEY')+65536*word(n,'IG_MONEY_HI'),w.money,`${where} money`);
    assert.equal(word(n,'IG_PENDING')+65536*word(n,'IG_PENDING_HI'),w.pendingMoney,`${where} pendingMoney`);
    assert.equal(read(n,sym.H_ROPECOUNT),items.filter(o=>o.type==='ropeTop').length,`${where} deployed ropes`);
    assert.equal(read(n,sym.H_BLOCKCOUNT),w.map.blocks.length,`${where} block count`);
    for(let i=0;i<w.map.blocks.length;i++){
        const a=sym.H_BLOCKS+i*4,b=w.map.blocks[i];
        assert.equal(read(n,a)|read(n,a+1)<<8,b.x,`${where} block x`);
        assert.equal(read(n,a+2)|read(n,a+3)<<8,b.y,`${where} block y`);
    }
    for(let i=0;i<read(n,sym.IG_TRAP_COUNT);i++){
        const col=read(n,sym.IG_TRAP_COL+i)&127,row=read(n,sym.IG_TRAP_ROW+i),state=read(n,sym.IG_TRAP_STATE+i);
        const trap=w.objects.find(o=>o.type==='arrowTrap'&&o.c===col&&o.r===row);
        assert.equal(state===0,!trap,`${where} trap ${i} existence`);
        if(trap)assert.equal(state===128,trap.fired,`${where} trap ${i} fired`);
    }
    assert.equal(signed(word(n,'IG_HELD')),w.held?ordinarySlots[ordinary.indexOf(w.held)]:-1,`${where} held slot`);
    const overlays=new Map();
    for(let s=0;s<64;s++)if(getField(n,'OFL',s)&4){
        const cell=(getField(n,'REST_ROW',s)&63)*w.cols+(getField(n,'REST_COL',s)&63);
        assert.ok(!overlays.has(cell),`${where} overlapping rest overlays`);
        assert.equal(read(n,0x6910+cell),getField(n,'REST_NEWLOOK',s),`${where} overlay LOOK ${cell}`);
        overlays.set(cell,getField(n,'REST_OLDLOOK',s));
    }
    for(let i=0;i<w.kind.length;i++){assert.equal(read(n,0x6000+i),w.kind[i],`${where} KIND ${i}`);assert.equal(overlays.get(i)??read(n,0x6910+i),w.look[i],`${where} underlying LOOK ${i}`);}
    assert.equal(read(n,sym.IG_FAILED),0,`${where} allocation/edit failed`);
}
function fixture(){const cols=42,rows=34,kind=new Uint8Array(cols*rows);
    for(let r=0;r<rows;r++){kind[r*cols]=KIND.border;kind[r*cols+cols-1]=KIND.border;}
    kind.fill(KIND.border,0,cols);kind.fill(KIND.border,cols*10,cols*11);kind.fill(KIND.border,cols*33);
    kind[9*cols+2]=KIND.entrance;kind[9*cols+35]=KIND.exit;
    return {cols,rows,kind,look:new Uint8Array(kind.length),things:Uint8Array.of(0)};
}
function projection(data){const kind=data.kind.slice(),good=new Set(['oRock','oJar','oSkull','oGoldBar','oGoldBars','oGoldNugget','oEmeraldBig','oSapphireBig','oRubyBig','oCrate','oChest','oBombBag','oBombBox','oRopePile',...gearKeys.map(k=>'o'+k[0].toUpperCase()+k.slice(1))]);
    for(let i=0;i<kind.length;i++){
        if([KIND.pushBlock,KIND.sacAltarLeft,KIND.sacAltarRight].includes(kind[i]))kind[i]=KIND.brick;
        else if(kind[i]===KIND.spikes)kind[i]=KIND.empty;
    }
    const list=[];for(let i=0;data.things[i];i+=4){const t=things[data.things[i]],stock=['oBombBag','oBombBox','oRopePile',...gearKeys.map(k=>'o'+k[0].toUpperCase()+k.slice(1))];if(good.has(t?.object)&&!(stock.includes(t.object)&&[1,2].includes(data.things[i+3])))list.push(...data.things.slice(i,i+4));}
    return {...data,kind,things:Uint8Array.from([...list,0])};
}
C.step=()=>{};C.hit=()=>{};
// A cell changes between two steps, as when the hero or a creature does it.
function cell(n,w,col,row,k,drawn){
    const i=row*w.cols+col;w.kind[i]=k;w.map.cellFlags[i]=kindFlags[k];w.look[i]=0;
    put(n,'IG_TEST_X',col);put(n,'IG_TEST_Y',row);command(n,13,k|(drawn?128:0));
}
function shelf(count){ // things at rest, two in a cell so that few become part of the background
    const data=fixture();for(let c=5;c<=16;c++)data.kind[7*data.cols+c]=KIND.brick;
    const w=W.createWorld(1,123,{map:data}),n=fresh();
    for(let i=0;i<count;i++){const type=['rock','skull','jar','goldBar'][i>>1&3];w.spawn(type,16*(5+(i>>1))+(i&1?6:9),type==='jar'?106:108);}
    init(n,w,data);return {data,w,n};
}
function stepBoth(s,label,p=0,profile=null){s.w.step(p);const c=command(s.n,2,p,profile);cycles.push(c);itemCycles.push(c-trapCycles);compare(s.n,s.w,label);return c-trapCycles;}
let blastWorst=0,blastWhere='',failures=0;
function run(label,data,seed,level,setup,pads){const w=W.createWorld(level,seed,{map:data});for(const o of w.objects)o.ofLevel=true;setup?.(w);const n=fresh();init(n,w,data);const start=cycles.length;
    for(let i=0;i<pads.length;i++){const p=pads[i],blasting=w.objects.some(o=>o.type==='explosion');w.step(p);try{
        const measured=command(n,2,p);cycles.push(measured);itemCycles.push(measured-trapCycles);
        if((blasting||w.objects.some(o=>o.type==='explosion'))&&measured>blastWorst){blastWorst=measured;blastWhere=`${label}:${i}`;}
        compare(n,w,`${label}:${i} pad ${p}`);
    }catch(e){if(!process.argv.includes('--all-seeds'))console.error('world hero',w.hero,'items',w.objects.map(expected),'bank',read(n,sym.MAPPER_BANK));throw e;}}
    // Check the next draw from the cartridge state without advancing the ROM.
    let x=word(n,'IG_RANDOM'),r=read(n,sym.IG_RANDOM+2)|read(n,sym.IG_RANDOM+3)<<8;
    x=(x^(x<<7))&65535;x^=x>>>9;x=(x^(x<<8))&65535;r=(r+0x6487)&65535;
    assert.equal(Math.floor(((x+r)&65535)*65535/65536),w.roll(65535),`${label} next RNG draw`);
    const sample=cycles.slice(start),tail=sample.slice(-10);
    if(profiling&&(process.argv.includes('--profile-load')?label==='eight moving rocks':process.argv.includes('--profile-gold')?label==='gold brick debris FIFO':process.argv.includes('--profile-money')?label==='money beyond 65535':label.startsWith('generated ')))for(let i=0;i<sample.length;i++){
        dearest.push({label,data,seed,level,setup,pads,step:i,cycles:sample[i]});
        dearest.sort((a,b)=>b.cycles-a.cycles);dearest.length=Math.min(5,dearest.length);
    }
    console.log('PASS',label,pads.length,'mean',Math.round(sample.reduce((a,b)=>a+b,0)/sample.length),'worst',Math.max(...sample),'last ten max',Math.max(...tail),'item-only worst',Math.max(...itemCycles.slice(start)));return n;
}
const hold=(n,p=0)=>Array(n).fill(p);
if(process.argv.includes('--directed')){
    run('rock pickup and throw',fixture(),123,1,w=>w.spawn('rock',44,152),[DOWN|B,0,B,...hold(55)]);
    run('skull aimed throw',fixture(),123,1,w=>w.spawn('skull',44,152),[DOWN|B,0,UP|B,...hold(55)]);
    run('rock low throw',fixture(),123,1,w=>w.spawn('rock',44,152),[DOWN|B,0,DOWN|B,...hold(55)]);
    run('blast forced drop',fixture(),123,1,w=>{
        w.spawn('rock',44,152);w.spawn('bomb',40,152,{fuse:2});
    },[DOWN|B,...hold(40)]);
    const lies=w=>Object.assign(w.hero,{hp:50,state:H.STATE.STANDING,stunned:true,stunTimer:30,lying:true});
    run('blast on one who lies',fixture(),123,1,w=>{lies(w);w.spawn('bomb',44,150,{fuse:3});},hold(150));
    for(const type of ['arrow','rock'])run(type+' on one who lies',fixture(),123,1,w=>{lies(w);w.spawn(type,70,150,{vx:F(-7)});},hold(90));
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
    const aligned=run('aligned compressed rope',fixture(),123,1,w=>{w.hero.y=99;},[SELECT|A|DOWN,...hold(25)]);
    for(const [row,mask] of [[5,0],[6,6],[7,3],[8,3],[9,1],[10,0]]){
        put(aligned,'IG_TEST_X',4);put(aligned,'IG_TEST_Y',row);command(aligned,6);
        assert.equal(word(aligned,'IG_TEST_RESULT'),mask,`rope overlay row ${row}`);
    }
    const unaligned=run('unaligned compressed rope',fixture(),123,1,w=>{w.hero.y=98;},[SELECT|A|DOWN,...hold(25)]);
    for(const row of [6,7,8,9]){
        put(unaligned,'IG_TEST_X',4);put(unaligned,'IG_TEST_Y',row);command(unaligned,6);
        assert.equal(word(unaligned,'IG_TEST_RESULT'),0,`unaligned rope row ${row} uses sprites`);
    }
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
    run('gem delay and money',fixture(),123,1,w=>{
        for(const type of ['emerald','ruby','sapphire','goldBar','goldBars','goldNugget','diamond'])w.spawn(type,40,152);
    },hold(260));
    run('chest contents',fixture(),123,1,w=>w.spawn('chest',50,152),[UP|B,...hold(150)]);
    for(const seed of [1,4,7,9,81])run('chest outcome '+seed,fixture(),seed,1,w=>w.spawn('chest',50,152),[UP|B,...hold(60)]);
    run('heavy chest throw',fixture(),123,1,w=>w.spawn('chest',48,152),[DOWN|B,0,B,...hold(60)]);
    for(const type of gearKeys)run('free gear '+type,fixture(),123,1,w=>w.spawn(type,40,152),[DOWN|B,0,...hold(8,A),...hold(16)]);
    run('spring shoes from crate',fixture(),123,1,w=>w.spawn('crate',48,152,{extra:THING.springShoes}),[UP|B,0,DOWN|B,0,...hold(25,A),...hold(20)]);
    run('jetpack replaces cape',fixture(),123,1,w=>{w.equipment.capePickup=true;w.spawn('jetpack',40,152);},[DOWN|B,0,A,0,...hold(25,A),...hold(30)]);
    run('cape replaces jetpack',fixture(),123,1,w=>{w.equipment.jetpack=true;w.spawn('capePickup',40,152);},[DOWN|B,0,A,0,A,...hold(40)]);
    run('duplicate free gloves',fixture(),123,1,w=>{w.spawn('gloves',40,152);w.spawn('gloves',40,152);},[DOWN|B,0,DOWN|B,...hold(10)]);
    run('full pool back gear waits',fixture(),123,1,w=>{
        w.equipment.capePickup=true;for(let i=0;i<63;i++)w.spawn('rock',500,400);w.spawn('jetpack',40,152);
    },[DOWN|B,...hold(20)]);
    run('mitt catches rock',fixture(),123,1,w=>{w.equipment.mitt=true;w.spawn('rock',48,152,{vx:F(-8)});},[0,B,...hold(65)]);
    for(const pad of [B,UP|B,DOWN|B])run('mitt aimed throw '+pad,fixture(),123,1,w=>{w.equipment.mitt=true;w.spawn('rock',44,152);},[DOWN|B,0,pad,...hold(60)]);
    run('mitt heavy chest throw',fixture(),123,1,w=>{w.equipment.mitt=true;w.spawn('chest',44,152);},[DOWN|B,0,UP|B,...hold(60)]);
    const stickyWall=fixture();stickyWall.kind[9*stickyWall.cols+4]=KIND.brick;
    run('paste sticky wall and fuse',stickyWall,123,1,w=>{w.equipment.paste=true;},[SELECT|B,...hold(130)]);
    run('paste held bomb ignition and throw',fixture(),123,1,w=>{w.equipment.paste=true;w.spawn('bomb',44,152);},[DOWN|B,0,B,0,B,...hold(130)]);
    run('crate explicit supply',fixture(),123,1,w=>w.spawn('crate',48,152,{extra:THING.bombBox}),[UP|B,...hold(50)]);
    run('crate random contents',fixture(),123,1,w=>w.spawn('crate',48,152),[UP|B,...hold(50)]);
    const full=run('full pool crate waits',fixture(),123,1,w=>{
        for(let i=0;i<60;i++)w.spawn('rock',500,400);
        for(let i=0;i<3;i++)w.spawn('goldBar',40,156);
        w.spawn('crate',48,152,{extra:THING.bombBox});
    },[UP|B,...hold(30)]);
    assert.equal(waitingLoot(full).length,0,'deferred crate loot eventually appeared');
    for(const seed of [312,81,101,88,55,15,178,31,66,20,40,33,48,63,161,50,22,6,1,3])run('crate outcome '+seed,fixture(),seed,1,w=>w.spawn('crate',48,152),[UP|B,...hold(15)]);
    run('money beyond 65535',fixture(),123,1,w=>{for(let i=0;i<20;i++)w.spawn('diamond',40,152);},hold(1150));
    run('area-scaled treasure',fixture(),123,5,w=>w.spawn('goldNugget',40,152),hold(50));
    const gold=fixture(),looks=require('../../build/art/mines/looks.json');gold.objects=[];
    for(let r=7;r<=9;r++)for(let c=7;c<=8;c++){
        const sprite=(r+c)%2?'sBrickGold':'sBrickGoldBig';gold.kind[r*gold.cols+c]=KIND.brick;gold.look[r*gold.cols+c]=looks[sprite];gold.objects.push({o:'oBrick',sprite,x:c*16,y:r*16});
    }
    run('gold brick debris FIFO',gold,123,1,w=>w.spawn('bomb',126,130,{fuse:1}),hold(80));
    run('full pool gold brick waits',gold,123,1,w=>{
        for(let i=0;i<62;i++)w.spawn('rock',500,400);
        w.spawn('goldBar',40,156);w.spawn('bomb',126,130,{fuse:1});
    },hold(40));
    const push=fixture();push.kind[9*push.cols+7]=KIND.pushBlock;push.kind[9*push.cols+9]=KIND.pushBlock;
    const blown=run('blast removes push block',push,123,1,w=>w.spawn('bomb',120,136,{fuse:1}),hold(25));
    assert.equal(read(blown,sym.H_BLOCKCOUNT),1);
    run('arrow hero hit',fixture(),123,1,w=>w.spawn('arrow',90,152,{vx:F(-8)}),hold(45));
    const wall=fixture();wall.kind[8*wall.cols+8]=KIND.brick;wall.kind[9*wall.cols+8]=KIND.brick;
    run('arrow sticks in wall',wall,123,1,w=>w.spawn('arrow',108,140,{vx:F(8)}),hold(45));
    run('unfired arrow pickup',fixture(),123,1,w=>w.spawn('arrow',44,156),[DOWN|B,0,B,...hold(45)]);
    const trap=fixture();trap.kind[9*trap.cols+8]=KIND.arrowLeft;
    run('real left trap and arrow',trap,123,1,null,hold(70,RIGHT));
    const loaded=fixture();loaded.kind[8*loaded.cols+10]=KIND.arrowLeft;
    run('blast loaded trap drops arrow',loaded,123,1,w=>w.spawn('bomb',168,136,{fuse:1}),hold(45));
    const web=fixture();web.kind[9*web.cols+3]=KIND.web;web.look[9*web.cols+3]=71;web.kind[8*web.cols+3]=KIND.brick;
    const cleared=run('hero breaks web LOOK',web,123,1,w=>{w.hero.x=56;w.camera();},Array.from({length:30},(_,i)=>i%2?0:A));
    assert.equal(read(cleared,0x6000+9*web.cols+3),KIND.empty,'web must actually break');
    assert.equal(read(cleared,0x6910+9*web.cols+3),0);
    const webBlast=fixture();webBlast.kind[8*webBlast.cols+8]=KIND.web;webBlast.look[8*webBlast.cols+8]=71;
    run('blast removes web',webBlast,123,1,w=>w.spawn('bomb',128,136,{fuse:1}),hold(35));
    const data=fixture(),w=W.createWorld(1,123,{map:data}),n=fresh();init(n,w,data);
    w.spawn('skull',56,156);put(n,'IG_TEST_X',56);put(n,'IG_TEST_Y',156);
    command(n,4,typeId('skull'));const slot=word(n,'IG_TEST_RESULT');assert.ok(slot<64);
    assert.equal(getField(n,'OFL',slot),1);assert.equal(getField(n,'OWIDTH',slot),8);assert.equal(getField(n,'OHEIGHT',slot),8);
    w.step();cycles.push(command(n,2));itemCycles.push(measure-trapCycles);compare(n,w,'external item creation');console.log('PASS external item creation');
    const stickyData=fixture(),stickyWorld=W.createWorld(1,123,{map:stickyData}),stickyNes=fresh();
    const bomb=stickyWorld.spawn('bomb',92,152,{vx:F(4),sticky:true,fuse:30});init(stickyNes,stickyWorld,stickyData);
    const target=stickyWorld.spawn('snake',96,152,{vx:0,vy:0});put(stickyNes,'IG_TEST_X',96);put(stickyNes,'IG_TEST_Y',152);
    command(stickyNes,7,typeId('snake'));const targetSlot=word(stickyNes,'IG_TEST_RESULT');assert.ok(targetSlot<64);
    const stickyStep=label=>{stickyWorld.step();cycles.push(command(stickyNes,2));itemCycles.push(measure-trapCycles);compare(stickyNes,stickyWorld,label);};
    stickyStep('sticky attachment');assert.equal(bomb.attachedId,target.id);
    target.x+=12;setFieldWord(stickyNes,'OXL',targetSlot,target.x);stickyStep('sticky follows creature');assert.equal(bomb.x,target.x+bomb.attachX);
    target.y-=4;setFieldWord(stickyNes,'OYL',targetSlot,target.y);command(stickyNes,9);
    bomb.y=target.y+bomb.attachY;compare(stickyNes,stickyWorld,'sticky follows after creature motion');
    command(stickyNes,8,targetSlot);stickyWorld.remove(target);putField(stickyNes,'OTYPE',targetSlot,0);write(stickyNes,sym.IG_REMOVED,1);write(stickyNes,sym.IG_TEST_MCOUNT,0);stickyStep('sticky detaches removed target');assert.equal(bomb.attachedId,0);
    console.log('PASS sticky attachment, follow, detach');
    const shotData=fixture(),shotWorld=W.createWorld(1,123,{map:shotData}),shotNes=fresh();init(shotNes,shotWorld,shotData);
    put(shotNes,'IG_TEST_X',84);put(shotNes,'IG_TEST_Y',144);command(shotNes,7,typeId('damsel'));
    const corpse=word(shotNes,'IG_TEST_RESULT');putField(shotNes,'OXF',corpse,99);
    put(shotNes,'IG_TEST_X',82);put(shotNes,'IG_TEST_Y',144);command(shotNes,7,typeId('snake'));
    const living=word(shotNes,'IG_TEST_RESULT');
    for(const type of ['rock','arrow','jar','skull']){
        put(shotNes,'IG_TEST_X',84);put(shotNes,'IG_TEST_Y',148);command(shotNes,4,typeId(type));
        const source=word(shotNes,'IG_TEST_RESULT');command(shotNes,12,source);
        assert.equal(word(shotNes,'IG_TEST_RESULT'),type==='jar'||type==='skull'?corpse:living,`projectile corpse filter ${type}`);
    }
    console.log('PASS real projectile finder skips dead damsel except jar/skull');
    const gemData=fixture(),gemWorld=W.createWorld(1,123,{map:gemData}),gemNes=fresh();
    const gem=gemWorld.spawn('rubyBig',88,156);gemWorld.spawn('rock',104,156);init(gemNes,gemWorld,gemData);
    for(let i=0;i<25;i++){gemWorld.step();cycles.push(command(gemNes,2));itemCycles.push(measure-trapCycles);compare(gemNes,gemWorld,'ghost gem setup '+i);}
    assert.ok(getField(gemNes,'OFL',0)&4,'large gem must have a background overlay');
    command(gemNes,11,0);assert.equal(signed(word(gemNes,'IG_TEST_RESULT')),-1);assert.equal(getField(gemNes,'OTYPE',0),runtime.diamond);
    gemWorld.spawn('diamond',gem.x,gem.y);gemWorld.remove(gem);
    for(let i=0;i<25;i++){gemWorld.step();cycles.push(command(gemNes,2));itemCycles.push(measure-trapCycles);compare(gemNes,gemWorld,'ghost diamond '+i);}
    console.log('PASS ghost diamond slot reuse, age, creation order and overlay');
}
if(process.argv.includes('--wake')){
    for(const drawn of [false,true]){
        const s=shelf(12),costs=[];for(let i=0;i<40;i++)stepBoth(s,'shelf '+i);
        const still=stepBoth(s,'shelf still');
        cell(s.n,s.w,10,7,KIND.empty,drawn);
        for(let i=0;i<30;i++){const profile=process.argv.includes('--words')&&!i?wordProfile():null;costs.push(stepBoth(s,`one block of the shelf breaks ${i}`,0,profile));if(profile)console.log(Object.entries(profile.stats).sort((a,b)=>b[1].cycles-a[1].cycles).slice(0,25).map(([k,v])=>k+' '+v.cycles+'/'+v.calls).join(', '));}
        console.log('PASS one block breaks, 12 things at rest'+(drawn?', queue drawn':''),'before',still,'step',costs[0],'then',costs.slice(1,6).join(' '),'worst',Math.max(...costs),'statuses',Array.from({length:12},(_,i)=>getField(s.n,'OSTATUS',i)+'/'+getField(s.n,'OFL',i)).join(' '));
    }
    // he pushes one block a pixel a step under and beside them
    const data=fixture(),w=W.createWorld(1,123,{map:data}),n=fresh(),costs=[];
    w.map.blocks.push({x:112,y:144,w:16,h:16,movable:true});
    for(let i=0;i<12;i++)w.spawn(['rock','skull','jar','goldBar'][i>>1&3],i<2?117+i*6:i<8?146+i*8:20+i*7,i<2?138:150);
    init(n,w,data);const s={data,w,n};for(let i=0;i<40;i++)stepBoth(s,'push block still '+i);
    for(let i=0;i<30;i++){const b=w.map.blocks[0];b.x++;write(n,sym.H_BLOCKS,b.x);command(n,3);const profile=process.argv.includes('--words')&&i===9?wordProfile():null;costs.push(stepBoth(s,'push block '+i,0,profile));if(profile)console.log(Object.entries(profile.stats).sort((a,b)=>b[1].cycles-a[1].cycles).slice(0,30).map(([k,v])=>k+' '+v.cycles+'/'+v.count).join(', '),Array.from({length:12},(_,i)=>getField(n,'OSTATUS',i)+'/'+getField(n,'OFL',i)+'/'+fieldWord(n,'OXL',i)+','+fieldWord(n,'OYL',i)).join(' '));}
    console.log('PASS a push block moves among 12 things, steps',costs.join(' '));
}
if(process.argv.includes('--sunk')){
    // let go while he ducks, without DOWN: the lower edge of a jar is 2 pixels in the floor
    let sunk=0;
    const inside=(w,o)=>!!w.map.hit(o.x-o.half,o.y-o.top,o.half*2,o.top+o.bottom,3);
    for(const type of ['jar','skull','rock','chest','crate','arrow'])for(const side of [LEFT,RIGHT])for(const last of [B,B|UP,B|side,B|DOWN]){
        let thing;run('duck and let go '+type+' '+side+' '+last,fixture(),123,1,w=>{thing=w.spawn(type,44,type==='jar'?154:152);const step=w.step;w.step=p=>{const was=inside(w,thing);step(p);if(was&&!thing.dead&&!thing.held)sunk++;};},[side,DOWN|B,0,DOWN,DOWN,DOWN,DOWN,last,...hold(40)]);
    }
    assert.ok(sunk>5,'things in the floor '+sunk);console.log('things in the floor',sunk);
    // partly in a wall, on either side, or in the ceiling, with every small speed
    const wall=fixture();for(let r=5;r<=9;r++){wall.kind[r*wall.cols+6]=KIND.brick;wall.kind[r*wall.cols+3]=KIND.brick;}wall.kind[6*wall.cols+5]=KIND.brick;
    let deep=0;
    for(const type of ['jar','rock','chest','goldBar','emeraldBig','crate'])for(const [x,y] of [[93,150],[66,140],[93,130],[88,116],[84,157],[67,156]])for(const [vx,vy] of [[0,0],[300,-300],[-700,200],[60,900]])
        run('in the wall '+[type,x,y,vx,vy],wall,123,1,w=>{const o=w.spawn(type,x,y,{vx,vy}),step=w.step;w.step=p=>{if(!o.dead&&inside(w,o))deep++;step(p);};},hold(40));
    assert.ok(deep>300);console.log('steps of things in a wall',deep);
    // anywhere, partly in walls and push blocks, with any speed: fast into the next cell, just below and at the speed that stops, the fastest fall
    let fast=0;
    for(let i=0,first=Number(process.env.H8_OFFSET||0);i<Number(process.env.H8_RUNS||150);i++){
        let r=(first+i+1)*2654435761>>>0;const roll=n=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return (r>>>16)%n;};
        const data=fixture();for(let k=0;k<30;k++)data.kind[(4+roll(6))*data.cols+5+roll(14)]=KIND.brick;
        const w=W.createWorld(1,321+i,{map:data}),n=fresh(),things=[];
        for(let k=i%2*14;k>0;k--){const x=80+roll(220),y=64+roll(80);if(!w.map.hit(x,y,16,16))w.map.blocks.push({x,y,w:16,h:16,movable:true});}
        for(let k=0;k<200&&things.length<12;k++){
            const type=['rock','skull','jar','goldBar','chest','emeraldBig','goldBars','crate'][roll(8)],x=80+roll(220),y=70+roll(84);if(w.map.point(x,y)&&roll(8))continue;
            const o=w.spawn(type,x,y,{vx:[0,25,-25,26,-26,roll(5000)-2500][roll(6)],vy:[0,2048-roll(200),roll(4000)-2000][roll(3)]});
            if(inside(w,o)||!roll(6))things.push(o);else o.dead=true;
        }
        for(let k=w.objects.length;k--;)if(w.objects[k].dead)w.objects.splice(k,1);
        init(n,w,data);const s={w,n};
        for(let t=0;t<12;t++){for(const o of things)if(!o.dead&&inside(w,o))fast++;stepBoth(s,'in walls and blocks '+(first+i)+':'+t);}
    }
    assert.ok(fast>200);console.log('steps of fast things in walls and blocks',fast);
}
if(process.argv.includes('--blocks')){
    // an explosion takes one or two push blocks away from under things that it does not reach itself
    let fell=0;
    for(const [x,y] of [[180,156],[216,156],[186,150],[170,140],[222,150],[198,157]])for(const two of [false,true]){
        const land=fixture();for(const c of two?[12,13,20]:[12,20])land.kind[9*land.cols+c]=KIND.pushBlock;
        let things;run('block blown away '+[x,y,two],land,123,1,w=>{
            things=[['rock',196],['goldBar',204],['skull',two?218:200],['rock',328]].map(([t,tx])=>w.spawn(t,tx,140));w.spawn('bomb',x,y,{fuse:40});
            const step=w.step;let was=things.map(o=>o.y);w.step=p=>{step(p);things.forEach((o,i)=>{if(!o.dead&&o.y>was[i]&&Math.hypot(o.x-x,o.y-y)>30)fell++;was[i]=o.y;});};
        },hold(80));
    }
    console.log('PASS blocks blown away, steps of things falling away from the explosion',fell);
    // push blocks move and fall among things, moved here for both sides. Nothing in the item code hears of it but the new list of the blocks.
    const runs=Number(process.env.H8_RUNS||40),from=Number(process.env.H8_OFFSET||0);let inside=0,drops=0;
    for(let i=0;i<runs;i++){
        let r=(from+i+1)*2654435761>>>0;const roll=n=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return (r>>>16)%n;};
        const data=fixture();for(let k=0;k<14;k++)data.kind[(5+roll(5))*data.cols+5+roll(14)]=KIND.brick;
        const w=W.createWorld(1,123+i,{map:data}),n=fresh(),types=['rock','skull','jar','goldBar','chest','emeraldBig','goldBars','arrow','crate','bomb'];
        for(let k=0;k<3+roll(3);k++){const c=5+roll(14),q=4+roll(6);if(!w.map.point(c*16+8,q*16+8)&&!w.map.blocks.some(b=>b.x===c*16&&b.y===q*16))w.map.blocks.push({x:c*16,y:q*16,w:16,h:16,movable:true});}
        for(let k=0;k<12;k++){const x=80+roll(220),y=70+roll(80);if(!w.map.hit(x-8,y-8,16,16))w.spawn(types[roll(types.length)],x,y,roll(2)?{vx:roll(1500)-750,vy:roll(1000)-700}:{});}
        init(n,w,data);const s={w,n},moves=w.map.blocks.map(()=>[0,0]);
        try{for(let t=0;t<150;t++){
            let moved=false;
            w.map.blocks.forEach((b,k)=>{
                if(t%25===0)moves[k]=roll(3)?[0,0]:[roll(3)-1,roll(4)?0:roll(3)-1];
                const x=b.x+moves[k][0],y=b.y+moves[k][1]*(1+roll(4));
                if(x===b.x&&y===b.y||w.map.hit(x,y,16,16,3,b)||x<54&&y>120)return; // not into him: crushing is not in this ROM
                b.x=x;b.y=y;moved=true;const a=sym.H_BLOCKS+k*4;write(n,a,x);write(n,a+1,x>>8);write(n,a+2,y);write(n,a+3,y>>8);
            });
            if(moved)command(n,3);
            if(t%40===20){const c=5+roll(14),q=5+roll(5);if(!w.map.blocks.some(b=>Math.abs(b.x-c*16)<16&&Math.abs(b.y-q*16)<16)&&!w.map.point(c*16+8,q*16+8)===!!roll(2)){cell(n,w,c,q,w.kind[q*w.cols+c]===KIND.brick?KIND.empty:KIND.brick,roll(2));drops++;}}
            stepBoth(s,`blocks ${from+i}:${t}`);
            for(const o of w.objects)if(!o.dead&&!o.static&&o.half&&w.map.hit(o.x-o.half,o.y-o.top,o.half*2,o.top+o.bottom))inside++;
        }}catch(e){failures++;console.error('FAIL',from+i,e.message.slice(0,900));if(!process.argv.includes('--all-seeds'))throw e;}
    }
    console.log('PASS push blocks among things:',runs,'runs,',inside,'steps of things partly in something solid,',drops,'cells changed');
}
if(process.argv.includes('--tight-gap')){
    const narrow=fixture();
    for(let c=6;c<=8;c++)narrow.kind[8*narrow.cols+c]=KIND.brick;
    run('gold bars touch floor and ceiling',narrow,123,1,w=>w.spawn('goldBars',120,152,{vx:F(-4),vy:F(-6)}),hold(2));
}
const count=Number(process.argv.find(s=>/^\d+$/.test(s))||0);
const equippedRuns=[{springShoes:true,gloves:true},{capePickup:true},{jetpack:true},{paraPickup:true},
    {mitt:true,paste:true},{springShoes:true,jetpack:true},{gloves:true,capePickup:true,mitt:true},{paste:true,paraPickup:true,spikeShoes:true}];
for(let i=0;i<count;i++){
    const seed=i+1+Number(process.env.H8_OFFSET||0),level=1+((seed-1)%4),data=projection(generate(seed,level));
    let r=seed,pad=0;
    const actions=[0,RIGHT,LEFT,RIGHT|A,LEFT|A,A,B,DOWN|B,SELECT|B,SELECT|A,SELECT|A|DOWN,DOWN];
    if(process.argv.includes('--loot-random'))actions.push(UP|B,SELECT);
    const pads=Array.from({length:Number(process.env.H8_STEPS||180)},(_,t)=>{
        if(!process.argv.includes('--random'))return t%60<30?RIGHT:t%60<40?RIGHT|A:0;
        if(t%7===0){r=(Math.imul(r,1664525)+1013904223)>>>0;pad=actions[(r>>>16)%actions.length];}
        return pad;
    });
    const setup=process.argv.includes('--equipped-random')?w=>Object.assign(w.equipment,equippedRuns[i%equippedRuns.length]):null;
    try{run('generated '+seed,data,seed,level,setup,pads);}catch(e){
        if(!process.argv.includes('--all-seeds'))throw e;
        failures++;console.error('FAIL generated',seed,e.message);
    }
}
console.log(JSON.stringify({steps:cycles.length,mean:cycles.length?Math.round(cycles.reduce((a,b)=>a+b,0)/cycles.length):0,worst:Math.max(0,...cycles),itemOnlyWorst:Math.max(0,...itemCycles),initWorst:Math.max(0,...initialization),blastWorst,blastWhere,failures}));
if(failures)process.exitCode=1;
if(profiling)for(const p of dearest){
    const w=W.createWorld(p.level,p.seed,{map:p.data}),n=fresh();for(const o of w.objects)o.ofLevel=true;p.setup?.(w);init(n,w,p.data);
    for(let i=0;i<p.step;i++)command(n,2,p.pads[i]);
    const profile=wordProfile(),measured=command(n,2,p.pads[p.step],profile);
    assert.equal(measured,p.cycles);
    const words=Object.entries(profile.stats).sort((a,b)=>b[1].cycles-a[1].cycles);
    assert.equal(words.reduce((sum,[,v])=>sum+v.cycles,0),measured,'profile cycle total');
    console.log(JSON.stringify({seed:p.seed,step:p.step,pad:p.pads[p.step],cycles:measured,words}));
}
