-- MesenCE: independent pixel reference for the banked geometric room.
local function run()
  local root=assert(os.getenv("ROOT"),"ROOT must point to the project")
  local dir=root.."/build/engine/tall-room/"
  local rows=tonumber(os.getenv("TALL_ROWS") or "55")
  assert(rows==42 or rows==55)
  local banked=rows==55
  local maxY=rows*16-207
  local function read(name)
    local f=assert(io.open(dir..name,"rb"))
    local data=assert(f:read("a"));f:close();return data
  end
  local sym={}
  for a,name in read((banked and "tall" or "baseline")..".sym"):gmatch("(%x+) ([^\r\n]+)") do sym[name]=tonumber(a,16) end
  local chr,data,rgb=read("test.chr"),read("test-data.bin"),read("nes-colours.bin")
  local atomic=os.getenv("TALL_ATOMIC")=="1"
  local function byte(s,i)return s:byte(i+1) end
  local function ram(a)return emu.read(a,emu.memType.nesInternalRam) end
  local function word(name)local a=sym[name];return ram(a)|(ram(a+1)<<8) end
  local function set(name,v)emu.write(sym[name],v,emu.memType.nesInternalRam) end
  local function setw(name,v)local a=sym[name];emu.write(a,v&255,emu.memType.nesInternalRam);emu.write(a+1,v>>8,emu.memType.nesInternalRam) end
  local function colour(bank,t,x,y,pal)
    local a=bank*4096+t*16+y
    local p=((byte(chr,a)>>(7-x))&1)|(((byte(chr,a+8)>>(7-x))&1)<<1)
    local c=byte(data,0x500+(p==0 and 0 or pal*4+p))
    return (byte(rgb,c*3)<<16)|(byte(rgb,c*3+1)<<8)|byte(rgb,c*3+2)
  end
  local kind,look,publishedLook,drawnLook,pixels={},{},{},{},{}
  local drawnX,drawnY,splitSeen=0,0,false
  for i=0,rows*42-1 do kind[i]=byte(data,0x600+i);look[i]=byte(data,0x1000+i);publishedLook[i]=look[i] end
  for l=0,13 do
    local e=byte(data,0x400+l);local image={}
    for y=0,15 do for x=0,15 do
      local t=byte(data,(((y>>3)&1)*2+((x>>3)&1))*256+l)
      image[y*16+x]=colour(e&63,t,x&7,y&7,e>>6)
    end end
    pixels[l]=image
  end
  local hud={};local text="NES ENGINE"
  for y=0,23 do for x=0,255 do
    local t=(y>=8 and y<16 and x>=32 and x<112) and text:byte(((x-32)>>3)+1) or 0
    hud[y*256+x]=colour(0,t,x&7,y&7,0)
  end end
  local backdrop=colour(0,0,0,0,0)
  local commands={}
  local function move(x,y)commands[#commands+1]={move=true,x=x,y=y} end
  local function edit(x,y,same)commands[#commands+1]={x=x,y=y,same=same} end
  move(0,0)
  local mid=(rows-1)//2
  for row=0,rows-1 do
    local x=math.floor(416*(row<=mid and row/mid or (rows-1-row)/(rows-1-mid))+0.5)
    move(x,math.max(0,math.min(maxY,row*16-90)))
    edit(math.min(41,(x>>4)+8),row,false)
    edit((row&1)==1 and 0 or 41,row,true)
  end
  for _,p in ipairs{{0,maxY},{416,maxY},{416,0},{0,0},{116,28},{124,36}} do move(p[1],p[2]) end
  edit(14,5,false);commands[#commands].cx=140;commands[#commands].cy=52;move(140,52)
  if os.getenv("SHAKE_TEST")=="1" then
    for _,y in ipairs{0,128,129,130,131,132,133,134,135,maxY} do
      for i=1,20 do move(116,y) end
    end
  end
  local finished,guarding=false,false
  local function guarded(f)return function(...)
    if finished then return end
    local ok,err=pcall(f,...)
    if not ok then finished=true;print(err);emu.stop(3) end
  end end
  local shake={split=function()return 0 end,drawn=function()return 0 end,finish=function()end}
  if os.getenv("SHAKE_TEST")=="1" then
    local f=assert(io.open(root.."/player/test/shake-probe.lua","rb"));local source=f:read("a");f:close()
    shake=assert(load(source,"shake-probe"))()(sym,guarded)
  end
  local function sentinel(a)return (((a>>8)*19)+a*73+37)&255 end
  local guards=banked and {{0x6000,0x7dff}} or {{0x6800,0x690f},{0x7190,0x7dff}}
  local protected=0
  for _,r in ipairs(guards) do protected=protected+r[2]-r[1]+1 end
  emu.addMemoryCallback(guarded(function()
    setw("TR_ROWS",rows);setw("TR_ATOMIC",atomic and 1 or 0);setw("TR_GO",1)
  end),emu.callbackType.exec,sym.TR_START)
  emu.addMemoryCallback(guarded(function()
    for _,r in ipairs(guards) do for a=r[1],r[2] do emu.write(a,sentinel(a),emu.memType.nesDebug) end end
    guarding=true
  end),emu.callbackType.exec,banked and sym.TR_MAP_TALL or sym.TR_MAP_DIRECT)
  local function checkGuard()
    for _,r in ipairs(guards) do for a=r[1],r[2] do assert(emu.read(a,emu.memType.nesDebug)==sentinel(a),string.format("gameplay RAM %04x changed",a)) end end
  end
  local count,index,edits=0,1,0
  local pending,active=nil,false
  local simultaneous=0
  local function describe(e)
    if not e then return "none" end
    return string.format("cell %d,%d kind %d look %d ack %s send %s publish %s split %s PEND %s QREADY %s",e.x,e.y,e.k,e.l,tostring(e.ack),tostring(e.send),tostring(e.publish),tostring(e.split),tostring(e.pend),tostring(e.dirty))
  end
  -- REQUEST is a mainline acceptance flag. A matching SEND publishes the
  -- prepared queue in the following NMI; the top playfield IRQ snapshots
  -- the view actually drawn in that picture, independently of endFrame.
  emu.addMemoryCallback(guarded(function()
    if not pending or pending.ack or word("REQUEST")~=0 then return end
    assert(word("ACCEPTED")==65535,"map change rejected")
    local i=pending.y*42+pending.x
    kind[i]=pending.k;look[i]=pending.l
    pending.ack=word("TICKS")
  end),emu.callbackType.exec,sym.TR_EDIT_END)
  local function submitted()
    if pending and pending.ack and not pending.send then
      pending.send=word("TICKS");pending.pend=ram(sym.PEND)
    end
  end
  emu.addMemoryCallback(guarded(submitted),emu.callbackType.exec,sym.SEND)
  emu.addMemoryCallback(guarded(submitted),emu.callbackType.exec,sym.SEND_STAGE)
  emu.addMemoryCallback(guarded(function()
    if not pending or not pending.send or pending.publish then return end
    local ct,rt=ram(sym.CTILE),ram(sym.RTILE)
    local records=0
    for dy=0,1 do for dx=0,1 do
      local tx,ty=2*pending.x+dx-ct,2*pending.y+dy-rt
      if tx>=1 and tx<=32 and ty>=0 and ty<30 then records=records+1 end
    end end
    pending.dirty=ram(sym.QREADY)
    assert(pending.dirty==records*4,"wrong dirty count: "..describe(pending))
    pending.publish=word("TICKS")
    assert(pending.publish==pending.send,"edit missed next NMI: "..describe(pending))
    if (pending.pend&6)==6 and pending.dirty==16 then simultaneous=simultaneous+1 end
    publishedLook[pending.y*42+pending.x]=pending.l
  end),emu.callbackType.exec,sym.PUT_DIRTY)
  emu.addMemoryCallback(guarded(function()
    if ram(sym.IRQPHASE)~=0 then return end
    shake.split()
    drawnX,drawnY=word("DISPX"),word("DISPY")
    for i=0,rows*42-1 do drawnLook[i]=publishedLook[i] end
    splitSeen=true
    if pending and pending.publish and not pending.split then
      pending.split=word("TICKS")
      assert(((pending.split-pending.publish)&65535)==1,"wrong playfield publication: "..describe(pending))
    end
  end),emu.callbackType.exec,sym.IRQ)
  local bootFrames=0
  emu.addEventCallback(guarded(function()
    bootFrames=bootFrames+1
    assert(bootFrames<1800,"tall room timeout")
    if not guarding or not splitSeen then return end
    count=count+1
    local cx,cy=drawnX,drawnY
    local screen=emu.getScreenBuffer()
    for y=0,239 do
      local row=y*256;local wy=cy+shake.drawn()+y-24;local mapRow=(wy>>4)*42;local tileRow=(wy&15)*16
      for x=0,255 do
        local want
        if y<24 then want=hud[row+x]
        elseif x<8 or y>=231 then want=backdrop
        else local wx=cx+x;want=pixels[drawnLook[mapRow+(wx>>4)]][tileRow+(wx&15)] end
        local got=screen[row+x+1]&0xffffff
        if got~=want then error(string.format("picture %d camera %d,%d pixel %d,%d got %06x want %06x; pending %s",count,cx,cy,x,y,got,want,describe(pending))) end
      end
    end
    if pending then
      if not pending.split then return end
      pending=nil;edits=edits+1;index=index+1
      checkGuard()
    end
    local c=commands[index]
    if active then
      if cx~=c.x or cy~=c.y then return end
      active=false;index=index+1;c=commands[index]
    end
    if not c then
      assert(simultaneous>0,"no combined strip and dirty publication")
      checkGuard();shake.finish();finished=true
      print(string.format("PASS: %d tall-room pictures, %d pixels, %d edits, %d protected bytes",count,count*61440,edits,protected))
      emu.stop(0);return
    end
    if c.move then setw("TARGETX",c.x);setw("TARGETY",c.y);active=true
    else
      local i=c.y*42+c.x
      c.k=c.same and kind[i] or (kind[i]~1);c.l=(look[i]+1)%14
      if c.cx then setw("TARGETX",c.cx);setw("TARGETY",c.cy) end
      set("CELLX",c.x);set("CELLY",c.y);set("NEWKIND",c.k);set("NEWLOOK",c.l);setw("REQUEST",1);pending=c
    end
  end),emu.eventType.endFrame)
end
local ok,err=pcall(run)
if not ok then print(err);emu.stop(3) end
