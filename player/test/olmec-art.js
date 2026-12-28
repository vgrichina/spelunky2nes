#!/usr/bin/env node
'use strict';
// Olmec's real pictures, by forth/forth/olmec-draw.fth, in the real room of level 16. Every NES picture is compared, pixel by pixel, with one
// composed here from the source pictures: own colour rules for him, no tile, map or CHR byte of the pack is read for it.
// The room's colours are those the art chose for each look before it cut them into tiles.
//   node player/test/olmec-art.js [--seed 1] [--steps 9000] [--faults] [--pictures]
// Needs build/orig, build/art/olmec and build/olmec (compiler/olmec-pack.js). Builds its ROM in build/olmec/test.
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
process.chdir(path.join(__dirname,'../..'));
const createNes=require('../nes'),{rasterAudit}=require('./raster-audit'),{encodePng}=require('../../tools/png');
const {source,image,blit}=require('../../compiler/art-images'),{background}=require('../../compiler/tiles-mines'),{areaBackground}=require('../../compiler/art-area'),{areas}=require('../../compiler/art-area-config');
const kit=require('../../reference/area-kit'),X=require('../../reference/area-olmec'),C=require('../../reference/creatures'),W=require('../../reference/world'),{KIND}=require('../../compiler/kinds');
const arg=(n,d)=>{const i=process.argv.indexOf('--'+n);return i<0?d:Number(process.argv[i+1]);},flag=n=>process.argv.includes('--'+n);
const SEED=arg('seed',1),STEPS=arg('steps',9000),PACK='build/olmec/',DIR=PACK+'test/',COLS=42,ROWS=55,WIDE=672,HIGH=880,NONE=65535,AWAY={x:0,y:1000},SURFACE=768;
const gem=(y,id)=>id===2||id===3||id>3&&y+21<=SURFACE;        // his jewel shows
fs.mkdirSync(DIR,{recursive:true});
const read=f=>fs.readFileSync(f),json=f=>JSON.parse(read(f)),layout=json(PACK+'overlay-layout.json'),art='build/art/olmec/',pal=read(art+'pal.bin'),names=json(art+'looks.json');

// ---- what he must look like, from the source pictures
const src=source('build/orig');
const rgb=Array.from(createNes.PALETTE,v=>[v>>16&255,v>>8&255,v&255]);
const linear=v=>(v/=255)<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4);
function oklab(c){                                   // Ottosson's OKLab, written anew for this test
  const [r,g,b]=c.map(linear),k=[[0.4122214708,0.5363325363,0.0514459929],[0.2119034982,0.6806995451,0.1073969566],[0.0883024619,0.2817188376,0.6299787005]].map(m=>Math.cbrt(m[0]*r+m[1]*g+m[2]*b));
  return [[0.2104542553,0.7936177850,-0.0040720468],[1.9779984951,-2.4285922050,0.4505937099],[0.0259040371,0.7827717662,-0.8086757660]].map(m=>m[0]*k[0]+m[1]*k[1]+m[2]*k[2]);
}
const far=(a,n)=>{const p=oklab(a),q=oklab(rgb[n]);return (p[0]-q[0])**2+1.5*((p[1]-q[1])**2+(p[2]-q[2])**2);};
const near=(a,colours)=>colours.reduce((best,n)=>far(a,n)<far(a,best)?n:best);
// Source colour -> NES colour of the free Olmec, written down by hand from the picture: dark, brown, gold, light.
const GOLD={'000000':0x0f,'242100':0x0f,'493e00':0x17,'6a5300':0x17,'967900':0x17,'400000':0x17,'800000':0x17,c00000:0x17,d3a900:0x28,ff4040:0x28,ffe600:0x38,ffff00:0x38,ffffff:0x38,ff8080:0x38,ffc0c0:0x38};
const pixel=(im,x,y)=>{const i=(y*im.w+x)*4;return im.data[i+3]<128?null:[...im.data.subarray(i,i+3)];};
const free=src.sprite('sOlmec'),isRed=c=>c&&c[0]>40&&c[0]>1.6*c[1]&&c[0]>1.6*c[2];
const OLIVE=[0x0f,0x07,0x18,0x3d],stoneShades={'493c2f':0x07,'70674e':0x18,ad9b68:0x3d,d6cdb1:0x3d};
assert.deepEqual([...pal.subarray(0,4)],OLIVE,'Olmec and the bricks share BG0');
const J={x:28,y:11,w:8,h:10},JEWEL=(row=>[...pal.subarray(16+4*row+1,16+4*(row+1))])(json(art+'sprites.json').sOlmecJewel.palette),jewel=new Uint8Array(J.w*J.h);
for(let y=0;y<64;y++)for(let x=0;x<64;x++)if(isRed(pixel(free,x,y)))assert(x>=J.x&&x<J.x+J.w&&y>=J.y&&y<J.y+J.h,'a red pixel outside the jewel');
for(let y=0;y<J.h;y++)for(let x=0;x<J.w;x++){const c=pixel(free,J.x+x,J.y+y);if(isRed(c)||c&&Math.min(...c)>180)jewel[y*J.w+x]=near(c,JEWEL);}
const awake={'242100':[0x0f,0x07],'493e00':[0x07],'6a5300':[0x07,0x18],'967900':[0x18],'d3a900':[0x28],'ffe600':[0x28],'ffff00':[0x28],'ffffff':[0x28],'000000':[0x0f]};
const bodies=['sOlmecStart1','sOlmecStart2','sOlmecStart3','sOlmec'].map((name,id)=>{
  const im=src.sprite(name),out=new Uint8Array(4096).fill(0x0f),ramps=[[...pal.subarray(4,8)],[0x0f,0x07,0x2d,0x3d]];
  for(let r=0;r<64;r+=8)for(let c=0;c<64;c+=8){
    const pixels=Array.from({length:64},(_,i)=>pixel(im,c+(i&7),r+(i>>3)));
    const inks=pixels.map(v=>v&&Buffer.from(v).toString('hex'));
    const gold=inks.filter(k=>k&&k!=='000000'&&Object.hasOwn(GOLD,k)).length;
    const stone=inks.filter(k=>k&&k!=='000000'&&!Object.hasOwn(GOLD,k)).length;
    const output=ramps.map((ramp,j)=>pixels.map((v,i)=>v?(j===0?GOLD[inks[i]]??near(v,ramp):near(v,ramp)):0x0f));
    const native=inks.map((k,i)=>output[k&&Object.hasOwn(GOLD,k)?0:1][i]);
    const cost=output.map(row=>row.reduce((sum,ink,i)=>sum+(pixels[i]?far(rgb[native[i]],ink):0),0));
    const row=!gold?1:!stone?0:cost[1]<cost[0]||cost[1]===cost[0]&&stone>=gold?1:0;
    for(let i=0;i<64;i++){
      const x=c+(i&7),y=r+(i>>3),v=pixels[i];if(!v)continue;
      const ink=inks[i];
      if(id<3&&row===1){
        const outside=[[x-1,y],[x+1,y],[x,y-1],[x,y+1]].some(([a,b])=>a<0||a>=64||b<0||b>=64||pixel(im,a,b)===null);
        out[y*64+x]=ink==='261410'||ink==='272018' ? OLIVE[outside?1:(x+y)%2] : stoneShades[ink]??OLIVE[ramps[1].indexOf(output[1][i])];
      }else if(id<3)out[y*64+x]=output[row][i];
      else { const look=awake[ink];assert(look||Object.hasOwn(GOLD,ink),'unknown colour '+v);out[y*64+x]=look?look[(x+y)%look.length]:0x07; }
      if(id===3&&x>=J.x&&x<J.x+J.w&&y>=J.y&&y<J.y+J.h&&jewel[(y-J.y)*J.w+x-J.x])out[y*64+x]=0x07;   // under the jewel
    }
  }
  assert(read(PACK+layout.frames[id].referenceFile).equals(Buffer.from(out)),name+': the pack\'s reference file differs from the picture composed here');
  return out;
});

// ---- the room and a real fight in it
X.install(C);
const looks=areaBackground(src,background(src),areas.olmec).looks;
const BRICK={'000000':0,'261410':0,'272018':0,'493c2f':1,'70674e':2,ad9b68:3,'182808':1,'406618':2,c1b58e:2};
for(const look of looks.filter(l=>l&&/^sTemple(?:Down|Up[2-8]?)?$/.test(l.name))){
  assert.equal(look.pal,0,look.name+' uses BG0');
  for(let i=0;i<look.p.length;i++){
    const rgba=look.original.data.subarray(i*4,i*4+4),key=rgba.subarray(0,3).toString('hex');
    if(rgba[3]>=128&&Object.hasOwn(BRICK,key))assert.equal(look.p[i],BRICK[key],look.name+' ink '+key+' at pixel '+i);
  }
}
const cellColours=looks.map(l=>l&&Uint8Array.from(l.p,p=>l.p&&pal[p?l.pal*4+p:0]));
const world=W.createWorld(16,SEED,{state:{}}),firstKind=world.kind.slice(),firstLook=world.look.slice();
const KINDNAME=Object.fromEntries(Object.entries(KIND).map(([k,v])=>[v,k]));
const behind=(c,r)=>names[`bgTemple_${c&1}_${r&1}`];
const clampX=v=>Math.max(0,Math.min(416,v)),clampY=v=>Math.max(0,Math.min(673,v));
function fight(){
  const w=world,h=w.hero,o=w.objects.find(q=>q.type==='olmec'),roll=kit.rng(SEED+99,16),out=[];let pad=0,rest=0,last;
  h.hp=4;
  for(let t=0;t<STEPS*4&&out.length<STEPS;t++){
    if(t%10===0)pad=[1,2,1,2,0,4,8][roll(7)]|(roll(3)?0:128);
    if(!w.asleep&&!o.dead&&t%160===0)for(let k=0;k<60;k++){   // the hero near him, so that he digs
      const x=o.x+roll(96)-16,y=o.y+(roll(4)?72+roll(100):roll(90)-20);
      if(x>24&&x<640&&y>24&&y<750&&!w.map.hit(x-8,y-9,17,18)){h.x=x;h.y=y;h.vx=h.vy=0;h.fallTimer=0;break;}
    }
    const before=w.kind.slice();w.step(pad);
    if(h.dead||h.hp<=0){h.dead=false;h.hp=4;h.stunned=false;h.bounced=false;h.y=Math.max(24,h.y-90);if(!o.dead)o.off=false;}
    const edits=[];w.kind.forEach((k,i)=>{if(k!==before[i])edits.push({c:i%COLS,r:i/COLS|0,kind:k,look:k===KIND.exit?names.sExit:k===KIND.border?w.look[i]||firstLook[i]:behind(i%COLS,i/COLS|0)});});
    const sunk=o.status===X.DROWNING&&o.y+64>SURFACE,rows=(SURFACE>>3)-(o.y>>3);
    if(sunk)for(let c=o.x>>4;c<=(o.x+63)>>4;c++)for(let r=SURFACE>>4;r<ROWS-1&&r*16<o.y+64;r++)assert(/lava/i.test(KINDNAME[w.kind[r*COLS+c]]),`no lava at ${c},${r}: ${KINDNAME[w.kind[r*COLS+c]]}`);
    const s={...(o.dead||sunk&&rows<=0?AWAY:{x:o.x,y:o.y}),frame:sunk&&rows<=8?3+Math.max(1,rows):o.pic,cx:clampX(w.displayX),cy:clampY(w.displayY),edits,status:o.dead?'dead':o.status};
    const same=last&&!edits.length&&['x','y','frame','cx','cy'].every(k=>s[k]===last[k]);
    rest=same?rest+1:0;last=s;if(rest<3)out.push(s);          // long rests are cut to two steps
    if(o.dead&&rest>20)break;
  }
  return out;
}
const steps=fight(),real=steps.length;
const end=steps.at(-1);
// Then places he never goes to: all phases, the four edges of the room and of the picture, and coming back.
const add=(x,y,cx,cy,speed)=>steps.push({x,y,frame:3,cx:clampX(cx),cy:clampY(cy),edits:[],status:'made',speed});
for(let i=0;i<70;i++)add(AWAY.x,AWAY.y,208,424,i?16:8);                                         // gone; while he is taken away the view may move 8 pixels, not 16
for(let i=0;i<24;i++)add(304,900-i*14,208,424);       // up from below the room's end
for(let dy=0;dy<8;dy++)for(let dx=0;dx<8;dx++)add(304+(dy&1?7-dx:dx),574-dy,208,424);
for(let i=1;i<=480;i++){const x=304-Math.min(i,304)+Math.max(0,i-340),y=Math.max(0,Math.round(567-i*1.4-60*Math.sin(Math.PI*i/480)));add(x,y,x-92,y-85);}
for(let i=1;i<=100;i++)add(140+i*6,Math.round(20*Math.abs(Math.sin(i/9))),140+i*6-92,0);          // along the top, out at the right
for(let i=1;i<=30;i++)add(740-i*6,i*8,416,i*8);
for(let i=1;i<=104;i++)add(560,240+i*7,416,240+i*7-85);                                           // down and out at the bottom
for(let i=1;i<=14;i++)add(560,968-i*14,416,673);
for(const [cx,cy] of [[416,673],[330,560],[416,560],[330,673]])for(let i=0;i<14;i++)add(560,772,cx,cy,16); // he stands, the view runs over his edges

// ---- changed cells: which can be drawn, and when. A cell under him must not be drawn over him.
const COVER={drawn:0,hidden:0,maxDelay:0,maxWaiting:0};
{
  const tilesOf=p=>{const x=p.x&~1;return {l:x>>3,r:(x>>3)+8+((x&7)>0),t:p.y>>3,b:(p.y>>3)+Math.min(8+((p.y&7)>0),p.frame>3?p.frame-3:9)};};
  let waiting=[],old=AWAY;
  steps.forEach((s,i)=>{
    for(const e of s.edits)waiting.push({...e,since:i});
    s.draw=[];s.poke=[];
    const rects=[old,s].map(tilesOf),later=[];
    for(const e of waiting){
      const l=e.c*2,t=e.r*2,cover=rects.map(q=>{let n=0;for(const [x,y] of [[l,t],[l+1,t],[l,t+1],[l+1,t+1]])n+=x>=q.l&&x<q.r&&y>=q.t&&y<q.b;return n;});
      if(cover[0]===4&&cover[1]===4){s.poke.push(e);COVER.hidden++;}
      else if(!cover[0]&&!cover[1]&&s.draw.length<2){s.draw.push(e);COVER.drawn++;COVER.maxDelay=Math.max(COVER.maxDelay,i-e.since);}
      else later.push(e);
    }
    waiting=later;COVER.maxWaiting=Math.max(COVER.maxWaiting,waiting.length);old=s;
  });
  COVER.leftOver=waiting.length;
}

// ---- the ROM
const symbols=f=>Object.fromEntries(read(f).toString().trim().split('\n').map(l=>[l.slice(5),parseInt(l,16)]));
function build(){
  const K8=8192,room=Buffer.alloc(K8);
  read(art+'looks.bin').copy(room);pal.copy(room,0x500);Buffer.from(firstKind).copy(room,0x600);Buffer.from(firstLook).copy(room,0x1000);
  fs.writeFileSync(PACK+'overlay-room.bin',room);
  const data=Buffer.alloc((89-2)*K8);room.copy(data);read(PACK+'overlay-map-89.bin').copy(data,(89-3)*K8);fs.writeFileSync(DIR+'overlay-data.bin',data);
  const chr=Buffer.alloc(1<<20);read(PACK+'overlay-region.chr').copy(chr,128*4096);
  chr.fill(0,191*4096,191*4096+16);                   // the engine's test text clears the bar with tile 0, which is a picture in the game's own bank
  fs.writeFileSync(DIR+'overlay.chr',chr);
  const f=layout.frames[3],area=json(art+'area-layout.json'),win=art+'window/',jewelArt=json(win+'sprites.json').sOlmecJewel,at=n=>read(`${win}${n}-${jewelArt.page}.bin`),frames=at('frames'),id=jewelArt.frames[0],o=frames.readUInt16LE(1+2*id);
  const slot=(frames[o+2]&1)*4+(frames[o+2]>>6);
  assert.deepEqual([frames[o],frames[o+1],frames[o+4],at('frame-slots')[id],at('frame-banks')[id],at('frame-masks')[id],slot],[1,0,0,255,255,0x20,5],'the jewel must be a single fixed sprite in slot 5');
  const hex=(n,v)=>`${v.toString(16)} CONSTANT ${n}`,base=area.windowBankBase1K;
  fs.writeFileSync(DIR+'overlay-addresses.fth',['HEX',hex('TEST_TILE_BASE',0xc000+f.tileOffset),hex('TEST_INDEX_BASE',0xc000+f.indexOffset),hex('TEST_DICT_BASE',0xc000+f.dictionaryOffset),hex('TEST_CHR_BASE',f.chrBase),hex('PACK_BANK',0x80|f.prgBank),
    hex('JEWEL_BASE',base),hex('JEWEL_TILE',frames[o+2]),hex('JEWEL_ATTR',frames[o+3]),'DECIMAL',''].join('\n'));
  // The module's own build, with these files in place of its geometric panel.
  let sh=read('forth/olmec-draw-test.sh').toString();
  const swap=(a,b)=>{assert(sh.includes(a),'forth/olmec-draw-test.sh has changed: '+a);sh=sh.replace(a,b);};
  swap('cd "$(dirname "$0")/.."',':');swap('OUT=build/engine/olmec-draw','OUT='+DIR.slice(0,-1));
  swap('node forth/tools/test-art.js "$OUT" --rows 55',':');swap('node forth/tools/overlay-test-art.js "$OUT"',':');swap('forth/forth/overlay-test.fth','forth/forth/olmec-art-test.fth');
  // This fixture stores both planes contiguously, as do its scrolling and overlay readers.
  const engine = read('forth/forth/engine.fth').toString();
  const split = /(CODE LOOK_PTR[^\n]*\n[^]*?)  cmp #\$70\n[^]*?(?=END-CODE)/;
  assert(split.test(engine), 'the split LOOK pointer has changed');
  fs.writeFileSync(DIR + 'flat-engine.fth', engine.replace(split, '$1  sta PTR+1\n  rts\n'));
  swap("fs.readFileSync('forth/forth/engine.fth','utf8')", "fs.readFileSync(out+'/flat-engine.fth','utf8')");
  const r=spawnSync('sh',['-c',sh],{encoding:'utf8'});fs.writeFileSync(DIR+'build.log',r.stdout+r.stderr);
  if(r.status)throw Error('build failed, see '+DIR+'build.log');
  fs.writeFileSync(PACK+'path.json',JSON.stringify(steps.map(({x,y,cx,cy,frame})=>({x,y,cx,cy,frame}))));
}
build();
const rom=read(DIR+'overlay.nes'),sym=symbols(DIR+'overlay.sym'),hud=read(art+'hud.bin');

// ---- run it and compare
function run(plant,forget){
  const image8=Buffer.from(rom);plant?.(image8);
  const room=new Uint8Array(WIDE*HIGH),lookNow=firstLook.slice(),audit=rasterAudit(sym);
  const paint=(c,r,look)=>{const p=cellColours[look];for(let y=0;y<16;y++)room.set(p.subarray(y*16,y*16+16),(r*16+y)*WIDE+c*16);lookNow[r*COLS+c]=look;};
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)paint(c,r,firstLook[r*COLS+c]);
  if(!plant)fs.writeFileSync(PACK+'overlay-room-reference.bin',room);
  let n,on=false,done=0,stage=null,checked=0,withBody=0,jewels=0,t0,s0,second,firstHalf=0,bottom=null,lastTick,lastSecond=0;const slow=[],load={};let still=false;
  const top={first:0,second:0,both:0,bottom:0,tiles:0,writes:0},shots=[],phases=new Set(),seen={};
  const byte=(name,off=0)=>{const a=sym[name]+off;return a>=0x6000&&a<0x8000?n.prgRam[a-0x6000]:n.ram[a];},word=name=>byte(name)|byte(name,1)<<8;
  const set=(name,v)=>{const a=sym[name];n.ram[a]=v&255;n.ram[a+1]=v>>8;};
  const want=new Uint8Array(61440);
  // The status bar is the engine's test text on blank tiles.
  for(let y=0;y<240;y++)for(let x=0;x<256;x++){
    const a=(y>=8&&y<16&&x>=32&&x<112?'NES ENGINE'.charCodeAt((x-32)>>3):32)*16+(y&7),p=(hud[a]>>(7-(x&7))&1)|(hud[a+8]>>(7-(x&7))&1)<<1;
    want[y*256+x]=y<24&&x>=8?pal[p]:pal[0];
  }
  function compose(cx,cy,bx,by,id){
    const ex=bx&~1,left=ex>>3<<3,right=left+(ex&7?72:64),up=by>>3<<3,down=up+Math.min(by&7?72:64,id>3?(id-3)*8:72),body=bx===NONE?null:bodies[Math.min(3,id)];
    for(let y=24;y<231;y++){
      const wy=cy+y-24,row=y*256;
      for(let x=8;x<256;x++){const wx=cx+x;want[row+x]=wx<WIDE&&wy<HIGH?room[wy*WIDE+wx]:pal[0];}
      if(!body||wy<up||wy>=down||wy>=HIGH)continue;
      for(let wx=Math.max(left,cx+8);wx<Math.min(right,cx+256,WIDE);wx++){const px=wx-ex,py=wy-by;want[row+wx-cx]=px>=0&&px<64&&py>=0&&py<64?body[py*64+px]:pal[0];}
    }
    const ax=ex+J.x-cx,ay=by+J.y-cy+24;                          // a sprite over the picture's edge is left out as a whole
    if(body&&gem(by,id)&&ax>=0&&ax<256&&ay>=24&&ay<=215){jewels++;for(let y=0;y<J.h;y++)for(let x=0;x<J.w;x++){const v=jewel[y*J.w+x];if(v&&ax+x>=8&&ax+x<256)want[(ay+y)*256+ax+x]=v;}}
  }
  function compare(){
    if(!on)return;
    const cx=word('DISPX'),cy=word('DISPY'),bx=word('BD_SHOW_X'),by=word('BD_SHOW_Y'),id=byte('BD_SHOW_FRAME');
    compose(cx,cy,bx,by,id);
    let bad=0,first;for(let i=0;i<61440;i++)if(n.screen[i]!==want[i]){bad++;first??={x:i&255,y:i>>8,want:want[i],got:n.screen[i]};}
    if(bad){const e=Error(JSON.stringify({picture:checked,step:done,status:steps[done]?.status,cx,cy,bx,by,id,bad,first}));Object.defineProperty(e,'picture',{value:n.screen.slice()});Object.defineProperty(e,'want',{value:want.slice()});throw e;}
    checked++;
    if(bx!==NONE&&bx+64>cx+8&&bx<cx+256&&by+64>cy&&by<cy+207){withBody++;phases.add(`${id}:${(bx&7)>>1},${by&7}`);seen[id]=(seen[id]||0)+1;}
    if(!plant&&flag('pictures')&&checked%2===0)shot(cx,cy,bx,by,id);
  }
  const wants=[['1-stone',s=>s.id===0&&s.cx===208&&s.cy===424],['2-half',s=>s.id===1&&s.cx===208],['3-nearly',s=>s.id===2],['4-jump',s=>s.id===3&&steps[done]?.status===2&&s.by<470],['5-falling',s=>s.id===3&&steps[done]?.status===6&&s.by>520&&s.by&7],['6-drowning',s=>s.id>3&&s.by>735],['7-edge',s=>s.id===3&&steps[done]?.status==='made'&&s.bx>=640&&s.bx<690&&s.cx>400]];
  function shot(cx,cy,bx,by,id){for(const w of wants)if(!w.done&&bx!==NONE&&w[1]({cx,cy,bx,by,id})){w.done=true;shots.push({name:w[0],screen:n.screen.slice(),room:lookNow.slice(),cx,cy,bx,by,id});}}
  const settle=()=>{if(stage){for(const e of stage)paint(e.c,e.r,e.look);stage=null;}};
  const watch=[...audit.watch,sym['BD-STEP'],sym['BG-BEGIN'],sym.SEND_STAGE,sym.SEND_COMMIT,sym['BG-PART'],sym.PUT_DIRTY,sym.BG_BOTTOM,sym.BG_NMI-3,sym.BG_NMI];
  n=createNes(image8,{powerOnSeed:219,writes:audit.writes,watch,onVblank:compare,onWrite(a,v){audit.write(n,a,v);},onExec(pc){
    audit.exec(n,pc);
    if(pc===sym['BD-STEP'])t0=n.cycles;
    if(forget&&pc===sym['BG-BEGIN']&&done===forget)n.prgRam[sym.BG_OLD_W-0x6000]=0;
    if(pc===sym.SEND_STAGE){firstHalf=n.cycles-t0;second=true;stage=steps[done].draw;}
    if(pc===sym['BG-PART']&&second===true)second=n.cycles;
    if(pc===sym.SEND_COMMIT){const b=lastSecond=n.cycles-second;top.first=Math.max(top.first,firstHalf);top.second=Math.max(top.second,b);top.both=Math.max(top.both,firstHalf+b);if(done<real&&steps[done].status!=='dead'){const k=still?'standing':'moving',v=load[k]??={steps:0,sum:0,max:0,over40000:0};v.steps++;v.sum+=firstHalf+b;v.max=Math.max(v.max,firstHalf+b);v.over40000+=firstHalf+b>40000;}}
    if(pc===sym.PUT_DIRTY)settle();
    if(pc===sym.BG_BOTTOM&&byte('BG_STATE')===1)bottom=n.cycles;
    if(pc===sym.BG_NMI-3&&bottom){top.bottom=Math.max(top.bottom,n.cycles-bottom);bottom=null;}
    if(pc===sym.BG_NMI){settle();const t=word('TICKS');if(lastTick!==undefined&&(t-lastTick&65535)!==2)slow.push({step:done,pictures:t-lastTick&65535,status:steps[done].status,x:steps[done].x,y:steps[done].y,from:[steps[done-1]?.x,steps[done-1]?.y],tiles:byte('BG_COUNT'),firstHalf,secondHalf:lastSecond,pend:byte('PEND')});lastTick=t;top.tiles=Math.max(top.tiles,byte('BG_COUNT'));top.writes=Math.max(top.writes,byte('BG_WRITES'));}
  }});
  for(let i=0;i<16;i++)n.frame();
  assert.equal(word('BD_DONE'),0);assert.equal(word('BD_SHOW_X'),NONE);
  let old={};
  const send=s=>{
    for(const e of s.poke){n.prgRam[e.r*COLS+e.c]=e.kind;n.prgRam[0x910+e.r*COLS+e.c]=e.look;paint(e.c,e.r,e.look);}
    still=s.x===old.x&&s.y===old.y&&s.frame===old.frame;old=s;
    set('CAMSTEP',s.speed??(still?16:8));set('BD_BATCH',still?0:48);set('BD_X',s.x);set('BD_Y',s.y);set('BD_CX',s.cx);set('BD_CY',s.cy);set('BD_FRAME',s.frame);set('BD_GEM',Number(gem(s.y,s.frame)));
    set('BD_EDITS',s.draw.length);s.draw.forEach((e,i)=>{set('BD_K'+(i+1),e.kind);set('BD_L'+(i+1),e.look);set('BD_C'+(i+1),e.c);set('BD_R'+(i+1),e.r);});
    set('BD_GO',1);
  };
  on=true;send(steps[0]);
  for(let k=0;k<4e8&&done<steps.length;k++){
    n.instruction();
    if(word('BD_DONE')===done+1){
      if(word('BD_RESULT')!==65535)throw Error(JSON.stringify({refused:done,step:{...steps[done],draw:0,poke:0,edits:0},tiles:byte('BG_COUNT'),writes:byte('BG_WRITES'),pend:byte('PEND'),error:byte('BG_ERR')}));
      done++;if(done<steps.length)send(steps[done]);
    }
  }
  assert.equal(done,steps.length,'timeout');n.frame();on=false;
  assert(Buffer.from(n.prgRam.subarray(0x910,0x910+COLS*ROWS)).equals(Buffer.from(lookNow)),'the LOOK plane is not what was asked for');
  const s=audit.summary();
  return {seed:SEED,fightSteps:real,madeSteps:steps.length-real,pictures:checked,pixels:checked*61440,withBody,byAppearance:seen,phasesOfFree:[...phases].filter(p=>p[0]==='3').length,withJewel:jewels,cells:COVER,stepsOverTwoPictures:slow,fightLoad:Object.fromEntries(Object.entries(load).map(([k,v])=>[k,{steps:v.steps,mean:Math.round(v.sum/v.steps),max:v.max,over40000:v.over40000}])),cycles:{firstHalf:top.first,secondHalf:top.second,both:top.both,bottomHook:top.bottom,nmi:s.maxNmi},maxTiles:top.tiles,maxPpuWrites:top.writes,lastPpuWrite:s.maxPpu,latePpu:s.latePpu,invalidEx:s.invalidEx,shots};
}
const rgba=(w,h,at)=>{const data=Buffer.alloc(w*h*4,255);for(let i=0;i<w*h;i++)data.set(at(i),i*4);return {w,h,data};};
const double=im=>{const o=image(im.w*2,im.h*2);for(let y=0;y<o.h;y++)for(let x=0;x<o.w;x++)im.data.copy(o.data,(y*o.w+x)*4,((y>>1)*im.w+(x>>1))*4,((y>>1)*im.w+(x>>1))*4+4);return o;};
// Left the NES picture, right the original's pictures in the same place: he with his own transparency, and lava (depth 20) in front of him (depth 40).
function savePicture(s){
  const nes=rgba(256,240,i=>[...rgb[s.screen[i]],255]),orig=image(256,240),front=[];
  for(let i=3;i<orig.data.length;i+=4)orig.data[i]=255;
  const draw=(im,x,y)=>{for(let v=0;v<im.h;v++)for(let u=0;u<im.w;u++){const X=x+u,Y=y+v,a=(v*im.w+u)*4;if(X>=8&&X<256&&Y>=24&&Y<231&&im.data[a+3]>=128)im.data.copy(orig.data,(Y*256+X)*4,a,a+4);}};
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){const l=looks[s.room[r*COLS+c]],a=[l.original,c*16-s.cx,r*16-s.cy+24];if(l.id===names.sLava||l.id===names.sLavaTop)front.push(a);else draw(...a);}
  draw(src.sprite(['sOlmecStart1','sOlmecStart2','sOlmecStart3','sOlmec'][Math.min(3,s.id)]),s.bx-s.cx,s.by-s.cy+24);for(const a of front)draw(...a);
  const both=image(520,240);for(let i=0;i<both.data.length;i+=4)both.data.set([60,60,60,255],i);blit(both,nes,0,0);blit(both,orig,264,0);
  fs.writeFileSync(`${PACK}${s.name}.png`,encodePng(double(both)));
}
if(flag('faults')){
  const map=16+89*8192,f=layout.frames[3],chr=16+(1<<20)+128*4096,first=read(PACK+'overlay-map-89.bin'),dict=first.subarray(f.dictionaryOffset);
  const e=first.readUInt16LE(f.phaseOffset+4*13)+40,ex=dict[first[f.indexOffset+(e>>1)]>>((e&1)*4)&15];
  const plants={'one pixel of one tile of him':b=>{b[chr+((ex&63)+f.chrBase)*4096+first[f.tileOffset+e]*16+3]^=16;},'one tile number in one phase':b=>{b[map+f.tileOffset+e]^=1;},
    'two phases exchanged':b=>{const a=map+f.phaseOffset;for(let i=0;i<2;i++)[b[a+4+i],b[a+8+i]]=[b[a+8+i],b[a+4+i]];},'one palette in the dictionary':b=>{b[map+f.dictionaryOffset+(first[f.indexOffset+(e>>1)]>>((e&1)*4)&15)]^=0x40;},
    'one step does not restore what he leaves':null,
    'a sunk table shows one row too many':b=>{for(let i=0;i<32;i++)b[map+layout.frames[8].phaseOffset+4*i+3]++;}};
  const moved=steps.findIndex((s,i)=>i>300&&i<real&&Math.abs(s.y-steps[i-1].y)>8);
  let missed=0;
  for(const [name,p] of Object.entries(plants)){let found;try{p?run(p):run(b=>b,moved);}catch(error){found=error.message;}console.log(found?`found: ${name}: ${found}`:`MISSED: ${name}`);missed+=!found;}
  if(missed)process.exitCode=1;
}else{
  let r;
  try{r=run();}catch(error){
    if(error.picture){const p=rgba(516,240,i=>{const x=i%516,y=i/516|0;return x<256?[...rgb[error.picture[y*256+x]],255]:x<260?[255,0,0,255]:[...rgb[error.want[y*256+x-260]],255];});fs.writeFileSync(DIR+'mismatch.png',encodePng(p));}
    throw error;
  }
  r.shots.forEach(savePicture);r.shots=r.shots.map(s=>s.name);console.log(JSON.stringify(r));
}
