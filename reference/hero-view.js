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
    'sDice1','sDice2','sDice3','sDice4','sDice5','sDice6','sCaveBG'
];
const manualSprites={
    pushBlock:'sBlock',ropeThrow:'sRopeEnd',ropeEnd:'sRopeEnd',arrow:'sArrowRight',
    explosion:'sExplosion',bullet:'sBullet',webBall:'sWebBall',ghost:'sGhostRight'
};
function makeView(meta,objectSprites,lookNames,backgrounds){
    const has=name=>!!meta[name];
    function heroImage(h){
        if(h.dead)return 'sDieL';
        if(h.stunned)return 'sStunL';
        if(h.whipping)return 'sAttackLeft';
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
            const name=objectImage(o);
            const n=meta[name]?.n||1;
            let frame=o.type==='explosion'?o.frame:
                o.type==='bomb'&&o.fuse!==undefined?Math.floor(o.age/(o.fuse<=40?2:5)):
                o.type==='fakeBones'&&o.status===1?Math.floor((20-o.counter)*n/20):
                Math.floor(o.age/3);
            const flip=['snake','caveman','skeleton','shopkeeper','damsel'].includes(o.type)&&o.facing>0;
            sprite(name,o.x-dx,o.y-dy,frame,flip,meta[name]?.ox===0&&meta[name]?.oy===0);
            if(o.type==='shopkeeper'&&o.hasGun&&o.status>0&&o.status!==5&&o.status<98)
                sprite(o.facing<0?'sShotgunLeft':'sShotgunRight',o.x+8-dx,o.y+10-dy);
            if(debug){
                const b=bounds(o);
                rect(b.x-dx,b.y-dy,b.w,b.h,o.category==='creature'?'#ff9955':'#79ccff',true);
                text(b.x-dx,b.y-dy-2,o.type+(o.status!==undefined?' '+o.status:''),'#fff1aa');
            }
        }
        const h=w.hero,name=heroImage(h);
        const frame=h.whipping?11-h.whipTimer:h.state===STATE.DUCKTOHANG?Math.floor((12-h.duckFrames)*0.8):
            Math.floor(w.time*(h.state===STATE.RUNNING?Math.max(0.2,Math.abs(h.vx)/256*0.1):0.4));
        if(!h.invincible||w.time%4<2||debug)sprite(name,h.x-dx,h.y-dy,frame,h.facing>0);
        if(h.whipping){
            const side=frame<2?-h.facing:frame>4?h.facing:0;
            if(side)sprite(frame<2?(h.facing>0?'sWhipPreR':'sWhipPreL'):
                (side>0?'sWhipRight':'sWhipLeft'),h.x+side*16-dx,h.y-dy);
        }
        if(debug){
            const b=bounds(h);
            rect(b.x-dx,b.y-dy,b.w,b.h,'#66ff99',true);
            text(b.x-dx,b.y-dy-2,'H '+h.state,'#66ff99');
        }
        if(w.flags.dark&&!debug){
            // NES-cell light boundary, centred on the player.
            for(let y=24;y<231;y+=8)for(let x=0;x<256;x+=8){
                const xx=x+4+dx-h.x,yy=y+4+dy-h.y;
                if(xx*xx+yy*yy>48*48)rect(x,y,8,8,'#000000');
            }
        }
        ops.push({type:'unclip'});
        sprite('sHeart',6,8,0,false,true);text(24,20,Math.max(0,h.hp));
        sprite('sBombIcon',44,8,0,false,true);text(63,20,w.bombs,w.mode===1?'#ffd45f':'#ffffff');
        sprite('sRopeIcon',83,8,0,false,true);text(102,20,w.ropes,w.mode===2?'#ffd45f':'#ffffff');
        text(122,20,'$'+w.money,'#ffe090');text(225,20,'L'+w.level);
        if(w.ghostWarning)text(176,20,'GHOST','#ff9980');
        if(w.paused||w.exited||h.dead){
            rect(35,105,186,28,'#161118');
            text(58,122,w.exited?'EXIT REACHED':h.dead?'GAME OVER':'PAUSED','#ffe090');
        }
        return ops;
    };
}
module.exports={makeView,tileSprites,heroSprites,extraSprites,manualSprites};
