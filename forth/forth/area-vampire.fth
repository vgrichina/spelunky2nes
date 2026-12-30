\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-vampire.fth: what the vampire's rules use, forth/stitch/vampire.fth. Bank 43, behind area-more.fth.
\ MSTAT: 0 stands, 1 walks, 2 runs at him, 4 in the air, 5 leaps, 6 hangs, 7 flies, 98 stunned, 99 dead
HEX
FAST-WORDS brothers.fth
CODE AREACH \ MAX, MAY = pixels between our picture and the point (his x - 8, his y - 8); carry set: 160 or more
  jsr ADX
  jsr ADY
  ldy APIC,x
  lda APX,y
  clc
  adc #8
  sta MT
  lda APW,y            \ width - 1
  clc
  adc #1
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
  clc
  adc #1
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
  sec
  sbc MT2
  bcc zero
  cmp #160
  rts
zero: lda #0
  clc
  rts
neg: cmp #$FF
  bne big
  sec
  lda #0
  sbc MC0
  beq big
  cmp #160
  rts
big: sec
  rts
END-CODE
CODE AWITHIN96 \ carry clear: nearer than 96
  jsr AREACH
  bcs far
  jsr MSQUARE
  cmp #$24
far: rts
END-CODE
CODE AWITHIN90 \ carry clear: nearer than 90
  jsr AREACH
  bcs far
  jsr MSQUARE
  cmp #$1F
  bne far
  lda MT
  cmp #$A4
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
  sta MT
  lda MSGX
  sec
  sbc MT
  sta MSGX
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
  jsr AKIND
  tay
  lda ALIQ,y
  lsr a
  rts
END-CODE
CODE AFLIES \ towards him, twice as fast as MDIRECTION says, or up to the ceiling
  jsr AHALT
  lda ASWIM
  ora H_DEAD
  sta MJ
  beq hunts
home1: jmp home
hunts: jsr AREACH
  bcs home1
  jsr MSQUARE
  cmp #$64
  bcs home1
  sec              \ MSGX, MAX = his x - x - 8, and so in y; both below 256
  lda MDXL
  sbc #8
  sta MAX
  lda MDXH
  sbc #0
  sta MSGX
  bpl xp
  sec
  lda #0
  sbc MAX
  sta MAX
xp: sec
  lda MDYL
  sbc #8
  sta MAY
  lda MDYH
  sbc #0
  sta MSGY
  bpl yp
  sec
  lda #0
  sbc MAY
  sta MAY
yp: lda MAX
  ora MAY
  bne aims
  inc OVXH,x
  bne ways
aims: jsr MDIRECTION
ways: lda MSGX         \ a wall in the way: along it
  bmi wl
  lda MAX
  beq ceil
  lda MCR
  jmp w
wl: lda MCL
w: beq ceil
  jsr AHALT
  ldy #1
  lda MSGY
  bpl w2
  ldy #$FF
w2: tya
  sta OVYH,x
ceil: lda MSGY
  bmi cu
  lda MAY
  beq wets
  lda MCB
  jmp c
cu: lda MCT
c: beq wets
  lda MDXH             \ and his x more than 8 from x
  beq dp
  lda MDXL
  cmp #$F8
  bcs wets
  bcc cg
dp: lda MDXL
  cmp #9
  bcc wets
cg: jsr AHALT
  ldy #1
  lda MSGX
  bpl c2
  ldy #$FF
c2: tya
  sta OVXH,x
wets: lda AWET
  lsr a
  bcc twice
  lda OVYH,x           \ not down into water
  bmi in
  ora OVYL,x
  beq in
  lda #8
  ldy #16
  jsr AWATERAT
  bcc in
  jsr AHALT
  lda #$FF
  sta OVYH,x
in: lda #0             \ and out of it only up
  ldy #12
  jsr AWATERAT
  bcc twice
  lda MDYH
  bmi twice
  jsr AHALT
  beq faces
twice: asl OVXL,x
  rol OVXH,x
  asl OVYL,x
  rol OVYH,x
  jmp faces
home: lda #8
  ldy #$FF
  jsr ASOLID
  bcc rises
  lda #6
  sta MSTAT,x
  bne faces
rises: lda #1
  ldy MJ
  bne slow
  lda #2
slow: jsr AUPWARD
faces: lda MJ
  bne out
  lda #8
  jsr AFACES
  lda MCB
  bne lands
  lda AWET
  lsr a
  bcc out
  lda #0
  tay
  jsr AWATERAT
  bcc out
lands: lda #0
  sta MSTAT,x
out: rts
END-CODE
CODE AAHEAD \ A, Y = offsets of a pixel if it looks to the right, else on its other side: carry set if it is solid
  sta MC0
  lda OFACE,x
  bne right
  lda #15
  sec
  sbc MC0
  jmp ASOLID
right: lda MC0
  jmp ASOLID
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
