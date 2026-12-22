// Exercise the actual disk HTML bundle without requiring a browser process.
// The mock verifies JS loading, input, renderer calls, recording and replay.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(process.argv[2]||'build/play.html','utf8');
const script=html.match(/<script>([\s\S]+)<\/script>/)[1];
const events={},els={},frames=[],calls={image:0,rect:0,debug:0,text:0};
let pads=[];
class Input {}
class Select {}
class Image {
    set src(value){assert.ok(value.startsWith('data:image/png;base64,'));queueMicrotask(()=>this.onload());}
}
const ctx={save(){},restore(){},beginPath(){},rect(){},clip(){},translate(){},scale(){},
    strokeRect(){calls.debug++;},fillRect(){calls.rect++;},fillText(){calls.text++;},drawImage(){calls.image++;}};
function element(id){
    if(els[id])return els[id];
    const e=Object.assign(id==='seed'||id==='fixture'?new Input():id==='level'?new Select():{},
        {value:id==='seed'||id==='level'?'1':'',checked:false,textContent:'',
            getContext:()=>ctx,focus(){},click(){this.onclick?.();}});
    return els[id]=e;
}
const env=vm.createContext({console,Image,HTMLInputElement:Input,HTMLSelectElement:Select,
    document:{hidden:false,getElementById:element,addEventListener:(key,fn)=>events[key]=fn,
        createElement:()=>({click(){}})},
    window:{addEventListener:(key,fn)=>events[key]=fn},
    navigator:{getGamepads:()=>pads},requestAnimationFrame:fn=>frames.push(fn),
    Blob,URL,setTimeout,Math});
(async()=>{
    new vm.Script(script).runInContext(env);
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(frames.length,1);
    const read=expr=>vm.runInContext(expr,env);
    assert.equal(read('game.world.level'),1);
    let t=100;
    function frame(){frames.shift()(t);t+=1000/30;}
    frame();assert.ok(calls.image>0&&calls.text>0);
    const event=code=>({code,target:{},preventDefault(){},repeat:false});
    events.keydown(event('ArrowRight'));for(let i=0;i<30;i++)frame();events.keyup(event('ArrowRight'));
    assert.ok(read('game.recording().pads.includes(1)'));
    pads=[{buttons:[{pressed:true}],axes:[0,0]}];for(let i=0;i<4;i++)frame();pads=[];
    assert.ok(read('game.recording().pads.includes(128)'));
    events.keydown(event('KeyD'));frame();assert.ok(calls.debug>0);
    const expected=read('checksum(game.world)'),length=read('game.index');
    els.replay.click();for(let i=0;i<length+10;i++)frame();
    assert.ok(read('game.done'));assert.equal(read('checksum(game.world)'),expected);
    assert.ok(els.status.textContent.includes('MATCH'));
    console.log('Disk bundle boot, keyboard, gamepad, debug and replay passed.',{length,checksum:expected,...calls});
})().catch(err=>{console.error(err);process.exitCode=1;});
