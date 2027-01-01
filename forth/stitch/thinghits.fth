\ A thrown thing has hit a creature. game-hits.fth, HIT_AFTER. X = the thing. GTMP: 0 it is gone, 1 it flies on
BVAR IG_SIDE_HI  BVAR IG_REMOVED  BVAR GTMP
PRIM THING_SLOWS -
: THING-HITS
  255 IG_SIDE_HI C!                                    \ IG_TREASURE_MOTION may no longer copy this one
  OTYPE C@ IT_ARROW =  OTYPE C@ IT_FISHBONE =  OR IF   \ these break
    OSTATUS C@ 128 OR OSTATUS C!  1 IG_REMOVED C!  0 GTMP C!  EXIT
  THEN
  THING_SLOWS  1 GTMP C! ;                             \ to 0.3 of its speed
