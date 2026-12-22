-- MesenCE: boot a randomly initialized console, press START, play 300 pictures.
local root=assert(os.getenv("ROOT"),"ROOT must point to the project")
local file=assert(io.open(root.."/"..(os.getenv("POWER_SYM") or "build/levels/game/game.sym"),"rb"))
local sym={}
for a,n in file:read("a"):gmatch("(%x+) ([^\r\n]+)") do sym[n]=tonumber(a,16) end
file:close()
local expectedRegion=tonumber(os.getenv("EXPECT_REGION") or "")
local targetPictures=expectedRegion and expectedRegion~=0 and 250 or 300
local function checkRegion()
  if expectedRegion then assert(emu.read(assert(sym.REGION),emu.memType.nesDebug)==expectedRegion,"wrong detected region") end
end
local function ram(a) return emu.read(a,emu.memType.nesInternalRam) end
local frame,plays,waited,playAt,base=0,0,nil,nil,nil
local done=false
local function guarded(fn)
  return function(...)
    if done then return end
    local ok,err=pcall(fn,...)
    if not ok then done=true;print(err);emu.stop(3) end
  end
end
emu.addMemoryCallback(guarded(function()
  if ram(sym.MAPPER_BANK)==0x95 and not waited then checkRegion();waited=frame end
end),emu.callbackType.exec,sym["WAIT-START"])
emu.addMemoryCallback(guarded(function() plays=plays+1 end),emu.callbackType.exec,sym["PLAY-STEP"])
emu.addEventCallback(guarded(function()
  local pad={start=false,select=false,a=false,b=false,up=false,down=false,left=false,right=false}
  if playAt then
    local i=frame-playAt
    pad.right=i%100<45;pad.left=i%100>=45 and i%100<90
    pad.a=i%37>=8 and i%37<17
  elseif waited then pad.start=frame>=waited+3 and frame<waited+5 end
  emu.setInput(pad,0)
end),emu.eventType.inputPolled)
emu.addEventCallback(guarded(function()
  frame=frame+1
  if not playAt and plays>0 and ram(sym.LOADING)==0 then playAt=frame;base=plays end
  if playAt and frame-playAt>=targetPictures then
    checkRegion()
    assert(plays-base>30,"logic did not continue")
    local pixels=emu.getScreenBuffer()
    local varied=false
    for i=2,#pixels do if pixels[i]~=pixels[1] then varied=true;break end end
    assert(varied,"uniform screen after play")
    done=true;print(string.format("PASS: boot and START, %d pictures, %d logic steps",targetPictures,plays-base));emu.stop(0)
  end
  assert(frame<1300,"boot/play timed out")
end),emu.eventType.endFrame)
