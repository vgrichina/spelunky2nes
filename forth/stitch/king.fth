\ The yeti king: oYetiKing.gml, `yetiKing` in reference/area-ice.js. Bank 48, area-king.fth, with giants.fth.
\ Bits 4-7 of APIC: steps until he feels a blow again.
BFIELD AYA  BFIELD AYB  WVAR H_FALL  BVAR AYELL  BVAR AKINGTIMES
PRIM ALOOSENS -  PRIM AKINGMEETS -C  PRIM MSTOMP -  PRIM AKINGDROPS -
: REST             AYA ;
: PICTURE-TIME     AYB ;
: PICTURE-LENGTH   ( -- n ) APIC C@ 3 AND AKINGTIMES OF ;
: FEELS-LESS       APIC C@ 16 U< 0= IF APIC C@ 16 - APIC C! THEN ;
: ATTACKS-ON       ALOOSENS ;
: ANOTHER-ATTACKS? ( -- f ) 0 ;
: OVERLAPS?        ( -- f ) AKINGMEETS ;
: STOMPED          \ (fall + 15) / 16 lives, and MSTOMP makes 1 + fall / 16
  H_FALL @ 0= IF MSTOMP EXIT THEN  H_FALL @ 1- H_FALL !  MSTOMP  MT C@ ALESS ;
: YETI-KING
  0 LOOK-AROUND  MOVES-ALONG
  DONE-FOR? IF  AKINGDROPS  STATUS C@ 3 =  IN-ATTACK? AND IF 1 AYELL C! THEN  DIES EXIT THEN   \ thin ice still suffers from his yell
  LIVES-ON ;
