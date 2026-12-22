-- MesenCE check of the generator: 24 levels against reference/gen.js (gen-expect.bin, made by gen-expect.js)
local function run()
local root = assert(os.getenv("ROOT"), "ROOT must point to the project")
local function read(path)
  local f = assert(io.open(root.."/"..path, "rb"))
  local data = f:read("a")
  f:close()
  return data
end
local TESTOP
for a,n in read("build/levels/forth/gen.sym"):gmatch("(%x+) ([^\r\n]+)") do if n=="TESTOP" then TESTOP=tonumber(a,16) end end
local want = read("build/levels/gen-expect.bin")
local LEVELS, HEAD, cpu = #want//3600, 0x7AA0, emu.memType.nesDebug
local function byte(level,i) return want:byte(level*3600+i+1) end
local function check(level,from,count,at,name)
  for i=0,count-1 do
    local got=emu.read(at+i,cpu)
    if got~=byte(level,from+i) then error(string.format("level %d %s +%d: %d, reference %d",level,name,i,got,byte(level,from+i))) end
  end
end
local level, frames, wait, longest, sum = -1, 0, 10, 0, 0
local done=false
local function frame()
  if done then return end
  if wait>0 then wait=wait-1;return end
  if level>=0 then
    frames=frames+1
    assert(frames<600,"it does not come back")
    if emu.read(TESTOP,cpu)~=0 then return end
    longest=math.max(longest,frames);sum=sum+frames
    check(level,8,1,HEAD+5,"state")
    check(level,9,26,HEAD+8,"head")
    check(level,40,1428,0x6000,"KIND")
    check(level,1468,1428,0x6910,"LOOK")
    local n=byte(level,7)
    check(level,2896,4*n,0x7220,"things")
    assert(emu.read(0x7220+4*n,cpu)==0,"the list has no end")
  end
  level=level+1
  if level==LEVELS then
    print(string.format("PASS: %d levels equal the reference; frames per level: average %.1f, longest %d",LEVELS,sum/LEVELS,longest))
    done=true;emu.stop(0);return
  end
  for i=0,6 do emu.write(HEAD+i,byte(level,i),cpu) end
  frames=0
  emu.write(TESTOP,1,cpu)
end
emu.addEventCallback(function()
  local ok,err=pcall(frame)
  if not ok then print(err);emu.stop(3) end
end,emu.eventType.endFrame)
end
local ok,err=pcall(run)
if not ok then print(err);emu.stop(3) end
