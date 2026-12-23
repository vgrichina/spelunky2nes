// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Whole levels of the temple in world.js with the hooks of area-kit.js, the real hero in them: does all run, how many are awake.
// The levels come from gen.js; every third is the City of Gold.
// node reference/area-temple-play-test.js [levels] [first]
'use strict';
const kit=require('./area-kit'),X=require('./area-temple'),C=require('./creatures'),W=require('./world'),{KIND,kinds}=require('../compiler/kinds');
X.install(C);
const [,,count='60',first='1']=process.argv;
const most={},ended={},seen={},placed={},did={},flags={},awakes=[];let steps=0,failed=0;
const done=(n,k=1)=>{did[n]=(did[n]||0)+k;};
const MINE=/^(magma|fly|psychicWaveP|sight)$/;
function play(seed,n,lifted=false){
    const level=13+(seed>>1)%3,w=W.createWorld(level,seed,{state:{cityOfGold:seed%3===0}}),roll=kit.rng(seed+99,level),{cols,rows}=w;
    Object.assign(w,{bombs:20,ropes:20,money:3000});w.hero.hp=4;
    X.setUp(w);if(lifted)for(const o of w.objects)X.lift(o,w);            // the traps as blocks from the start, as in the original
    for(const o of w.objects)placed[o.type]=(placed[o.type]||0)+1;
    for(const [k,v] of Object.entries(w.flags))if(v)flags[k]=(flags[k]||0)+1;
    let pad=0,sum=0,idol=false;const met=new Set();
    if(seed%2&&w.kind.includes(KIND.goldDoor)){w.equipment.crown=seed%4<2;}
    if(roll(2)){const q=w.spawn('sceptre',w.hero.x,w.hero.y,{category:'item',held:true});if(w.held)w.drop(0,0);w.held=q;}
    for(let t=0;t<n&&!w.exited;t++){
        if(t%12===0)pad=[1,2,1,2,0,4,8][roll(7)]|(roll(3)?0:128)|(roll(3)?0:64);
        if(t%150===0){
            const list=w.objects.filter(o=>!o.dead&&X.has(o.type)&&!MINE.test(o.type)||o.type==='goldIdol'&&!idol),o=list[roll(Math.max(1,list.length))],h=w.hero;
            const gate=w.held?.type==='sceptre'&&w.goldDoor>=0&&roll(3)===0;
            if(gate){h.x=(w.goldDoor%cols)*16+8;h.y=((w.goldDoor/cols)|0)*16+8;h.vx=h.vy=0;}
            else if(o)for(let k=0;k<60;k++){                // beside it, in the air
                const x=Math.max(24,Math.min(cols*16-24,o.x+8+roll(100)-50)),y=Math.max(24,o.y+8-roll(40)+roll(12));
                if(!w.map.hit(x-6,y-8,12,16)){h.x=x;h.y=y;h.vx=h.vy=0;break;}
            }
            if(o?.type==='goldIdol'&&!gate){             // he takes it: the ceiling comes down
                idol=true;if(w.held)w.drop(0,0);h.x=o.x;h.y=o.y;w.step(4);w.step(68);if(o.held)done('idol taken');if(w.objects.some(q=>q.type==='ceilingTrap'))done('ceiling came down');
            }
        }
        if(roll(300)===0){const c=(w.viewX>>4)+roll(20),r=(w.viewY>>4)+roll(15);if(c>0&&r>0&&c<cols-1&&r<rows-2)w.spawn('bomb',c*16+8,r*16+8,{fuse:2});}
        const cells=w.objects.filter(o=>o.rests&&!o.dead);
        const lava=w.hasLava&&X.inLava(w,w.hero.x,w.hero.y+6,1,1);
        w.step(pad);steps++;
        for(const o of cells)if(!o.rests)done(`trap left its cell${o.dead?', broken':''}${o.below?', behind it '+kinds[o.below].name:''}`);
        if(w.kind.reduce((n,k)=>n+(k===KIND.smashTrap),0)!==w.objects.filter(o=>o.rests&&!o.dead).length){failed++;console.log(`FAIL ${seed} step ${t}: cells of traps without a trap`);return 0;}
        if(w.hero.dead||w.hero.hp<=0){done(lava?'burnt in the lava':'died');w.hero.dead=false;w.hero.hp=4;w.hero.stunned=false;w.hero.bounced=false;if(lava)w.hero.y=Math.max(24,w.hero.y-64);}
        const live=w.objects.filter(o=>!o.dead),num=f=>live.filter(f).length,awake=num(o=>C.has(o.type)&&o.category==='creature'&&o.active);
        awakes[awake]=(awakes[awake]||0)+1;
        const inView=o=>o.x>w.viewX-16&&o.x<w.viewX+256&&o.y>w.viewY-16&&o.y<w.viewY+240;
        for(const [k,v] of Object.entries({awake,objects:live.length,items:num(o=>!C.has(o.type)&&!o.static&&!o.buried&&!X.has(o.type)),view:num(o=>o.category==='creature'&&inView(o)),magma:num(o=>o.type==='magma'),magmaMen:num(o=>o.type==='magmaMan'),
            flies:num(o=>o.type==='fly'),blocks:num(o=>o.category==='solid'),smashing:num(o=>/^smash/.test(o.type)&&o.status===1),spurts:w.spurts.length,flames:w.burns.length,waves:num(o=>o.type==='psychicWaveP')}))most[k]=Math.max(most[k]||0,v);
        for(const o of live){
            if(![o.x,o.y,o.vx||0,o.vy||0,o.fx||0,o.fy||0].every(Number.isInteger)){failed++;console.log(`FAIL ${seed} step ${t}: ${o.type} has a broken number`,o.x,o.y,o.vx,o.vy);return 0;}
            if(X.has(o.type)&&!met.has(o.id)){met.add(o.id);seen[o.type]=(seen[o.type]||0)+1;}
        }
        sum=(Math.imul(sum,31)+w.hero.x*7+w.hero.y+live.reduce((a,o)=>o.type==='hiddenCell'?a:(a+o.x*3+o.y*5+(o.status||0))|0,0))|0;
    }
    if(w.goldExit)done('gold door opened');
    if(w.exited)done(w.state.cityOfGold&&!w.flags.cityOfGold?'left for the City of Gold':'left by the exit');
    return sum;
}
const began=Date.now();
for(let s=Number(first);s<Number(first)+Number(count);s++){
    try{const a=play(s,900);if(s%2===0&&a!==play(s,900,true)){failed++;console.log('FAIL not the same with the traps as blocks: '+s);}}
    catch(e){failed++;console.log(`FAIL seed ${s}: ${String(e.stack).split('\n').slice(0,4).join(' | ')}`);if(failed>5)break;}
}
console.log(`${count} levels, ${steps} steps, ${Date.now()-began} ms`);
console.log('at the most: '+JSON.stringify(most)+', steps with more than 20 awake: '+awakes.slice(21).reduce((a,b)=>a+(b||0),0));
console.log('levels with: '+JSON.stringify(flags));console.log('placed: '+JSON.stringify(placed));console.log('seen: '+JSON.stringify(seen));console.log('happened: '+JSON.stringify(did));
if(failed){console.log(failed+' failed');process.exitCode=1;}else console.log('all well');
