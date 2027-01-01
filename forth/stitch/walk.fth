\ The camel (X = 0) and the caravan (1) of the credits: each comes, stands almost still, and leaves: oCamelCredits.gml. credits.fth, EN_WALK
\ CR_STATUS: 0 comes, 1 stands, 2 leaves. Carry set: it has gone
BFIELD CR_X  BFIELD CR_XH  BFIELD CR_STATUS  BFIELD CR_PART  BFIELD CR_IMAGE  BFIELD WALK_PLACES  BFIELD WALK_ENDS
PRIM WALK_GONE -  PRIM WALK_ON -
: LEFT           CR_X C@ 0= IF CR_XH C@ 1- CR_XH C! THEN  CR_X C@ 1- CR_X C! ;      \ a pixel
CALLED LEFT
: COMES          LEFT  CR_XH C@ 0= IF  CR_X C@ WALK_PLACES C@ U< IF 1 CR_STATUS C! THEN  THEN ;
: STANDS         CR_PART C@ 1+ CR_PART C!  CR_PART C@ 100 U< 0= IF 0 CR_PART C! LEFT THEN ;      \ 0.01 a step
: EN-WALKS
  CR_STATUS C@ 0= IF COMES ELSE  CR_STATUS C@ 1 = IF STANDS ELSE LEFT LEFT THEN  THEN
  CR_IMAGE C@ 1+ CR_IMAGE C!  CR_IMAGE C@ WALK_ENDS C@ U< 0= IF 0 CR_IMAGE C! THEN
  CR_XH C@ C>S 0< IF
    CR_X C@ 192 U< IF WALK_GONE EXIT THEN
    CR_X C@ 192 = IF  CR_PART C@ IF WALK_GONE EXIT THEN  THEN  THEN
  WALK_ON ;
