\ Mainline lighting work bank. Copy data only under the loading curtain,
\ when the ordinary dirty queue is empty and the loader owns DIRTY.
HEX
VARIABLE L_SAVED_BANK
CODE LIGHT_ENTER
  lda MAPPER_BANK
  sta L_SAVED_BANK
  lda #2
  sta MAPPER_BANK
  sta $5116
  rts
END-CODE
CODE LIGHT_LEAVE
  lda L_SAVED_BANK
  sta MAPPER_BANK
  sta $5116
  rts
END-CODE

\ A=ROM selector, X=number of 64-byte chunks, PTR=source, DEST=target.
\ DIRTY is a 64-byte staging buffer already reserved by the engine.
CODE L_COPY_TABLES
  sta L_SAVED_BANK
chunk: lda L_SAVED_BANK
  jsr RAM_ALIAS
  ldy #0
read: lda (PTR),y
  sta DIRTY,y
  iny
  cpy #64
  bne read
  lda #2
  jsr RAM_ALIAS
  ldy #0
write: lda DIRTY,y
  sta (DEST),y
  iny
  cpy #64
  bne write
  lda PTR
  clc
  adc #64
  sta PTR
  bcc target
  inc PTR+1
target: lda DEST
  clc
  adc #64
  sta DEST
  bcc next
  inc DEST+1
next: dex
  bne chunk
  rts
END-CODE
CODE LIGHT_LOAD_TABLES
  jsr L_DIMENSIONS
  bcc done
  stx XS
  lda MAPPER_BANK
  pha
  lda #0
  sta PTR
  sta DEST
  lda #$C0
  sta PTR+1
  sta DEST+1
  ldx #20
  lda DATA_BANK
  jsr L_COPY_TABLES        \ active LOOK tables (C000..C4FF)
  lda #$C0
  sta PTR+1
  ldx #12
  lda #$8B
  jsr L_COPY_TABLES        \ ring pointers and sizes (C500..C7FF)
  lda #$C4
  sta PTR+1
  ldx #4
  lda #$8B
  jsr L_COPY_TABLES        \ radius/reach table (C800..C8FF)
  lda #$C9
  sta PTR+1
  sta DEST+1
  ldx #16
  lda #$8B
  jsr L_COPY_TABLES        \ radius 1..12 rings, original C900..CCFF addresses
  lda DATA_BANK
  jsr RAM_ALIAS
  lda $DD80
  sta L_BACKDROP_READY
  ldx #2
  cmp #$E3
  beq behind
  cmp #$E4
  bne tables_done
  ldx #10
behind: lda #$DD
  sta PTR+1
  sta DEST+1
  lda DATA_BANK
  jsr L_COPY_TABLES        \ backdrop tile and attribute pages at DD00
tables_done: pla
  jsr RAM_ALIAS
  ldx XS
done: rts
END-CODE
DECIMAL

\ A commit without queued terrain edits does not need the work bank.
HEX
CODE LIGHT_COMMIT_DIRTY
  lda QCOUNT
  bne work
  lda #0
  sta QREADY
  rts
work: jsr LIGHT_ENTER
  jsr PREPARE_DIRTY
  jmp LIGHT_LEAVE
END-CODE
DECIMAL
