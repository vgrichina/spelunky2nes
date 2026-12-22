\ Four packed voice rows and optional noise drums. Prefetch one voice per
\ tick; two voices start a frame later to spread simultaneous note changes.
HEX
80 CONSTANT M_CTRL
84 CONSTANT M_LOW
88 CONSTANT M_HIGH
680 CONSTANT M_PTRLO
685 CONSTANT M_PTRHI
68A CONSTANT M_LOOPLO
68F CONSTANT M_LOOPHI
694 CONSTANT M_ENDLO
699 CONSTANT M_ENDHI
69E CONSTANT M_LEFT
6A3 CONSTANT M_CONTROL
6A8 CONSTANT M_TIMERLO
6AD CONSTANT M_TIMERHI
6B2 CONSTANT M_NEXT_LEN
6B7 CONSTANT M_NEXT_CONTROL
6BC CONSTANT M_NEXT_LOW
6C1 CONSTANT M_NEXT_HIGH
6C6 CONSTANT M_PRIME_LEN
6C8 CONSTANT M_PRIME_CONTROL
6CA CONSTANT M_PRIME_LOW
6CC CONSTANT M_PRIME_HIGH
6DA CONSTANT M_BANK
6DB CONSTANT M_PLAY
6DC CONSTANT M_PAUSE
6DD CONSTANT M_AUDIBLE
6DE CONSTANT M_DAC
6DF CONSTANT M_STARTING
6E0 CONSTANT M_FADE_REQ
6E1 CONSTANT M_FADE_STEP
6E2 CONSTANT M_FADE_LEFT
6E3 CONSTANT M_ATTEN
6E4 CONSTANT M_TRI_NEW
6E6 CONSTANT M_VOL
6EA CONSTANT M_INIT_X
6EB CONSTANT M_DIRTY
6ED CONSTANT M_ROTATE
6EE CONSTANT M_DRUMS
6EF CONSTANT M_DRUM_TRIG
6F0 CONSTANT DLEFT
6F1 CONSTANT DPTR
6F2 CONSTANT DCONTROL
6F3 CONSTANT DPERIOD
6F4 CONSTANT DACTIVE
6F5 CONSTANT M_TMP
6F6 CONSTANT M_ROW_END
6F8 CONSTANT M_PREFETCH_END
6F9 CONSTANT D_PRIME1_LEN
6FA CONSTANT D_PRIME1_CTRL
6FB CONSTANT D_PRIME2_LEN
6FC CONSTANT D_PRIME2_CTRL
6FD CONSTANT M_INIT_BUSY
6FE CONSTANT D_FADE

CODE MUSIC_INIT ( -- )
  lda #0
  sta M_PLAY
  sta M_PAUSE
  sta M_AUDIBLE
  sta M_STARTING
  sta M_FADE_REQ
  sta M_FADE_STEP
  sta M_ATTEN
  sta DACTIVE
  sta M_DRUM_TRIG
  sta M_INIT_BUSY
  sta M_LOW
  sta M_LOW+1
  sta M_LOW+2
  sta M_LOW+3
  sta $5002
  sta $5006
  sta $400A
  sta $4006
  lda #$FF
  sta M_HIGH
  sta M_HIGH+1
  sta M_HIGH+2
  sta M_HIGH+3
  lda #$30
  sta M_CTRL
  sta M_CTRL+1
  sta M_CTRL+3
  lda #$80
  sta M_CTRL+2
  rts
END-CODE
CODE MUSIC_STOP ( -- )
  lda #0
  sta M_PLAY
  rts
END-CODE
CODE MUSIC_PAUSE ( flag -- )
  lda 0,x
  ora 1,x
  sta M_PAUSE
  inx
  inx
  rts
END-CODE
CODE MUSIC_FADE ( frames-per-step -- )
  lda 1,x
  bne drop
  lda 0,x
  cmp #$FF
  beq drop
  cmp #0
  bne set
  lda #$FF
set: sta M_FADE_REQ
drop: inx
  inx
  rts
END-CODE
CODE M_FADE_TICK
  lda #0
  sta D_FADE
  lda M_FADE_REQ
  beq running
  ldx M_ATTEN
  stx D_FADE
  ldx #0
  stx M_FADE_REQ
  stx M_ATTEN
  cmp #$FF
  bne begin
  stx M_FADE_STEP
  beq dirty
begin: sta M_FADE_STEP
  sta M_FADE_LEFT
  bne dirty
running: lda M_FADE_STEP
  beq done
  lda M_ATTEN
  cmp #15
  bcs done
  dec M_FADE_LEFT
  bne done
  inc M_ATTEN
  lda #1
  sta D_FADE
  lda M_FADE_STEP
  sta M_FADE_LEFT
dirty: lda #15
  sta M_DIRTY
done: rts
END-CODE

CODE M_FETCH \ X = voice row (4 = drums). Read ahead one hardware-ready run.
  lda M_PTRLO,x
  cmp M_ENDLO,x
  bne pointer
  lda M_PTRHI,x
  cmp M_ENDHI,x
  bne pointer
  lda M_LOOPLO,x
  sta M_PTRLO,x
  lda M_LOOPHI,x
  sta M_PTRHI,x
pointer: lda M_PTRLO,x
  sta MP
  lda M_PTRHI,x
  sta MP+1
  ldy #0
  lda (MP),y
  sta M_NEXT_LEN,x
  iny
  lda (MP),y
  sta M_NEXT_CONTROL,x
  cpx #4
  beq drum
  iny
  lda (MP),y
  sta M_NEXT_LOW,x
  iny
  lda (MP),y
  sta M_NEXT_HIGH,x
  lda #4
  bne advance
drum: lda #2
advance: clc
  adc MP
  sta M_PTRLO,x
  lda MP+1
  adc #0
  sta M_PTRHI,x
  rts
END-CODE
CODE M_INSTALL \ X = voice row, use fetched data on its due tick.
  lda M_NEXT_LEN,x
  sta M_LEFT,x
  lda #0
  sta M_NEXT_LEN,x
  lda M_NEXT_CONTROL,x
  sta M_CONTROL,x
  cpx #4
  bne voice
  sta M_DRUM_TRIG
  lda D_PRIME1_LEN
  beq drumdone
  sta M_NEXT_LEN,x
  lda D_PRIME1_CTRL
  sta M_NEXT_CONTROL,x
  lda D_PRIME2_LEN
  sta D_PRIME1_LEN
  lda D_PRIME2_CTRL
  sta D_PRIME1_CTRL
  lda #0
  sta D_PRIME2_LEN
drumdone:
  rts
voice: lda M_NEXT_LOW,x
  sta M_TIMERLO,x
  lda M_NEXT_HIGH,x
  and #7
  sta M_TIMERHI,x
  cpx #2
  bne dirty
  lda M_NEXT_HIGH,x
  bpl dirty
  lda #1
  sta M_TRI_NEW
dirty: lda M_DIRTY
  ora bits,x
  sta M_DIRTY
  cpx #0
  beq prime0
  cpx #2
  bne done
  ldy #1
  bne prime
prime0: ldy #0
prime: lda M_PRIME_LEN,y
  beq done
  sta M_NEXT_LEN,x
  lda #0
  sta M_PRIME_LEN,y
  lda M_PRIME_CONTROL,y
  sta M_NEXT_CONTROL,x
  lda M_PRIME_LOW,y
  sta M_NEXT_LOW,x
  lda M_PRIME_HIGH,y
  sta M_NEXT_HIGH,x
done:
  rts
bits: .byte 1 2 4 8
END-CODE
CODE M_ADVANCE_ONE
  dec M_LEFT,x
  bne done
  lda M_NEXT_LEN,x
  bne ready
  jsr M_FETCH
ready: jmp M_INSTALL
done: rts
END-CODE
CODE M_ADVANCE
  ldx #0
row: dec M_LEFT,x
  bne next
  lda M_NEXT_LEN,x
  bne install
  jsr M_FETCH
install: jsr M_INSTALL
next:
  inx
  cpx M_ROW_END
  bcc row
  rts
END-CODE
CODE M_PREFETCH \ One voice per tick, plus the independent drum event row.
  lda M_NEXT_LEN
  beq scanall
  lda M_NEXT_LEN+1
  beq scanall
  lda M_NEXT_LEN+2
  beq scanall
  lda M_NEXT_LEN+3
  bne drums
scanall:
  ldx M_ROTATE
  ldy #4
  lda #$FF
  sta M_TMP
  sta M_PREFETCH_END
find: lda M_NEXT_LEN,x
  bne next
  lda M_LEFT,x
  cmp M_TMP
  bcs next
  sta M_TMP
  stx M_PREFETCH_END
  cmp #1
  beq fetch
next: inx
  cpx #4
  bcc scan
  ldx #0
scan: dey
  bne find
fetch: ldx M_PREFETCH_END
  cpx #4
  bcs drums
  jsr M_FETCH
  inx
  txa
  and #3
  sta M_ROTATE
drums:
  lda M_DRUMS
  beq done
  ldx #4
  lda M_NEXT_LEN,x
  bne done
  jsr M_FETCH
done: rts
END-CODE
CODE M_PRIME \ Main: first two voices have an extra upcoming run ready at start.
  sty M_TMP
  lda M_NEXT_LEN,x
  pha
  lda M_NEXT_CONTROL,x
  pha
  lda M_NEXT_LOW,x
  pha
  lda M_NEXT_HIGH,x
  pha
  jsr M_FETCH
  ldy M_TMP
  lda M_NEXT_LEN,x
  sta M_PRIME_LEN,y
  lda M_NEXT_CONTROL,x
  sta M_PRIME_CONTROL,y
  lda M_NEXT_LOW,x
  sta M_PRIME_LOW,y
  lda M_NEXT_HIGH,x
  sta M_PRIME_HIGH,y
  pla
  sta M_NEXT_HIGH,x
  pla
  sta M_NEXT_LOW,x
  pla
  sta M_NEXT_CONTROL,x
  pla
  sta M_NEXT_LEN,x
  rts
END-CODE
CODE MUSIC_START ( bank -- )
  lda 1,x
  bne drop
  lda 0,x
  beq drop
  cmp #$80
  bcs drop
  ora #$80
  pha
  lda #0
  sta M_PLAY
  sta M_PAUSE
  sta M_FADE_REQ
  sta M_FADE_STEP
  sta M_ATTEN
  sta M_ROTATE
  sta M_PRIME_LEN
  sta M_PRIME_LEN+1
  sta D_PRIME1_LEN
  sta D_PRIME2_LEN
  lda #1
  sta M_INIT_BUSY
  pla
  sta M_BANK
  stx M_INIT_X
  lda SOUND_BANK_SHADOW
  pha
  lda M_BANK
  sta SOUND_BANK_SHADOW
  sta $5116
  lda $C000
  cmp #$53
  bne invalid
  lda $C001
  and #$80
  sta M_DRUMS
  lda $C001
  and #$7F
  sta M_DAC
  ldx #0
  ldy #6
header: lda $C000,y
  sta M_PTRLO,x
  iny
  lda $C000,y
  clc
  adc #$C0
  sta M_PTRHI,x
  iny
  lda $C000,y
  sta M_LOOPLO,x
  iny
  lda $C000,y
  clc
  adc #$C0
  sta M_LOOPHI,x
  iny
  lda $C000,y
  sta M_ENDLO,x
  iny
  lda $C000,y
  clc
  adc #$C0
  sta M_ENDHI,x
  iny
  inx
  cpx #4
  bcc header
  lda M_DRUMS
  beq prepare
  cpx #5
  bcc header
prepare: stx M_ROW_END
  ldx #0
first: jsr M_FETCH
  jsr M_INSTALL
  jsr M_FETCH
  inx
  cpx M_ROW_END
  bcc first
  ldx #0
  ldy #0
  jsr M_PRIME
  ldx #2
  ldy #1
  jsr M_PRIME
  lda M_DRUMS
  beq publish
  ldx #4
  lda M_NEXT_LEN,x
  pha
  lda M_NEXT_CONTROL,x
  pha
  jsr M_FETCH
  lda M_NEXT_LEN,x
  sta D_PRIME1_LEN
  lda M_NEXT_CONTROL,x
  sta D_PRIME1_CTRL
  jsr M_FETCH
  lda M_NEXT_LEN,x
  sta D_PRIME2_LEN
  lda M_NEXT_CONTROL,x
  sta D_PRIME2_CTRL
  pla
  sta M_NEXT_CONTROL,x
  pla
  sta M_NEXT_LEN,x
publish:
  lda #$FF
  sta M_HIGH
  sta M_HIGH+1
  sta M_HIGH+2
  sta M_HIGH+3
  lda #15
  sta M_DIRTY
  lda #1
  sta M_STARTING
  sta M_PLAY
invalid: pla
  sta SOUND_BANK_SHADOW
  sta $5116
  lda #0
  sta M_INIT_BUSY
  ldx M_INIT_X
drop: inx
  inx
  rts
END-CODE
CODE M_FADE_CTRL \ A = packed pulse control, attenuation may reduce volume.
  ldx M_ATTEN
  beq done
  pha
  and #15
  sec
  sbc M_ATTEN
  beq mute
  bcc mute
  sta M_VOL
  pla
  and #$F0
  ora M_VOL
  rts
mute: pla
  lda #$30
done: rts
END-CODE
CODE M_PLAY_VOICES
  lda M_DIRTY
  and #1
  beq m2
  lda M_CONTROL
  jsr M_FADE_CTRL
  cmp M_CTRL
  beq ctrl1
  sta M_CTRL
  sta $5000
ctrl1: and #15
  beq m2
  lda M_TIMERLO
  cmp M_LOW
  beq low1
  sta M_LOW
  sta $5002
low1: lda M_TIMERHI
  cmp M_HIGH
  beq m2
  sta M_HIGH
  ora #8
  sta $5003
m2: lda M_STARTING
  cmp #1
  beq tri
  lda M_DIRTY
  and #2
  beq tri
  lda M_CONTROL+1
  jsr M_FADE_CTRL
  cmp M_CTRL+1
  beq ctrl2
  sta M_CTRL+1
  sta $5004
ctrl2: and #15
  beq tri
  lda M_TIMERLO+1
  cmp M_LOW+1
  beq low2
  sta M_LOW+1
  sta $5006
low2: lda M_TIMERHI+1
  cmp M_HIGH+1
  beq tri
  sta M_HIGH+1
  ora #8
  sta $5007
tri: lda M_DIRTY
  and #4
  beq p2
  lda M_CONTROL+2
  and #15
  sec
  sbc M_ATTEN
  beq trioff
  bcc trioff
  lda #$FF
  cmp M_CTRL+2
  beq trilow
  sta M_CTRL+2
  sta $4008
  lda #1
  sta M_TRI_NEW
trilow: lda M_TIMERLO+2
  cmp M_LOW+2
  beq trihi
  sta M_LOW+2
  sta $400A
trihi: lda M_TRI_NEW
  bne high
  lda M_TIMERHI+2
  cmp M_HIGH+2
  beq p2
high: lda M_TIMERHI+2
  sta M_HIGH+2
  ora #8
  sta $400B
  bne p2
trioff: lda #$80
  cmp M_CTRL+2
  beq p2
  sta M_CTRL+2
  sta $4008
p2: lda M_STARTING
  cmp #1
  beq delayed
  lda M_DIRTY
  and #8
  beq finish
  lda M_CONTROL+3
  jsr M_FADE_CTRL
  cmp M_CTRL+3
  beq ctrl4
  sta M_CTRL+3
  sta $4004
ctrl4: and #15
  beq finish
  lda M_TIMERLO+3
  cmp M_LOW+3
  beq low4
  sta M_LOW+3
  sta $4006
low4: lda M_TIMERHI+3
  cmp M_HIGH+3
  beq finish
  sta M_HIGH+3
  ora #8
  sta $4007
finish: lda #0
  sta M_DIRTY
  rts
delayed: lda M_DIRTY
  and #10
  sta M_DIRTY
  rts
END-CODE
CODE D_WRITE_CTRL
  lda DCONTROL
  and #15
  sec
  sbc M_ATTEN
  bcs level
  lda #0
level: ora #$30
  sta $400C
  rts
END-CODE
CODE D_WRITE
  lda M_ATTEN
  bne reduce
  lda DCONTROL
  sta $400C
  bne period
reduce:
  jsr D_WRITE_CTRL
period:
  lda DPERIOD
  sta $400E
  sta $400F
  rts
END-CODE
CODE D_MUTE
  lda DACTIVE
  beq done
  lda #0
  sta DACTIVE
  lda SNOISE_BUSY
  bne done
  lda #$30
  sta $400C
done: rts
END-CODE
CODE D_STEP
  ldx DPTR
  lda patterns,x
  beq finish
  sta DLEFT
  inx
  lda patterns,x
  ora #$30
  sta DCONTROL
  inx
  lda patterns,x
  sta DPERIOD
  inx
  stx DPTR
  lda #1
  sta DACTIVE
  jmp D_WRITE
finish: jmp D_MUTE
patterns:
  .byte 2 12 12  2 8 14  2 4 15  0
  .byte 1 15 4  2 10 6  2 5 8  2 2 10  0
  .byte 1 8 2  2 4 3  1 2 4  0
  .byte 1 9 4  2 6 6  2 3 8  2 1 10  0
END-CODE
CODE D_TICK
  lda SNOISE_BUSY
  bne drop
  lda M_DRUM_TRIG
  beq playing
  tax
  lda #0
  sta M_DRUM_TRIG
  cpx #5
  bcs done
  lda starts,x
  sta DPTR
  jmp D_STEP
playing: lda DACTIVE
  beq done
  dec DLEFT
  beq step
  lda SNOISE_TOUCHED
  bne again
  lda D_FADE
  bne fade
done: rts
step: jmp D_STEP
again: jmp D_WRITE
fade: jmp D_WRITE_CTRL
drop: lda #0
  sta DACTIVE
  sta M_DRUM_TRIG
  rts
starts: .byte 0 0 10 23 33
END-CODE
CODE M_MUTE
  lda #$30
  cmp M_CTRL
  beq m2
  sta M_CTRL
  sta $5000
m2: cmp M_CTRL+1
  beq p2
  sta M_CTRL+1
  sta $5004
p2: cmp M_CTRL+3
  beq tri
  sta M_CTRL+3
  sta $4004
tri: lda #$80
  cmp M_CTRL+2
  beq done
  sta M_CTRL+2
  sta $4008
done: lda #0
  sta M_AUDIBLE
  lda #15
  sta M_DIRTY
  jmp D_MUTE
END-CODE
CODE MUSIC_TICK \ NMI only; first frame starts voices 0 and 2, then 1 and 3.
  lda M_PLAY
  beq silent
  lda M_PAUSE
  bne silent
  jsr M_FADE_TICK
  lda M_BANK
  sta $5116
  lda M_STARTING
  cmp #1
  bne advance
  lda M_AUDIBLE
  beq fresh
  jsr M_MUTE
fresh:
  lda M_DAC
  sta $4011
  lda #1
  sta M_TRI_NEW
  lda M_DRUMS
  beq prefetch
  lda M_CONTROL+4
  sta M_DRUM_TRIG
  jmp prefetch
advance: lda #0
  sta M_TRI_NEW
  sta M_DRUM_TRIG
  lda M_STARTING
  cmp #2
  bne all
  ldx #0
  jsr M_ADVANCE_ONE
  ldx #2
  jsr M_ADVANCE_ONE
  lda M_DRUMS
  beq prefetch
  ldx #4
  jsr M_ADVANCE_ONE
  jmp prefetch
all: lda #4
  ldy M_DRUMS
  beq endrow
  lda #5
endrow: sta M_ROW_END
  jsr M_ADVANCE
prefetch: jsr M_PREFETCH
  jsr M_PLAY_VOICES
  jsr D_TICK
  lda SOUND_BANK_SHADOW
  sta $5116
  lda #1
  sta M_AUDIBLE
  lda M_STARTING
  beq done
  cmp #1
  bne started
  inc M_STARTING
  rts
started: lda #0
  sta M_STARTING
done: rts
silent: lda M_AUDIBLE
  beq done
  jmp M_MUTE
END-CODE
CODE SOUND_TICK \ Caller saves A/X/Y. MP is also used by main's song start.
  lda M_INIT_BUSY
  beq regular
  lda MP
  pha
  lda MP+1
  pha
  jsr SFX_TICK
  jsr MUSIC_TICK
  pla
  sta MP+1
  pla
  sta MP
  rts
regular: jsr SFX_TICK
  jmp MUSIC_TICK
END-CODE
DECIMAL
