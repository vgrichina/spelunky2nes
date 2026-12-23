-- Independent large map light picture test with geometric data.
local root=assert(os.getenv("ROOT"))
local rows=tonumber(os.getenv("LIGHT_ROWS") or "55")
local dir=root.."/build/engine/light-"..rows.."/"
local function read(name)
  local f=assert(io.open(dir..name,"rb"));local s=f:read("a");f:close();return s
end
local data,chr,rgb=read("test-data.bin"),read("test.chr"),read("nes-colours.bin")
local sym={}
for a,n in read("light.sym"):gmatch("(%x+) ([^\r\n]+)") do sym[n]=tonumber(a,16) end
local function byte(s,i) return s:byte(i+1) end
local function ram(a) return emu.read(a,emu.memType.nesInternalRam) end
local function set(a,v) emu.write(a,v,emu.memType.nesInternalRam) end
local function word(a) return ram(a)|(ram(a+1)<<8) end
local function setw(a,v) set(a,v&255);set(a+1,v>>8) end
local function prg(a,v) emu.write(a,v,emu.memType.nesDebug) end
local lamps={{15,rows*2-3,12},{78,rows*2-7,12}}
local moving={{42,rows*2-10,7},{60,12,4},{0,0,0}}
local radii={-1,1,4,9,16,20,25,36,42,49}
local function lit(x,y)
  for _,l in ipairs(lamps) do if (x-l[1])^2+(y-l[2])^2<=l[3]^2 then return true end end
  for _,s in ipairs(moving) do if s[3]~=0 and (x-s[1])^2+(y-s[2])^2<=radii[s[3]+1] then return true end end
  return false
end
local function colour(code) return (byte(rgb,code*3)<<16)|(byte(rgb,code*3+1)<<8)|byte(rgb,code*3+2) end
local base=colour(byte(data,0x500))
local pictures=0
local function compare()
  local cx,cy=word(sym.DISPX),word(sym.DISPY)
  local screen=emu.getScreenBuffer()
  for y=0,239 do for x=0,255 do
    local want=base
    if y>=24 and y<231 and x>=8 then
      local wx,wy=x+cx,y+cy-24;local tx,ty=wx>>3,wy>>3
      if lit(tx,ty) then
        local l=byte(data,0x1000+(ty>>1)*42+(tx>>1))
        local e=byte(data,0x400+l)
        local t=byte(data,((ty&1)*2+(tx&1))*256+l)
        local a=(e&63)*4096+t*16+(wy&7);local shift=7-(wx&7)
        local p=((byte(chr,a)>>shift)&1)|(((byte(chr,a+8)>>shift)&1)<<1)
        want=colour(byte(data,0x500+(p==0 and 0 or (e>>6)*4+p)))
      end
    end
    local got=screen[y*256+x+1]&0xffffff
    if got~=want then error(string.format("light %dx%d camera %d,%d pixel %d,%d: %06x != %06x",42,rows,cx,cy,x,y,got,want)) end
  end end
  pictures=pictures+1
end
local function wanted()
  for i,s in ipairs(moving) do for j=1,3 do prg(sym.L_WANTED+(i-1)*3+j-1,s[j]) end end
end
local function cmd(op) setw(sym.L_COMMAND,op) end
local maxY=rows*16-207
local targets={{416,maxY},{0,maxY},{416,0},{0,0},{205,maxY-9}}
local index,phase,frames,drain=1,"boot",0,0
local done=false
local function startTarget()
  local p=targets[index]
  setw(sym.TARGETX,p[1]);setw(sym.TARGETY,p[2]);cmd(2)
end
emu.addEventCallback(function()
  if done then return end
  local ok,err=pcall(function()
    frames=frames+1;assert(frames<1800,"large light timeout")
    if phase=="boot" then
      if frames<10 then return end
      for i=0,42*rows-1 do prg(0x6000+i,byte(data,0x600+i));prg(0x6910+i,byte(data,0x1000+i)) end
      for i,l in ipairs(lamps) do for j=1,3 do prg(sym.L_LAMPS+(i-1)*3+j-1,l[j]) end end
      prg(sym.L_LAMP_COUNT,#lamps);wanted()
      setw(sym.TARGETX,0);setw(sym.TARGETY,0);cmd(1);phase="first";return
    end
    if word(sym.L_COMMAND)~=0 then return end
    if phase=="first" then compare();phase="scroll";startTarget()
    elseif phase=="scroll" then
      compare()
      local p=targets[index]
      if word(sym.DISPX)==p[1] and word(sym.DISPY)==p[2] then
        index=index+1
        if index>#targets then
          moving[1][1]=moving[1][1]+3;moving[1][2]=moving[1][2]-2;wanted()
          phase="drain";cmd(2)
        else startTarget() end
      else cmd(2) end
    else
      drain=drain+1
      if drain<40 then cmd(2);return end
      compare()
      for i=0,42*rows-1 do
        assert(emu.read(0x6000+i,emu.memType.nesDebug)==byte(data,0x600+i),"KIND changed")
        assert(emu.read(0x6910+i,emu.memType.nesDebug)==byte(data,0x1000+i),"LOOK changed")
      end
      done=true;print(string.format("PASS: 42x%d lights, %d pictures and %d pixels",rows,pictures,pictures*61440));emu.stop(0)
    end
  end)
  if not ok then done=true;print(err);emu.stop(3) end
end,emu.eventType.endFrame)
