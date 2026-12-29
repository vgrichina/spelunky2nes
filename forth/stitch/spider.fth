\ The spiders' rules, for both consoles: oSpiderHang.gml, oSpider.gml, reference/creatures.js. What it touches comes after.
\ One that hangs drops when nothing holds it or the hero comes under it. Then it is another creature.
: HERO-UNDER?    HERO-IN-COLUMN?  90 HERO-DOWN? && ;
: SPIDER-HANGS   HELD? 0=  HERO-UNDER? || IF  A-SPIDER BECOMES  ELSE  TOUCH-HERO  THEN ;

\ The one that jumps has moved already. STATUS: 0 rests, 1 jumps, 2 waits for its next jump.
: SPIDER-JUMPS   \ towards him, 2.5 across, 2 to 5 up
  HERO-RIGHT? IF  1 FACING C!  2 X-SPEED-AND-HALF!  ELSE  0 FACING C!  -3 X-SPEED-AND-HALF!  THEN  -2 0-TO-3 C- Y-SPEED! ;
CALLED SPIDER-JUMPS
: OFF-WALLS      WALL-AT-RIGHT? IF 1 X-SPEED! THEN  WALL-AT-LEFT? IF -1 X-SPEED! THEN ;
: SPIDER-WAITS   ON-FLOOR? IF 0 X-SPEED! THEN
  TIMER C@ 1 C- TIMER C!  TIMER C@ 0= IF  1 STATUS C!  ON-FLOOR? IF SPIDER-JUMPS THEN  THEN ;
: SPIDER-HUNTS   90 HERO-NEAR? IF
    ON-FLOOR? IF  SPIDER-JUMPS  1-IN-4? IF  0 STATUS C!  0 X-SPEED!  0 Y-SPEED!  THEN THEN
  ELSE  0 STATUS C!  THEN ;
: SPIDER-RESTS   16 BELOW 5 C+ TIMER C!  2 STATUS C! ;
: SPIDER
  OFF-WALLS
  STATUS C@ IF  STATUS C@ 2 C= IF SPIDER-WAITS ELSE SPIDER-HUNTS THEN  ELSE  SPIDER-RESTS  THEN
  UNDER-CEILING? IF 1 Y-SPEED! THEN ;
