-- External MMC5 test of the atomic 30 Hz picture: exact background and sprite pixels.
local function run()
  local root=assert(os.getenv("ROOT"))
  local function read(p)
    local f=assert(io.open(root.."/"..p,"rb"));local s=f:read("a");f:close();return s
  end
  local dir=(os.getenv("STEP_DIR") or "build/engine/forth").."/"
  local expectedRegion=tonumber(os.getenv("EXPECT_REGION") or "")
  local palBorders=os.getenv("EXPECT_BORDER")=="1"
  local suffix=os.getenv("STEP_SUFFIX") or ""
  local windows=suffix=="-windows"
  local data=read(dir.."stress"..suffix.."-data.bin")
  local chr=read(dir.."stress"..suffix..".chr")
  local rgb=read(dir.."nes-colours.bin")
  local sym={}
  for a,n in read(dir.."step"..suffix..".sym"):gmatch("(%x+) ([^\r\n]+)") do sym[n]=tonumber(a,16) end
  local function byte(s,n) return s:byte(n+1) end
  local function ram(a) return emu.read(a,emu.memType.nesInternalRam) end
  local function word(a) return ram(a)|(ram(a+1)<<8) end
  local function tile(bank,t,x,y)
    local a=bank*4096+t*16+y
    return ((byte(chr,a)>>(7-x))&1)|(((byte(chr,a+8)>>(7-x))&1)<<1)
  end
  local function sprite(t,x,y)
    if not windows then return tile(3,(t&254)+(y>>3),x,y&7) end
    local slot=(t&1)*4+(t>>6)
    local a=(32+slot)*1024+((t&0x3e)+(y>>3))*16+(y&7)
    return ((byte(chr,a)>>(7-x))&1)|(((byte(chr,a+8)>>(7-x))&1)<<1)
  end
  local function colour(p)
    local c=byte(data,0x500+p)
    return (byte(rgb,c*3)<<16)|(byte(rgb,c*3+1)<<8)|byte(rgb,c*3+2)
  end
  local n,ready=0,false
  local firstSteps,done
  local prevx,prevy,previousMoved
  local function guarded(fn)
    return function(...)
      if done then return end
      local ok,err=pcall(fn,...)
      if not ok then done=true;print(err);emu.stop(3) end
    end
  end
  emu.addEventCallback(guarded(function()
    local positive=(n//60)%2==0
    emu.setInput({right=positive,down=positive,left=not positive,up=not positive},0)
  end),emu.eventType.inputPolled)
  emu.addEventCallback(guarded(function()
    if not ready and ram(sym.FRAMES)==0 then return end
    ready=true;n=n+1
    if expectedRegion then assert(emu.read(assert(sym.REGION),emu.memType.nesDebug)==expectedRegion,"wrong detected region") end
    firstSteps=firstSteps or word(sym.STEPS)
    local cx,cy=word(sym.DISPX),word(sym.DISPY)
    if prevx then
      local moved=cx~=prevx or cy~=prevy
      assert(math.abs(cx-prevx)<=16 and math.abs(cy-prevy)<=16,"camera speed")
      assert(not (moved and previousMoved),"camera updated in consecutive pictures")
      previousMoved=moved
    end
    prevx=cx;prevy=cy
    local oam={}
    for i=0,255 do oam[i]=emu.read(i,emu.memType.nesSpriteRam) end
    local pixels=emu.getScreenBuffer()
    for y=0,239 do
      local line={}
      if y>=24 and y<231 then
        for i=0,63 do
          local at=i*4
          if y>=oam[at]+1 and y<oam[at]+17 and #line<8 then line[#line+1]=at end
        end
      end
      for x=0,255 do
        local p,pal=0,0
        if y>=8 and y<16 and x>=32 and x<112 then
          p=tile(0,("NES ENGINE"):byte(((x-32)>>3)+1),x&7,y&7)
        end
        if y>=24 and y<231 and x>=8 then
          local wx,wy=x+cx,y+cy-24
          local l=byte(data,0xc00+(wy>>4)*42+(wx>>4))
          local e=byte(data,0x400+l)
          p=tile(e&63,byte(data,(((wy>>3)&1)*2+((wx>>3)&1))*256+l),wx&7,wy&7)
          pal=e>>6
        end
        local want=colour(p==0 and 0 or pal*4+p)
        if x>=8 then for _,at in ipairs(line) do
          local sx,sy=x-oam[at+3],y-oam[at]-1
          local a=oam[at+2]
          if sx>=0 and sx<8 then
            if a&64~=0 then sx=7-sx end
            if a&128~=0 then sy=15-sy end
            local sp=sprite(oam[at+1],sx,sy)
            if sp~=0 then
              if p==0 or a&32==0 then want=colour(16+(a&3)*4+sp) end
              break
            end
          end
        end end
        if palBorders and (y==0 or x<2 or x>=254) then want=0 end
        local got=pixels[y*256+x+1]&0xffffff
        if got~=want then error(string.format("frame %d camera %d,%d pixel %d,%d: %06x != %06x",n,cx,cy,x,y,got,want)) end
      end
    end
    if n==180 then
      local steps=(word(sym.STEPS)-firstSteps)&0xffff
      if expectedRegion and suffix=="" then assert(steps>=88 and steps<=90,"two-picture cadence changed") end
      done=true;print(string.format("180 atomic pictures, 11059200 pixels matched, %d logic steps",steps));emu.stop(0)
    end
  end),emu.eventType.endFrame)
end
local ok,err=pcall(run)
if not ok then print(err);emu.stop(3) end
