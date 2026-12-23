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
local rows=byte(data,0x529)
local lookBase=rows==0 and 0xc00 or 0x1000
if rows==0 then rows=34 end
local maxY=rows*16-(lookBase==0x1000 and 207 or 208)
for i=0,42*rows-1 do look[i]=byte(data,lookBase+i) end
-- Cache each used 16x16 look once. Every frame still checks every pixel
-- against the independent current LOOK plane, including the first picture.
local lookPixels,used={},{}
for i=0,42*rows-1 do used[look[i]]=true end
for l=0,12 do used[l]=true end
for l in pairs(used) do
  local e=byte(data,0x400+l)
  local pix={}
  for y=0,15 do for x=0,15 do
    local tile=byte(data,(((y>>3)&1)*2+((x>>3)&1))*256+l)
    pix[y*16+x]=colour(e&63,tile,x&7,y&7,e>>6)
  end end
  lookPixels[l]=pix
end
local backdrop=colour(0,0,0,0,0)
local hud={}
local message="NES ENGINE"
for y=0,23 do for x=0,255 do
  local tile=0
  if y>=8 and y<16 and x>=32 and x<112 then tile=message:byte(((x-32)>>3)+1) end
  hud[y*256+x]=colour(0,tile,x&7,y&7,0)
end end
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
local recent,traceAt,traceCount={},0,0
for _,addr in ipairs{0x2000,0x2001,0x2003,0x2005,0x2006,0x4014,0x5101,0x5104,0x5105,0x5123,0x5127,0x512B,0x5130,0x5200,0x5203,0x5204} do
  emu.addMemoryCallback(function(a,v)
    traceAt=traceAt%80+1
    recent[traceAt]=(a<<8)|v
    traceCount=math.min(80,traceCount+1)
  end,emu.callbackType.write,addr)
end
local pending, ready
local places={{0,0},{416,maxY},{0,maxY},{416,0},{13,7},{205,151}}
local function rnd(k) seed=(seed*1664525+1013904223)&0xffffffff;return seed%k end
emu.addEventCallback(guarded(function()
  if not ready and ram(sym.FRAMES)==0 then return end
  ready=true
  if expectedRegion then assert(emu.read(assert(sym.REGION),emu.memType.nesDebug)==expectedRegion,"wrong detected region") end
  n=n+1
  local cx,cy=word(sym.DISPX),word(sym.DISPY)
  local pixels=emu.getScreenBuffer()
  local bad,first,lines=0,nil,{}
  for y=0,239 do
    local row=y*256
    local wy=y+cy-24
    local mapRow=(wy>>4)*42
    local tileRow=(wy&15)*16
    for x=0,255 do
      local got=pixels[row+x+1]&0xffffff
      local want
      if palBorders and (y==0 or x<2 or x>=254) then want=0
      elseif y<24 then want=hud[row+x]
      elseif x<8 or y>=231 then want=backdrop
      else
        local wx=x+cx
        local l=look[mapRow+(wx>>4)]
        want=lookPixels[l][tileRow+(wx&15)]
      end
      if got~=want then
        bad=bad+1;lines[y]=(lines[y] or 0)+1
        first=first or string.format("Mismatch frame %d camera %d,%d pixel %d,%d: %06x != %06x",n,cx,cy,x,y,got,want)
      end
    end
  end
  if bad>0 then
    local groups={};for y=0,239 do if lines[y] then groups[#groups+1]=string.format("%d:%d",y,lines[y]) end end
    print(string.format("%d mismatched pixels; lines %s; FRAMES=%d READY=%d",bad,table.concat(groups,","),ram(sym.FRAMES),ram(sym.READY)))
    local live={};for i=0,63 do local y=emu.read(4*i,emu.memType.nesSpriteRam);if y<240 then live[#live+1]=string.format("%d:%02x",i,y) end end
    local trace={}
    for i=1,traceCount do
      local v=recent[(traceAt-traceCount+i-1)%80+1]
      trace[i]=string.format("%04x=%02x",v>>8,v&255)
    end
    print("OAM visible Y: "..table.concat(live,","));print("recent register writes: "..table.concat(trace,","))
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
    pending={x=math.min(41,(cx>>4)+rnd(16)),y=math.min(rows-1,(cy>>4)+rnd(13)),l=rnd(13)}
    set(sym.CELLX,pending.x);set(sym.CELLY,pending.y);set(sym.NEWLOOK,pending.l);set(sym.NEWKIND,rnd(2))
    setw(sym.REQUEST,1)
  end
  assert(n<400+(rows-34)*10,"camera test did not complete")
end),emu.eventType.endFrame)
end
local ok,err=pcall(run)
if not ok then print(err);emu.stop(3) end
