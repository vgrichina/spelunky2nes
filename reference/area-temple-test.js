// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Creatures, traps and magma of the temple beside the original's GML text, step by step. node reference/area-temple-test.js [name part] [seeds] [first seed]
'use strict';
const {frame,basics,rng,F}=require('./area-lockstep'),X=require('./area-temple'),{byId}=require('./area-oracle');
const key={'#':'brick',B:'border','^':'spikes',l:'lava',L:'lavaTop'};
// 26 by 20 cells: hills, columns and ledges of brick; lakes of lava.
function level(seed,{spikes=false,ledges=8,lakes=0}={}){
    const roll=rng(seed*31+7,3),R=20,C=26,g=Array.from({length:R},(_,r)=>Array.from({length:C},(_,c)=>r===0||c===0||r===R-1||c===C-1?'B':'.'));
    for(let c=1;c<C-1;c++)for(let r=14;r<R-1;r++)g[r][c]='#';
    for(let c=1;c<C-1;c++){const h=roll(5);if(h===4)g[13][c]='#';if(h===4&&roll(3)===0)g[12][c]='#';}
    for(let n=0;n<ledges;n++){const c=1+roll(C-6),r=4+roll(8),l=1+roll(4);for(let i=0;i<l;i++)g[r][c+i]='#';}
    if(roll(2)){const c=4+roll(14);for(let r=14;r<R-1;r++)for(let x=c;x<c+3;x++)g[r][x]='.';}      // a pit
    for(let n=0;n<lakes;n++){const c=2+roll(C-8),l=2+roll(4),top=14+roll(2);for(let r=top;r<18;r++)for(let i=0;i<l;i++)g[r][c+i]=r>top&&roll(4)===0?'l':'L';for(let i=0;i<l;i++)for(let r=12;r<top;r++)g[r][c+i]='.';}
    if(spikes)for(let c=1;c<C-1;c++)if(g[13][c]==='.'&&g[14][c]==='#'&&roll(4)===0)g[13][c]='^';
    return g.map(r=>r.join(''));
}
const T=frame({area:X,key,level,solid:'#',nr:13}),{blows}=T,lockstep=(n,t,o)=>T.lockstep(n,t,own(o)),count=(n,k=1)=>{T.counts[n]=(T.counts[n]||0)+k;};
// The hero's own lines for the smash trap and the ceiling, before all others.
const own=o=>o.owned?o:({...o,owned:true,each:(p,e,roll,t)=>{
    o.each?.(p,e,roll,t);p.lines??=[p.o.lines('oPlayer1',1920,1952)];
    p.early=()=>{const g=p.o.hero,was=p.w.hero.hp;g.holdItem=0;for(const l of p.lines)l(g);if(was!==p.o.R.glob.plife)count('hero struck');p.o.refresh();};
}});
const beaten=(n,t,o={})=>lockstep(n+', beaten',t,{...o,each:(p,e,roll,time)=>{o.each?.(p,e,roll,time);blows(p,e,roll);}});
const name=t=>byId[t.sprite_index].name,both=(m,n=m)=>[{...m},{...n}],run={make:()=>[{},{}]};
// ---- hawkman. His looks are left out here: he is woken at random, on both sides.
const hawkEq=(e,t)=>[...basics(e,t),['runs',e.pic===1,/Run/.test(name(t))],['throws',e.pic===2,/Throw/.test(name(t))],['look',e.sight,t.sightCounter]];
const hawk={compare:hawkEq,...run,pair:{hide:{oEnemySight:1,sight:1}},each:(p,e,roll)=>{for(const s of p.w.objects)if(s.type==='sight')s.dead=true;const t=p.pairs[0]?.[1];if(t&&e.status<2&&roll(60)===0){e.status=2;t.status=2;count('hawkmen woken');}}};
for(const [n,l] of [['hawkman',{spikes:true}],['hawkman by the lava',{lakes:3}]]){lockstep(n,'hawkman',{...hawk,level:l});beaten(n,'hawkman',{...hawk,level:l});}
// ---- tomb lord and flies
const loose=(type,object,same=(i,t)=>[],mine=()=>[])=>(p,bad)=>{
    const a=p.w.objects.filter(i=>i.type===type&&!i.dead).map(i=>[i.x+(i.fx||0)/256,i.y+(i.fy||0)/256,i.vx,i.vy,...mine(i)].join()).sort().join(' '),b=p.o.every(object).filter(i=>!i.gone).map(i=>[i.x,i.y,F(i.xVel),F(i.yVel),...same(i)].join()).sort().join(' ');
    if(a)count('steps with '+type);return a===b?bad:[...(bad||[]),`${type}: ours ${a}, original ${b}`];
};
const lordEq=(e,t)=>[...basics(e,t),['rest',e.rest,t.attackTimer],['whipped',e.hit,t.whipped]];
const lord=(o={})=>({wide:28,tall:32,compare:lordEq,make:roll=>{const r=roll(100);return both({rest:r},{attackTimer:r});},...o,pair:{live:['oFly'],hide:{},...o.pair},after:(p,e,bad)=>loose('fly','oFly')(p,bad)});
for(const [n,l] of [['tomb lord',{}],['tomb lord by the lava',{lakes:3}]]){lockstep(n,'tombLord',lord({level:l}));beaten(n,'tombLord',lord({level:l}));}
// ---- magma, magma men
const magmaEq=i=>[i.life,i.hp,i.anim/10,i.pic===1,Math.round(i.pull*10/256)],magmaIts=i=>[i.life,i.hp,Math.round(i.image_index*10)/10,!!i.dying,Math.round(i.grav*10)];
const manEq=(e,t)=>[...basics(e,t),['picture',['sMagmaManLeft','sMagmaManWalkL','sMagmaManDie'][e.pic],name(t)],['picture time',e.anim/2,t.image_index]];
const hot={compare:manEq,pair:{live:['oMagma','oMagmaMan'],brief:['oMagma'],hide:{}},after:(p,e,bad)=>loose('magma','oMagma',magmaIts,magmaEq)(p,loose('magmaMan','oMagmaMan',i=>[i.hp,i.status,i.counter],i=>[i.hp,i.status,i.counter])(p,bad))};
lockstep('magma man','magmaMan',{...hot,level:{lakes:2}});beaten('magma man','magmaMan',{...hot,level:{lakes:2}});
lockstep('magma','magma',{...hot,compare:()=>[],make:roll=>{const vx=roll(1800)-900,vy=-roll(1100),g=1+roll(6),hp=20+roll(180);return [{vx,vy,pull:F(g/10),hp},{xVel:vx/256,yVel:vy/256,grav:g*0.1,hp}];},level:{lakes:2}});
// ---- smash traps, with the hero's own lines for the blow, the ceiling and the lava
const smashEq=(e,t)=>[['status',e.status,t.status],['counter',e.counter,t.counter],['speed',e.status===1?e.speed/2:0,e.status===1?Math.max(Math.abs(t.xv),Math.abs(t.yv)):0],['struck',!!e.struck,!!t.hit],...(e.status===1?[['way',e.dir,t.dir]]:[])];
const sunk=(p,e,bad)=>{                             // 0.05 a step: the original adds it as a fraction
    if(!bad||e.status!==X.SUNK)return bad;count('steps in the lava');
    return bad.filter(l=>!/^smashTrap\w* y: /.test(l)||Math.abs(e.y+e.sunk/20-p.pairs[0][1].y)>0.001);
};
const some=l=>l&&l.length?l:null;
const smash={compare:smashEq,after:(p,e,bad)=>some(sunk(p,e,bad)),left:0,wide:16,at:(rows,roll,x,y)=>[x&~15,y&~15],make:roll=>{const d=roll(4);return [{extra:d},{dir:d}];}};
for(const [t,n] of [['smashTrap','smash trap'],['smashTrapLit','lit smash trap']])for(const l of [{},{lakes:3}])lockstep(n+(l.lakes?' over the lava':''),t,({...smash,level:l}));
// At rest as gen.js gives it: a solid cell, and behind it a hiddenCell with whatever was there.
const cell={more:(p,e)=>{const {w}=p,c=e.x>>4,r=e.y>>4,k=w.kind[r*w.cols+c];if(k&&!w.objects.some(q=>q.type==='hiddenCell'&&q.x===e.x&&q.y===e.y))w.spawn('hiddenCell',e.x,e.y,{extra:k,static:true});w.setKind(c,r,X.K.smashTrap);X.settle(e,w);count(e.rests?'cells at rest':'NO CELL');}};
for(const l of [{},{lakes:3}])lockstep('smash trap as a cell'+(l.lakes?' over the lava':''),'smashTrap',({...smash,...cell,level:l}));
// A tomb lord stands in its way.
lockstep('smash trap and tomb lord','smashTrap',({...smash,more:(p,e,roll)=>{
    for(let n=0;n<200;n++){const x=e.x+roll(130)-65,y=e.y+roll(60)-40;if(x<17||y<17||x>360||y>260||p.w.map.hit(x,y,32,32))continue;p.add('tombLord',x,y,{still:true},{});p.pairs.at(-1)[1].frozen=true;return;}
},after:(p,e,bad)=>some((sunk(p,e,bad)||[]).filter(l=>!/^tombLord/.test(l)))}));
T.end();
