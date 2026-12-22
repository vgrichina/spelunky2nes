'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { cueNames } = require('./sound-catalog');
const { HZ, VRUN, BRUN } = require('./sound-render');
const BANK = 8192;

// Table for the dedicated upper half of the effect bank. Half-semitone fractions
// are unnecessary: encoded bend steps are sixteenths of a semitone.
function periodTable() {
  const table = Buffer.alloc(4096);
  for (let i=0;i<2048;i++) {
    const freq = 440 * 2 ** ((16 + i / 16 - 69) / 12);
    table.writeUInt16LE(Math.max(0, Math.min(2047, Math.round(HZ / 16 / freq) - 1)), i*2);
  }
  return table;
}

// Original diagnostic scale, no game music. All rows cross a loop boundary and
// also make simultaneous one-frame transitions to stress the worst case.
function testSong() {
  const durations = [1,1,2,4,8,8,8,8,8,8,8];
  const header = Buffer.alloc(78), rows=[];
  header[0]=36; header[1]=32; header.writeUInt16LE(64,2); header.writeUInt16LE(16,4);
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
  return Buffer.concat([header,...rows]);
}
function validateSong(bin, name) {
  if(bin.length<78||bin.length>BANK)throw Error(`${name}: song does not fit one bank`);
  const frames=bin.readUInt16LE(2), loop=bin.readUInt16LE(4);
  if(!frames||loop>=frames)throw Error(`${name}: invalid frame count or loop`);
  for(let row=0;row<12;row++) {
    const h=6+row*6,start=bin.readUInt16LE(h),loopAt=bin.readUInt16LE(h+2),end=bin.readUInt16LE(h+4);
    if(start<78||start>loopAt||loopAt>=end||end>bin.length)throw Error(`${name}: invalid row ${row} bounds`);
    let time=0,seenLoop=false;
    for(let p=start;p<end;) {
      if(p===loopAt)seenLoop=time===loop;
      const kind=row%3;
      const value=bin[p++];
      if(kind===0&&p>=end)throw Error(`${name}: incomplete pitch step`);
      const length=kind===0?(p++,value):kind===1?VRUN[value>>4]:BRUN[value>>5];
      if(!length)throw Error(`${name}: zero duration`);
      time+=length;
    }
    if(time!==frames||!seenLoop)throw Error(`${name}: row ${row} does not share the loop and end frame`);
  }
}
function buildBanks(effectsPath, out, songDir) {
  const effects=fs.readFileSync(effectsPath);
  if(effects.length>4096)throw Error('Effect bank exceeds first 4096 bytes (period table begins at D000)');
  const scale=testSong(), songs=[{name:'scale', bank:5, bytes:scale}];validateSong(scale,'test scale');
  for(const [i,name] of ['cave','title'].entries()) {
    const file=path.join(songDir,name+'.bin');
    if(!fs.existsSync(file))continue;
    const data=fs.readFileSync(file);validateSong(data,name);songs.push({name,bank:6+i,bytes:data});
  }
  const data=Buffer.alloc(BANK*(songs.at(-1).bank-2));
  data[0]=0x5a;data[1]=effects[0];
  for(let i=0;i<effects[0];i++)data.write((cueNames[i]??`EFFECT ${i+1}`).toUpperCase().padEnd(16,' ').slice(0,16),16+i*16,'ascii');
  effects.copy(data,BANK);periodTable().copy(data,BANK+4096);
  for(const song of songs)song.bytes.copy(data,(song.bank-3)*BANK);
  fs.writeFileSync(path.join(out,'sound-data.bin'),data);
  fs.writeFileSync(path.join(out,'scale.bin'),scale);
  fs.writeFileSync(path.join(out,'sound-banks.json'),JSON.stringify(songs.map(({ name,bank,bytes })=>({name,bank,length:bytes.length})),null,2)+'\n');
  console.log(`Bank 4: ${effects.length} effect bytes + 4096 timer-table bytes; ${songs.length} song bank(s); test scale ${scale.length} bytes`);
}
if(require.main===module){const [effects,out,songDir]=process.argv.slice(2);if(!effects||!out||!songDir)throw Error('Usage: node compiler/sound-bank.js <effects.bin> <outdir> <songdir>');buildBanks(effects,out,songDir);}
module.exports={periodTable,testSong,validateSong,VRUN,BRUN};
