\ What the rules of IG_FAST_ITEM share. X is the item, IG_TYPE what it is; a rule leaves its answer in IG_SPEED.
BVAR IG_TYPE  BVAR IG_CONTACT  BVAR IG_SPEED  BFIELD OEXTRA  BFIELD OFRAME  BFIELD OANIM  BFIELD OSTATUS  BFIELD OTIMERL  BFIELD OTIMERH
BFIELD OVXL  BFIELD OVXH  BFIELD OVYL  BFIELD OVYH
: KIND?          ( type -- f ) IG_TYPE C@ = ;
: ANSWER         ( n -- ) IG_SPEED C! ;
: MARK           ( bits -- ) OSTATUS C@ OR OSTATUS C! ;
: MOVES?         ( -- n ) OVXL C@ OVXH C@ OR OVYL C@ OR OVYH C@ OR ;
: BURNS?         ( -- n ) OTIMERL C@ OTIMERH C@ OR ;
: STILL          0 OVXL C!  0 OVXH C!  0 OVYL C!  0 OVYH C! ;
