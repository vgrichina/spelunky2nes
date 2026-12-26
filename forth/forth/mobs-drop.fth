\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ mobs-drop.fth: in the banks 17 and 23, what the big ones have in common: loot, larger random numbers, gaps, harder blows.
HEX
CODE MALLOC \ A = type: X = a free slot, cleared; carry clear if there is none. Shorter and slower than that of bank 16
  sta MJ
  ldx #63
loop: ldy OTYPE,x
  beq found
  dex
  bpl loop
  clc
  rts
found: lda #<OTYPE
  sta MP
  lda #>OTYPE
  sta MP+1
  txa
  pha
  tay
  ldx #24
z: lda #0
  sta (MP),y
  clc
  lda MP
  adc #64
  sta MP
  bcc n
  inc MP+1
n: dex
  bne z
  pla
  tax
  lda MJ
  sta OTYPE,x
  lda #1
  sta OHP,x
  sta OFACE,x
  lda #2
  sta OSTATUS,x
  lda #$FF
  sta OSOURCE,x
  sec
  rts
END-CODE
CODE MROLLW \ A = low, Y = high byte of n: roll, MR = 0 .. n-1
  sta MQX
  sty MQX+1
  jsr MROLL
  sta $5205            \ high * high
  lda MQX+1
  sta $5206
  lda $5205
  sta MT
  lda $5206
  sta MT2
  lda MQX              \ high * low
  sta $5206
  lda $5205
  sta MC0
  lda $5206
  sta MC1
  lda MR               \ low * low, only its high byte counts
  sta $5205
  lda MQX
  sta $5206
  lda $5206
  clc
  adc MC0
  sta MC0
  bcc low
  inc MC1
  bne low
  inc MT               \ never more than once
low: lda MQX+1           \ low * high
  sta $5206
  lda $5205
  clc
  adc MC0
  lda $5206
  adc MC1
  sta MC1
  lda #0
  adc MT2
  sta MT2
  clc
  lda MT
  adc MC1
  sta MR
  lda MT2
  adc #0
  sta MR+1
  rts
END-CODE
CODE MROLL4 \ A = roll(4); X, Y stay
  jsr MROLL
  asl a
  rol a
  rol a
  and #3
  rts
END-CODE
CODE MLOOT \ A = type, MAX and MAY = place from the origin: a thing for the items' code, X = its slot, MOWN = ours. Carry clear: no room
  stx MOWN
  jsr MALLOC
  bcc full
  lda #1
  sta OFL,x
  lda #8
  sta OWIDTH,x
  sta OHEIGHT,x
  clc
  lda MXL
  adc MAX
  sta OXL,x
  lda MXH
  adc #0
  sta OXH,x
  clc
  lda MYL
  adc MAY
  sta OYL,x
  lda MYH
  adc #0
  sta OYH,x
  sec
full: rts
END-CODE
CODE MGAPS \ Y = box; needs MDIST: MAX, MAY = gaps between it and the hero's; carry set if one is over 255
  lda MDXH
  bmi left
  sec                  \ d - our last column - half
  lda MDXL
  sbc MGR,y
  sta MT
  lda MDXH
  sbc #0
  sta MT2
  bmi nox
  sec
  lda MT
  sbc H_HALF
  sta MAX
  lda MT2
  sbc #0
  bmi nox
  bne far
  beq rows
far: sec
  rts
left: sec              \ our first column + 1 - d - half; for boxes that begin left of the origin the byte is negative
  lda MGL,y
  sbc MDXL
  sta MT
  lda MGL,y
  and #$80
  beq p
  lda #$FF
p: sbc MDXH
  sta MT2
  bmi nox
  sec
  lda MT
  sbc H_HALF
  sta MAX
  lda MT2
  sbc #0
  bmi nox
  bne far
  beq rows
nox: lda #0
  sta MAX
rows: lda MDYH
  bmi up
  sec
  lda MDYL
  sbc MGB,y
  sta MT
  lda MDYH
  sbc #0
  sta MT2
  bmi noy
  sec
  lda MT
  sbc H_TOP
  sta MAY
  lda MT2
  sbc #0
  bmi noy
  bne far
  clc
  rts
up: sec
  lda MGT,y
  sbc MDYL
  sta MAY
  lda MGT,y
  and #$80
  beq q
  lda #$FF
q: sbc MDYH
  bmi noy
  bne far
  clc
  rts
noy: lda #0
  sta MAY
  clc
  rts
END-CODE
CODE MWITHIN \ A = r up to 159, after MGAPS: carry set if the gap is less than r
  cmp MAX
  bcc no
  beq no
  cmp MAY
  bcc no
  beq no
  sta $5205
  sta $5206
  lda $5205
  sta MC0
  lda $5206
  sta MC1
  jsr MSQUARE
  cmp MC1
  bcc yes
  bne no
  lda MT
  cmp MC0
  bcs no
yes: sec
  rts
no: clc
  rts
END-CODE
CODE MLOSE \ the hero lets go: MQX, MQX+1 = high bytes of the thing's speed
  ldy MHOLDS
  bmi none
  lda MQX+1            \ who throws him over the head lifts the idol in his hands first: oShopkeeper.gml 732, oYeti.gml 399, oHawkman.gml 373
  cmp #$FA
  bne speed
  lda OTYPE,y
  cmp #MT_GOLDIDOL
  bne speed
  lda OYL,y
  sbc #8
  sta OYL,y
  lda OYH,y
  sbc #0
  sta OYH,y
speed: lda #0
  sta OVXL,y
  sta OVYL,y
  lda MQX
  sta OVXH,y
  lda MQX+1
  sta OVYH,y
  lda #$FF
  sta MHOLDS
  sta MHOLDS+1
none: rts
END-CODE
CODE MGIANTDIES \ MAX, MAY = its middle: one to three large gems, and paste
  lda #3
  jsr MROLLN
  clc
  adc #1
  sta MOLD
gem: lda #3
  jsr MROLLN
  tay
  lda which,y
  sta MOLD+1
  jsr MROLL4
  sta MSGX
  jsr MROLL4
  sta MSGY
  lda MOLD+1
  jsr MLOOT
  bcc n
  lda MSGX
  sec
  sbc MSGY
  sta OVXH,x
  lda #$FE
  sta OVYH,x
n: ldx MOWN
  dec MOLD
  bne gem
  lda #MT_PASTE
  jsr MLOOT
  ldx MOWN
  lda #1
  sta MFATE
  rts
which: .byte MT_EMERALD MT_SAPPHIRE MT_RUBY
END-CODE
DECIMAL
