const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {buildScreens}=require('./art-screen-pack');
const {decodePng}=require('./art-png');
const {rgbOf}=require('./art-colour');
function check(root,out){
  const repeat=path.join(path.dirname(out),'repeat-P2-screens');buildScreens(root,repeat);
  for(const name of fs.readdirSync(repeat))assert(fs.readFileSync(path.join(repeat,name)).equals(fs.readFileSync(path.join(out,name))),name+' deterministic output');
  const file=n=>fs.readFileSync(path.join(out,n)),layout=JSON.parse(file('screens.json')),chunks=[];let pixels=0,bank=152;
  for(const entry of layout.entries){
    const {name,banks,physicalBase4K,exramBase}=entry,chr=file(name+'.chr'),nam=file(name+'.nam'),ex=file(name+'.exram'),pal=file(name+'.pal'),im=decodePng(file(name+'.png'));
    assert.equal(physicalBase4K,bank);assert.equal(exramBase,bank-128);assert.equal(chr.length,banks*4096);assert.equal(nam.length,960);assert.equal(ex.length,960);assert.equal(pal.length,32);assert.equal(im.w,256);assert.equal(im.h,240);
    for(let p=0;p<8;p++)assert.equal(pal[p*4],pal[0],name+' universal backdrop mirror');
    for(let i=0;i<960;i++){
      const tile=nam[i],local=ex[i]&63,p=ex[i]>>6;assert(local<banks);const at=local*4096+tile*16;
      for(let y=0;y<8;y++)for(let x=0;x<8;x++){
        const v=(chr[at+y]>>(7-x)&1)|((chr[at+8+y]>>(7-x)&1)<<1),offset=((Math.floor(i/32)*8+y)*256+i%32*8+x)*4;
        assert.deepEqual([...im.data.subarray(offset,offset+3)],rgbOf(pal[4*p+v]));assert.equal(im.data[offset+3],255);pixels++;
      }
    }
    chunks.push(chr);bank+=banks;
  }
  const title=layout.entries.find(e=>e.name==='title'),room=title.room;
  assert.deepEqual(room.doors.map(d=>d.name),['start','scores','shortcut5','shortcut9','shortcut13']);
  for(const d of room.doors){assert.equal(d.col*16,d.x);assert.equal(d.row*16,d.y);assert(d.x>=16&&d.x+16<=240&&d.y<192);}
  assert.equal(room.heroStart.x,room.rope.x);assert(room.heroStart.y>=room.rope.top&&room.heroStart.y<=room.rope.bottom);
  // Verify the actual source-colour boundaries, including the opaque
  // volcano backdrop and the hill behind each plant.
  function checkColours(name,sourceColours,allowed){
    const original=decodePng(file(name+'-source.png')),nes=decodePng(file(name+'.png')),expected=allowed.map(c=>Buffer.from(rgbOf(c)).toString('hex'));
    let count=0;
    for(let i=0;i<original.data.length;i+=4){
      if(!sourceColours.includes(original.data.subarray(i,i+3).toString('hex')))continue;
      assert(expected.includes(nes.data.subarray(i,i+3).toString('hex')),name+' colour boundary at pixel '+i/4);count++;
    }
    assert(count>0,name+' source colours absent');return count;
  }
  const volcano=file('ending2.pal');assert.equal(volcano[0],0x07);
  assert.deepEqual([...volcano.subarray(8,12)],[0x07,0x17,0x16,0x27]);
  assert.equal(volcano[7],0x30);assert.equal(volcano[6],0x21);assert.equal(volcano[15],0x21);
  const mountainPixels=checkColours('ending2',['21100a','361a10','632f1d','784512'],[0x07,0x17]);
  const skyPixels=checkColours('ending2',['3d84d1','649cdb','88b4e3','a0c2e9'],[0x11,0x21]);
  const hillPixels=checkColours('ending3',['632f1d','8f551b'],[0x07,0x17]);
  checkColours('ending3',['000000'],[0x0f]);
  const sandPixels=checkColours('ending3',['fbd562','ab9b41'],[0x27,0x37]);
  console.log(`Verified ${mountainPixels} mountain, ${skyPixels} sky, ${hillPixels} hill, ${sandPixels} sand pixels retain intended shades.`);
  assert(bank<=188);assert.deepEqual(file('screens.chr'),Buffer.concat(chunks));assert.equal(layout.usedBanks,bank-152);
  console.log(`${layout.entries.length} screens, ${pixels} decoded pixels, ${fs.readdirSync(repeat).length} byte-identical files, ${layout.usedBanks} banks`);
}
if(require.main===module)check(...process.argv.slice(2));
module.exports={check};
