// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// 8.8 reference for NES motion. Positions remain whole pixels.
// Tables are prepared here once; on the NES they may be ROM data.
const G=require('./gml-hero');
const {SOLID,TOP}=require('./hero-map');

const coefficients=[0.2,0.3,0.5,0.6,0.8,0.9,0.98,1,2];
const limit=8192;
const tables=new Map(coefficients.map(c=>[c,Int16Array.from(
    {length:limit+1},(_,v)=>Math.round(v*c))]));
const periods=Uint16Array.from({length:256},(_,f)=>f?Math.round(256/f):0);
const math={
    unit:256,
    scalar:x=>Math.round(x*256),
    gravity:Int16Array.from({length:11},(_,t)=>Math.round(t*256/10)),
    mul(v,c){
        const a=Math.abs(v);
        if(a>limit)throw new RangeError('fixed velocity outside table');
        return v<0?-tables.get(c)[a]:tables.get(c)[a];
    },
    clockPixels(v,t){
        const a=Math.abs(v),p=periods[a&255];
        return Math.sign(v)*((a>>8)+(p!==0 && t%p===0?1:0));
    }
};

// Distance before the leading face meets the next rectangle.
// A whole-block sweep checks only the cells and moving objects swept by the face.
function gap(map,x,y,w,h,axis,delta,mask=SOLID,ignore){
    if(!delta)return {distance:0,hit:null};
    const d=Math.sign(delta),n=Math.abs(delta);
    const horizontal=axis==='x';
    const edge=horizontal?(d>0?x+w:x-1):(d>0?y+h:y-1);
    const start=d>0?edge:edge-n+1;
    let distance=n,hit=null;
    for(const rect of map.rects(horizontal?start:x,horizontal?y:start,
        horizontal?n:w,horizontal?h:n,mask,ignore)){
        const near=horizontal?(d>0?rect.x:rect.x+rect.w-1):
            (d>0?rect.y:rect.y+rect.h-1);
        const dist=Math.max(0,(near-edge)*d);
        if(dist<distance){distance=dist;hit=rect;}
    }
    return {distance,hit};
}
function moveEdges(h,map,dx,dy,down,lifted){
    let remaining=Math.abs(dx),d=Math.sign(dx);
    // see movePixel in gml-hero.js: beside melting ice his whole head counts
    const head=lifted&&dx&&map.lowAt(d>0?h.x+h.half:h.x-h.half-remaining,h.y-h.top,remaining,5)?0:5;
    while(remaining){
        const x=h.x-h.half,y=h.y-h.top+head,w=h.half*2,ht=h.top+3;
        const contact=gap(map,x,y,w,ht,'x',remaining*d);
        h.x+=contact.distance*d; remaining-=contact.distance;
        if(!remaining || !contact.hit?.movable)break;
        const b=contact.hit;
        const free=gap(map,b.x,b.y,b.w,b.h,'x',remaining*d,SOLID,b).distance;
        const heroFree=gap(map,h.x-h.half,y,w,ht,'x',remaining*d,SOLID,b).distance;
        const push=Math.min(free,heroFree);
        b.x+=push*d;h.x+=push*d;remaining-=push;
        if(!push)break;
    }
    if(dy){
        const x=h.x-h.half,y=h.y-h.top,w=h.half*2,ht=h.top+8;
        let free=gap(map,x,y,w,ht,'y',dy).distance;
        if(dy>0&&!down&&!map.hit(x,y,w,ht,TOP)){
            free=Math.min(free,gap(map,x,y,w,ht,'y',dy,TOP).distance);
        }
        h.y+=Math.sign(dy)*free;
    }
}
const createHero=(x,y)=>G.createHero(x,y,math);
const step=(h,m,pad,equipment,ball)=>G.playerStep(h,m,pad,math,moveEdges,equipment,ball);
const hurt=(h,amount,dx,dy,stun)=>G.hurt(h,amount,dx,dy,math,stun);
function fromDouble(h){
    const out={...h};
    for(const key of ['vx','vy','ax','ay','gravity','limit'])out[key]=math.scalar(h[key]);
    return out;
}
module.exports={...G,math,createHero,step,hurt,moveEdges,gap,fromDouble};
