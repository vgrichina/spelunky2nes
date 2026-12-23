// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Whole levels of ice in world.js with the hooks of area-kit.js, the real hero in them: does all run, how many are awake.
// The generator does not make these levels yet: they are drawn here, with the original's kinds and odds but not its rooms.
// node reference/area-ice-play-test.js [levels] [first]
'use strict';
const kit=require('./area-kit'),Z=require('./area-ice'),C=require('./creatures'),W=require('./world'),{KIND}=require('../compiler/kinds');
Z.install(C);
const [,,count='60',first='1']=process.argv,COLS=42,ROWS=38;
const most={awake:0,objects:0,items:0,blocks:0,thin:0,falling:0,shots:0},ended={},seen={};let steps=0,failed=0,over20=0;
function make(seed){
    const roll=kit.rng(seed*53+1,9),kind=new Uint8Array(COLS*ROWS),look=new Uint8Array(kind.length),at=(c,r)=>r*COLS+c,lair=seed%3===0,put=[];
    for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)if(!c||c===COLS-1||!r)kind[at(c,r)]=KIND.border;
    for(let r=3;r<ROWS-4;r+=1+roll(3))for(let c=1;c<COLS-1;c+=1+roll(7)){
        const l=2+roll(7),d=roll(10),k=d===0?'thinIce':d===1?'darkFall':null;
        for(let i=c;i<Math.min(COLS-1,c+l);i++)kind[at(i,r)]=KIND[k||(roll(lair?6:10)<(lair?5:1)?roll(80)?'ice':'iceMan':'brick')];
        c+=l;
    }
    for(let c=1;c<COLS-1;c++)kind[at(c,ROWS-5)]=roll(8)?KIND.brick:KIND.empty;
    const solid=(c,r)=>[KIND.brick,KIND.ice,KIND.iceMan].includes(kind[at(c,r)]),free=(c,r)=>!kind[at(c,r)];
    for(let r=2;r<ROWS-4;r++)for(let c=1;c<COLS-1;c++)if(free(c,r)&&solid(c,r+1)){
        if(roll(20)===0)kind[at(c,r)]=KIND.spikes;
        else if(kind[at(c,r+1)]===KIND.brick&&roll(10)===0)kind[at(c,r)]=KIND.spring;
        else if(roll(20)===0)put.push(['yeti',c*16,r*16]);
        else if(roll(lair?90:30)===0)put.push(['uFO',c*16,r*16-32]);
        else if(roll(40)===0)put.push(['alien',c*16,r*16]);
        else if(roll(25)===0)put.push([['rock','crate','jar','damsel','caveman'][roll(5)],c*16+8,r*16+8]);
    }
    const big=(type)=>{for(let n=0;n<900;n++){const c=2+roll(COLS-5),r=2+roll(ROWS-9);if([0,1].every(i=>free(c+i,r)&&free(c+i,r+1)&&solid(c+i,r+2))){put.push([type,c*16,r*16]);return [c,r];}}};
    if(lair)big('yetiKing');
    else if(seed%3===1){big('alienBoss');const p=big('none');put.pop();if(p){const [c,r]=p;kind[at(c,r-1)]=KIND.brick;for(let i=0;i<4;i++)kind[at(c,r+i)]=0;put.push(['barrierEmitter',c*16,r*16]);}}
    else{const c=5+roll(30),r=8+roll(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)kind[at(c+i,r+j)]=i===0||i===3?KIND.moai:j===0?KIND.moai:KIND.moaiInside;}
    return {map:{cols:COLS,rows:ROWS,kind,look,things:Uint8Array.of(0),path:Array.from({length:4},()=>Array(4).fill(0)),start:{col:3,row:1}},put};
}
function play(seed,n){
    const {map,put}=make(seed),level=9+seed%4,w=W.createWorld(level,seed,{map,progress:{hp:4,bombs:20,ropes:20,money:3000,equipment:{ankh:true}}}),roll=kit.rng(seed+99,level);
    for(const [t,x,y] of put){w.spawn(t,x,y);seen[t]=(seen[t]||0)+1;}
    w.equipment.ankh=true;let pad=0,sum=0;
    for(let t=0;t<n&&!w.exited;t++){
        if(t%12===0)pad=[1,2,1,2,0,4,8][roll(7)]|(roll(3)?0:128)|(roll(4)?0:64);
        if(t%150===0||w.hero.y>ROWS*16-40){
            const list=w.objects.filter(o=>!o.dead&&(Z.has(o.type))),o=list[roll(Math.max(1,list.length))];
            if(o){w.hero.x=Math.max(24,Math.min(COLS*16-24,o.x+8+roll(60)-30));w.hero.y=Math.max(24,o.y-roll(30));w.hero.vx=w.hero.vy=0;}
        }
        if(roll(300)===0){const c=(w.viewX>>4)+roll(20),r=(w.viewY>>4)+roll(15);if(c>0&&r>0&&c<COLS-1&&r<ROWS-3)w.spawn('bomb',c*16+8,r*16+8,{fuse:2});}
        w.step(pad);steps++;
        if(w.hero.dead||w.hero.hp<=0){const moai=w.kind.includes(Z.K.moaiInside);if(Z.revive(w)){ended[moai?'ankh in the moai':'ankh']=(ended[moai?'ankh in the moai':'ankh']||0)+1;w.equipment.ankh=true;if(moai&&w.map.hit(w.hero.x-4,w.hero.y-4,8,8)){failed++;console.log('FAIL in the wall of the moai',seed,t);}}}
        if(w.paused||w.hero.dead){w.hero.dead=false;w.hero.hp=4;w.hero.stunned=false;}
        const live=w.objects.filter(o=>!o.dead),awake=live.filter(o=>C.has(o.type)&&o.category==='creature'&&o.active).length,num=f=>live.filter(f).length;
        if(awake>20)over20++;
        for(const [k,v] of Object.entries({awake,objects:live.length,items:num(o=>!C.has(o.type)&&!o.static),blocks:num(o=>o.type==='iceBlock'),falling:num(o=>o.type==='darkFall'),thin:w.thin?.length||0,shots:num(o=>/laser|psychicWave|uFOCrash|alienEject|sight/.test(o.type))}))most[k]=Math.max(most[k],v);
        for(const o of live){
            if(![o.x,o.y,o.vx||0,o.vy||0,o.fx||0,o.fy||0].every(Number.isInteger)){failed++;console.log(`FAIL ${seed} step ${t}: ${o.type} has a broken number`,o.x,o.y,o.vx,o.vy);return 0;}
            if(!seen[o.type]&&Z.has(o.type))seen[o.type]=1;
        }
        sum=(Math.imul(sum,31)+w.hero.x*7+w.hero.y+live.reduce((a,o)=>(a+o.x*3+o.y*5+(o.status||0))|0,0))|0;
    }
    return sum;
}
const began=Date.now();
for(let s=Number(first);s<Number(first)+Number(count);s++){
    try{const a=play(s,900);if(s%10===0&&a!==play(s,900)){failed++;console.log('FAIL not the same twice: '+s);}}
    catch(e){failed++;console.log(`FAIL seed ${s}: ${String(e.stack).split('\n').slice(0,4).join(' | ')}`);if(failed>5)break;}
}
console.log(`${count} levels, ${steps} steps, ${Date.now()-began} ms`);
console.log('at the most: '+JSON.stringify(most)+', steps with more than 20 awake: '+over20);
console.log('seen: '+JSON.stringify(seen));console.log(JSON.stringify(ended));
if(failed){console.log(failed+' failed');process.exitCode=1;}else console.log('all well');
