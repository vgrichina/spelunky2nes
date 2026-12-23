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
  lda OFL,x
  and #2
  beq n
  lda OTYPE,x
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
CODE ONE_BIG \ an explosion, or a rope with all its pieces: X = slot, keeps it
  ldy #24
  cmp #$E9
  beq wide
  ldy #8
wide: sty TEMP         \ so far to the side it can still be seen
  lda OXL,x
  sec
  sbc CAMX
  tay
  lda OXH,x
  sbc CAMX+1
  jsr near
  bcs out
  lda OTYPE,x
  cmp #$E9
  bne rope
  lda OYL,x
  sec
  sbc CAMY
  tay
  lda OYH,x
  sbc CAMY+1
  jsr near
  bcs out
  jsr put
  bcs out
  inc BOOMS
out: rts
rope: jsr put
  bcs out
  inc ROPESEEN
  rts
put: ldy SHOWN
  cpy #$30
  bcs out
  stx 0,y
  inc SHOWN
  rts
near: sta GTMP         \ carry clear: -TEMP <= A * 256 + Y < 256 + TEMP
  tya
  clc
  adc TEMP
  tay
  lda GTMP
  adc #0
  beq yes
  cmp #1
  bne no
  lda TEMP
  asl a
  sta GTMP
  cpy GTMP
  rts
yes: clc
  rts
no: sec
  rts
END-CODE
CODE ONE_ITEM \ X = slot, keeps it: into the list, if it is to be seen
  lda OFL,x
  lsr a
  bcc no
  and #$12             \ a picture of the background, or inside a wall
  bne no
  lda OSTATUS,x
  bmi no
  lda OHOLDER,x        \ DRAW-SPRITES knows what he holds
  bne no
  lda OFL,x
  and #16
  bne known
  inc ITEM_EPOCH       \ the skull of a skeleton: the items' code looks for new ones only then
known: lda OTYPE,x
  cmp #T_ARROW
  beq arrow
  cmp #$E9
  beq big
  cmp #$EB
  beq big
  cmp #$ED
  bne see
big: jmp ONE_BIG
arrow:
  lda OVXH,x
  bmi left
  ora OVXL,x
  beq see
  lda #1
  bne side
left: lda #0
side: sta OFACE,x
see: lda OXL,x
  sec
  sbc CAMX
  tay
  lda OXH,x
  sbc CAMX+1
  beq column
  cmp #1
  bne less
  cpy #8
  bcs no
  bcc column
less: cmp #$FF
  bne no
  cpy #$F8
  bcc no
column: lda OYL,x
  sec
  sbc CAMY
  tay
  lda OYH,x
  sbc CAMY+1
  beq put
  cmp #$FF
  bne no
  cpy #$F8
  bcc no
put: ldy SHOWN
  cpy #$30
  bcs no
  lda OTYPE,x
  cmp #T_ARROW
  bne plain
  lda OFACE,x
  beq plain
  txa
  ora #$80
  bne in
plain: txa
in: sta 0,y
  inc SHOWN
no: rts
END-CODE
CODE NEW_ONE \ X = slot of a creature that sleeps or begins in the next step. One that hung became a spider, bones a skeleton: a bomb with paste falls off
  lda OTYPE,x          \ a caveman killed in his sleep, by a blast out of sight: he keeps his slot, so GONE does not see it
  cmp #T_CAVEMAN
  bne stuck
  lda OXF,x
  cmp #99
  bne no
  lda CPIC,x
  and #$7F
  cmp #25
  bcs no
  lda #$99             \ 25, not seen yet
  sta CPIC,x
  inc KILLS+4
  bne no
  dec KILLS+4
no: rts
stuck: lda H_ATTACHED_COUNT
  beq no
  ldy OTYPE,x          \ by the picture it still has
  lda CPIC,x
  cpy #T_SPIDER
  bne bones
  cmp #6
  beq off
bones: cpy #T_SKELETON
  bne no
  cmp #18
  bcc no
  cmp #21
  bcs no
off: txa
  pha
  ldx #GPX             \ as a data stack
  sta 0,x
  jsr ITEM_GAME_DETACH
  pla
  tax
  rts
END-CODE
CODE ONE_CREATURE \ X = slot, keeps it: its picture, and its place in the list for DRAW-SPRITES
  lda OFL,x
  and #2
  bne creature
  jmp ONE_ITEM
creature: lda OFL,x
  lsr a
  bcs awake
  jmp NEW_ONE
awake: lda OTYPE,x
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
CODE NEW-ARROWS \ after TRAPS-STEP: a mark for the items' code, they fly from the next step on
  lda $6822            \ traps of the level
  beq no
  lda $38              \ TLOADED of mobs-traps.fth: one less, if one has fired
  cmp LOADED
  beq no
  sta LOADED
  stx XSAVE
  ldx #63
l: lda OTYPE,x
  cmp #T_ARROW
  bne n
  lda OFL,x
  and #16
  bne n
  lda #1
  sta OANIM,x
  inc ITEM_EPOCH
  lda #16
  sta OLDNOISE
n: dex
  bpl l
  ldx XSAVE
no: rts
END-CODE
CODE AFTER-ACTIONS \ sounds: the whip comes down, he picks up, he throws
  ldy H_WHIPTIMER      \ where one comes before him: whip 7, machete 6 and 3, mattock 7 and 1
  lda IG_ATTACK
  lsr a
  bcs machete
  beq seven
  cpy #1
  beq down
seven: cpy #7
  beq down
  bne hand
machete: cpy #6
  beq down
  cpy #3
  bne hand
down: ldy #3
  bne say
hand: ldy #4           \ a bomb or a rope less
  lda IG_BOMBS
  cmp BOMBS
  bcc say
  lda IG_ROPES
  cmp ROPES
  bcc say
  lda HELD
  cmp HELDWAS
  beq no
  sta HELDWAS
  ldy #5
  cmp #$FF
  bne say
  lda H_STUN
  ora H_DEAD
  bne no
  dey
say: lda OLDNOISE
  bne no
  sty OLDNOISE
no: rts
END-CODE
CODE BAG_OUT \ for the status bar and the count. IG_MONEY is that of this level
  lda IG_BOMBS
  sta BOMBS
  lda IG_ROPES
  sta ROPES
  lda IG_MONEY
  cmp GAINED
  bne new
  lda IG_MONEY+1
  cmp GAINED+1
  beq no               \ never 65536 at once
new: sec
  lda IG_MONEY
  sbc GAINED
  pha
  lda IG_MONEY+1
  sbc GAINED+1
  tay
  lda IG_MONEY_HI
  sbc GAINED+2
  sta GTMP
  clc
  pla
  adc MONEY
  sta MONEY
  tya
  adc MONEY+1
  sta MONEY+1
  lda GTMP
  adc MONEY+2
  sta MONEY+2
  lda IG_MONEY
  sta GAINED
  lda IG_MONEY+1
  sta GAINED+1
  lda IG_MONEY_HI
  sta GAINED+2
no: rts
END-CODE
CODE LEAVE-WITH \ through the exit: all money counts at once, and light things come along
  clc
  .rep 2
  lda IG_MONEY+I
  adc IG_PENDING+I
  sta IG_MONEY+I
  .end
  lda IG_MONEY_HI
  adc IG_PENDING_HI
  sta IG_MONEY_HI
  lda #0
  sta IG_PENDING
  sta IG_PENDING+1
  sta IG_PENDING_HI
  sta IG_COLLECT_COUNTER
  sta CARRY
  jsr BAG_OUT
  ldy HELD
  lda HELD+1
  bmi no
  lda #$FF
  sta HELD
  sta HELD+1
  lda #0
  sta OHOLDER,y
  lda OTYPE,y
  cmp #IT_ROCK
  beq light
  cmp #IT_JAR
  beq light
  cmp #T_SKULL
  beq light
  cmp #T_ARROW
  bne no
light: sta CARRY
  lda #0
  sta OTYPE,y
no: rts
END-CODE
CODE SHOW-CREATURES \ from the first slot or from the last, in turn: where there are too many on a line, they flicker
  stx XSAVE
  lda #0
  sta SHOWN
  sta BOOMS
  sta ROPESEEN
  lda H_TIME
  lsr a
  bcs up
  ldx #63
down: txa
  and #3
  cmp #3
  bne one
  lda OTYPE,x          \ four empty slots at once
  ora OTYPE-1,x
  ora OTYPE-2,x
  ora OTYPE-3,x
  ora CPIC,x
  ora CPIC-1,x
  ora CPIC-2,x
  ora CPIC-3,x
  bne one
  txa
  sec
  sbc #4
  tax
  bcs down
  bcc end
one: lda OTYPE,x
  beq g
  lda OFL,x            \ most things lie still and are part of the background
  and #6
  cmp #4
  beq d
  jsr ONE_CREATURE
d: dex
  bpl down
  bmi end
g: lda CPIC,x
  beq d
  jsr GONE
  jmp d
up: ldx #0
u: txa
  and #3
  bne two
  lda OTYPE,x
  ora OTYPE+1,x
  ora OTYPE+2,x
  ora OTYPE+3,x
  ora CPIC,x
  ora CPIC+1,x
  ora CPIC+2,x
  ora CPIC+3,x
  bne two
  txa
  clc
  adc #4
  tax
  cpx #64
  bcc u
  bcs end
two: lda OTYPE,x
  beq h
  lda OFL,x
  and #6
  cmp #4
  beq n
  jsr ONE_CREATURE
n: inx
  cpx #64
  bcc u
end: ldx XSAVE
  rts
h: lda CPIC,x
  beq n
  jsr GONE
  jmp n
END-CODE
DECIMAL
