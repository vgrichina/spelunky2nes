\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-mobs.fth: the creatures' place in a step, their pictures and sounds. In bank 21. Their rules: mobs.fth in bank 15.
\ The tables C_ come from build/art/mines/creature-states.json, by compiler/game-bank.js:
\ 1 snake lies, 2 snake creeps, 3 bat hangs, 4 bat to the left, 5 bat to the right, 6 spider hangs, 7 spider turns over, 8 spider.
HEX HIDE
E0 CONSTANT T_SPIDER   \ MT_SPIDER of mobs.fth
OANIM CONSTANT CPIC    \ picture list 1-8, 0 none yet; mobs.fth does not use these four fields
OYF CONSTANT CAT       \ place in it
OTIMERH CONSTANT CWAIT \ steps until the next
CODE ONLY-CREATURES \ after POOL-INIT: all other things of the list count as made already. Items: take their marks away
  lda #<THINGS
  sta PTR
  lda #>THINGS
  sta PTR+1
  stx XSAVE
  ldx #0
l: ldy #0
  lda (PTR),y
  beq end
  cmp #T_SNAKE
  beq next
  cmp #T_BAT
  beq next
  cmp #T_HANG
  beq next
  lda #1
  sta CREATED,x
next: lda PTR
  clc
  adc #4
  sta PTR
  bcc n
  inc PTR+1
n: inx
  cpx #160
  bcc l
end: ldx XSAVE
  rts
END-CODE
CODE BEFORE-CREATURES
  lda #0
  sta OLDNOISE
  lda H_HP
  sta MOBHP
  lda H_VY+1
  sta MOBVY
  lda GRIDMOVED
  beq no
  sta MDIRTY
no: rts
END-CODE
CODE AFTER-CREATURES \ hurt, or jumped on one: he then flies up with speed 6
  ldy #9
  lda H_HP
  cmp MOBHP
  bne say
  dey
  lda H_VY+1
  bpl no
  cmp #$FC
  bcs no
  cmp MOBVY
  beq no
say: sty OLDNOISE
no: rts
END-CODE
CODE ONE_CREATURE \ X = slot, keeps it: its picture, and its place in the list for DRAW-SPRITES
  lda OFL,x
  lsr a
  bcc out
  lda OTYPE,x
  cmp #T_SNAKE
  bne n1
  ldy #1
  lda OVXL,x
  ora OVXH,x
  beq have
  iny
  bne have
n1: cmp #T_BAT
  bne n2
  ldy #3
  lda OXF,x
  beq have
  iny
  lda OFACE,x
  beq have
  iny
  bne have
n2: ldy #6
  cmp #T_HANG
  beq have
  ldy #8
  lda CPIC,x
  cmp #8
  beq have
  dey
have: tya
  cmp CPIC,x
  beq same
  lda CPIC,x
  cmp #3
  bne first
  lda #17              \ the bat wakes
  sta OLDNOISE
first: tya
  sta CPIC,x
  lda #0
  sta CAT,x
  beq load
same: dec CWAIT,x
  bne list
  inc CAT,x
  lda CAT,x
  cmp C_LENGTH-1,y
  bcc load
  cpy #7
  bne first
  iny
  bne first
load: clc
  adc C_START-1,y
  tay
  lda C_FRAMES,y
  sta OFRAME,x
  lda C_STEPS,y
  sta CWAIT,x
list: ldy SHOWN
  cpy #$30
  bcs out
  lda OTYPE,x
  eor #T_SNAKE         \ only the snake's pictures are mirrored; the others are alike or have their own
  bne plain
  lda OFACE,x
  beq plain
  lda #$80
  bne put
plain: lda #0
put: sta TEMP
  txa
  ora TEMP
  sta 0,y
  inc SHOWN
out: rts
END-CODE
CODE SHOW-CREATURES \ from the first slot or from the last, in turn: where there are too many on a line, they flicker
  stx XSAVE
  lda #0
  sta SHOWN
  lda H_TIME
  lsr a
  bcs up
  ldx #63
down: lda OTYPE,x
  beq d
  jsr ONE_CREATURE
d: dex
  bpl down
  bmi end
up: ldx #0
u: lda OTYPE,x
  beq n
  jsr ONE_CREATURE
n: inx
  cpx #64
  bcc u
end: ldx XSAVE
  rts
END-CODE
DECIMAL
