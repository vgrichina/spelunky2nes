// Level-bank layout for the MMC5's shared 256 KiB CHR regions.
const areas=[
  {area:0,frameFirst:5,frameCount:4,prg:2,chr4K:0,backgroundBase:1,banks4K:32,hud4K:0},
  {area:1,frameFirst:64,frameCount:8,prg:72,chr4K:32,backgroundBase:32,banks4K:24,hud4K:0},
  {area:2,frameFirst:97,frameCount:8,prg:73,chr4K:64,backgroundBase:0,banks4K:24,hud4K:127},
  {area:3,frameFirst:105,frameCount:8,prg:74,chr4K:88,backgroundBase:24,banks4K:24,hud4K:127},
  {area:4,frameFirst:113,frameCount:8,prg:75,chr4K:128,backgroundBase:0,banks4K:24,hud4K:191}
].map(a=>({...a,region:a.chr4K>>6}));
// Olmec uses bank 118 for his own sprites.
const heroFrameBanks = [8, 69, 102, 110, 119];
const damselFrameBanks = [76, 70, 103, 111, 120];

// The caller's local LOOK table uses background banks starting at zero.
// Optional base preserves area-specific auxiliary tables in the 8 KiB bank.
function packAreaData(area,{looks,palette,kindFlags,spriteBase,frameBanks,base,localBankBase=0}){
  const a=areas[area];
  if(!a||looks.length!==1280||palette.length!==32||kindFlags.length>256||
    (base&&base.length!==8192))throw Error('invalid area data geometry');
  const first=(a.chr4K&63)*4,last=first+a.banks4K*4;
  if(!Number.isInteger(spriteBase)||spriteBase<first||spriteBase+8>last||
     !frameBanks.length||frameBanks.length>a.frameCount||
     [...frameBanks].some(n=>!Number.isInteger(n)||n<a.frameFirst||n>=a.frameFirst+a.frameCount)||
     new Set(frameBanks).size!==frameBanks.length)
    throw Error('invalid area sprite bank layout');
  const bank=base?Buffer.from(base):Buffer.alloc(8192);
  Buffer.from(looks).copy(bank);
  for(let i=0x400;i<0x500;i++){
    const offset=(bank[i]&63)-localBankBase;
    // Unused zero looks can keep their blank tile in the first bank.
    const local=offset<0&&bank[i]===0?0:offset;
    const chr=a.backgroundBase+local;
    if(local<0||chr>=64||chr*4>=spriteBase)throw Error('look outside area background banks');
    bank[i]=(bank[i]&0xc0)|chr;
  }
  Buffer.from(palette).copy(bank,0x500);
  bank[0x52a]=spriteBase;
  bank[0x52b]=frameBanks.length;
  bank[0x52c]=a.area;
  bank.fill(0,0x52d,0x535);
  Buffer.from(frameBanks).copy(bank,0x52d);
  bank.fill(0,0x540,0x640);
  Buffer.from(kindFlags).copy(bank,0x540);
  return bank;
}
module.exports={areas,heroFrameBanks,damselFrameBanks,packAreaData};
