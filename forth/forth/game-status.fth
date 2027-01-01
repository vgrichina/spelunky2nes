\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-status.fth: what the status bar has to show anew, one number a step. In bank 21.
HEX
HUD_KEYS 1 + CONSTANT HUD_KEYS1
HUD_KEYS 2 + CONSTANT HUD_KEYS2
HUD_KEYS 3 + CONSTANT HUD_KEYS3
HUD_AMOUNT 1 + CONSTANT HUD_AMOUNT1
HUD_AMOUNT 2 + CONSTANT HUD_AMOUNT2
CODE HUD_GO \ the NMI may write Y letters at HUDAT
  lda #$20
  sta HUDAT+1
  sty HUDLEN
  rts
END-CODE
CODE HUD_WORD \ LEVEL and its number, or PAUSED
  ldy SHOWNPAUSE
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
  jmp HUD_GO
words: .byte 'L' 'E' 'V' 'E' 'L' 32 'P' 'A' 'U' 'S' 'E' 'D'
END-CODE
CODE HUD_MARK \ A = letter, Y = 1 above the bombs, 2 above the ropes
  sta HUDBUF
  lda marks-1,y
  sta HUDAT
  ldy #1
  jmp HUD_GO
marks: .byte $28 $2C
END-CODE
CODE HUD_NUMBER \ N0 in A cells from Y on
  sta NWIDTH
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
go: jmp HUD_GO
END-CODE
CODE HUD_TWO \ A = number, Y = place
  sta N0
  lda #0
  sta N0+1
  sta N0+2
  lda #2
  jmp HUD_NUMBER
END-CODE
CODE HIS_LIFE \ A = it, never below 0
  lda H_HP+1
  asl a
  lda #0
  bcs none
  lda H_HP
none: rts
END-CODE
CODE MONEY_NEW \ carry set: it has changed, and is written
  ldy #2
c: lda MONEY,y
  cmp SHOWNMONEY,y
  bne new
  dey
  bpl c
  clc
  rts
new: ldy #2
m: lda MONEY,y
  sta SHOWNMONEY,y
  sta N0,y
  dey
  bpl m
  ldy #$50
  lda #6
  jsr HUD_NUMBER
  sec
  rts
END-CODE
CODE SAY_CHANGES \ one a step, for the NMI
  .fast BAR-SAYS bar.fth rts   \ the rule: forth/stitch/bar.fth
END-CODE
DECIMAL
