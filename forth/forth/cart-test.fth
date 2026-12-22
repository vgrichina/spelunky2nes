\ Cartridge geometry test, with no gameplay data or interrupts.
HEX
VARIABLE CART_RESULT
VARIABLE CART_SAVE
VARIABLE CART_LOW
VARIABLE CART_HIGH

CODE CART_TEST
  stx CART_SAVE
  lda #0
  sta CART_RESULT
  sta $2000
  sta $2001
  ldx #0
prg: txa
  ora #$80
  sta $5116
  cpx #0
  bne bank1
  lda $C000
  cmp $8000
  bne prg_fail
  lda $DFFF
  cmp $9FFF
  bne prg_fail
  beq next
bank1: cpx #1
  bne mirror
  lda $C000
  cmp $A000
  bne prg_fail
  lda $DFFF
  cmp $BFFF
  bne prg_fail
  beq next
mirror: cpx #3
  beq fixed
  cpx #31
  beq fixed
  cpx #127
  bne prompt
fixed: lda $C000
  cmp $E000
  bne prg_fail
  lda $DFFF
  cmp $FFFF
  bne prg_fail
  beq next
prompt: cpx #30
  bne data
  lda $C000
  ora $DFFF
  bne prg_fail
  beq next
data: txa
  cmp $C000
  bne prg_fail
  eor #$FF
  cmp $DFFF
  bne prg_fail
next: inx
  bpl prg
  ldx #0
write_ram: stx $5113
  txa
  ora #$40
  sta $6000
  eor #$FF
  sta $7FFF
  inx
  cpx #4
  bne write_ram
  ldx #0
read_ram: stx $5113
  txa
  ora #$40
  cmp $6000
  bne ram_fail
  eor #$FF
  cmp $7FFF
  bne ram_fail
  inx
  cpx #4
  bne read_ram
  lda #0
  sta $5113
  ldx #0
alias: stx $5116
  txa
  ora #$40
  cmp $C000
  bne ram_fail
  eor #$FF
  cmp $DFFF
  bne ram_fail
  lda $6000
  cmp #$40
  bne ram_fail
  inx
  cpx #4
  bne alias
  lda #$82
  sta $5116
  lda #3
  sta $5101
  lda #0
  sta CART_HIGH
  sta CART_LOW
chr: lda CART_HIGH
  sta $5130
  lda CART_LOW
  sta $5120
  lda CART_HIGH
  eor #3
  sta $5130 \ the register retains the high bits from its own write
  bit $2002
  lda #0
  sta $2006
  sta $2006
  lda $2007
  lda $2007
  cmp CART_LOW
  bne chr_fail
  lda $2007
  cmp CART_HIGH
  bne chr_fail
  inc CART_LOW
  bne chr
  inc CART_HIGH
  lda CART_HIGH
  cmp #4
  bne chr
  lda #$A5
  bne done
prg_fail: lda #1
  bne done
ram_fail: lda #2
  bne done
chr_fail: lda #3
done: sta CART_RESULT
  ldx CART_SAVE
  rts
END-CODE
: MAIN COLD CART_TEST BEGIN AGAIN ;
DECIMAL
