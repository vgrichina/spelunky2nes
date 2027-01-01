// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// State rules and GML line references are in CREATURES.md.
const H=require('./hero');
const {SOLID,WEB,LETHAL,overlaps}=require('./hero-map');
const F=H.math.scalar;
const specs={
    snake:[1,2,0,12,16],bat:[1,2,2,12,12],spiderHang:[1,4,0,8,12],spider:[1,1,5,14,11],
    giantSpiderHang:[10,0,0,32,16],giantSpider:[1,2,16,28,16],
    caveman:[3,2,0,12,16],fakeBones:[1,0,0,16,16],skeleton:[1,2,0,12,16],
    scarab:[1,4,4,8,8],shopkeeper:[20,2,0,12,16],damsel:[4,-4,-4,8,12],
    ghost:[1,4,0,8,16],sight:[1,0,6,4,4],webBall:[1,-4,-4,8,8],bullet:[1,-1,-1,2,2]
};
const giant=o=>o.type==='giantSpider'||o.type==='giantSpiderHang';
const ordinary=o=>o.type==='snake'||o.type==='bat'||o.type==='spider'||o.type==='spiderHang'||o.type==='skeleton';
// What a thrown thing, a body, a bullet, the teleporter or his hands can meet: oEnemy and the damsel. oFakeBones.gml: its parent is no oEnemy.
const foe=p=>p.category==='creature'&&p.type!=='fakeBones';
const has=type=>Object.hasOwn(specs,type);
function box(o){return {x:o.x+(o.ox??-o.half),y:o.y+(o.oy??-o.top),
    w:o.w??2*o.half,h:o.h??o.top+(o.bottom??8)};}
function boxDelta(a,b){
    a=box(a);b=box(b);
    return [Math.max(0,a.x-b.x-b.w+1,b.x-a.x-a.w+1),
        Math.max(0,a.y-b.y-b.h+1,b.y-a.y-a.h+1)];
}
const squares=Uint32Array.from({length:1024},(_,i)=>i*i);
const square=n=>squares[Math.min(1023,Math.abs(n))];
const squared=(dx,dy)=>square(dx)+square(dy);
const closeBox=(a,b,r)=>squared(...boxDelta(a,b))<square(r);
function boxDistance(a,b){
    const n=squared(...boxDelta(a,b));let lo=0,hi=1023;
    while(lo<hi){const mid=(lo+hi+1)>>1;if(squares[mid]<=n)lo=mid;else hi=mid-1;}
    return lo;
}
// Choose the nearest of 128 directions from an octant ratio table. The
// ratio is an eight-iteration shift/subtract division; speed 4 uses two shifts.
const octant=Uint8Array.from({length:257},(_,i)=>Math.round(Math.atan(i/256)*64/Math.PI));
const unitX=Int16Array.from({length:17},(_,i)=>Math.round(256*Math.cos(i*Math.PI/64)));
const unitY=Int16Array.from({length:17},(_,i)=>Math.round(256*Math.sin(i*Math.PI/64)));
const angleIndex=Uint8Array.from({length:361},(_,i)=>Math.round(i*128/360)&127);
function direction(dx,dy,speed=1){
    let x=Math.abs(dx),y=Math.abs(dy),swapped=y>x;
    let max=swapped?y:x,min=swapped?x:y;
    if(max===0)return [0,0];
    let ratio=0;
    if(min===max)ratio=256;
    else for(let i=0;i<8;i++){
        min<<=1;ratio<<=1;
        if(min>=max){min-=max;ratio++;}
    }
    const i=octant[ratio],vx=swapped?unitY[i]:unitX[i],vy=swapped?unitX[i]:unitY[i];
    const shift=speed===4?2:0;
    return [Math.sign(dx)*(vx<<shift),Math.sign(dy)*(vy<<shift)];
}
function init(type,roll,props={}){
    if(!has(type))return {};
    const [hp,ox,oy,w,h]=specs[type];
    const o={hp,ox,oy,w,h,status:0,counter:0,facing:1,static:false,category:'creature',
        active:false,bounced:false,deadBody:false,hit:0};
    switch(type){
    case 'snake':case 'caveman':o.vx=F(2.5);break;
    case 'giantSpider':o.squirt=100+roll(901);o.hit=10;break;
    case 'skeleton':o.counter=20;break;
    case 'scarab':o.counter=props.extra||10+roll(21);break;
    case 'shopkeeper':o.facing=-1;o.hasGun=true;o.style=props.extra||1;
        if(o.style===8)o.status=4;
        o.turn=0;o.firing=0;break;
    case 'damsel':o.counter=200;o.facing=-1;o.heavy=true;o.status=props.extra===1?5:0;break;
    case 'ghost':o.status=1;o.rx=o.ry=0;break;
    case 'webBall':o.vy=-(256+roll(768));o.vx=F(1+roll(3))*(roll(2)?1:-1);o.counter=20+roll(81);
        o.category='effect';break;
    case 'sight':case 'bullet':o.category='effect';break;
    }
    return o;
}
function motion(o,w,gravity=F(0.6),cap=F(10)){
    const m=w.map,r=box(o),dx=H.math.clockPixels(o.vx,w.time),dy=H.math.clockPixels(o.vy,w.time);
    o.x+=Math.sign(dx)*H.gap(m,r.x,r.y,r.w,r.h,'x',dx).distance;
    const a=box(o);
    o.y+=Math.sign(dy)*H.gap(m,a.x,a.y,a.w,a.h,'y',dy).distance;
    const b=box(o);
    const c={left:!!m.hit(b.x-1,b.y,1,b.h),right:!!m.hit(b.x+b.w,b.y,1,b.h),
        top:!!m.hit(b.x,b.y-1,b.w,1),bottom:!!m.hit(b.x,b.y+b.h,b.w,1)};
    o.vy=Math.min(cap,o.vy+gravity);return c;
}
function turn(o,c){if(c.left||c.right)o.facing=-o.facing;}
function slow(v,amount,cutoff){
    if(v>0)v-=amount;
    if(v<0)v+=amount;
    return Math.abs(v)<cutoff?0:v;
}
function bounce(o,c){
    if(c.top&&o.vy<0)o.vy=-H.math.mul(o.vy,0.8);
    if(c.left||c.right)o.vx=-H.math.mul(o.vx,0.5);
    if(c.bottom){o.vy=o.vy>F(1)?-H.math.mul(o.vy,0.5):0;o.vx=H.math.mul(o.vx,0.3);o.bounced=true;}
}
const aim=(o,h,center=8)=>o.facing=h.x<o.x+center?-1:1;
const hop=(o,w,lo,hi,center=8)=>{
    aim(o,w.hero,center);o.vx=F(2.5)*o.facing;o.vy=-F(lo+w.roll(hi-lo+1));
};
const BLEEDS={snake:3,bat:3,spider:3,spiderHang:3,giantSpider:4,giantSpiderHang:4};      // scrCreateBlood in the death of each; a skeleton is bloodless
function die(o,w){
    if(o.dead||o.deadBody)return;
    if(o.type==='damsel'){w.stats.damselsKilled++;w.stats.damselsKilledTotal++;w.stats.kills++;}
    else if((o.type==='shopkeeper'||!o.noKill)&&o.type!=='scarab'&&o.type!=='fakeBones'&&o.category==='creature'){
        w.stats.kills++;const name=o.type==='giantSpiderHang'?'giantSpider':o.type==='spiderHang'?'spider':o.type;
        w.stats[name+'Kills']=(w.stats[name+'Kills']||0)+1;
    }
    if(o.type==='caveman'||o.type==='shopkeeper'||o.type==='damsel'){
        o.status=99;
        if(o.deadBody)return;
        o.deadBody=true;
        if(o.type==='shopkeeper'){
            w.murderer=true;
            const count=1+w.roll(4);
            for(let i=0;i<count;i++)w.spawn('goldNugget',o.x+8,o.y+8,{vx:F(w.roll(3)-w.roll(3)),vy:-256});
            disarm(o,w);
        }
        return;
    }
    if(giant(o)){
        const n=1+w.roll(3);
        for(let i=0;i<n;i++)w.spawn(['emeraldBig','sapphireBig','rubyBig'][w.roll(3)],o.x+16,o.y+24,
            {vx:F(w.roll(4)-w.roll(4)),vy:-512});
        w.spawn('paste',o.x+16,o.y+24);
    }
    if(BLEEDS[o.type])w.blood(o,BLEEDS[o.type]);
    if(o.type==='skeleton')w.spawn('skull',o.x+8,o.y+8,{vx:F(w.roll(4)-w.roll(4)),vy:-F(1+w.roll(3))});
    w.remove(o);
}
function disarm(o,w){
    if(!o.hasGun)return;
    w.spawn('shotgun',o.x+8,o.y+8,{vx:F((o.vx<0?-1:1)*(4+w.roll(3))),vy:F(4+w.roll(3))});
    o.hasGun=false;
}
function hit(o,w,amount,source='whip',fromX=w.hero.x){
    if(o.dead||o.type==='ghost'||o.type==='sight'||o.type==='fakeBones'||o.type==='bullet'||o.type==='webBall'||o.type==='damsel'&&o.status===4)return;
    const melee=source==='whip'||source==='machete'||source==='mattock';
    if(melee&&o.hit>0)return;
    if(o.type==='shopkeeper'){
        if(melee){
            // oShopkeeper whip events enter ATTACK directly; theft/vandalism uses anger().
            o.hit=10;o.vx=F(fromX<o.x?1:-1);o.vy=-512;o.status=o.hp>0?2:98; // oShopkeeper:120, 563: a dead one only hops
            if(source==='machete'){o.hp-=amount;w.blood(o,1);if(o.hp<=0)die(o,w);}return;
        }
        if(source==='projectile'){if(o.status>=98)return;o.status=2;o.vy=-1536;}
        else{o.status=98;o.counter=source==='bullet'?20:5;o.vy=F(source==='bullet'?-4:-6);o.vx+=F(fromX<o.x+8?1:-1);disarm(o,w);}
    }else if(o.type==='damsel'){
        if(melee){
            // oDamsel:402-450. The shopkeeper minds a machete only when she is dead, oDamsel:102.
            if(source!=='machete'&&(o.status===2||o.status===99))return;
            o.hit=10;
            if(source==='machete'){o.hp-=amount;w.blood(o,1);if(o.hp<=0&&o.cost>0)w.anger(o);}
            else{o.vy=-512;if(o.forSale)w.anger(o);}
            return;
        }
        o.status=2;o.counter=120;if(o.forSale)w.anger(o);
    }else if(o.type==='caveman'){
        if(o.status>=98&&source!=='bomb'&&source!=='bullet'&&source!=='machete')return;
        if(melee||source==='stomp')o.noKill=false;
        o.status=98;o.counter=source==='bullet'?20:200;o.vx=F(fromX<o.x+8?2:-2);o.vy=F(melee?-3:source==='bullet'?-4:-6);
    }else if(giant(o)&&melee){
        if(o.type==='giantSpider')o.hit=10;
    }
    o.hp-=amount;
    if(amount>0&&!['scarab','skeleton','webBall','bullet'].includes(o.type)&&(source!=='stomp'||w.equipment.spikeShoes))w.blood(o,1);     // under his feet only with spike shoes, oEnemy.gml 4_271
    if(o.hp<=0&&o.type!=='damsel')die(o,w);
}
function touch(o,w){
    const h=w.hero;
    if(o.dead||h.dead||!overlaps(box(o),box(h)))return;
    if(o.type==='scarab'){w.collectMoney(4000*Math.min(3,(w.level-1>>2)+1),'scarabs');w.remove(o);return;}
    if(o.type==='ghost'){
        if(!h.invincible){
            H.hurt(h,99,0,0,100);
            if(h.dead)h.ghostHidden=true;
            o.status=0;o.counter=70;w.drop(0,-1024);
        }
        return;
    }
    if(o.type==='damsel'||o.type==='fakeBones'||o.status>=98)return;
    if(o.type==='shopkeeper'&&(o.status===0||o.status===5||h.stunned))return;
    const wide=giant(o),human=o.type==='caveman'||o.type==='shopkeeper';
    const center=o.x+(wide?16:8),reach=wide?16:human?8:12;
    if(Math.abs(h.x-center)>reach)return;
    if(H.air(h)&&h.y<o.y+(wide?16:human?5:8)){
        const damage=o.type==='shopkeeper'?((h.fallTimer+15)>>4):1+(h.fallTimer>>4);
        h.vy=-1536-H.math.mul(h.vy,0.2);h.fallTimer=0;
        hit(o,w,damage*(w.equipment.spikeShoes?3:1),'stomp');
    }else if(!h.invincible){
        if(o.type==='shopkeeper'&&!w.map.point(o.x+8,o.y-4)&&o.status!==3){
            o.status=3;o.counter=12;o.vx=0;h.x=h.x>center?o.x:o.x+16;h.y=o.y;
            h.vx=F(h.x===o.x?6:-6);h.vy=-1536;h.stunned=true;h.bounced=false;h.wallHurt=1;
            if(w.held?.type==='goldIdol')w.held.y-=8;     // oShopkeeper.gml 732
            w.drop(h.vx,h.vy);
        }else if(o.type!=='shopkeeper'||w.map.point(o.x+8,o.y-4)){
            // Only caveman and giant spider throw him up, and only from above; the others leave his vertical speed as it is.
            const vx=h.x<o.x?-6:6,vy=h.y<o.y&&(o.type==='caveman'||o.type==='giantSpider')?-6:null;
            // oEnemy 4_271 and oCaveman 4_271 push first and take a heart only if life is positive.
            if(h.hp<=0&&o.type!=='shopkeeper'&&!wide&&contactRank.has(o.type)){
                h.invincible=30;h.vx=F(vx);if(vy!==null)h.vy=F(vy);
            }else H.hurt(h,o.type==='giantSpider'?2:1,vx,vy);
        }
    }
}
// Original object order for the ordinary contacts that can land in the same pass.
const contactRank=new Map(['caveman','bat','spider','spiderHang','manTrap','snake','frog','yeti','hawkman','skeleton','shopkeeper','ghost','zombie','giantSpiderHang','giantSpider','monkey','fireFrog','vampire'].map((type,i)=>[type,i]));
function offerContact(o,w){
    if(!w.contacts || !contactRank.has(o.type)){module.exports.touch(o,w);return;}
    const h=w.hero;
    const wide=giant(o),reach=wide?16:o.type==='caveman'||o.type==='shopkeeper'?8:12;
    if(!o.dead&&!h.dead&&o.status<98&&overlaps(box(o),box(h))&&(o.type==='ghost'||Math.abs(h.x-o.x-(wide?16:8))<=reach))w.contacts.push(o);
}
function resolveContacts(w){
    const hits=w.contacts;
    hits.sort((a,b)=>contactRank.get(a.type)-contactRank.get(b.type));
    const h=w.hero;
    for(let i=0;i<hits.length;i++){
        const o=hits[i],x=h.x,y=h.y;
        module.exports.touch(o,w);
        if(o.type==='shopkeeper'&&(h.x!==x||h.y!==y)){
            // The runner tests later pairs where the keeper put the hero.
            const later=w.objects.filter(p=>!p.dead&&(p.type==='ghost'?p.status!==0:
                p.active&&p.hp>0&&(p.type==='zombie'||p.type==='fireFrog'||giant(p)||p.type==='vampire'||p.type==='monkey'&&Math.abs(h.x-p.x)<=32)));
            hits.splice(i+1,hits.length,...later.sort((a,b)=>contactRank.get(a.type)-contactRank.get(b.type)));
        }
    }
    w.contacts=null;
}
function sight(o,w){
    const dx=Math.sign(o.vx)*10,r=box(o);
    const gap=H.gap(w.map,r.x,r.y,r.w,r.h,'x',dx);
    const beam={x:Math.min(r.x,r.x+Math.sign(dx)*gap.distance),y:r.y,w:r.w+gap.distance,h:r.h};
    if(overlaps(beam,box(w.hero))){
        for(const p of w.objects)if(p.type==='caveman'&&p.status<98&&closeBox(p,w.hero,100))p.status=2;
        w.remove(o);
    }else if(gap.hit||o.age>12)w.remove(o);
    else o.x+=dx;
}
function step(o,w){
    const h=w.hero,m=w.map,roll=w.roll;
    if(o.hit>0)o.hit--;
    if(o.type==='ghost'){
        if(o.status===0){if(--o.counter<=0)w.remove(o);return;}
        const [vx,vy]=direction(h.x-o.x-8,h.y-o.y-8);
        o.vx=vx;o.vy=vy;o.rx+=vx;o.ry+=vy;
        const dx=o.rx>>8,dy=o.ry>>8;o.x+=dx;o.y+=dy;o.rx-=dx<<8;o.ry-=dy<<8;
        aim(o,h);
        for(const p of w.objects.slice())if(!p.dead&&['emeraldBig','sapphireBig','rubyBig'].includes(p.type)&&overlaps(box(o),box(p))){
            w.spawn('diamond',p.x,p.y).touched=w.time;w.remove(p);
        }
        offerContact(o,w);return;
    }
    const margin=giant(o)?32:20,far=giant(o)?0:4;
    o.active=o.x>w.viewX-margin&&o.x<w.viewX+320+far&&o.y>w.viewY-margin&&o.y<w.viewY+240+far;
    if(o.type==='sight'){sight(o,w);return;}
    if(!o.active&&!o.held)return;
    if(o.type==='damsel'&&o.status===4){if(--o.counter<=0)w.remove(o);return;}
    if(o.type==='bullet'||o.type==='webBall'){
        const before=box(o);
        const c=motion(o,w,o.type==='bullet'?0:F(0.2),o.type==='bullet'?F(10):F(6));
        const after=box(o),sweep={x:Math.min(before.x,after.x),y:Math.min(before.y,after.y),w:before.w+Math.abs(after.x-before.x),h:before.h+Math.abs(after.y-before.y)};
        if(o.type==='bullet'&&overlaps(sweep,box(h))){H.hurt(h,4,Math.sign(o.vx)*6,-4,20);w.remove(o);}
        else if(o.type==='bullet'){
            const target=w.objects.find(p=>p.id!==o.owner&&p!==o&&!p.dead&&foe(p)&&(!o.enemyRound||p.type==='damsel')&&overlaps(box(p),sweep));
            if(target){module.exports.hit(target,w,4,'bullet',o.x,o);if(!['yetiKing','tombLord'].includes(target.type)){target.vx=target.type==='damsel'?H.math.mul(o.vx,0.3):o.vx;target.vy=F(target.type==='damsel'?-6:-4);}w.remove(o);}  // the two big ones: half its speed and up by 2, oBullet.gml 4_358
            else if(c.left||c.right||c.bottom||c.top||o.age>100)w.remove(o);
        }else if(c.left||c.right||c.bottom||c.top||--o.counter<=0){
            if(o.type==='webBall'&&!m.point(o.x,o.y))w.setKind(o.x>>4,o.y>>4,w.KIND.web);
            w.remove(o);
        }
        return;
    }
    if(o.held){
        const low=h.state===H.STATE.DUCKING&&Math.abs(h.vx)<512;    // oItem.gml 101, oEnemy.gml 83
        if(o.type==='damsel'){o.x=h.x+4*h.facing;o.y=h.y+(low?2:0);}
        else{o.x=h.x+(h.facing<0?-12:-4);o.y=h.y-(low?10:12);}
        o.vx=o.vy=0;
        if(o.type==='damsel')module.exports.damselSpear?.(o,w,!!m.hit(o.x-4,o.y+8,8,1));
        if(o.status===98&&o.hp>0&&--o.counter<=0){o.status=o.type==='shopkeeper'?2:0;w.drop(0,0);}
        return;
    }
    if(o.type==='spiderHang'||o.type==='giantSpiderHang'){
        const center=giant(o)?16:8;
        if(m.point(o.x+center,o.y+(giant(o)?8:4))){o.hp=0;die(o,w);return;}
        if((giant(o)&&o.hp<10)||!m.point(o.x,o.y-16)||
            (closeBox(o,h,90)&&h.y>o.y&&Math.abs(h.x-o.x-center)<8)){
            w.spawn(giant(o)?'giantSpider':'spider',o.x,o.y,{hp:o.hp});w.remove(o);
        }else offerContact(o,w);
        return;
    }
    if(o.type==='fakeBones'){
        if(o.status===0&&Math.abs(h.y-o.y-8)<8&&Math.abs(h.x-o.x-8)<64){o.status=1;o.counter=20;}
        if(o.status===1&&--o.counter<=0){w.spawn('skeleton',o.x,o.y,{facing:h.x<o.x+8?-1:1});w.remove(o);}
        else{const c=motion(o,w,F(0.2));if(c.bottom)o.vy=0;}
        return;
    }
    const c=motion(o,w,o.type==='bat'||o.type==='scarab'?0:
        o.type==='spider'?F(0.2):o.type==='giantSpider'?F(0.3):F(0.6),
        o.type==='shopkeeper'?F(8):F(10));
    const cx=o.x+(o.type==='damsel'?0:giant(o)?16:8),cy=o.y+(o.type==='damsel'?0:giant(o)?24:8);
    const caveman=o.type==='caveman';
    if(caveman&&m.point(cx,o.y+(o.status>=98?12:8))){w.blood(o,3);w.remove(o);return;}     // oCaveman.gml 54-72: he is gone, and nobody's kill
    if(o.type==='damsel'&&!o.invincible&&m.point(cx,cy)){
        if(o.hp>0)die(o,w);
        w.blood(o,3);w.remove(o);return;
    }
    if(o.type==='damsel'&&!o.invincible&&m.point(cx,cy+6,LETHAL)&&o.vy>F(2)){
        // oDamsel 3_0: spikes record a lifetime loss, with no kill in this run.
        if(o.hp>0){o.hp=0;w.stats.damselsKilledTotal++;}
        o.status=99;o.deadBody=true;
        return;
    }
    if(o.type!=='damsel'){
        const spiked=m.point(cx,cy+8,LETHAL)&&o.vy>F(2);
        if(spiked||!caveman&&m.point(cx,cy)){
            if(spiked&&o.hp>0&&o.type!=='shopkeeper')o.noKill=true;              // oEnemy 3_0, oShopkeeper does not read countsAsKill
            o.hp=0;die(o,w);return;
        }
    }
    if(o.type!=='damsel'&&o.hp<=0&&!o.deadBody&&!o.spearDeath){die(o,w);return;}
    let damselSpeared=o.type==='damsel'&&o.status>=98&&module.exports.damselSpear?.(o,w,c.bottom);
    if(o.status<98)o.landed=false;
    if(o.status>=98){
        bounce(o,c);
        if(c.bottom&&!o.landed){o.landed=true;if(caveman||o.type==='shopkeeper')w.blood(o,caveman?1:3,true);}     // oCaveman.gml 187, oShopkeeper 514
        if(o.hp>0&&c.bottom&&--o.counter<=0)o.status=o.type==='shopkeeper'?2:0;
        if(o.hp<=0&&!o.vx&&!o.vy){
            o.status=99;
            if(o.spearDeath){o.spearDeath=false;die(o,w);}
        }
        if(o.type==='shopkeeper'&&o.status>=98)disarm(o,w);     // oShopkeeper.gml 566: also after a whip has met one without lives
        return;
    }
    if(o.type==='snake'){
        if(c.bottom)o.vy=0;
        if(o.status===0){if(o.counter>0)o.counter--;else{o.facing=roll(2)?1:-1;o.status=1;}}
        else if(o.status===1){
            turn(o,c);
            if(!m.point(o.x+(o.facing<0?-1:16),o.y+16))o.facing=-o.facing;
            const l=!m.point(o.x-1,o.y+16)||m.point(o.x-1,o.y),
                r=!m.point(o.x+16,o.y+16)||m.point(o.x+16,o.y);
            if(l&&r)o.facing=m.point(o.x-1,o.y)?1:-1;     // oSnake.gml: shut in, he stands and looks one way
            o.vx=l&&r?0:o.facing*256;
            if(roll(100)===0){o.status=0;o.counter=20+roll(31);o.vx=0;}
        }
    }else if(o.type==='bat'){
        const dx=h.x-o.x-8,dy=h.y-o.y-8;
        if(o.status===0){
            if(!h.dead&&((squared(dx,dy)<8100&&h.y>o.y+16)||!m.point(o.x+8,o.y-1)))o.status=1;
        }else if(!h.dead&&squared(dx,dy)<25600){
            [o.vx,o.vy]=direction(dx,dy);
            if(c.right&&dx>0||c.left&&dx<0){o.vx=0;o.vy=dy<0?-256:256;}
            if((c.top&&dy<0||c.bottom&&dy>0)&&Math.abs(dx+8)>8){o.vx=dx<0?-256:256;o.vy=0;}
            aim(o,h);
        }else if(m.point(o.x+8,o.y-1)){o.status=0;o.vx=o.vy=0;}
        else{o.vx=0;o.vy=-256;}
    }else if(o.type==='spider'||o.type==='giantSpider'){
        const big=giant(o),center=big?16:8;
        if(c.right)o.vx=256;if(c.left)o.vx=-256;
        if(big&&c.top&&c.bottom&&o.status!==3){o.status=3;aim(o,h,16);o.vx=o.facing*256;}
        if(big&&o.squirt>0)o.squirt--;
        if(o.status===0){o.counter=5+roll(16);o.status=big&&!o.squirt?5:2;}
        else if(o.status===2){
            if(c.bottom)o.vx=0;
            if(--o.counter<=0){o.status=1;if(c.bottom)hop(o,w,2,5,center);}
        }else if(o.status===1){
            if(!closeBox(o,h,big?120:90))o.status=0;
            else if(c.bottom){hop(o,w,big?3:2,big?6:5,center);
                if(roll(4)===0){o.status=0;o.vx=o.vy=0;}}
        }else if(o.status===3){
            if(!c.top||!c.bottom)o.status=0;
            else if(c.right)o.vx=-256;else if(c.left)o.vx=256;
        }else if(o.status===5){
            if(--o.counter<=0&&!o.squirt){w.spawn('webBall',o.x+16,o.y+16);
                o.squirt=100+roll(901);o.status=0;}
        }
        if(c.top)o.vy=256;
    }else if(o.type==='skeleton'){
        if(c.bottom)o.vy=0;
        if(o.status===0){if(--o.counter<=0)o.status=1;}
        else{
            if(!(m.hit(o.x-2,o.y,1,16)&&m.hit(o.x+17,o.y,1,16)))turn(o,c);
            o.vx=o.facing*256;
        }
    }else if(o.type==='scarab'){
        o.vx=slow(o.vx,128,256);o.vy=slow(o.vy,128,256);
        if(!o.vx&&!o.vy&&o.counter>0)o.counter--;
        if(!o.counter&&o.vx<256&&o.vy<256){
            let dx=o.x+8-h.x,dy=o.y+8-h.y;
            if(squared(dx,dy)>=4096){
                const i=angleIndex[roll(361)];
                const quadrant=i>>5,offset=i&31;
                const a=offset<=16?unitX[offset]:unitY[32-offset],b=offset<=16?unitY[offset]:unitX[32-offset];
                [dx,dy]=quadrant===0?[a,b]:quadrant===1?[-b,a]:quadrant===2?[-a,-b]:[b,-a];
            }
            [o.vx,o.vy]=direction(dx,dy,4);o.counter=10+roll(21);
        }
        if(c.right&&o.vx>0||c.left&&o.vx<0)o.vx=-o.vx;
        if(c.bottom&&o.vy>0||c.top&&o.vy<0)o.vy=-o.vy;
    }else if(o.type==='caveman'){
        if(c.bottom)o.vy=0;
        if(o.status===0){
            if(c.bottom&&(m.point(o.x-1,o.y)||m.point(o.x+16,o.y))){o.vy=-1536;o.vx=o.facing*256;o.counter-=10;}
            if(c.top&&o.vy<0)o.vy=0;
            if(c.bottom&&o.counter>0)o.counter--;
            if(o.counter<1){o.facing=roll(2)?1:-1;o.status=1;}
        }else if(o.status===1){
            turn(o,c);
            if(!m.point(o.x+(o.facing<0?-1:16),o.y+16)){o.status=0;o.counter=20+roll(31);}
            o.vx=o.facing*384;
            if(roll(100)===0){o.status=0;o.counter=20+roll(31);o.vx=0;}
        }else if(o.status===2){turn(o,c);o.vx=o.facing*768;}
        if(o.status<2){
            if(o.sight>0)o.sight--;else{w.spawn('sight',o.x,o.y,{vx:o.facing*2560});o.sight=5;}
        }
        o.vx=slow(o.vx,F(0.1),128);
    }else if(o.type==='shopkeeper')shop(o,w,c);
    else if(o.type==='damsel'){
        // oDamsel.gml, 3_0: any oExit, so the open door of the black market too, wherever the hero is
        const door=(w.marketExit?[w.mainExit,w.marketExit]:[w.exit]).find(e=>e&&o.x>=e.x-8&&o.x<e.x+8&&o.y>=e.y-8&&o.y<e.y+8);
        if(door&&o.hp>0&&o.status!==2){
            w.rescueDamsel(o,door);return;
        }
        damselSpeared ||= module.exports.damselSpear?.(o,w,c.bottom);
        if(o.vy>F(2)&&o.status!==2){o.status=2;o.counter=120;}
        if(o.status===0){if(--o.counter<=0){o.status=3;o.counter=12;}}
        else if(o.status===3){if(--o.counter<=0){o.status=0;o.counter=200;}}
        else if(o.status===1){turn(o,c);o.vx=o.facing*384;}
        else if(o.status===2){
            if(!damselSpeared)bounce(o,c);
            // oDamsel 3_0: a lethal blow counts at solid or web contact while thrown.
            if(c.bottom||m.hit(o.x-4,o.y-6,8,14,WEB)){
                if(o.hp<=0){die(o,w);o.status=99;}
                else if(--o.counter<=0)o.status=1;
            }
        }else if(o.status===5||o.status===6){
            o.vx=0;aim(o,h,0);
            if(o.status===6&&--o.counter<=0)o.status=5;
        }
        if(c.bottom&&o.status!==2&&o.status!==99)o.vy=0;
    }
    offerContact(o,w);
}
function shop(o,w,c){
    const h=w.hero,m=w.map,roll=w.roll,dist=boxDistance(o,h);
    if(c.bottom)o.vy=0;
    if(o.status===0){
        aim(o,h);
        if(w.murderer||w.thiefLevel)o.status=4;
        else if(w.held?.cost&&w.sameShop(h,o)&&o.style!==6)o.status=5;
    }else if(o.status===5){
        turn(o,c);
        if(o.turn>0)o.turn--;
        else if(Math.abs(h.y-o.y-8)<8&&c.bottom&&dist>16){aim(o,h);o.turn=10;}
        o.vx=o.facing*Math.min(768,(dist<<4)+(dist<<3));
        if(dist<12||h.y<o.y)o.vx=0;
        if(!w.held?.cost)o.status=0;
    }else if(o.status===4){
        if(c.bottom&&o.counter>0)o.counter--;
        if(o.counter<1){o.facing=roll(2)?1:-1;o.status=1;}
    }else if(o.status===1){
        turn(o,c);
        if(!m.point(o.x+(o.facing<0?-1:16),o.y)){o.status=4;o.counter=20+roll(31);}
        o.vx=o.facing*384;
        if(roll(100)===0){o.status=4;o.counter=20+roll(31);o.vx=0;}
    }else if(o.status===3){
        if(--o.counter<=0)o.status=2;
    }else if(o.status===2){
        if(!o.angered){o.angered=true;for(const p of w.objects){p.cost=0;p.forSale=false;}}
        if(o.turn>0)o.turn--;
        else if(Math.abs(h.y-o.y-8)<8&&c.bottom&&dist>16){aim(o,h);o.turn=20;}
        turn(o,c);o.vx=o.facing*768;
        if(o.hasGun){
            if(o.firing>0)o.firing--;
            else if(Math.abs(h.y-o.y-8)<32&&dist<96&&Math.sign(h.x-o.x-8)===o.facing){
                for(let i=0;i<6;i++)w.spawn('bullet',o.x+(o.facing<0?4:12),o.y+8,
                    {vx:o.vx+o.facing*F(6+roll(3)),vy:roll(256)-roll(256),owner:o.id,enemyRound:true});
                o.firing=30;o.vy-=256;o.vx-=o.facing*768;
            }
        }else{
            const gun=w.objects.find(p=>p.type==='shotgun'&&!p.dead&&overlaps(box(p),box(o)));
            if(gun){w.remove(gun);o.hasGun=true;}
        }
        const ahead=o.x+(o.facing<0?-16:32);
        if(!(h.y>o.y&&Math.abs(h.x-o.x-8)<64)&&
            (m.point(ahead,o.y)||h.y<=o.y+16&&!m.point(ahead,o.y+16))&&c.bottom&&!c.top)o.vy=-F(7+roll(2));
        if(!c.bottom&&h.y>o.y+8)o.vx=o.facing*384;
        if(h.dead)o.status=1;
    }
    if((o.status===4||o.status===1)&&(!h.dead&&dist<64&&h.y-o.y-8<16||Math.abs(h.x-o.x-8)<4))o.status=2;
    o.vx=slow(o.vx,F(0.1),128);
}
module.exports={has,foe,init,step,hit,die,touch,contactRank,resolveContacts,direction,boxDelta,boxDistance,closeBox};
