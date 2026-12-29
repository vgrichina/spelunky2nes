\ The walker of walker.fth a third way: words as large as a task, for a group. ALL: how many, then their slots. NOW: those meant at the moment.
\ Each native word walks NOW itself, in order, and takes only small numbers. The rule below them has no IF and no loop.
BFIELD STATE  BFIELD TIMER  BFIELD FACING  WFIELD X  WFIELD Y  BFIELD VY
WVAR HEROX  WVAR HEROY  BVAR RANDOM  BVAR HURT
17 BUFFER ALL  17 BUFFER NOW  16 BUFFER WAS  VARIABLE GI  VARIABLE GN  VARIABLE GA  VARIABLE GB  VARIABLE GC
CODE G_NEXT            \ X = the next of NOW; carry set: no more
  ldy GI
  cpy NOW
  beq end
  iny
  sty GI
  ldx NOW,y
  clc
end: rts
END-CODE
CODE EVERYONE         \ NOW = ALL, and their states are kept for WHO-WAS
  ldy ALL
  sty NOW
  beq end
loop: ldx ALL,y
  txa
  sta NOW,y
  lda STATE,x
  sta WAS,x
  dey
  bne loop
end: rts
END-CODE
CODE WHO_WAS           \ P0: NOW = those of ALL that were in this state
  ldy #0
  sty NOW
next: cpy ALL
  beq end
  iny
  ldx ALL,y
  lda WAS,x
  cmp P0
  bne next
  inc NOW
  txa
  ldx NOW
  sta NOW,x
  jmp next
end: rts
END-CODE
CODE TIMED_OUT         \ one step less; NOW = those whose time is over
  ldy #0
  sty GI
  sty GN
next: jsr G_NEXT
  bcs end
  dec TIMER,x
  bne next
  inc GN
  txa
  ldy GN
  sta NOW,y
  jmp next
end: lda GN
  sta NOW
  rts
END-CODE
CODE BECOME              \ P0 state, P1 time
  lda #0
  sta GI
next: jsr G_NEXT
  bcs end
  lda P0
  sta STATE,x
  lda P1
  sta TIMER,x
  bcc next
end: rts
END-CODE
CODE GO_RANDOM         \ P0 state, time = P1 + (a random number and P2), and half of them turn
  lda #0
  sta GI
next: jsr G_NEXT
  bcs end
  lda P0
  sta STATE,x
  lda RANDOM
  and P2
  adc P1
  sta TIMER,x
  lda RANDOM
  bpl next
  lda FACING,x
  eor #1
  sta FACING,x
  jmp next
end: rts
END-CODE
CODE FALL_ALL          \ P0 gravity, P1 most: they fall, and stop on a floor
  lda #0
  sta GI
  lda P0
  sta GA
  lda P1
  sta GB
next: jsr G_NEXT
  bcs end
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
  beq next
  lda Y_L,x
  and #128
  sta Y_L,x
  lda #0
  sta VY,x
  beq next
end: rts
END-CODE
CODE WALK_ALL          \ P0 step, P1 how far they look: they walk, and turn at a wall
  lda #0
  sta GI
  lda P0
  sta GA
  lda P1
  sta GB
next: jsr G_NEXT
  bcs end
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
  beq next
  lda FACING,x
  eor #1
  sta FACING,x
  jmp next
end: rts
END-CODE
CODE HURT_ALL          \ P0: they hurt a hero nearer than this
  lda #0
  sta GI
  lda P0
  sta GB
  asl a
  sta GA
next: jsr G_NEXT
  bcs end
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
  bne next
  lda GC
  cmp GA
  bcs next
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
  bne next
  lda GC
  cmp GA
  bcs next
  lda #1
  sta HURT
  bne next
end: rts
END-CODE
PRIM EVERYONE -  PRIM WHO-WAS B-  PRIM TIMED-OUT -  PRIM BECOME BB-  PRIM GO-RANDOM BBB-  PRIM FALL-ALL BB-  PRIM WALK-ALL BB-  PRIM HURT-ALL B-

: WALKERS
  EVERYONE   6 96 FALL-ALL
  0 WHO-WAS  TIMED-OUT  1 30 31 GO-RANDOM
  1 WHO-WAS  12 96 WALK-ALL  TIMED-OUT  0 40 BECOME
  2 WHO-WAS  TIMED-OUT  1 60 BECOME
  EVERYONE   80 HURT-ALL ;
