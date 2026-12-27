\ Static practice course and lesson dispatch, in PRG bank 49.
\ Map planes were padded by compiler/tutorial.js to four full pages.
DECIMAL
CODE PRACTICE-MAIN
  lda #PRACTICE_ROWS
  sta GEN_ROWS
  lda #PRACTICE_START_COL
  sta HSTART
  lda #PRACTICE_START_ROW
  sta HSTART+1
  lda #PRACTICE_END_COL
  sta HEND
  lda #PRACTICE_END_ROW
  sta HEND+1
  lda #PRACTICE_BOMBS
  sta BOMBS
  lda #PRACTICE_ROPES
  sta ROPES
  lda #$36
  sta MRANDOM
  lda #$9E
  sta MRANDOM+1
  lda #0
  sta MRANDOM+2
  sta MRANDOM+3
  ldy #0
pages:
  .rep 4
  lda PRACTICE_KIND+I*256,y
  sta KIND+I*256,y
  lda PRACTICE_LOOK+I*256,y
  sta LOOK+I*256,y
  .end
  lda PRACTICE_THINGS,y
  sta THINGS,y
  lda PRACTICE_THINGS+256,y
  sta THINGS+256,y
  iny
  bne pages
things: lda PRACTICE_THINGS+512,y
  sta THINGS+512,y
  iny
  cpy #128
  bne things
  rts
END-CODE
CODE PRACTICE-PROMPT
  lda H_X+1
  sta TEMP
  lda H_X
  .rep 4
  lsr TEMP
  ror a
  .end
  sta GX
  lda H_Y+1
  sta TEMP
  lda H_Y
  .rep 4
  lsr TEMP
  ror a
  .end
  sta GY
  ldy #0
box: cpy #PRACTICE_PROMPT_COUNT*4
  beq outside
  lda GX
  cmp PRACTICE_BOXES,y
  bcc next
  cmp PRACTICE_BOXES+2,y
  bcs next
  lda GY
  cmp PRACTICE_BOXES+1,y
  bcc next
  cmp PRACTICE_BOXES+3,y
  bcc found
next: iny
  iny
  iny
  iny
  bne box
outside: lda #$FF
  sta PRACTICE_ZONE
  rts
found: cpy PRACTICE_ZONE
  beq done
  sty PRACTICE_ZONE
  tya
  lsr a
  lsr a
  tay
  lda PRACTICE_TEXT_LO,y
  clc
  adc #<PRACTICE_TEXT
  sta PTR
  lda PRACTICE_TEXT_HI,y
  adc #>PRACTICE_TEXT
  sta PTR+1
  ldy #0
copy: lda (PTR),y
  sta PRACTICE_BUFFER,y
  beq show
  iny
  bne copy
show: lda #$FF
  sta TALKNOW
  lda #120
  sta TALKTIME
  lda #1
  sta TALKPOS
done: rts
END-CODE
: MAIN HOME PRACTICE-MAIN PRACTICE-PROMPT ;
