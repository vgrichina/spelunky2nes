\ A cell has changed from CKIND to MT2: leaves fall, or water splashes. area-cells.fth, AEDIT
BVAR CKIND  BVAR MT2
PRIM CELL_FX A-        \ that effect in the middle of the cell CC, CR
: WAS?   ( kind -- f ) CKIND C@ = ;
: IS?    ( kind -- f ) MT2 C@ = ;
: SPLASHES             \ unless it is still water
  K_WATER IS? IF EXIT THEN  K_WATERTOP IS? IF EXIT THEN  33 CELL_FX ;
: SHEDS
  K_WATER WAS? IF SPLASHES EXIT THEN
  K_WATERTOP WAS? IF SPLASHES EXIT THEN
  CKIND C@ K_BRANCH U< IF EXIT THEN  K_LEAVES_TOP CKIND C@ U< IF EXIT THEN
  MT2 C@ CKIND C@ = 0= IF 32 CELL_FX THEN ;
