// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Creatures of the ice caves beside the original's GML text, step by step. node reference/area-ice-test.js [name part] [seeds] [first seed]
'use strict';
const {frame,basics,rng,F}=require('./area-lockstep'),Z=require('./area-ice'),{byId}=require('./area-oracle');
const key={'#':'brick',B:'border',i:'ice','^':'spikes',t:'thinIce',d:'darkFall',J:'spring',I:'iceMan'};
// 26 by 20 cells: hills of dark stone, columns and ledges of ice, spikes.
function level(seed,{spikes=false,ledges=8,thin=0}={}){
    const roll=rng(seed*31+7,3),R=20,C=26,g=Array.from({length:R},(_,r)=>Array.from({length:C},(_,c)=>r===0||c===0||r===R-1||c===C-1?'B':'.'));
    for(let c=1;c<C-1;c++)for(let r=14;r<R-1;r++)g[r][c]=roll(5)?'#':'i';
    for(let c=1;c<C-1;c++){const h=roll(5);if(h===4)g[13][c]=roll(2)?'#':'i';if(h===4&&roll(3)===0)g[12][c]='i';}
    for(let n=0;n<ledges;n++){const c=1+roll(C-6),r=4+roll(8),l=1+roll(4);for(let i=0;i<l;i++)g[r][c+i]=roll(3)?'i':'#';}
    if(roll(2)){const c=4+roll(14);for(let r=14;r<R-1;r++)for(let x=c;x<c+3;x++)g[r][x]='.';}      // a pit
    if(spikes)for(let c=1;c<C-1;c++)if(g[13][c]==='.'&&'#i'.includes(g[14][c])&&roll(4)===0)g[13][c]='^';
    for(let n=0;n<thin;n++){const c=2+roll(C-8),r=6+roll(6);for(let i=0;i<4;i++)if(g[r][c+i]==='.')g[r][c+i]='t';}
    return g.map(r=>r.join(''));
}
const T=frame({area:Z,key,level,solid:'#it',nr:9}),{lockstep,blows}=T;
const beaten=(n,t,o={})=>lockstep(n+', beaten',t,{...o,each:(p,e,roll,time)=>{o.each?.(p,e,roll,time);blows(p,e,roll);}});
const picture=(e,t,names)=>['picture',names[e.pic],byId[t.sprite_index].name];
const both=(m,n=m)=>[{...m},{...n}],run={make:()=>[{},{}]};
// ---- yeti
const yetiEq=(e,t)=>[...basics(e,t),['whipped',e.hit,t.whipped?Math.max(0,t.alarm):0],['walks',e.pic===1,/Run/.test(byId[t.sprite_index].name)],['throws',e.pic===2,/Throw/.test(byId[t.sprite_index].name)],['look',e.sight,t.sightCounter]];
// What he sees wakes cavemen only; ours sends the look when there is one.
const blind={pair:{hide:{oEnemySight:1,sight:1}}};
lockstep('yeti','yeti',{level:{spikes:true},compare:yetiEq,...run,...blind});beaten('yeti','yeti',{compare:yetiEq,...run,...blind});
// ---- yeti king: 32 by 32
const king={each:p=>{p.o.R.king=p.pairs[0][1];},wide:28,tall:32,compare:(e,t)=>[...basics(e,t),['rest',e.rest,t.attackTimer],['whipped',e.hit,t.whipped]],make:roll=>{const r=roll(100);return both({rest:r},{attackTimer:r});}};
lockstep('yeti king','yetiKing',{...king,pair:{live:[]}});beaten('yeti king','yetiKing',king);
// The same with thin ice in the level: his yell wears it down, and so does the hero.
const thinLevel={level:{thin:9},pair:{hide:{}},start:(p,s,rows)=>{
    Z.setUp(p.w);for(const c of p.o.R.cells)if(c.object==='oThinIce'){c.gone=true;p.o.put('oThinIce',c.x,c.y);}
    p.o.R.cells=p.o.R.cells.filter(c=>!c.gone);p.o.refresh();p.had=p.w.thin.length;
},after:(p,e,bad)=>{
    const a=p.w.thin.map(t=>[(t.i%p.w.cols)*16,((t.i/p.w.cols)|0)*16,t.left].join()).sort().join(' '),b=p.o.every('oThinIce').filter(i=>!i.gone).map(i=>[i.x,i.y,i.thickness].join()).sort().join(' ');
    T.counts['thin ice gone']=(T.counts['thin ice gone']||0)+p.had-p.w.thin.length;p.had=p.w.thin.length;
    return a===b?bad:[...(bad||[]),`thin ice: ours ${a}, original ${b}`];
}};
lockstep('yeti king on thin ice','yetiKing',{...king,...thinLevel});
// ---- the ray and the wave in the hero's own step: oPlayer1 1838-1883
const loose=(type,object)=>(p,bad)=>{
    const a=p.w.objects.filter(i=>i.type===type&&!i.dead).map(i=>[i.x+i.fx/256,i.y+i.fy/256,type==='psychicWave'?0:i.vy].join()).sort().join(' '),b=p.o.every(object).filter(i=>!i.gone).map(i=>[i.x,i.y,type==='psychicWave'?0:F(i.yVel)].join()).sort().join(' ');
    if(a)T.counts[type]=(T.counts[type]||0)+1;return a===b?bad:[...(bad||[]),`${type}: ours ${a}, original ${b}`];
};
const flying=[loose('laser','oLaser'),loose('uFOCrash','oUFOCrash'),loose('psychicWave','oPsychicWave')];
const shot=(live,o)=>({...o,pair:{live},after:(p,e,bad)=>flying.reduce((b,f)=>f(p,b),bad),each:(p,e,roll,t)=>{
    o.each?.(p,e,roll,t);p.lines??=p.o.lines('oPlayer1',1838,1883);
    p.early=()=>{const g=p.o.hero,was=p.w.hero.hp;p.lines(g);if(g.stunned)p.o.wear(g,'sStunL');if(was!==p.o.R.glob.plife)T.counts.struck=(T.counts.struck||0)+1;p.o.refresh();};
}});
// ---- UFO, its wreck, its ray
const ufo={compare:(e,t)=>[...basics(e,t).filter(r=>r[0]!=='counter'&&r[0]!=='facing'),['side',e.side,t.shiftToggle],['shift',e.shift,t.shift],['picture time',e.anim/2,t.image_index]],make:roll=>{const s=roll(2);return [{extra:s?2:1},{shiftToggle:s}];}};
const SHOTS=['oLaser','oUFOCrash','oPsychicWave'];
lockstep('ufo','uFO',shot(SHOTS,ufo));beaten('ufo','uFO',shot(SHOTS,ufo));
// ---- alien, ejected alien, boss
lockstep('alien','alien',{level:{spikes:true},...run});beaten('alien','alien',run);
lockstep('ejected','alienEject',{left:4,up:4,pair:{whole:{oAlien:1}},make:roll=>{const d=roll(2);return [{dir:d},{dir:d}];},compare:(e,t)=>[...basics(e,t).slice(0,3),['dir',e.dir,t.dir],['picture',e.pic,['sAlienEject','sAlienDeploy','sAlienParachute'].indexOf(byId[t.sprite_index].name)]]});
const watch=(live,o)=>({...shot(live,o),pair:{live,oracle:{whole:true}}});
const boss={left:2,wide:32,tall:32,compare:(e,t)=>[['vx',e.vx,F(t.xVel)],['vy',e.vy,F(t.yVel)],['life',Math.max(0,e.hp),Math.max(0,t.hp)],['status',e.status,t.status],['rest',e.rest,t.psychicRecover],picture(e,t,['sAlienBoss','sAlienBossHurt','sAlienBossDie','sAlienBossDead'])]};
lockstep('boss','alienBoss',watch(SHOTS,boss));beaten('boss','alienBoss',watch(SHOTS,{...boss,time:900}));
T.end();
