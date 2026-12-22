local root=assert(os.getenv("ROOT"))
local f=assert(io.open(root.."/build/engine/cart/cart.sym","r"))
local sym={}
for a,n in f:read("a"):gmatch("(%x+) ([^\r\n]+)") do sym[n]=tonumber(a,16) end
f:close()
local frames,done=0,false
emu.addEventCallback(function()
  if done then return end
  frames=frames+1
  local value=emu.read(sym.CART_RESULT,emu.memType.nesInternalRam)
  -- Random internal RAM is cleared by reset before CART_TEST starts.
  if frames<4 then return end
  if value==0xa5 then
    done=true;print("PASS: 128 PRG banks, 1024 latched CHR banks, four independent PRG-RAM banks and aliases");emu.stop(0)
  elseif value~=0 or frames>=150 then
    done=true;print("cartridge test result "..value.." after "..frames.." frames");emu.stop(3)
  end
end,emu.eventType.endFrame)
