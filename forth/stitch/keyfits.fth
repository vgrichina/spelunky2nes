\ Does the key in his hands reach the locked chest? game-rare.fth, part 11. The answer is in GTMP, 0: no.
BVAR GTMP
WVAR KEY_DX  WVAR KEY_DY                          \ from the chest to the key; they are used up
: KEY-REACHES
  0 GTMP C!
  9 KEY_DX +!  KEY_DX @ 19 U< IF                  \ less than 10 to either side
    5 KEY_DY +!  KEY_DY @ 17 U< IF  1 GTMP C!  THEN   \ less than 6 above, 12 below
  THEN ;
