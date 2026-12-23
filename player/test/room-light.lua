-- Independent MesenCE check of the unified bank-2 lighting ROM.
local function run()
  local root=assert(os.getenv("ROOT"),"ROOT must name the project")
  local rows=tonumber(os.getenv("LIGHT_ROWS") or "42")
  assert(rows==34 or rows==38 or rows==42)
  local dir=root.."/build/engine/room-light/"
  local function read(name)
    local f=assert(io.open(dir..name,"rb"));local s=assert(f:read("a"));f:close();return s
  end
  local data,chr,rgb=read("test-data.bin"),read("test.chr"),read("nes-colours.bin")
  local sym={}
  for a,name in read("banked/light.sym"):gmatch("(%x+) ([^\r\n]+)") do sym[name]=tonumber(a,16) end
  local function byte(s,i)return s:byte(i+1) end
  local function ram(name)return emu.read(sym[name],emu.memType.nesInternalRam) end
  local function word(name)return ram(name)|(emu.read(sym[name]+1,emu.memType.nesInternalRam)<<8) end
  local function setw(name,v)
    local a=sym[name];emu.write(a,v&255,emu.memType.nesInternalRam);emu.write(a+1,v>>8,emu.memType.nesInternalRam)
  end
  local function colour(c)return (byte(rgb,c*3)<<16)|(byte(rgb,c*3+1)<<8)|byte(rgb,c*3+2) end
  local base=colour(byte(data,0x500))
  local kind,look,pixels={},{},{}
  for i=0,42*rows-1 do kind[i]=byte(data,0x600+i);look[i]=byte(data,0x1000+i) end
  for l=0,13 do
    local e=byte(data,0x400+l);local p={}
    for y=0,15 do for x=0,15 do
      local t=byte(data,(((y>>3)&1)*2+((x>>3)&1))*256+l)
      local a=(e&63)*4096+t*16+(y&7);local shift=7-(x&7)
      local v=((byte(chr,a)>>shift)&1)|(((byte(chr,a+8)>>shift)&1)<<1)
      p[y*16+x]=colour(byte(data,0x500+(v==0 and 0 or (e>>6)*4+v)))
    end end
    pixels[l]=p
  end
  local tileRows=rows*2
  local lamps={{3,3,12},{24,18,12},{78,tileRows-5,12}}
  local moving={{12,8,7},{22,12,4},{80,tileRows-4,4}}
  local radii={-1,1,4,9,16,20,25,36,42,49}
  local function lit(x,y)
    for _,l in ipairs(lamps) do if (x-l[1])^2+(y-l[2])^2<=l[3]^2 then return true end end
    for _,s in ipairs(moving) do if s[3]~=0 and (x-s[1])^2+(y-s[2])^2<=radii[s[3]+1] then return true end end
    return false
  end
  local pictures,frames=0,0
  local finished,boot,seeded=false,false,false
  local drawnDone,drawnX,drawnY
  local function guard(f)return function(...)
    if finished then return end
    local ok,err=pcall(f,...)
    if not ok then finished=true;print(err);emu.stop(3) end
  end end
  local shake={split=function()return 0 end,drawn=function()return 0 end,finish=function()end}
  if os.getenv("SHAKE_TEST")=="1" then
    local f=assert(io.open(root.."/player/test/shake-probe.lua","rb"));local source=f:read("a");f:close()
    shake=assert(load(source,"shake-probe"))()(sym,guard)
  end
  emu.addMemoryCallback(guard(function()setw("L_ROOM_ROWS",rows);boot=true end),emu.callbackType.exec,sym.RL_BOOT)
  emu.addMemoryCallback(guard(function()
    if ram("IRQPHASE")==0 then shake.split();drawnDone=word("L_DONE");drawnX=word("DISPX");drawnY=word("DISPY") end
  end),emu.callbackType.exec,sym.IRQ)
  local function compare(enabled)
    local screen=emu.getScreenBuffer()
    local cx,cy=drawnX,drawnY+shake.drawn()
    for y=0,239 do
      local wy=cy+y-24;local maprow=(wy>>4)*42;local tileRow=(wy&15)*16
      for x=0,255 do
        local want=base
        if y>=24 and y<231 and x>=8 then
          local wx=x+cx
          if not enabled or lit(wx>>3,wy>>3) then want=pixels[look[maprow+(wx>>4)]][tileRow+(wx&15)] end
        end
        local got=screen[y*256+x+1]&0xffffff
        if got~=want then error(string.format("light 42x%d picture %d camera %d,%d pixel %d,%d got %06x want %06x",rows,pictures,cx,cy,x,y,got,want)) end
      end
    end
    pictures=pictures+1
  end
  local ranges={{0x6000+42*rows,0x690f},{0x6910+42*rows,0x7dff}}
  local function sentinel(a)return (a*73+17)&255 end
  local function checkGuard()
    for _,r in ipairs(ranges) do for a=r[1],r[2] do
      assert(emu.read(a,emu.memType.nesDebug)==sentinel(a),string.format("protected %04x changed",a))
    end end
    for i=0,42*rows-1 do
      assert(emu.read(0x6000+i,emu.memType.nesDebug)==kind[i],"KIND changed")
      assert(emu.read(0x6910+i,emu.memType.nesDebug)==look[i],"LOOK changed")
    end
  end
  local expectedDone,pending
  local function issue(op,visible,after)
    expectedDone=(word("L_DONE")+1)&65535
    pending={visible=visible,after=after}
    setw("L_COMMAND",op)
  end
  local setup={}
  for i,l in ipairs(lamps) do setup[#setup+1]={op=8,x=l[1],y=l[2],result=i-1} end
  for i,s in ipairs(moving) do setup[#setup+1]={op=5,x=s[1],y=s[2],shape=s[3],slot=i-1,result=65535} end
  local setupIndex=1
  local maxY=rows*16-(rows==34 and 208 or 207)
  local targets={{416,0},{416,maxY},{0,maxY},{0,0},{205,maxY-9}}
  if os.getenv("SHAKE_TEST")=="1" then
    for fine=0,7 do for i=1,12 do targets[#targets+1]={116,32+fine} end end
  end
  local index=1
  local function startTarget()
    local p=targets[index];setw("TARGETX",p[1]);setw("TARGETY",p[2])
    issue(2,true,function() end)
  end
  local phase="setup"
  local drain=0
  local function nextCommand()
    if phase=="setup" then
      local c=setup[setupIndex]
      if not c then
        setw("TARGETX",0);setw("TARGETY",0);phase="build";issue(1,true,function()end);return
      end
      setw("L_ARGX",c.x);setw("L_ARGY",c.y)
      if c.op==5 then setw("L_R2",c.shape);setw("L_SLOT",c.slot) end
      issue(c.op,false,function()assert(word("L_RESULT")==c.result,"setup rejected");setupIndex=setupIndex+1 end)
    elseif phase=="build" then
      compare(true);phase="scroll";startTarget()
    elseif phase=="scroll" then
      compare(true)
      local p=targets[index]
      if drawnX==p[1] and drawnY==p[2] then
        index=index+1
        if index>#targets then
          local s=moving[1];s[1]=42;s[2]=tileRows-10;s[3]=7
          setw("L_ARGX",s[1]);setw("L_ARGY",s[2]);setw("L_R2",s[3]);setw("L_SLOT",0)
          phase="source";issue(5,false,function()assert(word("L_RESULT")==65535)end);return
        end
      end
      startTarget()
    elseif phase=="source" then
      phase="drain";issue(2,true,function()end)
    elseif phase=="drain" then
      drain=drain+1
      if drain<40 then issue(2,true,function()end);return end
      compare(true)
      local x,y=math.min(41,(drawnX>>4)+7),math.min(rows-1,(drawnY>>4)+6)
      local i=y*42+x;local k,l=kind[i]~1,(look[i]+3)%14
      setw("L_ARGX",x);setw("L_ARGY",y);setw("L_SLOT",k);setw("L_R2",l)
      phase="edit";issue(9,true,function()assert(word("L_RESULT")==65535);kind[i]=k;look[i]=l end)
    elseif phase=="edit" then
      compare(true);phase="normal";issue(6,true,function()end)
    else
      compare(false);checkGuard();shake.finish();finished=true
      print(string.format("PASS: 42x%d banked lighting, %d pictures, %d pixels, map and gameplay guards intact",rows,pictures,pictures*61440));emu.stop(0)
    end
  end
  emu.addEventCallback(guard(function()
    frames=frames+1;assert(frames<2000,"room light timeout")
    if not boot then return end
    if not seeded then
      for i=0,42*rows-1 do emu.write(0x6000+i,kind[i],emu.memType.nesDebug);emu.write(0x6910+i,look[i],emu.memType.nesDebug) end
      for _,r in ipairs(ranges) do for a=r[1],r[2] do emu.write(a,sentinel(a),emu.memType.nesDebug) end end
      seeded=true;nextCommand();return
    end
    if pending then
      if word("L_DONE")~=expectedDone then return end
      if pending.visible and drawnDone~=expectedDone then return end
      pending.after();pending=nil
    end
    nextCommand()
  end),emu.eventType.endFrame)
end
local ok,err=pcall(run)
if not ok then print(err);emu.stop(3) end
