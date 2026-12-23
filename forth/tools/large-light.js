#!/usr/bin/env node
// Generate the large-map light variant separately from the existing mine
// implementation. The large map occupies both complete cell planes.
const fs=require('node:fs');
const [out,hooksFile='forth/forth/light-hooks.fth',lightFile='forth/forth/light.fth',engineFile='forth/forth/engine.fth']=process.argv.slice(2);
if(!out)throw Error('usage: large-light.js output-dir [hooks light engine]');
const hex=n=>n.toString(16).toUpperCase();
const read=f=>fs.readFileSync(f,'utf8');
const write=(name,s)=>fs.writeFileSync(out+'/'+name,s);
function once(s,from,to){
  if(s.split(from).length!==2)throw Error('light source changed: '+from);
  return s.replace(from,to);
}
function word(s,name,edit){
  const pattern=new RegExp('^CODE '+name+'(?: |\\n)[^]*?^END-CODE','m');
  if(!pattern.test(s))throw Error('missing light word '+name);
  return s.replace(pattern,edit);
}
let hooks=read(hooksFile),light=read(lightFile);
// Reclaimed thing-list window (large-area generator stores the list in RAM
// bank 1). The static bitmap itself is in RAM bank 1 offset $0400.
hooks=once(hooks,'6EA4 CONSTANT L_STATIC','C400 CONSTANT L_STATIC');
hooks=hooks.replace(/^([0-9A-F]+) CONSTANT (LQ?_[A-Z0-9_]+)/gm,(line,address,name)=>{
  const a=parseInt(address,16);
  if(a<0x6594||a>0x67ff)return line;
  // The column routine uses a second copy of its ring immediately before
  // L_STRIP; the expanded row summary must be beyond that scratch range.
  return hex(name==='L_STATIC_ROWS'?0x748c:0x7220+a-0x6594)+' CONSTANT '+name;
});
hooks=once(hooks,'VARIABLE L_ENABLED','VARIABLE L_ENABLED\nVARIABLE L_TILE_ROWS\nVARIABLE L_BANK_VALUE\nVARIABLE L_BANK_MASK');
for(const name of ['L_STATIC_LO','L_STATIC_HI'])hooks=word(hooks,name,s=>s.replace('.rep 68','.rep 110'));
for(const name of ['L_LOOK_LO','L_LOOK_HI'])hooks=word(hooks,name,s=>s.replace('.rep 34','.rep 55'));
for(const name of ['L_BIT_COL','L_BYTE_COL'])hooks=word(hooks,name,s=>s.replace('.rep 11','.rep 14'));
for(const [name,value] of [['L_ROW_RING',i=>i%30],['L_NT_PAGE',i=>32+((i%30)>>3)],['L_NT_LOW',i=>(i%30*32)&255]]){
  hooks=word(hooks,name,()=>`CODE ${name}\n  .byte ${Array.from({length:110},(_,i)=>value(i)).join(' ')}\nEND-CODE`);
}
const access=`CODE L_DIMENSIONS
  lda COLS
  cmp #42
  bne invalid
  lda ROWS
  cmp #34
  bcc invalid
  cmp #56
  bcs invalid
  asl a
  sta L_TILE_ROWS
  sec
  rts
invalid: clc
  rts
END-CODE
CODE L_READ_PTR
  lda MAPPER_BANK
  pha
  lda #1
  sta MAPPER_BANK
  sta $5116
  lda (PTR),y
  sta L_BANK_VALUE
  pla
  sta MAPPER_BANK
  sta $5116
  lda L_BANK_VALUE
  rts
END-CODE
CODE L_WRITE_PTR
  sta L_BANK_VALUE
  lda MAPPER_BANK
  pha
  lda #1
  sta MAPPER_BANK
  sta $5116
  lda L_BANK_VALUE
  sta (PTR),y
  pla
  sta MAPPER_BANK
  sta $5116
  lda L_BANK_VALUE
  rts
END-CODE
CODE L_READ_LP
  lda MAPPER_BANK
  pha
  lda #1
  sta MAPPER_BANK
  sta $5116
  lda (LP),y
  sta L_BANK_VALUE
  pla
  sta MAPPER_BANK
  sta $5116
  lda L_BANK_VALUE
  rts
END-CODE
`;
hooks=hooks.replace('CODE L_STATIC_LO',access+'CODE L_STATIC_LO');
for(const name of ['LIGHT_TILE','LIGHT_ROW_MASK'])hooks=word(hooks,name,s=>s.replaceAll('lda (LP),y','jsr L_READ_LP'));
hooks=word(hooks,'LIGHT_ROW_MASK',s=>once(s,'  beq normal\n  txa','  beq normal\n  lda WROW\n  cmp L_TILE_ROWS\n  bcs normal\n  txa'));
hooks=word(hooks,'LIGHT_COL_MASK',s=>once(s,'  beq normal\n  txa','  beq normal\n  lda WCOL\n  cmp #84\n  bcs normal\n  txa'));
// A complete column batch can keep the alias mapped throughout its reads.
hooks=word(hooks,'L_COL_STATIC',s=>{
  s=once(s,'first:\n  lda L_COUNT','first:\n  lda MAPPER_BANK\n  pha\n  lda #1\n  sta MAPPER_BANK\n  sta $5116\n  lda L_COUNT');
  s=s.replaceAll('jmp circles','jmp restore');
  return once(s,'circles: rts','circles: rts\nrestore: pla\n  sta MAPPER_BANK\n  sta $5116\n  rts');
});
for(const name of ['L_STATIC_COVER','L_STATIC_CELL','L_DIFFERENCE','L_STATIC_UNION','L_ROW_CONTEXT','L_INIT_LAMP']){
  light=word(light,name,s=>s.replaceAll('lda (PTR),y','jsr L_READ_PTR').replaceAll('sta (PTR),y','jsr L_WRITE_PTR').replaceAll('and (PTR),y','sta L_BANK_MASK\n  jsr L_READ_PTR\n  and L_BANK_MASK'));
}
light=light.replace(/  lda COLS\n  cmp #42\n  bne (\w+)\n  lda ROWS\n  cmp #34\n  bne \1/g,(_,label)=>'  jsr L_DIMENSIONS\n  bcc '+label);
for(const name of ['cmp','lda']){
  light=light.replaceAll(name+' #68',name+' L_TILE_ROWS');
  hooks=hooks.replaceAll(name+' #68',name+' L_TILE_ROWS');
}
light=word(light,'LIGHT_RESET',s=>{
  s=once(s,`  lda #0
  ldx #0
clear:
  sta L_STATIC,x
  sta L_STATIC+256,x
  inx
  bne clear
  ldx #235
tail:
  sta L_STATIC+512,x
  dex
  cpx #255
  bne tail
  ldx #10`,`  lda MAPPER_BANK
  pha
  lda #1
  sta MAPPER_BANK
  sta $5116
  lda #0
  ldx #0
clear:
  .rep 4
  sta L_STATIC+I*256,x
  .end
  inx
  bne clear
  ldx #185
tail:
  sta L_STATIC+1024,x
  dex
  cpx #255
  bne tail
  pla
  sta MAPPER_BANK
  sta $5116
  lda #0
  ldx #10`);
  return once(s,'  ldx #8\nrowflags:','  ldx #13\nrowflags:');
});
write('light-hooks.fth',hooks);write('light.fth',light);

// The existing light-strip interface, with the height-aware light variant.
let engine=read(engineFile);
engine=word(engine,'FETCH_TILE',s=>once(s,'tile: sta TILE','tile: jsr LIGHT_TILE\n  sta TILE'));
for(const name of ['LOAD_COL','LOAD_ROW','LOAD_COL2','LOAD_ROW2']){
  const col=name.startsWith('LOAD_COL');
  engine=word(engine,name,s=>{
    const loop=col?'loop: lda WROW':'loop: lda WCOL';
    s=once(s,loop,'  jsr LIGHT_'+(col?'COL':'ROW')+'_MASK\n'+loop);
    s=once(s,'lda (TABLEA),y','lda (TABLEA),y\n  ora L_STRIP,x');
    return once(s,'lda (TABLEB),y','lda (TABLEB),y\n  ora L_STRIP,x');
  });
}
engine=once(engine,'norow: jsr PUT_DIRTY','norow: jsr PUT_DIRTY\n  jsr LIGHT_PUT');
const start=engine.indexOf('CODE MOD30');
write('engine-header.fth',engine.slice(0,start));write('engine-light.fth','HEX\n'+engine.slice(start));
