\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ totals.fth: what a game has given so far and the game's code does not count itself: all killed (global.kills, with damsels and shopkeepers)
\ and all damsels saved (global.damsels). between.fth adds a level that is done, ending.fth the last one, scores.fth that of a lost game. NEW-GAME sets them to 0.
HEX
7E10 CONSTANT XCOUNTS    \ of the level, 19: scarabs, idols, skulls, then the killed of the later areas
71F8 CONSTANT MRESCUED   \ damsels that came to the exit
7E60 CONSTANT KILLSUM    \ 2 bytes each
7E62 CONSTANT SAVESUM
7E64 CONSTANT SHORTCUT   \ this game began at one: its time does not count
CODE READ-KILLS ( -- n ) \ level and earlier kills
  dex
  dex
  lda KILLSUM
  sta 0,x
  lda KILLSUM+1
  sta 1,x
  ldy #7
l: lda KILLS,y
  jsr add
  dey
  bpl l
  ldy #15
m: lda XCOUNTS+3,y
  jsr add
  dey
  bpl m
  rts
add: clc
  adc 0,x
  sta 0,x
  bcc done
  inc 1,x
done: rts
END-CODE
: ADD-KILLS  READ-KILLS KILLSUM ! ;
: ADD-SAVES  MRESCUED C@ SAVESUM @ + SAVESUM ! ;
: CLOCK \ level time and the whole game's time, in minutes and steps
  LTIME @ 7D0 TEXT_DIVMOD DUP LMIN ! GMIN @ + GMIN !
  DUP LMIN 2 + ! GMIN 2 + @ +
  DUP 7D0 U< 0= IF 7D0 - GMIN @ 1+ GMIN ! THEN GMIN 2 + ! ;
DECIMAL
