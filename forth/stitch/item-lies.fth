\ Can this creature lie on the altar? IG_R = how far its middle is to the right of its place, 255: no.
BVAR IG_R  BFIELD OTYPE  BFIELD OXF  BFIELD OVXL  BFIELD OVXH  BFIELD OVYL  BFIELD OVYH
: LIES?
  255 IG_R C!
  OVXL C@ OVXH C@ OR OVYL C@ OR OVYH C@ OR IF EXIT THEN
  OTYPE C@ IT_DAMSEL = IF
    OXF C@ 2 = OXF C@ 99 = OR IF  0 IG_R C!  THEN  EXIT  THEN        \ thrown down, or dead
  97 OXF C@ U< IF  8 IG_R C!  THEN ;                                 \ 98 stunned, 99 dead
