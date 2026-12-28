// Wide stills and reusable background tile layers for the supplied credits
// scenery and large ending effects that exceed an OAM scanline.
const fs=require('fs'),path=require('path');
const {image,crop,blit,scale}=require('./art-images');
const {encodePng}=require('./art-png');
const {BackgroundBanks}=require('./tiles-mines');
const {histogram,choose,quantize,render,rgbOf}=require('./art-colour');
const {fill}=require('./art-screens');
const {tag}=require('./art-preview');
const {CHEST_MAP,TUNNEL_SKIN,TUNNEL_BLUE}=require('./art-front-sprites');
const DAY=[[15,7,23,55],[15,15,39,55],[15,7,23,41],[15,1,33,48]];
const NIGHT=[[15,1,17,49],[15,1,17,49],[15,1,61,48],[15,7,23,55]];
// The falling platform is grey stone. Its shadows stay out of the statue's teal.
const PLATFORM_MAP={'272018':2,'30271e':2,'382e24':2,'493c2f':2,'4c4433':2,'544a39':2,'5c523e':2,
  '5e5540':2,'665c46':2,'70674e':2,'7b6c4c':2,'8e815b':3,ad9b68:3};
const DAY_MAP={'000000':0,'632f1d':1,'8f551b':2,'fbd562':3};
const NIGHT_MAP={'000000':0,'002a88':1,'000040':1,'095084':2,'ffffff':3};
function has(im,colour){for(let i=0;i<im.data.length;i+=4)if(im.data[i+3]>=128&&im.data.subarray(i,i+3).toString('hex')===colour)return true;return false;}
function dayStyle(cell){return has(cell,'ab9b41')?{pal:1,map:{...DAY_MAP,'ab9b41':2}}:{pal:0,map:DAY_MAP};}
function nightStyle(cell){return has(cell,'c0c0c0')||has(cell,'808080')||has(cell,'ffffff')?{pal:2,map:{'000000':0,'002a88':1,'808080':2,'c0c0c0':2,'ffffff':3}}:{pal:0,map:NIGHT_MAP};}
function ground(src,night,colour){
  const im=fill(image(16,64),colour),names=night?['sDesertTopNight','sDesertNight2','sDesertNight','sDesertNight']:['sDesertTop','sDesert2','sDesert','sDesert'];
  for(let y=1;y<4;y++)blit(im,src.sprite(names[y]),0,y*16);
  blit(im,src.sprite(names[0]),0,0);return im;
}
function wide(src,night){
  const sky=night?rgbOf(0x01):[0,0,0],im=fill(image(480,240),sky);
  const hill=src.sprite(night?'sIntroBG':'sBGEnd3');blit(im,hill,0,112);
  if(night)blit(im,src.sprite('sMoon'),208,16);
  const names=night?['sDesertTopNight','sDesertNight2','sDesertNight']:['sDesertTop','sDesert2','sDesert'];
  for(let x=0;x<480;x+=16){blit(im,src.sprite(names[1]),x,192);blit(im,src.sprite(names[2]),x,208);blit(im,src.sprite(names[2]),x,224);blit(im,src.sprite(names[0]),x,176);}
  return im;
}
function encodeAsset(im,palettes,style,banks,transparent){
  const cols=Math.ceil(im.w/8),rows=Math.ceil(im.h/8),map=Buffer.alloc(cols*rows*2),preview=image(cols*8,rows*8);
  // Allocate adjacent four tiles in the same 4KB bank, with individual
  // palette bytes for the boundary between the hill and the sand.
  for(let y=0;y<rows;y+=2)for(let x=0;x<cols;x+=2){
    const p=Buffer.alloc(256),parts=[];
    for(let q=0;q<4;q++){
      const X=q%2*8,Y=(q>>1)*8,cell=crop(im,x*8+X,y*8+Y,8,8),rule=style?.(cell),pal=rule?.pal??choose(histogram([cell],false),palettes,false),indices=quantize(cell,palettes[pal],false,rule?.map);
      for(let row=0;row<8;row++)indices.copy(p,(Y+row)*16+X,row*8,row*8+8);
      parts.push({pal,indices,empty:transparent&&!cell.data.some((v,i)=>i%4===3&&v>=128)});
    }
    const {bank,ids}=banks.add(p);
    for(let q=0;q<4;q++){
      const X=x+q%2,Y=y+(q>>1);if(X>=cols||Y>=rows)continue;
      const part=parts[q],i=(Y*cols+X)*2;
      map[i]=part.empty?255:ids[q];map[i+1]=(part.pal<<6)|bank;
      if(!part.empty)blit(preview,render(part.indices,8,8,palettes[part.pal]),X*8,Y*8);
    }
  }
  return {cols,rows,map,preview};
}
function packFrontBackgrounds(src,out,physicalBase4K,endingPalettes,title){
  const banks=new BackgroundBanks(255),maps=[],assets=[],images=new Map();let offset=0;
  function add(name,originals,palettes,style=null,transparent=false,source){
    const frames=[],rendered=[];
    for(const im of originals){const a=encodeAsset(im,palettes,style,banks,transparent);frames.push({offset,length:a.map.length,cols:a.cols,rows:a.rows});offset+=a.map.length;maps.push(a.map);rendered.push(a.preview);}
    assets.push({name,w:originals[0].w,h:originals[0].h,palettes,source,transparent,frames});images.set(name,{originals,rendered});
  }
  for(const night of [false,true]){
    const label=night?'night':'day',palettes=night?NIGHT:DAY,style=night?nightStyle:dayStyle,sky=night?rgbOf(0x01):[0,0,0];
    add(label+'-wide',[wide(src,night)],palettes,style,false,night?'rCredits1, oIntroBG, oMoon, oDesertScroll*':'rCredits2, oBGEnd3, oDesertScroll*');
    const hill=src.sprite(night?'sIntroBG':'sBGEnd3'),hillLayer=fill(image(hill.w,hill.h),sky);blit(hillLayer,hill,0,0);
    add(label+'-hills',[hillLayer],palettes,style,false,night?'sIntroBG':'sBGEnd3');
    for(const [suffix,colour] of night?[['sky',sky],['hill',[0,0,0]]]:[['sky',sky],['dark-hill',[99,47,29]],['light-hill',[143,85,27]]]){
      add(label+'-ground-'+suffix,[ground(src,night,colour)],palettes,style,false,'sDesertTop/Scroll2/Scroll: repeating 16px column, source top overlaps next row');
    }
  }
  // The title's shortcut attendant is a conditional background patch.
  // Keep the accepted static title and give the engine both quiet states.
  const titlePatch=crop(title.im,64,128,16,16);blit(titlePatch,src.sprite('sTunnelManRight'),0,0);
  const dark={'000000':0,'070c10':0,'10171f':0,'131b24':0,'151e28':0,'1b2634':0};
  const titleStyle=cell=>has(cell,'001035')||has(cell,'002681')||has(cell,'0059a1')||has(cell,'68adec')?{pal:2,map:{...TUNNEL_BLUE,...dark,'808080':3,'c0c0c0':3,'ffd8b5':3,'ffffff':3}}:{pal:1,map:{...TUNNEL_SKIN,...dark,'131313':0,'202020':0,'261410':0,'120a08':0,'404040':1,'4b4b4b':1,'632f1d':2,'8e5925':2,'ffd8b5':3}};
  add('title-tunnel-man',[titlePatch],title.palettes,titleStyle,false,'oTitle.gml:64, oTunnelMan.gml:11; compact title ledge position');
  assets.at(-1).placement={screen:'title',x:64,y:128,col:8,row:16,condition:'Shortcut house open; use the original title tiles otherwise'};
  const titleCheck=image(32,16);blit(titleCheck,titlePatch,0,0);blit(titleCheck,images.get('title-tunnel-man').rendered[0],16,0);
  fs.writeFileSync(path.join(out,'title-tunnel-review.png'),encodePng(scale(titleCheck,3)));
  const moon=src.sprite('sMoon'),moonOnSky=fill(image(moon.w,moon.h),rgbOf(0x01));blit(moonOnSky,moon,0,0);
  add('sMoon',[moonOnSky],NIGHT,nightStyle,false,'rCredits1 oMoon, composed over the night sky');
  for(const name of ['sEndPlat','sBigChest','sBigChestOpen','sLava','sLavaTop','sLavaSpray']){
    const m=src.sprites.get(name),frames=Array.from({length:m.n},(_,i)=>src.sprite(name,i));
    const style=/^sLava/.test(name)?()=>({pal:3,map:{'ff4200':2,'ff9519':3,'fcff21':3,'ffffff':3}}):/^sBigChest/.test(name)?()=>({pal:1,map:CHEST_MAP}):()=>({pal:2,map:PLATFORM_MAP});
    add(name,frames,endingPalettes,style,true,name==='sLavaSpray'?'oPDummy.gml:34 and oLavaSpray.gml:13–27':name);
  }
  const chr=banks.bytes(),metadata={physicalBase4K,banks:chr.length/4096,exramBase:physicalBase4K-128,assets,
    scrolling:{day:{room:'rCredits2',wide:'day-wide',hills:'day-hills',ground:['day-ground-sky','day-ground-dark-hill','day-ground-light-hill'],hillStartX:-64,hillPixelsPerSourceStep:0.02},night:{room:'rCredits1',wide:'night-wide',hills:'night-hills',ground:['night-ground-sky','night-ground-hill'],hillSpawnX:-120,hillStartX:0,hillPixelsPerSourceStep:0,moon:'sMoon',moonX:208,moonY:16,moonPixelsPerSourceStep:0},
      hillY:112,groundY:176,groundWidth:16,hillWidth:480,screenWidth:256,groundPixelsPerSourceStep:1,newColumnEverySourceSteps:16,sourceHz:30,source:'oBGEnd3.gml:4–16, oIntroBG.gml:7–16 and oMoon.gml:7–16 (final x assignment overrides incremental x in credits1), oCredits1.gml:62–72, oCredits2.gml:60–72, oDesertScroll.gml:10, oDesertTopScroll.gml:9'},
    rule:'Row-major pairs: tile, ExRAM palette|local 4KB bank. Add exramBase to bank bits. Tile 255 in transparent assets means skip the empty cell; partially transparent tiles use the backdrop colour in uncovered pixels. The wide scenes compose the source hills and repeating ground. Separate hill and ground layers allow independent scrolling; the wide map is a ready-composited fallback.'};
  fs.writeFileSync(path.join(out,'front-background.chr'),chr);fs.writeFileSync(path.join(out,'front-background-maps.bin'),Buffer.concat(maps));fs.writeFileSync(path.join(out,'front-background.json'),JSON.stringify(metadata,null,2)+'\n');
  const review=image(960,480);let html='<h2 id="front-background">Credits scrolling art and large ending effects</h2><h3>Title attendant · 3×</h3>'+tag(titleCheck,3)+'<p>Full source and NES wide scenes, plus independent hill and ground layers.</p>';
  for(const [i,name] of ['day-wide','night-wide'].entries()){
    const {originals,rendered}=images.get(name);blit(review,originals[0],0,i*240);blit(review,rendered[0],480,i*240);
    html+=`<h3>${name}</h3><figure>${tag(originals[0],1)}${tag(rendered[0],1)}</figure>`;
  }
  fs.writeFileSync(path.join(out,'front-background-review.png'),encodePng(review));
  for(const name of ['title-tunnel-man','sMoon','sEndPlat','sBigChestOpen','sLavaSpray']){const {originals,rendered}=images.get(name);for(const [i,im] of originals.entries())html+=`<h3>${name} ${i+1}</h3><figure>${tag(im,1)}${tag(rendered[i],1)}</figure>`;}
  console.log(`${assets.length} wide/layer assets, ${chr.length/4096} BG banks, ${offset} map bytes`);
  return {chr,metadata,images,html};
}
module.exports={packFrontBackgrounds,PLATFORM_MAP,DAY};
