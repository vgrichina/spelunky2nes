'use strict';
const NesApu = require('../player/apu');
const HZ = 1789772.7272, CYCLES_PER_FRAME = 29780.5, FPS = HZ / CYCLES_PER_FRAME;
const VRUN = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 32, 48, 64, 128];
const BRUN = [1, 2, 3, 4, 8, 16, 48, 128];

function machine(rate) {
  const apu = new NesApu();
  apu.setRate(rate);
  apu.write(0x4015, 0x0f);
  apu.write(0x5015, 3);
  apu.write(0x4001, 8);
  apu.write(0x4005, 8);
  // Settle the DC filter of the idle DAC before recording.
  for (let i = 0; i < 8; i++) { apu.run(Math.round(CYCLES_PER_FRAME)); apu.take(); }
  return apu;
}
function frame(apu, index) {
  apu.run(Math.round((index + 1) * CYCLES_PER_FRAME) - Math.round(index * CYCLES_PER_FRAME));
  return apu.take();
}
function concat(parts) {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let pos = 0;
  for (const p of parts) { out.set(p, pos); pos += p.length; }
  return out;
}
// Register writes for the effect's frames, followed by the first silent frame.
// The high timer write resets pulse phase, so skip it when the byte is unchanged.
function* effectFrames(effect) {
  let lastHigh;
  for (const [duration, control, low, high, noise, period] of effect.steps) {
    const writes = [[0x4000, control], [0x4002, low]];
    if (high !== lastHigh) writes.push([0x4003, high]);
    lastHigh = high;
    writes.push([0x400c, noise], [0x400e, period], [0x400f, period]);
    yield writes;
    for (let i = 1; i < duration; i++) yield [];
  }
  yield [[0x4000, 0x30], [0x400c, 0x30]];
}
function renderEffect(effect, rate = 22050, tail = 3) {
  const apu = machine(rate), parts = [];
  const length = effect.steps.reduce((sum, step) => sum + step[0], 0) + tail;
  let index = 0;
  for (const writes of effectFrames(effect)) {
    for (const [addr, value] of writes) apu.write(addr, value);
    if (index < length) parts.push(frame(apu, index++));
  }
  while (index < length) parts.push(frame(apu, index++));
  return concat(parts);
}
// Reference for the forward 12-row song format. Independent of the 6502
// row pointers and timer table. Pause commands can hold the row state still.
function musicReference(bin) {
  const rows = Array.from({ length: 12 }, (_, i) => {
    const h = 6 + i * 6;
    return { at: bin.readUInt16LE(h), loop: bin.readUInt16LE(h + 2), end: bin.readUInt16LE(h + 4), left: 0, value: 0 };
  });
  const bases = [0x5000, 0x5004, 0x4008, 0x4004];
  const high = Array(4).fill(null);
  let first = true, triangleOn = false;
  const mute = () => {
    triangleOn = false;
    return [[0x5000, 0x30], [0x5004, 0x30], [0x4008, 0x80], [0x4004, 0x30]];
  };
  function next(attenuation = 0) {
    const writes = [];
    if (first) { writes.push([0x4011, bin[1] & 127]); first = false; }
    const changed = rows.map((r, i) => {
      if (r.left > 0) { r.left--; return false; }
      if (r.at === r.end) r.at = r.loop;
      if (i % 3 === 0) { r.left = bin[r.at++]; r.value = bin[r.at++]; }
      else {
        r.value = bin[r.at++];
        r.left = i % 3 === 1 ? VRUN[r.value >> 4] : BRUN[r.value >> 5];
      }
      r.left--;
      return true;
    });
    for (const [i, base] of bases.entries()) {
      const pitch = rows[i * 3].value, volume = (rows[i * 3 + 1].value & 15) - attenuation;
      if ((pitch & 63) === 63 || volume <= 0) {
        writes.push([base, i === 2 ? 0x80 : 0x30]);
        if (i === 2) triangleOn = false;
        continue;
      }
      const midi = bin[0] + (pitch & 63) + ((rows[i * 3 + 2].value & 31) - 16) / 16;
      const period = Math.max(0, Math.min(2047, Math.round(HZ / (i === 2 ? 32 : 16) / (440 * 2 ** ((midi - 69) / 12))) - 1));
      const upper = period >> 8;
      writes.push([base, i === 2 ? 0xff : (pitch & 0xc0) | 0x30 | volume], [base + 2, period & 255]);
      if (upper !== high[i] || (i === 2 && (changed[i * 3] || !triangleOn))) {
        writes.push([base + 3, upper | 8]);
        high[i] = upper;
      }
      if (i === 2) triangleOn = true;
    }
    return writes;
  }
  return { next, mute };
}

// The actual hardware tick spreads odd voices by one frame and suppresses
// equal register writes. Keep the raw reference above for the song compiler.
const DRUMS = [[], [[2,12,12],[2,8,14],[2,4,15]],
  [[1,15,4],[2,10,6],[2,5,8],[2,2,10]], [[1,8,2],[2,4,3],[1,2,4]], [[1,9,4],[2,6,6],[2,3,8],[2,1,10]]];
function musicTickReference(bin, shadow = { control: [0x30,0x30,0x80,0x30], low: [0,0,0,0], high: [-1,-1,-1,-1] }) {
  const hasDrums = !!(bin[1] & 128), bases = [0x5000,0x5004,0x4008,0x4004];
  const rows = Array.from({length:hasDrums?13:12},(_,i)=>{
    const h=6+i*6;
    return {at:bin.readUInt16LE(h),loop:bin.readUInt16LE(h+2),end:bin.readUInt16LE(h+4),left:0,value:0};
  });
  shadow.high.fill(-1);
  let tick=0, noiseBusy=false, drum=null, drumLeft=0, drumIndex=0, previousAttenuation=0;
  function advance(i) {
    const r=rows[i];
    if(r.left>0){r.left--;return false;}
    if(r.at===r.end)r.at=r.loop;
    if(i%3===0){r.left=bin[r.at++];r.value=bin[r.at++];}
    else{const v=bin[r.at++];r.value=v&(i%3===1?15:31);r.left=i%3===1?VRUN[v>>4]:BRUN[v>>5];}
    r.left--;return true;
  }
  function control(writes,i,value) {
    if(shadow.control[i]!==value){shadow.control[i]=value;writes.push([bases[i],value]);}
  }
  function trackEffect(writes) {
    let touched=false;
    for(const [a,v] of writes)if(a===0x400c){touched=true;noiseBusy=(v&31)!==16;}
    return touched;
  }
  function drumTick(out,trigger,touched,attenuation) {
    if(noiseBusy){drum=null;return;}
    if(trigger){drum=DRUMS[trigger];drumIndex=0;drumLeft=0;}
    if(!drum)return;
    if(drumLeft===0){
      if(drumIndex===drum.length){drum=null;out.push([0x400c,0x30]);return;}
      drumLeft=drum[drumIndex][0];touched=true;drumIndex++;
    }
    const [,volume,period]=drum[drumIndex-1],control=0x30|Math.max(0,volume-attenuation);
    if(touched)out.push([0x400c,control],[0x400e,period],[0x400f,period]);
    else if(attenuation!==previousAttenuation)out.push([0x400c,control]);
    drumLeft--;
  }
  function next(attenuation=0,effectWrites=[]) {
    const out=[],touched=trackEffect(effectWrites);
    if(tick===0)out.push([0x4011,bin[1]&127]);
    for(let i=0;i<4;i++) {
      if(tick===0&&(i&1))continue;
      const start=advance(i*3);advance(i*3+1);advance(i*3+2);
      const p=rows[i*3].value,volume=rows[i*3+1].value-attenuation;
      if((p&63)===63||volume<=0){control(out,i,i===2?0x80:0x30);continue;}
      const wasOff=i===2&&shadow.control[i]===0x80;
      control(out,i,i===2?0xff:(p&0xc0)|0x30|volume);
      const midi=bin[0]+(p&63)+(rows[i*3+2].value-16)/16;
      const period=Math.max(0,Math.min(2047,Math.round(HZ/(i===2?32:16)/(440*2**((midi-69)/12)))-1));
      if(shadow.low[i]!== (period&255)){shadow.low[i]=period&255;out.push([bases[i]+2,period&255]);}
      if(shadow.high[i]!==period>>8||(i===2&&(start||wasOff))){shadow.high[i]=period>>8;out.push([bases[i]+3,period>>8|8]);}
    }
    const trigger=hasDrums&&advance(12)?rows[12].value:0;
    drumTick(out,trigger,touched,attenuation);previousAttenuation=attenuation;tick++;return out;
  }
  function mute(effectWrites=[]) {
    const out=[];trackEffect(effectWrites);
    for(const i of [0,1,3,2])control(out,i,i===2?0x80:0x30);
    if(drum&&!noiseBusy)out.push([0x400c,0x30]);drum=null;
    return out;
  }
  return {next,mute,shadow};
}
function renderMusicTick(bin, rate=22050, mask=31, count=bin.readUInt16LE(2)) {
  const apu=machine(rate),reference=musicTickReference(bin),parts=[];
  for(let i=0;i<count;i++){
    for(const [a,v] of reference.next()){
      const voice=a>=0x5000?(a<0x5004?0:1):a>=0x400c&&a<=0x400f?4:a>=0x4008?2:3;
      if(a===0x4011||(mask&(1<<voice)))apu.write(a,v);
    }
    parts.push(frame(apu,i));
  }
  return concat(parts);
}
function metrics(samples, rate) {
  let power = 0, peak = 0;
  for (const s of samples) { power += s * s; peak = Math.max(peak, Math.abs(s)); }
  return { seconds: samples.length / rate, peak, rms: Math.sqrt(power / samples.length) };
}
function waveform(samples, columns = 160) {
  const points = [];
  for (let i = 0; i < columns; i++) {
    const a = Math.floor(samples.length * i / columns), b = Math.floor(samples.length * (i + 1) / columns);
    let lo = 0, hi = 0;
    for (let j = a; j < b; j++) { lo = Math.min(lo, samples[j]); hi = Math.max(hi, samples[j]); }
    points.push([Number(lo.toFixed(4)), Number(hi.toFixed(4))]);
  }
  return points;
}
function wav(samples, rate) {
  const result = Buffer.alloc(44 + samples.length * 2);
  result.write('RIFF'); result.writeUInt32LE(result.length - 8, 4); result.write('WAVEfmt ', 8);
  result.writeUInt32LE(16, 16); result.writeUInt16LE(1, 20); result.writeUInt16LE(1, 22);
  result.writeUInt32LE(rate, 24); result.writeUInt32LE(2 * rate, 28); result.writeUInt16LE(2, 32); result.writeUInt16LE(16, 34);
  result.write('data', 36); result.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) result.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), 44 + 2 * i);
  return result;
}
module.exports = { HZ, FPS, VRUN, BRUN, DRUMS, machine, frame, concat, effectFrames, renderEffect, musicReference, musicTickReference, renderMusicTick, metrics, waveform, wav };
