// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Double precision motion reference for the supplied mines mod.
// Source line references refer to build/orig/scripts or build/orig/objects.
const {SOLID,LADDER,TOP,WEB,WATER,LAVA,ICE,SPRING,TREE,BRANCH,LEAVES}=require('./hero-map');
const PAD={A:0x80,B:0x40,SELECT:0x20,START:0x10,UP:8,DOWN:4,LEFT:2,RIGHT:1};
const STATE={STANDING:10,RUNNING:11,DUCKING:12,LOOKING_UP:13,CLIMBING:14,
    JUMPING:15,FALLING:16,DYING:17,HANGING:23,DUCKTOHANG:24};
const {STANDING,RUNNING,DUCKING,LOOKING_UP,CLIMBING,JUMPING,FALLING,HANGING,DUCKTOHANG}=STATE;
const middle=r=>r.c===undefined?r.x+(r.w>>1):r.c*16+8;   // of a cell or a rope
// move_snap(1,8): GameMaker rounds a half to the even number. Only on trees and with gloves can he hang at such a height
const snap8=y=>{const n=y>>3,d=y&7;return (d>4||d===4&&n&1?n+1:n)*8;};
const ground=h=>h.state>=STANDING && h.state<=LOOKING_UP;
const air=h=>h.state===JUMPING || h.state===FALLING;
const clamp=(x,m)=>Math.max(-m,Math.min(m,x));

function clockPixels(speed,time) {
    // moveTo.gml:18-35. The phase is clock-based, with no subpixel position.
    const v=Math.abs(speed), whole=Math.floor(v), fraction=v-whole;
    return Math.sign(speed)*(whole+(fraction!==0 && time%Math.round(1/fraction)===0?1:0));
}
const doubles={unit:1,scalar:x=>x,mul:(x,c)=>x*c,clockPixels};

function createHero(x,y,math=doubles) {
    // characterCreateEvent.gml:65-113 and oPlayer1.gml:21-102.
    return {x,y,vx:0,vy:0,ax:0,ay:0,state:FALLING,previousState:FALLING,
        facing:1,half:5,top:8,limit:math.scalar(16),gravity:math.unit,jumpTime:10,
        released:false,ladderTimer:0,hangCount:0,runHeld:0,leftHeld:0,rightHeld:0,
        pad:0,time:0,hp:4,stunTimer:0,stunned:false,lying:false,dead:false,bounced:false,
        fallTimer:0,wallHurt:0,pushTimer:0,duckFrames:0,whipping:false,
        cantJump:0,invincible:0,whipTimer:0,swimming:false,downHeld:false};
}

// A ladder or a rope at a point, but not the top cell of a ladder: oLadderTop is an oPlatform, no oLadder.
const realLadder=(m,x,y)=>{for(const r of m.rects(x,y,1,1,LADDER))if(!(r.flags&TOP))return r;};

// Caught from below, y is that of the ladder's instance and 14. A rope is made of pieces of 8 pixels with y 4 below their top, and
// instance_place finds the first made of the two that his box meets, the upper one.
const ropeEnd=(m,r)=>r.flags!==undefined?14:m.ropes.some(o=>!o.dead&&o.x===r.x&&o.y===r.y-8)?10:18;
// Beside a wall with an arrow in it, 4 to 7 pixels above his middle. The original's arrow goes 2 pixels into the wall as it sticks
// (oItem.gml), ours stops at the wall: so 2 pixels to the left of ours, 1 to the right. Its slant is not looked at.
const onArrow=(h,m)=>m.arrows?.some(o=>o.stuck&&!o.dead&&!o.held&&o.x-h.x>=-1&&o.x-h.x<=2&&h.y-o.y>=4&&h.y-o.y<=7);

function collisions(h,m) {
    const x=h.x,y=h.y,l=x-h.half,t=y-h.top,w=h.half*2,b=y+8,ht=b-t;
    // Any push block at the side counts as one (isCollisionMoveableSolidLeft/Right), also beside a wall.
    const side=x=>m.blocks.find(o=>!o.dead&&o.x<=x&&x<o.x+o.w&&o.y<b&&t<o.y+o.h)||m.hit(x,t,1,ht);
    return {
        left:side(l-1),right:side(l+w),
        top:!!m.hit(l,t-1,w,1),bottom:!!m.hit(l,b,w,1),
        waterTop:m.extra(l,t-1,w,1,WATER|LAVA),ice:m.extra(x,y+8,1,1,ICE),   // water right above him: he is under it
        platform:!!m.hit(l,t,w,ht,TOP),platformBottom:!!m.hit(l,b,w,1,TOP),
        ladder:[...m.rects(x-3,y-1,7,2,LADDER)].some(r=>r.w!==16||x+2>=r.x&&x-2<r.x+16)   // a ladder is 14 wide, a vine 13, a rope less
    };
}

// characterStepEvent.gml 942-977, its rule for slopes: walking he is lifted by 5, moved, and let down again. So he comes out of
// a platform or block that his feet are in, and up a step of up to 5; if that took him farther than his speed, once more and shorter.
// Beside thin ice that has melted from below he runs against it with the top of his head.
function lifted(h,m,dx,dy,down,move) {
    const x=h.x,y=h.y,way=dx*dx;
    h.y=y-5;move(h,m,dx,dy+5,down);
    const far=(h.x-x)**2+(h.y-y)**2;
    if(far<=way)return;
    const ratio=Math.abs(dx)/Math.sqrt(far)*0.9;
    h.x=x;h.y=y-5;move(h,m,Math.sign(dx)*Math.round(Math.abs(dx)*ratio),Math.round((dy+5)*ratio+5),down);
}

function movePixel(h,m,dx,dy,down) {
    // moveTo.gml:39-109; getIdCollisionLeft/Right.gml check from tb+5.
    const sx=Math.sign(dx),sy=Math.sign(dy);
    for(let n=0;n<Math.abs(dx);n++) {
        const edge=h.x+(sx>0?h.half:-h.half-1);
        const hit=m.hit(edge,h.y-h.top+5,1,h.top+3);
        if(hit && (!hit.movable || !m.push(hit,sx))) break;
        h.x+=sx;
    }
    for(let n=0;n<Math.abs(dy);n++) {
        const edge=h.y+(sy>0?8:-h.top-1);
        if(m.hit(h.x-h.half,edge,h.half*2,1)) break;
        if(sy>0 && !down && m.hit(h.x-h.half,edge,h.half*2,1,TOP) &&
            !m.hit(h.x-h.half,h.y-h.top,h.half*2,h.top+8,TOP)) break;
        h.y+=sy;
    }
}

function hurt(h,amount,dx,dy,math=doubles,stun=0) {
    if(h.dead || h.invincible>0) return false;
    h.hp-=amount; h.vx=math.scalar(dx); if(dy!==null)h.vy=math.scalar(dy);   // null: a touch leaves it, oEnemy.gml 4_271
    h.dead=h.hp<=0; h.invincible=30;
    if(stun){h.stunTimer=stun; h.stunned=true;}   // a creature's touch leaves the stun as it is: oEnemy.gml 4_271
    return true;
}

function characterStepEvent(h,m,pad,math=doubles,move=movePixel,equipment={},ball=null) {
    const F=math.scalar, mult=math.mul, step=(dx,dy,down)=>{
        const px=math.clockPixels(dx,h.time),py=math.clockPixels(dy,h.time);
        if(dx&&m.low&&ground(h)&&!c.top)lifted(h,m,px,py,down,move);   // m.low: the later areas; in the mines no cell needs it
        else move(h,m,px,py,down);
    };
    const zero=v=>Math.abs(v)<F(0.1);
    const pressed=pad&~h.pad, released=h.pad&~pad;
    let left=!!(pad&PAD.LEFT),right=!!(pad&PAD.RIGHT),up=!!(pad&PAD.UP),down=!!(pad&PAD.DOWN);
    h.downHeld=down;   // as kDown: he keeps it while he is stunned
    let jump=!!(pad&PAD.A),jumpPressed=!!(pressed&PAD.A);
    if(h.cantJump>0){jump=jumpPressed=false;h.cantJump--;}
    h.leftHeld=left?h.leftHeld+1:0; h.rightHeld=right?h.rightHeld+1:0;
    const c=collisions(h,m), contact=c.bottom || (c.platformBottom&&!c.platform);
    const run=!!(pad&PAD.B)&&!h.whipping;
    h.runHeld=run&&(left||right)?h.runHeld+1:0;
    const xPrev=h.x,yPrev=h.y;
    let ax=h.ax,ay=h.ay;
    // characterStepEvent.gml:133-177.
    if(h.state!==CLIMBING && h.state!==HANGING){
        if((released&PAD.LEFT)&&zero(h.vx)) ax-=F(0.5);
        if((released&PAD.RIGHT)&&zero(h.vx)) ax+=F(0.5);
        if(left&&!right){
            if(c.left?.movable){if(ground(h)&&h.state!==DUCKING){ax-=F(1);h.pushTimer+=10;}}
            else if(h.leftHeld>2 && (h.facing===-1||zero(h.vx)))ax-=F(3);
            h.facing=-1;
        }
        if(right&&!left){
            if(c.right?.movable){if(ground(h)&&h.state!==DUCKING){ax+=F(1);h.pushTimer+=10;}}
            else if((h.rightHeld>2||c.left?.movable)&&(h.facing===1||zero(h.vx)))ax+=F(3);
            h.facing=1;
        }
    }
    // 185-276: ladder, contact, gravity and landing.
    if(h.state===CLIMBING){
        if(equipment.capePickup||equipment.jetpack){h.capeOpen=false;h.gearJumped=false;}
        h.ladderTimer=10;
        const ladder=m.hit(h.x,h.y,1,1,LADDER);
        if(ladder) h.x=middle(ladder);
        if(left)h.facing=-1;else if(right)h.facing=1;
        if(up && m.point(h.x,h.y-8,LADDER|TOP))ay-=F(0.6);
        else if(down){
            if(m.point(h.x,h.y+8,LADDER|TOP))ay+=F(0.6);else h.state=FALLING;
            if(c.bottom) h.state=STANDING;
        }
        if(jumpPressed&&!h.whipping){
            h.vx=F(left?-4:right?4:0);ay-=F(4);h.state=JUMPING;
            h.released=false;h.jumpTime=0;h.ladderTimer=5;
        }
    }else if(h.ladderTimer>0)h.ladderTimer--;
    if(air(h)) ay+=h.gravity;
    if(contact && air(h)&&h.vy>=0){h.vy=ay=0;h.state=RUNNING;}
    if((c.bottom||c.platformBottom)&&!c.platform)h.vy=0;
    if(!contact&&ground(h)){
        h.state=FALLING;ay+=F(1);
        if(equipment.capePickup||equipment.jetpack)h.gearJumped=true;
        if(equipment.gloves)h.hangCount=5;
    }
    if(c.top&&h.state===JUMPING)h.vy=Math.abs(mult(h.vy,0.3));
    if((c.left&&h.facing===-1)||(c.right&&h.facing===1))h.vx=0;

    // 294-380: jump from webs or floor, variable gravity for next step.
    if(equipment.capePickup||equipment.jetpack){
        if(ground(h)){h.capeOpen=false;h.gearJumped=false;}
        else if(air(h)&&(released&PAD.A))h.gearJumped=true;
    }
    let jetThrust=false;
    if(jumpPressed&&m.point(h.x,h.y,WEB)){
        m.breakWeb(h.x,h.y);ay-=F(4);h.vy-=F(3);ax+=mult(h.vx,0.5);
        h.state=JUMPING;h.released=false;h.jumpTime=0;
    }else if(jumpPressed&&c.waterTop){
        // characterStepEvent.gml:322: a stroke, as often as he likes, but only while there is water above him
        ay-=F(4);h.vy-=F(3);ax+=mult(h.vx,0.5);
        h.state=JUMPING;h.released=false;h.jumpTime=0;
    }else if(equipment.capePickup&&jumpPressed&&h.gearJumped&&air(h)){
        h.capeOpen=!h.capeOpen;
    }else if(equipment.jetpack&&jump&&h.gearJumped&&air(h)&&h.jetpackFuel>0){
        // characterStepEvent:325–338. Thrust is -2 acceleration and -1 speed.
        ay-=F(2);h.vy=F(-1);h.jetpackFuel--;
        h.state=JUMPING;h.released=false;h.jumpTime=0;jetThrust=true;
    }else if(ground(h)&&jumpPressed&&h.fallTimer===0){
        ay-=F(4);ax+=mult(h.vx,Math.abs(h.vx)>F(3)?2:0.5);
        if(equipment.springShoes)ay+=mult(ay,0.5);
        h.pushTimer=0;h.state=FALLING;h.released=false;h.jumpTime=0;
    }
    if(h.jumpTime<10)h.jumpTime++;
    if(!jump)h.released=true;
    if(h.released)h.jumpTime=10;
    // grav is 0 while he hangs (:411-459, oPlayer1 7_7) and 1 again only after this line (:501-536):
    // the first step after a hang has no gravity, so a jump up from a ledge reaches its top.
    h.gravity=jetThrust||h.state===HANGING?0:math.gravity?math.gravity[h.jumpTime]:F(h.jumpTime/10);
    if(up&&ground(h)&&!c.ladder&&h.vx===0&&ax===0)h.state=LOOKING_UP;
    if(!up&&h.state===LOOKING_UP)h.state=STANDING;

    // 441-460, 492-537: hold ledge and jump or release.
    if(!c.top && h.hangCount===0 && h.y>16 && !ground(h)){
        const d=right&&c.right?1:left&&c.left?-1:0;
        if(d && (m.point(h.x+d*9,h.y-5)||m.point(h.x+d*9,h.y-6)) &&
            (equipment.gloves&&h.vy>0||m.extra(h.x+d*9,h.y-6,1,2,TREE)||!m.point(h.x+d*9,h.y-9)&&!m.point(h.x,h.y+9))){   // on a tree anywhere
            h.state=HANGING;h.y=snap8(h.y);h.vy=ay=0;
        }
        if(h.state===FALLING&&onArrow(h,m)){h.state=HANGING;h.vy=ay=0;}   // characterStepEvent.gml:462-474, no snap
    }
    if(h.hangCount>0)h.hangCount--;
    if(h.state===HANGING){
        if(equipment.capePickup||equipment.jetpack){h.capeOpen=false;h.gearJumped=false;}
        if(jumpPressed){
            if(down||(h.facing===1&&left)||(h.facing===-1&&right)){
                h.state=FALLING;ay-=F(1);h.hangCount=down?(equipment.gloves?10:5):3;
            }else{
                h.state=JUMPING;ay-=F(4);h.x-=h.facing*2;h.hangCount=3;
            }
        }
        if(!m.hit(h.x+(h.facing===1?h.half+1:-h.half-2),h.y-h.top,1,h.top+8)){
            h.state=FALLING;ay-=F(1);h.hangCount=4;
        }
    }
    // 540-634: duck, ladder top, change bounds before motion.
    const enterLadder=ladder=>{
        h.x=middle(ladder);h.vx=h.vy=ax=ay=0;h.state=CLIMBING;
    };
    if(down&&ground(h)&&!h.whipping){
        if(c.bottom)h.state=DUCKING;
        else if(c.platformBottom){
            h.fallTimer=0;
            const ladder=realLadder(m,h.x,h.y+16);   // a rope through the top; down on a bare top lets him fall
            if(ladder){if(Math.abs(h.x-middle(ladder))<4) enterLadder(ladder);}
            else{h.y++;h.state=FALLING;ay+=F(1);}
        }
    }
    if(!down&&h.state===DUCKING){h.state=STANDING;h.vx=ax=0;}
    if(h.vx===0&&ax===0&&h.state===RUNNING)h.state=STANDING;
    if(ax!==0&&h.state===STANDING)h.state=RUNNING;
    if(h.vy<0&&air(h))h.state=JUMPING;
    if(h.vy>0&&air(h)){h.state=FALLING;h.top=6;}else h.top=8;
    h.half=5;
    const pointLadder=m.point(h.x,h.y,LADDER|TOP);
    if(h.ladderTimer===0 && ((up&&air(h)&&realLadder(m,h.x,h.y-8)) ||
        (up&&pointLadder)||(down&&pointLadder&&ground(h)&&m.point(h.x,h.y+9,TOP)&&!m.extra(h.x,h.y+9,1,1,BRANCH|LEAVES)&&h.vx===0))){
        const ladder=realLadder(m,h.x,h.y-8)||realLadder(m,h.x,h.y-1);   // instance_place: his box, 8 higher
        if(ladder&&Math.abs(h.x-middle(ladder))<4){
            if(!pointLadder)h.y=ladder.y+ropeEnd(m,ladder);
            enterLadder(ladder);
        }
    }
    // 677-865: friction, limits, ledge flip.
    let xf=0.6,yf=1;
    if(h.state===CLIMBING)yf=0.6;
    else if((left||right)&&(run&&ground(h)&&h.runHeld>=10||h.state===DUCKING&&Math.abs(h.vx)>=F(2))){
        // the attack key held for 10 steps, or down at 2 pixels a step or more (:700-719, global.downToRun as scrInit.gml:32 has it)
        h.vx+=F(left?-0.1:0.1);h.limit=F(6);xf=0.98;
    }else if(h.state===DUCKING){
        if(Math.abs(h.vx)>=F(2)){h.vx=mult(h.vx,0.8);if(h.vx<F(0.5))h.vx=0;}
        xf=0.2;h.limit=F(3);
    }else if(air(h))xf=0.8;
    if(h.state!==CLIMBING){
        if(m.point(h.x,h.y,WEB)){xf=yf=0.2;h.fallTimer=0;}
        else if(m.extra(h.x,h.y,1,1,WATER|LAVA)){
            h.capeOpen=false;
            yf=h.state===FALLING&&h.vy>0?0.5:m.extra(h.x,h.y-9,1,1,WATER|LAVA)?0.9:1;
        }else h.swimming=false;
    }
    if(c.ice&&h.state!==DUCKING&&!equipment.spikeShoes){xf=0.98;yf=1;}
    if(ground(h)){
        if(h.state===RUNNING&&((left&&c.left)||(right&&c.right)))h.pushTimer++;
        else h.pushTimer=0;
        if(!jump&&!down&&!run)h.limit=F(3);
        if(h.state===DUCKING&&Math.abs(h.vx)<F(3)&&
            (h.facing<0?left:right)&&m.point(h.x,h.y+9)&&!m.point(h.x+h.facing,h.y+9)){
            h.state=DUCKTOHANG;h.duckFrames=11;   // 12 pictures' steps (9 frames at 0.8), and this step's end is the first
        }
    }
    if(h.state===DUCKTOHANG){h.x=xPrev;h.y=yPrev;h.vx=h.vy=ax=ay=h.gravity=0;}
    if(h.capeOpen||h.parachuteOpen)yf=0.5;
    h.pushTimer=Math.min(100,h.pushTimer);
    // 879-987: acceleration, friction, bound velocities, moveTo.
    h.vx=clamp(mult(h.vx+clamp(ax,F(9)),xf),h.limit);
    h.vy=clamp(mult(h.vy+clamp(ay,F(6)),yf),F(10));
    // characterStepEvent:899–925. The chain limits separation from the ball.
    if(ball){
        const dx=h.x-ball.x,dy=h.y-ball.y;
        const gapX=Math.max(0,Math.abs(dx)-h.half-5),gapY=Math.max(0,Math.abs(dy)-8-5);
        if(gapX*gapX+gapY*gapY>=24*24){
            if(Math.abs(dx)>24&&Math.sign(h.vx)===Math.sign(dx))h.vx=0;
            if(dy>24&&h.vy>0){
                if(!dx)h.x=ball.x;
                else if(dx>0&&!right||dx<0&&!left)h.vx=h.vx? -mult(mult(h.vx,0.5),0.5):F(-Math.sign(dx));
                h.vy=0;h.fallTimer=0;
            }
            if(dy<-24&&h.vy<0)h.vy=0;
        }
    }
    h.ax=h.ay=0;
    if(zero(h.vx))h.vx=0;if(zero(h.vy))h.vy=0;
    step(h.vx,h.vy,down);
    h.previousState=h.state;
    h.half=ground(h)&&Math.abs(h.vx)>=F(4)?8:5;h.top=8;
}

function playerStep(h,m,pad,math=doubles,move=movePixel,equipment={},ball=null) {
    const F=math.scalar,mult=math.mul;
    h.time++;
    if(h.invincible>0)h.invincible--;
    // oPlayer1.gml:514-654: fall timer, stun and bounce motion.
    if(m.extra(h.x,h.y,1,1,WATER))h.swimming=true;                             // 448-457; it ends in characterStepEvent only
    // 514-521 count only while the picture is the lying one. 2063-2067 set it at the end of
    // the step before, when he had no speed to the side, whatever his height or fall.
    if(h.lying){
        if(h.stunTimer>0)h.stunTimer--;
        if(h.stunTimer<1)h.stunned=false;
    }
    const out=m.open&&!h.dead&&h.y>m.rows*16+16,burns=out||m.extra(h.x,h.y+6,1,1,LAVA);      // out: 491-511, he fell out of the level
    if(burns){h.hp=0;h.vx=0;h.vy=out?0:F(0.1);h.bounced=true;}                       // 467-483; he is dead at the end of this step only, 2122
    if(equipment.jetpack&&ground(h))h.jetpackFuel=50;
    if(h.capeOpen||h.parachuteOpen)h.fallTimer=0;
    if(h.vy>0&&h.state!==CLIMBING){
        h.fallTimer++;
        if(h.fallTimer>16)h.wallHurt=0;
        if(equipment.paraPickup&&!h.stunned&&h.fallTimer>14&&!m.point(h.x,h.y+32)){
            equipment.paraPickup=false;h.parachuteOpen=true;h.fallTimer=0;
        }
    }
    else if(ground(h)&&h.fallTimer>16&&!m.extra(h.x-8,h.y-8,17,16,SPRING)){
        h.hp-=h.fallTimer>48?10:h.fallTimer>32?2:1;
        h.dead=h.hp<=0;h.stunned=true;h.stunTimer+=60;
        h.bounced=true;h.vy=F(-3);h.fallTimer=0;
    }else {h.fallTimer=0;if(h.parachuteOpen)h.parachuteOpen=false;}
    if(h.swimming&&!m.extra(h.x,h.y,1,1,LAVA))h.fallTimer=0;
    if(!h.dead&&!h.stunned&&h.state!==DUCKTOHANG)h.bounced=false;   // 598-600
    if(h.dead||h.stunned){
        h.state=STANDING;
        h.vy+=F(h.bounced?1:0.6);
        const c=collisions(h,m);
        if(c.top&&h.vy<0)h.vy=-mult(h.vy,0.8);
        if(c.left||c.right)h.vx=-mult(h.vx,0.5);
        if(c.bottom||c.platformBottom||[...m.rects(h.x-h.half,h.y+8,h.half*2,1,LADDER|TOP)].some(r=>r.flags&TOP)){   // a ladder's top is 16 high here
            h.vy=h.vy>F(1)?-mult(h.vy,0.5):0;
            h.vx=Math.abs(h.vx)<F(0.1)?0:mult(h.vx,m.extra(h.x,h.y+16,1,1,ICE)?0.8:0.3);h.bounced=true;
        }
        h.limit=F(10);
        h.vx=clamp(h.vx,F(10));h.vy=clamp(h.vy,F(10));
        move(h,m,math.clockPixels(h.vx,h.time),math.clockPixels(h.vy,h.time),h.downHeld);
        // oShopkeeper:726, oPlayer1:2086–2097. The throw costs one life on contact,
        // unless the long-fall rule has already cleared the pending impact.
        if(h.wallHurt>0){
            const hit=collisions(h,m);
            if(hit.left||hit.right||hit.bottom){h.wallHurt--;h.hp--;if(h.hp<1)h.dead=true;}
        }
    }else if(h.state===DUCKTOHANG){
        // oPlayer1.gml:2411-2447, the end of the picture: it comes at the end of a step, so the next one is a hanging one.
        if(--h.duckFrames<=0){
            h.y=snap8(h.y+16);
            h.vx=h.vy=h.ax=h.ay=h.gravity=0;
            const ladder=m.hit(h.x+h.facing*8,h.y,1,1,LADDER|TOP);
            if(ladder){h.state=CLIMBING;h.x=middle(ladder);}
            else{h.state=HANGING;h.x+=h.facing===1?6:-5;h.facing=-h.facing;}
        }
    }else characterStepEvent(h,m,pad,math,move,equipment,ball);
    if(burns)h.dead=true;
    h.lying=h.stunned&&!h.dead&&h.vx===0;
    h.pad=pad;
    return h;
}

module.exports={PAD,STATE,ground,air,doubles,clockPixels,createHero,collisions,movePixel,
    hurt,characterStepEvent,playerStep,step:playerStep};
