// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Run with node reference/hero-test.js [run count].
const assert=require('node:assert/strict');
const G=require('./gml-hero');
const {SOLID,createMap,fixtureMap}=require('./hero-map');
function heights(hero){
    const m=createMap(42,34);
    m.cellFlags.fill(SOLID,42*15,42*16);
    const result=[new Set(),new Set()];
    for(let phase=0;phase<120;phase++)for(const held of [0,1]){
        const h=hero.createHero(100,232);
        h.state=G.STATE.STANDING;h.limit=3*hero.math.unit;h.time=phase;
        let low=h.y;
        for(let t=0;t<30;t++){
            hero.step(h,m,t===0||held?G.PAD.A:0);
            low=Math.min(low,h.y);
        }
        result[held].add(232-low);
    }
    return result.map(s=>[...s].sort((a,b)=>a-b));
}
function verify(){
    const actual=heights({...G,math:G.doubles});
    assert.deepEqual(actual,[[14],[23,24,25,26]]);
    console.log('Double jump heights (120 phases):',JSON.stringify(actual));
}
if(require.main===module)verify();
module.exports={heights,verify};

function randomRuns(runs,H=require('./hero'),regression=true){
    const fixedHeights=heights(H);
    assert.deepEqual(fixedHeights,[[14],[23,24,25,26]]);
    console.log('Fixed jump heights (120 phases):',JSON.stringify(fixedHeights));
    let rng=0x8d124bbc;
    const rand=n=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)%n;};
    let divergences=0,exceedRuns=0,max=0,edgeFailures=0,steps=0,walked=0,positionBreaches=0,stunnedSteps=0,deadSteps=0,damageDifferences=0;
    const reasons={},states={},examples=[];
    for(let run=0;run<runs;run++){
        let map=fixtureMap(),fixedMap=map.clone();
        let g=G.createHero(map.start.x,map.start.y),f=H.fromDouble(g);
        let pad=0,remain=0,runDiverged=false,first=null;
        for(let t=0;t<1800;t++){
            if(!remain--){
                remain=rand(22)+1;
                pad=[0,G.PAD.LEFT,G.PAD.RIGHT,G.PAD.UP,G.PAD.DOWN][rand(5)];
                if(rand(4)===0)pad|=G.PAD.A;
                if(rand(3)===0)pad|=G.PAD.B;
                if(rand(5)===0)pad|=G.PAD.DOWN;
            }
            // Starting at known locations adds coverage of the long-drop and ladder cases.
            if(t===900&&run%5===0){
                g=G.createHero(550,40);g.time=t;
                f=H.fromDouble(g);fixedMap=map.clone();first=null;
            }
            if(t%10===0){
                const old={...f},edgeMap=fixedMap.clone(),pixelMap=fixedMap.clone();
                const dx=H.math.clockPixels(f.vx,f.time+1),dy=H.math.clockPixels(f.vy,f.time+1);
                const pixel={...f};
                H.moveEdges(old,edgeMap,dx,dy,!!(pad&G.PAD.DOWN));
                G.movePixel(pixel,pixelMap,dx,dy,!!(pad&G.PAD.DOWN));
                if(old.x!==pixel.x||old.y!==pixel.y||
                    JSON.stringify(edgeMap.blocks)!==JSON.stringify(pixelMap.blocks)){
                    edgeFailures++;
                    if(edgeFailures<=3) console.log('Edge sweep mismatch',run,t,old.x,old.y,pixel.x,pixel.y,dx,dy);
                }
            }
            const before={...g},fb={...f};
            G.step(g,map,pad);H.step(f,fixedMap,pad);
            states[g.state]=(states[g.state]||0)+1;steps++;
            if(g.stunned)stunnedSteps++;if(g.dead)deadSteps++;
            if(g.x!==before.x)walked++;
            const dx=Math.abs(g.x-f.x),dy=Math.abs(g.y-f.y),d=Math.max(dx,dy);
            const blocks=map.blocks.some((b,i)=>b.x!==fixedMap.blocks[i].x||b.y!==fixedMap.blocks[i].y);
            max=Math.max(max,d);
            if(d||g.state!==f.state||blocks){
                if(!first)first={t,pad,stateBefore:before.state,stateG:g.state,stateF:f.state,
                    vx:before.vx,vy:before.vy,fvx:fb.vx,fvy:fb.vy,dx,dy};
            }else first=null;
            if(d>1)positionBreaches++;
            if(g.hp!==f.hp)damageDifferences++;
            if(d>1||g.hp!==f.hp||blocks){
                const why=blocks?'push block drift':g.hp!==f.hp?'fall damage divergence':
                    g.state!==f.state?'contact/state changed':first?.stateG!==first?.stateF?'earlier contact/state changed':
                    'clock rounding accumulated';
                reasons[why]=(reasons[why]||0)+1;divergences++;runDiverged=true;
                if(examples.length<8)examples.push({run,t,pad,dx,dy,reason:why,first});
                f=H.fromDouble(g);fixedMap=map.clone();first=null;
            }
        }
        if(runDiverged)exceedRuns++;
    }
    console.log(JSON.stringify({runs,steps,walked,divergences,positionBreaches,exceedRuns,max,edgeFailures,stunnedSteps,deadSteps,damageDifferences,reasons,states,examples},null,2));
    assert.equal(edgeFailures,0,'edge sweeps must agree with pixel steps');
    const rate=divergences/steps*1000;
    console.log('Resyncs per 1000 steps:',rate.toFixed(4),'limit 1.9');
    if(regression)assert.ok(rate<=1.9,'drift regression exceeded 2 resyncs per 1000 steps');
    return rate;
}


const H=require('./hero');
const D={...G,math:G.doubles};
const {LADDER}=require('./hero-map');
const {A,B,RIGHT,UP,DOWN}=G.PAD;
function flatMap(){
    const m=createMap(200,48);
    m.cellFlags.fill(SOLID,200*42,200*43);
    return m;
}
function standing(hero,phase,x=400,y=42*16-8){
    const h=hero.createHero(x,y);
    h.state=G.STATE.STANDING;h.time=phase;h.limit=3*hero.math.unit;
    return h;
}
function warm(hero,h,m,pad,n=25){for(let t=0;t<n;t++)hero.step(h,m,pad);}
function flight(hero,m,phase,mode,held){
    const h=standing(hero,phase);
    if(mode)warm(hero,h,m,mode);
    h.time=phase;
    const x=h.x,y=h.y;
    let low=y,airtime=0;
    for(let t=0;t<90;t++){
        hero.step(h,m,mode|((held||t===0)?A:0));
        low=Math.min(low,h.y);airtime++;
        if(G.ground(h)&&t>0)break;
    }
    return [y-low,h.x-x,airtime];
}
function gapWidth(hero,phase,mode){
    const m=flatMap(),h0=standing(hero,phase);
    warm(hero,h0,m,mode);h0.time=phase;
    const edge=32*16;let best=0;
    for(let blocks=1;blocks<=12;blocks++){
        const test=flatMap(),h={...h0,x:edge-1};
        test.cellFlags.fill(0,42*200+32,42*200+32+blocks);
        for(let t=0;t<60;t++){
            hero.step(h,test,mode|A);
            if(h.y>h0.y+16)break;
            if(t>0&&G.ground(h)&&h.x+h.half>edge+blocks*16){
                best=blocks*16;break;
            }
        }
    }
    return best;
}
function speed(hero,phase,pad,target){
    const m=flatMap(),h=standing(hero,phase),x=h.x;
    let time=0;
    while(time<60&&Math.abs(h.vx)<target*hero.math.unit){hero.step(h,m,pad);time++;}
    const accelerate=[time,h.x-x];
    const start=h.x;
    warm(hero,h,m,pad,150);
    const distance=h.x-start;
    const before=h.x;
    let stop=0;
    while(stop<90&&h.vx!==0){hero.step(h,m,0);stop++;}
    return {accelerate,distance,stop:[stop,h.x-before]};
}
function crawl(hero,phase){
    const h=standing(hero,phase),m=flatMap();
    warm(hero,h,m,RIGHT|DOWN);
    const x=h.x;warm(hero,h,m,RIGHT|DOWN,150);
    return h.x-x;
}
function climb(hero,phase){
    const m=createMap(8,90);
    for(let r=1;r<89;r++)m.cellFlags[r*8+3]=LADDER;
    const h=hero.createHero(56,1000);h.state=G.STATE.CLIMBING;h.time=phase;
    warm(hero,h,m,UP); const y=h.y; warm(hero,h,m,UP,150);
    return y-h.y;
}
function fall(hero,m,phase,height){
    const floor=42*16-8,h=hero.createHero(400,floor-height);
    h.time=phase;h.hp=99;
    let time=0;
    while(time<100&&!G.ground(h)){hero.step(h,m,0);time++;}
    hero.step(h,m,0);
    return {time,damage:99-h.hp};
}
function threshold(hero,m,phase,damage){
    let lo=1,hi=650;
    while(lo<hi){
        const mid=(lo+hi)>>1;
        if(fall(hero,m,phase,mid).damage>=damage)hi=mid;else lo=mid+1;
    }
    return lo;
}
function ledge(hero,phase){
    let highest=0,far=0;
    // Rise toward a ledge 16-64 px above the floor from 6-80px away.
    const m=flatMap(),edge=512,baseline=42*16-8;
    for(let rise=1;rise<=4;rise++){
        const r=42-rise;
        for(let row=r;row<42;row++)m.cellFlags[row*200+32]=SOLID;
        for(let dist=6;dist<=80;dist++){
            const h=standing(hero,phase,edge-dist,baseline);
            h.facing=1;h.rightHeld=3;
            for(let t=0;t<25;t++){
                hero.step(h,m,RIGHT|A);
                if(h.state===G.STATE.HANGING){highest=Math.max(highest,rise*16);far=Math.max(far,dist);break;}
            }
        }
    }
    return [highest,far];
}
function feel(hero){
    const out={};
    const add=(name,n)=>{(out[name]??=[]).push(n);};
    const m=flatMap();
    for(let phase=0;phase<120;phase++){
        for(const [name,pad] of [['standing',0],['walking',RIGHT],['running',RIGHT|B]]){
            for(const held of [0,1]){
                const [height,distance,time]=flight(hero,m,phase,pad,held);
                const prefix=name+' '+(held?'held':'tap');
                add(prefix+' height',height);add(prefix+' distance',distance);add(prefix+' air time',time);
            }
            if(pad){
                add(name+' gap',gapWidth(hero,phase,pad));
                const {accelerate,distance,stop}=speed(hero,phase,pad,pad&B?6:3);
                add(name+' acceleration time',accelerate[0]);add(name+' acceleration distance',accelerate[1]);
                add(name+' 5s distance',distance);add(name+' stop time',stop[0]);add(name+' stop distance',stop[1]);
            }
        }
        add('crawling 5s distance',crawl(hero,phase));
        add('climbing 5s distance',climb(hero,phase));
        for(const blocks of [4,8,12])add('fall '+blocks+' blocks time',fall(hero,m,phase,blocks*16).time);
        for(const dmg of [1,2,10])add('fall damage '+dmg+' threshold',threshold(hero,m,phase,dmg));
        const [height,distance]=ledge(hero,phase);
        add('highest caught ledge',height);add('farthest caught ledge',distance);
    }
    return out;
}
function compareFeel(){
    const g=feel(D),f=feel(H),outside=[];
    const stats=a=>[Math.min(...a),a.reduce((sum,v)=>sum+v,0)/a.length,Math.max(...a)];
    for(const [name,values] of Object.entries(g)){
        const a=stats(values),b=stats(f[name]);
        const pass=Math.abs(a[0]-b[0])<=1&&Math.abs(a[2]-b[2])<=1&&
            Math.abs(a[1]-b[1])<=Math.abs(a[1])*0.01+1e-9;
        console.log(name.padEnd(34),a.map(v=>v.toFixed(3)).join(' '),' | ',
            b.map(v=>v.toFixed(3)).join(' '),pass?'OK':'OUTSIDE');
        if(!pass)outside.push(name);
    }
    console.log('Feel outside tolerance:',JSON.stringify(outside));
    return outside;
}
function checkPush(){
    let checks=0,failures=0;
    for(const facing of [-1,1])for(let dy=-16;dy<=16;dy++)for(let dx=0;dx<=12;dx++)for(let wall=0;wall<2;wall++){
        const map=createMap(20,20);
        map.blocks.push({x:128,y:128,w:16,h:16,movable:true});
        if(wall)map.cellFlags[8*20+(facing>0?9:7)]=SOLID;
        const copy=map.clone();
        const a=D.createHero(facing>0?123:149,136+dy),b={...a};
        G.movePixel(a,map,dx*facing,0,false);H.moveEdges(b,copy,dx*facing,0,false);
        checks++;
        if(a.x!==b.x||map.blocks[0].x!==copy.blocks[0].x)failures++;
    }
    console.log('Same state and dx push comparisons:',checks,'failures:',failures);
    assert.equal(failures,0);
}
function highPrecision(){
    const unit=65536;
    const math={unit,scalar:x=>Math.round(x*unit),mul:(v,c)=>Math.sign(v)*Math.round(Math.abs(v)*c),
        gravity:Array.from({length:11},(_,t)=>Math.round(t*unit/10)),
        clockPixels(v,t){
            const a=Math.abs(v),f=a%unit,p=f?Math.round(unit/f):0;
            return Math.sign(v)*(Math.floor(a/unit)+(p&&t%p===0?1:0));
        }};
    return {...H,math,createHero:(x,y)=>G.createHero(x,y,math),
        step:(h,m,pad)=>G.playerStep(h,m,pad,math,H.moveEdges),
        fromDouble(h){
            const out={...h};
            for(const key of ['vx','vy','ax','ay','gravity','limit'])out[key]=math.scalar(h[key]);
            return out;
        }};
}
if(require.main===module){
    const runs=Number(process.argv.find(x=>/^\d+$/.test(x))||100);
    checkPush();
    const outside=compareFeel();
    const base=randomRuns(runs);
    if(process.argv.includes('--precision')){
        console.log('8.16 experiment');
        const high=randomRuns(runs,highPrecision(),false);
        console.log('Drift reduction factor:',base/high);
    }
    if(outside.length)process.exitCode=1;
}
