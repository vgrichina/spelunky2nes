-- Regional CHR, palettes, HUD and OAM against the independent geometric ledger.
local root=assert(os.getenv("ROOT"))
local dir="build/engine/areas"
local function read(name)
  local f=assert(io.open(root.."/"..dir.."/"..name,"rb"))
  local s=f:read("a");f:close();return s
end
local expected,rgb=read("area-expected.bin"),read("nes-colours.bin")
local sym={}
for a,n in read("area.sym"):gmatch("(%x+) ([^\r\n]+)") do sym[n]=tonumber(a,16) end
local function ram(a) return emu.read(a,emu.memType.nesInternalRam) end
local function get(n) local a=sym[n];return ram(a)|(ram(a+1)<<8) end
local function set(n,v)
  local a=sym[n]
  emu.write(a,v&255,emu.memType.nesInternalRam)
  emu.write(a+1,v>>8,emu.memType.nesInternalRam)
end
local order={0,1,2,3,4,0}
local regions={0,0,1,1,2}
local first={5,64,97,105,113}
local counts={4,8,8,8,8}
local spriteBase={32,144,20,116,20}
local writes,high,hud=0,0,0
local active={}
emu.addMemoryCallback(function(a,v) writes=writes+1;high=v end,emu.callbackType.write,0x5130)
emu.addMemoryCallback(function(a,v) hud=v end,emu.callbackType.write,0x512b)
for a=0x5120,0x5127 do
  emu.addMemoryCallback(function(addr,v) active[addr-0x5120]=v end,emu.callbackType.write,a)
end
local function compare(i,area,group)
  local base=spriteBase[area+1]
  local want={};for slot=0,7 do want[slot]=base+slot end
  if group>=0 then want[0]=base+8;want[7]=base+9 end
  if group==0 then want[5]=base+11;want[6]=base+10 end
  for slot=0,7 do assert(active[slot]==want[slot],"wrong sprite bank") end
  assert(hud==(regions[area+1]==0 and 3 or 255),"wrong HUD bank")
  local screen=emu.getScreenBuffer()
  for p=1,61440 do
    local c=expected:byte((i-1)*61440+p)
    local a,b,d=rgb:byte(c*3+1,c*3+3)
    local want=(a<<16)|(b<<8)|d
    if (screen[p]&0xffffff)~=want then
      error(string.format("area %d group %d pixel %d,%d",area,group,(p-1)%256,(p-1)//256))
    end
  end
end
local frames,index,group,phase,before,past=0,0,-1,"boot",0,0
local done=false
local function beginArea()
  index=index+1
  if index>#order then done=true;print("PASS: six area loads, 18 pictures, 1105920 pixels");emu.stop(0);return end
  local area=order[index]
  group=-1;before=get("AD_DONE");past=writes
  set("AD_AREA",area);set("AD_PAGE",counts[area+1]-1);set("AD_GO",1);phase="wait"
end
emu.addEventCallback(function()
  if done then return end
  local ok,err=pcall(function()
    frames=frames+1;assert(frames<600,"area timeout")
    if phase=="boot" then if frames>=8 then beginArea() end
    elseif phase=="wait" then
      if get("AD_DONE")~=before then phase="picture" end
    elseif phase=="picture" then
      local area=order[index]
      assert(writes==past+1 and high==regions[area+1],"region not selected once")
      if group==-1 then
        assert(get("AD_RESULT")==65535 and get("AD_FLAGS")==0x40+area)
        assert(get("AD_FIRST_BANK")==0x80+first[area+1])
        assert(get("AD_BANK")==0x80+first[area+1]+counts[area+1]-1)
        assert(get("AD_BAD_PAGE")==0)
      end
      compare((index-1)*3+group+2,area,group)
      if group==1 then beginArea()
      else group=group+1;before=get("AD_DONE");set("AD_GROUP",group);set("AD_GO",2);phase="wait" end
    end
  end)
  if not ok then done=true;print(err);emu.stop(3) end
end,emu.eventType.endFrame)
