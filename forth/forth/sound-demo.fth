\ Standalone test player. A plays selected effect, D-pad selects it.
HEX
VARIABLE DEMO_FRAMES
VARIABLE DEMO_EFFECT
VARIABLE DEMO_REQUEST
VARIABLE DEMO_PREV
VARIABLE DEMO_PAD
VARIABLE DEMO_COUNT
VARIABLE DEMO_BANK_READ
VARIABLE DEMO_SONG_REQUEST
VARIABLE DEMO_STOP_REQUEST
VARIABLE DEMO_PAUSE_REQUEST
VARIABLE DEMO_FADE_REQUEST
VARIABLE DEMO_MARKED
VARIABLE DEMO_MARK_TMP
VARIABLE DEMO_SAVE_X

CODE DEMO_MARK_ADDR \ A = effect ID; cursor at row 8, in one of three columns of twenty.
  sec
  sbc #1
  ldy #1
column: cmp #20
  bcc row
  sbc #20
  pha
  tya
  adc #9
  tay
  pla
  bcc column
row: clc
  adc #8
  pha
  lsr a
  lsr a
  lsr a
  ora #$20
  sta $2006
  pla
  asl a
  asl a
  asl a
  asl a
  asl a
  sta DEMO_MARK_TMP
  tya
  ora DEMO_MARK_TMP
  sta $2006
  rts
END-CODE
CODE DEMO_MARK \ NMI: update only the old and new cursor tiles.
  lda DEMO_EFFECT
  cmp DEMO_MARKED
  beq done
  bit $2002
  lda DEMO_MARKED
  jsr DEMO_MARK_ADDR
  lda #$20
  sta $2007
  lda DEMO_EFFECT
  sta DEMO_MARKED
  jsr DEMO_MARK_ADDR
  lda #$3E
  sta $2007
  lda #0
  sta $2005
  sta $2005
done: rts
END-CODE

CODE DEMO_AFTER_SOUND
  inc DEMO_FRAMES
  bne done
  inc DEMO_FRAMES+1
done: rts
END-CODE
CODE NMI
  pha
  txa
  pha
  tya
  pha
  jsr DEMO_MARK
  jsr SOUND_TICK
  jsr DEMO_AFTER_SOUND
  pla
  tay
  pla
  tax
  pla
  rti
END-CODE
CODE DEMO_DRAW \ while rendering is disabled, from the name list in bank 2.
  stx DEMO_SAVE_X
  bit $2002
  lda #$3F
  sta $2006
  lda #0
  sta $2006
  ldy #8
palette: lda #$0F
  sta $2007
  lda #$30
  sta $2007
  sta $2007
  sta $2007
  dey
  bne palette
  lda #$20
  sta $2006
  lda #0
  sta $2006
  ldy #4
clear: ldx #0
  lda #0
page: sta $2007
  inx
  bne page
  dey
  bne clear
  lda #$20
  sta $2006
  lda #$42
  sta $2006
  ldy #0
title: lda message,y
  beq help1
  sta $2007
  iny
  bne title
help1: lda #$20
  sta $2006
  lda #$82
  sta $2006
  ldy #0
help2: lda hint,y
  beq help3
  sta $2007
  iny
  bne help2
help3: lda #$20
  sta $2006
  lda #$A2
  sta $2006
  ldy #0
help4: lda hint2,y
  beq list
  sta $2007
  iny
  bne help4
list: lda #$10
  sta SMAIN
  lda #$C0
  sta SMAIN+1
  ldx #1
item: txa
  jsr DEMO_MARK_ADDR
  lda #$20
  cpx DEMO_EFFECT
  bne mark
  lda #$3E
mark: sta $2007
  ldy #0
name: lda (SMAIN),y
  sta $2007
  iny
  cpy #9
  bcc name
  lda SMAIN
  clc
  adc #16
  sta SMAIN
  bcc next
  inc SMAIN+1
next: cpx DEMO_COUNT
  beq done
  inx
  bne item
done: lda DEMO_EFFECT
  sta DEMO_MARKED
  lda #0
  sta $2005
  sta $2005
  ldx DEMO_SAVE_X
  rts
message: .byte 78 69 83 32 83 79 85 78 68 32 80 76 65 89 69 82 0
hint: .byte 68 45 80 65 68 32 83 69 76 69 67 84 32 65 32 80 76 65 89 32 66 32 77 85 83 73 67 0
hint2: .byte 83 69 76 69 67 84 32 80 65 85 83 69 32 83 84 65 82 84 32 70 65 68 69 0
END-CODE
CODE DEMO_SETUP
  lda #0
  sta $2000
  sta $2001
  sta DEMO_FRAMES
  sta DEMO_FRAMES+1
  sta DEMO_REQUEST
  sta DEMO_PREV
  sta DEMO_PAD
  sta DEMO_SONG_REQUEST
  sta DEMO_STOP_REQUEST
  sta DEMO_PAUSE_REQUEST
  sta DEMO_FADE_REQUEST
  lda #1
  sta DEMO_EFFECT
  lda EFFECT_BANK
  sta $5116
  lda $C000
  sta DEMO_COUNT
  lda SOUND_BANK_SHADOW
  sta $5116
  jsr DEMO_DRAW
  lda #$80
  sta $2000
  lda #$0A
  sta $2001
  rts
END-CODE
CODE DEMO_PADS
  lda #1
  sta $4016
  sta DEMO_PAD
  lsr a
  sta $4016
loop: lda $4016
  lsr a
  rol DEMO_PAD
  bcc loop
  rts
END-CODE
CODE DEMO_WAIT
  lda DEMO_FRAMES
loop: cmp DEMO_FRAMES
  beq loop
  rts
END-CODE
: DEMO_CONTROL
  DEMO_PADS
  DEMO_PAD C@ DEMO_PREV C@ = IF EXIT THEN
  DEMO_PAD C@ DEMO_PREV C!
  DEMO_PAD C@ 5 AND IF DEMO_EFFECT C@ 1+ DUP DEMO_COUNT C@ > IF DROP 1 THEN DEMO_EFFECT C! THEN
  DEMO_PAD C@ A AND IF DEMO_EFFECT C@ 1- DUP 0= IF DROP DEMO_COUNT C@ THEN DEMO_EFFECT C! THEN
  DEMO_PAD C@ 80 AND IF DEMO_EFFECT C@ EFFECT THEN
  DEMO_PAD C@ 40 AND IF M_PLAY C@ IF MUSIC_STOP ELSE 5 MUSIC_START THEN THEN
  DEMO_PAD C@ 20 AND IF M_PAUSE C@ 0= MUSIC_PAUSE THEN
  DEMO_PAD C@ 10 AND IF 4 MUSIC_FADE THEN ;
: DEMO_MUSIC
  DEMO_SONG_REQUEST C@ IF DEMO_SONG_REQUEST C@ MUSIC_START 0 DEMO_SONG_REQUEST C! THEN
  DEMO_STOP_REQUEST C@ IF MUSIC_STOP 0 DEMO_STOP_REQUEST C! THEN
  DEMO_PAUSE_REQUEST C@ IF DEMO_PAUSE_REQUEST C@ 1- MUSIC_PAUSE 0 DEMO_PAUSE_REQUEST C! THEN
  DEMO_FADE_REQUEST C@ IF DEMO_FADE_REQUEST C@ DUP FF = IF DROP 0 THEN MUSIC_FADE 0 DEMO_FADE_REQUEST C! THEN ;
: MAIN
  COLD SOUND_INIT MUSIC_INIT DEMO_SETUP
  BEGIN
    DEMO_REQUEST C@ IF DEMO_REQUEST C@ EFFECT 0 DEMO_REQUEST C! THEN
    DEMO_MUSIC
    C000 C@ DEMO_BANK_READ C!
    DEMO_CONTROL DEMO_WAIT
  AGAIN ;
DECIMAL
