const fs = require('fs');
const path = require('path');
const {image,blit,scale,pngData} = require('./art-images');
const {encodePng} = require('./art-png');
const {rgbOf} = require('./art-colour');
function page(body){return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Mines art conversion</title><style>body{color:#e9e2d4;background:#191714;font:14px system-ui;margin:28px}h1,h2{color:#fff}section{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px}article{padding:9px;background:#25221f;border:1px solid #433e34}figure{margin:4px 0;display:flex;gap:6px;align-items:center}img,canvas{image-rendering:pixelated;background:#000}figcaption,small{color:#c0b9a8}h3{font-size:13px;margin:0 0 5px;overflow-wrap:anywhere}nav a{color:#f4d79a;margin-right:20px}.screens{display:flex;gap:12px;flex-wrap:wrap}.swatch{display:inline-block;width:30px;height:20px;border:1px solid #444}</style><h1>Mines art conversion</h1><nav><a href="#lighting">A7 lighting</a><a href="#rooms">Room samples</a><a href="#looks">Background looks</a><a href="#hero-review">Hero review</a><a href="#sprites">Animations</a><a href="#screens">Screens</a></nav>${body}</html>`;}
function tag(im,n=4){return `<img src="${pngData(im)}" width="${im.w*n}" height="${im.h*n}">`;}
function palettes(p){return p.map((pal,i)=>`<div>${i} ${pal.map(c=>`<span class="swatch" title="$${c.toString(16)}" style="background:rgb(${rgbOf(c)})"></span>`).join('')}</div>`).join('');}
function samples(src,bg){
  const gml=fs.readFileSync(path.join(src.root,'scripts/scrRoomGen.gml'),'utf8');
  const templates=[...gml.matchAll(/strTemp\s*=\s*"([0-9A-Za-z.+]{80})"/g)].map(m=>m[1]);
  const chosen=[templates[3],templates[17],templates.find(t=>t.includes('K')&&t.includes('i')),templates.find(t=>t.includes('x'))].filter(Boolean);
  const result=[];
  for(let n=0;n<chosen.length;n+=2){
    const text=Array.from({length:8},(_,y)=>chosen[n].slice(y*10,y*10+10)+(chosen[n+1]||chosen[0]).slice(y*10,y*10+10));
    const orig=image(320,128),nes=image(320,128);
    const solid=(x,y)=>x>=0&&x<20&&y>=0&&y<8&&'12.b'.includes(text[y][x]);
    for(let y=0;y<8;y++) for(let x=0;x<20;x++){
      const c=text[y][x], terrain=solid(x,y);
      const floor=solid(x,y+1), ceil=solid(x,y-1);
      let name=terrain?(c==='b'?'sCaveSmooth':!ceil&&!floor?'sCaveUp2':!ceil?'sCaveUp':!floor?'sBrickDown':'sBrick'):
        ({L:'sLadder',P:'sLadderTop',7:'sSpikes',4:'sBlock',9:'sEntrance',8:'sEntrance',A:'sAltarLeft',x:'sSacAltarLeft',a:'sChestTile',I:'sGoldIdolTile',l:'sLamp',k:'sSignGeneral',i:'sBombBagTile',W:'bgWanted_0_0'})[c];
      if(!name && floor && (x+7*y)%11===0) name='sGoldBarTile';
      const backdrop=bg.looks[bg.names[`bgCave_${x%4}_${y%4}`]];
      const fg=bg.looks[bg.names[name]];
      blit(orig,backdrop.original,x*16,y*16); blit(nes,backdrop.rendered,x*16,y*16);
      if(fg){blit(orig,fg.original,x*16,y*16);blit(nes,fg.rendered,x*16,y*16);}
    }
    result.push({orig,nes});
  }
  return result;
}
function backgroundHtml(src,bg,out){
  let html=`<h2>Background palettes</h2>${palettes(bg.palettes)}<p>The preferred dark-level renderer uses the blank CHR tile for unlit cells, keeping every normal palette in lit cells.</p><h2 id="rooms">Room samples</h2><p>Selected room templates, deterministic obstacle and item choices for art review. Original left, NES right.</p>`;
  const rooms=samples(src,bg);
  for(const [i,r] of rooms.entries()){
    html+=`<div class="screens">${tag(r.orig,2)}${tag(r.nes,2)}</div>`;
    const pair=image(r.orig.w*2,r.orig.h);blit(pair,r.orig,0,0);blit(pair,r.nes,r.orig.w,0);
    fs.writeFileSync(path.join(out,`room-${i}.png`),encodePng(scale(pair,2)));
  }
  html+=`<h2 id="looks">${bg.looks.filter(Boolean).length} background looks</h2><section>`+bg.looks.map(l=>`<article><h3>${l.name}</h3><figure>${tag(l.original)}${tag(l.rendered)}</figure><small>LOOK ${l.id} · palette ${l.pal} · bank ${l.bank}</small></article>`).join('')+'</section>';
  return html;
}
module.exports={page,tag,palettes,samples,backgroundHtml};

function spriteScene(bg,a,f,which){
  const W=Math.max(48,a.frames[0].original.w+24),H=Math.max(48,a.frames[0].original.h+24);
  const scene=image(W,H);
  for(let y=0;y<H;y+=16)for(let x=0;x<W;x+=16){
    const look=bg.looks[bg.names[`bgCave_${x/16%4}_${y/16%4}`]];
    blit(scene,look[which],x,y);
  }
  const floor=bg.looks[bg.names.sCaveUp][which];for(let x=0;x<W;x+=16) blit(scene,floor,x,H-8);
  blit(scene,f[which],Math.floor((W-f.original.w)/2),H-8-f.original.h);
  return scene;
}
function spriteHtml(bg,s,out){
  let html=`<h2 id="sprites">${s.animations.length} sprite animations</h2>${palettes(s.palettes)}<p>${s.global.size} distinct mirrored 8×16 tile pairs. ${s.pages.length} 8 KB pages. Original left, NES right; counts include transparent lines occupied by OAM entries.</p><button id="pause">Pause animations</button><section>`;
  const previews=[];
  for(const [i,a] of s.animations.entries()){
    const frames=a.frames.map(f=>[pngData(spriteScene(bg,a,f,'original')),pngData(spriteScene(bg,a,f,'rendered')),f.max]);
    const [w,h]=[Math.max(48,a.frames[0].original.w+24),Math.max(48,a.frames[0].original.h+24)];
    const states=a.timing.map(t=>({name:t.name,rate:t.rate,steps:t.steps,total:t.steps.reduce((n,s)=>n+s[1],0)}));
    previews.push({frames,states});
    html+=`<article><h3>${a.name}</h3><figure><img id="o${i}" src="${frames[0][0]}" width="${w*2}" height="${h*2}"><img id="n${i}" src="${frames[0][1]}" width="${w*2}" height="${h*2}"></figure><small id="c${i}">${a.frames.length} frames · max ${Math.max(...a.frames.map(f=>f.max))} per line</small>${states.length>1?`<select id="s${i}" aria-label="${a.name} animation state">${states.map((t,j)=>`<option value="${j}">${t.name} (${t.rate})</option>`).join('')}</select>`:''}<small title="${a.timing[0].source}"> image_speed ${a.timing[0].rate}${a.timing[0].estimated?' (estimate)':''}</small></article>`;
  }
  html+='</section><script>const animations='+JSON.stringify(previews)+`;let tick=0,paused=false;document.getElementById('pause').onclick=()=>{paused=!paused;document.getElementById('pause').textContent=paused?'Resume animations':'Pause animations'};setInterval(()=>{if(paused)return;tick++;animations.forEach((a,i)=>{const state=a.states[Number(document.getElementById('s'+i)?.value||0)],phase=tick%state.total;let t=phase,j=0;while(j<state.steps.length-1&&t>=state.steps[j][1]){t-=state.steps[j][1];j++;}const f=a.frames[state.steps[j][0]],o=document.getElementById('o'+i),n=document.getElementById('n'+i);if(o.getAttribute('src')!==f[0]){o.src=f[0];n.src=f[1];}document.getElementById('c'+i).textContent=a.frames.length+' frames · '+f[2]+' on busiest line';})},1000/60);</script>`;
  const selected=['sStandLeft','sRunLeft','sCrawlLeft','sAttackLeft','sStunL','sSnakeLeft','sBatLeft','sSpider','sGiantSpider','sCavemanLeft','sDamselLeft','sShopLeft','sGhostLeft','sScarab','sBomb','sExplosion'];
  const sheet=image(4*128,4*80);
  selected.forEach((name,i)=>{const a=s.animations.find(a=>a.name===name);if(!a)return;const f=a.frames[0],x=i%4*128,y=Math.floor(i/4)*80;blit(sheet,spriteScene(bg,a,f,'original'),x,y);blit(sheet,spriteScene(bg,a,f,'rendered'),x+64,y);});
  fs.writeFileSync(path.join(out,'sprite-review.png'),encodePng(scale(sheet,2)));
  return html;
}
function backdropReviews(bg,s,out){
  const {digits}=require('./art-overrides'),{render}=require('./art-colour');
  const a=s.animations.find(a=>a.name==='sStandLeft');
  let html='<h2>Backdrop alternatives</h2><p>Three independently drawn stone patterns. These are historical A2 patterns; the A7 real cave review supersedes them. Same 256×208 test layout and sprite for each.</p>';
  const sheet=image(256*3,208);
  for(let i=1;i<=3;i++){
    const pattern=render(digits(`bgCave-${i}`,64,64),64,64,[15,12,45,61]);
    const scene=image(256,208);
    for(let y=0;y<208;y+=64)for(let x=0;x<256;x+=64)blit(scene,pattern,x,y);
    const blocks=Array.from({length:13},(_,y)=>Array.from({length:16},(_,x)=>y===12||(y===7&&x<5)||(y===9&&x>10)||(x===0&&y>7)||(x===15&&y>9)));
    for(let y=0;y<13;y++)for(let x=0;x<16;x++)if(blocks[y][x])blit(scene,bg.looks[bg.names[y&&!blocks[y-1][x]?'sCaveUp':'sBrick']].rendered,x*16,y*16);
    blit(scene,bg.looks[bg.names.sExit].rendered,208,8*16);
    blit(scene,bg.looks[bg.names.sEntrance].rendered,32,6*16);
    blit(scene,bg.looks[bg.names.sLadderTop].rendered,64,7*16);
    for(let y=8;y<12;y++)blit(scene,bg.looks[bg.names.sLadder].rendered,64,y*16);
    blit(scene,a.frames[0].rendered,112,176);
    html+=`<figure>${tag(scene,2)}<figcaption>Version ${i}</figcaption></figure>`;
    blit(sheet,scene,(i-1)*256,0);
  }
  fs.writeFileSync(path.join(out,'backdrop-review.png'),encodePng(scale(sheet,2)));
  return html;
}
module.exports.spriteHtml=spriteHtml;module.exports.backdropReviews=backdropReviews;

function generatorReviews(src,bg,sp,out){
  const genPath=path.join(__dirname,'../reference/gen.js');
  if(!fs.existsSync(genPath))return '';
  const {createGenerator,loadData}=require(genPath),gen=createGenerator(loadData(src.root,bg.names));
  const anims=new Map(sp.animations.map(a=>[a.name,a]));
  const samples=[{seed:1,level:1,point:'start'},{seed:3,level:3,point:'end'},{seed:4,level:4,point:'start'}];
  let html='<h2>Reference generator screens</h2><p>256 × 208 view from the current reference generator, original left and NES right. Resting objects and active creatures overlaid for visual review.</p>';
  for(const {seed,level,point} of samples){
    const g=gen(seed,level),p=g[point],left=Math.max(0,Math.min(g.cols-16,p.col-8)),top=Math.max(0,Math.min(g.rows-13,p.row-6));
    const orig=image(256,208),nes=image(256,208);
    for(let y=0;y<13;y++)for(let x=0;x<16;x++){
      const c=left+x,r=top+y,look=bg.looks[g.look[r*g.cols+c]],back=bg.looks[bg.names[`bgCave_${c%4}_${r%4}`]];
      blit(orig,back.original,x*16,y*16);blit(orig,look.original,x*16,y*16);blit(nes,look.rendered,x*16,y*16);
    }
    for(const o of g.objects){
      const a=anims.get(o.sprite);if(!a||o.solid||o.dead)continue;
      const x=o.x-left*16-a.ox,y=o.y-top*16-a.oy;if(x+64<0||y+64<0||x>=256||y>=208)continue;
      const f=a.frames[0];blit(orig,f.original,x,y);blit(nes,f.rendered,x,y);
    }
    const hero=anims.get('sStandLeft').frames[0],side=point==='end'?(p.col-left>=8?-1:1):0,heroX=(p.col-left+side)*16;blit(orig,hero.original,heroX,(p.row-top)*16);blit(nes,hero.rendered,heroX,(p.row-top)*16);
    const pair=image(512,208);blit(pair,orig,0,0);blit(pair,nes,256,0);
    fs.writeFileSync(path.join(out,`generated-${seed}-${point}.png`),encodePng(pair));
    html+=`<h3>Seed ${seed} · level ${level} · ${point}</h3><div class="screens">${tag(orig,1)}${tag(nes,1)}</div>`;
    if(g.missingLooks.length)html+=`<p>Unresolved looks: ${g.missingLooks.join(', ')}</p>`;
  }
  return html;
}
module.exports.generatorReviews=generatorReviews;

function heroPartReviews(bg,sp,out){
  const {render}=require('./art-colour'),{digits}=require('./art-overrides');
  const stand=sp.animations.find(a=>a.name==='sStandLeft').frames[0];
  const variants=[
    {label:'A. Red-brown shadow',pal:[15,6,39,55],name:'hero-stand-a'},
    {label:'B. A4 olive trial',pal:[15,8,39,55],name:'hero-stand-b'},
    {label:'C. Brown shadow, white face',pal:[15,7,39,32],name:'hero-stand-c'},
    {label:'B. Brown, straw hat (selected)',pal:[15,7,39,55],name:'hero-stand-b'},
    {label:'B. Darker brown hat',pal:[15,7,23,55],name:'hero-stand-b'},
  ];
  const choices=[stand.original,...variants.map(v=>render(digits(v.name,16,16),16,16,v.pal,true))];
  const close=image(choices.length*16,16),native=image(choices.length*32,64);
  const labels=['Supplied source',...variants.map(v=>v.label)];
  let html='<h2 id="hero-review">Hero part-by-part colour edits</h2><p>Three part revisions of the supplied sprite, followed by the two brown colour trials on B. The straw hat and pale skin of the selected brown palette stay distinct.</p><div class="screens">';
  for(const [i,im] of choices.entries()){
    blit(close,im,i*16,0);
    html+=`<figure style="display:block">${tag(im,12)}<figcaption>${labels[i]}</figcaption></figure>`;
    for(let y=0;y<64;y+=16)for(let x=0;x<32;x+=16){const look=bg.looks[bg.names[y<32?`bgCave_${x/16}_${y/16}`:'sBrick']];blit(native,i===0?look.original:look.rendered,i*32+x,y);}
    blit(native,im,i*32+8,8);blit(native,im,i*32+8,40);
  }
  html+='</div><p>Original, A, B, C and the two brown B trials over backdrop and brick at 1×, 2× and 3×.</p>';
  for(const zoom of [1,2,3])html+=`<figure>${tag(native,zoom)}<figcaption>${zoom}×</figcaption></figure>`;
  fs.writeFileSync(path.join(out,'hero-stand-close.png'),encodePng(scale(close,12)));
  fs.writeFileSync(path.join(out,'hero-stand-native.png'),encodePng(native));
  fs.writeFileSync(path.join(out,'hero-contrast.png'),encodePng(scale(native,3)));
  html+='<h3>Every hero frame</h3><p>Source top, NES bottom. Each pose uses the digit override rather than automatic nearest-colour reduction.</p>';
  for(const a of sp.animations.filter(a=>a.group==='hero')){
    const w=Math.max(16,a.frames[0].original.w),h=Math.max(16,a.frames[0].original.h),strip=image(w*a.frames.length,h*2);
    for(const [i,f] of a.frames.entries()){blit(strip,f.original,i*w,0);blit(strip,f.rendered,i*w,h);}
    html+=`<details><summary>${a.name} · ${a.frames.length} frames</summary><div style="overflow-x:auto">${tag(strip,3)}</div></details>`;
  }
  const creatureNames=['sGoldIdol','sScarab','sDamselLeft','sBatLeft'];
  const creatureClose=image(128,16),creatureScene=image(192,96);
  html+='<h3>Idol, scarab, damsel and bat</h3><div class="screens">';
  for(const [i,name] of creatureNames.entries()){
    const a=sp.animations.find(a=>a.name===name),f=a.frames[0];blit(creatureClose,f.original,i*32,0);blit(creatureClose,f.rendered,i*32+16,0);
    const pair=image(32,16);blit(pair,f.original,0,0);blit(pair,f.rendered,16,0);
    html+=`<figure style="display:block">${tag(pair,8)}<figcaption>${name}</figcaption></figure>`;
    blit(creatureScene,spriteScene(bg,a,f,'original'),i*48,0);blit(creatureScene,spriteScene(bg,a,f,'rendered'),i*48,48);
  }
  html+='</div><p>Original above, NES below.</p>'+tag(creatureScene,1)+tag(creatureScene,3);
  fs.writeFileSync(path.join(out,'creature-contrast.png'),encodePng(scale(creatureClose,8)));
  return html;
}
function contrastReviews(bg,sp,out){
  const {render}=require('./art-colour'),{digits}=require('./art-overrides');
  let html=heroPartReviews(bg,sp,out)+brownReviews(bg,sp,out);
  const backdrop=digits('bgCave-5',64,64),sheets=image(256*3,208),colors=[1,12,45];
  html+='<h2>Lower-right stone edge hue alternatives</h2><p>Sparse A7 stone pattern in $01, $0C and $2D. $01 is selected.</p>';
  for(const [i,c] of colors.entries()){
    const p=render(backdrop,64,64,[15,c,45,61]),scene=image(256,208);
    for(let y=0;y<208;y+=64)for(let x=0;x<256;x+=64)blit(scene,p,x,y);
    for(let x=0;x<256;x+=16)for(let y=192;y<208;y+=16)blit(scene,bg.looks[bg.names.sCaveUp].rendered,x,y);
    for(let x=0;x<80;x+=16)blit(scene,bg.looks[bg.names.sBrick].rendered,x,112);
    blit(scene,bg.looks[bg.names.sExit].rendered,32,96);blit(scene,bg.looks[bg.names.sLadderTop].rendered,64,112);
    const f=sp.animations.find(a=>a.name==='sStandLeft').frames[0];blit(scene,f.rendered,112,176);
    blit(sheets,scene,i*256,0);html+=`<figure>${tag(scene,1)}${tag(scene,2)}<figcaption>$${c.toString(16)}</figcaption></figure>`;
  }
  fs.writeFileSync(path.join(out,'backdrop-hues.png'),encodePng(sheets));
  const wanted=bg.looks.filter(l=>/^(bgWanted|bgKaliBody|bgTiki)_/.test(l.name));
  const review=image(16*8,Math.ceil(wanted.length/4)*16);
  wanted.forEach((l,i)=>{const x=i%4*32,y=Math.floor(i/4)*16;blit(review,l.original,x,y);blit(review,l.rendered,x+16,y);});
  fs.writeFileSync(path.join(out,'decor-review.png'),encodePng(scale(review,3)));
  return html;
}
module.exports.contrastReviews=contrastReviews;

function brownReviews(bg,sp,out){
  const {render,quantize}=require('./art-colour'),{BG}=require('./tiles-mines');
  const anims=new Map(sp.animations.map(a=>[a.name,a]));
  const palettes=[[15,7,39,55],[15,7,23,55]],names=['sStandLeft','sRunLeft','sJumpLeft','sCavemanLeft'];
  const sheet=image(names.length*32,64*palettes.length);
  for(const [r,pal] of palettes.entries())for(const [i,name] of names.entries()){
    const f=anims.get(name).frames[0],x=i*32,y=r*64;
    for(let Y=0;Y<64;Y+=16)for(let X=0;X<32;X+=16){const l=bg.looks[bg.names[Y<32?`bgCave_${X/16}_${Y/16}`:'sBrick']];blit(sheet,l.rendered,x+X,y+Y);}
    const p=name==='sCavemanLeft'?quantize(f.original,pal,true):f.p,im=render(p,16,16,pal,true);
    blit(sheet,im,x+8,y+8);blit(sheet,im,x+8,y+40);
  }
  fs.writeFileSync(path.join(out,'hero-brown-trials.png'),encodePng(scale(sheet,3)));
  let html='<h3>Brown hero and caveman alternatives</h3><p>Top: $07/$27/$37 (selected). Bottom: $07/$17/$37. The darker hat blends into bricks. A pale foot pixel remains visible in the selected standing and run frames.</p>'+tag(sheet,1)+tag(sheet,3);
  const objects=['sBlock','sCrateTile','sCrateOpen'],objectSheet=image(4*32,objects.length*32);
  for(const [y,name] of objects.entries()){
    const l=bg.looks[bg.names[name]],im=l.original,block=name==='sBlock';
    const brownMap=block?{'272018':0,'493c2f':1,'70674e':2,'ad9b68':2}:{'2c1613':0,'7b5443':1,'b7875c':2,e4c072:3};
    const greyMap=block?{'272018':0,'493c2f':1,'70674e':2,'ad9b68':3}:brownMap;
    const grey=[15,12,45,61],old=[15,7,23,56];
    const choices=[im,l.rendered,render(quantize(im,grey,false,greyMap),16,16,grey),render(quantize(im,old,false,brownMap),16,16,old)];
    for(const [x,p] of choices.entries()){
      for(let Y=0;Y<32;Y+=16)for(let X=0;X<32;X+=16)blit(objectSheet,bg.looks[bg.names[`bgCave_${X/16}_${Y/16}`]].rendered,x*32+X,y*32+Y);
      blit(objectSheet,p,x*32+8,y*32+8);
    }
  }
  fs.writeFileSync(path.join(out,'block-crate-trials.png'),encodePng(scale(objectSheet,3)));
  html+='<h3>Push block and crates</h3><p>Original, selected gray-brown block and brown crates, cool gray alternative, and previous brown ramp. Only the thin crate edge retains pale yellow.</p>'+tag(objectSheet,1)+tag(objectSheet,3);
  const figures=image(96,48);
  for(const [r,name] of ['sShopLeft','sGhostLeft'].entries()){
    const f=anims.get(name).frames[0],w=f.original.w,h=f.original.h;
    [f.original,render(f.p,w,h,[15,15,45,55],true),render(f.p,w,h,[15,15,45,48],true)].forEach((im,x)=>blit(figures,im,x*32,r*24));
  }
  fs.writeFileSync(path.join(out,'shopkeeper-skin.png'),encodePng(scale(figures,4)));
  return html+'<h3>Shopkeeper and ghost</h3><p>Original, normal palette with pale $37, and ghost-present palette with white $30. The engine swaps $3F1B during vblank and restores $37 when no ghost exists.</p>'+tag(figures,1)+tag(figures,4);
}

function a7Reviews(src,bg,sp,rest,lighting,out){
  const genPath=path.join(__dirname,'../reference/gen.js');if(!fs.existsSync(genPath))return '';
  const {createGenerator,loadData}=require(genPath),gen=createGenerator(loadData(src.root,bg.names));
  const {generatedScene}=require('./art-lighting');
  const samples=[[1,1,'start'],[3,3,'end'],[4,4,'start']],variants=[{name:'bgCave-4',color:12},{name:'bgCave-5',color:12},{name:'bgCave-5',color:1}];
  let html='<h2 id="lighting">A7: quieter backdrop in generated caves</h2><p>Original at left, the A6 pattern in $0C, the sparse pattern in $0C, and the selected sparse pattern in $01. Each view is 256×208 at native size.</p>';
  const contact=image(4*256,3*208);
  for(const [row,[seed,level,point]] of samples.entries()){
    const g=gen(seed,level),p=g[point],hero={x:p.col*16+8,y:p.row*16+8};
    const scenes=variants.map(backdrop=>generatedScene(src,bg,sp,rest,g,hero,{backdrop}));
    blit(contact,scenes[0].original,0,row*208);scenes.forEach((s,i)=>blit(contact,s.nes,(i+1)*256,row*208));
    html+=`<h3>Seed ${seed}, level ${level}, ${point}</h3><div class="screens">${tag(scenes[0].original,1)}${scenes.map(s=>tag(s.nes,1)).join('')}</div>`;
  }
  fs.writeFileSync(path.join(out,'backdrop-real-trials.png'),encodePng(contact));
  const {render,quantize}=require('./art-colour'),props=image(128,64);
  const old=[15,7,23,56],gray=[15,12,45,61];
  for(const [row,name] of ['sLadderTop','sLadder','sBlock'].entries()){
    const l=bg.looks[bg.names[name]],map=name==='sBlock'?{'272018':0,'493c2f':1,'70674e':2,'ad9b68':2}:undefined;
    const choices=[l.original,render(quantize(l.original,old,false,map),16,16,old),render(l.p,16,16,gray),l.rendered];
    choices.forEach((im,i)=>blit(props,im,16+i*32,row*16+8));
  }
  fs.writeFileSync(path.join(out,'ladder-block-review.png'),encodePng(scale(props,4)));
  html+='<h2>Ladder and push block</h2><p>Original, previous brown ramp, cool gray trial, selected gray-brown. The ladder top and body share their gray rungs.</p>'+tag(props,1)+tag(props,4);
  const level=gen(3,2,{});if(!level.flags.dark)throw Error('Dark preview seed no longer dark');
  const places=[{name:'entrance beside flare crate',x:level.start.col*16+8,y:level.start.row*16+8},{name:'near lamp',x:120,y:216},{name:'exit away from lamps',x:level.end.col*16+8,y:level.end.row*16+8}];
  html+='<h2>Dark level: original lighting and NES cells</h2><p>Seed 3, level 2. Original light mask, A7 palette-switching renderer, and A8 black-tile renderer. All four normal palettes are available in lit cells. Light edges are sampled at 8×8 cell centres.</p>';
  const review=image(512,208*places.length),comparison=image(768,208*places.length),details=[];
  for(const [i,hero] of places.entries()){
    const scene=generatedScene(src,bg,sp,rest,level,hero,{dark:true,tables:lighting});
    const old=generatedScene(src,bg,sp,rest,level,hero,{dark:true,tables:lighting,legacyDark:true});
    blit(review,scene.original,0,i*208);blit(review,scene.nes,256,i*208);
    blit(comparison,scene.original,0,i*208);blit(comparison,old.nes,256,i*208);blit(comparison,scene.nes,512,i*208);
    const pair=image(512,208);blit(pair,scene.original,0,0);blit(pair,scene.nes,256,0);fs.writeFileSync(path.join(out,`dark-place-${i+1}.png`),encodePng(pair));
    html+=`<h3>${hero.name} · hero radius ${scene.light.radius.toFixed(1)} px</h3><div class="screens">${tag(scene.original,1)}${tag(old.nes,1)}${tag(scene.nes,1)}</div>`;
    details.push({place:hero.name,position:[hero.x,hero.y],radius:scene.light.radius,darkness:scene.light.darkness,camera:[scene.cx,scene.cy],lights:scene.light.circles});
  }
  fs.writeFileSync(path.join(out,'dark-level-review.png'),encodePng(review));
  fs.writeFileSync(path.join(out,'dark-tile-review.png'),encodePng(comparison));
  fs.writeFileSync(path.join(out,'dark-preview.json'),JSON.stringify({level:2,seed:3,places:details},null,2)+'\n');
  html+='<h2>Resting sprite overlays</h2><p>These objects cross a cell, share a cell with another object, or need a sprite-only colour. Use OAM even while they rest.</p><section>';
  for(const entry of rest.entries){
    const a=sp.animations.find(a=>a.name===entry.sprite),f=a.frames[0],w=48,h=48;
    const orig=image(w,h),nes=image(w,h);
    for(let y=0;y<h;y+=16)for(let x=0;x<w;x+=16){const look=bg.looks[bg.names[`bgCave_${x/16}_${y/16}`]];blit(orig,look.original,x,y);blit(nes,look.rendered,x,y);}
    const x=16+entry.offset[0]-entry.origin[0],y=16+entry.offset[1]-entry.origin[1];
    blit(orig,f.original,x,y);blit(nes,f.rendered,x,y);
    html+=`<article><h3>${entry.name}</h3><figure>${tag(orig,2)}${tag(nes,2)}</figure><small>${entry.bounds.join(', ')} · page ${entry.page}, frame ${entry.frame}</small></article>`;
  }
  return html+'</section>';
}
module.exports.a7Reviews=a7Reviews;

function a8Reviews(src,bg,sp,rest,sc,creatureMap,out){
  const anims=new Map(sp.animations.map(a=>[a.name,a]));
  const names=['sRuby','sRubyBig','sSapphire','sSapphireBig','sEmerald','sEmeraldBig','sDiamond','sBatLeft'];
  const sheet=image(names.length*32,3*32),mandatory=new Set(rest.entries.map(e=>e.sprite));
  for(const [i,n] of names.entries()){
    const a=anims.get(n),f=a.frames[0],look=bg.looks[bg.names[n]];
    const bgArt=look&&!mandatory.has(n)&&!/^sEmerald/.test(n)?look.rendered:f.rendered;
    for(let row=0;row<3;row++)for(let y=0;y<32;y+=16)for(let x=0;x<32;x+=16){const l=bg.looks[bg.names[`bgCave_${x/16}_${y/16}`]];blit(sheet,row===0?l.original:l.rendered,i*32+x,row*32+y);}
    blit(sheet,f.original,i*32+(32-f.original.w)/2,16-f.original.h/2);
    blit(sheet,bgArt,i*32+(32-bgArt.w)/2,48-bgArt.h/2);
    blit(sheet,f.rendered,i*32+(32-f.rendered.w)/2,80-f.rendered.h/2);
  }
  fs.writeFileSync(path.join(out,'gem-review.png'),encodePng(scale(sheet,4)));
  let html='<h2>A8: gem colours</h2><p>Ruby, large ruby, sapphire, large sapphire, emerald, large emerald, diamond, bat. Source at top, resting treatment in the middle, moving sprites at bottom. Emerald uses palette 1 OAM even when resting. Sapphire uses the blue-violet colour shared with the bat in OAM.</p>'+tag(sheet,1)+tag(sheet,3);
  const {createGenerator,loadData}=require('../reference/gen'),{generatedScene}=require('./art-lighting'),{gameOverReference}=require('./art-screens');
  const level=createGenerator(loadData(src.root,bg.names))(1,1),hero={x:level.start.col*16+8,y:level.start.row*16+8};
  const scene=generatedScene(src,bg,sp,rest,level,hero);
  const comparisons=[['Title',sc.title.sourcePanel,sc.title.preview,'Source room preview at full light, cropped to 256×240; decoded room art with opening animation and random props omitted. The NES uses the supplied title panel and its mod notices.'],['Game over',gameOverReference(src,scene.original),sc.gameover.preview,'Source draw-event text and supplied fonts over a sample cave (oGame.gml:178–239). The NES uses a static score screen with the larger headline and pale yellow labels.']];
  html+='<h2>Screen comparison</h2>';
  for(const [name,original,nes,caption] of comparisons){
    const pair=image(512,240);blit(pair,original,0,0);blit(pair,nes,256,0);
    fs.writeFileSync(path.join(out,`${name.toLowerCase().replace(' ','')}-comparison.png`),encodePng(pair));
    html+=`<h3>${name}</h3><p>${caption} Source left, NES right.</p><div class="screens">${tag(original,1)}${tag(nes,1)}</div>`;
  }
  html+='<h2>Creature state selectors</h2><p>Page, SANI index, and animation timing for every reachable reference status. The JSON also specifies direction and ordered conditional poses.</p><section>';
  for(const [name,entry] of Object.entries(creatureMap.objects))html+=`<article><h3>${name}</h3>${Object.entries(entry.states).map(([status,r])=>`<p>${status} ${r.label}<br>${r.variants.map(v=>`${v.left.sprite} (${v.left.page}:${v.left.animation})`).join('<br>')}</p>`).join('')}</article>`;
  return html+'</section>';
}
module.exports.a8Reviews=a8Reviews;

function thinReviews(bg,sp,out){
  const {quantize,render}=require('./art-colour'),anims=new Map(sp.animations.map(a=>[a.name,a]));
  const whip=['sWhipRight','sWhipLeft','sWhipPreR','sWhipPreL'].map(n=>[n,0]);
  const shots=[['sArrowLeft',0],['sArrowRight',0],['sBombArrowRight',0],['sBombArrowRight',1],['sBombArrowLeft',0],['sBombArrowLeft',1],['sBullet',0],['sRopeEnd',0],['sWebBall',0],['sMattockHead',0]];
  function flip(im){const dst=image(im.w,im.h);for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){const at=(y*im.w+x)*4;im.data.copy(dst.data,(y*im.w+im.w-1-x)*4,at,at+4);}return dst;}
  function row(name,index,hero){
    const a=anims.get(name),f=a.frames[index],width=hero?64:32,height=32,im=image(width*4,height);
    const oldPal=hero||/^s(?:Bomb)?Arrow/.test(name)?3:a.pal;
    const old=hero||/^s(?:Bomb)?Arrow/.test(name)||name==='sBullet'?render(quantize(f.original,sp.palettes[oldPal],true),f.original.w,f.original.h,sp.palettes[oldPal],true):f.rendered;
    const figures=[f.original,old,f.rendered,f.rendered];
    for(let c=0;c<4;c++){
      for(let y=0;y<height;y+=16)for(let x=0;x<width;x+=16){const l=bg.looks[bg.names[c===3?'sBrick':`bgCave_${x/16%4}_${y/16%4}`]];blit(im,c===0?l.original:l.rendered,c*width+x,y);}
      let x=width/2,y=16;
      if(hero){
        const pre=name.includes('Pre'),right=name.endsWith('Right')||name.endsWith('R'),h=anims.get('sAttackLeft'),f=h.frames[pre?1:3],person=c===0?f.original:f.rendered;
        blit(im,right?flip(person):person,c*width+x-h.ox,y-h.oy);
        // oPlayer1.gml:713–747,795–803 — the pre-whip is behind the player.
        x+=(right!==pre?16:-16);
      }
      blit(im,figures[c],c*width+x-a.ox,y-a.oy);
    }
    return im;
  }
  let html='<h2>A9d: whip and small projectiles</h2><p>Source, previous NES colour, selected NES colour on the cave backdrop, and selected colour against brick. Native size followed by 4×. The whip has a continuous orange-brown interior. The arrow has a pale point, the bullet a gray body and pale centre, and the thrown rope retains the A9b brown ramp.</p>';
  for(const [filename,entries,hero] of [['whip-review.png',whip,true],['projectile-review.png',shots,false]]){
    const contact=image((hero?64:32)*4,entries.length*32);
    for(const [i,[name,index]] of entries.entries()){
      const im=row(name,index,hero);blit(contact,im,0,i*32);
      html+=`<h3>${name}${anims.get(name).frames.length>1?' · frame '+index:''}</h3>${tag(im,1)}<div>${tag(im,4)}</div>`;
    }
    fs.writeFileSync(path.join(out,filename),encodePng(scale(contact,4)));
  }
  return html;
}
module.exports.thinReviews=thinReviews;
