\ Bank 30. Run the prompt with a private data stack between game steps.
HEX
80 BUFFER LIVE_STACK
VARIABLE LIVE_X
VARIABLE LIVE_SP
CODE LIVE_SWAP
  ldy #$7F
swap: lda $0000,y
  pha
  lda LIVE_STACK,y
  sta $0000,y
  pla
  sta LIVE_STACK,y
  dey
  bpl swap
  rts
END-CODE
: LIVE_KEY_IN KEY-IN ;
CODE LIVE_DONE
  stx LIVE_X
  jsr LIVE_SWAP
  ldx #$80
  rts
END-CODE
CODE LIVE_ERROR
  ldx LIVE_SP
  txs
  ldx #$80
  jmp LIVE_DONE
END-CODE
CODE LIVE_POLL
  lda $401F
  beq idle
  pha
  jsr LIVE_SWAP
  pla
  tay
  tsx
  stx LIVE_SP
  lda #<LIVE_ERROR
  sta WARMV
  lda #>LIVE_ERROR
  sta WARMV+1
  ldx LIVE_X
  dex
  dex
  sty 0,x
  lda #0
  sta 1,x
  jsr LIVE_KEY_IN
  jsr POLL
  jmp LIVE_DONE
idle: rts
END-CODE
