\ Who makes the spikes red that kill him, and whose death is counted. X = the creature. game-particles.fth, FX_BLOODY and FX_COUNT_BEAST
BVAR GTMP  BVAR ITEM_EPOCH
BFIELD OTYPE  BFIELD OSTATUS  BFIELD OFRAME
PRIM FX_SPIKED AY-     \ ( right down -- ) the spikes at that point of him get red
PRIM COUNT_ONE -       \ one more in column GTMP of the killed
: IT? ( type -- f ) OTYPE C@ = ;
: REDDENS              \ the point that has met them: oEnemy.gml 173, oDamsel.gml 147
  T_SKELETON IT? IF EXIT THEN  IT_VAMPIRE IT? IF EXIT THEN  IT_TOMBLORD IT? IF EXIT THEN      \ `bloodless`
  IT_SCARAB IT? IF EXIT THEN  IT_DEADFISH IT? IF EXIT THEN
  T_GIANT IT? IF 16 16 FX_SPIKED EXIT THEN
  T_DAMSEL IT? IF 0 6 FX_SPIKED EXIT THEN
  8 16 FX_SPIKED ;
: COUNTS-HIM
  ITEM_EPOCH C@ 1+ ITEM_EPOCH C!
  OSTATUS C@ 64 AND IF EXIT THEN
  OFRAME C@ 255 = IF  GTMP C@ COUNT_MEGAMOUTHS = 0= IF EXIT THEN  THEN     \ the terrain's kill; the mega mouth can also use that frame while turning
  COUNT_ONE ;
