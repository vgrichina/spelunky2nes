\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ mobs-far.fth: bank 24, with the boulder: rare ends of a step that began in bank 23. The zero page is as that one left it.
HEX
CODE MSHOT \ the hero is in the way of a bullet
  lda H_DEAD
  bne out
  jsr MHURT
  bcc out
  lda #20
  sta H_STIMER
  lda #1
  sta H_STUN
  lda #$FC
  sta H_VY+1
  ldy #6
  lda OVXH,x
  bpl v                \ no bullet stands still
  ldy #$FA
v: sty H_VX+1
  sec
  lda H_HP
  sbc #3
  sta H_HP
  bcs h
  dec H_HP+1
h: lda H_HP+1
  bmi dead
  ora H_HP
  bne out
dead: lda #1
  sta H_DEAD
out: rts
END-CODE
CODE MKSIDE \ the hero beside the shopkeeper: he throws him, or only hurts him if there is no room above
  lda H_INVINCIBLE
  ora H_INVINCIBLE+1
  bne out
  jsr head
  bcc throws
  jsr MHURT
  lda MDYH
  bpl out
  lda #$FA
  sta H_VY+1
  rts
throws: lda MSTAT,x
  cmp #3
  beq out
  lda #3
  sta MSTAT,x
  lda #12
  sta MTIME,x
  lda #0
  sta OVXL,x
  sta OVXH,x
  sta H_VX
  sta H_WALLHURT+1
  sta H_VY
  sta H_STUN+1
  sta H_STIMER+1
  sta H_BOUNCED
  sta H_BOUNCED+1
  lda #1
  sta H_WALLHURT       \ one life at the first wall or floor
  sta H_STUN
  lda #20
  sta H_STIMER
  lda MYL
  sta H_Y
  lda MYH
  sta H_Y+1
  lda MXL
  sta H_X
  lda MXH
  sta H_X+1
  ldy #6
  lda MDXL
  cmp #9
  bcs v
  lda MXL
  adc #16
  sta H_X
  bcc c
  inc H_X+1
c: ldy #$FA
v: sty H_VX+1
  sty MQX
  lda #$FA
  sta H_VY+1
  sta MQX+1
  jmp MLOSE
head: lda MFX          \ carry set: solid at (x+8, y-4)
  and #8
  beq l
  lda #$22
  bne m
l: lda #$44
m: ldy MFY
  cpy #4
  bcs same
  and #$F0
  bne t
same: and #$0F
t: and MW0
  bne solid
  lda MNB
  beq free
  lda #8
  ldy #$FC
  jmp MPOINT
solid: sec
out: rts
free: clc
  rts
END-CODE
CODE MOBS_ONE \ the creature in slot X, a bullet or the shopkeeper. A = 0: done
  lda OTYPE,x
  cmp #MT_BULLET
  bne k
  jsr MSHOT
  lda #0
  rts
k: jsr MKSIDE
  lda #0
  rts
END-CODE
DECIMAL
