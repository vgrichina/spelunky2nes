// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// The frame of the lock-step tests of the areas after the jungle: a puppet hero, many seeds, blows of all sorts,
// ours and the original's text compared after every step. Used by area-ice-test.js and those that follow.
'use strict';
const kit=require('./area-kit'),H=require('./hero');
const {createPair,basics,rng}=kit,F=v=>Math.round(v*256);
// He comes near, jumps on it, ducks, runs away; walls do not matter to him.
function puppet(roll){
    let x=40,y=40,mode=0,left=0,vx=0,vy=0,state=10,facing=1,fall=0,inv=0;
    return (e,vx_,vy_)=>{
        if(left--<=0){
            mode=roll(8);left=10+roll(50);
            if(mode<5){x=e.x+roll(180)-82;y=e.y+roll(100)-70;}
            if(mode===2){x=e.x+roll(24)-4;y=e.y-30-roll(20);vy=F(1+roll(4));vx=0;}
            if(mode===3){x=e.x+roll(20)-2;y=e.y+roll(16);}
            vx=mode===2?0:F(roll(9)-4)/2;if(mode!==2)vy=mode===1?F(roll(5)-2):0;
            state=mode===2?(roll(3)?16:15):mode===1?15:[10,11,12,13,14][roll(5)];facing=roll(2)?1:-1;fall=mode===2?roll(40):0;
        }
        x+=vx>>8;y+=vy>>8;x=Math.max(vx_+40,Math.min(vx_+280,x));y=Math.max(vy_+40,Math.min(vy_+200,y));
        if(inv>0)inv--;if(roll(12)===0)inv=roll(3)?0:roll(20);
        const dead=roll(200)===0;
        return {x,y,vx,vy,state,facing,hp:dead?0:4,dead,stunned:roll(40)===0,stunTimer:0,invincible:inv,swimming:false,hidden:false,fallTimer:fall,bounced:false};
    };
}
// area: the module; key: letters to kinds; level(seed): rows; solid: letters nobody stands in.
function frame({area,key,level,solid='#',nr=5}){
    const [,,only='',count='60',first='1']=process.argv,firstSeed=Number(first),last=firstSeed+Number(count);
    const self={only,failed:0,steps:0,struck:{},counts:{}};
    const free=(rows,x,y,w,h)=>{for(let r=y>>4;r<=(y+h-1)>>4;r++)for(let c=x>>4;c<=(x+w-1)>>4;c++)if(('B'+solid).includes(rows[r]?.[c]??'B'))return false;return true;};
    // A dead one that stays is taken away after 60 steps. o.at, o.ok, o.wide, o.tall: where; o.make: fields of both; o.more: company; o.each: before a step; o.after: judge the differences.
    self.lockstep=(name,type,o={})=>{
        if(!name.includes(only))return;
        const began=process.hrtime.bigint(),states=new Set();let n=0,ends=0,rolls=0;
        seeds:for(let s=firstSeed;s<last;s++){
            const rows=(o.rows||level)(s,o.level),roll=rng(s*131+11,2),globals=o.globals?.(roll)||{};
            const p=createPair({area,seed:s,level:nr,rows,key,globals,...(o.pair||{}),hide:{bomb:1,...o.pair?.hide}}),move=puppet(roll);
            p.view(16*roll(6),roll(5)*16);
            o.start?.(p,s,rows);const base=new Set(p.o.R.list),mine=new Set(p.w.objects);let e=null,still=0;
            for(let t=0;t<(o.time||500);t++){
                if(!e||e.dead||still>60){
                    still=0;
                    if(e)ends++;
                    p.pairs.length=0;p.w.map.blocks=p.w.map.blocks.filter(b=>mine.has(b));p.w.objects.splice(0,p.w.objects.length,...p.w.objects.filter(i=>mine.has(i)));
                    for(const i of p.o.R.list)if(!base.has(i))i.gone=true;
                    p.o.R.list=p.o.R.list.filter(i=>!i.gone);p.o.refresh();p.o.wear(p.o.hero,'sStandLeft');
                    let x,y,tries=0;do{x=16+roll(380);y=16+roll(260);if(o.at)[x,y]=o.at(rows,roll,x,y);}while((!free(rows,x+2-(o.left||0),y-(o.up||0),o.wide||12,o.tall||16)||o.ok&&!o.ok(rows,x,y))&&++tries<4000);
                    e=p.add(type,x,y,...(o.make?.(roll)||[{}]));
                    if(e.category==='solid'&&!p.w.map.blocks.includes(e))p.w.map.blocks.push(e);
                    o.more?.(p,e,roll,rows);
                }
                p.hero((o.hero||move)(e,p.w.viewX,p.w.viewY,roll));
                if(o.follow!==false)follow(p,e);
                o.each?.(p,e,roll,t);
                let bad;try{bad=p.step(o.compare||basics);}catch(x){bad=[String(x.stack).split('\n').slice(0,5).join(' | ')];}
                n++;rolls+=p.ours.length;states.add(e.status);if(e.status===99)still++;
                if(o.after)bad=o.after(p,e,bad)||null;
                if(bad){
                    self.failed++;console.log(`FAIL ${name} seed ${s} step ${t}: ${bad.slice(0,8).join('; ')}`);
                    if(process.env.SHOW)console.log('ours: '+JSON.stringify(e)+'\ntheirs: '+JSON.stringify(Object.fromEntries(Object.entries(p.pairs[0][1]).filter(([k])=>!/^alarm/.test(k))))+'\nall ours: '+JSON.stringify(p.w.objects.map(i=>[i.type,i.x,i.y,i.status]))+'\nall theirs: '+JSON.stringify(p.o.R.list.map(i=>[i.object,i.x,i.y,i.status]))+'\nhero: '+JSON.stringify([p.w.hero.x,p.w.hero.y,p.w.hero.vx,p.w.hero.vy,p.w.hero.state,p.w.hero.hp])+' view '+p.w.viewX+','+p.w.viewY+'\n'+rows.join('\n')+'\n',p.o.rolls);
                    break seeds;
                }
            }
        }
        self.steps+=n;const ms=Number(process.hrtime.bigint()-began)/1e6;
        console.log(`${name}: ${n} steps, ${ends} ended, ${rolls} rolls, states ${[...states].sort((a,b)=>a-b).join(' ')}, ${Math.round(ms)} ms`);
    };
    // The original wakes and stops things up to 96 pixels away in its own ways: the view stays with the creature.
    const follow=(p,e)=>{if(p.w.viewY>e.y-30||p.w.viewY+190<e.y||p.w.viewX>e.x-30||p.w.viewX+280<e.x)p.view(Math.max(0,Math.min(96,e.x-160)),Math.max(0,Math.min(80,e.y-120)));};
    // The original's own events: of the creature under the whip, of the bullet, of the item, of the blast.
    self.blows=(p,e,roll)=>{
        if(roll(25))return;
        const kind=['whip','machete','bullet','item','bomb','item','whip','pre'][roll(8)],side=roll(2)?1:-1,speed=(3+roll(6))*side,arrow=roll(2)===1,{o,w}=p,twin=p.pairs[0][1];
        if(kind==='bomb'&&roll(4))return;
        p.blow=()=>{
            if(e.dead||twin.gone||e.held)return;
            const [bx,by,bw,bh]=area.specs[e.type][6][e.pic],x=e.x+bx+(bw>>1),y=e.y+by+(bh>>1);
            if(kind==='item'&&(!e.active||y>=w.viewY+236||y<=w.viewY+4||x<=w.viewX+12||x>=w.viewX+308||w.map.hit(x-14,y-8,29,17)||w.hasLava&&area.inLava(w,x-14,y-8,29,17)||Math.abs(w.hero.x-x)<24))return;
            o.R.quiet=kind!=='bomb'||e.type!=='magmaMan';self.struck[kind]=(self.struck[kind]||0)+1;
            if(kind==='whip'||kind==='machete'||kind==='pre'){
                const n=kind==='machete'?2:1,yy=e.y+roll(24),q=o.put(kind==='pre'?'oWhipPre':'oWhip',x-8*side,yy,{damage:n,type:kind==='machete'?'Machete':'Whip',puncture:kind==='machete'?1:0});
                w.hero.y=o.hero.y=yy;w.back=kind==='pre';
                if(kind==='pre'){const ev=o.event(twin.object,'4_596')?'4_596':null;if(ev){o.fire(twin,ev,q);area.hit(e,w,n,'whip',q.x);}}
                else{o.fire(twin,'4_576',q);area.hit(e,w,n,kind,e.type==='yeti'?w.hero.x:q.x);}
                w.back=false;q.gone=true;
            }else if(kind==='bullet'){
                const q=o.put('oBullet',x,y,{xVel:speed,yVel:0});q.safe=0;o.fire(q,'4_358',twin);q.gone=true;area.hit(e,w,4,'bullet',x,{vx:F(speed)});
            }else if(kind==='item'){
                const q=o.put(arrow?'oArrow':'oRock',x-speed,y,{xVel:speed,yVel:0});q.safe=0;q.held=0;o.R.quiet=e.type!=='ufo';o.fire(q,'3_0');q.gone=true;area.hit(e,w,1,'projectile',x,{type:arrow?'arrow':'rock',vx:F(speed)});
            }else{
                const q=o.put('oExplosion',x-10*side,y);o.fire(q,'4_358',twin);q.gone=true;area.hit(e,w,30,'bomb',x-10*side);
                twin.xVel=e.vx/256;                 // 4, 5 or 6 pixels a step: we take 5
            }
            o.R.quiet=false;o.refresh();
        };
    };
    self.end=()=>{console.log('blows: '+JSON.stringify(self.struck)+', counted: '+JSON.stringify(self.counts));if(self.failed){console.log(self.failed+' failed');process.exitCode=1;}else console.log(self.steps+' steps equal');};
    return self;
}
module.exports={frame,puppet,basics,rng,F,H};
