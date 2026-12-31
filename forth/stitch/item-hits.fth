\ What a loose item does after its step. IG_CONTACT says what it touched: 1 the floor, 2 the ceiling, 4 a side. It stays, dice and skulls read it later.
\ The answer, in IG_SPEED: 0 nothing, 2 it breaks, 3 a rock hits him, 6 an arrow does, 8 a die rolls or has come to rest, + 128 the arrow sticks.
BVAR IG_TYPE  BVAR IG_CONTACT  BVAR IG_SPEED  BFIELD OEXTRA  BFIELD OFRAME
BFIELD OVXL  BFIELD OVXH  BFIELD OVYL  BFIELD OVYH
PRIM IG_FAST_SPEED A-A  PRIM IG_ROCK_NEAR -A
: KIND?          ( type -- f ) IG_TYPE C@ = ;
: ANSWER         ( n -- ) IG_SPEED C! ;
: FASTER?        ( n -- f ) IG_FAST_SPEED 0<> ;                  \ it came with n pixels a step or more, either way
: FLIES
  IG_CONTACT C@ 4 AND IF  6 FASTER? IF 128 ANSWER THEN  THEN
  OEXTRA C@ IF EXIT THEN  IG_ROCK_NEAR 0= IF EXIT THEN           \ OEXTRA: he has only just thrown it
  3 FASTER? IF  IG_SPEED C@ 6 OR ANSWER  THEN ;
: SMASHES        IG_CONTACT C@ IF 2 ANSWER THEN ;                  \ a skull at any speed
: BREAKS         IG_CONTACT C@ IF  3 FASTER? IF 2 ANSWER THEN  THEN ;
: ROLLS
  OVXL C@ OVXH C@ OR OVYL C@ OR OVYH C@ OR 0= IF  OFRAME C@ 2 AND 0= IF EXIT THEN  THEN  8 ANSWER ;
: STRIKES
  OEXTRA C@ IF EXIT THEN  IG_ROCK_NEAR 0= IF EXIT THEN  4 FASTER? IF 3 ANSWER THEN ;
: ITEM-HITS
  0 ANSWER
  IT_ARROW KIND? IF FLIES EXIT THEN
  IT_SKULL KIND? IF SMASHES EXIT THEN
  IT_JAR KIND? IF BREAKS EXIT THEN
  IT_DICE KIND? IF ROLLS EXIT THEN
  IT_ROCK KIND? IF STRIKES THEN ;
