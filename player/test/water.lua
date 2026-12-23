-- Independent geometric surface reference from the JS test, end-of-picture checks.
local root=assert(os.getenv("ROOT"))
local function read(name)
  local f=assert(io.open(root.."/build/engine/water/"..name,"rb"))
  local s=f:read("a");f:close();return s
end
local expected,rgb=read("water-expected.bin"),read("nes-colours.bin")
local sym={}
for a,n in read("water.sym"):gmatch("(%x+) ([^\r\n]+)") do sym[n]=tonumber(a,16) end
local function ram(a) return emu.read(a,emu.memType.nesInternalRam) end
local function get(n) local a=sym[n];return ram(a)|(ram(a+1)<<8) end
local function set(n,v)
  local a=sym[n]
  emu.write(a,v&255,emu.memType.nesInternalRam)
  emu.write(a+1,v>>8,emu.memType.nesInternalRam)
end
local function compare(behind,colour)
  local index=(behind and 2 or 0)+(colour==38 and 1 or 0)
  local screen=emu.getScreenBuffer()
  local attr=emu.read(2,emu.memType.nesSpriteRam)
  assert((attr&32)==(behind and 32 or 0),"sprite layer")
  for p=1,61440 do
    local c=expected:byte(index*61440+p)
    local a,b,d=rgb:byte(c*3+1,c*3+3)
    local want=(a<<16)|(b<<8)|d
    if (screen[p]&0xffffff)~=want then
      error(string.format("water pixel %d,%d phase %d layer %d",(p-1)%256,(p-1)//256,colour,index))
    end
  end
end
local frames,pictures,count,before,phase=0,0,0,0,"boot"
local frozen,done
local function command(op,nextPhase)
  before=get("W_DONE");set("W_GO",op);phase="wait";frozen=nextPhase
end
local function colour() return get("TICKS")&8~=0 and 38 or 6 end
local stopColour,busyColour
emu.addEventCallback(function()
  if done then return end
  local ok,err=pcall(function()
    frames=frames+1;assert(frames<250,"water timeout")
    if phase=="boot" then
      if frames<10 or ram(sym.FRAMES)==0 then return end
      assert(get("W_VALID")==65535 and get("W_INVALID")==0)
      phase="front";count=0
    elseif phase=="wait" then
      if get("W_DONE")~=before then phase="settle" end
    elseif phase=="settle" then
      phase=frozen;count=0
      if phase=="off" then stopColour=colour() end
    elseif phase=="front" or phase=="behind" then
      compare(phase=="behind",colour())
      pictures=pictures+1;count=count+1
      if count==32 then
        if phase=="front" then command(2,"behind")
        else
          busyColour=colour();count=0;phase="busy"
          emu.write(sym.QREADY,32,emu.memType.nesInternalRam)
        end
      end
    elseif phase=="busy" then
      compare(true,busyColour);pictures=pictures+1;count=count+1
      if count==10 then
        emu.write(sym.QREADY,0,emu.memType.nesInternalRam)
        phase="resume"
      end
    elseif phase=="resume" then
      compare(true,colour());pictures=pictures+1
      command(1,"disable")
    elseif phase=="disable" then
      -- Capture the actual phase at the point the optional hook is disabled.
      command(3,"off")
    elseif phase=="off" then
      -- A command can finish just after the last NMI; use the first
      -- frozen picture to determine the retained colour, then demand it.
      if count==0 then
        local a=emu.getScreenBuffer()
        local function matches(c)
          local index=c==38 and 1 or 0
          for p=1,61440 do
            local k=expected:byte(index*61440+p)
            local r,g,b=rgb:byte(k*3+1,k*3+3)
            if (a[p]&0xffffff)~=((r<<16)|(g<<8)|b) then return false end
          end
          return true
        end
        stopColour=matches(6) and 6 or 38
      end
      compare(false,stopColour)
      pictures=pictures+1;count=count+1
      if count==24 then done=true;print(string.format("PASS: %d water pictures, %d pixels, front/behind, busy deferral, catch-up and disabled phase",pictures,pictures*61440));emu.stop(0) end
    end
  end)
  if not ok then done=true;print(err);emu.stop(3) end
end,emu.eventType.endFrame)
