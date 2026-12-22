local root=assert(os.getenv("ROOT"))
local f=assert(io.open(root.."/build/engine/ram/ram.sym","r"))
local sym={}
for a,n in f:read("a"):gmatch("(%x+) ([^\r\n]+)") do sym[n]=tonumber(a,16) end
f:close()
local function ram(a) return emu.read(a,emu.memType.nesInternalRam) end
local function word(a) return ram(a)|(ram(a+1)<<8) end
local done,frames,irq=false,0,0
emu.addMemoryCallback(function() if ram(sym.MAPPER_BANK)<4 then irq=irq+1 end end,emu.callbackType.exec,sym.IRQ)
emu.addEventCallback(function()
  if done then return end
  frames=frames+1
  if frames<4 then return end
  local result=ram(sym.RB_RESULT)
  if result==0xa5 and word(sym.RB_COUNT)==0x3000 and word(sym.RB_OVERLAP)>0 and irq>0 then
    done=true;print(string.format("PASS: %d RAM round trips, %d overlapping NMIs, %d overlapping IRQs",word(sym.RB_COUNT),word(sym.RB_OVERLAP),irq));emu.stop(0)
  elseif result~=0 or frames>=1000 then
    done=true;print("RAM test result "..result.." after "..frames.." frames");emu.stop(3)
  end
end,emu.eventType.endFrame)
