// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Whole fights in Olmec's room from gen.js, in world.js with the hooks of area-kit.js and the real hero: he wakes, digs himself down to
// the lava after the hero, drowns, the door opens, the hero leaves. node reference/area-olmec-play-test.js [levels] [first]
'use strict';
const kit=require('./area-kit'),X=require('./area-olmec'),C=require('./creatures'),W=require('./world'),{KIND}=require('../compiler/kinds');
X.install(C);
const [,,count='20',first='1']=process.argv;
const most={},did={},awakes=[],long=[];let steps=0,failed=0;
const done=(n,k=1)=>{did[n]=(did[n]||0)+k;};
function play(seed,n){
    const w=W.createWorld(16,seed,{state:{}}),roll=kit.rng(seed+99,16),h=w.hero;Object.assign(w,{bombs:20,ropes:20});h.hp=4;
    let pad=0,sum=0,woke=0,over=0;const x0=h.x,y0=h.y,seen=new Set();
    for(let t=0;t<n&&!w.exited;t++){
        const e=w.olmec;
        if(t%10===0)pad=[1,2,1,2,0,4,8][roll(7)]|(roll(3)?0:128)|(roll(3)?0:64);
        if(e&&!w.asleep&&!e.dead&&t%40===0){              // beneath him, on him or beside him
            for(let k=0;k<60;k++){const x=e.x+roll(96)-16,y=e.y+(roll(4)?72+roll(100):roll(90)-20);if(x>24&&x<640&&y>24&&y<750&&!w.map.hit(x-8,y-9,17,18)){h.x=x;h.y=y;h.vx=h.vy=0;h.fallTimer=0;break;}}
        }
        if(e?.dead&&!w.asleep){                         // to the last door
            if(!over){over=t;if(w.held)w.drop(0,0);}
            if(t>over+200){h.x=w.exit.x+roll(5)-2;h.y=w.exit.y;h.vx=h.vy=0;h.fallTimer=0;pad=t&1?8:0;}
        }
        const at=new Map(w.map.blocks.map(o=>[o,o.x+','+o.y]));
        w.step(pad);steps++;
        const moving=w.map.blocks.filter(o=>!o.dead&&at.has(o)&&at.get(o)!==o.x+','+o.y).length;
        if(w.asleep){if(h.x!==x0||h.y!==y0){failed++;console.log(`FAIL ${seed}: the hero moved in his sleep`);return 0;}}
        else if(!woke){woke=t;long.push(t);if(w.objects.some(o=>/Worship/.test(o.type)&&!o.dead)){failed++;console.log(`FAIL ${seed}: somebody still kneels`);}}
        if(w.ghostExists){failed++;console.log('FAIL ghost');return 0;}
        if(h.dead||h.hp<=0){
            const x=h.x,y=h.y;done(w.map.point(x,y)?'crushed':w.kind[(y>>4)*42+(x>>4)]&&y>740?'burnt in the lava':'died');
            h.dead=false;h.hp=4;h.stunned=false;h.bounced=false;h.y=Math.max(24,y-90);if(e)e.off=false;
        }
        const live=w.objects.filter(o=>!o.dead),num=f=>live.filter(f).length,awake=num(o=>C.has(o.type)&&o.category==='creature'&&o.active);
        awakes[awake]=(awakes[awake]||0)+1;
        for(const [k,v] of Object.entries({awake,moving,creatures:num(o=>C.has(o.type)&&o.category==='creature'),objects:live.length,balls:num(o=>o.type==='yellowBall'),magma:num(o=>o.type==='magma'),magmaMen:num(o=>o.type==='magmaMan'),
            solids:w.map.blocks.filter(o=>!o.dead).length,changes:w.changes.length,spurts:w.spurts.length}))most[k]=Math.max(most[k]||0,v);
        for(const o of live){
            if(![o.x,o.y,o.vx||0,o.vy||0,o.fx||0,o.fy||0].every(Number.isInteger)){failed++;console.log(`FAIL ${seed} step ${t}: ${o.type} has a broken number`,o.x,o.y,o.vx,o.vy);return 0;}
            if(!seen.has(o.id)){seen.add(o.id);if(C.has(o.type))done(o.type);}
        }
        sum=(Math.imul(sum,31)+h.x*7+h.y+live.reduce((a,o)=>(a+o.x*3+o.y*5+(o.status||0))|0,0))|0;
    }
    done('floor cells broken',2*40-[...w.kind].filter((k,i)=>i>=35*42&&i<37*42&&k===KIND.brick).length);if(w.olmecDead)done('Olmec drowned');if(w.exited)done('left by the last door');if(w.olmecDead&&w.kind[35*42+40]!==KIND.border)failed++;
    return sum;
}
const began=Date.now();
for(let s=+first;s<+first+ +count;s++){
    try{const a=play(s,5000);if(s%10===0&&a!==play(s,5000)){failed++;console.log('FAIL not the same twice: '+s);}}
    catch(e){failed++;console.log(`FAIL seed ${s}: ${String(e.stack).split('\n').slice(0,4).join(' | ')}`);if(failed>5)break;}
}
console.log(`${count} rooms, ${steps} steps, ${Date.now()-began} ms, the hero wakes in step ${Math.min(...long)} to ${Math.max(...long)}`);
console.log('at the most: '+JSON.stringify(most)+', steps with more than 20 awake: '+awakes.slice(21).reduce((a,b)=>a+(b||0),0));
console.log('happened: '+JSON.stringify(did));
if(failed){console.log(failed+' failed');process.exitCode=1;}else console.log('all well');
