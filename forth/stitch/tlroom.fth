\ The title room: how the flare falls (oItem.gml), and when the house welcomes him. title.fth.
BVAR TL_FY  BVAR TL_FYH  BVAR TL_FVY  BVAR TL_FVYH
BVAR TL_OPEN  BVAR TL_WHO  BVAR TL_GREET  BVAR H_X  BVAR H_Y  BVAR GTMP
PRIM TL_HEAVY -                                  \ 0.6 a step faster
PRIM TL_BACK -                                   \ up again at half the speed
PRIM TL_SIGN -                                   \ the welcome if TL_GREET is 1, else the bricks
: FLARE-FALLS
  TL_FYH C@ $80 AND 0= IF  TL_FY C@ 188 U< 0= IF   \ on the floor
    188 TL_FY C!
    TL_FVYH C@ $80 AND 0= IF  TL_FVYH C@ 2 U< 0= IF  TL_BACK EXIT  THEN THEN
    0 TL_FVY C!  0 TL_FVYH C!  EXIT
  THEN THEN
  TL_HEAVY
  TL_FVYH C@ $80 AND IF EXIT THEN
  TL_FVYH C@ 8 U< IF EXIT THEN
  8 TL_FVYH C!  0 TL_FVY C! ;                    \ 8 at most
: HOUSE-GREETS  \ on the ledge, if one of its doors is open
  0 GTMP C!
  TL_OPEN C@ 4 AND IF  TL_WHO C@ 2 = IF
    H_X C@ 208 U< IF  H_Y C@ 144 U< IF  1 GTMP C!  THEN THEN
  THEN THEN
  GTMP C@ TL_GREET C@ = IF EXIT THEN
  GTMP C@ TL_GREET C!  TL_SIGN ;
