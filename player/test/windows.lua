-- MesenCE counterpart to windows.js. The ledger was independently compared
-- to the supplied legacy frames and carries the complete expected mapping.
local root=assert(os.getenv("ROOT"))
local dir=os.getenv("WINDOW_DIR") or "build/engine/windows"
local function read(name)
  local f=assert(io.open(root.."/"..dir.."/"..name,"rb"));local s=f:read("a");f:close();return s
end
local data,chr,rgb=read("window-data.bin"),read("window.chr"),read("nes-colours.bin")
local ledger=read("window-cases.bin")
local sym={}
for a,n in read("window.sym"):gmatch("(%x+) ([^\r\n]+)") do sym[n]=tonumber(a,16) end
local function byte(s,n) return s:byte(n+1) end
local function ram(a) return emu.read(a,emu.memType.nesInternalRam) end
local function set(a,v) emu.write(a,v,emu.memType.nesInternalRam) end
local function word(a) return ram(a)|(ram(a+1)<<8) end
local function colour(index)
  local c=byte(data,0x500+index)
  return (byte(rgb,c*3)<<16)|(byte(rgb,c*3+1)<<8)|byte(rgb,c*3+2)
end
local function pixel(a,x)
  return ((byte(chr,a)>>(7-x))&1)|(((byte(chr,a+8)>>(7-x))&1)<<1)
end
local base,opaque={},{}
for y=0,239 do for x=0,255 do
  local p,pal=0,0
  if y>=8 and y<16 and x>=32 and x<112 then
    p=pixel(("NES ENGINE"):byte(((x-32)>>3)+1)*16+(y&7),x&7)
  end
  if y>=24 and y<231 and x>=8 then
    local wy=y-24;local l=byte(data,0xc00+(wy>>4)*42+(x>>4));local e=byte(data,0x400+l)
    local t=byte(data,(((wy>>3)&1)*2+((x>>3)&1))*256+l)
    p=pixel((e&63)*4096+t*16+(wy&7),x&7);pal=e>>6
  end
  local at=y*256+x+1;base[at]=colour(p==0 and 0 or pal*4+p);opaque[at]=p
end end
local function compare(oam,banks,index)
  local expected={};table.move(base,1,#base,1,expected)
  local seen={}
  for y=24,230 do
    local count=0
    for i=0,63 do
      local pos=i*4+1;local oy,t,a,ox=oam:byte(pos,pos+3)
      if y>oy and y<=oy+16 then
        count=count+1;if count>8 then break end
        for x=math.max(8,ox),math.min(255,ox+7) do
          if seen[x]~=y then
            local sx,sy=x-ox,y-oy-1
            if a&64~=0 then sx=7-sx end
            if a&128~=0 then sy=15-sy end
            local slot=(t&1)*4+(t>>6)
            local addr=banks:byte(slot+1)*1024+((t&0x3e)+(sy>>3))*16+(sy&7)
            local p=pixel(addr,sx)
            if p~=0 then
              seen[x]=y;local at=y*256+x+1
              if opaque[at]==0 or a&32==0 then expected[at]=colour(16+(a&3)*4+p) end
            end
          end
        end
      end
    end
  end
  local screen=emu.getScreenBuffer()
  for i=1,61440 do
    local got=screen[i]&0xffffff
    if got~=expected[i] then error(string.format("case %d pixel %d,%d: %06x != %06x",index,(i-1)%256,(i-1)//256,got,expected[i])) end
  end
end
local done=false
local function guarded(fn)
  return function(...)
    if done then return end
    local ok,err=pcall(fn,...)
    if not ok then done=true;print(err);emu.stop(3) end
  end
end
local count=byte(ledger,0)|(byte(ledger,1)<<8)
local index,phase,writes=0,"boot",0
local active={}
for slot=0,7 do
  emu.addMemoryCallback(function(a,v) active[a-0x5120]=v;writes=writes+1 end,emu.callbackType.write,0x5120+slot)
end
local function bankString()
  local b={};for i=0,7 do b[i+1]=active[i] or 0 end;return string.char(table.unpack(b))
end
local function actualOam()
  local o={};for i=0,255 do o[i+1]=string.char(emu.read(i,emu.memType.nesSpriteRam)) end;return table.concat(o)
end
local previous,oldOam,before,writeStart,hold,wantOam,wantBanks,wantAccept,frames
frames=0
local function beginCase()
  index=index+1
  if index>count then
    done=true;print(string.format("PASS: %d window pictures, %d pixels, staged and delayed CHR/OAM intact",count,count*61440));emu.stop(0);return
  end
  local at=2+(index-1)*331
  local n,reserve,h=ledger:byte(at+1,at+3)
  hold=h;wantAccept=ledger:sub(at+60,at+67);wantBanks=ledger:sub(at+68,at+75);wantOam=ledger:sub(at+76,at+331)
  before=word(sym.WD_DONE);writeStart=writes
  for i=0,55 do set(sym.WD_LIST+i,byte(ledger,at+3+i)) end
  set(sym.WD_COUNT,n);set(sym.WD_RESERVE,reserve);set(sym.WD_RELEASE,0);set(sym.WD_GO,1)
  phase="stage"
end
emu.addEventCallback(guarded(function()
  frames=frames+1;assert(frames<count*8+100,"window test timeout")
  if phase=="boot" then
    if ram(sym.FRAMES)==0 or ram(sym.READY)~=0 then return end
    previous=bankString();assert(previous==string.char(32,33,34,35,36,37,38,39));oldOam=actualOam();beginCase()
  elseif phase=="stage" or phase=="hold" then
    if ram(sym.WD_STAGED)==0 then return end
    assert(writes==writeStart and bankString()==previous,"stage changed active CHR")
    assert(actualOam()==oldOam,"stage changed active OAM")
    if phase=="stage" then
      for i=0,7 do
        assert(ram(sym.WD_ACCEPT+i)==byte(wantAccept,i),"wrong window admission")
        assert(emu.read(sym.SPRITE_CHR_NEXT+i,emu.memType.nesDebug)==byte(wantBanks,i),"wrong staged bank")
      end
      phase="hold"
    elseif hold>0 then hold=hold-1 end
    if hold==0 then set(sym.WD_RELEASE,1);phase="commit" end
  elseif phase=="commit" and word(sym.WD_DONE)~=before then
    assert(writes==writeStart+8 and bankString()==wantBanks,"window registers did not commit together")
    local oam=actualOam()
    for i=0,63 do
      local at=i*4
      assert(byte(oam,at)==byte(wantOam,at),"wrong OAM Y")
      if byte(wantOam,at)<240 then for j=1,3 do
        local mask=j==2 and 0xe3 or 255
        assert((byte(oam,at+j)&mask)==(byte(wantOam,at+j)&mask),"wrong committed sprite")
      end end
    end
    compare(wantOam,wantBanks,index)
    previous=wantBanks;oldOam=oam;beginCase()
  end
end),emu.eventType.endFrame)
