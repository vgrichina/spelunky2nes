\ The tomb lord: oTombLord.gml, `tombLord` in reference/area-temple.js. Bank 51, area-lord.fth, with giants.fth.
\ His record: AR0 = steps until he may spit again, AR1 = steps of his pictures, AR2 bits 0-4 = steps until he feels a blow again.
RFIELD AR0  RFIELD AR1  RFIELD AR2  BFIELD OFRAME  BVAR ALORDTIMES
PRIM ASPLIT -  PRIM AJOIN -  PRIM AENDS -  PRIM AFX_AT AY-  PRIM ADROWNS A-C  PRIM ALAVABELOW -C  PRIM ASCEPTRE -  PRIM ASPITS -
PRIM ALORDWAITS -C  PRIM AMEETBIG -C  PRIM ASTOMP_CREDIT -
: REST             AR0 ;
: PICTURE-TIME     AR1 ;
: PICTURE-LENGTH   ( -- n ) APIC C@ 3 AND ALORDTIMES OF ;
: FEELS-LESS       AR2 C@ 31 AND IF AR2 C@ 1- AR2 C! THEN ;
: ATTACKS-ON       ASPITS ;
: ANOTHER-ATTACKS? ( -- f ) ALORDWAITS ;
: OVERLAPS?        ( -- f ) AMEETBIG ;
: STOMPED          ASTOMP_CREDIT  27 0 AFX_AT  MT C@ ALESS ;          \ a bone, and four at his end: here two pictures
: UNDER-LAVA?      ( -- f ) AWET C@ 2 AND 0<>  16 ADROWNS AND  ALAVABELOW 0= AND ;
: TOMB-LORD
  ASPLIT  0 LOOK-AROUND
  UNDER-LAVA? IF 255 OFRAME C!  AENDS EXIT THEN                       \ nobody gets this kill
  MOVES-ALONG
  DONE-FOR? IF  26 14 AFX_AT  ASCEPTRE  STATUS C@ 3 =  IN-ATTACK? AND IF ASPITS THEN  AENDS EXIT THEN   \ his turn goes on
  LIVES-ON  AJOIN ;
