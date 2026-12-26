// GameMaker advances image_index at image_speed source frames per 30 Hz step.
// The SANI table uses duration in 1/60 s ticks. For fractional looping speeds,
// encode the full rational phase cycle instead of rounding each frame separately.
const rules=new Map();
function define(names,rate,loop,source,options={}){
  for(const name of names.split(' '))rules.set(name,{rate,loop,source,...options});
}
const character='scripts/characterStepEvent.gml:1010–1031; scripts/characterCreateEvent.gml:71,90';
const walkStates=[{name:'slow',rate:0.2},{name:'walk2',rate:0.3},{name:'fast',rate:1}];
define('sRunLeft sLookRunL',0.4,true,character,{rule:'abs(xVel)*0.1+0.1; speed becomes 1 at abs(xVel)>=4; 0.4 at 3 px/step',states:walkStates});
define('sCrawlLeft',0.8,true,'scripts/characterStepEvent.gml:706,726');
define('sClimbUp sClimbUp2 sClimbUp3',0.4,true,character,{rule:'min(1,sqrt(xVel²+yVel²)*0.4); nominal 1 px/step',states:[{name:'still',rate:0,loop:false},{name:'slow',rate:0.2},{name:'medium',rate:0.6},{name:'fast',rate:0.8},{name:'maximum',rate:1}]});
define('sAttackLeft',1,false,'objects/oPlayer1.gml:591,1451–1471; scripts/characterStepEvent.gml:1024',{initialRate:0.6,rule:'Entry step at 0.6; subsequent whipping steps at 1'});
define('sThrowLeft',0.6,false,'No GML sprite assignment found; uses attack entry speed as a preview estimate',{estimated:true});
define('sStunL',0.4,true,'objects/oPlayer1.gml:514–516');
define('sDuckToHangL',0.8,false,'scripts/characterStepEvent.gml:1026–1028; objects/oPlayer1.gml:588,2411');
define('sPExit sDamselExit',0.5,false,'objects/oPlayer1.gml:1000–1003,1138–1141');
define('sPushLeft',0.4,true,'scripts/characterSprite.gml:181–182; scripts/characterStepEvent.gml:1013–1031',{rule:'Retains current state image_speed; nominal walking at 3 px/step',states:walkStates,estimated:true});
define('sWhoaLeft',0.6,true,'scripts/characterSprite.gml:137–140');
define('sPKissL sPKissR sDamselKissL sDamselKissR',0.5,false,'objects/oDamselKiss.gml:5,20–26; objects/oDamsel.gml:8,222–231,457–464');
define('sSnakeWalkL',0.4,true,'objects/oSnake.gml:8,115–126',{states:[{name:'stationary',rate:0.2}]});
define('sBatLeft',0.5,true,'objects/oBat.gml:5,111–113; objects/oSprite.gml:5; objects/oTransition.gml:207',{states:[{name:'transition',rate:0,loop:false}]});
define('sBatRight',0.5,true,'objects/oBat.gml:5,111–113');
define('sSpider',0.4,true,'objects/oSpider.gml:13,145; objects/oSprite.gml:5; objects/oTransition.gml:219',{states:[{name:'transition',rate:0,loop:false}]});
define('sSpiderFlip',0.4,false,'objects/oSpider.gml:1,13,145');
define('sCavemanRunLeft sCavemanHeldL',0.5,true,'objects/oCaveman.gml:8,164,239–245,264,283,307',{states:[{name:'attack',rate:1}]});
define('sCavemanStunL',0.5,true,'objects/oCaveman.gml:175,264,283,307; objects/oEnemy.gml:154',{states:[{name:'retainedAttackSpeed',rate:1}]});
define('sScarab',0.5,true,'objects/oScarab.gml:5');
define('sSkeletonWalkLeft',0.5,true,'objects/oSkeleton.gml:8,130');
define('sSkeletonCreateL sSkeletonCreateR',1,false,'objects/oFakeBones.gml:25–33; objects/oSkeleton.gml:1,8,130',{rule:'Fake bones have no explicit speed (GameMaker default assumed 1); live skeleton create sprite starts at .5',estimated:true,states:[{name:'liveSkeleton',rate:0.5}]});
define('sBone',0.3,true,'objects/oBone.gml:5,17–22');
define('sBombArmed',0.2,true,'objects/oPlayer1.gml:1412–1417; objects/oBomb.gml:29–30; objects/oExplosion.gml:51–52',{states:[{name:'fuseUrgent',rate:1}]});
define('sBombArrowRight sBombArrowLeft',1,true,'objects/oPlayer1.gml:106–111; scripts/characterDrawEvent.gml:33–46; scripts/scrFireBow.gml:56',{rule:'Held arrow toggles once per step; flying arrow uses assumed default 1',estimated:true});
define('sBloodTrail',0.8,false,'objects/oBloodTrail.gml:5,7–8');
define('sBlood',0.3,true,'objects/oBlood.gml:5,33');
define('sBloodSpark',0.5,false,'objects/oBloodSpark.gml:7,12–13');
define('sSmokePuff sPoof',0.4,false,'objects/oSmokePuff.gml:7,19–20; objects/oPoof.gml:7,13–14');
define('sShopRunLeft sShopHeldL',0.5,true,'objects/oShopkeeper.gml:8,294,356,394,592–598',{states:[{name:'attack',rate:1}]});
define('sShopStunL',0.5,true,'objects/oShopkeeper.gml:502,678',{states:[{name:'retainedAttackSpeed',rate:1}]});
define('sShopThrowL',1,false,'objects/oShopkeeper.gml:394,708–717,741–744',{states:[{name:'fromWalk',rate:0.5}]});
define('sDamselYellL sDamselYellR',0.5,false,'objects/oDamsel.gml:8,246–267,452–456',{states:[{name:'afterRunning',rate:0.8}]});
define('sDamselRunL',0.8,true,'objects/oDamsel.gml:267; objects/oPDummy.gml:16–18',{states:[{name:'transition',rate:1,estimated:true}]});
define('sDamselStunL',0.5,true,'objects/oDamsel.gml:189,314',{states:[{name:'retainedRunSpeed',rate:0.8}]});
define('sDamselExit2',0.5,false,'objects/oDamsel.gml:8,66–77,267,464; objects/oPlayer1.gml:2368',{states:[{name:'afterRunning',rate:0.8}]});
define('sGiantSpiderFlip',0.8,false,'objects/oGiantSpider.gml:1,13,241–244');
define('sGiantSpider sGiantSpiderCrawl',0.4,true,'objects/oGiantSpider.gml:128–135,241–249');
define('sGiantSpiderSquirt',0.4,false,'objects/oGiantSpider.gml:142,244–249');
define('sGhostLeft sGhostRight',0.5,true,'objects/oGhost.gml:5,106–110');
define('sGhostTurnLeft sGhostTurnRight',0.5,false,'objects/oGhost.gml:5,55–59,104–110');
define('sGhostDisappear',0.2,false,'objects/oGhost.gml:96–97,112–114');
define('sExplosion',0.8,false,'objects/oExplosion.gml:5');
define('sBoulderRotateR sBoulderRotateL',1,true,'objects/oBoulder.gml:80–92',{rule:'abs(xVel)/5; nominal 5 px/step, not clamped',states:[{name:'slow',rate:0.2},{name:'medium',rate:0.4},{name:'fast',rate:2}]});
define('sFlameTrail',0.4,false,'objects/oFlameTrail.gml:5,7–8');
define('sBurn',0.4,false,'objects/oBurn.gml:7,17–18; objects/oRopeBurn.gml:6',{states:[{name:'rope',rate:0.8}]});
define('sFlare',0.3,true,'objects/oFlare.gml:5');
define('sFlareSpark',0.4,false,'objects/oFlareSpark.gml:7,17–18');
define('sShotgunBlastLeft sShotgunBlastRight',0.8,false,'objects/oShotgunBlastLeft.gml:4,6–7; objects/oShotgunBlastRight.gml:4,6–7');
define('sSlashRight sSlashLeft',1,false,'objects/oSlash.gml:7,27–28');
define('sMattockHitR sMattockHitL',0.5,false,'objects/oMattockHit.gml:6,27–86');
define('sParaOpen',1,false,'objects/oParachute.gml:3–18; no image_speed assignment',{estimated:true});
define('sCapeLeft sCapeRight sCapeUL sCapeUR',1,true,'objects/oCape.gml:14–52; no image_speed assignment',{estimated:true});
define('sWebCreate',1,false,'objects/oWebBall.gml:30–73; no image_speed assignment',{estimated:true});
define('sBowRight sBowLeft',0,false,'objects/oBow.gml:11,23–30',{rule:'image_speed=0; image_index selected by bowStrength thresholds >2, >6, >=10',states:[{name:'draw1',rate:0,frame:1},{name:'draw2',rate:0,frame:2},{name:'draw3',rate:0,frame:3}]});
define('sDiceRoll',1,true,'objects/oDice.gml:226–246; no dice speed assignment (line 180 applies to Alien Boss)',{estimated:true});
define('sTeleporter',1,true,'objects/oTeleporter.gml:1–end; no image_speed assignment',{estimated:true});
define('sLampItem sLampRedItem',1,true,'objects/oLampItem.gml:1–end; objects/oLampRedItem.gml:1–end; no image_speed assignment',{estimated:true});
define('sFlareCrate',0.2,true,'objects/oFlareCrate.gml:9');
define('sSmallCollect',1,true,'objects/oItem.gml:460–462; objects/oDamsel.gml:477–479',{rule:'Shop price marker explicitly advances cimg 0–9 per draw; unused floating collect object uses 0.4 and expires at 30 steps'});
define('sBombsGet sRopeGet sItemGet',0.8,true,'objects/oItemsGet.gml:7–11; objects/oPlayer1.gml:2296,2312,2328');
define('sSmoochHeart',1,true,'objects/oHeart.gml:4–11; no image_speed assignment',{estimated:true});
define('sScarabDisp',0,false,'objects/oSprite.gml:5; objects/oTransition.gml:97,178');
define('sCaveParticles',0.25,false,'Hand-drawn particles, selected by kind and age in game-draw.fth');
function gcd(a,b){while(b){const r=a%b;a=b;b=r;}return a;}
function stepsFor(count,timing){
  if(!timing.rate)return [[timing.frame??0,2]];
  const scale=1000,rate=Math.round(timing.rate*scale),first=timing.initialRate===undefined?rate:Math.round(timing.initialRate*scale),limit=count*scale;
  if(rate<1||first<1)throw Error('Invalid animation rate');
  const duration=timing.loop?limit/gcd(rate,limit):Infinity,steps=[];
  let pos=0;
  for(let i=0;i<duration&&(timing.loop||pos<limit);i++){
    const index=Math.floor(pos%limit/scale),last=steps.at(-1);
    if(last&&last[0]===index&&last[1]<254)last[1]+=2;else steps.push([index,2]);
    pos+=i===0?first:rate;
  }
  if(steps.length>255)throw Error('Animation exceeds one-byte SANI step count');
  return steps;
}
function timingFor(name,count){
  const config=rules.get(name)??(count===1?{rate:0,loop:false,source:'Single source frame'}:null);
  if(!config)throw Error(`Missing source timing rule for ${name}`);
  const states=[{name:'default',...config},...(config.states||[]).map(state=>({...config,...state}))];
  return states.map(({states,...state})=>({...state,loop:state.rate===0?false:state.loop,steps:stepsFor(count,state)}));
}
module.exports={timingFor,stepsFor};
