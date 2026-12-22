#!/usr/bin/env node
// Power/start and soft-reset exercise for the game ROM, with randomized memory
// and mapper state. Use the matching .sym beside the ROM.
const assert=require('node:assert/strict'), fs=require('node:fs');
const createNes=require('../nes');
const file=process.argv[2]||'build/levels/game/game.nes', count=+(process.argv[3]||200), first=+(process.argv[4]||1);
const rom=fs.readFileSync(file), sym=Object.fromEntries(fs.readFileSync(file.replace(/\.nes$/,'.sym'),'utf8').trim().split('\n').map(line=>[line.slice(5),parseInt(line,16)]));
const expectedRegion=process.env.EXPECT_REGION==null?undefined:+process.env.EXPECT_REGION;
const playPictures=expectedRegion?250:300;
function checkRegion(n){if(expectedRegion!=null){assert.ok(sym.REGION,'missing region symbol');assert.equal(n.prgRam[sym.REGION-0x6000],expectedRegion,'detected region');}}
const word=(m,a)=>m[a]|m[a+1]<<8;
function value(n,name){const addr=sym[name];assert(Number.isInteger(addr),name);return addr<0x2000?word(n.ram,addr):word(n.prgRam,addr-0x6000);}
const stats={power:0,reset:0,cpuOnly:0,frames:0,logic:0,loaded:0,phase:[0,0,0],minLogic:Infinity,maxLogic:0};
let n,waiting=false,plays=0;
const audits=[];
const expectFrame=(msg)=>{n.frame();assert.equal(n.warnings.size,0,msg+': '+[...n.warnings].join(', '));};
function title(seed){
  n.pad=0;waiting=false;
  for(let frame=0;!waiting&&frame<500;frame++)expectFrame('title '+seed);
  assert(waiting,'no start screen, seed '+seed+' PC '+n.state.pc.toString(16));
  checkRegion(n);
  // Allow the release edge to reach the menu, then intentionally press START.
  for(let i=0;i<3;i++)expectFrame('title dwell');
  const before=plays;
  if(process.argv.includes('--pads')){
    n.padConnected=false;n.pad=0xff;
    for(let i=0;i<60;i++)expectFrame('unplugged controller');
    assert.equal(plays,before,'unplugged controller must not press START');
    n.padConnected=true;n.pad=0;expectFrame('controller reconnected');
  }
  n.pad=0x10;expectFrame('START');expectFrame('START');n.pad=0;
  for(let frame=0;(plays===before||value(n,'LOADING'))&&frame<500;frame++)expectFrame('load '+seed);
  assert(plays>before&&!value(n,'LOADING'),'no game after START, seed '+seed+' PC '+n.state.pc.toString(16));
  stats.loaded++;
}
function play(seed,frames){
  const before=plays;
  for(let i=0;i<frames;i++){
    n.pad=i%100<45?1:i%100<90?2:0;
    if(i%37>=8&&i%37<17)n.pad|=128;
    if(process.argv.includes('--pads'))n.pad=[3,12,15,0,0x8f][Math.floor(i/30)%5];
    expectFrame('play '+seed+' frame '+i);
  }
  n.pad=0;checkRegion(n);const logic=plays-before;
  assert(logic>Math.floor(frames/10),'game stopped, seed '+seed+' logic '+logic);
  stats.frames+=frames;stats.logic+=logic;stats.minLogic=Math.min(stats.minLogic,logic);stats.maxLogic=Math.max(stats.maxLogic,logic);
}
for(let seed=first;seed<first+count;seed++){
  const phase=(seed-1)%3;stats.phase[phase]++;plays=0;
  const audit=process.argv.includes('--raster')?require('./raster-audit').rasterAudit(sym):null;
  n=createNes(rom,{fast:seed>3,powerOnSeed:Math.imul(seed,0x9e3779b9)>>>0,ppuPhase:phase,watch:[sym['WAIT-START'],sym['PLAY-STEP'],...(audit?.watch||[])],writes:audit?.writes,onWrite(addr,value){audit?.write(n,addr,value);},onExec(pc){
    audit?.exec(n,pc);
    if(pc===sym['WAIT-START']&&n.ram[sym.MAPPER_BANK]===0x95)waiting=true;
    if(pc===sym['PLAY-STEP'])plays++;
  }});
  title(seed);stats.power++;
  play(seed,playPictures);
  if(seed%10===0){
    // Reset with live RAM and cartridge registers, rather than constructing a new console.
    const cpuOnly=seed%20===0;n.reset({cpuOnly});stats.reset++;if(cpuOnly)stats.cpuOnly++;
    title(seed+' reset');play(seed+' reset',playPictures);
  }
  if(audit)audits.push({seed,...audit.summary()});
  if(seed%20===0)console.log('progress',seed,JSON.stringify(stats));
}
console.log('PASS',stats);

if(audits.length)for(const a of audits)console.log('raster audit:',JSON.stringify(a));
