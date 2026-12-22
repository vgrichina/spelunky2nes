// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Mines mod: 30 Hz world around the fixed-point motion reference.
const H=require('./hero');
const C=require('./creatures');
const {SOLID,BREAKABLE,LADDER,TOP,WEB,LETHAL,createMap,fixtureMap,overlaps}=require('./hero-map');
const {KIND,kindFlags,kinds}=require('../compiler/kinds');
const {things}=require('../compiler/things');
const {generate}=require('./gen');
const {A,B,SELECT,START,UP,DOWN}=H.PAD;
const F=H.math.scalar, pixels=v=>Math.round(v/256);
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const near=(a,b,x,y=x)=>Math.abs(a.x-b.x)<=x&&Math.abs(a.y-b.y)<=y;
const values={goldBar:500,goldBars:1000,goldNugget:500,goldChunk:100,
    emerald:200,sapphire:400,ruby:400,emeraldBig:800,sapphireBig:1200,rubyBig:1600};
const supplies={bombBag:['bombs',3],bombBox:['bombs',12],ropePile:['ropes',3]};
// Pixel bounds measured from the supplied ten explosion PNG frames.
const explosionBounds=[[-13,-12,25,24],[-19,-19,38,38],[-19,-21,39,41],[-24,-21,48,43],
    [-17,-15,34,28],[-19,-19,38,40],[-22,-21,42,40],[-22,-16,43,33],[-16,-19,32,35],[-12,-22,26,40]];
const gem=['emerald','sapphire','ruby'];
const crateOdds=[[500,'jetpack'],[200,'capePickup'],[100,'shotgun'],[100,'mattock'],
    [100,'teleporter'],[90,'gloves'],[90,'spectacles'],[80,'webCannon'],[80,'pistol'],
    [80,'mitt'],[60,'paste'],[60,'springShoes'],[60,'spikeShoes'],[60,'machete'],
    [40,'bombBox'],[40,'bow'],[20,'compass'],[10,'paraPickup'],[2,'ropePile']];
const collectible=o=>!o.cost&&(o.value>0||supplies[o.type]);
const prices={bombBag:2500,bombBox:10000,ropePile:2500,webCannon:2000,pistol:5000,
    shotgun:15000,machete:7000,mattock:8000,teleporter:10000,gloves:8000,
    springShoes:5000,compass:3000,jetpack:20000,bow:1000,spectacles:3000,
    mitt:5000,capePickup:12000,spikeShoes:5000,paraPickup:3000,paste:3000};
function rng(seed,level){
    let x=(seed^(level*0x9e37))&65535,w=(seed>>>16)&65535;
    if(!x)x=1;
    return n=>{x=(x^(x<<7))&65535;x^=x>>>9;x=(x^(x<<8))&65535;
        w=(w+0x6487)&65535;return Math.floor(((x+w)&65535)*n/65536);};
}
function fixtureLevel(){
    const m=fixtureMap(),{cols,rows}=m,kind=new Uint8Array(cols*rows);
    for(let i=0;i<kind.length;i++){
        const f=m.cellFlags[i];
        kind[i]=f&SOLID?(f&BREAKABLE?KIND.brick:KIND.border):
            f&TOP?KIND.ladderTop:f&LADDER?KIND.ladder:f&WEB?KIND.web:KIND.empty;
    }
    const put=(c,r,k)=>kind[r*cols+c]=k;
    put(2,9,KIND.entrance);put(9,9,KIND.pushBlock);put(23,8,KIND.arrowLeft);
    put(19,13,KIND.spikes);put(34,24,KIND.spikes);put(5,28,KIND.exit);
    const entries=[['goldBar',3,9],['rock',4,9],['jar',6,9],['crate',7,9],
        ['chest',10,9],['goldBars',8,5],['goldIdol',18,8],['giantTikiHead',18,5],
        ['goldNugget',22,13],['crate',23,13],['goldBar',24,24]];
    const bytes=[];
    for(const [name,c,r] of entries)bytes.push(things.find(t=>t.name===name).id,c,r,0);
    bytes.push(0);
    return {cols,rows,kind,look:new Uint8Array(kind.length),things:Uint8Array.from(bytes)};
}
function bounds(o){
    return {x:o.x+(o.ox??-o.half),y:o.y+(o.oy??-o.top),w:o.w??o.half*2,h:o.h??o.top+(o.bottom??8)};
}
function createWorld(level=1,seed=1,options={}){
    const data=options.map||(options.fixture?fixtureLevel():generate(seed,level,options.state)),kind=data.kind.slice(),look=data.look.slice();
    const {cols,rows}=data,map=createMap(cols,rows,Uint8Array.from(kind,k=>kindFlags[k]));
    const objects=[],roll=rng(seed,level);
    // Advance through generation rolls so gameplay continues the same random stream.
    for(let i=0;i<(data.rolls||0);i++)roll(1);
    let nextId=1,previousPad=0;
    const world={level,seed,cols,rows,kind,look,map,objects,time:0,bombs:4,ropes:4,money:0,
        held:null,mode:0,paused:false,thiefLevel:data.state?.thiefLevel||0,murderer:!!data.state?.murderer,
        rescued:0,bet:0,ghostExists:false,ghostWarning:false,KIND,path:data.path||[],roll,exited:false,viewX:0,viewY:0,changes:[],equipment:{},fixture:!!options.fixture,flags:data.flags||{},state:data.state,tiles:data.tiles||[]};
    function spawn(type,x,y,props={}){
        const heavy=['goldIdol','chest','crate','damsel'].includes(type);
        const item={id:nextId++,type,x,y,vx:0,vy:0,half:heavy?7:4,top:heavy?8:4,bottom:heavy?8:4,
            heavy,held:false,dead:false,value:values[type]||0,age:0,safe:0,hp:1,...C.init(type,roll,props),...props};
        if(C.has(type))item.static=false;
        if(type==='dice'){item.die=props.die??(props.extra||1+roll(6));item.heavy=true;}
        if(type==='goldIdol'){item.half=item.top=item.bottom=4;item.trigger=true;}
        if(type==='jar'){item.half=6;item.top=item.bottom=6;}
        if(type==='boulder'){item.half=14;item.top=item.bottom=16;}
        objects.push(item);return item;
    }
    function setKind(c,r,k){
        if(c<0||c>=cols||r<0||r>=rows)return;
        const i=r*cols+c;if(kind[i]===k)return;
        kind[i]=k;map.cellFlags[i]=kindFlags[k];look[i]=0;
        world.changes.push(i);
    }
    function remove(o){o.dead=true;if(world.held===o)world.held=null;}
    const position=k=>{
        const i=kind.indexOf(k);return i<0?null:{x:(i%cols)*16+8,y:((i/cols)|0)*16+8};
    };
    world.entrance=data.start?{x:data.start.col*16+8,y:data.start.row*16+8}:position(KIND.entrance)||{x:40,y:152};
    world.exit=data.end?{x:data.end.col*16+8,y:data.end.row*16+8}:position(KIND.exit);
    const h=world.hero=H.createHero(world.entrance.x,world.entrance.y);
    for(let i=0;i<kind.length;i++){
        const k=kind[i],c=i%cols,r=(i/cols)|0;
        if(k===KIND.pushBlock){
            const o=spawn('pushBlock',c*16,r*16,{ox:0,oy:0,w:16,h:16,movable:true});
            map.blocks.push(o);setKind(c,r,KIND.empty);
        }else if(k===KIND.arrowLeft||k===KIND.arrowRight){
            spawn('arrowTrap',c*16,r*16,{ox:0,oy:0,w:16,h:16,c,r,facing:k===KIND.arrowLeft?-1:1,fired:false,static:true});
        }
    }
    for(let i=0;i<data.things.length&&data.things[i];i+=4){
        const t=things[data.things[i]];
        if(!t)throw Error('Unknown thing '+data.things[i]);
        const type=t.object.slice(1).replace(/^./,x=>x.toLowerCase());
        spawn(type,data.things[i+1]*16+t.dx,data.things[i+2]*16+t.dy,
            {extra:data.things[i+3],category:t.category,static:t.category==='decoration'});
        const o=objects[objects.length-1];
        if(o.extra===1&&(prices[o.type]||o.type==='damsel')){o.cost=o.type==='damsel'?3*kissPrice():prices[o.type];o.forSale=true;}
        if(o.extra===2&&t.category==='item'){o.prize=true;o.cost=prices[o.type]||5000;o.forSale=true;}
    }
    world.changes.length=0;
    function awake(o,margin=16){
        return o.x>=world.viewX-margin&&o.x<world.viewX+320+margin&&
            o.y>=world.viewY-margin&&o.y<world.viewY+240+margin;
    }
    function camera(){
        const x=world.viewX,y=world.viewY;
        world.viewX=clamp(h.x<x+128?h.x-128:h.x>x+192?h.x-192:x,0,Math.max(0,cols*16-320));
        world.viewY=clamp(h.y<y+96?h.y-96:h.y>y+144?h.y-144:y,0,Math.max(0,rows*16-240));
        const maxX=Math.max(0,cols*16-256),maxY=Math.max(0,rows*16-207);
        world.displayX=world.viewX===0?clamp(h.x-128,0,32):world.viewX===cols*16-320?
            clamp(h.x-128,world.viewX+32,maxX):clamp(world.viewX+32,0,maxX);
        world.displayY=world.viewY===0?clamp(h.y-104,0,24):world.viewY===rows*16-240?
            clamp(h.y-104,world.viewY+24,maxY):clamp(world.viewY+24,0,maxY);
    }
    function moveItem(o,bounce=0.5,friction=0.3){
        // oItem.gml:125-165, oTreasure.gml:26-65.
        const r=bounds(o);
        const dx=H.math.clockPixels(o.vx,world.time),dy=H.math.clockPixels(o.vy,world.time);
        o.x+=Math.sign(dx)*H.gap(map,r.x,r.y,r.w,r.h,'x',dx,SOLID,o).distance;
        const a=bounds(o);
        o.y+=Math.sign(dy)*H.gap(map,a.x,a.y,a.w,a.h,'y',dy,SOLID,o).distance;
        const b=bounds(o);
        const ground=map.hit(b.x,b.y+b.h,b.w,1,SOLID,o);
        const top=map.hit(b.x,b.y-1,b.w,1,SOLID,o);
        const side=map.hit(b.x-1,b.y,1,b.h,SOLID,o)||map.hit(b.x+b.w,b.y,1,b.h,SOLID,o);
        if(!ground)o.vy=Math.min(o.vy+F(0.6),F(8));
        if(side&&o.vx)o.vx=Math.round(-o.vx*0.5);
        if(top&&o.vy<0)o.vy=Math.round(-o.vy*0.8);
        if(ground){
            o.vy=o.vy>256?Math.round(-o.vy*bounce):0;
            o.vx=Math.abs(o.vx)<F(0.1)?0:Math.round(o.vx*friction);
        }
        return {ground,top,side};
    }
    function spawnLoot(type,x,y,vx=0,vy=0){
        return spawn(type,x,y,{vx:F(vx),vy:F(vy),category:values[type]?'treasure':'item'});
    }
    function scatter(type,o){return spawnLoot(type,o.x,o.y,roll(4)-roll(4),-2);}
    function openChest(o){
        if(o.open)return;
        o.open=true;
        // oPlayer1.gml:832-878.
        if(roll(12)===0&&level>0){scatter('bomb',o).fuse=40;return;}
        const n=3+roll(2);
        for(let i=0;i<n;i++)scatter(gem[roll(3)],o);
        if(roll(4)===0)scatter(gem[roll(3)]+'Big',o);
    }
    function openCrate(o){
        // oPlayer1.gml:883-917: ordered conditional draws.
        const type=o.extra&&things[o.extra]?things[o.extra].object.slice(1).replace(/^./,x=>x.toLowerCase()):
            crateOdds.find(([n])=>roll(n)===0)?.[1]||'bombBag';
        spawnLoot(type,o.x,o.y);remove(o);
    }
    function breakJar(o){
        if(o.dead)return;
        // oJar.gml:241-247, the no-rubble rolls.
        const drops=[[3,'goldChunk'],[6,'goldNugget'],[12,'emeraldBig'],[12,'sapphireBig'],
            [12,'rubyBig'],[6,'spider'],[12,'snake']];
        const type=drops.find(([n])=>roll(n)===0)?.[1];
        if(type)scatter(type,o);
        remove(o);
    }
    function detonate(o){
        remove(o);spawn('explosion',o.x,o.y,{static:true,frame:0,hit:new Set(),half:12,top:12,bottom:12});
    }
    function damage(o,amount,source='whip',x=h.x){
        if(o.type==='jar')breakJar(o);
        else if(o.type==='crate')openCrate(o);
        else if(o.type==='chest')openChest(o);
        else if(C.has(o.type))C.hit(o,world,amount,source,x);
    }
    function breakCell(c,r){
        const i=r*cols+c;
        if(!(map.flags(c,r)&BREAKABLE))return;
        for(const o of objects){
            if(o.type==='arrowTrap'&&o.c===c&&o.r===r&&!o.dead){
                if(!o.fired)spawnLoot('arrow',o.x+8,o.y+8);
                remove(o);
            }
        }
        setKind(c,r,KIND.empty);
        if(kind[i-cols]===KIND.spikes)setKind(c,r-1,KIND.empty);
    }
    function blast(o){
        // oExplosion.gml:110-143, expanding frame bounds (25x24 to 48x43).
        const [dx,dy,w,ht]=explosionBounds[o.frame];
        const b={x:o.x+dx,y:o.y+dy,w,h:ht};
        if(awake(o)){
            for(let r=b.y>>4;r<=(b.y+b.h-1)>>4;r++)for(let c=b.x>>4;c<=(b.x+b.w-1)>>4;c++){
                if(c<0||c>=cols||r<0||r>=rows)continue;
                if(map.flags(c,r)&WEB)setKind(c,r,KIND.empty);
                breakCell(c,r);
            }
        }
        for(const p of objects.slice()){
            if(p===o||p.dead||o.hit.has(p.id)||!overlaps(bounds(p),b))continue;
            o.hit.add(p.id);
            if(p.type==='bomb'&&p.fuse!==undefined)p.fuse=Math.min(p.fuse,4+roll(5));
            else if(p.type==='pushBlock'||p.type==='boulder')remove(p);
            else if(p.type==='jar'||p.type==='crate'||p.type==='chest'||C.has(p.type))damage(p,p.type==='damsel'?100:30,'bomb',o.x);
            else if(!p.static){p.vx=F((p.x<o.x?-1:1)*(4+roll(3)));p.vy=F(-6);}
        }
        if(!o.hit.has(0)&&overlaps(bounds(h),b)){
            o.hit.add(0);h.invincible=0;H.hurt(h,10,(h.x<o.x?-1:1)*(4+roll(3)),-6,100);
        }
        if(++o.frame>=10)remove(o);
    }
    function triggerIdol(o){
        if(!o.trigger)return;
        o.trigger=false;
        const heads=objects.filter(p=>p.type==='giantTikiHead'&&!p.dead);
        heads.sort((a,b)=>Math.abs(a.x-o.x)+Math.abs(a.y-o.y+64)-Math.abs(b.x-o.x)-Math.abs(b.y-o.y+64));
        if(heads[0])heads[0].timer=100;
        else spawn('boulder',o.x,o.y-64,{vx:F(h.x<o.x?-4.5:4.5)});
    }
    function drop(vx,vy){
        const o=world.held;if(!o)return;
        o.held=false;o.static=false;o.vx=vx;o.vy=vy;world.held=null;
    }
    function throwHeld(pad){
        const o=world.held;
        let vx=h.vx+F(h.facing*(o.heavy?4:8)),vy=F(o.heavy?-2:-3);
        if(pad&UP)vy=F(o.heavy?-4:-9);
        if(pad&DOWN){
            if(H.ground(h)){o.y-=2;vx=Math.round(vx*0.6);vy=F(0.5);}else vy=F(3);
        }
        if(map.point(h.x+h.facing*8,h.y))o.x-=h.facing*8;
        o.safe=10;if(o.type==='damsel'){o.status=2;o.counter=120;o.y-=4;}drop(vx,vy);
    }
    function useBomb(pad){
        if(world.bombs<1||h.whipping)return;
        let vx=h.vx+F(h.facing*8),vy=F(pad&UP?-9:-3);
        if(pad&DOWN){vy=F(3);if(H.ground(h))vx=Math.round(vx*0.1);}
        spawn('bomb',h.x,h.y,{vx,vy,fuse:120,safe:10});world.bombs--;
    }
    function deployRope(o){
        const grid=Math.round(o.x/16)*16;
        let x=grid+(o.x<=grid?8:-8);
        if(map.point(x,o.y))x=grid+(o.x<=grid?-8:8);
        if(map.point(x,o.y)){remove(o);return;}
        o.x=x;o.vx=o.vy=0;o.type='ropeEnd';o.count=0;
        spawn('ropeTop',x,o.y,{static:true});
    }
    function useRope(pad){
        if(world.ropes<1||h.whipping)return;
        if(!(pad&DOWN)&&map.point(h.x,h.y-9))return;
        const o=spawn('ropeThrow',h.x+(pad&DOWN?h.facing*16:0),h.y,{vy:F(-12)});
        if(pad&DOWN){deployRope(o);if(o.dead)return;}
        world.ropes--;
    }
    function attack(pad,pressed){
        if(h.dead||h.stunned)return;
        if((pressed&SELECT)&&!(pad&(A|B))){if(!pay())world.mode=(world.mode+1)%3;}
        if((pad&SELECT)&&(pressed&A)){useRope(pad);return;}
        if((pad&SELECT)&&(pressed&B)){useBomb(pad);return;}
        if(!(pressed&B))return;
        if(world.mode===1){useBomb(pad);return;}
        if(world.mode===2){useRope(pad);return;}
        if(pad&UP){
            const o=objects.find(o=>!o.dead&&near(o,h,12)&&((o.type==='chest'&&!o.open)||o.type==='crate'));
            if(o){if(o.type==='chest')openChest(o);else openCrate(o);return;}
        }
        if(pad&DOWN){
            if(world.held){throwHeld(pad);return;}
            const candidates=objects.filter(o=>!o.dead&&!o.held&&o.category!=='decoration'&&
                !collectible(o)&&o.type!=='explosion'&&o.type!=='arrowTrap'&&o.type!=='pushBlock'&&
                o.type!=='ropeTop'&&o.type!=='boulder'&&(!C.has(o.type)||o.type==='damsel'&&o.status!==4||o.status>=98)&&!o.static&&near(o,h,12,10)&&
                !map.point(o.x,o.y));
            candidates.sort((a,b)=>Math.abs(a.x-h.x)+Math.abs(a.y-h.y)-Math.abs(b.x-h.x)-Math.abs(b.y-h.y));
            const o=candidates[0];
            if(o){world.held=o;o.held=true;o.static=false;if(o.type==='goldIdol')triggerIdol(o);
                if(!o.cost&&supplies[o.type])acquire(o);}
            return;
        }
        if(world.held){throwHeld(pad);return;}
        if(!h.whipping&&h.state!==H.STATE.DUCKTOHANG){
            h.whipping=true;h.whipTimer=11;world.whipHit=new Set();
        }
    }
    function whip(){
        if(!h.whipping)return;
        const frame=11-h.whipTimer;
        const side=frame<2?-h.facing:frame>4?h.facing:0;
        if(side){
            const b={x:h.x+side*16-8,y:h.y-3,w:16,h:6};
            for(const p of objects){
                if(p.dead||world.whipHit.has(p.id)||!overlaps(bounds(p),b))continue;
                world.whipHit.add(p.id);damage(p,1);
                if(p.type==='bomb')p.vx=F(side*3);
            }
        }
        if(--h.whipTimer===0)h.whipping=false;
    }
    function arrowTrap(o){
        if(o.fired)return;
        const x=o.x+(o.facing>0?16:-1),y=o.y+8;
        const gap=H.gap(map,x,y,1,1,'x',o.facing*95).distance+1;
        const beam={x:o.facing>0?x:x-gap+1,y:o.y,w:gap,h:16};
        const trigger=[h,...objects].some(p=>p!==o&&!p.dead&&(p.vx||p.vy)&&overlaps(bounds(p),beam));
        if(trigger){
            o.fired=true;spawn('arrow',o.x+(o.facing>0?18:-2),o.y+4,{vx:F(o.facing*8)});
        }
    }
    function kissPrice(){return 10000+5000*(level-2);}
    function shopAt(x,y){
        const c=clamp(((x-16)/160)|0,0,3),r=clamp(((y-16)/128)|0,0,3);
        const p=world.path[r]?.[c];return p===4||p===5;
    }
    function nearestKeeper(o){
        return objects.filter(p=>p.type==='shopkeeper'&&!p.dead&&!p.deadBody)
            .sort((a,b)=>Math.abs(a.x-o.x)+Math.abs(a.y-o.y)-Math.abs(b.x-o.x)-Math.abs(b.y-o.y))[0];
    }
    function anger(o){
        const keeper=o.type==='shopkeeper'?o:nearestKeeper(o);
        if(keeper&&!keeper.angered&&!keeper.deadBody){
            keeper.status=2;keeper.angered=true;world.thiefLevel+=world.thiefLevel?3:2;
            for(const p of objects){p.cost=0;p.forSale=false;}
        }
    }
    function acquire(o){
        o.cost=0;o.forSale=false;
        if(supplies[o.type]){const [name,n]=supplies[o.type];world[name]=Math.min(99,world[name]+n);remove(o);}
        else if(['gloves','mitt','springShoes','spectacles','compass','spikeShoes','jetpack','capePickup','paraPickup','paste'].includes(o.type)){
            world.equipment[o.type]=true;remove(o);
        }
    }
    function pay(){
        if(!shopAt(h.x,h.y)||world.thiefLevel||world.murderer)return false;
        const keeper=nearestKeeper(h);if(!keeper)return false;
        if(world.held?.cost){
            const o=world.held;
            if(o.cost>world.money)drop(0,0);
            else{world.money-=o.cost;acquire(o);}
            return true;
        }
        if(keeper.style===6){
            const bet=1000+level*500;
            if(!world.bet&&world.money>=bet){world.money-=bet;world.bet=bet;}
            return true;
        }
        if(keeper.style===7){
            const damsel=objects.find(o=>o.type==='damsel'&&o.forSale&&!o.held&&near(o,h,16));
            if(damsel&&world.money>=kissPrice()){
                world.money-=kissPrice();h.hp=Math.min(99,h.hp+1);damsel.status=6;damsel.counter=20;
            }
            return true;
        }
        return false;
    }
    function shopRules(){
        for(const o of objects){
            if(o.dead)continue;
            if((o.cost||o.type==='dice')&&!shopAt(o.x,o.y)){
                const unpaid=o.cost;anger(o);if(unpaid)acquire(o);
            }
            if(o.type==='bomb'&&o.fuse!==undefined&&shopAt(o.x,o.y)){
                const keeper=nearestKeeper(o);if(keeper&&C.closeBox(o,keeper,96))anger(o);
            }
        }
        if(world.bet){
            const dice=objects.filter(o=>o.type==='dice'&&!o.dead);
            if(dice.length===2&&dice.every(o=>o.rolled)){
                const total=dice[0].die+dice[1].die;
                if(total>7)world.money+=world.bet*2;
                else if(total===7){
                    const prize=objects.find(o=>o.prize&&!o.dead);
                    if(prize){prize.prize=false;prize.cost=0;prize.forSale=false;
                        spawn(['jetpack','mattock','shotgun','bombBox'][roll(4)],prize.x,prize.y,{prize:true,cost:5000,forSale:true});}
                }
                world.bet=0;dice.forEach(o=>{o.rolled=false;});
            }
        }
    }
    function stepObject(o){
        if(o.dead)return;
        o.age++;if(o.safe>0)o.safe--;
        if(o.type==='explosion'){blast(o);return;}
        if(o.type==='bomb'&&o.fuse!==undefined&&--o.fuse<=0){detonate(o);return;}
        if(C.has(o.type)){C.step(o,world);return;}
        if(o.held){
            o.x=h.x+h.facing*4;o.y=h.y+(o.heavy?0:2)+(h.state===H.STATE.DUCKING?2:0);o.vx=o.vy=0;return;
        }
        if(o.type==='giantTikiHead'&&o.timer!==undefined&&--o.timer===0){spawn('boulder',o.x,o.y);return;}
        if(o.type==='arrowTrap'){arrowTrap(o);return;}
        if(o.type==='ropeEnd'){
            o.y+=8;
            if(++o.count>16||map.point(o.x,o.y+4)){remove(o);return;}
            const rope=spawn('rope',o.x-8,o.y,{static:true});
            map.ropes.push({x:o.x-2,y:o.y-4,w:4,h:8,object:rope});
            return;
        }
        if(o.static||(!awake(o)&&o.type!=='ropeThrow'))return;
        if(o.type==='ropeThrow'){
            moveItem(o);
            if(o.vy>=0)deployRope(o);
            return;
        }
        if(o.type==='pushBlock'){
            const fall=H.gap(map,o.x,o.y,16,16,'y',Math.max(1,pixels(o.vy)),SOLID,o).distance;
            o.y+=fall;o.vy=fall?Math.min(F(8),o.vy+F(0.6)):0;
            return;
        }
        if(o.type==='boulder'){
            const b=bounds(o),d=Math.sign(o.vx);
            if(d)for(let r=b.y>>4;r<=(b.y+b.h-1)>>4;r++){
                const c=(o.x+d*16+pixels(o.vx))>>4;
                breakCell(c,r);
            }
            const c=moveItem(o,0.3,0.99);
            if(c.ground&&!o.bounced){o.vx=F(h.x<o.x?-4.5:4.5);o.bounced=true;}
            if(near(o,h,20,20)&&Math.abs(o.vx)>F(1)){h.invincible=0;H.hurt(h,99,0,-3,100);}
            return;
        }
        const speed=Math.max(Math.abs(o.vx),Math.abs(o.vy));
        const contact=moveItem(o);
        if(o.type==='dice'){
            if(Math.abs(o.vx)>F(1)||Math.abs(o.vy)>F(1)){o.die=1+roll(6);if(world.bet)o.rolling=true;}
            if(o.rolling&&!o.vy&&contact.ground){if(o.rolled)anger(o);o.rolled=true;o.rolling=false;}
        }
        if(speed>F(2)&&!o.dead&&!o.held){
            for(const p of objects)if(p!==o&&!p.dead&&C.has(p.type)&&p.category==='creature'&&overlaps(bounds(o),bounds(p))){
                C.hit(p,world,1,'projectile',o.x);o.vx=Math.round(o.vx*0.3);break;
            }
        }
        if(o.type==='jar'&&speed>F(3)&&(contact.side||contact.top||contact.ground))breakJar(o);
        if(o.type==='arrow'&&contact.side&&speed>F(6)){o.vx=o.vy=0;o.stuck=true;o.static=true;}
        if(collectible(o)&&near(o,h,9,10)&&!h.dead){
            if(o.value)world.money+=o.value*(((level-1)>>2)+1);
            else{const [name,n]=supplies[o.type];world[name]=Math.min(99,world[name]+n);}
            remove(o);
        }
        if(!o.safe&&near(o,h,9,8)&&((o.type==='arrow'&&speed>F(3))||(o.type==='rock'&&speed>F(4)))){
            H.hurt(h,2,pixels(o.vx),-4,20);if(o.type==='arrow')remove(o);
        }
    }
    world.step=function(pad=0){
        const pressed=pad&~previousPad;previousPad=pad;
        if(pressed&START)world.paused=!world.paused;
        if(world.paused||world.exited)return world;
        world.time++;world.changes.length=0;
        if(level>1&&!h.dead&&!world.equipment.crown){
            if(world.time>3600)world.ghostWarning=true;
            if(world.time>4500&&!world.ghostExists){
                spawn('ghost',h.x>cols*8?world.viewX+328:world.viewX-32,world.viewY+120);world.ghostExists=true;
            }
        }
        let motion=pad;
        if(pad&SELECT)motion&=~(A|B);
        H.step(h,map,motion);camera();
        if((h.stunned||h.dead||h.state===H.STATE.DUCKTOHANG)&&world.held)drop(h.facing*256,F(-4));
        attack(pad,pressed);whip();
        for(const o of objects.slice())stepObject(o);
        shopRules();
        for(let i=0;i<kind.length;i++)if(kind[i]===KIND.web&&!(map.cellFlags[i]&WEB))setKind(i%cols,(i/cols)|0,KIND.empty);
        if(!h.dead&&h.vy>0&&(h.fallTimer>4||h.stunned)&&map.hit(h.x-4,h.y-4,8,12,LETHAL)){
            h.invincible=0;H.hurt(h,99,0,0,100);
        }
        if(!h.dead&&(pressed&UP)&&world.exit&&near(h,world.exit,8,10)){
            if(world.held?.type==='goldIdol'){world.money+=5000;remove(world.held);}
            if(world.held?.type==='damsel'&&world.held.hp>0){world.rescued++;remove(world.held);}
            h.hp=Math.min(99,h.hp+world.rescued);
            world.exited=true;
        }
        for(let i=objects.length-1;i>=0;i--)if(objects[i].dead)objects.splice(i,1);
        map.blocks=map.blocks.filter(o=>!o.dead);map.ropes=map.ropes.filter(o=>!o.object?.dead);
        return world;
    };
    Object.assign(world,{spawn,setKind,breakCell,detonate,openChest,openCrate,breakJar,drop,camera,
        remove,damage,anger,shopAt,pay});
    camera();
    return world;
}
module.exports={createWorld,fixtureLevel,rng,bounds,PAD:H.PAD,STATE:H.STATE};
