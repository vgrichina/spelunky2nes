// Generate byte-split fixed-point coefficient and clock tables for hero.fth.
// Bank 2, C600..D3FF (request for the production allocation in hero's report).
const fs=require('node:fs');
const {KIND}=require('../compiler/kinds');
const coefficients=[[1,5],[3,10],null,[3,5],[4,5],[49,50]],bytes=[],symbols={};
const base=0xc600;
const table=(name,values)=>{symbols[name]=base+bytes.length;bytes.push(...values.map(v=>v&255));};
const periods=[...new Set(Array.from({length:255},(_,i)=>Math.round(256/(i+1))))].sort((a,b)=>a-b);
table('H_PERIOD',periods);
table('H_PERIOD_INDEX',[255,...Array.from({length:255},(_,i)=>periods.indexOf(Math.round(256/(i+1))))]);
table('H_GRAV_LO',Array.from({length:11},(_,i)=>Math.round(i*256/10)&255));
table('H_GRAV_HI',Array.from({length:11},(_,i)=>Math.round(i*256/10)>>8));
for(let i=0;i<coefficients.length;i++){
    if(!coefficients[i])continue;
    const [n,d]=coefficients[i],low=Array.from({length:256},(_,j)=>j*n),high=Array.from({length:33},(_,j)=>j*256*n);
    table('H_LQ'+i,low.map(v=>Math.floor(v/d)));
    table('H_LR'+i,low.map(v=>v%d));
    table('H_HQL'+i,high.map(v=>Math.floor(v/d)&255));
    table('H_HQH'+i,high.map(v=>Math.floor(v/d)>>8));
    table('H_HR'+i,high.map(v=>v%d));
}
for(const prefix of ['LQ','LR','HQL','HQH','HR']){
    const address=i=>symbols['H_'+prefix+(i===2?0:i)];
    table('H_'+prefix+'_LO',coefficients.map((_,i)=>address(i)&255));
    table('H_'+prefix+'_HI',coefficients.map((_,i)=>address(i)>>8));
}
table('H_DENOM',coefficients.map(c=>c?.[1]||2));
table('H_ROUND',coefficients.map(c=>Math.ceil((c?.[1]||2)/2)));
if(bytes.length>0xe00)throw Error('Hero table region exceeded');
fs.writeFileSync(process.argv[2],['DECIMAL',...Object.entries(symbols).map(([name,addr])=>addr+' CONSTANT '+name),
    periods.length+' CONSTANT H_PERIOD_COUNT',KIND.pushBlock+' CONSTANT H_PUSH_KIND'].join('\n')+'\n');
const data=fs.readFileSync(process.argv[3]);Buffer.from(bytes).copy(data,base-0xc000);fs.writeFileSync(process.argv[3],data);
console.log('Clock periods:',periods.length,'coefficient and clock data bytes:',bytes.length);
