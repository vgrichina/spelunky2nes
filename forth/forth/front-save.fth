\ Two-copy battery journal, bank 1: $7F00 or $7F80, 128 bytes each.
\ 0 commit marker A5; 1 schema version; 2..3 generation; 4..125 payload;
\ 126..127 CRC-16/CCITT-FALSE over bytes 1..125. Marker is written last.
HEX
HIDE
CODE FR_NV_READ
  lda #1
  sta $5113
  ldx #0
loop: lda $7F00,x
  sta FR_NV_COPIES,x
  inx
  bne loop
  lda #0
  sta $5113
  rts
END-CODE
CODE FR_NV_CRC \ X = copy offset, ends at CRC low byte
  txa
  clc
  adc #126
  sta FR_NV_END
  inx
  lda #255
  sta FR_CRC
  sta FR_CRC+1
byte: lda FR_NV_COPIES,x
  eor FR_CRC+1
  sta FR_CRC+1
  ldy #8
bitloop: asl FR_CRC
  rol FR_CRC+1
  bcc next
  lda FR_CRC
  eor #$21
  sta FR_CRC
  lda FR_CRC+1
  eor #$10
  sta FR_CRC+1
next: dey
  bne bitloop
  inx
  cpx FR_NV_END
  bne byte
  rts
END-CODE
CODE FR_NV_CHECK \ X = copy offset; carry valid; returns original X
  stx FR_NV_CANDIDATE
  lda FR_NV_COPIES,x
  cmp #$A5
  bne bad
  lda FR_NV_COPIES+1,x
  cmp #1
  bne bad
  jsr FR_NV_CRC
  lda FR_NV_COPIES,x
  cmp FR_CRC
  bne bad
  lda FR_NV_COPIES+1,x
  cmp FR_CRC+1
  bne bad
  ldx FR_NV_CANDIDATE
  sec
  rts
bad: ldx FR_NV_CANDIDATE
  clc
  rts
END-CODE
CODE FR_NV_DEFAULTS
  lda #0
  ldx #7
access: sta FR_ACCESS,x
  dex
  bpl access
  ldx #15
stats: sta FR_LIFETIME,x
  dex
  bpl stats
  sta FR_NV_GEN
  sta FR_NV_GEN+1
  sta FR_DIRTY
  jsr FR_CLEAR_RECORDS
  lda #255
  sta FR_NV_ACTIVE
  lda #'A'
  sta FR_NAME
  sta FR_NAME+1
  sta FR_NAME+2
  rts
END-CODE
CODE FR_NV_LOAD \ carry set if a valid record was restored, else defaults
  jsr FR_NV_DEFAULTS
  jsr FR_NV_READ
  ldx #0
  jsr FR_NV_CHECK
  bcc second
  stx FR_NV_ACTIVE
second: ldx #128
  jsr FR_NV_CHECK
  bcc choose
  lda FR_NV_ACTIVE
  bmi newer
  sec
  lda FR_NV_COPIES+130
  sbc FR_NV_COPIES+2
  tay
  lda FR_NV_COPIES+131
  sbc FR_NV_COPIES+3
  bmi choose
  bne newer
  cpy #0
  beq choose
newer: stx FR_NV_ACTIVE
choose: ldx FR_NV_ACTIVE
  cpx #255
  beq absent
  lda FR_NV_COPIES+2,x
  sta FR_NV_GEN
  lda FR_NV_COPIES+3,x
  sta FR_NV_GEN+1
  ldy #0
records: lda FR_NV_COPIES+4,x
  sta FR_RECORDS,y
  inx
  iny
  cpy #40
  bcc records
  ldy #0
access: lda FR_NV_COPIES+4,x
  sta FR_ACCESS,y
  inx
  iny
  cpy #8
  bcc access
  ldy #0
stats: lda FR_NV_COPIES+4,x
  sta FR_LIFETIME,y
  inx
  iny
  cpy #16
  bcc stats
  sec
  rts
absent: clc
  rts
END-CODE
CODE FR_NV_SAVE \ publish inactive copy; no writes to active copy
  lda FR_NV_ACTIVE
  cmp #255
  beq first
  eor #128
  inc FR_NV_GEN
  bne target
  inc FR_NV_GEN+1
  jmp target
first: lda #0
  sta FR_NV_GEN
  sta FR_NV_GEN+1
target: sta FR_NV_TARGET
  tax
  ldy #128
  lda #0
zero: sta FR_NV_COPIES,x
  inx
  dey
  bne zero
  ldx FR_NV_TARGET
  lda #1
  sta FR_NV_COPIES+1,x
  lda FR_NV_GEN
  sta FR_NV_COPIES+2,x
  lda FR_NV_GEN+1
  sta FR_NV_COPIES+3,x
  ldy #0
records: lda FR_RECORDS,y
  sta FR_NV_COPIES+4,x
  inx
  iny
  cpy #40
  bcc records
  ldy #0
access: lda FR_ACCESS,y
  sta FR_NV_COPIES+4,x
  inx
  iny
  cpy #8
  bcc access
  ldy #0
stats: lda FR_LIFETIME,y
  sta FR_NV_COPIES+4,x
  inx
  iny
  cpy #16
  bcc stats
  ldx FR_NV_TARGET
  jsr FR_NV_CRC
  lda FR_CRC
  sta FR_NV_COPIES,x
  lda FR_CRC+1
  sta FR_NV_COPIES+1,x
  ldx FR_NV_TARGET
  ldy #127
  lda #1
  sta $5113
  lda #0
  sta $7F00,x           \ invalidate only the inactive record
  inx
write: lda FR_NV_COPIES,x
  sta $7F00,x
  inx
  dey
  bne write
  txa
  sec
  sbc #128
  tax
  lda #$A5
  sta $7F00,x           \ commit last, after every payload and checksum byte
  lda #0
  sta $5113
  stx FR_NV_ACTIVE
  sta FR_DIRTY
  sec
  rts
END-CODE
CODE FR_ADD_STATS \ FR_STATS contains four u32 deltas; saturating lifetime totals
  ldx #0
loop: clc
  .rep 4
  lda FR_LIFETIME+I,x
  adc FR_STATS+I,x
  sta FR_LIFETIME+I,x
  .end
  bcc next
  lda #255
  .rep 4
  sta FR_LIFETIME+I,x
  .end
next: txa
  clc
  adc #4
  tax
  cpx #16
  bcc loop
  jmp FR_NV_SAVE
END-CODE
CODE FR_INSERT_SCORE \ FR_NAME and total FR_STATS+12, stable descending high scores
  lda FR_STATS+12
  ora FR_STATS+13
  ora FR_STATS+14
  ora FR_STATS+15
  beq absent
  ldx #0
search: lda FR_STATS+15
  cmp FR_RECORDS+7,x
  bcc advance
  bne insert
  lda FR_STATS+14
  cmp FR_RECORDS+6,x
  bcc advance
  bne insert
  lda FR_STATS+13
  cmp FR_RECORDS+5,x
  bcc advance
  bne insert
  lda FR_STATS+12
  cmp FR_RECORDS+4,x
  bcc advance
  bne insert
advance: txa
  clc
  adc #8
  tax
  cpx #40
  bcc search
absent: clc
  rts
insert: stx FR_RANK
  ldx #31
shift: cpx FR_RANK
  bcc store
  lda FR_RECORDS,x
  sta FR_RECORDS+8,x
  dex
  bpl shift
store: ldx FR_RANK
  ldy #0
initial: lda FR_NAME,y
  cmp #'0'
  bcc dash
  cmp #'9'+1
  bcc valid
  cmp #'A'
  bcc dash
  cmp #'Z'+1
  bcc valid
dash: lda #'-'
valid: sta FR_RECORDS,x
  inx
  iny
  cpy #3
  bcc initial
  lda #0
  sta FR_RECORDS,x
  .rep 4
  lda FR_STATS+12+I
  sta FR_RECORDS+1+I,x
  .end
  jmp FR_NV_SAVE
END-CODE
SHOW
DECIMAL
