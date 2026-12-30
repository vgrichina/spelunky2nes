\ What the yeti and his brother the hawkman share, and the vampire some of it: oYeti.gml, oHawkman.gml, oVampire.gml. Banks 46, 50 and 43.
\ STATUS: 0 stands, 1 walks, 2 runs at the hero, 3 throws him, 98 lies stunned, 99 dead. APIC of the brothers: 0 stands, 1 runs, 3 to 7 lies, 8 dead, 9 and 10 carried.
PRIM ALETGO -  PRIM ACARRIED -  PRIM APLACE -  PRIM AAGAIN -  PRIM MSLOW -  PRIM ATUMBLE -  PRIM AMEETS -C  BVAR MFLY
: LIES?          STATUS C@ 98 U< 0= ;
: SLIDES?        OVXL C@ OVXH C@ OR 0<> ;
: STILL?         OVXL C@ OVXH C@ OR OVYL C@ OR OVYH C@ OR 0= ;
: CRIES          20 SOUND! ;                                          \ sndCavemanDie
: ALIVE-BEFORE?  MSGX C@ 0<>  MSGX C@ C>S 0< 0= AND ;
: CRUSHED-ALIVE? LIES? 0= FREE? AND  8 8 SOLID-AT? AND ;
: CRUSHED-LYING? LIES?  8 12 SOLID-AT? AND ;
: JUMPS-WALL     MSGX C@ MSGY C@ OR 2 AND IF  6 AUPWARD  1 WALKS-ON  TIMER C@ 10 - TIMER C!  THEN ;
: WAITS          \ the time is below 0 after a jump. It may be 200: hit just as its throw ended
  TIMER C@ 0<>  TIMER C@ 246 U< AND IF  ON-FLOOR? 0= IF EXIT THEN  TICK 0= IF EXIT THEN  THEN
  0 TIMER C!  AGOES ;
: STRIDES        FACING C@ IF 1 ELSE 254 THEN OVXH C!  128 OVXL C! ;      \ 1.5
: LIES-HOW       ( marks -- )  \ 2 in the marks: it has touched the floor since it was thrown
  SLIDES? 0= HAS-LIVES? AND IF DROP 3 SHOWS EXIT THEN
  2 AND IF  OVYH C@ C>S 0< IF 4 SHOWS ELSE 5 SHOWS THEN  ELSE  SLIDES? IF 6 SHOWS ELSE 7 SHOWS THEN  THEN ;
: SHOWS-HOW
  STATUS C@ 98 = IF 98 MFLY C! THEN
  STATUS C@ 98 U< STATUS C@ 3 = 0= AND IF  SLIDES? IF 1 SHOWS ELSE 0 SHOWS THEN  THEN
  FREE? 0= IF  HAS-LIVES? IF 9 SHOWS ELSE 10 SHOWS THEN  THEN ;
: BUMPS-HEAD     OVYH C@ C>S 0< UNDER-CEILING? AND IF 0 Y-SPEED! THEN ;
: DIES-AT-LAST   LIES? 0= HAS-LIVES? 0= AND IF 99 STATUS C! THEN ;
: ON-HIM?        ( -- f ) AMEETS  MDXL C@ 17 U< AND ;                 \ at most 8 from its own middle
: AT-HIM?        ( -- f ) LIES? 0= ON-HIM? AND ;
