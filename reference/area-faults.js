// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Plants one fault after the other in area-jungle.js or area-ice.js (in memory) and looks whether the tests see it.
// node reference/area-faults.js [first] [how many]
'use strict';
const {spawnSync}=require('node:child_process'),path=require('node:path');
const T='area-jungle-test.js',L='area-jungle-cells-test.js',J='area-jungle.js',I='area-ice-test.js',N='area-ice-cells-test.js';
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
    ['yeti: walks at 1.25',"o.vx=o.facing*384","o.vx=o.facing*320",I,'yeti'],
    ['yeti: waits 19',"o.counter=20+roll(31);o.vx=0;};","o.counter=19+roll(31);o.vx=0;};",I,'yeti'],
    ['yeti: throws at 5',"h.vx=right?1536:-1536","h.vx=right?1280:-1280",I,'yeti'],
    ['yeti: whip hurts',"else{o.vy=-512;o.vx=side*256;}","else{o.hp--;o.vy=-512;o.vx=side*256;}",I,'yeti, beaten'],
    ['yeti king: yells after 99',"o.vx=0;o.rest=100;","o.vx=0;o.rest=99;",I,'yeti king'],
    ['yeti king: ice 95 pixels away',"within(x-o.x,y-o.y,96)","within(x-o.x,y-o.y,95)",I,'yeti king'],
    ['yeti king: the whip hurts him',"o.hit=10;if(sharp){","o.hit=10;if(sharp||1){",I,'yeti king, beaten'],
    ['yeti king: one gift less',"for(let i=0;i<4;i++){\n            const type=roll(12)","for(let i=0;i<3;i++){\n            const type=roll(12)",I,'yeti king, beaten'],
    ['ufo: the ray one step late',"if(o.anim===32)laser","if(o.anim===33)laser",I,'ufo'],
    ['ufo: turns at 63',"drift(64)","drift(63)",I,'ufo'],
    ['ufo: an alien every time',"if(w.roll(3)===0)w.spawn('alienEject'","if(w.roll(3)<=1)w.spawn('alienEject'",I,'ufo, beaten'],
    ['ray: up to 4.5',"if(o.vy>1024)o.vy=0","if(o.vy>1152)o.vy=0",I,'ufo'],
    ['ray: takes 2',"thrown(l,3,20)","thrown(l,2,20)",I,'ufo'],
    ['alien: a rest of 21',"o.status=Y.IDLE;o.counter=20+roll(31);o.vx=0;}\n    }\n}\nfunction eject","o.status=Y.IDLE;o.counter=21+roll(31);o.vx=0;}\n    }\n}\nfunction eject",I,'alien'],
    ['ejected: falls at 1.5',"o.vx=0;o.vy=512;","o.vx=0;o.vy=384;",I,'ejected'],
    ['boss: waves every 99 steps',"o.rest=100;    // it takes","o.rest=99;    // it takes",I,'boss'],
    ['boss: sees at 97',"A.heroBox(h)),96)","A.heroBox(h)),97)",I,'boss'],
    ['wave: 1.5 pixels',"glide(o,2*x,2*y)","glide(o,x+(x>>1),y+(y>>1))",I,'boss'],
    ['wave: kills damsels only by 2',"p.hp-=3;p.vx=-256","p.hp-=2;p.vx=-256",N,'wave'],
    ['thin ice: melts by 1',"t.left-=2;\n    }\n    const y=h.y+8","t.left-=1;\n    }\n    const y=h.y+8",N,'cells'],
    ['thin ice: one pixel too high',"y:y-1,w:17,h:3","y:y-2,w:17,h:4",N,'cells'],
    ['platform: holds 21 steps',"left:20});","left:21});",N,'cells'],
    ['platform: at most 10',"Math.min(2816,","Math.min(2560,",N,'cells'],
    ['platform: leaves the hero behind',"if(free())h.y++;","",N,'cells'],
    ['spring: throws at 15',"h.vy=-4096;s.counter","h.vy=-3840;s.counter",N,'cells'],
    ['spring: rests 9',"h.vy=-4096;s.counter=10","h.vy=-4096;s.counter=9",N,'cells'],
    ['frozen caveman: wakes in 199',"status:98,counter:200","status:98,counter:199",N,'cells blown'],
    ['ice block: gravity 1',"Math.min(2048,o.vy+154)","Math.min(2048,o.vy+256)",N,'cells blown'],
    ['barrier: lights bombs for 5',"p.fuse=4+w.roll(5)","p.fuse=4+w.roll(6)",N,'barrier'],
    ['barrier: emitter breaks at 3',"Math.abs(p.vx)>512||","Math.abs(p.vx)>768||",N,'barrier'],
];
const from=Number(process.argv[2]||0),n=Number(process.argv[3]||faults.length);let missed=0;
for(const [name,a,b,test,arg] of faults.slice(from,from+n)){
    const r=spawnSync(process.execPath,[path.join(__dirname,test),arg,...(test===T||test===I?['30']:test===N?['40']:[])],{env:{...process.env,FAULT:JSON.stringify([test===I||test===N?'area-ice.js':J,a,b])},encoding:'utf8'});
    const line=(r.stdout+r.stderr).split('\n').find(l=>/^FAIL/.test(l)),broken=/hook: its place|Error:/.test(r.stderr)&&!line;
    if(!line)missed++;
    console.log(`${line?'found ':broken?'BROKEN':'MISSED'} ${name}: ${(line||r.stderr.slice(0,200)).slice(0,150)}`);
}
console.log(missed?missed+' not found':'all found');process.exitCode=missed?1:0;
