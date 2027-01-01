\ A wave of the alien boss, or of the sceptre: it grows, hurts all that it meets, and a damsel ends it. Bank 47, area-ufo.fth
PRIM AMIDDLE -  PRIM AHISWAY -  PRIM ADX -  PRIM ADY -  PRIM AAIM AY-  PRIM ATOWARDS -  PRIM ATWICE -  PRIM AHALT -  PRIM MREMOVE -
PRIM WAVE_MOVES -  PRIM WAVE_BOX A-  PRIM WAVE_HITS -C      \ one step; its box, by number of its size; true: a damsel was in it
INLINE 4/ A-A
NES: lsr a | lsr a
GBC: -
: SCEPTRES?  ( -- f ) OTYPE C@ AT_PSYCHICWAVEP = ;
: GROWS      \ half its size, 4 steps each. The sceptre's is small again longer: the boss's last picture is its 25th
  SCEPTRES? IF  TIMER C@ 64 U< 0= IF
    TIMER C@ 96 U< IF 15 WAVE_BOX ELSE 16 WAVE_BOX THEN EXIT  THEN THEN
  TIMER C@ 4/ WAVE_BOX ;
: WAVE
  AMIDDLE
  SCEPTRES? IF AHISWAY ELSE  ADX ADY  0 0 AAIM  ATOWARDS ATWICE  THEN
  WAVE_MOVES
  SCEPTRES? 0= IF AHALT THEN                     \ that one keeps its speed for the time when nobody is left
  AMIDDLE GROWS
  WAVE_HITS IF MREMOVE EXIT THEN
  TIMER C@ 1+ TIMER C!
  SCEPTRES? IF  TIMER C@ 100 = IF MREMOVE THEN EXIT  THEN
  TIMER C@ 68 = IF MREMOVE THEN ;
