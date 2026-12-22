// node player/test/gen-expect.js: build/levels/gen-expect.bin for gen.lua: 24 levels, 3600 bytes each:
// 7 input bytes (level head +0..6), 1 count of things, state after, 26 head bytes (+8..), KIND, LOOK, things
const fs=require('fs'),path=require('path');const {generate,SHOPS}=require('../../reference/gen');const {pack}=require('./gen');
const F=['dark','snakePit','idol','altar','damsel','giantSpider','lockedChest','key'],out=[];
for(let i=0;i<6;i++){const seed=Math.imul(i+101,0x9E3779B1)>>>0;let st=i===4?{thiefLevel:2}:i===5?{murderer:true}:{};
 for(let level=1;level<=4;level++){const b=Buffer.alloc(3600),g=generate(seed,level,st);b.writeUInt32LE(seed);b[4]=level;b[5]=pack(st);
  const n=g.things.findIndex((t,k)=>k%4===0&&t===0);b[7]=(n<0?g.things.length:n)/4;b[8]=pack(g.state);
  b.set([g.start.col,g.start.row,...g.start.room,g.end.col,g.end.row,...g.end.room,...g.path.flat(),F.reduce((s,f,k)=>s|(g.flags[f]?1<<k:0),0),Math.max(0,SHOPS.indexOf(g.flags.shop))],9);
  b.set(g.kind.slice(0,1428),40);b.set(g.look.slice(0,1428),1468);b.set(g.things.slice(0,4*b[7]),2896);out.push(b);st=g.state;}}
fs.writeFileSync(path.join(__dirname,'../../build/levels/gen-expect.bin'),Buffer.concat(out));
