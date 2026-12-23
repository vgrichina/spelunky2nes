// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Water that runs out, plants and graves that fall, the idol's trap blocks, the ankh: beside the original's text.
// node reference/area-jungle-cells-test.js [levels] [first]
'use strict';
const kit=require('./area-kit'),J=require('./area-jungle'),{kinds,KIND,kindLiquid,kindFlags}=require('../compiler/kinds');
const {createPair,rng}=kit,[,,count='150',first='1']=process.argv,FAULT=process.env.FAULT||'';
const key={'#':'brick',B:'border',w:'water',W:'waterTop',t:'tree',b:'treeBranch',l:'leaves',r:'leavesRight',m:'leavesTop',g:'grave',G:'graveWet','%':'brickWet',S:'spearTop',s:'spearBottom',U:'spearTopWet',T:'trapBlock'};
const COLS=20,ROWS=15;
function level(seed){
    const roll=rng(seed*13+5,6),g=Array.from({length:ROWS},(_,r)=>Array.from({length:COLS},(_,c)=>r===0||c===0||r===ROWS-1||c===COLS-1?'B':r>8?'#':'.'));
    for(let c=1;c<COLS-1;c++)if(!roll(3))g[8][c]='#';
    // pools: where a side or the floor is open the first look at them would empty them, so walls stand around
    for(let n=0;n<2;n++){const c=2+roll(11),l=2+roll(5),d=2+roll(3);for(let x=c;x<c+l;x++)for(let r=9;r<9+d;r++)g[r][x]=roll(7)?(r===9&&g[8][x]!=='#'?'W':'w'):r===9&&g[8][x]!=='#'&&!roll(3)?'G':'%';}
    for(let r=9;r<ROWS-1;r++)for(let c=1;c<COLS-1;c++)if('wW'.includes(g[r][c]))for(const d of [-1,1])if(g[r][c+d]==='.')g[r][c+d]='#';
    for(let c=1;c<COLS-1;c++)for(let r=9;r<ROWS-1;r++)if(g[r][c]==='W')for(let d=-1;d<2;d+=2)for(let x=c+d;g[r][x]==='w';x+=d)g[r][x]='W';
    for(let n=0;n<4;n++){
        const c=2+roll(COLS-5);let r=8;while(r>1&&g[r][c]!=='.')r--;
        if(!'#%'.includes(g[r+1][c]))continue;
        if(roll(3)===0){g[r][c]='g';continue;}
        const h=2+roll(4),twin=roll(2)&&'#%'.includes(g[r+1][c+2])&&g[r][c+2]==='.';let top=r;
        for(let i=0;i<h&&r-i>1;i++){g[r-i][c]='t';if(twin&&g[r-i][c+2]==='.')g[r-i][c+2]='t';top=r-i;}
        for(const [x,k] of [[c-1,'l'],[c+1,twin?'m':'r'],...(twin?[[c+3,'r']]:[])])if(g[top][x]==='.')g[top][x]=k;
        for(const x of [c-1,c+1])if(roll(2)&&g[top+1]?.[x]==='.')g[top+1][x]='b';
    }
    return g.map(r=>r.join(''));
}
// What the original's cells are, in our kinds; tops of the water by their picture.
const NAMES={};kinds.forEach(k=>{if(k.object&&!NAMES[k.object])NAMES[k.object]=k.name.replace('Wet','');});Object.assign(NAMES,{oWaterSwim:'water',oSpearsLeft:null});
function cellsOf(o,n){
    const out=Array(n).fill('');
    for(const i of o.R.cells)if(!i.gone){
        const at=(i.y>>4)*COLS+(i.x>>4),pic=o.picture(i);
        if(i.object==='oWaterSwim')out[at]+='~'+(pic==='sWaterTop'?'^':'');
        else out[at]=(i.object==='oLeaves'?pic:NAMES[i.object])+out[at];
    }
    return out;
}
const LEAF={leaves:'sLeaves',leavesRight:'sLeavesRight',leavesTop:'sLeavesTop'};
function ourCells(w){
    return Array.from(w.kind,k=>{const n=kinds[k].name;if(!k)return '';if(n==='water')return '~';if(n==='waterTop')return '~^';return (LEAF[n]||(n==='border'?'brick':n.replace('Wet','')))+(kindLiquid[k]?'~':'');});
}
let failed=0,digs=0,dried=0,fell=0,longest=0,tops=0,waves=0;
for(let s=Number(first);s<Number(first)+Number(count);s++){
    const rows=level(s),p=createPair({area:J,seed:s,rows,key}),{w,o}=p,roll=rng(s*7+1,9);
    p.view(0,0);p.hero({x:40,y:40,vx:0,vy:0,state:10,facing:1,hp:4,dead:false,stunned:false,stunTimer:0,invincible:9,swimming:false,hidden:false,fallTimer:0});
    const water=o.lines('oGame',97,156),R=o.R;
    const settle=()=>{
        for(let t=0;t<90;t++){
            w.time++;J.after(w);w.changes.length=0;
            for(const i of R.cells.slice())if(!i.gone&&/^o(Tree|TreeBranch|Leaves|Grave)$/.test(i.object)){o.fire(i,'3_0');if(i.gone)R.glob.checkWater=1;}
            water(o.game);R.cells=R.cells.filter(i=>!i.gone);o.refresh();
            if(w.settling.length)longest=Math.max(longest,t);
        }
    };
    const compare=what=>{
        const a=ourCells(w),b=cellsOf(o,w.kind.length),bad=[];
        a.forEach((x,i)=>{
            if(x.includes('~')&&b[i].includes('^')&&x!==b[i]&&x[0]!=='~')b[i]=b[i].replace('^','');       // a wet wall: its water is not seen
            if(b[i][0]==='~'){tops++;if(x!==b[i]&&x[0]==='~'){waves++;return;}}      // the picture only: the original stops looking when no water ran out
            if(x!==b[i])bad.push(`${i%COLS},${(i/COLS)|0}: ours ${x||'nothing'}, original ${b[i]||'nothing'}`);
        });
        if(bad.length){failed++;console.log(`FAIL level ${s}, ${what}: ${bad.slice(0,5).join('; ')}`);if(process.env.SHOW)console.log(rows.join('\n'));return false;}
        return true;
    };
    R.glob.checkWater=1;w.changes.length=0;settle();if(!compare('at the start'))continue;
    for(let n=0;n<12;n++){
        const c=1+roll(COLS-2),r=1+roll(ROWS-2),many=roll(4)?1:3;
        const before=[w.kind.filter(k=>kindLiquid[k]).length,w.kind.filter(k=>/tree|leaves|grave/i.test(kinds[k].name)).length];
        for(let y=r;y<Math.min(ROWS-1,r+many);y++)for(let x=c;x<Math.min(COLS-1,c+many);x++){
            if(!(kindFlags[w.kind[y*COLS+x]]&1))continue;
            digs++;w.setKind(x,y,KIND.empty);const old=R.cells.find(i=>i.x===x*16&&i.y===y*16&&i.object!=='oWaterSwim');if(old)old.gone=true;
        }
        o.refresh();R.glob.checkWater=1;settle();
        dried+=before[0]-w.kind.filter(k=>kindLiquid[k]).length;fell+=before[1]-w.kind.filter(k=>/tree|leaves|grave/i.test(kinds[k].name)).length;
        if(!compare('dig '+n))break;
    }
}
// The idol: his lines 1504 to 1520 and oTrapBlock's step beside idol(); the hero stands anywhere near.
let blocks=0,ghosts=0;
for(let s=1;s<=100;s++){
    const roll=rng(s*77+1,2),g=Array.from({length:ROWS},(_,r)=>Array.from({length:COLS},(_,c)=>r===0||c===0||r===ROWS-1||c===COLS-1?'B':r===9||r===10?roll(6)?'T':'#':'.').join(''));
    const cemetery=s%2,p=createPair({area:J,seed:s,rows:g,key,globals:{cemetary:cemetery}}),{w,o}=p,x=40+roll(240);
    p.view(0,0);p.hero({x:x+roll(9)-4,y:136-roll(40),vx:0,vy:0,state:[10,12,15][roll(3)],facing:1,hp:4,dead:false,stunned:false,stunTimer:0,invincible:9,swimming:false,hidden:false,fallTimer:0});
    Object.assign(o.R.glob,{ghostExists:0});w.cemetery=!!cemetery;w.spawn('goldIdol',x,136);
    for(const i of o.R.cells)if(i.object==='oTrapBlock')Object.assign(i,{dying:0,deathTimer:Math.max(0,40-Math.abs(i.x-(x-8)))});
    o.R.top.room_width=o.R.glob.room_width=COLS*16;
    J.before(w);w.objects.length=0;
    o.lines('oPlayer1',1504,1520)(o.hero);J.idol(w);
    const ghost=w.objects.find(i=>i.type==='ghost'),its=o.every('oGhost')[0];
    if(!!ghost!==!!its||ghost&&(ghost.x!==its.x||ghost.y!==its.y)){failed++;console.log(`FAIL idol ${s}: ghost ours ${ghost&&[ghost.x,ghost.y]}, original ${its&&[its.x,its.y]}`);}
    if(ghost)ghosts++;
    for(let t=0;t<50;t++){
        w.time++;J.before(w);
        for(const i of o.R.cells.slice())if(!i.gone&&i.object==='oTrapBlock'){o.fire(i,'3_0');if(i.gone)blocks++;}
        o.R.cells=o.R.cells.filter(i=>!i.gone);o.refresh();
        const a=ourCells(w),b=cellsOf(o,w.kind.length),k=a.findIndex((v,i)=>v!==b[i]);
        if(k>=0){failed++;console.log(`FAIL idol ${s} step ${t}: ${k%COLS},${(k/COLS)|0}: ours ${a[k]||'nothing'}, original ${b[k]||'nothing'}`);break;}
    }
}
console.log(`the idol taken 100 times: ${blocks} blocks fell, ${ghosts} ghosts`);
// The ankh: his lines 2125 to 2167 beside revive().
{
    const p=createPair({area:J,rows:level(1),key,globals:{hasAnkh:1}}),{w,o}=p,h=w.hero;
    p.view(0,0);p.hero({x:90,y:70,vx:300,vy:-200,state:16,facing:1,hp:0,dead:false,stunned:false,stunTimer:0,invincible:0,swimming:false,hidden:true,fallTimer:30});
    o.put('oEntrance',w.entrance.x-8,w.entrance.y-8);o.R.glob.plife=-3;h.hp=-3;w.equipment.ankh=true;
    o.lines('oPlayer1',2125,2167)(o.hero);const done=J.revive(w),g=o.hero;
    const a=[h.x,h.y,h.vx,h.vy,h.hp,h.invincible,h.fallTimer,!h.hidden,!!h.dead,!!w.equipment.ankh],b=[g.x,g.y,g.xVel*256,g.yVel*256,o.R.glob.plife,g.invincible,g.fallTimer,!!g.visible,!!g.dead,!!o.R.glob.hasAnkh];
    h.hp=0;
    if(!done||a.join()!==b.join()||J.revive(w)){failed++;console.log(`FAIL ankh: ours ${a}, original ${b}`);}else console.log('ankh: '+a);
}
console.log(`${count} levels, ${digs} cells dug, ${dried} cells of water gone, ${fell} plants and graves fallen or dug, of ${tops} pictures of water ${waves} other than the original's, the queue empty after ${longest} steps at most`);
if(failed){console.log(failed+' failed');process.exitCode=1;}else console.log('all equal');
