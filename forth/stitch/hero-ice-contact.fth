\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Ice below the hero and water above him.
BVAR HL_COL  BVAR H_WIN_SAFE  BVAR H_WIN_OR  BVAR H_JP
BVAR H_R  BVAR H_R0  BVAR H_BODYY
PRIM HL_AT A-A  PRIM H_BODY -  PRIM H_COARSE_BODY -  PRIM H_ROW_FLAGS -A
: HERO-ICE-CONTACT
  0 HL_COL C!
  H_WIN_SAFE C@ IF H_WIN_OR C@ 18 AND 0= IF EXIT THEN THEN
  8 HL_AT 19 AND 3 = IF 2 HL_COL C! THEN
  H_JP C@ 0= IF EXIT THEN
  H_BODY H_COARSE_BODY
  H_R0 C@ H_R C!
  H_BODYY C@ 15 AND 0= IF H_R C@ 1- H_R C! THEN
  H_ROW_FLAGS 16 AND HL_COL C@ OR HL_COL C! ;
