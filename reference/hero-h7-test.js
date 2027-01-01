// H7 regression: gear and transactions through the same reference world entry points.
const assert=require('node:assert/strict');
const W=require('./world'),H=require('./hero'),C=require('./creatures');
const {KIND}=require('../compiler/kinds'),{THING}=require('../compiler/things');
const {A,B,DOWN,RIGHT,SELECT,UP}=H.PAD,F=H.math.scalar;
function fresh(shop=false,things=[0],equipment={}){
    const cols=42,rows=34,kind=new Uint8Array(cols*rows);
    for(let r=0;r<rows;r++){kind[r*cols]=KIND.border;kind[r*cols+cols-1]=KIND.border;}
    kind.fill(KIND.border,0,cols);kind.fill(KIND.border,cols*10,cols*11);
    kind[9*cols+2]=KIND.entrance;kind[9*cols+18]=KIND.exit;
    const path=Array.from({length:4},()=>Array(4).fill(shop?4:0));
    return W.createWorld(1,123,{equipment,map:{cols,rows,kind,look:new Uint8Array(kind.length),things:Uint8Array.from(things),path}});
}
function at(w,x=40,y=152,state=H.STATE.STANDING){
    Object.assign(w.hero,{x,y,vx:0,vy:0,ax:0,ay:0,state,fallTimer:0,pad:0,invincible:0});w.camera();
}
let tests=0;function test(name,fn){fn();tests++;console.log('PASS',name);}
test('acquire spring shoes and increase held jump height',()=>{
    const a=fresh(),b=fresh();at(a);at(b);b.spawn('springShoes',40,152);b.step(DOWN|B);
    assert.equal(b.held,null);assert.equal(b.equipment.springShoes,true);b.step(0);
    let minA=152,minB=152;
    for(let t=0;t<30;t++){
        a.step(A);b.step(A);minA=Math.min(minA,a.hero.y);minB=Math.min(minB,b.hero.y);
    }
    assert.ok(minA-minB>=12,`${minA},${minB}`);
});
test('gloves catch a sheer wall while falling',()=>{
    for(const gloves of [false,true]){
        const w=fresh(false,[0],{gloves});for(let r=4;r<10;r++)w.setKind(7,r,KIND.brick);
        at(w,107,104,H.STATE.FALLING);w.hero.vy=F(2);w.step(RIGHT);
        assert.equal(w.hero.state===H.STATE.HANGING,gloves);
    }
});
test('jetpack fuel on ground and thrust after jump release',()=>{
    const w=fresh(false,[0],{jetpack:true});at(w);w.step(A);assert.equal(w.hero.jetpackFuel,50);
    w.step(0);w.step(A);assert.equal(w.hero.jetpackFuel,49);assert.ok(w.hero.vy<0);
    w.hero.jetpackFuel=1;w.step(A);assert.equal(w.hero.jetpackFuel,0);w.step(A);assert.equal(w.hero.jetpackFuel,0);
});
test('cape toggles after jump release and prevents long-fall damage',()=>{
    const w=fresh(false,[0],{capePickup:true});at(w);w.step(A);w.step(0);w.step(A);assert.equal(w.hero.capeOpen,true);
    w.step(0);w.step(A);assert.equal(w.hero.capeOpen,false);
    at(w,40,40,H.STATE.FALLING);w.hero.capeOpen=true;w.hero.vy=F(6);w.hero.fallTimer=30;
    for(let i=0;i<160;i++)w.step();assert.equal(w.hero.hp,4);assert.equal(w.hero.capeOpen,false);
});
test('jetpack replaces a cape and drops the old gear',()=>{
    const w=fresh(false,[0],{capePickup:true});at(w);w.spawn('jetpack',40,152);w.step(DOWN|B);
    assert.equal(w.equipment.jetpack,true);assert.equal(w.equipment.capePickup,false);
    assert.ok(w.objects.some(o=>o.type==='capePickup'&&!o.cost));
});
test('parachute activates after fourteen falling steps',()=>{
    const w=fresh(false,[0],{paraPickup:true});at(w,40,40,H.STATE.FALLING);w.hero.vy=F(4);w.hero.fallTimer=14;
    w.step();assert.equal(w.hero.parachuteOpen,true);assert.equal(w.equipment.paraPickup,false);assert.ok(w.hero.vy<F(4));
});
test('shopkeeper throw hurts once at the first wall or floor',()=>{
    for(const wall of [true,false]){
        const w=fresh();if(wall)for(let r=8;r<10;r++)w.setKind(4,r,KIND.brick);
        at(w,wall?58:40,wall?144:148,H.STATE.FALLING);
        Object.assign(w.hero,{stunned:true,stunTimer:100,wallHurt:1,vx:wall?F(6):0,vy:wall?0:F(6)});
        w.step();assert.equal(w.hero.hp,3);assert.equal(w.hero.wallHurt,0);
        for(let i=0;i<5;i++)w.step();assert.equal(w.hero.hp,3);
    }
    const w=fresh();at(w,40,40,H.STATE.FALLING);
    Object.assign(w.hero,{stunned:true,stunTimer:100,wallHurt:1,fallTimer:16,vy:F(2)});
    w.step();assert.equal(w.hero.wallHurt,0);assert.equal(w.hero.hp,4);
});
test('mitt throws fast and flat; spike shoes triple damage',()=>{
    const w=fresh(false,[0],{mitt:true,spikeShoes:true});at(w);w.spawn('rock',40,152);w.step(DOWN|B);w.step(0);w.step(B);
    const rock=w.objects.find(o=>o.type==='rock');assert.ok(rock.vx>=F(12));assert.ok(Math.abs(rock.vy)<F(1));
    const enemy=w.spawn('caveman',112,144,{hp:3,status:1});at(w,120,146,H.STATE.FALLING);w.hero.vy=F(3);C.touch(enemy,w);assert.equal(enemy.hp,0);
});
test('mitt catches a fast rock and preserves the flat throw until contact',()=>{
    const w=fresh(false,[0],{mitt:true});at(w);
    const rock=w.spawn('rock',48,152,{vx:F(-8)});
    w.step();assert.equal(w.held,rock);assert.equal(rock.vx,0);assert.equal(rock.vy,0);
    w.step(B);assert.equal(rock.gravity,F(0.1));assert.equal(w.held,null);
    let touched=false;for(let i=0;i<70;i++){w.step();if(rock.gravity===F(0.6)){touched=true;break;}}
    assert.ok(touched);
});
test('free gear is acquired on pickup and duplicate gear leaves no held item',()=>{
    const w=fresh();
    for(const type of ['springShoes','gloves','spikeShoes','capePickup','paraPickup','mitt','compass','spectacles','paste','gloves']){
        at(w);const o=w.spawn(type,40,152);w.step(DOWN|B);
        assert.equal(w.equipment[type],true,type);assert.equal(w.held,null,type);assert.equal(o.dead,true,type);
        w.step(0);
    }
});
test('back gear replacement waits for room in a full object pool',()=>{
    const w=fresh(false,[0],{capePickup:true});at(w);
    for(let i=0;i<63;i++)w.spawn('rock',500,400);
    w.spawn('jetpack',40,152);w.step(DOWN|B);
    assert.equal(w.equipment.jetpack,true);assert.equal(w.equipment.capePickup,false);
    assert.deepEqual(w.waitingLoot,[['capePickup',40,152,0,-1]]);
    w.step();assert.equal(w.waitingLoot.length,0);assert.ok(w.objects.some(o=>o.type==='capePickup'));
});
test('paste: throwable bomb obeys sticky contact and fuse',()=>{
    const w=fresh(false,[0],{paste:true});at(w);w.setKind(4,9,KIND.brick);w.step(SELECT|B);
    const bomb=w.objects.find(o=>o.type==='bomb');assert.equal(bomb.sticky,true);
    for(let i=0;i<10;i++)w.step();assert.equal(bomb.vx,0);assert.equal(bomb.vy,0);assert.equal(bomb.fuse,109);
});
test('paste follows creature until it is removed',()=>{
    const w=fresh();at(w);const d=w.spawn('damsel',96,152,{status:5});
    const bomb=w.spawn('bomb',92,152,{vx:F(4),sticky:true,fuse:30});w.step();
    assert.equal(bomb.attachedId,d.id);d.x+=12;w.step();assert.equal(bomb.x,d.x+bomb.attachX);
    w.remove(d);w.step();assert.equal(bomb.attachedId,0);assert.equal(bomb.fuse,27);
});
test('ordinary projectiles pass a dead damsel while jar and skull strike her',()=>{
    for(const type of ['rock','arrow','jar','skull']){
        const w=fresh();at(w);const item=w.spawn(type,76,144,{vx:F(4)});
        w.spawn('damsel',84,144,{hp:0,status:99,deadBody:true});
        w.step();assert.equal(item.dead,false,type);
        assert.equal(item.vx,type==='jar'||type==='skull'?Math.round(F(4)*0.3):F(4),type);
    }
});
test('ghost turns a touched large gem into a fresh diamond',()=>{
    const w=fresh();at(w);const gem=w.spawn('rubyBig',90,148);
    w.spawn('ghost',80,144);w.step();
    const diamond=w.objects.find(o=>o.type==='diamond');assert.ok(diamond);assert.ok(gem.dead);
    assert.equal(diamond.value,5000);assert.equal(diamond.age,0);assert.equal(diamond.collectDelay,20);
});
test('boulder gold precedes a diamond from the same step',()=>{
    const w=fresh();at(w);
    const cell=9*w.cols+8;w.setKind(8,9,KIND.brick);w.goldCells[cell]=1;
    w.spawn('boulder',112,144,{vx:F(4.5),bounced:true});
    const gem=w.spawn('sapphireBig',90,148);
    w.spawn('ghost',80,144);

    w.step();
    assert.equal(w.kind[cell],KIND.empty);
    assert.ok(gem.dead);
    const loot=w.objects.filter(o=>['goldChunk','diamond'].includes(o.type));
    assert.deepEqual(loot.map(o=>o.type),['goldChunk','goldChunk','diamond']);
    assert.deepEqual([loot[2].x,loot[2].y],[90,148]);
});
test('spectacles reveal buried items; compass points offscreen',()=>{
    const w=fresh();at(w);w.setKind(4,9,KIND.brick);w.spawn('rock',72,152,{buried:true});
    const meta=Object.fromEntries(['sRock','sCompassRight'].map(name=>[name,{w:16,h:16,ox:8,oy:8,n:1}]));
    const view=require('./hero-view').makeView(meta,{rock:'sRock'},{},{});
    assert.ok(!view(w).some(o=>o.key==='sRock-0'));
    Object.assign(w.equipment,{spectacles:true,compass:true});
    assert.ok(view(w).some(o=>o.key==='sRock-0'));assert.ok(view(w).some(o=>o.key==='sCompassRight-0'));
});
test('generated prices, prize versus die face 2, and purchase',()=>{
    const list=[THING.shopkeeper,7,9,1,THING.mitt,2,9,1,THING.spectacles,3,9,1,THING.spikeShoes,4,9,1,THING.paraPickup,5,9,1,THING.dice,6,9,2,0];
    const w=fresh(true,list);for(const [type,cost] of [['mitt',4000],['spectacles',8000],['spikeShoes',4000],['paraPickup',2000]])
        assert.equal(w.objects.find(o=>o.type===type).cost,cost);
    assert.equal(w.objects.find(o=>o.type==='dice').prize,undefined);at(w);w.money=5000;w.step(DOWN|B);assert.equal(w.held?.type,'mitt');
    w.step(0);w.step(SELECT);assert.equal(w.money,5000);w.step(0);assert.equal(w.held,null);assert.equal(w.equipment.mitt,true);assert.equal(w.money,1000);assert.equal(w.stats.itemsBought,1);
});
test('held theft acquires gear, unpaid dropped stock stays an item',()=>{
    let w=fresh(true);at(w);const keeper=w.spawn('shopkeeper',112,144);w.spawn('gloves',40,152,{cost:8000,forSale:true});
    w.step(DOWN|B);w.path[1][0]=0;w.step();assert.equal(w.thiefLevel,2);assert.equal(w.equipment.gloves,true);assert.equal(keeper.status,2);
    w=fresh(true);at(w);w.spawn('shopkeeper',112,144);const gear=w.spawn('gloves',48,152,{cost:8000,forSale:true});
    w.path[1][0]=0;w.step();assert.equal(gear.cost,0);assert.equal(gear.dead,false);assert.equal(w.equipment.gloves,undefined);
});
test('seven moves prize out and generates high-end replacement',()=>{
    const w=fresh(true);at(w);w.spawn('shopkeeper',112,144,{style:6});w.money=2000;assert.ok(w.pay());
    w.spawn('dice',80,152,{die:3,rolled:true});w.spawn('dice',90,152,{die:4,rolled:true});
    const prize=w.spawn('jetpack',128,152,{prize:true,cost:20000});w.step();assert.equal(w.bet,0);
    assert.equal(prize.x,96);assert.equal(prize.cost,0);assert.equal(prize.prize,false);assert.equal(w.stats.diceGamesWon,1);
    assert.ok(w.objects.some(o=>o!==prize&&o.prize&&o.cost>0));
});
test('dice reroll angers keeper without paying the bet',()=>{
    const w=fresh(true);at(w);const keeper=w.spawn('shopkeeper',112,144,{style:6});w.money=2000;w.pay();
    w.spawn('dice',80,152,{die:5,rolled:true,rolling:true});w.spawn('dice',92,152,{die:5,rolled:true});
    w.step();assert.equal(keeper.status,2);assert.equal(w.thiefLevel,2);assert.equal(w.pendingMoney,0);
});
const tick=(w,n,p=0)=>{for(let i=0;i<n;i++)w.step(p);};
test('held key opens chest on contact and eye can be collected',()=>{
    const w=fresh();at(w);w.spawn('key',40,152);const chest=w.spawn('lockedChest',60,152);
    w.step(DOWN|B);assert.equal(w.held?.type,'key');at(w,55,152);w.step();
    assert.equal(chest.dead,true);assert.equal(w.held,null);
    const eye=w.objects.find(o=>o.type==='udjatEye');assert.ok(eye);at(w,eye.x,eye.y);w.step(DOWN|B);
    assert.equal(w.equipment.udjatEye,true);assert.ok(eye.dead);
});
function altar(w){w.setKind(7,9,KIND.sacAltarLeft);w.setKind(8,9,KIND.sacAltarRight);}
test('sacrifice requires twenty settled steps and awards the three favor tiers',()=>{
    const w=fresh();altar(w);at(w);
    const d=w.spawn('damsel',120,136,{status:2,counter:120});tick(w,20);
    assert.equal(w.favor,0);assert.equal(d.dead,false);w.step();assert.equal(w.favor,8);assert.ok(d.dead);assert.equal(w.kaliGift,1);
    assert.ok(w.objects.some(o=>o.type!=='damsel'&&o.x>=128&&o.x<144));
    for(let i=0;i<3;i++){w.spawn('damsel',120,136,{status:2,counter:120});tick(w,21);}
    assert.equal(w.favor,32);assert.equal(w.kaliGift,3);assert.equal(w.bombs,99);assert.equal(w.stats.sacrifices,4);
    assert.ok(w.objects.some(o=>o.type==='kapala'));
});
test('altar defilement destroys both halves and escalates punishment',()=>{
    const w=fresh();at(w);altar(w);w.spawn('kaliHead',120,80,{static:true});w.breakCell(7,9);
    assert.equal(w.kind[9*w.cols+8],KIND.empty);w.step();assert.equal(w.favor,-16);const legs=()=>w.objects.filter(o=>o.type==='spider').length;assert.equal(legs(),0);w.step();assert.equal(legs(),6);   // oKaliHead, alarm[0]=1: one step after
   
    altar(w);w.breakCell(8,9);w.step();assert.equal(w.kaliPunish,2);assert.ok(w.objects.some(o=>o.type==='ball'));
    altar(w);w.breakCell(7,9);w.step();assert.equal(w.kaliPunish,3);assert.equal(w.flags.dark,true);assert.ok(w.objects.some(o=>o.type==='ghost'));
});
test('boulder rolls through breakable side wall and remains solid',()=>{
    const w=fresh();at(w,40,152);w.setKind(8,9,KIND.brick);
    const b=w.spawn('boulder',100,144,{vx:F(4.5),bounced:true});tick(w,8);
    assert.equal(w.kind[9*w.cols+8],KIND.empty);assert.ok(b.x>114);assert.equal(w.map.point(b.x,b.y),true);
    assert.equal(w.kind[10*w.cols+8],KIND.border);assert.ok(w.map.blocks.some(p=>p.ownerId===b.id));
    at(w,b.x,b.y);w.step();assert.equal(w.hero.dead,true);
});
test('idol sale on smooth shop floor and delivery at exit',()=>{
    let w=fresh(true);at(w);w.setKind(4,10,KIND.shopSmooth);w.spawn('shopkeeper',88,144);
    const sold=w.spawn('goldIdol',72,156);w.step();assert.ok(sold.dead);assert.equal(w.pendingMoney,5000);
    w=fresh();at(w,w.exit.x,w.exit.y);const idol=w.spawn('goldIdol',w.hero.x,w.hero.y,{held:true});w.held=idol;w.step();
    assert.equal(w.pendingMoney,5000);assert.equal(w.held,null);assert.equal(w.exited,false);
    w.step(UP);assert.equal(w.exited,true);assert.equal(w.money,5000);assert.equal(w.pendingMoney,0);assert.equal(w.stats.idolsConverted,1);assert.equal(w.xmoney,5000);
    // UP already in the step of the sale: his money, but none of this level's (oPlayer1.gml 1042-1053, 2222, 2384)
    w=fresh();at(w,w.exit.x,w.exit.y);w.held=w.spawn('goldIdol',w.hero.x,w.hero.y,{held:true});w.step(UP);
    assert.equal(w.exited,true);assert.equal(w.money,5000);assert.equal(w.xmoney,0);assert.equal(w.stats.idolsConverted,1);
});
test('damsel enters door on contact and adds one life at transition',()=>{
    const w=fresh();at(w,w.exit.x,w.exit.y);const d=w.spawn('damsel',w.hero.x,w.hero.y,{held:true});w.held=d;
    w.step();assert.equal(w.rescued,1);assert.equal(w.hero.hp,4);assert.equal(w.held,null);assert.equal(d.status,4);
    assert.equal(w.exited,false);w.step(UP);assert.equal(w.exited,true);assert.equal(w.hero.hp,4);assert.equal(w.state.hp,5);assert.equal(w.score.damsels,1);
    const next=W.createWorld(2,123,{fixture:true,state:w.state});assert.equal(next.hero.hp,5);assert.equal(next.score.damsels,1);
});
test('money waits, counts by hundreds, and gold veins drop treasure',()=>{
    const w=fresh();at(w);w.spawn('goldBar',40,152);w.step();assert.equal(w.pendingMoney,500);assert.equal(w.money,0);
    tick(w,20);assert.equal(w.money,0);w.step();assert.equal(w.money,100);tick(w,4);assert.equal(w.money,500);
    assert.equal(w.xmoney,500);assert.equal(w.stats.moneyCollected,500);assert.equal(w.score.money,500);
    w.setKind(8,8,KIND.brick);w.goldCells[8*w.cols+8]=2;w.breakCell(8,8);
    assert.equal(w.objects.filter(o=>o.type==='goldChunk').length,2);
    assert.equal(w.waitingLoot.length,2);w.step();
    assert.equal(w.objects.filter(o=>o.type==='goldChunk').length,3);assert.equal(w.objects.filter(o=>o.type==='goldNugget').length,1);
    assert.equal(w.waitingLoot.length,0);
});
function take(w,type){at(w);w.spawn(type,w.hero.x,w.hero.y);w.step(DOWN|B);w.step(0);assert.equal(w.held?.type,type);}
test('pistol and shotgun retain weapon, fire one or six bullets and cool down',()=>{
    for(const [type,count,cooldown] of [['pistol',1,20],['shotgun',6,40]]){
        const w=fresh();take(w,type);w.step(B);assert.equal(w.weaponCooldown,cooldown);assert.equal(w.held.type,type);
        assert.equal(w.objects.filter(o=>o.type==='bullet').length,count);assert.ok(w.hero.vx<0);
        w.step(0);w.step(B);assert.equal(w.weaponCooldown,cooldown-2);assert.equal(w.objects.filter(o=>o.type==='bullet').length,count);
    }
});
test('machete: back in steps 1-3, the mattock 1-4, over his head and before him in 5-10, each step a blow',()=>{
    // One creature at a time stands still in the way: which steps of the swing take life from it.
    const steps=(x,y,facing=1,type='machete')=>{
        const w=fresh();take(w,type);at(w,200,152);w.hero.facing=facing;const out=[];
        const d=w.spawn('snake',192+x,144+y,{hp:100});
        for(let i=0;i<14;i++){Object.assign(d,{x:192+x,y:144+y,hp:100});w.hero.invincible=9;w.step(i?0:B);if(d.hp<100)out.push(i);assert.equal(w.hero.whipping,i<(type==='mattock'?11:10));assert.equal(w.hero.whipTimer,Math.max(0,(type==='mattock'?12:11)-i));}
        return out.join();
    };
    assert.equal(steps(-20,0),'1,2,3');assert.equal(steps(20,0,-1),'1,2,3');
    assert.equal(steps(22,0),'7,10');assert.equal(steps(-22,0,-1),'7,10');
    assert.equal(steps(0,-26),'5,6,8,9');
    assert.equal(steps(-20,0,1,'mattock'),'1,2,3,4');assert.equal(steps(20,0,1,'mattock'),'5,6,7,8,9,10,11');
});
test('mattock digs once, after ten steps, and what it cannot break saves the cell below',()=>{
    let w=fresh();at(w,48,152);w.spawn('mattock',48,152);w.step(DOWN|B);w.step(0);w.setKind(4,9,KIND.brick);
    w.step(B);assert.equal(w.hero.cantJump,20);tick(w,9);assert.equal(w.kind[9*w.cols+4],KIND.brick);w.step();assert.equal(w.kind[9*w.cols+4],KIND.empty);
    w=fresh();at(w,48,152);w.setKind(4,10,KIND.brick);w.spawn('mattock',48,152);w.step(DOWN|B);w.step();w.step(B);tick(w,10);assert.equal(w.kind[10*w.cols+4],KIND.empty);
    w=fresh();at(w,48,152);w.setKind(4,10,KIND.brick);w.setKind(4,9,KIND.border);w.spawn('mattock',48,152);w.step(DOWN|B);w.step();w.step(B);tick(w,10);assert.equal(w.kind[10*w.cols+4],KIND.brick);
    w=fresh();at(w,48,152);const block=w.spawn('pushBlock',64,144,{ox:0,oy:0,w:16,h:16,movable:true});w.map.blocks.push(block);
    w.spawn('mattock',48,152);w.step(DOWN|B);w.step();w.step(B);tick(w,9);assert.equal(w.map.blocks.length,1);w.step();assert.equal(w.map.blocks.length,0);
});
test('mattock in the air does nothing; one swing in twenty that digs breaks it',()=>{
    let w=fresh();take(w,'mattock');at(w,200,100,H.STATE.FALLING);w.step(B);assert.equal(w.hero.whipping,false);
    let broke=0;for(let seed=1;seed<=200;seed++){
        w=W.createWorld(1,seed*77,{fixture:true});at(w,48,152);w.spawn('mattock',48,152);w.step(DOWN|B);w.step();w.setKind(4,9,KIND.brick);w.step(B);tick(w,10);
        if(!w.held){broke++;assert.ok(w.objects.some(o=>o.type==='mattockHead'));}
    }
    assert.ok(broke>2&&broke<25,String(broke));
});
test('machete kills a caveman in two steps, stunned or not; the whip leaves a stunned one alone',()=>{
    let w=fresh();take(w,'machete');at(w,200,152);w.hero.facing=-1;const c=w.spawn('caveman',208,144,{status:98,counter:99});
    w.step(B);assert.equal(c.hp,3);w.step();assert.equal(c.hp,1);w.step();assert.equal(c.status,99);
    w=fresh();at(w,200,152);const d=w.spawn('caveman',208,144,{status:98,counter:99});w.step(B);tick(w,11);assert.equal(d.hp,3);
});
test('machete cuts webs and breaks a jar only on the way down',()=>{
    let w=fresh();take(w,'machete');at(w,200,152);w.setKind(13,8,KIND.web);w.step(B);tick(w,5);assert.equal(w.kind[8*w.cols+13],KIND.web);w.step();assert.equal(w.kind[8*w.cols+13],KIND.empty);
    w=fresh();take(w,'machete');at(w,200,152);w.hero.facing=-1;const jar=w.spawn('jar',212,150,{static:true});w.step(B);tick(w,11);assert.equal(jar.dead,false);
});
test('damsel: ten steps between two blows of a machete',()=>{
    const w=fresh();take(w,'machete');const d=w.spawn('damsel',56,152,{status:5});w.step(B);tick(w,10);assert.equal(d.hp,2);
});
test('bow: six arrows, drawn in 61 steps, without DOWN; let go or stunned it shoots',()=>{
    let w=fresh();take(w,'bow');assert.equal(w.arrows,6);w.step(DOWN|B);assert.equal(w.bowArmed,false);
    w=fresh();take(w,'bow');w.step(B);tick(w,10,B);assert.equal(w.bowArmed,true);assert.equal(w.bowStrength,11*51);
    tick(w,49,B);assert.equal(w.bowStrength,60*51);tick(w,9,B);assert.equal(w.bowStrength,61*51);
    w.step();const a=w.objects.find(o=>o.type==='arrow');assert.ok(a.vx>12*256);assert.equal(w.arrows,5);assert.equal(w.bowArmed,false);assert.equal(w.weaponCooldown,10);
    w=fresh();take(w,'bow');w.step(B);tick(w,5,B);Object.assign(w.hero,{stunned:true,stunTimer:9});w.step(B);
    assert.equal(w.held,null);assert.equal(w.arrows,5);assert.ok(w.objects.some(o=>o.type==='arrow'));
});
test('bomb arrow: only with the bow drawn fully, costs no bomb, rings after 80 steps',()=>{
    let w=fresh();take(w,'bow');w.step(B);tick(w,10,B);w.step(SELECT|B);assert.equal(w.bombArrowFuse,0);
    tick(w,60,B);w.step(SELECT|B);assert.equal(w.bombArrowFuse,81);assert.equal(w.bombs,4);tick(w,4,B);w.step();
    const a=w.objects.find(o=>o.type==='arrow');assert.equal(a.fuse,75);tick(w,75);assert.ok(w.objects.some(o=>o.type==='explosion'));
    w=fresh();take(w,'bow');tick(w,62,B);w.step(SELECT|B);tick(w,80,B);assert.equal(w.hero.dead,false);tick(w,4,B);assert.equal(w.hero.dead,true);
});
test('arrows that lie still come back into the bow, one a step, the nearest first',()=>{
    const w=fresh();take(w,'bow');const a=w.spawn('arrow',w.hero.x+7,155),b=w.spawn('arrow',w.hero.x+3,155);tick(w,2);
    assert.ok(a.dead&&b.dead);assert.equal(w.arrows,8);
    const far=w.spawn('arrow',w.hero.x+5,155,{stuck:true,static:true}),c=w.spawn('arrow',w.hero.x+9,155);tick(w,3);assert.equal(far.dead,false);assert.equal(c.dead,false);assert.equal(w.arrows,8);
});
test('bullets break jars and skulls and fly on; a web ball stops at a thing and is a web five steps later',()=>{
    let w=fresh();take(w,'pistol');const jar=w.spawn('jar',w.hero.x+30,150,{static:true}),skull=w.spawn('skull',w.hero.x+50,150,{static:true});w.step(B);tick(w,8);
    assert.ok(jar.dead);assert.ok(skull.dead);assert.ok(w.objects.some(o=>o.type==='bullet'));
    w=fresh();take(w,'webCannon');w.spawn('rock',w.hero.x+40,150,{static:true});w.step(B);let n=0;while(w.objects.some(o=>o.type==='webBall')&&++n<40)w.step();
    assert.ok(n>6&&n<12,String(n));assert.ok(w.kind.includes(KIND.web));
});
test('teleporter moves a whole number of blocks and web cannon fires',()=>{
    let w=fresh();take(w,'teleporter');const x=w.hero.x;w.step(B);assert.ok(w.hero.x-x>=64&&w.hero.x-x<=128);assert.equal((w.hero.x-x)%16,0);assert.equal(w.held.type,'teleporter');
    w=fresh();take(w,'webCannon');w.step(B);assert.equal(w.weaponCooldown,20);assert.ok(w.objects.some(o=>o.type==='webBall'));
});
test('Kapala collects nine eligible blood drops for one life',()=>{
    const w=fresh(false,[0],{kapala:true});at(w);for(let i=0;i<9;i++)w.spawn('blood',40,152,{age:4,half:1,top:1,bottom:1});
    w.step();assert.equal(w.hero.hp,5);assert.equal(w.bloodLevel,0);
});
test('flare crate opens three flares and a flare lights dark cells',()=>{
    const w=fresh();at(w);const crate=w.spawn('flareCrate',40,152);w.step(UP|B);
    assert.ok(crate.dead);assert.equal(w.objects.filter(o=>o.type==='flare').length,3);
    w.flags.dark=true;const view=require('./hero-view').makeView({}, {}, {}, {},{
        oFlare:{radius:96,dx:0,dy:0,distancePenalty:0}
    });
    const x=160-w.displayX,y=144-w.displayY+24;
    const masked=()=>view(w).some(o=>o.type==='rect'&&o.color==='#000000'&&o.w===8&&o.h===8&&o.x===x&&o.y===y);
    assert.ok(masked());Object.assign(w.objects.find(o=>o.type==='flare'),{x:164,y:148});assert.equal(masked(),false);
});
test('blast arms an unarmed bomb in the explosion bounds',()=>{
    const w=fresh();at(w);const bomb=w.spawn('bomb',104,132);w.detonate(w.spawn('bomb',100,132));w.step();
    assert.ok(bomb.fuse>=4&&bomb.fuse<=8);assert.equal(bomb.dead,false);
});
test('stun counts only after a step that ended without sideways speed',()=>{
    const w=fresh();at(w,200,100,H.STATE.FALLING);const h=w.hero;Object.assign(h,{stunned:true,stunTimer:3,vx:F(2)});
    for(let i=0;i<4;i++){w.step();assert.equal(h.stunTimer,3);assert.ok(h.vx);}
    // In the air, falling, but not to the side: it counts, from the step after.
    at(w,200,60,H.STATE.FALLING);Object.assign(h,{stunned:true,stunTimer:3,lying:false});
    w.step();assert.equal(h.stunTimer,3);w.step();assert.equal(h.stunTimer,2);w.step();w.step();assert.equal(h.stunned,false);assert.equal(h.stunTimer,0);assert.ok(h.vy>0);
});
test('a blast on one who lies: his picture flies at once, no count',()=>{
    const w=fresh();at(w,200,152);const h=w.hero;Object.assign(h,{hp:50,stunned:true,stunTimer:9,lying:true});
    w.detonate(w.spawn('bomb',204,148));w.step();assert.equal(h.stunTimer,100);w.step();assert.equal(h.stunTimer,100);
});
test('bounced ends when he can move again: the next stun falls slowly at first',()=>{
    const w=fresh();at(w);w.hero.bounced=true;w.step();assert.equal(w.hero.bounced,false);
});
test('a thing partly in the floor or a wall comes out a pixel a step, one with its middle in it stays',()=>{
    const w=fresh();at(w);const low=w.spawn('rock',120,157),deep=w.spawn('rock',150,162);
    const seen=[];for(let i=0;i<4;i++){w.step();seen.push(low.y);}
    assert.deepEqual(seen,[157-1,156,156,156]);assert.equal(deep.y,162);assert.equal(low.x,120);
});
// --- H8d1: shops as in the original ---
const oneShop=(level,things=[THING.shopkeeper,7,9,1,0])=>{   // one room is a shop: x to 175, y 144-271
    const base=fresh(),path=Array.from({length:4},()=>Array(4).fill(0));path[1][0]=4;
    return W.createWorld(level,123,{map:{cols:base.cols,rows:base.rows,kind:base.kind.slice(),look:base.look.slice(),things:Uint8Array.from(things),path}});
};
test('ten per cent more for each level after the second, not for prizes and the damsel',()=>{
    const list=[THING.shopkeeper,7,9,1,THING.bombBag,2,9,1,THING.jetpack,3,9,1,THING.mitt,4,9,2,THING.damsel,5,9,1,0];
    for(const [level,bag,jet,lady] of [[1,2500,20000,15000],[2,2500,20000,30000],[3,2750,22000,45000],[4,3000,24000,60000]]){
        const w=oneShop(level,list),cost=t=>w.objects.find(o=>o.type===t).cost;
        assert.deepEqual([cost('bombBag'),cost('jetpack'),cost('mitt'),cost('damsel')],[bag,jet,4000,lady]);
    }
});
test('out of the shop face first: the thing is 4 pixels ahead, free but not put on; backwards it is',()=>{
    for(const facing of [1,-1]){
        const w=oneShop(1);at(w,170,152);w.objects.find(o=>o.type==='shopkeeper').x=60;
        const gear=w.spawn('gloves',170,152,{cost:8000,forSale:true,held:true});w.held=gear;w.hero.facing=facing;w.step();
        w.hero.x=facing>0?173:176;w.step();w.step();
        assert.equal(w.thiefLevel,2);assert.equal(!!w.equipment.gloves,facing<0);assert.equal(w.held===gear,facing>0);assert.equal(gear.cost,0);
        assert.equal(w.say,W.SAY.thief);
    }
});
test('a prize leaves the shop only with him',()=>{
    const w=oneShop(1);at(w,170,152);const prize=w.spawn('pistol',190,152,{cost:5000,forSale:false,prize:true});w.step();
    assert.equal(prize.cost,5000);assert.equal(w.thiefLevel,0);at(w,186,152);w.step(DOWN|B);assert.equal(w.held,prize);w.step();
    assert.equal(prize.cost,0);assert.equal(w.thiefLevel,2);assert.equal(w.held,prize);
});
test('one press pays and bets; too poor for the damsel is too poor for a kiss',()=>{
    let w=fresh(true);at(w);w.spawn('shopkeeper',112,144,{style:6});w.money=6000;const p=w.spawn('mitt',40,152,{cost:4000,prize:true,held:true});w.held=p;
    assert.ok(w.pay());assert.equal(w.equipment.mitt,true);assert.equal(w.bet,1500);assert.equal(w.money,500);
    w=fresh(true);at(w);w.spawn('shopkeeper',112,144,{style:7});w.money=6000;const d=w.spawn('damsel',44,152,{extra:1,cost:15000,forSale:true,held:true});w.held=d;
    assert.ok(w.pay());assert.equal(w.held,null);assert.equal(w.money,6000);assert.equal(w.hero.hp,4);assert.equal(w.say,W.SAY.needKiss|128);   // 128: her own price, he was too poor for what he held
   
    w.pay();assert.equal(w.money,1000);assert.equal(w.hero.hp,5);assert.equal(d.status,6);
});
test('a die that still bounces fast is no second roll',()=>{
    const w=fresh(true);at(w);const keeper=w.spawn('shopkeeper',112,144,{style:6});w.money=2000;w.pay();
    const die=w.spawn('dice',80,152,{die:5,rolled:true,rolling:true,vx:F(8)});w.step();
    assert.ok(Math.abs(die.vx)>F(2));assert.equal(keeper.status===2,false);assert.equal(die.rolling,true);
    for(let i=0;i<40;i++)w.step();assert.equal(w.thiefLevel,2);
});
test('height of what he carries',()=>{
    for(const [type,y,duck] of [['rock',154,156],['dice',150,152],['chest',148,150],['bombBox',148,150]]){
        const w=fresh();at(w);const o=w.spawn(type,40,152,{held:true});w.held=o;w.step();assert.equal(o.y,y,type);
        at(w,40,152,H.STATE.DUCKING);w.step(DOWN);w.step(DOWN);if(w.hero.state===H.STATE.DUCKING)assert.equal(o.y,duck,type);
    }
});
test('bodies: only without a thing in reach, and not past one that lives',()=>{
    let w=fresh();at(w);const body=w.spawn('caveman',36,144,{status:98,counter:200}),rock=w.spawn('rock',50,152);w.step(DOWN|B);assert.equal(w.held,rock);
    w=fresh();at(w);const b=w.spawn('caveman',36,144,{status:98,counter:200});w.step(DOWN|B);assert.equal(w.held,b);
    w=fresh();at(w);w.spawn('caveman',30,144,{status:98,counter:200});w.spawn('snake',38,144);w.step(DOWN|B);assert.equal(w.held,null);
});
console.log(tests,'H7 checks passed');
