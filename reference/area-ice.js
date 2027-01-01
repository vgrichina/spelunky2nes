// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Creatures, traps and cells of the ice caves, levels 9-12, with the yeti lair and the alien ship.
// Same rules of writing and same interface as area-jungle.js; install(C) puts both in. solids(w) comes before the hero's step.
// Line numbers are those of build/orig/objects/*.gml. Proof beside the original's text: area-ice-test.js.
'use strict';
const H=require('./hero'),C=require('./creatures'),A=require('./area-jungle');
const {SOLID,WEB,overlaps}=require('./hero-map');
const {KIND}=require('../compiler/kinds');
const {things,THING}=require('../compiler/things').romThings(true);
const {box,active,move,fall,canStomp,bite,tumble,slow,carried,released,toward,within,apart,itemBox,bodyBox}=A.parts;
const F=H.math.scalar,mul=H.math.mul,S=A.S;
const id=name=>KIND[name]??-1;
// Dark stone and the ship's walls are `brick`, LOOK tells them apart. Ice is a kind: it is slippery, and the yeti king's yell loosens it.
const K=Object.fromEntries('ice thinIce darkFall iceBottom springTrap barrierEmitter barrier moaiInside moaiIce moaiExit exit'.split(' ').map(n=>[n,id(n)]));
const Y={IDLE:0,WALK:1,THROW:3},R={IDLE:0,WALK:1,TURN:2,ATTACK:3},U={SEARCH:0,DESTROY:1,BLAST:2},E={EJECT:0,FLOAT:2};
// hp, the box that meets walls, gravity, and the boxes of the pictures.
const FULL=[0,0,16,16],LEFT=[1,0,31,32],RIGHT=[0,0,31,32],BOSS=[1,1,31,31];
const specs={
    yeti:[5,2,0,12,16,154,[FULL,FULL,[0,0,18,16],[-2,7,20,9],[0,2,16,14],[0,1,16,12],FULL,FULL,[-2,7,20,9],[0,3,16,13],[0,3,16,13]]],
        // standing, running, throwing, stunned, bouncing, falling, dying left, dying right, dead, held, held dead
    yetiKing:[30,6,0,20,32,154,[LEFT,LEFT,LEFT,LEFT,RIGHT,RIGHT,RIGHT,RIGHT]],          // standing, walking, turning to the other side, yelling: left, then right
    ufo:[1,4,2,8,12,0,[[0,1,16,12],[0,2,16,12]]],                                       // flying, charging the ray
    ufoCrash:[1,0,4,15,10,154,[[0,4,15,10]]],
    laser:[1,-4,-4,8,8,154,[[-4,-4,8,8]]],
    alien:[1,2,6,12,10,154,[[3,5,10,11]]],
    alienEject:[1,-4,-4,8,8,128,[[-5,-4,10,11],[-5,-6,10,13],[-5,-12,10,17]]],          // thrown out, unfolding, under his parachute
    alienBoss:[10,0,0,32,32,154,[BOSS,BOSS,BOSS,[1,22,31,10]]],                         // sitting, hurt, dying, dead
    psychicWave:[1,-6,-6,12,12,0,[[-6,-6,12,12]]],
    barrierEmitter:[1,0,0,16,16,0,[FULL]],barrier:[1,3,0,9,48,0,[[3,0,9,48]]],
    iceBlock:[1,0,0,16,16,154,[FULL]],darkFall:[1,0,0,16,9,256,[[0,0,16,9]]]
};
const LENGTH={yeti:[1,4,7,5,1,1,1,1,1,5,1],yetiKing:[1,8,5,13,1,8,5,13],alienBoss:[4,5,9,1]};   // pictures of each loop
const EFFECT=new Set(['laser','psychicWave','ufoCrash','alienEject','barrierEmitter','barrier']),BLOCK=new Set(['iceBlock','darkFall']);
const has=type=>Object.hasOwn(specs,type);
const picture=o=>{const [x,y,w,h]=specs[o.type][6][o.pic];return {x:o.x+x,y:o.y+y,w,h};};
const meets=(o,h)=>overlaps(picture(o),A.heroBox(h));
const bodyOf=(p,w)=>w?.nes?box(p):           // w.nes: rays, wrecks and waves meet the box that a whip or bullet meets
    has(p.type)?picture(p):A.has(p.type)?A.picture(p):p.type in {caveman:1,damsel:1,shopkeeper:1}?bodyBox(p):box(p);
const loaded=(p,w)=>!w.nes||p.slot!==undefined||p.source===255;          // w.nes: those far away are not there yet
const enemy=p=>!p.dead&&p.category==='creature'&&p.type!=='damsel'&&p.type!=='ghost'&&p.type!=='fakeBones';   // oEnemy; oFakeBones.gml: its parent is none
// Places with a fraction: o.x, o.y are whole, o.fx, o.fy the rest in 1/256. The original rounds to the even pixel at a half.
const rounded=(v,f)=>v+(f>128||f===128&&(v&1)?1:0);
function glide(o,vx,vy){o.fx+=vx;o.x+=o.fx>>8;o.fx&=255;o.fy+=vy;o.y+=o.fy>>8;o.fy&=255;}
const seen=o=>({x:rounded(o.x,o.fx),y:rounded(o.y,o.fy)});

function init(type,roll,props={}){
    if(!has(type))return {};
    const [hp,ox,oy,w,h]=specs[type];
    const o={hp,ox,oy,w,h,status:0,counter:0,facing:1,static:false,category:EFFECT.has(type)?'effect':BLOCK.has(type)?'solid':'creature',active:false,bounced:false,deadBody:false,hit:0,pic:0};
    switch(type){
    case 'yeti':o.vx=640;o.anim=0;o.sight=0;break;
    case 'yetiKing':o.vx=640;o.anim=0;o.rest=0;o.pic=4;break;
    case 'alien':o.vx=640;break;
    case 'ufo':o.side=props.extra===undefined?roll(2):props.extra===1?1:0;o.shift=0;o.anim=0;break;  // extra: shiftToggle, see compiler/things.js
    case 'alienEject':o.vy=-1536;o.dir=roll(2);o.fx=o.fy=o.anim=0;break;
    case 'laser':case 'ufoCrash':o.fx=o.fy=0;break;
    case 'psychicWave':o.fx=o.fy=o.grown=0;break;
    case 'alienBoss':o.vx=640;o.facing=-1;o.rest=100;o.anim=0;break;
    case 'iceBlock':o.movable=true;break;
    }
    return o;
}
const addBlock=(w,type,x,y)=>{const o=w.spawn(type,x,y);w.map.blocks.push(o);return o;};
const kill=A.parts.kill;
// The animation: steps of a picture, in `size` parts. True when the loop ends.
function plays(o,n,size){const all=LENGTH[o.type][o.pic]*size;o.anim+=n;if(o.anim<all)return false;o.anim-=all;return true;}

// ---- oYeti
function yeti(o,w){
    const m=w.map,roll=w.roll;
    if(o.held)carried(o,w);
    const g=A.common(o,w,154,true),c=move(o,w);
    if(!o.held)fall(o,g);
    if(c.bottom&&o.status!==S.STUNNED)o.vy=0;
    if(o.status<S.STUNNED&&o.hp<1)o.status=S.DEAD;
    if(m.point(o.x+8,o.y+(o.status>=S.STUNNED?12:8))&&(o.status>=S.STUNNED||!o.held)){released(o,w);w.blood(o,3);w.remove(o);return;} // crushed: nobody's kill
    const rest=()=>{o.status=Y.IDLE;o.counter=20+roll(31);o.vx=0;};
    // Looks along the row. The look wakes cavemen near the hero, never a yeti: without a caveman there is none to send.
    const look=()=>{if(o.sight>0)o.sight--;else{o.sight=5;if(w.objects.some(p=>p.type==='caveman'&&!p.dead&&(!w.nes||p.slot!==undefined||p.source===255)))w.spawn('sight',o.x,o.y,{vx:o.facing*2560});}};
    if(o.status===Y.IDLE){
        o.bounced=false;
        if(c.bottom&&(m.point(o.x-1,o.y)||m.point(o.x+16,o.y))){o.vy=-1536;o.vx=o.facing*256;o.counter-=10;}
        if(o.vy<0&&c.top)o.vy=0;
        if(c.bottom&&o.counter>0)o.counter--;
        if(o.counter<1){o.facing=roll(2)?1:-1;o.status=Y.WALK;}
        look();
    }else if(o.status===Y.WALK){
        if(c.left||c.right)o.facing=-o.facing;
        if(c.bottom){
            if(roll(100)===0)rest();
            else{o.vx=o.facing*384;if(!m.point(o.x+(o.facing<0?-1:16),o.y+16))rest();}
        }
        look();
    }else if(o.status===S.STUNNED){
        o.pic=!o.vx&&o.hp>0?3:o.bounced?o.vy<0?4:5:o.vx?6:7;
        if(c.bottom&&!o.bounced){o.bounced=true;w.blood(o,1,true);}
        if(o.held||c.bottom){
            if(o.counter>0)o.counter--;
            else if(o.hp>0){o.status=Y.IDLE;released(o,w);}
        }
    }else if(o.status===S.DEAD){
        if(!o.deadBody){o.deadBody=true;if(!o.noKill){w.stats.kills++;w.stats.yetiKills=(w.stats.yetiKills||0)+1;}}
        o.pic=8;
        if(o.vx>0||o.vy>0)o.status=S.STUNNED;
    }
    if(o.status>=S.STUNNED){tumble(o,c);if(!o.vx&&!o.vy&&o.hp<1)o.status=S.DEAD;}
    o.vx=slow(o.vx);
    if(o.status<S.STUNNED&&o.status!==Y.THROW)o.pic=o.vx?1:0;
    if(o.held)o.pic=o.hp>0?9:10;
}
function yetiTouch(o,w){                            // 4_271
    const h=w.hero;
    if(!meets(o,h)||Math.abs(h.x-o.x-8)>8)return;
    if(!h.stunned&&canStomp(o,h,5)){
        if(o.status>=S.STUNNED)return;
        h.vy=-1536-mul(h.vy,0.2);o.hp-=((h.fallTimer+15)>>4)*(w.equipment.spikeShoes?3:1);h.fallTimer=0;if(w.equipment.spikeShoes)w.blood(o,1);
        o.status=S.STUNNED;o.counter=200;o.vy=-1536;o.vx+=h.x<o.x+8?256:-256;
    }else if(!h.invincible&&o.status<S.STUNNED){
        if(w.map.point(o.x+8,o.y-4))bite(o,h);       // no room to throw him
        else if(o.status!==Y.THROW){
            const right=h.x>o.x+8;
            o.status=Y.THROW;o.vx=0;o.facing=right?1:-1;o.pic=2;
            h.x=o.x+(right?0:16);h.y=o.y;h.vy=-1536;h.vx=right?1536:-1536;h.stunned=true;h.bounced=false;h.wallHurt=1;
            if(w.held?.type==='goldIdol')w.held.y-=8;    // oYeti.gml 399
            w.drop(h.vx,h.vy);
        }
    }
}

// ---- oYetiKing. Pictures 0-3 look left, 4-7 right.
function yetiKing(o,w){
    const h=w.hero,m=w.map,roll=w.roll;
    let g=154;if(active(o,w))g=A.common(o,w,154);
    if(!w.nes&&!active(o,w,36,0))return;
    const c=move(o,w);fall(o,g);
    if(m.point(o.x+16,o.y+16))o.hp=0;
    if(o.hp<1){
        for(let i=0;i<4;i++){
            const type=roll(12)===0?'spikeShoes':roll(2)===0?'sapphireBig':'ropePile',vx=F(roll(4)-roll(4)),vy=-F(1+roll(2));
            w.spawn(type,o.x+16,o.y+16,{vx,vy,cost:0,forSale:false});
        }
        if(o.status===R.ATTACK&&o.anim>=28&&o.anim<=48)w.yell=true;      // his event goes on: thin ice still suffers, the walls no more
        w.blood(o,3);kill(o,w);return;
    }
    if(c.bottom)o.vy=0;
    if(o.rest>0)o.rest--;
    if(o.hit>0)o.hit--;
    if(o.status===R.IDLE){
        if(o.counter>0)o.counter--;
        if(o.counter<=0)o.status=R.WALK;
    }else if(o.status===R.WALK){
        if(o.counter>0)o.counter--;
        const f=o.facing,ahead=(h.x-o.x-16)*f,dy=h.y-o.y;
        if((f<0?c.left:c.right)||ahead<0&&Math.abs(dy-32)<16&&o.counter===0){o.pic=f<0?2:6;o.status=R.TURN;o.counter=30;}
        else if(ahead>0&&Math.abs(dy-16)<32&&o.rest===0){o.status=R.ATTACK;o.pic=f<0?3:7;o.anim=-1;o.vx=0;}
        else o.vx=f*256;
    }else if(o.status===R.TURN)o.vx=0;
    else{
        o.vx=0;o.rest=100;
        if(o.anim>=28&&o.anim<=48)yell(o,w);         // pictures 7 to 12, ten steps
    }
    const b=box(o);if(m.hit(b.x,b.y,b.w,b.h))o.y-=2;
    if(o.status===R.WALK||o.status===R.IDLE)o.pic=(o.facing<0?0:4)+o.status;
}
// Ice within 96 pixels, not above him, row by row (the original draws for every ice cell of the level and looks then): one cell in 60 comes loose in each of the ten steps. All thin ice near the view loses 2.
// w.nes: of the 13 x 13 cells around him one or two rows in each of the ten steps, and two of 13 come loose, at most 4 wait at a time: loosen() makes blocks of them before the next step.
function yellRows(o,w){
    const n=(o.anim-29)>>1,l=w.loosened||=[];w.yell=true;
    for(const i of n<3?[n,n+10]:[n])for(let j=0;j<13;j++){
        const c=(o.x>>4)+j-6,r=(o.y>>4)+i-6,dx=c*16-o.x;
        if(c<0||r<0||c>=w.cols||r>=w.rows||dx>=-8&&dx<=24||!within(dx,r*16-o.y,96)||w.kind[r*w.cols+c]!==K.ice||l.length>3)continue;
        if(w.roll(13)<2)l.push({c,r});
    }
}
function yell(o,w){
    if(w.nes){yellRows(o,w);return;}
    const c0=Math.max(0,(o.x-95)>>4),c1=Math.min(w.cols-1,(o.x+95)>>4),r0=Math.max(0,(o.y-95)>>4),r1=Math.min(w.rows-1,(o.y+95)>>4);
    for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){
        const k=w.kind[r*w.cols+c],x=c*16,y=r*16;
        if(k!==K.ice||Math.abs(o.x+8-x)<=16||!within(x-o.x,y-o.y,96)||w.roll(60)!==0)continue;
        w.setKind(c,r,KIND.empty);addBlock(w,'iceBlock',x,y);
    }
    w.yell=true;
}
function kingTouch(o,w){
    const h=w.hero;
    if(!meets(o,h)||Math.abs(h.x-o.x-16)>16)return;
    if(canStomp(o,h,8)){
        h.vy=-1536-mul(h.vy,0.2);o.hp-=((h.fallTimer+15)>>4)*(w.equipment.spikeShoes?3:1);h.fallTimer=0;o.noKill=false;w.blood(o,1);
    }else if(!h.invincible){const hp=h.hp;bite(o,h,h.y<o.y);if(hp>0){h.hp=hp-2;h.dead=h.hp<=0;}}
}

// ---- oUFO, oUFOCrash, oLaser
function ufo(o,w){
    const h=w.hero;
    if(!active(o,w))return;
    const c=move(o,w);
    if(o.hp<1){                                     // the dying one still fires: his event goes on
        if(o.status===U.BLAST&&o.anim===32)laser(w.spawn('laser',o.x+8,o.y+16),w);
        kill(o,w);crash(w.spawn('ufoCrash',o.x,o.y),w);return;}
    const drift=far=>{                              // to and fro; a wall turns it
        const d=o.side?-1:1;o.vx=d*256;o.shift+=d;
        if(o.shift*d>=far){o.side^=1;if(far===32&&(h.x-o.x)*d>0)o.shift=0;}
        const b=box(o);
        if(w.map.hit(b.x-1,b.y,1,b.h)){o.x++;b.x++;o.side=0;o.shift=-far;}
        if(w.map.hit(b.x+b.w,b.y,1,b.h)){o.x--;o.side=1;o.shift=far;}
    };
    if(o.status===U.DESTROY){
        o.vy=0;drift(64);
        if(Math.abs(h.x-o.x-8)<8)o.status=U.BLAST;
        if(h.y<o.y||o.y<h.y-96)o.status=U.SEARCH;
    }else if(o.status===U.BLAST){
        o.vx=o.vy=0;o.pic=1;
        if(o.anim===32)laser(w.spawn('laser',o.x+8,o.y+16),w);     // ray, wreck and wave take their first step at once
    }else if(!h.swimming&&!h.dead){
        const up=o.y>h.y-48;
        if(o.vy===(up?512:-512))o.status=U.DESTROY;
        o.vy=up?-512:512;drift(32);
    }
}
function ufoAnim(o){                                // 8 and 20 pictures of two steps; the count goes on when the picture changes
    if(++o.anim<(o.pic?40:16))return;
    o.anim=0;if(o.pic){o.status=U.DESTROY;o.pic=0;}
}
function crash(o,w){
    if(o.dead)return;                               // there was no room for it
    glide(o,0,o.vy);if(o.vy<1536)o.vy+=154;
    const p=seen(o),b={x:p.x,y:p.y+4,w:15,h:10};
    if(w.map.hit(b.x,b.y,b.w,b.h)||w.objects.some(p=>enemy(p)&&loaded(p,w)&&overlaps(bodyOf(p,w),b))){explode(w,p.x+8,p.y+8);w.remove(o);}
}
const explode=(w,x,y)=>w.detonate(w.spawn('bomb',x,y));
// Creatures before damsels: the order of the original's events.
const struckBy=w=>[...w.objects.filter(p=>p.type!=='damsel'),...w.objects.filter(p=>p.type==='damsel')];
function laser(o,w){
    if(o.dead)return;
    glide(o,0,o.vy);o.vy+=154;if(o.vy>1024)o.vy=0;
    const m=w.map,p=seen(o),b={x:p.x-4,y:p.y-4,w:8,h:8},wall=m.hit(b.x,b.y,b.w,b.h);
    if(wall&&w.nes){                                // w.nes: it goes just before the creatures' next turn: 4 cells and a block at most, other rays wait
        const q=w.rayBreaks||=[],cell=wall.c!==undefined;
        if(cell&&!(w.map.flags(wall.c,wall.r)&2)){w.remove(o);return;}
        if(q.filter(b=>(b.c!==undefined)===cell).length>=(cell?4:1))return;
        q.push(wall);w.remove(o);return;
    }
    if(wall){                                       // one cell of any wall that can break
        if(wall.c===undefined){if(wall.movable||wall.type==='darkFall')w.remove(wall);}
        else{if(w.goldCells)w.goldCells[wall.r*w.cols+wall.c]=0;w.breakCell(wall.c,wall.r);}   // gold in it is lost
        w.remove(o);return;
    }
    for(const p of struckBy(w)){
        if(p.dead||p.type==='ufo'||p.invincible||p.type!=='damsel'&&!enemy(p)||!loaded(p,w)||!overlaps(bodyOf(p,w),b))continue;
        beamed(p,w);
        w.remove(o);return;
    }
}
function beamed(p,w){
    p.hp-=3;p.vx=-256;p.vy=-1536;
    // w.nes: as with the piranha's bite, a caveman lies dead at once, not after his next step
    if(w?.nes&&p.type==='caveman'&&p.hp<=0&&!p.deadBody){p.deadBody=true;if(p.status===98)p.falls=true;else{p.status=99;w.stats.kills++;w.stats.cavemanKills=(w.stats.cavemanKills||0)+1;}}   // falls: he counts when he comes to rest
}

// ---- oAlien, oAlienEject
function alien(o,w){
    const m=w.map,roll=w.roll;
    A.common(o,w,154);
    const c=move(o,w),wall=dx=>m.point(o.x+dx,o.y),floor=dx=>m.point(o.x+dx,o.y+16);
    if(m.point(o.x+8,o.y+8))o.hp=0;
    if(o.hp<1){w.blood(o,3);kill(o,w);return;}
    o.vy=c.bottom?0:w.nes?Math.min(2560,o.vy+154):o.vy+154;               // w.nes: 10 a step at most, as the others. His own code knows no limit
    if(o.status===Y.IDLE){
        if(o.counter>0)o.counter--;
        if(o.counter===0){o.facing=roll(2)?1:-1;o.status=Y.WALK;}
    }else{
        if(c.right)o.facing=-1;
        if(c.left)o.facing=1;
        const lw=wall(-1),lf=floor(-1),rw=wall(16),rf=floor(16);
        if(o.facing<0&&!lw&&!lf)o.facing=1;
        else if(o.facing>0&&!rw&&!rf)o.facing=-1;
        if((!lf||lw)&&(!rf||rw)){o.facing=lw?1:-1;o.vx=0;}
        else o.vx=o.facing*256;
        if(roll(100)===0){o.status=Y.IDLE;o.counter=20+roll(31);o.vx=0;}
    }
}
function eject(o,w){                                // walls do not stop him, he only looks where he is
    const m=w.map;
    if(w.nes||o.x>w.viewX-20&&o.x<w.viewX+324&&o.y>w.viewY-20&&o.y<w.viewY+256){
        glide(o,o.vx,o.vy);
        const p=seen(o);
        if(o.status===E.EJECT){
            o.vy+=128;
            if(o.vy>=0||m.hit(p.x-4,rounded(o.y-5,o.fy),8,1)){o.vy=0;o.status=E.FLOAT;o.pic=1;}
        }else{
            o.vx=0;o.vy=512;
            if(m.point(p.x,p.y+6)){land(o,w,p);return;}
            if(o.dir<2){o.vx=o.dir?256:-256;if(m.point(p.x+(o.dir?8:-8),p.y))o.dir=99;}
        }
    }
    const h=w.hero,p=seen(o),b={...picture(o),y:p.y+specs.alienEject[6][o.pic][1]};
    if(!w.nes&&w.map.hit(b.x,b.y,b.w,b.h,WEB)){land(o,w,p);return;}
    if(overlaps(b,A.heroBox(h))){
        const top=o.y+(o.fy?1:0);                         // hero above him: against his place with its half pixel
        if(canStomp({y:top},h,-3)){h.vy=-1536-mul(h.vy,0.2);h.fallTimer=0;w.stats.kills++;w.stats.alienKills=(w.stats.alienKills||0)+1;w.remove(o);return;}
        if(!h.invincible)bite({x:p.x},h,h.y<top);
    }
    o.anim+=3;const n=o.pic===1?30:5;                // 0.6 pictures a step
    if(o.anim>=n){o.anim-=n;if(o.pic===1)o.pic=2;}
}
const land=(o,w,p)=>{w.spawn('alien',p.x-8,p.y-12);w.remove(o);};

// ---- oAlienBoss, oPsychicWave
function boss(o,w){
    const h=w.hero,m=w.map,roll=w.roll;
    if(!w.nes&&!active(o,w,36,0))return;
    if(m.point(o.x+8,o.y+8))o.hp=0;
    if(o.hp<1&&o.status!==S.DEAD){
        o.status=S.DEAD;o.pic=2;
        for(let i=0;i<4;i++){const type=['emeraldBig','sapphireBig','rubyBig'][roll(3)],vx=F(roll(4)-roll(4));w.spawn(type,o.x+16,o.y+16,{vx,vy:-512});}
        o.deadBody=true;if(!o.noKill){w.stats.kills++;w.stats.alienBossKills=(w.stats.alienBossKills||0)+1;}
    }
    fall(o,154);o.vx=slow(o.vx);
    const b=box(o);if(m.hit(b.x,b.y+b.h,b.w,1))o.vy=0;
    if(o.status===0)o.vx=0;
    move(o,w);
    if(m.hit(o.x,o.y,32,32))o.y-=2;
    if(o.rest>0)o.rest--;
    else if(o.status!==S.DEAD&&!h.dead&&!h.stunned&&!h.invincible&&within(...apart(picture(o),A.heroBox(h)),96)){
        const p=w.spawn('psychicWave',o.x+16,o.y+16);if(!w.nes)wave(p,w);o.rest=100;    // it takes its first step at once (w.nes: in the next step); six sparks around it are only a picture
    }
}
function bossTouch(o,w){
    const h=w.hero;
    if(!meets(o,h))return;
    if(canStomp(o,h,8)){h.vy=-1536-mul(h.vy,0.2);o.hp-=((h.fallTimer>>4)+1)*(w.equipment.spikeShoes?3:1);h.fallTimer=0;o.noKill=false;w.blood(o,1);}
    else if(!h.invincible&&o.status!==S.DEAD)bite(o,h,h.y<o.y);
}
function bossAnim(o,w){                             // 0.25 pictures a step, 0.8 while it is hurt
    if(!plays(o,o.pic===1?16:5,20))return;
    if(o.pic===2){o.pic=3;w.emitterOff=true;for(const p of w.objects)if(p.type==='barrierEmitter'&&!p.dead)w.remove(p);}
    else if(o.pic===1)o.pic=0;
}
const WAVE=[1,2,3,5,5,6,6,6,6,6,6,6,6,6,6,6,7];     // half the size, picture by picture, four steps each
const waveBox=o=>{const p=seen(o),r=WAVE[o.grown>>2];return {x:p.x-r,y:p.y-r,w:2*r,h:2*r};};
function wave(o,w){
    const h=w.hero,p=seen(o),[x,y]=toward(w,h.x-p.x,h.y-p.y);  // w.nes: halved where he is more than 175 away, as for fishes
    glide(o,2*x,2*y);
    const b=waveBox(o);
    for(const p of struckBy(w)){
        if(p.dead||p.invincible||p.type==='alienBoss'||p.type!=='damsel'&&!enemy(p)||!loaded(p,w)||!overlaps(bodyOf(p,w),b))continue;
        beamed(p,w);
        if(p.type==='damsel'){w.remove(o);return;}
    }
    if(++o.grown>=68)w.remove(o);
}
// oPlayer1 1838-1883, in his own step: the ray and the wave.
function strikes(w){
    const h=w.hero,b={x:h.x-8,y:h.y-8,w:17,h:17};                  // w.nes: the first that touches him, not the nearest
    const near=type=>{let best=null,least=Infinity,touched=false;for(const o of w.objects)if(!o.dead&&o.type===type){
        if(w.nes&&!overlaps(type==='laser'?{x:seen(o).x-4,y:seen(o).y-4,w:8,h:8}:waveBox(o),b))continue;
        if(w.nes&&best)continue;
        const p=seen(o),d=(p.x-h.x)**2+(p.y-h.y)**2;if(d<least){least=d;best=o;}
        if(overlaps(type==='laser'?{x:p.x-4,y:p.y-4,w:8,h:8}:waveBox(o),b))touched=true;
    }return touched?best:null;};
    const thrown=(o,life,time)=>{if(h.hp>0){h.hp-=life;h.dead=h.hp<=0;}h.vx=o.x<h.x?512:-512;h.vy=-1024;h.stunned=true;h.stunTimer=time;};
    const l=near('laser');if(l){thrown(l,3,20);w.remove(l);}
    if(h.stunned||h.dead)return;
    const o=near('psychicWave');if(o)thrown(o,1,40);
}

// ---- oBarrierEmitter, oBarrier
function emitter(o,w){
    const first=!w.objects.some(p=>p.type==='barrier'&&!p.dead)?w.spawn('barrier',o.x,o.y+16):null;
    const b=box(o),v=w.viewX,u=w.viewY;
    if(o.x>v-8&&o.x<v+328&&o.y>u-8&&o.y<u+248&&!w.map.point(o.x,o.y-16)){w.remove(o);return;}
    for(const p of w.objects)if(!p.dead){
        if(p.type==='bullet'&&overlaps(box(p),b)||thing(p)&&(Math.abs(p.vx)>512||Math.abs(p.vy)>512)&&overlaps(p.type==='damsel'?bodyBox(p):itemBox(p),b)){w.remove(o);return;}
    }
    if(first)barrier(first,w);                      // it is there from the start of the level
}
const thing=p=>p.type==='damsel'&&!p.dead||A.isItem(p)&&!has(p.type);
function barrier(o,w){
    if(!w.objects.some(p=>p.type==='barrierEmitter'&&!p.dead)){w.remove(o);return;}
    barrierOn(w,picture(o),o.x,w.objects.slice());
}
function barrierOn(w,b,x,list){
    const h=w.hero;
    if(!h.invincible&&overlaps(b,A.heroBox(h))){bite({x},h);h.vy=-512;}
    for(const p of list){
        if(p.dead)continue;
        if(thing(p)){
            if(!overlaps(p.type==='damsel'?bodyBox(p):itemBox(p),b))continue;
            if(p.type==='bomb')p.fuse=4+w.roll(5);
            p.vx=-F(4+w.roll(3));p.vy=-512;if(w.nes)p.static=false;if(p.held)w.drop(p.vx,p.vy);
        }else if((p.type==='bullet'||p.type==='webBall')&&overlaps(box(p),b))w.remove(p);
    }
}

// ---- blocks that fall, in the game's step before the hero's (gameStepEvent.gml)
function solids(w){
    if(!w.falls)setUp(w);
    for(const o of w.objects)if(!o.dead&&o.type==='darkFall')sink(o,w);         // oMovingSolid first, then oMoveableSolid
    for(const o of w.objects)if(!o.dead&&o.type==='iceBlock')iceBlock(o,w);
}
function iceBlock(o,w){
    if(!(o.x>w.viewX-16&&o.x<w.viewX+320&&o.y>w.viewY-16&&o.y<w.viewY+240))return;
    o.vy=Math.min(2048,o.vy+154);
    const n=(o.vy+255)>>8,d=H.gap(w.map,o.x,o.y,16,16,'y',n,SOLID,o).distance;
    o.y+=d;if(d<n)o.vy=0;
    if(o.y>576)w.remove(o);
}
function sink(o,w){                                 // it takes the hero with it, or pushes his head down
    const h=w.hero,m=w.map,l=h.x-h.half,over=()=>l<o.x+16&&l+2*h.half>o.x,row=y=>y>=o.y&&y<o.y+9,free=()=>!m.hit(l,h.y+8,2*h.half,1);
    for(let n=o.vy>>8;n>0;n--){
        if(over()&&row(h.y+9)){o.y+=5;if(free())h.y++;o.y-=5;}
        else if(over()&&row(h.y-h.top-1)){if(!free())break;h.y++;}
        o.y++;
    }
    if(o.y>w.rows*16)w.remove(o);
}
const broken=(o,w)=>{if(w.map.hit(o.x,o.y,16,9,SOLID,o))w.remove(o);else o.vy=Math.min(2816,o.vy+256);};   // oDarkFall 4_126; 10 is his limit, and the game adds 1 before it moves him

// The source runner orders spring contacts by the rider's actual object number.
const SPRING_OBJECTS = `
    oCaveman oBat oSpider oSpiderHang oRock oBomb oArrow oChest
    oPiranha oFishBone oUFO oGoldIdol oManTrap oSmashTrap oBombBag oSnake
    oFrog oDamsel oOlmec oYeti oHawkman oCrate oFlare oJar
    oAlien oAlienEject oSkeleton oFakeBones oAlienBoss oSkull oShopkeeper oShotgun
    oRopePile oMachete oPistol oBombBox oPaste oParaPickup oSpringShoes oBasketball
    oCompass oMattock oSpectacles oJetpack oCapePickup oZombie oDeadFish oGloves
    oGiantSpiderHang oGiantSpider oMattockHead oWebCannon oBow oScarab oDice oTombLord
    oMonkey oLockedChest oKey oAnkh oSceptre oCrown oMitt oTeleporter
    oSpikeShoes oYetiKing oFireFrog oCrystalSkull oJaws oSmashTrapLit oVampire oFlareCrate
`.trim().split(/\s+/);
const SPRING_RANK = new Map(SPRING_OBJECTS.map((name,rank)=>[name,rank]));
const SPRING_MADE = {spider:'oSpider',giantSpider:'oGiantSpider',skeleton:'oSkeleton',alien:'oAlien',alienEject:'oAlienEject',bomb:'oBomb',arrow:'oArrow',mattockHead:'oMattockHead',flare:'oFlare',ball:'oBasketball',fishBone:'oFishBone'};
const springRank = name=>SPRING_RANK.get(SPRING_MADE[name]??things[THING[name]]?.object)??255;
const SPRING_LIMIT = 20;

// ---- cells: thin ice, falling platforms, springs, frozen cavemen. Heights below 16 are in map.low.
const thickness=n=>n>30?9:n>20?7:n>10?6:5;          // sThinIce1 to 6; the picture is 6 - (n-1)/10
function setUp(w){
    w.falls=[];w.thin=[];w.springs=[];w.frozen=[];w.map.low=new Uint8Array(w.kind.length);w.map.open=w.level>8&&w.level<13;
    // The emitter and its barrier are one creature each; their cells are only the picture of them.
    w.mainExit=w.exit;w.moaiExit=null;
    for(let i=0;i<w.kind.length;i++){
        const k=w.kind[i];
        if(k===K.thinIce){w.thin.push({i,left:60});w.map.low[i]=9;}
        else if(k===K.darkFall)w.map.low[i]=9;
        else if(k===K.springTrap&&(!w.nes||w.springs.length<SPRING_LIMIT))w.springs.push({i,counter:0});
        else if(k===K.barrierEmitter){const x=(i%w.cols)*16,y=((i/w.cols)|0)*16;if(w.nes)w.emitter={x,y};else w.spawn('barrierEmitter',x,y);}
    }
    for(const o of w.objects)if(o.type==='frozenCaveman'&&!o.dead)w.frozen.push(o);
}
const clear=(i,w)=>w.setKind(i%w.cols,(i/w.cols)|0,KIND.empty);
function wear(w){                                   // the hero on thin ice, and on a platform: 20 steps
    const h=w.hero,b=A.heroBox(h),cols=w.cols;
    for(const t of w.thin){
        const x=(t.i%cols)*16,y=((t.i/cols)|0)*16;
        if(overlaps(b,{x,y:y-1,w:17,h:3}))t.left-=2;
    }
    const y=h.y+8,l=h.x-h.half,on=[];
    if((y&15)<9)for(let c=l>>4;c<=(l+2*h.half-1)>>4;c++){const i=(y>>4)*cols+c;if(w.kind[i]===K.darkFall)on.push(i);}
    for(const i of on)if(!w.falls.some(f=>f.i===i))w.falls.push({i,left:20});
    w.falls=w.falls.filter(f=>{
        if(w.kind[f.i]!==K.darkFall)return false;
        if(!on.includes(f.i))return ++f.left<20;
        if(--f.left>0)return true;
        clear(f.i,w);addBlock(w,'darkFall',(f.i%cols)*16,((f.i/cols)|0)*16);return false;
    });
}
function melt(w){
    if(!w.thin||w.melted===w.time)return;w.melted=w.time;
    w.thin=w.thin.filter(t=>{
        if(w.kind[t.i]!==K.thinIce)return false;
        if(t.left<=0){clear(t.i,w);return false;}
        w.map.low[t.i]=thickness(t.left);return true;
    });
}
// Their own step comes before anything is hit in this step: a floor that goes now is missed in the next.
function springsRest(w){
    const cols=w.cols,m=w.map;
    w.springs=w.springs.filter(s=>{
        s.x=(s.i%cols)*16;s.y=((s.i/cols)|0)*16;
        const far=!(s.x>w.viewX-16&&s.x<w.viewX+320&&s.y>w.viewY-16&&s.y<w.viewY+240);
        if(w.nes&&far)return true;       // the list keeps one that is gone until its place is in view: nothing comes of it
        if(w.kind[s.i]!==K.springTrap)return false;
        if(far)return true;
        if(s.counter>0)s.counter--;
        if(m.point(s.x,s.y+16))return true;
        if(s.waits=!!w.ringFull?.(24))return true;     // w.nes: no room in the queue of changed cells
        clear(s.i,w);return false;
    });
}
function springs(w){
    const h=w.hero;
    for(const s of w.springs){
        if(s.counter||s.x===undefined)continue;
        const pad={x:s.x,y:s.y+12,w:16,h:4},on=(b,x)=>Math.abs(x-s.x)<6&&overlaps(b,pad);
        if(h.state<=13&&on(A.heroBox(h),h.x-8)){h.y-=16;h.vy=-4096;s.counter=10;continue;}
        const e=w.objects.find(p=>enemy(p)&&p.type!=='ufo'&&p.type!=='bat'&&on(bodyOf(p),p.x));
        if(e){e.y-=16;e.vy=-2048;e.vx+=e.facing<0?-256:256;s.counter=10;continue;}
        const i=w.objects.find(p=>thing(p)&&!p.held&&on(p.type==='damsel'?bodyBox(p):itemBox(p),p.x-8));
        if(i){i.y-=24;i.vy=-2048;if(i.type==='damsel')i.vx+=i.facing<0?-256:256;s.counter=10;}
    }
}
// In the NES game the barrier and springs act after creature motion. The barrier uses slot order. A spring chooses one rider.
function cold(w){
    const e=w.emitter,h=w.hero,riders=w.objects.filter(p=>!p.dead&&loaded(p,w)),order=riders.slice().sort((a,b)=>a.slot-b.slot),inside=(p,b)=>overlaps(p.type==='damsel'?bodyBox(p):itemBox(p),b);
    if(e){
        const b={x:e.x,y:e.y,w:16,h:16},v=w.viewX,u=w.viewY;
        if(e.broken||w.emitterOff||e.x>v-8&&e.x<v+328&&e.y>u-8&&e.y<u+248&&!w.map.point(e.x,e.y-16)||order.some(p=>p.type==='bullet'&&overlaps(box(p),b)||thing(p)&&(Math.abs(p.vx)>512||Math.abs(p.vy)>512)&&inside(p,b))){
            if(!e.broken)w.shake=Math.max(w.shake||0,10);e.broken=true;if(!w.ringFull?.(21)){for(let r=0;r<4;r++){const c=e.x>>4,k=w.kind[((e.y>>4)+r)*w.cols+c];if(k===KIND.barrierEmitter||k===KIND.barrier)w.setKind(c,(e.y>>4)+r,KIND.empty);}w.emitter=null;/* a part of it can be behind a brick, that stays */}
        }else barrierOn(w,{x:e.x+3,y:e.y+16,w:9,h:48},e.x,order);
    }
    springsRest(w);
    for(const s of w.springs){
        if(s.counter||s.waits||s.x===undefined||!(s.x>w.viewX-16&&s.x<w.viewX+320&&s.y>w.viewY-16&&s.y<w.viewY+240))continue;      // out of view it rests
        const pad={x:s.x,y:s.y+12,w:16,h:4},on=(b,x)=>Math.abs(x-s.x)<6&&overlaps(b,pad);
        if(h.state<=13&&on(A.heroBox(h),h.x-8)){h.y-=16;h.vy=-4096;s.counter=10;continue;}
        let rider, rank=256, isEnemy=false;
        for(const p of riders){
            const mob=enemy(p)&&p.type!=='ufo'&&p.type!=='bat'&&on(bodyOf(p,w),p.x);
            if(!mob&&!(thing(p)&&!p.held&&on(p.type==='damsel'?bodyBox(p):itemBox(p),p.x-8)))continue;
            const priority=springRank(p.type);
            if(priority<rank){rider=p;rank=priority;isEnemy=mob;}
        }
        if(!rider)continue;
        rider.y-=isEnemy?16:24;rider.vy=-2048;s.counter=10;
        if(isEnemy||rider.type==='damsel')rider.vx+=rider.facing<0?-256:256;
        if(!isEnemy)rider.static=false;
    }
}
function thaw(w){                                   // w.nes: at the start of the next step. oFrozenCaveman 1_0. Nothing takes `invincible` from him again.
    w.frozen=w.frozen.filter(o=>{
        if(w.kind[(o.y>>4)*w.cols+(o.x>>4)]===K.ice||w.nes&&w.hasSlot&&!w.hasSlot())return true;    // w.nes: he waits for a free slot
        w.remove(o);w.spawn('caveman',o.x,o.y,{status:98,counter:200,vx:640,invincible:20,...w.nes&&{source:255}});return false;
    });
}
function pictures(w){                                // cells that hang on something else: icicles, the barrier
    for(const i of w.changes.slice()){
        const j=i+w.cols;if(w.kind[j]===K.iceBottom&&!w.map.point((j%w.cols)*16+8,((j/w.cols)|0)*16-1))clear(j,w);
    }
    if(!w.objects.some(o=>o.type==='barrierEmitter'&&!o.dead)){if(w.lit)w.kind.forEach((k,i)=>{if(k===K.barrierEmitter||k===K.barrier)clear(i,w);});w.lit=false;}else w.lit=true;
}
// w.nes: what rays have broken, and the ice that a yell has loosened. A cell that finds the queue of changed cells full (w.queueFull) waits, at most a few steps; with 32
// blocks in the level, or while the idol's boulder is there, it stays ice for good, and w.iceKept counts it.
const BLOCKS=32;
function loosen(w){
    for(const b of w.rayBreaks||[])if(b.c!==undefined)w.breakCell(b.c,b.r);else if(b.movable)w.remove(b);
    w.rayBreaks=[];
    w.loosened=(w.loosened||[]).filter(({c,r})=>{
        if(w.kind[r*w.cols+c]!==K.ice)return false;
        if(w.map.blocks.length>=BLOCKS||w.objects.some(o=>o.type==='boulder'&&!o.dead)){w.iceKept=(w.iceKept||0)+1;return false;}
        if(w.queueFull?.())return true;
        w.setKind(c,r,KIND.empty);addBlock(w,'iceBlock',c*16,r*16);return false;
    });
}
function before(w){if(!w.falls)setUp(w);if(w.nes){thaw(w);loosen(w);}strikes(w);wear(w);if(!w.nes)springsRest(w);}
function after(w){
    melt(w);if(w.nes)cold(w);else{springs(w);thaw(w);}pictures(w);
    // Two ways out once the moai is open: the one whose cell he stands in counts.
    if(w.moaiExit){const h=w.hero,e=w.moaiExit;w.exit=(h.x>>4)===(e.x>>4)&&(h.y>>4)===(e.y>>4)?e:w.mainExit;}
    for(const o of w.objects)if(!o.dead){
        if(o.type==='darkFall')broken(o,w);
        if(o.y>=w.rows*16&&(has(o.type)||C.has(o.type))&&(w.nes||o.type!=='sight'))w.remove(o);     // out of the room: gone, nobody's kill
        else if(w.nes&&o.type==='sight'&&o.x<0)w.remove(o);     // w.nes: a look that flies below the last row ends beside the map
    }
    if(w.yell){w.yell=false;for(const t of w.thin){const x=(t.i%w.cols)*16,y=((t.i/w.cols)|0)*16;if(x+16>w.viewX-96&&x<w.viewX+416&&y+9>w.viewY-96&&y<w.viewY+336)t.left-=2;}}
}
// For the hero's worker: with a moai in the level the ankh opens it and sets him down inside.
function revive(w){
    const i=w.kind.indexOf(K.moaiInside);
    if(i<0)return A.revive(w);
    if(!A.revive(w,{x:(i%w.cols)*16+8,y:((i/w.cols)|0)*16+8}))return false;
    // Its inside, top to bottom: air, thin ice, the way out.
    for(let j=0;j<w.kind.length;j++){
        const c=j%w.cols,r=(j/w.cols)|0,k=w.kind[j];
        if(k===K.moaiInside)clear(j,w);
        else if(k===K.moaiIce){w.setKind(c,r,K.thinIce);w.thin.push({i:j,left:60});w.map.low[j]=9;}
        else if(k===K.moaiExit){w.setKind(c,r,K.exit);w.moaiExit={x:c*16+8,y:r*16+8};}
    }
    return true;
}

// ---- the interface
const steps={yeti,yetiKing,ufo,ufoCrash:crash,laser,alien,alienEject:eject,alienBoss:boss,psychicWave:wave,barrierEmitter:emitter,barrier};
const touches={yeti:yetiTouch,yetiKing:kingTouch,alienBoss:bossTouch};
function plain(o,w){                                // oEnemy 4_271, for the UFO and the alien
    const h=w.hero;
    if(!meets(o,h)||Math.abs(h.x-o.x-8)>12)return;
    if(canStomp(o,h,8))A.parts.stomped(o,w);else if(!h.invincible)bite(o,h);
}
function yetiAnimate(o){
    if(plays(o,1,2)&&o.pic===2){o.status=Y.IDLE;o.pic=0;}
}
function touch(o,w){
    if(!o.dead&&o.category==='creature')(touches[o.type]||plain)(o,w);
    if(!o.dead&&o.type==='yeti')yetiAnimate(o);
}
function step(o,w){
    if(BLOCK.has(o.type))return;
    if(o.type==='yeti'&&o.hit>0&&!(w.nes&&!o.held&&!active(o,w)))o.hit--;      // w.nes: outside the view it stands still altogether
    if(o.type==='yetiKing')melt(w);
    o.active=o.type==='yetiKing'||o.type==='alienBoss'?(w.nes?active(o,w):active(o,w,36,0)):!w.nes&&o.category==='effect'||active(o,w);
    if(o.active&&o.twice)o.twice(o,w);              // see area-jungle.js
    const on=o.active||w.nes&&o.held;
    if(on){
        steps[o.type](o,w);
        if(!o.dead){
            if(o.type==='yeti'&&w.contacts&&o.status<S.STUNNED&&meets(o,w.hero)&&Math.abs(w.hero.x-o.x-8)<=8)w.contacts.push(o);
            else touch(o,w);
        }
    }
    if(o.dead||w.nes&&!on)return;
    if(o.type==='yeti'){if(!on)yetiAnimate(o);}
    else if(o.type==='yetiKing'){
        if(plays(o,o.status===R.ATTACK?2:1,4)){
            const p=o.pic&3;
            if(p===2){o.facing=-o.facing;o.status=R.WALK;}
            if(p===3){o.status=R.IDLE;o.counter=30;}
        }
    }else if(o.type==='ufo')ufoAnim(o);
    else if(o.type==='alienBoss')bossAnim(o,w);
}
// As in area-jungle.js. w.back: the blow behind him, oWhipPre, that comes before the whip goes forward.
function hit(o,w,amount,source='whip',fromX=w.hero.x,by=null){
    if(o.dead)return;
    const t=o.type,stun=(n,vx,vy)=>{o.status=S.STUNNED;o.counter=n;o.vx=vx;o.vy=vy;};
    if(source==='bomb'){
        if(BLOCK.has(t)||t==='barrierEmitter'){w.remove(o);return;}
        if(o.category!=='creature')return;
        o.hp-=amount;o.vx=F((o.x>fromX?1:-1)*5);o.vy=-1536;return;
    }
    if(o.category!=='creature')return;
    if(source==='bullet'){
        o.hp-=4;o.vx=by?by.vx:0;o.vy=-1024;w.blood(o,1);
        if(t==='yetiKing'){o.vx=mul(o.vx,0.5);o.vy=-512;}
        if(t==='yeti'&&o.status!==S.DEAD){o.status=S.STUNNED;o.counter=20;}
        return;
    }
    if(source==='projectile'){                      // oItem 304-416, and thrown bodies, oEnemy 227-325
        const body=!!by&&C.has(by.type);
        if(t==='ufo'){
            explode(w,o.x+8,o.y+8);if(w.roll(3)===0)w.spawn('alienEject',o.x+8,o.y+8);
            o.noKill=false;kill(o,w);return;
        }
        if(t==='yeti'){if(body?o.status<S.STUNNED:o.status!==S.STUNNED){o.hp-=amount;w.blood(o,1);stun(200,o.vx,-1536);}}
        else if(t==='alienBoss'){if(o.status!==S.DEAD&&o.pic!==1){o.hp-=amount;w.blood(o,1);o.pic=1;}}
        else{o.hp-=amount;w.blood(o,1);}
        o.vx=!by?0:body?by.vx:mul(by.vx,0.3);return;
    }
    const sharp=source!=='whip'&&source!=='stomp';
    if(t==='yeti'){                                 // the plain whip only pushes him
        if(o.hit)return;o.hit=10;
        const side=fromX<o.x+(w.back&&!sharp?0:8)?1:-1;
        if(sharp){o.hp-=amount;o.noKill=false;w.blood(o,1);stun(200,side*512,-768);}else{o.vy=-512;o.vx=side*256;}
    }else if(t==='yetiKing'&&!w.back){              // only blows at his upper part, and only blades hurt
        if(o.hit||w.hero.y>=o.y+12)return;
        o.hit=10;if(sharp){o.hp-=amount;o.noKill=false;w.blood(o,1);}
    }else{o.hp-=amount;o.noKill=false;w.blood(o,1);}
}
function install(c=C){
    A.install(c);
    if(c.ice)return c;
    const old={...c};c.ice=true;
    c.solids=solids;
    c.before=w=>{before(w);old.before(w);};c.after=w=>{after(w);old.after(w);};
    c.has=t=>has(t)||old.has(t);
    c.init=(t,roll,p)=>has(t)?init(t,roll,p):old.init(t,roll,p);
    c.step=(o,w)=>has(o.type)?step(o,w):old.step(o,w);
    c.hit=(o,w,n,source,...a)=>{if(has(o.type))hit(o,w,n,source,...a);else if(!o.invincible||source!=='bomb'&&source!=='projectile')old.hit(o,w,n,source,...a);};
    c.touch=(o,w)=>has(o.type)?touch(o,w):old.touch(o,w);
    return c;
}
module.exports={parts:{bodyOf,enemy,rounded,glide,seen,addBlock,struckBy,beamed,thing},has,init,step,hit,touch,before,after,solids,install,revive,picture,specs,thickness,yell,setUp,wear,melt,springs,cold,loosen,thaw,strikes,springRank,SPRING_LIMIT,waveBox,sink,broken,iceBlock,K,Y,R,U,E};
