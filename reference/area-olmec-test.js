// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Olmec beside the original's GML text: awakening, jumps, slams, balls, the hero carried and pushed, drowning, the last door.
// node reference/area-olmec-test.js [name part] [seeds] [first seed]
'use strict';
const {createPair,rng}=require('./area-kit'),X=require('./area-olmec'),{KIND}=require('../compiler/kinds'),F=v=>Math.round(v*256),OBJ=require('./area-oracle').objects;
const [,,only='',count='30',first='1']=process.argv;
const key={'#':'brick',B:'border',l:'lava',L:'lavaTop',Z:'lavaSpurt',E:'lastDoor'},COLS=42,ROWS=55,NAMES={bat:'oBat',spider:'oSpider',snake:'oSnake',frog:'oFrog',fireFrog:'oFireFrog'};
let failed=0,steps=0;const seen={},did=(k,n=1)=>{seen[k]=(seen[k]||0)+n;};
// Rooms like his: one or more floors with holes, blocks in the air, lava below; walls close to him in some.
function room(roll,floor){
    const g=Array.from({length:ROWS},(_,r)=>Array.from({length:COLS},(_,c)=>c===0||c===COLS-1||r===ROWS-1||r===0?'B':r>47?(r>48?'l':'L'):'.'));
    const thick=1+roll(5);
    for(let r=floor;r<floor+thick;r++)for(let c=1;c<COLS-1;c++)if(r===floor||roll(12))g[r][c]='#';
    if(roll(2))for(let c=1;c<COLS-1;c++)g[floor+thick+4+roll(2)][c]=roll(3)?'#':'.';
    for(let n=roll(14);n>0;n--){const c=1+roll(39),r=floor-15+roll(12);for(let i=0;i<1+roll(4)&&c+i<COLS-1;i++)g[r][c+i]='#';}
    if(roll(3)===0){const c=roll(2)?12+roll(6):24+roll(6);for(let r=floor-4;r<floor;r++)g[r][c]='#';}
    for(let r=floor-4;r<floor;r++)for(let c=19;c<23;c++)g[r][c]='.';
    g[34][40]='E';return g;
}
const T=require('./area-temple'),BOTH={...X,before:w=>{X.before(w);T.before(w);},after:w=>{X.after(w);T.after(w);}};      // as install() joins them
const spurting=(g,roll)=>g.map(r=>r.map(c=>c==='L'&&roll(2)?'Z':c));
function run(name,o){
    if(!name.includes(only))return;
    let n=0,rolls=0;const began=Date.now(),states=new Set();
    seeds:for(let s=+first;s<+first+ +count;s++){
        const roll=rng(s*53+7,2),floor=o.floor?.(roll)??35,rows=(o.fire?spurting(room(roll,floor),roll):room(roll,floor)).map(r=>r.join(''));
        const p=createPair({area:o.fire?BOTH:X,seed:s,level:16,rows,key,live:['oOlmec','oOlmecSlam','oYellowBall','oFinalBoss',...(o.fire?['oLava','oMagma','oMagmaMan']:[])],brief:o.fire?['oMagma']:[],whole:{oBat:1,oSpider:1,oSnake:1,oFrog:1,oFireFrog:1},hide:{oOlmecSlam:1,oXEnd:1,oTemple:1,oFlame:1,oLavaDrip:1}}),{w,o:g}=p;
        const spawn=w.spawn;w.spawn=(t,x,y,q)=>spawn(t,x,y,{...q,still:!/^magma/.test(t)});       // what comes out of him does not run about here
        const e=w.spawn('olmec',304,floor*16-64,{}),quiet=g.R.quiet;g.R.quiet=true;const twin=g.put('oOlmec',304,floor*16-64),boss=g.put('oFinalBoss',48,0);g.R.quiet=quiet;
        for(const c of g.R.cells)if(c.object==='oBrick')c.invincible=0;
        for(const x of [264,248,232]){w.spawn('cavemanWorship',x,floor*16-16,{});g.put('oCavemanWorship',x,floor*16-16);}
        w.spawn('hawkmanWorship',280,floor*16-16,{});g.put('oHawkmanWorship',280,floor*16-16);
        p.pairs.push([e,twin]);
        const awake=o.awake!==false;if(awake)e.status=0;p.view(0,400);X.setUp(w);if(!awake)w.viewY=400;
        if(awake){twin.status=0;twin.counter=e.counter=10;}g.hero.active=awake?1:0;
        w.carry.x=w.carry.y=o.fire?0:1;let left=0,vx=0,vy=0,state=10,open=false;const h=w.hero;Object.assign(h,{x:24,y:floor*16-8});
        if(o.fire){                                     // the surface spurts here and there; some magma to begin with
            T.setUp(w);for(const c of g.R.cells)if(rows[c.y>>4][c.x>>4]==='Z')c.gone=true;g.R.cells=g.R.cells.filter(c=>!c.gone);g.rolls.length=0;
            for(const v of w.spurts){const q=g.put('oLava',(v.i%COLS)*16,(v.i/COLS|0)*16,{spurt:1});g.wear(q,'sLavaTop');q.spurtTime=v.time;q.spurtCounter=v.left;}
        }
        g.refresh();
        for(let t=0;t<(o.time||900);t++){
            let jump=h.jumpTime??10;
            if(awake&&left--<=0){
                left=8+roll(70);const mode=roll(7);w.carry.x=w.carry.y=o.fire?0:1;vx=roll(3)?0:roll(5)-2;vy=0;jump=roll(11);
                if(o.fire){h.x=e.x<330?e.x+150+roll(130):e.x-60-roll(130);h.y=e.y+roll(100)-60;state=10;vx=0;}   // off him: his fraction of a pixel (w.carry, 0 here) is not in the distance to the lava
                else if(mode===0||mode===1){h.x=e.x+roll(80)-8;h.y=e.y-8;state=[10,11,12][roll(3)];}
                else if(mode===2){h.x=e.x+roll(80)-8;h.y=e.y+72+roll(30);vy=roll(3);state=16;}
                else if(mode===3){h.x=roll(2)?e.x-8-roll(4):e.x+72+roll(4);h.y=e.y+roll(70)-3;state=[10,11,15][roll(3)];}
                else if(mode===4){h.x=e.x+roll(64);h.y=e.y+roll(64);state=15;}
                else{h.x=Math.max(24,Math.min(640,e.x+roll(400)-168));h.y=e.y+roll(120)-60;state=[10,11,15,16][roll(4)];}
            }
            if(o.squeeze&&Math.abs(e.vx)>=192&&e.y>300&&roll(3)===0){          // a wall right behind him, Olmec comes from the other side
                const d=Math.sign(e.vx),n=h.half,c=d>0?(e.x+64+2*n+roll(6)>>4)+1:(e.x-2*n-roll(6)>>4)-1,y=e.y+8+roll(48),x=d>0?c*16-n-roll(2):c*16+16+n+roll(2);
                if(c>1&&c<40&&y<690&&!w.map.hit(x-n,y-8,2*n,16)){
                    for(let r=y-8>>4;r<=y+7>>4;r++)if(!w.kind[r*COLS+c]){w.setKind(c,r,KIND.brick);const q=g.cell('oBrick',c*16,r*16);q.invincible=0;}
                    g.refresh();Object.assign(h,{x,y});vx=vy=0;state=10;left=5;w.carry.x=w.carry.y=1;did('squeezed against a wall');
                }
            }
            const dead=o.crush&&t>300;if(dead){h.x=e.x+32;h.y=e.y+32;}
            // At exactly half a pixel the original's box is one wider or narrower (round goes to the even one): not here.
            for(const k of ['x','y'])if(Math.abs(w.carry[k])===128)w.carry[k]=Math.sign(w.carry[k])*127;
            p.hero({x:h.x+vx,y:h.y+vy,vx:vx*256,vy:vy*256,state,facing:1,hp:9,dead:false,stunned:false,stunTimer:0,invincible:0,swimming:false,hidden:false,fallTimer:0});h.jumpTime=jump;
            Object.assign(g.hero,{x:h.x+w.carry.x/256,y:h.y+w.carry.y/256,jumpTime:jump,jumpTimeTotal:10,dead:dead?1:0});h.dead=dead;
            const [x0,y0]=[h.x,h.y],on=e.carries;
            const crushed=()=>{if(dead&&g.R.call('collision_point',g.hero,g.hero,[g.hero.x,g.hero.y,OBJ.oSolid.id,0,0])>0)g.hero.active=0;};p.early=crushed;
            let bad;try{bad=p.step((a,b)=>[['vx',a.vx,F(b.xVel)],['vy',a.vy,F(b.yVel)],['status',a.status,b.status],['counter',a.counter,b.counter],['carries',!!a.carries,!!b.carryPlayer]]);}catch(x){bad=[String(x.stack).split('\n').slice(0,5).join(' | ')];}
            crushed();                               // his line comes after the alarm that lets him go
            n++;rolls+=p.ours.length;states.add(e.status);
            const eq=(what,a,b)=>{if(a!==b)(bad=bad||[]).push(`${what}: ours ${a}, original ${b}`);},list=(a,f)=>a.map(f).sort().join(' '),its=k=>g.every(k).filter(q=>!q.gone);
            const live=k=>w.objects.filter(q=>q.type===k&&!q.dead);
            eq('jump',h.jumpTime,g.hero.jumpTime);
            eq('hero can move',!w.asleep&&!e.off,!!g.hero.active);if(w.asleep)eq('view',w.viewX,twin.view_xview??0);
            eq('balls',list(live('yellowBall'),q=>[q.x,q.y+q.fy/256,q.vx,q.vy].join()),list(its('oYellowBall'),q=>[q.x,q.y,F(q.xVel),F(q.yVel)].join()));
            if(o.fire){
                if(roll(60)===0){const x=e.x+roll(200)-68,y=e.y-20-roll(60);if(!w.map.hit(x-6,y-6,12,12)&&x>30&&x<640){const vx=roll(900)-450,vy=-roll(700),life=60,hp=200;const Q=w.spawn('magma',x,y,{vx,vy,pull:51,life,hp});g.R.quiet=true;const q=g.put('oMagma',x,y,{xVel:vx/256,yVel:vy/256,grav:51/256,hp,life});g.R.quiet=false;q.life=life;did('magma thrown at him');}}
                for(const [a,b] of [['magma','oMagma'],['magmaMan','oMagmaMan']]){if(live(a).length)did('steps with '+a);}
                eq('magma',list(live('magma'),q=>[q.x,q.y,q.vx,q.vy,q.life].join()),list(its('oMagma'),q=>[q.x,q.y,F(q.xVel),F(q.yVel),q.life].join()));
                eq('magma men',list(live('magmaMan'),q=>[q.x,q.y,q.vx,q.vy,q.hp,q.status].join()),list(its('oMagmaMan'),q=>[q.x,q.y,F(q.xVel),F(q.yVel),q.hp,q.status].join()));
            }
            eq('walls',list([...w.kind].map((k,i)=>[k,i]).filter(([k])=>k===KIND.brick||k===KIND.border),([,i])=>i),list(its('oSolid').filter(q=>q.object!=='oOlmec'&&q.object!=='oLavaSolid'),q=>(q.y>>4)*COLS+(q.x>>4)));
            for(const [a,b] of [['cavemanWorship','oCavemanWorship'],['hawkmanWorship','oHawkmanWorship']])eq(a,live(a).length,its(b).length);
            for(const [a,b] of [['caveman','oCaveman'],['hawkman','oHawkman']])eq(a,list(live(a),q=>[q.x,q.y,q.vx,q.vy,q.hp,q.status,q.counter,q.facing>0].join()),list(its(b),q=>[q.x,q.y,F(q.xVel),F(q.yVel),q.hp,q.status,q.counter,q.facing===1].join()));
            for(const [a,b] of Object.entries(NAMES)){eq(a,live(a).length,its(b).length);}
            eq('door',w.kind[34*COLS+40]===KIND.exit,its('oXEnd').length>0);eq('exit',!!w.exit,its('oXEnd').length>0);eq('kills',w.stats.kills,g.R.glob.kills||0);
            if((h.x!==x0||h.y!==y0)&&awake)did(on?'hero carried':'hero moved');
            if(e.dead&&!open){open=true;did('died in the lava');t=(o.time||900)-30;}
            if(bad){failed++;console.log(`FAIL ${name} seed ${s} step ${t}: ${bad.slice(0,7).join('; ').slice(0,900)}`);
                if(process.env.SHOW)console.log(JSON.stringify(e),JSON.stringify([x0,y0,h.x,h.y,w.carry,state]),JSON.stringify(Object.fromEntries(Object.entries(twin).filter(([k])=>!/^alarm/.test(k)))),'\n'+rows.join('\n'));break seeds;}
        }
        for(const k in NAMES)did(k,w.objects.filter(q=>q.type===k).length);did('walls broken',rows.join('').split('#').length-1-[...w.kind].filter(k=>k===KIND.brick).length);
    }
    steps+=n;console.log(`${name}: ${n} steps, ${rolls} rolls, states ${[...states].sort((a,b)=>a-b).join(' ')}, ${Date.now()-began} ms`);
}
run('awakening',{awake:false,time:700});
run('fight',{time:1400,floor:roll=>18+roll(24)});
run('near the lava',{time:900,floor:roll=>41+roll(4)});
run('hero crushed',{time:900,floor:roll=>20+roll(10),crush:true});
run('hero squeezed',{time:900,floor:roll=>22+roll(18),squeeze:true});
run('magma men',{time:900,floor:roll=>38+roll(7),fire:true});
console.log(JSON.stringify(seen));
if(failed){console.log(failed+' failed');process.exitCode=1;}else console.log(steps+' steps equal');
