\ Four voices; three forward-only rows each (pitch, volume, bend).
\ Row state in 0680..06E3. Period table at D000 in effect bank 4.
HEX
8D CONSTANT MP
8F CONSTANT MZ
680 CONSTANT M_PTRLO
68C CONSTANT M_PTRHI
698 CONSTANT M_LOOPLO
6A4 CONSTANT M_LOOPHI
6B0 CONSTANT M_FRAMES
6B2 CONSTANT M_LOOP_FRAMES
6B4 CONSTANT M_LOOP_VALUE
6C0 CONSTANT M_LOOP_LEFT
6CC CONSTANT M_LEFT
6D8 CONSTANT M_VALUE
6E4 CONSTANT M_HIGH
6E8 CONSTANT M_BANK
6E9 CONSTANT M_PLAY
6EA CONSTANT M_PAUSE
6EB CONSTANT M_AUDIBLE
6EC CONSTANT M_DAC
6ED CONSTANT M_STARTING
6EE CONSTANT M_FADE_REQ
6EF CONSTANT M_FADE_STEP
6F0 CONSTANT M_FADE_LEFT
6F1 CONSTANT M_ATTEN
6F2 CONSTANT M_TRI_ON
6F3 CONSTANT M_TRI_NEW
6F4 CONSTANT M_LO
6F5 CONSTANT M_VOL
6F6 CONSTANT M_LOW_TIMER
6F7 CONSTANT M_VOICE
6F9 CONSTANT M_INIT_X
6FA CONSTANT M_HIGH_TIMER
6FB CONSTANT M_DIRTY
6FC CONSTANT M_CACHE_LO

CODE MUSIC_INIT ( -- )
  lda #0
  sta M_PLAY
  sta M_PAUSE
  sta M_AUDIBLE
  sta M_STARTING
  sta M_FADE_REQ
  sta M_FADE_STEP
  sta M_ATTEN
  sta M_TRI_ON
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
  lda #$FF             \ zero cancels fade and restores level
set: sta M_FADE_REQ
drop: inx
  inx
  rts
END-CODE
CODE M_FADE_TICK
  lda M_FADE_REQ
  beq running
  ldx #0
  stx M_FADE_REQ
  stx M_ATTEN
  cmp #$FF
  bne begin
  stx M_FADE_STEP
  rts
begin: sta M_FADE_STEP
  sta M_FADE_LEFT
  rts
running: lda M_FADE_STEP
  beq done
  lda M_ATTEN
  cmp #15
  bcs done
  dec M_FADE_LEFT
  bne done
  inc M_ATTEN
  lda M_FADE_STEP
  sta M_FADE_LEFT
done: rts
END-CODE
CODE M_ROWS
  lda M_FRAMES
  ora M_FRAMES+1
  bne count
  \ All twelve rows have a run at the loop frame. Restore the predecoded
  \ first loop state instead of parsing twelve run headers in this NMI.
  lda M_LOOP_FRAMES
  sta M_FRAMES
  lda M_LOOP_FRAMES+1
  sta M_FRAMES+1
  lda M_FRAMES
  bne looplow
  dec M_FRAMES+1
looplow: dec M_FRAMES
  ldx #11
again: lda M_LOOPLO,x
  sta M_PTRLO,x
  lda M_LOOPHI,x
  sta M_PTRHI,x
  lda M_LOOP_VALUE,x
  sta M_VALUE,x
  lda M_LOOP_LEFT,x
  sta M_LEFT,x
  dex
  bpl again
  lda #15
  sta M_DIRTY
  lda #1
  sta M_TRI_NEW
  rts
count: lda M_FRAMES
  bne low
  dec M_FRAMES+1
low: dec M_FRAMES
  ldx #0
row: dec M_LEFT,x
  bne next
  lda M_PTRLO,x
  sta MP
  lda M_PTRHI,x
  sta MP+1
  ldy #0
  lda (MP),y
  ldy kinds,x
  beq pitch
  dey
  beq volume
  sta M_VALUE,x
  tay
  lda bruns,y
  bne one
volume: sta M_VALUE,x
  tay
  lda vruns,y
one: sta M_LEFT,x
  lda #1
  bne advance
pitch: sta M_LEFT,x
  ldy #1
  lda (MP),y
  sta M_VALUE,x
  cpx #6
  bne two
  sty M_TRI_NEW
two: lda #2
advance: clc
  adc MP
  sta M_PTRLO,x
  lda MP+1
  adc #0
  sta M_PTRHI,x
  lda M_DIRTY
  ora rowbits,x
  sta M_DIRTY
next: inx
  cpx #12
  bcc row
  rts
kinds: .byte 0 1 2 0 1 2 0 1 2 0 1 2
rowbits: .byte 1 0 1 2 0 2 4 0 4 8 0 8
vruns:
  .rep 16
  .byte 1
  .end
  .rep 16
  .byte 2
  .end
  .rep 16
  .byte 3
  .end
  .rep 16
  .byte 4
  .end
  .rep 16
  .byte 5
  .end
  .rep 16
  .byte 6
  .end
  .rep 16
  .byte 8
  .end
  .rep 16
  .byte 10
  .end
  .rep 16
  .byte 12
  .end
  .rep 16
  .byte 16
  .end
  .rep 16
  .byte 20
  .end
  .rep 16
  .byte 24
  .end
  .rep 16
  .byte 32
  .end
  .rep 16
  .byte 48
  .end
  .rep 16
  .byte 64
  .end
  .rep 16
  .byte 128
  .end
bruns:
  .rep 32
  .byte 1
  .end
  .rep 32
  .byte 2
  .end
  .rep 32
  .byte 3
  .end
  .rep 32
  .byte 4
  .end
  .rep 32
  .byte 8
  .end
  .rep 32
  .byte 16
  .end
  .rep 32
  .byte 48
  .end
  .rep 32
  .byte 128
  .end
END-CODE
CODE M_HEADER \ Main, song bank mapped; Y=6 for start, 8 for loop offsets.
  ldx #0
row: lda $C000,y
  sta M_PTRLO,x
  iny
  lda $C000,y
  clc
  adc #$C0
  sta M_PTRHI,x
  tya
  clc
  adc #5
  tay
  lda #1
  sta M_LEFT,x
  inx
  cpx #12
  bcc row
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
  sta M_PLAY          \ Stop NMI reader before changing row state.
  sta M_PAUSE
  sta M_FADE_REQ
  sta M_FADE_STEP
  sta M_ATTEN
  sta M_TRI_ON
  pla
  sta M_BANK
  stx M_INIT_X
  lda SOUND_BANK_SHADOW
  pha
  lda M_BANK
  sta SOUND_BANK_SHADOW
  sta $5116
  lda $C000
  sta M_LO
  lda $C001
  sta M_DAC
  lda $C002
  sec
  sbc $C004
  sta M_LOOP_FRAMES
  sta M_FRAMES
  lda $C003
  sbc $C005
  sta M_LOOP_FRAMES+1
  sta M_FRAMES+1
  ldy #8
  jsr M_HEADER
  jsr M_ROWS          \ Predecode the first frame at the loop.
  ldx #11
save: lda M_PTRLO,x
  sta M_LOOPLO,x
  lda M_PTRHI,x
  sta M_LOOPHI,x
  lda M_VALUE,x
  sta M_LOOP_VALUE,x
  lda M_LEFT,x
  sta M_LOOP_LEFT,x
  dex
  bpl save
  lda $C002
  sta M_FRAMES
  lda $C003
  sta M_FRAMES+1
  ldy #6
  jsr M_HEADER
  jsr M_ROWS          \ First frame is prepared outside NMI as well.
  lda #$FF
  sta M_HIGH
  sta M_HIGH+1
  sta M_HIGH+2
  sta M_HIGH+3
  lda #15
  sta M_DIRTY
  pla
  sta SOUND_BANK_SHADOW
  sta $5116
  ldx M_INIT_X
  lda #1
  sta M_STARTING
  sta M_PLAY          \ Publish prepared state with one byte store.
drop: inx
  inx
  rts
END-CODE
CODE M_PREP \ X = first row of voice, Y = voice. A = control; carry = sounding.
  sty M_VOICE
  lda M_VALUE+1,x
  and #15
  sec
  sbc M_ATTEN
  beq quiet
  bcc quiet
  sta M_VOL
  lda M_VALUE,x
  and #63
  cmp #63
  beq quiet
  sta MZ
  ldy M_VOICE
  lda M_DIRTY
  and voicebits,y
  beq cached
  lda M_DIRTY
  and invbits,y
  sta M_DIRTY
  lda MZ
  \ Table at D000 contains two bytes per 1/16 semitone, from MIDI 16.
  \ Address = D000 + (lo + pitch - 17) * 32 + bend * 2.
  clc
  adc M_LO
  sec
  sbc #17
  bcc bottom
  tay
  lda addrlo,y
  sta MP
  lda addrhi,y
  sta MP+1
  lda M_VALUE+2,x
  and #31
  asl a
  clc
  adc MP
  sta MP
  bcc octave
  inc MP+1
  bne octave
bottom: lda #0
  sta MP
  lda #$D0
  sta MP+1
octave: ldy M_VOICE
  cpy #2
  bne lookup
  lda MP
  clc
  adc #$80
  sta MP
  lda MP+1
  adc #1
  sta MP+1
lookup: ldy #0
  lda (MP),y
  sta M_LOW_TIMER
  iny
  lda (MP),y
  sta M_HIGH_TIMER
  ldy M_VOICE
  lda M_LOW_TIMER
  sta M_CACHE_LO,y
  jmp control
cached: lda M_CACHE_LO,y
  sta M_LOW_TIMER
  lda M_HIGH,y
  sta M_HIGH_TIMER
control: lda M_VOICE
  cmp #2
  beq triangle
  lda M_VALUE,x
  and #$C0
  ora #$30
  ora M_VOL
  sec
  rts
triangle: lda #$FF
  sec
  rts
quiet: ldy M_VOICE
  cpy #2
  beq tq
  lda #$30
  clc
  rts
tq: lda #$80
  clc
  rts
voicebits: .byte 1 2 4 8
invbits: .byte $FE $FD $FB $F7
addrlo:
  .rep 16
  .byte 0 32 64 96 128 160 192 224
  .end
addrhi:
  .rep 16
  .byte $D0+I $D0+I $D0+I $D0+I $D0+I $D0+I $D0+I $D0+I
  .end
END-CODE
CODE M_PLAY_VOICES
  ldx #0
  ldy #0
  jsr M_PREP
  sta $5000
  bcc m2
  lda M_LOW_TIMER
  sta $5002
  lda M_HIGH_TIMER
  cmp M_HIGH
  beq m2
  sta M_HIGH
  ora #8
  sta $5003
m2: ldx #3
  ldy #1
  jsr M_PREP
  sta $5004
  bcc tri
  lda M_LOW_TIMER
  sta $5006
  lda M_HIGH_TIMER
  cmp M_HIGH+1
  beq tri
  sta M_HIGH+1
  ora #8
  sta $5007
tri: ldx #6
  ldy #2
  jsr M_PREP
  sta $4008
  bcc off
  lda M_LOW_TIMER
  sta $400A
  lda M_TRI_NEW
  bne high
  lda M_TRI_ON
  beq high
  lda M_HIGH_TIMER
  cmp M_HIGH+2
  beq p2
high: lda M_HIGH_TIMER
  sta M_HIGH+2
  ora #8
  sta $400B
  lda #1
  sta M_TRI_ON
  bne p2
off: lda #0
  sta M_TRI_ON
p2: ldx #9
  ldy #3
  jsr M_PREP
  sta $4004
  bcc done
  lda M_LOW_TIMER
  sta $4006
  lda M_HIGH_TIMER
  cmp M_HIGH+3
  beq done
  sta M_HIGH+3
  ora #8
  sta $4007
done: rts
END-CODE
CODE M_MUTE
  lda #$30
  sta $5000
  sta $5004
  lda #$80
  sta $4008
  lda #$30
  sta $4004
  lda #0
  sta M_TRI_ON
  sta M_AUDIBLE
  rts
END-CODE
CODE MUSIC_TICK \ NMI only; bank shadow belongs to main thread.
  lda M_PLAY
  beq silent
  lda M_PAUSE
  bne silent
  lda M_STARTING
  beq play
  lda M_DAC
  sta $4011
  lda #0
  sta M_STARTING
  jsr M_FADE_TICK
  jmp render
play: jsr M_FADE_TICK
  lda M_BANK
  sta $5116
  lda #0
  sta M_TRI_NEW
  jsr M_ROWS
render: lda #EFFECT_BANK
  sta $5116
  jsr M_PLAY_VOICES
  lda SOUND_BANK_SHADOW
  sta $5116
  lda #1
  sta M_AUDIBLE
  rts
silent: lda M_AUDIBLE
  beq done
  jmp M_MUTE
done: rts
END-CODE
CODE SOUND_TICK \ called once a frame by NMI, A/X/Y saved by caller
  jsr SFX_TICK
  jmp MUSIC_TICK
END-CODE
DECIMAL
