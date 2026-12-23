-- Shared MesenCE reference for the cosmetic shake fixture, enabled by SHAKE_TEST.
return function(sym,guard)
  if os.getenv("SHAKE_TEST")~="1" then
    return {split=function()return 0 end,drawn=function()return 0 end,finish=function()end}
  end
  local function get(name)
    local a=assert(sym[name],name)
    local t=a>=0x6000 and emu.memType.nesDebug or emu.memType.nesInternalRam
    return emu.read(a,t)
  end
  local function word(name)
    local a=sym[name];return get(name)|(emu.read(a+1,emu.memType.nesInternalRam)<<8)
  end
  local steps,requests,up,down,idle,clipped,extended,retained=0,0,0,0,0,0,0,0
  local count,seed,phase,delta,published,drawn,ready
  local expectedX,expectedY
  local function reset()
    count,seed,phase,delta,published,drawn,ready=0,0xa7,0,0,0,0,false
    expectedX,expectedY=nil,nil
  end
  reset()
  local function on(name,f)
    emu.addMemoryCallback(guard(f),emu.callbackType.exec,assert(sym[name],name))
  end
  local function camera(axis)
    local old,goal,max,speed=word("CAM"..axis),word("TARGET"..axis),word("MAX"..axis),get("CAMSTEP")
    if goal>=32768 then goal=goal-65536 end
    goal=math.max(0,math.min(max,goal))
    return old+math.max(-speed,math.min(speed,goal-old))
  end
  on("SETUP",reset)
  on("TEST_SHAKE_REQUEST",function()
    assert(word("TEST_SHAKE_ORDERS_RESULT")==0x0a0a and word("TEST_SHAKE_DIRECT_RESULT")==3,"shake duration order")
    expectedX,expectedY=camera("X"),camera("Y")
    local i=steps%40
    local n=i==0 and 32 or i==11 and 5 or i==12 and 20 or i==15 and 18 or nil
    if n~=nil then
      emu.write(sym.TEST_SHAKE,n+1,emu.memType.nesInternalRam)
      emu.write(sym.TEST_SHAKE+1,0,emu.memType.nesInternalRam)
      if n>count then extended=extended+1 else retained=retained+1 end
      count=math.max(count,n);requests=requests+1
    end
  end)
  on("SHAKE_TICK",function()
    if expectedX then assert(word("CAMX")==expectedX and word("CAMY")==expectedY,"shake changed the camera") end
    expectedX,expectedY=nil,nil
    assert(get("SHAKE_COUNT")==count,"SHAKE request not accepted")
    steps=steps+1
    if count==0 then delta=0;idle=idle+1;return end
    count=count-1;seed=(seed>>1)~((seed&1)==1 and 0xb8 or 0);phase=phase~1
    local magnitude=(seed&7)+1
    local cy=word("CAMY");local fine=cy%8
    local limit=phase==1 and math.min(8,word("MAXY")-cy,(get("ATOMIC")~=0 and 27 or 30)*8-207-fine) or fine
    delta=math.min(magnitude,limit)*(phase==1 and 1 or -1)
    if magnitude>limit then clipped=clipped+1 end
    if delta<0 then up=up+1 elseif delta>0 then down=down+1 end
  end)
  on("SCROLL_REGS",function()
    assert(get("SHAKE_COUNT")==count and get("SHAKE_RANDOM")==seed and get("SHAKE_PHASE")==phase and get("SHAKE_DELTA")== (delta&255),"shake state differs from model")
    assert(get("CTILE")==word("CAMX")>>3 and get("RTILE")==word("CAMY")>>3 and get("R30")==((word("CAMY")>>3)%30),"shake altered the camera ring")
  end)
  on("PUT_DIRTY",function()if (get("READY")&0x40)==0 then published=delta;ready=true end end)
  local function split()
    if not ready then return 0 end
    drawn=published
    local y=(word("DISPY")+drawn)%240
    assert(get("IRQY")==y and get("IRQHI")==(((y&7)<<4)|(y>>6)) and get("IRQLO")==(((y>>3&7)<<5)|(word("DISPX")>>3&31)),"shake scroll publication")
    return drawn
  end
  return {split=split,drawn=function()return drawn end,finish=function()
    assert(requests>0 and extended>0 and retained>0 and up>0 and down>0 and idle>0 and clipped>0,"shake coverage")
    print(string.format("Shake: %d steps, %d requests, %d up, %d down, %d clipped, %d idle",steps,requests,up,down,clipped,idle))
  end}
end
