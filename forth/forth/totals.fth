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
CODE CLOCK \ the level's time in minutes and steps, and added to that of the whole game
  lda LTIME
  sta LMIN+2
  lda LTIME+1
  sta LMIN+3
  ldy #0
  sty LMIN
  sty LMIN+1
m: lda LMIN+2
  sec
  sbc #$D0             \ 2000 steps
  pha
  lda LMIN+3
  sbc #7
  bcc rest
  sta LMIN+3
  pla
  sta LMIN+2
  iny
  bne m
rest: pla
  sty LMIN
  clc
  tya
  adc GMIN
  sta GMIN
  bcc carry
  inc GMIN+1
carry: clc
  lda LMIN+2
  adc GMIN+2
  sta GMIN+2
  lda LMIN+3
  adc GMIN+3
  sta GMIN+3
  lda GMIN+2
  cmp #$D0
  lda GMIN+3
  sbc #7
  bcc done
  sta GMIN+3
  lda GMIN+2
  sbc #$D0
  sta GMIN+2
  inc GMIN
  bne done
  inc GMIN+1
done: rts
END-CODE
DECIMAL
