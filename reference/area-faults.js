// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Plants one fault after the other in area-jungle.js (in memory) and looks whether the tests see it.
// node reference/area-faults.js [first] [how many]
'use strict';
const {spawnSync}=require('node:child_process'),path=require('node:path');
const T='area-jungle-test.js',L='area-jungle-cells-test.js',J='area-jungle.js';
const faults=[
    ['frog: the wait is one roll too short',"o.counter=zombie?40+w.roll(61):10+w.roll(31)","o.counter=zombie?40+w.roll(61):10+w.roll(30)",T,'frog'],
    ['frog: jumps from 63 pixels',"close=near(o,h,64)","close=near(o,h,63)",T,'frog'],
    ['frog: gravity 50 for 51',"const g=common(o,w,51),c=move(o,w);","const g=common(o,w,50),c=move(o,w);",T,'frog'],
    ['zombie: a jump of 2 for 1',"low?1+w.roll(2)","low?2+w.roll(2)",T,'zombie'],
    ['monkey: steals before the money is looked at',"w.money>=n&&roll(10)<8","roll(10)<8&&w.money>=n",T,'monkey'],
    ['monkey: a chance of 9 in 10',"roll(10)<8","roll(10)<9",T,'thief'],
    ['monkey: vine to the bottom one pixel off',"o.up?0:22","o.up?0:23",T,'monkey'],
    ['man trap: hit by the machete once',"source==='machete'?amount*2:amount","amount",T,'man trap'],
    ['man trap: sleeps 399',"o.counter=400","o.counter=399",T,'man trap'],
    ['man trap: eats 9 pixels away',"meets(o,h)&&Math.abs(h.x-o.x-8)<=8","meets(o,h)&&Math.abs(h.x-o.x-8)<=9",T,'man trap'],
    ['vampire: flies at 1.5',"o.vx=x*2;o.vy=y*2","o.vx=x+(x>>1);o.vy=y+(y>>1)",T,'vampire'],
    ['vampire: no weakness to arrows',"o.type==='vampire')o.hp-=3","o.type==='vampire')o.hp-=2",T,'vampire, beaten'],
    ['vampire: sees at 95',"if(dist(96))o.status=V.ATTACK","if(dist(95))o.status=V.ATTACK",T,'vampire'],
    ['piranha: hunts at 89',"prey=h.swimming&&within(dx,dy,90)","prey=h.swimming&&within(dx,dy,89)",T,'piranha'],
    ['piranha: bites every 9 steps',"o.bite=10","o.bite=9",T,'piranha at'],
    ['piranha: takes the farthest',"if(d<least){least=d;best=p;}}\n        if(best","if(d>=0){least=d;best=p;}}\n        if(best",T,'piranha at'],
    ['mega mouth: turns in 5 pictures',"if(++o.anim<12)return","if(++o.anim<10)return",T,'mega'],
    ['spears: deadly one step later',"spearAge(s,w)>=20","spearAge(s,w)>=21",T,'zombie, spear'],
    ['spears: rest 49',"t.rest=50","t.rest=49",T,'zombie, spear'],
    ['spears: the hero loses 3',"h.hp-=4","h.hp-=3",T,'zombie, spear'],
    ['spears: things do not set them off',"b=block&&own(block,0,0)","b=false",T,'frog and'],
    ['water: only the sides leak',"[i-1,i+1,i+w.cols].some","[i-1,i+1].some",L,'60'],
    ['water: nothing left behind a wet wall',"DRY[k]?K.water:KIND.empty","KIND.empty",L,'60'],
    ['trees: a branch needs both sides',"l===K.tree||r===K.tree","l===K.tree&&r===K.tree",L,'60'],
    ['graves: hang in the air',"if(k===K.tree||solidKind(k,'grave'))return","if(solidKind(k,'grave'))return true;if(k===K.tree)return",L,'60'],
    ['trap blocks: from 41',"40-Math.abs(x-x0+8)","41-Math.abs(x-x0+8)",L,'5'],
    ['trap blocks: within 80',"heroBox(h)),90))","heroBox(h)),80))",L,'5'],
    ['ankh: 50 steps of safety',"h.invincible=60","h.invincible=50",L,'5'],
];
const from=Number(process.argv[2]||0),n=Number(process.argv[3]||faults.length);let missed=0;
for(const [name,a,b,test,arg] of faults.slice(from,from+n)){
    const r=spawnSync(process.execPath,[path.join(__dirname,test),arg,...(test===T?['30']:[])],{env:{...process.env,FAULT:JSON.stringify([J,a,b])},encoding:'utf8'});
    const line=(r.stdout+r.stderr).split('\n').find(l=>/^FAIL/.test(l)),broken=/hook: its place|Error:/.test(r.stderr)&&!line;
    if(!line)missed++;
    console.log(`${line?'found ':broken?'BROKEN':'MISSED'} ${name}: ${(line||r.stderr.slice(0,200)).slice(0,150)}`);
}
console.log(missed?missed+' not found':'all found');process.exitCode=missed?1:0;
