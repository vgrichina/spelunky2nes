#!/usr/bin/env node
const fs=require('node:fs'),assert=require('node:assert/strict'),createNes=require('../nes');
const dir='build/engine/cart',rom=fs.readFileSync(dir+'/cart.nes'),sym=Object.fromEntries(fs.readFileSync(dir+'/cart.sym','utf8').trim().split('\n').map(l=>[l.slice(5),parseInt(l,16)]));
assert.equal(rom.length,16+2*1024*1024);
assert.equal(rom[4],64);assert.equal(rom[5],128);assert.equal(rom[10],9);
const bank=n=>rom.subarray(16+n*8192,16+(n+1)*8192);
assert(bank(3).equals(bank(31)));assert(bank(3).equals(bank(127)));
for(const fast of [false,true]){
  const n=createNes(rom,{fast,powerOnSeed:77});
  for(let i=0;i<150;i++){n.frame();if(i>=3&&n.ram[sym.CART_RESULT])break;}
  assert.equal(n.ram[sym.CART_RESULT],0xa5,'cartridge test result');
  assert.equal(n.prgRam.length,32768);
  for(let b=0;b<4;b++){assert.equal(n.prgRam[b*8192],0x40+b);assert.equal(n.prgRam[(b+1)*8192-1],0xbf-b);}
  assert.equal(n.warnings.size,0);
}
console.log('PASS: 128 PRG banks, 1024 latched CHR banks, four independent PRG-RAM banks and RAM aliases (full/fast)');
