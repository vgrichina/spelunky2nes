const fs=require('fs');
const path=require('path');
const {UNUSED_SPRITES}=require('./art-scope');
function family(name){
  if(/^(s|bg)(Lush|Vine|Water|Trees?|Leaves|Piranha|DeadFish|FishBone|Frog|FireFrog|ManTrap|Zombie|Vampire|Monkey|MegaMouth|Jaws|Grave|Mushroom|CrystalSkull|Ankh|ExtrasLush|CaveTop2|Leaf|TikiTorch|Splash|Drip|Bubble|SpiderDrown)/.test(name))return 'jungle and black market';
  if(/^(s|bg)(Ice|Dark|Yeti|Hawk|Alien|UFO|Laser|Moai|Crown|RubbleDark|ExtrasIce|CaveTop3|ThinIce|FrozenCaveman|SpringTrap|Barrier|Psychic)/.test(name))return 'ice caverns and alien ship';
  if(/^(s|bg)(Temple|GTemple|Spear|Spears|Thwomp|SmashTrap|Magma|Lava|TombLord|Sceptre|DeathMask|LadyXoc|GoldDoor|GoldBlock|Fly|Volcano|ExtrasTemple|CaveTop4|Statues|CeilingTrap|SkullBlock|Door)/.test(name))return 'temple and city of gold';
  if(/^s(?:Olmec|CavemanWorship|CaveManWorship|End|BigChest|Camel|Caravan|BGEnd|Desert|IntroBG)|^bg(?:Sky|Clouds)$/.test(name))return 'Olmec, intro and ending';
  if(/^s(?:Tunnel|Damsel)/.test(name))return 'alternate playable character or NPC state';
  if(/^s(?:Basket|Rim|Hoops|Dribble|Jordans|SunDoor|MoonDoor|StarDoor|Moon|GoldEgg|Egg)/.test(name))return 'bonus game or legacy art';
  if(/^s(?:KeyConfig|JoyConfig|Edit|Slider|LoadButton|TestButton|NewButton|Copy|Menu|Page|OKButton|ChangingDoor|ResetSign|QuitSign|StartSign|Level\d+Sign|Tutorial|ScoresSign|Box|Button|HintPoint|New|GoldTrophy|SilverTrophy|BronzeTrophy|MultiGold|Target)/.test(name))return 'editor, menus and non-mine rooms';
  if(/^s(?:Sight|Room|Red)$/.test(name))return 'invisible debug or generator objects';
  return 'unclassified / not selected by current converter';
}
function sourceReferences(src){
  const names=new Set([...src.sprites.keys(),...src.index.backgrounds.map(b=>b.name)]),refs=new Map();
  for(const dir of ['scripts','objects'])for(const file of fs.readdirSync(path.join(src.root,dir)).sort()){
    if(!file.endsWith('.gml'))continue;
    const lines=fs.readFileSync(path.join(src.root,dir,file),'utf8').split(/\r?\n/);
    for(const [i,line] of lines.entries())for(const name of new Set(line.match(/\b(?:s[A-Za-z0-9_]+|bg[A-Za-z0-9_]+|background[A-Za-z0-9_]+)\b/g)||[]))if(names.has(name)){
      if(!refs.has(name))refs.set(name,[]);const r=refs.get(name);
      if(r.length<8)r.push(`${dir}/${file}:${i+1}`);
    }
  }
  return refs;
}
function inventory(src,bg,sp,h,banks){
  const used=new Map(),refs=sourceReferences(src);
  function use(name,frame,role){
    if(!src.sprites.has(name))return;
    if(!used.has(name))used.set(name,new Map());const frames=used.get(name);
    if(!frames.has(frame))frames.set(frame,new Set());frames.get(frame).add(role);
  }
  for(const a of sp.animations)for(let i=0;i<a.frames.length;i++)use(a.name,i,'sprite');
  for(const l of bg.looks.filter(Boolean)){
    if(src.sprites.has(l.name))use(l.name,0,'look');
    else {const match=/^(s\w+)_(\d+)$/.exec(l.name);if(match)use(match[1],Number(match[2]),'look');}
  }
  for(const icon of Object.values(h.icons))use(icon.source,icon.frame,'HUD');
  for(let i=0;i<59;i++)use('sFontSmall',i,'font');
  use('sTitle',0,'title');use('sTitleBG',0,'title');
  const transition=src.index.rooms.find(r=>r.name==='rTransition1');
  for(const [, ,obj] of transition.inst)if(!['oPDummy','oTransition','oBricks'].includes(obj))use('s'+obj.slice(1),0,'transition');
  const sprites=src.index.sprites.map(m=>{
    const actual=used.get(m.name)||new Map(),retained=[...actual].map(([frame,roles])=>({frame,roles:[...roles]}));
    const omitted=Array.from({length:m.n},(_,i)=>i).filter(i=>!actual.has(i));
    const reason=UNUSED_SPRITES[m.name]||sp.excluded.find(a=>a.name===m.name)?.reason;
    return {name:m.name,sourceFrames:m.n,retained,omitted,category:reason?'explicitly removed':actual.size?'mine or shared screen':family(m.name),...(reason?{reason}:{}),references:refs.get(m.name)||[]};
  });
  const backgrounds=src.index.backgrounds.map(b=>{
    const kept=bg.looks.filter(l=>l.name.startsWith(b.name+'_')).map(l=>l.name);
    const omitted=bg.excluded.filter(l=>l.name.startsWith(b.name+'_'));
    return {name:b.name,retainedLooks:kept,omittedLooks:omitted,category:kept.length?'mine background':family(b.name),references:refs.get(b.name)||[]};
  });
  const represented=sprites.filter(s=>s.retained.length).length,frames=sprites.reduce((n,s)=>n+s.retained.length,0),sourceFrames=sprites.reduce((n,s)=>n+s.sourceFrames,0);
  return {summary:{sourceSprites:sprites.length,sourceFrames,representedSprites:represented,representedFrames:frames,omittedSprites:sprites.length-represented,omittedFrames:sourceFrames-frames,keptLooks:bg.looks.filter(Boolean).length,removedLooks:bg.excluded.length,removedAnimationFrames:sp.excluded.reduce((n,a)=>n+a.frames,0),reclaimedHudTiles:h.excluded.length*4,physicalBanks:banks.banks.length,mergedBanks:banks.mergedBanks},removed:{looks:bg.excluded,animations:sp.excluded,hud:h.excluded},sprites,backgrounds};
}
function inventoryHtml(data){
  const groups=new Map();for(const s of data.sprites.filter(s=>s.omitted.length)){
    if(!groups.has(s.category))groups.set(s.category,[]);groups.get(s.category).push(s);
  }
  let html=`<h2>Mine art inventory</h2><p>${data.summary.representedFrames} of ${data.summary.sourceFrames} source sprite frames represented in mine art and shared screens. ${data.summary.removedLooks} previous looks and ${data.summary.removedAnimationFrames} animation frames removed.</p>`;
  html+='<h3>Removed look IDs</h3><ul>'+data.removed.looks.map(l=>`<li>${l.id} · ${l.name} — ${l.reason}</li>`).join('')+'</ul>';
  for(const [group,entries] of groups)html+=`<details><summary>${group} · ${entries.length} sprites with omitted frames</summary><ul>${entries.map(s=>`<li>${s.name} · omitted ${s.omitted.join(', ')}${s.reason?' — '+s.reason:''}</li>`).join('')}</ul></details>`;
  return html;
}
module.exports={inventory,inventoryHtml};
