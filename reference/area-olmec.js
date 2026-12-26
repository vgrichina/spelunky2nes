// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Olmec, level 16: his awakening, jumps and slams, the balls that become creatures, his end in the lava, the last door.
// Same interface as area-temple.js; install(C) puts in jungle, ice, temple (with lava and magma men) and this.
// Line numbers are those of build/orig/objects/*.gml. Proof beside the original's text: area-olmec-test.js.
// Not here, because only pictures: oOlmecDebris, oPsychicCreate2, oYellowTrail.
'use strict';
const H=require('./hero'),C=require('./creatures'),A=require('./area-jungle'),Z=require('./area-ice'),T=require('./area-temple');
const {SOLID,overlaps}=require('./hero-map');
const {KIND}=require('../compiler/kinds');
const {lava}=A.parts,{glide,seen}=Z.parts;
const mul=H.math.mul,clock=H.math.clockPixels;
const START2=-2,START1=-1,IDLE=0,BOUNCE=1,RECOVER=2,DROWNING=4,PREPARE=5,SLAM=6,CREATE=7;
const GRAVITY=51,DOOR={c:40,r:34};                  // 0.2; the door at (640,544)
const has=type=>type==='olmec'||type==='yellowBall';
function init(type,roll){
    if(type==='olmec')return {category:'solid',ox:0,oy:0,w:64,h:64,vx:0,vy:0,pull:GRAVITY,status:START1,counter:0,toggle:false,slammed:false,carries:false,off:false,wait:0,next:0,pic:0};
        // pic: covered with stone, half of it off, all but free, free. wait, next: his only clock, and what it starts.
    if(type==='yellowBall')return {category:'effect',fx:0,fy:0};      // made by throwBall()
    return {};
}
// ---- his own box is two pixels narrower at each side; what he meets
const sides=(o,m)=>({left:()=>!!m.hit(o.x+1,o.y,1,64,SOLID,o),right:()=>!!m.hit(o.x+62,o.y,1,64,SOLID,o),top:()=>!!m.hit(o.x+2,o.y-1,60,1,SOLID,o),
    bottom:()=>!!m.hit(o.x+2,o.y+64,60,1,SOLID,o),in:()=>!!m.hit(o.x+2,o.y,60,64,SOLID,o)});
const still=v=>Math.abs(v)<26?0:v;                  // approximatelyZero
// Before the hero's step (gameStepEvent.gml): he goes through walls; takes the hero with him, pushes him, and stops if the hero cannot go.
function push(o,w){
    const h=w.hero,m=w.map;
    o.vx=still(o.vx);o.vy=still(o.vy);
    const dx=clock(o.vx,w.time),dy=clock(o.vy,w.time),ax=Math.abs(dx),ay=Math.abs(dy);
    const l=()=>h.x-h.half,t=()=>h.y-h.top,b=()=>h.y+8,n=2*h.half,tall=h.top+8;
    if(!(o.x-ax-2<l()+n&&o.x+66+ax>l()&&o.y-ay-2<b()&&o.y+66+ay>t())){o.x+=dx;o.y+=dy;return;}
    const across=()=>l()<o.x+64&&l()+n>o.x,row=y=>y>=o.y&&y<o.y+64,beside=x=>x>=o.x&&x<o.x+64&&t()<o.y+64&&t()+tall>o.y;
    for(let i=0,d=Math.sign(dx);i<ax;i++){
        const wall=()=>!!m.hit(d>0?l()+n:l()-1,t(),1,tall);
        if(across()&&row(b())){if(!wall())h.x+=d;}
        else if(beside(d>0?l()-1:l()+n)){if(wall())break;h.x+=d;}
        o.x+=d;
    }
    for(let i=0;i<ay;i++){
        if(dy>0){
            if(across()&&row(b()+1)){o.y+=5;if(!m.hit(l(),b(),n,1))h.y++;o.y-=5;}
            else if(across()&&row(t()-1)){if(m.hit(l(),b(),n,1))break;h.y++;}
            o.y++;
        }else{
            if(across()&&row(b())){if(m.hit(l(),t()-1,n,1))break;h.y--;}
            if(across()&&row(t()-1)&&h.jumpTime<10){h.vy=-512;h.jumpTime=10;}
            o.y--;
        }
    }
}
// He carries the hero by his speed itself, not by whole pixels: what is left of it is kept in w.carry, in 1/256.
function carry(w,vx,vy){
    const h=w.hero,k=w.carry,go=(p,v)=>{const s=h[p]*256+k[p]+v,n=Z.parts.rounded(s>>8,s&255);h[p]=n;k[p]=s-n*256;};
    if(vx)go('x',vx);if(vy)go('y',vy);
}
function moves(o,w){                                // moveTo.gml
    const m=w.map,dx=clock(o.vx,w.time),dy=clock(o.vy,w.time);
    if(dx)o.x+=Math.sign(dx)*H.gap(m,o.x+2,o.y+5,60,59,'x',dx,SOLID,o).distance;
    if(dy)o.y+=Math.sign(dy)*H.gap(m,o.x+2,o.y,60,64,'y',dy,SOLID,o).distance;
}
function olmec(o,w){
    const h=w.hero,m=w.map,roll=w.roll,at=sides(o,m),hero=()=>T.heroBox(h,w),px=h=>h.x*256+w.carry.x,py=h=>h.y*256+w.carry.y;
    if(o.carries||overlaps({x:o.x-1,y:o.y,w:68,h:63},hero()))carry(w,o.vx,o.vy);
    moves(o,w);
    if(o.vy<1536)o.vy+=o.pull;
    if(at.top()){slam(w,o.x,o.y-16);o.y++;if(o.vy<0)o.vy=-mul(o.vy,0.8);}
    if(at.left()){o.x++;o.vx=0;}
    if(at.right()){o.x--;o.vx=0;}
    if(lava(w,o.x,o.y+64))o.status=DROWNING;
    if(lava(w,o.x,o.y-2)){dies(o,w);return;}
    o.carries=overlaps({x:o.x,y:o.y-2,w:65,h:67},hero());
    const off=o.off||w.asleep,low=at.bottom();
    switch(o.status){
    case START1:                                    // the view goes to him
        if(w.viewX<176)w.viewX+=2;else{o.wait=100;o.next=1;o.status=START2;}
        if(low)o.vy=0;break;
    case START2:if(low)o.vy=0;break;
    case IDLE:
        if(o.counter>0)o.counter--;
        if(o.counter===0)o.status=BOUNCE;
        if(low)o.vy=0;
        o.toggle=true;break;
    case CREATE:
        for(let i=0;i<3;i++)throwBall(w,o.x+32,o.y+16);
        o.status=IDLE;break;
    case RECOVER:
        if(low){o.status=IDLE;o.vx=o.vy=0;o.counter=40+roll(61);break;}
        if(o.counter>1)o.counter--;
        else if(o.counter===1){o.counter=0;o.vx=px(h)<o.x*256?-64:px(h)>(o.x+64)*256?64:0;}
        else if(o.vx){
            o.vx+=(o.vx<0)===o.toggle?-64:64;
            if(Math.abs(o.vx)>=512)o.toggle=!o.toggle;
        }
        if(off&&o.vy>=0||py(h)>o.y*256&&Math.abs(px(h)-(o.x+32)*256)<8192&&o.vx>-256){o.status=PREPARE;o.vx=o.vy=0;o.pull=0;o.counter=20;}
        break;
    case BOUNCE:
        if(low)o.vy=-1024;else{o.counter=10;o.status=RECOVER;}
        break;
    case PREPARE:
        if(o.counter>0)o.counter--;else{o.vy=1280;o.pull=GRAVITY;o.status=SLAM;o.slammed=false;}
        break;
    case SLAM:
        o.carries=false;
        if(!low)break;
        if(!o.slammed){slam(w,o.x,o.y+64);o.slammed=true;break;}
        o.status=roll(2)===0||off?IDLE:CREATE;
        o.vx=o.vy=0;o.counter=60;
        if(off){o.wait=50;o.next=5;}
        break;
    case DROWNING:o.vx=0;o.vy=26;o.pull=0;break;
    }
    if(at.top())o.vy=256;
    if(at.left()||at.right())o.vx=-o.vx;
    if(at.in())o.y-=2;
}
const slam=(w,x,y)=>{w.slams.push([x+2,y]);};       // oOlmecSlam: a box of 59 x 8 takes every wall it touches, once, after all steps
function crash(w){
    for(const [x,y] of w.slams){
        for(let r=y>>4;r<=(y+7)>>4;r++)for(let c=x>>4;c<=(x+58)>>4;c++)if(r>=0&&r<w.rows&&c>=0&&c<w.cols)w.breakCell(c,r);
    }
    w.slams.length=0;
}
// oFinalBoss: the door at the right end opens, and what it stands on can never break again.
function dies(o,w){
    w.stats.kills++;w.stats.olmecKills=(w.stats.olmecKills||0)+1;w.remove(o);w.olmecDead=true;
    w.setKind(DOOR.c,DOOR.r,KIND.exit);w.setKind(DOOR.c,DOOR.r+1,KIND.border);
    w.exit={x:DOOR.c*16+8,y:DOOR.r*16+8};
}
// His clock, before all steps: what comes out of it takes its first step at once.
function clockwork(o,w){
    if(o.wait===0||--o.wait>0)return;
    const all=t=>w.objects.filter(q=>q.type===t&&!q.dead),then=(n,t)=>{o.next=n;o.wait=t-1;};     // an alarm of a higher number, set by an alarm, counts in the same step
    switch(o.next){
    case 1:o.pic=1;then(2,50);
        for(const q of all('hawkmanWorship')){w.spawn('hawkman',q.x,q.y,{source:255,status:A.S.STUNNED,hp:1,vx:-768,vy:-1280,counter:300});w.remove(q);}
        break;
    case 2:o.pic=2;then(3,50);break;
    case 3:o.pic=3;then(4,50);break;
    case 4:o.toggle=true;o.status=BOUNCE;then(6,20);break;
    case 5:w.asleep=false;o.off=false;w.viewX=0;o.status=IDLE;o.counter=100;break;     // now the hero can move
    case 6:for(const q of all('cavemanWorship')){w.spawn('caveman',q.x,q.y,{source:255,facing:1,status:2});w.remove(q);}break;
    }
}
function throwBall(w,x,y){const vy=-1024-w.roll(768),vx=512+256*w.roll(4);w.spawn('yellowBall',x,y,{vx:w.roll(2)?vx:-vx,vy});}
// Our own rule, off beside the original (w.original), which has no limit: with 20 creatures awake, or fewer than 8 of the 64 slots free,
// a ball bursts without a creature. The numbers are drawn all the same.
const AWAKE=20,SPARE=8,NO_SLOT=new Set(['olmec','rope','ropeEnd','pushBlock','arrowTrap','boulder']);
function crowded(w){
    let awake=0,slots=0;
    for(const o of w.objects)if(!o.dead){if(o.category==='creature'&&o.active)awake++;if(o.category!=='decoration'&&!NO_SLOT.has(o.type))slots++;}
    // The NES comparison can account for the generated things still waiting to enter the pool.
    slots=w.olmecSlots?.()??slots;
    return awake>=AWAKE||slots-1>64-SPARE;           // the ball's own slot becomes free
}
function ball(o,w){                                 // at a wall it turns into one of five
    glide(o,o.vx,o.vy);
    const p=seen(o),b={x:p.x-8,y:p.y-8,w:17,h:17};
    if(w.map.hit(b.x,b.y,17,17,SOLID,w.olmec)&&!(w.olmec&&!w.olmec.dead&&overlaps(b,w.olmec))){
        glide(o,-o.vx,-o.vy);
        const q=seen(o),n=w.roll(2)===0?w.roll(4):w.roll(5);
        if(w.original||!crowded(w))w.spawn(['bat','spider','snake','frog','fireFrog'][n],q.x-8,q.y-8,{source:255});
        w.remove(o);return;
    }
    if(o.vy<1536)o.vy+=38;                           // 0.15
}
// ---- the interface
function setUp(w){
    w.slams=[];w.carry={x:0,y:0};w.olmec=w.objects.find(o=>o.type==='olmec')||null;w.awaited=true;w.asleep=!!w.olmec;w.edge=64;
    const o=w.olmec;
    if(o){o.category='solid';if(!w.map.blocks.includes(o))w.map.blocks.push(o);if(o.status===START1){w.viewX=0;w.viewY=400;}else w.asleep=false;}
    if(!w.olmecDead)w.exit=null;
}
const his=w=>w.level===16;
function solids(w){if(!w.awaited)setUp(w);if(w.olmec&&!w.olmec.dead)push(w.olmec,w);}
function before(w){
    if(!w.awaited)setUp(w);
    const o=w.olmec,h=w.hero;if(!o||o.dead)return;
    clockwork(o,w);
    if(h.dead&&w.map.point(h.x,h.y))o.off=true;      // crushed: he plays on alone (oPlayer1 1775)
}
function after(w){                                  // object 559: after bats, spiders, frogs, cavemen and things
    const o=w.olmec;
    if(o&&!o.dead)olmec(o,w);
    if(w.hasLava)T.spurts(w);
    for(const q of w.objects)if(q.type==='yellowBall'&&!q.dead)ball(q,w);
    for(const t of ['magmaMan','magma'])for(const q of w.objects.slice())if(q.type===t&&!q.dead)T.step(q,w);     // they stand on him: after him
    crash(w);
}
// While he wakes the view is his and the hero cannot move.
function camera(w){
    if(!his(w))return false;
    if(!w.awaited){
        if(!w.objects.some(o=>o.type==='olmec'))return false;
        // oOlmec.gml, Create: the first frame before the camera starts tracking.
        w.viewX=w.displayX=0;w.viewY=w.displayY=400;return true;
    }
    if(!w.asleep)return false;
    w.displayX=w.viewX+Math.min(32,w.viewX);w.displayY=w.viewY+24;return true;
}
const asleep=w=>his(w)&&(!w.awaited||w.asleep);
function install(c=C){
    T.install(c);
    if(c.olmec)return c;
    const old={...c};c.olmec=true;
    c.solids=w=>{if(his(w))solids(w);old.solids(w);};
    c.before=w=>{if(his(w))before(w);old.before(w);};
    c.after=w=>{if(his(w))after(w);old.after(w);};
    c.camera=camera;c.asleep=asleep;
    c.has=t=>has(t)||old.has(t);
    c.init=(t,roll,p)=>has(t)?init(t,roll,p):old.init(t,roll,p);
    c.step=(o,w)=>{if(!has(o.type)&&!(his(w)&&/^magma/.test(o.type)))old.step(o,w);};
    c.hit=(o,...a)=>{if(!has(o.type))old.hit(o,...a);};
    c.touch=(o,w)=>{if(!has(o.type))old.touch(o,w);};
    return c;
}
const step=()=>{};                                   // both take theirs in after()
const specs={olmec:[1,0,0,64,64,0,[[0,0,64,64]]],yellowBall:[1,-8,-8,16,16,0,[[-6,-6,12,12]]]};
module.exports={crowded,has,init,step,hit:step,touch:step,before,after,solids,camera,asleep,install,setUp,push,olmec,ball,crash,specs,DOOR,START1,START2,IDLE,BOUNCE,RECOVER,DROWNING,PREPARE,SLAM,CREATE};
