\ The walker a fourth way: the same large words, but for THIS creature only, so the order of the creatures stays as it is.
BFIELD STATE  BFIELD TIMER  BFIELD FACING  WFIELD X  WFIELD Y  BFIELD VY
WVAR HEROX  WVAR HEROY  BVAR RANDOM  BVAR HURT
VARIABLE GA  VARIABLE GB  VARIABLE GC
CODE TIME_OVER         \ one step less; carry: the time is over
  dec TIMER,x
  beq over
  clc
  rts
over: sec
  rts
END-CODE
CODE IN_STATE          \ P0: carry: in this state
  lda STATE,x
  cmp P0
  beq yes
  clc
yes: rts
END-CODE
CODE BECOME
  clc
  lda P0
  sta STATE,x
  lda P1
  sta TIMER,x
  bcc end
end: rts
END-CODE
CODE GO_RANDOM
  clc
  lda P0
  sta STATE,x
  lda RANDOM
  and P2
  adc P1
  sta TIMER,x
  lda RANDOM
  bpl end
  lda FACING,x
  eor #1
  sta FACING,x
  jmp end
end: rts
END-CODE
CODE FALL
  lda P0
  sta GA
  lda P1
  sta GB
  clc
  lda VY,x
  adc GA
  cmp GB
  bcc slow
  lda GB
slow: sta VY,x
  clc
  adc Y_L,x
  sta Y_L,x
  bcc same
  inc Y_H,x
  clc
same: adc #128
  sta P2
  lda Y_H,x
  adc #0
  sta P3
  lda X_L,x
  sta P0
  lda X_H,x
  sta P1
  jsr SOLID_
  cmp #0
  beq end
  lda Y_L,x
  and #128
  sta Y_L,x
  lda #0
  sta VY,x
  beq end
end: rts
END-CODE
CODE WALK
  lda P0
  sta GA
  lda P1
  sta GB
  clc
  lda FACING,x
  bne left
  lda X_L,x
  adc GA
  sta X_L,x
  bcc right
  inc X_H,x
  clc
right: adc GB
  sta P0
  lda X_H,x
  adc #0
  jmp ahead
left: lda X_L,x
  sec
  sbc GA
  sta X_L,x
  bcs near
  dec X_H,x
  sec
near: sbc GB
  sta P0
  lda X_H,x
  sbc #0
ahead: sta P1
  lda Y_L,x
  sta P2
  lda Y_H,x
  sta P3
  jsr SOLID_
  cmp #0
  beq end
  lda FACING,x
  eor #1
  sta FACING,x
  jmp end
end: rts
END-CODE
CODE HURT_NEAR
  lda P0
  sta GB
  asl a
  sta GA
  clc
  lda X_L,x
  adc GB
  sta GC
  lda X_H,x
  adc #0
  tay
  lda GC
  sec
  sbc HEROX
  sta GC
  tya
  sbc HEROX+1
  bne end
  lda GC
  cmp GA
  bcs end
  lda Y_L,x
  adc GB
  sta GC
  lda Y_H,x
  adc #0
  tay
  lda GC
  sec
  sbc HEROY
  sta GC
  tya
  sbc HEROY+1
  bne end
  lda GC
  cmp GA
  bcs end
  lda #1
  sta HURT
  bne end
end: rts
END-CODE
PRIM TIME-OVER -C  PRIM IN-STATE B-C  PRIM BECOME BB-  PRIM GO-RANDOM BBB-  PRIM FALL BB-  PRIM WALK BB-  PRIM HURT-NEAR B-

: ROAM   0 IN-STATE IF TIME-OVER IF 1 30 31 GO-RANDOM THEN EXIT THEN
  1 IN-STATE IF 12 96 WALK TIME-OVER IF 0 40 BECOME THEN EXIT THEN
  TIME-OVER IF 1 60 BECOME THEN ;
: WALKER   6 96 FALL  ROAM  80 HURT-NEAR ;
