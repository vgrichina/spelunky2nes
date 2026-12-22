const fs=require('fs');
const path=require('path');
const OVERRIDES=path.join(__dirname,'../overrides');
function digits(name,w,h){
  const file=path.join(OVERRIDES,name+'.txt');
  if(!fs.existsSync(file))return null;
  const lines=fs.readFileSync(file,'utf8').trim().split(/\r?\n/);
  if(lines.length!==h||lines.some(l=>l.length!==w||/[^0-3]/.test(l)))throw Error(`Invalid override ${name} (expected ${w} x ${h})`);
  return Buffer.from(lines.join(''), 'ascii').map(v=>v-48);
}
module.exports={digits,OVERRIDES};
