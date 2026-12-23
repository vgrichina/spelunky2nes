-- MesenCE check of build/mines.nes: the levels that game.js played are played again with the same pad. After every step the
-- hero, his picture and the camera are compared with the reference's, and every sixth step all pixels of the screen.
-- What is expected comes from the references and the art files: node player/test/game.js expect
local function run()
local root = assert(os.getenv("ROOT"), "ROOT must point to the project")
local function read(path)
  local f = assert(io.open(root.."/"..path, "rb"))
  local data = f:read("a")
  f:close()
  return data
end
local sym={}
for a,n in read("build/levels/game/game.sym"):gmatch("(%x+) ([^\r\n]+)") do sym[n]=tonumber(a,16) end
local want = read("build/levels/game/expect.bin")
local rgb = {}
local colours = read("build/engine/forth/nes-colours.bin")
for i=0,63 do rgb[i]=colours:byte(i*3+1)<<16 | colours:byte(i*3+2)<<8 | colours:byte(i*3+3) end
local ram, cpu = emu.memType.nesInternalRam, emu.memType.nesDebug
local function get(a) return emu.read(a, a<0x2000 and ram or cpu) end
local function put(a,v) emu.write(a, v&255, a<0x2000 and ram or cpu) end
local function word(n) return get(sym[n]) | get(sym[n]+1)<<8 end
local function setWord(n,v) put(sym[n],v);put(sym[n]+1,v>>8) end

-- the file
local at = 1
local function byte() at=at+1;return want:byte(at-1) end
local function num() local v=byte();return v | byte()<<8 end
local count, fields = byte(), byte()
local width = {}
for i=1,fields do width[i]=byte() end
local stop = want:find("\n",at,true)
local names = {}
for n in want:sub(at,stop-1):gmatch("%S+") do names[#names+1]=n end
at = stop+1
local still = {}
for _,n in ipairs{"notice","gameover"} do still[n]=at;at=at+61440 end
local levels = {}
for i=1,count do
  local asked = byte()
  local l = {asked=asked>0, wanted=asked>>1, head={}, steps={}, pictures={}}
  for k=1,7 do l.head[k]=byte() end
  l.over=byte()
  local steps, pictures = num(), byte()
  for k=1,steps do
    local s={pad=byte(),x=num(),y=num()}
    for f=1,fields do s[f]=width[f]==2 and num() or byte() end
    l.steps[k]=s
  end
  for k=1,pictures do local step=num();l.pictures[step]=at;at=at+61440 end
  if l.over==1 then l.count=at;at=at+61440 end
  levels[i]=l
end
assert(at==#want+1,"expect.bin has another length")

local pictures, steps, screens = 0, 0, 0
local function compare(from,what)
  local pixels=emu.getScreenBuffer()
  for i=0,61439 do
    local c=want:byte(from+i)
    if pixels[i+1]&0xffffff ~= rgb[c] then
      error(string.format("%s: pixel %d,%d is %06x, wanted %06x (colour %02x)",what,i%256,i//256,pixels[i+1]&0xffffff,rgb[c],c))
    end
  end
end
local n, now, step, shown, pending, stage, wait = 0, 0, 0, 0, 0, "notice", 0
local level
local counted, press, since=nil,nil,0  -- the count after the last level that ended through its exit
-- late pictures: 1 in 300 steps at most, as in game.js, and 1 in 40 of all steps in the 12 after the test has put him elsewhere
local lateSeen, sincePut, lateInPlay, lateAll = 0, 0, 0, 0
local done=false
local function guard(f) return function()
  if done then return end
  local ok,err=pcall(f)
  if not ok then done=true;print(err);emu.stop(3) end
end end
-- words in the banks at C000 count only while their bank is there
local bankOf={}
for p,n in read("build/levels/game/game.parts"):gmatch("(%d+) %x+ ([^\r\n]+)") do bankOf[n]=({[3]=21,[4]=18,[5]=19,[6]=20,[7]=25,[8]=26,[9]=27,[10]=5})[tonumber(p)] end
local function on(name,f)
  local a,g=sym[name],f
  if a>=0xC000 and a<0xE000 then g=function() if get(sym.MAPPER_BANK)==0x80|bankOf[name] then f() end end end
  emu.addMemoryCallback(guard(g),emu.callbackType.exec,sym[name]) end
local function playing() return stage=="play" and step<#level.steps end
local function nextLevel()
  now=now+1;level=levels[now];step=0;shown=0;pending=0;wait=0
  if not level then
    assert(lateInPlay<=steps/300,string.format("%d late pictures in %d steps",lateInPlay,steps))
    assert(lateAll-lateInPlay<=steps/40,string.format("%d late pictures just after he was put elsewhere, in %d steps",lateAll-lateInPlay,steps))
    print(string.format("PASS: %d levels, %d steps equal, %d pictures equal, %d still screens, %d late frames, %d of them in play",count,steps,pictures,screens,lateAll,lateInPlay))
    done=true;emu.stop(0);return
  end
  if level.asked then
    for i=1,7 do put(0x7AA0+i-1,level.head[i]) end
    put(sym.LIFE,4);put(sym.WANTED,level.wanted);put(sym.DEFILED,0);put(sym.KALI_GIFT,0);put(sym.KALI_SEEN,0);setWord("KALI_FAVOR",0);setWord("WISH",3) -- as NEW-CAVE does
  end
  stage="load"
end
on("TAKE_PAD",function() if playing() then put(sym.PAD,level.steps[step+1].pad);put(sym.PADPRESSED,0);put(sym.PADRELEASED,0) end end)
on("REMEMBER",function()
  if not playing() then return end
  local s=level.steps[step+1]
  if s.x+s.y>0 then setWord("H_X",s.x);setWord("H_Y",s.y);sincePut=0 end
end)
on("SAY_CHANGES",function()
  if not playing() then return end
  step=step+1;steps=steps+1;sincePut=sincePut+1
  local l=get(sym.LATE)
  if l>lateSeen then lateAll=lateAll+l-lateSeen;if sincePut>12 then lateInPlay=lateInPlay+l-lateSeen end end
  lateSeen=l
  local s=level.steps[step]
  for f=1,fields do
    local v=width[f]==2 and word(names[f]) or get(sym[names[f]])
    if v~=s[f] then error(string.format("level %d of the list, step %d: %s is %d, reference %d",now,step,names[f],v,s[f])) end
  end
  pending=step
end)
-- after a level the count waits for a button
on("NEWPAD",function() if press then put(sym.PAD,press);press=nil else put(sym.PAD,0) end end)
on("VIEW",function() if stage=="load" then stage="view" end end)
on("NMI",function() if stage=="play" and get(sym.READY)&0x80~=0 and pending>0 then shown=pending;pending=0 end end)
emu.addEventCallback(guard(function()
  n=n+1;wait=wait+1
  assert(wait<1500,"nothing happens in stage "..stage)
  if stage=="notice" then
    if n==40 then compare(still.notice,"notice");screens=screens+1;nextLevel() end
  elseif stage=="view" then
    if word("LOADING")==0 then
      for i=1,5 do assert(get(0x7AA0+i-1)==level.head[i],"another level than expected") end
      stage="play";wait=0
    end
  elseif stage=="play" then
    wait=0
    local p=level.pictures[shown]
    if p and word("LOADING")==0 then compare(p,string.format("level %d of the list, step %d",now,shown));pictures=pictures+1 end
    if step==#level.steps then
      counted=level.count;since=0
      if level.over==1 and levels[now+1] and not levels[now+1].asked then nextLevel()
      else stage=level.over==2 and "over" or level.over==1 and "leave" or "ready" end
      if stage=="over" then for i=0,2 do put(sym.MONEY+i,0) end end   -- the picture that is kept shows $0
    end
  elseif stage=="over" then
    if word("LOADING")~=0 and word("LOADMASK")==30 then
      stage="picture";wait=0
    end
  elseif stage=="picture" then
    if wait==8 then compare(still.gameover,"game over");screens=screens+1;nextLevel() end
  elseif stage=="leave" then if word("LOADING")~=0 then stage="settle" end
  elseif stage=="settle" then if word("LOADING")==0 and word("WISH")==0 then nextLevel() end
  elseif stage=="ready" then nextLevel()
  end
  if counted and (stage=="leave" or stage=="settle" or stage=="load") and word("LOADING")~=0 and word("LOADMASK")==30 then
    since=since+1
    if since==900 then compare(counted,"count after a level");screens=screens+1;put(0x6601,1);counted=nil -- BT_EVENT of between.fth: he goes on. The room has its own way to read the pad
    end
  end
end),emu.eventType.endFrame)
end
local ok,err=pcall(run)
if not ok then print(err);emu.stop(3) end
