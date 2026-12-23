// Generate the unified bank-2 light workspace and renderer. All mainline
// light/strip code runs in a single mapped batch; the normal level bank is
// restored before publishing. The legacy variant is the 34-row control.
'use strict';
const fs = require('node:fs');
const [out,mode] = process.argv.slice(2);
if (!out) throw Error('usage: room-light.js output-dir [--baseline]');
const baseline=mode==='--baseline';
const read=f=>fs.readFileSync('forth/forth/'+f,'utf8');
const write=(name,s)=>fs.writeFileSync(out+'/'+name,s);
function once(s,from,to){
  if(s.split(from).length!==2)throw Error('room light source changed: '+from);
  return s.replace(from,to);
}
function word(s,name,edit){
  const pattern=new RegExp('^CODE '+name+'(?: |\\n)[^]*?^END-CODE','m');
  if(!pattern.test(s))throw Error('missing light word '+name);
  return s.replace(pattern,edit);
}
let hooks=read('light-hooks.fth'),light=read('light.fth'),engine=read('engine.fth');
if(!baseline){
  // Keep low bytes unchanged so hot indexed accesses have the same
  // page crossings as the 34-row implementation. The physical workspace
  // occupies bank 2 offsets 1594..1C3F, outside the tall-map reservation.
  hooks=once(hooks,'6EA4 CONSTANT L_STATIC','D8A4 CONSTANT L_STATIC');
  hooks=hooks.replace(/^([0-9A-F]+) CONSTANT (LQ?_[A-Z0-9_]+)/gm,(line,address,name)=>{
    const a=parseInt(address,16);
    if(a<0x6594||a>0x67ff)return line;
    if(name==='L_TOTAL'||name==='L_RUNS')return 'VARIABLE '+name;
    return (name==='L_STATIC_ROWS'?0xD800:0xD594+a-0x6594).toString(16).toUpperCase()+' CONSTANT '+name;
  });
  hooks=once(hooks,'VARIABLE L_ENABLED','VARIABLE L_ENABLED\nVARIABLE L_TILE_ROWS');
  const dimensions=`CODE L_DIMENSIONS
  lda COLS
  cmp #42
  bne invalid
  lda ROWS
  cmp #34
  beq valid
  cmp #38
  beq valid
  cmp #42
  bne invalid
valid: asl a
  sta L_TILE_ROWS
  sec
  rts
invalid: clc
  rts
END-CODE
`;
  hooks=once(hooks,'CODE L_STATIC_LO',dimensions+'CODE L_STATIC_LO');
  for(const name of ['L_STATIC_LO','L_STATIC_HI'])hooks=word(hooks,name,s=>once(s,'.rep 68','.rep 84'));
  for(const name of ['L_LOOK_LO','L_LOOK_HI'])hooks=word(hooks,name,s=>once(s,'.rep 34','.rep 42'));
  for(const [name,f] of [['L_ROW_RING',i=>i%30],['L_NT_PAGE',i=>32+((i%30)>>3)],['L_NT_LOW',i=>(i%30*32)&255]]){
    hooks=word(hooks,name,()=>`CODE ${name}\n  .byte ${Array.from({length:84},(_,i)=>f(i)).join(' ')}\nEND-CODE`);
  }
  // The lighting data is copied into the same work bank. The ordinary
  // LOOK tables occupy C000..C4FF, rings remain at C900+, ring descriptors
  // are C500..C7FF, and the radius table is at C810.
  light=word(light,'L_QUEUE',s=>s.replace(/\$C([5-8])00/g,(_,n)=>'$C'+(Number(n)-5)+'00'));
  light=word(light,'L_SET_LIST',s=>s.replace(/\$C([0-2])00/g,(_,n)=>'$C'+(Number(n)+5)+'00'));
  light=word(light,'L_ROW_CONTEXT',s=>once(s,'adc #$C5','adc #$C0'));
  light=word(light,'LIGHT-HERO-RADIUS',s=>once(s,'  lda #$8B\n  sta MAPPER_BANK\n  sta $5116\n  lda $C410,y\n  sta 2,x\n  jsr SELECT_DATA','  lda $C810,y\n  sta 2,x'));
  for(const name of ['LIGHT_UPDATE','LIGHT_RESET']){
    light=word(light,name,s=>once(once(s,'  lda #$8B\n  sta MAPPER_BANK\n  sta $5116\n',''),'  jsr SELECT_DATA\n',''));
  }
  // All calls are made within the bank-2 mainline batch.
  light=light.replace(/  lda COLS\n  cmp #42\n  bne (\w+)\n  lda ROWS\n  cmp #34\n  bne \1/g,(_,label)=>'  jsr L_DIMENSIONS\n  bcc '+label);
  for(const op of ['cmp','lda']){
    light=light.replaceAll(op+' #68',op+' L_TILE_ROWS');
    hooks=hooks.replaceAll(op+' #68',op+' L_TILE_ROWS');
  }
  light=word(light,'LIGHT_RESET',s=>{
    s=once(s,`  ldx #0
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
  ldx #10`,`  ldx #0
clear:
  .rep 3
  sta L_STATIC+I*256,x
  .end
  inx
  bne clear
  ldx #155
tail:
  sta L_STATIC+768,x
  dex
  cpx #255
  bne tail
  ldx #10`);
    return once(s,'  ldx #8\nrowflags:','  ldx #10\nrowflags:');
  });
  // Row strip masking already knows its direction. Reuse the same row
  // span lookup directly, avoiding a mode check and an index save per light.
  hooks=word(hooks,'L_QUERY_SPAN',s=>{
    const start=s.indexOf('  lda L_QUERY_AXIS\n  and L_ROW_MASKS,x'),end=s.indexOf('column:',start);
    if(start<0||end<0)throw Error('room light row span changed');
    const row=s.slice(start,end);
    const rowWord='CODE L_QUERY_ROW\n  sta L_QUERY_AXIS\n'+row.replace('  lda L_QUERY_AXIS\n','')+
      'empty: lda #255\n  sta L_LIST\n  lda #0\n  sta L_LIST+1\n  rts\nEND-CODE\n';
    return rowWord+s.slice(0,start)+'  lda L_QUERY_AXIS\n  jmp L_QUERY_ROW\n'+s.slice(end);
  });
  // Three sources are always processed. Direct calls avoid the loop's
  // repeated memory index updates and still permit the helpers to clobber X.
  hooks=word(hooks,'L_MASK_CIRCLES',s=>{
    s=once(s,'  lda #32\n  bne setup\ncolumn:',
      '  lda #32\n  sta L_STRIP_MOD\n  ldx #0\n  jsr rowquery\n  ldx #1\n  jsr rowquery\n  ldx #2\n  jmp rowquery\ncolumn:');
    s=once(s,'  lda #0\n  sta L_INDEX\nsource:\n  ldx L_INDEX\n  lda L_QUERY_MODE\n  beq query',
      '  ldx #0\n  jsr source\n  ldx #1\n  jsr source\n  ldx #2\n  jmp source\nsource:');
    s=once(s,'  jsr L_PART_COLUMN\n  jmp next','  jmp L_PART_COLUMN');
    s=once(s,'query: lda L_BX\n  jsr L_QUERY_SPAN\n  lda L_LIST','rowquery: lda L_BX\n  jsr L_QUERY_ROW\n  jmp span\nquery: lda L_BX\n  jsr L_QUERY_SPAN\nspan: lda L_LIST');
    return once(s,'  jsr L_CLEAR_COUNT\nnext:\n  inc L_INDEX\n  lda L_INDEX\n  cmp #3\n  bne source\n  rts','  jmp L_CLEAR_COUNT\nnext: rts');
  });
  light=word(light,'L_HERO_UPDATE',s=>once(once(s,'  lda L_HERO_HOLD\n  beq move','  lda L_HERO_HOLD\n  beq nohold'),'  sta L_HERO_HOLD\n  lda L_WANTED+1','  sta L_HERO_HOLD\nnohold: lda L_WANTED+1'));
  light=word(light,'L_UPDATE_MOVING',s=>once(s,'  lda #0\n  sta L_OTHER_SOURCES\n  lda L_CUR_SLOT','  lda L_CUR_SLOT'));
  // The published counts alone are CPU RAM so an empty NMI needn't map
  // the work bank. The IRQ-owned ROWADDR is free after PUT_DIRTY.
  hooks=word(hooks,'LIGHT_PUT',s=>{
    s=once(s,'  lda L_RUNS\n  beq done\n  ldx #0','  lda L_RUNS\n  beq done\n  lda MAPPER_BANK\n  pha\n  lda #2\n  sta MAPPER_BANK\n  sta $5116\n  ldx #0');
    s=once(s,'  lda LQ_LEN,x\n  sta L_PUT_LEFT','  tya\n  clc\n  adc LQ_LEN,x\n  sta ROWADDR');
    s=once(s,'  dec L_PUT_LEFT\n  bne tiles','  cpy ROWADDR\n  bne tiles');
    return once(s,'  sta L_RUNS\ndone: rts','  sta L_RUNS\n  pla\n  sta MAPPER_BANK\n  sta $5116\ndone: rts');
  });
  // INIT_SCREEN is called under the lighting bank mapping, just like STREAM.
  engine=word(engine,'INIT_SCREEN',s=>once(s,'  jsr SELECT_DATA\n',''));
}
// Preserve the existing lighting hooks in the real renderer, with both
// normal and second strip paths.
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
let early='';
if(!baseline)engine=word(engine,'RAM_ALIAS',s=>{early=s+'\n';return '';});
const start=engine.indexOf('CODE MOD30');
write('engine-header.fth',engine.slice(0,start)+early);write('engine-light.fth','HEX\n'+engine.slice(start));
write('light-hooks.fth',hooks);write('light.fth',light);
