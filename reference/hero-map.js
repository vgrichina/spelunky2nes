// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// A collision view of a 16px grid. Flags here are masks, not KIND numbers.
// The caller supplies the flags for each cell, using compiler/kinds.js for generated maps.
const {flags:{solid:SOLID,breakable:BREAKABLE,ladder:LADDER,top:TOP,web:WEB,lethal:LETHAL}}=require("../compiler/kinds");
// What else a cell is, for the later areas: a second mask, by the object of its kind.
const WATER=1,LAVA=2,ICE=4,SPRING=8,TREE=16,VINE=32,BRANCH=64,LEAVES=128;
const extraOf=object=>({oWaterSwim:WATER,oLava:LAVA,oIce:ICE,oSpringTrap:SPRING,oTree:TREE,oVine:VINE,oTreeBranch:BRANCH,oLeaves:LEAVES})[object]||0;
const overlaps = (a,b) => a.x < b.x+b.w && b.x < a.x+a.w &&
    a.y < b.y+b.h && b.y < a.y+a.h;

function createMap(cols, rows, cellFlags = new Uint8Array(cols*rows), cellExtra = new Uint8Array(cols*rows)) {
    const map = {
        cols, rows, cellFlags, cellExtra, blocks: [], ropes: [], webLife: {},   // low: heights of solid cells below 16, thin ice; open: no floor below the last row
        flags(c,r) {
            return this.open && r>=rows ? 0 : c<0 || r<0 || c>=cols || r>=rows ? SOLID : this.cellFlags[r*cols+c];
        },
        // Return all rectangles intersecting a query, including movable solids.
        *rects(x,y,w,h,mask,ignore) {
            const query = {x,y,w,h};
            for(let r=y>>4;r<=((y+h-1)>>4);r++) {
                for(let c=x>>4;c<=((x+w-1)>>4);c++) {
                    const flags = this.flags(c,r);
                    if (!(flags & mask)) continue;
                    const e=c<0||r<0||c>=cols||r>=rows?0:this.cellExtra[r*cols+c];
                    if(mask&LADDER&&e&(BRANCH|LEAVES))continue;   // LADDER|TOP: oLadder or oLadderTop, no other platform
                    const rect = {x:c<<4,y:r<<4,w:16,h:mask===TOP?(e&BRANCH?11:e&LEAVES?16:1):this.low?.[r*cols+c]||16,flags,c,r};
                    if(e&VINE){rect.x++;rect.w=13;}
                    if (overlaps(rect,query)) yield rect;
                }
            }
            if(mask & SOLID) for(const block of this.blocks) {
                if(block!==ignore && !block.dead && overlaps(block,query)) yield block;
            }
            if(mask & LADDER) for(const rope of this.ropes) {
                if(!rope.dead && overlaps(rope,query)) yield rope;
            }
        },
        hit(x,y,w,h,mask=SOLID,ignore) {
            return this.rects(x,y,w,h,mask,ignore).next().value;
        },
        point(x,y,mask=SOLID) { return !!this.hit(x,y,1,1,mask); },
        extra(x,y,w,h,mask) {
            for(let r=Math.max(0,y>>4);r<=Math.min(rows-1,(y+h-1)>>4);r++)for(let c=Math.max(0,x>>4);c<=Math.min(cols-1,(x+w-1)>>4);c++)
                if(this.cellExtra[r*cols+c]&mask)return true;
            return false;
        },
        // a solid cell that is not 16 high (thin ice, which melts from below)
        lowAt(x,y,w,h) { if(this.low)for(const r of this.rects(x,y,w,h,SOLID))if(r.h<16)return r; },
        push(block, dx) {
            if(this.hit(block.x+dx,block.y,block.w,block.h,SOLID,block)) return false;
            block.x+=dx;
            return true;
        },
        breakWeb(x,y) {
            const i=(y>>4)*cols+(x>>4);
            this.webLife[i]=(this.webLife[i]??12)-1;
            if(this.webLife[i]<=1) this.cellFlags[i]&=~WEB;
        },
        clone() {
            const m=createMap(cols,rows,this.cellFlags.slice(),this.cellExtra.slice());
            m.blocks=this.blocks.map(b=>({...b}));
            m.ropes=this.ropes.map(b=>({...b}));
            m.low=this.low?.slice();m.open=this.open;
            m.webLife={...this.webLife};
            return m;
        }
    };
    return map;
}

function fixtureMap() {
    const m=createMap(42,34);
    const set=(c,r,f)=>{m.cellFlags[r*m.cols+c]=f;};
    const row=(r,a,b,f)=>{for(let c=a;c<=b;c++)set(c,r,f);};
    for(let r=0;r<m.rows;r++){set(0,r,SOLID);set(m.cols-1,r,SOLID);}
    row(0,0,41,SOLID); row(33,0,41,SOLID);
    row(10,1,12,SOLID|BREAKABLE); row(9,15,24,SOLID|BREAKABLE);
    row(6,6,10,SOLID|BREAKABLE); row(14,10,29,SOLID|BREAKABLE);
    row(17,1,8,SOLID|BREAKABLE); row(25,21,35,SOLID|BREAKABLE);
    row(19,30,40,SOLID|BREAKABLE); row(29,2,16,SOLID|BREAKABLE);
    for(let r=6;r<10;r++)set(5,r,LADDER|(r===6?TOP:0));
    for(let r=10;r<14;r++)set(13,r,LADDER|(r===10?TOP:0));
    for(let r=14;r<25;r++)set(29,r,LADDER|(r===14?TOP:0));
    set(18,13,WEB);set(19,13,WEB);set(11,9,WEB);
    m.blocks.push({x:9*16,y:9*16,w:16,h:16,movable:true});
    m.start={x:40,y:152};
    return m;
}
module.exports={WATER,LAVA,ICE,SPRING,TREE,VINE,BRANCH,LEAVES,extraOf,SOLID,BREAKABLE,LADDER,TOP,WEB,LETHAL,overlaps,createMap,fixtureMap};
