// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// For the tests of area-*.js: the hooks world.js and creatures.js still need (put in while
// they are loaded, the files stay as they are), and the frame for steps beside the original's text. Load it before anything else.
'use strict';
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const SPRITE={lavaTop:'sLavaTop',lavaSpurt:'sLavaTop',waterTop:'sWaterTop',leavesRight:'sLeavesRight',leavesTop:'sLeavesTop'};
// The hooks as text: [file, what is there, what it becomes, what must be there when the hook is already in].
const hooks=[
    ["world.js","function createWorld(level=1,seed=1,options={}){\n","function createWorld(level=1,seed=1,options={}){\n    if(level>4)require('./area-olmec').install(C);\n","area-olmec"],
    ['world.js',"const i=r*cols+c;if(kind[i]===k)return;","const i=r*cols+c;if(k===KIND.empty)k=C.behind?.(kind[i],world,i)??k;if(kind[i]===k)return;",'C.behind'],
    ['world.js',"        const heads=objects.filter(p=>p.type==='giantTikiHead'&&!p.dead);","        if(area)C.idol?.(world);\n        const heads=objects.filter(p=>p.type==='giantTikiHead'&&!p.dead);",'C.idol'],
    ['world.js',"for(const o of objects.slice())stepObject(o);","if(area)C.before?.(world);for(const o of objects.slice())stepObject(o);if(area)C.after?.(world);",'C.before'],
    ['world.js',"if((o.type==='bomb'||o.type==='arrow')&&o.fuse!==undefined","if((o.type==='bomb'||o.type==='arrow'||o.type==='fireFrogBomb')&&o.fuse!==undefined",'fireFrogBomb'],
    ['world.js',"C.hit(p,world,1,'projectile',o.x);o.vx=","C.hit(p,world,1,'projectile',o.x,o);o.vx=","'projectile',o.x,o)"],
    ['world.js',"C.hit(target,world,1,'projectile',o.x);o.vx=","C.hit(target,world,1,'projectile',o.x,o);o.vx=","'projectile',o.x,o)"],
    ['world.js',"if(o.type==='arrow'){if(o.fuse!==undefined)detonate(o);else remove(o);return;}","if(o.type==='arrow'||o.type==='fishBone'){if(o.fuse!==undefined)detonate(o);else remove(o);return;}","'fishBone'"],
    // The ice caves: blocks that fall before the hero's step.
    ['world.js',"replace(/^./,x=>x.toLowerCase())","replace(/^(UFO|.)/,x=>x.toLowerCase())",'(UFO|.)'],
    ['world.js',"'paste','udjatEye','kapala']);","'paste','udjatEye','kapala','ankh','crown']);","'ankh','crown'"],
    ['world.js',"        H.step(h,map,motion,","        if(area)C.solids?.(world);\n        H.step(h,map,motion,",'C.solids'],
    // Mattocks break the blocks that move too, all but Olmec.
    ['world.js',"if(hit.movable)remove(hit);","if(hit.movable||area&&(hit.id||hit.ownerId)&&hit.type!=='olmec')remove(objects.find(o=>o.id===hit.ownerId)||hit);else if(area&&C.resting?.(world,hit))remove(objects.find(o=>o.x===hit.c*16&&o.y===hit.r*16&&/^smashTrap/.test(o.type)));",'hit.ownerId'],
    // Olmec: no ghost, gold counts as in a fifth area, he sleeps and has the view while Olmec wakes, view borders of 64.
    ['world.js',"if(level>1&&!h.dead&&!world.equipment.crown){","if(level>1&&level!==16&&!h.dead&&!world.equipment.crown){",'level!==16'],
    ['world.js',"const area=Math.min(4,(level-1)>>2),","const area=level>15?4:Math.min(4,(level-1)>>2),",'level>15?4'],
    ['world.js',"world.step=function(pad=0){\n","world.step=function(pad=0){\n        if(area&&C.asleep?.(world))pad&=START;\n",'C.asleep'],
    ['world.js',"function camera(){\n","function camera(){\n        if(area&&C.camera?.(world))return;\n",'C.camera'],
    ['world.js',"h.y<y+96?h.y-96:h.y>y+144?h.y-144:y","h.y<y+(world.edge||96)?h.y-(world.edge||96):h.y>y+240-(world.edge||96)?h.y-240+(world.edge||96):y",'world.edge'],
    // The temple: sceptre, favours, worth of the crystal skull; and gold in the walls of all later areas.
    ['world.js',"        if(!weaponTypes.has(o.type)){\n","        if(area&&C.use?.(o,world,pad,ducks()))return;\n        if(!weaponTypes.has(o.type)){\n",'C.use'],
    ['world.js',"(o.type==='shopkeeper'?12:o.type==='caveman'?2:1)","(area&&C.favor?C.favor(o):o.type==='shopkeeper'?12:o.type==='caveman'?2:1)",'C.favor'],
    ['world.js',"collectMoney(5000*(area+1),'idols');world.stats.idolsConverted++;remove(o);\n","collectMoney(o.worth||5000*(area+1),'idols');world.stats.idolsConverted++;remove(o);\n","o.worth"],
    ['world.js',"collectMoney(5000*(area+1),'idols');world.stats.idolsConverted++;remove(o);message('Idol sold'","collectMoney(o.worth||5000*(area+1),'idols');world.stats.idolsConverted++;remove(o);message('Idol sold'",'o.worth'],
    ['world.js',"o.worth||5000*(area+1),'idols');world.stats.idolsConverted++;remove(o);\n","o.worth||5000*(area+1),o.skull?'skulls':'idols');world.stats.idolsConverted++;remove(o);\n","o.skull"],
    ['world.js',"if(o.o==='oBrick'&&(o.sprite==='sBrickGold'||o.sprite==='sBrickGoldBig')){","if(/^s(Brick|Lush|Dark|Temple)Gold(Big)?$/.test(o.sprite)){",'|Temple)Gold'],
    ['world.js',"'shotgun','bow','key','mattockHead'","'shotgun','bow','sceptre','key','mattockHead'","'bow','sceptre'"],
    ['world.js',"goldCells[i]=o.sprite==='sBrickGoldBig'?2:1;","goldCells[i]=o.sprite.endsWith('Big')?2:1;","endsWith('Big')"],
];
// A planted fault for area-faults.js: FAULT='[file, text, other text]'.
if(process.env.FAULT){const [file,from,to]=JSON.parse(process.env.FAULT);hooks.push([file,from,to,'\0']);}
const left=[];
const load=Module._extensions['.js'];
Module._extensions['.js']=function(module,file){
    const mine=hooks.filter(h=>path.join(__dirname,h[0])===file);
    if(!mine.length)return load(module,file);
    let text=fs.readFileSync(file,'utf8');
    for(const [name,from,to,sign] of mine){
        if(sign!=='\0'&&text.includes(to))continue;
        if(!text.includes(from)){if(text.includes(sign))continue;throw Error('hook: its place in '+name+' is gone: '+from);}
        text=text.replace(from,()=>to);left.push(from);
    }
    module._compile(text,file);
};
const {kinds,KIND}=require('../compiler/kinds');
// The random numbers of CONTRACTS.md, as in world.js.
function rng(seed,level=5){
    let x=(seed^(level*0x9e37))&65535,w=(seed>>>16)&65535;
    if(!x)x=1;
    return n=>{x=(x^(x<<7))&65535;x^=x>>>9;x=(x^(x<<8))&65535;w=(w+0x6487)&65535;return Math.floor(((x+w)&65535)*n/65536);};
}

// ---- two worlds side by side: ours, and the original's text in area-oracle.js. The hero is a puppet: every step both get the same one.
const F=v=>Math.round(v*256);
const capital=t=>'o'+t[0].toUpperCase()+t.slice(1);
const RENAME={looseRope:'oRopeThrow',spears:'oSpearsLeft',sight:'oEnemySight',ufo:'oUFO',ufoCrash:'oUFOCrash'};
const objectOf=t=>RENAME[t]||capital(t);
// Ducking at a speed of 3 or more he is drawn running (characterSprite.gml). Below that he crawls: the box of that picture is up to 3 pixels
// other than that of sDuckLeft, from picture to picture; here it is always that of sDuckLeft.
const HEROES={10:'sStandLeft',11:'sRunLeft',12:'sDuckLeft',13:'sLookLeft',14:'sClimbUp',15:'sJumpLeft',16:'sFallLeft'};
// rows: a picture of the level in letters; key: letter to kind.
function createPair({area,seed=1,level=5,rows,key,globals={},live=[],oracle={},path:rooms,hide={},whole={},brief=[]}){
    const W=require('./world'),A=require('./area-oracle'),C=require('./creatures');
    area.install?.(C);
    const cols=rows[0].length,kind=new Uint8Array(cols*rows.length);
    rows.forEach((row,r)=>{for(let c=0;c<cols;c++)kind[r*cols+c]=KIND[key[row[c]]]??0;});
    const w=W.createWorld(level,seed,{map:{cols,rows:rows.length,kind,look:new Uint8Array(kind.length),things:Uint8Array.of(0),path:rooms||Array.from({length:4},()=>Array(4).fill(0)),start:{col:1,row:1}}});
    const ours=[],a=rng(seed,level),b=rng(seed,level);
    w.roll=n=>{const r=a(n);ours.push([n,r]);return r;};
    w.original=true;                                 // our own rules (BURSTS, WAITS, TRAPS_AWAKE) are off beside the original
    Object.assign(w,{money:globals.money??0,ropes:globals.rope??4,bombs:globals.bombs??4});
    if(globals.hasSpikeShoes)w.equipment.spikeShoes=true;
    let quiet=seed*7919+1;const quietRoll=n=>{quiet=(quiet*1103515245+12345)&0x7fffffff;return Math.floor((quiet>>8)%n);};
    const o=A.createArea({roll:b,quietRoll,live,width:cols*16,height:rows.length*16,globals:{levelType:Math.min(4,(level-1)>>2),currLevel:level,...globals},...oracle});
    for(let i=0;i<w.kind.length;i++)if(w.kind[i]){
        const k=kinds[w.kind[i]];if(!k.object)continue;
        const x=(i%cols)*16,y=((i/cols)|0)*16,cell=o.cell(k.object,x,y);if(k.name==='border')cell.invincible=1;if(SPRITE[k.name])o.wear(cell,SPRITE[k.name]);
        if(k.name.endsWith('Wet'))o.cell('oWaterSwim',x,y);
    }
    for(const p of w.objects)if(p.type==='pushBlock')p.twin=o.cell('oPushBlock',p.x,p.y,{xVel:0,yVel:0});
    const pairs=[];
    const pair={w,o,pairs,ours,seen:new Set(),
        // One creature in both; `mine` are fields of ours, `its` those of the original.
        add(type,x,y,mine={},its={}){
            const e=w.spawn(type,x,y,{extra:1,...mine});
            o.R.quiet=true;const live_=o.put(objectOf(type),x,y,{});o.R.quiet=false;
            Object.assign(live_,{facing:e.facing<0?0:1},its);ours.length=o.rolls.length=0;
            pairs.push([e,live_]);return e;
        },
        hero(p){
            Object.assign(w.hero,p);const h=o.hero,q=w.hero;
            Object.assign(h,{x:q.x,y:q.y,xVel:q.vx/256,yVel:q.vy/256,state:q.state,facing:q.facing<0?18:19,dead:q.dead?1:0,stunned:q.stunned?1:0,stunTimer:q.stunTimer,invincible:q.invincible,
                swimming:q.swimming?1:0,visible:q.hidden?0:1,fallTimer:q.fallTimer});
            Object.assign(h,{collisionBoundsOffsetLeftX:-q.half,collisionBoundsOffsetRightX:q.half,collisionBoundsOffsetTopY:-q.top,collisionBoundsOffsetBottomY:8,jumpTime:9,jumpTimeTotal:9});
            q.slides=Math.abs(q.vx)>=768;o.wear(h,q.stunned?'sStunL':q.state===12&&Math.abs(q.vx)>=768?'sRunLeft':HEROES[q.state]);o.R.glob.plife=q.hp;
        },
        view(x,y){w.viewX=x;w.viewY=y;o.view.view_xview=x;o.view.view_yview=y;},
        // One step of both; gives the first difference, or null. compare(e, twin) may add fields.
        step(compare,area_=area){
            w.time++;w.changes.length=0;o.game.time=w.time;ours.length=0;
            const before=new Set(w.objects);
            area_.solids?.(w);
            o.rolls.length=0;
            // The game's own step comes first: it moves the solids that can move (gameStepEvent.gml).
            if(o.every('oMovingSolid').length||o.every('oIceBlock').length){o.game.time=w.time-1;o.script('gameStepEvent',o.game);}
            pair.early?.();pair.early=null;const first=o.rolls.slice();
            area_.before?.(w);
            for(const p of w.objects.slice())if(!p.dead&&!p.still&&(C.has(p.type)||area_.moves?.(p)))C.step(p,w);
            area_.after?.(w);
            o.step();o.rolls.unshift(...first);
            pair.blow?.();pair.blow=null;                      // blows, on both sides after the steps
            const bad=[];
            const eq=(what,x,y)=>{if(x!==y)bad.push(`${what}: ours ${x}, original ${y}`);};
            const h=w.hero,g=o.hero;
            for(const [n,x,y] of [['hero x',h.x+(w.carry?.x||0)/256,g.x],['hero y',h.y+(w.carry?.y||0)/256,g.y],['hero vx',h.vx,F(g.xVel)],['hero vy',h.vy,F(g.yVel)],['hero life',Math.max(0,h.hp),Math.max(0,o.R.glob.plife)],
                ['hero invincible',h.invincible,g.invincible],['hero fall',h.fallTimer,g.fallTimer],['hero stunned',!!h.stunned,!!g.stunned],
                ['money',w.money,o.R.glob.money],['ropes',w.ropes,o.R.glob.rope],['bombs',w.bombs,o.R.glob.bombs]])eq(n,x,y);
            for(const [e,t] of pairs){
                eq(e.type+' gone',!!e.dead,!!t.gone);if(e.dead||t.gone)continue;
                eq(e.type+' x',e.x+(e.fx||0)/256,t.x);eq(e.type+' y',e.y+(e.fy||0)/256,t.y);
                for(const [n,x,y] of compare?compare(e,t):[])eq(e.type+' '+n,x,y);
            }
            const text=l=>l.map(r=>r[0]+':'+r[1]).join(' ');
            eq('rolls',text(ours),text(o.rolls));
            // brief: of these, what goes in the step it came in shows in the rolls only.
            const fresh=w.objects.filter(p=>!before.has(p)&&!(hide[p.type])&&!(p.dead&&brief.includes(objectOf(p.type)))).map(p=>`${objectOf(p.type)} ${p.x+(p.fx||0)/256},${p.y+(p.fy||0)/256} ${p.vx||0},${p.vy||0}`).sort().join('; ');
            const its=o.created.filter(p=>!hide[p.object]&&!(p.gone&&brief.includes(p.object))).map(p=>`${p.object} ${whole[p.object]?o.R.round(p.x):p.x},${whole[p.object]?o.R.round(p.y):p.y} ${F(p.xVel||0)},${F(p.yVel||0)}`).sort().join('; ');
            eq('new things',fresh,its);
            for(let i=w.objects.length-1;i>=0;i--)if(w.objects[i].dead)w.objects.splice(i,1);
            return bad.length?bad:null;
        }};
    return pair;
}
const basics=(e,t)=>[['vx',e.vx,F(t.xVel)],['vy',e.vy,F(t.yVel)],['status',e.status,t.status],['counter',e.counter,t.counter],['life',Math.max(0,e.hp),Math.max(0,t.hp)],['facing',e.facing<0?0:1,t.facing]];
module.exports={hooks,left,rng,createPair,basics,objectOf};
