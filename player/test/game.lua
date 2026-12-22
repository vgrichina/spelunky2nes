-- MesenCE check of build/mines.nes: six caves, each frame a pixel for pixel comparison, standing and scrolling.
-- The pictures come from reference/gen.js and the art files: node player/test/game.js expect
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
local LEVELS, DOTS = want:byte(1), want:byte(2) | want:byte(3)<<8
local STILL = 3+5*DOTS
local FIRST = STILL+2*61440
local SIZE = 9+6144+672*544
local internal, cpu = emu.memType.nesInternalRam, emu.memType.nesDebug
local function word(n) return emu.read(sym[n],internal) | emu.read(sym[n]+1,internal)<<8 end
local function set(n,v) emu.write(sym[n],v&255,internal);emu.write(sym[n]+1,v>>8,internal) end

local black = 15
local pictures, moving = 0, 0
local function bad(what,x,y,got,code)
  error(string.format("%s: pixel %d,%d is %06x, wanted %06x (colour %02x)",what,x,y,got,rgb[code],code))
end
local function still(k,what)
  local pixels=emu.getScreenBuffer()
  for i=0,61439 do
    local c=want:byte(STILL+k*61440+i+1)
    if pixels[i+1]&0xffffff ~= rgb[c] then bad(what,i%256,i//256,pixels[i+1]&0xffffff,c) end
  end
  pictures=pictures+1
end
local function cave(level,cx,cy)
  local base=FIRST+level*SIZE
  local pixels, hero = emu.getScreenBuffer(), {}
  local hx=want:byte(base+8)*16+8-cx
  local hy=want:byte(base+9)*16+8-cy+23
  for d=0,DOTS-1 do
    local x,y,top,left,c=want:byte(3+5*d+1,3+5*d+5)
    top=hy+top-128;left=hx+left-128
    if top>=23 and top<215 and left>=0 and left<=255 then
      x=hx+x-128;y=hy+y-128
      if x>=8 and x<256 then hero[y*256+x]=c end
    end
  end
  local lines, world = base+9, base+9+6144
  for y=0,239 do for x=0,255 do
    local c=black
    if y<24 then c=want:byte(lines+y*256+x+1)
    elseif x>=8 and y<231 then c=hero[y*256+x] or want:byte(world+(y-24+cy)*672+x+cx+1) end
    local got=pixels[y*256+x+1]&0xffffff
    if got~=rgb[c] then bad(string.format("level %d camera %d,%d",level+1,cx,cy),x,y,got,c) end
  end end
  pictures=pictures+1
end

local n, level, stage, count, place = 0, -1, "notice", 0, 0
local places = {{0,0},{416,336},{205,151}}
local oldx, oldy, longest, transition = 0, 0, 0, 0
local done=false
local function ask()
  level=level+1
  if level==LEVELS then
    print(string.format("PASS: %d levels, %d pictures equal, %d of them while scrolling, %d of the picture between levels; longest wait %d frames",LEVELS,pictures,moving,transition,longest))
    done=true;emu.stop(0);return
  end
  for i=0,6 do emu.write(0x7AA0+i,want:byte(FIRST+level*SIZE+i+1),cpu) end
  set("WISH",3);stage="wait";count=0
end
local function frame()
  if done then return end
  n=n+1
  if stage=="notice" then
    if n==30 then still(0,"notice");ask() end
  elseif stage=="wait" then
    count=count+1
    assert(count<400,"no level appears")
    if word("LOADING")==0 and word("WISH")==0 then longest=math.max(longest,count);stage="first" end
  elseif stage=="first" then
    oldx,oldy=word("DISPX"),word("DISPY")
    cave(level,oldx,oldy)
    place=1;count=0;stage="tour"
    set("TARGETX",places[1][1]);set("TARGETY",places[1][2])
  elseif stage=="tour" then
    count=count+1
    assert(count<80,"the camera does not arrive")
    local x,y=word("DISPX"),word("DISPY")
    cave(level,x,y)
    if x~=oldx or y~=oldy then moving=moving+1 end
    assert(math.abs(x-oldx)<=8 and math.abs(y-oldy)<=8,"the camera jumps")
    oldx,oldy=x,y
    if x==places[place][1] and y==places[place][2] then
      assert(emu.read(sym.LATE,internal)==0,"late frames")
      place=place+1;count=0
      if place<=#places then set("TARGETX",places[place][1]);set("TARGETY",places[place][2])
      elseif level==0 then set("WISH",1);stage="between"
      else ask() end
    end
  elseif stage=="between" then -- the next level by the way of START, over the picture between levels
    count=count+1
    assert(count<400,"no next level")
    if word("LOADING")~=0 and word("MASK")==10 then
      transition=transition+1
      if transition==3 then still(1,"between levels") end
    elseif word("LOADING")==0 and word("WISH")==0 then
      assert(transition>3,"no picture between levels")
      assert(emu.read(0x7AA4,cpu)==2,"not level 2")
      ask()
    end
  end
end
emu.addEventCallback(function()
  local ok,err=pcall(frame)
  if not ok then done=true;print(err);emu.stop(3) end
end,emu.eventType.endFrame)
end
local ok,err=pcall(run)
if not ok then print(err);emu.stop(3) end
