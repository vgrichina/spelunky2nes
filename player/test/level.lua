-- MesenCE check: compare each published picture to the synthetic map.
local function run()
local root = assert(os.getenv("ROOT"), "ROOT must point to the project")
local function read(path)
  local f = assert(io.open(root.."/"..path, "rb"))
  local data = f:read("a")
  f:close()
  return data
end
local dir=os.getenv("LEVEL_DIR") or "build/engine/forth"
local sym={}
for a,n in read(dir.."/level.sym"):gmatch("(%x+) ([^\r\n]+)") do sym[n]=tonumber(a,16) end
local expectedRegion=tonumber(os.getenv("EXPECT_REGION") or "")
local palBorders=os.getenv("EXPECT_BORDER")=="1"
local chr = read(dir.."/test.chr")
local data = read(dir.."/test-data.bin")
local rgb = read(dir.."/nes-colours.bin")
local function byte(s, n) return s:byte(n + 1) end
local function colour(bank, tile, x, y, pal)
  local a = bank * 4096 + tile * 16 + y
  local pixel = ((byte(chr,a) >> (7-x)) & 1) | (((byte(chr,a+8) >> (7-x)) & 1) << 1)
  local code = byte(data,0x500 + (pixel == 0 and 0 or pal*4+pixel))
  return (byte(rgb,code*3) << 16) | (byte(rgb,code*3+1) << 8) | byte(rgb,code*3+2)
end
local look = {}
for i=0,42*34-1 do look[i]=byte(data,0xc00+i) end
local function expected(x,y,cx,cy)
  if palBorders and (y==0 or x<2 or x>=254) then return 0 end
  if y < 24 then
    local tile = 0
    if y >= 8 and y < 16 and x >= 32 and x < 112 then tile = ("NES ENGINE"):byte(((x-32) >> 3)+1) end
    return colour(0,tile,x & 7,y & 7,0)
  end
  if x < 8 or y >= 231 then return colour(0,0,0,0,0) end
  x=x+cx; y=y+cy-24
  local l=look[(y>>4)*42+(x>>4)]
  local e=byte(data,0x400+l)
  local tile=byte(data,(((y>>3)&1)*2+((x>>3)&1))*256+l)
  return colour(e & 63,tile,x & 7,y & 7,e>>6)
end
local function ram(a) return emu.read(a,emu.memType.nesInternalRam) end
local function word(a) return ram(a) | (ram(a+1)<<8) end

local done=false
local function guarded(fn)
  return function(...)
    if done then return end
    local ok,err=pcall(fn,...)
    if not ok then done=true;print(err);emu.stop(3) end
  end
end
local function set(a,b) emu.write(a,b,emu.memType.nesInternalRam) end
local function setw(a,b) set(a,b&255);set(a+1,b>>8) end
local n, place, edits, seed = 0, 1, 0, 123
local recent={}
for _,addr in ipairs{0x2000,0x2001,0x2003,0x2005,0x2006,0x4014,0x5101,0x5104,0x5105,0x5123,0x5127,0x512B,0x5130,0x5200,0x5203,0x5204} do
  emu.addMemoryCallback(function(a,v)
    recent[#recent+1]=string.format("%04x=%02x",a,v)
    if #recent>80 then table.remove(recent,1) end
  end,emu.callbackType.write,addr)
end
local pending, ready
local places={{0,0},{416,336},{0,336},{416,0},{13,7},{205,151}}
local function rnd(k) seed=(seed*1664525+1013904223)&0xffffffff;return seed%k end
emu.addEventCallback(guarded(function()
  if not ready and ram(sym.FRAMES)==0 then return end
  ready=true
  if expectedRegion then assert(emu.read(assert(sym.REGION),emu.memType.nesDebug)==expectedRegion,"wrong detected region") end
  n=n+1
  local cx,cy=word(sym.DISPX),word(sym.DISPY)
  local pixels=emu.getScreenBuffer()
  local bad,first,lines=0,nil,{}
  for y=0,239 do for x=0,255 do
    local got=pixels[y*256+x+1] & 0xffffff
    local want=expected(x,y,cx,cy)
    if got~=want then
      bad=bad+1;lines[y]=(lines[y] or 0)+1
      first=first or string.format("Mismatch frame %d camera %d,%d pixel %d,%d: %06x != %06x",n,cx,cy,x,y,got,want)
    end
  end end
  if bad>0 then
    local groups={};for y=0,239 do if lines[y] then groups[#groups+1]=string.format("%d:%d",y,lines[y]) end end
    print(string.format("%d mismatched pixels; lines %s; FRAMES=%d READY=%d",bad,table.concat(groups,","),ram(sym.FRAMES),ram(sym.READY)))
    local live={};for i=0,63 do local y=emu.read(4*i,emu.memType.nesSpriteRam);if y<240 then live[#live+1]=string.format("%d:%02x",i,y) end end
    print("OAM visible Y: "..table.concat(live,","));print("recent register writes: "..table.concat(recent,","))
    local state=emu.getState();local ppu=state.ppu or {};local cpu=state.cpu or {}
    print("endFrame PPU scanline="..tostring(ppu.scanline).." dot="..tostring(ppu.cycle).." PC="..tostring(cpu.pc))
    error(first)
  end
  if pending and word(sym.REQUEST)==0 then
    assert(word(sym.ACCEPTED)==65535,"change rejected")
    look[pending.y*42+pending.x]=pending.l
    edits=edits+1
    pending=nil
  end
  if n==1 then setw(sym.PADMODE,1) end
  local target=places[place]
  if cx==target[1] and cy==target[2] and not pending then
    place=place+1
    if place>#places then
      print(string.format("%d pictures, %d pixels matched, %d edits, %d border/interior positions",n,n*61440,edits,#places))
      done=true;emu.stop(0);return
    end
    target=places[place]
  end
  setw(sym.TARGETX,target[1]);setw(sym.TARGETY,target[2])
  if n%6==0 and not pending then
    pending={x=math.min(41,(cx>>4)+rnd(16)),y=math.min(33,(cy>>4)+rnd(13)),l=rnd(13)}
    set(sym.CELLX,pending.x);set(sym.CELLY,pending.y);set(sym.NEWLOOK,pending.l);set(sym.NEWKIND,rnd(2))
    setw(sym.REQUEST,1)
  end
  assert(n<400,"camera test did not complete")
end),emu.eventType.endFrame)
end
local ok,err=pcall(run)
if not ok then print(err);emu.stop(3) end
