\ Effect register streams, on pulse 1 and noise. Called once per NMI.
\ The sound bank is mapped temporarily; the main code's bank is restored.
HEX
8C CONSTANT SMAIN
8E CONSTANT MP
8E CONSTANT SDIR
6CE CONSTANT SOUND_BANK_SHADOW
6CF CONSTANT SREQ
6D0 CONSTANT SPTR
6D2 CONSTANT SLEFT
6D3 CONSTANT SPRIO
6D4 CONSTANT SACTIVE
6D5 CONSTANT SHIGH
6D6 CONSTANT SNEW
6D7 CONSTANT EFFECT_BANK \ of the effects, OR 80: 84 the mines, E0 all of them. Change it only while no effect plays
6D8 CONSTANT SNOISE_BUSY
6D9 CONSTANT SNOISE_TOUCHED

CODE SOUND_BANK ( bank -- )
  lda 0,x
  ora #$80
  sta SOUND_BANK_SHADOW
  sta $5116
  inx
  inx
  rts
END-CODE
CODE SFX_OFF \ Silence. First no effect, then the registers: an NMI between them leaves nothing sounding.
  ldy #0
  sty SACTIVE
  sty SPRIO
  sty SNOISE_BUSY
  lda #$30
  sta $4000
  sta $400C
  iny
  sty SNOISE_TOUCHED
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
  sta $4004
  sta $5000
  sta $5004
  lda #$80
  sta $4008
  lda #$84
  sta EFFECT_BANK
  jsr SFX_OFF
  lda #0
  sta SREQ
  rts
END-CODE

CODE SMAIN_PRIO \ A = ID; carry clear and A = priority if valid. Main-only pointer.
  sec
  sbc #1
  cmp $C000
  bcs bad
  sta SMAIN
  ldy #0
  sty SMAIN+1
  asl SMAIN
  rol SMAIN+1
  adc SMAIN
  sta SMAIN
  lda SMAIN+1
  adc #$C0
  sta SMAIN+1
  ldy #3
  lda (SMAIN),y
bad: rts
END-CODE
CODE EFFECT ( number -- )
  lda 1,x
  bne drop
  lda 0,x
  beq drop
  lda SOUND_BANK_SHADOW
  pha
  lda EFFECT_BANK
  sta SOUND_BANK_SHADOW
  sta $5116
  lda 0,x
  jsr SMAIN_PRIO
  bcs restore
  sta 1,x
  lda SREQ
  beq queue
  jsr SMAIN_PRIO
  cmp 1,x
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
\ Is it playing?   number SACTIVE C@ =
CODE EFFECT-STOP ( number -- ) \ silence, if this effect plays; one that waits for the next NMI is not stopped
  lda 0,x
  inx
  inx
  cmp SACTIVE
  bne done
  jmp SFX_OFF
done: rts
END-CODE

CODE SFX_REQUEST \ NMI: A = pending ID, directory in the effect bank.
  tax
  sec
  sbc #1
  cmp $C000
  bcs done
  sta SDIR
  ldy #0
  sty SDIR+1
  asl SDIR
  rol SDIR+1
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
  lda SPTR
  sta MP
  lda SPTR+1
  sta MP+1
  ldy #0
  lda (MP),y
  beq finish
  sta SLEFT
  iny
  lda (MP),y
  sta $4000
  iny
  lda (MP),y
  sta $4002
  iny
  lda (MP),y
  cmp SHIGH
  bne high
  ldx SNEW
  beq noise
high: sta SHIGH
  sta $4003
noise: lda #0
  sta SNEW
  iny
  lda (MP),y
  sta $400C
  eor #$10
  and #$1F
  sta SNOISE_BUSY
  lda #1
  sta SNOISE_TOUCHED
  iny
  lda (MP),y
  sta $400E
  sta $400F
  lda SPTR
  clc
  adc #6
  sta SPTR
  bcc done
  inc SPTR+1
done: rts
finish: jmp SFX_OFF
END-CODE
CODE SFX_TICK \ NMI only. Caller saves A/X/Y. Always restores interrupted bank.
  lda #0
  sta SNOISE_TOUCHED
  lda SREQ
  ora SACTIVE
  beq done
  lda EFFECT_BANK
  sta $5116
  lda SREQ
  beq playing
  ldy #0
  sty SREQ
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
