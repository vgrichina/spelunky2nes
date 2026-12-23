// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
const {KIND,kinds}=require('../compiler/kinds');
const {STATE,bounds}=require('./world');
const tileSprites={
    brick:'sBrick',border:'sBrick',block:'sBlock',pushBlock:'sBlock',ladder:'sLadder',
    ladderTop:'sLadderTop',spikes:'sSpikes',entrance:'sEntrance',exit:'sExit',web:'sWeb',
    arrowLeft:'sArrowTrapLeft',arrowRight:'sArrowTrapRight',altarLeft:'sAltarLeft',
    altarRight:'sAltarRight',sacAltarLeft:'sSacAltarLeft',sacAltarRight:'sSacAltarRight',
    shopSolid:'sBrickSmooth',shopBrick:'sBrick',shopBlock:'sBlock',shopSmooth:'sBrickSmooth',hardBrick:'sBrick'
};
const heroSprites={
    [STATE.STANDING]:'sStandLeft',[STATE.RUNNING]:'sRunLeft',[STATE.DUCKING]:'sCrawlLeft',
    [STATE.LOOKING_UP]:'sLookLeft',[STATE.CLIMBING]:'sClimbUp',[STATE.JUMPING]:'sJumpLeft',
    [STATE.FALLING]:'sFallLeft',[STATE.HANGING]:'sHangLeft',[STATE.DUCKTOHANG]:'sDuckToHangL'
};
const extraSprites=[
    'sHeart','sBombIcon','sRopeIcon','sAttackLeft','sDuckLeft','sPushLeft','sStunL','sDieL',
    'sWhipLeft','sWhipRight','sWhipPreL','sWhipPreR','sBombArmed','sExplosion','sRopeEnd',
    'sRopeTop','sRope','sChestOpen','sGTHHole','sBoulder','sBoulderRotateL','sBoulderRotateR',
    'sArrowLeft','sArrowRight','sBatHang','sBatLeft','sBatRight','sSpider','sSpiderFlip',
    'sGiantSpider','sGiantSpiderJump','sGiantSpiderCrawl','sGiantSpiderSquirt','sCavemanRunLeft',
    'sCavemanStunL','sCavemanDeadL','sSkeletonCreateL','sSkeletonWalkLeft','sSnakeWalkL',
    'sShopRunLeft','sShopThrowL','sShopStunL','sShopDieL','sShotgunRight','sShotgunLeft',
    'sDamselRunL','sDamselStunL','sDamselDieL','sDamselYellL','sDamselKissL','sDamselExit2',
    'sDamselHoldL','sGhostRight','sGhostLeft','sGhostDisappear','sWebBall','sBullet',
    'sDice1','sDice2','sDice3','sDice4','sDice5','sDice6','sCaveBG',
    'sStickyBombIcon','sCompassDown','sCompassLeft','sCompassRight','sCompassLL','sCompassLR',
    'sCapeRight','sCapeLeft','sCapeUR','sCapeUL','sCapeDR','sCapeDL','sCapeBack',
    'sJetpackRight','sJetpackLeft','sJetpackBack','sParaOpen','sParachute','sRedArrowDown',
    'sKaliHead1','sKaliHead2','sKaliHead3','sChain','sMachetePreL','sMachetePreR',
    'sMattockPreL','sMattockPreR','sMattockHitL','sMattockHitR','sSlashLeft','sSlashRight'
];
const manualSprites={
    pushBlock:'sBlock',ropeThrow:'sRopeEnd',ropeEnd:'sRopeEnd',arrow:'sArrowRight',
    explosion:'sExplosion',bullet:'sBullet',webBall:'sWebBall',ghost:'sGhostRight'
};
function makeView(meta,objectSprites,lookNames,backgrounds,lighting={}){
    const has=name=>!!meta[name];
    function heroImage(h){
        if(h.dead)return 'sDieL';
        if(h.stunned)return 'sStunL';
        if(h.whipping||h.whipTimer)return 'sAttackLeft';
        if(h.state===STATE.DUCKING&&!h.vx)return 'sDuckLeft';
        if(h.pushTimer>20)return 'sPushLeft';
        return heroSprites[h.state]||'sStandLeft';
    }
    function objectImage(o){
        switch(o.type){
        case 'snake':return 'sSnakeWalkL';
        case 'bat':return o.status===0?'sBatHang':o.facing<0?'sBatLeft':'sBatRight';
        case 'spider':return 'sSpider';
        case 'giantSpider':return o.status===3?'sGiantSpiderCrawl':o.status===5?'sGiantSpiderSquirt':
            o.status===1?'sGiantSpiderJump':'sGiantSpider';
        case 'caveman':return o.status===99?'sCavemanDeadL':o.status===98?'sCavemanStunL':o.vx?'sCavemanRunLeft':'sCavemanLeft';
        case 'fakeBones':return o.status===1?'sSkeletonCreateL':'sFakeBonesLeft';
        case 'skeleton':return o.status===0?'sSkeletonCreateL':'sSkeletonWalkLeft';
        case 'shopkeeper':return o.status===99?'sShopDieL':o.status===98?'sShopStunL':
            o.status===3?'sShopThrowL':o.vx?'sShopRunLeft':'sShopLeft';
        case 'damsel':return o.held?'sDamselHoldL':o.status===99?'sDamselDieL':o.status===4?'sDamselExit2':
            o.status===6?'sDamselKissL':o.status===3?'sDamselYellL':o.status===2?'sDamselStunL':
            o.status===1?'sDamselRunL':'sDamselLeft';
        case 'ghost':return o.status===0?'sGhostDisappear':o.facing<0?'sGhostLeft':'sGhostRight';
        case 'arrow':return o.vx<0?'sArrowLeft':'sArrowRight';
        case 'bomb':return o.fuse===undefined?'sBomb':'sBombArmed';
        case 'boulder':return o.vx<0?'sBoulderRotateL':o.vx>0?'sBoulderRotateR':'sBoulder';
        case 'chest':return o.open?'sChestOpen':'sChest';
        case 'giantTikiHead':return o.timer===0?'sGTHHole':'sGiantTikiHead';
        case 'kaliHead':return o.timer===0?'sGTHHole':'sKaliHead'+(o.extra||1);
        case 'dice':return 'sDice'+(o.die||1);
        default:return manualSprites[o.type]||objectSprites[o.type];
        }
    }
    return function view(w,debug=false){
        const ops=[],dx=w.displayX,dy=w.displayY-24;
        const rect=(x,y,width,height,color,stroke=false)=>ops.push({type:'rect',x,y,w:width,h:height,color,stroke});
        const text=(x,y,value,color='#ffffff')=>ops.push({type:'text',x,y,value:String(value),color});
        function sprite(name,x,y,frame=0,flip=false,topLeft=false){
            const m=meta[name];if(!m)return;
            const px=topLeft?x:x-(flip?m.w-m.ox:m.ox),py=topLeft?y:y-m.oy;
            if(px+m.w<=0||px>=256||py+m.h<=0||py>=240)return;
            ops.push({type:'image',key:name+'-'+((frame%m.n+m.n)%m.n),x:px|0,y:py|0,w:m.w,h:m.h,flip});
        }
        rect(0,0,256,240,'#000000');
        ops.push({type:'clip',x:0,y:24,w:256,h:207});
        const bg=backgrounds.bgCave;
        if(bg){
            for(let y=Math.floor((dy+24)/bg.h)*bg.h;y<dy+231;y+=bg.h)
                for(let x=Math.floor(dx/bg.w)*bg.w;x<dx+256;x+=bg.w)
                    ops.push({type:'image',key:'bgCave',x:x-dx,y:y-dy,w:bg.w,h:bg.h});
        }else{
            for(let y=(dy>>5)<<5;y<dy+231;y+=32)for(let x=(dx>>5)<<5;x<dx+256;x+=32)
                sprite('sCaveBG',x-dx,y-dy,0,false,true);
        }
        for(const t of w.tiles){
            if(!backgrounds[t.bg]||t.x+t.w<=dx||t.x>=dx+256||t.y+t.h<=dy+24||t.y>=dy+231)continue;
            ops.push({type:'image',key:t.bg,x:t.x-dx,y:t.y-dy,sx:t.sx,sy:t.sy,w:t.w,h:t.h});
        }
        for(let r=Math.max(0,(dy+24)>>4);r<Math.min(w.rows,((dy+230)>>4)+1);r++){
            for(let c=Math.max(0,dx>>4);c<Math.min(w.cols,((dx+255)>>4)+1);c++){
                const i=r*w.cols+c,k=w.kind[i];if(!k)continue;
                const look=lookNames[w.look[i]],m=meta[look];
                const name=m&&m.w===16&&m.h===16?look:tileSprites[kinds[k]?.name];
                if(name)sprite(name,c*16-dx,r*16-dy,0,false,true);
            }
        }
        for(const o of w.objects){
            if(o.dead||o.type==='arrowTrap'||o.type==='sight')continue;
            if(o.held&&w.hero.whipping&&(o.type==='mattock'||o.type==='machete'))continue;
            if(o.buried&&!w.equipment.spectacles&&!(o.value&&w.equipment.udjatEye))continue;
            const name=objectImage(o);
            const n=meta[name]?.n||1;
            let frame=o.type==='explosion'?o.frame:
                o.type==='bomb'&&o.fuse!==undefined?Math.floor(o.age/(o.fuse<=40?2:5)):
                o.type==='fakeBones'&&o.status===1?Math.floor((20-o.counter)*n/20):
                Math.floor(o.age/3);
            const flip=['snake','caveman','skeleton','shopkeeper','damsel'].includes(o.type)&&o.facing>0;
            sprite(name,o.x-dx,o.y-dy,frame,flip,meta[name]?.ox===0&&meta[name]?.oy===0);
            if(o.type==='ball')for(let i=1;i<=4;i++)sprite('sChain',Math.round(o.x+(w.hero.x-o.x)*i/4)-dx,Math.round(o.y+(w.hero.y-o.y)*i/4)-dy);
            if(o.type==='shopkeeper'&&o.hasGun&&o.status>0&&o.status!==5&&o.status<98)
                sprite(o.facing<0?'sShotgunLeft':'sShotgunRight',o.x+8-dx,o.y+10-dy);
            if(o.cost&&!o.prize&&!o.held)text(o.x-dx-12,o.y-dy-10,'$'+o.cost,'#ffe090');
            if(o.type==='dice'&&w.bet&&!o.rolled)sprite('sRedArrowDown',o.x-dx,o.y-dy-12);
            if(debug){
                const b=bounds(o);
                rect(b.x-dx,b.y-dy,b.w,b.h,o.category==='creature'?'#ff9955':'#79ccff',true);
                text(b.x-dx,b.y-dy-2,o.type+(o.status!==undefined?' '+o.status:''),'#fff1aa');
            }
        }
        const h=w.hero,name=heroImage(h);
        const whip=w.attackType==='whip'&&h.whipTimer,frame=whip?Math.max(0,11-whip):h.whipping?10-h.whipTimer:h.state===STATE.DUCKTOHANG?Math.floor((11-h.duckFrames)*0.8):
            Math.floor(w.time*(h.state===STATE.RUNNING?Math.max(0.2,Math.abs(h.vx)/256*0.1):0.4));
        if(w.equipment.capePickup){
            const cape=h.state===STATE.CLIMBING?'sCapeBack':h.facing>0?
                h.capeOpen?'sCapeUR':h.vx?'sCapeRight':'sCapeDR':
                h.capeOpen?'sCapeUL':h.vx?'sCapeLeft':'sCapeDL';
            sprite(cape,h.x-h.facing*4-dx,h.y-2-dy);
        }
        if(w.equipment.jetpack)sprite(h.state===STATE.CLIMBING?'sJetpackBack':h.facing>0?'sJetpackRight':'sJetpackLeft',h.x-dx,h.y-dy);
        if(h.parachuteOpen)sprite('sParachute',h.x-8-dx,h.y-16-dy,0,false,true);
        if(!(h.invincible&1)||debug)sprite(name,h.x-dx,h.y-dy,frame,h.facing>0);
        if(whip){
            const rear=whip>8,side=whip<12&&whip!==8?w.whipSide:0;
            if(side)sprite(rear?'sWhipPre'+(side<0?'R':'L'):'sWhip'+(side>0?'Right':'Left'),h.x+side*16-dx,h.y-dy);
        }else if(h.whipping){
            const side=frame<2?-h.facing:frame>4?h.facing:0;
            if(side){
                const rear=h.facing>0?'R':'L',front=side>0?'R':'L';
                const weapon=w.attackType==='mattock'?(frame<2?'sMattockPre'+rear:'sMattockHit'+front):
                    frame<2?'sMachetePre'+rear:side>0?'sSlashRight':'sSlashLeft';
                sprite(weapon,h.x+side*16-dx,h.y-dy);
            }
        }
        if(debug){
            const b=bounds(h);
            rect(b.x-dx,b.y-dy,b.w,b.h,'#66ff99',true);
            text(b.x-dx,b.y-dy-2,'H '+h.state,'#66ff99');
        }
        if(w.flags.dark&&!debug){
            // Same world-cell centres and three additional light sources as the NES light test.
            const hb=bounds(h),sources=[];
            for(const o of w.objects){
                const rule=lighting['o'+o.type[0].toUpperCase()+o.type.slice(1)];
                if(!o.dead&&!o.buried&&rule){
                    const b=bounds(o),distance=Math.hypot(Math.max(0,b.x-hb.x-hb.w+1,hb.x-b.x-b.w+1),Math.max(0,b.y-hb.y-hb.h+1,hb.y-b.y-b.h+1));
                    sources.push({x:o.x+rule.dx,y:o.y+rule.dy,radius:rule.radius,distance:rule.distancePenalty===null?Infinity:distance+rule.distancePenalty});
                }
            }
            sources.sort((a,b)=>(a.x-h.x)**2+(a.y-h.y)**2-(b.x-h.x)**2-(b.y-h.y)**2);
            const distance=Math.min(160,...sources.map(s=>s.distance));
            const radius=w.equipment.crown?96:w.time===0?32:96-64*Math.min(0.9,distance/160);
            const circles=[{x:h.x,y:h.y,radius},...sources.slice(0,3)];
            for(let y=(w.displayY>>3)<<3;y<w.displayY+207;y+=8)for(let x=(dx>>3)<<3;x<dx+256;x+=8){
                if(!circles.some(s=>(x+4-s.x)**2+(y+4-s.y)**2<=s.radius**2))rect(x-dx,y-dy,8,8,'#000000');
            }
        }
        if(w.equipment.compass&&w.exit){
            const x=w.exit.x-dx,y=w.exit.y-dy;
            if(y>=231)sprite(x<0?'sCompassLL':x>=240?'sCompassLR':'sCompassDown',Math.max(0,Math.min(240,x)),214,0,false,true);
            else if(x<0||x>=240)sprite(x<0?'sCompassLeft':'sCompassRight',x<0?0:240,Math.max(24,y),0,false,true);
        }
        if(w.messageTimer>0){rect(4,215,248,15,'#161118');text(8,226,w.message,'#ffe090');}
        ops.push({type:'unclip'});
        sprite('sHeart',6,8,0,false,true);text(24,20,Math.max(0,h.hp));
        sprite(w.equipment.paste?'sStickyBombIcon':'sBombIcon',44,8,0,false,true);text(63,20,w.bombs,w.mode===1?'#ffd45f':'#ffffff');
        sprite('sRopeIcon',83,8,0,false,true);text(102,20,w.ropes,w.mode===2?'#ffd45f':'#ffffff');
        text(122,20,'$'+w.money,'#ffe090');text(225,20,'L'+w.level);
        if(w.pendingMoney)text(122,9,'+'+w.pendingMoney,'#ffe090');
        if(w.ghostWarning)text(176,20,'GHOST','#ff9980');
        if(w.paused||w.exited||h.dead){
            rect(35,105,186,28,'#161118');
            text(58,122,w.exited?'EXIT REACHED':h.dead?'GAME OVER':'PAUSED','#ffe090');
            if(w.exited||h.dead)text(44,131,'$'+w.score.money+'  K '+w.score.kills+'  Saved '+w.score.damsels);
        }
        return ops;
    };
}
module.exports={makeView,tileSprites,heroSprites,extraSprites,manualSprites};
