\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-anim.fth: the sound of what the hero does. The choice of his picture is in game-pose.fth.
HEX HIDE
\ --- sounds. The original has the lines for landing and pushing, but commented out: 0 is like the original ---
7F79 CONSTANT HURT_BY   \ HL_LAVA of the later hero: bit 1 a pool, bit 7 a spear or a crushing trap
CODE IN_AIR \ A = state; carry set for 15 and 16
  cmp #15
  bcc no
  cmp #17
  bcs not
  sec
no: rts
not: clc
  rts
END-CODE
CODE SOUNDS \ A = effect, for the one who asked NOISE
  sta 0,x
  rts
END-CODE
CODE NOISE ( -- effect | 0 )
  dex
  dex
  lda #0
  sta 0,x
  sta 1,x
  .fast HERO-NOISE noise.fth rts   \ the rule: forth/stitch/noise.fth
END-CODE
DECIMAL
