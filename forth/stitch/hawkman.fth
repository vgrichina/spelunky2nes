\ The hawkman's rules: oHawkman.gml, `hawkman` in reference/area-temple.js. Bank 50, area-hawk.fth, with brothers.fth.
\ Its record: AR0 steps of its pictures. Marks in AR2: 1 it has been thrown, 2 has touched the floor since, 4 its pictures run twice as fast,
\ 8 256 steps more on the floor, 16 dead, 32 nobody's kill.
RFIELD AR2  BVAR AHERO  BFIELD OANIM  BFIELD OXL  BFIELD OXH  BFIELD OYL  BFIELD OYH  PAIR OX OXL OXH  PAIR OY OYL OYH
WVAR H_X  WVAR H_Y  WVAR H_VX  WVAR H_VY  WVAR H_STUN  WVAR H_BOUNCED  WVAR H_WALLHURT  WVAR H_INVINCIBLE  WVAR MQX  BVAR MOBVY
PRIM ASPLIT -  PRIM AJOIN -  PRIM AENDS -  PRIM AHLOOKS -  PRIM ADROWNS A-C  PRIM AWIDER AY-  PRIM AHAWK_OFFER -  PRIM AHAWK_ANIMATE -
PRIM ASTOMPED A-C  PRIM ASTOMP_CREDIT -  PRIM ALESS A-  PRIM ATHROWN -  PRIM ABITE -  PRIM MLOSE -
: MARKS!         ( bits -- ) AR2 C@ OR AR2 C! ;
: ITS-BOX        AR2 C@ 1 AND IF 16 ELSE 0 THEN MBOX C! ;             \ lower once it has been thrown
: HALF-WIDTH     ( -- pixels ) APIC C@ 2 - 255 AND 2 U<  APIC C@ 8 U< 0= OR IF 12 ELSE 8 THEN ;   \ some of its pictures are 24 wide
: LAVA-NEAR?     AWET C@ 2 AND 0<> ;
: IS-GONE        ALETGO  32 OANIM C!  AENDS ;                          \ 32: the hero did not do it, and there is no blood

\ --- lava and spikes ---
: FEELS-THINGS   \ AHERO: where its middle is, and 128 if the lava there is known
  LIVES C@ MSGX C!  154 AHERO C@ AWIDER  AGRAV C@ IF EXIT THEN
  OVYL C@ 51 = IF  ALIVE-BEFORE? 0= IF EXIT THEN  99 STATUS C!  THEN  32 MARKS! ;     \ on spikes it is dead at once

\ --- what it does ---
: STANDS         ON-FLOOR? IF  LOOKS-ASIDE JUMPS-WALL  THEN  BUMPS-HEAD WAITS ;
: WALKS          \ it looks for the edge in the air too, and may stop twice
  BUMPED? IF TURNS-ROUND THEN  STRIDES  LOOKS-ASIDE
  AHEAD 1 AND 0= IF AICEWAITS THEN  100 BELOW 0= IF AICEWAITS THEN ;
: RUNS           \ at the hero, and it jumps wherever it can
  4 MARKS!  BUMPED? IF TURNS-ROUND THEN  3 WALKS-ON
  ON-FLOOR? IF  0 -16 SOLID-AT? 0= IF 6 AUPWARD THEN  THEN ;
: TUMBLES
  ATUMBLE  HAS-LIVES? 0= STILL? AND IF 99 STATUS C! THEN  16 MBOX C!  AAGAIN ;
CALLED TUMBLES
: LIES-STUNNED
  AR2 C@ LIES-HOW  ON-FLOOR? IF  2 MARKS!  ELSE  FREE? IF TUMBLES EXIT THEN  THEN
  TIMER C@ IF  WAITS-ON TUMBLES EXIT THEN
  AR2 C@ 8 AND IF  AR2 C@ 8 XOR AR2 C!  WAITS-ON TUMBLES EXIT THEN
  HAS-LIVES? IF  0 STATUS C!  ALETGO  ELSE TUMBLES THEN ;
: LIES-DEAD      \ game-beasts.fth counts it once
  AR2 C@ 16 AND 0= IF CRIES THEN  16 MARKS!  8 SHOWS  STILL? 0= IF 98 STATUS C! THEN  TUMBLES ;
: ACTS
  STATUS C@ 0= IF STANDS AHLOOKS EXIT THEN  STATUS C@ 1 = IF WALKS AHLOOKS EXIT THEN
  STATUS C@ 2 = IF RUNS EXIT THEN  STATUS C@ 98 = IF LIES-STUNNED EXIT THEN  STATUS C@ 99 = IF LIES-DEAD THEN ;

: HAWKMAN
  ASPLIT ITS-BOX  FREE? IF
    FAR-ONES-TURN? 0= IF AJOIN EXIT THEN  MBOX C@ LOOK-AROUND  HALF-WIDTH AHERO C!
    LAVA-NEAR? IF  AHERO C@ ADROWNS IF IS-GONE EXIT THEN  AHERO C@ 128 OR AHERO C!  THEN
  ELSE
    APLACE  LAVA-NEAR? IF  HALF-WIDTH ADROWNS IF IS-GONE EXIT THEN  THEN
    ACARRIED APLACE  MBOX C@ LOOK-AROUND  HALF-WIDTH AHERO C!
  THEN
  FEELS-THINGS  WALL-MOVES  FREE? IF SINKS THEN
  CRUSHED-ALIVE? CRUSHED-LYING? OR IF CRIES IS-GONE EXIT THEN
  DIES-AT-LAST  STATUS C@ 98 = 0= IF LANDS THEN  ACTS  MSLOW  SHOWS-HOW
  AT-HIM? IF AJOIN AHAWK_OFFER ELSE AHAWK_ANIMATE THEN ;

\ --- he touches it, perhaps later in the step: he lands on it, or is thrown over its head ---
: TAKES-HIS-JUMP ASTOMP_CREDIT  MT C@ ALESS  ATHROWN  200 TIMER C!  AR2 C@ 251 AND AR2 C! ;
: THROWS-HIM     \ from its other side, up and away by 6 a step, and he lets go what he holds
  3 STATUS C!  2 SHOWS  0 X-SPEED!
  MDXL C@ 9 U< IF    0 FACING C!  OX @ 16 + H_X !  -1536 H_VX !  $FAFA MQX !    \ MQX: up and to the side, for MLOSE
               ELSE  1 FACING C!  OX @ H_X !        1536 H_VX !  $FA06 MQX !  THEN
  OY @ H_Y !  -1536 H_VY !  1 H_STUN !  0 H_BOUNCED !  1 H_WALLHURT !
  250 MOBVY C!  MLOSE ;                                               \ 250: without a sound
: HAWKMAN-TOUCH
  AT-HIM? 0= IF EXIT THEN
  H_STUN C@ 0= IF  5 ASTOMPED IF TAKES-HIS-JUMP EXIT THEN  THEN
  H_INVINCIBLE @ IF EXIT THEN
  8 -4 SOLID-AT? IF ABITE EXIT THEN                                   \ no room to throw him
  STATUS C@ 3 = 0= IF THROWS-HIM THEN ;
