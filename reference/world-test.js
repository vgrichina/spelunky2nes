// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
const assert=require('node:assert/strict');
const W=require('./world'),H=require('./hero');
const {KIND}=require('../compiler/kinds');
const {B,A,DOWN,UP,SELECT,RIGHT}=H.PAD;
const fresh=()=>W.createWorld(1,201,{fixture:true});
const tick=(w,n,p=0)=>{for(let i=0;i<n;i++)w.step(p);};
const at=(w,x,y)=>{
    Object.assign(w.hero,{x,y,vx:0,vy:0,state:H.STATE.STANDING,fallTimer:0,pad:0});
    w.camera();
};
let tests=0;
function test(name,fn){fn();tests++;console.log('PASS',name);}
test('walk and collect gold',()=>{
    const w=fresh();tick(w,40,RIGHT);assert.ok(w.money>=500);assert.ok(w.hero.x>90);
});
test('pickup and throw',()=>{
    const w=fresh();at(w,72,152);w.step(DOWN|B);
    assert.equal(w.held?.type,'rock');w.step(0);w.step(B);
    assert.equal(w.held,null);assert.ok(w.objects.some(o=>o.type==='rock'&&o.vx>0));
});
test('bomb fuse and breakable terrain',()=>{
    const w=fresh();at(w,96,152);
    w.step(SELECT|B|DOWN);
    assert.equal(w.bombs,3);const bomb=w.objects.find(o=>o.type==='bomb');assert.equal(bomb.fuse,119);
    const before=w.kind.filter(k=>k===KIND.brick).length;
    tick(w,118);assert.equal(bomb.fuse,1);
    tick(w,1);assert.ok(w.objects.some(o=>o.type==='explosion'));
    tick(w,10);assert.ok(w.kind.filter(k=>k===KIND.brick).length<before);
    assert.equal(w.kind[0],KIND.border);
});
test('explosions that overlap in time take turns, and none is lost',()=>{
    const w=fresh();for(const o of w.objects.slice())w.remove(o);
    for(let c=5;c<=16;c++)for(let r=5;r<=8;r++)w.setKind(c,r,KIND.brick);
    for(const x of [104,168,232])w.detonate(w.spawn('bomb',x,112));
    const blasts=w.objects.filter(o=>o.type==='explosion'),turns=[];
    for(let i=0;i<30;i++){
        const frames=blasts.map(o=>o.dead?10:o.frame),cursors=blasts.map(o=>o.terrainCursor||0);w.step();
        const went=blasts.flatMap((o,k)=>(o.dead?10:o.frame)!==frames[k]?[k]:[]);
        assert.equal(went.length,1);turns.push(went[0]);                // one a step
        assert.ok(blasts.every((o,k)=>(o.terrainCursor||0)-cursors[k]<=4));
    }
    assert.deepEqual(turns,Array.from({length:30},(_,i)=>i%3));         // the longest waiting first
    assert.ok(blasts.every(o=>o.dead));
    assert.equal(blasts[0].terrain[0][1],112>>4);
});
test('a blast throws a crate, but no treasure',()=>{
    const w=fresh();for(const o of w.objects.slice())w.remove(o);
    for(let c=5;c<=16;c++)w.setKind(c,9,KIND.brick);
    const gold=w.spawn('goldBars',172,136),crate=w.spawn('crate',188,136);
    w.detonate(w.spawn('bomb',180,140));w.step();
    assert.equal(gold.vx,0);assert.ok(crate.vx>0);assert.ok(!gold.dead);
});
test('gold brick debris is queued without losing loot',()=>{
    const w=fresh();for(const o of w.objects.slice())w.remove(o);
    for(const c of [20,21]){w.setKind(c,8,KIND.brick);w.goldCells[8*w.cols+c]=2;w.breakCell(c,8);}
    const loot=()=>w.objects.filter(o=>!o.dead&&(o.type==='goldChunk'||o.type==='goldNugget'));
    assert.equal(loot().length,2);w.step();assert.equal(loot().length,4);
    w.step();assert.equal(loot().length,6);w.step();assert.equal(loot().length,8);
});
test('rope rises and grows',()=>{
    const w=fresh();at(w,72,152);w.step(SELECT|A);assert.equal(w.ropes,3);
    tick(w,60);assert.ok(w.map.ropes.length>0);assert.ok(w.map.ropes.length<=16);
});
test('whip breaks jar',()=>{
    const w=fresh();at(w,88,152);w.spawn('jar',104,154);w.step(B);tick(w,10);
    assert.ok(!w.objects.some(o=>o.type==='jar'&&o.x===104));
});
test('crate and chest opening',()=>{
    const w=fresh(),crate=w.objects.find(o=>o.type==='crate'),chest=w.objects.find(o=>o.type==='chest');
    at(w,crate.x,crate.y);w.step(UP|B);assert.ok(crate.dead);
    w.step(0);at(w,chest.x,chest.y);w.step(UP|B);assert.equal(chest.open,true);
});
test('arrow trigger and single fire',()=>{
    const w=fresh(),trap=w.objects.find(o=>o.type==='arrowTrap');
    at(w,trap.x-30,trap.y+8);w.hero.vx=H.math.scalar(3);
    w.step(RIGHT);assert.ok(trap.fired);tick(w,5,RIGHT);
    assert.ok(w.objects.filter(o=>o.type==='arrow').length<=1);
});
test('arrow trap ignores an enemy sight particle',()=>{
    const w=fresh(),trap=w.objects.find(o=>o.type==='arrowTrap');
    for(const o of w.objects.slice())if(o!==trap)w.remove(o);
    w.spawn('sight',trap.x-20,trap.y,{vx:H.math.scalar(10)});
    w.step();assert.equal(trap.fired,false);
});
test('arrow trap ignores a falling stone door, but not a rock',()=>{
    for(const type of ['stoneDoorLow','rock']){
        const w=fresh(),trap=w.objects.find(o=>o.type==='arrowTrap');
        for(const o of w.objects.slice())if(o!==trap)w.remove(o);
        w.spawn(type,trap.x-20,trap.y+4,{vy:H.math.scalar(1),ox:0,oy:0,w:16,h:16});
        w.step();assert.equal(trap.fired,type==='rock');
    }
});
test('spikes require descent',()=>{
    const w=fresh();at(w,19*16+8,13*16-7);w.hero.state=H.STATE.FALLING;
    w.hero.vy=H.math.scalar(6);w.hero.fallTimer=7;
    w.step();assert.equal(w.hero.dead,true);
});
test('push block moves, kind plane remains clear',()=>{
    const w=fresh(),o=w.objects.find(o=>o.type==='pushBlock');at(w,o.x-5,o.y+8);
    const x=o.x;tick(w,10,RIGHT);assert.ok(o.x>x);assert.equal(w.kind[9*w.cols+9],KIND.empty);
});
test('idol triggers boulder after 100 steps',()=>{
    const w=fresh(),idol=w.objects.find(o=>o.type==='goldIdol');at(w,idol.x,idol.y);
    w.step(DOWN|B);assert.equal(w.held,idol);assert.equal(idol.trigger,false);
    tick(w,99);assert.ok(!w.objects.some(o=>o.type==='boulder'));   // alarm[0]=100, set in his step event: it rings before the step event of the 100th step after this one
    tick(w,1);assert.ok(w.objects.some(o=>o.type==='boulder'));
});
test('exit updates state',()=>{
    const w=fresh();at(w,w.exit.x,w.exit.y);w.step(UP);assert.ok(w.exited);
});
test('deterministic fixed inputs',()=>{
    const a=fresh(),b=fresh();for(let i=0;i<300;i++){
        const p=i%45<20?RIGHT:i%45===30?SELECT|A:0;a.step(p);b.step(p);
    }
    assert.deepEqual(a.hero,b.hero);assert.deepEqual(a.kind,b.kind);assert.deepEqual(a.objects,b.objects);
});
test('generated level contract',()=>{
    for(let seed=1;seed<=8;seed++){
        const w=W.createWorld(1,seed);
        assert.equal(w.kind.length,42*34);assert.equal(w.look.length,42*34);
        assert.ok(w.entrance&&w.exit);tick(w,30);assert.ok(Number.isInteger(w.hero.x));
    }
});
console.log(tests,'world checks passed');
