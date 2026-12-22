// Exercise power-up RAM values before the first CPU instruction. Both modes
// are deterministic so full and fast emulation see exactly the same bytes.
function initializeRam(nes, mode=process.env.RAM_INIT) {
  if (!mode) return nes;
  if (mode!=='ff'&&mode!=='random')throw Error('RAM_INIT must be ff or random');
  let seed=0x1689c325;
  for(const memory of [nes.ram,nes.prgRam])for(let i=0;i<memory.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    memory[i]=mode==='ff'?255:seed>>>24;
  }
  return nes;
}
module.exports={initializeRam};
