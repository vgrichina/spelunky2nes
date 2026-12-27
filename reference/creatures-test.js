// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
const assert=require('node:assert/strict');
const W=require('./world'),H=require('./hero'),C=require('./creatures');
const {KIND}=require('../compiler/kinds');
const F=H.math.scalar;
function fresh(level=1,shop=false){
    const cols=42,rows=34,kind=new Uint8Array(cols*rows);
    for(let r=0;r<rows;r++){kind[r*cols]=KIND.border;kind[r*cols+cols-1]=KIND.border;}
    kind.fill(KIND.border,0,cols);kind.fill(KIND.border,cols*10,cols*11);
    kind[9*cols+2]=KIND.entrance;kind[9*cols+18]=KIND.exit;
    const path=Array.from({length:4},()=>Array(4).fill(shop?4:0));
    return W.createWorld(level,123,{map:{cols,rows,kind,look:new Uint8Array(kind.length),things:Uint8Array.of(0),path}});
}
function at(w,x,y,status=H.STATE.STANDING){
    Object.assign(w.hero,{x,y,vx:0,vy:0,state:status,fallTimer:0,pad:0,invincible:0});w.camera();
}
const tick=(w,n,p=0)=>{for(let i=0;i<n;i++)w.step(p);};
let tests=0;
function test(name,fn){fn();console.log('PASS',name);tests++;}
test('direction table 103040 vectors',()=>{
    let max=0,angle=0,minLen=2,maxLen=0;
    for(let dx=-160;dx<=160;dx++)for(let dy=-160;dy<=160;dy++){
        if(!dx&&!dy)continue;
        const [x,y]=C.direction(dx,dy),n=Math.hypot(dx,dy),l=Math.hypot(x,y);
        max=Math.max(max,Math.hypot(x/256-dx/n,y/256-dy/n));
        angle=Math.max(angle,Math.acos(Math.min(1,(x*dx+y*dy)/(l*n)))*180/Math.PI);
        minLen=Math.min(minLen,l/256);maxLen=Math.max(maxLen,l/256);
    }
    console.log({maxUnitVectorError:max,maxAngleDegrees:angle,minLen,maxLen});
    assert.ok(max<0.03);assert.ok(angle<1.7);
});
test('snake wake, wall and edge turn',()=>{
    const w=fresh(),o=w.spawn('snake',112,144);at(w,40,152);
    tick(w,1);assert.equal(o.status,1);
    o.x=130;o.y=144;o.vx=0;o.facing=1;w.setKind(9,9,KIND.brick);
    w.step();assert.equal(o.facing,-1);
    w.setKind(9,9,KIND.empty);w.setKind(9,10,KIND.empty);
    o.x=128;o.vx=0;o.facing=1;o.status=1;w.step();assert.equal(o.facing,-1);
});
test('bat ceiling wake, attack and wall avoidance',()=>{
    const w=fresh(),o=w.spawn('bat',112,112);w.setKind(7,6,KIND.brick);
    at(w,120,152);w.step();assert.equal(o.status,1);
    w.step();assert.ok(o.vy>0);
    o.x=130;o.y=112;o.vx=F(1);w.setKind(9,7,KIND.brick);at(w,180,152);
    w.step();assert.equal(o.vx,0);
});
test('hanging small and giant spiders drop and hop',()=>{
    for(const [hang,body] of [['spiderHang','spider'],['giantSpiderHang','giantSpider']]){
        const w=fresh();w.setKind(7,4,KIND.brick);at(w,hang==='spiderHang'?120:128,152);
        w.spawn(hang,112,80);w.step();
        const o=w.objects.find(o=>o.type===body);assert.ok(o);
        assert.equal(o.hp,body==='giantSpider'?10:1);
        o.y=body==='giantSpider'?128:144;o.status=1;o.vx=o.vy=0;at(w,200,152);
        w.step();assert.ok(o.vy<0||o.status===0);
    }
});
test('spiders reverse constrained crawl, squirt web ball',()=>{
    const w=fresh(),o=w.spawn('giantSpider',112,128,{hp:10,status:5,counter:1,squirt:0});
    at(w,40,152);w.step();assert.ok(w.objects.some(p=>p.type==='webBall'));
    o.status=3;o.x=114;o.y=128;o.vx=0;o.vy=0;
    w.setKind(7,8,KIND.brick);w.setKind(8,8,KIND.brick);w.setKind(9,9,KIND.brick);
    w.step();assert.equal(o.status,3);assert.equal(o.vx,-256);
});
test('caveman sight group attack and wall reversal',()=>{
    const w=fresh(),o=w.spawn('caveman',112,144,{status:1,facing:1,vx:0}),p=w.spawn('caveman',90,144,{status:0});
    at(w,170,152);w.spawn('sight',160,144,{vx:F(10)});w.step();
    assert.equal(o.status,2);assert.equal(p.status,2);
    o.x=130;o.y=144;o.vx=0;o.facing=1;w.setKind(9,9,KIND.brick);w.step();
    assert.equal(o.facing,-1);
});
test('enemy sight moves outside the view and expires',()=>{
    const w=fresh(),s=w.spawn('sight',400,80,{vx:F(10)});
    w.step();assert.equal(s.active,false);assert.equal(s.x,410);
    tick(w,13);assert.equal(s.dead,true);
});
test('fake bones awaken skeleton, walk and turn at wall',()=>{
    const w=fresh();at(w,140,152);w.spawn('fakeBones',112,144);tick(w,22);
    const o=w.objects.find(o=>o.type==='skeleton');assert.ok(o);
    o.status=1;o.x=130;o.y=144;o.vx=0;o.facing=1;w.setKind(9,9,KIND.brick);
    w.step();assert.equal(o.facing,-1);
});
test('scarab escapes hero and collects',()=>{
    const w=fresh(),o=w.spawn('scarab',112,120,{counter:0});at(w,150,152);
    w.step();assert.ok(o.vx<0&&o.vy<0);
    at(w,o.x+8,o.y+8);o.vx=o.vy=0;o.counter=10;const life=w.hero.hp;
    w.step();assert.ok(o.dead);assert.equal(w.pendingMoney,4000);assert.equal(w.money,0);assert.equal(w.hero.hp,life);
    tick(w,20);assert.equal(w.money,0);tick(w,40);assert.equal(w.money,4000);assert.equal(w.pendingMoney,0);
});
for(const type of ['snake','bat','spider','giantSpider','caveman','skeleton','shopkeeper']){
    test(type+' body contact, whip, stomp, bomb',()=>{
        let w=fresh(),big=type==='giantSpider',o=w.spawn(type,112,big?128:144,
            {hp:big?1:type==='caveman'?3:type==='shopkeeper'?20:1,status:type==='shopkeeper'?2:1,hasGun:false,hit:0,vx:0});
        at(w,112+(big?16:8),152);C.touch(o,w);
        assert.ok(w.hero.hp<4||w.hero.stunned);
        w=fresh();o=w.spawn(type,112,big?128:144,{hp:1,hit:0,status:1,vx:0});
        w.damage(o,1);if(type==='shopkeeper')assert.equal(o.hp,1);else assert.ok(o.dead||o.deadBody);
        w=fresh();o=w.spawn(type,112,big?128:144,{hp:1,hit:0,status:1});
        at(w,112+(big?16:8),big?142:146,H.STATE.FALLING);w.hero.fallTimer=16;w.hero.vy=F(3);
        C.touch(o,w);
        assert.ok(o.dead||o.deadBody);assert.ok(w.hero.vy<0);
        w=fresh();o=w.spawn(type,112,big?128:144,{hp:big?10:type==='shopkeeper'?20:1,hit:0});
        const bomb=w.spawn('bomb',120,152);w.detonate(bomb);tick(w,4);
        assert.ok(o.dead||o.deadBody);
    });
}
test('shop follows, buys, steals, fires, dice and kiss',()=>{
    let w=fresh(1,true),s=w.spawn('shopkeeper',112,144,{style:1,vx:0});
    let item=w.spawn('rock',56,152,{cost:500,forSale:true,held:true});w.held=item;w.money=1000;
    w.step();assert.equal(s.status,5);assert.equal(w.pay(),true);assert.equal(w.money,500);assert.equal(item.cost,0);
    item.cost=500;item.forSale=true;w.path[1][0]=0;w.step();assert.equal(s.status,2);assert.equal(w.thiefLevel,2);
    at(w,170,152);s.facing=1;s.turn=0;s.x=112;s.y=144;s.vx=0;s.firing=0;w.step();assert.ok(w.objects.some(o=>o.type==='bullet'));
    w=fresh(1,true);s=w.spawn('shopkeeper',112,144,{style:6});w.money=2000;assert.ok(w.pay());
    w.spawn('dice',80,152,{die:4,rolled:true});w.spawn('dice',90,152,{die:5,rolled:true});
    w.step();assert.equal(w.bet,0);assert.equal(w.money,500);assert.equal(w.pendingMoney,3000);
    tick(w,50);assert.equal(w.money,3500);assert.equal(w.pendingMoney,0);
    w=fresh(1,true);w.spawn('shopkeeper',112,144,{style:7});w.money=6000;
    const d=w.spawn('damsel',44,152,{forSale:true,cost:15000,status:5});
    assert.ok(w.pay());assert.equal(d.status,6);assert.equal(w.hero.hp,5);assert.equal(w.money,1000);
});
test('damsel pickup, throw, recover and rescue',()=>{
    const w=fresh(),d=w.spawn('damsel',44,152);w.step(H.PAD.DOWN|H.PAD.B);assert.equal(w.held,d);
    w.step(0);w.step(H.PAD.B);assert.equal(w.held,null);assert.equal(d.status,2);
    d.x=w.exit.x;d.y=w.exit.y;d.vx=d.vy=0;d.status=2;d.counter=1;w.step();w.step();
    assert.equal(w.rescued,1);assert.equal(d.status,4);
    w.damage(d,1);assert.equal(d.hp,4);
    // oDamsel.gml, collision_point: the exit's left and upper edge are in it, the right and the lower one are not
    for(const [dx,dy,out] of [[-9,0,0],[-8,0,1],[7,0,1],[8,0,0],[0,-9,0],[0,-8,1],[0,7,1],[0,8,0]]){
        const w=fresh(),x=w.exit.x+dx,y=w.exit.y+dy,d=w.spawn('damsel',x,y,{status:0});at(w,40,152);
        require('./creatures').step(d,w);if(!out){assert.equal(d.x,x);assert.equal(d.y,y);}
        assert.equal(w.rescued,out,`damsel at ${dx},${dy}`);
    }
});
test('ghost timer, phasing, contact and immunity',()=>{
    const w=fresh(2);w.time=3600;w.step();assert.ok(w.ghostWarning);
    w.time=4500;w.step();const o=w.objects.find(o=>o.type==='ghost');assert.ok(o);
    w.damage(o,100);w.damage(o,100,'bomb');assert.equal(o.hp,1);
    const old=o.x;at(w,120,152);tick(w,6);assert.ok(o.x>old);
    o.x=w.hero.x-8;o.y=w.hero.y-8;w.hero.invincible=0;w.step();assert.ok(w.hero.dead);
});
test('small spider side probe and scarab wall bounce',()=>{
    const w=fresh();at(w,40,152);w.setKind(9,7,KIND.brick);
    const spider=w.spawn('spider',129,112,{status:2,counter:10,vx:0,vy:0});
    w.step();assert.equal(spider.vx,256);
    const scarab=w.spawn('scarab',132,112,{counter:10,vx:512,vy:0});
    w.step();assert.ok(scarab.vx<0);
});
test('scarab and damsel weapon exceptions',()=>{
    let w=fresh(),o=w.spawn('scarab',120,136);w.damage(o,1);assert.ok(o.dead);
    w=fresh();o=w.spawn('scarab',120,136);w.detonate(w.spawn('bomb',120,136));w.step();assert.ok(o.dead);
    w=fresh();const d=w.spawn('damsel',120,152,{status:1});
    w.damage(d,1);assert.equal(d.hp,4);at(w,120,150,H.STATE.FALLING);C.touch(d,w);assert.equal(d.hp,4);
    w.detonate(w.spawn('bomb',120,152));w.step();
    assert.equal(d.status,2);assert.equal(w.stats.kills,0);
    for(let i=0;i<80&&d.status===2;i++)w.step();
    assert.equal(d.status,99);assert.equal(w.stats.kills,1);
});
test('damsel runs into wall and turns, carried rescue',()=>{
    const w=fresh(),o=w.spawn('damsel',140,152,{status:1,facing:1,vx:0});
    w.setKind(9,9,KIND.brick);w.step();assert.equal(o.facing,-1);
    w.held=o;o.held=true;at(w,w.exit.x,w.exit.y);w.step(H.PAD.UP);
    assert.equal(w.rescued,1);assert.equal(w.hero.hp,4);assert.equal(w.state.hp,5);
});
test('view sleeping and waking',()=>{
    const w=fresh(),o=w.spawn('snake',480,144,{vx:0});
    at(w,40,152);w.step();assert.equal(o.active,false);
    at(w,480,152);w.step();assert.equal(o.active,true);
});
test('generated runs replay with same active order and RNG',()=>{
    for(let seed=1;seed<=4;seed++){
        const a=W.createWorld(2,seed),b=W.createWorld(2,seed);
        for(let i=0;i<600;i++){
            const input=i%120<40?H.PAD.RIGHT:i%120<60?H.PAD.RIGHT|H.PAD.A:
                i%120<80?H.PAD.LEFT|H.PAD.B:i%120===90?H.PAD.SELECT|H.PAD.B:0;
            a.step(input);b.step(input);
        }
        assert.deepEqual(a.hero,b.hero);assert.deepEqual(a.objects,b.objects);assert.deepEqual(a.kind,b.kind);
        assert.equal(a.money,b.money);
    }
});
test('whip on a dead shopkeeper: he hops and stays dead',()=>{
    const w=fresh(),o=w.spawn('shopkeeper',112,144,{status:99,hp:0,deadBody:true});at(w,150,152);
    w.damage(o,1,'whip',100);assert.equal(o.vy,-512);
    for(let i=0;i<120;i++){assert.ok(o.status>=98);w.step();}
    assert.equal(o.status,99);
    const p=fresh(),live=p.spawn('shopkeeper',112,144,{status:98,counter:9});p.damage(live,1,'whip');assert.equal(live.status,2);
});
test('a shot damsel counts only after contact',()=>{
    for(const web of [false,true]){
        const w=fresh(),o=w.spawn('damsel',112,112,{status:5});at(w,40,152);
        w.damage(o,4,'bullet');o.vy=F(-6);
        tick(w,4);
        assert.equal(o.status,2);
        assert.deepEqual([w.stats.kills,w.stats.damselsKilled,w.stats.damselsKilledTotal],[0,0,0]);
        if(web)w.setKind(o.x>>4,o.y>>4,KIND.web);
        for(let i=0;i<80&&o.status===2;i++)w.step();
        assert.equal(o.status,99);
        assert.deepEqual([w.stats.kills,w.stats.damselsKilled,w.stats.damselsKilledTotal],[1,1,1]);
        w.damage(o,4,'bullet');o.vy=F(-6);tick(w,80);
        assert.equal(o.status,99);
        assert.deepEqual([w.stats.kills,w.stats.damselsKilled,w.stats.damselsKilledTotal],[1,1,1]);
    }
});
test('spikes and lava lose a damsel without a kill',()=>{
    const w=fresh(),o=w.spawn('damsel',112,93,{vy:F(3)});at(w,40,152);
    w.setKind(7,6,KIND.spikes);
    tick(w,1);
    assert.equal(o.status,99);assert.equal(o.hp,0);
    tick(w,20);
    assert.deepEqual([w.stats.kills,w.stats.damselsKilled,w.stats.damselsKilledTotal],[0,0,1]);
    const t=fresh(13),p=t.spawn('damsel',112,93);at(t,40,152);
    t.setKind(7,6,KIND.lava);require('./area-temple').lavaTakes(t);
    assert.equal(p.status,99);assert.equal(p.hp,0);
    require('./area-temple').lavaTakes(t);
    assert.deepEqual([t.stats.kills,t.stats.damselsKilled,t.stats.damselsKilledTotal],[0,0,1]);
});
test('spikes give neither a snake kill nor a run kill',()=>{
    const w=fresh(),o=w.spawn('snake',104,80,{vx:0,vy:F(3)});at(w,40,152);
    w.setKind(7,6,KIND.spikes);w.step();
    assert.ok(o.dead);assert.equal(w.stats.kills,0);assert.equal(w.stats.snakeKills??0,0);
});
test('crushing credits only a living damsel and removes her',()=>{
    for(const hp of [4,0]){
        const w=fresh(),o=w.spawn('damsel',112,104,{hp,status:hp?5:2});at(w,40,152);
        w.setKind(7,6,KIND.brick);w.step();
        assert.ok(o.dead);
        const count=Number(hp>0);
        assert.deepEqual([w.stats.kills,w.stats.damselsKilled,w.stats.damselsKilledTotal],[count,count,count]);
    }
});
test('dead damsel hit again never runs',()=>{
    for(const source of ['projectile','bullet','bomb']){
        const w=fresh(),o=w.spawn('damsel',112,152,{status:99,hp:0,deadBody:true,vx:0,vy:0});at(w,40,152);
        w.damage(o,1,source,100);assert.equal(o.status,2);o.vy=-512;
        for(let i=0;i<300;i++){w.step();assert.notEqual(o.status,1);}
        assert.equal(o.status,99);assert.equal(o.x,112);
    }
    const w=fresh(),o=w.spawn('damsel',112,152,{vx:0,vy:0});at(w,40,152);w.damage(o,1,'projectile');
    tick(w,125);assert.equal(o.status,1);
});
test('whip and mattock leave a thrown or dead damsel alone',()=>{
    for(const source of ['whip','mattock'])for(const status of [2,99]){
        const w=fresh(1,true);w.spawn('shopkeeper',160,144);
        const o=w.spawn('damsel',112,152,{status,hp:status===99?0:4,vx:0,vy:0,forSale:true,cost:15000});
        w.damage(o,2,source);assert.equal(o.vy,0);assert.equal(o.hit,0);assert.equal(o.forSale,true);
    }
    const w=fresh(),o=w.spawn('damsel',112,152,{vx:0,vy:0});w.damage(o,1);assert.equal(o.vy,-512);assert.equal(o.hit,10);
});
test('machete: the shopkeeper is angry when she is dead',()=>{
    const w=fresh(1,true),k=w.spawn('shopkeeper',160,144);
    const o=w.spawn('damsel',112,152,{status:5,vx:0,vy:0,forSale:true,cost:15000});
    w.damage(o,2,'machete');assert.equal(o.hp,2);assert.equal(o.vy,0);assert.equal(o.status,5);assert.ok(!k.angered);
    w.damage(o,2,'machete');assert.equal(o.hp,2);
    o.hit=0;w.damage(o,2,'machete');assert.equal(o.hp,0);assert.equal(o.status,5);
    assert.equal(w.stats.kills,0);assert.ok(k.angered);assert.equal(k.status,2);assert.equal(o.cost,0);
});
test('web ball in flight: neither whip nor blast',()=>{
    const w=fresh(),o=w.spawn('webBall',120,120,{vx:0,vy:0,counter:50});
    w.damage(o,1);w.damage(o,2,'machete');w.damage(o,30,'bomb');assert.ok(!o.dead);
    w.detonate(w.spawn('bomb',120,120));w.step();assert.ok(!o.dead);
});
test('thrown by the shopkeeper against a wall: one life, once',()=>{
    const w=fresh(),o=w.spawn('shopkeeper',112,144,{status:2,hasGun:false,vx:0,vy:0});at(w,122,152);w.hero.hp=4;
    for(let r=5;r<10;r++)w.setKind(10,r,KIND.brick);
    C.touch(o,w);assert.equal(o.status,3);assert.equal(w.hero.wallHurt,1);assert.equal(w.hero.hp,4);
    w.remove(o);tick(w,60);assert.equal(w.hero.wallHurt,0);assert.equal(w.hero.hp,3);
});
test('thrown over open floor: one life, then up as soon as he lies',()=>{
    const w=fresh(),o=w.spawn('shopkeeper',112,144,{status:2,hasGun:false,vx:0,vy:0});at(w,122,152);w.hero.hp=4;
    C.touch(o,w);w.remove(o);assert.equal(w.hero.stunTimer,0);
    let lay=0;
    for(let t=1;t<80&&w.hero.stunned;t++){w.step();if(!lay&&w.hero.lying)lay=t;else if(lay){assert.equal(t,lay+1);assert.equal(w.hero.stunned,false);}}
    assert.ok(lay>21);assert.equal(w.hero.stunned,false);assert.equal(w.hero.hp,3);
});
test('a snake does not wake a stunned hero; a bullet begins his stun again',()=>{
    const w=fresh(),o=w.spawn('snake',112,144);at(w,118,152);Object.assign(w.hero,{stunned:true,stunTimer:50,lying:true});
    C.touch(o,w);assert.equal(w.hero.hp,3);assert.equal(w.hero.stunned,true);assert.equal(w.hero.stunTimer,50);
    w.remove(o);w.step();assert.equal(w.hero.stunTimer,49);w.step();assert.equal(w.hero.stunTimer,49);
});
console.log(tests,'creature checks passed');
