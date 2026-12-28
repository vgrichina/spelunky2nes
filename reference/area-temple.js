// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Creatures, traps, lava and doors of the temple, levels 13-15, with sacrifice pit and City of Gold; magma and its men, that Olmec has too.
// Same rules of writing and same interface as area-ice.js; install(C) puts in jungle, ice and this.
// Line numbers are those of build/orig/objects/*.gml. Proof beside the original's text: area-temple-test.js.
// Not here: oThwompTrap (nothing in the original ever makes one); lit arrow traps (only a picture); the scarab (creatures.js).
'use strict';
const H=require('./hero'),C=require('./creatures'),A=require('./area-jungle'),Z=require('./area-ice');
const {SOLID,LADDER,overlaps}=require('./hero-map');
const {KIND,kindLiquid}=require('../compiler/kinds');
const {box,active,move,fall,canStomp,bite,tumble,slow,carried,released,kill,along,toward,within,apart,itemBox,bodyBox,lava,middle}=A.parts;
const {enemy,rounded,glide,seen,addBlock,struckBy,beamed}=Z.parts;
const loaded=(p,w)=>!w.nes||p.slot!==undefined||p.source===255;
const F=H.math.scalar,mul=H.math.mul,S=A.S;
const id=name=>KIND[name]??-1;
const K=Object.fromEntries('lava lavaTop lavaSpurt brick rubyBrick block stoneDoor stoneDoorLow ceilingTrap trapBlock smashTrap goldDoor exit xoc xocDiamond xocSapphire xocEmerald xocRuby'.split(' ').map(n=>[n,id(n)]));
const Y={IDLE:0,WALK:1,ATTACK:2,THROW:3},R={IDLE:0,WALK:1,TURN:2,ATTACK:3},DROP=1,WAIT=2,SUNK=99;
// hp, the box that meets walls, gravity, and the boxes of the pictures.
const FULL=[0,0,16,16],LEFT=[4,2,22,30],RIGHT=[6,2,22,30],MAN=[2,0,12,16];
const specs={
    hawkman:[4,2,0,12,16,154,[FULL,FULL,[4,0,19,16],[-2,7,20,9],[0,2,16,14],[0,2,16,12],FULL,FULL,[-2,7,20,9],[0,3,16,13],[0,3,16,13]]],
        // standing, running, throwing, stunned, bouncing, falling, dying left, dying right, dead, held, held dead
    tombLord:[20,6,0,20,32,154,[LEFT,LEFT,LEFT,LEFT,RIGHT,RIGHT,RIGHT,RIGHT]],          // standing, walking, turning to the other side, spitting flies: left, then right
    fly:[1,-4,-4,8,8,0,[[-4,-4,8,8]]],
    magma:[200,-8,-8,16,16,0,[[-6,-5,11,11],[-6,-6,12,13]]],                            // flying, becoming a man
    magmaMan:[200,2,0,12,16,154,[MAN,MAN,MAN]],                                         // standing, walking, dying
    psychicWaveP:[1,-8,-8,16,16,0,[[-1,-1,2,2]]],
    smashTrap:[1,0,0,16,16,0,[FULL]],smashTrapLit:[1,0,0,16,16,0,[FULL]],
    ceilingTrap:[1,0,0,16,16,0,[FULL]],stoneDoor:[1,1,0,14,32,0,[[1,0,14,32]]],stoneDoorLow:[1,0,0,16,16,0,[FULL]]
};
const LENGTH={hawkman:[1,4,7,5,1,1,1,1,1,5,1],tombLord:[4,6,7,14,4,6,7,14],magma:[4,7],magmaMan:[4,6,13]};   // pictures of each loop
const EFFECT=new Set(['fly','magma','psychicWaveP']),BLOCK=new Set(['smashTrap','smashTrapLit','ceilingTrap','stoneDoor','stoneDoorLow']);
const has=type=>Object.hasOwn(specs,type);
const picture=o=>{const [x,y,w,h]=specs[o.type][6][o.pic];return {x:o.x+x,y:o.y+y,w,h};};
const bodyOf=p=>has(p.type)?picture(p):Z.parts.bodyOf(p);
// He takes the picture of lying in his own step only: two things may hit him before.
const heroBox=(h,w)=>A.heroBox(w.lying===undefined||w.lying===!!h.stunned?h:{x:h.x,y:h.y,state:h.state,stunned:w.lying});
const meets=(o,h,w)=>overlaps(picture(o),heroBox(h,w));

function init(type,roll,props={}){
    if(!has(type))return {};
    const [hp,ox,oy,w,h]=specs[type];
    const o={hp,ox,oy,w,h,status:0,counter:0,facing:1,static:false,category:EFFECT.has(type)?'effect':BLOCK.has(type)?'solid':'creature',active:false,bounced:false,deadBody:false,hit:0,pic:0};
    switch(type){
    case 'hawkman':o.vx=640;o.anim=0;o.sight=0;o.fast=false;o.middle=wide;break;
    case 'tombLord':o.vx=640;o.anim=0;o.rest=0;break;
    case 'fly':o.fx=o.fy=0;break;
    case 'magma':o.vx=o.vy=0;o.pull=154;o.life=60;o.anim=0;break;     // made by erupt()
    case 'magmaMan':o.vx=640;o.anim=0;break;
    case 'psychicWaveP':o.fx=o.fy=o.grown=0;o.counter=5;break;
    case 'smashTrap':case 'smashTrapLit':o.dir=props.extra??0;o.fx=o.sunk=o.fy=0;o.struck=false;break;     // extra: the way it went last, 0 to 3; only its blow upward or downward asks
    case 'ceilingTrap':o.status=DROP;o.counter=3;break;
    case 'stoneDoor':case 'stoneDoorLow':o.status=DROP;o.vy=256;break;
    }
    return o;
}
function plays(o,n,size){const all=LENGTH[o.type][o.pic]*size;o.anim+=n;if(o.anim<all)return false;o.anim-=all;return true;}
const wide=o=>o.pic===2||o.pic===3||o.pic>7?12:8;     // the middle of the hawkman's pictures of 24 pixels

// ---- oHawkman: the yeti's brother
function hawkman(o,w){
    const m=w.map,roll=w.roll;
    if(o.held)carried(o,w);
    const g=A.common(o,w,154,true),c=move(o,w);
    if(!o.held)fall(o,g);
    if(m.point(o.x+8,o.y+(o.status>=S.STUNNED?12:8))&&(o.status>=S.STUNNED||!o.held)){released(o,w);w.blood(o,3);w.remove(o);return;} // crushed: nobody's kill
    if(o.status<S.STUNNED&&o.hp<1)o.status=S.DEAD;
    if(c.bottom&&o.status!==S.STUNNED)o.vy=0;
    const rest=()=>{o.status=Y.IDLE;o.counter=20+roll(31);o.vx=0;},turned=()=>{if(c.left||c.right)o.facing=-o.facing;};
    const look=()=>{if(o.sight>0)o.sight--;else{o.sight=5;w.spawn('sight',o.x,o.y,{vx:o.facing*2560});}};
    if(o.status===Y.IDLE){
        if(c.bottom&&(m.point(o.x-1,o.y)||m.point(o.x+16,o.y))){o.vy=-1536;o.vx=o.facing*256;o.counter-=10;}
        if(o.vy<0&&c.top)o.vy=0;
        if(c.bottom&&o.counter>0)o.counter--;
        if(o.counter<1){o.facing=roll(2)?1:-1;o.status=Y.WALK;}
        look();
    }else if(o.status===Y.WALK){                    // he looks for the edge in the air too, and may draw twice
        turned();o.vx=o.facing*384;
        if(!m.point(o.x+(o.facing<0?-1:16),o.y+16))rest();
        if(roll(100)===0)rest();
        look();
    }else if(o.status===Y.ATTACK){
        o.fast=true;turned();o.vx=o.facing*768;
        if(c.bottom&&!m.point(o.x,o.y-16))o.vy=-1536;
    }else if(o.status===S.STUNNED){
        o.pic=!o.vx&&o.hp>0?3:o.bounced?o.vy<0?4:5:o.vx?6:7;
        if(c.bottom&&!o.bounced){o.bounced=true;w.blood(o,1,true);}
        if(o.held||c.bottom){
            if(o.counter>0)o.counter--;
            else if(o.hp>0){o.status=Y.IDLE;released(o,w);}
        }
    }else if(o.status===S.DEAD){
        if(!o.deadBody){o.deadBody=true;if(!o.noKill){w.stats.kills++;w.stats.hawkmanKills=(w.stats.hawkmanKills||0)+1;}}
        o.pic=8;
        if(o.vx||o.vy)o.status=S.STUNNED;
    }
    if(o.status>=S.STUNNED){tumble(o,c);if(!o.vx&&!o.vy&&o.hp<1)o.status=S.DEAD;}
    o.vx=slow(o.vx);
    if(o.status<S.STUNNED&&o.status!==Y.THROW)o.pic=o.vx?1:0;
    if(o.held)o.pic=o.hp>0?9:10;
}
function hawkTouch(o,w){                            // 4_271
    const h=w.hero;
    if(o.status>=S.STUNNED||!meets(o,h,w)||Math.abs(h.x-o.x-8)>8)return;
    if(!h.stunned&&canStomp(o,h,5)){
        A.parts.stomped(o,w);o.noKill=false;
        o.status=S.STUNNED;o.counter=200;o.vy=-1536;o.vx+=h.x<o.x+8?256:-256;o.fast=false;
    }else if(!h.invincible){
        if(w.map.point(o.x+8,o.y-4))bite(o,h);       // no room to throw him
        else if(o.status!==Y.THROW){
            const right=h.x>o.x+8;
            o.status=Y.THROW;o.vx=0;o.facing=right?1:-1;o.pic=2;
            h.x=o.x+(right?0:16);h.y=o.y;h.vy=-1536;h.vx=right?1536:-1536;h.stunned=true;h.bounced=false;h.wallHurt=1;
            if(w.held?.type==='goldIdol')w.held.y-=8;
            w.drop(h.vx,h.vy);
        }
    }
}

// ---- oTombLord and his flies. Pictures 0-3 look left, 4-7 right.
// Our own rules, off beside the original (w.original): while one tomb lord spits another waits, so that one fly is made a step;
// and at most five smash traps are under way at once, the next waits a step: eight solids can move, one is the ceiling, two are doors.
const TRAPS_AWAKE=5,lordWaits=(o,w)=>!w.original&&w.objects.some(p=>p!==o&&p.type==='tombLord'&&!p.dead&&p.status===R.ATTACK);
const trapWaits=w=>!w.original&&w.objects.filter(p=>(p.type==='smashTrap'||p.type==='smashTrapLit')&&!p.dead&&p.status!==0).length>=TRAPS_AWAKE;
function tombLord(o,w){
    const h=w.hero,m=w.map;
    let g=154;if(active(o,w))g=A.common(o,w,154);
    if(!w.nes&&!active(o,w,36,0))return;
    const c=move(o,w);fall(o,g);
    if(m.point(o.x+16,o.y+16))o.hp=0;
    if(o.hp<1){
        if(w.level===13)w.spawn('sceptre',o.x+16,o.y+16,{category:'item'});
        if(o.status===R.ATTACK)spit(o,w);            // his event goes on
        kill(o,w);return;                           // `bloodless`: scrCreateBlood(4) makes none
    }
    if(c.bottom&&o.status!==S.STUNNED)o.vy=0;
    if(o.rest>0)o.rest--;
    if(o.hit>0)o.hit--;
    if(o.status===R.IDLE){
        if(o.counter>0)o.counter--;
        if(o.counter<=0)o.status=R.WALK;
    }else if(o.status===R.WALK){
        if(o.counter>0)o.counter--;
        const f=o.facing,ahead=(h.x-o.x-16)*f,dy=h.y-o.y;
        if((f<0?c.left:c.right)||ahead<0&&Math.abs(dy-32)<16&&o.counter===0){o.pic=f<0?2:6;o.status=R.TURN;o.counter=30;}
        else if(ahead>0&&Math.abs(dy-16)<32&&o.rest===0&&!lordWaits(o,w)){o.status=R.ATTACK;o.pic=f<0?3:7;o.anim=-1;o.vx=0;}
        else o.vx=f*256;
    }else if(o.status===R.TURN)o.vx=0;
    else if(o.status===R.ATTACK){o.vx=0;o.rest=100;spit(o,w);}
    else o.status=R.WALK;
    const b=box(o);if(m.hit(b.x,b.y,b.w,b.h))o.y-=2;
    if(o.status===R.WALK||o.status===R.IDLE)o.pic=(o.facing<0?0:4)+o.status;
}
function spit(o,w){                                 // pictures 7 to 12, ten steps: a fly each
    if(o.anim<28||o.anim>48)return;
    const y=o.y+12+w.roll(5),vy=128-w.roll(768),vx=o.facing*F(3+w.roll(3));
    const f=w.spawn('fly',o.x+(o.facing<0?8:24),y,{vx,vy,facing:o.facing});if(!f.dead){flies(f,w);if(w.nes)fly(f,w);}     // it takes its first step at once, but bites after all others (w.nes: at once too)
}
function lordTouch(o,w){
    const h=w.hero;
    if(!meets(o,h,w)||Math.abs(h.x-o.x-16)>16)return;
    if(canStomp(o,h,8)){A.parts.stomped(o,w);o.noKill=false;}
    else if(!h.invincible){const hp=h.hp;bite(o,h,h.y<o.y);if(hp>0){h.hp=hp-2;h.dead=h.hp<=0;}}
}
const flies=(o,w)=>{glide(o,o.vx,o.vy);o.moved=w.time;};
const thrown=(h,vx,time)=>{if(h.hp>0){h.hp-=2;h.dead=h.hp<=0;}h.vx=vx;h.vy=-1024;h.stunned=true;h.stunTimer=time;};
// w.nes: as beamed() in area-ice.js, a caveman lies dead at once; one who was stunned counts when he comes to rest (`falls`, oCaveman.gml 207-230).
// Before he loses n lives; true: his status is dead
function diesNow(p,w,n){
    if(!w.nes||p.type!=='caveman'||p.hp>n)return false;
    if(p.deadBody)return false;
    p.deadBody=true;if(p.status===S.STUNNED){p.falls=true;return false;}
    w.stats.kills++;w.stats.cavemanKills=(w.stats.cavemanKills||0)+1;return p.status<S.STUNNED;
}
const stun=(p,vx,vy,time)=>{p.hp-=2;p.vx=vx;p.vy=vy;p.status=S.STUNNED;p.counter=time;};
function fly(o,w){                                  // no view, no age: it goes on to the next wall
    if(o.moved!==w.time)flies(o,w);else if(o.bitten===w.time)return;
    o.bitten=w.time;
    if(w.nes&&(o.x<w.viewX-4||o.x>w.viewX+324||o.y<w.viewY-4||o.y>w.viewY+244)){w.remove(o);return;}     // as magma
    const p=seen(o),b={x:p.x-4,y:p.y-4,w:8,h:8},h=w.hero;
    if(w.map.hit(b.x,b.y,b.w,b.h)){w.remove(o);return;}
    // Each NES fly tests the current pose. An earlier fly may have stunned him this turn.
    if(overlaps(b,w.nes?A.heroBox(h):heroBox(h,w))){thrown(h,o.vx,20);w.remove(o);return;}
    for(const p of struckBy(w)){
        if(p.dead||p.type==='tombLord'||!overlaps(w.nes?box(p):bodyOf(p),b)||w.nes&&p.slot===undefined&&p.source!==255)continue;
        if(p.type!=='damsel'){if(!enemy(p))continue;const dies=diesNow(p,w,2);stun(p,o.vx,-1024,20);if(dies)p.status=S.DEAD;}
        else{
            if(p.invincible)continue;
            if(p.held)w.drop(0,0);
            p.hp-=2;p.vy=-1536;p.status=2;p.counter=120;p.vx=mul(o.vx,0.3);
        }
        w.remove(o);return;
    }
}

// ---- lava: oLava, and what falls into it
const inLava=(w,x,y,n,h)=>{                         // a box; the surface begins one row down
    for(let r=y>>4;r<=(y+h-1)>>4;r++)for(let c=x>>4;c<=(x+n-1)>>4;c++){
        const k=r<0||c<0||c>=w.cols||r>=w.rows?0:w.kind[r*w.cols+c];
        if(kindLiquid[k]===2&&(k===K.lava||y+h-1>r*16))return true;
    }
    return false;
};
function spurts(w){                                 // one record for each cell that spurts
    const h=w.hero;
    for(const s of w.spurts){
        const x=(s.i%w.cols)*16,y=((s.i/w.cols)|0)*16;
        if(!within(h.x-x,h.y-y,240)||w.kind[s.i]!==K.lavaSpurt&&w.kind[s.i]!==K.smashTrap)continue;   // also behind a trap at rest
        if(s.left>0){s.left--;continue;}
        s.left=s.time;
        if(w.roll(8)===0){const o=erupt(w,x+8,y-4);o.vy=-F(1+w.roll(4));magma(o,w);if(w.nes&&!o.dead)o.active=active({x:o.x-8,y:o.y-8},w);}    // else a flame, that is only a picture
    }
}
// oEnemy 124-134 for the creatures of other files: under the surface they are gone, in it they are dead and sink. True: gone.
function drowned(o,w){
    const x=o.x+(o.type==='giantSpider'?16:middle(o));
    if(!lava(w,x,o.y-1)||o.type==='tombLord'&&lava(w,x,o.y+30))return false;       // he still leaves his sceptre
    released(o,w);w.remove(o);return true;
}
// w.nes: only who has his feet in the lava can be under it; whom the hero holds is left alone; a man lies dead at once, all others are gone at once
// and leave nothing: a skull or gems would mostly fall into the lava too
function burns(o,w,go){
    const big=o.type==='giantSpider',x=o.x+(big?16:8);
    if(o.held||!lava(w,x,o.y+(big?30:14))){go(o,w);return;}
    if(o.type!=='caveman'&&o.type!=='shopkeeper'||lava(w,x,o.y-1)){w.remove(o);return;}
    if(o.type==='shopkeeper'&&o.status<S.STUNNED){
        o.hp=0;o.vx=0;o.vy=26;
        C.die(o,w);                   // oShopkeeper 120 and 534: he is DEAD before the state event
    }
    o.status=S.DEAD;o.deadBody=true;
    burnsUp(o,w,go);
}
function burnsUp(o,w,go){                           // creatures.js: dead, and nobody's kill
    if(o.held||!lava(w,o.x+(o.type==='giantSpider'?16:8),o.y+(o.type==='giantSpider'?30:14))){go(o,w);return;}
    const was={...w.stats};
    o.hp=0;o.vx=0;o.vy=26;go(o,w);
    for(const k in w.stats)if(/kills?$/i.test(k))w.stats[k]=was[k]??0;
}
const heavyThing=o=>!o.dead&&!o.held&&!o.buried&&!o.attachedId&&(o.value>0||A.isItem(o)||o.type==='goldIdol'||o.type==='damsel');
const nearView=(o,w)=>o.x>=w.viewX-16&&o.x<w.viewX+336&&o.y>=w.viewY-16&&o.y<w.viewY+256;
const sinks=o=>{o.sunk=(o.sunk||0)+1;if(o.sunk>=10){o.sunk-=20;o.y++;}};     // 0.05 a step: o.y is the rounded place, o.sunk the rest in twentieths
// IG_LOOK wakes resting items around a batch of terrain edits. A single
// edited column only wakes items that overlap it horizontally.
function terrainWokeItem(w,o,width){
    if(!w.changes?.length)return false;
    let left=w.cols,right=0,top=w.rows,bottom=0;
    for(const i of w.changes){
        const c=i%w.cols,r=Math.floor(i/w.cols);
        left=Math.min(left,c);right=Math.max(right,c);
        top=Math.min(top,r);bottom=Math.max(bottom,r);
    }
    if(w.changes.length>=26||right-left>=13||bottom-top>=13)return true;
    if(o.y<(top-1)*16||o.y>=(bottom+2)*16+1)return false;
    if(left===right)return o.x+width/2>left*16&&o.x-width/2<(right+1)*16;
    return o.x>=(left-1)*16&&o.x<(right+2)*16;
}
function lavaTakes(w){                              // after their own steps: oItem 213-240, oTreasure 90-100, oJar, oSkull, oDice, oDamsel 128
    for(const o of w.objects){
        if(o.type==='pushBlock'&&!o.dead){
            if(w.nes)continue;                      // floats()
            if(lava(w,o.x+8,o.y+14)&&!w.map.hit(o.x+8,o.y+17,1,1,SOLID,o)){if(o.inLava)o.y=o.lavaY;sinks(o);o.vy=0;o.inLava=true;o.lavaY=o.y;}
            else o.inLava=false;
            continue;
        }
        if(!heavyThing(o)||!nearView(o,w))continue;
        if(o.type==='damsel'){
            if(!o.invincible&&lava(w,o.x,o.y+6)){if(o.hp>0){o.hp=0;w.stats.damselsKilledTotal++;}o.status=S.DEAD;o.deadBody=true;o.vx=0;o.vy=26;}
            continue;
        }
        if(w.nes){                                  // one point, a bomb bursts in its next step
            if(!lava(w,o.x,o.y+3))continue;
            const b=o.w?box(o):{x:o.x-o.half,y:o.y-o.top,w:2*o.half,h:o.top+o.bottom};
            if(!o.vx&&!o.vy&&w.map.hit(b.x,b.y+b.h,b.w,1,SOLID,o)&&!terrainWokeItem(w,o,b.w)&&o.freed!==w.time)continue; // the ROM skips items that are still at rest; one that just came out of a wall is not (oItem 3_0 sinks everything)
            o.vx=o.vy=0;if(w.time%20===0)o.y++;
        }else if(inLava(w,o.x-3,o.y-3,7,7)){o.vx=o.vy=0;sinks(o);}
        if(o.type!=='sceptre'&&lava(w,o.x,o.y-5)){if(o.type==='bomb'&&w.nes){if(o.fuse!==undefined)o.fuse=1;}else if(o.type==='bomb')w.detonate(o);else w.remove(o);}
    }
}
// w.nes: a push block in lava does not fall, it sinks a pixel in 20 steps
function floats(o,w){
    o.floats=!!(w.nes&&w.hasLava&&lava(w,o.x+8,o.y+14));if(!o.floats)return false;      // and stays a sprite
    o.vy=0;if(w.time%20===0&&!w.map.hit(o.x+8,o.y+17,1,1,SOLID,o))o.y++;
    return true;
}
// w.nes: lava stops the extending end. Submerged pieces go at once, then the flame climbs eight pixels in eight steps.
function ropesFray(w){
    for(const o of w.objects)if(o.type==='ropeTop'&&!o.dead){
        const end=o.end??w.objects.find(p=>p.type==='ropeEnd'&&!p.dead&&p.x===o.x&&p.y===o.y+8*p.count);
        if(end&&!end.dead){
            if(!end.count||!lava(w,end.x+4,end.y))continue;
            w.remove(end);
            o.count=end.count;
        }
        if(!o.count)continue;
        const wet=()=>o.count>0&&lava(w,o.x+4,o.y+8*o.count),less=()=>{const p=w.objects.find(p=>p.type==='rope'&&!p.dead&&p.x===o.x-8&&p.y===o.y+8*o.count);if(p)w.remove(p);o.count--;};
        if(wet()){while(wet())less();o.flame=6;}
        else if(o.flame&&--o.flame===0){less();o.flame=8;}
    }
}
// oRope: each piece in the lava lights a flame that climbs a pixel a step; a piece it touches goes a step later.
function ropesBurn(w){
    if(w.nes){ropesFray(w);return;}
    for(const o of w.objects)if(o.type==='rope'&&o.burnt)w.remove(o);
    for(const o of w.objects)if(o.type==='rope'&&!o.dead&&lava(w,o.x+12,o.y))w.burns.push({x:o.x+8,y:o.y});
    if(w.burns.length)w.burns=w.burns.filter(b=>{
        b.y--;
        const ropes=w.map.ropes.filter(r=>r.object&&!r.object.dead&&Math.abs(r.object.x+8-b.x)<=1);
        for(const r of ropes)if(b.y>=r.y&&b.y<r.y+r.h)r.object.burnt=true;
        return !w.map.point(b.x,b.y)&&ropes.some(r=>r.y<=b.y+8&&r.y+r.h>b.y-8);
    });
}

// ---- oMagma, oMagmaMan
function erupt(w,x,y,props={}){
    const roll=w.roll,vx=roll(1024)-roll(1024),vy=-256-roll(512),pull=F((1+roll(6))/10);
    return w.spawn('magma',x,y,{vx,vy,pull,...props});
}
function magma(o,w){
    if(o.dead||o.moved===w.time)return;o.moved=w.time;       // the lava's magma takes its first step at once
    const m=w.map;
    if(o.x<w.viewX-4||o.x>w.viewX+324||o.y<w.viewY-4||o.y>w.viewY+244||o.life<=0){w.remove(o);return;}
    o.life--;
    const c=move16(o,w);
    if(lava(w,o.x,o.y-4)){w.remove(o);return;}
    if(o.vy<1536)o.vy+=o.pull;
    if(c.top&&o.vy<0)o.vy=-mul(o.vy,0.8);
    if(c.left||c.right)o.vx=-mul(o.vx,0.5);
    if(c.bottom){o.vx=o.vy=0;o.pic=1;}
    const h=w.hero,b=picture(o);
    burnHero(o,w,b);
    if(wetCell(w,b)){w.remove(o);return;}
    burnOthers(o,w,b,()=>true);
    if(plays(o,3,10)&&o.pic===1){w.spawn('magmaMan',o.x-8,o.y-8,{hp:o.hp,moved:w.time});w.remove(o);}
}
const move16=(o,w)=>move(o,w);
const wetCell=(w,b)=>{for(let r=b.y>>4;r<=(b.y+b.h-1)>>4;r++)for(let c=b.x>>4;c<=(b.x+b.w-1)>>4;c++)if(A.parts.isWater(w.kind[r*w.cols+c]))return true;return inLava(w,b.x,b.y,b.w,b.h);};
function burnHero(o,w,b){
    const h=w.hero;
    if(h.invincible||!overlaps(b,heroBox(h,w)))return;
    h.invincible=30;thrown(h,h.x<o.x?-1536:1536,20);
}
function burnOthers(o,w,b,stuns){
    for(const p of w.objects)if(p!==o&&enemy(p)&&p.type!=='magmaMan'&&overlaps(w.nes?box(p):bodyOf(p),b)){
        const dies=diesNow(p,w,2);p.hp-=2;p.vy=-1024;p.vx=o.x<p.x?-768:768;     // towards the fire, as it stands there
        if(stuns(p)){p.status=dies?S.DEAD:S.STUNNED;p.counter=50;}
    }
}
function magmaMan(o,w){
    if(o.moved===w.time)return;
    const m=w.map,roll=w.roll,b=box(o);
    if(o.hp>0)o.hp--;
    if(o.hp<1||m.point(o.x+8,o.y+8)){o.vx=o.vy=0;o.status=S.DEAD;o.pic=2;}
    fall(o,154);
    const c={left:!!m.hit(b.x-1,b.y,1,b.h),right:!!m.hit(b.x+b.w,b.y,1,b.h),bottom:!!m.hit(b.x,b.y+b.h,b.w,1)};
    let gone=false;
    if(c.bottom)o.vy=0;else{magma(erupt(w,o.x+8,o.y+8),w);gone=true;}
    const rest=()=>{o.status=Y.IDLE;o.counter=20+roll(31);o.vx=0;};
    if(o.status===Y.IDLE){
        if(c.bottom&&o.counter>0)o.counter--;
        if(o.counter<1){
            if(!gone)o.facing=roll(2)?1:-1;
            o.status=Y.WALK;
            if(roll(6)===0){magma(erupt(w,o.x+8,o.y+8,{hp:o.hp}),w);gone=true;}    // on the edge of a floor he becomes two
        }
    }else if(o.status===Y.WALK&&!gone){
        if(c.left||c.right)o.facing=-o.facing;
        o.vx=o.facing*384;
        if(!m.point(o.x+(o.facing<0?-1:16),o.y+16))rest();
        if(roll(100)===0)rest();
    }
    if(gone){w.remove(o);return;}
    move(o,w);
    const d=box(o);if(m.hit(d.x,d.y,d.w,d.h))o.y-=2;
    if(o.status<S.STUNNED)o.pic=o.vx?1:0;
    const p=picture(o);
    burnHero(o,w,p);
    burnOthers(o,w,p,q=>q.type!=='tombLord'&&q.type!=='yetiKing');
    for(const q of w.objects)if(q.type==='bomb'&&!q.dead&&overlaps(itemBox(q),p)){
        if(q.fuse===undefined||q.fuse>40)q.fuse=8+roll(5);
        const vx=F(2+roll(3));q.vx=q.x<o.x?-vx:vx;if(q.y<o.y)q.vy=-F(2+roll(3));q.attachedId=0;q.static=false;
        if(q.held)w.drop(q.vx,q.vy);
    }
    if(plays(o,1,2)&&o.pic===2)w.remove(o);
}

// ---- smash traps. Places in half pixels: o.x is the rounded one, o.fx what is left (-128, 0, 128).
const half=v=>{const n=v>>1;return v&1?n+(n&1):n;};  // round: a half goes to the even pixel
// At rest since the start it is a cell (kind smashTrap, and what it hides in a hiddenCell); from its first move on it is a block.
function settle(o,w){
    const i=(o.y>>4)*w.cols+(o.x>>4);if(w.kind[i]!==K.smashTrap)return;
    o.rests=true;o.below=w.objects.find(q=>q.type==='hiddenCell'&&!q.dead&&(q.y>>4)*w.cols+(q.x>>4)===i)?.extra||KIND.empty;
    w.map.blocks=w.map.blocks.filter(q=>q!==o);
}
function lift(o,w,blown){                           // blown: the blast takes the spikes behind it too
    if(!o.rests)return;
    o.rests=false;clear((o.y>>4)*w.cols+(o.x>>4),w);if(blown&&o.below===KIND.spikes)clear((o.y>>4)*w.cols+(o.x>>4),w);
    w.map.blocks.push(o);
}
// The mattock on a trap at rest: world.js asks what stands for this cell.
function resting(w,hit){
    const o=w.objects.find(o=>o.rests&&!o.dead&&o.x>>4===hit.c&&o.y>>4===hit.r);if(o)lift(o,w);return o;
}
function smash(o,w){
    const m=w.map,h=w.hero;let X=2*o.x+o.fx/128,Y2=2*o.y+o.fy/128;
    if(!(X>2*w.viewX-32&&X<2*w.viewX+672&&Y2>2*w.viewY-32&&Y2<2*w.viewY+512))return;
    const at=n=>half(n),wall={                      // isCollisionRight(n) and its brothers; box 1 to 15
        right:n=>!!m.hit(at(X+28+2*n),at(Y2+2),1,at(Y2+28)-at(Y2+2)+1,SOLID,o),left:n=>!!m.hit(at(X+2-2*n),at(Y2+2),1,at(Y2+28)-at(Y2+2)+1,SOLID,o),
        bottom:n=>!!m.hit(at(X+2),at(Y2+28+2*n),at(X+28)-at(X+2)+1,1,SOLID,o),top:n=>!!m.hit(at(X+2),at(Y2+2-2*n),at(X+28)-at(X+2)+1,1,SOLID,o)};
    if(o.status===0){
        const dx=2*h.x-X,dy=2*h.y-Y2;
        if(o.counter>0)o.counter--;
        if(o.counter<1&&within(dx,dy,180)&&!trapWaits(w)){
            const row=Math.abs(dy-16)<16,col=Math.abs(dx-16)<16;
            o.dir=row&&dx>16&&!wall.right(2)?0:col&&dy>16&&!wall.bottom(2)?1:row&&dx<16&&!wall.left(2)?2:col&&dy<16&&!wall.top(2)?3:-1-o.dir;
            if(o.dir>=0){o.status=1;o.speed=0;lift(o,w);}else o.dir=-1-o.dir;
        }
    }else if(o.status===1){
        const c={left:wall.left(1),right:wall.right(1),top:wall.top(1),bottom:wall.bottom(1)},side=['right','bottom','left','top'][o.dir],d=o.dir<2?1:-1;
        if(!o.struck&&o.speed<8)o.speed++;           // half pixels a step, up to 4 pixels
        if(o.dir&1)Y2+=d*o.speed;else X+=d*o.speed;
        if(c[side]){const back=wall[side](2)?6:2;if(o.dir&1)Y2-=d*back;else X-=d*back;o.struck=true;}
        const b={x:at(X-2),y:at(Y2-2),w:at(X+34)-at(X-2)+1,h:at(Y2+34)-at(Y2-2)+1};
        if(w.objects.some(p=>p.type==='tombLord'&&!p.dead&&overlaps(bodyOf(p),b)))o.struck=true;
        if(o.struck)o.speed=0;
        if(o.struck&&!c.left&&!c.right&&!c.top&&!c.bottom){o.status=0;o.struck=false;o.counter=50;}
    }else{sinks(o);if(lava(w,o.x,o.y-1))w.remove(o);return;}
    o.x=at(X);o.y=at(Y2);o.fx=(X-2*o.x)*128;o.fy=(Y2-2*o.y)*128;
    if(o.rests&&kindLiquid[o.below]===2)lift(o,w);
    if(w.hasLava&&inLava(w,at(X+2),at(Y2+2),at(X+30)-at(X+2)+1,at(Y2+30)-at(Y2+2)+1)){o.status=SUNK;o.speed=0;o.sunk=o.fy/128*10;o.fy=0;}
}

// ---- the idol's room: ceiling and doors. In oPlayer1 1500-1550, when he takes it.
function idol(w){
    if(w.level<13)return A.idol(w);
    const cols=w.cols,h=w.hero,cells=k=>{const l=[];for(let i=0;i<w.kind.length;i++)if(w.kind[i]===k)l.push(i);return l;},X=i=>(i%cols)*16,Yi=i=>((i/cols)|0)*16;
    const roof=cells(K.ceilingTrap);
    if(!roof.length){                               // no ceiling: the blocks near him go at once
        if(cells(K.trapBlock).length)w.shake=Math.max(w.shake||0,10);
        if(w.nes){w.falling=cells(K.trapBlock).filter(i=>within(...apart({x:X(i),y:Yi(i),w:16,h:16},A.heroBox(h)),90)).map(i=>({i,left:0}));return;}
        for(const i of cells(K.trapBlock))if(within(...apart({x:X(i),y:Yi(i),w:16,h:16},A.heroBox(h)),90))clear(i,w);
        return;
    }
    w.shake=Math.max(w.shake||0,20);
    for(const i of roof){clear(i,w);addBlock(w,'ceilingTrap',X(i),Yi(i));}
    const doors=cells(K.stoneDoor).filter(i=>w.kind[i+cols]===K.stoneDoorLow),near=dx=>{let best=-1,least=Infinity;for(const i of doors){const d=(X(i)-h.x-dx)**2+(Yi(i)-h.y+64)**2;if(d<least){least=d;best=i;}}return best;};
    for(const i of new Set([near(-64),near(64)]))if(i>=0){
        w.setKind(i%cols,(i/cols)|0,K.brick);w.setKind(i%cols,((i/cols)|0)+1,K.brick);      // the wall behind it
        if(w.nes){const low=addBlock(w,'stoneDoorLow',X(i),Yi(i)+16);const up=low.upper=addBlock(w,'stoneDoor',X(i),Yi(i));up.low=low;up.w=16;up.h=16;continue;}
        const o=w.spawn('stoneDoor',X(i),Yi(i));o.solidRect={x:o.x+1,y:o.y,w:14,h:32,movable:false,ownerId:o.id};w.map.blocks.push(o.solidRect);
    }
}
const clear=(i,w)=>w.setKind(i%w.cols,(i/w.cols)|0,KIND.empty);
function ceiling(o,w){                              // a pixel in four steps, until one pixel is left
    if(o.status===DROP){
        if(o.counter>0){o.counter--;if(w.nes)return;}else{o.counter=3;o.y++;}     // there it looks only when it has moved
        if(w.map.point(o.x+8,o.y+17)){o.status=WAIT;if(w.nes)lands(o,o.y+1,K.ceilingTrap,w);}
    }else if(!w.nes&&w.map.hit(o.x,o.y+16,16,1,SOLID,o))o.y--;
}
// On the console what has come down on the grid is a cell again, a pixel lower than the original keeps it. Off the grid it stays as it is.
function lands(o,y,k,w){
    const c=o.x>>4,r=y>>4;if(y&15||w.map.flags(c,r)&SOLID)return;
    w.map.blocks.splice(w.map.blocks.indexOf(o),1);o.dead=true;o.landed=true;w.setKind(c,r,k);
}
// There a door is two blocks, 16 wide, the lower one first; if a blast takes one the other goes on. It has its own step after his and stops on the floor.
function halves(o,w){
    if(o.status===WAIT||o.low&&!o.low.dead)return;
    const h=w.hero,m=w.map,up=o.upper&&!o.upper.dead?o.upper:null,l=h.x-h.half,over=()=>l<o.x+16&&l+2*h.half>o.x,row=y=>y>=(up??o).y&&y<o.y+16;
    o.vy=Math.min(1536,o.vy+256);
    for(let n=o.vy>>8;n>=0;n--){
        if(m.hit(o.x,o.y+16,16,1,SOLID,o)){
            o.status=WAIT;o.vy=0;if(up){up.status=WAIT;lands(up,up.y,K.stoneDoor,w);}
            lands(o,o.y,o.type==='stoneDoor'?K.stoneDoor:K.stoneDoorLow,w);return;
        }
        if(!n||over()&&row(h.y-h.top-1)&&(m.hit(l,h.y+8,2*h.half,1)||(h.y++,false)))return;
        o.y++;if(up){up.y++;up.vy=o.vy;}
    }
}
function door(o,w){                                 // its own step; it moves in solids()
    if(w.nes)return halves(o,w);
    const floor=!!w.map.hit(o.x+1,o.y+32,14,1,SOLID,o.solidRect);
    if(o.status===DROP){o.vy=Math.min(1536,o.vy+256);if(floor){o.status=WAIT;o.vy=0;}}
    else if(floor){o.y--;o.solidRect.y--;}
}
// Before the hero's step (gameStepEvent.gml): the door goes through walls, takes him with it, or pushes his head down.
function lower(o,w){
    const h=w.hero,m=w.map,q=o.solidRect,l=h.x-h.half,over=()=>l<q.x+q.w&&l+2*h.half>q.x,row=y=>y>=q.y&&y<q.y+q.h,free=()=>!m.hit(l,h.y+8,2*h.half,1);
    for(let n=o.vy>>8;n>0;n--){
        if(over()&&row(h.y+9)){q.y+=5;if(free())h.y++;q.y-=5;}
        else if(over()&&row(h.y-h.top-1)){if(!free())break;h.y++;}
        q.y++;o.y++;
    }
}
// The door is one thing of two cells: any blow takes all of it, and the wall behind it shows (oTempleFake). A blast goes on and takes
// the wall too where it reaches; the mattock is over: its cell becomes wall as well.
function doorBroken(w){
    const cols=w.cols,blast=w.objects.some(o=>o.type==='explosion');
    for(const i of w.changes.slice()){
        const j=w.kind[i+cols]===K.stoneDoorLow&&w.kind[i]!==K.stoneDoor?i+cols:w.kind[i-cols]===K.stoneDoor&&w.kind[i]!==K.stoneDoorLow?i-cols:-1;
        if(j<0)continue;
        w.setKind(j%cols,(j/cols)|0,K.brick);if(!blast)w.setKind(i%cols,(i/cols)|0,K.brick);
    }
}
// oPlayer1 1920-1951, in his own step.
function strikes(w){
    const h=w.hero;w.lying=!!h.stunned;
    // Touching is enough, resting or not; oSmashTrapLit is no child of oSmashTrap and does nothing.
    const b={x:h.x-6,y:h.y-6,w:13,h:14};let best=null,least=Infinity,touched=false;
    for(const o of w.objects)if(o.type==='smashTrap'&&!o.dead){
        const dx=2*(o.x-h.x)+o.fx/128,dy=2*(o.y-h.y)+o.fy/128,d=dx*dx+dy*dy;if(d<least){least=d;best=o;}
        if(overlaps(o,b))touched=true;
    }
    if(touched){
        const vx=F(4+w.roll(3));h.hp-=10;h.dead=h.hp<=0;h.vx=2*(best.x+8-h.x)+best.fx/128<0?-vx:vx;h.vy=best.dir===1?1024:-1536;
        if(w.held)w.drop(w.held.vx,w.held.vy);
    }
    const c={x:h.x-2,y:h.y-9,w:5,h:3};
    if(w.objects.some(o=>o.type==='ceilingTrap'&&!o.dead&&overlaps(o,c))){h.hp-=10;h.dead=h.hp<=0;}
}

// ---- oSceptre, oPsychicWaveP. pad: the keys, DOWN is 4 there; ducks: his picture is that of ducking.
function use(o,w,pad,ducks){                        // scrUseItem 276-328. True: done.
    if(o.type!=='sceptre')return false;
    const h=w.hero;
    if(ducks){if(pad&H.PAD.DOWN){o.safe=10;w.drop(mul5(h.vx+h.facing*2048),128);}return true;}
    if(!w.weaponCooldown){w.spawn('psychicWaveP',h.x+h.facing*12,h.y-2,{vx:h.facing*1536,facing:h.facing});w.weaponCooldown=20;}
    return true;
}
const mul5=v=>Math.round(v*0.4);
const WAVE=[1,2,3,5,5,6];                           // half its size, picture by picture; from the 6th to the 24th 6, then 7
const foe=p=>enemy(p)&&p.type!=='fakeBones';      // oFakeBones.gml: its parent is no oEnemy
function waveP(o,w){
    if(o.counter>0){o.counter--;glide(o,o.vx,0);}
    else{
        const p=seen(o);let best=null,least=Infinity;
        for(const q of w.objects)if(foe(q)&&loaded(q,w)){const d=(q.x-p.x)**2+(q.y-p.y)**2;if(d<least){least=d;best=q;}}
        if(best){const [x,y]=toward(w,best.x+8-p.x,best.y+8-p.y);o.vx=2*x;o.vy=2*y;}    // w.nes: halved where it is more than 175 away
        else if(o.grown===5)o.vx=o.vx<0?-512:512;    // nobody is there: on as before
        glide(o,o.vx,o.vy);
    }
    const p=seen(o),n=o.grown>>2,r=n===24?7:WAVE[Math.min(5,n)],b={x:p.x-r,y:p.y-r,w:2*r,h:2*r};
    for(const q of struckBy(w)){
        if(q.dead||!loaded(q,w)||!overlaps(w.nes?box(q):bodyOf(q),b))continue;
        if(q.type==='damsel'){if(!q.invincible)beamed(q,w);w.remove(o);return;}
        if(foe(q)&&q.type!=='alienBoss'&&!q.invincible)beamed(q,w);
    }
    if(++o.grown>=100)w.remove(o);
}
// ---- the gold door, and the City of Gold
function goldDoor(w){
    const o=w.held;
    const cover=o?.type==='sceptre'&&w.kind[w.goldDoor]===K.smashTrap&&w.objects.find(q=>q.type==='hiddenCell'&&!q.dead&&q.extra===K.goldDoor);     // a trap rests before it
    if(o?.type==='sceptre'&&(cover||w.kind[w.goldDoor]===K.goldDoor)){
        const x=(w.goldDoor%w.cols)*16,y=((w.goldDoor/w.cols)|0)*16;
        if(overlaps({x:o.x-8,y:o.y-5,w:16,h:10},{x,y,w:16,h:16})){
            if(w.equipment.crown){w.remove(o);if(cover)cover.extra=K.exit;else w.setKind(x>>4,y>>4,K.exit);w.goldExit={x:x+8,y:y+8};}
            else{w.message='The sceptre fits... but nothing is happening!';w.messageTimer=100;}
        }
    }
    if(w.goldExit){                                 // two ways out: the one whose cell he stands in counts
        const h=w.hero,e=w.goldExit,on=(h.x>>4)===(e.x>>4)&&(h.y>>4)===(e.y>>4);
        w.exit=on?e:w.mainExit;(w.state??={}).cityOfGold=on;
    }
}
const TREASURE={[K.rubyBrick]:['rubyBig',1],[K.xocDiamond]:['diamond',2],[K.xocRuby]:['rubyBig',2],[K.xocSapphire]:['sapphireBig',2],[K.xocEmerald]:['emeraldBig',2]};
function behind(k,w,i){
    const t=TREASURE[k];
    if(t&&w)for(let n=0;n<t[1];n++)w.spawn(t[0],(i%w.cols)*16+8,((i/w.cols)|0)*16+8,{category:'treasure'});
    return A.behind(k,w,i);
}
function goldBlocks(w){                             // push blocks of gold (oPushBlock 1_0)
    const roll=w.roll,off=()=>roll(5)-roll(5);
    for(const o of w.objects.slice())if(o.type==='pushBlock'&&o.dead&&!o.paid){
        o.paid=true;
        for(let i=0;i<4;i++){const x=o.x+8+off(),y=o.y+8+off(),vx=F(roll(4)-roll(4)),vy=F(2+roll(3));w.spawn(i<3?'goldChunk':'goldNugget',x,y,{vx,vy,category:'treasure'});}
    }
}

// ---- what the level has
function setUp(w){
    w.spurts=[];w.burns=[];w.hasLava=false;w.goldDoor=-1;w.temple=true;
    w.map.low??=new Uint8Array(w.kind.length);              // traps and blocks off the grid: walking he is lifted as in the original, see lifted() of gml-hero.js
    const under=new Map(w.objects.filter(o=>o.type==='hiddenCell').map(o=>[(o.y>>4)*w.cols+(o.x>>4),o.extra]));   // behind a trap at rest
    for(let i=0;i<w.kind.length;i++){
        const k=w.kind[i]===K.smashTrap&&under.get(i)||w.kind[i];
        if(kindLiquid[k]===2)w.hasLava=true;
        if(k===K.lavaSpurt){const time=100+w.roll(201);w.spurts.push({i,time,left:time});}      // oLava 0_0
        if(k===K.goldDoor)w.goldDoor=i;
        if(w.flags?.cityOfGold&&w.goldCells&&[K.brick,K.rubyBrick,K.block,K.xoc,K.xocDiamond,K.xocSapphire,K.xocEmerald,K.xocRuby].includes(k))w.goldCells[i]=2;
    }
    for(const o of w.objects){
        if(BLOCK.has(o.type)){o.category='solid';if(!w.map.blocks.includes(o))w.map.blocks.push(o);if(/^smash/.test(o.type))settle(o,w);}
        if(o.type==='crystalSkull'){o.type='goldIdol';o.skull=true;o.worth=15000*(((w.level-1)>>2)+1);o.trigger=true;o.heavy=true;o.half=o.top=o.bottom=4;}     // the original's type is "Gold Idol" too
    }
}
function solids(w){
    if(!w.temple)setUp(w);
    for(const o of w.objects)if(o.type==='stoneDoor'&&!o.dead&&o.vy)lower(o,w);
}
function before(w){if(!w.temple)setUp(w);strikes(w);if(w.hasLava&&w.level<16)spurts(w);}
function after(w){
    if(!w.nes)for(const o of w.objects)if(o.type==='fly'&&!o.dead&&o.bitten!==w.time)fly(o,w);
    if(w.hasLava){lavaTakes(w);ropesBurn(w);}
    doorBroken(w);
    if(w.goldDoor>=0)goldDoor(w);
    if(w.flags?.cityOfGold)goldBlocks(w);
}

// ---- the interface
const steps={hawkman,tombLord,fly,magma,magmaMan,psychicWaveP:waveP,smashTrap:smash,smashTrapLit:smash,ceilingTrap:ceiling,stoneDoor:door,stoneDoorLow:door};
const touches={hawkman:hawkTouch,tombLord:lordTouch};
function touch(o,w){
    if(o.dead)return;
    touches[o.type]?.(o,w);
    if(o.type==='hawkman'&&plays(o,o.fast?2:1,2)&&o.pic===2){o.status=Y.IDLE;o.pic=0;}
}
function step(o,w){
    if(o.moved===w.time)return;                     // magma just thrown up has had its first step
    const creature=o.category==='creature';
    o.active=o.type==='tombLord'&&!w.nes?active(o,w,36,0):!creature||o.type==='magmaMan'||active(o,w);
    if(w.nes&&/^magma|^fly$|^psychic/.test(o.type))o.active=o.type==='magma'?active({x:o.x-8,y:o.y-8},w):active(o,w);    // there they sleep out of the view as all others do
    if(!o.active&&!(w.nes&&o.held))return;
    if(w.nes&&o.active&&!o.held&&(o.type==='hawkman'||o.type==='tombLord'))A.parts.spearsHit(o,w,o.type==='hawkman');
    if(o.twice)o.twice(o,w);                        // see area-jungle.js
    if(w.hasLava&&creature&&o.type!=='magmaMan'&&active(o,w)&&drowned(o,w))return;
    steps[o.type](o,w);
    if(o.dead)return;
    if(o.type==='hawkman'&&w.contacts&&o.status<S.STUNNED&&meets(o,w.hero,w)&&Math.abs(w.hero.x-o.x-8)<=8)w.contacts.push(o);
    else touch(o,w);
    if(o.dead)return;
    if(o.type==='tombLord'&&plays(o,o.status===R.ATTACK?2:1,4)){
        const p=o.pic&3;
        if(p===2){o.facing=-o.facing;o.status=R.WALK;}
        if(p===3){o.status=R.IDLE;o.counter=30;}
    }
}
// As in area-ice.js.
function hit(o,w,amount,source='whip',fromX=w.hero.x,by=null){
    if(o.dead)return;
    const t=o.type,stunned=(n,vx,vy)=>{o.status=S.STUNNED;o.counter=n;o.vx=vx;o.vy=vy;};
    if(source==='bomb'){
        if(BLOCK.has(t)){lift(o,w,true);w.remove(o);return;}
        if(o.category!=='creature')return;
        if(t==='magmaMan'){for(let i=0;i<2;i++){const q=erupt(w,o.x+8,o.y-4);q.vy=-F(1+w.roll(3));}w.remove(o);return;}
        o.hp-=amount;o.vx=F((o.x>fromX?1:-1)*5);o.vy=-1536;return;
    }
    if(o.category!=='creature')return;
    if(source==='bullet'){
        o.hp-=4;o.vx=by?by.vx:0;o.vy=-1024;
        if(t==='tombLord'){o.vx=mul(o.vx,0.5);o.vy=-512;}
        if(t==='hawkman'){w.blood(o,1);if(o.status!==S.DEAD){o.status=S.STUNNED;o.counter=20;}}
        return;
    }
    if(source==='projectile'){                      // oItem 304-416, and thrown bodies, oEnemy 227-325
        const body=!!by&&C.has(by.type);
        if(t==='magmaMan')return;
        if(t==='hawkman'){if(body?o.status<S.STUNNED:o.status!==S.STUNNED){o.hp-=amount;w.blood(o,1);stunned(200,o.vx,-1536);}}
        else if(!o.hit){o.hp-=amount;o.hit=20;}
        o.vx=!by?0:body?by.vx:mul(by.vx,0.3);return;
    }
    if(t==='hawkman'){
        if(o.status>=S.STUNNED&&source!=='machete')return;
        o.hp-=amount;o.noKill=false;w.blood(o,1);stunned(200,fromX<o.x+8?512:-512,-768);o.fast=false;
    }else if(t==='tombLord'&&!w.back){              // only blows at his upper part
        if(o.hit||w.hero.y>=o.y+12)return;
        o.hit=10;o.hp-=amount;o.noKill=false;
    }else if(t==='tombLord'||w.back){o.hp-=amount;o.noKill=false;}   // whip and machete do nothing to a magma man, only the start of the blow
}
// Looks wake hawkmen as they wake cavemen: any near the hero, whoever looked.
function wakes(o,w){
    const dx=Math.sign(o.vx)*10,r=box(o),d=H.gap(w.map,r.x,r.y,r.w,r.h,'x',dx).distance,h=w.hero;
    if(!overlaps({x:dx<0?r.x-d:r.x,y:r.y,w:r.w+d,h:r.h},{x:h.x-h.half,y:h.y-h.top,w:2*h.half,h:h.top+8}))return;
    for(const p of w.objects)if(p.type==='hawkman'&&!p.dead&&p.status<S.STUNNED&&within(...apart(picture(p),A.heroBox(h)),100))p.status=Y.ATTACK;
}
// Kali's thanks for a stunned one, half of it for a dead one (`favor` in 0_0).
const FAVOR={hawkman:6,manTrap:2,yeti:4,caveman:2,shopkeeper:12};
const favor=o=>FAVOR[o.type]||1;
function nativeSpear(o,w){
    if(w.nes&&w.spears?.length&&!o.held&&active(o,w)&&(o.type==='caveman'||o.type==='shopkeeper')){
        const hp=o.hp;
        A.parts.spearsHit(o,w,true);
        if(hp>0&&o.hp<=0){
            if(o.type==='caveman')o.deadBody=true;
            else o.spearDeath=true;
        }
    }
}
function install(c=C){
    Z.install(c);
    if(c.temple)return c;
    const old={...c};c.temple=true;
    const nativeStep=(o,w)=>{
        nativeSpear(o,w);
        old.step(o,w);
    };
    c.solids=w=>{solids(w);old.solids(w);};
    c.before=w=>{before(w);old.before(w);};c.after=w=>{after(w);old.after(w);};
    c.floats=floats;c.behind=behind;c.resting=resting;c.idol=idol;c.use=use;c.favor=favor;
    c.has=t=>has(t)||old.has(t);
    c.init=(t,roll,p)=>has(t)?init(t,roll,p):old.init(t,roll,p);
    c.step=(o,w)=>{
        if(has(o.type)){step(o,w);return;}
        if(o.type==='sight')wakes(o,w);
        else if(w.hasLava&&enemy(o)&&active(o,w)){
            if(w.nes&&!A.has(o.type)&&!Z.has(o.type)){burns(o,w,nativeStep);return;}
            if(drowned(o,w))return;
            if(!A.has(o.type)&&!Z.has(o.type)){burnsUp(o,w,old.step);return;}
        }
        nativeStep(o,w);
    };
    c.hit=(o,...a)=>has(o.type)?hit(o,...a):old.hit(o,...a);
    c.touch=(o,w)=>has(o.type)?touch(o,w):old.touch(o,w);
    return c;
}
module.exports={settle,lift,heroBox,has,init,step,hit,touch,before,after,behind,solids,idol,use,favor,install,picture,specs,setUp,strikes,spurts,lavaTakes,ropesBurn,goldDoor,wakes,nativeSpear,inLava,seen,K,Y,R,DROP,WAIT,SUNK};
