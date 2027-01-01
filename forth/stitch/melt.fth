\ Thin ice melts under the hero: 2 less in each step that he touches it, and at nothing the cell is empty. hero-later.fth
\ H_WEBREC holds the cells, 3 bytes each: column, row, what is left; 128 added, he touched it. HL_PX: place in the list.
BVAR HL_PX  BVAR HL_PY  BVAR H_WEBCOUNT
PRIM HL_ICE -  PRIM HL_ICE_TIME -  PRIM HL_ICE_LOOKS -T  PRIM HL_ICE_THIN -  PRIM HL_ICE_GONE -C  PRIM HL_EMPTIED -  PRIM HL_ICE_LAST -
: SHRINKS        \ another picture for each 10
  HL_PY C@ 2 - HL_PY C!  HL_ICE_TIME  HL_ICE_LOOKS IF HL_ICE_THIN THEN  HL_PX C@ 3 + HL_PX C! ;
: MELTS-AWAY     \ the last in the list takes its place; with no room in the queue of cells, again in the next step
  HL_ICE_GONE IF HL_EMPTIED HL_ICE_LAST EXIT THEN
  128 HL_PY C!  HL_ICE_TIME  HL_PX C@ 3 + HL_PX C! ;
: ONE-CELL
  HL_ICE
  HL_PY C@ 128 AND 0= IF HL_PX C@ 3 + HL_PX C! EXIT THEN
  HL_PY C@ 127 AND HL_PY C!
  HL_PY C@ 3 U< IF MELTS-AWAY ELSE SHRINKS THEN ;
: MELT           0 HL_PX C!  BEGIN HL_PX C@ H_WEBCOUNT C@ U< WHILE ONE-CELL REPEAT ;
