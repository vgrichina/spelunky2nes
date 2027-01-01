#!/usr/bin/env node
// Cartridge vs the frozen reference. Compare at the step boundary.
// Project generated mines to H8a/b item types and disable creature AI.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
// What things do to a creature they hit is the creatures' code (mobs-items.fth, tested by player/test/mobs.js and in the game).
// This ROM has only its search, so for the shop's creatures the reference leaves the blow out too.
function worldOfItems(){
    const file=require.resolve('../../reference/world'),Module=require('node:module'),m=new Module(file,module),line="C.has(p.type)&&p.category==='creature'&&";
    const s=fs.readFileSync(file,'utf8');assert.equal(s.split(line).length,2);
    // Creatures move after things, as in the game (compiler/game-link.js does the same): who drops the damsel when a thing hits him leaves her where she was.
    const all='for(const o of objects.slice())stepObject(o);C.resolveContacts(world);if(area)C.after?.(world);\n        collectItems();';
    assert.equal(s.split(all).length,2,'find the world step before ordering the item test');
    const parts=[
        'for(const o of objects.slice())if(!o.mock)stepObject(o);',
        'collectItems();',
        'for(const o of objects.slice())if(o.mock)stepObject(o);',
        'C.resolveContacts(world);if(area)C.after?.(world);',
    ].join('\n        ');
    m.filename=file;m.paths=module.paths;m._compile(s.replace(line,'!p.mock&&'+line).replace(all,parts)
        .replace('return n=>{x=(x^(x<<7))','const draw=n=>{x=(x^(x<<7))')
        .replace('*n/65536);};\n}','*n/65536);};\n    draw.state=()=>[x,w];return draw;\n}'),file);return m.exports;
}
const createNes=require('../nes'),W=worldOfItems(),H=require('../../reference/hero'),C=require('../../reference/creatures');
const gen_=require('../../reference/gen'),{generate}=gen_,{THING,things}=require('../../compiler/things'),{KIND,kindFlags}=require('../../compiler/kinds');
const dir=path.resolve(__dirname,'../../build/hero/item-game');
if(!process.argv.slice(2).some(a=>a.startsWith('--'))){console.error('item-game.js: name a section, such as --directed, --random 2, --shop, --wake, --sunk, --blocks, --edges; without one nothing is tested');process.exit(2);}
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
const runtime={spider:0xe0,giantSpider:0xe1,skeleton:0xe2,ghost:0xe3,webBall:0xe5,bullet:0xe6,mattockHead:0xf3,kapala:0xf4,goldChunk:0xe7,bomb:0xe8,explosion:0xe9,ropeThrow:0xea,ropeEnd:0xeb,ropeTop:0xec,rope:0xed,arrow:0xee,emerald:0xef,sapphire:0xf0,ruby:0xf1,diamond:0xf2};
const typeId=type=>runtime[type]??THING[type];
const typeName=id=>Object.keys(runtime).find(k=>runtime[k]===id)||things[id]?.object?.slice(1).replace(/^./,c=>c.toLowerCase());
const NOT_ITEMS=new Set(['pushBlock','arrowTrap','giantTikiHead','kaliHead','boulder']),itemObjects=w=>w.objects.filter(o=>!NOT_ITEMS.has(o.type));
// push blocks, and the four of the boulder
const solids=w=>w.map.blocks.flatMap(b=>b.w===16?[b]:[[12,16],[0,16],[12,0],[0,0]].map(([dx,dy])=>({x:b.x+dx,y:b.y+dy})));
const fields={x:'H_X',y:'H_Y',vx:'H_VX',vy:'H_VY',ax:'H_AX',ay:'H_AY',state:'H_STATE',previousState:'H_PREVSTATE',facing:'H_FACE',half:'H_HALF',top:'H_TOP',limit:'H_LIMIT',gravity:'H_GRAV',jumpTime:'H_JTIME',released:'H_RELEASED',ladderTimer:'H_LADDER',hangCount:'H_HANG',runHeld:'H_RUNHELD',leftHeld:'H_LEFTHELD',rightHeld:'H_RIGHTHELD',pad:'H_PAD',time:'H_TIME',hp:'H_HP',stunTimer:'H_STIMER',stunned:'H_STUN',dead:'H_DEAD',bounced:'H_BOUNCED',fallTimer:'H_FALL',wallHurt:'H_WALLHURT',pushTimer:'H_PUSH',duckFrames:'H_DUCKFRAMES',whipping:'H_WHIPPING',cantJump:'H_CANTJUMP',invincible:'H_INVINCIBLE',whipTimer:'H_WHIPTIMER'};
const flags=new Set(['released','stunned','dead','bounced','whipping']);
const gearKeys=['springShoes','gloves','spikeShoes','capePickup','jetpack','paraPickup','mitt','paste','compass','spectacles','kapala'];
const gearBits=e=>gearKeys.reduce((bits,key,i)=>bits|(e[key]?1<<i:0),0);
const flightBits=h=>(h.capeOpen?1:0)|(h.parachuteOpen?2:0)|(h.gearJumped?4:0);
const signed=v=>v&0x8000?v-65536:v;
const testPrice=n=>word(n,'IG_TEST_RESULT')+word(n,'IG_TEST_PRICE_HI')*65536;
function read(n,a){return a>=0x6000?n.prgRam[a-0x6000]:n.ram[a];}
function write(n,a,v){if(a>=0x6000)n.prgRam[a-0x6000]=v;else n.ram[a]=v;}
function word(n,name){let a=sym[name];return read(n,a)|read(n,a+1)<<8;}
function put(n,name,v){let a=sym[name];write(n,a,v);write(n,a+1,v>>8);}
function getField(n,name,s){return read(n,sym[name]+s);}
function putField(n,name,s,v){write(n,sym[name]+s,v);}
function fieldWord(n,name,s){return signed(getField(n,name,s)|read(n,sym[name]+s+64)<<8);}
function setFieldWord(n,name,s,v){putField(n,name,s,v);write(n,sym[name]+s+64,v>>8);}
let measure=0,trapCycles=0,trapStart=null,followStart=null,followWorst=0,rollWorst=0,startCycles=null,cycles=[],itemCycles=[],initialization=[];
function fresh(){
    const n=createNes(rom,{fast:true,watch:[sym['ITEM-GAME-ACTIONS'],sym.IG_TEST_TRAPS_STEP,sym['ITEM-GAME-MOTION'],sym['ITEM-GAME-FOLLOW'],sym['WAKE-REST'],sym['MOBS-BLAST-BOX']],onExec(pc){
        if(pc===sym['MOBS-BLAST-BOX'])n.blastBoxes?.push([word(n,'BOX2'),read(n,sym.BOX2+2)|read(n,sym.BOX2+3)<<8,read(n,sym.SIZE2)|read(n,sym.SIZE2+1)<<8,read(n,sym.SIZE2+2)|read(n,sym.SIZE2+3)<<8]);
        if(pc===sym['ITEM-GAME-ACTIONS']){startCycles=n.cycles;trapCycles=0;}
        else if(pc===sym.IG_TEST_TRAPS_STEP&&startCycles!==null)trapStart=n.cycles;
        else if(pc===sym['ITEM-GAME-MOTION']&&trapStart!==null){trapCycles=Math.round(n.cycles-trapStart);trapStart=null;}
        else if(pc===sym['ITEM-GAME-FOLLOW'])followStart=n.cycles;
        else if(pc===sym['WAKE-REST']&&startCycles!==null){const f=Math.round(n.cycles-(followStart??n.cycles));if(read(n,sym.BL_ON)){if(f>rollWorst)rollWorst=f;}else if(f>followWorst)followWorst=f;measure=Math.round(n.cycles-startCycles);startCycles=null;}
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
        if(o.mock)putCreature(n,s,o);
        else if(marked(o)){putField(n,'OSOURCE',s,0);putField(n,'OEXTRA',s,mark(o));}   // as the level's list gives it
        if(o.type==='chest'&&o.open)putField(n,'OFRAME',s,1);
    });
    // The cartridge's level wake code increments this for new item records.
    if(items.length)write(n,sym.ITEM_EPOCH,(read(n,sym.ITEM_EPOCH)+items.length)&255);
    if(w.map.blocks.length){
        write(n,sym.H_BLOCKCOUNT,w.map.blocks.length);
        w.map.blocks.forEach((b,i)=>{const a=sym.H_BLOCKS+i*4;write(n,a,b.x);write(n,a+1,b.x>>8);write(n,a+2,b.y);write(n,a+3,b.y>>8);});
        command(n,3);
    }
    // the fourth byte of a shopkeeper as MOBS_INIT leaves it, which is not in this ROM: his shop, 0 for the ankh, bit 6 the guard
    const put_=Uint8Array.from(data.things);for(let i=0;put_[i];i+=4)if(put_[i]===THING.shopkeeper)put_[i+3]=put_[i+3]===8?64:put_[i+3]===9?0:put_[i+3]||1;
    n.prgRam.set(put_,sym.THINGS-0x6000);
    n.initialThings=put_;
    // The actual game initializes the gameplay order after waking the level.
    // Keep this cost visible separately from steady logic steps.
    initialization.push(command(n,5));
    items.forEach((o,s)=>{if(marked(o)&&!o.mock){assert.equal(getField(n,'OANIM',s),mark(o),o.type+' price of the level');putField(n,'OSOURCE',s,255);putField(n,'OFRAME',s,rollBits(o));if(!o.buried)putField(n,'OFL',s,getField(n,'OFL',s)&~32);}});
    if(w.shopTest)putShop(n,w);
    items.forEach((o,s)=>{if(o.ofLevel)putField(n,'OSTATUS',s,getField(n,'OSTATUS',s)&~2);}); // a level puts nothing into its walls: IG_REGISTER_SLOT, by the source
    write(n,sym.IG_AREA,Math.min(4,(w.level-1)>>2));
    command(n,10,gearBits(w.equipment));write(n,sym.H_FLIGHT,flightBits(w.hero));write(n,sym.H_FUEL,w.hero.jetpackFuel||0);
}
// --- the shop. Creatures stand still in this ROM (C.step does nothing), but one in his hands goes with him: moved here for both sides.
const STOCK=t=>THING[t]>=THING.paste&&THING[t]<=THING.paraPickup;
const mark=o=>o.type==='dice'?o.die:o.prize?o.cost?2:3:o.cost?1:0;
const marked=o=>o.type==='dice'||STOCK(o.type)&&mark(o)>0;
const rollBits=o=>o.type==='dice'?(o.rolled?1:0)|(o.rolling?2:0):0;
const M={keepers:0x7202,made:0x7203,guns:0x7204,cost:0x7209,angry:0x7205,kept:0x7206,thief:0x7207,murder:0x7208,lady:0x71f7,void:0x720a,shop:0x720f,say:0x721b,bet:0x721c,level:0x721d,count:0x70d8,order:0x7030};
const PAUSE=0x7ac2,pauseOf=o=>PAUSE+(o.type==='giantSpider'?0:o.type==='damsel'?1:2+o.number);   // steps until a whip hurts again: MHITG, MHITD, MHITS
const order=n=>Array.from({length:read(n,M.count)},(_,i)=>read(n,M.order+i));
function putCreature(n,s,o){
    putField(n,'OFL',s,1|2);putField(n,'OXF',s,o.status||0);putField(n,'OHP',s,o.hp);putField(n,'OTIMERL',s,o.counter||0);
    const c=read(n,M.count);
    if(o.type==='shopkeeper'){   // his number and the kind of his shop, and one bit in each of these: mobs.fth
        const k=order(n).filter(q=>typeName(getField(n,'OTYPE',q))==='shopkeeper').length,set=(a,on)=>write(n,a,read(n,a)&~(1<<k)|(on?1<<k:0));
        assert.ok(k<8,'more than eight shopkeepers');o.number=k;putField(n,'OEXTRA',s,k<<3|(o.style>7?0:o.style||1));set(M.keepers,1);set(M.made,1);set(M.angry,o.angered);set(M.guns,o.hasGun);write(n,PAUSE+2+k,o.hit||0);
    }
    write(n,M.order+c,s);write(n,M.count,c+1);
}
function putShop(n,w){
    const lady=w.objects.find(o=>o.type==='damsel');
    for(const [key,v] of [['cost',0],['kept',0],['thief',w.thiefLevel],['murder',w.murderer?1:0],['lady',lady?.forSale?1:0],['void',0],['level',w.level],['bet',w.bet?1:0]])write(n,M[key],v);
    put(n,'LOGICX',w.viewX);put(n,'LOGICY',w.viewY);
    put(n,'IG_BOMBS',w.bombs);put(n,'IG_MONEY',w.money&65535);put(n,'IG_MONEY_HI',w.money>>>16);
    itemObjects(w).forEach((o,s)=>{if(STOCK(o.type)||o.type==='damsel'){command(n,14,s);assert.equal(testPrice(n),o.cost||0,o.type+' price');}});
    w.objects.forEach(o=>{o.slot=undefined;});itemObjects(w).forEach((o,s)=>{if(o.mock)o.slot=s;});
    if(w.held){const s=itemObjects(w).indexOf(w.held);put(n,'IG_HELD',s);putField(n,'OHOLDER',s,1);}
}
function moveCreatures(n,w){
    for(const o of w.objects)if(o.mock){putField(n,'OVXL',o.slot,0);setFieldWord(n,'OVXL',o.slot,0);setFieldWord(n,'OVYL',o.slot,0);setFieldWord(n,'OXL',o.slot,o.x);setFieldWord(n,'OYL',o.slot,o.y);}
}
// Blown out of his hands: the creature's own code does it, mobs-items.fth, and that is not in this ROM.
function blownAway(n,w){for(const o of w.objects)if(o.blownOff){o.blownOff=false;if(word(n,'IG_HELD')===o.slot){put(n,'IG_HELD',65535);write(n,M.cost,0);}}}
let shopEvents={};
function compareShop(n,w,where){
    const keepers=w.objects.filter(o=>o.type==='shopkeeper');
    for(const o of w.objects)if(o.mock){
        const s=o.slot,got={type:typeName(getField(n,'OTYPE',s)),x:o.held?o.x:fieldWord(n,'OXL',s),y:o.held?o.y:fieldWord(n,'OYL',s),vx:fieldWord(n,'OVXL',s),vy:fieldWord(n,'OVYL',s),status:getField(n,'OXF',s),counter:getField(n,'OTIMERL',s)};
        assert.deepEqual(got,{type:o.type,x:o.x,y:o.y,vx:o.flung?.[0]||0,vy:o.flung?.[1]||0,status:o.status||0,counter:o.counter||0},where+' creature '+s);
        if(o.type==='damsel')assert.equal(!!read(n,M.lady),!!o.forSale,where+' damsel for sale');
    }
    for(const o of w.objects)if(marked(o)&&o.now!==undefined){
        assert.equal(getField(n,'OANIM',o.now),mark(o),where+' price state '+o.type);
        if(o.type==='dice')assert.equal(getField(n,'OFRAME',o.now),rollBits(o),where+' rolled');
    }
    assert.equal(read(n,M.say),w.say||0,where+' say');assert.equal(!!read(n,M.bet),!!w.bet,where+' bet');
    assert.equal(read(n,M.thief),w.thiefLevel,where+' thief');for(const k of keepers)assert.equal(!!(read(n,M.angry)>>k.number&1),!!k.angered,where+' angry '+k.number);
    const h=w.hero;
    if(!w.held)assert.equal(read(n,M.cost),0,where+' MCOST');
    else if(w.held.cost)assert.equal(read(n,M.cost),1,where+' MCOST');
    else if(w.wasFree===w.held)assert.equal(read(n,M.cost),0,where+' MCOST of a free thing');   // the step in which it becomes free may still say 1
    if(!w.held||w.held.cost){let follow=0;for(const k of keepers)if(w.held&&!k.deadBody&&!k.dead&&k.style!==6&&w.sameShop(h,k))follow|=1<<k.number;assert.equal(read(n,M.kept),follow,where+' who will follow him');}
    w.wasFree=w.held&&!w.held.cost?w.held:null;
    w.compared=(w.compared||0)+1;
    if(w.compared%16===0)for(const o of w.objects)if(STOCK(o.type)&&o.now!==undefined&&!o.dead){command(n,14,o.now);assert.equal(testPrice(n),o.cost||0,where+' price of '+o.type);}
    if(w.say){shopEvents[w.say]=(shopEvents[w.say]||0)+1;w.say=0;write(n,M.say,0);}
}
function expected(o,attached=-1){return {type:o.type,x:o.x,y:o.y,vx:o.vx||0,vy:o.vy||0,held:!!o.held,age:o.age&65535,safe:o.safe||0,
    ...(o.type==='bomb'?{fuse:o.fuse??0,sticky:!!o.sticky,attached}:{}),...(o.type==='arrow'?{fuse:o.fuse??0,stuck:!!o.stuck}:{}),...(o.type==='explosion'?{frame:o.frame,cursor:o.terrainCursor||0,wait:o.blastWait||0}:{}),...(o.type==='ropeEnd'?{count:o.count}:{} ),...(o.type==='chest'?{open:!!o.open}:{}),...(o.type==='crate'?{extra:o.extra||0}:{}),...(o.buried?{buried:true}:{}),...(o.gravity===F(0.1)?{lowGravity:true}:{})};}
function actual(n,s){const type=typeName(getField(n,'OTYPE',s));return {type,x:fieldWord(n,'OXL',s),y:fieldWord(n,'OYL',s),vx:fieldWord(n,'OVXL',s),vy:fieldWord(n,'OVYL',s),held:!!getField(n,'OHOLDER',s),age:(word(n,'H_TIME')-fieldWord(n,'OXF',s))&65535,safe:type==='explosion'?0:getField(n,'OEXTRA',s),
    ...(type==='bomb'?{fuse:fieldWord(n,'OTIMERL',s),sticky:!!(getField(n,'OFL',s)&64),attached:getField(n,'OANIM',s)-1}:{}),...(type==='arrow'?{fuse:fieldWord(n,'OTIMERL',s),stuck:!!getField(n,'OFRAME',s)}:{}),...(type==='explosion'?{frame:getField(n,'OFRAME',s),cursor:getField(n,'OTIMERL',s),wait:getField(n,'OANIM',s)}:{}),...(type==='ropeEnd'?{count:getField(n,'OFRAME',s)}:{}),...(type==='chest'?{open:!!getField(n,'OFRAME',s)}:{}),...(type==='crate'?{extra:getField(n,'OANIM',s)}:{}),...(getField(n,'OFL',s)&32?{buried:true}:{}),...(getField(n,'OFL',s)&128?{lowGravity:true}:{})};}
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
    assert.equal(!!read(n,0x70df),!!w.equipment.spikeShoes,`${where} MSPIKES`);
    const items=itemObjects(w),ropePart=o=>['ropeTop','ropeEnd','rope'].includes(o.type);
    const ordinary=items.filter(o=>!ropePart(o)&&!o.mock),ropeParts=[],ordinarySlots=[];
    for(let i=0;i<read(n,sym.IG_COUNT);i++){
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
        const slot=ordinarySlots[i],o=ordinary[i],attached=o.attachedId?(w.objects.find(p=>p.mock&&p.id===o.attachedId)?.slot??ordinarySlots[ordinary.findIndex(p=>p.id===o.attachedId)]??254):-1;
        o.now=slot;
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
    assert.equal(read(n,sym.H_BLOCKCOUNT),solids(w).length,`${where} block count`);
    for(let i=0;i<solids(w).length;i++){
        const a=sym.H_BLOCKS+i*4,b=solids(w)[i];
        assert.equal(read(n,a)|read(n,a+1)<<8,b.x,`${where} block x`);
        assert.equal(read(n,a+2)|read(n,a+3)<<8,b.y,`${where} block y`);
    }
    for(let i=0;i<read(n,sym.IG_TRAP_COUNT);i++){
        const col=read(n,sym.IG_TRAP_COL+i)&127,row=read(n,sym.IG_TRAP_ROW+i),state=read(n,sym.IG_TRAP_STATE+i);
        const trap=w.objects.find(o=>o.type==='arrowTrap'&&o.c===col&&o.r===row);
        assert.equal(state===0,!trap,`${where} trap ${i} existence`);
        if(trap)assert.equal(state===128,trap.fired,`${where} trap ${i} fired`);
    }
    assert.equal(signed(word(n,'IG_HELD')),w.held?w.held.mock?w.held.slot:ordinarySlots[ordinary.indexOf(w.held)]:-1,`${where} held slot`);
    const overlays=new Map();
    for(let s=0;s<64;s++)if(getField(n,'OFL',s)&4){
        const cell=(getField(n,'REST_ROW',s)&63)*w.cols+(getField(n,'REST_COL',s)&63);
        assert.ok(!overlays.has(cell),`${where} overlapping rest overlays`);
        assert.equal(read(n,0x6910+cell),getField(n,'REST_NEWLOOK',s),`${where} overlay LOOK ${cell}`);
        overlays.set(cell,getField(n,'REST_OLDLOOK',s));
    }
    for(let i=0;i<w.kind.length;i++){assert.equal(read(n,0x6000+i),w.kind[i],`${where} KIND ${i}`);assert.equal(overlays.get(i)??read(n,0x6910+i),w.look[i],`${where} underlying LOOK ${i}`);}
    assert.equal(read(n,sym.IG_FAILED),0,`${where} allocation/edit failed`);
    if(w.shopTest)compareShop(n,w,where);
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
const realStep=C.step,realHit=C.hit;let armed=false;
C.step=(o,w)=>{
    if(!o.mock||armed&&(o.type==='bullet'||o.type==='webBall'))return;
    if(!armed){o.flung=[o.vx,o.vy];o.vx=o.vy=0;}   // --arms and --altar: they keep their speed until the end of the step, where both sides lose it
    if(o.held){o.x=w.hero.x+w.hero.facing*4;o.y=w.hero.y+(w.hero.state===H.STATE.DUCKING?2:0);}
};C.hit=(o,w,amount,source,from)=>{if(o.mock&&o.held&&source==='bomb')o.blownOff=true;if(armed&&source!=='whip'&&source!=='bomb')realHit(o,w,amount,source,from);};   // mobs-items.fth takes it out of his hands
function shopRun(label,data,seed,level,setup,pads,steps=typeof pads==='function'?3000:pads.length){
    const w=W.createWorld(level,seed,{map:data});for(const o of w.objects){o.ofLevel=true;if(C.has(o.type))o.mock=true;}
    setup?.(w);for(const o of w.objects)if(C.has(o.type)){o.mock=true;if(o.type==='shopkeeper')o.style||=1;}
    w.shopTest=true;const n=fresh();init(n,w,data);const from=itemCycles.length;
    for(let i=0;i<steps;i++){
        const p=typeof pads==='function'?pads(i,w,n):pads[i];if(p===null)break;w.step(p);if(w.exited)break;   // through the exit: that is the game's code, not the items'
        const c=command(n,2,p);cycles.push(c);itemCycles.push(c-trapCycles);
        if(process.env.TRACE)console.log(i,p,c,w.hero.x,w.hero.y,w.hero.state,w.hero.stunned,w.held?.type,w.money,w.say,process.env.TRACE!=='1'?JSON.stringify(w.objects.filter(o=>o.type===process.env.TRACE).map(o=>[o.x,o.y,o.vx,o.vy,o.fuse,o.held,o.status,o.attachedId])):'');
        blownAway(n,w);
        compare(n,w,label+':'+i+' pad '+p);moveCreatures(n,w);
        for(const o of [...w.objects])if(!o.mock&&C.has(o.type)&&o.now!==undefined){putField(n,'OTYPE',o.now,0);write(n,sym.IG_REMOVED,1);o.dead=true;w.objects.splice(w.objects.indexOf(o),1);}   // a snake out of a jar lives in the creatures' code: not here
    }
    if(process.env.H8_DEAR)itemCycles.slice(from).forEach((c,i)=>{if(c>+process.env.H8_DEAR)console.log('DEAR',label,i,c);});
    const c=itemCycles.slice(from);console.log('PASS',label,c.length,'item-only worst',Math.max(...c),'mean',Math.round(c.reduce((a,b)=>a+b,0)/c.length));return {w,n};
}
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
// Cycles of a step of the items. Two places are known to need more, for now: the shotgun in --arms, and rooms fuller than those of the levels.
const LIMIT=50000,KNOWN={'':LIMIT,'full rooms':88000};   // what counts is how many pictures of the game itself come late
function underLimit(label,worst,where,known=''){
    if(worst>LIMIT)console.log('OVER',LIMIT,label,worst,'in',where,known?'known: '+known+', up to '+KNOWN[known]:'');
    if(worst>KNOWN[known]){failures++;console.error('FAIL',label,'needs',worst,'cycles in',where);}
}
// A blast at the left and the upper edge: its box begins outside the level. A thing on each side for each of the three envelopes.
// The creatures of this ROM are only stand-ins: here the box they are given is compared; mobs.js looks for real ones in the same boxes.
function edges(){
    const E=[[-13,-12,25,24],[-19,-19,38,38],[-24,-22,48,44]],hits={},boxes=new Set();let cut=0,faults=0,things=0,first='';
    if(process.argv.includes('--uncut')){ // planted fault: IG-BLAST-BOX without its last part, as it was
        const offset=16+19*8192+sym['IG-BLAST-BOX']-0xc000,part=rom.subarray(offset,offset+150),from=part.findIndex((v,i)=>v===0xa2&&part[i+1]===2&&(part[i+2]===0xb5||part[i+2]===0xbd)),end=part.indexOf(0x60,from);
        assert.ok(from>0&&end>from,'the part that cuts');const to=sym['IG-BLAST-BOX']+end-2;part[from]=0x4c;part[from+1]=to&255;part[from+2]=to>>8;
    }
    for(const axis of ['x','y'])for(let p=8;p<=28;p++)for(const side of [-1,1]){
        const data=fixture(),w=W.createWorld(1,123,{map:data}),at={x:axis==='x'?p:200,y:axis==='y'?p:100},own=[];
        w.hero.x=400;w.spawn('bomb',at.x,at.y,{fuse:1});
        for(const d of [8,17,23])if(p+side*d>=4)own.push(w.spawn('rock',at.x+(axis==='x'?side*d:0),at.y+(axis==='y'?side*d:0)));
        const n=fresh();init(n,w,data);n.blastBoxes=[];
        try{for(let i=0;i<14;i++){
            const e=w.objects.find(o=>o.type==='explosion'),before=e?.hit.size||0,frame=e?.frame;
            n.blastBoxes.length=0;w.step(0);command(n,2,0);
            compare(n,w,`blast at the edge, ${axis} ${p}, things ${side<0?'before':'behind'}:${i}`);
            if(e&&frame%3===0&&frame<=6){
                const [dx,dy,bw,bh]=E[frame/3],x=Math.max(0,e.x+dx),y=Math.max(0,e.y+dy);if(e.x+dx<0||e.y+dy<0)cut++;
                assert.deepEqual(n.blastBoxes,[[x,y,e.x+dx+bw-x,e.y+dy+bh-y]],`box for the creatures, blast at ${e.x},${e.y} picture ${frame}`);boxes.add(axis+e[axis]+'/'+frame);
                if(e.hit.size>before){const key=axis+(side<0?'-':'+')+frame;hits[key]=(hits[key]||0)+e.hit.size-before;}
            }
        }}catch(e){faults++;if(!e.message.startsWith('box for'))things++;first||=e.message.split('\n')[0];}
    }
    console.log(faults?'FAIL':'PASS','blasts at the left and upper edge: 84 cases,',faults,`wrong (${things} in the things themselves),`,boxes.size,'boxes,',cut,'of them cut; things hit',JSON.stringify(hits),first);
    if(faults)process.exitCode=1;
}
function run(label,data,seed,level,setup,pads,afterInit){const w=W.createWorld(level,seed,{map:data});for(const o of w.objects)o.ofLevel=true;setup?.(w);const n=fresh();init(n,w,data);afterInit?.(n,w);const start=cycles.length;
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
function spawnDiamonds(n,w,count){
    const {x,y}=w.hero;
    put(n,'IG_TEST_X',x);put(n,'IG_TEST_Y',y);
    for(let i=0;i<count;i++){
        w.spawn('diamond',x,y);
        command(n,4,runtime.diamond);
        assert.ok(word(n,'IG_TEST_RESULT')<64,'spawn registered diamond');
    }
}

// Each grant runs a complete original blast turn. The faults below alter the actual cartridge.
function blastOrder(){
    function fault(name,bank,pattern,change){
        const pc=sym[name],offset=16+(pc>=0xc000&&pc<0xe000?bank*8192+pc-0xc000:pc-0x8000);
        const part=rom.subarray(offset,offset+140);
        const at=part.findIndex((_,i)=>pattern.every((b,j)=>part[i+j]===b));
        assert.ok(at>=0,name+' fault site');change(part,at);
    }
    if(process.argv.includes('--blast-early-hit'))fault('IG-BLAST-HIT?',19,[0xc9,3],(p,i)=>p[i+1]=2);
    if(process.argv.includes('--blast-lost-cursor'))fault('IG-NEXT-EDIT',0,[0xfe,sym.OTIMERL&255,sym.OTIMERL>>8],(p,i)=>p.set([0xea,0xea,0xea],i));
    if(process.argv.includes('--blast-third-candidate'))fault('IG_TERRAIN_ROWS',20,[0xa9,4,0x85,56],(p,i)=>p[i+1]=3);
    if(process.argv.includes('--blast-early-end'))fault('IG-BLAST-ADVANCE',19,[0xc9,10],(p,i)=>p[i+1]=9);
    if(process.argv.includes('--blast-unfair'))fault('IG_BLAST_SELECT',19,[0xc5,26,0x90],(p,i)=>p.set([0xea,0xea],i+4));
    const cases=[
        {name:'single unchanged turn',points:[[117,117]]},
        {name:'two simultaneous',points:[[117,117],[245,117]]},
        {name:'four simultaneous including edge and outside view',points:[[8,117],[165,117],[293,117],[549,117]]},
        {name:'bomb chain',points:[[117,117],[127,117],[139,117]],fuses:[1,80,100]}
    ];
    for(const {name,points,fuses} of cases){
        const data=fixture();
        for(const [x,y] of points){
            for(let r=(y-22)>>4;r<=(y+21)>>4;r++){
                for(let c=Math.max(1,(x-24)>>4);c<=(x+23)>>4;c++)data.kind[r*data.cols+c]=KIND.brick;
            }
        }
        const w=W.createWorld(1,123,{map:data}),n=fresh();
        points.forEach(([x,y],i)=>w.spawn('bomb',x,y,{fuse:fuses?.[i]??1}));
        init(n,w,data);n.blastBoxes=[];
        const turns=new Map();let finished=0,step=0;
        for(;step<80;step++){
            const before=w.objects.filter(o=>o.type==='explosion'&&!o.dead).map(o=>({o,frame:o.frame,cursor:o.terrainCursor||0,wait:o.blastWait||0}));
            if(!before.length&&!w.objects.some(o=>o.type==='bomb'))break;
            const chosen=before.reduce((a,b)=>!a||b.wait>a.wait?b:a,null);
            const where=name+' step '+step;
            n.blastBoxes.length=0;w.step(0);
            const measured=command(n,2,0);cycles.push(measured);itemCycles.push(measured-trapCycles);
            compare(n,w,where);
            assert.deepEqual([word(n,'IG_RANDOM'),read(n,sym.IG_RANDOM+2)|read(n,sym.IG_RANDOM+3)<<8],w.roll.state(),where+' RNG');
            const advance=before.filter(({o,frame})=>o.dead||o.frame!==frame);
            assert.deepEqual(advance,chosen?[chosen]:[],where+' round robin');
            for(const row of before){
                const {o,frame,cursor,wait}=row;
                if(row===chosen){
                    turns.set(o,(turns.get(o)||0)+1);
                    assert.equal(o.blastWait,0,where+' served wait');
                    assert.equal(n.blastBoxes.length,[0,3,6].includes(frame)?1:0,where+' hit box');
                    const expected=o.x>500?0:Math.min(o.terrain.length,cursor+4);
                    assert.equal(o.terrainCursor,expected,where+' terrain cursor');
                    if(o.dead){assert.equal(turns.get(o),10,where+' full life');finished++;}
                }else{
                    assert.equal(o.blastWait,wait+1,where+' waiting turn');
                    assert.equal(o.terrainCursor||0,cursor,where+' waiting cursor');
                }
            }
        }
        assert.equal(finished,points.length,name+' all blasts finish');
        if(points.some(([x])=>x>500))assert.equal(w.kind[7*data.cols+34],KIND.brick,'offscreen terrain follows HEAD visibility');
        console.log('PASS',name,'steps',step,'finished',finished);
    }
}
if(process.argv.includes('--blast-order'))blastOrder();
if(process.argv.includes('--edges'))edges();
if(process.argv.includes('--directed')){
    run('rock pickup and throw',fixture(),123,1,w=>w.spawn('rock',44,152),[DOWN|B,0,B,...hold(55)]);
    run('skull aimed throw',fixture(),123,1,w=>w.spawn('skull',44,152),[DOWN|B,0,UP|B,...hold(55)]);
    run('rock low throw',fixture(),123,1,w=>w.spawn('rock',44,152),[DOWN|B,0,DOWN|B,...hold(55)]);
    edges();
    run('blast forced drop',fixture(),123,1,w=>{
        w.spawn('rock',44,152);w.spawn('bomb',40,152,{fuse:2});
    },[DOWN|B,...hold(40)]);
    const lies=w=>Object.assign(w.hero,{hp:50,state:H.STATE.STANDING,stunned:true,stunTimer:30,lying:true});
    run('blast on one who lies',fixture(),123,1,w=>{lies(w);w.spawn('bomb',44,150,{fuse:3});},hold(150));
    for(const type of ['arrow','rock'])run(type+' on one who lies',fixture(),123,1,w=>{lies(w);w.spawn(type,70,150,{vx:F(-7)});},hold(90));
    run('whip',fixture(),123,1,null,[B,...hold(20)]);
    {   // Down and B in the air: he picks up what is in his reach, and otherwise swings the whip
        let u;run('Down and B in the air',fixture(),123,1,w=>{u=w;},[A,A,A,A,A,A,DOWN|B,...hold(20)]);assert.equal(u.attackType,'whip');
        for(const [type,held] of [['rock','rock'],['springShoes',undefined]]){
            run('Down and B in the air, '+type,fixture(),123,1,w=>{u=w;w.hero.state=H.STATE.FALLING;w.hero.y-=12;w.spawn(type,w.hero.x+2,w.hero.y+4);},[DOWN|B,...hold(3)]);
            assert.equal(u.attackType,undefined);assert.equal(u.held?.type,held);assert.equal(!!u.equipment.springShoes,type==='springShoes');
        }
    }
    run('jar',fixture(),123,1,w=>w.spawn('jar',56,152),[B,...hold(20)]);
    // These seeds cover every branch of the jar's successive drop rolls.
    for(const seed of [1,2,3,4,11,15,16,17])run('jar drop seed '+seed,fixture(),seed,1,w=>w.spawn('jar',56,152),[B,...hold(35)]);
    run('bomb fuse',fixture(),123,1,null,[SELECT|B,...hold(150)]);
    run('low bomb',fixture(),123,1,null,[SELECT|B|DOWN,...hold(150)]);
    run('high bomb',fixture(),123,1,null,[SELECT|B|UP,...hold(150)]);
    { // Select switches when it is let go, if neither A nor B was down with it
        const S=SELECT;
        for(const [name,pads,mode] of [['alone',[S,S,S,0,0],1],['in one step',[S,0],1],['still down',[S,S,S],0],['and A',[S,S|A,S,0],0],['and A, let go first',[S,S|A,A,0],0],
            ['and B',[S,S|B,S,0,0],0],['and B at once',[S|B,S,0,0],0],['A held before',[A,A|S,A|S,A,0],0],['A held before, let go first',[A,A|S,S,S,0],0],['B held before',[B,B|S,S,0],0],
            ['A as it is let go',[S,S,A,0],1],['B as it is let go',[S,S,B,0],1],['twice',[S,0,S,0],2],['three times',[S,0,S,0,S,0],0]])
            assert.equal(read(run('Select '+name,fixture(),123,1,null,pads),sym.IG_MODE),mode,'Select '+name);
        assert.equal(read(run('whip after Select and B',fixture(),123,1,null,[S,S|B,S,0,0,B]),sym.IG_BOMBS),3);
    }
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
    assert.equal(word(under,'IG_ROPES'),4);assert.equal(read(under,sym.IG_COUNT),0);
    const both=fixture();both.kind[9*both.cols+3]=KIND.brick;both.kind[9*both.cols+4]=KIND.brick;
    const stopped=run('blocked down-rope',both,123,1,null,[SELECT|A|DOWN,...hold(15)]);
    assert.equal(word(stopped,'IG_ROPES'),4);assert.equal(read(stopped,sym.IG_COUNT),0);
    run('eight moving rocks',fixture(),123,1,w=>{for(let i=0;i<8;i++)w.spawn('rock',72+i*24,50+i*3,{vx:F(i%2?-2:2),vy:F(1)});},hold(50));
    const resting=run('eight resting rocks',fixture(),123,1,w=>{for(let i=0;i<8;i++)w.spawn('rock',72+i*24,156);},hold(50));
    assert.ok(Array.from({length:8},(_,s)=>getField(resting,'OFL',s)&4).every(Boolean),'all eight resting rocks tiled');
    const thrown=run('wake tiled rock and throw',fixture(),123,1,w=>w.spawn('rock',56,156),[...hold(15),...hold(10,RIGHT),DOWN|B,0,B,...hold(40)]);
    assert.equal(signed(word(thrown,'IG_HELD')),-1);assert.ok(fieldWord(thrown,'OXL',0)>56);
    run('off-grid block item contacts',fixture(),123,1,w=>{
        w.map.blocks.push({x:103,y:128,w:16,h:16,movable:true});w.spawn('rock',80,136,{vx:F(4)});w.spawn('rock',111,112);
    },hold(50));
    run('gem delay and money',fixture(),123,1,w=>{
        for(const type of ['emerald','ruby','sapphire','goldBar','goldBars','goldNugget'])w.spawn(type,40,152);
    },hold(260),(n,w)=>spawnDiamonds(n,w,1));
    run('chest contents',fixture(),123,1,w=>w.spawn('chest',44,152),[UP|B,...hold(150)]);
    for(const seed of [1,4,7,9,81])run('chest outcome '+seed,fixture(),seed,1,w=>w.spawn('chest',44,152),[UP|B,...hold(60)]);
    run('heavy chest throw',fixture(),123,1,w=>w.spawn('chest',48,152),[DOWN|B,0,B,...hold(60)]);
    for(const type of gearKeys.filter(t=>t!=='kapala'))run('free gear '+type,fixture(),123,1,w=>w.spawn(type,40,152),[DOWN|B,0,...hold(8,A),...hold(16)]);
    run('spring shoes from crate',fixture(),123,1,w=>w.spawn('crate',44,152,{extra:THING.springShoes}),[UP|B,0,DOWN|B,0,...hold(25,A),...hold(20)]);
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
    for(const paste of [true,false]){const walled=fixture();walled.kind[9*walled.cols+12]=KIND.brick;   // let go with its middle in a wall: it stays there
        run('bomb inside a wall, paste '+paste,walled,123,1,w=>w.spawn('bomb',207,152,{fuse:120,safe:10,sticky:paste}),hold(130));}
    run('paste held bomb ignition and throw',fixture(),123,1,w=>{w.equipment.paste=true;w.spawn('bomb',44,152);},[DOWN|B,0,B,0,B,...hold(130)]);
    run('crate explicit supply',fixture(),123,1,w=>w.spawn('crate',44,152,{extra:THING.bombBox}),[UP|B,...hold(50)]);
    run('crate random contents',fixture(),123,1,w=>w.spawn('crate',44,152),[UP|B,...hold(50)]);
    const full=run('full pool crate waits',fixture(),123,1,w=>{
        for(let i=0;i<60;i++)w.spawn('rock',500,400);
        for(let i=0;i<3;i++)w.spawn('goldBar',40,156);
        w.spawn('crate',44,152,{extra:THING.bombBox});
    },[UP|B,...hold(30)]);
    assert.equal(waitingLoot(full).length,0,'deferred crate loot eventually appeared');
    for(const seed of [312,81,101,88,55,15,178,31,66,20,40,33,48,63,161,50,22,6,1,3])run('crate outcome '+seed,fixture(),seed,1,w=>w.spawn('crate',44,152),[UP|B,...hold(15)]);
    run('money beyond 65535',fixture(),123,1,null,hold(1150),(n,w)=>spawnDiamonds(n,w,20));
    run('area-scaled treasure',fixture(),123,5,w=>w.spawn('goldNugget',40,152),hold(50));
    const gold=fixture(),looks=require('../../build/art/mines/looks.json');gold.objects=[];
    for(let r=7;r<=9;r++)for(let c=7;c<=8;c++){
        const sprite=(r+c)%2?'sBrickGold':'sBrickGoldBig';gold.kind[r*gold.cols+c]=KIND.brick;gold.look[r*gold.cols+c]=looks[sprite];gold.objects.push({o:'oBrick',sprite,x:c*16,y:r*16});
    }
    for(const [x,y] of [[20,150],[23,150],[28,150],[24,24]])for(const dx of [0,14,22,28])run(`blast at the edge ${x},${y} ${dx}`,fixture(),123,1,w=>{Object.assign(w.hero,{x:x+dx,y:Math.max(24,y-6),hp:30});w.spawn('rock',x+dx+3,y-2);w.spawn('jar',x+16,y-6);w.spawn('bomb',x,y,{fuse:5});},hold(60));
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
    for(const type of ['rock','jar','skull','chest','lockedChest','crate','flareCrate','dice','bombBag','bombBox','ropePile','goldBars','rubyBig'])for(const side of [-1,1]){ // the box of a thing is not always around its middle
        const d=fixture();d.kind[8*d.cols+(side<0?10:3)]=side<0?KIND.arrowLeft:KIND.arrowRight;
        for(let y=112;y<=152;y+=2)run('trap sees '+type+' '+side+' at '+y,d,9,1,w=>{w.hero.x=200;w.hero.y=152;w.spawn(type,side<0?128:88,y,{vx:side*200,vy:-40,...(type==='dice'?{die:3}:{})});},hold(3));
    }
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
    for(const dx of [1,2,3,4])for(const side of [1,-1]){   // the creature carries it partly into a wall and is gone: it comes out by a pixel a step, but not with its middle in the wall
        const data=fixture();data.kind[9*data.cols+7]=KIND.brick;data.kind[9*data.cols+4]=KIND.brick;   // 112-128 and 64-80
        const w=W.createWorld(1,123,{map:data}),n=fresh(),label=`sticky bomb let go ${dx} inside the wall ${side}`;
        const b=w.spawn('bomb',92,152,{vx:F(4),sticky:true,fuse:60});init(n,w,data);
        const t=w.spawn('snake',96,152,{vx:0,vy:0});put(n,'IG_TEST_X',96);put(n,'IG_TEST_Y',152);command(n,7,typeId('snake'));const slot=word(n,'IG_TEST_RESULT');
        w.step();command(n,2);compare(n,w,label+' sticks');assert.equal(b.attachedId,t.id);
        t.x=(side>0?108:84)+side*dx-b.attachX;setFieldWord(n,'OXL',slot,t.x);command(n,9);b.x=t.x+b.attachX;compare(n,w,label+' is carried');
        command(n,8,slot);w.remove(t);putField(n,'OTYPE',slot,0);write(n,sym.IG_REMOVED,1);write(n,sym.IG_TEST_MCOUNT,0);
        for(let i=0;i<8;i++){w.step();command(n,2);compare(n,w,`${label} step ${i}`);}
        assert.equal(b.attachedId,0);if(dx<4)assert.ok(side>0?b.x<=108:b.x>=84,label+' stays inside');
    }
    for(const dx of [1,2,3])for(const side of [1,-1]){   // the creature carries it partly into a wall and a blast tears it off: the same
        const data=fixture();data.kind[9*data.cols+7]=KIND.brick;data.kind[9*data.cols+4]=KIND.brick;
        const w=W.createWorld(1,123,{map:data}),n=fresh(),label=`sticky bomb blown off ${dx} inside the wall ${side}`;
        const b=w.spawn('bomb',92,152,{vx:F(4),sticky:true,fuse:60}),z=w.spawn('bomb',side>0?92:100,130,{fuse:4});init(n,w,data);
        const t=w.spawn('snake',96,152,{vx:0,vy:0});put(n,'IG_TEST_X',96);put(n,'IG_TEST_Y',152);command(n,7,typeId('snake'));const slot=word(n,'IG_TEST_RESULT');
        w.step();command(n,2);compare(n,w,label+' sticks');assert.equal(b.attachedId,t.id);
        b.attachX=side*100;b.attachY=0;for(let i=0;i<64;i++)if(typeName(getField(n,'OTYPE',i))==='bomb'&&getField(n,'OANIM',i)===slot+1){putField(n,'OFACE',i,b.attachX&255);putField(n,'OFRAME',i,0);}
        t.x=(side>0?108:84)+side*dx-b.attachX;t.y=b.y;setFieldWord(n,'OXL',slot,t.x&65535);setFieldWord(n,'OYL',slot,t.y);command(n,9);b.x=t.x+b.attachX;compare(n,w,label+' is carried');
        let off=0;for(let i=0;i<10;i++){w.step();command(n,2);compare(n,w,`${label} step ${i}`);if(!b.attachedId)off++;}
        assert.ok(off>3,label+' is off');
    }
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
    // oDiamond inherits its initial zero velocity from oTreasure. Gravity
    // starts on the first unsupported treasure step, including after conversion.
    const airData=fixture(),airWorld=W.createWorld(1,4080341979,{map:airData}),airNes=fresh();
    const flyingGem=airWorld.spawn('rubyBig',120,120,{vy:F(-2)});init(airNes,airWorld,airData);
    command(airNes,11,0);
    assert.equal(signed(word(airNes,'IG_TEST_RESULT')),-1,'convert airborne gem');
    assert.equal(fieldWord(airNes,'OVYL',0),0,'new diamond starts at rest');
    const diamond=airWorld.spawn('diamond',flyingGem.x,flyingGem.y);airWorld.remove(flyingGem);
    airWorld.step();cycles.push(command(airNes,2));itemCycles.push(measure-trapCycles);
    assert.equal(diamond.vy,F(0.6),'the unsupported diamond accelerates on its first step');
    compare(airNes,airWorld,'airborne ghost diamond');
    console.log('PASS airborne diamond starts with vy 0, then gains gravity');
}
if(process.argv.includes('--diamond-wall')){
    const data=fixture();
    data.kind[8*data.cols+7]=data.kind[9*data.cols+7]=KIND.brick;
    const w=W.createWorld(1,291685199,{map:data}),n=fresh();
    const gem=w.spawn('emeraldBig',120,136,{buried:true});
    init(n,w,data);
    command(n,11,0);
    assert.equal(signed(word(n,'IG_TEST_RESULT')),-1,'convert the gem inside the brick');
    const diamond=w.spawn('diamond',gem.x,gem.y);
    w.remove(gem);
    stepBoth({w,n},'diamond starts inside a brick');
    cell(n,w,7,9,KIND.empty,false);
    if(process.env.FAULT==='diamond')putField(n,'OSTATUS',0,getField(n,'OSTATUS',0)&~32);
    stepBoth({w,n},'diamond after the brick below it breaks');
    assert.equal(diamond.vy,0,'the remaining brick still holds the diamond');
    cell(n,w,7,8,KIND.empty,false);
    stepBoth({w,n},'diamond after its own brick breaks');
    assert.equal(diamond.vy,F(0.6),'gravity begins when the diamond is free');
    console.log('PASS the diamond stays in its brick until that brick breaks');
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
const shopFixture=(list,change)=>{const d=fixture();d.path=Array.from({length:4},()=>Array(4).fill(0));d.path[1][0]=4;change?.(d.kind,d.cols);d.things=Uint8Array.from([...list.flat(),0]);return d;};
if (process.argv.includes('--price-width') || process.argv.includes('--shop') && !process.env.ONLY) {
    for (const [level, price, putDown, balance] of [
        [5, 75000, false, 74999], [5, 75000, false, 75000], [5, 75000, false, 131072],
        [14, 70000, true, 69999], [14, 70000, true, 70000],
    ]) {
        const label = 'wide price ' + level + ' with ' + balance;
        const pads = putDown ? [SELECT, 0] : [DOWN|B, 0, SELECT, 0];
        const data = shopFixture([[THING.shopkeeper,8,9,7], [THING.damsel,3,9,1]]);
        const {w} = shopRun(label, data, 24, level, w => {
            Object.assign(w.hero, {x:50, y:152, state:H.STATE.STANDING});
            w.camera();
            w.money = balance;
        }, pads);
        assert.equal(w.money, balance >= price ? balance - price : balance, label);
        assert.equal(putDown ? w.stats.kissesBought : w.stats.itemsBought, Number(balance >= price), label);
    }
}
if(process.argv.includes('--shop')){
    // One room is a shop: x to 175, y 144 to 271. Its floor is y 160.
    const only=process.env.ONLY,shopRun0=shopRun;
    const store=shopFixture;
    const twos={};
    const keeper=(style=1,col=8)=>[THING.shopkeeper,col,9,style],T=(type,col,extra=1)=>[THING[type],col,9,extra];
    const stand=(w,x,y=152)=>{Object.assign(w.hero,{x,y,state:H.STATE.STANDING});w.camera();};
    const test=(label,...rest)=>{if(only&&!label.includes(only))return {};return shopRun0(label,...rest);};
    const took=(r,check)=>{if(r.w)check(r.w);};
    const stock=Object.keys(THING).filter(t=>STOCK(t));assert.equal(stock.length,20);
    const buy=[DOWN|B,0,0,SELECT,0,0,0,DOWN|B,...hold(12)];
    for(const type of stock)for(const level of [1,3])took(test('buy '+type+' level '+level,store([keeper(),T(type,3)]),7+level,level,w=>{stand(w,w.objects.find(o=>o.type===type).x+2);w.money=70000;},buy),
        w=>{assert.ok(w.money<70000);assert.equal(w.thiefLevel,0);assert.equal(w.stats.itemsBought,1);});
    for(const type of ['jetpack','bombBag','pistol','mitt'])took(test('too poor for '+type,store([keeper(),T(type,3)]),9,2,w=>{stand(w,w.objects.find(o=>o.type===type).x);w.money=900;},[...buy,RIGHT,RIGHT,0,SELECT,...hold(20)]),
        w=>{assert.equal(w.money,900);assert.equal(w.stats.itemsBought,0);});
    took(test('exactly enough',store([keeper(),T('ropePile',3)]),9,1,w=>{stand(w,w.objects.find(o=>o.type==='ropePile').x);w.money=2500;},buy),w=>assert.equal(w.money,0));
    took(test('money over 65535',store([keeper(),T('jetpack',3)]),9,1,w=>{stand(w,w.objects.find(o=>o.type==='jetpack').x);w.money=65536+1000;},buy),w=>assert.equal(w.money,46536));
    took(test('cape for jetpack',store([keeper(),T('jetpack',3)]),9,1,w=>{stand(w,w.objects.find(o=>o.type==='jetpack').x);w.money=30000;w.equipment.capePickup=true;},[...buy,...hold(60)]),w=>assert.equal(w.stats.itemsBought,1));
    for(const type of ['gloves','bombBox','shotgun','ropePile'])for(const [way,facing] of [[RIGHT,1],[LEFT,-1]]){
        took(test('carry out '+type+(facing>0?' face first':' backwards'),store([keeper(1,3),T(type,9),T('mitt',6),T('machete',5,2)]),11,1,w=>{stand(w,w.objects.find(o=>o.type===type).x);w.money=99;},
            facing>0?[DOWN|B,0,...hold(50,RIGHT),...hold(20)]:(i,w)=>i<2?[DOWN|B,0][i]:i<80?w.hero.x<171?RIGHT:(w.hero.vx=0,w.hero.facing=-1,null):null),
            w=>{if(facing>0)assert.equal(w.thiefLevel,2);});
        if(facing<0)took(test('carried out backwards '+type,store([keeper(1,3),T(type,10),T('mitt',6)]),11,1,w=>{stand(w,174);const o=w.objects.find(o=>o.type===type);o.held=true;w.held=o;o.x=170;o.y=150;w.hero.facing=-1;w.hero.vx=F(2);},hold(40)),
            w=>assert.equal(w.thiefLevel,2));
    }
    for(const type of ['mitt','bombBag','pistol','compass'])took(test('thrown out '+type,store([keeper(1,3),T(type,9),T('jetpack',6)]),12,1,w=>{stand(w,w.objects.find(o=>o.type===type).x);},type==='pistol'?[DOWN|B,0,RIGHT,...hold(8,DOWN),DOWN|B,...hold(60)]:[DOWN|B,0,RIGHT,RIGHT|B,...hold(60)]),
        w=>{if(type!=='pistol')assert.equal(w.thiefLevel,2);});
    took(test('stolen twice',store([keeper(1,3),T('mitt',9),T('gloves',6)]),12,1,w=>{stand(w,w.objects.find(o=>o.type==='mitt').x);w.thiefLevel=1;},[DOWN|B,0,...hold(60,RIGHT)]),w=>assert.equal(w.thiefLevel,1));
    took(test('a murderer cannot buy',store([keeper(),T('gloves',3)]),12,1,w=>{stand(w,w.objects.find(o=>o.type==='gloves').x);w.money=50000;w.murderer=true;},buy),w=>assert.equal(w.money,50000));
    took(test('the keeper is dead',store([keeper(),T('gloves',3),T('bombBag',4),T('mitt',5,2)]),12,1,w=>{stand(w,56);w.money=50000;w.objects.find(o=>o.type==='shopkeeper').status=99;w.objects.find(o=>o.type==='shopkeeper').hp=0;w.objects.find(o=>o.type==='shopkeeper').deadBody=true;w.murderer=true;},[0,0,...buy,...hold(20,RIGHT)]),w=>assert.equal(w.money,50000));
    // Two shopkeepers: who becomes angry? The second one stands at the exit; the level is that of a thief, or, so that things keep their price, not.
    for(const [col,dead,known] of [[13,0,0],[17,0,0],[24,0,0],[36,0,0],[13,1,0],[24,2,0],[13,0,1],[24,0,2]])for(const first of [0,1])for(const thief of [0,2]){
        const two=[keeper(1,3),keeper(8,col)],setup=(more)=>w=>{w.thiefLevel=thief;const k=w.objects.filter(o=>o.type==='shopkeeper');
            if(dead){const d=k[first?2-dead:dead-1];d.status=99;d.hp=0;d.deadBody=true;}if(known)k[first?2-known:known-1].angered=true;more(w);},things_=first?two.reverse():two;
        const name=`two keepers ${col} dead ${dead} knows ${known} ${first?'the guard first':''} thief ${thief}: `,angry=w=>w.objects.filter(o=>o.type==='shopkeeper'&&o.angered).length,seen_=(k,w)=>{if(!w)return;const a=angry(w)-(known?1:0);twos[k+' '+a]=(twos[k+' '+a]||0)+1;};
        for(const x of [184,200,216,250,300])seen_('die outside',test(name+'die at '+x,store([...things_,T('dice',5,2)]),26,1,setup(w=>{stand(w,60);const d=w.objects.find(o=>o.type==='dice');d.x=x;d.y=150;}),hold(4)).w);
        seen_('bomb',test(name+'bomb',store(things_),26,1,setup(w=>{stand(w,60);w.spawn('bomb',100,150,{fuse:40});}),hold(8)).w);
        seen_('far bomb',test(name+'bomb far from him',store(things_),26,1,setup(w=>{stand(w,60);w.spawn('bomb',168,150,{fuse:40});}),hold(8)).w);
        seen_('wall',test(name+'wall',store(things_,(kind,cols)=>{kind[9*cols+14]=kind[8*cols+14]=KIND.shopBrick;}),26,1,setup(w=>{stand(w,60);w.spawn('bomb',222,150,{fuse:3});}),hold(12)).w);
        if(!thief&&!first)seen_('theft',   // SHOP_KEEPER takes the first: a level with things for sale has only one
            test(name+'theft',store([...things_,T('mitt',9)]),26,1,setup(w=>stand(w,w.objects.find(o=>o.type==='mitt').x)),[DOWN|B,0,...hold(60,RIGHT)]).w);
        if(!thief&&!first)seen_('theft backwards',   // the thing is behind him and still inside: oPlayer1.gml:812-830, before oItem's own rule
            test(name+'theft backwards',store([...things_,T('mitt',10)]),26,1,setup(w=>{stand(w,174);const o=w.objects.find(o=>o.type==='mitt');o.held=true;w.held=o;o.x=170;o.y=150;w.hero.facing=-1;w.hero.vx=F(2);}),hold(40)).w);
    }
    console.log('two shopkeepers, how many became angry:',JSON.stringify(twos));
    for(const k of ['die outside 0','die outside 1','far bomb 0','bomb 1','bomb 2','wall 1','wall 2','theft 1','theft backwards 1'])assert.ok(only||twos[k],'never seen: '+k);
    // a wall of the shop, and one of another kind
    for(const k of [KIND.shopSolid,KIND.shopBrick,KIND.shopSmooth,KIND.brick])for(const near_ of [0,1])took(test('blast at wall '+k+(near_?' with goods':''),store([keeper(1,3),T('mitt',6)],(kind,cols)=>{kind[9*cols+14]=kind[8*cols+14]=k;}),13,1,w=>{stand(w,60);w.spawn('bomb',222,150,{fuse:6});if(near_)w.spawn('rock',200,152);},hold(60)),
        w=>assert.equal(w.thiefLevel,k===KIND.brick||k===KIND.shopSolid&&!w.objects.find(o=>o.type==='shopkeeper').angered?0:2));
    for(let x=20;x<180;x+=9)test('bomb at '+x,store([keeper(1,8),T('mitt',6)]),14,1,w=>{stand(w,40);w.spawn('bomb',x,150,{fuse:5});},hold(4));
    {   // the odds of a new prize, byte by byte: a wrong one would show in one roll of hundreds
        const want=[...W.highEndOdds.flatMap(([k,t])=>[k,typeId(t)]),0,typeId('bombBox')],at=sym['SHOP-ODDS']-0xc000;
        assert.deepEqual([...fs.readFileSync(path.join(dir,'item-game-data.bin')).subarray(23*8192+at,23*8192+at+want.length)],want,'odds of the prizes');
    }
    test('bomb that is not lit',store([keeper(1,8)]),14,1,w=>{stand(w,40);w.spawn('bomb',120,150);},hold(20));
    for(const style of [6,7])took(test('a murderer, not wanted: no bet, no kiss '+style,store([keeper(style,8),T('damsel',3)]),12,1,w=>{stand(w,56);w.money=50000;w.murderer=true;},buy),w=>{assert.equal(w.money,50000);assert.ok(!w.bet);});
    for(const style of [1,6])took(test('money beyond 65535 pays '+style,store([keeper(style,8),T('gloves',3)]),12,1,w=>{stand(w,w.objects.find(o=>o.type==='gloves').x);w.money=65536+100;},buy),w=>assert.ok(w.money<65536+100&&w.equipment.gloves));
    for(const x of [30,170])for(const y of [60,100,140])test('bomb in the air '+x+','+y,store([keeper(1,8)]),14,1,w=>{stand(w,40);w.spawn('bomb',x,y,{fuse:60});},hold(50));
    // every kind at rest and blown about, also downwards into its floor
    for(const type of [...stock,'dice'])for(const [x,y] of [[0,-6],[14,-4],[-14,-4],[12,8]])test('blown about '+type+' '+[x,y],store([]),17,1,w=>{stand(w,300);const o=w.spawn(type,120,152,type==='dice'?{die:3}:{});w.spawn('bomb',120+x,152+y,{fuse:25});},hold(70));
    for(const type of ['machete','rock','goldBar'])for(const [x,y] of [[120,160],[121,163]])for(const v of [[-1280,1536],[-1280,-800],[0,1000]])test('centre in the floor '+type+[x,y,v],store([]),17,1,w=>{stand(w,300);w.spawn(type,x,y,{vx:v[0],vy:v[1]});},hold(20));
    for(const type of ['machete','rock','goldBar','mitt'])for(const [x,y] of [[120,160],[128,160]])for(const bx of [134,106])test('rested in the floor '+type+[x,y,bx],store([]),17,1,w=>{stand(w,300);w.spawn(type,x,y);w.spawn('bomb',bx,150,{fuse:60});},hold(100));
    // dice: he bets, throws both; many seeds, so that he wins, loses and has a seven
    const throwDice=(i,w)=>{
        const h=w.hero;if(i===0)return SELECT;if(i<3||i>900)return i>900?null:0;
        if(!w.bet)return w.settled===undefined?(w.settled=i,0):i>w.settled+40?null:0;
        if(w.held)return i%6===0?B:0;
        const die=w.objects.find(o=>o.type==='dice'&&!o.rolled&&!o.rolling&&!o.dead);if(!die)return 0;
        if(die.vx||die.vy)return 0;
        return Math.abs(die.x-h.x)>8?die.x>h.x?RIGHT:LEFT:i%4===0?DOWN|B:0;
    };
    const results={};
    for(let k=1;k<=Number(process.env.H8_DICE||30);k++){
        const prize=stock[k%20],r=test('dice '+k,store([keeper(6,6),T('dice',4,1+k%6),T('dice',5,1+k%5),T(prize,8,2)]),500+k*77,1+k%4,w=>{stand(w,48);w.money=9000;w.hero.facing=k&1?1:-1;},throwDice);
        if(r.w)results[r.w.stats.diceGamesWon?'win':r.w.stats.diceGamesLost?'lose':'other']=(results[r.w.stats.diceGamesWon?'win':r.w.stats.diceGamesLost?'lose':'other']||0)+1;
    }
    for(let a=1;a<=6;a++)for(let b=1;b<=6;b++)for(const poor of [0,1])if(!poor||a===b)test('dice '+a+'+'+b,store([keeper(6,6),T('dice',4,a),T('dice',5,b),T(stock[(a*6+b)%20],b&1?3:8,2)]),900+a*7+b,1+(a+b)%4,w=>{stand(w,b&2?60:110);w.money=9000;w.bet=1000+w.level*500;
        for(const o of w.objects)if(o.type==='dice')o.rolled=true;},hold(poor?3:30));
    test('one bet at a time',store([keeper(6,6),T('dice',4,2),T('dice',5,3)]),21,2,w=>{stand(w,48);w.money=2500;},[SELECT,0,SELECT,0,0]);
    test('no money to bet',store([keeper(6,6),T('dice',4,2),T('dice',5,3)]),21,2,w=>{stand(w,48);w.money=1999;},[SELECT,0,SELECT,0,0]);
    took(test('second roll of a die',store([keeper(6,3),T('dice',4,2),T('dice',5,3),T('mitt',6,2)]),22,1,w=>{stand(w,70);w.bet=1500;w.objects.find(o=>o.type==='dice').rolled=true;},(i,w)=>i>250?null:w.held?i%5===0?B:0:i%30===0?DOWN|B:0),
        w=>{if(w.thiefLevel)assert.equal(w.thiefLevel,2);});
    took(test('die carried out',store([keeper(6,3),T('dice',9,2),T('dice',5,3),T('mitt',6,2)]),22,1,w=>stand(w,154),[DOWN|B,0,...hold(60,RIGHT)]),w=>assert.equal(w.thiefLevel,2));
    for(const gone of [0,128]){ // what wakes when no shopkeeper is left has no price, only a prize stays one, and a die keeps its face: item-price.fth. This ROM wakes a whole level at once, so they are put in here; it does not adopt the ankh, the game does
        const {n}=test('wakes, no shopkeeper left '+gone,store([keeper()]),31,1,w=>stand(w,60),hold(2));if(!n)continue;
        const late=[['mitt',1,gone?0:1],['pistol',2,gone?3:2],['dice',5,5],['rock',0,0]];write(n,M.void,gone);
        late.forEach(([type,extra],i)=>{const s=50+i;assert.equal(getField(n,'OTYPE',s),0,'a free slot');
            for(const f of ['OANIM','OFRAME','OSTATUS','OHP'])putField(n,f,s,0);for(const f of ['OVXL','OVYL'])setFieldWord(n,f,s,0);
            setFieldWord(n,'OXL',s,40+20*i);setFieldWord(n,'OYL',s,152);putField(n,'OFL',s,1);putField(n,'OSOURCE',s,0);putField(n,'OEXTRA',s,extra);putField(n,'OTYPE',s,typeId(type));});
        write(n,sym.ITEM_EPOCH,(read(n,sym.ITEM_EPOCH)+1)&255);command(n,2,0);
        late.forEach(([type,,want],i)=>{assert.ok(getField(n,'OFL',50+i)&16,type+' has woken');assert.equal(getField(n,'OANIM',50+i),want,`price of ${type}, mark ${gone}`);});
    }
    took(test('far outside',store([keeper(1,8),[THING.pistol,36,9,1]]),72,1,w=>stand(w,60),Array(30).fill(0)),w=>assert.ok(w.objects.find(o=>o.type==='pistol').cost&&!w.thiefLevel)); // nobody sees it: it keeps its price
    for(const prize of ['pistol','shotgun','machete','mattock'])for(const facing of [1,-1]){ // a prize after the shopkeeper got angry is free, and stays in his hands outside
        const w=test('free prize '+prize+facing,store([keeper(8,8),T(prize,4,2)]),71,1,w=>{stand(w,w.objects.find(o=>o.type===prize).x);w.money=0;w.hero.facing=facing;const k=w.objects.find(o=>o.type==='shopkeeper');k.angered=true;for(const o of w.objects)if(o.cost){o.cost=0;o.forSale=false;}},[DOWN|B,...Array(40).fill(0)]);
        took(w,w=>assert.ok(w.held?.prize&&!w.held.cost));
    }
    took(test('prize paid, then bet',store([keeper(6,8),T('gloves',3,2)]),23,1,w=>{stand(w,w.objects.find(o=>o.type==='gloves').x);w.money=12000;},[DOWN|B,0,SELECT,0,0]),w=>assert.ok(w.bet&&w.equipment.gloves));
    // the damsel: a kiss, bought, too dear, carried out, thrown out
    for(const level of [1,2,3,4])for(const money of [70000,60000,14999,4999])test('damsel level '+level+' money '+money,store([keeper(7,8),T('damsel',3)]),24,level,w=>{stand(w,50);w.money=money;},[SELECT,0,0,DOWN|B,0,0,SELECT,0,0,SELECT,0,DOWN|B,0,SELECT,0]);
    for(let x=20;x<100;x+=3)test('kiss from '+x,store([keeper(7,8),T('damsel',3)]),24,1,w=>{stand(w,x);w.money=9000;},[SELECT,0]);
    took(test('damsel carried out',store([keeper(7,3),T('damsel',9)]),25,1,w=>{stand(w,150);w.money=100;},[DOWN|B,0,...hold(50,RIGHT),B,...hold(5)]),w=>assert.equal(w.thiefLevel,2));
    took(test('damsel bought and carried out',store([keeper(7,3),T('damsel',9)]),25,1,w=>{stand(w,150);w.money=20000;},[DOWN|B,0,SELECT,0,...hold(50,RIGHT),B,...hold(5),DOWN|B,0]),w=>assert.equal(w.thiefLevel,0));
    for(const facing of [1,-1])for(const x of [168,170,172,174]){ // she is 4 pixels ahead of him: outside while he is still in the shop
        const out=x+4*facing>175;took(test('damsel held at the door '+x+' '+facing,store([keeper(7,3),T('damsel',9)]),25,1,w=>{stand(w,x);w.money=100;const d=w.objects.find(o=>o.type==='damsel');d.held=true;w.held=d;d.x=x+4*facing;d.y=152;w.hero.facing=facing;},hold(4)),w=>assert.equal(w.thiefLevel,out?2:0));
    }
    took(test('damsel outside, by herself',store([keeper(7,3),T('damsel',9)]),25,1,w=>{stand(w,60);const d=w.objects.find(o=>o.type==='damsel');d.x=200;},hold(3)),w=>assert.equal(w.thiefLevel,2));
    took(test('damsel outside, nobody sees it',store([keeper(7,3),T('damsel',9)]),25,1,w=>{stand(w,60);const d=w.objects.find(o=>o.type==='damsel');d.x=600;},hold(3)),w=>assert.equal(w.thiefLevel,0));
    took(test('thrown out beside the damsel',store([keeper(7,3),T('mitt',9),T('damsel',5)]),25,1,w=>stand(w,w.objects.find(o=>o.type==='mitt').x),[DOWN|B,0,RIGHT,RIGHT|B,...hold(60)]),w=>assert.equal(w.thiefLevel,2));
    test('damsel thrown out',store([keeper(7,3),T('damsel',9)]),25,1,w=>stand(w,150),[DOWN|B,0,RIGHT,RIGHT|B,...hold(20)]);
    // bodies and the damsel among things
    const lying=(w,type,x,status,hp=1,y=144)=>w.spawn(type,x,y,{status,hp,counter:200});
    for(const [label,make] of Object.entries({
        'body':w=>lying(w,'caveman',36,98),'dead body':w=>lying(w,'snake',36,99,0),'one that lives nearer':w=>{lying(w,'caveman',28,98);lying(w,'snake',37,0);},
        'one that lives farther':w=>{lying(w,'caveman',36,98);lying(w,'snake',28,0);},'a rock first':w=>{lying(w,'caveman',36,98);w.spawn('rock',50,152);},
        'damsel or rock':w=>{lying(w,'damsel',44,0,4,152);w.spawn('rock',42,152);},'rock or damsel':w=>{lying(w,'damsel',42,0,4,152);w.spawn('rock',44,152);},'the same distance':w=>{lying(w,'damsel',43,0,4,152);w.spawn('rock',37,152);},
        'damsel leaving':w=>lying(w,'damsel',42,4,4,152),'damsel in the wall':w=>lying(w,'damsel',44,0,4,161),'dead damsel':w=>lying(w,'damsel',44,99,0,152),
        'shopkeeper stunned':w=>lying(w,'shopkeeper',36,98,20)}))
        for(const x of [30,40,46])test('pick up: '+label+' from '+x,store([]),26,1,w=>{stand(w,x);make(w);},[DOWN|B,0,0,RIGHT,RIGHT,0,B,...hold(12),DOWN|B,0,UP|B,0,0]);
    if(!only||only==='ghost'){ // the ghost of bank 17 goes over gems that lie, fly and are part of the background; the items' code hears of it by $721E
        const greedy=parseInt(fs.readFileSync(path.join(dir,'mobs-giant.sym'),'utf8').split('\n').find(l=>l.slice(5)==='MGREEDY'),16);let turned=0,drawn=0;
        for(let k=0;k<40;k++){
            let r=(k+1)*2654435761>>>0;const roll=n=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return (r>>>16)%n;};
            const data=fixture(),w=W.createWorld(1,900+k,{map:data}),n=fresh();stand(w,300);
            for(let i=0;i<8;i++)w.spawn(['emeraldBig','sapphireBig','rubyBig','goldBar','rock','emeraldBig'][roll(6)],80+roll(8)*16,156,roll(4)?{}:{vx:roll(1000)-500,vy:-roll(900)});
            init(n,w,data);
            for(let t=0;t<90;t++){
                stepBoth({w,n},'ghost '+k+':'+t);
                if(t<20||t%7)continue;
                const x=70+roll(130),y=130+roll(30);
                for(const p of w.objects.slice())if(!p.dead&&['emeraldBig','sapphireBig','rubyBig'].includes(p.type)&&p.x-p.half<x+12&&p.x+p.half>x+4&&p.y-p.top<y+16&&p.y+p.bottom>y){
                    if(getField(n,'OFL',p.now)&4)drawn++;w.spawn('diamond',p.x,p.y);w.remove(p);turned++;}
                put(n,'IG_TEST_X',x);put(n,'IG_TEST_Y',y);put(n,'IG_TEST_RESULT',greedy);command(n,15);
            }
        }
        assert.ok(turned>50&&drawn>20);console.log('PASS ghost over gems:',turned,'became diamonds,',drawn,'of them out of the background');
    }
    // prices of 3 bytes: one coin too few, enough, plenty
    for(const level of [5,8,11,15])for(const more of [-1,0,200000])took(test('dear damsel, level '+level+' money '+more,store([keeper(7,8),T('damsel',3)]),31,level,w=>{stand(w,50);w.money=15000*level+more;},[DOWN|B,0,0,SELECT,0,SELECT,0,DOWN|B,0]),
        w=>assert.equal(w.money<15000*level+more,more>=0||level>0&&w.stats.kissesBought>0));
    for(const level of [5,12,15])for(const type of ['jetpack','mattock','mitt'])test('late level '+level+' '+type,store([keeper(1,8),T(type,3)]),32,level,w=>{stand(w,w.objects.find(o=>o.type===type).x);w.money=type==='mitt'?66000:24000;},buy);
    // Seven shops as in the black market, here four of them side by side: rooms from 16, 176, 336 and 496, the dice in the third; the ankh is only in the ROM of the game, see game-areas.js.
    const row=(list,setup)=>[(()=>{const d=store(list);d.path[1]=[4,4,5,4];return d;})(),w=>{w.flags.blackMarket=true;setup(w);}],
        four=[keeper(1,3),keeper(4,13),keeper(6,23),keeper(9,34)],goods=[T('mitt',5),T('bombBag',7),T('compass',15),T('jetpack',17),T('dice',25,2),T('dice',27,3),T('gloves',29,2),T('mattock',37)],keepersOf=w=>w.objects.filter(o=>o.type==='shopkeeper');
    const market=(label,seed,level,setup,pads,list=[...four,...goods])=>{const [d,f]=row(list,setup);return test('market: '+label,d,seed,level,f,pads);};
    const beside=(w,type)=>stand(w,w.objects.find(o=>o.type===type).x);
    for(const type of ['mitt','bombBag','compass','jetpack','gloves','mattock'])for(const money of [49999,50000,500000])took(market('buy '+type+' with '+money,41,7,w=>{beside(w,type);w.money=money;},buy),w=>{if(money>49999&&(type!=='gloves'))assert.equal(w.stats.itemsBought,1);});
    for(const [x,bet] of [[60,0],[200,0],[380,1],[520,0]])took(market('bet at '+x,42,7,w=>{stand(w,x);w.money=70000;},[SELECT,0,SELECT,0]),w=>assert.equal(w.stats.diceGamesPlayed,bet));
    for(const type of ['mitt','compass','jetpack','mattock'])for(const to of [LEFT,RIGHT])for(const money of [0,100000])market('carries '+type+(to===LEFT?' left ':' right ')+money,43,7,w=>{beside(w,type);w.money=money;},[DOWN|B,0,...hold(130,to),SELECT,0,0]);
    for(let i=0;i<4;i++)for(const type of ['mitt','compass','dice','mattock'])took(market('killed keeper '+i+' '+type,44,7,w=>{beside(w,type);w.money=100000;const k=keepersOf(w)[i];k.status=99;k.hp=0;k.deadBody=true;w.murderer=true;},[0,0,...buy,...hold(80,RIGHT)]),w=>assert.equal(w.stats.itemsBought+w.stats.diceGamesPlayed,0));
    for(let i=0;i<4;i++)for(const type of ['mitt','compass','dice','mattock'])market('stunned keeper '+i+' '+type,45,7,w=>{beside(w,type);w.money=100000;const k=keepersOf(w)[i];k.status=98;k.counter=90;},[0,0,...buy,...hold(60,RIGHT)]);
    for(const x of [30,100,180,260,350,420,520,600])market('bomb at '+x,46,7,w=>{stand(w,60);w.spawn('bomb',x,150,{fuse:5});},hold(6));
    {const [d,f]=row([keeper(1,3),keeper(6,13),keeper(4,23),...goods],w=>{w.flags.blackMarket=true;stand(w,220);w.money=9000;});d.path[1]=[4,5,4,0];test('market: seven shops of other places',d,47,7,f,[SELECT,0,SELECT,0]);}
    let visits=+(process.env.VISITS||60),sum={bought:0,stolen:0,games:0,ended:0,killed:0};
    for(let seed=1;seed<=visits;seed++){
        let q=seed*7919+3,pad=0,left=0;const roll=n=>{q=(Math.imul(q,1664525)+1013904223)>>>0;return (q>>>16)%n;},acts=[0,RIGHT,LEFT,RIGHT|A,LEFT|A,B,RIGHT|B,LEFT|B,DOWN|B,DOWN|B,DOWN|B,SELECT,SELECT,DOWN];
        const list=[...four,...goods];if(roll(3)===0)list.push(keeper(8,20+roll(18)));
        const {w}=market('visit '+seed,seed,7+roll(2),w=>{const to=w.objects.filter(o=>o.cost||o.type==='dice');stand(w,to[roll(to.length)].x);w.money=[900,20000,70000,300000][roll(4)];w.bombs=0;
            if(roll(5)===0){const k=keepersOf(w)[roll(4)];k.status=99;k.hp=0;k.deadBody=true;w.murderer=true;sum.killed++;}},
            i=>{if(i>=400)return null;if(!left){pad=acts[roll(acts.length)];left=1+roll(pad&B?3:20);}left--;return pad;},list);
        if(w){sum.bought+=w.stats.itemsBought;sum.stolen+=w.stats.itemsStolen;sum.games+=w.stats.diceGamesPlayed;sum.ended+=w.stats.diceGamesWon+w.stats.diceGamesLost;}
    }
    console.log('PASS market',visits,'visits',JSON.stringify(sum));
    console.log('PASS shop',JSON.stringify(results),'said',JSON.stringify(shopEvents));
}
if(process.argv.includes('--shop-random')){
    // Shops of the generator with their stock, prizes, dice, shopkeeper and damsel. He starts beside one of the things.
    // A weapon in his hands is only laid down: using it is H8d2.
    const runs=Number(process.env.H8_RUNS||40),steps=Number(process.env.H8_STEPS||240);let seed=Number(process.env.H8_OFFSET||0),done=0;
    const styles={},ends={bought:0,stolen:0,thief:0,kisses:0,games:0,won:0,lost:0};
    while(done<runs){
        seed++;const level=2+seed%3,thief=seed%5?0:2,full=generate(seed,level,thief?{thiefLevel:thief}:{});if(!full.flags.shop)continue;   // a thief finds a second shopkeeper at the exit
        const data=projection(full),kept=[];
        for(let i=0;data.things[i];i+=4)kept.push(...data.things.slice(i,i+4));
        let shop=false;
        for(let i=0;full.things[i];i+=4){
            const t=things[full.things[i]].object.slice(1).replace(/^./,c=>c.toLowerCase()),e=full.things[i+3];
            if(STOCK(t)&&(e===1||e===2)||t==='dice'||t==='shopkeeper'||t==='damsel'&&e===1){kept.push(...full.things.slice(i,i+4));if(t==='shopkeeper'&&e!==8)shop=e;}
        }
        if(!shop)continue;
        data.things=Uint8Array.from([...kept,0]);let r=seed*77+5,pad=0,left=0;const roll=n=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return (r>>>16)%n;};
        const acts=[0,0,RIGHT,LEFT,RIGHT|A,LEFT|A,B,RIGHT|B,LEFT|B,UP|B,DOWN|B,DOWN|B,DOWN|B,DOWN|B,SELECT,SELECT,DOWN,...(seed%4?[]:[SELECT|B])];
        const label='shop '+seed+' '+(gen_.SHOPS[shop]||shop);
        try{
            const {w}=shopRun(label,data,seed,level,w=>{
                const near_=w.objects.filter(o=>o.cost||o.type==='dice'||o.type==='damsel'&&o.forSale),o=near_[roll(near_.length)]||w.objects.find(o=>o.type==='shopkeeper');
                if(thief){w.thiefLevel=thief;ends.guards=(ends.guards||0)+w.objects.filter(o=>o.type==='shopkeeper').length-1;}w.money=[500,3000,12000,70000][roll(4)];if(roll(4)===0)w.bet=1000+level*500;if(seed%4)w.bombs=0;
                Object.assign(w.hero,{x:o.x+roll(9)-4,y:(o.y&~15)+8,state:H.STATE.FALLING});w.camera();
            },(i,w)=>{
                if(i>=steps)return null;
                if(!left){pad=acts[roll(acts.length)];left=1+roll(pad&B?3:14);}
                left--;const weapon=w.held&&['webCannon','shotgun','pistol','machete','bow','mattock','teleporter'].includes(w.held.type);
                if(weapon&&(pad&B||pad===SELECT&&0))return w.hero.state===H.STATE.DUCKING&&(w.hero.pad&DOWN)?DOWN|B:DOWN;
                return pad;
            });
            const k=gen_.SHOPS[shop];styles[k]=(styles[k]||0)+1;ends.bought+=w.stats.itemsBought;ends.stolen+=w.stats.itemsStolen;ends.thief+=w.thiefLevel?1:0;ends.kisses+=w.stats.kissesBought;ends.games+=w.stats.diceGamesPlayed;ends.won+=w.stats.diceGamesWon;ends.lost+=w.stats.diceGamesLost;
        }catch(e){failures++;console.error('FAIL',label,e.message.slice(0,900));if(!process.argv.includes('--all-seeds'))throw e;}
        done++;
    }
    console.log('PASS generated shops',done,'last seed',seed,JSON.stringify(styles),JSON.stringify(ends),'said',JSON.stringify(shopEvents));
}
// --- weapons. Creatures stand still, but blows on them are the real ones on both sides (bank 23 of the creatures' code). Bullets and web balls
// are moved here, by the reference and without anything to hit, and put into the ROM: how they fly and what they hit is tested by player/test/mobs.js.
// --- altar, idol, boulder: rites() of the reference and bank 29 ---
const K={favor:sym.KALI_FAVOR,gift:sym.KALI_GIFT,seen:sym.KALI_SEEN,head:sym.HEAD_TIME,rolling:sym.BL_ON,boulder:sym.BL_STATE,dark:sym.KALI_DARK,col:0x7df8,row:0x7df9,fall:0x7dfa,defiled:0x7d0f,exit:0x7aac};
const word16=(n,a)=>read(n,a)|read(n,a+1)<<8;
function putAltar(n,w){
    put(n,'LOGICX',w.viewX);put(n,'LOGICY',w.viewY);
    const i=w.kind.indexOf(KIND.sacAltarLeft);
    write(n,K.col,i<0?0:i%w.cols);write(n,K.row,i<0?0:i/w.cols|0);write(n,K.fall,0);
    write(n,K.favor,w.favor*2);write(n,K.favor+1,w.favor*2>>8);write(n,K.gift,w.kaliGift);write(n,K.seen,w.kaliPunish);write(n,K.defiled,w.defiled);write(n,K.dark,w.flags.dark?1:0);
    if(w.exit){write(n,K.exit,w.exit.x>>4);write(n,K.exit+1,w.exit.y>>4);}
}
function compareAltar(n,w,where){
    const head=w.objects.find(o=>o.type==='giantTikiHead'),o=w.objects.find(o=>o.type==='boulder'),idol=w.objects.find(o=>o.type==='goldIdol'&&!o.dead);
    assert.deepEqual({favor:signed(word16(n,K.favor))/2,gift:read(n,K.gift),seen:read(n,K.seen),defiled:read(n,K.defiled),dark:!!(read(n,K.dark)&1),head:head?read(n,K.head):0,rolling:read(n,K.rolling)},
        {favor:w.favor,gift:w.kaliGift,seen:w.kaliPunish,defiled:w.defiled,dark:!!w.flags.dark,head:head?.timer||0,rolling:o?4:0},where+' altar');
    if(o)assert.deepEqual([word16(n,K.boulder),word16(n,K.boulder+2),signed(word16(n,K.boulder+4)),signed(word16(n,K.boulder+6)),!!read(n,K.boulder+8)],[o.x,o.y,o.vx+0,o.vy+0,!!o.bounced],where+' boulder');
    if(idol&&idol.now!==undefined)assert.equal(!getField(n,'OFRAME',idol.now),idol.trigger,where+' trigger of the idol');
}
const armsSeen={};const saw=k=>{armsSeen[k]=(armsSeen[k]||0)+1;};
function armsRun(label,data,seed,setup,pads,options={}){
    armed=true;try{
    const w=W.createWorld(options.level||1,seed,{map:data});setup(w);
    const n=fresh();for(const o of w.objects)if(C.has(o.type))o.mock=true;
    for(const o of w.objects)if(o.mock&&o.status===99)o.deadBody=true;
    if(!options.altar)for(const o of w.objects)if(o.mock&&!o.held)o.vx=o.vy=0;   // a body in flight that hits another creature is the creatures' own business
    { // new creatures have drawn numbers: find out how many
        const next=[1,2,3].map(()=>w.roll(65536));let k=data.rolls||0;const top=k+2000;
        for(;;k++){assert.ok(k<top);if(next.every((v,j)=>{const [x,r]=rngState(w.seed,w.level,k+j+1);return ((x+r)&65535)===v;}))break;}
        data={...data,rolls:k+3};
    }
    init(n,w,data);write(n,sym.HHERO,w.state?.isTunnelMan?2:0);if(options.shop){w.shopTest=true;putShop(n,w);w.shopTest=false;}
    write(n,sym.IG_TEST_ARMS,1);if(options.altar)putAltar(n,w);if(options.shop&&options.altar)write(n,M.shop,0);
    const all=itemObjects(w);all.forEach((o,s)=>{if(o.mock)o.slot=s;});
    if(w.held){const s=all.indexOf(w.held);put(n,'IG_HELD',s);putField(n,'OHOLDER',s,1);if(w.held.type==='bow')putField(n,'OFRAME',s,w.held.new?0:1);}
    all.forEach((o,s)=>{if(o.stuck)putField(n,'OFRAME',s,1);});
    put(n,'IG_ARROWS',w.arrows);put(n,'IG_BOMBS',w.bombs);
    for(const o of w.objects)if(['giantSpider','damsel','shopkeeper'].includes(o.type))write(n,pauseOf(o),o.hit||0);
    const order=()=>Array.from({length:read(n,M.count)},(_,i)=>read(n,M.order+i));
    const from=itemCycles.length;
    for(let i=0;typeof pads==='function'||i<pads.length;i++){
        const p=typeof pads==='function'?pads(i,w,n):pads[i];if(p===null)break;
        const before={kind:w.held?.type,mode:w.mode,arrows:w.arrows,cool:w.weaponCooldown,swing:w.hero.whipping&&w.attackType!=='whip',jars:w.objects.filter(o=>o.type==='jar').length,webs:w.kind.filter(k=>k===KIND.web).length,
            solid:w.kind.filter(k=>kindFlags[k]&1).length,blocks:w.map.blocks.length,skulls:w.objects.filter(o=>o.type==='skull').length,hp:new Map(w.objects.filter(o=>o.mock).map(o=>[o,o.hp])),gun:w.objects.filter(o=>o.type==='bullet').length};
        w.say=0;write(n,M.say,0);w.step(p);if(w.exited)break;
        w.objects.filter(o=>o.type==='ball').forEach(o=>w.objects.splice(w.objects.indexOf(o),1));   // ball and chain: not in the ROM yet
        const c=command(n,2,p);cycles.push(c);itemCycles.push(c-trapCycles);
        const where=label+':'+i+' pad '+p;
        if(process.env.TRACE)console.log(i,p,c,w.hero.x,w.hero.y,w.hero.state,w.held?.type,'swing',w.attackType,w.hero.whipTimer,w.objects.map(o=>[o.type,o.x,o.y,o.vx,o.vy,o.hp].join()).join(' '));
        if(w.hero.dead&&w.map.point(w.hero.x,w.hero.y)&&!w.objects.some(o=>o.type==='boulder')){saw('came out in a wall');assert.deepEqual([word(n,'H_X'),word(n,'H_Y')],[w.hero.x,w.hero.y],where+' place');break;}   // CRUSHED? of the game
        if(options.altar&&before.kind==='teleporter'&&[...before.hp.keys()].some(o=>o.type==='shopkeeper'&&!w.objects.includes(o))){   // what a creature drops is entered from the lowest slot up: the last one first
            const at=w.objects.map((o,i)=>['shotgun','goldNugget'].includes(o.type)&&o.age===1?i:-1).filter(i=>i>=0),turned=at.map(i=>w.objects[i]).reverse();at.forEach((i,k)=>{w.objects[i]=turned[k];});if(at.length)saw('shopkeeper dead');
        }
        if(options.altar&&w.map.blocks.some(b=>b.w===16&&b.y&15)){saw('a push block falls: end');break;}   // MOVE-BLOCKS of the game
        blownAway(n,w);
        // who is new, who is gone
        for(const o of w.objects)if(C.has(o.type)&&!o.mock){o.mock=true;}
        for(const s of order())if(getField(n,'OTYPE',s)===255){putField(n,'OTYPE',s,0);const l=order().filter(q=>q!==s);l.forEach((q,k)=>write(n,M.order+k,q));write(n,M.count,l.length);}
        const mocks=w.objects.filter(o=>o.mock),slots=order();
        assert.deepEqual(slots.map(s=>typeName(getField(n,'OTYPE',s))??getField(n,'OTYPE',s)).map(t=>({224:'spider',225:'giantSpider',226:'skeleton',227:'ghost',229:'webBall',230:'bullet'}[t]??t)),mocks.map(o=>o.type),where+' creatures in order');
        mocks.forEach((o,k)=>{
            assert.ok(o.slot===undefined||o.slot===slots[k],where+' slot of a creature');o.slot=slots[k];const s=o.slot,held=o.held,v=held?[0,0]:[o.vx,o.vy];
            const got={type:o.type,x:held?o.x:fieldWord(n,'OXL',s),y:held?o.y:fieldWord(n,'OYL',s),vx:fieldWord(n,'OVXL',s),vy:fieldWord(n,'OVYL',s),status:getField(n,'OXF',s),counter:getField(n,'OTIMERL',s),hp:getField(n,'OHP',s)<<24>>24};
            assert.deepEqual(got,{type:o.type,x:o.x,y:o.y,vx:v[0],vy:v[1],status:o.status||0,counter:o.counter||0,hp:Math.max(-128,o.hp)},where+' creature '+k+' '+o.type);
        });
        const bow=w.held?.type==='bow';   // blown out of his hands: the ROM finds out in the next step
        assert.deepEqual({arrows:word(n,'IG_ARROWS'),cool:read(n,sym.IG_COOL),armed:bow&&!!read(n,sym.IG_BOW),fuse:bow?read(n,sym.IG_BOW+1):0,strength:bow?word(n,'IG_STRENGTH'):0,attack:w.hero.whipping?read(n,sym.IG_ATTACK):0,say:read(n,M.say)},
            {arrows:w.arrows,cool:w.weaponCooldown,armed:w.bowArmed,fuse:w.bombArrowFuse,strength:w.bowStrength,attack:w.hero.whipping?['whip','machete','mattock'].indexOf(w.attackType):0,say:w.say||0},where+' weapon');
        compare(n,w,where);if(options.altar)compareAltar(n,w,where);options.see?.(w,n);
        // what happened, so that the test can say what it has seen
        if(w.hero.whipping&&!before.swing&&w.attackType!=='whip')saw('swing '+w.attackType);
        if(w.objects.filter(o=>o.type==='bullet').length>before.gun)saw('shot '+before.kind);if(w.objects.some(o=>o.type==='webBall'&&!o.mock))saw('shot webCannon');
        if(w.arrows<before.arrows)saw('arrow shot');if(w.arrows>before.arrows)saw('arrow back');if(w.bombArrowFuse===80)saw('bomb arrow');
        if(w.objects.filter(o=>o.type==='jar').length<before.jars)saw('jar');if(w.objects.filter(o=>o.type==='skull').length<before.skulls)saw('skull');
        if(before.swing&&w.kind.filter(k=>k===KIND.web).length<before.webs)saw('web cut');
        if(before.swing&&w.attackType==='mattock'&&(w.kind.filter(k=>kindFlags[k]&1).length<before.solid))saw('cell dug');if(before.swing&&w.map.blocks.length<before.blocks)saw('block dug');
        if(before.kind==='mattock'&&w.objects.some(o=>o.type==='mattockHead'&&o.age<1))saw('mattock broken');
        for(const [o,hp] of before.hp)if(o.hp<hp)saw('blow on '+o.type+(before.kind==='machete'?', machete':''));
        for(const o of mocks)if(o.type==='webBall'&&o.vx===0&&o.counter<=5)saw('web ball stopped');
        // the rest of the step of the creatures
        const away=(o)=>{putField(n,'OTYPE',o.slot,0);const l=order().filter(q=>q!==o.slot);l.forEach((q,k)=>write(n,M.order+k,q));write(n,M.count,l.length);o.dead=true;w.objects.splice(w.objects.indexOf(o),1);};
        for(const o of mocks)if(['giantSpider','damsel','shopkeeper'].includes(o.type)){const a=pauseOf(o);if(read(n,a))write(n,a,read(n,a)-1);if(o.hit)o.hit--;assert.equal(read(n,a),o.hit,where+' pause '+o.type);}
        for(const o of mocks){
            if(o.held){setFieldWord(n,'OXL',o.slot,o.x);setFieldWord(n,'OYL',o.slot,o.y);continue;}   // bank 23 puts him there
            if(o.type==='bullet'||o.type==='webBall'){
                const nobody={x:-900,y:-900,half:5,top:8,vx:0,vy:0,state:0},sky={map:w.map,time:w.time,hero:nobody,objects:[],KIND,remove:q=>{q.dead=true;},setKind:(c,r,k)=>{cell(n,w,c,r,k,true);saw('web made');}};
                realStep(o,sky);o.age++;
                if(o.dead){o.dead=false;away(o);continue;}
                putField(n,'OTIMERL',o.slot,o.counter);
            }else{o.vx=o.vy=0;}
            setFieldWord(n,'OXL',o.slot,o.x);setFieldWord(n,'OYL',o.slot,o.y);setFieldWord(n,'OVXL',o.slot,o.vx);setFieldWord(n,'OVYL',o.slot,o.vy);
        }
    }
    const c=itemCycles.slice(from);if(!options.quiet)console.log('PASS',label,c.length,'item-only worst',Math.max(...c),'mean',Math.round(c.reduce((a,b)=>a+b,0)/c.length));
    return {w,n,worst:Math.max(...c)};
    }finally{armed=false;}
}
const WEAPONS=['machete','mattock','pistol','shotgun','webCannon','bow'];
function give(w,type,props={}){const o=w.spawn(type,w.hero.x,w.hero.y,props);w.held=o;o.held=true;return o;}
if(process.argv.includes('--tunnel-mattock')){
    const tunnel=()=>({...fixture(),state:{isTunnelMan:true}});
    for(const facing of [-1,1]){
        const place=(w,y=152)=>{w.hero.x=200;w.hero.y=y;w.hero.facing=facing;w.hero.state=y===152?H.STATE.STANDING:H.STATE.FALLING;};
        const x=200+16*facing,cell=9*42+(x>>4),data=tunnel();
        data.kind[cell]=KIND.brick;
        const mining=armsRun('built-in mattock digs '+facing,data,4,w=>place(w),[B,0,A,...hold(14)]).w;
        assert.equal(mining.kind[cell],KIND.empty);
        assert.equal(mining.hero.y,152,'jump is blocked during the swing');
        assert.equal(mining.held,null);
        assert(!mining.objects.some(o=>o.type==='mattockHead'));
        let hp=30, firstHit;
        armsRun('built-in mattock hits '+facing,tunnel(),4,w=>{
            place(w);
            const snake=w.spawn('snake',x-8,144,{hp});
            snake.mock=true;
        },[B,...hold(15)],{see:w=>{
            const snake=w.objects.find(o=>o.type==='snake');
            if(snake&&snake.hp<hp&&firstHit===undefined)firstHit=hp-snake.hp;
        }});
        assert.equal(firstHit,2,'the first hit does two damage');
        const air=tunnel();
        air.kind[6*42+(x>>4)]=KIND.brick;
        const falling=armsRun('no swing in air '+facing,air,4,w=>place(w,104),[B,...hold(10)]).w;
        assert.equal(falling.kind[6*42+(x>>4)],KIND.brick);
        assert.equal(falling.attackType,undefined);
        const carried=armsRun('carried rock takes priority '+facing,tunnel(),4,w=>{place(w);give(w,'rock');},[B,...hold(15)]).w;
        assert.equal(carried.attackType,undefined);
        assert(carried.objects.some(o=>o.type==='rock'&&!o.held&&Math.abs(o.x-200)>32));
    }
}
if(process.argv.includes('--arms')){
    const on=(w,x,y=152,facing=1)=>Object.assign(w.hero,{x,y,vx:0,vy:0,state:H.STATE.STANDING,fallTimer:0,facing});
    const test=(label,data,setup,pads,seed=31)=>{const r=armsRun(label,data,seed,setup,pads);return r.w;};
    const wall=(cells,kind=KIND.brick)=>{const d=fixture();for(const [c,r,k] of cells)d.kind[r*d.cols+c]=k??kind;return d;};
    for(const facing of [1,-1]){
        const t=facing>0?'right ':'left ';
        for(const type of ['machete','mattock']){
            for(const dx of [-30,-24,-18,-12,0,12,18,22,28])test(t+type+' snake '+dx,fixture(),w=>{on(w,200,152,facing);give(w,type);w.spawn('snake',192+dx*facing,144,{hp:40});},[B,...hold(14)]);
            for(const [name,props] of [['caveman',{hp:3}],['caveman',{hp:3,status:98,counter:90}],['caveman',{hp:0,status:99}],['damsel',{hp:4,status:0}],['giantSpider',{hp:90}],['giantSpiderHang',{hp:90}],['bat',{hp:1}],['spider',{hp:1}]])
                for(const dx of [-18,16])test(t+type+' '+name+' '+(props.status||0)+' '+dx,fixture(),w=>{on(w,200,152,facing);give(w,type);w.spawn(name,name==='damsel'?200+dx*facing:name.startsWith('giant')?184+dx*facing:192+dx*facing,name==='damsel'?152:name.startsWith('giant')?140:144,{...props,facing:1});},[B,...hold(14),B,...hold(14)]);
            test(t+type+' jars, web',wall([[12+facing,8],[12+facing*2,8]],KIND.web),w=>{on(w,200,152,facing);give(w,type);for(const d of [-20,-12,10,16,22])w.spawn('jar',200+d*facing,154);},[B,...hold(14),B,...hold(14)]);
            test(t+type+' laid down in a swing, whip, picked up',fixture(),w=>{on(w,200,152,facing);give(w,type);w.spawn('snake',192+18*facing,144,{hp:60});},[B,0,DOWN,DOWN,DOWN|B,DOWN,0,0,0,0,0,0,0,0,0,B,...hold(12),facing>0?RIGHT:LEFT,DOWN|B,0,B,...hold(12)]);
        }
        const at_=facing>0?13:11;
        for(const [name,cells,x] of [['wall',[[at_,9]],200],['cell below',[[at_,10]],200],['border',[[at_,9,KIND.border],[at_,10,KIND.brick]],200],['spikes on it',[[at_,9],[at_,8,KIND.spikes]],200],['far',[[at_+facing,9]],200],['nothing',[],200],['two',[[at_,9],[at_,10]],200]])
            for(let seed=1;seed<=3;seed++)test(t+'mattock digs '+name+' '+seed,wall(cells),w=>{on(w,x,152,facing);give(w,'mattock');},[B,...hold(14),B,...hold(14)],seed*7);
        {const gold=wall([[at_,9]]),looks=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../../build/art/mines/looks.json'),'utf8'));gold.look[9*gold.cols+at_]=looks.sBrickGoldBig;gold.objects=[{o:'oBrick',sprite:'sBrickGoldBig',x:at_*16,y:144}];test(t+'mattock digs gold',gold,w=>{on(w,200,152,facing);give(w,'mattock');},[B,...hold(40)]);}
        test(t+'mattock digs an arrow trap',wall([[at_,9,facing>0?KIND.arrowLeft:KIND.arrowRight]]),w=>{on(w,200,152,facing);give(w,'mattock');},[B,...hold(40)]);
        test(t+'mattock digs a push block',fixture(),w=>{on(w,200,152,facing);const x=200+facing*16-8,b=w.spawn('pushBlock',x,144,{ox:0,oy:0,w:16,h:16,movable:true});w.map.blocks.push(b);w.spawn('rock',x+8,140);give(w,'mattock');},[...hold(20),B,...hold(30)]);
        for(const type of ['pistol','shotgun','webCannon']){
            for(const vx of [0,F(3),F(-3)])test(t+type+' '+vx,fixture(),w=>{on(w,300,152,facing);w.hero.vx=vx;give(w,type);},[B,0,B,...hold(45),B,...hold(30)]);
            test(t+type+' in the air',fixture(),w=>{on(w,300,60,facing);w.hero.state=H.STATE.FALLING;give(w,type);},[B,...hold(20),DOWN|B,...hold(20)]);
            test(t+type+' things in the way',fixture(),w=>{on(w,300,152,facing);give(w,type);for(const [d,q,y] of [[30,'jar',150],[36,'jar',152],[60,'skull',151],[50,'skull',110],[70,'skull',60],[56,'skull',85],[90,'skull',130],[80,'rock',150],[100,'jar',148],[110,'goldBar',150]])w.spawn(q,300+d*facing,y);},[B,...hold(44),B,...hold(40)]);
            for(const [q,hp] of [['snake',9],['giantSpider',20],['damsel',4]])test(t+type+' '+q+' in the way',fixture(),w=>{on(w,300,152,facing);give(w,type);w.spawn(q,300+50*facing-(q==='damsel'?0:q==='snake'?8:16),q==='damsel'?152:q==='snake'?144:132,{hp});},[B,...hold(40)]);
        }
        for(const y of [147,149,151,153])for(const d of [16,22,30])test(t+'pistol, a skull '+d+','+y,fixture(),w=>{on(w,300,152,facing);give(w,'pistol');w.spawn('skull',300+d*facing,y,{vy:-256});},[B,...hold(12)]);
        if(facing<0)for(const x of [34,38,42,44,46,48])for(const vx of [6,10,14,16])for(const type of ['pistol','shotgun'])test(t+type+' to the border '+x+' '+vx,fixture(),w=>{on(w,x,152,facing);w.hero.vx=F(-vx);give(w,type);for(const y of [138,146,152])w.spawn('jar',18,y);},[B,...hold(8)]);
        if(facing<0)for(const x of [33,34,35,36])for(let seed=1;seed<=6;seed++)test('left pistol, a path that begins outside '+x+' '+seed,fixture(),w=>{on(w,x,152,facing);w.hero.vx=F(-16);give(w,'pistol');w.spawn('jar',18,150);},[B,...hold(3)],seed);
        for(const x of [21,24,30])for(const y of [24,152])for(const type of ['machete','mattock'])test(t+type+' at the border '+x+','+y,fixture(),w=>{on(w,x,y,facing);give(w,type);if(y<99)w.hero.state=H.STATE.FALLING;w.spawn('jar',20,y);w.spawn('jar',36,y);w.spawn('snake',16,y-8,{hp:40});},[B,...hold(14)]);
        for(const q of ['snake','caveman','spider','bat'])for(const d of [16,22,30,40])test(t+'web cannon, '+q+' '+d,fixture(),w=>{on(w,300,152,facing);give(w,'webCannon');w.spawn(q,292+d*facing,144,{hp:3});},[B,...hold(20)]);
        for(const d of [4,9])test(t+'an arrow that sticks is not taken '+d,wall([[13,9],[11,9]]),w=>{on(w,200,152,facing);w.arrows=0;give(w,'bow',{new:false});w.spawn('arrow',200+d*facing,150,{stuck:true,static:true});},hold(8));
        for(const type of [...WEAPONS,'rock'])for(const vx of [0,1,2,2.99,3,3.01,5,8])for(const mitt of type==='rock'?[0,1]:[0])
            test(t+type+' ducking at '+vx+(mitt?' with the mitt':''),fixture(),w=>{on(w,200,152,facing);Object.assign(w.hero,{state:H.STATE.DUCKING,vx:Math.round(vx*256)*facing,pad:DOWN|(facing>0?RIGHT:LEFT)});w.equipment.mitt=!!mitt;w.arrows=2;give(w,type,type==='bow'?{new:false}:{});},
                [DOWN|B|(facing>0?RIGHT:LEFT),...hold(6,DOWN|(facing>0?RIGHT:LEFT)),B|DOWN,B|DOWN,DOWN,...hold(15)]);
        for(const vx of [0,2,5])test(t+'drawn bow, let go ducking at '+vx,fixture(),w=>{on(w,200,152,facing);w.arrows=2;w.hero.vx=F(vx*facing);give(w,'bow',{new:false});},[B,B,B,B|DOWN,DOWN|(vx?facing>0?RIGHT:LEFT:0),...hold(10,DOWN)]);
        const target=(w,d)=>w.spawn('rock',200+d*facing,150);
        for(const n of [1,2,5,20,60,61,62,63,80])test(t+'bow '+n,fixture(),w=>{on(w,200,152,facing);w.arrows=2;give(w,'bow',{new:false});target(w,60);},[...hold(n,B),...hold(50),B,0,B,...hold(40),0,B,0,0]);
        test(t+'bow at the wall, ducking',wall([[at_,9]]),w=>{on(w,196,152,facing);w.arrows=3;give(w,'bow',{new:false});},[...hold(9,B),...hold(12),B,B,B|DOWN,B|DOWN,0,...hold(20)]);
        test(t+'bow, bomb arrow',fixture(),w=>{on(w,200,152,facing);w.arrows=3;give(w,'bow',{new:false});},[...hold(20,B),B|SELECT,...hold(60,B),B|SELECT,...hold(30,B),...hold(80)]);
        test(t+'bow, bomb arrow goes off',fixture(),w=>{on(w,200,152,facing);w.arrows=3;give(w,'bow',{new:false});},[...hold(64,B),B|SELECT,...hold(100,B),0]);
        test(t+'bow, stunned',fixture(),w=>{on(w,200,152,facing);w.arrows=3;w.hero.hp=9;give(w,'bow',{new:false});w.spawn('rock',200+70*facing,150,{vx:F(-7*facing)});},[...hold(30,B),...hold(30)]);
        test(t+'arrows come back',fixture(),w=>{on(w,200,152,facing);w.arrows=0;give(w,'bow',{new:false});for(const d of [9,6,14,-9,30,48])w.spawn('arrow',200+d*facing,155);},[...hold(5),...hold(30,facing>0?RIGHT:LEFT),B,B,B,0,...hold(20)]);
        test(t+'new bow picked up twice',fixture(),w=>{on(w,200,152,facing);w.spawn('bow',204,152);w.spawn('rock',230,152);},[DOWN|B,0,DOWN,DOWN|B,...hold(12),DOWN,DOWN|B,0,B,B,B,0,0]);
        test(t+'bow blown out of his hands',fixture(),w=>{on(w,200,152,facing);w.arrows=3;w.hero.hp=30;give(w,'bow',{new:false});w.spawn('bomb',200+26*facing,150,{fuse:20});},[...hold(40,B),...hold(100)]);
    }
    { // in a shop: the wall and the bomb arrow
        const store=()=>{const d=fixture();d.path=Array.from({length:4},()=>Array(4).fill(0));d.path[2][0]=4;for(let r=17;r<=24;r++)for(const c of [1,10])d.kind[r*d.cols+c]=KIND.shopBrick;for(let c=1;c<=10;c++)d.kind[24*d.cols+c]=KIND.shopBrick;d.things=Uint8Array.of(THING.shopkeeper,3,23,1,0);return d;};
        for(const [name,type,x,pads] of [['shop wall','mattock',150,[B,...hold(20)]],['bomb arrow in the shop','bow',90,[...hold(63,B),B|SELECT,...hold(6,B),0,...hold(20)]],['bomb arrow, two shopkeepers','bow',90,[...hold(63,B),B|SELECT,...hold(6,B)]],['no arrows','bow',90,[B,0,0]]])
            armsRun(name,store(),5,w=>{on(w,x,376,1);w.arrows=name==='no arrows'?0:4;give(w,type,{new:false});const k=w.objects.find(o=>o.type==='shopkeeper');k.style=1;if(name.includes('two'))w.spawn('shopkeeper',k.x+240,k.y);},pads,
                {shop:true,see:w=>{const n=w.objects.filter(o=>o.angered).length;if(name.includes('two')&&n)saw('two shopkeepers, bomb arrow: angry '+n);}});
    }
    const top=Math.max(0,...itemCycles);underLimit('arms',top,'the step printed above');
    console.log('PASS arms',top,JSON.stringify(armsSeen));
}
if(process.argv.includes('--altar')){
    const only=process.argv.find(s=>s.startsWith('--case='))?.slice(7);let cases=0,faults=0,worst=0,where='';
    const seen={},note=k=>{seen[k]=(seen[k]||0)+1;};
    const test=(label,data,setup,pads,seed=31,options={})=>{if(only&&!label.includes(only))return;let r;try{r=armsRun(label,data,seed,setup,pads,{altar:true,quiet:!only,...options,see:(w,n)=>{if(w.say)note('says '+w.say);if(w.stats.sacrifices>(w.given||0)){w.given=w.stats.sacrifices;note('accepted '+w.last);}w.last=w.objects.filter(o=>o.mock&&o.sacCount===0).map(o=>o.type+' '+o.status).join('+');options.see?.(w,n);}});}catch(e){faults++;if(only)throw e;console.log('FAIL',e.message.split('\n').slice(0,14).join(' ').slice(0,300));return;}cases++;if(r.worst>worst){worst=r.worst;where=label;}return r.w;};
    const at=(w,x,y=152,facing=1)=>Object.assign(w.hero,{x,y,vx:0,vy:0,state:H.STATE.STANDING,fallTimer:0,facing});
    const room=(cells=[],list=[])=>{const d=fixture();for(const [c,r,k=KIND.brick] of cells)d.kind[r*d.cols+c]=k;d.things=Uint8Array.from([...list.flat(),0]);return d;};
    const ALTAR=(c,r)=>[[c,r,KIND.sacAltarLeft],[c+1,r,KIND.sacAltarRight]],altar=(c=10,r=9,more=[],list=[])=>room([...ALTAR(c,r),...more],list);
    const lies=(w,type,status,x=160+4,y=128)=>w.spawn(type,x,type==='damsel'?y+8:y,{status,counter:0,vx:0,vy:0,...(status===99?{hp:0}:{})});
    // sacrifices: who, how he lies, her favour, what she has given
    for(const type of ['caveman','damsel','shopkeeper'])for(const status of type==='damsel'?[2,99,0]:[98,99,0])for(const favor of [-9,-8,-7.5,-2,-1,0,6])
        test(`sacrifice ${type} ${status} favour ${favor}`,altar(),w=>{at(w,60);w.favor=favor;lies(w,type,status);},hold(24));
    for(const favor of [6,7.5,8,14,15.5,16,30,31.5,32,46,47.5,48,63,64,65,100])for(const gift of [0,1,2,3,4,5])
        test(`favour ${favor} gift ${gift}`,altar(),w=>{at(w,60);w.favor=favor;w.kaliGift=gift;w.hero.hp=97-gift*20;lies(w,'caveman',98);},hold(24),40+gift);
    for(const bombs of [79,80,99])test('bombs '+bombs,altar(),w=>{at(w,60);w.favor=40;w.bombs=bombs;lies(w,'caveman',98);},hold(24));
    const owned=['capePickup','gloves','spectacles','mitt','springShoes','spikeShoes','paste','compass'];
    for(let k=0;k<40;k++)test('gift for what he has '+k,altar(),w=>{at(w,60);w.favor=8;owned.forEach((t,i)=>{w.equipment[t]=k<8?false:k<16?i!==k-8:k<20||(k*37>>i&1)===1;});if(k&1)w.equipment.jetpack=true;if(w.equipment.jetpack)w.equipment.capePickup=k===17;lies(w,'caveman',98);},hold(24),300+k);
    // where he lies: cells, edges
    for(const x of [143,144,151,152,167,168,183,184,191])for(const type of ['caveman','damsel'])test(`place ${type} ${x}`,altar(),w=>{at(w,60);lies(w,type,type==='damsel'?2:98,x);},hold(24));
    for(const y of [111,112,127,128,129])test('height '+y,altar(),w=>{at(w,60);lies(w,'caveman',98,164,y);},hold(24));
    for(const [c,r] of [[1,1],[1,9],[39,9],[1,32],[39,32]])test(`altar in the corner ${c},${r}`,altar(c,r,[[c,r+1],[c+1,r+1]]),w=>{at(w,200);lies(w,'caveman',98,c*16+2,r*16-16);lies(w,'damsel',2,c*16+18,r*16-16);},hold(26));
    test('several at once',altar(),w=>{at(w,60);w.favor=7;lies(w,'caveman',98,154);lies(w,'caveman',99,160);lies(w,'damsel',2,170);lies(w,'shopkeeper',98,166);},hold(50));
    test('one after the other',altar(),w=>{at(w,60);w.later=0;lies(w,'caveman',98,154);},(i,w,n)=>i<60?0:null,31);
    test('a bomb sticks to him',altar(),w=>{at(w,60);const o=lies(w,'caveman',98);w.spawn('bomb',o.x+8,o.y+8,{sticky:true,fuse:60});},hold(70));
    for(const [type,status] of [['caveman',98],['caveman',99],['damsel',2],['shopkeeper',98]])for(const side of [1,-1])for(const favor of [0,7])test(`a bomb flies onto him and stays on him ${type} ${status} ${side} ${favor}`,altar(),w=>{at(w,60);w.favor=favor;const o=lies(w,type,status),x=type==='damsel'?o.x:o.x+8;w.spawn('bomb',x-side*12,136,{sticky:true,fuse:70,safe:10,vx:side*F(5)});},hold(66),31,{see:w=>{const b=w.objects.find(o=>o.type==='bomb');if(b?.attachedId)w.hung=true;else if(w.hung){w.hung=false;note('bomb falls off the body');}}});
    for(const [gift,favor] of [[0,8],[1,16],[1,32],[2,32],[3,48]])for(const seed of [31,32,33,34,35,36])test(`he takes her gift ${gift} ${favor} ${seed}`,altar(),w=>{at(w,176,136);w.favor=favor;w.kaliGift=gift;lies(w,'caveman',98);},[...hold(36,DOWN),DOWN|B,...hold(6),DOWN,DOWN|B,...hold(20)],seed,{see:w=>{for(const t of gearKeys)if(w.equipment[t]&&!w.took){w.took=true;note('took '+t);}}});
    test('full pool, no gift',altar(),w=>{at(w,60);w.favor=8;for(let i=0;i<62;i++)w.spawn('rock',300,400);lies(w,'caveman',98);lies(w,'caveman',98,168);},hold(30));
    test('damsel put on the altar',altar(),w=>{at(w,140,152);w.hero.facing=1;const o=w.spawn('damsel',140,152,{status:2,counter:0});w.held=o;o.held=true;},[...hold(8,A|RIGHT),...hold(14,RIGHT),0,0,DOWN,DOWN|B,...hold(40)]);
    // who moves does not count, and his time begins again
    for(const type of ['caveman','damsel'])for(const [vx,vy] of [[1,0],[-1,0],[256,0],[-256,0],[0,1],[0,-1],[0,256],[0,-256]])for(const when of [0,7,20,21])
        test(`moves ${type} ${vx} ${vy} ${when}`,altar(),w=>{at(w,60);const o=lies(w,type,type==='damsel'?2:98);if(!when){o.vx=vx;o.vy=vy;}},
            (i,w,n)=>{const o=w.objects.find(o=>o.type===type);if(i&&i===when&&o){o.vx=vx;o.vy=vy;setFieldWord(n,'OVXL',o.slot,vx);setFieldWord(n,'OVYL',o.slot,vy);}return i<48?0:null;});
    // in his hands she does not count, however still he stands on the altar; picked up, her time begins again
    for(const [type,status] of [['damsel',2],['damsel',99],['caveman',98],['caveman',99]])for(const x of [164,176,188])for(const pad of [0,DOWN]){
        test(`held over the altar ${type} ${status} ${x} ${pad}`,altar(),w=>{at(w,x,136);const o=lies(w,type,status,x-(type==='damsel'?0:8),type==='damsel'?128:128);w.held=o;o.held=true;},hold(60,pad));
        test(`picked up from the altar ${type} ${status} ${x} ${pad}`,altar(),w=>{at(w,x,136);lies(w,type,status,x-(type==='damsel'?0:8));},[...hold(6,DOWN),DOWN|B,...hold(9,pad),DOWN,DOWN|B,...hold(60)]);
    }
    // the altar is destroyed: a blast, a mattock, its ground is taken away
    const HEAD=[THING.kaliHead,12,5,0];
    for(const punished of [0,1,2,3,4])for(const dark of [false,true]){
        const kali=w=>{w.kaliPunish=w.defiled=punished;w.flags.dark=dark;w.favor=3;};
        test(`blast on an altar ${punished} ${dark}`,altar(10,9,[],[HEAD]),w=>{at(w,60);kali(w);w.spawn('bomb',176,140,{fuse:3});},hold(40),50+punished);
        test(`mattock on an altar ${punished} ${dark}`,altar(6,9,[],[HEAD]),w=>{at(w,84);kali(w);give(w,'mattock');},[B,...hold(30),B,...hold(30)],60+punished);
        test(`its ground goes ${punished} ${dark}`,altar(10,7,[[10,8],[11,8]],[HEAD]),w=>{at(w,60);kali(w);w.spawn('bomb',184,152,{fuse:3});},hold(40),70+punished);
    }
    for(const x of [330,336,337,560])test('ghost, he is at '+x,altar(x>400?30:14,9),w=>{at(w,x);w.kaliPunish=w.defiled=2;w.spawn('bomb',x>400?496:240,140,{fuse:3});},hold(40),31,{see:w=>{if(w.objects.some(o=>o.type==='ghost'))note('ghost '+(x>336?'right':'left'));}});
    // the idol
    const IDOL=[THING.giantTikiHead,6,3,0],idol=(w,x,y=156)=>w.spawn('goldIdol',x,y);
    test('idol picked up, boulder',room([],[IDOL]),w=>{at(w,140);idol(w,140);},[DOWN|B,...hold(260)]);
    test('idol picked up, he runs',room([],[IDOL]),w=>{at(w,140);idol(w,140);},[DOWN|B,...hold(20),...hold(280,RIGHT|DOWN)]);
    test('idol without a head',room(),w=>{at(w,140);idol(w,140);},[DOWN|B,...hold(130)]);
    for(const pads of [[B],[UP|B],[DOWN|B]])test('idol thrown '+pads,room([],[IDOL]),w=>{at(w,140);idol(w,140);},[DOWN|B,0,0,...pads,...hold(140)]);
    test('idol again',room([],[IDOL]),w=>{at(w,140);idol(w,140);},[DOWN|B,0,0,DOWN|B,...hold(30),DOWN|B,...hold(120)]);
    test('idol thrown by a blast',room([],[IDOL]),w=>{at(w,60);idol(w,140);w.spawn('bomb',150,150,{fuse:3});},hold(160));
    test('idol loses its ground',room([[8,8]],[IDOL]),w=>{at(w,60);idol(w,136,124);w.spawn('bomb',150,140,{fuse:3});},hold(160));
    test('idol in the wall',room([[8,8]],[IDOL]),w=>{at(w,60);Object.assign(idol(w,136,136),{buried:true});},hold(20));
    for(const level of [1,5])for(const x of [555,559,560,568,575,576])test(`idol to the exit ${level} ${x}`,room(),w=>{at(w,x);idol(w,x);},[DOWN|B,...hold(25)],31,{level});
    test('idol to the exit, on foot',room(),w=>{at(w,500);idol(w,500);},[DOWN|B,...hold(90,RIGHT)]);
    // the boulder: walls, push blocks, edges
    const rolls=(name,cells,list,setup,steps=330,seed=31)=>test('boulder '+name,room(cells,[list||IDOL]),w=>{at(w,140);idol(w,140);setup?.(w);},[DOWN|B,...(Array.isArray(steps)?steps:hold(steps))],seed);
    for(const side of [1,-1])for(const c of [10,12,14])rolls(`through a wall ${side} ${c}`,[[c,9],[c,8],[c,7]],null,w=>{if(side<0)at(w,60),w.objects.find(o=>o.type==='goldIdol').x=60;});
    rolls('from a ledge',[[5,6],[6,6],[7,6],[8,6]],null,null,360);rolls('near the left edge',[],[THING.giantTikiHead,2,2,0],w=>{at(w,30);w.objects.find(o=>o.type==='goldIdol').x=30;});
    rolls('near the right edge',[],[THING.giantTikiHead,38,3,0],w=>{at(w,630);w.objects.find(o=>o.type==='goldIdol').x=630;});
    rolls('through an altar',[...ALTAR(12,9)],null);rolls('over an altar that loses its ground',[...ALTAR(12,8),[12,9],[13,9]],null);
    const shoved=room([[10,9,KIND.pushBlock],[13,9,KIND.pushBlock],[13,8,KIND.pushBlock]],[IDOL]);
    test('boulder and push blocks',shoved,w=>{at(w,140);idol(w,140);},[DOWN|B,...hold(330)]);
    for(const [t,x] of [[103,96],[110,96],[130,108],[150,130]])for(const seed of [31,32,33,34])test(`boulder blown up ${t} ${x} ${seed}`,room([],[IDOL]),w=>{at(w,240);idol(w,240);w.spawn('bomb',x,150,{fuse:t});},[DOWN|B,...hold(200)],seed);
    for(const seed of [41,42,43])test('boulder at the edge blown up '+seed,room([],[[THING.giantTikiHead,1,2,0]]),w=>{at(w,240);idol(w,240);w.spawn('bomb',24,60,{fuse:103,static:true});},[DOWN|B,...hold(140)],seed);
    test('boulder and items',room([],[IDOL]),w=>{at(w,240);idol(w,240);for(let i=0;i<6;i++)w.spawn(['rock','jar','skull'][i%3],100+i*20,150);},[DOWN|B,...hold(240)]);
    // he leans on the boulder: it is no push block
    for(const pad of [RIGHT,LEFT])for(const x of [60,100,124,150,190])for(const cells of [[],[[6,9],[6,8],[13,9],[13,8]]])rolls(`and he leans on it ${pad} ${x} ${cells.length}`,cells,null,(w)=>{w.hero.hp=90;at(w,x);w.objects.find(o=>o.type==='goldIdol').x=x;},[...hold(60),...hold(260,pad)]);
    // sold in the shop
    const pick=[KIND.shopSmooth];const shop=()=>{const c=[];for(let x=4;x<=16;x++)c.push([x,10,KIND.shopSmooth]);return room(c);};
    for(const dx of [-81,-80,-79,-20,0,79,80])for(const how of ['','angry','thief','murderer','dead'])test(`idol sold ${dx} ${how}`,shop(),w=>{at(w,60);const k=w.spawn('shopkeeper',160,144,{status:how==='angry'?2:how==='dead'?99:0,style:1});idol(w,160+dx);if(how==='thief')w.thiefLevel=2;if(how==='murderer')w.murderer=true;},hold(6),31,{shop:true});
    // the teleporter
    const solid=(k,s)=>{const c=[];for(let x=1;x<41;x++)for(let y=1;y<9;y++)if((x*7+y*13+k*31)%s===0)c.push([x,y]);return c;};
    for(let k=0;k<60;k++)for(const pad of [B,UP|B])test(`teleport ${k} ${pad}`,room(k%3?solid(k,k%3===1?3:5):[]),w=>{at(w,[24,60,200,400,640][k%5],k%4===3?100:152,k%2?1:-1);give(w,'teleporter');},[pad,...hold(12)],500+k);
    for(const cool of [1,2,5,20])for(const pad of [B,UP|B])test(`teleport while he waits ${cool} ${pad}`,room(),w=>{at(w,200);give(w,'teleporter');},(i,w,n)=>{if(!i){w.weaponCooldown=cool;write(n,sym.IG_COOL,cool);}return i<30?i%3?0:pad:null;});
    test('teleport, he ducks',room(),w=>{at(w,200);give(w,'teleporter');},[DOWN,DOWN|B,0,0,B,0,B,...hold(20)]);
    for(const type of ['caveman','damsel','shopkeeper','snake','skeleton'])for(const dx of [64,80,96,112,128])for(const seed of [31,32,33])test(`teleport onto ${type} ${dx} ${seed}`,room(),w=>{at(w,200);give(w,'teleporter');w.spawn(type,200+dx-8,type==='damsel'?152:144);},[B,...hold(6)],seed);
    underLimit('altar',worst,where);
    console.log('altar, idol, boulder, teleporter:',cases,'cases, item step worst',worst,'in',where);console.log(JSON.stringify(seen));console.log('from ITEM-GAME-FOLLOW to the end of the step, worst:',followWorst,'without a boulder,',rollWorst,'with one');
    if(faults){console.log('FAIL',faults,'cases');process.exitCode=1;}
}
if(process.argv.includes('--arms-random')){
    const runs=Number(process.env.H8_RUNS||60),steps=Number(process.env.H8_STEPS||240),from=Number(process.env.H8_OFFSET||0);let worst=0,where='';
    for(let k=from+1;k<=from+runs;k++){
        let r=Math.imul(k,2654435761)>>>0;const roll=n=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return (r>>>16)%n;};
        const data=roll(3)?projection(generate(k,1+k%4)):fixture(),type=WEAPONS[k%6];
        const data2={...data,kind:data.kind.slice()};
        const acts=[0,RIGHT,LEFT,RIGHT|A,LEFT|A,B,B,B,RIGHT|B,LEFT|B,DOWN,DOWN|B,UP|B,B|SELECT,B|A,SELECT];
        let pad=0,left=0;const label='arms '+k+' '+type;
        try{
            const {worst:c}=armsRun(label,data2,k,w=>{
                w.hero.hp=20;w.arrows=roll(5)?1+roll(9):0;w.bombs=roll(6);w.mode=0;
                give(w,type,type==='bow'?{new:roll(2)===1}:{});
                const spot=()=>{for(let i=0;i<60;i++){const x=w.hero.x+roll(200)-100,y=w.hero.y+roll(60)-40;if(x>30&&x<620&&y>30&&y<500&&!w.map.hit(x-9,y-9,18,18))return [x,y];}return null;};
                for(let i=0;i<14;i++){const p=spot();if(!p)continue;const q=['jar','jar','skull','rock','arrow','snake','caveman','bat','spider','damsel','giantSpider','snake','jar','bomb'][i];
                    if(w.objects.length>40)break;
                    if(q==='bomb'){if(roll(4)===0)w.spawn('bomb',...p,{fuse:20+roll(100)});}
                    else if(C.has(q)){if(q==='giantSpider'&&w.map.hit(p[0]-16,p[1]-8,32,24))continue;w.spawn(q,p[0]-(q==='damsel'?0:q==='giantSpider'?16:8),p[1]-(q==='damsel'?0:8),q==='caveman'?[{status:0,hp:1+roll(3)},{status:98,hp:1+roll(3)},{status:99,hp:0-roll(3)}].map(v=>({...v,counter:roll(200)}))[roll(3)]:q==='giantSpider'?{hp:80+roll(20)}:q==='damsel'?{status:[0,2,99][roll(3)],hp:4}:{hp:1+roll(9)});}
                    else w.spawn(q,...p,{});}
                for(let i=0;i<5;i++){const p=spot();if(p){const c=p[0]>>4,q=p[1]>>4;if(!w.map.flags(c,q)){w.setKind(c,q,KIND.web);data2.kind[q*w.cols+c]=KIND.web;}}}
                w.changes.length=0;
            },i=>{if(i>=steps)return null;if(!left){pad=acts[roll(acts.length)];left=1+(type==='bow'&&pad&B&&roll(2)?roll(75):roll(12));}left--;return pad;},{quiet:true,level:1+k%4});
            if(c>worst){worst=c;where=label;}
        }catch(e){failures++;console.error('FAIL',label,e.message.slice(0,900));if(!process.argv.includes('--all-seeds'))throw e;}
    }
    underLimit('random weapons',worst,where,'full rooms');
    console.log('PASS random weapons',runs,'from',from+1,'worst',worst,where,JSON.stringify(armsSeen));
}
if(process.argv.includes('--altar-random')){
    const runs=Number(process.env.H8_RUNS||60),steps=Number(process.env.H8_STEPS||300),from=Number(process.env.H8_OFFSET||0),seen={};let worst=0,where='',steps_=0;
    const note=k=>{seen[k]=(seen[k]||0)+1;};
    for(let k=from+1;k<=from+runs;k++){
        let r=Math.imul(k,2654435761)>>>0;const roll=n=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return (r>>>16)%n;};
        const d=fixture(),cols=d.cols,at=(c,q,v)=>{d.kind[q*cols+c]=v;},c0=6+roll(26),q0=4+roll(6);
        for(let i=0;i<50;i++)at(1+roll(40),2+roll(8),KIND.brick);
        for(let i=0;i<4;i++)at(1+roll(40),2+roll(8),KIND.pushBlock);
        const place=(c,q)=>{at(c,q,KIND.empty);if(!(kindFlags[d.kind[(q+1)*cols+c]]&1))at(c,q+1,KIND.brick);};
        const ix=2+roll(38),iq=3+roll(7);place(ix,iq);place(5,9);
        for(let c=c0-1;c<=c0+2;c++){place(c,q0-1);place(c,q0);}at(c0,q0,KIND.sacAltarLeft);at(c0+1,q0,KIND.sacAltarRight);for(const c of [c0,c0+1])if(!(kindFlags[d.kind[(q0+1)*cols+c]]&1))at(c,q0+1,KIND.brick);
        const hc=1+roll(39),hq=1+roll(5);for(let y=0;y<3;y++)for(let x=0;x<2;x++)if(d.kind[(hq+y)*cols+hc+x]!==KIND.border)at(hc+x,hq+y,KIND.empty);
        for(let x=0;x<2;x++)if([KIND.sacAltarLeft,KIND.sacAltarRight].includes(d.kind[q0*cols+c0+x])===false){at(c0+x,q0,x?KIND.sacAltarRight:KIND.sacAltarLeft);}
        for(let i=d.kind.length-cols-1;i>=0;i--)if(d.kind[i]===KIND.pushBlock&&!(kindFlags[d.kind[i+cols]]&1))d.kind[i]=KIND.empty;
        d.things=Uint8Array.from([THING.giantTikiHead,hc,hq,0,THING.kaliHead,2+roll(36),2+roll(7),0,0]);
        const type=['teleporter','mattock','shotgun','',''][roll(5)],acts=[0,0,RIGHT,LEFT,RIGHT|A,LEFT|A,B,RIGHT|DOWN,LEFT|DOWN,DOWN,DOWN|B,DOWN|B,UP|B,SELECT|B,SELECT|B|DOWN,A];
        const near=roll(4);let pad=0,left=0;const label='altar '+k+' '+type;
        try{
            const {worst:c}=armsRun(label,d,k,w=>{
                Object.assign(w.hero,near?{x:ix*16+8,y:iq*16+8,vx:0,vy:0,state:H.STATE.FALLING}:{x:5*16+8,y:152});
                w.hero.hp=30;w.bombs=[0,3,6,78,82][roll(5)];w.mode=0;w.favor=roll(5)?(roll(90)-18)/2:0;w.kaliGift=roll(5);w.kaliPunish=w.defiled=roll(4);w.flags.dark=roll(2)===1;
                for(const t of ['gloves','mitt','springShoes','paste','compass','capePickup','spikeShoes','spectacles'])if(roll(4)===0)w.equipment[t]=true;
                if(type&&(!near||roll(3)===0))give(w,type);
                w.spawn('goldIdol',ix*16+8,iq*16+12);
                for(let i=0;i<4;i++){const q=['caveman','damsel','shopkeeper','caveman'][i];if(roll(3)&&!w.objects.some(o=>o.type===q&&q!=='caveman'))w.spawn(q,c0*16-10+roll(40)+(q==='damsel'?8:0),q0*16-16+(q==='damsel'?8:0),{status:q==='damsel'?[2,99][roll(2)]:98+roll(2),counter:0,hp:roll(2)?0:3,style:1,vx:0,vy:0});}
                for(const o of w.objects)if(o.status===99)o.hp=0;
                for(let i=0;i<7;i++){const q=['rock','jar','snake','skull','bomb','bat','rock'][i],x=20+roll(620),y=30+roll(120);if(!w.map.hit(x-9,y-9,18,18))w.spawn(q,x-(C.has(q)?8:0),y-(C.has(q)?8:0),q==='bomb'?{fuse:20+roll(150)}:C.has(q)?{hp:2}:{});}
                w.changes.length=0;
            },(i,w)=>{if(i>=steps)return null;if(!w.idolNote&&near&&i%25===9&&!w.held)return DOWN|B;if(!left){pad=acts[roll(acts.length)];left=1+roll(pad?14:40);}left--;return pad;},{quiet:true,altar:true,level:1+k%4,see(w){
                steps_++;if(w.say)note('says '+w.say);const o=w.objects.find(o=>o.type==='boulder');if(o&&!w.rolled){w.rolled=true;note('boulder');}if(!o&&w.rolled&&!w.gone){w.gone=true;note('boulder blown up');}if(w.objects.filter(o=>o.type==='spider').length>4&&!w.legs){w.legs=true;note('six spiders');}if(w.objects.some(o=>o.type==='ghost')&&!w.ghostly){w.ghostly=true;note('ghost');}
                if(w.hero.dead&&!w.deadNote){w.deadNote=true;note('he died');}if(w.held?.type==='goldIdol'&&!w.idolNote){w.idolNote=true;note('idol in his hands');}if(w.held?.type==='kapala'||w.equipment.kapala)note('steps with the kapala');}});
            if(c>worst){worst=c;where=label;}
        }catch(e){failures++;console.error('FAIL',label,e.message.slice(0,700));if(!process.argv.includes('--all-seeds'))throw e;}
    }
    underLimit('random altar, idol, boulder',worst,where,'full rooms');
    console.log(failures?'FAIL':'PASS','random altar, idol, boulder',runs,'from',from+1,'steps',steps_,'worst',worst,where,JSON.stringify(seen),JSON.stringify(armsSeen),'follow worst',followWorst,'with a boulder',rollWorst);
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
