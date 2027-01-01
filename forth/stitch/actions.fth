\ The sounds of what he does with his hands: the whip comes down, he picks up, he throws. game-mobs.fth.
BVAR H_WHIPTIMER  BVAR IG_ATTACK  BVAR IG_BOMBS  BVAR BOMBS  BVAR IG_ROPES  BVAR ROPES
BVAR HELD  BVAR HELDWAS  BVAR H_STUN  BVAR H_DEAD
PRIM CUES A-           \ this effect, if the step has none yet
: TIMER?   ( n -- f ) H_WHIPTIMER C@ = ;
: HANDS
  IG_BOMBS C@ BOMBS C@ U< IF  4 CUES EXIT  THEN
  IG_ROPES C@ ROPES C@ U< IF  4 CUES EXIT  THEN
  HELD C@ HELDWAS C@ = IF EXIT THEN
  HELD C@ HELDWAS C!
  HELD C@ $FF = 0= IF  5 CUES EXIT  THEN
  H_STUN C@ H_DEAD C@ OR 0= IF  4 CUES  THEN ;
: ACTION-SOUNDS        \ the whip strikes at 7, the machete (1) at 6 and 3, the mattock (2) at 7 and 1
  IG_ATTACK C@ 1 AND IF
    6 TIMER? IF  3 CUES EXIT  THEN
    3 TIMER? IF  3 CUES EXIT  THEN
  ELSE
    7 TIMER? IF  3 CUES EXIT  THEN
    IG_ATTACK C@ IF  1 TIMER? IF  3 CUES EXIT  THEN THEN
  THEN
  HANDS ;
