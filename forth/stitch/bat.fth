\ The bat's rules, for both consoles: oBat.gml, reference/creatures.js. It has moved already; what it touches comes after.
\ STATUS: 0 hangs, 1 flies.
: BAT-HANGS
  HERO-DEAD? 0=  CEILING? 0=  16 HERO-BELOW? 90 HERO-WITHIN? && ||  && IF  STATUS C@ 1 C+ STATUS C!  THEN ;
: ALONG-WALLS  \ something in the way: beside it up or down, over or under it to the side, unless he is less than 9 from its left edge
  WALL-TOWARDS-HERO? IF  0 X-SPEED!  UP-OR-DOWN Y-SPEED!  THEN
  FLOOR-TOWARDS-HERO? IF  8 HERO-ASIDE? IF  LEFT-OR-RIGHT X-SPEED!  0 Y-SPEED!  THEN THEN ;
: BAT-GOES-HOME  \ up, and hang there
  0 X-SPEED!  CEILING? IF  0 STATUS C!  0 Y-SPEED!  ELSE  -1 Y-SPEED!  THEN ;
: BAT-FLIES
  HERO-DEAD? 0=  160 HERO-WITHIN? && IF  FLY-TO-HERO  ALONG-WALLS  LOOK-AT-HERO  ELSE  BAT-GOES-HOME  THEN ;
: BAT  STATUS C@ IF BAT-FLIES ELSE BAT-HANGS THEN ;
