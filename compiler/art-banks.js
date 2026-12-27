const {planar}=require('./tiles-mines');
const {DAMSEL_EYE_PATTERN}=require('./art-damsel');
const damselEyeKey=DAMSEL_EYE_PATTERN.toString('latin1');
// 1 KB physical sprite banks. Each frame is wholly resident in one bank.
// Map up to eight physical banks to slots in $5120-$5127 before drawing OAM.
// OAM tile = (slot&3)*64 + pair*2 + (slot>>2).
// Each nonempty accent shares slot 0 with its complete body. Body records
// reused by multiple poses have one bank, including all associated accents.
function heroBundles(sp) {
  const animations=new Map(sp.animations.map(a=>[a.name,a])), bundles=new Map();
  for(const body of sp.animations) {
    if(body.group!=='hero'||!sp.meta?.[body.name])continue;
    const head=animations.get(body.name+'Head'), meta=sp.meta[body.name];
    for(const [phase,frame] of body.frames.entries()) {
      const key=meta.page+':'+meta.frames[phase], bundle=bundles.get(key)??[];
      bundle.push(frame);
      if(head?.frames[phase].parts.length)bundle.push(head.frames[phase]);
      bundles.set(key,bundle);
    }
  }
  if (!bundles.size) return [];
  sp.global.set(damselEyeKey,DAMSEL_EYE_PATTERN);
  const eyes={parts:[{key:damselEyeKey}]};
  return [...bundles.values()].map(bundle=>[eyes,...bundle]);
}
function streamBanks(sp){
  const banks=[],refs=new Map();
  const roles=[
    {slot:1,name:'gear',groups:['bomb','rope','whip','arrow','rubble'],names:['sRock','sGoldBar','sGoldBars','sGoldNugget','sRubyBig','sEmeraldBig','sSapphireBig','sShotgunLeft','sShotgunRight','sKeyLeft','sKeyRight','sPistolLeft','sPistolRight']},
    {slot:2,name:'small effects',groups:['blood','smoke'],names:[]},
    {slot:3,name:'small creatures',groups:['snake','bat','spiderHang'],names:[]},
    {slot:4,name:'common walking creatures',groups:[],names:['sCavemanLeft','sCavemanRunLeft','sSkeletonLeft','sSkeletonWalkLeft','sScarab']},
    {slot:5,name:'shop and damsel',groups:[],names:['sShopLeft','sShopRunLeft','sDamselLeft','sDamselRunL','sDamselHoldL']},
    {slot:6,name:'large threats',groups:[],names:['sGiantSpider','sGhostLeft','sGhostRight']},
  ];
  function makeBank(role){const bank={id:banks.length,keys:[],map:new Map(),role};banks.push(bank);return bank;}
  function insert(bank,keys){for(const k of keys)if(!bank.map.has(k)){bank.map.set(k,bank.keys.length);bank.keys.push(k);}if(bank.keys.length>32)throw Error('Sprite bank overflow');}
  function keysFor(f){return new Set(f.parts.map(t=>t.key));}
  for(const role of roles){
    const bank=makeBank(role.name);
    for(const a of sp.animations){
      if(!role.groups.includes(a.group)&&!role.names.includes(a.name))continue;
      const keys=new Set(a.frames.flatMap(f=>[...keysFor(f)]));
      const missing=[...keys].filter(k=>!bank.map.has(k));
      if(bank.keys.length+missing.length>32)continue;
      insert(bank,keys);for(const f of a.frames)refs.set(f,bank);
    }
    role.bank=bank.id;role.animations=sp.animations.filter(a=>a.frames.every(f=>refs.get(f)===bank)).map(a=>a.name);
  }
  const reserved=banks.length;
  function offer(frames,role){
    const keys=new Set(frames.flatMap(f=>f.parts.map(p=>p.key)));
    let best,score=Infinity;
    for(const b of banks){
      const missing=[...keys].filter(k=>!b.map.has(k)).length;
      // Never populate a reserved bank after construction. Reuse if all keys already exist.
      if(b.id<reserved&&missing)continue;
      if(b.id>=reserved&&b.role!==role)continue;
      if(b.keys.length+missing<=32&&missing<score){score=missing;best=b;}
    }
    if(!best)best=makeBank(role);
    insert(best,keys);for(const f of frames)refs.set(f,best);
  }
  for(const bundle of heroBundles(sp))offer(bundle,'hero');
  for(const a of sp.animations)for(const f of a.frames){
    if(!refs.has(f))offer([f],/^(items|decor|explosion|boulder)$/.test(a.group)?'item/effect':'creature');
  }
  // Co-resident variants pair rare creature states, so a mixed scene can share
  // one slot even when neither frame belongs to the common walking bank.
  function chunks(group){
    const chunks=[];let current=new Set();
    for(const a of sp.animations.filter(a=>a.group===group))for(const f of a.frames){
      const keys=keysFor(f),union=new Set([...current,...keys]);
      if(union.size>16&&current.size){chunks.push(current);current=new Set();}
      for(const key of keys)current.add(key);
      if(current.size>16)throw Error('Rare creature frame exceeds half bank');
    }
    if(current.size)chunks.push(current);return chunks;
  }
  const pairs=[['caveman','skeleton'],['shopkeeper','damsel'],['giantSpiderHang','ghost']];
  for(const [left,right] of pairs)for(const a of chunks(left))for(const b of chunks(right)){
    const keys=new Set([...a,...b]);
    if(banks.some(bank=>[...keys].every(k=>bank.map.has(k))))continue;
    const bank=makeBank(left+' + '+right);insert(bank,keys);
  }
  // Any two non-reserved banks with a union of at most 32 pairs can share
  // one physical bank. A frame's prior choices remain available as subsets.
  let mergedBanks=0;
  for(;;){
    let best=null,bestSize=0;
    for(let i=reserved;i<banks.length;i++)for(let j=i+1;j<banks.length;j++){
      const a=banks[i],b=banks[j],size=new Set([...a.keys,...b.keys]).size;
      if(size<=32&&size>bestSize){best=[i,j];bestSize=size;}
    }
    if(!best)break;
    const [i,j]=best,a=banks[i],b=banks[j];insert(a,b.keys);
    if(a.role!==b.role)a.role='mixed';
    for(const [frame,bank] of refs)if(bank===b)refs.set(frame,a);
    banks.splice(j,1);mergedBanks++;
  }
  banks.forEach((b,i)=>b.id=i);
  const bytes=Buffer.alloc(banks.length*1024);
  for(const bank of banks)bank.keys.forEach((key,i)=>{const p=sp.global.get(key),at=bank.id*1024+i*32;planar(p.subarray(0,64)).copy(bytes,at);planar(p.subarray(64)).copy(bytes,at+16);});
  const frames={},alternates={},usage={};
  for(const a of sp.animations){
    frames[a.name]=a.frames.map(f=>{const bank=refs.get(f);return f.parts.map(t=>[t.dy,bank.id,bank.map.get(t.key),t.attr,t.dx]);});
    alternates[a.name]=a.frames.map(f=>{
      const keys=keysFor(f);return banks.filter(b=>b!==refs.get(f)&&[...keys].every(k=>b.map.has(k))).map(b=>({bank:b.id,pairs:f.parts.map(t=>b.map.get(t.key))}));
    });
    usage[a.name]={max:Math.max(0,...frames[a.name].map(f=>new Set(f.map(t=>t[1])).size)),banks:[...new Set(frames[a.name].flatMap(f=>f.map(t=>t[1])))].sort((a,b)=>a-b)};
  }
  const sets=[['sStandLeft','sSnakeWalkL','sBatLeft','sSpider','sBomb','sGoldBar'],['sRunLeft','sShopRunLeft','sDamselRunL','sArrowLeft','sShotgunLeft','sBlood'],['sAttackLeft','sGiantSpider','sGhostLeft','sExplosion','sBoulderRotateL'],['sRunLeft','sSkeletonWalkLeft','sShopRunLeft','sDamselRunL','sSnakeWalkL','sCavemanRunLeft','sGiantSpider','sGhostLeft','sBomb','sExplosion','sShotgunLeft']];
  const examples=sets.map(names=>{
    const ids=new Set(names.flatMap(n=>frames[n][0].map(f=>f[1])));
    return {names,banks:[...ids].sort((a,b)=>a-b),count:ids.size};
  });
  return {bytes,frames,alternates,usage,examples,roles,mergedBanks,damselEyePairs:banks.map(b=>b.map.get(damselEyeKey)??null),banks:banks.map(b=>({id:b.id,role:b.role,pairs:b.keys.length})),storedPairs:banks.reduce((n,b)=>n+b.keys.length,0)};
}
// Cover as many remaining frame requests as possible per bank. Every candidate
// contains the complete frame, so selecting a bank never requires splitting it.
function selectBanks(requests,frames,alternates){
  const choices=requests.map(([name,index])=>{
    const canonical=frames[name][index];return canonical.length?[canonical[0][1],...alternates[name][index].map(a=>a.bank)]:[];
  });
  const remaining=new Set(choices.map((c,i)=>c.length?i:-1).filter(i=>i>=0)),selected=[];
  while(remaining.size){
    const counts=new Map();for(const i of remaining)for(const bank of choices[i])counts.set(bank,(counts.get(bank)||0)+1);
    const bank=[...counts.keys()].sort((a,b)=>counts.get(b)-counts.get(a)||a-b)[0];
    selected.push(bank);for(const i of remaining)if(choices[i].includes(bank))remaining.delete(i);
  }
  return selected;
}
module.exports={streamBanks,selectBanks,heroBundles,damselEyeKey};
