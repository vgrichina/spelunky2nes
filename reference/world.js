// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Mines mod: 30 Hz world around the fixed-point motion reference.
const H=require('./hero');
const C=require('./creatures');
const {SOLID,BREAKABLE,LADDER,TOP,WEB,LETHAL,WATER,extraOf,createMap,fixtureMap,overlaps}=require('./hero-map');
const {KIND,kindFlags,kindLiquid,kinds}=require('../compiler/kinds');
const kindExtra=kinds.map(k=>extraOf(k.object)|(kindLiquid[k.id]===1?WATER:0));   // water also behind walls: he can swim up under them
const {things}=require('../compiler/things');
const {generate}=require('./gen');
const {A,B,SELECT,START,UP,DOWN}=H.PAD;
const F=H.math.scalar, pixels=v=>Math.round(v/256);
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const near=(a,b,x,y=x)=>Math.abs(a.x-b.x)<=x&&Math.abs(a.y-b.y)<=y;
const TREASURE=new Set(['goldBar','goldBars','goldChunk','goldNugget','emerald','emeraldBig','sapphire','sapphireBig','ruby','rubyBig','diamond']);
const values={goldBar:500,goldBars:1000,goldNugget:500,goldChunk:100,
    emerald:200,sapphire:400,ruby:400,emeraldBig:800,sapphireBig:1200,rubyBig:1600,diamond:5000};
const supplies={bombBag:['bombs',3],bombBox:['bombs',12],ropePile:['ropes',3]};
// H8a2: three increasing hit bounds drawn from the measured frame bounds.
// The last is the envelope of all ten frames. Animation remains ten frames.
const explosionBounds=[[-13,-12,25,24],[-19,-19,38,38],[-24,-22,48,44]];
const gem=['emerald','sapphire','ruby'];
const crateOdds=[[500,'jetpack'],[200,'capePickup'],[100,'shotgun'],[100,'mattock'],
    [100,'teleporter'],[90,'gloves'],[90,'spectacles'],[80,'webCannon'],[80,'pistol'],
    [80,'mitt'],[60,'paste'],[60,'springShoes'],[60,'spikeShoes'],[60,'machete'],
    [40,'bombBox'],[40,'bow'],[20,'compass'],[10,'paraPickup'],[2,'ropePile']];
const highEndOdds=[[40,'jetpack'],[25,'capePickup'],[20,'shotgun'],[10,'gloves'],
    [10,'teleporter'],[8,'mattock'],[8,'paste'],[8,'springShoes'],[8,'spikeShoes'],
    [8,'compass'],[8,'pistol'],[8,'machete']];
const gearTypes=new Set(['gloves','mitt','springShoes','spectacles','compass','spikeShoes',
    'jetpack','capePickup','paraPickup','paste','udjatEye','kapala','ankh','crown']);
const weaponTypes=new Set(['machete','mattock','pistol','shotgun','webCannon','bow','teleporter']);
// Boxes of the blades from his middle when they are at his right side, one for each picture: sMachetePreL, sSlashRight, sMattockPreL, sMattockHitR.
// oSlash shows its three pictures twice; oMattockHit holds each for two steps (image_speed 0.5).
const blades={machete:{steps:11,back:[8,-8,7,9],front:[[-10,-20,17,8],[-7,-19,22,8],[10,-16,9,20]],at:n=>n%3},
    mattock:{steps:12,back:[8,-8,11,12],front:[[8,-6,11,12],[8,-5,11,12],[8,-4,11,12]],at:n=>(n>>1)%3}};
// Not an oItem, or gone before a web ball could touch it.
// oArrowTrapTest.gml asks for oMoveableSolid (push and ice blocks) and oBoulder. These are oMovingSolid only, and a look has no parent.
const noTrigger=new Set(['sight','stoneDoor','stoneDoorLow','ceilingTrap','smashTrap','smashTrapLit']);
const noWebStop=new Set(['explosion','rope','ropeEnd','ropeTop','ropeThrow','pushBlock','arrowTrap','blood','ball','boulder']);
// These brick kinds resolve the solid hit before oJar and oSkull meet the bullet.
const bulletBricks=new Set([KIND.brick,KIND.shopBrick,KIND.brickWet,KIND.rubyBrick]);
const collectible=o=>!o.cost&&(o.value>0||supplies[o.type]);
// Lift of what he carries over the middle of the hero: oItem.gml:82-95, oDice.gml:39-48; light things hang 2 lower.
const lift=o=>o.type==='jar'||o.type==='skull'?0:!o.heavy?-2:o.type==='dice'?2:['goldIdol','lampItem','lampRedItem','damsel'].includes(o.type)?0:4;
// What the shop has said last, for the text on the screen: scrShopkeeperAnger, oPlayer1.gml:1645-1735, oShopkeeper.gml:228-277.
const SAY={noMoney:1,bet:2,oneBet:3,needBet:4,kiss:5,needKiss:6,seven:7,won:8,lost:9,thief:10,vandal:11,terrorist:12,noArrows:13,
    // Kali, oSacAltarLeft.gml:21-24, oEnemy.gml:203-207 and the second line of scrGetFavorMsg.gml: 16 and up say how she takes the sacrifice
    defiled:14,veryAngry:15,angry:16,forgiven:17,pleased:18,happy:19,gift:20,veryHappy:21,satchel:22,invigorated:23,ecstatic:24,idolSold:25};
const prices={bombBag:2500,bombBox:10000,ropePile:2500,webCannon:2000,pistol:5000,
    shotgun:15000,machete:7000,mattock:8000,teleporter:10000,gloves:8000,
    springShoes:5000,compass:3000,jetpack:20000,bow:1000,spectacles:8000,
    mitt:4000,capePickup:12000,spikeShoes:4000,paraPickup:2000,paste:3000};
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
    if(level>4)require('./area-olmec').install(C);
    const data=options.map||(options.fixture?fixtureLevel():generate(seed,level,options.state||options.progress)),kind=data.kind.slice(),look=data.look.slice();
    const {cols,rows}=data,map=createMap(cols,rows,Uint8Array.from(kind,k=>kindFlags[k]),Uint8Array.from(kind,k=>kindExtra[k]));
    if(level>=9&&level<=12&&rows===38)map.collisionRows=40;
    const objects=[],roll=rng(seed,level);
    // Advance through generation rolls so gameplay continues the same random stream.
    for(let i=0;i<(data.rolls||0);i++)roll(1);
    let nextId=1,previousPad=options.pad??0,selecting=false,chosenBlast,debrisBudget=2;
    const debris=[];
    // Deployed rope parts share one live slot. Dead records normally retain
    // their slots until the end of the step; detonation reuses the bomb slot.
    const freeSlot=()=>objects.filter(o=>!o.replaced&&!['rope','ropeEnd','pushBlock','arrowTrap','boulder'].includes(o.type)&&o.category!=='decoration').length<64;
    const progress=options.progress||options.state||{};
    const area=level>15?4:Math.min(4,(level-1)>>2),goldCells=new Uint8Array(kind.length);
    for(const o of data.objects||[])if(/^s(Brick|Lush|Dark|Temple)Gold(Big)?$/.test(o.sprite)){
        const i=(o.y>>4)*cols+(o.x>>4);if(i>=0&&i<goldCells.length)goldCells[i]=o.sprite.endsWith('Big')?2:1;
    }
    const world={level,seed,cols,rows,kind,look,map,objects,time:0,bombs:progress.bombs??4,ropes:progress.ropes??4,money:progress.money??0,
        held:null,mode:0,paused:false,thiefLevel:data.state?.thiefLevel??progress.thiefLevel??0,murderer:!!(data.state?.murderer??progress.murderer),
        rescued:0,bet:0,ghostExists:false,ghostWarning:false,KIND,path:data.path||[],roll,exited:false,viewX:0,viewY:0,changes:[],equipment:{...progress.equipment,...options.equipment},fixture:!!options.fixture,flags:{...data.flags},state:data.state,tiles:data.tiles||[],goldCells,
        pendingMoney:0,collectCounter:0,xmoney:0,favor:progress.favor??0,kaliGift:progress.kaliGift??0,kaliPunish:progress.kaliPunish??0,defiled:progress.kaliPunish??0,bloodLevel:progress.bloodLevel??0,
        arrows:progress.arrows??0,weaponCooldown:0,bowArmed:false,bowStrength:0,bombArrowFuse:0,
        stats:{itemsBought:0,itemsStolen:0,diceGamesPlayed:0,diceGamesWon:0,diceGamesLost:0,kissesBought:0,kills:0,damselsSaved:0,damselsKilled:0,damselsKilledTotal:0,idolsGrabbed:0,idolsConverted:0,moneyCollected:0,sacrifices:0,...progress.stats},message:'',messageTimer:0,say:0};
    Object.defineProperty(world,'waitingLoot',{get:()=>debris.map(entry=>entry.slice())});
    function spawn(type,x,y,props={}){
        const heavy=['goldIdol','chest','lockedChest','crate','flareCrate','damsel','ball','lampItem','lampRedItem'].includes(type);
        const item={id:nextId++,type,x,y,vx:0,vy:0,half:heavy?7:4,top:heavy?8:4,bottom:heavy?8:4,
            heavy,held:false,dead:false,value:values[type]||0,age:0,safe:0,hp:1,...C.init(type,roll,props),...props};
        if(C.has(type))item.static=false;
        if(type==='dice'){item.die=props.die??(props.extra||1+roll(6));item.heavy=true;item.ox=-6;item.oy=0;item.w=12;item.h=8;}
        if(['goldIdol','lampItem','lampRedItem'].includes(type)){item.half=item.top=item.bottom=4;item.trigger=true;}
        if(type==='jar'){item.half=4;item.top=item.bottom=6;}
        if(type==='chest'||type==='crate'||type==='flareCrate'){item.half=6;item.top=0;item.bottom=8;}
        if(type==='goldBars'){item.half=7;item.top=item.bottom=8;}
        if(type==='goldChunk'){item.half=item.top=item.bottom=2;}
        // setCollisionBounds of the goods: half a width, up, down. Guns, bow, machete and teleporter are 4, 4, 4
        const goods={paste:[6,2,6],bombBag:[6,2,6],bombBox:[6,2,8],springShoes:[6,6,6],spectacles:[6,6,6],capePickup:[6,6,6],spikeShoes:[6,6,6],compass:[6,6,6],paraPickup:[6,6,6],
            gloves:[6,6,8],mitt:[6,6,8],mattock:[4,6,6],jetpack:[5,5,8]}[type];
        if(goods)[item.half,item.top,item.bottom]=goods;
        if(type==='bombBox')item.heavy=true;
        if(type==='crown'||type==='ankh'){item.half=type==='crown'?6:4;item.top=6;item.bottom=8;}   // oCrown.gml, oAnkh.gml
        if(type==='fireFrogBomb'){item.half=6;item.top=4;item.bottom=8;item.heavy=true;}      // oFireFrogBomb.gml
        if(type==='ropePile'){item.half=6;item.top=item.bottom=5;}
        if(type==='lockedChest'){item.half=6;item.top=2;item.bottom=8;}
        if(type==='bow')item.new=props.new??true;
        if(type==='ball'){item.half=item.top=item.bottom=5;item.gravity=F(1);}
        if(type==='boulder'){
            item.half=14;item.top=item.bottom=16;
            item.solidRect={x:x-14,y:y-16,w:28,h:32,movable:false,ownerId:item.id};
            map.blocks.push(item.solidRect);
        }
        if(['emerald','sapphire','ruby'].includes(type)){item.half=item.top=item.bottom=2;}
        if(['emerald','sapphire','ruby','emeraldBig','sapphireBig','rubyBig','diamond'].includes(type))item.collectDelay=20;
        objects.push(item);return item;
    }
    function setKind(c,r,k){
        if(c<0||c>=cols||r<0||r>=rows)return;
        const i=r*cols+c;if(k===KIND.empty)k=C.behind?.(kind[i],world,i)??k;if(kind[i]===k)return;
        kind[i]=k;map.cellFlags[i]=kindFlags[k];map.cellExtra[i]=kindExtra[k];look[i]=0;
        world.changes.push(i);
    }
    function remove(o){o.dead=true;if(o.solidRect)o.solidRect.dead=true;if(world.held===o){world.held=null;world.bowArmed=false;world.bowStrength=0;world.bombArrowFuse=0;}}
    const position=k=>{
        const i=kind.indexOf(k);return i<0?null:{x:(i%cols)*16+8,y:((i/cols)|0)*16+8};
    };
    world.entrance=data.start?{x:data.start.col*16+8,y:data.start.row*16+8}:position(KIND.entrance)||{x:40,y:152};
    world.exit=data.end?{x:data.end.col*16+8,y:data.end.row*16+8}:position(KIND.exit);
    const h=world.hero=H.createHero(world.entrance.x,world.entrance.y);
    h.hp=progress.hp??4;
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
        const type=t.object.slice(1).replace(/^(UFO|.)/,x=>x.toLowerCase());
        const skull=type==='crystalSkull';                    // oCrystalSkull.gml: an oGoldIdol with another picture and value
        spawn(skull?'goldIdol':type,data.things[i+1]*16+t.dx,data.things[i+2]*16+t.dy,
            {extra:data.things[i+3],category:t.category,static:t.category==='decoration',...(skull?{skull:true,worth:15000*(area+1)}:{})});
        const o=objects[objects.length-1];
        if((t.category==='treasure'||t.category==='item')&&map.point(o.x,o.y))o.buried=true;
        if(o.extra===1&&(prices[o.type]||o.type==='damsel'||o.type==='ankh')){o.cost=o.type==='ankh'?50000:o.type==='damsel'?3*kissPrice():stockPrice(o.type);o.forSale=true;}
        if(o.extra===2&&t.category==='item'&&prices[o.type]){o.prize=true;o.cost=prices[o.type];o.forSale=false;}
    }
    world.changes.length=0;
    if(progress.carried){const o=spawn(progress.carried,h.x,h.y,{held:true,new:false});world.held=o;}
    if(world.kaliPunish>=2)spawn('ball',h.x,h.y);
    function collectMoney(amount,type){
        world.pendingMoney+=amount;world.collectCounter=Math.min(100,world.collectCounter+20);
        if(type)world.stats[type]=(world.stats[type]||0)+1;
    }
    const dry=(o,count,lands)=>count===1&&!lands&&o.hp<-12;     // `bloodLeft`: a dead body has only so much. In the original a count of four blows
    function blood(o,count,lands){
        if(!world.equipment.kapala)return;
        if(dry(o,count,lands))return;
        const b=bounds(o);
        for(let i=0;i<count&&objects.filter(p=>!p.dead&&p.type==='blood').length<16;i++)
            spawn('blood',b.x+(b.w>>1),b.y+(b.h>>1),{half:1,top:1,bottom:1,vx:roll(1024)-roll(1024),vy:-256-roll(512),gravity:F((1+roll(6))/10)});
    }
    function creditMoney(all=false){
        if(!all&&world.collectCounter>0){world.collectCounter--;return;}
        const amount=all?world.pendingMoney:Math.min(100,world.pendingMoney);
        world.pendingMoney-=amount;world.money+=amount;world.xmoney+=amount;world.stats.moneyCollected+=amount;
        if(all)world.collectCounter=0;
    }
    function progressState(){return {...world.state,money:world.money,bombs:world.bombs,ropes:world.ropes,
        hp:world.exited?Math.min(99,h.hp+world.rescued):h.hp,   // her heart comes in the room between, oDamselKiss.gml:35; at the exit it is commented out, oPlayer1.gml:1057
        equipment:{...world.equipment},stats:{...world.stats},favor:world.favor,kaliGift:world.kaliGift,kaliPunish:world.kaliPunish,
        bloodLevel:world.bloodLevel,thiefLevel:world.thiefLevel,murderer:world.murderer,carried:world.carried||null,
        elapsed:(progress.elapsed||0)+world.time,arrows:world.arrows};}
    Object.defineProperty(world,'score',{get:()=>({money:world.money,kills:world.stats.kills,damsels:world.stats.damselsSaved,time:(progress.elapsed||0)+world.time})});
    function awake(o,margin=16){
        return o.x>=world.viewX-margin&&o.x<world.viewX+320+margin&&
            o.y>=world.viewY-margin&&o.y<world.viewY+240+margin;
    }
    let lookWait=0;
    function camera(){
        if(area&&C.camera?.(world))return;
        const x=world.viewX,pad=h.pad;let y=world.viewY;
        // oPlayer1.gml:655-669: looking up or down
        if(!h.dead&&!h.stunned){
            if(!(pad&(UP|DOWN))||pad&(H.PAD.LEFT|H.PAD.RIGHT)||!H.ground(h)&&h.state!==H.STATE.HANGING)lookWait=0;
            else if(lookWait<=30)lookWait++;
            else y+=pad&DOWN?4:-4;
        }
        world.viewX=clamp(h.x<x+128?h.x-128:h.x>x+192?h.x-192:x,0,Math.max(0,cols*16-320));
        world.viewY=clamp(h.y<y+(world.edge||96)?h.y-(world.edge||96):h.y>y+240-(world.edge||96)?h.y-240+(world.edge||96):y,0,Math.max(0,rows*16-240));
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
        if(!ground)o.vy=Math.min(o.vy+(o.gravity??F(0.6)),F(8));
        if(side&&o.vx)o.vx=Math.round(-o.vx*0.5);
        if(top&&o.vy<0)o.vy=Math.round(-o.vy*0.8);
        if(ground){
            o.vy=o.vy>256?Math.round(-o.vy*bounce):0;
            o.vx=Math.abs(o.vx)<F(0.1)?0:Math.round(o.vx*friction);
        }
        if(o.gravity!==undefined&&(ground||top||side))o.gravity=F(0.6);
        // oItem.gml:155-210, oTreasure.gml:38-82. Partly in a wall or in the floor (let go while he ducks, or a push block came):
        // it does not move there, but comes out of it by a pixel a step. The original does this to things that only touch, too.
        if(map.hit(b.x,b.y,b.w,b.h,SOLID,o)&&!map.point(o.x,o.y)){
            const left=map.hit(b.x-1,b.y,1,b.h,SOLID,o),right=map.hit(b.x+b.w,b.y,1,b.h,SOLID,o);
            if(ground&&Math.abs(o.vy)<256&&map.hit(b.x,b.y+b.h-1,b.w,1,SOLID,o))o.y--;
            if(!!left!==!!right)o.x+=left?1:-1;
            const c=bounds(o);
            if(o.vy>=0&&map.hit(c.x,c.y-1,c.w,1,SOLID,o))o.y++;
        }
        return {ground,top,side};
    }
    function spawnLoot(type,x,y,vx=0,vy=0){
        return spawn(type,x,y,{vx:F(vx),vy:F(vy),category:values[type]?'treasure':'item'});
    }
    function queueLoot(type,x,y,vx=0,vy=0){
        debris.push([type,x,y,vx,vy]);
        flushDebris();
    }
    function flushDebris(){
        while(debrisBudget&&debris.length&&freeSlot()){debrisBudget--;spawnLoot(...debris.shift());}
    }
    function scatter(type,o){
        const vx=roll(4)-roll(4);
        if(type==='bomb'||C.has(type))return freeSlot()?spawnLoot(type,o.x,o.y,vx,-2):null;
        queueLoot(type,o.x,o.y,vx,-2);
    }
    function openChest(o){
        if(o.open)return;
        o.open=true;
        // oPlayer1.gml:832-878.
        if(roll(12)===0&&level>0){const bomb=scatter('bomb',o);if(bomb)bomb.fuse=40;return;}
        const n=3+roll(2);
        for(let i=0;i<n;i++)scatter(gem[roll(3)],o);
        if(roll(4)===0)scatter(gem[roll(3)]+'Big',o);
    }
    function openCrate(o){
        // oPlayer1.gml:883-917: ordered conditional draws.
        const type=o.extra&&things[o.extra]?things[o.extra].object.slice(1).replace(/^./,x=>x.toLowerCase()):
            crateOdds.find(([n])=>roll(n)===0)?.[1]||'bombBag';
        world.poof?.(o.x,o.y,0);
        queueLoot(type,o.x,o.y);remove(o);
    }
    function breakSkull(o,side){
        // oSkull.gml:14-28 and oBone.gml:7-10. The loop rolls its limit again after each piece.
        for(let i=0;i<1+roll(2);i++){
            roll(4);roll(4);roll(2);roll(6);
            roll(3);if(!side)roll(3);
            roll(4);
        }
        remove(o);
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
        if(o.type==='fireFrogBomb')world.blood(o,3);                                          // oFireFrogBomb.gml 15
        remove(o);o.replaced=true;spawn('explosion',o.x,o.y,{static:true,frame:0,hit:new Set(),half:12,top:12,bottom:12});
    }
    function damage(o,amount,source='whip',x=h.x){
        if(o.type==='jar')breakJar(o);
        else if(C.has(o.type))C.hit(o,world,amount,source,x);
    }
    function breakCell(c,r){
        const i=r*cols+c;
        if(!(map.flags(c,r)&BREAKABLE))return;
        if(kind[i]===KIND.sacAltarLeft||kind[i]===KIND.sacAltarRight){defileAltar();return;}
        if(kindFlags[kind[i]]&128&&kind[i]!==KIND.shopBlock){
            // oSolid destroy event; oBlock overrides without calling parent.
            for(const keeper of objects.filter(p=>p.type==='shopkeeper'&&!p.dead))anger(keeper,SAY.vandal);
        }
        for(const o of objects){
            if(o.type==='arrowTrap'&&o.c===c&&o.r===r&&!o.dead){
                if(!o.fired)queueLoot('arrow',o.x+8,o.y+8);
                remove(o);
            }
            if(!o.dead&&(o.type==='lamp'||o.type==='lampRed')&&o.x===c*16&&o.y===(r+1)*16){
                queueLoot(o.type+'Item',o.x+8,o.y+12);remove(o);
            }
        }
        world.broke?.push([c,r,kind[i]]);   // who draws the rubble wants to know
        setKind(c,r,KIND.empty);
        const gold=goldCells[i];goldCells[i]=0;
        if(gold){
            // oBrick destroy: three chunks; large gold also yields a nugget.
            for(let j=0;j<(gold===2?4:3);j++)queueLoot(j===3?'goldNugget':'goldChunk',
                c*16+8+roll(5)-roll(5),r*16+8+roll(5)-roll(5),roll(4)-roll(4),2+roll(3));
        }
        if(kind[i-cols]===KIND.spikes)setKind(c,r-1,KIND.empty);
    }
    function selectBlast(){
        const blasts=objects.filter(o=>o.type==='explosion'&&!o.dead);
        if(blasts.length<2)return blasts[0];
        const full=blasts.filter(o=>o.blastStarted).length>=8;
        let chosen;
        for(const o of blasts){
            o.blastWait=Math.min(127,(o.blastWait||0)+1);
            if((!full||o.blastStarted)&&(!chosen||o.blastWait>chosen.blastWait))chosen=o;
        }
        return chosen;
    }
    function blast(o){
        o.blastWait=0;o.blastStarted=true;
        // Terrain: one pass through the final envelope, closest row first,
        // upper row on ties and columns left to right. Four candidates per tick.
        if(!o.terrain){
            const [dx,dy,w,ht]=explosionBounds[2],rowsInBlast=[];
            for(let r=Math.max(0,(o.y+dy)>>4);r<=Math.min(rows-1,(o.y+dy+ht-1)>>4);r++)rowsInBlast.push(r);
            const centre=o.y>>4;
            rowsInBlast.sort((a,b)=>Math.abs(a-centre)-Math.abs(b-centre)||a-b);
            o.terrain=[];o.terrainCursor=0;
            for(const r of rowsInBlast)for(let c=Math.max(0,(o.x+dx)>>4);c<=Math.min(cols-1,(o.x+dx+w-1)>>4);c++)o.terrain.push([c,r]);
        }
        if(awake(o)){
            for(let i=0;i<4&&o.terrainCursor<o.terrain.length;i++){
                const [c,r]=o.terrain[o.terrainCursor++];
                if(map.flags(c,r)&WEB)setKind(c,r,KIND.empty);
                breakCell(c,r);
            }
        }
        if(o.frame%3!==0||o.frame>6){if(++o.frame>=10)remove(o);return;}
        const [dx,dy,w,ht]=explosionBounds[o.frame/3];
        const b={x:o.x+dx,y:o.y+dy,w,h:ht};
        for(const p of objects.slice()){
            if(p===o||p.dead||o.hit.has(p.id)||!overlaps(bounds(p),b))continue;
            if(p.value)continue;                                                // oExplosion.gml has no event for treasure: it stays where it is
            o.hit.add(p.id);
            if(p.type==='bomb'){
                p.fuse=4+roll(5);p.attachedId=0;
                if(p.y<o.y)p.vy=F(-2-roll(3));p.vx=F((p.x<o.x?-1:1)*(2+roll(3)));
            }
            else if(p.type==='boulder')continue;                                // below
            else if(p.type==='pushBlock')remove(p);
            else if(p.type==='jar'||C.has(p.type))damage(p,p.type==='damsel'?100:30,'bomb',o.x);
            else if(p.type==='arrow'||p.type==='skull')remove(p);
            else if(!p.static){p.vx+=F((p.x<o.x?-1:1)*(4+roll(3)));p.vy+=F(p.y<o.y?-6:6);}
            if(p.held&&world.held===p)drop(p.vx,p.vy);
        }
        const rock=objects.find(p=>p.type==='boulder'&&!p.dead);
        if(rock&&overlaps(bounds(rock),b)){                                 // oExplosion 4_521: it breaks, one rock in three times
            remove(rock);
            for(let i=0;i<3;i++)if(roll(3)===0){const x=rock.x+roll(16)-roll(16),y=rock.y+roll(16)-roll(16);if(freeSlot())spawnLoot('rock',x,y);}
        }
        if(!o.hit.has(0)&&overlaps(bounds(h),b)){
            o.hit.add(0);h.invincible=0;H.hurt(h,10,(h.x<o.x?-1:1)*(4+roll(3)),-6,100);h.lying=false;   // the hero's own step sees it, before he takes his picture
        }
        if(++o.frame>=10)remove(o);
    }
    function triggerIdol(o){
        if(!o.trigger)return;
        o.trigger=false;
        world.stats.idolsGrabbed++;
        if(area)C.idol?.(world);
        const heads=objects.filter(p=>p.type==='giantTikiHead'&&!p.dead);
        const distance=p=>(p.x-h.x)**2+(p.y-h.y+64)**2;
        heads.sort((a,b)=>distance(a)-distance(b));
        if(heads[0])heads[0].timer=101;   // alarm[0]=100: counted from the next step on, and rites() still counts in this one
    }
    function unlockChest(o){
        if(o.type!=='lockedChest'||world.held?.type!=='key')return;
        world.poof?.(o.x,o.y,-1);world.poof?.(o.x,o.y,1);
        remove(world.held);remove(o);scatter('udjatEye',o);message('Locked chest opened',100);
    }
    function drop(vx,vy){
        const o=world.held;if(!o)return;
        o.held=false;o.static=false;o.vx=vx;o.vy=vy;world.held=null;
        world.bowArmed=false;world.bowStrength=0;world.bombArrowFuse=0;
    }
    // scrPlayerIsDucking.gml asks for his picture; characterSprite.gml:164-169: from 3 pixels a step on it is the one of running, and a swing has its own.
    const ducks=()=>h.state===H.STATE.DUCKING&&Math.abs(h.vx)<F(3)&&!h.whipping;
    function throwHeld(pad){
        const o=world.held;
        let vx=h.vx+F(h.facing*(o.heavy?4:8)),vy=F(o.heavy?-2:-3);
        if(pad&UP)vy=F(o.heavy?-4:-9);
        if(pad&DOWN){
            if(H.ground(h)){o.y-=2;vx=Math.round(vx*0.6);vy=F(0.5);}else vy=F(3);
        }
        // scrUseItem:647–683. Mitt increases signed speed and flattens the arc.
        if(world.equipment.mitt&&!ducks()){
            vx+=F(vx<0?-6:6);if(!(pad&(UP|DOWN)))vy=F(-0.4);else if(pad&DOWN)vy=F(6);
            o.gravity=F(0.1);
        }else if(!(pad&DOWN)&&!world.equipment.mitt&&map.point(h.x+h.facing*8,h.y-10)){
            vy=0;vx+=F(h.facing);
        }
        if(map.point(h.x+h.facing*8,h.y))o.x-=h.facing*8;
        o.safe=10;if(o.type==='damsel'){o.status=2;o.counter=120;o.y-=4;}drop(vx,vy);
    }
    function useBomb(pad){
        if(world.bombs<1||h.whipping)return;
        // oPlayer1.gml:1403-1407, 300-318: it costs no bomb, and advanceBow takes it back while the bow is not yet drawn fully.
        if(world.bowArmed){world.bombArrowFuse||=82;return;}
        if(!freeSlot())return;
        let vx=h.vx+F(h.facing*8),vy=F(pad&UP?-9:-3);
        if(pad&DOWN){vy=F(3);if(H.ground(h))vx=Math.round(vx*0.1);}
        spawn('bomb',h.x,h.y,{vx,vy,fuse:120,safe:10,sticky:!!world.equipment.paste});world.bombs--;
    }
    function deployRope(o,dropped=false){
        const grid=Math.round(o.x/16)*16;
        // oRopeThrow.gml:16-29 tries the side of the snap line where it was thrown.
        const side=(dropped?o.x>grid:o.launchX<grid)?-8:8;
        let x=grid+side;
        if(map.point(x,o.y))x=grid-side;
        if(map.point(x,o.y)){remove(o);return;}
        o.x=x;o.vx=o.vy=0;o.type='ropeEnd';o.count=0;
        spawn('ropeTop',x,o.y,{static:true});
    }
    function useRope(pad){
        if(world.ropes<1||h.whipping||!freeSlot())return;
        if(!(pad&DOWN)&&map.point(h.x,h.y-9))return;
        const o=spawn('ropeThrow',h.x+(pad&DOWN?h.facing*16:0),h.y,{vy:F(-12),launchX:h.x});
        if(pad&DOWN){deployRope(o,true);if(o.dead)return;}
        world.ropes--;
    }
    function useHeld(pad){
        const o=world.held;if(!o)return;
        if(area&&C.use?.(o,world,pad,ducks()))return;
        if(!weaponTypes.has(o.type)){
            if(o.type==='bomb'&&o.fuse===undefined){o.fuse=120;o.sticky=!!world.equipment.paste;return;}
            throwHeld(pad);return;
        }
        if((pad&DOWN)&&ducks()){o.safe=10;drop(Math.round((h.vx+F(h.facing*8))*0.4),F(0.5));return;}
        if(ducks())return;
        if(o.type==='machete'||o.type==='mattock'){
            if(!h.whipping&&(o.type==='machete'||H.ground(h))){
                h.whipping=true;h.whipTimer=blades[o.type].steps+1;world.attackType=o.type;if(o.type==='mattock')h.cantJump=20;
            }
            return;
        }
        if(o.type==='bow'){
            if(pad&DOWN)return;
            if(!world.arrows){message('Out of arrows',80);world.say=SAY.noArrows;return;}
            if(!world.weaponCooldown&&!world.bowArmed){world.bowArmed=true;world.bowStrength=0;}
            return;
        }
        if(o.type==='teleporter'){
            if(pad&DOWN)return;
            if(!(pad&UP)&&world.weaponCooldown)return;                      // scrUseItem.gml:436-447
            const distance=(4+roll(5))*16;
            let x=h.x,y=h.y;
            if(pad&UP){y-=distance;while(y<16)y+=16;}
            else x=clamp(x+h.facing*distance,8,cols*16-8);
            for(let i=0;i<3&&y>16&&map.hit(x-4,y-4,9,9);i++)y-=16;
            h.x=x;h.y=y;h.state=H.STATE.FALLING;
            for(const p of objects)if(p.type==='ball'){p.x=x;p.y=y;}
            const target=objects.find(p=>!p.dead&&p.category==='creature'&&!['ghost','damsel','sight','bullet','webBall'].includes(p.type)&&overlaps(bounds(p),bounds(h)));   // oEnemy: she is none
            if(target){C.hit(target,world,99,'teleport',h.x);remove(target);}return;
        }
        if(world.weaponCooldown)return;
        const shotgun=o.type==='shotgun',web=o.type==='webCannon';
        for(let i=0;i<(shotgun?6:1);i++){
            const vx=h.facing*Math.max(F(6),h.facing*h.vx+F(6+roll(3)));
            const vy=shotgun?roll(256)-roll(256):0;
            if(freeSlot())spawn(web?'webBall':'bullet',h.x+h.facing*(web?12:h.facing<0?9:8),h.y-2,{vx,vy,owner:0});
        }
        if(h.state!==H.STATE.HANGING&&h.state!==H.STATE.CLIMBING){h.vy-=256;h.vx-=F(h.facing*(shotgun?3:1));}
        world.weaponCooldown=shotgun?40:20;
    }
    // oPlayer1.gml:300-318, 1723-1751. The bow is drawn by 0.2 a step until 12 is reached, from the step of the press on.
    function advanceBow(pad){
        if(!world.bowArmed)return;
        if(world.held?.type!=='bow'){world.bowArmed=false;world.bowStrength=0;world.bombArrowFuse=0;return;}
        if(world.bombArrowFuse>0){
            if(--world.bombArrowFuse===0&&freeSlot())spawn('bomb',h.x,h.y,{fuse:1});
            if(world.bombArrowFuse<81&&shopAt(h.x,h.y))anger(h,SAY.terrorist);
        }
        if(pad&B){
            if(world.bowStrength<F(12)){world.bowStrength+=F(0.2);world.bombArrowFuse=0;}
            return;
        }
        fireBow();
    }
    // scrFireBow.gml. alarm[1] of the arrow is what is left of the 80 steps; 0 never rings.
    function fireBow(){
        const x=h.x+h.facing*14;
        if(freeSlot())spawn('arrow',map.point(x,h.y)?h.x:x,h.y+(ducks()&&!h.vx?4:0),
            {vx:h.facing*Math.max(256,h.facing*h.vx+256+world.bowStrength),safe:10,fuse:world.bombArrowFuse>1?world.bombArrowFuse:undefined});
        world.arrows--;world.weaponCooldown=10;world.bowArmed=false;world.bowStrength=0;world.bombArrowFuse=0;
    }
    // Our own control: Select switches, or pays, when it is let go, and only if neither A nor B was down with it.
    function selected(pad,pressed){
        const done=selecting&&!(pad&SELECT);
        selecting=!!(pad&SELECT)&&!(pad&(A|B))&&(selecting||!!(pressed&SELECT));
        return done;
    }
    function attack(pad,pressed,switches){
        if(h.dead||h.stunned)return;
        if(switches&&!pay())world.mode=(world.mode+1)%3;
        if((pad&SELECT)&&(pressed&A)){useRope(pad);return;}
        if((pad&SELECT)&&((pressed&B)||world.bowArmed&&(pressed&SELECT)&&(pad&B))){useBomb(pad);return;}
        if(!(pressed&B))return;
        if(pad&UP){
            // The hero's centre must touch the box sprite. oPlayer1.gml:832,883,922 checks these in order.
            const touches=(type,left,right,top)=>objects.find(o=>o.type===type&&!o.dead&&!o.open&&
                h.x>=o.x-left&&h.x<o.x+right&&h.y>=o.y-top&&h.y<o.y+8);
            const o=touches('chest',6,6,0)||touches('crate',5,7,2)||touches('flareCrate',7,7,6);
            if(o){
                if(o.type==='chest')openChest(o);
                else if(o.type==='flareCrate'){world.poof?.(o.x,o.y,0);for(let i=0;i<3;i++)spawnLoot('flare',o.x,o.y,roll(4)-roll(4),-1-roll(3));remove(o);}
                else openCrate(o);
                return;
            }
        }
        if(world.mode===1){useBomb(pad);return;}
        if(world.mode===2){useRope(pad);return;}
        if(pad&DOWN){
            if(world.held){useHeld(pad);return;}
            const candidates=objects.filter(o=>!o.dead&&!o.held&&o.category!=='decoration'&&
                !collectible(o)&&o.type!=='explosion'&&o.type!=='arrowTrap'&&o.type!=='pushBlock'&&
                o.type!=='ropeTop'&&o.type!=='ropeEnd'&&o.type!=='boulder'&&o.type!=='ball'&&(!C.has(o.type)||o.type==='damsel'&&o.status!==4)&&!o.static&&near(o,h,12,10)&&
                !map.point(o.x,o.y));
            // oPlayer1.gml:1475-1560: things and the damsel first; bodies only if there is none. Things before her at the same distance.
            const far=o=>Math.abs(o.x-h.x)+Math.abs(o.y-h.y);
            candidates.sort((a,b)=>far(a)-far(b)||C.has(a.type)-C.has(b.type));
            const o=candidates[0]||nearBody(far);
            if(o){world.held=o;o.held=true;o.static=false;if(o.type==='goldIdol')triggerIdol(o);
                if(o.type==='bow'&&o.new){o.new=false;world.arrows+=6;}
                if(!o.cost&&(supplies[o.type]||gearTypes.has(o.type)))acquire(o);}
            if(o||H.ground(h))return;                                           // in the air, a hero with a whip can swing
        }
        if(world.held){useHeld(pad);return;}
        if(!h.whipping&&h.state!==H.STATE.DUCKTOHANG){
            if(world.state?.isTunnelMan){
                if(!H.ground(h))return;
                h.whipping=true;h.whipTimer=13;h.cantJump=11;world.attackType='mattock';
            }else{
                h.whipping=true;h.whipTimer=13;world.whipHit=new Set();world.attackType='whip';
            }
        }
    }
    // oPlayer1.gml:1571-1580: the nearest enemy that touches the box at his feet, if it is stunned or dead.
    function nearBody(far){
        const b={x:h.x-8,y:h.y,w:17,h:9};let best;
        for(const o of objects)if(!o.dead&&o.category==='creature'&&o.type!=='damsel'&&overlaps(bounds(o),b)&&(!best||far(o)<far(best)))best=o;
        return best?.status>=98?best:undefined;
    }
    function whip(){
        if(!h.whipTimer)return;
        if(h.dead||h.stunned){h.whipTimer=0;h.whipping=false;return;}            // oPlayer1.gml:2018-2028
        if(world.attackType!=='whip'){swing();return;}
        const n=13-h.whipTimer--;                                 // n = 0 in the step of the press
        if(n===11)h.whipping=false;                                             // the end of his picture; it and the whip are still there in this step
        if(n===1)world.whipSide=-h.facing;
        if(n===5)world.whipSide=h.facing;
        const side=world.whipSide;
        if(n>0&&n!==4&&n<12){
            // oWhipPre and oWhip, in the masks of their pictures; each stays on the side where it came
            const b=n<4?{x:h.x+(side>0?8:-18),y:h.y-8,w:10,h:12}:{x:h.x+(side>0?8:-21),y:h.y-2,w:13,h:5};
            for(const p of objects){
                if(p.dead||world.whipHit.has(p.id)||!overlaps(bounds(p),b)||n<4&&!C.has(p.type))continue;   // oJar 4_576: oWhip, not oWhipPre
                world.whipHit.add(p.id);damage(p,1);
                if(p.type==='bomb')p.vx=F(side*3);
            }
        }
    }
    // Machete and mattock: oPlayer1.gml:685-790, oMachetePre, oSlash, oMattockPre, oMattockHit. characterStepEvent.gml:1024 sets the speed
    // of the picture to 1 in every step of the swing, so the mattock's 0.2 holds for the first one only: 11 and 12 steps.
    // whipTimer goes to 0 as with the whip: 11 - whipTimer is the picture of him, and in the last step he is free again but it is still there.
    // Each blade stays on the side where it came. oSlash comes again when its pictures are over, and so may change its side; so does
    // oMattockHit in the last step. The mattock comes behind him twice, as oPlayer1.gml:757-768 asks for the machete's number.
    function swing(){
        const type=world.attackType,mattock=type==='mattock',blade=blades[type],n=blade.steps-h.whipTimer--+1,front=n>4;   // n = 0 in the step of the press
        if(h.whipTimer<2)h.whipping=false;
        const builtin=mattock&&world.state?.isTunnelMan&&!world.held,was=world.whipSide;
        if(n===1||mattock&&!builtin&&n===2)world.whipSide=-h.facing;
        if(n===5||n===(mattock?11:8))world.whipSide=h.facing;
        if(n===2)world.whipFirst=was;
        const blows=!n||n>=blade.steps||(!builtin&&world.held?.type!==type)||n===4&&(!mattock||builtin)?[]:mattock&&!builtin&&(n===2||n===3)?[world.whipFirst,world.whipSide]:[world.whipSide];
        for(const side of blows){
            let [x,y,w,ht]=front?blade.front[blade.at(n-5)]:blade.back;
            if(side<0)x=-x-w;
            const b={x:h.x+x,y:h.y+y,w,h:ht},from=h.x+16*side;
            if(front&&type==='machete')for(let r=b.y>>4;r<=(b.y+ht-1)>>4;r++)for(let c=b.x>>4;c<=(b.x+w-1)>>4;c++)
                if(map.flags(c,r)&WEB)setKind(c,r,KIND.empty);              // oWeb 4_706: oSlash only
            for(const p of objects.slice()){
                if(p.dead||!C.has(p.type)||!overlaps(bounds(p),b))continue;
                // No pause between two blows, oEnemy.gml:333-352; the giant spider has its own rule for the blow before him, oGiantSpider.gml:192-199.
                if(p.type==='giantSpider'){if(front)C.hit(p,world,1,type,from);else C.hit(p,world,2,'projectile',from);continue;}
                if(p.type==='caveman'&&type==='machete'&&p.status>=98)p.status=0;   // oCaveman.gml:250, 269
                C.hit(p,world,2,type,from);
            }
            if(front)for(const p of objects.slice())if(!p.dead&&p.type==='jar'&&overlaps(bounds(p),b))breakJar(p);   // oJar 4_576: oWhip, not oWhipPre
            if(mattock&&n===10)dig(from);
        }
    }
    // oMattockHit 7_7: at the end of its picture. If the first point is in something that cannot break, the second is not tried.
    function dig(x){
        let y=h.y,hit=map.hit(x,y,1,1,SOLID);
        if(!hit)hit=map.hit(x,y+=9,1,1,SOLID);
        if(!hit)return;
        if(hit.movable||area&&(hit.id||hit.ownerId)&&hit.type!=='olmec')remove(objects.find(o=>o.id===hit.ownerId)||hit);else if(area&&C.resting?.(world,hit))remove(objects.find(o=>o.x===hit.c*16&&o.y===hit.r*16&&/^smashTrap/.test(o.type)));
        else if(map.flags(x>>4,y>>4)&BREAKABLE)breakCell(x>>4,y>>4);
        else return;
        if(roll(20)===0&&!world.state?.isTunnelMan){remove(world.held);if(freeSlot())spawnLoot('mattockHead',x,h.y,0,-2);}
    }
    // What the weapons' things touch, before they move in this step.
    function flights(){
        const brick=(c,r)=>{
            if(c<0||c>=cols||r<0||r>=rows)return false;
            const k=kind[r*cols+c];
            // Ship masonry shares the regular brick kind and can come after a jar.
            return bulletBricks.has(k)&&!(k===KIND.brick&&world.flags.alienCraft);
        };
        if(world.held?.type==='bow'&&!h.dead&&!h.stunned){
            // oPlayer1.gml:2242-2257: one arrow a step, and only if the nearest one lies still.
            const near_=objects.filter(o=>o.type==='arrow'&&!o.dead),b={x:h.x-8,y:h.y-8,w:17,h:17};
            if(near_.some(o=>overlaps(bounds(o),b))){
                const far=o=>(o.x-h.x)**2+(o.y-h.y)**2,o=near_.reduce((a,p)=>far(p)<far(a)?p:a);
                if(!o.stuck&&Math.abs(o.vx)<256&&Math.abs(o.vy)<256){world.arrows++;remove(o);}
            }
        }
        for(const o of objects.slice()){
            if(o.dead)continue;
            if(o.type==='bullet'){
                // oJar 4_669, oSkull 4_669: they break and the bullet flies on.
                const b=bounds(o),dx=H.math.clockPixels(o.vx,world.time),dy=H.math.clockPixels(o.vy,world.time);
                const left=(b.x+dx)>>4,right=(b.x+dx+b.w-1)>>4;
                const top=(b.y+dy)>>4,bottom=(b.y+dy+b.h-1)>>4;
                if(brick(left,top)||brick(right,top)||brick(left,bottom)||brick(right,bottom))continue;
                const way={x:b.x+Math.min(0,dx),y:b.y+Math.min(0,dy),w:b.w+Math.abs(dx),h:b.h+Math.abs(dy)};
                for(const p of objects.slice())if(!p.dead&&(p.type==='jar'||p.type==='skull')&&overlaps(bounds(p),way)){
                    if(p.type==='jar')breakJar(p);else remove(p);
                }
            }else if(o.type==='webBall'){
                // oWebBall.gml:40-61: a web, a thing or a creature stops it; five steps later (sWebCreate) it is a web.
                const b=bounds(o);
                if(map.hit(b.x,b.y,b.w,b.h,WEB)||objects.some(p=>!p.dead&&!p.held&&p!==o&&overlaps(bounds(p),b)&&(C.has(p.type)?
                    !['giantSpider','giantSpiderHang','sight','bullet','webBall'].includes(p.type):!p.value&&p.category!=='decoration'&&!noWebStop.has(p.type)))){
                    o.vx=o.vy=0;o.counter=Math.min(o.counter,5);
                }
            }
        }
    }
    function arrowTrap(o){
        if(o.fired)return;
        const x=o.x+(o.facing>0?16:-1),y=o.y+8;
        const gap=H.gap(map,x,y,1,1,'x',o.facing*95).distance+1;
        const beam={x:o.facing>0?x:x-gap+1,y:o.y,w:gap,h:16};
        const trigger=[h,...objects].some(p=>p!==o&&!p.dead&&!noTrigger.has(p.type)&&(p.vx||p.vy)&&overlaps(bounds(p),beam));
        if(trigger){
            o.fired=true;if(freeSlot())spawn('arrow',o.x+(o.facing>0?18:-2),o.y+4,{vx:F(o.facing*8)});
        }
    }
    function kissPrice(){return 10000+5000*(level-2);}
    // scrShopItemsGen, end: ten per cent more for each level after the second. Not for prizes and the damsel.
    function stockPrice(type){return prices[type]/10*(10+Math.max(0,level-2));}
    function message(text,time=100){world.message=text;world.messageTimer=time;}
    function spawnGhost(){
        if(world.ghostExists)return;
        spawn('ghost',h.x>cols*8?world.viewX+328:world.viewX-32,world.viewY+120,{active:true});world.ghostExists=true;
    }
    // The altar goes at once; what oSacAltarLeft.gml:19-77 does then comes in the next rites(), in this step or in the one after it.
    function defileAltar(){
        world.defiled++;
        for(let i=0;i<kind.length;i++)if(kind[i]===KIND.sacAltarLeft||kind[i]===KIND.sacAltarRight)setKind(i%cols,(i/cols)|0,KIND.empty);
    }
    function punish(){
        world.favor-=16;message('Kali punishes you!',200);world.say=SAY.defiled;
        if(world.kaliPunish===0||world.kaliPunish>=2&&world.flags.dark&&world.ghostExists){
            for(const o of objects)if(o.type==='kaliHead'&&!o.dead)o.timer=2;   // alarm[0]=1: in the next step
        }else if(world.kaliPunish===1)spawn('ball',h.x,h.y);
        else{world.flags.dark=true;spawnGhost();}
        world.kaliPunish++;
    }
    function favorGift(o,right){
        // scrGetFavorMsg.gml: what she says, and gives
        const favor=world.favor,life=()=>{world.kaliGift++;h.hp=Math.min(99,h.hp+4+roll(5));return SAY.invigorated;};
        if(favor<=-8)return SAY.veryAngry;
        if(favor<0)return SAY.angry;
        if(favor===0)return SAY.forgiven;
        if(favor>=32){
            if(world.kaliGift>=3)return favor>=32+(world.kaliGift-2)*16?life():SAY.ecstatic;
            if(world.bombs>=80)return life();
            world.kaliGift=3;world.bombs=99;return SAY.satchel;
        }
        if(favor>=16){
            if(world.kaliGift>=2)return SAY.veryHappy;
            world.kaliGift=2;if(freeSlot())spawnLoot('kapala',right,o.y-8);return SAY.gift;
        }
        if(favor>=8){
            if(world.kaliGift>=1)return SAY.happy;
            world.kaliGift=1;
            const gifts=['capePickup','gloves','spectacles','mitt','springShoes','spikeShoes','paste','compass'];
            const start=roll(8);
            const type=Array.from({length:8},(_,i)=>gifts[(start+i)&7]).find(k=>!world.equipment[k]&&(k!=='capePickup'||!world.equipment.jetpack));
            if(freeSlot())spawnLoot(type||(world.equipment.jetpack?'bombBox':'jetpack'),right,o.y-8);
            return SAY.gift;
        }
        return SAY.pleased;
    }
    function sacrifice(o){
        if(o.dead||o.category!=='creature')return;
        const damsel=o.type==='damsel';
        if(damsel?o.status!==2&&o.status!==99:o.status<98)return;
        if(o.held||o.vx||o.vy){o.sacCount=20;return;}
        const x=o.x+(damsel?0:8),y=o.y+(damsel?8:16),c=x>>4,r=y>>4,k=kind[r*cols+c];
        if(k!==KIND.sacAltarLeft&&k!==KIND.sacAltarRight)return;
        o.sacCount??=20;if(o.sacCount>0){o.sacCount--;return;}
        // The source's damsel branch compares status 98 inside its 2/99 gate,
        // so both eligible damsel statuses award 8, while enemies use half for dead.
        if(world.favor>-8)world.favor+=damsel?8:(area&&C.favor?C.favor(o):o.type==='shopkeeper'?12:o.type==='caveman'?2:1)*(o.status===98?1:0.5);
        world.stats.sacrifices++;message('Kali accepts the sacrifice',200);
        world.say=favorGift(o,(k===KIND.sacAltarLeft?c+1:c)*16)+(damsel?128:0);remove(o);   // 128: YOUR sacrifice, oDamsel.gml 375
    }
    // After the creatures: who lies on the altar, the heads of idol and Kali, the idol, the boulder.
    function rites(){
        for(const o of objects.slice())sacrifice(o);
        if(world.kaliPunish<world.defiled)punish();
        for(const o of objects.slice())if((o.type==='giantTikiHead'||o.type==='kaliHead')&&!o.dead&&o.timer>0&&--o.timer===0){
            if(o.type==='giantTikiHead')spawn('boulder',o.x,o.y);
            else for(let i=0;i<6;i++){const vx=F(roll(4)-roll(4)),vy=F(-1-roll(3));if(freeSlot())spawn('spider',o.x,o.y,{vx,vy,active:true});}   // drawn in this step already
        }
        world.idolOut=0;
        for(const o of objects.slice())if(o.type==='goldIdol'&&!o.dead&&o.held){
            if(!h.dead&&[world.exit,world.mainExit,world.marketExit,world.goldExit,world.moaiExit].some(e=>e&&(h.x>>4)===(e.x>>4)&&(h.y>>4)===(e.y>>4))){   // collision_point of 16 x 16; oXMarket and oXGold are oExits
                world.idolOut=o.worth||5000*(area+1);collectMoney(world.idolOut,o.skull?'skulls':'idols');world.stats.idolsConverted++;remove(o);
            }
        }else if(o.type==='goldIdol'&&!o.dead&&!o.buried){
            const b=bounds(o),keeper=nearestKeeper(o);
            if(kind[((o.y+4)>>4)*cols+(o.x>>4)]===KIND.shopSmooth&&keeper?.status===0&&Math.abs(o.x-keeper.x)<80&&!world.thiefLevel&&!world.murderer){
                collectMoney(o.worth||5000*(area+1),'idols');world.stats.idolsConverted++;remove(o);message('Idol sold',100);world.say=SAY.idolSold;
            }else if(o.trigger&&!map.hit(b.x,b.y+b.h,b.w,1,SOLID,o)){o.trigger=false;world.stats.idolsGrabbed++;}   // in the air: no boulder any more
        }
        for(const o of objects.slice())if(o.type==='boulder'&&!o.dead)moveBoulder(o);
    }
    function rescueDamsel(o,door=world.exit){
        if(o.dead||o.hp<=0||o.status===4||!door)return false;
        if(world.held===o)world.held=null;
        o.held=false;o.x=door.x;o.y=door.y;o.vx=o.vy=0;o.status=4;o.counter=16;
        world.rescued++;world.stats.damselsSaved++;return true;
    }
    function roomAt(x,y){
        const c=clamp(((x-16)/160)|0,0,3),r=clamp(((y-16)/128)|0,0,3);
        return r*4+c;
    }
    function shopAt(x,y){const i=roomAt(x,y),p=world.path[i>>2]?.[i&3];return p===4||p===5;}
    function sameShop(a,b){return shopAt(a.x,a.y)&&roomAt(a.x,a.y)===roomAt(b.x,b.y);}
    function nearestKeeper(o){
        return objects.filter(p=>p.type==='shopkeeper'&&!p.dead&&!p.deadBody)
            .sort((a,b)=>Math.abs(a.x-o.x)+Math.abs(a.y-o.y)-Math.abs(b.x-o.x)-Math.abs(b.y-o.y))[0];
    }
    function anger(o,why=0){
        // scrShopkeeperAnger.gml:7-10: the nearest of all, by the line between the origins; if that one lies dead, nobody minds.
        const far=p=>(p.x-o.x)**2+(p.y-o.y)**2;
        const keeper=o.type==='shopkeeper'?o:objects.filter(p=>p.type==='shopkeeper'&&!p.dead).reduce((a,b)=>a&&far(a)<=far(b)?a:b,null);
        if(keeper&&!keeper.angered&&!keeper.deadBody){
            if(why)world.say=why;
            keeper.status=2;keeper.angered=true;world.thiefLevel+=world.thiefLevel?3:2;
            message('Shopkeeper angry!',80);
            // oShopkeeper ATTACK clears stock across the level (including other shops).
            for(const p of objects){p.cost=0;p.forSale=false;}
        }
    }
    function takeSupply(o){
        const [name,n]=supplies[o.type];
        world[name]=Math.min(99,world[name]+n);
        world.itemsGet?.(name,o.x,o.y-(name==='ropes'?15:14));
        remove(o);
    }
    function acquire(o){
        if(o.type==='damsel'&&o.cost>0)world.stats.damselsBought=(world.stats.damselsBought||0)+1;
        o.cost=0;o.forSale=false;
        if(supplies[o.type])takeSupply(o);
        else if(gearTypes.has(o.type)){
            const replaced=o.type==='jetpack'?'capePickup':o.type==='capePickup'?'jetpack':null;
            if(replaced&&world.equipment[replaced]){
                world.equipment[replaced]=false;queueLoot(replaced,h.x,h.y,0,-1);
                h.capeOpen=false;h.jetpackFuel=0;
            }
            world.equipment[o.type]=true;
            if(o.type==='jetpack'&&H.ground(h))h.jetpackFuel=50;
            world.itemsGet?.('gear',o.x,o.y-14);
            message('Got '+o.type.replace(/([A-Z])/g,' $1').toLowerCase());remove(o);
        }
    }
    // oPlayer1.gml:1630-1740. One press of the key pays for the thing in his hands and then goes on to the bet or the kiss.
    function pay(){
        if(!shopAt(h.x,h.y)||world.thiefLevel||world.murderer)return false;
        const keeper=nearestKeeper(h);if(!keeper)return false;
        let used=false,poor=false;
        if(world.held?.cost){
            const o=world.held;used=true;
            if(o.cost>world.money){message('Not enough money',80);world.say=SAY.noMoney;drop(0,0);poor=true;}
            else{world.money-=o.cost;world.stats.itemsBought++;world.purchased=o.type;acquire(o);}
        }
        const room=roomAt(h.x,h.y);   // oPlayer1.gml:1690: in the black market the shop on the path 5, else the first shopkeeper's
        if(world.flags.blackMarket?world.path[room>>2][room&3]===5:objects.find(p=>p.type==='shopkeeper').style===6){
            const bet=1000+level*500;
            if(!world.bet&&world.money>=bet){world.money-=bet;world.bet=bet;world.stats.diceGamesPlayed++;world.say=SAY.bet;message('Bet $'+bet+' — roll both dice',200);}
            else{world.say=world.bet?SAY.oneBet:SAY.needBet;message(world.bet?'Roll both dice first':'Need $'+bet+' to bet',200);}
            return true;
        }
        if(keeper.style===7){
            const damsel=objects.find(o=>o.type==='damsel'&&!o.dead&&o.forSale&&!o.held&&C.closeBox(o,h,16));
            if(damsel&&!poor&&world.money>=kissPrice()){
                world.money-=kissPrice();h.hp=Math.min(99,h.hp+1);damsel.status=6;damsel.counter=20;world.stats.kissesBought++;
                message('Kiss bought',200);world.say=SAY.kiss;
            }else if(damsel){world.say=SAY.needKiss|(poor?128:0);message('You need $'+(poor?damsel.cost:kissPrice()),200);}
            return true;
        }
        return used;
    }
    // oPlayer1.gml:812-830: he stands outside with something unpaid: it is his, and he is a thief.
    function takenOut(){
        const o=world.held;
        if(!o||!o.cost||shopAt(h.x,h.y))return;
        world.stats.itemsStolen++;acquire(o);anger(h,SAY.thief);
    }
    // oItem.gml:58-80, oDice.gml:25-32: a thing for sale that is outside, also in his hands, 4 pixels before him: no longer for sale,
    // but it does not become part of his equipment. The damsel too: her parent is oItem and she inherits its step (oDamsel.gml:1, 52-53). A die outside always makes the shopkeeper angry. With the places of the step before.
    function goneOut(){
        for(const o of objects){
            if(o.dead||!(o.cost&&o.forSale||o.type==='dice')||shopAt(o.x,o.y)||!awake(o))continue;
            if(o.cost){world.stats.itemsStolen++;o.cost=0;o.forSale=false;}
            anger(o,SAY.thief);
        }
    }
    function shopRules(){
        for(const o of objects){
            if(o.dead)continue;
            if(o.cost&&(world.thiefLevel||world.murderer||!nearestKeeper(o))){o.cost=0;o.forSale=false;}
            if(o.type==='bomb'&&o.fuse!==undefined&&shopAt(o.x,o.y)){   // oBomb.gml:50-62
                const keepers=objects.filter(p=>p.type==='shopkeeper'&&!p.dead);   // near one, also a dead one, and all of them mind
                if(keepers.some(p=>C.closeBox(o,p,96)))for(const p of keepers)anger(p,SAY.terrorist);
            }
        }
        if(world.bet&&objects.some(o=>o.type==='shopkeeper'&&o.style===6&&o.status===0&&!o.dead&&!o.deadBody)){   // oShopkeeper.gml:213-277
            const dice=objects.filter(o=>o.type==='dice'&&!o.dead);
            if(dice.length===2&&dice.every(o=>o.rolled)){
                const total=dice[0].die+dice[1].die;
                if(total>7){collectMoney(world.bet*2);world.stats.diceGamesWon++;world.say=SAY.won;message('Rolled '+total+' — won!',200);}
                else if(total===7){
                    world.stats.diceGamesWon++;world.say=SAY.seven;message('Rolled seven — prize won!',200);
                    const prize=objects.find(o=>o.prize&&!o.dead);
                    if(prize){
                        const type=highEndOdds.find(([n])=>roll(n)===0)?.[1]||'bombBox';
                        if(freeSlot()){              // the NES has 64 slots: without one the old prize stays where it is
                            spawn(type,prize.x,prize.y,{prize:true,cost:prices[type],forSale:false});
                            prize.x+=h.x<prize.x?-32:32;prize.prize=false;prize.cost=0;prize.forSale=false;
                        }
                    }
                }else{world.stats.diceGamesLost++;world.say=SAY.lost;message('Rolled '+total+' — lost',200);}
                world.bet=0;dice.forEach(o=>{o.rolled=false;});
            }
        }
    }
    function moveBoulder(o){
        // oBoulder: step and oSolid collision. Breakable walls are crushed only
        // by horizontal rolling speed >= 1; the boulder is never a push block.
        const dx=H.math.clockPixels(o.vx,world.time),dy=H.math.clockPixels(o.vy,world.time),d=Math.sign(dx);
        let b=bounds(o);
        if(d&&Math.abs(o.vx)>=F(1)){
            const sweep={x:d>0?b.x+b.w:b.x+dx,y:b.y,w:Math.abs(dx),h:b.h};
            for(const hit of [...map.rects(sweep.x,sweep.y,sweep.w,sweep.h,SOLID,o.solidRect)]){
                if(hit.y>o.y+13)continue;
                if(hit.movable)remove(hit);
                else if(hit.c!==undefined&&(hit.flags&BREAKABLE))breakCell(hit.c,hit.r);
                else continue;
                o.vx-=F(0.1)*d;if(Math.abs(o.vx)<F(1))o.vx=0;
            }
        }
        const free=H.gap(map,b.x,b.y,b.w,b.h,'x',dx,SOLID,o.solidRect).distance;
        o.x+=d*free;if(free<Math.abs(dx))o.vx=-H.math.mul(o.vx,0.5);
        b=bounds(o);
        const vertical=H.gap(map,b.x,b.y,b.w,b.h,'y',dy,SOLID,o.solidRect).distance;
        o.y+=Math.sign(dy)*vertical;
        b=bounds(o);
        o.vy=Math.min(F(8),o.vy+F(0.6));
        if(o.x<=33&&o.vx<0){o.x++;o.vx=-o.vx;}                              // the level's edges, with all its speed
        if(o.x>=639&&o.vx>0){o.x--;o.vx=-o.vx;}
        b=bounds(o);
        if(map.hit(b.x,b.y-1,b.w,1,SOLID,o.solidRect)&&o.vy<0)o.vy=-H.math.mul(o.vy,0.8);
        if(map.hit(b.x,b.y+b.h,b.w,1,SOLID,o.solidRect)){
            o.vy=o.vy>F(3)?-H.math.mul(o.vy,0.3):0;
            o.vx=Math.round(o.vx*0.99);
            if(!o.bounced&&!o.vx){o.vx=F(h.x<o.x?-4.5:4.5);o.bounced=true;}
            if(Math.abs(o.vx)<F(0.5))o.vx=0;
        }
        if(!map.hit(o.x,o.y+16,1,1,SOLID,o.solidRect)){                     // nothing under its middle: away from the side that has something
            const left=map.hit(o.x-16,o.y-16,9,33,SOLID,o.solidRect),right=map.hit(o.x+8,o.y-16,9,33,SOLID,o.solidRect);
            if(!!left!==!!right)o.x+=left?1:-1;
            b=bounds(o);
        }
        o.solidRect.x=b.x;o.solidRect.y=b.y;
        if(!h.dead&&overlaps({x:h.x,y:h.y,w:1,h:1},b)){h.invincible=0;H.hurt(h,99,0,-3,100);}
    }
    function stepObject(o){
        if(o.dead)return;
        o.age++;if(o.safe>0)o.safe--;
        if(o.collectDelay>0)o.collectDelay--;
        if(o.buried){if(map.point(o.x,o.y))return;o.buried=false;}
        if(o.type==='bomb'&&o.attachedId){
            const target=objects.find(p=>p.id===o.attachedId&&!p.dead);
            if(target){o.x=target.x+o.attachX;o.y=target.y+o.attachY;}
            else o.attachedId=0;
        }
        if(o.type==='explosion'){if(o===chosenBlast)blast(o);return;}
        if((o.type==='bomb'||o.type==='arrow'||o.type==='fireFrogBomb')&&o.fuse!==undefined&&--o.fuse<=0){detonate(o);return;}
        if(C.has(o.type)){C.step(o,world);return;}
        if(o.held){
            o.x=h.x+h.facing*4;o.y=h.y-lift(o)+(h.state===H.STATE.DUCKING&&Math.abs(h.vx)<512?o.type==='jar'||o.type==='skull'?4:2:0);o.vx=o.vy=0;return;
        }
        if(o.type==='arrowTrap'){arrowTrap(o);return;}
        if(o.type==='ropeEnd'){
            o.y+=8;
            if(++o.count>16||map.point(o.x,o.y+4)){remove(o);return;}
            const rope=spawn('rope',o.x-8,o.y,{static:true});
            map.ropes.push({x:o.x-2,y:o.y-4,w:4,h:8,object:rope});
            return;
        }
        if(o.type==='boulder')return;                                       // rites()
        if(o.static||(!awake(o)&&o.type!=='ropeThrow'))return;
        if(o.type==='bomb'&&o.attachedId)return;
        if(o.type==='ropeThrow'){
            moveItem(o);
            if(o.vy>=0)deployRope(o);
            return;
        }
        if(o.type==='pushBlock'){
            if(area&&C.floats?.(o,world)){o.fallFrames=0;return;}
            // gameStepEvent.gml:235-255 adds 0.6 before the one-pixel loop.
            const frames=Math.min(14,(o.fallFrames||0)+1), speed=Math.min(80,6*frames);
            const travel=Math.ceil(speed/10);
            const fall=H.gap(map,o.x,o.y,16,16,'y',travel,SOLID,o).distance;
            o.y+=fall;
            o.fallFrames=fall===travel?frames:0;
            o.vy=o.fallFrames?F(speed/10):0;
            return;
        }
        const speed=Math.max(Math.abs(o.vx),Math.abs(o.vy));
        const {vx,vy}=o;
        const contact=moveItem(o,o.value?0:0.5);
        if(o.type==='ball'){
            // oBall.gml: 24 pixels or more between his box and the ball's, as the hero's side of the chain in gml-hero.js
            const dx=h.x-o.x,d=Math.sign(dx),gapX=Math.max(0,Math.abs(dx)-10),gapY=Math.max(0,Math.abs(h.y-o.y)-13);
            if(gapX*gapX+gapY*gapY>=24*24){
                if(Math.abs(dx)>=24||!contact.ground){
                    if(!d)o.vx=0;
                    else if(Math.sign(h.vx)===d&&o.y>=h.y)o.vx=h.vx;
                    else if(Math.sign(o.vx)===-d)o.vx=-H.math.mul(o.vx,0.5);
                    else if(!o.vx)o.vx=F(d*2);
                }else{o.vx=H.math.mul(o.vx,0.5);if(Math.abs(o.vx)<128)o.vx=0;}
                if(o.y-h.y>=24)o.vy=0;
            }else if(contact.ground)o.vx=0;
            o.gravity=F(1);   // it hits creatures as any thing does: oBall.gml runs oItem's step first
        }
        if(o.type==='blood'){
            if(world.equipment.kapala&&o.age>=5&&near(o,h,8,8)){
                if(++world.bloodLevel>8){world.bloodLevel=0;h.hp=Math.min(99,h.hp+1);}
                remove(o);
            }else if(o.age>=40||o.vy>F(6))remove(o);
            return;
        }
        if(o.type==='bomb'&&o.sticky&&o.fuse!==undefined){
            // oItem:166–203,270–306; oBomb end step follows the attached enemy.
            if(contact.side||contact.top||contact.ground)o.vx=o.vy=0;
            if(speed>F(2)){
                const target=objects.find(p=>!p.dead&&p.category==='creature'&&overlaps(bounds(o),bounds(p)));
                if(target){o.attachedId=target.id;o.attachX=o.x-target.x;o.attachY=o.y-target.y;o.vx=o.vy=0;}
            }
            return;
        }
        if(o.type==='dice'){
            if(Math.abs(o.vx)>F(2)||Math.abs(o.vy)>F(2)){o.die=1+roll(6);if(world.bet)o.rolling=true;}
            else if(o.rolling&&!o.vy&&contact.ground){if(o.rolled)anger(o,SAY.thief);o.rolled=true;o.rolling=false;}   // oDice.gml:225-239
        }
        if(speed>F(2)&&!o.dead&&!o.held&&!TREASURE.has(o.type)){          // oItem.gml 311; oTreasure.gml has nothing of that
            for(const p of objects)if(p!==o&&!p.dead&&C.has(p.type)&&p.category==='creature'&&
                !(p.type==='damsel'&&p.status===99&&o.type!=='jar'&&o.type!=='skull')&&overlaps(bounds(o),bounds(p))){
                C.hit(p,world,1,'projectile',o.x,o);o.vx=Math.round(o.vx*0.3);
                if(o.type==='arrow'||o.type==='fishBone'){if(o.fuse!==undefined)detonate(o);else remove(o);return;}
                break;
            }
        }
        // oSkull.gml:62-95. An upward ceiling hit literally tests yVel < 2.
        if(o.type==='skull'&&(contact.top&&vy<-F(0.6)||contact.side&&Math.abs(vx)>F(2)||contact.ground&&vy>F(3)-F(0.6)))breakSkull(o,contact.side);
        if(o.type==='jar'&&speed>F(3)&&(contact.side||contact.top||contact.ground))breakJar(o);
        if(o.type==='arrow'&&contact.side&&speed>F(6)){o.vx=o.vy=0;o.stuck=true;o.static=true;(map.arrows||=[]).push(o);}
        if(!o.safe&&near(o,h,9,8)&&((o.type==='arrow'&&speed>F(3))||(o.type==='rock'&&speed>F(4)))){
            if(o.type==='rock'&&world.equipment.mitt&&!world.held&&!h.dead&&!h.stunned){world.held=o;o.held=true;o.vx=o.vy=0;return;}
            if(H.hurt(h,2,pixels(o.vx),-4,20))h.lying=false;if(o.type==='arrow')remove(o);
        }
    }
    function collectItems(){
        if(h.dead||h.stunned)return;
        const areaBox={x:h.x-8,y:h.y-8,w:17,h:17};
        const candidates=objects.filter(o=>!o.dead&&!o.held&&collectible(o)&&!map.point(o.x,o.y)&&overlaps(bounds(o),areaBox));
        const gems=candidates.filter(o=>o.value).sort((a,b)=>(a.x-h.x)**2+(a.y-h.y)**2-(b.x-h.x)**2-(b.y-h.y)**2);
        const gem=gems[0];
        if(gem&&!gem.collectDelay){collectMoney(gem.value+Math.ceil(gem.value/4)*area,gem.type);remove(gem);}
        for(const type of Object.keys(supplies)){
            const o=candidates.find(p=>p.type===type);
            if(o)takeSupply(o);
        }
    }
    world.step=function(pad=0){
        world.purchased=null;
        if(area&&C.asleep?.(world))pad&=START;
        const pressed=pad&~previousPad;previousPad=pad;
        if(pressed&START)world.paused=!world.paused;
        if(world.paused)h.pad=pad&SELECT?pad&~(A|B):pad;                    // checkJumpPressed.gml: true only in the step in which the key goes down
        if(world.paused||world.exited){selecting=false;return world;}
        world.time++;world.changes.length=0;if(world.messageTimer>0)world.messageTimer--;
        debrisBudget=2;flushDebris();
        if(world.weaponCooldown>0)world.weaponCooldown--;
        if(level>1&&level!==16&&!h.dead&&!world.equipment.crown){
            if(world.time>3600)world.ghostWarning=true;
            if(world.time>4500)spawnGhost();
        }
        let motion=pad;
        if(pad&SELECT)motion&=~(A|B);
        if(area)C.solids?.(world);
        H.step(h,map,motion,world.equipment,objects.find(o=>!o.dead&&o.type==='ball'));camera();
        if((h.stunned||h.dead||h.state===H.STATE.DUCKTOHANG)&&world.held){
            if(world.bowArmed)fireBow();                                    // oPlayer1.gml:604, scrDropItem.gml:31
            if(h.state===H.STATE.DUCKTOHANG&&world.held.type==='goldIdol')world.held.y-=8;   // characterStepEvent.gml 812
            drop(h.facing*256,F(-4));
        }
        takenOut();
        attack(pad,pressed,selected(pad,pressed));advanceBow(pad);whip();flights();creditMoney();
        goneOut();
        if(area)C.before?.(world);
        world.contacts=[];chosenBlast=selectBlast();for(const o of objects.slice())stepObject(o);C.resolveContacts(world);if(area)C.after?.(world);
        collectItems();
        if(map.collisionRows>rows)for(const o of objects)if(!o.dead&&o.y>=rows*16&&(o.type==='pushBlock'||C.has(o.type)&&!o.held&&!['damsel','ghost','sight','bullet'].includes(o.type)))
            {remove(o);world.fallen=(world.fallen||0)+1;}                  // out of the room: gone and nobody's kill, oEnemy.gml and oPushBlock.gml 7_0; an oItem stays
        for(const o of objects)if(!o.dead&&!o.held&&(o.status===98||o.type==='damsel'&&o.status===2)&&Math.max(Math.abs(o.vx),Math.abs(o.vy))>F(2)){
            // Like thrown items, a flying body can only hit a creature the console has brought into play.
            const target=objects.find(p=>p!==o&&!p.dead&&p.category==='creature'&&p.status<98&&overlaps(bounds(o),bounds(p))&&!world.missed?.(p));
            if(target){C.hit(target,world,1,'projectile',o.x,o);o.vx=H.math.mul(o.vx,0.3);}
        }
        for(const o of objects)if(o.attachedId){
            const target=objects.find(p=>p.id===o.attachedId&&!p.dead);
            if(target){o.x=target.x+o.attachX;o.y=target.y+o.attachY;}
        }
        rites();
        if(world.held?.type==='key'){
            const chest=objects.find(o=>!o.dead&&o.type==='lockedChest'&&overlaps(bounds(world.held),bounds(o)));
            if(chest)unlockChest(chest);
        }
        shopRules();
        // Unsupported altars invoke their destruction event.
        for(let i=0;i<kind.length;i++)if((kind[i]===KIND.sacAltarLeft||kind[i]===KIND.sacAltarRight)&&!(kindFlags[kind[i+cols]]&SOLID)){defileAltar();break;}
        for(let i=0;i<kind.length;i++)if(kind[i]===KIND.web&&!(map.cellFlags[i]&WEB))setKind(i%cols,(i/cols)|0,KIND.empty);
        if(!h.dead&&h.vy>0&&(h.fallTimer>4||h.stunned)&&map.hit(h.x-4,h.y-4,8,12,LETHAL)){
            h.invincible=0;H.hurt(h,99,0,0,100);
        }
        if(!h.dead&&map.point(h.x,h.y)){h.invincible=0;H.hurt(h,99,0,-3,100);}
        if(!h.dead&&world.held?.type==='damsel'&&world.held.hp>0){           // any oExit counts at once
            const door=[world.exit,world.mainExit,world.marketExit,world.goldExit,world.moaiExit].find(e=>e&&h.x>=e.x-8&&h.x<e.x+8&&h.y>=e.y-8&&h.y<e.y+8);
            if(door)rescueDamsel(world.held,door);
        }
        if(!h.dead&&world.exit&&h.x>=world.exit.x-8&&h.x<world.exit.x+8&&h.y>=world.exit.y-8&&h.y<world.exit.y+8){ // collision_point: the right and the bottom edge are outside
            if((pad&UP)&&H.ground(h)&&!h.stunned&&!h.whipping){
                if(world.held){
                    const item=world.held;
                    if(item.type==='bomb'&&item.fuse===undefined){world.bombs=Math.min(99,world.bombs+1);remove(item);}
                    else if(!item.heavy&&['rock','jar','skull','arrow','machete','mattock','pistol','webCannon','teleporter','shotgun','bow','sceptre','key','mattockHead','flare'].includes(item.type)){
                        world.carried=item.type;remove(item);
                    }else drop(0,0);
                }
                creditMoney(true);world.xmoney-=world.idolOut;   // with UP in the first step there the idol is money at once and does not count for the level: oPlayer1.gml 1042-1053, before 2222
                if(world.thiefLevel>0)world.thiefLevel--;
                h.x=world.exit.x;h.y=world.exit.y;world.exited=true;world.state=progressState();
            }
        }
        // The diamond comes after other births, including gold from the boulder's collision.
        for(const o of objects.filter(o=>o.touched===world.time)){
            objects.splice(objects.indexOf(o),1);
            objects.push(o);
        }
        for(let i=objects.length-1;i>=0;i--)if(objects[i].dead)objects.splice(i,1);
        map.blocks=map.blocks.filter(o=>!o.dead);map.ropes=map.ropes.filter(o=>!o.object?.dead);
        return world;
    };
    Object.assign(world,{spawn,setKind,breakCell,detonate,openChest,openCrate,breakJar,drop,camera,
        remove,damage,anger,shopAt,sameShop,pay,acquire,collectMoney,blood,rescueDamsel,progressState});
    camera();
    return world;
}
module.exports={SAY,highEndOdds,createWorld,fixtureLevel,rng,bounds,PAD:H.PAD,STATE:H.STATE};
