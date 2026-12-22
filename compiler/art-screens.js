const {image,blit,crop,scale}=require('./art-images');
const {quantize,render,histogram,choose}=require('./art-colour');
const {planar,BG,BackgroundBanks}=require('./tiles-mines');
const {UNUSED_SPRITES}=require('./art-scope');
const EXTRA_FONT = {
  '[':['01110','01000','01000','01000','01000','01000','01110'],
  '\\':['10000','01000','01000','00100','00010','00010','00001'],
  ']':['01110','00010','00010','00010','00010','00010','01110'],
  '^':['00100','01010','10001','00000','00000','00000','00000'],
  '_':['00000','00000','00000','00000','00000','00000','11111']
};
function font(src){
  const glyphs=[];
  for(let c=32;c<=95;c++){
    if(c<=90){const im=src.sprite('sFontSmall',c-32);const p=Buffer.alloc(64);for(let i=0;i<64;i++)if(im.data[i*4+3]>127&&im.data[i*4]>127)p[i]=3;glyphs.push(p);}
    else {const p=Buffer.alloc(64),rows=EXTRA_FONT[String.fromCharCode(c)];for(let y=0;y<7;y++)for(let x=0;x<5;x++)if(rows[y][x]==='1')p[y*8+x+1]=3;glyphs.push(p);}
  }
  return glyphs;
}
function hud(src){
  const glyphs=font(src),chr=Buffer.alloc(4096),icons={},excluded=[],white=BG[2];
  glyphs.forEach((p,i)=>planar(p).copy(chr,(i+32)*16));
  const names=['sHeart','sBombIcon','sRopeIcon','sDollarSign','sHoldItemIcon','sCompassIcon','sStickyBombIcon','sTimerIcon',...Array.from(src.sprites.keys()).filter(n=>/Icon$|Ico$/.test(n))];
  let tile=0;
  function icon(name,frame,tiles,key=name){
    const im=src.sprite(name,frame),pal=choose(histogram([im],false),BG,false),p=quantize(im,BG[pal],false);
    if(im.w!==16||im.h!==16)throw Error(`Unexpected HUD icon size: ${name}`);
    for(let y=0;y<16;y+=8)for(let x=0;x<16;x+=8){const t=Buffer.alloc(64);for(let j=0;j<8;j++)p.copy(t,j*8,(y+j)*16+x,(y+j)*16+x+8);planar(t).copy(chr,tiles[(y>>3)*2+(x>>3)]*16);}
    icons[key]={tiles,palette:pal,source:name,frame};
  }
  for(const name of new Set(names)){
    if(tile===32)tile=96;
    if(tile+4>256)throw Error('HUD CHR full');
    const tiles=[tile,tile+1,tile+2,tile+3];tile+=4;
    if(UNUSED_SPRITES[name]){excluded.push({name,tiles,reason:UNUSED_SPRITES[name]});continue;}
    icon(name,0,tiles);
  }
  // Reuse the later-area icon slots for actual mine HUD states.
  const extras=[['sBowDisp',0],['sUdjatEyeIcon2',0],...Array.from({length:4},(_,i)=>['sKapalaIcon',i+1])];
  for(const [i,[name,frame]] of extras.entries()){
    const tiles=excluded[i]?.tiles;if(!tiles)throw Error('No reclaimed HUD icon slot');
    icon(name,frame,tiles,frame?name+'-'+frame:name);
  }
  for(const name of ['sCompassDown','sCompassLL','sCompassLR','sCompassLeft','sCompassRight','sCompassSmallDown','sCompassSmallLL','sCompassSmallLR','sCompassSmallLeft','sCompassSmallRight']){
    if(tile+4>256)throw Error('HUD CHR full');icon(name,0,[tile,tile+1,tile+2,tile+3]);tile+=4;
  }
  const preview=image(256,48);
  const first=['sHeart','sBombIcon','sRopeIcon','sDollarSign'];
  function text(dst,str,x,y){for(const c of str.toUpperCase()){const p=glyphs[c.charCodeAt(0)-32];if(p)blit(dst,render(p,8,8,white,true),x,y);x+=8;}}
  first.forEach((name,i)=>{const im=src.sprite(name),p=quantize(im,BG[icons[name].palette],false);blit(preview,render(p,16,16,BG[icons[name].palette]),i*64,8);});
  ['04','04','04','1234'].forEach((s,i)=>text(preview,s,i*64+16,16));
  text(preview,'ITEM  ROPE  BOMB  PASTE',8,32);
  return {chr,icons,glyphs,preview,text,excluded};
}
function center(dst,hud,str,y){hud.text(dst,str,Math.floor((dst.w-str.length*8)/2),y);}
function fill(im,color=[0,0,0]){for(let i=0;i<im.data.length;i+=4)im.data.set([...color,255],i);return im;}
function encodeScreen(im){
  const banks=new BackgroundBanks(),name=Buffer.alloc(960),exram=Buffer.alloc(960),preview=fill(image(256,240));
  for(let y=0;y<15;y++)for(let x=0;x<16;x++){
    const cell=crop(im,x*16,y*16,16,16),pal=choose(histogram([cell],false),BG,false),p=quantize(cell,BG[pal],false),{bank,ids}=banks.add(p);
    for(let j=0;j<2;j++)for(let i=0;i<2;i++){const off=(y*2+j)*32+x*2+i;name[off]=ids[j*2+i];exram[off]=pal<<6|bank;}
    blit(preview,render(p,16,16,BG[pal]),x*16,y*16);
  }
  return {chr:banks.bytes(),name,exram,preview};
}
function screens(src,bg,sp,h){
  const notice=fill(image(256,240));
  ['BASED ON SPELUNKY','(C) 2008, 2009','DEREK YU AND MOSSMOUTH, LLC.','','UNOFFICIAL NES MOD.','NOT FOR SALE.','','ORIGINAL MUSIC:','GEORGE BUZINKAI','JONATHAN PERRY','','PRESS START'].forEach((s,i)=>center(notice,h,s,32+i*14));
  const title=fill(image(256,240));
  blit(title,src.sprite('sTitleBG'),32,48);blit(title,src.sprite('sTitle'),64,80);
  center(title,h,'UNOFFICIAL NES MOD',144);center(title,h,'PRESS START',176);center(title,h,'NOT FOR SALE',208);
  const over=fill(image(256,240));
  for(let y=0;y<240;y+=16)for(let x=0;x<256;x+=16){const look=bg.looks[bg.names[`bgCave_${x/16%4}_${y/16%4}`]];blit(over,look.rendered,x,y);}
  blit(over,fill(image(208,96)),24,64);
  center(over,h,'GAME OVER',80);center(over,h,'FINAL SCORE',104);center(over,h,'$000000',120);center(over,h,'PRESS START',144);
  const transition=fill(image(256,240));
  const room=src.index.rooms.find(r=>r.name==='rTransition1');
  const brick=new Set(room.inst.filter(i=>i[2]==='oBrick').map(([x,y])=>`${x},${y}`));
  for(const [x,y,object] of room.inst){
    if(object==='oBrick'){
      const look=bg.looks[bg.names[brick.has(`${x},${y-16}`)?'sBrick':'sCaveUp']];blit(transition,look.rendered,x-32,y);continue;
    }
    if(object==='oPDummy'||object==='oTransition'||object==='oBricks')continue;
    const name='s'+object.slice(1);
    if(src.sprites.has(name))blit(transition,src.sprite(name),x-32,y);
  }
  center(transition,h,'LEVEL COMPLETED!',48);
  ['TIME  =','LOOT  =','KILLS =','MONEY ='].forEach((label,i)=>h.text(transition,label,24,64+i*16));
  // Keep the actor out of the static nametable; preview shows one walk frame as OAM.
  const encoded={notice:encodeScreen(notice),title:encodeScreen(title),gameover:encodeScreen(over),transition:encodeScreen(transition)};
  const run=sp.animations.find(a=>a.name==='sRunLeft').frames[0];
  const transitionPreview=fill(image(256,240));blit(transitionPreview,encoded.transition.preview,0,0);blit(transitionPreview,run.rendered,80,176);
  encoded.transition.walkPreview=transitionPreview;
  return encoded;
}
module.exports={hud,screens};
