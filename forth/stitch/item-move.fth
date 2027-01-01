\ Around an item's motion. SET-OFF comes before it: what can break, hurt or stick needs the speed it came with, IG_VX and IG_VY.
\ AFTER-MOVE comes after it and answers 7 a sticky bomb has hit something, 5 a thrown rope begins to fall, else 0.
BFIELD OFL  BVAR IG_SIDE+1  BVAR IG_VX  BVAR IG_VX+1  BVAR IG_VY  BVAR IG_VY+1  PRIM IG_FAST_SPEED A-A
: STICKY?        ( -- n ) OFL C@ 64 AND ;
: KEEP-SPEED     OVXL C@ IG_VX C!  OVXH C@ IG_VX+1 C!  OVYL C@ IG_VY C!  OVYH C@ IG_VY+1 C! ;
: SET-OFF
  OSTATUS C@ 254 AND OSTATUS C!  255 IG_SIDE+1 C!
  IT_BOMB KIND? IF  STICKY? 0= IF EXIT THEN  KEEP-SPEED EXIT THEN
  IT_ROCK KIND? IF  OEXTRA C@ IF EXIT THEN  KEEP-SPEED EXIT THEN    \ OEXTRA: he has only just thrown it
  IT_JAR KIND? 0= IF  IT_SKULL KIND? 0= IF  IT_ARROW KIND? 0= IF EXIT THEN  THEN THEN
  KEEP-SPEED ;
: AFTER-MOVE
  0 ANSWER
  IT_ROPETHROW KIND? IF  OVYH C@ 128 AND 0= IF 5 ANSWER THEN  EXIT THEN
  IT_BOMB KIND? 0= IF EXIT THEN
  STICKY? 0= IF EXIT THEN  BURNS? 0= IF EXIT THEN
  IG_CONTACT C@ IF STILL THEN
  2 IG_FAST_SPEED IF 7 ANSWER THEN ;                               \ else it may lie still, as any bomb
