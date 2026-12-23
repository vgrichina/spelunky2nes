// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// What stands in the cells of the ice caves beside the original's GML text: thin ice, falling platforms, springs, ice blocks,
// frozen cavemen, the ship's barrier; and what the ray and the wave do to others. node reference/area-ice-cells-test.js [name part] [seeds] [first seed]
'use strict';
const {createPair,rng}=require('./area-kit'),Z=require('./area-ice'),{KIND}=require('../compiler/kinds'),F=v=>Math.round(v*256);
const [,,only='',count='40',first='1']=process.argv;
const key={'#':'brick',B:'border',i:'ice',I:'ice',t:'thinIce',d:'darkFall',J:'springTrap'};
const OWN={thinIce:'oThinIce',darkFall:'oDarkFall',springTrap:'oSpringTrap'};
function level(seed){
    const roll=rng(seed*37+5,3),R=20,C=26,g=Array.from({length:R},(_,r)=>Array.from({length:C},(_,c)=>r===0||c===0||r===R-1||c===C-1?'B':'.'));
    for(let c=1;c<C-1;c++)for(let r=15;r<R-1;r++)g[r][c]=roll(4)?'#':'i';
    for(let n=0;n<9;n++){const c=1+roll(C-7),r=3+2*roll(5),l=2+roll(4),k='tdditt#'[roll(7)];for(let i=0;i<l;i++)g[r][c+i]=roll(4)?k:'i';}
    for(let r=1;r<R-1;r++)for(let c=1;c<C-1;c++){if(g[r][c]==='i'&&roll(8)===0)g[r][c]='I';if(g[r][c]==='.'&&'#iI'.includes(g[r+1][c])&&roll(3)===0)g[r][c]='J';}
    return g.map(r=>r.join(''));
}
let failed=0,steps=0;const seen={};
const count_=(n,k=1)=>{seen[n]=(seen[n]||0)+k;};
function run(name,o={}){
    if(!name.includes(only))return;
    let n=0;const began=Date.now();
    seeds:for(let s=Number(first);s<Number(first)+Number(count);s++){
        const rows=level(s),roll=rng(s*77+3,2),p=createPair({area:Z,seed:s,level:9,rows,key,live:o.live||[],hide:{bomb:1,darkFall:1,oDarkFall:1,barrier:1,oBarrier:1,...o.hide},whole:o.whole,oracle:o.oracle}),{w,o:g}=p,cols=w.cols;
        p.view(16*roll(6),roll(5)*16);Z.setUp(w);
        // The cells that do something are live over there.
        for(const c of g.R.cells){const i=(c.y>>4)*cols+(c.x>>4),k=Object.keys(OWN).find(k=>KIND[k]===w.kind[i]);
            if(k){c.gone=true;g.put(OWN[k],c.x,c.y,{});}
            if(rows[c.y>>4][c.x>>4]==='I'){w.frozen.push(w.spawn('frozenCaveman',c.x,c.y,{static:true,category:'decoration'}));g.put('oFrozenCaveman',c.x,c.y);c.noEnd=false;c.cleanDeath=0;}}
        g.R.cells=g.R.cells.filter(c=>!c.gone);g.refresh();
        const lines=g.lines('oPlayer1',1838,1883);
        const cells=[];w.kind.forEach((k,i)=>{if([KIND.thinIce,KIND.darkFall,KIND.springTrap].includes(k))cells.push(i);});
        Object.assign(w.hero,{x:200,y:100});let left=0,vx=0,vy=0;
        const things=o.things?.(p,roll,rows)||[];
        for(let t=0;t<(o.time||400);t++){
            const h=w.hero;
            if(left--<=0){
                left=5+roll(60);const i=cells[roll(cells.length)],x=(i%cols)*16,y=((i/cols)|0)*16;
                h.x=x+roll(24)-4;h.y=y+(w.kind[i]===KIND.springTrap?8:-8)-(roll(3)?0:roll(6));vx=roll(3)?0:roll(3)-1;vy=roll(5)?0:roll(3);h.state=[10,11,12,13,15,16][roll(6)];
                if(roll(6)===0){h.y=y+18+roll(12);vy=0;}                 // under a platform that comes down
                p.view(Math.max(0,Math.min(96,h.x-160)),Math.max(0,Math.min(80,h.y-120)));
            }
            p.hero({x:h.x+vx,y:h.y+vy,vx:vx*256,vy:vy*256,state:h.state,facing:1,hp:4,dead:false,stunned:roll(30)===0,stunTimer:0,invincible:roll(6)?0:3,swimming:false,hidden:false,fallTimer:0});
            o.each?.(p,things,roll,t);
            for(const [q,i] of p.pairs)if(q.type==='bomb')g.wear(i,'sRopeEnd');
            p.early=()=>{lines(g.hero);if(g.hero.stunned)g.wear(g.hero,'sStunL');g.refresh();};
            const y0=h.y,falling=w.objects.filter(q=>q.type==='darkFall').length;
            let bad;try{bad=p.step(o.compare||(()=>[]));}catch(x){bad=[String(x.stack).split('\n').slice(0,5).join(' | ')];}
            n++;if(falling&&h.y>y0)count_('rides or is pushed down');if(h.vy===-4096)count_('hero sprung');
            for(const q of w.objects)if(q.type==='caveman'&&q.invincible&&!q.seen)q.still=true;      // the thawed ones do not run about here
            const eq=(what,a,b)=>{if(a!==b)(bad=bad||[]).push(`${what}: ours ${a}, original ${b}`);};
            const at=i=>(i%cols)*16+','+((i/cols)|0)*16,list=(a,f)=>a.map(f).sort().join(' '),theirs=x=>g.every(x).filter(i=>!i.gone);
            eq('thin ice',list(w.thin,t=>at(t.i)+':'+t.left+':'+w.map.low[t.i]),list(theirs('oThinIce'),t=>{const m=g.box(t);return t.x+','+t.y+':'+t.thickness+':'+(m[3]-m[1]+1);}));
            const falls=[];w.kind.forEach((k,i)=>{if(k===KIND.darkFall)falls.push(at(i)+':'+(w.falls.find(f=>f.i===i)?.left??20));});for(const q of w.objects)if(q.type==='darkFall')falls.push(q.x+','+q.y+':falls '+q.vy);
            eq('platforms',falls.sort().join(' '),list(theirs('oDarkFall'),q=>q.x+','+q.y+':'+(q.yAcc?'falls '+F(q.yVel+q.yAcc):q.timeFall)));
            eq('springs',list(w.springs,q=>at(q.i)+':'+q.counter),list(theirs('oSpringTrap'),q=>q.x+','+q.y+':'+q.counter));
            eq('ice blocks',list(w.objects.filter(q=>q.type==='iceBlock'),q=>q.x+','+q.y+':'+q.vy),list(theirs('oIceBlock'),q=>q.x+','+q.y+':'+F(q.yVel)));
            eq('walls',w.kind.reduce((a,k)=>a+(k===KIND.ice||k===KIND.brick||k===KIND.border),0),g.R.cells.filter(c=>c.object==='oIce'||c.object==='oBrick').length);
            o.after?.(p,eq);
            if(bad){failed++;console.log(`FAIL ${name} seed ${s} step ${t}: ${bad.slice(0,6).join('; ')}`);if(process.env.SHOW)console.log(JSON.stringify({x:h.x,y:h.y,y0,state:h.state,vx,vy,view:[w.viewX,w.viewY]}),JSON.stringify(w.objects.map(q=>[q.type,q.x,q.y,q.vx,q.vy])),'\n'+rows.join('\n'));break seeds;}
        }
        count_('platforms fallen',rows.join('').split('d').length-1-w.kind.filter(k=>k===KIND.darkFall).length);count_('thin ice gone',rows.join('').split('t').length-1-w.thin.length);
    }
    steps+=n;console.log(`${name}: ${n} steps, ${Date.now()-began} ms`);
}
const still={still:true},frozen={frozen:true};
const thing=(p,type,x,y)=>{const q=p.add(type,x,y,{...still,vx:0,vy:0},{...frozen,xVel:0,yVel:0,active:1});if(type==='rock'||type==='bomb')p.o.wear(p.pairs.at(-1)[1],'sRopeEnd');if(type==='damsel')p.pairs.at(-1)[1].facing=q.facing<0?18:19;return q;};
const where=(p,q,x,y,vx=0,vy=0)=>{const t=p.pairs.find(e=>e[0]===q)?.[1];if(!t||q.dead)return;Object.assign(q,{x,y,vx,vy});Object.assign(t,{x,y,xVel:vx/256,yVel:vy/256});p.o.refresh();};
const speeds=(e,t)=>[['vx',e.vx,F(t.xVel)],['vy',e.vy,F(t.yVel)],...(e.category==='creature'?[['life',e.hp,t.hp]]:[])].filter(()=>e.type!=='barrierEmitter'&&e.type!=='laser'&&e.type!=='psychicWave');
run('cells');
// Walls are blown up at random: frozen cavemen come free, ice becomes blocks, springs lose their floor.
const blast=(p,roll)=>{if(roll(12))return;const i=roll(p.w.kind.length),c=i%p.w.cols,r=(i/p.w.cols)|0,k=p.w.kind[i];if(![KIND.ice,KIND.brick].includes(k))return;
    const x=c*16,y=r*16,cell=p.o.R.cells.find(q=>q.x===x&&q.y===y);cell.gone=true;p.o.R.cells=p.o.R.cells.filter(q=>!q.gone);p.o.refresh();p.w.setKind(c,r,KIND.empty);
    if(p.w.frozen.some(q=>q.x===x&&q.y===y))count_('thawed');
    if(k!==KIND.brick&&roll(2)){const b=p.w.spawn('iceBlock',x,y);p.w.map.blocks.push(b);const q=p.o.put('oIceBlock',x,y);p.pairs.push([b,q]);count_('ice blocks');}};
run('cells blown up',{each:(p,_,roll)=>blast(p,roll),after:(p,eq)=>{for(const q of p.w.objects)if(q.type==='caveman'&&!q.seen){q.seen=true;const t=p.o.every('oCaveman').find(i=>i.x===q.x&&i.y===q.y);eq('frozen caveman',[q.status,q.counter,q.invincible].join(),t?[t.status,t.counter,t.invincible].join():'none');q.still=true;}}});
const onSprings=(p,things,roll)=>{for(const q of things)if(roll(20)===0&&p.w.springs.length){const s=p.w.springs[roll(p.w.springs.length)],x=(s.i%p.w.cols)*16,y=((s.i/p.w.cols)|0)*16,enemy=q.type==='caveman'||q.type==='yeti';
    where(p,q,x+(enemy?0:8)+roll(15)-7,y+(enemy?roll(3)-1:q.type==='damsel'?8:12-roll(6)));}
    for(const q of things)if(q.vy===-2048)count_(q.type+' sprung');};
run('springs and things',{compare:speeds,each:onSprings,things:p=>[thing(p,'rock',40,40),thing(p,'caveman',60,40),thing(p,'damsel',80,40),thing(p,'yeti',100,40)]});
// The ray and the wave: sent at walls, blocks, creatures.
const shots=type=>({live:['o'+type[0].toUpperCase()+type.slice(1)],compare:speeds,things:p=>[thing(p,'caveman',60,40),thing(p,'damsel',80,40),thing(p,'yeti',100,40),thing(p,'alienBoss',120,40)],each:(p,things,roll)=>{
    for(const q of things)if(roll(30)===0)where(p,q,p.w.viewX+30+roll(240),p.w.viewY+30+roll(170));
    for(const q of things)if(q.hp<1){q.hp=10;const t=p.pairs.find(e=>e[0]===q)[1];t.hp=10;count_(q.type+' hit by '+type);}
    if(roll(15)===0&&(type==='laser'||!p.w.objects.some(q=>q.type===type))){// the boss sends one wave at a time. In one cell: which of two walls the original takes is not known
        const x=(p.w.viewX+20+roll(280)&~15)+4+roll(9),y=(p.w.viewY+20+roll(190)&~15)+4+roll(9),q=p.w.spawn(type,x,y);p.o.R.quiet=true;const t=p.o.put('o'+type[0].toUpperCase()+type.slice(1),x,y);p.o.R.quiet=false;p.pairs.push([q,t]);count_(type);}}});
run('ray',shots('laser'));
run('wave',{...shots('psychicWave'),oracle:{whole:true}});
// The barrier, its emitter above, things and bullets thrown at it.
run('barrier',{live:['oBarrier'],compare:speeds,things:p=>{
    const x=(8+(p.w.seed%6))*16,y=5*16;for(let i=0;i<5;i++){const c=x>>4,r=(y>>4)+i-1,k=i?KIND.empty:KIND.brick,j=r*p.w.cols+c;if(p.w.kind[j]===k)continue;p.w.setKind(c,r,k);for(const q of [...p.o.R.cells,...p.o.R.list])if(q.x===x&&q.y===r*16&&q!==p.o.hero)q.gone=true;p.o.R.cells=p.o.R.cells.filter(q=>!q.gone);if(!i)p.o.cell("oBrick",x,r*16);for(const q of p.w.frozen)if(q.x===x&&q.y===r*16)p.w.remove(q);}
    Z.setUp(p.w);p.o.refresh();const e=p.w.spawn('barrierEmitter',x,y);p.pairs.push([e,p.o.put('oBarrierEmitter',x,y)]);p.at=[x,y];
    return [thing(p,'rock',40,40),thing(p,'rock',60,40),thing(p,'damsel',80,40),thing(p,'bomb',100,40)];
},each:(p,things,roll)=>{
    const [x,y]=p.at;p.view(Math.max(0,Math.min(96,x-160)),0);
    for(const q of things)if(roll(20)===0){const slow=roll(12);where(p,q,x+roll(40)-12,y+16+roll(48)-(slow?0:24),slow?0:F(roll(7)-3),0);}
    if(roll(8)===0)Object.assign(p.w.hero,{x:x+roll(50)-16,y:y+10+roll(60),vx:0,vy:0}),p.hero({...p.w.hero});
    if(!p.w.objects.some(q=>q.type==='barrier'))count_('steps without barrier');
    if(p.w.hero.vx===1536||p.w.hero.vx===-1536)count_('hero burnt');
},after:(p,eq)=>eq('barrier',p.w.objects.filter(q=>q.type==='barrier'&&!q.dead).length,p.o.every('oBarrier').filter(q=>!q.gone).length)});
console.log(JSON.stringify(seen));
if(failed){console.log(failed+' failed');process.exitCode=1;}else console.log(steps+' steps equal');
