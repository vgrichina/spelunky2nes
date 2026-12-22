// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
const {createWorld}=require('./world');
function checksum(w){
    // Stable state checksum for replay regression and the browser status.
    let hash=2166136261;
    const add=n=>{hash=Math.imul(hash^(n|0),16777619)>>>0;};
    const record=o=>{
        for(const key of Object.keys(o).sort()){
            const value=o[key];
            if(typeof value==='number'||typeof value==='boolean')add(value);
            else if(typeof value==='string')for(const c of value)add(c.charCodeAt(0));
            else if(value instanceof Set)for(const id of value)add(id);
        }
    };
    record(w.hero);for(const k of w.kind)add(k);
    for(const k of w.goldCells)add(k);
    record(w.equipment);record(w.stats);
    for(const o of w.objects)record(o);
    for(const entry of w.waitingLoot)record(entry);
    for(const n of [w.time,w.bombs,w.ropes,w.money,w.thiefLevel,w.bet,w.rescued,w.exited,w.paused,
        w.pendingMoney,w.collectCounter,w.xmoney,w.favor*2,w.kaliGift,w.kaliPunish,w.bloodLevel,
        w.arrows,w.weaponCooldown,w.bowArmed,w.bowStrength,w.bombArrowFuse])add(n);
    return hash.toString(16).padStart(8,'0');
}
function controller(generate){
    let w,meta,pads=[],playback=null,index=0;
    function start(seed=1,level=1,fixture=false){
        seed=seed>>>0;level=Number(level);
        if(!Number.isInteger(level)||level<1||level>4)throw Error('Level must be 1–4');
        meta={version:1,seed,level,fixture:!!fixture};
        w=createWorld(level,seed,fixture?{fixture:true}:{map:generate(seed,level)});
        pads=[];playback=null;index=0;return w;
    }
    function step(pad=0){
        if(playback){
            if(index>=playback.length)return w;
            pad=playback[index++];
        }else{pad&=255;pads.push(pad);}
        w.step(pad);
        return w;
    }
    function replay(data){
        if(data?.version!==1||!Array.isArray(data.pads)||data.pads.some(p=>!Number.isInteger(p)||p<0||p>255))
            throw Error('Invalid input recording');
        start(data.seed,data.level,data.fixture);
        playback=data.pads.slice();index=0;return w;
    }
    function recording(){return {...meta,pads:(playback?playback.slice(0,index):pads.slice()),checksum:checksum(w)};}
    return {start,step,replay,recording,get world(){return w;},get replaying(){return !!playback;},
        get index(){return playback?index:pads.length;},get done(){return !!playback&&index>=playback.length;}};
}
module.exports={controller,checksum};
