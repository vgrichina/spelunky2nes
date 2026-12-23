// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Whole jungle levels in world.js with the hooks of area-kit.js: does all run, how many are awake, what does it cost.
// node reference/area-jungle-play-test.js [levels] [first]
'use strict';
const kit=require('./area-kit'),J=require('./area-jungle'),C=require('./creatures'),W=require('./world'),{KIND,kindLiquid}=require('../compiler/kinds');
J.install(C);
const [,,count='120',first='1']=process.argv,F=v=>Math.round(v*256);
const most={awake:0,objects:0,items:0,spears:0,queue:0,traps:0,fish:0,look:0},kinds={},hits={};let steps=0,failed=0,over20=0;const strange=new Set();
function play(seed,level,n){
    const w=W.createWorld(level,seed,{progress:{hp:4,bombs:20,ropes:20,money:3000,equipment:{ankh:true}}}),roll=kit.rng(seed+99,level);
    w.equipment.ankh=true;if(w.flags.cemetery)w.cemetery=true;
    let pad=0,sum=0;const from=w.objects.reduce((m,o)=>(m[o.type]=(m[o.type]||0)+1,m),{});
    for(const t in from)kinds[t]=(kinds[t]||0)+from[t];
    for(let t=0;t<n&&!w.exited;t++){
        if(t%12===0)pad=[1,2,1,2,0,4,8][roll(7)]|(roll(3)?0:128)|(roll(4)?0:64);
        if(t%150===0){                              // set down near some living thing, to see them all
            const list=w.objects.filter(o=>!o.dead&&J.has(o.type)),o=list[roll(Math.max(1,list.length))];
            if(o){w.hero.x=Math.max(24,Math.min(w.cols*16-24,o.x+8+roll(60)-30));w.hero.y=Math.max(24,o.y-roll(30));w.hero.vx=w.hero.vy=0;}
        }
        w.hero.swimming=!!J.water(w,w.hero.x,w.hero.y);
        if(roll(400)===0){const c=(w.viewX>>4)+roll(20),r=(w.viewY>>4)+roll(15);if(c>0&&r>0&&c<w.cols-1&&r<w.rows-3)w.spawn('bomb',c*16+8,r*16+8,{fuse:2});}
        w.step(pad);steps++;
        if(w.hero.dead||w.hero.hp<=0){if(J.revive(w)){hits.ankh=(hits.ankh||0)+1;w.equipment.ankh=true;}}
        const live=w.objects.filter(o=>!o.dead),awake=live.filter(o=>C.has(o.type)&&o.active).length;
        if(awake>20)over20++;
        most.awake=Math.max(most.awake,awake);most.objects=Math.max(most.objects,live.length);most.items=Math.max(most.items,live.filter(o=>!C.has(o.type)&&!o.static).length);
        most.spears=Math.max(most.spears,w.spears?.length||0);most.queue=Math.max(most.queue,w.settling?.length||0);
        most.traps=Math.max(most.traps,w.spearTraps.filter(s=>!s.gone&&s.x>w.viewX-40&&s.x<w.viewX+344&&s.y>w.viewY-24&&s.y<w.viewY+248).length);
        most.fish=Math.max(most.fish,live.filter(o=>o.active&&/piranha|deadFish|jaws/.test(o.type)).length);
        for(const o of live){
            if(![o.x,o.y,o.vx||0,o.vy||0].every(Number.isInteger)){failed++;console.log(`FAIL ${seed}/${level} step ${t}: ${o.type} has a broken number`,o.x,o.y,o.vx,o.vy);return 0;}
            if(!J.has(o.type)&&!C.has(o.type))strange.add(o.type);
        }
        sum=(Math.imul(sum,31)+w.hero.x*7+w.hero.y+live.reduce((a,o)=>(a+o.x*3+o.y*5+(o.status||0))|0,0))|0;
    }
    return sum;
}
const began=process.hrtime.bigint();
for(let s=Number(first);s<Number(first)+Number(count);s++){
    const level=5+s%4;
    try{const a=play(s,level,900);if(s%10===0&&a!==play(s,level,900)){failed++;console.log('FAIL not the same twice: '+s);}}
    catch(e){failed++;console.log(`FAIL seed ${s} level ${level}: ${String(e.stack).split('\n').slice(0,4).join(' | ')}`);if(failed>5)break;}
}
console.log(`${count} levels, ${steps} steps, ${Math.round(Number(process.hrtime.bigint()-began)/1e6)} ms`);
console.log('at the most: '+JSON.stringify(most)+', steps with more than 20 awake: '+over20);
console.log('placed: '+JSON.stringify(kinds));console.log('other things seen: '+[...strange].join(' '));console.log(JSON.stringify(hits));
if(failed){console.log(failed+' failed');process.exitCode=1;}else console.log('all well');
