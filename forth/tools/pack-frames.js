// Pack the SFRM format into one 8 KB data bank, with optional fast tables.
const fs = require('fs');
function packFrames(frames) {
  if (!frames.length || frames.length > 0x1d00) throw Error('SFRM must fit before the accelerator tables');
  const count = frames[0], header = 1 + 2 * count;
  if (frames.length < header) throw Error('truncated SFRM offset table');
  const bank = Buffer.alloc(8192);
  Buffer.from(frames).copy(bank);
  for (let i=0;i<count;i++) {
    const at=bank.readUInt16LE(1+2*i);
    if(at<header||at>=frames.length||at+1+4*bank[at]>frames.length)throw Error('invalid SFRM frame '+i);
    if(bank[at]===1&&bank[at+1]===0&&bank[at+4]===0){
      bank[0x1d00+i]=1;
      bank[0x1e00+i]=bank[at+2];
      bank[0x1f00+i]=bank[at+3];
    }
  }
  return bank;
}
if(require.main===module){
  const [input,output]=process.argv.slice(2);
  if(!input||!output)throw Error('usage: node pack-frames.js frames.bin bank.bin');
  fs.writeFileSync(output,packFrames(fs.readFileSync(input)));
}
module.exports={packFrames};
