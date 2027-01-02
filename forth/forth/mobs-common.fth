\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ What several creature banks of the mines and of the areas use, behind mobs.fth; a bank takes only the words it needs.
HEX
CODE MSLOW \ 0.1 less, and below 0.5 nothing
  .fast SLOW-BODY r3-keeper-motion.fth rts
END-CODE
CODE MTHIRD \ vx * 0.3, as hero.js mul()
  .fast DAMPEN-THIRD r3-keeper-motion.fth rts
END-CODE
CODE MLOSE \ the hero lets go: MQX, MQX+1 = high bytes of the thing's speed
  .fast HERO-RELEASES r3-keeper-drop.fth rts
END-CODE
CODE MCOMES \ random numbers of play into the zero page
  ldy #3
r: lda MRANDOM,y
  sta MRX,y
  dey
  bpl r
  rts
END-CODE
CODE MGOES
  ldy #3
r: lda MRX,y
  sta MRANDOM,y
  dey
  bpl r
  rts
END-CODE
CODE MHERE \ MXL .. MYH from the slot
  .fast FETCH-ORIGIN mobs-position.fth rts
END-CODE
CODE MREMOVE \ gone in the middle of a step: $FF keeps the slot until the order is put right
  lda #$FF
  sta OTYPE,x
  cpx MHOLDS
  bne n
  sta MHOLDS
  sta MHOLDS+1
n: lda #0
  sta OFL,x
  lda #1
  sta MGONE
  rts
END-CODE
CODE MSWEEP \ the order without those that are gone
  lda MGONE
  beq out
  ldy #0
  sty MGONE
  sty MT
loop: cpy MCOUNT
  bcs done
  ldx MORDER,y
  iny
  inc OTYPE,x          \ $FF: gone, the slot is free now
  beq loop
  dec OTYPE,x
  txa
  ldx MT
  sta MORDER,x
  inc MT
  bne loop
done: lda MT
  sta MCOUNT
out: rts
END-CODE
CODE MDIRECTION \ speed 1 towards MAX, MAY; not both 0
  ldy MAX
  lda MAY
  cmp MAX
  bcc flat             \ y smaller
  beq equal
  ldy MAY              \ x smaller
  lda MAX
flat: sta MD           \ smaller; Y = larger
  sta $5205
  lda MAL,y
  sta $5206
  lda $5206
  sta MT
  lda MAH,y
  sta $5206
  lda $5205
  clc
  adc MT
  sty MT
  tay
  lda MOCT,y
  tay
  beq found
  lda MAT,y            \ one too high?
  sta $5205
  lda MT
  sta $5206
  lda MD
  cmp $5206
  bcc lower
  bne found
  lda $5205
  beq found
lower: dey
  jmp found
equal: ldy #16
found: lda MAY         \ steep: x gets the sine
  cmp MAX
  beq shallow
  bcs steep
shallow: lda MUXL,y
  sta OVXL,x
  lda MUXH,y
  sta OVXH,x
  lda MUYL,y
  sta OVYL,x
  lda MUYH,y
  sta OVYH,x
  jmp signs
steep: lda MUYL,y
  sta OVXL,x
  lda MUYH,y
  sta OVXH,x
  lda MUXL,y
  sta OVYL,x
  lda MUXH,y
  sta OVYH,x
signs:
  .fast AIM-SIGNS mobs-motion.fth rts
END-CODE
CODE MNEARER \ carry clear: MAX * MAX + MAY * MAY < MD * MD; needs both below 160
  jsr MSQUARE
  sta MT2
  lda MD
  sta $5205
  sta $5206
  lda MT
  cmp $5205
  lda MT2
  sbc $5206
  rts
END-CODE
CODE MBOXES \ from MP0 .. MP5 = x, y, width, height: MC0, MC1 = x + w - M_BOXRIGHT (5 in the mines, 7 in the areas), MR0, MR1 = y + h - 17
  clc
  lda MP0
  adc MP4
  tay
  lda MP1
  adc #0
  sta MC1
  tya
  sec
  sbc #M_BOXRIGHT
  sta MC0
  bcs n1
  dec MC1
n1: clc
  lda MP2
  adc MP5
  tay
  lda MP3
  adc #0
  sta MR1
  tya
  sec
  sbc #17
  sta MR0
  bcs n2
  dec MR1
n2: rts
END-CODE
DECIMAL
