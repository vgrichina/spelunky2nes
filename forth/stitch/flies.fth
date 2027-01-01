\ Is the thing in slot X fast enough to hurt a creature? More than two pixels a step: game-hits.fth.
BVAR FLIES  BVAR FLEWX  BVAR FLEWY  BVAR IG_SLOT  BVAR IG_HELD
BFIELD OANIM  BFIELD OXL  BFIELD OYL
: A? ( type -- f ) OTYPE C@ = ;
: IT-FLIES             \ gold and gems hurt nobody: oTreasure.gml has nothing of that, oItem.gml 311 has. The idol is an item
  OTYPE C@ IT_GOLDBAR - $FF AND  IT_RUBYBIG IT_GOLDBAR - 1+ U< IF EXIT THEN
  OTYPE C@ IT_EMERALD - $FF AND  IT_DIAMOND IT_EMERALD - 1+ U< IF EXIT THEN
  IT_GOLDCHUNK A? IF EXIT THEN  IT_GOLDNUGGET A? IF EXIT THEN
  OXL C@ FLEWX C!  OYL C@ FLEWY C!               \ to tell later whether it was inside: HIT_AFTER
  1 FLIES C! ;
CALLED IT-FLIES
: WHO-FLIES
  0 FLIES C!
  IG_SLOT C@ IG_HELD C@ = IF EXIT THEN
  IT_ROPETHROW A? IF EXIT THEN
  IT_ARROW A? IF  OANIM C@ 1 = IF EXIT THEN THEN  \ just shot: it moves from the next step on
  OVXH C@ 2 = IF  OVXL C@ IF  IT-FLIES EXIT  THEN
  ELSE  OVXH C@ 2 + $FF AND 4 U< 0= IF  IT-FLIES EXIT  THEN THEN
  OVYH C@ 2 = IF  OVYL C@ IF IT-FLIES THEN  EXIT  THEN
  OVYH C@ 2 + $FF AND 4 U< 0= IF IT-FLIES THEN ;
