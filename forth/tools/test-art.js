// Original geometric test looks and a synthetic map. No game assets are used.
const fs = require('fs');
const path = require('path');
const out = process.argv[2], integration=process.argv.includes('--integration'), stress = process.argv.includes('--stress')||integration, large=process.argv.includes('--large'),real=process.argv.includes('--real'),limit=process.argv.includes('--limit'),graceful=process.argv.includes('--graceful');
const windows=process.argv.includes('--windows');
const stem=(integration?'integration':stress?(real?'stress-real':graceful?'stress-graceful':limit?'stress-limit':large?'stress-large':'stress'):'test')+(windows?'-windows':'');
const chr = Buffer.alloc(windows?128*1024:4*4096);
fs.readFileSync(path.join(__dirname, '../chr/font.chr')).copy(chr);
const data = Buffer.alloc(8192);
const {kindFlags} = require('../../compiler/kinds');
Buffer.from(kindFlags).copy(data,0x540);
const rowArg=process.argv.indexOf('--rows'),customRows=rowArg>=0;
const cols = 42, rows = customRows?Number(process.argv[rowArg+1]):34;
if(![34,38,42,55].includes(rows)||customRows&&stress)throw Error('unsupported test map size');
const lookBase=customRows?0x1000:0xc00;
if(customRows)data[0x529]=rows;
for (let look = 1; look <= 13; look++) {
  const bank = 1 + (look & 1), pal = look % 4;
  data[1024 + look] = pal * 64 + bank;
  for (let quadrant = 0; quadrant < 4; quadrant++) {
    const tile = look * 4 + quadrant;
    data[quadrant * 256 + look] = tile;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const color = 1 + ((x + y * 2 + look + quadrant * 2) % 3);
      const addr = bank * 4096 + tile * 16 + y;
      chr[addr] |= (color & 1) << (7 - x);
      chr[addr + 8] |= (color >> 1) << (7 - x);
    }
  }
}
const palette = [15, 17, 33, 48, 15, 6, 22, 38, 15, 9, 25, 41, 15, 12, 28, 44];
const spritePalette=[15,6,22,55,15,1,17,33,15,3,19,61,15,8,24,40];
Buffer.from([...palette, ...spritePalette]).copy(data, 0x500);
data[0x523]=real?14:large||limit||graceful?20:16;data[0x524]=real?42:limit||graceful?40:large?52:44;
data[0x525]=real||limit||graceful?1:0;data[0x526]=real?10:limit||graceful?20:large?32:28;data[0x527]=graceful?1:0;
data[0x528]=+windows;
for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
  const i = y * cols + x;
  const solid = stress ? (x === 0 || y === 0 || x === cols - 1 || y === rows - 1 || y === 12 && x % 9 !== 7) : x === 0 || y === 0 || x === cols - 1 || y === rows - 1 || (y % 6 === 5 && x % 7 !== 3);
  data[0x600 + i] = solid ? 1 : 0;
  data[lookBase + i] = solid ? 1 + (x * 3 + y * 5) % 12 : 1 + (x + y * 3) % 12;
}
// Distinct look at the lower-right camera boundary of the fine-scroll fixture.
data[lookBase+15*cols+20]=1;data[lookBase+15*cols+21]=6;data[lookBase+15*cols+22]=1;
// Two original sprite patterns, and two one-piece SFRM frames.
for (let tile=0;tile<4;tile++) for(let y=0;y<8;y++){
  chr[3*4096+tile*16+y]=tile<2 ? 0x7e : (y%2 ? 0x3c : 0x7e);
  chr[3*4096+tile*16+y+8]=tile<2 ? 0x18 : 0x24;
}
const frames=Buffer.from([5,11,0,16,0,21,0,30,0,43,0,1,0,0,0,0,1,0,2,1,0,2,0,0,0,0,248,2,129,8,3,0,0,0,0,248,2,128,8,8,0,1,127,3,0,0,0,0,248,2,128,8,8,0,1,16]);
const {packFrames}=require('./pack-frames');
let frameWindows;
if(windows){
  // Keep the same geometric sprite pixels, with frame 0 in the hero window
  // and the other fixtures in pinned slot 1.
  const count=frames[0],banks=Buffer.alloc(count,255),slots=Buffer.alloc(count,255),masks=Buffer.alloc(count,2);
  banks[0]=0;slots[0]=0;masks[0]=0;
  for(let f=1;f<count;f++){
    const at=frames.readUInt16LE(1+2*f);
    for(let i=0;i<frames[at];i++)frames[at+2+4*i]=(frames[at+2+4*i]&0x3e)|0x40;
  }
  for(let i=0;i<8;i++)chr.copy(chr,(32+i)*1024,3*4096,3*4096+1024);
  frameWindows={banks,slots,masks};
}
data[0x1600+1]=2;
data[0x1700+2]=13;
fs.writeFileSync(path.join(out, stem+'.chr'), chr);
let banks=stress?Buffer.concat([data,Buffer.alloc(8192),packFrames(frames,frameWindows)]):data;
if(integration){
  const dark=Buffer.from(data);
  for(let i=1;i<=13;i++)dark[0x400+i]^=0x40;
  dark[0x1700+2]=12;
  banks=Buffer.concat([banks,Buffer.alloc(5*8192),dark]);
}
fs.writeFileSync(path.join(out,stem+'-data.bin'),banks);
const colors=require('../../player/nes').PALETTE;
const rgb=Buffer.alloc(64*3);
for(let i=0;i<64;i++)rgb.writeUIntBE(colors[i],i*3,3);
fs.writeFileSync(path.join(out,'nes-colours.bin'),rgb);
