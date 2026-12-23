-- MesenCE check of the combined tall-room and geometric panel fixture.
local sym,chars,data,panel,palette,path
local even=os.getenv("OVERLAY_EVEN")=="1"
local shaking=os.getenv("SHAKE_TEST")=="1"
local ok,err=pcall(function()
  local root=assert(os.getenv("ROOT"),"ROOT must name the project directory")
  local dir=root.."/build/engine/olmec-tall/"
  local function read(name)
    local f=assert(io.open(dir..name,"rb"));local s=assert(f:read("a"));f:close();return s
  end
  sym={}
  for a,name in read("overlay.sym"):gmatch("(%x+) ([^\r\n]+)") do sym[name]=tonumber(a,16) end
  chars,data,panel,palette,path=read("overlay.chr"),read("test-data.bin"),read("overlay-pixels.bin"),read("nes-colours.bin"),read((even and "even" or "full")..(shaking and "-shake" or "").."-commands.bin")
end)
if not ok then print("overlay fixture: "..tostring(err));emu.stop(3);return end
local function byte(s,i)return s:byte(i+1) end
local colours={}
for i=0,63 do colours[i]=(byte(palette,i*3)<<16)|(byte(palette,i*3+1)<<8)|byte(palette,i*3+2) end
local function ram(a)return emu.read(a,emu.memType.nesInternalRam) end
local function get(name)local a=sym[name];return ram(a)|(ram(a+1)<<8) end
local function set(name,value)local a=sym[name];emu.write(a,value&255,emu.memType.nesInternalRam);emu.write(a+1,value>>8,emu.memType.nesInternalRam) end
local function tilePixel(bank,t,x,y)
  local a=bank*4096+t*16+y;return ((byte(chars,a)>>(7-x))&1)|(((byte(chars,a+8)>>(7-x))&1)<<1)
end
local look={};for i=0,2309 do look[i]=byte(data,0x1000+i) end
local lookPixels={}
for l=0,13 do
  local t={};local e=byte(data,0x400+l)
  for y=0,15 do for x=0,15 do
    local p=tilePixel(128+(e&63),byte(data,(((y>>3)*2+(x>>3))*256)+l),x&7,y&7)
    t[y*16+x]=colours[byte(data,0x500+(p==0 and 0 or (e>>6)*4+p))]
  end end
  lookPixels[l]=t
end
local hud={};local text="NES ENGINE"
for y=0,23 do for x=0,255 do
  local t=(y>=8 and y<16 and x>=32 and x<112) and text:byte(((x-32)>>3)+1) or 0
  hud[y*256+x]=colours[byte(data,0x500+tilePixel(191,t,x&7,y&7))]
end end
local panelColours={};for i=0,4095 do local p=byte(panel,i);panelColours[i]=colours[byte(data,0x500+(p==0 and 0 or 12+p))] end
local backdrop=colours[byte(data,0x500)]
local sp={}
for pal=0,2 do local t={};for y=0,15 do for x=0,7 do
  local a=592*1024+(y>>3)*16+(y&7);local p=((byte(chars,a)>>(7-x))&1)|(((byte(chars,a+8)>>(7-x))&1)<<1)
  if p~=0 then t[y*8+x]=colours[byte(data,0x510+pal*4+p)] end
end end;sp[pal]=t end
local count=#path//20
local frames,checked,done,commits,nextIndex,lastTick=0,0,0,0,1,nil
local running,finished,splitSeen=false,false,false
local current,drawn
local edits,hidden,partial,beside=0,0,0,0
local function guard(f)return function(...)
  if finished then return end
  local ok,err=pcall(f,...);if not ok then finished=true;print(err);emu.stop(3) end
end end
local shake={split=function()return 0 end,finish=function()end}
if shaking then
  local f=assert(io.open(os.getenv("ROOT").."/player/test/shake-probe.lua","rb"));local source=f:read("a");f:close()
  shake=assert(load(source,"shake-probe"))()(sym,guard)
end
local function bounds(x,y)
  if x==65535 or y==65535 then return 0,0,0,0 end
  if even then x=x&0xfffe end
  return x>>3,y>>3,8+((x&7)~=0 and 1 or 0),8+((y&7)~=0 and 1 or 0)
end
local function coverage(x,y)
  local c,r,w,h=bounds(get("BD_SHOW_X"),get("BD_SHOW_Y"))
  local n=0
  for dy=0,1 do for dx=0,1 do
    local tx,ty=x*2+dx,y*2+dy
    if tx>=c and tx<c+w and ty>=r and ty<r+h then n=n+1 end
  end end
  return n
end
local function send(i)
  local base=(i-1)*20
  local function w(k)local o=base+k*2;return byte(path,o)|(byte(path,o+1)<<8) end
  current={x=w(0),y=w(1),edits={},dirty=0}
  set("BD_X",w(0));set("BD_Y",w(1));set("BD_CX",w(2));set("BD_CY",w(3));set("CAMSTEP",w(4));set("BD_BATCH",w(5))
  for j=0,1 do
    local o=base+12+j*4
    local e={k=byte(path,o),l=byte(path,o+1),x=byte(path,o+2),y=byte(path,o+3)}
    current.edits[#current.edits+1]=e
    local cover=coverage(e.x,e.y)
    current.dirty=current.dirty+(4-cover)*4
    if cover==4 then hidden=hidden+1 elseif cover>0 then partial=partial+1 else beside=beside+1 end
    for k=0,3 do emu.write(sym.BD_EDITS+j*4+k,byte(path,o+k),emu.memType.nesInternalRam) end
  end
  set("BD_GO",1)
end
local function sentinel(a)return (a*73+29)&255 end
local function checkGuard()
  for a=0x6000,0x7dff do assert(emu.read(a,emu.memType.nesDebug)==sentinel(a),string.format("game RAM %04x",a)) end
  for a=0x7ee0,0x7eed do assert(emu.read(a,emu.memType.nesDebug)==sentinel(a),string.format("neighbor %04x",a)) end
  for a=0x7f38,0x7f7f do assert(emu.read(a,emu.memType.nesDebug)==sentinel(a),string.format("neighbor %04x",a)) end
end
emu.addMemoryCallback(guard(function()
  for a=0x6000,0x7dff do emu.write(a,sentinel(a),emu.memType.nesDebug) end
  for a=0x7ee0,0x7eed do emu.write(a,sentinel(a),emu.memType.nesDebug) end
  for a=0x7f38,0x7f7f do emu.write(a,sentinel(a),emu.memType.nesDebug) end
end),emu.callbackType.exec,sym.TR_MAP_TALL)
emu.addMemoryCallback(guard(function()
  if not running then return end
  assert(get("BD_EDIT_OK")==65535,"two edits rejected")
end),emu.callbackType.exec,sym.BD_EDIT_END)
emu.addMemoryCallback(guard(function()
  if not running then return end
  assert(ram(sym.QREADY)==current.dirty,"wrong covered-tile mask")
  assert(ram(sym.QCOUNT)==0,"stage did not drain changes")
end),emu.callbackType.exec,sym.SEND_STAGE)
emu.addMemoryCallback(guard(function()
  if not running then return end
  if (ram(sym.READY)&0x40)~=0 then
    assert(not current.published,"duplicate stage")
    current.published=true
    for _,e in ipairs(current.edits) do look[e.y*42+e.x]=e.l;edits=edits+1 end
  else assert(ram(sym.QREADY)==0,"commit dirty queue") end
end),emu.callbackType.exec,sym.PUT_DIRTY)
emu.addMemoryCallback(guard(function()
  if ram(sym.IRQPHASE)~=0 then return end
  drawn={cx=get("DISPX"),cy=get("DISPY"),shake=shake.split(),bx=get("BD_SHOW_X"),by=get("BD_SHOW_Y"),marker=get("BD_COMMITS")~=0,look={}}
  for i=0,2309 do drawn.look[i]=look[i] end
  splitSeen=true
end),emu.callbackType.exec,sym.IRQ)
emu.addMemoryCallback(guard(function()
  if not running then return end
  local tick=get("TICKS")
  if lastTick then assert(((tick-lastTick)&65535)==2,"two-picture cadence at commit "..commits) end
  lastTick=tick;commits=commits+1
end),emu.callbackType.exec,sym.BG_NMI)
emu.addMemoryCallback(guard(function()
  if not running then return end
  done=done+1
  assert(get("BD_RESULT")==65535,"rejected command "..done)
  assert(current.published,"missing stage")
  assert(get("BD_SHOW_X")==current.x and get("BD_SHOW_Y")==current.y,"wrong body position")
  checkGuard()
  if nextIndex<=count then send(nextIndex);nextIndex=nextIndex+1 end
end),emu.callbackType.exec,sym.BD_NEXT)
local function compare()
  if not splitSeen then return end
  local cx,cy,bx,by=drawn.cx,drawn.cy+drawn.shake,drawn.bx,drawn.by
  local displayX=even and (bx&0xfffe) or bx
  local bc,br=displayX>>3,by>>3;local bw,bh=8+((displayX&7)~=0 and 1 or 0),8+((by&7)~=0 and 1 or 0)
  local marker=drawn.marker;local ax,ay=bx+24-cx,by+48-cy
  local attached=ax>=0 and ax<256 and ay>=24 and ay<=215
  local screen=emu.getScreenBuffer()
  for y=0,239 do
    local wy=cy+y-24;local ty=wy>>3;local row=y*256
    for x=0,255 do
      local want
      if y<24 then want=hud[row+x]
      elseif x<8 or y>=231 then want=backdrop
      else
        local wx=cx+x;local tx=wx>>3
        if bx~=65535 and by~=65535 and tx>=bc and tx<bc+bw and ty>=br and ty<br+bh and tx<84 and ty<110 then
          local px,py=wx-displayX,wy-by
          want=(px>=0 and px<64 and py>=0 and py<64) and panelColours[py*64+px] or backdrop
        elseif wx<672 and wy<880 then
          local l=drawn.look[(wy>>4)*42+(wx>>4)];want=lookPixels[l][(wy&15)*16+(wx&15)]
        else want=backdrop end
        if marker then
          local sprite
          local sy=y+drawn.shake
          if x>=120 and x<128 and sy>=101 and sy<117 then sprite=sp[0][(sy-101)*8+x-120] end
          if not sprite and x>=176 and x<184 and sy>=129 and sy<145 then sprite=sp[1][(sy-129)*8+x-176] end
          if not sprite and attached and x>=ax and x<ax+8 and y>=ay and y<ay+16 then sprite=sp[2][(y-ay)*8+x-ax] end
          if sprite then want=sprite end
        end
      end
      if (screen[row+x+1]&0xffffff)~=want then error(string.format("picture %d commit %d: camera %d,%d panel %d,%d pixel %d,%d got %06x want %06x",checked,commits,cx,cy,bx,by,x,y,screen[row+x+1]&0xffffff,want)) end
    end
  end
  checked=checked+1
end
emu.addEventCallback(guard(function()
  frames=frames+1
  assert(frames<count*3+50,"overlay timeout")
  if not running then
    if frames<36 or ram(sym.FRAMES)==0 then return end
    if even then emu.write(sym.BG_MAP_BANK,0xd9,emu.memType.nesDebug);emu.write(sym.BG_PHASE_SHIFT,1,emu.memType.nesDebug) end
    checkGuard();running=true;send(nextIndex);nextIndex=nextIndex+1
  end
  compare()
  if done==count then
    assert(commits==count,"commit count")
    assert(edits==count*2 and hidden>0 and partial>0 and beside>0,"edit coverage")
    checkGuard();shake.finish();finished=true;print(string.format("PASS: %d combined steps, %d pictures, %d pixels, %d edits (%d hidden, %d partial, %d beside), 7766 protected bytes",commits,checked,checked*61440,edits,hidden,partial,beside));emu.stop(0)
  end
end),emu.eventType.endFrame)
