-- Cross-emulator replay of frame pads, directed setup writes and exact checkpoints.
-- Preparation: node player/test/game-replay.js CASE SEED
local function run()
  local root=assert(os.getenv("ROOT"),"ROOT must point to the project")
  local prefix=root.."/"..assert(os.getenv("REPLAY"),"REPLAY must name the recording prefix")
  local function readfile(name)
    local f=assert(io.open(name,"rb"));local s=f:read("a");f:close();return s
  end
  local plan={}
  for line in readfile(prefix..".plan"):gmatch("[^\r\n]+") do plan[#plan+1]=line end
  local pixels=readfile(prefix..".pixels")
  local diagnostic=os.getenv("REPLAY_DIAGNOSTIC")=="1"
  local expectedOam=diagnostic and readfile(prefix..".oam") or nil
  local checkpoints={}
  for _,line in ipairs(plan) do local n=line:match("^C (%d+) ");if n then checkpoints[tonumber(n)]=true end end
  local previousScreen,pendingNeighbor,tail=nil,nil,false
  local rgb={}
  for i=0,511 do local r,g,b=pixels:byte(i*3+1,i*3+3);rgb[i]=(r<<16)|(g<<8)|b end
  local anchor,bankaddr,irqStart,irqEnd,parStart,parEnd=plan[1]:match("^S (%x+) (%x+) (%x+) (%x+) (%x+) (%x+)$")
  anchor,bankaddr,irqStart,irqEnd=tonumber(anchor,16),tonumber(bankaddr,16),tonumber(irqStart,16),tonumber(irqEnd,16)
  parStart,parEnd=tonumber(parStart,16),tonumber(parEnd,16)
  assert(anchor and bankaddr and irqStart and irqEnd and parStart and parEnd,"bad replay header")
  local ram,debug=emu.memType.nesInternalRam,emu.memType.nesDebug
  local function get(a) return emu.read(a,a<0x800 and ram or debug) end
  local function put(a,v) emu.write(a,v,a<0x800 and ram or debug) end
  local done,armed,started=false,false,false
  local frame,bootFrames,at,pad=0,0,2,0
  local checked,pixelCount,ramCount,badPixels,badRam,badPictures=0,0,0,0,0,0
  local active,forced,irqPrep,parallax,unknown=0,0,0,0,0
  local hblank,preRender,renderingData,wrongSplit=0,0,0,0
  local dmaRemaining,dmaStarts,dmaEndpoints=0,0,0
  local mask,split,lastSplit,splitFrames,moved,lo,hi=0,nil,nil,0,0,341,0
  local splits,splitMoves,unsafe,uninit={},{},{},{}
  local reportedUninit=false
  local function guard(fn)
    return function(...)
      if done then return end
      local ok,err=pcall(fn,...)
      if not ok then done=true;print("FAIL: "..tostring(err));emu.stop(3) end
    end
  end
  local function state()
    local s=emu.getState()
    return s["ppu.scanline"] or (s.ppu and s.ppu.scanline),s["ppu.cycle"] or (s.ppu and s.ppu.cycle),s["cpu.pc"] or (s.cpu and s.cpu.pc)
  end
  -- Aggregate read-without-write evidence from the debugger's physical RAM counters.
  -- Counts give a lower bound: a later write can conceal an earlier uninitialized read.
  local function auditRam(label)
    if not emu.getAccessCounters or not emu.counterType then
      if not reportedUninit then print("RAM audit: access counters unavailable");reportedUninit=true end
      return
    end
    for _,name in ipairs{"nesInternalRam","nesWorkRam","nesSaveRam"} do
      local mem=emu.memType[name]
      if mem then
        local ok,reads,writes=pcall(function() return emu.getAccessCounters(mem,emu.counterType.readCount),emu.getAccessCounters(mem,emu.counterType.writeCount) end)
        if ok and type(reads)=="table" and type(writes)=="table" then
          local found=0
          -- MesenCE returns access counters keyed by physical offset starting at 0.
          for i=0,emu.getMemorySize(mem)-1 do
            local v=reads[i] or 0
            if v>0 and (writes[i] or 0)==0 then
              local addr=string.format("%s+%04X",name,i)
              if not uninit[addr] then
                uninit[addr]={label=label,frame=frame,reads=v};found=found+1
                if found<=12 then print(string.format("RAM read with no observed write: frame %d %s %s (%d reads)",frame,label,addr,v)) end
              end
            end
          end
          if found>0 then print(string.format("RAM audit %s: %d new read-without-write addresses in %s",label,found,name)) end
        elseif not reportedUninit then print("RAM audit: counters unavailable: "..tostring(reads));reportedUninit=true end
      end
    end
  end
  local function pixelErrors(screen,offset)
    local count,first=0,nil
    for i=0,61439 do
      local l,h=pixels:byte(1537+offset+i*2,1538+offset+i*2)
      local c=l|(h<<8);local actual=screen[i+1]&0xffffff;local expected=assert(rgb[c],"unknown palette index")
      if actual~=expected then
        count=count+1
        if not first then first=string.format("%d,%d actual %06X expected %06X (index %03X)",i%256,i//256,actual,expected,c) end
      end
    end
    return count,first
  end
  local function oamAudit(label,index)
    local hardware=emu.memType.nesSpriteRam
    if not hardware then print("OAM diagnostic unavailable");return end
    for part=0,1 do
      local bad={};local count=0
      for i=0,255 do
        local want=expectedOam:byte(index*512+part*256+i+1)
        local actual=part==0 and emu.read(i,hardware) or get(0x200+i)
        if actual~=want then count=count+1;if #bad<16 then bad[#bad+1]=string.format("%02X:%02X/%02X",i,actual,want) end end
      end
      print(string.format("OAM %s frame %d %s: %d differing bytes (actual/JS) %s",part==0 and "hardware" or "CPU page",frame,label,count,table.concat(bad," ")))
    end
  end
  local function compare(line)
    local n,label,offset,ranges=line:match("^C (%d+) (%S+) (%d+) (.+)$")
    assert(tonumber(n)==frame,"checkpoint frame differs from pad count")
    offset=assert(tonumber(offset));assert(offset+122880<=#pixels-1536,"picture outside recording")
    auditRam(label)
    local screen=emu.getScreenBuffer();assert(#screen==61440,"screen size is "..#screen)
    local count,first=pixelErrors(screen,offset)
    if diagnostic then
      local before=previousScreen and pixelErrors(previousScreen,offset) or -1
      pendingNeighbor={label=label,offset=offset,frame=frame,before=before,at=count}
      if count>0 then oamAudit(label,offset//122880) end
    end
    local differs,firstRAM=0,nil
    local details={}
    for a,values,name in ranges:gmatch("(%x+):(%x+):([^%s]+)") do
      local addr=tonumber(a,16)
      for i=1,#values,2 do
        local expected=tonumber(values:sub(i,i+1),16);local actual=get(addr)
        if actual~=expected then differs=differs+1;local detail=string.format("%s $%04X actual %02X expected %02X",name,addr,actual,expected);if not firstRAM then firstRAM=detail end;if #details<16 then details[#details+1]=detail end end
        addr=addr+1;ramCount=ramCount+1
      end
    end
    checked=checked+1;pixelCount=pixelCount+61440;badPixels=badPixels+count;badRam=badRam+differs
    if count>0 then
      badPictures=badPictures+1
      if badPictures==1 then
        local out={};for i=1,61440 do local c=screen[i]&0xffffff;out[i]=string.char(c>>16&255,c>>8&255,c&255) end
        local f=assert(io.open(prefix..".first-diff.ppm","wb"));f:write("P6\n256 240\n255\n",table.concat(out));f:close()
        print("First differing screen saved: frame "..frame.." "..label)
      end
    end
    local scan,dot,pc=state()
    if count>0 or differs>0 then
      print(string.format("DIFF frame %d %s PC %s PPU %s,%s: %d pixels differ%s; %d RAM bytes differ%s",frame,label,pc and string.format("%04X",pc) or "?",tostring(scan),tostring(dot),count,first and ("; first "..first) or "",differs,firstRAM and ("; first "..firstRAM) or ""))
      for i=2,#details do print("  RAM "..details[i]) end
    else print(string.format("match frame %d %s",frame,label)) end
  end
  local function finish(partial)
    if emu.getLogWindowLog then
      local ok,log=pcall(emu.getLogWindowLog)
      if ok and type(log)=="string" then for line in log:gmatch("[^\r\n]+") do
        if line:lower():find("uninitialized",1,true) or line:lower():find("uninitialised",1,true) then print("Mesen debugger: "..line) end
      end end
    end
    local lines={};for k,v in pairs(splits) do lines[#lines+1]=string.format("line %d: %d",k,v) end;table.sort(lines)
    local count,addresses=0,{};for a in pairs(uninit) do count=count+1;addresses[#addresses+1]=a end
    table.sort(addresses)
    local audit=assert(io.open(prefix..".audit.txt","w"))
    for _,a in ipairs(addresses) do local v=uninit[a];audit:write(string.format("%s frame %d %s %d reads\n",a,v.frame,v.label,v.reads)) end
    audit:close()
    print(string.format("raster: %d active-picture PPU writes (%d in split IRQ, %d credits parallax), %d forced-blank writes, %d without PPU position; %d HUD split frames, %d changed scanline, dots %d-%d; %s",active,irqPrep,parallax,forced,unknown,splitFrames,moved,lo,hi,table.concat(lines,", ")))
    print(string.format("raster additional: %d rendering-on horizontal-blank writes, %d pre-render writes, %d rendering-on VRAM/OAM data/DMA accesses; %d splits on a line other than 23",hblank,preRender,renderingData,wrongSplit))
    print(string.format("OAM DMA: %d starts, %d observed first/last OAMDATA writes (the CPU is halted between them)",dmaStarts,dmaEndpoints))
    for _,x in ipairs(splitMoves) do print(x) end
    for _,x in ipairs(unsafe) do print(x) end
    print(string.format("RAM audit: %d distinct read-without-observed-write addresses, lower bound; debugger cannot distinguish intentional power-on entropy or prior battery state",count))
    local passed=badPixels==0 and badRam==0 and unknown==0 and active==irqPrep+parallax and renderingData==0 and wrongSplit==0
    print(string.format("%s: %d replay frames, %d pictures, %d pixels compared (%d differ in %d pictures), %d RAM bytes compared (%d differ), %d boot frames",passed and (partial and "DIAGNOSTIC" or "PASS") or "FAIL",frame,checked,pixelCount,badPixels,badPictures,ramCount,badRam,bootFrames))
    done=true;emu.stop(passed and 0 or 3)
  end
  local function advance()
    -- At a single end-of-picture boundary, complete previous F, then execute
    -- exactly the recorded setup writes and pad for the coming picture.
    while at<=#plan do
      local line=plan[at];at=at+1
      local op=line:sub(1,1)
      if op=="F" then pad=assert(tonumber(line:match("^F (%d+)$")));return
      elseif op=="W" then local a,v=line:match("^W (%x+) (%x+)$");put(assert(tonumber(a,16)),assert(tonumber(v,16)))
      elseif op=="C" then
        compare(line)
        local label=line:match("^C %d+ (%S+)")
        if label==os.getenv("REPLAY_STOP_AFTER") then finish(true);return end
      else error("invalid replay record: "..line) end
    end
    assert(checked>0 and #pixels==1536+checked*122880,"recording length mismatch")
    if diagnostic and pendingNeighbor then tail=true;pad=0 else finish() end
  end
  local watchfile=os.getenv("REPLAY_WATCH")
  if watchfile then
    local ordered={}
    for a in readfile(root.."/"..watchfile):gmatch("%x+") do ordered[#ordered+1]=tonumber(a,16) end
    table.sort(ordered)
    local seen={}
    local function watchRead(a,v)
      if seen[a] then return end
      local physical=emu.convertAddress(a,emu.memType.nesMemory)
      if not physical or physical.memType~=emu.memType.nesSaveRam or physical.address~=a-0x6000 then return end
      seen[a]=true
      local line,dot,pc=state();local code={}
      if pc then for i=-5,3 do code[#code+1]=string.format("%02X",emu.read((pc+i)&65535,debug)) end end
      print(string.format("read watch $%04X=%02X frame %d bank %02X PC %s PPU %s,%s bytes PC-5..+3 %s",a,v,frame,get(bankaddr),pc and string.format("%04X",pc) or "?",tostring(line),tostring(dot),table.concat(code," ")))
    end
    local i=1
    while i<=#ordered do local first=ordered[i];local last=first;i=i+1;while i<=#ordered and ordered[i]==last+1 do last=ordered[i];i=i+1 end
      emu.addMemoryCallback(guard(watchRead),emu.callbackType.read,first,last)
    end
  end
  if os.getenv("REPLAY_TRACE_TITLE")=="1" then
    local data=readfile(prefix..".title.addr");local a,b=data:match("^(%x+) (%x+)\n");local fields={}
    for name,addr,n in data:gmatch("([%w_]+) (%x+) (%d+)\n") do fields[#fields+1]={name,tonumber(addr,16),tonumber(n)} end
    -- The first line is two addresses, not a field; parse named fields only.
    local draws=0
    local function trace(phase)
      if get(bankaddr)~=0xd7 then return end
      if phase=="draw" then draws=draws+1 end
      local values={}
      for _,f in ipairs(fields) do if f[1]:match("^[A-Z_]") then
        local v=0;for i=0,f[3]-1 do v=v|(get(f[2]+i)<<(8*i)) end
        values[#values+1]=f[1].."="..string.format("%x",v)
      end end
      print(string.format("TITLESTATE %d %s frame %d %s",draws,phase,frame,table.concat(values," ")))
    end
    emu.addMemoryCallback(guard(function() trace("draw") end),emu.callbackType.exec,tonumber(a,16))
    emu.addMemoryCallback(guard(function() trace("fire") end),emu.callbackType.exec,tonumber(b,16))
  end
  emu.addMemoryCallback(guard(function() if not started and get(bankaddr)==0x9b then armed=true end end),emu.callbackType.exec,anchor)
  local function wrote(a,v)
    -- Audit the trigger and both ends of each contiguous OAM transfer. Some
    -- Mesen versions deliver all 256 DMA writes, others only the CPU trigger.
    -- Avoid requesting a full debugger state for every byte in those transfers.
    if a==0x4014 then dmaRemaining=256;dmaStarts=dmaStarts+1
    elseif a==0x2004 and dmaRemaining>0 then
      dmaRemaining=dmaRemaining-1
      if dmaRemaining~=255 and dmaRemaining~=0 then return end
      dmaEndpoints=dmaEndpoints+1
    end
    local scan,dot,pc=state()
    if not scan or not dot or not pc then unknown=unknown+1;return end
    local irq=pc>=irqStart and pc<irqEnd
    local par=a==0x2005 and pc>=parStart and pc<parEnd and get(bankaddr)==0xbe
    if a==0x5104 and v==1 and scan>=0 and scan<240 and irq then
      split=scan;splits[scan]=(splits[scan] or 0)+1;lo=math.min(lo,dot);hi=math.max(hi,dot)
    end
    local render=mask&0x18~=0
    local pre=scan==-1 or scan==261
    local data=a==0x2007 or a==0x2004 or a==0x4014
    if a~=0x5104 and render and scan>=0 and scan<240 and dot>=257 then hblank=hblank+1 end
    if a~=0x5104 and render and pre then preRender=preRender+1 end
    if data and render and (pre or scan>=0 and scan<240) then
      renderingData=renderingData+1
      if #unsafe<20 then unsafe[#unsafe+1]=string.format("rendering-on data write frame %d line %d dot %d PC %04X $%04X=%02X",frame,scan,dot,pc,a,v) end
    end
    if a~=0x5104 and scan>=0 and scan<240 and dot<257 then
      if mask&0x18~=0 then
        active=active+1
        if irq then irqPrep=irqPrep+1 elseif par then parallax=parallax+1 elseif #unsafe<20 then unsafe[#unsafe+1]=string.format("active-picture write frame %d line %d dot %d PC %04X $%04X=%02X",frame,scan,dot,pc,a,v) end
      else forced=forced+1 end
    end
    if a==0x2001 then mask=v end
  end
  for _,a in ipairs{0x2000,0x2001,0x2003,0x2004,0x2005,0x2006,0x2007,0x4014,0x5104} do emu.addMemoryCallback(guard(wrote),emu.callbackType.write,a) end
  emu.addEventCallback(guard(function()
    emu.setInput({right=pad&1~=0,left=pad&2~=0,down=pad&4~=0,up=pad&8~=0,start=pad&16~=0,select=pad&32~=0,b=pad&64~=0,a=pad&128~=0},0)
  end),emu.eventType.inputPolled)
  emu.addEventCallback(guard(function()
    if split~=nil then
      splitFrames=splitFrames+1
      if split~=23 then wrongSplit=wrongSplit+1;if #splitMoves<30 then splitMoves[#splitMoves+1]=string.format("HUD split frame %d: unexpected line %d",frame,split) end end
      if lastSplit~=nil and split~=lastSplit then moved=moved+1;if #splitMoves<30 then splitMoves[#splitMoves+1]=string.format("HUD split moved at frame %d: line %d to %d",frame,lastSplit,split) end end
      lastSplit=split
    end
    split=nil
    if not started then
      bootFrames=bootFrames+1;assert(bootFrames<500,"no notice at power-on")
      if not armed then return end
      started=true;local scan,dot,pc=state();print(string.format("notice anchor after %d boot frames, PPU %s,%s PC %s",bootFrames,tostring(scan),tostring(dot),pc and string.format("%04X",pc) or "?"));auditRam("power-on-anchor");advance();return
    end
    if pendingNeighbor then
      local n=pendingNeighbor;pendingNeighbor=nil
      local after=pixelErrors(emu.getScreenBuffer(),n.offset)
      print(string.format("neighbors frame %d %s, pixels different n-1=%d n=%d n+1=%d",n.frame,n.label,n.before,n.at,after))
    end
    if tail then finish();return end
    frame=frame+1;advance()
    if diagnostic and checkpoints[frame+1] then previousScreen=emu.getScreenBuffer() end
  end),emu.eventType.endFrame)
end
local ok,err=pcall(run)
if not ok then print("FAIL: "..tostring(err));emu.stop(3) end
