const {image,blit,crop}=require('./art-images');
const {render}=require('./art-colour');
const {digits}=require('./art-overrides');
const {things}=require('./things');
const fs=require('fs');
const path=require('path');
// The original darkSurf is black outside these circles (oScreen.gml:225–299).
// The NES tests the centre of each 8x8 ExRAM cell, preserving a normal lit ramp.
const LIGHTS={
  oLamp:{radius:96,dx:8,dy:8,distancePenalty:0},
  oLampItem:{radius:96,dx:0,dy:-4,distancePenalty:0},
  oFlare:{radius:96,dx:0,dy:0,distancePenalty:0},
  oFlareCrate:{radius:96,dx:0,dy:0,distancePenalty:0},
  oArrowTrapLeftLit:{radius:32,dx:8,dy:8,distancePenalty:48},
  oArrowTrapRightLit:{radius:32,dx:8,dy:8,distancePenalty:48},
  oScarab:{radius:16,dx:8,dy:8,distancePenalty:null},
  oExplosion:{radius:96,dx:0,dy:0,distancePenalty:0},
  oGhost:{radius:64,dx:16,dy:16,distancePenalty:null},
};
function tables(bg,pal){
  const blackTile=Buffer.from([255]);
  for(let bank=0;bank<bg.chr.length/4096;bank++)if(bg.chr.subarray(bank*4096+255*16,(bank+1)*4096).some(Boolean))throw Error('Dark tile is not black');
  for(let i=0;i<16;i+=4)if(pal[i]!==15)throw Error('Universal background must be black');
  const darkPal=Buffer.from(pal);darkPal.fill(15,12,16);
  // Palette 3 is reserved for unlit cells. Preserve its blue backdrop colour
  // in the lit fallback palette, while brown shadow pixels become cool.
  darkPal[9]=pal[4*(bg.wallPalette??3)+1];
  const lit=Buffer.alloc(256),unlit=Buffer.alloc(256),darkLooks=Buffer.from(bg.bins);
  for(let i=0;i<256;i++){
    const e=bg.bins[1024+i];lit[i]=e>>6===3?(e&63)|128:e;unlit[i]=(e&63)|192;
    darkLooks[1024+i]=lit[i];
  }
  return {darkPal,darkLooks,lit,unlit,blackTile,metadata:{coordinate:'8x8 world tile centre',hero:{radius:'96 - 64 * darkness',darkness:'min(0.9,nearest light distance / 160) after the entrance fade',initialRadius:32},sources:LIGHTS,source:'oScreen.gml:225–299; oLevel.gml:162–185; oPlayer1.gml:344–419',preferred:{palette:'pal.bin (or pal-ghost.bin)',looks:'looks.bin',blackTile:255,file:'dark-tile.bin',rule:'When lit, write the normal quadrant tile from looks.bin. When unlit, write tile $FF. Every mines CHR bank reserves $FF as a zero-pattern tile. Use the normal ExRAM byte in both cases, adding the physical background CHR base as usual. On lighting changes, dirty only the nametable tile; restore it from the current map LOOK and quadrant. Skip OAM sprites whose origin is outside every circle.',cost:'Zero new CHR bytes at current bank occupancy; reserve 16 bytes of capacity per 4 KB bank. One constant byte or immediate operand. Each changed cell needs one PPU nametable data byte plus address/setup. A full 32x30 nametable update is 960 bytes; a 960-bit visibility history costs 120 RAM bytes if used. Track changed cells and split updates over vblanks if necessary.'},legacy:{rule:'Use dark-lit-form.bin if within any circle, otherwise dark-form.bin. Index by the map LOOK byte. Add the physical background CHR base bank to the low six bits. dark-pal.bin makes palette 3 black, and palette 3 lit users fall back to palette 2 whose shadow is blue. Retained for the current ROM renderer.'}}};
}
function distanceBox(x,y,box){
  // Hero collision bounds are +/-5 horizontally, +/-8 vertically (DESIGN.md section 3).
  const dx=Math.max(box[0]-(x+5),(x-5)-box[2],0),dy=Math.max(box[1]-(y+8),(y-8)-box[3],0);
  return Math.hypot(dx,dy);
}
function lightsFor(level,hero){
  const circles=[];let distance=160;
  for(const o of level.objects){
    const l=LIGHTS[o.o];if(!l)continue;
    circles.push({name:o.o,x:o.x+l.dx,y:o.y+l.dy,radius:l.radius});
    if(l.distancePenalty!==null){const d=o.box?distanceBox(hero.x,hero.y,o.box):Math.hypot(hero.x-o.x,hero.y-o.y);distance=Math.min(distance,d+l.distancePenalty);}
  }
  const darkness=Math.min(0.9,distance/160),radius=96-64*darkness;
  circles.push({name:'hero',x:hero.x,y:hero.y,radius});
  return {circles,darkness,radius};
}
function litAt(x,y,circles){return circles.some(l=>(x-l.x)**2+(y-l.y)**2<=l.radius**2);}
function darken(im,cx,cy,lighting,original){
  const {circles,darkness}=lighting;
  for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){
    const wx=x+cx,wy=y+cy,i=(y*im.w+x)*4;
    const X=original?wx:Math.floor(wx/8)*8+4,Y=original?wy:Math.floor(wy/8)*8+4;
    if(!litAt(X,Y,circles)){im.data[i]=im.data[i+1]=im.data[i+2]=0;im.data[i+3]=255;}
    else if(original){im.data[i]=Math.round(im.data[i]*(1-darkness));im.data[i+1]=Math.round(im.data[i+1]*(1-darkness));}
  }
  return im;
}
function camera(level,hero){return {cx:Math.max(0,Math.min(level.cols*16-256,Math.floor(hero.x-128))),cy:Math.max(0,Math.min(level.rows*16-208,Math.floor(hero.y-104)))};}
function generatedScene(src,bg,sp,rest,level,hero,options={}){
  const {cx,cy}=camera(level,hero),original=image(256,208),nes=image(256,208),anim=new Map(sp.animations.map(a=>[a.name,a]));
  const look=level.look.slice(),mandatory=new Set(rest.entries.filter(t=>t.type!==null).map(t=>t.type)),taken=new Set(),moving=[];
  // Resting objects use their own source origins in the original. On NES a
  // single-cell look is used only if the cell is otherwise empty.
  const objectAt=new Map(level.objects.map(o=>[`${o.o}:${o.x}:${o.y}`,o]));
  for(let i=0;i<level.things.length&&level.things[i];i+=4){
    const [type,col,row,extra]=level.things.subarray(i,i+4),t=things[type];
    // The generator's synthetic hidden cell carries no drawable sprite.
    if(t.name==='hiddenCell')continue;
    const x=col*16+t.dx,y=row*16+t.dy,o=objectAt.get(`${t.object}:${x}:${y}`);
    let name=o?.sprite;
    if(!name||!src.sprites.has(name)){
      const text=fs.readFileSync(path.join(src.root,'objects',t.object+'.gml'),'utf8');name=/^\/\/ sprite (\S+)/.exec(text)?.[1];
    }
    if(t.name==='dice')name='sDice'+extra;
    if(t.name==='kaliHead')name='sKaliHead'+extra;
    if(!src.sprites.has(name))continue;
    const m=src.sprites.get(name),id=bg.names[name],at=row*level.cols+col;
    const restLook=t.category!=='creature'&&!mandatory.has(type)&&id!==undefined&&!taken.has(at)&&!level.kind[at];
    if(restLook){look[at]=id;taken.add(at);}
    moving.push({name,x,y,drawNes:!restLook,m});
  }
  const oldBlue=options.backdrop;
  const pattern=oldBlue?render(digits(oldBlue.name,64,64),64,64,[15,oldBlue.color,45,61]):null;
  const dark=options.dark,light=dark?lightsFor(level,hero):null;
  const darkTable=options.tables;
  const renderCache=new Map();
  for(let r=Math.floor(cy/16);r<Math.ceil((cy+208)/16);r++)for(let c=Math.floor(cx/16);c<Math.ceil((cx+256)/16);c++){
    const l=bg.looks[level.look[r*level.cols+c]],b=bg.looks[bg.names[`bgCave_${c%4}_${r%4}`]],n=bg.looks[look[r*level.cols+c]],x=c*16-cx,y=r*16-cy;
    blit(original,b.original,x,y);blit(original,l.original,x,y);
    if(pattern&&n.name.startsWith('bgCave_'))blit(nes,crop(pattern,(c%4)*16,(r%4)*16,16,16),x,y);
    else if(dark&&options.legacyDark){
      if(!renderCache.has(n.id)){const pal=darkTable.lit[n.id]>>6;renderCache.set(n.id,render(n.p,16,16,[...darkTable.darkPal.subarray(pal*4,pal*4+4)]));}
      blit(nes,renderCache.get(n.id),x,y);
    }else blit(nes,n.rendered,x,y);
  }
  for(const o of moving){
    const x=o.x-o.m.ox-cx,y=o.y-o.m.oy-cy;if(x+o.m.w<0||y+o.m.h<0||x>=256||y>=208)continue;
    const a=anim.get(o.name),im=a?.frames[0]?.original||src.sprite(o.name);blit(original,im,x,y);
  }
  const stand=anim.get('sStandLeft'),heroFrame=stand.frames[0],hx=hero.x-stand.ox-cx,hy=hero.y-stand.oy-cy;
  blit(original,heroFrame.original,hx,hy);
  if(dark){darken(original,cx,cy,light,true);darken(nes,cx,cy,light,false);}
  for(const o of moving){
    if(!o.drawNes||dark&&!litAt(o.x,o.y,light.circles))continue;
    const a=anim.get(o.name);if(!a)continue;
    blit(nes,a.frames[0].rendered,o.x-a.ox-cx,o.y-a.oy-cy);
  }
  blit(nes,heroFrame.rendered,hx,hy);
  return {original,nes,light,cx,cy};
}
module.exports={tables,lightsFor,litAt,darken,generatedScene};
