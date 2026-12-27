\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ room.fth: the hero in a room that is no level: the title (title.fth) and the scores (scores.fth). Compiled into the bank of each.
HEX
HIDE
CODE TL_GROUND ( -- f ) \ stands, runs, ducks or looks up
  dex
  dex
  ldy #0
  lda H_STATE
  cmp #10
  bcc no
  cmp #14
  bcs no
  dey
no: sty 0,x
  sty 1,x
  rts
END-CODE
CODE TL_FRESH \ once, before the first look at the pad: IN is among these
  ldy #$2F             \ what INIT-LEVEL clears too: at power-on no level has done it, and ANIMATE never ends with a wrong ANIM
  lda #0
old: cpy #$16          \ LIFE stays
  beq keep
  sta $7DD0,y
keep: dey
  bpl old
  rts
END-CODE
CODE TL_STILL \ nothing of a level is left: no speech, no bombs, nothing in his hands, and the view fixed
  lda #0
  sta CAMX
  sta CAMX+1
  sta CAMY+1
  sta SHOWN
  sta BOOMS
  sta ROPESEEN
  sta BLINK
  sta TSHOWN
  sta MODE
  sta PAUSED
  sta IG_ATTACK
  sta IG_ATTACK+1
  sta HEADS_F
  sta HEADS_F+1
  sta EFF_ANY
  sta EFF_WAIT
  .rep 8
  sta EFF_T+I
  .end
  sta BL_ON
  lda #24
  sta CAMY
  lda #$FF
  sta HELD
  sta HELD+1
  sta IG_SHOP
  rts
END-CODE
CODE TL_TUNNEL_BODY \ the head's black outline uses the same S0 ink as in play
  lda HHERO
  cmp #2
  bne done
  lda #$0F
  sta TL_PAL+$11
  lda #$17
  sta TL_PAL+$12
  lda #$11
  sta TL_PAL+$13
done: rts
END-CODE
CODE TL_WHIPS \ 12 steps from the press on, as hero-actions.fth counts them. Down and B on the ground is no whip
  lda H_WHIPPING
  bne running
  lda NEWDOWN
  and #$40
  beq old
  lda H_STATE
  cmp #24              \ turns over an edge
  beq old
  cmp #10
  bcc new
  cmp #14
  bcs new
  lda IN
  and #4
  beq new
old: lda H_WHIPTIMER
  beq out
  bne running
new: lda #1
  sta H_WHIPPING
  lda #13
  sta H_WHIPTIMER
running: ldy H_WHIPTIMER
  dey
  sty H_WHIPTIMER
  cpy #2
  bcs on
  lda #0
  sta H_WHIPPING
on: lda H_FACE+1
  cpy #7
  beq came
  eor #$FF
  cpy #11
  bne out
came: sta IG_ATTACK+1
out: rts
END-CODE
: TL-CLOCK  X_H_CLOCK HERO_BANK WITH-BANK ; \ his clock, that all speeds share, in steps in which he himself does not move
: TL-MOVE  4 H_HP ! X_REMEMBER COLD_BANK WITH-BANK  IN C@ X_HERO_STEP LEVEL-DATA WITH-BANK ;
: TL-UP? ( -- f ) \ wants to go in at a door: asked before the whip, as in oPlayer1.gml 945
  H_WHIPPING C@ 0= IN C@ 8 AND 0= 0= AND TL_GROUND AND ;
: TL-WHIP  TL_WHIPS H_WHIPTIMER C@ 7 = IF 3 EFFECT THEN ;
: TL-IN  1C EFFECT 1 MODE C! 0 ANIMAT ! 0 H_WHIPTIMER C! ; \ through the door
: TL-CHANGE ( hero -- ) \ at the end of a changing door, oPlayer1.gml
  DUP HHERO C@ = IF DROP 0 THEN HHERO C!
  0 MODE C! 0 H_VX ! A H_STATE ! 0 ANIMAT ! ;
: TL-NOISE  X_NOISE COLD_BANK WITH-BANK EFFECT ;
DECIMAL
