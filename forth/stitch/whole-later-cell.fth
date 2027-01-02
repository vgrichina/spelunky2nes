\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
BVAR H_C  BVAR H_R  BVAR HL_F  BVAR HL_T
PRIM H_FLAG_AT AY-A  PRIM HL_HEIGHT -A

INLINE FLAGS-OUT a-
NES: rts
GBC: -
INLINE DEPTH-FITS? AB-F
NES: cmp @2 | beq no | ge
GBC: -

: TRIM-TOP  HL_F C@ 247 AND FLAGS-OUT ;
: CELL-AT-DEPTH
  H_C C@ H_R C@ H_FLAG_AT HL_F C!
  HL_F C@ 72 AND IF
    HL_F C@ 64 AND IF
      HL_F C@ 1 AND IF
        HL_HEIGHT HL_T C@ DEPTH-FITS? 0= IF 0 FLAGS-OUT EXIT THEN
      ELSE
        HL_F C@ 136 AND 136 = HL_T C@ 11 U< 0= AND IF TRIM-TOP EXIT THEN
      THEN
    ELSE
      HL_T C@ IF TRIM-TOP EXIT THEN
    THEN
  THEN
  HL_F C@ FLAGS-OUT ;
