// Rendering selectors for the reference's status bytes. Each row is evaluated
// in order; the last variant is the fallback for that status. Motion/entry
// selectors describe information already available to the object's step code.
const fs=require('fs');
const path=require('path');
const {THING}=require('./things');
const {MINE_THING_LIMIT}=require('./art-scope');
const variant=(sprite,when='always',timing='default',right='mirror')=>({when,sprite,timing,right});
const row=(label,...variants)=>({label,variants});
function human(prefix,dead,held,deadHeld,stun,stunWhen,dieLeftWhen){
  const airborne=[variant(prefix+'BounceL','bounced and vy < 0'),variant(prefix+'FallL','bounced'),variant(prefix+'DieLL',dieLeftWhen,'default','none'),variant(prefix+'DieLR','always','default','none')];
  return {
    98:row('stunned',variant(held,'held and hp > 0'),variant(deadHeld,'held and hp <= 0'),variant(stun,stunWhen+' and entered from attack','retainedAttackSpeed'),variant(stun,stunWhen),...airborne),
    99:row('dead',variant(deadHeld,'held'),variant(prefix+'BounceL','vy < 0'),variant(prefix+'FallL','vy > 0'),variant(prefix+'DieLL','vx < 0','default','none'),variant(prefix+'DieLR','vx > 0','default','none'),variant(dead))
  };
}
// The source uses separate named held/dead poses for humans. The damsel is
// centre-origin and uses the same hold picture whether alive or dead.
const caveman=human('sCaveman','sCavemanDeadL','sCavemanHeldL','sCavemanDHeldL','sCavemanStunL','vx == 0 and hp > 0','vx != 0');
const shop=human('sShop','sShopDieL','sShopHeldL','sShopDHeldL','sShopStunL','grounded','vx < 0');
const damselHeld=variant('sDamselHoldL','held');
const spiderEntry=variant('sSpiderFlip','entry flip unfinished','default','none'),giantEntry=variant('sGiantSpiderFlip','entry flip unfinished','default','none');
const defs={
  snake:{0:row('idle',variant('sSnakeWalkL','always','stationary')),1:row('walk',variant('sSnakeWalkL','vx == 0','stationary'),variant('sSnakeWalkL'))},
  bat:{0:row('hanging',variant('sBatHang','always','default','none')),1:row('fly/pursue/return',variant('sBatLeft','always','default','sBatRight'))},
  spiderHang:{0:row('hanging',variant('sSpiderHang','always','default','none'))},
  spider:{0:row('idle / entry',spiderEntry,variant('sSpider','always','default','none')),1:row('bounce',spiderEntry,variant('sSpider','always','default','none')),2:row('recover',spiderEntry,variant('sSpider','always','default','none'))},
  giantSpiderHang:{0:row('hanging',variant('sGiantSpiderHang','always','default','none'))},
  giantSpider:{0:row('idle / entry',giantEntry,variant('sGiantSpider','always','default','none')),1:row('bounce',variant('sGiantSpiderJump','airborne','default','none'),variant('sGiantSpider','always','default','none')),2:row('recover',giantEntry,variant('sGiantSpider','always','default','none')),3:row('crawl',variant('sGiantSpiderCrawl')),5:row('squirt',variant('sGiantSpiderSquirt'))},
  caveman:{0:row('idle',variant('sCavemanRunLeft','vx != 0'),variant('sCavemanLeft')),1:row('walk',variant('sCavemanRunLeft','vx != 0'),variant('sCavemanLeft')),2:row('attack',variant('sCavemanRunLeft','always','attack')),...caveman},
  fakeBones:{0:row('fake bones',variant('sFakeBonesLeft')),1:row('rise',variant('sSkeletonCreateL','always','default','sSkeletonCreateR'))},
  skeleton:{0:row('creation / idle',variant('sSkeletonCreateL','on entry until animation ends','liveSkeleton','sSkeletonCreateR'),variant('sSkeletonLeft')),1:row('walk',variant('sSkeletonWalkLeft'))},
  scarab:{0:row('wait / fly',variant('sScarab','always','default','none'))},
  shopkeeper:{0:row('idle',variant('sShopLeft')),1:row('roam',variant('sShopRunLeft','vx != 0'),variant('sShopLeft')),2:row('attack',variant('sShopRunLeft','vx != 0','attack'),variant('sShopLeft')),3:row('throw',variant('sShopThrowL','entered from walking','fromWalk'),variant('sShopThrowL')),4:row('guard',variant('sShopLeft')),5:row('follow customer',variant('sShopRunLeft','vx != 0'),variant('sShopLeft')),...shop},
  damsel:{0:row('idle',damselHeld,variant('sDamselLeft')),1:row('run',damselHeld,variant('sDamselRunL')),2:row('stunned',damselHeld,variant('sDamselStunL','vx == 0 and entered from running','retainedRunSpeed'),variant('sDamselStunL','vx == 0'),variant('sDamselBounceL','bounced and vy < 0'),variant('sDamselFallL','bounced'),variant('sDamselDieLL','vx < 0','default','none'),variant('sDamselDieLR','always','default','none')),3:row('yell',damselHeld,variant('sDamselYellL','always','default','sDamselYellR')),4:row('exit',variant('sDamselExit2','always','default','none')),5:row('for sale',damselHeld,variant('sDamselLeft')),6:row('kiss',variant('sDamselKissL','always','default','sDamselKissR')),99:row('dead',damselHeld,variant('sDamselBounceL','vy < 0'),variant('sDamselFallL','vy > 0'),variant('sDamselDieLL','vx < 0','default','none'),variant('sDamselDieLR','vx > 0','default','none'),variant('sDamselDieL'))},
  ghost:{0:row('disappear',variant('sGhostDisappear','always','default','none')),1:row('pursuit',variant('sGhostTurnLeft','facing changed to left / until turn ends','default','none'),variant('sGhostTurnRight','facing changed to right / until turn ends','default','none'),variant('sGhostLeft','always','default','sGhostRight'))}
};
// Only the reference's reachable status bytes are listed. Spider 3/5 are
// guarded by giant(o). Statuses 98/99 belong to persistent human bodies;
// the other creatures are removed when killed. Damsel stun is status 2.
const expected={snake:[0,1],bat:[0,1],spiderHang:[0],spider:[0,1,2],giantSpiderHang:[0],giantSpider:[0,1,2,3,5],caveman:[0,1,2,98,99],fakeBones:[0,1],skeleton:[0,1],scarab:[0],shopkeeper:[0,1,2,3,4,5,98,99],damsel:[0,1,2,3,4,5,6,99],ghost:[0,1]};
const sources={snake:'oSnake.gml:115–126',bat:'oBat.gml:60,111–113',spiderHang:'oSpiderHang.gml:1,44–51',spider:'oSpider.gml:1,13,145',giantSpiderHang:'oGiantSpiderHang.gml:1,61–72',giantSpider:'oGiantSpider.gml:44–47,128–158,241–249',caveman:'oCaveman.gml:164–245',fakeBones:'oFakeBones.gml:1,25–34',skeleton:'oSkeleton.gml:1,130–131',scarab:'oScarab.gml:1,5',shopkeeper:'oShopkeeper.gml:502–519,560,592–598,708–744',damsel:'oDamsel.gml:66–77,213–274,314–348,464',ghost:'oGhost.gml:55–59,96–114'};
function creatureStates(sp){
  const ref=require('../reference/creatures'),objects={};
  function encode(name,state){
    const m=sp.meta[name],s=m?.states[state];if(!s)throw Error(`Missing creature animation ${name}@${state}`);
    const a=sp.animations.find(a=>a.name===name);
    return {sprite:name,state,page:m.page,type:m.type,action:s.action,animation:s.animation,frames:s.steps.map(([i,d])=>[m.frames[i],d]),loop:s.loop,origin:m.origin,width:a.frames[0].original.w};
  }
  for(const [type,states] of Object.entries(defs)){
    if(!ref.has(type))throw Error(`Reference creature missing: ${type}`);
    const ids=Object.keys(states).map(Number);if(ids.join(',')!==expected[type].join(','))throw Error(`Incomplete state list: ${type}`);
    objects[type]={thing:THING[type]<MINE_THING_LIMIT?THING[type]:null,source:sources[type],states:Object.fromEntries(Object.entries(states).map(([status,r])=>[status,{label:r.label,variants:r.variants.map(v=>({when:v.when,left:encode(v.sprite,v.timing),right:v.right==='mirror'?'mirror':v.right==='none'?'same':encode(v.right,v.timing)}))}]))};
  }
  // Independently inspect the status tests and direct assignments in the
  // reference's type-local branches, including the separate shop routine.
  const code=fs.readFileSync(path.join(__dirname,'../reference/creatures.js'),'utf8');
  const step=code.slice(code.indexOf('function step(')),branches=[['ghost',"if(o.type==='ghost'){"],[null,'const margin=giant'],['spiderHang',"if(o.type==='spiderHang'||o.type==='giantSpiderHang'){"],['fakeBones',"if(o.type==='fakeBones'){"],[null,"const c=motion(o,w,o.type==='bat'"],['snake',"if(o.type==='snake'){"],['bat',"else if(o.type==='bat'){"],['giantSpider',"else if(o.type==='spider'||o.type==='giantSpider'){"],['skeleton',"else if(o.type==='skeleton'){"],['scarab',"else if(o.type==='scarab'){"],['caveman',"else if(o.type==='caveman'){"],['shopkeeper',"else if(o.type==='shopkeeper')shop"],['damsel',"else if(o.type==='damsel'){"],['shopkeeper','function shop(']];
  const positions=branches.map(([,s])=>step.indexOf(s));
  if(positions.some((p,i)=>p<0||i&&p<=positions[i-1]))throw Error('Reference creature branches changed');
  for(const [i,[type]] of branches.entries()){
    if(!type)continue;
    const section=step.slice(positions[i],positions[i+1]??step.length);
    for(const match of section.matchAll(/o\.status\s*(?:===|!==|=(?!=))\s*(\d+)\b/g))if(!defs[type][match[1]])throw Error(`Unmapped reference status ${type}/${match[1]}`);
  }
  return {reference:'reference/creatures.js init, die, hit, touch, sight, step, shop; reference/world.js throw, anger, kiss',selectors:'First matching variant wins. Reset on selected animation change; retain an unfinished entry or turn when the next row still selects it. Grounded/airborne use the current floor contact. Facing is -1 left, +1 right. For mirror, toggle OAM horizontal flip and reflect dx about the source sprite box: width - 2*originX - dx - 8. Same means use the left record unchanged. Logic status timers and removal take precedence over animation length; e.g. ghost disappearance and damsel exit may end early in the reference.',objects};
}
module.exports={creatureStates,expected};
