#!/usr/bin/env node
// Compare the actual 6502 hero ROM against the fixed-point JS reference.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const createNes=require('../nes');
const H=require('../../reference/hero');
const {createMap,fixtureMap}=require('../../reference/hero-map');
const {generate}=require('../../reference/gen');
const {KIND,kindFlags}=require('../../compiler/kinds');
const dir=path.resolve(__dirname,'../../build/hero');
const rom=fs.readFileSync(path.join(dir,'hero.nes'));
const sym=Object.fromEntries(fs.readFileSync(path.join(dir,'hero.sym'),'utf8').trim().split('\n').map(l=>[l.slice(5),parseInt(l,16)]));
function read(n,a){return a>=0x6000?n.prgRam[a-0x6000]:n.ram[a];}
function write(n,a,v){if(a>=0x6000)n.prgRam[a-0x6000]=v;else n.ram[a]=v;}
function get(n,name){const a=sym[name];if(bytes.has(name))return read(n,a);return read(n,a)|(read(n,a+1)<<8);}
function set(n,name,v){const a=sym[name];write(n,a,v);if(!bytes.has(name))write(n,a+1,v>>8);}
const signed=v=>v&0x8000?v-65536:v;
const fields={x:'H_X',y:'H_Y',vx:'H_VX',vy:'H_VY',ax:'H_AX',ay:'H_AY',state:'H_STATE',
    previousState:'H_PREVSTATE',facing:'H_FACE',half:'H_HALF',top:'H_TOP',limit:'H_LIMIT',
    gravity:'H_GRAV',jumpTime:'H_JTIME',released:'H_RELEASED',ladderTimer:'H_LADDER',
    hangCount:'H_HANG',runHeld:'H_RUNHELD',leftHeld:'H_LEFTHELD',rightHeld:'H_RIGHTHELD',
    pad:'H_PAD',time:'H_TIME',hp:'H_HP',stunTimer:'H_STIMER',stunned:'H_STUN',dead:'H_DEAD',
    bounced:'H_BOUNCED',fallTimer:'H_FALL',wallHurt:'H_WALLHURT',pushTimer:'H_PUSH',
    duckFrames:'H_DUCKFRAMES',whipping:'H_WHIPPING',cantJump:'H_CANTJUMP',
    invincible:'H_INVINCIBLE',whipTimer:'H_WHIPTIMER',lying:'H_LYING',downHeld:'H_POINTLADDER'};
const bytes=new Set(['H_LYING','H_POINTLADDER']);
const flag=new Set(['released','stunned','dead','bounced','whipping','lying','downHeld']);
const gearKeys=['springShoes','gloves','spikeShoes','capePickup','jetpack','paraPickup','mitt','paste','compass','spectacles'];
const gearBits=e=>gearKeys.reduce((bits,key,i)=>bits|(e[key]?1<<i:0),0);
const flightBits=h=>(h.capeOpen?1:0)|(h.parachuteOpen?2:0)|(h.gearJumped?4:0);
const readState=n=>Object.fromEntries(Object.entries(fields).map(([key,name])=>[key,flag.has(key)?!!get(n,name):signed(get(n,name))]));
const from=sym['H_TEST-DO'],to=sym.MAIN;
let stepEnd;
for(let pc=from;pc<to-2;pc++){
    const a=16+3*8192+pc-0xe000;
    if(rom[a]===0x20&&(rom[a+1]|rom[a+2]<<8)===sym['HERO-STEP'])stepEnd=pc+3;
}
assert.ok(stepEnd,'step return point not found');
let current=0,measure=0,parts={},activePart=null,partStart=0;
const partNames=['HERO-STEP','H_KEYS','H_COLS','H_AXES','H_LADDER_INPUT','H_LAND','H_JUMP_INPUT_NATIVE','H_HANG_INPUT','H_DUCK_INPUT','H_FRICTION','H_INTEGRATE','H_MOVE','H_STUN_MOVE','H_FLIP_MOVE'];
const partAt=new Map(partNames.filter(key=>sym[key]).map(key=>[sym[key],key]));
function fresh(){
    const n=createNes(rom,{fast:true,watch:[...partAt.keys(),stepEnd],onExec(pc){
        if(pc===sym['HERO-STEP']){current=n.cycles;parts={};activePart=null;}
        if(activePart)parts[activePart]=(parts[activePart]||0)+Math.round(n.cycles-partStart);
        if(pc===stepEnd){measure=Math.round(n.cycles-current);activePart=null;}
        else{activePart=partAt.get(pc);partStart=n.cycles;}
    }});
    for(let i=0;i<8&&n.ram[sym.COLS]!==42;i++)n.frame();n.frame();return n;
}
function command(n,op,arg=0,coefficient=0){
    set(n,'H_TEST_ARG',arg);set(n,'H_TEST_COEF',coefficient);
    const done=get(n,'H_TEST_DONE'),start=n.cycles;write(n,sym.H_TEST_COMMAND,op);
    let guard=0;
    while(get(n,'H_TEST_DONE')!==((done+1)&65535)||read(n,sym.H_TEST_COMMAND)!==0){
        n.instruction();
        if(++guard>150000)throw Error('Command timeout '+JSON.stringify(n.state));
    }
    assert.equal(read(n,sym.H_TEST_COMMAND),0);
    return op===2?measure:Math.round(n.cycles-start);
}
function fixture(){
    const m=fixtureMap(),kind=Uint8Array.from(m.cellFlags,f=>f&1?(f&2?KIND.brick:KIND.border):
        f&8?KIND.ladderTop:f&4?KIND.ladder:f&32?KIND.web:KIND.empty);
    for(const b of m.blocks)kind[(b.y>>4)*m.cols+(b.x>>4)]=KIND.pushBlock;
    return {kind,map:m,start:m.start};
}
function generated(seed,level){
    const g=generate(seed,level),map=createMap(g.cols,g.rows,Uint8Array.from(g.kind,k=>kindFlags[k]));
    for(let i=0;i<g.kind.length;i++)if(g.kind[i]===KIND.pushBlock){
        map.cellFlags[i]=0;map.blocks.push({x:i%g.cols*16,y:Math.floor(i/g.cols)*16,w:16,h:16,movable:true});
    }
    return {kind:g.kind,map,start:{x:g.start.col*16+8,y:g.start.row*16+8}};
}
function init(n,level){
    n.prgRam.set(level.kind,0);
    set(n,'H_TEST_X',level.start.x);set(n,'H_TEST_Y',level.start.y);command(n,1);
    return H.createHero(level.start.x,level.start.y);
}
function compare(n,h,map,where){
    const got=readState(n);
    for(const [key,v] of Object.entries(got))if(v!==h[key])throw Error(JSON.stringify({where,key,got:v,want:h[key],state:got,reference:h}));
    const count=read(n,sym.H_BLOCKCOUNT);
    assert.equal(count,map.blocks.length,'push block count');
    for(let i=0;i<count;i++){
        const a=sym.H_BLOCKS+i*4,b=map.blocks[i];
        assert.equal(read(n,a)|(read(n,a+1)<<8),b.x,'block x '+where);
        assert.equal(read(n,a+2)|(read(n,a+3)<<8),b.y,'block y '+where);
    }
    for(const i of Object.keys(map.webLife))assert.equal(kindFlags[read(n,0x6000+Number(i))],map.cellFlags[i],'web state '+where);
}
const n=fresh(),coeff=[0.2,0.3,0.5,0.6,0.8,0.98,1,2];
if(process.argv.includes('--math')){
    let count=0;
    for(let i=0;i<coeff.length;i++)for(let v=-4096;v<=4096;v+=13){
        command(n,3,v,i);assert.equal(signed(get(n,'H_TEST_RESULT')),H.math.mul(v,coeff[i])|0,'mul '+v+' '+coeff[i]);count++;
    }
    console.log('Arithmetic cases',count);
}
if(process.argv.includes('--directed')){
    function scenario(name,position,pads,check){
        const level=fixture();level.start=position;const h=init(n,level),states=new Set();let stunned=false;
        for(let t=0;t<pads.length;t++){const pad=pads[t];H.step(h,level.map,pad);command(n,2,pad);compare(n,h,level.map,name+':'+t);states.add(h.state);stunned||=h.stunned;}
        check(h,level.map,states,stunned);
        console.log('Directed',name,'steps',pads.length,'states',[...states],'hp',h.hp);
    }
    scenario('push',{x:139,y:152},Array(32).fill(H.PAD.RIGHT),(h,m)=>assert.ok(m.blocks[0].x>144));
    scenario('web',{x:296,y:216},Array.from({length:50},(_,i)=>i%2?0:H.PAD.A),(h,m)=>assert.ok(Object.keys(m.webLife).length));
    scenario('long fall',{x:550,y:40},Array(160).fill(0),(h,m,s,stunned)=>{assert.ok(stunned);assert.ok(h.hp<4);});
    scenario('duck-to-hang',{x:207,y:152},Array(30).fill(H.PAD.DOWN|H.PAD.RIGHT),(h,m,s)=>assert.ok(s.has(H.STATE.DUCKTOHANG)));
    scenario('ladder top',{x:88,y:88},[...Array(25).fill(H.PAD.DOWN),...Array(25).fill(H.PAD.UP)],(h,m,s)=>assert.ok(s.has(H.STATE.CLIMBING)));
    scenario('down on a bare ladder top: he falls through',{x:88,y:88},Array(12).fill(H.PAD.DOWN),(h,m,s)=>assert.ok(s.has(H.STATE.FALLING)));
    // A push block and a wall at the same side: it counts as a block (characterStepEvent.gml:106-107). Also with more than 12 blocks near him.
    for(const count of [1,14])for(const D of [H.PAD.LEFT,H.PAD.RIGHT]){
        const cols=42,rows=34,kind=new Uint8Array(cols*rows),side=D===H.PAD.LEFT?-1:1;
        for(let i=0;i<kind.length;i++)if(i<cols||i>=12*cols||i%cols===0||i%cols===cols-1)kind[i]=KIND.border;
        kind[10*cols+20+side]=KIND.brick;kind[11*cols+20+side]=KIND.pushBlock;
        for(let i=1;i<count;i++)kind[(7+i%5)*cols+20-side*(2+(i/5|0))]=KIND.pushBlock;
        const m=createMap(cols,rows,Uint8Array.from(kind,k=>k===KIND.pushBlock?0:kindFlags[k]));
        for(let i=0;i<kind.length;i++)if(kind[i]===KIND.pushBlock)m.blocks.push({x:i%cols*16,y:(i/cols|0)*16,w:16,h:16,movable:true});
        const level={kind,map:m,start:{x:328+3*side,y:172}},h=init(n,level);let t=0;   // in the air: his box touches the wall and the block below it
        assert.equal(m.blocks.length,count);
        for(const p of [D,D,D,D|H.PAD.A,D,D,D,0,D,D,D,D]){H.step(h,m,p);command(n,2,p);compare(n,h,m,`wall and block, ${count} blocks, ${side}:${t++}`);}
        assert.equal(read(n,sym.H_NEARCOUNT),count>12?255:count);   // 255: too many for the short list
        console.log('Directed wall and block at one side, of',count,'blocks');
    }
    {   // The end of a rope from below, an arrow in a wall, and Down before a stun, over a ladder's top.
        const cols=42,rows=34,put=(s,type,x,y,frame)=>{for(const [name,v] of [['OTYPE',type],['OXL',x&255],['OXH',x>>8],['OYL',y&255],['OYH',y>>8],['OFRAME',frame],['OSTATUS',0]])write(n,sym[name]+s,v);};
        const plain=(...cells)=>{const kind=new Uint8Array(cols*rows);for(let i=0;i<kind.length;i++)if(i<cols||i>=12*cols||i%cols===0||i%cols===cols-1)kind[i]=KIND.border;
            for(const [c,r,k] of cells)kind[r*cols+c]=k;return {kind,map:createMap(cols,rows,Uint8Array.from(kind,k=>kindFlags[k]))};};
        const run=(name,level,h,pads)=>{for(let t=0;t<pads.length;t++){H.step(h,level.map,pads[t]);command(n,2,pads[t]);compare(n,h,level.map,name+':'+t);if(h.state!==H.STATE.FALLING&&h.state!==H.STATE.JUMPING)seen[name.split(' ')[0]]=(seen[name.split(' ')[0]]||0)+(h.state===(name[0]==='r'?H.STATE.CLIMBING:H.STATE.HANGING));}};
        const seen={},hold=(k,p)=>Array(k).fill(p);
        for(const pieces of [1,2,5])for(const type of [0xED,0xEB])for(let y=138;y<=154;y++)for(const dx of [-4,-3,0,3,4]){
            const level=plain(),h=init(n,Object.assign(level,{start:{x:168+dx,y}}));put(40,type,176-8,140,pieces);write(n,sym.H_ROPECOUNT,1);
            for(let i=0;i<pieces;i++)level.map.ropes.push({x:166,y:136-8*(pieces-1-i),w:4,h:8});
            run(`rope ${pieces}, ${dx} beside it, from ${y}`,level,h,[...hold(12,H.PAD.UP),...hold(4,H.PAD.DOWN)]);
        }
        put(40,0,0,0,0);
        for(const side of [1,-1])for(const off of [0,1,2,3])for(let y=60;y<68;y++)for(const p of [0,side>0?H.PAD.RIGHT:H.PAD.LEFT]){
            const cells=[];for(let r=2;r<12;r++)cells.push([20,r,KIND.brick]);
            const level=plain(...cells),x=side>0?320-5-off:336+5+off,ax=side>0?316:340,h=init(n,Object.assign(level,{start:{x,y}}));
            put(63,0xEE,ax,100,1);put(0,0xEE,ax,130,0);write(n,sym.H_ARROWS,1);level.map.arrows=[{x:ax,y:100,stuck:true},{x:ax,y:130,stuck:false}];
            run(`arrow ${side}, ${off} off, from ${y}`,level,h,[...hold(15,p),...hold(6,0),H.PAD.A,...hold(8,0)]);
        }
        put(63,0,0,0,0);put(0,0,0,0,0);
        let through=0;
        for(const down of [0,H.PAD.DOWN])for(const vx of [0,300])for(let y=56;y<150;y+=y===63?49:1){
            const level=plain(...[9,10,11].flatMap(c=>[[c,8,KIND.ladderTop],[c,9,KIND.ladder],[c,10,KIND.ladder],[c,11,KIND.ladder]])),h=init(n,Object.assign(level,{start:{x:168,y}}));
            run('stun, before it',level,h,hold(4,down));
            Object.assign(h,{stunned:true,stunTimer:40,vx});for(const [k,name] of [['stunned','H_STUN'],['stunTimer','H_STIMER'],['vx','H_VX']])set(n,name,Number(h[k]));
            run('stun, falls',level,h,hold(30,0));if(y<64&&h.y>120)through|=down?2:1;
        }
        assert.equal(through,2);assert.ok(seen.rope>500&&seen.arrow>300,JSON.stringify(seen));
        console.log('Directed rope ends, arrows, stun with Down',JSON.stringify(seen));
    }
    for(const blocks of [0,14])for(let dx=-6;dx<=6;dx++){   // looks up beside a rope: 3 pixels to both sides (isCollisionLadder.gml)
        const cols=42,rows=34,kind=new Uint8Array(cols*rows);for(let i=0;i<kind.length;i++)if(i<cols||i>=12*cols||i%cols===0||i%cols===cols-1)kind[i]=KIND.border;
        for(let i=0;i<blocks;i++)kind[(7+i%5)*cols+12+(i/5|0)]=KIND.pushBlock;
        const m=createMap(cols,rows,Uint8Array.from(kind,k=>k===KIND.pushBlock?0:kindFlags[k]));for(let i=0;i<kind.length;i++)if(kind[i]===KIND.pushBlock)m.blocks.push({x:i%cols*16,y:(i/cols|0)*16,w:16,h:16,movable:true});
        const h=init(n,{kind,map:m,start:{x:168+dx,y:184}});
        for(const [name,v] of [['OTYPE',0xED],['OXL',168],['OXH',0],['OYL',188],['OYH',0],['OFRAME',9],['OSTATUS',0]])write(n,sym[name],v);write(n,sym.H_ROPECOUNT,1);
        for(let i=0;i<9;i++)m.ropes.push({x:166,y:184-8*i,w:4,h:8});
        for(const p of [0,0,0,H.PAD.UP,H.PAD.UP,0]){H.step(h,m,p);command(n,2,p);compare(n,h,m,`beside a rope ${dx}, ${blocks} blocks`);}
        assert.equal(read(n,sym.H_NEARCOUNT)===255,blocks>12);write(n,sym.OTYPE,0);
    }
    for(const [name,D,x] of [['left',H.PAD.LEFT,280],['right',H.PAD.RIGHT,250]]){   // walk, then down: he runs (characterStepEvent.gml:708-719); down first: he crawls
        const pads=(n,p)=>Array(n).fill(p),down=D|H.PAD.DOWN;let fast=0;
        scenario('down to run '+name,{x,y:136},[...pads(3,0),...pads(6,D),...pads(8,down),...pads(3,down|H.PAD.A),...pads(20,down),...pads(5,H.PAD.DOWN),...pads(10,down),0],(h,m,s)=>assert.ok(s.has(H.STATE.DUCKING)));
        const level=fixture(),h=init(n,Object.assign(level,{start:{x,y:136}}));
        for(const p of [...pads(3,0),...pads(6,D),...pads(8,down)]){H.step(h,level.map,p);command(n,2,p);fast=Math.max(fast,Math.abs(signed(get(n,'H_VX'))));}
        assert.ok(fast>5.9*256,'down to run '+name+' '+fast/256);
        init(n,level);for(const p of [...pads(3,0),...pads(5,H.PAD.DOWN),...pads(8,down)])command(n,2,p);
        assert.equal(get(n,'H_STATE'),H.STATE.DUCKING);assert.ok(Math.abs(signed(get(n,'H_VX')))<2*256);
    }
    // From a hang he jumps toward the ledge and stands on it: both sides, short and long presses, all phases of the clock up to 60.
    // The first step after a hang has no gravity (characterStepEvent.gml:380, 501-536); with it he reaches 15 pixels, not 20.
    for(const facing of [1,-1]){
        const cols=42,rows=34,kind=new Uint8Array(cols*rows),D=facing>0?H.PAD.RIGHT:H.PAD.LEFT;let top=0,tries=0;
        for(let i=0;i<kind.length;i++)if(i<cols||i>=10*cols||i%cols===0||i%cols===cols-1)kind[i]=KIND.border;
        for(let r=8;r<10;r++)for(let c=0;c<14;c++)kind[r*cols+(facing>0?20+c:19-c)]=KIND.brick;
        for(let time=0;time<60;time++)for(const length of [1,5,30]){
            const level={kind,map:createMap(cols,rows,Uint8Array.from(kind,k=>kindFlags[k])),start:{x:facing>0?306:334,y:152}},h=init(n,level);let t=0;
            const go=(count,pad)=>{for(let i=0;i<count;i++){H.step(h,level.map,pad);command(n,2,pad);compare(n,h,level.map,'hang '+facing+' time '+time+' step '+t++);}};
            go(4+time,0);go(6,D|H.PAD.A);go(20,D);go(10,0);
            assert.equal(h.state,H.STATE.HANGING);assert.equal(h.y,136);
            go(length,D|H.PAD.A);go(45-length,D);
            tries++;top+=get(n,'H_Y')===120&&get(n,'H_STATE')<H.STATE.CLIMBING;
        }
        console.log('Directed hang',facing>0?'right':'left','jump toward the ledge: on top',top,'of',tries);
        assert.equal(top,tries);
    }
}
if(process.argv.includes('--gear')){
    const {A,B,LEFT,RIGHT,UP,DOWN}=H.PAD;
    const hold=(length,pad=0)=>Array(length).fill(pad);
    function gearRun(name,level,equipment,setup,pads,verify=()=>{}){
        const h=init(n,level),e={...equipment};setup(h);
        for(const [key,name] of Object.entries(fields))set(n,name,Number(h[key]));
        command(n,6,gearBits(e));write(n,sym.H_FLIGHT,flightBits(h));write(n,sym.H_FUEL,h.jetpackFuel||0);
        let peak=0;
        for(let i=0;i<pads.length;i++){
            H.step(h,level.map,pads[i],e);peak=Math.max(peak,command(n,2,pads[i]));
            const where=`${name}:${i} pad ${pads[i]}`;compare(n,h,level.map,where);
            assert.equal(get(n,'H_GEAR_LO'),gearBits(e),`${where} equipment`);
            assert.equal(read(n,sym.H_FLIGHT),flightBits(h),`${where} flight`);
            assert.equal(read(n,sym.H_FUEL),h.jetpackFuel||0,`${where} jetpack fuel`);
            assert.equal(!!read(n,0x68df),!!e.spikeShoes,`${where} spike shoes`);
            verify(h,e,i);
        }
        console.log('Gear',name,pads.length,'peak',peak);
    }
    function flat(x=40,y=152,wall=false){
        const cols=42,rows=34,kind=new Uint8Array(cols*rows);
        for(let r=0;r<rows;r++){kind[r*cols]=KIND.border;kind[r*cols+cols-1]=KIND.border;}
        kind.fill(KIND.border,0,cols);kind.fill(KIND.border,10*cols,11*cols);kind.fill(KIND.border,33*cols);
        if(wall)for(let r=4;r<10;r++)kind[r*cols+7]=KIND.brick;
        return {kind,map:createMap(cols,rows,Uint8Array.from(kind,k=>kindFlags[k])),start:{x,y}};
    }
    const ground=h=>{h.state=H.STATE.STANDING;};
    gearRun('spring shoes',flat(),{springShoes:true},ground,[...hold(30,A),...hold(25),...hold(30,A|RIGHT),...hold(25)]);
    gearRun('gloves wall catch',flat(107,104,true),{gloves:true},h=>{h.vy=512;},[RIGHT,DOWN|A,...hold(25,RIGHT),...hold(20)],(h,e,i)=>{if(i===0)assert.equal(h.state,H.STATE.HANGING);if(i===1)assert.equal(h.hangCount,10);});
    for(const y of [100,108])gearRun('gloves between two lines, '+y,flat(107,y,true),{gloves:true},h=>{h.vy=256;},hold(3,RIGHT),(h,e,i)=>{if(i===0)assert.equal(h.y,y===100?96:112);});
    gearRun('cape toggle',flat(),{capePickup:true},ground,[A,0,A,0,A,0,A,...hold(100)],(h,e,i)=>{if(i===2)assert.equal(h.capeOpen,true);if(i===4)assert.equal(h.capeOpen,false);});
    gearRun('jetpack fuel',flat(),{jetpack:true},ground,[A,0,...hold(60,A),...hold(100)],(h,e,i)=>{if(i===0)assert.equal(h.jetpackFuel,50);if(i===2)assert.equal(h.jetpackFuel,49);});
    gearRun('parachute fall',flat(40,40),{paraPickup:true},h=>{h.vy=1024;h.fallTimer=14;},hold(80),(h,e,i)=>{if(i===0){assert.equal(e.paraPickup,false);assert.ok(h.parachuteOpen);}});
    for(const wall of [true,false])gearRun('shopkeeper impact '+(wall?'wall':'floor'),flat(wall?106:40,wall?104:148,wall),{},h=>{
        Object.assign(h,{stunned:true,stunTimer:100,wallHurt:1,vx:wall?1536:0,vy:wall?0:1536});
    },hold(7),h=>{assert.equal(h.hp,3);assert.equal(h.wallHurt,0);});
    gearRun('long fall cancels shopkeeper impact',flat(40,40),{},h=>{
        Object.assign(h,{stunned:true,stunTimer:100,wallHurt:1,fallTimer:16,vy:512});
    },hold(1),h=>{assert.equal(h.hp,4);assert.equal(h.wallHurt,0);});
    gearRun('stun: no count while he moves to the side',flat(120,40),{},h=>{Object.assign(h,{stunned:true,stunTimer:3,vx:512});},hold(160),
        (h,e,i)=>{if(h.vx&&!h.lying&&i<16)assert.equal(h.stunTimer,3);if(i===30){assert.equal(h.hp,3);assert.ok(h.stunTimer>50);}if(i===159)assert.equal(h.stunned,false);});   // the long fall adds 60
    gearRun('stun: counts while he falls straight',flat(120,40),{},h=>{Object.assign(h,{stunned:true,stunTimer:3});},hold(8),
        (h,e,i)=>{assert.equal(h.stunTimer,Math.max(0,3-i));if(i===3){assert.equal(h.stunned,false);assert.ok(h.vy>0);}});
    gearRun('stun: past 255 steps',flat(),{},h=>{Object.assign(h,{state:10,stunned:true,stunTimer:258,lying:true});},hold(270),(h,e,i)=>{if(i===257)assert.equal(h.stunned,false);});
    gearRun('thrown: no stun time, up when he lies',flat(120,144),{},h=>{Object.assign(h,{stunned:true,vx:1536,vy:-1536,wallHurt:1});},hold(80),
        (h,e,i)=>{if(i<21)assert.ok(h.stunned);if(i===79){assert.equal(h.stunned,false);assert.equal(h.hp,3);}});
    gearRun('dead ones do not count',flat(),{},h=>{Object.assign(h,{state:10,stunned:true,dead:true,hp:0,stunTimer:9});},hold(12),h=>assert.equal(h.stunTimer,9));
    let random=0x826fa45c;
    for(const [i,e] of [{springShoes:true,gloves:true},{capePickup:true},{jetpack:true},{paraPickup:true,gloves:true},{springShoes:true,jetpack:true},{capePickup:true,gloves:true,paraPickup:true}].entries()){
        const pads=Array.from({length:700},(_,t)=>{if(t%7===0){random=(Math.imul(random,1664525)+1013904223)>>>0;}return [0,LEFT,RIGHT,A,UP,DOWN,A|RIGHT,A|LEFT,B|RIGHT,DOWN|A][random%10];});
        gearRun(`generated gear ${i+1}`,generated(i+1,1+i%4),e,()=>{},pads);
    }
}
if(process.argv.includes('--profile-words')){
    const level=fixture(),h=init(n,level);
    H.step(h,level.map,0);command(n,2,0);
    H.step(h,level.map,0);command(n,2,0);console.log('Standing',measure,parts);
    for(let t=0;t<3;t++){H.step(h,level.map,H.PAD.A);command(n,2,H.PAD.A);}
    console.log('Jumping',measure,parts);
}
if(process.argv.includes('--actions')){
    const level=fixture();level.start={x:100,y:152};init(n,level);set(n,'H_INPUT',64);
    set(n,'IG_BEST',65535);let peak=command(n,5,64);assert.equal(get(n,'HA_STARTS'),1);assert.equal(get(n,'HA_HITS'),0);
    const box=()=>['HA_X','HA_Y','HA_W','HA_H'].map(k=>get(n,k)).join();
    peak=Math.max(peak,command(n,5,0));assert.equal(box(),'82,144,10,12');
    for(let i=0;i<4;i++)peak=Math.max(peak,command(n,5,0));
    assert.equal(get(n,'HA_HITS'),4);assert.equal(box(),'108,150,13,5');
    set(n,'H_FACE',-1);for(let i=0;i<5;i++)command(n,5,0);assert.ok(get(n,'H_WHIPPING'));assert.equal(box(),'108,150,13,5');   // it stays where it came
    command(n,5,0);assert.equal(get(n,'HA_HITS'),10);assert.equal(get(n,'H_WHIPPING'),0);assert.equal(get(n,'H_WHIPTIMER'),1);
    command(n,5,64);assert.equal(get(n,'HA_STARTS'),2);assert.equal(get(n,'HA_HITS'),10);
    set(n,'H_STUN',1);command(n,5,0);assert.equal(get(n,'H_WHIPPING')|get(n,'H_WHIPTIMER'),0);assert.equal(get(n,'HA_HITS'),10);set(n,'H_STUN',0);
    set(n,'H_STATE',16);set(n,'H_INPUT',68);command(n,5,64);assert.equal(get(n,'HA_PICKUPS'),1);assert.equal(get(n,'HA_STARTS'),3);   // in the air, nothing in his reach
    set(n,'H_WHIPPING',0);set(n,'H_WHIPTIMER',0);set(n,'IG_BEST',3);command(n,5,64);assert.equal(get(n,'HA_STARTS'),3);set(n,'IG_BEST',65535);set(n,'H_STATE',10);
    set(n,'HA_PICKUPS',0);command(n,5,64);assert.equal(get(n,'HA_PICKUPS'),1);assert.equal(get(n,'HA_STARTS'),3);
    set(n,'HA_HELD',1);command(n,5,64);assert.equal(get(n,'HA_THROWS'),1);
    console.log('Whip frame boxes, pickup and throw calls passed. Action peak including test command overhead:',peak);
}
const runs=Number(process.argv.find(x=>/^\d+$/.test(x))||1),offset=Number(process.env.HERO_OFFSET||0);
const useFixture=process.argv.includes('--fixture');
const steps=Number(process.env.HERO_STEPS||1800);
let rng=(0x8d124bbc^offset)>>>0,total=0;
const rand=m=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)%m;};
const profile={},categories={},worst=[];
function measured(name,cycles,record){const p=categories[name]??={count:0,sum:0,max:0};p.count++;p.sum+=cycles;if(cycles>p.max){p.max=cycles;p.example=record;}}
for(let r=0;r<runs;r++){
    const run=r+offset,level=useFixture?fixture():generated(run+1,1+(run%4)),h=init(n,level);
    compare(n,h,level.map,'init '+run);
    let pad=0,remain=0;
    for(let t=0;t<steps;t++){
        if(!remain--){
            remain=rand(22)+1;pad=[0,H.PAD.LEFT,H.PAD.RIGHT,H.PAD.UP,H.PAD.DOWN][rand(5)];
            if(rand(4)===0)pad|=H.PAD.A;if(rand(3)===0)pad|=H.PAD.B;if(rand(5)===0)pad|=H.PAD.DOWN;
        }
        const before=h.state,old={...h};
        const oldBlocks=level.map.blocks.map(b=>b.x);
        const refill=read(n,sym.H_DIRTY)||read(n,sym.H_WIN_COL)!==(((h.x>>4)-1)&255)||read(n,sym.H_WIN_ROW)!==(((h.y>>4)-1)&255);
        const web=level.map.point(h.x,h.y,32);
        H.step(h,level.map,pad);const cycles=command(n,2,pad);
        try{compare(n,h,level.map,run+':'+t+' pad '+pad);}catch(e){console.error('Before',old);throw e;}
        const p=profile[before]??={count:0,sum:0,max:0};p.count++;p.sum+=cycles;p.max=Math.max(p.max,cycles);total++;
        const record={run,t,pad,oldState:before,state:h.state,x:old.x,y:old.y,vx:old.vx,vy:old.vy,near:read(n,sym.H_NEARCOUNT),blocks:level.map.blocks.length,refill:!!refill,afterX:h.x,afterY:h.y,afterVx:h.vx,afterVy:h.vy,cycles,parts:{...parts}};
        if(worst.length<5||cycles>worst[worst.length-1].cycles){worst.push(record);worst.sort((a,b)=>b.cycles-a.cycles);worst.length=Math.min(5,worst.length);}
        if(refill)measured('window refill',cycles,record);
        if(level.map.blocks.some((b,i)=>b.x!==oldBlocks[i]))measured('push',cycles,record);
        if(H.air(old)&&H.ground(h)||(!old.stunned&&h.stunned))measured('landing',cycles,record);
        if(before===H.STATE.HANGING||h.state===H.STATE.HANGING)measured('hang',cycles,record);
        if(web||level.map.point(h.x,h.y,32))measured('web',cycles,record);
    }
    if((r+1)%10===0)console.log('Runs completed',r+1);
}
for(const p of Object.values(profile))p.mean=Math.round(p.sum/p.count);
for(const p of Object.values(categories))p.mean=Math.round(p.sum/p.count);
console.log(JSON.stringify({runs,offset,total,profile,categories,worst},null,2));
