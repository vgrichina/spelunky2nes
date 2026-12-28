// The page on a phone held sideways, in a real headless Chrome: the plate and its sheet, the hint, the swipe that takes an iPhone's
// bars away, and the lock after it. Safari itself is not here: its bars are played by changing the height of the window.
// node player/test/page-sideways.js [page.html]      CHROME=path of the browser
'use strict';
const {spawn}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const file=path.resolve(process.argv[2]??path.join(__dirname,'../../build/mines.html'));
async function launch(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'page-sideways-'));
 const p=spawn(process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--remote-debugging-port=0','--user-data-dir='+dir,'--no-first-run','--mute-audio','--disable-background-networking','--hide-scrollbars','about:blank'],{stdio:['ignore','ignore','pipe']});
 const url=await new Promise((ok,no)=>{let b='';p.stderr.on('data',d=>{b+=d;const m=/ws:\/\/\S+/.exec(b);if(m)ok(m[0]);});p.on('exit',()=>no(Error(b)));});
 const ws=new WebSocket(url);await new Promise(r=>ws.onopen=r);let id=0;const wait=new Map();
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const [ok,no]=wait.get(m.id);wait.delete(m.id);m.error?no(Error(JSON.stringify(m.error))):ok(m.result);}else if(m.method==='Runtime.exceptionThrown')console.log('PAGE ERROR',m.params.exceptionDetails.exception?.description);};
 const send=(method,params={},sessionId)=>new Promise((ok,no)=>{wait.set(++id,[ok,no]);ws.send(JSON.stringify({id,method,params,sessionId}));});
 return {async page(){const {targetId}=await send('Target.createTarget',{url:'about:blank'});const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
   const s=(m,q)=>send(m,q,sessionId);await s('Page.enable');await s('Runtime.enable');
   const o={s,js:async(x)=>{const r=await s('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description);return r.result.value;},
    size:(w,h,dpr=1,touch=true)=>s('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:dpr,mobile:touch,screenWidth:w,screenHeight:h,screenOrientation:w>h?{type:'landscapePrimary',angle:90}:{type:'portraitPrimary',angle:0}}),
    touch:on=>s('Emulation.setTouchEmulationEnabled',{enabled:on,maxTouchPoints:on?5:1}),
    notch:(t,r,b,l)=>s('Emulation.setSafeAreaInsetsOverride',{insets:{top:t,topMax:t,right:r,rightMax:r,bottom:b,bottomMax:b,left:l,leftMax:l}}),
    go:async f=>{await s('Page.navigate',{url:'file://'+f});for(;;){await new Promise(r=>setTimeout(r,150));if(await o.js("document.readyState==='complete'&&typeof fit==='function'"))break;}},
    shot:async f=>fs.writeFileSync(f,Buffer.from((await s('Page.captureScreenshot',{format:'png'})).data,'base64')),
    settle:()=>o.js("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(r,60))))")};
   return o;},
  close(){return new Promise(r=>{p.on('exit',()=>{fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:200});r();});send('Browser.close').catch(()=>{});});}};
};
// A stand-in for an iPhone: no element full screen, navigator.standalone, and a largest height (100lvh) that differs from the visible one
const iphone=async(b,{alone=false,safari=true}={})=>{const p=await b.page();
 await p.s('Page.addScriptToEvaluateOnNewDocument',{source:`delete Element.prototype.requestFullscreen;delete Element.prototype.webkitRequestFullscreen;${safari?`Object.defineProperty(navigator,'standalone',{value:${alone}});`:''}window.errs=[];addEventListener('error',e=>errs.push(e.message));`});
 await p.touch(true);
 p.full=async h=>p.js(`(()=>{let s=document.getElementById('sim');if(!s){s=document.createElement('style');s.id='sim';document.head.append(s)}s.textContent='#large{height:${h}px!important}'})()`);
 p.T=(type,pts=[])=>p.s('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],i)=>({x,y,id:i+1}))});
 p.swipe=async(x,y,dy,steps=8,up=true)=>{await p.T('touchStart',[[x,y]]);for(let i=1;i<=steps;i++){await p.T('touchMove',[[x,y+dy*i/steps]]);await new Promise(r=>setTimeout(r,16));}if(up)await p.T('touchEnd');};
 p.tap=async sel=>{const [x,y]=await p.js(`(()=>{const r=document.querySelector('${sel}').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`);await p.T('touchStart',[[x,y]]);await p.T('touchEnd');await p.settle();};
 return p;};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let bad=0,n=0;const ok=(c,...a)=>{n++;if(!c){bad++;console.log('  FAIL',...a);}};
const BOX=`(()=>{const R=e=>{const r=e.getBoundingClientRect();return{l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height}};const o={cls:$('stage').className,y:scrollY,sw:document.documentElement.scrollWidth,pic:R($('tv')),canvas:R(canvas),c:{}};for(const id of ['menu-open','hint','hint-close','dpad','a','b','select','start','levels','record','full','reset'])if($(id).getClientRects().length)o.c[id]=R($(id));return o})()`;
const cross=(a,b)=>Math.max(0,Math.min(a.r,b.r)-Math.max(a.l,b.l))*Math.max(0,Math.min(a.b,b.b)-Math.max(a.t,b.t));
(async()=>{const b=await launch();try{
 const p=await iphone(b);await p.size(844,303,2);await p.go(file);await p.js("nes=null;0");
 const set=async(w,h,full)=>{await p.full(full);await p.size(w,h,2);await p.js("dispatchEvent(new Event('resize'));0");await wait(120);await p.settle();return p.js(BOX);};
 // 1. boxes
 const phones=[[667,375,0],[812,375,50],[844,390,47],[852,393,59],[874,402,62],[932,430,59],[956,440,62]];
 for(const [w,full,side] of phones)for(const h of [250,270,288,303,310,330,full]){
  await p.notch(0,side,side?21:0,side);const m=await set(w,h,full),name=`${w}x${h} of ${full}`,q=m.pic,clear=h===full;
  ok(Math.abs(q.t)<.6&&Math.abs(q.b-h)<.6,name,'the picture does not fill the height',q);
  ok(m.sw<=w,name,'wider than the screen');ok(clear===m.cls.includes('locked'),name,'lock',m.cls);ok(clear===!m.c.hint,name,'hint');
  for(const id of ['levels','record','full','reset'])ok(!m.c[id],name,id,'is outside the sheet');
  for(const id of ['menu-open','hint','hint-close']){const c=m.c[id];if(!c)continue;const over=cross(c,q);ok(over<1,name,id,'over the picture',over.toFixed(0),'px2');ok(c.l>=side&&c.r<=w-side&&c.t>=0,name,id,'in the notch');ok(c.h>=44&&c.w>=44,name,id,'small',c.w,c.h);
   for(const g of ['dpad','a','b','select','start'])ok(cross(c,m.c[g])<1,name,id,'on',g);}
  if(clear)ok(m.c['menu-open'].t>=20,name,'Menu too near the upper edge');
  for(const g of ['dpad','a','b','select','start']){const c=m.c[g];ok(c.l>=side&&c.r<=w-side&&c.t>=0&&c.b<=h-(side?21:0)+.5,name,g,'off the usable screen',c);const over=cross(c,q);if(over>1&&w!==667)ok(false,name,g,'over the picture',over);}
  ok(cross(m.c.dpad,m.c.select)<1&&cross(m.c.a,m.c.start)<1,name,'controls overlap');
  console.log(name,m.cls,'dpad',m.c.dpad.w.toFixed(0),'A',m.c.a.w.toFixed(0),'beside the picture',(q.l-side).toFixed(0),m.c.hint?'hint '+m.c.hint.w.toFixed(0):'','dpad over picture',(100*cross(m.c.dpad,q)/m.c.dpad.w**2).toFixed(0)+'%');
 }
 // 2. where a swipe scrolls, with the bars there
 await p.notch(0,47,21,47);const W=844,H=303,F=390;const y=()=>p.js('scrollY');
 let m=await set(W,H,F);const swipes={picture:[422,200],'leather right of the picture':[620,280],'leather beside the notch':[20,170],'leather at the right edge':[835,150],'below B':[680,298],'between A and B, below A':[790,292],hint:[m.c.hint.l+40,24],'above the left panel':[230,40]};
 for(const [what,[x,y0]] of Object.entries(swipes)){await p.js('scrollTo(0,0)');await p.swipe(x,y0,-Math.min(120,y0-3));await wait(60);const s=await y(),b=(await p.js(BOX)).pic;ok(s>5,'a swipe on',what,'does not scroll',s);ok(Math.abs(b.t)<.6,'the picture moved',b.t);console.log('swipe on',what,'->',s);await wait(100);}
 for(const id of ['dpad','a','b','select','start']){await p.js('scrollTo(0,0)');const c=m.c[id];await p.swipe((c.l+c.r)/2,(c.t+c.b)/2,-40);await wait(60);ok(await y()===0,id,'scrolls');}
 // 3. a swipe takes the bars away while the finger is down; then nothing moves any more
 await p.js('scrollTo(0,0)');await p.swipe(422,280,-200,8,false);const mid=await y();await p.size(W,F,2);await wait(100);m=await p.js(BOX);ok(m.cls.includes('locked')&&!m.c.hint&&Math.abs(m.pic.t)<.6&&Math.abs(m.pic.b-F)<.6,'after the bars left',m);await p.T('touchEnd');await wait(700);const at=await y();console.log('scrolled',mid,'bars gone, rests at',at);
 for(const [x,y0,d] of [[422,300,-250],[422,60,300],[230,200,-150],[20,200,150],[600,380,-200]]){await p.swipe(x,y0,d);await wait(50);ok(await y()===at,'drift',x,y0,d,await y());}
 await wait(600);ok(await y()===at,'drift after rest');
 await p.T('touchStart',[[380,200],[460,200]]);for(let i=1;i<8;i++)await p.T('touchMove',[[380-i*20,200],[460+i*20,200]]);await p.T('touchEnd');for(let i=0;i<2;i++){await p.T('touchStart',[[422,200]]);await p.T('touchEnd');await wait(60);}await wait(500);ok(await p.js('visualViewport.scale')===1,'zoomed');
 // dpad and A together still work while locked
 m=await p.js(BOX);const mid2=i=>[(m.c[i].l+m.c[i].r)/2,(m.c[i].t+m.c[i].b)/2];const [dx,dy]=mid2('dpad');await p.T('touchStart',[[dx+45,dy]]);await p.T('touchStart',[[dx+45,dy],mid2('a')]);ok(await p.js('touched')===(1|128),'run and jump',await p.js('touched'));await p.T('touchEnd');
 // 4. bars back: hint again, unlocked; another swipe works; dismissing; a long way down is brought back
 m=await set(W,H,F);ok(!m.cls.includes('locked')&&m.c.hint,'bars back',m.cls);await p.swipe(422,250,-150);await wait(60);ok(await y()>at,'second swipe');
 await p.tap('#hint-close');m=await p.js(BOX);ok(!m.c.hint,'dismissed');await p.js("dispatchEvent(new Event('resize'));0");ok(!(await p.js(BOX)).c.hint,'stays dismissed');
 await set(W,F,F);m=await set(W,H,F);ok(m.c.hint,'hint after the bars went and came');
 await set(W,F,F);await p.js('scrollTo(0,99999)');await wait(700);m=await p.js(BOX);ok(Math.abs(m.pic.t)<.6&&m.cls.includes('locked'),'momentum past the row',m.y,m.cls,m.pic.t);
 // 5. rotation there and back
 await p.notch(47,0,34,0);await p.full(844);await p.size(390,750,2);await wait(1100);m=await p.js(BOX);ok(!m.cls.includes('glide')&&!m.c.hint&&!m.c['menu-open']&&m.c.levels&&m.c.record&&m.y===0,'upright',m.cls,m.y,Object.keys(m.c));await p.swipe(195,250,-150);await wait(100);ok(await y()>5,'upright scrolls');
 await p.notch(0,47,21,47);m=await set(W,H,F);ok(m.cls.includes('glide')&&m.c.hint&&!m.c.levels&&Math.abs(m.pic.t)<.6,'sideways again',m.cls,m.y);
 // 6. the sheet
 await p.js("start(ROM.name,bundled,ROM.levels);0");await set(W,F,F);await p.js("down.add('KeyX');0");await p.tap('#menu-open');ok(await p.js("$('menu').open&&sheetOpen&&down.size===0&&nes.pad===0"),'sheet opens and releases');
 const made=await p.js("(()=>{window.count=0;const f=nes.frame;nes.frame=()=>{count++;return f.call(nes)};return 0})()");await wait(400);ok(await p.js('count')===0,'the game stops');
 const small=await p.js("[...document.querySelectorAll('#menu button,#menu a,#menu label')].filter(e=>e.getClientRects().length).map(e=>[e.id||e.className,e.getBoundingClientRect().width,e.getBoundingClientRect().height,e.innerText.trim()])");console.log('sheet:',small.map(s=>s[3].replace(/\n.*/s,'')+' '+s[1].toFixed(0)+'x'+s[2].toFixed(0)).join(', '));ok(small.every(s=>s[1]>=44&&s[2]>=44),'small targets',small);
 const note=await p.js("$('menu-note').textContent");console.log(note);ok(/Add to Home Screen/.test(note),'note');
 await p.tap('#menu label');ok(await p.js("$('menu').open&&!$('tv').classList.contains('tv')"),'filter keeps the sheet open');await p.tap('#menu label');
 await p.s('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await p.s('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await wait(200);ok(await p.js("!$('menu').open&&!sheetOpen&&!panel.open&&document.activeElement===canvas"),'Escape closes');await wait(200);ok(await p.js('count')>5,'the game goes on');
 await p.js("$('menu-open').focus();0");for(const t of ['keyDown','keyUp'])await p.s('Input.dispatchKeyEvent',{type:t,key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:t==='keyDown'?'\r':undefined});await wait(150);ok(await p.js("$('menu').open&&document.activeElement.id==='levels'"),'by keyboard');
 await p.tap('#levels');ok(await p.js("panel.open&&!$('menu').open"),'level menu');const body=await p.js("(()=>{const s=$('level-specials');return [s.scrollHeight,s.clientHeight]})()");
 await p.swipe(600,300,-150);await wait(300);console.log('level list scrolls inside:',body.join('/'),await p.js("$('level-specials').scrollTop"));ok(body[0]<=body[1]||await p.js("$('level-specials').scrollTop")>0,'the list scrolls while the page is locked');ok(await p.js("$('stage').className").then(c=>c.includes('locked')),'locked behind');await p.js('closeMenu()');
 // recording: two taps to start, two to stop
 await p.tap('#menu-open');await p.tap('#record');await wait(2600);const rec=await p.js("[$('record').dataset.state,$('menu-rec').hidden,$('menu-time').textContent,$('menu-open').getAttribute('aria-label')]");console.log('plate while recording:',rec.join(' | '));ok(rec[0]==='recording'&&!rec[1]&&/0:0[1-9]/.test(rec[2]),'lamp and time',rec);
 await p.tap('#menu-open');ok(await p.js("document.activeElement.id==='record'"),'Stop has the focus');await p.tap('#record');await wait(1800);ok(await p.js("$('record-preview').open"),'two taps stop it');await p.js("$('record-discard').click()");ok(await p.js("$('menu-rec').hidden"),'lamp off');
 // the rest of the page and back
 await p.tap('#menu-open');await p.tap('#about');await wait(700);m=await p.js(BOX);ok(m.cls.includes('reading')&&!m.cls.includes('locked')&&await p.js("$('links').getBoundingClientRect().top>=-1&&$('links').getBoundingClientRect().bottom<innerHeight"),'about',m.cls);const y1=m.y;await p.swipe(422,250,-200);await wait(300);console.log('page read from',y1,'to',await y(),'of',await p.js('document.documentElement.scrollHeight-innerHeight'));ok(await y()>y1,'page scrolls');ok(await p.js("(()=>{const r=document.querySelector('#notice a').getBoundingClientRect();return r.top<innerHeight})()"),'licence can be reached');
 await p.tap('#back');await wait(700);m=await p.js(BOX);ok(m.cls.includes('locked')&&Math.abs(m.pic.t)<.6,'back',m.cls,m.pic.t);
 await p.js("$('github').focus()");await wait(200);ok((await p.js(BOX)).cls.includes('reading'),'focus on a link below unlocks');await p.js("scrollTo(0,300)");await wait(700);ok((await p.js(BOX)).cls.includes('locked'),'scrolling up to the game ends it');
 ok((await p.js('errs')).length===0,await p.js('errs'));
 // 7. from the Home Screen; and a browser that never has bars
 const h=await iphone(b,{alone:true});await h.size(844,390,2);await h.notch(0,47,21,47);await h.go(file);await h.full(390);await wait(300);m=await h.js(BOX);ok(m.cls.includes('locked')&&!m.c.hint&&Math.abs(m.pic.b-390)<.6,'home screen',m.cls);await h.swipe(422,300,-250);await wait(200);ok(await h.js('scrollY')===0,'home screen scrolls');await h.tap('#menu-open');ok(await h.js("$('menu-note').hidden"),'home screen note');await h.tap('#about');await wait(600);ok(await h.js("$('links').getBoundingClientRect().top<innerHeight&&scrollY>0"),'home screen about');await h.tap('#back');await wait(600);ok(await h.js('scrollY')===0,'home screen back');
 const g=await iphone(b,{safari:false});await g.size(740,340,2);await g.go(file);await wait(300);m=await g.js(BOX);ok(m.cls.includes('locked')&&!m.c.hint,'no bars at all',m.cls);await g.tap('#menu-open');ok(await g.js("$('menu-note').hidden"),'no iPhone note elsewhere');
 // 8. reduced motion
 await p.s('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});ok(await p.js("getComputedStyle(document.querySelector('#hint svg')).animationName")==='none','reduced motion');
 // 9. a device with element full screen keeps it
 const a=await b.page();await a.touch(true);await a.size(800,360,2);await a.go(file);const cl=()=>a.js("$('stage').className");ok(!(await cl()).includes('glide'),'android glides');a.tap=p.tap;const at2=async s=>{const [x,y]=await a.js(`(()=>{const r=document.querySelector('${s}').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`);const T=(t,q)=>a.s('Input.dispatchTouchEvent',{type:t,touchPoints:q});await T('touchStart',[{x,y}]);await T('touchEnd',[]);await wait(500);};
 await at2('#menu-open');await at2('#full');ok(await a.js("!!document.fullscreenElement&&!$('menu').open"),'full screen in two taps');await at2('#menu-open');ok(await a.js("$('menu').open&&$('full').textContent==='Exit full screen'"),'sheet in full screen');await at2('#levels');ok(await a.js("panel.open&&panel.getBoundingClientRect().height>100&&document.elementFromPoint(400,180).closest('#level-panel')!==null"),'level menu in full screen');await a.js('closeMenu()');await at2('#menu-open');await at2('#full');ok(await a.js('!document.fullscreenElement&&scrollY===0'),'out in two taps');
 await at2('#menu-open');await at2('#about');ok(await a.js("$('links').getBoundingClientRect().top<innerHeight"),'android about');
}finally{await b.close();}
console.log(`${n} checks, ${bad} failures`);process.exitCode=bad?1:0;})().catch(e=>{console.error(e);process.exit(1)});
