// SFRM plus first/second piece and flip lookup tables in a single 8 KB bank.
const fs = require('fs');
const signed=b=>b<128?b:b-256;
function packFrames(frames, windows) {
  const base=windows?.base??0x20;
  const supplemental = windows?.supplemental ?? [];
  if(windows&&(!Number.isInteger(base)||base<0||base>248))throw Error("invalid sprite bank base");
  const limit=windows?.recordLimit??(windows?0x0c00:0x0f00);
  if (!frames.length || frames.length > limit) throw Error('SFRM must fit before the accelerator tables');
  const count=frames[0], header=1+2*count;
  if(frames.length<header)throw Error('truncated SFRM offset table');
  if(windows&&[windows.banks,windows.slots,windows.masks].some(table=>table?.length!==count))throw Error('window table count must equal SFRM count');
  const bank=Buffer.alloc(8192);
  Buffer.from(frames).copy(bank);
  let mirrored=frames.length;
  for(let i=0;i<count;i++){
    const at=bank.readUInt16LE(1+2*i),n=bank[at];
    if(at<header||at>=frames.length||at+1+4*n>frames.length)throw Error('invalid SFRM frame '+i);
    if(!n)continue;
    const pieces=[];
    for(let j=0;j<n;j++){
      const a=at+1+4*j,dx=signed(bank[a+3]),dy=signed(bank[a]);
      pieces.push({dx,dy,tile:bank[a+1],attr:bank[a+2],flip:-8-dx});
    }
    const left=Math.max(0,...pieces.flatMap(p=>[-p.dx,-p.flip]));
    const right=255-Math.max(0,...pieces.flatMap(p=>[p.dx,p.flip]));
    const top=23+Math.max(0,...pieces.map(p=>-p.dy));
    const bottom=214-Math.max(0,...pieces.map(p=>p.dy));
    bank[0xf00+i]=left;bank[0x1000+i]=right;
    bank[0x1100+i]=top;bank[0x1200+i]=bottom;
    if(pieces.some(p=>p.flip<-128||p.flip>127))continue; // use the full signed-coordinate routine
    if(n>2){
      if(mirrored+1+4*n<=limit){
        bank[0x1c00+i]=mirrored&255;bank[0x1d00+i]=mirrored>>8;
        bank[mirrored++]=n;
        for(const p of pieces){bank[mirrored++]=p.dy&255;bank[mirrored++]=p.tile;bank[mirrored++]=p.attr^64;bank[mirrored++]=p.flip&255;}
      }
      continue;
    }
    bank[0x1300+i]=n;
    const [a,b]=pieces;
    bank[0x1400+i]=a.dy&255;bank[0x1500+i]=a.dx&255;bank[0x1600+i]=a.flip&255;
    bank[0x1e00+i]=a.tile;bank[0x1f00+i]=a.attr;
    if(n===1&&a.dy===0&&a.dx===0)bank[0x1d00+i]=0x80;
    if(b){
      bank[0x1700+i]=b.dy&255;bank[0x1800+i]=b.dx&255;bank[0x1900+i]=b.flip&255;
      bank[0x1a00+i]=b.tile;bank[0x1b00+i]=b.attr;
    }
  }
  if(windows){
    for(let i=0;i<count;i++){
      const bankNumber=windows.banks[i],slot=windows.slots[i],mask=windows.masks[i];
      const at=bank.readUInt16LE(1+2*i),n=bank[at];
      if(!Number.isInteger(bankNumber)||bankNumber<0||bankNumber>255)throw Error('invalid window bank for frame '+i);
      if(!Number.isInteger(bankNumber))throw Error('missing CHR bank for frame '+i);
      if(bankNumber===255?(slot!==255||(mask&~0x7e)!==0):((bankNumber>95&&!supplemental.includes(bankNumber))||bankNumber+base>=255||!([0,7].includes(slot))||mask!==0))throw Error('invalid window metadata for frame '+i);
      let actualMask=0;
      for(let j=0;j<n;j++){
        const tile=bank[at+2+4*j],tileSlot=(tile&1)*4+(tile>>6);
        if(bankNumber!==255&&tileSlot!==slot)throw Error('wrong stream slot for frame '+i);
        actualMask|=1<<tileSlot;
      }
      if(bankNumber===255&&actualMask!==mask)throw Error('wrong fixed window mask for frame '+i);
      bank[0x0c00+i]=bankNumber===255?255:bankNumber+base;
      bank[0x0d00+i]=slot;
      bank[0x0e00+i]=mask;
      // Bit 6 is unused by the mirror offset and simple-frame marker.
      // Only a stream or a fixed picture using slot 5/6 needs allocation.
      if(bankNumber!==255||(mask&0x60))bank[0x1d00+i]|=0x40;
    }
  }
  return bank;
}
if(require.main===module){
  const [input,output,banks,slots,masks]=process.argv.slice(2);
  if(!input||!output||((banks||slots||masks)&&!(banks&&slots&&masks)))throw Error('usage: node pack-frames.js frames.bin bank.bin [frame-banks.bin frame-slots.bin frame-masks.bin]');
  const windows=banks?{banks:fs.readFileSync(banks),slots:fs.readFileSync(slots),masks:fs.readFileSync(masks)}:undefined;
  fs.writeFileSync(output,packFrames(fs.readFileSync(input),windows));
}
module.exports={packFrames};
