\ The vampire's rules: oVampire.gml, `vampire` in reference/area-jungle.js. Bank 43, area-vampire.fth, with brothers.fth and bat.fth.
\ STATUS: 0 stands, 1 walks, 2 runs at him, 4 in the air, 5 leaps, 6 hangs, 7 flies, 98 stunned, 99 dead.
\ APIC: 0 stands, 1 runs, 2 hangs, 3 flies, 4 to 8 falls, 9 and 11 carried, 10 in the air. Marks in AR2: 1 it has been thrown, 2 has touched the floor since.
RFIELD AR2  BFIELD OFRAME  PAIR OVX OVXL OVXH  PAIR OVY OVYL OVYH  WVAR H_VY  WVAR H_INVINCIBLE  PAIR MDY MDYL MDYH
PRIM ASPLIT -  PRIM AJOIN -  PRIM AENDS -  PRIM ATURN -A  PRIM APAUSES -  PRIM ADY -  PRIM ADEATH -  PRIM AWITHIN A-N  PRIM AWATERAT AY-C  PRIM AAHEAD AY-C
PRIM AFX_AT AY-  PRIM AVAMPIRE_OFFER -  PRIM ASTOMPED A-C  PRIM ASTOMP_CREDIT -  PRIM ALESS A-  PRIM ATHROWN -  PRIM ABITE -  PRIM ABLEEDS -C  PRIM MLOSE -  WVAR MQX
: ITS-BOX        ( -- 16 times it ) AR2 C@ 1 AND IF 16 ELSE 0 THEN ;  \ lower once it has been thrown
: RESTS          0 X-SPEED! APAUSES ;
: SWIMS?         ( -- f ) 8 IN-WATER? ;
: WATER-BELOW?   ( -- f ) 8 24 AWATERAT ;
: UP-IN-SMOKE    255 OFRAME C!  AENDS  20 SOUND!  28 8 AFX_AT ;       \ 255: nobody gets this kill
: AHEAD-OF-IT?   ( x y -- f ) AAHEAD ;                               \ solid? x as when it looks to the right
: NEAR-HIM?      ( -- f ) 96 AWITHIN ;
: HE-IS-PREY?    ( -- f ) H_DEAD C@ ASWIM C@ OR 0= ;

: WALL-BESIDE?   ( -- f ) -1 0 SOLID-AT?  16 0 SOLID-AT? OR ;
: STANDS
  AR2 C@ 253 AND AR2 C!
  ON-FLOOR? IF  WALL-BESIDE? IF  6 AUPWARD  1 WALKS-ON  TIMER C@ 10 MAX 10 - TIMER C!  THEN  THEN  BUMPS-HEAD
  ON-FLOOR? IF  TIMER C@ IF WAITS-ON THEN  THEN
  TIMER C@ 0= IF  ROLL TOPBIT FACING C!  1 STATUS C!  THEN
  NEAR-HIM? IF  MDX @ 8 = 0= IF 8 AFACES THEN  2 STATUS C!  THEN ;
: WALKS
  BUMPED? IF TURNS-ROUND THEN
  ON-FLOOR? IF  100 BELOW 0= IF RESTS ELSE  STRIDES  16 16 AHEAD-OF-IT? 0= IF RESTS THEN  THEN  THEN
  NEAR-HIM? IF 2 STATUS C! THEN ;
: WALL-NEAR?     ( -- f ) 17 15 AHEAD-OF-IT?  17  MBOX C@ 6 MIN  AHEAD-OF-IT? OR ;   \ 4 before its box, which is 6 lower once thrown
: MINDS-ITS-WAY  \ it leaps before a wall and over an edge
  WALL-NEAR? IF  UNDER-CEILING? IF TURNS-ROUND EXIT THEN  5 STATUS C!  EXIT THEN
  FACING C@ IF 8 ELSE 248 THEN 16 SOLID-AT? 0= IF 5 STATUS C! THEN ;
: BESIDE-HIM?    ( -- f ) ADX  MDX @ 31 + 63 U< ;                     \ less than 32
: UNDER-HIM?     ( -- f ) ADY  MDYH C@ C>S 0<  MDY @ 8 U< OR ;
: RUNS
  MINDS-ITS-WAY
  BESIDE-HIM? IF  UNDER-HIM? IF  SWIMS? 0= IF 7 STATUS C! THEN  THEN  THEN  4 WALKS-ON ;
: AGAINST-WALL?  ( -- f ) FACING C@ IF MCR C@ ELSE MCL C@ THEN 0<> ;
: RECOVERS       \ in the air: it goes on flying, sooner over water
  AGAINST-WALL? IF  TURNS-ROUND  0 OVX @ - OVX !  EXIT THEN
  ON-FLOOR? IF  AHALT  0 STATUS C!  61 BELOW 40 + TIMER C!  EXIT THEN
  SWIMS? IF EXIT THEN
  100 BELOW 0= IF 7 STATUS C! EXIT THEN  WATER-BELOW? IF 7 STATUS C! THEN ;
: LEAPS          ON-FLOOR? IF 0-TO-3 3 + AUPWARD ELSE 4 STATUS C! THEN ;
: DROPS          7 STATUS C!  QUIET? IF 17 SOUND! THEN ;              \ a sound only when it drops from a hang
: HANGS          \ until its ceiling is gone, or he is more than 16 below and nearer than 90
  AHALT  HE-IS-PREY? 0= IF EXIT THEN
  8 -1 SOLID-AT? IF
    ADY  MDYH C@ C>S 0< IF EXIT THEN  MDY @ 17 U< IF EXIT THEN  90 AWITHIN 0= IF EXIT THEN
  THEN  DROPS ;
\ It flies as the bat does, twice as fast
: WAY-TO-HIM     \ MABX, MABY: how far from its middle to his; MSGX, MSGY: 255 if that is to the left or up
  HERO-RIGHT? IF  MDXL C@ 8 - MABX C!  0 MSGX C!  ELSE  8 MDXL C@ - MABX C!  255 MSGX C!  THEN
  MDY @ 8 - 0< IF  8 MDYL C@ - MABY C!  255 MSGY C!  ELSE  MDYL C@ 8 - MABY C!  0 MSGY C!  THEN ;
: TWICE-AS-FAST  OVX @ DUP + OVX !  OVY @ DUP + OVY ! ;
: SINKS-DOWN?    ( -- f ) OVYH C@ C>S 0< 0=  STEADY? 0= AND ;
: FLIES-AT-HIM
  WAY-TO-HIM  MABX C@ MABY C@ OR IF MDIRECTION ELSE 1 X-SPEED! THEN  ALONG-WALLS
  SINKS-DOWN? 8 16 AWATERAT AND IF  AHALT  -1 Y-SPEED!  THEN           \ not down into water, and out of it only up
  0 12 AWATERAT  MDYH C@ C>S 0< 0= AND IF AHALT ELSE TWICE-AS-FAST THEN ;
: GOES-HOME
  8 -1 SOLID-AT? IF 6 STATUS C! EXIT THEN  HE-IS-PREY? IF 2 ELSE 1 THEN AUPWARD ;
: FLIES
  AHALT  HE-IS-PREY? 160 AWITHIN AND IF FLIES-AT-HIM ELSE GOES-HOME THEN
  HE-IS-PREY? IF  8 AFACES  ON-FLOOR? 0 0 AWATERAT OR IF 0 STATUS C! THEN  THEN ;

: TUMBLES
  ATUMBLE  HAS-LIVES? 0= STILL? AND IF 99 STATUS C! THEN  APLACE ;
: LIES-STUNNED
  98 MFLY C!
  ON-FLOOR? IF  AR2 C@ 2 OR AR2 C!
    TIMER C@ IF  WAITS-ON  ELSE  HAS-LIVES? IF 0 STATUS C! EXIT THEN  THEN
  ELSE  AR2 C@ LIES-HOW  APIC C@ 1+ SHOWS  THEN  TUMBLES ;
: CARRIED
  ACARRIED  HAS-LIVES? IF 9 SHOWS ELSE 11 SHOWS THEN
  STATUS C@ 98 = IF  TIMER C@ IF  WAITS-ON  ELSE  HAS-LIVES? IF  0 SHOWS  0 STATUS C!  0 MQX !  MLOSE  THEN  THEN  THEN  AJOIN ;

: ACTS
  STATUS C@ 6 = IF HANGS EXIT THEN    STATUS C@ 7 = IF FLIES EXIT THEN
  STATUS C@ 0= IF STANDS EXIT THEN    STATUS C@ 1 = IF WALKS EXIT THEN
  STATUS C@ 2 = IF RUNS EXIT THEN     STATUS C@ 5 = IF LEAPS ELSE RECOVERS THEN ;
: SHOWS-HOW
  STATUS C@ 6 = IF 2 SHOWS EXIT THEN  STATUS C@ 7 = IF 3 SHOWS EXIT THEN
  STATUS C@ 4 = IF 10 SHOWS EXIT THEN  SLIDES? IF 1 SHOWS ELSE 0 SHOWS THEN ;
: IN-AIR?        ( -- f ) STATUS C@ 6 = STATUS C@ 7 = OR ;            \ it hangs or flies: no weight
: VAMPIRE
  ASPLIT  FREE? 0= IF CARRIED EXIT THEN
  ATURN 0= IF  STATUS C@ 6 = IF AJOIN EXIT THEN  THEN                 \ who hangs far from him waits; its counting twice changes nothing
  ITS-BOX LOOK-AROUND  51 FEELS  STATUS C@ 98 = IF 154 AGRAV C! THEN   \ stunned it falls as others do
  WALL-MOVES  IN-AIR? 0= IF SINKS THEN
  CRUSHED-ALIVE? CRUSHED-LYING? OR IF UP-IN-SMOKE EXIT THEN
  STATUS C@ 98 = IF LIES-STUNNED ELSE
    LANDS  STATUS C@ 99 = HAS-LIVES? 0= OR IF ADEATH EXIT THEN  ACTS
  THEN
  MSLOW  LIES? IF AJOIN EXIT THEN
  SHOWS-HOW  ON-HIM? IF AJOIN AVAMPIRE_OFFER ELSE AJOIN THEN ;

\ --- he touches it: perhaps later in the step, in the order of the contacts ---
: VAMPIRE-TOUCH
  AT-HIM? 0= IF EXIT THEN
  5 ASTOMPED IF  ASTOMP_CREDIT  MT C@ ALESS  ATHROWN  60 TIMER C!  EXIT THEN
  H_INVINCIBLE @ IF EXIT THEN
  ABITE  MDYH C@ C>S 0< IF -1536 H_VY ! THEN                          \ from above he is thrown up too
  ABLEEDS IF LIVES C@ 1+ LIVES C! THEN ;                              \ it drinks the drop that it drew
