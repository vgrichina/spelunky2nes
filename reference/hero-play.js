// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// node reference/hero-play.js [output.html] [decoded directory] [looks.json]
const fs=require('node:fs'),path=require('node:path');
const {loadData,createGenerator}=require('./gen');
const {things}=require('../compiler/things');
const View=require('./hero-view');
const {controller,checksum}=require('./hero-replay');
const {decodePng,encodePng}=require('../compiler/art-png');
const root=path.join(__dirname,'..');
const output=process.argv[2]||path.join(root,'build/play.html');
const orig=process.argv[3]||path.join(root,'build/orig');
const looksFile=process.argv[4]||path.join(root,'build/art/mines/looks.json');
const looks=JSON.parse(fs.readFileSync(looksFile));
const lightFile=path.join(path.dirname(looksFile),'lighting.json');
const lighting=fs.existsSync(lightFile)?JSON.parse(fs.readFileSync(lightFile)).sources:{};
const index=JSON.parse(fs.readFileSync(path.join(orig,'index.json')));
const data=loadData(orig,looks),names=new Set([...View.extraSprites,...Object.values(View.tileSprites),
    ...Object.values(View.heroSprites),...Object.values(View.manualSprites),...Object.keys(looks)]);
const objectSprites={};
for(const t of things){
    if(!t.object)continue;
    const name=data.objects[t.object]?.[0];if(!name||name==='None')continue;
    names.add(name);objectSprites[t.object.slice(1).replace(/^./,x=>x.toLowerCase())]=name;
}
for(const [type,o] of Object.entries(data.objects)){
    if(['oBomb','oGoldChunk','oEmerald','oRuby','oSapphire','oSkull','oPaste','oBoulder','oDice',
        'oUdjatEye','oKapala','oBall','oBlood','oDiamond','oMattockHead','oFlare','oLampItem','oLampRedItem'].includes(type)){
        names.add(o[0]);objectSprites[type.slice(1).replace(/^./,x=>x.toLowerCase())]=o[0];
    }
}
const meta={},assets={},backgrounds={},raw={};
const asset=(key,file)=>{
    const b=fs.readFileSync(file);assets[key]='data:image/png;base64,'+b.toString('base64');raw[key]=b;
};
for(const s of index.sprites){
    if(!names.has(s.name))continue;
    meta[s.name]={w:s.w,h:s.h,ox:s.ox,oy:s.oy,n:s.n};
    for(let f=0;f<s.n;f++)asset(s.name+'-'+f,path.join(orig,'sprites',s.name+'-'+f+'.png'));
}
for(const bg of index.backgrounds){
    if(!/^bg(Cave|Extras|Kali|Dice|Shop)/.test(bg.name))continue;
    backgrounds[bg.name]={w:bg.w,h:bg.h};asset(bg.name,path.join(orig,'backgrounds',bg.name+'.png'));
}
const lookNames={};for(const [name,id] of Object.entries(looks))if(meta[name])lookNames[id]=name;
const files=['compiler/kinds.js','compiler/things.js','reference/gen.js','reference/hero-map.js',
    'reference/gml-hero.js','reference/hero.js','reference/creatures.js','reference/world.js',
    'reference/hero-replay.js','reference/hero-view.js'];
const factories=files.map(f=>JSON.stringify(f)+': function(module,exports,require){\n'+fs.readFileSync(path.join(root,f),'utf8')+'\n}').join(',\n');
const bundle=`
const factories={${factories}};
const cache={};
function load(name,from=''){
 const parts=(name[0]==='.'?from.split('/').slice(0,-1):[]).concat(name.split('/')),out=[];
 for(const p of parts){if(p==='..')out.pop();else if(p!=='.'&&p)out.push(p);}
 let id=out.join('/');if(!id.endsWith('.js'))id+='.js';
 if(cache[id])return cache[id].exports;
 if(!factories[id])throw Error('Module unavailable: '+id);
 const module={exports:{}};cache[id]=module;
 factories[id](module,module.exports,n=>load(n,id));return module.exports;
}
const gen=load('reference/gen').createGenerator(${JSON.stringify(data)});
const {controller,checksum}=load('reference/hero-replay');
const view=load('reference/hero-view').makeView(${JSON.stringify(meta)},${JSON.stringify(objectSprites)},${JSON.stringify(lookNames)},${JSON.stringify(backgrounds)},${JSON.stringify(lighting)});
const sources=${JSON.stringify(assets)},images={};
const $=id=>document.getElementById(id),canvas=$('game'),ctx=canvas.getContext('2d');
ctx.imageSmoothingEnabled=false;
const game=controller(gen);
let debug=false,keys=0,acc=0,last=0,ready=false,saved=null,notice='';
const keyBits={ArrowRight:1,ArrowLeft:2,ArrowDown:4,ArrowUp:8,KeyZ:128,KeyX:64,KeyC:32,Enter:16};
function start(){
 const seed=Number($('seed').value)>>>0; $('seed').value=seed;
 game.start(seed,Number($('level').value),$('fixture').checked);acc=0;keys=0;notice='';canvas.focus();
}
function replay(data){
 game.replay(data);$('seed').value=data.seed;$('level').value=data.level;$('fixture').checked=data.fixture;
 keys=0;acc=0;notice='Replaying '+data.pads.length+' steps';canvas.focus();
}
$('new').onclick=start;
$('debug').onclick=()=>{debug=!debug;$('debug').textContent=debug?'Hide debug':'Debug';};
$('replay').onclick=()=>{saved=game.recording();replay(saved);};
$('save').onclick=()=>{
 const recorded=game.recording(),a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify(recorded)],{type:'application/json'}));
 a.download='mine-'+recorded.seed+'-L'+recorded.level+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
$('load').onclick=()=>$('file').click();
$('file').onchange=async e=>{try{saved=JSON.parse(await e.target.files[0].text());replay(saved);}catch(err){notice=err.message;}};
window.addEventListener('keydown',e=>{
 if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return;
 if(keyBits[e.code]){keys|=keyBits[e.code];e.preventDefault();}
 if(e.code==='KeyD'&&!e.repeat){$('debug').click();e.preventDefault();}
});
window.addEventListener('keyup',e=>{if(keyBits[e.code])keys&=~keyBits[e.code];});
window.addEventListener('blur',()=>{keys=0;last=0;});
document.addEventListener('visibilitychange',()=>{keys=0;last=0;});
function pad(){
 const p=Array.from(navigator.getGamepads?.()||[]).find(Boolean);
 $('padstate').textContent=p?'Gamepad connected':'Keyboard or standard gamepad';
 if(!p)return keys;
 const b=i=>!!p.buttons[i]?.pressed;
 return keys|(b(0)?128:0)|(b(1)||b(2)?64:0)|(b(8)?32:0)|(b(9)?16:0)|
   (b(12)||p.axes[1]<-.5?8:0)|(b(13)||p.axes[1]>.5?4:0)|
   (b(14)||p.axes[0]<-.5?2:0)|(b(15)||p.axes[0]>.5?1:0);
}
function draw(){
 for(const o of view(game.world,debug)){
  if(o.type==='clip'){ctx.save();ctx.beginPath();ctx.rect(o.x,o.y,o.w,o.h);ctx.clip();continue;}
  if(o.type==='unclip'){ctx.restore();continue;}
  if(o.type==='rect'){if(o.stroke){ctx.strokeStyle=o.color;ctx.lineWidth=1;ctx.strokeRect(o.x+.5,o.y+.5,o.w-1,o.h-1);}
   else{ctx.fillStyle=o.color;ctx.fillRect(o.x,o.y,o.w,o.h);}continue;}
  if(o.type==='text'){ctx.font='8px monospace';ctx.fillStyle=o.color;ctx.fillText(o.value,o.x,o.y);continue;}
  const im=images[o.key];if(!im)continue;
  if(o.flip){ctx.save();ctx.translate(o.x+o.w,o.y);ctx.scale(-1,1);ctx.drawImage(im,0,0);ctx.restore();}
  else ctx.drawImage(im,o.sx||0,o.sy||0,o.w,o.h,o.x,o.y,o.w,o.h);
 }
 const w=game.world;
 const verify=game.done&&saved?.checksum?' · '+(checksum(w)===saved.checksum?'MATCH':'CHECKSUM MISMATCH'):'';
 $('status').textContent='Step '+game.index+' · '+['whip','bomb','rope'][w.mode]+' · '+checksum(w)+verify+
   '\\n'+(notice||'Recording')+(w.held?' · Holding '+w.held.type:'')+
   (Object.values(w.equipment).some(Boolean)?'\\nGear: '+Object.keys(w.equipment).filter(k=>w.equipment[k]).join(', '):'')+
   (debug?'\\nHero '+w.hero.x+','+w.hero.y+'  state '+w.hero.state+'  v '+w.hero.vx+','+w.hero.vy:'');
}
function frame(t){
 if(!last)last=t;
 if(!document.hidden){acc+=Math.min(t-last,250);let steps=0;
  while(acc>=1000/30&&steps<8){game.step(pad());acc-=1000/30;steps++;}
  draw();}
 last=t;requestAnimationFrame(frame);
}
Promise.all(Object.entries(sources).map(([name,src])=>new Promise((resolve,reject)=>{
 const im=new Image();images[name]=im;im.onload=resolve;im.onerror=()=>reject(Error('Image '+name));im.src=src;
}))).then(()=>{start();requestAnimationFrame(frame);}).catch(e=>$('status').textContent=e.message);
`;
if(/<\/script/i.test(bundle))throw Error('Script closure in bundle');
const html=fs.readFileSync(path.join(__dirname,'hero-play.html'),'utf8').replace('/*BUNDLE*/',()=>bundle);
fs.writeFileSync(output,html);

// Draw the exact image and rectangle operations to a local PNG for inspection,
// using the same assets and clip as the browser. Browser HUD text is separate.
const gen=createGenerator(data),control=controller(gen),render=View.makeView(meta,objectSprites,lookNames,backgrounds,lighting);
control.start(1,1);
const plan=render(control.world,true);
const img={w:256,h:240,data:Buffer.alloc(256*240*4,255)};
let clip={x:0,y:0,w:256,h:240};
function pixel(x,y,r,g,b){
    if(x<clip.x||x>=clip.x+clip.w||y<clip.y||y>=clip.y+clip.h||x<0||y<0||x>=256||y>=240)return;
    const n=(y*256+x)*4;img.data[n]=r;img.data[n+1]=g;img.data[n+2]=b;
}
function raster(ops,file){
    for(const o of ops){
        if(o.type==='clip'){clip=o;continue;}
        if(o.type==='unclip'){clip={x:0,y:0,w:256,h:240};continue;}
        if(o.type==='rect'){
            const rgb=o.color.slice(1),n=parseInt(rgb.length===3?rgb.split('').map(c=>c+c).join(''):rgb,16);
            for(let y=0;y<o.h;y++)for(let x=0;x<o.w;x++)if(!o.stroke||x===0||y===0||x===o.w-1||y===o.h-1)
                pixel(o.x+x,o.y+y,n>>16,(n>>8)&255,n&255);
        }else if(o.type==='image'){
            const a=decodePng(raw[o.key]);for(let y=0;y<o.h;y++)for(let x=0;x<o.w;x++){
                const sx=(o.sx||0)+(o.flip?o.w-x-1:x),sy=(o.sy||0)+y,n=(sy*a.w+sx)*4;
                if(a.data[n+3]>127)pixel(o.x+x,o.y+y,a.data[n],a.data[n+1],a.data[n+2]);
            }
        }
    }
    fs.writeFileSync(file,encodePng(img));
}
fs.mkdirSync(path.join(root,'build/hero'),{recursive:true});
raster(plan,path.join(root,'build/hero/preview.png'));
for(let t=0;t<600;t++)control.step(t%100<50?1:t%100<65?129:0);
const saved=control.recording(),expected=checksum(control.world);
control.replay(saved);for(const p of saved.pads)control.step();
if(checksum(control.world)!==expected)throw Error('Replay checksum mismatch');
console.log('Embedded',Object.keys(assets).length,'images,',html.length,'bytes. 600-step replay checksum',expected,'matches.');
