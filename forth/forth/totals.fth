\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ totals.fth: what a game has given so far and the game's code does not count itself: all killed (global.kills, with damsels and shopkeepers)
\ and all damsels saved (global.damsels). between.fth adds a level that is done, scores.fth the last one. NEW-GAME sets them to 0.
HEX
7E10 CONSTANT XCOUNTS    \ of the level, 19: scarabs, idols, skulls, then the killed of the later areas
71F8 CONSTANT MRESCUED   \ damsels that came to the exit
7E60 CONSTANT KILLSUM    \ 2 bytes each
7E62 CONSTANT SAVESUM
7E64 CONSTANT SHORTCUT   \ this game began at one: its time does not count
CODE ADD-KILLS
  ldy #7
l: clc
  lda KILLS,y
  adc KILLSUM
  sta KILLSUM
  bcc c
  inc KILLSUM+1
c: dey
  bpl l
  ldy #15
m: clc
  lda XCOUNTS+3,y
  adc KILLSUM
  sta KILLSUM
  bcc d
  inc KILLSUM+1
d: dey
  bpl m
  rts
END-CODE
CODE ADD-SAVES
  clc
  lda MRESCUED
  adc SAVESUM
  sta SAVESUM
  bcc c
  inc SAVESUM+1
c: rts
END-CODE
DECIMAL
