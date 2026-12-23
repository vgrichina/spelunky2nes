#!/usr/bin/env node
// General MMC5 screen-pack encoder and independent geometric fixtures.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const K4 = 4096, K8 = 8192;
const names = ['welcome','camp','records','report-1','report-2','report-3','report-4','run-ended','signal','horizon','arrival','credits'];
const titles = ['FIELD NOTES','BASE CAMP','EXPEDITION RECORDS','SECTOR ONE','SECTOR TWO','SECTOR THREE','SECTOR FOUR','RUN COMPLETE','SIGNAL FOUND','BEYOND THE RIDGE','HOME AGAIN','CREDITS'];
const font = {
  A:'01110/10001/10001/11111/10001/10001/10001',B:'11110/10001/10001/11110/10001/10001/11110',C:'01111/10000/10000/10000/10000/10000/01111',D:'11110/10001/10001/10001/10001/10001/11110',E:'11111/10000/10000/11110/10000/10000/11111',F:'11111/10000/10000/11110/10000/10000/10000',G:'01111/10000/10000/10111/10001/10001/01111',H:'10001/10001/10001/11111/10001/10001/10001',I:'11111/00100/00100/00100/00100/00100/11111',J:'00111/00010/00010/00010/00010/10010/01100',K:'10001/10010/10100/11000/10100/10010/10001',L:'10000/10000/10000/10000/10000/10000/11111',M:'10001/11011/10101/10101/10001/10001/10001',N:'10001/11001/10101/10011/10001/10001/10001',O:'01110/10001/10001/10001/10001/10001/01110',P:'11110/10001/10001/11110/10000/10000/10000',Q:'01110/10001/10001/10001/10101/10010/01101',R:'11110/10001/10001/11110/10100/10010/10001',S:'01111/10000/10000/01110/00001/00001/11110',T:'11111/00100/00100/00100/00100/00100/00100',U:'10001/10001/10001/10001/10001/10001/01110',V:'10001/10001/10001/10001/10001/01010/00100',W:'10001/10001/10001/10101/10101/11011/10001',X:'10001/10001/01010/00100/01010/10001/10001',Y:'10001/10001/01010/00100/00100/00100/00100',Z:'11111/00001/00010/00100/01000/10000/11111',
  0:'01110/10001/10011/10101/11001/10001/01110',1:'00100/01100/00100/00100/00100/00100/01110',2:'01110/10001/00001/00010/00100/01000/11111',3:'11110/00001/00001/01110/00001/00001/11110',4:'00010/00110/01010/10010/11111/00010/00010',5:'11111/10000/10000/11110/00001/00001/11110',6:'01110/10000/10000/11110/10001/10001/01110',7:'11111/00001/00010/00100/01000/01000/01000',8:'01110/10001/10001/01110/10001/10001/01110',9:'01110/10001/10001/01111/00001/00001/01110',
  '#':'01010/01010/11111/01010/11111/01010/01010','>':'10000/01000/00100/00010/00100/01000/10000','-':'00000/00000/00000/11111/00000/00000/00000',':':'00000/00100/00100/00000/00100/00100/00000'
};
function makeFont(chr) {
  for (const [glyph, rows] of Object.entries(font)) {
    const at = 191*K4 + glyph.charCodeAt(0)*16;
    rows.split('/').forEach((row,i) => { chr[at+i] = parseInt(row,2)<<1; chr[at+8+i] = chr[at+i]; });
  }
}
// A record contains two 1KB planes, 32 palette bytes, and field descriptors.
// Attribute bytes are the six-bit region-relative CHR index and palette bits.
function encodeScreen(screen) {
  const {nt, exram, palette, chrHigh, fields} = screen;
  assert.equal(nt.length, 960); assert.equal(exram.length, 960); assert.equal(palette.length, 32);
  assert([...palette].every(color=>Number.isInteger(color)&&color>=0&&color<64));
  assert(Number.isInteger(chrHigh) && chrHigh>=0 && chrHigh<4);
  assert(fields.length<=32);
  const out=Buffer.alloc(K4);
  Buffer.from(nt).copy(out,0); Buffer.from(exram).copy(out,0x400); Buffer.from(palette).copy(out,0x800);
  // The sprite palette's four transparent entries alias background entries in PPU RAM.
  for(let i=0;i<16;i+=4)out[0x810+i]=out[0x800+i];
  out[0x820]=chrHigh;out[0x821]=fields.length;
  const occupied=new Set();
  for (const [i,f] of fields.entries()) {
    const {row,col,width,attr}=f;
    assert(Number.isInteger(row)&&row>=0&&row<30&&Number.isInteger(col)&&col>=0&&Number.isInteger(width)&&width>=1&&width<=12&&col+width<=32);
    assert(Number.isInteger(attr)&&attr>=0&&attr<=255);
    const offset=row*32+col,at=0x822+i*4;
    for(let j=0;j<width;j++){assert(!occupied.has(offset+j),'overlapping fields');occupied.add(offset+j);}
    out.writeUInt16LE(0x2000+offset,at);out[at+2]=width;out[at+3]=attr;
  }
  return out;
}
function fixture(outDir) {
  const chr=Buffer.alloc(192*K4);makeFont(chr);
  const data=Buffer.alloc((87-3+1)*K8), screens=[];
  const colors=[[0x0f,0x01,0x11,0x31],[0x0f,0x03,0x13,0x33],[0x0f,0x06,0x16,0x36],[0x0f,0x09,0x19,0x39]];
  for(const [id,name] of names.entries()){
    const bank=152+id*2,nt=Buffer.alloc(960),exram=Buffer.alloc(960),palette=Buffer.from([...colors.flat(),...colors.flat()]);
    for(let b=0;b<2;b++)for(let t=1;t<=8;t++)for(let y=0;y<8;y++){
      const at=(bank+b)*K4+t*16+y;
      let lo=0,hi=0;
      for(let x=0;x<8;x++){
        const p=(x+y+t+b+id)%4;
        lo|=(p&1)<<(7-x);hi|=(p>>1)<<(7-x);
      }
      chr[at]=lo;chr[at+8]=hi;
    }
    for(let y=0;y<30;y++)for(let x=0;x<32;x++){
      const i=y*32+x,border=x<2||x>=30||y<2||y>=28;
      nt[i]=border?(1+(x+y)%8):0;
      exram[i]=((id+y)%4<<6)|(bank+(x&1)&63);
    }
    function text(row,col,value,pal=0){
      assert(col+value.length<=32);
      for(let i=0;i<value.length;i++){nt[row*32+col+i]=value.charCodeAt(i);exram[row*32+col+i]=pal<<6|63;}
    }
    const fields=[];
    function field(row,col,width,pal=0){fields.push({row,col,width,attr:pal<<6|63});text(row,col,' '.repeat(width),pal);}
    text(4,Math.floor((32-titles[id].length)/2),titles[id],id%4);
    text(6,4,'------------------------',2);
    if(id===0){text(12,5,'A NEW ADVENTURE');text(23,7,'PRESS A TO BEGIN');}
    else if(id===1){text(11,10,'BEGIN RUN');text(15,10,'RECORDS');field(11,7,1);field(15,7,1);text(25,5,'UP DOWN  A SELECT');}
    else if(id===2){for(let i=0;i<5;i++){text(9+i*3,5,`${i+1}`);field(9+i*3,8,3,1);field(9+i*3,16,10,2);}text(22,11,'LIFETIME');for(const [i,label] of ['T','F','H','R'].entries()){const row=23+(i>>1),col=4+(i&1)*16;text(row,col-2,label);field(row,col,10,3);}text(26,5,'B TO RETURN');}
    else if(id>=3&&id<=6){for(const [i,label] of ['TIME','FINDS','HITS','TOTAL','SUPPLIES','ACCESS'].entries()){text(9+i*3,4,label);field(9+i*3,16,10,i%4);}text(26,4,'A NEXT B SKIP SELECT PAY');}
    else if(id===7){text(11,5,'FINAL TOTAL');field(13,10,12,2);text(22,5,'A RETURN TO CAMP');}
    else if(id===11){text(10,7,'MADE FOR THE NES');text(14,7,'PROGRAMMING');text(16,7,'ART AND SOUND');text(22,6,'THANKS FOR PLAYING');text(26,5,'A TO RETURN');}
    else {text(12,6,['A DISTANT LIGHT','THE WAY AHEAD','A QUIET EVENING'][id-8],3);text(24,5,'A TO CONTINUE');}
    const pack=encodeScreen({nt,exram,palette,chrHigh:2,fields});
    const prg=81+(id>>1),offset=(prg-3)*K8+(id&1)*K4;
    pack.copy(data,offset);
    screens.push({id,name,bank,prg,offset,fields});
  }
  fs.mkdirSync(outDir,{recursive:true});
  fs.writeFileSync(path.join(outDir,'front-data.bin'),data);
  fs.writeFileSync(path.join(outDir,'front.chr'),chr);
  fs.writeFileSync(path.join(outDir,'front-fixtures.json'),JSON.stringify(screens,null,2)+'\n');
  fs.writeFileSync(path.join(outDir,'front-config.fth'),`DECIMAL\n${screens.length} CONSTANT FR_SCREEN_COUNT\n`);
}
if(require.main===module)fixture(process.argv[2]);
module.exports={encodeScreen,fixture};
