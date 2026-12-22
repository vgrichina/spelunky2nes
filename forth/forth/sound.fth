\ Effect register streams, on pulse 1 and noise. Called once per NMI.
\ The sound bank is mapped temporarily; the main code's bank is restored.
HEX
80 CONSTANT SOUND_BANK_SHADOW
81 CONSTANT SREQ
82 CONSTANT SMAIN
84 CONSTANT SPTR
86 CONSTANT SDIR
88 CONSTANT SLEFT
89 CONSTANT SPRIO
8A CONSTANT SACTIVE
8B CONSTANT SHIGH
8C CONSTANT SNEW
84 CONSTANT EFFECT_BANK
6F8 CONSTANT SMAIN_PRIORITY

CODE SOUND_BANK ( bank -- )
  lda 0,x
  ora #$80
  sta SOUND_BANK_SHADOW
  sta $5116
  inx
  inx
  rts
END-CODE
CODE SOUND_INIT ( -- )
  lda #$82
  sta SOUND_BANK_SHADOW
  sta $5116
  lda #$40
  sta $4017
  lda #$0F
  sta $4015
  lda #3
  sta $5015
  lda #8
  sta $4001
  sta $4005
  lda #$30
  sta $4000
  sta $4004
  sta $400C
  sta $5000
  sta $5004
  lda #$80
  sta $4008
  lda #0
  sta SREQ
  sta SLEFT
  sta SPRIO
  sta SACTIVE
  sta SNEW
  rts
END-CODE

CODE SMAIN_PRIO \ A = ID; carry set and A = priority if valid. Main-only pointer.
  beq bad
  cmp $C000
  beq valid
  bcs bad
valid: sec
  sbc #1
  sta SMAIN
  ldy #0
  sty SMAIN+1
  asl SMAIN
  rol SMAIN+1
  clc
  adc SMAIN
  sta SMAIN
  lda SMAIN+1
  adc #$C0
  sta SMAIN+1
  ldy #3
  lda (SMAIN),y
  sec
  rts
bad: clc
  rts
END-CODE
CODE EFFECT ( number -- )
  lda 1,x
  bne drop
  lda 0,x
  beq drop
  lda SOUND_BANK_SHADOW
  pha
  lda #EFFECT_BANK
  sta SOUND_BANK_SHADOW
  sta $5116
  lda 0,x
  jsr SMAIN_PRIO
  bcc restore
  sta SMAIN_PRIORITY
  lda SREQ
  beq queue
  jsr SMAIN_PRIO
  bcc queue
  cmp SMAIN_PRIORITY
  beq queue
  bcs restore
queue: lda 0,x
  sta SREQ
restore: pla
  sta SOUND_BANK_SHADOW
  sta $5116
drop: inx
  inx
  rts
END-CODE

CODE SFX_REQUEST \ NMI: A = pending ID, directory in bank 4.
  cmp $C000
  beq valid
  bcs done
valid: tax
  sec
  sbc #1
  sta SDIR
  ldy #0
  sty SDIR+1
  asl SDIR
  rol SDIR+1
  clc
  adc SDIR
  sta SDIR
  lda SDIR+1
  adc #$C0
  sta SDIR+1
  ldy #3
  lda (SDIR),y
  cmp SPRIO
  bcc done
  sta SPRIO
  stx SACTIVE
  ldy #1
  lda (SDIR),y
  sta SPTR
  iny
  lda (SDIR),y
  clc
  adc #$C0
  sta SPTR+1
  lda #0
  sta SLEFT
  lda #1
  sta SNEW
done: rts
END-CODE
CODE SFX_STEP \ NMI: advance one six-byte run, or silence at its end.
  ldy #0
  lda (SPTR),y
  beq finish
  sta SLEFT
  iny
  lda (SPTR),y
  sta $4000
  iny
  lda (SPTR),y
  sta $4002
  iny
  lda (SPTR),y
  cmp SHIGH
  bne high
  ldx SNEW
  beq noise
high: sta SHIGH
  sta $4003
noise: lda #0
  sta SNEW
  iny
  lda (SPTR),y
  sta $400C
  iny
  lda (SPTR),y
  sta $400E
  sta $400F
  lda SPTR
  clc
  adc #6
  sta SPTR
  bcc done
  inc SPTR+1
done: rts
finish: lda #$30
  sta $4000
  sta $400C
  lda #0
  sta SACTIVE
  sta SPRIO
  rts
END-CODE
CODE SFX_TICK \ NMI only. Caller saves A/X/Y. Always restores interrupted bank.
  lda SREQ
  ora SACTIVE
  beq done
  lda #EFFECT_BANK
  sta $5116
  lda SREQ
  beq playing
  pha
  lda #0
  sta SREQ
  pla
  jsr SFX_REQUEST
playing: lda SACTIVE
  beq restore
  lda SLEFT
  beq step
  dec SLEFT
  bne restore
step: jsr SFX_STEP
restore: lda SOUND_BANK_SHADOW
  sta $5116
done: rts
END-CODE
DECIMAL
