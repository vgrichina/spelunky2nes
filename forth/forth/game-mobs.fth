\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-mobs.fth: the creatures' place in a step, their pictures and sounds. In bank 21. Their rules: banks 15 and 16, see mobs-call.fth.
\ The tables C_ come from build/art/mines/creature-states.json, by compiler/game-bank.js:
\ 1 snake lies, 2 snake creeps, 3 bat hangs, 4 bat to the left, 5 bat to the right, 6 spider hangs, 7 spider turns over, 8 spider,
\ 9 caveman stands, 10 walks, 11 attacks, 12 stunned, 13 stunned in the attack, 14 thrown up, 15 falls, 16, 17 on his way down,
\ 18 false bones, 19, 20 they rise, 21, 22 skeleton comes to be, 23 stands, 24 walks, 25-29 dead caveman: as 14-17, and lies.
HEX HIDE
E0 CONSTANT T_SPIDER   \ MT_ in mobs.fth
E2 CONSTANT T_SKELETON
E4 CONSTANT T_SIGHT
EE CONSTANT T_ARROW
OANIM CONSTANT CPIC    \ picture list 1-29, with bit 7 awake but not seen yet, 0 none; mobs.fth does not use these four fields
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
  cmp #T_CAVEMAN
  beq next
  cmp #T_BONES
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
CODE BEFORE-CREATURES \ and what THROTTLE-STEP must know: where he is, how many steps
  ldy #1
f: lda H_X,y
  sta FOCUSX,y
  lda H_Y,y
  sta FOCUSY,y
  dey
  bpl f
  inc STEPS
  bne s
  inc STEPS+1
s:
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
CODE WOKEN \ creatures made in this step get a mark at once: one may be killed before it has a picture
  lda CREATURE_EPOCH
  cmp OLDEPOCH
  beq no
  sta OLDEPOCH
  stx XSAVE
  ldx #63
l: lda CPIC,x
  bne n
  lda OTYPE,x
  beq n
  ldy #$81
  cmp #T_SNAKE
  beq put
  ldy #$83
  cmp #T_BAT
  beq put
  ldy #$89
  cmp #T_CAVEMAN
  beq put
  ldy #$92
  cmp #T_BONES
  beq put
  ldy #$95
  cmp #T_SKELETON
  beq put
  cmp #T_SIGHT
  beq n
  ldy #$86
put: tya
  sta CPIC,x
n: dex
  bpl l
  ldx XSAVE
no: rts
END-CODE
CODE AFTER-CREATURES \ hurt, or jumped on one: he then flies up with speed 6
  ldy #9
  lda H_HP
  cmp MOBHP
  beq whole
  lda #30
  sta BLINK
  bne say
whole:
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
  lda OTYPE,x
  cmp #T_ARROW         \ until the items' code is in, nothing would move these two: away with them
  beq arrow
  cmp #T_SKULL
  bne creature
  beq away
arrow: lda #16
  sta OLDNOISE
away: lda #0
  sta OTYPE,x
  sta OFL,x
  rts
creature: lda OFL,x
  lsr a
  bcc nothing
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
n2: cmp #T_CAVEMAN
  beq caveman
  cmp #T_BONES
  beq bones
  cmp #T_SKELETON
  beq skeleton
  cmp #T_SIGHT
  bne n3
nothing: rts
bones: ldy #18
  lda OXF,x
  beq have
  iny
side: lda OFACE,x
  beq have
  iny
  bne have
skeleton: ldy #24
  lda OXF,x
  bne have
  ldy CPIC,x
  cpy #21
  beq have
  cpy #22
  beq have
  ldy #21
  lda CPIC,x           \ he has just come to be, in the bones' place or another
  bmi side
  cmp #21
  bcc side
  ldy #23
  bne have
caveman: ldy #11
  lda OXF,x
  cmp #2
  beq have
  bcs down
  ldy #9
  lda OVXL,x
  ora OVXH,x
  beq have
  iny
  bne have
down: cmp #99
  beq dead
  lda OVXL,x
  ora OVXH,x
  bne flies
  lda OHP,x
  beq flies
  bmi flies
  ldy #13
  lda CPIC,x
  cmp #11
  beq have
  cmp #13
  beq have
  dey
  bne have
flies: lda OEXTRA,x
  bpl low
  ldy #14
  lda OVYH,x
  bmi have
  iny
  bne have
low: ldy #16
  lda OVXL,x
  ora OVXH,x
  bne have
  iny
  bne have
dead: ldy #25
  lda OVYH,x
  bmi have
  iny
  ora OVYL,x
  bne have
  iny
  lda OVXH,x
  bmi have
  iny
  ora OVXL,x
  bne have
  iny
  bne have
n3: ldy #6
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
first: cpy #25         \ dead now, and not before
  bcc alive
  lda CPIC,x
  and #$7F
  cmp #25
  bcs alive
  lda #20
  sta OLDNOISE
  inc KILLS+4
  bne alive
  dec KILLS+4
alive: tya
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
  lda C_NEXT-1,y
  beq stays
  tay
  bne first
stays: dec CAT,x
  lda CAT,x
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
  ldy CPIC,x
  lda C_MIRROR-1,y     \ the others are alike to both sides or have their own pictures
  beq plain
  lda OFACE,x
  beq plain
  lda #$80
  bne put
plain: lda #0
put: sta TEMP
  ldy SHOWN
  txa
  ora TEMP
  sta 0,y
  inc SHOWN
out: rts
END-CODE
CODE GONE \ X = slot without a creature that had a picture: it was killed
  and #$7F
  tay
  lda #0
  sta CPIC,x
  lda kind-1,y
  bmi full
  tay
  lda KILLS,y
  adc #1               \ carry is clear
  bcs full
  sta KILLS,y
full: rts
kind: .byte 1 1 0 0 0 2 2 2 $FF $FF $FF $FF $FF $FF $FF $FF $FF $FF $FF $FF 3 3 3 3 $FF $FF $FF $FF $FF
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
  beq g
  jsr ONE_CREATURE
d: dex
  bpl down
  bmi end
g: lda CPIC,x
  beq d
  clc
  jsr GONE
  jmp d
up: ldx #0
u: lda OTYPE,x
  beq h
  jsr ONE_CREATURE
n: inx
  cpx #64
  bcc u
end: ldx XSAVE
  rts
h: lda CPIC,x
  beq n
  clc
  jsr GONE
  jmp n
END-CODE
DECIMAL
