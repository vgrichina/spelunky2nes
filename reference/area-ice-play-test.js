// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Whole levels of ice in world.js with the hooks of area-kit.js, the real hero in them: does all run, how many are awake.
// The levels come from gen.js: moai, alien ship and yeti lair with them.
// node reference/area-ice-play-test.js [levels] [first]
'use strict';
const kit=require('./area-kit'),Z=require('./area-ice'),C=require('./creatures'),W=require('./world'),{KIND}=require('../compiler/kinds');
Z.install(C);
const [,,count='60',first='1']=process.argv,COLS=42,ROWS=38;let exits=0,crowns=0;
const most={awake:0,objects:0,items:0,buried:0,blocks:0,thin:0,falling:0,shots:0,view:0,springs:0,platforms:0},ended={},seen={},placed={},flags={};let steps=0,failed=0,over20=0;
// Seeds in turn: 1 any level, 2 the moai still to come, 0 mostly alien ship and yeti lair.
function play(seed,n){
    const level=9+(seed>>1)%4,w=W.createWorld(level,seed,{state:{madeMoai:seed%3!==2},progress:undefined}),roll=kit.rng(seed+99,level);
    Object.assign(w,{bombs:20,ropes:20,money:3000});w.hero.hp=4;
    for(const o of w.objects)placed[o.type]=(placed[o.type]||0)+1;
    for(const [k,v] of Object.entries(w.flags))if(v)flags[k]=(flags[k]||0)+1;
    w.equipment.ankh=true;let pad=0,sum=0;const met=new Set();
    for(let t=0;t<n&&!w.exited;t++){
        if(t%12===0)pad=[1,2,1,2,0,4,8][roll(7)]|(roll(3)?0:128)|(roll(4)?0:64);
        if(t%150===0||w.hero.y>ROWS*16-40){
            const list=w.objects.filter(o=>!o.dead&&(Z.has(o.type))),o=list[roll(Math.max(1,list.length))];
            if(o){w.hero.x=Math.max(24,Math.min(COLS*16-24,o.x+8+roll(60)-30));w.hero.y=Math.max(24,o.y-roll(30));w.hero.vx=w.hero.vy=0;}
        }
        if(roll(300)===0){const c=(w.viewX>>4)+roll(20),r=(w.viewY>>4)+roll(15);if(c>0&&r>0&&c<COLS-1&&r<ROWS-3)w.spawn('bomb',c*16+8,r*16+8,{fuse:2});}
        w.step(pad);steps++;
        if(w.hero.dead||w.hero.hp<=0){const moai=w.kind.includes(Z.K.moaiInside);if(Z.revive(w)){ended[moai?'ankh in the moai':'ankh']=(ended[moai?'ankh in the moai':'ankh']||0)+1;w.equipment.ankh=true;if(moai){inside(w,seed);return sum;}}}
        if(w.paused||w.hero.dead){w.hero.dead=false;w.hero.hp=4;w.hero.stunned=false;}
        const live=w.objects.filter(o=>!o.dead),awake=live.filter(o=>C.has(o.type)&&o.category==='creature'&&o.active).length,num=f=>live.filter(f).length;
        if(awake>20)over20++;
        for(const [k,v] of Object.entries({awake,objects:live.length,items:num(o=>!C.has(o.type)&&!o.static&&!o.buried&&!Z.has(o.type)),buried:num(o=>o.buried),blocks:num(o=>o.type==='iceBlock'),falling:num(o=>o.type==='darkFall'),thin:w.thin?.length||0,view:num(o=>o.category==='creature'&&o.x>w.viewX-16&&o.x<w.viewX+256&&o.y>w.viewY-16&&o.y<w.viewY+240),springs:w.springs?.length||0,platforms:w.falls?.length||0,shots:num(o=>/laser|psychicWave|ufoCrash|alienEject|sight/.test(o.type))}))most[k]=Math.max(most[k],v);
        for(const o of live){
            if(![o.x,o.y,o.vx||0,o.vy||0,o.fx||0,o.fy||0].every(Number.isInteger)){failed++;console.log(`FAIL ${seed} step ${t}: ${o.type} has a broken number`,o.x,o.y,o.vx,o.vy);return 0;}
            if(Z.has(o.type)&&!met.has(o.id)){met.add(o.id);seen[o.type]=(seen[o.type]||0)+1;}
        }
        sum=(Math.imul(sum,31)+w.hero.x*7+w.hero.y+live.reduce((a,o)=>(a+o.x*3+o.y*5+(o.status||0))|0,0))|0;
    }
    return sum;
}
// Opened by the ankh: he falls through the thin ice, takes the crown and walks out of the exit in there.
function inside(w,seed){
    const at=[w.hero.x,w.hero.y];w.hero.vx=w.hero.vy=0;
    for(let t=0;t<400&&!w.exited;t++)w.step(t%8<4?0:!w.equipment.crown&&t<200?68:8);
    if(w.exited){exits++;crowns+=w.equipment.crown?1:0;}else{failed++;console.log('FAIL no way out of the moai',seed,at,w.hero.x,w.hero.y,w.hero.hp,w.moaiExit);}
}
const began=Date.now();
for(let s=Number(first);s<Number(first)+Number(count);s++){
    try{const a=play(s,900);if(s%10===0&&a!==play(s,900)){failed++;console.log('FAIL not the same twice: '+s);}}
    catch(e){failed++;console.log(`FAIL seed ${s}: ${String(e.stack).split('\n').slice(0,4).join(' | ')}`);if(failed>5)break;}
}
console.log(`${count} levels, ${steps} steps, ${Date.now()-began} ms`);
console.log('at the most: '+JSON.stringify(most)+', steps with more than 20 awake: '+over20);
console.log('levels with: '+JSON.stringify(flags));console.log('placed: '+JSON.stringify(placed));console.log('seen: '+JSON.stringify(seen));console.log(JSON.stringify(ended),"out of the moai: "+exits+", with the crown: "+crowns);
if(failed){console.log(failed+' failed');process.exitCode=1;}else console.log('all well');
