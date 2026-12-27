const {image,blit,crop,scale}=require('./art-images');
const {quantize,render,histogram,choose,capHighlights}=require('./art-colour');
const {planar,BG,BackgroundBanks}=require('./tiles-mines');
const {UNUSED_SPRITES}=require('./art-scope');
const {digits}=require('./art-overrides');
const {ordinary}=require('./mine-colours');
const fs=require('fs');
const path=require('path');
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
function hud(src,themed=false){
  const palettes=themed?ordinary.slice(0,4):BG;
  const glyphs=font(src),chr=Buffer.alloc(4096),icons={},excluded=[],white=palettes[2],pictures={};
  glyphs.forEach((p,i)=>planar(p).copy(chr,(i+32)*16));
  const names=['sHeart','sBombIcon','sRopeIcon','sDollarSign','sHoldItemIcon','sCompassIcon','sStickyBombIcon','sTimerIcon',...Array.from(src.sprites.keys()).filter(n=>/Icon$|Ico$/.test(n))];
  let tile=0;
  function icon(name,frame,tiles,key=name){
    const im=src.sprite(name,frame),bomb=key==='sMineBombIcon';
    const pal=bomb?2:choose(histogram([im],false),BG,false);
    const handDrawn=bomb?'mine-bomb-icon':name==='sRopeIcon'?'hud-rope-icon':null;
    const p=handDrawn?digits(handDrawn,16,16):quantize(im,BG[pal],false);
    if(im.w!==16||im.h!==16)throw Error(`Unexpected HUD icon size: ${name}`);
    for(let y=0;y<16;y+=8)for(let x=0;x<16;x+=8){const t=Buffer.alloc(64);for(let j=0;j<8;j++)p.copy(t,j*8,(y+j)*16+x,(y+j)*16+x+8);planar(t).copy(chr,tiles[(y>>3)*2+(x>>3)]*16);}
    icons[key]={tiles,palette:pal,source:name,frame};
    pictures[key]=p;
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
  if(themed){
    if(tile+4>256)throw Error('HUD CHR full');
    icon('sBombIcon',0,[tile,tile+1,tile+2,tile+3],'sMineBombIcon');
  }
  const preview=image(256,48);
  const first=['sHeart',themed?'sMineBombIcon':'sBombIcon','sRopeIcon','sDollarSign'];
  function text(dst,str,x,y){for(const c of str.toUpperCase()){const p=glyphs[c.charCodeAt(0)-32];if(p)blit(dst,render(p,8,8,white,true),x,y);x+=8;}}
  first.forEach((name,i)=>blit(preview,render(pictures[name],16,16,palettes[icons[name].palette]),i*64,8));
  ['04','04','04','1234'].forEach((s,i)=>text(preview,s,i*64+16,16));
  text(preview,'ITEM  ROPE  BOMB  PASTE',8,32);
  return {chr,icons,glyphs,preview,text,excluded};
}
function center(dst,hud,str,y){hud.text(dst,str,Math.floor((dst.w-str.length*8)/2),y);}
function fill(im,color=[0,0,0]){for(let i=0;i<im.data.length;i+=4)im.data.set([...color,255],i);return im;}
function sourceText(src,im,text,x,y,size,color){
  for(const c of text){
    const glyph=src.sprite(size===16?'sFont':'sFontSmall',c.charCodeAt(0)-32);
    for(let i=0;i<glyph.data.length;i+=4)if(glyph.data[i+3]>=128&&glyph.data[i]>127)glyph.data.set([...color,255],i);
    else glyph.data[i+3]=0;
    blit(im,glyph,x,y);x+=size;
  }
}
function encodeScreen(im,style,palettes=BG,tileStyle){
  const banks=new BackgroundBanks(),name=Buffer.alloc(960),exram=Buffer.alloc(960),preview=fill(image(256,240));
  for(let y=0;y<15;y++)for(let x=0;x<16;x++){
    const cell=crop(im,x*16,y*16,16,16),choice=style?.(cell,x,y);
    const pal=choice?.pal??choose(histogram([cell],false),palettes,false),p=quantize(cell,palettes[pal],false,choice?.map);
    if(choice?.maxHighlights!==undefined)capHighlights(p,16,16,choice.maxHighlights);
    const quadrantPalettes=[pal,pal,pal,pal];
    if(tileStyle)for(let q=0;q<4;q++){
      const X=q%2*8,Y=(q>>1)*8,tile=crop(cell,X,Y,8,8),tileChoice=tileStyle(tile,x*2+q%2,y*2+(q>>1));
      const tp=tileChoice?.pal??choose(histogram([tile],false),palettes,false),indices=tileChoice?.indices??quantize(tile,palettes[tp],false,tileChoice?.map);
      quadrantPalettes[q]=tp;
      for(let row=0;row<8;row++)indices.copy(p,(Y+row)*16+X,row*8,row*8+8);
    }
    const {bank,ids}=banks.add(p);
    for(let j=0;j<2;j++)for(let i=0;i<2;i++){
      const q=j*2+i,off=(y*2+j)*32+x*2+i;name[off]=ids[q];exram[off]=quadrantPalettes[q]<<6|bank;
      if(tileStyle){const tile=Buffer.alloc(64);for(let row=0;row<8;row++)p.copy(tile,row*8,(j*8+row)*16+i*8,(j*8+row)*16+i*8+8);blit(preview,render(tile,8,8,palettes[quadrantPalettes[q]]),x*16+i*8,y*16+j*8);}
    }
    if(!tileStyle)blit(preview,render(p,16,16,palettes[pal]),x*16,y*16);
  }
  return {chr:banks.bytes(),name,exram,preview};
}
function screens(src,bg,sp,h){
  const notice=fill(image(256,240));
  const noticeBlocks=[
    [24,['BASED ON SPELUNKY','(C) 2008, 2009','DEREK YU AND MOSSMOUTH, LLC.']],
    [72,['UNOFFICIAL NES MOD.','NOT FOR SALE.']],
    [106,['ORIGINAL MUSIC:','GEORGE BUZINKAI','JONATHAN PERRY']],
    [156,['SPELUNKY2NES','NES PORT','SPELUNKY2NES.BERRRY.APP']],
    [206,['PRESS START']],
  ];
  for(const [top,lines] of noticeBlocks)lines.forEach((s,i)=>center(notice,h,s,top+i*14));
  const title=fill(image(256,240));
  blit(title,src.sprite('sTitleBG'),32,48);blit(title,src.sprite('sTitle'),64,80);
  center(title,h,'UNOFFICIAL NES MOD',144);center(title,h,'PRESS START',176);center(title,h,'NOT FOR SALE',208);
  const over=fill(image(256,240));
  for(let y=0;y<240;y+=16)for(let x=0;x<256;x+=16){const look=bg.looks[bg.names[`bgCave_${x/16%4}_${y/16%4}`]];blit(over,look.rendered,x,y);}
  blit(over,fill(image(208,96)),24,64);
  sourceText(src,over,'GAME OVER',56,72,16,[255,255,0]);
  sourceText(src,over,'FINAL SCORE',84,104,8,[255,255,0]);
  sourceText(src,over,'$000000',72,120,16,[255,255,255]);
  sourceText(src,over,'PRESS START',84,144,8,[255,255,0]);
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
  // Keep the supplied title panel's cool rock separate from its gold letters.
  // A cell containing letters uses the gold ramp, with dark rock reduced to black.
  const titleGold={'272018':0,'493c2f':1,'70674e':2,'ad9b68':3},titleRock={'0e141b':0,'131b24':1,'070c10':0,'1b2634':1,'10171f':0};
  function titleStyle(cell,x,y){
    if(x<2||x>=14||y<3||y>=8)return;
    let gold=false;for(let i=0;i<cell.data.length;i+=4)if(titleGold[cell.data.subarray(i,i+3).toString('hex')]!==undefined){gold=true;break;}
    return {pal:gold?1:3,map:{...titleRock,...titleGold,...(gold?{'131b24':0,'1b2634':0}:{})}};
  }
  const encoded={notice:encodeScreen(notice),title:encodeScreen(title,titleStyle),gameover:encodeScreen(over),transition:encodeScreen(transition)};
  encoded.title.sourcePanel=titleReference(src);
  const run=sp.animations.find(a=>a.name==='sRunLeft').frames[0];
  const transitionPreview=fill(image(256,240));blit(transitionPreview,encoded.transition.preview,0,0);blit(transitionPreview,run.rendered,80,176);
  encoded.transition.walkPreview=transitionPreview;
  return encoded;
}
// Static review from decoded source images and room metadata. No gameplay or
// opening fade is simulated; crop the 320px source view to the NES width.
function titleReference(src){
  const im=fill(image(256,240)),room=src.index.rooms.find(r=>r.name==='rTitle'),back=src.background('bgCave');
  for(let y=0;y<240;y+=64)for(let x=-32;x<256;x+=64)blit(im,back,x,y);
  const headers=new Map();
  for(const [,,name] of room.inst)if(!headers.has(name)){
    const code=fs.readFileSync(path.join(src.root,'objects',name+'.gml'),'utf8'),m=/^\/\/ sprite (\S+).*? depth (-?\d+)/.exec(code);
    if(m&&src.sprites.has(m[1]))headers.set(name,{sprite:m[1],depth:Number(m[2])});
    else headers.set(name,null);
  }
  const instances=room.inst.filter(([x,,n])=>x>=320&&headers.get(n)).sort((a,b)=>headers.get(b[2]).depth-headers.get(a[2]).depth);
  for(const [x,y,n] of instances){const {sprite}=headers.get(n),p=src.sprites.get(sprite);blit(im,src.sprite(sprite),x-352-p.ox,y-p.oy);}
  return im;
}
function gameOverReference(src,scene){
  const im=fill(image(256,240));blit(im,scene,0,24);
  sourceText(src,im,'GAME OVER',56,48,16,[255,255,0]);
  sourceText(src,im,'FINAL SCORE:',56,80,8,[255,255,0]);
  sourceText(src,im,'$0',56,88,16,[255,255,255]);
  sourceText(src,im,'PRESS X FOR HIGH SCORES.',32,120,8,[255,255,0]);
  return im;
}
module.exports={hud,screens,gameOverReference,encodeScreen,fill,titleReference};
