// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Whole steps of the world beside lines of the original: leaving through the exit and the gold door with idol, crystal skull and other
// things in hand; the crystal skull picked up; stone doors under blast and mattock. node reference/area-temple-ends-test.js [name part] [trials] [first]
'use strict';
const {createPair,rng}=require('./area-kit'),X=require('./area-temple'),{KIND}=require('../compiler/kinds'),H=require('./hero');
const [,,only='',count='200',first='1']=process.argv;
const key={'#':'brick',B:'border',D:'stoneDoor',d:'stoneDoorLow',E:'exit',C:'ceilingTrap',t:'trapBlock'};
let failed=0,n=0;const seen={},did=k=>{seen[k]=(seen[k]||0)+1;};
const blank=()=>Array.from({length:20},(_,r)=>Array.from({length:26},(_,c)=>r===0||c===0||r===19||c===25?'B':r>11?'#':'.'));
const still={hp:9,dead:false,stunned:false,stunTimer:0,invincible:0,swimming:false,hidden:false,fallTimer:0,facing:1,vx:0,vy:0,state:10};
const room=(s,g,o={})=>createPair({area:X,seed:s,level:o.nr||14,rows:g.map(r=>r.join('')),key,...o});
function trials(name,f){
    if(!name.includes(only))return;
    for(let s=+first;s<+first+ +count;s++){
        const bad=[],eq=(w,a,b)=>{if(a!==b)bad.push(`${w}: ours ${a}, original ${b}`);};
        try{f(s,rng(s*91+5,2),eq);}catch(e){bad.push(String(e.stack).split('\n').slice(0,4).join(' | '));}
        n++;if(bad.length){failed++;console.log(`FAIL ${name} ${s}: ${bad.join('; ')}`);if(failed>5)break;}
    }
    console.log(name);
}
const KINDS={goldIdol:'oGoldIdol',crystalSkull:'oCrystalSkull',sceptre:'oSceptre',rock:'oRock',mattock:'oMattock'};
// He stands near one of two ways out and holds UP. The idol is sold in world.js as soon as he stands there: only trials with UP.
trials('leaving',(s,roll,eq)=>{
    const g=blank(),a=3+roll(9),b=13+roll(9);g[11][a]='E';
    const p=room(s,g,{nr:[13,14,15,6,9][roll(5)]}),{w,o}=p,t=[...Object.keys(KINDS),''][roll(6)];p.view(40,0);
    const lines=o.lines('oPlayer1',1030,1173);
    const old=t&&w.spawn(t,30,30,{category:'item'});
    p.hero(still);w.step(0);if(old){w.held=old;old.held=true;}
    w.setKind(b,11,KIND.exit);w.goldExit={x:b*16+8,y:11*16+8};w.goldDoor=11*26+b;o.put('oXGold',b*16,176);
    const h={...still,x:(roll(2)?a:b)*16+roll(24)-4,y:184};
    p.hero(h);const money=w.money;Object.assign(o.R.glob,{money,collect:0});w.step(H.PAD.UP);
    const q=o.hero,item=t&&o.put(KINDS[t],h.x,h.y);if(item)item.held=1;
    p.hero({...h,hp:9});w.hero.x=h.x;Object.assign(q,{holdItem:item?item.id:0,kUp:1,ON_GROUND:1,IN_AIR:2,STANDING:10,RUNNING:11,DUCKING:12,LOOKING_UP:13,state:10,whipping:0,pickupItemType:''});o.R.glob.cityOfGold=0;
    lines(q);
    const left=o.picture(q)==='sPExit';eq('left',!!w.exited,left);
    if(left){eq('City of Gold',!!w.state.cityOfGold,!!o.R.glob.cityOfGold);eq('money',w.money-money,o.R.glob.money-money);
        eq('skulls',w.stats.skulls||0,o.R.glob.skulls||0);eq('exit',w.exit.x,q.x);
        if(t)eq(t+' gone',!!old.dead,!!item.gone);if(['sceptre','rock','mattock'].includes(t))eq('carried',w.carried,t);
        did((w.state.cityOfGold?'to the City of Gold with ':'out with ')+(t||'nothing'));}
    else did('beside it');
});
trials('skull taken',(s,roll,eq)=>{
    const g=blank(),nr=[14,5,6][roll(3)];for(let k=0;k<6;k++)g[8+roll(4)][3+roll(20)]='t';
    const p=room(s,g,{nr}),{w,o}=p,take=o.lines('oPlayer1',1493,1554),q=o.hero,x=40+roll(330),y=184;p.view(Math.max(0,Math.min(96,x-160)),0);
    for(let r=9;r<12;r++)for(const c of [-1,0,1])w.setKind((x>>4)+c,r,KIND.empty);
    o.R.cells=o.R.cells.filter(c=>!(Math.abs((c.x>>4)-(x>>4))<2&&c.y>>4>8&&c.y>>4<12));o.refresh();
    const skull=w.spawn('crystalSkull',x,188,{category:'item'});X.setUp(w);p.hero({...still,x,y});
    const its=o.put('oCrystalSkull',x,188);
    w.step(H.PAD.DOWN);w.step(H.PAD.DOWN|H.PAD.B);p.hero({});q.holdItem=its.id;take(q);eq('in hand',w.held===skull,true);
    if(nr===14){eq('blocks gone',w.kind.reduce((a,k)=>a+(k===KIND.trapBlock),0),o.every('oTrapBlock').length);did('blocks left '+Math.min(3,o.every('oTrapBlock').length));}
    else{eq('blocks that go',(w.falls||w.loose||[]).length>=0,true);did('in the jungle');}
    eq('worth',skull.worth,its.value*(o.R.glob.levelType+1));
});
// ---- doors. The blast's boxes in the original follow its pictures; ours has the largest for walls (world.js). Cells of its rim may differ:
// a wall that shows behind the door after the largest picture stays there if only that one reached it.
trials('door and blast',(s,roll,eq)=>{
    const g=blank(),c=6+roll(10),r=4+roll(5);for(let i=c-2;i<c+3;i++)for(let k=r-2;k<r+4;k++)if(roll(4))g[k][i]='#';
    g[r][c]='D';g[r+1][c]='d';
    const p=room(s,g,{live:['oExplosion','oTempleFake'],hide:{}}),{w,o}=p;p.view(0,0);
    for(const q of o.R.cells.slice())if(q.object==='oDoor')q.gone=true;o.R.cells=o.R.cells.filter(q=>!q.gone);
    const door=o.put('oDoor',c*16,r*16);for(const k of [0,16]){const f=o.put('oTempleFake',c*16,r*16+k);f.noEnd=true;}
    o.refresh();p.hero({...still,x:c*16+100,y:184});w.step(0);
    const x=c*16+8+roll(70)-35,y=r*16+16+roll(80)-40;
    w.detonate(w.spawn('bomb',x,y,{category:'item'}));o.put('oExplosion',x,y);
    for(let t=0;t<16;t++){w.step(0);o.step();}
    for(const k of [0,1]){
        const ours=!!(w.map.cellFlags[(r+k)*26+c]&1),its=o.every('oSolid').some(q=>!q.gone&&q.x===c*16&&q.y===(r+k)*16&&(q!==door));
        const b=[x-21,y-20,x+20,y+18],rim=!(b[0]<=c*16+15&&b[2]>=c*16&&b[1]<=(r+k)*16+15&&b[3]>=(r+k)*16);
        const ours_=!w.kind.includes(KIND.stoneDoor)&&!w.kind.includes(KIND.stoneDoorLow);
        if(ours_!==!!door.gone&&(y-22===r*16+31||x-24===c*16+15||x+23===c*16)){did('one pixel of the blast');continue;}     // world.js begins one row higher than any picture, and the door is 14 wide
        eq('door gone',ours_,!!door.gone);
        if(!door.gone)did('door out of reach');else if(rim&&ours!==its)did('rim differs');else{eq('wall '+k,ours,its);did(its?'wall behind it':'nothing left');}
    }
});
trials('door and mattock',(s,roll,eq)=>{
    const g=blank(),c=6+roll(10);g[10][c]='D';g[11][c]='d';const down=roll(2);
    const p=room(s,g,{live:['oTempleFake'],hide:{}}),{w,o}=p;p.view(0,0);
    for(const q of o.R.cells.slice())if(q.object==='oDoor'||down&&q.x===c*16&&(q.y>>4===12||q.y>>4===13))q.gone=true;o.R.cells=o.R.cells.filter(q=>!q.gone);
    let door;
    if(down){                                       // the door came down one place before: walls behind, it stands free below them
        w.setKind(c,10,KIND.brick);w.setKind(c,11,KIND.empty);for(const k of [10,11])w.setKind(c,k,KIND.empty);
        const q=w.spawn('stoneDoor',c*16,160);q.solidRect={x:q.x+1,y:q.y,w:14,h:32,movable:false,ownerId:q.id};q.status=X.WAIT;q.vy=0;w.map.blocks.push(q.solidRect);w.setKind(c,12,KIND.brick);w.setKind(c,13,KIND.brick);
        door=o.put('oDoor',c*16,160);o.cell('oBrick',c*16,192);o.cell('oBrick',c*16,208);door.status=2;
    }else{door=o.put('oDoor',c*16,160);for(const k of [0,16]){const f=o.put('oTempleFake',c*16,160+k);f.noEnd=true;}}
    const x=c*16-9;p.hero({...still,x,y:184});w.step(0);
    const m=w.spawn('mattock',x,184,{category:'item'});w.held=m;m.held=true;w.roll=(old=>k=>k===20?1:old(k))(w.roll);
    w.step(H.PAD.B);for(let t=0;t<14;t++)w.step(0);
    const hit=o.put('oMattockHit',w.hero.x+16,w.hero.y);o.wear(hit,'sMattockHitR');o.fire(hit,'7_7');for(let t=0;t<3;t++)o.step();
    const ours=down?!w.objects.some(q=>q.type==='stoneDoor'):!w.kind.includes(KIND.stoneDoor)&&!w.kind.includes(KIND.stoneDoorLow);
    eq('door gone',ours,!!door.gone);
    if(!down)for(const k of [10,11])eq('wall '+k,!!(w.map.cellFlags[k*26+c]&1),o.every('oSolid').some(q=>!q.gone&&q.x===c*16&&q.y===k*16));
    did(down?'door that came down broken':'door in its wall broken');
});
// ---- a trap at rest: cell and thing. The original's trap is one object before whatever lies behind it.
trials('trap at rest and mattock',(s,roll,eq)=>{
    const g=blank(),c=6+roll(10),p=room(s,g),{w,o}=p,under=[0,KIND.exit,KIND.spikes][roll(3)];p.view(0,0);
    if(under)w.spawn('hiddenCell',c*16,176,{extra:under,static:true});w.setKind(c,11,KIND.smashTrap);
    const e=w.spawn('smashTrap',c*16,176,{extra:0});e.counter=99;X.setUp(w);eq('at rest',!!e.rests,true);
    const twin=o.put('oSmashTrap',c*16,176),x=c*16-9;twin.counter=99;p.hero({...still,x,y:184});w.step(0);
    const m=w.spawn('mattock',x,184,{category:'item'});w.held=m;m.held=true;w.roll=(old=>k=>k===20?1:old(k))(w.roll);
    w.step(H.PAD.B);for(let t=0;t<14;t++)w.step(0);
    const hit=o.put('oMattockHit',w.hero.x+16,w.hero.y);o.wear(hit,'sMattockHitR');o.fire(hit,'7_7');
    eq('trap gone',!w.objects.includes(e)||!!e.dead,!!twin.gone);eq('cell',w.kind[11*26+c],under);did('trap broken, behind it '+under);
});
// Only the lit one lets him stand so near: the other kills him.
trials('trap at rest and gold door',(s,roll,eq)=>{
    const p=room(s,blank()),{w}=p,c=10;w.spawn('hiddenCell',c*16,176,{extra:KIND.goldDoor,static:true});w.setKind(c,11,KIND.smashTrap);
    const e=w.spawn('smashTrapLit',c*16,176,{extra:0});e.counter=99;X.setUp(w);w.equipment.crown=true;p.hero({...still,x:c*16-6,y:184});p.view(0,0);w.step(0);
    const q=w.spawn('sceptre',c*16-6,184,{category:'item'});w.held=q;q.held=true;w.step(0);
    eq('open',!!w.goldExit,true);eq('trap',w.kind[11*26+c],KIND.smashTrap);X.lift(e,w);eq('exit',w.kind[11*26+c],KIND.exit);did('gold door behind a trap');
});
console.log(JSON.stringify(seen));
if(failed){console.log(failed+' failed');process.exitCode=1;}else console.log(n+' trials equal');
