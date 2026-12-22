\ Standalone block removal. The game replaces this with its hook that also
\ compacts the per-block falling and drawing records.
HEX
CODE LEVEL-BLOCK-REMOVE ( index -- )
  stx IG_TMP
  lda 0,x
  asl a
  asl a
  tay
  dec H_BLOCKCOUNT
  lda H_BLOCKCOUNT
  asl a
  asl a
  sta IG_R
  tya
  clc
  adc #4
  tax
loop: cpy IG_R
  bcs done
  .rep 4
  lda H_BLOCKS,x
  sta H_BLOCKS,y
  inx
  iny
  .end
  jmp loop
done: ldx IG_TMP
  inx
  inx
  rts
END-CODE
DECIMAL
