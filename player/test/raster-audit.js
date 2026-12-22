// Optional hardware-timing audit shared by the engine's pixel and start tests.
// Times are from the emulated PPU's actual bus position, including CPU entry
// latency and DMA stalls. Audio is timed through the end of the NMI.
const assert=require('node:assert/strict');
function rasterAudit(sym) {
  const watch=new Map();
  for(const name of ['NMI','IRQ']){
    watch.set(sym[name],name);
    const next=Math.min(...Object.values(sym).filter(v=>v>sym[name]&&v>=0x8000));
    watch.set(next-3,name+'End');
  }
  const writes=[0x2000,0x2001,0x2003,0x2005,0x2006,0x2007,0x4014,0x5104,0x5116,...Array.from({length:1024},(_,i)=>0x5c00+i)];
  const results={nmis:0,irqs:0,dmas:0,bankWrites:0,exWrites:0,invalidEx:0,latePpu:0,maxNmi:null,maxPpu:null,maxDma:null,hudSwitch:[],bottomSwitch:[],spriteEnable:[],ppuCases:{}};
  let nmi,irq;
  function peak(name,record){if(!results[name]||record.cycles>results[name].cycles)results[name]=record;}
  function recordSwitch(name,state){const n=Math.max(0,state.line)*341+state.dot;const r=results[name];if(!r.length)r.push(n,n);else {r[0]=Math.min(r[0],n);r[1]=Math.max(r[1],n);}}
  function exec(n,pc){
    const name=watch.get(pc);
    if(name==='NMI'){
      nmi={start:n.cycles,frame:n.frames,ready:n.ram[sym.READY],dirty:n.ram[sym.QREADY],loading:!!n.ram[sym.LOADING],dma:false,bankWrites:0};
      results.nmis++;
    }else if(name==='NMIEnd'&&nmi){
      const {start,...details}=nmi;const cycles=Math.round(n.cycles-start+13);
      peak('maxNmi',{cycles,...details});if(nmi.dma)peak('maxDma',{cycles,...details});nmi=null;
    }else if(name==='IRQ'){irq=true;results.irqs++;}else if(name==='IRQEnd')irq=false;
  }
  function write(n,addr,value){
    if(addr>=0x5c00){
      results.exWrites++;
      const {exMode,inFrame}=n.state;
      if(exMode===3||exMode<2&&!inFrame)results.invalidEx++;
      return;
    }
    if(irq&&addr===0x5104&&value===1)recordSwitch('hudSwitch',n.state);
    if(irq&&addr===0x2001&&value===0x18)recordSwitch('spriteEnable',n.state);
    if(irq&&addr===0x2001&&value===0x14)recordSwitch('bottomSwitch',n.state);
    if(!nmi)return;
    if(addr===0x5116){nmi.bankWrites++;results.bankWrites++;return;}
    if(addr===0x4014){nmi.dma=true;results.dmas++;return;}
    if(addr>=0x2000&&addr<=0x2007){
      const {line,dot}=n.state;
      // Pre-render is line -1 in player/nes.js. Writes there can corrupt scroll.
      const cycles=Math.ceil((((line<241?line+262:line)-241)*341+dot)/3);
      if(line<241)results.latePpu++;
      const {start,...details}=nmi;peak('maxPpu',{cycles,line,dot,addr,...details});
      if(!details.loading){const key=details.ready+'/'+details.dirty;results.ppuCases[key]=Math.max(results.ppuCases[key]||0,cycles); }
    }
  }
  function summary(){
    assert.equal(results.invalidEx,0,'ExRAM write in unavailable mode');
    assert.equal(results.latePpu,0,'NMI PPU write outside vblank');
    assert(!results.maxPpu||results.maxPpu.cycles<=2271,'PPU write too near pre-render');
    assert(!results.hudSwitch.length||results.hudSwitch[1]%341<321,'late HUD split');
    assert(!results.spriteEnable.length||results.spriteEnable[1]<23*341+256,'late playfield sprite enable');
    const out={...results};for(const k of ['hudSwitch','bottomSwitch','spriteEnable'])out[k]=out[k].map(v=>[Math.floor(v/341),v%341]);
    return out;
  }
  return {watch:[...watch.keys()],writes,exec,write,summary};
}
module.exports={rasterAudit};
