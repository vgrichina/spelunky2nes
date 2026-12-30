\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-vampire.fth: what the vampire's rules use, forth/stitch/vampire.fth. Bank 43, behind area-more.fth.
\ MSTAT: 0 stands, 1 walks, 2 runs at him, 4 in the air, 5 leaps, 6 hangs, 7 flies, 98 stunned, 99 dead
HEX
FAST-WORDS brothers.fth
FAST-WORDS bat.fth
CODE AREACH \ MAX, MAY = pixels between our picture and the point (his x - 8, his y - 8); carry set: 160 or more
  jsr ADX
  jsr ADY
  ldy APIC,x
  lda APX,y
  clc
  adc #8
  sta MT
  lda APW,y            \ width - 1
  sta MT2
  lda MDXL
  ldy MDXH
  jsr one
  bcs far
  sta MAX
  ldy APIC,x
  lda APY,y            \ upper edge - 7
  clc
  adc #15
  sta MT
  lda APH,y
  sta MT2
  lda MDYL
  ldy MDYH
  jsr one
  sta MAY
far: rts
one: sec
  sbc MT
  sta MC0
  tya
  sbc #0
  bmi neg
  bne big
  lda MC0
  clc                  \ one more: MT2 is the size - 1
  sbc MT2
  bcc zero
how: cmp #160
  rts
zero: lda #0           \ carry is clear
  rts
neg: cmp #$FF
  bne big
  lda #0               \ carry is set
  sbc MC0
  bne how
big: sec
  rts
END-CODE
CODE AWITHIN \ carry clear: nearer than A, up to 160
  sta MD
  jsr AREACH
  bcs far
  jmp MNEARER
far: rts
END-CODE
CODE ABLEEDS \ carry set: the drop of blood that he draws lies on his picture. After AMEETS
  ldy APIC,x
  lda MDXL
  clc
  adc #1
  sec
  sbc APX,y
  bmi no
  sbc APW,y            \ carry is set
  cmp #6
  bcc row
  bpl no
row: lda MDYL
  sec
  sbc #6
  sec
  sbc APY,y
  bmi no
  sec
  sbc APH,y
  bmi yes
  cmp #6
  bcs no
yes: sec
  rts
no: clc
  rts
END-CODE
CODE ADEATH \ dust, his skull and his cape
  jsr AENDS
  lda #20              \ oVampire.gml:302
  sta OLDNOISE
  lda #26
  ldy #8
  jsr AFX_AT
  lda #3
  jsr MROLLN
  eor #$FF
  sta MSGY             \ -1 .. -3
  jsr AROLL4
  sta MSGX
  jsr AROLL4
  eor #$FF
  sec
  adc MSGX
  sta MSGX             \ the first less the second
  lda #MT_SKULL
  jsr ATHING
  bcc cape
  lda MSGX
  sta OVXH,x
  lda MSGY
  sta OVYH,x
  ldx AMINE
cape: lda #MT_CAPE
  jsr ATHING
  ldx AMINE
  rts
END-CODE
CODE AWATERAT \ A, Y = offsets of a pixel: carry set if there is water
  sta MT
  lda AWET
  lsr a
  bcc no
  lda MT
  jsr AKIND
  tay
  lda ALIQ,y
  lsr a
no: rts
END-CODE
CODE AAHEAD \ A, Y = offsets of a pixel if it looks to the right, else on its other side: carry set if it is solid
  pha
  lda OFACE,x
  cmp #1
  pla
  bcs right
  eor #$FF             \ 15 less it; carry is clear
  adc #16
right: jmp ASOLID
END-CODE
CODE AVAMPIRE_TOUCH
  .fast VAMPIRE-TOUCH vampire.fth rts
END-CODE
CODE AVAMPIRE_RESTORE
  jsr ASPLIT
  jsr APLACE
  jsr AVAMPIRE_TOUCH
  jmp AJOIN
END-CODE
CODE AVAMPIRE_OFFER
  jmp AVAMPIRE_RESTORE
  .rep 4
  .byte 0
  .end
END-CODE
CODE AVAMPIRE_STEP
  .fast VAMPIRE vampire.fth rts
END-CODE
CODE AVAMPIRE \ the creature in slot X. A = 0: done
  jsr AVAMPIRE_STEP
  lda #0
  rts
END-CODE
DECIMAL
