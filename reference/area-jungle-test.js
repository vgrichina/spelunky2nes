// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Jungle creatures beside the original's GML text, step by step. node reference/area-jungle-test.js [name part] [seeds] [first seed]
'use strict';
const kit=require('./area-kit'),H=require('./hero'),J=require('./area-jungle');
const {createPair,basics,rng}=kit,F=v=>Math.round(v*256);
const [,,only='',count='60',first='1']=process.argv;
const key={'#':'brick',B:'border',w:'water',W:'waterTop',v:'vine',t:'tree',b:'treeBranch',l:'leaves','^':'spikes',g:'grave',S:'spearTop',s:'spearBottom',P:'pushBlock',L:'ladder','%':'brickWet',G:'graveWet',U:'spearTopWet',u:'spearBottomWet',T:'trapBlock',r:'leavesRight',m:'leavesTop'};
// A level of 26 by 20 cells, one view and a bit: floor, steps, a pool, vines, a ceiling, from the seed.
function level(seed,{pool=true,vines=false,spikes=false,depth=4}={}){
    const roll=rng(seed*31+7,3),R=20,C=26,g=Array.from({length:R},(_,r)=>Array.from({length:C},(_,c)=>r===0||c===0||r===R-1||c===C-1?'B':'.'));
    for(let c=1;c<C-1;c++)for(let r=14;r<R-1;r++)g[r][c]='#';
    for(let c=1;c<C-1;c++){const h=roll(4);if(h===3)g[13][c]='#';if(h===3&&roll(3)===0)g[12][c]='#';}
    for(let n=0;n<8;n++){const c=1+roll(C-6),r=4+roll(8),l=1+roll(4);for(let i=0;i<l;i++)g[r][c+i]='#';}
    if(pool){const c=2+roll(12),l=4+roll(7);for(let x=c;x<c+l;x++){for(let r=1;r<14+depth;r++)g[r][x]=r<14?(r<11?g[r][x]:'.'):r===14?'W':'w';}if(roll(2)){const x=c+1+roll(l-2);g[14+depth-1][x]=roll(2)?'#':'%';if(roll(2))g[14+roll(depth-1)][x]=roll(2)?'#':'%';}}
    if(vines)for(let n=0;n<5;n++){const c=2+roll(C-4),r=3+roll(4),l=3+roll(6);for(let i=0;i<l;i++)if(g[r+i][c]==='.')g[r+i][c]='v';}
    if(spikes)for(let c=1;c<C-1;c++)if(g[13][c]==='.'&&g[14][c]==='#'&&roll(4)===0)g[13][c]='^';
    return g.map(r=>r.join(''));
}
const free=(rows,x,y,w,h)=>{for(let r=y>>4;r<=(y+h-1)>>4;r++)for(let c=x>>4;c<=(x+w-1)>>4;c++)if('#BtgPSs%'.includes(rows[r]?.[c]??'B'))return false;return true;};
// The puppet: he comes near, jumps on it, swims, ducks, runs away; walls do not matter to him.
function puppet(roll,rows){
    let x=40,y=40,mode=0,left=0,vx=0,vy=0,state=10,facing=1,fall=0,inv=0;
    return (e,vx_,vy_)=>{
        if(left--<=0){
            mode=roll(8);left=10+roll(50);
            if(mode<5){x=e.x+roll(180)-82;y=e.y+roll(100)-70;}
            if(mode===2){x=e.x+roll(24)-4;y=e.y-30-roll(20);vy=F(1+roll(4));vx=0;}
            if(mode===3){x=e.x+roll(20)-2;y=e.y+roll(16);}
            vx=mode===2?0:F(roll(9)-4)/2;if(mode!==2)vy=mode===1?F(roll(5)-2):0;
            state=mode===2?(roll(3)?16:15):mode===1?15:[10,11,12,13,14][roll(5)];facing=roll(2)?1:-1;fall=mode===2?roll(40):0;
        }
        x+=vx>>8;y+=vy>>8;x=Math.max(vx_+40,Math.min(vx_+280,x));y=Math.max(vy_+40,Math.min(vy_+200,y));
        if(inv>0)inv--;if(roll(12)===0)inv=roll(3)?0:roll(20);
        const cell=rows[y>>4]?.[x>>4],dead=roll(200)===0;
        return {x,y,vx,vy,state,facing,hp:dead?0:4,dead,stunned:roll(40)===0,stunTimer:0,invincible:inv,swimming:cell==='w'||cell==='W',hidden:false,fallTimer:fall,bounced:false};
    };
}
// MODE='{"fixed":false}', '{"trig":"real"}' or '{"still":false}': the original with its own numbers, how long until something differs.
let failed=0,steps=0,firsts=[];const seen={};
const report=[];
// With floats the speeds differ at once, in the 9th bit after the point; one pixel is let through.
const small=l=>{const m=/ [xy]: ours (-?[\d.]+), original (-?[\d.]+)$/.exec(l);return / v[xy]:/.test(l)||!!m&&Math.abs(m[1]-m[2])<=1;};
// One kind of creature over many seeds: run until it is gone or the time is over, then a new one.
function lockstep(name,type,o={}){
    if(!name.includes(only))return;
    firsts=[];const began=process.hrtime.bigint(),states=new Set();let n=0,ends=0,rolls=0;
    seeds:for(let s=Number(first);s<Number(first)+Number(count);s++){
        const rows=o.rows?o.rows(s):level(s,o.level),roll=rng(s*131+11,2),globals=o.globals?.(roll)||{};
        const p=createPair({area:J,seed:s,rows,key,globals,...(o.pair||{}),oracle:{...o.pair?.oracle,...JSON.parse(process.env.MODE||'{}')}}),move=puppet(roll,rows);
        for(const e of [0,1])p.view(e?16*roll(6):0,roll(5)*16);
        let e=null;if(o.start)o.start(p,s,rows);
        for(let t=0;t<(o.time||500);t++){
            if(!e||e.dead){
                if(e)ends++;
                p.pairs.length=0;p.w.map.blocks.length=0;p.w.objects.splice(0,p.w.objects.length,...p.w.objects.filter(i=>i.type==='spears'));for(const i of p.o.every('oEnemy').concat(p.o.every('oItem'),p.o.every('oTreasure'),p.o.every('oPushBlock')))i.gone=true;p.o.R.list=p.o.R.list.filter(i=>!i.gone);p.o.refresh();p.o.wear(p.o.hero,'sStandLeft');
                let x,y,tries=0;do{x=16+roll(380);y=16+roll(260);if(o.at){[x,y]=o.at(rows,roll,x,y);}}while(!free(rows,x+2,y,o.wide||12,o.tall||16)&&++tries<400||o.ok&&!o.ok(rows,x,y)&&tries++<4000);
                e=p.add(type,x,y,...(o.make?.(roll)||[{}]));
                if(o.more)o.more(p,e,roll,rows);
            }
            p.hero(move(e,p.w.viewX,p.w.viewY));
            if(o.each)o.each(p,e,roll,t);
            const was=process.env.SHOW?JSON.stringify([e,p.o.R.list.filter(i=>!i.frozen).map(i=>[i.object,i.x,i.y,i.xVel,i.yVel,i.status,i.counter])]):'';
            let bad;try{bad=p.step(o.compare||basics);}catch(x){bad=[String(x.stack).split('\n').slice(0,4).join(' | ')];}
            n++;rolls+=p.ours.length;states.add(e.status);
            if(o.after)bad=o.after(p,e,bad)||null;
            if(bad&&process.env.MODE){bad=bad.filter(l=>!small(l));if(!bad.length)bad=null;}
            if(bad&&process.env.MODE){steps+=t+1;firsts.push(t);if(process.env.SHOW)console.log(s,t,bad.join('; '));continue seeds;}
            if(bad){failed++;console.log(`FAIL ${name} seed ${s} step ${t}: ${bad.slice(0,6).join('; ')}`);if(process.env.SHOW)console.log('things: '+JSON.stringify(p.pairs.map(([a,b])=>[a.type,a.x,a.y,a.dead,b.x,b.y]))+'\nall: '+JSON.stringify(p.w.objects.map(i=>[i.type,i.x,i.y]))+' / '+JSON.stringify(p.o.R.list.filter(i=>!/SpearTrap/.test(i.object)).map(i=>[i.object,i.x,i.y,i.type,i.falling]))+'\nbefore: '+was+'\n'+rows.join('\n'),JSON.stringify({x:e.x,y:e.y,st:e.status,pic:e.pic,vx:e.vx,vy:e.vy,hero:[p.w.hero.x,p.w.hero.y,p.w.hero.state],view:[p.w.viewX,p.w.viewY]}),p.o.rolls);break seeds;}
        }
    }
    steps+=n;const ms=Number(process.hrtime.bigint()-began)/1e6;
    report.push(`${name}: ${n} steps, ${ends} ended, ${rolls} rolls, states ${[...states].sort((a,b)=>a-b).join(' ')}, ${Math.round(ms)} ms`);console.log(report.at(-1)+(process.env.MODE?`; different in ${firsts.length} of ${count} runs of ${o.time||500} steps, in the middle after ${firsts.sort((a,b)=>a-b)[firsts.length>>1]}`:''));
}
// Blows of all sorts at random moments. The original's own event runs for each: of the creature, of the bullet, of the item, of the blast.
const struck={};
function blows(p,e,roll){
    if(roll(25))return;
    const kind=['whip','machete','bullet','item','bomb','item','whip'][roll(7)],side=roll(2)?1:-1,speed=(3+roll(6))*side,arrow=roll(2)===1,{o,w}=p,twin=p.pairs[0][1];
    if(kind==='bomb'&&(e.type==='jaws'||roll(4)))return;
    p.blow=()=>{
        if(e.dead||twin.gone||e.held)return;
        const [bx,by,bw,bh]=J.specs[e.type][6][e.pic],x=e.x+bx+(bw>>1),y=e.y+by+(bh>>1);
        if(kind==='item'&&(!e.active||y>=w.viewY+236||y<=w.viewY+4||x<=w.viewX+12||x>=w.viewX+308||w.map.hit(x-14,y-8,29,17)||Math.abs(w.hero.x-x)<20))return;
        o.R.quiet=true;struck[kind]=(struck[kind]||0)+1;
        if(kind==='whip'||kind==='machete'){
            const n=kind==='whip'?1:2,q=o.put('oWhip',x-8*side,y,{damage:n,type:kind==='whip'?'Whip':'Machete'});
            o.fire(twin,'4_576',q);q.gone=true;J.hit(e,w,n,kind,q.x);
        }else if(kind==='bullet'){
            const q=o.put('oBullet',x,y,{xVel:speed,yVel:0});q.safe=0;o.fire(q,'4_358',twin);q.gone=true;J.hit(e,w,4,'bullet',x,{vx:F(speed)});
        }else if(kind==='item'){
            const q=o.put(arrow?'oArrow':'oRock',x-speed,y,{xVel:speed,yVel:0});q.safe=0;q.held=0;o.fire(q,'3_0');q.gone=true;J.hit(e,w,1,'projectile',x,{type:arrow?'arrow':'rock',vx:F(speed)});
        }else{
            const q=o.put('oExplosion',x-10*side,y);o.fire(q,'4_358',twin);q.gone=true;J.hit(e,w,30,'bomb',x-10*side);
            twin.xVel=e.vx/256;                            // 4, 5 or 6 pixels a step: we take 5; it is dead in the next step
        }
        o.R.quiet=false;o.refresh();
    };
}
lockstep('frog','frog',{level:{spikes:true}});
lockstep('fire frog','fireFrog',{level:{spikes:true},pair:{hide:{oFrog:1,frog:1},oracle:{rollCreate:['oFrog']}}});
lockstep('zombie','zombie',{level:{spikes:true}});
const mon=(e,t)=>[...basics(e,t),['up',e.up?0:1,t.dir],['grab wait',e.grabWait,t.grabCounter],['vine wait',e.vineWait,t.vineCounter],['throw wait',e.throwWait,t.throwCounter]];
const purse=roll=>({money:roll(3)?roll(2000):0,rope:roll(3),bombs:roll(3)});
// A monkey that dies in a wall while he sits on the hero still takes something in the original: his event goes on.
const lastTheft=(p,e,bad)=>bad&&e.dead&&p.pairs[0][1].gone&&e.status===7&&e.counter===0?void align(p):bad;
const S_GRAB=J.S.GRAB,align=p=>{const g=p.o.R.glob;Object.assign(g,{money:p.w.money,rope:p.w.ropes,bombs:p.w.bombs});};
lockstep('monkey','monkey',{after:lastTheft,level:{vines:true},compare:mon,globals:purse,at:(rows,roll)=>{const v=[];rows.forEach((r,y)=>[...r].forEach((k,x)=>{if(k==='v')v.push([x*16,y*16]);}));return v.length?v[roll(v.length)]:[32,32];},
    make:roll=>{if(roll(3))return [{}];const status=roll(4);return [{status},{status}];}});
lockstep('man trap','manTrap',{level:{spikes:true},make:roll=>[{vx:0},{xVel:0}],compare:(e,t)=>[...basics(e,t),['picture time',e.anim/2,t.image_index]]});
const drink=(p,e,bad)=>{for(const b of p.o.every('oBlood'))if(!b.gone){b.gone=true;seen.drops=(seen.drops||0)+1;}p.o.refresh();return bad;};
lockstep('vampire','vampire',{pair:{live:['oBlood'],hide:{oBlood:1}},
    // He drinks only the drop he drew, at once; those that miss him would heal him later in the original: counted here and taken away.
    after:drink});
const inWater=(rows,x,y)=>['w','W'].includes(rows[(y+4)>>4]?.[(x+4)>>4]);
// Outside the view ours sleep at once, those of the original up to 96 pixels later: the view follows them here.
const follow=(p,e)=>{if(p.w.viewY>e.y-20||p.w.viewY+200<e.y||p.w.viewX>e.x-20||p.w.viewX+300<e.x)p.view(Math.max(0,Math.min(96,e.x-160)),Math.max(0,Math.min(80,e.y-120)));};
lockstep('piranha','piranha',{each:follow,make:roll=>roll(2)?[{extra:1},{dir:180}]:[{extra:2},{dir:0}],ok:inWater,wide:4,tall:8,compare:(e,t)=>[['status',e.status,t.status],['counter',e.counter,t.counter],['life',e.hp,t.hp],['dir',e.facing,t.dir>90&&t.dir<270?-1:1]]});
lockstep('dead fish','deadFish',{ok:inWater,wide:4,tall:8,compare:(e,t)=>[['status',e.status,t.status],['counter',e.counter,t.counter],['life',e.hp,t.hp]]});
lockstep('mega mouth','jaws',{ok:inWater,wide:4,tall:16,compare:(e,t)=>[['status',e.status,t.status],['counter',e.counter,t.counter],['life',e.hp,t.hp],['picture',['sJawsLeft','sJawsRight','sJawsTurnL','sJawsTurnR'][e.pic],require('./area-oracle').byId[t.sprite_index].name]]});
const own=(n,t,o)=>lockstep(n+', beaten',t,{...o,each:(p,e,roll)=>{o.each?.(p,e,roll);blows(p,e,roll);}});
own('frog','frog',{});own('zombie','zombie',{});own('man trap','manTrap',{make:roll=>[{vx:0},{xVel:0}]});
own('fire frog','fireFrog',{pair:{oracle:{rollCreate:['oFrog']},hide:{oFrog:1,frog:1}}});
own('vampire','vampire',{pair:{live:['oBlood'],hide:{oBlood:1}},after:drink});
own('piranha','piranha',{each:follow,ok:inWater,wide:4,tall:8,make:()=>[{},{dir:180}],compare:()=>[]});
own('mega mouth','jaws',{ok:inWater,wide:4,tall:16,compare:(e,t)=>[['life',e.hp,t.hp]]});
// Spear traps, and what they do to creatures, items and the hero (his lines 1900 to 1920).
const spearLevel=s=>{const g=level(s,{pool:s%3===0}).map(r=>[...r]),roll=rng(s*17+3,4);for(let n=0;n<14;n++){const c=4+roll(17),r=12+roll(2);g[r][c]='S';if(r<13)g[r+1][c]='s';}return g.map(r=>r.join(''));};
let thrustHero=0,thrusts=0;
function trapsOn(p,s,rows){
    p.heroLines=p.o.lines('oPlayer1',1900,1919);
    rows.forEach((row,r)=>[...row].forEach((k,c)=>{if(k!=='S'&&k!=='s')return;const old=p.o.R.cells.find(i=>i.x===c*16&&i.y===r*16);old.gone=true;p.o.put(k==='S'?'oSpearTrapTop':'oSpearTrapBottom',c*16,r*16);}));
    p.o.R.cells=p.o.R.cells.filter(i=>!i.gone);
    p.o.refresh();
}
const speared=(n,t,o={})=>lockstep(n+', spear traps',t,{rows:spearLevel,start:trapsOn,time:500,pair:{live:['oSpearsLeft'],...o.pair},compare:(e,t)=>o.compare?o.compare(e,t):basics(e,t),
    each:(p,e,roll,t)=>{                            // the hero's step comes first, with the spears of the step before
        if(o.each)o.each(p,e,roll,t);
        const w=p.w,h=w.hero,g=p.o.hero;p.early=()=>{const vx=h.vx;if(!h.dead)p.o.R.actor=g,p.heroLines(g);for(const b of p.o.every('oBlood'))b.gone=true;p.o.refresh();if(p.o.R.glob.plife<1)g.dead=1;if(F(g.yVel)===-1536&&vx!==F(g.xVel))thrustHero++;};
    },...o.extra});
speared('frog','frog');speared('zombie','zombie');speared('man trap','manTrap',{});speared('vampire','vampire',{pair:{live:['oSpearsLeft','oBlood'],hide:{oBlood:1}},extra:{after:drink}});
// Things that stand still in both worlds: they set off the traps, are eaten, bitten and thrown. Items have a full box of 8 by 8 in world.js.
const stand=(p,type,x,y,mine={},its={})=>{const e=p.add(type,x,y,{still:true,...mine},{frozen:true,...its});if(type==='rock')p.o.wear(p.pairs.at(-1)[1],'sRopeEnd');return e;};
const only_=f=>(e,t)=>J.has(e.type)?f(e,t):[];
speared('frog and things','frog',{compare:only_(basics),extra:{more:(p,e,roll,rows)=>{
    for(let n=0;n<3;n++){const c=2+roll(22),r=12+roll(2);if(rows[r][c]!=='.')continue;if(n<2)stand(p,'rock',c*16+8,r*16+8);else{const b=stand(p,'pushBlock',c*16,r*16);b.solidRect={x:c*16,y:r*16,w:16,h:16,movable:true,ownerId:b.id};p.w.map.blocks.push(b.solidRect);}}
}}});
const eaten={};
// A stunned trap that slides into others hurts them (oEnemy 3_0, from line 231). That is a part of world.js, which does not run here: their life is taken over.
lockstep('man trap at table','manTrap',{each:p=>{for(const [q,t] of p.pairs)if(q.still&&!t.gone)q.hp=t.hp;},level:{pool:false},make:roll=>[{vx:0},{xVel:0}],compare:(e,t)=>J.has(e.type)?[...basics(e,t),['ate',!!e.ate,t.ateShopkeeper?true:false]]:[],
    more:(p,e,roll,rows)=>{for(let n=0;n<6;n++){const type=['caveman','damsel','shopkeeper'][roll(3)],c=2+roll(22);if(rows[13][c]!=='.')continue;
        const gun=roll(2),q=stand(p,type,c*16+(type==='damsel'?8:0),208+(type==='damsel'?8:0),{hasGun:!!gun,hp:3,vx:0},{hasGun:gun,hp:3,xVel:0,status:0});}},
    after:(p,e,bad)=>{for(const [q] of p.pairs)if(q.dead&&!q.told){q.told=1;eaten[q.type]=(eaten[q.type]||0)+1;}return bad;}});
console.log('eaten and ended: '+JSON.stringify(eaten));
lockstep('piranha at table','piranha',{each:follow,ok:inWater,wide:4,tall:8,make:roll=>[{},{dir:180}],
    compare:(e,t)=>J.has(e.type)?[['status',e.status,t.status],['counter',e.counter,t.counter],['dir',e.facing,t.dir>90&&t.dir<270?-1:1]]:[['life',e.hp,t.hp],['status',e.status,t.status]],
    more:(p,e,roll,rows)=>{for(let n=0;n<3;n++){const type=['caveman','shopkeeper','caveman'][n];let x,y,i=0;do{x=16+roll(380);y=200+roll(100);}while(!inWater(rows,x+4,y+4)&&++i<400);
        const s=inWater(rows,x+4,y+4)&&rows[(y+8)>>4][(x+8)>>4]!=='#'?1:0,hp=roll(4);stand(p,type,x,y,{hp,status:0},{hp,status:0,swimming:s});}}});
lockstep('monkey at table','monkey',{after:(p,e,bad)=>{for(const i of p.o.every('oBomb'))p.o.wear(i,'sRopeEnd');return lastTheft(p,e,bad);},level:{vines:true},compare:only_(mon),globals:purse,at:(rows,roll,x,y)=>[x,y],
    make:roll=>{const status=roll(3);return [{status,throwWait:0},{status,throwCounter:0}];},
    more:(p,e,roll,rows)=>{for(let n=0;n<6;n++){const c=2+roll(22);if(rows[13][c]!=='.')continue;stand(p,'rock',c*16+8,216);}}});
// Again and again on the hero's back: what he steals.
lockstep('monkey thief at table','monkey',{after:(p,e,bad)=>{for(const i of p.o.every('oBomb'))p.o.wear(i,'sRopeEnd');return lastTheft(p,e,bad);},level:{vines:true},compare:mon,globals:roll=>({money:roll(4)*600,rope:roll(3),bombs:roll(3)}),each:(p,e,roll)=>{
    if(e.status===S_GRAB||roll(10))return;
    Object.assign(e,{status:S_GRAB,counter:1,vx:0,vy:0,grabX:-8,grabY:-8});Object.assign(p.pairs[0][1],{status:S_GRAB,counter:1,xVel:0,yVel:0,grabX:-8,grabY:-8});
    p.w.money=roll(4)*600;p.w.ropes=roll(3);p.w.bombs=roll(3);align(p);
}});
console.log('the hero speared: '+thrustHero);
console.log('blows: '+JSON.stringify(struck));
console.log('drops that missed the vampire: '+(seen.drops||0));
if(failed){console.log(failed+' failed');process.exitCode=1;}else console.log(steps+' steps equal');
