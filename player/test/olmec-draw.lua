-- MesenCE check of the original geometric overlay fixture.
local sym,chars,data,panel,palette,path
local ok,err=pcall(function()
  local root=assert(os.getenv("ROOT"),"ROOT must name the project directory")
  local dir=root.."/build/engine/olmec-draw/"
  local function read(name)
    local f=assert(io.open(dir..name,"rb"));local s=assert(f:read("a"));f:close();return s
  end
  sym={}
  for a,name in read("overlay.sym"):gmatch("(%x+) ([^\r\n]+)") do sym[name]=tonumber(a,16) end
  chars,data,panel,palette,path=read("overlay.chr"),read("test-data.bin"),read("overlay-pixels.bin"),read("nes-colours.bin"),read("overlay-path.bin")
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
local count=#path//12
local even=os.getenv("OVERLAY_EVEN")=="1"
local frames,checked,done,commits,nextIndex,lastTick=0,0,0,0,1,nil
local running,finished=false,false
local function guard(f)return function(...)
  if finished then return end
  local ok,err=pcall(f,...);if not ok then finished=true;print(err);emu.stop(3) end
end end
local function send(i)
  local function w(k)local o=(i-1)*12+k*2;return byte(path,o)|(byte(path,o+1)<<8) end
  set("BD_X",w(0));set("BD_Y",w(1));set("BD_CX",w(2));set("BD_CY",w(3));set("CAMSTEP",w(4));set("BD_BATCH",w(5));set("BD_GO",1)
end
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
  if done==1 then local i=6*42+6;look[i]=13;emu.write(0x6910+i,13,emu.memType.nesDebug) end
  if nextIndex<=count then send(nextIndex);nextIndex=nextIndex+1 end
end),emu.callbackType.exec,sym.BD_NEXT)
local function compare()
  local cx,cy,bx,by=get("DISPX"),get("DISPY"),get("BD_SHOW_X"),get("BD_SHOW_Y")
  local displayX=even and (bx&0xfffe) or bx
  local bc,br=displayX>>3,by>>3;local bw,bh=8+((displayX&7)~=0 and 1 or 0),8+((by&7)~=0 and 1 or 0)
  local marker=get("BD_COMMITS")~=0;local ax,ay=bx+24-cx,by+48-cy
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
          local l=look[(wy>>4)*42+(wx>>4)];want=lookPixels[l][(wy&15)*16+(wx&15)]
        else want=backdrop end
        if marker then
          local sprite
          if x>=120 and x<128 and y>=101 and y<117 then sprite=sp[0][(y-101)*8+x-120] end
          if not sprite and x>=176 and x<184 and y>=129 and y<145 then sprite=sp[1][(y-129)*8+x-176] end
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
    if frames<16 or ram(sym.FRAMES)==0 then return end
    if even then emu.write(sym.BG_MAP_BANK,0xd9,emu.memType.nesDebug);emu.write(sym.BG_PHASE_SHIFT,1,emu.memType.nesDebug) end
    running=true;send(nextIndex);nextIndex=nextIndex+1
  end
  compare()
  if done==count then
    assert(commits==count,"commit count")
    finished=true;print(string.format("PASS: %d overlay steps, %d pictures, %d pixels",commits,checked,checked*61440));emu.stop(0)
  end
end),emu.eventType.endFrame)
