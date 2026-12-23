\ Standalone harness only. Production calls the bank-80 native entry table.
HEX
60F0 CONSTANT FR_TEST_CMD
60F1 CONSTANT FR_TEST_ARG
60F2 CONSTANT FR_TEST_RESULT
60F3 CONSTANT FR_TEST_DONE
60F4 CONSTANT FR_TEST_AUDIO
60F5 CONSTANT FR_TEST_NOTE
60F6 CONSTANT FR_TEST_BEAT
60F7 CONSTANT FR_TEST_VM_RESULT
CODE FR_TEST_MAP
  lda #$D0
  sta $5116
  rts
END-CODE
CODE FR_TEST_MUSIC
  lda FR_MUSIC_CUE
  beq tick
  pha
  lda #0
  sta FR_MUSIC_CUE
  sta FR_TEST_NOTE
  sta FR_TEST_BEAT
  pla
  cmp #3
  bcc start
  lda #0
  sta FR_TEST_AUDIO
  sta $4015
  rts
start: sta FR_TEST_AUDIO
  lda #1
  sta $4015
  lda #$BF
  sta $4000
  lda #0
  sta $4001
tick: lda FR_TEST_AUDIO
  beq done
  lda FR_TEST_BEAT
  beq note
  dec FR_TEST_BEAT
  rts
note: lda #11
  sta FR_TEST_BEAT
  lda FR_TEST_AUDIO
  sec
  sbc #1
  asl a
  asl a
  clc
  adc FR_TEST_NOTE
  tay
  lda low,y
  sta $4002
  lda high,y
  sta $4003
  inc FR_TEST_NOTE
  lda FR_TEST_NOTE
  and #3
  sta FR_TEST_NOTE
done: rts
low: .byte $AB $52 $1C $52 $7B $C8 $E2 $7B
high: .byte 9 9 9 9 9 8 8 9
END-CODE
CODE FR_TEST_LOOP
  lda #$D0
  sta $5116
  lda #0
  sta FR_PAD
  sta FR_EDGE
  sta FR_TEST_CMD
  sta FR_TEST_DONE
  sta FR_MODE
  sta FR_TEST_AUDIO
  sta FR_MUSIC_CUE
  jsr FR_LOAD
loop: lda FR_TEST_CMD
  beq pad
  cmp #1
  beq load
  cmp #2
  beq text
  cmp #3
  beq number
  cmp #4
  beq begin
  cmp #5
  beq restore
  cmp #6
  beq save
  cmp #7
  beq stats
  cmp #8
  beq score
  cmp #9
  beq forthbegin
  cmp #10
  beq forthtick
  cmp #11
  beq forthrestore
  cmp #12
  beq forthstats
  cmp #13
  beq forthscore
  clc
  bcc result
load: lda #0
  sta FR_MODE
  lda FR_TEST_ARG
  jsr FR_LOAD
  jmp result
text: lda FR_TEST_ARG
  jsr FR_TEXT_FIELD
  jmp result
number: lda FR_TEST_ARG
  jsr FR_NUMBER_FIELD
  jmp result
begin: lda FR_TEST_ARG
  jsr FR_BEGIN
  jmp result
restore: jsr FR_NV_LOAD
  jmp result
save: jsr FR_NV_SAVE
  jmp result
stats: jsr FR_ADD_STATS
  jmp result
score: jsr FR_INSERT_SCORE
  jmp result
forthbegin: ldx #$7E
  lda FR_TEST_ARG
  sta 0,x
  lda #0
  sta 1,x
  jsr FR_FORTH_BEGIN
  jmp forthflag
forthtick: ldx #$80
  jsr FR_FORTH_TICK
  jmp forthflag
forthrestore: ldx #$80
  jsr FR_FORTH_RESTORE
  jmp forthflag
forthstats: ldx #$80
  jsr FR_FORTH_STATS
  cpx #$80
  beq forthok
  bne forthbad
forthscore: ldx #$80
  jsr FR_FORTH_SCORE
forthflag: cpx #$7E
  bne forthbad
  lda 0,x
  sta FR_TEST_RESULT
  jmp finished
forthok: sec
  bcs result
forthbad: clc
result: lda #0
  rol a
  sta FR_TEST_RESULT
finished: lda #0
  sta FR_TEST_CMD
  inc FR_TEST_DONE
  jmp loop
pad: lda FR_MODE
  beq viewer
  jsr FR_TICK
  jsr FR_TEST_MUSIC
  jmp loop
viewer: jsr FR_VIEW_TICK
  jmp loop
END-CODE
: MAIN
  COLD FR_TEST_MAP DFCA EXECUTE FR_TEST_VM_RESULT ! FR_TEST_LOOP ;
DECIMAL
