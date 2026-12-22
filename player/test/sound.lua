-- Headless MesenCE check of the same register plan as the JavaScript test.
local function run()
  local root=assert(os.getenv("ROOT"),"ROOT must point to the project")
  local dir=root.."/build/gen/forth/"
  local sym={}
  for l in io.lines(dir.."sound.sym") do sym[l:sub(6)]=tonumber(l:sub(1,4),16) end
  local plan={}
  for l in io.lines(dir.."sound-plan.txt") do
    local values={}
    for v in l:gmatch("%d+") do values[#values+1]=tonumber(v) end
    assert(#values>=3 and (#values-3)%2==0,"bad plan row")
    plan[#plan+1]=values
  end
  local cpu=emu.cpuType.nes
  local mem=emu.memType.nesInternalRam
  local function guarded(fn)
    return function(...)
      local ok,err=pcall(fn,...)
      if not ok then print(err);emu.stop(3) end
    end
  end
  local index,actual,started=0,{},nil
  local peak,peakPair,previous,total=0,0,0,0
  local function queue(row)
    if row[1]~=0 then emu.write(sym.DEMO_REQUEST,row[1],mem) end
    if row[2]~=0 then emu.write(sym.DEMO_SONG_REQUEST,row[2],mem) end
    if row[3]~=0 then emu.write(sym.DEMO_STOP_REQUEST,row[3],mem) end
  end
  local function wrote(address,value)
    if not started then return end
    actual[#actual+1]=address;actual[#actual+1]=value
  end
  emu.addMemoryCallback(guarded(wrote),emu.callbackType.write,0x4000,0x4017,cpu)
  emu.addMemoryCallback(guarded(wrote),emu.callbackType.write,0x5000,0x5015,cpu)
  emu.addMemoryCallback(guarded(function()
    if index==0 then return end
    actual={};started=emu.getState()["cpu.cycleCount"]
  end),emu.callbackType.exec,sym.SOUND_TICK,sym.SOUND_TICK,cpu)
  emu.addMemoryCallback(guarded(function()
    if index>0 then
      assert(started,"tick start callback missing")
      local cycles=emu.getState()["cpu.cycleCount"]-started
      started=nil
      local row=plan[index]
      assert(#actual==#row-3,string.format("tick %d: expected %d values, got %d",index,#row-3,#actual))
      for i,v in ipairs(actual) do
        assert(v==row[i+3],string.format("tick %d write value %d: got %d, expected %d",index,i,v,row[i+3]))
      end
      assert(emu.read(sym.DEMO_BANK_READ,mem)==0x5a,"main bank not restored")
      peak=math.max(peak,cycles);peakPair=math.max(peakPair,previous+cycles);previous=cycles;total=total+cycles
    end
    index=index+1
    if index>#plan then
      print(string.format("%d sound ticks matched; max %d cycles, max pair %d, mean %.1f",#plan,peak,peakPair,total/#plan))
      assert(peakPair<3000,"two-tick sound budget exceeded")
      emu.stop(0);return
    end
    queue(plan[index])
  end),emu.callbackType.exec,sym.DEMO_AFTER_SOUND,sym.DEMO_AFTER_SOUND,cpu)
end
local ok,err=pcall(run)
if not ok then print(err);emu.stop(3) end
