\ May a new particle appear? Only if the last step left time for it. game-particles.fth
BVAR FX_KIND  BVAR GIVEN  BVAR SPARE  BVAR LATE  BVAR LASTLATE  BVAR AREA_NUMBER  BVAR GEN_FLAGS
PRIM FX_EMIT A-  PRIM FX_BUBBLES -C             \ true: two bubbles are there, the other places are for other effects
: ASKED? ( kind -- f ) FX_KIND C@ = ;
: MAKES
  GIVEN C@ 0= IF EXIT THEN  SPARE C@ 5 U< IF EXIT THEN  LATE C@ LASTLATE C@ = 0= IF EXIT THEN
  FX_KIND C@ 24 - $FF AND 4 U< IF               \ bubble, drip, bones: their pictures are on the Jungle's page,
    AREA_NUMBER C@ 1 = IF  24 ASKED? IF  FX_BUBBLES IF EXIT THEN  THEN
    ELSE  AREA_NUMBER C@ 2 = IF  25 ASKED? 0= IF EXIT THEN      \ the drip on that of the ice too,
    ELSE  AREA_NUMBER C@ 3 = 0= IF EXIT THEN  FX_KIND C@ 26 U< IF EXIT THEN   \ bones on the Temple's
    THEN THEN THEN
  18 ASKED? IF  GEN_FLAGS C@ 2 AND IF EXIT THEN THEN            \ dead branches of a graveyard have no leaves
  FX_KIND C@ FX_EMIT ;
