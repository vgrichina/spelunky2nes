#!/usr/bin/env node
const fs=require('node:fs'),assert=require('node:assert/strict'),createNes=require('../nes');
const dir='build/engine/ram',rom=fs.readFileSync(dir+'/ram.nes'),sym=Object.fromEntries(fs.readFileSync(dir+'/ram.sym','utf8').trim().split('\n').map(l=>[l.slice(5),parseInt(l,16)]));
let n,irq=0;
n=createNes(rom,{powerOnSeed:42,watch:[sym.IRQ],onExec(){if(n.ram[sym.MAPPER_BANK]<4)irq++;}});
for(let frame=0;frame<1000;frame++){n.frame();if(frame>=4&&n.ram[sym.RB_RESULT])break;}
const word=name=>n.ram[sym[name]]|n.ram[sym[name]+1]<<8;
assert.equal(n.ram[sym.RB_RESULT],0xa5);
assert.equal(word('RB_COUNT'),0x3000);
assert(word('RB_OVERLAP')>0&&irq>0,'test must hit both interrupts during RAM aliases');
assert.equal(n.prgRam[0x1e80],0x6d);
assert.equal(n.ram[sym.MAPPER_BANK],0x82);
assert.equal(n.warnings.size,0);
console.log('PASS: '+word('RB_COUNT')+' word and byte round trips; '+word('RB_OVERLAP')+' NMI and '+irq+' IRQ entries during RAM aliases');
