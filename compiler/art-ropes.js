const fs=require('fs');
const path=require('path');
const {image,blit,scale}=require('./art-images');
const {encodePng}=require('./art-png');
const {planar,BG}=require('./tiles-mines');
const {quantize,render}=require('./art-colour');
const {tag}=require('./art-preview');
const PARTS=['sRopeTop','sRope','sRopeEnd'];
const PALETTE=1,PHYSICAL_BANK=3;
const RAMP={'120a08':1,'632f1d':1,'8e5925':2,'c87a2c':2,'edaf38':3,'404040':1,'c0c0c0':3,'ffffff':3};
// The anchor is at column*16+8, row*8+4. Each source part straddles
// the vertical 8px tile boundary. sRope is shifted eight pixels left
// from the cap origin (reference/world.js:358–365,687–694).
function partMask(src,name){
  const original=src.sprite(name),m=src.sprites.get(name),mask=image(16,8),x=8-m.ox-(name==='sRope'?8:0);
  blit(mask,original,x,0);return {mask,p:quantize(mask,BG[PALETTE],false,RAMP)};
}
function overlayRope(src,bg){
  const parts=PARTS.map(n=>partMask(src,n)),supported=[],tiles=[],ids=new Map(),table=Buffer.alloc(3*4*256,255),preview=[];
  const backdrop=l=>l.name==='blank'||/^bg(?:Cave_|Extras_|KaliBody_|Tiki(?:Arms)?_)/.test(l.name);
  // First give every cave backdrop an overlay. For compatible brown/yellow
  // base art the palette is already correct. Other foregrounds keep their
  // own palette and use OAM instead of recolouring an entire 8x8 cell.
  const looks=bg.looks.filter(Boolean).filter(l=>backdrop(l)||l.pal===PALETTE).sort((a,b)=>Number(backdrop(b))-Number(backdrop(a))||a.id-b.id);
  for(const l of looks){
    const pending=[];
    for(const [part,{mask,p}] of parts.entries())for(let q=0;q<4;q++){
      const left=q%2*8,top=(q>>1)*8,cell=Buffer.alloc(64);
      for(let y=0;y<8;y++)for(let x=0;x<8;x++){
        const i=y*16+left+x,base=(top+y)*16+left+x;
        cell[y*8+x]=mask.data[i*4+3]>=128?p[i]:l.pal===PALETTE?l.p[base]:0;
      }
      const tile=planar(cell);pending.push({part,q,cell,tile,key:tile.toString('hex')});
    }
    const extra=new Set(pending.filter(t=>!ids.has(t.key)).map(t=>t.key));
    if(tiles.length+extra.size>255)continue;
    supported.push(l.id);
    for(const t of pending){
      if(!ids.has(t.key)){ids.set(t.key,tiles.length);tiles.push(t.tile);}
      const id=ids.get(t.key);table[(t.part*4+t.q)*256+l.id]=id;preview.push({look:l.id,part:t.part,q:t.q,id,cell:t.cell});
    }
  }
  const chr=Buffer.alloc(4096);tiles.forEach((tile,i)=>tile.copy(chr,i*16));
  return {table,chr,parts,preview,metadata:{parts:PARTS,planes:'(part*4+quadrant)*256+LOOK. Part 0 top, 1 middle, 2 end. Quadrants 0 TL,1 TR,2 BL,3 BR. $FF means use OAM.',palette:PALETTE,physicalBank:PHYSICAL_BANK,exram:PALETTE*64+PHYSICAL_BANK,source:'reference/world.js:358–365,687–694; forth/forth/item-native.fth IG_ROPE_CELL',anchor:'8px grid; column*16+8 and row*8+4. Cap and body span both halves. Map IG_ROPE_CELL bits 2/3 to top, bits 0/1 to body; end is available for the extending tip. Dark masking uses the reserved zero tile $FF in the overlay CHR as well.',tileCount:tiles.length,supportedLooks:supported,fallback:'Use ordinary rope sprites when LOOK unsupported, a rope is off-grid, or a foreground colour must be preserved. For cave backdrop overlays, blue cracks in the two affected 8x8 tiles become black because the rope needs the gold/brown background palette.'}};
}
function ropeReview(src,bg,sp,rope,out){
  fs.writeFileSync(path.join(out,'rope-overlay.bin'),rope.table);fs.writeFileSync(path.join(out,'rope-overlay.chr'),rope.chr);fs.writeFileSync(path.join(out,'rope-overlay.json'),JSON.stringify(rope.metadata,null,2)+'\n');
  const anim=new Map(sp.animations.map(a=>[a.name,a])),sheet=image(64*3,152),anchor=24;
  for(let column=0;column<3;column++)for(let y=0;y<152;y+=16)for(let x=0;x<64;x+=16){const l=bg.looks[bg.names[`bgCave_${x/16}_${Math.floor(y/16)%4}`]];blit(sheet,column===0?l.original:l.rendered,column*64+x,y);}
  for(let j=0;j<16;j++){
    const kind=j===0?0:j===15?2:1,n=PARTS[kind],a=anim.get(n),f=a.frames[0],y=8+j*8,x=8+anchor-8-(n==='sRope'?8:0)-a.ox;
    blit(sheet,f.original,x,y);blit(sheet,f.rendered,128+x,y);
    const row=Math.floor(y/16),quadrant=(y%16?2:0),col=Math.floor(anchor/16),l=bg.looks[bg.names[`bgCave_${col%4}_${row%4}`]];
    for(let half=0;half<2;half++){
      const entry=rope.preview.find(t=>t.look===l.id&&t.part===kind&&t.q===quadrant+half);
      if(!entry)throw Error('Rope backdrop is missing');
      blit(sheet,render(entry.cell,8,8,BG[PALETTE]),64+col*16+half*8,y);
    }
  }
  fs.writeFileSync(path.join(out,'rope-review.png'),encodePng(scale(sheet,4)));
  return '<h2>A9: grid rope and sprite rope</h2><p>Supplied source at left, 8×8 background overlay in the middle, OAM version at right. The doubled middle sprite covers two segments per OAM entry. Top, middle and extending end retain their original shapes.</p>'+tag(sheet,1)+tag(sheet,4);
}
module.exports={overlayRope,ropeReview};
