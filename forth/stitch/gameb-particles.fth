\ The keeper's death routine rolls in its own bank.
PRIM sync_keeper_random -
: LAVA-KEEPER
  T_SHOPKEEPER IT? IF
    0 OVXL C!  0 OVXH C!
    $97 $AB DOOR
    sync_keeper_random
  THEN ;

BVAR EFF_ANY  BVAR EFF_SEEN
: SHOW-EMISSION
  EFF_ANY C@ 0= IF $80 EFF_ANY C! THEN
  EFF_SEEN C@ $80 OR EFF_SEEN C! ;
