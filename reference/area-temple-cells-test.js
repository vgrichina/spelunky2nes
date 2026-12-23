// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// The temple's rooms beside the original's GML text: idol with ceiling and stone doors, what lava does to things, ropes and blocks,
// spurts, the sceptre's wave, the gold door. node reference/area-temple-cells-test.js [name part] [seeds] [first seed]
'use strict';
const {createPair,rng}=require('./area-kit'),X=require('./area-temple'),{KIND}=require('../compiler/kinds'),F=v=>Math.round(v*256);
const [,,only='',count='40',first='1']=process.argv;
const key={'#':'brick',B:'border',l:'lava',L:'lavaTop',Z:'lavaSpurt',C:'ceilingTrap',D:'stoneDoor',d:'stoneDoorLow',G:'goldDoor',t:'trapBlock'};
let failed=0,steps=0;const seen={};
const count_=(n,k=1)=>{seen[n]=(seen[n]||0)+k;};
const blank=()=>Array.from({length:20},(_,r)=>Array.from({length:26},(_,c)=>r===0||c===0||r===19||c===25?'B':r>14?'#':'.'));
function run(name,o){
    if(!name.includes(only))return;
    let n=0;const began=Date.now();
    seeds:for(let s=Number(first);s<Number(first)+Number(count);s++){
        const roll=rng(s*77+3,2),rows=o.level(roll).map(r=>r.join('')),p=createPair({area:X,seed:s,level:o.nr||14,rows,key,live:o.live||[],hide:o.hide||{},brief:o.brief,globals:o.globals?.(roll)||{},oracle:o.oracle}),{w,o:g}=p;
        p.view(0,0);X.setUp(w);const x=o.start(p,roll,rows);
        for(let t=0;t<(o.time||400);t++){
            o.each?.(p,roll,t,x);
            let bad;try{bad=p.step(o.compare||(()=>[]));}catch(e){bad=[String(e.stack).split('\n').slice(0,5).join(' | ')];}
            n++;const eq=(what,a,b)=>{if(a!==b)(bad=bad||[]).push(`${what}: ours ${a}, original ${b}`);};
            o.after?.(p,eq,x,t);
            if(bad){failed++;console.log(`FAIL ${name} seed ${s} step ${t}: ${bad.slice(0,6).join('; ')}`);if(process.env.SHOW)console.log(JSON.stringify([w.hero.x,w.hero.y,w.hero.vx,w.hero.vy,w.viewX,w.viewY]),JSON.stringify(w.objects.map(q=>[q.type,q.x,q.y,q.vx,q.vy,q.status])),JSON.stringify(g.R.list.map(q=>[q.object,q.x,q.y,q.xVel,q.yVel,q.status])),'\n'+rows.join('\n'));break seeds;}
        }
        o.end?.(p,x);
    }
    steps+=n;console.log(`${name}: ${n} steps, ${Date.now()-began} ms`);
}
const list=(a,f)=>a.map(f).sort().join(' ');
const free=(p,c)=>{c.gone=true;p.o.R.cells=p.o.R.cells.filter(q=>!q.gone);p.o.refresh();};
const at=(p,x,y)=>p.o.R.cells.find(q=>q.x===x&&q.y===y);
const steady={hp:40,dead:false,stunned:false,stunTimer:0,invincible:0,swimming:false,hidden:false,fallTimer:0,facing:1};

// ---- the idol taken: ceiling, doors, hero under them. A room of the level: ceiling of 6, doors at both sides.
const room=roll=>{
    const g=blank(),c=6+roll(8),r=4+roll(3),deep=5+roll(3);
    for(let i=c-1;i<c+9;i++)for(let k=1;k<r+3;k++)g[k][i]='#';
    for(let i=c;i<c+8;i++)for(let k=r+1;k<r+deep;k++)g[k][i]='.';
    for(let i=c+1;i<c+7;i++)g[r][i]='C';
    for(let i=c-2;i<c+10;i++)g[r+deep][i]='#';
    for(const i of [c-1,c+8]){g[r][i]='D';g[r+1][i]='d';for(let k=r+2;k<r+deep;k++)g[k][i]='.';if(roll(3)===0)g[r+deep-1][i]='#';}
    if(roll(3)===0)g[r+deep-1][c+1+roll(6)]='#';
    return g;
};
run('idol',{level:room,time:220,hide:{ceilingTrap:1,stoneDoor:1},start:(p,roll,rows)=>{
    const {w,o:g}=p,x={doors:[]};
    for(const c of g.R.cells.slice())if(c.object==='oCeilingTrap'||c.object==='oDoor'){const {x:a,y:b}=c,k=rows[b>>4][a>>4];c.gone=true;if(k!=='C')x.doors.push([a,b]);if(k!=='d')g.put(c.object,a,b);}
    g.R.cells=g.R.cells.filter(q=>!q.gone);for(const [a,b] of x.doors)g.cell('oBrick',a,b);g.refresh();
    const c=rows.findIndex(r=>r.includes('C')),l=rows[c].indexOf('C');Object.assign(x,{l:(l-2)*16,t:(c+1)*16,take:10+roll(20),lines:g.lines('oPlayer1',1523,1552),own:g.lines('oPlayer1',1920,1952)});
    p.hero({...steady,x:x.l+40,y:x.t+40,vx:0,vy:0,state:10});x.left=0;x.vx=x.vy=0;return x;
},each:(p,roll,t,x)=>{
    const {w,o:g}=p,h=w.hero;
    if(x.left--<=0){
        x.left=10+roll(40);x.vx=roll(3)-1;x.vy=roll(4)?0:roll(3)-1;
        const doors=w.objects.filter(q=>q.type==='stoneDoor'),roof=w.objects.filter(q=>q.type==='ceilingTrap'),q=roll(2)&&doors.length?doors[roll(doors.length)]:roof[roll(roof.length)];
        if(q){h.x=q.x+roll(22)-3;h.y=q.y+(q.type==='stoneDoor'?(roll(4)?33+roll(24):-9):18+roll(12));}else{h.x=x.l+20+roll(120);h.y=x.t+20+roll(50);}
        h.state=[10,11,12,13,15,16][roll(6)];
    }
    p.hero({...steady,x:h.x+x.vx,y:h.y+x.vy,vx:x.vx*256,vy:x.vy*256,state:h.state});
    p.early=()=>{
        if(t===x.take){X.idol(w);g.hero.holdItem=g.put('oRock',0,0).id;x.lines(g.hero);g.every('oRock').forEach(i=>{i.gone=true;});g.refresh();g.created.length=0;}
        g.hero.holdItem=0;const was=g.R.glob.plife;x.own(g.hero);if(g.R.glob.plife!==was)count_('hero crushed by the ceiling');};
    x.hy=h.y;
},after:(p,eq,x)=>{
    const {w,o:g}=p,live=t=>w.objects.filter(q=>q.type===t&&!q.dead),its=n=>g.every(n).filter(q=>!q.gone&&q.status>0);
    if(w.hero.y>x.hy)count_('hero carried or pushed down by a door');
    eq('ceiling',list(live('ceilingTrap'),q=>[q.x,q.y,q.status,q.counter].join()),list(its('oCeilingTrap'),q=>[q.x,q.y,q.status,q.counter].join()));
    eq('doors',list(live('stoneDoor'),q=>[q.x,q.y,q.status,q.vy].join()),list(its('oDoor'),q=>[q.x,q.y,q.status,F(q.yVel)].join()));
},end:p=>count_('doors at rest',p.w.objects.filter(q=>q.type==='stoneDoor'&&q.status===2).length)});

// ---- lava and things. The things stand still in both; the original's own lines are run by each. 0.05 a step are whole pixels here.
const pools=roll=>{const g=blank();for(let n=0;n<5;n++){const c=2+roll(18),l=2+roll(4),top=14+roll(2);for(let r=top;r<18;r++)for(let i=0;i<l;i++)g[r][c+i]=r>top?'l':'L';for(let i=0;i<l;i++)for(let r=12;r<top;r++)g[r][c+i]='.';}return g;};
const THINGS={rock:['oItem',213,238],bomb:['oItem',213,238],sceptre:['oItem',213,238],goldBar:['oTreasure',90,100],jar:['oJar',128,148],skull:['oSkull',116,136],dice:['oDice',109,120],damsel:['oDamsel',128,142],pushBlock:['oPushBlock',38,44]};
run('lava and things',{level:pools,time:500,hide:{explosion:1,oExplosion:1},start:p=>{
    p.view(0,72);
    const {w,o:g}=p,x={list:[]};for(const [t,l] of Object.entries(THINGS)){const q=w.spawn(t,40,40,{still:true,category:t==='goldBar'?'treasure':t==='damsel'?'creature':'item'}),i=g.put('o'+t[0].toUpperCase()+t.slice(1),40,40);i.frozen=true;const lines=g.lines(...l);x.list.push({q,i,run:lines,t});}
    w.detonate=o=>{w.remove(o);};p.hero({...steady,x:200,y:60,vx:0,vy:0,state:10});return x;
},each:(p,roll,t,x)=>{
    const {w,o:g}=p;
    for(const e of x.list)if(!e.q.dead&&roll(60)===0){
        let i;do{i=roll(w.kind.length);}while(!(w.kind[i]===KIND.lavaTop||w.kind[i]===KIND.lava)||i%w.cols>18);
        const big=e.t==='pushBlock',a=(i%w.cols)*16+(big?roll(5)-2:roll(16)),b=((i/w.cols)|0)*16+roll(24)-16,vx=big?0:F(roll(9)-4),vy=F(roll(5)-1);
        Object.assign(e.q,{x:a,y:b,vx,vy,sunk:0,inLava:false});Object.assign(e.i,{x:a,y:b,xVel:vx/256,yVel:vy/256});
    }
    // each stands where it stands; `held` is never so
    p.early=()=>{for(const e of x.list)if(!e.i.gone)e.run(e.i);g.refresh();};
},after:(p,eq,x)=>{
    for(const e of x.list){
        eq(e.t+' gone',!!e.q.dead,!!e.i.gone);
        if(e.q.dead){count_(e.t+' burnt');Object.assign(e,{q:p.w.spawn(e.t,40,40,{still:true,category:e.q.category}),i:p.o.put(e.i.object,40,40)});e.i.frozen=true;continue;}
        if(e.q.sunk)count_('steps of sinking');
        if(Math.abs(e.q.y+(e.q.sunk||0)/20-e.i.y)>0.001)eq(e.t+' y',e.q.y+(e.q.sunk||0)/20,e.i.y);
        eq(e.t+' x',e.q.x,e.i.x);eq(e.t+' vx',e.q.vx,F(e.i.xVel));eq(e.t+' vy',e.q.vy,F(e.i.yVel));
        if(e.t==='damsel'){eq('damsel life',e.q.hp,e.i.hp);if(e.q.hp===0){count_('damsel burnt');e.q.hp=e.i.hp=4;e.q.status=e.i.status=0;}}
    }
}});
// ---- ropes into lava
run('rope burns',{level:roll=>{const g=pools(roll);for(let r=1;r<14;r++)for(let c=1;c<25;c++)if(roll(30)===0)g[r][c]='#';return g;},time:120,live:['oRopeBurn'],hide:{oRopeBurn:1},start:(p,roll)=>{
    const {w,o:g}=p,x={n:0};const tops=[];w.kind.forEach((k,i)=>{if(k===KIND.lavaTop)tops.push(i);});
    for(let k=0;k<2;k++){
        const i=tops[roll(tops.length)],a=(i%w.cols)*16+(k?0:roll(3)*4-4),low=((i/w.cols)|0)*16+roll(4)*8,n=4+roll(12);
        if(x.a!==undefined&&Math.abs(x.a-a)<24)continue;x.a=a;
        for(let j=0;j<n;j++){const y=low-j*8;if(y<20)break;const q=w.spawn('rope',a,y,{static:true});w.map.ropes.push({x:a+6,y:y-4,w:4,h:8,object:q});p.pairs.push([q,g.put('oRope',a,y)]);x.n++;}
    }
    p.hero({...steady,x:200,y:60,vx:0,vy:0,state:10});return x;
},end:(p,x)=>count_('rope pieces burnt',p.pairs.filter(q=>q[0].dead).length)});
// ---- spurts
const magma=i=>[i.x,i.y,i.vx,i.vy,i.life,i.pic===1].join(),magmaIts=i=>[i.x,i.y,F(i.xVel),F(i.yVel),i.life,!!i.dying].join();
run('spurts',{level:roll=>{const g=pools(roll);for(const r of g)for(let c=0;c<26;c++)if(r[c]==='L'&&roll(2))r[c]='Z';return g;},time:900,live:['oMagma','oMagmaMan','oLava'],brief:['oMagma'],hide:{oFlame:1,oLavaDrip:1},start:(p,roll,rows)=>{
    const g=p.o;for(const c of g.R.cells)if(rows[c.y>>4][c.x>>4]==='Z')c.gone=true;g.R.cells=g.R.cells.filter(c=>!c.gone);
    p.o.rolls.length=0;p.w.spurts.forEach(s=>{const y=((s.i/p.w.cols)|0)*16,q=g.put('oLava',(s.i%p.w.cols)*16,y,{spurt:1});g.wear(q,'sLavaTop');if(q.spurtTime!==s.time)throw Error('spurt time');});g.refresh();
    p.hero({...steady,x:200,y:60,vx:0,vy:0,state:10});return {};
},each:(p,roll,t)=>{if(roll(50)===0)p.hero({...steady,x:40+roll(330),y:30+roll(170),vx:0,vy:0,state:10,stunned:false});else p.hero({...steady,...p.w.hero,hp:40,dead:false,stunned:false,stunTimer:0,vx:0,vy:0});if(roll(40)===0)p.view(16*roll(6),roll(5)*16);
},after:(p,eq)=>{const a=p.w.objects.filter(q=>q.type==='magma'&&!q.dead);if(a.length)count_('steps with magma');eq('magma',list(a,magma),list(p.o.every('oMagma').filter(q=>!q.gone),magmaIts));}});
// ---- the sceptre's wave among creatures
const thing=(p,type,x,y)=>{const q=p.add(type,x,y,{still:true,vx:0,vy:0},{frozen:true,xVel:0,yVel:0,active:1});if(type==='damsel')p.pairs.at(-1)[1].facing=q.facing<0?18:19;return q;};
const speeds=(e,t)=>[['vx',e.vx,F(t.xVel)],['vy',e.vy,F(t.yVel)],...(e.category==='creature'?[['life',e.hp,t.hp]]:[])].filter(()=>e.type!=='psychicWaveP');
run('wave of the sceptre',{level:roll=>{const g=blank();for(let n=0;n<7;n++){const c=2+roll(18),r=3+roll(10),l=1+roll(5);for(let i=0;i<l;i++)g[r][c+i]='#';}return g;},live:['oPsychicWaveP'],oracle:{whole:true},compare:speeds,start:p=>(p.hero({...steady,x:200,y:200,vx:0,vy:0,state:10}),['caveman','damsel','hawkman','tombLord','alienBoss','fly'].slice(0,5).map((t,i)=>thing(p,t,40+40*i,40))),each:(p,roll,t,things)=>{
    for(const q of things)if(!q.dead&&roll(40)===0){const i=p.pairs.find(e=>e[0]===q)[1],a=20+roll(330),b=20+roll(200);Object.assign(q,{x:a,y:b,vx:0,vy:0});Object.assign(i,{x:a,y:b,xVel:0,yVel:0});p.o.refresh();}
    for(const q of things)if(q.hp<1){q.hp=10;p.pairs.find(e=>e[0]===q)[1].hp=10;count_(q.type+' hit by the wave');}
    if(!p.w.objects.some(q=>q.type==='psychicWaveP')){const a=30+roll(330),b=30+roll(200),vx=roll(2)?1536:-1536,q=p.w.spawn('psychicWaveP',a,b,{vx});p.o.R.quiet=true;const i=p.o.put('oPsychicWaveP',a,b,{xVel:vx/256});p.o.R.quiet=false;p.pairs.push([q,i]);count_('waves');}
}});
// ---- the gold door
run('gold door',{level:roll=>{const g=blank();g[14][3+roll(20)]='G';return g;},time:300,live:['oGoldDoor'],hide:{oXGold:1},globals:roll=>({hasCrown:roll(2)}),start:(p,roll,rows)=>{
    const {w,o:g}=p,c=rows[14].indexOf('G');free(p,at(p,c*16,224));const door=g.put('oGoldDoor',c*16,224);w.equipment.crown=!!g.R.glob.hasCrown;
    const q=w.spawn('sceptre',40,40,{category:'item',held:true}),i=g.put('oSceptre',40,40);i.frozen=true;i.held=1;w.held=q;p.hero({...steady,x:40,y:216,vx:0,vy:0,state:10});return {q,i,c,door};
},each:(p,roll,t,x)=>{const a=x.c*16+roll(70)-28,b=224+roll(50)-25;for(const e of [x.q,x.i])Object.assign(e,{x:a,y:b});p.o.R.glob.messageTimer=p.w.messageTimer=0;p.o.refresh();
},after:(p,eq,x)=>{eq('sceptre gone',!!x.q.dead,!!x.i.gone);eq('message',p.w.messageTimer,p.o.R.glob.messageTimer);if(p.w.messageTimer)count_('door does not open');eq('open',p.w.kind.includes(KIND.exit),!!x.door.gone);},end:(p,x)=>{if(x.q.dead)count_('door opened');}});
console.log(JSON.stringify(seen));
if(failed){console.log(failed+' failed');process.exitCode=1;}else console.log(steps+' steps equal');
