-- MesenCE screen pack smoke test against the independently decoded JS fixture ledger.
local root=assert(os.getenv("ROOT"))
local dir=root.."/build/hero/front/"
local function read(name)
  local f=assert(io.open(dir..name,"rb"));local s=f:read("a");f:close();return s
end
local expected,rgb=read("fixture-pixels.bin"),read("fixture-colours.bin")
local sym={}
for a,n in read("front.sym"):gmatch("(%x+) ([^\r\n]+)") do sym[n]=tonumber(a,16) end
local cpu=emu.memType.nesDebug
local function get(n) return emu.read(assert(sym[n]),cpu) end
local function set(n,v) emu.write(assert(sym[n]),v,cpu) end
local count=#expected//61440
local frames,index,phase,before,past=0,0,"boot",0,0
local done=false
local function load()
  before=get("FR_TEST_DONE");set("FR_TEST_ARG",index);set("FR_TEST_CMD",1);phase="wait"
end
local function picture()
  assert(get("FR_TEST_RESULT")==1 and get("FR_SCREEN")==index,"wrong loaded screen")
  local screen=emu.getScreenBuffer()
  for p=1,61440 do
    local c=expected:byte(index*61440+p)
    local r,g,b=rgb:byte(c*3+1,c*3+3)
    local want=(r<<16)|(g<<8)|b
    assert((screen[p]&0xffffff)==want,string.format("screen %d pixel %d,%d",index,(p-1)%256,(p-1)//256))
  end
end
emu.addEventCallback(function()
  if done then return end
  local ok,err=pcall(function()
    frames=frames+1;assert(frames<300,"front timeout")
    if phase=="boot" then if frames>=12 then load() end
    elseif phase=="wait" then
      if get("FR_TEST_DONE")~=before then past=frames;phase="settle" end
    elseif frames>=past+2 then
      picture();index=index+1
      if index==count then done=true;print(string.format("PASS %d screens, %d pixels",count,count*61440));emu.stop(0)
      else load() end
    end
  end)
  if not ok then done=true;print(err);emu.stop(1) end
end,emu.eventType.endFrame)
