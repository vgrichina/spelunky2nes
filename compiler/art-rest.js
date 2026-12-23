const fs=require('fs');
const path=require('path');
const {things}=require('./things');
const {MINE_THING_LIMIT}=require('./art-scope');
// Resting art is a map look only if its visible pixels fit entirely in the same cell.
// A skull accompanies bones in that exact cell and must remain an overlay sprite.
function visibleBounds(src,name,dx,dy){
  const m=src.sprites.get(name),count=name==='sBowRight'?1:m.n;
  const box=[Infinity,Infinity,-Infinity,-Infinity];
  for(let i=0;i<count;i++){
    const im=src.sprite(name,i);
    for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++)if(im.data[(y*im.w+x)*4+3]>=128){
      const X=x+dx-m.ox,Y=y+dy-m.oy;
      box[0]=Math.min(box[0],X);box[1]=Math.min(box[1],Y);box[2]=Math.max(box[2],X);box[3]=Math.max(box[3],Y);
    }
  }
  return box;
}
function restSprites(src,sp){
  const entries=[],fitting=[],table=Buffer.alloc(512,255);
  function info(t,sprite,reason){
    const m=sp.meta[sprite];if(!m)throw Error(`Resting sprite missing: ${sprite}`);
    const result={type:t.id??null,name:t.name,object:t.object,sprite,offset:[t.dx,t.dy],origin:m.origin,bounds:visibleBounds(src,sprite,t.dx,t.dy),page:m.page,frame:m.frames[0],frames:m.frames,reason};
    if(t.name==='kaliHead')result.variants=[1,2,3].map(n=>{const m=sp.meta['sKaliHead'+n];return {extra:n,page:m.page,frame:m.frames[0]};});
    if(t.id!==undefined){table[t.id]=m.page;table[256+t.id]=m.frames[0];}
    entries.push(result);
  }
  for(const t of things){
    if(t.id>=MINE_THING_LIMIT||!t.object||t.category==='creature'||t.name==='sign')continue;
    const code=fs.readFileSync(path.join(src.root,'objects',t.object+'.gml'),'utf8');
    const name=/^\/\/ sprite (\S+)/.exec(code)?.[1];
    if(!src.sprites.has(name))throw Error(`Unknown resting sprite for ${t.object}`);
    const b=visibleBounds(src,name,t.dx,t.dy),crosses=b[0]<0||b[1]<0||b[2]>=16||b[3]>=16;
    if(/^sEmerald/.test(name))info(t,name,'Green sprite palette is required to preserve the emerald hue');
    else if(crosses||t.name==='skull')info(t,name,crosses?'Visible sprite crosses a cell boundary':'Shares a cell with bones (scrTreasureGen.gml:85–86)');
    else fitting.push({type:t.id,name:t.name,sprite:name,bounds:b});
  }
  // Not generated in levels 1–4, but its art is requested for the same sprite path.
  info({name:'crystalSkull',object:'oCrystalSkull',dx:0,dy:12},'sCrystalSkull','Jungle idol, scrRoomGen2.gml:401; requires a future thing type');
  return {table,entries,fitting,rule:'Use OAM for these types even when resting; for other items use a map look only when the destination cell is free. Offsets come from things.js. Page and frame are zero-based SFRM identifiers. $FF in the page plane means no mandatory sprite. For Kali head select one of the three variants using thing.extra.'};
}
module.exports={restSprites,visibleBounds};
