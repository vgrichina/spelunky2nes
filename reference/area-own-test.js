// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// The rules of the later areas that are ours and not the original's, each just below and at its limit, and switched off (w.original).
// node reference/area-own-test.js
'use strict';
const {createPair}=require('./area-kit'),X=require('./area-olmec'),T=require('./area-temple'),assert=require('node:assert');
const row=(c,n=42)=>'B'+c.repeat(n-2)+'B',key={'#':'brick',B:'border'};
const hall=(rows,level)=>{const {w}=createPair({area:level===16?X:T,seed:3,level,rows,key});w.original=false;w.viewX=0;w.viewY=0;return w;};
let checks=0;const same=(a,b,what)=>{checks++;assert.deepEqual(a,b,what);};
// A ball in a wall, with n others awake or n slots taken: is there a creature, and how many numbers are drawn?
function burst(awake,things,original){
    const rows=[row('B'),...Array.from({length:12},()=>row('.')),row('#'),row('B')],w=hall(rows,16);w.original=original;let rolls=0;const roll=w.roll;w.roll=n=>{rolls++;return roll(n);};
    for(let i=0;i<awake;i++)w.spawn('snake',32+16*i,176,{}).active=true;
    for(let i=0;i<things;i++)w.spawn('rock',40,40,{});
    const kinds=()=>w.objects.filter(o=>!o.dead&&o.category==='creature').length,o=w.spawn('yellowBall',100,200,{vx:0,vy:512}),was=kinds();rolls=0;
    for(let i=0;i<9&&!o.dead;i++)X.ball(o,w);
    assert(o.dead);return [kinds()-was,rolls];
}
same(burst(19,0,false),[1,2],'19 awake');
same(burst(20,0,false),[1,2],'20 awake');
same(burst(20,0,true),[1,2],'20 awake in Classic');
same(burst(3,54,false),[1,2],'seven slots free');
same(burst(3,60,false),[1,2],'last slot free');
same(burst(3,61,false),[0,2],'all slots occupied');
same(burst(3,61,true),[1,2],'Classic has no slot limit');
// Two lords, the hero before both: the second begins when the first has done.
function lords(original){
    const w=hall([row('B'),...Array.from({length:8},()=>row('.')),row('#'),row('B')],14);w.original=original;const a=w.spawn('tombLord',64,112,{}),b=w.spawn('tombLord',112,112,{}),h=w.hero;
    let both=0,most=0,each=[0,0];for(const o of [a,b])Object.assign(o,{status:1,facing:1,counter:0,rest:0});Object.assign(h,{x:250,y:136,invincible:9999});
    for(let t=0;t<160;t++){w.time++;const n=w.objects.length;for(const o of [a,b])T.step(o,w);if(a.status===3&&b.status===3)both++;most=Math.max(most,w.objects.length-n);[a,b].forEach((o,i)=>{if(o.status===3)each[i]++;});}
    return {both:both>0,most,each:each.every(n=>n>0)};
}
same(lords(false),{both:false,most:1,each:true},'one at a time');same(lords(true),{both:true,most:2,each:true},'the original');
// oEnemySight.gml, 4_271 with oCharacter: a look that meets the hero wakes every hawkman less than 100 from him who is not stunned, whoever looked.
{const w=hall([row('B'),...Array.from({length:8},()=>row('.')),row('#'),row('B')],14),h=w.hero;Object.assign(h,{x:300,y:136,half:5,top:8});
const men=[[180,120],[170,120],[310,120],[340,120]].map(([x,y])=>w.spawn('hawkman',x,y,{}));men[3].status=98;const look=w.spawn('sight',230,120,{vx:2560}),all=()=>men.map(o=>o.status);
T.wakes(look,w);same(all(),[0,0,0,98],'a look 60 pixels away');look.x=288;T.wakes(look,w);same(all(),[2,0,2,98],'it meets the hero');}
// Seven traps see him in the same step.
function traps(original){
    const w=hall([row('B'),...Array.from({length:12},()=>row('.')),row('#'),row('B')],14),h=w.hero;w.original=original;Object.assign(h,{x:168,y:104});
    const all=Array.from({length:7},(_,i)=>w.spawn('smashTrap',i<4?128-16*i:216+16*(i-4),96,{extra:0}));for(const o of all){o.counter=0;o.status=0;o.rests=false;}
    // each alone in the hall as the walls see it, all against one hero
    for(const o of all)T.step(o,w);
    return all.filter(o=>o.status===1).length;
}
same(traps(true),7,'the original');same(traps(false),5,'five');
// Which way they look at first is what the level's list says, compiler/things.js; nothing is rolled for it.
{const W=require('./world'),{generate}=require('./gen'),{things}=require('../compiler/things'),n=[0,0];
for(let seed=1;seed<9;seed++)for(let level=5;level<13;level++){
    const list=generate(seed,level).things,w=W.createWorld(level,seed),want=[];
    for(let i=0;i<list.length&&list[i];i+=4){const t=things[list[i]].name;if(/^(frog|fireFrog|zombie|monkey|piranha|ufo)$/.test(t)){want.push(t==='ufo'?list[i+3]:(list[i+3]===1)===(t!=='piranha')?1:-1);n[list[i+3]]++;}}
    same(w.objects.filter(o=>/^(frog|fireFrog|zombie|monkey|piranha|uFO|ufo)$/i.test(o.type)).map(o=>/ufo/i.test(o.type)?o.side:o.facing),want,'sides in level '+level);
}
assert(n[0]>50&&n[1]>50);}
// The psychic waves in world.js, which counts every object's age itself: they live as long as their pictures last (Animation End, event 7_7
// of oPsychicWave.gml and oPsychicWaveP.gml, kills them; image_speed is set in event 0_0): 17 and 25 pictures of 4 steps.
{const W=require('./world'),C=require('./creatures'),I=require('./area-ice'),fs=require('fs'),path=require('path'),orig=path.join(__dirname,'../build/orig');
I.install(C);T.install(C);
for(const [type,object,sprite,level] of [['psychicWave','oPsychicWave','sPsychicWave',9],['psychicWaveP','oPsychicWaveP','sPsychicWaveP',13]]){
    const pictures=fs.readdirSync(path.join(orig,'sprites')).filter(n=>new RegExp('^'+sprite+'-\\d+\\.png$').test(n)).length,speed=Number(/^image_speed = ([\d.]+);/m.exec(fs.readFileSync(path.join(orig,'objects',object+'.gml'),'latin1'))[1]);
    const w=W.createWorld(level,5);for(const o of w.objects)o.dead=true;
    const o=w.spawn(type,w.hero.x+40,w.hero.y-20,{vx:512});let n=0;while(!o.dead&&n<500){w.hero.hp=4;w.hero.dead=false;w.step(0);n++;}
    same(n,pictures/speed,type+' lives for');
}}
console.log(checks+' checks of our own rules passed');
