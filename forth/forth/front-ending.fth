\ Generic timed scene sequence. Cue 1 opening, 2 closing, 3 stop.
HEX
609A CONSTANT FR_END_INDEX
609B CONSTANT FR_END_REMAIN
609D CONSTANT FR_MUSIC_CUE  \ caller clears after handling a nonzero cue
HIDE
CODE FR_END_TABLE
  .byte 8 90 0 1
  .byte 9 120 0 0
  .byte 10 150 0 0
  .byte 11 240 0 2
END-CODE
CODE FR_END_PANEL
  lda FR_END_INDEX
  asl a
  asl a
  tax
  lda FR_END_TABLE,x
  jsr FR_LOAD
  lda FR_END_INDEX
  asl a
  asl a
  tax
  lda FR_END_TABLE+1,x
  sta FR_END_REMAIN
  lda FR_END_TABLE+2,x
  sta FR_END_REMAIN+1
  lda FR_END_TABLE+3,x
  beq done
  sta FR_MUSIC_CUE
done: sec
  rts
END-CODE
CODE FR_END_START
  lda #0
  sta FR_END_INDEX
  sta FR_MUSIC_CUE
  jmp FR_END_PANEL
END-CODE
CODE FR_END_DONE
  lda #0
  sta FR_END_REMAIN
  sta FR_END_REMAIN+1
  lda #3
  sta FR_MUSIC_CUE
  sta FR_EVENT
  rts
END-CODE
CODE FR_END_TICK
  lda FR_EDGE
  and #$40
  bne finish
  lda FR_EDGE
  and #$90
  bne advance
  lda FR_END_REMAIN
  bne low
  lda FR_END_REMAIN+1
  beq advance
  dec FR_END_REMAIN+1
low: dec FR_END_REMAIN
  lda FR_END_REMAIN
  ora FR_END_REMAIN+1
  bne done
advance: inc FR_END_INDEX
  lda FR_END_INDEX
  cmp #4
  bcc panel
finish: jmp FR_END_DONE
panel: jmp FR_END_PANEL
done: rts
END-CODE
SHOW
DECIMAL
