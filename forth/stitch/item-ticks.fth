\ What counts down in an item, one step at a time. The answer is 4 when a fuse has burnt down, or the time of an arrow is over.
PRIM IG_FOLLOW_ONE -A  PRIM IG_DETACH_ONE -
: FUSE
  BURNS? 0= IF EXIT THEN
  OTIMERL C@ 0= IF  OTIMERH C@ 1- OTIMERH C!  THEN  OTIMERL C@ 1- OTIMERL C!
  BURNS? 0= IF 4 ANSWER THEN ;
: ITEM-TICKS
  0 ANSWER  OEXTRA C@ IF  OEXTRA C@ 1- OEXTRA C!  THEN              \ he has only just thrown it
  IT_BOMB KIND? IF
    OANIM C@ IF  IG_FOLLOW_ONE 0= IF IG_DETACH_ONE THEN  THEN       \ it sticks to a creature, or that is gone
    FUSE EXIT THEN
  IT_FROGBOMB KIND? IF FUSE EXIT THEN
  IT_ARROW KIND? IF FUSE THEN ;
