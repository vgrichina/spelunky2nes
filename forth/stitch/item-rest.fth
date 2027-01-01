\ When an item needs no step. ITEM-SLEEPS comes before its motion and answers 1 if this step is done; 4 in OSTATUS is asleep, 8 stuck for good.
\ COMES-TO-REST comes after it and answers 1 if nothing more can happen; 16 in OSTATUS is at rest, 1 a part of the background.
BVAR IG_REST_TODO  PRIM OBJECT_VISIBLE -A
: STUCK          1 ANSWER  OEXTRA C@ BURNS? OR 0= IF 8 MARK THEN ;
: LIES           OSTATUS C@ 16 AND IF 1 ANSWER THEN ;
: DOZES                                                          \ out of sight; what burns stays awake
  1 ANSWER  OEXTRA C@ IF EXIT THEN
  BURNS? IF
    IT_BOMB KIND? IF EXIT THEN  IT_ARROW KIND? IF EXIT THEN  IT_FROGBOMB KIND? IF EXIT THEN
  THEN
  4 MARK ;
: ITEM-SLEEPS
  0 ANSWER  IT_ROPETHROW KIND? IF EXIT THEN
  IT_ARROW KIND? IF  OFRAME C@ IF STUCK EXIT THEN  THEN
  IT_FROGBOMB KIND? IF LIES THEN
  IT_BOMB KIND? IF  LIES  OANIM C@ IF 1 ANSWER THEN  THEN          \ OANIM: it sticks to a creature
  IG_SPEED C@ IF EXIT THEN
  OBJECT_VISIBLE 0= IF DOZES THEN ;
: COMES-TO-REST
  0 ANSWER  IG_CONTACT C@ 1 AND 0= IF EXIT THEN
  OSTATUS C@ 2 AND IF EXIT THEN  MOVES? IF EXIT THEN
  IT_BOMB KIND? 0= IF  IT_FROGBOMB KIND? 0= IF
    IT_ARROW KIND? IF  BURNS? IF EXIT THEN  THEN
    OEXTRA C@ IF EXIT THEN
    17 MARK  1 IG_REST_TODO C!  EXIT
  THEN THEN
  16 MARK  1 ANSWER ;
