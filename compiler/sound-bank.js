'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { cueNames } = require('./sound-catalog');
const { HZ, VRUN, BRUN } = require('./sound-render');
const BANK = 8192;

// Original diagnostic scale, no game music. All rows cross a loop boundary and
// also make simultaneous one-frame transitions to stress the worst case.
function testSong() {
  const durations = [1,1,2,4,8,8,8,8,8,8,8];
  const header = Buffer.alloc(84), rows=[];
  header[0]=36; header[1]=32|128; header.writeUInt16LE(64,2); header.writeUInt16LE(16,4);
  let at=header.length;
  for(let voice=0;voice<4;voice++) {
    const scale = [0,2,4,5,7,9,11,12,11,9,7];
    const start = [24,31,0,36][voice];
    const pitches = scale.map((p,i)=> i===8&&voice===2?63:(start+p)|((voice===2?0:voice+1&3)<<6));
    const volumes = scale.map((_,i)=>i===7&&voice===1?0:(voice===2?9:5+((i+voice)%7)));
    const bends = scale.map((_,i)=>[16,18,14,16,20,16,12,16,16,15,16][i]);
    const encoders=[(n,i)=>[n,pitches[i]],(n,i)=>[volumes[i]|(VRUN.indexOf(n)<<4)],(n,i)=>[bends[i]|(BRUN.indexOf(n)<<5)]];
    for(const [row,encode] of encoders.entries()) {
      const parts=[], startAt=at; let time=0, loopAt;
      for(const [i,n] of durations.entries()) {
        if(time===16)loopAt=at;
        const bytes=encode(n,i); parts.push(...bytes); at+=bytes.length; time+=n;
      }
      if(time!==64||loopAt===undefined)throw Error('Bad test scale duration');
      const h=6+(voice*3+row)*6;header.writeUInt16LE(startAt,h);header.writeUInt16LE(loopAt,h+2);header.writeUInt16LE(at,h+4);rows.push(Buffer.from(parts));
    }
  }
  const drums=[1,2,3,0,1,4,0,3,1,0,2], start=at, parts=[];
  let time=0, loop;
  for(const [i,n] of durations.entries()){
    if(time===16)loop=at;
    parts.push(n,drums[i]);at+=2;time+=n;
  }
  header.writeUInt16LE(start,78);header.writeUInt16LE(loop,80);header.writeUInt16LE(at,82);rows.push(Buffer.from(parts));
  return Buffer.concat([header,...rows]);
}
function validateSong(bin, name) {
  const drums=!!(bin[1]&128), head=drums?84:78;
  if(bin.length<head||bin.length>BANK)throw Error(`${name}: song does not fit one bank`);
  const frames=bin.readUInt16LE(2), loop=bin.readUInt16LE(4);
  if(!frames||loop>=frames)throw Error(`${name}: invalid frame count or loop`);
  for(let row=0;row<(drums?13:12);row++) {
    const h=6+row*6,start=bin.readUInt16LE(h),loopAt=bin.readUInt16LE(h+2),end=bin.readUInt16LE(h+4);
    if(start<head||start>loopAt||loopAt>=end||end>bin.length)throw Error(`${name}: invalid row ${row} bounds`);
    let time=0,seenLoop=false;
    for(let p=start;p<end;) {
      if(p===loopAt)seenLoop=time===loop;
      const kind=row%3;
      const value=bin[p++];
      if(kind===0&&p>=end)throw Error(`${name}: incomplete two-byte step`);
      if(row===12&&bin[p]>4)throw Error(`${name}: invalid drum id`);
      const length=kind===0?(p++,value):kind===1?VRUN[value>>4]:BRUN[value>>5];
      if(!length)throw Error(`${name}: zero duration`);
      time+=length;
    }
    if(time!==frames||!seenLoop)throw Error(`${name}: row ${row} does not share the loop and end frame`);
  }
}
// Convert the twelve source note rows to four hardware-ready voice rows.
// This is lossless at the register level and removes frequency conversion and
// simultaneous pitch/volume/bend parsing from the interrupt's cycle budget.
function packSong(bin) {
  validateSong(bin,'song');
  const count=bin.readUInt16LE(2),loop=bin.readUInt16LE(4),drums=!!(bin[1]&128);
  const header=Buffer.alloc(36),rows=[];header[0]=0x53;header[1]=bin[1];bin.copy(header,2,2,6);
  let offset=header.length;
  function values(row) {
    const h=6+row*6,start=bin.readUInt16LE(h),end=bin.readUInt16LE(h+4),out=[],starts=new Set();
    for(let p=start;p<end;) {
      const kind=row%3,b=bin[p++],n=kind===0?b:kind===1?VRUN[b>>4]:BRUN[b>>5];
      const value=kind===0?bin[p++]:b&(kind===1?15:31);
      starts.add(out.length);for(let i=0;i<n;i++)out.push(value);
    }
    return {out,starts};
  }
  for(let voice=0;voice<4;voice++){
    const pitch=values(voice*3),vol=values(voice*3+1),bend=values(voice*3+2);
    const runs=[];
    for(let f=0;f<count;f++){
      const p=pitch.out[f],v=vol.out[f],on=(p&63)!==63&&v!==0;
      const control=on?0x30|(p&0xc0)|v:0x30;
      const midi=bin[0]+(p&63)+(bend.out[f]-16)/16;
      const t=on?Math.max(0,Math.min(2047,Math.round(HZ/(voice===2?32:16)/(440*2**((midi-69)/12)))-1)):0;
      const trigger=on&&voice===2&&pitch.starts.has(f);
      const last=runs.at(-1);
      if(last&&last.length<255&&f!==loop&&!trigger&&last.control===control&&last.low===(t&255)&&(last.high&7)===(t>>8))last.length++;
      else runs.push({f,length:1,control,low:t&255,high:(t>>8)|(trigger?128:0)});
    }
    const start=offset,loopAt=start+4*runs.findIndex(r=>r.f===loop),bytes=Buffer.from(runs.flatMap(r=>[r.length,r.control,r.low,r.high]));
    offset+=bytes.length;const h=6+voice*6;header.writeUInt16LE(start,h);header.writeUInt16LE(loopAt,h+2);header.writeUInt16LE(offset,h+4);rows.push(bytes);
  }
  if(drums){
    const start=bin.readUInt16LE(78),again=bin.readUInt16LE(80),end=bin.readUInt16LE(82),bytes=bin.subarray(start,end);
    header.writeUInt16LE(offset,30);header.writeUInt16LE(offset+again-start,32);offset+=bytes.length;header.writeUInt16LE(offset,34);rows.push(bytes);
  }
  const packed=Buffer.concat([header,...rows]);
  if(packed.length>BANK)throw Error(`Packed music exceeds 8 KB: ${packed.length}`);
  return packed;
}
function buildBanks(effectsPath, out, songDir, names='cave,title') {
  const effects=fs.readFileSync(effectsPath);
  if(effects.length>BANK)throw Error('Effect data exceeds the 8 KB bank');
  const scale=testSong(), songs=[{name:'scale', bank:5, bytes:scale}];validateSong(scale,'test scale');
  for(const [i,name] of names.split(',').entries()) {
    const file=path.join(songDir,name+'.bin');
    if(!fs.existsSync(file))continue;
    const data=fs.readFileSync(file);validateSong(data,name);songs.push({name,bank:6+i,bytes:data});
  }
  const data=Buffer.alloc(BANK*(songs.at(-1).bank-2));
  data[0]=0x5a;data[1]=effects[0];
  for(let i=0;i<effects[0];i++)data.write((cueNames[i]??`EFFECT ${i+1}`).toUpperCase().padEnd(16,' ').slice(0,16),16+i*16,'ascii');
  effects.copy(data,BANK);
  for(const song of songs){song.packed=packSong(song.bytes);song.packed.copy(data,(song.bank-3)*BANK);fs.writeFileSync(path.join(out,song.name+'-source.bin'),song.bytes);}
  fs.writeFileSync(path.join(out,'sound-data.bin'),data);
  fs.writeFileSync(path.join(out,'scale.bin'),scale);
  fs.writeFileSync(path.join(out,'sound-banks.json'),JSON.stringify(songs.map(({ name,bank,bytes,packed })=>({name,bank,length:bytes.length,packedLength:packed.length})),null,2)+'\n');
  console.log(`Bank 4: ${effects.length} effect bytes; ${songs.length} song bank(s); test scale ${scale.length} bytes`);
}
if(require.main===module){const [effects,out,songDir,names]=process.argv.slice(2);if(!effects||!out||!songDir)throw Error('Usage: node compiler/sound-bank.js <effects.bin> <outdir> <songdir> [songs, as cave,title]');buildBanks(effects,out,songDir,names);}
module.exports={testSong,validateSong,packSong,VRUN,BRUN};
