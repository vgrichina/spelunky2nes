// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Creatures, traps, plants and water of the jungle, levels 5-8. Whole pixels, speeds in 1/256, one roll for each rand() that matters.
// Same interface as creatures.js: has, init, step, hit, touch. before(w) and after(w) belong to every step of the world.
// Line numbers are those of build/orig/objects/*.gml. Proof beside the original's text: area-jungle-test.js.
'use strict';
const H=require('./hero'),C=require('./creatures');
const {LADDER,LETHAL,overlaps}=require('./hero-map');
const {KIND,kinds,kindLiquid}=require('../compiler/kinds');
const F=H.math.scalar,mul=H.math.mul,direction=C.direction;
const id=name=>KIND[name]??-1;
const K={water:id('water'),waterTop:id('waterTop'),vine:id('vine'),tree:id('tree'),branch:id('treeBranch'),leaves:id('leaves'),leavesRight:id('leavesRight'),
    leavesTop:id('leavesTop'),grave:id('grave'),spearTop:id('spearTop'),spearBottom:id('spearBottom'),trapBlock:id('trapBlock'),lava:id('lava')};
const S={IDLE:0,BOUNCE:1,RECOVER:2,WALK:3,HANG:5,CLIMB:6,GRAB:7,SLEEPY:96,EATING:97,STUNNED:98,DEAD:99};
const V={IDLE:0,WALK:1,ATTACK:2,RECOVER:4,BOUNCE:5,HANG:6,FLY:7};       // oVampire
const P={IDLE:0,ATTACK:1,PAUSE:2,ENEMY:3},J={IDLE:0,ATTACK:1,PAUSE:2,TURN:3}; // oPiranha, oJaws
// hp, the box that meets walls, gravity (0: none), and the boxes of the pictures, that meet the hero. The number of a picture is o.pic.
const specs={
    frog:[1,4,4,8,12,51,[[2,4,13,12],[1,2,14,12]]],
    fireFrog:[1,4,4,8,12,51,[[1,4,14,12],[1,2,14,12]]],
    zombie:[1,4,4,8,12,51,[[0,0,16,16],[0,0,15,16]]],
    monkey:[1,4,6,8,10,154,[[2,4,13,12],[4,1,12,14],[4,1,12,14],[3,1,12,14],[2,4,13,12]]],   // standing, hanging, climbing, jumping, walking
    manTrap:[3,2,0,12,16,154,[[0,0,16,16],[0,0,16,16],[0,0,16,16],[0,7,16,9]]],             // walking, eating, asleep, stunned
    piranha:[1,0,0,8,8,0,[[0,0,8,8]]],
    deadFish:[1,0,0,8,8,0,[[0,1,8,6]]],
    jaws:[40,0,0,48,32,0,[[2,4,14,26],[0,4,14,26],[8,1,49,30],[7,1,49,30]]],                 // left, right, turning left, turning right
    vampire:[6,2,0,12,16,51,[[2,0,14,16],[0,0,16,16],[1,0,14,15],[0,1,16,15],[0,9,16,7],[0,0,16,15],[0,2,16,13],[1,0,15,16],[0,0,15,16],[0,3,16,13],[0,0,16,16],[0,3,16,13]]]
        // standing, running, hanging, bat, stunned in the air, bouncing, falling, dying left, dying right, held, jumping
};
const LENGTH=[4,14,16,5];      // pictures of the man trap's four loops
const has=type=>Object.hasOwn(specs,type);

// ---- what is where
const kindAt=(w,x,y)=>x<0||y<0||x>=w.cols*16||y>=w.rows*16?-2:w.kind[(y>>4)*w.cols+(x>>4)];
// Water also stands in solid cells, the `Wet` kinds: a table by kind.
const isWater=k=>kindLiquid[k]===1;
const DRY=Uint8Array.from(kinds,k=>k.name.endsWith('Wet')?KIND[k.name.slice(0,-3)]:0);   // what is left when the water goes
// What is left when a cell goes: a second kind from the list of things (hiddenCell), water, or nothing.
function behind(k,w,i){
    if(w?.hidden?.[i]){const kind=w.hidden[i];delete w.hidden[i];return kind;}         // player/test/game-areas.js keeps them apart from the things
    const o=w?.objects.find(o=>o.type==='hiddenCell'&&!o.dead&&(o.y>>4)*w.cols+(o.x>>4)===i);
    if(o){w.remove(o);return o.extra;}
    return DRY[k]?K.water:KIND.empty;
}
const solidKind=(k,name)=>k>=0&&(k===K[name]||DRY[k]===K[name]);
const water=(w,x,y)=>isWater(kindAt(w,x,y));
// Lava: the box of its surface begins one row down (sLavaTop).
const lava=(w,x,y)=>{const k=kindAt(w,x,y);return kindLiquid[k]===2&&(k===K.lava||(y&15)>0);};
// A vine is 13 pixels wide; hero-map.js knows that too.
const vineAt=(w,x,y)=>kindAt(w,x,y)===K.vine&&(x&15)>0&&(x&15)<14;
const ladderIn=(w,x,y,n,h)=>!!w.map.hit(x,y,n,h,LADDER);
const box=o=>({x:o.x+o.ox,y:o.y+o.oy,w:o.w,h:o.h});
const picture=o=>{const [x,y,w,h]=specs[o.type][6][o.pic];return {x:o.x+x,y:o.y+y,w,h};};
const HERO=[[-6,-8,12,16],[-7,-8,14,16],[-7,-1,15,9]];
// He ducks at a speed of 3 or more: the picture is the running one, characterSprite.gml.
// h.slides: whether that was so when he was last drawn. Without it his speed now counts, which differs only for a second blow in the same step.
function heroBox(h){
    const [x,y,w,t]=HERO[h.stunned||h.state===H.STATE.DUCKING&&!(h.slides??Math.abs(h.vx)>=768)?2:h.state===H.STATE.STANDING||h.state===H.STATE.LOOKING_UP?0:1];
    return {x:h.x+x,y:h.y+y,w,h:t};
}
// As distance_to_object: 1 when they are side by side. Both sides below 256: squares from a table.
const apart=(a,b)=>[Math.max(0,a.x-b.x-b.w+1,b.x-a.x-a.w+1),Math.max(0,a.y-b.y-b.h+1,b.y-a.y-a.h+1)];
const within=(dx,dy,r)=>Math.abs(dx)<r&&Math.abs(dy)<r&&dx*dx+dy*dy<r*r;
const near=(o,h,r)=>within(...apart(picture(o),heroBox(h)),r);
const active=(o,w,m=20,far=4)=>o.x>w.viewX-m&&o.x<w.viewX+320+far&&o.y>w.viewY-m&&o.y<w.viewY+240+far;
// The middle of the picture; that of the eating man trap is 32 pixels wide.
const swims=(p,w)=>{const d=p.type==='manTrap'&&p.pic===1?16:8;return water(w,p.x+d,p.y+d);};

// The middle of the picture as it is wide, and its height: where lava is looked for (oEnemy 124-134).
const middle=o=>o.middle?o.middle(o):o.type==='manTrap'&&o.pic===1||o.w>16?16:8,tall=o=>o.h>16?32:16;

// ---- parts that all share
function init(type,roll,props={}){
    if(!has(type))return {};
    const [hp,ox,oy,w,h]=specs[type];
    // props.extra as the level's maker rolled it, see compiler/things.js: 1 right, else left; of the piranha 1 left. Without it it is rolled here (oFrog 27, oPiranha 14).
    const side=()=>(props.extra===undefined?roll(2):props.extra===1)?1:-1;
    const o={hp,ox,oy,w,h,status:0,counter:0,facing:1,static:false,category:'creature',active:false,bounced:false,deadBody:false,hit:0,pic:0};
    switch(type){
    case 'frog':case 'fireFrog':case 'zombie':o.facing=side();break;
    case 'monkey':o.facing=side();o.status=S.HANG;o.up=true;o.grabWait=0;o.vineWait=0;o.throwWait=60;break;
    case 'manTrap':o.vx=640;o.anim=0;break;
    case 'piranha':o.facing=(props.extra===undefined?roll(2):props.extra!==1)?1:-1;o.bite=0;break;
    case 'jaws':o.facing=-1;o.dirX=-256;o.dirY=0;o.anim=0;break;
    case 'vampire':o.vx=640;break;
    }
    return o;
}
const BLEEDS={frog:3,monkey:3,manTrap:1,zombie:1,piranha:3,jaws:4};      // scrCreateBlood in the death of each
function kill(o,w,name=o.type){
    if(!o.noKill){w.stats.kills++;w.stats[name+'Kills']=(w.stats[name+'Kills']||0)+1;}
    if(BLEEDS[o.type])w.blood(o,BLEEDS[o.type],true);
    w.remove(o);
}
// oEnemy 3_0: water, spears, spikes. Gives the gravity of this step.
function common(o,w,gravity,big){
    let burnt=false;
    if(w.hasLava&&lava(w,o.x+middle(o),o.y+tall(o)-2)){o.hp=0;o.noKill=true;o.vx=0;o.vy=26;burnt=true;}
    if(w.spears&&!w.nes)spearsHit(o,w,big);
    const under=o.y+16;
    if((under&15)>2&&o.vy>512&&w.map.point(o.x+8,under,LETHAL)){
        if(o.hp>0){o.hp=0;o.noKill=true;if(big)o.status=S.DEAD;}
        o.vx=0;o.vy=51;return 0;
    }
    return burnt?0:swims(o,w)?51:gravity;
}
// moveTo.gml (sideways it looks only below the 5th line of the box, getIdCollisionLeft.gml), and the four lines around the box afterwards.
function move(o,w){
    const m=w.map,b=box(o),dx=H.math.clockPixels(o.vx,w.time),dy=H.math.clockPixels(o.vy,w.time);
    if(dx){const d=Math.sign(dx)*H.gap(m,b.x,b.y+5,b.w,b.h-5,'x',dx).distance;o.x+=d;b.x+=d;}
    if(dy){const d=Math.sign(dy)*H.gap(m,b.x,b.y,b.w,b.h,'y',dy).distance;o.y+=d;b.y+=d;}
    return {left:!!m.hit(b.x-1,b.y,1,b.h),right:!!m.hit(b.x+b.w,b.y,1,b.h),top:!!m.hit(b.x,b.y-1,b.w,1),bottom:!!m.hit(b.x,b.y+b.h,b.w,1)};
}
const fall=(o,g)=>{o.vy=Math.min(2560,o.vy+g);};
const aim=(o,h,center)=>{o.facing=h.x<o.x+center?-1:1;};
// oEnemy 4_271: the hero lands on it, or is bitten; a dead one is still thrown about.
const canStomp=(o,h,depth)=>!h.dead&&H.air(h)&&h.y<o.y+depth&&!h.swimming;
const BLOODLESS=new Set(['vampire','tombLord']);           // `bloodless`
function stomped(o,w){
    const h=w.hero,n=((h.fallTimer>>4)+1)*(w.equipment.spikeShoes?3:1);
    h.vy=-1536-mul(h.vy,0.2);h.fallTimer=0;o.hp-=n;if(w.equipment.spikeShoes&&!BLOODLESS.has(o.type))w.blood(o,1);
}
function bite(o,h,up){
    h.invincible=30;h.vx=h.x<o.x?-1536:1536;if(up)h.vy=-1536;
    if(h.hp>0){h.hp--;h.dead=h.hp<=0;}
}
const meets=(o,h)=>overlaps(picture(o),heroBox(h));
function plainTouch(o,w){
    const h=w.hero;
    if(o.dead||!meets(o,h)||Math.abs(h.x-o.x-8)>12)return;
    if(canStomp(o,h,8))stomped(o,w);
    else if(!h.invincible)bite(o,h);
}
// scrCheckCollisions.gml: a thrown or stunned body.
function tumble(o,c){
    o.ox=2;o.oy=6;o.w=12;o.h=10;
    if(c.right)o.x--;else if(c.left)o.x++;
    if(c.left||c.right)o.vx=-mul(o.vx,0.5);
    if(c.top&&!c.bottom)o.y++;
    else if(c.bottom){
        if(o.vy>256)o.vy=-mul(o.vy,0.5);else if(Math.abs(o.vy)<256)o.vy=0;
        drag(o);
    }
}
const drag=o=>{o.vx=Math.abs(o.vx)<26?0:mul(o.vx,0.3);};
function slow(v){if(v>0)v-=26;if(v<0)v+=26;return Math.abs(v)<128?0:v;}
function released(o,w){if(o.held)w.drop(0,0);}
function carried(o,w){          // oEnemy 3_0, 70-90
    const h=w.hero,low=h.state===H.STATE.DUCKING&&Math.abs(h.vx)<512;
    o.vx=o.vy=0;o.x=h.x+(h.facing<0?-12:-4);o.y=h.y-(low?10:12);o.facing=h.facing;
}

// ---- frogs and zombies: oFrog, oFireFrog, oZombie
function hopper(o,w){
    const h=w.hero,zombie=o.type==='zombie';
    if(o.type==='fireFrog'&&swims(o,w)){
        w.spawn('frog',o.x,o.y,{status:o.status,facing:w.roll(2)?1:-1,extra:1});
        move(o,w);if(o.hp<1||w.map.point(o.x+8,o.y+8))w.spawn('fireFrogBomb',o.x+8,o.y+8,{fuse:120}); // struck in the same step: both
        w.remove(o);return;
    }
    const g=common(o,w,51),c=move(o,w);
    fall(o,g);
    if(w.map.point(o.x+8,o.y+8))o.hp=-1;
    if(o.hp<1){
        if(o.type==='fireFrog')w.spawn('fireFrogBomb',o.x+8,o.y+8,{fuse:120});
        if(zombie){const vy=-F(1+w.roll(3)),vx=F(w.roll(4)-w.roll(4));w.spawn('skull',o.x+8,o.y+8,{vx,vy});}
        kill(o,w);return;
    }
    if(c.right)o.vx=-256;
    if(c.left)o.vx=256;
    if(o.status===S.IDLE){
        o.vx=0;
        const close=near(o,h,64);
        if(o.counter>0)o.counter--;
        else if(close)o.status=S.BOUNCE;
        if(zombie){if(close&&near(o,h,48))o.status=S.BOUNCE;if(h.swimming)o.status=S.IDLE;}
    }else if(o.status===S.RECOVER){
        if(c.bottom){o.status=S.IDLE;o.vx=o.vy=0;o.counter=zombie?40+w.roll(61):10+w.roll(31);}
    }else if(c.bottom){                             // BOUNCE
        const low=zombie&&w.roll(4)!==0;
        o.vy=-F(low?1+w.roll(2):2+w.roll(3));
        aim(o,h,0);o.vx=o.facing*(low?256:768);
    }else o.status=S.RECOVER;
    if(c.top)o.vy=256;
    o.pic=c.bottom?0:1;
}

// ---- oMonkey
function monkey(o,w){
    const h=w.hero,roll=w.roll,g=common(o,w,154),c=move(o,w),still=o.status===S.HANG||o.status===S.CLIMB||o.status===S.GRAB;
    if(!still)fall(o,g);
    if(w.map.point(o.x+8,o.y+8))o.hp=-1;
    if(o.hp<1){kill(o,w);return;}
    if(c.right)o.vx=-256;
    if(c.left)o.vx=256;
    if(o.grabWait>0)o.grabWait--;
    if(o.vineWait>0)o.vineWait--;
    if(o.throwWait>0)o.throwWait--;
    if(o.status===S.IDLE){
        o.vx=0;
        if(o.counter>0)o.counter--;else o.status=S.WALK;
        if(near(o,h,64))o.status=S.BOUNCE;
    }else if(o.status===S.WALK){
        if(c.left||c.right)o.facing=-o.facing;
        o.vx=o.facing*512;
        if(roll(100)===0){o.status=S.IDLE;o.counter=20+roll(31);o.vx=0;}
    }else if(o.status===S.RECOVER){
        if(c.bottom){o.status=S.IDLE;o.vx=o.vy=0;o.counter=10+roll(31);}
        else if(o.vineWait===0&&ladderIn(w,o.x+4,o.y+8,9,7)){o.status=S.HANG;o.vx=o.vy=0;o.counter=10+roll(31);}
    }else if(o.status===S.BOUNCE){
        if(c.bottom){o.vy=-F(4+roll(2));aim(o,h,8);o.vx=o.facing*512;}
        else o.status=S.RECOVER;
    }else if(o.status===S.HANG){
        o.vx=o.vy=0;
        if(o.counter>0)o.counter--;else o.status=S.CLIMB;
    }else if(o.status===S.CLIMB){
        o.vx=0;o.vy=o.up?-256:256;
        if(!vineAt(w,o.x+8,o.y+(o.up?0:22))){o.up=!o.up;o.status=S.HANG;o.counter=10+roll(31);}
        if(h.y>o.y&&near(o,h,64)){
            o.status=S.BOUNCE;o.vineWait=30;o.vy=-F(2+roll(3));aim(o,h,0);o.vx=o.facing*768;
        }
    }else{                                          // GRAB: he sits on the hero
        o.vx=o.vy=0;o.x=h.x+o.grabX;o.y=h.y+o.grabY;o.facing=h.facing;
        if(o.counter>0)o.counter--;
        else{steal(o,w);
            o.status=S.BOUNCE;o.vineWait=20;o.vy=-F(2+roll(3));o.facing=h.x>o.x+8?-1:1;o.vx=o.facing*768;o.grabWait=60;
            c.top=!!w.map.hit(o.x+4,o.y+5,8,1);}
    }
    if(o.status!==S.GRAB&&c.top)o.vy=256;
    o.pic=o.status===S.HANG?1:o.status===S.CLIMB||o.status===S.GRAB?2:!c.bottom?3:o.status===S.WALK?4:0;
}
function steal(o,w){
    const h=w.hero,roll=w.roll,n=500+125*Math.min(4,(w.level-1)>>2);
    const thrown=()=>{const vx=F(roll(3)-roll(3));return {vx,vy:-F(3+roll(2))};};
    if(roll(4)===0){
        h.vx=h.facing*768;h.vy=-768;h.stunned=true;h.stunTimer=40;w.drop(0,0);
    }else if(w.money>=n&&roll(10)<8){
        w.money-=n;w.spawn('goldNugget',o.x,o.y,{...thrown(),collectDelay:20});
    }else if(roll(2)===0&&w.ropes>0){
        w.ropes--;w.spawn('looseRope',o.x,o.y,thrown());           // a rope that nobody threw: it lies there
    }else if(w.bombs>0){
        w.bombs--;const lit=roll(10)===0;
        w.spawn('bomb',o.x,o.y,{...thrown(),...(lit?{fuse:40}:{})});
    }
}
const looks=(o,w)=>!w.nes||((w.time^o.slot)&3)===0;
function monkeyTouch(o,w){
    const h=w.hero;
    if(o.status!==S.GRAB&&meets(o,h)&&Math.abs(h.x-o.x-8)<=4){
        if(canStomp(o,h,2)){h.vy=-1536-mul(h.vy,0.2);h.fallTimer=0;o.hp--;}     // no blood, oMonkey.gml 393
        else if(!h.invincible&&o.grabWait===0){
            const middle=Math.max(h.y-2,Math.min(h.y+2,o.y+8));
            o.y=middle-8;o.status=S.GRAB;o.vx=o.vy=0;o.grabX=o.x-h.x;o.grabY=o.y-h.y;o.counter=40+w.roll(41);
        }
    }
    if(o.throwWait===0&&o.status!==S.GRAB&&looks(o,w))for(const p of w.objects)if(isItem(p)&&!p.held&&overlaps(picture(o),itemBox(p))){
        if(p.type==='looseRope'){if(!w.map.point(p.x,p.y))p.y=o.y-2;}
        else if(!w.map.point(p.x,p.y-2))p.y-=2;
        p.vx=o.facing*1280;p.vy=-1024;p.static=false;if(p.type==='arrow')p.stuck=false;o.throwWait=60;o.status=S.IDLE;o.counter=20+w.roll(41);
        break;
    }
}
// The original's oItem and its kin. The rest of the world's objects are treasure, effects, solids or creatures.
const NOT_ITEMS=new Set(['goldBar','goldBars','goldNugget','goldChunk','emerald','sapphire','ruby','emeraldBig','sapphireBig','rubyBig','diamond','explosion','blood','rope','ropeEnd','ropeTop',
    'ropeThrow','pushBlock','arrowTrap','boulder','ball','giantTikiHead','kaliHead','lamp','lampRed','tikiTorch','spears','xMarket','bones','fakeBones','bullet','webBall','sight','heart']);
const isItem=o=>!o.dead&&!has(o.type)&&!C.has(o.type)&&!NOT_ITEMS.has(o.type)&&o.category!=='decoration'&&o.category!=='effect';
const itemBox=o=>o.w?box(o):{x:o.x-o.half,y:o.y-o.top,w:2*o.half,h:o.top+o.bottom};

// ---- oManTrap
const TRAP_WALK=1;
function manTrap(o,w){
    const m=w.map,roll=w.roll,g=common(o,w,154,true),c=move(o,w),floor=(dx,dy)=>m.point(o.x+dx,o.y+dy);
    fall(o,g);
    if(o.hp<1){if(o.ate)spit(o,w);kill(o,w);return;}
    if(c.bottom&&o.status!==S.STUNNED)o.vy=0;
    if(o.status===S.IDLE){
        if(o.counter>0)o.counter--;
        if(o.counter===0){o.facing=roll(2)?1:-1;o.status=TRAP_WALK;}
    }else if(o.status===TRAP_WALK){
        if(c.left||c.right)o.facing=-o.facing;
        const lw=floor(-1,0),lf=floor(-1,16),rw=floor(16,0),rf=floor(16,16);
        if(o.facing<0&&!lw&&!lf)o.facing=1;
        else if(o.facing>0&&!rw&&!rf)o.facing=-1;
        if((!lf||lw)&&(!rf||rw)){o.facing=lw?1:-1;o.vx=0;}
        else o.vx=o.facing*256;
        if(roll(100)===0){o.status=S.IDLE;o.counter=20+roll(31);o.vx=0;}
    }else if(o.status===S.STUNNED){
        wear(o,3);
        if(stunOver(o,w,c))return;
    }
    if(o.status>=S.STUNNED)tumble(o,c);
    if(c.bottom)drag(o);
    const b=box(o);if(m.hit(b.x,b.y,b.w,b.h))o.y-=2;
    if(o.status<S.SLEEPY)wear(o,0);
}
function stunOver(o,w,c){
    if(!o.held&&!c.bottom)return false;
    if(o.counter>0)o.counter--;
    else if(o.ate){spit(o,w);w.remove(o);return true;}
    else if(o.hp>0){
        o.status=S.IDLE;o.counter=20+w.roll(31);
        if(o.held){
            const h=w.hero;
            if(w.map.point(o.x+16,o.y+8))o.x=h.x-12;else if(w.map.point(o.x,o.y+8))o.x=h.x-4;
            o.y=h.y-8;w.drop(0,0);
        }
    }
    return false;
}
const wear=(o,pic)=>{o.pic=pic;};
const spit=(o,w)=>w.spawn('shopkeeper',o.x,o.y,{status:2,hasGun:false});
function manTrapAnim(o){                            // image_speed is 0.5; the count of pictures goes on when the picture changes
    if(++o.anim<2*LENGTH[o.pic])return;
    o.anim-=2*LENGTH[o.pic];
    if(o.status===S.EATING){o.status=S.SLEEPY;o.pic=2;}
    else if(o.pic===2){o.status=S.STUNNED;o.pic=3;o.counter=400;}
}
function manTrapTouch(o,w){
    const h=w.hero;
    if(meets(o,h)&&Math.abs(h.x-o.x-8)<=8){
        if((w.equipment.spikeShoes||o.status===S.EATING)&&!h.stunned&&canStomp(o,h,5)){
            stomped(o,w);o.noKill=false;o.status=S.STUNNED;o.counter=200;o.vy=-1536;o.vx+=h.x<o.x+8?256:-256;
        }else if(!h.hidden&&!h.invincible&&o.status!==S.STUNNED&&o.status!==S.EATING){
            eat(o,h.x>o.x+8);
            h.hidden=true;h.invincible=9999;h.bounced=true;h.hp=0;h.dead=true;w.drop(o.facing*512,-1024);
        }
    }
    if(looks(o,w))for(const type of ['caveman','damsel','shopkeeper'])for(const p of w.objects){
        if(o.status===S.STUNNED||o.status===S.EATING)return;
        if(p.dead||p.type!==type||!loaded(p,w)||!overlaps(picture(o),bodyBox(p)))continue;
        eat(o,p.x>o.x,{damsel:1,caveman:2,shopkeeper:3}[type]);
        if(p.type==='shopkeeper'){
            if(p.hp>0)o.ate=true;
            if(p.hasGun){const vy=F(4+w.roll(3)),s=p.vx<0?-1:1;w.spawn('shotgun',p.x+8,p.y+8,{vy,vx:s*F(4+w.roll(3)),cost:0,forSale:false});p.hasGun=false;}
        }
        w.remove(p);
    }
}
const eat=(o,right,meal=0)=>{o.meal=meal;o.vx=0;o.status=S.EATING;o.facing=right?1:-1;o.pic=1;};
// Pictures of those from the mines: sCavemanLeft, sDamselLeft, sShopLeft.
const bodies={caveman:[1,0,14,16],damsel:[-6,-8,12,16],shopkeeper:[2,1,12,15]};
const bodyBox=p=>{const [x,y,w,h]=bodies[p.type];return {x:p.x+x,y:p.y+y,w,h};};

// ---- fishes: oPiranha, oDeadFish
// w.nes: the first of a step looks for all whether a caveman or shopkeeper swims at all, and directions are those of 175 pixels at most
// Far things have no slot there.
const loaded=(p,w)=>!w.nes||p.slot!==undefined||p.source===255;         // 255: made in play, so it has one
function food(w){
    const t=w.time&255;
    if(t!==(w.foodTime||0)){w.foodTime=t;w.food=w.objects.some(p=>(p.type==='caveman'||p.type==='shopkeeper')&&!p.dead&&loaded(p,w)&&swims(p,w));}
    return w.food;
}
const near175=(dx,dy)=>{while(Math.abs(dx)>175||Math.abs(dy)>175){dx=Math.trunc(dx/2);dy=Math.trunc(dy/2);}return [dx,dy];};
const swimOn=(o,w)=>{
    const x=o.x+(o.facing>0?10:-2);
    if(water(w,x,o.y)&&!w.map.point(x,o.y)){o.vx=o.facing*256;move(o,w);o.vx=0;}
    else o.facing=-o.facing;
};
function fish(o,w){
    const h=w.hero,m=w.map,roll=w.roll,dead=o.type==='deadFish',mid=dead?0:4;
    if(o.bite>0)o.bite--;
    if(o.hp<1){kill(o,w);return;}
    const dx=h.x-o.x-mid,dy=h.y-o.y-mid,prey=h.swimming&&within(dx,dy,90);
    const swim=(x,y)=>{                             // one pixel along one of 128 directions
        o.facing=x<0?-1:1;
        if(!water(w,o.x+Math.round(x/256),o.y+Math.round(y/256)))return false;
        o.vx=x;o.vy=y;move(o,w);o.vx=o.vy=0;return true;
    };
    if(o.status===P.IDLE){
        swimOn(o,w);
        if(prey&&(dead||!h.dead))o.status=P.ATTACK;
        if(!dead){const p=w.nes&&!food(w)?null:quarry(o,w);if(p&&swims(p,w))o.status=P.ENEMY;}
    }else if(o.status===P.PAUSE){
        o.bite=0;
        if(o.counter>0)o.counter--;else{o.status=P.IDLE;o.facing=roll(2)?-1:1;}
    }else if(o.status===P.ATTACK){
        if(prey&&!h.dead)swim(...along(dx,dy));
        else{o.status=P.PAUSE;o.counter=20+roll(21);}
    }else{
        const p=w.nes&&!food(w)?null:quarry(o,w);
        if(!p||!swims(p,w)){o.status=P.PAUSE;o.counter=20+roll(21);}
        else{
            if(!swim(...toward(w,p.x+4-o.x,p.y+4-o.y))){o.status=P.PAUSE;o.counter=20+roll(21);}
            if(within(p.x+4-o.x,p.y+4-o.y,4)){
                p.status=2;
                if(!o.bite){
                    p.hp--;o.bite=10;w.blood(o,1);
                    if(w.nes&&p.type==='caveman'&&p.hp<=0){p.status=99;p.deadBody=true;if(!p.noKill){w.stats.kills++;w.stats.cavemanKills=(w.stats.cavemanKills||0)+1;}}   // countsAsKill, oCaveman.gml:211
                }
            }
        }
    }
    if(!water(w,o.x+4,o.y+4)){w.spawn('fishBone',o.x,o.y);w.remove(o);}
}
const toward=(w,dx,dy)=>along(...w.nes?near175(dx,dy):[dx,dy]);
const along=(dx,dy)=>dx||dy?direction(dx,dy):[256,0];
// The nearest of each kind in this order; a dead one hides the others of its kind (oPiranha 106-116).
function quarry(o,w){
    for(const type of ['caveman','shopkeeper','hawkman','yeti']){
        let best=null,least=Infinity;
        for(const p of w.objects)if(p.type===type&&!p.dead&&loaded(p,w)){const d=(p.x-o.x)**2+(p.y-o.y)**2;if(d<least){least=d;best=p;}}
        if(best&&best.hp>0)return best;
    }
    return null;
}

// ---- oJaws, the mega mouth. Its place is the mouth; the body, 48 pixels, is a picture behind it.
function jaws(o,w){
    const h=w.hero,m=w.map,roll=w.roll,left=()=>!m.hit(o.x-32,o.y,33,33),right=()=>!m.hit(o.x+16,o.y,33,33);
    const turnLeft=()=>{o.status=J.TURN;o.dirX=-256;o.dirY=0;o.x-=48;o.pic=2;o.anim=0;},turnRight=()=>{o.status=J.TURN;o.dirX=256;o.dirY=0;o.pic=3;o.anim=0;};
    if(!water(w,o.x+8,o.y+16))o.hp--;
    if(o.hp<1){
        for(let i=0;i<4;i++){const vx=F(roll(4)-roll(4));w.spawn('crate',o.x+16,o.y+16,{vx,vy:-F(1+roll(2))});}
        kill(o,w);return;
    }
    o.vy=0;                                         // a blow does not push it
    const prey=h.swimming&&!h.dead,free=(x,y)=>water(w,x,y)&&!m.point(x,y);
    if(o.status===J.IDLE){
        if(o.dirX>0){if(free(o.x+18,o.y+16)){o.vx=512;move(o,w);}else if(left())turnLeft();}
        else if(free(o.x-2,o.y+16)){o.vx=-512;move(o,w);}
        else if(right())turnRight();
        o.vx=0;
        if(!m.hit(o.x+o.ox,o.y+o.oy+o.h+1,o.w,1))o.y++;
        if(prey)o.status=J.ATTACK;
    }else if(o.status===J.PAUSE){
        if(o.counter>0)o.counter--;else{o.status=J.IDLE;o.dirX=o.dirX<0?-256:256;o.dirY=0;}
    }else if(o.status===J.ATTACK){
        if(!prey){o.status=J.IDLE;o.dirX=o.dirX<0?-256:256;o.dirY=0;}
        else{
            if(o.pic<2)[o.dirX,o.dirY]=toward(w,h.x-o.x-8,h.y-8-o.y-16);
            if(h.x<o.x+8&&o.pic===1&&left())turnLeft();
            else if(h.x>=o.x+8&&o.pic===0&&!m.point(o.x-2,o.y+16))turnRight();
            else if(free(o.x+Math.round(o.dirX/256),o.y+Math.round(o.dirY/256))){
                o.vx=o.dirX*3;o.vy=o.dirY*3;move(o,w);o.vx=o.vy=0;
            }
        }
    }
    if(o.pic===0){o.ox=0;o.w=64;}else if(o.pic===1){o.ox=-48;o.w=64;}
    o.facing=o.dirX<0?-1:1;
}
function jawsAnim(o){
    if(++o.anim<12)return;                          // six pictures, two steps each
    o.anim=0;
    if(o.pic<2)return;
    if(o.pic===3)o.x+=48;
    o.pic=o.pic===2?0:1;o.status=J.PAUSE;o.counter=40;
}

// ---- oVampire
function vampire(o,w){
    const h=w.hero,m=w.map,roll=w.roll;
    let g=common(o,w,51);
    if(o.status===S.STUNNED)g=154;
    const c=move(o,w);
    if(!o.held&&o.status!==V.HANG&&o.status!==V.FLY)fall(o,g);
    if(m.point(o.x+8,o.y+(o.status>=S.STUNNED?12:8))&&(o.status>=S.STUNNED||!o.held)){w.remove(o);return;}  // in a wall: no more than smoke
    if(c.bottom&&o.status!==S.STUNNED)o.vy=0;
    if(o.status!==S.STUNNED&&o.hp<1)o.status=S.DEAD;
    const at={x:h.x-8,y:h.y-8,w:1,h:1},dist=r=>within(...apart(picture(o),at),r),wet=(dx,dy)=>water(w,o.x+dx,o.y+dy);
    const rest=()=>{o.status=V.IDLE;o.counter=20+roll(31);o.vx=0;};
    if(o.status===V.IDLE){
        o.bounced=false;
        if(c.bottom&&(m.point(o.x-1,o.y)||m.point(o.x+16,o.y))){o.vy=-1536;o.vx=o.facing*256;o.counter-=10;}
        if(o.vy<0&&c.top)o.vy=0;
        if(c.bottom&&o.counter>0)o.counter--;
        if(o.counter<1){o.facing=roll(2)?1:-1;o.status=V.WALK;}
        if(dist(96)){if(h.x<o.x+8)o.facing=-1;else if(h.x>o.x+8)o.facing=1;o.status=V.ATTACK;}
    }else if(o.status===V.WALK){
        if(c.left||c.right)o.facing=-o.facing;
        if(c.bottom){
            if(roll(100)===0)rest();
            else{o.vx=o.facing*384;if(!m.point(o.x+(o.facing<0?-1:16),o.y+16)){rest();o.vy=0;}}
        }
        if(dist(96))o.status=V.ATTACK;
    }else if(o.status===V.ATTACK){
        const b=box(o);
        if(m.hit(o.facing<0?b.x-4:b.x+b.w+3,b.y,1,b.h)){if(c.top)o.facing=-o.facing;else o.status=V.BOUNCE;}
        else if(!m.point(o.x+(o.facing<0?-8:8),o.y+16))o.status=V.BOUNCE;
        if(Math.abs(h.x-o.x)<32&&h.y<o.y+8&&!wet(8,8))o.status=V.FLY;
        o.vx=o.facing*1024;
    }else if(o.status===V.RECOVER){
        if(o.facing<0?c.left:c.right){o.facing=-o.facing;o.vx=-o.vx;}
        else if(c.bottom){o.status=V.IDLE;o.vx=o.vy=0;o.counter=40+roll(61);}
        else if(!wet(8,8)&&(roll(100)===0||wet(8,24)))o.status=V.FLY;
    }else if(o.status===V.BOUNCE){
        if(c.bottom)o.vy=-F(3+roll(4));else o.status=V.RECOVER;
    }else if(o.status===S.STUNNED){
        if(!c.bottom)o.pic=!o.vx&&o.hp>0?4:o.bounced?o.vy<0?5:6:o.vx?7:8;
        else o.bounced=true;
        if(o.held||c.bottom){
            if(o.counter>0)o.counter--;
            else if(o.hp>0){o.status=V.IDLE;released(o,w);}
        }
    }else if(o.status===S.DEAD){
        const vy=-F(1+roll(3)),vx=F(roll(4)-roll(4));
        w.spawn('skull',o.x+8,o.y+8,{vx,vy});w.spawn('capePickup',o.x+8,o.y+8,{cost:0,forSale:false});kill(o,w);return;
    }else if(o.status===V.HANG){
        o.vx=o.vy=0;
        if(!h.dead&&!h.swimming&&(!m.point(o.x+8,o.y-1)||h.y>o.y+16&&dist(90)))o.status=V.FLY;
    }else{                                          // FLY
        o.vx=o.vy=0;
        const hunts=!h.swimming&&!h.dead;
        if(hunts&&dist(160)){
            const dx=h.x-o.x-8,dy=h.y-o.y-8;
            let [x,y]=along(dx,dy);
            if(c.right&&dx>0||c.left&&dx<0){x=0;y=dy<0?-256:256;}
            if((c.top&&dy<0||c.bottom&&dy>0)&&Math.abs(dx+8)>8){x=dx<0?-256:256;y=0;}
            if(y>0&&wet(8,16)){x=0;y=-256;}
            if(!wet(0,12)||h.y<o.y){o.vx=x*2;o.vy=y*2;}
        }else if(m.point(o.x+8,o.y-1))o.status=V.HANG;
        else o.vy=hunts?-512:-256;
        if(hunts){o.facing=h.x<o.x+8?-1:1;if(c.bottom||wet(0,0))o.status=V.IDLE;}
    }
    if(o.status>=S.STUNNED){tumble(o,c);if(!o.vx&&!o.vy&&o.hp<1)o.status=S.DEAD;}
    o.vx=slow(o.vx);
    if(o.held)o.pic=9;
    else if(o.status<S.STUNNED)o.pic=o.status===V.HANG?2:o.status===V.FLY?3:o.status===V.RECOVER?10:o.vx?1:0;
}
function vampireTouch(o,w){
    const h=w.hero;
    if(o.status>=S.STUNNED||!meets(o,h)||Math.abs(h.x-o.x-8)>8)return;
    if(canStomp(o,h,5)){stomped(o,w);o.noKill=false;o.status=S.STUNNED;o.counter=60;o.vy=-1536;o.vx+=h.x<o.x+8?256:-256;}
    else if(!h.invincible){
        bite(o,h,h.y<o.y);
        if(overlaps(picture(o),{x:h.x-3,y:h.y-3,w:5,h:5}))o.hp++;       // 4_370: he drinks the drop he drew
    }
}

// ---- spear traps: oSpearTrapTop, oSpearTrapBottom, oSpearsLeft. A record a trap: cell and rest; spears are objects with their birth.
function traps(w){
    if(!w.spearTraps){
        w.spearTraps=[];
        for(const part of ['spearTop','spearBottom'])for(let i=0;i<w.kind.length;i++)if(solidKind(w.kind[i],part))w.spearTraps.push({i,x:(i%w.cols)*16,y:((i/w.cols)|0)*16,rest:0});
        if(w.nes)w.spearTraps.sort((a,b)=>a.i-b.i);
    }
    w.spears=null;
    for(const o of w.objects)if(!o.dead&&o.type==='spears'){spears(o,w);if(!o.dead)(w.spears||=[]).push(o);}
    for(const t of w.spearTraps){
        const near=t.x>w.viewX-40&&t.x<w.viewX+344&&t.y>w.viewY-24&&t.y<w.viewY+248,out=w.nes&&t.rest>=20;
        // w.nes: a trap looks around itself and at its cells in every fourth step only, and a spear goes on out of the view too
        const turn=!w.nes||!((w.time+(t.x>>4)+(t.y>>4))&3);
        if(t.gone||!near&&!out)continue;
        if((turn||out)&&!isTrap(w.kind[t.i])){t.gone=true;continue;}
        if(t.rest>0)t.rest--;
        if(!turn||!near)continue;
        if(t.rest===0){const side=aims(t,w);if(side){(w.spears||=[]).push(w.spawn('spears',t.x+16*side,t.y,{facing:side,born:w.time,static:true,category:'effect'}));t.rest=50;}}
        if(!w.map.point(t.x,t.y+16)&&t.x>w.viewX-8&&t.x<w.viewX+328&&t.y>w.viewY-8&&t.y<w.viewY+248&&!(w.nes&&w.ring>=32)){clear(t.i,w);t.gone=true;}
    }
    if(w.nes&&w.spears)w.spears.sort((p,q)=>p.y-q.y||p.x-16*p.facing-q.x+16*q.facing);        // in the order of the traps
}
const isTrap=k=>solidKind(k,'spearTop')||solidKind(k,'spearBottom');
const line=(dy,dx,r=64)=>Math.abs(dy)<4&&Math.abs(dx)<r;                // with |dy|<4 the round range of 64 is |dx|<64
function aims(t,w){
    const h=w.hero,own=(p,dx,dy)=>line(p.y-t.y-dy,p.x-t.x-dx);
    const enemy=closest(w,t,p=>p.category==='creature'&&p.type!=='damsel'&&p.type!=='ghost'&&p.type!=='fakeBones'),block=closest(w,t,p=>p.type==='pushBlock'||p.type==='iceBlock'),item=closest(w,t,isItem);
    const e=enemy&&own(enemy,0,0),b=block&&own(block,0,0),i=item&&own(item,8,8),me=line(h.y-t.y-8,h.x-t.x-8);
    if(me&&h.x<t.x||e&&enemy.x<t.x||b&&block.x<t.x||i&&item.x<t.x+8)return -1;
    if(me&&h.x>t.x+8||e&&enemy.x>t.x||b&&block.x>t.x||i&&item.x>t.x+8)return 1;
    return 0;
}
function closest(w,t,ok){
    let best=null,least=Infinity;
    const all=w.nes?w.objects.filter(p=>p.slot!==undefined||p.type==='pushBlock').sort((p,q)=>(q.slot??0)-(p.slot??0)):w.objects;
    for(const p of all)if(!p.dead&&ok(p)){const d=(p.x-t.x)**2+(p.y-t.y)**2;if(d<least){least=d;best=p;}}
    return best;
}
// They go with their trap, or after 31 pictures.
const spearAge=(s,w)=>w.time-s.born;
const deadly=(s,w)=>spearAge(s,w)>=20&&spearAge(s,w)<24;
// Reach of the point, picture by picture: sSpearsLeft; the right one is its mirror.
const REACH=[0,0,2,3,2,2,2,2,2,2,2,2,2,2,2,2,2,2,4,8,9,9,9,9,9,9,9,9,4,3,2];
function spearMeets(s,w,b){
    const n=REACH[spearAge(s,w)]||0;
    return n>0&&overlaps(b,{x:s.x+(s.facing<0?16-n:0),y:s.y,w:n,h:15});
}
function spearAt(w,b,x,y){                          // touched by one, and the nearest one is out
    if(!w.spears||!w.spears.some(s=>!s.dead&&spearMeets(s,w,b)))return null;
    const s=closest({objects:w.spears},{x,y},()=>true);
    return s&&deadly(s,w)?s:null;
}
// w.nes: the one that it touches must be out itself, before the creature's step, and only one that is awake.
const struck=(o,w)=>w.spears?.find(s=>!s.dead&&deadly(s,w)&&spearMeets(s,w,{x:o.x+2,y:o.y+2,w:13,h:13}));
// The damsel uses a smaller box and a longer window than an oEnemy.
function damselSpear(o,w,onFloor){
    if(o.invincible||o.status===4||o.status===2&&!onFloor||!w.spears?.length)return false;
    const box={x:o.x-3,y:o.y-3,w:7,h:7};
    if(!w.spears.some(s=>!s.dead&&spearMeets(s,w,box)))return false;
    const s=closest({objects:w.spears},{x:o.x,y:o.y},()=>true), age=spearAge(s,w);
    if(age<19||age>=28)return false;
    const vx=s.x<o.x?1024:-1024;
    if(o.held)w.drop(vx,-1536);
    Object.assign(o,{hp:Math.max(-128,o.hp-2),status:2,counter:120,vx,vy:-1536});
    w.blood(o,1);return true;
}
function spearsHit(o,w,big){
    const s=w.nes?struck(o,w):spearAt(w,{x:o.x+2,y:o.y+2,w:13,h:13},o.x,o.y);
    if(!s)return;
    if(big){
        if(o.hp<=0)return;
        if(o.type==='hawkman')o.fast=false;
        o.status=S.STUNNED;o.counter=o.type==='shopkeeper'?5:200;o.vy=-1536;o.vx=s.x<o.x?1024:-1024;
    }
    w.speared?.(o);o.hp-=2;o.noKill=true;if(!BLOODLESS.has(o.type))w.blood(o,big?2:1);
}
function spearsAndHero(w){                          // oPlayer1 1900-1920; `obj` is the first spear touched, not the nearest
    const h=w.hero;
    if(!w.spears||h.dead)return;
    const s=w.spears.find(p=>!p.dead&&spearMeets(p,w,{x:h.x-6,y:h.y-6,w:13,h:14}));
    if(!s||!deadly(s,w))return;
    h.hp-=4;h.dead=h.hp<=0;h.vx=s.facing*F(4+w.roll(3));h.vy=-1536;h.y--;
}
function spears(o,w){
    if(spearAge(o,w)>30||!isTrap(kindAt(w,o.x-16*o.facing,o.y)))w.remove(o);
}

// ---- water and plants. Nothing is searched: a cell that changes puts its neighbours in a queue. Plants fall out of sight too;
// those of the original wait until they are seen.
const PER_STEP=8;
const isPlant=k=>k===K.tree||k===K.branch||k===K.leaves||k===K.leavesRight||k===K.leavesTop||solidKind(k,'grave');
// w.breaks: the console lets a cell that becomes empty break as under a bomb.
const clear=(i,w,k=behind(w.kind[i],w,i))=>{const c=i%w.cols,r=(i/w.cols)|0;if(w.breaks&&k===KIND.empty&&w.map.cellFlags[i]&2){w.breakCell(c,r);w.ring++;}else w.setKind(c,r,k);w.settled=(w.settled||0)+1;};
function after(w){
    if(w.nes)return settle(w);
    const cols=w.cols,first=!w.settling,q=w.settling||=[];
    const ask=i=>{if(i>=0&&i<w.kind.length&&(isWater(w.kind[i])||isPlant(w.kind[i]))&&!q.includes(i))q.push(i);};
    const around=i=>{ask(i-cols);ask(i-1);ask(i+1);};
    const opened=i=>{around(i);ask(i);surface(i,w);surface(i+cols,w);};
    if(first)for(let i=0;i<w.kind.length;i++){                 // leaves held from both sides get their picture in the first step
        const k=w.kind[i];if((k===K.leaves||k===K.leavesRight)&&leafy(w.kind[i-1])&&leafy(w.kind[i+1]))w.setKind(i%cols,(i/cols)|0,K.leavesTop);
        if(isWater(k)&&leaks(i,w)||isPlant(k)&&!holds(i,w))ask(i);
        surface(i,w);
    }
    for(const i of w.changes.slice())if(w.kind[i]===KIND.empty||w.kind[i]===K.water)opened(i);
    for(let n=Math.min(PER_STEP,q.length);n>0;n--){
        const i=q.shift(),k=w.kind[i],r=(i/cols)|0;
        if(isWater(k)&&r<32&&!w.stillWater&&leaks(i,w)){clear(i,w,DRY[k]);opened(i);if(DRY[k])ask(i);continue;}
        if(!isPlant(k))continue;
        if(!holds(i,w)){clear(i,w);opened(i);}
    }
}
// The same for the 6502: a list of cells that have changed, and one rule for a cell next to one. Generated levels are at rest already. Three
// changes are looked at in a step; if the list is full, or the engine's ring of changed cells (w.ring: how many wait there), the whole map is
// looked through, 21 cells a step. The picture with waves goes on along the row cell by cell.
const NEXT=w=>[-w.cols,-1,1,0,w.cols];
function rule(i,w){                                 // what becomes of this cell; -1: it stays
    const k=w.kind[i],n=d=>w.kind[i+d];
    if(isWater(k)){
        if(i<32*w.cols&&leaks(i,w))return DRY[k];
        if(k===K.water&&(!solidAt(i-w.cols,w)&&!isWater(n(-w.cols))||n(-1)===K.waterTop||n(1)===K.waterTop))return K.waterTop;
    }
    return isPlant(k)&&!holds(i,w)?behind(k,w,i):-1;
}
function settle(w){
    const q=w.opened||=[],push=i=>{if(q.length<48)q.push(i);else w.scan=w.cols;},look=i=>{const k=rule(i,w);if(k>=0){clear(i,w,k);push(i);}};
    if(w.ring>=26)w.scan=w.cols;
    else for(const i of w.changes.slice())if(w.kind[i]===KIND.empty||w.kind[i]===K.water)push(i);
    for(let n=0;n<3&&q.length&&w.ring<24;n++){const i=q.shift();for(const d of NEXT(w))look(i+d);}
    for(let n=0;n<21&&w.scan>0&&w.ring<24&&q.length<40;n++){look(w.scan++);if(w.scan>=(w.rows-1)*w.cols)w.scan=0;}
}
const solidAt=(i,w)=>!!(w.map.cellFlags[i]&1)||w.map.point((i%w.cols)*16,((i/w.cols)|0)*16);
const leaks=(i,w)=>[i-1,i+1,i+w.cols].some(n=>!isWater(w.kind[n])&&!solidAt(n,w));
function surface(i,w){                              // the picture with waves, and along the row
    if(!isWater(w.kind[i])||solidAt(i-w.cols,w)||isWater(w.kind[i-w.cols]))return;
    for(const d of [-1,1])for(let j=d<0?i:i+1;isWater(w.kind[j]);j+=d)if(w.kind[j]===K.water)w.setKind(j%w.cols,(j/w.cols)|0,K.waterTop);
}
const leafy=k=>k===K.tree||k===K.leaves||k===K.leavesRight||k===K.leavesTop;
function holds(i,w){
    const k=w.kind[i],l=w.kind[i-1],r=w.kind[i+1];
    if(k===K.tree||solidKind(k,'grave'))return solidAt(i+w.cols,w);
    if(k===K.branch)return l===K.tree||r===K.tree;
    return k===K.leavesTop?leafy(l)&&leafy(r):k===K.leaves?leafy(r):leafy(l);
}

// ---- the idol: oPlayer1 1500-1525 and oTrapBlock. The blocks below fall from the middle to the sides; in the cemetery the ghost comes.
// oPlayer1 1500-1512: in the step in which he takes it
function graveGhost(w){
    const h=w.hero;
    if(w.cemetery&&!w.ghostExists){w.spawn('ghost',h.x>w.cols*8?w.viewX+328:w.viewX-32,w.viewY+120,{active:true});w.ghostExists=true;}
}
function idol(w){
    const h=w.hero,x0=w.idolX??(w.nes?h.x:w.held?.x??h.x),list=w.falling||=[];
    graveGhost(w);
    for(let i=0;i<w.kind.length;i++)if(w.kind[i]===K.trapBlock&&!list.some(b=>b.i===i)){
        const x=(i%w.cols)*16,y=((i/w.cols)|0)*16;
        if(within(...apart({x,y,w:16,h:16},heroBox(h)),90))list.push({i,left:Math.max(0,40-Math.abs(x-x0+8))});
    }
}
function blocksFall(w){
    if(w.idolX===undefined)w.idolX=w.objects.find(o=>o.type==='goldIdol')?.x??null;
    if(w.falling)w.falling=w.falling.filter(b=>{if(b.left-->0)return true;if(w.nes&&w.ring>=32){b.left=0;return true;}if(w.kind[b.i]===K.trapBlock){clear(b.i,w);w.shake=Math.max(w.shake||0,10);}return false;});
}
function before(w){spearsAndHero(w);if(w.idolTaken<w.time){w.idolTaken=undefined;idol(w);}   // the console: in the step after
    blocksFall(w);traps(w);}

// oPlayer1 2122-2170, for the hero's worker: true when the ankh gave him another life. Olmec: 24, 552; with the moai: its middle.
// The Udjat eye near the black market's door, oGame.gml 2_2 and 3_0. w.market = {x,y}: the cell with oXMarket, which stays there as an exit.
// Guesses: an alarm keeps whole steps, rounded down; the door is an instance only within 96 of the original's picture, here less than 256 and 216
// from him, as his picture is not as wide; and a time over 255 is 255.
function udjat(w){
    if(!w.market||!w.equipment.udjatEye)return;
    const h=w.hero,m=w.market;
    if(w.eyeTime>0&&--w.eyeTime===0){w.udjatBlink=!w.udjatBlink;w.eyeBlinks=(w.eyeBlinks||0)+1;}
    const dx=Math.max(0,m.x-h.x-5,h.x-m.x-21),dy=Math.max(0,m.y-h.y-7,h.y-m.y-23);
    if(dx>255||dy>=216){w.udjatBlink=false;return;}
    const d=Math.min(255,Math.max(4,Math.floor(Math.hypot(dx,dy))));
    if(!w.eyeTime||d<w.eyeTime)w.eyeTime=d;
}
// His door: whatever takes the wall before it away, it shows and is a way out (oXMarket is an oExit behind the solids); who leaves there
// comes to the black market, oPlayer1.gml 1150. Two ways out: the one whose cell he stands in counts, as with the gold door.
function marketDoor(w){
    const m=w.market;if(!m)return;
    const c=m.x>>4,r=m.y>>4;
    if(!w.marketExit&&w.kind[r*w.cols+c]===KIND.empty){w.setKind(c,r,KIND.exit);w.mainExit=w.exit;w.marketExit={x:m.x+8,y:m.y+8};}
    if(!w.marketExit)return;
    const h=w.hero,on=(h.x>>4)===c&&(h.y>>4)===r;
    w.exit=on?w.marketExit:w.mainExit;(w.state??={}).genBlackMarket=on;
}
function revive(w,place=w.entrance){
    const h=w.hero;
    if(h.hp>0||!w.equipment.ankh)return false;
    if(h.hp<-9){h.stunned=false;h.stunTimer=0;}        // what takes 99 at once stuns nobody in the original, H.hurt does
    h.hp=4;h.dead=false;h.x=place.x;h.y=place.y;h.vx=h.vy=0;h.invincible=60;h.fallTimer=0;h.hidden=false;w.equipment.ankh=false;
    for(const o of w.objects)if(o.type==='ball'){o.x=h.x;o.y=h.y;}
    return true;
}

// ---- the interface
const steps={frog:hopper,fireFrog:hopper,zombie:hopper,monkey,manTrap,piranha:fish,deadFish:fish,jaws,vampire};
const LAND=new Set(['frog','fireFrog','zombie','monkey','manTrap','vampire']);          // those that spears hurt
const touches={monkey:monkeyTouch,manTrap:manTrapTouch,vampire:vampireTouch};
function touch(o,w){
    if(o.dead)return;
    (touches[o.type]||plainTouch)(o,w);
    if(o.type==='manTrap')manTrapAnim(o);
}
function step(o,w){
    // w.nes: how the 6502 version differs, to compare the two: one window for all, pictures stand still outside it, who is carried is always awake, and
    // things and prey are looked for in every fourth step only; a caveman bitten to death lies dead at once, not after his next step.
    o.active=w.nes?active(o,w):o.type==='jaws'?active(o,w,48,48):o.type==='deadFish'?active(o,w,16,0):active(o,w);
    if(w.nes&&w.spears&&o.active&&!o.held&&LAND.has(o.type))spearsHit(o,w,o.type==='manTrap'||o.type==='vampire');
    if(o.active||w.nes&&o.held){
        if(o.active&&o.twice)o.twice(o,w);          // after a late step: two steps of waiting or walking in one
        if(o.held){
            carried(o,w);
            const c={bottom:false};
            if(o.type==='manTrap'){if(o.status===S.STUNNED&&stunOver(o,w,c))return;}
            else if(o.status===S.STUNNED){if(o.counter>0)o.counter--;else if(o.hp>0){o.status=V.IDLE;released(o,w);}}
            if(o.type==='vampire')o.pic=o.held?(o.hp>0?9:11):0; // oVampire.gml:414-418
            return;
        }
        steps[o.type](o,w);
        if(!o.dead){
            const trap=o.type==='manTrap',monkey=o.type==='monkey',human=trap||o.type==='vampire';
            if(w.contacts&&C.contactRank.has(o.type)){
                if(meets(o,w.hero)&&Math.abs(w.hero.x-o.x-8)<=(human?8:monkey?4:12)&&(!monkey||o.status!==S.GRAB))w.contacts.push(o);
                else if(trap||monkey)touch(o,w);
            }else touch(o,w);
        }
    }else if(!o.dead&&!w.nes&&o.type==='manTrap')manTrapAnim(o);
    if(!o.dead&&(o.active||!w.nes)&&o.type==='jaws')jawsAnim(o);
}
// amount: 1 whip, 2 machete or mattock, 30 bomb. by: the thing that hit, for its speed.
function hit(o,w,amount,source='whip',fromX=w.hero.x,by=null){
    if(o.dead)return;
    const big=o.type==='manTrap'||o.type==='vampire',stun=(vx,vy)=>{o.status=S.STUNNED;o.counter=o.type==='vampire'?60:200;o.vx=vx;o.vy=vy;};
    if(source==='bomb'){                            // oExplosion 4_358, step after step: none survives
        o.hp-=amount;if(o.type==='jaws')o.hp=0;o.vx=F((o.x>fromX?1:-1)*5);o.vy=-1536;return;
    }
    if(source==='bullet'){o.hp-=4;o.vx=by?by.vx:0;o.vy=-1024;w.blood(o,1);return;}
    if(source==='projectile'){                      // oItem 325-440
        if(big){
            const was=o.status;
            if(by?.type==='arrow'&&was!==S.STUNNED&&o.type==='vampire')o.hp-=3;
            if(was!==S.STUNNED){o.hp-=amount;stun(0,-1536);}
        }else{o.hp-=amount;w.blood(o,1);}
        o.vx=by?mul(by.vx,0.3):0;return;
    }
    if(!big){o.noKill=false;o.hp-=amount;w.blood(o,1);return;}
    if(o.status===S.STUNNED&&(o.type==='manTrap'||source!=='machete')||o.type==='vampire'&&o.status===S.DEAD&&source!=='machete')return;
    o.noKill=false;
    o.hp-=o.type==='manTrap'&&source==='machete'?amount*2:amount;stun(fromX<o.x+8?512:-512,-768);
}
// The smallest hook: creatures.js answers for these types too, and world.js calls before and after (see the hand-back).
function install(c=C){
    if(c.jungle)return c;
    const old={...c};c.jungle=true;
    c.before=before;c.after=after;c.behind=behind;c.idol=idol;c.damselSpear=damselSpear;
    c.has=t=>has(t)||old.has(t);
    c.init=(t,roll,p)=>has(t)?init(t,roll,p):old.init(t,roll,p);
    c.step=(o,w)=>has(o.type)?step(o,w):old.step(o,w);
    c.hit=(o,...a)=>has(o.type)?hit(o,...a):old.hit(o,...a);
    c.touch=(o,w)=>has(o.type)?touch(o,w):old.touch(o,w);
    return c;
}
// What the other areas use too.
const parts={spearsHit,swimOn,toward,box,active,move,fall,aim,canStomp,stomped,bite,plainTouch,tumble,slow,drag,carried,released,kill,along,within,apart,near,itemBox,bodyBox,isWater,lava,middle,tall};
module.exports={parts,has,init,step,hit,touch,before,after,behind,idol,graveGhost,install,revive,udjat,marketDoor,common,water,swims,vineAt,picture,heroBox,specs,isItem,holds,leaks,spearAt,struck,K,S,V,P,J};
