\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-status.fth: what the status bar has to show anew, one number a step. In bank 21.
HEX
CODE SAY_CHANGES \ one a step, for the NMI
  lda HUDLEN
  beq free
  rts
free: lda TALKPOS
  beq bar
  jmp TALK_WRITE
bar: lda PAUSED       \ 8: the page of pause.fth, the bar stays
  and #1
  cmp SHOWNPAUSE
  beq mode
  sta SHOWNPAUSE
  tay
  beq p0
  ldy #6
p0: stx GSAVE
  ldx #0
l: lda words,y
  sta HUDBUF,x
  iny
  inx
  cpx #6
  bcc l
  ldx GSAVE
  lda #$20
  sta HUDBUF+7
  ldy SHOWNPAUSE
  bne p1
  lda HLEVEL
  cmp #10
  bcc p2
  sbc #10
  ora #$30
  sta HUDBUF+7
  lda #1
p2: ora #$30
p1: sta HUDBUF+6
  lda #$57
  sta HUDAT
  ldy #8
  jmp go
mode: ldy SHOWNMODE    \ > above the bombs or the ropes, if B throws them
  cpy IG_MODE
  beq life
  cpy #0
  beq newone
  lda #0               \ first the old one goes
  sta SHOWNMODE
  lda #$20
  bne letter
newone: ldy IG_MODE
  sty SHOWNMODE
  lda #$3E
letter: sta HUDBUF
  lda marks-1,y
  sta HUDAT
  ldy #1
  jmp go
marks: .byte $28 $2C
life: lda H_HP+1
  asl a
  lda #0
  bcs none
  lda H_HP
none: cmp SHOWNHP
  beq bomb
  sta SHOWNHP
  ldy #$44
  bne two
bomb: lda BOMBS
  cmp SHOWNBOMBS
  beq rope
  sta SHOWNBOMBS
  ldy #$48
  bne two
rope: lda ROPES
  cmp SHOWNROPES
  beq cash
  sta SHOWNROPES
  ldy #$4C
two: sta N0
  lda #0
  sta N0+1
  sta N0+2
  lda #2
number: sta NWIDTH     \ this many cells from Y on
  sty HUDAT
  stx GSAVE
  ldy #0
  jsr DIGITS
  ldx GSAVE
pad: cpy NWIDTH
  bcs go
  lda #$20
  sta HUDBUF,y
  iny
  bne pad
go: lda #$20
  sta HUDAT+1
  sty HUDLEN
  rts
cash: ldy #2
c: lda MONEY,y
  cmp SHOWNMONEY,y
  bne new
  dey
  bpl c
  lda H_GEAR_LO
  cmp HUD_KEYS
  bne extras
  lda H_GEAR_HI
  and #15
  cmp HUD_KEYS+1
  bne extras
  lda HUD_RELICS
  cmp HUD_KEYS+2
  bne extras
  lda SHOWNPAUSE
  bne extras
  lda HELD+1
  bpl extras
  lda HUD_KEYS+3
  ora HUD_ROLL_N
  ora IG_COLLECT_COUNTER
  ora HUD_AMOUNT
  ora HUD_AMOUNT+1
  ora HUD_AMOUNT+2
  beq done
extras: jmp TALK_WRITE
done: rts
new: ldy #2
m: lda MONEY,y
  sta SHOWNMONEY,y
  sta N0,y
  dey
  bpl m
  ldy #$50
  lda #6
  bne number
words: .byte 'L' 'E' 'V' 'E' 'L' 32 'P' 'A' 'U' 'S' 'E' 'D'
END-CODE
DECIMAL
